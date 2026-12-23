/* ==========================================================================
   Motion: everything here is paper that someone is folding

   Titles open like strips folded at every line, corners turn down, rows unroll,
   screens and phones are put on the table; glass pops and floats. Each project
   then has a gesture of its own. What has not been reached yet waits (.wait) and
   plays once, when it comes into view. With animations off, or without this
   script, nothing waits: the page is simply there.
   ========================================================================== */
import { $, $$, calm, onMotion, root } from './base.js';

const OUT = 'cubic-bezier(0.16, 1, 0.3, 1)';
const FOLD = 'cubic-bezier(0.65, 0, 0.35, 1)';
const SPRING = 'cubic-bezier(0.34, 1.56, 0.64, 1)';
const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const make = (tag, props) => Object.assign(document.createElement(tag), props);

/* ---------- Playing, and stopping cleanly ---------- */
const live = new Set();
const counters = new Set();
function play(el, frames, options = {}) {
    const a = el.animate(frames, { duration: 900, easing: OUT, fill: 'backwards', ...options });
    live.add(a);
    const end = () => live.delete(a);
    a.finished.then(end, end);
    return a;
}
const allDone = (list) => Promise.allSettled(list.map((a) => a.finished));

/** Everything on its way arrives now: the words are about to change, or animations were switched off. */
export function settle() {
    [...live].forEach((a) => a.finish());
    counters.forEach((stop) => stop());
    waiting.forEach((el) => { if (el.getBoundingClientRect().top < innerHeight + 40) here(el); });
}

/** It stops waiting, without a gesture. */
function here(el) {
    arrive.unobserve(el);
    waiting.delete(el);
    el.classList.remove('wait');
}

/* ---------- Titles: a strip of paper folded at every line ---------- */
const unfold = (hinge = -96) => [
    { transform: `perspective(6em) rotateX(${hinge}deg)`, opacity: 0, filter: 'brightness(0.45)', easing: 'cubic-bezier(0.3, 0, 0.2, 1)' },
    { opacity: 1, offset: 0.14 },
    { transform: `perspective(6em) rotateX(${hinge * -0.1}deg)`, filter: 'brightness(1)', offset: 0.6, easing: 'ease-in-out' },
    { transform: `perspective(6em) rotateX(${hinge * 0.035}deg)`, offset: 0.82, easing: 'ease-in-out' },
    { transform: 'perspective(6em) rotateX(0deg)', opacity: 1, filter: 'brightness(1)' },
];

const plain = (el) => (el.childNodes.length === 1 && el.firstChild.nodeType === 3 ? el.firstChild : null);

function openTitle(el, delay) {
    const node = plain(el);
    if (!node) { rise(el, delay); return; }
    const text = node.data;
    const range = document.createRange();
    const lines = [];
    let last = -1e9;
    for (const word of text.matchAll(/\S+/g)) {
        range.setStart(node, word.index);
        range.setEnd(node, word.index + word[0].length);
        const { top } = range.getBoundingClientRect();
        if (top - last > 4) lines.push([]);
        lines.at(-1).push(word[0]);
        last = top;
    }
    const strips = lines.map((words) => make('span', { className: 'strip', textContent: words.join(' ') }));
    el.replaceChildren(...strips.flatMap((s) => [s, ' ']));
    allDone(strips.map((s, i) => play(s, unfold(), { duration: 1150, delay: delay + i * 140, easing: 'linear' }))).then(() => {
        if (strips[0].parentNode === el) el.textContent = text;
    });
}

/** Splits a word into letters that stand exactly where they stood; the returned function puts the word back. */
function letters(el) {
    const node = plain(el);
    if (!node) return [[], () => {}];
    const text = node.data;
    const range = document.createRange();
    const at = [...text].map((_, i) => {
        range.setStart(node, i);
        range.setEnd(node, i + 1);
        return range.getBoundingClientRect().left;
    });
    const spans = [...text].map((ch) => make('span', { className: 'letter', textContent: ch === ' ' ? '\u00a0' : ch }));
    el.setAttribute('aria-label', text);
    el.replaceChildren(...spans);
    const now = spans.map((s) => s.getBoundingClientRect().left);
    spans.forEach((s, i) => { s.style.left = `${(at[i] - now[i]).toFixed(2)}px`; });
    return [spans, () => {
        if (!spans[0] || spans[0].parentNode !== el) return;
        el.textContent = text;
        el.removeAttribute('aria-label');
    }];
}

