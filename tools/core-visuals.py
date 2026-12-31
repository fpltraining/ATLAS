"""Audit core illustrations, keeping unverified OpenStax images separate."""
from pathlib import Path
import argparse
import json

root = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser()
parser.add_argument('--course')
parser.add_argument('--limit', type=int, default=0)
parser.add_argument('--originals', action='store_true')
args = parser.parse_args()
html = (root/'next.html').read_text()
tiers = json.loads(html.split('id="atlas-book-tiers" type="application/json">')[1].split('</script>')[0])
verified = json.loads((root/'tools/core-photos.json').read_text())
supplements = json.loads((root/'tools/core-supplements.json').read_text())
missing, originals, approved = [], [], set()
total = 0
for course, modules in tiers.items():
    deck = json.loads((root/'content/recall'/f'{course}.json').read_text())
    for module, codes in modules.items():
        for slot, code in enumerate(codes):
            if code.lower() != 'a':
                continue
            total += 1
            uid = f'{course}/{module}/{slot}'
            card = deck[module][slot]
            original = card[0] == 'image'
            offset = 4 if original else 3
            if len(card) > offset:
                assert (root/'content/illustrations'/card[offset]).is_file() and card[offset+1].strip()
                continue
            if original and verified.get(uid) == card[1]:
                approved.add(uid)
                continue
            needs_scene = original and supplements.get(uid) == card[1]
            (originals if original and not needs_scene else missing).append((uid,card[1],card[2][:110]))
assert total == 5000 and set(verified) == approved
print('Core',total,'need scenes',len(missing),'originals to inspect',len(originals),
      'with AI example or verified photo',total-len(missing)-len(originals))
month = json.loads(html.split('id="atlas-month" type="application/json">')[1].split('</script>')[0])
priority = {uid:i for i,uid in enumerate(month)}
assert len(priority)==len(month)==600
for uid in month:
    course,module,slot = uid.split('/')
    assert tiers[course][module][int(slot)].lower()=='a', uid
left = [sum(row[0] in priority for row in items) for items in (missing, originals)]
print('First month',600-sum(left),'of 600 ready, need scenes',left[0],'originals to inspect',left[1])
queue = sorted(originals if args.originals else missing, key=lambda row:priority.get(row[0],600))
selected = [row for row in queue if not args.course or row[0].startswith(args.course+'/')]
for row in selected[:args.limit]:
    print(*row)
