// ==UserScript==
// @name         PANACEA
// @namespace    panacea-cris-geral
// @version      3.9
// @updateURL    https://raw.githubusercontent.com/Fulminat0/RPG/main/js/panacea.user.js
// @downloadURL  https://raw.githubusercontent.com/Fulminat0/RPG/main/js/panacea.user.js
// @match        https://crisordemparanormal.com/*
// @grant        none
// @run-at       document-idle
// ==/UserScript==

/* 01 — INFECÇÃO E SANIDADE */

(() => {
    'use strict';

    // 01 — CONFIGURAÇÃO DO MESTRE
    // infection: false = infecção oculta; true = infecção disponível na ficha.
    // Altere aqui quando um personagem for infectado. O estágio salvo é preservado.
    const characters = {
        '3cVHsE68mKuu0q8utzJN': { name: 'Feliciano', infection: true,  max: 7, critical: 6 },
        '4yvJUFYfwpDRdnB1mw8k': { name: 'Antônio',   infection: false, max: 5, critical: 4 }
    };
    const sanityCurve = 1.2;
    const root = document.documentElement;
    root.dataset.panaceaVersion = '3.9';
    const states = new Map();
    const clamp = (value, max) => Math.max(0, Math.min(max, Math.trunc(Number(value) || 0)));

    function setVar(name, value) {
        const text = String(value);
        if (root.style.getPropertyValue(name) !== text || root.style.getPropertyPriority(name) !== 'important') {
            root.style.setProperty(name, text, 'important');
        }
    }
    // Estado compartilhado: CSS e fundo procedural recebem o mesmo valor.
    function publishInfection(id, value, max) {
        const stage = infectionEnabled(id) ? clamp(value, max) : 0;
        setVar('--infc-max', max);
        setVar('--infc', stage);
        const changed = root.dataset.panaceaInfc !== String(stage) ||
            root.dataset.panaceaInfcMax !== String(max) ||
            root.dataset.panaceaInfcAgent !== id;
        if (!changed) return;
        root.dataset.panaceaInfc = String(stage);
        root.dataset.panaceaInfcMax = String(max);
        root.dataset.panaceaInfcAgent = id;
        document.dispatchEvent(new CustomEvent('panacea:infection', {
            detail: { id, stage, max }
        }));
    }
    function getContext() {
        const id = location.pathname.match(/^\/agente\/([^/]+)/)?.[1];
        const config = characters[id];
        const sheet = config && document.getElementById(id);
        return sheet ? { id, config, sheet } : null;
    }
    function getState(id, max) {
        if (!states.has(id)) {
            let value = 0;
            try { value = clamp(localStorage.getItem(`panacea-infc-${id}`), max); } catch (_) {}
            states.set(id, value);
        }
        return states.get(id);
    }
    function findBar(scope, label) {
        return [...scope.querySelectorAll('.info-bar-container')].find(el =>
            el.querySelector('.info-bar-label')?.textContent.trim().toUpperCase() === label
        );
    }

    // 02 — Barra independente; preserva os seletores usados no CSS do Feliciano.
    function mount({ id, config, sheet }) {
        if (!infectionEnabled(id)) return;
        const wrapper = sheet.querySelector('.info-bar-wrapper');
        if (!wrapper || wrapper.querySelector('.panacea-infc')) return;
        const source = findBar(wrapper, 'ESFORÇO');
        if (!source) return;
        const { max, critical } = config;
        const bar = document.createElement('div');
        bar.className = 'info-bar-container panacea-infc';
        bar.dataset.agent = id;
        bar.style.setProperty('--infc-max', max);
        bar.innerHTML = `
            <div class="panacea-infc-heading">
                <span class="info-bar-label">INFECÇÃO</span>
                <output class="panacea-infc-value" aria-live="polite"></output>
            </div>
            <div class="panacea-infc-panel" role="group" aria-label="Nível de infecção">
                <div class="panacea-infc-controls">
                    <button type="button" data-step="-2" aria-label="Reduzir infecção em 2">«</button>
                    <button type="button" data-step="-1" aria-label="Reduzir infecção em 1">‹</button>
                </div>
                <div class="panacea-biohazard-track" role="group" aria-label="Estágios de infecção"></div>
                <div class="panacea-infc-controls">
                    <button type="button" data-step="1" aria-label="Aumentar infecção em 1">›</button>
                    <button type="button" data-step="2" aria-label="Aumentar infecção em 2">»</button>
                </div>
            </div>`;
        const track = bar.querySelector('.panacea-biohazard-track');
        const output = bar.querySelector('.panacea-infc-value');
        const controls = [...bar.querySelectorAll('[data-step]')];
        const icons = Array.from({ length: max }, (_, i) => {
            const n = i + 1;
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'panacea-biohazard-icon';
            button.classList.toggle('critical', n >= critical);
            button.dataset.index = String(n);
            button.style.setProperty('--bio-index', n);
            button.title = `Estágio ${n}/${max} — clique no estágio atual para reduzir um ponto`;
            button.setAttribute('aria-label', `Estágio ${n} de ${max}`);
            button.textContent = '\u2623\uFE0E';
            button.addEventListener('click', event => {
                event.stopPropagation();
                if (!infectionEnabled(id)) return;
                const current = getState(id, max);
                update(current === n ? n - 1 : n);
            });
            track.append(button);
            return button;
        });
        function update(value) {
            const infc = clamp(value, max);
            states.set(id, infc);
            bar.dataset.stage = String(infc);
            const enabled = infectionEnabled(id);
            output.textContent = `${infc} / ${max}`;
            icons.forEach((icon, i) => {
                icon.disabled = !enabled;
                icon.classList.toggle('active', i < infc);
                icon.setAttribute('aria-pressed', String(i < infc));
            });
            controls.forEach(button => {
                button.disabled = !enabled || (Number(button.dataset.step) < 0 ? infc === 0 : infc === max);
            });
            if (getContext()?.id === id) publishInfection(id, infc, max);
            try { localStorage.setItem(`panacea-infc-${id}`, String(infc)); } catch (_) {}
        }
        controls.forEach(button => button.addEventListener('click', event => {
            event.stopPropagation();
            if (!infectionEnabled(id)) return;
            update(getState(id, max) + Number(button.dataset.step));
        }));
        source.after(bar);
        update(getState(id, max));
    }

    // 03 — Sanidade da ficha ativa; neutra fora dos personagens cadastrados.
    function updateSanity(context) {
        const inputs = context && findBar(context.sheet, 'SANIDADE')?.querySelectorAll('.info-bar-input');
        let sanity = 1;
        if (inputs?.length >= 2 && inputs[0].value.trim() !== '' && inputs[1].value.trim() !== '') {
            const current = Number(inputs[0].value);
            const maximum = Number(inputs[1].value);
            if (Number.isFinite(current) && Number.isFinite(maximum) && maximum > 0) {
                sanity = Math.max(0, Math.min(1, current / maximum));
            }
        }
        setVar('--sanity', sanity);
        setVar('--insanity', Math.pow(1 - sanity, sanityCurve));
    }

    // 04 — Máscara do Antônio: estado independente e persistente.
    const antonioId = '4yvJUFYfwpDRdnB1mw8k';
    // Sem botão de ativação na ficha: a configuração do mestre é a única fonte.
    function infectionEnabled(id) {
        return characters[id]?.infection === true;
    }

    // Proteção de layout caso a ficha seja reconstruída pelo Vue.
    const infectionStyle = document.createElement('style');
    infectionStyle.id = 'panacea-infc-toggle-style';
    infectionStyle.textContent = `
        :root[data-panacea-agent="${antonioId}"][data-antonio-infection="off"] .panacea-infc,
        :root[data-panacea-agent="${antonioId}"][data-antonio-infection="off"] #panacea-procedural {
            display: none !important;
        }
    `;
    document.head.append(infectionStyle);

    function syncInfectionConfig(id) {
        const state = id === antonioId && !infectionEnabled(id) ? 'off' : 'on';
        if (root.dataset.antonioInfection !== state) root.dataset.antonioInfection = state;
        // Limpa controles de versões anteriores, caso ainda existam no DOM.
        document.querySelectorAll('.panacea-infc-switch, .panacea-infc-toggle').forEach(el => el.remove());
    }

    const maskKey = `panacea-mask-${antonioId}`;
    let maskOn = false;
    try { maskOn = localStorage.getItem(maskKey) === 'on'; } catch (_) {}

    function syncMask(context, id) {
        const active = id === antonioId;
        const state = active && maskOn ? 'on' : 'off';
        if (root.dataset.antonioMask !== state) root.dataset.antonioMask = state;

        document.querySelectorAll('.panacea-mask-toggle').forEach(toggle => {
            if (!active || (context && !context.sheet.contains(toggle))) toggle.remove();
        });
        if (!active || !context) return;

        const anchor = context.sheet.querySelector('button.customize-button');
        if (!anchor) return;
        let toggle = context.sheet.querySelector('.panacea-mask-toggle');
        if (toggle && toggle.previousElementSibling !== anchor) {
            toggle.remove();
            toggle = null;
        }
        if (!toggle) {
            toggle = document.createElement('span');
            toggle.className = 'panacea-mask-toggle';
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'panacea-mask-button';
            const title = document.createElement('span');
            title.className = 'panacea-mask-title';
            title.textContent = 'MÁSCARA';
            const label = document.createElement('span');
            label.className = 'panacea-mask-state';
            button.append(title, label);
            button.addEventListener('click', event => {
                event.stopPropagation();
                maskOn = !maskOn;
                try { localStorage.setItem(maskKey, maskOn ? 'on' : 'off'); } catch (_) {}
                const current = getContext();
                syncMask(current, current?.id || '');
            });
            toggle.append(button);
            anchor.after(toggle);
        }
        const button = toggle.querySelector('.panacea-mask-button');
        const label = toggle.querySelector('.panacea-mask-state');
        const caption = maskOn ? 'COM MÁSCARA' : 'SEM MÁSCARA';
        if (button.dataset.state !== state) button.dataset.state = state;
        if (button.getAttribute('aria-pressed') !== String(maskOn)) button.setAttribute('aria-pressed', String(maskOn));
        if (label.textContent !== caption) label.textContent = caption;
    }

    // 05 — Troca de ficha na SPA, atualização imediata e fallback para valores reativos.
    function sync() {
        // O ID vem da rota; a ficha pode desaparecer durante a renderização.
        // Não zerar o estado só porque o Vue desmontou a ficha por um instante.
        const routeId = location.pathname.match(/^\/agente\/([^/]+)/)?.[1];
        const config = characters[routeId];
        const id = config ? routeId : '';
        const changedAgent = root.dataset.panaceaAgent !== id;
        if (changedAgent) root.dataset.panaceaAgent = id;
        const context = getContext();
        document.querySelectorAll('.panacea-infc[data-agent]').forEach(bar => {
            if (bar.dataset.agent !== id || !infectionEnabled(id) || (context && !context.sheet.contains(bar))) bar.remove();
        });
        syncMask(context, id);
        syncInfectionConfig(id);
        publishInfection(id, config ? getState(id, config.max) : 0, config?.max || 7);
        if (context) {
            mount(context);
            updateSanity(context);
        } else if (!id || changedAgent) {
            updateSanity(null);
        }
    }
    let scheduled = false;
    function schedule() {
        if (scheduled) return;
        scheduled = true;
        requestAnimationFrame(() => { scheduled = false; sync(); });
    }
    sync();
    new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true });
    document.addEventListener('input', schedule, true);
    document.addEventListener('change', schedule, true);
    window.addEventListener('popstate', schedule);
    setInterval(sync, 250);
})();

