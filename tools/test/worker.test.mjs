/* Worker ATLAS (đăng nhập + AI Mentor) chạy thật trên SQLite: node:sqlite đóng vai D1, Claude giả.
   Kiểm tra: migration chạy lại được và gỡ sạch, đăng ký theo danh sách, mật khẩu không lưu gốc, phiên,
   chặn đoán mật khẩu, hạn mức theo ngày giờ VN, hoàn lượt khi Claude lỗi, CORS. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './helpers.mjs';

let DatabaseSync = null;
try { ({ DatabaseSync } = await import('node:sqlite')); } catch { /* Node cũ */ }
const skip = DatabaseSync ? false : 'Node chưa có node:sqlite';
const { handle } = await import(path.join(ROOT, 'worker/src/app.ts'));
const UP = fs.readFileSync(path.join(ROOT, 'worker/migrations/0001_init.sql'), 'utf8');
const DOWN = fs.readFileSync(path.join(ROOT, 'worker/rollback/0001_init_down.sql'), 'utf8');

function d1(db) {
  return {
    prepare(sql) {
      const st = db.prepare(sql); let args = [];
      const o = { bind(...v) { args = v; return o; }, async first() { return st.get(...args) ?? null; }, async run() { return st.run(...args); } };
      return o;
    }
  };
}
const ORIGIN = 'https://fpltraining.github.io';
function setup(extraEnv = {}) {
  const raw = new DatabaseSync(':memory:');
  raw.exec('PRAGMA foreign_keys = ON;'); raw.exec(UP); raw.exec(UP);
  const env = Object.assign({ DB: d1(raw), SIGNUP_EMAILS: 'han@vi.du', MENTOR_DAILY_LIMIT: '2' }, extraEnv);
  const clock = { t: Date.parse('2026-12-30T16:30:00Z') }; // 23:30 giờ VN
  const calls = [];
  let claude = async (p) => { calls.push(p); return { stop_reason: 'end_turn', model: p.model, content: [{ type: 'text', text: 'Thử nghĩ xem…' }], usage: { input_tokens: 10, output_tokens: 5 } }; };
  const deps = { now: () => clock.t, callClaude: (p) => claude(p) };
  const call = async (method, p, body, token, headers = {}) => {
    const h = Object.assign({ Origin: ORIGIN, 'Content-Type': 'application/json' }, headers);
    if (token) h.Authorization = 'Bearer ' + token;
    const res = await handle(new Request('https://api.test' + p, { method, headers: h, body: body ? JSON.stringify(body) : undefined }), env, deps);
    return { status: res.status, body: res.status === 204 ? null : await res.json(), headers: res.headers };
  };
  return { raw, env, clock, calls, call, setClaude: (f) => { claude = f; } };
}
const ask = { mode: 'eli10', messages: [{ role: 'user', content: 'Lãi kép là gì?' }], context: { lessonTitle: 'Lãi kép' } };

