// ==UserScript==
// @name         C.R.I.S. — Vivi | Trilha sonora
// @namespace    github.com/Fulminat0/RPG/vivi
// @version      1.1.0
// @description  Trilha sonora exclusiva da ficha da Vivi.
// @match        https://crisordemparanormal.com/*
// @updateURL    https://raw.githubusercontent.com/Fulminat0/RPG/main/js/vivi.user.js
// @downloadURL  https://raw.githubusercontent.com/Fulminat0/RPG/main/js/vivi.user.js
// @run-at       document-idle
// @grant        none
// @noframes
// ==/UserScript==

(() => {
    'use strict';

    const config = {
        agentId: '3vAVwoSo5UP77t4PaiGj',
        source: 'https://raw.githubusercontent.com/Fulminat0/RPG/main/js/brand%20new%20chanel%20-%20Slayyyter.mp3',
        start: 83,
        volume: 0.35
    };
    let player = null, button = null;
    const onVivi = () => location.pathname.split('/')[1] === 'agente' &&
        location.pathname.split('/')[2] === config.agentId;

    function mount() {
        if (!document.body || player || document.getElementById('vivi-music-button')) return;

        const audio = new Audio();
        audio.preload = 'auto';
        audio.volume = config.volume;
        audio.src = config.source;
        let starting = true;

        const control = document.createElement('button');
        control.id = 'vivi-music-button';
        control.type = 'button';
        control.style.cssText = 'position:fixed!important;right:16px;bottom:16px;z-index:1000;width:44px;height:44px;display:grid;place-items:center;border:1px solid #c248ff;border-radius:50%;background:#200b36;color:#fff;box-shadow:0 0 12px #c248ff66;cursor:pointer;font:700 18px/1 system-ui;';
        function render() {
            const paused = audio.paused || audio.ended;
            control.textContent = paused ? '▶' : 'Ⅱ';
            control.title = paused ? 'Tocar Brand New Chanel' : 'Pausar música';
            control.setAttribute('aria-label', control.title);
            control.setAttribute('aria-pressed', String(!paused));
        }
        function seekStart() {
            audio.currentTime = config.start;
        }
        audio.addEventListener('loadedmetadata', () => {
            if (starting) seekStart();
        });
        audio.addEventListener('play', () => {
            if (!onVivi()) audio.pause();
            render();
        });
        audio.addEventListener('pause', render);
        audio.addEventListener('ended', () => { starting = true; seekStart(); render(); });
        audio.addEventListener('error', () => { render(); control.title = 'Erro ao carregar o MP3'; });
        control.addEventListener('click', () => {
            if (!onVivi()) return;
            if (!audio.paused) { audio.pause(); return; }
            if (starting || audio.ended) {
                seekStart();
                starting = false;
            }
            // A reprodução ocorre diretamente no gesto do usuário, inclusive no Chrome.
            audio.play().catch(() => {
                render();
                control.title = 'Não foi possível tocar. Clique para tentar novamente.';
            });
        });
        player = audio;
        button = control;
        render();
        document.body.appendChild(control);
    }

    function unmount() {
        if (player) {
            player.pause();
            player.removeAttribute('src');
            player.load();
            player = null;
        }
        button?.remove();
        button = null;
    }

    function sync() {
        if (!onVivi()) {
            if (player) unmount();
            return;
        }
        if (player && !button?.isConnected && document.body) document.body.appendChild(button);
        if (!player) mount();
    }
    window.addEventListener('popstate', sync);
    window.addEventListener('pagehide', unmount);
    window.addEventListener('pageshow', sync);
    window.setInterval(sync, 250);
    sync();
})();
