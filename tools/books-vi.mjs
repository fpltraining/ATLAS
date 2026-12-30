#!/usr/bin/env node
/* Bản dịch dịch sẵn cho giáo trình (anh Han chốt 30/12/2026: không trả tiền dịch qua khoá API).
   Dịch trong phiên Claude Code (gói Claude của anh Han), lưu tĩnh ở books-vi/<môn>/<mục>.json, GitHub Pages phát miễn phí.

   node tools/books-vi.mjs --extract <môn>   tách đoạn cần dịch ra .cache/vi-work/<môn>/<mục>.en.json (cần Playwright,
                                            dùng đúng bộ đọc CNXML của next.html nên khoá khớp từng chữ với app)
   node tools/books-vi.mjs --pack <môn>      ghép <mục>.vi.json (mảng cùng thứ tự) thành books-vi/<môn>/<mục>.json, có kiểm
   node tools/books-vi.mjs --check           (CI) mọi tệp books-vi khớp commit sách đã ghim, giữ đủ ký hiệu ⟦n⟧
   node tools/books-vi.mjs --status          đếm mục đã dịch sẵn của từng môn */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'books-vi');
const WORK = path.join(ROOT, '.cache', 'vi-work');
const PH = /⟦\d+⟧/g;
const program = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/program.json'), 'utf8'));
const course = (id) => program.courses.find((c) => c.id === id && c.book);
const phSet = (t) => (String(t).match(PH) || []).slice().sort().join(',');

export function checkFile(file, c) {
  const errs = [];
  let d = null;
  try { d = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { return ['không đọc được JSON: ' + e.message]; }
  if (!c) return ['môn không có trong chương trình'];
  if (d.sha !== c.book.sha) errs.push('sha lệch với sách đã ghim');
  if (!d.vi || typeof d.vi !== 'object') return errs.concat(['thiếu vi']);
  for (const [en, vi] of Object.entries(d.vi)) {
    if (typeof vi !== 'string' || !vi.trim()) { errs.push('bản dịch rỗng: ' + en.slice(0, 60)); continue; }
    if (phSet(en) !== phSet(vi)) errs.push('lệch ký hiệu ⟦n⟧: ' + en.slice(0, 60));
  }
  return errs;
}

function check() {
  let files = 0, bad = 0;
  if (!fs.existsSync(OUT)) { console.log('✓ Chưa có bản dịch sẵn nào'); return; }
  for (const id of fs.readdirSync(OUT)) {
    const c = course(id);
    for (const f of fs.readdirSync(path.join(OUT, id))) {
      if (!/^(m\d{4,7}|toc)\.json$/.test(f)) { console.log('✗ tên tệp lạ', id + '/' + f); bad++; continue; }
      files++;
      const errs = checkFile(path.join(OUT, id, f), c);
      if (errs.length) { bad++; console.log('✗', id + '/' + f, errs.slice(0, 3).join(' | ')); }
    }
  }
  if (bad) { console.log('Tổng: ' + bad + ' tệp lỗi'); process.exit(1); }
  console.log('✓ Bản dịch sẵn khớp nguồn: ' + files + ' tệp');
}

function status() {
  for (const c of program.courses.filter((x) => x.book)) {
    const toc = JSON.parse(fs.readFileSync(path.join(ROOT, 'books', c.id + '.json'), 'utf8'));
    const dir = path.join(OUT, c.id);
    const have = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f !== 'toc.json').length : 0;
    if (have) console.log(c.id + ': ' + have + '/' + toc.modules + ' mục' + (fs.existsSync(path.join(dir, 'toc.json')) ? ' + mục lục' : ''));
  }
}

