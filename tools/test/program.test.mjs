/* Chương trình 120 tín chỉ (giáo trình mở): dữ liệu khớp nguồn, tính tín chỉ chỉ khi đủ giờ + bài tổng kết, dữ liệu hỏng bị loại. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadCore, plain, ROOT, NOW } from './helpers.mjs';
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

test('chương trình: tín chỉ chỉ tính khi đủ 80% giờ VÀ có bài tổng kết ≥ 300 ký tự', () => {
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
  assert.equal(pr.courses[c.id].done, true);
  assert.equal(pr.creditsEarned, 4);
  assert.equal(pr.byAcademy.science.earned, 4);
  assert.match(s.learning.courseLogs[0].at, /\+07:00$/);
});

test('chương trình: chuẩn hoá giữ nhật ký hợp lệ, loại dòng hỏng', () => {
  const s = A.emptyState(NOW);
  A.logCourseStudy(s, P, 'cs50x', 60, 'tuần 0', NOW);
  s.learning.courseLogs.push({ id: 'x', course: 'Sai Ten', at: 'hôm qua', minutes: 10 });
  s.learning.courseSummaries.cs50x = { text: 'tổng kết', at: A.vnIso(NOW) };
  s.learning.courseSummaries['../hack'] = { text: 'x', at: A.vnIso(NOW) };
  const r = A.normalizeState(plain(s), NOW);
  assert.equal(r.state.learning.courseLogs.length, 1);
  assert.deepEqual(Object.keys(r.state.learning.courseSummaries), ['cs50x']);
  assert.ok(r.problems.length >= 2);
});
