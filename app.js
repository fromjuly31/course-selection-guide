(async () => {
  "use strict";

  const store = window.DatabaseStore;
  const schoolStore = window.SchoolStore;
  const root = document.querySelector("#app-root");
  const detailDialog = document.querySelector("#record-dialog");
  const detailContent = document.querySelector("[data-record-dialog-content]");
  const recommendNoticeDialog = document.querySelector("#recommend-notice-dialog");
  const curriculumAlertDialog = document.querySelector("#curriculum-alert-dialog");
  const curriculumAlertTitle = document.querySelector("#curriculum-alert-title");
  const curriculumAlertMessage = document.querySelector("#curriculum-alert-message");
  const curriculumLeaveDialog = document.querySelector("#curriculum-leave-dialog");
  const toast = document.querySelector("[data-app-toast]");
  let curriculumAlertConfirmAction = null;
  let curriculumLeaveConfirmAction = null;

  // 학교의 엑셀 정책이 달라지면 이 별칭 목록만 수정하면 된다.
  // 첫 번째 항목은 관리자 화면에 표시할 표준 열 이름이다.
  const REQUIRED_COLUMN_ALIASES = {
    "학과": ["학과", "학과명", "전공", "전공명"],
    "반영과목": ["반영과목", "반영 과목", "권장 선택과목", "선택과목"]
  };
  const COLUMN_ALIASES = {
    courseName: ["과목명", "교과목명", "교과목"],
    courseType: ["과목유형", "과목 유형"],
    department: REQUIRED_COLUMN_ALIASES["학과"],
    subjects: REQUIRED_COLUMN_ALIASES["반영과목"],
    category: ["교과군", "계열", "분야", "영역", "교과"],
    courseClass: ["과목 구분", "과목구분"],
    selectionType: ["선택과목의 종류", "선택과목 종류", "선택 유형"],
    achievement: ["성취도"],
    rankGrade: ["석차등급", "석차 등급"],
    csat: ["수능 출제 여부", "수능출제여부"],
    recommendation: ["이 과목을 누구에게 추천하나요?", "추천 대상", "추천대상"],
    mainContent: ["과목의 주요 내용", "주요 내용", "주요내용"],
    faq1: ["그 외 질문 1"],
    faq2: ["그 외 질문 2"],
    science: ["과학 권장과목", "과학권장과목", "권장과학과목"],
    university: ["대학명", "대학교", "학교명"],
    description: ["이 과목은 어떤 과목인가요?", "안내", "설명", "비고", "상세내용"]
  };
  const MULTI_VALUE_COLUMNS = /(반영\s*과목|권장\s*과목|선택\s*과목|관련\s*진로|키워드)/i;
  const NUMERIC_COLUMNS = /^(학점|단위수|선택가능수|정원|모집인원|입학년도|학년도)$/i;
  const FILE_SIZE_LIMIT = 100 * 1024 * 1024;
  const LARGE_FILE_NOTICE = 20 * 1024 * 1024;
  const PREVIEW_PAGE_SIZE = 25;
  const VIEW_PAGE_SIZE = 18;
  const PLATFORM_EXPORT_WIDTH = 1800;
  const PLATFORM_EXPORT_HEIGHT = 1273;
  const PLATFORM_EXPORT_SAFE_PADDING = 32;
  const PLATFORM_PRINTABLE_WIDTH_MM = 287;
  const PLATFORM_PRINTABLE_HEIGHT_MM = 200;
  const SUPPORTED_ADMISSION_YEARS = Object.freeze(schoolStore?.admissionYears || [2027, 2026, 2025]);
  const CURRICULUM_FILE_EXTENSIONS = Object.freeze(["xlsx", "xls", "hwp", "hwpx", "pdf"]);
  const CURRICULUM_FILE_FORMATS = "엑셀(.xlsx, .xls), 한글(.hwp, .hwpx), PDF(.pdf)";
  const SCHOOL_REGIONS = Object.freeze(Array.isArray(schoolStore?.regions) ? [...schoolStore.regions] : []);
  const FIRST_GRADE_COMMON_BY_SEMESTER = Object.freeze({
    1: Object.freeze(["공통국어1", "공통수학1", "공통영어1", "한국사1", "통합사회1", "통합과학1", "과학탐구실험1", "체육1"]),
    2: Object.freeze(["공통국어2", "공통수학2", "공통영어2", "한국사2", "통합사회2", "통합과학2", "과학탐구실험2", "체육2"])
  });
  const COURSE_GROUP_ORDER = ["국어", "수학", "영어", "사회(역사/도덕 포함)", "과학", "체육", "예술", "기술·가정", "정보", "제2외국어/한문", "교양"];
  const COURSE_GROUP_PALETTES = {
    core: ["#27805d", "#e6f5ed"],
    inquiry: ["#176a78", "#e2f3f5"],
    arts: ["#a44f83", "#f8e8f2"],
    technology: ["#a46b16", "#fbf0dc"],
    humanities: ["#6956c8", "#eeebff"]
  };
  const COURSE_GROUP_THEMES = {
    "국어": "core", "수학": "core", "영어": "core",
    "사회(역사/도덕 포함)": "inquiry", "과학": "inquiry",
    "체육": "arts", "예술": "arts",
    "기술·가정": "technology", "정보": "technology",
    "제2외국어/한문": "humanities", "교양": "humanities"
  };
  const COURSE_GROUP_ICONS = {
    "국어": "book-open", "수학": "calculator", "영어": "globe", "사회(역사/도덕 포함)": "landmark",
    "과학": "flask", "체육": "sports", "예술": "arts", "기술·가정": "tech-home",
    "정보": "computer", "제2외국어/한문": "languages", "교양": "graduation"
  };
  const DEPARTMENT_FIELD_VISUALS = {
    "인문": { icon: "book-open", accent: "#6956c8", soft: "#eeebff", description: "언어·문학·역사·철학을 통해 사람과 문화를 탐구합니다." },
    "사회": { icon: "landmark", accent: "#2671a5", soft: "#e7f2fa", description: "사회 현상과 제도, 공동체의 변화를 폭넓게 살펴봅니다." },
    "자연": { icon: "leaf", accent: "#27805d", soft: "#e6f5ed", description: "수학과 기초과학으로 자연의 원리와 생명 현상을 탐구합니다." },
    "공학": { icon: "wrench", accent: "#176a78", soft: "#e2f3f5", description: "과학 원리를 기술과 설계로 연결해 문제를 해결합니다." },
    "의학": { icon: "heart", accent: "#b95362", soft: "#fae9ec", description: "생명과 건강을 이해하고 돌봄과 치료의 길을 탐색합니다." },
    "교육": { icon: "graduation", accent: "#a46b16", soft: "#fbf0dc", description: "배움과 성장을 설계하며 교육 현장의 전문성을 기릅니다." },
    "예체능": { icon: "palette", accent: "#a44f83", soft: "#f8e8f2", description: "감각과 표현, 신체 활동을 창의적인 결과로 발전시킵니다." },
    "기타": { icon: "shapes", accent: "#586c76", soft: "#eaf0f2", description: "여러 학문을 융합해 새롭게 등장하는 진로를 탐색합니다." }
  };

  const KOREA_DATE_FORMATTER = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  });

  function koreaDateKey(date = new Date()) {
    const parts = Object.fromEntries(KOREA_DATE_FORMATTER.formatToParts(date).map((part) => [part.type, part.value]));
    return `${parts.year}-${parts.month}-${parts.day}`;
  }

  const pageParams = new URLSearchParams(location.search);
  const requestedTab = pageParams.get("tab");
  const allowedTabs = ["subjects", "departments", "recommend", "simulation", "admin"];
  const initialTab = requestedTab === "view" ? "departments" : requestedTab;
  const savedSettings = store.getSettings();
  const initialKoreaDate = koreaDateKey();
  // 모의 수강신청은 학생마다 새로 시작하는 일회성 작업이다.
  // 이전 버전이 localStorage에 남긴 선택값도 시작 시 즉시 제거한다.
  const transientSimulationSettingKeys = ["simulationSubjects", "schoolSelections", "completedCourseSelections"];
  const hasPersistedSimulationSettings = transientSimulationSettingKeys.some((key) => Object.prototype.hasOwnProperty.call(savedSettings, key));
  transientSimulationSettingKeys.forEach((key) => { delete savedSettings[key]; });
  if (hasPersistedSimulationSettings) store.saveSettings(savedSettings);
  const state = {
    tab: allowedTabs.includes(initialTab) ? initialTab : "subjects",
    dataset: { meta: {}, columns: [], rows: [] },
    departmentDataset: { meta: {}, fields: [], departments: [] },
    notices: [],
    subjectSearch: pageParams.get("q") || "",
    subjectCategory: "전체",
    departmentField: initialTab === "departments" ? pageParams.get("field") || "" : "",
    departmentSearch: initialTab === "departments" ? pageParams.get("q") || "" : "",
    departmentCommonOpen: false,
    recommendStep: 1,
    recommendMaxStep: 1,
    recommendField: "",
    recommendDepartmentId: "",
    recommendDepartmentIds: [],
    recommendDepartmentSearch: "",
    recommendKeywords: [],
    recommendSection: initialTab === "recommend" && ["common", "departments"].includes(pageParams.get("section"))
      ? pageParams.get("section")
      : initialTab === "recommend" && pageParams.get("department") ? "departments" : "",
    comparisonIds: (pageParams.get("compare") || "").split(",").filter(Boolean).slice(0, 2),
    comparisonOpen: pageParams.get("comparison") === "1",
    dialogDepartmentId: "",
    dialogSubjectKind: "",
    dialogSubjectName: "",
    dialogBookIndex: -1,
    dialogRecordIndex: -1,
    dialogReturnToRecommend: false,
    dialogParentView: null,
    simulationResultOpen: false,
    simulationGradeStep: 1,
    simulationMaxGradeStep: 1,
    simulationResultUnlocked: false,
    simulationValidationPickerOpen: false,
    simulationValidationDepartmentId: "",
    simulationValidationSearch: "",
    simulationHistoryOpen: true,
    simulationHistoryCategory: "전체",
    simulationHistorySearch: "",
    simulationSubjects: [],
    simulationSelections: {},
    schoolOnlyCourses: pageParams.get("schoolOnly") === "1" || Boolean(savedSettings.schoolOnlyCourses),
    schools: [],
    selectedSchool: null,
    selectedAdmissionYear: null,
    curriculum: null,
    schoolConnection: "local",
    schoolConnectionMessage: "학교 데이터를 준비하고 있습니다.",
    headerSchoolSearch: "",
    schoolPickerPendingId: "",
    simulationSchoolSearch: "",
    schoolUser: null,
    accessRole: "",
    visitorStatistics: null,
    visitorStatisticsStatus: "idle",
    visitorStatisticsError: "",
    visitorChartMode: "day",
    visitorChartMonth: initialKoreaDate.slice(0, 7),
    visitorChartYear: initialKoreaDate.slice(0, 4),
    schoolAuthDialogMode: "",
    schoolAuthStep: 1,
    schoolAuthRegionOpen: false,
    schoolAuthSchoolName: "",
    schoolAuthRegion: "",
    schoolAuthUploadYear: null,
    pendingCurriculumAction: "",
    pendingCurriculumIdentity: null,
    uploadCurriculumDraft: null,
    pendingCurriculum: null,
    curriculumDraftId: "",
    curriculumDraftUpdatedAt: "",
    curriculumSavedFingerprints: {},
    curriculumPreviewIndex: 0,
    curriculumPreviewGradeIndex: 0,
    curriculumYearPickerOpen: false,
    curriculumRegionPickerOpen: false,
    curriculumCoursePicker: null,
    curriculumCoursePickerSearch: "",
    curriculumCoursePickerCategory: "전체",
    curriculumImportMessage: "",
    curriculumBusy: false,
    subjectPage: 1,
    pendingImport: null,
    workbook: null,
    selectedSheet: "",
    importStatus: "idle",
    importMessage: "",
    busy: false,
    settings: savedSettings
  };

  let toastTimer;
  let searchTimer;
  let platformExportBusy = false;
  let majorCourseOrderCache;
  let curriculumDragPayload = null;
  let majorCourseOrderDataset;
  let recommendationCourseIndexCache;
  let recommendationCourseIndexDataset;

  const RECOMMENDATION_COURSE_ALIASES = new Map([
    ["매체와의사소통", "매체 의사소통"],
    ["사화와문화", "사회와 문화"],
    ["소프트웨어생활", "소프트웨어와 생활"],
    ["심화영어독해와직문", "심화 영어 독해와 작문"],
    ["영행지리", "여행지리"],
    ["인공지능기호", "인공지능 기초"],
    ["주제탐구도서", "주제 탐구 독서"]
  ]);

  function syncSchoolState(snapshot = schoolStore?.getSnapshot?.() || {}) {
    const previousAccessRole = state.accessRole;
    const nextSchoolId = snapshot.selectedSchool?.id || "";
    const nextAdmissionYear = Number(snapshot.selectedAdmissionYear) || null;
    const selectionChanged = (state.selectedSchool?.id || "") !== nextSchoolId || state.selectedAdmissionYear !== nextAdmissionYear;
    state.schools = Array.isArray(snapshot.schools) ? snapshot.schools : [];
    state.selectedSchool = snapshot.selectedSchool || null;
    state.selectedAdmissionYear = nextAdmissionYear;
    state.curriculum = snapshot.curriculum || null;
    state.schoolConnection = snapshot.connection || "local";
    state.schoolConnectionMessage = snapshot.message || "";
    state.schoolUser = snapshot.user || null;
    state.accessRole = snapshot.accessRole || "";
    if (previousAccessRole === "admin" && state.accessRole !== "admin") {
      state.visitorStatistics = null;
      state.visitorStatisticsStatus = "idle";
      state.visitorStatisticsError = "";
    }
    if (selectionChanged) {
      resetSimulationAttempt();
    }
    if (!state.selectedSchool || !state.curriculum) state.schoolOnlyCourses = false;
  }

  function canonicalCourseTypography(value) {
    return compactText(value)
      .replace(/^[★☆♣♧◆◇※＊*]+\s*|\s*[★☆♣♧◆◇※＊*]+$/gu, "")
      .replace(/기술\s*[·ㆍ･・]\s*가정/gu, "기술·가정");
  }

  function normalizedCourseName(value) {
    return canonicalCourseTypography(value).replace(/[ㆍ･・]/g, "·").toLocaleLowerCase("ko");
  }

  function looseCourseName(value) {
    return compactText(value).normalize("NFKC").toLocaleLowerCase("ko").replace(/[^0-9a-z가-힣]/g, "");
  }

  function curriculumCourseAliasKey(value) {
    const key = looseCourseName(value);
    return key.replace(/([가-힣])(iii|ii|i)$/i, (_match, prefix, numeral) => {
      const number = { i: "1", ii: "2", iii: "3" }[numeral.toLowerCase()];
      return `${prefix}${number}`;
    });
  }

  function recommendationCourseIndex() {
    if (recommendationCourseIndexCache && recommendationCourseIndexDataset === state.dataset) return recommendationCourseIndexCache;
    const courseNameColumn = findColumn(state.dataset.columns, COLUMN_ALIASES.courseName);
    const subjects = courseNameColumn ? state.dataset.rows.map((row, index) => ({
      row,
      index,
      name: compactText(row[courseNameColumn]),
      key: normalizedCourseName(row[courseNameColumn]),
      looseKey: looseCourseName(row[courseNameColumn]),
      category: normalizeCourseGroup(valueAt(row, COLUMN_ALIASES.category))
    })).filter((subject) => subject.name) : [];
    recommendationCourseIndexDataset = state.dataset;
    const byCurriculumAlias = new Map();
    subjects.forEach((subject) => {
      const aliasKey = curriculumCourseAliasKey(subject.name);
      if (!aliasKey) return;
      const existing = byCurriculumAlias.get(aliasKey);
      if (!byCurriculumAlias.has(aliasKey)) byCurriculumAlias.set(aliasKey, subject);
      else if (existing?.key !== subject.key) byCurriculumAlias.set(aliasKey, null);
    });
    recommendationCourseIndexCache = {
      subjects,
      byName: new Map(subjects.map((subject) => [subject.key, subject])),
      byLooseName: new Map(subjects.map((subject) => [subject.looseKey, subject])),
      byCurriculumAlias
    };
    return recommendationCourseIndexCache;
  }

  function curriculumCourseReference(value, index = recommendationCourseIndex()) {
    const name = compactText(value);
    if (!name) return null;
    return index.byName.get(normalizedCourseName(name))
      || index.byLooseName.get(looseCourseName(name))
      || index.byCurriculumAlias.get(curriculumCourseAliasKey(name))
      || null;
  }

  function recommendationCourseReferences(value, index = recommendationCourseIndex()) {
    const name = compactText(value);
    if (!name) return [];
    const direct = curriculumCourseReference(name, index);
    if (direct) return [direct];

    if (/^영어\s*[ⅠI1]\s*[·･・/,]\s*[ⅡI2]+$/i.test(name.normalize("NFKC"))) {
      return ["영어Ⅰ", "영어Ⅱ"].map((courseName) => index.byName.get(normalizedCourseName(courseName))).filter(Boolean);
    }

    const cleanedName = name.replace(/\([^)]*\)/g, " ").replace(/\s+등\s*$/, "").replace(/\s+/g, " ").trim();
    const cleaned = index.byName.get(normalizedCourseName(cleanedName)) || index.byLooseName.get(looseCourseName(cleanedName));
    if (cleaned) return [cleaned];

    const aliasName = RECOMMENDATION_COURSE_ALIASES.get(looseCourseName(name));
    const alias = aliasName && (index.byName.get(normalizedCourseName(aliasName)) || index.byLooseName.get(looseCourseName(aliasName)));
    if (alias) return [alias];

    const selectionMatch = name.match(/(일반|진로|융합)\s*선택\s*전\s*과목/);
    if (selectionMatch) {
      const categories = name.slice(0, selectionMatch.index).split(/[·･・/,]/).map(compactText).filter(Boolean);
      const selectionType = `${selectionMatch[1]}선택`;
      return index.subjects.filter((subject) => categories.includes(subject.category)
        && normalizedKey(valueAt(subject.row, COLUMN_ALIASES.selectionType)) === normalizedKey(selectionType));
    }
    return [];
  }

  function allCurriculumGrades() {
    const grades = Array.isArray(state.curriculum?.grades) ? state.curriculum.grades : [];
    return grades.map((source) => {
      const grade = Number(source.grade);
      const hasSemesterData = Array.isArray(source.semesters) && source.semesters.length > 0;
      const semesterSources = [1, 2].map((semester) => {
        if (!hasSemesterData) return semester === 1 ? source : {};
        return source.semesters.find((item) => Number(item?.semester) === semester) || {};
      });
      const semesters = semesterSources.map((semesterSource, semesterIndex) => {
        const semester = semesterIndex + 1;
        const sourceCommon = Array.isArray(semesterSource.common) ? semesterSource.common : [];
        const sourceDesignated = Array.isArray(semesterSource.designated) ? semesterSource.designated : [];
        const options = Array.isArray(semesterSource.options) ? semesterSource.options.map((option, index) => {
          const baseId = compactText(option?.id) || `option-${index + 1}`;
          const id = hasSemesterData && !baseId.startsWith("semester-") ? `semester-${semester}-${baseId}` : baseId;
          return {
            id,
            label: compactText(option?.label) || `옵션 ${index + 1}`,
            choose: Math.max(1, Number(option?.choose) || 1),
            courses: uniqueCourseNames(Array.isArray(option?.courses) ? option.courses : []),
            semester
          };
        }).filter((option) => option.courses.length) : [];
        return {
          semester,
          common: uniqueCourseNames([
            ...sourceCommon,
            ...sourceDesignated
          ]),
          designated: [],
          electives: uniqueCourseNames(Array.isArray(semesterSource.electives) ? semesterSource.electives : []),
          options
        };
      });
      return {
        grade,
        semesters,
        common: uniqueCourseNames(semesters.flatMap((semester) => semester.common)),
        designated: uniqueCourseNames(semesters.flatMap((semester) => semester.designated)),
        electives: uniqueCourseNames(semesters.flatMap((semester) => semester.electives)),
        options: semesters.flatMap((semester) => semester.options)
      };
    }).filter((grade) => [1, 2, 3].includes(grade.grade)).sort((a, b) => a.grade - b.grade);
  }

  function curriculumGrades() {
    const currentGrade = currentStudentGrade();
    return allCurriculumGrades().filter((grade) => grade.grade > currentGrade);
  }

  function completedCurriculumGrades() {
    const currentGrade = currentStudentGrade();
    return allCurriculumGrades().filter((grade) => grade.grade <= currentGrade);
  }

  function schoolCourseNameSet() {
    const names = new Set();
    allCurriculumGrades().forEach((grade) => {
      [...grade.common, ...grade.designated, ...grade.electives].forEach((name) => names.add(normalizedCourseName(name)));
      grade.options.forEach((option) => (option.courses || []).forEach((name) => names.add(normalizedCourseName(name))));
    });
    names.delete("");
    return names;
  }

  function escapeHtml(value) {
    return String(value ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  function icon(name, extraClass = "") {
    return `<svg class="icon ${extraClass}" aria-hidden="true"><use href="icons.svg#${name}"></use></svg>`;
  }

  // 외부 SVG의 <use> 참조는 브라우저 인쇄/PDF 캡처에서 누락될 수 있다.
  // 인쇄 문서에 쓰이는 심볼은 경로를 직접 넣어 독립적인 SVG로 만든다.
  const PRINT_ICON_PATHS = Object.freeze({
    school: '<path d="m3 10 9-6 9 6"/><path d="M5 9v10h14V9"/><path d="M9 19v-5h6v5"/><path d="M8 11h.01M16 11h.01"/>',
    book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2Z"/>',
    sparkles: '<path d="m12 3-1.15 3.35a3 3 0 0 1-1.9 1.9L5.6 9.4l3.35 1.15a3 3 0 0 1 1.9 1.9L12 15.8l1.15-3.35a3 3 0 0 1 1.9-1.9L18.4 9.4l-3.35-1.15a3 3 0 0 1-1.9-1.9L12 3Z"/><path d="m19 16-.55 1.45L17 18l1.45.55L19 20l.55-1.45L21 18l-1.45-.55L19 16Z"/>',
    "hand-star": '<path d="M12.3 3.1c.5-.1.9 1.1 1.3 2.2l1.2 3.5 3.8.1c1.3 0 2.1.2 2.2.7.1.5-.8 1.2-1.7 1.9l-3 2.3 1 3.7c.3 1.1.4 2.1 0 2.4-.4.3-1.3-.2-2.3-.8l-3.1-2.1-3.2 2.2c-1 .7-1.8 1.1-2.2.8-.4-.3-.2-1.3.1-2.4l1.1-3.7-3.1-2.2c-1-.7-1.8-1.4-1.7-1.9.2-.5 1.2-.7 2.4-.7l3.8-.1 1.1-3.6c.4-1.2.8-2.2 1.3-2.3Z"/><path d="M8.7 17.1c1.9-1.4 4.2-2.9 6.8-4.4"/>',
    "solid-star": '<path d="m12 2.8 2.82 5.71 6.3.92-4.56 4.44 1.08 6.28L12 17.19l-5.64 2.96 1.08-6.28-4.56-4.44 6.3-.92L12 2.8Z" fill="currentColor" stroke="none"/>',
    warning: '<path d="M10.3 3.8 2.2 18a2 2 0 0 0 1.73 3h16.14a2 2 0 0 0 1.73-3L13.7 3.8a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
    check: '<path d="m5 12 4 4L19 6"/>',
    "book-open": '<path d="M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2Z"/><path d="M22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7Z"/>',
    calculator: '<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M8 6h8v4H8ZM8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01M16 18h.01"/>',
    languages: '<path d="M4 5h9M8.5 3v2M6 9c1.4 2.3 3.2 4 5.5 5M11 9c-1.3 2.4-3.4 4.3-6.5 5.5M14 21l4-10 4 10M15.5 17h5"/>',
    landmark: '<path d="m3 9 9-5 9 5M5 10h14M6 10v7M10 10v7M14 10v7M18 10v7M4 17h16M3 21h18"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
    flask: '<path d="M9 3h6M10 3v6l-6 10a2 2 0 0 0 1.7 3h12.6a2 2 0 0 0 1.7-3L14 9V3M7 16h10"/>',
    graduation: '<path d="m2 9 10-5 10 5-10 5L2 9Z"/><path d="M6 11.5V16c2.7 2.4 9.3 2.4 12 0v-4.5M22 9v6"/>',
    arts: '<path d="M5 17V7l6-2v9"/><circle cx="3" cy="17" r="2"/><circle cx="9" cy="14" r="2"/><path d="m17 3 .7 2.3L20 6l-2.3.7L17 9l-.7-2.3L14 6l2.3-.7L17 3ZM14 20l5-5 2 2-5 5-3 1 1-3Z"/>',
    sports: '<path d="M6 8v8M3 10v4M18 8v8M21 10v4M6 12h12"/><path d="M8 6v12M16 6v12"/>',
    "tech-home": '<path d="m3 11 9-8 9 8M5 10v10h14V10"/><path d="M8 16h3v-5h5M11 16v4M16 8v3M8 16h.01M16 11h.01M11 16h.01"/>',
    computer: '<rect x="3" y="3" width="18" height="13" rx="2"/><path d="M8 21h8M12 16v5M7 8l2 2-2 2M12 12h4"/>',
    leaf: '<path d="M20 4C11 4 5 8 5 14a5 5 0 0 0 5 5c6 0 10-6 10-15Z"/><path d="M4 21c2-5 6-8 12-11"/>',
    wrench: '<path d="M14.7 6.3a4 4 0 0 0-5-5l2.1 2.1-2.4 2.4-2.1-2.1a4 4 0 0 0 5 5L20 16.4a2.1 2.1 0 0 1-3 3l-7.7-7.7"/>',
    heart: '<path d="M20.8 4.6a5.4 5.4 0 0 0-7.6 0L12 5.8l-1.2-1.2a5.4 5.4 0 0 0-7.6 7.6L12 21l8.8-8.8a5.4 5.4 0 0 0 0-7.6Z"/>',
    palette: '<path d="M12 3a9 9 0 0 0 0 18h1.5a2 2 0 0 0 0-4H12a1.5 1.5 0 0 1 0-3h3.5A5.5 5.5 0 0 0 21 8.5C21 5.5 17 3 12 3Z"/><path d="M7.5 9h.01M10 6.5h.01M15 6.5h.01M17.5 9.5h.01"/>',
    shapes: '<circle cx="7" cy="7" r="4"/><rect x="13" y="3" width="8" height="8" rx="1"/><path d="m8 21 4-7 4 7Z"/>'
  });

  function inlinePrintIcon(name, extraClass = "") {
    const paths = PRINT_ICON_PATHS[name];
    if (!paths) return "";
    const safeClasses = String(extraClass).trim().split(/\s+/).filter((className) => /^[a-z0-9_-]+$/i.test(className));
    return `<svg class="${["icon", "platform-print-inline-icon", ...safeClasses].join(" ")}" data-print-icon="${name}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${paths}</svg>`;
  }

  function inlinePrintIconUses(markup) {
    return String(markup).replace(/<svg class="icon([^"]*)" aria-hidden="true"><use href="icons\.svg#([a-z0-9-]+)"><\/use><\/svg>/gi, (svg, extraClass, name) => inlinePrintIcon(name, extraClass) || svg);
  }

  function printActionMarkup(kind, id = "", options = {}) {
    const classes = `${options.compact ? "is-compact" : ""} ${options.iconOnly ? "is-icon-only" : ""}`;
    const idAttribute = id !== "" ? ` data-print-id="${escapeHtml(id)}"` : "";
    if (window.matchMedia?.("(max-width: 820px)").matches) {
      const label = "이미지 저장";
      return `<button class="print-pdf-action ${classes}" type="button" data-image-view="${escapeHtml(kind)}"${idAttribute} aria-label="${label}">${icon("download")}${options.iconOnly ? "" : `<span>${label}</span>`}</button>`;
    }
    const contextLabel = compactText(options.label)
      .replace(/\s*인쇄\s*[·ㆍ]\s*PDF(?:\s*저장)?\s*$/i, "")
      .trim();
    const printLabel = "인쇄";
    const pdfLabel = options.compact ? "PDF" : "PDF 다운로드";
    const printAriaLabel = contextLabel ? `${contextLabel} 인쇄` : printLabel;
    const pdfAriaLabel = contextLabel ? `${contextLabel} PDF 다운로드` : "PDF 다운로드";
    return `<span class="print-action-group ${options.compact ? "is-compact" : ""} ${options.iconOnly ? "is-icon-only" : ""}"><button class="print-pdf-action ${classes}" type="button" data-print-view="${escapeHtml(kind)}"${idAttribute} aria-label="${escapeHtml(printAriaLabel)}">${icon("print")}${options.iconOnly ? "" : `<span>${printLabel}</span>`}</button><button class="print-pdf-action is-pdf-download ${classes}" type="button" data-pdf-view="${escapeHtml(kind)}"${idAttribute} aria-label="${escapeHtml(pdfAriaLabel)}">${icon("download")}${options.iconOnly ? "" : `<span>${pdfLabel}</span>`}</button></span>`;
  }

  function dialogFooterMarkup() {
    return `<div class="major-dialog-footer dialog-action-footer"><button type="button" data-dialog-close>닫기</button></div>`;
  }

  function showToast(message, duration = 2800) {
    clearTimeout(toastTimer);
    toast.textContent = message;
    toast.classList.add("is-visible");
    toastTimer = setTimeout(() => toast.classList.remove("is-visible"), duration);
  }

  function normalizedKey(value) {
    return String(value ?? "").replace(/^\uFEFF/, "").replace(/\s+/g, "").toLocaleLowerCase("ko");
  }

  function findColumn(columns, aliases) {
    const targets = aliases.map(normalizedKey);
    return columns.find((column) => targets.includes(normalizedKey(column))) || "";
  }

  function isBlank(value) {
    return value === null || value === undefined || (typeof value === "string" && !value.trim());
  }

  function displayValue(value) {
    if (Array.isArray(value)) return value.join("; ");
    if (value === true) return "예";
    if (value === false) return "아니요";
    return String(value ?? "");
  }

  function localizedAccessError(error, context = "general") {
    const message = compactText(error?.message || error);
    const normalized = message.toLocaleLowerCase("en");

    if (/curriculum_drafts/.test(normalized) && /schema cache|could not find the table|does not exist/.test(normalized)) {
      return "임시저장 기능을 사용하려면 수파베이스에서 최신 데이터베이스 설정을 한 번 적용해 주세요. 편제표 등록과 업로드는 계속 진행할 수 있습니다.";
    }
    if (/invalid login credentials|invalid credentials/.test(normalized)) {
      return context === "teacher"
        ? "등록 비밀번호가 올바르지 않습니다. 비밀번호를 다시 확인해 주세요."
        : "관리자 이메일 또는 비밀번호가 올바르지 않습니다. 입력한 정보를 다시 확인해 주세요.";
    }
    if (/email not confirmed/.test(normalized)) {
      return "이메일 인증이 완료되지 않은 계정입니다. 계정의 인증 상태를 확인해 주세요.";
    }
    if (/too many requests|rate limit/.test(normalized)) {
      return "로그인 시도가 너무 많습니다. 잠시 후 다시 시도해 주세요.";
    }
    if (/failed to fetch|network|load failed/.test(normalized)) {
      return "서버에 연결하지 못했습니다. 인터넷 연결을 확인한 뒤 다시 시도해 주세요.";
    }
    if (/편제표 교체 권한|현재 작업본과 일치하지 않습니다/.test(message)) return message;
    if (/[A-Za-z]{3,}/.test(message)) {
      if (context === "teacher") return "등록 비밀번호를 확인하지 못했습니다. 비밀번호를 다시 확인해 주세요.";
      if (context === "admin") return "관리자 로그인을 확인하지 못했습니다. 이메일, 비밀번호와 관리자 권한을 다시 확인해 주세요.";
      if (context === "school") return "학교 정보를 확인하지 못했습니다. 지역과 학교명을 다시 확인해 주세요.";
      if (context === "upload") return "업로드 파일을 확인하지 못했습니다. 신입생 입학년도와 파일 형식을 다시 확인해 주세요.";
      if (context === "draft") return "임시저장하지 못했습니다. 연결 상태와 등록 권한을 확인해 주세요.";
      return "요청을 처리하지 못했습니다. 입력 내용과 연결 상태를 확인한 뒤 다시 시도해 주세요.";
    }
    return message || "입력 내용과 권한을 확인한 뒤 다시 시도해 주세요.";
  }

  function showCurriculumAlert(title, message, kicker = "데이터 확인 안내", variant = "warning", confirmAction = null) {
    if (!curriculumAlertDialog || !curriculumAlertTitle || !curriculumAlertMessage) return;
    const isSuccess = variant === "success";
    curriculumAlertConfirmAction = typeof confirmAction === "function" ? confirmAction : null;
    const kickerNode = curriculumAlertDialog.querySelector(".curriculum-alert-kicker");
    const symbolUse = curriculumAlertDialog.querySelector(".curriculum-alert-symbol use");
    curriculumAlertDialog.classList.toggle("is-success", isSuccess);
    if (kickerNode) kickerNode.textContent = kicker;
    if (symbolUse) symbolUse.setAttribute("href", `icons.svg#${isSuccess ? "check" : "warning"}`);
    curriculumAlertTitle.textContent = compactText(title) || "편제표를 확인해 주세요";
    curriculumAlertMessage.textContent = displayValue(message).split(/\r?\n/).map(compactText).filter(Boolean).join("\n") || "편제표 내용을 확인한 뒤 다시 시도해 주세요.";
    if (curriculumAlertDialog.open) curriculumAlertDialog.close();
    curriculumAlertDialog.showModal();
    requestAnimationFrame(() => curriculumAlertDialog.querySelector(".curriculum-alert-confirm")?.focus({ preventScroll: true }));
  }

  function compactText(value) {
    return displayValue(value).replace(/\s+/g, " ").trim();
  }

  function schoolNamePrefix(value) {
    const schoolName = compactText(value);
    return schoolName.replace(/(?:\s*고등학교)+$/u, "").trim();
  }

  function completeSchoolName(value) {
    const prefix = schoolNamePrefix(value);
    return prefix ? `${prefix}고등학교` : "";
  }

  function stableCurriculumValue(value) {
    if (Array.isArray(value)) return value.map(stableCurriculumValue);
    if (!value || typeof value !== "object") return value;
    return Object.keys(value).sort().reduce((result, key) => {
      if (value[key] !== undefined) result[key] = stableCurriculumValue(value[key]);
      return result;
    }, {});
  }

  function curriculumEditFingerprint(curriculum) {
    return JSON.stringify(stableCurriculumValue({
      schoolName: compactText(curriculum?.schoolName),
      region: compactText(curriculum?.region),
      admissionYear: Number(curriculum?.admissionYear) || null,
      grades: Array.isArray(curriculum?.grades) ? curriculum.grades : [],
      courseMetadata: curriculum?.courseMetadata && typeof curriculum.courseMetadata === "object" ? curriculum.courseMetadata : {}
    }));
  }

  function markPendingCurriculaSaved(curriculumIndexes = null) {
    const curricula = preparePendingCurriculumForEditing();
    const requestedIndexes = Array.isArray(curriculumIndexes) ? new Set(curriculumIndexes.map(Number)) : null;
    const nextFingerprints = requestedIndexes ? { ...state.curriculumSavedFingerprints } : {};
    curricula.forEach((curriculum, index) => {
      if (!requestedIndexes || requestedIndexes.has(index)) {
        nextFingerprints[String(Number(curriculum.admissionYear))] = curriculumEditFingerprint(curriculum);
      }
    });
    state.curriculumSavedFingerprints = nextFingerprints;
  }

  function pendingCurriculumIsDirty(curriculumIndex) {
    const curriculum = pendingCurriculumItems()[Number(curriculumIndex)];
    if (!curriculum) return false;
    const savedFingerprint = state.curriculumSavedFingerprints[String(Number(curriculum.admissionYear))];
    return savedFingerprint === undefined || savedFingerprint !== curriculumEditFingerprint(curriculum);
  }

  function pendingCurriculumHasUnsavedChanges(currentOnly = false) {
    if (!state.pendingCurriculum) return false;
    preparePendingCurriculumForEditing();
    if (currentOnly) return pendingCurriculumIsDirty(state.curriculumPreviewIndex);
    return pendingCurriculumItems().some((_curriculum, index) => pendingCurriculumIsDirty(index));
  }

  function requestCurriculumLeave(action, { currentOnly = false } = {}) {
    if (!pendingCurriculumHasUnsavedChanges(currentOnly)) return Promise.resolve(action());
    curriculumLeaveConfirmAction = action;
    if (!curriculumLeaveDialog) {
      if (confirm("작업 중인 편제표가 저장되지 않았습니다. 그래도 나가시겠습니까?")) {
        curriculumLeaveConfirmAction = null;
        return Promise.resolve(action());
      }
      curriculumLeaveConfirmAction = null;
      return Promise.resolve(false);
    }
    if (curriculumLeaveDialog.open) curriculumLeaveDialog.close();
    curriculumLeaveDialog.showModal();
    requestAnimationFrame(() => curriculumLeaveDialog.querySelector("[data-confirm-curriculum-leave]")?.focus({ preventScroll: true }));
    return Promise.resolve(false);
  }

  function normalizeCourseGroup(value) {
    const category = canonicalCourseTypography(value);
    if (category === "제2외국어" || category === "한문" || category === "제2외국어/한문") return "제2외국어/한문";
    if (category === "고시 외 과목") return "기타";
    return COURSE_GROUP_ORDER.find((group) => normalizedKey(group) === normalizedKey(category)) || category || "교과군 미분류";
  }

  function courseTopics(value) {
    return displayValue(value)
      .split(/\r?\n+/)
      .map((item) => item.replace(/^\s*[•·\-–—]\s*/, "").trim())
      .filter(Boolean);
  }

  function faqParts(value) {
    const text = compactText(value);
    const separator = text.indexOf(":");
    if (separator < 0) return { question: "추가로 알아보기", answer: text };
    return {
      question: text.slice(0, separator).trim(),
      answer: text.slice(separator + 1).trim()
    };
  }

  function courseGroupIcon(category) {
    return COURSE_GROUP_ICONS[category] || "book";
  }

  function courseGroupPalette(category) {
    return COURSE_GROUP_PALETTES[COURSE_GROUP_THEMES[normalizeCourseGroup(category)] || "core"];
  }

  function courseVisual(category) {
    const groupIndex = COURSE_GROUP_ORDER.indexOf(category);
    return { iconName: courseGroupIcon(category), variant: (groupIndex < 0 ? 0 : groupIndex) % 6 };
  }

  function courseBadge(row) {
    const courseType = valueAt(row, COLUMN_ALIASES.courseType);
    const courseClass = valueAt(row, COLUMN_ALIASES.courseClass);
    const selectionType = valueAt(row, COLUMN_ALIASES.selectionType);
    if (courseType.includes("전문")) return { label: "전문", className: "is-professional" };
    if (courseClass.includes("공통")) return { label: "공통", className: "is-common" };
    if (selectionType.includes("진로")) return { label: "진로", className: "is-career" };
    if (selectionType.includes("융합")) return { label: "융합", className: "is-convergence" };
    if (selectionType.includes("일반")) return { label: "일반", className: "is-general" };
    return null;
  }

  function courseSeriesName(row, category) {
    const courseName = compactText(valueAt(row, COLUMN_ALIASES.courseName));
    if (category === "제2외국어/한문") {
      const originalCategory = compactText(valueAt(row, COLUMN_ALIASES.category));
      if (originalCategory === "한문" || /한문|한자/.test(courseName)) return "한문";
      const language = [
        ["독일어", /독일/], ["러시아어", /러시아/], ["베트남어", /베트남/], ["스페인어", /스페인/],
        ["아랍어", /아랍/], ["일본어", /일본/], ["중국어", /중국/], ["프랑스어", /프랑스/]
      ].find(([, pattern]) => pattern.test(courseName));
      return language?.[0] || "기타 언어";
    }
    if (category === "예술") {
      const artSeries = [
        ["무용", /무용|안무/], ["문예창작", /문예|문장론|문학|시 창작|소설 창작|극 창작/],
        ["미술", /미술|드로잉|조형/], ["사진", /사진/], ["연극", /연극|연기|무대/],
        ["영화･영상", /영화|영상|촬영|편집|사운드/], ["음악", /음악|시창|청음|합창|합주/]
      ].find(([, pattern]) => pattern.test(courseName));
      return artSeries?.[0] || "기타 예술";
    }
    if (category === "기술·가정") {
      return /생활과학|생애|아동|부모/.test(courseName) ? "가정" : "기술";
    }
    return category;
  }

  function courseTypeRank(row) {
    const label = courseBadge(row)?.label;
    return ({ "공통": 0, "일반": 1, "진로": 2, "융합": 3, "전문": 4 })[label] ?? 5;
  }

  function compareCourseEntries(a, b, categoryOrder) {
    const categoryDifference = categoryOrder.indexOf(a.category) - categoryOrder.indexOf(b.category);
    if (categoryDifference) return categoryDifference;
    const typeDifference = courseTypeRank(a.row) - courseTypeRank(b.row);
    if (typeDifference) return typeDifference;
    const seriesA = courseSeriesName(a.row, a.category);
    const seriesB = courseSeriesName(b.row, b.category);
    const seriesDifference = a.category === "기술·가정"
      ? ["기술", "가정"].indexOf(seriesA) - ["기술", "가정"].indexOf(seriesB)
      : seriesA.localeCompare(seriesB, "ko");
    return seriesDifference || a.name.localeCompare(b.name, "ko");
  }

  function parseMultiValue(value) {
    const restoreCourseName = (item) => canonicalCourseTypography(String(item).replaceAll("__TECH_HOME__", "기술·가정"));
    if (Array.isArray(value)) return value.map(restoreCourseName).filter(Boolean);
    return String(value ?? "")
      .replace(/기술\s*[·ㆍ･・]\s*가정/gu, "__TECH_HOME__")
      .split(/[;,，|·\n]+/)
      .map(restoreCourseName)
      .filter(Boolean);
  }

  // 숫자·문자 혼합 값을 억지로 형 변환하지 않아 원본 정보 손실을 막는다.
  // 다중 값 열에서는 쉼표와 줄바꿈을 세미콜론으로 통일해 이후 배열 변환을 쉽게 한다.
  function normalizeData(value, columnName = "") {
    if (value === null || value === undefined) return "";
    if (value instanceof Date && !Number.isNaN(value.getTime())) return value.toISOString();
    if (typeof value === "number") return Number.isFinite(value) ? value : "";
    if (typeof value === "boolean") return value;

    let text = String(value).replace(/\r\n?/g, "\n").trim();
    if (MULTI_VALUE_COLUMNS.test(columnName)) {
      text = parseMultiValue(text).join(";");
    }
    return text.replace(/기술\s*[·ㆍ･・]\s*가정/gu, "기술·가정");
  }

  function formatDate(value) {
    if (!value) return "기록 없음";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return String(value);
    return new Intl.DateTimeFormat("ko-KR", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false
    }).format(date);
  }

  function sourceLabel(meta = state.dataset.meta) {
    if (meta.sourceType === "admin") return "관리자 업로드 데이터";
    if (meta.sourceType === "fallback") return "내장 비상 데이터";
    return "기본 database.json";
  }

  function renderNotices() {
    if (!state.notices.length) return "";
    return `<div class="notice-stack">${state.notices.map((message) => `<aside class="screen-notice">${icon("help")}<span>${escapeHtml(message)}</span></aside>`).join("")}</div>`;
  }

  function pageHead(title, description, count, countLabel) {
    const eyebrow = {
      subjects: "EXPLORE YOUR COURSES",
      departments: "DISCOVER YOUR MAJOR",
      recommend: "FIND YOUR BEST PATH",
      simulation: "DESIGN YOUR CURRICULUM",
      admin: "CONNECT YOUR SCHOOL"
    }[state.tab];
    return `
      <header class="data-page-head">
        <div>
          <p class="page-eyebrow">${eyebrow}</p>
          <h1>${escapeHtml(title)}</h1>
          <p>${escapeHtml(description)}</p>
        </div>
        <div class="page-count"><strong>${Number(count).toLocaleString("ko-KR")}</strong><span>${escapeHtml(countLabel)}</span></div>
      </header>`;
  }

  function updateChrome() {
    document.querySelectorAll("[data-db-count]").forEach((node) => { node.textContent = state.dataset.rows.length.toLocaleString("ko-KR"); });
    document.querySelectorAll("[data-source-state]").forEach((node) => { node.textContent = sourceLabel(); });
    renderHeaderSchoolPicker();
    document.querySelectorAll("[data-tab]").forEach((link) => {
      if (link.dataset.tab === state.tab) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    });
    const titles = { subjects: "과목 안내", departments: "학과 안내", recommend: "과목 추천", simulation: "모의 수강신청", admin: "데이터 연동" };
    document.title = `${titles[state.tab]} · 선택 과목 안내 플랫폼`;
  }

  function renderSchoolSelectionMeta(node, school, admissionYear, fallback) {
    if (!node) return;
    node.classList.toggle("school-selection-meta", Boolean(school));
    node.classList.toggle("has-cohort", Boolean(school));
    if (!school) {
      node.textContent = fallback;
      return;
    }
    const badge = document.createElement("b");
    badge.className = "school-cohort-badge";
    badge.textContent = `${admissionYear}년 입학생`;
    node.replaceChildren(badge);
  }

  function renderHeaderSchoolPicker() {
    const picker = document.querySelector(".header-school-picker");
    const label = picker?.querySelector("[data-school-picker-label]");
    const meta = picker?.querySelector("[data-school-picker-meta]");
    const options = picker?.querySelector("[data-school-options]");
    const search = picker?.querySelector("[data-header-school-search]");
    const count = picker?.querySelector("[data-header-school-search-count]");
    const currentMeta = picker?.querySelector("[data-school-current-meta]");
    const currentName = picker?.querySelector("[data-school-current-name]");
    const disconnectButtons = picker?.querySelectorAll("[data-school-disconnect]") || [];
    const listView = picker?.querySelector("[data-school-list-view]");
    const yearView = picker?.querySelector("[data-school-year-view]");
    const yearMeta = picker?.querySelector("[data-school-year-meta]");
    const yearName = picker?.querySelector("[data-school-year-name]");
    const yearOptions = picker?.querySelector("[data-school-year-options]");
    if (!picker || !label || !meta || !options) return;
    const keyword = normalizedKey(state.headerSchoolSearch);
    const schools = keyword ? filteredSchools(state.headerSchoolSearch) : [];
    const selected = state.selectedSchool && state.selectedAdmissionYear ? state.selectedSchool : null;
    label.textContent = selected?.name || "미선택";
    renderSchoolSelectionMeta(meta, selected, state.selectedAdmissionYear, "현재 연동 학교");
    renderSchoolSelectionMeta(currentMeta, selected, state.selectedAdmissionYear, "현재 연동 학교");
    if (currentName) currentName.textContent = selected?.name || "미선택";
    disconnectButtons.forEach((disconnect) => {
      disconnect.hidden = !selected;
      disconnect.disabled = false;
      disconnect.setAttribute("aria-label", selected ? `${selected.name} 연동 해제` : "학교 연동 해제");
    });
    picker.classList.toggle("has-selection", Boolean(selected));
    if (search && search.value !== state.headerSchoolSearch) search.value = state.headerSchoolSearch;
    if (count) {
      count.hidden = !keyword;
      count.textContent = keyword ? `${schools.length.toLocaleString("ko-KR")}/${state.schools.length.toLocaleString("ko-KR")}개 학교` : "";
    }
    options.hidden = false;
    options.innerHTML = !keyword
      ? ""
      : schools.length
      ? schools.map((school) => {
        const isSelected = selected?.id === school.id;
        const years = schoolAdmissionYears(school);
        return `<button type="button" class="${isSelected ? "is-selected" : ""}" data-school-id="${escapeHtml(school.id)}"><small>${escapeHtml(school.region || "지역 정보 없음")} · ${years.length}개 입학년도</small><strong>${escapeHtml(school.name)}</strong></button>`;
      }).join("")
      : `<span class="school-menu-empty">${state.schools.length ? "검색 결과가 없습니다." : schoolStore?.isConfigured?.() ? "아직 연동된 학교가 없습니다." : "Supabase 설정 후 학교가 표시됩니다."}</span>`;

    const pendingSchool = state.schools.find((school) => school.id === state.schoolPickerPendingId) || null;
    if (listView) listView.hidden = Boolean(pendingSchool);
    if (yearView) yearView.hidden = !pendingSchool;
    if (pendingSchool && yearOptions) {
      const years = schoolAdmissionYears(pendingSchool);
      if (yearMeta) yearMeta.textContent = `${pendingSchool.region || "지역 정보 없음"} · ${years.length}개 입학년도`;
      if (yearName) yearName.textContent = pendingSchool.name;
      yearOptions.innerHTML = years.length
        ? years.map((year) => `<button type="button" data-school-connect-year="${year}">${year}년 입학생</button>`).join("")
        : "<em>등록된 편제표가 없습니다.</em>";
    }
  }

  function closeHeaderSchoolPicker() {
    const picker = document.querySelector(".header-school-picker");
    const menu = picker?.querySelector("[data-school-menu]");
    if (menu?.open) menu.close();
    picker?.querySelector("[data-school-trigger]")?.setAttribute("aria-expanded", "false");
    state.schoolPickerPendingId = "";
    renderHeaderSchoolPicker();
  }

  function openHeaderSchoolPicker(schoolId = "") {
    const picker = document.querySelector(".header-school-picker");
    const menu = picker?.querySelector("[data-school-menu]");
    if (!menu) return;
    state.schoolPickerPendingId = String(schoolId || "");
    renderHeaderSchoolPicker();
    if (!menu.open) menu.showModal();
    picker.querySelector("[data-school-trigger]")?.setAttribute("aria-expanded", "true");
    if (state.schoolPickerPendingId) {
      requestAnimationFrame(() => menu.querySelector("[data-school-connect-year]")?.focus());
    }
  }

  function compareSchools(a, b) {
    const regionOrder = compactText(a?.region).localeCompare(compactText(b?.region), "ko", { sensitivity: "base" });
    return regionOrder || compactText(a?.name).localeCompare(compactText(b?.name), "ko", { sensitivity: "base" });
  }

  function orderedSchools() {
    return [...state.schools].sort(compareSchools);
  }

  function filteredSchools(query = "") {
    const keyword = normalizedKey(query);
    return orderedSchools().filter((school) => !keyword || normalizedKey(`${school.region || ""} ${school.name || ""}`).includes(keyword));
  }

  function schoolAdmissionYears(school) {
    const allowedYears = SUPPORTED_ADMISSION_YEARS;
    const curricula = [...(school?.curricula || []), ...(school?.curriculum ? [school.curriculum] : [])];
    return [...new Set([...(school?.admissionYears || []), ...curricula.map((curriculum) => curriculum.admissionYear ?? curriculum.admission_year)].map(Number)
      .filter((year) => allowedYears.includes(year)))].sort((a, b) => b - a);
  }

  function valueAt(row, aliases) {
    const column = findColumn(state.dataset.columns, aliases);
    return column ? row[column] : "";
  }

  function fieldVisual(fieldName) {
    return DEPARTMENT_FIELD_VISUALS[fieldName] || DEPARTMENT_FIELD_VISUALS["기타"];
  }

  function inferredCourseGroupIndex(courseName) {
    const name = compactText(courseName);
    const patterns = [
      /국어|화법|독서|문학|작문|언어생활|매체\s*의사|논술/,
      /수학|대수|미적분|확률|통계|기하/,
      /영어|영미/,
      /사회|역사|지리|윤리|정치|법|경제|철학|종교|심리|문화|국제\s*관계/,
      /과학|물리|화학|생명|지구|역학|에너지|전자기|양자|물질|기후|융합과학/,
      /체육|스포츠|운동/,
      /예술|음악|미술|연극|무용|영화|영상|사진|디자인/,
      /기술|가정|공학|생활과학|지식\s*재산/,
      /정보|데이터|인공지능|소프트웨어|프로그래밍|컴퓨팅|로봇/,
      /외국어|중국어|일본어|러시아어|스페인어|프랑스어|독일어|베트남어|한문|한자/,
      /교양|진로|보건|교육의\s*이해|인간과/
    ];
    const index = patterns.findIndex((pattern) => pattern.test(name));
    return index < 0 ? COURSE_GROUP_ORDER.length : index;
  }

  function majorCourseOrder() {
    if (majorCourseOrderDataset === state.dataset && majorCourseOrderCache) return majorCourseOrderCache;
    const courseNameColumn = findColumn(state.dataset.columns, COLUMN_ALIASES.courseName);
    const categoryColumn = findColumn(state.dataset.columns, COLUMN_ALIASES.category);
    const order = new Map();
    if (courseNameColumn) {
      state.dataset.rows.forEach((row, rowIndex) => {
        const name = normalizedCourseName(row[courseNameColumn]);
        const category = normalizeCourseGroup(categoryColumn ? row[categoryColumn] : "");
        const groupIndex = COURSE_GROUP_ORDER.indexOf(category);
        if (name && !order.has(name)) order.set(name, { groupIndex: groupIndex < 0 ? COURSE_GROUP_ORDER.length : groupIndex, rowIndex });
      });
    }
    majorCourseOrderDataset = state.dataset;
    majorCourseOrderCache = order;
    return order;
  }

  function sortMajorSubjects(subjects) {
    const order = majorCourseOrder();
    return subjects.map((value, sourceIndex) => {
      const name = typeof value === "string" ? value : value.name;
      const match = order.get(normalizedCourseName(name));
      return {
        value,
        name,
        sourceIndex,
        groupIndex: match?.groupIndex ?? inferredCourseGroupIndex(name),
        rowIndex: match?.rowIndex ?? Number.MAX_SAFE_INTEGER
      };
    }).sort((a, b) => a.groupIndex - b.groupIndex || a.rowIndex - b.rowIndex || a.name.localeCompare(b.name, "ko") || a.sourceIndex - b.sourceIndex).map((entry) => entry.value);
  }

  function majorSubjectGroup(subject) {
    const name = typeof subject === "string" ? subject : subject.name;
    const match = majorCourseOrder().get(normalizedCourseName(name));
    const groupIndex = match?.groupIndex ?? inferredCourseGroupIndex(name);
    return {
      index: groupIndex,
      name: COURSE_GROUP_ORDER[groupIndex] || "기타"
    };
  }

  function majorSubjectGroupsMarkup(subjects, renderItem, options = {}) {
    if (!subjects.length) return "";
    const groups = new Map();
    sortMajorSubjects(subjects).forEach((subject) => {
      const group = majorSubjectGroup(subject);
      if (!groups.has(group.index)) groups.set(group.index, { ...group, subjects: [] });
      groups.get(group.index).subjects.push(subject);
    });
    const containerClass = ["major-subject-groups", options.className || ""].filter(Boolean).join(" ");
    const listClass = options.listClass || "major-subject-list";
    return `<div class="${containerClass}">${[...groups.values()].map((group) => {
      const [accent, soft] = group.name === "기타" ? ["#607d8b", "#edf2f4"] : courseGroupPalette(group.name);
      const displayName = group.name === "사회(역사/도덕 포함)" ? "사회" : group.name.replace("･", "·").replace("/", "·");
      return `<section class="major-subject-group" style="--subject-group-accent:${accent}; --subject-group-soft:${soft}"><header title="${escapeHtml(group.name)}"><span>${icon(courseGroupIcon(group.name))}</span><strong>${escapeHtml(displayName)}</strong><em>${group.subjects.length}</em></header><div class="${listClass}">${group.subjects.map(renderItem).join("")}</div></section>`;
    }).join("")}</div>`;
  }

  function departmentById(id) {
    return state.departmentDataset.departments.find((department) => department.id === id) || null;
  }

  function fieldByName(name) {
    return state.departmentDataset.fields.find((field) => field.name === name) || null;
  }

  function departmentsInField(fieldName) {
    return state.departmentDataset.departments.filter((department) => !fieldName || department.field === fieldName);
  }

  function departmentSearchText(department) {
    return [
      department.field,
      department.name,
      department.guide?.overview,
      department.guide?.aptitude,
      ...(department.recommendedBooks || []).flatMap((book) => [book.title, book.author, ...(book.universities || [])]),
      ...(department.relatedSubjects || []),
      ...(department.reflectedSubjects || []).flatMap((subject) => [subject.name, ...(subject.universities || [])]),
      ...(department.scienceRecommendedSubjects || []).flatMap((subject) => [subject.name, ...(subject.universities || [])])
    ].join(" ").toLocaleLowerCase("ko");
  }

  function filteredDepartments() {
    const query = state.departmentSearch.trim().toLocaleLowerCase("ko");
    return departmentsInField(state.departmentField).filter((department) => !query || departmentSearchText(department).includes(query));
  }

  function fieldCardMarkup(field, scope = "departments") {
    const visual = fieldVisual(field.name);
    const active = scope === "recommend" && detailDialog.open && detailDialog.classList.contains("is-recommend-field-dialog") && state.recommendField === field.name;
    const attribute = scope === "recommend" ? "data-recommend-field" : "data-department-field";
    return `
      <button class="major-field-card ${scope === "recommend" ? "is-compact" : ""} ${active ? "is-active" : ""}" type="button" ${attribute}="${escapeHtml(field.name)}" style="--field-accent:${visual.accent}; --field-soft:${visual.soft}" aria-pressed="${active}"${scope === "recommend" ? ` aria-expanded="${active}"` : ""}>
        <span class="major-field-icon">${icon(visual.icon)}</span>
        <span class="major-field-copy"><small>${String(field.departmentCount).padStart(2, "0")} DEPARTMENTS</small><strong>${escapeHtml(field.name)} 분야</strong>${scope === "departments" ? `<span>${escapeHtml(visual.description)}</span>` : ""}</span>
        <span class="major-field-arrow">${icon("arrow")}</span>
      </button>`;
  }

  function departmentCardMarkup(department, scope = "departments") {
    const visual = fieldVisual(department.field);
    const reflectedCount = department.reflectedSubjects?.length || 0;
    const scienceCount = department.scienceRecommendedSubjects?.length || 0;
    const compared = state.comparisonIds.includes(department.id);
    const expanded = false;
    const openAttribute = scope === "recommend" ? "data-recommend-department" : "data-department-open";
    return `
      <article class="major-card ${expanded ? "is-selected" : ""}" style="--field-accent:${visual.accent}; --field-soft:${visual.soft}">
        <button class="major-card-open" type="button" ${openAttribute}="${escapeHtml(department.id)}"${scope === "recommend" ? ` aria-haspopup="dialog"` : ""}>
          <span class="major-card-number">${escapeHtml(department.id.replace("department-", ""))}</span>
          <span class="major-card-heading"><small>${escapeHtml(department.field)} FIELD</small><strong title="${escapeHtml(department.name)}">${escapeHtml(department.name)}</strong></span>
          <span class="major-card-summary">${escapeHtml(department.guide?.overview || "학과 정보와 관련 과목을 확인해 보세요.")}</span>
          <span class="major-card-meta"><i>관련 ${department.relatedSubjects.length}</i>${reflectedCount ? `<i class="is-reflected">반영 ${reflectedCount}</i>` : ""}${scienceCount ? `<i class="is-science">과학 권장 ${scienceCount}</i>` : ""}</span>
        </button>
        <div class="major-card-actions">
          <button type="button" ${openAttribute}="${escapeHtml(department.id)}"${scope === "recommend" ? ` aria-haspopup="dialog"` : ""}>자세히 보기 ${icon("arrow")}</button>
          <button class="compare-card-button ${compared ? "is-added" : ""}" type="button" data-compare-toggle="${escapeHtml(department.id)}" aria-pressed="${compared}">${icon(compared ? "check" : "cart")} ${compared ? "비교에 담김" : "비교 담기"}</button>
          ${printActionMarkup("department", department.id, { compact: true, label: "인쇄·PDF" })}
        </div>
      </article>`;
  }

  function subjectUniversityButton(subject, kind, departmentId) {
    const isReflected = kind === "reflectedSubjects";
    const isExpanded = state.dialogDepartmentId === departmentId && state.dialogSubjectKind === kind && state.dialogSubjectName === subject.name;
    const universityCount = subject.universities.length.toLocaleString("ko-KR");
    const universityLabel = isReflected ? "반영 대학" : "권장 대학";
    return `<div class="major-subject-card ${isReflected ? "is-reflected" : "is-science"} ${isExpanded ? "is-expanded" : ""}">
      <button class="major-subject-guide" type="button" data-major-course="${escapeHtml(subject.name)}" aria-haspopup="dialog" aria-label="${escapeHtml(subject.name)} 과목 안내 열기"><span>${escapeHtml(subject.name)}</span>${isReflected ? reflectionStarMarkup() : ""}</button>
      <button class="major-subject-university-trigger" type="button" data-major-subject-universities data-department-id="${escapeHtml(departmentId)}" data-subject-kind="${escapeHtml(kind)}" data-subject-name="${escapeHtml(subject.name)}" aria-expanded="${isExpanded}" aria-label="${escapeHtml(subject.name)} ${universityLabel} ${universityCount}개 확인"><span>${universityCount}개 대학</span><i aria-hidden="true"></i></button>
    </div>`;
  }

  function reflectionStarMarkup() {
    return `<small class="reflection-star" aria-label="반영 과목" title="반영 과목">${icon("solid-star")}</small>`;
  }

  function reflectionMeaningNoteMarkup() {
    return `<p class="reflection-meaning-note">${reflectionStarMarkup()}<span>아이콘은 대학별 핵심 과목, 권장 과목을 의미합니다.</span></p>`;
  }

  function subjectUniversityButtons(subjects, kind, departmentId) {
    return majorSubjectGroupsMarkup(subjects, (subject) => subjectUniversityButton(subject, kind, departmentId));
  }

  function universityRevealMarkup(department, kind, subjectName) {
    if (state.dialogDepartmentId !== department.id || state.dialogSubjectKind !== kind || state.dialogSubjectName !== subjectName) return "";
    const subject = (department[kind] || []).find((item) => item.name === subjectName);
    if (!subject) return "";
    const label = kind === "reflectedSubjects" ? "반영 대학" : "과학 권장 대학";
    return `<aside class="university-reveal" aria-live="polite"><div><small>${escapeHtml(label)}</small><strong>${escapeHtml(subject.name)}</strong><span>DB에 포함된 ${subject.universities.length.toLocaleString("ko-KR")}개 대학</span></div><div class="university-list">${subject.universities.map((university) => `<span>${escapeHtml(university)}</span>`).join("") || "<span>대학 정보 없음</span>"}</div></aside>`;
  }

  function recommendedBookUniversityBadgesMarkup(universities, className = "major-book-universities") {
    const values = [...new Set((universities || []).map((university) => compactText(university)).filter(Boolean))]
      .sort((a, b) => a.localeCompare(b, "ko"));
    return values.length
      ? `<span class="${className}">${values.map((university) => `<i>${escapeHtml(university)}</i>`).join("")}</span>`
      : "";
  }

  function bookUniversityRevealMarkup(department, books) {
    if (state.dialogDepartmentId !== department.id || state.dialogBookIndex < 0) return "";
    const book = books[state.dialogBookIndex];
    if (!book) return "";
    const universities = book.universities || [];
    return `<aside class="university-reveal major-book-university-reveal" aria-live="polite"><div><small>추천 대학</small><strong>${escapeHtml(book.title)}</strong><span>DB에 포함된 ${universities.length.toLocaleString("ko-KR")}개 대학</span></div><div class="university-list">${universities.map((university) => `<span>${escapeHtml(university)}</span>`).join("") || "<span>대학 정보 없음</span>"}</div></aside>`;
  }

  function departmentRecommendedBooksMarkup(department) {
    const entries = [...(department.recommendedBooks || [])].sort((a, b) => String(a.title || "").localeCompare(String(b.title || ""), "ko") || String(a.author || "").localeCompare(String(b.author || ""), "ko"));
    return `
      <section class="major-book-section">
        <div class="major-course-title"><span>${icon("book-open")}</span><div><small>RECOMMENDED BOOKS</small><h3>권장 도서</h3><p>도서명 순으로 정렬했습니다.</p></div><em>${entries.length}</em></div>
        ${entries.length ? `<div class="major-book-table" role="list" aria-label="학과 권장 도서 목록">${entries.map((book, bookIndex) => {
          const isExpanded = state.dialogDepartmentId === department.id && state.dialogBookIndex === bookIndex;
          const universityCount = (book.universities || []).length;
          const universityButton = universityCount
            ? `<button class="major-book-university-trigger" type="button" data-major-book-universities data-department-id="${escapeHtml(department.id)}" data-book-index="${bookIndex}" aria-expanded="${isExpanded}" aria-label="${escapeHtml(book.title)} 추천 대학 ${universityCount.toLocaleString("ko-KR")}개 확인"><span>${universityCount.toLocaleString("ko-KR")}개 대학</span><i aria-hidden="true"></i></button>`
            : "";
          const mobileUniversities = universityCount ? recommendedBookUniversityBadgesMarkup(book.universities, "major-book-mobile-universities") : "";
          return `<article class="major-book-row ${universityCount ? "has-university" : ""} ${isExpanded ? "is-expanded" : ""}" role="listitem"><strong class="major-book-title">${escapeHtml(book.title)}</strong><span class="major-book-author">${escapeHtml(book.author || "저자 정보 없음")}</span><div class="major-book-university-cell ${universityCount ? "" : "is-empty"}"${universityCount ? "" : ' aria-hidden="true"'}>${universityButton}${mobileUniversities}</div></article>`;
        }).join("")}</div>${bookUniversityRevealMarkup(department, entries)}` : '<p class="major-book-empty">등록된 권장 도서가 없습니다.</p>'}
      </section>`;
  }

  function careerGuideText(value) {
    return String(value || "")
      .replace(/\r\n?/g, "\n")
      .replace(/[ \t]+(?=[∘◦○])/g, "")
      .replace(/([^\n])(?=[∘◦○])/g, "$1\n")
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .join("\n");
  }

  function careerGuideMarkup(value) {
    return careerGuideText(value).split("\n").map((line) => {
      const detailLine = /^-\s*/.test(line);
      return `<span class="career-guide-line${detailLine ? " is-detail" : ""}">${escapeHtml(line)}</span>`;
    }).join("");
  }

  function openDepartment(id, options = {}) {
    const department = departmentById(id);
    if (!department) return;
    if (!options.keepSubject) {
      state.dialogSubjectKind = "";
      state.dialogSubjectName = "";
    }
    if (!options.keepBook) state.dialogBookIndex = -1;
    if (!options.keepSubject && !options.keepBook) {
      state.dialogReturnToRecommend = Boolean(options.fromRecommend);
    }
    state.dialogDepartmentId = id;
    state.dialogRecordIndex = -1;
    detailDialog.classList.add("is-major-dialog");
    detailDialog.classList.remove("is-course-dialog", "is-recommend-field-dialog", "is-comparison-picker-dialog", "is-comparison-result-dialog", "is-department-common-dialog");
    const visual = fieldVisual(department.field);
    const reflectedNames = new Set((department.reflectedSubjects || []).map((subject) => subject.name));
    const relatedMarkup = majorSubjectGroupsMarkup(department.relatedSubjects, (subject) => reflectedNames.has(subject)
      ? `<button class="major-subject-card is-related is-related-reflected" type="button" data-major-course="${escapeHtml(subject)}" aria-haspopup="dialog" aria-label="${escapeHtml(subject)} 과목 안내 열기"><span>${escapeHtml(subject)}</span>${reflectionStarMarkup()}</button>`
      : `<button class="major-subject-card is-related" type="button" data-major-course="${escapeHtml(subject)}" aria-haspopup="dialog" aria-label="${escapeHtml(subject)} 과목 안내 열기"><span>${escapeHtml(subject)}</span></button>`);
    detailContent.innerHTML = `
      ${state.dialogReturnToRecommend && state.recommendField ? `<button class="recommend-dialog-back" type="button" data-return-recommend-field>${icon("arrow")} ${escapeHtml(state.recommendField)} 분야로 돌아가기</button>` : ""}
      <div class="detail-print-row">${printActionMarkup("department", department.id)}</div>
      <div class="major-dialog-head" style="--field-accent:${visual.accent}; --field-soft:${visual.soft}">
        <span>${icon(visual.icon)}</span>
        <div><p class="dialog-kicker">${escapeHtml(department.field)} FIELD · DEPARTMENT GUIDE</p><h2 id="record-dialog-title">${escapeHtml(department.name)}</h2></div>
      </div>
      <div class="major-guide-sections">
        ${department.guide?.overview ? `<section><small>01 · OVERVIEW</small><h3>학과 개요</h3><p>${escapeHtml(department.guide.overview)}</p></section>` : ""}
        ${department.guide?.aptitude ? `<section><small>02 · APTITUDE</small><h3>흥미와 적성</h3><p>${escapeHtml(department.guide.aptitude)}</p></section>` : ""}
        ${department.guide?.careers ? `<section><small>03 · CAREER</small><h3>졸업 후 진출 분야</h3><p class="career-guide-lines">${careerGuideMarkup(department.guide.careers)}</p></section>` : ""}
      </div>
      ${departmentRecommendedBooksMarkup(department)}
      <section class="major-course-section is-related">
        <div class="major-course-title"><span>${icon("book")}</span><div><small>RELATED COURSES</small><h3>관련 과목</h3></div><em>${department.relatedSubjects.length}</em></div>
        ${department.reflectedSubjects.length ? reflectionMeaningNoteMarkup() : ""}
        ${relatedMarkup}
      </section>
      ${department.reflectedSubjects.length ? `<section class="major-course-section is-reflected"><div class="major-course-title"><span class="reflection-section-icon">${icon("solid-star")}</span><div><small>ADMISSION REFLECTION</small><h3>반영 과목 <b>중요</b></h3><p class="major-university-hint">대학버튼을 누르면 반영 대학을 확인할 수 있습니다.</p></div><em>${department.reflectedSubjects.length}</em></div>${subjectUniversityButtons(department.reflectedSubjects, "reflectedSubjects", department.id)}${universityRevealMarkup(department, "reflectedSubjects", state.dialogSubjectName)}</section>` : ""}
      ${department.scienceRecommendedSubjects.length ? `<section class="major-course-section is-science"><div class="major-course-title"><span>${icon("flask")}</span><div><small>SCIENCE RECOMMENDATION</small><h3>과학 권장 과목</h3><p>학과와 대학에서 권장하는 과학 과목입니다.</p></div><em>${department.scienceRecommendedSubjects.length}</em></div>${subjectUniversityButtons(department.scienceRecommendedSubjects, "scienceRecommendedSubjects", department.id)}${universityRevealMarkup(department, "scienceRecommendedSubjects", state.dialogSubjectName)}</section>` : ""}
      <p class="major-data-note">권장 도서와 대학별 반영·권장 정보는 제공된 엑셀 DB를 기준으로 표시합니다.</p>
      ${dialogFooterMarkup()}`;
    if (!detailDialog.open) detailDialog.showModal();
  }

  function recordCard(row, originalIndex, seriesLabel = "") {
    const courseName = valueAt(row, COLUMN_ALIASES.courseName);
    if (courseName) {
      const category = normalizeCourseGroup(valueAt(row, COLUMN_ALIASES.category));
      const visual = courseVisual(category);
      const badge = courseBadge(row);
      const [accent, soft] = courseGroupPalette(category);
      return `
        <article class="record-card course-record-card course-card-variant-${visual.variant}" style="--group-accent:${accent}; --group-soft:${soft}" role="button" tabindex="0" data-record-index="${originalIndex}" aria-label="${escapeHtml(courseName)} 상세 정보 보기">
          <span class="course-card-symbol" aria-hidden="true">${icon(visual.iconName)}</span>
          <div class="course-card-main"><h3>${escapeHtml(courseName)}</h3><span class="course-card-badges">${badge ? `<span class="course-type-badge ${badge.className}">${badge.label}</span>` : ""}${seriesLabel ? `<span class="course-series-badge">${escapeHtml(seriesLabel)}</span>` : ""}</span></div>
          ${printActionMarkup("subject", originalIndex, { compact: true, iconOnly: true, label: `${courseName} 인쇄 · PDF 저장` })}
          <span class="course-card-arrow" aria-hidden="true">${icon("arrow")}</span>
        </article>`;
    }

    const department = valueAt(row, COLUMN_ALIASES.department) || displayValue(row[state.dataset.columns[0]]) || "이름 없는 데이터";
    const category = valueAt(row, COLUMN_ALIASES.category) || "분류 없음";
    const university = valueAt(row, COLUMN_ALIASES.university);
    const subjects = parseMultiValue(valueAt(row, COLUMN_ALIASES.subjects));
    const science = parseMultiValue(valueAt(row, COLUMN_ALIASES.science));
    const description = valueAt(row, COLUMN_ALIASES.description);
    const chips = [...subjects, ...science].slice(0, 5);

    return `
      <article class="record-card">
        <div class="record-card-top"><span class="record-category">${escapeHtml(category)}</span>${university ? `<span class="record-university">${escapeHtml(university)}</span>` : ""}</div>
        <h2>${escapeHtml(department)}</h2>
        <p>${escapeHtml(description || (subjects.length ? `권장 과목: ${subjects.join(", ")}` : "상세 데이터를 확인해 보세요."))}</p>
        <div class="record-tags">${chips.map((tag) => `<span>${escapeHtml(tag)}</span>`).join("")}</div>
        <button class="record-detail-button" type="button" data-record-index="${originalIndex}">전체 정보 보기 ${icon("arrow")}</button>
      </article>`;
  }

  function courseTypeSectionsMarkup(visibleCourses, allCourses, category) {
    const showSeries = ["예술", "기술·가정", "제2외국어/한문"].includes(category);
    const typeGroups = new Map();
    visibleCourses.forEach((course) => {
      const badge = courseBadge(course.row) || { label: "기타", className: "" };
      if (!typeGroups.has(badge.label)) typeGroups.set(badge.label, { badge, courses: [] });
      typeGroups.get(badge.label).courses.push(course);
    });

    return `<div class="course-type-sections">${[...typeGroups.values()].map(({ badge, courses }) => {
      const totalForType = allCourses.filter((course) => (courseBadge(course.row)?.label || "기타") === badge.label).length;
      const cardsMarkup = `<div class="record-grid">${courses.map(({ row, originalIndex }) => recordCard(row, originalIndex, showSeries ? courseSeriesName(row, category) : "")).join("")}</div>`;
      return `<section class="course-type-section"><header class="course-type-head"><div><span class="course-type-badge ${badge.className}">${escapeHtml(badge.label)}</span><h3>${escapeHtml(badge.label)}과목</h3></div><span>총 ${totalForType.toLocaleString("ko-KR")}개</span></header>${cardsMarkup}</section>`;
    }).join("")}</div>`;
  }

  function paginationMarkup(page, totalPages, scope) {
    if (totalPages <= 1) return "";
    return `
      <nav class="pagination" aria-label="페이지 이동">
        <button type="button" data-page-scope="${scope}" data-page="${page - 1}" ${page <= 1 ? "disabled" : ""}>이전</button>
        <span><strong>${page}</strong> / ${totalPages.toLocaleString("ko-KR")}</span>
        <button type="button" data-page-scope="${scope}" data-page="${page + 1}" ${page >= totalPages ? "disabled" : ""}>다음</button>
      </nav>`;
  }

  function subjectCatalog() {
    const subjectColumn = findColumn(state.dataset.columns, COLUMN_ALIASES.subjects);
    const scienceColumn = findColumn(state.dataset.columns, COLUMN_ALIASES.science);
    const catalog = new Map();
    const addSubject = (subject, role, row) => {
      if (!catalog.has(subject)) {
        catalog.set(subject, { name: subject, roles: new Set(), departments: new Set(), categories: new Set(), universities: new Set() });
      }
      const item = catalog.get(subject);
      item.roles.add(role);
      const department = valueAt(row, COLUMN_ALIASES.department);
      const category = valueAt(row, COLUMN_ALIASES.category);
      const university = valueAt(row, COLUMN_ALIASES.university);
      if (department) item.departments.add(displayValue(department));
      if (category) item.categories.add(displayValue(category));
      if (university) item.universities.add(displayValue(university));
    };

    state.dataset.rows.forEach((row) => {
      parseMultiValue(subjectColumn ? row[subjectColumn] : "").forEach((subject) => addSubject(subject, "반영과목", row));
      parseMultiValue(scienceColumn ? row[scienceColumn] : "").forEach((subject) => addSubject(subject, "과학 권장", row));
    });
    return [...catalog.values()].sort((a, b) => a.name.localeCompare(b.name, "ko"));
  }

  function subjectsViewMarkup() {
    const query = state.subjectSearch.trim().toLocaleLowerCase("ko");
    const courseNameColumn = findColumn(state.dataset.columns, COLUMN_ALIASES.courseName);
    if (courseNameColumn) {
      const categoryColumn = findColumn(state.dataset.columns, COLUMN_ALIASES.category);
      const completeCourses = state.dataset.rows.map((row, originalIndex) => ({
        row,
        originalIndex,
        name: displayValue(row[courseNameColumn]),
        category: normalizeCourseGroup(categoryColumn ? row[categoryColumn] : "")
      }));
      const openCourseNames = schoolCourseNameSet();
      const allCourses = state.schoolOnlyCourses && state.curriculum
        ? completeCourses.filter(({ name }) => openCourseNames.has(normalizedCourseName(name)))
        : completeCourses;
      const availableCategories = [...new Set(allCourses.map(({ category }) => category))];
      const categoryOrder = [
        ...COURSE_GROUP_ORDER.filter((category) => availableCategories.includes(category)),
        ...availableCategories.filter((category) => !COURSE_GROUP_ORDER.includes(category)).sort((a, b) => a.localeCompare(b, "ko"))
      ];
      if (state.subjectCategory !== "전체" && !availableCategories.includes(state.subjectCategory)) state.subjectCategory = "전체";

      const categoryCounts = new Map(categoryOrder.map((category) => [category, allCourses.filter((course) => course.category === category).length]));
      const matches = allCourses.filter(({ row, category }) => {
        if (query) return state.dataset.columns.some((column) => displayValue(row[column]).toLocaleLowerCase("ko").includes(query));
        return state.subjectCategory === "전체" || category === state.subjectCategory;
      }).sort((a, b) => compareCourseEntries(a, b, categoryOrder));
      const showingCategoryOverview = !query && state.subjectCategory === "전체";
      const totalPages = showingCategoryOverview ? 1 : Math.max(1, Math.ceil(matches.length / VIEW_PAGE_SIZE));
      state.subjectPage = Math.min(state.subjectPage, totalPages);
      const start = (state.subjectPage - 1) * VIEW_PAGE_SIZE;
      const visibleCourses = matches.slice(start, start + VIEW_PAGE_SIZE);
      const emptyMarkup = `<div class="empty-state"><span class="empty-icon">${icon("book")}</span><h2>검색 결과가 없습니다.</h2><p>다른 과목명이나 관심 키워드를 검색해 보세요.</p></div>`;

      const categoryCards = categoryOrder.map((category) => {
        const [accent, soft] = courseGroupPalette(category);
        return `
          <button class="course-group-card" type="button" style="--group-accent:${accent}; --group-soft:${soft}" data-subject-category="${escapeHtml(category)}" aria-label="${escapeHtml(category)} 과목 보기">
            <span class="course-group-card-icon">${icon(courseGroupIcon(category))}</span>
            <span class="course-group-card-copy"><small>교과군</small><strong>${escapeHtml(category)}</strong><span>${Number(categoryCounts.get(category) || 0).toLocaleString("ko-KR")}개 과목</span></span>
            <span class="course-group-card-arrow">${icon("arrow")}</span>
          </button>`;
      }).join("");

      let resultsMarkup = "";
      if (showingCategoryOverview) {
        resultsMarkup = `
          <div class="results-head"><h2>교과군을 선택하세요</h2><span>총 ${allCourses.length.toLocaleString("ko-KR")}개 과목</span></div>
          <section class="course-group-grid" aria-label="교과군 목록">${categoryCards}</section>`;
      } else if (query) {
        resultsMarkup = `
          <div class="results-head"><h2>“${escapeHtml(state.subjectSearch.trim())}” 검색 결과</h2><span>전체 교과군에서 ${matches.length.toLocaleString("ko-KR")}개</span></div>
          <section class="record-grid subject-search-results" aria-live="polite">${visibleCourses.length ? visibleCourses.map(({ row, originalIndex }) => recordCard(row, originalIndex)).join("") : emptyMarkup}</section>
          ${paginationMarkup(state.subjectPage, totalPages, "subjects")}`;
      } else {
        const [accent, soft] = courseGroupPalette(state.subjectCategory);
        resultsMarkup = `
          <button class="subject-group-back" type="button" data-subject-category="전체">${icon("arrow")} 전체 교과군 보기</button>
          <section class="subject-group is-focused" style="--group-accent:${accent}; --group-soft:${soft}" aria-live="polite">
            <header class="subject-group-head">
              <div class="subject-group-title"><span class="subject-group-icon">${icon(courseGroupIcon(state.subjectCategory))}</span><div><p>교과군</p><h2>${escapeHtml(state.subjectCategory)}</h2></div></div>
              <span class="subject-group-count">총 ${matches.length.toLocaleString("ko-KR")}개 과목</span>
            </header>
            ${visibleCourses.length ? courseTypeSectionsMarkup(visibleCourses, matches, state.subjectCategory) : emptyMarkup}
          </section>
          ${paginationMarkup(state.subjectPage, totalPages, "subjects")}`;
      }

      return `
        ${renderNotices()}
        ${pageHead("과목 안내", state.schoolOnlyCourses && state.selectedSchool ? `${state.selectedSchool.name}에 개설된 과목만 살펴보고 있습니다.` : "교과군을 선택하거나 검색해 2022 개정 교육과정의 과목 정보를 살펴보세요.", showingCategoryOverview ? categoryOrder.length : matches.length, showingCategoryOverview ? "교과군" : "검색 과목")}
        <section class="toolbar subject-toolbar" aria-label="과목 검색과 개설 교과 필터">
          <label class="search-field"><span class="sr-only">과목 검색</span>${icon("search")}<input type="search" value="${escapeHtml(state.subjectSearch)}" placeholder="과목명, 교과군, 관심 분야를 검색하세요" data-subject-search autocomplete="off"></label>
          <button class="school-course-toggle ${state.schoolOnlyCourses ? "is-active" : ""}" type="button" data-school-course-toggle aria-pressed="${state.schoolOnlyCourses}" title="${state.curriculum ? `${escapeHtml(state.selectedSchool?.name || "선택 학교")}의 개설 교과만 보기` : "학교를 선택하고 개설 교과를 확인합니다."}"><span class="school-course-toggle-title">${icon("check")}<strong>개설 교과</strong></span>${state.selectedSchool?.name ? `<small class="school-course-school-badge">${icon("school")}<b>${escapeHtml(state.selectedSchool.name)}</b></small>` : '<small class="school-course-school-badge is-empty">학교 선택 필요</small>'}</button>
        </section>
        ${resultsMarkup}`;
    }

    const subjects = subjectCatalog().filter((item) => {
      if (!query) return true;
      return [item.name, ...item.roles, ...item.departments, ...item.categories, ...item.universities]
        .some((value) => value.toLocaleLowerCase("ko").includes(query));
    });
    root.innerHTML = `
      ${renderNotices()}
      ${pageHead("과목 안내", "선택과목이 어떤 계열과 학과에서 반영되거나 권장되는지 살펴보세요.", subjects.length, "안내 과목")}
      <section class="toolbar" aria-label="과목 검색">
        <label class="search-field"><span class="sr-only">과목 검색</span>${icon("search")}<input type="search" value="${escapeHtml(state.subjectSearch)}" placeholder="과목명, 계열 또는 관련 학과 검색" data-subject-search autocomplete="off"></label>
      </section>
      <div class="results-head"><h2>선택과목 목록</h2><span>학과 DB의 반영·권장과목 기준</span></div>
      <section class="record-grid" aria-live="polite">
        ${subjects.length ? subjects.map((item) => {
          const selected = state.simulationSubjects.includes(item.name);
          return `<article class="record-card subject-guide-card"><div class="record-card-top"><span class="record-category">${escapeHtml([...item.roles].join(" · "))}</span><span class="record-university">관련 학과 ${item.departments.size}</span></div><h2>${escapeHtml(item.name)}</h2><p>${escapeHtml([...item.categories].slice(0, 4).join(" · ") || "계열 정보 없음")} 계열의 ${item.departments.size.toLocaleString("ko-KR")}개 학과에서 확인할 수 있습니다.</p><div class="record-tags">${[...item.departments].slice(0, 5).map((department) => `<span>${escapeHtml(department)}</span>`).join("")}</div><button class="record-detail-button" type="button" data-simulation-add="${escapeHtml(item.name)}">${selected ? "모의 수강신청에서 빼기" : "모의 수강신청에 추가"} ${icon("arrow")}</button></article>`;
        }).join("") : `<div class="empty-state"><span class="empty-icon">${icon("book")}</span><h2>검색 결과가 없습니다.</h2><p>다른 과목명이나 계열을 검색해 보세요.</p></div>`}
      </section>`;
  }

  function renderSubjects() {
    root.innerHTML = subjectsViewMarkup();
  }

  function departmentsViewMarkup() {
    const fields = state.departmentDataset.fields;
    if (state.departmentField && !fields.some((field) => field.name === state.departmentField)) state.departmentField = "";
    const matches = filteredViewRows();
    const showingFields = !state.departmentField && !state.departmentSearch.trim();
    const selectedVisual = fieldVisual(state.departmentField);

    return `
      ${renderNotices()}
      ${pageHead("학과 안내", "학과 정보와 관련 과목, 대학별 반영 과목을 차례로 살펴 보세요.", showingFields ? fields.length : matches.length, showingFields ? "전공 분야" : "학과")}
      ${comparisonTrayMarkup()}
      <section class="major-search ${showingFields ? "is-overview" : ""}" aria-label="학과 검색">
        ${state.departmentField ? `<button class="major-back-button" type="button" data-department-back>${icon("arrow")} 전체 분야</button>` : ""}
        <label class="search-field"><span class="sr-only">학과 검색</span>${icon("search")}<input type="search" value="${escapeHtml(state.departmentSearch)}" placeholder="학과명, 과목 또는 대학명 검색" data-department-search autocomplete="off"></label>
      </section>
      ${showingFields ? `<section class="major-field-grid" aria-label="학과 분야 목록">${fields.map((field) => fieldCardMarkup(field)).join("")}</section>` : `
        ${state.departmentField ? departmentCommonDisclosureMarkup(fieldByName(state.departmentField)) : ""}
        <section class="major-browser" style="--field-accent:${selectedVisual.accent}; --field-soft:${selectedVisual.soft}">
          <header class="major-browser-head"><div><span>${icon(state.departmentField ? selectedVisual.icon : "search")}</span><div><small>${state.departmentField ? `${escapeHtml(state.departmentField)} FIELD` : "SEARCH RESULTS"}</small><h2>${state.departmentField ? `${escapeHtml(state.departmentField)} 분야 학과` : `‘${escapeHtml(state.departmentSearch)}’ 검색 결과`}</h2></div></div><em>${matches.length.toLocaleString("ko-KR")}개</em></header>
          <div class="major-grid" aria-live="polite">${matches.length ? matches.map((department) => departmentCardMarkup(department)).join("") : `<div class="empty-state"><span class="empty-icon">${icon("search")}</span><h2>검색 결과가 없습니다.</h2><p>다른 학과명이나 과목, 대학명을 검색해 보세요.</p></div>`}</div>
        </section>`}`;
  }

  function renderView() {
    root.innerHTML = departmentsViewMarkup();
  }

  function viewMarkupFragment(markup) {
    const template = document.createElement("template");
    template.innerHTML = String(markup || "").trim();
    return template.content;
  }

  function directChildWithClass(container, className) {
    return Array.from(container?.children || []).find((element) => element.classList?.contains(className)) || null;
  }

  function syncPageCountInPlace(freshView) {
    const currentCount = root.querySelector(".page-count");
    const freshCount = freshView?.querySelector?.(".page-count");
    if (!currentCount || !freshCount) return;
    const currentNumber = currentCount.querySelector("strong");
    const currentLabel = currentCount.querySelector("span");
    const freshNumber = freshCount.querySelector("strong");
    const freshLabel = freshCount.querySelector("span");
    if (currentNumber && freshNumber) currentNumber.textContent = freshNumber.textContent;
    if (currentLabel && freshLabel) currentLabel.textContent = freshLabel.textContent;
  }

  function replaceFollowingViewContent(currentAnchor, freshAnchor) {
    if (!currentAnchor || !freshAnchor) return false;
    let current = currentAnchor.nextSibling;
    while (current) {
      const next = current.nextSibling;
      current.remove();
      current = next;
    }
    const additions = [];
    let fresh = freshAnchor.nextSibling;
    while (fresh) {
      additions.push(fresh.cloneNode(true));
      fresh = fresh.nextSibling;
    }
    currentAnchor.after(...additions);
    return true;
  }

  function refreshSubjectSearchInPlace() {
    const input = root.querySelector("[data-subject-search]");
    const toolbar = input?.closest(".toolbar");
    if (!input || !toolbar) return false;
    const freshView = viewMarkupFragment(subjectsViewMarkup());
    const freshToolbar = freshView.querySelector("[data-subject-search]")?.closest(".toolbar");
    if (!freshToolbar) return false;
    syncPageCountInPlace(freshView);

    const overviewGrid = directChildWithClass(root, "course-group-grid");
    if (!overviewGrid) return replaceFollowingViewContent(toolbar, freshToolbar);

    const currentHeading = directChildWithClass(root, "results-head");
    const freshHeading = directChildWithClass(freshView, "results-head");
    if (currentHeading && freshHeading) currentHeading.innerHTML = freshHeading.innerHTML;
    const freshGrid = directChildWithClass(freshView, "course-group-grid");
    if (freshGrid) {
      overviewGrid.className = freshGrid.className;
      overviewGrid.innerHTML = freshGrid.innerHTML;
      return true;
    }

    const dynamicNodes = Array.from(freshView.children).slice(Array.from(freshView.children).indexOf(freshToolbar) + 1)
      .filter((element) => !element.classList.contains("results-head"));
    overviewGrid.className = "course-group-grid is-live-search-results";
    overviewGrid.innerHTML = dynamicNodes.map((element) => element.outerHTML).join("");
    return true;
  }

  function refreshDepartmentSearchInPlace() {
    const input = root.querySelector("[data-department-search]");
    const searchPanel = input?.closest(".major-search");
    if (!input || !searchPanel) return false;
    const freshView = viewMarkupFragment(departmentsViewMarkup());
    const freshSearchPanel = freshView.querySelector("[data-department-search]")?.closest(".major-search");
    if (!freshSearchPanel) return false;
    syncPageCountInPlace(freshView);

    const overviewGrid = directChildWithClass(root, "major-field-grid");
    if (!overviewGrid) return replaceFollowingViewContent(searchPanel, freshSearchPanel);
    const freshGrid = directChildWithClass(freshView, "major-field-grid");
    if (freshGrid) {
      overviewGrid.className = freshGrid.className;
      overviewGrid.innerHTML = freshGrid.innerHTML;
      return true;
    }
    const dynamicNodes = Array.from(freshView.children).slice(Array.from(freshView.children).indexOf(freshSearchPanel) + 1);
    overviewGrid.className = "major-field-grid is-live-search-results";
    overviewGrid.innerHTML = dynamicNodes.map((element) => element.outerHTML).join("");
    return true;
  }

  function refreshRecommendDepartmentSearchInPlace() {
    const results = root.querySelector(".recommend-department-options");
    if (!results) return false;
    const query = state.recommendDepartmentSearch.trim().toLocaleLowerCase("ko");
    const visible = departmentsInField(state.recommendField)
      .filter((department) => !query || departmentSearchText(department).includes(query));
    results.innerHTML = recommendDepartmentOptionsMarkup(visible);
    return true;
  }

  function filteredViewRows() {
    return filteredDepartments();
  }

  function recommendDepartmentGridMarkup(departments) {
    return departments.map((department) => departmentCardMarkup(department, "recommend")).join("");
  }

  function comparisonTrayMarkup() {
    const selected = state.comparisonIds.map(departmentById).filter(Boolean);
    const label = selected.length === 2 ? "선택한 두 학과 비교 시작" : `학과 비교 ${selected.length}/2, 학과 카드에서 ${2 - selected.length}개 더 선택`;
    return `<aside class="comparison-tray ${selected.length ? "has-items" : ""}" aria-label="학과 비교">
      <button class="comparison-launcher" type="button" data-start-comparison aria-label="${label}">
        <span>${icon("cart")}</span><strong>비교</strong><em>${selected.length}/2</em>
      </button>
    </aside>`;
  }

  function toggleComparisonSelection(id) {
    if (state.comparisonIds.includes(id)) {
      state.comparisonIds = state.comparisonIds.filter((item) => item !== id);
    } else if (state.comparisonIds.length >= 2) {
      showToast("비교할 학과는 최대 2개까지 담을 수 있습니다.");
      return false;
    } else {
      state.comparisonIds = [...state.comparisonIds, id];
    }
    state.comparisonOpen = false;
    showToast(state.comparisonIds.includes(id) ? "비교 바구니에 학과를 담았습니다." : "비교 바구니에서 학과를 뺐습니다.");
    return true;
  }

  function departmentSubjectSet(department) {
    return new Set([
      ...department.relatedSubjects,
      ...department.reflectedSubjects.map((subject) => subject.name),
      ...department.scienceRecommendedSubjects.map((subject) => subject.name)
    ]);
  }

  function comparisonSubjectChips(subjects, emptyText = "해당 과목 없음") {
    return subjects.length
      ? majorSubjectGroupsMarkup(subjects, (subject) => `<span>${escapeHtml(subject)}</span>`, { className: "is-comparison", listClass: "comparison-chip-list" })
      : `<p class="comparison-empty">${escapeHtml(emptyText)}</p>`;
  }

  function comparisonDepartmentColumn(department, includeScience) {
    return `<article class="comparison-major-column"><header><small>${escapeHtml(department.field)} FIELD</small><h3>${escapeHtml(department.name)}</h3><span>전체 ${departmentSubjectSet(department).size.toLocaleString("ko-KR")}개 과목</span></header>
      <section class="is-related"><h4>관련 과목 <em>${department.relatedSubjects.length}</em></h4>${comparisonSubjectChips(department.relatedSubjects)}</section>
      <section class="is-reflected"><h4>반영 과목 <em>${department.reflectedSubjects.length}</em></h4>${comparisonSubjectChips(department.reflectedSubjects.map((subject) => subject.name))}</section>
      ${includeScience ? `<section class="is-science"><h4>과학 권장 과목 <em>${department.scienceRecommendedSubjects.length}</em></h4>${comparisonSubjectChips(department.scienceRecommendedSubjects.map((subject) => subject.name))}</section>` : ""}
    </article>`;
  }

  function comparisonMarkup() {
    if (!state.comparisonOpen || state.comparisonIds.length !== 2) return "";
    const [first, second] = state.comparisonIds.map(departmentById);
    if (!first || !second) return "";
    const firstSet = departmentSubjectSet(first);
    const secondSet = departmentSubjectSet(second);
    const common = sortMajorSubjects([...firstSet].filter((subject) => secondSet.has(subject)));
    const firstOnly = sortMajorSubjects([...firstSet].filter((subject) => !secondSet.has(subject)));
    const secondOnly = sortMajorSubjects([...secondSet].filter((subject) => !firstSet.has(subject)));
    const includeScience = first.scienceRecommendedSubjects.length > 0 || second.scienceRecommendedSubjects.length > 0;
    return `<section class="major-comparison" data-comparison-report>
      <header class="major-comparison-head"><div><small>MAJOR COURSE COMPARISON</small><h2>${escapeHtml(first.name)} <i>vs</i> ${escapeHtml(second.name)}</h2><div class="major-comparison-summary"><p>관련·반영·과학 권장 과목을 모두 합쳐 공통점과 차이를 비교했습니다.</p><button type="button" data-close-comparison>비교 결과 닫기</button></div></div></header>
      <div class="comparison-major-grid ${includeScience ? "has-science" : ""}">${comparisonDepartmentColumn(first, includeScience)}${comparisonDepartmentColumn(second, includeScience)}</div>
      <section class="comparison-common"><header><span>${icon("check")}</span><div><small>COMMON COURSES</small><h3>공통으로 겹치는 과목</h3></div><em>${common.length}</em></header>${comparisonSubjectChips(common, "공통 과목이 없습니다.")}</section>
      <section class="comparison-difference"><header><span>${icon("shapes")}</span><div><small>DIFFERENT COURSES</small><h3>차이가 나는 과목</h3></div><em>${firstOnly.length + secondOnly.length}</em></header><div><article><h4>${escapeHtml(first.name)}에만 있는 과목</h4>${comparisonSubjectChips(firstOnly)}</article><article><h4>${escapeHtml(second.name)}에만 있는 과목</h4>${comparisonSubjectChips(secondOnly)}</article></div></section>
    </section>`;
  }

  function comparisonChoicesMarkup() {
    return state.departmentDataset.departments.map((department) => {
      const selected = state.comparisonIds.includes(department.id);
      const visual = fieldVisual(department.field);
      const searchText = `${department.field} ${department.name}`.toLocaleLowerCase("ko");
      return `<button class="comparison-choice ${selected ? "is-selected" : ""}" type="button" data-comparison-choice="${escapeHtml(department.id)}" data-comparison-field="${escapeHtml(department.field)}" data-comparison-search-text="${escapeHtml(searchText)}" style="--field-accent:${visual.accent}; --field-soft:${visual.soft}" aria-pressed="${selected}"><span>${icon(visual.icon)}</span><div><small>${escapeHtml(department.field)} 분야</small><strong>${escapeHtml(department.name)}</strong></div>${icon(selected ? "check" : "cart")}</button>`;
    }).join("");
  }

  function comparisonSelectedSlotMarkup(index) {
    const department = departmentById(state.comparisonIds[index]);
    if (!department) return `<article class="comparison-selected-slot is-empty"><span>${String(index + 1).padStart(2, "0")}</span><div><small>${index ? "SECOND MAJOR" : "FIRST MAJOR"}</small><strong>학과를 선택하세요</strong></div></article>`;
    const visual = fieldVisual(department.field);
    return `<article class="comparison-selected-slot is-selected" style="--field-accent:${visual.accent}; --field-soft:${visual.soft}"><span>${icon(visual.icon)}</span><div><small>${escapeHtml(department.field)} 분야</small><strong>${escapeHtml(department.name)}</strong></div><button type="button" data-comparison-remove-slot="${index}" aria-label="${escapeHtml(department.name)} 선택 해제">×</button></article>`;
  }

  function comparisonFieldFiltersMarkup() {
    return `<button class="is-active" type="button" data-comparison-field-filter="" aria-pressed="true">전체</button>${state.departmentDataset.fields.map((field) => `<button type="button" data-comparison-field-filter="${escapeHtml(field.name)}" aria-pressed="false">${escapeHtml(field.name)}</button>`).join("")}`;
  }

  function comparisonPickerMarkup() {
    const selectedCount = state.comparisonIds.length;
    return `<section class="comparison-picker">
      <header class="comparison-picker-head">
        <span>${icon("cart")}</span>
        <div><p class="dialog-kicker">MAJOR COMPARISON</p><h2 id="record-dialog-title">비교할 학과를 선택하세요</h2><p>서로 다른 학과 두 개를 선택하면 바로 과목 비교가 시작됩니다.</p></div>
        <em>${selectedCount}/2</em>
      </header>
      <div class="comparison-selected-grid">${comparisonSelectedSlotMarkup(0)}${comparisonSelectedSlotMarkup(1)}</div>
      <section class="comparison-search-panel" data-comparison-active-field="">
        <label class="comparison-search-field"><span class="sr-only">비교할 학과 검색</span>${icon("search")}<input type="search" data-comparison-search placeholder="학과명 또는 분야명 검색" autocomplete="off"></label>
        <div class="comparison-field-filters" aria-label="분야별 학과 필터">${comparisonFieldFiltersMarkup()}</div>
        <div class="comparison-choice-list" role="listbox" aria-label="비교 학과 검색 결과">${comparisonChoicesMarkup()}</div>
        <p class="comparison-choice-empty" hidden>검색 결과가 없습니다.</p>
      </section>
      <footer class="comparison-picker-actions"><button type="button" data-clear-comparison${selectedCount ? "" : " disabled"}>선택 초기화</button><button class="primary-action" type="button" data-open-comparison-result${selectedCount === 2 ? "" : " disabled"}>선택한 학과 비교하기 ${icon("arrow")}</button></footer>
    </section>`;
  }

  function setComparisonDialogMode(mode) {
    detailDialog.classList.remove("is-course-dialog", "is-major-dialog", "is-recommend-field-dialog", "is-comparison-picker-dialog", "is-comparison-result-dialog", "is-department-common-dialog");
    detailDialog.classList.add(mode);
    state.dialogReturnToRecommend = false;
    state.dialogDepartmentId = "";
    state.dialogSubjectKind = "";
    state.dialogSubjectName = "";
    state.dialogBookIndex = -1;
    state.dialogRecordIndex = -1;
  }

  function openComparisonPicker() {
    state.comparisonOpen = false;
    setComparisonDialogMode("is-comparison-picker-dialog");
    detailContent.innerHTML = `${comparisonPickerMarkup()}${dialogFooterMarkup()}`;
    if (!detailDialog.open) detailDialog.showModal();
    detailDialog.scrollTop = 0;
  }

  function openComparisonResult() {
    if (state.comparisonIds.length !== 2) {
      openComparisonPicker();
      return;
    }
    state.comparisonOpen = true;
    setComparisonDialogMode("is-comparison-result-dialog");
    detailContent.innerHTML = `${comparisonMarkup()}${dialogFooterMarkup()}`;
    if (!detailDialog.open) detailDialog.showModal();
    detailDialog.scrollTop = 0;
  }

  function applyComparisonChoiceFilter() {
    const panel = detailContent.querySelector(".comparison-search-panel");
    if (!panel) return;
    const query = panel.querySelector("[data-comparison-search]")?.value.trim().toLocaleLowerCase("ko") || "";
    const field = panel.dataset.comparisonActiveField || "";
    let visibleCount = 0;
    panel.querySelectorAll("[data-comparison-choice]").forEach((choice) => {
      const matchesQuery = !query || choice.dataset.comparisonSearchText.includes(query);
      const matchesField = !field || choice.dataset.comparisonField === field;
      const visible = matchesQuery && matchesField;
      choice.hidden = !visible;
      if (visible) visibleCount += 1;
    });
    const empty = panel.querySelector(".comparison-choice-empty");
    if (empty) empty.hidden = visibleCount > 0;
  }

  function renderComparisonHost() {
    if (state.tab === "recommend") renderRecommend();
    else if (state.tab === "departments") renderView();
  }

  function recommendSectionPickerMarkup(field, departments) {
    const visual = fieldVisual(field.name);
    const sections = [
      { id: "common", iconName: "book-open", kicker: "STEP 02 · COMMON COURSES", title: `${field.name} 분야 공통 과목`, count: field.commonSubjects.length, description: "교과군별 공통 과목 보기" },
      { id: "departments", iconName: "shapes", kicker: "STEP 03 · DEPARTMENTS", title: "학과별 관련 과목", count: departments.length, description: "학과별 관련·반영 과목 보기" }
    ];
    return `<section class="recommend-section-picker" style="--field-accent:${visual.accent}; --field-soft:${visual.soft}" aria-label="${escapeHtml(field.name)} 분야 정보 선택">${sections.map((section) => {
      const active = state.recommendSection === section.id;
      return `<button class="${active ? "is-active" : ""}" type="button" data-recommend-section="${section.id}" aria-expanded="${active}"><span>${icon(section.iconName)}</span><div><small>${section.kicker}</small><strong>${escapeHtml(section.title)}</strong><p>${section.description}</p></div><em>${section.count.toLocaleString("ko-KR")}</em><i>${icon("arrow")}</i></button>`;
    }).join("")}</section>`;
  }

  function fieldCommonSubjectsMarkup(subjects) {
    return majorSubjectGroupsMarkup(subjects, (subject) => `<span class="major-subject-card common-major-subject-card" title="${escapeHtml(subject.name)}"><strong>${escapeHtml(subject.name)}</strong><small class="common-major-coverage"><b>${subject.coverageCount}/${subject.totalCount}</b><span>개 학과</span></small></span>`, { className: "is-field-common", listClass: "major-subject-list common-major-subjects" });
  }

  function departmentCommonDisclosureMarkup(field) {
    if (!field) return "";
    const visual = fieldVisual(field.name);
    return `<section class="department-common-disclosure" style="--field-accent:${visual.accent}; --field-soft:${visual.soft}">
      <button type="button" data-department-common-open="${escapeHtml(field.name)}" aria-haspopup="dialog">
        <span>${icon("book-open")}</span>
        <span><small>FIELD COMMON COURSES</small><strong>${escapeHtml(field.name)} 분야 공통 과목</strong><em>분야 내 과반수 학과에서 공통으로 확인되는 과목</em></span>
        <span class="department-common-click" aria-hidden="true">C L I C K</span>
        <b>${field.commonSubjects.length.toLocaleString("ko-KR")}</b>
        <i>${icon("arrow")}</i>
      </button>
    </section>`;
  }

  function openDepartmentCommonDialog(fieldName) {
    const field = fieldByName(fieldName);
    if (!field) return;
    const visual = fieldVisual(field.name);
    detailDialog.classList.remove("is-course-dialog", "is-major-dialog", "is-recommend-field-dialog", "is-comparison-picker-dialog", "is-comparison-result-dialog", "is-department-common-dialog");
    detailDialog.classList.add("is-department-common-dialog");
    detailContent.innerHTML = `
      <div class="major-dialog-head department-common-dialog-head" style="--field-accent:${visual.accent}; --field-soft:${visual.soft}">
        <span>${icon("book-open")}</span>
        <div><p class="dialog-kicker">${escapeHtml(field.name.toLocaleUpperCase("ko"))} · FIELD COMMON COURSES</p><h2 id="record-dialog-title">${escapeHtml(field.name)} 분야 공통 과목</h2><p>${escapeHtml(state.departmentDataset.meta.commonSubjectRule || "분야 내 과반수 학과에서 공통으로 확인되는 관련 과목")}입니다.</p></div>
        <em>${field.commonSubjects.length}</em>
      </div>
      <section class="department-common-dialog-body">${fieldCommonSubjectsMarkup(field.commonSubjects)}</section>
      ${dialogFooterMarkup()}`;
    if (!detailDialog.open) detailDialog.showModal();
    detailDialog.scrollTop = 0;
  }

  function selectedRecommendDepartments() {
    const selected = new Set(state.recommendDepartmentIds);
    return state.departmentDataset.departments.filter((department) => selected.has(department.id) && department.field === state.recommendField);
  }

  function recommendationSubjectCategory(subject) {
    const name = typeof subject === "string" ? subject : subject?.name;
    const directCategory = typeof subject === "object" ? compactText(subject?.category) : "";
    if (directCategory) return normalizeCourseGroup(directCategory);
    const key = normalizedCourseName(name);
    const courseNameColumn = findColumn(state.dataset.columns, COLUMN_ALIASES.courseName);
    const row = typeof subject === "object" && subject?.row
      ? subject.row
      : state.dataset.rows.find((item) => normalizedCourseName(item[courseNameColumn]) === key);
    return normalizeCourseGroup(row ? valueAt(row, COLUMN_ALIASES.category) : "");
  }

  function groupedRecommendationSubjects(subjects) {
    const groups = new Map();
    subjects.forEach((subject) => {
      const name = typeof subject === "string" ? subject : subject?.name;
      if (!compactText(name)) return;
      const category = recommendationSubjectCategory(subject);
      if (!groups.has(category)) groups.set(category, []);
      groups.get(category).push(subject);
    });
    return [...groups.entries()]
      .map(([category, entries]) => ({ category, entries }))
      .sort((a, b) => {
        const aIndex = COURSE_GROUP_ORDER.indexOf(a.category);
        const bIndex = COURSE_GROUP_ORDER.indexOf(b.category);
        if (aIndex >= 0 && bIndex >= 0) return aIndex - bIndex;
        if (aIndex >= 0) return -1;
        if (bIndex >= 0) return 1;
        return a.category.localeCompare(b.category, "ko");
      });
  }

  function recommendationSubjectStats(departments, kind = "related") {
    const stats = new Map();
    const courseIndex = recommendationCourseIndex();
    departments.forEach((department) => {
      const source = kind === "reflected"
        ? (department.reflectedSubjects || []).map((subject) => ({ name: subject.name, universities: subject.universities || [] }))
        : (department.relatedSubjects || []).map((name) => ({ name, universities: [] }));
      const seen = new Set();
      source.forEach((subject) => {
        const references = recommendationCourseReferences(subject.name, courseIndex);
        const candidates = references.length ? references : [{
          key: `unresolved:${looseCourseName(subject.name)}`,
          name: subject.name,
          category: recommendationSubjectCategory(subject),
          row: null
        }];
        candidates.forEach((candidate) => {
          const key = candidate.key;
          if (!key) return;
          if (!stats.has(key)) stats.set(key, {
            key,
            name: candidate.name,
            category: candidate.category || recommendationSubjectCategory(candidate),
            row: candidate.row || null,
            count: 0,
            departments: [],
            universities: new Set()
          });
          const item = stats.get(key);
          if (seen.has(key)) {
            subject.universities.forEach((university) => item.universities.add(university));
            return;
          }
          seen.add(key);
          item.count += 1;
          item.departments.push(department.name);
          subject.universities.forEach((university) => item.universities.add(university));
        });
      });
    });
    const sortedNames = sortMajorSubjects([...stats.values()].map((item) => item.name));
    const courseOrder = new Map(sortedNames.map((name, index) => [normalizedCourseName(name), index]));
    return [...stats.values()].sort((a, b) => b.count - a.count
      || (courseOrder.get(normalizedCourseName(a.name)) ?? Number.MAX_SAFE_INTEGER) - (courseOrder.get(normalizedCourseName(b.name)) ?? Number.MAX_SAFE_INTEGER)
      || a.name.localeCompare(b.name, "ko"));
  }

  function recommendKeywordResults() {
    const keywordMap = new Map();
    state.recommendKeywords.map(compactText).filter(Boolean).forEach((keyword) => {
      const key = normalizedCourseName(keyword);
      if (!keywordMap.has(key)) keywordMap.set(key, keyword);
    });
    const keywords = [...keywordMap.values()];
    if (!keywords.length) return [];
    const courseIndex = recommendationCourseIndex();
    const subjects = courseIndex.subjects;
    if (!subjects.length) return [];
    const settings = new Map((state.dataset.chatbot?.searchSettings || []).map((row) => [compactText(row["항목"]), row]));
    const weights = Array.isArray(state.dataset.chatbot?.keywordWeights) ? state.dataset.chatbot.keywordWeights : [];
    const settingNumber = (name, fallback) => {
      const number = Number(String(settings.get(name)?.["값"] ?? "").replace(/[^0-9.-]/g, ""));
      return Number.isFinite(number) ? number : fallback;
    };
    const fieldRules = [
      ["이 과목을 누구에게 추천하나요?", settingNumber("추천대상 필드 직접 일치", 8), "추천 대상"],
      ["이 과목은 어떤 과목인가요?", settingNumber("과목 설명 필드 직접 일치", 5), "과목 설명"],
      ["과목의 주요 내용", settingNumber("주요내용 필드 직접 일치", 6), "주요 내용"],
      ["그 외 질문 1", settingNumber("그 외 질문 필드 직접 일치", 4), "추가 안내"],
      ["그 외 질문 2", settingNumber("그 외 질문 필드 직접 일치", 4), "추가 안내"]
    ];
    const minimumLength = settingNumber("최소 검색어 길이", 2);
    const synonymMultiplier = settingNumber("동의어 DB 점수 배수", 4);
    const exactNameScore = settingNumber("과목명 정확 일치 보너스", 100);
    const partialNameScore = settingNumber("과목명 부분 일치 보너스", 40);
    const groupScore = settingNumber("교과군 직접 일치", 3);
    const extraKeywordScore = settingNumber("추가 키워드 동시 일치 보너스", 5);
    const extraKeywordCap = settingNumber("추가 키워드 보너스 상한", 20);
    const stopWords = new Set(["관심", "분야", "진로", "과목", "수업", "관련", "희망", "좋아함", "좋아요"]);
    const scores = new Map();
    const ensureResult = (subject) => {
      if (!scores.has(subject.key)) scores.set(subject.key, {
        ...subject,
        score: 0,
        keywordScore: 0,
        contextScore: 0,
        strongestKeywordScore: 0,
        strongestSynonym: 0,
        exactName: false,
        partialName: false,
        keywords: new Set(),
        matchReasons: new Set(),
        contextReasons: new Set(),
        evidenceTypes: new Set()
      });
      return scores.get(subject.key);
    };

    keywords.forEach((keyword) => {
      const normalizedKeyword = normalizedCourseName(keyword);
      const tokens = [...new Set((String(keyword).normalize("NFKC").toLocaleLowerCase("ko").match(/[0-9a-z가-힣]+/g) || [])
        .filter((token) => token.length >= minimumLength && !stopWords.has(token)))];
      const keywordMatches = new Map();
      const ensureEvidence = (subject) => {
        if (!keywordMatches.has(subject.key)) keywordMatches.set(subject.key, {
          subject,
          nameScore: 0,
          exactName: false,
          partialName: false,
          groupScore: 0,
          fieldScores: new Map(),
          synonymScores: new Map()
        });
        return keywordMatches.get(subject.key);
      };
      subjects.forEach((subject) => {
        if (subject.key === normalizedKeyword) {
          const evidence = ensureEvidence(subject);
          evidence.nameScore = exactNameScore;
          evidence.exactName = true;
        }
        else if (subject.key.includes(normalizedKeyword) || normalizedKeyword.includes(subject.key)) {
          const evidence = ensureEvidence(subject);
          evidence.nameScore = Math.max(evidence.nameScore, partialNameScore);
          evidence.partialName = true;
        }
        const group = normalizedCourseName(valueAt(subject.row, COLUMN_ALIASES.category));
        if (group && normalizedKeyword.includes(group)) ensureEvidence(subject).groupScore = groupScore;
        tokens.forEach((token) => {
          const normalizedToken = normalizedCourseName(token);
          fieldRules.forEach(([field, points, reason]) => {
            if (!normalizedCourseName(subject.row[field]).includes(normalizedToken)) return;
            const evidence = ensureEvidence(subject);
            const previous = evidence.fieldScores.get(field);
            if (!previous || points > previous.points) evidence.fieldScores.set(field, { points, reason });
          });
        });
      });
      weights.forEach((weight) => {
        const searchTerm = compactText(weight["검색어"]);
        const normalizedTerm = normalizedCourseName(searchTerm);
        if (!normalizedTerm || normalizedTerm.length < minimumLength
          || (!normalizedKeyword.includes(normalizedTerm) && !normalizedTerm.includes(normalizedKeyword))) return;
        parseMultiValue(weight["적용과목"]).forEach((courseName) => {
          recommendationCourseReferences(courseName, courseIndex).forEach((subject) => {
            const evidence = ensureEvidence(subject);
            const points = (Number(weight["가중치"]) || 0) * synonymMultiplier;
            evidence.synonymScores.set(normalizedTerm, Math.max(evidence.synonymScores.get(normalizedTerm) || 0, points));
          });
        });
      });

      keywordMatches.forEach((evidence) => {
        const textScore = Math.min(20, [...evidence.fieldScores.values()].reduce((sum, item) => sum + item.points, 0));
        const synonymValues = [...evidence.synonymScores.values()].sort((a, b) => b - a);
        const synonymScore = Math.min(60, synonymValues.reduce((sum, points) => sum + points, 0));
        const keywordScore = evidence.nameScore + evidence.groupScore + textScore + synonymScore;
        const hasReliableSignal = evidence.exactName || evidence.partialName || synonymScore >= 12 || evidence.fieldScores.size >= 2;
        if (!hasReliableSignal || keywordScore < 12) return;

        const result = ensureResult(evidence.subject);
        result.score += keywordScore;
        result.keywordScore += keywordScore;
        result.strongestKeywordScore = Math.max(result.strongestKeywordScore, keywordScore);
        result.strongestSynonym = Math.max(result.strongestSynonym, synonymValues[0] || 0);
        result.exactName ||= evidence.exactName;
        result.partialName ||= evidence.partialName;
        result.keywords.add(keyword);
        if (evidence.exactName) {
          result.matchReasons.add("과목명 정확 일치");
          result.evidenceTypes.add("name");
        } else if (evidence.partialName) {
          result.matchReasons.add("과목명 부분 일치");
          result.evidenceTypes.add("name");
        }
        if (synonymScore) {
          result.matchReasons.add("검증된 키워드 DB 연결");
          result.evidenceTypes.add("keyword-db");
        }
        if (evidence.fieldScores.size >= 2) {
          result.matchReasons.add("과목 설명·내용 교차 일치");
          result.evidenceTypes.add("course-data");
        } else if (evidence.fieldScores.size === 1) {
          result.matchReasons.add(`${[...evidence.fieldScores.values()][0].reason} 일치`);
          result.evidenceTypes.add("course-data");
        }
        if (evidence.groupScore) {
          result.matchReasons.add("교과군 직접 일치");
          result.evidenceTypes.add("course-group");
        }
      });
    });

    const departments = selectedRecommendDepartments();
    const departmentCount = departments.length;
    const related = new Map(recommendationSubjectStats(departments).map((subject) => [subject.key, subject]));
    const reflected = new Map(recommendationSubjectStats(departments, "reflected").map((subject) => [subject.key, subject]));
    const fieldCommon = new Set();
    (fieldByName(state.recommendField)?.commonSubjects || []).forEach((subject) => {
      const references = recommendationCourseReferences(subject.name, courseIndex);
      (references.length ? references.map((item) => item.key) : [normalizedCourseName(subject.name)]).forEach((key) => fieldCommon.add(key));
    });
    scores.forEach((result) => {
      if (fieldCommon.has(result.key)) {
        result.score += 6;
        result.contextScore += 6;
        result.contextReasons.add(`${state.recommendField} 분야 공통 과목`);
      }
      const relatedItem = related.get(result.key);
      if (relatedItem && departmentCount) {
        const isCommon = departmentCount > 1 && relatedItem.count === departmentCount;
        const points = isCommon ? 24 : Math.round(6 + (12 * relatedItem.count / departmentCount));
        result.score += points;
        result.contextScore += points;
        result.contextReasons.add(isCommon ? "선택 학과 공통 관련 과목" : departmentCount > 1
          ? `${relatedItem.count}/${departmentCount}개 학과 관련 과목` : "선택 학과 관련 과목");
      }
      const reflectedItem = reflected.get(result.key);
      if (reflectedItem && departmentCount) {
        const isCommon = departmentCount > 1 && reflectedItem.count === departmentCount;
        const points = isCommon ? 32 : Math.round(10 + (16 * reflectedItem.count / departmentCount));
        result.score += points;
        result.contextScore += points;
        result.contextReasons.add(isCommon ? "선택 학과 공통 반영 과목" : departmentCount > 1
          ? `${reflectedItem.count}/${departmentCount}개 학과 반영 과목` : "선택 학과 반영 과목");
      }
      const multipleKeywordBonus = Math.min(extraKeywordCap, Math.max(0, result.keywords.size - 1) * extraKeywordScore);
      result.score += multipleKeywordBonus;
      const hasContext = result.contextScore > 0;
      const corroborated = result.evidenceTypes.size >= 2 || result.keywords.size >= 2;
      if (result.exactName || (result.strongestSynonym >= 32 && hasContext)
        || (result.strongestKeywordScore >= 60 && corroborated) || (result.keywords.size >= 2 && hasContext)) {
        result.confidence = "high";
        result.confidenceRank = 3;
        result.confidenceLabel = "높은 연관";
      } else if (result.partialName || result.strongestSynonym >= 24 || corroborated || hasContext) {
        result.confidence = "medium";
        result.confidenceRank = 2;
        result.confidenceLabel = "연관 있음";
      } else {
        result.confidence = "explore";
        result.confidenceRank = 1;
        result.confidenceLabel = "탐색 후보";
      }
      result.reasons = new Set([...result.contextReasons, ...result.matchReasons]);
      result.reasonText = [...result.reasons].slice(0, 3).join(" · ");
    });
    return [...scores.values()].filter((result) => result.keywordScore >= 12)
      .sort((a, b) => b.confidenceRank - a.confidenceRank || b.score - a.score || a.name.localeCompare(b.name, "ko"))
      .slice(0, 12);
  }

  function recommendFinalGroups() {
    const departments = selectedRecommendDepartments();
    const related = recommendationSubjectStats(departments)
      .filter((subject) => departments.length && subject.count === departments.length);
    const reflected = recommendationSubjectStats(departments, "reflected")
      .filter((subject) => departments.length && subject.count === departments.length);
    const special = recommendKeywordResults();
    const reflectedKeys = new Set(reflected.map((subject) => subject.key));
    const relatedKeys = new Set(related.map((subject) => subject.key));
    const specialByKey = new Map(special.map((subject) => [subject.key, subject]));
    const overlapKeys = new Set(special.filter((subject) => relatedKeys.has(subject.key) && !reflectedKeys.has(subject.key)).map((subject) => subject.key));
    return [
      {
        label: "공통 반영 과목",
        description: "선택한 모든 학과에 공통으로 포함된 대학별 핵심·권장 반영 과목입니다.",
        iconName: "solid-star",
        entries: reflected.map((subject) => ({ ...subject, detail: `${subject.departments.join(" · ")}${subject.universities.size ? ` · ${subject.universities.size}개 대학` : ""}` }))
      },
      {
        label: "공통 관련 과목 x 나만의 특별함",
        description: "모든 선택 학과의 공통 관련 과목이면서 입력한 관심 키워드와도 연결됩니다.",
        iconName: "sparkles",
        entries: related.filter((subject) => overlapKeys.has(subject.key)).map((subject) => {
          const match = specialByKey.get(subject.key);
          return { ...subject, score: match.score, detail: `${subject.departments.join(" · ")} · ${[...match.keywords].map((keyword) => `#${keyword}`).join(" ")} · ${match.confidenceLabel}` };
        }).sort((a, b) => b.score - a.score || b.count - a.count)
      },
      {
        label: "공통 관련 과목",
        description: "선택한 모든 학과에 공통으로 포함된 관련 과목입니다.",
        iconName: "book-open",
        entries: related.filter((subject) => !reflectedKeys.has(subject.key) && !overlapKeys.has(subject.key))
          .map((subject) => ({ ...subject, detail: subject.departments.join(" · ") }))
      },
      {
        label: "나만의 특별함",
        description: "입력한 관심사와 세부 진로를 과목 DB의 키워드·설명과 연결했습니다.",
        iconName: "hand-star",
        entries: special.filter((subject) => !relatedKeys.has(subject.key) && !reflectedKeys.has(subject.key))
          .map((subject) => ({ ...subject, detail: `${[...subject.keywords].map((keyword) => `#${keyword}`).join(" ")} · ${subject.confidenceLabel}` }))
      }
    ];
  }

  function recommendProgressMarkup() {
    const labels = ["관심 분야 선택", "관심 학과 선택", "과목 확인", "나만의 특별함 더하기", "최종 결과 확인"];
    return `<ol class="recommend-progress" aria-label="과목 추천 진행 단계">${labels.map((label, index) => {
      const step = index + 1;
      const active = step === state.recommendStep;
      const completed = step < state.recommendStep || step < state.recommendMaxStep;
      return `<li class="${active ? "is-active" : ""} ${completed ? "is-complete" : ""}"><button type="button" data-recommend-go-step="${step}" ${step > state.recommendMaxStep ? "disabled" : ""} aria-current="${active ? "step" : "false"}"><span>${completed && !active ? icon("check") : String(step).padStart(2, "0")}</span><strong>${escapeHtml(label)}</strong></button></li>`;
    }).join("")}</ol>`;
  }

  function recommendStepHeading(step, title, description, meta = "") {
    return `<header class="recommend-step-heading"><div><p class="section-kicker">STEP ${String(step).padStart(2, "0")}</p><h2>${escapeHtml(title)}</h2><p>${escapeHtml(description)}</p></div>${meta ? `<span>${escapeHtml(meta)}</span>` : ""}</header>`;
  }

  function recommendActionsMarkup(options = {}) {
    return `<footer class="recommend-step-actions">
      ${options.back ? `<button class="recommend-secondary-action" type="button" data-recommend-prev>${icon("arrow")} 이전 단계</button>` : "<span></span>"}
      ${options.restart ? `<button class="recommend-secondary-action" type="button" data-recommend-restart>처음부터 다시 추천받기</button>` : ""}
      ${options.next ? `<button class="recommend-primary-action" type="button" data-recommend-next ${options.disabled ? "disabled" : ""}>${escapeHtml(options.label || "확인하고 다음")} ${icon("arrow")}</button>` : ""}
    </footer>`;
  }

  function recommendChoiceSummaryMarkup(keywordEmptyText = "다음 단계에서 입력") {
    const departments = selectedRecommendDepartments();
    const keywords = state.recommendKeywords;
    return `<aside class="recommend-choice-summary" aria-label="나의 선택 정보">
      <div class="recommend-choice-summary-title"><small>MY CHOICES</small><strong>나의 선택 정보</strong></div>
      <section><small>관심 분야</small><div><span>${escapeHtml(state.recommendField)} 분야</span></div></section>
      <section class="is-departments"><small>선택 학과</small><div>${departments.map((department) => `<span>${escapeHtml(department.name)}</span>`).join("")}</div></section>
      <section class="is-keywords"><small>입력 키워드</small><div>${keywords.length ? keywords.map((keyword) => `<span>#${escapeHtml(keyword)}</span>`).join("") : `<span class="is-placeholder">${escapeHtml(keywordEmptyText)}</span>`}</div></section>
    </aside>`;
  }

  function recommendStepOneMarkup(fields) {
    return `${recommendStepHeading(1, "관심 분야 선택", "가장 관심 있는 전공 분야 하나를 먼저 골라 주세요.", state.recommendField ? `${state.recommendField} 분야 선택` : "1개 선택")}
      <div class="recommend-field-choices" role="radiogroup" aria-label="관심 분야">
        ${fields.map((field) => {
          const selected = field.name === state.recommendField;
          const visual = fieldVisual(field.name);
          return `<button class="${selected ? "is-selected" : ""}" type="button" role="radio" aria-checked="${selected}" data-recommend-field="${escapeHtml(field.name)}" style="--field-accent:${visual.accent}; --field-soft:${visual.soft}"><span>${icon(visual.icon)}</span><span><small>${field.departmentCount} DEPARTMENTS</small><strong>${escapeHtml(field.name)}</strong><em>${escapeHtml(visual.description)}</em></span><i>${selected ? icon("check") : icon("arrow")}</i></button>`;
        }).join("")}
      </div>
      ${recommendActionsMarkup({ next: true, disabled: !state.recommendField, label: "분야 선택 확인" })}`;
  }

  function recommendDepartmentOptionsMarkup(departments, selectedDepartments = selectedRecommendDepartments()) {
    return departments.map((department) => {
      const selected = state.recommendDepartmentIds.includes(department.id);
      const limitReached = selectedDepartments.length >= 3 && !selected;
      return `<button class="${selected ? "is-selected" : ""}" type="button" data-recommend-department-choice="${escapeHtml(department.id)}" aria-pressed="${selected}" data-recommend-search-text="${escapeHtml(departmentSearchText(department))}" ${limitReached ? "disabled" : ""}><span>${selected ? icon("check") : icon("graduation")}</span><span><strong>${escapeHtml(department.name)}</strong><small>${limitReached ? "최대 3개 선택 완료" : `관련 ${department.relatedSubjects.length} · 반영 ${department.reflectedSubjects.length}`}</small></span></button>`;
    }).join("") || `<p class="recommend-no-match">검색 결과가 없습니다.</p>`;
  }

  function recommendStepTwoMarkup() {
    const departments = departmentsInField(state.recommendField);
    const selectedDepartments = selectedRecommendDepartments();
    const query = state.recommendDepartmentSearch.trim().toLocaleLowerCase("ko");
    const visible = departments.filter((department) => !query || departmentSearchText(department).includes(query));
    const field = fieldByName(state.recommendField);
    const visual = fieldVisual(state.recommendField);
    return `${recommendStepHeading(2, "관심 학과 선택", "관심 학과를 최대 3개까지 선택할 수 있습니다. 다음 단계에서 공통 과목과 학과별 과목을 확인합니다.", `${selectedDepartments.length}/3 선택`)}
      <div class="recommend-department-stage">
        <section class="recommend-department-picker">
          <label class="recommend-search">${icon("search")}<span class="sr-only">학과 검색</span><input type="search" data-recommend-department-search value="${escapeHtml(state.recommendDepartmentSearch)}" placeholder="${escapeHtml(state.recommendField)} 분야 학과 검색" autocomplete="off"></label>
          <div class="recommend-department-list-head"><strong>학과 목록</strong><span>목록 안에서 스크롤</span></div>
          <div class="recommend-department-options" role="group" aria-label="추천 학과 복수 선택">${recommendDepartmentOptionsMarkup(visible, selectedDepartments)}</div>
        </section>
        <aside class="recommend-major-selection ${selectedDepartments.length ? "has-selections" : "is-empty"}" style="--field-accent:${visual.accent}; --field-soft:${visual.soft}">
          <div class="recommend-major-selection-symbol">${icon(visual.icon)}</div>
          <div><small>SELECTED MAJORS</small><h3>${escapeHtml(field?.name || "")} 분야 관심 학과</h3><p>선택한 모든 학과를 기준으로 다음 단계에서 공통 관련 과목과 공통 반영 과목을 계산합니다.</p></div>
          <div class="recommend-major-selection-list">${selectedDepartments.length ? selectedDepartments.map((department, index) => `<button class="recommend-major-selection-item" type="button" data-recommend-department-choice="${escapeHtml(department.id)}" aria-pressed="true" aria-label="${escapeHtml(department.name)} 선택 해제"><b>${String(index + 1).padStart(2, "0")}</b><strong>${escapeHtml(department.name)}</strong><i aria-hidden="true">×</i></button>`).join("") : `<p>관심 학과를 하나 이상 선택해 주세요.</p>`}</div>
          ${selectedDepartments.length ? `<button class="recommend-selection-confirm" type="button" data-recommend-next>학과 선택 확인 바로가기 ${icon("arrow")}</button>` : ""}
          <em>${selectedDepartments.length}/3</em>
        </aside>
      </div>
      ${recommendActionsMarkup({ back: true, next: true, disabled: !selectedDepartments.length, label: "학과 선택 확인" })}`;
  }

  function recommendReviewCourseListMarkup(subjects, emptyText, options = {}) {
    if (!subjects.length) return `<p class="recommend-review-empty">${escapeHtml(emptyText)}</p>`;
    const reflectedNames = options.reflectedNames || new Set();
    return majorSubjectGroupsMarkup(subjects, (subject) => {
      const name = typeof subject === "string" ? subject : subject.name;
      const universities = typeof subject === "object" ? subject.universities : null;
      const universityCount = universities instanceof Set ? universities.size : (universities?.length || 0);
      if (options.kind === "reflected") {
        return `<span class="major-subject-chip is-reflected"><span>${escapeHtml(name)}</span>${universityCount ? `<small>${universityCount.toLocaleString("ko-KR")}개 대학</small>` : ""}</span>`;
      }
      return reflectedNames.has(normalizedCourseName(name))
        ? `<span class="major-subject-chip is-related-reflected"><span>${escapeHtml(name)}</span>${reflectionStarMarkup()}</span>`
        : `<span class="major-subject-chip is-related"><span>${escapeHtml(name)}</span></span>`;
    }, { className: "recommend-review-subject-groups" });
  }

  function recommendStepThreeMarkup() {
    const selectedDepartments = selectedRecommendDepartments();
    const relatedStats = recommendationSubjectStats(selectedDepartments);
    const reflectedStats = recommendationSubjectStats(selectedDepartments, "reflected");
    const commonRelated = selectedDepartments.length > 1
      ? relatedStats.filter((subject) => subject.count === selectedDepartments.length)
      : relatedStats;
    const commonReflected = selectedDepartments.length > 1
      ? reflectedStats.filter((subject) => subject.count === selectedDepartments.length)
      : reflectedStats;
    return `${recommendStepHeading(3, "과목 확인", "선택 학과의 공통 과목을 먼저 보고, 각 학과의 반영·관련 과목을 함께 확인하세요.", `${selectedDepartments.length}개 학과 기준`)}
      ${recommendChoiceSummaryMarkup()}
      <div class="recommend-course-review">
        <section class="recommend-common-review is-common-collection">
          <header class="recommend-common-collection-head"><div class="recommend-common-collection-title"><span class="recommend-common-collection-icon">${icon("layers")}</span><div><small>SHARED COURSE COLLECTION</small><h3>선택 학과 공통과목 모음</h3><p>선택한 모든 학과에 함께 포함되는 과목만 모았습니다.</p></div></div><em><strong>${commonRelated.length + commonReflected.length}</strong><span>공통</span></em></header>
          <aside class="recommend-common-scope"><strong>교집합 기준</strong><div>${selectedDepartments.map((department) => `<span>${escapeHtml(department.name)}</span>`).join("")}</div></aside>
          <div class="recommend-common-course-stack">
            <section class="is-common-reflected"><h4>${icon("solid-star")}<span>공통 반영 과목</span><em>${commonReflected.length}</em></h4>${recommendReviewCourseListMarkup(commonReflected, "모든 선택 학과에 공통인 반영 과목이 없습니다.", { kind: "reflected" })}</section>
            <section class="is-common-related"><h4>${icon("book-open")}<span>공통 관련 과목</span><em>${commonRelated.length}</em></h4>${recommendReviewCourseListMarkup(commonRelated, "모든 선택 학과에 공통인 관련 과목이 없습니다.", { reflectedNames: new Set(commonReflected.map((subject) => subject.key)) })}</section>
          </div>
        </section>
        <section class="recommend-department-review">
          <header><div><small>COURSES BY DEPARTMENT</small><h3>학과별 반영·관련 과목</h3></div><span>아래로 스크롤해 학과별로 하나씩 크게 확인하세요.</span></header>
          <div class="recommend-department-review-track">${selectedDepartments.map((department) => `<article class="recommend-department-review-card">
            <header><div><small>${escapeHtml(department.field)} FIELD</small><h4>${escapeHtml(department.name)}</h4></div><em>${department.relatedSubjects.length + department.reflectedSubjects.length}</em></header>
            <div class="recommend-department-course-stack">
              <section class="is-reflected"><h5>${icon("solid-star")} <span>반영 과목</span> <em>${department.reflectedSubjects.length}</em></h5>${recommendReviewCourseListMarkup(department.reflectedSubjects, "반영 과목 정보가 없습니다.", { kind: "reflected" })}</section>
              <section class="is-related"><h5>${icon("book-open")} <span>관련 과목</span> <em>${department.relatedSubjects.length}</em></h5>${recommendReviewCourseListMarkup(department.relatedSubjects, "관련 과목 정보가 없습니다.", { reflectedNames: new Set(department.reflectedSubjects.map((subject) => normalizedCourseName(subject.name))) })}</section>
            </div>
          </article>`).join("")}</div>
        </section>
      </div>
      ${recommendActionsMarkup({ back: true, next: true, label: "과목 확인 완료" })}`;
  }

  function recommendStepFourMarkup() {
    const matches = recommendKeywordResults();
    return `${recommendStepHeading(4, "나만의 특별함 더하기", "관심 활동이나 세부 진로를 키워드로 최대 3개까지 입력하세요.", `${state.recommendKeywords.length}/3`)}
      <div class="recommend-keyword-stage">
        <section class="recommend-keyword-entry">
          <form data-recommend-keyword-form>
            <label><span class="sr-only">관심 키워드</span><input type="text" name="keyword" maxlength="30" autocomplete="off" placeholder="예: 인공지능, 상담, 콘텐츠 제작" ${state.recommendKeywords.length >= 3 ? "disabled" : ""}></label>
            <button type="submit" ${state.recommendKeywords.length >= 3 ? "disabled" : ""}>키워드 추가</button>
          </form>
          <div class="recommend-keyword-tags">${state.recommendKeywords.length ? state.recommendKeywords.map((keyword, index) => `<button type="button" data-recommend-keyword-remove="${index}" aria-label="${escapeHtml(keyword)} 삭제"><span>${escapeHtml(keyword)}</span> ×</button>`).join("") : `<p>키워드를 하나씩 입력하고 ‘추가’를 눌러 주세요.</p>`}</div>
          <div class="recommend-keyword-tip"><span>${icon("lightbulb")}</span><p><strong>구체적으로 적을수록 좋아요.</strong><br>‘컴퓨터’보다 ‘인공지능 개발’, ‘미술’보다 ‘게임 캐릭터 디자인’처럼 입력해 보세요.</p></div>
        </section>
        <section class="recommend-special-preview">
          <header><div><small>LIVE COURSE MATCH</small><h3>키워드 연결 과목</h3></div><em>${matches.length}</em></header>
          <p class="recommend-confidence-guide">연관 수준은 키워드 DB·과목 설명·선택 학과가 서로 뒷받침하는 정도입니다.</p>
          <div>${matches.length ? matches.map((result) => {
            const category = valueAt(result.row, COLUMN_ALIASES.category);
            const keywordTags = [...result.keywords].map((keyword) => `#${keyword}`).join(" ");
            return `<article class="is-confidence-${result.confidence}"><span>${icon("sparkles")}</span><div><strong>${escapeHtml(result.name)}</strong><small>${escapeHtml([category, keywordTags].filter(Boolean).join(" · "))}</small><p class="recommend-match-reason">${escapeHtml(result.reasonText || "과목 데이터와 연결됨")}</p></div><em class="recommend-confidence">${escapeHtml(result.confidenceLabel)}</em></article>`;
          }).join("") : `<p class="recommend-special-empty">${state.recommendKeywords.length ? "신뢰할 만한 연결 근거가 있는 과목을 찾지 못했습니다. 조금 더 구체적인 키워드를 입력해 보세요." : "키워드를 입력하면 선택한 분야·학과를 함께 고려한 과목이 여기에 표시됩니다."}</p>`}</div>
        </section>
      </div>
      ${recommendActionsMarkup({ back: true, next: true, label: state.recommendKeywords.length ? "입력 완료 · 결과 보기" : "건너뛰고 결과 보기" })}`;
  }

  function recommendResultEntryMarkup(entry) {
    return `<button type="button" data-recommend-course="${escapeHtml(entry.name)}" aria-haspopup="dialog" aria-label="${escapeHtml(entry.name)} 과목 안내 열기"><strong>${escapeHtml(entry.name)}</strong><small>${escapeHtml(entry.detail || "과목 정보를 확인해 보세요.")}</small>${entry.count > 1 ? `<b>${entry.count}개 학과 공통</b>` : ""}</button>`;
  }

  function recommendResultGroupMarkup(group, index) {
    const subjectGroups = groupedRecommendationSubjects(group.entries);
    return `<article class="recommend-result-group result-priority-${index + 1}">
      <header><b class="recommend-result-order">${String(index + 1).padStart(2, "0")}</b><span>${icon(group.iconName)}</span><div><small>PRIORITY</small><h3>${escapeHtml(group.label)}</h3><p>${escapeHtml(group.description)}</p></div><em>${group.entries.length}</em></header>
      <div class="recommend-result-list">${subjectGroups.length ? subjectGroups.map((subjectGroup) => {
        const [accent, soft] = courseGroupPalette(subjectGroup.category);
        return `<section class="recommend-result-course-group" style="--course-group-accent:${accent}; --course-group-soft:${soft}">
          <header><span>${escapeHtml(subjectGroup.category)}</span><em>${subjectGroup.entries.length}</em></header>
          <div class="recommend-result-course-items">${subjectGroup.entries.map(recommendResultEntryMarkup).join("")}</div>
        </section>`;
      }).join("") : `<div class="recommend-result-empty">${icon("book-open")}<span>해당하는 과목이 없습니다.</span></div>`}</div>
    </article>`;
  }

  function recommendStepFiveMarkup() {
    const groups = recommendFinalGroups();
    const total = new Set(groups.flatMap((group) => group.entries.map((entry) => entry.key))).size;
    return `${recommendStepHeading(5, "최종 결과 확인", "선택한 분야·학과·키워드를 반영해 중요도 순서로 나눴습니다.", `추천 ${total}개`)}
      <div class="recommend-result-print-row">${printActionMarkup("recommendation")}</div>
      ${recommendChoiceSummaryMarkup("입력하지 않음")}
      <div class="recommend-final-groups">${groups.map(recommendResultGroupMarkup).join("")}</div>
      <aside class="recommend-final-warning" role="note"><span>${icon("warning")}</span><p><strong>과목 추천은 정답이 아닙니다.</strong> 꼭 담임 선생님과 검토하세요.</p></aside>
      ${recommendActionsMarkup({ back: true, restart: true })}`;
  }

  function recommendCurrentStepMarkup(fields) {
    if (state.recommendStep === 2) return recommendStepTwoMarkup();
    if (state.recommendStep === 3) return recommendStepThreeMarkup();
    if (state.recommendStep === 4) return recommendStepFourMarkup();
    if (state.recommendStep === 5) return recommendStepFiveMarkup();
    return recommendStepOneMarkup(fields);
  }

  function recommendFieldExpansionMarkup(field, departments) {
    const visual = fieldVisual(field.name);
    return `<div class="recommend-field-expansion" style="--field-accent:${visual.accent}; --field-soft:${visual.soft}">
      ${state.recommendSection ? `<button class="recommend-dialog-back recommend-section-back" type="button" data-return-recommend-menu>${icon("arrow")} ${escapeHtml(field.name)} 분야 메뉴</button>` : recommendSectionPickerMarkup(field, departments)}
      ${state.recommendSection === "common" ? `<section class="field-common-courses" style="--field-accent:${visual.accent}; --field-soft:${visual.soft}">
        <header><span>${icon(visual.icon)}</span><div><small>STEP 02 · FIELD COMMON COURSES</small><h2>${escapeHtml(field.name)} 분야 공통 과목</h2><p>${escapeHtml(state.departmentDataset.meta.commonSubjectRule || "분야 내 과반수 학과에서 공통으로 확인되는 관련 과목")}입니다.</p></div><em>${field.commonSubjects.length}</em></header>
        ${fieldCommonSubjectsMarkup(field.commonSubjects)}
      </section>` : ""}
      ${state.recommendSection === "departments" ? `<div class="results-head major-results-head"><div><small>STEP 03 · DEPARTMENT</small><h2>학과별 관련 과목</h2></div><span>학과를 클릭하여 관련 과목을 확인하세요.</span></div>
      <section class="major-grid recommend-major-grid" aria-live="polite">${recommendDepartmentGridMarkup(departments)}</section>` : ""}
    </div>`;
  }

  function openRecommendFieldDialog(fieldName) {
    const field = fieldByName(fieldName);
    if (!field) return;
    const departments = departmentsInField(field.name);
    const visual = fieldVisual(field.name);
    state.dialogReturnToRecommend = false;
    state.dialogDepartmentId = "";
    state.dialogSubjectKind = "";
    state.dialogSubjectName = "";
    state.dialogBookIndex = -1;
    detailDialog.classList.remove("is-course-dialog", "is-comparison-picker-dialog", "is-comparison-result-dialog", "is-department-common-dialog");
    detailDialog.classList.add("is-major-dialog", "is-recommend-field-dialog");
    detailContent.innerHTML = `
      <div class="major-dialog-head recommend-field-dialog-head" style="--field-accent:${visual.accent}; --field-soft:${visual.soft}">
        <span>${icon(visual.icon)}</span>
        <div><p class="dialog-kicker">STEP 01 · ${escapeHtml(field.name.toLocaleUpperCase("ko"))} FIELD</p><h2 id="record-dialog-title">${escapeHtml(field.name)} 분야 과목 추천</h2><p class="recommend-field-dialog-description">분야 공통 과목 혹은 학과별 관련 과목을 확인하세요.</p></div>
      </div>
      ${recommendFieldExpansionMarkup(field, departments)}
      ${dialogFooterMarkup()}`;
    if (!detailDialog.open) detailDialog.showModal();
  }

  function renderRecommend() {
    const fields = state.departmentDataset.fields;
    if (state.recommendField && !fields.some((field) => field.name === state.recommendField)) state.recommendField = "";
    state.recommendDepartmentIds = state.recommendDepartmentIds.filter((id) => {
      const department = departmentById(id);
      return department && department.field === state.recommendField;
    });
    state.recommendStep = Math.max(1, Math.min(5, Number(state.recommendStep) || 1));
    if (!state.recommendField && state.recommendStep > 1) state.recommendStep = 1;
    if (!state.recommendDepartmentIds.length && state.recommendStep > 2) state.recommendStep = 2;
    state.recommendMaxStep = Math.max(state.recommendStep, Math.min(5, Number(state.recommendMaxStep) || 1));
    const markup = `
      ${renderNotices()}
      <section class="recommend-wizard" data-recommend-step="${state.recommendStep}">
        <header class="recommend-wizard-head">
          <div><p class="page-eyebrow">FIND YOUR BEST PATH</p><h1>나만의 과목 추천</h1><p>다섯 단계를 차례로 확인하며 진로에 맞는 과목을 찾아보세요.</p></div>
          ${recommendProgressMarkup()}
        </header>
        <section class="recommend-step-panel" aria-live="polite">${recommendCurrentStepMarkup(fields)}</section>
      </section>`;
    root.innerHTML = markup;
    return markup;
  }

  function allSubjects() {
    const subjectColumn = findColumn(state.dataset.columns, COLUMN_ALIASES.subjects);
    const scienceColumn = findColumn(state.dataset.columns, COLUMN_ALIASES.science);
    const values = state.dataset.rows.flatMap((row) => [
      ...parseMultiValue(subjectColumn ? row[subjectColumn] : ""),
      ...parseMultiValue(scienceColumn ? row[scienceColumn] : "")
    ]);
    return [...new Set(values)].sort((a, b) => a.localeCompare(b, "ko"));
  }

  function simulationResults() {
    if (!state.simulationSubjects.length) return [];
    const selected = new Set(state.simulationSubjects);
    return state.dataset.rows.map((row, originalIndex) => {
      const required = parseMultiValue(valueAt(row, COLUMN_ALIASES.subjects));
      const recommendedScience = parseMultiValue(valueAt(row, COLUMN_ALIASES.science));
      const target = [...new Set([...required, ...recommendedScience])];
      const completed = target.filter((subject) => selected.has(subject));
      const missing = target.filter((subject) => !selected.has(subject));
      const score = target.length ? Math.round((completed.length / target.length) * 100) : 0;
      return { row, originalIndex, target, completed, missing, score };
    }).sort((a, b) => b.score - a.score || b.completed.length - a.completed.length).slice(0, 12);
  }

  function simulationSelectionMap() {
    return state.selectedSchool ? state.simulationSelections : {};
  }

  function resetSimulationAttempt() {
    state.simulationSubjects = [];
    state.simulationSelections = {};
    state.simulationResultOpen = false;
    state.simulationHistoryOpen = true;
    state.simulationHistoryCategory = "전체";
    state.simulationHistorySearch = "";
    state.simulationGradeStep = 1;
    state.simulationMaxGradeStep = 1;
    state.simulationResultUnlocked = false;
    state.simulationValidationPickerOpen = false;
    state.simulationValidationDepartmentId = "";
    state.simulationValidationSearch = "";
  }

  function completedCourseSubjects(grades = completedCurriculumGrades()) {
    const selections = simulationSelectionMap();
    const completed = [];
    grades.forEach((grade) => {
      grade.semesters.forEach((semesterData) => {
        completed.push(...semesterData.common);
        semesterData.options.forEach((option, index) => {
          const key = curriculumOptionKey(grade.grade, option, index);
          const allowed = new Set(option.courses);
          (Array.isArray(selections[key]) ? selections[key] : []).filter((course) => allowed.has(course)).forEach((course) => completed.push(course));
        });
        completed.push(...selectedSemesterStandalone(selections, grade.grade, semesterData));
      });
    });
    return uniqueCourseNames(completed);
  }

  function currentAcademicYear(date = new Date()) {
    return date.getMonth() < 2 ? date.getFullYear() - 1 : date.getFullYear();
  }

  function currentStudentGrade() {
    const admissionYear = Number(state.selectedAdmissionYear || state.curriculum?.admissionYear);
    return Number.isInteger(admissionYear) && admissionYear > 0
      ? Math.max(0, Math.min(3, currentAcademicYear() - admissionYear + 1))
      : 1;
  }

  function curriculumOptionKey(grade, option, index) {
    return `grade-${grade}:${option.id || option.label || index + 1}`;
  }

  function curriculumStandaloneKey(grade, semester) {
    return `grade-${grade}:semester-${semester}:open-electives`;
  }

  function semesterStandaloneCourses(semesterData) {
    const optionNames = new Set(semesterData.options.flatMap((option) => option.courses || []).map(normalizedCourseName));
    return semesterData.electives.filter((course) => !optionNames.has(normalizedCourseName(course)));
  }

  function selectedSemesterStandalone(selections, grade, semesterData) {
    const key = curriculumStandaloneKey(grade, semesterData.semester);
    const legacyKey = `grade-${grade}:open-electives`;
    const stored = Array.isArray(selections[key]) ? selections[key]
      : semesterData.semester === 1 && Array.isArray(selections[legacyKey]) ? selections[legacyKey] : [];
    const allowed = new Set(semesterStandaloneCourses(semesterData));
    return stored.filter((course) => allowed.has(course));
  }

  function selectedCurriculumSubjects() {
    const map = simulationSelectionMap();
    const selected = [];
    curriculumGrades().forEach((grade) => {
      grade.semesters.forEach((semesterData) => {
        semesterData.options.forEach((option, index) => {
          const key = curriculumOptionKey(grade.grade, option, index);
          const allowed = new Set(option.courses);
          (Array.isArray(map[key]) ? map[key] : []).filter((course) => allowed.has(course)).forEach((course) => selected.push(course));
        });
        selectedSemesterStandalone(map, grade.grade, semesterData).forEach((course) => selected.push(course));
      });
    });
    return [...new Set(selected)];
  }

  function curriculumSelectionProgress(grades = curriculumGrades()) {
    const selections = simulationSelectionMap();
    const gradeProgress = grades.map((grade) => {
      const semesterProgress = grade.semesters.map((semesterData) => {
        const options = semesterData.options.map((option, index) => {
          const key = curriculumOptionKey(grade.grade, option, index);
          const allowed = new Set(option.courses);
          const selected = (Array.isArray(selections[key]) ? selections[key] : []).filter((course) => allowed.has(course));
          const target = Math.min(Math.max(1, Number(option.choose) || 1), option.courses.length);
          return { key, selected, target, complete: selected.length === target };
        });
        const standaloneSelected = selectedSemesterStandalone(selections, grade.grade, semesterData);
        return {
          semester: semesterData.semester,
          options,
          optionCount: options.length,
          completedOptions: options.filter((option) => option.complete).length,
          requiredChoices: options.reduce((sum, option) => sum + option.target, 0),
          selectedChoices: options.reduce((sum, option) => sum + option.selected.length, 0),
          standaloneSelected,
          complete: options.every((option) => option.complete)
        };
      });
      return {
        grade: grade.grade,
        semesterProgress,
        options: semesterProgress.flatMap((semester) => semester.options),
        optionCount: semesterProgress.reduce((sum, semester) => sum + semester.optionCount, 0),
        completedOptions: semesterProgress.reduce((sum, semester) => sum + semester.completedOptions, 0),
        requiredChoices: semesterProgress.reduce((sum, semester) => sum + semester.requiredChoices, 0),
        selectedChoices: semesterProgress.reduce((sum, semester) => sum + semester.selectedChoices, 0),
        standaloneSelected: semesterProgress.flatMap((semester) => semester.standaloneSelected),
        complete: semesterProgress.every((semester) => semester.complete)
      };
    });
    const optionCount = gradeProgress.reduce((sum, grade) => sum + grade.optionCount, 0);
    const completedOptions = gradeProgress.reduce((sum, grade) => sum + grade.completedOptions, 0);
    const requiredChoices = gradeProgress.reduce((sum, grade) => sum + grade.requiredChoices, 0);
    const selectedChoices = gradeProgress.reduce((sum, grade) => sum + grade.selectedChoices, 0);
    const standaloneCount = gradeProgress.reduce((sum, grade) => sum + grade.standaloneSelected.length, 0);
    return {
      gradeProgress,
      optionCount,
      completedOptions,
      requiredChoices,
      selectedChoices,
      standaloneCount,
      selectedCount: selectedChoices + standaloneCount,
      complete: optionCount === 0 || completedOptions === optionCount
    };
  }

  function curriculumCourseEntry(name, source = "elective", semester = 1) {
    const reference = curriculumCourseReference(name);
    const row = reference?.row || null;
    const badge = row ? courseBadge(row) : null;
    const uploadedMetadata = state.curriculum?.courseMetadata?.[curriculumCourseAliasKey(name)] || {};
    const uploadedType = uploadedCourseType(uploadedMetadata.type);
    let type = "elective";
    if (source === "fixed" || source === "common" || source === "designated") type = "fixed";
    else if (source === "completed") type = "completed";
    else if (uploadedType === "공통") type = "fixed";
    else if (uploadedType === "일반") type = "general";
    else if (uploadedType === "진로") type = "career";
    else if (uploadedType === "융합") type = "convergence";
    else if (uploadedType === "전문") type = "professional";
    else if (badge?.label === "공통") type = "common";
    else if (badge?.label === "일반") type = "general";
    else if (badge?.label === "진로") type = "career";
    else if (badge?.label === "융합") type = "convergence";
    else if (badge?.label === "전문") type = "professional";
    return {
      name: compactText(name),
      key: normalizedCourseName(name),
      source,
      semester,
      type,
      category: normalizeCourseGroup(uploadedMetadata.category || (row ? reference.category || majorSubjectGroup(name).name || "교과군 미분류" : "기타")),
      row
    };
  }

  function curriculumCoursePlan() {
    const selections = simulationSelectionMap();
    const gradePlan = (grade, completed = false) => {
      const entries = new Map();
      const add = (name, source, semester) => {
        const entry = curriculumCourseEntry(name, source, semester);
        if (!entry.name) return;
        const planKey = `${semester}:${entry.key}`;
        const existing = entries.get(planKey);
        if (!existing || source === "fixed") entries.set(planKey, entry);
      };
      grade.semesters.forEach((semesterData) => {
        semesterData.common.forEach((course) => add(course, completed ? "completed" : "fixed", semesterData.semester));
        semesterData.options.forEach((option, index) => {
          const key = curriculumOptionKey(grade.grade, option, index);
          const allowed = new Set(option.courses);
          (Array.isArray(selections[key]) ? selections[key] : []).filter((course) => allowed.has(course)).forEach((course) => add(course, completed ? "completed" : "elective", semesterData.semester));
        });
        selectedSemesterStandalone(selections, grade.grade, semesterData).forEach((course) => add(course, completed ? "completed" : "elective", semesterData.semester));
      });
      return { grade: grade.grade, completed, entries: [...entries.values()] };
    };
    return [
      ...completedCurriculumGrades().map((grade) => gradePlan(grade, true)),
      ...curriculumGrades().map((grade) => gradePlan(grade, false))
    ];
  }

  const CURRICULUM_RESULT_TYPES = Object.freeze([
    { key: "completed", label: "수강 완료 과목", className: "is-completed" },
    { key: "fixed", label: "공통·학교 지정", className: "is-common" },
    { key: "general", label: "일반 선택", className: "is-general" },
    { key: "career", label: "진로 선택", className: "is-career" },
    { key: "convergence", label: "융합 선택", className: "is-convergence" },
    { key: "professional", label: "전문 선택", className: "is-professional" },
    { key: "elective", label: "기타 선택", className: "is-elective" }
  ]);

  function simulationValidationCourseKeys(value) {
    const name = compactText(value);
    const keys = new Set([curriculumCourseAliasKey(name)]);
    recommendationCourseReferences(name).forEach((reference) => keys.add(curriculumCourseAliasKey(reference.name)));
    keys.delete("");
    return [...keys];
  }

  function simulationValidationSubjectName(subject) {
    return typeof subject === "string" ? subject : subject?.name;
  }

  function simulationDepartmentCourseSets() {
    const department = departmentById(state.simulationValidationDepartmentId);
    if (!department) return null;
    return {
      department,
      related: new Set((department.relatedSubjects || []).flatMap((subject) => simulationValidationCourseKeys(simulationValidationSubjectName(subject)))),
      reflected: new Set((department.reflectedSubjects || []).flatMap((subject) => simulationValidationCourseKeys(simulationValidationSubjectName(subject))))
    };
  }

  function simulationCourseGroupMarkup(entries, options = {}) {
    const validation = options.includeValidation === false ? null : simulationDepartmentCourseSets();
    return groupedRecommendationSubjects(entries).map((group) => `<section class="simulation-final-course-group"><header><span>${escapeHtml(group.category)}</span><em>${group.entries.length}</em></header><ul>${group.entries.map((entry) => {
      const key = curriculumCourseAliasKey(entry.name);
      const isRelated = Boolean(validation?.related.has(key));
      const isReflected = Boolean(validation?.reflected.has(key));
      const validationClasses = [isRelated ? "is-department-related" : "", isReflected ? "is-department-reflected" : ""].filter(Boolean).join(" ");
      const validationLabel = [isRelated ? "관련 과목" : "", isReflected ? "반영 과목" : ""].filter(Boolean).join(" · ");
      return `<li class="${validationClasses}"${validationLabel ? ` title="${escapeHtml(validation.department.name)} ${validationLabel}"` : ""}><small>${entry.source === "completed" ? "이수" : `${entry.semester}학기`}</small>${entry.row ? `<button type="button" data-simulation-course="${escapeHtml(entry.name)}" aria-haspopup="dialog" aria-label="${escapeHtml(entry.name)} 과목 안내 열기">${escapeHtml(entry.name)}</button>` : `<span>${escapeHtml(entry.name)}</span><em>기타</em>`}</li>`;
    }).join("")}</ul></section>`).join("");
  }

  function simulationFinalGradeMarkup(gradePlan, options = {}) {
    const typeSections = CURRICULUM_RESULT_TYPES.map((type) => {
      const entries = gradePlan.entries.filter((entry) => entry.type === type.key);
      if (!entries.length) return "";
      return `<section class="simulation-final-type ${type.className}"><header><strong>${escapeHtml(type.label)}</strong><span>${entries.length}과목</span></header><div>${simulationCourseGroupMarkup(entries, options)}</div></section>`;
    }).join("");
    return `<article class="simulation-final-grade ${gradePlan.completed ? "is-completed" : ""}"><header><span>${gradePlan.grade}</span><div><small>${gradePlan.completed ? "COMPLETED COURSES" : `GRADE ${String(gradePlan.grade).padStart(2, "0")}`}</small><h2>${gradePlan.completed ? "수강 완료 과목" : `${gradePlan.grade}학년 수강 과목`}</h2></div><em>${gradePlan.entries.length}과목</em></header><div class="simulation-final-type-list">${typeSections || '<p class="simulation-final-empty">등록된 과목이 없습니다.</p>'}</div></article>`;
  }

  function simulationFinalContentMarkup(options = {}) {
    const plan = curriculumCoursePlan();
    const progress = curriculumSelectionProgress();
    const fixedCount = plan.reduce((sum, grade) => sum + grade.entries.filter((entry) => entry.type === "fixed").length, 0);
    const total = plan.reduce((sum, grade) => sum + grade.entries.length, 0);
    return `<section class="simulation-final-document">
      <header class="simulation-final-summary"><div><p>MY COURSE PLAN</p><h1>${escapeHtml(state.selectedSchool?.name || "선택 학교")} 수강 과목표</h1><span>${escapeHtml(state.selectedAdmissionYear || state.curriculum?.admissionYear || "-")}학년도 입학생 기준</span></div><dl><div><dt>전체 수강</dt><dd>${total}</dd></div><div><dt>공통·학교 지정</dt><dd>${fixedCount}</dd></div><div><dt>선택 완료</dt><dd>${progress.selectedCount}</dd></div></dl></header>
      <div class="simulation-final-grade-grid">${plan.map((gradePlan) => simulationFinalGradeMarkup(gradePlan, options)).join("")}</div>
      <footer><span>${icon("check")} 학생이 고른 수강 완료 과목과 학교 편제표의 미래 수강 과목을 합산했습니다.</span><small>선택 과목 안내 플랫폼</small></footer>
    </section>`;
  }

  function simulationValidationPickerResults(search = state.simulationValidationSearch) {
    const query = compactText(search).toLocaleLowerCase("ko");
    if (!query) return { count: 0, markup: "", hasSearch: false };
    let count = 0;
    const groups = state.departmentDataset.fields.map((field) => {
      const departments = departmentsInField(field.name)
        .filter((department) => !query || `${department.field} ${department.name}`.toLocaleLowerCase("ko").includes(query))
        .slice()
        .sort((a, b) => a.name.localeCompare(b.name, "ko"));
      if (!departments.length) return "";
      count += departments.length;
      const visual = fieldVisual(field.name);
      return `<section class="simulation-validation-department-group" style="--field-accent:${visual.accent}; --field-soft:${visual.soft}">
        <header><span>${icon(visual.icon)}</span><strong>${escapeHtml(field.name)} 분야</strong><em>${departments.length}</em></header>
        <div>${departments.map((department) => `<button type="button" data-simulation-validation-department="${escapeHtml(department.id)}"><span><strong>${escapeHtml(department.name)}</strong><small>관련 ${(department.relatedSubjects || []).length} · 반영 ${(department.reflectedSubjects || []).length}</small></span>${icon("arrow")}</button>`).join("")}</div>
      </section>`;
    }).join("");
    return {
      count,
      hasSearch: true,
      markup: groups || '<p class="simulation-validation-picker-empty">검색 결과와 일치하는 학과가 없습니다.</p>'
    };
  }

  function simulationValidationPickerMarkup() {
    if (!state.simulationValidationPickerOpen || state.simulationValidationDepartmentId) return "";
    const results = simulationValidationPickerResults();
    return `<section class="simulation-validation-picker" id="simulation-validation-picker" tabindex="-1" aria-labelledby="simulation-validation-picker-title">
      <div class="simulation-validation-picker-controls">
        <header class="simulation-validation-picker-head"><span>${icon("search")}</span><div><small>DEPARTMENT CHECK</small><h2 id="simulation-validation-picker-title">검증할 학과를 선택하세요</h2><p>분야별 학과 목록에서 선택하면 현재 수강표와 관련·반영 과목을 비교합니다.</p></div></header>
        <label class="simulation-validation-search"><span class="sr-only">학과 검색</span>${icon("search")}<input type="search" value="${escapeHtml(state.simulationValidationSearch)}" placeholder="학과명 또는 분야 검색" autocomplete="off" data-simulation-validation-search></label>
      </div>
      <div class="simulation-validation-picker-results" data-simulation-validation-results-panel aria-live="polite"${results.hasSearch ? "" : " hidden"}>
        <p class="simulation-validation-picker-count" data-simulation-validation-picker-count>검색 결과 ${results.count.toLocaleString("ko-KR")}개 학과</p>
        <div class="simulation-validation-department-groups" data-simulation-validation-department-list>${results.markup}</div>
      </div>
    </section>`;
  }

  function simulationValidationSubjectListMarkup(subjects, selectedKeys, kind, reflectedKeys = new Set()) {
    const normalized = (subjects || []).map((subject) => typeof subject === "string" ? { name: subject, universities: [] } : subject)
      .filter((subject) => compactText(subject.name));
    if (!normalized.length) return '<p class="simulation-validation-empty">등록된 과목이 없습니다.</p>';
    const groups = groupedRecommendationSubjects(sortMajorSubjects(normalized));
    return `<div class="simulation-validation-subject-groups">${groups.map((group) => {
      const [accent, soft] = courseGroupPalette(group.category);
      return `<section class="simulation-validation-course-group" style="--course-group-accent:${accent}; --course-group-soft:${soft}">
        <header><span>${icon(courseGroupIcon(group.category))}</span><strong>${escapeHtml(group.category)}</strong><em>${group.entries.length}</em></header>
        <ul>${group.entries.map((subject) => {
          const courseKeys = simulationValidationCourseKeys(subject.name);
          const selected = courseKeys.some((key) => selectedKeys.has(key));
          const reflected = kind === "reflected" || courseKeys.some((key) => reflectedKeys.has(key));
          const universityCount = kind === "reflected" && Array.isArray(subject.universities) ? subject.universities.length : 0;
          return `<li class="${selected ? "is-selected" : "is-missing"} ${reflected ? "is-reflected" : ""}"><button class="simulation-validation-course-open" type="button" data-simulation-course="${escapeHtml(subject.name)}" aria-haspopup="dialog" aria-label="${escapeHtml(subject.name)} 과목 안내 열기"><span class="simulation-validation-course-copy"><span class="simulation-validation-course-name"><strong>${escapeHtml(subject.name)}</strong>${reflected ? reflectionStarMarkup() : ""}</span></span><span class="simulation-validation-course-badges">${universityCount ? `<small class="simulation-validation-university-badge">${universityCount.toLocaleString("ko-KR")}개 대학</small>` : ""}<em>${selected ? `${icon("check")} 선택함` : "미선택"}</em></span></button></li>`;
        }).join("")}</ul>
      </section>`;
    }).join("")}</div>`;
  }

  function simulationDepartmentValidationMarkup(options = {}) {
    const validation = simulationDepartmentCourseSets();
    if (!validation) return "";
    const printCopy = Boolean(options.print);
    const resultId = printCopy ? "simulation-validation-print-results" : "simulation-validation-results";
    const titleId = printCopy ? "simulation-validation-print-title" : "simulation-validation-title";
    const selectedKeys = new Set(curriculumCoursePlan().flatMap((grade) => grade.entries).map((entry) => curriculumCourseAliasKey(entry.name)).filter(Boolean));
    const relatedSubjects = validation.department.relatedSubjects || [];
    const reflectedSubjects = validation.department.reflectedSubjects || [];
    const isSelected = (subject) => simulationValidationCourseKeys(simulationValidationSubjectName(subject)).some((key) => selectedKeys.has(key));
    const relatedSelected = relatedSubjects.filter(isSelected).length;
    const reflectedSelected = reflectedSubjects.filter(isSelected).length;
    return `<section class="simulation-department-validation${printCopy ? " is-print-copy" : ""}" id="${resultId}"${printCopy ? "" : " data-simulation-validation-results tabindex=\"-1\""} aria-labelledby="${titleId}">
      <header><div><small>${escapeHtml(validation.department.field)} FIELD · DEPARTMENT CHECK</small><h2 id="${titleId}">${escapeHtml(validation.department.name)} 학과 검증</h2><p>${printCopy ? "수강 과목표를 기준으로 관련·반영 과목의 선택 여부를 확인합니다." : "위 수강표와 아래 전체 목록에서 선택 여부를 함께 확인할 수 있습니다."}</p></div></header>
      <div class="simulation-validation-summary"><div class="is-related"><span>관련 과목 선택</span><strong>${relatedSelected}<small> / ${relatedSubjects.length}</small></strong></div><div class="is-reflected"><span>반영 과목 선택</span><strong>${reflectedSelected}<small> / ${reflectedSubjects.length}</small></strong></div></div>
      <div class="simulation-validation-lists">
        <section class="is-related"><header><div class="simulation-validation-section-heading"><span>${icon("book")}</span><div><small>RELATED COURSES</small><h3>관련 과목</h3></div></div><em>${relatedSubjects.length}</em></header>${reflectedSubjects.length ? reflectionMeaningNoteMarkup() : ""}${simulationValidationSubjectListMarkup(relatedSubjects, selectedKeys, "related", validation.reflected)}</section>
        <section class="is-reflected"><header><div class="simulation-validation-section-heading"><span class="reflection-section-icon">${icon("solid-star")}</span><div><small>ADMISSION REFLECTION</small><h3>반영 과목 <b>중요</b></h3></div></div><em>${reflectedSubjects.length}</em></header>${simulationValidationSubjectListMarkup(reflectedSubjects, selectedKeys, "reflected", validation.reflected)}</section>
      </div>
      <p class="simulation-validation-note">${printCopy ? "학과별 관련·반영 과목 정보와 현재 선택 여부를 함께 표시한 결과입니다." : "학과 검증 결과는 수강 과목표 다음 장에 별도로 인쇄·저장됩니다."}</p>
    </section>`;
  }

  function syncSimulationSubjects() {
    state.simulationSubjects = uniqueCourseNames([...completedCourseSubjects(), ...selectedCurriculumSubjects()]);
  }

  function applySimulationSelectionChange() {
    syncSimulationSubjects();
  }

  function curriculumCourseDisplayMarkup(course) {
    const name = canonicalCourseTypography(course);
    const isUnlisted = !curriculumCourseReference(name);
    return `<b>${escapeHtml(name)}</b>${isUnlisted ? '<small class="curriculum-unlisted-badge">기타</small>' : ""}`;
  }

  function curriculumCourseGuideButtonMarkup(course, className = "") {
    const name = canonicalCourseTypography(course);
    return `<button class="curriculum-course-guide ${className}" type="button" data-simulation-course="${escapeHtml(name)}" aria-haspopup="dialog" aria-label="${escapeHtml(name)} 과목 안내 열기" title="${escapeHtml(name)} 과목 안내 보기">${icon("search")}</button>`;
  }

  function semesterCurriculumMarkup(gradeData, semesterData, semesterProgress, locked = false) {
    const selections = simulationSelectionMap();
    const standalone = semesterStandaloneCourses(semesterData);
    const commonMarkup = semesterData.common.length
      ? semesterData.common.map((course) => `<span class="common-course-chip is-fixed-selected"><span class="fixed-course-check" aria-hidden="true">✓</span><span class="common-course-name">${curriculumCourseDisplayMarkup(course)}<span class="sr-only"> 자동 선택 완료</span></span>${curriculumCourseGuideButtonMarkup(course, "is-common")}</span>`).join("")
      : '<span class="curriculum-empty-copy">입력된 공통·학교 지정과목이 없습니다.</span>';
    const standaloneKey = curriculumStandaloneKey(gradeData.grade, semesterData.semester);
    const standaloneSelected = selectedSemesterStandalone(selections, gradeData.grade, semesterData);
    const standaloneMarkup = standalone.length
      ? `<section class="curriculum-option-card is-open"><header><div><small>개설 선택과목</small><h3>자유 선택</h3></div><span><strong>${standaloneSelected.length}</strong>개 선택</span></header><div class="curriculum-course-options">${standalone.map((course) => {
        const isSelected = standaloneSelected.includes(course);
        return `<span class="curriculum-course-choice ${isSelected ? "is-selected" : ""}"><button type="button" class="curriculum-course-select ${isSelected ? "is-selected" : ""}" data-curriculum-choice data-selection-key="${escapeHtml(standaloneKey)}" data-course-name="${escapeHtml(course)}" data-choose="0" aria-pressed="${isSelected}" ${locked ? "disabled" : ""}><span>${isSelected ? "✓" : "+"}</span>${curriculumCourseDisplayMarkup(course)}</button>${curriculumCourseGuideButtonMarkup(course)}</span>`;
      }).join("")}</div></section>`
      : "";
    const optionsMarkup = semesterData.options.length
      ? semesterData.options.map((option, index) => {
        const key = curriculumOptionKey(gradeData.grade, option, index);
        const selected = Array.isArray(selections[key]) ? selections[key].filter((course) => option.courses.includes(course)) : [];
        const choose = Math.max(1, Number(option.choose) || 1);
        const complete = selected.length === Math.min(choose, option.courses.length);
        return `<section class="curriculum-option-card ${complete ? "is-complete" : ""}">
          <header><div><small>${escapeHtml(option.label || `옵션 ${index + 1}`)}</small><h3>${option.courses.length.toLocaleString("ko-KR")}개 교과 중 택 ${choose}</h3></div><span><strong>${selected.length}</strong> / ${choose} 선택</span></header>
          <div class="curriculum-course-options">${option.courses.map((course) => {
            const isSelected = selected.includes(course);
            const atLimit = !isSelected && selected.length >= choose;
            return `<span class="curriculum-course-choice ${isSelected ? "is-selected" : ""} ${atLimit ? "is-limit" : ""}"><button type="button" class="curriculum-course-select ${isSelected ? "is-selected" : ""} ${atLimit ? "is-limit" : ""}" data-curriculum-choice data-selection-key="${escapeHtml(key)}" data-course-name="${escapeHtml(course)}" data-choose="${choose}" aria-pressed="${isSelected}" aria-disabled="${atLimit || locked}" ${locked ? "disabled" : ""}><span>${isSelected ? "✓" : "+"}</span>${curriculumCourseDisplayMarkup(course)}</button>${curriculumCourseGuideButtonMarkup(course)}</span>`;
          }).join("")}</div>
        </section>`;
      }).join("")
      : "";
    const electiveCourseCount = standalone.length + semesterData.options.reduce((sum, option) => sum + option.courses.length, 0);

    const optionArea = optionsMarkup || standaloneMarkup
      ? `<div class="curriculum-options-grid">${optionsMarkup}${standaloneMarkup}</div>`
      : '<div class="curriculum-empty-option semester-empty-option"><p>이 학기는 선택 옵션이 없습니다. 공통 과목을 확인한 뒤 다음 단계로 이동하세요.</p></div>';

    return `<section class="semester-curriculum-section ${locked ? "is-locked" : ""}" data-semester="${semesterData.semester}">
      <header class="semester-curriculum-head"><div><span>${semesterData.semester}</span><div><small>SEMESTER ${String(semesterData.semester).padStart(2, "0")}</small><h3>${semesterData.semester}학기</h3></div></div><em class="${semesterProgress.complete ? "is-complete" : ""}">${semesterProgress.optionCount ? `택 ${semesterProgress.selectedChoices}/${semesterProgress.requiredChoices} · 옵션 ${semesterProgress.completedOptions}/${semesterProgress.optionCount}` : "선택 옵션 없음"}</em></header>
      <section class="common-course-block semester-subject-block"><header class="semester-subject-heading"><div><small>COMMON · SCHOOL DESIGNATED</small><h3>공통·학교 지정과목</h3></div><em>${semesterData.common.length}과목 자동 포함</em></header><div class="common-course-list">${commonMarkup}</div></section>
      <section class="semester-elective-block semester-subject-block"><header class="semester-subject-heading"><div><small>STUDENT ELECTIVES</small><h3>선택 과목</h3></div><em>${electiveCourseCount}과목</em></header>${optionArea}</section>
      ${locked ? '<button class="semester-lock-hit-area" type="button" data-semester-lock-info aria-label="2학기 선택 안내"></button>' : ""}
    </section>`;
  }

  function gradeCurriculumMarkup(gradeData) {
    const progress = curriculumSelectionProgress([gradeData]).gradeProgress[0];
    const firstSemesterComplete = progress.semesterProgress[0]?.complete !== false;
    return `<article class="grade-curriculum-card">
      <header class="grade-curriculum-head"><span>${gradeData.grade}</span><div><p>GRADE ${String(gradeData.grade).padStart(2, "0")}</p><h2>${gradeData.grade}학년 편제</h2></div><em class="grade-selection-progress ${progress.optionCount === progress.completedOptions ? "is-complete" : ""}">${progress.optionCount ? `택 ${progress.selectedChoices}/${progress.requiredChoices} · 옵션 ${progress.completedOptions}/${progress.optionCount}` : "선택 옵션 없음"}</em></header>
      <div class="semester-curriculum-list">${gradeData.semesters.map((semesterData, index) => semesterCurriculumMarkup(gradeData, semesterData, progress.semesterProgress[index], index > 0 && !firstSemesterComplete)).join("")}</div>
    </article>`;
  }

  function simulationSchoolOptionsMarkup(schools) {
    return schools.length
      ? schools.map((school, index) => {
        const selected = state.selectedSchool?.id === school.id && Boolean(state.selectedAdmissionYear);
        const years = schoolAdmissionYears(school);
        return `<button type="button" class="${selected ? "is-selected" : ""}" data-simulation-school-id="${escapeHtml(school.id)}"><span>${String(index + 1).padStart(2, "0")}</span><div><small>${escapeHtml(school.region || "지역 정보 없음")} · ${years.length}개 입학년도</small><strong>${escapeHtml(school.name)}</strong></div>${icon("arrow")}</button>`;
      }).join("")
      : `<p class="simulation-school-menu-empty">${state.schools.length ? "검색 결과가 없습니다." : "아직 연동된 학교가 없습니다."}</p>`;
  }

  function refreshSimulationSchoolResultsInPlace() {
    const hasSearch = Boolean(normalizedKey(state.simulationSchoolSearch));
    const schools = filteredSchools(state.simulationSchoolSearch);
    const options = root.querySelector(".simulation-school-options");
    const count = root.querySelector("[data-simulation-school-count]");
    const clear = root.querySelector("[data-clear-simulation-school-search]");
    if (options) {
      options.hidden = false;
      options.innerHTML = hasSearch ? simulationSchoolOptionsMarkup(schools) : "";
    }
    if (count) {
      count.hidden = !hasSearch;
      count.textContent = hasSearch ? `${schools.length.toLocaleString("ko-KR")}/${state.schools.length.toLocaleString("ko-KR")}곳` : "";
    }
    if (clear) clear.hidden = !state.simulationSchoolSearch;
  }

  function simulationSchoolPickerMarkup() {
    const hasSearch = Boolean(normalizedKey(state.simulationSchoolSearch));
    const schools = filteredSchools(state.simulationSchoolSearch);
    const schoolOptions = hasSearch ? simulationSchoolOptionsMarkup(schools) : "";
    return `<div class="simulation-school-picker">
      <button class="primary-action" type="button" data-open-school-picker aria-expanded="false" aria-controls="simulation-school-menu">${state.selectedSchool && state.selectedAdmissionYear ? "연동 학교 변경" : "학교 선택 열기"}</button>
      <section class="simulation-school-menu" id="simulation-school-menu" data-simulation-school-menu hidden>
        <header><strong>학교 검색</strong><span data-simulation-school-count${hasSearch ? "" : " hidden"}>${hasSearch ? `${schools.length.toLocaleString("ko-KR")}/${state.schools.length.toLocaleString("ko-KR")}개 학교` : ""}</span></header>
        <label class="simulation-school-search">${icon("search")}<input type="search" value="${escapeHtml(state.simulationSchoolSearch)}" placeholder="지역명 또는 학교명 검색" autocomplete="off" data-simulation-school-search><button type="button" data-clear-simulation-school-search aria-label="학교 검색어 지우기" ${state.simulationSchoolSearch ? "" : "hidden"}>×</button></label>
        <div class="simulation-school-options">${schoolOptions}</div>
      </section>
    </div>`;
  }

  function simulationHistorySelectionMarkup(historyGrades, historyProgress, nextGrade) {
    const fixedCount = historyGrades.reduce((sum, grade) => sum + grade.semesters.reduce((semesterSum, semester) => semesterSum + semester.common.length, 0), 0);
    return `<section class="simulation-history-stage">
      <header><div><h2>수강 완료 과목</h2><span>실제로 수강한 과목이 맞는지 확인하세요.</span></div><strong>${fixedCount}과목 자동 · ${historyProgress.selectedCount}과목 선택</strong></header>
      <div class="grade-curriculum-list simulation-history-curriculum-list">${historyGrades.map(gradeCurriculumMarkup).join("")}</div>
      <footer><p>공통·학교 지정과목은 변경할 필요가 없으며, 선택 옵션만 본인의 이수 내역에 맞게 선택하면 됩니다.</p><button class="simulation-final-open" type="button" data-confirm-simulation-history ${historyProgress.complete ? "" : "disabled"}>다음 · ${nextGrade}학년 선택 ${icon("arrow")}</button></footer>
    </section>`;
  }

  function simulationGradeProgressMarkup(progress, historyProgress, completedCount) {
    const hasHistory = historyProgress.gradeProgress.length > 0;
    const allSelectionsComplete = historyProgress.complete && progress.complete;
    const historyItem = hasHistory ? `<li class="is-history ${state.simulationHistoryOpen ? "is-active" : "is-complete"}"><button type="button" data-open-simulation-history aria-current="${state.simulationHistoryOpen ? "step" : "false"}"><span>${state.simulationHistoryOpen ? "01" : icon("check")}</span><strong>수강 완료 과목</strong><small>${completedCount}과목</small></button></li>` : "";
    const gradeItems = progress.gradeProgress.map((gradeProgress) => {
      const accessible = allSelectionsComplete || gradeProgress.grade <= state.simulationMaxGradeStep || state.simulationResultUnlocked;
      const active = !state.simulationHistoryOpen && !state.simulationResultOpen && state.simulationGradeStep === gradeProgress.grade;
      const confirmed = allSelectionsComplete || gradeProgress.grade < state.simulationMaxGradeStep || state.simulationResultUnlocked;
      const completed = gradeProgress.complete && confirmed;
      return `<li class="${active ? "is-active" : ""} ${completed ? "is-complete" : ""}"><button type="button" data-simulation-grade="${gradeProgress.grade}" ${accessible ? "" : "disabled"} aria-current="${active ? "step" : "false"}"><span>${completed ? icon("check") : String(gradeProgress.grade).padStart(2, "0")}</span><strong>${gradeProgress.grade}학년</strong><small>${gradeProgress.optionCount ? `옵션 ${gradeProgress.completedOptions}/${gradeProgress.optionCount}` : "확인만"}</small></button></li>`;
    }).join("");
    const resultActive = state.simulationResultOpen;
    const resultAvailable = allSelectionsComplete;
    const resultCompleted = progress.complete && state.simulationResultUnlocked;
    const resultStep = progress.gradeProgress.length + (hasHistory ? 2 : 1);
    return `<ol class="simulation-grade-progress" data-simulation-stage-start tabindex="-1" aria-label="학년별 과목 선택 진행 단계">${historyItem}${gradeItems}<li class="is-result ${resultActive ? "is-active" : ""} ${resultCompleted ? "is-complete" : ""}"><button type="button" data-show-simulation-result ${resultAvailable ? "" : "disabled"} aria-current="${resultActive ? "step" : "false"}"><span>${resultCompleted ? icon("check") : String(resultStep).padStart(2, "0")}</span><strong>최종 결과</strong><small>${resultAvailable ? "확인 가능" : "선택 중"}</small></button></li></ol>`;
  }

  function focusSimulationStageStart() {
    requestAnimationFrame(() => {
      const stageStart = root.querySelector("[data-simulation-stage-start]");
      if (!stageStart) return;
      stageStart.focus({ preventScroll: true });
      const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      stageStart.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
    });
  }

  function renderSimulation() {
    if (!state.selectedSchool || !state.curriculum || !SUPPORTED_ADMISSION_YEARS.includes(Number(state.selectedAdmissionYear || state.curriculum?.admissionYear))) {
      state.simulationResultOpen = false;
      state.simulationHistoryOpen = true;
      root.innerHTML = `
        ${renderNotices()}
        ${pageHead("모의 수강신청", "학교와 입학년도를 선택한 뒤 학년별 수강 과목을 확인하고 선택합니다.", 0, "연동 옵션")}
        <div class="empty-state school-required-state"><span class="empty-icon">${icon("school")}</span><h2>${state.selectedSchool ? schoolAdmissionYears(state.selectedSchool).length ? "입학년도를 선택해 주세요." : "이 학교에 공개된 편제표가 없습니다." : "먼저 학교를 선택해 주세요."}</h2><p>${state.selectedSchool ? schoolAdmissionYears(state.selectedSchool).length ? "학교에 등록된 입학년도 중 하나를 선택하면 해당 학생의 편제표가 연동됩니다." : "학교 담당자가 데이터 연동 탭에서 편제표를 업로드하면 모의 수강신청이 활성화됩니다." : "아래의 버튼을 누르면 연동된 학교 목록을 확인할 수 있습니다."}</p>${simulationSchoolPickerMarkup()}</div>`;
      return;
    }

    const grades = curriculumGrades();
    if (!grades.length) {
      root.innerHTML = `${renderNotices()}${pageHead("모의 수강신청", "이 입학년도에 앞으로 선택할 학년 편제가 없습니다.", 0, "연동 과목")}<div class="empty-state"><span class="empty-icon">${icon("warning")}</span><h2>미래 학년 편제를 확인해 주세요.</h2><p>앞으로 수강할 학년의 편제표가 등록되었는지 확인해 주세요.</p></div>`;
      return;
    }
    const progress = curriculumSelectionProgress(grades);
    const historyGrades = completedCurriculumGrades();
    const hasHistory = historyGrades.length > 0;
    const historyProgress = curriculumSelectionProgress(historyGrades);
    const commonCount = grades.reduce((sum, grade) => sum + grade.semesters.reduce((semesterSum, semester) => semesterSum + semester.common.length, 0), 0);
    const completedCount = completedCourseSubjects(historyGrades).length;
    const firstGrade = grades[0].grade;
    const lastGrade = grades.at(-1).grade;

    if (!hasHistory) state.simulationHistoryOpen = false;

    if (state.simulationHistoryOpen) {
      state.simulationResultOpen = false;
      root.innerHTML = `
        ${renderNotices()}
        ${pageHead("모의 수강신청", `${state.selectedSchool.name} ${state.curriculum.admissionYear || ""}년 입학생 · 먼저 실제로 수강한 과목을 확인합니다.`, completedCount, "수강 완료 과목")}
        ${simulationGradeProgressMarkup(progress, historyProgress, completedCount)}
        ${simulationHistorySelectionMarkup(historyGrades, historyProgress, firstGrade)}`;
      return;
    }

    state.simulationMaxGradeStep = Math.max(firstGrade, Math.min(lastGrade, Number(state.simulationMaxGradeStep) || firstGrade));
    const allowedGrades = grades.filter((grade) => grade.grade <= state.simulationMaxGradeStep);
    if (!allowedGrades.some((grade) => grade.grade === Number(state.simulationGradeStep))) state.simulationGradeStep = allowedGrades.at(-1)?.grade || firstGrade;

    if (state.simulationResultOpen) {
      if (state.simulationValidationDepartmentId && !departmentById(state.simulationValidationDepartmentId)) {
        state.simulationValidationDepartmentId = "";
        state.simulationValidationPickerOpen = false;
      }
      const validationActive = Boolean(state.simulationValidationDepartmentId);
      const summary = hasHistory ? "수강 완료 과목과 앞으로 들을 과목을 확인합니다." : "앞으로 들을 과목을 확인합니다.";
      root.innerHTML = `
        ${renderNotices()}
        ${pageHead("최종 수강 과목", `${state.selectedSchool.name} ${state.curriculum.admissionYear || ""}년 입학생의 ${summary}`, completedCount + commonCount + progress.selectedCount, "전체 과목")}
        ${simulationGradeProgressMarkup(progress, historyProgress, completedCount)}
        <div class="simulation-final-actions"><button class="recommend-secondary-action" type="button" data-edit-simulation>${icon("arrow")} 과목 선택 수정</button>${printActionMarkup("simulation")}</div>
        ${simulationFinalContentMarkup()}
        <div class="simulation-final-bottom-actions"><button class="simulation-validation-action ${validationActive ? "is-active" : ""}" type="button" data-toggle-simulation-validation aria-expanded="${state.simulationValidationPickerOpen || validationActive}" aria-controls="${validationActive ? "simulation-validation-results" : "simulation-validation-picker"}">${icon(validationActive ? "close" : "search")} ${validationActive ? "학과 검증 해제" : "학과 검증"}</button><button class="simulation-complete-action" type="button" data-complete-simulation>완료 ${icon("check")}</button></div>
        ${simulationValidationPickerMarkup()}
        ${simulationDepartmentValidationMarkup()}`;
      return;
    }

    const activeGrade = grades.find((grade) => grade.grade === state.simulationGradeStep) || grades[0];
    const activeProgress = progress.gradeProgress.find((grade) => grade.grade === activeGrade.grade);
    const semesterStatus = activeProgress.semesterProgress.map((semester) => `${semester.semester}학기 ${semester.optionCount ? `${semester.completedOptions}/${semester.optionCount}` : "확인"}`).join(" · ");
    const backLabel = activeGrade.grade === firstGrade ? "수강 완료 과목" : "이전 학년";
    const backButton = hasHistory || activeGrade.grade > firstGrade
      ? `<button class="simulation-grade-back" type="button" data-simulation-prev-grade>${icon("arrow")} ${backLabel}</button>`
      : "";

    root.innerHTML = `
      ${renderNotices()}
      ${pageHead("모의 수강신청", `${state.selectedSchool.name} ${state.curriculum.admissionYear || ""}년 입학생 편제표에서 앞으로 들을 과목을 선택합니다.`, progress.selectedCount, "미래 선택")}
      ${simulationGradeProgressMarkup(progress, historyProgress, completedCount)}
      <section class="simulation-overview">
        <div><p class="section-kicker">GRADE ${String(activeGrade.grade).padStart(2, "0")} · SCHOOL CURRICULUM</p><h2>${activeGrade.grade}학년 과목 확인</h2><span>${escapeHtml(state.selectedSchool.name)} · ${escapeHtml(state.curriculum.admissionYear || "-")}학년도 입학생 · ${semesterStatus}</span></div>
        <button class="text-action" type="button" data-clear-school-simulation ${progress.selectedCount + completedCount ? "" : "disabled"}>선택 초기화</button>
      </section>
      <section class="grade-curriculum-list is-single-grade" aria-live="polite">${gradeCurriculumMarkup(activeGrade)}</section>
      <section class="simulation-selection-summary ${activeProgress.complete ? "is-complete" : ""}">
        <span>${icon("checklist")}</span>
        <div><small>${activeGrade.grade}학년 선택 현황</small><h2>${activeProgress.optionCount ? `${activeProgress.optionCount}개 옵션 중 ${activeProgress.completedOptions}개 완료` : "선택 옵션 없음 · 공통 과목 확인 완료"}</h2><p>${activeProgress.optionCount ? `필수 선택 ${activeProgress.selectedChoices}/${activeProgress.requiredChoices} · ${semesterStatus}` : "공통 과목만 확인하면 다음 학년으로 이동할 수 있습니다."}</p></div>
        <div class="simulation-grade-actions">${backButton}${activeGrade.grade < lastGrade ? `<button class="simulation-final-open" type="button" data-simulation-next-grade ${activeProgress.complete ? "" : "disabled"}>다음 · ${grades.find((grade) => grade.grade > activeGrade.grade)?.grade || lastGrade}학년 ${icon("arrow")}</button>` : `<button class="simulation-final-open" type="button" data-show-simulation-result ${progress.complete ? "" : "disabled"}>최종 수강표 확인 ${icon("arrow")}</button>`}</div>
      </section>`;
  }

  function validationSummaryMarkup(validation) {
    if (!validation) return "";
    const stats = validation.stats;
    return `
      <div class="validation-summary" aria-label="검증 요약">
        <div><span>전체 행</span><strong>${stats.totalRows.toLocaleString("ko-KR")}</strong></div>
        <div class="is-success"><span>정상 데이터</span><strong>${stats.validRows.toLocaleString("ko-KR")}</strong></div>
        <div class="${stats.errorRows ? "is-danger" : "is-success"}"><span>오류 데이터</span><strong>${stats.errorRows.toLocaleString("ko-KR")}</strong></div>
        <div class="${stats.emptyCells ? "is-warning" : ""}"><span>빈 셀</span><strong>${stats.emptyCells.toLocaleString("ko-KR")}</strong></div>
      </div>`;
  }

  function previewRows() {
    const pending = state.pendingImport;
    if (!pending?.validation) return { rows: [], page: 1, totalPages: 1, total: 0 };
    const query = pending.previewSearch.trim().toLocaleLowerCase("ko");
    const rowErrors = pending.validation.rowErrors;
    const filtered = pending.entries.filter((entry) => {
      if (pending.errorOnly && !rowErrors.has(entry.rowNumber)) return false;
      if (!query) return true;
      return pending.columns.some((column) => displayValue(entry.data[column]).toLocaleLowerCase("ko").includes(query));
    });
    const totalPages = Math.max(1, Math.ceil(filtered.length / PREVIEW_PAGE_SIZE));
    pending.previewPage = Math.min(pending.previewPage, totalPages);
    const start = (pending.previewPage - 1) * PREVIEW_PAGE_SIZE;
    return {
      rows: filtered.slice(start, start + PREVIEW_PAGE_SIZE),
      page: pending.previewPage,
      totalPages,
      total: filtered.length
    };
  }

  // 최대 25행만 DOM에 렌더링해 수만 행 파일에서도 화면이 무거워지지 않도록 한다.
  function previewData() {
    const pending = state.pendingImport;
    if (!pending?.validation) return "";
    const validation = pending.validation;
    const preview = previewRows();
    const fatalMarkup = validation.fatalErrors.length
      ? `<div class="fatal-callout"><strong>DB를 적용할 수 없습니다.</strong><ul>${validation.fatalErrors.map((message) => `<li>${escapeHtml(message)}</li>`).join("")}</ul></div>`
      : "";
    const issueItems = validation.issues.slice(0, 30);

    return `
      <section class="preview-card">
        <div class="admin-section-head">
          <div><p class="section-kicker">STEP 04 · PREVIEW</p><h2>검증 및 데이터 미리보기</h2></div>
          <span>${escapeHtml(pending.fileName)} · ${escapeHtml(pending.sheetName)}</span>
        </div>
        ${validationSummaryMarkup(validation)}
        ${fatalMarkup}
        <div class="preview-toolbar">
          <label class="compact-search">${icon("search")}<input type="search" value="${escapeHtml(pending.previewSearch)}" placeholder="미리보기 검색" data-preview-search></label>
          <label class="toggle-field"><input type="checkbox" data-error-only ${pending.errorOnly ? "checked" : ""}><span>오류 행만 보기</span></label>
          <span class="preview-count">${preview.total.toLocaleString("ko-KR")}건 표시 대상</span>
        </div>
        <div class="preview-table-wrap">
          <table class="preview-table">
            <thead><tr><th class="row-number-cell">엑셀 행</th>${pending.columns.map((column) => `<th>${escapeHtml(column)}</th>`).join("")}</tr></thead>
            <tbody>
              ${preview.rows.length ? preview.rows.map((entry) => {
                const errors = validation.rowErrors.get(entry.rowNumber) || [];
                return `<tr class="${errors.length ? "has-error" : ""}" title="${escapeHtml(errors.join(" / "))}"><td class="row-number-cell">${entry.rowNumber}${errors.length ? '<span class="error-dot" aria-label="오류 있음"></span>' : ""}</td>${pending.columns.map((column) => `<td>${escapeHtml(displayValue(entry.data[column])) || '<span class="empty-cell">비어 있음</span>'}</td>`).join("")}</tr>`;
              }).join("") : `<tr><td colspan="${Math.max(1, pending.columns.length + 1)}" class="table-empty">조건에 맞는 행이 없습니다.</td></tr>`}
            </tbody>
          </table>
        </div>
        ${paginationMarkup(preview.page, preview.totalPages, "preview")}
        <div class="issue-panel">
          <div class="admin-section-head"><h3>검증 메시지</h3><span>${validation.issues.length.toLocaleString("ko-KR")}건${validation.issues.length > issueItems.length ? ` 중 ${issueItems.length}건 표시` : ""}</span></div>
          ${issueItems.length ? `<ul class="validation-list">${issueItems.map((issue) => `<li class="validation-item ${issue.type === "error" ? "is-error" : "is-warning"}"><strong>${issue.row ? `${issue.row}행` : "전체"}</strong><span>${escapeHtml(issue.message)}</span></li>`).join("")}</ul>` : `<p class="all-clear">${icon("check")} 오류 없이 검증을 통과했습니다.</p>`}
        </div>
      </section>`;
  }

  function refreshPreviewSearchInPlace() {
    const currentCard = root.querySelector(".preview-card");
    if (!currentCard || !state.pendingImport?.validation) return false;
    const freshCard = viewMarkupFragment(previewData()).querySelector(".preview-card");
    if (!freshCard) return false;
    [".preview-count", ".preview-table-wrap", ".pagination"].forEach((selector) => {
      const current = currentCard.querySelector(selector);
      const fresh = freshCard.querySelector(selector);
      if (current && fresh) current.replaceWith(fresh.cloneNode(true));
      else if (!current && fresh) currentCard.querySelector(".preview-table-wrap")?.after(fresh.cloneNode(true));
      else if (current && !fresh) current.remove();
    });
    return true;
  }

  function workflowMarkup() {
    const statusOrder = ["idle", "reading", "analyzing", "validating", "ready"];
    const current = Math.max(0, statusOrder.indexOf(state.importStatus));
    const labels = ["업로드", "파일 읽기", "시트 분석", "데이터 검증", "미리보기"];
    return `<ol class="workflow-steps">${labels.map((label, index) => `<li class="${index < current || state.importStatus === "ready" ? "is-done" : ""} ${index === current && state.importStatus !== "idle" ? "is-active" : ""}"><span>${index < current || state.importStatus === "ready" ? "✓" : index + 1}</span><small>${label}</small></li>`).join("")}</ol>`;
  }

  function currentDatabaseMarkup() {
    const meta = state.dataset.meta || {};
    return `
      <section class="admin-card current-db-card">
        <div class="admin-section-head"><div><p class="section-kicker">ACTIVE DATABASE</p><h2>현재 적용 데이터</h2></div><span class="source-badge ${meta.sourceType === "admin" ? "is-admin" : ""}">${escapeHtml(sourceLabel(meta))}</span></div>
        <div class="dataset-meta">
          <div class="meta-row"><span>현재 DB</span><strong>${escapeHtml(sourceLabel(meta))}</strong></div>
          <div class="meta-row"><span>데이터 수</span><strong>${state.dataset.rows.length.toLocaleString("ko-KR")}행 · ${state.dataset.columns.length}열</strong></div>
          <div class="meta-row"><span>원본</span><strong>${escapeHtml(meta.sourceName || "data/database.json")}</strong></div>
          <div class="meta-row"><span>마지막 업데이트</span><strong>${escapeHtml(formatDate(meta.updatedAt))}</strong></div>
        </div>
        <div class="admin-button-row">
          <button class="secondary-action" type="button" data-export-json>${icon("download", "button-icon")}JSON 다운로드</button>
          <button class="danger-action" type="button" data-reset-database>현재 DB 초기화</button>
          <button class="secondary-action" type="button" data-restore-default>기본 DB로 복원</button>
        </div>
        <p class="button-help">초기화는 업로드 DB와 화면 설정을 함께 지우고, 복원은 화면 설정을 유지한 채 최신 기본 JSON을 다시 읽습니다.</p>
      </section>`;
  }

  async function downloadCurriculumTemplate() {
    if (!window.ExcelJS) {
      showToast("서식이 포함된 엑셀 양식 도구를 불러오지 못했습니다. 인터넷 연결 후 다시 시도해 주세요.", 4500);
      return;
    }
    const selectedSchoolName = compactText(state.selectedSchool?.name);
    const selectedRegion = compactText(state.selectedSchool?.region);
    const schoolName = /^.+고등학교$/u.test(selectedSchoolName) ? selectedSchoolName : "";
    const region = SCHOOL_REGIONS.includes(selectedRegion) ? selectedRegion : "";
    const admissionYear = SUPPORTED_ADMISSION_YEARS[0];
    const admissionYearLabels = SUPPORTED_ADMISSION_YEARS.join("·");
    const curriculumRows = [
      ["학교 편제표 표준 양식", "", "", "", "", ""],
      ["지역", region, "학교명", schoolName, "입학년도", admissionYear],
      [],
      ["학년", "학기", "구분", "옵션", "선택 수", "과목명"]
    ];
    [1, 2, 3].forEach((grade) => {
      [1, 2].forEach((semester) => {
        if (grade === 1) {
          curriculumRows.push([grade, semester, "공통(기본)", "", "-", FIRST_GRADE_COMMON_BY_SEMESTER[semester].join(", ")]);
          curriculumRows.push([grade, semester, "예술 추가", "", "-", ""]);
        } else {
          curriculumRows.push([grade, semester, "학교 지정", "", "-", ""]);
        }
        for (let option = 1; option <= 10; option += 1) curriculumRows.push([grade, semester, "선택", `옵션 ${option}`, "", ""]);
      });
    });
    const guideRows = [
      ["학교 편제표 표준 양식 작성 안내", "", "", "", "", ""],
      ["입력은 '편제표' 시트 한 곳에서만 합니다. 1학년 기본 공통 과목은 수정하지 말고 예술 과목만 별도 행에 추가하세요.", "", "", "", "", ""],
      [],
      ["항목", "작성 방법", "입력 예시"],
      ["학교 정보", `지역은 목록에서 선택하고, 학교명은 '고등학교'로 끝나는 정식 명칭을 입력합니다. 입학년도는 ${admissionYearLabels} 중 하나를 선택합니다.`, `강원특별자치도 / 우리고등학교 / ${admissionYear}`],
      ["학기", "각 학년의 과목을 1학기와 2학기로 나누어 입력합니다.", "2학년 1학기 → 학년 2 / 학기 1"],
      ["1학년 기본 공통", "국어·수학·영어·한국사·통합사회·통합과학·과학탐구실험·체육이 학기별로 미리 입력되어 있습니다. 이 행은 수정하지 않습니다.", "공통국어1, …, 과학탐구실험1, 체육1"],
      ["1학년 예술 추가", "학교에서 지정한 음악·미술 등 예술 과목만 '예술 추가' 행에 쉼표(,)로 입력합니다.", "음악, 미술"],
      ["2·3학년 학교 지정", "학생이 선택하지 않고 학교가 지정한 과목을 학년·학기별 '학교 지정' 행에 입력합니다.", "문학, 대수"],
      ["선택 옵션", "같은 학년·학기·옵션의 과목은 한 칸에 쉼표(,)로 구분해 입력합니다.", "물리학, 화학, 생명과학, 지구과학"],
      ["선택 수", "각 옵션에서 골라야 하는 과목 수를 1~10 사이의 정수로 입력합니다.", "4개 과목 중 2개 선택 → 2"],
      ["과목명 자동 인식", "띄어쓰기와 로마숫자·숫자 표기 차이는 앱의 정식 과목명으로 자동 변환합니다.", "미적분I / 미적분1 → 미적분Ⅰ"],
      ["기타 과목", "앱 과목 안내와 확실히 일치하지 않는 이름은 추측해서 연결하지 않고 입력한 이름 그대로 하나의 과목으로 저장합니다.", "학교 자체 개설·전문 과목 → 기타"],
      ["빈 옵션", "사용하지 않는 옵션 행은 선택 수와 과목명을 비워 둡니다.", "옵션 4를 사용하지 않으면 빈칸 유지"],
      ["확인 사항", "선택 수는 해당 옵션의 과목 수보다 클 수 없습니다.", "3개 과목이면 선택 수는 최대 3"],
      [],
      ["작성 예시", "", "", "", "", ""],
      ["지역", "강원특별자치도", "학교명", "우리고등학교", "입학년도", admissionYear],
      [],
      ["학년", "학기", "구분", "옵션", "선택 수", "과목명"],
      [1, 1, "공통(기본)", "", "-", FIRST_GRADE_COMMON_BY_SEMESTER[1].join(", ")],
      [1, 1, "예술 추가", "", "-", "음악, 미술"],
      [1, 2, "공통(기본)", "", "-", FIRST_GRADE_COMMON_BY_SEMESTER[2].join(", ")],
      [1, 2, "예술 추가", "", "-", "음악 연주, 미술 창작"],
      [2, 1, "선택", "옵션 1", 2, "물리학, 화학, 생명과학, 지구과학"],
      [2, 1, "선택", "옵션 2", 1, "한국지리 탐구, 사회와 문화, 윤리와 사상"],
      [2, 2, "선택", "옵션 1", 1, "기하, 미적분Ⅱ, 경제 수학"],
      [3, 1, "학교 지정", "", "-", "스포츠 생활1, 음악 연주"],
      [3, 2, "선택", "옵션 1", 2, "고급 물리학, 고급 화학, 고급 생명과학"]
    ];
    const guideExampleTitleRow = guideRows.findIndex((row) => row[0] === "작성 예시") + 1;
    const guideExampleInfoRow = guideExampleTitleRow + 1;
    const guideExampleHeaderRow = guideRows.findIndex((row, index) => index >= guideExampleTitleRow && row[0] === "학년") + 1;
    const guideExampleDataStartRow = guideExampleHeaderRow + 1;

    const colors = {
      title: "FF083F3B",
      accent: "FF087F6A",
      blue: "FF1769AA",
      text: "FF183D3A",
      muted: "FF5A716D",
      white: "FFFFFFFF",
      grid: "FFB8CBC7",
      label: "FFE7F1EE",
      input: "FFFFF7D6",
      example: "FFEAF4FF",
      fixed: "FFF1F5F4"
    };
    const gridBorder = {
      top: { style: "thin", color: { argb: colors.grid } },
      left: { style: "thin", color: { argb: colors.grid } },
      bottom: { style: "thin", color: { argb: colors.grid } },
      right: { style: "thin", color: { argb: colors.grid } }
    };
    const inputBorder = {
      top: { style: "medium", color: { argb: colors.accent } },
      left: { style: "medium", color: { argb: colors.accent } },
      bottom: { style: "medium", color: { argb: colors.accent } },
      right: { style: "medium", color: { argb: colors.accent } }
    };
    const fill = (argb) => ({ type: "pattern", pattern: "solid", fgColor: { argb } });
    const eachCell = (sheet, startRow, endRow, startColumn, endColumn, callback) => {
      for (let row = startRow; row <= endRow; row += 1) {
        for (let column = startColumn; column <= endColumn; column += 1) callback(sheet.getCell(row, column), row, column);
      }
    };
    const styleTitle = (sheet, row, background = colors.title) => {
      sheet.getRow(row).height = 34;
      eachCell(sheet, row, row, 1, 6, (cell) => {
        cell.fill = fill(background);
        cell.font = { name: "맑은 고딕", size: 18, bold: true, color: { argb: colors.white } };
        cell.alignment = { horizontal: "center", vertical: "middle" };
        cell.border = gridBorder;
      });
    };
    const styleTableHeader = (sheet, row, endColumn = 5) => {
      sheet.getRow(row).height = 27;
      eachCell(sheet, row, row, 1, endColumn, (cell) => {
        cell.fill = fill(colors.accent);
        cell.font = { name: "맑은 고딕", size: 11, bold: true, color: { argb: colors.white } };
        cell.alignment = { horizontal: "center", vertical: "middle" };
        cell.border = gridBorder;
      });
    };

    try {
      const workbook = new window.ExcelJS.Workbook();
      workbook.creator = "선택 과목 안내 플랫폼";
      workbook.created = new Date();

      const guideSheet = workbook.addWorksheet("작성안내", {
        views: [{ state: "frozen", ySplit: 4, showGridLines: false }],
        properties: { defaultRowHeight: 22 }
      });
      const curriculumSheet = workbook.addWorksheet("편제표", {
        views: [{ state: "frozen", ySplit: 4, showGridLines: false }],
        properties: { defaultRowHeight: 22 }
      });
      guideRows.forEach((row) => guideSheet.addRow(row));
      curriculumRows.forEach((row) => curriculumSheet.addRow(row));

      guideSheet.columns = [{ width: 16 }, { width: 76 }, { width: 48 }, { width: 12 }, { width: 68 }, { width: 14 }];
      curriculumSheet.columns = [{ width: 9 }, { width: 9 }, { width: 16 }, { width: 13 }, { width: 17 }, { width: 68 }, { width: 2, hidden: true }];
      curriculumSheet.getColumn(7).hidden = true;
      guideSheet.mergeCells("A1:F1");
      guideSheet.mergeCells("A2:F2");
      guideSheet.mergeCells(`A${guideExampleTitleRow}:F${guideExampleTitleRow}`);
      curriculumSheet.mergeCells("A1:F1");
      curriculumSheet.autoFilter = { from: "A4", to: `F${curriculumRows.length}` };
      SCHOOL_REGIONS.forEach((regionName, index) => {
        curriculumSheet.getCell(index + 2, 7).value = regionName;
      });
      curriculumSheet.getCell("B2").dataValidation = {
        type: "list",
        allowBlank: false,
        formulae: [`$G$2:$G$${SCHOOL_REGIONS.length + 1}`],
        showInputMessage: true,
        promptTitle: "지역 선택",
        prompt: "전국 17개 시·도 중 학교가 속한 지역을 목록에서 선택하세요.",
        showErrorMessage: true,
        errorStyle: "stop",
        errorTitle: "지역 확인",
        error: "드롭다운 목록에 있는 지역만 선택할 수 있습니다."
      };
      curriculumSheet.getCell("D2").dataValidation = {
        type: "custom",
        allowBlank: false,
        formulae: ['AND(LEN(TRIM(D2))>4,RIGHT(TRIM(D2),4)="고등학교")'],
        showInputMessage: true,
        promptTitle: "학교명 입력",
        prompt: "'고등학교'로 끝나는 정식 학교명을 입력하세요. 예: 우리고등학교",
        showErrorMessage: true,
        errorStyle: "stop",
        errorTitle: "학교명 확인",
        error: "학교명은 '고등학교'로 끝나야 합니다."
      };
      curriculumSheet.getCell("F2").dataValidation = {
        type: "list",
        allowBlank: false,
        formulae: [`"${SUPPORTED_ADMISSION_YEARS.join(",")}"`],
        showInputMessage: true,
        promptTitle: "입학년도 선택",
        prompt: `${admissionYearLabels} 중에서 입학년도를 선택하세요.`,
        showErrorMessage: true,
        errorStyle: "stop",
        errorTitle: "입학년도 확인",
        error: `입학년도는 ${admissionYearLabels} 중에서 선택할 수 있습니다.`
      };

      styleTitle(curriculumSheet, 1);
      curriculumSheet.getRow(2).height = 28;
      [1, 3, 5].forEach((column) => {
        const cell = curriculumSheet.getCell(2, column);
        cell.fill = fill(colors.label);
        cell.font = { name: "맑은 고딕", size: 11, bold: true, color: { argb: colors.text } };
        cell.alignment = { horizontal: "center", vertical: "middle" };
        cell.border = gridBorder;
      });
      [2, 4, 6].forEach((column) => {
        const cell = curriculumSheet.getCell(2, column);
        cell.fill = fill(colors.input);
        cell.font = { name: "맑은 고딕", size: 11, bold: true, color: { argb: colors.text } };
        cell.alignment = { horizontal: "left", vertical: "middle" };
        cell.border = inputBorder;
      });
      curriculumSheet.getCell("F2").alignment = { horizontal: "center", vertical: "middle" };
      styleTableHeader(curriculumSheet, 4, 6);
      eachCell(curriculumSheet, 5, curriculumRows.length, 1, 6, (cell, row, column) => {
        const rowType = compactText(curriculumSheet.getCell(row, 3).value);
        const isSelection = rowType.includes("선택");
        cell.font = { name: "맑은 고딕", size: 10, color: { argb: colors.text } };
        cell.alignment = { horizontal: column === 6 ? "left" : "center", vertical: "middle", wrapText: column === 6 };
        cell.border = gridBorder;
        if (column <= 4 || (column === 5 && !isSelection)) cell.fill = fill(colors.fixed);
      });
      for (let row = 5; row <= curriculumRows.length; row += 1) {
        const rowType = compactText(curriculumSheet.getCell(row, 3).value);
        const isSelection = rowType.includes("선택");
        const isBaseCommon = rowType.includes("공통");
        const inputColumns = isBaseCommon ? [] : isSelection ? [5, 6] : [6];
        inputColumns.forEach((column) => {
          const cell = curriculumSheet.getCell(row, column);
          cell.fill = fill(colors.input);
          cell.border = inputBorder;
        });
        if (isBaseCommon) {
          const courseCell = curriculumSheet.getCell(row, 6);
          courseCell.fill = fill(colors.fixed);
          courseCell.note = "1학년 기본 공통 과목입니다. 이 셀은 수정하지 말고 바로 아래 '예술 추가' 행에 예술 과목만 입력하세요.";
        } else if (rowType.includes("예술")) {
          curriculumSheet.getCell(row, 6).dataValidation = {
            type: "custom",
            allowBlank: true,
            formulae: ["TRUE"],
            showInputMessage: true,
            promptTitle: "예술 과목 추가",
            prompt: "음악·미술 등 학교 지정 예술 과목만 쉼표(,)로 구분해 입력하세요."
          };
        } else if (isSelection) {
          curriculumSheet.getCell(row, 5).dataValidation = {
            type: "whole",
            operator: "between",
            allowBlank: true,
            formulae: [1, 10],
            showInputMessage: true,
            promptTitle: "선택 수 입력",
            prompt: "이 옵션에서 선택할 과목 수를 1~10 사이 숫자로 입력하세요."
          };
        }
      }

      styleTitle(guideSheet, 1);
      guideSheet.getRow(2).height = 30;
      const guideIntro = guideSheet.getCell("A2");
      guideIntro.fill = fill(colors.label);
      guideIntro.font = { name: "맑은 고딕", size: 11, bold: true, color: { argb: colors.text } };
      guideIntro.alignment = { horizontal: "left", vertical: "middle", wrapText: true };
      guideIntro.border = gridBorder;
      styleTableHeader(guideSheet, 4, 3);
      eachCell(guideSheet, 5, guideExampleTitleRow - 2, 1, 3, (cell, row, column) => {
        cell.font = { name: "맑은 고딕", size: 10, bold: column === 1, color: { argb: column === 1 ? colors.text : colors.muted } };
        cell.fill = fill(column === 1 ? colors.label : colors.white);
        cell.alignment = { horizontal: column === 1 ? "center" : "left", vertical: "middle", wrapText: true };
        cell.border = gridBorder;
        guideSheet.getRow(row).height = 36;
      });
      styleTitle(guideSheet, guideExampleTitleRow, colors.blue);
      guideSheet.getCell(guideExampleTitleRow, 1).font = { name: "맑은 고딕", size: 16, bold: true, color: { argb: colors.white } };

      guideSheet.getRow(guideExampleInfoRow).height = 28;
      [1, 3, 5].forEach((column) => {
        const cell = guideSheet.getCell(guideExampleInfoRow, column);
        cell.fill = fill(colors.label);
        cell.font = { name: "맑은 고딕", size: 10, bold: true, color: { argb: colors.text } };
        cell.alignment = { horizontal: "center", vertical: "middle" };
        cell.border = gridBorder;
      });
      [2, 4, 6].forEach((column) => {
        const cell = guideSheet.getCell(guideExampleInfoRow, column);
        cell.fill = fill(colors.example);
        cell.font = { name: "맑은 고딕", size: 10, italic: true, color: { argb: colors.blue } };
        cell.alignment = { horizontal: column === 6 ? "center" : "left", vertical: "middle" };
        cell.border = gridBorder;
      });
      styleTableHeader(guideSheet, guideExampleHeaderRow, 6);
      eachCell(guideSheet, guideExampleDataStartRow, guideRows.length, 1, 6, (cell, row, column) => {
        cell.fill = fill(colors.example);
        cell.font = { name: "맑은 고딕", size: 10, italic: true, color: { argb: colors.blue } };
        cell.alignment = { horizontal: column === 6 ? "left" : "center", vertical: "middle", wrapText: column === 6 };
        cell.border = gridBorder;
        guideSheet.getRow(row).height = 24;
      });

      const buffer = await workbook.xlsx.writeBuffer();
      const blobUrl = URL.createObjectURL(new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
      const downloadLink = document.createElement("a");
      downloadLink.href = blobUrl;
      downloadLink.download = "학교_편제표_연동_양식.xlsx";
      document.body.appendChild(downloadLink);
      downloadLink.click();
      downloadLink.remove();
      window.setTimeout(() => URL.revokeObjectURL(blobUrl), 1500);
      showToast("학교 편제표 양식 다운로드를 시작했습니다.");
    } catch (error) {
      console.error("학교 편제표 양식 생성 실패:", error);
      showToast("학교 편제표 양식을 만들지 못했습니다. 잠시 후 다시 시도해 주세요.", 4500);
    }
  }

  function sheetMatrix(workbook, sheetName) {
    const sheet = workbook.Sheets[sheetName];
    if (!sheet) return [];
    return window.XLSX.utils.sheet_to_json(sheet, { header: 1, defval: "", raw: true, blankrows: true });
  }

  function sheetMatrixWithMergedValues(workbook, sheetName) {
    const sheet = workbook.Sheets[sheetName];
    const raw = sheetMatrix(workbook, sheetName);
    const filled = raw.map((row) => [...row]);
    let rangeStart = { r: 0, c: 0 };
    try {
      rangeStart = sheet?.["!ref"] ? window.XLSX.utils.decode_range(sheet["!ref"]).s : rangeStart;
    } catch (_error) {
      rangeStart = { r: 0, c: 0 };
    }
    // sheet_to_json 배열은 !ref의 시작 셀을 0,0으로 삼지만 병합 좌표는 원본 시트 좌표를 유지한다.
    const merges = (Array.isArray(sheet?.["!merges"]) ? sheet["!merges"] : [])
      .map((merge) => ({
        s: { r: merge.s.r - rangeStart.r, c: merge.s.c - rangeStart.c },
        e: { r: merge.e.r - rangeStart.r, c: merge.e.c - rangeStart.c }
      }))
      .filter((merge) => merge.e.r >= 0 && merge.e.c >= 0 && merge.s.r < raw.length);
    merges.forEach((merge) => {
      const value = raw[merge.s.r]?.[merge.s.c];
      for (let row = Math.max(0, merge.s.r); row <= merge.e.r; row += 1) {
        if (!filled[row]) filled[row] = [];
        for (let column = Math.max(0, merge.s.c); column <= merge.e.c; column += 1) {
          if (isBlank(filled[row][column])) filled[row][column] = value;
        }
      }
    });
    return { sheet, raw, filled, merges };
  }

  function fullYearCurriculumRegion(schoolName) {
    const schoolKey = normalizedKey(schoolName);
    const knownSchool = state.schools.find((school) => normalizedKey(school.name) === schoolKey);
    return compactText(knownSchool?.region);
  }

  function parseChoiceCount(value) {
    const text = compactText(value).normalize("NFKC");
    const match = text.match(/택\s*(\d+)/)
      || text.match(/(\d+)\s*(?:개|과목)?\s*선택/)
      || text.match(/선택\s*(?:수|과목\s*수)?\s*[:：]?\s*(\d+)/);
    return match ? Number(match[1]) : 0;
  }

  function isPlainPlacementNumber(value) {
    const text = compactText(value).normalize("NFKC");
    return /^[1-9]\d*(?:\.\d+)?$/.test(text);
  }

  function isCoursePlacementValue(value) {
    const text = compactText(value).normalize("NFKC");
    return isPlainPlacementNumber(text) || /^\([1-9]\d*(?:\.\d+)?\)$/.test(text);
  }

  function uploadedCourseType(value) {
    const text = compactText(value);
    if (text.includes("공통")) return "공통";
    if (text.includes("일반")) return "일반";
    if (text.includes("진로")) return "진로";
    if (text.includes("융합")) return "융합";
    if (text.includes("전문")) return "전문";
    return text;
  }

  function uploadedCurriculumSectionKind(value) {
    const text = normalizedKey(value);
    if (!text || /소계|합계/u.test(text)) return "";
    if (text.includes("선택")) return "selection";
    if (text.includes("지정") || text.includes("공통") || text.includes("필수")) return "fixed";
    return "";
  }

  function uploadedCourseMetadataEntry(category, type) {
    const normalizedCategory = compactText(category);
    const normalizedType = uploadedCourseType(type);
    return {
      ...(normalizedCategory ? { category: normalizeCourseGroup(normalizedCategory) } : {}),
      ...(normalizedType ? { type: normalizedType } : {})
    };
  }

  function fullYearCurriculumRowHasPlacement(source, row, semesterColumns) {
    return semesterColumns.some(({ column }) => {
      const value = source.filled[row]?.[column];
      return isCoursePlacementValue(value) || parseChoiceCount(value) > 0;
    });
  }

  function fullYearCurriculumColumnEvidence(source, column, dataStartRow, lastCourseRow, semesterColumns) {
    const referenceIndex = recommendationCourseIndex();
    const knownGroupKeys = new Set([
      ...COURSE_GROUP_ORDER,
      ...referenceIndex.subjects.map((subject) => subject.category)
    ].map((value) => normalizedCourseName(normalizeCourseGroup(value))).filter(Boolean));
    const knownTypeKeys = new Set(["공통", "일반", "진로", "융합", "전문"].map(normalizedKey));
    const evidence = {
      valueCount: 0,
      courseCount: 0,
      courseOnlyCount: 0,
      coursePlacementCount: 0,
      courseOnlyPlacementCount: 0,
      groupCount: 0,
      groupOnlyCount: 0,
      groupPlacementCount: 0,
      groupOnlyPlacementCount: 0,
      typeCount: 0,
      typePlacementCount: 0,
      sectionCount: 0,
      sectionPlacementCount: 0
    };
    for (let row = dataStartRow; row <= lastCourseRow; row += 1) {
      const value = compactText(source.filled[row]?.[column]);
      if (!value || /소계|합계/u.test(value)) continue;
      evidence.valueCount += 1;
      const hasPlacement = fullYearCurriculumRowHasPlacement(source, row, semesterColumns);
      const isCourse = Boolean(curriculumCourseReference(value, referenceIndex));
      const isGroup = knownGroupKeys.has(normalizedCourseName(normalizeCourseGroup(value)));
      const isType = knownTypeKeys.has(normalizedKey(uploadedCourseType(value)));
      const isSection = Boolean(uploadedCurriculumSectionKind(value));
      if (isCourse) evidence.courseCount += 1;
      if (isCourse && !isGroup) evidence.courseOnlyCount += 1;
      if (isCourse && hasPlacement) evidence.coursePlacementCount += 1;
      if (isCourse && !isGroup && hasPlacement) evidence.courseOnlyPlacementCount += 1;
      if (isGroup) evidence.groupCount += 1;
      if (isGroup && !isCourse) evidence.groupOnlyCount += 1;
      if (isGroup && hasPlacement) evidence.groupPlacementCount += 1;
      if (isGroup && !isCourse && hasPlacement) evidence.groupOnlyPlacementCount += 1;
      if (isType) evidence.typeCount += 1;
      if (isType && hasPlacement) evidence.typePlacementCount += 1;
      if (isSection) evidence.sectionCount += 1;
      if (isSection && hasPlacement) evidence.sectionPlacementCount += 1;
    }
    return evidence;
  }

  function fullYearCurriculumRoleRelationCount(source, courseColumn, roleColumn, role, dataStartRow, lastCourseRow, semesterColumns) {
    const referenceIndex = recommendationCourseIndex();
    let count = 0;
    for (let row = dataStartRow; row <= lastCourseRow; row += 1) {
      if (!fullYearCurriculumRowHasPlacement(source, row, semesterColumns)) continue;
      const courseName = compactText(source.raw[row]?.[courseColumn] || source.filled[row]?.[courseColumn]);
      if (!courseName || /소계|합계/u.test(courseName)) continue;
      const roleValue = source.filled[row]?.[roleColumn];
      if (role === "category") {
        const reference = curriculumCourseReference(courseName, referenceIndex);
        if (reference && normalizedCourseName(normalizeCourseGroup(roleValue)) === normalizedCourseName(reference.category)) count += 1;
      } else if (role === "type" && ["공통", "일반", "진로", "융합", "전문"].includes(uploadedCourseType(roleValue))) count += 1;
      else if (role === "section" && uploadedCurriculumSectionKind(roleValue)) count += 1;
    }
    return count;
  }

  function compareFullYearColumnRole(first, second, role) {
    const ratio = (entry, key) => entry.evidence.valueCount ? entry.evidence[key] / entry.evidence.valueCount : 0;
    if (role === "course") {
      return second.evidence.courseOnlyPlacementCount - first.evidence.courseOnlyPlacementCount
        || (second.relationshipCount || 0) - (first.relationshipCount || 0)
        || second.evidence.courseOnlyCount - first.evidence.courseOnlyCount
        || second.evidence.coursePlacementCount - first.evidence.coursePlacementCount
        || second.evidence.courseCount - first.evidence.courseCount
        || ratio(second, "courseCount") - ratio(first, "courseCount")
        || first.evidence.groupOnlyCount - second.evidence.groupOnlyCount;
    }
    if (role === "category") {
      return (second.relationshipCount || 0) - (first.relationshipCount || 0)
        || second.evidence.groupOnlyPlacementCount - first.evidence.groupOnlyPlacementCount
        || second.evidence.groupOnlyCount - first.evidence.groupOnlyCount
        || second.evidence.groupPlacementCount - first.evidence.groupPlacementCount
        || second.evidence.groupCount - first.evidence.groupCount
        || ratio(second, "groupCount") - ratio(first, "groupCount")
        || first.evidence.courseOnlyCount - second.evidence.courseOnlyCount
        || (first.distance || 0) - (second.distance || 0);
    }
    if (role === "section") {
      return (second.relationshipCount || 0) - (first.relationshipCount || 0)
        || second.evidence.sectionPlacementCount - first.evidence.sectionPlacementCount
        || second.evidence.sectionCount - first.evidence.sectionCount
        || ratio(second, "sectionCount") - ratio(first, "sectionCount")
        || (first.distance || 0) - (second.distance || 0);
    }
    return (second.relationshipCount || 0) - (first.relationshipCount || 0)
      || second.evidence.typePlacementCount - first.evidence.typePlacementCount
      || second.evidence.typeCount - first.evidence.typeCount
      || ratio(second, "typeCount") - ratio(first, "typeCount")
      || (first.distance || 0) - (second.distance || 0);
  }

  function fullYearSemesterHeaderRow(source, headerRowIndex) {
    const gradeHeaders = source.filled[headerRowIndex] || [];
    return [headerRowIndex + 1, headerRowIndex + 2].find((rowIndex) => {
      const pairs = new Set();
      let explicitSemester = false;
      gradeHeaders.forEach((value, column) => {
        const grade = normalizedKey(value).match(/^([123])학년$/)?.[1];
        if (!grade) return;
        const text = normalizedKey(source.filled[rowIndex]?.[column]).normalize("NFKC");
        const semester = text.match(/^([12])(?:학기)?$/)?.[1];
        if (semester) pairs.add(`${grade}-${semester}`);
        if (/^[12]학기$/.test(text)) explicitSemester = true;
      });
      // Bare 1/2 labels are semesters only when they form all three grade pairs.
      return explicitSemester || [1, 2, 3].every((grade) => [1, 2].every((semester) => pairs.has(`${grade}-${semester}`)));
    }) ?? -1;
  }

  const FULL_YEAR_COURSE_HEADERS = ["과목명", "교과목명", "교과목", "과목"];

  function fullYearCurriculumHeader(matrix) {
    for (const [headerRowIndex, row] of matrix.filled.entries()) {
      const keys = row.map(normalizedKey);
      if (!keys.some((key) => FULL_YEAR_COURSE_HEADERS.includes(key))) continue;
      const shortSemesters = keys.flatMap((key, column) => {
        const match = key.match(/^([123])[-–]([12])$/u);
        return match ? [{ column, grade: Number(match[1]), semester: Number(match[2]) }] : [];
      });
      if (shortSemesters.length === 6) return { headerRowIndex, semesterRowIndex: headerRowIndex, shortSemesters };
      if (!keys.some((key) => /^[123]학년$/.test(key))) continue;
      const semesterRowIndex = fullYearSemesterHeaderRow(matrix, headerRowIndex);
      if (semesterRowIndex >= 0) return { headerRowIndex, semesterRowIndex, shortSemesters: [] };
    }
    return null;
  }

  function compactCurriculumChoiceGroups(source, courseIndex, sectionIndex, semesterColumns, dataStartRow, lastCourseRow) {
    const groups = [];
    for (let row = dataStartRow; row <= lastCourseRow; row += 1) {
      const heading = compactText(source.raw[row]?.[courseIndex]).match(/^([123])\s*[-–]\s*([12])\s*(.+?그룹)$/u);
      if (!heading) continue;
      const grade = Number(heading[1]);
      const semester = Number(heading[2]);
      const column = semesterColumns.find((entry) => entry.grade === grade && entry.semester === semester).column;
      const summary = source.raw[row].map(compactText).join(" ");
      const minimum = Number(summary.match(/최소\s*선택\s*[:：]?\s*(\d+)/u)?.[1]);
      const maximum = Number(summary.match(/최대\s*선택\s*[:：]?\s*(\d+)/u)?.[1]);
      const choose = minimum || maximum || parseChoiceCount(summary);
      if (!choose || (minimum && maximum && minimum !== maximum)) {
        throw new Error(`${heading[0]}의 선택 수를 한 값으로 확인할 수 없습니다. 원본의 최소·최대 선택 수를 확인해 주세요.`);
      }
      const section = normalizedKey(source.filled[row]?.[sectionIndex]);
      let endRow = row;
      while (endRow < lastCourseRow
        && normalizedKey(source.filled[endRow + 1]?.[sectionIndex]) === section
        && isCoursePlacementValue(source.raw[endRow + 1]?.[column])) {
        endRow += 1;
      }
      const expectedCount = Number(summary.match(/등\s*(\d+)\s*개\s*과목/u)?.[1]);
      if (endRow === row || (expectedCount && endRow - row !== expectedCount)) {
        throw new Error(`${heading[0]}의 과목 행이 원본의 선택군 안내와 일치하지 않습니다.`);
      }
      groups.push({ column, startRow: row + 1, endRow, choose });
      row = endRow;
    }
    return groups;
  }

  function parseSchoolFullYearCurriculumWorkbook(file, workbook) {
    let source = null;
    workbook.SheetNames.some((sheetName) => {
      const matrix = sheetMatrixWithMergedValues(workbook, sheetName);
      const header = fullYearCurriculumHeader(matrix);
      if (!header) return false;
      const topCells = matrix.raw.slice(0, header.headerRowIndex).flat().map(compactText);
      const freshmanTitle = [...topCells, sheetName].find((value) => /20\d{2}\s*학년도.*(?:신입생|입학생)/u.test(value));
      const compactTitle = header.shortSemesters.length && [...topCells, sheetName, file.name]
        .find((value) => /20\d{2}\s*학년도.*(?:교육과정|편제표|편성표)/u.test(value));
      source = { sheetName, title: freshmanTitle || compactTitle || topCells.find((value) => /20\d{2}\s*학년도/u.test(value)) || "", freshmanTitle, compactTitle, ...matrix, ...header };
      return true;
    });
    if (!source) return null;

    const identity = workbookIdentity(workbook);
    const schoolName = identity.schoolName || compactText(file.name).match(/([가-힣A-Za-z0-9()·･・]+고등학교)/u)?.[1] || "";
    const region = identity.region || fullYearCurriculumRegion(schoolName);
    const titleYear = Number((source.freshmanTitle || source.compactTitle || "").match(/(20\d{2})\s*학년도/u)?.[1]);
    if (titleYear && identity.admissionYear && titleYear !== identity.admissionYear) {
      throw new Error("편제표 제목과 입학년도 항목이 서로 다릅니다. 파일의 입학년도를 확인해 주세요.");
    }
    const admissionYear = identity.admissionYear || titleYear;
    if (!admissionYear) return null;
    if (!SUPPORTED_ADMISSION_YEARS.includes(admissionYear)) throw new Error(`입학년도는 ${SUPPORTED_ADMISSION_YEARS.join("·")}년 신입생 편제표만 등록할 수 있습니다.`);

    const { headerRowIndex, semesterRowIndex, shortSemesters } = source;
    const headerKeys = source.filled[headerRowIndex].map(normalizedKey);
    const courseCandidates = headerKeys.map((key, index) => FULL_YEAR_COURSE_HEADERS.includes(key) ? index : -1).filter((index) => index >= 0);
    const semesterColumns = shortSemesters.length ? shortSemesters : headerKeys.flatMap((key, column) => {
      const grade = Number(key.match(/^([123])학년$/)?.[1]);
      const semester = Number(normalizedKey(source.filled[semesterRowIndex]?.[column]).normalize("NFKC").match(/^([12])(?:학기)?$/)?.[1]);
      return grade && semester ? [{ column, grade, semester }] : [];
    });
    const semesterColumnKeys = new Set(semesterColumns.map(({ grade, semester }) => `${grade}-${semester}`));
    if (semesterColumnKeys.size !== 6 || semesterColumns.length !== 6) {
      throw new Error("신입생 편제표에서 1·2·3학년의 1·2학기 열을 모두 찾지 못했습니다.");
    }

    const dataStartRow = semesterRowIndex + 1;
    const dataEndRow = source.filled.findIndex((row, index) => index >= dataStartRow && row.some((value) => {
      const key = normalizedKey(value);
      return /^(?:교과(?:이수학점)?(?:소계|합계)|학기별총이수학점|총이수학점|창의적체험활동)$/u.test(key);
    }));
    const lastCourseRow = dataEndRow < 0 ? source.raw.length - 1 : dataEndRow - 1;
    const firstSemesterColumn = Math.min(...semesterColumns.map(({ column }) => column));
    const roleCandidateIndices = [...new Set([
      ...Array.from({ length: Math.max(0, firstSemesterColumn) }, (_value, index) => index),
      ...courseCandidates
    ])];
    const candidateEvidence = roleCandidateIndices.map((index) => ({
      index,
      headerMatch: courseCandidates.includes(index),
      evidence: fullYearCurriculumColumnEvidence(source, index, dataStartRow, lastCourseRow, semesterColumns)
    }));
    candidateEvidence.forEach((candidate) => {
      candidate.relationshipCount = ["category", "type", "section"].reduce((sum, role) => {
        const neighboringSupport = candidateEvidence
          .filter((other) => other.index !== candidate.index)
          .map((other) => fullYearCurriculumRoleRelationCount(
            source,
            candidate.index,
            other.index,
            role,
            dataStartRow,
            lastCourseRow,
            semesterColumns
          ) / Math.max(1, Math.abs(candidate.index - other.index)))
          .sort((first, second) => second - first)[0] || 0;
        return sum + neighboringSupport;
      }, 0);
    });
    const headerCourseIndex = courseCandidates.find((index) => ["과목", "과목명", "교과목", "교과목명"].map(normalizedKey).includes(normalizedKey(source.filled[semesterRowIndex]?.[index])))
      ?? courseCandidates.at(-1) ?? -1;
    // 기존 머리글 후보를 유지하면서, 실제 학기 배치 행에서 과목 DB 일치 근거가 있는 열만 우선한다.
    const evidencedCourseIndex = candidateEvidence
      .filter((candidate) => candidate.headerMatch && candidate.evidence.courseOnlyPlacementCount > 0)
      .sort((first, second) => compareFullYearColumnRole(first, second, "course"))[0]?.index;
    const courseIndex = evidencedCourseIndex ?? headerCourseIndex;
    let categoryIndex = headerKeys.findIndex((key) => ["교과군", "교과(군)", "교과", "과목군"].map(normalizedKey).includes(key));
    if (categoryIndex < 0) {
      categoryIndex = candidateEvidence
        .filter((candidate) => candidate.index !== courseIndex && candidate.evidence.groupCount > 0)
        .map((candidate) => ({
          ...candidate,
          distance: Math.abs(candidate.index - courseIndex),
          relationshipCount: fullYearCurriculumRoleRelationCount(source, courseIndex, candidate.index, "category", dataStartRow, lastCourseRow, semesterColumns)
        }))
        .sort((first, second) => compareFullYearColumnRole(first, second, "category"))[0]?.index ?? -1;
    }
    let typeIndex = headerKeys.findIndex((key) => ["과목유형", "선택유형", "유형"].includes(key));
    if (typeIndex < 0 && !shortSemesters.length) typeIndex = headerKeys.indexOf("과목구분");
    if (typeIndex < 0) typeIndex = headerKeys.findIndex((key, index) => key === normalizedKey("과목") && normalizedKey(source.filled[semesterRowIndex]?.[index]) === normalizedKey("구분"));
    if ([courseIndex, categoryIndex].includes(typeIndex)) typeIndex = -1;
    if (typeIndex < 0) {
      typeIndex = candidateEvidence
        .filter((candidate) => ![courseIndex, categoryIndex].includes(candidate.index) && candidate.evidence.typeCount > 0)
        .map((candidate) => ({
          ...candidate,
          distance: Math.abs(candidate.index - courseIndex),
          relationshipCount: fullYearCurriculumRoleRelationCount(source, courseIndex, candidate.index, "type", dataStartRow, lastCourseRow, semesterColumns)
        }))
        .sort((first, second) => compareFullYearColumnRole(first, second, "type"))[0]?.index ?? -1;
    }
    let sectionIndex = headerKeys.findIndex((key) => ["구분", "편성구분", "교육과정구분", "이수구분", "과목구분"].includes(key));
    if ([courseIndex, categoryIndex, typeIndex].includes(sectionIndex)) sectionIndex = -1;
    if (sectionIndex < 0) {
      sectionIndex = candidateEvidence
        .filter((candidate) => ![courseIndex, categoryIndex, typeIndex].includes(candidate.index) && candidate.evidence.sectionCount > 0)
        .map((candidate) => ({
          ...candidate,
          distance: Math.abs(candidate.index - courseIndex),
          relationshipCount: fullYearCurriculumRoleRelationCount(source, courseIndex, candidate.index, "section", dataStartRow, lastCourseRow, semesterColumns)
        }))
        .sort((first, second) => compareFullYearColumnRole(first, second, "section"))[0]?.index ?? -1;
    }
    const gradeData = new Map([1, 2, 3].map((grade) => [grade, {
      grade,
      semesters: new Map([1, 2].map((semester) => [semester, { semester, common: [], designated: [], electives: [], options: [], optionGroupKeys: new Set() }]))
    }]));
    const courseMetadata = {};
    const compactGroups = shortSemesters.length
      ? compactCurriculumChoiceGroups(source, courseIndex, sectionIndex, semesterColumns, dataStartRow, lastCourseRow)
      : [];
    const compactHeadingRows = new Set(compactGroups.map((group) => group.startRow - 1));
    const placedRows = new Set();

    semesterColumns.forEach(({ column, grade, semester }) => {
      const target = gradeData.get(grade).semesters.get(semester);
      const mergedGroups = source.merges.filter((merge) => merge.s.r >= dataStartRow && merge.e.r <= lastCourseRow
        && !compactHeadingRows.has(merge.s.r)
        && merge.s.c <= column && merge.e.c >= column && parseChoiceCount(source.raw[merge.s.r]?.[merge.s.c]) > 0)
        .map((merge) => ({ startRow: merge.s.r, endRow: merge.e.r, choose: parseChoiceCount(source.raw[merge.s.r]?.[merge.s.c]) }));
      const groups = [...mergedGroups, ...compactGroups.filter((group) => group.column === column)];
      for (let row = dataStartRow; row <= lastCourseRow; row += 1) {
        const choose = parseChoiceCount(source.raw[row]?.[column]);
        if (!choose || compactHeadingRows.has(row) || groups.some((group) => row >= group.startRow && row <= group.endRow)) continue;
        groups.push({ startRow: row, endRow: row, choose });
      }
      const rowIsInChoiceGroup = (row) => groups.some((group) => row >= group.startRow && row <= group.endRow);
      for (let row = dataStartRow; row <= lastCourseRow; row += 1) {
        const sectionKind = sectionIndex < 0 ? "" : uploadedCurriculumSectionKind(source.filled[row]?.[sectionIndex]);
        const courseName = compactText(source.raw[row]?.[courseIndex]);
        const isIndividualPlacement = courseName && !/소계|합계/u.test(courseName)
          && isCoursePlacementValue(source.raw[row]?.[column])
          && !rowIsInChoiceGroup(row)
          && !compactGroups.some((group) => row >= group.startRow && row <= group.endRow);
        if (isIndividualPlacement) {
          placedRows.add(row);
          if (sectionKind === "selection") target.electives.push(courseName);
          else target.common.push(courseName);
          courseMetadata[curriculumCourseAliasKey(courseName)] = uploadedCourseMetadataEntry(
            categoryIndex < 0 ? "" : source.filled[row]?.[categoryIndex],
            typeIndex < 0 ? "" : source.filled[row]?.[typeIndex]
          );
        }
      }

      groups.sort((a, b) => a.startRow - b.startRow).forEach((group) => {
        const optionGroupKey = `${group.startRow}-${group.endRow}-${group.choose}`;
        if (target.optionGroupKeys.has(optionGroupKey)) return;
        const courses = uniqueCourseNames(Array.from({ length: group.endRow - group.startRow + 1 }, (_value, offset) => {
          const row = group.startRow + offset;
          const courseName = compactText(source.raw[row]?.[courseIndex]);
          if (courseName && !/소계|합계/u.test(courseName)) {
            placedRows.add(row);
            courseMetadata[curriculumCourseAliasKey(courseName)] = uploadedCourseMetadataEntry(
              categoryIndex < 0 ? "" : source.filled[row]?.[categoryIndex],
              typeIndex < 0 ? "" : source.filled[row]?.[typeIndex]
            );
          }
          return /소계|합계/u.test(courseName) ? "" : courseName;
        }));
        if (!courses.length) return;
        if (group.choose > courses.length) throw new Error(`${grade}학년 ${semester}학기 선택군의 택 ${group.choose}보다 읽힌 과목 수(${courses.length})가 적습니다.`);
        target.optionGroupKeys.add(optionGroupKey);
        const choose = group.choose;
        const optionNumber = target.options.length + 1;
        target.options.push({ id: `semester-${semester}-option-${optionNumber}`, label: `옵션 ${optionNumber}`, choose, courses, semester });
        target.electives.push(...courses);
      });
    });

    if (source.sheetName === "PDF 편제표") {
      for (let row = dataStartRow; row <= lastCourseRow; row += 1) {
        const courseName = compactText(source.raw[row]?.[courseIndex]);
        const type = uploadedCourseType(source.raw[row]?.[typeIndex]);
        if (courseName && ["공통", "일반", "진로", "융합", "전문"].includes(type) && !placedRows.has(row)) {
          throw new Error(`PDF에서 ‘${courseName}’ 과목의 학기 또는 선택군을 확인하지 못했습니다. 표가 유지된 원본 파일을 확인해 주세요.`);
        }
      }
    }

    const parsedGrades = [...gradeData.values()].map((grade) => {
      const semesters = [...grade.semesters.values()].map((semester) => ({
        semester: semester.semester,
        common: uniqueCourseNames([...semester.common, ...semester.designated]),
        designated: [],
        electives: uniqueCourseNames(semester.electives),
        options: semester.options
      }));
      return {
        grade: grade.grade,
        semesters,
        common: uniqueCourseNames(semesters.flatMap((semester) => semester.common)),
        designated: [],
        electives: uniqueCourseNames(semesters.flatMap((semester) => semester.electives)),
        options: semesters.flatMap((semester) => semester.options)
      };
    });
    const uploadedAt = new Date().toISOString();
    const grades = parsedGrades.map((grade) => JSON.parse(JSON.stringify(grade)));
    const allCourseNames = grades.flatMap((grade) => [...grade.common, ...grade.electives]);
    const curriculum = {
      version: 8,
      sourceFormat: "freshman-three-year",
      sourceAcademicYear: currentAcademicYear(),
      sourceAdmissionYear: admissionYear,
      sourceGrade: Math.max(1, Math.min(3, currentAcademicYear() - admissionYear + 1)),
      sourceTitle: source.title,
      sourceSheet: source.sheetName,
      fileName: file.name,
      schoolName,
      region,
      admissionYear,
      grades,
      courseMetadata: Object.fromEntries(allCourseNames.map((course) => [curriculumCourseAliasKey(course), courseMetadata[curriculumCourseAliasKey(course)] || {}])),
      courseCount: new Set(allCourseNames.map(curriculumCourseAliasKey)).size,
      unlistedCourseCount: new Set(allCourseNames.filter((course) => !curriculumCourseReference(course)).map(curriculumCourseAliasKey)).size,
      uploadedAt
    };
    if (!curriculum.courseCount) throw new Error(`${admissionYear}학년도 신입생 편제표에서 공통·지정·선택과목을 찾지 못했습니다.`);
    return {
      version: 8,
      sourceFormat: "freshman-three-year",
      sourceTitle: source.title,
      parseMode: "freshman-three-year-matrix",
      parseWarnings: [
        `${admissionYear}학년도 신입생 3개년 편제에서 1·2·3학년 공통·학교 지정과목과 선택 옵션을 읽었습니다.`
      ],
      academicYear: currentAcademicYear(),
      fileName: file.name,
      schoolName,
      region,
      curricula: [curriculum],
      courseCount: curriculum.courseCount,
      unlistedCourseCount: curriculum.unlistedCourseCount,
      uploadedAt
    };
  }

  function flexibleHeaderIndex(row, aliases) {
    const aliasKeys = aliases.map((value) => normalizedKey(value).replace(/[()·･・._/\\-]/g, ""));
    return row.findIndex((value) => aliasKeys.includes(normalizedKey(value).replace(/[()·･・._/\\-]/g, "")));
  }

  function workbookIdentity(workbook) {
    const cells = workbook.SheetNames.flatMap((sheetName) => sheetMatrix(workbook, sheetName).slice(0, 40).flat()).map(compactText).filter(Boolean);
    const schoolName = cells.map((value) => value.match(/학교명\s*[:：]?\s*([^:：]{1,40}고등학교)/u)?.[1]?.trim()).find(Boolean)
      || cells.map((value) => value.match(/([가-힣A-Za-z0-9()·･・]+고등학교)/u)?.[1]).find(Boolean)
      || cells.find((value) => /^.+고등학교$/u.test(value))
      || "";
    const academicYear = Number(cells.map((value) => value.match(/(20\d{2})학년도/)?.[1]).find(Boolean));
    const admissionYear = Number(cells.map((value, index) => {
      if (!normalizedKey(value).includes(normalizedKey("입학년도"))) return "";
      return value.match(/(20\d{2})/)?.[1] || cells[index + 1]?.match(/(20\d{2})/)?.[1] || "";
    }).find(Boolean)) || Number(cells.map((value) => value.match(/(20\d{2})학년도.*(?:신입생|입학생)/u)?.[1]).find(Boolean));
    const embeddedRegion = SCHOOL_REGIONS.find((regionName) => cells.some((value) => normalizedKey(value).includes(normalizedKey(regionName)))) || "";
    return { schoolName, academicYear, admissionYear, region: embeddedRegion || fullYearCurriculumRegion(schoolName) };
  }

  function parseFlexibleFlatCurriculumWorkbook(file, workbook) {
    const identity = workbookIdentity(workbook);
    const gradeData = new Map([1, 2, 3].map((grade) => [grade, {
      grade,
      semesters: new Map([1, 2].map((semester) => [semester, { semester, common: [], designated: [], standalone: [], electives: [], optionMap: new Map() }]))
    }]));
    const courseMetadata = {};
    const parsedSheets = [];
    const warnings = [];

    workbook.SheetNames.forEach((sheetName) => {
      const { raw, filled } = sheetMatrixWithMergedValues(workbook, sheetName);
      let bestHeader = null;
      filled.slice(0, 60).forEach((row, rowIndex) => {
        const courseIndex = flexibleHeaderIndex(row, ["과목명", "교과목명", "교과목", "과목"]);
        const gradeIndex = flexibleHeaderIndex(row, ["학년", "개설학년", "대상학년"]);
        const semesterIndex = flexibleHeaderIndex(row, ["학기", "개설학기"]);
        if (courseIndex < 0 || gradeIndex < 0 || semesterIndex < 0) return;
        const indices = {
          rowIndex,
          courseIndex,
          gradeIndex,
          semesterIndex,
          categoryIndex: flexibleHeaderIndex(row, ["교과군", "교과(군)", "교과", "과목군"]),
          typeIndex: flexibleHeaderIndex(row, ["과목유형", "과목 유형", "과목구분", "선택유형", "유형"]),
          sectionIndex: flexibleHeaderIndex(row, ["구분", "편성구분", "교육과정구분", "이수구분"]),
          optionIndex: flexibleHeaderIndex(row, ["옵션", "선택군", "선택그룹", "그룹", "선택목록"]),
          chooseIndex: flexibleHeaderIndex(row, ["선택수", "선택 수", "택수", "택"])
        };
        const score = Object.values(indices).filter((value) => Number.isInteger(value) && value >= 0).length;
        if (!bestHeader || score > bestHeader.score) bestHeader = { ...indices, score };
      });
      if (!bestHeader) return;
      parsedSheets.push(sheetName);
      const optionSequence = new Map();
      for (let rowIndex = bestHeader.rowIndex + 1; rowIndex < filled.length; rowIndex += 1) {
        const row = filled[rowIndex] || [];
        const rawRow = raw[rowIndex] || [];
        const grade = Number(compactText(row[bestHeader.gradeIndex]).match(/[123]/)?.[0]);
        const semester = Number(compactText(row[bestHeader.semesterIndex]).match(/[12]/)?.[0]);
        const courseNames = uniqueCourseNames([rawRow[bestHeader.courseIndex] || row[bestHeader.courseIndex]]);
        if (![1, 2, 3].includes(grade) || ![1, 2].includes(semester) || !courseNames.length) continue;
        const target = gradeData.get(grade).semesters.get(semester);
        const category = bestHeader.categoryIndex < 0 ? "" : row[bestHeader.categoryIndex];
        const type = bestHeader.typeIndex < 0 ? "" : row[bestHeader.typeIndex];
        const section = bestHeader.sectionIndex < 0 ? "" : compactText(row[bestHeader.sectionIndex]);
        const optionText = bestHeader.optionIndex < 0 ? "" : compactText(row[bestHeader.optionIndex]);
        const chooseText = bestHeader.chooseIndex < 0 ? "" : compactText(row[bestHeader.chooseIndex]);
        const choose = parseChoiceCount(chooseText) || (isPlainPlacementNumber(chooseText) ? Number(chooseText) : parseChoiceCount(optionText));
        const common = uploadedCourseType(type) === "공통" || /공통/u.test(section);
        const fixed = common || /학교\s*지정|필수/u.test(section);
        const hasOption = Boolean(optionText || choose);
        courseNames.forEach((courseName) => {
          courseMetadata[curriculumCourseAliasKey(courseName)] = uploadedCourseMetadataEntry(category, type);
          if (fixed && !hasOption) target.common.push(courseName);
          else if (hasOption) {
            const baseLabel = compactText(optionText.replace(/택\s*\d+|\d+\s*(?:개|과목)?\s*선택/gu, "")) || "선택 옵션";
            const sequenceKey = `${grade}-${semester}-${normalizedKey(baseLabel)}`;
            if (!optionSequence.has(sequenceKey)) optionSequence.set(sequenceKey, optionSequence.size + 1);
            const optionKey = `${sequenceKey}-${choose || 0}`;
            if (!target.optionMap.has(optionKey)) target.optionMap.set(optionKey, {
              id: `semester-${semester}-flex-${optionSequence.get(sequenceKey)}`,
              label: baseLabel === "선택 옵션" ? `옵션 ${target.optionMap.size + 1}` : baseLabel,
              choose: choose || 1,
              courses: [],
              semester
            });
            target.optionMap.get(optionKey).courses.push(courseName);
          } else target.standalone.push(courseName);
        });
      }
    });

    if (!parsedSheets.length) return null;
    const parsedGrades = [...gradeData.values()].map((grade) => {
      const semesters = [...grade.semesters.values()].map((semester) => {
        const options = [...semester.optionMap.values()].map((option) => ({ ...option, courses: uniqueCourseNames(option.courses) }));
        const standalone = uniqueCourseNames(semester.standalone);
        return {
          semester: semester.semester,
          common: uniqueCourseNames([...semester.common, ...semester.designated]),
          designated: [],
          standalone,
          electives: uniqueCourseNames([...standalone, ...options.flatMap((option) => option.courses)]),
          options
        };
      });
      return {
        grade: grade.grade,
        semesters,
        common: uniqueCourseNames(semesters.flatMap((semester) => semester.common)),
        designated: [],
        electives: uniqueCourseNames(semesters.flatMap((semester) => semester.electives)),
        options: semesters.flatMap((semester) => semester.options)
      };
    }).filter((grade) => grade.common.length || grade.designated.length || grade.electives.length);
    if (!parsedGrades.length) return null;
    const gradeNumbers = new Set(parsedGrades.map((grade) => grade.grade));
    if (![1, 2, 3].every((grade) => gradeNumbers.has(grade))) {
      throw new Error("신입생 3개년 편제표에서 1·2·3학년 과목을 모두 찾지 못했습니다.");
    }
    if (!identity.admissionYear) throw new Error("파일 제목이나 상단 정보에서 신입생 입학년도를 찾지 못했습니다.");
    if (!SUPPORTED_ADMISSION_YEARS.includes(identity.admissionYear)) throw new Error(`입학년도는 ${SUPPORTED_ADMISSION_YEARS.join("·")}년 신입생 편제표만 등록할 수 있습니다.`);
    warnings.push("머리글 의미와 셀 병합 패턴으로 유연하게 분석했습니다. 학교 지정 과목과 옵션별 선택 수를 저장 전에 확인해 주세요.");
    const academicYear = currentAcademicYear();
    const uploadedAt = new Date().toISOString();
    const makeCurriculum = (grades, admissionYear, sourceGrade = 0) => {
      const allCourseNames = grades.flatMap((grade) => [...grade.common, ...grade.designated, ...grade.electives]);
      return {
        version: 8,
        sourceFormat: "freshman-three-year-flexible",
        sourceAcademicYear: academicYear,
        sourceAdmissionYear: admissionYear,
        sourceGrade,
        sourceSheets: parsedSheets,
        fileName: file.name,
        schoolName: identity.schoolName,
        region: identity.region,
        admissionYear,
        grades,
        courseMetadata: Object.fromEntries(allCourseNames.map((course) => [curriculumCourseAliasKey(course), courseMetadata[curriculumCourseAliasKey(course)] || {}])),
        courseCount: new Set(allCourseNames.map(curriculumCourseAliasKey)).size,
        unlistedCourseCount: new Set(allCourseNames.filter((course) => !curriculumCourseReference(course)).map(curriculumCourseAliasKey)).size,
        uploadedAt
      };
    };
    const currentGrade = academicYear - identity.admissionYear + 1;
    const curricula = [makeCurriculum(parsedGrades.map((grade) => JSON.parse(JSON.stringify(grade))), identity.admissionYear, currentGrade)];
    warnings.push(`${identity.admissionYear}학년도 신입생 3개년 편제에서 1·2·3학년 과목을 모두 묶었습니다.`);
    return {
      version: 8,
      sourceFormat: "freshman-three-year-flexible",
      parseMode: "flexible-flat",
      parseWarnings: warnings,
      academicYear,
      fileName: file.name,
      schoolName: identity.schoolName,
      region: identity.region,
      curricula,
      courseCount: curricula.reduce((sum, curriculum) => sum + curriculum.courseCount, 0),
      unlistedCourseCount: curricula.reduce((sum, curriculum) => sum + curriculum.unlistedCourseCount, 0),
      uploadedAt
    };
  }

  function uniqueCourseNames(values) {
    const result = [];
    const seen = new Set();
    values.forEach((value) => {
      parseMultiValue(value).forEach((course) => {
        const canonicalName = canonicalCourseTypography(curriculumCourseReference(course)?.name || course);
        const key = curriculumCourseAliasKey(canonicalName);
        if (key && !seen.has(key)) {
          seen.add(key);
          result.push(canonicalName);
        }
      });
    });
    return result;
  }

  let hancomParserModulePromise = null;

  function workbookFromCurriculumTable(sheetName, rows, merges) {
    const sheet = typeof window.XLSX?.utils?.aoa_to_sheet === "function"
      ? window.XLSX.utils.aoa_to_sheet(rows)
      : { _matrix: rows };
    sheet["!merges"] = merges;
    return { SheetNames: [sheetName], Sheets: { [sheetName]: sheet } };
  }

  function hwpxCurriculumWorkbook(reader, expectedAdmissionYear) {
    // HWPX stores addresses and spans in child elements that some HTML exports omit.
    const parser = new DOMParser();
    const workbook = { SheetNames: [], Sheets: {} };
    const sectionPaths = reader.getSectionPathsBySpine() || Object.keys(reader.files)
      .filter((path) => /^contents\/section\d+\.xml$/iu.test(path))
      .sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
    const children = (element, name) => [...element.children].filter((child) => child.localName === name);
    const elements = (element, name) => [...element.getElementsByTagNameNS("*", name)];
    const tableAncestor = (element) => {
      for (let parent = element.parentElement; parent; parent = parent.parentElement) {
        if (parent.localName === "tbl") return parent;
      }
      return null;
    };
    const paragraphText = (paragraph) => compactText(elements(paragraph, "t")
      .filter((text) => tableAncestor(text) === tableAncestor(paragraph))
      .map((text) => text.textContent).join(""));
    let titleRows = [];
    for (const path of sectionPaths) {
      const document = parser.parseFromString(reader.getTextFile(path) || "", "application/xml");
      for (const element of elements(document, "*")) {
        if (tableAncestor(element)) continue;
        if (element.localName === "p") {
          const text = paragraphText(element);
          if (text) titleRows.push([text]);
          continue;
        }
        if (element.localName !== "tbl") continue;
        const cells = children(element, "tr").flatMap((row) => children(row, "tc"));
        if (!cells.length || cells.some((cell) => !children(cell, "cellAddr").length)) continue;
        const rows = titleRows.slice();
        if (expectedAdmissionYear && !rows.some(([value]) => /20\d{2}\s*학년도/u.test(value))) {
          rows.unshift([`${expectedAdmissionYear}학년도 신입생 3개년 교육과정 편제표`]);
        }
        const offset = rows.length;
        const merges = [];
        for (const cell of cells) {
          const [address] = children(cell, "cellAddr");
          const [span] = children(cell, "cellSpan");
          const row = Number(address.getAttribute("rowAddr"));
          const col = Number(address.getAttribute("colAddr"));
          const rowSpan = Number(span?.getAttribute("rowSpan") || 1);
          const colSpan = Number(span?.getAttribute("colSpan") || 1);
          if (![row, col, rowSpan, colSpan].every(Number.isInteger) || row < 0 || col < 0 || rowSpan < 1 || colSpan < 1
            || row + rowSpan > 10000 || col + colSpan > 200) throw new Error("한글 편제표의 셀 주소 또는 병합 범위가 올바르지 않습니다.");
          const index = offset + row;
          rows[index] ||= [];
          rows[index][col] = elements(cell, "p").filter((paragraph) => tableAncestor(paragraph) === element)
            .map(paragraphText).filter(Boolean).join(" ");
          if (rowSpan > 1 || colSpan > 1) {
            merges.push({ s: { r: index, c: col }, e: { r: index + rowSpan - 1, c: col + colSpan - 1 } });
          }
        }
        const sheetName = `한글 편제표 ${workbook.SheetNames.length + 1}`;
        const table = workbookFromCurriculumTable(sheetName, rows, merges);
        workbook.SheetNames.push(sheetName);
        workbook.Sheets[sheetName] = table.Sheets[sheetName];
        titleRows = [];
      }
    }
    return workbook.SheetNames.length ? workbook : null;
  }

  function htmlCurriculumWorkbook(html, expectedAdmissionYear = 0) {
    if (typeof DOMParser !== "function") throw new Error("한글 문서의 표 구조를 읽을 수 없는 브라우저입니다.");
    const parsedDocument = new DOMParser().parseFromString(String(html || ""), "text/html");
    const rows = [];
    const merges = [];
    const cellText = (cell) => {
      const paragraphs = [...cell.querySelectorAll("p")].map((paragraph) => compactText(paragraph.textContent)).filter(Boolean);
      return paragraphs.length > 1 ? paragraphs.join("\n") : compactText(cell.textContent);
    };
    const addParagraph = (element) => {
      const text = compactText(element.textContent);
      if (text) rows.push([text]);
    };
    parsedDocument.body.querySelectorAll("p, h1, h2, h3, h4, h5, h6, table").forEach((element) => {
      if (element.tagName !== "TABLE") {
        if (!element.closest("table")) addParagraph(element);
        return;
      }
      const tableStartRow = rows.length;
      const occupied = new Set();
      [...element.rows].forEach((tableRow, rowIndex) => {
        const targetRow = rows[tableStartRow + rowIndex] || [];
        let columnIndex = 0;
        [...tableRow.cells].forEach((cell) => {
          while (occupied.has(`${rowIndex}-${columnIndex}`)) columnIndex += 1;
          const rowSpan = Math.max(1, Number(cell.rowSpan) || 1);
          const columnSpan = Math.max(1, Number(cell.colSpan) || 1);
          targetRow[columnIndex] = cellText(cell);
          if (rowSpan > 1 || columnSpan > 1) {
            merges.push({
              s: { r: tableStartRow + rowIndex, c: columnIndex },
              e: { r: tableStartRow + rowIndex + rowSpan - 1, c: columnIndex + columnSpan - 1 }
            });
          }
          for (let rowOffset = 0; rowOffset < rowSpan; rowOffset += 1) {
            for (let columnOffset = 0; columnOffset < columnSpan; columnOffset += 1) {
              occupied.add(`${rowIndex + rowOffset}-${columnIndex + columnOffset}`);
            }
          }
          columnIndex += columnSpan;
        });
        rows[tableStartRow + rowIndex] = targetRow;
      });
      rows.push([]);
    });
    if (expectedAdmissionYear && !rows.flat().some((value) => /20\d{2}\s*학년도/u.test(compactText(value)))) {
      rows.unshift([`${expectedAdmissionYear}학년도 신입생 3개년 교육과정 편제표`]);
      merges.forEach((merge) => {
        merge.s.r += 1;
        merge.e.r += 1;
      });
    }
    if (!rows.some((row) => row.some((value) => compactText(value)))) throw new Error("한글 문서에서 편제표 내용을 찾지 못했습니다.");
    return workbookFromCurriculumTable("한글 편제표", rows, merges);
  }

  async function hancomCurriculumWorkbook(file, expectedAdmissionYear = 0) {
    let hancomParser;
    try {
      hancomParserModulePromise ||= import("./vendor/hwpxjs-0.4.0.browser.mjs");
      hancomParser = await hancomParserModulePromise;
    } catch (error) {
      hancomParserModulePromise = null;
      console.error("한글 분석 도구 로드 실패:", error);
      throw new Error("한글 분석 도구를 불러오지 못했습니다. 페이지를 새로고침한 뒤 다시 시도해 주세요.");
    }
    try {
      const originalBuffer = await file.arrayBuffer();
      const extension = String(file.name || "").split(".").pop().toLocaleLowerCase("en");
      let hwpxBuffer = originalBuffer;
      if (extension === "hwp") {
        const converted = await hancomParser.hwpToHwpx(new Uint8Array(originalBuffer), { title: file.name, creator: "선택 과목 안내 플랫폼" });
        hwpxBuffer = converted instanceof ArrayBuffer
          ? converted
          : converted.buffer.slice(converted.byteOffset, converted.byteOffset + converted.byteLength);
      }
      const reader = new hancomParser.HwpxReader();
      await reader.loadFromArrayBuffer(hwpxBuffer);
      if (reader.detectEncryption()) throw new hancomParser.HwpxEncryptedDocumentError();
      const workbook = hwpxCurriculumWorkbook(reader, expectedAdmissionYear);
      if (workbook) return workbook;
      const html = await reader.extractHtml({ renderImages: false, renderTables: true, renderStyles: false, tableHeaderFirstRow: false });
      return htmlCurriculumWorkbook(html, expectedAdmissionYear);
    } catch (error) {
      console.error("한글 편제표 분석 실패:", error);
      if (error instanceof hancomParser.HwpEncryptedError || error instanceof hancomParser.HwpxEncryptedDocumentError) {
        throw new Error("암호가 설정된 한글 파일입니다. 한글에서 암호를 해제해 저장한 뒤 다시 선택해 주세요.");
      }
      if (error instanceof hancomParser.HwpUnsupportedError) {
        throw new Error("배포용 문서 또는 지원하지 않는 한글 형식입니다. 한글에서 일반 HWPX 문서로 다시 저장해 주세요.");
      }
      if (error instanceof hancomParser.HwpInvalidFormatError || error instanceof hancomParser.InvalidHwpxFormatError) {
        throw new Error("파일 내용이 HWP 또는 HWPX 형식과 맞지 않습니다. 확장자만 바꾸지 말고 한글의 ‘다른 이름으로 저장’으로 다시 저장해 주세요.");
      }
      throw new Error("한글 문서의 편제표를 읽지 못했습니다. 한글에서 HWPX 형식으로 다시 저장한 뒤 선택해 주세요.");
    }
  }

  function curriculumFileWithAdmissionYear(file, expectedAdmissionYear) {
    if (!expectedAdmissionYear || new RegExp(`${expectedAdmissionYear}학년도.*(?:신입생|입학생)`).test(compactText(file.name))) return file;
    return {
      name: `${expectedAdmissionYear}학년도 신입생_${file.name}`,
      arrayBuffer: () => file.arrayBuffer()
    };
  }

  function validateParsedAdmissionYear(parsed, expectedAdmissionYear, originalFileName) {
    if (!expectedAdmissionYear || !parsed) return parsed;
    const curricula = Array.isArray(parsed.curricula) ? parsed.curricula : [parsed];
    const parsedYears = [...new Set(curricula.map((curriculum) => Number(curriculum?.admissionYear)).filter(Boolean))];
    if (parsedYears.some((year) => year !== Number(expectedAdmissionYear))) {
      throw new Error(`${originalFileName}은 ${parsedYears.join("·")}학년도 자료로 확인됩니다. ${expectedAdmissionYear}학년도 파일 선택란에 맞는 자료를 올려 주세요.`);
    }
    curricula.forEach((curriculum) => {
      curriculum.admissionYear = Number(expectedAdmissionYear);
      curriculum.sourceAdmissionYear = Number(expectedAdmissionYear);
      curriculum.fileName = originalFileName;
    });
    parsed.fileName = originalFileName;
    return parsed;
  }

  async function parseCurriculumFile(file, { admissionYear: expectedAdmissionYear = 0 } = {}) {
    if (!window.XLSX) throw new Error("엑셀 도구를 불러오지 못했습니다. 인터넷 연결을 확인해 주세요.");
    const extension = String(file.name || "").split(".").pop().toLocaleLowerCase("en");
    if (!CURRICULUM_FILE_EXTENSIONS.includes(extension)) throw new Error(`${CURRICULUM_FILE_FORMATS} 파일을 업로드해 주세요.`);
    let workbook;
    if (extension === "pdf") {
      const { readCurriculumPdf } = await import("./curriculum-pdf.mjs?v=20261214-1");
      const { rows, merges } = await readCurriculumPdf(file);
      workbook = workbookFromCurriculumTable("PDF 편제표", rows, merges);
    } else if (extension === "hwp" || extension === "hwpx") {
      workbook = await hancomCurriculumWorkbook(file, Number(expectedAdmissionYear));
    } else {
      workbook = window.XLSX.read(await file.arrayBuffer(), { type: "array", cellDates: true });
    }
    const fullYearCurriculum = parseSchoolFullYearCurriculumWorkbook(file, workbook);
    if (fullYearCurriculum) return validateParsedAdmissionYear(fullYearCurriculum, expectedAdmissionYear, file.name);
    const sourceFile = curriculumFileWithAdmissionYear(file, Number(expectedAdmissionYear));
    const flexibleCurriculum = parseFlexibleFlatCurriculumWorkbook(sourceFile, workbook);
    if (flexibleCurriculum) return validateParsedAdmissionYear(flexibleCurriculum, expectedAdmissionYear, file.name);
    const standardMatrix = workbook.SheetNames.includes("편제표") ? sheetMatrix(workbook, "편제표") : [];
    const standardHeaderRowIndex = standardMatrix.findIndex((row) => {
      const cells = row.map(normalizedKey);
      return ["학년", "구분", "옵션", "선택수", "과목명"].every((header) => cells.includes(normalizedKey(header)));
    });
    if (standardHeaderRowIndex < 0) {
      throw new Error("학년·학기·과목명·과목 유형·옵션·선택 수를 식별하지 못했습니다. 입학년도별 신입생 3개년 편제표인지 확인해 주세요.");
    }
    const matrix = standardMatrix;
    if (matrix.length < 5) throw new Error("편제표 시트에 학교 정보와 과목 데이터가 없습니다.");
    const headerRowIndex = standardHeaderRowIndex;
    const info = new Map();
    matrix.slice(0, headerRowIndex).forEach((row) => {
      row.forEach((cell, index) => {
        const key = normalizedKey(cell);
        if (["지역", "학교명", "입학년도"].map(normalizedKey).includes(key)) info.set(key, compactText(row[index + 1]));
      });
    });
    const identity = workbookIdentity(workbook);
    const schoolName = info.get(normalizedKey("학교명")) || identity.schoolName || "";
    const parsedRegion = info.get(normalizedKey("지역")) || "";
    const region = SCHOOL_REGIONS.includes(parsedRegion) ? parsedRegion : identity.region || "";
    const admissionYear = Number(String(info.get(normalizedKey("입학년도")) || identity.admissionYear || "").replace(/[^0-9]/g, ""));
    const headers = matrix[headerRowIndex].map((header) => normalizedKey(header));
    const columnIndex = (aliases) => headers.findIndex((header) => aliases.map(normalizedKey).includes(header));
    const gradeIndex = columnIndex(["학년"]);
    const semesterIndex = columnIndex(["학기"]);
    const typeIndex = columnIndex(["구분", "과목 구분"]);
    const optionIndex = columnIndex(["옵션", "선택군"]);
    const chooseIndex = columnIndex(["선택 수", "선택수", "택"]);
    const courseIndex = columnIndex(["과목명", "교과목명", "교과목"]);
    const missing = [[gradeIndex, "학년"], [typeIndex, "구분"], [optionIndex, "옵션"], [chooseIndex, "선택 수"], [courseIndex, "과목명"]].filter(([index]) => index < 0).map(([, name]) => name);
    if (missing.length) throw new Error(`필수 열을 찾을 수 없습니다: ${missing.join(", ")}`);
    if (!SUPPORTED_ADMISSION_YEARS.includes(admissionYear)) throw new Error(`편제표 시트 위쪽의 입학년도는 ${SUPPORTED_ADMISSION_YEARS.join("·")}년 중 하나를 입력해 주세요.`);

    const gradeMap = new Map([1, 2, 3].map((grade) => [grade, {
      grade,
      semesters: new Map([1, 2].map((semester) => [semester, {
        semester,
        common: grade === 1 ? [...FIRST_GRADE_COMMON_BY_SEMESTER[semester]] : [],
        designated: [],
        electives: [],
        optionMap: new Map()
      }]))
    }]));
    const errors = [];
    const fixedRows = new Set();
    const optionRows = new Set();
    matrix.slice(headerRowIndex + 1).forEach((row, rowIndex) => {
      const courseNames = uniqueCourseNames([row[courseIndex]]);
      if (!courseNames.length) return;
      const excelRow = headerRowIndex + rowIndex + 2;
      const grade = Number(String(row[gradeIndex]).replace(/[^0-9]/g, ""));
      const semester = semesterIndex < 0 ? 1 : Number(String(row[semesterIndex]).replace(/[^0-9]/g, ""));
      const rawType = compactText(row[typeIndex]);
      const fixedType = rawType.includes("예술") ? "예술 추가"
        : rawType.includes("학교") || rawType.includes("지정") ? "학교 지정"
          : rawType.includes("공통") ? "공통" : "";
      const type = fixedType ? "고정" : rawType.includes("선택") ? "선택" : "";
      const rawOption = compactText(row[optionIndex]);
      const optionMatch = rawOption.match(/^(?:옵션|선택군)?\s*(10|[1-9])$/);
      const optionLabel = optionMatch ? `옵션 ${Number(optionMatch[1])}` : "";
      const choose = Number(compactText(row[chooseIndex]));
      if (!gradeMap.has(grade)) errors.push(`${excelRow}행: 학년은 1, 2, 3 중 하나여야 합니다.`);
      if (![1, 2].includes(semester)) errors.push(`${excelRow}행: 학기는 1 또는 2여야 합니다.`);
      if (!type) errors.push(`${excelRow}행: 구분은 공통(기본), 예술 추가, 학교 지정 또는 선택이어야 합니다.`);
      if (rawOption && !optionLabel) errors.push(`${excelRow}행: 옵션은 옵션 1부터 옵션 10까지만 사용할 수 있습니다.`);
      if (type === "선택" && !optionLabel) errors.push(`${excelRow}행: 선택 과목에는 옵션 1부터 옵션 10까지 중 하나를 입력해 주세요.`);
      if (optionLabel && (!Number.isInteger(choose) || choose < 1 || choose > 10)) errors.push(`${excelRow}행: 옵션 과목의 선택 수를 1~10 사이 숫자로 입력해 주세요.`);
      if (fixedType === "예술 추가" && grade !== 1) errors.push(`${excelRow}행: 예술 추가 행은 1학년에서만 사용해 주세요.`);
      if (!gradeMap.has(grade) || ![1, 2].includes(semester) || !type) return;
      const target = gradeMap.get(grade).semesters.get(semester);
      if (type === "고정") {
        const fixedRowKey = `${grade}-${semester}-${fixedType}`;
        if (fixedRows.has(fixedRowKey)) errors.push(`${excelRow}행: ${grade}학년 ${semester}학기 ${fixedType} 과목은 한 행에 쉼표로 구분해 입력해 주세요.`);
        fixedRows.add(fixedRowKey);
        if (rawOption || !["", "-"].includes(compactText(row[chooseIndex]))) errors.push(`${excelRow}행: ${fixedType} 행의 옵션은 비우고 선택 수는 '-'로 표시해 주세요.`);
        if (fixedType === "공통" && grade === 1) {
          const baseKeys = new Set(FIRST_GRADE_COMMON_BY_SEMESTER[semester].map(curriculumCourseAliasKey));
          const extraBaseCourses = courseNames.filter((course) => !baseKeys.has(curriculumCourseAliasKey(course)));
          if (extraBaseCourses.length) errors.push(`${excelRow}행: 1학년 기본 공통 행에는 과목을 추가하지 말고 '${extraBaseCourses.join(", ")}'은 예술 추가 행에 입력해 주세요.`);
        }
        if (fixedType === "예술 추가") {
          const knownNonArtCourses = courseNames.filter((course) => {
            const reference = curriculumCourseReference(course);
            return reference && reference.category !== "예술";
          });
          if (knownNonArtCourses.length) errors.push(`${excelRow}행: 예술 추가 행에는 예술 교과만 입력할 수 있습니다: ${knownNonArtCourses.join(", ")}`);
        }
        target[fixedType === "공통" ? "common" : "designated"].push(...courseNames);
      }
      else {
        target.electives.push(...courseNames);
        if (optionLabel) {
          const optionRowKey = `${grade}-${semester}-${optionLabel}`;
          if (optionRows.has(optionRowKey)) errors.push(`${excelRow}행: ${grade}학년 ${semester}학기 ${optionLabel} 과목은 한 행에 쉼표로 구분해 입력해 주세요.`);
          optionRows.add(optionRowKey);
          if (!target.optionMap.has(optionLabel)) target.optionMap.set(optionLabel, { id: `semester-${semester}-option-${Number(optionMatch[1])}`, label: optionLabel, choose, courses: [], semester });
          const option = target.optionMap.get(optionLabel);
          option.courses.push(...courseNames);
        }
      }
    });

    const grades = [...gradeMap.values()].map((grade) => {
      const semesters = [...grade.semesters.values()].map((semester) => {
        const options = [...semester.optionMap.values()].map((option) => ({ ...option, courses: uniqueCourseNames(option.courses) })).sort((a, b) => Number(a.id.match(/option-(\d+)$/)?.[1] || 0) - Number(b.id.match(/option-(\d+)$/)?.[1] || 0));
        options.forEach((option) => {
          if (option.choose > option.courses.length) errors.push(`${grade.grade}학년 ${semester.semester}학기 ${option.label}: 선택 수(${option.choose})가 과목 수(${option.courses.length})보다 많습니다.`);
        });
        return { semester: semester.semester, common: uniqueCourseNames(semester.common), designated: uniqueCourseNames(semester.designated), electives: uniqueCourseNames(semester.electives), options };
      });
      return {
        grade: grade.grade,
        semesters,
        common: uniqueCourseNames(semesters.flatMap((semester) => semester.common)),
        designated: uniqueCourseNames(semesters.flatMap((semester) => semester.designated)),
        electives: uniqueCourseNames(semesters.flatMap((semester) => semester.electives)),
        options: semesters.flatMap((semester) => semester.options)
      };
    });
    const allCourseNames = grades.flatMap((grade) => [...grade.common, ...grade.designated, ...grade.electives]);
    const courseCount = new Set(allCourseNames.map(curriculumCourseAliasKey)).size;
    const unlistedCourseCount = new Set(allCourseNames.filter((course) => !curriculumCourseReference(course)).map(curriculumCourseAliasKey)).size;
    if (!courseCount) errors.push("편제표에 입력된 과목이 없습니다.");
    if (errors.length) throw new Error(errors.slice(0, 6).join("\n"));
    return validateParsedAdmissionYear({ version: 8, sourceFormat: "freshman-three-year-standard", sourceAcademicYear: currentAcademicYear(), sourceAdmissionYear: admissionYear, fileName: file.name, schoolName, region, admissionYear, grades, courseCount, unlistedCourseCount, uploadedAt: new Date().toISOString() }, expectedAdmissionYear, file.name);
  }

  function pendingCurriculumItems() {
    if (!state.pendingCurriculum) return [];
    return Array.isArray(state.pendingCurriculum.curricula) ? state.pendingCurriculum.curricula : [state.pendingCurriculum];
  }

  function linkedSchoolForCurriculum(curriculum) {
    const schoolName = normalizedKey(curriculum?.schoolName);
    const region = normalizedKey(curriculum?.region);
    if (!schoolName || !region) return null;
    return state.schools.find((school) => normalizedKey(school.name) === schoolName && normalizedKey(school.region) === region) || null;
  }

  function curriculumCopySources(curricula, targetIndex) {
    const target = curricula[targetIndex];
    if (!target) return [];
    const targetYear = Number(target.admissionYear);
    const sources = [];
    const includedYears = new Set();
    curricula.forEach((curriculum, curriculumIndex) => {
      const admissionYear = Number(curriculum.admissionYear);
      if (curriculumIndex === targetIndex || admissionYear === targetYear || !curriculum.courseCount) return;
      sources.push({ value: `pending:${curriculumIndex}`, admissionYear, label: `${admissionYear}년 입학생 · 현재 작성 중` });
      includedYears.add(admissionYear);
    });
    const school = linkedSchoolForCurriculum(target);
    (school?.admissionYears || []).forEach((admissionYearValue) => {
      const admissionYear = Number(admissionYearValue);
      if (admissionYear === targetYear || includedYears.has(admissionYear)) return;
      sources.push({ value: `published:${admissionYear}`, admissionYear, label: `${admissionYear}년 입학생 · 저장됨` });
      includedYears.add(admissionYear);
    });
    return sources.sort((a, b) => b.admissionYear - a.admissionYear);
  }

  function copyCurriculumStructure(target, source) {
    if (!target || !source || !Array.isArray(source.grades)) return false;
    target.grades = JSON.parse(JSON.stringify(source.grades));
    target.courseMetadata = JSON.parse(JSON.stringify(source.courseMetadata || {}));
    target.copiedFromAdmissionYear = Number(source.admissionYear) || null;
    target.copiedAt = new Date().toISOString();
    return true;
  }

  function resetCurriculumStructure(curriculum) {
    if (!curriculum) return false;
    curriculum.grades = [1, 2, 3].map(blankCurriculumGrade);
    curriculum.courseMetadata = {};
    curriculum.courseCount = 0;
    curriculum.unlistedCourseCount = 0;
    delete curriculum.copiedFromAdmissionYear;
    delete curriculum.copiedAt;
    return true;
  }

  function curriculumCourseGroupIndex(course, courseMetadata = {}) {
    const metadata = courseMetadata[curriculumCourseAliasKey(course)] || {};
    const reference = curriculumCourseReference(course);
    const categories = [reference?.category, metadata.category].map(normalizeCourseGroup);
    for (const category of categories) {
      const groupIndex = COURSE_GROUP_ORDER.indexOf(category);
      if (groupIndex >= 0) return groupIndex;
    }
    return inferredCourseGroupIndex(course);
  }

  function sortCurriculumCoursesByGroup(courses, courseMetadata = {}) {
    return uniqueCourseNames(courses || [])
      .map((course, originalIndex) => ({ course, originalIndex, groupIndex: curriculumCourseGroupIndex(course, courseMetadata) }))
      .sort((a, b) => a.groupIndex - b.groupIndex || a.originalIndex - b.originalIndex)
      .map(({ course }) => course);
  }

  function courseGroupOrderIndex(category) {
    const groupIndex = COURSE_GROUP_ORDER.indexOf(normalizeCourseGroup(category));
    return groupIndex < 0 ? COURSE_GROUP_ORDER.length : groupIndex;
  }

  function prepareCurriculumForEditing(curriculum) {
    const courseMetadata = curriculum.courseMetadata || {};
    curriculum.grades = (Array.isArray(curriculum.grades) ? curriculum.grades : []).map((grade) => {
      grade.semesters = (Array.isArray(grade.semesters) ? grade.semesters : []).map((semester) => {
        semester.common = sortCurriculumCoursesByGroup([...(semester.common || []), ...(semester.designated || [])], courseMetadata);
        semester.designated = [];
        semester.options = (Array.isArray(semester.options) ? semester.options : []).map((option, optionIndex) => ({
          ...option,
          id: option.id || `semester-${semester.semester}-option-${optionIndex + 1}`,
          label: compactText(option.label) || `옵션 ${optionIndex + 1}`,
          choose: Number(option.choose) || 1,
          semester: Number(semester.semester),
          courses: sortCurriculumCoursesByGroup(option.courses || [], courseMetadata)
        }));
        const optionKeys = new Set(semester.options.flatMap((option) => option.courses).map(curriculumCourseAliasKey));
        if (!Array.isArray(semester.standalone)) {
          semester.standalone = sortCurriculumCoursesByGroup(semester.electives || [], courseMetadata).filter((course) => !optionKeys.has(curriculumCourseAliasKey(course)));
        } else semester.standalone = sortCurriculumCoursesByGroup(semester.standalone, courseMetadata);
        semester.electives = sortCurriculumCoursesByGroup([...semester.standalone, ...semester.options.flatMap((option) => option.courses)], courseMetadata);
        return semester;
      }).sort((a, b) => a.semester - b.semester);
      grade.common = sortCurriculumCoursesByGroup(grade.semesters.flatMap((semester) => semester.common), courseMetadata);
      grade.designated = [];
      grade.electives = sortCurriculumCoursesByGroup(grade.semesters.flatMap((semester) => semester.electives), courseMetadata);
      grade.options = grade.semesters.flatMap((semester) => semester.options);
      return grade;
    }).sort((a, b) => a.grade - b.grade);
    const allCourseNames = curriculum.grades.flatMap((grade) => [...grade.common, ...grade.electives]);
    allCourseNames.forEach((course) => {
      if (curriculumCourseReference(course)) return;
      const metadataKey = curriculumCourseAliasKey(course);
      if (!metadataKey) return;
      const metadata = courseMetadata[metadataKey] || {};
      courseMetadata[metadataKey] = {
        ...metadata,
        category: metadata.category ? normalizeCourseGroup(metadata.category) : "기타"
      };
    });
    curriculum.courseMetadata = courseMetadata;
    curriculum.courseCount = new Set(allCourseNames.map(curriculumCourseAliasKey).filter(Boolean)).size;
    curriculum.unlistedCourseCount = new Set(allCourseNames.filter((course) => !curriculumCourseReference(course)).map(curriculumCourseAliasKey)).size;
    return curriculum;
  }

  function preparePendingCurriculumForEditing() {
    const pending = state.pendingCurriculum;
    if (!pending) return [];
    const curricula = pendingCurriculumItems().map(prepareCurriculumForEditing);
    if (Array.isArray(pending.curricula)) {
      pending.curricula = curricula;
      pending.courseCount = curricula.reduce((sum, curriculum) => sum + curriculum.courseCount, 0);
      pending.unlistedCourseCount = curricula.reduce((sum, curriculum) => sum + curriculum.unlistedCourseCount, 0);
      pending.schoolName = curricula[0]?.schoolName || pending.schoolName;
      pending.region = curricula[0]?.region || pending.region;
    }
    return curricula;
  }

  function pendingCurriculumWorkspaceSnapshot() {
    if (!state.pendingCurriculum) return null;
    const snapshot = JSON.parse(JSON.stringify(state.pendingCurriculum));
    const activeCurriculum = pendingCurriculumItems()[state.curriculumPreviewIndex];
    snapshot.lastEditedAdmissionYear = Number(activeCurriculum?.admissionYear) || null;
    return snapshot;
  }

  function curriculumEditorContext(curriculumIndex, gradeNumber, semesterNumber) {
    const curriculum = pendingCurriculumItems()[Number(curriculumIndex)];
    const grade = curriculum?.grades.find((entry) => entry.grade === Number(gradeNumber));
    const semester = grade?.semesters.find((entry) => entry.semester === Number(semesterNumber));
    return curriculum && grade && semester ? { curriculum, grade, semester } : null;
  }

  function curriculumEditorCourseList(context, lane, optionIndex) {
    if (!context) return null;
    if (lane === "common") return context.semester.common;
    if (lane === "designated") return context.semester.common;
    if (lane === "standalone") return context.semester.standalone;
    if (lane === "option") return context.semester.options[Number(optionIndex)]?.courses || null;
    return null;
  }

  function blankCurriculumGrade(grade) {
    const semesters = [1, 2].map((semester) => ({
      semester,
      common: [],
      designated: [],
      standalone: [],
      electives: [],
      options: []
    }));
    return { grade, semesters, common: [], designated: [], electives: [], options: [] };
  }

  function createBlankCurriculumImport() {
    const academicYear = currentAcademicYear();
    const schoolName = state.selectedSchool?.name || "";
    const region = state.selectedSchool?.region || "";
    const uploadedAt = new Date().toISOString();
    const curricula = SUPPORTED_ADMISSION_YEARS.map((admissionYear) => {
      const currentGrade = academicYear - admissionYear + 1;
      return {
        version: 8,
        sourceFormat: "manual",
        sourceAcademicYear: academicYear,
        sourceGrade: currentGrade,
        fileName: "직접 작성",
        schoolName,
        region,
        admissionYear,
        grades: [1, 2, 3].map(blankCurriculumGrade),
        courseMetadata: {},
        courseCount: 0,
        unlistedCourseCount: 0,
        uploadedAt
      };
    });
    return {
      version: 8,
      sourceFormat: "manual",
      parseMode: "manual",
      parseWarnings: ["빈 편제표입니다. 각 학기 영역의 ‘과목 추가’ 버튼에서 여러 과목을 한꺼번에 선택해 주세요."],
      academicYear,
      fileName: "직접 작성",
      schoolName,
      region,
      curricula,
      courseCount: 0,
      unlistedCourseCount: 0,
      uploadedAt
    };
  }

  function createStoredCurriculumImport(sourceCurriculum = state.curriculum, sourceSchool = state.selectedSchool) {
    if (!sourceCurriculum || !sourceSchool) return null;
    const curriculum = JSON.parse(JSON.stringify(sourceCurriculum));
    curriculum.version = Math.max(7, Number(curriculum.version) || 0);
    curriculum.sourceFormat = "admin-edit";
    curriculum.parseMode = "admin-edit";
    curriculum.fileName = `${sourceSchool.name} ${curriculum.admissionYear}학년도 편제표`;
    curriculum.schoolId = sourceSchool.id;
    curriculum.schoolName = sourceSchool.name;
    curriculum.region = sourceSchool.region || curriculum.region || "";
    curriculum.parseWarnings = ["현재 등록된 편제표를 불러왔습니다. 내용을 확인하고 ‘편제표 수정’을 누르면 기존 자료가 교체됩니다."];
    return curriculum;
  }

  function openSchoolAuthDialog(mode, pendingAction = "") {
    state.schoolAuthDialogMode = mode === "admin" ? "admin" : "teacher";
    state.pendingCurriculumAction = pendingAction;
    state.schoolAuthStep = 1;
    state.schoolAuthRegionOpen = false;
    state.schoolAuthUploadYear = null;
    state.uploadCurriculumDraft = null;
    if (state.schoolAuthDialogMode === "teacher") {
      resetCurriculumDraftState();
      state.schoolAuthSchoolName = state.selectedSchool?.name || "";
      state.schoolAuthRegion = state.selectedSchool?.region || "";
    }
    renderAdmin();
    requestAnimationFrame(() => root.querySelector("[data-school-auth-dialog] input")?.focus({ preventScroll: true }));
  }

  function closeSchoolAuthDialog() {
    state.schoolAuthDialogMode = "";
    state.schoolAuthStep = 1;
    state.schoolAuthRegionOpen = false;
    state.schoolAuthUploadYear = null;
    state.pendingCurriculumAction = "";
    state.uploadCurriculumDraft = null;
  }

  function applyPendingCurriculumIdentity(pending, identity = state.pendingCurriculumIdentity) {
    if (!pending || !identity) return pending;
    const schoolName = compactText(identity.schoolName);
    const region = SCHOOL_REGIONS.includes(identity.region) ? identity.region : "";
    pending.schoolName = schoolName;
    pending.region = region;
    const curricula = Array.isArray(pending.curricula) ? pending.curricula : [pending];
    curricula.filter(Boolean).forEach((curriculum) => {
      curriculum.schoolName = schoolName;
      curriculum.region = region;
    });
    return pending;
  }

  function resetCurriculumDraftState({ clearIdentity = true } = {}) {
    state.curriculumDraftId = "";
    state.curriculumDraftUpdatedAt = "";
    if (clearIdentity) state.pendingCurriculumIdentity = null;
  }

  function openStoredCurriculumDraft(draft, identity) {
    state.pendingCurriculumIdentity = { schoolName: identity.schoolName, region: identity.region };
    const storedWorkspace = JSON.parse(JSON.stringify(draft.data));
    const lastEditedAdmissionYear = Number(storedWorkspace.lastEditedAdmissionYear) || null;
    state.pendingCurriculum = applyPendingCurriculumIdentity(storedWorkspace, state.pendingCurriculumIdentity);
    state.curriculumDraftId = draft.id || "";
    state.curriculumDraftUpdatedAt = draft.updatedAt || "";
    const savedCurriculumIndex = pendingCurriculumItems().findIndex((curriculum) => Number(curriculum.admissionYear) === lastEditedAdmissionYear);
    state.curriculumPreviewIndex = savedCurriculumIndex >= 0 ? savedCurriculumIndex : 0;
    state.curriculumPreviewGradeIndex = 0;
    state.curriculumYearPickerOpen = false;
    state.curriculumRegionPickerOpen = false;
    state.curriculumCoursePicker = null;
    state.curriculumImportMessage = "마지막 임시저장본을 불러왔습니다.";
    preparePendingCurriculumForEditing();
    markPendingCurriculaSaved();
    renderAdmin();
    requestAnimationFrame(() => root.querySelector(".curriculum-preview-close")?.focus({ preventScroll: true }));
  }

  async function releaseTeacherCurriculumAccess() {
    if (state.accessRole !== "teacher" || !schoolStore?.signOut) return;
    try {
      const result = await schoolStore.signOut();
      syncSchoolState(result);
    } catch (error) {
      console.warn("편제표 등록 인증 종료 실패:", error);
    }
  }

  async function closeCurriculumPreview() {
    state.pendingCurriculum = null;
    state.curriculumPreviewIndex = 0;
    state.curriculumPreviewGradeIndex = 0;
    state.curriculumYearPickerOpen = false;
    state.curriculumRegionPickerOpen = false;
    state.curriculumCoursePicker = null;
    state.curriculumImportMessage = "";
    state.curriculumSavedFingerprints = {};
    curriculumLeaveConfirmAction = null;
    resetCurriculumDraftState();
    await releaseTeacherCurriculumAccess();
    renderAdmin();
  }

  function returnToTeacherCurriculumUpload(identity) {
    state.pendingCurriculum = null;
    state.curriculumPreviewIndex = 0;
    state.curriculumPreviewGradeIndex = 0;
    state.curriculumYearPickerOpen = false;
    state.curriculumRegionPickerOpen = false;
    state.curriculumCoursePicker = null;
    state.curriculumSavedFingerprints = {};
    state.curriculumBusy = false;
    state.schoolAuthDialogMode = "teacher";
    state.schoolAuthStep = 3;
    state.schoolAuthRegionOpen = false;
    state.pendingCurriculumAction = "upload";
    state.pendingCurriculumIdentity = { schoolName: identity.schoolName, region: identity.region };
    state.schoolAuthSchoolName = identity.schoolName;
    state.schoolAuthRegion = identity.region;
    state.schoolAuthUploadYear = null;
    state.uploadCurriculumDraft = null;
    state.curriculumImportMessage = "";
    curriculumLeaveConfirmAction = null;
    resetCurriculumDraftState({ clearIdentity: false });
    closeHeaderSchoolPicker();
    renderAdmin();
    requestAnimationFrame(() => root.querySelector("[data-upload-year-select]")?.focus({ preventScroll: true }));
  }

  function openBlankCurriculumEditor() {
    state.pendingCurriculum = applyPendingCurriculumIdentity(createBlankCurriculumImport());
    resetCurriculumDraftState({ clearIdentity: false });
    state.curriculumPreviewIndex = 0;
    state.curriculumPreviewGradeIndex = 0;
    state.curriculumYearPickerOpen = false;
    state.curriculumRegionPickerOpen = false;
    state.curriculumCoursePicker = null;
    state.curriculumImportMessage = "빈 편제표를 열었습니다. 각 영역에서 과목을 선택한 뒤 등록하세요.";
    preparePendingCurriculumForEditing();
    markPendingCurriculaSaved();
    renderAdmin();
    requestAnimationFrame(() => root.querySelector(".curriculum-preview-close")?.focus({ preventScroll: true }));
  }

  function combineFreshmanCurriculumImports(files, parsedImports) {
    const curricula = parsedImports.flatMap((parsed) => Array.isArray(parsed?.curricula) ? parsed.curricula : parsed ? [parsed] : []);
    if (curricula.length !== files.length) throw new Error("각 파일에서 하나의 신입생 입학년도 편제만 읽혀야 합니다.");
    const years = curricula.map((curriculum) => Number(curriculum.admissionYear));
    const duplicateYears = years.filter((year, index) => years.indexOf(year) !== index);
    if (duplicateYears.length) throw new Error(`${[...new Set(duplicateYears)].join("·")}학년도 신입생 파일이 중복되었습니다.`);
    curricula.forEach((curriculum) => {
      const gradeNumbers = new Set((curriculum.grades || []).map((grade) => Number(grade.grade)));
      if (![1, 2, 3].every((grade) => gradeNumbers.has(grade))) throw new Error(`${curriculum.admissionYear}학년도 신입생 파일에서 1·2·3학년 편제를 모두 찾지 못했습니다.`);
    });
    const schoolNames = [...new Set(curricula.map((curriculum) => compactText(curriculum.schoolName)).filter(Boolean))];
    if (schoolNames.length > 1) throw new Error(`서로 다른 학교 파일이 섞여 있습니다: ${schoolNames.join(", ")}`);
    const regions = [...new Set(curricula.map((curriculum) => compactText(curriculum.region)).filter(Boolean))];
    const schoolName = schoolNames[0] || "";
    const region = regions.length === 1 ? regions[0] : "";
    curricula.forEach((curriculum) => {
      curriculum.schoolName = schoolName || curriculum.schoolName;
      curriculum.region = region || curriculum.region;
      curriculum.sourceAcademicYear = currentAcademicYear();
      curriculum.sourceGrade = Math.max(1, Math.min(3, currentAcademicYear() - Number(curriculum.admissionYear) + 1));
    });
    const sorted = curricula.sort((a, b) => Number(b.admissionYear) - Number(a.admissionYear));
    return {
      version: 8,
      sourceFormat: "freshman-three-file-batch",
      parseMode: "freshman-three-file-batch",
      parseWarnings: [`${sorted.map((curriculum) => curriculum.admissionYear).join("·")}학년도 입학생의 3개년 편제표를 각각 읽었습니다.`],
      academicYear: currentAcademicYear(),
      fileName: `${files.length}개 신입생 편제표`,
      sourceFileNames: files.map((file) => file.name),
      schoolName,
      region,
      curricula: sorted,
      courseCount: sorted.reduce((sum, curriculum) => sum + Number(curriculum.courseCount || 0), 0),
      unlistedCourseCount: sorted.reduce((sum, curriculum) => sum + Number(curriculum.unlistedCourseCount || 0), 0),
      uploadedAt: new Date().toISOString()
    };
  }

  async function reviewCurriculumFiles(fileList) {
    const fileEntries = Array.from(fileList || []).map((entry) => entry?.file
      ? { file: entry.file, admissionYear: Number(entry.admissionYear) || 0 }
      : { file: entry, admissionYear: 0 });
    const files = fileEntries.map((entry) => entry.file);
    if (!files.length || files.length > SUPPORTED_ADMISSION_YEARS.length) {
      showCurriculumAlert("입학년도별 편제표를 선택해 주세요", `등록할 ${SUPPORTED_ADMISSION_YEARS.join("·")}학년도 신입생 편제표를 입학년도마다 한 개씩 선택해 주세요.`);
      resetCurriculumDraftState();
      await releaseTeacherCurriculumAccess();
      renderAdmin();
      return;
    }
    state.curriculumBusy = true;
    state.pendingCurriculum = null;
    state.curriculumPreviewIndex = 0;
    state.curriculumPreviewGradeIndex = 0;
    state.curriculumYearPickerOpen = false;
    state.curriculumRegionPickerOpen = false;
    state.curriculumCoursePicker = null;
    state.curriculumSavedFingerprints = {};
    state.curriculumImportMessage = `신입생 편제표 ${files.length}개를 입학년도별로 검증하고 있습니다.`;
    renderAdmin();
    try {
      const parsedImports = await Promise.all(fileEntries.map(({ file, admissionYear }) => parseCurriculumFile(file, { admissionYear })));
      const pending = combineFreshmanCurriculumImports(files, parsedImports);
      const selectedSchoolName = state.pendingCurriculumIdentity?.schoolName;
      if (pending.schoolName && selectedSchoolName && normalizedKey(pending.schoolName) !== normalizedKey(selectedSchoolName)) {
        throw new Error(`파일의 학교명은 ${pending.schoolName}입니다. 선택한 ${selectedSchoolName}의 편제표를 확인해 주세요.`);
      }
      state.pendingCurriculum = applyPendingCurriculumIdentity(pending);
      resetCurriculumDraftState({ clearIdentity: false });
      preparePendingCurriculumForEditing();
      state.curriculumSavedFingerprints = {};
      state.curriculumImportMessage = `검증 완료: 신입생 편제표 ${files.length}개에서 ${state.pendingCurriculum.courseCount.toLocaleString("ko-KR")}개 교과와 학년별 옵션을 확인했습니다.`;
      showToast(`신입생 편제표 ${files.length}개의 검증이 완료되었습니다.`);
    } catch (error) {
      console.error("학교 편제표 분석 실패:", error);
      state.pendingCurriculum = null;
      state.curriculumImportMessage = "";
      const libraryUnavailable = !window.XLSX || /엑셀 도구를 불러오지 못했습니다/.test(error.message || "");
      showCurriculumAlert(
        libraryUnavailable ? "엑셀 분석 도구 연결 오류" : "편제표를 확인해 주세요",
        libraryUnavailable
          ? "업로드한 편제표의 문제가 아닙니다. 엑셀 분석 도구가 아직 로드되지 않았거나 외부 CDN 연결이 차단되었습니다. 인터넷 연결을 확인하고 페이지를 새로고침한 뒤 다시 업로드해 주세요."
          : error.message || "지원하는 편제표 형식인지 확인한 뒤 다시 업로드해 주세요."
      );
      resetCurriculumDraftState();
      await releaseTeacherCurriculumAccess();
    } finally {
      state.curriculumBusy = false;
      renderAdmin();
      if (state.pendingCurriculum) requestAnimationFrame(() => root.querySelector(".curriculum-preview-close")?.focus({ preventScroll: true }));
    }
  }

  async function startPendingCurriculumAction(action, files = null) {
    if (action === "manual") {
      openBlankCurriculumEditor();
      return;
    }
    if (action === "upload" && files?.length) {
      await reviewCurriculumFiles(files);
    }
  }

  function curriculumCoursePickerCatalog() {
    const byKey = new Map();
    recommendationCourseIndex().subjects.forEach((subject) => {
      const name = canonicalCourseTypography(subject.name);
      const key = curriculumCourseAliasKey(name);
      if (!key || byKey.has(key)) return;
      const badge = courseBadge(subject.row);
      byKey.set(key, {
        key,
        name,
        category: normalizeCourseGroup(subject.category || majorSubjectGroup(name).name || "교과군 미분류"),
        type: uploadedCourseType(badge?.label) || "기타"
      });
    });
    const picker = state.curriculumCoursePicker;
    const context = picker ? curriculumEditorContext(picker.curriculumIndex, picker.grade, picker.semester) : null;
    const currentCourses = picker ? curriculumEditorCourseList(context, picker.lane, picker.optionIndex) || [] : [];
    currentCourses.forEach((course) => {
      const name = canonicalCourseTypography(course);
      const key = curriculumCourseAliasKey(name);
      if (!key || byKey.has(key)) return;
      const metadata = context?.curriculum?.courseMetadata?.[key] || {};
      byKey.set(key, {
        key,
        name,
        category: normalizeCourseGroup(metadata.category || "기타"),
        type: uploadedCourseType(metadata.type) || "기타"
      });
    });
    (picker?.customCourses || []).forEach((course) => {
      const name = compactText(course);
      const key = curriculumCourseAliasKey(name);
      if (!key || byKey.has(key)) return;
      byKey.set(key, {
        key,
        name,
        category: "기타",
        type: "기타"
      });
    });
    return [...byKey.values()].sort((a, b) => courseGroupOrderIndex(a.category) - courseGroupOrderIndex(b.category)
      || a.category.localeCompare(b.category, "ko")
      || a.name.localeCompare(b.name, "ko"));
  }

  // Excel/Hangul ranges use tabs and line breaks. Spaces inside a course name stay intact.
  function parsePastedCurriculumCourses(text) {
    const cells = [];
    let cell = "";
    let quoted = false;
    const source = String(text || "").replace(/^\uFEFF/u, "");
    const pushCell = () => {
      const name = compactText(cell);
      if (name && !/^(?:과목명|교과목명|선택\s*과목명)$/u.test(name)) cells.push(name);
      cell = "";
    };
    for (let index = 0; index < source.length; index += 1) {
      const character = source[index];
      if (character === '"' && (quoted || !cell.trim())) {
        if (quoted && source[index + 1] === '"') { cell += '"'; index += 1; }
        else quoted = !quoted;
      } else if (!quoted && /[\t\r\n,;]/u.test(character)) {
        pushCell();
      } else cell += character;
    }
    pushCell();
    return cells;
  }

  function curriculumPasteReviewEntries(names, catalog, selectedKeys = []) {
    const byKey = new Map(catalog.map((course) => [course.key, course]));
    const seen = new Set(selectedKeys);
    return names.map((value) => {
      const input = compactText(value);
      const key = curriculumCourseAliasKey(input);
      const match = byKey.get(key);
      const duplicate = Boolean(key && seen.has(key));
      if (key) seen.add(key);
      return { input, key, name: match?.name || input, matched: Boolean(match), duplicate };
    });
  }

  function curriculumPasteRowMarkup(name, index) {
    return `<div class="curriculum-paste-row" data-curriculum-paste-row="${index}">
      <label><span>${index + 1}</span><input type="text" value="${escapeHtml(name)}" data-curriculum-paste-name="${index}" aria-label="${index + 1}번째 과목명" list="curriculum-paste-catalog" autocomplete="off"></label>
      <small data-curriculum-paste-status></small>
      <button type="button" data-remove-curriculum-paste="${index}" aria-label="${index + 1}번째 과목 삭제">삭제</button>
    </div>`;
  }

  function refreshCurriculumPasteReview({ rebuildRows = false } = {}) {
    const picker = state.curriculumCoursePicker;
    const dialog = root.querySelector("[data-curriculum-paste-dialog]");
    if (!picker?.pasteReview || !dialog) return;
    const entries = curriculumPasteReviewEntries(picker.pasteReview, curriculumCoursePickerCatalog(), picker.selectedKeys);
    if (rebuildRows) dialog.querySelector(".curriculum-paste-rows").innerHTML = picker.pasteReview.map(curriculumPasteRowMarkup).join("");
    const allowCustom = picker.lane === "option" || picker.lane === "standalone";
    let unknownCount = 0;
    let newCount = 0;
    entries.forEach((entry, index) => {
      const row = dialog.querySelector(`[data-curriculum-paste-row="${index}"]`);
      const status = row.querySelector("[data-curriculum-paste-status]");
      row.classList.toggle("is-unmatched", Boolean(entry.key && !entry.matched && !entry.duplicate));
      if (!entry.key) status.textContent = "빈 항목 · 추가하지 않음";
      else if (entry.duplicate) status.textContent = "이미 선택했거나 중복된 과목 · 한 번만 추가";
      else {
        newCount += 1;
        if (!entry.matched) unknownCount += 1;
        status.textContent = entry.matched ? `연결됨 · ${entry.name}` : allowCustom ? "DB에 없는 과목 · 기타로 추가" : "DB에서 찾을 수 없음 · 수정하거나 삭제해 주세요";
      }
    });
    const blocked = !allowCustom && unknownCount > 0;
    dialog.querySelector("[data-curriculum-paste-summary]").textContent = `${entries.length}개 항목 · 새로 선택할 과목 ${newCount}개${unknownCount && allowCustom ? ` (기타 ${unknownCount}개 포함)` : ""}`;
    const confirmButton = dialog.querySelector("[data-confirm-curriculum-paste]");
    confirmButton.disabled = blocked || !newCount;
    confirmButton.textContent = `${newCount}과목 선택에 추가`;
  }

  function closeCurriculumPasteReview() {
    const dialog = root.querySelector("[data-curriculum-paste-dialog]");
    dialog?.close();
    dialog?.remove();
    if (state.curriculumCoursePicker) delete state.curriculumCoursePicker.pasteReview;
    root.querySelector("[data-curriculum-course-picker-search]")?.focus({ preventScroll: true });
  }

  function openCurriculumPasteReview(names) {
    const picker = state.curriculumCoursePicker;
    const overlay = root.querySelector("[data-curriculum-course-picker-overlay]");
    if (!picker || !overlay) return;
    clearTimeout(searchTimer);
    picker.pasteReview = names.length ? names : [""];
    const dialog = curriculumMarkupElement(`<dialog class="curriculum-paste-dialog" data-curriculum-paste-dialog aria-labelledby="curriculum-paste-title" aria-describedby="curriculum-paste-help">
      <header><div><small>PASTE & REVIEW</small><h3 id="curriculum-paste-title">붙여넣은 과목 확인</h3></div><button type="button" data-cancel-curriculum-paste aria-label="붙여넣기 닫기">×</button></header>
      <p id="curriculum-paste-help">과목명을 확인하고 수정·삭제하세요. 빠진 과목은 아래에서 추가할 수 있습니다. 중복 과목은 한 번만 선택됩니다.</p>
      <p class="curriculum-paste-summary" data-curriculum-paste-summary aria-live="polite"></p>
      <div class="curriculum-paste-rows"></div>
      <button type="button" class="curriculum-paste-add" data-add-curriculum-paste>＋ 과목명 추가</button>
      <datalist id="curriculum-paste-catalog">${curriculumCoursePickerCatalog().map((course) => `<option value="${escapeHtml(course.name)}"></option>`).join("")}</datalist>
      <footer><button type="button" class="text-action" data-cancel-curriculum-paste>취소</button><button type="button" class="primary-action" data-confirm-curriculum-paste>선택에 추가</button></footer>
    </dialog>`);
    overlay.append(dialog);
    refreshCurriculumPasteReview({ rebuildRows: true });
    dialog.addEventListener("cancel", (event) => { event.preventDefault(); closeCurriculumPasteReview(); });
    dialog.showModal();
  }

  function curriculumCoursePickerMarkup() {
    const picker = state.curriculumCoursePicker;
    if (!picker) return "";
    const catalog = curriculumCoursePickerCatalog();
    const categories = ["전체", ...new Set(catalog.map((course) => course.category))];
    const query = compactText(state.curriculumCoursePickerSearch).toLocaleLowerCase("ko");
    const selected = new Set(picker.selectedKeys || []);
    const visible = catalog.filter((course) => {
      const categoryMatch = state.curriculumCoursePickerCategory === "전체" || course.category === state.curriculumCoursePickerCategory;
      const searchMatch = !query || `${course.name} ${course.category} ${course.type}`.toLocaleLowerCase("ko").includes(query);
      return categoryMatch && searchMatch;
    });
    const typeOrder = ["공통", "일반", "진로", "융합", "전문", "기타"];
    const categoryMarkup = [...new Set(visible.map((course) => course.category))].map((category) => {
      const courses = visible.filter((course) => course.category === category);
      const typeMarkup = typeOrder.map((type) => {
        const typedCourses = courses.filter((course) => course.type === type || (type === "기타" && !typeOrder.slice(0, -1).includes(course.type)));
        if (!typedCourses.length) return "";
        return `<section class="curriculum-picker-type"><header><strong>${escapeHtml(type)}</strong><span>${typedCourses.length}과목</span></header><div>${typedCourses.map((course) => `<button type="button" class="${selected.has(course.key) ? "is-selected" : ""}" data-curriculum-picker-course="${escapeHtml(course.key)}" aria-pressed="${selected.has(course.key)}"><span>${selected.has(course.key) ? "✓" : "+"}</span><strong>${escapeHtml(course.name)}</strong></button>`).join("")}</div></section>`;
      }).join("");
      return `<article class="curriculum-picker-category"><header><h4>${escapeHtml(category)}</h4><span>${courses.length}과목</span></header>${typeMarkup}</article>`;
    }).join("");
    const customCourseMarkup = picker.lane === "standalone" || picker.lane === "option"
      ? `<section class="curriculum-picker-custom-action">
          ${picker.customEntryOpen
            ? `<form class="curriculum-picker-custom-course" data-curriculum-custom-course-form>
                <div><strong>직접 추가</strong><small>목록에 없는 과목은 ‘기타’로 분류됩니다.</small></div>
                <div><input type="text" name="customCourse" placeholder="과목명을 입력하세요" autocomplete="off" aria-label="목록에 없는 과목명"><button type="submit">저장</button><button type="button" class="curriculum-picker-custom-close" data-toggle-curriculum-custom-course>닫기</button></div>
              </form>`
            : '<button type="button" class="curriculum-picker-custom-toggle" data-toggle-curriculum-custom-course aria-expanded="false">＋ 직접 추가</button>'}
        </section>`
      : "";
    return `<div class="curriculum-course-picker-overlay" data-curriculum-course-picker-overlay>
      <section class="curriculum-course-picker ${customCourseMarkup ? "has-custom-course-entry" : ""}" role="dialog" aria-modal="true" aria-labelledby="curriculum-course-picker-title">
        <header><div><small>MULTI COURSE SELECT</small><h3 id="curriculum-course-picker-title">과목을 한꺼번에 선택하세요</h3><p>${picker.grade}학년 ${picker.semester}학기 · ${escapeHtml(picker.title)}</p></div><button type="button" data-cancel-curriculum-course-picker aria-label="과목 선택 닫기">×</button></header>
        <div class="curriculum-picker-search-area"><label class="curriculum-picker-search"><span>${icon("search")}</span><input type="search" value="${escapeHtml(state.curriculumCoursePickerSearch)}" placeholder="과목명 검색 또는 여러 과목 붙여넣기" aria-label="과목명 검색 또는 여러 과목 붙여넣기" aria-describedby="curriculum-paste-hint" data-curriculum-course-picker-search></label><p id="curriculum-paste-hint">엑셀·한글의 과목명 셀을 복사해 검색창에 붙여넣으세요. 확인 후 한꺼번에 선택할 수 있습니다.</p></div>
        <nav class="curriculum-picker-categories" aria-label="교과군 선택">${categories.map((category) => `<button type="button" class="${state.curriculumCoursePickerCategory === category ? "is-selected" : ""}" data-curriculum-course-picker-category="${escapeHtml(category)}">${escapeHtml(category)}</button>`).join("")}</nav>
        <div class="curriculum-picker-results">${categoryMarkup || '<p class="curriculum-picker-empty">조건에 맞는 과목이 없습니다.</p>'}</div>
        ${customCourseMarkup}
        <footer><span><strong>${selected.size}</strong>과목 선택됨</span><div><button type="button" class="text-action" data-cancel-curriculum-course-picker>취소</button><button type="button" class="primary-action" data-confirm-curriculum-course-picker>이 영역 선택 완료</button></div></footer>
      </section>
    </div>`;
  }

  function curriculumEditorDataAttributes(curriculumIndex, grade, semester, lane, optionIndex = "") {
    return `data-curriculum-index="${curriculumIndex}" data-curriculum-grade="${grade}" data-curriculum-semester="${semester}" data-curriculum-lane="${lane}"${optionIndex === "" ? "" : ` data-curriculum-option-index="${optionIndex}"`}`;
  }

  function curriculumEditorCourseMarkup(course, courseIndex, attributes, courseMetadata = {}) {
    const reference = curriculumCourseReference(course);
    const isUnlisted = !reference;
    const metadata = courseMetadata[curriculumCourseAliasKey(course)] || {};
    const referenceType = reference?.row ? courseBadge(reference.row)?.label : "";
    const detail = [metadata.category ? normalizeCourseGroup(metadata.category) : reference?.category, metadata.type || referenceType]
      .filter((value) => value && !(isUnlisted && value === "기타"))
      .join(" · ");
    return `<div class="curriculum-editor-course ${isUnlisted ? "is-unlisted" : ""}" draggable="true" data-curriculum-course-drag data-course-index="${courseIndex}" ${attributes} title="드래그하여 다른 영역으로 이동">
      <span class="curriculum-course-grip" aria-hidden="true">⠿</span>
      <button type="button" data-edit-curriculum-course><strong>${escapeHtml(course)}</strong></button>
      <button class="curriculum-course-meta" type="button" data-edit-curriculum-course-meta>${isUnlisted ? "기타" : ""}${isUnlisted && detail ? " · " : ""}${escapeHtml(detail || (isUnlisted ? "" : "분류 정보 확인"))}</button>
      <button class="curriculum-course-remove" type="button" data-remove-curriculum-course aria-label="${escapeHtml(course)} 삭제">×</button>
    </div>`;
  }

  function curriculumEditorLaneMarkup({ curriculumIndex, grade, semester, lane, optionIndex = "", title, pickerTitle, courses, allowAdd = true, addLabel = "과목 추가", emptyLabel = "과목을 추가하세요." }) {
    const attributes = curriculumEditorDataAttributes(curriculumIndex, grade, semester, lane, optionIndex);
    const courseMetadata = pendingCurriculumItems()[curriculumIndex]?.courseMetadata || {};
    return `<section class="curriculum-editor-lane ${lane === "option" ? "is-option" : ""}">
      <header><div>${title ? `<strong>${escapeHtml(title)}</strong>` : ""}<span>${courses.length}과목</span></div>${allowAdd ? `<button class="curriculum-add-course" type="button" data-add-curriculum-course data-curriculum-picker-title="${escapeHtml(pickerTitle || title || addLabel)}" ${attributes}>＋ ${escapeHtml(addLabel)}</button>` : ""}</header>
      <div class="curriculum-course-dropzone ${courses.length ? "" : "is-empty"}" data-curriculum-course-dropzone ${attributes}>
        ${courses.length ? courses.map((course, courseIndex) => curriculumEditorCourseMarkup(course, courseIndex, attributes, courseMetadata)).join("") : `<p>${escapeHtml(emptyLabel)}</p>`}
      </div>
    </section>`;
  }

  function curriculumOptionEditorMarkup(curriculumIndex, grade, semester, option, optionIndex) {
    const attributes = curriculumEditorDataAttributes(curriculumIndex, grade, semester, "option", optionIndex);
    return `<article class="curriculum-option-editor">
      <header>
        <label><span>옵션명</span><input type="text" value="${escapeHtml(option.label)}" data-curriculum-option-label ${attributes}></label>
        <label class="curriculum-choose-field"><span>선택 수</span><span class="curriculum-choose-input"><b>택</b><input type="number" min="1" step="1" value="${option.choose}" inputmode="numeric" data-curriculum-option-choose ${attributes}></span></label>
        <button type="button" data-remove-curriculum-option ${attributes} aria-label="${escapeHtml(option.label)} 삭제">옵션 삭제</button>
      </header>
      ${curriculumEditorLaneMarkup({ curriculumIndex, grade, semester, lane: "option", optionIndex, pickerTitle: option.label, courses: option.courses, addLabel: "선택 과목 추가", emptyLabel: "이 옵션에서 선택할 과목을 추가하세요." })}
    </article>`;
  }

  function curriculumEditorSemesterMarkup(curriculum, curriculumIndex, grade, semester) {
    const commonLane = curriculumEditorLaneMarkup({
      curriculumIndex,
      grade: grade.grade,
      semester: semester.semester,
      lane: "common",
      title: "공통·학교 지정과목",
      courses: semester.common,
      addLabel: "공통·학교 지정과목 추가",
      emptyLabel: "공통·학교 지정과목을 추가하세요."
    });
    const standaloneLane = semester.standalone.length ? curriculumEditorLaneMarkup({
      curriculumIndex,
      grade: grade.grade,
      semester: semester.semester,
      lane: "standalone",
      title: "기존 개별 선택 과목",
      courses: semester.standalone,
      allowAdd: false
    }) : "";
    const optionMarkup = semester.options.map((option, optionIndex) => curriculumOptionEditorMarkup(
      curriculumIndex,
      grade.grade,
      semester.semester,
      option,
      optionIndex
    )).join("");
    return `<article class="curriculum-semester-editor" data-curriculum-semester-editor data-curriculum-index="${curriculumIndex}" data-curriculum-grade="${grade.grade}" data-curriculum-semester="${semester.semester}">
      <header><div><small>${grade.grade}학년</small><h5>${semester.semester}학기</h5></div><span data-curriculum-semester-summary>공통·학교 지정 ${semester.common.length} · 선택 옵션 ${semester.options.length}</span></header>
      <section class="curriculum-common-section">
        <header class="curriculum-elective-heading curriculum-common-heading"><div><small>COMMON · SCHOOL DESIGNATED</small><strong>공통·학교 지정 과목</strong></div><span data-curriculum-common-summary>${semester.common.length}과목</span></header>
        ${commonLane}
      </section>
      <section class="curriculum-elective-section">
        <header class="curriculum-elective-heading"><div><small>STUDENT ELECTIVES</small><strong>선택 과목</strong></div><span data-curriculum-elective-summary>옵션 ${semester.options.length}개${semester.standalone.length ? ` · 기존 개별 ${semester.standalone.length}과목` : ""}</span></header>
        <p class="curriculum-option-guide">선택 옵션을 만든 뒤, 옵션별로 과목과 선택 수를 정하세요.</p>
        ${standaloneLane}
        <div class="curriculum-options-editor">${optionMarkup || '<p class="curriculum-no-options">아래 ‘선택 옵션 추가’로 시작하세요.</p>'}</div>
        <button class="curriculum-add-option" type="button" data-add-curriculum-option data-curriculum-index="${curriculumIndex}" data-curriculum-grade="${grade.grade}" data-curriculum-semester="${semester.semester}">＋ 선택 옵션 추가</button>
      </section>
    </article>`;
  }

  function curriculumMarkupElement(markup) {
    const template = document.createElement("template");
    template.innerHTML = String(markup || "").trim();
    return template.content.firstElementChild;
  }

  function refreshCurriculumEditorSummaries() {
    const pending = state.pendingCurriculum;
    if (!pending) return;
    const curricula = preparePendingCurriculumForEditing();
    curricula.forEach((curriculum, curriculumIndex) => {
      const gradeLabel = curriculum.grades.map((grade) => grade.grade).join("·");
      const published = linkedSchoolForCurriculum(curriculum)?.admissionYears?.map(Number).includes(Number(curriculum.admissionYear));
      const editStatus = curriculum.courseCount ? `${gradeLabel}학년 편제 작성됨` : "아직 작성하지 않음";
      const yearOptionSummary = root.querySelector(`[data-curriculum-year-option="${curriculumIndex}"] small`);
      const statusText = `${editStatus}${published ? " · 등록됨" : ""}`;
      if (yearOptionSummary) yearOptionSummary.textContent = statusText;
      if (curriculumIndex === state.curriculumPreviewIndex) {
        const currentYearSummary = root.querySelector("[data-curriculum-year-current-summary]");
        if (currentYearSummary) currentYearSummary.textContent = statusText;
      }
    });
    const activeCurriculum = curricula[state.curriculumPreviewIndex];
    const activeGrade = activeCurriculum?.grades[state.curriculumPreviewGradeIndex];
    activeCurriculum?.grades.forEach((grade, gradeIndex) => {
      const gradeSummary = root.querySelector(`[data-curriculum-preview-grade="${gradeIndex}"] [data-curriculum-grade-summary]`);
      if (gradeSummary) gradeSummary.textContent = `${grade.common.length + grade.electives.length}과목 · 옵션 ${grade.options.length}`;
    });
    const totalSummary = root.querySelector("[data-curriculum-total-summary]");
    if (totalSummary) totalSummary.textContent = `총 ${pending.courseCount.toLocaleString("ko-KR")}과목`;
    const unlistedSummary = root.querySelector("[data-curriculum-unlisted-summary]");
    if (unlistedSummary) unlistedSummary.textContent = pending.unlistedCourseCount ? `기타 ${pending.unlistedCourseCount.toLocaleString("ko-KR")}과목` : "모든 과목이 앱 DB와 연결됨";
    const cohortSummary = root.querySelector("[data-curriculum-cohort-summary]");
    if (cohortSummary && activeCurriculum) cohortSummary.textContent = `${activeCurriculum.courseCount}과목${activeCurriculum.unlistedCourseCount ? ` · 기타 ${activeCurriculum.unlistedCourseCount}` : ""}`;
    const gradeEditorSummary = root.querySelector("[data-curriculum-grade-editor-summary]");
    if (gradeEditorSummary && activeGrade) gradeEditorSummary.textContent = `${activeGrade.common.length + activeGrade.electives.length}과목 · 선택 옵션 ${activeGrade.options.length}`;
  }

  function refreshCurriculumSemesterEditor(curriculumIndex, gradeNumber, semesterNumber) {
    const normalizedCurriculumIndex = Number(curriculumIndex);
    const normalizedGrade = Number(gradeNumber);
    const normalizedSemester = Number(semesterNumber);
    const context = curriculumEditorContext(normalizedCurriculumIndex, normalizedGrade, normalizedSemester);
    const current = root.querySelector(`[data-curriculum-semester-editor][data-curriculum-index="${normalizedCurriculumIndex}"][data-curriculum-grade="${normalizedGrade}"][data-curriculum-semester="${normalizedSemester}"]`);
    if (!context || !current) return false;
    preparePendingCurriculumForEditing();
    const next = curriculumMarkupElement(curriculumEditorSemesterMarkup(context.curriculum, normalizedCurriculumIndex, context.grade, context.semester));
    if (!next) return false;
    const preview = root.querySelector(".curriculum-upload-preview");
    const scrollTop = preview?.scrollTop || 0;
    current.replaceWith(next);
    refreshCurriculumEditorSummaries();
    if (preview) preview.scrollTop = scrollTop;
    return true;
  }

  function openCurriculumCoursePickerInPlace() {
    const previewOverlay = root.querySelector("[data-curriculum-preview-overlay]");
    if (!previewOverlay || !state.curriculumCoursePicker) return false;
    previewOverlay.querySelector("[data-curriculum-course-picker-overlay]")?.remove();
    const picker = curriculumMarkupElement(curriculumCoursePickerMarkup());
    if (!picker) return false;
    previewOverlay.append(picker);
    requestAnimationFrame(() => picker.querySelector("[data-curriculum-course-picker-search]")?.focus({ preventScroll: true }));
    return true;
  }

  function refreshCurriculumCoursePickerInPlace({ focusSearch = false, focusCustom = false, resultsOnly = false, customOnly = false } = {}) {
    const current = root.querySelector("[data-curriculum-course-picker-overlay]");
    if (!current || !state.curriculumCoursePicker) return false;
    const fresh = curriculumMarkupElement(curriculumCoursePickerMarkup());
    if (!fresh) return false;
    const resultsScrollTop = current.querySelector(".curriculum-picker-results")?.scrollTop || 0;
    const selectors = customOnly
      ? [".curriculum-picker-custom-action"]
      : resultsOnly
        ? [".curriculum-picker-results"]
        : [".curriculum-picker-categories", ".curriculum-picker-results", ".curriculum-picker-custom-action", "footer"];
    selectors.forEach((selector) => {
      const oldPart = current.querySelector(selector);
      const newPart = fresh.querySelector(selector);
      if (oldPart && newPart) oldPart.replaceWith(newPart);
    });
    const results = current.querySelector(".curriculum-picker-results");
    if (results) results.scrollTop = resultsScrollTop;
    if (focusSearch) {
      const input = current.querySelector("[data-curriculum-course-picker-search]");
      if (input) {
        input.value = state.curriculumCoursePickerSearch;
        input.focus({ preventScroll: true });
        input.setSelectionRange(input.value.length, input.value.length);
      }
    }
    if (focusCustom) current.querySelector("[data-curriculum-custom-course-form] input[name='customCourse']")?.focus({ preventScroll: true });
    return true;
  }

  function closeCurriculumCoursePickerInPlace() {
    root.querySelector("[data-curriculum-course-picker-overlay]")?.remove();
    state.curriculumCoursePicker = null;
    state.curriculumCoursePickerSearch = "";
    state.curriculumCoursePickerCategory = "전체";
  }

  function refreshCurriculumPreviewSelectionInPlace({ pageChanged = false } = {}) {
    const currentOverlay = root.querySelector("[data-curriculum-preview-overlay]");
    if (!currentOverlay || !state.pendingCurriculum) return false;
    const freshOverlay = curriculumMarkupElement(curriculumPreviewMarkup());
    if (!freshOverlay) return false;
    currentOverlay.querySelector("[data-curriculum-course-picker-overlay]")?.remove();
    const preview = currentOverlay.querySelector(".curriculum-upload-preview");
    const scrollTop = preview?.scrollTop || 0;
    const selectors = pageChanged
      ? [".curriculum-year-workspace-selector", ".curriculum-current-year-panel", ".curriculum-region-field", ".curriculum-editor-cohort", ".preview-help"]
      : [".curriculum-preview-grade-pages", ".curriculum-grade-editor"];
    selectors.forEach((selector) => {
      const current = currentOverlay.querySelector(selector);
      const fresh = freshOverlay.querySelector(selector);
      if (current && fresh) current.replaceWith(fresh);
    });
    if (preview) preview.scrollTop = scrollTop;
    return true;
  }

  function validatePendingCurriculumEdits(curriculumIndexes = null) {
    const allCurricula = preparePendingCurriculumForEditing();
    const requestedIndexes = Array.isArray(curriculumIndexes) ? new Set(curriculumIndexes.map(Number)) : null;
    const curricula = requestedIndexes ? allCurricula.filter((_curriculum, index) => requestedIndexes.has(index)) : allCurricula;
    const errors = [];
    const years = new Set();
    if (!curricula.length) errors.push("등록할 입학년도 편제표를 찾지 못했습니다.");
    curricula.forEach((curriculum) => {
      if (!schoolNamePrefix(curriculum.schoolName) || !compactText(curriculum.schoolName).endsWith("고등학교")) errors.push("OO 고등학교 형식으로 작성해 주세요");
      if (!SCHOOL_REGIONS.includes(curriculum.region)) errors.push("학교 지역을 선택해 주세요.");
      if (!SUPPORTED_ADMISSION_YEARS.includes(Number(curriculum.admissionYear))) errors.push(`입학년도는 ${SUPPORTED_ADMISSION_YEARS.join("·")}년만 사용할 수 있습니다.`);
      if (allCurricula.filter((entry) => Number(entry.admissionYear) === Number(curriculum.admissionYear)).length > 1) errors.push(`${curriculum.admissionYear}년 입학생 편제표가 편집 화면에 중복되어 있습니다.`);
      if (years.has(Number(curriculum.admissionYear))) errors.push("입학년도가 서로 중복됩니다.");
      years.add(Number(curriculum.admissionYear));
      if (!curriculum.courseCount) errors.push(`${curriculum.admissionYear || "해당"}년 입학생 편제표에 과목이 없습니다. 상단의 입학년도 선택창을 확인해 주세요.`);
      curriculum.grades.forEach((grade) => grade.semesters.forEach((semester) => semester.options.forEach((option) => {
        if (!compactText(option.label)) errors.push(`${grade.grade}학년 ${semester.semester}학기 옵션명이 비어 있습니다.`);
        if (!option.courses.length) errors.push(`${curriculum.admissionYear}년 입학생 · ${grade.grade}학년 ${semester.semester}학기 · ${option.label}에 과목이 없습니다. 사용하지 않는 옵션이면 ‘옵션 삭제’를 눌러 주세요.`);
        if (!Number.isInteger(Number(option.choose)) || Number(option.choose) < 1 || Number(option.choose) > option.courses.length) {
          errors.push(`${curriculum.admissionYear}년 입학생 · ${grade.grade}학년 ${semester.semester}학기 · ${option.label}의 선택 수는 1~${option.courses.length || 1} 사이여야 합니다.`);
        }
      })));
    });
    if (errors.length) throw new Error([...new Set(errors)].slice(0, 5).map((error) => `• ${error}`).join("\n"));
    return curricula;
  }

  function curriculumPreviewMarkup() {
    const pending = state.pendingCurriculum;
    if (!pending) return "";
    const curricula = preparePendingCurriculumForEditing();
    const isBatch = curricula.length > 1;
    state.curriculumPreviewIndex = Math.max(0, Math.min(curricula.length - 1, Number(state.curriculumPreviewIndex) || 0));
    const activeCurriculum = curricula[state.curriculumPreviewIndex];
    state.curriculumPreviewGradeIndex = Math.max(0, Math.min(activeCurriculum.grades.length - 1, Number(state.curriculumPreviewGradeIndex) || 0));
    const activeGrade = activeCurriculum.grades[state.curriculumPreviewGradeIndex];
    const selectedRegion = activeCurriculum?.region || pending.region || "";
    const linkedSchool = linkedSchoolForCurriculum(activeCurriculum);
    const publishedAdmissionYears = new Set((linkedSchool?.admissionYears || []).map(Number));
    const copySources = curriculumCopySources(curricula, state.curriculumPreviewIndex);
    const copySource = copySources[0];
    const copySourceOptions = copySources.map((source, index) => `<button type="button" class="${index === 0 ? "is-selected" : ""}" data-curriculum-copy-option="${escapeHtml(source.value)}" data-source-label="${escapeHtml(source.label)}" role="option" aria-selected="${index === 0}"><span><strong>${source.admissionYear}학년도 신입생</strong><small>${source.value.startsWith("pending:") ? "현재 작성 중" : "저장됨"}</small></span></button>`).join("");
    const copyTools = `<aside class="curriculum-copy-tools">
      <div><strong>다른 입학년도 편제 불러오기</strong><small>선택한 입학년도의 1·2·3학년 전체 편제를 현재 ${activeCurriculum.admissionYear}년 입학생 편제로 복사합니다.</small></div>
      <div><div class="curriculum-year-custom-select curriculum-copy-select">
        <input type="hidden" data-curriculum-copy-source value="${escapeHtml(copySource?.value || "")}" data-source-label="${escapeHtml(copySource?.label || "")}">
        <button type="button" data-curriculum-copy-toggle aria-label="복사할 입학년도" aria-haspopup="listbox" aria-controls="curriculum-copy-options" aria-expanded="false" ${copySources.length && !state.curriculumBusy ? "" : "disabled"}><span>${copySource ? `<strong>${copySource.admissionYear}학년도 신입생</strong><small>${copySource.value.startsWith("pending:") ? "현재 작성 중" : "저장됨"}</small>` : "불러올 다른 입학년도 없음"}</span>${icon("arrow")}</button>
        <div class="curriculum-year-options" id="curriculum-copy-options" role="listbox" aria-label="복사할 입학년도" hidden>${copySourceOptions}</div>
      </div><button type="button" data-copy-curriculum-year data-curriculum-index="${state.curriculumPreviewIndex}" ${copySources.length && !state.curriculumBusy ? "" : "disabled"}>편제 불러오기</button><button class="curriculum-reset-button" type="button" data-reset-curriculum data-curriculum-index="${state.curriculumPreviewIndex}" ${activeCurriculum.courseCount && !state.curriculumBusy ? "" : "disabled"}>초기화</button></div>
    </aside>`;
    const canPublish = Boolean(state.schoolUser && state.accessRole);
    const isAdminEdit = activeCurriculum?.sourceFormat === "admin-edit" || pending?.sourceFormat === "admin-edit";
    const isManual = activeCurriculum?.sourceFormat === "manual" || pending?.sourceFormat === "manual";
    const draftDate = state.curriculumDraftUpdatedAt ? new Date(state.curriculumDraftUpdatedAt) : null;
    const draftStatus = draftDate && !Number.isNaN(draftDate.getTime())
      ? `마지막 임시저장 ${draftDate.toLocaleString("ko-KR")}`
      : "아직 임시저장하지 않았습니다.";
    const publishLabel = state.curriculumBusy ? "DB에 저장 중"
      : isAdminEdit ? "편제표 수정"
        : "편제표 등록";
    const yearOptions = curricula.map((curriculum, curriculumIndex) => {
      const gradeLabel = curriculum.grades.map((grade) => grade.grade).join("·");
      const editStatus = curriculum.courseCount ? `${gradeLabel}학년 편제 작성됨` : "아직 작성하지 않음";
      const publishStatus = publishedAdmissionYears.has(Number(curriculum.admissionYear)) ? " · 등록됨" : "";
      return `<button type="button" class="${curriculumIndex === state.curriculumPreviewIndex ? "is-selected" : ""}" data-curriculum-year-option="${curriculumIndex}" role="option" aria-selected="${curriculumIndex === state.curriculumPreviewIndex}"><span><strong>${curriculum.admissionYear}학년도 신입생</strong><small>${editStatus}${publishStatus}</small></span>${curriculumIndex === state.curriculumPreviewIndex ? icon("check") : ""}</button>`;
    }).join("");
    const activeGradeLabel = activeCurriculum.grades.map((grade) => grade.grade).join("·");
    const activeEditStatus = activeCurriculum.courseCount ? `${activeGradeLabel}학년 편제 작성됨` : "아직 작성하지 않음";
    const activePublishStatus = publishedAdmissionYears.has(Number(activeCurriculum.admissionYear)) ? " · 등록됨" : "";
    const regionOptions = SCHOOL_REGIONS.map((regionName) => `<button type="button" class="${selectedRegion === regionName ? "is-selected" : ""}" data-curriculum-region-option="${escapeHtml(regionName)}" role="option" aria-selected="${selectedRegion === regionName}">${selectedRegion === regionName ? icon("check") : ""}<span>${escapeHtml(regionName)}</span></button>`).join("");
    const gradeTabs = activeCurriculum.grades.map((grade, gradeIndex) => `<button type="button" class="${gradeIndex === state.curriculumPreviewGradeIndex ? "is-selected" : ""}" data-curriculum-preview-grade="${gradeIndex}" aria-pressed="${gradeIndex === state.curriculumPreviewGradeIndex}"><span>${grade.grade}</span><strong>${grade.grade}학년</strong><small data-curriculum-grade-summary>${grade.common.length + grade.electives.length}과목 · 옵션 ${grade.options.length}</small></button>`).join("");
    return `<div class="curriculum-preview-overlay" data-curriculum-preview-overlay>
      <section class="curriculum-upload-preview" role="dialog" aria-modal="true" aria-labelledby="curriculum-preview-title">
      <button class="curriculum-preview-close" type="button" data-clear-curriculum-preview aria-label="편제표 창 닫기">×</button>
      <header><div><small>${isAdminEdit ? "ADMIN CURRICULUM EDIT" : isManual ? "CURRICULUM EDITOR" : isBatch ? "FRESHMAN FILES REVIEW" : "UPLOAD REVIEW"}</small><h3 id="curriculum-preview-title">편제표 확인 및 수정</h3><p>공통·학교 지정과목과 선택 옵션을 입학년도·학년·학기별로 확인하세요.</p></div>${isManual ? "" : `<span>${escapeHtml(pending.fileName)}</span>`}</header>
      <div class="curriculum-editor-school-fields">
        <div class="curriculum-region-field"><span>지역</span><div class="curriculum-region-picker"><button type="button" data-curriculum-region-toggle aria-haspopup="listbox" aria-expanded="${state.curriculumRegionPickerOpen}" ${isAdminEdit ? "disabled" : ""}><span>${escapeHtml(selectedRegion || "지역을 선택하세요")}</span>${icon("arrow")}</button><div class="curriculum-region-options" role="listbox" ${state.curriculumRegionPickerOpen ? "" : "hidden"}>${regionOptions}</div></div></div>
        <label><span>학교명</span><input type="text" value="${escapeHtml(completeSchoolName(curricula[0]?.schoolName || pending.schoolName))}" placeholder="예: 우리고등학교" aria-label="학교명" data-curriculum-school-name ${isAdminEdit ? "readonly aria-readonly=\"true\"" : ""}></label>
        <div><span>${isManual ? "작성 현황" : isAdminEdit ? "등록 현황" : "파싱 현황"}</span><strong data-curriculum-total-summary>총 ${pending.courseCount.toLocaleString("ko-KR")}과목</strong><small data-curriculum-unlisted-summary>${pending.unlistedCourseCount ? `기타 ${pending.unlistedCourseCount.toLocaleString("ko-KR")}과목` : "모든 과목이 앱 DB와 연결됨"}</small></div>
      </div>
      ${isBatch ? `<section class="curriculum-year-workspace-selector" aria-label="신입생 입학년도 선택">
        <span>작업할 신입생 입학년도</span>
        <div class="curriculum-year-custom-select"><button type="button" data-curriculum-year-toggle aria-haspopup="listbox" aria-expanded="${state.curriculumYearPickerOpen}"><span><strong>${activeCurriculum.admissionYear}학년도 신입생</strong><small data-curriculum-year-current-summary>${activeEditStatus}${activePublishStatus}</small></span>${icon("arrow")}</button><div class="curriculum-year-options" role="listbox" ${state.curriculumYearPickerOpen ? "" : "hidden"}>${yearOptions}</div></div>
      </section>` : ""}
      <div class="curriculum-current-year-panel"><small>CURRENT ADMISSION YEAR</small><strong><b>${activeCurriculum.admissionYear}</b>학년도 신입생</strong><p>아래 ‘편제표 등록’은 현재 ${activeCurriculum.admissionYear}학년도 편제표 한 건만 저장합니다.</p></div>
      ${!isManual && Array.isArray(pending.parseWarnings) && pending.parseWarnings.length ? `<aside class="curriculum-parse-warning" role="status">${icon("warning")}<div><strong>유연 분석 결과를 확인하세요.</strong>${pending.parseWarnings.map((warning) => `<p>${escapeHtml(warning)}</p>`).join("")}</div></aside>` : ""}
      <div class="curriculum-editor-cohorts"><article class="curriculum-editor-cohort">
        <header><div><small>${isManual ? "1·2·3학년 전체 편제 입력" : "신입생 3개년 · 1·2·3학년 전체 편제"}</small><h4 class="curriculum-current-cohort-title"><strong>${activeCurriculum.admissionYear}학년도</strong><span>신입생 편제표</span></h4></div><span data-curriculum-cohort-summary>${activeCurriculum.courseCount}과목${activeCurriculum.unlistedCourseCount ? ` · 기타 ${activeCurriculum.unlistedCourseCount}` : ""}</span></header>
        ${copyTools}
        <nav class="curriculum-preview-grade-pages" aria-label="학년별 편제 페이지">${gradeTabs}</nav>
        <div class="curriculum-editor-grades"><section class="curriculum-grade-editor"><header><strong>${activeGrade.grade}학년 편제</strong><span data-curriculum-grade-editor-summary>${activeGrade.common.length + activeGrade.electives.length}과목 · 선택 옵션 ${activeGrade.options.length}</span></header><div>${activeGrade.semesters.map((semester) => curriculumEditorSemesterMarkup(activeCurriculum, state.curriculumPreviewIndex, activeGrade, semester)).join("")}</div></section></div>
      </article></div>
      <aside class="curriculum-editor-legend"><span><i></i> 앱 과목 안내와 연결</span><span class="is-unlisted"><i></i> 기타 · 입력명 그대로 저장</span><small>작성 중인 내용은 임시저장할 수 있으며, ‘편제표 등록’을 눌러야 학생 모의 수강신청에 공개됩니다.</small></aside>
      ${isAdminEdit ? "" : `<p class="curriculum-draft-status" data-curriculum-draft-status>${escapeHtml(draftStatus)}</p>`}
      <div class="admin-button-row"><button class="primary-action" type="button" data-publish-curriculum ${state.curriculumBusy || !canPublish ? "disabled" : ""}>${publishLabel}</button>${isAdminEdit ? "" : `<button class="secondary-action" type="button" data-save-curriculum-draft ${state.curriculumBusy || !canPublish ? "disabled" : ""}>임시저장</button>`}<button class="text-action" type="button" data-clear-curriculum-preview>취소</button></div>
      ${!canPublish ? '<small class="preview-help">등록 비밀번호를 확인하면 편제표 등록과 임시저장을 사용할 수 있습니다.</small>' : `<small class="preview-help">현재 선택한 ${activeCurriculum.admissionYear}학년도 신입생 편제표 한 건만 등록됩니다. 다른 입학년도는 위 선택창에서 열어 별도로 등록하세요.</small>`}
      </section>
      ${curriculumCoursePickerMarkup()}
    </div>`;
  }

  function visitorCountLabel(value) {
    return Math.max(0, Number(value) || 0).toLocaleString("ko-KR");
  }

  function visitorSeriesMap() {
    return new Map((state.visitorStatistics?.series || []).map((item) => [item.date, Number(item.count) || 0]));
  }

  function visitorAvailableYears() {
    const currentDate = state.visitorStatistics?.counterDate || koreaDateKey();
    const years = new Set((state.visitorStatistics?.series || []).map((item) => item.date.slice(0, 4)));
    years.add(currentDate.slice(0, 4));
    return [...years].filter((year) => /^\d{4}$/.test(year)).sort((a, b) => Number(b) - Number(a));
  }

  function visitorChartData() {
    const counts = visitorSeriesMap();
    const currentDate = state.visitorStatistics?.counterDate || koreaDateKey();
    if (state.visitorChartMode === "day") {
      const selectedMonth = /^\d{4}-\d{2}$/.test(state.visitorChartMonth)
        ? state.visitorChartMonth
        : currentDate.slice(0, 7);
      const [year, month] = selectedMonth.split("-").map(Number);
      const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
      return {
        title: `${year}년 ${month}월 일별 접속 횟수`,
        points: Array.from({ length: lastDay }, (_unused, index) => {
          const day = String(index + 1).padStart(2, "0");
          const date = `${selectedMonth}-${day}`;
          return { key: date, label: `${index + 1}일`, count: counts.get(date) || 0 };
        })
      };
    }

    if (state.visitorChartMode === "month") {
      const selectedYear = /^\d{4}$/.test(state.visitorChartYear)
        ? state.visitorChartYear
        : currentDate.slice(0, 4);
      return {
        title: `${selectedYear}년 월별 접속 횟수`,
        points: Array.from({ length: 12 }, (_unused, index) => {
          const month = String(index + 1).padStart(2, "0");
          const prefix = `${selectedYear}-${month}`;
          const count = [...counts].reduce((sum, [date, value]) => date.startsWith(prefix) ? sum + value : sum, 0);
          return { key: prefix, label: `${index + 1}월`, count };
        })
      };
    }

    const years = visitorAvailableYears().map(Number);
    const firstYear = Math.min(...years);
    const lastYear = Math.max(...years);
    return {
      title: `${firstYear}–${lastYear}년 연도별 접속 횟수`,
      points: Array.from({ length: lastYear - firstYear + 1 }, (_unused, index) => {
        const year = String(firstYear + index);
        const count = [...counts].reduce((sum, [date, value]) => date.startsWith(`${year}-`) ? sum + value : sum, 0);
        return { key: year, label: `${year}년`, count };
      })
    };
  }

  function visitorSummaryCounts() {
    const statistics = state.visitorStatistics || {};
    const currentDate = statistics.counterDate || koreaDateKey();
    const monthPrefix = currentDate.slice(0, 7);
    const yearPrefix = currentDate.slice(0, 4);
    const series = statistics.series || [];
    return {
      today: Number(statistics.todayCount) || 0,
      month: series.reduce((sum, item) => item.date.startsWith(monthPrefix) ? sum + (Number(item.count) || 0) : sum, 0),
      year: series.reduce((sum, item) => item.date.startsWith(yearPrefix) ? sum + (Number(item.count) || 0) : sum, 0),
      total: Number(statistics.totalCount) || 0
    };
  }

  async function loadAdminVisitorStatistics({ force = false } = {}) {
    if (state.accessRole !== "admin" || !schoolStore?.loadVisitorStatistics) return;
    if (state.visitorStatisticsStatus === "loading") return;
    if (!force && state.visitorStatisticsStatus === "ready" && state.visitorStatistics) return;
    state.visitorStatisticsStatus = "loading";
    state.visitorStatisticsError = "";
    if (appDataReady && state.tab === "admin") renderAdmin();
    try {
      const statistics = await schoolStore.loadVisitorStatistics();
      const firstLoad = !state.visitorStatistics;
      state.visitorStatistics = statistics;
      state.visitorStatisticsStatus = "ready";
      if (firstLoad && statistics.counterDate) {
        state.visitorChartMonth = statistics.counterDate.slice(0, 7);
        state.visitorChartYear = statistics.counterDate.slice(0, 4);
      }
    } catch (error) {
      console.error("방문 통계를 불러오지 못했습니다.", error);
      state.visitorStatisticsStatus = "error";
      state.visitorStatisticsError = error.message || "방문 통계를 불러오지 못했습니다.";
    }
    if (appDataReady && state.tab === "admin") renderAdmin();
  }

  function visitorStatisticsDashboardMarkup() {
    if (state.accessRole !== "admin") return "";
    const status = state.visitorStatisticsStatus;
    const dashboardHead = `<header class="visitor-dashboard-head"><div><p class="section-kicker">VISITOR ANALYTICS</p><h2>${icon("chart")} 접속 횟수 대시보드</h2><p>동일 사용자의 재접속과 새로고침을 포함하며, 한국 시간 기준으로 집계합니다.</p></div><button type="button" data-refresh-visitor-statistics ${status === "loading" ? "disabled" : ""}>${icon("activity")} 새로고침</button></header>`;
    if (status === "error") {
      return `<section class="visitor-dashboard admin-card" aria-labelledby="visitor-dashboard-title">${dashboardHead}<div class="visitor-dashboard-state is-error">${icon("warning")}<div><strong id="visitor-dashboard-title">통계 데이터를 불러오지 못했습니다.</strong><p>${escapeHtml(state.visitorStatisticsError)}</p><small>Supabase SQL Editor에서 <code>install-visitor-counter.sql</code> 최신 내용을 다시 실행해 주세요.</small></div><button type="button" data-refresh-visitor-statistics>다시 시도</button></div></section>`;
    }
    if (status !== "ready" || !state.visitorStatistics) {
      return `<section class="visitor-dashboard admin-card" aria-busy="true">${dashboardHead}<div class="visitor-dashboard-state">${icon("activity")}<div><strong>접속 통계를 불러오는 중입니다.</strong><p>날짜별 집계 데이터를 안전하게 확인하고 있습니다.</p></div></div></section>`;
    }

    const summary = visitorSummaryCounts();
    const chart = visitorChartData();
    const maximum = Math.max(0, ...chart.points.map((point) => point.count));
    const chartScale = Math.max(1, maximum);
    const chartWidth = state.visitorChartMode === "day"
      ? Math.max(820, chart.points.length * 31)
      : state.visitorChartMode === "month" ? 680 : Math.max(520, chart.points.length * 82);
    const bars = chart.points.map((point) => {
      const height = point.count ? Math.max(5, Math.round((point.count / chartScale) * 100)) : 2;
      return `<span class="visitor-chart-item" title="${escapeHtml(point.label)} ${visitorCountLabel(point.count)}회" aria-label="${escapeHtml(point.label)} ${visitorCountLabel(point.count)}회"><b>${visitorCountLabel(point.count)}</b><i class="visitor-chart-track"><em style="height:${height}%"></em></i><small>${escapeHtml(point.label)}</small></span>`;
    }).join("");
    const years = visitorAvailableYears();
    const yearOptions = years.map((year) => `<option value="${year}" ${state.visitorChartYear === year ? "selected" : ""}>${year}년</option>`).join("");
    const firstDate = state.visitorStatistics.series[0]?.date || state.visitorStatistics.counterDate;
    const currentMonth = state.visitorStatistics.counterDate.slice(0, 7);
    const periodControl = state.visitorChartMode === "day"
      ? `<label class="visitor-period-control"><span>조회 월</span><input type="month" data-visitor-chart-month min="${firstDate.slice(0, 7)}" max="${currentMonth}" value="${state.visitorChartMonth}"></label>`
      : state.visitorChartMode === "month"
        ? `<label class="visitor-period-control"><span>조회 연도</span><select data-visitor-chart-year>${yearOptions}</select></label>`
        : `<span class="visitor-all-period">${firstDate.replaceAll("-", ".")}부터 전체 기록</span>`;

    return `<section class="visitor-dashboard admin-card" aria-labelledby="visitor-dashboard-title">${dashboardHead}
      <div class="visitor-summary-grid">
        <article><span>${icon("calendar")}</span><small>오늘</small><strong>${visitorCountLabel(summary.today)}</strong><em>회</em></article>
        <article><span>${icon("chart")}</span><small>이번 달</small><strong>${visitorCountLabel(summary.month)}</strong><em>회</em></article>
        <article><span>${icon("activity")}</span><small>올해</small><strong>${visitorCountLabel(summary.year)}</strong><em>회</em></article>
        <article class="is-total"><span>${icon("database")}</span><small>누적</small><strong>${visitorCountLabel(summary.total)}</strong><em>회</em></article>
      </div>
      <div class="visitor-chart-toolbar">
        <div class="visitor-chart-modes" role="group" aria-label="통계 집계 단위">
          <button type="button" data-visitor-chart-mode="day" aria-pressed="${state.visitorChartMode === "day"}">일별</button>
          <button type="button" data-visitor-chart-mode="month" aria-pressed="${state.visitorChartMode === "month"}">월별</button>
          <button type="button" data-visitor-chart-mode="year" aria-pressed="${state.visitorChartMode === "year"}">연도별</button>
        </div>
        ${periodControl}
      </div>
      <div class="visitor-chart-panel">
        <header><div><small>ACCESS TREND</small><h3 id="visitor-dashboard-title">${escapeHtml(chart.title)}</h3></div><span>최고 <strong>${visitorCountLabel(maximum)}</strong>회</span></header>
        <div class="visitor-chart-scroll" tabindex="0" aria-label="${escapeHtml(chart.title)} 그래프. 가로로 스크롤하여 전체 기간을 확인할 수 있습니다.">
          <div class="visitor-chart-bars" style="width:${chartWidth}px">${bars}</div>
        </div>
      </div>
      <p class="visitor-dashboard-footnote">접속 건별 개인정보는 저장하지 않으며, 하루 한 행의 합계만 보관합니다.</p>
    </section>`;
  }

  function schoolAdminAccessMarkup() {
    if (state.accessRole === "admin") return `<div class="school-admin-access is-signed-in"><span>${icon("user")} 관리자 접속 중</span><button type="button" data-school-signout>로그아웃</button></div>`;
    return `<div class="school-admin-access"><button type="button" data-open-admin-login ${schoolStore?.isConfigured?.() ? "" : "disabled"}>${icon("user")} 관리자 로그인</button></div>`;
  }

  function schoolAuthDialogMarkup() {
    const mode = state.schoolAuthDialogMode;
    if (!mode) return "";
    const configured = Boolean(schoolStore?.isConfigured?.());
    const isAdmin = mode === "admin";
    const teacherIdentityStep = !isAdmin && state.schoolAuthStep === 2;
    const teacherUploadStep = !isAdmin && state.schoolAuthStep === 3;
    const actionLabel = state.pendingCurriculumAction === "manual" ? "직접 등록" : "신입생 편제표 업로드";
    const authSchoolName = completeSchoolName(state.schoolAuthSchoolName);
    const existingUploadSchool = [...state.schools, state.selectedSchool].filter(Boolean).find((school) => (
      normalizedKey(school.name) === normalizedKey(authSchoolName)
      && (!state.schoolAuthRegion || school.region === state.schoolAuthRegion)
    ));
    const linkedUploadYears = new Set(schoolAdmissionYears(existingUploadSchool));
    if (existingUploadSchool?.id === state.selectedSchool?.id && state.curriculum) {
      linkedUploadYears.add(Number(state.curriculum.admissionYear ?? state.curriculum.admission_year));
    }
    const uploadDraftDate = state.uploadCurriculumDraft?.updatedAt ? new Date(state.uploadCurriculumDraft.updatedAt) : null;
    const uploadDraftStatus = uploadDraftDate && !Number.isNaN(uploadDraftDate.getTime())
      ? `마지막 저장 ${uploadDraftDate.toLocaleString("ko-KR")}`
      : "저장된 마지막 작업본";
    const uploadDraftResume = state.uploadCurriculumDraft ? `<aside class="curriculum-upload-draft-resume" role="status"><div><span>임시저장본이 있습니다.</span><strong>${escapeHtml(uploadDraftStatus)}</strong><small>새 파일을 선택하거나, 저장했던 작업 화면을 그대로 이어서 편집할 수 있습니다.</small></div><button type="button" data-load-upload-curriculum-draft>${icon("download")}임시저장 불러오기</button></aside>` : "";
    const authRegionOptions = SCHOOL_REGIONS.map((regionName) => `<button type="button" class="${state.schoolAuthRegion === regionName ? "is-selected" : ""}" data-school-auth-region-option="${escapeHtml(regionName)}" role="option" aria-selected="${state.schoolAuthRegion === regionName}">${state.schoolAuthRegion === regionName ? icon("check") : ""}<span>${escapeHtml(regionName)}</span></button>`).join("");
    const teacherPasswordForm = `<form class="school-auth-form" data-teacher-password-form>
      <label><span>등록 비밀번호</span><input type="password" name="password" autocomplete="current-password" required placeholder="설정한 비밀번호"></label>
      <button class="primary-action" type="submit">비밀번호 확인 후 다음</button>
    </form>`;
    const teacherIdentityForm = `<form class="school-auth-form" data-teacher-school-form>
      <div class="school-auth-region-field"><span>지역</span><button type="button" data-school-auth-region-toggle aria-haspopup="listbox" aria-expanded="${state.schoolAuthRegionOpen}"><span>${escapeHtml(state.schoolAuthRegion || "지역을 선택하세요")}</span>${icon("arrow")}</button><input type="hidden" name="region" value="${escapeHtml(state.schoolAuthRegion)}"><div class="school-auth-region-options" role="listbox" ${state.schoolAuthRegionOpen ? "" : "hidden"}>${authRegionOptions}</div></div>
      <label><span>학교명</span><input type="text" name="schoolName" value="${escapeHtml(authSchoolName)}" autocomplete="organization" required placeholder="예: 우리고등학교" aria-label="학교명"><small>학교명 전체를 ‘OO고등학교’ 형식으로 입력해 주세요.</small></label>
      <p class="school-auth-draft-help">${state.pendingCurriculumAction === "upload" ? "다음 화면에서 업로드할 신입생 입학년도를 한 개 선택합니다." : "동일한 지역·학교명으로 저장한 작업이 있으면 마지막 임시저장본을 먼저 불러옵니다."}</p>
      <button class="primary-action" type="submit">학교 확인 후 ${actionLabel} 계속</button>
    </form>`;
    const selectedUploadYear = SUPPORTED_ADMISSION_YEARS.includes(Number(state.schoolAuthUploadYear))
      ? Number(state.schoolAuthUploadYear)
      : null;
    state.schoolAuthUploadYear = selectedUploadYear;
    const uploadYearNavigation = SUPPORTED_ADMISSION_YEARS.map((admissionYear) => {
      const isSelected = admissionYear === selectedUploadYear;
      const isLinked = linkedUploadYears.has(admissionYear);
      return `<button class="curriculum-upload-year-choice${isSelected ? " is-selected" : ""}${isLinked ? " is-linked" : ""}" type="button" value="${admissionYear}" data-upload-year-select data-upload-year-choice="${admissionYear}" data-upload-year-linked="${isLinked}" aria-pressed="${isSelected}">
        <span class="curriculum-upload-year-choice-icon">${isLinked ? icon("check") : icon("upload")}</span>
        <span class="curriculum-upload-year-choice-copy"><strong>${admissionYear}학년도 신입생</strong><small class="${isLinked ? "is-linked" : ""}" data-upload-year-status>${isLinked ? "업로드 완료" : "업로드 전"}</small></span>
        <span class="curriculum-upload-year-choice-arrow" aria-hidden="true">${icon("arrow")}</span>
      </button>`;
    }).join("");
    const uploadYearSlots = SUPPORTED_ADMISSION_YEARS.map((admissionYear) => {
      const isSelected = admissionYear === selectedUploadYear;
      const isLinked = linkedUploadYears.has(admissionYear);
      return `<article class="curriculum-year-upload-slot ${isSelected ? "is-active" : ""}" data-upload-year-slot="${admissionYear}" ${isSelected ? "" : "hidden"}>
      <header><div><small>${admissionYear} ADMISSION</small><strong>${admissionYear}학년도 신입생</strong></div></header>
      ${isLinked ? `<div class="curriculum-upload-existing"><span>${icon("check")}</span><strong>업로드 완료</strong><button type="button" data-edit-uploaded-curriculum="${admissionYear}">${icon("pen")} 편제표 수정</button></div>` : ""}
      <label class="school-auth-file"><span>${isLinked ? "새 파일로 교체" : "편제표 파일 선택"}</span><input type="file" accept="${CURRICULUM_FILE_EXTENSIONS.map((extension) => `.${extension}`).join(",")},application/pdf" data-auth-curriculum-file data-upload-admission-year="${admissionYear}"><small>${CURRICULUM_FILE_FORMATS} 중 파일 1개</small><b data-upload-file-name>선택된 파일 없음</b></label>
    </article>`;
    }).join("");
    const teacherUploadForm = `<form class="school-auth-form curriculum-year-upload-form" data-teacher-upload-form>
      ${uploadDraftResume}
      <section class="curriculum-upload-year-picker"><div><span>신입생 입학년도 선택</span><small>등록할 입학년도를 누르세요.</small></div><div role="group" aria-label="업로드할 신입생 입학년도">${uploadYearNavigation}</div></section>
      <div class="curriculum-year-upload-list">${uploadYearSlots}</div>
      <button class="primary-action" type="submit" data-upload-year-submit ${selectedUploadYear ? "disabled" : "hidden disabled"}>${selectedUploadYear ? `${selectedUploadYear}학년도 파일 확인` : "파일 확인"}</button>
    </form>`;
    const content = !configured
      ? `<div class="school-auth-unavailable">${icon("database")}<strong>Supabase 설정이 필요합니다.</strong><p><code>supabase-config.js</code>에 Project URL과 Publishable key를 먼저 입력해 주세요.</p></div>`
      : isAdmin
        ? `<form class="school-auth-form" data-admin-login-form><label><span>관리자 이메일</span><input type="email" name="email" autocomplete="username" required placeholder="admin@example.com"></label><label><span>비밀번호</span><input type="password" name="password" autocomplete="current-password" required placeholder="비밀번호"></label><button class="primary-action" type="submit">관리자 로그인</button></form>`
        : teacherUploadStep ? teacherUploadForm : teacherIdentityStep ? teacherIdentityForm : teacherPasswordForm;
    return `<div class="school-auth-overlay" data-school-auth-overlay>
      <section class="school-auth-dialog ${teacherUploadStep ? "is-upload-workspace" : ""}" data-school-auth-dialog role="dialog" aria-modal="true" aria-labelledby="school-auth-title">
        <button class="school-auth-close" type="button" data-close-school-auth-dialog aria-label="로그인 창 닫기">×</button>
        <header><span>${icon(isAdmin ? "user" : teacherUploadStep ? "upload" : "database")}</span><div><small>${isAdmin ? "ADMIN ACCESS" : teacherUploadStep ? "ADMISSION YEAR FILE · 03" : teacherIdentityStep ? "SCHOOL INFORMATION · 02" : "PASSWORD · 01"}</small><h3 id="school-auth-title">${isAdmin ? "관리자 로그인" : teacherUploadStep ? "신입생 편제표 업로드" : teacherIdentityStep ? "지역과 학교명 입력" : "등록 비밀번호 확인"}</h3><p>${isAdmin ? "연동 학교의 편제표를 열어 수정하거나 삭제할 수 있습니다." : teacherUploadStep ? `${escapeHtml(state.schoolAuthRegion)} · ${escapeHtml(authSchoolName)}` : teacherIdentityStep ? "편제표를 등록할 지역과 학교명을 입력해 주세요." : "먼저 설정한 등록 비밀번호를 입력해 주세요."}</p></div></header>
        ${content}
      </section>
    </div>`;
  }

  function renderAdmin() {
    document.body.classList.toggle("curriculum-preview-open", Boolean(state.pendingCurriculum || state.schoolAuthDialogMode));
    root.innerHTML = `
      ${renderNotices()}
      ${pageHead("데이터 연동", "입학년도별 신입생 3개년 편제표를 업로드하거나 빈 편제표에서 직접 구성합니다.", state.schools.length, "연동 학교")}
      <div class="school-integration-layout">
        <section class="admin-card school-upload-card" aria-busy="${state.curriculumBusy}">
          <div class="admin-section-head school-upload-head"><div><p class="section-kicker">SCHOOL CURRICULUM</p><h2>학교 편제표 등록</h2></div>${schoolAdminAccessMarkup()}</div>
          <div class="curriculum-entry-methods">
            <button class="curriculum-create-blank" type="button" data-create-blank-curriculum><span>${icon("pencil")}</span><strong>직접 등록</strong><small>빈 편제표에서 과목을 직접 구성합니다.</small></button>
            <button class="upload-zone curriculum-upload-zone ${state.curriculumBusy ? "is-busy" : ""}" type="button" data-request-curriculum-upload ${state.curriculumBusy ? "disabled" : ""}>
              <span class="upload-icon">${icon("upload")}</span>
              <strong>${state.curriculumBusy ? "편제표를 처리하고 있습니다" : "신입생 편제표 업로드"}</strong>
              <small>입학년도별 엑셀·한글·PDF 편제표를 등록합니다.</small>
            </button>
          </div>
          <aside class="curriculum-format-notice" role="note"><header>${icon("warning")}<strong>업로드 전 확인하세요.</strong></header><ul><li>${SUPPORTED_ADMISSION_YEARS.slice().reverse().join(", ")}학년도 중 한 입학년도의 신입생 3개년 편제표를 선택하세요.</li><li>PDF는 텍스트를 선택할 수 있는 표 문서를 사용하세요.</li><li>미리보기에서 학기별 과목과 선택 수를 확인한 뒤 등록하세요.</li></ul></aside>
          ${state.curriculumImportMessage ? `<p class="import-message ${state.pendingCurriculum ? "" : "is-error"}" role="status">${escapeHtml(state.curriculumImportMessage)}</p>` : ""}
          ${curriculumPreviewMarkup()}
        </section>
        <aside class="admin-card connected-schools-card">
          <div class="admin-section-head"><div><p class="section-kicker">CONNECTED SCHOOLS</p><h2>연동 학교 목록</h2></div><button class="connected-school-list-trigger" type="button" data-open-connected-school-list><strong>${state.schools.length.toLocaleString("ko-KR")}개 학교</strong>${icon("arrow")}</button></div>
          <div class="active-school-summary ${state.selectedSchool && state.selectedAdmissionYear ? "" : "is-empty"}"><small>${state.selectedSchool && state.selectedAdmissionYear ? `${escapeHtml(state.selectedSchool.region || "지역 정보 없음")} · ${state.selectedAdmissionYear}년 입학생` : "현재 연동 학교"}</small><strong>${state.selectedSchool && state.selectedAdmissionYear ? escapeHtml(state.selectedSchool.name) : "미선택"}</strong><span>${state.curriculum ? "편제표 연동됨" : "학교 카드에서 입학년도를 선택하면 연동됩니다."}</span>${state.accessRole === "admin" && state.selectedSchool ? `<div class="active-school-admin-actions">${state.curriculum?.id ? `<button class="school-edit-action" type="button" data-edit-curriculum>${icon("pen")} 편제표 열어 수정</button><button class="danger-action" type="button" data-delete-curriculum data-curriculum-id="${escapeHtml(state.curriculum.id)}">${state.curriculum.admissionYear}년 입학생 삭제</button>` : ""}<button class="danger-action is-school-delete" type="button" data-delete-school data-school-id="${escapeHtml(state.selectedSchool.id)}">학교 전체 데이터 삭제</button></div>` : ""}</div>
        </aside>
      </div>
      ${visitorStatisticsDashboardMarkup()}
      ${schoolAuthDialogMarkup()}`;
  }

  function render() {
    document.body.classList.toggle("curriculum-preview-open", state.tab === "admin" && Boolean(state.pendingCurriculum));
    updateChrome();
    if (state.tab === "admin") renderAdmin();
    else if (state.tab === "recommend") renderRecommend();
    else if (state.tab === "simulation") renderSimulation();
    else if (state.tab === "departments") renderView();
    else renderSubjects();
  }

  async function loadDatabase(options = {}) {
    const result = await store.loadDatabase(options);
    state.dataset = result.database;
    state.notices = result.notices;
    return result.database;
  }

  async function loadDepartmentDatabase(options = {}) {
    try {
      state.departmentDataset = await store.loadDepartmentDatabase(options);
      return state.departmentDataset;
    } catch (error) {
      console.error("학과 DB 불러오기 실패:", error);
      state.departmentDataset = { meta: {}, fields: [], departments: [] };
      state.notices.push("학과 안내 DB를 불러오지 못했습니다. data/departments.json을 확인해 주세요.");
      return state.departmentDataset;
    }
  }

  // SheetJS는 첫 행을 헤더 배열로 읽는다. 실제 값이 있는 열의 빈/중복 헤더를 구조 오류로 기록한다.
  function convertExcelToJson(workbook, sheetName) {
    const sheet = workbook.Sheets[sheetName];
    if (!sheet) throw new Error(`'${sheetName}' 시트를 찾을 수 없습니다.`);
    const matrix = window.XLSX.utils.sheet_to_json(sheet, {
      header: 1,
      defval: "",
      raw: true,
      blankrows: false
    });
    if (!matrix.length) {
      return { columns: [], entries: [], structuralErrors: ["선택한 시트가 비어 있습니다."] };
    }

    const firstRow = Array.isArray(matrix[0]) ? matrix[0] : [];
    const maxLength = matrix.reduce((maximum, row) => Math.max(maximum, Array.isArray(row) ? row.length : 0), 0);
    const activeIndexes = [];
    for (let columnIndex = 0; columnIndex < maxLength; columnIndex += 1) {
      const hasData = matrix.some((row) => !isBlank(Array.isArray(row) ? row[columnIndex] : ""));
      if (hasData) activeIndexes.push(columnIndex);
    }

    const columns = [];
    const structuralErrors = [];
    const headerCounts = new Map();
    activeIndexes.forEach((columnIndex) => {
      const header = String(firstRow[columnIndex] ?? "").replace(/^\uFEFF/, "").trim().replace(/\s+/g, " ");
      if (!header) {
        structuralErrors.push(`${columnIndex + 1}번째 열의 첫 행에 컬럼명이 없습니다.`);
        return;
      }
      const key = normalizedKey(header);
      headerCounts.set(key, (headerCounts.get(key) || 0) + 1);
      if (headerCounts.get(key) > 1) structuralErrors.push(`컬럼명 '${header}'이(가) 중복되었습니다.`);
      columns.push({ name: header, index: columnIndex });
    });

    if (!columns.length) structuralErrors.push("첫 번째 행에서 컬럼명을 찾을 수 없습니다.");
    const entries = [];
    matrix.slice(1).forEach((row, index) => {
      const data = {};
      columns.forEach(({ name, index: columnIndex }) => {
        data[name] = normalizeData(Array.isArray(row) ? row[columnIndex] : "", name);
      });
      if (Object.values(data).some((value) => !isBlank(value))) entries.push({ rowNumber: index + 2, data });
    });

    return {
      columns: columns.map(({ name }) => name),
      entries,
      structuralErrors: [...new Set(structuralErrors)]
    };
  }

  // 행 단위 오류를 Map으로 보관해 표 강조와 '오류 행만 보기'가 빠르게 동작한다.
  async function validateExcelData(converted) {
    const fatalErrors = [...converted.structuralErrors];
    const issues = [];
    const rowErrors = new Map();
    const actualRequiredColumns = {};

    Object.entries(REQUIRED_COLUMN_ALIASES).forEach(([standardName, aliases]) => {
      const actual = findColumn(converted.columns, aliases);
      actualRequiredColumns[standardName] = actual;
      if (!actual) fatalErrors.push(`필수 열 '${standardName}'을(를) 찾을 수 없습니다.`);
    });
    if (!converted.entries.length) fatalErrors.push("헤더 아래에 데이터 행이 없습니다.");

    const departmentColumn = actualRequiredColumns["학과"];
    const universityColumn = findColumn(converted.columns, COLUMN_ALIASES.university);
    const duplicateKeys = new Map();
    let emptyCells = 0;
    let duplicateRows = 0;
    let formatErrors = 0;

    function addRowError(rowNumber, message) {
      if (!rowErrors.has(rowNumber)) rowErrors.set(rowNumber, []);
      rowErrors.get(rowNumber).push(message);
      issues.push({ row: rowNumber, type: "error", message });
    }

    for (let index = 0; index < converted.entries.length; index += 1) {
      const entry = converted.entries[index];
      const row = entry.data;
      Object.entries(actualRequiredColumns).forEach(([standardName, actualColumn]) => {
        if (actualColumn && isBlank(row[actualColumn])) addRowError(entry.rowNumber, `${standardName} 값이 없습니다.`);
      });

      converted.columns.forEach((column) => {
        const value = row[column];
        if (isBlank(value)) emptyCells += 1;
        if (typeof value === "string" && /^#(REF!|VALUE!|DIV\/0!|N\/A|NAME\?|NUM!|NULL!)/i.test(value)) {
          formatErrors += 1;
          addRowError(entry.rowNumber, `${column}에 엑셀 오류 값(${value})이 있습니다.`);
        } else if (NUMERIC_COLUMNS.test(column) && !isBlank(value) && !Number.isFinite(Number(String(value).replaceAll(",", "")))) {
          formatErrors += 1;
          addRowError(entry.rowNumber, `${column} 값 '${displayValue(value)}'은(는) 숫자 형식이 아닙니다.`);
        }
      });

      if (departmentColumn && !isBlank(row[departmentColumn])) {
        const uniqueParts = universityColumn
          ? [row[universityColumn], row[departmentColumn]]
          : [row[departmentColumn]];
        const duplicateKey = uniqueParts.map((value) => normalizedKey(value)).join("::");
        if (duplicateKeys.has(duplicateKey)) {
          duplicateRows += 1;
          addRowError(entry.rowNumber, `동일한 ${universityColumn ? "대학명·학과" : "학과"} 데이터가 중복되었습니다. (최초 ${duplicateKeys.get(duplicateKey)}행)`);
        } else {
          duplicateKeys.set(duplicateKey, entry.rowNumber);
        }
      }

      // 긴 파일 검증 중 브라우저가 클릭과 화면 그리기를 처리할 시간을 준다.
      if (index > 0 && index % 2000 === 0) await new Promise((resolve) => setTimeout(resolve, 0));
    }

    if (emptyCells) issues.unshift({ row: null, type: "warning", message: `선택한 데이터 범위에 빈 셀이 ${emptyCells.toLocaleString("ko-KR")}개 있습니다.` });
    fatalErrors.forEach((message) => issues.unshift({ row: 1, type: "error", message }));
    const errorRows = rowErrors.size;
    const validEntries = converted.entries.filter((entry) => !rowErrors.has(entry.rowNumber));
    return {
      fatalErrors: [...new Set(fatalErrors)],
      issues,
      rowErrors,
      validEntries,
      canApply: !fatalErrors.length && validEntries.length > 0,
      stats: {
        totalRows: converted.entries.length,
        validRows: validEntries.length,
        errorRows,
        emptyCells,
        duplicateRows,
        formatErrors
      }
    };
  }

  async function analyzeSelectedSheet() {
    if (!state.workbook || !state.selectedSheet) return;
    state.busy = true;
    state.importStatus = "analyzing";
    state.importMessage = `'${state.selectedSheet}' 시트의 열과 데이터를 분석하고 있습니다.`;
    renderAdmin();
    await new Promise((resolve) => setTimeout(resolve, 0));

    try {
      const converted = convertExcelToJson(state.workbook, state.selectedSheet);
      state.importStatus = "validating";
      state.importMessage = `${converted.entries.length.toLocaleString("ko-KR")}개 행을 검증하고 있습니다.`;
      renderAdmin();
      await new Promise((resolve) => setTimeout(resolve, 0));
      const validation = await validateExcelData(converted);
      state.pendingImport = {
        fileName: state.pendingImport?.fileName || "업로드 파일",
        sheetName: state.selectedSheet,
        columns: converted.columns,
        entries: converted.entries,
        validation,
        previewSearch: "",
        errorOnly: false,
        previewPage: 1
      };
      state.importStatus = "ready";
      state.importMessage = validation.canApply
        ? `검증 완료: 정상 ${validation.stats.validRows.toLocaleString("ko-KR")}행을 DB에 적용할 수 있습니다.`
        : "검증 완료: 필수 구조 오류를 수정한 뒤 다시 업로드해 주세요.";
      showToast(validation.canApply ? "엑셀 검증이 완료되었습니다." : "적용을 막는 오류가 있습니다.");
    } catch (error) {
      console.error("시트 변환 또는 검증 실패:", error);
      state.pendingImport = null;
      state.importStatus = "error";
      state.importMessage = `시트를 변환하지 못했습니다. ${error.message || "엑셀 구조를 확인해 주세요."}`;
      showToast("엑셀 데이터 변환에 실패했습니다.", 4000);
    } finally {
      state.busy = false;
      renderAdmin();
    }
  }

  async function readExcelFile(file) {
    if (!file) return;
    const extension = file.name.split(".").pop()?.toLocaleLowerCase();
    if (!["xlsx", "xls"].includes(extension)) {
      state.importStatus = "error";
      state.importMessage = "엑셀 파일(.xlsx 또는 .xls)만 업로드할 수 있습니다.";
      renderAdmin();
      return;
    }
    if (!file.size) {
      state.importStatus = "error";
      state.importMessage = "파일이 비어 있습니다. 다른 엑셀 파일을 선택해 주세요.";
      renderAdmin();
      return;
    }
    if (file.size > FILE_SIZE_LIMIT) {
      state.importStatus = "error";
      state.importMessage = "100MB를 초과한 파일은 브라우저 안정성을 위해 처리하지 않습니다.";
      renderAdmin();
      return;
    }
    if (!window.XLSX) {
      state.importStatus = "error";
      state.importMessage = "SheetJS 모듈을 불러오지 못했습니다. 페이지를 새로고침해 주세요.";
      renderAdmin();
      return;
    }

    state.busy = true;
    state.importStatus = "reading";
    state.importMessage = file.size > LARGE_FILE_NOTICE
      ? "큰 파일을 읽는 중입니다. 이 탭을 닫지 말고 잠시 기다려 주세요."
      : "엑셀 파일을 안전하게 읽고 있습니다.";
    state.pendingImport = { fileName: file.name };
    // File 객체를 가진 input을 렌더링으로 제거하기 전에 먼저 바이트를 읽는다.
    // 일부 브라우저는 input이 DOM에서 사라지면 File.arrayBuffer()를 완료하지 못한다.
    const currentZone = root.querySelector("[data-upload-zone]");
    currentZone?.classList.add("is-busy");
    currentZone?.setAttribute("aria-busy", "true");
    const currentTitle = currentZone?.querySelector("strong");
    if (currentTitle) currentTitle.textContent = state.importMessage;

    try {
      const buffer = await file.arrayBuffer();
      renderAdmin();
      await new Promise((resolve) => setTimeout(resolve, 0));
      const workbook = window.XLSX.read(buffer, {
        type: "array",
        cellDates: true,
        dense: true
      });
      if (!workbook.SheetNames?.length) throw new Error("엑셀 파일에서 시트를 찾을 수 없습니다.");
      state.workbook = workbook;
      state.selectedSheet = workbook.SheetNames[0];
      state.pendingImport = { fileName: file.name };
      state.busy = false;
      await analyzeSelectedSheet();
    } catch (error) {
      console.error("SheetJS 파일 읽기 실패:", error);
      state.workbook = null;
      state.pendingImport = null;
      state.busy = false;
      state.importStatus = "error";
      state.importMessage = `파일을 읽지 못했습니다. ${error.message || "손상된 파일인지 확인해 주세요."}`;
      renderAdmin();
      showToast("엑셀 파일을 읽지 못했습니다.", 4000);
    }
  }

  function buildPendingDatabase() {
    const pending = state.pendingImport;
    if (!pending?.validation?.canApply) return null;
    return {
      meta: {
        title: "학과별 선택과목 안내",
        sourceType: "admin",
        sourceName: pending.fileName,
        sheetName: pending.sheetName,
        updatedAt: new Date().toISOString(),
        importedRows: pending.validation.stats.validRows,
        excludedRows: pending.validation.stats.errorRows
      },
      columns: [...pending.columns],
      rows: pending.validation.validEntries.map((entry) => ({ ...entry.data })),
      chatbot: state.dataset.chatbot || { keywordWeights: [], searchSettings: [] },
      sources: state.dataset.sources || []
    };
  }

  async function saveDatabase() {
    const database = buildPendingDatabase();
    if (!database) {
      showToast("검증을 통과한 데이터가 없습니다.");
      return;
    }
    const excluded = state.pendingImport.validation.stats.errorRows;
    if (excluded && !confirm(`오류 ${excluded.toLocaleString("ko-KR")}행을 제외하고 정상 데이터만 적용할까요?`)) return;
    state.busy = true;
    renderAdmin();
    try {
      state.dataset = await store.saveDatabase(database);
      state.notices = [];
      state.importMessage = "DB 적용을 완료했습니다. 조회 화면에 즉시 반영됩니다.";
      showToast(`${database.rows.length.toLocaleString("ko-KR")}개 데이터를 DB에 적용했습니다.`);
    } catch (error) {
      console.error("IndexedDB 저장 실패:", error);
      state.importMessage = `DB 저장에 실패했습니다. 브라우저 저장 공간 또는 개인정보 보호 설정을 확인해 주세요. (${error.message || "알 수 없는 오류"})`;
      state.importStatus = "error";
      showToast("브라우저 DB 저장에 실패했습니다.", 4500);
    } finally {
      state.busy = false;
      renderAdmin();
      updateChrome();
    }
  }

  function exportJson() {
    const database = buildPendingDatabase() || state.dataset;
    if (!database?.rows?.length) {
      showToast("내보낼 데이터가 없습니다.");
      return;
    }
    try {
      const json = JSON.stringify(database, null, 2);
      const blob = new Blob([json], { type: "application/json;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "database.json";
      document.body.append(anchor);
      anchor.click();
      anchor.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast("database.json 다운로드를 시작했습니다.");
    } catch (error) {
      console.error("JSON 내보내기 실패:", error);
      showToast("JSON 파일을 만들지 못했습니다.", 4000);
    }
  }

  async function resetDatabase({ clearUiSettings = true } = {}) {
    try {
      await store.deleteUploadedDatabase();
      if (clearUiSettings) {
        store.clearSettings();
        state.settings = {};
        state.simulationSubjects = [];
      }
      state.pendingImport = null;
      state.workbook = null;
      state.importStatus = "idle";
      state.importMessage = "";
      await loadDatabase({ forceDefault: true, cacheBust: true });
      render();
      showToast("브라우저 DB를 지우고 기본 DB를 불러왔습니다.");
    } catch (error) {
      console.error("DB 초기화 실패:", error);
      showToast("현재 DB를 초기화하지 못했습니다.", 4000);
    }
  }

  const DETAIL_DIALOG_MODE_CLASSES = [
    "is-course-dialog",
    "is-major-dialog",
    "is-recommend-field-dialog",
    "is-comparison-picker-dialog",
    "is-comparison-result-dialog",
    "is-department-common-dialog"
  ];

  function captureDialogParentView(courseName) {
    if (!detailDialog.open || detailDialog.classList.contains("is-course-dialog")) return null;
    const modeClasses = DETAIL_DIALOG_MODE_CLASSES.filter((className) => detailDialog.classList.contains(className));
    if (!modeClasses.length) return null;
    return {
      markup: detailContent.innerHTML,
      modeClasses,
      scrollTop: detailDialog.scrollTop || 0,
      focusCourseName: compactText(courseName),
      dialogDepartmentId: state.dialogDepartmentId,
      dialogSubjectKind: state.dialogSubjectKind,
      dialogSubjectName: state.dialogSubjectName,
      dialogBookIndex: state.dialogBookIndex,
      dialogRecordIndex: state.dialogRecordIndex,
      dialogReturnToRecommend: state.dialogReturnToRecommend,
      recommendField: state.recommendField,
      recommendDepartmentId: state.recommendDepartmentId,
      recommendSection: state.recommendSection,
      comparisonOpen: state.comparisonOpen
    };
  }

  function restoreDialogParentView() {
    const parentView = state.dialogParentView;
    if (!parentView) return false;
    state.dialogParentView = null;
    state.dialogDepartmentId = parentView.dialogDepartmentId;
    state.dialogSubjectKind = parentView.dialogSubjectKind;
    state.dialogSubjectName = parentView.dialogSubjectName;
    state.dialogBookIndex = parentView.dialogBookIndex;
    state.dialogRecordIndex = parentView.dialogRecordIndex;
    state.dialogReturnToRecommend = parentView.dialogReturnToRecommend;
    state.recommendField = parentView.recommendField;
    state.recommendDepartmentId = parentView.recommendDepartmentId;
    state.recommendSection = parentView.recommendSection;
    state.comparisonOpen = parentView.comparisonOpen;
    detailDialog.classList.remove(...DETAIL_DIALOG_MODE_CLASSES);
    detailDialog.classList.add(...parentView.modeClasses);
    detailContent.innerHTML = parentView.markup;
    requestAnimationFrame(() => {
      detailDialog.scrollTop = parentView.scrollTop;
      const returnTarget = [...detailContent.querySelectorAll("[data-major-course], [data-recommend-course]")]
        .find((element) => compactText(element.dataset.majorCourse || element.dataset.recommendCourse) === parentView.focusCourseName);
      returnTarget?.focus({ preventScroll: true });
    });
    return true;
  }

  function closeDetailDialog() {
    if (detailDialog.classList.contains("is-course-dialog") && restoreDialogParentView()) return false;
    state.dialogParentView = null;
    detailDialog.close();
    return true;
  }

  function openRecord(index, options = {}) {
    const row = state.dataset.rows[index];
    if (!row) return;
    if (!options.preserveParentView) state.dialogParentView = null;
    state.dialogRecordIndex = index;
    state.dialogDepartmentId = "";
    state.dialogBookIndex = -1;
    detailDialog.classList.remove("is-course-dialog", "is-major-dialog", "is-recommend-field-dialog", "is-comparison-picker-dialog", "is-comparison-result-dialog", "is-department-common-dialog");
    state.dialogReturnToRecommend = false;
    const courseName = valueAt(row, COLUMN_ALIASES.courseName);
    if (courseName) {
      detailDialog.classList.add("is-course-dialog");
      const description = compactText(valueAt(row, COLUMN_ALIASES.description));
      const recommendation = compactText(valueAt(row, COLUMN_ALIASES.recommendation));
      const topics = courseTopics(valueAt(row, COLUMN_ALIASES.mainContent));
      const faqs = [valueAt(row, COLUMN_ALIASES.faq1), valueAt(row, COLUMN_ALIASES.faq2)].filter((value) => compactText(value)).map(faqParts);
      const category = normalizeCourseGroup(valueAt(row, COLUMN_ALIASES.category));
      const courseType = valueAt(row, COLUMN_ALIASES.courseType);
      const series = displayValue(row["계열"]);
      const courseClass = valueAt(row, COLUMN_ALIASES.courseClass);
      const selectionType = valueAt(row, COLUMN_ALIASES.selectionType);
      const achievement = valueAt(row, COLUMN_ALIASES.achievement);
      const rankGrade = valueAt(row, COLUMN_ALIASES.rankGrade);
      const csat = valueAt(row, COLUMN_ALIASES.csat);

      detailContent.innerHTML = `
        <header class="course-dialog-head"><div><p class="dialog-kicker">COURSE GUIDE · ${escapeHtml(category || "과목 안내")}</p><h2 id="record-dialog-title">${escapeHtml(courseName)}</h2><div class="course-dialog-badges">${[courseType, series, courseClass, selectionType].filter(Boolean).map((value) => `<span>${escapeHtml(value)}</span>`).join("")}</div></div><div class="detail-print-row">${printActionMarkup("subject", index)}</div></header>
        <dl class="course-dialog-facts">
          <div><dt>성취도</dt><dd>${escapeHtml(achievement || "정보 없음")}</dd></div>
          <div><dt>석차등급</dt><dd>${escapeHtml(rankGrade || "정보 없음")}</dd></div>
          <div><dt>수능 출제 여부</dt><dd>${escapeHtml(csat || "해당 정보 없음")}</dd></div>
        </dl>
        <div class="course-dialog-sections">
          ${description ? `<section class="course-dialog-section"><h3>이 과목은 어떤 과목인가요?</h3><p>${escapeHtml(description)}</p></section>` : ""}
          ${recommendation ? `<section class="course-dialog-section is-recommendation"><h3>이 과목을 누구에게 추천하나요?</h3><p>${escapeHtml(recommendation)}</p></section>` : ""}
          ${topics.length ? `<section class="course-dialog-section"><h3>과목의 주요 내용</h3><ul>${topics.map((topic) => `<li>${escapeHtml(topic)}</li>`).join("")}</ul></section>` : ""}
          ${faqs.length ? `<section class="course-dialog-section course-dialog-faq"><h3>더 알아보기</h3>${faqs.map((faq) => `<article><h4>${escapeHtml(faq.question)}</h4><p>${escapeHtml(faq.answer)}</p></article>`).join("")}</section>` : ""}
        </div>
        ${dialogFooterMarkup()}`;
      if (!detailDialog.open) detailDialog.showModal();
      return;
    }

    const title = valueAt(row, COLUMN_ALIASES.department) || displayValue(row[state.dataset.columns[0]]) || "상세 정보";
    detailContent.innerHTML = `
      <div class="detail-print-row">${printActionMarkup("subject", index)}</div>
      <p class="dialog-kicker">DATABASE RECORD</p>
      <h2 id="record-dialog-title">${escapeHtml(title)}</h2>
      <dl class="record-detail-list">${state.dataset.columns.map((column) => `<div><dt>${escapeHtml(column)}</dt><dd>${escapeHtml(displayValue(row[column])) || '<span class="empty-cell">정보 없음</span>'}</dd></div>`).join("")}</dl>
      ${dialogFooterMarkup()}`;
    if (!detailDialog.open) detailDialog.showModal();
  }

  function openCourseGuideByName(courseName) {
    const reference = curriculumCourseReference(courseName) || recommendationCourseReferences(courseName)[0];
    if (!reference) {
      const name = canonicalCourseTypography(courseName) || "과목 안내";
      const parentView = captureDialogParentView(name);
      state.dialogParentView = parentView;
      state.dialogRecordIndex = -1;
      state.dialogDepartmentId = "";
      state.dialogBookIndex = -1;
      state.dialogReturnToRecommend = false;
      detailDialog.classList.remove(...DETAIL_DIALOG_MODE_CLASSES);
      detailDialog.classList.add("is-course-dialog");
      detailContent.innerHTML = `
        <header class="course-dialog-head"><div><p class="dialog-kicker">COURSE GUIDE</p><h2 id="record-dialog-title">${escapeHtml(name)}</h2></div></header>
        <div class="course-dialog-sections"><section class="course-dialog-section"><h3>과목 안내 정보가 아직 없습니다.</h3><p>학교 편제표에는 등록되어 있지만 과목 안내 데이터베이스에서 일치하는 과목을 찾지 못했습니다.</p></section></div>
        ${dialogFooterMarkup()}`;
      if (!detailDialog.open) detailDialog.showModal();
      detailDialog.scrollTop = 0;
      return true;
    }
    const parentView = captureDialogParentView(courseName);
    state.dialogParentView = parentView;
    openRecord(reference.index, { preserveParentView: Boolean(parentView) });
    detailDialog.scrollTop = 0;
    return true;
  }

  function printableCourseGroupsMarkup(subjects, options = {}) {
    const normalized = (subjects || []).map((subject) => typeof subject === "string" ? { name: subject } : subject).filter((subject) => compactText(subject?.name));
    const groups = groupedRecommendationSubjects(normalized);
    return groups.length ? `<div class="platform-print-course-groups">${groups.map((group) => `<section><header><span class="platform-print-course-group-title">${icon(courseGroupIcon(group.category), "platform-print-course-group-icon")}<strong>${escapeHtml(group.category === "사회(역사/도덕 포함)" ? "사회" : group.category)}</strong></span><em>${group.entries.length}과목</em></header><div>${group.entries.map((subject) => {
      const universityCount = Array.isArray(subject.universities) ? subject.universities.length : Number(subject.universityCount) || 0;
      return `<span><b>${escapeHtml(subject.name)}</b>${options.showUniversities && universityCount ? `<small>${universityCount}개 대학</small>` : ""}</span>`;
    }).join("")}</div></section>`).join("")}</div>` : '<p class="platform-print-empty">해당하는 과목이 없습니다.</p>';
  }

  function subjectPrintMarkup(index) {
    const row = state.dataset.rows[index];
    if (!row) return null;
    const courseName = compactText(valueAt(row, COLUMN_ALIASES.courseName)) || compactText(valueAt(row, COLUMN_ALIASES.department)) || "과목 상세 정보";
    const category = normalizeCourseGroup(valueAt(row, COLUMN_ALIASES.category));
    const courseType = compactText(valueAt(row, COLUMN_ALIASES.courseType));
    const courseClass = compactText(valueAt(row, COLUMN_ALIASES.courseClass));
    const selectionType = compactText(valueAt(row, COLUMN_ALIASES.selectionType));
    const description = compactText(valueAt(row, COLUMN_ALIASES.description));
    const recommendation = compactText(valueAt(row, COLUMN_ALIASES.recommendation));
    const topics = courseTopics(valueAt(row, COLUMN_ALIASES.mainContent));
    const faqs = [valueAt(row, COLUMN_ALIASES.faq1), valueAt(row, COLUMN_ALIASES.faq2)].filter((value) => compactText(value)).map(faqParts);
    const facts = [
      ["교과군", category || "정보 없음"],
      ["과목 유형", courseType || "정보 없음"],
      ["과목 구분", courseClass || "정보 없음"],
      ["성취도", compactText(valueAt(row, COLUMN_ALIASES.achievement)) || "정보 없음"],
      ["석차등급", compactText(valueAt(row, COLUMN_ALIASES.rankGrade)) || "정보 없음"],
      ["수능 출제", compactText(valueAt(row, COLUMN_ALIASES.csat)) || "정보 없음"]
    ];
    return {
      title: courseName,
      subtitle: `${category} · 2022 개정 교육과정 과목 안내`,
      body: `<section class="platform-print-detail platform-print-subject"><div class="platform-print-title"><p>COURSE GUIDE</p><h1>${escapeHtml(courseName)}</h1><div>${[courseType, courseClass, selectionType].filter(Boolean).map((value) => `<span>${escapeHtml(value)}</span>`).join("")}</div></div><dl class="platform-print-facts">${facts.map(([label, value]) => `<div><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd></div>`).join("")}</dl><div class="platform-print-detail-grid">${description ? `<section><h2>이 과목은 어떤 과목인가요?</h2><p>${escapeHtml(description)}</p></section>` : ""}${recommendation ? `<section><h2>이 과목을 누구에게 추천하나요?</h2><p>${escapeHtml(recommendation)}</p></section>` : ""}${topics.length ? `<section><h2>과목의 주요 내용</h2><ul>${topics.map((topic) => `<li>${escapeHtml(topic)}</li>`).join("")}</ul></section>` : ""}${faqs.length ? `<section><h2>더 알아보기</h2>${faqs.map((faq) => `<article><h3>${escapeHtml(faq.question)}</h3><p>${escapeHtml(faq.answer)}</p></article>`).join("")}</section>` : ""}</div></section>`
    };
  }

  function departmentPrintMarkup(id) {
    const department = departmentById(id);
    if (!department) return null;
    const visual = fieldVisual(department.field);
    const books = [...(department.recommendedBooks || [])].sort((a, b) => String(a.title || "").localeCompare(String(b.title || ""), "ko") || String(a.author || "").localeCompare(String(b.author || ""), "ko"));
    const printedBooks = books.slice(0, 8);
    const recommendedBooksMarkup = `<section class="platform-print-book-guide"><div class="platform-print-book-heading"><div class="platform-print-section-heading">${icon("book-open")}<div><small>04 · RECOMMENDED BOOKS</small><h2>권장 도서</h2></div></div><em>${books.length}</em></div>${printedBooks.length ? `<div class="platform-print-book-list">${printedBooks.map((book) => `<div><strong>${escapeHtml(book.title)}</strong><span>${escapeHtml(book.author || "저자 정보 없음")}</span>${recommendedBookUniversityBadgesMarkup(book.universities, "platform-print-book-universities")}</div>`).join("")}</div>${books.length > printedBooks.length ? `<p class="platform-print-book-more">외 ${books.length - printedBooks.length}권은 화면에서 확인할 수 있습니다.</p>` : ""}` : '<p class="platform-print-empty">등록된 권장 도서가 없습니다.</p>'}</section>`;
    return {
      title: department.name,
      subtitle: `${department.field} 분야 · 학과 안내`,
      body: `<section class="platform-print-detail platform-print-department"><div class="platform-print-title"><p>${escapeHtml(department.field.toLocaleUpperCase("ko"))} FIELD · DEPARTMENT GUIDE</p><h1><span class="platform-print-title-icon" style="--print-field-accent:${visual.accent}; --print-field-soft:${visual.soft}">${icon(visual.icon)}</span>${escapeHtml(department.name)}</h1></div><div class="platform-print-guide-grid">${department.guide?.overview ? `<section><small>01 · OVERVIEW</small><h2>학과 개요</h2><p>${escapeHtml(department.guide.overview)}</p></section>` : ""}${department.guide?.aptitude ? `<section><small>02 · APTITUDE</small><h2>흥미와 적성</h2><p>${escapeHtml(department.guide.aptitude)}</p></section>` : ""}${department.guide?.careers ? `<section><small>03 · CAREER</small><h2>졸업 후 진출 분야</h2><p class="platform-print-careers career-guide-lines">${careerGuideMarkup(department.guide.careers)}</p></section>` : ""}${recommendedBooksMarkup}</div><section class="platform-print-course-section"><header><div class="platform-print-section-heading">${icon("book")}<div><small>RELATED COURSES</small><h2>관련 과목</h2></div></div><em>${department.relatedSubjects.length}</em></header>${printableCourseGroupsMarkup(department.relatedSubjects)}</section>${department.reflectedSubjects.length ? `<section class="platform-print-course-section is-reflected"><header><div class="platform-print-section-heading is-reflected">${icon("solid-star")}<div><small>ADMISSION REFLECTION</small><h2>반영 과목</h2></div></div><em>${department.reflectedSubjects.length}</em></header>${printableCourseGroupsMarkup(department.reflectedSubjects, { showUniversities: true })}</section>` : ""}${department.scienceRecommendedSubjects.length ? `<section class="platform-print-course-section is-science"><header><div class="platform-print-section-heading is-science">${icon("flask")}<div><small>SCIENCE RECOMMENDATION</small><h2>과학 권장 과목</h2></div></div><em>${department.scienceRecommendedSubjects.length}</em></header>${printableCourseGroupsMarkup(department.scienceRecommendedSubjects, { showUniversities: true })}</section>` : ""}<p class="platform-print-note">권장 도서와 대학별 반영·권장 정보는 제공된 엑셀 DB를 기준으로 표시합니다.</p></section>`
    };
  }

  function recommendationPrintMarkup() {
    const groups = recommendFinalGroups();
    const departments = selectedRecommendDepartments();
    const total = new Set(groups.flatMap((group) => group.entries.map((entry) => entry.key))).size;
    return {
      title: "나만의 과목 추천 결과",
      subtitle: `${state.recommendField || "관심 분야"} · 추천 ${total}과목`,
      body: `<section class="platform-print-detail platform-print-recommendation"><div class="platform-print-title"><p>MY COURSE RECOMMENDATION</p><h1>나만의 과목 추천 결과</h1></div><div class="platform-print-choice-summary"><span><small>관심 분야</small><strong>${escapeHtml(state.recommendField || "선택 안 함")}</strong></span><span><small>관심 학과</small><strong>${escapeHtml(departments.map((department) => department.name).join(" · ") || "선택 안 함")}</strong></span><span><small>관심 키워드</small><strong>${state.recommendKeywords.length ? state.recommendKeywords.map((keyword) => `#${escapeHtml(keyword)}`).join(" ") : "입력하지 않음"}</strong></span></div><div class="platform-print-recommendation-groups">${groups.map((group, index) => `<section><header><b class="platform-print-priority-order">${String(index + 1).padStart(2, "0")}</b><span class="platform-print-priority-icon">${icon(group.iconName)}</span><div><small>PRIORITY</small><h2>${escapeHtml(group.label)}</h2><p>${escapeHtml(group.description)}</p></div><em>${group.entries.length}</em></header>${printableCourseGroupsMarkup(group.entries)}</section>`).join("")}</div><aside class="platform-print-warning">${icon("warning")}<strong>과목 추천은 정답이 아닙니다. 꼭 담임 선생님과 검토하세요.</strong></aside></section>`
    };
  }

  function simulationValidationPrintPageMarkup() {
    const validation = simulationDepartmentCourseSets();
    if (!validation) return "";
    return `<section class="platform-print-simulation-validation-page">
      <header class="platform-print-simulation-validation-context"><div><small>MY COURSE PLAN · DEPARTMENT CHECK</small><strong>${escapeHtml(state.selectedSchool?.name || "학교")} 학과 검증 결과</strong></div><span>${escapeHtml(state.selectedAdmissionYear || state.curriculum?.admissionYear || "-")}학년도 입학생 기준</span></header>
      ${simulationDepartmentValidationMarkup({ print: true })}
    </section>`;
  }

  function ensurePlatformPrintRoot() {
    let printRoot = document.querySelector("[data-platform-print-root]");
    if (!printRoot) {
      printRoot = document.createElement("div");
      printRoot.className = "platform-print-root";
      printRoot.dataset.platformPrintRoot = "";
      document.body.append(printRoot);
    }
    return printRoot;
  }

  function platformPrintDocumentMarkup(documentData) {
    const isSimulation = documentData.kind === "simulation";
    const pages = Array.isArray(documentData.pages) && documentData.pages.length
      ? documentData.pages
      : [{ body: documentData.body }];
    return pages.map((page, index) => {
      const brand = isSimulation ? "" : `<header class="platform-print-brand"><div><span>${icon("school")}</span><strong>선택 과목 안내 플랫폼</strong></div><div><b>${escapeHtml(documentData.title)}</b><small>${escapeHtml(documentData.subtitle || "")}</small></div></header>`;
      const footer = isSimulation ? "" : `<footer class="platform-print-footer"><span>선택 과목 안내 플랫폼</span><small>${new Intl.DateTimeFormat("ko-KR", { dateStyle: "long" }).format(new Date())}</small></footer>`;
      const pageClass = page.className ? ` ${page.className}` : "";
      return inlinePrintIconUses(`<article class="platform-print-document ${isSimulation ? "is-simulation-print" : ""}${pageClass}" data-platform-print-page="${index + 1}">${brand}${page.body}${footer}</article>`);
    }).join("");
  }

  function fitDepartmentCareerToPrintArea(printDocument) {
    const careers = printDocument?.querySelector(".platform-print-careers");
    const careerSection = careers?.closest("section");
    const guideGrid = careerSection?.parentElement;
    if (!careers || !careerSection || !guideGrid?.classList.contains("platform-print-guide-grid")) {
      return { truncated: false, lineLimit: 0 };
    }

    careers.classList.remove("is-truncated");
    careers.style.removeProperty("-webkit-line-clamp");
    const sections = [...guideGrid.children].filter((element) => element.matches("section"));
    const careerIndex = sections.indexOf(careerSection);
    const companionIndex = careerIndex % 2 === 0 ? careerIndex + 1 : careerIndex - 1;
    const companion = sections[companionIndex];
    if (!companion) return { truncated: false, lineLimit: 0 };

    const previousAlignItems = guideGrid.style.alignItems;
    guideGrid.style.alignItems = "start";
    const sectionBounds = careerSection.getBoundingClientRect();
    const careerBounds = careers.getBoundingClientRect();
    const sectionStyle = getComputedStyle(careerSection);
    const careerStyle = getComputedStyle(careers);
    const lineHeight = parseFloat(careerStyle.lineHeight) || 1;
    const availableHeight = Math.max(
      lineHeight,
      companion.getBoundingClientRect().height
        - (careerBounds.top - sectionBounds.top)
        - (parseFloat(sectionStyle.paddingBottom) || 0)
    );
    const naturalHeight = careers.scrollHeight;
    const lineLimit = Math.max(1, Math.floor((availableHeight + 0.5) / lineHeight) + 1);
    guideGrid.style.alignItems = previousAlignItems;

    const truncated = naturalHeight > availableHeight + 0.5;
    if (truncated) {
      careers.classList.add("is-truncated");
      careers.style.webkitLineClamp = String(lineLimit);
    }
    return { truncated, lineLimit };
  }

  function platformExportFileName(title, extension) {
    const safeTitle = compactText(title).replace(/[\\/:*?"<>|]/g, "-").replace(/\.+$/g, "").slice(0, 70) || "선택-과목-안내";
    const now = new Date();
    const date = [now.getFullYear(), String(now.getMonth() + 1).padStart(2, "0"), String(now.getDate()).padStart(2, "0")].join("-");
    return `${safeTitle}-${date}.${extension}`;
  }

  function downloadPlatformBlob(blob, fileName) {
    const blobUrl = URL.createObjectURL(blob);
    const downloadLink = document.createElement("a");
    downloadLink.href = blobUrl;
    downloadLink.download = fileName;
    document.body.append(downloadLink);
    downloadLink.click();
    downloadLink.remove();
    window.setTimeout(() => URL.revokeObjectURL(blobUrl), 2000);
  }

  function platformExportPlacement(captureWidth, captureHeight, outputWidth = PLATFORM_EXPORT_WIDTH, outputHeight = PLATFORM_EXPORT_HEIGHT) {
    const sourceWidth = Math.max(1, Number(captureWidth) || 1);
    const sourceHeight = Math.max(1, Number(captureHeight) || 1);
    const availableWidth = Math.max(1, outputWidth - PLATFORM_EXPORT_SAFE_PADDING * 2);
    const availableHeight = Math.max(1, outputHeight - PLATFORM_EXPORT_SAFE_PADDING * 2);
    const scale = Math.min(availableWidth / sourceWidth, availableHeight / sourceHeight);
    const drawWidth = Math.max(1, Math.round(sourceWidth * scale));
    const drawHeight = Math.max(1, Math.round(sourceHeight * scale));
    return {
      drawWidth,
      drawHeight,
      drawX: Math.round((outputWidth - drawWidth) / 2),
      drawY: Math.round((outputHeight - drawHeight) / 2)
    };
  }

  async function renderPlatformPrintCanvases(documentData) {
    const printRoot = ensurePlatformPrintRoot();
    printRoot.innerHTML = platformPrintDocumentMarkup(documentData);
    const sources = [...printRoot.querySelectorAll(".platform-print-document")];
    printRoot.classList.toggle("has-multiple-pages", sources.length > 1);
    document.body.classList.add("is-platform-image-capturing");
    try {
      if (document.fonts?.ready) {
        await Promise.race([document.fonts.ready, new Promise((resolve) => setTimeout(resolve, 800))]);
      }
      await new Promise((resolve) => setTimeout(resolve, 60));
      const outputs = [];
      for (const source of sources) {
        fitDepartmentCareerToPrintArea(source);
        if (documentData.kind === "simulation") {
          const sourceWidth = Math.max(1, source.getBoundingClientRect().width);
          const printableRatio = (PLATFORM_EXPORT_WIDTH - PLATFORM_EXPORT_SAFE_PADDING * 2)
            / (PLATFORM_EXPORT_HEIGHT - PLATFORM_EXPORT_SAFE_PADDING * 2);
          const fittedHeight = Math.ceil(sourceWidth / printableRatio);
          const isValidationPage = source.classList.contains("is-simulation-validation-print");
          if (isValidationPage) {
            source.classList.add("is-page-height-fitted");
            source.style.height = `${Math.max(fittedHeight, source.scrollHeight + 24)}px`;
          } else if (source.scrollHeight < fittedHeight) {
            source.classList.add("is-page-height-fitted");
            source.style.height = `${fittedHeight}px`;
          }
        }
        const capture = await window.html2canvas(source, {
          backgroundColor: "#ffffff",
          scale: 1.25,
          useCORS: true,
          allowTaint: false,
          logging: false,
          imageTimeout: 8000
        });
        const output = document.createElement("canvas");
        output.width = PLATFORM_EXPORT_WIDTH;
        output.height = PLATFORM_EXPORT_HEIGHT;
        const context = output.getContext("2d");
        if (!context || !capture.width || !capture.height) throw new Error("출력 화면을 구성하지 못했습니다.");
        context.fillStyle = "#ffffff";
        context.fillRect(0, 0, output.width, output.height);
        const placement = platformExportPlacement(capture.width, capture.height, output.width, output.height);
        context.drawImage(capture, placement.drawX, placement.drawY, placement.drawWidth, placement.drawHeight);
        outputs.push(output);
      }
      return outputs;
    } finally {
      document.body.classList.remove("is-platform-image-capturing");
      printRoot.replaceChildren();
      printRoot.classList.remove("has-multiple-pages");
    }
  }

  async function renderPlatformPrintCanvas(documentData) {
    return (await renderPlatformPrintCanvases(documentData))[0];
  }

  function multiPagePdfBlob(pages) {
    const encoder = new TextEncoder();
    const chunks = [];
    const pageList = pages.length ? pages : [{ bytes: new Uint8Array(), width: 1, height: 1 }];
    const objectCount = 2 + pageList.length * 3;
    const offsets = Array(objectCount + 1).fill(0);
    let byteLength = 0;
    const push = (value) => {
      const bytes = typeof value === "string" ? encoder.encode(value) : value;
      chunks.push(bytes);
      byteLength += bytes.length;
    };
    const addObject = (number, value) => {
      offsets[number] = byteLength;
      push(`${number} 0 obj\n${value}\nendobj\n`);
    };
    push("%PDF-1.4\n%1234\n");
    addObject(1, "<< /Type /Catalog /Pages 2 0 R >>");
    const pageObjectNumbers = pageList.map((_, index) => 3 + index * 3);
    addObject(2, `<< /Type /Pages /Kids [${pageObjectNumbers.map((number) => `${number} 0 R`).join(" ")}] /Count ${pageList.length} >>`);
    pageList.forEach((page, index) => {
      const pageObject = pageObjectNumbers[index];
      const imageObject = pageObject + 1;
      const contentObject = pageObject + 2;
      const imageName = `Im${index}`;
      addObject(pageObject, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 841.89 595.28] /Resources << /XObject << /${imageName} ${imageObject} 0 R >> >> /Contents ${contentObject} 0 R >>`);
      offsets[imageObject] = byteLength;
      push(`${imageObject} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${page.width} /Height ${page.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Interpolate true /Length ${page.bytes.length} >>\nstream\n`);
      push(page.bytes);
      push("\nendstream\nendobj\n");
      const pageCommands = `q\n841.89 0 0 595.28 0 0 cm\n/${imageName} Do\nQ`;
      addObject(contentObject, `<< /Length ${encoder.encode(pageCommands).length} >>\nstream\n${pageCommands}\nendstream`);
    });
    const xrefOffset = byteLength;
    push(`xref\n0 ${objectCount + 1}\n0000000000 65535 f \n${offsets.slice(1).map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size ${objectCount + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`);
    return new Blob(chunks, { type: "application/pdf" });
  }

  function singlePagePdfBlob(jpegBytes, imageWidth, imageHeight) {
    return multiPagePdfBlob([{ bytes: jpegBytes, width: imageWidth, height: imageHeight }]);
  }

  async function downloadPlatformPrintImage(documentData) {
    if (!documentData?.body) {
      showToast("저장할 정보를 찾지 못했습니다.");
      return;
    }
    if (platformExportBusy) {
      showToast("파일을 만들고 있습니다. 잠시만 기다려 주세요.");
      return;
    }
    if (typeof window.html2canvas !== "function") {
      showToast("이미지 저장 도구를 불러오지 못했습니다. 인터넷 연결 후 다시 시도해 주세요.", 4500);
      return;
    }
    platformExportBusy = true;
    showToast("현재 화면을 PNG 이미지로 만들고 있습니다.", 5000);
    try {
      const outputs = await renderPlatformPrintCanvases(documentData);
      const blobs = await Promise.all(outputs.map((output) => new Promise((resolve) => output.toBlob(resolve, "image/png"))));
      if (blobs.some((blob) => !blob)) throw new Error("PNG 변환에 실패했습니다.");
      blobs.forEach((blob, index) => downloadPlatformBlob(blob, platformExportFileName(`${documentData.title}${blobs.length > 1 ? `-${index + 1}페이지` : ""}`, "png")));
      showToast(blobs.length > 1 ? `${blobs.length}장의 PNG 이미지 파일을 저장했습니다.` : "PNG 이미지 파일을 저장했습니다.");
    } catch (error) {
      console.error("모바일 이미지 저장 실패:", error);
      showToast("이미지 파일을 만들지 못했습니다. 잠시 후 다시 시도해 주세요.", 4500);
    } finally {
      platformExportBusy = false;
    }
  }

  async function downloadPlatformPrintPdf(documentData) {
    if (!documentData?.body) {
      showToast("저장할 정보를 찾지 못했습니다.");
      return;
    }
    if (platformExportBusy) {
      showToast("파일을 만들고 있습니다. 잠시만 기다려 주세요.");
      return;
    }
    if (typeof window.html2canvas !== "function") {
      showToast("PDF 저장 도구를 불러오지 못했습니다. 인터넷 연결 후 다시 시도해 주세요.", 4500);
      return;
    }
    platformExportBusy = true;
    showToast("PDF 파일을 만들고 있습니다.", 5000);
    try {
      const outputs = await renderPlatformPrintCanvases(documentData);
      const jpegBlobs = await Promise.all(outputs.map((output) => new Promise((resolve) => output.toBlob(resolve, "image/jpeg", 0.94))));
      if (jpegBlobs.some((blob) => !blob)) throw new Error("PDF용 이미지 변환에 실패했습니다.");
      const pages = await Promise.all(jpegBlobs.map(async (blob, index) => ({ bytes: new Uint8Array(await blob.arrayBuffer()), width: outputs[index].width, height: outputs[index].height })));
      const pdfBlob = multiPagePdfBlob(pages);
      downloadPlatformBlob(pdfBlob, platformExportFileName(documentData.title, "pdf"));
      showToast(pages.length > 1 ? `${pages.length}페이지 PDF 파일을 저장했습니다.` : "PDF 파일을 저장했습니다.");
    } catch (error) {
      console.error("PDF 저장 실패:", error);
      showToast("PDF 파일을 만들지 못했습니다. 잠시 후 다시 시도해 주세요.", 4500);
    } finally {
      platformExportBusy = false;
    }
  }

  function fitPlatformPrintToSinglePage(printRoot) {
    const printDocuments = [...(printRoot?.querySelectorAll(".platform-print-document") || [])];
    if (!printDocuments.length) return;
    const svgNamespace = "http://www.w3.org/2000/svg";
    const xhtmlNamespace = "http://www.w3.org/1999/xhtml";
    const sheets = printDocuments.map((printDocument, index) => {
      fitDepartmentCareerToPrintArea(printDocument);
      const documentBounds = printDocument.getBoundingClientRect();
      const isSimulation = printDocument.classList.contains("is-simulation-print");
      const descendantBottom = [...printDocument.querySelectorAll("*")].reduce((bottom, element) => {
        const bounds = element.getBoundingClientRect();
        return Math.max(bottom, bounds.bottom - documentBounds.top);
      }, 0);
      const contentWidth = Math.max(1, Math.ceil(Math.max(printDocument.scrollWidth, documentBounds.width)));
      const measuredHeight = Math.max(printDocument.scrollHeight, documentBounds.height, descendantBottom);
      const printablePageHeight = Math.ceil(contentWidth * (PLATFORM_PRINTABLE_HEIGHT_MM / PLATFORM_PRINTABLE_WIDTH_MM));
      const isValidationPage = printDocument.classList.contains("is-simulation-validation-print");
      const measuredContentHeight = Math.ceil(measuredHeight * (isValidationPage ? 1.04 : 1.015) + (isValidationPage ? 24 : 4));
      const contentHeight = Math.max(1, measuredContentHeight, isSimulation ? printablePageHeight : 0);
      const sheet = document.createElementNS(svgNamespace, "svg");
      sheet.classList.add("platform-print-sheet-svg");
      sheet.dataset.platformPrintPage = String(index + 1);
      sheet.setAttribute("viewBox", `0 0 ${contentWidth} ${contentHeight}`);
      if (isSimulation) sheet.classList.add("is-simulation-print-sheet");
      sheet.setAttribute("preserveAspectRatio", "xMidYMin meet");
      sheet.setAttribute("role", "img");
      sheet.setAttribute("aria-label", `${index + 1}페이지 인쇄 문서`);
      const foreignObject = document.createElementNS(svgNamespace, "foreignObject");
      foreignObject.setAttribute("width", String(contentWidth));
      foreignObject.setAttribute("height", String(contentHeight));
      const canvas = document.createElement("div");
      canvas.setAttribute("xmlns", xhtmlNamespace);
      canvas.className = "platform-print-svg-canvas";
      canvas.style.width = `${contentWidth}px`;
      canvas.style.height = `${contentHeight}px`;
      const clone = printDocument.cloneNode(true);
      clone.classList.add("is-svg-clone");
      clone.style.width = `${contentWidth}px`;
      if (isSimulation) {
        clone.classList.add("is-page-height-fitted");
        clone.style.height = `${contentHeight}px`;
      }
      canvas.append(clone);
      foreignObject.append(canvas);
      sheet.append(foreignObject);
      return sheet;
    });
    printRoot.classList.toggle("has-multiple-pages", sheets.length > 1);
    printRoot.replaceChildren(...sheets);
  }

  function openPlatformPrint(documentData) {
    if (!documentData?.body) {
      showToast("인쇄할 정보를 찾지 못했습니다.");
      return;
    }
    const printRoot = ensurePlatformPrintRoot();
    const previousTitle = document.title;
    printRoot.innerHTML = platformPrintDocumentMarkup(documentData);
    printRoot.classList.toggle("has-multiple-pages", printRoot.querySelectorAll(".platform-print-document").length > 1);
    document.title = `${documentData.title} - 선택 과목 안내 플랫폼`;
    document.body.classList.add("is-platform-printing", "is-platform-print-measuring");
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      document.body.classList.remove("is-platform-printing", "is-platform-print-measuring");
      document.title = previousTitle;
    };
    window.addEventListener("afterprint", finish, { once: true });
    requestAnimationFrame(() => setTimeout(() => {
      fitPlatformPrintToSinglePage(printRoot);
      document.body.classList.remove("is-platform-print-measuring");
      requestAnimationFrame(() => {
        window.print();
        setTimeout(finish, 60000);
      });
    }, 80));
  }

  function platformDocumentData(kind, id) {
    let documentData = null;
    if (kind === "subject") documentData = subjectPrintMarkup(Number(id));
    else if (kind === "department") documentData = departmentPrintMarkup(id);
    else if (kind === "recommendation") documentData = recommendationPrintMarkup();
    else if (kind === "simulation") {
      const body = simulationFinalContentMarkup({ includeValidation: false });
      const validationPage = simulationValidationPrintPageMarkup();
      documentData = {
        kind: "simulation",
        title: `${state.selectedSchool?.name || "학교"} 수강 과목표`,
        subtitle: `${state.selectedAdmissionYear || state.curriculum?.admissionYear || "-"}학년도 입학생 기준`,
        body,
        pages: validationPage
          ? [{ body }, { body: validationPage, className: "is-simulation-validation-print" }]
          : [{ body }]
      };
    }
    return documentData;
  }

  function printRequestedView(kind, id) {
    return openPlatformPrint(platformDocumentData(kind, id));
  }

  function pdfRequestedView(kind, id) {
    return downloadPlatformPrintPdf(platformDocumentData(kind, id));
  }

  function imageRequestedView(kind, id) {
    return downloadPlatformPrintImage(platformDocumentData(kind, id));
  }

  document.addEventListener("click", (event) => {
    const actionButton = event.target.closest("[data-print-view], [data-pdf-view], [data-image-view]");
    if (!actionButton) return;
    event.preventDefault();
    event.stopPropagation();
    if (actionButton.dataset.pdfView) pdfRequestedView(actionButton.dataset.pdfView, actionButton.dataset.printId || "");
    else if (actionButton.dataset.imageView) imageRequestedView(actionButton.dataset.imageView, actionButton.dataset.printId || "");
    else printRequestedView(actionButton.dataset.printView, actionButton.dataset.printId || "");
  }, true);

  root.addEventListener("click", async (event) => {
    const visitorChartMode = event.target.closest("[data-visitor-chart-mode]");
    if (visitorChartMode && state.accessRole === "admin") {
      const mode = visitorChartMode.dataset.visitorChartMode;
      if (["day", "month", "year"].includes(mode)) {
        state.visitorChartMode = mode;
        renderAdmin();
      }
      return;
    }

    if (event.target.closest("[data-refresh-visitor-statistics]") && state.accessRole === "admin") {
      await loadAdminVisitorStatistics({ force: true });
      return;
    }

    const departmentField = event.target.closest("[data-department-field]");
    if (departmentField) {
      state.departmentField = departmentField.dataset.departmentField;
      state.departmentSearch = "";
      state.departmentCommonOpen = false;
      renderView();
      return;
    }

    if (event.target.closest("[data-department-back]")) {
      state.departmentField = "";
      state.departmentSearch = "";
      state.departmentCommonOpen = false;
      renderView();
      return;
    }

    const departmentCommonOpen = event.target.closest("[data-department-common-open]");
    if (departmentCommonOpen) {
      openDepartmentCommonDialog(departmentCommonOpen.dataset.departmentCommonOpen);
      return;
    }

    const departmentOpen = event.target.closest("[data-department-open]");
    if (departmentOpen) {
      openDepartment(departmentOpen.dataset.departmentOpen);
      return;
    }

    const recommendCourse = event.target.closest("[data-recommend-course]");
    if (recommendCourse) {
      openCourseGuideByName(recommendCourse.dataset.recommendCourse || "");
      return;
    }

    const simulationCourse = event.target.closest("[data-simulation-course]");
    if (simulationCourse) {
      openCourseGuideByName(simulationCourse.dataset.simulationCourse || "");
      return;
    }

    const recommendField = event.target.closest("[data-recommend-field]");
    if (recommendField) {
      const fieldName = recommendField.dataset.recommendField;
      if (state.recommendField !== fieldName) {
        state.recommendDepartmentIds = [];
        state.recommendDepartmentSearch = "";
        state.recommendKeywords = [];
        state.recommendMaxStep = 1;
      }
      state.recommendField = fieldName;
      state.recommendDepartmentId = "";
      state.recommendSection = "";
      state.comparisonOpen = false;
      renderRecommend();
      return;
    }

    const recommendDepartmentChoice = event.target.closest("[data-recommend-department-choice]");
    if (recommendDepartmentChoice) {
      const id = recommendDepartmentChoice.dataset.recommendDepartmentChoice;
      const preserveDepartmentScroll = window.matchMedia("(max-width: 820px)").matches;
      const departmentOptions = recommendDepartmentChoice.closest(".recommend-department-options") || root.querySelector(".recommend-department-options");
      const departmentScrollTop = preserveDepartmentScroll
        ? departmentOptions?.scrollTop || 0
        : 0;
      if (state.recommendDepartmentIds.includes(id)) {
        state.recommendDepartmentIds = state.recommendDepartmentIds.filter((item) => item !== id);
      } else if (state.recommendDepartmentIds.length >= 3) {
        showToast("관심 학과는 최대 3개까지 선택할 수 있습니다.");
        return;
      } else {
        state.recommendDepartmentIds = [...state.recommendDepartmentIds, id];
      }
      renderRecommend();
      if (preserveDepartmentScroll) {
        requestAnimationFrame(() => {
          const renderedDepartmentOptions = root.querySelector(".recommend-department-options");
          if (renderedDepartmentOptions) renderedDepartmentOptions.scrollTop = departmentScrollTop;
        });
      }
      return;
    }

    const recommendKeywordRemove = event.target.closest("[data-recommend-keyword-remove]");
    if (recommendKeywordRemove) {
      const index = Number(recommendKeywordRemove.dataset.recommendKeywordRemove);
      if (Number.isInteger(index) && index >= 0 && index < state.recommendKeywords.length) {
        state.recommendKeywords = state.recommendKeywords.filter((_, keywordIndex) => keywordIndex !== index);
        renderRecommend();
        requestAnimationFrame(() => root.querySelector("[data-recommend-keyword-form] input")?.focus());
      }
      return;
    }

    const recommendGoStep = event.target.closest("[data-recommend-go-step]");
    if (recommendGoStep && !recommendGoStep.disabled) {
      const step = Number(recommendGoStep.dataset.recommendGoStep);
      if (step >= 1 && step <= state.recommendMaxStep) {
        state.recommendStep = step;
        renderRecommend();
      }
      return;
    }

    if (event.target.closest("[data-recommend-prev]")) {
      state.recommendStep = Math.max(1, state.recommendStep - 1);
      renderRecommend();
      return;
    }

    if (event.target.closest("[data-recommend-next]")) {
      if (state.recommendStep === 1 && !state.recommendField) {
        showToast("관심 분야를 먼저 선택해 주세요.");
        return;
      }
      if (state.recommendStep === 2 && !state.recommendDepartmentIds.length) {
        showToast("관심 학과를 하나 이상 선택해 주세요.");
        return;
      }
      state.recommendStep = Math.min(5, state.recommendStep + 1);
      state.recommendMaxStep = Math.max(state.recommendMaxStep, state.recommendStep);
      renderRecommend();
      return;
    }

    if (event.target.closest("[data-recommend-restart]")) {
      state.recommendStep = 1;
      state.recommendMaxStep = 1;
      state.recommendField = "";
      state.recommendDepartmentId = "";
      state.recommendDepartmentIds = [];
      state.recommendDepartmentSearch = "";
      state.recommendKeywords = [];
      renderRecommend();
      return;
    }

    const compareToggle = event.target.closest("[data-compare-toggle]");
    if (compareToggle) {
      const id = compareToggle.dataset.compareToggle;
      const wasSelected = state.comparisonIds.includes(id);
      if (!toggleComparisonSelection(id)) return;
      renderComparisonHost();
      if (!wasSelected && state.comparisonIds.length === 2) openComparisonResult();
      return;
    }

    if (event.target.closest("[data-start-comparison]")) {
      openComparisonPicker();
      return;
    }

    if (event.target.closest("[data-close-comparison]")) {
      state.comparisonOpen = false;
      openComparisonPicker();
      return;
    }

    if (event.target.closest("[data-open-connected-school-list]")) {
      openHeaderSchoolPicker();
      return;
    }

    const schoolCard = event.target.closest(".connected-school-list [data-school-id]");
    if (schoolCard && schoolStore) {
      openHeaderSchoolPicker(schoolCard.dataset.schoolId);
      return;
    }

    if (event.target.closest("[data-school-course-toggle]")) {
      if (!state.curriculum) {
        const headerPicker = document.querySelector(".header-school-picker");
        const headerTrigger = headerPicker?.querySelector("[data-school-trigger]");
        const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
        window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
        headerTrigger?.focus({ preventScroll: true });
        openHeaderSchoolPicker();
        showToast("먼저 편제표가 연동된 학교를 선택해 주세요.");
        return;
      }
      state.schoolOnlyCourses = !state.schoolOnlyCourses;
      state.settings.schoolOnlyCourses = state.schoolOnlyCourses;
      store.saveSettings(state.settings);
      state.subjectCategory = "전체";
      state.subjectPage = 1;
      renderSubjects();
      showToast(state.schoolOnlyCourses ? `${state.selectedSchool.name} 개설 교과만 표시합니다.` : "전체 교과목을 표시합니다.");
      return;
    }

    if (event.target.closest("[data-open-simulation-history]")) {
      state.simulationResultOpen = false;
      state.simulationHistoryOpen = true;
      renderSimulation();
      focusSimulationStageStart();
      return;
    }

    const simulationHistoryCategory = event.target.closest("[data-simulation-history-category]");
    if (simulationHistoryCategory) {
      state.simulationHistoryCategory = simulationHistoryCategory.dataset.simulationHistoryCategory || "전체";
      renderSimulation();
      return;
    }

    if (event.target.closest("[data-confirm-simulation-history]")) {
      const historyProgress = curriculumSelectionProgress(completedCurriculumGrades());
      if (!historyProgress.complete) {
        showToast("지금까지 이수한 학년의 선택 옵션을 먼저 완료해 주세요.");
        return;
      }
      const firstGrade = curriculumGrades()[0]?.grade || 3;
      state.simulationHistoryOpen = false;
      state.simulationResultOpen = false;
      state.simulationGradeStep = firstGrade;
      state.simulationMaxGradeStep = Math.max(firstGrade, state.simulationMaxGradeStep);
      applySimulationSelectionChange();
      renderSimulation();
      focusSimulationStageStart();
      return;
    }

    const simulationGradeButton = event.target.closest("[data-simulation-grade]");
    if (simulationGradeButton && !simulationGradeButton.disabled) {
      state.simulationHistoryOpen = false;
      state.simulationResultOpen = false;
      state.simulationGradeStep = Math.max(1, Math.min(3, Number(simulationGradeButton.dataset.simulationGrade) || 1));
      renderSimulation();
      focusSimulationStageStart();
      return;
    }

    if (event.target.closest("[data-simulation-prev-grade]")) {
      state.simulationResultOpen = false;
      const previousGrade = curriculumGrades().filter((grade) => grade.grade < state.simulationGradeStep).at(-1);
      if (previousGrade) state.simulationGradeStep = previousGrade.grade;
      else state.simulationHistoryOpen = true;
      renderSimulation();
      focusSimulationStageStart();
      return;
    }

    if (event.target.closest("[data-simulation-next-grade]")) {
      const currentProgress = curriculumSelectionProgress().gradeProgress.find((grade) => grade.grade === state.simulationGradeStep);
      if (!currentProgress?.complete) {
        showToast(`${state.simulationGradeStep}학년의 선택 옵션을 먼저 완료해 주세요.`);
        return;
      }
      state.simulationGradeStep = Math.min(3, state.simulationGradeStep + 1);
      state.simulationMaxGradeStep = Math.max(state.simulationMaxGradeStep, state.simulationGradeStep);
      renderSimulation();
      focusSimulationStageStart();
      return;
    }

    if (event.target.closest("[data-show-simulation-result]")) {
      const progress = curriculumSelectionProgress();
      if (!progress.complete) {
        showToast(`아직 ${progress.optionCount - progress.completedOptions}개 옵션의 선택이 남았습니다.`);
        return;
      }
      if (!state.simulationResultUnlocked && state.simulationGradeStep !== 3) {
        showToast("앞으로 선택할 학년을 차례로 확인해 주세요.");
        return;
      }
      state.simulationResultUnlocked = true;
      state.simulationHistoryOpen = false;
      state.simulationResultOpen = true;
      renderSimulation();
      focusSimulationStageStart();
      return;
    }

    if (event.target.closest("[data-edit-simulation]")) {
      state.simulationHistoryOpen = false;
      state.simulationResultOpen = false;
      renderSimulation();
      focusSimulationStageStart();
      return;
    }

    const completeSimulationButton = event.target.closest("[data-complete-simulation]");
    if (completeSimulationButton) {
      completeSimulationButton.disabled = true;
      try {
        const snapshot = schoolStore?.disconnectSchool ? await schoolStore.disconnectSchool() : {};
        syncSchoolState(snapshot);
        resetSimulationAttempt();
        state.simulationSchoolSearch = "";
        render();
        requestAnimationFrame(() => root.querySelector("[data-open-school-picker]")?.focus({ preventScroll: true }));
        showToast("모의 수강신청을 완료했습니다. 다른 학교를 선택할 수 있습니다.");
      } catch (error) {
        completeSimulationButton.disabled = false;
        showToast(error.message || "모의 수강신청을 종료하지 못했습니다.", 4500);
      }
      return;
    }

    if (event.target.closest("[data-toggle-simulation-validation]")) {
      if (state.simulationValidationDepartmentId) {
        state.simulationValidationDepartmentId = "";
        state.simulationValidationPickerOpen = false;
        state.simulationValidationSearch = "";
        renderSimulation();
        requestAnimationFrame(() => root.querySelector("[data-toggle-simulation-validation]")?.focus({ preventScroll: true }));
        showToast("학과 검증을 해제했습니다.");
        return;
      }
      state.simulationValidationPickerOpen = !state.simulationValidationPickerOpen;
      state.simulationValidationSearch = "";
      renderSimulation();
      if (state.simulationValidationPickerOpen) {
        requestAnimationFrame(() => {
          const picker = root.querySelector("#simulation-validation-picker");
          picker?.focus({ preventScroll: true });
          const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
          picker?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
        });
      }
      return;
    }

    const validationDepartmentButton = event.target.closest("[data-simulation-validation-department]");
    if (validationDepartmentButton) {
      const department = departmentById(validationDepartmentButton.dataset.simulationValidationDepartment);
      if (!department) return;
      state.simulationValidationDepartmentId = department.id;
      state.simulationValidationPickerOpen = false;
      state.simulationValidationSearch = "";
      renderSimulation();
      requestAnimationFrame(() => {
        const results = root.querySelector("[data-simulation-validation-results]");
        results?.focus({ preventScroll: true });
        const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
        results?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
      });
      showToast(`${department.name} 관련·반영 과목을 검증했습니다.`);
      return;
    }

    if (event.target.closest("[data-semester-lock-info]")) {
      showCurriculumAlert(
        "2학기는 아직 선택할 수 없습니다",
        "1학기 선택을 완료하면 2학기 선택 옵션이 열립니다.",
        "학기 선택 안내"
      );
      return;
    }

    const curriculumChoice = event.target.closest("[data-curriculum-choice]");
    if (curriculumChoice) {
      const selections = simulationSelectionMap();
      const key = curriculumChoice.dataset.selectionKey;
      const course = curriculumChoice.dataset.courseName;
      const choose = Math.max(0, Number(curriculumChoice.dataset.choose) || 0);
      const current = Array.isArray(selections[key]) ? [...selections[key]] : [];
      const selectedIndex = current.indexOf(course);
      if (selectedIndex >= 0) current.splice(selectedIndex, 1);
      else if (choose > 0 && current.length >= choose) {
        showToast(`이 옵션에서는 ${choose}개 과목만 선택할 수 있습니다.`);
        return;
      } else current.push(course);
      selections[key] = current;
      state.simulationResultOpen = false;
      applySimulationSelectionChange();
      renderSimulation();
      return;
    }

    if (event.target.closest("[data-clear-school-simulation]")) {
      state.simulationSelections = {};
      state.simulationResultOpen = false;
      applySimulationSelectionChange();
      renderSimulation();
      showToast("이 학교의 과목 선택을 초기화했습니다.");
      return;
    }

    if (event.target.closest("[data-clear-simulation-school-search]")) {
      state.simulationSchoolSearch = "";
      const input = root.querySelector("[data-simulation-school-search]");
      if (input) input.value = "";
      refreshSimulationSchoolResultsInPlace();
      input?.focus();
      return;
    }

    const simulationSchoolOption = event.target.closest("[data-simulation-school-id]");
    if (simulationSchoolOption && schoolStore) {
      state.simulationSchoolSearch = "";
      const simulationMenu = root.querySelector("[data-simulation-school-menu]");
      if (simulationMenu) simulationMenu.hidden = true;
      root.querySelector("[data-open-school-picker]")?.setAttribute("aria-expanded", "false");
      openHeaderSchoolPicker(simulationSchoolOption.dataset.simulationSchoolId);
      return;
    }

    const simulationSchoolTrigger = event.target.closest("[data-open-school-picker]");
    if (simulationSchoolTrigger) {
      const menu = root.querySelector("[data-simulation-school-menu]");
      if (menu) {
        const willOpen = menu.hidden;
        menu.hidden = !willOpen;
        simulationSchoolTrigger.setAttribute("aria-expanded", String(willOpen));
        if (willOpen) requestAnimationFrame(() => menu.querySelector("[data-simulation-school-search]")?.focus());
      }
      return;
    }

    if (event.target.closest("[data-create-blank-curriculum]")) {
      openSchoolAuthDialog("teacher", "manual");
      return;
    }

    if (event.target.closest("[data-request-curriculum-upload]")) {
      openSchoolAuthDialog("teacher", "upload");
      return;
    }

    const uploadYearButton = event.target.closest("[data-upload-year-select]");
    if (uploadYearButton) {
      const admissionYear = Number(uploadYearButton.value);
      if (!SUPPORTED_ADMISSION_YEARS.includes(admissionYear)) return;
      state.schoolAuthUploadYear = admissionYear;
      root.querySelectorAll("[data-upload-year-select]").forEach((button) => {
        const selected = Number(button.value) === admissionYear;
        button.classList.toggle("is-selected", selected);
        button.setAttribute("aria-pressed", String(selected));
      });
      root.querySelectorAll("[data-upload-year-slot]").forEach((slot) => {
        const selected = Number(slot.dataset.uploadYearSlot) === admissionYear;
        slot.hidden = !selected;
        slot.classList.toggle("is-active", selected);
      });
      const targetSlot = root.querySelector(`[data-upload-year-slot="${admissionYear}"]`);
      const selectedFile = targetSlot?.querySelector("[data-auth-curriculum-file]")?.files?.[0];
      const submitButton = root.querySelector("[data-upload-year-submit]");
      if (submitButton) {
        submitButton.hidden = false;
        submitButton.disabled = !selectedFile;
        submitButton.textContent = `${admissionYear}학년도 파일 확인`;
      }
      requestAnimationFrame(() => targetSlot?.querySelector("input[type='file']")?.focus({ preventScroll: true }));
      return;
    }

    const editUploadedCurriculumButton = event.target.closest("[data-edit-uploaded-curriculum]");
    if (editUploadedCurriculumButton) {
      const admissionYear = Number(editUploadedCurriculumButton.dataset.editUploadedCurriculum);
      const schoolName = completeSchoolName(state.schoolAuthSchoolName);
      const school = [...state.schools, state.selectedSchool].filter(Boolean).find((item) => (
        normalizedKey(item.name) === normalizedKey(schoolName)
        && (!state.schoolAuthRegion || item.region === state.schoolAuthRegion)
      ));
      if (!school || !SUPPORTED_ADMISSION_YEARS.includes(admissionYear) || !schoolStore?.loadCurriculumForCopy) {
        showCurriculumAlert("편제표를 불러오지 못했습니다", "등록된 학교와 입학년도를 다시 확인해 주세요.", "편제표 수정 오류");
        return;
      }
      const originalText = editUploadedCurriculumButton.textContent;
      editUploadedCurriculumButton.disabled = true;
      editUploadedCurriculumButton.textContent = "불러오는 중";
      try {
        const storedCurriculum = await schoolStore.loadCurriculumForCopy({
          schoolId: school.id,
          schoolName: school.name,
          region: school.region,
          admissionYear
        });
        const pendingCurriculum = createStoredCurriculumImport(storedCurriculum, school);
        if (!pendingCurriculum) throw new Error("등록된 편제표를 찾을 수 없습니다.");
        closeSchoolAuthDialog();
        state.pendingCurriculumIdentity = { schoolName: school.name, region: school.region };
        state.pendingCurriculum = pendingCurriculum;
        state.curriculumPreviewIndex = 0;
        state.curriculumPreviewGradeIndex = 0;
        state.curriculumYearPickerOpen = false;
        state.curriculumRegionPickerOpen = false;
        state.curriculumCoursePicker = null;
        state.curriculumImportMessage = `${school.name} ${admissionYear}학년도 편제표를 불러왔습니다.`;
        resetCurriculumDraftState({ clearIdentity: false });
        preparePendingCurriculumForEditing();
        markPendingCurriculaSaved();
        renderAdmin();
        requestAnimationFrame(() => root.querySelector(".curriculum-preview-close")?.focus({ preventScroll: true }));
      } catch (error) {
        console.error("등록된 편제표 불러오기 실패:", error);
        showCurriculumAlert("편제표를 불러오지 못했습니다", localizedAccessError(error, "upload"), "편제표 수정 오류");
        if (editUploadedCurriculumButton.isConnected) {
          editUploadedCurriculumButton.disabled = false;
          editUploadedCurriculumButton.textContent = originalText;
        }
      }
      return;
    }

    if (event.target.closest("[data-load-upload-curriculum-draft]")) {
      const draft = state.uploadCurriculumDraft;
      const identity = state.pendingCurriculumIdentity;
      if (!draft || !identity) return;
      closeSchoolAuthDialog();
      openStoredCurriculumDraft(draft, identity);
      showToast(draft.storage === "local" ? "이 브라우저에 저장된 마지막 작업을 불러왔습니다." : "이 학교의 마지막 임시저장본을 불러왔습니다.", 4500);
      return;
    }

    if (event.target.closest("[data-open-admin-login]")) {
      openSchoolAuthDialog("admin");
      return;
    }

    if (event.target.closest("[data-school-auth-region-toggle]")) {
      state.schoolAuthRegionOpen = !state.schoolAuthRegionOpen;
      const toggle = root.querySelector("[data-school-auth-region-toggle]");
      const options = root.querySelector(".school-auth-region-options");
      toggle?.setAttribute("aria-expanded", String(state.schoolAuthRegionOpen));
      if (options) options.hidden = !state.schoolAuthRegionOpen;
      return;
    }

    const schoolAuthRegionOption = event.target.closest("[data-school-auth-region-option]");
    if (schoolAuthRegionOption) {
      const region = schoolAuthRegionOption.dataset.schoolAuthRegionOption;
      if (!SCHOOL_REGIONS.includes(region)) return;
      state.schoolAuthRegion = region;
      state.schoolAuthRegionOpen = false;
      const toggle = root.querySelector("[data-school-auth-region-toggle]");
      const label = toggle?.querySelector("span");
      const hiddenInput = root.querySelector("[data-teacher-school-form] input[name='region']");
      const options = root.querySelector(".school-auth-region-options");
      if (label) label.textContent = region;
      if (hiddenInput) hiddenInput.value = region;
      toggle?.setAttribute("aria-expanded", "false");
      if (options) options.hidden = true;
      root.querySelectorAll("[data-school-auth-region-option]").forEach((button) => {
        const selected = button.dataset.schoolAuthRegionOption === region;
        button.classList.toggle("is-selected", selected);
        button.setAttribute("aria-selected", String(selected));
      });
      return;
    }

    if (event.target.closest("[data-close-school-auth-dialog]") || event.target.matches("[data-school-auth-overlay]")) {
      closeSchoolAuthDialog();
      await releaseTeacherCurriculumAccess();
      renderAdmin();
      return;
    }

    if (event.target.closest("[data-curriculum-year-toggle]")) {
      state.curriculumYearPickerOpen = !state.curriculumYearPickerOpen;
      const toggle = root.querySelector("[data-curriculum-year-toggle]");
      const options = toggle?.parentElement.querySelector(".curriculum-year-options");
      toggle?.setAttribute("aria-expanded", String(state.curriculumYearPickerOpen));
      if (options) options.hidden = !state.curriculumYearPickerOpen;
      return;
    }

    const curriculumYearOption = event.target.closest("[data-curriculum-year-option]");
    if (curriculumYearOption) {
      const currentIndex = state.curriculumPreviewIndex;
      const nextIndex = Number(curriculumYearOption.dataset.curriculumYearOption);
      state.curriculumYearPickerOpen = false;
      const toggle = root.querySelector("[data-curriculum-year-toggle]");
      const options = toggle?.parentElement.querySelector(".curriculum-year-options");
      toggle?.setAttribute("aria-expanded", "false");
      if (options) options.hidden = true;
      if (!Number.isInteger(nextIndex) || !pendingCurriculumItems()[nextIndex] || nextIndex === currentIndex) return;
      await requestCurriculumLeave(() => {
        state.curriculumPreviewIndex = nextIndex;
        state.curriculumPreviewGradeIndex = 0;
        state.curriculumYearPickerOpen = false;
        state.curriculumRegionPickerOpen = false;
        state.curriculumCoursePicker = null;
        refreshCurriculumPreviewSelectionInPlace({ pageChanged: true });
      }, { currentOnly: true });
      return;
    }

    const curriculumPreviewGrade = event.target.closest("[data-curriculum-preview-grade]");
    if (curriculumPreviewGrade) {
      state.curriculumPreviewGradeIndex = Number(curriculumPreviewGrade.dataset.curriculumPreviewGrade) || 0;
      state.curriculumCoursePicker = null;
      refreshCurriculumPreviewSelectionInPlace();
      return;
    }

    if (event.target.closest("[data-curriculum-region-toggle]")) {
      state.curriculumRegionPickerOpen = !state.curriculumRegionPickerOpen;
      const toggle = root.querySelector("[data-curriculum-region-toggle]");
      const options = root.querySelector(".curriculum-region-options");
      toggle?.setAttribute("aria-expanded", String(state.curriculumRegionPickerOpen));
      if (options) options.hidden = !state.curriculumRegionPickerOpen;
      return;
    }

    const curriculumRegionOption = event.target.closest("[data-curriculum-region-option]");
    if (curriculumRegionOption) {
      const region = curriculumRegionOption.dataset.curriculumRegionOption;
      if (!SCHOOL_REGIONS.includes(region)) return;
      pendingCurriculumItems().forEach((curriculum) => { curriculum.region = region; });
      if (state.pendingCurriculum) state.pendingCurriculum.region = region;
      state.curriculumRegionPickerOpen = false;
      preparePendingCurriculumForEditing();
      const toggle = root.querySelector("[data-curriculum-region-toggle]");
      const label = toggle?.querySelector("span");
      const options = root.querySelector(".curriculum-region-options");
      if (label) label.textContent = region;
      toggle?.setAttribute("aria-expanded", "false");
      if (options) options.hidden = true;
      root.querySelectorAll("[data-curriculum-region-option]").forEach((button) => {
        const isSelected = button.dataset.curriculumRegionOption === region;
        button.classList.toggle("is-selected", isSelected);
        button.setAttribute("aria-selected", String(isSelected));
      });
      return;
    }

    const copyToggle = event.target.closest("[data-curriculum-copy-toggle]");
    if (copyToggle) {
      const options = copyToggle.parentElement.querySelector(".curriculum-year-options");
      options.hidden = !options.hidden;
      copyToggle.setAttribute("aria-expanded", String(!options.hidden));
      if (!options.hidden) options.querySelector('[aria-selected="true"]')?.focus({ preventScroll: true });
      return;
    }
    const copyOption = event.target.closest("[data-curriculum-copy-option]");
    if (copyOption) {
      const select = copyOption.closest(".curriculum-copy-select");
      const input = select.querySelector("[data-curriculum-copy-source]");
      input.value = copyOption.dataset.curriculumCopyOption;
      input.dataset.sourceLabel = copyOption.dataset.sourceLabel;
      const toggle = select.querySelector("[data-curriculum-copy-toggle]");
      toggle.querySelector("span").innerHTML = copyOption.querySelector("span").innerHTML;
      select.querySelectorAll("[data-curriculum-copy-option]").forEach((option) => {
        const selected = option === copyOption;
        option.classList.toggle("is-selected", selected);
        option.setAttribute("aria-selected", String(selected));
      });
      select.querySelector(".curriculum-year-options").hidden = true;
      toggle.setAttribute("aria-expanded", "false");
      toggle.focus({ preventScroll: true });
      return;
    }

    const copyCurriculumYearButton = event.target.closest("[data-copy-curriculum-year]");
    if (copyCurriculumYearButton) {
      const targetIndex = Number(copyCurriculumYearButton.dataset.curriculumIndex);
      const targetCurriculum = pendingCurriculumItems()[targetIndex];
      const copyTools = copyCurriculumYearButton.closest(".curriculum-copy-tools");
      const sourceSelect = copyTools?.querySelector("[data-curriculum-copy-source]");
      const [sourceKind, sourceValue] = String(sourceSelect?.value || "").split(":");
      if (!targetCurriculum || !sourceKind || !sourceValue) {
        showToast("불러올 입학년도 편제표를 선택해 주세요.");
        return;
      }
      const sourceLabel = sourceSelect.dataset?.sourceLabel || `${sourceValue}년 입학생`;
      if (targetCurriculum.courseCount && !confirm(`${sourceLabel}의 1·2·3학년 편제로 현재 ${targetCurriculum.admissionYear}년 입학생 편제를 교체할까요?`)) return;
      const originalText = copyCurriculumYearButton.textContent;
      copyCurriculumYearButton.disabled = true;
      copyCurriculumYearButton.textContent = "불러오는 중";
      try {
        let sourceCurriculum = null;
        if (sourceKind === "pending") sourceCurriculum = pendingCurriculumItems()[Number(sourceValue)] || null;
        else if (sourceKind === "published") {
          if (!schoolStore?.loadCurriculumForCopy) throw new Error("저장된 편제표 불러오기 기능을 사용할 수 없습니다.");
          const linkedSchool = linkedSchoolForCurriculum(targetCurriculum);
          sourceCurriculum = await schoolStore.loadCurriculumForCopy({
            schoolId: linkedSchool?.id,
            schoolName: targetCurriculum.schoolName,
            region: targetCurriculum.region,
            admissionYear: Number(sourceValue)
          });
        }
        if (!sourceCurriculum || !copyCurriculumStructure(targetCurriculum, sourceCurriculum)) {
          throw new Error(`${sourceValue}년 입학생의 저장된 3개년 편제를 찾지 못했습니다.`);
        }
        preparePendingCurriculumForEditing();
        state.curriculumImportMessage = `${sourceCurriculum.admissionYear}년 입학생의 3개년 편제를 ${targetCurriculum.admissionYear}년 입학생 편제로 복사했습니다.`;
        refreshCurriculumPreviewSelectionInPlace({ pageChanged: true });
        showToast(state.curriculumImportMessage, 4200);
        requestAnimationFrame(() => root.querySelector(`[data-copy-curriculum-year][data-curriculum-index="${targetIndex}"]`)?.focus({ preventScroll: true }));
      } catch (error) {
        console.error("다른 입학년도 편제 불러오기 실패:", error);
        showCurriculumAlert("편제표를 불러오지 못했습니다", localizedAccessError(error, "publish"), "입학년도 편제 복사 오류");
        copyCurriculumYearButton.disabled = false;
        copyCurriculumYearButton.textContent = originalText;
      }
      return;
    }

    const resetCurriculumButton = event.target.closest("[data-reset-curriculum]");
    if (resetCurriculumButton) {
      const curriculumIndex = Number(resetCurriculumButton.dataset.curriculumIndex);
      const targetCurriculum = pendingCurriculumItems()[curriculumIndex];
      if (!targetCurriculum || !targetCurriculum.courseCount) return;
      if (!confirm(`${targetCurriculum.admissionYear}년 입학생 편제의 모든 학년·학기 과목과 선택 옵션을 초기화할까요?`)) return;
      resetCurriculumStructure(targetCurriculum);
      state.curriculumPreviewGradeIndex = 0;
      preparePendingCurriculumForEditing();
      state.curriculumImportMessage = `${targetCurriculum.admissionYear}년 입학생 편제의 모든 내용을 초기화했습니다.`;
      refreshCurriculumPreviewSelectionInPlace({ pageChanged: true });
      showToast(state.curriculumImportMessage, 4200);
      requestAnimationFrame(() => root.querySelector(`[data-reset-curriculum][data-curriculum-index="${curriculumIndex}"]`)?.focus({ preventScroll: true }));
      return;
    }

    const editCurriculumCourseMeta = event.target.closest("[data-edit-curriculum-course-meta]");
    if (editCurriculumCourseMeta) {
      const courseChip = editCurriculumCourseMeta.closest("[data-curriculum-course-drag]");
      const context = curriculumEditorContext(courseChip?.dataset.curriculumIndex, courseChip?.dataset.curriculumGrade, courseChip?.dataset.curriculumSemester);
      const courses = curriculumEditorCourseList(context, courseChip?.dataset.curriculumLane, courseChip?.dataset.curriculumOptionIndex);
      const course = courses?.[Number(courseChip?.dataset.courseIndex)];
      if (!course || !context) return;
      const metadataKey = curriculumCourseAliasKey(course);
      const currentMetadata = context.curriculum.courseMetadata?.[metadataKey] || {};
      const category = prompt("교과군을 입력하세요. (예: 국어, 수학, 사회, 과학)", currentMetadata.category || curriculumCourseReference(course)?.category || "");
      if (category === null) return;
      const type = prompt("과목 유형을 입력하세요. (공통, 일반, 진로, 융합, 전문)", currentMetadata.type || "");
      if (type === null) return;
      const normalizedType = uploadedCourseType(type);
      if (normalizedType && !["공통", "일반", "진로", "융합", "전문"].includes(normalizedType)) {
        showToast("과목 유형은 공통·일반·진로·융합·전문 중에서 입력해 주세요.");
        return;
      }
      if (!context.curriculum.courseMetadata) context.curriculum.courseMetadata = {};
      context.curriculum.courseMetadata[metadataKey] = uploadedCourseMetadataEntry(category, normalizedType);
      refreshCurriculumSemesterEditor(courseChip.dataset.curriculumIndex, courseChip.dataset.curriculumGrade, courseChip.dataset.curriculumSemester);
      return;
    }

    const editCurriculumCourse = event.target.closest("[data-edit-curriculum-course]");
    if (editCurriculumCourse) {
      const courseChip = editCurriculumCourse.closest("[data-curriculum-course-drag]");
      const context = curriculumEditorContext(courseChip?.dataset.curriculumIndex, courseChip?.dataset.curriculumGrade, courseChip?.dataset.curriculumSemester);
      const courses = curriculumEditorCourseList(context, courseChip?.dataset.curriculumLane, courseChip?.dataset.curriculumOptionIndex);
      const courseIndex = Number(courseChip?.dataset.courseIndex);
      const currentName = courses?.[courseIndex];
      if (!currentName) return;
      const enteredName = prompt("과목명을 수정하세요.", currentName);
      if (enteredName === null) return;
      const nextName = compactText(enteredName);
      if (!nextName) {
        showToast("과목명을 입력해 주세요.");
        return;
      }
      const canonicalName = curriculumCourseReference(nextName)?.name || nextName;
      const duplicate = courses.some((course, index) => index !== courseIndex && curriculumCourseAliasKey(course) === curriculumCourseAliasKey(canonicalName));
      if (duplicate) {
        showToast("같은 영역에 이미 있는 과목입니다.");
        return;
      }
      const previousMetadataKey = curriculumCourseAliasKey(currentName);
      const nextMetadataKey = curriculumCourseAliasKey(canonicalName);
      if (context.curriculum.courseMetadata?.[previousMetadataKey] && previousMetadataKey !== nextMetadataKey) {
        context.curriculum.courseMetadata[nextMetadataKey] = context.curriculum.courseMetadata[previousMetadataKey];
      }
      courses[courseIndex] = canonicalName;
      refreshCurriculumSemesterEditor(courseChip.dataset.curriculumIndex, courseChip.dataset.curriculumGrade, courseChip.dataset.curriculumSemester);
      return;
    }

    const removeCurriculumCourse = event.target.closest("[data-remove-curriculum-course]");
    if (removeCurriculumCourse) {
      const courseChip = removeCurriculumCourse.closest("[data-curriculum-course-drag]");
      const context = curriculumEditorContext(courseChip?.dataset.curriculumIndex, courseChip?.dataset.curriculumGrade, courseChip?.dataset.curriculumSemester);
      const courses = curriculumEditorCourseList(context, courseChip?.dataset.curriculumLane, courseChip?.dataset.curriculumOptionIndex);
      const courseIndex = Number(courseChip?.dataset.courseIndex);
      if (!courses?.[courseIndex]) return;
      courses.splice(courseIndex, 1);
      refreshCurriculumSemesterEditor(courseChip.dataset.curriculumIndex, courseChip.dataset.curriculumGrade, courseChip.dataset.curriculumSemester);
      return;
    }

    const addCurriculumCourse = event.target.closest("[data-add-curriculum-course]");
    if (addCurriculumCourse) {
      const context = curriculumEditorContext(addCurriculumCourse.dataset.curriculumIndex, addCurriculumCourse.dataset.curriculumGrade, addCurriculumCourse.dataset.curriculumSemester);
      const courses = curriculumEditorCourseList(context, addCurriculumCourse.dataset.curriculumLane, addCurriculumCourse.dataset.curriculumOptionIndex);
      if (!courses) return;
      state.curriculumCoursePicker = {
        curriculumIndex: Number(addCurriculumCourse.dataset.curriculumIndex),
        grade: Number(addCurriculumCourse.dataset.curriculumGrade),
        semester: Number(addCurriculumCourse.dataset.curriculumSemester),
        lane: addCurriculumCourse.dataset.curriculumLane,
        optionIndex: addCurriculumCourse.dataset.curriculumOptionIndex || "",
        title: addCurriculumCourse.dataset.curriculumLane === "option"
          ? context.semester.options[Number(addCurriculumCourse.dataset.curriculumOptionIndex)].label
          : addCurriculumCourse.dataset.curriculumPickerTitle || "과목 영역",
        selectedKeys: courses.map(curriculumCourseAliasKey).filter(Boolean),
        customCourses: [],
        customEntryOpen: false
      };
      state.curriculumCoursePickerSearch = "";
      state.curriculumCoursePickerCategory = "전체";
      openCurriculumCoursePickerInPlace();
      return;
    }

    if (event.target.closest("[data-cancel-curriculum-paste]")) {
      closeCurriculumPasteReview();
      return;
    }
    const pastePicker = state.curriculumCoursePicker;
    if (event.target.closest("[data-add-curriculum-paste]") && pastePicker?.pasteReview) {
      pastePicker.pasteReview.push("");
      refreshCurriculumPasteReview({ rebuildRows: true });
      root.querySelector(`[data-curriculum-paste-name="${pastePicker.pasteReview.length - 1}"]`)?.focus();
      return;
    }
    const removePastedCourse = event.target.closest("[data-remove-curriculum-paste]");
    if (removePastedCourse && pastePicker?.pasteReview) {
      const index = Number(removePastedCourse.dataset.removeCurriculumPaste);
      pastePicker.pasteReview.splice(index, 1);
      refreshCurriculumPasteReview({ rebuildRows: true });
      (root.querySelector(`[data-curriculum-paste-name="${Math.min(index, pastePicker.pasteReview.length - 1)}"]`)
        || root.querySelector("[data-add-curriculum-paste]"))?.focus();
      return;
    }
    if (event.target.closest("[data-confirm-curriculum-paste]") && pastePicker?.pasteReview) {
      const entries = curriculumPasteReviewEntries(pastePicker.pasteReview, curriculumCoursePickerCatalog(), pastePicker.selectedKeys)
        .filter((entry) => entry.key && !entry.duplicate);
      if (!entries.length || (pastePicker.lane !== "option" && pastePicker.lane !== "standalone" && entries.some((entry) => !entry.matched))) return;
      pastePicker.selectedKeys = [...new Set([...pastePicker.selectedKeys, ...entries.map((entry) => entry.key)])];
      pastePicker.customCourses = uniqueCourseNames([...(pastePicker.customCourses || []), ...entries.filter((entry) => !entry.matched).map((entry) => entry.name)]);
      state.curriculumCoursePickerSearch = "";
      state.curriculumCoursePickerCategory = "전체";
      closeCurriculumPasteReview();
      refreshCurriculumCoursePickerInPlace({ focusSearch: true });
      showToast(`${entries.length}과목을 선택했습니다. ‘이 영역 선택 완료’를 누르면 반영됩니다.`);
      return;
    }

    const curriculumPickerCourse = event.target.closest("[data-curriculum-picker-course]");
    if (curriculumPickerCourse && state.curriculumCoursePicker) {
      const key = curriculumPickerCourse.dataset.curriculumPickerCourse;
      const selected = new Set(state.curriculumCoursePicker.selectedKeys || []);
      if (selected.has(key)) selected.delete(key);
      else selected.add(key);
      state.curriculumCoursePicker.selectedKeys = [...selected];
      const isSelected = selected.has(key);
      curriculumPickerCourse.classList.toggle("is-selected", isSelected);
      curriculumPickerCourse.setAttribute("aria-pressed", String(isSelected));
      const marker = curriculumPickerCourse.querySelector("span");
      if (marker) marker.textContent = isSelected ? "✓" : "+";
      const selectionCount = root.querySelector("[data-curriculum-course-picker-overlay] footer > span > strong");
      if (selectionCount) selectionCount.textContent = String(selected.size);
      return;
    }

    const curriculumPickerCategory = event.target.closest("[data-curriculum-course-picker-category]");
    if (curriculumPickerCategory && state.curriculumCoursePicker) {
      state.curriculumCoursePickerCategory = curriculumPickerCategory.dataset.curriculumCoursePickerCategory || "전체";
      root.querySelectorAll("[data-curriculum-course-picker-category]").forEach((button) => {
        button.classList.toggle("is-selected", button.dataset.curriculumCoursePickerCategory === state.curriculumCoursePickerCategory);
      });
      refreshCurriculumCoursePickerInPlace({ resultsOnly: true });
      return;
    }

    const toggleCurriculumCustomCourse = event.target.closest("[data-toggle-curriculum-custom-course]");
    if (toggleCurriculumCustomCourse && state.curriculumCoursePicker) {
      state.curriculumCoursePicker.customEntryOpen = !state.curriculumCoursePicker.customEntryOpen;
      refreshCurriculumCoursePickerInPlace({ customOnly: true, focusCustom: state.curriculumCoursePicker.customEntryOpen });
      return;
    }

    if (event.target.closest("[data-confirm-curriculum-course-picker]") && state.curriculumCoursePicker) {
      const picker = state.curriculumCoursePicker;
      const context = curriculumEditorContext(picker.curriculumIndex, picker.grade, picker.semester);
      const courses = curriculumEditorCourseList(context, picker.lane, picker.optionIndex);
      if (!courses) return;
      const selected = new Set(picker.selectedKeys || []);
      const selectedNames = curriculumCoursePickerCatalog().filter((course) => selected.has(course.key)).map((course) => course.name);
      const customCourseKeys = new Set((picker.customCourses || []).map(curriculumCourseAliasKey).filter(Boolean));
      const selectedCustomCourses = selectedNames.filter((course) => customCourseKeys.has(curriculumCourseAliasKey(course)));
      if (selectedCustomCourses.length) {
        if (!context.curriculum.courseMetadata) context.curriculum.courseMetadata = {};
        selectedCustomCourses.forEach((course) => {
          context.curriculum.courseMetadata[curriculumCourseAliasKey(course)] = { category: "기타" };
        });
      }
      courses.splice(0, courses.length, ...uniqueCourseNames(selectedNames));
      closeCurriculumCoursePickerInPlace();
      refreshCurriculumSemesterEditor(picker.curriculumIndex, picker.grade, picker.semester);
      return;
    }

    if (event.target.closest("[data-cancel-curriculum-course-picker]")) {
      closeCurriculumCoursePickerInPlace();
      return;
    }

    const addCurriculumOption = event.target.closest("[data-add-curriculum-option]");
    if (addCurriculumOption) {
      const context = curriculumEditorContext(addCurriculumOption.dataset.curriculumIndex, addCurriculumOption.dataset.curriculumGrade, addCurriculumOption.dataset.curriculumSemester);
      if (!context) return;
      const optionNumber = context.semester.options.length + 1;
      const option = {
        id: `editor-${context.grade.grade}-${context.semester.semester}-${Date.now()}`,
        label: `옵션 ${optionNumber}`,
        choose: 1,
        courses: [],
        semester: context.semester.semester
      };
      const semesterEditor = addCurriculumOption.closest("[data-curriculum-semester-editor]");
      const optionsEditor = semesterEditor?.querySelector(".curriculum-options-editor");
      const optionElement = curriculumMarkupElement(curriculumOptionEditorMarkup(
        Number(addCurriculumOption.dataset.curriculumIndex),
        context.grade.grade,
        context.semester.semester,
        option,
        optionNumber - 1
      ));
      if (!semesterEditor || !optionsEditor || !optionElement) return;
      context.semester.options.push(option);
      optionsEditor.querySelector(".curriculum-no-options")?.remove();
      optionsEditor.append(optionElement);
      refreshCurriculumEditorSummaries();
      const semesterSummary = semesterEditor.querySelector("[data-curriculum-semester-summary]");
      const electiveSummary = semesterEditor.querySelector("[data-curriculum-elective-summary]");
      if (semesterSummary) semesterSummary.textContent = `공통·학교 지정 ${context.semester.common.length} · 선택 옵션 ${context.semester.options.length}`;
      if (electiveSummary) electiveSummary.textContent = `옵션 ${context.semester.options.length}개${context.semester.standalone.length ? ` · 기존 개별 ${context.semester.standalone.length}과목` : ""}`;
      requestAnimationFrame(() => {
        optionElement.scrollIntoView({ block: "nearest" });
        const optionInput = optionElement.querySelector("[data-curriculum-option-label]");
        optionInput?.focus({ preventScroll: true });
        optionInput?.select();
      });
      return;
    }

    const removeCurriculumOption = event.target.closest("[data-remove-curriculum-option]");
    if (removeCurriculumOption) {
      const context = curriculumEditorContext(removeCurriculumOption.dataset.curriculumIndex, removeCurriculumOption.dataset.curriculumGrade, removeCurriculumOption.dataset.curriculumSemester);
      const optionIndex = Number(removeCurriculumOption.dataset.curriculumOptionIndex);
      const option = context?.semester.options[optionIndex];
      if (!option) return;
      if (option.courses.length && !confirm(`${option.label}과 그 안의 ${option.courses.length}개 과목을 미리보기에서 삭제할까요?`)) return;
      context.semester.options.splice(optionIndex, 1);
      refreshCurriculumSemesterEditor(removeCurriculumOption.dataset.curriculumIndex, removeCurriculumOption.dataset.curriculumGrade, removeCurriculumOption.dataset.curriculumSemester);
      return;
    }

    if (event.target.closest("[data-clear-curriculum-preview]")) {
      await requestCurriculumLeave(closeCurriculumPreview);
      return;
    }

    const saveCurriculumDraftButton = event.target.closest("[data-save-curriculum-draft]");
    if (saveCurriculumDraftButton) {
      if (!state.pendingCurriculum || !schoolStore?.saveCurriculumDraft) return;
      preparePendingCurriculumForEditing();
      const curricula = pendingCurriculumItems();
      const schoolName = compactText(curricula[0]?.schoolName || state.pendingCurriculum.schoolName);
      const region = curricula[0]?.region || state.pendingCurriculum.region || "";
      if (!/^.+고등학교$/u.test(schoolName) || !SCHOOL_REGIONS.includes(region)) {
        showToast("임시저장 전에 학교명과 지역을 확인해 주세요.", 4500);
        return;
      }
      state.pendingCurriculumIdentity = { schoolName, region };
      applyPendingCurriculumIdentity(state.pendingCurriculum, state.pendingCurriculumIdentity);
      const entryMode = state.pendingCurriculum.sourceFormat === "manual"
        || curricula.every((curriculum) => curriculum.sourceFormat === "manual") ? "manual" : "upload";
      const publishButton = root.querySelector("[data-publish-curriculum]");
      const originalText = saveCurriculumDraftButton.textContent;
      saveCurriculumDraftButton.disabled = true;
      if (publishButton) publishButton.disabled = true;
      saveCurriculumDraftButton.textContent = "임시저장 중";
      try {
        const savedDraft = await schoolStore.saveCurriculumDraft({
          id: state.curriculumDraftId,
          schoolName,
          region,
          entryMode,
          data: pendingCurriculumWorkspaceSnapshot()
        });
        state.curriculumDraftId = savedDraft.id;
        state.curriculumDraftUpdatedAt = savedDraft.updatedAt;
        markPendingCurriculaSaved();
        const savedDate = new Date(savedDraft.updatedAt);
        const status = root.querySelector("[data-curriculum-draft-status]");
        const storageLabel = savedDraft.storage === "local" ? "이 브라우저에 임시저장" : "마지막 임시저장";
        if (status) status.textContent = `${storageLabel} ${Number.isNaN(savedDate.getTime()) ? "완료" : savedDate.toLocaleString("ko-KR")}`;
        const savedAt = Number.isNaN(savedDate.getTime()) ? "" : ` 저장 시각은 ${savedDate.toLocaleString("ko-KR")}입니다.`;
        showCurriculumAlert(
          "임시저장 완료",
          `${savedDraft.storage === "local" ? "현재 편제표를 이 브라우저에 임시저장했습니다." : "현재 편제표를 안전하게 임시저장했습니다."}${savedAt}`,
          "저장 완료",
          "success"
        );
      } catch (error) {
        console.error("편제표 임시저장 실패:", error);
        showCurriculumAlert("임시저장하지 못했습니다", localizedAccessError(error, "draft"), "임시저장 오류");
      } finally {
        saveCurriculumDraftButton.disabled = false;
        saveCurriculumDraftButton.textContent = originalText;
        if (publishButton) publishButton.disabled = false;
      }
      return;
    }

    const publishCurriculumButton = event.target.closest("[data-publish-curriculum]");
    if (publishCurriculumButton) {
      if (!state.pendingCurriculum || !schoolStore) return;
      let pendingCurricula;
      try {
        pendingCurricula = validatePendingCurriculumEdits([state.curriculumPreviewIndex]);
      } catch (error) {
        const validationMessage = error.message || "학교명, 지역, 입학년도와 각 선택 옵션을 확인해 주세요.";
        state.curriculumImportMessage = `수정 내용을 확인해 주세요. ${validationMessage}`;
        showCurriculumAlert("등록 전 확인할 항목이 있습니다", validationMessage, "편제표 등록 확인");
        return;
      }
      const publishingCurriculum = JSON.parse(JSON.stringify(pendingCurricula[0]));
      const workspaceSnapshot = pendingCurriculumWorkspaceSnapshot();
      const workspaceCurricula = Array.isArray(workspaceSnapshot.curricula) ? workspaceSnapshot.curricula : [workspaceSnapshot];
      const schoolName = compactText(publishingCurriculum.schoolName || workspaceSnapshot.schoolName);
      const region = publishingCurriculum.region || workspaceSnapshot.region || "";
      const entryMode = workspaceSnapshot.sourceFormat === "manual"
        || workspaceCurricula.every((curriculum) => curriculum.sourceFormat === "manual") ? "manual" : "upload";
      state.curriculumBusy = true;
      state.curriculumImportMessage = `현재 작업 화면의 ${publishingCurriculum.admissionYear}년 입학생 편제표를 DB에 저장하고 있습니다.`;
      const originalPublishText = publishCurriculumButton.textContent;
      const draftButton = root.querySelector("[data-save-curriculum-draft]");
      publishCurriculumButton.disabled = true;
      publishCurriculumButton.textContent = "DB에 저장 중";
      if (draftButton) draftButton.disabled = true;
      try {
        const result = await schoolStore.publishCurriculum(publishingCurriculum);
        let workspaceSaved = false;
        if (schoolStore.saveCurriculumDraft) {
          try {
            const savedDraft = await schoolStore.saveCurriculumDraft({
              id: state.curriculumDraftId,
              schoolName,
              region,
              entryMode,
              data: workspaceSnapshot
            });
            state.curriculumDraftId = savedDraft.id;
            state.curriculumDraftUpdatedAt = savedDraft.updatedAt;
            workspaceSaved = true;
          } catch (draftError) {
            console.warn("편제표 등록 후 작업본 보관 실패:", draftError);
          }
        }
        if (workspaceSaved) markPendingCurriculaSaved();
        else markPendingCurriculaSaved([state.curriculumPreviewIndex]);
        syncSchoolState(result);
        syncSimulationSubjects();
        const actionLabel = result.action === "updated" ? "교체" : "등록";
        const continueUploadFlow = state.accessRole === "teacher" && entryMode === "upload";
        state.curriculumImportMessage = `${state.selectedSchool?.name || "학교"} ${publishingCurriculum.admissionYear}년 입학생 편제표를 ${actionLabel}했습니다.`;
        state.curriculumBusy = false;
        refreshCurriculumPreviewSelectionInPlace({ pageChanged: true });
        showCurriculumAlert(
          `${publishingCurriculum.admissionYear}년 입학생 편제표 ${actionLabel} 완료`,
          workspaceSaved
            ? `현재 작업 화면의 편제표를 그대로 등록하고 마지막 작업본도 함께 보관했습니다.${continueUploadFlow ? " 확인을 누르면 다음 입학년도 업로드 화면으로 돌아갑니다." : " 확인을 누르면 편제표 등록 화면으로 돌아갑니다."}`
            : `현재 작업 화면의 편제표는 정상적으로 등록했습니다. 다만 마지막 작업본은 별도로 보관하지 못했습니다.${continueUploadFlow ? " 확인을 누르면 다음 입학년도 업로드 화면으로 돌아갑니다." : ""}`,
          "편제표 저장 완료",
          "success",
          continueUploadFlow
            ? () => returnToTeacherCurriculumUpload({ schoolName, region })
            : () => requestCurriculumLeave(closeCurriculumPreview)
        );
      } catch (error) {
        console.error("학교 편제표 공개 실패:", error);
        const publishErrorMessage = localizedAccessError(error, "publish");
        state.curriculumImportMessage = `저장하지 못했습니다. ${publishErrorMessage}`;
        showCurriculumAlert("편제표를 저장하지 못했습니다", publishErrorMessage, "편제표 저장 오류");
      } finally {
        state.curriculumBusy = false;
        if (publishCurriculumButton.isConnected) {
          publishCurriculumButton.disabled = false;
          publishCurriculumButton.textContent = originalPublishText;
        }
        if (draftButton?.isConnected) draftButton.disabled = false;
        updateChrome();
      }
      return;
    }

    const deleteCurriculumButton = event.target.closest("[data-delete-curriculum]");
    if (deleteCurriculumButton) {
      const schoolName = state.selectedSchool?.name || "선택한 학교";
      const admissionYear = state.curriculum?.admissionYear || "현재";
      if (!confirm(`${schoolName} ${admissionYear}학년도 편제표를 삭제할까요? 삭제한 데이터는 복구할 수 없습니다.`)) return;
      deleteCurriculumButton.disabled = true;
      try {
        const result = await schoolStore?.deleteCurriculum(deleteCurriculumButton.dataset.curriculumId);
        syncSchoolState(result);
        syncSimulationSubjects();
        renderAdmin();
        showToast("편제표를 삭제했습니다.", 4000);
      } catch (error) {
        console.error("학교 편제표 삭제 실패:", error);
        showToast(`삭제하지 못했습니다. ${error.message || "관리자 권한을 확인해 주세요."}`, 4500);
        renderAdmin();
      }
      return;
    }

    if (event.target.closest("[data-edit-curriculum]")) {
      if (state.accessRole !== "admin" || !state.curriculum) {
        showToast("관리자 로그인 후 편제표를 선택해 주세요.", 4000);
        return;
      }
      state.pendingCurriculum = createStoredCurriculumImport();
      state.curriculumPreviewIndex = 0;
      state.curriculumPreviewGradeIndex = 0;
      state.curriculumYearPickerOpen = false;
      state.curriculumRegionPickerOpen = false;
      state.curriculumCoursePicker = null;
      state.curriculumImportMessage = `${state.selectedSchool.name} ${state.curriculum.admissionYear}학년도 편제표를 불러왔습니다.`;
      preparePendingCurriculumForEditing();
      markPendingCurriculaSaved();
      renderAdmin();
      requestAnimationFrame(() => root.querySelector(".curriculum-preview-close")?.focus({ preventScroll: true }));
      return;
    }

    const deleteSchoolButton = event.target.closest("[data-delete-school]");
    if (deleteSchoolButton) {
      const schoolName = state.selectedSchool?.name || "선택한 학교";
      if (!confirm(`${schoolName}와 이 학교에 등록된 모든 편제표를 삭제할까요? 삭제한 데이터는 복구할 수 없습니다.`)) return;
      deleteSchoolButton.disabled = true;
      try {
        const result = await schoolStore?.deleteSchool(deleteSchoolButton.dataset.schoolId);
        syncSchoolState(result);
        syncSimulationSubjects();
        renderAdmin();
        showToast(`${schoolName}의 연동 데이터를 삭제했습니다.`, 4000);
      } catch (error) {
        console.error("학교 연동 데이터 삭제 실패:", error);
        showToast(`삭제하지 못했습니다. ${error.message || "관리자 권한을 확인해 주세요."}`, 4500);
        renderAdmin();
      }
      return;
    }

    if (event.target.closest("[data-school-signout]")) {
      try {
        await schoolStore?.signOut();
        syncSchoolState();
        closeSchoolAuthDialog();
        renderAdmin();
        showToast("데이터 연동 권한에서 로그아웃했습니다.");
      } catch (error) {
        showToast(`로그아웃하지 못했습니다. ${error.message || "다시 시도해 주세요."}`, 4000);
      }
      return;
    }

    const subjectCategory = event.target.closest("[data-subject-category]");
    if (subjectCategory) {
      state.subjectCategory = subjectCategory.dataset.subjectCategory;
      state.subjectPage = 1;
      renderSubjects();
      return;
    }

    const simulationAdd = event.target.closest("[data-simulation-add]");
    if (simulationAdd) {
      const subject = simulationAdd.dataset.simulationAdd;
      const wasSelected = state.simulationSubjects.includes(subject);
      state.simulationSubjects = wasSelected
        ? state.simulationSubjects.filter((item) => item !== subject)
        : [...state.simulationSubjects, subject];
      renderSubjects();
      showToast(wasSelected ? "모의 수강신청에서 과목을 제거했습니다." : "모의 수강신청에 과목을 추가했습니다.");
      return;
    }

    const simulationSubject = event.target.closest("[data-simulation-subject]");
    if (simulationSubject) {
      const subject = simulationSubject.dataset.simulationSubject;
      state.simulationSubjects = state.simulationSubjects.includes(subject)
        ? state.simulationSubjects.filter((item) => item !== subject)
        : [...state.simulationSubjects, subject];
      renderSimulation();
      return;
    }

    if (event.target.closest("[data-clear-simulation]")) {
      state.simulationSubjects = [];
      renderSimulation();
      showToast("선택한 과목을 모두 해제했습니다.");
      return;
    }

    const pageButton = event.target.closest("[data-page-scope]");
    if (pageButton && !pageButton.disabled) {
      const page = Math.max(1, Number(pageButton.dataset.page) || 1);
      if (pageButton.dataset.pageScope === "subjects") {
        state.subjectPage = page;
        renderSubjects();
      } else if (state.pendingImport) {
        state.pendingImport.previewPage = page;
        renderAdmin();
        document.querySelector(".preview-card")?.scrollIntoView({ behavior: "smooth", block: "start" });
      }
      return;
    }

    const recordButton = event.target.closest("[data-record-index]");
    if (recordButton) {
      openRecord(Number(recordButton.dataset.recordIndex));
      return;
    }
    if (event.target.closest("[data-run-validation]")) {
      await analyzeSelectedSheet();
      return;
    }
    if (event.target.closest("[data-apply-database]")) {
      await saveDatabase();
      return;
    }
    if (event.target.closest("[data-export-json]")) {
      exportJson();
      return;
    }
    if (event.target.closest("[data-clear-preview]")) {
      state.pendingImport = null;
      state.workbook = null;
      state.selectedSheet = "";
      state.importStatus = "idle";
      state.importMessage = "";
      renderAdmin();
      return;
    }
    if (event.target.closest("[data-reset-database]")) {
      if (confirm("관리자 업로드 DB와 이 화면의 작은 설정값을 모두 지우고 기본 DB로 돌아갈까요?")) await resetDatabase({ clearUiSettings: true });
      return;
    }
    if (event.target.closest("[data-restore-default]")) {
      if (confirm("현재 업로드 DB를 제거하고 저장소의 최신 data/database.json으로 복원할까요?")) await resetDatabase({ clearUiSettings: false });
    }
  });

  root.addEventListener("keydown", (event) => {
    if (event.target.closest("[data-print-view], [data-pdf-view], [data-image-view]")) return;
    const card = event.target.closest(".course-record-card[data-record-index]");
    if (!card || (event.key !== "Enter" && event.key !== " ")) return;
    event.preventDefault();
    openRecord(Number(card.dataset.recordIndex));
  });

  root.addEventListener("paste", (event) => {
    if (!event.target.matches("[data-curriculum-course-picker-search]")) return;
    const text = event.clipboardData?.getData("text/plain") || "";
    if (!text.trim()) return;
    event.preventDefault();
    openCurriculumPasteReview(parsePastedCurriculumCourses(text));
  });

  root.addEventListener("keydown", (event) => {
    const select = event.target.closest(".curriculum-copy-select");
    if (!select) return;
    const toggle = select.querySelector("[data-curriculum-copy-toggle]");
    const list = select.querySelector(".curriculum-year-options");
    const options = [...list.querySelectorAll("[role='option']")];
    if (event.key === "Escape" && !list.hidden) {
      event.preventDefault();
      event.stopPropagation();
      list.hidden = true;
      toggle.setAttribute("aria-expanded", "false");
      toggle.focus();
    } else if (["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key) && options.length) {
      event.preventDefault();
      const current = options.indexOf(document.activeElement);
      const next = event.key === "Home" ? 0 : event.key === "End" ? options.length - 1
        : (current + (event.key === "ArrowUp" ? -1 : 1) + options.length) % options.length;
      list.hidden = false;
      toggle.setAttribute("aria-expanded", "true");
      options[next].focus();
    }
  });

  root.addEventListener("focusout", (event) => {
    const select = event.target.closest(".curriculum-copy-select");
    if (!select || select.contains(event.relatedTarget)) return;
    select.querySelector(".curriculum-year-options").hidden = true;
    select.querySelector("[data-curriculum-copy-toggle]").setAttribute("aria-expanded", "false");
  });

  root.addEventListener("input", (event) => {
    if (event.target.matches("[data-curriculum-paste-name]") && state.curriculumCoursePicker?.pasteReview) {
      state.curriculumCoursePicker.pasteReview[Number(event.target.dataset.curriculumPasteName)] = event.target.value;
      refreshCurriculumPasteReview();
      return;
    }
    if (event.target.matches("[data-simulation-validation-search]")) {
      state.simulationValidationSearch = event.target.value;
      const results = simulationValidationPickerResults(event.target.value);
      const list = root.querySelector("[data-simulation-validation-department-list]");
      const count = root.querySelector("[data-simulation-validation-picker-count]");
      const resultsPanel = root.querySelector("[data-simulation-validation-results-panel]");
      if (list) list.innerHTML = results.markup;
      if (resultsPanel) resultsPanel.hidden = !results.hasSearch;
      if (count) {
        count.textContent = results.hasSearch ? `검색 결과 ${results.count.toLocaleString("ko-KR")}개 학과` : "";
      }
      if (results.hasSearch) requestAnimationFrame(() => {
        const firstResult = resultsPanel?.querySelector(".simulation-validation-department-group, .simulation-validation-picker-empty") || resultsPanel;
        const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
        firstResult?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "nearest" });
      });
      return;
    }
    if (event.target.matches("[data-simulation-school-search]")) {
      state.simulationSchoolSearch = event.target.value;
      refreshSimulationSchoolResultsInPlace();
      return;
    }
    if (event.target.matches("[data-simulation-history-search]")) {
      const value = event.target.value;
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => {
        state.simulationHistorySearch = value;
        renderSimulation();
        const input = root.querySelector("[data-simulation-history-search]");
        input?.focus();
        input?.setSelectionRange(value.length, value.length);
      }, 100);
    }
    if (event.target.matches("[data-curriculum-course-picker-search]")) {
      const value = event.target.value;
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => {
        state.curriculumCoursePickerSearch = value;
        refreshCurriculumCoursePickerInPlace({ focusSearch: true, resultsOnly: true });
      }, 100);
    }
    if (event.target.matches("[data-recommend-department-search]")) {
      state.recommendDepartmentSearch = event.target.value;
      refreshRecommendDepartmentSearchInPlace();
      return;
    }
    if (event.target.matches("[data-department-search]")) {
      state.departmentSearch = event.target.value;
      refreshDepartmentSearchInPlace();
      return;
    }
    if (event.target.matches("[data-subject-search]")) {
      state.subjectSearch = event.target.value;
      state.subjectPage = 1;
      refreshSubjectSearchInPlace();
      return;
    }
    if (event.target.matches("[data-preview-search]") && state.pendingImport) {
      state.pendingImport.previewSearch = event.target.value;
      state.pendingImport.previewPage = 1;
      refreshPreviewSearchInPlace();
      return;
    }
  });

  root.addEventListener("submit", async (event) => {
    const customCourseForm = event.target.closest("[data-curriculum-custom-course-form]");
    if (customCourseForm) {
      event.preventDefault();
      const picker = state.curriculumCoursePicker;
      const input = customCourseForm.querySelector("input[name='customCourse']");
      const enteredName = compactText(input?.value);
      if (!picker || !input || !enteredName) {
        showToast("직접 추가할 과목명을 입력해 주세요.");
        input?.focus();
        return;
      }
      const reference = curriculumCourseReference(enteredName);
      const courseName = reference?.name || enteredName;
      const courseKey = curriculumCourseAliasKey(courseName);
      if (!courseKey) {
        showToast("과목명을 확인해 주세요.");
        input.focus();
        input.select();
        return;
      }
      const selected = new Set(picker.selectedKeys || []);
      if (selected.has(courseKey)) {
        showToast("이미 선택한 과목입니다.");
        input.focus();
        input.select();
        return;
      }
      selected.add(courseKey);
      picker.selectedKeys = [...selected];
      if (!reference) picker.customCourses = uniqueCourseNames([...(picker.customCourses || []), courseName]);
      input.value = "";
      if (!reference) {
        state.curriculumCoursePickerSearch = "";
        state.curriculumCoursePickerCategory = "기타";
        const searchInput = root.querySelector("[data-curriculum-course-picker-search]");
        if (searchInput) searchInput.value = "";
      }
      picker.customEntryOpen = false;
      refreshCurriculumCoursePickerInPlace();
      showToast(reference ? `${courseName} 과목을 선택했습니다.` : `${courseName}을(를) 기타 과목으로 추가했습니다.`);
      return;
    }
    const keywordForm = event.target.closest("[data-recommend-keyword-form]");
    if (keywordForm) {
      event.preventDefault();
      const value = compactText(new FormData(keywordForm).get("keyword"));
      if (!value) {
        showToast("관심 분야나 세부 진로 키워드를 입력해 주세요.");
        return;
      }
      if (state.recommendKeywords.length >= 3) {
        showToast("키워드는 최대 3개까지 입력할 수 있습니다.");
        return;
      }
      if (state.recommendKeywords.some((keyword) => normalizedCourseName(keyword) === normalizedCourseName(value))) {
        showToast("이미 입력한 키워드입니다.");
        return;
      }
      state.recommendKeywords = [...state.recommendKeywords, value];
      renderRecommend();
      requestAnimationFrame(() => root.querySelector("[data-recommend-keyword-form] input:not(:disabled)")?.focus());
      return;
    }
    const teacherPasswordForm = event.target.closest("[data-teacher-password-form]");
    const teacherSchoolForm = event.target.closest("[data-teacher-school-form]");
    const teacherUploadForm = event.target.closest("[data-teacher-upload-form]");
    const adminForm = event.target.closest("[data-admin-login-form]");
    const form = teacherPasswordForm || teacherSchoolForm || teacherUploadForm || adminForm;
    if (!form) return;
    event.preventDefault();
    const formData = new FormData(form);
    const button = form.querySelector("button[type='submit']");
    const originalButtonText = button?.textContent || "로그인";
    if (button) {
      button.disabled = true;
      button.textContent = teacherSchoolForm ? "학교 확인 중" : teacherUploadForm ? "업로드 확인 중" : "로그인 중";
    }
    try {
      if (teacherPasswordForm) {
        const result = await schoolStore.signInTeacher(String(formData.get("password") || ""));
        syncSchoolState(result);
        state.schoolAuthStep = 2;
        renderAdmin();
        requestAnimationFrame(() => root.querySelector(state.schoolAuthRegion ? "[data-teacher-school-form] input[name='schoolName']" : "[data-school-auth-region-toggle]")?.focus({ preventScroll: true }));
        return;
      }
      if (teacherSchoolForm) {
        const pendingAction = state.pendingCurriculumAction;
        const rawSchoolName = compactText(formData.get("schoolName"));
        const region = compactText(formData.get("region"));
        state.schoolAuthSchoolName = rawSchoolName;
        if (!/^.+고등학교$/u.test(rawSchoolName)) throw new Error("OO 고등학교 형식으로 작성해 주세요");
        const schoolName = completeSchoolName(rawSchoolName);
        state.schoolAuthSchoolName = schoolName;
        state.schoolAuthRegion = region;
        if (!SCHOOL_REGIONS.includes(region)) throw new Error("지역을 선택해 주세요.");
        const identity = { schoolName, region };
        const draft = await schoolStore.loadCurriculumDraft?.(identity);
        state.pendingCurriculumIdentity = identity;
        if (pendingAction === "upload") {
          if (schoolStore.refreshSchools) syncSchoolState(await schoolStore.refreshSchools());
          resetCurriculumDraftState({ clearIdentity: false });
          state.uploadCurriculumDraft = draft || null;
          state.schoolAuthStep = 3;
          renderAdmin();
          requestAnimationFrame(() => root.querySelector("[data-upload-year-select]")?.focus({ preventScroll: true }));
        } else if (draft) {
          closeSchoolAuthDialog();
          openStoredCurriculumDraft(draft, identity);
          showToast(draft.storage === "local" ? "이 브라우저에 저장된 마지막 작업을 불러왔습니다." : "이 학교의 마지막 임시저장본을 불러왔습니다.", 4500);
        } else {
          resetCurriculumDraftState({ clearIdentity: false });
          closeSchoolAuthDialog();
          renderAdmin();
          showToast("학교 정보를 확인했습니다.");
          if (pendingAction) await startPendingCurriculumAction(pendingAction);
        }
        return;
      }
      if (teacherUploadForm) {
        const admissionYear = Number(state.schoolAuthUploadYear);
        const fileInput = form.querySelector(`[data-auth-curriculum-file][data-upload-admission-year="${admissionYear}"]`);
        const file = fileInput?.files?.[0];
        if (!SUPPORTED_ADMISSION_YEARS.includes(admissionYear) || !file) throw new Error(`${admissionYear || "선택한"}학년도 신입생 편제표 파일을 선택해 주세요.`);
        const curriculumFiles = [{ file, admissionYear }];
        closeSchoolAuthDialog();
        renderAdmin();
        await reviewCurriculumFiles(curriculumFiles);
        return;
      }
      const result = await schoolStore.signInAdmin(String(formData.get("email") || "").trim(), String(formData.get("password") || ""));
      syncSchoolState(result);
      closeSchoolAuthDialog();
      renderAdmin();
      void loadAdminVisitorStatistics({ force: true });
      showToast("관리자 권한으로 로그인했습니다.");
    } catch (error) {
      console.error("데이터 연동 권한 확인 실패:", error);
      const errorContext = teacherSchoolForm ? "school" : teacherUploadForm ? "upload" : teacherPasswordForm ? "teacher" : "admin";
      showCurriculumAlert(
        teacherSchoolForm ? "학교 정보를 확인해 주세요" : teacherUploadForm ? "업로드 파일을 확인해 주세요" : "로그인에 실패했습니다",
        localizedAccessError(error, errorContext),
        teacherSchoolForm ? "학교 정보 오류" : teacherUploadForm ? "파일 선택 오류" : "로그인 오류"
      );
      if (button) {
        button.disabled = false;
        button.textContent = originalButtonText;
      }
    }
  });

  root.addEventListener("change", async (event) => {
    if (event.target.matches("[data-visitor-chart-month]") && state.accessRole === "admin") {
      if (/^\d{4}-(0[1-9]|1[0-2])$/.test(event.target.value)) state.visitorChartMonth = event.target.value;
      renderAdmin();
      return;
    }

    if (event.target.matches("[data-visitor-chart-year]") && state.accessRole === "admin") {
      if (/^\d{4}$/.test(event.target.value)) state.visitorChartYear = event.target.value;
      renderAdmin();
      return;
    }

    if (event.target.matches("[data-auth-curriculum-file]")) {
      let file = event.target.files?.[0];
      const extension = String(file?.name || "").split(".").pop().toLocaleLowerCase("en");
      if (file && !CURRICULUM_FILE_EXTENSIONS.includes(extension)) {
        event.target.value = "";
        file = null;
        showCurriculumAlert("업로드 파일을 확인해 주세요", `${CURRICULUM_FILE_FORMATS} 파일을 업로드해 주세요.`, "파일 형식 안내");
      }
      const slot = event.target.closest("[data-upload-year-slot]");
      const fileName = slot?.querySelector("[data-upload-file-name]");
      const yearChoice = root.querySelector(`[data-upload-year-choice="${event.target.dataset.uploadAdmissionYear}"]`);
      slot?.classList.toggle("has-file", Boolean(file));
      yearChoice?.classList.toggle("has-file", Boolean(file));
      if (fileName) fileName.textContent = file ? file.name : "선택된 파일 없음";
      const status = yearChoice?.querySelector("[data-upload-year-status]");
      if (status) {
        const isLinked = yearChoice?.dataset.uploadYearLinked === "true";
        status.classList.toggle("is-linked", isLinked && !file);
        status.textContent = file ? "파일 선택됨" : isLinked ? "업로드 완료" : "업로드 전";
      }
      const submitButton = root.querySelector("[data-upload-year-submit]");
      if (submitButton && Number(state.schoolAuthUploadYear) === Number(event.target.dataset.uploadAdmissionYear)) {
        submitButton.hidden = false;
        submitButton.disabled = !file;
      }
      return;
    }
    if (event.target.matches("[data-curriculum-school-name]")) {
      const rawSchoolName = compactText(event.target.value);
      if (!/^.+고등학교$/u.test(rawSchoolName)) {
        const currentSchoolName = compactText(pendingCurriculumItems()[0]?.schoolName || state.pendingCurriculum?.schoolName);
        event.target.value = currentSchoolName;
        showCurriculumAlert("학교명 형식을 확인해 주세요", "OO 고등학교 형식으로 작성해 주세요", "학교명 입력 안내");
        return;
      }
      const schoolName = completeSchoolName(rawSchoolName);
      pendingCurriculumItems().forEach((curriculum) => { curriculum.schoolName = schoolName; });
      if (state.pendingCurriculum) state.pendingCurriculum.schoolName = schoolName;
      preparePendingCurriculumForEditing();
      event.target.value = schoolName;
      return;
    }
    if (event.target.matches("[data-curriculum-region-edit]")) {
      const region = SCHOOL_REGIONS.includes(event.target.value) ? event.target.value : "";
      pendingCurriculumItems().forEach((curriculum) => { curriculum.region = region; });
      if (state.pendingCurriculum) state.pendingCurriculum.region = region;
      preparePendingCurriculumForEditing();
      return;
    }
    if (event.target.matches("[data-curriculum-option-label], [data-curriculum-option-choose]")) {
      const context = curriculumEditorContext(event.target.dataset.curriculumIndex, event.target.dataset.curriculumGrade, event.target.dataset.curriculumSemester);
      const option = context?.semester.options[Number(event.target.dataset.curriculumOptionIndex)];
      if (!option) return;
      if (event.target.matches("[data-curriculum-option-label]")) {
        option.label = compactText(event.target.value) || `옵션 ${Number(event.target.dataset.curriculumOptionIndex) + 1}`;
        event.target.value = option.label;
      } else {
        option.choose = Math.max(1, Math.floor(Number(event.target.value) || 1));
        event.target.value = String(option.choose);
      }
      preparePendingCurriculumForEditing();
      return;
    }
    if (event.target.matches("[data-excel-input]") && event.target.files?.[0]) {
      await readExcelFile(event.target.files[0]);
    }
    if (event.target.matches("[data-sheet-select]")) {
      state.selectedSheet = event.target.value;
      state.settings.lastSheet = state.selectedSheet;
      store.saveSettings(state.settings);
      await analyzeSelectedSheet();
    }
    if (event.target.matches("[data-error-only]") && state.pendingImport) {
      state.pendingImport.errorOnly = event.target.checked;
      state.pendingImport.previewPage = 1;
      renderAdmin();
    }
  });

  root.addEventListener("dragstart", (event) => {
    const courseChip = event.target.closest("[data-curriculum-course-drag]");
    if (!courseChip) return;
    curriculumDragPayload = {
      curriculumIndex: Number(courseChip.dataset.curriculumIndex),
      grade: Number(courseChip.dataset.curriculumGrade),
      semester: Number(courseChip.dataset.curriculumSemester),
      lane: courseChip.dataset.curriculumLane,
      optionIndex: courseChip.dataset.curriculumOptionIndex === undefined ? "" : Number(courseChip.dataset.curriculumOptionIndex),
      courseIndex: Number(courseChip.dataset.courseIndex)
    };
    courseChip.classList.add("is-dragging");
    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = "move";
      event.dataTransfer.setData("text/plain", JSON.stringify(curriculumDragPayload));
    }
  });

  root.addEventListener("dragover", (event) => {
    const dropzone = event.target.closest("[data-curriculum-course-dropzone]");
    if (!dropzone || !curriculumDragPayload) return;
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = "move";
    root.querySelectorAll(".curriculum-course-dropzone.is-drag-over").forEach((zone) => {
      if (zone !== dropzone) zone.classList.remove("is-drag-over");
    });
    dropzone.classList.add("is-drag-over");
  });

  root.addEventListener("dragleave", (event) => {
    const dropzone = event.target.closest("[data-curriculum-course-dropzone]");
    if (dropzone && !dropzone.contains(event.relatedTarget)) dropzone.classList.remove("is-drag-over");
  });

  root.addEventListener("drop", (event) => {
    const dropzone = event.target.closest("[data-curriculum-course-dropzone]");
    if (!dropzone || !curriculumDragPayload) return;
    event.preventDefault();
    const sourceContext = curriculumEditorContext(curriculumDragPayload.curriculumIndex, curriculumDragPayload.grade, curriculumDragPayload.semester);
    const sourceCourses = curriculumEditorCourseList(sourceContext, curriculumDragPayload.lane, curriculumDragPayload.optionIndex);
    const targetContext = curriculumEditorContext(dropzone.dataset.curriculumIndex, dropzone.dataset.curriculumGrade, dropzone.dataset.curriculumSemester);
    const targetCourses = curriculumEditorCourseList(targetContext, dropzone.dataset.curriculumLane, dropzone.dataset.curriculumOptionIndex);
    const sourceIndex = curriculumDragPayload.courseIndex;
    const course = sourceCourses?.[sourceIndex];
    if (!course || !targetCourses) return;
    const sameList = sourceCourses === targetCourses;
    if (!sameList && targetCourses.some((targetCourse) => curriculumCourseAliasKey(targetCourse) === curriculumCourseAliasKey(course))) {
      showToast("이동할 영역에 같은 과목이 이미 있습니다.");
      return;
    }
    const targetChip = event.target.closest("[data-curriculum-course-drag]");
    let targetIndex = targetChip && targetChip.closest("[data-curriculum-course-dropzone]") === dropzone
      ? Number(targetChip.dataset.courseIndex)
      : targetCourses.length;
    sourceCourses.splice(sourceIndex, 1);
    if (sameList && sourceIndex < targetIndex) targetIndex -= 1;
    targetCourses.splice(Math.max(0, targetIndex), 0, course);
    if (sourceContext.curriculum !== targetContext.curriculum) {
      const metadataKey = curriculumCourseAliasKey(course);
      const metadata = sourceContext.curriculum.courseMetadata?.[metadataKey];
      if (metadata) {
        if (!targetContext.curriculum.courseMetadata) targetContext.curriculum.courseMetadata = {};
        targetContext.curriculum.courseMetadata[metadataKey] = metadata;
      }
    }
    const sourceLocation = { ...curriculumDragPayload };
    const targetLocation = {
      curriculumIndex: Number(dropzone.dataset.curriculumIndex),
      grade: Number(dropzone.dataset.curriculumGrade),
      semester: Number(dropzone.dataset.curriculumSemester)
    };
    curriculumDragPayload = null;
    preparePendingCurriculumForEditing();
    refreshCurriculumSemesterEditor(sourceLocation.curriculumIndex, sourceLocation.grade, sourceLocation.semester);
    if (sourceLocation.curriculumIndex !== targetLocation.curriculumIndex || sourceLocation.grade !== targetLocation.grade || sourceLocation.semester !== targetLocation.semester) {
      refreshCurriculumSemesterEditor(targetLocation.curriculumIndex, targetLocation.grade, targetLocation.semester);
    }
  });

  root.addEventListener("dragend", () => {
    curriculumDragPayload = null;
    root.querySelectorAll(".curriculum-editor-course.is-dragging, .curriculum-course-dropzone.is-drag-over").forEach((element) => element.classList.remove("is-dragging", "is-drag-over"));
  });

  ["dragenter", "dragover"].forEach((type) => root.addEventListener(type, (event) => {
    const zone = event.target.closest("[data-upload-zone]");
    if (!zone || state.busy) return;
    event.preventDefault();
    zone.classList.add("is-dragging");
  }));

  ["dragleave", "drop"].forEach((type) => root.addEventListener(type, async (event) => {
    const zone = event.target.closest("[data-upload-zone]");
    if (!zone || state.busy) return;
    event.preventDefault();
    zone.classList.remove("is-dragging");
    if (type === "drop" && event.dataTransfer?.files?.[0]) await readExcelFile(event.dataTransfer.files[0]);
  }));

  document.addEventListener("click", async (event) => {
    const navigationButton = event.target.closest("[data-nav-href], .app-brand");
    if (navigationButton) {
      event.preventDefault();
      const navigationHref = navigationButton.dataset.navHref || navigationButton.getAttribute("href");
      if (navigationHref) await requestCurriculumLeave(() => {
        schoolStore?.prepareInternalNavigation?.();
        window.CourseChatbot?.prepareInternalNavigation?.();
        location.assign(navigationHref);
      });
      return;
    }

    const returnToRecommendMenu = event.target.closest("#record-dialog [data-return-recommend-menu]");
    if (returnToRecommendMenu) {
      state.recommendSection = "";
      state.recommendDepartmentId = "";
      openRecommendFieldDialog(state.recommendField);
      return;
    }

    const returnToRecommend = event.target.closest("#record-dialog [data-return-recommend-field]");
    if (returnToRecommend) {
      state.recommendSection = "departments";
      state.recommendDepartmentId = "";
      openRecommendFieldDialog(state.recommendField);
      return;
    }

    const recommendSection = event.target.closest("#record-dialog [data-recommend-section]");
    if (recommendSection) {
      state.recommendSection = recommendSection.dataset.recommendSection;
      state.recommendDepartmentId = "";
      openRecommendFieldDialog(state.recommendField);
      return;
    }

    const recommendDepartment = event.target.closest("#record-dialog [data-recommend-department]");
    if (recommendDepartment) {
      state.recommendDepartmentId = recommendDepartment.dataset.recommendDepartment;
      openDepartment(state.recommendDepartmentId, { fromRecommend: true });
      return;
    }

    const modalCompareToggle = event.target.closest("#record-dialog [data-compare-toggle]");
    if (modalCompareToggle) {
      const id = modalCompareToggle.dataset.compareToggle;
      const wasSelected = state.comparisonIds.includes(id);
      if (!toggleComparisonSelection(id)) return;
      renderComparisonHost();
      if (!wasSelected && state.comparisonIds.length === 2) openComparisonResult();
      else if (state.tab === "recommend" && state.recommendField) openRecommendFieldDialog(state.recommendField);
      return;
    }

    const comparisonChoice = event.target.closest("#record-dialog [data-comparison-choice]");
    if (comparisonChoice) {
      const id = comparisonChoice.dataset.comparisonChoice;
      const wasSelected = state.comparisonIds.includes(id);
      if (!toggleComparisonSelection(id)) return;
      renderComparisonHost();
      if (!wasSelected && state.comparisonIds.length === 2) openComparisonResult();
      else openComparisonPicker();
      return;
    }

    const comparisonFieldFilter = event.target.closest("#record-dialog [data-comparison-field-filter]");
    if (comparisonFieldFilter) {
      const panel = comparisonFieldFilter.closest(".comparison-search-panel");
      if (!panel) return;
      const field = comparisonFieldFilter.dataset.comparisonFieldFilter || "";
      panel.dataset.comparisonActiveField = field;
      panel.querySelectorAll("[data-comparison-field-filter]").forEach((button) => {
        const active = button === comparisonFieldFilter;
        button.classList.toggle("is-active", active);
        button.setAttribute("aria-pressed", String(active));
      });
      applyComparisonChoiceFilter();
      return;
    }

    const comparisonRemoveSlot = event.target.closest("#record-dialog [data-comparison-remove-slot]");
    if (comparisonRemoveSlot) {
      const slot = Number(comparisonRemoveSlot.dataset.comparisonRemoveSlot);
      if (slot !== 0 && slot !== 1) return;
      state.comparisonIds = state.comparisonIds.filter((_, index) => index !== slot);
      state.comparisonOpen = false;
      renderComparisonHost();
      openComparisonPicker();
      return;
    }

    if (event.target.closest("#record-dialog [data-clear-comparison]")) {
      state.comparisonIds = [];
      state.comparisonOpen = false;
      renderComparisonHost();
      openComparisonPicker();
      return;
    }

    if (event.target.closest("#record-dialog [data-open-comparison-result]")) {
      openComparisonResult();
      return;
    }

    if (event.target.closest("#record-dialog [data-close-comparison]")) {
      state.comparisonOpen = false;
      openComparisonPicker();
      return;
    }

    const majorBookUniversities = event.target.closest("#record-dialog [data-major-book-universities]");
    if (majorBookUniversities) {
      const departmentId = majorBookUniversities.dataset.departmentId;
      const bookIndex = Number(majorBookUniversities.dataset.bookIndex);
      const isExpanded = state.dialogDepartmentId === departmentId && state.dialogBookIndex === bookIndex;
      state.dialogDepartmentId = departmentId;
      state.dialogBookIndex = isExpanded ? -1 : bookIndex;
      openDepartment(departmentId, { keepBook: true });
      if (!isExpanded) requestAnimationFrame(() => detailContent.querySelector(".major-book-university-reveal")?.scrollIntoView({ behavior: "smooth", block: "nearest" }));
      return;
    }

    const majorCourse = event.target.closest("#record-dialog [data-major-course]");
    if (majorCourse) {
      openCourseGuideByName(majorCourse.dataset.majorCourse || "");
      return;
    }

    const majorSubject = event.target.closest("#record-dialog [data-major-subject-universities]");
    if (majorSubject) {
      const isExpanded = state.dialogDepartmentId === majorSubject.dataset.departmentId
        && state.dialogSubjectKind === majorSubject.dataset.subjectKind
        && state.dialogSubjectName === majorSubject.dataset.subjectName;
      state.dialogDepartmentId = majorSubject.dataset.departmentId;
      state.dialogSubjectKind = isExpanded ? "" : majorSubject.dataset.subjectKind;
      state.dialogSubjectName = isExpanded ? "" : majorSubject.dataset.subjectName;
      openDepartment(state.dialogDepartmentId, { keepSubject: true });
      if (!isExpanded) requestAnimationFrame(() => detailContent.querySelector(".university-reveal")?.scrollIntoView({ behavior: "smooth", block: "nearest" }));
      return;
    }
    if (event.target.closest("[data-dialog-close]")) {
      closeDetailDialog();
      return;
    }
    const picker = document.querySelector(".header-school-picker");
    const trigger = event.target.closest(".header-school-picker [data-school-trigger]");
    const menu = picker?.querySelector("[data-school-menu]");
    const schoolDisconnect = event.target.closest(".header-school-picker [data-school-disconnect]");
    if (schoolDisconnect && schoolStore) {
      const schoolName = state.selectedSchool?.name || "학교";
      schoolDisconnect.disabled = true;
      try {
        const result = await schoolStore.disconnectSchool();
        syncSchoolState(result);
        syncSimulationSubjects();
        state.headerSchoolSearch = "";
        state.schoolPickerPendingId = "";
        state.subjectCategory = "전체";
        state.subjectPage = 1;
        render();
        showToast(`${schoolName} 연동을 해제했습니다.`);
      } catch (error) {
        schoolDisconnect.disabled = false;
        showToast(error.message || "학교 연동을 해제하지 못했습니다.", 4500);
      }
      return;
    }
    if (trigger && menu) {
      openHeaderSchoolPicker();
      return;
    }
    if (event.target === menu || event.target.closest(".header-school-picker [data-school-menu-close]")) {
      closeHeaderSchoolPicker();
      return;
    }
    if (event.target.closest(".header-school-picker [data-school-year-back]")) {
      state.schoolPickerPendingId = "";
      renderHeaderSchoolPicker();
      return;
    }
    const schoolYearOption = event.target.closest(".header-school-picker [data-school-connect-year]");
    if (schoolYearOption && schoolStore) {
      const schoolId = state.schoolPickerPendingId;
      const admissionYear = Number(schoolYearOption.dataset.schoolConnectYear);
      const yearOptions = schoolYearOption.closest("[data-school-year-options]");
      const yearButtons = [...(yearOptions?.querySelectorAll("[data-school-connect-year]") || [])];
      yearButtons.forEach((button) => { button.disabled = true; });
      schoolYearOption.classList.add("is-clicked");
      schoolYearOption.setAttribute("aria-pressed", "true");
      try {
        await new Promise((resolve) => setTimeout(resolve, 180));
        const result = await schoolStore.selectSchoolAdmissionYear(schoolId, admissionYear);
        syncSchoolState(result);
        syncSimulationSubjects();
        state.headerSchoolSearch = "";
        state.subjectCategory = "전체";
        state.subjectPage = 1;
        render();
        closeHeaderSchoolPicker();
        showToast(`${state.selectedSchool?.name || "학교"} ${state.selectedAdmissionYear}년 입학생 편제표를 연결했습니다.`);
      } catch (error) {
        yearButtons.forEach((button) => { button.disabled = false; });
        schoolYearOption.classList.remove("is-clicked");
        schoolYearOption.setAttribute("aria-pressed", "false");
        showToast(error.message || "입학년도 편제표를 불러오지 못했습니다.", 4500);
      }
      return;
    }
    const schoolOption = event.target.closest(".header-school-picker [data-school-id]");
    if (schoolOption && schoolStore) {
      openHeaderSchoolPicker(schoolOption.dataset.schoolId);
      return;
    }
  });

  document.querySelector(".header-school-picker [data-school-menu]")?.addEventListener("close", (event) => {
    if (event.currentTarget.open) return;
    document.querySelector(".header-school-picker [data-school-trigger]")?.setAttribute("aria-expanded", "false");
    state.schoolPickerPendingId = "";
    renderHeaderSchoolPicker();
  });

  document.addEventListener("input", (event) => {
    if (!event.target.matches(".header-school-picker [data-header-school-search]")) return;
    state.headerSchoolSearch = event.target.value;
    renderHeaderSchoolPicker();
  });

  detailDialog.addEventListener("input", (event) => {
    const comparisonSearch = event.target.closest("[data-comparison-search]");
    if (!comparisonSearch) return;
    applyComparisonChoiceFilter();
  });

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    if (root.querySelector("[data-curriculum-paste-dialog]")?.open) return;
    if (curriculumLeaveDialog?.open || curriculumAlertDialog?.open) return;
    if (state.schoolAuthDialogMode && root.querySelector("[data-school-auth-overlay]")) {
      closeSchoolAuthDialog();
      renderAdmin();
      if (state.accessRole === "teacher") void releaseTeacherCurriculumAccess().then(() => renderAdmin());
      return;
    }
    if (state.pendingCurriculum && root.querySelector("[data-curriculum-preview-overlay]")) {
      if (state.curriculumCoursePicker) {
        closeCurriculumCoursePickerInPlace();
        return;
      }
      if (state.curriculumRegionPickerOpen) {
        state.curriculumRegionPickerOpen = false;
        const toggle = root.querySelector("[data-curriculum-region-toggle]");
        const options = root.querySelector(".curriculum-region-options");
        toggle?.setAttribute("aria-expanded", "false");
        if (options) options.hidden = true;
        return;
      }
      void requestCurriculumLeave(closeCurriculumPreview);
      return;
    }
    closeHeaderSchoolPicker();
  });

  detailDialog.addEventListener("click", (event) => {
    if (event.target === detailDialog) closeDetailDialog();
  });

  detailDialog.addEventListener("cancel", (event) => {
    if (!detailDialog.classList.contains("is-course-dialog") || !state.dialogParentView) return;
    event.preventDefault();
    restoreDialogParentView();
  });

  detailDialog.addEventListener("close", () => {
    const closedRecommendFlow = detailDialog.classList.contains("is-recommend-field-dialog") || state.dialogReturnToRecommend;
    const closedComparison = detailDialog.classList.contains("is-comparison-picker-dialog") || detailDialog.classList.contains("is-comparison-result-dialog");
    detailDialog.classList.remove("is-course-dialog", "is-major-dialog", "is-recommend-field-dialog", "is-comparison-picker-dialog", "is-comparison-result-dialog", "is-department-common-dialog");
    if (closedComparison) {
      state.comparisonOpen = false;
      state.comparisonIds = [];
      renderComparisonHost();
    }
    state.dialogDepartmentId = "";
    state.dialogSubjectKind = "";
    state.dialogSubjectName = "";
    state.dialogBookIndex = -1;
    state.dialogRecordIndex = -1;
    state.dialogReturnToRecommend = false;
    state.dialogParentView = null;
    if (closedRecommendFlow && state.tab === "recommend") {
      state.recommendField = "";
      state.recommendDepartmentId = "";
      state.recommendSection = "";
      renderRecommend();
    }
  });

  recommendNoticeDialog?.addEventListener("cancel", (event) => {
    event.preventDefault();
  });

  recommendNoticeDialog?.addEventListener("click", (event) => {
    if (!event.target.closest("[data-recommend-notice-confirm]")) return;
    state.recommendStep = 1;
    state.recommendMaxStep = 1;
    state.recommendField = "";
    state.recommendDepartmentId = "";
    state.recommendDepartmentIds = [];
    state.recommendDepartmentSearch = "";
    state.recommendKeywords = [];
    recommendNoticeDialog.close();
    renderRecommend();
    requestAnimationFrame(() => root.querySelector("[data-recommend-field]")?.focus({ preventScroll: true }));
  });

  curriculumAlertDialog?.addEventListener("cancel", (event) => {
    if (curriculumAlertConfirmAction) event.preventDefault();
  });

  curriculumAlertDialog?.addEventListener("click", async (event) => {
    if (event.target === curriculumAlertDialog) {
      if (curriculumAlertConfirmAction) return;
      curriculumAlertConfirmAction = null;
      curriculumAlertDialog.close();
      return;
    }
    if (!event.target.closest("[data-curriculum-alert-close]")) return;
    const confirmAction = curriculumAlertConfirmAction;
    curriculumAlertConfirmAction = null;
    curriculumAlertDialog.close();
    if (confirmAction) await confirmAction();
  });

  curriculumLeaveDialog?.addEventListener("cancel", (event) => {
    event.preventDefault();
    curriculumLeaveConfirmAction = null;
    curriculumLeaveDialog.close();
  });

  curriculumLeaveDialog?.addEventListener("click", async (event) => {
    if (event.target === curriculumLeaveDialog || event.target.closest("[data-cancel-curriculum-leave]")) {
      curriculumLeaveConfirmAction = null;
      curriculumLeaveDialog.close();
      return;
    }
    if (!event.target.closest("[data-confirm-curriculum-leave]")) return;
    const confirmAction = curriculumLeaveConfirmAction;
    curriculumLeaveConfirmAction = null;
    curriculumLeaveDialog.close();
    if (confirmAction) await confirmAction();
  });

  window.addEventListener("beforeunload", (event) => {
    if (!pendingCurriculumHasUnsavedChanges()) return;
    event.preventDefault();
    event.returnValue = "";
  });

  window.addEventListener("pagehide", () => {
    if (state.tab === "simulation" && state.simulationResultUnlocked) resetSimulationAttempt();
  });

  window.addEventListener("pageshow", (event) => {
    if (event.persisted && state.tab === "simulation") renderSimulation();
  });

  // QA와 향후 Firebase/Supabase 어댑터 연결을 위해 핵심 함수를 명시적으로 노출한다.
  window.DatabaseApp = {
    readExcelFile,
    validateExcelData,
    normalizeData,
    parseMultiValue,
    convertExcelToJson,
    previewData,
    saveDatabase,
    loadDatabase,
    loadDepartmentDatabase,
    exportJson,
    resetDatabase,
    parseCurriculumFile,
    combineFreshmanCurriculumImports,
    localizedAccessError,
    schoolNamePrefix,
    completeSchoolName,
    sortCurriculumCoursesByGroup,
    courseGroupOrderIndex,
    parsePastedCurriculumCourses,
    curriculumPasteReviewEntries,
    copyCurriculumStructure,
    platformPrintDocumentMarkup,
    platformDocumentData,
    fitDepartmentCareerToPrintArea,
    fitPlatformPrintToSinglePage,
    platformExportPlacement,
    normalizeCurriculumCourseNames: uniqueCourseNames,
    getCurriculumGrades: curriculumGrades,
    departmentCommonDisclosureMarkup,
    careerGuideText,
    careerGuideMarkup,
    closeDetailDialog,
    openRecord,
    renderAdmin,
    renderSimulation,
    createBlankCurriculumImport,
    openStoredCurriculumDraft,
    markPendingCurriculaSaved,
    pendingCurriculumHasUnsavedChanges,
    renderRecommend,
    recommendKeywordResults,
    recommendFinalGroups,
    getState: () => state
  };

  let appDataReady = false;
  const schoolDataReady = schoolStore
    ? schoolStore.init().then(async (snapshot) => {
      syncSchoolState(snapshot);
      if (state.accessRole === "teacher") await releaseTeacherCurriculumAccess();
      if (state.accessRole === "admin" && state.tab === "admin") await loadAdminVisitorStatistics();
    }).catch((error) => {
      console.error("학교 데이터 초기화 실패:", error);
      state.notices.push("학교 연동 정보를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.");
    })
    : Promise.resolve();

  const guideDataReady = Promise.all([loadDatabase(), loadDepartmentDatabase()]).catch((error) => {
    console.error("앱 초기화 실패:", error);
    state.notices = ["데이터베이스를 시작하지 못했습니다. 페이지를 새로고침해 주세요."];
  });
  await Promise.all([schoolDataReady, guideDataReady]);
  syncSimulationSubjects();
  appDataReady = true;
  render();
  const initialDepartmentDetail = pageParams.get("detail");
  if (initialDepartmentDetail && departmentById(initialDepartmentDetail)) {
    state.dialogSubjectKind = pageParams.get("subjectKind") || "";
    state.dialogSubjectName = pageParams.get("subject") || "";
    openDepartment(initialDepartmentDetail, { keepSubject: Boolean(state.dialogSubjectName) });
    if (state.dialogSubjectName) requestAnimationFrame(() => detailContent.querySelector(".university-reveal")?.scrollIntoView({ block: "nearest" }));
  }
  if (!initialDepartmentDetail && state.comparisonOpen && state.comparisonIds.length === 2) openComparisonResult();
  if (state.tab === "recommend" && recommendNoticeDialog && !recommendNoticeDialog.open) {
    requestAnimationFrame(() => recommendNoticeDialog.showModal());
  }
  state.notices.forEach((message) => showToast(message, 4500));
})();
