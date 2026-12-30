/* Đồng bộ dữ liệu học: quyết định gửi / lấy / hỏi người dùng. Không bao giờ tự ghi đè khi cả hai bên cùng đổi. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadCore, NOW, plain } from './helpers.mjs';

const { A } = loadCore();
const M = (o) => Object.assign({ email: 'han@vi.du', rev: 3, dirty: false, at: null }, o);

test('đồng bộ: khoá riêng, đọc meta an toàn', () => {
  assert.equal(A.KEYS.sync, 'atlas_academy_sync_v1');
  assert.deepEqual(plain(A.readSyncMeta('hỏng{')), { email: '', rev: 0, dirty: false, at: null });
  assert.deepEqual(plain(A.readSyncMeta(JSON.stringify({ email: 'a@b.c', rev: 2.7, dirty: true }))), { email: 'a@b.c', rev: 2, dirty: true, at: null });
});

test('đồng bộ: quyết định gửi, lấy, hay hỏi', () => {
  assert.equal(A.syncDecide(M({ rev: 0, email: '' }), 'han@vi.du', 0, 5), 'push', 'máy chủ trống, máy có dữ liệu: gửi lên');
  assert.equal(A.syncDecide(M({ rev: 0, email: '' }), 'han@vi.du', 0, 0), 'none');
  assert.equal(A.syncDecide(M({ rev: 0, email: '' }), 'han@vi.du', 4, 0), 'pull', 'máy mới chưa học gì: lấy bản máy chủ');
  assert.equal(A.syncDecide(M({ rev: 0, email: '' }), 'han@vi.du', 4, 7), 'conflict', 'máy chưa từng đồng bộ mà có dữ liệu: hỏi');
  assert.equal(A.syncDecide(M({ email: 'khac@vi.du' }), 'han@vi.du', 3, 7), 'conflict', 'đổi tài khoản: hỏi');
  assert.equal(A.syncDecide(M(), 'han@vi.du', 3, 7), 'none');
  assert.equal(A.syncDecide(M({ dirty: true }), 'han@vi.du', 3, 7), 'push');
  assert.equal(A.syncDecide(M(), 'han@vi.du', 5, 7), 'pull', 'máy khác đã gửi bản mới, máy này chưa sửa: lấy về');
  assert.equal(A.syncDecide(M({ dirty: true }), 'han@vi.du', 5, 7), 'conflict', 'cả hai cùng sửa: hỏi');
});

test('đồng bộ: tóm tắt để so hai bản', () => {
  const s = A.emptyState(NOW);
  assert.equal(A.stateWeight(s), 0);
  s.learning.completions.push({ lessonId: 'l1' });
  s.journal['2026-12-30'] = { minutes: 25 };
  s.learning.courseLogs.push({ course: 'c', minutes: 90 });
  const sum = A.syncSummary(s);
  assert.deepEqual([sum.lessons, sum.minutes, sum.courseHours], [1, 25, 1.5]);
  assert.equal(A.stateWeight(s), 3);
});

test('song ngữ: chia câu và ghép cặp Việt – Anh khi khớp số câu', () => {
  assert.deepEqual(plain(A.splitSentences('Một câu. Hai câu! "Ba" câu? Số 0,5 kW vẫn là một câu.')), ['Một câu.', 'Hai câu!', '"Ba" câu?', 'Số 0,5 kW vẫn là một câu.']);
  const vi = 'Tấm pin mặt trời giống vòi nước chỉ chảy khi có nắng. Pin lưu trữ giống bể chứa, hứng phần dư ban ngày để dùng buổi tối cho cả nhà.';
  const en = 'A solar panel is like a tap that only runs when the sun shines. A battery is like a tank that catches the daytime surplus for the evening.';
  assert.equal(A.pairSentences(vi, en).length, 2);
  assert.equal(A.pairSentences(vi, 'Only one sentence here, long enough to pass the threshold for pairing of course, really.'), null, 'lệch số câu thì không ghép');
  assert.equal(A.pairSentences('Ngắn. Gọn.', 'Short. Brief.'), null, 'đoạn ngắn giữ nguyên');
});
