'use strict';
const $ = (selector, root=document) => root.querySelector(selector);
const $$ = (selector, root=document) => [...root.querySelectorAll(selector)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num = n => n.toLocaleString('en-US');
const paths = {
  edit:'M15 5l4 4M4 16l-1 5 5-1L21 7l-4-4L4 16Z',
  menu:'M3 6h18M3 12h18M3 18h18',
  scale:'M12 3v17m-5 1h10M3 7l18-2M6 7 2 15h8L6 7m12-2-4 8h8l-4-8M2 15a4.5 4.5 0 0 0 8 0m4-2a4.5 4.5 0 0 0 8 0',
  book:'M12 6Q6 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
  lang:'M3 5h12M9 2v3m3 0q-1 9-9 13m2-9q2 5 7 7m0 5 5-12 5 12m-8-4h6',
  people:'M11 12a4 4 0 1 0-.01 0M3 21v-2q0-4 5-4h5q5 0 5 4v2M17 4a4 4 0 0 1 0 7m2 4q3 1 3 5',
  ballot:'M3 14h18v7H3zM6 14v-3h2m8 0h2v3M7 6l6-5 5 6-6 5z',
  movement:'M3 9h5l11-5v15L8 14H3Zm5 0v5m-3 0 2 6h3l-2-6m13-5v5',
  search:'M10.5 18a7.5 7.5 0 1 1 .01 0M16 16l5 5',
  star:'M12 2l3.1 6.2L22 9.3l-5 4.9 1.2 6.8-6.2-3.2L5.8 21 7 14.2 2 9.3l6.9-1.1Z',
  help:'M12 22a10 10 0 1 0-.01 0M9 9a3 3 0 1 1 5 2.3q-2 1-2 2.7m0 3h.01',
  building:'M2 8l10-5 10 5H2zm3 3v7m5-7v7m4-7v7m5-7v7M2 21h20',
  brain:'M9 19H5v-5l-2-2 2-3a7.7 7.7 0 0 1 15 2c0 4-3 5-3 8v2H9zm2-11 1.5-2L14 8l2 .5-1.5 2 .1 2L12.5 12l-2 .5v-2L9 8.5Z',
  badge:'M12 15a6 6 0 1 0-.01 0M8 14l-2 8 6-3 6 3-2-8',
  law:'m10 4 2-2 8 8-2 2ZM3 11l2-2 8 8-2 2ZM7 10l4-4m1 9 4-4m-2 2 7 7M2 22h10',
  flag:'M5 22V4c5-5 10 4 16-1v11c-6 5-11-4-16 1',
  factory:'M3 20V9l6 4V9l6 4 1-10h4l1 17H3Zm4-4h1m3 0h1m3 0h1',
  package:'M12 22 3 17V7l9-5 9 5v10zm0 0V12L3 7m9 5 9-5M7.5 4.5l9 5V14',
  basket:'M2 10h20l-2.5 10h-15L2 10Zm4 0 4-7m8 7-4-7m-6 11 .6 2.5M12 14v2.5m4-2.5-.6 2.5',
  flask:'M9 3h6m-5 0v7L4 19q-1 2 2 2h12q3 0 2-2l-6-9V3M8 14h8',
  file:'M6 2h8l5 5v15H5V2zm8 0v6h5M9 12h6m-6 4h6',
  code:'m8 6-6 6 6 6m8-12 6 6-6 6M14 3 10 21',
  refresh:'M20 9a8 8 0 0 0-14-3L3 9m0-6v6h6m-5 6a8 8 0 0 0 14 3l3-3m0 6v-6h-6',
  down:'m6 9 6 6 6-6',right:'m9 6 6 6-6 6',back:'M20 12H4m7-7-7 7 7 7',
  arrow:'M4 12h16m-6-6 6 6-6 6', switch:'M3 8h18l-4-4m4 12H3l4 4',
  updown:'m8 8 4-4 4 4m-8 8 4 4 4-4',check:'m5 12 4 4L19 6',
  sliders:'M4 7h9m4 0h3M4 17h3m4 0h9M15 9a2 2 0 1 0-.01 0M9 19a2 2 0 1 0-.01 0',
  close:'M6 6l12 12M6 18 18 6', copy:'M9 8h12v13H9zM5 16H3V3h12v2',
  crown:'m3 6 5 5 4-8 4 8 5-5-2 11H5Zm3 14h12',
  globe:'M12 22a10 10 0 1 0-.01 0M2 12h20M12 2q-9 10 0 20 9-10 0-20Z',
  calendar:'M4 5h16v16H4zM8 3v4m8-4v4M4 10h16',
  folder:'M2 19V5h8l2 3h10v11z',
  link:'M10 14l4-4M8 10l-3 3a4 4 0 0 0 6 6l3-3m2-2 3-3a4 4 0 0 0-6-6l-3 3',
  more:'M5 12h.1m6.9 0h.1m6.9 0h.1',
};
function icon(name,size=18) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name] || paths.file}"/></svg>`;
}
$$('[data-icon]').forEach(el => el.innerHTML=icon(el.dataset.icon,19));
const categories = {
  interest_groups:'利益集团', ideologies:'意识形态', interest_group_traits:'集团特质', laws:'法律', country_definitions:'国家定义',
  buildings:'建筑', goods:'商品', technologies:'科技', production_methods:'生产方式', events:'事件', journal_entries:'日志条目', dlc_metadata:'DLC 清单',
  scripted_effects:'脚本效果', scripted_triggers:'脚本触发器', script_values:'脚本数值', static_modifiers:'静态修正',
  scripted_modifiers:'脚本修正', modifier_type_definitions:'修正类型', 'history/countries':'国家开局', 'history/global':'全局历史',
  'history/characters':'历史人物','history/states':'地区历史','history/buildings':'开局建筑','history/governments':'政府历史',
  'history/pops':'人群历史','history/population':'人口历史','history/diplomacy':'外交历史','history/political_movements':'政治运动历史',
  cultures:'文化', religions:'宗教', law_groups:'法律组', game_concepts:'游戏概念', decisions:'决议', institutions:'机构',
  character_templates:'人物模板', character_traits:'人物特质', parties:'政党', pop_types:'职业', pop_needs:'人群需求', buy_packages:'财富等级购买包',
  company_types:'公司', production_method_groups:'生产方式组', country_formation:'国家统一', government_types:'政府类型',
  strategic_regions:'战略区域', geographic_regions:'地理区域', discrimination_traits:'文化特质', government_setup:'政府设置',
  political_movements:'政治运动', political_movement_categories:'政治运动类别', political_movement_pop_support:'人群支持提示',
  political_lobbies:'政治游说团体', building_groups:'建筑组', achievements:'成就', defines:'常量',
  on_actions:'触发动作', amendments:'修正案', decrees:'法令', prestige_goods:'名牌商品', diplomatic_actions:'外交行动',
  diplomatic_plays:'外交博弈', company_charter_types:'公司特许状', loc:'本地化文本', eras:'时代', flag_definitions:'旗帜定义',
  country_creation:'国家创建', country_ranks:'国家等级', country_types:'国家类型', dynamic_country_names:'动态国名',
  coat_of_arms:'纹章', state_traits:'地区特质', combat_unit_types:'作战单位', subject_types:'附属国类型', journal_entry_groups:'日志组'
};
const frequent = {interest_groups:'people',parties:'ballot',political_movements:'movement',ideologies:'brain',interest_group_traits:'badge',laws:'law',pop_needs:'basket',country_definitions:'flag',buildings:'factory',goods:'package',technologies:'flask',production_methods:'sliders',events:'file',scripted_effects:'code'};
const catName = k => categories[k] || k;
const view = $('#view'), query = $('#query'), panel = $('#panel'), popup = $('#popup');
let meta, data, route, requestID=0, toastTimer, searchTimer, tag='SPA', dlc=true, vars='', onlyDiff=false, expanded=new Set();
let stack=[], panelID=0;
const storage = {get(key,def){try{return JSON.parse(localStorage.getItem(key))??def}catch{return def}},
 set(key,value){try{localStorage.setItem(key,JSON.stringify(value))}catch{}}};
let favorites = storage.get('marks',[]);
const loading = label => `<div class="loading"><span></span>${label||'正在读取…'}</div>`;
function toast(msg){
  $('#toast').textContent=msg; $('#toast').classList.add('show');
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').classList.remove('show'),2400);
}
function errorView(e) {
  return `<div class="empty">${icon('help',28)}<h3>${esc(e.message)}</h3>
    <p>请检查本地阅读器是否仍在运行，以及 Steam 是否已完成更新。</p><button class="btn" data-action="reload">重新扫描</button></div>`;
}
async function api(name, params={}) {
  const args = new URLSearchParams(params);
  if(meta && name!=='meta') args.set('v',meta.signature);
  let res;
  try { res=await fetch('/api/'+name+'?'+args) } catch { throw new Error('无法连接本地阅读器') }
  const body=await res.json();
  if(!res.ok) throw new Error(body.error||'读取失败');
  return body;
}
async function listEntries(cat,q='',mode='browse'){
  const entries=[];
  for(let page=0;;page++){
    const r=await api('search',{cat,q,mode,page});
    entries.push(...r.items);
    if(!r.more)return entries;
  }
}
function pic(path,cls='thumb') {
  return path?`<img class="${cls}" alt="" loading="lazy" src="/api/icon?path=${encodeURIComponent(path)}">`:'';
}
document.addEventListener('error',e=>{
  if(e.target.tagName==='IMG') e.target.replaceWith(document.createTextNode(e.target.alt||''));
},true);
function rich(text) {
  return esc(text).replace(/@([\w.]+)!/g,(token,key)=>meta.icons[key]?
    `<img class="glyph" src="/api/icon?path=${encodeURIComponent(meta.icons[key])}" alt="${token}" title="${token}">`:token);
}
// Keep localized names separate from the game's labels, keys, prose and source code.
function personalName(key) {
  return Object.hasOwn(meta.nameEdits,key)?meta.nameEdits[key]:'';
}
function nameText(key,original) {
  const value=personalName(key);
  return value&&value!==original?value+'（'+original+'）':original;
}
function nameHtml(key,original) {
  const value=personalName(key), official=rich(original);
  return value&&value!==original?`${esc(value)}<span class="original-name">（${official}）</span>`:official;
}
function named(x) {
  const key=x.loc||x.key;
  return `<span data-name-key="${esc(key)}" data-original="${esc(x.name)}">${nameHtml(key,x.name)}</span>`;
}
function editName(){
  const x=current()?.result;
  if(!x?.text||x.loc!==x.text.key)return;
  const key=x.loc, previous=personalName(key);
  pop('修正名称',`<div class="name-reference"><span>游戏原名</span><b>${esc(x.name)}</b>
    ${x.text.english?`<span>英文名</span><span lang="en">${esc(x.text.english)}</span>`:''}
    <span>名称键</span><code>${esc(key)}</code></div>
    <label for="custom-name">自定义名称</label>
    <input class="input" id="custom-name" maxlength="120" autocomplete="off" value="${esc(previous)}" placeholder="输入你习惯的译名">
    <p class="name-sample"><span>显示效果</span><b id="name-preview"></b></p>
    <div class="name-error" role="alert"></div>
    <div class="name-actions">${previous?'<button class="bare" id="name-restore">恢复原名</button>':''}
      <button class="btn" data-action="hidepop">取消</button><button class="btn solid" id="name-save">保存名称</button>
    </div>`,'name-editor');
  const input=$('#custom-name'), save=$('#name-save'), restore=$('#name-restore'), error=$('.name-error');
  const preview=()=>{
    const name=input.value.trim();
    $('#name-preview').innerHTML=name&&name!==x.name?`${esc(name)}<span class="original-name">（${esc(x.name)}）</span>`:esc(x.name);
    save.disabled=!name||name===previous||name===x.name;
  };
  async function commit(value){
    input.disabled=save.disabled=true;
    if(restore)restore.disabled=true;
    try{
      const response=await fetch('/api/name',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({id:x.id,key,value,previous,v:meta.signature})});
      const result=await response.json();
      if(!response.ok)throw new Error(result.error||'保存失败');
      meta.nameEdits=result.names;
      for(const el of $$('[data-name-key]'))el.innerHTML=nameHtml(el.dataset.nameKey,el.dataset.original);
      if(input.isConnected)popup.close();
    }catch(e){
      error.textContent=e.message;
      input.disabled=false;
      if(restore)restore.disabled=false;
      preview();
    }
  }
  input.addEventListener('input',preview);
  input.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing)save.click()});
  save.addEventListener('click',()=>commit(input.value.trim()));
  restore?.addEventListener('click',()=>commit(''));
  preview();input.focus();input.select();
}
function showMenu(){
  const navItem=(href, glyph, label, active,count='')=>`<a href="#${esc(href)}" class="navlink ${active?'active':''}">${icon(glyph)}<span>${esc(label)}</span>${count?`<small>${num(count)}</small>`:''}</a>`;
  const {mode,cat}=route;
  $('nav').innerHTML=navItem('compare?tag='+tag,'scale','利益集团对照',mode==='compare')+
    navItem('browse','book','脚本目录',mode==='browse'&&!cat)+navItem('loc','lang','本地化文本',mode==='loc')+
    navItem('text','search','全文检索',mode==='text')+
    '<h5>常用分类</h5>'+Object.entries(frequent).filter(([k])=>meta.cats[k]).map(([k,g])=>
      navItem('browse?cat='+k,g,catName(k),mode==='browse'&&cat===k,meta.cats[k])).join('');
  $('#status').innerHTML=`<div title="${esc(meta.game)}"><strong><i></i>本地游戏文件</strong><small>Victoria 3 &nbsp; v${esc(meta.version)}</small></div>
    <button class="bare" title="重新扫描游戏原文件" aria-label="重新扫描游戏原文件" data-action="reload">${icon('refresh',17)}</button>`;
}
function navigate(mode,args={},replace=false){
  const hash='#'+mode+'?'+new URLSearchParams(args);
  if(replace) { history.replaceState(null,'',hash); render() }
  else if(location.hash===hash) render();
  else location.hash=hash;
}
function readRoute() {
  const [mode,params]=location.hash.slice(1).split('?');
  const p=new URLSearchParams(params);
  const flat=p.get('flat')==='1'&&['ideologies','laws','law_groups','parties','pop_needs','political_movements'].includes(p.get('cat'));
  return {mode:['browse','text','loc','stars'].includes(mode)?mode:'compare', q:p.get('q')||'',
    flat, cat:Object.hasOwn(meta.cats,p.get('cat'))?p.get('cat'):'',page:Math.max(0,parseInt(p.get('page'),10)||0),
    tag:meta.countries.find(c=>c[0]===(p.get('tag')||tag).toUpperCase())?.[0]||tag};
}
function refAttr(x) {
  if (!x) return '';
  return x.id?`data-entry="${x.id}"`:`data-loc="${esc(x.key)}"`;
}
function link(x,cls='',withPic=false,label='') {
  if(!x)return '';
  const text=!label||label===x.name?named(x):esc(label);
  return `<button class="link ${cls}" ${refAttr(x)} title="${esc(x.key)}">${withPic?pic(x.icon,'mini'):''}${text}</button>`;
}
function sourceLink(s,label=''){
  return `<button class="source-link" data-fid="${s.fid}" data-line="${s.line}" data-until="${s.last||s.line}" title="${esc(s.path)}">${icon('code',15)}${esc(label||(s.path.split('/').pop()+' · '+s.line))}</button>`;
}
const fields={name:'名称',ideologies:'意识形态',traits:'集团特质'};
const approval={loyal:'忠诚',happy:'满意',unhappy:'不满'};
const stances={strongly_approve:'强烈赞成',approve:'赞成',neutral:'中立',disapprove:'反对',strongly_disapprove:'强烈反对'};
const stages={interest_groups:'集团激活', 'history/countries':'国家开局','history/global':'全局历史',scripted_effects:'脚本效果'};
const actions={add_ideology:'增加',remove_ideology:'移除',set_interest_group_name:'改名为',set_ig_trait:'设置特质',add_ruling_interest_group:'加入政府',remove_ruling_interest_group:'离开政府'};
const dlcKind={tag:'DLC',check:'DLC 条件',effect:'DLC 改动'};
function dlcLabels(items){
  if(!items?.length)return '';
  const labels=Object.entries(dlcKind).map(([k,prefix])=>{
    const group=items.filter(d=>(d.kind||'tag')===k);
    if(!group.length)return '';
    return `<span class="dlc-label" title="${esc(group.map(d=>d.pack||d.name).join(' / '))}">${prefix} · ${esc(group.map(d=>d.name).join('、'))}</span>`;
  });
  return `<span class="dlc-labels">${labels.join('')}</span>`;
}
function dlcDetails(x){
  if(!x.dlcSources?.length)return '';
  const kinds={...actions,tag:'脚本标记',check:'功能条件',set_ideology:'设置立场',set_core_ideology:'设置核心立场',
    activate_law:'启用法律',add_technology_researched:'研究科技'};
  const effects=x.dlcSources.some(s=>!['tag','check'].includes(s.kind));
  return `<details class="dlc-panel"><summary>${icon('right',14)}${dlcLabels(x.dlc)}<small>来源 ${x.dlcSources.length}</small></summary>
    ${effects?'<p>这些脚本会在各自的条件下使用或改变该项。基础游戏中也可能有这项设定。</p>':''}
    ${x.dlcSources.map(s=>`<div class="dlc-source"><span>${esc(s.name)} · ${esc(kinds[s.kind]||s.kind)}</span>
      ${sourceLink(s,(s.kind==='check'?s.feature:catName(s.cat)+' '+s.key)+' · '+s.line)}</div>`).join('')}
    </details>`;
}
const def=k=>data.defs[k];
function itemList(items,cls='') {
  return items.length?items.map(k=>link(def(k),cls,true)).join(''):'<span class="muted">—</span>';
}
function groupDetails(g) {
  const sides=[g.before,g.after];
  const keys=Object.keys({...g.before.traits,...g.after.traits}).sort((a,b)=>Object.keys(approval).indexOf(a)-Object.keys(approval).indexOf(b));
  const detailRow=(title,values)=>`<div class="detail-row"><span>${title}</span>${values.map((v,i)=>`<div>${v.map(k=>link(def(k),values[1-i].includes(k)?'':i?'plus':'minus',true)).join('')}</div>`).join('')}</div>`;
  const lawRows=g.opinions.map(o=>`<details class="law-list"><summary>${icon('right',15)}法律态度差异 <span>${o.laws.length}</span></summary>
    <div class="detail-row titles"><span>法律</span>${link(def(o.old))}${link(def(o.new))}</div>
    ${o.laws.map(([k,a,b])=>`<div class="detail-row">${link(def(k),'',true)}${[a,b].map(v=>`<span class="${v?.includes('disapprove')?'neg':v?.includes('approve')?'pos':''}">${esc(stances[v]||'未指定')}</span>`).join('')}</div>`).join('')}</details>`).join('');
  return `<div class="expanded">
    <div class="subhead"><h4>完整设定</h4><div class="actions">${partyGuide.groupLink(g.key)}<button class="link" data-entry="${def(g.key).id}">${icon('book',15)}阅读集团脚本</button></div></div>
    <div class="detail-row titles"><span></span><b>通用设定</b><b>${named(data.country)}</b></div>
    ${detailRow('集团名称',sides.map(s=>[s.name]))}${detailRow('意识形态',sides.map(s=>s.ideologies))}
    ${keys.map(k=>detailRow('特质 · '+esc(approval[k]||k),sides.map(s=>[s.traits[k]].filter(Boolean)))).join('')}
    ${lawRows}
    ${g.sources.length?`<h4 class="trace-label">脚本依据</h4>${g.sources.map(s=>`<div class="trace">
      <span class="tag">${esc(stages[s.stage]||s.stage)}</span><div>${esc(actions[s.action])} ${link(def(s.key))}${s.reason?`<small>${esc(s.reason)}</small>`:''}
      ${s.laws.map(l=>sourceLink(l,l.name+'的开局依据 · '+l.line)).join(' ')}</div>
      ${sourceLink(s)}</div>`).join('')}`:''}</div>`;
}
function groupRow(g){
  const d=def(g.key), changed=g.changes.length>0, open=expanded.has(g.key);
  const diff=changed?g.changes.map(c=>`<div class="change"><span class="kind">${fields[c.kind]}</span><div class="values">${itemList(c.minus,'minus')}</div>
    <span class="arr">${icon('arrow',17)}</span><div class="values">${itemList(c.plus,'plus')}${dlcLabels(c.dlc.map(name=>({name})))}</div></div>`).join(''):
    `<div class="unchanged">${icon('check',16)}与通用设定相同</div>`;
  return `<article class="group ${open?'open':''}"><div class="group-main" data-group="${esc(g.key)}">
    <div class="identity">${pic(d.icon,'portrait')}<div><strong>${named(d)}${g.after.ruling?`<span class="ruling" title="国家历史指定该集团开局执政">${icon('crown',13)}执政</span>`:''}</strong>
      <code>${esc(d.key)}</code></div></div>
    <div class="changes">${diff}</div><button class="bare expand" aria-expanded="${open}" aria-label="${open?'收起':'展开'}${esc(d.name)}">${icon('down',17)}</button>
    </div>${open?groupDetails(g):''}</article>`;
}
function comparison(){
  const changed=data.groups.filter(g=>g.changes.length), rows=onlyDiff?changed:data.groups;
  const open=rows.length&&rows.every(g=>expanded.has(g.key));
  const country=data.country;
  view.innerHTML=`<section class="hero">
    <div class="headline"><h1>利益集团对照</h1><span class="date">${icon('calendar',15)}1836 年开局</span></div>
    <div class="country-line">
      <button class="country" data-action="country">${icon('globe',19)}<strong>${named(country)}</strong><code>${esc(country.key)}</code>${icon('down',16)}</button>
      <span class="facts">主流文化 ${data.cultures.map(c=>link(c)).join(' · ')}</span>
      <span class="facts">国教 ${link(data.religion)}</span>
    </div>
  </section>
  <div class="toolbar">
    <div class="tabs"><button data-action="all" class="${!onlyDiff?'selected':''}">全部集团 <b>${data.groups.length}</b></button>
    <button data-action="diff" class="${onlyDiff?'selected':''}">仅看差异 <b>${changed.length}</b></button></div>
    <div class="actions"><button class="bare" data-action="setup">${icon('sliders',16)}推演条件 · ${dlc?'含 DLC':'无 DLC'}${vars?' *':''}</button>
    <i></i><button class="bare" data-action="expand">${icon('updown',16)}${open?'收起全部':'展开全部'}</button></div>
  </div>
  <section class="sheet">
    <div class="table-head"><span>利益集团</span><div class="change"><span>差异项</span><span>通用设定</span><span></span><span>${named(country)} <code>${esc(country.key)}</code></span></div></div>
    ${rows.map(groupRow).join('')||'<div class="empty">未发现名称、意识形态或集团特质差异。</div>'}
  </section>
  <div class="footnote">${icon('help',15)}<span>对照名称、意识形态和特质。点击集团行可查看完整设定和脚本依据。执政标记来自国家历史。</span></div>
  ${data.notes.map(n=>`<div class="footnote">${esc(n)}</div>`).join('')}`;
}


