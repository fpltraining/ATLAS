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
      check((await facts(page)).h1 === 'Chào mừng tới Đại học Tương lai', `${l2}: chưa có dữ liệu mới thì vào trang chào mừng`);
      check((await facts(page)).keys.indexOf(NEW_KEY) === -1, `${l2}: chưa ghi gì trước khi người dùng chọn`);
      await page.getByRole('button', { name: 'Chuyển dữ liệu sang Đại học Tương lai' }).click();
      await page.waitForFunction(() => (document.querySelector('h1') || {}).textContent === 'Thiết lập lộ trình');
      await page.getByRole('button', { name: 'Bắt đầu học' }).click();
      await page.waitForSelector('ol.tsteps');
      let f = await facts(page);
      check(/hôm nay học gì\?$/i.test(f.h1) && /Việc hôm nay/.test(f.text) && /Học bài: /.test(f.text) && /Đầu vào:/.test(f.text) && /Đầu ra:/.test(f.text), `${l2}: trang Hôm nay có việc hôm nay, bài học kèm đầu vào/đầu ra`);
      check(await page.locator('li.tstep').count() === 4 && /Học thêm \(không bắt buộc\)/.test(f.text) && /Tiến độ của anh/.test(f.text), `${l2}: 4 bước, có học thêm và tiến độ gọn`);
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
      /* Phase 6: Project Lab, Knowledge Vault, đồ thị */
      await page.goto(`${BASE}/next.html#/projects`);
      await page.waitForSelector('h1');
      await page.getByRole('button', { name: 'Tạo dự án' }).first().click();
      await page.locator('[role="dialog"] select').selectOption('xp-solar');
      await page.locator('[role="dialog"]').getByRole('button', { name: 'Tạo dự án' }).click();
      await page.waitForFunction(() => location.hash.indexOf('#/project/') === 0);
      await page.waitForSelector('h1');
      check((await facts(page)).h1 === 'Thiết kế hệ thống điện mặt trời', `${l2}: tạo dự án từ mẫu liên học viện`);
      await page.getByLabel('Sản phẩm và bằng chứng').fill('Bảng tính công suất và chi phí cho mái nhà 30 m², đã gửi thợ lắp đặt kiểm tra lại.');
      await page.getByLabel('Kết quả và bài học rút ra').fill('Ước tính hoàn vốn 6 năm; thợ chỉ ra thiếu hao hụt dây dẫn, lần sau hỏi sớm hơn.');
      await page.locator('#main details.qa input[type=checkbox]').first().check();
      await page.locator('ul.llist input[type=checkbox]').first().check();
      await page.locator('ul.rubric input[type=checkbox]').first().check();
      await page.getByRole('button', { name: 'Hoàn thành dự án' }).click();
      f = await facts(page);
      check(f.text.includes('Đã ghi bằng chứng "Tạo ra"'), `${l2}: hoàn thành dự án ghi bằng chứng Tạo ra`);
      check(f.overflow <= 0, `${l2}: trang dự án không tràn ngang (${f.overflow}px)`);
      if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `project-${name}.png`) });
      check(await page.evaluate((k) => JSON.parse(localStorage.getItem(k)).state.learning.evidence.some((e) => e.kind === 'build' && e.grader === 'self'), NEW_KEY), `${l2}: lưu bằng chứng build (tự chấm)`);
      await page.goto(`${BASE}/next.html#/note/new?lesson=fin-f1-02`);
      await page.waitForSelector('h1');
      await page.getByRole('button', { name: 'Lưu ghi chép' }).click();
      await page.waitForFunction(() => /^#\/note\/note-/.test(location.hash));
      await page.goto(`${BASE}/next.html#/note/new`);
      await page.waitForSelector('h1');
      await page.getByLabel('Tiêu đề').fill('Quy tắc 72');
      await page.locator('details.qa summary').click();
      await page.locator('details.qa').getByText('Lãi kép và giá trị thời gian của tiền').click();
      await page.getByRole('button', { name: 'Lưu ghi chép' }).click();
      await page.waitForFunction(() => /^#\/note\/note-/.test(location.hash));
      await page.waitForSelector('h1');
      check((await facts(page)).text.includes('Lãi kép và giá trị thời gian của tiền'), `${l2}: ghi chép liên kết hiện ở mục Liên quan`);
      await page.goto(`${BASE}/next.html#/vault`);
      await page.waitForSelector('input[type=search]');
      await page.getByLabel('Tìm (gõ không dấu cũng được)').fill('gia tri thoi gian');
      check((await facts(page)).text.includes('1 ghi chép'), `${l2}: tìm không dấu ra đúng 1 ghi chép`);
      await page.goto(`${BASE}/next.html#/vault/graph`);
      await page.waitForSelector('svg.illo a');
      f = await facts(page);
      check(await page.locator('svg.illo a').count() === 5 && f.overflow <= 0, `${l2}: đồ thị có 5 nút (3 ghi chép gồm 1 từ ATLAS cũ, 1 bài, 1 học viện), không tràn ngang`);
      if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `graph-${name}.png`) });
      await page.goto(`${BASE}/next.html#/review`);
      await page.waitForSelector('h1');
      check((await facts(page)).h1 === 'Ôn tập', `${l2}: mở được trang ôn tập`);
      check(await page.evaluate((k) => localStorage.getItem(k), LEGACY_KEY) === fixture, `${l2}: khoá cũ giữ nguyên từng byte`);
      check(JSON.stringify((await facts(page)).keys) === JSON.stringify([LEGACY_KEY, NEW_KEY, 'sb9'].sort()), `${l2}: chỉ thêm khoá ${NEW_KEY}`);
      check(errors.length === 0, `${l2}: không lỗi console${errors.length ? ' → ' + errors.join(' | ') : ''}`);
      await ctx.close();
    }
    /* AI Mentor: chưa cấu hình thì báo chưa bật; có cấu hình thì đăng nhập → hỏi → lưu Vault (Worker giả lập) */
    {
      const { ctx, page, errors } = await open(browser, opts, scheme);
      const l2 = `${label} · mentor`;
      const SB = 'https://api.atlas.test';
      const src = fs.readFileSync(path.join(ROOT, 'next.html'), 'utf8');
      const withApi = (v) => src.replace(/apiBase: '[^']*'/, `apiBase: '${v}'`);
      const sent = [];
      const srv = { rev: 0, data: null, bodies: [] };
      await ctx.route((u) => u.pathname === '/next.html', (r) => r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: withApi(new URL(r.request().url()).search === '?cfg=1' ? SB : '') }));
      const sbHandler = async (r) => {
        const req = r.request(), u = new URL(req.url());
        const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*' };
        if (req.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors });
        if (u.pathname === '/auth/login') return r.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify({ token: 'tok-1', email: 'hoc@vi.du', expires_at: Date.now() + 86400000 }) });
        if (u.pathname === '/sync') {
          const auth = req.headers()['authorization'];
          if (auth !== 'Bearer tok-1') return r.fulfill({ status: 401, headers: cors, contentType: 'application/json', body: '{"error":"x"}' });
          if (req.method() === 'GET') return r.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify(srv.rev ? { rev: srv.rev, data: srv.data, updated_at: '2026-12-30T21:00:00+07:00' } : { rev: 0, data: null }) });
          if (req.method() === 'PUT') {
            const b = req.postDataJSON();
            srv.bodies.push(b);
            if (b.baseRev !== srv.rev) return r.fulfill({ status: 409, headers: cors, contentType: 'application/json', body: JSON.stringify({ rev: srv.rev }) });
            srv.rev++; srv.data = b.data;
            return r.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify({ rev: srv.rev, updated_at: '2026-12-30T21:00:00+07:00' }) });
          }
        }
        if (u.pathname === '/mentor') {
          sent.push({ auth: req.headers()['authorization'], body: req.postDataJSON() });
          return r.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify({ text: 'Thử nghĩ xem: sau 10 năm, phần lãi sinh ra từ lãi lớn cỡ nào?', remaining: 29, limit: 30 }) });
        }
        return r.fulfill({ status: 204, headers: cors });
      };
      await ctx.route(`${SB}/**`, sbHandler);
      await page.goto(`${BASE}/next.html`);
      await page.getByRole('button', { name: 'Bắt đầu học' }).click();
      await page.waitForFunction(() => (document.querySelector('h1') || {}).textContent === 'Thiết lập lộ trình');
      await page.getByRole('button', { name: 'Bắt đầu học' }).click();
      await page.waitForSelector('ol.tsteps');
      await page.goto(`${BASE}/next.html#/mentor`);
      await page.waitForSelector('h1');
      check((await facts(page)).text.includes('AI Mentor chưa bật'), `${l2}: chưa cấu hình thì báo chưa bật, không giả lập trả lời`);
      await page.goto(`${BASE}/next.html?cfg=1#/mentor?lesson=fin-f1-02`);
      await page.waitForSelector('h1');
      await page.getByLabel('Email').fill('hoc@vi.du');
      await page.getByLabel('Mật khẩu').fill('matkhau123');
      await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
      await page.waitForSelector('textarea');
      await page.getByLabel('Câu hỏi của bạn').fill('Vì sao lãi kép mạnh hơn lãi đơn?');
      await page.getByRole('button', { name: 'Gửi', exact: true }).click();
      await page.waitForSelector('.mentor-msg.assistant .txt:not(.muted)');
      let f = await facts(page);
      check(f.text.includes('phần lãi sinh ra từ lãi') && f.text.includes('Còn 29 lượt'), `${l2}: hiện câu trả lời và số lượt còn lại`);
      const b = sent[0] || { body: {} };
      check(b.auth === 'Bearer tok-1', `${l2}: gửi token phiên của người dùng`);
      check(b.body.mode === 'socratic' && b.body.context && b.body.context.lessonTitle && !JSON.stringify(b.body).includes('hoc@vi.du'), `${l2}: gửi ngữ cảnh bài, không gửi email`);
      check(f.overflow <= 0, `${l2}: trang Mentor không tràn ngang (${f.overflow}px)`);
      if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `mentor-${name}.png`) });
      await page.getByRole('button', { name: 'Lưu vào Vault' }).click();
      check(await page.evaluate((k) => JSON.parse(localStorage.getItem(k)).state.vault.notes.some((n) => n.tags.indexOf('ai-mentor') !== -1), NEW_KEY), `${l2}: lưu câu trả lời vào Vault`);
      await page.goto(`${BASE}/next.html?cfg=1#/settings`);
      await page.getByRole('button', { name: 'Đồng bộ ngay' }).click();
      await page.waitForFunction(() => /Đã đồng bộ/.test((document.getElementById('sync-chip') || document.getElementById('sync-chip-top') || {}).textContent || ''), null, { timeout: 10000 }).catch(() => {});
      const up = srv.bodies[srv.bodies.length - 1] || {};
      check(srv.rev >= 1 && typeof up.data === 'string' && JSON.parse(up.data).state.vault.notes.length > 0 && !('user_id' in up) && !up.data.includes('tok-1'), `${l2}: đồng bộ gửi bản dữ liệu (có ghi chép), không gửi user_id hay token trong dữ liệu`);
      check(JSON.stringify((await facts(page)).keys) === JSON.stringify(['atlas_academy_auth_v1', 'atlas_academy_sync_v1', NEW_KEY].sort()), `${l2}: chỉ thêm khoá dữ liệu, khoá phiên và khoá đồng bộ của Đại học Tương lai`);
      /* Máy thứ hai: đăng nhập ở trang chào mừng thì lấy dữ liệu về */
      const ctx2 = await browser.newContext({ ...opts, colorScheme: scheme });
      await ctx2.route((u) => u.pathname === '/next.html', (r) => r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: withApi(SB) }));
      await ctx2.route(`${SB}/**`, sbHandler);
      const p2 = await ctx2.newPage();
      await p2.goto(`${BASE}/next.html?cfg=1`);
      await p2.getByLabel('Email').fill('hoc@vi.du');
      await p2.getByLabel('Mật khẩu').fill('matkhau123');
      await p2.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
      await p2.waitForSelector('ol.tsteps', { timeout: 10000 }).catch(() => {});
      check(await p2.evaluate((k) => { const v = localStorage.getItem(k); return !!v && JSON.parse(v).state.vault.notes.length > 0; }, NEW_KEY), `${l2}: máy thứ hai đăng nhập ở trang chào mừng thì lấy được dữ liệu học`);
      await ctx2.close();
      await page.getByRole('button', { name: 'Đăng xuất' }).click();
      check(await page.evaluate(() => localStorage.getItem('atlas_academy_auth_v1')) === '', `${l2}: đăng xuất xoá phiên trên máy`);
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
