/* Giáo trình đọc trong app: đánh dấu đã đọc, tiến độ, chuẩn hoá dữ liệu; mục lục khớp nguồn đã ghim. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadCore, NOW, plain, ROOT } from './helpers.mjs';

const { A } = loadCore();
const TOC = { chapters: [{ title: 'C1', modules: [{ id: 'm10001' }, { id: 'm10002' }] }, { title: 'C2', modules: [{ id: 'm10003' }] }] };

test('giáo trình: đánh dấu đã đọc, tiến độ và mục đọc tiếp', () => {
  const s = A.emptyState(NOW);
  assert.deepEqual(plain(A.bookProgress(s, 'intro-business', TOC)), { read: 0, total: 3, next: 'm10001' });
  assert.equal(A.markBookRead(s, 'intro-business', 'm10001', true, NOW), true);
  assert.equal(A.markBookRead(s, 'intro-business', '../x', true, NOW), false);
  assert.match(s.learning.bookReads['intro-business/m10001'], /\+07:00$/);
  assert.deepEqual(plain(A.bookProgress(s, 'intro-business', TOC)), { read: 1, total: 3, next: 'm10002' });
  A.markBookRead(s, 'intro-business', 'm10001', false, NOW);
  assert.equal(A.bookProgress(s, 'intro-business', TOC).read, 0);
});

test('giáo trình: chuẩn hoá bỏ mục đọc không hợp lệ, giữ mục hợp lệ', () => {
  const s = A.emptyState(NOW);
  s.learning.bookReads = { 'economics/m12345': A.vnIso(NOW), 'xấu': A.vnIso(NOW), 'economics/m99999': 'không phải giờ' };
  const n = A.normalizeState(s);
  assert.deepEqual(Object.keys(plain(n.state.learning.bookReads)), ['economics/m12345']);
});

test('giáo trình: mỗi môn có book thì có mục lục đúng repo/commit, giấy phép mở và đủ mục', () => {
  const P = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/program.json'), 'utf8'));
  const withBook = P.courses.filter((c) => c.book);
  assert.equal(withBook.length, 32, 'môn nào cũng có sách đọc trong app');
  assert.equal(withBook.length, P.courses.length);
  for (const c of withBook) {
    assert.match(c.book.sha, /^[0-9a-f]{40}$/, c.id);
    assert.match(c.book.repo, /^openstax\/osbooks-/, c.id);
    const t = JSON.parse(fs.readFileSync(path.join(ROOT, 'books', c.id + '.json'), 'utf8'));
    assert.equal(t.sha, c.book.sha);
    assert.match(t.license.url, /^https:\/\/creativecommons\.org\//);
    assert.ok(t.modules > 20 && t.chapters.every((ch) => ch.modules.every((m) => /^m\d{4,7}$/.test(m.id))), c.id);
  }
});
