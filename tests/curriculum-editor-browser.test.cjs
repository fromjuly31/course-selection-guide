const assert = require("node:assert/strict");
const fs = require("node:fs");
const http = require("node:http");
const os = require("node:os");
const path = require("node:path");
const { spawn } = require("node:child_process");

const projectRoot = path.resolve(__dirname, "..");
const edgePath = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const mimeTypes = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8", ".svg": "image/svg+xml" };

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
    await client.send('Page.addScriptToEvaluateOnNewDocument', {source: `window.__qaErrors = []; window.addEventListener('error', event => window.__qaErrors.push(event.message)); window.addEventListener('unhandledrejection', event => window.__qaErrors.push(String(event.reason)));`});
    await client.send('Emulation.setDeviceMetricsOverride', {width:1366,height:768,deviceScaleFactor:1,mobile:false});
    await client.send('Page.navigate', {url:base+'/section.html?tab=admin'});
    await waitFor(() => evaluate('Boolean(window.DatabaseApp?.getState().dataset?.rows?.length && document.querySelector(".school-integration-layout"))'));
    const click = selector => evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
    const input = (selector,value,event='input') => evaluate(`(() => {const input=document.querySelector(${JSON.stringify(selector)}); input.value=${JSON.stringify(value)}; input.dispatchEvent(new Event(${JSON.stringify(event)},{bubbles:true}));})()`);
    const paste = value => evaluate(`(() => {const data=new DataTransfer();data.setData('text/plain',${JSON.stringify(value)});document.querySelector('[data-curriculum-course-picker-search]').dispatchEvent(new ClipboardEvent('paste',{clipboardData:data,bubbles:true,cancelable:true}));})()`);
    await evaluate(`(() => {
      const api=window.DatabaseApp, state=api.getState();
      state.pendingCurriculum=api.createBlankCurriculumImport();
      state.pendingCurriculum.curricula.forEach(c=>{c.schoolName='테스트고등학교';c.region='강원특별자치도';});
      state.curriculumPreviewIndex=state.pendingCurriculum.curricula.findIndex(c=>c.admissionYear===2026);
      state.curriculumPreviewGradeIndex=0;
      state.pendingCurriculum.curricula[state.curriculumPreviewIndex].grades[0].semesters[0].common=['대수'];
      api.renderAdmin();api.markPendingCurriculaSaved();
    })()`);
    const year2025 = await evaluate('window.DatabaseApp.getState().pendingCurriculum.curricula.findIndex(c=>c.admissionYear===2025)');
    await click('[data-curriculum-year-toggle]');
    await click(`[data-curriculum-year-option="${year2025}"]`);
    await waitFor(()=>evaluate('document.querySelector(".curriculum-current-year-panel").textContent.includes("2025")'));
    const yearPanel = await evaluate('document.querySelector(".curriculum-current-year-panel").textContent');
    assert.match(yearPanel,/2025/);assert.doesNotMatch(yearPanel,/2026/);
    assert.equal(await evaluate('document.querySelectorAll("[data-add-curriculum-course][data-curriculum-lane=standalone]").length'),0);
    assert.equal(await evaluate('document.querySelectorAll("[data-add-curriculum-course][data-curriculum-lane=option]").length'),0);
    assert.equal(await evaluate('Boolean(document.querySelector("select[data-curriculum-copy-source]"))'),false);
    await click('[data-curriculum-copy-toggle]');
    assert.equal(await evaluate('document.querySelector("#curriculum-copy-options").hidden'),false);
    if (process.env.CURRICULUM_QA_SCREENSHOTS) {
      await evaluate('document.querySelector("[data-curriculum-copy-toggle]").scrollIntoView({block:"center"})');
      const shot=await client.send('Page.captureScreenshot',{format:'png'});
      fs.writeFileSync(path.join(process.env.CURRICULUM_QA_SCREENSHOTS,'curriculum-copy-picker.png'),Buffer.from(shot.data,'base64'));
    }
    await evaluate('document.activeElement.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape",bubbles:true}))');
    assert.equal(await evaluate('document.querySelector("#curriculum-copy-options").hidden'),true);
    assert.equal(await evaluate('Boolean(document.querySelector("[data-curriculum-preview-overlay]"))'),true);
    await click('[data-curriculum-copy-toggle]');
    await click('[data-curriculum-copy-option]');
    await click('[data-copy-curriculum-year]');
    await waitFor(()=>evaluate('window.DatabaseApp.getState().curriculumImportMessage.includes("복사했습니다")'));
    assert.match(await evaluate('window.DatabaseApp.getState().curriculumImportMessage'),/2026년.*2025년/);
    const semesterSelector = '[data-curriculum-semester-editor][data-curriculum-grade="1"][data-curriculum-semester="1"]';
    await click(semesterSelector+' [data-add-curriculum-option]');
    await input(semesterSelector+' [data-curriculum-option-label]','탐구 선택','change');
    await input(semesterSelector+' [data-curriculum-option-choose]','3','change');
    assert.equal(await evaluate(`window.DatabaseApp.getState().pendingCurriculum.curricula[${year2025}].grades[0].semesters[0].options[0].choose`),3,'과목 추가 전에 선택 수를 설정할 수 있습니다.');
    await click(semesterSelector+' [data-add-curriculum-course][data-curriculum-lane="option"]');
    assert.match(await evaluate('document.querySelector(".curriculum-course-picker > header p").textContent'),/탐구 선택/);
    const getOptionCourses = `window.DatabaseApp.getState().pendingCurriculum.curricula[${year2025}].grades[0].semesters[0].options[0].courses`;
    const getSemester = `window.DatabaseApp.getState().pendingCurriculum.curricula[${year2025}].grades[0].semesters[0]`;
    await paste('과목명\r\n화법과 언어\t대수\r\n미적분Ⅰ\t미적분 I\r\n잘못 붙인 이름');
    assert.equal(await evaluate('document.querySelector("[data-curriculum-paste-dialog]").open'),true);
    assert.equal(await evaluate('document.querySelectorAll("[data-curriculum-paste-row]").length'),5);
    assert.deepEqual(await evaluate(getOptionCourses),[], '확인 전에는 편제표를 바꾸지 않습니다.');
    assert.deepEqual(await evaluate('window.DatabaseApp.getState().curriculumCoursePicker.selectedKeys'),[]);
    await input('[data-curriculum-paste-name="4"]','독서와 작문');
    await click('[data-remove-curriculum-paste="1"]');
    await click('[data-add-curriculum-paste]');
    await input('[data-curriculum-paste-name="4"]','학교자율탐구');
    assert.match(await evaluate('document.querySelector("[data-curriculum-paste-summary]").textContent'),/4개.*기타 1개/);
    await click('[data-confirm-curriculum-paste]');
    assert.equal(await evaluate('window.DatabaseApp.getState().curriculumCoursePicker.selectedKeys.length'),4);
    assert.deepEqual(await evaluate(getOptionCourses),[], '선택 완료 전에는 옵션을 바꾸지 않습니다.');
    await paste('미디어 영어');
    await click('[data-cancel-curriculum-paste]');
    assert.equal(await evaluate('window.DatabaseApp.getState().curriculumCoursePicker.selectedKeys.length'),4);
    await paste('미디어 영어');
    await client.send('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
    await client.send('Input.dispatchKeyEvent',{type:'keyUp',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
    assert.equal(await evaluate('Boolean(document.querySelector("[data-curriculum-paste-dialog]"))'),false);
    assert.equal(await evaluate('Boolean(document.querySelector("[data-curriculum-course-picker-overlay]"))'),true);
    await click('[data-confirm-curriculum-course-picker]');
    const courses = await evaluate(getOptionCourses);
    assert.equal(courses.length,4);
    assert.ok(courses.includes('화법과 언어') && courses.includes('독서와 작문') && courses.includes('학교자율탐구'));
    assert.deepEqual(await evaluate(getSemester+'.standalone'),[]);
    assert.deepEqual(await evaluate(getSemester+'.common'),['대수']);
    assert.equal(await evaluate(`Object.values(window.DatabaseApp.getState().pendingCurriculum.curricula[${year2025}].courseMetadata).some(m=>m.category==='기타')`),true);
    await click(semesterSelector+' [data-add-curriculum-option]');
    await click(semesterSelector+' [data-add-curriculum-course][data-curriculum-option-index="1"]');
    await paste('미디어 영어');
    await click('[data-confirm-curriculum-paste]');
    await click('[data-confirm-curriculum-course-picker]');
    assert.deepEqual(await evaluate(getSemester+'.options[1].courses'),['미디어 영어']);
    assert.deepEqual(await evaluate(getOptionCourses),courses,'다른 옵션의 선택 과목을 유지합니다.');
    // Cancel the outer picker after accepting a paste: no partial edits should leak.
    await click(semesterSelector+' [data-add-curriculum-course][data-curriculum-option-index="1"]');
    await paste('대수');
    await click('[data-confirm-curriculum-paste]');
    await click('[data-cancel-curriculum-course-picker]');
    assert.deepEqual(await evaluate(getSemester+'.options[1].courses'),['미디어 영어']);
    // Unrecognized names cannot silently enter the common-course lane.
    await click(semesterSelector+' [data-add-curriculum-course][data-curriculum-lane="common"]');
    await paste('알수없는과목');
    assert.equal(await evaluate('document.querySelector("[data-confirm-curriculum-paste]").disabled'),true);
    await input('[data-curriculum-paste-name="0"]','화법과 언어');
    assert.equal(await evaluate('document.querySelector("[data-confirm-curriculum-paste]").disabled'),false);
    await click('[data-cancel-curriculum-paste]');
    await click('[data-cancel-curriculum-course-picker]');
    // Check a long pasted range remains usable in laptop and phone viewports.
    await click(semesterSelector+' [data-add-curriculum-course][data-curriculum-option-index="1"]');
    await paste(Array.from({length:35},(_,i)=>'확인할 과목 '+(i+1)).join('\r\n'));
    for (const [width,height] of [[1366,768],[1280,600],[390,667]]) {
      await client.send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<600});
      await wait(100);
      const layout = await evaluate(`(() => {
        const dialog=document.querySelector('[data-curriculum-paste-dialog]');
        const box=dialog.getBoundingClientRect(), rows=dialog.querySelector('.curriculum-paste-rows');
        const footer=dialog.querySelector('footer').getBoundingClientRect();
        return {left:box.left,right:box.right,top:box.top,bottom:box.bottom,footerBottom:footer.bottom,rowsHeight:rows.clientHeight,scrollHeight:rows.scrollHeight,overflow:dialog.scrollWidth>dialog.clientWidth};
      })()`);
      assert.ok(layout.left>=0 && layout.top>=0 && layout.right<=width && layout.bottom<=height,JSON.stringify(layout));
      assert.ok(layout.footerBottom<=height && layout.rowsHeight>60 && layout.scrollHeight>layout.rowsHeight,JSON.stringify(layout));
      assert.equal(layout.overflow,false);
      if (process.env.CURRICULUM_QA_SCREENSHOTS) {
        const shot=await client.send('Page.captureScreenshot',{format:'png'});
        fs.writeFileSync(path.join(process.env.CURRICULUM_QA_SCREENSHOTS,`curriculum-paste-${width}.png`),Buffer.from(shot.data,'base64'));
      }
    }
    assert.deepEqual(await evaluate('window.__qaErrors'),[]);
    console.log('Curriculum editor browser tests passed: year switch, copy picker, option-first entry, paste review/edit/add/delete/cancel, option isolation, responsive modal.');
  } finally {
    if(client) {await client.send('Browser.close').catch(()=>{}); client.close();}
    if(edge.exitCode===null) await Promise.race([new Promise(resolve=>edge.once('exit',resolve)),wait(2500)]);
    if(edge.exitCode===null) edge.kill();
    await new Promise(resolve=>server.close(resolve));
    if(path.resolve(profile).startsWith(path.resolve(os.tmpdir())+path.sep)) fs.rmSync(profile,{recursive:true,force:true,maxRetries:5,retryDelay:250});
  }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
