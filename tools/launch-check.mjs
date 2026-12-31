// Run locally with Playwright. Simulated sessions, no account or backend required.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const site='https://atlas.invalid/next.html';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH || undefined});
try {
 for(const width of [320,390,768,1366]){
  const p=await browser.newPage({viewport:{width,height:844}});
  p.setDefaultTimeout(6500);
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/*',route=>{
    const url=new URL(route.request().url()),f=path.resolve(root,'.'+url.pathname);
    if(url.origin!=='https://atlas.invalid'||!f.startsWith(root)||!fs.existsSync(f)||!fs.statSync(f).isFile())return route.abort();
    return route.fulfill({path:f});
  });
  const click=t=>p.getByText(t,{exact:true}).first().click();
  await p.goto(site+'#/demo');
  await click('Che hình và thử nhớ');await click('Lật thẻ');await click('Thử áp dụng');
  assert.equal(await p.evaluate(()=>UI.state==null),true);
  await p.goto(site);await click('Bắt đầu học');
  await p.getByText('Thiết lập lộ trình',{exact:true}).first().waitFor();
  assert.equal(await p.locator('.seg [aria-pressed=true]').first().innerText(),'60 phút');
  if(width===320)await click('30 phút');
  await click('Bắt đầu học');
  if(width===320){
   await p.locator('.study-actions a').waitFor();
   assert.equal(await p.evaluate(()=>UI.state.road.active),false);
  }else{
   await p.locator('button.dial').waitFor();
   await p.reload();await p.locator('button.dial').waitFor();
   assert(await p.evaluate(()=>UI.state.road.active && UI.state.road.count===0 && UI.state.profile.minutesPerDay===60));
   await p.waitForTimeout(450);
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width);
   await p.goto(site+'#/progress');
   await p.getByText('Nhớ được sau bao lâu?',{exact:true}).waitFor();
  }
  if(width===390){
    await p.waitForTimeout(750);
    await p.evaluate(()=>{
      UI.auth.keep({token:'session-test',email:'student@example.invalid',expires_at:Date.now()+60000});
      UI.state.road.notes['0']='local note';
      window.calls=[];
      UI.api.send=(method,path,body,cb)=>{
        calls.push(method);
        if(method==='GET')cb(200,{rev:0});
        else window.finish=()=>cb(200,{rev:1});
      };
      UI.sync.run('manual');
    });
    await click('Để sau');
    await p.evaluate(()=>UI.sync.run('focus'));
    assert.deepEqual(await p.evaluate(()=>calls),['GET']);
    await p.evaluate(()=>UI.sync.run('manual'));
    await click('Gửi bản của tôi');
    const dirty=await p.evaluate(()=>{
      UI.mutate(s=>{s.road.notes['0']='edited while sending';},{immediate:true});
      finish();return ATLAS.readSyncMeta(UI.store.get(ATLAS.KEYS.sync)).dirty;
    });
    assert.equal(dirty,true);
    assert.deepEqual(await p.evaluate(()=>calls),['GET','GET','PUT']);
  }
  assert.deepEqual(errors,[]);await p.close();console.log(width,'OK');
 }
}finally{await browser.close();}
