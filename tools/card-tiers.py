"""Build a deterministic priority index without changing saved card IDs."""
import json
import re
import sys
from pathlib import Path
from collections import Counter

root = Path(__file__).resolve().parents[1]
folder = root / 'content/recall'
catalog = json.loads((folder / 'catalog.json').read_text())
html = root / 'next.html'
old = html.read_text()
# Keep the curated first-month list in the core tier as captions and answers evolve.
month = set(json.loads(old.split('id="atlas-month" type="application/json">')[1].split('</script>')[0]))
assert len(month) == 600
scores = {}
index = {}
images = Counter()


def words(text):
    return set(re.findall('[a-z]{4,}', text.lower())) - set(
        'this that with from what when which have they their these those into some more also about than will your'.split())


for course, counts in catalog.items():
    deck = json.loads((folder / (course + '.json')).read_text())
    book = json.loads((root / 'books' / (course + '.json')).read_text())
    titles = {m['id']: words(m['title']) for ch in book['chapters'] for m in ch['modules']}
    rows = []
    for module, cards in deck.items():
        assert counts[module] == len(cards)
        group = []
        for i, (kind, cue, answer, *extra) in enumerate(cards):
            visual = kind == 'image' or bool(extra and extra[0])
            score = dict(custom=100, term=33, image=30, qa=24, section=22, recap=16)[kind]
            content = re.split(r'\(credit|\(source', answer, flags=re.I)[0].strip()
            focus = words(content if kind == 'image' else cue)
            score += 9 * min(2, len(focus & titles[module]))
            score += 5 * bool(re.search(r'\b(is a|refers to|defined as|because|causes|depends on|means|represents)\b', content, re.I))
            if kind in ('image', 'custom') and visual:
                score += 6 * bool(re.search('photo|diagram|chart|graph|cycle', ' '.join(extra), re.I))
                if len(content) < 42:
                    score -= 16
            score -= max(0, len(content)-300)//60
            group.append((score, -i, module, visual))
        # Spread the highest priority across lessons before adding more from one lesson.
        for j, (score, slot, key, visual) in enumerate(sorted(group, reverse=True)):
            rows.append((score + (12 if not j else 0), slot, key, visual))
    scores[course] = sorted(rows, reverse=True)
    index[course] = {m: ['']*n for m, n in counts.items()}


def quotas(target):
    weights = {c: len(rows)*target for c, rows in scores.items()}
    result = {c: v//20000 for c, v in weights.items()}
    for c in sorted(weights, key=lambda c: weights[c] % 20000, reverse=True)[:target-sum(result.values())]:
        result[c] += 1
    return result


assert sum(map(len, scores.values())) == 20000
core, main = quotas(5000), quotas(13000)
for course, rows in scores.items():
    rows = sorted(rows, key=lambda row: f'{course}/{row[2]}/{-row[1]}' not in month)
    for rank, (_, slot, module, visual) in enumerate(rows):
        tier = 'a' if rank < core[course] else 'b' if rank < main[course] else 'c'
        images[tier] += int(visual)
        index[course][module][-slot] = tier.upper() if visual else tier
    index[course] = {m: ''.join(chars) for m, chars in index[course].items()}

for uid in month:
    course, module, slot = uid.split('/')
    assert index[course][module][int(slot)].lower() == 'a', uid

tag = '<script id="atlas-book-tiers" type="application/json">'
data = json.dumps(index, separators=(',', ':')).replace('},"', '},\n"')
block = tag + '\n' + data + '\n</script>\n'
base = re.sub(re.escape(tag) + r'.*?</script>\n', '', old, flags=re.S)
anchor = '<script id="atlas-ui-road">'
assert base.count(anchor) == 1
new = base.replace(anchor, block + anchor)
if '--write' in sys.argv:
    html.write_text(new)
elif new != old:
    sys.exit('Run python tools/card-tiers.py --write')
print('Visual cards by tier', dict(images))
