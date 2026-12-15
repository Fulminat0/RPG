// ==UserScript==
// @name         Laura — Dualidade
// @namespace    https://github.com/Fulminat0/RPG
// @version      2.0.2
// @description  REFLEXO: díptico interativo, facetas, índice de perícias e passagem entre identidades.
// @match        https://crisordemparanormal.com/*
// @grant        none
// @downloadURL  https://raw.githubusercontent.com/Fulminat0/RPG/main/js/Laura.user.js
// @updateURL    https://raw.githubusercontent.com/Fulminat0/RPG/main/js/Laura.user.js
// @run-at       document-idle
// @noframes
// ==/UserScript==

(() => {
  'use strict';
  const CLARA = 'bnswzLDs8fdyMeTpmXuC';
  const ESCURA = 'p3BYWngf4ckCc72EyCt3';
  const TRANSIT = 'laura-transition-v2';
  const html = document.documentElement;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const identities = {
    [CLARA]: { key:'clara', index:'I', name:'Investigadora', color:'#dcdcd9', ink:'#22262c', target:ESCURA },
    [ESCURA]: { key:'escura', index:'II', name:'Identidade escura', color:'#101216', ink:'#eeece6', target:CLARA }
  };
  const labels = { str:'FOR', dex:'AGI', int:'INT', pre:'PRE', con:'VIG' };
  const route = () => location.pathname.match(/^\/agente\/([^/]+)\/?$/)?.[1] || '';
  const normalize = str => String(str || '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
  const make = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  };
  const safeSrc = src => typeof src === 'string' && /^(https?:\/\/|data:image\/|blob:)/i.test(src);
  let current = null;
  let pending = 0;
  let switching = false;
  let transitTimer = 0;
  let overlayTimer = 0;
  let filter = { query:'', trained:false };
  let lastSkillSignature = '';
  let previousRows = [];
  let attrBox = null;
  let table = null;
  let wrapper = null;
  let hero = null;
  let tools = null;

  // 01 — Passagem. Sem copiar ou modificar dados de qualquer ficha.
  function removeOverlay() {
    clearTimeout(overlayTimer);
    document.getElementById('laura-transition')?.remove();
  }
  function curtain(identity, origin, covered) {
    removeOverlay();
    const root = make('div');
    root.id = 'laura-transition';
    root.setAttribute('aria-hidden','true');
    root.style.setProperty('--laura-next',identity.color);
    root.style.setProperty('--laura-next-ink',identity.ink);
    root.style.setProperty('--laura-sweep-origin',origin+' center');
    root.append(make('div','laura-curtain'),make('div','laura-crossing-label',identity.index === 'I' ? 'I  /  REFLEXO' : 'II  /  REFLEXO'));
    root.classList.toggle('cover',covered);
    document.body.append(root);
    return root;
  }
  function cross() {
    const id = route();
    const identity = identities[id];
    if (!identity || switching) return;
    switching = true;
    const target = identities[identity.target];
    const go = () => location.assign('/agente/'+identity.target);
    if (motion.matches) { go(); return; }
    const origin = identity.key === 'clara' ? 'right' : 'left';
    try { sessionStorage.setItem(TRANSIT,JSON.stringify({target:identity.target,origin,time:Date.now()})); } catch {}
    const button = hero?.querySelector('#laura-switch');
    if (button) button.disabled = true;
    const overlay = curtain(target,origin,false);
    // força o primeiro frame, depois inicia a transição.
    overlay.getBoundingClientRect();
    overlay.classList.add('cover');
    transitTimer = window.setTimeout(go,590);
  }
  function reveal(id) {
    let data;
    try { data = JSON.parse(sessionStorage.getItem(TRANSIT)||'null'); sessionStorage.removeItem(TRANSIT); } catch {}
    if (!data || data.target!==id || Date.now()-data.time>12000 || motion.matches) return;
    const overlay = curtain(identities[id],data.origin==='right'?'left':'right',true);
    overlay.getBoundingClientRect();
    requestAnimationFrame(()=>overlay.classList.remove('cover'));
    overlayTimer = window.setTimeout(()=>overlay.remove(),640);
  }

  // 02 — Díptico. O retrato vem apenas da imagem já carregada na ficha.
  // O botão de edição da foto original não é substituído.
  function buildHero(identity) {
    const el = make('section');
    el.id='laura-diptych';
    el.setAttribute('aria-label','Identidade de Laura');
    const portrait=make('div','laura-portrait');
    const img=make('img');
    img.alt=''; img.decoding='async'; img.draggable=false;
    portrait.append(img,make('span','laura-plate','REFLEXO / '+identity.index));
    const title=make('div','laura-title');
    title.append(
      make('span','laura-kicker','Díptico  /  identidade '+identity.index),
      make('span','laura-name','Laura'),
      make('span','laura-identity',identity.name),
      make('span','laura-record','ARQUIVO INDIVIDUAL  —  '+identity.index)
    );
    const button=make('button');
    button.id='laura-switch'; button.type='button';
    button.setAttribute('aria-label','Alternar para a outra ficha de Laura');
    // SVG decorativo original: duas faces de um espelho partido, não yin-yang.
    button.innerHTML='<svg viewBox="0 0 84 110" aria-hidden="true" fill="none"><path d="M42 3 76 24 76 83 42 107 8 83 8 24Z" stroke="currentColor" stroke-width="1.2"/><path d="M42 11 68 28 68 79 42 98 16 79 16 28Z" stroke="currentColor" opacity=".6"/><path d="M42 11 42 39 30 50 50 63 42 76 42 98" stroke="currentColor" stroke-width="1.5"/><path d="M42 11 68 28 68 79 42 98 42 76 50 63 30 50 42 39Z" fill="currentColor" opacity=".22"/><path d="M29 24 21 35M55 83 63 72" stroke="currentColor" stroke-width="2"/></svg>';
    button.append(make('span','laura-gate-label','Atravessar'),make('span','laura-gate-sub','Identidade '+identities[identity.target].index+'  /  ↗'));
    button.addEventListener('click',cross);
    el.append(portrait,title,button);
    return el;
  }
  function updatePortrait() {
    if (!hero || !wrapper) return;
    const native = wrapper.querySelector('.sheet-header img.profile-picture');
    const src=native?.currentSrc || native?.src;
    const image=hero.querySelector('.laura-portrait img');
    if (safeSrc(src) && image && image.getAttribute('src')!==src) image.src=src;
    const nativeName=wrapper.querySelector('.sheet-header .info-line input.sheet-input')?.value || '';
    const identityName=nativeName.match(/\(([^()]+)\)\s*$/)?.[1];
    const label=hero.querySelector('.laura-identity');
    if (label) {
      const next=identityName || identities[current]?.name || '';
      if (label.textContent!==next) label.textContent=next;
    }
  }

  // 03 — Facetas. O CSS só altera os botões originais quando todos existem.
  function restoreFacets() {
    if (!attrBox) return;
    attrBox.classList.remove('laura-facets');
    attrBox.querySelectorAll('[data-laura-label]').forEach(el=>delete el.dataset.lauraLabel);
    attrBox=null;
  }
  function syncFacets() {
    const box=wrapper?.querySelector('.attr-container .image-container');
    const buttons=box && Object.entries(labels).map(([key,label])=>[box.querySelector(':scope > button.attr.'+key),label]);
    if (!box || !buttons?.every(([el])=>el) || !box.querySelector(':scope > .attr-image')) { restoreFacets(); return; }
    if (attrBox!==box) { restoreFacets(); attrBox=box; }
    if (!box.classList.contains('laura-facets')) box.classList.add('laura-facets');
    for (const [el,label] of buttons) if (el.dataset.lauraLabel!==label) el.dataset.lauraLabel=label;
  }

  // 04 — Índice local. Só filtra a visualização; nunca altera perícias.
  function skillRows() { return table ? [...table.querySelectorAll('tbody > tr')] : []; }
  function rowInfo(row) {
    const name=row.querySelector('td .naked-button.left')?.textContent.trim() || row.cells?.[1]?.textContent.trim() || '';
    const training=row.cells?.[4]?.querySelector('button.dropdown-button');
    const match=training?.textContent.trim().match(/^\+?\s*(0|5|10|15)$/);
    const rank=match ? Number(match[1]) : null;
    return {name,rank};
  }
  function applyFilter(force=false) {
    if (!table || !tools) return;
    const rows=skillRows();
    const info=rows.map(rowInfo);
    const signature=JSON.stringify([filter.query,filter.trained,info]);
    const sameRows=rows.length===previousRows.length && rows.every((row,i)=>row===previousRows[i]);
    if (!force && sameRows && signature===lastSkillSignature) return;
    previousRows=rows;
    lastSkillSignature=signature;
    let count=0;
    rows.forEach((row,i)=>{
      const {name,rank}=info[i];
      if (rank!==null) row.dataset.lauraRank=String(rank);
      else delete row.dataset.lauraRank;
      // Se o grau não puder ser lido, não escondemos a perícia por engano.
      const visible=normalize(name).includes(normalize(filter.query)) && (!filter.trained || rank===null || rank>0);
      row.toggleAttribute('data-laura-hidden',!visible);
      if(visible) count++;
    });
    const counter=tools.querySelector('#laura-skill-count');
    if (counter) counter.textContent=count+' / '+rows.length+' perícias';
  }
  function clearSkills() {
    table?.querySelectorAll('[data-laura-hidden],[data-laura-rank]').forEach(row=>{delete row.dataset.lauraHidden;delete row.dataset.lauraRank;});
    tools?.remove(); tools=null; table=null; lastSkillSignature=''; previousRows=[];
  }
  function syncSkills() {
    const next=wrapper?.querySelector('.skills-table');
    if (!next) { clearSkills(); return; }
    if (table===next && tools?.isConnected) { applyFilter(); return; }
    clearSkills();
    table=next;
    tools=make('div'); tools.id='laura-skill-tools';
    const search=make('input'); search.type='search'; search.placeholder='Localizar perícia…';
    search.setAttribute('aria-label','Buscar perícia pelo nome'); search.value=filter.query;
    const trained=make('button',null,'Treinadas'); trained.id='laura-trained'; trained.type='button';
    trained.setAttribute('aria-pressed',String(filter.trained));
    const count=make('span'); count.id='laura-skill-count'; count.setAttribute('aria-live','polite');
    search.addEventListener('input',()=>{filter.query=search.value;applyFilter(true);});
    trained.addEventListener('click',()=>{filter.trained=!filter.trained;trained.setAttribute('aria-pressed',String(filter.trained));applyFilter(true);});
    tools.append(search,trained,count); next.before(tools); applyFilter(true);
  }

  // 05 — Um ciclo de sincronização para toda a SPA, limpeza na saída.
  // O CSS funciona sem o JS; componentes adicionais só montam com o Stylus ativo.
  function reset() {
    clearTimeout(transitTimer); transitTimer=0; switching=false;
    restoreFacets(); clearSkills(); hero?.remove(); hero=null; wrapper=null;
    delete html.dataset.laura; current=null; filter={query:'',trained:false};
    removeOverlay();
  }
  function sync() {
    const id=route(), identity=identities[id];
    if(!identity) { if(current) reset(); return; }
    if(current!==id) { reset(); current=id; html.dataset.laura=identity.key; }
    const themed=getComputedStyle(html).getPropertyValue('--laura-paper').trim();
    if(!themed) { if(hero || wrapper) reset(); return; }
    if(switching) return;
    // Confirma o ID real do agente, inclusive durante a troca de rota do Vue.
    const candidate=document.getElementById(id)?.querySelector('.sheet-wrapper:has(.character-sheet)');
    if(!candidate) {
      restoreFacets(); clearSkills(); hero?.remove(); hero=null; wrapper=null;
      return;
    }
    if(wrapper!==candidate || !hero?.isConnected) {
      restoreFacets(); clearSkills(); hero?.remove();
      wrapper=candidate; hero=buildHero(identity);
      const header=wrapper.querySelector('.sheet-header');
      if(header) header.before(hero); else wrapper.prepend(hero);
      reveal(id);
    }
    updatePortrait(); syncFacets(); syncSkills();
  }
  function schedule() {
    if(pending) return;
    pending=requestAnimationFrame(()=>{pending=0;sync();});
  }
  // Apenas um temporizador barato, inclusive para rotas Vue por pushState.
  window.setInterval(()=>{if(!document.hidden) schedule();},500);
  window.addEventListener('popstate',schedule);
  window.addEventListener('pageshow',()=>{if(switching){switching=false;removeOverlay();const button=hero?.querySelector('#laura-switch');if(button)button.disabled=false;}schedule();});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)schedule();});
  sync();
})();
