/* Engine: lộ trình, câu hỏi, sổ lỗi, ôn ngắt quãng, năng lực theo bằng chứng, nhiệm vụ ngày.
   Dùng một bộ bài học mẫu nhỏ để test độc lập với nội dung thật. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadCore, plain, NOW } from './helpers.mjs';

const { A, content } = loadCore();
const DAY = 86400000;

function lesson(id, academy, level, branch, outcomes, extra = {}) {
  return {
    id, version: 1, academy, level, module: extra.module, branch, title: 'Bài ' + id, summary: 'Tóm tắt ' + id, minutes: 10, outcomes,
    why: 'Vì sao', objectives: ['Mục tiêu'], prereq: ['Không'], explain: [{ title: 'Trực giác', body: ['Đoạn 1'] }], simple: 'Đơn giản',
    example: { steps: ['B1', 'B2'] }, diagram: { type: 'flow', items: ['a', 'b'] }, mistakes: ['Sai'], practice: [{ id: 'p1', prompt: 'Làm', answer: 'Gợi ý' }],
    quiz: [
      { id: 'q1', kind: 'recall', outcome: outcomes[0], q: 'Câu 1?', options: ['A', 'B', 'C'], correct: 1, explain: 'Vì B' },
      { id: 'q2', kind: 'apply', outcome: outcomes[0], q: 'Câu 2?', options: ['A', 'B', 'C'], correct: 0, explain: 'Vì A' },
    ],
    explainCheck: { prompt: 'Giải thích', rubric: ['Ý 1', 'Ý 2', 'Ý 3'] }, apply: { prompt: 'Áp dụng', rubric: ['Ý 1', 'Ý 2'] },
    sources: [{ title: 'Nguồn', accessed: '2026-11-25', type: 'secondary' }], recap: ['Tóm tắt'],
    cards: [{ q: 'Thẻ ' + id + ' 1?', a: 'Đáp' }, { q: 'Thẻ ' + id + ' 2?', a: 'Đáp' }], ...extra,
  };
}
const DOC = {
  schema: 'atlas-lessons', version: 1, updated: '2026-12-29',
  modules: [
    { id: 'fin-f1', academy: 'finance', level: 'foundation', no: 1, title: 'Tiền của bạn', summary: 'x', lessons: ['l1', 'money-3'] },
    { id: 'biz-f1', academy: 'business', level: 'foundation', no: 1, title: 'Giá trị', summary: 'x', lessons: ['money-1'] },
  ],
  lessons: [
    lesson('l1', 'finance', 'foundation', 'fin-personal', ['fin.f1'], { module: 'fin-f1' }),
    lesson('money-3', 'finance', 'foundation', 'fin-personal', ['fin.f3'], { module: 'fin-f1' }),
    lesson('money-1', 'business', 'foundation', 'biz-models', ['biz.f1'], { module: 'biz-f1' }),
  ],
};
const ix = A.indexLessons(content, DOC);
const fresh = () => { const s = A.emptyState(NOW); s.profile.priorities = ['finance']; return s; };

test('chỉ mục: thứ tự lộ trình theo học viện, bài ↔ chuẩn đầu ra', () => {
  assert.deepEqual(plain(ix.academyOrder.finance), ['l1', 'money-3']);
  assert.deepEqual(plain(ix.outcomeLessons['fin.f3']), ['money-3']);
  assert.equal(ix.lessonAcademy['money-1'], 'business');
  assert.deepEqual(plain(A.neighbors(ix, 'l1')), { prev: null, next: 'money-3' });
});

test('checkLessons: bài mẫu hợp lệ không có lỗi nào ngoài việc thiếu bài cũ', () => {
  const rest = plain(A.checkLessons(content, DOC)).filter((p) => !/^Thiếu bài cũ /.test(p));
  assert.deepEqual(rest, []);
});

test('checkLessons báo thiếu bài cũ, sai chuẩn đầu ra, thiếu mục của khung 13 mục', () => {
  const problems = plain(A.checkLessons(content, DOC)).join('\n');
  assert.match(problems, /Thiếu bài cũ money-2/);
  const bad = JSON.parse(JSON.stringify(DOC));
  bad.lessons[0].outcomes = ['biz.f1'];
  delete bad.lessons[1].mistakes;
  bad.lessons[2].quiz[0].correct = 7;
  const p2 = plain(A.checkLessons(content, bad)).join('\n');
  assert.match(p2, /chuẩn đầu ra lạ biz\.f1/);
  assert.match(p2, /money-3: thiếu mục mistakes/);
  assert.match(p2, /q1: câu hỏi chưa đủ/);
});

test('bài tiếp theo theo học viện ưu tiên; đang đọc dở thì học tiếp bài đó', () => {
  const s = fresh();
  assert.equal(A.nextLesson(s, ix), 'l1');
  A.markRead(s, 'money-1', NOW);
  assert.equal(A.continueLesson(s, ix), 'money-1');
  assert.equal(A.lessonStatus(s, 'money-1', NOW), 'reading');
  assert.equal(A.lessonStatus(s, 'l1', NOW), 'new');
});

test('trả lời sai vào Sổ lỗi, ôn đúng thì lỗi được sửa; bằng chứng ghi đúng loại', () => {
  const s = fresh();
  const q1 = DOC.lessons[0].quiz[0];
  const r = A.answerQuestion(s, ix, 'l1', q1, 0, NOW, 'lesson');
  assert.equal(r.correct, false);
  assert.equal(s.learning.mistakes.length, 1);
  assert.equal(s.learning.mistakes[0].given, 'A');
  assert.equal(s.learning.mistakes[0].correctText, 'B');
  assert.equal(s.learning.mistakes[0].retestDue, A.vnIso(NOW + DAY));
  A.answerQuestion(s, ix, 'l1', q1, 0, NOW + 1000, 'lesson');
  assert.equal(s.learning.mistakes.length, 1, 'sai lại cùng câu không tạo lỗi mới');
  assert.equal(A.dueRetests(s, NOW + DAY).length, 0, 'sai lần hai dời hạn làm lại');
  assert.equal(A.dueRetests(s, NOW + 2 * DAY).length, 1);
  A.answerQuestion(s, ix, 'l1', q1, 1, NOW + 2 * DAY, 'retest');
  assert.equal(s.learning.mistakes[0].status, 'fixed');
  assert.deepEqual(plain(s.learning.evidence.map((e) => [e.kind, e.score, e.grader])), [['recall', 0, 'auto'], ['recall', 0, 'auto'], ['recall', 1, 'auto']]);
  A.answerQuestion(s, ix, 'l1', DOC.lessons[0].quiz[1], 0, NOW, 'lesson');
  assert.equal(s.learning.evidence.at(-1).kind, 'apply');
});

test('bài đánh giá đầu vào không tạo lỗi và không tính năng lực', () => {
  const s = fresh();
  A.answerQuestion(s, ix, 'l1', DOC.lessons[0].quiz[0], 2, NOW, 'assessment');
  assert.equal(s.learning.mistakes.length, 0);
  assert.equal(s.learning.evidence.length, 0);
  assert.equal(s.learning.attempts.length, 1);
});

test('hoàn thành bài cần trả lời hết câu hỏi; tạo lịch ôn và thẻ ôn không trùng', () => {
  const s = fresh();
  assert.equal(A.canComplete(s, ix, 'l1'), false);
  for (const q of DOC.lessons[0].quiz) A.answerQuestion(s, ix, 'l1', q, q.correct, NOW, 'lesson');
  assert.equal(A.canComplete(s, ix, 'l1'), true);
  const r = A.completeLesson(s, ix, 'l1', NOW, 'Ghi chú');
  assert.equal(r.added, 2);
  assert.equal(s.learning.reviews[0].due, A.vnIso(NOW + DAY));
  assert.equal(A.completeLesson(s, ix, 'l1', NOW).already, true);
  assert.equal(A.addLessonCards(s, DOC.lessons[0], NOW), 0, 'thêm lại không tạo thẻ trùng');
  assert.equal(A.lessonStatus(s, 'l1', NOW), 'done');
  assert.equal(A.lessonStatus(s, 'l1', NOW + DAY), 'due');
  assert.equal(A.academyProgress(s, ix, 'finance').done, 1);
});

test('ôn bài: đúng giãn 1→3→7…, sai quay về 1 ngày; câu ôn xoay vòng', () => {
  const s = fresh();
  for (const q of DOC.lessons[0].quiz) A.answerQuestion(s, ix, 'l1', q, q.correct, NOW, 'lesson');
  A.completeLesson(s, ix, 'l1', NOW);
  const rv = A.reviewOf(s, 'l1');
  assert.equal(A.reviewQuestion(ix, rv).id, 'q1');
  A.reviewLesson(s, 'l1', true, NOW + DAY);
  assert.equal(rv.step, 1);
  assert.equal(rv.due, A.vnIso(NOW + 4 * DAY));
  assert.equal(A.reviewQuestion(ix, rv).id, 'q2');
  A.reviewLesson(s, 'l1', false, NOW + 4 * DAY);
  assert.deepEqual([rv.step, rv.due], [0, A.vnIso(NOW + 5 * DAY)]);
});

test('thẻ ghi nhớ kiểu SM-2: Quên/Khó/Nhớ/Dễ, tối đa 180 ngày', () => {
  let c = { interval: 0, ease: 2.5, reps: 0, lapses: 0 };
  c = { ...c, ...plain(A.srsNext(c, 'good', NOW)) };
  assert.equal(c.interval, 1);
  c = { ...c, ...plain(A.srsNext(c, 'good', NOW)) };
  assert.equal(c.interval, 3);
  c = { ...c, ...plain(A.srsNext(c, 'good', NOW)) };
  assert.equal(c.interval, 8);
  const easy = plain(A.srsNext(c, 'easy', NOW));
  assert.ok(easy.interval > 8 && easy.ease === 2.65);
  const again = plain(A.srsNext(c, 'again', NOW));
  assert.deepEqual([again.interval, again.reps, again.lapses, again.ease], [1, 0, 1, 2.3]);
  assert.equal(plain(A.srsNext({ interval: 170, ease: 3 }, 'easy', NOW)).interval, 180);
});

test('năng lực: mở bài chỉ là tiếp xúc; làm chủ cần nhớ + giải thích + áp dụng và bằng chứng cách nhau ≥ 7 ngày', () => {
  const s = fresh();
  A.markRead(s, 'l1', NOW);
  assert.deepEqual(plain(A.outcomeLevels(s, ix, 'fin.f1')), [true, false, false, false, false, false]);
  const [q1, q2] = DOC.lessons[0].quiz;
  A.answerQuestion(s, ix, 'l1', q1, q1.correct, NOW, 'lesson');
  A.answerQuestion(s, ix, 'l1', q2, q2.correct, NOW, 'lesson');
  A.saveWritten(s, ix, 'l1', 'explain', 'Tôi giải thích bằng lời của mình khá dài để được tính bằng chứng.', [true, true, true], NOW);
  assert.deepEqual(plain(A.outcomeLevels(s, ix, 'fin.f1')), [true, true, true, true, false, false]);
  A.answerQuestion(s, ix, 'l1', q1, q1.correct, NOW + 8 * DAY, 'review');
  assert.equal(plain(A.outcomeLevels(s, ix, 'fin.f1'))[5], true);
  A.answerQuestion(s, ix, 'l1', q1, 0, NOW + 9 * DAY, 'review');
  assert.deepEqual(plain(A.outcomeLevels(s, ix, 'fin.f1')).slice(1, 6), [false, true, true, false, false], 'trả lời sai gần nhất làm mất bậc nhớ');
  const m = plain(A.academyMastery(s, ix, content, 'finance'));
  assert.equal(m.outcomes, 15);
  assert.equal(m.withLessons, 2);
  assert.equal(m.counts[0], 1);
});

test('tự giải thích quá ngắn không tính bằng chứng; tự chấm ghi rõ là tự chấm', () => {
  const s = fresh();
  assert.equal(A.saveWritten(s, ix, 'l1', 'explain', 'Ngắn quá', [true, true, true], NOW).counted, false);
  assert.equal(s.learning.evidence.length, 0);
  const r = A.saveWritten(s, ix, 'l1', 'apply', 'Tôi đã thử tính ngân sách tháng này và tách chi phí thiết yếu.', [true, false], NOW);
  assert.deepEqual([r.counted, r.score], [true, 0.5]);
  assert.deepEqual(plain([s.learning.evidence[0].kind, s.learning.evidence[0].grader]), ['apply', 'self']);
});

test('nhiệm vụ ngày: chốt bài của hôm nay, đánh dấu xong theo việc thật đã làm', () => {
  const s = fresh();
  assert.equal(A.ensureDaily(s, ix, NOW), true);
  assert.equal(A.ensureDaily(s, ix, NOW), false);
  let m = A.dailyMission(s, ix, NOW);
  assert.equal(m.lessonId, 'l1');
  assert.deepEqual(plain(m.items.map((i) => i.key)), ['review', 'learn', 'practice', 'explain', 'apply', 'reflect']);
  assert.deepEqual(plain(m.items.map((i) => i.done)), [true, false, false, false, false, false]);
  A.markRead(s, 'l1', NOW);
  A.answerQuestion(s, ix, 'l1', DOC.lessons[0].quiz[0], 1, NOW, 'lesson');
  A.saveWritten(s, ix, 'l1', 'explain', 'Ngân sách là kế hoạch chia tiền cho từng khoản trước khi tiêu, để không thiếu.', [true, true, true], NOW);
  s.daily[A.vnDay(NOW)].reflection = 'Mai ôn lại phần quỹ dự phòng.';
  m = A.dailyMission(s, ix, NOW);
  assert.deepEqual(plain(m.items.map((i) => i.done)), [true, true, true, true, false, true]);
  s.profile.minutesPerDay = 15;
  assert.equal(A.dailyMission(s, ix, NOW).items.some((i) => i.key === 'apply'), false, 'ít thời gian thì bỏ bước áp dụng');
});

test('thời gian học theo ngày giờ VN', () => {
  const s = fresh();
  A.addMinutes(s, NOW, 1);
  A.addMinutes(s, NOW, 2);
  const days = plain(A.studyDays(s, NOW, 3));
  assert.deepEqual(days.map((d) => d.minutes), [0, 0, 3]);
  assert.equal(days[2].day, '2026-11-25');
});

test('fold bỏ dấu tiếng Việt để tìm kiếm', () => {
  assert.equal(A.fold('  Tư  duy Phản biện Đúng '), 'tu duy phan bien dung');
});

test('chuẩn đầu ra từ cấp Trung cấp trở lên: Làm chủ cần bằng chứng từ dự án', () => {
  const doc = JSON.parse(JSON.stringify(DOC));
  doc.modules.push({ id: 'lead-f3', academy: 'leadership', level: 'foundation', no: 3, title: 'Quyết định', summary: 'x', lessons: ['decisions-2'] });
  doc.lessons.push(lesson('decisions-2', 'leadership', 'foundation', 'lead-decisions', ['lead.i3'], { module: 'lead-f3' }));
  const ix2 = A.indexLessons(content, doc);
  const s = fresh();
  const [q1, q2] = doc.lessons.at(-1).quiz;
  A.answerQuestion(s, ix2, 'decisions-2', q1, q1.correct, NOW, 'lesson');
  A.answerQuestion(s, ix2, 'decisions-2', q2, q2.correct, NOW, 'lesson');
  A.saveWritten(s, ix2, 'decisions-2', 'explain', 'Tôi viết ba kịch bản tốt, cơ sở, xấu cho quyết định đổi việc và tín hiệu cần theo dõi.', [true, true, true], NOW);
  A.answerQuestion(s, ix2, 'decisions-2', q1, q1.correct, NOW + 8 * DAY, 'review');
  assert.deepEqual(plain(A.outcomeLevels(s, ix2, 'lead.i3')), [true, true, true, true, false, false]);
  A.addEvidence(s, { kind: 'build', outcomeId: 'lead.i3', academy: 'leadership', level: 'intermediate', score: 1, grader: 'self', ref: 'proj-1' }, NOW + 9 * DAY);
  assert.equal(plain(A.outcomeLevels(s, ix2, 'lead.i3'))[5], true);
});

test('sổ lỗi: ghi nguyên nhân hợp lệ, bỏ nguyên nhân lạ, cắt ghi chú quá dài', () => {
  const s = fresh();
  A.answerQuestion(s, ix, 'l1', DOC.lessons[0].quiz[0], 0, NOW, 'lesson');
  const id = s.learning.mistakes[0].id;
  A.updateMistake(s, id, { cause: 'calc', note: 'x'.repeat(2000), fix: 'Đọc lại công thức' });
  assert.equal(s.learning.mistakes[0].cause, 'calc');
  assert.equal(s.learning.mistakes[0].note.length, 1000);
  A.updateMistake(s, id, { cause: 'lạ' });
  assert.equal(s.learning.mistakes[0].cause, '');
  assert.equal(A.updateMistake(s, 'khong-co', { cause: 'calc' }), null);
});

test('đánh giá đầu vào: chấm theo học viện, đề xuất cấp, không tạo lỗi hay bằng chứng', () => {
  const s = fresh();
  const items = A.buildAssessment(content, ix, 2);
  assert.deepEqual(plain(items.map((x) => [x.academy, x.lessonId, x.q.kind])), [['business', 'money-1', 'recall'], ['finance', 'l1', 'recall'], ['finance', 'money-3', 'recall']]);
  const ea = A.finishAssessment(s, ix, items, [1, 1, null], NOW);
  assert.deepEqual(plain(ea.results), { business: { correct: 1, total: 1 }, finance: { correct: 1, total: 2 } });
  assert.deepEqual(plain(ea.suggestions), { business: 'beginner', finance: 'foundation' });
  assert.equal(ea.score, 2);
  assert.match(ea.completedAt, /\+07:00$/);
  assert.equal(s.learning.mistakes.length, 0);
  assert.equal(s.learning.evidence.length, 0);
  assert.deepEqual(plain(A.weakestAcademies(ea, 3)), ['finance', 'business']);
  const n = A.normalizeState(JSON.parse(JSON.stringify(s)), NOW).state;
  assert.deepEqual(plain(n.learning.entryAssessment), plain(ea));
});

test('Project Lab: tạo, sửa, mốc; hoàn thành cần đủ điều kiện và ghi bằng chứng "Tạo ra" tự chấm', () => {
  const s = fresh();
  assert.equal(A.newProject(s, { title: '  ' }, NOW).ok, false);
  const p = A.newProject(s, { title: 'Ngân sách gia đình', academies: ['finance', 'finance', 'lạ'] }, NOW).project;
  assert.deepEqual(plain(p.academies), ['finance']);
  assert.equal(p.milestones.length, 4);
  assert.match(p.createdAt, /\+07:00$/);
  let r = A.finishProject(s, ix, p.id, [true, true, true, true, true], 4, NOW);
  assert.equal(r.ok, false);
  A.updateProject(s, p.id, { deliverables: 'Bảng tính ngân sách 3 tháng, link trong Drive, vợ đã dùng thử', reflection: 'Chi ăn uống vượt dự tính 20%, tháng sau đặt trần tuần.', outcomes: ['fin.f1', 'fin.f1'], status: 'done' }, NOW);
  assert.equal(s.projects[0].status, 'active');
  assert.deepEqual(plain(s.projects[0].outcomes), ['fin.f1']);
  A.setMilestone(s, p.id, 'm0', true, NOW);
  assert.deepEqual(plain(A.projectProgress(s.projects[0])), { done: 1, total: 4 });
  const m = A.addMilestone(s, p.id, 'Đo lại sau 1 tháng', NOW);
  assert.equal(m.id, 'm4');
  assert.equal(A.removeMilestone(s, p.id, 'm4', NOW), true);
  r = A.finishProject(s, ix, p.id, [true, true, true, true, false], 4, NOW);
  assert.equal(r.ok, true);
  assert.equal(r.evidence, 1);
  const ev = s.learning.evidence.at(-1);
  assert.deepEqual([ev.kind, ev.grader, ev.outcomeId, ev.score], ['build', 'self', 'fin.f1', 0.8]);
  assert.equal(A.outcomeLevels(s, ix, 'fin.f1')[4], true);
  assert.equal(A.finishProject(s, ix, p.id, [true], 4, NOW).ok, false);
  const n = A.normalizeState(JSON.parse(JSON.stringify(s)), NOW).state;
  assert.deepEqual(plain(n.projects), plain(s.projects));
});

test('Knowledge Vault: lưu, liên kết, liên kết ngược, tìm không dấu, đồ thị, xoá gỡ liên kết', () => {
  const s = fresh();
  assert.equal(A.saveNote(s, ix, { title: '' }, NOW).ok, false);
  const a = A.saveNote(s, ix, { title: 'Lãi kép', body: 'Lãi nhập vào gốc', kind: 'concept', tags: '#Tài chính, lai-kep, Tài chính', lessonId: 'l1', academy: 'finance' }, NOW).note;
  const b = A.saveNote(s, ix, { title: 'Quy tắc 72', kind: 'formula', links: [a.id, 'khong-co', 'x'], reviewDate: '2026-11-20' }, NOW).note;
  assert.deepEqual(plain(a.tags), ['tài-chính', 'lai-kep']);
  assert.deepEqual(plain(b.links), [a.id]);
  assert.deepEqual(plain(A.backlinks(s, a.id).map((n) => n.id)), [b.id]);
  assert.deepEqual(plain(A.searchNotes(s, 'lai kep').map((n) => n.id)), [a.id]);
  assert.deepEqual(plain(A.searchNotes(s, '', { kind: 'formula' }).map((n) => n.id)), [b.id]);
  assert.deepEqual(plain(A.dueNotes(s, NOW).map((n) => n.id)), [b.id]);
  const g = A.noteGraph(s, ix, content);
  assert.equal(g.nodes.length, 4);
  assert.equal(g.edges.length, 3);
  A.saveNote(s, ix, { id: b.id, title: 'Quy tắc 72', links: [b.id] }, NOW);
  assert.deepEqual(plain(b.links), []);
  A.saveNote(s, ix, { id: b.id, title: 'Quy tắc 72', links: [a.id] }, NOW);
  assert.equal(A.deleteNote(s, a.id), true);
  assert.deepEqual(plain(s.vault.notes[0].links), []);
  const n = A.normalizeState(JSON.parse(JSON.stringify(s)), NOW).state;
  assert.deepEqual(plain(n.vault.notes), plain(s.vault.notes));
});

test('lộ trình: học hết cấp Nền tảng các học viện rồi mới lên cấp cao; trong cùng cấp ưu tiên trước', () => {
  const doc = {
    schema: 'atlas-lessons', version: 1, updated: '2026-12-30',
    modules: [
      { id: 'fa', academy: 'finance', level: 'foundation', no: 1, title: 'A', summary: 'x', lessons: ['fa1'] },
      { id: 'fb', academy: 'finance', level: 'beginner', no: 1, title: 'B', summary: 'x', lessons: ['fb1'] },
      { id: 'ba', academy: 'business', level: 'foundation', no: 1, title: 'C', summary: 'x', lessons: ['ba1', 'ba2'] },
    ],
    lessons: [
      lesson('fa1', 'finance', 'foundation', 'fin-personal', ['fin.f1'], { module: 'fa' }),
      lesson('fb1', 'finance', 'beginner', 'fin-personal', ['fin.f1'], { module: 'fb' }),
      lesson('ba1', 'business', 'foundation', 'biz-models', ['biz.f1'], { module: 'ba' }),
      lesson('ba2', 'business', 'foundation', 'biz-models', ['biz.f1'], { module: 'ba' }),
    ],
  };
  const ix2 = A.indexLessons(content, doc);
  const s = fresh();
  assert.equal(A.nextLesson(s, ix2), 'fa1', 'học viện ưu tiên trước trong cùng cấp');
  A.completeLesson(s, ix2, 'fa1', NOW);
  assert.equal(A.nextLesson(s, ix2), 'ba1', 'Nền tảng của học viện khác trước Cơ bản của học viện ưu tiên');
  assert.equal(A.nextLesson(s, ix2, null, 'ba1'), 'ba2', 'gợi ý học thêm bỏ qua bài hôm nay');
  assert.equal(A.nextLesson(s, ix2, 'finance'), 'fb1', 'trong một học viện thì theo thứ tự');
});

test('môn đại học nên học: đang học dở trước, rồi năm thấp, học viện ưu tiên', () => {
  const P = { courses: [
    { id: 'c3', academy: 'finance', year: 2, credits: 3, hours: 135 },
    { id: 'c1', academy: 'business', year: 1, credits: 3, hours: 135 },
    { id: 'c2', academy: 'finance', year: 1, credits: 3, hours: 135 },
  ] };
  const s = fresh();
  assert.equal(A.suggestCourse(s, P).id, 'c2');
  A.logCourseStudy(s, P, 'c3', 30, '', NOW);
  assert.equal(A.suggestCourse(s, P).id, 'c3');
  const T = A.todayPlan(s, ix, P, NOW);
  assert.deepEqual(plain([T.lessonsDone, T.lessonsTotal, T.course.id, T.lesson.id]), [0, 3, 'c3', 'l1']);
  assert.equal(T.extraLesson.id, 'money-3');
});
