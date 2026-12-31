// With Playwright available, run node tests/spectrum.cjs [port] against a local 1.15.3 reader.
'use strict';
const assert = require('node:assert/strict');
const {chromium} = require('playwright');

// Check inferred families against the game's actual one-for-one changes, not
// against a second copy of the ranking algorithm. Count a repeated pair once.
function checkSwaps(groups, changes, parents) {
  const singles = new Set();
  function visit(group, tree) {
    const keys = action => tree.filter(([k]) => k === action).map(([, ,v]) => v.split(':').pop());
    const removed = keys('remove_ideology'), added = keys('add_ideology');
    if (removed.length===1 && added.length===1 && group.base.includes(removed[0])) {
      singles.add([group.key,removed[0],added[0]].join('/'));
      assert.equal(parents.get(added[0]),removed[0],group.key+' / '+added[0]);
    }
    for (const [, , , , ,children] of tree) if (children) visit(group,children);
  }
  for (const group of groups) {
    const root = changes.find(r=>r.cat==='interest_groups' && r.key===group.key);
    visit(group,root.tree.find(([k])=>k==='on_enable')[5]);
  }
  assert.equal(singles.size,27);
  for (const [variant,base] of [
    ['ideology_colonialist','ideology_laissez_faire'],
    ['ideology_enclavist','ideology_plutocratic'],
    ['ideology_malthusian','ideology_individualist'],
    ['ideology_junker_paternalistic','ideology_paternalistic']
  ]) assert.equal(parents.get(variant),base,variant);
}

