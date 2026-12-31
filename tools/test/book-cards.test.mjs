import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {loadCore,ROOT,NOW,plain} from './helpers.mjs';
const {A,blocks}=loadCore();
const read=name=>JSON.parse(fs.readFileSync(path.join(ROOT,name),'utf8'));
const catalog=read('content/recall/catalog.json');
const day=86400000;
const tiers=A.bookTiers=JSON.parse(blocks.html.split('id="atlas-book-tiers" type="application/json">')[1].split('</script>')[0]);
test('Đủ ba tầng, đúng mã và dấu hình của từng thẻ',()=>{
  const totals={a:0,b:0,c:0};
  for(const course of Object.keys(catalog)){
    const deck=read('content/recall/'+course+'.json');
    for(const [m,cards] of Object.entries(deck)){
      const codes=tiers[course][m];
      assert.equal(codes.length,cards.length);
      cards.forEach(([kind,,,img],i)=>{
        assert.equal(/[ABC]/.test(codes[i]),kind==='image'||!!img);
        totals[codes[i].toLowerCase()]++;
      });
    }
  }
  assert.deepEqual(totals,{a:5000,b:8000,c:7000});
});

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
        if(kind!=='image' && img){assert.ok(alt && fs.existsSync(path.join(ROOT,'content/illustrations',img)));images++;}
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
  s.road.previewCore=false;
  assert.equal(queue().total,0);
  A.markBookRead(s,'college-success','m79860',true,NOW-day);
  const id=queue().item.id;
  assert.equal(id,'college-success/m79860/0');
  assert.equal(queue().total,catalog['college-success'].m79860);
  assert.ok(A.bookGrade(s,catalog,id,3,NOW));
  assert.equal(A.bookGrade(s,catalog,id,3,NOW),false);
  A.markBookRead(s,'college-success','m79860',false,NOW);
  assert.equal(queue().total,0);
  A.markBookRead(s,'college-success','m79860',true,NOW-day);
  const restored=A.normalizeState(s,NOW).state;
  assert.deepEqual(plain(restored.road.bank),plain(s.road.bank));
  assert.equal(A.bookQueue(restored,catalog,NOW+2*day).due,0);
  assert.equal(A.bookQueue(restored,catalog,NOW+3*day).item.id,id);
});
test('Giảm còn 5 khi thường xuyên quên, ưu tiên thẻ đến hạn và chặn chấm khi hết giờ',()=>{
  const s=user();
  s.road.previewCore=false;
  A.markBookRead(s,'intro-business','m67703',true,NOW-day);
  for(let j=0;j<5;j++){
    const item=A.bookQueue(s,catalog,NOW).item;
    assert.ok(A.bookGrade(s,catalog,item.id,1,NOW));
  }
  const r=A.normalizeState(s,NOW).state;
  assert.equal(A.bookQueue(r,catalog,NOW).available,0);
  const next=NOW+day;
  assert.equal(A.bookQueue(r,catalog,next).due,5);
  assert.equal(A.bookQueue(r,catalog,next).available,8);
  assert.equal(A.bookQueue(r,catalog,next).item.card.grade,1);
  const id=A.bookQueue(r,catalog,next).item.id;
  r.road.clock.reviewed=r.road.clock.used=25*60000;
  assert.equal(A.bookGrade(r,catalog,id,2,next),false);
  r.road.clock.used=3600000;
  assert.equal(A.bookQueue(r,catalog,next).available,0);
  assert.equal(A.bookGrade(r,catalog,id,4,next),false);
});
test('Khối lượng ôn chung với lộ trình, không dồn thẻ sách mới khi bận',()=>{
  const s=user();
  s.road.count=19;
  A.markBookRead(s,'intro-business','m67703',true,NOW-day);
  assert.equal(A.bookQueue(s,catalog,NOW).available,0);
  assert.equal(A.roadPlan(s.road,NOW)[0],35);
  assert.equal(A.roadPlan(s.road,NOW,50).reduce((a,b)=>a+b),60);
});
test('Chỉ tăng 15 lên 20 khi có đủ mục đã đọc và ôn tốt',()=>{
  const s=user(), queue=t=>A.bookQueue(s,catalog,t);
  for(const m of Object.keys(catalog['college-success']))A.markBookRead(s,'college-success',m,true,NOW-day);
  for(const [t,n] of [[NOW,15],[NOW+3*day,35]]){
    for(let i=0;i<n;i++){
      const q=queue(t);
      assert.equal(q.item.tier,0);
      assert.equal(q.plan.reduce((a,b)=>a+b),60);
      assert.equal(!!q.item.card,t>NOW && i<15);
      assert.ok(A.bookGrade(s,catalog,q.item.id,3,t,25000));
    }
    assert.equal(queue(t).available,0);
  }
  const r=A.normalizeState(s,NOW+3*day).state;
  assert.equal(r.road.recent.length,30);
  assert.equal(r.road.clock.newBook,20);
  assert.equal(A.bookQueue(r,catalog,NOW+4*day).goal,20);
});
test('Điều chỉnh theo lượt ôn thật, nhịp làm bài và thời gian còn lại',()=>{
  const s=user(), q=()=>A.bookQueue(s,catalog,NOW);
  for(const m of Object.keys(catalog['college-success'])) A.markBookRead(s,'college-success',m,true,NOW-day);
  for(const [good,goal] of [[10,20],[8,18],[7,15],[6,10],[4,5]]){
    s.road.recent=Array.from({length:10},(_,i)=>[i<good?3:1,30,1]);
    assert.equal(q().goal,goal);
  }
  s.road.recent=Array.from({length:10},()=>[4,150,1]);
  assert.equal(q().available,10);
  s.road.clock.used=3450000;
  assert.equal(q().available,1);
  s.road.clock.used=3590000;
  assert.equal(q().available,0);
  s.road.clock.used=3600000;
  assert.equal(q().available,0);
});
test('Ưu tiên tầng trước, hình trong tầng trước, không đổi vị trí thẻ gốc',()=>{
  const s=user();
  const mock={'intro-business':{m67703:5}};
  const old=A.bookTiers;
  try{
    A.bookTiers={'intro-business':{m67703:'CbaBA'}};
    A.markBookRead(s,'intro-business','m67703',true,NOW-day);
    for(const slot of [4,2,3,1,0]){
      const id=A.bookQueue(s,mock,NOW).item.id;
      assert.equal(id,'intro-business/m67703/'+slot);
      assert.ok(A.bookGrade(s,mock,id,3,NOW));
    }
  } finally {A.bookTiers=old;}
});