function highlight(t,q) {
  if(!q) return esc(t);
  const at=t.toLowerCase().indexOf(q.toLowerCase());
  return at<0?esc(t):esc(t.slice(0,at))+'<mark>'+esc(t.slice(at,at+q.length))+'</mark>'+esc(t.slice(at+q.length));
}
function textHit(x,q){
  return `<div class="hit"><button class="hit-main" data-fid="${x.fid}" data-line="${x.line}">
    <span>${esc(x.path)} <b>· ${x.line}</b></span><code>${highlight(x.text,q)}</code></button>
    ${x.entry?link(x.entry,'hit-ref'):''}</div>`;
}
function card(x) {
  if(x.cat==='parties')x=partyGuide.summary(x);
  if(x.cat==='political_movements')x=movementGuide.summary(x);
  const loc=x.cat==='loc';
  return `<button class="card" ${!loc&&!x.id?`data-missing="${esc(x.key)}" data-kind="${esc(x.cat)}"`:refAttr(x)}>${pic(x.icon,'card-icon')||`<span class="fallback">${icon(loc?'lang':frequent[x.cat]||'code')}</span>`}
    <div><strong>${named(x)}</strong>${x.name!==x.key?`<code>${esc(x.key)}</code>`:''}${dlcLabels(x.dlc)}</div>
    <small>${esc(loc&&x.path?x.path.split('/').pop().split('_l_simp')[0]:catName(x.cat))}</small>${icon('right',16)}</button>`;
}
function catalog(){
  const top=Object.keys(categories).filter(k=>meta.cats[k]);
  const all=[...top,...Object.keys(meta.cats).filter(k=>!top.includes(k)).sort()];
  return `<div class="cat-grid">${all.map(k=>`<a class="category" href="#browse?cat=${k}">
    ${icon(frequent[k]||'folder',19)}<div><strong>${esc(catName(k))}</strong>${catName(k)!==k?`<code>${esc(k)}</code>`:''}</div><span>${num(meta.cats[k])}</span></a>`).join('')}</div>`;
}
async function browse(seq){
  const {mode,cat,q,page}=route, isIndex=mode==='browse'&&!cat&&!q;
  const ideas=mode==='browse'&&cat==='ideologies';
  const lawIndex=mode==='browse'&&(cat==='laws'||cat==='law_groups');
  const parties=mode==='browse'&&cat==='parties';
  const needs=mode==='browse'&&cat==='pop_needs';
  const movements=mode==='browse'&&cat==='political_movements';
  if(movements&&!route.flat)return movementGuide.show(seq);
  if(needs&&!route.flat)return needsGuide.show(seq);
  if(parties&&!route.flat)return partyGuide.show(seq);
  if((ideas||lawIndex&&!q)&&!route.flat)return ideaGuide.show(seq);
  const title={loc:'本地化文本',text:'全文检索',stars:'收藏夹',browse:cat?catName(cat):q?'搜索结果':'脚本目录'}[mode];
  const desc={browse:cat?`当前分类共 ${num(meta.cats[cat])} 个定义`:`共 ${num(Object.values(meta.cats).reduce((a,b)=>a+b,0))} 个定义 · ${num(meta.files)} 个脚本文件`,
    text:'搜索 common、events 和 dlc_metadata 目录里的脚本原文，包括注释。',loc:`${num(meta.words)} 个本地化键 · 简体中文和英文`,stars:'收藏仅保存在当前浏览器。'}[mode];
  let html=`<section class="hero compact"><div class="headline"><h1>${esc(title)}</h1>
    ${cat?`<code>${esc(cat)}</code>`:''}</div><p>${esc(desc)}</p></section>`;
  if(ideas)html+='<a class="link" href="#browse?cat=ideologies">返回意识形态导读</a>';
  if(parties)html+='<a class="link" href="#browse?cat=parties">返回政党导读</a>';
  if(needs)html+='<a class="link" href="#browse?cat=pop_needs">按生活水平查看需求</a>';
  if(movements)html+='<a class="link" href="#browse?cat=political_movements">返回政治运动预览</a>';
  if(lawIndex)html+=`<a class="link" href="#browse?cat=${cat}">${icon('back',15)}按游戏分组</a>`;
  if(isIndex){
    view.innerHTML=html+catalog();return;
  }
  if(mode==='stars'){
    const saved=[];
    for(let i=0;i<favorites.length;i+=30){
      const items=favorites.slice(i,i+30).map(f=>[f.cat,f.key]);
      saved.push(...await api('resolve',{items:JSON.stringify(items)}));
    }
    if(seq!==requestID)return;
    view.innerHTML=html+`<div class="sheet results">${saved.map(card).join('')||'<div class="empty">还没有收藏。打开一个条目，点击右上角的星标即可收藏。</div>'}</div>`;return;
  }
  html+=`<div class="toolbar"><div class="tabs">${[['browse','定义'],['text','脚本原文'],['loc','本地化']].map(([m,t])=>`<button data-mode="${m}" class="${m===mode?'selected':''}">${t}</button>`).join('')}</div>
    ${mode!=='loc'?`<select aria-label="筛选分类" id="cat"><option value="">全部分类</option>${Object.keys(meta.cats).sort((a,b)=>Number(!!categories[b])-Number(!!categories[a])).map(k=>`<option value="${k}" ${cat===k?'selected':''}>${esc(catName(k))}</option>`).join('')}</select>`:''}</div>`;
  if(mode==='text'&&!q) {
    view.innerHTML=html+`<div class="sheet empty">${icon('search',26)}<h3>输入要查找的脚本片段</h3><p>点击上方搜索框或按 Ctrl K。例如</p>
      <div class="examples">${['spain_carlist_victory','add_ideology','c:SPA'].map(t=>`<button class="btn" data-sample="${t}">${t}</button>`).join('')}</div></div>`;return;
  }
  view.innerHTML=html+loading('正在检索…');
  const result=await api('search',{mode,cat,q,page});
  if(seq!==requestID)return;
  const pager=`<div class="pager"><button class="bare" data-page="${page-1}" ${page?'':'disabled'}>${icon('back',15)}上一页</button>第 ${page+1} 页
    <button class="bare" data-page="${page+1}" ${result.more?'':'disabled'}>下一页${icon('arrow',15)}</button></div>`;
  view.innerHTML=html+`<div class="results sheet"><div class="result-title">${result.count==null?'按源文件排序':num(result.count)+' 个结果'} ${q?' · '+esc(q):''}${pager}</div>
    ${result.items.map(x=>mode==='text'?textHit(x,q):card(x)).join('')||`<div class="empty">没有匹配项。${cat?'可尝试切换到全部分类。':'可尝试换一个关键词或检索范围。'}</div>`}</div>${result.items.length>8?pager:''}`;
}
async function render(){
  if(!meta)return;
  const seq=++requestID;
  clearTimeout(searchTimer);
  panel.close();popup.close();document.body.classList.remove('nav-open');
  route=readRoute();
  if(query.value.trim()!==route.q)query.value=route.q;
  query.placeholder=({text:'搜索脚本原文或注释',loc:'搜索本地化键、中文或英文文本'})[route.mode]||'搜索中文名、英文名、脚本 ID 或 DLC 全名';
  window.scrollTo(0,0);
  if(route.tag!==tag){tag=route.tag;vars='';expanded.clear()}
  showMenu();
  try {
    if(route.mode==='compare'){
      const result=await api('compare',{tag,dlc:dlc?1:0,vars});
      if(seq!==requestID)return;
      data=result;comparison();
    }else await browse(seq);
  }catch(e){if(seq===requestID)view.innerHTML=errorView(e)}
}
function pop(title,body,kind=''){
  popup.className=kind;
  popup.innerHTML=`<div class="dialog-head"><h3>${esc(title)}</h3><button class="bare" data-action="hidepop" aria-label="关闭">${icon('close',20)}</button></div>
    <div class="pop-inner">${body}</div>`;
  popup.showModal();
}
function countryPicker(){
  pop('选择开局国家',`<div class="input">${icon('search')}<input id="country-q" placeholder="输入国家名称或代码" autocomplete="off"></div>
    <div id="countries"></div>`,'picker');
  const input=$('#country-q');
  const update=()=>{
    const q=input.value.trim().toLowerCase();
    const common=['SPA','SPC','CHI','PRU','JAP','GBR','FRA','RUS','USA','BIC','AUS','TUR','POR'];
    const rank=([k,n,en])=>q?([k,n,en].some(s=>s.toLowerCase()===q)?-1:1):(common.includes(k)?common.indexOf(k):99);
    const values=meta.countries.filter(c=>[...c,personalName(c[0])].some(s=>s.toLowerCase().includes(q))).sort((a,b)=>rank(a)-rank(b));
    $('#countries').innerHTML=values.map(([k,n,en])=>`<button data-country="${esc(k)}" class="${k===tag?'picked':''}"><code>${esc(k)}</code><b>${named({key:k,name:n})}</b><small>${esc(en)}</small>${k===tag?icon('check',17):''}</button>`).join('')||'<p>未找到有开局历史的国家。</p>';
    $('#countries').scrollTop=0;
  };
  input.addEventListener('input',update);
  input.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing)$('#countries button')?.click()});
  update();input.focus();
}
function setup(){
  pop('推演条件',`<p>依据本地定义、集团激活效果、国家和全局历史推算。按首都判断地理区域，国教缺省时取第一主流文化的宗教。</p>
    <label class="tick"><input type="checkbox" id="dlc" ${dlc?'checked':''}> 假设所有 DLC 功能已启用</label>
    <p>默认开启，改动旁会标出对应 DLC。取消勾选可查看无 DLC 的开局。这里只推演脚本条件，不检测 Steam 授权。</p>
    <h4>额外设为存在的变量</h4><input class="input" id="vars" placeholder="例如 spain_carlist_victory" value="${esc(vars)}">
    <p>多个变量用空格隔开。只改变条件判断，不执行事件。</p>
    <details class="conditions"><summary>开局法律与来源 · ${data.laws.length}</summary>${data.laws.map(l=>`<div>${link(l)}${l.source?sourceLink(l.source):'默认假设'}</div>`).join('')}</details>
    <div class="quick">${link(data.country,'',false,'国家定义')}${link(data.history,'',false,'国家历史')}</div>
    <button class="btn solid wide" data-action="apply">应用条件</button>`);
}
function help(){
  pop('使用说明',`<h4>利益集团对照</h4><p>以通用集团名称、基础意识形态和 on_enable 默认特质为基准。红色表示移除，绿色表示新增。展开集团行可查看特质、被替换的意识形态在法律态度上的差异，以及各项变化的脚本来源。</p>
    <p>这是开局脚本的静态推算。未模拟完整引擎、运行中事件、存档和模组加载顺序。默认假设所有 DLC 功能开启，可在“推演条件”切换。执政只标记国家历史明确指定的集团。</p>
    <h4>DLC 来源</h4><p>对照页标注影响开局差异的 DLC。条目上的“DLC”来自脚本标记，“DLC 条件”表示脚本检查了相关开关，“DLC 改动”表示其他脚本会在特定条件下使用或改变该项。在条目中展开标签可查看对应行。搜索 DLC 全名或编号（如 dlc016）可以查找相关定义。未识别的开关保留原名。</p>
    <h4>意识形态导读</h4><p>立场光谱按意识形态和法律组逐行排列。点意识形态看详情，点法律组筛选，点法律名查看表态原文。“中立”对应脚本明确写出的 neutral。没有单独表态的法律不列入表格。</p>
    <p>“设计分析”可以比较集团基础立场的分工、新立场接手的法律组和具体法律态度。选择“只看基础分工”读各条立场的核心问题。点“如何判断同一生态位”查看归类方法。</p>
    <p>在“全部”或“集团基础”里，点“展开”查看变体。按脚本中的替换集团比较法律组，重合数量最多且唯一、至少重合一组时自动归类。点非基础条目的“绑定基础”可自行选择归属，手动绑定优先，解除后恢复自动判断。</p>
    <h4>集团扩展</h4><p>在主题索引、坐标对照或按法律页选择“集团扩展”，可以按替换、授予来源和事件线筛选。一个立场可有多种来源。点开“来源与替换”可查看移除、加入或调用效果的脚本行。</p>
    <h4>政党</h4><p>选一个利益集团，查看各党的激活条件、入党限制和影响权重的因素。点政党可核对领袖、法律、科技、其他成员和各国党名的条件。试算按脚本顺序计算勾选的修正，实际归属取决于游戏进程。</p>
    <h4>政治运动</h4><p>按类别浏览运动，选择一项法律比较默认核心立场。在“人群与领袖”里，可按游戏中的支持提示和受施压集团的领袖立场筛选。点击运动名查看成立、解散及人群支持条件。</p>
    <h4>法律组</h4><p>左侧“法律”按游戏分组。展开一组，点名称查看脚本，点“看立场”查看支持者和反对者。若法律没有单列态度且指定了母法，页面会标出母法及其立场。</p>
    <h4>人群需求</h4><p>按生活水平查看每组可用的商品。点档名从该档第一级开始看，用下拉框或左右箭头切换等级。搜索商品可反查它能满足哪些需求。等级取自财富购买包，实际生活水平还可能受其他修正影响。</p>
    <h4>查找和阅读</h4><p>按 Ctrl K 搜索。条目内可以点击引用，查看脚本原文、反向引用和中英文本。“展开调用”会代入已知参数。不能确定的动态文本保留游戏表达式。按 Esc 关闭窗口。</p>
    <h4>游戏原文件</h4><code class="path">${esc(meta.game)}</code>
    <p>从 common、events、dlc_metadata、中文及英文本地化和文本图标表读取。索引只保存在运行内存中。游戏更新后刷新页面或点击左下角的重新扫描即可。收藏夹只保存分类和脚本键。</p>`);
}
function doSearch(replace=false){
  const mode=['loc','text'].includes(route.mode)?route.mode:'browse';
  const args={cat:route.cat,q:query.value.trim(),...(route.flat?{flat:1}:{})};
  const p=new URLSearchParams(location.hash.split('?')[1]);
  if(mode==='browse'&&route.cat==='parties'&&!route.flat&&p.get('ig'))args.ig=p.get('ig');
  if(mode==='browse'&&route.cat==='pop_needs'&&!route.flat&&p.get('level'))args.level=p.get('level');
  if(mode==='browse'&&route.cat==='political_movements'&&!route.flat){
    for(const k of ['type','read','law','factor','leader'])if(p.get(k))args[k]=p.get(k);
  }
  if(mode==='browse'&&route.cat==='ideologies'&&!route.flat){
    const read=p.get('read')||'spectrum';
    args.read=['spectrum','design'].includes(read)?read:'themes';
    if(read==='design'&&p.get('ig'))args.ig=p.get('ig');
    if(read==='spectrum'&&p.get('group'))args.group=p.get('group');
    if(read===args.read)for(const key of ['role','via'])if(p.get(key))args[key]=p.get(key);
  }
  navigate(mode,args,replace);
}
$('#finder').addEventListener('submit',e=>{e.preventDefault();clearTimeout(searchTimer);if(meta)doSearch()});
query.addEventListener('input',e=>{
  if(!meta||e.isComposing)return;
  clearTimeout(searchTimer);
  if(!query.value&&!['loc','browse','text'].includes(route.mode))return;
  searchTimer=setTimeout(()=>doSearch(!!route.q),360);
});
document.addEventListener('change',e=>{if(e.target.id==='cat')navigate(route.mode,{q:route.q,cat:e.target.value})});
document.addEventListener('keydown',e=>{
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){
    e.preventDefault();panel.close();popup.close();query.focus();query.select()
  }
  if(e.key==='Escape')document.body.classList.remove('nav-open');
});


