// ==UserScript==
// @name         PANACEA - Primm | Fundo em video
// @namespace    github.com/Fulminat0/RPG
// @version      1.5.0
// @description  Video de fundo, barra de impeto, efeito de conclusao, grimorio, galeria de obras e aba de combate, exclusivos da ficha de Primm.
// @match        https://crisordemparanormal.com/*
// @run-at       document-idle
// @grant        none
// @homepageURL  https://github.com/Fulminat0/RPG
// @updateURL    https://raw.githubusercontent.com/Fulminat0/RPG/main/js/primm.user.js
// @downloadURL  https://raw.githubusercontent.com/Fulminat0/RPG/main/js/primm.user.js
// ==/UserScript==

/* 01 — FUNDO EM VIDEO */

(() => {
    'use strict';

    const SHEET = '/agente/Ogweb5PUssPiFXP9s1Mb';
    const SOURCE = 'https://raw.githubusercontent.com/Fulminat0/Design-Elements/main/Video%20defundo.mp4';
    const POSTER = 'https://raw.githubusercontent.com/Fulminat0/Design-Elements/main/FUndoPrimm.png';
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

    function sync() {
        const next = onSheet() && !motion.matches;
        if (next !== active) {
            active = next;
            if (active) mount();
            else unmount();
        } else if (active && !layer) {
            mount();
        }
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

/* 02 — IMPETO DO ARTISTA: dano acumulado rumo ao objetivo da Primm */

(() => {
    'use strict';

    // CONFIGURACAO
    const AGENT = 'Ogweb5PUssPiFXP9s1Mb';
    const LABEL = 'ÍMPETO DO ARTISTA';
    const DONE = 'ÍMPETO CONCLUÍDO!';
    const GOAL = 100;
    const STEPS = [-5, -1, 1, 5]; // « ‹ › »
    const KEY = `primm-impeto-${AGENT}`;

    const clamp = value => Math.max(0, Math.min(GOAL, Math.trunc(Number(value) || 0)));
    let total = read();
    let bar = null;

    function read() {
        try { return clamp(localStorage.getItem(KEY)); } catch (_) { return 0; }
    }

    function set(value) {
        const before = total;
        total = clamp(value);
        try { localStorage.setItem(KEY, String(total)); } catch (_) {}
        render();
        publish(before < GOAL && total === GOAL);
    }

    // Estado compartilhado com o CSS (atributo) e com a secao 03 (evento).
    // celebrate so e verdadeiro no instante em que a meta e alcancada.
    function publish(celebrate = false) {
        const state = !bar ? '' : total === GOAL ? 'complete' : 'active';
        const html = document.documentElement;
        if (state) html.dataset.primmImpeto = state;
        else delete html.dataset.primmImpeto;
        document.dispatchEvent(new CustomEvent('primm:impeto', { detail: { total, goal: GOAL, celebrate } }));
    }

    // "+12" soma, "-3" subtrai, "40" define o total. Texto invalido nao altera nada.
    function parse(text) {
        const clean = text.replace(/\s+/g, '');
        if (!/^[+-]?\d+$/.test(clean)) return total;
        return /^[+-]/.test(clean) ? total + Number(clean) : Number(clean);
    }

    function render() {
        if (!bar) return;
        const { root, fill, input, buttons, status } = bar;
        root.dataset.value = String(total);
        root.toggleAttribute('data-complete', total === GOAL);
        status.textContent = total === GOAL ? DONE : '';
        fill.style.width = `${total / GOAL * 100}%`;
        input.value = String(total);
        buttons.forEach((button, i) => {
            button.disabled = STEPS[i] < 0 ? total === 0 : total === GOAL;
        });
    }

    // Clona uma barra nativa: herda marcacao, icones e escopo de CSS do CRIS
    // sem depender dos hashes do build. cloneNode nao copia os eventos do Vue.
    function build(source) {
        const root = source.cloneNode(true);
        const label = root.querySelector('.info-bar-label');
        const fill = root.querySelector('.info-bar-fill');
        const [input, goal] = root.querySelectorAll('.info-bar-input');
        const buttons = [...root.querySelectorAll('.info-bar-button')];
        if (!label || !fill || !input || !goal || buttons.length !== STEPS.length) return null;

        root.classList.add('primm-impeto');
        root.setAttribute('role', 'group');
        root.setAttribute('aria-label', LABEL);
        label.textContent = LABEL;
        fill.style.backgroundColor = '#1c6670'; // reserva, caso o Stylus esteja desligado

        input.type = 'text';
        input.inputMode = 'text';
        input.autocomplete = 'off';
        input.disabled = false;
        input.readOnly = false;
        input.title = 'Digite +12 para somar, -3 para subtrair ou um número para definir o total';
        input.setAttribute('aria-label', `Dano acumulado, de ${GOAL}`);
        input.addEventListener('focus', () => input.select());
        input.addEventListener('change', () => set(parse(input.value)));
        input.addEventListener('keydown', event => {
            if (event.key === 'Escape') input.value = String(total);
            if (event.key === 'Enter' || event.key === 'Escape') input.blur();
        });

        goal.type = 'text';
        goal.value = String(GOAL);
        goal.disabled = false;
        goal.readOnly = true;
        goal.tabIndex = -1;
        goal.setAttribute('aria-label', 'Objetivo');

        buttons.forEach((button, i) => {
            const step = STEPS[i];
            const caption = `${step > 0 ? 'Somar' : 'Subtrair'} ${Math.abs(step)} de dano`;
            button.type = 'button';
            button.title = caption;
            button.setAttribute('aria-label', caption);
            button.addEventListener('click', () => set(total + step));
        });
        const status = document.createElement('div');
        status.className = 'primm-impeto-status';
        status.setAttribute('role', 'status');
        root.append(status);
        return { root, fill, input, buttons, status };
    }

    function sync() {
        const onSheet = location.pathname.split('/')[2] === AGENT;
        const wrapper = onSheet && document.getElementById(AGENT)?.querySelector('.info-bar-wrapper');
        if (!wrapper) {
            if (!bar) return;
            bar.root.remove();
            bar = null;
            publish();
            return;
        }
        if (bar && wrapper.contains(bar.root)) return;

        const natives = [...wrapper.querySelectorAll('.info-bar-container:not(.panacea-infc, .primm-impeto)')];
        const source = natives.find(el =>
            el.querySelector('.info-bar-label')?.textContent.trim().toUpperCase() === 'ESFORÇO'
        ) || natives.at(-1);
        if (!source) return;

        bar?.root.remove();
        bar = build(source);
        if (!bar) return;
        source.after(bar.root);
        render();
        publish();
    }

    // Mantem duas abas da ficha com o mesmo total.
    window.addEventListener('storage', event => {
        if (event.key !== KEY) return;
        total = read();
        render();
        publish();
    });
    window.addEventListener('popstate', sync);
    // Mesmo criterio da secao 01: a SPA pode trocar de rota ou recriar a ficha.
    window.setInterval(sync, 500);
    sync();
})();

/* 03 — EFEITO DE CONCLUSAO: energia na barra e fumaca ao redor da paleta.
   Escuta o estado publicado pela secao 02; nada roda enquanto o impeto nao estiver completo. */

(() => {
    'use strict';

    const root = document.documentElement;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const FPS = 40;
    const TAU = Math.PI * 2;
    const CYAN = '72,226,222';
    const GOLD = '255,190,92';
    const RED = '255,62,70';
    const rand = (a, b) => a + Math.random() * (b - a);
    const pick = list => list[Math.floor(Math.random() * list.length)];

    // Fita de luz: poligono afilado nas pontas, somado em camadas (halo -> nucleo).
    function ribbon(ctx, point, width, color, alpha, layers) {
        const N = 34;
        const pts = Array.from({ length: N + 1 }, (_, i) => point(i / N));
        for (const [scale, opacity, tone] of layers) {
            const left = [];
            const right = [];
            pts.forEach(([x, y], i) => {
                const [ax, ay] = pts[Math.max(0, i - 1)];
                const [bx, by] = pts[Math.min(N, i + 1)];
                const length = Math.hypot(bx - ax, by - ay) || 1;
                const half = width * scale * Math.sin(Math.PI * i / N) ** 1.3 / 2;
                const nx = -(by - ay) / length * half;
                const ny = (bx - ax) / length * half;
                left.push([x + nx, y + ny]);
                right.unshift([x - nx, y - ny]);
            });
            ctx.beginPath();
            [...left, ...right].forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
            ctx.closePath();
            ctx.fillStyle = `rgba(${tone || color},${alpha * opacity})`;
            ctx.fill();
        }
    }

    const ENERGY = [[7, .05], [4, .10], [2.1, .24], [1, .75], [.4, .9, '255,250,235']];
    const SMOKE = [[7, .016], [2.8, .028], [.7, .15]];

    // Faiscas reaproveitadas; spawn define a posicao de nascimento.
    function sparks(count, spawn) {
        const reset = (p, age) => Object.assign(p, spawn(), {
            vx: rand(-9, 9), vy: rand(-22, -4), life: rand(1.2, 3.2), age,
            size: rand(.7, 2), color: pick([CYAN, CYAN, GOLD, GOLD, RED]), phase: rand(0, TAU)
        });
        const pool = Array.from({ length: count }, () => reset({}, rand(0, 3)));
        return (ctx, dt, level) => pool.forEach(p => {
            p.age += dt;
            if (p.age > p.life) reset(p, 0);
            p.x += (p.vx + Math.sin(p.age * 3 + p.phase) * 8) * dt;
            p.y += p.vy * dt;
            spark(ctx, p, Math.sin(Math.PI * Math.min(1, p.age / p.life)) * level);
        });
    }

    function spark(ctx, p, alpha) {
        const angle = Math.atan2(p.vy, p.vx);
        for (const [scale, opacity] of [[3.2, .14], [1, .95]]) {
            ctx.beginPath();
            ctx.ellipse(p.x, p.y, p.size * scale * 1.5, p.size * scale * .8, angle, 0, TAU);
            ctx.fillStyle = `rgba(${p.color},${alpha * opacity})`;
            ctx.fill();
        }
    }

    // --- Cenas: recebem o tamanho do elemento hospedeiro (w, h) ---

    function barScene(w, h) {
        // [x0, x1, altura relativa, amplitude, ondas, fase, velocidade, cor, largura]
        const waves = [
            [-54, 44, .30, 17, 1.0, 0.4, 1.1, CYAN, 3.4], [-46, 92, .95, 12, .9, 2.2, .9, CYAN, 2.6],
            [-16, 118, .12, 16, 1.1, 5.2, 1.4, GOLD, 2.5], [44, 158, .98, 10, .9, 1.2, 1.2, GOLD, 2],
            [-34, 46, .62, 9, 1.3, 3.1, 1.7, GOLD, 1.6],
            [w - 118, w + 24, .18, 17, 1.1, 1.0, -1.3, GOLD, 2.6], [w - 152, w - 26, .92, 13, 1.0, 4.0, -1.1, GOLD, 2.1],
            [w - 84, w + 42, .88, 15, 1.0, 2.6, -1.2, RED, 2.2], [w - 66, w + 52, .34, 16, 1.0, 5.6, -.9, CYAN, 3],
            [w - 142, w - 6, .04, 9, 1.2, .2, -1.5, CYAN, 1.9]
        ];
        const ambient = sparks(34, () => {
            const side = Math.random() < .5 ? rand(-48, w * .26) : rand(w * .74, w + 48);
            return { x: side, y: rand(-8, h + 16) };
        });
        return (ctx, t, dt, level) => {
            waves.forEach(([x0, x1, y, amp, turns, phase, speed, color, width], i) => {
                const flicker = .78 + .22 * Math.sin(t * 2.3 + i * 1.9);
                ribbon(ctx, s => [
                    x0 + (x1 - x0) * s,
                    y * h + amp * Math.sin(TAU * turns * s + phase + t * speed) * (.35 + .65 * Math.sin(Math.PI * s))
                        + 2.5 * Math.sin(s * 15 - t * 2.2 + phase)
                ], width, color, flicker * level, ENERGY);
            });
            ambient(ctx, dt, level);
        };
    }

    function paletteScene(w, h) {
        // [angulo inicial, final, afastamento da borda, cor, intensidade]; 0 = direita, sentido horario
        const wisps = [
            [-128, -78, .03, CYAN, .8], [-162, -122, .02, RED, 1], [-48, -8, .04, CYAN, 1],
            [2, 42, .04, CYAN, 1], [34, 66, .03, RED, 1], [112, 150, .04, CYAN, 1], [160, 190, -.06, CYAN, .9]
        ].map(([a, b, ...rest]) => [a * TAU / 360, b * TAU / 360, ...rest]);
        const edge = (angle, scale) => [
            w * .5 + Math.cos(angle) * w * .49 * scale,
            h * .5 + Math.sin(angle) * h * .485 * scale
        ];
        const ambient = sparks(30, () => {
            const [x, y] = edge(rand(0, TAU), rand(.98, 1.12));
            return { x, y };
        });
        return (ctx, t, dt, level) => {
            wisps.forEach(([a0, a1, gap, color, power], i) => {
                const breath = .75 + .25 * Math.sin(t * .9 + i * 2.1);
                for (let j = 0; j < 9; j++) {
                    ribbon(ctx, s => edge(
                        a0 + (a1 - a0) * s + .05 * Math.sin(t * .5 + i),
                        1 + gap + .05 * Math.sin(s * 5 + t * .8 + i * 1.7 + j * .11)
                            + j * .0125 * Math.sin(s * 6 - t * .6 + i + j * .08) + .07 * s * s
                    ), 3, color, power * breath * level, SMOKE);
                }
            });
            ambient(ctx, dt, level);
        };
    }

    // --- Canvas preso a um elemento da ficha, com margem para o brilho vazar ---

    function createAura(selector, padX, padY, scene, blur = 0) {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        canvas.className = 'primm-aura';
        canvas.setAttribute('aria-hidden', 'true');
        canvas.style.cssText = `position:absolute;left:${-padX}px;top:${-padY}px;pointer-events:none;z-index:2;`
            + (blur ? `filter:blur(${blur}px);` : '');
        let draw = null;
        let width = 0;
        let height = 0;
        let burst = [];
        let flash = 0;

        function attach() {
            const host = document.querySelector(selector);
            if (!host) return false;
            if (canvas.parentNode !== host) host.append(canvas);
            const w = host.clientWidth;
            const h = host.clientHeight;
            if (!w || !h) return false;
            if (w !== width || h !== height || !draw) {
                width = w;
                height = h;
                const dpr = Math.min(window.devicePixelRatio || 1, 2);
                canvas.width = Math.round((w + padX * 2) * dpr);
                canvas.height = Math.round((h + padY * 2) * dpr);
                canvas.style.width = `${w + padX * 2}px`;
                canvas.style.height = `${h + padY * 2}px`;
                ctx.setTransform(dpr, 0, 0, dpr, padX * dpr, padY * dpr);
                draw = scene(w, h);
            }
            return true;
        }

        function celebrate(count) {
            flash = 1;
            burst = Array.from({ length: count }, () => {
                const angle = rand(0, TAU);
                const speed = rand(40, 190);
                return {
                    x: width * rand(.15, .85), y: height * rand(.2, .8),
                    vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed * .7 - 30,
                    age: 0, life: rand(.7, 1.8), size: rand(1, 2.8), color: pick([CYAN, CYAN, GOLD, RED])
                };
            });
        }

        function paint(t, dt, level) {
            ctx.globalCompositeOperation = 'source-over';
            ctx.clearRect(-padX, -padY, width + padX * 2, height + padY * 2);
            ctx.globalCompositeOperation = 'lighter';
            draw(ctx, t, dt, level);
            if (flash > .01) {
                // Elipse ajustada ao canvas: o clarao termina antes da borda.
                const rx = width / 2 + padX;
                const ry = height / 2 + padY;
                ctx.save();
                ctx.translate(width / 2, height / 2);
                ctx.scale(rx, ry);
                const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
                glow.addColorStop(0, `rgba(190,255,250,${.75 * flash})`);
                glow.addColorStop(.5, `rgba(72,226,222,${.28 * flash})`);
                glow.addColorStop(1, 'rgba(72,226,222,0)');
                ctx.fillStyle = glow;
                ctx.fillRect(-1, -1, 2, 2);
                ctx.restore();
                flash *= Math.exp(-dt * 3.4);
            }
            burst = burst.filter(p => {
                p.age += dt;
                p.vy += 70 * dt;
                p.x += p.vx * dt;
                p.y += p.vy * dt;
                if (p.age < p.life) spark(ctx, p, 1 - p.age / p.life);
                return p.age < p.life;
            });
        }

        return { attach, paint, celebrate, detach: () => canvas.remove() };
    }

    const auras = [
        createAura('.primm-impeto .info-bar', 58, 44, barScene),
        createAura('.attr-container .image-container', 48, 42, paletteScene, .7)
    ];
    let frame = 0;
    let last = 0;
    let level = 0;

    const complete = () => root.dataset.primmImpeto === 'complete';

    function loop(now) {
        frame = requestAnimationFrame(loop);
        const dt = (now - last) / 1000;
        if (dt < 1 / FPS) return;
        last = now;
        const step = Math.min(dt, .1);
        level += ((complete() ? 1 : 0) - level) * Math.min(1, step * 3);
        if (!complete() && level < .02) return stop();
        auras.forEach(aura => aura.attach() && aura.paint(now / 1000, step, level));
    }

    function stop() {
        cancelAnimationFrame(frame);
        frame = 0;
        level = 0;
        auras.forEach(aura => aura.detach());
    }

    function update(event) {
        if (motion.matches) {
            // Movimento reduzido: um unico quadro parado, sem loop nem explosao.
            stop();
            if (complete()) auras.forEach(aura => aura.attach() && aura.paint(4, 0, 1));
            return;
        }
        if (!complete()) return; // o loop, se ativo, esmaece e para sozinho
        if (!frame) {
            last = performance.now();
            frame = requestAnimationFrame(loop);
        }
        if (event?.detail?.celebrate) {
            auras.forEach((aura, i) => aura.attach() && aura.celebrate(i ? 50 : 90));
        }
    }

    document.addEventListener('primm:impeto', update);
    motion.addEventListener('change', update);
    update();
})();

/* 04 — GRIMORIO: a aba Rituais abre como um livro.
   Os dados saem dos cartoes nativos do CRIS; a lista original continua acessivel
   pelo botao "editar na lista", para criar, editar, remover e rolar dados. */

(() => {
    'use strict';

    // CONFIGURACAO
    const AGENT = 'Ogweb5PUssPiFXP9s1Mb';
    const TAB = 'RITUAIS';
    const QUOTE = ['A arte exige sangue.', 'Minhas pinturas ganham vida.'];
    const PE_BY_CIRCLE = { 1: 1, 2: 3, 3: 6, 4: 10 };
    const ELEMENTS = {
        sangue: '#9a1b1b', morte: '#372b45', conhecimento: '#98650f',
        energia: '#7427b8', medo: '#4f6670'
    };
    const NEUTRAL = '#4a2c20';
    // Nome do ritual -> --primm-symbol-* no Stylus. Fora desta lista, usa a imagem da ficha.
    const SYMBOLS = {
        'amaldicoar arma': 'arma', 'amaldicoar tecnologia': 'tecnologia', 'armadura de sangue': 'armadura',
        'chamas do caos': 'chamas', 'cicatrizacao': 'cicatrizacao', 'decadencia': 'decadencia',
        'definhar': 'definhar', 'descarnar': 'descarnar', 'distorcer aparencia': 'distorcer',
        'eco espiral': 'eco', 'eletrocussao': 'eletrocussao'
    };
    // Imagens da ficha com traco escuro sobre papel claro (o normal e o contrario).
    const DARK_ON_LIGHT = ['aurora da verdade'];
    const OPEN_MS = 1250;
    const TURN_MS = 850;

    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const wide = window.matchMedia('(min-width: 1024px)');
    const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
    const plainText = text => text.normalize('NFD').replace(/\p{M}/gu, '').trim().toLowerCase();
    const el = (tag, className, text) => {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text) node.textContent = text;
        return node;
    };

    let book = null;       // instancia montada
    let listMode = false;  // true = usuario pediu a lista original
    let lastPage = 0;      // reabre onde parou

    // ---------- 04.1 Leitura dos cartoes ----------

    const cardsOf = container => [...container.querySelectorAll('.sheet-card-list .card')];
    const titleOf = card => card.querySelector('.sheet-title, .title')?.textContent.trim() || '';
    const signatureOf = container => cardsOf(container).map(titleOf).join('|');
    const isOpen = card => !!card.querySelector('.ritual-info-container, .description');

    // O CRIS so cria o conteudo de um cartao quando ele e expandido:
    // expande os fechados, le e devolve cada um ao estado em que estava.
    async function readRituals(container) {
        const cards = cardsOf(container);
        const closed = cards.filter(card => !isOpen(card));
        const toggle = card => card.querySelector('.show-more')?.click();
        closed.forEach(toggle);
        for (let i = 0; i < 40 && !cards.every(isOpen); i++) await wait(25);
        const rituals = cards.map(parseCard);
        closed.filter(isOpen).forEach(toggle);
        return rituals;
    }

    function parseCard(card) {
        const badge = card.querySelector('.ritual-circle')?.textContent.trim() || '';
        const plain = plainText(badge);
        const circle = Number(badge.match(/\d+/)?.[0]) || 0;
        const key = Object.keys(ELEMENTS).find(name => plain.includes(name));
        const info = [...card.querySelectorAll('.ritual-info')].map(node => {
            const [name, ...rest] = node.textContent.trim().split(':');
            return [name.trim(), capitalize(rest.join(':').trim())];
        }).filter(([, value]) => value);
        return {
            title: titleOf(card),
            circle,
            element: capitalize(badge.replace(/\d+/g, '').trim().toLowerCase()),
            color: ELEMENTS[key] || NEUTRAL,
            ink: key || 'neutro',
            image: card.querySelector('img.card-image')?.src || '',
            info,
            sections: parseDescription(card.querySelector('.description'))
        };
    }

    const capitalize = text => text.charAt(0).toUpperCase() + text.slice(1);

    // "Discente (+2 PE):" ou "O Discente (+3 PE) aumenta...", em qualquer ponto do texto.
    const MARK = /(?:\bO\s+)?\b(Discente|Verdadeiro)(?=\s*(?:\(|:))/gi;

    // Separa o texto base das versoes Discente e Verdadeiro, venham elas
    // em paragrafos proprios ou no meio de um mesmo paragrafo.
    function parseDescription(node) {
        if (!node) return [];
        const blocks = [...node.querySelectorAll('p, li')].filter(item => !item.querySelector('p, li'));
        const lines = (blocks.length ? blocks : [node]).flatMap(item =>
            (item.innerText || item.textContent).split(/\n+/)
        );
        const sections = [{ kind: 'base', label: '', lines: [] }];
        lines.flatMap(line => line.replace(MARK, '\n$1').split('\n')).forEach(raw => {
            const line = raw.trim();
            if (!line) return;
            const match = line.match(/^(Discente|Verdadeiro)\s*(\([^)]*\))?\s*[:.–—-]?\s*/i);
            if (!match) return void sections.at(-1).lines.push(line);
            const rest = capitalize(line.slice(match[0].length));
            sections.push({
                kind: match[1].toLowerCase(),
                label: capitalize(match[1].toLowerCase()),
                cost: (match[2] || '').replace(/[()]/g, ''),
                lines: rest ? [rest] : []
            });
        });
        return sections.filter(section => section.lines.length || section.kind !== 'base');
    }

    // ---------- 04.2 Escrita nas paginas ----------

    function headingBlock(circle) {
        const title = circle ? `Rituais conhecidos — ${circle}º círculo` : 'Rituais conhecidos';
        return el('h2', 'primm-book-heading', title);
    }

    function introBlock(ritual) {
        const head = el('div', 'primm-ritual-head');
        const symbol = el('div', 'primm-ritual-symbol');
        const name = plainText(ritual.title);
        const own = SYMBOLS[name] && `--primm-symbol-${SYMBOLS[name]}`;
        if (own && getComputedStyle(document.documentElement).getPropertyValue(own)) {
            const drawing = el('span', 'primm-ritual-drawing');
            drawing.style.setProperty('--symbol', `var(${own})`);
            symbol.append(drawing);
        } else if (ritual.image) {
            const dark = DARK_ON_LIGHT.includes(name);
            const image = el('img', dark ? 'primm-ritual-scan' : '');
            image.src = ritual.image;
            image.alt = '';
            image.style.filter = `url(#primm-ink-${ritual.ink}${dark ? '-dark' : ''})`;
            symbol.append(image);
        }
        const text = el('div', 'primm-ritual-text');
        const cost = PE_BY_CIRCLE[ritual.circle];
        text.append(
            el('h3', 'primm-ritual-title', ritual.title),
            el('div', 'primm-ritual-element', [ritual.element, cost && `${cost} PE`].filter(Boolean).join(' / '))
        );
        ritual.info.forEach(([name, value]) => {
            const row = el('div', 'primm-ritual-info');
            row.append(el('b', '', `${name}: `), value);
            text.append(row);
        });
        head.append(symbol, text);
        return head;
    }

    function sectionBlock(section) {
        const block = el('div', `primm-ritual-section primm-${section.kind}`);
        section.lines.forEach((line, i) => {
            const paragraph = el('p');
            if (!i && section.label) {
                paragraph.append(el('b', '', section.label), section.cost ? ` (${section.cost}) ` : ' ');
            }
            // Opcoes do texto base, como "Chamejar: ...", ganham destaque no nome.
            const option = section.kind === 'base' && line.match(/^(\p{Lu}[\p{L} ]{2,22}:)\s+(.+)$/su);
            if (option) paragraph.append(el('b', '', option[1]), ` ${option[2]}`);
            else paragraph.append(line);
            block.append(paragraph);
        });
        return block;
    }

    function ritualNode(ritual, blocks) {
        const node = el('article', 'primm-ritual');
        node.style.setProperty('--ink', ritual.color);
        node.append(...blocks);
        return node;
    }

    // Tira frases do fim do bloco ate ele caber; devolve um novo bloco com o que saiu.
    function splitBlock(block, fits) {
        const rest = block.cloneNode(false);
        while (!fits()) {
            const paragraph = block.lastElementChild;
            const text = paragraph?.lastChild;
            const sentences = text?.nodeType === Node.TEXT_NODE ? text.data.match(/.+?(?:[.!?;]+\s+|$)/gs) || [] : [];
            if (sentences.length > 1) {
                const moved = sentences.pop();
                text.data = sentences.join('');
                if (rest.firstElementChild?.dataset.from === 'split') {
                    rest.firstElementChild.prepend(moved);
                } else {
                    const tail = el('p');
                    tail.dataset.from = 'split';
                    tail.append(moved);
                    rest.prepend(tail);
                }
            } else if (block.childElementCount > 1) {
                rest.firstElementChild?.removeAttribute('data-from');
                rest.prepend(paragraph);
            } else {
                break;
            }
        }
        return rest.childElementCount ? rest : null;
    }

    // Distribui os rituais medindo a altura real. Um ritual so e dividido
    // quando nao cabe inteiro nem em uma pagina vazia.
    function paginate(rituals, ruler) {
        const pages = [];
        let page;
        const fits = () => ruler.scrollHeight <= ruler.clientHeight + 1;
        const turn = () => { ruler.replaceChildren(); page = []; pages.push(page); };
        const put = node => { ruler.append(node); page.push(node); };
        const drop = node => { node.remove(); page.pop(); };

        const ordered = rituals.map((ritual, i) => [ritual, i])
            .sort(([a, i], [b, j]) => (a.circle || 99) - (b.circle || 99) || i - j)
            .map(([ritual]) => ritual);
        let circle = null;
        ordered.forEach(ritual => {
            const blocks = () => [introBlock(ritual), ...ritual.sections.flatMap(section =>
                // O texto base flui paragrafo a paragrafo; Discente e Verdadeiro ficam inteiros.
                section.kind === 'base' ? section.lines.map(line => sectionBlock({ ...section, lines: [line] })) : sectionBlock(section)
            )];
            if (ritual.circle !== circle) {
                circle = ritual.circle;
                turn();
                put(headingBlock(circle));
            }
            const whole = ritualNode(ritual, blocks());
            put(whole);
            if (fits()) return;
            drop(whole);
            if (page.some(node => node.classList.contains('primm-ritual'))) {
                turn();
                put(whole);
                if (fits()) return;
                drop(whole);
            }
            // Passou por poucas linhas: letra um pouco menor evita uma pagina quase vazia.
            whole.classList.add('primm-compact');
            put(whole);
            if (fits()) return;
            drop(whole);
            // Maior que uma pagina: flui bloco a bloco e, se preciso, frase a frase.
            let part = ritualNode(ritual, []);
            put(part);
            const continuation = () => {
                turn();
                part = ritualNode(ritual, [el('h3', 'primm-ritual-title primm-ritual-more', `${ritual.title} (continuação)`)]);
                put(part);
            };
            blocks().forEach((block, i) => {
                part.append(block);
                if (fits() || !i) return;
                block.remove();
                continuation();
                part.append(block);
                while (!fits()) {
                    const rest = splitBlock(block, fits);
                    if (!rest) break;
                    block = rest;
                    continuation();
                    part.append(block);
                }
            });
        });
        if (!pages.length) pages.push([el('p', 'primm-book-empty', 'Nenhum ritual anotado ainda...')]);
        ruler.replaceChildren();
        return pages;
    }

    // Filtros que transformam a imagem da ficha em tinta da cor do elemento:
    // a luminancia vira opacidade (ou o inverso dela, no traco escuro sobre papel).
    function inkFilters() {
        const channel = (hex, i) => (parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255).toFixed(3);
        const filter = (id, hex, alpha) => `
            <filter id="primm-ink-${id}" color-interpolation-filters="sRGB">
                <feColorMatrix values="${[0, 1, 2].map(i => `0 0 0 0 ${channel(hex, i)}`).join(' ')} ${alpha}"/>
            </filter>`;
        const holder = el('div');
        holder.innerHTML = `<svg width="0" height="0" style="position:absolute" aria-hidden="true">${
            Object.entries({ ...ELEMENTS, neutro: NEUTRAL }).map(([name, hex]) =>
                filter(name, hex, '.4 .5 .3 0 -.05') + filter(`${name}-dark`, hex, '-1.6 -2.1 -1.2 0 3.15')
            ).join('')}</svg>`;
        return holder.firstElementChild;
    }

    // ---------- 04.3 O livro ----------

    function createBook(container) {
        const root = el('section', 'primm-book');
        const stage = el('div', 'primm-book-stage');
        const side = name => {
            const half = el('div', `primm-half primm-half-${name}`);
            const page = el('div', 'primm-page');
            half.append(page);
            return { half, page };
        };
        const left = side('left');
        const right = side('right');
        const cover = el('div', 'primm-book-cover');
        const rings = el('div', 'primm-book-rings');
        const ruler = el('div', 'primm-page primm-page-ruler');
        const footer = el('div', 'primm-book-footer');
        const quote = el('p', 'primm-book-quote');
        const nav = el('nav', 'primm-book-nav');
        const previous = el('button', '', '‹');
        const counter = el('span', 'primm-book-counter');
        const next = el('button', '', '›');
        const toList = el('button', 'primm-book-tolist', 'editar na lista');

        root.tabIndex = 0;
        root.dataset.state = 'closed';
        root.setAttribute('aria-label', 'Grimório de rituais');
        counter.setAttribute('aria-live', 'polite');
        previous.setAttribute('aria-label', 'Página anterior');
        next.setAttribute('aria-label', 'Próxima página');
        [previous, next, toList].forEach(button => { button.type = 'button'; });
        quote.append(QUOTE[0], el('br'), QUOTE[1]);
        nav.append(previous, counter, next);
        footer.append(quote, nav);
        stage.append(left.half, right.half, cover, rings);
        root.append(inkFilters(), stage, ruler, footer, toList);

        let pages = [];
        let rituals = [];
        let index = 0;        // primeira pagina visivel
        let busy = false;
        let alive = true;
        let measured = 0;

        const perView = () => (wide.matches ? 2 : 1);
        const views = () => Math.max(1, Math.ceil(pages.length / perView()));
        const fill = (page, i) => page.replaceChildren(...(pages[i] || []).map(node => node.cloneNode(true)));

        function show() {
            if (perView() === 2) {
                fill(left.page, index);
                fill(right.page, index + 1);
            } else {
                fill(right.page, index);
            }
            controls();
        }

        function controls() {
            const view = Math.floor(index / perView());
            counter.textContent = `${view + 1} / ${views()}`;
            previous.disabled = view === 0;
            next.disabled = view >= views() - 1;
            lastPage = index;
        }

        function layout() {
            const width = stage.clientWidth;
            if (!width || !rituals) return;
            measured = width;
            root.style.setProperty('--u', `${width / (perView() === 2 ? 600 : 300)}px`);
            pages = paginate(rituals, ruler);
            index = Math.min(index, pages.length - 1);
            index -= index % perView();
            show();
        }

        // Vira uma folha: a frente leva a pagina que sai; o verso, a que chega.
        async function go(direction) {
            const target = index + direction * perView();
            if (busy || target < 0 || target >= pages.length) return;
            if (motion.matches || perView() === 1) {
                index = target;
                show();
                return;
            }
            busy = true;
            const forward = direction > 0;
            const from = index;
            index = target;
            const leaf = el('div', 'primm-leaf');
            const face = (name, i) => {
                const node = el('div', `primm-half primm-half-${name} primm-leaf-face`);
                const page = el('div', 'primm-page');
                fill(page, i);
                node.append(page, el('div', 'primm-leaf-shade'));
                return node;
            };
            // A folha sempre mora no lado direito: frente = pagina direita, verso = esquerda.
            leaf.append(face('right', forward ? from + 1 : target + 1), face('left', forward ? target : from));
            leaf.dataset.turn = forward ? 'next' : 'previous';
            stage.append(leaf);
            fill(forward ? right.page : left.page, forward ? target + 1 : target);
            controls();
            await wait(TURN_MS);
            if (!alive) return;
            show();
            leaf.remove();
            busy = false;
        }

        async function load() {
            busy = true;
            const signature = signatureOf(container);
            rituals = await readRituals(container);
            if (!alive) return;
            root.dataset.signature = signature;
            const dc = container.querySelector('.ritual-dc-container input')?.value;
            root.querySelector('.primm-book-dc')?.remove();
            if (dc) footer.append(el('span', 'primm-book-dc', `DT dos rituais: ${dc}`));
            await Promise.race([
                Promise.all(['400', '700'].map(weight => document.fonts.load(`${weight} 18px "Primm Hand"`))
                    .concat(document.fonts.load('18px "Primm Brush"'))).catch(() => {}),
                wait(1200)
            ]);
            if (!alive) return;
            index = lastPage;
            layout();
            if (root.dataset.state === 'closed') {
                root.dataset.state = motion.matches ? 'open' : 'opening';
                if (!motion.matches) await wait(OPEN_MS);
                root.dataset.state = 'open';
            }
            busy = false;
        }

        previous.addEventListener('click', () => go(-1));
        next.addEventListener('click', () => go(1));
        toList.addEventListener('click', () => { listMode = true; sync(); });
        root.addEventListener('keydown', event => {
            if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
            event.preventDefault();
            go(event.key === 'ArrowRight' ? 1 : -1);
        });
        const resize = new ResizeObserver(() => {
            if (!busy && pages.length && Math.abs(stage.clientWidth - measured) > 1) layout();
        });

        container.append(root);
        container.dataset.primmBook = 'open';
        resize.observe(stage);
        load();

        return {
            root,
            container,
            refresh() {
                if (!busy && root.dataset.signature !== signatureOf(container)) load();
            },
            destroy() {
                alive = false;
                resize.disconnect();
                root.remove();
                delete container.dataset.primmBook;
            }
        };
    }

    // ---------- 04.4 Sincronia com a SPA ----------

    function openButton(container, visible) {
        let button = container.querySelector('.primm-book-reopen');
        if (!visible) return void button?.remove();
        if (button) return;
        button = el('button', 'button-primary primm-book-reopen', 'Abrir o grimório');
        button.type = 'button';
        button.addEventListener('click', () => { listMode = false; sync(); });
        container.querySelector('.tab-nav-container')?.after(button);
    }

    function sync() {
        const onSheet = location.pathname.split('/')[2] === AGENT;
        const container = onSheet ? document.getElementById(AGENT)?.querySelector('.sheet-tab-container') : null;
        const active = container?.querySelector('.tab-nav-container button.tab.active');
        // A aba Obras (secao 05) cobre a aba nativa, que continua marcada como ativa.
        const onTab = active?.textContent.trim().toUpperCase() === TAB && container.dataset.primmWorks !== 'open';
        // Sem o tema no Stylus o livro ficaria sem forma: mantem a lista nativa.
        const themed = getComputedStyle(document.documentElement).getPropertyValue('--primm-book').trim() !== '';
        const wanted = onTab && themed && !listMode;

        if (book && (!wanted || book.container !== container || !container.contains(book.root))) {
            book.destroy();
            book = null;
        }
        if (container) openButton(container, onTab && themed && listMode);
        if (!onTab) listMode = false;
        if (!wanted) return;
        if (book) book.refresh();
        else book = createBook(container);
    }

    // Reage ao clique na aba antes da proxima pintura, para a lista nao piscar.
    document.addEventListener('click', event => {
        if (event.target.closest?.('.tab-nav-container')) requestAnimationFrame(sync);
    });
    window.addEventListener('popstate', sync);
    window.setInterval(sync, 500);
    sync();
})();

/* 05 — OBRAS: galeria propria da Primm, em uma aba extra.
   Imagens e textos ficam no IndexedDB deste navegador; nada e enviado ao CRIS.
   Use "Salvar copia" para levar o acervo a outro computador ou guardar um backup. */

(() => {
    'use strict';

    // CONFIGURACAO
    const AGENT = 'Ogweb5PUssPiFXP9s1Mb';
    const TITLE = 'Obras de arte';
    const SUBTITLE = 'Coleção e Acervo Paranormal — Primm';
    const ELEMENTS = ['Sangue', 'Morte', 'Conhecimento', 'Energia', 'Medo'];
    const TECHNIQUES = ['Pintura a Óleo', 'Aquarela', 'Técnica Mista', 'Pigmento & Sangue', 'Nanquim', 'Carvão', 'Escultura', 'Digital'];
    const FRAMES = { carmim: 'Carmim', ouro: 'Ouro', bronze: 'Bronze', ebano: 'Ébano' };
    const MAX_SIDE = 2000;            // lado maior da imagem guardada, em px
    const KEEP_BELOW = 1.5 * 1048576; // arquivos menores sao guardados como vieram
    const BACKUP_TYPE = 'primm-obras';

    const frameNames = Object.keys(FRAMES);
    const plain = text => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
    const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

    function titleFromFile(file) {
        const name = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim().slice(0, 80);
        return name ? name.charAt(0).toUpperCase() + name.slice(1) : 'Sem título';
    }

    function el(tag, className, ...children) {
        const node = document.createElement(tag);
        if (className) node.className = className;
        node.append(...children.filter(child => child !== null && child !== undefined));
        return node;
    }

    function button(label, className, onClick) {
        const node = el('button', className, label);
        node.type = 'button';
        node.addEventListener('click', onClick);
        return node;
    }

    // ---------- 05.1 Acervo (IndexedDB) ----------

    const store = (() => {
        let connection = null;

        function open() {
            connection ||= new Promise((resolve, reject) => {
                const request = indexedDB.open('primm-obras', 1);
                request.onupgradeneeded = () => request.result.createObjectStore('obras', { keyPath: 'id' });
                request.onsuccess = () => resolve(request.result);
                request.onerror = () => { connection = null; reject(request.error); };
            });
            return connection;
        }

        async function run(mode, action) {
            const db = await open();
            return new Promise((resolve, reject) => {
                const transaction = db.transaction('obras', mode);
                const request = action(transaction.objectStore('obras'));
                transaction.oncomplete = () => resolve(request?.result);
                transaction.onerror = transaction.onabort = () => reject(transaction.error);
            });
        }

        return {
            all: async () => (await run('readonly', table => table.getAll())).sort((a, b) => a.created - b.created),
            save: work => run('readwrite', table => table.put(work)),
            remove: id => run('readwrite', table => table.delete(id))
        };
    })();

    // Reduz fotos grandes para o acervo nao lotar o navegador. GIF fica intacto (animacao).
    async function prepareImage(file) {
        if (!file.type.startsWith('image/')) throw new Error(`"${file.name}" não é uma imagem.`);
        let bitmap;
        try {
            bitmap = await createImageBitmap(file);
        } catch (_) {
            if (file.type === 'image/svg+xml') return file;
            throw new Error(`Não consegui abrir "${file.name}". Tente salvar como JPG ou PNG.`);
        }
        const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
        if (file.type === 'image/gif' || (scale === 1 && file.size <= KEEP_BELOW)) return new Blob([file], { type: file.type });
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(bitmap.width * scale);
        canvas.height = Math.round(bitmap.height * scale);
        canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        bitmap.close();
        const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/webp', .9));
        return blob && blob.size < file.size ? blob : new Blob([file], { type: file.type });
    }

    // ---------- 05.2 Estado ----------

    let works = [];
    let urls = new Map();   // id -> object URL da imagem
    let query = '';
    let opened = false;     // aba Obras selecionada
    let panel = null;
    let loaded = null;

    function urlOf(work) {
        if (!urls.has(work.id)) urls.set(work.id, URL.createObjectURL(work.image));
        return urls.get(work.id);
    }

    function forget(id) {
        if (urls.has(id)) URL.revokeObjectURL(urls.get(id));
        urls.delete(id);
    }

    async function reload() {
        works = await store.all();
        panel?.render();
    }

    async function persist(work) {
        await store.save(work);
        forget(work.id);
        navigator.storage?.persist?.().catch(() => {});
        await reload();
    }

    const explain = error => (error?.name === 'QuotaExceededError'
        ? 'O navegador está sem espaço para guardar mais imagens.'
        : error?.message || 'Algo deu errado ao guardar a obra.');

    // Varias imagens de uma vez viram varias obras, com o nome do arquivo como titulo.
    async function addMany(files) {
        const failures = [];
        let added = 0;
        for (const file of files) {
            try {
                const image = await prepareImage(file);
                await store.save({
                    id: newId(), created: Date.now() + added, image,
                    title: titleFromFile(file),
                    technique: '', elements: [], description: '', frame: frameNames[(works.length + added) % frameNames.length]
                });
                added++;
            } catch (error) {
                failures.push(explain(error));
            }
        }
        navigator.storage?.persist?.().catch(() => {});
        await reload();
        const summary = added ? `${added} ${added === 1 ? 'obra pendurada' : 'obras penduradas'}. Use Inspecionar para completar os dados.` : '';
        panel?.notify([summary, ...failures].filter(Boolean).join(' '), failures.length > 0);
    }

    // ---------- 05.3 Pecas visuais ----------

    function framed(work, className = '') {
        const image = el('img');
        image.src = urlOf(work);
        image.alt = work.title;
        image.draggable = false;
        const frame = el('div', `primm-frame ${className}`.trim(), image);
        frame.dataset.frame = frameNames.includes(work.frame) ? work.frame : 'ouro';
        return frame;
    }

    const metaOf = work => [work.technique, work.elements.join(' / ')].filter(Boolean).join(' • ');

    function dialog(className, label) {
        const node = el('dialog', `primm-dialog ${className}`);
        node.setAttribute('aria-label', label);
        node.addEventListener('close', () => node.remove());
        node.addEventListener('mousedown', event => { if (event.target === node) node.close(); });
        document.body.append(node);
        return node;
    }

    // ---------- 05.4 Registrar / editar ----------

    function openForm(work = null, initialFile = null) {
        const node = dialog('primm-form-dialog', work ? 'Editar obra' : 'Registrar nova obra');
        const form = el('form', 'primm-form');
        const error = el('p', 'primm-form-error');
        error.setAttribute('role', 'alert');
        let image = work?.image || null;
        let preview = null;

        const picker = el('input');
        picker.type = 'file';
        picker.accept = 'image/*';
        picker.multiple = !work;
        picker.hidden = true;
        const drop = button('', 'primm-drop', () => picker.click());

        const field = (label, input) => el('label', 'primm-field', el('span', '', label), input);
        const title = el('input');
        title.maxLength = 80;
        title.value = work?.title || '';
        const technique = el('input');
        technique.maxLength = 60;
        technique.value = work?.technique || '';
        technique.setAttribute('list', 'primm-techniques');
        const suggestions = el('datalist', '', ...TECHNIQUES.map(name => {
            const option = el('option');
            option.value = name;
            return option;
        }));
        suggestions.id = 'primm-techniques';
        const description = el('textarea');
        description.rows = 4;
        description.maxLength = 1500;
        description.value = work?.description || '';

        const choice = (type, name, value, label, checked) => {
            const input = el('input');
            Object.assign(input, { type, name, value, checked });
            return el('label', `primm-choice primm-choice-${plain(value)}`, input, el('span', '', label));
        };
        const elements = el('div', 'primm-choices', ...ELEMENTS.map(name =>
            choice('checkbox', 'element', name, name, !!work?.elements.includes(name))));
        const current = work?.frame || frameNames[works.length % frameNames.length];
        const frames = el('div', 'primm-choices', ...frameNames.map(name =>
            choice('radio', 'frame', name, FRAMES[name], name === current)));

        function showPreview() {
            drop.replaceChildren();
            if (preview) URL.revokeObjectURL(preview);
            preview = image ? URL.createObjectURL(image) : null;
            if (!preview) {
                drop.append(el('b', '', 'Escolher imagem'), el('span', '', 'do computador, ou arraste e solte aqui, ou cole com Ctrl/Cmd + V'));
                return;
            }
            const picture = el('img');
            picture.src = preview;
            picture.alt = '';
            const frame = el('div', 'primm-frame', picture);
            frame.dataset.frame = form.elements.frame?.value || current;
            drop.append(frame, el('span', '', 'Trocar imagem'));
        }

        async function take(files) {
            const list = [...files].filter(file => file.type.startsWith('image/'));
            error.textContent = list.length ? '' : 'Escolha um arquivo de imagem (JPG, PNG, WEBP ou GIF).';
            if (!list.length) return;
            if (list.length > 1 && !work) {
                node.close();
                return addMany(list);
            }
            try {
                image = await prepareImage(list[0]);
                if (!title.value) title.value = titleFromFile(list[0]);
                showPreview();
            } catch (problem) {
                error.textContent = explain(problem);
            }
        }

        picker.addEventListener('change', () => { take(picker.files); picker.value = ''; });
        node.addEventListener('dragover', event => { event.preventDefault(); drop.classList.add('primm-over'); });
        node.addEventListener('dragleave', () => drop.classList.remove('primm-over'));
        node.addEventListener('drop', event => {
            event.preventDefault();
            drop.classList.remove('primm-over');
            take(event.dataTransfer.files);
        });
        node.addEventListener('paste', event => {
            if (event.clipboardData.files.length) { event.preventDefault(); take(event.clipboardData.files); }
        });
        frames.addEventListener('change', showPreview);

        const submit = el('button', 'button-primary', work ? 'Salvar' : 'Pendurar obra');
        submit.type = 'submit';
        form.append(
            el('h2', '', work ? 'Editar obra' : 'Registrar nova obra'),
            el('div', 'primm-form-grid',
                el('div', '', drop, picker, el('div', 'primm-field', el('span', '', 'Moldura'), frames)),
                el('div', '', field('Título', title), field('Técnica', technique), suggestions,
                    el('div', 'primm-field', el('span', '', 'Elementos'), elements), field('Descrição e efeito', description))),
            error,
            el('div', 'primm-dialog-actions', button('Cancelar', 'primm-ghost', () => node.close()), submit)
        );
        form.addEventListener('submit', async event => {
            event.preventDefault();
            if (!image) return void (error.textContent = 'Falta escolher a imagem da obra.');
            if (!title.value.trim()) { title.focus(); return void (error.textContent = 'Dê um título para a obra.'); }
            submit.disabled = true;
            try {
                await persist({
                    id: work?.id || newId(),
                    created: work?.created || Date.now(),
                    image,
                    title: title.value.trim(),
                    technique: technique.value.trim(),
                    elements: [...form.querySelectorAll('input[name="element"]:checked')].map(input => input.value),
                    description: description.value.trim(),
                    frame: form.elements.frame.value
                });
                node.close();
            } catch (problem) {
                error.textContent = explain(problem);
                submit.disabled = false;
            }
        });
        node.addEventListener('close', () => { if (preview) URL.revokeObjectURL(preview); });
        node.append(form);
        showPreview();
        node.showModal();
        if (initialFile) take([initialFile]);
    }

    // ---------- 05.5 Inspecionar e exibir ----------

    function openInspect(work) {
        const node = dialog('primm-inspect', work.title);
        const remove = button('Apagar', 'primm-ghost primm-danger', async () => {
            if (!remove.dataset.sure) {
                remove.dataset.sure = 'true';
                remove.textContent = 'Apagar mesmo?';
                setTimeout(() => { delete remove.dataset.sure; remove.textContent = 'Apagar'; }, 4000);
                return;
            }
            await store.remove(work.id);
            node.close();
            forget(work.id);
            reload();
        });
        const meta = metaOf(work);
        node.append(
            framed(work, 'primm-frame-natural'),
            el('div', 'primm-inspect-text',
                el('h2', '', work.title),
                meta ? el('p', 'primm-work-meta', meta) : null,
                el('p', 'primm-inspect-description', work.description || 'Sem descrição ainda.'),
                el('div', 'primm-dialog-actions',
                    remove,
                    button('Editar', 'primm-ghost', () => { node.close(); openForm(work); }),
                    button('Exibir Obra', 'button-primary', () => { node.close(); openExhibit(work); })))
        );
        const close = button('×', 'primm-close', () => node.close());
        close.setAttribute('aria-label', 'Fechar');
        node.append(close);
        node.showModal();
    }

    // Tela cheia, sem nada da ficha: boa para compartilhar a tela com a mesa.
    function openExhibit(work) {
        const list = visible().some(item => item.id === work.id) ? visible() : works;
        let index = list.findIndex(item => item.id === work.id);
        const node = dialog('primm-exhibit', 'Exibição');
        const wall = el('div', 'primm-wall');
        function show() {
            const item = list[index];
            const meta = metaOf(item);
            wall.replaceChildren(
                framed(item, 'primm-frame-natural'),
                el('div', 'primm-plaque', el('strong', '', item.title), meta ? el('span', '', meta) : null)
            );
        }
        const step = amount => { index = (index + amount + list.length) % list.length; show(); };
        const close = button('×', 'primm-close', () => node.close());
        close.setAttribute('aria-label', 'Fechar');
        node.append(wall, close);
        if (list.length > 1) {
            const previous = button('‹', 'primm-arrow primm-arrow-left', () => step(-1));
            const next = button('›', 'primm-arrow primm-arrow-right', () => step(1));
            previous.setAttribute('aria-label', 'Obra anterior');
            next.setAttribute('aria-label', 'Próxima obra');
            node.append(previous, next);
            node.addEventListener('keydown', event => {
                if (event.key === 'ArrowLeft') step(-1);
                if (event.key === 'ArrowRight') step(1);
            });
        }
        wall.addEventListener('click', event => { if (event.target === wall) node.close(); });
        show();
        node.showModal();
    }

    // ---------- 05.6 Copia de seguranca ----------

    const toDataUrl = blob => new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(blob);
    });

    async function exportBackup() {
        if (!works.length) return panel?.notify('Ainda não há obras para salvar.');
        const items = [];
        for (const work of works) items.push({ ...work, image: await toDataUrl(work.image) });
        const link = el('a');
        link.href = URL.createObjectURL(new Blob([JSON.stringify({ type: BACKUP_TYPE, version: 1, items })], { type: 'application/json' }));
        link.download = `obras-primm-${new Date().toISOString().slice(0, 10)}.json`;
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 10000);
        panel?.notify(`Cópia com ${works.length} ${works.length === 1 ? 'obra' : 'obras'} salva nos downloads.`);
    }

    async function importBackup(file) {
        try {
            const data = JSON.parse(await file.text());
            if (data?.type !== BACKUP_TYPE || !Array.isArray(data.items)) throw new Error();
            const text = (value, limit) => String(value ?? '').slice(0, limit);
            let count = 0;
            for (const item of data.items) {
                if (!/^data:image\/[\w.+-]+;base64,/.test(item?.image || '')) continue;
                const id = text(item.id, 60) || newId();
                await store.save({
                    id,
                    created: Number(item.created) || Date.now(),
                    image: await (await fetch(item.image)).blob(),
                    title: text(item.title, 80) || 'Sem título',
                    technique: text(item.technique, 60),
                    elements: ELEMENTS.filter(name => item.elements?.includes?.(name)),
                    description: text(item.description, 1500),
                    frame: frameNames.includes(item.frame) ? item.frame : 'ouro'
                });
                forget(id);
                count++;
            }
            await reload();
            panel?.notify(`${count} ${count === 1 ? 'obra restaurada' : 'obras restauradas'}.`);
        } catch (_) {
            panel?.notify('Esse arquivo não é uma cópia do acervo.', true);
        }
    }

    // ---------- 05.7 Painel da aba ----------

    function visible() {
        const words = plain(query).split(/\s+/).filter(Boolean);
        return works.filter(work => {
            const text = plain([work.title, work.technique, ...work.elements, work.description].join(' '));
            return words.every(word => text.includes(word));
        });
    }

    function card(work) {
        const meta = metaOf(work);
        const picture = framed(work);
        picture.addEventListener('click', () => openInspect(work));
        return el('article', 'primm-work',
            picture,
            el('h3', '', work.title),
            meta ? el('p', 'primm-work-meta', meta) : null,
            work.description ? el('p', 'primm-work-description', work.description) : null,
            el('div', 'primm-work-actions',
                button('Inspecionar', 'primm-ghost primm-icon-search', () => openInspect(work)),
                button('Exibir Obra', 'primm-ghost primm-icon-open', () => openExhibit(work))));
    }

    function createPanel() {
        const root = el('section', 'primm-works');
        root.setAttribute('aria-label', TITLE);
        const grid = el('div', 'primm-works-grid');
        const notice = el('p', 'primm-works-notice');
        notice.setAttribute('role', 'status');
        const filter = el('input', 'primm-works-filter');
        filter.type = 'search';
        filter.placeholder = 'Filtrar obras...';
        filter.setAttribute('aria-label', 'Filtrar obras');
        filter.value = query;
        filter.addEventListener('input', () => { query = filter.value; render(); });
        const restore = el('input');
        restore.type = 'file';
        restore.accept = '.json,application/json';
        restore.hidden = true;
        restore.addEventListener('change', () => { if (restore.files[0]) importBackup(restore.files[0]); restore.value = ''; });

        root.append(
            el('header', 'primm-works-header', el('h2', '', TITLE), el('p', '', SUBTITLE)),
            grid,
            notice,
            el('footer', 'primm-works-footer', button('+ Registrar Nova Obra', 'button-primary', () => openForm()), filter),
            el('div', 'primm-works-backup', button('Salvar cópia', '', exportBackup), button('Restaurar cópia', '', () => restore.click()), restore)
        );
        root.addEventListener('dragover', event => {
            if (![...event.dataTransfer.types].includes('Files')) return;
            event.preventDefault();
            root.classList.add('primm-over');
        });
        root.addEventListener('dragleave', event => { if (!root.contains(event.relatedTarget)) root.classList.remove('primm-over'); });
        root.addEventListener('drop', event => {
            event.preventDefault();
            root.classList.remove('primm-over');
            const files = [...event.dataTransfer.files].filter(file => file.type.startsWith('image/'));
            if (files.length === 1) openForm(null, files[0]);
            else if (files.length) addMany(files);
        });

        let timer = 0;
        function notify(message, isError = false) {
            clearTimeout(timer);
            notice.textContent = message;
            notice.classList.toggle('primm-error', isError);
            timer = setTimeout(() => { notice.textContent = ''; }, isError ? 9000 : 6000);
        }

        function render() {
            const list = visible();
            const scroll = grid.scrollTop;
            if (list.length) {
                grid.replaceChildren(...list.map(card));
            } else if (works.length) {
                grid.replaceChildren(el('p', 'primm-works-empty', 'Nenhuma obra encontrada com esse filtro.'));
            } else {
                const first = button('', 'primm-works-first', () => openForm());
                const frame = el('div', 'primm-frame', el('span', '', '+'));
                frame.dataset.frame = 'ouro';
                first.append(frame, el('b', '', 'Pendurar a primeira obra'), el('span', '', 'Clique para escolher uma imagem do computador, ou arraste aqui.'));
                grid.replaceChildren(first);
            }
            grid.scrollTop = scroll;
        }

        render();
        return { root, render, notify };
    }

    // ---------- 05.8 Aba e sincronia com a SPA ----------

    function setOpen(value) {
        opened = value;
        sync();
    }

    function ensureTab(container) {
        const model = container.querySelector('.tab-nav-container button.tab:not(.primm-works-tab)');
        if (!model) return null;
        let tab = container.querySelector('.primm-works-tab');
        if (!tab) {
            tab = model.cloneNode(false); // herda o escopo de CSS do CRIS, sem eventos
            tab.className = 'tab primm-works-tab';
            tab.type = 'button';
            tab.textContent = 'OBRAS';
            tab.addEventListener('click', () => setOpen(true));
            model.parentElement.append(tab);
        }
        tab.classList.toggle('primm-selected', opened);
        return tab;
    }

    function sync() {
        const onSheet = location.pathname.split('/')[2] === AGENT;
        const container = onSheet ? document.getElementById(AGENT)?.querySelector('.sheet-tab-container') : null;
        // Sem o tema no Stylus a galeria ficaria sem forma: nem mostra a aba.
        const themed = getComputedStyle(document.documentElement).getPropertyValue('--primm-frame-ouro').trim() !== '';
        const tab = container && themed ? ensureTab(container) : null;
        if (!tab) {
            if (container) container.querySelector('.primm-works-tab')?.remove();
            opened = opened && !!container && themed;
        }
        if (!tab || !opened) {
            panel?.root.remove();
            panel = null;
            if (container) delete container.dataset.primmWorks;
            return;
        }
        if (panel && container.contains(panel.root)) return;
        panel?.root.remove();
        container.dataset.primmWorks = 'open';
        panel = createPanel();
        container.append(panel.root);
        loaded ||= reload().catch(() => {
            loaded = null;
            panel?.notify('O navegador bloqueou o armazenamento local (janela anônima?). As obras não poderão ser guardadas.', true);
        });
    }

    // Fase de captura: fecha a galeria antes de o CRIS e o grimorio tratarem o clique.
    document.addEventListener('click', event => {
        const tab = event.target.closest?.('.tab-nav-container button.tab');
        if (opened && tab && !tab.classList.contains('primm-works-tab')) setOpen(false);
    }, true);
    window.addEventListener('popstate', sync);
    window.setInterval(sync, 500);
    sync();
})();