/** The big word of the last sheet: its letters stand up one by one, like place cards. */
function standUp(el, delay) {
    const [all, back] = letters(el);
    allDone(all.map((s, i) => play(s, [
        { transform: 'perspective(3.5em) rotateX(94deg)', opacity: 0, easing: 'cubic-bezier(0.3, 0, 0.2, 1)' },
        { opacity: 1, offset: 0.12 },
        { transform: 'perspective(3.5em) rotateX(-20deg)', offset: 0.5, easing: 'ease-in-out' },
        { transform: 'perspective(3.5em) rotateX(8deg)', offset: 0.76, easing: 'ease-in-out' },
        { transform: 'perspective(3.5em) rotateX(0deg)', opacity: 1 },
    ], { duration: 1200, delay: delay + i * 62, easing: 'linear' }))).then(back);
}

/* ---------- The quieter arrivals ---------- */
function rise(el, delay) {
    play(el, [{ opacity: 0, transform: 'translateY(1.4rem)' }, { opacity: 1, transform: 'none' }], { delay, duration: 1000 });
}

const pop = (el, delay) => play(el, [{ opacity: 0, transform: 'scale(0.55)' }, { opacity: 1, offset: 0.4 }, { opacity: 1, transform: 'none' }], { delay: delay + 80, duration: 750, easing: SPRING });

/** A row unrolls from its left end, and its words follow. */
function unroll(el, delay) {
    play(el, [{ clipPath: 'inset(-1rem 100% -1rem -2rem)' }, { clipPath: 'inset(-1rem -3rem -1rem -2rem)' }], { delay, duration: 1050, easing: FOLD });
    [...el.children].forEach((c, i) => play(c, [{ transform: `translateX(${-3 - i}rem)` }, { transform: 'none' }], { delay: delay + 80, duration: 1200 }));
    // The two drawn pictures fold themselves out of their own facets
    $$('.origami path', el).forEach((p, i) => play(p, [
        { opacity: 0, transform: `translate(${(i % 2 ? 1 : -1) * (14 + i * 3)}px, ${i % 3 ? -16 : 18}px) rotate(${(i % 2 ? 1 : -1) * 120}deg) scale(0.2)` },
        { opacity: 1, transform: 'none' },
    ], { delay: delay + 420 + i * 70, duration: 900 }));
}

/** A row with a paragraph opens like a flap: a wipe would cut its lines in half. */
const flap = (el, delay) => play(el, [
    { transform: 'perspective(46rem) rotateX(-84deg)', transformOrigin: '50% 0', opacity: 0, easing: 'cubic-bezier(0.3, 0, 0.2, 1)' },
    { opacity: 1, offset: 0.25 },
    { transform: 'perspective(46rem) rotateX(7deg)', transformOrigin: '50% 0', offset: 0.68, easing: 'ease-in-out' },
    { transform: 'perspective(46rem) rotateX(0deg)', transformOrigin: '50% 0', opacity: 1 },
], { delay, duration: 1150, easing: 'linear' });
const line = (el, delay) => (innerWidth > 1020 ? unroll : flap)(el, delay);

/** List marks are folded corners: they fold while their line arrives. */
function mark(el, delay) {
    rise(el, delay);
    play(el, [
        { transform: 'perspective(8em) rotate3d(1, 1, 0, 180deg) scale(0.4)', opacity: 0 },
        { opacity: 1, offset: 0.3 },
        { transform: 'perspective(8em) rotate3d(1, 1, 0, 0deg) scale(1)', opacity: 1 },
    ], { delay: delay + 160, duration: 900, easing: SPRING, pseudoElement: '::before' });
}

/** The corner of a sheet turns over its diagonal and lies down. */
function dogEar(el, delay) {
    play(el, [
        { transform: 'perspective(40rem) rotate3d(1, 1, 0, 118deg)', opacity: 0, easing: 'cubic-bezier(0.45, 0, 0.3, 1)' },
        { transform: 'perspective(40rem) rotate3d(1, 1, 0, 88deg)', opacity: 1, offset: 0.2, easing: 'cubic-bezier(0.3, 0, 0.3, 1)' },
        { transform: 'perspective(40rem) rotate3d(1, 1, 0, -7deg)', offset: 0.68, easing: 'ease-in-out' },
        { transform: 'perspective(40rem) rotate3d(1, 1, 0, 0deg)', opacity: 1 },
    ], { delay: delay + 260, duration: 1250, easing: 'linear' });
}