test('Worker: đăng ký theo danh sách, mật khẩu chỉ lưu bản băm, đăng nhập và phiên', { skip }, async () => {
  const w = setup();
  assert.equal((await w.call('POST', '/auth/signup', { email: 'la@vi.du', password: 'matkhau123' })).status, 403, 'email ngoài danh sách không tạo được');
  assert.equal((await w.call('POST', '/auth/signup', { email: 'han@vi.du', password: 'ngan' })).status, 400);
  const s = await w.call('POST', '/auth/signup', { email: ' Han@Vi.du ', password: 'matkhau123' });
  assert.equal(s.status, 200);
  assert.ok(s.body.token.length >= 40 && s.body.email === 'han@vi.du');
  assert.equal((await w.call('POST', '/auth/signup', { email: 'han@vi.du', password: 'matkhau123' })).status, 409);
  const u = w.raw.prepare('SELECT * FROM users').get();
  assert.ok(!JSON.stringify(u).includes('matkhau123') && u.pw_iter === 100000 && /\+07:00$/.test(u.created_at));
  const sess = w.raw.prepare('SELECT token_hash FROM sessions').get();
  assert.notEqual(sess.token_hash, s.body.token, 'không lưu token gốc');
  assert.equal((await w.call('GET', '/auth/me', null, s.body.token)).body.email, 'han@vi.du');
  assert.equal((await w.call('POST', '/auth/login', { email: 'han@vi.du', password: 'saimatkhau' })).status, 401);
  const l = await w.call('POST', '/auth/login', { email: 'HAN@vi.du', password: 'matkhau123' });
  assert.equal(l.status, 200);
  await w.call('POST', '/auth/logout', null, l.body.token);
  assert.equal((await w.call('GET', '/auth/me', null, l.body.token)).status, 401, 'đăng xuất huỷ phiên');
  assert.equal((await w.call('GET', '/auth/me', null, s.body.token)).status, 200, 'phiên khác vẫn còn');
  w.clock.t += 31 * 86400000;
  assert.equal((await w.call('GET', '/auth/me', null, s.body.token)).status, 401, 'phiên hết hạn sau 30 ngày');
});

test('Worker: sai mật khẩu 10 lần thì khoá 15 phút', { skip }, async () => {
  const w = setup();
  await w.call('POST', '/auth/signup', { email: 'han@vi.du', password: 'matkhau123' });
  for (let i = 0; i < 10; i++) await w.call('POST', '/auth/login', { email: 'han@vi.du', password: 'sai' + i });
  assert.equal((await w.call('POST', '/auth/login', { email: 'han@vi.du', password: 'matkhau123' })).status, 429);
  w.clock.t += 16 * 60000;
  assert.equal((await w.call('POST', '/auth/login', { email: 'han@vi.du', password: 'matkhau123' })).status, 200);
});

test('Worker: Mentor cần đăng nhập, đếm lượt theo ngày giờ VN, hoàn lượt khi Claude lỗi', { skip }, async () => {
  const w = setup();
  assert.equal((await w.call('POST', '/mentor', ask)).status, 401);
  const tok = (await w.call('POST', '/auth/signup', { email: 'han@vi.du', password: 'matkhau123' })).body.token;
  assert.equal((await w.call('POST', '/mentor', { mode: 'hack', messages: [] }, tok)).status, 400);
  w.setClaude(async () => { const e = new Error('x'); e.status = 529; throw e; });
  assert.equal((await w.call('POST', '/mentor', ask, tok)).status, 503);
  w.setClaude(async (p) => { w.calls.push(p); return { stop_reason: 'end_turn', model: p.model, content: [{ type: 'text', text: 'Thử nghĩ xem…' }] }; });
  const a = await w.call('POST', '/mentor', ask, tok);
  assert.equal(a.status, 200);
  assert.equal(a.body.remaining, 1, 'lượt lỗi đã được hoàn');
  assert.equal(a.body.text, 'Thử nghĩ xem…');
  assert.equal(w.calls[0].model, 'claude-opus-5-6');
  assert.equal(w.calls[0].output_config.effort, 'low');
  assert.equal((await w.call('POST', '/mentor', ask, tok)).body.remaining, 0);
  const over = await w.call('POST', '/mentor', ask, tok);
  assert.equal(over.status, 429);
  assert.equal(w.raw.prepare('SELECT day, requests FROM mentor_usage').get().day, '2026-12-30', 'ngày theo giờ VN');
  w.clock.t += 60 * 60000; // 00:30 ngày 31/12 giờ VN
  assert.equal((await w.call('POST', '/mentor', ask, tok)).status, 200, 'sang ngày mới (giờ VN) có lượt mới');
});

