// Exercise the design guide on the local 1.15.3 data. Never write personal files.
'use strict';
const assert = require('node:assert/strict');
const {chromium} = require('playwright');

async function check(page) {
  const errors=[];
  page.on('pageerror', e=>errors.push(e.message));
  const root='http://127.0.0.1:'+Number(process.argv[2]||18360)+'/#browse?cat=ideologies&read=design';
  const el=s=>page.locator(s);
  const shot=async name=>{
    if(process.env.READER_SCREENSHOTS)await page.screenshot({path:'.test-output/'+name+'.png',animations:'disabled'});
  };
  const bindings={ideology_junker_paternalistic:'ideology_paternalistic'};
  await page.route('**/api/meta*',async route=>{
    const response=await route.fetch();
    await route.fulfill({response,json:{...await response.json(),variantBindings:bindings,variantsError:''}});
  });
  await page.route('**/api/variant',async route=>{
    const {key,previous,value}=route.request().postDataJSON();
    assert.equal(bindings[key]||'',previous);
    if(value)bindings[key]=value;else delete bindings[key];
    await route.fulfill({json:{variantBindings:bindings}});
  });
  const choose=async (group,key)=>{
    await el('#idea-ig').selectOption('ig_'+group);
    await el('#idea-variant option[value=ideology_'+key+']').waitFor({state:'attached'});
    await el('#idea-variant').selectOption('ideology_'+key);
    await el('.design-study[data-idea=ideology_'+key+']').waitFor();
  };
  const shared=()=>el('.design-row[data-base] .design-count b').allTextContents();
  const fits=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth));
  await page.goto(root);
  await el('.design-study').waitFor();
  assert.equal(await el('#idea-ig option').count(),8);
  assert.equal(await el('#idea-variant').inputValue(),'ideology_junker_paternalistic');
  assert.deepEqual(await shared(),['4','0','0']);
  assert.match(await el('.design-options').innerText(),/共同表态 26 项，态度相同 23 项/);
  assert.match(await el('.design-note').innerText(),/容克/);
  await shot('design-desktop');
  await el('.design-guide summary').click();
  assert.match(await el('.design-guide').innerText(),/30 对中有 30 对/);
  assert.match(await el('.design-guide').innerText(),/27 种与移除记录一致/);
  await el('.design-guide summary').click();
  await el('.design-manual [title=ideology_paternalistic]').waitFor();
  await el('.design-result .bind-variant').click();
  await el('input[value=ideology_liberal]').check();
  await el('#binding-save').click();
  await el('.design-manual [title=ideology_liberal]').waitFor();
  assert.equal(await el('#idea-compare').inputValue(),'ideology_liberal');
  await el('.design-result .bind-variant').click();
  await el('#binding-remove').click();
  await el('.design-manual').waitFor({state:'detached'});
  assert.equal(await el('#idea-compare').inputValue(),'ideology_paternalistic');
  await choose('industrialists','colonialist');
  await shot('design-company');
  assert.deepEqual(await shared(),['1','4','0']);
  assert.match(await el('.design-result').innerText(),/自由放任/);
  assert.match(await el('.design-options').innerText(),/共同表态 20 项，态度相同 14 项/);
  const law=el('.design-laws tr[data-law=law_extraction_economy]');
  assert.equal(await law.locator('.strongly_approve').count(),1);
  assert.equal(await law.locator('.strongly_disapprove').count(),1);
  const count=await el('.design-laws tbody tr').count();
  await el('#idea-compare-diffs').uncheck();
  await page.waitForURL(/all=1/);
  await el('.design-laws tr[data-law=law_free_trade]').waitFor();
  assert.equal(await el('.design-laws tbody tr').count(),count+14);
  await law.locator('.strongly_approve').click();
  await el('#panel .active[data-row]').first().waitFor();
  await el('[data-action=dismiss]').click();
  await choose('industrialists','enclavist');
  assert.equal(await el('#idea-compare').inputValue(),'ideology_plutocratic');
  assert.equal(await el('.design-chip.added').count(),3);
  await choose('petty_bourgeoisie','sovereignist');
  assert.match(await el('.design-verdict').innerText(),/并列/);
  await choose('petty_bourgeoisie','modernizer');
  assert.equal(await el('.design-chip.shared').count(),0);
  assert.match(await el('.design-verdict').innerText(),/没有共同法律组/);
  await el('#idea-compare').selectOption('ideology_reactionary');
  await el('.design-laws').waitFor();
  assert.deepEqual(bindings,{});
  await el('#idea-variant').selectOption('none');
  await el('.design-case').waitFor({state:'detached'});
  await el('#query').fill('ideology_ibadi_imamate');
  await el('.design-study[data-idea=ideology_ibadi_imamate]').waitFor();
  assert.deepEqual(await shared(),['0','2','1']);
  await el('#query').clear();
  await page.waitForURL(url=>!url.hash.includes('q=ideology_'));
  await choose('devout','confucian');
  assert.match(await el('.design-sources').first().innerText(),/虔信徒.*道德主义者/s);
  await el('.design-result h2 button').click();
  await el('#panel .to-design').click();
  await el('#panel').waitFor({state:'hidden'});
  await page.setViewportSize({width:390,height:844});
  await choose('devout','hindu_moralist_british_india');
  await fits();
  await shot('design-phone');
  await el('.design-case').scrollIntoViewIfNeeded();
  await shot('design-phone-case');
  await page.setViewportSize({width:320,height:740});
  await el('.design-guide summary').click();
  await fits();
  await el('.design-overview [href*="ig_trade_unions"]').click();
  await el('#idea-ig option[value=ig_trade_unions]:checked').waitFor({state:'attached'});
  assert.equal(await el('.design-question').count(),4);
  await el('.design-chip').first().click();
  await el('.spectrum').waitFor();
  assert.deepEqual(errors,[]);
  console.log('Checked design notes, overlap, manual priority, multi-swaps, ties, comparison, links, search and mobile.');
}

(async()=>{
  const browser=await chromium.launch(process.platform==='win32'?{channel:'msedge'}:{});
  try{
    const page=await browser.newPage({viewport:{width:1440,height:960}});
    page.setDefaultTimeout(8000);
    await check(page);
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
