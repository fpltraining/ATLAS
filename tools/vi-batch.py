#!/usr/bin/env python3
"""Dịch sẵn giáo trình theo từng mẻ (dùng trong phiên Claude Code, không gọi API).

  python3 tools/vi-batch.py <môn> show [N]   in các đoạn chưa dịch kế tiếp (tối đa N ký tự, mặc định 9000) dạng "#i: ..."
  python3 tools/vi-batch.py <môn> put        đọc bản dịch từ stdin, các đoạn cách nhau bằng dòng "@@", đúng thứ tự và số lượng
  python3 tools/vi-batch.py <môn> status     số mục đã xong

Cần chạy trước: node tools/books-vi.mjs --extract <môn>. Sau đó --pack <môn> để ghi books-vi/.
Bộ nhớ dịch: .cache/vi-work/mem-<môn>.json, tự nạp lại các bản đã đóng gói ở books-vi/<môn>/ (làm tiếp được ở phiên mới).
Quy tắc: giữ nguyên mọi ⟦n⟧, giữ đúng số câu (để xen kẽ từng câu), code không dịch, thuật ngữ kèm tiếng Anh trong ngoặc.
"""
import json, sys, os, glob, re

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))) + '/'
C = sys.argv[1]; cmd = sys.argv[2]
W = R + '.cache/vi-work/' + C + '/'
MEM = R + '.cache/vi-work/mem-' + C + '.json'
mem = json.load(open(MEM)) if os.path.exists(MEM) else {}
for f in glob.glob(R + 'books-vi/' + C + '/*.json'):
    for k, v in json.load(open(f)).get('vi', {}).items():
        mem.setdefault(k, v)
P = re.compile(r'⟦\d+⟧')

def order():
    t = json.load(open(R + 'books/' + C + '.json'))
    ids = ['toc'] if os.path.exists(W + 'toc.en.json') else []
    return ids + [m['id'] for ch in t['chapters'] for m in ch['modules']]
def en(mod): return json.load(open(W + mod + '.en.json'))
def save():
    tmp = MEM + '.tmp'; json.dump(mem, open(tmp, 'w'), ensure_ascii=False); os.replace(tmp, MEM)
def finalize(mod):
    e = en(mod)
    if all(x in mem for x in e):
        json.dump([mem[x] for x in e], open(W + mod + '.vi.json', 'w'), ensure_ascii=False); return True
    return False
def stat():
    o = order()
    for m in o:
        if not os.path.exists(W + m + '.vi.json'): finalize(m)
    return sum(os.path.exists(W + m + '.vi.json') for m in o), len(o)

if cmd == 'show':
    lim = int(sys.argv[3]) if len(sys.argv) > 3 else 9000
    tot = 0; out = []; seen = set()
    for mod in order():
        if os.path.exists(W + mod + '.vi.json'): continue
        td = [x for x in en(mod) if x not in mem and x not in seen]
        if not td: finalize(mod); continue
        for x in td:
            if tot and tot + len(x) > lim: break
            out.append(x); seen.add(x); tot += len(x)
        if tot >= lim: break
    json.dump(out, open(W + '_batch.json', 'w'), ensure_ascii=False)
    for i, x in enumerate(out): print('#%d: %s' % (i, x))
    if not out: print('DONE %d/%d' % stat())
elif cmd == 'put':
    out = json.load(open(W + '_batch.json'))
    vi = [x.strip() for x in sys.stdin.read().split('\n@@\n')]
    if len(vi) != len(out): print('LEN MISMATCH', len(vi), len(out)); sys.exit(1)
    bad = [i for i, (e, v) in enumerate(zip(out, vi)) if sorted(P.findall(e)) != sorted(P.findall(v)) or not v]
    if bad: print('PLACEHOLDER/EMPTY MISMATCH', bad); sys.exit(1)
    for e, v in zip(out, vi): mem[e] = v
    save()
    print('ok %d | %s done %d/%d' % ((len(vi), C) + stat()))
elif cmd == 'status':
    print('%s done %d/%d' % ((C,) + stat()))
