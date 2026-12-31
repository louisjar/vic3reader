// Local 1.15.3 political movements, both the batch API and the older running reader.
'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');

async function check(page){
  const errors=[];
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
  page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())});
  const el=s=>page.locator(s);
  const shot=async name=>{
    if(process.env.READER_SCREENSHOTS){
      await page.waitForLoadState('networkidle');
      await page.screenshot({path:'.test-output/movements-'+name+'.png',animations:'disabled'});
    }
  };
  const fits=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth));
  const rows=el('[data-movement]');
  const row=key=>el('[data-movement=movement_'+key+']');
  const choose=async (filter,value)=>{
    await el('[data-mv-filter='+filter+']').selectOption(value);
    await page.waitForURL(url=>new URLSearchParams(url.hash.split('?')[1]).get(filter)===(value||null));
    if(value)await el('[data-mv-filter='+filter+'] option[selected][value="'+value+'"]').waitFor({state:'attached'});
  };
  const open=async key=>{
    await row(key).locator('.mv-name').click();
    await el('#panel .mv-detail').waitFor();
  };
  const close=async()=>{await el('[data-action=dismiss]').click();await el('#panel').waitFor({state:'hidden'})};
  const root='http://127.0.0.1:'+Number(process.argv[2]||18360)+'/#browse?cat=political_movements';
  await page.goto(root);
  await row('anti_slavery').or(el('#view .empty')).first().waitFor();
  if(await el('#view .empty').count())throw new Error(errors.join(', ')+' '+await el('#view').innerText());
  await shot('main');
  assert.equal(await rows.count(),41);
  assert.deepEqual(await el('.mv-categories small').allTextContents(),['41','29','5','2','1','4']);
  assert.match(await row('royalist_absolutist').innerText(),/专制运动/);
  assert.match(await row('royalist_constitutional').innerText(),/保皇运动/);
  assert.match(await row('anti_slavery').innerText(),/经验主义/);
  assert.equal(await row('pro_slavery').locator('.mv-law [title=law_slavery_banned]').count(),1);
  assert.match(await row('land_reform').innerText(),/25%/);
  assert.match(await row('slave_revolt').innerText(),/15%.*55%/);
  await open('anti_slavery');
  await shot('detail');
  assert.match(await el('.mv-meta').innerText(),/5%.*2\.5%/s);
  assert.match(await el('.mv-detail').textContent(),/12 个月宽限期/);
  assert.match(await el('.mv-detail').textContent(),/10%/);
  assert.equal(await el('.mv-detail .mv-hint').count(),9);
  assert.equal(await el('.mv-detail .mv-leaders button').count(),2);
  assert.equal(await el('.mv-detail .position-pair').count(),10);
  await el('.mv-detail .mv-rule').filter({hasText:'成立条件'}).locator('.source-link').click();
  await el('#panel .active[data-row]').first().waitFor();
  assert.match(await el('#panel .active[data-row]').first().innerText(),/creation_trigger/);
  await el('[data-action=previous]').click();
  await el('.mv-detail [title=ideology_anti_slavery_movement]').click();
  await el('#panel .idea-detail').waitFor();
  await close();
  await choose('law','law_slavery_banned');
  await shot('law');
  assert.equal(await row('anti_slavery').locator('.strongly_approve').count(),1);
  assert.equal(await row('pro_slavery').locator('.strongly_disapprove').count(),1);
  assert.equal(await row('labor').count(),0);
  await row('anti_slavery').locator('.stance').click();
  await el('#panel .active[data-row]').first().waitFor();
  assert.match(await el('#panel .active[data-row]').first().innerText(),/law_slavery_banned/);
  await close();
  await el('.mv-tools a').click();
  await row('labor').waitFor();
  await el('.mv-categories a').filter({hasText:'宗教'}).click();
  await el('.mv-categories [aria-current]').filter({hasText:'宗教'}).waitFor();
  assert.equal(await rows.count(),4);
  await open('religious_majority');
  assert.match(await el('.mv-meta').innerText(),/同宗教人群.*10%.*5%/s);
  await close();
  await el('.mv-tools a').click();
  await row('labor').waitFor();
  await el('.mv-bar a').filter({hasText:'人群与领袖'}).click();
  await el('.mv-support').waitFor();
  await shot('support');
  assert.equal(await el('.mv-list .mv-hint').count(),368);
  assert.equal(await el('.mv-list .mv-leaders button').count(),104);
  assert.equal(await el('[data-mv-filter=factor] option').count(),62);
  await choose('factor','movement_support_high_literacy');
  await choose('leader','ideology_abolitionist');
  assert.equal(await row('anti_slavery').locator('.mv-found').count(),2);
  await el('#query').fill('废奴运动');
  await page.waitForURL(url=>url.hash.includes('q='));
  assert.equal(await rows.count(),1);
  assert.equal(await el('[data-mv-filter=leader]').inputValue(),'ideology_abolitionist');
  await el('.mv-tools a').click();
  await row('socialist').waitFor();
  await open('socialist');
  assert.match(await el('.mv-detail').innerText(),/成立时可改为/);
  assert.match(await el('.mv-rule').filter({hasText:'支持资格'}).textContent(),/排除资本家、贵族、奴隶/);
  await close();
  await el('#query').fill('尊王攘夷运动');
  await row('labor').waitFor({state:'detached'});
  assert.equal(await row('meiji_restorationist').count(),1);
  await el('.mv-tools a').click();
  await row('labor').waitFor();
  await el('.mv-bar a.bare').click();
  await el('.card').first().waitFor();
  assert.equal(await el('.card').count(),41);
  await el('#view a[href="#browse?cat=political_movements"]').click();
  await row('labor').waitFor();
  for(const width of [1024,768,390,320]){
    await page.setViewportSize({width,height:844});
    await fits();
    if(width===390||width===1024)await shot('main-'+width);
  }
  await el('.mv-bar a').filter({hasText:'人群与领袖'}).click();
  await el('.mv-support').waitFor();
  await fits();
  assert.ok(await el('.mv-title h1').evaluate(el=>el.clientHeight<45));
  await shot('support-320');
  await open('anti_slavery');
  await fits();
  await shot('detail-320');
  assert.deepEqual(errors,[]);
  console.log('Checked 41 movements, categories, law stances, sources, support hints, pressure, filters, search and mobile.');
}

(async()=>{
  const browser=await chromium.launch(process.platform==='win32'?{channel:'msedge'}:{});
  try{
    const page=await browser.newPage({viewport:{width:1440,height:960}});
    page.setDefaultTimeout(15000);
    await check(page);
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
