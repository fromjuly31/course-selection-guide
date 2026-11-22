const fs = require("node:fs");
const path = require("node:path");

function departmentCatalogSql(version, catalog) {
  if (!/^\d{8}-[1-9]\d*$/u.test(version)) throw new Error("Invalid department catalog version");
  const payload = JSON.stringify(catalog);
  let delimiter = "$department_catalog$";
  for (let index = 1; payload.includes(delimiter); index += 1) {
    delimiter = `$department_catalog_${index}$`;
  }

  return `with requested(version, data) as (
  values ('${version}', ${delimiter}${payload}${delimiter}::jsonb)
), inserted as (
  insert into public.department_catalog_releases (version, data)
  select version, data from requested
  on conflict (version) do nothing
  returning version
)
select requested.version,
  exists (select 1 from inserted) or exists (
    select 1 from public.department_catalog_releases as published
    where published.version = requested.version and published.data = requested.data
  ) as matches,
  jsonb_array_length(requested.data->'departments') as department_count
from requested;
`;
}

if (require.main === module) {
  const root = path.join(__dirname, "..");
  const app = fs.readFileSync(path.join(root, "app-data.js"), "utf8");
  const version = app.match(/\bDEPARTMENT_DATA_VERSION = "([^"]+)"/u)?.[1];
  const catalog = JSON.parse(fs.readFileSync(path.join(root, "data", "departments.json"), "utf8"));
  const sql = departmentCatalogSql(version, catalog);
  const destination = process.argv[2];
  if (destination) fs.writeFileSync(destination, sql, { encoding: "utf8", flag: "wx" });
  else process.stdout.write(sql);
}

module.exports = { departmentCatalogSql };
