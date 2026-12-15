// ==UserScript==
// @name         Laura — Dualidade
// @namespace    https://github.com/Fulminat0/RPG
// @version      1.1.0
// @description  Duas identidades espelhadas e troca entre as fichas da Laura.
// @match        https://crisordemparanormal.com/*
// @resource     LAURA_CSS https://raw.githubusercontent.com/Fulminat0/RPG/main/css/Laura.css?v=1.1.0
// @grant        GM_getResourceText
// @grant        GM_addStyle
// @downloadURL  https://raw.githubusercontent.com/Fulminat0/RPG/main/js/Laura.user.js
// @updateURL    https://raw.githubusercontent.com/Fulminat0/RPG/main/js/Laura.user.js
// @run-at       document-idle
// @noframes
// ==/UserScript==

(() => {
  'use strict';
  const CLARA = 'bnswzLDs8fdyMeTpmXuC';
  const ESCURA = 'p3BYWngf4ckCc72EyCt3';
  const KEY = 'laura-transition-v1';
  const root = document.documentElement;
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const getID = () => location.pathname.match(/^\/agente\/([^/]+)\/?$/)?.[1];
  GM_addStyle(GM_getResourceText('LAURA_CSS'));
  let active = null, switching = false;

  // Corrige branco herdado/hardcoded sem remover as cores de perícia ou barras.
  const contrastAttr = 'data-laura-contrast';
  let contrastTimer;
  function clearContrast() {
    document.querySelectorAll('[' + contrastAttr + ']').forEach(el => el.removeAttribute(contrastAttr));
  }
  function rgba(value) {
    const match = value?.match(/^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:\s*[,/]\s*([\d.]+))?\s*\)$/i);
    return match ? [+match[1], +match[2], +match[3], match[4] === undefined ? 1 : +match[4]] : null;
  }
  const pale = c => c && c[3] > .15 && Math.min(...c.slice(0,3)) >= 165 && Math.max(...c.slice(0,3)) - Math.min(...c.slice(0,3)) < 42;
  function fixContrast() {
    if (root.dataset.laura !== 'clara') return;
    clearContrast();
    const app = document.querySelector('#app') || document.body;
    const cache = new WeakMap();
    function surface(el) {
      if (!el) return [232,229,222,1];
      if (cache.has(el)) return cache.get(el);
      const s = getComputedStyle(el);
      const c = rgba(s.backgroundColor);
      let result;
      if (s.backgroundImage !== 'none') result = null;
      else if (c && c[3] >= .98) result = c;
      else {
        const p = surface(el.parentElement);
        result = p && c ? c.slice(0,3).map((v,i) => v*c[3]+p[i]*(1-c[3])).concat(1) : p;
      }
      cache.set(el,result);
      return result;
    }
    const changes = [];
    for (const el of app.querySelectorAll('*')) {
      if (el.closest('header, nav, #laura-switch, #laura-transition, #laura-ornament, script, style, canvas, img, video, iframe, [role="progressbar"], .p-progressbar, defs')) continue;
      const bg = surface(el);
      if (!bg || (.2126*bg[0]+.7152*bg[1]+.0722*bg[2]) < 165) continue;
      const s = getComputedStyle(el);
      if (s.display === 'none' || s.visibility === 'hidden') continue;
      const flags = [];
      if (pale(rgba(s.color))) flags.push('text');
      if (['Top','Right','Bottom','Left'].some(side => parseFloat(s['border'+side+'Width']) > 0 && pale(rgba(s['border'+side+'Color'])))) flags.push('border');
      if (el instanceof SVGElement) {
        if (pale(rgba(s.fill))) flags.push('fill');
        if (pale(rgba(s.stroke))) flags.push('stroke');
      }
      if (el.matches('input,textarea') && pale(rgba(getComputedStyle(el,'::placeholder').color))) flags.push('placeholder');
      if (flags.length) changes.push([el,flags.join(' ')]);
    }
    for (const [el,flags] of changes) el.setAttribute(contrastAttr,flags);
  }
  function scheduleContrast() {
    if (root.dataset.laura !== 'clara') return;
    clearTimeout(contrastTimer);
    contrastTimer = setTimeout(fixContrast, 180);
  }
  const contrastObserver = new MutationObserver(records => {
    if (records.some(r => !r.target.closest?.('#laura-switch,#laura-transition,#laura-ornament'))) scheduleContrast();
  });
  contrastObserver.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['class','style']});

  const removeUI = () => {
    clearTimeout(contrastTimer);
    clearContrast();
    delete root.dataset.laura;
    ['laura-switch','laura-ornament','laura-transition'].forEach(id => document.getElementById(id)?.remove());
  };
  function overlay(edge, color, covered = false) {
    document.getElementById('laura-transition')?.remove();
    const el = document.createElement('div');
    el.id = 'laura-transition';
    el.style.setProperty('--laura-edge', edge);
    el.style.setProperty('--laura-next', color);
    if (covered) el.classList.add('cover');
    document.body.append(el);
    return el;
  }
  function mount() {
    const id = getID();
    if (id === active && (id !== CLARA && id !== ESCURA || document.getElementById('laura-switch'))) return;
    active = id;
    switching = false;
    removeUI();
    if (id !== CLARA && id !== ESCURA) return;
    const clara = id === CLARA;
    root.dataset.laura = clara ? 'clara' : 'escura';
    scheduleContrast();
    const ornament = document.createElement('div');
    ornament.id = 'laura-ornament';
    ornament.setAttribute('aria-hidden','true');
    document.body.append(ornament);
    const button = document.createElement('button');
    button.type = 'button';
    button.id = 'laura-switch';
    button.title = 'Alternar personalidade';
    button.setAttribute('aria-label', clara ? 'Mudar para a personalidade escura' : 'Mudar para a personalidade clara');
    button.innerHTML = '<svg viewBox="0 0 32 32" aria-hidden="true" fill="none"><path d="M16 2L30 16 16 30 2 16Z" stroke="currentColor" stroke-width="1.4"/><path d="M16 2L30 16 16 30Z" fill="currentColor"/><path d="M16 2V30" stroke="currentColor" stroke-width="1"/></svg><span>Outra identidade</span>';
    document.body.append(button);
    button.addEventListener('click', () => {
      if (switching) return;
      switching = true;
      button.disabled = true;
      const target = clara ? ESCURA : CLARA;
      const edge = clara ? 'left' : 'right';
      const color = clara ? '#151517' : '#e8e5de';
      try { sessionStorage.setItem(KEY, JSON.stringify({target, edge, color, time: Date.now()})); } catch {}
      const go = () => location.assign('/agente/' + target);
      if (reduced()) { go(); return; }
      const el = overlay(edge, color);
      el.getBoundingClientRect();
      el.classList.add('cover');
      setTimeout(go, 470);
    });
    try {
      const data = JSON.parse(sessionStorage.getItem(KEY) || 'null');
      sessionStorage.removeItem(KEY);
      if (data?.target === id && Date.now() - data.time < 15000 && !reduced()) {
        const el = overlay(data.edge === 'left' ? 'right' : 'left', data.color, true);
        el.getBoundingClientRect();
        requestAnimationFrame(() => el.classList.remove('cover'));
        setTimeout(() => el.remove(), 500);
      }
    } catch {}
  }
  mount();
  // Cobre também navegação interna do CRIS sem recarregamento.
  setInterval(mount, 500);
  addEventListener('pageshow', mount);
})();
