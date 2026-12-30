/* Bài giảng video giọng Việt: dữ liệu đúng cấu trúc, mốc giây tăng dần, lời đủ ngắn để đọc kịp, logic khớp lời với hình. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadCore, plain, ROOT } from './helpers.mjs';

const { A } = loadCore();
const read = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, 'videos', f), 'utf8'));
const ix = read('index.json');

test('video: mỗi môn có nguồn https; bài có giọng Việt phải có tệp lời khớp và giấy phép cho dịch', () => {
  for (const c of ix.courses) {
    assert.match(c.url, /^https:\/\/(ocw\.mit\.edu|cs50\.harvard\.edu)\//);
    for (const l of c.lectures) {
      const d = read(`${c.id}/${l.id}.json`);
      assert.match(c.license, /^CC BY/, c.id);
      assert.equal(d.yt, l.yt);
      assert.equal(d.end, l.end);
      d.seg.forEach((s, i) => {
        const next = d.seg[i + 1] ? d.seg[i + 1][0] : d.end;
        assert.ok(next > s[0], `${l.id} dòng ${i}: mốc giây phải tăng`);
        assert.ok(s[1].length / 15 / 1.25 <= (next - s[0]) * 1.6, `${l.id} dòng ${i} (${s[0]}s): lời quá dài so với chỗ trống`);
      });
    }
  }
});

test('video: khớp lời với hình (đọc, giữ video chờ giọng, nhảy chỗ khác)', () => {
  const seg = [[10, 'a'], [15, 'b'], [20, 'c']], f = (...a) => plain(A.videoStep(seg, ...a));
  assert.equal(A.videoSegAt(seg, 5), -1);
  assert.equal(A.videoSegAt(seg, 15), 1);
  assert.deepEqual(f(10.1, -1, false), { hold: false, speak: 0, clear: false });
  assert.deepEqual(f(12, 0, true), { hold: false, speak: -1, clear: false });
  assert.deepEqual(f(15.1, 0, true), { hold: true, speak: -1, clear: false }, 'chưa đọc xong thì chờ');
  assert.equal(f(15.1, 0, false).speak, 1);
  assert.equal(f(20.5, 0, true).speak, 2, 'nhảy tới');
  assert.equal(f(3, 2, true).clear, true);
});

test('video: tốc độ đọc 1 đến 1,25; ưu tiên giọng Việt chất lượng cao', () => {
  assert.equal(A.viSpeechRate(30, 10), 1);
  assert.equal(A.viSpeechRate(300, 5), 1.25);
  const v = [{ name: 'Samantha', lang: 'en-US' }, { name: 'Linh', lang: 'vi-VN', voiceURI: 'x.compact.Linh' }, { name: 'Linh (Enhanced)', lang: 'vi-VN', voiceURI: 'x.enhanced.Linh' }];
  assert.deepEqual(plain(A.rankViVoices(v).map((x) => x.name)), ['Linh (Enhanced)', 'Linh']);
});

/* Chạy thật khối atlas-ui-video với DOM, trình phát và giọng đọc giả (thời gian nhanh gấp 20 lần) */
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
function mount() {
  const html = fs.readFileSync(path.join(ROOT, 'next.html'), 'utf8');
  const code = /<script id="atlas-ui-video">([\s\S]*?)<\/script>/.exec(html)[1];
  const log = [], btns = {}, routes = {}, timers = [], X = 20;
  const node = (tag, at, kids) => {
    const n = { tag, at: at || {}, kids: [], textContent: (at && at.text) || '', offsetTop: 0, setAttribute(k, v) { n.at[k] = v; }, removeAttribute(k) { delete n.at[k]; }, appendChild(c) { n.kids.push(c); return c; } };
    [].concat(kids || []).flat().forEach((k) => k && n.kids.push(k));
    return n;
  };
  let cur = null, pl = null;
  const synth = { getVoices: () => [{ name: 'Linh', lang: 'vi-VN', voiceURI: 'vi' }], addEventListener() {},
    cancel() { if (cur) { clearTimeout(cur.t); const u = cur.u; cur = null; setTimeout(() => u.onend && u.onend(), 0); } },
    speak(u) { if (!u.text.trim()) return; log.push(['say', u.text, u.lang]); cur = { u, t: setTimeout(() => { cur = null; u.onend(); }, u.text.length * 66 / u.rate / X) }; } };
  const UI = { h: node, arr: (x) => x || [], replace: (b, k) => { b.kids = k; }, note: (k, t) => node('note', { text: t }), card: (k) => node('card', {}, k), section: (t, k) => node('section', { text: t }, k),
    crumbs: () => node('nav'), pageHead: (t) => node('h1', { text: t }), btn: (t, o) => { btns[t] = o.onClick; return node('button', { text: t }); }, toast: (t) => log.push(['toast', t]), route: (p, f) => { routes[p] = f; } };
  const root = { UI, ATLAS: A, speechSynthesis: synth, SpeechSynthesisUtterance: function (t) { this.text = t; }, localStorage: { getItem: () => null, setItem() {} },
    location: { hash: '#/video/mit-6-100l/01', origin: 'http://x' }, addEventListener(e, f) { if (e === 'hashchange') root.leave = f; }, document: { getElementById: () => null, head: node('head'), body: { contains: () => true } },
    setTimeout: (f, ms) => setTimeout(f, ms / X), clearTimeout, clearInterval, setInterval: (f, ms) => { const t = setInterval(f, ms / X); timers.push(t); return t; },
    YT: { Player: function (el, o) {
      let t = 0, st = -1, m = false, last = Date.now(); pl = this;
      timers.push(setInterval(() => { const n = Date.now(); if (st === 1) t += (n - last) / 1000 * X; last = n; }, 2));
      Object.assign(this, { getCurrentTime: () => t, getPlayerState: () => st, isMuted: () => m, mute() { m = true; }, unMute() { m = false; }, playVideo() { st = 1; log.push(['play', t]); }, pauseVideo() { st = 2; log.push(['pause', t]); }, seekTo(x) { t = x; }, destroy() { log.push(['destroy']); } });
      setTimeout(() => o.events.onReady(), 1);
    } } };
  function XHR() { this.open = (m, u) => { this.u = u; }; this.send = () => { this.status = 200; this.responseText = fs.readFileSync(path.join(ROOT, this.u), 'utf8'); setTimeout(() => this.onload(), 0); }; }
  new Function('window', 'XMLHttpRequest', code)(root, XHR);
  const page = routes['video/:id/:lec']({ id: 'mit-6-100l', lec: '01' });
  return { log, btns, root, page, get pl() { return pl; }, stop() { timers.forEach(clearInterval); synth.cancel(); } };
}

