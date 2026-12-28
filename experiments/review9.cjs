const {chromium}=require('playwright'),fs=require('fs'),assert=require('node:assert');
const url='https://qtfyreg23.github.io/AdaIR-Project/';
(async()=>{
 const browser=await chromium.launch({executablePath:'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',headless:true,args:['--disable-gpu']});
 try{
 const report={url,browser:browser.version(),devices:[]};
 for(const [w,h,mobile] of [[1366,768,false],[768,1024,true],[390,844,true]]){
 const p=await browser.newPage({viewport:{width:w,height:h},isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce'});
 const errs=[];p.on('pageerror',e=>errs.push(e.message));
 p.on('response',r=>{if(r.status()>=400)errs.push(r.status()+r.url())});
 const res=await p.goto(url,{timeout:60000});
 assert(res.ok());
 await p.waitForSelector('#reel',{state:'attached'});
 await p.evaluate(()=>Promise.all(['cleaned','degraded'].map(id=>document.getElementById(id).decode())));
 const data=await p.evaluate(()=>{const r=performance.getEntriesByType('resource');return {w:innerWidth,h:innerHeight,bytes:r.reduce((s,e)=>s+e.transferSize,0),requests:r.length,initialVideo:r.filter(e=>e.name.endsWith('.mp4')).length,heroReady:Math.round(performance.now()),overflow:document.documentElement.scrollWidth-innerWidth}});
 console.log(data);assert.equal(data.overflow,0);assert.equal(data.initialVideo,0);
 if(mobile){
 await p.tap('#menu');await p.tap('#resultsToggle');await p.tap('nav a[href="#paired"]');await p.tap('#pairNext');
 assert.equal(await p.inputValue('#matchScene'),'210088');
 await p.evaluate(()=>window.scrollTo(0,0));await p.tap('header .paper');await p.tap('#chapters button:nth-child(5)');
 await p.waitForFunction(()=>reel.currentTime>43.15&&!reel.paused);
 data.seek=await p.evaluate(()=>{reel.pause();return reel.currentTime});
 }else{
 await p.click('header .paper');await p.click('#chapters button:first-child');
 await p.waitForFunction(()=>reel.ended,null,{timeout:125000});
 data.film=await p.evaluate(()=>{const q=reel.getVideoPlaybackQuality();return {duration:reel.duration,width:reel.videoWidth,height:reel.videoHeight,frames:q.totalVideoFrames,dropped:q.droppedVideoFrames,error:reel.error?.message||null}});
 console.log(data.film);assert.equal(data.film.duration,60);assert.equal(data.film.error,null);
 for(let i=1;i<=7;i++){
 await p.click('#chapters button:nth-child('+i+')');await p.waitForFunction(i=>!reel.seeking&&reel.readyState>=2&&document.querySelector('#chapters button:nth-child('+i+')').getAttribute('aria-current')==='true',i);await p.evaluate(()=>reel.pause());
 }
 }
 assert.deepEqual(errs,[]);report.devices.push(data);await p.close();
 }
 fs.writeFileSync('results/phase9/playback.json',JSON.stringify(report,null,2));console.log('Device and playback review passed');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
