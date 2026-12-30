/* AI Mentor (Edge Function): kiểm tra phần logic thuần. Node 22.18+ chạy thẳng file .ts. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './helpers.mjs';
const M = await import(path.join(ROOT, 'supabase/functions/mentor/lib.ts'));

const ok = (extra) => M.validateRequest(Object.assign({ mode: 'socratic', messages: [{ role: 'user', content: 'Lãi kép là gì?' }], context: {} }, extra));

test('Mentor: đủ 6 chế độ, mỗi chế độ có effort hợp lệ', () => {
  assert.deepEqual(Object.keys(M.MODES).sort(), ['deep', 'eli10', 'examiner', 'mistakes', 'project', 'socratic']);
  for (const k of Object.keys(M.MODES)) assert.ok(['low', 'medium', 'high'].includes(M.MODES[k].effort), k);
});

test('Mentor: chặn yêu cầu sai và quá dài', () => {
  assert.equal(ok().ok, true);
  assert.equal(ok({ mode: 'hack' }).ok, false);
  assert.equal(ok({ messages: [] }).ok, false);
  assert.equal(ok({ messages: [{ role: 'system', content: 'x' }] }).ok, false);
  assert.equal(ok({ messages: [{ role: 'user', content: 'x'.repeat(M.LIMITS.messageChars + 1) }] }).ok, false);
  assert.equal(ok({ messages: [{ role: 'user', content: 'a' }, { role: 'assistant', content: 'b' }] }).ok, false, 'tin cuối phải của người học');
  assert.equal(ok({ messages: [{ role: 'user', content: 'a' }, { role: 'user', content: 'b' }] }).ok, false, 'không hai tin liền của một bên');
  const many = [];
  for (let i = 0; i < 30; i++) many.push({ role: i % 2 ? 'assistant' : 'user', content: 'm' + i });
  many.push({ role: 'user', content: 'cuối' });
  const r = ok({ messages: many.slice(1) });
  assert.equal(r.ok, true);
  assert.ok(r.req.messages.length <= M.LIMITS.keepMessages && r.req.messages[0].role === 'user', 'chỉ giữ tin gần nhất, bắt đầu bằng người học');
});

test('Mentor: phần hệ thống cố định đứng đầu và được cache; ngữ cảnh là dữ liệu đứng sau', () => {
  const r = ok({ mode: 'mistakes', context: { lessonTitle: 'Lãi kép', recap: ['Tiền sinh lãi trên lãi'], mistakes: [{ prompt: 'Câu 1', given: 'A', correct: 'B', cause: 'concept' }] } });
  const p = M.buildClaudeParams(r.req, 'claude-opus-5-6', 8000);
  assert.equal(p.system[0].text, M.SYSTEM_BASE);
  assert.deepEqual(p.system[0].cache_control, { type: 'ephemeral' });
  assert.ok(!/\d{4}-\d{2}-\d{2}/.test(p.system[0].text), 'không có ngày giờ trong phần cache');
  assert.equal(p.system[1].cache_control, undefined);
  assert.match(p.system[1].text, /<ngu_canh_nguoi_hoc>[\s\S]*Lãi kép[\s\S]*Câu 1/);
  assert.equal(p.output_config.effort, 'medium');
  assert.equal(p.fallbacks, 'default');
  assert.deepEqual(p.thinking, { type: 'adaptive' });
});

test('Mentor: đọc kết quả xem stop_reason trước', () => {
  assert.equal(M.readResult({ stop_reason: 'refusal', content: [{ type: 'text', text: 'x' }] }).ok, false);
  assert.deepEqual(M.readResult({ stop_reason: 'end_turn', content: [{ type: 'thinking', thinking: '' }, { type: 'text', text: ' Chào ' }] }), { ok: true, text: 'Chào', truncated: false });
  assert.equal(M.readResult({ stop_reason: 'max_tokens', content: [{ type: 'text', text: 'dở' }] }).truncated, true);
  assert.equal(M.readResult({ stop_reason: 'end_turn', content: [] }).ok, false);
});

test('Mentor: CORS chỉ mở cho nguồn được phép', () => {
  assert.equal(M.corsHeaders('https://fpltraining.github.io', ['https://fpltraining.github.io'])['Access-Control-Allow-Origin'], 'https://fpltraining.github.io');
  assert.equal(M.corsHeaders('https://evil.example', ['https://fpltraining.github.io'])['Access-Control-Allow-Origin'], undefined);
});

test('Mentor: không có khoá bí mật hay service_role trong mã gửi lên', () => {
  const src = fs.readFileSync(path.join(ROOT, 'supabase/functions/mentor/index.ts'), 'utf8') + fs.readFileSync(path.join(ROOT, 'supabase/functions/mentor/lib.ts'), 'utf8');
  assert.ok(!/sk-ant-|service_role|SERVICE_ROLE/.test(src));
});