async function extract(id) {
  const c = course(id);
  if (!c) throw new Error('Không có môn ' + id);
  const toc = JSON.parse(fs.readFileSync(path.join(ROOT, 'books', id + '.json'), 'utf8'));
  const dir = fs.readdirSync(path.join(ROOT, '.cache/books')).find((d) => d.startsWith(c.book.repo.replace('/', '__') + '@' + c.book.sha.slice(0, 12)));
  if (!dir) throw new Error('Chưa có bản sao sách, chạy node tools/build-books.mjs trước');
  const { createRequire } = await import('node:module');
  const { chromium } = createRequire(path.join(ROOT, 'tools/'))('playwright');
  const b = await chromium.launch();
  const p = await b.newPage();
  await p.route('https://app.test/**', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: fs.readFileSync(path.join(ROOT, 'next.html')) }));
  await p.goto('https://app.test/next.html');
  await p.waitForFunction(() => window.UI && UI.parseBookModule);
  const w = path.join(WORK, id);
  fs.mkdirSync(w, { recursive: true });
  const titles = [];
  let n = 0, chars = 0;
  for (const ch of toc.chapters) {
    titles.push(ch.title);
    for (const m of ch.modules) {
      titles.push(m.title);
      const xml = fs.readFileSync(path.join(ROOT, '.cache/books', dir, 'modules', m.id, 'index.cnxml'), 'utf8');
      const units = await p.evaluate(([x, cid]) => { const cc = UI.program().courses.find((k) => k.id === cid); const r = UI.parseBookModule(x, cc); return r ? r.units.map((u) => u.en) : null; }, [xml, id]);
      if (!units) { console.log('✗ không đọc được', m.id); continue; }
      const uniq = [...new Set(units.concat([m.title]))];
      fs.writeFileSync(path.join(w, m.id + '.en.json'), JSON.stringify(uniq, null, 1));
      n++; chars += uniq.join('').length;
    }
  }
  fs.writeFileSync(path.join(w, 'toc.en.json'), JSON.stringify([...new Set(titles)], null, 1));
  await b.close();
  console.log('✓ ' + id + ': ' + n + ' mục + mục lục, ' + chars + ' ký tự → ' + path.relative(ROOT, w));
}

function pack(id) {
  const c = course(id);
  if (!c) throw new Error('Không có môn ' + id);
  const w = path.join(WORK, id);
  fs.mkdirSync(path.join(OUT, id), { recursive: true });
  let ok = 0, miss = 0, bad = 0;
  for (const f of fs.readdirSync(w).filter((x) => x.endsWith('.en.json'))) {
    const mod = f.replace('.en.json', '');
    const vf = path.join(w, mod + '.vi.json');
    if (!fs.existsSync(vf)) { miss++; continue; }
    const en = JSON.parse(fs.readFileSync(path.join(w, f), 'utf8'));
    const vi = JSON.parse(fs.readFileSync(vf, 'utf8'));
    if (!Array.isArray(vi) || vi.length !== en.length) { console.log('✗', mod, 'lệch số đoạn', en.length, '≠', vi.length); bad++; continue; }
    const map = {};
    en.forEach((e, i) => {
      const v = typeof vi[i] === 'string' ? vi[i].trim() : '';
      if (!v) return;
      if (phSet(e) !== phSet(v)) { console.log('  ! bỏ đoạn lệch ⟦n⟧ ở', mod + ':', e.slice(0, 50)); return; }
      map[e] = v;
    });
    fs.writeFileSync(path.join(OUT, id, mod + '.json'), JSON.stringify({ course: id, module: mod, sha: c.book.sha, vi: map }) + '\n');
    ok++;
  }
  console.log('✓ ' + id + ': đóng gói ' + ok + ' tệp' + (miss ? ', chưa dịch ' + miss : '') + (bad ? ', lỗi ' + bad : ''));
  if (bad) process.exit(1);
}

const [cmd, arg] = process.argv.slice(2);
if (cmd === '--check') check();
else if (cmd === '--status') status();
else if (cmd === '--extract' && arg) await extract(arg);
else if (cmd === '--pack' && arg) pack(arg);
else if (import.meta.url === 'file://' + process.argv[1]) { console.log('Dùng: --extract <môn> | --pack <môn> | --check | --status'); process.exit(1); }
