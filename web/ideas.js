'use strict';

// Compare explicit law-group coverage, never the direction or number of stances.
// Keep the script evidence separate from both the inference and the user's edits.
function buildIdeaRoles(data,byKey){
  const groups=new Map(data.groups.map(g=>[g.key,g]));
  const bases=g=>g.base.map(k=>byKey.get(k)).filter(x=>x?.role==='base');
  const overlap=(a,b)=>[...a.lawGroups].filter(k=>b.lawGroups.has(k));
  const unique=xs=>[...new Set(xs)];
  const contexts=new Map(), singles=new Map();
  let pairs=0,disjoint=0;
  for(const x of data.items){
    x.lawGroups=new Set(Object.keys(x.positions).map(k=>data.laws[k]?.group).filter(Boolean));
  }
  for(const g of groups.values()){
    const list=bases(g);
    list.forEach((a,i)=>list.slice(i+1).forEach(b=>{
      pairs++;
      if(!overlap(a,b).length)disjoint++;
    }));
  }
  // A scoped activation beats a later event that also grants this idea elsewhere.
  // Effects that iterate over groups can still name the old base in their body.
  for(const x of data.items.filter(x=>x.role==='extra')){
    const swaps=x.origins.filter(o=>o.removed.length);
    const activations=swaps.filter(o=>o.root.cat==='interest_groups');
    const sources=activations.length?activations:swaps;
    const targets=unique(sources.flatMap(o=>{
      if(groups.has(o.ig))return [o.ig];
      return o.removed.flatMap(r=>byKey.get(r.key)?.owners||[]);
    }));
    contexts.set(x,{sources,targets});
    for(const o of activations){
      const old=o.removed[0].key, g=groups.get(o.root.key);
      if(o.batch.removed.length===1&&o.batch.added.length===1&&g?.base.includes(old))
        singles.set([g.key,old,x.key].join('/'),{g,old,x});
    }
  }
  // Follow replacements of other extensions. A fixed point also handles cycles.
  let changed=true;
  while(changed){
    changed=false;
    for(const {sources,targets} of contexts.values()){
      for(const o of sources){
        if(groups.has(o.ig))continue;
        for(const r of o.removed){
          for(const key of contexts.get(byKey.get(r.key))?.targets||[]){
            if(!targets.includes(key)){targets.push(key);changed=true}
          }
        }
      }
    }
  }
  function rank(x,candidates){
    const scores=unique(candidates).map(b=>({base:b,shared:overlap(b,x)}));
    const max=Math.max(0,...scores.map(s=>s.shared.length));
    const best=scores.filter(s=>max&&s.shared.length===max);
    return {scores,best,base:best.length===1?best[0].base:null};
  }
  const matches=new Map();
  for(const [x,{targets}] of contexts){
    const owners=targets.map(k=>groups.get(k)).filter(Boolean);
    matches.set(x,{owners,...rank(x,owners.flatMap(bases))});
  }
  const hits=[...singles.values()].filter(({g,old,x})=>rank(x,bases(g)).base?.key===old).length;
  return {bases,overlap,matches,pairs,disjoint,singles:singles.size,hits};
}

