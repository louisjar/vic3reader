// With Playwright available, run node tests/spectrum.cjs [port] against a local 1.15.3 reader.
'use strict';
const assert = require('node:assert/strict');
const {chromium} = require('playwright');

async function check(page) {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const base = `http://127.0.0.1:${Number(process.argv[2]||18360)}/#browse?cat=ideologies`;
  const el = selector => page.locator(selector);
  const loaded = page.waitForResponse(r => new URL(r.url()).pathname === '/api/ideas');
  await page.goto(base);
  const {items, topics, laws} = await (await loaded).json();
  await el('.spectrum').waitFor();
  assert.deepEqual(await el('.spectrum thead th').allTextContents(),
    ['意识形态','法律组','坚决支持','支持','中立','反对','坚决反对']);
  const levels = ['strongly_approve','approve','neutral','disapprove','strongly_disapprove'];
  const bodies = await el('.spectrum tbody').evaluateAll(nodes => nodes.map(tbody => ({
    id: +tbody.querySelector('[data-entry]').dataset.entry,
    hidden: tbody.hidden,
    children: tbody.querySelector('.variant-toggle')?.getAttribute('aria-controls').split(' ') || [],
    span: tbody.querySelector('[scope=rowgroup]').rowSpan,
    rows: Array.from(tbody.rows, row => ({
      group: row.querySelector('[scope=row] [data-name-key]')?.dataset.nameKey,
      cells: Array.from(row.querySelectorAll('td'), cell => Array.from(cell.querySelectorAll('button'),
        b => [b.querySelector('[data-name-key]').dataset.nameKey,+b.dataset.fid,+b.dataset.line]))
    }))
  })));
  const byId = new Map(items.map(x => [x.id,x]));
  assert.equal(bodies.length,items.length);
  assert.equal(await el('.spectrum-idea img').count(),items.length);
  const bases = items.filter(x=>x.role==='base');
  const parents = new Map(bases.map(x=>[x.icon,x]));
  const variants = items.filter(x=>x.role!=='base' && x.icon && parents.has(x.icon));
  const independent = items.filter(x=>x.role==='extra' && !parents.has(x.icon));
  assert.equal(variants.length,27);
  assert.equal(independent.length,54);
  const roots = bodies.filter(b=>!b.hidden).map(b=>b.id);
  assert.deepEqual(roots.slice(0,bases.length+independent.length),[...bases,...independent].map(x=>x.id));
  for (const [i,b] of bodies.entries()) {
    const x = byId.get(b.id);
    assert.equal(b.hidden,variants.includes(x),x.key);
    const children = variants.filter(v=>parents.get(v.icon)===x);
    assert.deepEqual(b.children,children.map(v=>'spectrum-'+v.id));
    assert.deepEqual(bodies.slice(i+1,i+1+children.length).map(row=>row.id),children.map(v=>v.id));
  }
  for (const {id,span,rows} of bodies) {
    const x = byId.get(id);
    assert.ok(x, 'Each ideology should appear once');
    byId.delete(id);
    const groups = Object.values(topics).filter(g => g.laws.some(k => x.positions[k]));
    assert.equal(span,rows.length);
    if (!groups.length) {
      assert.deepEqual(rows.map(r=>r.cells),[[[]]]);
      continue;
    }
    assert.deepEqual(rows.map(r=>r.group),groups.map(g=>g.key));
    for (const {group,cells} of rows) {
      const expected = levels.map(level => topics[group].laws.filter(k=>x.positions[k]?.[0]===level)
        .map(k=>[laws[k].loc||k,x.fid,x.positions[k][1]]));
      assert.deepEqual(cells,expected,x.key+' '+group);
    }
  }

  const parent = el('tbody:has(.spectrum-idea[title=ideology_paternalistic])');
  const magnatial = el('tbody:has(.spectrum-idea[title=ideology_magnatial])');
  const toggle = parent.locator('.variant-toggle');
  assert.equal(await toggle.getAttribute('aria-expanded'),'false');
  await toggle.click();
  assert.equal(await el('.spectrum-variant:visible').count(),3);
  await parent.locator('.variant-index [title=ideology_magnatial]').click();
  assert.ok(await magnatial.locator('.spectrum-idea').evaluate(b=>b===document.activeElement));
  await magnatial.locator('.spectrum-idea').click();
  await el('.idea-meta [title=ideology_paternalistic]').waitFor();
  await el('[data-action=dismiss]').click();
  await magnatial.locator('.variant-parent').click();
  await toggle.click();
  assert.equal(await magnatial.isVisible(),false);
  await el('#variant-fold').click();
  assert.equal(await el('.spectrum tbody:visible').count(),items.length);
  await el('#variant-fold').click();
  assert.equal(await el('.spectrum-variant:visible').count(),0);
  await el('#query').fill('ideology_magnatial');
  await magnatial.waitFor();
  assert.equal(await toggle.getAttribute('aria-expanded'),'true');
  await page.goto(base+'&read=spectrum&q=ideology_paternalistic');
  await parent.locator('.variant-index button').nth(2).waitFor();
  assert.equal(await el('.spectrum tbody:visible').count(),4);
  await page.goto(base+'&role=extra');
  await el('.role-filter a.on[href*="role=extra"]').first().waitFor();
  assert.equal(await el('.spectrum tbody:visible').count(),68);
  await page.goto(base+'&group=lawgroup_trade_policy');
  await el('#idea-group option[value=lawgroup_trade_policy]:checked').waitFor({state:'attached'});
  assert.equal(await el('.spectrum-idea[title=ideology_hierarchic]').count(),0);
  assert.ok(await el('.spectrum-idea[title=ideology_japan_hierarchic]').isVisible());
  await page.goto(base);
  await toggle.waitFor();
  const law = el('.spectrum td button').first();
  const line = await law.getAttribute('data-line');
  const key = await law.locator('[data-name-key]').getAttribute('data-name-key');
  await law.click();
  assert.match(await el(`#panel .active[data-row="${line}"]`).innerText(),new RegExp(key));
  await el('[data-action=dismiss]').click();
  await el('.spectrum-idea').first().click();
  await el('.idea-detail .axis-profile a').first().click();
  await el('.axis-member.featured').waitFor();
  await el('.guide-bar a[href*="read=spectrum"]').click();
  await el('.spectrum th[scope=row] a').first().click();
  await el('#idea-group option[value=lawgroup_governance_principles]:checked').waitFor({state:'attached'});
  await el('.role-filter a[href*="role=base"]').click();
  await el('.role-filter a.on[href*="role=base"]').waitFor();
  assert.equal(await el('.spectrum tbody tr:visible').count(),5);
  await toggle.click();
  assert.ok(await magnatial.isVisible());
  await toggle.click();
  await el('#query').fill('law_monarchy');
  await el('.spectrum .law-match').first().waitFor();
  assert.equal(await el('#idea-group').inputValue(),'lawgroup_governance_principles');
  assert.equal(await el('.spectrum tbody:not(.spectrum-variant) .law-match').count(),5);
  await el('#idea-group').selectOption('lawgroup_slavery');
  await el('.guide-view .empty').waitFor();

  await page.setViewportSize({width:390,height:844});
  await page.goto(base+'&read=spectrum&topic=rule');
  await el('.spectrum').waitFor();
  assert.ok(await el('.spectrum').evaluate(t => {
    t.scrollLeft=t.scrollWidth;
    t.scrollTop=100;
    const left = t.getBoundingClientRect().left;
    const cols = t.querySelectorAll('thead th');
    return document.documentElement.scrollWidth<=document.documentElement.clientWidth &&
      t.scrollLeft>0 && cols[0].getBoundingClientRect().left===left+1 &&
      cols[1].getBoundingClientRect().left>=cols[0].getBoundingClientRect().right-1 &&
      cols[6].getBoundingClientRect().right<=left+t.clientWidth+2;
  }));
  assert.deepEqual(errors,[]);
  console.log('Checked icon families, folding, all stance cells, source lines, filters, detail links and narrow layout.');
}

(async()=>{
  const browser = await chromium.launch(process.platform==='win32'?{channel:'msedge'}:{});
  try {await check(await browser.newPage({viewport:{width:1440,height:900}}))}
  finally {await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
