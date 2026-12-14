import { GlobalWorkerOptions, OPS, Util, getDocument } from "./vendor/pdfjs-5.4.624/pdf.min.mjs";

GlobalWorkerOptions.workerSrc = new URL("./vendor/pdfjs-5.4.624/pdf.worker.min.mjs", import.meta.url).href;

const COURSE_HEADERS = new Set(["과목명", "교과목명", "교과목", "과목"]);
const PDF_GRID_ERROR = "PDF의 표 테두리와 1·2·3학년 학기 열을 읽지 못했습니다. 표가 유지된 엑셀, 한글 또는 텍스트 PDF를 선택해 주세요.";
const key = (value) => value.replace(/\s+/gu, "");

function gridLines(operators, viewport) {
  const horizontal = [];
  const vertical = [];
  const stack = [];
  let matrix = viewport.transform;
  operators.fnArray.forEach((operation, index) => {
    const args = operators.argsArray[index];
    if (operation === OPS.save) stack.push(matrix);
    if (operation === OPS.restore && stack.length) matrix = stack.pop();
    if (operation === OPS.transform) matrix = Util.transform(matrix, args);
    if (operation !== OPS.constructPath || ![OPS.stroke, OPS.fillStroke, OPS.eoFillStroke].includes(args[0])) return;
    const addLine = (start, end) => {
      const first = [...start];
      const second = [...end];
      Util.applyTransform(first, matrix);
      Util.applyTransform(second, matrix);
      const [x1, y1] = first;
      const [x2, y2] = second;
      if (Math.abs(y1 - y2) < 0.4 && Math.abs(x1 - x2) > 3) horizontal.push({ at: (y1 + y2) / 2, from: Math.min(x1, x2), to: Math.max(x1, x2) });
      if (Math.abs(x1 - x2) < 0.4 && Math.abs(y1 - y2) > 3) vertical.push({ at: (x1 + x2) / 2, from: Math.min(y1, y2), to: Math.max(y1, y2) });
    };
    for (const path of args[1] || []) {
      if (!path) continue;
      let start;
      let previous;
      for (let i = 0; i < path.length;) {
        // PDF.js serializes paths as move, line, cubic, quadratic and close commands.
        const command = path[i++];
        if (command === 4) {
          if (previous && start) addLine(previous, start);
          previous = start;
          continue;
        }
        const length = [2, 2, 6, 4][command];
        if (!length) break;
        const point = [path[i + length - 2], path[i + length - 1]];
        if (command === 0) start = point;
        if (command === 1 && previous) addLine(previous, point);
        previous = point;
        i += length;
      }
    }
  });
  return { horizontal, vertical };
}

function coordinates(lines) {
  const edges = [];
  for (const line of lines.toSorted((a, b) => a.at - b.at)) {
    if (!edges.length || line.at - edges.at(-1) > 0.55) edges.push(line.at);
  }
  return edges;
}

function textLines(runs) {
  const lines = [];
  for (const run of runs.toSorted((a, b) => a.baseline - b.baseline)) {
    const previous = lines.at(-1);
    if (previous && Math.abs(previous[0].baseline - run.baseline) <= 2) previous.push(run);
    else lines.push([run]);
  }
  return lines.map((line) => {
    let text = "";
    let previous;
    for (const run of line.sort((a, b) => a.left - b.left)) {
      const gap = run.left - (previous?.right ?? run.left);
      if (gap > Math.max(0.9, run.height * 0.17)) text += " ";
      text += run.text;
      previous = run;
    }
    return text.trim();
  }).filter(Boolean);
}

async function readTablePage(page) {
  const viewport = page.getViewport({ scale: 1 });
  const [content, operators] = await Promise.all([page.getTextContent(), page.getOperatorList()]);
  const runs = content.items.filter((item) => item.str?.trim()).map((item) => {
    const [left, baseline] = viewport.convertToViewportPoint(item.transform[4], item.transform[5]);
    return { text: item.str, left, right: left + item.width, baseline, height: item.height };
  });
  if (!runs.length) return null;
  const { horizontal, vertical } = gridLines(operators, viewport);
  const xs = coordinates(vertical);
  const ys = coordinates(horizontal);
  if (xs.length < 8 || ys.length < 4 || xs.length * ys.length > 15000) throw new Error(PDF_GRID_ERROR);
  const rowCount = ys.length - 1;
  const columnCount = xs.length - 1;
  const cells = [];
  const occupied = Array.from({ length: rowCount }, () => Array(columnCount).fill(null));
  const covers = (lines, edge, cross) => lines.some(({ at, from, to }) => Math.abs(at - edge) <= 0.55 && from <= cross && cross <= to);

  for (let row = 0; row < rowCount; row += 1) {
    const midY = (ys[row] + ys[row + 1]) / 2;
    for (let col = 0; col < columnCount; col += 1) {
      if (occupied[row][col]) continue;
      const midX = (xs[col] + xs[col + 1]) / 2;
      let lastCol = col;
      let lastRow = row;
      while (lastCol + 1 < columnCount && !covers(vertical, xs[lastCol + 1], midY)) lastCol += 1;
      while (lastRow + 1 < rowCount && !covers(horizontal, ys[lastRow + 1], midX)) lastRow += 1;
      const cell = { row, col, lastRow, lastCol, runs: [] };
      for (let r = row; r <= lastRow; r += 1) {
        for (let c = col; c <= lastCol; c += 1) {
          if (occupied[r][c]) throw new Error(PDF_GRID_ERROR);
          occupied[r][c] = cell;
        }
      }
      cells.push(cell);
    }
  }
  const aboveTable = [];
  for (const run of runs) {
    const y = run.baseline - run.height * 0.35;
    const x = (run.left + run.right) / 2;
    if (y < ys[0]) aboveTable.push(run);
    const row = ys.findIndex((edge) => edge > y) - 1;
    const col = xs.findIndex((edge) => edge > x) - 1;
    occupied[row]?.[col]?.runs.push(run);
  }
  cells.forEach((cell) => { cell.text = textLines(cell.runs).join(" "); });
  const header = cells.find((cell) => COURSE_HEADERS.has(key(cell.text))
    && cells.filter((other) => other.row === cell.row && /^[123]학년$/u.test(key(other.text))).length === 3);
  if (!header) throw new Error(PDF_GRID_ERROR);
  const semesterColumns = new Set(cells.filter((cell) => cell.row === header.lastRow && /^[12]학기$/u.test(key(cell.text))).map((cell) => cell.col));
  if (semesterColumns.size !== 6) throw new Error(PDF_GRID_ERROR);
  return { titles: textLines(aboveTable), cells, headerRow: header.row, bodyRow: header.lastRow + 1, rowCount, columnCount, courseCol: header.col, semesterColumns };
}

