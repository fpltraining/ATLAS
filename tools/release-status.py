"""Regenerate the public coverage report from tracked book manifests and the app."""
import json
from pathlib import Path
from collections import Counter
import sys

root = Path(__file__).resolve().parent.parent
html = (root / 'next.html').read_text(encoding='utf-8')

def load(p):
    return json.loads(p.read_text(encoding='utf-8'))

def block(name):
    return json.loads(html.split('id="atlas-' + name + '" type="application/json">')[1].split('</script>')[0])

road = block('road-data')
weeks = {t[0]: i for i, t in enumerate(road, 1) if not t[0].startswith('https://')}
month = set(block('month'))
tiers = block('book-tiers')
photos = load(root/'tools/core-photos.json')
counts = Counter()
table = []
queue = []
for course in block('program')['courses']:
    c = course['id']
    src = load(root/'books'/(c+'.json'))
    assert src['repo'].startswith('openstax/')
    modules = {m['id'] for ch in src['chapters'] for m in ch['modules']}
    assert len(modules) == src['modules']
    def ready(m):
        f = root/'books-vi'/c/(m+'.json')
        if not f.exists():
            return False
        data = load(f)
        assert (data['course'], data['module'], data['sha']) == (c,m,src['sha'])
        return bool(data['vi'])
    translated = {m for m in modules if ready(m)}
    toc = ready('toc')
    counts.update(books=1, toc=int(toc), complete=int(toc and modules==translated),
                  started=int(bool(translated)), vi=len(translated), total=len(modules))
    for m in modules:
        k = c+'/'+m
        if k in weeks and m not in translated:
            queue.append((weeks[k],k))
    for m,cards in load(root/'content/recall'/(c+'.json')).items():
        for i,card in enumerate(cards):
            uid = f'{c}/{m}/{i}'
            pic = card[0]=='image'
            extra = len(card)>(4 if pic else 3)
            core = tiers[c][m][i].lower()=='a'
            verified = extra or (pic and photos.get(uid)==card[1])
            counts.update(cards=1,images=int(pic or extra),core=int(core),
                          checked=int(core and verified),month=int(uid in month and verified),
                          month_vi=int(uid in month and (m in translated or card[0]=='custom')))
    license_id = src['license']['url'].split('/')[-3].upper()
    table.append(f"| [{src['title']}]({course['url']}) | {len(translated)}/{len(modules)} | {'Có' if toc else 'Chưa'} | [CC {license_id} 4.0]({src['license']['url']}) | [Nguồn](https://github.com/{src['repo']}/tree/{src['sha']}) |")
assert len(weeks)==32 and len(month)==600 and counts['cards']==20000
report = """# Tiến độ và nguồn giáo trình

Báo cáo tính theo tệp trên cùng phiên bản mã. Một mục có thể là lời mở đầu, bài đọc hoặc bài tập. Tỷ lệ theo mục không phản ánh độ dài hay mức độ thẩm định chuyên môn.

- Có bản Việt ở {vi}/{total} mục thuộc {started}/{books} sách. Có {toc} mục lục tiếng Việt và {complete} sách đủ cả mục lục lẫn các mục.
- Lộ trình có ROAD/32 bài đọc giáo trình có bản dịch sẵn và 20 bài đọc bổ sung song ngữ.
- Trong {cards} thẻ, {images} thẻ có hình gốc hoặc ảnh bổ sung. Trong {core} thẻ cốt lõi, {checked} thẻ có ảnh gốc đã xác nhận phù hợp hoặc minh họa bổ sung.
- Trong 600 thẻ ưu tiên, {month} thẻ đạt tiêu chí hình trên. Có {month_vi} thẻ thuộc mục đã dịch hoặc có nội dung tự biên soạn. Đây là nhóm ưu tiên, không phải chỉ tiêu phải học hết trong tháng.

## Bài đọc chính còn chờ dịch

""".format(**counts).replace('ROAD',str(len(weeks)-len(queue)))
report += '\n'.join(f'- Tuần {w} · [{road[w-1][2]}](https://fpltraining.github.io/ATLAS/next.html#/read/{k})' for w,k in sorted(queue)) or 'Đã có đủ bản dịch.'
report += """

## Danh mục OpenStax

Bấm vào tên sách để xem thông tin tác giả và nhà xuất bản. Xem [quyền sử dụng và thay đổi](../LICENSE.md). Ảnh có thể có điều kiện sử dụng riêng.

| Giáo trình | Mục có bản Việt | Mục lục Việt | Giấy phép | Bản gốc |
|---|---:|---|---|---|
""" + '\n'.join(table) + '\n'
target=root/'docs/STATUS.md'
if '--check' in sys.argv:
    if target.read_text(encoding='utf-8')!=report:
        sys.exit('Chạy python tools/release-status.py để cập nhật docs/STATUS.md')
else:
    target.write_text(report,encoding='utf-8')
print(dict(counts))