/* 06 — COMBATE: arma ilustrada, teste e alcance a vista em cada ataque.
   Os cartoes continuam sendo os do CRIS (rolar, abrir, editar); aqui so acrescentamos
   o que ja existe dentro deles. A municao e um contador local, guardado neste navegador. */

(() => {
    'use strict';

    // CONFIGURACAO
    const AGENT = 'Ogweb5PUssPiFXP9s1Mb';
    const TAB = 'COMBATE';
    const TITLE = 'Combate & Ataques';
    const SUBTITLE = 'A Arte da Violência Paranormal';
    const DEFAULT_AMMO = 6;
    const AMMO_KEY = `primm-municao-${AGENT}`;
    // Palavra no nome do ataque -> desenho (--primm-weapon-* no Stylus). Vale a primeira que bater.
    const WEAPONS = [
        ['revolver', /pistola|revolver|garrucha/],
        ['fuzil', /fuzil|rifle|espingarda|metralhadora|escopeta|carabina|bazuca/],
        ['punhal', /punhal|faca|adaga|canivete|navalha|estilete|bisturi|pincel/],
        ['espada', /espada|katana|sabre|florete|machete|facao|gladio/],
        ['machado', /machad|martelo|marreta|picareta|foice/],
        ['arco', /\barco\b|besta|balestra|flecha/]
    ];

    const plain = text => text.normalize('NFD').replace(/\p{M}/gu, '').trim().toLowerCase();
    const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
    const el = (tag, className, text) => {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text) node.textContent = text;
        return node;
    };

    let details = new Map();  // assinatura do cartao -> dados lidos de dentro dele
    let reading = false;
    let wasOnTab = false;

    // ---------- 06.1 Leitura ----------

    const bodyOf = card => card.querySelector('.only-sheet-content-container, .content');
    const titleOf = card => card.querySelector('.title')?.textContent.trim() || '';
    const signatureOf = card => [titleOf(card), ...[...card.querySelectorAll('.header .item-info:not(.primm-extra) span')]
        .map(node => node.textContent.trim())].join('|');

    function readBody(card) {
        const data = {};
        bodyOf(card).querySelectorAll('.item-info').forEach(node => {
            const [name, ...value] = node.textContent.split(':');
            data[plain(name)] = value.join(':').trim();
        });
        return {
            bonus: Number.parseInt(data['ataque bonus'], 10) || 0,
            damage: data['tipo de dano'] || '',
            range: data.alcance || '',
            skill: data.pericia || ''
        };
    }

    // O CRIS so cria os detalhes com o cartao aberto: abre escondido, le e fecha de novo.
    async function readClosed(cards) {
        reading = true;
        const toggle = card => card.querySelector('.show-more')?.click();
        try {
            cards.forEach(card => { card.dataset.primmReading = ''; toggle(card); });
            for (let i = 0; i < 40 && !cards.every(bodyOf); i++) await wait(25);
            cards.filter(bodyOf).forEach(card => {
                details.set(signatureOf(card), readBody(card));
                toggle(card);
            });
            await wait(60);
        } finally {
            cards.forEach(card => {
                delete card.dataset.primmReading;
                if (!details.has(signatureOf(card))) details.set(signatureOf(card), null);
            });
            reading = false;
        }
    }

    // Bonus atual da pericia, direto da tabela da ficha; null se ela nao estiver la.
    function skillBonus(name) {
        const wanted = plain(name);
        const row = [...document.querySelectorAll('.skills-table tbody tr')].find(item =>
            plain(item.querySelector('.naked-button')?.textContent || '').replace(/[*+]/g, '').trim() === wanted);
        if (!row) return null;
        return Number.parseInt(row.querySelector('.skill-bonus')?.textContent.replace(/[^\d-]/g, ''), 10) || 0;
    }

    function weaponOf(title, data) {
        const name = plain(title);
        const match = WEAPONS.find(([, pattern]) => pattern.test(name));
        if (match) return match[0];
        if (isFirearm(data)) return 'revolver';
        return plain(data?.skill || '') === 'pontaria' ? 'arco' : 'cruzadas';
    }

    const isFirearm = data => plain(data?.damage || '') === 'balistico';

    function kindOf(data) {
        const skill = plain(data.skill);
        const kind = isFirearm(data) ? 'Arma de Fogo' : skill === 'luta' ? 'Corpo a Corpo' : skill === 'pontaria' ? 'À Distância' : '';
        return [kind, data.damage].filter(value => value && value !== '-').join(' • ');
    }

    // ---------- 06.2 Municao ----------

    function ammoStore() {
        try { return JSON.parse(localStorage.getItem(AMMO_KEY)) || {}; } catch (_) { return {}; }
    }

    function ammoOf(title) {
        const saved = ammoStore()[title];
        const max = Math.max(1, Number(saved?.max) || DEFAULT_AMMO);
        return { max, now: Math.max(0, Math.min(max, Number(saved?.now ?? max))) };
    }

    function saveAmmo(title, now, max) {
        const limit = Math.max(1, Math.min(999, Math.trunc(max) || 1));
        const all = ammoStore();
        all[title] = { max: limit, now: Math.max(0, Math.min(limit, Math.trunc(now) || 0)) };
        try { localStorage.setItem(AMMO_KEY, JSON.stringify(all)); } catch (_) {}
    }

    function ammoRow(card) {
        const row = el('div', 'item-info primm-extra primm-ammo');
        const action = (label, hint, change) => {
            const button = el('button', '', label);
            button.type = 'button';
            button.title = hint;
            button.setAttribute('aria-label', hint);
            button.addEventListener('click', () => {
                const { now, max } = ammoOf(titleOf(card));
                saveAmmo(titleOf(card), ...change(now, max));
                renderAmmo(card);
            });
            return button;
        };
        const field = (className, hint, apply) => {
            const input = el('input', className);
            input.inputMode = 'numeric';
            input.maxLength = 3;
            input.setAttribute('aria-label', hint);
            input.title = hint;
            input.addEventListener('focus', () => input.select());
            input.addEventListener('keydown', event => { if (event.key === 'Enter') input.blur(); });
            input.addEventListener('change', () => {
                const { now, max } = ammoOf(titleOf(card));
                const value = /^\d+$/.test(input.value.trim()) ? Number(input.value) : null;
                if (value !== null) saveAmmo(titleOf(card), ...apply(value, now, max));
                renderAmmo(card);
            });
            return input;
        };
        row.append(
            el('h3', '', 'Munição:'),
            action('−', 'Gastar uma bala', (now, max) => [now - 1, max]),
            field('primm-ammo-now', 'Balas restantes', (value, now, max) => [value, max]),
            el('span', '', '/'),
            field('primm-ammo-max', 'Capacidade da arma', (value, now, max) => [now === max ? value : now, value]),
            action('↻', 'Recarregar', (now, max) => [max, max])
        );
        // O cabecalho do CRIS abre e fecha o cartao ao ser clicado.
        row.addEventListener('click', event => event.stopPropagation());
        return row;
    }

    function renderAmmo(card) {
        const row = card.querySelector('.primm-ammo');
        if (!row) return;
        const { now, max } = ammoOf(titleOf(card));
        const [current, limit] = row.querySelectorAll('input');
        if (document.activeElement !== current) current.value = String(now);
        if (document.activeElement !== limit) limit.value = String(max);
        row.querySelector('button').disabled = now === 0;
        row.classList.toggle('primm-empty', now === 0);
    }

    // ---------- 06.3 Cartao ----------

    function setText(parent, className, text, create) {
        let node = parent.querySelector(`.${className}`);
        if (!text) return void node?.remove();
        if (!node) {
            node = create();
            node.classList.add(className);
        }
        const target = node.querySelector('span') || node;
        if (target.textContent !== text) target.textContent = text;
    }

    function decorate(card) {
        const rows = card.querySelector('.header .item-info-container');
        const firstRow = card.querySelector('.header .first-row');
        if (!rows || !firstRow) return;
        const signature = signatureOf(card);
        if (bodyOf(card) && !reading) details.set(signature, readBody(card)); // aberto: acompanha edicoes
        const data = details.get(signature);

        let art = card.querySelector('.primm-attack-art');
        if (!art) {
            art = el('div', 'primm-attack-art');
            art.setAttribute('aria-hidden', 'true');
            card.prepend(art);
        }
        const weapon = weaponOf(titleOf(card), data);
        if (art.dataset.weapon !== weapon) art.dataset.weapon = weapon;

        setText(firstRow.parentElement, 'primm-attack-kind', data ? kindOf(data) : '', () => {
            const node = el('p');
            firstRow.after(node);
            return node;
        });
        const extra = (className, label, value) => setText(rows, className, value, () => {
            const node = el('div', 'item-info primm-extra');
            const heading = el('h3', '', `${label}: `);
            heading.append(el('span'));
            node.append(heading);
            rows.insertBefore(node, rows.querySelector('.primm-ammo'));
            return node;
        });
        const skill = data?.skill && data.skill !== '-' ? data.skill : '';
        const base = skill ? skillBonus(skill) : null;
        const total = (base || 0) + (data?.bonus || 0);
        const shown = base === null && !total ? '' : ` (${total < 0 ? '−' : '+'}${Math.abs(total)})`;
        extra('primm-attack-test', 'Teste', skill && skill + shown);
        extra('primm-attack-range', 'Alcance', data ? (data.range && data.range !== '-' ? data.range : '—') : '');

        const ammo = rows.querySelector('.primm-ammo');
        if (isFirearm(data) && !ammo) rows.append(ammoRow(card));
        else if (!isFirearm(data)) ammo?.remove();
        renderAmmo(card);
    }

    // ---------- 06.4 Sincronia com a SPA ----------

    function sync() {
        const onSheet = location.pathname.split('/')[2] === AGENT;
        const container = onSheet ? document.getElementById(AGENT)?.querySelector('.sheet-tab-container') : null;
        const active = container?.querySelector('.tab-nav-container button.tab.active');
        const themed = getComputedStyle(document.documentElement).getPropertyValue('--primm-weapon-punhal').trim() !== '';
        const onTab = !!active && themed && active.textContent.trim().toUpperCase() === TAB && container.dataset.primmWorks !== 'open';
        if (!onTab) {
            if (container) delete container.dataset.primmCombat;
            wasOnTab = false;
            return;
        }
        const tab = [...container.children].find(node => node.matches('div.tab'));
        if (!tab) return;
        container.dataset.primmCombat = '';
        if (!wasOnTab && !reading) details = new Map(); // ao voltar para a aba, rele tudo
        wasOnTab = true;
        if (!tab.querySelector('.primm-combat-header')) {
            const header = el('header', 'primm-combat-header');
            header.append(el('h2', '', TITLE), el('p', '', SUBTITLE));
            tab.prepend(header);
        }
        const cards = [...tab.querySelectorAll('.align-card .card')];
        cards.forEach(decorate);
        const unread = cards.filter(card => !bodyOf(card) && !details.has(signatureOf(card)));
        if (unread.length && !reading) readClosed(unread).then(sync);
    }

    document.addEventListener('click', event => {
        if (event.target.closest?.('.tab-nav-container')) requestAnimationFrame(sync);
    });
    window.addEventListener('popstate', sync);
    window.setInterval(sync, 500);
    sync();
})();