function mergePageContinuations(previousCells, page, offset) {
  const firstCourseRow = page.cells.find((cell) => cell.col === page.courseCol && cell.text)?.row ?? offset;
  for (const cell of page.cells) {
    if (cell.lastCol !== cell.col) continue;
    const column = cell.col;
    const isTextColumn = column < page.courseCol && cell.row <= firstCourseRow;
    const isSemesterContinuation = page.semesterColumns.has(column) && cell.row <= firstCourseRow && cell.lastRow >= firstCourseRow;
    if (!isTextColumn && !isSemesterContinuation) continue;
    // A repeated page header can be followed by a fragment of the preceding row.
    // The first complete course row can still belong to the previous choice cell.
    const boundary = isSemesterContinuation ? offset : cell.row;
    const previous = previousCells.findLast((entry) => entry.lastRow === boundary - 1 && entry.col === column && entry.lastCol === column);
    if (!previous) continue;
    const isChoice = isSemesterContinuation && /택\s*\d+/u.test(previous.text || cell.text);
    const isWrappedLabel = isTextColumn && /\([^)]*$/u.test(previous.text) && /\)/u.test(cell.text);
    const continuation = (isTextColumn || isChoice) && Boolean(previous.text) !== Boolean(cell.text);
    if (!isWrappedLabel && (!continuation || previous.lastRow === previous.row || cell.lastRow === cell.row)) continue;
    previous.text = isWrappedLabel
      ? `${previous.text}${cell.text}`
      : previous.text || cell.text;
    previous.lastRow = cell.lastRow;
    cell.skip = true;
  }
}

export async function readCurriculumPdf(file) {
  const loading = getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
    cMapUrl: new URL("./vendor/pdfjs-5.4.624/cmaps/", import.meta.url).href,
    cMapPacked: true,
    isEvalSupported: false
  });
  try {
    const pdf = await loading.promise;
    const cells = [];
    const titles = [];
    let nextRow = 0;
    let columnCount = 0;
    let foundTable = false;
    for (let index = 1; index <= pdf.numPages; index += 1) {
      const page = await pdf.getPage(index);
      const table = await readTablePage(page);
      page.cleanup();
      if (!table) throw new Error("PDF에서 텍스트를 추출하지 못했습니다. 스캔본이면 엑셀 또는 한글 원본을 선택해 주세요.");
      if (columnCount && columnCount !== table.columnCount) throw new Error(PDF_GRID_ERROR);
      columnCount = table.columnCount;
      titles.push(...table.titles.filter((title) => /20\d{2}\s*학년도/u.test(title)));
      const first = foundTable ? table.bodyRow : table.headerRow;
      table.cells = table.cells.filter((cell) => cell.row >= first).map((cell) => ({
        ...cell,
        row: cell.row - first + nextRow,
        lastRow: cell.lastRow - first + nextRow
      }));
      if (foundTable) mergePageContinuations(cells, table, nextRow);
      cells.push(...table.cells.filter((cell) => !cell.skip));
      nextRow += table.rowCount - first;
      foundTable = true;
    }
    const uniqueTitles = [...new Set(titles)];
    const rows = [...uniqueTitles.map((title) => [title]), ...Array.from({ length: nextRow }, () => [])];
    const merges = [];
    for (const cell of cells) {
      if (!cell.text) continue;
      const r = cell.row + uniqueTitles.length;
      const lastRow = cell.lastRow + uniqueTitles.length;
      rows[r][cell.col] = cell.text;
      if (lastRow > r || cell.lastCol > cell.col) merges.push({ s: { r, c: cell.col }, e: { r: lastRow, c: cell.lastCol } });
    }
    return { rows, merges };
  } catch (error) {
    if (error.name === "PasswordException") throw new Error("암호가 설정된 PDF입니다. 암호를 해제해 저장한 뒤 선택해 주세요.");
    if (error.name === "InvalidPDFException") throw new Error("파일 내용이 PDF 형식과 맞지 않거나 손상되었습니다.");
    throw error;
  } finally {
    await loading.destroy();
  }
}
