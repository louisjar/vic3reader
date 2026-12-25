// Optional end-to-end checks for a local Victoria 3 1.15.3 reader. No changes to game files or user settings.
// With Playwright available, run node tests/parties.cjs [port] against the running reader.
'use strict';
const assert = require('node:assert/strict');
const {chromium} = require('playwright');

async function check(page) {
  const errors = [];
  page.on('pageerror', err => errors.push(err.message));
  page.on('response', r => {if (r.status() >= 400) errors.push(r.status()+' '+r.url().slice(0,100))});
  page.setDefaultTimeout(15000);
  const el = selector => page.locator(selector);
  const party = key => el(`[data-party="${key}_party"]`);
  const choose = key => el(`.pa-filters a[href*="ig=ig_${key}"]`).click();
  const close = () => el('[data-action=dismiss]').click();
  const open = async key => {
    await party(key).click();
    await el('.pa-detail').waitFor();
  };
  const score = async expected => assert.equal(await el('.pa-trial b').innerText(),expected);
  const rule = s => el('.pa-rule').filter({hasText:s});
  const url = `http://127.0.0.1:${Number(process.argv[2]||18360)}/`;
  await page.goto(url+'#browse?cat=parties');
  await party('conservative').waitFor();
  assert.equal(await el('.pa-filters a').count(),9);
  assert.equal(await el('[data-party]').count(),12);
  assert.match(await el('.pa-limits summary').innerText(),/选举前 6 个月/);
  await el('.pa-limits summary').click();
  assert.match(await el('.pa-limits').innerText(),/3%.*2%/);
  await el('.pa-sources button').first().click();
  await el('.codebox .active').first().waitFor();
  assert.match(await el('.codebox .active').first().innerText(),/MIN_AFFILIATION_TO_JOIN_PARTY/);
  await close();

  let operations = 0, blocked = 0;
  for (const row of await el('[data-party]').all()) {
    await row.click();
    await el('.pa-detail').waitFor();
    operations += await el('.pa-rule').count();
    assert.equal(await el('.pa-score').filter({hasText:'?'}).count(),0);
    const ids = await el('#pa-ig option').evaluateAll(opts=>opts.map(o=>o.value).filter(Boolean));
    assert.equal(ids.length,8);
    for (const id of ids) {
      await el('#pa-ig').selectOption(id);
      const excluded = await el('.pa-gates .pa-block').count();
      blocked += excluded;
      assert.equal(await el('.pa-trial').count(),1-excluded);
    }
    await close();
  }
  assert.equal(operations,308);
  assert.equal(blocked,7);

  await choose('trade_unions');
  await el('.pa-selected').waitFor();
  assert.match(await party('conservative').innerText(),/常规途径不可加入/);
  assert.match(await party('free_trade').innerText(),/市场自由/);
  assert.doesNotMatch(await party('free_trade').innerText(),/不可加入/);
  await open('communist');
  await score('-2'); // base and the applicant's own type
  await close();
  await open('radical');
  await score('-5');
  const early = rule('尚未研究社会主义');
  assert.equal(await early.count(),3);
  await early.first().locator('input').check();
  await score('10');
  await early.nth(1).locator('input').check();
  await score('5');
  assert.equal(await early.first().locator('input').isChecked(),false);
  await rule('先加入的集团数 = 2').locator('input').check();
  await score('2.5');
  await rule('先加入的集团数 ≥ 3').locator('input').check();
  await score('0');
  await el('#pa-specific').check();
  assert.equal(await el('.pa-rule:visible').count(),7); // base, five matches and one other selected modifier
  assert.equal(await rule('先加入的集团数 ≥ 3').isVisible(),true);
  await early.first().locator('.source-link').click();
  await el('.codebox .active').first().waitFor();
  assert.match(await el('.codebox').innerText(),/from_early_trade_unions/);
  await el('[data-action=previous]').click();
  await score('0');
  assert.equal(await el('#pa-specific').isChecked(),true);
  await el('[data-action=pa-clear]').click();
  await score('-5');
  await el('#pa-ig').selectOption('ig_landowners');
  assert.equal(await el('.pa-trial').count(),0);
  await close();

  await choose('landowners');
  await el('.pa-filters [aria-current][href*=ig_landowners]').waitFor();
  assert.match(await party('conservative').innerText(),/势力 ≥ 15%/);
  await open('revolutionary');
  await score('0');
  await el('.pa-rule input:enabled').check();
  await score('10,000');
  await close();
  await el('#query').fill('party_irish_national_land_league');
  await page.waitForFunction(()=>document.querySelectorAll('[data-party]').length===1);
  await page.setViewportSize({width:390,height:844});
  await open('agrarian');
  assert.ok((await el('#panel').boundingBox()).x>=0);
  await el('.pa-names summary').click();
  assert.match(await el('.pa-names').innerText(),/爱尔兰/);
  assert.equal(await el('.panel-body').evaluate(x=>x.scrollWidth>x.clientWidth),false);
  await close();
  await page.goto(url+'#compare?tag=SPA');
  await el('[data-group="ig_landowners"] .expand').click();
  await el('.expanded .party-jump').click();
  await el('.pa-context').waitFor();
  assert.match(await el('.pa-context').innerText(),/地主/);
  await el('.pa-toolbar a').click();
  await el('.results .card').first().waitFor();
  assert.equal(await el('.results .card').count(),12);
  assert.deepEqual(errors,[]);
  console.log('Passed all 96 party/group combinations, weight trials, search, source navigation and narrow layout.');
}

(async()=>{
  const browser = await chromium.launch(process.platform==='win32'?{channel:'msedge'}:{});
  try {await check(await browser.newPage({viewport:{width:1440,height:900}}))}
  finally {await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