/* 02 — FUNDO PROCEDURAL: CARDÍACO / TROVÃO */

(() => {
    'use strict';
    const SHEETS = ['3cVHsE68mKuu0q8utzJN', '4yvJUFYfwpDRdnB1mw8k'];
    const selector = SHEETS.map(id => `body:has([id="${id}"])`).join(', ');
    const canvasSelector = SHEETS.map(id => `body:has([id="${id}"]) > #panacea-procedural`).join(', ');
    const ID = 'panacea-procedural';
    if (document.getElementById(ID)) return;

    // CONFIGURAÇÃO — também pode ser ajustada no Stylus.
    const W = 1600, H = 900;  // coordenadas virtuais, não resolução da tela
    const SEED = Math.floor(Math.random() * 4294967296);
    const ROOTS = 5;          // raízes principais de cada lado
    const DEPTH = 3;          // níveis de ramificação
    const FPS = 30;
    const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
    const mix = (a,b,t) => a + (b-a)*t;
    const smooth = x => { x = clamp(x,0,1); return x*x*(3-2*x); };

    const canvas = document.createElement('canvas');
    canvas.id = ID;
    canvas.setAttribute('aria-hidden','true');
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const style = document.createElement('style');
    style.textContent = `
        ${selector} { isolation: isolate; }
        #${ID} {
            position: fixed; inset: 0; width: 100%; height: 100%;
            z-index: -1; pointer-events: none; display: none;
        }
        ${canvasSelector} { display: block; }
    `;
    document.head.append(style);
    document.body.prepend(canvas);

    // GERADOR: aleatoriedade estável durante a sessão.
    let seed = SEED;
    function random() {
        seed = (Math.imul(seed,1664525) + 1013904223) >>> 0;
        return seed / 4294967296;
    }
    const range = (a,b) => mix(a,b,random());
    const branches = [];

    // Cada vaso possui espessura decrescente, curvatura e filhos.
    function grow(x,y,angle,length,radius,depth,side,start) {
        const count = Math.max(8,Math.ceil(length/12));
        const step = length/count;
        const phase = range(0,Math.PI*2);
        const bend = range(.3,.8);
        const points = [{x,y,d:start,a:angle}];
        let heading = angle;
        for(let i=1;i<=count;i++) {
            const t=i/count;
            const desired = angle + bend*Math.sin(t*5.5+phase)
                + .24*Math.sin(t*13+phase*2);
            heading = mix(heading,desired,.31);
            // Um viés leve para dentro, evitando raízes retas e simétricas.
            x += side*Math.cos(heading)*step;
            y += Math.sin(heading)*step;
            if ((side===1 ? x : W-x)>W*.47 || y<-65 || y>H+65) break;
            points.push({x,y,d:start+i*step,a:heading});
        }
        if(points.length<3) return;
        branches.push({points,radius,side,depth});
        if(depth>=DEPTH || radius<.65) return;
        const n = depth===0 ? 3 : depth===1 ? 2 : 1;
        for(let k=0;k<n;k++) {
            const f = (k+1)/(n+1)+range(-.09,.09);
            const j = clamp(Math.floor(f*(points.length-1)),1,points.length-2);
            const p=points[j];
            const sign = (k+depth)%2 ? 1 : -1;
            grow(p.x,p.y,p.a+sign*range(.48,1.12),
                length*range(.43,.66),radius*range(.36,.62),depth+1,side,p.d);
        }
    }
    for(const side of [1,-1]) {
        for(let i=0;i<ROOTS;i++) {
            grow(side===1?-20:W+20,(i+.5)*H/ROOTS+range(-45,45),
                range(-.95,.95),range(285,510),range(5,13),0,side,0);
        }
    }

    // Modo trovão — polilinhas angulares independentes do sistema vascular.
    const thunderBranches = [];
    function growThunder(x,y,angle,length,radius,depth,side,start) {
        const count = Math.max(5, Math.round(length / 34));
        const points = [{x,y,d:start,a:angle,u:0}];
        let distance = start;
        const sign = random() < .5 ? -1 : 1;
        for(let i=1;i<=count;i++) {
            // Alternância de direção: segmentos longos e curtos, sem spline.
            const heading = clamp(angle + sign*(i%2 ? 1 : -1)*range(.30,.85)
                + range(-.14,.14), -1.28, 1.28);
            const step = length/count * range(.65,1.35);
            x += side*Math.cos(heading)*step;
            y += Math.sin(heading)*step;
            if ((side===1 ? x : W-x)>W*.47 || y<-65 || y>H+65) break;
            distance += step;
            points.push({x,y,d:distance,a:heading});
        }
        if(points.length<3) return;
        points.forEach(p=>p.u=(p.d-start)/(distance-start));
        thunderBranches.push({points,curve:points,radius,side,depth,angular:true});
        if(depth>=DEPTH || radius<.65) return;
        const n=depth===0?3:depth===1?2:1;
        for(let k=0;k<n;k++) {
            const j=clamp(Math.round((k+1)*(points.length-1)/(n+1)),1,points.length-2);
            const p=points[j];
            const branchAngle=clamp(p.a+(k%2?1:-1)*range(.55,1.1),-1.2,1.2);
            growThunder(p.x,p.y,branchAngle,length*range(.38,.65),
                radius*range(.36,.60),depth+1,side,p.d);
        }
    }
    for(const side of [1,-1]) {
        for(let i=0;i<ROOTS;i++) {
            growThunder(side===1?-20:W+20,(i+.5)*H/ROOTS+range(-40,40),
                range(-.6,.6),range(330,540),range(3.5,8),0,side,0);
        }
    }

    // A geometria permanece imóvel: apenas a luz se propaga.
    function deform(p) { return p; }
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let width=0,height=0,dpr=1;
    function resize() {
        width=innerWidth; height=innerHeight;
        dpr=Math.min(devicePixelRatio||1,1.5);
        canvas.width=Math.max(1,Math.round(width*dpr));
        canvas.height=Math.max(1,Math.round(height*dpr));
        ctx.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);
    }
    resize();
    window.addEventListener('resize',resize);

    let level=0, last=0, lastRead=-1000, active=false;
    let target=0, intensity=.85, speed=1, reach=1, grain=.24;
    let baseColor='#B6E33E', pulseColor='#FF429D';
    let rgb=[255,66,157];
    let mode='cardiaco', previousId='';
    let thunderMin=3.5, thunderMax=7, thunderForce=.85;
    const probe=document.createElement('canvas');probe.width=probe.height=1;
    const pc=probe.getContext('2d',{willReadFrequently:true});
    const number=(css,name,def,min,max)=>{
        const raw=css.getPropertyValue(name).trim();
        const v=raw===''?NaN:Number(raw);
        return Number.isFinite(v)?clamp(v,min,max):def;
    };
    function read() {
        const id=location.pathname.match(/^\/agente\/([^/]+)/)?.[1];
        active=SHEETS.includes(id) && !!document.getElementById(id) &&
            !(id === SHEETS[1] && document.documentElement.dataset.antonioInfection === 'off');
        const css=getComputedStyle(canvas);
        const isAntonio=id===SHEETS[1];
        const selected=css.getPropertyValue('--parasita-modo').trim().toLowerCase();
        const nextMode=selected==='trovao'||selected==='cardiaco'?selected:(isAntonio?'trovao':'cardiaco');
        if(previousId!==id || mode!==nextMode) {
            level=0; waves=[]; heartTime=0;
            previousId=id; mode=nextMode;
        }
        thunderMin=number(css,'--trovao-pausa-min',3.5,2,20);
        thunderMax=number(css,'--trovao-pausa-max',7,thunderMin,30);
        thunderForce=number(css,'--trovao-forca',.85,0,1);
        // O estágio é lido do estado do Core, não da cascata do Stylus.
        const root = document.documentElement;
        const stateMatches = root.dataset.panaceaInfcAgent === id;
        const maximum = stateMatches
            ? clamp(Number(root.dataset.panaceaInfcMax) || (isAntonio ? 5 : 7), 1, 99)
            : (isAntonio ? 5 : 7);
        const stage = stateMatches ? clamp(Number(root.dataset.panaceaInfc) || 0, 0, maximum) : 0;
        const nextTarget = active ? stage / maximum : 0;
        if (mode === 'trovao' && nextTarget !== target && nextTarget > 0) {
            heartTime = Math.min(heartTime, .12);
        }
        target = nextTarget;
        intensity=number(css,'--parasita-intensidade',.85,0,1);
        speed=number(css,'--parasita-velocidade',1,.25,2);
        reach=number(css,'--parasita-alcance',1,.25,2);
        grain=number(css,'--parasita-noise',.24,0,1);
        const valid=(name,fallback)=>{
            const c=css.getPropertyValue(name).trim();
            return c && CSS.supports('color',c) ? c : fallback;
        };
        baseColor=valid('--parasita-base-cor',isAntonio?'#365D91':valid('--color-secondary','#B6E33E'));
        const next=valid('--parasita-pulso-cor',isAntonio?'#A0D8FF':valid('--color-primary','#FF429D'));
        if(next!==pulseColor){
            pulseColor=next;
            if(pc){pc.clearRect(0,0,1,1);pc.fillStyle=pulseColor;pc.fillRect(0,0,1,1);
                rgb=Array.from(pc.getImageData(0,0,1,1).data).slice(0,3);}
        }
    }
    // Grão fixo, gerado uma só vez. Não cintila e não suja o fundo.
    const noise=document.createElement('canvas');noise.width=noise.height=160;
    const nc=noise.getContext('2d');
    const ni=nc.createImageData(160,160);
    for(let i=0;i<ni.data.length;i+=4){
        const v=Math.random()<.68?0:255;
        ni.data[i]=ni.data[i+1]=ni.data[i+2]=v;
        ni.data[i+3]=Math.round(35+Math.random()*150);
    }
    nc.putImageData(ni,0,0);
    const texture=ctx.createPattern(noise,'repeat');
    // Um relógio cardíaco comum a todos os vasos. Cada batimento gera
    // uma onda principal e uma secundária, com a mesma origem vascular.
    let heartTime=0, waves=[];
    function advanceHeart(dt,stage){
        // TUM — TUM — pausa. A velocidade escala o relógio inteiro.
        const period=2.1-stage*.15;
        const gap=.21;
        const velocity=2200+stage*100;
        const elapsed=dt*speed;
        for(const w of waves) w.d+=velocity*elapsed;
        heartTime-=elapsed;
        while(heartTime<=0){
            const overshoot=-heartTime;
            waves.push({d:velocity*overshoot,strength:1,sigma:velocity*.055});
            waves.push({d:velocity*(overshoot-gap),strength:.78,sigma:velocity*.050});
            heartTime+=period;
        }
        waves=waves.filter(w=>w.d-3*w.sigma<1500);
    }
    // Descarga principal + eco mais largo e fraco; pausa irregular entre eventos.
    // Não há flash de tela: somente os caminhos existentes recebem a descarga.
    function advanceThunder(dt,level) {
        const elapsed=dt*speed;
        for(const w of waves) w.d+=w.velocity*elapsed;
        heartTime-=elapsed;
        while(heartTime<=0) {
            const overshoot=-heartTime;
            const velocity=1700+level*800;
            const echoVelocity=velocity*.67;
            waves.push({d:velocity*overshoot,velocity,strength:thunderForce,
                sigma:velocity*.095});
            waves.push({d:echoVelocity*(overshoot-.40),velocity:echoVelocity,
                strength:thunderForce*.36,sigma:echoVelocity*.16});
            heartTime+=mix(thunderMin,thunderMax,Math.random())*(1-.22*level);
        }
        waves=waves.filter(w=>w.d-3*w.sigma<1500);
    }
    // Interpolação Catmull-Rom: uma curva suave entre os pontos do gerador.
    function spline(a,b,c,d,t) {
        return .5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t*t
            +(-a+3*b-3*c+d)*t*t*t);
    }
    for (const branch of branches) {
        const p=branch.points, out=[];
        for(let i=0;i<p.length-1;i++) {
            const a=p[Math.max(0,i-1)], b=p[i], c=p[i+1], d=p[Math.min(p.length-1,i+2)];
            for(let j=0;j<4;j++) {
                const t=j/4;
                out.push({x:spline(a.x,b.x,c.x,d.x,t),
                    y:spline(a.y,b.y,c.y,d.y,t),d:mix(b.d,c.d,t),
                    u:(i+t)/(p.length-1)});
            }
        }
        out.push({...p[p.length-1],u:1});
        branch.curve=out;
    }
    function pointAt(a,b,d) {
        const f=clamp((d-a.d)/(b.d-a.d),0,1);
        return {x:mix(a.x,b.x,f),y:mix(a.y,b.y,f),d:mix(a.d,b.d,f),u:mix(a.u,b.u,f)};
    }
    function clipCurve(p,lo,hi) {
        const out=[];
        if(hi<=lo) return out;
        for(let i=1;i<p.length;i++) {
            const a=p[i-1],b=p[i];
            if(b.d<=lo) continue;
            if(a.d>=hi) break;
            if(!out.length) out.push(a.d<lo?pointAt(a,b,lo):a);
            out.push(b.d>hi?pointAt(a,b,hi):b);
        }
        return out;
    }
    function traceEdge(points,angular=false) {
        ctx.moveTo(points[0].x,points[0].y);
        if(angular) {
            for(let i=1;i<points.length;i++) ctx.lineTo(points[i].x,points[i].y);
            return;
        }
        for(let i=1;i<points.length-1;i++) {
            const a=points[i],b=points[i+1];
            ctx.quadraticCurveTo(a.x,a.y,(a.x+b.x)/2,(a.y+b.y)/2);
        }
        const z=points[points.length-1];ctx.lineTo(z.x,z.y);
    }
    // Uma única silhueta afilada por vaso/camada, sem círculos sobrepostos.
    function ribbon(p,b,limit,t,level,motion,width,fill,alpha) {
        if(p.length<2 || alpha<.004) return;
        const q=p.map(v=>deform(v,t,level,motion));
        const left=[],right=[];
        for(let i=0;i<p.length;i++) {
            const a=q[Math.max(0,i-1)], z=q[Math.min(q.length-1,i+1)];
            const dx=z.x-a.x,dy=z.y-a.y,n=Math.hypot(dx,dy)||1;
            const taper=Math.pow(Math.max(0,1-p[i].u),.75);
            const tip=smooth((limit-p[i].d)/55);
            const r=b.radius*taper*tip*width/2;
            const nx=-dy/n*r,ny=dx/n*r;
            left.push({x:q[i].x+nx,y:q[i].y+ny});
            right.push({x:q[i].x-nx,y:q[i].y-ny});
        }
        ctx.globalAlpha=clamp(alpha,0,1);ctx.fillStyle=fill;
        ctx.beginPath();traceEdge(left,b.angular);
        right.reverse();ctx.lineTo(right[0].x,right[0].y);
        for(let i=1;i<right.length-1;i++) {
            const a=right[i],z=right[i+1];
            if(b.angular) ctx.lineTo(a.x,a.y);
            else ctx.quadraticCurveTo(a.x,a.y,(a.x+z.x)/2,(a.y+z.y)/2);
        }
        const z=right[right.length-1];ctx.lineTo(z.x,z.y);
        ctx.closePath();ctx.fill();
    }
    function drawPulse(p,b,center,sigma,strength,limit,t,level,motion,opacity) {
        const lo=center-3*sigma,hi=center+3*sigma;
        const q=clipCurve(p,lo,hi);
        if(q.length<2) return;
        const a=deform(q[0],t,level,motion),z=deform(q[q.length-1],t,level,motion);
        if(Math.hypot(a.x-z.x,a.y-z.y)<.01)return;
        // Gradiente contínuo: a luz percorre o vaso sem criar gomos.
        const gradient=(c)=>{
            const g=ctx.createLinearGradient(a.x,a.y,z.x,z.y);
            const start=q[0].d,end=q[q.length-1].d;
            const stops=[0,1];
            for(let i=-3;i<=3;i++) {
                const f=(center+i*sigma-start)/(end-start);
                if(f>0&&f<1)stops.push(f);
            }
            for(const f of stops.sort((x,y)=>x-y)) {
                const d=mix(start,end,f),v=Math.exp(-(((d-center)/sigma)**2));
                g.addColorStop(f,`rgba(${(c===pulseColor?rgb:rgb.map(v=>Math.round(mix(v,255,.60)))).join(',')},${v})`);
            }
            return g;
        };
        ribbon(q,b,limit,t,level,motion,1.35,gradient(pulseColor),opacity*.20*strength);
        ribbon(q,b,limit,t,level,motion,.85,gradient(pulseColor),opacity*.95*strength);
        ribbon(q,b,limit,t,level,motion,.30,gradient('#ffb1d3'),opacity*.42*strength);
    }
    function draw(now) {
        requestAnimationFrame(draw);
        if(now-last<1000/FPS) return;
        const dt=last?Math.min((now-last)/1000,.10):1/FPS; last=now;
        if(now-lastRead>120) {read();lastRead=now;}
        if(!active) {ctx.clearRect(0,0,W,H);level=0;waves=[];heartTime=0;return;}
        level += (target-level)*(1-Math.exp(-dt*1.9));
        ctx.clearRect(0,0,W,H);
        if(level<.002) {waves=[];heartTime=0;return;}
        const still=reduced.matches;
        const t=still?0:now/1000;
        if(!still) {
            if(mode==='trovao') advanceThunder(dt,level);
            else advanceHeart(dt,level*7);
        }
        const limit=(55+660*level)*reach;
        ctx.lineCap='round';ctx.lineJoin=mode==='trovao'?'miter':'round';
        for(const b of (mode==='trovao'?thunderBranches:branches)) {
            const p=b.curve;
            if(p[0].d>=limit) continue;
            const visible=clipCurve(p,p[0].d,limit);
            if(visible.length<2)continue;
            const opacity=intensity*level;
            // Base verde muito discreta, sem dilatação e sem movimento.
            ribbon(visible,b,limit,t,level,0,1.3,baseColor,opacity*.045);
            ribbon(visible,b,limit,t,level,0,.85,baseColor,opacity*(mode==='trovao'?.23:.10));
            if(still){
                ribbon(visible,b,limit,t,level,0,.5,pulseColor,opacity*.12);
            }else{
                for(const wave of waves){
                    const center=wave.d;
                    // O pulso percorre o comprimento acumulado desde a raiz;
                    // bifurcações recebem a onda quando ela chega ao ponto de junção.
                    if(center+3*wave.sigma<visible[0].d || center-3*wave.sigma>visible[visible.length-1].d)continue;
                    drawPulse(visible,b,center,wave.sigma,wave.strength,
                        limit,t,level,0,opacity);
                }
            }
        }
        // source-atop preserva a transparência: textura apenas no parasita.
        if(texture && grain>0){
            ctx.globalCompositeOperation='source-atop';
            ctx.globalAlpha=grain;
            ctx.fillStyle=texture;ctx.fillRect(0,0,W,H);
            ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1;
        }
        // Atenua o desenho no centro em uma única passagem, sem emendas.
        ctx.globalAlpha=1;
        ctx.globalCompositeOperation='destination-in';
        const fade=ctx.createLinearGradient(0,0,W,0);
        fade.addColorStop(0,'#fff');fade.addColorStop(.10,'#fff');
        fade.addColorStop(.5,'rgba(255,255,255,.17)');
        fade.addColorStop(.90,'#fff');fade.addColorStop(1,'#fff');
        ctx.fillStyle=fade;ctx.fillRect(0,0,W,H);
        ctx.globalCompositeOperation='source-over';
        ctx.globalAlpha=1;
    }
    // Reage no clique, mantendo a leitura periódica para alterações do CSS.
    document.addEventListener('panacea:infection', () => {
        read();
        lastRead = performance.now();
    });
    read();
    requestAnimationFrame(draw);
})();