const current=()=>stack.at(-1);
function openItem(item) {
  popup.close();
  if(!panel.open){stack=[];panel.showModal()}
  if(current())current().scroll=$('.panel-body')?.scrollTop||0;
  stack.push(item);
  drawPanel();
}
const favorite=x=>favorites.some(f=>f.cat===x.cat&&f.key===x.key);
function starButton(x) {
  return `<button class="bare ${favorite(x)?'starred':''}" data-action="star" aria-label="收藏" title="${favorite(x)?'取消收藏':'加入收藏'}">${icon('star',19)}</button>`;
}
function panelFrame(item,body) {
  const x=item.result;
  const label=({source:'脚本原文',loc:'本地化文本',call:'展开调用'})[item.type]||catName(x?.cat||'脚本条目');
  panel.innerHTML=`<div class="dialog-head">
    ${stack.length>1?`<button class="bare" data-action="previous" title="返回上一条">${icon('back',20)}返回</button><i></i>`:''}
    <strong>${esc(label)}</strong><div class="actions">${item.mark?starButton(item.mark):''}
    <button class="bare" data-action="dismiss" aria-label="关闭" title="关闭">${icon('close',21)}</button></div></div>
    <div class="panel-body">${body}</div>`;
  $('.panel-body').scrollTop=item.scroll||0;
}
function codeToken(tok,links) {
  if(tok.startsWith('#'))return `<i class="comment">${esc(tok)}</i>`;
  const x=links[tok];
  if(x?.id)return `<button class="symbol" data-entry="${x.id}" title="${esc(nameText(x.loc||x.key,x.name)+' · '+catName(x.cat))}">${esc(tok)}</button>`;
  if(tok.startsWith('"'))return `<span class="str">${esc(tok)}</span>`;
  if(['if','else','else_if','limit','OR','AND','NOT','NOR','trigger'].includes(tok))return `<b>${tok}</b>`;
  if(/^(?:yes|no|[-+.\d]+)$/.test(tok))return `<span class="num">${tok}</span>`;
  return esc(tok);
}
function codeLine(s,links) {
  return (s.match(/#.*|"(?:[^"\\]|\\.)*"|@?[\w-]+(?:\.[\w-]+)*|[^\w"#@-]+|./gu)||[]).map(tok=>codeToken(tok,links)).join('');
}
function codeTable(lines,start,links={},line=0,until=0){
  return `<div class="codebox" tabindex="0">${lines.map((s,i)=>{
    const n=start+i, active=n>=line&&n<=until;
    return `<div class="line ${active?'active':''}" data-row="${n}"><span>${n}</span><code>${codeLine(s,links)||' '}</code></div>`
  }).join('')}</div>`;
}
function copyBtn(text) {
  return `<button class="bare" data-copy="${esc(text)}" title="复制" aria-label="复制">${icon('copy',15)}</button>`;
}
function filePath(x) {
  return `<div class="path">${icon('file',15)}<code>${esc(x.path)}</code>${copyBtn(meta.game+'\\'+x.path.replaceAll('/','\\'))}</div>`;
}
function sourceBody(item){
  const x=item.result;
  const prev=+x.start>1, next=x.start+x.lines.length<=x.total;
  return `<div class="source-detail">${filePath(x)}
    <div class="source-nav"><button class="bare" data-jump="${Math.max(1,x.start-121)}" ${prev?'':'disabled'}>${icon('back',15)}上一段</button>
    <label>转到行 <input type="number" id="line-number" value="${item.line}" min="1" max="${x.total}"> / ${num(x.total)} <button class="bare" data-action="jump">定位</button></label>
    <button class="bare" data-jump="${Math.min(x.total,x.start+x.lines.length+40)}" ${next?'':'disabled'}>下一段${icon('arrow',15)}</button></div>
    ${codeTable(x.lines,x.start,x.links,item.line,item.until||item.line)}</div>`;
}
function textSection(t,heading) {
  if(!t)return '';
  return `<div class="text-section"><div class="subhead"><h4>${esc(heading)}</h4>${copyBtn(t.key)}</div><code>${esc(t.key)}</code>
    <p class="reading">${rich(t.text)}</p><p class="english">${rich(t.english)}</p>
    ${t.aliases.length?`<div class="loc-refs">引用 ${t.aliases.map(k=>link({key:k,name:k})).join(' ')}</div>`:''}
    <details class="raw-loc"><summary>查看原始文本</summary><pre>${esc(t.zh)}</pre><pre>${esc(t.en)}</pre></details>
    <small class="path">${esc(t.path)} · ${t.line}</small></div>`;
}
function locBody(item){
  const x=item.result;
  return `<div class="content"><h2>${esc(item.key)}</h2>
    ${x.entry?link(x.entry,'',false,'阅读脚本定义'):''}
    ${textSection(x.value,'名称或正文')||'<p>未找到对应文本。</p>'}${textSection(x.desc,'描述')}</div>`;
}
function callBody(item){
  const x=item.result;
  return `<div class="content"><h2>${link(x.target)}</h2>
    <p>${Object.keys(x.params).length?'仅对已知参数做文本替换。':'这次调用不带参数。'}点击标题可查看定义。</p>
    ${Object.entries(x.params).map(([k,v])=>`<div class="param"><code>${esc(k)}</code> → <code>${esc(v)}</code></div>`).join('')}
    ${codeTable(x.expanded.split('\n'),x.target.line)}</div>`;
}
function tokenView(t,x,field='') {
  if(!t)return '';
  if(field==='has_dlc_feature'&&Object.hasOwn(meta.dlcFeatures,t))
    return `<code>${esc(t)}</code><span class="value">${esc(meta.dlcFeatures[t])}</span>`;
  if(Object.hasOwn(stances,t))return `<code>${esc(t)}</code><span class="value">${esc(stances[t])}</span>`;
  const key=t.split(':').at(-1), y=x.links[key];
  if(y?.id&&y.id!==x.id) {
    return `<button class="tree-ref" data-entry="${y.id}"><code>${esc(t)}</code>${y.name!==key?named(y):''}</button>`;
  }
  const variable=x.variables[key];
  return `<code>${esc(t)}</code>${typeof variable==='string'?`<span class="value">${esc(variable)}</span>`:''}`;
}
function tree(nodes,x,depth=0){
  return nodes.map(([key,op,value,line,last,kids])=>{
    const target=x.links[key];
    const call=target&&['scripted_effects','scripted_triggers'].includes(target.cat)&&x.id!==target.id;
    const heading=`<div class="node"><button class="number" data-fid="${x.fid}" data-line="${line}" data-until="${last}" title="查看第 ${line} 行">${line}</button>
      ${tokenView(key,x)}${op?`<code class="operator">${esc(op)}</code>`:''}${tokenView(value,x,key)}
      ${kids?`<small>{ ${kids.length||''} }</small>`:''}
      ${call?`<button class="link call" data-call="${line}" data-key="${esc(key)}">展开调用</button>`:''}</div>`;
    if(!kids?.length)return heading;
    const open=depth===0&&kids.length<=10&&nodes.length<=12;
    return `<details class="branch" ${open?'open':''}><summary>${icon('right',14)}${heading}</summary><div>${tree(kids,x,depth+1)}</div></details>`;
  }).join('');
}
function overview(x){
  return `<div class="overview">${x.desc?`<p class="reading desc">${rich(x.desc.text)}</p>`:''}
    ${x.cat==='interest_groups'?partyGuide.groupLink(x.key):''}
    ${needsGuide.jump(x)}
    ${x.related.length?`<details class="related"><summary>同名定义和相关历史 · ${x.related.length}</summary>${x.related.map(e=>link(e,'',false,catName(e.cat)+' · '+e.key+' · '+e.line)).join('')}</details>`:''}
    ${x.partial?'<p>超长条目只展示部分结构，完整内容请查看原文。</p>':''}
    <div class="subhead"><h4>脚本结构</h4><button class="bare" data-action="branches">${icon('updown',15)}展开 / 收起</button></div>
    <div class="tree">${tree(x.tree,x)||`<code>${esc(x.scalar||'{ }')}</code>`}</div></div>`;
}
function entryBody(item) {
  const x=item.result, guided=x.cat==='ideologies'&&ideaGuide.has(x.id);
  const party=x.cat==='parties'&&partyGuide.has(x.id);
  const movement=x.cat==='political_movements'&&movementGuide.has(x.id);
  const tab=item.tab||(guided?'idea':party?'party':movement?'movement':'overview');
  const tabs={...(guided?{idea:'立场解读'}:{}),...(party?{party:'激活与入党'}:{}),
    ...(movement?{movement:'运动预览'}:{}),overview:'结构',code:'原文',refs:'被引用',text:'本地化'};
  const head=`<div class="entry-top">
    <div class="entry-title">${pic(x.icon,'lg-icon')}<div><div class="name-heading"><h2>${named(x)}</h2>
      ${x.text&&!x.legacyParty?`<button class="bare" data-action="rename">${icon('edit',15)}修正名称</button>`:''}</div>
      <div class="inline"><code>${esc(x.key)}</code>${copyBtn(x.key)}</div></div></div>
    ${sourceLink(x,x.path+' · '+x.line+'–'+x.last)}
    ${dlcDetails(x)}
    <div class="tabs">${Object.entries(tabs).map(([k,label])=>`<button class="${tab===k?'selected':''}" data-tab="${k}">${label}</button>`).join('')}</div></div>`;
  let body;
  if(tab==='idea')body=ideaGuide.detail(x);
  if(tab==='party')body=partyGuide.detail(item);
  if(tab==='movement')body=movementGuide.detail(x);
  if(tab==='overview')body=overview(x);
  if(tab==='text')body=`<div class="content">${textSection(x.text,'名称或正文')}${textSection(x.desc,'描述')}${!x.text&&!x.desc?'<p>未找到对应的本地化文本。</p>':''}</div>`;
  if(tab==='code')body=loading();
  if(tab==='refs')body=loading('正在查找脚本引用…');
  return head+'<div id="tab-content">'+body+'</div>';
}
async function drawPanel(){
  const item=current(), seq=++panelID;
  if(!item)return;
  try{
    if(!item.result){
      panel.innerHTML=loading();
      const params=Object.fromEntries(Object.entries(item).filter(([k])=>k!=='type'));
      item.result=await api(item.type,params);
      if(item.type==='entry'&&item.result.cat==='ideologies')await ideaGuide.load();
      if(item.type==='entry'&&item.result.cat==='parties')await partyGuide.prepare(item);
      if(item.type==='entry'&&item.result.cat==='political_movements'){
        await movementGuide.load();
        item.result=movementGuide.summary(item.result);
      }
    }
    if(seq!==panelID||!panel.open)return;
    const x=item.result;
    if(item.type==='entry')item.mark=x;
    if(item.type==='loc')item.mark={cat:'loc',key:item.key,name:x.value?.text||item.key};
    panelFrame(item,({entry:entryBody,source:sourceBody,call:callBody,loc:locBody})[item.type](item));
    if(item.type==='source'){
      const box=$('.codebox',panel), line=$('.line.active',panel);
      if(line)box.scrollTop=Math.max(0,line.offsetTop-box.clientHeight*.32);
    }
    if(item.tab==='refs'){
      const page=item.page||0;
      const hits=await api('refs',{id:x.id,page});
      if(seq!==panelID)return;
      $('#tab-content').innerHTML=`<div class="ref-list">${hits.items.map(h=>textHit(h,x.key)).join('')||'<p class="empty">未在其他脚本中找到引用。</p>'}</div>
        <div class="pager"><button class="bare" data-ref-page="${page-1}" ${page?'':'disabled'}>上一页</button>第 ${page+1} 页<button class="bare" data-ref-page="${page+1}" ${hits.more?'':'disabled'}>下一页</button></div>`;
    }else if(item.tab==='code'){
      const res=await api('source',{fid:x.fid,line:item.codeStart||x.line});
      if(seq!==panelID)return;
      const start=item.codeStart||x.line, end=Math.min(start+179,x.last);
      const lines=res.lines.slice(start-res.start,end+1-res.start);
      $('#tab-content').innerHTML=`<div class="source-nav">
        <button class="bare" data-start="${Math.max(x.line,start-180)}" ${start>x.line?'':'disabled'}>上一段</button>
        <code>${start}–${end}</code><button class="bare" data-start="${end+1}" ${end<x.last?'':'disabled'}>下一段</button></div>`+codeTable(lines,start,res.links);
    }
    if(item.scroll&&seq===panelID)$('.panel-body').scrollTop=item.scroll;
  }catch(e){if(seq===panelID)panelFrame(item,errorView(e))}
}
function jumpTo(line){
  const item=current();
  item.line=Math.max(1,Math.min(item.result.total,Math.round(+line)||1));item.until=item.line;
  delete item.result;drawPanel();
}
function toggleStar(){
  const x=current().mark;
  if(favorite(x)){
    favorites=favorites.filter(f=>f.key!==x.key||f.cat!==x.cat);
    toast('已取消收藏');
  }else{
    favorites.unshift({cat:x.cat,key:x.key});
    toast('已加入收藏夹');
  }
  storage.set('marks',favorites);
  $('[data-action="star"]',panel).outerHTML=starButton(x);
}
async function click(e){
  const el=e.target.closest('button,[data-group]');
  if(!el){
    const jump=e.target.closest('.party-jump,.needs-jump');
    if(jump&&jump.hash===location.hash)panel.close();
    if(e.target===panel||e.target===popup){
      const b=e.target.getBoundingClientRect();
      if(e.clientX<b.left||e.clientX>b.right||e.clientX>b.bottom||e.clientY<b.top)e.target.close();
    }
    if(e.target.closest('nav a,.brand'))document.body.classList.remove('nav-open');
    return;
  }
  const d=el.dataset;
  if(!meta&&d.action!=='reload')return;
  if(d.entry||d.loc||d.fid||d.call)e.preventDefault();
  if(d.entry)return openItem({type:'entry',id:+d.entry});
  if(d.loc)return openItem({type:'loc',key:d.loc});
  if(d.fid)return openItem({type:'source',fid:+d.fid,line:+d.line,until:+d.until||+d.line});
  if(d.call)return openItem({type:'call',id:current().id,line:+d.call,key:d.key});
  if(d.missing){
    pop('游戏中已无此定义',`<p>${esc(d.missing)}</p><button class="btn" data-unmark="${esc(d.missing)}" data-kind="${esc(d.kind)}">取消收藏</button>`);
    return;
  }
  if(d.unmark){
    favorites=favorites.filter(f=>f.cat!==d.kind||f.key!==d.unmark);
    storage.set('marks',favorites);
    return render();
  }
  if(d.tab||d.refPage||d.start){
    const item=current();item.scroll=0;
    if(d.tab)item.tab=d.tab;
    if(d.refPage)item.page=+d.refPage;
    if(d.start)item.codeStart=+d.start;
    return drawPanel();
  }
  if(d.jump)return jumpTo(d.jump);
  if(d.copy){
    try {await navigator.clipboard.writeText(d.copy);toast('已复制')}catch{toast('浏览器未允许复制，请手动选择文本')}
    return;
  }
  if(d.mode)return navigate(d.mode,{q:route.q,cat:d.mode==='loc'?'':route.cat});
  if(d.sample)return navigate('text',{q:d.sample});
  if(d.page)return navigate(route.mode,{q:route.q,cat:route.cat,page:d.page,...(route.flat?{flat:1}:{})});
  if(d.country){popup.close();return navigate('compare',{tag:d.country})}
  if(d.group||el.classList.contains('expand')){
    const key=d.group||el.closest('[data-group]').dataset.group;
    expanded.has(key)?expanded.delete(key):expanded.add(key);
    const article=el.closest('article');
    article.outerHTML=groupRow(data.groups.find(g=>g.key===key));
    const open=data.groups.filter(g=>!onlyDiff||g.changes.length).every(g=>expanded.has(g.key));
    $('[data-action="expand"]').innerHTML=icon('updown',16)+(open?'收起全部':'展开全部');
    return;
  }
  switch(d.action){
    case 'pa-clear':partyGuide.updateTrial();break;
    case 'rename':editName();break;
    case 'stars':navigate('stars');break;
    case 'help':help();break;
    case 'setup':setup();break;
    case 'country':countryPicker();break;
    case 'apply':dlc=$('#dlc').checked;vars=$('#vars').value.trim();render();break;
    case 'nav':document.body.classList.toggle('nav-open');break;
    case 'hidepop':popup.close();break;
    case 'dismiss':panel.close();break;
    case 'previous':stack.pop();drawPanel();break;
    case 'jump':jumpTo($('#line-number').value);break;
    case 'star':toggleStar();break;
    case 'all':case 'diff':onlyDiff=d.action==='diff';comparison();break;
    case 'expand':{
      const keys=data.groups.filter(g=>!onlyDiff||g.changes.length).map(g=>g.key);
      expanded=keys.every(k=>expanded.has(k))?new Set():new Set(keys);comparison();break;
    }
    case 'branches':{
      const nodes=$$('.tree details'),open=nodes.some(n=>!n.open);
      nodes.forEach(n=>n.open=open);break;
    }
    case 'reload':start(true);break;
  }
}
document.addEventListener('click',e=>click(e).catch(err=>toast(err.message)));
document.addEventListener('keydown',e=>{if(e.target.id==='line-number'&&e.key==='Enter')jumpTo(e.target.value)});
panel.addEventListener('close',()=>{if(route?.mode==='stars'&&!panel.open)render()});
window.addEventListener('hashchange',render);
async function start(rescan=false){
  panel.close();popup.close();
  const seq=++requestID;
  meta=null;
  view.innerHTML=loading('正在从游戏目录读取原文件…');
  try{
    const result=await api('meta',{rescan:rescan?1:0});
    if(seq!==requestID)return;
    meta=result;
    meta.nameEdits??={};
    ideaGuide.reset();
    partyGuide.reset();
    needsGuide.reset();
    movementGuide.reset();
    Object.assign(approval,meta.approval);Object.assign(stances,meta.stances);
    await render();
    if(meta.namesError||meta.variantsError)toast([meta.namesError,meta.variantsError].filter(Boolean).join(' '));
    else if(rescan)toast('已重新读取游戏文件');
  }catch(e){view.innerHTML=errorView(e)}
}
const scriptNodes=tree=>tree.map(([k,op,v,line,last,sub])=>({k,op,v,line,last,sub:scriptNodes(sub||[])}));
async function politicsLimits(){
  const limits={};
  for(const row of await listEntries('defines','NPolitics')){
    if(row.key!=='NPolitics')continue;
    const entry=await api('entry',{id:row.id});
    for(const n of scriptNodes(entry.tree))if(n.v)limits[n.k]={...n,fid:row.fid,path:entry.path};
  }
  return limits;
}

// A party's possible members, their affinity and its local names are separate scripts.
// Use the same ordered, line-numbered trees as the source panel, including repeated keys.
const partyGuide=(()=>{
  let data,pending;
  const reset=()=>{data=pending=null};
  const url=(ig='',q='')=>'#browse?'+new URLSearchParams({cat:'parties',...(ig?{ig}:{}),...(q?{q}:{})});
  const groupLink=(ig,label='查看入党条件')=>meta.cats.parties?
    `<a class="link party-jump" href="${esc(url(ig))}">${icon('ballot',16)}${label}</a>`:'';
  const tail=s=>s.split(':').pop();
  const nodes=scriptNodes;
  const find=(arr,key)=>arr.find(n=>n.k===key);
  const sub=(arr,key)=>find(arr,key)?.sub||[];
  const value=(arr,key)=>find(arr,key)?.v||'';
  const keys=arr=>arr.filter(n=>!n.k).map(n=>tail(n.v));
  const logic=['AND','OR','NAND','NOR','NOT'];
  const group=(k,sub)=>({k,sub,v:''});
  const isAlways=arr=>!arr.length||(arr.length===1&&arr[0].k==='always'&&arr[0].v==='yes');
  // Keep outer limits on nested modifiers. Sibling else branches share an exclusion
  // group so a trial calculation cannot apply two alternatives from the same chain.
  function weights(tree){
    const rules=[];
    let chain=0;
    function visit(arr,conditions=[],branches=[],desc='',source=null){
      let previous=[],family;
      for(const n of arr){
        if(['limit','desc'].includes(n.k))continue;
        if(['if','else_if','else'].includes(n.k)){
          if(n.k==='if'){previous=[];family=++chain}
          const limit=sub(n.sub,'limit');
          const guards=previous.map(test=>({...group('NOT',test),prior:n.k==='else_if'}));
          visit(n.sub,[...conditions,...guards,...limit],[...branches,[family,previous.length]],desc,n);
          previous.push(limit);
          continue;
        }
        const reason=value(n.sub,'desc')||value(arr,'desc')||desc;
        const amount=n.v||value(n.sub,'value');
        if(n.k==='add'&&!amount&&find(n.sub,'if')){
          visit(n.sub,conditions,branches,reason,source);
          continue;
        }
        const known=['add','multiply','value'].includes(n.k)&&amount!==''&&Number.isFinite(+amount);
        rules.push({op:n.k,num:known?+amount:null,desc:reason,conditions,branches,
          line:source?.line||n.line,last:source?.last||n.last});
      }
    }
    visit(tree);
    return rules;
  }
  function parseParty(entry){
    const tree=nodes(entry.tree),name=find(tree,'name'),choices=sub(name?.sub||[],'first_valid');
    const names=choices.map(n=>({key:value(n.sub,'desc')||n.v,test:sub(n.sub,'trigger'),line:n.line,last:n.last})).filter(n=>n.key);
    const loc=names.find(n=>isAlways(n.test))?.key||value(name?.sub||[],'desc')||name?.v||entry.loc;
    const available=find(tree,'available_for_interest_group'),gates=available?.sub||[];
    const first=gates[0],exception=first&&sub(first.sub,'limit');
    // The dominant-party fast path bypasses only the normal availability block.
    const bypass=gates.length===2&&first.k==='trigger_if'&&gates[1].k==='trigger_else'&&
      exception.length===1&&exception[0].k==='ig_is_member_of_dominant_party'&&
      isAlways(first.sub.filter(n=>n.k!=='limit'));
    const normal=bypass?gates[1].sub:gates;
    const country=normal.filter(n=>n.k==='owner').flatMap(n=>n.sub);
    const personal=normal.filter(n=>n.k!=='owner');
    const weight=find(tree,'join_weight'), tech=find(tree,'unlocking_technologies');
    return {id:entry.id,key:entry.key,loc,name:entry.name,path:entry.path,fid:entry.fid,names,country,personal,
      exception:bypass?exception:[],valid:find(tree,'valid_for_country'),tech,techs:keys(tech?.sub||[]),
      weight,rules:weights(weight?.sub||[]),partial:entry.partial,
      icon:entry.icon||value(sub(tree,'icon'),'default').replace(/^\/+/,''),english:entry.text?.english||''};
  }
  // Older running readers already expose every required field via entry and resolve.
  async function collect(){
    const refs=new Map(),words=new Map(),groups=[],parties=[];
    for(const g of await listEntries('interest_groups')){
      const entry=await api('entry',{id:g.id});
      for(const [key,ref] of Object.entries(entry.links))if(ref.cat==='ideologies')refs.set(key,ref);
      groups.push({...g,base:keys(sub(nodes(entry.tree),'ideologies'))});
      refs.set(g.key,g);
    }
    for(const row of await listEntries('parties')){
      const entry=await api('entry',{id:row.id});
      for(const [key,ref] of Object.entries(entry.links))refs.set(key,ref);
      const p=parseParty(entry);
      parties.push(p);
      for(const key of [p.loc,...p.names.map(n=>n.key),...p.rules.map(r=>r.desc)])if(key)words.set(key,null);
    }
    const labels=[...words.keys()].map(k=>['loc',k]);
    for(let i=0;i<labels.length;i+=50){
      const items=await api('resolve',{items:JSON.stringify(labels.slice(i,i+50))});
      for(const x of items)words.set(x.key,x);
    }
    for(const p of parties){
      p.name=words.get(p.loc)?.name||p.name;
      refs.set(p.key,p);
    }
    const limits=await politicsLimits();
    // Link a family like has_paternalist_ideology to its listed starting ideologies.
    const families=new Map();
    for(const [key,ref] of refs){
      if(ref.cat!=='scripted_triggers'||!/^has_(paternalist|hierarchic|patriarchal)_ideology$/.test(key))continue;
      const t=nodes((await api('entry',{id:ref.id})).tree);
      families.set(key,sub(t,'OR').filter(n=>n.k==='has_ideology').map(n=>tail(n.v)));
    }
    return {parties,groups,refs,words,limits,families,byId:new Map(parties.map(p=>[p.id,p]))};
  }
  async function load(){
    if(data)return data;
    const task=pending??=collect();
    try{
      const result=await task;
      if(task===pending)data=result;
      return result;
    }finally{if(task===pending)pending=null}
  }
  function selected(){
    const ig=new URLSearchParams(location.hash.split('?')[1]).get('ig');
    return route.cat==='parties'&&data.groups.find(g=>g.key===ig)||null;
  }
  async function prepare(item){
    const loaded=await load(),p=loaded.byId.get(item.result.id);
    if(!p||data!==loaded)return;
    item.ig=selected()?.key||'';
    Object.assign(item.result,{name:p.name,icon:p.icon});
    // Only the current index can validate and save a custom translation.
    if(item.result.loc!==p.loc){
      item.result.loc=p.loc;
      item.result.text=(await api('loc',{key:p.loc})).value;
      item.result.legacyParty=true;
    }
  }
  // Only the applicant's own type can rule it out. An owner, leader, named IG or
  // any_interest_group scope always refers to another test, even inside a NOT.
  function possible(arr,ig,op='AND'){
    const values=arr.map(n=>{
      if(n.k==='is_interest_group_type'&&ig)return tail(n.v)===ig.key;
      if(n.k==='always')return n.v==='yes';
      if(logic.includes(n.k))return possible(n.sub,ig,n.k);
      return null;
    });
    const any=op==='OR'||op==='NOR';
    if(!values.includes(any)&&values.includes(null))return null;
    const result=values.includes(any)?any:!any;
    return ['NOR','NAND','NOT'].includes(op)?!result:result;
  }
  function specific(arr,ig,typeOnly=false){
    if(!ig)return false;
    return arr.some(n=>{
      if(n.k==='is_interest_group_type')return tail(n.v)===ig.key;
      if(!typeOnly&&n.k==='has_ideology')return ig.base.includes(tail(n.v));
      if(!typeOnly&&data.families.has(n.k)&&n.v==='yes')return data.families.get(n.k).some(k=>ig.base.includes(k));
      return ['AND','OR'].includes(n.k)&&specific(n.sub,ig,typeOnly);
    });
  }

  const triggers={
    country_has_voting_franchise:'有投票权',party_has_members:'已有成员',country_has_monarchy_law:'实行君主制',
    had_reformist_socialism_victory:'改良派社会主义胜出',had_revolutionary_socialism_victory:'革命派社会主义胜出',
    character_has_carlist_ideology:'卡洛斯派',character_has_miguelist_ideology:'米格尔派',
    has_conservative_ideology:'保守派',has_liberal_ideology:'自由派',has_progressive_ideology:'进步派',
    has_reactionary_ideology:'反动派',has_socialist_ideology:'社会主义者',
    has_paternalist_ideology:'家长式立场',has_hierarchic_ideology:'等级制立场',has_patriarchal_ideology:'父权制立场',
    interest_group_has_liberal_ideology:'有自由派立场',interest_group_has_progressive_ideology:'有进步派立场',
    interest_group_has_conservative_ideology:'有保守派立场',interest_group_has_socialist_ideology:'有社会主义立场',
    country_is_taikunate:'大君政权',researched_mass_politics:'已研究大众政治',has_gov_regency:'处于摄政期',
    is_in_government:'在政府中',has_party:'已入党',is_subject:'是附属国',
  };
  const compareOp=op=>({'<=':'≤','>=':'≥','!=':'≠','?=':'='})[op]||esc(op);
  const label=(key,links=true,alt='')=>{
    const x=data.refs.get(key)||data.words.get(key);
    if(!x)return esc(alt||key);
    return links?link(x,'',false,alt):alt?esc(alt):named(x);
  };
  function describe(arr,links=true,scope='ig',join='且'){
    const ref=(key,alt)=>label(key,links,alt);
    const nested=(list,ctx=scope,sep='且')=>describe(list,links,ctx,sep);
    const wrap=(s,test)=>test?'（'+s+'）':s;
    const fixed={leader:'领袖',ruler:'统治者',party:'所属政党',any_interest_group:'至少一个集团',
      any_member:'至少一个党内集团',any_primary_culture:'至少一个主流文化',any_scope_state:'至少一个地区',
      culture:'文化','root.religion':'国教'};
    function format(n){
      const {k,op,v,sub:children}=n,key=tail(v);
      if(logic.includes(k)){
        const any=k==='OR'||k==='NOR',neg=['NOT','NOR','NAND'].includes(k);
        if(neg&&children.length===1){
          const only=children[0],test=only.k==='owner'&&only.sub.length===1?only.sub[0]:only;
          if(test.k==='has_technology_researched')return '尚未研究'+ref(tail(test.v));
          if(test.k==='is_member_of_party')return '尚未加入'+ref(tail(test.v));
          if(test.k==='exists')return '不存在'+ref(tail(test.v));
        }
        if(children.length&&(any||children.length===1)&&children.every(c=>
          c.k==='has_ideology'||(c.v==='yes'&&Object.hasOwn(triggers,c.k)&&c.k.endsWith('_ideology')))){
          const who=['leader','ruler'].includes(scope);
          const items=children.map(c=>{
            if(c.k!=='has_ideology')return ref(c.k,triggers[c.k]);
            const id=tail(c.v),original=id.replace(/_modern$/,'');
            const duplicate=id!==original&&children.some(x=>tail(x.v)===original)&&
              data.refs.get(id)?.name===data.refs.get(original)?.name;
            return ref(id)+(duplicate?'（现代）':'');
          });
          return (who?(neg?'不能是':'是'):(neg?'不持有':'持有'))+items.join(neg?'、':'或');
        }
        if(any&&children.length>1&&children.every(c=>c.k.startsWith('ig:')&&c.sub.length===1&&
          c.sub[0].k==='ig_counts_as_marginal'&&c.sub[0].v==='no')){
          return children.map(c=>ref(tail(c.k))).join('、')+(neg?'均为边缘集团':'中至少一个未边缘化');
        }
        if(k==='OR'&&children.length>2&&children[0].k.startsWith('py:')&&children.slice(1).every(c=>c.k.startsWith('ig:'))){
          const body=nested([children[0]])+' 或 '+nested([group('OR',children.slice(1))]);
          return wrap(body,arr.length>1);
        }
        if(children.length&&children.every(x=>x.k===children[0].k)&&
          ['is_interest_group_type','has_law_or_variant','country_has_primary_culture'].includes(children[0].k)&&
          (any||children.length===1)){
          const kind=children[0].k;
          const prefix=kind==='is_interest_group_type'?(neg?'排除':'属于'):
            kind==='country_has_primary_culture'?(neg?'主流文化不含':'主流文化含'):(neg?'未实行':'实行');
          return prefix+children.map(x=>ref(tail(x.v))).join(neg?'、':'或');
        }
        const body=nested(children,scope,any?'或':'且');
        return (neg?'不满足':'')+wrap(body,neg||children.length>1&&arr.length>1);
      }
      if(k==='trigger_if'||k==='trigger_else_if'){
        return '若'+nested(sub(children,'limit'))+'，则须'+nested(children.filter(x=>x.k!=='limit'));
      }
      if(k==='trigger_else')return '否则须'+nested(children);
      if(k==='owner')return wrap(nested(children,'country'),arr.length>1&&
        (children.length>1&&join==='或'||children.length===1&&children[0].k==='OR'));
      if(k.startsWith('c:'))return '国家为'+ref(tail(k));
      if(k.startsWith('ig:'))return ref(tail(k))+wrap(nested(children,'other'),children.length>1);
      if(k.startsWith('py:')||k.startsWith('owner.py:')){
        if(children.length===1&&children[0].k==='party_has_members')return nested(children,'party');
        return ref(tail(k))+'中'+nested(children,'party');
      }
      if(k==='leader'||k==='ruler'){
        const body=nested(children,k);
        return fixed[k]+wrap(body,children.length>1||children[0]?.k==='OR'&&!body.startsWith('是'));
      }
      if(k==='any_interest_group'&&children[0]?.k==='ig_counts_as_marginal'&&children[0].v==='no'){
        return '至少一个非边缘集团'+(children.length>1?'满足'+wrap(nested(children.slice(1),k),true):'');
      }
      if(k==='any_interest_group'&&children.length===1&&children[0].k==='leader')return '至少一个集团的'+nested(children,k);
      if(children.length&&Object.hasOwn(fixed,k))return fixed[k]+'满足'+wrap(nested(children,k),true);
      if(k==='ig_is_member_of_dominant_party'){
        const amendment='amendment_'+value(children,'PARTY')+'_party_dominance';
        return '已是该党成员，且现行或正在制定的法律含'+ref(amendment,'该党主导修正案');
      }
      if(k==='is_interest_group_type')return '是'+ref(key);
      if(k==='is_powerful')return v==='yes'?'举足轻重':'未达到举足轻重';
      if(k==='ig_counts_as_marginal')return ref(k,v==='no'?'未边缘化':'已边缘化');
      if(k==='is_revolutionary')return (scope==='country'?'国家':'集团')+(v==='yes'?'处于革命中':'未处于革命中');
      if(k==='is_member_of_party')return '是'+ref(key)+'成员';
      if(k==='is_party_type')return '为'+ref(key);
      if(k==='ig_clout')return '势力 '+compareOp(op)+' '+esc(percent(v));
      if(k==='scope:number')return '先加入的集团数 '+compareOp(op)+' '+esc(v);
      if(k==='scope:founding_party')return v==='no'?'本集团未发起组党':'本集团发起组党';
      if(k==='law_stance'||k==='law_enactment_stance'){
        const stance=find(children,'value');
        if(stance){
          const side=stance.v==='neutral'&&['<','>'].includes(stance.op)?(stance.op==='>'?'支持':'反对'):'态度 '+compareOp(stance.op)+' '+esc(stances[stance.v]||stance.v)+' ';
          return side+(k==='law_enactment_stance'?'立法推行':'')+ref(tail(value(children,'law')));
        }
      }
      if(k==='has_ideology')return (['leader','ruler'].includes(scope)?'是':'持有')+ref(key);
      if(k==='has_law_or_variant'||k==='has_law')return '实行'+ref(key)+(k==='has_law'?'（仅本法）':'');
      if(k==='has_technology_researched')return '已研究'+ref(key);
      if(k==='has_discrimination_trait')return '有特质'+ref(key);
      if(k==='country_has_primary_culture')return '主流文化含'+ref(key);
      if(k==='country_has_state_religion')return '国教为'+ref(key);
      if(k==='is_in_geographic_region')return '位于'+ref(key);
      if(k==='has_modifier')return '有修正'+ref(key);
      if(k==='has_journal_entry')return '有日志'+ref(key);
      if(k==='has_template')return '为'+ref(key);
      if(k==='culture')return '文化为'+ref(key);
      if(k==='state_region')return '地区为'+ref(key);
      if(k==='exists')return '存在'+ref(key);
      if(k==='year'||k==='game_date')return (k==='year'?'年份':'日期')+' '+compareOp(op)+' '+esc(v);
      if(k==='has_variable'||k==='has_global_variable')return (k==='has_variable'?'有变量 ':'有全局变量 ')+esc(v);
      if(k==='always')return v==='yes'?'无限制':'始终不满足';
      if(Object.hasOwn(triggers,k)){
        const person=['leader','ruler'].includes(scope)&&k.endsWith('_ideology');
        return (person?(v==='no'?'不属于':'属于'):v==='no'?'非':'')+ref(k,triggers[k]);
      }
      return `<code>${esc(k)} ${compareOp(op)} ${esc(v)}</code>`+(children.length?wrap(nested(children),true):'');
    }
    return arr.map(format).join(`<span class="pa-logic"> ${join} </span>`);
  }
  function ruleText(r,links=true){
    let tests=r.conditions.filter(n=>!n.prior);
    const otherwise=tests.length!==r.conditions.length;
    if(!links&&tests.length>1)tests=tests.filter(n=>n.k!=='is_interest_group_type');
    return (otherwise?'<span class="pa-else" title="同一组中更早的分支均未满足时">否则</span>':'')+describe(tests,links);
  }
  const percent=v=>Number.isFinite(+v)?Number((+v*100).toFixed(4))+'%':v;
  const source=(p,n,title='')=>n?sourceLink({path:p.path,fid:p.fid,line:n.line,last:n.last},title||'第 '+n.line+' 行'):'';
  const amount=r=>r.num===null?'?':(r.op==='multiply'?'× ':r.op==='add'&&r.num>=0?'+':'')+r.num;
  function badge(r){
    const delta=r.op==='multiply'?r.num-1:r.num;
    return `<b class="pa-score ${r.num===null||r.op==='value'?'':delta<0?'neg':delta>0?'pos':''}">${amount(r)}</b>`;
  }
  function thresholds(){
    const d=data.limits;
    function limit(key,name){
      const x=d[key];
      return x?`<span>${name} <b>${esc(x.v)}</b></span>`:'';
    }
    const join='MIN_AFFILIATION_TO_JOIN_PARTY',stay='MIN_AFFILIATION_TO_STAY_IN_PARTY';
    const marginalJoin='MARGINAL_IG_JOIN_PARTY_POPULATION_THRESHOLD',marginalStay='MARGINAL_IG_STAY_IN_PARTY_POPULATION_THRESHOLD';
    const loc=(what,title)=>link({key:'INTEREST_GROUP_WILL_'+what+'_PARTY_TOOLTIP',name:title});
    const years=d.ELECTION_INTERVAL_YEARS,months=d.CAMPAIGN_PERIOD_MONTHS;
    const sources=[[join,'加入'],[stay,'留党'],['ELECTION_INTERVAL_YEARS','选举周期'],['CAMPAIGN_PERIOD_MONTHS','竞选期'],
      ['POWERFUL_IG_THRESHOLD','举足轻重'],['MARGINAL_IG_THRESHOLD','边缘判定'],[marginalJoin,'边缘集团入党'],[marginalStay,'边缘集团留党']];
    return `<details class="pa-limits">
      <summary>${icon('calendar',17)}<strong>下次竞选开始时${months?'（通常在选举前 '+esc(months.v)+' 个月）':''}</strong>
        ${limit(join,'加入权重 ≥')}${limit(stay,'留党权重 ≥')}
        <span class="pa-more">判定依据 ${icon('down',15)}</span></summary>
      <div><p>${years?'常规选举每 '+esc(years.v)+' 年一次。':''}游戏的${loc('JOIN','入党提示')}和${loc('LEAVE','退党提示')}都指向下一次竞选开始日。达到权重门槛代表集团有意愿，实际选择还取决于其他党和当时局势。</p>
        <p>${label('country_has_voting_franchise',true,'投票权')}由投票权修正决定。${label('ig_counts_as_marginal',true,'边缘集团判定')}${d.MARGINAL_IG_THRESHOLD?'在有投票权时检查集团势力是否低于 '+esc(percent(d.MARGINAL_IG_THRESHOLD.v)):'因投票权而异'}。${d.POWERFUL_IG_THRESHOLD?'成为“举足轻重”集团的势力门槛为 '+esc(percent(d.POWERFUL_IG_THRESHOLD.v))+'。':''}${label('ig_is_member_of_dominant_party',true,'主导党成员')}可另行判定入党资格。</p>
        ${d[marginalJoin]&&d[marginalStay]?`<p>边缘集团至少获得 ${esc(percent(d[marginalJoin].v))} 的人口支持才可入党。势力处于边缘水平的成员若人口支持低于 ${esc(percent(d[marginalStay].v))}，会被迫退党。</p>`:''}
        <div class="pa-sources">${sources.map(([k,t])=>d[k]?source(d[k],d[k],t+' · '+d[k].line):'').join('')}</div>
      </div></details>`;
  }

  function overviewRow(p,ig,q){
    const matches=key=>[key,data.words.get(key)?.name,personalName(key)].some(x=>x?.toLowerCase().includes(q));
    const variants=p.names.filter(n=>q&&n.key!==p.loc&&matches(n.key));
    if(q&&!variants.length&&!matches(p.loc)&&![p.key,p.english,p.name,...p.techs.flatMap(k=>[k,data.refs.get(k)?.name])].some(s=>s?.toLowerCase().includes(q)))return;
    const blocked=possible(p.personal,ig)===false;
    const relevant=p.rules.filter(r=>possible(r.conditions,ig)!==false&&specific(r.conditions,ig));
    const boosts=r=>r.num!==null&&(r.op==='multiply'?r.num>1:r.op==='add'&&r.num>0);
    const direct=r=>specific(r.conditions,ig,true);
    const positive=relevant.filter(boosts);
    // Give the applicant's explicit bonuses priority over indirect ideology matches.
    // The full calculation below always follows file order.
    const priority=[...positive.filter(direct),...positive.filter(r=>!direct(r)),...relevant.filter(r=>!boosts(r))];
    const chosen=new Set(priority.slice(0,3));
    const preview=relevant.filter(r=>chosen.has(r));
    let rank=p.techs.length?4:3;
    if(blocked)rank=6;
    else if(p.country.some(n=>n.k==='is_revolutionary'))rank=5;
    else if(positive.some(r=>direct(r)&&r.op==='multiply'))rank=0;
    else if(positive.length)rank=1;
    else if(preview.length)rank=2;
    const requirements=p.personal.map(n=>{
      const exclude=n.k==='leader'&&n.sub.length===1&&n.sub[0].k==='NOR';
      return exclude?'排除 '+n.sub[0].sub.length+' 类领袖':describe([n],false);
    });
    const valid=p.valid&&!isAlways(p.valid.sub)?'开局需'+describe(p.valid.sub,false,'country')+'。':'';
    const country=valid+(describe(p.country,false,'country')||'无额外国家条件');
    const eligibility=requirements.map(t=>`<span>${t}</span>`).join('');
    const effect=blocked?'<span class="pa-block">常规途径不可加入</span>':preview.length?
      preview.map(r=>`<span class="pa-preview">${badge(r)}<span>${ruleText(r,false)}</span></span>`).join('')+
      (relevant.length>preview.length?`<small>另有 ${relevant.length-preview.length} 条相关修正</small>`:''):
      '<span class="pa-general">查看其他条件与权重</span>';
    return {rank,count:positive.filter(direct).length,html:`<button class="pa-row ${blocked?'pa-excluded':''}" data-party="${esc(p.key)}" data-entry="${p.id}">
      <span class="pa-name">${pic(p.icon,'pa-emblem')}<span><strong>${named(p)}</strong>
        <small>${p.techs.length?icon('flask',13)+' '+p.techs.map(k=>label(k,false)).join('、'):'无前置科技'}</small>
        ${variants.length?`<small>${label(variants[0].key,false)}</small>`:''}</span></span>
      <span class="pa-req">${country}${ig&&eligibility?`<span class="pa-cut">${eligibility}</span>`:''}</span>
      <span class="pa-effect">${ig?effect:eligibility||'<span class="pa-general">无额外集团限制</span>'}</span>
      ${icon('right',16)}</button>`};
  }
  async function show(seq){
    if(!data)view.innerHTML=loading('正在整理政党与入党条件…');
    await load();
    if(seq!==requestID)return;
    const ig=selected(),q=route.q.toLowerCase();
    const rows=data.parties.map(p=>overviewRow(p,ig,q)).filter(Boolean).sort((a,b)=>a.rank-b.rank||b.count-a.count);
    query.placeholder='搜索政党、各国党名、前置科技或脚本键';
    view.innerHTML=`<section class="hero compact"><div class="headline"><h1>政党</h1><code>parties</code></div>
      <p>${data.parties.length} 个政党 · ${data.groups.length} 个利益集团　点击党名查看完整条件、权重试算和各国党名。</p></section>
      <div class="pa-toolbar"><h4>按利益集团查看</h4><a class="bare" href="${url('',route.q)}&amp;flat=1">${icon('code',15)}脚本列表</a></div>
      <div class="pa-filters"><a href="${esc(url('',route.q))}" ${!ig?'aria-current="true"':''}>全部政党</a>
      ${data.groups.map(g=>`<a href="${esc(url(g.key,route.q))}" ${ig===g?'aria-current="true"':''}>${pic(g.icon,'mini')}${named(g)}</a>`).join('')}</div>
      ${thresholds()}
      ${ig?`<div class="pa-context">${link(ig,'',true)}<span>通用基础立场</span>${ig.base.map(k=>label(k)).join(' · ')}</div>
        <p class="pa-hint">优先展示直接提到该集团的加成，其次列出与基础立场相关的修正。各条仍需满足所列条件，排列顺序不代表入党概率。</p>`:''}
      <section class="sheet pa-list ${ig?'pa-selected':''}">
        <div class="pa-row pa-header"><span>政党与解锁科技</span><span>${ig?'激活与入党限制':'常规激活条件'}</span>
          <span>${ig?'相关权重与条件':'集团与领袖限制'}</span></div>
        ${rows.map(r=>r.html).join('')||`<div class="empty">没有符合条件的政党。<a class="link" href="${esc(url(ig?.key))}">清除搜索</a></div>`}</section>
      <p class="footnote">${icon('help',15)}常规限制不含主导党成员的特殊分支。政党是否实际成立还取决于是否有集团加入。阅读器不读取存档。</p>`;
  }
  function eligibility(p,ig){
    const line=(title,body,n)=>`<div class="pa-gate"><b>${title}</b><div>${body}</div>${source(p,n)}</div>`;
    const span=arr=>arr.length?{line:arr[0].line,last:arr.at(-1).last}:null;
    const blocked=possible(p.personal,ig)===false;
    return `<div class="pa-gates">
      ${line('解锁科技',p.techs.map(k=>label(k)).join('、')||'无前置科技',p.tech)}
      ${line('开局国家',p.valid?describe(p.valid.sub,true,'country'):'未单列条件',p.valid)}
      ${line('国家条件',describe(p.country,true,'country')||'无额外条件',span(p.country))}
      ${line('申请集团',(blocked?`<strong class="pa-block">${named(ig)}不符合常规入党条件</strong>`:'')+
        (describe(p.personal)||'无额外集团限制'),span(p.personal))}
      ${p.exception.length?line('特殊分支',describe(p.exception)+'，可跳过上述国家条件及申请集团检查。',p.exception[0]):''}
    </div>`;
  }
  function aliases(p){
    if(!p.names.length)return '';
    return `<details class="pa-names"><summary>${icon('globe',16)}各国党名与改名条件 <span>${p.names.length}</span>${icon('down',16)}</summary>
      <p>按脚本从上到下取第一个满足条件的党名。改名条件只决定名称。</p>
      ${p.names.map(n=>`<div class="pa-gate">${link(data.words.get(n.key))}<div>${isAlways(n.test)?'通用名':describe(n.test,true,'country')}</div>${source(p,n)}</div>`).join('')}
    </details>`;
  }
  function trial(p,item){
    let score=null;
    for(const [i,rule] of p.rules.entries()){
      if(!item.checked.has(i)&&!item.fixed.has(i))continue;
      if(rule.num===null)return '存在动态值，请查看原文';
      if(rule.op==='value')score=rule.num;
      else if(score===null)return '未找到基础值';
      else if(rule.op==='multiply')score*=rule.num;
      else score+=rule.num;
    }
    if(score===null)return '未找到基础值';
    const join=data.limits.MIN_AFFILIATION_TO_JOIN_PARTY,stay=data.limits.MIN_AFFILIATION_TO_STAY_IN_PARTY;
    const hint=join&&stay?score>=+join.v?'达到加入门槛':score>=+stay.v?'仅达到留党门槛':'低于留党门槛':'';
    return `试算权重 <b>${num(score)}</b> ${hint}`;
  }
  function ruleTable(item,p,ig){
    const visible=p.rules.map((r,i)=>({...r,i,match:possible(r.conditions,ig)})).filter(r=>r.match!==false);
    if(!visible.length)return '<p>没有可显示的权重，请查看原文。</p>';
    if(possible(p.personal,ig)===false)return '<p>当前集团不符合常规入党条件。切换到“全部集团”可查看该党的权重脚本。</p>';
    item.checked??=new Set();
    item.fixed=new Set(visible.filter(r=>r.match===true).map(r=>r.i));
    const relatedCount=visible.filter(r=>specific(r.conditions,ig)).length;
    return `<p>基础值和仅凭集团身份就能确定的修正已计入。勾选其余符合条件的项，按脚本顺序试算。资格与实际入党结果需另行判断。</p>
      <p>“否则”分支与前项互斥。法律条件默认包含变体，先加入的集团数按本次入党顺序计算。</p>
      <div class="pa-trial"><output aria-live="polite">${trial(p,item)}</output>
        ${relatedCount?`<label><input type="checkbox" id="pa-specific" ${item.onlyRelated?'checked':''}>只看集团相关（${relatedCount}）与已选项</label>`:''}
        <button class="bare" data-action="pa-clear">${icon('refresh',14)}清空试算</button></div>
      <div class="pa-rules">${visible.map(r=>{
        const fixed=r.match===true,related=specific(r.conditions,ig);
        const reason=data.words.get(r.desc)?.name||r.desc||r.op;
        return `<div class="pa-rule ${related?'pa-related':''}">
          <label title="${esc(r.desc||r.op)}"><input type="checkbox" data-pa-rule="${r.i}" aria-label="${esc(reason+' '+amount(r))}" ${fixed||item.checked.has(r.i)?'checked':''} ${fixed||r.num===null?'disabled':''}>${badge(r)}</label>
          <div><div class="pa-reason">${esc(r.op==='value'?'基础权重':reason)}${related?`<small>${specific(r.conditions,ig,true)?'集团相关':'基础立场相关'}</small>`:''}</div>
            ${ruleText(r)}</div>${source(p,r)}</div>`;
      }).join('')}</div>`;
  }
  function detail(item){
    const p=data.byId.get(item.result.id),ig=data.groups.find(g=>g.key===item.ig);
    return `<section class="pa-detail">
      <div class="subhead"><h4>激活与入党条件</h4><select id="pa-ig" aria-label="申请入党的集团"><option value="">全部集团</option>
        ${data.groups.map(g=>`<option value="${esc(g.key)}" ${ig===g?'selected':''}>${esc(nameText(g.key,g.name))}</option>`).join('')}</select></div>
      ${p.partial?'<p class="neg">脚本结构不完整，请对照原文。</p>':''}
      ${eligibility(p,ig)}${aliases(p)}
      <div class="subhead"><h4>加入权重</h4>${source(p,p.weight,'权重脚本')}</div>
      ${thresholds()}${ruleTable(item,p,ig)}
    </section>`;
  }
  function updateTrial(input){
    const item=current(),p=data.byId.get(item.result.id);
    if(!input)item.checked.clear();
    else{
      const i=+input.dataset.paRule;
      if(!input.checked)item.checked.delete(i);
      else{
        const choices=new Map(p.rules[i].branches);
        for(const old of item.checked){
          if(p.rules[old].branches.some(([k,v])=>choices.has(k)&&choices.get(k)!==v))item.checked.delete(old);
        }
        item.checked.add(i);
      }
    }
    for(const box of $$('[data-pa-rule]:not(:disabled)',panel))box.checked=item.checked.has(+box.dataset.paRule);
    $('.pa-trial output',panel).innerHTML=trial(p,item);
  }
  panel.addEventListener('change',e=>{
    if(e.target.id==='pa-ig'){
      const item=current();
      item.ig=e.target.value;item.checked=new Set();item.onlyRelated=false;
      $('#tab-content',panel).innerHTML=detail(item);
    }else if(e.target.id==='pa-specific')current().onlyRelated=e.target.checked;
    else if(e.target.hasAttribute('data-pa-rule'))updateTrial(e.target);
  });
  function summary(x){
    const p=data?.byId.get(x.id);
    return p?{...x,name:p.name,icon:p.icon,loc:p.loc}:x;
  }
  return {show,prepare,reset,detail,groupLink,updateTrial,summary,has:id=>data?.byId.has(id)};
})();

// Readers started before /api/needs was added still serve the live JS and CSS.
// Read their indexed trees once, keeping repeated entries and the original line numbers.
async function readNeedsFromEntries(){
  const levels=[],needs=[],goods=Object.create(null);
  const labels=new Map((await listEntries('','STANDARD_OF_LIVING_LEVEL_','loc')).map(t=>[t.key,t.name]));
  for(const row of await listEntries('buy_packages')){
    const level=/^wealth_(\d+)$/.exec(row.key)?.[1];
    if(!level)continue;
    const {tree,path}=await api('entry',{id:row.id});
    const items=tree.find(([k])=>k==='goods')?.[5]||[];
    const amounts=Object.fromEntries(items.filter(([k,,v])=>k&&v&&Number.isFinite(+v)).map(([k,,v])=>[k,+v]));
    const text=labels.get('STANDARD_OF_LIVING_LEVEL_'+level)||'';
    levels.push({...row,level:+level,path,amounts,label:text.replace(/@[\w.]+!/g,'').trim(),
      icon:meta.icons[text.match(/@([\w.]+)!/)?.[1]]});
  }
  levels.sort((a,b)=>a.level-b.level);
  for(const row of await listEntries('pop_needs')){
    const {tree,text}=await api('entry',{id:row.id});
    const entries=[];
    for(const [key,,,,,fields] of tree){
      if(key!=='entry'||!fields)continue;
      const f=Object.fromEntries(fields.map(([k,,v])=>[k,v]));
      const number=v=>v&&Number.isFinite(+v)?+v:null;
      if(f.goods)entries.push({goods:f.goods,weight:number(f.weight),min:number(f.min_supply_share),max:number(f.max_supply_share)});
    }
    needs.push({...row,entries,english:text?.english,default:tree.find(([k])=>k==='default')?.[2]});
  }
  for(const row of await listEntries('goods'))goods[row.key]=row;
  return {levels,needs,goods};
}

const needsGuide=(()=>{
  let pending,weights=false;
  function reset(){pending=null}
  const url=(level,q=route.q)=>'#browse?'+new URLSearchParams({cat:'pop_needs',...(level?{level}:{}),...(q?{q}:{})});
  function jump(x){
    if(!meta.cats.pop_needs)return '';
    const level=x.cat==='buy_packages'&&/^wealth_(\d+)$/.exec(x.key)?.[1];
    if(!level&&!['goods','pop_needs'].includes(x.cat))return '';
    const target=level?url(level,''):url(null,x.key);
    const label=level?'查看本级人群需求':x.cat==='goods'?'查看可满足的需求':'查看适用等级与商品';
    return `<a class="link needs-jump" href="${esc(target)}">${icon('basket',16)}${label}</a>`;
  }
  // Consecutive levels can share a name but differ in which needs are present.
  function ranges(levels,byLabel=false){
    const result=[];
    for(const x of levels){
      const last=result.at(-1);
      if(last&&last.end+1===x.level&&(!byLabel||last.label===x.label))last.end=x.level;
      else result.push({start:x.level,end:x.level,label:x.label,icon:x.icon});
    }
    return result;
  }
  const rangeText=({start,end})=>start===end?String(start):start+'–'+end;
  function prepare({levels,needs,goods}){
    const rows=needs.map(n=>{
      const spans=ranges(levels.filter(x=>x.amounts[n.key]>0));
      const items=n.entries.map(e=>({...e,item:goods[e.goods]||{key:e.goods,name:e.goods}}));
      return {...n,spans,items};
    }).sort((a,b)=>(a.spans[0]?.start??Infinity)-(b.spans[0]?.start??Infinity));
    return {levels,bands:ranges(levels,true),rows};
  }
  function levelPicker(levels,bands,current){
    const band=(level,label,src,caption,active)=>`
      <a href="${esc(url(level))}" ${active?'aria-current="true"':''} title="${esc(level?'查看'+label+'的第 '+level+' 级':'查看全部需求组')}">
        <strong>${pic(src,'mini')||icon('basket',18)}${esc(label)}</strong><small>${caption}</small></a>`;
    const index=levels.indexOf(current);
    const step=(delta,name,glyph)=>{
      const x=levels[index+delta];
      return `<button class="bare" aria-label="${name}" ${x?'data-needs-level="'+x.level+'"':'disabled'}>${icon(glyph,16)}</button>`;
    };
    return `<div class="needs-picker">
      <div class="needs-selector"><label for="needs-level">生活水平</label>
        ${step(-1,'上一级','back')}
        <select id="needs-level"><option value="">全部等级</option>${levels.map(x=>
          `<option value="${x.level}" ${current===x?'selected':''}>${x.level} 级 ${esc(x.label)}</option>`).join('')}</select>
        ${step(1,'下一级','arrow')}
      </div>
      ${current?sourceLink(current,'本级需求原文'):''}
      <a class="bare" href="#browse?cat=pop_needs&amp;flat=1">${icon('code',15)}脚本列表</a>
    </div>
    <div class="sheet needs-bands" aria-label="生活水平档位">
      ${band(null,'全部','',ranges(levels).map(rangeText).join('、'),!current)}
      ${bands.map(b=>band(b.start,b.label||'未命名',b.icon,rangeText(b),current?.level>=b.start&&current.level<=b.end)).join('')}
    </div>`;
  }
  function spanBar(spans,levels){
    if(!spans.length)return '<span class="muted">未列入</span>';
    const first=levels[0].level, count=levels.at(-1).level-first+1;
    const tracks=spans.map(({start,end})=>
      `<span style="left:${100*(start-first)/count}%;width:${100*(end-start+1)/count}%"></span>`).join('');
    return `<div>${spans.map(rangeText).join('、')} 级</div><div class="needs-track" aria-hidden="true">${tracks}</div>`;
  }
  function good(e,match){
    const title=[e.goods];
    if(e.weight!=null)title.push('基础权重 '+e.weight);
    if(e.min!=null)title.push('供给份额下限 '+num(100*e.min)+'%');
    if(e.max!=null)title.push('供给份额上限 '+num(100*e.max)+'%');
    return `<button class="link needs-good ${match(e.item)?'needs-match':''}" ${refAttr(e.item)} title="${esc(title.join('\n'))}">
      ${pic(e.item.icon,'mini')}<span>${named(e.item)}
      <small>${e.weight==null?'权重未列':'权重 '+num(e.weight)}</small></span></button>`;
  }
  function draw({levels,bands,rows}){
    const level=new URLSearchParams(location.hash.split('?')[1]).get('level');
    const current=levels.find(x=>String(x.level)===level);
    const total=current?Object.values(current.amounts).reduce((sum,n)=>sum+n,0):0;
    const q=route.q.toLowerCase();
    const exact=rows.some(n=>n.key===q||n.items.some(e=>e.goods===q));
    const match=x=>q&&(exact?x.key===q:[nameText(x.loc||x.key,x.name),x.key,x.english||x.key.replaceAll('_',' ')]
      .some(v=>v.toLowerCase().includes(q)));
    const active=rows.filter(n=>!current||current.amounts[n.key]>0);
    const visible=active.filter(n=>!q||match(n)||n.items.some(e=>match(e.item)));
    const count=new Set(visible.flatMap(n=>n.items.map(e=>e.goods))).size;
    function row(n){
      const main=n.items.find(e=>e.goods===n.default);
      const others=n.items.filter(e=>e!==main);
      const amount=current?.amounts[n.key];
      const share=total?amount/total*100:0;
      return `<tr data-need="${esc(n.key)}">
        <th scope="row">${link(n,match(n)?'needs-match':'')}</th>
        <td class="needs-range">${spanBar(n.spans,levels)}</td>
        ${current?`<td class="needs-value"><b>${num(amount)}</b><small>${share>0&&share<.1?'&lt;0.1':share.toFixed(1)}%</small></td>`:''}
        <td class="needs-default">${main?good(main,match):'—'}</td>
        <td class="needs-other"><div>${others.map(e=>good(e,match)).join('')||
          `<small class="muted">${main?'仅默认商品':'未找到商品条目'}</small>`}</div></td>
      </tr>`;
    }
    view.innerHTML=`<div class="needs-page">
      <section class="hero compact"><div class="headline"><h1>人群需求</h1><code>pop_needs</code></div>
        <p>按财富等级查看基础需求。同组商品可以互相替代，点击名称可查阅脚本。</p></section>
      ${levelPicker(levels,bands,current)}
      <div class="needs-summary">
        <div>${q?'匹配 ':''}<b>${visible.length}</b> 组需求 <span>·</span> <b>${count}</b> 种商品
          ${current?`<span>·</span> 本级需求总值 <b>${num(total)}</b>`:''}</div>
        ${q?`<a class="link" href="${esc(url(current?.level,''))}">清除搜索</a>`:''}
        <label><input type="checkbox" id="needs-weights" ${weights?'checked':''}>显示商品权重</label>
      </div>
      <p class="needs-weight-note">基础权重影响组内商品的选择。实际消费比例还受市场供给、痴迷和禁忌等因素影响。</p>
      <div class="sheet">
        <table class="needs-table ${current?'needs-selected':''}" aria-label="各需求组及可用商品">
          <thead><tr><th>需求组</th><th>适用等级</th>${current?'<th>需求值 / 占比</th>':''}
          <th>默认商品</th><th>其他可用商品</th></tr></thead>
          <tbody>${visible.map(row).join('')}</tbody>
        </table>
        ${visible.length?'':`<div class="empty">未找到匹配的需求组。${current?`<a class="link" href="${esc(url())}">查看全部等级</a>`:''}</div>`}
      </div>
      <p class="footnote">${icon('help',15)}<span>财富等级决定购买包，实际生活水平还受其他修正影响。${current?'占比按各组需求值占本级总值计算。':'点击档名查看该档第一级，或用下拉框选择具体等级。'}</span></p>
    </div>`;
  }
  view.addEventListener('change',e=>{
    if(e.target.id==='needs-level')location.hash=url(e.target.value);
    if(e.target.id==='needs-weights')weights=e.target.checked;
  });
  view.addEventListener('click',e=>{
    const step=e.target.closest('[data-needs-level]');
    if(step)location.hash=url(step.dataset.needsLevel);
  });
  async function show(seq){
    query.placeholder='搜索需求组、商品名称或脚本键';
    if(!pending)view.innerHTML=loading('正在读取财富等级和人群需求…');
    const task=pending??=(meta.needsApi?api('needs'):readNeedsFromEntries()).then(prepare);
    try{
      const data=await task;
      if(seq===requestID)draw(data);
    }catch(e){
      if(pending===task)reset();
      throw e;
    }
  }
  return {show,reset,jump};
})();

function movementConditions(nodes,ref){
  const flags={
    country_has_voting_franchise:'有投票权',has_council_republic_law:'实行委员会共和制或其变体',
    country_has_laws_in_need_of_critical_modernization:'有急需现代化的法律',country_has_laws_in_need_of_modernization:'有待现代化的法律',
    country_should_exclusively_focus_on_modernization:'须专注于现代化',had_reformist_socialism_victory:'改良派社会主义获胜',
    country_has_german_national_movement:'有德意志民族运动且主流文化符合要求',country_has_italian_national_movement:'有意大利民族运动且主流文化符合要求',
    country_has_yugoslav_national_movement:'有南斯拉夫民族运动且主流文化符合要求',country_has_meiji_restoration_movement:'日本已有明治维新运动',
    is_slave_state:'是蓄奴地区',is_subject:'是附属国',country_is_colonial_or_company:'是殖民地或公司国家',
    has_recently_removed_cossack_host:'近期移除过哥萨克军团',state_is_homeland_of_indian_cultures:'是印度文化的本土'
  };
  const negative={country_has_voting_franchise:'没有投票权',country_has_laws_in_need_of_critical_modernization:'没有急需现代化的法律',
    country_has_laws_in_need_of_modernization:'没有待现代化的法律',country_should_exclusively_focus_on_modernization:'无需专注于现代化'};
  const labels={
    'scope:religion':'运动宗教','scope:political_movement.religion':'运动宗教','scope:culture':'运动文化',
    'scope:political_movement.culture':'运动文化','root.culture':'该人群文化','owner.religion':'国教',
    'root.owner':'所属国家',owner:'所属国家',root:'本国'
  };
  const scopes={culture:'文化',religion:'宗教',state:'所在地区',capital:'首都',owner:'所属国家',root:'本国',
    state_region:'所属地域','scope:political_movement':'该运动'};
  const quantifiers={any_scope_state:'地区',any_scope_pop:'人群',any_scope_culture:'文化',
    any_political_movement:'政治运动',any_primary_culture:'主流文化'};
  const prefixes={has_technology_researched:'已研究',has_law:'实行',is_pop_type:'职业为',religion:'信仰',
    culture:'文化为',has_discrimination_trait_group:'特质组为',has_discrimination_trait:'具有特质',
    is_in_geographic_region:'位于',state_region:'地区为',is_involved_in_journal_entry:'参与日志',
    country_has_primary_culture:'主流文化含',has_building:'建有',pop_employment_building:'受雇于',
    pop_employment_building_group:'受雇于建筑组',civil_war_origin_country:'内战起源国为',is_political_movement_type:'类型为'};
  const val=v=>Object.hasOwn(labels,v)?labels[v]:ref(v.replace(/^(c|cu|ig|rel|law_type|pop_type|s|ideology):/,''));
  const cmp=({op,v},pct=false)=>{
    const sign=({'<=':'≤','>=':'≥','!=':'≠'})[op]||esc(op);
    const value=pct&&v&&Number.isFinite(+v)?Number((+v*100).toFixed(6))+'%':val(v);
    return ' '+sign+' '+value;
  };
  const group=(list,logic='AND',nested=false)=>{
    const either=logic==='OR'||logic==='NOR';
    const body=list.map(n=>format(n,list.length>1)).join(either?' 或 ':' 且 ');
    if(logic==='NOR'||logic==='NAND'||logic==='NOT')return '不满足（'+body+'）';
    return nested&&list.length>1?'（'+body+'）':body;
  };
  function format(n,nested){
    const {k,op,v,sub}=n;
    if(['OR','AND','NOR','NAND','NOT'].includes(k)){
      const first=sub[0];
      if(k==='NOT'&&sub.length===1){
        if(first.k.startsWith('c:')&&first.v==='this')return '国家并非'+ref(first.k.slice(2));
        if(first.k==='any_political_movement'&&first.sub.length===1){
          const test=first.sub[0],types=test.k==='OR'?test.sub:[test];
          if(types.length&&types.every(t=>t.k==='is_political_movement_type'))return '尚无'+types.map(t=>val(t.v)).join('、');
        }
      }
      if(first&&['OR','NOR','NOT'].includes(k)&&(k!=='NOT'||sub.length===1)&&
        sub.every(x=>x.k===first.k&&x.op==='='&&x.v)){
        const neg=k!=='OR',values=sub.map(x=>val(x.v)).join(neg?'、':'或');
        const names=!neg&&nested&&sub.length>1?'（'+values+'）':values;
        if(first.k==='is_pop_type')return (neg?'排除':'职业为')+names;
        if(first.k==='has_law_or_variant')return (neg?'未实行':'实行')+names+'（含变体）';
        if(first.k==='country_has_primary_culture')return (neg?'主流文化不含':'主流文化含')+names;
        if(first.k==='has_technology_researched'&&neg)return '未研究'+names;
        if(first.k==='religion'&&!neg)return '信仰'+names;
        if(first.k==='has_variable'&&neg)return '无变量 '+names;
      }
      return group(sub,k,nested);
    }
    if(Object.hasOwn(quantifiers,k)){
      const count=sub.find(x=>x.k==='count');
      const body=group(sub.filter(x=>x!==count));
      return (count?'符合条件的'+quantifiers[k]+'数量'+cmp(count):'存在'+quantifiers[k])+(body?'（'+body+'）':'');
    }
    if(k.startsWith('ig:')&&sub.length)return ref(k.slice(3))+group(sub,'AND',true);
    if(Object.hasOwn(scopes,k)&&sub.length)return scopes[k]+'（'+group(sub)+'）';
    if(sub.length===2){
      const target=sub.find(x=>x.k==='target'),value=sub.find(x=>x.k==='value');
      if(target&&value){
        if(/^(culture|religion|pop_type)_percent_(state|country)$/.test(k))
          return (k.endsWith('_state')?'本地区':'全国')+val(target.v)+'人口占比'+cmp(value,true);
        if(k==='cultural_acceptance_base')return val(target.v)+'基础接纳度'+cmp(value);
      }
    }
    const fervor=k.match(/^cu:([\w-]+)\.culture_current_fervor$/);
    if(fervor||k==='culture_current_fervor')return (fervor?ref(fervor[1]):'文化')+'热情'+cmp(n);
    if(k==='pop_acceptance')return '人群接纳度'+cmp(n);
    if(['=','?='].includes(op)&&v){
      if(Object.hasOwn(prefixes,k))return prefixes[k]+val(v);
      if(k==='has_law_or_variant')return '实行'+val(v)+'（含变体）';
      if(k==='has_variable'||k==='has_global_variable')return (k==='has_variable'?'有变量 ':'有全局变量 ')+val(v);
      if(k==='is_primary_culture_of')return '是'+val(v)+'主流文化';
      if(k==='is_state_religion')return '是'+val(v)+'国教';
      if(k==='is_homeland')return '是'+val(v)+'的本土';
      if(k==='country_tier')return '国家等级为'+(v==='empire'?'帝国':ref('country_tier_'+v));
      if(k==='exists')return val(v)+'存在';
      if(k.startsWith('c:')&&['this','top_overlord'].includes(v))return (v==='this'?'国家为':'最高宗主国为')+ref(k.slice(2));
      if(['yes','no'].includes(v)){
        if(k==='is_marginal')return v==='yes'?'处于边缘地位':'未被边缘化';
        if(k==='ig_counts_as_marginal')return v==='yes'?'视作边缘集团':'不视作边缘集团';
        if(v==='no'&&Object.hasOwn(negative,k))return negative[k];
        if(Object.hasOwn(flags,k))return v==='yes'?flags[k]:'不满足（'+flags[k]+'）';
      }
    }
    return '<code>'+esc([k,op,v].join(' ').trim())+'</code>'+(sub.length?' { '+sub.map(x=>format(x,true)).join('，')+' }':'');
  }
  return group(nodes);
}

// Use the same ordered entry trees on a reader that is already running.
async function readMovementsFromEntries(){
  async function entries(cat){
    const rows=[];
    for(const item of await listEntries(cat)){
      if(item.key.startsWith('@'))continue;
      const {tree,path,links,text}=await api('entry',{id:item.id});
      rows.push({...item,path,tree,links,english:text?.english||''});
    }
    return rows;
  }
  const movements=await entries('political_movements');
  const categories=await entries('political_movement_categories');
  const factors=await entries('political_movement_pop_support');
  const hint=f=>f.tree.find(([k])=>k==='name')?.[2];
  const keys=[...movements.flatMap(m=>[m.key+'_short',m.key+'_name']),...factors.map(hint)].filter(Boolean);
  const labels=new Map();
  for(let i=0;i<keys.length;i+=50){
    const items=keys.slice(i,i+50).map(k=>['loc',k]);
    for(const x of await api('resolve',{items:JSON.stringify(items)}))if(x.name!==x.key)labels.set(x.key,x.name);
  }
  for(const m of movements){
    m.short=labels.get(m.key+'_short');
    m.alias=labels.get(m.key+'_name');
  }
  for(const f of factors)f.label=labels.get(hint(f))||hint(f)||f.name;
  return {movements,categories,factors};
}

const movementGuide=(()=>{
  const cat='political_movements';
  const titles={ideological:'意识形态',religious:'宗教',cultural:'文化',cultural_majority:'文化多数派',pan_national:'泛民族'};
  const url=args=>'#browse?'+new URLSearchParams({cat,...args});
  const params=()=>new URLSearchParams(location.hash.split('?')[1]);
  const unique=list=>[...new Set(list)];
  const shortKey=k=>k.replace(/^movement_category_/,'');
  const title=x=>nameText(x.loc||x.key,x.name);
  const field=(nodes,key)=>nodes.find(n=>n.k===key);
  const list=n=>unique((n?.sub||[]).filter(c=>!c.k).map(c=>c.v));
  const section=(entry,n,text)=>n?sourceLink({fid:entry.fid,path:entry.path,line:n.line,last:n.last},text||'第 '+n.line+' 行'):'';
  const plain=text=>text&&!text.includes('[')?text:'';
  function* walk(nodes){
    for(const n of nodes){
      yield n;
      yield* walk(n.sub);
    }
  }
  let data,pending;
  function reset(){data=pending=null}

  function prepare(raw,limits){
    const ideas=ideaGuide.positions(),categories=new Map(),factors=new Map();
    for(const c of raw.categories){
      const nodes=scriptNodes(c.tree),value=k=>field(nodes,k)?.v;
      const type=shortKey(c.key);
      const identity=value('minimum_support_is_within_identity')==='yes';
      categories.set(c.key,{...c,type,name:titles[type]||c.name,order:+value('sorting_order')||99,
        create:value('minimum_support_to_create'),maintain:value('minimum_support_to_maintain'),
        scope:identity&&value('religious_identity')==='yes'?'同宗教人群':identity&&value('cultural_identity')==='yes'?'同文化人群':'全国'});
    }
    for(const f of raw.factors){
      const visible=field(scriptNodes(f.tree),'visible')?.sub||[];
      const conditional=visible.some(n=>n.k!=='always'||n.v!=='yes');
      factors.set(f.key,{...f,name:f.label,conditional});
    }
    function movement(x){
      const fields=Object.fromEntries(scriptNodes(x.tree).map(n=>[n.k,n]));
      const catKey=fields.category?.v||'';
      const type=shortKey(catKey);
      if(!categories.has(catKey))categories.set(catKey,{key:catKey,name:titles[type]||type||'未分类',type,order:99});
      const category=categories.get(catKey);
      const idea=k=>ideas.byKey.get(k)||x.links[k]||{key:k,name:k};
      const core=fields.ideology?.v?idea(fields.ideology.v):null;
      const leaders=list(fields.character_ideologies).map(idea);
      const hints=list(fields.pop_support_factors).map(k=>factors.get(k)||{key:k,name:k});
      const changes=[...walk(fields.on_created?.sub||[])];
      const variants=unique(changes.filter(n=>n.k==='set_core_ideology'&&n.v&&n.v!==core?.key).map(n=>n.v)).map(idea);
      const altersLeaders=changes.some(n=>['add_character_ideology','remove_character_ideology'].includes(n.k));
      const name=plain(x.name)||(x.short?x.short+'运动':x.key);
      const alias=plain(x.alias);
      const laws=Object.keys(core?.positions||{}).map(k=>ideas.laws[k]);
      const {id,key,loc,fid,path,english,short,links}=x;
      return {id,key,loc,fid,path,english,short,name,alias:alias===name?'':alias,links,fields,category,
        icon:x.icon||core?.icon||category.icon,core,leaders,hints,variants,altersLeaders,laws};
    }
    const items=raw.movements.map(movement);
    const types=[...categories.values()].filter(c=>items.some(m=>m.category===c)).sort((a,b)=>a.order-b.order);
    const used=k=>[...new Map(items.flatMap(m=>m[k]).map(x=>[x.key,x])).values()];
    return {items,types,ideas,limits,byKey:new Map(items.map(m=>[m.key,m])),byId:new Map(items.map(m=>[m.id,m])),
      laws:used('laws'),leaders:used('leaders'),hints:used('hints')};
  }
  async function load(){
    if(data)return;
    // These queries use the same in-memory SQLite connection on the reader.
    const task=pending??=(async()=>{
      await ideaGuide.load();
      const raw=await (meta.movementsApi?api('movements'):readMovementsFromEntries());
      return prepare(raw,await politicsLimits());
    })();
    try{
      const result=await task;
      if(task===pending)data=result;
    }finally{if(task===pending)pending=null}
  }
  function summary(entry){
    const m=data?.byId.get(entry.id);
    return m?{...entry,name:m.name,icon:m.icon}:entry;
  }
  function conditions(m,n,links=false){
    if(!n?.sub.length)return '未单列条件';
    const ref=key=>{
      const x=data.byKey.get(key)||m.links[key];
      if(!x||x.key===x.name&&!personalName(key))return esc(key);
      return links?link(x):named(x);
    };
    return movementConditions(n.sub,ref);
  }
  function filters(){
    const p=params();
    const state=route.q?{q:route.q}:{};
    if(data.types.some(c=>c.type===p.get('type')))state.type=p.get('type');
    if(p.get('read')==='support'){
      state.read='support';
      if(data.hints.some(f=>f.key===p.get('factor')))state.factor=p.get('factor');
      if(data.leaders.some(i=>i.key===p.get('leader')))state.leader=p.get('leader');
    }else if(data.laws.some(l=>l.key===p.get('law')))state.law=p.get('law');
    return state;
  }
  function matches(m,q){
    if(!q)return true;
    const contains=x=>[x.key,title(x),x.english].some(v=>v?.toLowerCase().includes(q));
    return [m,m.category,m.core,...m.variants,...m.leaders,...m.hints,...m.laws].some(x=>x&&contains(x))||
      [m.alias,m.short].some(s=>s?.toLowerCase().includes(q))||
      [...walk(m.fields.creation_trigger?.sub||[])].some(n=>{
        const key=(n.v||n.k).split(':').at(-1);
        return key.toLowerCase().includes(q)||m.links[key]&&contains(m.links[key]);
      });
  }
  function choices(items,key){
    return items.map(x=>`<option value="${esc(x.key)}" ${key===x.key?'selected':''}>${esc(title(x))}</option>`).join('');
  }
  function tools(state,shown){
    const {type,read,law,factor,leader}=state;
    const tab=(name,label)=>{
      const args={...state};
      delete args.law;delete args.leader;delete args.factor;delete args.read;
      if(name)args.read=name;
      return `<a class="${read===name?'selected':''}" href="${esc(url(args))}">${label}</a>`;
    };
    const category=c=>{
      const args={...state};
      if(c)args.type=c.type;else delete args.type;
      const count=c?data.items.filter(m=>m.category===c).length:data.items.length;
      return `<a href="${esc(url(args))}" ${type===c?.type?'aria-current="true"':''}>
        ${c?pic(c.icon,'mini'):icon('movement',17)}${c?esc(c.name):'全部'}<small>${count}</small></a>`;
    };
    const optionList=(key,caption,list,selected)=>`<select data-mv-filter="${key}" aria-label="${caption}">
      <option value="">全部${caption}</option>${choices(list,selected)}</select>`;
    const groups=Object.entries(data.ideas.topics).map(([key,t])=>{
      const items=data.laws.filter(x=>x.group===key);
      return items.length?`<optgroup label="${esc(nameText(key,t.name))}">${choices(items,law)}</optgroup>`:'';
    });
    return `<div class="guide-bar mv-bar">
      <div class="tabs">${tab(undefined,'主张与成立条件')}${tab('support','人群与领袖')}</div>
      <a class="bare" href="${esc(url({flat:1}))}">${icon('code',15)}脚本列表</a></div>
      <div class="mv-categories">${category()}${data.types.map(category).join('')}</div>
      <div class="mv-tools">
        ${read?optionList('factor','支持提示',data.hints,factor)+optionList('leader','领袖立场',data.leaders,leader):
        `<label>对照法律 <select data-mv-filter="law" aria-label="对照法律"><option value="">主张选例</option>${groups.join('')}</select></label>`}
        ${type||law||leader||factor||route.q?`<a class="link" href="${esc(url(read?{read}:{}))}">清除筛选</a>`:''}
        <span>${shown} 种运动</span>
      </div>`;
  }
  function lawPreview(m,law){
    if(!m.laws.length)return '<span class="muted">未单列表态</span>';
    const positions=m.core.positions;
    const rank=l=>data.ideas.levels.indexOf(positions[l.key][0]);
    // Break ties with the laws checked for creation, then prefer a matching policy group.
    const checks=new Set([...walk(m.fields.creation_trigger?.sub||[])].filter(n=>
      n.k==='has_law'||n.k==='has_law_or_variant').map(n=>n.v.split(':').at(-1)));
    const issues=new Set(m.laws.filter(l=>checks.has(l.key)).map(l=>l.group));
    const score=l=>Number(issues.has(l.group))+Number(checks.has(l.key));
    const ranked=[...m.laws].sort((a,b)=>rank(a)-rank(b)||score(b)-score(a));
    const pos=ranked.find(l=>rank(l)<2);
    const neg=ranked.filter(l=>rank(l)>2).sort((a,b)=>rank(b)-rank(a)||score(b)-score(a)||
      Number(b.group===pos?.group)-Number(a.group===pos?.group))[0];
    const examples=[pos,neg].filter(Boolean);
    const selected=law?[data.ideas.laws[law]]:examples.length?examples:ranked.slice(0,1);
    return selected.map(l=>`<div class="mv-law">${data.ideas.position(m.core,l.key)}${link(l,'',true)}</div>`).join('');
  }
  function hints(m,selected){
    return m.hints.map(h=>`<button ${refAttr(h)} class="mv-hint ${selected===h.key?'mv-found':''}"
      title="${esc(h.key)}${h.conditional?' · 满足条件时显示':''}">${named(h)}${h.conditional?'<sup>＊</sup>':''}</button>`).join('')||'<span class="muted">未列出</span>';
  }
  function leaders(m,selected){
    return m.leaders.map(x=>link(x,x.key===selected?'mv-found':'',true)).join('')||'<span class="muted">未列出</span>';
  }
  function row(m,state){
    const head=`<button class="mv-name" data-entry="${m.id}" title="${esc(m.key)}">
      ${pic(m.icon,'mv-icon')||icon('movement',30)}<span><strong>${named(m)}</strong>
      <small>${esc(m.category.name)}${m.core?' · '+named(m.core):''}</small></span></button>`;
    const fields=state.read?`<div class="mv-hints">${hints(m,state.factor)}</div>
      <div class="mv-leaders">${leaders(m,state.leader)}</div>`:
      `<div class="mv-laws">${lawPreview(m,state.law)}</div>
      <div class="mv-creation">${conditions(m,m.fields.creation_trigger)}</div>`;
    return `<article class="mv-row" data-movement="${esc(m.key)}">${head}${fields}
      <button class="bare mv-more" data-entry="${m.id}" aria-label="查看${esc(title(m))}详情">${icon('right',17)}</button></article>`;
  }
  async function show(seq){
    if(!data)view.innerHTML=loading('正在整理政治运动和法律主张…');
    await load();
    if(seq!==requestID)return;
    const state=filters();
    const {type,read,law,leader,factor}=state;
    query.placeholder='搜索运动、法律、立场、人群提示或成立条件中的科技';
    const items=data.items.filter(m=>(!type||type===m.category.type)&&(!law||m.core?.positions?.[law])&&
      (!factor||m.hints.some(f=>f.key===factor))&&(!leader||m.leaders.some(l=>l.key===leader))&&matches(m,route.q.toLowerCase()));
    if(law){
      const rank=m=>data.ideas.levels.indexOf(m.core.positions[law][0]);
      items.sort((a,b)=>rank(a)-rank(b));
    }
    const note=read?'＊ 表示该提示有显示条件。支持资格和权重另有判定。受施压集团的新领袖可能获得右栏中的立场。':
      law?'仅列默认核心立场直接表态的运动，按支持到反对排序。点击态度可核对原文。':
      '选例各取一项支持和反对最强的法律。同档优先展示成立条件涉及的法律及法律组。点击态度可核对原文。';
    view.innerHTML=`<section class="hero compact mv-title"><div class="headline"><h1>政治运动</h1><code>political_movements</code></div>
      <p>${data.items.length} 种运动 · ${data.types.length} 个类别　点击运动名称查看成立与解散条件、人群支持和完整法律立场。</p></section>
      ${tools(state,items.length)}
      <section class="sheet mv-list ${read?'mv-support':''}">
        <div class="mv-row mv-head"><span>运动与默认立场</span>${read?'<span>人群支持提示</span><span>领袖立场候选</span>':
        `<span>${law?'法律态度':'法律主张选例'}</span><span>成立条件</span>`}</div>
        ${items.map(m=>row(m,state)).join('')||`<div class="empty">没有匹配的政治运动。<a class="link" href="${url({})}">查看全部</a></div>`}
      </section>
      <p class="footnote">${icon('help',15)}<span>${note}</span></p>`;
  }
  function detail(x){
    const m=data.byId.get(x.id),f=m.fields,c=m.category;
    const src=(key,label)=>section(m,f[key],label);
    const percent=v=>v&&Number.isFinite(+v)?num(+v*100)+'%':'未列出';
    const grace=data.limits.MOVEMENT_MIN_SUPPORT_GRACE_MONTHS;
    const pressure=data.limits.IG_INFLUENCING_MOVEMENT_MIN_SUPPORTING_CLOUT;
    const line=(caption,key,body)=>`<div class="mv-rule"><b>${caption}</b><div>${body}</div>${src(key)}</div>`;
    const entry=(caption,key)=>line(caption,key,conditions(m,f[key],true));
    const policies=m.core?.positions?data.ideas.positionBlocks(m.core):'';
    const branches=['revolution','secession'].filter(k=>f[k]).map(k=>src(k,k==='revolution'?'革命条件':'分离条件'));
    const extra=[['culture_selection_trigger','文化选择'],['religion_selection_trigger','宗教选择'],
      ['creation_weight','成立权重'],['on_created','成立效果'],['on_disbanded','解散效果']].filter(([k])=>f[k]?.sub.length||f[k]?.v);
    return `<section class="mv-detail">
      <div class="mv-meta">${link(c,'',true,c.name)}${m.alias?`<span>游戏内名称 · ${esc(m.alias)}</span>`:''}
        ${c.scope?`<span>${c.scope}预计支持度</span><span>成立 ≥ <b>${percent(c.create)}</b></span><span>维持 ≥ <b>${percent(c.maintain)}</b></span>`:''}
      </div>
      <div class="mv-rules">
        ${line('默认立场','ideology',link(m.core,'',true)||'未指定')}
        ${m.variants.length?line('成立时可改为','on_created',m.variants.map(v=>link(v,'',true)).join('、')):''}
        ${entry('成立条件','creation_trigger')}${entry('解散条件','disband_trigger')}
      </div>
      <div class="mv-links">${extra.map(([key,label])=>src(key,label)).join('')}</div>
      <p>维持门槛在新运动的${grace?sourceLink(grace,grace.v+' 个月宽限期'):'宽限期'}后检查。具体运动还可能受事件和其他脚本影响。</p>
      <div class="subhead"><h4>人群支持</h4>${src('pop_support_weight','人群支持权重')}</div>
      <div class="mv-rules">${entry('支持资格','pop_support_trigger')}
        ${line('游戏提示','pop_support_factors',`<div class="mv-hints">${hints(m)}</div>`)}</div>
      <p>＊ 表示该提示有显示条件。提示仅供参考，实际支持还取决于资格和权重。</p>
      <div class="subhead"><h4>受施压集团的领袖立场</h4>${src('character_ideologies')}</div>
      <div class="mv-leaders">${leaders(m)}</div>
      <p>${pressure?`支持运动的人群占集团政治力量的比例超过${sourceLink(pressure,percent(pressure.v))}时，集团会受到施压。`:''}受施压集团的新领袖可能持有上述立场。${m.altersLeaders?'成立时还可能调整候选名单。':''}</p>
      <div class="mv-links">${src('character_support_trigger','煽动者支持条件')}${src('character_support_weight','煽动者支持权重')}${branches.join('')}</div>
      <div class="subhead"><h4>默认立场的法律态度 · ${m.laws.length}</h4><small>点击态度查看来源</small></div>
      ${policies?`<div class="position-grid">${policies}</div>`:'<p>未单列法律态度。</p>'}
    </section>`;
  }
  view.addEventListener('change',e=>{
    const key=e.target.dataset.mvFilter;
    if(!key)return;
    const args=filters();
    if(e.target.value)args[key]=e.target.value;else delete args[key];
    navigate('browse',{cat,...args});
  });
  return {show,load,reset,summary,detail,has:id=>data?.byId.has(id)};
})();

start();
