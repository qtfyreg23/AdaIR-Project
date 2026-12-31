// Run against a local HTTP server to test captions as well as chapter links.
const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const base = process.env.SITE || 'http://127.0.0.1:8100/';
(async () => {
  const browser = await chromium.launch({executablePath:process.env.EDGE_PATH || process.env.CHROME});
  try {
    const page = await browser.newPage({viewport:{width:1366,height:768}, reducedMotion:'reduce'});
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.setDefaultTimeout(8000);
    await page.goto(base);
    assert.equal(await page.locator('#forensicDash[open]').count(),1);
    await page.evaluate(() => { document.getElementById('reel').textTracks[0].mode = 'hidden'; });
    await page.waitForFunction(() => document.getElementById('reel').textTracks[0].cues?.length === 7);
    await page.click('.reviewerGuide a[href="#forensicDash"]');
    await page.waitForSelector('#forensicDash[open]');
    assert.equal(await page.locator('#weightScatter circle.dot').count(),24);
    for (const [id,n] of [['sotaTabs',6],['weightGroupPills',5],['ivVariantPills',4]]) {
      const buttons = page.locator('#'+id+' button');
      assert.equal(await buttons.count(),n);
      for (let i=0;i<n;i++) await buttons.nth(i).click();
      await buttons.first().click();
    }
    assert.equal(await page.locator('#archOverview[open] a[href="assets/architecture-schematic.png"] img[src="assets/architecture-schematic.png"]').count(),1);
    assert.deepEqual(await page.locator('#archOverview .archQuick a').evaluateAll(links => links.map(a => a.hash)), ['#equations', '#forensicDash']);
    await page.locator('#archOverview img').scrollIntoViewIfNeeded();
    await page.locator('#archOverview img').evaluate(img => img.decode());
    for (const lang of ['en','zh-CN']) {
      if (lang !== 'en') await page.click('#language');
      assert.match(await page.innerText('#detailsToggle'),lang==='en'?/Compare crops/:/对比局部/);
      assert.match(await page.innerText('.sotsStats'),lang==='en'?/Eleven/:/11 张/);
      await page.focus('#interventionChart rect[tabindex]');
      assert.match(await page.innerText('#interventionChart .tip'),lang==='en'?/Images changed/:/输出变化图数/);
      await page.focus('#weightScatter circle.dot');
      assert.match(await page.innerText('#weightScatter .tip'),lang==='en'?/Gradient/:/梯度状态/);
      for (const width of [320,390,768,1366]) {
        await page.setViewportSize({width,height:880});
        assert(await page.evaluate(() => document.documentElement.scrollWidth<=innerWidth),lang+' overflow '+width);
      }
    }
    await page.goto(base+'explore/index.html?view=talk');
    await page.selectOption('#route','6');
    await page.selectOption('#jump','5');
    for (const lang of ['en','zh-CN']) {
      if (lang !== 'en') await page.click('#lang');
      assert.equal(await page.innerText('#page'),'6 / 6');
      assert(await page.isHidden('#wipe'));
      assert.equal(await page.locator('#effects tbody tr').count(),5);
      assert.match(await page.innerText('#effects .sots'),/\+0\.0024\s+\+0\.4872/);
      assert.match(await page.innerText('#inspectSlide'),lang==='en'?/interventions/:/干预实验/);
      for (const width of [1366,390,320]) {
        await page.setViewportSize({width,height:880});
        assert(await page.evaluate(() => document.documentElement.scrollWidth<=innerWidth),lang+' slide '+width);
        if (width===390) await page.screenshot({path:'results/slide6-'+lang+'.png'});
      }
    }
    await page.click('#back');
    assert.equal(await page.innerText('#page'),'5 / 6');
    await page.locator('#after').evaluate(img => img.decode());
    assert(await page.isVisible('#wipe'));
    assert.match(await page.innerText('#inspectSlide'),/增益图/);
    await page.click('#forward');
    await page.click('#inspectSlide');
    await page.waitForSelector('#forensicDash[open]');
    await page.setViewportSize({width:1366,height:900});
    await page.mouse.move(1,1);
    await page.locator('#forensicDash').evaluate(el => el.scrollIntoView());
    await page.locator('#forensicDash').screenshot({path:'results/fixed-dashboard.png'});
    assert.deepEqual(errors,[]);
    console.log('Baseline tabs, dashboard, captions and six-minute route passed');
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1});
