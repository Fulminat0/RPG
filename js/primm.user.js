// ==UserScript==
// @name         PANACEA - Primm | Fundo em video
// @namespace    github.com/Fulminat0/RPG
// @version      1.0.0
// @description  Video de fundo exclusivo da ficha de Primm.
// @match        https://crisordemparanormal.com/*
// @run-at       document-idle
// @grant        none
// @homepageURL  https://github.com/Fulminat0/RPG
// @updateURL    https://raw.githubusercontent.com/Fulminat0/RPG/main/js/primm.user.js
// @downloadURL  https://raw.githubusercontent.com/Fulminat0/RPG/main/js/primm.user.js
// ==/UserScript==

(() => {
    'use strict';

    const SHEET = '/agente/Ogweb5PUssPiFXP9s1Mb';
    const SOURCE = 'https://raw.githubusercontent.com/Fulminat0/Design-Elements/main/Video%20defundo.mp4';
    const POSTER = 'https://raw.githubusercontent.com/Fulminat0/Design-Elements/main/FUndoPrimm.png';
    const PORTRAIT = 'https://raw.githubusercontent.com/Fulminat0/RPG/main/img/Visual%20-%20Primm.png';
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let layer = null;
    let video = null;
    let style = null;
    let active = false;

    function onSheet() {
        return location.pathname.replace(/\/+$/, '') === SHEET;
    }

    function play() {
        if (!video || document.hidden || motion.matches) return;
        video.play().catch(() => {
            // Se o navegador bloquear autoplay, o poster permanece visivel.
            // Uma interacao real na ficha permite tentar novamente.
        });
    }

    function mount() {
        if (!document.body || layer) return;
        style = document.createElement('style');
        style.id = 'primm-video-style';
        style.textContent = `
            html[data-primm-video] body {
                background: transparent !important;
                isolation: isolate !important;
            }
            html[data-primm-video] body #app {
                background: radial-gradient(ellipse 47% 85% at 50% 54%, #10060970, transparent 100%) !important;
            }
            html[data-primm-video] body #app > main,
            html[data-primm-video] body #app .sheet-tab,
            html[data-primm-video] body #app .info-view {
                background: transparent !important;
            }
            #primm-video-layer {
                position: fixed !important;
                inset: 0 !important;
                z-index: -1 !important;
                pointer-events: none !important;
                overflow: hidden !important;
                background: #150b0c url("${POSTER}") center / cover no-repeat !important;
            }
            #primm-video-layer > video {
                position: absolute !important;
                inset: 0 !important;
                width: 100% !important;
                height: 100% !important;
                object-fit: cover !important;
                object-position: center !important;
                pointer-events: none !important;
                opacity: 0;
            }
            #primm-video-layer[data-playing] > video {
                opacity: 1;
            }
            #primm-video-layer::after {
                content: "";
                position: absolute;
                inset: 0;
                background: rgba(17, 6, 8, var(--primm-background-shade, .25));
                pointer-events: none;
            }
        `;
        (document.head || document.documentElement).append(style);
        layer = document.createElement('div');
        layer.id = 'primm-video-layer';
        layer.setAttribute('aria-hidden', 'true');
        layer.inert = true;
        video = document.createElement('video');
        video.defaultMuted = true;
        video.muted = true;
        video.volume = 0;
        video.autoplay = true;
        video.loop = true;
        video.playsInline = true;
        video.controls = false;
        video.disablePictureInPicture = true;
        video.preload = 'auto';
        video.setAttribute('muted', '');
        video.setAttribute('playsinline', '');
        video.setAttribute('disableRemotePlayback', '');
        video.tabIndex = -1;
        const currentLayer = layer;
        video.addEventListener('playing', () => {
            currentLayer.setAttribute('data-playing', '');
        });
        video.addEventListener('error', () => {
            currentLayer.removeAttribute('data-playing');
            console.warn('[Primm] Video indisponivel; usando imagem de reserva.');
        });
        video.src = SOURCE;
        layer.append(video);
        document.body.prepend(layer);
        document.documentElement.setAttribute('data-primm-video', '');
        play();
    }

    function unmount() {
        if (video) {
            video.pause();
            video.removeAttribute('src');
            video.load();
        }
        layer?.remove();
        style?.remove();
        document.documentElement.removeAttribute('data-primm-video');
        layer = video = style = null;
    }

    function applyPortrait() {
        if (!onSheet()) return;
        document.querySelectorAll('img.profile-picture').forEach((img) => {
            if (img.getAttribute('src') !== PORTRAIT) {
                img.setAttribute('src', PORTRAIT);
            }
            img.alt = 'Retrato de Primm';
        });
    }

    function sync() {
        const next = onSheet() && !motion.matches;
        if (next !== active) {
            active = next;
            if (active) mount();
            else unmount();
        } else if (active && !layer) {
            mount();
        }
        if (active) applyPortrait();
    }

    document.addEventListener('visibilitychange', () => {
        if (document.hidden) video?.pause();
        else play();
    });
    document.addEventListener('pointerdown', () => {
        if (video?.paused) play();
    }, { passive: true });
    document.addEventListener('keydown', () => {
        if (video?.paused) play();
    });
    window.addEventListener('popstate', sync);
    motion.addEventListener('change', sync);
    // O CRIS usa navegacao SPA; detecta mudancas de rota sem interferir no Vue.
    window.setInterval(sync, 500);
    sync();
})();
