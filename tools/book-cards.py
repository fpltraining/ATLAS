"""Build the frozen OpenStax recall decks from the reader's pinned, local CNXML.
Run with --build only to reproduce the initial deck. Keep card IDs stable.
Default mode audits published files, without requiring the source cache."""
import argparse, collections, json, re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT/'content/recall'
TARGET = 20000
def read(p):
    return json.loads(p.read_text(encoding='utf8'))

def write(p, data):
    p.write_text(json.dumps(data,ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf8')

def norm(s):
    return ' '.join(s.split())

def clean(e):
    if e is None or e.findall('.//{*}math') or e.findall('.//{*}media'):
        return ''
    return norm(''.join(e.itertext()))

def extract(book, m, units):
    import xml.etree.ElementTree as ET
    folder=book['repo'].replace('/','__')+'@'+book['sha'][:12]
    xml=ET.parse(ROOT/'.cache/books'/folder/'modules'/m/'index.cnxml')
    pool=[]
    def add(score, kind, cue, answer, alt=''):
        if not cue or answer not in units or not 28<=len(answer)<=850: return
        if re.search(r'⟦|⁇|\s[.,;]|\(\s*\)|\b(?:see|in|from|shown in|as in)\s*[.,)]|\b(?:above|below|following (?:table|figure|exercise))\b',answer,re.I): return
        if kind!='image' and (re.search(r'https?://|credit:|copyright|attribution:|accessed |\bfigure \d',answer,re.I) or answer.endswith((':','?'))): return
        if kind=='image' and (len(re.split(r'\(?credit:|\(?attribution:',answer,flags=re.I)[0].strip())<28 or not re.search(r'\.(png|jpe?g|webp)$',cue,re.I)): return
        pool.append((score,[kind,cue,answer,alt] if alt else [kind,cue,answer]))
    for fig in xml.findall('.//{*}figure'):
        media=fig.find('{*}media')
        if media is None: continue
        img=media.find('{*}image')
        if img is None:continue
        alt=norm(media.get('alt',''))
        src=img.get('src','').split('/')[-1]
        add(1 if re.search(r'photo|picture of|image of',alt,re.I) else 2,'image',src,clean(fig.find('{*}caption')),alt[:360])
    for ex in xml.findall('.//{*}exercise'):
        q=ex.find('{*}problem')
        a=ex.find('{*}solution')
        if q is None or a is None or len(q)!=1 or len(a)!=1:continue
        question=clean(q[0])
        if question in units and 24<len(question)<410 and question.endswith('?') and not re.search(r'\b(?:following|above|below|figure|table|previous|this example|this case|these|they|given data)\b|⟦',question,re.I):
            add(2,'qa',question,clean(a[0]))
    for para in xml.findall('.//{*}para'):
        answer=clean(para)
        if answer not in units:continue
        terms=[clean(e) for e in para.findall('.//{*}term')]
        for term in terms:
            if re.fullmatch(r"[A-Za-z][A-Za-z0-9’' /()–-]{1,64}",term) and len(answer)>len(term)+38:
                add(3 if len(answer)<490 else 4,'term',term,answer)
                break
    for sec in xml.findall('.//{*}section'):
        heading=clean(sec.find('{*}title'))
        if not 4<=len(heading)<=100 or heading not in units or re.search(r'^chapter |^section |objective|outcome|summary|references|exercises|questions|activities|introduction|example \d|practice|review|solutions|bibliography|^\d',heading,re.I):continue
        for para in sec.findall('{*}para'):
            answer=clean(para)
            if answer in units and 85<=len(answer)<=650 and not re.match(r'(?:This|These|It |In this|As |For example|Consider|Figure|Table|To see|Let |We |Recall|Now |Suppose|Imagine)',answer):
                add(5,'section',heading,answer)
                break
    for para in xml.findall('.//{*}para'):
        answer=clean(para)
        if answer not in units or not 90<len(answer)<700:continue
        match=re.match(r"((?:[A-Za-z][A-Za-z’'-]* ){1,8})(?:is |are |refers to |describes |means |occurs |can be |involves |allows |provides |consists of |represents |measures |depends on |includes |helps |uses )",answer)
        if match and not re.match(r'^(?:This|That|It|There|We|They|These|You|He|She|Here|What|One|As |In |When|For |Each |Another|Such|Sometimes|Many|All |Both|An example|The (?:first|next|following|same|other|second))\b',answer):
            if len(match[1].split())<=4 and not re.search(r'\b(?:examples?|some|who|which|that|another|to|we|you|next|only|if|first|when|often|other|also|most|people|how|much|what|where|any|its|their|here|way|one|such|main|many|there|second|they|than|them|part|he|she|it|case|however|since|same|chapter|our|now|always|then)\b',match[1],re.I):
                add(6,'term',match[1].strip(),answer)
    return sorted(pool,key=lambda x:x[0])

def build(books):
    manual=read(ROOT/'tools/recall-examples.json')
    decks={}; candidates={}; seen=set(); seenq=set()
    for b in books:
        c=b['course']
        decks[c]={}
        for ch in b['chapters']:
            for m in ch['modules']:
                k=c+'/'+m['id']
                units=read(ROOT/'.cache/vi-work'/(k+'.en.json'))
                rows=[(0,x) for x in manual.get(k,[])]
                if m['title'].lower() not in ('preface','index','references'):
                    rows+=extract(b,m['id'],set(units))
                if not rows and m['title'].lower()!='preface':
                    for u in units:
                        if 140<len(u)<620 and re.match('[A-Z]',u) and re.search(r'\. [A-Z]',u) and u.endswith('.') and not re.search(r'⟦|credit:|copyright|www\.|https:|[?]|[ ]\.|\(\)|Learning Objective|[Ff]igure |[Tt]able |[Ee]xercise |this chapter|this section|you will|[Ss]ource:',u):
                            rows.append((7,['recap',u[:75],u]))
                            break
                candidates[k]=rows
    count=0
    for lap in range(35):
        for k,rows in candidates.items():
            c,m=k.split('/')
            while rows:
                score,card=rows.pop(0)
                a=norm(card[2].lower())
                q=card[0]+':'+card[1].lower()
                if a in seen or q in seenq:continue
                seen.add(a);seenq.add(q)
                decks[c].setdefault(m,[]).append(card)
                count+=1
                break
            if count==TARGET:break
        if count==TARGET:break
    print('available',count,'round',lap+1)
    assert count==TARGET
    assert all(row in decks[k.split('/')[0]][k.split('/')[1]] for k,group in manual.items() for row in group)
    for c,deck in decks.items():write(OUT/(c+'.json'),deck)
    write(OUT/'catalog.json',{c:{m:len(v) for m,v in d.items()} for c,d in decks.items()})

def check(books):
    catalog=read(OUT/'catalog.json')
    assert set(catalog)=={b['course'] for b in books}
    index=(ROOT/'next.html').read_text().split('id="atlas-book-catalog" type="application/json">')[1].split('</script>')[0]
    assert json.loads(index)==catalog, 'Embedded card counts must match catalog.json'
    stats=collections.Counter();answers=set();prompts=set();missing=[]
    for b in books:
        c=b['course'];deck=read(OUT/(c+'.json'))
        assert deck and catalog[c]=={m:len(v) for m,v in deck.items()}
        ids={m['id'] for ch in b['chapters'] for m in ch['modules']}
        assert set(deck)<=ids
        for ch in b['chapters']:
            for m in ch['modules']:
                assert m['title']=='Preface' or m['id'] in deck, (c,m)
        for m in sorted(ids):
            key=c+'/'+m
            path=ROOT/'books-vi'/(key+'.json')
            vi=read(path)['vi'] if path.exists() else {}
            if vi and m not in deck:missing.append(key)
            for card in deck.get(m,[]):
                kind,q,a=card[:3]
                assert kind in ('image','qa','term','section','custom','recap') and q and a and not '⟦' in a
                assert norm(a.lower()) not in answers and (kind,q.lower()) not in prompts
                answers.add(norm(a.lower()));prompts.add((kind,q.lower()))
                if kind=='image':assert '/' not in q and '..' not in q
                offset=4 if kind=='image' else 3
                if len(card)>offset:
                    assert len(card)==offset+2 and card[offset+1].strip()
                    assert re.fullmatch(r'[A-Za-z0-9_-]+[.](jpg|png|webp)',card[offset])
                    assert (ROOT/'content/illustrations'/card[offset]).is_file()
                if vi and kind!='custom':assert a in vi and (kind not in ('qa','section') or q in vi),key
                stats[kind]+=1
                stats['vi']+=int(bool(vi) or kind=='custom')
                stats['with_image']+=int(kind=='image' or len(card)>3)
    assert len(answers)==TARGET
    print(len(answers),'cards',len(books),'books',sum(map(len,catalog.values())),'modules',dict(stats))
    print('Translated modules without automatic matches:',len(missing),missing[:6])
    if args.gaps:print('\n'.join(missing))
if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--build',action='store_true')
    parser.add_argument('--gaps',action='store_true')
    args=parser.parse_args()
    books=[read(f) for f in sorted((ROOT/'books').glob('*.json'))]
    if args.build:build(books)
    check(books)
