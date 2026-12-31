const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const path = require('node:path');
const live = process.argv.includes('--live');
const site = live ? 'https://qtfyreg23.github.io/AdaIR-Project/' :
  pathToFileURL(path.resolve(__dirname, '../index.html')).href;

async function check(browser, mobile) {
  const page = await browser.newPage({viewport:{width:mobile ? 390 : 1440, height:850},
    hasTouch:mobile, isMobile:mobile, reducedMotion:'reduce'});
  const errors = [];
  page.on('pageerror', err => errors.push(err.message));
  page.setDefaultTimeout(10000);
  const click = selector => mobile ? page.tap(selector) : page.click(selector);
  const shot = name => page.screenshot({path:'results/navigation/' + (live?'live-':'local-') + name + '.png'});
  await page.goto(site,{timeout:60000});
  assert.equal(await page.getAttribute('html','lang'),'en');
  assert(await page.isHidden('#backTop'));
  if (!mobile) {
    assert.equal(await page.locator('#nav > a:visible, #nav button:visible').count(),6);
    await page.hover('#resultsToggle');
    await page.waitForSelector('#resultsPanel');
    await shot('results');
    await page.mouse.move(1,1);
    await page.waitForSelector('#resultsPanel',{state:'hidden'});
    await page.focus('#researchToggle');
    await page.keyboard.press('ArrowDown');
    assert.equal(await page.getAttribute(':focus','href'),'#emptyMask');
    await page.keyboard.press('End');
    assert.equal(await page.getAttribute(':focus','href'),'#fft');
    await page.keyboard.press('Escape');
    assert(await page.isHidden('#researchPanel'));
    assert(await page.isVisible('#researchToggle:focus'));
    await click('#resultsToggle');
    await click('.brand');
    assert(await page.isHidden('#resultsPanel'));
  }
  for (const lang of ['en','zh-CN']) {
    if (lang !== 'en') await click('#language');
    assert.equal(await page.getAttribute('html','lang'),lang);
    assert.equal(await page.textContent('#resultsToggle'),lang==='en'?'Results':'评测结果');
    const ids = await page.locator('#nav a').evaluateAll(links=>links.map(link=>link.hash));
    assert.equal(ids.length,15);
    assert.equal(await page.textContent('#researchPanel a[href="#forensicDash"] span:first-child'),
      lang==='en'?'Weights and interventions':'权重与干预实验');
    for (const id of ids) {
      if (id === '#forensicDash') await page.evaluate(() => document.querySelector('#forensicDash').open=false);
      if (mobile) await click('#menu');
      const sel = '#nav a[href="' + id + '"]';
      const button = await page.locator(sel).evaluate(a=>a.closest('.nav-group')?.querySelector('button').id);
      if (button && await page.isHidden(sel)) await click('#'+button);
      if (button) assert.equal(await page.locator('.nav-panel:visible').count(),1);
      if (id === '#limits' && mobile) await shot('mobile-'+lang);
      if (id === '#lab' && !mobile) await shot('research-'+lang);
      await click(!mobile && id==='#filmTour' ? 'header .paper' : sel);
      await page.waitForSelector(sel+'[aria-current="location"]',{state:'attached'});
      if (id === '#forensicDash') {
        assert(await page.isVisible('#forensicDash[open] .dashGrid'));
        assert(await page.locator('#forensicDash').evaluate(el => el.getBoundingClientRect().top >= document.querySelector('header').getBoundingClientRect().bottom - 1));
      }
      if (button) assert(await page.locator('#'+button).evaluate(el=>el.classList.contains('active')));
      assert.equal(await page.locator('.nav-panel:visible').count(),0);
      if (mobile) assert(await page.isHidden('#nav'));
      if (id === '#limits') {
        assert(await page.isVisible('#backTop'));
        if (mobile) {
          await click('#menu');
          assert(await page.isVisible('#resultsPanel'));
          assert(await page.isHidden('#backTop'));
          await click('#language');
          assert.equal(await page.textContent('#resultsToggle'),lang==='en'?'评测结果':'Results');
          assert(await page.isVisible('#resultsPanel'));
          await click('#language');
          await click('#researchToggle');
          assert(await page.isHidden('#resultsPanel'));
          await click('#menu');
        }
      }
    }
    await page.evaluate(()=>scrollTo(0,document.body.scrollHeight));
    await page.waitForFunction(()=>document.querySelector('#readingProgress').style.transform==='scaleX(1)');
    await click('#backTop');
    await page.waitForFunction(()=>scrollY===0 && document.querySelector('#backTop').hidden);
    for (const width of mobile ? [320,360,768,960,390] : [961,1024,1161,1280,1440]) {
      await page.setViewportSize({width,height:mobile?680:850});
      if (mobile) await click('#menu');
      await click('#resultsToggle');
      const fits = await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth &&
        [...document.querySelectorAll('header .wrap, #resultsPanel, #nav, #language')].every(el=>{
          const rect=el.getBoundingClientRect();
          return rect.left>=0 && rect.right<=innerWidth+1 && el.scrollWidth<=el.clientWidth+1;
        }));
      assert(fits,lang+' overflow at '+width);
      await page.keyboard.press('Escape');
    }
  }
  assert.deepEqual(errors,[]);
  await page.close();
  console.log(mobile?'Mobile navigation passed':'Desktop navigation passed');
}
(async()=>{
  const browser = await chromium.launch({executablePath:process.env.EDGE_PATH || process.env.CHROME});
  try {
    await check(browser,false);
    await check(browser,true);
  } finally { await browser.close(); }
})().catch(error=>{console.error(error); process.exitCode=1});
