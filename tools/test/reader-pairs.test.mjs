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
