// ==UserScript==
// @name         C.R.I.S. — Vivi | Trilha sonora
// @namespace    github.com/Fulminat0/RPG/vivi
// @version      1.0.0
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
        volume: 0.35,
        loop: false
    };

    let player = null;
    let panel = null;
    const onVivi = () => location.pathname.split('/')[1] === 'agente' &&
        location.pathname.split('/')[2] === config.agentId;

    function mount() {
        if (!document.body || player || document.getElementById('vivi-music-panel')) return;

        const container = document.createElement('aside');
        container.id = 'vivi-music-panel';
        container.setAttribute('aria-label', 'Trilha sonora da Vivi');
        container.style.cssText = 'position:fixed;bottom:12px;right:12px;z-index:1000;width:min(310px,calc(100vw - 24px));box-sizing:border-box;padding:10px;border:1px solid #b65bff88;border-radius:12px;background:#200b36;color:#f7eaff;box-shadow:0 4px 18px #10051faa;font:12px/1.4 system-ui,sans-serif;';

        const title = document.createElement('div');
        title.textContent = '♫ BRAND NEW CHANEL — SLAYYYTER';
        title.style.cssText = 'font-weight:700;letter-spacing:.04em;margin-bottom:6px;color:#e3adff;';
        const status = document.createElement('div');
        status.setAttribute('role', 'status');
        status.style.cssText = 'margin-top:4px;color:#e3adff;font-size:11px;';

        const audio = document.createElement('audio');
        audio.controls = true;
        audio.preload = 'auto';
        audio.loop = config.loop;
        audio.volume = config.volume;
        audio.style.cssText = 'display:block;width:100%;height:36px;color-scheme:dark;';
        audio.src = config.source;

        audio.addEventListener('playing', () => { status.textContent = ''; });
        audio.addEventListener('error', () => { status.textContent = 'Não foi possível carregar o MP3.'; });
        audio.addEventListener('play', () => { if (!onVivi()) audio.pause(); });

        player = audio;
        panel = container;
        container.append(title, audio, status);
        document.body.appendChild(container);

        audio.play().catch(error => {
            if (player !== audio || !onVivi()) return;
            status.textContent = error.name === 'NotAllowedError'
                ? 'Clique em ▶ para liberar a reprodução.'
                : 'Não foi possível iniciar automaticamente. Tente ▶.';
        });
    }

    function unmount() {
        if (player) {
            player.pause();
            player.removeAttribute('src');
            player.load();
            player = null;
        }
        panel?.remove();
        panel = null;
    }

    function sync() {
        if (!onVivi()) {
            if (player) unmount();
            return;
        }
        if (player && !panel?.isConnected && document.body) {
            document.body.appendChild(panel);
        }
        if (!player) mount();
    }

    window.addEventListener('popstate', sync);
    window.addEventListener('pagehide', unmount);
    window.addEventListener('pageshow', sync);
    // O Vue pode trocar a ficha sem recarregar o documento.
    window.setInterval(sync, 250);
    sync();
})();
