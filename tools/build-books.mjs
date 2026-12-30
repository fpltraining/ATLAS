#!/usr/bin/env node
/* Mục lục giáo trình đọc trong app: content/program.json (môn có "book") → books/<môn>.json.
   Nguồn: kho OpenStax trên GitHub, ghim theo commit (sha) nên nội dung không tự đổi.
   App đọc chữ từng mục thẳng từ raw.githubusercontent.com theo đúng commit đó; tệp ở đây chỉ là mục lục + giấy phép.
   Chạy: node tools/build-books.mjs          (tải về .cache/books, ghi books/*.json)
         node tools/build-books.mjs --check  (chỉ kiểm: môn có book thì có mục lục khớp repo/sha/collection) */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CACHE = path.join(ROOT, '.cache', 'books');
const OUT = path.join(ROOT, 'books');

const decode = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, '&');
const clean = (s) => decode(s.replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim();

function fetchBook(book) {
  const dir = path.join(CACHE, book.repo.replace('/', '__') + '@' + book.sha.slice(0, 12));
  if (fs.existsSync(path.join(dir, 'collections'))) return dir;
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  const git = (...a) => execFileSync('git', ['-C', dir, ...a], { stdio: 'pipe' });
  git('init', '-q');
  git('remote', 'add', 'origin', 'https://github.com/' + book.repo);
  git('sparse-checkout', 'set', '--no-cone', '/collections/*', '/modules/*/index.cnxml');
  git('fetch', '-q', '--depth', '1', '--filter=blob:none', 'origin', book.sha);
  git('checkout', '-q', 'FETCH_HEAD');
  return dir;
}

/* Mục lục: chương = subcollection chứa trực tiếp module; phần (unit) lồng nhau thì ghép tên phần vào trước. */
function parseCollection(xml, titleOf) {
  const meta = /<md:title>([\s\S]*?)<\/md:title>/.exec(xml);
  const lic = /<md:license url="([^"]+)">([\s\S]*?)<\/md:license>/.exec(xml);
  const body = xml.slice(xml.search(/<(?:col:)?content>/));
  const chapters = [], stack = [];
  let loose = null;
  const re = /<(?:col:)?subcollection>|<\/(?:col:)?subcollection>|<md:title>([\s\S]*?)<\/md:title>|<(?:col:)?module document="([^"]+)"\s*\/>/g;
  let m, pendingTitle = false;
  while ((m = re.exec(body))) {
    if (/^<(col:)?subcollection>$/.test(m[0])) { if (!stack.length && loose) { chapters.push(loose); loose = null; } stack.push({ title: '', modules: [] }); pendingTitle = true; }
    else if (/^<\/(col:)?subcollection>$/.test(m[0])) {
      const c = stack.pop();
      if (c.modules.length) chapters.push({ title: stack.filter((x) => x.title).map((x) => x.title).concat(c.title).join(' · '), modules: c.modules, _at: c._at });
    } else if (m[1] !== undefined) { if (pendingTitle && stack.length) { stack[stack.length - 1].title = clean(m[1]); pendingTitle = false; } }
    else if (m[2]) {
      const mod = { id: m[2], title: titleOf(m[2]) };
      if (stack.length) { const top = stack[stack.length - 1]; if (top._at === undefined) top._at = m.index; top.modules.push(mod); }
      else { if (!loose) { loose = { title: chapters.length ? 'Phụ lục' : 'Mở đầu', modules: [], _at: m.index }; } loose.modules.push(mod); }
    }
  }
  if (loose) chapters.push(loose);
  chapters.sort((a, b) => a._at - b._at);
  chapters.forEach((c) => delete c._at);
  return { title: meta ? clean(meta[1]) : '', license: lic ? { url: lic[1].replace(/^http:/, 'https:'), name: clean(lic[2]) } : null, chapters };
}

export function buildBook(course) {
  const b = course.book, dir = fetchBook(b);
  const xml = fs.readFileSync(path.join(dir, 'collections', b.collection + '.collection.xml'), 'utf8');
  const titleOf = (id) => {
    const f = path.join(dir, 'modules', id, 'index.cnxml');
    if (!fs.existsSync(f)) return id;
    const t = /<title>([\s\S]*?)<\/title>/.exec(fs.readFileSync(f, 'utf8'));
    return t ? clean(t[1]) : id;
  };
  const c = parseCollection(xml, titleOf);
  const modules = c.chapters.reduce((n, ch) => n + ch.modules.length, 0);
  return { course: course.id, repo: b.repo, sha: b.sha, collection: b.collection, title: c.title, license: c.license, modules, chapters: c.chapters };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const program = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/program.json'), 'utf8'));
  const courses = program.courses.filter((c) => c.book);
  const check = process.argv.includes('--check');
  let bad = 0;
  fs.mkdirSync(OUT, { recursive: true });
  for (const c of courses) {
    const f = path.join(OUT, c.id + '.json');
    if (check) {
      const d = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null;
      const ok = d && d.repo === c.book.repo && d.sha === c.book.sha && d.collection === c.book.collection && d.modules > 0 && d.license;
      if (!ok) { console.error('✗ ' + c.id + ': mục lục thiếu hoặc lệch nguồn. Chạy: node tools/build-books.mjs'); bad++; }
      continue;
    }
    const d = buildBook(c);
    fs.writeFileSync(f, JSON.stringify(d) + '\n');
    console.log('✓ ' + c.id + ': ' + d.title + ' · ' + d.chapters.length + ' chương · ' + d.modules + ' mục · ' + (d.license ? d.license.name : 'chưa rõ giấy phép'));
  }
  /* Danh sách nguồn cho Worker (máy chủ chỉ tải chữ gốc từ đúng các repo/commit này để kiểm đoạn cần dịch) */
  const gen = '// Sinh bởi tools/build-books.mjs từ content/program.json. Không sửa tay.\n' +
    'export const BOOKS: Record<string, { repo: string; sha: string }> = ' +
    JSON.stringify(Object.fromEntries(courses.map((c) => [c.id, { repo: c.book.repo, sha: c.book.sha }])), null, 2) + ';\n';
  const gf = path.join(ROOT, 'worker/src/books.gen.ts');
  if (check) { if (!fs.existsSync(gf) || fs.readFileSync(gf, 'utf8') !== gen) { console.error('✗ worker/src/books.gen.ts chưa khớp. Chạy: node tools/build-books.mjs'); bad++; } }
  else fs.writeFileSync(gf, gen);
  if (bad) process.exit(1);
  if (check) console.log('✓ Mục lục giáo trình khớp nguồn: ' + courses.length + ' môn');
}
