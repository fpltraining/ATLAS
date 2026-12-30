// ATLAS AI Mentor (Supabase Edge Function, Deno).
// Luồng: kiểm tra JWT người dùng → lấy một lượt trong hạn mức → gọi Claude → trả lời.
// Khoá Claude nằm trong secrets của Supabase (ANTHROPIC_API_KEY), không bao giờ xuống trình duyệt.
// Không lưu nội dung câu hỏi/trả lời; log không chứa khoá hay nội dung.
import Anthropic from 'npm:@anthropic-ai/sdk';
import { createClient } from 'npm:@supabase/supabase-js@2';
import { buildClaudeParams, corsHeaders, readResult, validateRequest } from './lib.ts';

const MODEL = Deno.env.get('MENTOR_MODEL') || 'claude-opus-5-6';
const DAILY_LIMIT = Math.max(1, Math.min(500, Number(Deno.env.get('MENTOR_DAILY_LIMIT') || '30')));
const MAX_TOKENS = Math.max(1000, Math.min(16000, Number(Deno.env.get('MENTOR_MAX_TOKENS') || '8000')));
const ALLOWED = (Deno.env.get('MENTOR_ALLOWED_ORIGINS') || 'https://fpltraining.github.io').split(',').map((x) => x.trim()).filter(Boolean);
const anthropic = new Anthropic(); // đọc ANTHROPIC_API_KEY từ secrets

Deno.serve(async (req) => {
  const cors = corsHeaders(req.headers.get('origin'), ALLOWED);
  const reply = (status: number, body: unknown) =>
    new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json; charset=utf-8' } });

  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return reply(405, { error: 'Chỉ nhận POST.' });

  const auth = req.headers.get('Authorization') || '';
  if (!auth.startsWith('Bearer ')) return reply(401, { error: 'Cần đăng nhập.' });
  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: auth } },
    auth: { persistSession: false }
  });
  const { data: userData, error: userErr } = await supabase.auth.getUser(auth.slice(7));
  if (userErr || !userData.user) return reply(401, { error: 'Phiên đăng nhập hết hạn, hãy đăng nhập lại.' });

  let body: unknown;
  try { body = await req.json(); } catch { return reply(400, { error: 'Yêu cầu không hợp lệ.' }); }
  const v = validateRequest(body);
  if (!v.ok) return reply(400, { error: v.error });

  // Lấy lượt bằng JWT của chính người dùng (hàm SQL dùng auth.uid(), không tin user_id từ trình duyệt)
  const { data: left, error: qErr } = await supabase.rpc('mentor_take_quota', { p_limit: DAILY_LIMIT });
  if (qErr) { console.error('quota_error', qErr.code); return reply(500, { error: 'Chưa kiểm tra được hạn mức. Kiểm tra đã chạy SQL của Mentor chưa.' }); }
  if (left === -1) return reply(429, { error: 'Hôm nay đã dùng hết ' + DAILY_LIMIT + ' lượt hỏi Mentor. Mai hỏi tiếp nhé.', limit: DAILY_LIMIT, remaining: 0 });

  try {
    // deno-lint-ignore no-explicit-any
    const msg = await anthropic.beta.messages.create(buildClaudeParams(v.req, MODEL, MAX_TOKENS) as any);
    const r = readResult(msg as never);
    const u = (msg as { usage?: Record<string, number> }).usage || {};
    console.log('mentor_ok', JSON.stringify({ mode: v.req.mode, stop: msg.stop_reason, model: msg.model, in: u.input_tokens, out: u.output_tokens, cache_read: u.cache_read_input_tokens }));
    if (!r.ok) return reply(r.status, { error: r.error, remaining: left });
    return reply(200, { text: r.text, truncated: r.truncated, mode: v.req.mode, model: msg.model, remaining: left, limit: DAILY_LIMIT });
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) return reply(503, { error: 'Mentor đang bận, thử lại sau ít phút.' });
    if (e instanceof Anthropic.AuthenticationError) { console.error('anthropic_auth'); return reply(500, { error: 'Khoá Claude trên máy chủ chưa đúng.' }); }
    if (e instanceof Anthropic.APIError) { console.error('anthropic_error', e.status); return reply(502, { error: 'Mentor gặp lỗi, thử lại sau.' }); }
    console.error('mentor_crash');
    return reply(500, { error: 'Mentor gặp lỗi, thử lại sau.' });
  }
});
