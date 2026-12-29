#!/usr/bin/env node
/* Trích phần tiếng Việt của 24 bài + 2 case study + câu ôn từ ATLAS cũ (index.html, hoặc legacy.html sau khi thay)
   ra content/lessons/legacy-base.json. Đổi cách xưng "anh" (người học) thành "bạn"; giữ nguyên "anh/chị".
   Không lấy phần bản dịch tiếng Anh và từ vựng (lessonsEN) của bản cũ.
   Dùng: node tools/extract-legacy-lessons.mjs [index.html] */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = fs.readFileSync(path.resolve(ROOT, process.argv[2] || 'index.html'), 'utf8');
function grab(start, end) {
  const a = src.indexOf(start), b = src.indexOf(end, a);
  if (a < 0 || b < 0) throw new Error('Không thấy đoạn ' + start);
  return src.slice(a, b);
}
const code = [
  grab('const domains = [', '\n];') + '\n];',
  grab('const make=(id,domain', '/* ---------------- Bản dịch tiếng Anh'),
  grab('const caseStudies=[', 'const allLessons='),
  grab('const reviewQuestions={', '\n};') + '\n};',
].join('\n').replace(/^const /gm, 'var ');
const ctx = vm.createContext({});
vm.runInContext(code + '\n;this.out={domains:domains,lessons:lessons,caseStudies:caseStudies,reviewQuestions:reviewQuestions};', ctx);

/* "anh" (ngôi thứ hai, chỉ người học) → "bạn"; không đụng "anh/chị" và các từ có chứa "anh" (nhanh, doanh, tranh…) */
const pron = (t) => String(t)
  .replace(/(?<![\p{L}/])anh(?![\p{L}/])/gu, 'bạn')
  .replace(/(?<![\p{L}/])Anh(?![\p{L}/])/gu, 'Bạn');
const deep = (x) => (typeof x === 'string' ? pron(x) : Array.isArray(x) ? x.map(deep) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, deep(v)])) : x);

const out = {};
for (const l of [...ctx.out.lessons, ...ctx.out.caseStudies]) {
  const r = ctx.out.reviewQuestions[l.id];
  out[l.id] = deep({
    domain: l.domain, title: l.title, summary: l.summary, paragraphs: l.paragraphs, simple: l.simple, example: l.example, task: l.task,
    question: l.question, options: l.options, correct: l.correct, explanation: l.explanation,
    review: r ? { question: r.question, options: r.options, correct: r.correct, explanation: r.explanation } : null,
    sourceNote: l.sourceNote || null,
  });
}
const dest = path.join(ROOT, 'content/lessons/legacy-base.json');
fs.mkdirSync(path.dirname(dest), { recursive: true });
/* Nguồn tham khảo theo lĩnh vực của bản cũ (trang "Đọc thêm" của mỗi bài) */
const domainSources = {};
for (const d of ctx.out.domains) domainSources[d.id] = { url: d.source, name: d.sourceName };
fs.writeFileSync(dest, JSON.stringify({ note: 'Trích từ ATLAS cũ (index.html, commit 938b8a0). Chỉ phần tiếng Việt; "anh" đã đổi thành "bạn". Sinh bởi tools/extract-legacy-lessons.mjs, không sửa tay.', domainSources, lessons: out }, null, 1) + '\n');
const left = JSON.stringify(out).match(/(?<![\p{L}/])[Aa]nh(?![\p{L}/])/gu);
console.log(`✓ ${Object.keys(out).length} bài → content/lessons/legacy-base.json · còn "anh" đứng riêng: ${left ? left.length : 0}`);
