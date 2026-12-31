// Run from the repository root with Node and Playwright. Set EDGE_PATH to override the browser.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');

const root = path.resolve(__dirname, '..');
const output = path.join(root, 'results/mask-check');
const read = name => fs.readFileSync(path.join(root, name), 'utf8').replaceAll('\r\n', '\n');
const html = read('index.html');
const template = read('experiments/site.html');
const labStart = '<div class="hero"><div class="intro">\n';
const labEnd = '<section id="citation">';
const stress = html.slice(html.indexOf('<section id="tests">'), html.indexOf('<section id="emptyMask">'));
const body = html.slice(html.indexOf(labStart) + labStart.length, html.indexOf(labEnd));
const meters = html.match(/<small>Nonempty masks per block<\/small>(.*)<\/div><\/div>/)[1];
const rendered = template.replace('<!--MASK_COUNTS-->', meters)
  .replace('<!--STRESS_TESTS-->\n', () => stress)
  .replace('<!--EXPERIMENTS-->\n', () => body);
assert(rendered === html, 'Generated index.html differs from site.html');
assert(!/^(?:<<<<<<<|=======|>>>>>>>)/m.test(html));

async function main(){
  fs.mkdirSync(output, {recursive:true});
  const executablePath = process.env.EDGE_PATH || (process.platform === 'win32'
    ? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe' : undefined);
  const browser = await chromium.launch({executablePath, headless:true, args:['--disable-gpu']});
  try {
    const page = await browser.newPage({viewport:{width:1440, height:1000}, reducedMotion:'reduce', offline:true});
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('requestfailed', r => {if(r.failure()?.errorText!=='net::ERR_ABORTED')errors.push(r.url())});
    const text = id => page.locator('#'+id).textContent();
    const click = selector => page.locator(selector).click();
    const snapshot = async (id,name) => {
      const section = page.locator('#'+id);
      await section.evaluate(e => e.scrollIntoView({block:'start'}));
      if(id==='paper')await page.evaluate(()=>Promise.all([...document.querySelectorAll('#fig1Thumbs img')].map(img=>img.decode())));
      await page.mouse.move(1,1);
      await section.screenshot({path:path.join(output, name+'.png')});
    };
    await page.goto(pathToFileURL(path.join(root, 'index.html')).href);
    const chapters = ['demo','filmTour','overview','method','results','gains','limits',
      'paired','tests','emptyMask','lab','traces','fft','citation'];
    assert.deepEqual(await page.locator('#nav a:not([href="#forensicDash"])').evaluateAll(links => links.map(a => a.hash.slice(1))), chapters);
    assert.deepEqual(await page.locator('.chapter').evaluateAll(labels => labels.map(label =>
      [label.closest('[id]').id, label.textContent.slice(0,2)])),
      chapters.map((id,i) => [id, String(i+1).padStart(2,'0')]));
    assert.deepEqual(await page.locator('.studyFold[open]').evaluateAll(items => items.map(el => el.id)), ['archOverview', 'forensicDash']);
    assert.equal(await page.locator('#nav a[href="#emptyMask"]').count(), 1);
    assert.match(await page.innerText('#results h3'), /1,794/);
    assert.equal(await page.locator('.studioLinks a').count(),4);
    assert.equal(await page.locator('.eq math annotation').count(),12);
    const study = await page.evaluate(()=>({
      pairs:Object.values(SPECTRA.tasks).reduce((n,d)=>n+d.n,0),
      bandwidth:SPECTRA.tasks.deblur.half_energy.toFixed(3),
      natural:typeof NATURAL_MASKS==='undefined'?null:NATURAL_MASKS.summary,
      intervention:INTERVENTIONS.summary,
      groups:INTERVENTIONS.groups || [],
      missing:AUDIT.training.missing?.length,
      zero:AUDIT.training.zero?.length
    }));
    const int = n => n.toLocaleString('en-US');
    const coverage = await text('fig1Source');
    assert(coverage.includes(int(study.pairs)) && coverage.includes(study.bandwidth+'H'));
    assert.equal(await page.locator('#fig1Plot polyline').count(),5);
    if(study.missing!=null){
      assert.match(await text('deadTotal'),new RegExp(study.missing+' missing gradients'));
      assert.match(await text('deadTotal'),new RegExp(study.zero+' zero gradients'));
    }
    if(study.natural){
      assert.deepEqual(await page.locator('#naturalTable tbody tr').evaluateAll(rows=>
        rows.map(tr=>[...tr.cells].slice(1).map(td=>td.textContent))),
        study.natural.map(s=>[int(s.opened_any),int(s.n-s.opened_any),int(s.n),s.opened.map(int).join(' / ')]));
    }
    const runs = study.intervention.reduce((sum,s)=>sum+s.n,0);
    assert((await text('forceNote')).includes(int(runs)+' / 8,970'));
    assert.equal(await page.locator('#forceTable tbody tr').count(),study.intervention.length);
    console.log('Study counts', {spectra:study.pairs, natural:study.natural?.reduce((sum,s)=>sum+s.n,0), interventions:runs});

    for(const [label,width] of [['desktop',1440],['mobile',390]]){
      await page.setViewportSize({width,height:950});
      await snapshot('emptyMask','mask-'+label);
      await snapshot('paper','spectra-'+label);
      console.log(label,'mask section height',await page.locator('#emptyMask').evaluate(el=>el.offsetHeight));
    }
    await click('#radiusPresets button:first-child');
    assert.equal(await text('calcVerdict'),'All three masks are empty');
    await page.fill('#calcW','511');
    await page.fill('#calcH','512');
    assert.equal(await text('calcVerdict'),'All three masks are empty');
    await page.fill('#calcW','513');
    assert.match(await text('calcCrop'),/512 × 512/);
    assert.match(await text('maskWindows'),/4 bins/);
    await click('#fig1Mode button:last-child');
    await page.focus('#fig1Plot rect');
    await page.keyboard.press('End');
    assert.match(await page.innerText('#fig1Plot .tip'), /100.0%/);
    await click('#equations summary');
    await click('#eqSize button:last-child');
    assert.match(await text('eqNote'), /8 estimated bins/);
    await click('#force summary');
    const impact = page.locator('#maskImpact');
    const hasCounts = await page.evaluate(()=>INTERVENTIONS.meta.complete===true&&
      [...INTERVENTIONS.summary,...(INTERVENTIONS.groups||[])].every(s=>Number.isInteger(s.psnr_up)&&Number.isInteger(s.psnr_down)));
    assert.equal(await impact.isVisible(), hasCounts);
    const checkImpact = async (data,variant)=>{
      if(!hasCounts)return;
      assert.equal(await page.innerText('#impactVariant button[aria-pressed=true]'),variant);
      const expected=data.filter(s=>s.variant===variant);
      const values=await page.locator('#impactRows .impactValues').evaluateAll(rows=>
        rows.map(row=>[...row.children].map(c=>Number(c.textContent.replace(/[^0-9]/g,'')))));
      assert.deepEqual(values,expected.map(s=>[s.psnr_up,s.n-s.psnr_up-s.psnr_down,s.psnr_down]));
      assert(await impact.evaluate(el=>el.scrollWidth<=el.clientWidth));
    };
    if(hasCounts){
      for(const variant of ['closed','open-1','open-5','bypass','closed']){
        await page.locator('#impactVariant').getByRole('button',{name:variant,exact:true}).click();
        await checkImpact(study.intervention,variant);
      }
    }
    if(hasCounts){
      for(const [label,width] of [['desktop',1440],['mobile',390]]){
        await page.setViewportSize({width,height:950});
        await page.mouse.move(1,1);
        await snapshot('maskImpact','interventions-'+label);
      }
    }
    const filters = page.locator('#groupButtons button');
    for(let i=1;i<await filters.count();i++){
      await filters.nth(i).click();
      const state = (await filters.nth(i).textContent()).split(' ').pop();
      const group=study.groups.filter(s=>s.natural===state);
      assert.equal(await page.locator('#forceTable tbody tr').count(),group.length);
      await checkImpact(group,'closed');
    }
    for(const id of ['factors','audit','spectraTable'])await click('#'+id+' summary');
    for(const lang of ['en','zh-CN','en']){
      if(await page.getAttribute('html','lang')!==lang)await click('#language');
      assert.match(await text('eqNote'),lang==='en'?/8 estimated bins/:/预计保留 8/);
      if(hasCounts)assert.match(await text('impactKey'),lang==='en'?/Higher/:/上升/);
      assert.match(await page.innerText('#emptyMask h2'),lang==='en'?/When Does/:/何时开启/);
      for(const width of [320,390,768,860,1041,1161,1440]){
        await page.setViewportSize({width,height:900});
        const layout = await page.evaluate(()=>({
          scrollWidth:document.documentElement.scrollWidth,
          header:document.querySelector('header').offsetHeight,
          clipped:[...document.querySelectorAll('.eq')].filter(e=>e.scrollWidth>e.clientWidth+1).length
        }));
        assert(layout.scrollWidth<=width,'Page overflow at '+width);
        assert(layout.header<=65,'Header wrapped at '+width);
        assert.equal(layout.clipped,0,'Clipped math at '+width);
      }
    }
    assert.deepEqual(errors,[]);
    console.log('Offline study checks passed. Screenshots in',output);
  }finally{
    await browser.close();
  }
}
main().catch(error=>{console.error(error);process.exitCode=1});