async function check(page) {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const base = `http://127.0.0.1:${Number(process.argv[2]||18360)}/#browse?cat=ideologies`;
  const el = selector => page.locator(selector);
  // Keep the reader's actual bindings out of both the baseline and edit tests.
  // The HTTP endpoint is exercised separately with temporary files in test_reader.py.
  const bindings = {};
  await page.route('**/api/meta*',async route=>{
    const response = await route.fetch();
    await route.fulfill({response,json:{...await response.json(),variantBindings:bindings,variantsError:''}});
  });
  await page.route('**/api/variant',async route=>{
    const {key,value,previous} = route.request().postDataJSON();
    assert.equal(previous,bindings[key]||'');
    if (value) bindings[key]=value;
    else delete bindings[key];
    await route.fulfill({json:{variantBindings:bindings}});
  });
  const loaded = page.waitForResponse(r => new URL(r.url()).pathname === '/api/ideas');
  await page.goto(base);
  const {items, topics, laws, groups, ideologyChanges} = await (await loaded).json();
  await el('.spectrum').waitFor();
  assert.deepEqual(await el('.spectrum thead th').allTextContents(),
    ['意识形态','法律组','坚决支持','支持','中立','反对','坚决反对']);
  const levels = ['strongly_approve','approve','neutral','disapprove','strongly_disapprove'];
  const bodies = await el('.spectrum tbody').evaluateAll(nodes => nodes.map(tbody => ({
    id: +tbody.querySelector('.spectrum-idea').dataset.entry,
    parent: +tbody.querySelector('.variant-parent')?.dataset.jumpIdea || null,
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
  const parents = new Map();
  for (const b of bodies.filter(b=>b.parent)) {
    const child=byId.get(b.id), parent=byId.get(b.parent);
    assert.notEqual(child.role,'base');
    assert.equal(parent.role,'base');
    assert.ok(Object.keys(child.positions).length,child.key);
    parents.set(child.key,parent.key);
  }
  checkSwaps(groups,ideologyChanges,parents);
  const independent = items.filter(x=>x.role==='extra' && !parents.has(x.key));
  const roots = bodies.filter(b=>!b.hidden).map(b=>b.id);
  assert.deepEqual(roots.slice(0,bases.length+independent.length),[...bases,...independent].map(x=>x.id));
  for (const [i,b] of bodies.entries()) {
    const x = byId.get(b.id);
    assert.equal(b.hidden,parents.has(x.key),x.key);
    const children = bodies.filter(v=>v.parent===b.id);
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
  const junker = el('tbody:has(.spectrum-idea[title=ideology_junker_paternalistic])');
  const familySize = [...parents.values()].filter(k=>k==='ideology_paternalistic').length;
  const toggle = parent.locator('.variant-toggle');
  assert.equal(await toggle.getAttribute('aria-expanded'),'false');
  await toggle.click();
  assert.equal(await el('.spectrum-variant:visible').count(),familySize);
  assert.ok(await junker.isVisible());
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

  const source = independent[0].key;
  const extra = el(`tbody:has(.spectrum-idea[title=${source}])`);
  const setBase = async key => {
    await el(`.binding-options input[value=${key}]`).check();
    await el('#binding-save').click();
    await el('#popup').waitFor({state:'hidden'});
  };
  assert.equal(await parent.locator('.bind-variant').count(),0);
  await extra.locator('.bind-variant').click();
  assert.deepEqual((await el('.binding-options input').evaluateAll(nodes=>nodes.map(e=>e.value))).sort(),
    bases.map(x=>x.key).sort());
  assert.ok(await el('#binding-save').isDisabled());
  await el('#binding-query').fill('ideology_paternalistic');
  assert.equal(await el('.binding-options label:visible').count(),1);
  await setBase('ideology_paternalistic');
  assert.ok(await extra.isVisible());
  assert.ok(await parent.locator(`.variant-index [title=${source}]`).isVisible());
  await page.reload();
  await toggle.click();
  await extra.locator('.spectrum-idea').click();
  await el('.binding-info [title=ideology_paternalistic]').waitFor();
  await el('.binding-info .bind-variant').click();
  await setBase('ideology_liberal');
  await el('.binding-info [title=ideology_liberal]').waitFor();
  await el('[data-action=dismiss]').click();
  assert.equal(await parent.locator(`.variant-index [title=${source}]`).count(),0);
  await extra.locator('.bind-variant').click();
  await el('#binding-remove').click();
  await extra.locator('.bind-variant').filter({hasText:'绑定基础'}).waitFor();
  assert.equal(await extra.locator('.variant-parent').count(),0);

  // A different-icon match can be overridden and restored without a reload.
  await junker.locator('.spectrum-idea').click();
  await el('.binding-info [title=ideology_paternalistic]').waitFor();
  assert.match(await el('.binding-info').innerText(),/法律组重合/);
  await el('.binding-info .bind-variant').click();
  await setBase('ideology_liberal');
  await el('.binding-info [title=ideology_liberal]').waitFor();
  assert.match(await el('.binding-info').innerText(),/手动绑定/);
  assert.equal(await parent.locator('.variant-index [title=ideology_junker_paternalistic]').count(),0);
  await el('.binding-info .bind-variant').click();
  await el('#binding-remove').click();
  await el('.binding-info [title=ideology_paternalistic]').waitFor();
  assert.match(await el('.binding-info').innerText(),/法律组重合/);
  await el('[data-action=dismiss]').click();
  assert.ok(await parent.locator('.variant-index [title=ideology_junker_paternalistic]').isVisible());
  assert.deepEqual(bindings,{});
  await page.reload();
  await toggle.waitFor();
  assert.equal(await magnatial.isVisible(),false);
  await el('#query').fill('ideology_magnatial');
  await page.waitForURL(/q=ideology_magnatial/);
  await magnatial.waitFor();
  assert.equal(await toggle.getAttribute('aria-expanded'),'true');
  await page.goto(base+'&read=spectrum&q=ideology_paternalistic');
  await parent.locator('.variant-index [title=ideology_junker_paternalistic]').waitFor();
  assert.equal(await el('.spectrum tbody:visible').count(),familySize+1);
  await page.goto(base+'&role=extra');
  await el('.role-filter a.on[href*="role=extra"]').first().waitFor();
  assert.equal(await el('.spectrum tbody:visible').count(),items.filter(x=>x.role==='extra').length);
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
  console.log('Checked 27 single replacements, British India, manual overrides, folding, all stance cells, source lines, filters, detail links and narrow layout.');
}

(async()=>{
  const browser = await chromium.launch(process.platform==='win32'?{channel:'msedge'}:{});
  try {await check(await browser.newPage({viewport:{width:1440,height:900}}))}
  finally {await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
