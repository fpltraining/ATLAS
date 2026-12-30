#!/usr/bin/env node
/* Ghép nội dung bài học thành khối <script id="atlas-lessons"> trong next.html.
   Nguồn: content/lessons/
     legacy-base.json     26 bài cũ (sinh bởi extract-legacy-lessons.mjs, không sửa tay)
     enrich-*.json        phần bổ sung cho bài cũ theo khung 13 mục (object theo id bài)
     new-*.json           bài mới đầy đủ (mảng)
     modules.json         lộ trình: module → bài; học viện và cấp của bài lấy từ module
     en-*.json            bản tiếng Anh (object theo id bài), ghép vào lesson.en; cấu trúc phải khớp bản tiếng Việt
     sources-checked.json ngày kiểm tra liên kết (từ workflow Liên kết nguồn); nguồn nào chưa kiểm thì không build
   Dùng: node tools/build-lessons.mjs          ghi vào next.html
         node tools/build-lessons.mjs --check  chỉ soát: khối trong next.html khớp nguồn và nội dung hợp lệ */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIR = path.join(ROOT, 'content/lessons');
const read = (f) => JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8'));

export function buildDoc() {
  const errors = [];
  const base = read('legacy-base.json');
  const mods = read('modules.json');
  const checked = fs.existsSync(path.join(DIR, 'sources-checked.json')) ? read('sources-checked.json').checked : {};
  const files = fs.readdirSync(DIR).sort();
  const enrich = {}, fresh = {};
  for (const f of files.filter((x) => /^enrich-.*\.json$/.test(x))) {
    const d = read(f);
    for (const id of Object.keys(d)) { if (enrich[id]) errors.push(`Bổ sung trùng: ${id}`); enrich[id] = d[id]; }
  }
  for (const f of files.filter((x) => /^new-.*\.json$/.test(x))) {
    for (const l of read(f)) { if (fresh[l.id] || base.lessons[l.id]) errors.push(`Bài mới trùng id: ${l.id}`); fresh[l.id] = l; }
  }

  function legacySource(domain) {
    const s = base.domainSources[domain];
    const [org, title] = s.name.split(' · ');
    return { title, org, url: s.url, type: 'secondary', note: 'Đọc thêm: nguồn tham khảo chung của lĩnh vực này từ ATLAS cũ; bài không trích dẫn trực tiếp.' };
  }
  function fromLegacy(id) {
    const b = base.lessons[id], e = enrich[id];
    if (!e) { errors.push(`Bài cũ ${id} chưa có phần bổ sung (enrich-*.json).`); return null; }
    const split = e.explainSplit || 1, titles = e.explainTitles || [];
    const quiz = [{ id: 'q1', kind: 'recall', outcome: e.outcomes[0], q: b.question, options: b.options, correct: b.correct, explain: b.explanation }];
    if (b.review) quiz.push({ id: 'q2', kind: 'apply', outcome: e.outcomes[0], q: b.review.question, options: b.review.options, correct: b.review.correct, explain: b.review.explanation });
    if (e.extraQuiz) {
      const x = e.extraQuiz;
      quiz.push({ id: 'q' + (quiz.length + 1), kind: x.kind || 'recall', outcome: x.outcome || e.outcomes[0], q: x.q, options: x.options, correct: x.correct, explain: x.explanation || x.explain });
    }
    const l = {
      id, origin: 'legacy', title: b.title, summary: b.summary, minutes: e.minutes, branch: e.branch, outcomes: e.outcomes,
      why: e.why, objectives: e.objectives, prereq: e.prereq,
      explain: [{ title: titles[0], body: b.paragraphs.slice(0, split) }, { title: titles[1], body: b.paragraphs.slice(split) }].filter((s) => s.body.length),
      simple: b.simple, example: { intro: b.example, steps: e.exampleSteps }, diagram: e.diagram, mistakes: e.mistakes,
      practice: [{ id: 'p1', prompt: e.practicePrompt || b.task, answer: e.practiceAnswer }],
      quiz, explainCheck: e.explainCheck, apply: e.apply,
      sources: e.sources && e.sources.length ? e.sources : [legacySource(b.domain)],
      recap: e.recap, cards: e.cards, terms: e.terms || [],
    };
    if (e.prereqLessons) l.prereqLessons = e.prereqLessons;
    if (b.sourceNote) l.sourceNote = b.sourceNote;
    return l;
  }

  const en = {};
  for (const f of files.filter((x) => /^en-.*\.json$/.test(x))) {
    const d = read(f);
    for (const id of Object.keys(d)) { if (en[id]) errors.push(`Bản tiếng Anh trùng: ${id}`); en[id] = d[id]; }
  }
  const lessons = [], modules = [], used = {};
  for (const m of mods.modules) {
    modules.push({ id: m.id, academy: m.academy, level: m.level, no: m.no, title: m.title, summary: m.summary, lessons: m.lessons });
    for (const id of m.lessons) {
      if (used[id]) { errors.push(`Bài ${id} nằm ở 2 module.`); continue; }
      used[id] = true;
      let l;
      if (base.lessons[id]) l = fromLegacy(id);
      else if (fresh[id]) l = JSON.parse(JSON.stringify(fresh[id]));
      else { errors.push(`Module ${m.id}: không có bài ${id}.`); continue; }
      if (!l) continue;
      if (l.academy && l.academy !== m.academy) errors.push(`Bài ${id}: học viện ${l.academy} khác module ${m.id}.`);
      const { id: lid, origin, ...rest } = l;
      const out = { id: lid, version: l.version || 1, origin: origin || 'new', academy: m.academy, level: m.level, module: m.id, ...rest };
      out.academy = m.academy; out.level = m.level; out.version = l.version || 1;
      for (const s of out.sources) {
        if (s.accessed) continue;
        const c = s.url && checked[s.url];
        if (c && c.ok) s.accessed = c.date;
        else errors.push(`Bài ${id}: nguồn chưa kiểm tra liên kết: ${s.url || s.title}`);
      }
      if (en[id]) { for (const e of checkEn(out, en[id])) errors.push(`Bài ${id} (tiếng Anh): ${e}`); out.en = en[id]; }
      lessons.push(out);
    }
  }
  for (const id of Object.keys(en)) if (!used[id]) errors.push(`Bản tiếng Anh ${id} không khớp bài nào.`);
  for (const id of Object.keys(fresh)) if (!used[id]) errors.push(`Bài mới ${id} chưa nằm trong module nào.`);
  for (const id of Object.keys(base.lessons)) if (!used[id]) errors.push(`Bài cũ ${id} chưa nằm trong module nào.`);
  return { doc: { schema: 'atlas-lessons', version: mods.version, updated: mods.updated, modules, lessons }, errors };
}