test('Cờ học trước và lịch ôn cũ không mở mục chưa đọc, kể cả khi nâng cấp',()=>{
  const s=user(), id='college-success/m79860/0', t=Date.parse('2027-01-01T16:59:00Z');
  assert.equal(s.road.previewCore,false);
  s.road.previewCore=true;
  s.road.bank={[id]:[t-4*day,3,5,1,3,1]};
  assert.equal(A.bookQueue(s,catalog,t).item,null);
  assert.equal(A.bookGrade(s,catalog,id,3,t),false);
  const r=A.normalizeState(s,t).state;
  assert.equal(r.road.previewCore,false);
  A.markBookRead(r,'college-success','m79860',true,t);
  assert.equal(A.bookQueue(r,catalog,t).item,null);
  assert.equal(A.bookQueue(r,catalog,t+60000).item.id,id);
  A.markBookRead(r,'college-success','m79860',false,t+60000);
  assert.equal(A.bookQueue(r,catalog,t+day).due,0);
  assert.ok(r.road.bank[id]);
});
test('600 thẻ ưu tiên vẫn phải thuộc mục đã đọc, nhường thẻ đến hạn',()=>{
  const ids=JSON.parse(blocks.html.split('id="atlas-month" type="application/json">')[1].split('</script>')[0]);
  assert.equal(ids.length,600);
  assert.equal(new Set(ids).size,600);
  for(const id of ids){
    const [course,m,i]=id.split('/');
    assert.match(tiers[course][m][i],/^[Aa]$/);
  }
  const s=user();
  A.monthCards=Object.fromEntries(ids.map(id=>[id,true]));
  try{
    A.markBookRead(s,'intro-business','m67630',true,NOW-day);
    const q=()=>A.bookQueue(s,catalog,NOW);
    assert.equal(q().item.key,'intro-business/m67630');
    s.road.previewCore=false;
    const read=q().item.id;
    assert.ok(A.bookGrade(s,catalog,read,1,NOW));
    A.markBookRead(s,'college-success','m79860',true,NOW-day);
    assert.ok(A.monthCards[q().item.id]);
    assert.equal(A.bookQueue(s,catalog,NOW+day).item.id,read);
  }finally{delete A.monthCards;}
});
