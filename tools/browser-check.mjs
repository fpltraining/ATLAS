#!/usr/bin/env node
/* Soát next.html bằng Chromium thật ở cỡ iPad dọc, iPad ngang và iPhone, giao diện sáng và tối.
   Cần Playwright (không chạy trong CI). Dùng: node tools/browser-check.mjs [thư-mục-lưu-ảnh]
   Mỗi kịch bản: trang hiện đúng, không tràn ngang, không lỗi console, khoá dữ liệu cũ giữ nguyên từng byte. */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SHOTS = process.argv[2] || '';
const LEGACY_KEY = 'atlas_local_state_v1';
const NEW_KEY = 'atlas_academy_state_v1';
const fixture = fs.readFileSync(path.join(ROOT, 'tools/test/fixtures/legacy-v3.json'), 'utf8');

const TYPES = { '.html': 'text/html; charset=utf-8', '.json': 'application/json', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png' };
const server = http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}`;

const VIEWS = [
  ['ipad-doc', devices['iPad (gen 7)'], 'light'],
  ['ipad-ngang', devices['iPad (gen 7) landscape'], 'dark'],
  ['iphone', devices['iPhone 13'], 'light'],
  ['desktop', { viewport: { width: 1440, height: 900 } }, 'dark'],
];

let failed = 0;
const check = (ok, msg) => { console.log(`${ok ? '✓' : '✗'} ${msg}`); if (!ok) failed++; };

async function open(browser, opts, scheme, { legacy = false } = {}) {
  const ctx = await browser.newContext({ ...opts, colorScheme: scheme, acceptDownloads: true });
  if (legacy) await ctx.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) { localStorage.setItem(k, v); localStorage.setItem('sb9', '[{"id":1}]'); } }, [LEGACY_KEY, fixture]);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  return { ctx, page, errors };
}
async function facts(page) {
  return page.evaluate(() => ({
    text: document.body.innerText,
    h1: (document.querySelector('h1') || {}).textContent || '',
    overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    keys: Object.keys(localStorage).sort(),
  }));
}

const browser = await chromium.launch();
try {
  for (const [name, opts, scheme] of VIEWS) {
    const label = `${name} (${scheme === 'dark' ? 'tối' : 'sáng'})`;

    /* Bộ nhận diện & design system */
    {
      const { ctx, page, errors } = await open(browser, opts, scheme);
      await page.goto(`${BASE}/next.html#/design`);
      await page.waitForSelector('h1');
      const f = await facts(page);
      check(f.h1 === 'Bộ nhận diện & design system', `${label} · design: tiêu đề đúng`);
      check(await page.locator('.section').count() >= 12, `${label} · design: đủ các mục`);
      check(await page.locator('svg.ic use[href^="#i-"]').count() >= 28, `${label} · design: 7 icon học viện × 4 cỡ`);
      check(f.overflow <= 0, `${label} · design: không tràn ngang (${f.overflow}px)`);
      check(f.keys.length === 0, `${label} · design: không ghi gì vào bộ nhớ (${f.keys.join(', ') || 'trống'})`);
      await page.getByRole('button', { name: 'Mở hộp thoại' }).click();
      check(await page.locator('[role="dialog"]').count() === 1, `${label} · hộp thoại mở được`);
      await page.keyboard.press('Escape');
      check(await page.locator('[role="dialog"]').count() === 0, `${label} · Esc đóng hộp thoại`);
      if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: path.join(SHOTS, `design-${name}.png`) }); }
      check(errors.length === 0, `${label} · design: không lỗi console${errors.length ? ' → ' + errors.join(' | ') : ''}`);
      await ctx.close();
    }

    /* Dữ liệu ATLAS cũ: chỉ đọc + tải sao lưu */
    for (const legacy of [false, true]) {
      const { ctx, page, errors } = await open(browser, opts, scheme, { legacy });
      await page.goto(`${BASE}/next.html#/settings/legacy`);
      await page.waitForSelector('h1');
      const f = await facts(page);
      const l2 = `${label} · dữ liệu cũ ${legacy ? 'có' : 'không có'}`;
      check(f.h1 === 'Dữ liệu ATLAS cũ', `${l2}: tiêu đề đúng`);
      if (!legacy) {
        check(f.text.includes('Máy này chưa có dữ liệu ATLAS cũ'), `${l2}: báo chưa có dữ liệu cũ`);
        check(f.keys.length === 0, `${l2}: không tạo khoá nào`);
      } else {
        check(/Bài đã hoàn thành\s*6/.test(f.text), `${l2}: đếm đúng 6 bài`);
        check(await page.evaluate((k) => localStorage.getItem(k), LEGACY_KEY) === fixture, `${l2}: khoá cũ giữ nguyên từng byte`);
        check(JSON.stringify(f.keys) === JSON.stringify([LEGACY_KEY, 'sb9']), `${l2}: không thêm khoá (${f.keys.join(', ')})`);
        if (name === 'ipad-doc') {
          const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Tải file sao lưu dữ liệu cũ' }).click()]);
          const backup = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
          check(backup.format === 'atlas-export' && backup.completions.length === 6 && Object.keys(backup.wordCards).length === 2, `${l2}: file sao lưu đúng định dạng cũ, đủ dữ liệu`);
        }
      }
      check(f.overflow <= 0, `${l2}: không tràn ngang`);
      check(errors.length === 0, `${l2}: không lỗi console${errors.length ? ' → ' + errors.join(' | ') : ''}`);
      await ctx.close();
    }

    /* Học thật: chuyển dữ liệu cũ → thiết lập → tổng quan → bài học → hoàn thành → ôn tập */
    {
      const { ctx, page, errors } = await open(browser, opts, scheme, { legacy: true });
      const l2 = `${label} · học`;
      await page.goto(`${BASE}/next.html`);
      await page.waitForSelector('h1');
      check((await facts(page)).h1 === 'Chào mừng tới ATLAS', `${l2}: chưa có dữ liệu mới thì vào trang chào mừng`);
      check((await facts(page)).keys.indexOf(NEW_KEY) === -1, `${l2}: chưa ghi gì trước khi người dùng chọn`);
      await page.getByRole('button', { name: 'Chuyển dữ liệu sang ATLAS mới' }).click();
      await page.waitForFunction(() => (document.querySelector('h1') || {}).textContent === 'Thiết lập lộ trình');
      await page.getByRole('button', { name: 'Bắt đầu học' }).click();
      await page.waitForSelector('a.door');
      let f = await facts(page);
      check(/bài tiếp theo|học tiếp/i.test(f.text) && /nhiệm vụ hôm nay/i.test(f.text), `${l2}: tổng quan có bài tiếp theo và nhiệm vụ`);
      check(await page.locator('a.door').count() === 7, `${l2}: đủ 7 học viện`);
      check(f.overflow <= 0, `${l2}: tổng quan không tràn ngang (${f.overflow}px)`);
      if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `home-${name}.png`) });
      await page.goto(`${BASE}/next.html#/academy/finance`);
      await page.waitForSelector('h1');
      f = await facts(page);
      check(f.h1 === 'Học viện Tài chính' && f.text.includes('không cam kết lợi nhuận'), `${l2}: trang học viện có cảnh báo tài chính`);
      check(f.overflow <= 0, `${l2}: trang học viện không tràn ngang (${f.overflow}px)`);
      await page.goto(`${BASE}/next.html#/lesson/fin-f1-02`);
      await page.waitForSelector('#s13');
      check(await page.locator('section.lblock').count() === 13, `${l2}: bài học đủ 13 mục`);
      const qn = await page.locator('#s9 .card').count();
      for (let i = 0; i < qn; i++) await page.locator('#s9 .card').nth(i).locator('button.opt').first().click();
      await page.locator('#s10 textarea').fill('Lãi kép: tiền lãi được nhập vào gốc nên kỳ sau tính lãi trên số lớn hơn.');
      await page.locator('#s10 input[type=checkbox]').first().check();
      await page.locator('#s10').getByRole('button', { name: 'Lưu và tự chấm' }).click();
      await page.getByRole('button', { name: 'Hoàn thành bài', exact: true }).click();
      f = await facts(page);
      check(f.text.includes('Đã hoàn thành lúc'), `${l2}: hoàn thành bài sau khi trả lời đủ câu hỏi`);
      check(f.overflow <= 0, `${l2}: bài học không tràn ngang (${f.overflow}px)`);
      if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `lesson-${name}.png`) });
      const saved = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)).state.learning, NEW_KEY);
      check(saved.completions.some((c) => c.lessonId === 'fin-f1-02' && /\+07:00$/.test(c.completedAt)), `${l2}: lưu hoàn thành, giờ VN +07:00`);
      check(saved.evidence.some((e) => e.kind === 'explain' && e.grader === 'self'), `${l2}: bài giải thích lưu làm bằng chứng tự chấm`);
      /* Phase 4: Sổ lỗi, đánh giá đầu vào, Tiến độ */
      await page.goto(`${BASE}/next.html#/mistakes`);
      await page.waitForSelector('h1');
      const openMis = saved.mistakes.filter((m) => m.status === 'open').length;
      check(openMis > 0 && (await facts(page)).text.includes(`Chưa sửa (${openMis})`), `${l2}: Sổ lỗi hiện ${openMis} lỗi chưa sửa`);
      await page.locator('select').first().selectOption('concept');
      await page.getByRole('button', { name: 'Lưu phân tích' }).first().click();
      check(await page.evaluate((k) => JSON.parse(localStorage.getItem(k)).state.learning.mistakes.some((m) => m.cause === 'concept'), NEW_KEY), `${l2}: lưu nguyên nhân lỗi`);
      await page.getByRole('button', { name: 'Làm lại ngay' }).first().click();
      check(await page.locator('[role="dialog"] button.opt').count() >= 3, `${l2}: làm lại câu sai trong hộp thoại`);
      await page.keyboard.press('Escape');
      await page.goto(`${BASE}/next.html#/assessment`);
      await page.getByRole('button', { name: 'Bắt đầu', exact: true }).click();
      for (let i = 0; i < 40 && await page.locator('main button.opt').count(); i++) await page.locator('main button.opt').first().click();
      f = await facts(page);
      check(/Kết quả/i.test(f.text) && f.text.includes('Gợi ý bắt đầu từ cấp'), `${l2}: đánh giá đầu vào ra kết quả theo học viện`);
      check(f.overflow <= 0, `${l2}: đánh giá không tràn ngang (${f.overflow}px)`);
      await page.goto(`${BASE}/next.html#/progress`);
      await page.waitForSelector('h1');
      f = await facts(page);
      check(f.h1 === 'Tiến độ' && /đánh giá đầu vào/i.test(f.text) && f.overflow <= 0, `${l2}: trang Tiến độ có số liệu thật, không tràn ngang`);
      if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `progress-${name}.png`), fullPage: true });
      await page.goto(`${BASE}/next.html#/review`);
      await page.waitForSelector('h1');
      check((await facts(page)).h1 === 'Ôn tập', `${l2}: mở được trang ôn tập`);
      check(await page.evaluate((k) => localStorage.getItem(k), LEGACY_KEY) === fixture, `${l2}: khoá cũ giữ nguyên từng byte`);
      check(JSON.stringify((await facts(page)).keys) === JSON.stringify([LEGACY_KEY, NEW_KEY, 'sb9'].sort()), `${l2}: chỉ thêm khoá ${NEW_KEY}`);
      check(errors.length === 0, `${l2}: không lỗi console${errors.length ? ' → ' + errors.join(' | ') : ''}`);
      await ctx.close();
    }
  }
} finally {
  await browser.close();
  server.close();
}
console.log(failed ? `Tổng: ${failed} lỗi` : 'Tổng: 0 lỗi · đạt');
process.exit(failed ? 1 : 0);
