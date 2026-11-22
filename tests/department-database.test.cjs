const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const root = path.join(__dirname, "..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");
const source = JSON.parse(read("data/departments.json"));
const catalogSource = JSON.parse(read("data/database.json"));
const courseKey = (name) => name.normalize("NFKC").toLocaleLowerCase("ko").replace(/[^0-9a-z가-힣]/g, "");
const labelKey = (name) => name.normalize("NFKC").replace(/\s+/g, "").toLocaleLowerCase("ko");

function assertUnique(items, label) {
  assert.equal(new Set(items).size, items.length, label);
}

test("the app reads the matching Supabase release using the public key", async () => {
  const config = { url: "https://example.supabase.co/", publishableKey: "public-key" };
  const window = { SUPABASE_CONFIG: config };
  const fetch = async (url, options) => {
    assert.match(url, /^https:\/\/example\.supabase\.co\/rest\/v1\/department_catalog_releases\?select=data&version=eq\.\d{8}-\d+$/);
    assert.equal(options.headers.apikey, config.publishableKey);
    assert.equal(options.cache, "no-store");
    assert(options.signal instanceof AbortSignal);
    return { ok: true, json: async () => [{ data: source }] };
  };
  vm.runInNewContext(read("app-data.js"), { window, fetch, AbortSignal });
  const result = await window.DatabaseStore.loadDepartmentDatabase({ cacheBust: true });
  assert.equal(result.departments.length, source.departments.length);
});

test("the app uses its bundled catalog when a release is absent or incomplete", async () => {
  for (const remote of [
    { ok: false },
    { ok: true, json: async () => [] },
    { ok: true, json: async () => [{ data: { ...source, departments: source.departments.slice(0, 1) } }] }
  ]) {
    const window = { SUPABASE_CONFIG: { url: "https://example.supabase.co", publishableKey: "public-key" } };
    const requests = [];
    const fetch = async (url) => {
      requests.push(url);
      return url.startsWith("https:") ? remote : { ok: true, json: async () => source };
    };
    vm.runInNewContext(read("app-data.js"), { window, fetch, AbortSignal, AbortController, setTimeout, clearTimeout });
    const result = await window.DatabaseStore.loadDepartmentDatabase();
    assert.equal(requests.length, 2);
    assert.match(requests[1], /^\.\/data\/departments\.json\?v=/);
    assert.equal(result.departments.length, source.departments.length);
  }
});

test("the department database loads with recognizable university course names and unique records", async () => {
  const window = {};
  const fetch = async (url) => {
    assert.match(url, /^\.\/data\/departments\.json\?v=/);
    return { ok: true, json: async () => source };
  };
  vm.runInNewContext(read("app-data.js"), { window, fetch, AbortController, setTimeout, clearTimeout });

  const { departments, fields } = await window.DatabaseStore.loadDepartmentDatabase();
  const courseNames = new Set(window.DatabaseStore.normalizeDatabase(catalogSource).rows.map((row) => row["과목명"]));
  assert.equal(departments.length, source.departments.length);
  assert.equal(fields.length, source.fields.length);
  assertUnique(source.departments.map(({ id }) => id), "department IDs");
  assertUnique(source.departments.map(({ field, name }) => JSON.stringify([field, name])), "departments in the same field");

  for (const department of departments) {
    assertUnique(department.relatedSubjects.map(courseKey), `${department.name}: related courses`);
    assertUnique(department.recommendedBooks.map(({ title, author }) => JSON.stringify([labelKey(title), labelKey(author)])),
      `${department.name}: recommended books`);

    for (const group of [department.reflectedSubjects, department.scienceRecommendedSubjects]) {
      assertUnique(group.map(({ name }) => courseKey(name)), `${department.name}: university courses`);
      for (const { name, universities } of group) {
        assert(courseNames.has(name), `${department.name}: course guide for ${name}`);
        assert(universities.length > 0, `${department.name}: university list for ${name}`);
        assertUnique(universities.map(labelKey), `${department.name}: universities for ${name}`);
      }
    }
  }
});

test("field counts and common-course coverage agree with the stored departments", () => {
  const { meta, fields, departments } = source;
  const fieldNames = fields.map(({ name }) => name);
  assertUnique(fieldNames, "field names");
  assert.equal(meta.fieldCount, fields.length);
  assert.equal(meta.departmentCount, departments.length);
  assert(departments.every(({ field }) => fieldNames.includes(field)));

  for (const field of fields) {
    const members = departments.filter((department) => department.field === field.name);
    const threshold = Math.floor(members.length / 2) + 1;
    assert.equal(field.departmentCount, members.length, field.name);
    assert.equal(field.commonSubjectThreshold, threshold, field.name);

    const counts = new Map();
    for (const department of members) {
      for (const name of new Set(department.relatedSubjects)) counts.set(name, (counts.get(name) ?? 0) + 1);
    }
    const expected = [...counts].filter(([, count]) => count >= threshold);
    assert.equal(field.commonSubjects.length, expected.length, field.name);
    assertUnique(field.commonSubjects.map(({ name }) => courseKey(name)), `${field.name}: common courses`);
    for (const { name, coverageCount, totalCount, coverageRate } of field.commonSubjects) {
      assert(coverageCount >= threshold, `${field.name}: threshold for ${name}`);
      assert.equal(coverageCount, counts.get(name), `${field.name}: coverage for ${name}`);
      assert.equal(totalCount, members.length, field.name);
      assert.equal(coverageRate, Math.round(coverageCount / totalCount * 1000) / 1000, field.name);
    }
  }
});
