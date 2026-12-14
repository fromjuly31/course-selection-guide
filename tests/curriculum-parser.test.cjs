const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { mock } = require("node:test");

function elementStub() {
  const classes = new Set();
  const listeners = new Map();
  return {
    innerHTML: "",
    textContent: "",
    open: false,
    hidden: false,
    classList: {
      add(...names) { names.forEach((name) => classes.add(name)); },
      remove(...names) { names.forEach((name) => classes.delete(name)); },
      toggle(name, force) {
        if (force === true) classes.add(name);
        else if (force === false) classes.delete(name);
        else if (classes.has(name)) classes.delete(name);
        else classes.add(name);
        return classes.has(name);
      },
      contains(name) { return classes.has(name); }
    },
    addEventListener(type, callback) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(callback);
    },
    async dispatchTestEvent(type, event) {
      for (const callback of listeners.get(type) || []) await callback(event);
    },
    querySelector() { return null; },
    querySelectorAll() { return []; },
    setAttribute() {},
    removeAttribute() {},
    focus() {},
    close() { this.open = false; },
    showModal() { this.open = true; }
  };
}

const root = elementStub();
const detailDialog = elementStub();
const detailContent = elementStub();
const recommendNoticeDialog = elementStub();
const curriculumAlertDialog = elementStub();
const curriculumAlertTitle = elementStub();
const curriculumAlertMessage = elementStub();
const curriculumLeaveDialog = elementStub();
const toast = elementStub();
const body = elementStub();
const windowListeners = new Map();
const settingsWrites = [];

global.location = { search: "?tab=admin", href: "http://localhost/section.html?tab=admin" };
global.history = { replaceState() {} };
global.localStorage = { getItem() { return null; }, setItem() {}, removeItem() {}, clear() {} };
global.requestAnimationFrame = (callback) => callback();
global.confirm = () => true;
global.prompt = () => null;
global.CustomEvent = class CustomEvent { constructor(type, init) { this.type = type; this.detail = init?.detail; } };

global.document = {
  body,
  title: "",
  querySelector(selector) {
    return ({
      "#app-root": root,
      "#record-dialog": detailDialog,
      "[data-record-dialog-content]": detailContent,
      "#recommend-notice-dialog": recommendNoticeDialog,
      "#curriculum-alert-dialog": curriculumAlertDialog,
      "#curriculum-alert-title": curriculumAlertTitle,
      "#curriculum-alert-message": curriculumAlertMessage,
      "#curriculum-leave-dialog": curriculumLeaveDialog,
      "[data-app-toast]": toast
    })[selector] || null;
  },
  querySelectorAll() { return []; },
  addEventListener() {},
  createElement() { return elementStub(); }
};

const dataset = {
  meta: {},
  columns: ["과목명", "교과군"],
  rows: [
    { "과목명": "기술·가정", "교과군": "기술·가정" },
    { "과목명": "화법과 언어", "교과군": "국어" },
    { "과목명": "독서와 작문", "교과군": "국어" },
    { "과목명": "대수", "교과군": "수학" },
    { "과목명": "미적분Ⅰ", "교과군": "수학" },
    { "과목명": "공통국어1", "교과군": "국어" },
    { "과목명": "미디어 영어", "교과군": "영어" }
  ]
};

global.window = {
  DatabaseStore: {
    getSettings() {
      return {
        pageSize: 25,
        simulationSubjects: ["이전 선택 과목"],
        schoolSelections: { "old-school:2026": { "grade-2:old-option": ["이전 선택 과목"] } },
        completedCourseSelections: { "old-school:2026": ["이전 이수 과목"] }
      };
    },
    loadDatabase: async () => ({ database: dataset, notices: [] }),
    loadDepartmentDatabase: async () => ({ meta: {}, fields: [], departments: [] }),
    saveSettings(settings) { settingsWrites.push(JSON.parse(JSON.stringify(settings))); }
  },
  SchoolStore: {
    regions: ["강원특별자치도"],
    isConfigured() { return true; },
    getSnapshot() { return {}; },
    init: async () => ({ schools: [], connection: "local" })
  },
  matchMedia: () => ({ matches: false }),
  addEventListener(type, callback) {
    if (!windowListeners.has(type)) windowListeners.set(type, []);
    windowListeners.get(type).push(callback);
  },
  async dispatchTestEvent(type, event = {}) {
    for (const callback of windowListeners.get(type) || []) await callback(event);
  },
  dispatchEvent() {}
};

const rows = [
  ["2026학년도 입학생 3개년 교육과정 편제표", "테스트고등학교"],
  ["구분", "교과군", "과목유형", "과목명", "1학년", "", "2학년", "", "3학년", ""],
  ["", "", "", "", "1학기", "2학기", "1학기", "2학기", "1학기", "2학기"],
  ["공통", "국어", "공통", "공통 과목", 3, "", "", "", "", ""],
  ["학교 지정", "국어", "일반", "학교 지정 1", 3, "", "", "", "", ""],
  ["학생 선택", "예술", "진로", "음악 연주와 창작", "", "택１\n2", "", "", "", ""],
  ["학생 선택", "예술", "진로", "미술 창작", "", "", "", "", "", ""],
  ["학교 지정", "수학", "일반", "학교 지정 2", "", "", 3, "", "", ""],
  ["학생 선택", "과학", "진로", "물리학", "", "", "", "택 １", "", ""],
  ["학생 선택", "과학", "진로", "화학", "", "", "", "", "", ""],
  ["학교 지정", "영어", "일반", "3학년 미래 과목", "", "", "", "", 3, ""]
];

const workbook = {
  SheetNames: ["전학년 편제표"],
  Sheets: {
    "전학년 편제표": {
      _matrix: rows,
      "!merges": [
        { s: { r: 1, c: 4 }, e: { r: 1, c: 5 } },
        { s: { r: 1, c: 6 }, e: { r: 1, c: 7 } },
        { s: { r: 1, c: 8 }, e: { r: 1, c: 9 } },
        { s: { r: 5, c: 5 }, e: { r: 6, c: 5 } },
        { s: { r: 8, c: 7 }, e: { r: 9, c: 7 } }
      ]
    }
  }
};

const freshmanRows = [
  ["2025학년도 입학생 3개년 교육과정 편제(안)"],
  ["[자율형공립고] 원주고등학교"],
  ["구분", "교과영역", "교과(군)", "과목", "", "기준 학점", "운영 학점", "1학년", "", "2학년", "", "3학년", ""],
  ["", "", "", "구분", "과목", "", "", "1학기", "2학기", "1학기", "2학기", "1학기", "2학기"],
  ["학교지정", "기초", "국어", "공통", "공통국어1", 4, 4, 4, "", "", "", "", ""],
  ["학교지정", "기초", "국어", "공통", "공통국어2", 4, 4, "", "(4)", "", "", "", ""],
  ["학교지정", "기초", "국어", "일반", "문학", 4, 4, "", "", 4, "", "", ""],
  ["학생 선택 교육과정", "탐구", "과학", "일반", "★물리학", 4, 4, "", "", "", "택1(4)", "", ""],
  ["학생 선택 교육과정", "탐구", "과학", "일반", "★화학", 4, 4, "", "", "", "", "", ""],
  ["학교지정", "기초", "국어", "일반", "독서와 작문", 4, 4, "", "", "", "", 4, ""],
  ["학생 선택 교육과정", "탐구", "과학", "진로", "전자기와 양자", 4, 4, "", "", "", "", "", "택1(4)"],
  ["학생 선택 교육과정", "탐구", "과학", "진로", "화학 반응의 세계", 4, 4, "", "", "", "", "", ""]
];

const freshmanWorkbook = {
  SheetNames: ["2025 신입생"],
  Sheets: {
    "2025 신입생": {
      _matrix: freshmanRows,
      "!merges": [
        { s: { r: 2, c: 0 }, e: { r: 3, c: 0 } },
        { s: { r: 2, c: 3 }, e: { r: 2, c: 4 } },
        { s: { r: 2, c: 7 }, e: { r: 2, c: 8 } },
        { s: { r: 2, c: 9 }, e: { r: 2, c: 10 } },
        { s: { r: 2, c: 11 }, e: { r: 2, c: 12 } },
        { s: { r: 7, c: 10 }, e: { r: 8, c: 10 } },
        { s: { r: 10, c: 12 }, e: { r: 11, c: 12 } }
      ]
    }
  }
};

const ambiguousCourseHeaderRows = [
  ["2026학년도 입학생 3개년 교육과정 편제표(안)"],
  ["양구고등학교"],
  ["구분", "과목", "과목", "", "기준 학점", "운영 학점", "1학년", "", "2학년", "", "3학년", ""],
  ["", "", "일반", "정보", "", "", "1학기", "2학기", "1학기", "2학기", "1학기", "2학기"],
  ["선택", "국어", "일반", "화법과 언어", 4, 4, "", "", "", "", "택 3", ""],
  ["선택", "국어", "일반", "독서와 작문", 4, 4, "", "", "", "", "", ""],
  ["선택", "수학", "일반", "대수", 4, 4, "", "", "", "", "", ""],
  ["선택", "수학", "일반", "미적분Ⅰ", 4, 4, "", "", "", "", "", "", ""],
  ["지정", "국어", "공통", "공통국어1", 4, 4, 4, "", "", "", "", ""],
  ["선택", "영어", "융합", "미디어 영어", 4, 4, "", "", 4, "", "", ""]
];

const ambiguousCourseHeaderWorkbook = {
  SheetNames: ["3개년 편제표"],
  Sheets: {
    "3개년 편제표": {
      _matrix: ambiguousCourseHeaderRows,
      "!ref": "A2:L11",
      "!merges": [
        { s: { r: 3, c: 0 }, e: { r: 4, c: 0 } },
        { s: { r: 3, c: 1 }, e: { r: 4, c: 1 } },
        { s: { r: 3, c: 2 }, e: { r: 3, c: 3 } },
        { s: { r: 3, c: 6 }, e: { r: 3, c: 7 } },
        { s: { r: 3, c: 8 }, e: { r: 3, c: 9 } },
        { s: { r: 3, c: 10 }, e: { r: 3, c: 11 } },
        { s: { r: 5, c: 10 }, e: { r: 8, c: 10 } }
      ]
    }
  }
};

let activeWorkbook = workbook;

window.XLSX = {
  read() { return activeWorkbook; },
  utils: {
    sheet_to_json(sheet) { return sheet._matrix.map((row) => [...row]); },
    decode_range(reference) {
      const decodeCell = (cell) => {
        const match = String(cell).match(/^([A-Z]+)(\d+)$/i);
        const column = [...match[1].toUpperCase()].reduce((sum, character) => sum * 26 + character.charCodeAt(0) - 64, 0) - 1;
        return { c: column, r: Number(match[2]) - 1 };
      };
      const [start, end = start] = String(reference).split(":");
      return { s: decodeCell(start), e: decodeCell(end) };
    }
  }
};