test('Worker: CORS chỉ mở cho trang được phép; gỡ migration sạch', { skip }, async () => {
  const w = setup();
  const ok = await w.call('OPTIONS', '/mentor');
  assert.equal(ok.status, 204);
  assert.equal(ok.headers.get('Access-Control-Allow-Origin'), ORIGIN);
  const bad = await w.call('GET', '/health', null, null, { Origin: 'https://evil.example' });
  assert.equal(bad.headers.get('Access-Control-Allow-Origin'), null);
  assert.equal((await w.call('GET', '/khong-co')).status, 404);
  w.raw.exec(DOWN);
  assert.equal(w.raw.prepare("SELECT count(*) AS n FROM sqlite_master WHERE type = 'table'").get().n, 0);
});

const COURSE = { id: 'statistics', title: 'Thống kê nhập môn', titleEn: 'Introductory Statistics', about: 'Dữ liệu, xác suất', provider: 'OpenStax', credits: 4 };
const QS = [1, 2, 3, 4].map((i) => ({ q: 'Câu hỏi ' + i, rubric: ['a', 'b', 'c', 'd'] }));
const ANS = [1, 2, 3, 4].map((i) => 'Bài làm câu ' + i + ' có đủ dài để vượt qua giới hạn tối thiểu bốn mươi ký tự.');

test('Worker: bài thi ra đề và chấm theo lược đồ, tính điểm ở máy chủ, lỗi thì hoàn lượt', { skip }, async () => {
  const w = setup({ MENTOR_DAILY_LIMIT: '5' });
  assert.equal((await w.call('POST', '/exam', { action: 'generate', course: COURSE })).status, 401);
  const tok = (await w.call('POST', '/auth/signup', { email: 'han@vi.du', password: 'matkhau123' })).body.token;
  assert.equal((await w.call('POST', '/exam', { action: 'generate', course: { id: '../x' } }, tok)).status, 400);
  assert.equal((await w.call('POST', '/exam', { action: 'grade', course: COURSE, questions: QS, answers: ['ngắn', ...ANS.slice(1)] }, tok)).status, 400, 'câu trả lời quá ngắn');

  w.setClaude(async (p) => { w.calls.push(p); return { stop_reason: 'end_turn', model: p.model, content: [{ type: 'text', text: JSON.stringify({ questions: QS }) }] }; });
  const g = await w.call('POST', '/exam', { action: 'generate', course: COURSE }, tok);
  assert.equal(g.status, 200);
  assert.equal(g.body.questions.length, 4);
  assert.equal(w.calls[0].output_config.format.type, 'json_schema');
  assert.ok(w.calls[0].messages[0].content.includes('Thống kê nhập môn'));

  // Chấm: điểm ngoài khoảng bị kẹp; máy chủ tự tính tổng, không tin số do Claude hay trình duyệt đưa
  w.setClaude(async (p) => ({ stop_reason: 'end_turn', model: p.model, content: [{ type: 'text', text: JSON.stringify({
    results: [{ scores: [2, 2, 2, 2], feedback: 'Tốt' }, { scores: [2, 2, 1, 1], feedback: 'Khá' }, { scores: [2, 1, 1, 9], feedback: 'x' }, { scores: [0, 0, 0, 0], feedback: 'Thiếu' }],
    overall: 'Ôn chương 3', pct: 100 }) }] }));
  const r = await w.call('POST', '/exam', { action: 'grade', course: COURSE, questions: QS, answers: ANS }, tok);
  assert.equal(r.status, 200);
  assert.equal(r.body.points, 8 + 6 + 6 + 0);
  assert.equal(r.body.max, 32);
  assert.equal(r.body.pct, 63);
  assert.equal(r.body.passed, false);

  // Lệch lược đồ / bị cắt: không dùng kết quả, hoàn lượt
  const before = w.raw.prepare('SELECT requests FROM mentor_usage').get().requests;
  w.setClaude(async (p) => ({ stop_reason: 'schema_enforcement_failed', model: p.model, content: [] }));
  assert.equal((await w.call('POST', '/exam', { action: 'grade', course: COURSE, questions: QS, answers: ANS }, tok)).status, 502);
  assert.equal(w.raw.prepare('SELECT requests FROM mentor_usage').get().requests, before, 'đã hoàn lượt');
});