test('video: bấm giọng Việt thì tắt tiếng gốc, đọc đúng thứ tự, không câu nào bị cắt; dừng, nhảy, hết phần, tiếng gốc đều đúng', async (t) => {
  const seg = read('mit-6-100l/01.json').seg, r = mount();
  t.after(() => r.stop());
  const says = () => r.log.filter((x) => x[0] === 'say').map((x) => x[1]);
  await wait(60);
  r.btns['Xem bằng giọng Việt']();
  assert.equal(r.pl.isMuted(), true);
  await wait(2500);
  assert.ok(says().length >= 5, 'phải đọc được nhiều câu');
  assert.deepEqual(says(), seg.slice(0, says().length).map((s) => s[1]));
  assert.equal(r.log.find((x) => x[0] === 'say')[2], 'vi-VN');
  const n0 = says().length;
  while (says().length === n0) await wait(2);
  await wait(15); r.pl.pauseVideo(); await wait(60); r.log.length = 0; await wait(200);
  assert.deepEqual(says(), [], 'dừng video thì giọng cũng im');
  r.pl.playVideo(); await wait(60);
  assert.equal(says().length, 1, 'phát lại thì đọc lại câu đang dở');
  r.btns['Tạm dừng'](); r.log.length = 0; await wait(200);
  assert.equal(r.pl.getPlayerState(), 2); assert.deepEqual(says(), [], 'nút Tạm dừng: im và đứng hẳn');
  r.btns['Xem bằng giọng Việt'](); await wait(60);
  assert.equal(says().length, 1);
  r.log.length = 0; r.pl.seekTo(520); await wait(60);
  assert.equal(says()[0], seg.filter((s) => s[0] <= 521).pop()[1]);
  await wait(1900);
  assert.equal(r.pl.getPlayerState(), 2, 'hết phần có giọng Việt thì dừng');
  r.btns['Nghe tiếng gốc'](); r.log.length = 0; await wait(100);
  assert.equal(r.pl.isMuted(), false); assert.equal(r.pl.getPlayerState(), 1); assert.deepEqual(says(), []);
  r.root.leave(); assert.deepEqual(r.log.pop(), ['destroy']);
});
