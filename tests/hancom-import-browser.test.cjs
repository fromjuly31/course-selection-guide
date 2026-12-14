const assert = require("node:assert/strict");
const fs = require("node:fs");
const http = require("node:http");
const os = require("node:os");
const path = require("node:path");
const { spawn } = require("node:child_process");

const projectRoot = path.resolve(__dirname, "..");
const edgePath = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const mimeTypes = { ".mjs": "text/javascript", ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8", ".svg": "image/svg+xml" };
const curriculumFiles = {
  xlsx: "2027학년도__교육과정편제표.xlsx",
  hwpx: "2027학년도_양양고등학교_교육과정편제표.hwpx",
  pdf: "2027학년도_양양고등학교_교육과정편제표.pdf"
};

function wait(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

async function waitFor(check, timeout = 12000) {
  const started = Date.now();
  while (Date.now() - started < timeout) {
    const value = await check().catch(() => null);
    if (value) return value;
    await wait(100);
  }
  throw new Error("브라우저 응답 대기 시간이 초과되었습니다.");
}

function createCdpClient(webSocketUrl) {
  const socket = new WebSocket(webSocketUrl);
  const pending = new Map();
  let nextId = 1;
  socket.addEventListener("message", (event) => {
    const message = JSON.parse(event.data);
    if (!message.id || !pending.has(message.id)) return;
    const { resolve, reject } = pending.get(message.id);
    pending.delete(message.id);
    if (message.error) reject(new Error(message.error.message));
    else resolve(message.result);
  });
  const opened = new Promise((resolve, reject) => {
    socket.addEventListener("open", resolve, { once: true });
    socket.addEventListener("error", reject, { once: true });
  });
  return {
    async send(method, params = {}) {
      await opened;
      const id = nextId++;
      const response = new Promise((resolve, reject) => pending.set(id, { resolve, reject }));
      socket.send(JSON.stringify({ id, method, params }));
      return response;
    },
    close() { socket.close(); }
  };
}

async function main() {
  const server = http.createServer((request, response) => {
    const pathname = decodeURIComponent(new URL(request.url, "http://127.0.0.1").pathname);
    if (pathname === "/supabase-config.js") {
      response.writeHead(200, { "Content-Type": "text/javascript; charset=utf-8" }).end("window.SUPABASE_CONFIG = {};");
      return;
    }
    if(pathname === "/__hwp_fixture" && process.env.HWP_FIXTURE) { response.end(fs.readFileSync(process.env.HWP_FIXTURE)); return; }
    const fixtureName = curriculumFiles[pathname.split("/__curriculum_fixture/")[1]];
    if (fixtureName && process.env.CURRICULUM_2027_FIXTURES) {
      return response.end(fs.readFileSync(path.join(process.env.CURRICULUM_2027_FIXTURES, fixtureName)));
    }
    const file = path.resolve(projectRoot, '.' + pathname);
    if (!file.startsWith(projectRoot + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return response.writeHead(404).end();
    response.setHeader('Content-Type', mimeTypes[path.extname(file)] || 'application/octet-stream');
    if (file.endsWith('.html')) return response.end(fs.readFileSync(file, 'utf8').replace(/<script src="https:[\s\S]*?<\/script>/g, ''));
    fs.createReadStream(file).pipe(response);
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = 'http://127.0.0.1:' + server.address().port;
  
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'curriculum-editor-'));
  const edge = spawn(edgePath, ['--headless=new', '--disable-gpu', '--no-sandbox', '--remote-debugging-port=0', '--user-data-dir=' + profile, 'about:blank'], {windowsHide: true, stdio: 'ignore'});
  let client;
  try {
    const port = await waitFor(async () => fs.readFileSync(path.join(profile, 'DevToolsActivePort'), 'utf8').split('\n')[0]);
    const page = await (await fetch('http://127.0.0.1:' + port + '/json/new?about:blank', {method: 'PUT'})).json();
    client = createCdpClient(page.webSocketDebuggerUrl);
    await client.send('Page.enable');
    const evaluate = async expression => {
      const data = await client.send('Runtime.evaluate', {expression, returnByValue: true, awaitPromise: true});
      if (data.exceptionDetails) throw new Error(data.exceptionDetails.exception?.description || data.exceptionDetails.text);
      return data.result.value;
    };
    await client.send('Emulation.setDeviceMetricsOverride',{width:1280,height:800,deviceScaleFactor:1,mobile:false});
    await client.send('Page.navigate',{url:base+'/section.html?tab=admin'});
    await waitFor(()=>evaluate('Boolean(window.DatabaseApp?.getState().dataset?.rows?.length && document.querySelector(".school-integration-layout"))'));
    const fixture = `<p>2025학년도 테스트고등학교 입학생 3개년 교육과정 편제표</p>
      <table><tr><td rowspan="2">구분</td><td rowspan="2">교과(군)</td><td colspan="2">과목</td><td colspan="2">1학년</td><td colspan="2">2학년</td><td colspan="2">3학년</td></tr>
      <tr><td>구분</td><td>과목</td><td>1</td><td>2</td><td>1</td><td>2</td><td>1</td><td>2</td></tr>
      <tr><td>학교 지정</td><td>국어</td><td>공통</td><td>공통국어1</td><td>4</td><td></td><td></td><td></td><td></td><td></td></tr>
      <tr><td>학교 지정</td><td>국어</td><td>공통</td><td>공통국어2</td><td></td><td>4</td><td></td><td></td><td></td><td></td></tr>
      <tr><td>학교 지정</td><td>수학</td><td>일반</td><td>대수</td><td></td><td></td><td>4</td><td></td><td></td><td></td></tr>
      <tr><td>학교 지정</td><td>국어</td><td>일반</td><td>독서와 작문</td><td></td><td></td><td></td><td></td><td></td><td>4</td></tr>
      <tr><td rowspan="2">학생 선택</td><td rowspan="2">과학</td><td>일반</td><td>물리학</td><td></td><td></td><td></td><td rowspan="2">택1<br>3학점</td><td rowspan="2">택2<br>6학점</td><td></td></tr>
      <tr><td>일반</td><td>화학</td><td></td><td></td><td></td><td></td></tr></table>`;
    const parsed=await evaluate(`(async()=>{
      const parser=await import('./vendor/hwpxjs-0.4.0.browser.mjs');
      const bytes=await parser.htmlToHwpx(${JSON.stringify(fixture)});
      window.__fixtureFile=new File([bytes],'2025 입학생 편제표.hwpx');
      return window.DatabaseApp.parseCurriculumFile(window.__fixtureFile,{admissionYear:2025});
    })()`);
    const curriculum=parsed.curricula[0];
    assert.equal(curriculum.admissionYear,2025);
    assert.equal(curriculum.courseCount,6);
    assert.deepEqual(curriculum.grades[0].semesters[0].common,['공통국어1']);
    assert.deepEqual(curriculum.grades[0].semesters[1].common,['공통국어2']);
    assert.deepEqual(curriculum.grades[1].semesters[0].common,['대수']);
    assert.deepEqual(curriculum.grades[1].semesters[1].options[0].courses,['물리학','화학']);
    assert.equal(curriculum.grades[1].semesters[1].options[0].choose,1);
    assert.equal(curriculum.grades[2].semesters[0].options[0].choose,2);
    assert.deepEqual(curriculum.grades[2].semesters[1].common,['독서와 작문']);
    const mismatch=await evaluate(`window.DatabaseApp.parseCurriculumFile(window.__fixtureFile,{admissionYear:2026}).then(()=>'',error=>error.message)`);
    assert.match(mismatch,/2025/);assert.match(mismatch,/2026/);
    const invalid=await evaluate(`window.DatabaseApp.parseCurriculumFile(new File([new Uint8Array([0,1,2])],'bad.hwp'),{admissionYear:2025}).then(()=>'',error=>error.message)`);
    assert.match(invalid,/파일 내용이 HWP 또는 HWPX 형식과 맞지 않습니다/);
    if (process.env.CURRICULUM_2027_FIXTURES) {
      const imports = await evaluate(`(async () => {
        window.__curriculum2027Files = {};
        const imports = {};
        for (const [format, name] of Object.entries(${JSON.stringify(curriculumFiles)})) {
          const response = await fetch('/__curriculum_fixture/' + format);
          const file = new File([await response.arrayBuffer()], name);
          window.__curriculum2027Files[format] = file;
          try {
            imports[format] = (await window.DatabaseApp.parseCurriculumFile(file)).curricula[0];
          } catch (error) {
            throw new Error(format + ': ' + error.message);
          }
        }
        return imports;
      })()`);
      const { hwpx, pdf } = imports;
      const semesters = hwpx.grades.flatMap((grade) => grade.semesters);
      assert.equal(hwpx.schoolName, "양양고등학교");
      assert.equal(pdf.schoolName, hwpx.schoolName);
      for (const imported of Object.values(imports)) {
        assert.equal(imported.admissionYear, 2027);
        assert.equal(imported.courseCount, 100);
        assert.deepEqual(imported.grades, hwpx.grades);
        assert.deepEqual(imported.courseMetadata, hwpx.courseMetadata);
      }
      assert.deepEqual(semesters.map((semester) => semester.common.length), [11, 11, 4, 4, 6, 3]);
      assert.deepEqual(semesters.map((semester) => semester.options.map((group) => [group.choose, group.courses.length])),
        [[], [], [[3, 10], [1, 4]], [[3, 11], [1, 4]], [[5, 21]], [[8, 21]]]);
      for (const semester of semesters.slice(-2)) {
        assert.ok(semester.options[0].courses.includes("역사로 탐구하는 현대 세계"));
        assert.ok(semester.options[0].courses.includes("생태와 환경"));
      }
      const wrongYear = await evaluate(`window.DatabaseApp.parseCurriculumFile(window.__curriculum2027Files.xlsx,{admissionYear:2026}).then(()=>'',error=>error.message)`);
      assert.match(wrongYear, /2027.*2026/u);
      await evaluate(`(() => {
        const state = window.DatabaseApp.getState();
        window.SchoolStore.isConfigured = () => true;
        Object.assign(state, {
          schoolAuthDialogMode: 'teacher', schoolAuthStep: 3, pendingCurriculumAction: 'upload',
          schoolAuthSchoolName: '양양고등학교', schoolAuthRegion: '강원특별자치도',
          pendingCurriculumIdentity: { schoolName: '양양고등학교', region: '강원특별자치도' }
        });
        window.DatabaseApp.renderAdmin();
        document.querySelector('[data-upload-year-choice="2027"]').click();
        const input = document.querySelector('[data-upload-admission-year="2027"]');
        const transfer = new DataTransfer();
        transfer.items.add(window.__curriculum2027Files.pdf);
        input.files = transfer.files;
        input.dispatchEvent(new Event('change', { bubbles: true }));
        input.form.requestSubmit();
      })()`);
      await waitFor(() => evaluate('Boolean(document.querySelector("[data-curriculum-preview-overlay]") && !window.DatabaseApp.getState().curriculumBusy)'));
      const reviewed = await evaluate('window.DatabaseApp.getState().pendingCurriculum.curricula[0]');
      assert.equal(reviewed.schoolName, "양양고등학교");
      assert.equal(reviewed.region, "강원특별자치도");
      assert.equal(reviewed.courseCount, 100);
      assert.equal(reviewed.grades.flatMap((grade) => grade.options).length, 6);
      if (process.env.CURRICULUM_QA_OUTPUT) {
        fs.writeFileSync(process.env.CURRICULUM_QA_OUTPUT, JSON.stringify(reviewed));
      }
      await evaluate(`(() => {
        Object.assign(window.DatabaseApp.getState(), {pendingCurriculum: null, pendingCurriculumIdentity: null, curriculumImportMessage: ''});
      })()`);
      console.log("Yangyang 2027: the actual XLSX, HWPX and PDF files have identical courses and options.");
    }
    // Optional real document regression; the file stays outside the repository.
    if (process.env.HWP_FIXTURE) {
      const actual=await evaluate(`(async()=>{
        const bytes=await (await fetch('/__hwp_fixture')).arrayBuffer();
        window.__realHwpFile=new File([bytes],${JSON.stringify(path.basename(process.env.HWP_FIXTURE))});
        return window.DatabaseApp.parseCurriculumFile(window.__realHwpFile,{admissionYear:2025});
      })()`);
      assert.equal(actual.curricula[0].admissionYear,2025);
      assert.ok(actual.courseCount>0);
      assert.deepEqual(actual.curricula[0].grades.map(g=>g.grade),[1,2,3]);
      assert.ok(actual.curricula[0].grades.every(g=>g.semesters.length===2));
      console.log('Actual HWP parsed:',actual.courseCount,'courses;',actual.curricula[0].grades.map(g=>g.options.length).join('/'),'options per grade.');
    }
    // Opening the upload step must refresh stored curricula, including manual entry.
    await evaluate(`(() => {
      const store=window.SchoolStore, state=window.DatabaseApp.getState();
      window.__refreshCalls=0;
      store.isConfigured=()=>true;
      store.loadCurriculumDraft=async()=>null;
      store.refreshSchools=async()=>{
        window.__refreshCalls++;
        return {...store.getSnapshot(),schools:[{id:'manual',name:'테스트고등학교',region:'강원특별자치도',admissionYears:[2025],curricula:[{sourceFormat:'manual',admissionYear:2025,courseCount:6}]}]};
      };
      state.schools=[];
      state.schoolAuthDialogMode='teacher';state.schoolAuthStep=2;
      state.pendingCurriculumAction='upload';state.schoolAuthSchoolName='테스트고등학교';state.schoolAuthRegion='강원특별자치도';
      window.DatabaseApp.renderAdmin();
      document.querySelector('[data-teacher-school-form]').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));
    })()`);
    await waitFor(()=>evaluate('Boolean(document.querySelector("[data-teacher-upload-form]"))'));
    assert.equal(await evaluate('window.__refreshCalls'),1);
    const status=await evaluate(`[...document.querySelectorAll('[data-upload-year-choice]')].map(b=>({year:Number(b.dataset.uploadYearChoice),text:b.querySelector('[data-upload-year-status]').textContent}))`);
    assert.deepEqual(status.map(({year})=>year),[2027,2026,2025]);
    assert.equal(status.find(s=>s.year===2025).text,'업로드 완료');
    assert.equal(status.find(s=>s.year===2026).text,'업로드 전');
    for (const width of [320, 390, 768, 1280]) {
      await client.send("Emulation.setDeviceMetricsOverride", { width, height: 720, deviceScaleFactor: 1, mobile: false });
      const layout = await evaluate(`(() => {
        const dialog = document.querySelector("[data-school-auth-dialog]");
        const cards = [...dialog.querySelectorAll("[data-upload-year-choice]")];
        const tops = cards.map((card) => Math.round(card.getBoundingClientRect().top));
        return { rows: new Set(tops).size, fits: dialog.scrollWidth <= dialog.clientWidth + 1 && cards.every((card) => card.scrollWidth <= card.clientWidth + 1) };
      })()`);
      assert.deepEqual(layout, { rows: width <= 720 ? 3 : 1, fits: true }, `${width}px upload layout`);
    }
    await evaluate('document.querySelector("[data-upload-year-choice=\\"2025\\"]").click()');
    assert.equal(await evaluate('Boolean(document.querySelector("[data-upload-year-slot=\\"2025\\"] [data-edit-uploaded-curriculum]"))'),true);
    if (process.env.CURRICULUM_QA_SCREENSHOTS) {
      const shot=await client.send('Page.captureScreenshot',{format:'png'});
      fs.writeFileSync(path.join(process.env.CURRICULUM_QA_SCREENSHOTS,'manual-upload-complete.png'),Buffer.from(shot.data,'base64'));
    }
    await evaluate(`(() => {
      const input=document.querySelector('[data-auth-curriculum-file][data-upload-admission-year="2025"]');
      const transfer=new DataTransfer();transfer.items.add(window.__realHwpFile || window.__fixtureFile);
      input.files=transfer.files;input.dispatchEvent(new Event('change',{bubbles:true}));
      document.querySelector('[data-teacher-upload-form]').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));
    })()`);
    await waitFor(()=>evaluate('Boolean(document.querySelector("[data-curriculum-preview-overlay]") && !window.DatabaseApp.getState().curriculumBusy)'));
    assert.equal(await evaluate('window.DatabaseApp.getState().pendingCurriculum.curricula[0].admissionYear'),2025);
    assert.equal(await evaluate('window.DatabaseApp.getState().pendingCurriculum.schoolName'),'테스트고등학교');
    assert.equal(await evaluate('document.querySelector("#curriculum-alert-dialog").open'),false);
    if (process.env.CURRICULUM_QA_SCREENSHOTS) {
      const shot=await client.send('Page.captureScreenshot',{format:'png'});
      fs.writeFileSync(path.join(process.env.CURRICULUM_QA_SCREENSHOTS,'hancom-import-preview.png'),Buffer.from(shot.data,'base64'));
    }
    console.log('Hancom import, upload preview, and manual registration status tests passed.');
  } finally {
    if(client) {await client.send('Browser.close').catch(()=>{}); client.close();}
    if(edge.exitCode===null) await Promise.race([new Promise(resolve=>edge.once('exit',resolve)),wait(2500)]);
    if(edge.exitCode===null) edge.kill();
    await new Promise(resolve=>server.close(resolve));
    if(path.resolve(profile).startsWith(path.resolve(os.tmpdir())+path.sep)) fs.rmSync(profile,{recursive:true,force:true,maxRetries:5,retryDelay:250});
  }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
