#!/usr/bin/env node
/* Chương trình 120 tín chỉ (giáo trình mở): content/program.json → khối <script id="atlas-program"> trong next.html.
   Kiểm: đủ tổng tín chỉ, bài cầu nối có thật, mỗi môn có học viện hợp lệ, link https, tên Việt + Anh; ghi trạng thái kiểm link từ sources-checked.json.
   Chạy: node tools/build-program.mjs        (ghi)
         node tools/build-program.mjs --check (chỉ so khớp, dùng trong CI) */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ACADEMIES = ['ai-engineering', 'business', 'finance', 'science', 'future-tech', 'leadership', 'critical-thinking'];

export function buildProgram() {
  const p = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/program.json'), 'utf8'));
  const html0 = fs.readFileSync(path.join(ROOT, 'next.html'), 'utf8');
  const lm = /<script id="atlas-lessons"[^>]*>([\s\S]*?)<\/script>/.exec(html0);
  const lessonIds = {};
  if (lm) for (const l of JSON.parse(lm[1]).lessons) lessonIds[l.id] = true;
  const checked = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/lessons/sources-checked.json'), 'utf8')).checked || {};
  const errors = [], seen = {};
  let total = 0;
  const courses = p.courses.map((c) => {
    if (seen[c.id]) errors.push(`Môn trùng id: ${c.id}`);
    seen[c.id] = true;
    if (ACADEMIES.indexOf(c.academy) === -1) errors.push(`${c.id}: học viện không hợp lệ ${c.academy}`);
    if (!/^https:\/\//.test(c.url || '')) errors.push(`${c.id}: thiếu link https`);
    for (const k of ['vi', 'en', 'aboutVi', 'aboutEn', 'provider']) if (!c[k]) errors.push(`${c.id}: thiếu ${k}`);
    if (!(c.credits > 0) || c.credits !== Math.floor(c.credits)) errors.push(`${c.id}: tín chỉ phải là số nguyên dương`);
    if (!p.years.some((y) => y.no === c.year)) errors.push(`${c.id}: năm học không hợp lệ`);
    /* Bài cầu nối: 1–4 bài học của trường nên học trước khi vào môn */
    if (!Array.isArray(c.bridges) || c.bridges.length < 1 || c.bridges.length > 4) errors.push(`${c.id}: cần 1–4 bài cầu nối`);
    else for (const b of c.bridges) if (!lessonIds[b]) errors.push(`${c.id}: bài cầu nối không tồn tại ${b}`);
    total += c.credits;
    const ck = checked[c.url];
    return { ...c, hours: c.credits * p.hoursPerCredit, linkChecked: ck && ck.ok ? ck.date : null };
  });
  if (total !== p.totalCredits) errors.push(`Tổng tín chỉ ${total}, cần ${p.totalCredits}`);
  for (const a of ACADEMIES) if (!courses.some((c) => c.academy === a)) errors.push(`Học viện ${a} chưa có môn`);
  const doc = { schema: p.schema, version: p.version, updated: p.updated, note: p.note, hoursPerCredit: p.hoursPerCredit, totalCredits: p.totalCredits, years: p.years, courses };
  return { doc, errors };
}

const BLOCK_RE = /<script id="atlas-program" type="application\/json">\n?([\s\S]*?)\n?<\/script>/;
function serialize(doc) {
  const j = (x) => JSON.stringify(x).replace(/</g, '\\u003c');
  const { courses, ...head } = doc;
  return j(head).slice(0, -1) + ',\n"courses":[\n' + courses.map(j).join(',\n') + '\n]}';
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { doc, errors } = buildProgram();
  if (errors.length) { console.error('✗ Lỗi chương trình:\n- ' + errors.join('\n- ')); process.exit(1); }
  const file = path.join(ROOT, 'next.html'), html = fs.readFileSync(file, 'utf8');
  const block = '<script id="atlas-program" type="application/json">\n' + serialize(doc) + '\n</script>';
  const m = BLOCK_RE.exec(html), hours = doc.courses.reduce((s, c) => s + c.hours, 0);
  if (process.argv.includes('--check')) {
    if (!m || m[0] !== block) { console.error('✗ Khối atlas-program chưa khớp content/program.json. Chạy: node tools/build-program.mjs'); process.exit(1); }
    console.log(`✓ atlas-program khớp nguồn: ${doc.courses.length} môn, ${doc.totalCredits} tín chỉ, ${hours} giờ`);
  } else {
    let next;
    if (m) next = html.replace(BLOCK_RE, () => block);
    else {
      const anchor = html.indexOf('</script>', html.indexOf('<script id="atlas-lessons"'));
      next = html.slice(0, anchor + 9) + '\n' + block + html.slice(anchor + 9);
    }
    fs.writeFileSync(file, next);
    console.log(`✓ Đã ghi atlas-program: ${doc.courses.length} môn, ${doc.totalCredits} tín chỉ, ${hours} giờ`);
  }
}
