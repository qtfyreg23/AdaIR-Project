const {chromium}=require('playwright'),path=require('path'),{pathToFileURL}=require('url'),assert=require('node:assert'),sharp=require('sharp'),fs=require('fs');
(async()=>{
const live=process.argv.includes('--live');
const dir=path.resolve(__dirname,'../results/phase9',live?'live':'local');fs.mkdirSync(dir,{recursive:true});
const executablePath=process.env.BROWSER_PATH||(process.platform==='win32'?'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe':undefined);
const browser=await chromium.launch({executablePath,headless:true,args:['--disable-gpu']});
try{
const p=await browser.newPage({viewport:{width:1440,height:1000},reducedMotion:'reduce'});
p.setDefaultTimeout(live?60000:4500);
const errors=[];
for(const ev of ['pageerror','requestfailed'])p.on(ev,e=>{
 if(ev==='requestfailed' && e.failure()?.errorText==='net::ERR_ABORTED')return;
 errors.push(ev==='pageerror'?e.stack:e.url());console.error(errors.at(-1))});
p.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())});
const response=await p.goto(live?'https://qtfyreg23.github.io/AdaIR-Project/':pathToFileURL(path.resolve(__dirname,'../index.html')).href);
assert(response.ok(),response.status()+' '+response.url());
await p.evaluate(()=>Promise.all([$('cleaned').decode(),$('degraded').decode()]));
console.log('Loaded',p.url(),await p.title());
async function snap(key,width=850){
 if(['paired','pair-mobile','residual','split','gate','gate-mobile'].includes(key))
  await p.evaluate(key=>Promise.all([...document.querySelectorAll(key.startsWith('gate')||key==='split'?'#frames img':'#matchGrid img')].map(im=>im.decode())),key);
 await p.waitForTimeout(250);
 const file=path.join(dir,key+'.png');
 await p.screenshot({path:file});await sharp(file).resize(width).toFile(path.join(dir,key+'-small.png'));
}
await snap('desktop');
await checkWidth(1366,768);
console.log(await p.evaluate(()=>['stageImg','bar'].map(id=>$(id).getBoundingClientRect().top)));
assert((await p.locator('#bar b').boundingBox()).y<720);
await snap('laptop');
console.log('Initial page',await p.evaluate(()=>[performance.getEntriesByType('resource').length,performance.getEntriesByType('resource').reduce((t,r)=>t+r.transferSize,0),$('reel').readyState]));
await p.click('header .paper');await snap('tour');
await p.click('#chapters button:nth-child(4)');
await p.waitForFunction(()=>$('reel').currentTime>36.1&&!$('reel').paused);
await p.evaluate(()=>$('reel').pause());
assert.deepEqual(await p.evaluate(()=>[$('reel').videoWidth,$('reel').videoHeight,$('reel').duration]),[1920,1080,60]);
await p.evaluate(()=>$('denseProbe').scrollIntoView());await snap('sweep');
await p.focus('#sweepIndex');await p.keyboard.press('ArrowLeft');
assert((await p.innerText('#sweepValues')).includes('0 bins'));
await p.keyboard.press('ArrowRight');assert((await p.innerText('#sweepValues')).includes('88.71%'));
for(const id of ['overview','results','lab']){
 await p.evaluate(id=>$(id).scrollIntoView(),id);await snap(id+'-wide');
}
await p.click('#compareMode button:last-child');
assert((await p.innerText('#replica')).includes('0.845'));
await p.click('#compareMode button:first-child');
assert((await p.innerText('#replica')).includes('31.34'));
for(let i=0;i<3;i++){
 await p.locator('#scaleStrip button').nth(i).click();
 assert.equal(await p.evaluate(()=>current.size),(i+1)*256);
}
await p.click('#storyDark');
assert((await p.innerText('#stressCaption')).includes('669'));
for(const w of [320,375,390,768,806,960,1024,1081]){await checkWidth(w,850);assert((await p.locator('header').boundingBox()).height<79)}
await p.evaluate(()=>window.scrollTo(0,0));
if(live&&!process.argv.includes('--ui-only')){
 const crypto=require('crypto');
 const root=path.resolve(__dirname,'..');
 const files=require('child_process').execFileSync('git',['ls-files'],{cwd:root,encoding:'utf8'}).trim().split(/\r?\n/).filter(x=>!x.startsWith('.')&&!x.startsWith('experiments/')&&x!=='README.md');
 const digest=b=>crypto.createHash('sha256').update(b).digest('hex');
 const expected=files.map(f=>[f,digest(fs.readFileSync(path.join(root,f)))]);
 await p.exposeFunction('reportBatch',n=>console.log('Verified',n));
 const failures=await p.evaluate(async list=>{
  let done=0;const bad=[];
  async function worker(){
   while(list.length){
    const [f,hash]=list.shift();
    for(let i=0;i<3;i++){
     try{
      const res=await fetch(f,{signal:AbortSignal.timeout(35000),cache:i?'reload':'default'});
      if(!res.ok)throw Error(res.status);
      const buf=await res.arrayBuffer();
      const sum=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',buf)),x=>x.toString(16).padStart(2,'0')).join('');
      if(sum!==hash)throw Error('content mismatch');
      if(/\.(webp|png)$/.test(f)){const im=await createImageBitmap(new Blob([buf]));im.close()}
      break;
     }catch(e){if(i===2)bad.push([f,e.message])}
    }
    if(++done%100===0)await window.reportBatch(done);
   }
  }
  await Promise.all(Array.from({length:10},worker));return bad;
 },expected);
 fs.writeFileSync(path.join(dir,'assets.json'),JSON.stringify({total:files.length,failures},null,2));
 assert.deepEqual(failures,[]);
}
async function checkWidth(width,height){
 await p.setViewportSize({width,height});await p.waitForTimeout(100);
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow '+width);
}
await checkWidth(390,844);await snap('mobile',360);
await p.evaluate(()=>$('filmTour').scrollIntoView());await snap('tour-mobile',360);
await p.evaluate(()=>$('denseProbe').scrollIntoView());await snap('sweep-mobile',360);
await p.evaluate(()=>{$('methodSteps').children[3].click();document.querySelector('.studio').scrollIntoView()});await snap('gate-mobile',360);
await p.evaluate(()=>$('paired').scrollIntoView());await snap('pair-mobile',360);
await p.evaluate(()=>$('results').scrollIntoView());await snap('mobile-table',360);
assert.equal(await p.locator('.pairRow .paired').first().isVisible(),false);
for(const id of ['overview','lab']){
 await p.evaluate(id=>$(id).scrollIntoView(),id);await snap('mobile-'+id,360);
}
await p.click('#menu');await p.click('#nav a[href="#method"]');await snap('method-mobile',360);
await checkWidth(768,960);await checkWidth(1280,850);
await p.evaluate(()=>$('method').scrollIntoView());await snap('method');
await p.evaluate(()=>document.querySelector('.studio').scrollIntoView());await snap('gate');
await p.evaluate(async()=>{
 for(const key of Object.keys(GATES)){
  $('walkScene').value=key;$('walkScene').onchange();
  for(let i=0;i<5;i++){
   $('methodSteps').children[i].click();
   await Promise.all([...$('frames').querySelectorAll('img')].map(el=>el.decode()));
   if(i===3&&$('channels').childElementCount!==96)throw Error(key);
  }
 }
 $('walkScene').selectedIndex=0;$('methodSteps').children[1].click();
});
await snap('split');
await p.click('#toTrace');assert.equal(await p.evaluate(()=>current.size),512);
await p.evaluate(()=>$('paired').scrollIntoView());await snap('paired');
const rect=await p.locator('.reveal').first().boundingBox();
await p.mouse.move(rect.x+rect.width*.5,rect.y+120);await p.mouse.down();
await p.mouse.move(rect.x+rect.width*.68,rect.y+120,{steps:5});await p.mouse.up();
assert.equal(await p.inputValue('#pairedWipe'),'68');
await p.evaluate(async()=>{
 for(let i=0;i<24;i++){
  for(let j=0;j<3;j++){
   $('pairMode').children[j].click();
   await Promise.all([...$('matchGrid').querySelectorAll('img')].map(im=>im.decode()));
  }
  $('pairNext').click();
 }
 $('pairMode').children[1].click();
});
await snap('residual');
await p.click('#pairWalk button:last-child');assert.equal(await p.inputValue('#walkScene'),'derain-rain-050-0');
await p.click('#methodSteps button:last-child');
if (!await p.locator('.arch[open]').count()) await p.click('.arch summary');
await p.locator('.diagram').scrollIntoViewIfNeeded();
await p.waitForFunction(()=>document.querySelector('.diagram').naturalWidth>0);
await p.locator('.diagram').evaluate(im=>im.decode());
await snap('architecture');
await p.click('.arch summary');
await p.click('#truth');await p.click('#detailsToggle');await p.click('#zoom');await p.click('#expand');await p.keyboard.press('Escape');
await p.focus('#wipe');await p.keyboard.press('ArrowRight');assert.equal(await p.inputValue('#wipe'),'476');
await p.evaluate(()=>$('demo').scrollIntoView());
const box=await p.locator('#wipe').boundingBox();
await p.mouse.move(box.x+box.width*.28,box.y+150);await p.mouse.wheel(0,-100);
await p.waitForFunction(()=>factor>3);
const before=await p.evaluate(()=>shift[0]);await p.mouse.down();await p.mouse.move(box.x+box.width*.34,box.y+150,{steps:5});await p.mouse.up();
assert((await p.evaluate(()=>shift[0]))>before);
await p.click('#resetView');assert.equal(await p.evaluate(()=>factor),1);
const session=await p.context().newCDPSession(p);
const touch=(type,delta)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:delta?[-1,1].map((v,i)=>({id:i+1,x:box.x+box.width*.5+v*delta,y:box.y+140})):[]});
await touch('touchStart',45);await touch('touchMove',75);await touch('touchMove',100);await touch('touchEnd');
assert(await p.evaluate(()=>factor>1.5),'pinch');
await p.click('#resetView');
await p.evaluate(async()=>{
 for(const b of $('tasks').children){
 b.click();
 for(let i=0;i<5;i++){
 $('film').children[i].click();await $('cleaned').decode();await $('degraded').decode();$('truth').click();await $('degraded').decode();
 }
 }
 $('tasks').firstChild.click();$('follow').click();
});
await p.waitForFunction(()=>!!freq);await snap('lab');
await p.evaluate(async()=>{
 for(const c of cases){
  showTask(c.task,c.id,levels(c));
  for(let j=0;j<3;j++){
   $('stage').children[j].click();
   await Promise.all(['spectrum','high','low'].map(k=>$(k).decode()));
  }
  for(let tries=0;!freq&&tries<1500;tries++)await new Promise(resolve=>setTimeout(resolve,20));
  if(!freq||$('fftScene').value!==c.scene||$('err').textContent.includes('Could not'))throw Error(c.scene);
 }
 $('follow').click();
});
await p.evaluate(()=>$('fft').scrollIntoView());await snap('fft');
const magBox=await p.locator('#mag').boundingBox();
await p.mouse.click(magBox.x+magBox.width*.75,magBox.y+magBox.height*.625);
assert(Math.abs(Number(await p.inputValue('#rx'))-64)<=1);
assert(Math.abs(Number(await p.inputValue('#ry'))-32)<=1);
const energy=await p.innerText('#energy');
await p.focus('#rx');await p.keyboard.press('Home');
await p.focus('#ry');await p.keyboard.press('Home');
assert.notEqual(await p.innerText('#energy'),energy);
assert(Number((await p.innerText('#err')).split(' = ')[1])<1e-8);
for(const id of ['tableMode','stage','metric','chartLevels','failureTabs','examples','presets']){
 const buttons=p.locator('#'+id+' button');assert(await buttons.count(),id);
 for(let j=0;j<await buttons.count();j++)await buttons.nth(j).evaluate(b=>b.click());
}
await p.evaluate(()=>$('results').scrollIntoView());await snap('results');
await p.evaluate(()=>$('chart').scrollIntoView());await snap('robustness');
assert((await p.innerText('#noisePreview')).includes('σ 75'));
await p.click('#inspectNoise');
assert.equal(await p.evaluate(()=>current.sigma),75);
await p.evaluate(()=>$('pair').click());
assert.equal(await p.evaluate(()=>current.id),'227092');
await p.evaluate(()=>$('pair').click());
assert.equal(await p.evaluate(()=>current.id),'rain-050');
await p.evaluate(()=>$('size').click());
assert.equal(await p.evaluate(()=>current.size),768);
await p.evaluate(()=>$('tableMode').firstElementChild.click());
assert.equal(await p.locator('#bench tbody tr').count(),5);
assert(!(await p.innerText('#bench')).includes('NaN'));
await p.click('#copy');
await p.waitForFunction(()=>$('copy').textContent.includes('Copied'));
const [csv]=await Promise.all([p.waitForEvent('download'),p.click('a[href="per-image.csv"]')]);
assert.equal(csv.suggestedFilename(),'per-image.csv');
assert.equal(await csv.failure(),null);
await p.emulateMedia({reducedMotion:'no-preference'});
await p.evaluate(()=>{$('playSteps').click();$('auto').click()});
await p.waitForTimeout(250);
assert.notEqual(await p.inputValue('#wipe'),'475');
await p.evaluate(()=>{$('playSteps').click();$('auto').click()});
console.log(await p.evaluate(()=>[$('bench').innerText,$('err').textContent,$('failureText').textContent,document.querySelectorAll('section section').length]));
for(const width of [320,375,810,1024])await checkWidth(width,900);
if(!live||await p.locator('#gains').count()){
 await p.emulateMedia({reducedMotion:'reduce'});
 assert.equal(await p.getAttribute('html','lang'),'en');
 const summary=(await p.innerText('#gainSummary')).replaceAll(',','').match(/\d+/g);
 assert.deepEqual(summary.map(Number),[1769,1794,25,22,20,17]);
 assert.match(await p.innerText('#gainAvailability'),/25 demo images and 4 of the 25/);
 const rain=p.locator('#gainPlot .gain-row[data-task="derain"]');
 const rainCount=async()=>(await rain.locator('.gain-count').textContent()).replace(/\s/g,'');
 assert.equal(await p.locator('#gainPlot .gain-row').count(),5);
 assert.equal(await rainCount(),'99/100');
 assert.match(await rain.locator('.gain-median').textContent(),/\+12\.71/);
 assert.equal(await p.inputValue('#gainImage'),'derain/rain-024');
 const scores=await p.innerText('#gainScores');
 assert.match(scores,/[-−]0\.90/);
 assert.match(scores,/\+0\.1027/);
 for(const width of [390,1440]){
  await checkWidth(width,900);
  await p.evaluate(()=>$('gains').scrollIntoView());
  await p.evaluate(()=>Promise.all([...$('gainPreview').querySelectorAll('img')].map(im=>im.decode())));
  assert((await p.locator('.gain-row[data-task="deblur"]').boundingBox()).height<120);
  if(width===1440){
   const box=await p.locator('#gains').boundingBox();
   assert(box.y>=0&&box.y+box.height<=900,'The full chart and inspector should fit in one viewport');
   await snap('gains');
  }else await p.locator('#gains').screenshot({path:path.join(dir,'gains-mobile.png')});
 }
 await p.focus('#gainNext');await p.keyboard.press('Enter');
 assert.notEqual(await p.inputValue('#gainImage'),'derain/rain-024');
 await p.click('#gainPrev');
 const scopes={all:1794,drops:25,saved:29,enhance:15,denoise_25:68,derain:100,dehaze:500,deblur:1111};
 for(const metric of ['ssim','psnr_db']){
  await p.click('#gainMode [data-metric="'+metric+'"]');
  assert.equal(await p.inputValue('#gainImage'),'derain/rain-024');
  assert.equal(await rainCount(),metric==='ssim'?'100/100':'99/100');
  for(const [scope,n] of Object.entries(scopes)){
   await p.selectOption('#gainScope',scope);
   const result=await p.evaluate(({scope,metric})=>{
    const key=r=>r.task+'/'+r.id;
    const saved=new Set([...SAMPLES,...FAILURES].map(key));
    const expected=IMAGE_SCORES.filter(r=>scope==='all'||r.task===scope||
     (scope==='saved'&&saved.has(key(r)))||(scope==='drops'&&(r.gain_psnr_db<0||r.gain_ssim<0)));
    expected.sort((a,b)=>a['gain_'+metric]-b['gain_'+metric]);
    const opts=$('gainImage').options;
    const ordered=expected.every((r,i)=>opts[i]?.value===key(r));
    const bins=[...$('gainPlot').querySelectorAll('.gain-bin')];
    const sum=name=>bins.reduce((total,b)=>total+Number(b.dataset[name]),0);
    return [opts.length,expected.length,ordered,sum('count'),sum('matches')];
   },{scope,metric});
   assert.deepEqual(result,[n,n,true,1794,n],metric+' '+scope);
  }
  await p.selectOption('#gainImage',{index:0});
  assert.equal(await p.inputValue('#gainImage'),'deblur/GOPR0410_11_00-000141');
  assert(await p.isHidden('#gainLink'));
  assert.equal(await p.locator('#gainPreview img').count(),0);
  await p.selectOption('#gainScope','drops');
  const bars=p.locator('#gainPlot .gain-bin');
  const bin=await bars.evaluateAll(nodes=>nodes.findIndex(b=>Number(b.dataset.matches)>1));
  assert(bin>=0,'Expected multiple drops in at least one bin');
  const shared=bars.nth(bin);
  await shared.click();
  const first=await p.inputValue('#gainImage');
  await shared.click();
  assert.notEqual(await p.inputValue('#gainImage'),first);
  assert.equal(await p.inputValue('#gainScope'),'drops');
  await rain.locator('.gain-bin[data-matches="1"]').click();
  assert.equal(await p.inputValue('#gainImage'),'derain/rain-024');
  assert.equal(await rain.locator('.gain-bin.selected').count(),1);
 }
 await p.selectOption('#gainImage','dehaze/0093_0.8_0.08');
 assert.equal(await p.getAttribute('#gainLink','href'),'#limits');
 await p.click('#gainLink');
 assert.equal(await p.innerText('#failureTabs [aria-pressed="true"]'),'0093_0.8_0.08');
 await p.selectOption('#gainScope','saved');
 await p.selectOption('#gainImage','deblur/GOPR0384_11_00-000001');
 assert.equal(await p.getAttribute('#gainLink','href'),'#demo');
 assert.equal(await p.locator('#gainPreview img').count(),3);
 await checkWidth(320,900);
 await checkWidth(1024,900);
 await p.click('#gainLink');
 assert((await p.innerText('#origin')).includes('GOPR0384_11_00-000001'));
}
await p.evaluate(async()=>{
 const grid=document.createElement('div');grid.id='review';grid.style='display:grid;grid-template-columns:repeat(5,1fr);width:850px';
 document.body.append(grid);
 for(const d of SAMPLES){
  const f=document.createElement('figure');f.innerHTML='<img style="height:95px;object-fit:contain" src="'+d.thumb+'">'+sceneTitle(d.id).split(' · ')[0];grid.append(f);
 }
 await Promise.all([...grid.querySelectorAll('img')].map(i=>i.decode()));
});
await p.locator('#review').screenshot({path:path.join(dir,'samples-small.png')});
assert.deepEqual(errors,[]);
fs.writeFileSync(path.join(dir,'checks.json'),JSON.stringify({url:response.url(),time:new Date().toISOString(),browser:browser.version(),errors,passed:true},null,2));
console.log('Passed');
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
