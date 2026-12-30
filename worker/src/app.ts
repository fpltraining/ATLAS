// ATLAS trên Cloudflare Worker: đăng nhập (D1), AI Mentor (Claude). Không phụ thuộc SDK để test được bằng Node.
// Khoá Claude chỉ nằm trong Worker Secrets; log không chứa khoá, email, mật khẩu hay nội dung hỏi.
import { buildClaudeParams, corsHeaders, readResult, validateRequest } from './lib.ts';
import { buildExamParams, readExamResult, validateExam } from './exam.ts';
import { hashPassword, newToken, normEmail, sha256, SESSION_DAYS, validEmail, validPassword, verifyPassword, vnDay, vnIso } from './auth.ts';

export interface D1Stmt { bind(...v: unknown[]): D1Stmt; first<T = Record<string, unknown>>(): Promise<T | null>; run(): Promise<unknown> }
export interface D1Like { prepare(sql: string): D1Stmt }
export interface Env {
  DB: D1Like;
  ALLOWED_ORIGINS?: string;   // các trang được gọi, cách nhau bằng dấu phẩy
  SIGNUP_EMAILS?: string;     // email được tạo tài khoản, cách nhau bằng dấu phẩy; "*" = ai cũng tạo được; trống = đóng đăng ký
  MENTOR_DAILY_LIMIT?: string;
  MENTOR_MODEL?: string;
  MENTOR_MAX_TOKENS?: string;
}
export interface Deps {
  now(): number;
  // deno-lint-ignore no-explicit-any
  callClaude(params: any): Promise<{ stop_reason?: string | null; model?: string; content?: { type: string; text?: string }[]; usage?: Record<string, number> }>;
}

const LOGIN_FAILS = 10, LOGIN_WINDOW = 15 * 60000;
const SIGNUPS = 5, SIGNUP_WINDOW = 3600000;

function num(x: string | undefined, def: number, lo: number, hi: number): number {
  const n = Number(x);
  return Math.max(lo, Math.min(hi, Number.isFinite(n) && x ? Math.floor(n) : def));
}

async function overLimit(db: D1Like, key: string, max: number, windowMs: number, now: number): Promise<boolean> {
  const r = await db.prepare('SELECT count, window_start FROM auth_attempts WHERE key = ?').bind(key).first<{ count: number; window_start: number }>();
  return !!r && now - r.window_start < windowMs && r.count >= max;
}
async function addAttempt(db: D1Like, key: string, windowMs: number, now: number): Promise<void> {
  await db.prepare(`INSERT INTO auth_attempts (key, count, window_start) VALUES (?1, 1, ?2)
    ON CONFLICT(key) DO UPDATE SET count = CASE WHEN ?2 - window_start >= ?3 THEN 1 ELSE count + 1 END,
      window_start = CASE WHEN ?2 - window_start >= ?3 THEN ?2 ELSE window_start END`).bind(key, now, windowMs).run();
}

async function startSession(db: D1Like, userId: string, email: string, now: number) {
  const token = newToken(), expires = now + SESSION_DAYS * 86400000;
  await db.prepare('DELETE FROM sessions WHERE user_id = ? AND expires_at < ?').bind(userId, now).run();
  await db.prepare('INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)').bind(await sha256(token), userId, vnIso(now), expires).run();
  return { token, email, expires_at: expires };
}

async function currentUser(req: Request, db: D1Like, now: number): Promise<{ id: string; email: string; tokenHash: string } | null> {
  const a = req.headers.get('Authorization') || '';
  if (!a.startsWith('Bearer ') || a.length > 200) return null;
  const th = await sha256(a.slice(7));
  const r = await db.prepare('SELECT u.id AS id, u.email AS email FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ?')
    .bind(th, now).first<{ id: string; email: string }>();
  return r ? { id: r.id, email: r.email, tokenHash: th } : null;
}

async function readJson(req: Request): Promise<Record<string, unknown> | null> {
  if ((req.headers.get('Content-Length') && Number(req.headers.get('Content-Length')) > 200000)) return null;
  try { const b = await req.json(); return b && typeof b === 'object' ? b as Record<string, unknown> : null; } catch { return null; }
}

