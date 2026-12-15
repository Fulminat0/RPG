// ==UserScript==
// @name         Laura — Dualidade
// @namespace    https://github.com/Fulminat0/RPG
// @version      1.3.0
// @description  Duas identidades espelhadas e troca entre as fichas da Laura.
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
  const KEY = 'laura-transition-v1';
  const root = document.documentElement;
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const getID = () => location.pathname.match(/^\/agente\/([^/]+)\/?$/)?.[1];
  let active = null, switching = false;

  const removeUI = () => {
    delete root.dataset.laura;
    ['laura-switch','laura-transition','laura-portrait'].forEach(id => document.getElementById(id)?.remove());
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
  function syncPortrait() {
    const avatar = document.querySelector('.sheet-header .profile-picture');
    const src = avatar?.currentSrc || avatar?.src;
    if (!src || !/^https?:|^data:image\//i.test(src)) return;
    let portrait = document.getElementById('laura-portrait');
    if (!portrait) {
      portrait = document.createElement('div');
      portrait.id = 'laura-portrait';
      portrait.setAttribute('aria-hidden','true');
      document.body.append(portrait);
    }
    if (portrait.dataset.source !== src) {
      portrait.dataset.source = src;
      portrait.style.setProperty('--laura-portrait-image', 'url(' + JSON.stringify(src) + ')');
    }
  }
  function mount() {
    const id = getID();
    if (id === active && (id !== CLARA && id !== ESCURA || document.getElementById('laura-switch'))) { if (id === CLARA || id === ESCURA) syncPortrait(); return; }
    active = id;
    switching = false;
    removeUI();
    if (id !== CLARA && id !== ESCURA) return;
    const clara = id === CLARA;
    root.dataset.laura = clara ? 'clara' : 'escura';
    const button = document.createElement('button');
    button.type = 'button';
    // O visual vem de Laura.user.css (Stylus).
    button.id = 'laura-switch';
    button.title = 'Alternar personalidade';
    button.setAttribute('aria-label', clara ? 'Mudar para a personalidade escura' : 'Mudar para a personalidade clara');
    button.innerHTML = '<svg viewBox="0 0 32 32" aria-hidden="true" fill="none"><path d="M16 2L30 16 16 30 2 16Z" stroke="currentColor" stroke-width="1.4"/><path d="M16 2L30 16 16 30Z" fill="currentColor"/><path d="M16 2V30" stroke="currentColor" stroke-width="1"/></svg><span>Outra identidade</span>';
    document.body.append(button);
    syncPortrait();
    button.addEventListener('click', () => {
      if (switching) return;
      switching = true;
      button.disabled = true;
      const target = clara ? ESCURA : CLARA;
      const edge = clara ? 'left' : 'right';
      const color = clara ? '#141519' : '#e9e7e2';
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
