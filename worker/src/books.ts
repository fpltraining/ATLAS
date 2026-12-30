// Dịch giáo trình mở (OpenStax) sang tiếng Việt để đọc ngay trong app.
// An toàn: máy chủ chỉ dịch đoạn có thật trong giáo trình gốc (tự tải chữ gốc từ GitHub theo đúng commit đã ghim),
// nên bản dịch lưu chung trong D1 không bị ai chèn nội dung lạ. Bản dịch lưu theo mã băm của đoạn tiếng Anh.
import { BOOKS } from './books.gen.ts';

export { BOOKS };
export const PH = /⟦\d+⟧/g;                 // chỗ giữ công thức toán / phần không dịch, phải giữ nguyên
export const LIMITS = { units: 400, unitChars: 6000, batchUnits: 30, batchChars: 7000 };

const ENT: Record<string, string> = { lt: '<', gt: '>', quot: '"', apos: "'", amp: '&', nbsp: ' ' };
export function plainText(xml: string): string {
  /* Thẻ khối (đoạn, mục, tiêu đề…) thành khoảng trắng; thẻ trong câu (in nghiêng, thuật ngữ, công thức) bỏ hẳn để chữ liền như trình duyệt đọc */
  return xml.replace(/<\/?(para|item|title|caption|entry|row|list|section|note|figure|table|meaning|term-def|example|exercise|problem|solution|equation|document|content|glossary|definition|newline|space)\b[^>]*>/g, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
      if (e[0] === '#') { const n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); return Number.isFinite(n) ? String.fromCodePoint(n) : m; }
      return ENT[e.toLowerCase()] ?? m;
    })
    .replace(/\s+/g, ' ').trim();
}
export function normUnit(t: string): string { return String(t).replace(/\s+/g, ' ').trim(); }