export async function handle(req: Request, env: Env, deps: Deps): Promise<Response> {
  const allowed = (env.ALLOWED_ORIGINS || 'https://fpltraining.github.io').split(',').map((x) => x.trim()).filter(Boolean);
  const cors = corsHeaders(req.headers.get('Origin'), allowed);
  const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });
  const path = new URL(req.url).pathname.replace(/\/+$/, '') || '/';
  const now = deps.now(), db = env.DB;

  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  if (req.method === 'GET' && path === '/health') return reply(200, { ok: true });

  if (req.method === 'POST' && path === '/auth/signup') {
    const b = await readJson(req);
    const email = normEmail(b && b.email), pw = b && b.password;
    if (!validEmail(email)) return reply(400, { error: 'Email chưa đúng.' });
    if (!validPassword(pw)) return reply(400, { error: 'Mật khẩu từ 8 đến 200 ký tự.' });
    const list = (env.SIGNUP_EMAILS || '').split(',').map(normEmail).filter(Boolean);
    if (list.indexOf('*') === -1 && list.indexOf(email) === -1) return reply(403, { error: 'Email này chưa được mở đăng ký. Nhờ người quản trị thêm vào danh sách.' });
    const ipKey = 'signup:' + (req.headers.get('CF-Connecting-IP') || 'unknown');
    if (await overLimit(db, ipKey, SIGNUPS, SIGNUP_WINDOW, now)) return reply(429, { error: 'Tạo tài khoản quá nhiều lần, thử lại sau 1 giờ.' });
    await addAttempt(db, ipKey, SIGNUP_WINDOW, now);
    const exists = await db.prepare('SELECT id FROM users WHERE email = ?').bind(email).first();
    if (exists) return reply(409, { error: 'Email này đã có tài khoản, hãy đăng nhập.' });
    const h = await hashPassword(pw), id = crypto.randomUUID();
    await db.prepare('INSERT INTO users (id, email, pw_hash, pw_salt, pw_iter, created_at) VALUES (?, ?, ?, ?, ?, ?)').bind(id, email, h.hash, h.salt, h.iter, vnIso(now)).run();
    return reply(200, await startSession(db, id, email, now));
  }

  if (req.method === 'POST' && path === '/auth/login') {
    const b = await readJson(req);
    const email = normEmail(b && b.email), pw = b && b.password;
    if (!validEmail(email) || typeof pw !== 'string' || pw.length > 200) return reply(400, { error: 'Sai email hoặc mật khẩu.' });
    const key = 'login:' + email;
    if (await overLimit(db, key, LOGIN_FAILS, LOGIN_WINDOW, now)) return reply(429, { error: 'Sai quá nhiều lần, thử lại sau 15 phút.' });
    const u = await db.prepare('SELECT id, pw_hash, pw_salt, pw_iter FROM users WHERE email = ?').bind(email).first<{ id: string; pw_hash: string; pw_salt: string; pw_iter: number }>();
    const ok = u ? await verifyPassword(pw, u.pw_hash, u.pw_salt, u.pw_iter) : (await hashPassword(pw), false); // băm cả khi không có tài khoản để thời gian như nhau
    if (!u || !ok) { await addAttempt(db, key, LOGIN_WINDOW, now); return reply(401, { error: 'Sai email hoặc mật khẩu.' }); }
    await db.prepare('DELETE FROM auth_attempts WHERE key = ?').bind(key).run();
    return reply(200, await startSession(db, u.id, email, now));
  }

  if (path === '/auth/logout' && req.method === 'POST') {
    const u = await currentUser(req, db, now);
    if (u) await db.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(u.tokenHash).run();
    return reply(200, { ok: true });
  }

  if (path === '/auth/me' && req.method === 'GET') {
    const u = await currentUser(req, db, now);
    return u ? reply(200, { email: u.email }) : reply(401, { error: 'Phiên đăng nhập hết hạn, hãy đăng nhập lại.' });
  }

  if (path === '/mentor' && req.method === 'POST') {
    const u = await currentUser(req, db, now);
    if (!u) return reply(401, { error: 'Phiên đăng nhập hết hạn, hãy đăng nhập lại.' });
    const v = validateRequest(await readJson(req));
    if (!v.ok) return reply(400, { error: v.error });
    const limit = num(env.MENTOR_DAILY_LIMIT, 30, 1, 500), day = vnDay(now);
    const q = await db.prepare(`INSERT INTO mentor_usage (user_id, day, requests) VALUES (?1, ?2, 1)
      ON CONFLICT(user_id, day) DO UPDATE SET requests = requests + 1 WHERE requests < ?3 RETURNING requests`).bind(u.id, day, limit).first<{ requests: number }>();
    if (!q) return reply(429, { error: 'Hôm nay đã dùng hết ' + limit + ' lượt hỏi Mentor. Mai hỏi tiếp nhé.', limit, remaining: 0 });
    const left = limit - q.requests;
    const refund = () => db.prepare('UPDATE mentor_usage SET requests = requests - 1 WHERE user_id = ? AND day = ? AND requests > 0').bind(u.id, day).run();
    try {
      const msg = await deps.callClaude(buildClaudeParams(v.req, env.MENTOR_MODEL || 'claude-opus-5-6', num(env.MENTOR_MAX_TOKENS, 8000, 1000, 16000)));
      const r = readResult(msg);
      const us = msg.usage || {};
      console.log('mentor', JSON.stringify({ mode: v.req.mode, stop: msg.stop_reason, model: msg.model, in: us.input_tokens, out: us.output_tokens, cache_read: us.cache_read_input_tokens }));
      if (!r.ok) { if (r.status !== 422) await refund(); return reply(r.status, { error: r.error, remaining: left }); }
      return reply(200, { text: r.text, truncated: r.truncated, mode: v.req.mode, model: msg.model, remaining: left, limit });
    } catch (e) {
      await refund();
      const st = e && typeof e === 'object' && 'status' in e ? Number((e as { status: unknown }).status) : 0;
      console.error('claude_error', st || 'network');
      if (st === 429 || st === 529) return reply(503, { error: 'Mentor đang bận, thử lại sau ít phút.' });
      if (st === 401 || st === 403) return reply(500, { error: 'Khoá Claude trên máy chủ chưa đúng.' });
      return reply(502, { error: 'Mentor gặp lỗi, thử lại sau.' });
    }
  }

  /* Bài thi môn: ra đề hoặc chấm. Mỗi lần gọi tính 1 lượt trong hạn mức Mentor; lỗi thì hoàn lượt. Không lưu đề hay bài làm. */
  if (path === '/exam' && req.method === 'POST') {
    const u = await currentUser(req, db, now);
    if (!u) return reply(401, { error: 'Phiên đăng nhập hết hạn, hãy đăng nhập lại.' });
    const v = validateExam(await readJson(req));
    if (!v.ok) return reply(400, { error: v.error });
    const limit = num(env.MENTOR_DAILY_LIMIT, 30, 1, 500), day = vnDay(now);
    const q = await db.prepare(`INSERT INTO mentor_usage (user_id, day, requests) VALUES (?1, ?2, 1)
      ON CONFLICT(user_id, day) DO UPDATE SET requests = requests + 1 WHERE requests < ?3 RETURNING requests`).bind(u.id, day, limit).first<{ requests: number }>();
    if (!q) return reply(429, { error: 'Hôm nay đã dùng hết ' + limit + ' lượt Mentor. Mai làm bài thi tiếp nhé.', limit, remaining: 0 });
    const left = limit - q.requests;
    const refund = () => db.prepare('UPDATE mentor_usage SET requests = requests - 1 WHERE user_id = ? AND day = ? AND requests > 0').bind(u.id, day).run();
    try {
      const msg = await deps.callClaude(buildExamParams(v.req, env.MENTOR_MODEL || 'claude-opus-5-6'));
      const us = msg.usage || {};
      console.log('exam', JSON.stringify({ action: v.req.action, stop: msg.stop_reason, model: msg.model, in: us.input_tokens, out: us.output_tokens }));
      const r = readExamResult(v.req, msg);
      if (!r.ok) { if (r.status !== 422) await refund(); return reply(r.status, { error: r.error, remaining: left }); }
      return reply(200, Object.assign({}, r.body, { model: msg.model, remaining: left, limit }));
    } catch (e) {
      await refund();
      const st = e && typeof e === 'object' && 'status' in e ? Number((e as { status: unknown }).status) : 0;
      console.error('claude_error', st || 'network');
      if (st === 429 || st === 529) return reply(503, { error: 'Mentor đang bận, thử lại sau ít phút.' });
      if (st === 401 || st === 403) return reply(500, { error: 'Khoá Claude trên máy chủ chưa đúng.' });
      return reply(502, { error: 'Mentor gặp lỗi, thử lại sau.' });
    }
  }

  return reply(404, { error: 'Không có địa chỉ này.' });
}