/* Bản tiếng Anh phải dịch đủ và đúng hình dạng bản tiếng Việt (cùng số đoạn, số câu, số lựa chọn) */
const EN_TEXT = ['title', 'summary', 'why', 'simple'];
const EN_LIST = ['objectives', 'prereq', 'mistakes', 'recap'];
export function checkEn(vi, e) {
  const errs = [], len = (x) => (Array.isArray(x) ? x.length : -1), s = (x) => typeof x === 'string' && x.trim().length > 0;
  for (const k of EN_TEXT) if (!s(e[k])) errs.push(`thiếu ${k}`);
  for (const k of EN_LIST) if (len(e[k]) !== len(vi[k]) || !e[k].every(s)) errs.push(`${k} phải có ${len(vi[k])} mục`);
  if (len(e.explain) !== len(vi.explain)) errs.push(`explain phải có ${len(vi.explain)} phần`);
  else vi.explain.forEach((p, i) => { if (len(e.explain[i].body) !== len(p.body)) errs.push(`explain[${i}].body phải có ${len(p.body)} đoạn`); });
  if (!e.example || len(e.example.steps) !== len(vi.example.steps) || (vi.example.intro && !s(e.example.intro))) errs.push('example chưa khớp');
  const d = e.diagram || {}, vd = vi.diagram;
  if (vd.title && !s(d.title)) errs.push('diagram.title');
  if (vd.items && len(d.items) !== len(vd.items)) errs.push('diagram.items');
  if (vd.left && (!d.left || len(d.left.points) !== len(vd.left.points) || !d.right || len(d.right.points) !== len(vd.right.points))) errs.push('diagram.left/right');
  if (vd.parts && len(d.parts) !== len(vd.parts)) errs.push('diagram.parts');
  if (len(e.practice) !== len(vi.practice)) errs.push('practice');
  if (len(e.quiz) !== len(vi.quiz)) errs.push('quiz');
  else vi.quiz.forEach((q, i) => { const x = e.quiz[i]; if (!s(x.q) || !s(x.explain) || len(x.options) !== q.options.length) errs.push(`quiz[${i}]`); });
  for (const k of ['explainCheck', 'apply']) if (!e[k] || !s(e[k].prompt) || len(e[k].rubric) !== len(vi[k].rubric)) errs.push(k);
  if (len(e.cards) !== len(vi.cards)) errs.push('cards');
  if (len(e.terms) !== len(vi.terms)) errs.push('terms');
  return errs;
}

/* Mỗi module/bài một dòng để diff dễ đọc; "<" thành \u003c để không bao giờ đóng thẻ script */
export function serialize(doc) {
  const j = (x) => JSON.stringify(x).replace(/</g, '\\u003c');
  return '{"schema":' + j(doc.schema) + ',"version":' + j(doc.version) + ',"updated":' + j(doc.updated) +
    ',\n"modules":[\n' + doc.modules.map(j).join(',\n') + '\n],\n"lessons":[\n' + doc.lessons.map(j).join(',\n') + '\n]}';
}

const BLOCK_RE = /<script id="atlas-lessons" type="application\/json">\n?([\s\S]*?)\n?<\/script>/;

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const check = process.argv.includes('--check');
  const { doc, errors } = buildDoc();
  if (errors.length) { console.error('✗ Lỗi nội dung:\n- ' + errors.join('\n- ')); process.exit(1); }
  const file = path.join(ROOT, 'next.html');
  const html = fs.readFileSync(file, 'utf8');
  const block = '<script id="atlas-lessons" type="application/json">\n' + serialize(doc) + '\n</script>';
  const m = BLOCK_RE.exec(html);
  if (check) {
    if (!m || m[0] !== block) { console.error('✗ Khối atlas-lessons trong next.html chưa khớp nguồn. Chạy: node tools/build-lessons.mjs'); process.exit(1); }
    console.log(`✓ atlas-lessons khớp nguồn: ${doc.modules.length} module, ${doc.lessons.length} bài`);
  } else {
    let next;
    if (m) next = html.replace(BLOCK_RE, () => block);
    else {
      const anchor = html.indexOf('</script>', html.indexOf('<script id="atlas-content"'));
      if (anchor < 0) throw new Error('Không thấy khối atlas-content');
      const at = anchor + '</script>'.length;
      next = html.slice(0, at) + '\n' + block + html.slice(at);
    }
    fs.writeFileSync(file, next);
    console.log(`✓ Đã ghi atlas-lessons: ${doc.modules.length} module, ${doc.lessons.length} bài, ${Buffer.byteLength(block)} byte`);
  }
}