/* 03 — VIVI: PLAYER TEMÁTICO DO YOUTUBE */
(() => {
    'use strict';
    const agentId = '3vAVwoSo5UP77t4PaiGj';
    const videoId = 'oo8tfJ2jz_Y';
    const panelId = 'panacea-vivi-video';
    let panel = null;

    function createPlayer() {
        const iframe = document.createElement('iframe');
        const url = new URL('https://www.youtube.com/embed/' + videoId);
        url.search = new URLSearchParams({
            autoplay: '1', mute: '1', loop: '1', playlist: videoId,
            playsinline: '1', controls: '1', rel: '0'
        }).toString();
        iframe.title = 'Vídeo temático da Vivi';
        iframe.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
        iframe.allowFullscreen = true;
        iframe.referrerPolicy = 'strict-origin-when-cross-origin';
        iframe.style.cssText = 'display:block;width:100%;height:auto;min-height:200px;aspect-ratio:16/9;border:0;border-radius:0 0 10px 10px;background:#10051f;';
        iframe.src = url.href;
        return iframe;
    }

    function mount() {
        panel = document.createElement('aside');
        panel.id = panelId;
        panel.setAttribute('aria-label', 'Player da Vivi');
        panel.style.cssText = 'position:fixed;right:12px;bottom:12px;z-index:1000;width:min(360px,calc(100vw - 24px));max-width:100%;border:1px solid #b65bff88;border-radius:12px;background:#200b36;color:#fff;box-shadow:0 4px 24px #10051fcc,0 0 14px #a855f755;overflow:hidden;font:600 12px/1.4 system-ui,sans-serif;';
        const bar = document.createElement('div');
        bar.style.cssText = 'display:flex;align-items:center;gap:8px;padding:8px 10px;background:#341450;';
        const label = document.createElement('span');
        label.textContent = 'VIVI • ASTRAL REVERIE';
        label.style.cssText = 'flex:1;letter-spacing:.06em;color:#f7eaff;';
        const link = document.createElement('a');
        link.href = 'https://www.youtube.com/watch?v=' + videoId;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.textContent = 'YouTube';
        link.style.cssText = 'color:#e3adff;text-decoration:underline;';
        const toggle = document.createElement('button');
        toggle.type = 'button';
        toggle.style.cssText = 'background:transparent;color:#fff;border:1px solid #b65bff88;border-radius:6px;padding:2px 7px;cursor:pointer;';
        let player = createPlayer();
        toggle.textContent = 'Ocultar';
        toggle.setAttribute('aria-expanded', 'true');
        toggle.addEventListener('click', () => {
            if (player) {
                player.remove();
                player = null;
                toggle.textContent = 'Abrir';
                toggle.setAttribute('aria-expanded', 'false');
            } else {
                player = createPlayer();
                panel.appendChild(player);
                toggle.textContent = 'Ocultar';
                toggle.setAttribute('aria-expanded', 'true');
            }
        });
        bar.append(label, link, toggle);
        panel.append(bar, player);
        document.body.appendChild(panel);
    }

    function sync() {
        const id = location.pathname.match(/^\/agente\/([^/]+)/)?.[1];
        if (id !== agentId) {
            panel?.remove();
            panel = null;
            return;
        }
        if (!document.body) return;
        if (!panel?.isConnected) {
            if (document.getElementById(panelId)) return;
            mount();
        }
    }
    // O CRIS navega entre fichas sem recarregar a página.
    sync();
    window.addEventListener('popstate', sync);
    window.setInterval(sync, 500);
})();
