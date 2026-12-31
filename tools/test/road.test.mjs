import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {loadCore,readBlocks,ROOT,NOW} from './helpers.mjs';
const {A}=loadCore();
test('52 tuần, đủ 32 giáo trình và 20 nguồn mở rộng',()=>{
  const topics=JSON.parse(readBlocks().html.split('id="atlas-road-data" type="application/json">')[1].split('</script>')[0]);
  assert.equal(topics.length,52);
  const courses=new Set();
  for(const t of topics){
    assert.equal(t.length,8);
    assert.ok(t.every(x=>x.trim()));
    if(t[0].startsWith('https://')) continue;
    const [c,m]=t[0].split('/');
    courses.add(c);
    const book=JSON.parse(fs.readFileSync(path.join(ROOT,'books',c+'.json')));
    assert.ok(book.chapters.some(ch=>ch.modules.some(x=>x.id===m)),c);
  }
  assert.equal(courses.size,32);
});
test('Lộ trình lưu bước và ghi chú, không bắt học bù, sang ngày theo giờ VN',()=>{
  const s=A.emptyState(NOW), t=Date.parse('2027-01-01T16:59:00Z');
  s.road.active=true;
  s.road.notes[0]='Ghi chú';
  A.roadNext(s.road,t);
  const r=A.normalizeState(s,t).state.road;
  assert.equal(r.notes[0],'Ghi chú');
  assert.equal(A.roadStatus(r,t).left,50);
  for(let i=0;i<9;i++) A.roadNext(r,t);
  assert.equal(r.count,1);
  assert.equal(A.roadStatus(r,t).rest,true);
  assert.equal(A.roadStatus(r,t+60000).left,60);
  assert.equal(A.roadStatus(r,t+864000000).day,1);
  for(let d=1;d<364;d++)for(let j=0;j<6;j++) A.roadNext(r,t+d*86400000);
  assert.equal(A.roadStatus(r,t+365*86400000).end,true);
  assert.equal(A.roadStatus(r,t+365*86400000).week,51);
});