/** Numbers run up like an odometer, keeping the separators of their language. */
function runUp(el, delay) {
    const text = el.textContent;
    const digits = text.replace(/\D/g, '');
    if (!digits) return;
    const goal = Number(digits);
    const from = performance.now() + delay;
    let going = true;
    const stop = () => {
        if (!going) return;
        going = false;
        counters.delete(stop);
        el.textContent = text;
    };
    counters.add(stop);
    const step = (now) => {
        if (!going) return;
        const t = clamp((now - from) / 1300);
        if (t >= 1) { stop(); return; }
        const shown = String(Math.round(goal * (1 - (1 - t) ** 4))).padStart(digits.length, '0');
        let i = 0;
        el.textContent = text.replace(/\d/g, () => shown[i++]);
        requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
}

function meter(el, delay) {
    rise(el, delay);
    $$('dd', el).forEach((dd, i) => runUp(dd, delay + 250 + i * 130));
}

/** A big sheet has just been opened: for a moment its creases catch the light. */
function creases(el, delay) {
    const lines = $('#hero .hero-creases').cloneNode(true);
    el.prepend(lines);
    play(lines, [
        { transform: 'scale(0.04)', opacity: 0.8, easing: 'cubic-bezier(0.25, 0, 0.1, 1)' },
        { transform: 'none', opacity: 0.6, offset: 0.5 },
        { transform: 'none', opacity: 0 },
    ], { delay, duration: 2200, easing: 'linear' }).finished.catch(() => {}).then(() => lines.remove());
}

/* ---------- Things put on the table ---------- */
const lay = (frames, options) => (el, delay) => play(el, [...frames, { opacity: 1, transform: 'none' }], { duration: 1300, ...options, delay: delay + (options?.delay || 0) });
const shown = { opacity: 1, offset: 0.25 };
const boatScreen = lay([{ opacity: 0, transform: 'perspective(80rem) translateX(24%) rotateY(-34deg)' }, shown], { duration: 1500 });
const phone = lay([{ opacity: 0, transform: 'perspective(60rem) translateY(46%) rotate(12deg) rotateY(38deg)' }, shown], { delay: 220, duration: 1400 });
const panel = lay([{ opacity: 0, transform: 'translateY(5rem) scale(0.94)' }, shown], { duration: 1200 });
const note = lay([
    { opacity: 0, transform: 'translate(4rem, -7rem) rotate(14deg)', easing: 'cubic-bezier(0.3, 0, 0.3, 1)' },
    { opacity: 1, offset: 0.2 },
    { transform: 'translate(-0.4rem, 0.3rem) rotate(-3deg)', offset: 0.62, easing: 'ease-in-out' },
    { transform: 'translate(0.1rem, 0) rotate(0.9deg)', offset: 0.83, easing: 'ease-in-out' },
], { duration: 1300, easing: 'linear' });

/** Two works side by side, two halves: one comes down, the other comes up. */
const half = (el, delay) => {
    const down = el.parentElement.matches(':first-child');
    play(el, [{ clipPath: down ? 'inset(0 0 100% 0)' : 'inset(100% 0 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], { delay, duration: 1200, easing: FOLD });
    $$('img, video', el).forEach((m) => play(m, [{ transform: 'scale(1.25)' }, { transform: 'none' }], { delay, duration: 1900 }));
};

/** A projector starts: a thread of light, then the whole picture. */
const projector = (el, delay) => {
    const wall = $('.reel-glow');
    wall.classList.remove('wait');
    play(wall, [{ opacity: 0 }, { opacity: 0, offset: 0.4 }, { opacity: 0.9, offset: 0.55 }, { opacity: 0.5 }], { delay, duration: 1900, easing: 'linear' });
    play(el, [
        { clipPath: 'inset(49.7% 50% 49.7% 50%)', filter: 'brightness(5)', easing: OUT },
        { clipPath: 'inset(49.7% 0% 49.7% 0%)', filter: 'brightness(4)', offset: 0.32, easing: FOLD },
        { clipPath: 'inset(0% 0% 0% 0%)', filter: 'brightness(1)' },
    ], { delay, duration: 1250, easing: 'linear' });
};

const film = (strip, delay) => $$('li', strip).slice(0, 9).forEach((li, i) => play(li, [{ opacity: 0, transform: 'translateX(9rem)' }, { opacity: 1, offset: 0.5 }, { opacity: 1, transform: 'none' }], { delay: delay + i * 70, duration: 1000 }));

/* ---------- BLOCKSTRIKE: letters fall like blocks. Only Ball: a ball hops along its name ---------- */
const busy = new WeakSet();
function blocks(el, delay = 0) {
    if (busy.has(el) || calm()) return;
    busy.add(el);
    const [all, back] = letters(el);
    const order = all.map((_, i) => i).sort(() => Math.random() - 0.5);
    allDone(all.map((s, i) => play(s, [
        { transform: 'translateY(-1.7em)', opacity: 0, color: '#ffb02e', easing: 'cubic-bezier(0.55, 0, 0.9, 0.5)' },
        { opacity: 1, offset: 0.2 },
        { transform: 'translateY(0)', color: '#ffb02e', offset: 0.46, easing: 'ease-out' },
        { transform: 'translateY(-0.13em)', offset: 0.62, easing: 'ease-in' },
        { transform: 'translateY(0)', offset: 0.78 },
        { transform: 'none', opacity: 1, color: '#fff' },
    ], { duration: 760, delay: delay + order[i] * 58, easing: 'linear' }))).then(() => { back(); busy.delete(el); });
}

function hop(el, delay = 0) {
    if (busy.has(el) || calm()) return;
    busy.add(el);
    const [all, back] = letters(el);
    const box = el.getBoundingClientRect();
    const size = parseFloat(getComputedStyle(el).fontSize);
    const steps = all.filter((s) => s.textContent !== '\u00a0');
    const pen = document.createElement('canvas').getContext('2d');
    const css = getComputedStyle(el);
    pen.font = `${css.fontWeight} ${css.fontSize} ${css.fontFamily}`;
    const spots = steps.map((s) => {
        const at = s.getBoundingClientRect();
        const m = pen.measureText(s.textContent);
        const baseline = (at.height + m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2;
        return [at.left - box.left + at.width / 2, at.top - box.top + baseline - m.actualBoundingBoxAscent];
    });
    const ball = make('i', { className: 'hopper' });
    el.append(ball);
    const [each, r] = [210, size * 0.3];
    const path = [[spots[0][0] - size * 1.1, spots[0][1]], ...spots, [spots.at(-1)[0] + size * 1.5, spots.at(-1)[1] + size * 1.6]];
    const total = each * (path.length - 1);
    const frames = [];
    for (let i = 0; i < path.length - 1; i += 1) {
        for (let k = 0; k < 8; k += 1) {
            const u = k / 8;
            const x = path[i][0] + (path[i + 1][0] - path[i][0]) * u;
            const y = path[i][1] + (path[i + 1][1] - path[i][1]) * u - 4 * u * (1 - u) * size * 0.6;
            frames.push({ transform: `translate(${(x - r).toFixed(1)}px, ${(y - r * 2).toFixed(1)}px) rotate(${Math.round((i + u) * 150)}deg)`, offset: (i + u) / (path.length - 1), opacity: i === path.length - 2 ? 1 - u : 1 });
        }
    }
    frames.push({ ...frames.at(-1), offset: 1, opacity: 0 });
    const moves = [play(ball, frames, { duration: total, delay, easing: 'linear', fill: 'both' })];
    steps.forEach((s, i) => moves.push(play(s, [
        { transform: 'none' },
        { transform: 'scale(1.12, 0.74)', offset: 0.22, easing: 'ease-out' },
        { transform: 'scale(0.95, 1.1)', offset: 0.55, easing: 'ease-in-out' },
        { transform: 'none' },
    ], { duration: 420, delay: delay + (i + 1) * each - 40, easing: 'ease-in' })));
    allDone(moves).then(() => { ball.remove(); back(); busy.delete(el); });
}
const block = (el, delay) => blocks(el, delay + 200);
const ballName = (el, delay) => { rise(el, delay); hop(el, delay + 650); };

/* ---------- TeaAmo: tapioca pearls jump out of the cup and stay in the air ---------- */
const PEARLS = [ // across and down the scene (%), diameter (rem), nearness, colour
    [7, 20, 2.1, 1.3, 0], [15, 41, 0.9, 0.6, 2], [21, 12, 1.2, 0.8, 1], [27, 68, 1.7, 1.1, 0], [50, 14, 1, 0.7, 0], [53, 78, 2.5, 1.5, 1],
    [56, 34, 0.8, 0.5, 2], [70, 11, 1.4, 0.9, 1], [83, 17, 0.9, 0.6, 0], [94, 58, 1.9, 1.2, 0], [77, 88, 1.3, 0.9, 2], [96, 84, 1, 0.7, 1],
];
function pearls(scene) {
    const cup = $('.ta-media', scene);
    const all = PEARLS.map(([x, y, d, near, tone], i) => {
        const p = make('span', { className: 'pearl', ariaHidden: 'true' });
        p.style.cssText = `left:${x}%;top:${y}%;--d:${d}rem;--near:${near};--c:${['#8f1734', '#f29db8', '#fff1ea'][tone]};--t:${(4.5 + (i * 1.7) % 4).toFixed(1)}s;--from:${(-i * 0.8).toFixed(1)}s`;
        p.append(make('i', {}));
        return p;
    });
    scene.append(...all);
    return (delay) => {
        const s = scene.getBoundingClientRect();
        const c = cup.getBoundingClientRect();
        const mouth = [c.left - s.left + c.width / 2, c.top - s.top + c.height * 0.36];
        all.forEach((p, i) => {
            const from = `translate(${(mouth[0] - p.offsetLeft).toFixed()}px, ${(mouth[1] - p.offsetTop).toFixed()}px) scale(0)`;
            play(p, [{ transform: from, opacity: 0 }, { opacity: 1, offset: 0.15 }, { transform: 'scale(1.25)', offset: 0.7 }, { transform: 'none', opacity: 1 }], { delay: delay + 350 + ((i * 7) % 12) * 55, duration: 1500 });
        });
    };
}

/** The last lines arrive together: below them there is no more page to scroll. */
const foot = (el, delay) => [...el.children].forEach((c, i) => rise(c, delay + i * 90));

/* ---------- Who arrives how ---------- */
const PARTS = [
    [openTitle, '.works-head h2, .sheet h3, .demo h4, .services-head h2, .always h3, .process-head h2, .about-copy h2, .faq h2'],
    [standUp, '.contact h2'],
    [rise, '.lead, .sheet-copy > p, .films, .reel-caption, .about-copy > p, .game-copy > p, .demo-copy > p:not(.sheet-tech), .contact-lead, .preview-title, .direct, .topics, .agree, .note'],
    [foot, '.footer .wrap'],
    [mark, '.folds li'],
    [line, '.more li'],
    [flap, '.offers > li:not(.ruler)'],
    [unroll, '.facts div, .faq details, .field'],
    [pop, '.sheet-actions .btn, .services-head .btn, .about-copy > .btn, .send .btn'],
    [dogEar, '.ear'],
    [boatScreen, '.screen'],
    [phone, '.phone'],
    [panel, '.gta-panel'],
    [half, '.game .clip, .demo .clip'],
    [projector, '.reel-main'],
    [film, '.reel-strip'],
    [block, '.game:first-child h4'],
    [ballName, '.game:last-child h4'],
    [meter, '.meter'],
    [note, '.bubble'],
];

const way = new WeakMap();
const waiting = new Set();
let arrive = null;
const onArrival = (entries) => {
    // Those that come into view together follow one another, top to bottom
    entries.filter((e) => e.isIntersecting && waiting.has(e.target))
        .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top || a.boundingClientRect.left - b.boundingClientRect.left)
        .forEach((e, i) => {
            arrive.unobserve(e.target);
            waiting.delete(e.target);
            e.target.classList.remove('wait');
            way.get(e.target)(e.target, Math.min(i, 9) * 80);
        });
};

function wait(el, how) {
    way.set(el, how);
    waiting.add(el);
    el.classList.add('wait');
    arrive.observe(el);
}

function showAll() {
    settle();
    waiting.forEach(here);
    $$('.wait').forEach((el) => el.classList.remove('wait'));
}

let burst = null;
function arrivals() {
    if (calm()) { showAll(); return; }
    // All the reading first, then all the writing: one by one, every step would lay the page out again
    const below = (el) => el.getBoundingClientRect().top >= innerHeight; // the rest is already in front of you
    const scene = $('.ta-scene');
    const cup = $('.ta-media', scene);
    // The line they cross is at most 90 px high: below the last lines of the page there is nothing to scroll
    arrive ||= new IntersectionObserver(onArrival, { rootMargin: `0px 0px ${-Math.min(90, Math.round(innerHeight * 0.09))}px 0px` });
    const later = PARTS.flatMap(([how, which]) => $$(which).filter((el) => !way.has(el) && below(el)).map((el) => [el, how]));
    const cupLater = below(cup);
    const glow = $('.reel-glow');
    // A handful at a time, from the top: a phone keeps answering meanwhile
    later.sort(([a], [b]) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
    const next = () => {
        if (calm()) return;
        const some = later.splice(0, 24);
        const tops = some.map(([el]) => below(el));
        some.forEach(([el, how], i) => { if (tops[i]) wait(el, how); });
        if (some.some(([el]) => el.matches('.reel-main')) && waiting.has($('.reel-main'))) glow.classList.add('wait');
        if (later.length) requestAnimationFrame(() => setTimeout(next));
    };
    next();
    if (!burst) {
        const jump = (delay) => pearls(scene)(delay); // they are made when they are needed
        burst = true;
        if (cupLater) wait(cup, (el, delay) => {
            play(el, [{ opacity: 0, transform: 'translateY(8%) scale(0.84)' }, shown, { opacity: 1, transform: 'none' }], { delay, duration: 1400 });
            jump(delay);
        });
        else jump(0);
        const opened = new IntersectionObserver((entries) => entries.forEach((e) => {
            if (!e.isIntersecting) return;
            opened.unobserve(e.target);
            if (!calm()) creases(e.target, 0);
        }), { rootMargin: '0px 0px -30% 0px' });
        $$('.process, .contact').forEach((el) => opened.observe(el));
        new IntersectionObserver(([e]) => scene.classList.toggle('is-live', e.isIntersecting)).observe(scene);
    }
}

/* ---------- The hand ---------- */
function hand() {
    if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    // Screens, phones and pearls lean towards the pointer
    $$('.sheet-rb, .sheet-ta').forEach((sheet) => {
        sheet.addEventListener('pointermove', (e) => {
            sheet.style.setProperty('--tx', ((e.clientX / innerWidth) * 2 - 1).toFixed(3));
            sheet.style.setProperty('--ty', ((e.clientY / innerHeight) * 2 - 1).toFixed(3));
        }, { passive: true });
    });
    // A button is lit where the pointer is, and its label leans that way
    document.addEventListener('pointermove', (e) => {
        const btn = e.target.closest?.('.btn');
        if (!btn) return;
        const r = btn.getBoundingClientRect();
        const [x, y] = [e.clientX - r.left, e.clientY - r.top];
        btn.style.setProperty('--bx', `${x.toFixed()}px`);
        btn.style.setProperty('--by', `${y.toFixed()}px`);
        btn.style.setProperty('--mx', `${((x / r.width - 0.5) * 9).toFixed(1)}px`);
        btn.style.setProperty('--my', `${((y / r.height - 0.5) * 6).toFixed(1)}px`);
    }, { passive: true });
    // The two games play with their names again
    $$('.game').forEach((game, i) => game.addEventListener('pointerenter', () => {
        const name = $('h4', game);
        if (!name.classList.contains('wait')) (i ? hop : blocks)(name);
    }));
}

/* ---------- Gestures called by the page ---------- */
/** The message leaves: its sheet folds into a dart and flies away, then a new sheet is put down. */
export function sendOff(sheet) {
    if (calm()) return;
    here(sheet); // on a phone it may still be waiting below the button
    const r = sheet.getBoundingClientRect();
    const dart = sheet.cloneNode(true);
    dart.removeAttribute('id');
    dart.classList.add('dart');
    dart.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px`;
    document.body.append(dart);
    sheet.classList.add('wait');
    const flat = 'polygon(50% 0%, 100% 0%, 100% 100%, 50% 100%, 0% 100%, 0% 0%)';
    const house = 'polygon(50% 0%, 100% 34%, 100% 100%, 50% 100%, 0% 100%, 0% 34%)';
    const thin = 'polygon(50% 0%, 72% 60%, 72% 100%, 50% 100%, 28% 100%, 28% 60%)';
    const plane = 'polygon(50% 0%, 96% 88%, 58% 74%, 50% 100%, 42% 74%, 4% 88%)';
    const [w, h] = [innerWidth - r.left, r.top + r.height + 200];
    const flight = play(dart, [
        { clipPath: flat, backgroundPosition: '0% 0', color: '#24103a', transform: 'perspective(70rem)', offset: 0, easing: FOLD },
        { clipPath: house, backgroundPosition: '12% 0', color: '#24103a', transform: 'perspective(70rem) rotateX(18deg)', offset: 0.15, easing: FOLD },
        { clipPath: thin, backgroundPosition: '50% 0', color: 'transparent', transform: 'perspective(70rem) rotateX(24deg) scale(0.86)', offset: 0.29, easing: 'ease-in' },
        { clipPath: thin, transform: 'perspective(70rem) rotateX(24deg) rotateY(90deg) scale(0.8)', offset: 0.37 },
        { clipPath: plane, transform: 'perspective(70rem) rotateX(24deg) rotateY(90deg) scale(0.8)', offset: 0.3701, easing: 'ease-out' },
        { clipPath: plane, transform: 'perspective(70rem) translate(-1.5rem, 1.5rem) rotate(38deg) rotateX(28deg) rotateY(0deg) scale(0.6)', offset: 0.56, easing: 'cubic-bezier(0.5, 0, 0.9, 0.6)' },
        { clipPath: plane, transform: `perspective(70rem) translate(${(w * 0.45).toFixed()}px, ${(-h * 0.42).toFixed()}px) rotate(52deg) rotateX(20deg) rotateY(-24deg) scale(0.42)`, offset: 0.82, easing: 'linear' },
        { clipPath: plane, transform: `perspective(70rem) translate(${w.toFixed()}px, ${(-h).toFixed()}px) rotate(44deg) rotateX(10deg) rotateY(-30deg) scale(0.26)`, backgroundPosition: '50% 0', color: 'transparent', offset: 1 },
    ], { duration: 2300, easing: 'linear', fill: 'both' });
    // WhatsApp opens on top of the page: the dart waits for you to come back
    const hold = () => (document.hidden ? flight.pause() : flight.play());
    document.addEventListener('visibilitychange', hold);
    flight.finished.catch(() => {}).then(() => {
        document.removeEventListener('visibilitychange', hold);
        dart.remove();
        sheet.classList.remove('wait');
        if (!calm()) note(sheet, 0);
    });
}

/** The preview trembles a little under the pen. */
export function scribble(sheet) {
    if (calm() || sheet.classList.contains('wait')) return;
    sheet.animate([{ rotate: '-0.5deg' }, { rotate: '0.25deg' }, { rotate: '0deg' }], { duration: 260, easing: 'ease-out' });
}

/** A picture grows out of the place where it was. */
export function growFrom(img, from) {
    if (calm()) return;
    const to = img.getBoundingClientRect();
    if (!to.width || !from.width) return;
    play(img, [{ transformOrigin: '0 0', transform: `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width})` }, { transformOrigin: '0 0', transform: 'none' }], { duration: 650 });
}

/** Whoever uses the keyboard waits for nothing: what is around the control is simply there. */
function noWaiting(e) {
    if (!e.target.matches?.(':focus-visible')) return;
    const place = e.target.closest('.sheet, section, footer');
    if (!place) return;
    waiting.forEach((el) => { if (place.contains(el)) here(el); });
    $$('.wait', place).forEach((el) => el.classList.remove('wait'));
    [...live].forEach((a) => { if (place.contains(a.effect.target)) a.finish(); });
}

export function mountMotion() {
    // The first screen has its own opening: the rest can be prepared once it has been shown
    requestAnimationFrame(() => setTimeout(arrivals, 80));
    document.addEventListener('focusin', noWaiting);
    hand();
    onMotion(arrivals);
    addEventListener('beforeprint', showAll);
    root.classList.add('has-motion');
}