require(path.join(__dirname, "..", "app.js"));

async function main() {
  const schemaSql = fs.readFileSync(path.join(__dirname, "..", "supabase", "schema.sql"), "utf8");
  const draftInstallSql = fs.readFileSync(path.join(__dirname, "..", "supabase", "install-curriculum-drafts.sql"), "utf8");
  const teacherPublishSql = fs.readFileSync(path.join(__dirname, "..", "supabase", "install-teacher-curriculum-publish.sql"), "utf8");
  const schoolStoreSource = fs.readFileSync(path.join(__dirname, "..", "school-data.js"), "utf8");
  const landingSource = fs.readFileSync(path.join(__dirname, "..", "landing.js"), "utf8");
  const chatbotSource = fs.readFileSync(path.join(__dirname, "..", "chatbot.js"), "utf8");
  const appSource = fs.readFileSync(path.join(__dirname, "..", "app.js"), "utf8");
  const appDataSource = fs.readFileSync(path.join(__dirname, "..", "app-data.js"), "utf8");
  const appCss = fs.readFileSync(path.join(__dirname, "..", "app.css"), "utf8");
  const sectionHtml = fs.readFileSync(path.join(__dirname, "..", "section.html"), "utf8");
  assert.match(schemaSql, /create table if not exists public\.curriculum_drafts/);
  assert.match(schemaSql, /unique \(updated_by, region, school_name\)/);
  assert.match(schemaSql, /platform users read own curriculum drafts/);
  assert.match(draftInstallSql, /create table if not exists public\.curriculum_drafts/);
  assert.match(draftInstallSql, /notify pgrst, 'reload schema'/);
  assert.match(teacherPublishSql, /platform_users\.role in \('admin', 'teacher'\)/);
  assert.match(teacherPublishSql, /notify pgrst, 'reload schema'/);
  assert.match(schoolStoreSource, /async function loadCurriculumDraft/);
  assert.match(schoolStoreSource, /async function saveCurriculumDraft/);
  assert.match(schoolStoreSource, /async function loadCurriculumForCopy/);
  assert.match(schoolStoreSource, /saveLocalCurriculumDraft/);
  assert.match(schoolStoreSource, /isMissingCurriculumDraftTableError\(error\).*saveLocalCurriculumDraft/s);
  assert.match(schoolStoreSource, /function selectionStorage\(\) \{\s*return window\.sessionStorage/);
  assert.match(schoolStoreSource, /function prepareInternalNavigation\(\)/);
  assert.match(schoolStoreSource, /const isReload = window\.performance\?\.getEntriesByType\?\.\("navigation"\)\?\.\[0\]\?\.type === "reload"/);
  assert.match(schoolStoreSource, /const isInternalNavigation = !isReload && storage\.getItem\(INTERNAL_NAVIGATION_KEY\) === "1"/);
  assert.match(schoolStoreSource, /if \(!isInternalNavigation\) \{[\s\S]*?selectedSchool = null;[\s\S]*?return;/);
  assert.match(landingSource, /schoolStore\?\.prepareInternalNavigation\?\.\(\);/);
  assert.match(landingSource, /window\.CourseChatbot\?\.prepareInternalNavigation\?\.\(\);\s*location\.assign/);
  assert.match(landingSource, /yearButton\.classList\.add\("is-clicked"\)/);
  assert.match(landingSource, /setTimeout\(resolve, 180\)[\s\S]*?selectSchoolAdmissionYear/);
  assert.match(chatbotSource, /const SUPPORT_INTERNAL_NAVIGATION_KEY = "course-guide:support-internal-navigation:v1"/);
  assert.match(chatbotSource, /const isInternalNavigation = !isReload && storage\.getItem\(SUPPORT_INTERNAL_NAVIGATION_KEY\) === "1"/);
  assert.match(chatbotSource, /function prepareInternalNavigation\(\)/);
  assert.match(schoolStoreSource, /async function selectSchoolAdmissionYear/);
  assert.match(schoolStoreSource, /async function disconnectSchool/);
  assert.match(appSource, /function refreshSubjectSearchInPlace/);
  assert.match(appSource, /function refreshDepartmentSearchInPlace/);
  assert.match(appSource, /function refreshRecommendDepartmentSearchInPlace/);
  assert.match(appSource, /function refreshPreviewSearchInPlace/);
  const recommendResultEntrySource = appSource.match(/function recommendResultEntryMarkup\(entry\) \{[\s\S]*?\n  \}/)?.[0] || "";
  assert.match(recommendResultEntrySource, /data-recommend-course=/);
  assert.match(recommendResultEntrySource, /aria-haspopup="dialog"/);
  assert.doesNotMatch(recommendResultEntrySource, /section\.html\?tab=subjects/);
  assert.match(appSource, /const recommendCourse = event\.target\.closest\("\[data-recommend-course\]"\)/);
  assert.match(appSource, /const guideDataReady = Promise\.all\(\[loadDatabase\(\), loadDepartmentDatabase\(\)\]\)/);
  assert.match(appSource, /await Promise\.all\(\[schoolDataReady, guideDataReady\]\)/);
  assert.match(appSource, /const allSelectionsComplete = historyProgress\.complete && progress\.complete/);
  assert.match(appSource, /const accessible = allSelectionsComplete \|\| gradeProgress\.grade <= state\.simulationMaxGradeStep \|\| state\.simulationResultUnlocked/);
  assert.match(appSource, /state\.simulationMaxGradeStep = Math\.max\(firstGrade, state\.simulationMaxGradeStep\)/);
  assert.match(appSource, /state\.simulationResultUnlocked = true;\s*state\.simulationHistoryOpen = false;\s*state\.simulationResultOpen = true/);
  assert.doesNotMatch(appSource, /state\.settings\.(?:simulationSubjects|schoolSelections|completedCourseSelections)/);
  assert.match(appSource, /transientSimulationSettingKeys = \["simulationSubjects", "schoolSelections", "completedCourseSelections"\]/);
  assert.match(appSource, /window\.addEventListener\("pagehide"/);
  assert.match(appSource, /window\.addEventListener\("pageshow"/);
  assert.match(appSource, /const descendantBottom = \[\.\.\.printDocument\.querySelectorAll\("\*"\)\]/);
  assert.match(appSource, /measuredHeight \* \(isValidationPage \? 1\.04 : 1\.015\) \+ \(isValidationPage \? 24 : 4\)/);
  assert.match(appSource, /PLATFORM_PRINTABLE_HEIGHT_MM \/ PLATFORM_PRINTABLE_WIDTH_MM/);
  assert.match(appDataSource, /INDEXED_DB_OPEN_TIMEOUT = 2500/);
  assert.match(appDataSource, /fetchWithTimeout/);
  assert.match(appDataSource, /STATIC_DATA_VERSION = "20260905-3"/);
  assert.match(appDataSource, /TRANSIENT_SETTING_KEYS = Object\.freeze\(\["simulationSubjects", "schoolSelections", "completedCourseSelections"\]\)/);
  assert.match(appDataSource, /TRANSIENT_SETTING_KEYS\.forEach\(\(key\) => \{ delete persistentSettings\[key\]; \}\)/);
  assert.match(appSource, /continueUploadFlow\s*\?\s*\(\) => returnToTeacherCurriculumUpload/);
  assert.match(appSource, /if \(confirmAction\) await confirmAction\(\)/);
  assert.match(appSource, /requestCurriculumLeave\(\(\) => \{\s*schoolStore\?\.prepareInternalNavigation\?\.\(\);/);
  assert.match(appSource, /schoolStore\?\.prepareInternalNavigation\?\.\(\);\s*window\.CourseChatbot\?\.prepareInternalNavigation\?\.\(\);\s*location\.assign/);
  assert.match(appSource, /requestCurriculumLeave\(closeCurriculumPreview\)/);
  assert.match(appSource, /vendor\/hwpxjs-0\.4\.0\.browser\.mjs/);
  assert.match(appSource, /\["xlsx", "xls", "hwp", "hwpx", "pdf"\]/);
  assert.match(appSource, /if \(pendingAction === "upload"\)[\s\S]*?state\.schoolAuthStep = 3/);
  assert.match(appSource, /OO 고등학교 형식으로 작성해 주세요/);
  assert.match(sectionHtml, /작업 중인 편제표가 저장되지 않았습니다\. 그래도 나가시겠습니까\?/);
  assert.match(sectionHtml, /data-confirm-curriculum-leave>저장하지 않고 나가기/);
  assert.match(appCss, /\.curriculum-leave-dialog[\s\S]*?z-index: 11000/);
  assert.match(appCss, /\.curriculum-current-year-panel strong b[\s\S]*?font-size: 31px/);
  assert.doesNotMatch(appSource, /기이수 과목/);
  assert.match(appSource, /data-semester-lock-info/);
  assert.doesNotMatch(appSource, /semester-lock-notice/);
  assert.match(appCss, /\.course-group-grid\.is-live-search-results/);
  assert.match(appCss, /\.major-field-grid\.is-live-search-results/);
  assert.match(appCss, /\.semester-lock-hit-area/);
  assert.match(appCss, /\.semester-curriculum-section \.curriculum-option-card header > span[\s\S]*?font-size: 12px/);
  assert.match(appCss, /\.simulation-selection-summary > \.simulation-grade-actions[\s\S]*?justify-content: flex-end/);
  assert.match(appCss, /\.simulation-grade-actions \.simulation-final-open[\s\S]*?min-width: 180px/);
  assert.match(appCss, /@page[\s\S]*?margin: 5mm/);
  assert.match(appCss, /body\.is-platform-print-measuring \.platform-print-root[\s\S]*?width: 287mm/);
  assert.match(appCss, /body\.is-platform-image-capturing \.platform-print-root[\s\S]*?width: 287mm/);
  assert.match(appCss, /\.platform-print-sheet-svg[\s\S]*?height: 197mm;[\s\S]*?margin-top: 3mm/);
  assert.match(appCss, /\.platform-print-careers[\s\S]*?white-space: pre-line/);
  assert.match(appCss, /\.platform-print-careers\.is-truncated[\s\S]*?text-overflow: ellipsis;[\s\S]*?-webkit-box-orient: vertical/);
  assert.match(appSource, /function fitDepartmentCareerToPrintArea\(printDocument\)/);
  assert.match(appSource, /const lineLimit = Math\.max\(1, Math\.floor\(\(availableHeight \+ 0\.5\) \/ lineHeight\) \+ 1\)/);
  assert.match(appCss, /\.platform-print-root \.simulation-final-summary h1[\s\S]*?font-size: 16pt/);
  assert.match(appCss, /\.platform-print-root \.simulation-final-summary > div[\s\S]*?justify-content: space-between/);
  assert.match(appCss, /\.platform-print-root \.simulation-final-course-group li[\s\S]*?font-size: 8pt/);
  assert.match(appCss, /@media \(max-width: 820px\)[\s\S]*?\.simulation-grade-progress[\s\S]*?display: flex/);
  assert.match(appCss, /\.common-course-block\.semester-subject-block,[\s\S]*?\.semester-elective-block\.semester-subject-block[\s\S]*?flex-direction: column/);
  assert.match(appCss, /\.recommend-result-course-items > button/);
  assert.match(appCss, /\.app-main:has\(> \.recommend-wizard\[data-recommend-step="3"\]\)[\s\S]*?height: auto;[\s\S]*?overflow: visible/);
  assert.match(appCss, /\.recommend-wizard\[data-recommend-step="3"\] \.recommend-course-review[\s\S]*?overflow: visible/);
  assert.match(appCss, /\.recommend-wizard\[data-recommend-step="3"\] \.recommend-common-scope > strong[\s\S]*?font-size: 13px/);
  assert.match(appCss, /\.recommend-wizard\[data-recommend-step="5"\] \.recommend-result-course-group > header[\s\S]*?font-size: 16px/);
  assert.match(appCss, /\.recommend-wizard\[data-recommend-step="4"\] \.recommend-keyword-entry input[\s\S]*?font-size: 16px/);
  assert.match(appCss, /\.recommend-wizard\[data-recommend-step="4"\] \.recommend-special-empty[\s\S]*?font-size: 14px/);
  assert.match(appCss, /\.recommend-wizard\[data-recommend-step="2"\] \.recommend-major-selection > div:nth-child\(2\) p[\s\S]*?max-width: none;[\s\S]*?font-size: 14px;[\s\S]*?white-space: nowrap/);
  assert.match(appCss, /\.recommend-wizard\[data-recommend-step="2"\] \.recommend-major-selection-list > p[\s\S]*?font-size: 14px/);
  assert.match(appCss, /\.subject-toolbar \.search-field[\s\S]*?height: fit-content;[\s\S]*?align-self: center/);
  assert.match(appCss, /\.recommend-wizard\[data-recommend-step="5"\] \.recommend-wizard-head h1[\s\S]*?font-size: clamp\(25px, 4\.2vw, 40px\);[\s\S]*?white-space: nowrap/);
  assert.match(appCss, /\.recommend-wizard\[data-recommend-step="5"\] \.recommend-result-print-row[\s\S]*?margin: 8px 0 14px/);
  assert.match(appCss, /\.recommend-wizard\[data-recommend-step="5"\] \.recommend-final-groups[\s\S]*?gap: 16px/);
  assert.match(appCss, /\.school-upload-card \.curriculum-format-notice li[\s\S]*?font-size: 13px/);
  assert.match(appCss, /\.curriculum-copy-tools \.curriculum-reset-button[\s\S]*?background: #b84c55/);
  assert.match(appCss, /\.curriculum-upload-year-choice\.is-linked[\s\S]*?border-color: #a5cfc1;[\s\S]*?background: #f7fcfa/);
  assert.match(appCss, /\.curriculum-upload-year-choice\.is-linked \.curriculum-upload-year-choice-icon[\s\S]*?color: #fff;[\s\S]*?background: var\(--primary\)/);
  assert.match(appCss, /\.curriculum-upload-year-choice\.is-linked \.curriculum-upload-year-choice-icon \.icon[\s\S]*?stroke-width: 2\.8/);
  assert.match(appCss, /\.curriculum-upload-year-choice small\.is-linked[\s\S]*?color: #fff;[\s\S]*?background: var\(--primary\)/);
  assert.match(appCss, /\.curriculum-editor-school-fields[\s\S]*?grid-template-columns: minmax\(180px, 220px\) minmax\(260px, 340px\) minmax\(180px, 1fr\)/);
  assert.match(appCss, /\.connected-schools-card \.school-admission-year-options button[\s\S]*?min-height: 42px/);
  assert.match(appSource, /PLATFORM_EXPORT_SAFE_PADDING = 32/);
  assert.match(appSource, /drawY: Math\.round\(\(outputHeight - drawHeight\) \/ 2\)/);
  assert.match(appSource, /sheet\.setAttribute\("preserveAspectRatio", "xMidYMin meet"\)/);
  assert.match(appSource, /const simulationCourse = event\.target\.closest\("\[data-simulation-course\]"\)/);
  assert.match(appSource, /data-simulation-course=/);
  assert.match(appSource, /data-major-course=/);
  assert.match(appSource, /data-major-subject-universities/);
  assert.match(appSource, /data-major-book-universities/);
  assert.match(appSource, /major-book-mobile-universities/);
  assert.match(appSource, /function careerGuideText\(value\)/);
  assert.match(appSource, /function dialogFooterMarkup\(\)/);
  assert.match(appSource, /class="major-dialog-footer dialog-action-footer"><button type="button" data-dialog-close>닫기<\/button>/);
  assert.match(appSource, /class="major-university-hint">대학버튼을 누르면 반영 대학을 확인할 수 있습니다\./);
  assert.match(appSource, /class="common-major-coverage"><b>\$\{subject\.coverageCount\}\/\$\{subject\.totalCount\}<\/b><span>개 학과<\/span>/);
  assert.match(appSource, /class="recommend-major-selection-item" type="button" data-recommend-department-choice=/);
  assert.match(appSource, /class="recommend-selection-confirm" type="button" data-recommend-next>학과 선택 확인 바로가기/);
  assert.match(appSource, /function openCourseGuideByName\(courseName\)/);
  assert.match(appSource, /function captureDialogParentView\(courseName\)/);
  assert.match(appSource, /function restoreDialogParentView\(\)/);
  assert.match(appSource, /function closeDetailDialog\(\)/);
  assert.match(appSource, /class="common-course-chip is-fixed-selected"/);
  assert.match(appSource, /data-simulation-stage-start tabindex="-1"/);
  assert.match(appSource, /function focusSimulationStageStart\(\)/);
  assert.match(appSource, />선택 초기화<\/button>/);
  assert.match(appCss, /body:has\(dialog\[open\]\)[\s\S]*?overflow: hidden/);
  assert.match(appCss, /\.sheet-dialog\.is-course-dialog[\s\S]*?overflow-y: auto;[\s\S]*?overscroll-behavior: contain/);
  assert.match(appCss, /\.recommend-wizard\[data-recommend-step="2"\] \.recommend-department-options[\s\S]*?height: clamp\(220px, 34dvh, 280px\)/);
  assert.match(appCss, /\.sheet-dialog\.is-major-dialog \.major-subject-list[\s\S]*?grid-template-columns: repeat\(2, minmax\(0, 1fr\)\)/);
  assert.match(appCss, /@media \(min-width: 1024px\)[\s\S]*?\.sheet-dialog\.is-major-dialog \.major-subject-list[\s\S]*?grid-template-columns: repeat\(3, minmax\(0, 1fr\)\)/);
  assert.match(appCss, /\.major-book-university-cell[\s\S]*?grid-column: 1 \/ -1/);
  assert.match(appCss, /\.sheet-dialog\.is-major-dialog[\s\S]*?top: max\(14px, env\(safe-area-inset-top\)\)/);
  assert.match(appCss, /\.simulation-validation-department-groups[\s\S]*?grid-auto-rows: max-content;[\s\S]*?overflow: visible;/);
  assert.match(appCss, /\.simulation-validation-lists li\.is-selected[\s\S]*?background: #cfeadd;/);
  assert.match(appCss, /\.platform-print-root\.has-multiple-pages[\s\S]*?page-break-after: always/);
  assert.match(appCss, /\.simulation-validation-course-group > ul[\s\S]*?grid-template-columns: repeat\(3, minmax\(0, 1fr\)\)/);
  assert.match(appCss, /@media \(max-width: 980px\)[\s\S]*?\.simulation-validation-course-group > ul[\s\S]*?grid-template-columns: repeat\(2, minmax\(0, 1fr\)\)/);
  assert.match(appCss, /@media \(max-width: 520px\)[\s\S]*?\.simulation-validation-course-group > ul[\s\S]*?grid-template-columns: minmax\(0, 1fr\)/);
  assert.match(appCss, /\.is-simulation-validation-print \.simulation-validation-lists[\s\S]*?grid-template-columns: minmax\(0, 3fr\) minmax\(0, 2fr\)/);
  assert.match(appCss, /\.is-simulation-validation-print \.simulation-validation-lists > \.is-related \.simulation-validation-course-group > ul[\s\S]*?grid-template-columns: repeat\(4, minmax\(0, 1fr\)\)/);
  assert.match(appCss, /\.is-simulation-validation-print \.simulation-validation-lists > \.is-reflected \.simulation-validation-course-group > ul[\s\S]*?grid-template-columns: repeat\(3, minmax\(0, 1fr\)\)/);
  assert.match(appCss, /\.is-simulation-validation-print \.simulation-validation-course-copy[\s\S]*?align-items: center;[\s\S]*?padding-left: 0\.45mm/);
  assert.match(appSource, /schoolYearOption\.classList\.add\("is-clicked"\)[\s\S]*?setTimeout\(resolve, 180\)[\s\S]*?selectSchoolAdmissionYear/);
  assert.match(appSource, /picker\?\.focus\(\{ preventScroll: true \}\)[\s\S]*?picker\?\.scrollIntoView/);
  assert.doesNotMatch(appSource, /section\.html\?tab=subjects&q=\$\{encodeURIComponent\(entry\.name\)\}/);
  assert.match(sectionHtml, /data-header-school-search/);
  assert.match(sectionHtml, /<dialog class="header-school-menu school-picker-dialog"/);
  assert.match(sectionHtml, /data-school-picker-label>미선택/);
  assert.match(sectionHtml, /data-school-disconnect hidden>연동 해제/);
  assert.match(sectionHtml, /school-data\.js\?v=20261214-1/);
  assert.match(sectionHtml, /app-data\.js\?v=20261122-3/);
  assert.match(sectionHtml, /app\.css\?v=20261214-1/);
  assert.match(sectionHtml, /app\.js\?v=20261214-2/);
  assert.match(sectionHtml, /chatbot\.js\?v=20260907-3/);
  assert.match(sectionHtml, /data-nav-href="section\.html\?tab=recommend&amp;v=20260905-3"/);
  assert.doesNotMatch(sectionHtml, /DATA IMPORT NOTICE/);

  for (let index = 0; index < 20 && !window.DatabaseApp; index += 1) {
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
  assert.ok(window.DatabaseApp, "앱 테스트 API가 초기화되어야 합니다.");
  assert.equal(
    window.DatabaseApp.careerGuideText("∘ 첫째 분야 ∘   둘째 분야\n◦ 셋째 분야 ○ 넷째 분야"),
    "∘ 첫째 분야\n∘   둘째 분야\n◦ 셋째 분야\n○ 넷째 분야"
  );
  assert.doesNotMatch(window.DatabaseApp.careerGuideText("첫째 분야\n\n∘ 둘째 분야"), /\n\n/);
  assert.equal(
    window.DatabaseApp.careerGuideMarkup("∘ 기업 및 산업체\n- 길어서 다음 줄로 넘어가는 세부 진출 분야"),
    '<span class="career-guide-line">∘ 기업 및 산업체</span><span class="career-guide-line is-detail">- 길어서 다음 줄로 넘어가는 세부 진출 분야</span>'
  );
  const state = window.DatabaseApp.getState();
  const pastedNames = window.DatabaseApp.parsePastedCurriculumCourses('\uFEFF과목명\r\n화법과 언어\t독서와 작문\r\n"미적분Ⅰ"\t미적분 I\r\n\t\r\n기술· 가정');
  assert.deepEqual(pastedNames, ["화법과 언어", "독서와 작문", "미적분Ⅰ", "미적분 I", "기술· 가정"]);
  assert.deepEqual(window.DatabaseApp.parsePastedCurriculumCourses('"학교 자율\n탐구";대수,미디어 영어'), ["학교 자율 탐구", "대수", "미디어 영어"]);
  assert.deepEqual(window.DatabaseApp.parsePastedCurriculumCourses('"지역 ""문화"" 탐구"\t사회(역사/도덕 포함)'), ['지역 "문화" 탐구', "사회(역사/도덕 포함)"]);
  const pastedReview = window.DatabaseApp.curriculumPasteReviewEntries(
    ["미적분 I", "미적분Ⅰ", "기술· 가정", "학교자율탐구", ""],
    [{ key: "미적분1", name: "미적분Ⅰ" }, { key: "기술가정", name: "기술·가정" }],
    ["기술가정"]
  );
  assert.equal(pastedReview[0].name, "미적분Ⅰ", "표기 차이는 DB의 과목명으로 연결해야 합니다.");
  assert.equal(pastedReview[1].duplicate, true);
  assert.equal(pastedReview[2].duplicate, true, "기존에 선택한 과목은 다시 추가하지 않습니다.");
  assert.equal(pastedReview[3].matched, false, "모르는 이름을 임의의 과목으로 연결하지 않습니다.");
  assert.equal(pastedReview[4].key, "");
  assert.deepEqual(state.simulationSubjects, []);
  assert.deepEqual(state.simulationSelections, {});
  assert.equal(Object.hasOwn(state.settings, "simulationSubjects"), false);
  assert.equal(Object.hasOwn(state.settings, "schoolSelections"), false);
  assert.equal(Object.hasOwn(state.settings, "completedCourseSelections"), false);
  assert.deepEqual(settingsWrites, [{ pageSize: 25 }]);

  root.innerHTML = '<div class="initial-loading">데이터베이스를 불러오고 있습니다.</div>';
  state.tab = "recommend";
  recommendNoticeDialog.open = true;
  await recommendNoticeDialog.dispatchTestEvent("click", {
    target: {
      closest(selector) { return selector === "[data-recommend-notice-confirm]" ? this : null; }
    }
  });
  assert.equal(recommendNoticeDialog.open, false);
  assert.match(root.innerHTML, /class="recommend-wizard"/);
  assert.doesNotMatch(root.innerHTML, /데이터베이스를 불러오고 있습니다/);

  const normalized = window.DatabaseApp.normalizeCurriculumCourseNames(["기술· 가정", "기술･가정"]);
  assert.deepEqual(normalized, ["기술·가정"]);
  assert.equal(window.DatabaseApp.normalizeData("기술･가정", "과목명"), "기술·가정");
  assert.deepEqual(
    window.DatabaseApp.sortCurriculumCoursesByGroup(
      ["음악", "정보", "공통수학1", "생명과학", "문학", "영어", "통합사회", "기술·가정"],
      {
        음악: { category: "예술" },
        정보: { category: "정보" },
        공통수학1: { category: "수학" },
        생명과학: { category: "과학" },
        문학: { category: "국어" },
        영어: { category: "영어" },
        통합사회: { category: "사회(역사/도덕 포함)" },
        기술가정: { category: "기술·가정" }
      }
    ),
    ["문학", "공통수학1", "영어", "통합사회", "생명과학", "음악", "기술·가정", "정보"]
  );
  assert.deepEqual(
    ["정보", "과학", "교양", "영어", "수학", "국어", "미분류"]
      .sort((a, b) => window.DatabaseApp.courseGroupOrderIndex(a) - window.DatabaseApp.courseGroupOrderIndex(b)),
    ["국어", "수학", "영어", "과학", "정보", "교양", "미분류"]
  );

  const result = await window.DatabaseApp.parseCurriculumFile({
    name: "2026학년도_신입생_3개년.xlsx",
    arrayBuffer: async () => new ArrayBuffer(0)
  });
  assert.deepEqual(result.curricula.map((item) => item.admissionYear), [2026]);
  assert.deepEqual(result.curricula[0].grades.map((grade) => grade.grade), [1, 2, 3]);

  activeWorkbook = JSON.parse(JSON.stringify(workbook));
  activeWorkbook.Sheets["전학년 편제표"]._matrix[2] = ["", "", "", "", 1, 2, "１", "２", "1", "2"];
  const numberedSemesters = await window.DatabaseApp.parseCurriculumFile({ name: "2026학년도_입학생.xlsx", arrayBuffer: async () => new ArrayBuffer(0) });
  assert.deepEqual(numberedSemesters.curricula[0].grades, result.curricula[0].grades, "학기 머리글을 숫자만 적은 표도 병합된 옵션을 동일하게 읽습니다.");
  activeWorkbook = workbook;

  const grade1 = result.curricula[0].grades[0];
  assert.deepEqual(grade1.semesters[0].common, ["공통 과목", "학교 지정 1"]);
  assert.equal(grade1.semesters[1].options[0].choose, 1);
  assert.deepEqual(grade1.semesters[1].options[0].courses, ["음악 연주와 창작", "미술 창작"]);
  const grade2 = result.curricula[0].grades[1];
  assert.deepEqual(grade2.semesters[0].common, ["학교 지정 2"]);
  assert.deepEqual(grade2.semesters[0].designated, []);
  assert.equal(grade2.semesters[1].options[0].choose, 1);
  assert.deepEqual(grade2.semesters[1].options[0].courses, ["물리학", "화학"]);
  assert.deepEqual(result.curricula[0].grades[2].semesters[0].common, ["3학년 미래 과목"]);
  await assert.rejects(
    window.DatabaseApp.parseCurriculumFile({
      name: "2026학년도_신입생_3개년.xlsx",
      arrayBuffer: async () => new ArrayBuffer(0)
    }, { admissionYear: 2025 }),
    /2026학년도 자료로 확인됩니다.*2025학년도 파일 선택란/
  );

  activeWorkbook = freshmanWorkbook;
  const freshmanResult = await window.DatabaseApp.parseCurriculumFile({
    name: "2025학년도 신입생 3개년 교육과정 편제표.xlsx",
    arrayBuffer: async () => new ArrayBuffer(0)
  });
  activeWorkbook = workbook;
  assert.equal(freshmanResult.curricula[0].schoolName, "원주고등학교");
  assert.equal(freshmanResult.curricula[0].admissionYear, 2025);
  assert.deepEqual(freshmanResult.curricula[0].grades.map((grade) => grade.grade), [1, 2, 3]);
  assert.deepEqual(freshmanResult.curricula[0].grades[0].semesters[0].common, ["공통국어1"]);
  assert.deepEqual(freshmanResult.curricula[0].grades[1].semesters[0].common, ["문학"]);
  assert.deepEqual(freshmanResult.curricula[0].grades[1].semesters[1].options[0].courses, ["물리학", "화학"]);
  assert.equal(freshmanResult.curricula[0].grades[1].semesters[1].options[0].choose, 1);
  assert.deepEqual(freshmanResult.curricula[0].grades[2].semesters[0].common, ["독서와 작문"]);
  assert.deepEqual(freshmanResult.curricula[0].grades[2].semesters[1].options[0].courses, ["전자기와 양자", "화학 반응의 세계"]);
  activeWorkbook = ambiguousCourseHeaderWorkbook;
  const ambiguousHeaderResult = await window.DatabaseApp.parseCurriculumFile({
    name: "2026학년도 양구고등학교 신입생 편제표.xlsx",
    arrayBuffer: async () => new ArrayBuffer(0)
  });
  activeWorkbook = workbook;
  const ambiguousOption = ambiguousHeaderResult.curricula[0].grades[2].semesters[0].options[0];
  assert.equal(ambiguousOption.choose, 3);
  assert.deepEqual(ambiguousOption.courses, ["화법과 언어", "독서와 작문", "대수", "미적분Ⅰ"]);
  assert.deepEqual(ambiguousHeaderResult.curricula[0].grades[0].semesters[0].common, ["공통국어1"]);
  assert.deepEqual(ambiguousHeaderResult.curricula[0].grades[1].semesters[0].electives, ["미디어 영어"]);
  assert.deepEqual(ambiguousHeaderResult.curricula[0].courseMetadata["화법과언어"], { category: "국어", type: "일반" });
  assert.deepEqual(ambiguousHeaderResult.curricula[0].courseMetadata["대수"], { category: "수학", type: "일반" });
  const batchFiles = [2027, 2026, 2025].map((year) => ({ name: `${year}학년도 신입생.xlsx` }));
  const batchImports = [2027, 2026, 2025].map((year) => {
    const parsed = JSON.parse(JSON.stringify(freshmanResult));
    parsed.curricula[0].admissionYear = year;
    parsed.curricula[0].sourceAdmissionYear = year;
    return parsed;
  });
  const batchResult = window.DatabaseApp.combineFreshmanCurriculumImports(batchFiles, batchImports);
  assert.deepEqual(batchResult.curricula.map((curriculum) => curriculum.admissionYear), [2027, 2026, 2025]);
  assert.equal(batchResult.sourceFileNames.length, 3);
  const singleYearResult = window.DatabaseApp.combineFreshmanCurriculumImports([batchFiles[0]], [batchImports[0]]);
  assert.deepEqual(singleYearResult.curricula.map((curriculum) => curriculum.admissionYear), [2027]);
  assert.equal(singleYearResult.sourceFileNames.length, 1);
  assert.equal(
    window.DatabaseApp.localizedAccessError(new Error("Invalid login credentials"), "admin"),
    "관리자 이메일 또는 비밀번호가 올바르지 않습니다. 입력한 정보를 다시 확인해 주세요."
  );
  assert.equal(
    window.DatabaseApp.localizedAccessError(new Error("Invalid login credentials"), "teacher"),
    "등록 비밀번호가 올바르지 않습니다. 비밀번호를 다시 확인해 주세요."
  );
  assert.doesNotMatch(
    window.DatabaseApp.localizedAccessError(new Error("Unexpected authentication backend failure"), "admin"),
    /[A-Za-z]{3,}/
  );
  assert.equal(
    window.DatabaseApp.localizedAccessError(new Error("편제표 교체 권한이 DB에 적용되지 않아 저장되지 않았습니다. Supabase의 편제표 수정 정책을 적용해 주세요."), "publish"),
    "편제표 교체 권한이 DB에 적용되지 않아 저장되지 않았습니다. Supabase의 편제표 수정 정책을 적용해 주세요."
  );

  const simulationPrintMarkup = window.DatabaseApp.platformPrintDocumentMarkup({
    kind: "simulation",
    title: "원주여자고등학교 수강 과목표",
    subtitle: "2026년 입학생 기준",
    body: "<section><h1>원주여자고등학교 수강 과목표</h1></section>"
  });
  assert.match(simulationPrintMarkup, /is-simulation-print/);
  assert.match(simulationPrintMarkup, /<h1>원주여자고등학교 수강 과목표<\/h1>/);
  assert.doesNotMatch(simulationPrintMarkup, /platform-print-brand/);
  assert.doesNotMatch(simulationPrintMarkup, /platform-print-footer/);
  const standardPrintMarkup = window.DatabaseApp.platformPrintDocumentMarkup({ title: "과목 안내", subtitle: "테스트", body: "<section>본문</section>" });
  assert.match(standardPrintMarkup, /platform-print-brand/);
  assert.match(standardPrintMarkup, /platform-print-footer/);
  assert.match(standardPrintMarkup, /data-print-icon="school"/);
  assert.doesNotMatch(standardPrintMarkup, /icons\.svg#/);
  const recommendationPrintMarkup = window.DatabaseApp.platformPrintDocumentMarkup(window.DatabaseApp.platformDocumentData("recommendation"));
  ["solid-star", "sparkles", "book-open", "hand-star", "warning"].forEach((iconName) => {
    assert.match(recommendationPrintMarkup, new RegExp(`data-print-icon="${iconName}"`));
  });
  assert.doesNotMatch(recommendationPrintMarkup, /icons\.svg#/);
  const previousDepartmentDataset = state.departmentDataset;
  state.departmentDataset = {
    meta: {},
    fields: [{ name: "공학", departmentCount: 1 }],
    departments: [{
      id: "print-test-department",
      field: "공학",
      name: "테스트공학과",
      guide: { overview: "학과 개요", aptitude: "흥미와 적성", careers: "∘ 첫째 분야\n- 첫째 세부 분야 ∘ 둘째 분야\n- 둘째 세부 분야" },
      recommendedBooks: [],
      relatedSubjects: ["기술·가정"],
      reflectedSubjects: [{ name: "기술·가정", universities: ["테스트대학교"] }],
      scienceRecommendedSubjects: [{ name: "기술·가정", universities: ["테스트대학교"] }]
    }]
  };
  const departmentPrintMarkup = window.DatabaseApp.platformPrintDocumentMarkup(window.DatabaseApp.platformDocumentData("department", "print-test-department"));
  ["wrench", "book-open", "book", "solid-star", "flask", "tech-home"].forEach((iconName) => {
    assert.match(departmentPrintMarkup, new RegExp(`data-print-icon="${iconName}"`));
  });
  assert.match(departmentPrintMarkup, /platform-print-course-group-title/);
  assert.match(departmentPrintMarkup, /class="platform-print-careers career-guide-lines"><span class="career-guide-line">∘ 첫째 분야<\/span><span class="career-guide-line is-detail">- 첫째 세부 분야<\/span><span class="career-guide-line">∘ 둘째 분야<\/span>/);
  assert.doesNotMatch(departmentPrintMarkup, /icons\.svg#/);
  state.departmentDataset = previousDepartmentDataset;
  [[1435, 1000], [2200, 900], [900, 1800]].forEach(([width, height]) => {
    const placement = window.DatabaseApp.platformExportPlacement(width, height);
    assert.ok(placement.drawX >= 32);
    assert.ok(placement.drawY >= 32);
    assert.ok(1800 - placement.drawX - placement.drawWidth >= 32);
    assert.ok(1273 - placement.drawY - placement.drawHeight >= 32);
  });
  state.schools = [
    { id: "seoul-na", name: "나래고등학교", region: "서울특별시", admissionYears: [2026] },
    { id: "gyeonggi", name: "하늘고등학교", region: "경기도", admissionYears: [2026] },
    { id: "seoul-ga", name: "가람고등학교", region: "서울특별시", admissionYears: [2026] }
  ];
  state.tab = "admin";
  state.pendingCurriculum = null;
  window.DatabaseApp.renderAdmin();
  assert.match(root.innerHTML, /curriculum-format-notice[\s\S]*?<header>[\s\S]*?업로드 전 확인하세요\./);
  assert.match(root.innerHTML, /2025, 2026, 2027학년도 중 한 입학년도/);
  assert.match(root.innerHTML, /PDF는 텍스트를 선택할 수 있는 표 문서/);
  assert.match(root.innerHTML, /미리보기에서 학기별 과목과 선택 수를 확인/);
  assert.doesNotMatch(root.innerHTML, /curriculum-format-notice[\s\S]*?<mark>/);
  assert.match(root.innerHTML, /data-open-connected-school-list/);
  assert.match(root.innerHTML, /3개 학교/);
  assert.doesNotMatch(root.innerHTML, /하늘고등학교/);

  state.tab = "simulation";
  state.simulationSchoolSearch = "";
  window.DatabaseApp.renderSimulation();
  assert.match(root.innerHTML, /class="simulation-school-options"/);
  assert.doesNotMatch(root.innerHTML, /class="simulation-school-options" hidden/);
  assert.doesNotMatch(root.innerHTML, /data-simulation-school-id/);
  assert.doesNotMatch(root.innerHTML, /가람고등학교|나래고등학교|하늘고등학교/);

  state.simulationSchoolSearch = "서울";
  window.DatabaseApp.renderSimulation();
  assert.match(root.innerHTML, /data-simulation-school-search/);
  assert.match(root.innerHTML, /가람고등학교/);
  assert.match(root.innerHTML, /나래고등학교/);
  assert.doesNotMatch(root.innerHTML, /하늘고등학교/);
  assert.ok(root.innerHTML.indexOf("가람고등학교") < root.innerHTML.indexOf("나래고등학교"));

  state.tab = "admin";
  state.simulationSchoolSearch = "";
  state.pendingCurriculum = result;
  window.DatabaseApp.renderAdmin();
  assert.match(root.innerHTML, /curriculum-preview-overlay/);
  assert.match(root.innerHTML, /data-curriculum-region-toggle/);
  assert.match(root.innerHTML, /2026학년도 신입생/);
  assert.match(root.innerHTML, /공통·학교 지정과목/);
  assert.match(root.innerHTML, /COMMON · SCHOOL DESIGNATED/);
  assert.match(root.innerHTML, /공통·학교 지정 과목/);
  assert.match(root.innerHTML, /선택 옵션을 만든 뒤, 옵션별로 과목과 선택 수를 정하세요\./);
  assert.doesNotMatch(root.innerHTML, /과목을 이곳에 끌어 놓으세요\./);
  assert.match(root.innerHTML, /data-curriculum-preview-grade/);
  assert.doesNotMatch(root.innerHTML, /표준 양식 다운로드/);
  assert.match(root.innerHTML, /curriculum-entry-methods/);
  assert.match(root.innerHTML, /직접 등록/);
  assert.match(root.innerHTML, /신입생 편제표 업로드/);
  assert.match(root.innerHTML, /2025, 2026, 2027학년도 중 한 입학년도/);
  assert.match(root.innerHTML, /data-create-blank-curriculum><span>[\s\S]*icons\.svg#pencil[\s\S]*<\/span><strong>직접 등록<\/strong><small>/);
  assert.match(root.innerHTML, /data-request-curriculum-upload/);
  assert.match(root.innerHTML, /data-open-admin-login/);
  assert.doesNotMatch(root.innerHTML, /school-access-login/);
  assert.ok(root.innerHTML.indexOf("curriculum-entry-methods") < root.innerHTML.indexOf("curriculum-format-notice"));
  assert.doesNotMatch(root.innerHTML, /data-curriculum-year-toggle/);
  assert.doesNotMatch(root.innerHTML, /data-curriculum-year-option="0"/);
  assert.match(root.innerHTML, /CURRENT ADMISSION YEAR/);
  assert.match(root.innerHTML, /아래 ‘편제표 등록’은 현재 2026학년도 편제표 한 건만 저장합니다/);
  assert.doesNotMatch(root.innerHTML, /data-curriculum-preview-page/);
  assert.doesNotMatch(root.innerHTML, /data-curriculum-year-select/);
  assert.doesNotMatch(root.innerHTML, /data-curriculum-admission-year/);
  assert.ok(root.innerHTML.indexOf("curriculum-editor-school-fields") < root.innerHTML.indexOf("curriculum-current-year-panel"));
  assert.doesNotMatch(root.innerHTML, /data-curriculum-region-edit/);

  state.pendingCurriculum = window.DatabaseApp.createBlankCurriculumImport();
  window.DatabaseApp.renderAdmin();
  assert.match(root.innerHTML, /CURRICULUM EDITOR/);
  assert.match(root.innerHTML, /data-curriculum-year-toggle/);
  assert.match(root.innerHTML, /data-curriculum-year-option="0"/);
  assert.doesNotMatch(root.innerHTML, /유연 분석 결과를 확인하세요/);
  assert.doesNotMatch(root.innerHTML, /<header><div>[\s\S]*?<\/div><span>직접 작성<\/span><\/header>/);
  assert.match(root.innerHTML, /data-curriculum-semester-editor/);
  assert.match(root.innerHTML, /data-save-curriculum-draft/);
  assert.ok(root.innerHTML.indexOf("curriculum-region-field") < root.innerHTML.indexOf("data-curriculum-school-name"));
  assert.match(root.innerHTML, /<input[^>]*placeholder="예: 우리고등학교"[^>]*data-curriculum-school-name/);
  assert.doesNotMatch(root.innerHTML, /school-name-affix/);
  assert.match(root.innerHTML, /다른 입학년도 편제 불러오기/);
  assert.match(root.innerHTML, /data-reset-curriculum[^>]*disabled[^>]*>초기화<\/button>/);

  const blankForYearSwitch = state.pendingCurriculum;
  state.curriculumPreviewIndex = 0;
  window.DatabaseApp.markPendingCurriculaSaved();
  blankForYearSwitch.curricula[0].grades[0].semesters[0].common.push("공통국어1");
  const admissionYearOption = {
    dataset: { curriculumYearOption: "1" },
    matches() { return false; },
    closest(selector) { return selector === "[data-curriculum-year-option]" ? this : null; }
  };
  await root.dispatchTestEvent("click", { target: admissionYearOption });
  assert.equal(state.curriculumPreviewIndex, 0, "저장하지 않은 변경이 있으면 바로 입학년도를 전환하지 않아야 합니다.");
  assert.equal(curriculumLeaveDialog.open, true);
  await curriculumLeaveDialog.dispatchTestEvent("click", {
    target: {
      closest(selector) { return selector === "[data-confirm-curriculum-leave]" ? this : null; }
    }
  });
  assert.equal(state.curriculumPreviewIndex, 1, "경고에서 나가기를 확인한 뒤 선택한 입학년도로 전환해야 합니다.");
  assert.equal(curriculumLeaveDialog.open, false);
  state.curriculumPreviewIndex = 0;

  state.pendingCurriculum = null;
  state.schoolUser = null;
  state.accessRole = "";
  await root.dispatchTestEvent("click", {
    target: {
      closest(selector) { return selector === "[data-create-blank-curriculum]" ? this : null; },
      matches() { return false; }
    }
  });
  assert.equal(state.pendingCurriculum, null);
  assert.equal(state.schoolAuthDialogMode, "teacher");
  assert.equal(state.pendingCurriculumAction, "manual");

  state.schoolAuthDialogMode = "teacher";
  state.pendingCurriculumAction = "upload";
  state.schoolAuthStep = 1;
  window.DatabaseApp.renderAdmin();
  assert.match(root.innerHTML, /school-auth-overlay/);
  assert.match(root.innerHTML, /data-teacher-password-form/);
  assert.match(root.innerHTML, /등록 비밀번호 확인/);
  assert.match(root.innerHTML, /등록 비밀번호/);
  assert.doesNotMatch(root.innerHTML, /학교명/);
  assert.doesNotMatch(root.innerHTML, /data-auth-curriculum-file/);
  assert.match(root.innerHTML, /비밀번호 확인 후 다음/);
  state.schoolAuthStep = 2;
  state.schoolAuthSchoolName = "테스트고등학교";
  window.DatabaseApp.renderAdmin();
  assert.match(root.innerHTML, /data-teacher-school-form/);
  assert.match(root.innerHTML, /지역과 학교명 입력/);
  assert.ok(root.innerHTML.indexOf("data-school-auth-region-toggle") < root.innerHTML.indexOf('name="schoolName"'));
  assert.match(root.innerHTML, /data-school-auth-region-option/);
  assert.match(root.innerHTML, /name="schoolName"/);
  assert.match(root.innerHTML, /name="schoolName" value="테스트고등학교"/);
  assert.match(root.innerHTML, /name="region"/);
  assert.doesNotMatch(root.innerHTML, /school-name-affix/);
  assert.doesNotMatch(root.innerHTML, /<b>고등학교<\/b>/);
  assert.doesNotMatch(root.innerHTML, /name="password"/);
  assert.match(root.innerHTML, /다음 화면에서 업로드할 신입생 입학년도를 한 개 선택합니다/);
  state.schoolAuthStep = 3;
  window.DatabaseApp.renderAdmin();
  assert.match(root.innerHTML, /data-teacher-upload-form/);
  assert.match(root.innerHTML, /신입생 편제표 업로드/);
  assert.equal((root.innerHTML.match(/data-auth-curriculum-file/g) || []).length, 3);
  assert.match(root.innerHTML, /data-upload-admission-year="2027"/);
  assert.match(root.innerHTML, /data-upload-admission-year="2026"/);
  assert.match(root.innerHTML, /data-upload-admission-year="2025"/);
  assert.equal((root.innerHTML.match(/data-upload-year-select(?:\s|=)/g) || []).length, 3);
  assert.equal(state.schoolAuthUploadYear, null);
  assert.match(root.innerHTML, /value="2026" data-upload-year-select[^>]*aria-pressed="false"/);
  assert.match(root.innerHTML, /data-upload-year-slot="2026" hidden/);
  assert.match(root.innerHTML, /data-upload-year-slot="2025" hidden/);
  assert.match(root.innerHTML, /등록할 입학년도를 누르세요/);
  assert.match(root.innerHTML, /\.hwp,\.hwpx,\.pdf/);
  assert.doesNotMatch(root.innerHTML, /\smultiple(?:\s|>)/);
  assert.match(root.innerHTML, /data-upload-year-submit hidden disabled>파일 확인<\/button>/);
  const schoolsBeforeManualStatus = state.schools;
  state.schools = [{ id: "manual-school", name: state.schoolAuthSchoolName, region: state.schoolAuthRegion, admissionYears: [], curricula: [{ admissionYear: 2025, sourceFormat: "manual", grades: [], courseCount: 3 }] }];
  window.DatabaseApp.renderAdmin();
  assert.match(root.innerHTML, /data-upload-year-choice="2025"[^>]*data-upload-year-linked="true"[\s\S]*?data-upload-year-status>업로드 완료/);
  assert.match(root.innerHTML, /data-edit-uploaded-curriculum="2025"/);
  assert.match(root.innerHTML, /data-upload-year-choice="2026"[^>]*data-upload-year-linked="false"[\s\S]*?data-upload-year-status>업로드 전/);
  state.schools = schoolsBeforeManualStatus;
  assert.doesNotMatch(root.innerHTML, /현재 편제표 연동됨|업로드 대상으로 선택됨|선택하기/);
  state.schoolAuthDialogMode = "";
  state.schoolAuthStep = 1;
  state.pendingCurriculumAction = "";

  const blank = window.DatabaseApp.createBlankCurriculumImport();
  assert.deepEqual(blank.curricula.map((curriculum) => curriculum.admissionYear), [2027, 2026, 2025]);
  blank.curricula.forEach((curriculum) => assert.deepEqual(curriculum.grades.map((grade) => grade.grade), [1, 2, 3]));
  // The subsequent editing and draft checks use a workspace from before 2027 was added.
  blank.curricula = blank.curricula.filter((curriculum) => curriculum.admissionYear !== 2027);
  assert.equal(window.DatabaseApp.schoolNamePrefix("우리고등학교"), "우리");
  assert.equal(window.DatabaseApp.completeSchoolName("우리"), "우리고등학교");
  assert.equal(window.DatabaseApp.completeSchoolName("우리고등학교"), "우리고등학교");
  assert.equal(window.DatabaseApp.completeSchoolName("우리고등학교고등학교"), "우리고등학교");

  const copiedCurriculum = JSON.parse(JSON.stringify(blank.curricula[1]));
  const copiedAdmissionYear = copiedCurriculum.admissionYear;
  assert.equal(window.DatabaseApp.copyCurriculumStructure(copiedCurriculum, result.curricula[0]), true);
  assert.equal(copiedCurriculum.admissionYear, copiedAdmissionYear);
  assert.deepEqual(copiedCurriculum.grades, result.curricula[0].grades);

  state.pendingCurriculum = blank;
  const curriculumSchoolInput = {
    value: "원주여자고등학교고등학교",
    matches(selector) { return selector === "[data-curriculum-school-name]"; }
  };
  await root.dispatchTestEvent("change", { target: curriculumSchoolInput });
  assert.equal(curriculumSchoolInput.value, "원주여자고등학교");
  assert.equal(blank.schoolName, "원주여자고등학교");
  assert.ok(blank.curricula.every((curriculum) => curriculum.schoolName === "원주여자고등학교"));
  curriculumAlertDialog.close();
  await root.dispatchTestEvent("click", {
    target: {
      closest(selector) { return selector === "[data-publish-curriculum]" ? this : null; },
      matches() { return false; }
    }
  });
  assert.equal(curriculumAlertDialog.open, true);
  assert.equal(curriculumAlertTitle.textContent, "등록 전 확인할 항목이 있습니다");
  assert.match(curriculumAlertMessage.textContent, /2026년 입학생 편제표에 과목이 없습니다/);
  assert.doesNotMatch(curriculumAlertMessage.textContent, /2025년 입학생 편제표에 과목이 없습니다/);
  curriculumAlertDialog.close();

  window.DatabaseApp.copyCurriculumStructure(blank.curricula[0], result.curricula[0]);
  state.curriculumPreviewIndex = 1;
  state.schoolUser = { id: "teacher-test" };
  state.accessRole = "teacher";
  window.DatabaseApp.renderAdmin();
  assert.match(root.innerHTML, /data-curriculum-copy-option="pending:0"[^>]*data-source-label="2026년 입학생 · 현재 작성 중"/);
  assert.doesNotMatch(root.innerHTML, /<select[^>]*data-curriculum-copy-source/);
  assert.match(root.innerHTML, /현재 선택한 2025학년도 신입생 편제표 한 건만 등록됩니다/);
  const curriculumCopySelect = { value: "pending:0", dataset: { sourceLabel: "2026년 입학생 · 현재 작성 중" } };
  const curriculumCopyTools = { querySelector() { return curriculumCopySelect; } };
  const curriculumCopyButton = {
    dataset: { curriculumIndex: "1" },
    disabled: false,
    textContent: "편제 불러오기",
    closest(selector) {
      if (selector === "[data-copy-curriculum-year]") return this;
      if (selector === ".curriculum-copy-tools") return curriculumCopyTools;
      return null;
    },
    matches() { return false; }
  };
  await root.dispatchTestEvent("click", { target: curriculumCopyButton, preventDefault() {} });
  assert.deepEqual(blank.curricula[1].grades, blank.curricula[0].grades);
  assert.equal(blank.curricula[1].admissionYear, 2025);

  blank.region = "강원특별자치도";
  blank.sourceFormat = "freshman-three-file-batch";
  blank.curricula.forEach((curriculum) => {
    curriculum.region = "강원특별자치도";
    curriculum.sourceFormat = "freshman-three-year-standard";
  });
  let autoSavedWorkspace = null;
  let publishedCurriculum = null;
  const publishOrder = [];
  window.SchoolStore.saveCurriculumDraft = async (input) => {
    publishOrder.push("workspace-backup");
    autoSavedWorkspace = JSON.parse(JSON.stringify(input));
    return { id: "draft-latest", updatedAt: "2026-09-05T12:00:00.000Z" };
  };
  window.SchoolStore.publishCurriculum = async (input) => {
    publishOrder.push("publish-current-screen");
    publishedCurriculum = JSON.parse(JSON.stringify(input));
    return {
      schools: [{ id: "wonju-girls", name: "원주여자고등학교", region: "강원특별자치도", admissionYears: [2025] }],
      selectedSchool: { id: "wonju-girls", name: "원주여자고등학교", region: "강원특별자치도", admissionYears: [2025] },
      selectedAdmissionYear: 2025,
      curriculum: JSON.parse(JSON.stringify(input)),
      user: { id: "teacher-test" },
      accessRole: "teacher",
      connection: "online",
      action: "updated"
    };
  };
  const publishLatestButton = {
    disabled: false,
    isConnected: true,
    textContent: "편제표 등록",
    closest(selector) { return selector === "[data-publish-curriculum]" ? this : null; },
    matches() { return false; }
  };
  await root.dispatchTestEvent("click", { target: publishLatestButton });
  assert.deepEqual(publishOrder, ["publish-current-screen", "workspace-backup"]);
  assert.equal(autoSavedWorkspace.data.curricula.length, 2);
  assert.equal(autoSavedWorkspace.data.lastEditedAdmissionYear, 2025);
  assert.deepEqual(autoSavedWorkspace.data.curricula[1].grades, blank.curricula[1].grades);
  assert.ok(autoSavedWorkspace.data.curricula[1].grades.some((grade) => grade.options.length > 0));
  assert.equal(publishedCurriculum.admissionYear, 2025);
  assert.deepEqual(publishedCurriculum.grades, blank.curricula[1].grades);
  assert.ok(publishedCurriculum.grades.some((grade) => grade.options.length > 0));
  assert.equal(state.curriculumDraftId, "draft-latest");
  assert.match(curriculumAlertMessage.textContent, /현재 작업 화면의 편제표를 그대로 등록/);
  assert.match(curriculumAlertMessage.textContent, /다음 입학년도 업로드 화면으로 돌아갑니다/);
  await curriculumAlertDialog.dispatchTestEvent("click", {
    target: {
      closest(selector) { return selector === "[data-curriculum-alert-close]" ? this : null; }
    }
  });
  assert.equal(state.pendingCurriculum, null);
  assert.equal(state.schoolAuthDialogMode, "teacher");
  assert.equal(state.schoolAuthStep, 3);
  assert.equal(state.schoolAuthUploadYear, null);
  assert.match(root.innerHTML, /2025학년도 신입생/);
  assert.match(root.innerHTML, /업로드 완료/);
  assert.match(root.innerHTML, /class="curriculum-upload-year-choice[^"]*is-linked[^"]*"[^>]*data-upload-year-choice="2025"/);
  assert.match(root.innerHTML, /data-edit-uploaded-curriculum="2025"/);
  assert.doesNotMatch(root.innerHTML, /편제표 등록이 완료되었습니다|다음으로 2026학년도를 선택했습니다/);
  assert.doesNotMatch(root.innerHTML, /curriculum-year-workspace-selector/);

  window.SchoolStore.loadCurriculumForCopy = async () => JSON.parse(JSON.stringify(publishedCurriculum));
  const editUploadedCurriculumButton = {
    dataset: { editUploadedCurriculum: "2025" },
    disabled: false,
    isConnected: true,
    textContent: "편제표 수정",
    closest(selector) { return selector === "[data-edit-uploaded-curriculum]" ? this : null; },
    matches() { return false; }
  };
  await root.dispatchTestEvent("click", { target: editUploadedCurriculumButton });
  assert.equal(state.schoolAuthDialogMode, "");
  assert.equal(state.pendingCurriculum.sourceFormat, "admin-edit");
  assert.equal(state.pendingCurriculum.admissionYear, 2025);

  state.schoolAuthDialogMode = "";
  state.schoolAuthStep = 1;
  window.DatabaseApp.openStoredCurriculumDraft({
    id: "draft-latest",
    updatedAt: "2026-09-05T12:00:00.000Z",
    data: autoSavedWorkspace.data
  }, { schoolName: "원주여자고등학교", region: "강원특별자치도" });
  assert.equal(state.curriculumPreviewIndex, 1, "다시 접속하면 마지막으로 등록한 2025학년도 편집 화면을 열어야 합니다.");
  assert.ok(state.pendingCurriculum.curricula[1].grades.some((grade) => grade.options.length > 0));

  let publishedWithoutDraft = 0;
  window.SchoolStore.publishCurriculum = async (input) => {
    publishedWithoutDraft += 1;
    return {
      schools: [{ id: "wonju-girls", name: "원주여자고등학교", region: "강원특별자치도", admissionYears: [2025] }],
      selectedSchool: { id: "wonju-girls", name: "원주여자고등학교", region: "강원특별자치도", admissionYears: [2025] },
      selectedAdmissionYear: 2025,
      curriculum: JSON.parse(JSON.stringify(input)),
      user: { id: "teacher-test" },
      accessRole: "teacher",
      connection: "online",
      action: "updated"
    };
  };
  window.SchoolStore.saveCurriculumDraft = async () => { throw new Error("draft unavailable"); };
  await root.dispatchTestEvent("click", { target: publishLatestButton });
  assert.equal(publishedWithoutDraft, 1, "임시저장 실패와 관계없이 현재 작업 화면은 등록해야 합니다.");
  assert.match(curriculumAlertMessage.textContent, /현재 작업 화면의 편제표는 정상적으로 등록했습니다/);

  const resetCurriculumButton = {
    dataset: { curriculumIndex: "1" },
    closest(selector) { return selector === "[data-reset-curriculum]" ? this : null; },
    matches() { return false; }
  };
  await root.dispatchTestEvent("click", { target: resetCurriculumButton });
  assert.equal(state.pendingCurriculum.curricula[1].courseCount, 0);
  assert.equal(state.pendingCurriculum.curricula[1].unlistedCourseCount, 0);
  assert.ok(state.pendingCurriculum.curricula[1].grades.every((grade) => grade.semesters.every((semester) => (
    semester.common.length === 0
      && semester.standalone.length === 0
      && semester.electives.length === 0
      && semester.options.length === 0
  ))));

  state.pendingCurriculum = result;
  state.curriculumCoursePicker = {
    curriculumIndex: 0,
    grade: 2,
    semester: 1,
    lane: "common",
    optionIndex: "",
    title: "공통·학교 지정과목",
    selectedKeys: []
  };
  window.DatabaseApp.renderAdmin();
  assert.match(root.innerHTML, /curriculum-course-picker-overlay/);
  assert.match(root.innerHTML, /과목을 한꺼번에 선택하세요/);
  assert.match(root.innerHTML, /기술·가정/);
  assert.doesNotMatch(root.innerHTML, /data-curriculum-custom-course-form/);

  state.curriculumCoursePicker.lane = "standalone";
  state.curriculumCoursePicker.title = "개별 선택 과목";
  window.DatabaseApp.renderAdmin();
  assert.match(root.innerHTML, /data-toggle-curriculum-custom-course/);
  assert.match(root.innerHTML, /＋ 직접 추가/);
  assert.doesNotMatch(root.innerHTML, /data-curriculum-custom-course-form/);
  assert.ok(root.innerHTML.indexOf("data-toggle-curriculum-custom-course") < root.innerHTML.indexOf("data-confirm-curriculum-course-picker"));

  state.curriculumCoursePicker.customEntryOpen = true;
  window.DatabaseApp.renderAdmin();
  assert.match(root.innerHTML, /data-curriculum-custom-course-form/);
  assert.match(root.innerHTML, /목록에 없는 과목은 ‘기타’로 분류됩니다/);
  assert.match(root.innerHTML, /<button type="submit">저장<\/button>/);

  const customCourseInput = { value: "학교자율탐구", focus() {}, select() {} };
  const customCourseForm = {
    querySelector(selector) { return selector === "input[name='customCourse']" ? customCourseInput : null; },
    closest(selector) { return selector === "[data-curriculum-custom-course-form]" ? this : null; }
  };
  await root.dispatchTestEvent("submit", { target: customCourseForm, preventDefault() {} });
  assert.deepEqual(state.curriculumCoursePicker.customCourses, ["학교자율탐구"]);
  assert.equal(state.curriculumCoursePickerCategory, "기타");
  assert.equal(state.curriculumCoursePicker.customEntryOpen, false);

  const confirmCustomCourse = {
    closest(selector) { return selector === "[data-confirm-curriculum-course-picker]" ? this : null; },
    matches() { return false; }
  };
  await root.dispatchTestEvent("click", { target: confirmCustomCourse, preventDefault() {} });
  assert.ok(result.curricula[0].grades[1].semesters[0].standalone.includes("학교자율탐구"));
  assert.ok(Object.values(result.curricula[0].courseMetadata).some((metadata) => metadata.category === "기타"));

  state.curriculumCoursePicker = null;
  const legacyMetadataKey = Object.keys(result.curricula[0].courseMetadata).find((key) => result.curricula[0].courseMetadata[key].category === "기타");
  result.curricula[0].courseMetadata[legacyMetadataKey].category = "고시 외 과목";
  window.DatabaseApp.renderAdmin();
  assert.equal(result.curricula[0].courseMetadata[legacyMetadataKey].category, "기타", "기존 저장값도 편집 화면에서 기타로 변환해야 합니다.");
  assert.doesNotMatch(root.innerHTML, /고시 외 과목/);

  state.selectedSchool = { id: "test-school", name: "테스트고등학교", region: "강원특별자치도" };
  state.selectedAdmissionYear = 2026;
  state.curriculum = result.curricula[0];
  state.curriculum.id = "curriculum-test-id";
  state.schoolUser = { id: "admin-test", email: "admin@example.com" };
  state.accessRole = "admin";
  window.DatabaseApp.renderAdmin();
  assert.match(root.innerHTML, /편제표 열어 수정/);
  assert.match(root.innerHTML, /data-delete-curriculum/);
  assert.match(root.innerHTML, /data-delete-school/);
  assert.match(root.innerHTML, /강원특별자치도 · 2026년 입학생/);
  assert.match(root.innerHTML, /편제표 연동됨/);
  assert.match(root.innerHTML, /2026년 입학생/);

  const settingsWriteCountBeforeSimulation = settingsWrites.length;
  await root.dispatchTestEvent("click", {
    target: {
      dataset: { selectionKey: "grade-2:test-option", courseName: "물리학", choose: "1" },
      closest(selector) { return selector === "[data-curriculum-choice]" ? this : null; },
      matches() { return false; }
    }
  });
  assert.deepEqual(state.simulationSelections["grade-2:test-option"], ["물리학"]);
  assert.equal(settingsWrites.length, settingsWriteCountBeforeSimulation, "모의 수강신청 선택은 브라우저 설정에 저장하면 안 됩니다.");

  state.simulationHistoryOpen = true;
  window.DatabaseApp.renderSimulation();
  assert.match(root.innerHTML, /<h2>수강 완료 과목<\/h2>/);
  assert.match(root.innerHTML, /실제로 수강한 과목이 맞는지 확인하세요\./);
  assert.doesNotMatch(root.innerHTML, /STEP 01 · COMPLETED CURRICULUM/);
  assert.doesNotMatch(root.innerHTML, /지금까지의 공통·지정과목과 선택 내역/);
  assert.match(root.innerHTML, /공통·학교 지정과목/);
  assert.match(root.innerHTML, /STUDENT ELECTIVES/);
  assert.match(root.innerHTML, /<h3>선택 과목<\/h3>/);
  assert.match(root.innerHTML, /수강 완료 과목/);
  assert.doesNotMatch(root.innerHTML, /기이수/);
  assert.match(root.innerHTML, /공통 과목/);
  assert.match(root.innerHTML, /다음 · 2학년 선택/);
  assert.doesNotMatch(root.innerHTML, /1학년 과목 확인/);

  state.simulationHistoryOpen = false;
  state.simulationResultOpen = true;
  window.DatabaseApp.renderSimulation();
  assert.match(root.innerHTML, /COMPLETED COURSES/);
  assert.match(root.innerHTML, /<h2>수강 완료 과목<\/h2>/);
  assert.doesNotMatch(root.innerHTML, /현재까지 들은 과목/);
  assert.match(root.innerHTML, /data-complete-simulation/);
  assert.doesNotMatch(root.innerHTML, /class="simulation-complete-action" href="index\.html"/);

  const previousValidationDataset = state.departmentDataset;
  const selectedValidationCourse = "공통 과목";
  state.departmentDataset = {
    meta: {},
    fields: [{ name: "자연", departmentCount: 1, commonSubjects: [] }],
    departments: [{
      id: "department-validation-test",
      field: "자연",
      name: "검증 테스트학과",
      guide: {},
      relatedSubjects: [selectedValidationCourse, "검증 미선택 과목"],
      reflectedSubjects: [{ name: selectedValidationCourse, universities: ["테스트대학교"] }]
    }]
  };
  state.simulationValidationPickerOpen = true;
  window.DatabaseApp.renderSimulation();
  assert.match(root.innerHTML, /data-simulation-validation-search/);
  assert.doesNotMatch(root.innerHTML, /class="simulation-validation-department-group"/);
  assert.match(root.innerHTML, /data-simulation-validation-results-panel aria-live="polite" hidden/);
  state.simulationValidationSearch = "검증";
  window.DatabaseApp.renderSimulation();
  assert.match(root.innerHTML, /class="simulation-validation-department-group"/);
  assert.match(root.innerHTML, /data-simulation-validation-department="department-validation-test"/);
  assert.doesNotMatch(root.innerHTML, /<select[^>]+data-simulation-validation-department/);
  await root.dispatchTestEvent("click", {
    target: {
      dataset: { simulationValidationDepartment: "department-validation-test" },
      closest(selector) { return selector === "[data-simulation-validation-department]" ? this : null; },
      matches() { return false; }
    }
  });
  assert.equal(state.simulationValidationDepartmentId, "department-validation-test");
  assert.match(root.innerHTML, /simulation-validation-course-group/);
  assert.match(root.innerHTML, /class="simulation-validation-section-heading"/);
  assert.match(root.innerHTML, /반영 과목 <b>중요<\/b>/);
  assert.match(root.innerHTML, /class="simulation-validation-course-open"[^>]+data-simulation-course/);
  assert.doesNotMatch(root.innerHTML, /simulation-validation-legend/);
  assert.match(root.innerHTML, /class="simulation-validation-university-badge">1개 대학<\/small><em>/);
  assert.doesNotMatch(root.innerHTML, /1개 대학 반영/);
  assert.match(root.innerHTML, /class="is-selected\s/);
  assert.match(root.innerHTML, /class="is-missing\s/);
  const validationPrintData = window.DatabaseApp.platformDocumentData("simulation");
  const validationPrintMarkup = window.DatabaseApp.platformPrintDocumentMarkup(validationPrintData);
  assert.equal(validationPrintData.pages.length, 2);
  assert.equal((validationPrintMarkup.match(/data-platform-print-page=/g) || []).length, 2);
  assert.match(validationPrintMarkup, /is-simulation-validation-print/);
  assert.match(validationPrintMarkup, /검증 테스트학과 학과 검증/);
  state.simulationValidationDepartmentId = "";
  state.simulationValidationPickerOpen = false;
  state.departmentDataset = previousValidationDataset;
  assert.equal(window.DatabaseApp.platformDocumentData("simulation").pages.length, 1);

  state.tab = "simulation";
  state.simulationResultUnlocked = true;
  state.simulationResultOpen = true;
  state.simulationHistoryOpen = false;
  await window.dispatchTestEvent("pagehide");
  assert.deepEqual(state.simulationSelections, {});
  assert.deepEqual(state.simulationSubjects, []);
  assert.equal(state.simulationResultUnlocked, false);
  assert.equal(state.simulationResultOpen, false);
  assert.equal(state.simulationHistoryOpen, true);
  root.innerHTML = "<section class=\"simulation-final-document\">이전 결과</section>";
  await window.dispatchTestEvent("pageshow", { persisted: true });
  assert.doesNotMatch(root.innerHTML, /simulation-final-document/);
  assert.match(root.innerHTML, /<h2>수강 완료 과목<\/h2>/);

  state.selectedAdmissionYear = 2025;
  state.curriculum = freshmanResult.curricula[0];
  state.simulationHistoryOpen = true;
  window.DatabaseApp.renderSimulation();
  assert.match(root.innerHTML, /실제로 수강한 과목이 맞는지 확인하세요\./);
  assert.match(root.innerHTML, /다음 · 3학년 선택/);
  assert.doesNotMatch(root.innerHTML, /다음 · 2학년 선택/);

  curriculumAlertDialog.close();
  const lockedSemesterTarget = {
    closest(selector) { return selector === "[data-semester-lock-info]" ? this : null; },
    matches() { return false; }
  };
  await root.dispatchTestEvent("click", { target: lockedSemesterTarget });
  assert.equal(curriculumAlertDialog.open, true);
  assert.equal(curriculumAlertTitle.textContent, "2학기는 아직 선택할 수 없습니다");
  assert.match(curriculumAlertMessage.textContent, /1학기 선택을 완료하면 2학기 선택 옵션이 열립니다/);
  await curriculumAlertDialog.dispatchTestEvent("click", {
    target: { closest(selector) { return selector === "[data-curriculum-alert-close]" ? this : null; } }
  });
  assert.equal(curriculumAlertDialog.open, false);

  const commonDisclosure = window.DatabaseApp.departmentCommonDisclosureMarkup({
    name: "인문",
    commonSubjects: [{ name: "공통국어1" }, { name: "공통영어1" }]
  });
  assert.match(commonDisclosure, /department-common-click/);
  assert.match(commonDisclosure, /C L I C K/);

  detailDialog.close();
  const recommendedCourseName = dataset.rows[0][dataset.columns[0]];
  await root.dispatchTestEvent("click", {
    target: {
      dataset: { recommendCourse: recommendedCourseName },
      closest(selector) { return selector === "[data-recommend-course]" ? this : null; },
      matches() { return false; }
    }
  });
  assert.equal(detailDialog.open, true);
  assert.equal(detailDialog.classList.contains("is-course-dialog"), true);
  assert.match(detailContent.innerHTML, /course-dialog-sections/);

  detailDialog.close();
  state.tab = "simulation";
  state.simulationResultOpen = true;
  await root.dispatchTestEvent("click", {
    target: {
      dataset: { simulationCourse: recommendedCourseName },
      closest(selector) { return selector === "[data-simulation-course]" ? this : null; },
      matches() { return false; }
    }
  });
  assert.equal(detailDialog.open, true);
  assert.equal(state.tab, "simulation");
  assert.equal(state.simulationResultOpen, true);
  assert.equal(detailDialog.classList.contains("is-course-dialog"), true);
  assert.match(detailContent.innerHTML, /course-dialog-sections/);
  detailDialog.close();
  await detailDialog.dispatchTestEvent("close", {});
  assert.equal(state.tab, "simulation");
  assert.equal(state.simulationResultOpen, true);

  window.DatabaseApp.openRecord(0);
  assert.match(detailContent.innerHTML, /course-dialog-head/);
  assert.match(detailContent.innerHTML, /course-dialog-sections/);
  assert.equal(detailDialog.classList.contains("is-course-dialog"), true);

  state.dialogParentView = {
    markup: '<section data-restored-department>수학과 안내</section>',
    modeClasses: ["is-major-dialog"],
    scrollTop: 87,
    focusCourseName: recommendedCourseName,
    dialogDepartmentId: "department-math",
    dialogSubjectKind: "reflectedSubjects",
    dialogSubjectName: recommendedCourseName,
    dialogBookIndex: -1,
    dialogRecordIndex: -1,
    dialogReturnToRecommend: false,
    recommendField: "자연",
    recommendDepartmentId: "",
    recommendSection: "",
    comparisonOpen: false
  };
  const returnedToDepartment = window.DatabaseApp.closeDetailDialog();
  assert.equal(returnedToDepartment, false);
  assert.equal(detailDialog.open, true);
  assert.equal(detailDialog.classList.contains("is-course-dialog"), false);
  assert.equal(detailDialog.classList.contains("is-major-dialog"), true);
  assert.match(detailContent.innerHTML, /data-restored-department/);
  assert.equal(detailDialog.scrollTop, 87);
  assert.equal(state.dialogDepartmentId, "department-math");
  assert.equal(window.DatabaseApp.closeDetailDialog(), true);
  assert.equal(detailDialog.open, false);

  state.simulationResultUnlocked = true;
  state.simulationResultOpen = true;
  state.simulationHistoryOpen = false;
  window.DatabaseApp.renderSimulation();
  await root.dispatchTestEvent("click", {
    target: {
      disabled: false,
      closest(selector) { return selector === "[data-complete-simulation]" ? this : null; },
      matches() { return false; }
    }
  });
  assert.equal(state.tab, "simulation");
  assert.equal(state.selectedSchool, null);
  assert.equal(state.curriculum, null);
  assert.equal(state.simulationResultOpen, false);
  assert.match(root.innerHTML, /학교 선택 열기/);

  mock.timers.enable({ apis: ["Date"], now: new Date(2026, 11, 14) });
  try {
    state.selectedSchool = { id: "test-school", name: "테스트고등학교", region: "강원특별자치도" };
    state.selectedAdmissionYear = 2027;
    state.curriculum = singleYearResult.curricula[0];
    window.DatabaseApp.renderSimulation();
    assert.match(root.innerHTML, /<h2>1학년 과목 확인<\/h2>/);
    assert.match(root.innerHTML, /data-simulation-grade="1"\s+aria-current="step"><span>01<\/span>/);
    assert.match(root.innerHTML, /공통국어1/);
    assert.doesNotMatch(root.innerHTML, /data-open-simulation-history|data-simulation-prev-grade|simulation-history-stage/);
    assert.match(root.innerHTML, /data-show-simulation-result[^>]*><span>04<\/span>/);

    await root.dispatchTestEvent("click", {
      target: { closest(selector) { return selector === "[data-simulation-next-grade]" ? this : null; } }
    });
    assert.match(root.innerHTML, /<h2>2학년 과목 확인<\/h2>/);
    await root.dispatchTestEvent("click", {
      target: { closest(selector) { return selector === "[data-simulation-prev-grade]" ? this : null; } }
    });
    assert.match(root.innerHTML, /<h2>1학년 과목 확인<\/h2>/);
  } finally {
    mock.timers.reset();
  }

  console.log("curriculum parser tests passed");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
