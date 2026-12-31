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
  assert.equal(A.roadStatus(r,t).left,45);
  for(let i=0;i<9;i++) A.roadNext(r,t);
  assert.equal(r.count,1);
  assert.equal(A.roadStatus(r,t).rest,true);
  assert.equal(A.roadStatus(r,t+60000).left,60);
  assert.equal(A.roadStatus(r,t+864000000).day,1);
  for(let d=1;d<364;d++)for(let j=0;j<6;j++) A.roadNext(r,t+d*86400000);
  assert.equal(A.roadStatus(r,t+365*86400000).end,true);
  assert.equal(A.roadStatus(r,t+365*86400000).week,51);
});

test('Ôn đúng ngày VN, chỉ tính buổi đã học và không ghi điểm hai lần',()=>{
  const s=A.emptyState(NOW),r=s.road,t=Date.parse('2027-01-01T16:59:00Z');
  r.active=true;
  for(let i=0;i<6;i++) A.roadNext(r,t);
  assert.equal(A.roadDue(r,t).length,0);
  assert.equal(A.roadQueue(r,t)[0].due,'2027-01-02');
  const next=t+60000;
  assert.equal(A.roadDue(r,next).length,1);
  assert.equal(A.roadGrade(r,0,0,next),false);
  assert.equal(A.roadGrade(r,1,4,next),false);
  assert.ok(A.roadGrade(r,0,3,next));
  assert.equal(A.roadGrade(r,0,4,next),false);
  assert.equal(A.roadQueue(r,next)[0].inDays,3);
  const restored=A.normalizeState(s,next).state.road;
  assert.equal(restored.memory[0].s,3.173);
  assert.equal(restored.clock.done,1);
  assert.equal(A.roadDue(restored,next+2*86400000).length,0);
  assert.ok(A.roadGrade(restored,0,1,next+3*86400000));
  assert.equal(restored.memory[0].interval,1);
  assert.equal(restored.memory[0].reps,2);
});
test('FSRS tăng khoảng ôn theo mức nhớ và thời gian thực đã trôi qua',()=>{
  const c=A.roadPrediction(null,3,NOW);
  const intervals=[1,2,3,4].map(g=>A.roadPrediction(c,g,NOW+3*86400000).interval);
  assert.equal(intervals[0],1);
  assert.ok(intervals.every((x,i)=>!i || x>intervals[i-1]));
  assert.ok(A.roadPrediction(c,3,NOW+7*86400000).s>A.roadPrediction(c,3,NOW+86400000).s);
});
test('Ngân sách chung 60 phút, phần ôn tăng khi tồn đọng, lưu bước qua nửa đêm',()=>{
  const s=A.emptyState(NOW),r=s.road,t=Date.parse('2027-01-01T16:59:00Z');
  r.active=true;
  for(let n=0;n<=364;n++) {
    r.count=n;
    const plan=A.roadPlan(r,t);
    assert.equal(plan.reduce((a,b)=>a+b),60);
    assert.equal(plan[0],Math.max(15,Math.min(35,2*n)));
  }
  assert.equal(A.roadDue(r,t).length,364);
  r.count=50;r.step=2;
  A.roadSpend(r,t-1200000,t,true);
  A.roadSpend(r,t-2700000,t,false);
  const saved=A.normalizeState(s,t).state.road;
  assert.equal(saved.clock.used,3600000);
  assert.equal(saved.clock.reviewed,1200000);
  assert.equal(A.roadGrade(saved,0,3,t),false);
  A.roadNext(saved,t);
  assert.equal(saved.step,2);
  A.roadSpend(saved,t,t+61000,false);
  assert.equal(saved.clock.used,1000);
  assert.equal(saved.clock.reviewed,0);
  A.roadNext(saved,t+61000);
  assert.equal(saved.step,3);
});
test('Nâng cấp lộ trình cũ giữ sổ tay và tự tạo lịch, loại thẻ hỏng',()=>{
  const s=A.emptyState(NOW);
  s.road={active:true,count:2,step:3,last:'',notes:{0:'Điểm dừng'}};
  const r=A.normalizeState(s,NOW).state.road;
  assert.equal(r.notes[0],'Điểm dừng');
  assert.equal(A.roadDue(r,NOW).length,2);
  s.road.memory={0:{last:'bad'},9:A.roadPrediction(null,3,NOW)};
  assert.equal(Object.keys(A.normalizeState(s,NOW).state.road.memory).length,0);
});
test('Gộp 52 kỳ tuần, 12 tháng, 4 quý và một bài cuối năm trong 60 phút',()=>{
  const exams=Array.from({length:364},(_,i)=>A.roadExam(i)).filter(Boolean);
  assert.equal(exams.length,52);
  assert.deepEqual(exams.filter(e=>e.month).map(e=>e.week),[4,8,13,17,21,26,30,34,39,43,47,52]);
  assert.deepEqual(exams.filter(e=>e.quarter).map(e=>e.week),[13,26,39,52]);
  assert.equal(exams.filter(e=>e.year).length,1);
  assert.ok(exams[51].year);
  assert.equal(A.roadExam(370),null);
  for(let i=15;i<=35;i++)assert.equal(A.examMinutes(i).reduce((a,b)=>a+b),60);
});
test('Giữ điểm tự chấm và bài dở khi tải lại, loại điểm sai và tuần tương lai',()=>{
  const s=A.emptyState(NOW);
  s.road.count=27;
  s.road.checks={1:'1001',2:'hello',4:'11--',5:'1111'};
  const r=A.normalizeState(s,NOW).state.road;
  assert.deepEqual({...r.checks},{1:'1001',4:'11--'});
});
test('Buổi đầu học đủ 60 phút trước lần ôn đầu tiên theo ngày Việt Nam',()=>{
  const r=A.emptyState(NOW).road;
  r.active=true;
  const t=Date.parse('2027-01-01T16:59:00Z');
  assert.deepEqual(Array.from(A.roadPlan(r,t)),[15,25,5,5,5,5]);
  for(let step=0;step<6;step++){
    assert.equal(A.beforeFirstRecall(r,t),true);
    assert.equal(A.roadDue(r,t).length,0);
    A.roadNext(r,t);
  }
  assert.equal(A.beforeFirstRecall(r,t),true);
  assert.equal(A.roadDue(r,t).length,0);
  assert.equal(A.beforeFirstRecall(r,t+60000),false);
  assert.equal(A.roadDue(r,t+60000)[0].id,0);
});
test('364 buổi, kể cả nghỉ và học dở, không ôn trước khi học và không vượt 60 phút',()=>{
  const s=A.emptyState(NOW), r=s.road;
  r.active=true;
  let t=NOW, exams=0;
  for(let i=0;i<364;i++){
    t+=(i%15===0?4:1)*86400000;
    const exam=A.roadExam(i);
    if(exam){
      exams++;
      assert.equal(exam.week,Math.floor(i/7)+1);
      for(const w of A.examWeeks(r,exam))assert.ok(w>=0 && w*7+6<i);
    }
    const due=A.roadDue(r,t);
    assert.ok(due.every(x=>x.id<i));
    assert.equal(A.roadGrade(r,i,3,t),false);
    if(due.length)assert.ok(A.roadGrade(r,due[0].id,3,t));
    const plan=A.bookQueue(s,{},t).plan;
    assert.equal((exam?A.examMinutes(plan[0]):plan).reduce((a,b)=>a+b),60);
    for(let j=0;j<6;j++){
      if(j===2 && i%11===0){
        const end=t+3600000;
        A.roadSpend(r,t,end,false);
        assert.equal(r.clock.used,3600000);
        A.roadNext(r,end);
        assert.equal(r.step,2);
        t+=86400000;
        assert.equal(A.roadClock(r,t).used,0);
        assert.equal(A.roadQueue(r,t).length,i);
      }
      A.roadNext(r,t);
    }
    assert.equal(r.count,i+1);
    assert.ok(!A.roadDue(r,t).some(x=>x.id===i));
    assert.equal(A.roadStatus(r,t).rest,true);
  }
  assert.equal(exams,52);
  assert.equal(A.roadStatus(r,t+86400000).end,true);
});
test('20 bài đọc tại chỗ ghép đủ câu Việt–Anh, có nguồn và ghi công',()=>{
  const html=readBlocks().html;
  const block=id=>JSON.parse(html.split('id="'+id+'" type="application/json">')[1].split('</script>')[0]);
  const topics=block('atlas-road-data'), readings=block('atlas-readings');
  assert.equal(Object.keys(readings).length,20);
  topics.forEach(([url],i)=>{
    const entry=readings[i+1];
    if(!url.startsWith('https://'))return assert.equal(entry,undefined);
    assert.ok(entry.credit && entry.title && entry.pairs.length>=5);
    assert.equal(entry.kind,entry.n?'excerpt':'summary');
    assert.ok(entry.n>=0 && entry.n<entry.pairs.length);
    for(const pair of entry.pairs){
      assert.equal(pair.length,2);
      assert.ok(pair.every(x=>typeof x==='string' && x.trim().length && !x.includes('�')));
    }
    if(new URL(url).hostname==='openstax.org'){
      assert.equal(entry.license,'by-nc-sa');
      assert.equal(entry.access,url.split('/pages/')[0]+'/pages/1-introduction');
    }
  });
  assert.equal(topics[23][0],'https://www.gutenberg.org/ebooks/996');
  assert.match(readings[24].pairs[2][1],/windmills/);
  assert.ok(fs.existsSync(path.join(ROOT,'content/illustrations/met-436535.jpg')));
});