/* Mỗi mảnh chữ (giữa các chỗ giữ công thức) phải nằm trong chữ gốc. Mảnh quá ngắn (dấu câu) bỏ qua. */
export function unitInSource(unit: string, source: string): boolean {
  const parts = normUnit(unit).split(PH).map((x) => x.trim()).filter((x) => x.replace(/[\s.,;:!?()'"“”‘’\-–—]/g, '').length > 0);
  if (!parts.length) return false;
  return parts.every((p) => source.indexOf(p) !== -1);
}

export function sourceUrl(course: string, module: string, booksBase: string): string | null {
  const b = BOOKS[course];
  if (!b) return null;
  if (module === 'toc') return booksBase.replace(/\/?$/, '/') + course + '.json';
  if (!/^m\d{4,7}$/.test(module)) return null;
  return 'https://raw.githubusercontent.com/' + b.repo + '/' + b.sha + '/modules/' + module + '/index.cnxml';
}

/* Mục lục: chữ gốc là tên sách, tên chương, tên mục trong books/<môn>.json */
export function tocSource(json: string): string {
  try {
    const d = JSON.parse(json) as { title?: string; chapters?: { title: string; modules: { title: string }[] }[] };
    const out = [d.title || ''];
    for (const c of d.chapters || []) { out.push(c.title); for (const m of c.modules || []) out.push(m.title); }
    return out.join(' \n ');
  } catch { return ''; }
}

export function validateBookReq(body: unknown): { ok: true; course: string; module: string; units: string[]; translate: boolean } | { ok: false; error: string } {
  const b = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>;
  const course = typeof b.course === 'string' ? b.course : '', module = typeof b.module === 'string' ? b.module : '';
  if (!BOOKS[course]) return { ok: false, error: 'Môn này chưa có giáo trình trong app.' };
  if (module !== 'toc' && !/^m\d{4,7}$/.test(module)) return { ok: false, error: 'Mục không hợp lệ.' };
  if (!Array.isArray(b.units) || !b.units.length || b.units.length > LIMITS.units) return { ok: false, error: 'Danh sách đoạn không hợp lệ.' };
  const units: string[] = [];
  for (const u of b.units) {
    if (typeof u !== 'string' || !u.trim() || u.length > LIMITS.unitChars) return { ok: false, error: 'Có đoạn trống hoặc quá dài.' };
    units.push(normUnit(u));
  }
  return { ok: true, course, module, units, translate: b.translate === true };
}

/* Chọn một mẻ đoạn chưa dịch vừa sức một lần gọi */
export function pickBatch(missing: string[]): string[] {
  const out: string[] = [];
  let chars = 0;
  for (const u of missing) {
    if (out.length >= LIMITS.batchUnits || (out.length && chars + u.length > LIMITS.batchChars)) break;
    out.push(u); chars += u.length;
  }
  return out;
}

const SYSTEM = `Bạn là biên dịch viên giáo trình đại học Anh → Việt cho người Việt tự học.
Dịch từng đoạn trong danh sách sang tiếng Việt tự nhiên, chính xác, dễ hiểu, giữ đúng ý và giọng học thuật nhẹ nhàng của giáo trình.
Quy tắc:
- Trả về đúng số đoạn, đúng thứ tự; mỗi đoạn dịch riêng, không gộp, không bỏ, không thêm lời bình.
- Giữ đúng số câu: mỗi câu tiếng Anh dịch thành đúng một câu tiếng Việt, cùng thứ tự, kết thúc bằng dấu chấm/chấm hỏi/chấm than như bản gốc (app xếp xen kẽ từng câu Việt – Anh).
- Giữ nguyên tuyệt đối các ký hiệu dạng ⟦0⟧, ⟦1⟧… (đó là công thức toán hoặc phần không dịch), đặt đúng vị trí trong câu tiếng Việt.
- Thuật ngữ chuyên ngành: dùng thuật ngữ tiếng Việt chuẩn; với khái niệm quan trọng, ghi kèm thuật ngữ tiếng Anh trong ngoặc ở lần xuất hiện trong đoạn, ví dụ "lợi nhuận (profit)".
- Giữ nguyên tên riêng, tên công ty, tên sách, số liệu, đơn vị, năm, đường dẫn web.
- Tiêu đề ngắn thì dịch ngắn gọn như tiêu đề.`;

const SCHEMA = {
  type: 'object',
  properties: { translations: { type: 'array', items: { type: 'string' } } },
  required: ['translations'], additionalProperties: false
};

export function buildTranslateParams(batch: string[], model: string) {
  return {
    model,
    max_tokens: 16000,
    thinking: { type: 'adaptive' as const },
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default' as const,
    output_config: { effort: 'low' as const, format: { type: 'json_schema' as const, schema: SCHEMA } },
    system: [{ type: 'text' as const, text: SYSTEM, cache_control: { type: 'ephemeral' as const } }],
    messages: [{ role: 'user' as const, content: 'Dịch ' + batch.length + ' đoạn sau. Trả về "translations" gồm đúng ' + batch.length + ' chuỗi theo thứ tự.\n\n' +
      batch.map((u, i) => '<doan so="' + (i + 1) + '">' + u + '</doan>').join('\n') }]
  };
}

function phSet(t: string): string { return (t.match(PH) || []).slice().sort().join(','); }

/* Đọc kết quả: lệch số đoạn hoặc làm mất ký hiệu công thức thì bỏ đoạn đó (không lưu bản dịch sai) */
export function readTranslateResult(batch: string[], msg: { stop_reason?: string | null; content?: { type: string; text?: string }[] }):
  { ok: true; vi: (string | null)[] } | { ok: false; status: number; error: string } {
  if (msg.stop_reason === 'refusal') return { ok: false, status: 422, error: 'Không dịch được đoạn này.' };
  if (msg.stop_reason !== 'end_turn') return { ok: false, status: 502, error: 'Dịch chưa xong, hãy thử lại.' };
  const texts = (msg.content || []).filter((b) => b.type === 'text' && typeof b.text === 'string');
  let arr: unknown[] = [];
  try { const d = JSON.parse((texts[texts.length - 1] || { text: '' }).text as string); arr = Array.isArray(d && d.translations) ? d.translations : []; } catch { arr = []; }
  if (arr.length !== batch.length) return { ok: false, status: 502, error: 'Bản dịch lệch số đoạn, hãy thử lại.' };
  return { ok: true, vi: batch.map((u, i) => {
    const v = typeof arr[i] === 'string' ? normUnit(arr[i] as string) : '';
    return v && v.length < u.length * 4 + 200 && phSet(v) === phSet(u) ? v : null;
  }) };
}
