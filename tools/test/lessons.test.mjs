/* Nội dung bài học thật (khối atlas-lessons trong next.html): khớp nguồn, đủ khung 13 mục, phủ chuẩn đầu ra nền tảng. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadCore, plain } from './helpers.mjs';
import { buildDoc, serialize } from '../build-lessons.mjs';

const { A, content, lessons, blocks } = loadCore();

test('khối atlas-lessons khớp với content/lessons (chạy tools/build-lessons.mjs khi sửa nội dung)', () => {
  const { doc, errors } = buildDoc();
  assert.deepEqual(errors, []);
  assert.equal(blocks.lessons.trim(), serialize(doc));
});

test('nội dung thật qua checkLessons không có lỗi nào', () => {
  assert.ok(lessons, 'thiếu khối atlas-lessons');
  assert.deepEqual(plain(A.checkLessons(content, lessons)), []);
});

test('đủ 7 học viện có lộ trình; 26 bài cũ đều còn', () => {
  const ix = A.indexLessons(content, lessons);
  for (const id of A.ACADEMY_IDS) assert.ok(ix.academyOrder[id].length > 0, 'học viện chưa có bài: ' + id);
  assert.equal(lessons.lessons.filter((l) => l.origin === 'legacy').length, 26);
  assert.ok(lessons.lessons.length >= 40);
});

test('mọi chuẩn đầu ra cấp Nền tảng đều có ít nhất một bài', () => {
  const ix = A.indexLessons(content, lessons);
  const missing = Object.keys(ix.outcomes).filter((o) => ix.outcomes[o].level === 'foundation' && !ix.outcomeLessons[o]);
  assert.deepEqual(missing, []);
});

test('nguồn tham khảo: https, có ngày truy cập; Tài chính không hứa lợi nhuận', () => {
  for (const l of lessons.lessons) {
    for (const s of l.sources) {
      assert.match(s.url || 'https://', /^https:\/\//, l.id);
      assert.match(s.accessed, /^\d{4}-\d{2}-\d{2}$/, l.id);
    }
    if (l.academy === 'finance') assert.doesNotMatch(JSON.stringify(l), /chắc chắn có lãi|lãi chắc chắn|nên mua (cổ phiếu|mã)|bảo đảm lợi nhuận/i, l.id);
  }
});
