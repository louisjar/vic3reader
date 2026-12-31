// Check the local 1.15.3 reader without changing personal files.
'use strict';
const assert = require('node:assert/strict');
const {chromium} = require('playwright');

async function check(page){
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())});
  const el=selector=>page.locator(selector);
  const shot=async name=>{
    if(process.env.READER_SCREENSHOTS){
      await page.waitForLoadState('networkidle');
      await page.screenshot({path:'.test-output/needs-'+name+'.png',animations:'disabled'});
    }
  };
  const fits=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth));
  const rows=el('[data-need]');
  const need=key=>el('[data-need=popneed_'+key+']');
  const keys=()=>rows.evaluateAll(list=>list.map(r=>r.dataset.need));
  const choose=async level=>{
    await el('#needs-level').selectOption(String(level));
    await el('#needs-level option[value="'+level+'"][selected]').waitFor({state:'attached'});
  };
  await page.goto('http://127.0.0.1:'+Number(process.argv[2]||18360)+'/#browse');
  await el('nav a[href="#browse?cat=pop_needs"]').click();
  await need('basic_food').waitFor();
  assert.equal(await rows.count(),15);
  assert.equal(await el('.needs-good').count(),52);
  assert.equal(await el('#needs-level option').count(),100);
  assert.equal(await el('.needs-bands a').count(),11);
  assert.match(await el('.needs-summary').innerText(),/35 种商品/);
  assert.match(await need('basic_food').innerText(),/1–29 级/);
  assert.match(await need('basic_food').locator('.needs-default').innerText(),/谷物/);
  assert.equal(await need('basic_food').locator('.needs-other button').count(),4);
  await shot('all');
  await el('.needs-bands a').filter({hasText:'赤贫'}).click();
  await need('standard_clothing').waitFor({state:'detached'});
  assert.equal(await rows.count(),4);
  assert.match(await need('basic_food').locator('.needs-value').innerText(),/90\s*59\.6%/);
  await el('.needs-picker .source-link').click();
  await el('#panel .line.active').first().waitFor();
  assert.match(await el('#panel .line.active').first().innerText(),/wealth_1\b/);
  await el('[data-action=dismiss]').click();
  await choose(5);
  assert.equal(await rows.count(),5);
  await el('[aria-label=下一级]').click();
  await need('stimulants').waitFor();
  assert.equal(await rows.count(),6);
  await choose(14);
  const before=await keys();
  await choose(15);
  assert.equal(await rows.count(),before.length);
  assert.ok(before.includes('popneed_crude_items')&&!(await keys()).includes('popneed_crude_items'));
  await choose(20);
  assert.equal(await rows.count(),13);
  assert.equal(await need('leisure').locator('button.needs-good').count(),9);
  assert.match(await el('.needs-summary').innerText(),/921/);
  await shot('level');
  await el('#needs-weights').check();
  assert.match(await need('basic_food').innerText(),/权重 0.85/);
  assert.match(await need('services').innerText(),/权重未列/);
  await el('#query').fill('肉类');
  await el('.needs-match').first().waitFor();
  assert.deepEqual(await keys(),['popneed_basic_food','popneed_luxury_food']);
  assert.equal(await el('#needs-level').inputValue(),'20');
  assert.match(await need('basic_food').locator('.needs-value').innerText(),/17\.2%/);
  await shot('search');
  await el('.needs-match').first().click();
  await el('#panel .needs-jump').click();
  await el('#panel').waitFor({state:'hidden'});
  await page.waitForURL(/q=meat/);
  assert.equal(await el('#needs-level').inputValue(),'');
  await el('#query').fill('popneed_heating');
  await need('heating').waitFor();
  assert.equal(await rows.count(),1);
  await el('.needs-summary a').click();
  await need('basic_food').waitFor();
  await el('#needs-weights').uncheck();
  for(const [last,key] of [[29,'basic_food'],[30,'stimulants'],[39,'standard_clothing'],[44,'household_items']]){
    await choose(last);
    assert.equal(await need(key).count(),1);
    await choose(last+1);
    assert.equal(await need(key).count(),0);
  }
  await choose(99);
  assert.equal(await rows.count(),9);
  assert.match(await el('.needs-summary').innerText(),/1,708,352/);
  assert.ok(await el('[aria-label=下一级]').isDisabled());
  await el('#query').fill('grain');
  await el('.needs-page .empty').waitFor();
  await el('.needs-page .empty a').click();
  await need('basic_food').waitFor();
  assert.equal(await rows.count(),1);
  await el('.needs-summary a').click();
  await need('simple_clothing').waitFor();
  await el('#query').fill('Fine Art');
  await need('leisure').locator('.needs-match').waitFor();
  assert.equal(await rows.count(),1);
  await el('#query').fill('clothes');
  await need('standard_clothing').locator('.needs-match').waitFor();
  assert.deepEqual(await keys(),['popneed_simple_clothing','popneed_standard_clothing']);
  await el('.needs-summary a').click();
  await need('basic_food').waitFor();
  await el('.needs-picker a').click();
  await el('.card').first().waitFor();
  assert.equal(await el('.card').count(),15);
  await el('#view a[href="#browse?cat=pop_needs"]').click();
  await need('basic_food').waitFor();
  await choose(20);
  for(const width of [1024,768,390,320]){
    await page.setViewportSize({width,height:850});
    await fits();
    await shot(String(width));
  }
  await el('#needs-weights').check();
  await choose(99);
  await fits();
  await shot('narrow');
  assert.deepEqual(errors,[]);
  console.log('Checked groups, substitutions, tiers, amounts, source links, search, scripts and mobile widths.');
}

(async()=>{
  const browser=await chromium.launch(process.platform==='win32'?{channel:'msedge'}:{});
  try{
    const page=await browser.newPage({viewport:{width:1440,height:960}});
    page.setDefaultTimeout(15000);
    await check(page);
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
