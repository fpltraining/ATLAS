/* Chương trình 120 tín chỉ (giáo trình mở): dữ liệu khớp nguồn, tính tín chỉ chỉ khi đủ giờ + bài tổng kết, dữ liệu hỏng bị loại. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadCore, plain, ROOT, NOW, readBlocks } from './helpers.mjs';
import { buildProgram } from '../build-program.mjs';

const { A } = loadCore();
const html = fs.readFileSync(path.join(ROOT, 'next.html'), 'utf8');
const P = JSON.parse(/<script id="atlas-program" type="application\/json">\n([\s\S]*?)\n<\/script>/.exec(html)[1]);

test('chương trình: 120 tín chỉ = 5.400 giờ, đủ 7 học viện, mỗi môn có tên Việt + Anh và link https', () => {
  const { errors } = buildProgram();
  assert.deepEqual(errors, []);
  assert.equal(P.courses.reduce((s, c) => s + c.credits, 0), 120);
  assert.equal(P.courses.reduce((s, c) => s + c.hours, 0), 5400);
  assert.equal(new Set(P.courses.map((c) => c.academy)).size, 7);
  for (const c of P.courses) assert.ok(c.vi && c.en && /^https:\/\//.test(c.url), c.id);
});

test('chương trình: tín chỉ chỉ tính khi đủ 80% giờ, có bài tổng kết ≥ 300 ký tự VÀ thi đạt ≥ 70%', () => {
  const s = A.emptyState(NOW), c = P.courses.find((x) => x.id === 'statistics'); // 4 tín chỉ = 180 giờ
  assert.equal(A.logCourseStudy(s, P, 'khong-co', 30, '', NOW).ok, false);
  assert.equal(A.logCourseStudy(s, P, c.id, 2, '', NOW).ok, false, 'dưới 5 phút không ghi');
  for (let i = 0; i < 24; i++) assert.ok(A.logCourseStudy(s, P, c.id, 360, 'chương ' + i, NOW + i).ok); // 144 giờ = 80%
  let pr = A.programProgress(s, P);
  assert.equal(pr.courses[c.id].ratio, 0.8);
  assert.equal(pr.courses[c.id].done, false, 'chưa có bài tổng kết');
  assert.equal(A.saveCourseSummary(s, P, c.id, 'ngắn', NOW).counted, false);
  assert.equal(A.saveCourseSummary(s, P, c.id, 'x'.repeat(320), NOW).counted, true);
  pr = A.programProgress(s, P);
  assert.equal(pr.courses[c.id].done, false, 'chưa thi');
  const QS = [1, 2, 3, 4].map((i) => ({ q: 'Câu ' + i, rubric: ['a', 'b', 'c', 'd'] }));
  assert.ok(A.startExam(s, P, c.id, QS, NOW).ok);
  A.saveExamAnswer(s, c.id, 0, 'trả lời');
  assert.equal(A.recordExam(s, P, c.id, { pct: 69, results: [], overall: '' }, NOW + 1).passed, false);
  assert.equal(A.programProgress(s, P).courses[c.id].done, false, '69% chưa qua');
  assert.equal(s.learning.examDrafts[c.id], undefined, 'nộp xong thì xoá đề nháp');
  A.startExam(s, P, c.id, QS, NOW + 2);
  assert.equal(A.recordExam(s, P, c.id, { pct: 82, results: [{ scores: [2, 2, 1, 2], feedback: 'ok' }], overall: 'tốt' }, NOW + 3).passed, true);
  A.startExam(s, P, c.id, QS, NOW + 4);
  A.recordExam(s, P, c.id, { pct: 40, results: [], overall: '' }, NOW + 5);
  assert.equal(s.learning.courseExams[c.id].best, 82, 'giữ điểm cao nhất');
  assert.equal(s.learning.courseExams[c.id].attempts, 3);
  assert.ok(s.learning.courseExams[c.id].passedAt);
  pr = A.programProgress(s, P);
  assert.equal(pr.courses[c.id].done, true);
  assert.equal(pr.creditsEarned, 4);
  assert.equal(pr.byAcademy.science.earned, 4);
  assert.match(s.learning.courseLogs[0].at, /\+07:00$/);
});

test('chương trình: chuẩn hoá giữ nhật ký hợp lệ, loại dòng hỏng', () => {
  const s = A.emptyState(NOW);
  A.logCourseStudy(s, P, 'python-programming', 60, 'tuần 0', NOW);
  s.learning.courseLogs.push({ id: 'x', course: 'Sai Ten', at: 'hôm qua', minutes: 10 });
  s.learning.courseSummaries['python-programming'] = { text: 'tổng kết', at: A.vnIso(NOW) };
  s.learning.courseSummaries['../hack'] = { text: 'x', at: A.vnIso(NOW) };
  const r = A.normalizeState(plain(s), NOW);
  assert.equal(r.state.learning.courseLogs.length, 1);
  assert.deepEqual(Object.keys(r.state.learning.courseSummaries), ['python-programming']);
  assert.ok(r.problems.length >= 2);
});

test('chương trình: chuẩn hoá giữ kết quả thi và đề đang làm hợp lệ, loại dữ liệu hỏng', () => {
  const s = A.emptyState(NOW), QS = [1, 2, 3, 4].map((i) => ({ q: 'Câu ' + i, rubric: ['a', 'b', 'c', 'd'] }));
  A.startExam(s, P, 'python-programming', QS, NOW);
  A.recordExam(s, P, 'python-programming', { pct: 75, results: [], overall: '' }, NOW);
  A.startExam(s, P, 'python-programming', QS, NOW + 1);
  s.learning.examDrafts.statistics = { at: A.vnIso(NOW), questions: QS.slice(0, 2), answers: [] };
  s.learning.courseExams['Sai'] = { last: { at: A.vnIso(NOW), pct: 100 } };
  const r = A.normalizeState(plain(s), NOW);
  assert.equal(r.state.learning.courseExams['python-programming'].best, 75);
  assert.deepEqual(Object.keys(r.state.learning.examDrafts), ['python-programming']);
  assert.equal(r.state.learning.courseExams.Sai, undefined);
});

test('chương trình: mỗi môn có bài cầu nối, gợi ý bài cầu nối chưa học', () => {
  const b = readBlocks();
  const ix = A.indexLessons(JSON.parse(b.content), JSON.parse(b.lessons));
  for (const c of P.courses) {
    assert.ok(c.bridges.length >= 1, c.id);
    for (const b of c.bridges) assert.ok(ix.lessons[b], `${c.id}: ${b}`);
  }
  const s = A.emptyState(NOW), c = P.courses.find((x) => x.id === 'statistics');
  assert.equal(A.nextBridge(s, ix, c).id, 'sci-f1-01');
  s.learning.completions.push({ lessonId: 'sci-f1-01', completedAt: '2026-12-30T10:00:00+07:00' });
  assert.deepEqual(plain(A.courseBridges(s, ix, c).map((x) => x.done)), [true, false, false]);
  assert.equal(A.nextBridge(s, ix, c, 'sci-f1-02').id, 'sci-b1-01', 'bỏ qua bài đang là việc hôm nay');
});
