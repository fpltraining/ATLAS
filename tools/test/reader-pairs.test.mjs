import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {loadCore,ROOT,plain} from './helpers.mjs';
const {A}=loadCore();
test('Business Ethics · tách điều khoản giấy phép thành bốn cặp và giữ đủ nội dung',()=>{
  const book=JSON.parse(fs.readFileSync(path.join(ROOT,'books-vi/business-ethics/m68349.json'),'utf8'));
  const [en,vi]=Object.entries(book.vi).find(([s])=>s.startsWith('Business Ethics is licensed under'));
  const pairs=A.readerPairs(vi,en);
  assert.equal(pairs.length,4);
  assert.match(pairs[2][0],/^miễn là /);
  assert.match(pairs[2][1],/^as long as /);
  assert.equal(pairs.map(p=>p[0]).join(' '),vi);
  assert.equal(pairs.map(p=>p[1]).join(' '),en);
});
test('Đọc giáo trình xen cả câu ngắn, giữ số thập phân và ký hiệu',()=>{
  assert.deepEqual(plain(A.readerPairs('Giá 1,5. Xem ⟦0⟧.','Price 1.5. See ⟦0⟧.')),[['Giá 1,5.','Price 1.5.'],['Xem ⟦0⟧.','See ⟦0⟧.']]);
  assert.equal(A.readerPairs('Ý đầu. Ý sau.','One combined sentence.'),null);
  assert.equal(A.readerPairs('⟦0⟧ Ví dụ. Xem sau.','Example. See ⟦0⟧.'),null);
  assert.equal(A.readerPairs('Có thể dùng dữ liệu này, miễn là ghi đúng nguồn và không thay đổi các giá trị ⟦0⟧ trong bảng thống kê cùng chú thích bên dưới.','You may use the data ⟦0⟧, as long as you cite the source and preserve the values and notes in this table.'),null);
});
test('Giữ tên riêng, học hàm, chữ viết tắt và dấu đóng ngoặc kép',()=>{
  const pairs=A.readerPairs('TS. Linh nói “Đúng.” Đây là dữ liệu của Mỹ.','Dr. Linh said “Yes.” This is U.S. data.');
  assert.deepEqual(plain(pairs),[['TS. Linh nói “Đúng.”','Dr. Linh said “Yes.”'],['Đây là dữ liệu của Mỹ.','This is U.S. data.']]);
});
test('Tất cả giáo trình có bìa riêng và giữ đủ hai ngôn ngữ sau khi tách',()=>{
  const html=fs.readFileSync(path.join(ROOT,'next.html'),'utf8');
  const {courses}=JSON.parse(html.split('id="atlas-program" type="application/json">')[1].split('</script>')[0]);
  const covers=new Set();
  const norm=s=>s.trim().replace(/\s+/g,' ');
  for(const {id} of courses){
    const cover=fs.readFileSync(path.join(ROOT,'brand/covers',id+'.webp'));
    assert.equal(cover.toString('ascii',8,12),'WEBP',id);
    covers.add(cover.toString('base64'));
    const dir=path.join(ROOT,'books-vi',id);
    if(!fs.existsSync(dir))continue;
    for(const name of fs.readdirSync(dir).filter(n=>/^(toc|m\d+)\.json$/.test(n))){
      const pack=JSON.parse(fs.readFileSync(path.join(dir,name),'utf8'));
      for(const [en,vi] of Object.entries(pack.vi)){
        const pairs=A.readerPairs(vi,en);
        if(!pairs)continue;
        for(const [i,src] of [vi,en].entries()){
          assert.equal(norm(pairs.map(p=>p[i]).join(' ')),norm(src),id+'/'+name);
        }
      }
    }
  }
  assert.equal(covers.size,courses.length);
});
test('Lệch một câu không làm mất các cặp câu còn lại',()=>{
  const p=A.readerPairs('Mở sách. Nhìn hình. Tìm điểm khác biệt. Đóng sách ⟦0⟧.','Open the book. Look for differences in the picture. Close the book ⟦0⟧.');
  assert.deepEqual(plain(p),[['Mở sách.','Open the book.'],['Nhìn hình. Tìm điểm khác biệt.','Look for differences in the picture.'],['Đóng sách ⟦0⟧.','Close the book ⟦0⟧.']]);
});
test('20 bài mở rộng tách từng câu, 52 tuần đủ ý chính, vận dụng, câu hỏi và lời giải tiếng Anh',()=>{
  const html=fs.readFileSync(path.join(ROOT,'next.html'),'utf8');
  const block=id=>JSON.parse(html.split('id="'+id+'" type="application/json">')[1].split('</script>')[0]);
  const english=block('atlas-road-en');
  assert.equal(english.length,52);
  for(const row of english){
    assert.equal(row.length,4);
    assert.ok(row.every(s=>s.trim().length>0));
  }
  for(const entry of Object.values(block('atlas-readings'))){
    for(const pair of entry.pairs)for(const line of pair)assert.doesNotMatch(line,/[.?!]\s+[A-ZĐÀ-Ỹ]/u);
  }
});
