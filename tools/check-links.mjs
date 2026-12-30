#!/usr/bin/env node
/* Kiểm tra mọi liên kết nguồn trong content/lessons/*.json và content/program.json: còn sống không, tiêu đề trang là gì.
   Chạy trong GitHub Actions (máy soát có mạng đầy đủ). Không chặn việc đẩy code: mặc định luôn thoát 0.
   Dùng: node tools/check-links.mjs [--out link-report.json] [--strict] */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIR = path.join(ROOT, 'content/lessons');
const args = process.argv.slice(2);
const outFile = args.includes('--out') ? args[args.indexOf('--out') + 1] : null;
const strict = args.includes('--strict');

const urls = new Set();
/* legacy-base.json bỏ qua: nguồn dự phòng trong đó chỉ được dùng khi build thấy nó đã kiểm tra */
for (const f of fs.readdirSync(DIR).filter((x) => x.endsWith('.json') && x !== 'legacy-base.json')) {
  const text = fs.readFileSync(path.join(DIR, f), 'utf8');
  for (const m of text.matchAll(/"(https:\/\/[^"\s]+)"/g)) urls.add(m[1]);
}
/* giáo trình mở của chương trình 120 tín chỉ */
for (const m of fs.readFileSync(path.join(ROOT, 'content/program.json'), 'utf8').matchAll(/"url": "(https:\/\/[^"\s]+)"/g)) urls.add(m[1]);

/* Định danh rõ (Wikimedia yêu cầu); một số trang chỉ trả lời trình duyệt nên thử lại kiểu trình duyệt khi bị 403 */
const UA_BOT = 'ATLAS-link-check/1.0 (+https://github.com/fpltraining/atlas)';
const UA_BROWSER = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15';
async function check(url) {
  const r = await get(url, UA_BOT);
  return r.status === 403 ? get(url, UA_BROWSER) : r;
}
async function get(url, UA) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 25000);
  try {
    const r = await fetch(url, { redirect: 'follow', signal: ctl.signal, headers: { 'user-agent': UA, accept: 'text/html,*/*' } });
    const body = await r.text();
    const tm = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(body);
    return { url, status: r.status, ok: r.ok, finalUrl: r.url, title: tm ? tm[1].replace(/\s+/g, ' ').trim().slice(0, 140) : '' };
  } catch (e) {
    return { url, status: 0, ok: false, finalUrl: '', title: '', error: String(e && e.message || e) };
  } finally { clearTimeout(t); }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
for (const u of [...urls].sort()) {
  let r = await check(u);
  /* 429 = trang có nhưng máy chủ giới hạn tốc độ: chờ rồi thử lại, tối đa 3 lần */
  for (let i = 1; i <= 3 && r.status === 429; i++) { await sleep(15000 * i); r = await check(u); }
  results.push(r);
  await sleep(500);
}
const day = new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10); // ngày theo giờ VN
for (const r of results) {
  console.log(`${r.ok ? 'OK  ' : 'LỖI '} ${r.status} ${r.url}${r.finalUrl && r.finalUrl !== r.url ? ' → ' + r.finalUrl : ''} | ${r.title || r.error || ''}`);
  if (!r.ok) console.log(`::warning::Liên kết lỗi (${r.status}): ${r.url}`);
}
const bad = results.filter((r) => !r.ok).length;
console.log(`\n${results.length} liên kết, ${results.length - bad} tốt, ${bad} lỗi · ngày kiểm tra (giờ VN) ${day}`);
if (outFile) fs.writeFileSync(outFile, JSON.stringify({ checked: day, results }, null, 1) + '\n');
if (process.env.GITHUB_STEP_SUMMARY) {
  fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `## Liên kết nguồn (${day})\n\n| | Mã | Liên kết | Tiêu đề |\n|---|---|---|---|\n` +
    results.map((r) => `| ${r.ok ? '✅' : '❌'} | ${r.status} | ${r.url} | ${(r.title || r.error || '').replace(/\|/g, '/')} |`).join('\n') + '\n');
}
if (strict && bad) process.exit(1);