test('Thống kê nhớ theo khoảng cách giữa hai lần chấm, không suy đoán từ lượt xem',()=>{
 const s=A.emptyState(NOW),r=s.road;
 r.active=true;r.count=6;r.last=A.vnDay(NOW-86400000);
 [6,7,29,30,89,90].forEach((n,i)=>{
   r.memory[i]={last:A.vnIso(NOW-n*86400000),s:1,d:5,interval:1,grade:3,reps:1};
   assert.equal(A.roadGrade(r,i,i%2?1:3,NOW),true);
   assert.equal(A.roadGrade(r,i,3,NOW),false);
 });
 assert.deepEqual(JSON.parse(JSON.stringify(A.normalizeState(s,NOW).state.road.recallStats)),{'7':[1,2],'30':[1,2],'90':[0,1]});
 r.recallStats={'7':[5,1],'30':[1,0],'90':[1,2]};
 assert.deepEqual(Object.keys(A.normalizeState(s,NOW).state.road.recallStats),['90']);
});

test('Tiến độ chỉ có trong lộ trình vẫn được bảo vệ khi nhận bản trên máy chủ',()=>{
 for(const patch of [{count:1},{step:2},{notes:{0:'Ghi chú'}},{clock:{used:100}},{bank:{a:[1]}}]){
  const s=A.emptyState(NOW);Object.assign(s.road,patch);
  assert.equal(A.syncDecide({email:'',rev:0},'a@example.org',2,A.stateWeight(s)),'conflict');
 }
});