// Classification, law lookup and the detail panel use the same in-memory set.
const ideaGuide=(()=>{
  const roles={base:'集团基础',extra:'集团扩展',person:'人物',movement:'政治运动',other:'其他'};
  const routes={flavor:'风味变体',grant:'事件/科技/日志授予',rlit:'“激进/改革”事件线',july:'七月王朝任务变体'};
  const routeTips={
    flavor:'同一执行段中移除旧立场并加入新立场。点开条目可对照移除和加入的脚本行。',
    grant:'由事件、科技研究或日志条目授予。授予时也发生替换的立场会同时出现在风味变体中。',
    rlit:'按俄罗斯文学事件线（rlit）归类。知识分子在《黄金时代结束》和《穿越十字路口》中可按路线改变立场。',
    july:'法国「分裂的君主派」日志关联的三种人物立场。脚本改变的是人物，三项仍计入「人物」。'
  };
  const originTypes={interest_groups:'集团激活','history/countries':'国家开局','history/global':'开局规则',
    events:'事件',technologies:'科技',journal_entries:'日志',scripted_effects:'脚本效果',laws:'法律',
    amendments:'修正案',decisions:'决议',scripted_buttons:'日志按钮',character_interactions:'人物互动',on_actions:'触发动作'};
  const spectrumLabels={strongly_approve:'坚决支持',approve:'支持',neutral:'中立',disapprove:'反对',strongly_disapprove:'坚决反对'};
  const levels=Object.keys(spectrumLabels);
  const tabs={spectrum:'立场光谱',design:'设计分析',axes:'坐标对照',intro:'集团入门',themes:'主题索引',laws:'按法律',names:'同名对照'};
  const roleOrder=Object.keys(roles);
  let dataset, pending, byId, byKey, names, repeated, topics, lawSections, roleIndex;
  const expandedBases=new Set();
  const bindingKey=x=>meta.variantBindings?.[x.key]||'';
  function manualBase(x){
    const target=byKey.get(bindingKey(x));
    return target?.role==='base'?target:null;
  }
  const automaticBase=x=>roleIndex.matches.get(x)?.base;
  const variantBase=x=>x.role==='base'?null:manualBase(x)||automaticBase(x);
  function reset(){dataset=null;pending=null}
  // An already running reader can serve the new UI before its Python process restarts.
  // In that case use its indexed source lines, without baking in group names or order.
  async function withLawGroups(d){
    if(d.lawCategories)return d;
    async function field(cat,query,pattern){
      const matches=[];
      for(let page=0;;page++){
        const result=await api('search',{cat,mode:'text',q:query,page});
        for(const hit of result.items){
          const value=hit.text.match(pattern)?.[1];
          if(value&&hit.entry)matches.push([hit.entry,value]);
        }
        if(!result.more)return matches;
      }
    }
    // Older readers share one SQLite connection across source searches.
    const groups=await field('law_groups','law_group_category',/^law_group_category\s*=\s*"?(\w+)/);
    const members=await field('laws','lawgroup_',/^group\s*=\s*"?(lawgroup_\w+)/);
    const parents=await field('laws','parent',/^parent\s*=\s*"?(law_\w+)/);
    const catalog=Object.fromEntries(groups.map(([g,key])=>[g.key,{...g,category:key.toUpperCase(),laws:[]}]));
    const parent=new Map(parents.map(([law,key])=>[law.key,key]));
    for(const [law,group] of members){
      if(!catalog[group])continue;
      d.laws[law.key]={...law,group,parent:parent.get(law.key)||''};
      catalog[group].laws.push(law.key);
    }
    for(const [key,t] of Object.entries(d.topics)){
      const group=catalog[key]??={key,name:t.name,category:'OTHER',laws:[]};
      for(const k of t.laws){
        if(!d.laws[k].group){d.laws[k].group=key;group.laws.push(k)}
      }
    }
    d.topics=catalog;
    const titles=[...new Set(Object.values(catalog).map(g=>g.category))].map(k=>['loc',k]);
    const labels=await api('resolve',{items:JSON.stringify(titles)});
    d.lawCategories=Object.fromEntries(labels.map(x=>[x.key,x.name]));
    return d;
  }
  // Older servers expose the same parsed blocks through the entry reader.
  async function readChanges(d){
    if(d.ideologyChanges)return d.ideologyChanges;
    const ids=new Set();
    for(const [cat,q] of [['','add_ideology'],['character_interactions','je_divided_monarchists'],
        ['events','interest_group_transform_into_nomenklatura'],['events','ig_ideology_towards_']]){
      for(let page=0;;page++){
        const result=await api('search',{mode:'text',cat,q,page});
        for(const {entry} of result.items)if(entry&&originTypes[entry.cat])ids.add(entry.id);
        if(!result.more)break;
      }
    }
    const roots=[];
    for(const id of ids){
      const {key,cat,name,path,fid,tree}=await api('entry',{id});
      roots.push({id,key,cat,name,path,fid,tree});
    }
    return roots;
  }
  function collectOrigins(roots){
    const effects=new Map(roots.filter(r=>r.cat==='scripted_effects').map(r=>[r.key,r]));
    const calls=new Set(['ig_ideology_towards_republican','ig_ideology_towards_autocratic','interest_group_transform_into_nomenklatura']);
    function journalLine(tree){
      for(const [k,,v,line,,sub] of tree){
        if(k==='has_journal_entry'&&v==='je_divided_monarchists')return line;
        const match=sub&&journalLine(sub);
        if(match)return match;
      }
    }
    for(const x of dataset.items){x.origins=[];x.routes=[]}
    function visit(root,tree,ig,caller=null){
      // Only sibling operations in one execution scope form a replacement.
      // Start a new batch at the next removal following an addition.
      let removed=[],added=false;
      const batch={removed:[],added:[]};
      for(const [k,op,v,line,,sub] of tree){
        if(k==='limit'||k==='trigger'||k==='show_as_tooltip')continue;
        if(sub){
          const target=k.startsWith('ig:')?k.slice(3):k.endsWith('_interest_group')?'':ig;
          visit(root,sub,target,caller);
          continue;
        }
        if(op!=='=')continue;
        if(!caller&&root.cat==='events'&&v==='yes'&&calls.has(k)&&effects.has(k)){
          const effect=effects.get(k);
          visit(effect,effect.tree,ig,{root,line});
          continue;
        }
        const key=v.split(':').pop();
        if(k==='remove_ideology'){
          if(added)removed=[];
          removed.push({key,line});batch.removed.push(key);added=false;
          continue;
        }
        const french=root.cat==='character_interactions';
        if(k!==(french?'set_ideology':'add_ideology'))continue;
        added=true;batch.added.push(key);
        const x=byKey.get(key);
        if(!x||x.role!==(french?'person':'extra'))continue;
        const source=caller?.root||root;
        const filters=[];
        if(french)filters.push('july');
        if(removed.length&&!french)filters.push('flavor');
        if(['events','technologies','journal_entries'].includes(source.cat))filters.push('grant');
        if(source.cat==='events'&&source.key.startsWith('rlit.'))filters.push('rlit');
        x.origins.push({root,line,ig,caller,removed:removed.slice(),batch,filters});
        for(const f of filters)if(!x.routes.includes(f))x.routes.push(f);
      }
    }
    for(const root of roots){
      if(root.cat==='character_interactions'){
        root.journalLine=journalLine(root.tree);
        if(!root.journalLine)continue;
      }
      visit(root,root.tree,root.cat==='interest_groups'?root.key:'');
    }
    for(const root of roots)delete root.tree;
    for(const x of dataset.items){
      x.origins=x.origins.filter(o=>o.caller||!x.origins.some(c=>c.caller&&c.root===o.root&&c.line===o.line));
    }
  }
  async function load(){
    if(dataset)return;
    if(!pending)pending=api('ideas').then(withLawGroups).then(async d=>{
      d.ideologyChanges=await readChanges(d);
      return d;
    });
    const request=pending;
    try{
      const d=await request;
      if(request!==pending||dataset)return;
      dataset=d;
      lawSections=Object.entries(d.lawCategories).map(([key,name])=>({
        key,name,groups:Object.values(d.topics).filter(g=>g.category===key)
      }));
      byId=new Map(d.items.map(x=>[x.id,x]));
      byKey=new Map(d.items.map(x=>[x.key,x]));
      collectOrigins(d.ideologyChanges);
      delete d.ideologyChanges;
      topics=new Map(d.themes.map(t=>[t.key,t]));
      names=new Map();
      roleIndex=buildIdeaRoles(d,byKey);
      d.items.sort((a,b)=>roleOrder.indexOf(a.role)-roleOrder.indexOf(b.role));
      for(const x of d.items){
        if(!names.has(x.name))names.set(x.name,[]);
        names.get(x.name).push(x);
      }
      repeated=[...names.keys()].filter(n=>names.get(n).length>1).sort((a,b)=>a.localeCompare(b,'zh-CN'));
    }finally{if(request===pending)pending=null}
  }
  function url(params={}){
    return '#browse?'+new URLSearchParams({cat:'ideologies',...params});
  }
  const choice=(value,label,selected)=>`<option value="${esc(value)}" ${value===selected?'selected':''}>${esc(label)}</option>`;
  const groupName=g=>nameText(g.key,g.name);
  function groupedChoices(option){
    return lawSections.map(section=>{
      const choices=section.groups.map(option).join('');
      return choices?`<optgroup label="${esc(section.name)}">${choices}</optgroup>`:'';
    }).join('');
  }
  const roleTag=x=>`<span class="role role-${x.role}">${roles[x.role]}</span>`;
  function originLabels(x){
    const labels=x.routes.map(k=>{
      if(k!=='grant')return routes[k];
      const sources=x.origins.filter(o=>o.filters.includes(k)).map(o=>originTypes[(o.caller?.root||o.root).cat]);
      return [...new Set(sources)].join('、')+'授予';
    });
    if(x.role!=='extra'||labels.length)return labels;
    if(!x.origins.length)return ['仅见定义'];
    const cat=x.origins[0].root.cat;
    return [cat==='interest_groups'||cat.startsWith('history/')?'开局仅追加':(originTypes[cat]||'其他')+'授予'];
  }
  function originSearch(x){
    return [roles[x.role],...originLabels(x),...x.routes.map(k=>routes[k]),...x.origins.flatMap(o=>{
      const source=o.caller?.root||o.root;
      return [originTypes[source.cat],source.name,source.key];
    })];
  }
  const inRole=(x,r)=>r==='all'||x.role===r||x.routes.includes(r);
  const roleArgs=r=>Object.hasOwn(routes,r)?{role:'extra',via:r}:{role:r};
  function originDetails(x){
    if(x.role!=='extra'&&!x.routes.length)return '';
    const filters=x.routes.map(r=>`<a class="origin-tag" data-guide href="${url({read:'themes',...roleArgs(r)})}">${routes[r]}</a>`).join('');
    if(!x.origins.length)return '<p class="guide-hint">仅见这条定义，未找到直接加入该立场的脚本。</p>';
    const lines=x.origins.map(({root,line,ig,caller,removed})=>{
      const source=caller?.root||root;
      const target=dataset.groups.find(g=>g.key===ig);
      const from=source.cat==='interest_groups'?'':source.name===source.key?esc(source.key):named(source);
      const title=`<span>${originTypes[source.cat]}${from?' · ':''}${from}${target?' · '+named(target):''}</span>`;
      const remove=removed.map(r=>{
        const old=byKey.get(r.key);
        return `<span>${old?link(old):esc(r.key)} ${sourceLink({...root,line:r.line},'移除 '+r.line)}</span>`;
      }).join('');
      const call=caller?sourceLink({...source,line:caller.line},'调用 '+caller.line):'';
      const journal=root.journalLine?sourceLink({...root,line:root.journalLine},'分裂的君主派 '+root.journalLine):'';
      return `<li>${title}<div>${journal}${call}${remove}${remove?icon('arrow',13):''}
        ${sourceLink({...root,line},(root.journalLine?'设置人物立场 ':'加入 ')+line)}</div></li>`;
    }).join('');
    return `<div class="origin-tags">${filters||esc(originLabels(x)[0])}</div>
      <details class="origin-record" ${x.origins.length<=3?'open':''}>
        <summary>${icon('right',14)}来源与替换 · ${x.origins.length} 处</summary>
        <ul>${lines}</ul></details>`;
  }
  function compactRole(x,label=roles[x.role]){
    const alike=names.get(x.name).filter(i=>i.role===x.role);
    if(alike.length===1)return label;
    if(x.variant)return label+' · '+x.variant;
    const gains=y=>y.effects.some(e=>e.action!=='remove_ideology');
    if(alike.length===2&&alike.filter(gains).length===1){
      return label+(gains(x)?' · 研究后':' · 原版');
    }
    return label+' '+(alike.indexOf(x)+1);
  }
  function research(list){
    const effects=list.flatMap(x=>x.effects.map(e=>({...e,owner:roles[x.role]})));
    if(!effects.length)return '';
    const technologies=[...new Map(effects.map(e=>[e.id,e])).values()];
    return `<div class="research">${technologies.map(tech=>{
      const related=effects.filter(e=>e.id===tech.id);
      return `<div>${icon('flask',15)}<span>研究${link(tech)}后，按脚本条件${list.length>1?'调整同名立场':tech.action==='remove_ideology'?'移除此立场':'赋予此立场'}。</span>
        ${related.map(e=>sourceLink(e,e.owner+(e.action==='remove_ideology'?'移除':'变更')+' · '+e.line)).join('')}</div>`;
    }).join('')}</div>`;
  }
  function sameLink(x){
    const variants=names.get(x.name);
    return variants.length>1?`<a class="link same-link" href="${url({read:'names',name:x.name})}" data-guide>${icon('scale',15)}同名对照 · ${variants.length}</a>`:'';
  }
  function bindingButton(x){
    if(x.role==='base')return '';
    return `<button class="bare bind-variant" data-bind-variant="${x.id}">${icon('link',14)}${bindingKey(x)?'修改绑定':'绑定基础'}</button>`;
  }
  function autoReason(x){
    const match=roleIndex.matches.get(x);
    if(!match?.owners.length)return x.role==='extra'?'缺少明确的集团替换来源':'不参与集团自动归类';
    if(match.base)return `法律组重合 ${match.best[0].shared.length} 组`;
    if(match.best.length)return `${match.best.length} 条基础立场重合数并列`;
    return '与所属集团的基础立场没有共同法律组';
  }
  function designLink(x){
    const base=x.role==='base'?x:variantBase(x);
    const group=roleIndex.matches.get(x)?.owners[0]?.key||base?.owners[0]||
      x.origins.find(o=>dataset.groups.some(g=>g.key===o.ig))?.ig;
    if(!group)return '';
    const args=x.role==='base'?{base:x.key}:{idea:x.key};
    return `<a class="link to-design" data-guide href="${url({read:'design',ig:group,...args})}">${icon('scale',14)}设计分析</a>`;
  }
  function bindingInfo(x){
    const base=variantBase(x);
    const source=manualBase(x)?'手动绑定':autoReason(x);
    return `${base?`<span>${source} · 基础 ${link(base)}</span>`:x.role==='extra'?`<span>${source}，独立列出</span>`:''}
      ${bindingButton(x)}${designLink(x)}`;
  }
  function editBinding(x){
    if(!x||x.role==='base')return;
    if(!meta.variantBindings||meta.variantsError){
      const message=meta.variantsError||'当前阅读器服务尚未载入绑定功能。请关闭原来的服务窗口，重新运行「启动阅读器.cmd」后再试。';
      pop('绑定基础意识形态',`<p>${esc(message)}</p>`);
      return;
    }
    const previous=bindingKey(x), currentBase=manualBase(x), automatic=automaticBase(x);
    const bases=dataset.items.filter(b=>b.role==='base');
    const groups=new Map(dataset.groups.map(g=>[g.key,g]));
    const owners=b=>b.owners.map(k=>groups.get(k)).filter(Boolean);
    const scores=new Map(bases.map(b=>[b,roleIndex.overlap(b,x).length]));
    const candidates=new Set(roleIndex.matches.get(x)?.scores.map(s=>s.base));
    bases.sort((a,b)=>Number(candidates.has(b))-Number(candidates.has(a))||scores.get(b)-scores.get(a));
    const fallback=automatic?`按法律组重合度归入 ${named(automatic)}`:`单独列出（${autoReason(x)}）`;
    const status=currentBase?'当前绑定到 '+named(currentBase):'原绑定目标已失效';
    const hint=previous?`${status}。解除后将${fallback}。`:`从 ${bases.length} 个集团基础中选择一个。当前${fallback}。`;
    const options=bases.map(b=>`<label title="${esc(b.key)}">
      <input type="radio" name="variant-base" value="${esc(b.key)}" ${previous===b.key?'checked':''}>
      ${pic(b.icon,'study-icon')||icon('book',24)}
      <span><b>${named(b)}</b><small>${owners(b).map(named).join('、')} · 重合 ${scores.get(b)} 组${automatic===b?' · 自动归类':''}</small></span>
    </label>`).join('');
    pop('绑定基础意识形态',`<div class="binding-source">
        ${pic(x.icon,'spectrum-icon')}<div><b>${named(x)}</b> ${roleTag(x)}<code>${esc(x.key)}</code></div>
      </div>
      <p>${hint}手动绑定优先，不修改脚本或法律态度。</p>
      <div class="input">${icon('search',16)}<input type="search" id="binding-query" aria-label="搜索集团基础意识形态" placeholder="搜索基础意识形态、利益集团或脚本键"></div>
      <div class="binding-options" role="radiogroup" aria-label="集团基础意识形态">${options}</div>
      <p id="binding-empty" hidden>没有匹配的集团基础意识形态。</p>
      <div class="binding-error" role="alert"></div>
      <div class="binding-actions">${previous?'<button class="bare" id="binding-remove">解除绑定</button>':''}
        <button class="btn" data-action="hidepop">取消</button>
        <button class="btn solid" id="binding-save" disabled>保存绑定</button>
      </div>`,'binding-editor');
    const search=$('#binding-query'), list=$('.binding-options'), save=$('#binding-save');
    const remove=$('#binding-remove'), error=$('.binding-error'), optionsList=$$('label',list);
    const selection=()=>$('label:not([hidden]) input:checked',list)?.value;
    function update(){
      const key=selection();
      save.disabled=!key||key===previous;
    }
    list.addEventListener('change',update);
    search.addEventListener('input',()=>{
      const q=search.value.trim().toLowerCase();
      optionsList.forEach((label,i)=>{
        const b=bases[i];
        label.hidden=!!q&&!matchesName(b,q)&&!owners(b).some(g=>matchesName(g,q));
      });
      $('#binding-empty').hidden=optionsList.some(label=>!label.hidden);
      list.scrollTop=0;
      update();
    });
    async function commit(value){
      const session=meta;
      save.disabled=true;
      if(remove)remove.disabled=true;
      list.inert=search.disabled=true;
      try{
        const response=await fetch('/api/variant',{method:'POST',headers:{'Content-Type':'application/json'},
          body:JSON.stringify({id:x.id,key:x.key,value,previous,v:session.signature})});
        const result=await response.json();
        if(!response.ok)throw new Error(result.error||'保存失败');
        if(session!==meta)return;
        meta.variantBindings=result.variantBindings;
      }catch(e){
        error.textContent=e.message;
        list.inert=search.disabled=false;
        if(remove)remove.disabled=false;
        update();
        return;
      }
      if(save.isConnected)popup.close();
      refreshBinding(x);
      if(!panel.open)toast(value?'已保存手动绑定':'已解除手动绑定');
    }
    save.addEventListener('click',()=>commit(selection()));
    remove?.addEventListener('click',()=>commit(''));
    $('input:checked',list)?.scrollIntoView({block:'nearest'});
    search.focus({preventScroll:true});
  }
  function refreshBinding(x){
    const parent=variantBase(x);
    if(parent)expandedBases.add(parent.key);
    const info=$('.binding-info',panel);
    if(info&&panel.open)info.innerHTML=bindingInfo(byId.get(+info.dataset.idea));
    if($('.design-study',view)){
      const params=paramsNow();
      if($('.design-study',view).dataset.idea===x.key)params.set('idea',x.key);
      $('.guide-view',view).innerHTML=designView(params);
      return;
    }
    if(!$('.spectrum-tools',view))return;
    const params=paramsNow(), row='#spectrum-'+x.id;
    const visible=$(row,view)?.getBoundingClientRect();
    const {scrollLeft=0,scrollTop=0}=$('.spectrum',view)||{};
    $('.guide-view',view).innerHTML=spectrumView(activeRole(params),params);
    $('.spectrum',view)?.scrollTo(scrollLeft,scrollTop);
    if(visible&&visible.bottom>0&&visible.top<innerHeight){
      const target=$(row,view);
      target?.scrollIntoView({block:'center',inline:'nearest'});
      if(target&&!panel.open)$('.bind-variant',target)?.focus({preventScroll:true});
    }
  }
  // A row represents one law group. Only explicit positions belong in the five columns.
  function spectrumView(role,params){
    const group=params.get('group'), selected=Object.hasOwn(dataset.topics,group)?group:'';
    const groups=selected?[dataset.topics[selected]]:Object.values(dataset.topics);
    const q=route.q.toLowerCase();
    const args={read:'spectrum',...(q?{q:route.q}:{})};
    const groupArgs=selected?{group:selected}:{};
    const lawMatches=new Set(q?Object.keys(dataset.laws).filter(k=>matchesName(dataset.laws[k],q)):[]);
    const matches=[], bases=new Map();
    const grouped=role==='all'||role==='base';
    const matchingBases=new Set();
    // Include the base as context when searching for a particular variant.
    if(q)for(const x of dataset.items){
      const parent=variantBase(x);
      if(parent&&matchesName(x,q)&&(!selected||dataset.topics[selected].laws.some(k=>x.positions[k])))matchingBases.add(parent);
    }
    for(const x of dataset.items){
      const parent=variantBase(x);
      const matchAll=!q||matchesIdea(x,q)||matchingBases.has(x)||(parent&&matchesName(parent,q));
      const rows=[];
      for(const g of groups){
        const laws=g.laws.filter(k=>x.positions[k]);
        if(!laws.length)continue;
        if(!matchAll&&!matchesName(g,q)&&!laws.some(k=>lawMatches.has(k)))continue;
        rows.push({g,laws});
      }
      if(!rows.length&&(selected||!matchAll||Object.keys(x.positions).length))continue;
      const entry={x,rows,parent,children:[],nested:grouped&&bases.has(parent)};
      matches.push(entry);
      if(x.role==='base')bases.set(x,entry);
      // The base may have no position on a law group where its variant does.
      if(entry.nested)bases.get(parent).children.push(entry);
    }
    function lawButton(x,k){
      const law=dataset.laws[k], [level,line]=x.positions[k];
      return `<button data-fid="${x.fid}" data-line="${line}" ${lawMatches.has(k)?'class="law-match"':''} title="${esc(law.key)} · ${spectrumLabels[level]} · 查看第 ${line} 行">
        ${pic(law.icon,'spectrum-law-icon')}${named(law)}</button>`;
    }
    const isOpen=x=>!!q||expandedBases.has(x.key);
    function variantControls({x,rows,children}){
      if(!children.length)return '';
      const shortcuts=rows.length>1?`<div class="variant-index">${children.map(({x:child})=>{
        const repeated=children.some(m=>m.x!==child&&m.x.name===child.name);
        return `<button data-jump-idea="${child.id}" title="${esc(child.key)}">
          <span>${named(child)}${repeated?`<small>${esc(compactRole(child))}</small>`:''}</span>${icon('down',13)}</button>`;
      }).join('')}</div>`:'';
      return `<button class="variant-toggle" data-variants="${x.id}" aria-expanded="${isOpen(x)}"
          aria-controls="${children.map(m=>'spectrum-'+m.x.id).join(' ')}">
          ${icon('right',14)}<span>${isOpen(x)?'收起':'展开'}</span> ${children.length} 个变体</button>${shortcuts}`;
    }
    function body(entry){
      const {x,rows,parent,children,nested}=entry;
      const relation=parent?`<button class="variant-parent" ${nested?`data-jump-idea="${parent.id}"`:`data-entry="${parent.id}"`}
          title="${nested?'回到基础条目':'查看基础条目'}">${named(parent)}的变体</button>`:'';
      const label=compactRole(x,x.role==='extra'&&!parent?'独立扩展':roles[x.role]);
      const heading=`<th scope="rowgroup" rowspan="${rows.length||1}">
        <div class="spectrum-identity">
          <button class="spectrum-idea" data-entry="${x.id}" title="${esc(x.key)}">
            ${pic(x.icon,'spectrum-icon')||icon('book',32)}
            <span><b>${named(x)}</b><small>${esc(label)}</small></span>
          </button>${variantControls(entry)}${relation}
          ${x.role==='extra'||bindingKey(x)?bindingButton(x):''}
        </div></th>`;
      const lines=rows.map(({g,laws},i)=>{
        const href=url({...args,...roleArgs(role),...(!selected?{group:g.key}:{})});
        const cells=levels.map(level=>`<td class="${level}">${laws.filter(k=>x.positions[k][0]===level)
          .map(k=>lawButton(x,k)).join('')}</td>`).join('');
        return `<tr>${i?'':heading}<th scope="row"><a href="${href}" title="${selected?'查看全部法律组':'只看此法律组'}">${named(g)}</a></th>${cells}</tr>`;
      }).join('')||`<tr>${heading}<td colspan="6" class="muted">未列出法律态度</td></tr>`;
      return `<tbody id="spectrum-${x.id}" ${nested?'class="spectrum-variant"':''} ${nested&&!isOpen(parent)?'hidden':''}>${lines}</tbody>`+
        children.map(body).join('');
    }
    const roots=matches.filter(m=>!m.nested&&inRole(m.x,role));
    const contents=roots.map(body).join('');
    const families=roots.filter(m=>m.children.length);
    return `<div class="spectrum-tools">
        ${roleFilter(role,matches.map(m=>m.x),{...args,...groupArgs})}
        ${families.length?`<button class="bare" id="variant-fold">${icon('updown',15)}<span>${families.every(m=>isOpen(m.x))?'收起':'展开'}全部变体</span></button>`:''}
        <label>法律组<select id="idea-group">${choice('','全部法律组',selected)}${groupedChoices(g=>choice(g.key,groupName(g),selected))}</select></label>
      </div>
      ${contents?`<div class="sheet spectrum">
        <table aria-label="意识形态对各组法律的立场">
          <thead><tr><th scope="col">意识形态</th><th scope="col">法律组</th>
            ${levels.map(k=>`<th scope="col" class="${k}">${spectrumLabels[k]}</th>`).join('')}</tr></thead>
          ${contents}
        </table>
      </div>`:'<p class="sheet empty">没有符合条件的立场。请更换关键词或筛选条件。</p>'}`;
  }

  function setVariants(button,open){
    const x=byId.get(+button.dataset.variants);
    if(open)expandedBases.add(x.key);else expandedBases.delete(x.key);
    button.setAttribute('aria-expanded',String(open));
    $('span',button).textContent=open?'收起':'展开';
    for(const id of button.getAttribute('aria-controls').split(' '))document.getElementById(id).hidden=!open;
  }
  document.addEventListener('click',e=>{
    const bind=e.target.closest('[data-bind-variant]');
    if(bind)return editBinding(byId.get(+bind.dataset.bindVariant));
    const jump=e.target.closest('[data-jump-idea]');
    if(jump){
      const target=$('#spectrum-'+jump.dataset.jumpIdea);
      target.scrollIntoView({block:'start',inline:'nearest'});
      $('.spectrum-idea',target).focus({preventScroll:true});
      return;
    }
    const toggle=e.target.closest('[data-variants]');
    if(toggle)setVariants(toggle,toggle.getAttribute('aria-expanded')==='false');
    else if(e.target.closest('#variant-fold')){
      const expand=!!$('.variant-toggle[aria-expanded=false]');
      for(const button of $$('.variant-toggle'))setVariants(button,expand);
    }else return;
    $('#variant-fold span').textContent=$('.variant-toggle[aria-expanded=false]')?'展开全部变体':'收起全部变体';
  });

  function axisLabel(axis){
    return [axis.left,axis.right].map(k=>nameText(k,dataset.laws[k].name)).join(' ↔ ');
  }
  function axisTitle(axis,side){
    return side==='same'?'两者同档':'偏向'+named(dataset.laws[axis[side]]);
  }
  function axisEvidence(x,axis){
    return [axis.left,axis.right].map(k=>nameText(k,dataset.laws[k].name)+' '+stances[x.positions[k][0]]).join('，');
  }
  function axesView(role,params){
    const axes=dataset.axes, keys=Object.keys(axes);
    if(!keys.length)return '<p class="empty">当前版本没有可比较的法律组。</p>';
    const x=keys.includes(params.get('x'))?params.get('x'):keys[0];
    const requested=params.get('y')||'distribution_of_power';
    const y=keys.includes(requested)&&requested!==x?requested:'none';
    const horizontal=axes[x], vertical=axes[y], sides=['left','same','right'];
    const focus=byKey.get(params.get('focus'));
    const candidates=dataset.items.filter(t=>t.axes[x]);
    const all=candidates.filter(t=>!vertical||t.axes[y]);
    const rows=all.filter(t=>inRole(t,role));
    const axisOptions=(selected,vertical)=>groupedChoices(g=>{
      const k=g.key.replace(/^lawgroup_/,'');
      if(!axes[k]||(vertical&&(k===x||!candidates.some(t=>t.axes[k]))))return '';
      return choice(k,groupName(g)+' · '+axisLabel(axes[k]),selected);
    });
    const options=axisOptions(x,false), verticalOptions=axisOptions(y,true);
    const args={read:'axes',x,y,...(focus?{focus:focus.key}:{})};
    function cell(col,row){
      const members=rows.filter(t=>t.axes[x]===col&&(!vertical||t.axes[y]===row));
      if(!members.length)return '<td class="empty-cell">—</td>';
      const index=members.indexOf(focus);
      if(index>0){
        members.splice(index,1);
        members.unshift(focus);
      }
      const stop=vertical?3:9;
      const chip=t=>{
        const info=[t.key,axisEvidence(t,horizontal),...(vertical?[axisEvidence(t,vertical)]:[])].join('\n');
        return `<button data-entry="${t.id}" title="${esc(info)}" class="axis-member ${t===focus?'featured':''}">
          ${pic(t.icon,'mini')}${named(t)}<small>${esc(compactRole(t))}</small></button>`;
      };
      return `<td><div class="axis-members">${members.slice(0,stop).map(chip).join('')}
        ${members.length>stop?`<details><summary><span>再看 ${members.length-stop} 条</span><span>收起</span> ${icon('down',14)}</summary>
          ${members.slice(stop).map(chip).join('')}</details>`:''}</div></td>`;
    }
    return `<div class="coordinate-options">
      <label>横轴 <select id="idea-axis-x">${options}</select></label>
      <label>纵轴 <select id="idea-axis-y">${choice('none','只看横轴',y)}${verticalOptions}</select></label>
      ${vertical?`<a class="bare" href="${url({...args,...roleArgs(role),x:y,y:x})}">${icon('switch',16)}交换</a>`:''}
      </div>
      ${roleFilter(role,all,args)}
      <div class="axis-instruction">
        <p>按脚本里的支持程度比较两项法律。偏向某项只说明它排得更高，两项都反对也有先后。缺少记录时不定位。</p>
        ${focus?`<span class="axis-example">${link(focus)} · ${rows.includes(focus)?'已用金色标出':'当前条件下无可比项'}</span>`:''}
      </div>
      ${rows.length?`<div class="sheet coordinate-scroll"><table class="coordinate-grid ${vertical?'':'one-axis'}">
        <thead><tr>${vertical?'<th scope="col">纵轴 ↑　横轴 →</th>':''}
          ${sides.map(side=>`<th scope="col">${axisTitle(horizontal,side)}</th>`).join('')}</tr></thead>
        <tbody>${(vertical?[...sides].reverse():['']).map(row=>`<tr>${vertical?`<th scope="row">${axisTitle(vertical,row)}</th>`:''}
          ${sides.map(col=>cell(col,row)).join('')}</tr>`).join('')}</tbody></table></div>`:
        '<p class="sheet empty">此筛选下没有同时写明所选法律态度的条目。试试只看横轴或切换归属。</p>'}
      <p class="guide-hint">同档表示两项态度相同，可能都支持、都反对，或都不在意。悬停查看具体态度，点击名称可查看这条立场在其他议题上的位置。</p>`;
  }
  function profile(x){
    const axes=Object.keys(x.axes);
    if(!axes.length)return `<p class="guide-hint">${Object.keys(x.positions).length?'没有足够的成对法律态度，暂不定位。':'没有单列法律态度，暂不定位。'}</p>`;
    return `<div class="axis-profile">
      <div class="subhead"><h4>在不同议题上的位置</h4><small>点击一行与其他立场比较</small></div>
      ${axes.map(k=>{
        const a=dataset.axes[k];
        return `<a data-guide href="${url({read:'axes',x:k,y:'none',focus:x.key})}">
          <b>${named({key:'lawgroup_'+k,name:a.name})}</b><span>${axisTitle(a,x.axes[k])}</span>
          <small>${esc(axisEvidence(x,a))}</small>${icon('right',14)}</a>`;
      }).join('')}</div>`;
  }
  // The running server may predate leaderRules. Read the same fields on demand,
  // following the trigger actually called by each ideology, including shared ones.
  async function readLeaderRules(items){
    const rules=Object.create(null);
    async function include(id){
      const {cat,key,fid,path,line,last,tree,links}=await api('entry',{id});
      const person=cat==='ideologies';
      if(person&&!tree.some(n=>n[0]==='interest_group_leader_weight'))return;
      const fields=person?tree.filter(([k])=>['interest_group_leader_trigger','country_trigger','interest_group_leader_weight'].includes(k)):tree;
      rules[key]={fid,path,line,last,tree:fields.map(n=>n[0]==='interest_group_leader_weight'?n.slice(0,5):n)};
      async function follow(nodes){
        for(const [k,,v,,,sub] of nodes){
          if(sub)await follow(sub);
          else if((v==='yes'||v==='no')&&!rules[k]&&links[k]?.cat==='scripted_triggers')await include(links[k].id);
        }
      }
      await follow(person?fields.find(n=>n[0]==='interest_group_leader_trigger')?.[5]||[]:fields);
    }
    for(const x of items)if(x.role==='person')await include(x.id);
    return rules;
  }
  // Only the group is known here. Keep an unresolved condition (null) distinct
  // from false so e.g. a law can admit a group through another branch of OR.
  const allOf=values=>values.includes(false)?false:values.includes(null)?null:true;
  const anyOf=values=>values.includes(true)?true:values.includes(null)?null:false;
  const inverse=value=>value===null?null:!value;
  function leaderMatch(nodes,group,rules,logic='AND',stack=[]){
    const values=nodes.map(([key,op,value,,,children])=>{
      if(key==='is_interest_group_type'&&group){
        const matches=group===value.split(':').at(-1);
        return op==='!='?!matches:matches;
      }
      if(key==='always')return value==='yes';
      if(['OR','AND','NOT','NOR','NAND'].includes(key)&&children)
        return leaderMatch(children,group,rules,key,stack);
      if(key==='trigger_if'&&children){
        const limit=children.find(n=>n[0]==='limit')?.[5]||[];
        return anyOf([inverse(leaderMatch(limit,group,rules,'AND',stack)),
          leaderMatch(children.filter(n=>n[0]!=='limit'),group,rules,'AND',stack)]);
      }
      if((value==='yes'||value==='no')&&Object.hasOwn(rules,key)&&!stack.includes(key)){
        const result=leaderMatch(rules[key].tree,group,rules,'AND',[...stack,key]);
        return value==='no'?inverse(result):result;
      }
      return null;
    });
    if(logic==='OR')return anyOf(values);
    if(logic==='NOR')return inverse(anyOf(values));
    if(logic==='NOT'||logic==='NAND')return inverse(allOf(values));
    return allOf(values);
  }
  async function loadLeaders(d){
    if(d.pools)return;
    const rules=d.leaderRules||await (d.leaderRequest??=readLeaderRules(d.items));
    if(dataset!==d||d.pools)return;
    d.pools=new Map(d.groups.map(g=>[g.key,[]]));
    for(const x of d.items){
      if(x.role!=='person'||!Object.hasOwn(rules,x.key))continue;
      const root=rules[x.key],field=k=>root.tree.find(n=>n[0]===k);
      const weight=field('interest_group_leader_weight'),trigger=field('interest_group_leader_trigger');
      if(!weight||weight[2]==='0')continue;
      const country=field('country_trigger'),national=leaderMatch(country?.[5]||[],null,rules);
      const groupRules=trigger?.[5]||[];
      const ref=n=>({fid:root.fid,path:root.path,line:n[3],last:n[4]});
      const called=groupRules.length===1&&Object.hasOwn(rules,groupRules[0][0])?rules[groupRules[0][0]]:null;
      const leader=x.leader={groups:[],weight:ref(weight),trigger:called||trigger&&ref(trigger),
        country:country?.[5]?.length?ref(country):null,tech:[]};
      for(const node of country?.[5]||[]){
        const negative=node[0]==='NOT'&&node[5]?.length===1;
        const [k,op,v]=negative?node[5][0]:node;
        if(k==='has_technology_researched'&&op==='=')leader.tech.push({key:v,negative});
      }
      for(const group of d.groups){
        const match=allOf([national,leaderMatch(groupRules,group.key,rules)]);
        if(match===false)continue;
        leader.groups.push(group);
        d.pools.get(group.key).push({x,conditional:match===null});
      }
    }
    delete d.leaderRequest;
    delete d.leaderRules;
  }
  const foldedPools=new Set();
  function leaderPool(group){
    const pool=dataset.pools.get(group.key);
    function candidate({x}){
      const twins=names.get(x.name).filter(i=>i.role==='person');
      let tag='';
      if(twins.length>1){
        const change=twins.flatMap(i=>i.effects).find(e=>e.action==='set_ideology');
        const gate=x.leader.tech[0];
        if(twins.length===2&&change&&gate&&x.leader.tech.length===1){
          tag=named({key:gate.key,name:change.name})+(gate.negative?'研究前':'研究后');
        }else tag=esc(x.variant||String(twins.indexOf(x)+1));
      }
      return `<button class="leader-choice" data-entry="${x.id}" title="${esc(x.key)}">
        ${pic(x.icon,'mini')}<span>${named(x)}${tag?`<small>${tag}</small>`:''}</span></button>`;
    }
    function section(conditional,title){
      const choices=pool.filter(item=>item.conditional===conditional);
      if(!choices.length)return '';
      return `<div class="leader-set${conditional?' conditional':''}"><h4>${title} <small>${choices.length}</small></h4>
        <div>${choices.map(candidate).join('')}</div></div>`;
    }
    return `<details class="leader-pool" data-pool="${esc(group.key)}" ${foldedPools.has(group.key)?'':'open'}>
      <summary>${icon('people',16)}<b>领袖意识形态候选池</b><span>${pool.length} 种</span>${icon('down',15)}</summary>
      ${section(false,'仅需符合集团条件')}${section(true,'还需其他条件')}
      ${pool.length?'':'<p class="guide-hint">未找到匹配的领袖意识形态。</p>'}
      </details>`;
  }
  function leaderDetails(x,entry){
    const info=x.leader;
    if(!info||paramsNow().get('read')!=='intro')return '';
    const hints=[];
    for(const {key,negative} of info.tech){
      const tech=entry.links[key];
      if(tech?.cat==='technologies')hints.push(`${negative?'要求尚未研究':'要求已研究'}${link(tech)}`);
    }
    // A group can occupy one branch of OR only if it holds (or lacks) another ideology.
    const trigger=info.trigger?.tree;
    if(trigger?.length===1&&trigger[0][0]==='OR'){
      for(const [op,,,,,branch] of trigger[0][5]||[]){
        if(op!=='AND'||branch?.length!==2)continue;
        const type=branch.find(n=>n[0]==='is_interest_group_type'&&n[1]==='=');
        const group=info.groups.find(g=>g.key===type?.[2]);
        const other=branch.find(n=>n!==type);
        const negative=other[0]==='NOT'&&other[5]?.length===1;
        const [k,comparison,v]=negative?other[5][0]:other;
        const required=byKey.get(v.split(':').at(-1));
        if(group&&k==='has_ideology'&&comparison==='='&&required)
          hints.push(`${named(group)}${negative?'不能已有':'须已有'}${link(required)}`);
      }
    }
    return `<section class="leader-detail">
      <div><b>领袖候选集团</b>${info.groups.map(g=>link(g,'',true)).join('')}</div>
      ${hints.length?`<div class="leader-hints">${hints.map(text=>`<span>${text}</span>`).join('')}</div>`:''}
      <div>${info.trigger?sourceLink(info.trigger,'集团条件'):''}${info.country?sourceLink(info.country,'国家条件'):''}
        ${sourceLink(info.weight,'抽取权重')}</div>
    </section>`;
  }
  function updatePools(){
    const label=$('#pool-fold span');
    if(label)label.textContent=$('.leader-pool[open]')?'收起全部候选池':'展开全部候选池';
  }
  document.addEventListener('toggle',e=>{
    const key=e.target.dataset?.pool;
    if(!key||!e.target.isConnected)return;
    if(e.target.open)foldedPools.delete(key);else foldedPools.add(key);
    updatePools();
  },true);
  document.addEventListener('click',e=>{
    if(!e.target.closest('#pool-fold'))return;
    const expand=!$('.leader-pool[open]');
    for(const pool of $$('.leader-pool'))pool.open=expand;
    updatePools();
  });
  function intro(){
    const groups=[...dataset.groups], count=dataset.items.filter(x=>x.role==='base').length;
    const leaders=dataset.items.filter(x=>x.leader?.groups.length).length;
    const first=groups.findIndex(g=>g.key==='ig_landowners');
    if(first>0)groups.unshift(...groups.splice(first,1));
    return `<div class="guide-intro intro-pools">
      <div>${icon('book',17)}${groups.length} 个集团共有 <b>${count}</b> 种基础立场，领袖有 <b>${leaders}</b> 种候选意识形态。
        <p>候选池按集团筛选，另有条件的立场还要看国家、科技、法律或集团现状。点名称查看立场、条件和抽取权重。</p></div>
      <button class="bare" id="pool-fold">${icon('updown',15)}<span>收起全部候选池</span></button></div>
    <div class="ig-grid">${groups.map(group=>`<section class="sheet ig-study">
      <div class="ig-heading">${pic(group.icon,'ig-icon')}${link(group)}
        <span>${group.base.length} 种基础立场</span><a class="link" href="${url({read:'design',ig:group.key})}">设计分析</a>${partyGuide.groupLink(group.key,'政党')}</div>
      ${group.base.map(k=>{
        const x=byKey.get(k);
        if(!x)return `<code>${esc(k)}</code>`;
        return `<button class="study-line" data-entry="${x.id}" title="${esc(x.key)}">
          ${pic(x.icon,'study-icon')||'<span></span>'}<b>${named(x)}</b>
          <span>${esc(x.note||topics.get(x.theme).name)}</span>${icon('right',14)}
        </button>`;
      }).join('')}${leaderPool(group)}</section>`).join('')}</div>
      <p class="guide-hint">基础立场旁的短句为阅读备注。领袖候选池只列出脚本允许的可能性，实际抽取还受权重和游戏进程影响。<a class="link" href="#compare?tag=${esc(tag)}">查看开局对照 ${icon('arrow',14)}</a></p>`;
  }
  // Design notes are editorial. Every count, comparison and source link comes from this scan.
  function designGuide(){
    const {disjoint,pairs,hits,singles}=roleIndex;
    const example=(ig,idea,text)=>`<a class="link" href="${url({read:'design',ig:'ig_'+ig,idea:'ideology_'+idea})}">${text}</a>`;
    return `<details class="design-guide"><summary>${icon('book',16)} 如何判断同一生态位？${icon('down',14)}</summary>
      <div><b>先看集团要维护什么</b><p>政治权力从哪里来，物质利益靠什么维持，希望怎样安排社会秩序？这三个问题是阅读线索。每个集团都有自己的分工。例如军队把建军扩张、行政财政和国内秩序分开考虑，知识分子和工会还共用废奴主义。</p>
      <b>再看谁负责同一个问题</b><p>把同一集团的基础立场两两比较，${pairs} 对中有 ${disjoint} 对没有共同法律组。下方可逐个查看它们的分工。</p>
      <div class="design-overview">${dataset.groups.map(g=>`<a href="${url({read:'design',ig:g.key,idea:'none'})}">
        <strong>${pic(g.icon,'mini')}${named(g)}</strong><span>${roleIndex.bases(g).map(b=>named(b)).join(' · ')}</span>${icon('right',14)}</a>`).join('')}</div>
      <b>用法律组找候选，用脚本验证</b><p>先根据移除和加入记录确定集团，优先采用集团激活时的替换。每个共同法律组计一次，支持和反对同样计入。只有重合数最高且唯一、大于零时才自动归类。没有明确替换集团的条目、人物和运动可手动绑定。</p>
      ${singles?`<p>本机脚本中，集团激活时同一执行段一删一增的基础立场替换去重后有 ${singles} 种。按集团内最大交集推断，${hits} 种与移除记录一致。多条同换时，议题可能转移，不能按顺序硬配。</p>`:''}
      <b>把同一份利益放入不同历史处境</b>
      <p>谁掌握政权会改变政策偏好。${example('devout','hindu_moralist','印度教卫道士')}希望设立国教。换到${example('devout','hindu_moralist_british_india','英属印度')}，国教可能使殖民当局的信仰占据优势。同样为了维护本教，他们就会支持政教完全分离。</p>
      <p>英属印度的实业家同时换了三条。${example('industrialists','colonialist','殖民主义')}负责生产和贸易，也接手了财阀主义的殖民机构。赋税则交给${example('industrialists','malthusian','马尔萨斯主义')}。切到${example('petty_bourgeoisie','modernizer','小市民的现代化主义')}，还能看到当地工商阶层如何反对盘剥经济。</p>
      <b>最后用实际改革检验</b>
      <p>想设计新立场，可以先写下集团最怕失去什么，再找能代表它的历史派别。选两项前后相继的改革，分别看谁会支持。以<a class="link" href="${url({read:'spectrum',role:'base',group:'lawgroup_land_reform'})}">土地改革</a>为例，实业家和乡村民众都反对农奴制，但前者偏好商品化农业，后者更想取得农民产权。</p>
      <small>集团问题和风味解读是基于 1.15.3 的阅读备注。归类只供对照，不改变脚本，也不推算游戏内的最终立场。</small></div>
    </details>`;
  }
  function designCases(g){
    return dataset.items.filter(x=>x.role!=='base'&&(
      roleIndex.matches.get(x)?.owners.includes(g)||manualBase(x)?.owners.includes(g.key)||
      x.role==='extra'&&x.origins.some(o=>o.ig===g.key)
    ));
  }
  function designSources(g,x){
    if(x.role!=='extra')return '';
    const origins=x.origins.filter(o=>o.ig===g.key||!o.ig&&o.root.key===g.key);
    const records=origins.length?origins:x.origins;
    if(!records.length)return '';
    const items=keys=>keys.map(k=>byKey.has(k)?link(byKey.get(k)):esc(k)).join('、');
    const lines=records.map(o=>{
      const {batch,root,line}=o, multi=batch.added.length>1||batch.removed.length>1;
      return `<li><span>${multi?'同段操作':batch.removed.length?'脚本替换':'仅追加'} ·
        ${batch.removed.length?items(batch.removed)+' → ':''}${items(batch.added)}</span>
        ${sourceLink({...root,line,last:line})}</li>`;
    });
    return `<ul class="design-sources">${lines[0]}</ul>${lines.length>1?`<details class="design-others">
      <summary>另有 ${lines.length-1} 处脚本</summary><ul class="design-sources">${lines.slice(1).join('')}</ul></details>`:''}`;
  }
  function designComparison(g,x,params){
    const options=roleIndex.bases(g);
    const parent=variantBase(x);
    if(parent&&!options.includes(parent))options.push(parent);
    const b=options.find(y=>y.key===params.get('compare'))||parent;
    const select=`<label>对照基础<select id="idea-compare">${!parent?choice('','选择一条基础立场',b?.key||''):''}
      ${options.map(y=>choice(y.key,groupName(y),b?.key)).join('')}</select></label>`;
    if(!b)return `<div class="design-options">${select}<small>这里的选择只用于比较。</small></div>`;
    const keys=[...new Set([...Object.keys(b.positions),...Object.keys(x.positions)])];
    const shared=keys.filter(k=>b.positions[k]&&x.positions[k]);
    const changed=shared.filter(k=>b.positions[k][0]!==x.positions[k][0]);
    const same=shared.length-changed.length;
    const different=keys.filter(k=>!b.positions[k]||!x.positions[k]);
    const distance=k=>Math.abs(levels.indexOf(b.positions[k][0])-levels.indexOf(x.positions[k][0]));
    changed.sort((a,b)=>distance(b)-distance(a));
    const all=params.get('all')==='1',diffs=[...changed,...different];
    const rows=all?[...diffs,...shared.filter(k=>b.positions[k][0]===x.positions[k][0])]:diffs;
    const item=k=>`<tr data-law="${esc(k)}"><th scope="row">${link(dataset.laws[k])}<small>${named(dataset.topics[dataset.laws[k].group])}</small></th>
      <td>${position(b,k)}</td><td>${position(x,k)}</td></tr>`;
    return `<div class="design-options">${select}
      <span>共同表态 <b>${shared.length}</b> 项，态度相同 <b>${same}</b> 项，态度改变 <b>${changed.length}</b> 项</span>
      <label class="tick"><input id="idea-compare-diffs" type="checkbox" ${all?'':'checked'}>仅看差异（${diffs.length}）</label></div>
      ${rows.length?`<table class="design-laws"><thead><tr><th scope="col">法律</th><th scope="col">${link(b)}</th><th scope="col">${link(x)}</th></tr></thead>
      <tbody>${rows.map(item).join('')}</tbody></table>`:'<p class="guide-hint">两条立场没有差异。</p>'}
      <p class="design-caption">仅一方表态的 ${different.length} 项也列为差异。“未列出”与明确中立分开处理。点态度可查看原文。</p>`;
  }
  function designView(params){
    if(!dataset.groups.length)return '<p class="empty">没有可比较的利益集团。</p>';
    const q=route.q.toLowerCase();
    const groups=dataset.groups.map(g=>{
      const list=designCases(g), notes=roleNotes.groups[g.key];
      const showAll=!q||matchesName(g,q)||notes?.interest.includes(q);
      const wanted=b=>matchesName(b,q)||notes?.questions[b.key]?.includes(q);
      const matching=roleIndex.bases(g).filter(wanted);
      const cases=showAll?list:list.filter(x=>matchesIdea(x,q)||roleNotes.variants[x.key]?.includes(q)||
          matching.includes(variantBase(x))||[...x.lawGroups].some(k=>matchesName(dataset.topics[k],q)));
      return {g,cases,show:showAll||matching.length||cases.length};
    }).filter(o=>o.show);
    if(!groups.length)return '<p class="empty">没有找到相关的集团或立场。<a class="link" href="'+url({read:'design'})+'">查看全部</a></p>';
    const {g,cases}=groups.find(o=>o.g.key===params.get('ig'))||groups.find(o=>o.g.key==='ig_landowners')||groups[0];
    const notes=roleNotes.groups[g.key], bases=roleIndex.bases(g);
    const requested=params.get('idea'), focus=params.get('base');
    const explicit=byKey.get(requested);
    if(!q&&explicit&&explicit.role!=='base'&&!cases.includes(explicit))cases.push(explicit);
    const preferred=['ideology_junker_paternalistic','ideology_colonialist','ideology_ibadi_imamate','ideology_modernizer'];
    function selectCase(){
      if(requested==='none')return null;
      if(focus&&bases.some(b=>b.key===focus))return cases.find(y=>variantBase(y)?.key===focus);
      return cases.find(y=>y.key===requested)||cases.find(y=>preferred.includes(y.key))||
        cases.find(y=>y.origins.some(o=>o.root.key===g.key&&o.removed.length))||cases[0];
    }
    const x=selectCase();
    const display=y=>groupName(y)+(names.get(y.name).length>1?' · '+compactRole(y):'');
    const auto=x&&automaticBase(x), manual=x&&manualBase(x);
    const covered=new Set(bases.flatMap(b=>[...b.lawGroups]));
    const chip=(k,state='')=>`<a class="design-chip ${state}" href="${url({read:'spectrum',group:k})}">${named(dataset.topics[k])}</a>`;
    const added=x?[...x.lawGroups].filter(k=>!covered.has(k)):[];
    const row=b=>{
      const count=x?roleIndex.overlap(b,x).length:b.lawGroups.size;
      return `<div class="design-row ${(x?auto===b:b.key===focus)?'selected':''}" data-base="${esc(b.key)}">
        <div class="design-question">${pic(b.icon,'study-icon')}<div>${link(b)}
          <p>${esc(notes?.questions[b.key]||b.note||topics.get(b.theme).question)}</p></div></div>
        <div class="design-chips">${[...b.lawGroups].map(k=>chip(k,x?.lawGroups.has(k)?'shared':'')).join('')}</div>
        <span class="design-count">${x?'重合 ':''}<b>${count}</b> 组</span></div>`;
    };
    return `<div class="design-study" data-idea="${esc(x?.key)}">
      <div class="design-picker"><label>利益集团<select id="idea-ig">${groups.map(o=>choice(o.g.key,groupName(o.g),g.key)).join('')}</select></label>
        <label>新立场<select id="idea-variant">${choice('none','只看基础分工',x?.key||'none')}${cases.map(y=>choice(y.key,display(y),x?.key)).join('')}</select></label>
        ${designGuide()}</div>
      <section class="sheet design-roles">
        <div class="design-lead">${pic(g.icon,'ig-icon')}<h2>${link(g)}</h2><p>${esc(notes?.interest||'查看各基础立场直接涉及的法律组。')}</p></div>
        ${x?`<div class="design-legend"><span class="shared">与新立场重合</span><span>仅基础立场涉及</span><span class="added">集团新涉及</span></div>`:''}
        ${bases.map(row).join('')}
        ${added.length?`<div class="design-row"><b>集团新涉及的法律组</b><div class="design-chips">${added.map(k=>chip(k,'added')).join('')}</div><span class="design-count">新增 <b>${added.length}</b> 组</span></div>`:''}
      </section>
      ${x?`<section class="sheet design-case">
        <div class="design-result">${pic(x.icon,'ig-icon')}<h2>${link(x)}</h2>
          <span class="design-verdict">${auto?`自动归入 ${link(auto)} · ${autoReason(x)}`:`${autoReason(x)}${manual?'':'，单独列出'}`}</span>
          ${manual?`<span class="design-manual">手动绑定优先 · ${link(manual)}</span>`:''}${bindingButton(x)}
        </div>
        ${roleNotes.variants[x.key]?`<p class="design-note"><b>风味解读</b>${esc(roleNotes.variants[x.key])}</p>`:''}
        ${designSources(g,x)}
        <div class="design-comparison">${designComparison(g,x,params)}</div>
      </section>`:''}
    </div>`;
  }
  function roleFilter(active,rows,params){
    const parent=Object.hasOwn(routes,active)?'extra':active;
    const main=`<div class="role-filter" aria-label="按归属筛选">${['all',...roleOrder].map(r=>{
      const count=r==='all'?rows.length:rows.filter(x=>x.role===r).length;
      if(!count&&r!=='all'&&parent!==r)return '';
      return `<a href="${url({...params,role:r})}" class="${r===parent?'on':''}">${roles[r]||'全部'} <span>${count}</span></a>`;
    }).join('')}</div>`;
    if(parent!=='extra')return main;
    const other=new Map();
    if(active==='extra')for(const x of rows){
      if(x.role!=='extra'||x.routes.length)continue;
      const label=originLabels(x)[0];
      if(!other.has(label))other.set(label,[]);
      other.get(label).push(x);
    }
    const residual=other.size?`<details class="origin-other">
      <summary>${[...other].map(([label,list])=>esc(label)+' '+list.length+' 条').join(' · ')}</summary>
      ${[...other].map(([label,list])=>`<div><small>${esc(label)}</small>${list.map(x=>link(x,'',true)).join('')}</div>`).join('')}
      </details>`:'';
    return main+`<div class="origin-filter"><div class="role-filter" aria-label="按授予和替换来源筛选">
      ${['extra',...Object.keys(routes)].map(r=>{
        const count=rows.filter(x=>inRole(x,r)).length;
        return `<a data-via="${r}" href="${url({...params,...roleArgs(r)})}" class="${r===active?'on':''}">
          ${routes[r]||'全部扩展'} <span>${count}${r==='july'?' 人物':''}</span></a>`;
      }).join('')}</div>
      <p>${routeTips[active]||'同一立场可有多种来源。七月王朝的三种立场属于人物，不计入集团扩展总数。'}</p>${residual}</div>`;
  }
  function example(x){
    const entries=Object.entries(x.positions).sort((a,b)=>levels.indexOf(a[1][0])-levels.indexOf(b[1][0]));
    const pair=[];
    if(entries.length&&levels.indexOf(entries[0][1][0])<2)pair.push(entries[0]);
    if(entries.length&&levels.indexOf(entries.at(-1)[1][0])>2)pair.push(entries.at(-1));
    if(!pair.length)return x.note?esc(x.note):'未列出明确倾向';
    return pair.map(([k,[v]])=>`<span class="${v.includes('disapprove')?'neg':'pos'}">${esc(stances[v])}${named(dataset.laws[k])}</span>`).join('<i></i>');
  }
  function ideaRow(x){
    return `<div class="idea-row"><button class="idea-item" data-entry="${x.id}">
      ${pic(x.icon,'study-icon')||'<span></span>'}
      <span class="idea-name"><b>${named(x)}</b><code>${esc(x.key)}</code>
        ${originLabels(x).map(label=>`<small class="origin-label">${esc(label)}</small>`).join('')}${dlcLabels(x.dlc)}</span>${roleTag(x)}
      <span class="idea-example">${example(x)}</span></button>${sameLink(x)}</div>`;
  }
  function matchesName(x,q){
    return [x.name,personalName(x.loc||x.key),x.english,x.key].some(t=>t?.toLowerCase().includes(q));
  }
  function matchesIdea(x,q){
    return matchesName(x,q)||[x.note,x.filename,topics.get(x.theme).name,
      ...originSearch(x),...x.dlc.flatMap(d=>[d.name,d.pack])]
      .some(t=>t.toLowerCase().includes(q));
  }
  function themes(role,filter){
    const q=filter.toLowerCase();
    const matches=dataset.items.filter(x=>matchesIdea(x,q));
    const sections=dataset.themes.map(t=>{
      const rows=matches.filter(x=>x.theme===t.key&&inRole(x,role));
      if(!rows.length)return '';
      rows.sort((a,b)=>a.name.localeCompare(b.name,'zh-CN'));
      return `<details class="theme-block" ${q||Object.hasOwn(routes,role)?'open':''}><summary>${icon('right',16)}
        <b>${esc(t.name)}</b><span>${esc(t.question)}</span><small>${rows.length} 条</small></summary>
        <div class="theme-body">${rows.map(ideaRow).join('')}</div></details>`;
    }).join('');
    return `${roleFilter(role,matches,{read:'themes',q:filter})}
      ${role==='extra'||Object.hasOwn(routes,role)?'':'<p class="guide-hint">按议题查找立场，选「集团扩展」可再按替换方式和事件线筛选。</p>'}
      <div class="sheet themes">${sections||'<div class="empty">没有匹配的意识形态。请换个关键词或选择全部归属。</div>'}</div>`;
  }
  const openGroups=new Set();
  const lawTotals=()=>`${lawSections.length} 类 · ${Object.keys(dataset.topics).length} 个法律组 · ${Object.keys(dataset.laws).length} 项法律`;
  function lawCatalog(guide){
    const icons={POWER_STRUCTURE:'crown',ECONOMY:'factory',HUMAN_RIGHTS:'people'};
    function member(key){
      const law=dataset.laws[key], parent=dataset.laws[law.parent];
      const title=`${pic(law.icon,'study-icon')}<span>${named(law)}${parent?`<small>母法　${named(parent)}</small>`:''}</span>`;
      const href=url({read:'laws',law:key});
      return `<div class="law-member" data-law="${esc(key)}">${guide?
        `<a class="law-title" href="${href}">${title}</a>${link(law,'law-action',false,'脚本')}`:
        `<button class="law-title" ${refAttr(law)} title="${esc(key)}">${title}</button><a class="link law-action" href="${href}">看立场</a>`}
        </div>`;
    }
    function group(g){
      const axis=g.key.replace(/^lawgroup_/,'');
      return `<details data-law-group="${esc(g.key)}" ${openGroups.has(g.key)?'open':''}>
        <summary><b>${named(g)}</b><small>${g.laws.length} 项</small>${icon('down',15)}</summary>
        <div class="law-tools">
          ${g.id?link(g,'',false,'法律组脚本'):''}
          <a class="link" href="${url({read:'spectrum',group:g.key})}">查看立场光谱</a>
          ${dataset.axes[axis]?`<a class="link" href="${url({read:'axes',x:axis,y:'none'})}">${icon('scale',14)}在坐标中看</a>`:''}
        </div>
        ${g.laws.map(member).join('')}
        </details>`;
    }
    return `<div class="law-index-tools">
      <span>${guide?'展开法律组，点选法律查看各立场的态度。':'展开法律组，点名称读脚本，点「看立场」查支持者和反对者。'}</span>
      <button class="bare" id="law-fold">${icon('updown',15)}<span>展开全部</span></button>
      </div><div class="law-index">${lawSections.map(({key,name,groups})=>
        `<section class="sheet law-section" data-category="${esc(key)}">
          <h2>${icon(icons[key]||'law',21)}${esc(name)}<small>${groups.length} 组 · ${groups.reduce((n,g)=>n+g.laws.length,0)} 项</small></h2>
          ${groups.map(group).join('')}</section>`).join('')}</div>`;
  }
  function updateFold(){
    const label=$('#law-fold span');
    if(label)label.textContent=$('.law-index details:not([open])')?'展开全部':'收起全部';
  }
  document.addEventListener('toggle',e=>{
    const key=e.target.dataset?.lawGroup;
    if(!key||!e.target.isConnected)return;
    if(e.target.open)openGroups.add(key);else openGroups.delete(key);
    updateFold();
  },true);
  document.addEventListener('click',e=>{
    if(!e.target.closest('#law-fold'))return;
    const expand=!!$('.law-index details:not([open])');
    for(const group of $$('.law-index details'))group.open=expand;
    updateFold();
  });
  function lawView(role,params){
    const law=params.get('law');
    if(!Object.hasOwn(dataset.laws,law))return lawCatalog(true);
    const item=dataset.laws[law], group=item.group, t=dataset.topics[group];
    const options=groupedChoices(g=>g.laws.length?choice(g.key,groupName(g),group):'');
    const parent=dataset.laws[item.parent];
    const fromParent=parent&&!dataset.items.some(x=>x.positions[law]);
    const basis=fromParent?parent.key:law;
    const all=dataset.items.filter(x=>x.positions[basis]);
    const filtered=all.filter(x=>inRole(x,role));
    const rows=levels.map(level=>{
      const ideas=filtered.filter(x=>x.positions[basis][0]===level);
      if(!ideas.length)return '';
      return `<section class="law-band">
        <div><span class="stance ${level}">${esc(stances[level])}</span> <small>${ideas.length}</small></div>
        <div class="band-items">${ideas.map(x=>`<button data-entry="${x.id}" title="${esc(x.key)}">
          ${pic(x.icon,'mini')}${named(x)}<small>${esc(compactRole(x))}</small></button>`).join('')}</div></section>`;
    }).join('');
    return `<div class="choose-line law-choice">
      <a class="link" href="${url({read:'laws'})}">${icon('back',15)}全部法律组</a>
      <label>${esc(dataset.lawCategories[t.category])}<select id="idea-topic" aria-label="法律组">${options}</select></label>
      <label>法律 <select id="idea-law">${t.laws.map(k=>choice(k,nameText(k,dataset.laws[k].name),law)).join('')}</select></label>
      ${link(item,'',false,'阅读法律脚本')}</div>
      ${fromParent?`<p class="guide-hint law-parent">${named(item)} 没有单列态度。下方展示其母法 ${link(parent)} 的立场。</p>`:''}
      ${roleFilter(role,all,{read:'laws',law})}
      <div class="sheet">${rows||`<div class="empty">${all.length?'当前筛选下没有明确表态的立场。':'意识形态脚本没有对这项法律单独表态。'}</div>`}</div>
      <p class="guide-hint">仅列出脚本直接写明的立场。“不在意”也是一条明确记录。实际集团还可能有其他意识形态或领袖影响。</p>`;
  }
  function position(x,key){
    const pos=x.positions[key];
    if(!pos)return '<span class="unspecified">未列出</span>';
    const [level,line]=pos;
    return `<button data-fid="${x.fid}" data-line="${line}" class="stance ${level}" title="查看第 ${line} 行">${esc(stances[level])}</button>`;
  }
  function namesView(params){
    if(!repeated.length)return '<div class="empty">没有同名条目。</div>';
    const selected=[params.get('name'),byKey.get('ideology_pro_slavery_colonial')?.name,repeated[0]].find(n=>repeated.includes(n));
    const list=names.get(selected);
    const showAll=params.get('all')==='1';
    const laws=[...new Set(list.flatMap(x=>Object.keys(x.positions)))];
    const diffs=laws.filter(k=>new Set(list.map(x=>x.positions[k]?.[0])).size>1);
    const rows=showAll?laws:diffs;
    return `<div class="choose-line"><label>同名条目 <select id="idea-name">${repeated.map(n=>choice(n,n+'  ·  '+names.get(n).length+' 条',selected)).join('')}</select></label>
      <label class="tick"><input type="checkbox" id="idea-diffs" ${showAll?'':'checked'}>仅看差异（${diffs.length} / ${laws.length}）</label></div>
      ${research(list)}
      <div class="sheet table-scroll"><table class="idea-matrix"><thead><tr><th>法律</th>${list.map(x=>`<th><button title="${esc(x.key)}" data-entry="${x.id}">
        ${pic(x.icon,'study-icon')}<b>${esc(compactRole(x))}</b>
        <span class="variant-name">${named(x)}</span>
        <code>${esc(x.key.replace(/^ideology_/,'' )).replaceAll('_','_<wbr>')}</code></button></th>`).join('')}</tr></thead>
        <tbody>${rows.map(k=>`<tr><th>${link(dataset.laws[k])}</th>${list.map(x=>`<td>${position(x,k)}</td>`).join('')}</tr>`).join('')}</tbody></table>
        ${!rows.length?'<p class="empty">这些条目直接列出的法律态度相同，触发条件和使用对象仍可能不同。</p>':''}</div>
      <p class="guide-hint">同名按游戏中文名匹配。点击列标题查看条目，点击态度跳到脚本原文。“未列出”表示该条目没有直接写明这项法律。</p>`;
  }

  function positionBlocks(x){
    return Object.entries(dataset.topics).map(([group,t])=>{
      const laws=t.laws.filter(k=>x.positions[k]).sort((a,b)=>levels.indexOf(x.positions[a][0])-levels.indexOf(x.positions[b][0]));
      if(!laws.length)return '';
      return `<section class="position-block"><h4>${named({key:group,name:t.name})}</h4>
        <div>${laws.map(k=>`<div class="position-pair">${link(dataset.laws[k])}${position(x,k)}</div>`).join('')}</div></section>`;
    }).join('');
  }
  function detail(entry){
    const x=byId.get(entry.id);
    const theme=topics.get(x.theme);
    const blocks=positionBlocks(x);
    const belongs=x.owners.map(k=>link(dataset.groups.find(g=>g.key===k),'',true)).join('');
    return `<div class="idea-detail">
      <div class="idea-meta">${roleTag(x)}${belongs}
        ${x.role==='base'?designLink(x):`<span class="binding-info" data-idea="${x.id}">${bindingInfo(x)}</span>`}${sameLink(x)}</div>
      ${leaderDetails(x,entry)}
      ${originDetails(x)}
      <div class="idea-note"><span>阅读备注</span>
        <p>${esc(x.note||theme.question)}</p>
        <a data-guide href="${url({read:'themes',q:theme.name})}">${esc(theme.name)} ${icon('arrow',14)}</a></div>
      ${entry.desc?`<div class="idea-description"><small>游戏原文</small><p>${rich(entry.desc.text)}</p></div>`:''}
      ${research([x])}
      ${profile(x)}
      ${blocks?`<div class="subhead"><h4>法律态度 · ${Object.keys(x.positions).length}</h4><small>点击态度查看来源</small></div>
        <div class="position-grid">${blocks}</div>`:'<p class="guide-hint">这个定义没有直接列出法律立场。</p>'}
    </div>`;
  }
  function paramsNow(){return new URLSearchParams(location.hash.split('?')[1])}
  function activeRole(params){
    const parent=Object.hasOwn(roles,params.get('role'))?params.get('role'):'all';
    return parent==='extra'&&Object.hasOwn(routes,params.get('via'))?params.get('via'):parent;
  }
  async function show(seq){
    if(!dataset)view.innerHTML=loading('正在整理意识形态与法律立场…');
    await load();
    if(seq!==requestID)return;
    const params=paramsNow();
    if(route.cat==='laws'||route.cat==='law_groups'){
      query.placeholder='搜索'+catName(route.cat)+'名称、英文或脚本键';
      view.innerHTML=`<section class="hero compact"><div class="headline"><h1>${esc(catName(route.cat))}</h1><code>${route.cat}</code></div>
        <p>${lawTotals()}</p></section>
        <div class="guide-bar"><div class="tabs"><a class="selected" href="#browse?cat=${route.cat}">按游戏分组</a>
          <a href="${url({read:'laws'})}">查看意识形态立场</a></div>
          <a class="bare" href="#browse?cat=${route.cat}&flat=1">${icon('code',15)}脚本列表</a></div>
        ${lawCatalog(false)}`;
      updateFold();return;
    }
    const tab=Object.hasOwn(tabs,params.get('read'))?params.get('read'):'spectrum';
    if(tab==='intro'){
      await loadLeaders(dataset);
      if(seq!==requestID)return;
    }
    const role=activeRole(params);
    const pages={spectrum:()=>spectrumView(role,params),design:()=>designView(params),axes:()=>axesView(role,params),intro,
      themes:()=>themes(role,route.q), laws:()=>lawView(role,params), names:()=>namesView(params)};
    query.placeholder=tab==='spectrum'?'搜索意识形态、法律组、法律或 DLC':'搜索意识形态、DLC 或阅读备注';
    if(tab==='design')query.placeholder='搜索集团、立场、法律组或风味解读';
    view.innerHTML=`<section class="hero compact"><div class="headline"><h1>意识形态</h1><code>ideologies</code></div>
      <p>${dataset.items.length} 条脚本定义 · ${tab==='laws'?lawTotals():tab==='spectrum'?
        `${Object.keys(dataset.topics).length} 个法律组 · 只列明确表态的法律。<span class="spectrum-swipe">左右滑动查看五档立场，</span>点法律名查看原文。`:
        tab==='design'?`${dataset.groups.length} 个集团 · ${dataset.items.filter(x=>x.role==='base').length} 种基础立场 · 比较各集团的利益诉求、议题分工和风味替换`:
        tab==='axes'?`${Object.keys(dataset.axes).length} 条可选坐标轴`:
        `${names.size} 个中文名称 · ${repeated.length} 组同名条目`}</p></section>
      <div class="guide-bar"><div class="tabs">${Object.entries(tabs).map(([k,label])=>
        `<a class="${tab===k?'selected':''}" href="${url({read:k})}">${label}</a>`).join('')}</div>
        <a class="bare" href="${url({flat:1,q:route.q})}">${icon('code',15)}脚本列表</a>
      </div>
      <section class="guide-view">${pages[tab]()}</section>`;
    if(tab==='intro')updatePools();
    if(tab==='laws')updateFold();
  }
  document.addEventListener('change',e=>{
    const el=e.target;
    if(!el.id.startsWith('idea-'))return;
    const args=Object.fromEntries(paramsNow());
    if(['idea-ig','idea-variant','idea-compare','idea-compare-diffs'].includes(el.id)){
      const next={cat:'ideologies',read:'design',ig:$('#idea-ig').value,...(route.q?{q:route.q}:{})};
      if(el.id!=='idea-ig')next.idea=$('#idea-variant').value;
      if(el.id.startsWith('idea-compare')){
        next.compare=$('#idea-compare').value;
        if($('#idea-compare-diffs')&&!$('#idea-compare-diffs').checked)next.all=1;
        // Keep the law table in view when changing a comparison on a phone.
        const group=dataset.groups.find(g=>g.key===next.ig);
        history.replaceState(null,'',url(next));
        $('.design-comparison',view).innerHTML=designComparison(group,byKey.get(next.idea),paramsNow());
        $('#'+el.id)?.focus({preventScroll:true});
        return;
      }
      return navigate('browse',next);
    }
    if(el.id==='idea-group'){
      if(el.value)args.group=el.value;else delete args.group;
    }
    if(el.id==='idea-axis-x'||el.id==='idea-axis-y'){
      const x=$('#idea-axis-x').value;
      let y=$('#idea-axis-y').value;
      if(!dataset.items.some(t=>t.axes[x]&&t.axes[y])||x===y)y='none';
      return navigate('browse',{cat:'ideologies',read:'axes',x,y,
        ...(byKey.has(args.focus)?{focus:args.focus}:{}),...(args.role?{role:args.role,via:args.via||''}:{})});
    }
    if(el.id==='idea-topic'){
      const laws=dataset.topics[el.value].laws;
      args.law=laws.find(k=>dataset.items.some(x=>x.positions[k]))||laws[0];
    }
    if(el.id==='idea-law')args.law=el.value;
    if(el.id==='idea-name')args.name=el.value;
    if(el.id==='idea-diffs')args.all=el.checked?0:1;
    navigate('browse',args);
  });
  document.addEventListener('click',e=>{
    if(e.target.closest('a[data-guide]')&&panel.open)panel.close();
  });
  // A movement's initial core ideology uses the same explicit law entries as the spectrum.
  function positions(){return {byKey,laws:dataset.laws,topics:dataset.topics,levels,position,positionBlocks}}
  return {show,load,reset,detail,positions,has:id=>!!dataset&&byId.has(id)};
})();

// Reading notes for 1.15.3. Neither these labels nor their order determine variant matches.
const roleNotes={
  groups:{
    ig_landowners:{
      interest:'地主靠土地取得财富和地位。他们既要参与治国，也要维持田庄里的等级和家中的父权。',
      questions:{
        ideology_paternalistic:'谁有资格治理国家？',
        ideology_hierarchic:'谁种地，谁服役，谁交税？',
        ideology_patriarchal:'谁掌管家庭，谁能公开发言？'
      }
    },
    ig_industrialists:{
      interest:'实业家希望把财富转化为政治影响力，争取有利的生产和贸易条件，并限制自己承担的社会开支。',
      questions:{
        ideology_plutocratic:'财富能换来多少政治权力？',
        ideology_laissez_faire:'怎样组织生产和贸易最有利？',
        ideology_individualist:'教育、医疗和养老由谁付钱？'
      }
    },
    ig_rural_folk:{
      interest:'乡村民众希望保住自己的耕地和村社自治，也担心外来商品与人口改变本地生计。',
      questions:{
        ideology_agrarian:'土地归谁，农业税负有多重？',
        ideology_particularist:'谁能进村征兵和执法？',
        ideology_isolationist:'对外来商品和人口开放到哪一步？'
      }
    },
    ig_petty_bourgeoisie:{
      interest:'小市民希望凭自身能力取得政治地位，同时维护本地人的就业机会和财产安全。',
      questions:{
        ideology_reactionary:'哪些人算自己人？',
        ideology_meritocratic:'凭什么资格参政和任职？',
        ideology_patriotic:'谁来保护财产和公共秩序？'
      }
    },
    ig_armed_forces:{
      interest:'军队既关心如何招兵和对外用兵，也需要国家有税可收、有官可用，并争取在国内维持秩序的权力。',
      questions:{
        ideology_jingoist:'如何建军和对外扩张？',
        ideology_loyalist:'国家靠谁行政，向谁征税？',
        ideology_militarist:'为维护秩序可以动用多大强制力？'
      }
    },
    ig_devout:{
      interest:'宗教团体通过办学和行医参与公共生活，也希望信仰能为政权提供权威、为家庭规定伦理。',
      questions:{
        ideology_pious:'学校和医院归谁办？',
        ideology_moralist:'宗教如何为统治者提供权威？',
        ideology_patriarchal:'如何维护传统家庭伦理和言论规范？'
      }
    },
    ig_intelligentsia:{
      interest:'知识分子强调个人自由、世俗教育和代议政治，也把人身自由的原则用在农奴制和奴隶制上。',
      questions:{
        ideology_liberal:'国家能在多大程度上限制个人自由？',
        ideology_anti_clerical:'教会能否主导学校和公共事务？',
        ideology_constitutionalist:'政府如何产生，谁有选票？',
        ideology_anti_slavery:'个人能否被他人占有或束缚在土地上？'
      }
    },
    ig_trade_unions:{
      interest:'工会希望打破身份壁垒，让劳动者能参与决策、分享生产收益，也反对剥夺劳动者人身自由的制度。',
      questions:{
        ideology_egalitarian:'如何让不同出身的人都能读书和发言？',
        ideology_populist:'工人如何参与国家和工厂的决策？',
        ideology_proletarian:'劳动成果怎样分配，风险由谁承担？',
        ideology_anti_slavery:'劳动者能否摆脱奴役和人身依附？'
      }
    }
  },
  variants:{
    // Landowners
    ideology_junker_paternalistic:'普鲁士容克既是地主，也能通过军队和官署参与治理。他们仍拥护君主和地产投票，同时欢迎军事官僚与任命官僚。',
    ideology_scholar_paternalistic:'大清士绅把辅佐君主的资格寄托在学识和选任上。君主制仍受拥护，官职世袭却从支持变为反对。',
    ideology_magnatial:'在英国和波兰的贵族传统中，地主可以借议会分享权力。他们坚决支持地产投票，对独裁制则保持中立。',
    ideology_moderantist:'西班牙温和派希望君主与有产者主导的议院合作。地产投票和寡头制都很受欢迎，自由贸易也能得到支持。',
    ideology_carlist_ig:'卡洛斯派把君主和国教看作传统秩序的根基。他们连地产投票也反对，和同样拥护君主的温和派分道扬镳。',
    ideology_republican_paternalistic:'共和制也能让土地精英掌权。地主可以接受总统共和制，同时坚持把选举权留给有地产的人。',
    ideology_papal_paternalistic:'教宗国的贵族依靠圣座维持地位。神权制排到君主制之前，地产投票和世袭官僚仍受支持。',
    ideology_russian_patriarchal:'俄国地主对有产妇女从反对转为中立，仍坚决反对妇女选举权。财产权与参政权在这里分开处理。',
    ideology_japan_paternalistic:'日本地主更看重集中权威，对地产投票的支持减弱。贸易政策则交给一同加入的幕藩体制派。',
    ideology_japan_hierarchic:'幕藩体制派把维护江户等级延伸到对外贸易。他们保留原有的田赋和土地立场，又坚决反对自由贸易。',

    // Industrialists and the colonial administration
    ideology_interventionist:'日本实业家寄望国家扶持本土工业，因而更偏好经济干预和贸易保护。对劳动者权益的态度仍与自由放任派一致。',
    ideology_colonialist:'殖民资本靠输出原料获利，自由贸易和限制当地工业可以同时符合它的利益。对盘剥经济的态度由坚决反对转为坚决支持。',
    ideology_enclavist:'财产投票也可能让富有的当地人掌权。东印度公司的统治者更偏好封闭的寡头统治，依靠任命官僚和警察维持权力。',
    ideology_malthusian:'马尔萨斯主义用人口增长解释扩大救济的风险。它延续对私营医疗的偏好和对养老金的反对，还接手了赋税问题。',

    // Rural Folk, Petite Bourgeoisie and Armed Forces
    ideology_agrarian_jeffersonian:'杰斐逊主义把自耕农视为共和国的基础。农民既要有自己的耕地，也要有自己的选票。',
    ideology_cartist:'葡萄牙宪章派重视稳定和有限参政。相比优绩主义，他们更愿让少数人治理国家，也更支持任命官僚。',
    ideology_sovereignist:'英属印度的本地有产者希望约束殖民当局。他们支持地方警察和言论保护，同时主张管制移民。',
    ideology_modernizer:'英属印度的小市民还代表本地工商阶层。反对盘剥经济、支持贸易保护和普及教育，都是原来三条基础立场未涉及的主张。',
    ideology_sikh_militancy:'锡克教尚武主义者既主张建设职业军队，也支持信仰自由和文化多元。军队由此对不同信仰和文化的人如何共处表明立场。',

    // Devout
    ideology_papal_moralist:'教廷要维护教会直接执政的权力。它把神权制排在君主制之前，也更坚决地反对政教完全分离。',
    ideology_montenegrin_moralist:'黑山的宗教领袖偏好神权制，反对君主制。他们还对警察机构表态，尤其排斥军事化警察。',
    ideology_orthodox_patriarch:'东正教牧首把神授权威从家庭延伸到国家。除了维护父权和审查制度，他们还坚决支持独裁制。',
    ideology_russian_patriarch:'俄罗斯东正教牧首既维护沙皇权威，也支持农奴制。与一般父权主义相比，他们更愿承认女性的财产权。',
    ideology_oriental_orthodox_patriarch:'东方正统教会牧首在维护传统家庭秩序的同时，也重视儿童教育。他们支持义务小学，反对放任童工。',
    ideology_buddhist_moralist:'在这套设定里，僧侣希望由宗教权威引导国家。神权制因此超过君主制，成为他们最偏好的政体。',
    ideology_shinto_moralist:'神道教徒把天皇的神圣地位与政治权威联系起来。除了拥护君主和国教，他们还明确支持独裁制。',
    ideology_hindu_moralist:'印度教僧侣希望宗教等级也体现在行政任职上。他们支持国教、严格的种姓制度和世袭官僚。',
    ideology_hindu_moralist_british_india:'在英国统治下，国教可能成为殖民当局推行自身信仰的工具。印度教僧侣仍维护种姓制度，却转而支持政教完全分离。',
    ideology_sikh_moralist:'锡克教道德主义者重视不同信仰共存，尤其支持信仰自由。他们还关心军队如何组织，对政体本身没有直接表态。',
    ideology_ibadi_shura:'舒拉强调领袖须经共同体协商认可。它支持集会权和地产投票，反对独裁，也没有把协商扩大为普选。',
    ideology_ibadi_imamate:'伊玛目主义把宗教领袖执政与家庭规范联系起来。政体、国教和女性权利归在一起，言论与协商则交给舒拉主义。',
    ideology_confucian:'儒生同时取代虔信徒和道德主义者，强调君主权威与言论约束。原先有关办学和行医的主张没有随之保留。',
    ideology_corporatist:'法团主义把教会的社会职责扩展到劳资调解。教会学校和慈善医疗仍受支持，工资补贴与法团化工会也加入主张。',

    // Intelligentsia and Trade Unions
    ideology_rangaku:'兰学派希望借鉴海外制度，因而把宪政讨论延伸到开放国门。他们反对孤立主义和关闭边境，也支持移民管制。',
    ideology_republican:'立宪派和共和派都支持扩大选举权，分歧在于是否保留君主。共和派更偏好总统共和制，对君主制转为中立。',
    ideology_liberal_modern:'女权主义研究让知识分子把个人自由进一步落实到女性身上。对女性工作和妇女选举权的态度都从中立改为支持。',
    ideology_egalitarian_modern:'工会把平等原则延伸到女性工作和参政。原有的教育、言论和儿童权利主张全部保留，另增女性权利。'
  }
};
