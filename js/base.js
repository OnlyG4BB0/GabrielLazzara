/* ==========================================================================
   Shared by every page: storage, theme, motion preference, cookie choice, glass
   ========================================================================== */
import { glass } from './glass.js';

export const root = document.documentElement;
export const $ = (selector, scope = document) => scope.querySelector(selector);
export const $$ = (selector, scope = document) => [...scope.querySelectorAll(selector)];

/** localStorage that never throws (private windows, blocked storage). */
export const store = {
    get(key) { try { return localStorage.getItem(key); } catch { return null; } },
    set(key, value) { try { localStorage.setItem(key, value); } catch { /* the choice lasts for this page only */ } },
};

/* ---------- Motion: what the system asks for, unless the switch in the footer says otherwise ----------
   The first answer is given in the <head>, before anything is drawn. */
export const calm = () => root.dataset.motion === 'off';
export const onMotion = (fn) => addEventListener('site:motion', fn);
function move(on) {
    if (on) delete root.dataset.motion;
    else root.dataset.motion = 'off';
    dispatchEvent(new Event('site:motion'));
}
export function setMotion(on) {
    store.set('portfolio_motion', on ? 'on' : 'off');
    move(on);
}
matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', (e) => { if (!store.get('portfolio_motion')) move(!e.matches); });

/** The page as it was gives way to the new one: `frames` tell how. Without support it just changes. */
export async function turnPage(change, frames, options) {
    if (!document.startViewTransition) { await change(); return; }
    const turn = document.startViewTransition(change);
    turn.ready.then(() => root.animate(frames, { ...options, pseudoElement: '::view-transition-new(root)' })).catch(() => {});
    await turn.updateCallbackDone;
}
/** With less motion nothing travels, but a change is still seen happening. */
export const fade = (change) => turnPage(change, { opacity: [0, 1] }, { duration: 280, easing: 'ease' });

/* ---------- Theme: the new one spreads from the button, like a turned page ---------- */
const barColour = () => {
    const meta = $('meta[name="theme-color"]');
    if (meta) meta.content = root.dataset.theme === 'light' ? '#efeaf8' : '#0f0a1e';
};

export function theme(onChange = () => {}) {
    const paint = (name) => {
        root.dataset.theme = name;
        barColour();
        onChange();
    };
    // Changed on another page or in another tab: this one follows, also when "Back" brings it back as it was
    const follow = () => {
        const saved = store.get('portfolio_theme');
        if ((saved === 'light' || saved === 'dark') && saved !== root.dataset.theme) paint(saved);
    };
    addEventListener('pageshow', (e) => { if (e.persisted) follow(); });
    addEventListener('storage', (e) => { if (e.key === 'portfolio_theme') follow(); });
    barColour();
    document.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-theme-toggle]');
        if (!btn) return;
        const apply = () => {
            paint(root.dataset.theme === 'light' ? 'dark' : 'light');
            store.set('portfolio_theme', root.dataset.theme);
        };
        if (calm()) {
            fade(apply);
            return;
        }
        const r = btn.getBoundingClientRect();
        const x = r.left + r.width / 2;
        const y = r.top + r.height / 2;
        const far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
        turnPage(apply, { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${far}px at ${x}px ${y}px)`] }, { duration: 700, easing: 'cubic-bezier(.65, 0, .35, 1)' });
    });
}

/* ---------- Cookie choice (GDPR): statistics load only after a yes ---------- */
const CONSENT = 'portfolio_consent_v1';

const readChoice = () => {
    try {
        const saved = JSON.parse(store.get(CONSENT));
        const fresh = saved && saved.version === 1 && Date.now() - saved.ts < 365 * 864e5;
        return fresh ? saved : null; // asked again after twelve months
    } catch {
        return null;
    }
};

/** Counts an action, as long as the yes still stands. */
export function track(event, props) {
    if (typeof window.plausible !== 'function' || !readChoice()?.analytics) return;
    window.plausible(event, props ? { props } : undefined);
}

let refused = false;
function countVisits() {
    if ($('#plausible-script')) return;
    // A script that is running cannot be unloaded: after a no, given here or on another page, it hears nothing more
    const quiet = (e) => { if (refused || readChoice()?.analytics === false) e.stopImmediatePropagation(); };
    ['visibilitychange', 'blur', 'pageshow'].forEach((type) => addEventListener(type, quiet, true));
    const script = document.createElement('script');
    script.id = 'plausible-script';
    script.defer = true;
    script.dataset.domain = 'onlyg4bb0.github.io';
    script.src = 'https://plausible.io/js/script.js';
    document.head.append(script);
}

export function consent() {
    const box = $('#consent');
    if (!box) return;
    let opener = null;
    let closing = 0;
    const show = () => {
        clearTimeout(closing);
        box.hidden = false;
        void box.offsetWidth;
        box.classList.remove('is-off');
        makeRoom();
    };
    const hide = () => {
        box.classList.add('is-off');
        closing = setTimeout(() => { box.hidden = true; }, calm() ? 0 : 350);
        if (opener) opener.focus({ preventScroll: true });
        opener = null;
    };
    const obey = (analytics) => {
        if (!analytics && $('#plausible-script')) {
            refused = true;
            dispatchEvent(new Event('site:restart'));
            location.reload();
            return;
        }
        if (analytics) countVisits();
        if (!box.hidden) hide();
    };
    const choose = (analytics) => {
        store.set(CONSENT, JSON.stringify({ version: 1, necessary: true, analytics, ts: Date.now() }));
        obey(analytics);
    };
    // The answer may have been given on another page or in another tab
    const follow = () => {
        const saved = readChoice();
        if (saved) obey(saved.analytics);
    };
    addEventListener('pageshow', (e) => { if (e.persisted) follow(); }, true);
    addEventListener('storage', (e) => { if (e.key === CONSENT) follow(); });
    $('[data-consent="yes"]', box).addEventListener('click', () => choose(true));
    $('[data-consent="no"]', box).addEventListener('click', () => choose(false));
    box.addEventListener('keydown', (e) => { if (e.key === 'Escape' && readChoice()) hide(); });
    // It steps aside while it would cover the control in use from the keyboard
    const makeRoom = () => {
        const el = document.activeElement;
        if (box.hidden || !el) return;
        const a = box.getBoundingClientRect();
        const b = el.getBoundingClientRect();
        const covered = !box.contains(el) && el.matches(':focus-visible') && b.width > 0
            && b.bottom > a.top && b.top < a.bottom && b.right > a.left && b.left < a.right;
        box.classList.toggle('is-aside', covered);
    };
    document.addEventListener('focusin', () => requestAnimationFrame(makeRoom));
    document.addEventListener('focusout', () => requestAnimationFrame(makeRoom));
    addEventListener('scroll', makeRoom, { passive: true });
    document.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-open-consent]');
        if (!btn) return;
        opener = btn;
        show();
        $('button', box).focus({ preventScroll: true });
    });

    const saved = readChoice();
    if (saved && saved.analytics) countVisits();
    if (saved) return;
    // First the page, then the question: it would cover the opening, and nothing is counted before a yes
    const ask = () => setTimeout(() => { if (!readChoice()) show(); }, 900);
    const begun = () => {
        if ($('.hero') && scrollY < innerHeight * 0.3) return;
        removeEventListener('scroll', begun);
        ask();
    };
    addEventListener('scroll', begun, { passive: true });
    requestAnimationFrame(begun); // asking for the position now would lay the page out one time more
}

export { glass };
