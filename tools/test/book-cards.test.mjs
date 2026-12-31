import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {loadCore,ROOT,NOW,plain} from './helpers.mjs';
const {A,blocks}=loadCore();
const read=name=>JSON.parse(fs.readFileSync(path.join(ROOT,name),'utf8'));
const catalog=read('content/recall/catalog.json');
const day=86400000;

test('Ngân hàng 20.000 thẻ khớp mục sách, đường dẫn ảnh và chỉ mục trong app',()=>{
  assert.deepEqual(JSON.parse(blocks.html.split('id="atlas-book-catalog" type="application/json">')[1].split('</script>')[0]),catalog);
  const unique=new Set(),prompts=new Set();
  let images=0;
  assert.equal(Object.keys(catalog).length,32);
  for (const [course,counts] of Object.entries(catalog)){
    const b=read('books/'+course+'.json'), d=read('content/recall/'+course+'.json');
    assert.equal(b.license.url,'https://creativecommons.org/licenses/'+(course==='intellectual-property'?'by':'by-nc-sa')+'/4.0/');
    const ids=new Set(b.chapters.flatMap(ch=>ch.modules.map(m=>m.id)));
    assert.deepEqual(Object.keys(d),Object.keys(counts));
    for(const [id,cards] of Object.entries(d)){
      assert.ok(ids.has(id));
      assert.equal(counts[id],cards.length);
      assert.ok(cards.length>0 && cards.length<1000);
      for (const [kind,q,a,img,alt] of cards){
        assert.ok(q && a && !a.includes('⟦') && ['qa','term','image','section','custom','recap'].includes(kind));
        unique.add(a.trim().toLowerCase());prompts.add(kind+':'+q.toLowerCase());
        if(kind==='image'){assert.doesNotMatch(q,/[/\\]|\.\./);images++;}
        if(kind==='custom' && img){assert.ok(alt && fs.existsSync(path.join(ROOT,'content/illustrations',img)));images++;}
      }
    }
  }
  assert.equal(unique.size,20000);
  assert.equal(prompts.size,20000);
  assert.ok(images>7000);
});
function user(){
  const s=A.emptyState(NOW);
  s.road.active=true;
  return s;
}
test('Thẻ sách chỉ mở theo mục đã đọc, không mất lịch khi bỏ đánh dấu rồi đọc lại',()=>{
  const s=user(), queue=()=>A.bookQueue(s,catalog,NOW);
  assert.equal(queue().total,0);
  A.markBookRead(s,'college-success','m79860',true,NOW);
  const id=queue().item.id;
  assert.equal(id,'college-success/m79860/0');
  assert.equal(queue().total,catalog['college-success'].m79860);
  assert.ok(A.bookGrade(s,catalog,id,3,NOW));
  assert.equal(A.bookGrade(s,catalog,id,3,NOW),false);
  A.markBookRead(s,'college-success','m79860',false,NOW);
  assert.equal(queue().total,0);
  A.markBookRead(s,'college-success','m79860',true,NOW);
  const restored=A.normalizeState(s,NOW).state;
  assert.deepEqual(plain(restored.road.bank),plain(s.road.bank));
  assert.equal(A.bookQueue(restored,catalog,NOW+2*day).due,0);
  assert.equal(A.bookQueue(restored,catalog,NOW+3*day).item.id,id);
});
test('Tối đa 5 thẻ mới, ưu tiên thẻ đến hạn và chặn chấm khi hết giờ',()=>{
  const s=user();
  A.markBookRead(s,'intro-business','m67703',true,NOW);
  for(let j=0;j<5;j++){
    const item=A.bookQueue(s,catalog,NOW).item;
    assert.ok(A.bookGrade(s,catalog,item.id,1,NOW));
  }
  const r=A.normalizeState(s,NOW).state;
  assert.equal(A.bookQueue(r,catalog,NOW).available,0);
  const next=NOW+day;
  assert.equal(A.bookQueue(r,catalog,next).due,5);
  assert.equal(A.bookQueue(r,catalog,next).available,7);
  assert.equal(A.bookQueue(r,catalog,next).item.card.grade,1);
  const id=A.bookQueue(r,catalog,next).item.id;
  r.road.clock.reviewed=r.road.clock.used=15*60000;
  assert.equal(A.bookGrade(r,catalog,id,2,next),false);
  r.road.clock.used=3600000;
  assert.equal(A.bookQueue(r,catalog,next).available,0);
  assert.equal(A.bookGrade(r,catalog,id,4,next),false);
});
test('Khối lượng ôn chung với lộ trình, không dồn thẻ sách mới khi bận',()=>{
  const s=user();
  s.road.count=19;
  A.markBookRead(s,'intro-business','m67703',true,NOW);
  assert.equal(A.bookQueue(s,catalog,NOW).available,0);
  assert.equal(A.roadPlan(s.road,NOW)[0],35);
  assert.equal(A.roadPlan(s.road,NOW,50).reduce((a,b)=>a+b),60);
});
