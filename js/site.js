/* ==========================================================================
   The home page. Everything here enriches HTML that already works without it.
   ========================================================================== */
import { $, $$, calm, consent, fade, glass, onMotion, root, setMotion, theme, track } from './base.js';
import { pageUrl, prefetch, switchTo } from './lang-rewrite.js';
import { growFrom, mountMotion, scribble, sendOff, settle } from './motion.js';

const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const readStrings = () => JSON.parse($('#ui-strings').textContent);
let ui = readStrings();
let fox = null;
let fold = null;

// Old links to ?lang=en
if (new URLSearchParams(location.search).get('lang') === 'en' && root.dataset.lang === 'it') {
    location.replace(pageUrl('en') + location.hash);
}

/* ---------- One scroll loop for the whole page ---------- */
const onScroll = [];
let queued = false;
function scrolled() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
        queued = false;
        onScroll.forEach((fn) => fn(innerHeight));
    });
}
addEventListener('scroll', scrolled, { passive: true });
addEventListener('resize', scrolled, { passive: true });

/* ---------- Glass, theme, cookie choice ---------- */
glass();
consent();
theme(() => {
    if (fox) fox.refresh();
    if (fold) fold.refresh();
    scrolled();
});

/* ---------- Language: the page rewrites itself in place ---------- */
const addressLang = () => (/\/en\/(index\.html)?$/.test(location.pathname) ? 'en' : 'it');
let speaking = false;
async function speak(lang, push = true) {
    if (speaking) return;
    speaking = true;
    settle(); // no title may be in pieces while its words change
    let done = false;
    const change = async () => {
        done = await switchTo(lang, {
            animate: !calm(),
            push,
            onSwap() {
                ui = readStrings();
                dispatchEvent(new Event('site:lang'));
            },
        });
    };
    if (calm()) {
        await prefetch(lang); // the old page stands still during the change, so the new words must be here already
        await fade(change);
    } else await change();
    speaking = false;
    if (!done) {
        location.href = pageUrl(lang) + location.hash;
        return;
    }
    if (fox) fox.layout();
    scrolled();
    // "Back" was pressed while the words were still changing
    if (addressLang() !== root.dataset.lang) speak(addressLang(), false);
}
const otherLang = () => (root.dataset.lang === 'it' ? 'en' : 'it');

document.addEventListener('click', (e) => {
    const link = e.target.closest('[data-lang-toggle]');
    if (!link || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    speak(otherLang());
});
$('[data-lang-link]').addEventListener('pointerenter', () => prefetch(otherLang()), { passive: true });
addEventListener('popstate', () => {
    if (addressLang() !== root.dataset.lang) speak(addressLang(), false);
});

/* ---------- Navigation ---------- */
const bar = $('.nav-bar');
const links = $$('.nav-links a');
const thumb = $('.nav-thumb');
const surfaces = $$('[data-surface]');
const targets = links.map((a) => $(a.hash));

function placeThumb() {
    const here = links.find((a) => a.classList.contains('is-here'));
    thumb.classList.toggle('is-on', Boolean(here));
    if (!here) return;
    thumb.style.width = `${here.offsetWidth}px`;
    thumb.style.transform = `translateX(${here.offsetLeft}px)`;
}

onScroll.push((vh) => {
    // Where are we
    let now = -1;
    targets.forEach((t, i) => { if (t.getBoundingClientRect().top <= vh * 0.45) now = i; });
    if ($('#contact').getBoundingClientRect().top <= vh * 0.45) now = -1;
    if (links.findIndex((a) => a.classList.contains('is-here')) !== now) {
        links.forEach((a, i) => {
            a.classList.toggle('is-here', i === now);
            if (i === now) a.setAttribute('aria-current', 'true');
            else a.removeAttribute('aria-current');
        });
        placeThumb();
    }
    // What is under the glass: its ink turns light or dark accordingly
    const r = bar.getBoundingClientRect();
    const y = r.top + r.height / 2;
    let on = '';
    surfaces.forEach((s) => {
        const b = s.getBoundingClientRect();
        if (b.top <= y && b.bottom >= y) on = s.dataset.surface;
    });
    if (bar.dataset.on !== on) bar.dataset.on = on;
});
addEventListener('resize', placeThumb, { passive: true });
document.fonts.ready.then(placeThumb);

const menu = $('#menu');
const menuBtn = $('.menu-btn');
const behind = [$('#main'), $('.footer'), $('#consent')];
function openMenu(open, refocus = true) {
    if (menu.classList.contains('is-open') === open) return;
    menu.classList.toggle('is-open', open);
    root.classList.toggle('has-menu', open);
    menuBtn.setAttribute('aria-expanded', String(open));
    menuBtn.setAttribute('aria-label', open ? ui.menuClose : ui.menuOpen);
    behind.forEach((el) => { el.inert = open; });
    if (open) setTimeout(() => $('a', menu).focus({ preventScroll: true }), 60);
    else if (refocus) menuBtn.focus({ preventScroll: true });
}
menuBtn.addEventListener('click', () => openMenu(!menu.classList.contains('is-open')));
menu.addEventListener('click', (e) => { if (e.target.closest('a')) openMenu(false, false); });
$('.brand').addEventListener('click', () => openMenu(false, false));
addEventListener('keydown', (e) => { if (e.key === 'Escape') openMenu(false); });
matchMedia('(min-width: 1021px)').addEventListener('change', (e) => { if (e.matches) openMenu(false, false); });

/* ---------- The glass fox ---------- */
if (window.WebGL2RenderingContext) {
    const letters = document.fonts.load('850 100px "Mona Wide"').catch(() => {}); // a missing font must not cost the fox
    const ready = Promise.race([letters, new Promise((r) => setTimeout(r, 2500))]);
    // The words come first: waking the graphics card holds up every frame, so it waits until one has been shown
    const painted = new Promise((r) => {
        new PerformanceObserver(r).observe({ type: 'paint', buffered: true });
        requestAnimationFrame(() => setTimeout(r, 1200));
    });
    Promise.all([import('./fox.js'), painted]).then(([{ Fox }]) => Promise.all([Fox.create($$('[data-fox]')), ready])).then(([made]) => {
        fox = made;
        fox.pause(root.dataset.motion === 'off');
        document.fonts.ready.then(() => fox.layout());
    }).catch(() => root.classList.add('no-gl'));
} else {
    root.classList.add('no-gl');
}
$('.about-stage').addEventListener('pointerup', (e) => e.currentTarget.classList.add('was-held'));

/* ---------- The pile of project sheets ---------- */
const stack = $('.stack');
const sheets = $$('.sheet', stack);
const naturalTop = (sheet) => sheet.previousElementSibling.getBoundingClientRect().top;
let heights = '';
const measure = new ResizeObserver(() => {
    const now = sheets.map((s) => s.offsetHeight);
    if (now.join() === heights) return;
    heights = now.join();
    sheets.forEach((s, i) => s.style.setProperty('--h', `${now[i]}px`));
    scrolled();
});
sheets.forEach((s) => measure.observe(s));

const roomy = matchMedia('(min-width: 1021px) and (hover: hover)'); // phones only get what costs them no drawing
const shades = sheets.map((sheet) => $('.sheet-shade', sheet));
const covered = sheets.map(() => '');
onScroll.push((vh) => {
    const from = stack.getBoundingClientRect().top;
    const tops = sheets.map((sheet) => from + sheet.offsetTop); // where they lie, whatever their size at the moment
    const ear = $('.ear', stack).offsetHeight;
    sheets.slice(0, -1).forEach((sheet, i) => {
        const [lid, above] = [tops[i + 1], tops[i + 2]];
        const height = sheet.offsetHeight;
        const cover = clamp((tops[i] + height - lid) / Math.min(vh, height)).toFixed(3);
        // Through the cut corner of the sheet above one could still see it
        const under = above <= 0 && (lid + ear <= 0 || tops[i] >= lid);
        const state = `${cover} ${under} ${roomy.matches}`;
        if (state === covered[i]) return;
        covered[i] = state;
        if (shades[i]) shades[i].style.opacity = (cover * 0.6).toFixed(3);
        if (roomy.matches) sheet.style.setProperty('--sink', cover);
        else sheet.style.removeProperty('--sink');
        sheet.classList.toggle('is-covered', lid <= 0);
        sheet.classList.toggle('is-under', under);
    });
});

// The boat website scrolls on its own screens while its sheet is being read
const scrub = $('[data-scrub]');
onScroll.push((vh) => {
    const sheet = scrub.closest('.sheet');
    const at = naturalTop(sheet) + scrub.offsetTop;
    if (at > vh || at < -vh * 1.4 || calm()) return;
    const p = clamp((vh * 0.2 - at) / vh);
    $$('img', scrub).forEach((img) => {
        const room = Math.max(0, img.offsetHeight - img.parentElement.clientHeight);
        img.style.transform = `translateY(${(-p * room).toFixed(1)}px)`;
    });
});

// A long street: the picture of San Andreas drifts behind its sheet
const street = $('.gta-back');
onScroll.push((vh) => {
    const { top, height } = street.getBoundingClientRect();
    if (!roomy.matches || top > vh || top < -height || calm()) return;
    street.style.setProperty('--far', clamp((vh - top) / (vh + height)).toFixed(3));
});

// Keyboard: the sheet of the focused control comes fully into view, never half covered by the next
stack.addEventListener('focusin', (e) => {
    const sheet = e.target.closest('.sheet');
    if (!sheet || !e.target.matches(':focus-visible')) return;
    const next = sheets[sheets.indexOf(sheet) + 1];
    const show = () => {
        const box = e.target.getBoundingClientRect();
        const lid = next ? next.getBoundingClientRect().top : Infinity;
        if (box.top > bar.getBoundingClientRect().bottom && box.bottom < Math.min(innerHeight, lid) - 8) return;
        const inside = box.top - sheet.getBoundingClientRect().top;
        const room = Math.max(0, sheet.offsetHeight - innerHeight);
        scrollTo({ top: scrollY + naturalTop(sheet) + clamp(inside - innerHeight / 2, 0, room), behavior: 'instant' });
    };
    show();
    requestAnimationFrame(show); // browsers also scroll on their own, and too far for sheets that stick
});

/* ---------- Real footage: plays only while it is on screen, one clip at a time ---------- */
const frugal = navigator.connection && navigator.connection.saveData;
let hold = false; // a project is open on top of the page
function footage(src) {
    const video = document.createElement('video');
    Object.assign(video, { muted: true, loop: true, playsInline: true, preload: 'auto', disablePictureInPicture: true });
    video.setAttribute('aria-hidden', 'true');
    video.tabIndex = -1;
    [['webm', 'video/webm; codecs="vp9"'], ['mp4', 'video/mp4']].forEach(([ext, type]) => {
        video.append(Object.assign(document.createElement('source'), { src: `${src}.${ext}`, type }));
    });
    return video;
}

// Two clips side by side take turns: together they would fight for attention, and Chrome
// takes them for a video call and slows the whole screen down to their 30 frames a second
let turn = null;
let ready = []; // the clips in view that may play
let chosen = null; // started by hand: it may play although another one is more in view
const clips = $$('[data-clip]').map((el) => {
    const src = new URL(el.dataset.clip, document.baseURI).href;
    const btn = $('.clip-btn', el);
    const sheet = el.closest('.sheet');
    const clip = { el, sheet, video: null, stopped: calm() || frugal };

    const create = () => {
        clip.video = footage(src);
        clip.video.addEventListener('playing', (e) => e.target.classList.add('is-on'));
        clip.video.addEventListener('ended', () => {
            if (!el.parentElement.matches(':hover')) turn = ready[(ready.indexOf(clip) + 1) % ready.length];
            syncClips();
        });
        btn.before(clip.video);
    };
    // A phone saving battery refuses to start videos by itself: the button then offers to
    const refused = (error) => {
        if (error.name !== 'NotAllowedError') return;
        clip.stopped = true;
        syncClips();
    };
    // The share of its height in view: the next sheet may already be lying on it
    clip.inView = () => {
        const box = el.getBoundingClientRect();
        const next = sheets[sheets.indexOf(sheet) + 1];
        const floor = next ? Math.min(innerHeight, next.getBoundingClientRect().top) : innerHeight;
        return (Math.min(box.bottom, floor) - Math.max(box.top, 0)) / box.height;
    };
    clip.sync = () => {
        const waits = ready.includes(clip);
        const run = waits && clip === turn;
        if (waits && !clip.video) create();
        if (clip.video) {
            clip.video.loop = ready.length < 2;
            if (run === clip.video.paused) {
                if (run) clip.video.play().catch(refused);
                else clip.video.pause();
            }
        }
        btn.classList.toggle('is-paused', !run);
        btn.setAttribute('aria-label', run ? ui.videoPause : ui.videoPlay);
    };
    btn.addEventListener('click', () => {
        if (btn.classList.contains('is-paused')) {
            clip.stopped = false;
            turn = clip;
            chosen = clip;
        } else {
            clips.forEach((c) => { if (c.sheet === sheet) c.stopped = true; }); // or the other one would start
        }
        syncClips();
    });
    el.parentElement.addEventListener('pointerenter', (e) => {
        if (e.pointerType !== 'mouse' || !ready.includes(clip)) return;
        turn = clip;
        syncClips();
    });
    return clip;
});
function syncClips() {
    const share = clips.map((c) => (c.stopped || hold || document.hidden ? 0 : c.inView()));
    const most = Math.max(...share);
    ready = clips.filter((c, i) => share[i] >= 0.3 && (c === chosen || share[i] > most - 0.2));
    if (!ready.includes(turn)) turn = ready.find((c) => c.el.parentElement.matches(':hover')) || ready[0];
    clips.forEach((c) => c.sync());
}
onScroll.push(syncClips);
document.addEventListener('visibilitychange', syncClips);

// In the list of smaller projects the footage plays under the pointer
$$('[data-loop]').forEach((shot) => {
    const row = shot.closest('li');
    const src = new URL(shot.dataset.loop, document.baseURI).href; // read now: the address changes with the language
    let video = null;
    row.addEventListener('pointerenter', (e) => {
        if (e.pointerType !== 'mouse' || calm() || frugal) return;
        if (!video) {
            video = footage(src);
            shot.append(video);
        }
        video.currentTime = 0;
        video.play().then(() => video.classList.add('is-on')).catch(() => {});
    });
    row.addEventListener('pointerleave', () => {
        if (!video) return;
        video.pause();
        video.classList.remove('is-on');
    });
});

/* ---------- "Try it here": the project opens on top of the page ---------- */
const player = $('#player');
const playerStage = $('.player-stage', player);
function pauseAll(on) {
    hold = on;
    if (fox) fox.pause(on || root.dataset.motion === 'off');
    scrolled();
}
document.addEventListener('click', (e) => {
    const link = e.target.closest('[data-play]');
    if (!link || e.ctrlKey || e.metaKey || e.shiftKey || !player.showModal) return;
    e.preventDefault();
    $('#player-title').textContent = link.dataset.play;
    $('#player-tab').href = link.href;
    const frame = document.createElement('iframe');
    frame.title = link.dataset.play;
    frame.allow = 'fullscreen; gamepad; autoplay; accelerometer; gyroscope';
    frame.src = link.href;
    frame.addEventListener('load', () => frame.focus());
    playerStage.append(frame);
    player.showModal();
    pauseAll(true);
    track('project_open', { project: link.dataset.play });
});
player.addEventListener('close', () => {
    $$('iframe', player).forEach((f) => f.remove());
    pauseAll(false);
});
$('#player-tab').addEventListener('click', () => player.close());

/* ---------- Dialogs: close button, click outside ---------- */
$$('dialog').forEach((dialog) => dialog.addEventListener('click', (e) => {
    if (e.target === dialog || e.target.closest('[data-close]')) dialog.close();
}));

/* ---------- Frames from the films ---------- */
const reel = $('[data-reel]');
const main = $('.reel-main', reel);
const caption = $('.reel-caption', reel);
const shots = $$('[data-shot]', reel);
const strip = $('.reel-strip', reel);
const lightbox = $('#lightbox');
let shot = 0;
const wall = Object.assign(new Image(), { className: 'reel-glow', alt: '', loading: 'lazy' });
wall.setAttribute('aria-hidden', 'true');
main.before(wall);

/** Brings a frame fully into its strip, with a glimpse of the next one. The page itself does not move. */
function reveal(link) {
    const a = link.getBoundingClientRect();
    const b = strip.getBoundingClientRect();
    const left = Math.min(0, a.left - b.left - 40) + Math.max(0, a.right - b.right + 40);
    if (left) strip.scrollBy({ left, behavior: calm() ? 'instant' : 'smooth' });
}

function pickShot(index, animate = true) {
    shot = (index + shots.length) % shots.length;
    const link = shots[shot];
    const text = $('img', link).alt;
    if (main.href !== link.href) {
        main.href = link.href;
        const old = $('img', main);
        const img = Object.assign(new Image(1600, 900), { alt: '', src: link.href });
        img.decode().catch(() => {}).then(() => {
            if (main.href !== link.href) return;
            old.classList.remove('is-in');
            if (animate) img.classList.add('is-in');
            main.append(img);
            setTimeout(() => $$('img', main).slice(0, -1).forEach((i) => i.remove()), animate && !calm() ? 700 : 0);
        });
    }
    shots.forEach((s, i) => (i === shot ? s.setAttribute('aria-current', 'true') : s.removeAttribute('aria-current')));
    if (animate) reveal(link);
    wall.src = $('img', link).src;
    caption.textContent = text;
    caption.dataset.i18n = $('img', link).dataset.i18nAlt;
    if (lightbox.open) $('img', lightbox).src = link.href;
    $('img', lightbox).alt = text;
    $('figcaption', lightbox).textContent = text;
}
shots.forEach((link) => link.addEventListener('focus', () => requestAnimationFrame(() => reveal(link))));
shots.forEach((link, i) => link.addEventListener('click', (e) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    pickShot(i);
}));
main.addEventListener('click', (e) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey || !lightbox.showModal) return;
    e.preventDefault();
    const from = main.getBoundingClientRect();
    lightbox.showModal();
    pickShot(shot);
    growFrom($('img', lightbox), from);
});
$('[data-prev]', lightbox).addEventListener('click', () => pickShot(shot - 1));
$('[data-next]', lightbox).addEventListener('click', () => pickShot(shot + 1));
lightbox.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') pickShot(shot - 1);
    if (e.key === 'ArrowRight') pickShot(shot + 1);
});
pickShot(0, false);

/* ---------- Seen once: the stutters that disappear ---------- */
const seen = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (!e.isIntersecting) return;
    e.target.classList.add('is-seen');
    seen.unobserve(e.target);
}), { threshold: 0.6 });
$$('.dots').forEach((el) => seen.observe(el));

/* ---------- Services: a glass ruler slides to the line you are reading ---------- */
const offers = $('.offers');
if (matchMedia('(hover: hover)').matches) {
    const ruler = Object.assign(document.createElement('li'), { className: 'ruler glass', ariaHidden: 'true' });
    ruler.dataset.lens = '15 20 1';
    offers.append(ruler);
    glass(offers);
    offers.addEventListener('pointerover', (e) => {
        const row = e.target.closest('.offers > li:not(.ruler)');
        if (!row) return;
        const first = !ruler.classList.contains('is-on');
        if (first) ruler.style.transition = 'opacity .3s';
        ruler.style.height = `${row.offsetHeight}px`;
        ruler.style.transform = `translateY(${row.offsetTop}px)`;
        ruler.classList.add('is-on');
        if (first) requestAnimationFrame(() => requestAnimationFrame(() => { ruler.style.transition = ''; }));
    });
    offers.addEventListener('pointerleave', () => ruler.classList.remove('is-on'));
}

/* ---------- This page, measured on this device ---------- */
let lcp = 0;
let hidden = document.visibilityState !== 'visible'; // in a background tab the first paint waits for the visitor: it says nothing about speed
document.addEventListener('visibilitychange', () => { hidden ||= !lcp; }, { once: true });
let moved = Infinity; // when the visitor first scrolls: what loads after that is not part of opening the page
addEventListener('scroll', () => { moved = performance.now(); }, { once: true, passive: true });
try {
    const paint = new PerformanceObserver((list) => { lcp = list.getEntries().at(-1).startTime; });
    paint.observe({ type: 'largest-contentful-paint', buffered: true });
    addEventListener('scroll', () => paint.disconnect(), { once: true, passive: true });
} catch { /* not supported: the load time is used instead */ }

function measurePage() {
    if (document.readyState !== 'complete') {
        addEventListener('load', () => setTimeout(measurePage), { once: true });
        return;
    }
    const nav = performance.getEntriesByType('navigation')[0];
    const loaded = nav.loadEventEnd || nav.duration;
    const opened = Math.max(loaded, Math.min(moved, loaded + 1500));
    const files = performance.getEntriesByType('resource').filter((r) => r.startTime < opened);
    const weigh = (r) => r.encodedBodySize || r.transferSize || 0;
    const bytes = files.reduce((sum, r) => sum + weigh(r), weigh(nav));
    const third = performance.getEntriesByType('resource').filter((r) => /^http/.test(r.name) && new URL(r.name).host !== location.host);
    const number = (v, digits) => new Intl.NumberFormat(root.dataset.lang, { maximumFractionDigits: digits, minimumFractionDigits: digits }).format(v);
    const seconds = ((!hidden && lcp) || loaded) / 1000;
    $('[data-meter="lcp"]').textContent = `${number(seconds, seconds < 10 ? 2 : 0)} ${ui.seconds}`;
    $('[data-meter="kb"]').textContent = `${number(bytes / 1024, 0)} ${ui.kb}`;
    $('[data-meter="third"]').textContent = number(third.length, 0);
    if (third.length === 1) $('[data-i18n="meter_third"]').textContent = ui.thirdOne;
}
new IntersectionObserver((entries, io) => {
    if (!entries[0].isIntersecting) return;
    io.disconnect();
    measurePage();
    addEventListener('site:lang', measurePage);
}, { rootMargin: '300px' }).observe($('#meter'));

/* ---------- How I work: four folds, one fox ---------- */
const steps = $$('.steps li');
const foldCanvas = $('#fold');
new IntersectionObserver((entries, io) => {
    if (!entries[0].isIntersecting) return;
    io.disconnect();
    import('./fold.js').then(({ mountFold }) => {
        fold = mountFold(foldCanvas, { calm });
        onScroll.push(followSteps);
        scrolled();
    }).catch(() => root.classList.add('no-fold'));
}, { rootMargin: '800px' }).observe(foldCanvas);

function followSteps(vh) {
    const stage = foldCanvas.getBoundingClientRect();
    const beside = stage.right < steps[0].getBoundingClientRect().left + 1;
    // Each fold happens while its step comes into reading position
    const floor = Math.min(stage.bottom, vh * 0.6); // on a phone the steps pass under the stage, which first has to arrive
    const [from, to] = beside ? [vh * 0.92, vh * 0.42] : [vh * 1.02, floor + (vh - floor) * 0.42];
    let p = 0;
    let now = 0;
    steps.forEach((li, i) => {
        const r = li.getBoundingClientRect();
        const middle = beside ? r.top + r.height / 2 : r.top + 90;
        p += clamp((from - middle) / (from - to));
        if (middle < (from + to) / 2) now = i;
    });
    steps.forEach((li, i) => li.classList.toggle('is-now', i === now));
    fold.to(p);
}

/* ---------- Contact ---------- */
const form = $('#contact-form');
const preview = $('#preview');
const field = (name) => form.elements[name];
const topicText = () => {
    const on = $('input[name="topic"]:checked', form);
    return on ? on.nextElementSibling.textContent.trim() : '';
};

/** The message as Gabriel will read it. Empty fields show their example in grey in the preview. */
function lines() {
    const value = (name) => field(name).value.trim();
    const topic = topicText();
    return [
        [ui.waIntro, false],
        null,
        [`${ui.name}: `, false, value('name'), field('name').placeholder],
        [`${ui.email}: `, false, value('email'), field('email').placeholder],
        ...(topic ? [[`${ui.topic}: `, false, topic]] : []),
        null,
        ['', false, value('message'), field('message').placeholder],
    ];
}
const asText = () => lines().map((l) => (l ? l[0] + (l[2] || '') : '')).join('\n').trim();

function drawPreview() {
    preview.replaceChildren(...lines().flatMap((l) => {
        if (!l) return ['\n'];
        const parts = [l[0]];
        if (l.length > 2) {
            if (l[2]) parts.push(l[2]);
            else parts.push(Object.assign(document.createElement('span'), { className: 'ghost', textContent: l[3] }));
        }
        return [...parts, '\n'];
    }));
}
form.addEventListener('input', () => {
    ['name', 'message', 'consent'].forEach((n) => field(n).setCustomValidity(''));
    drawPreview();
    scribble(preview);
});

function valid() {
    ['name', 'message'].forEach((n) => {
        const el = field(n);
        if (el.value && !el.value.trim()) el.value = '';
    });
    field('consent').setCustomValidity(field('consent').checked ? '' : ui.consent);
    return form.reportValidity();
}

const phone = () => String.fromCharCode(51, 57, 51, 57, 49, 52, 57, 52, 54, 56, 49, 51);
let busy = 0;
form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (busy || !valid()) return;
    const btn = e.submitter || $('button[value="wa"]', form);
    const mail = btn.value === 'mail';
    const topic = topicText();
    const url = mail
        ? `mailto:${$('.direct a').textContent}?subject=${encodeURIComponent(`${ui.subject}${topic ? `: ${topic}` : ''} (${field('name').value.trim()})`)}&body=${encodeURIComponent(asText())}`
        : `https://wa.me/${phone()}?text=${encodeURIComponent(asText())}`;
    track(mail ? 'contact_email' : 'contact_whatsapp', { topic: topic || 'none' });

    const link = Object.assign(document.createElement('a'), { href: url, textContent: ui.retry });
    if (!mail) Object.assign(link, { target: '_blank', rel: 'noopener' });
    link.click();
    sendOff(preview);

    // The text stays in the form, and the link stays available if nothing opened
    const label = $('span', btn);
    const before = label.textContent;
    label.textContent = mail ? ui.mailOpening : ui.waOpening;
    $('#form-note').replaceChildren(link);
    busy = setTimeout(() => {
        busy = 0;
        if (label.textContent === (mail ? ui.mailOpening : ui.waOpening)) label.textContent = before;
    }, 2500);
});
// The cookie settings may start the page again: what was typed is handed over, and kept nowhere
addEventListener('site:restart', () => history.replaceState({ ...history.state, typed: [...new FormData(form)] }, ''));
if (history.state && history.state.typed) {
    history.state.typed.forEach(([name, value]) => {
        if (name === 'consent') field(name).checked = true;
        else field(name).value = value;
    });
    history.replaceState({ ...history.state, typed: null }, '');
}
drawPreview();
addEventListener('pageshow', drawPreview); // after "Back" or a reload the browser fills the fields in again

$$('[data-copy]').forEach((btn) => btn.addEventListener('click', async () => {
    const label = $('span', btn);
    try {
        await navigator.clipboard.writeText(btn.dataset.copy);
    } catch {
        return;
    }
    const before = label.textContent;
    label.textContent = ui.copied;
    setTimeout(() => { if (label.textContent === ui.copied) label.textContent = before; }, 2200);
}));

/* ---------- Animations on or off ---------- */
const motionBtn = $('[data-motion-toggle]');
const nameMotion = () => { $('[data-motion-state]').textContent = calm() ? ui.motionOff : ui.motionOn; };
function motionChanged() {
    const off = calm();
    nameMotion();
    motionBtn.setAttribute('aria-pressed', String(!off));
    clips.forEach((c) => { c.stopped = off || Boolean(frugal); });
    pauseAll(hold);
    if (fold) fold.refresh();
    scrolled();
}
motionBtn.addEventListener('click', () => setMotion(root.dataset.motion === 'off'));
onMotion(motionChanged);

/* ---------- Labels written by this file follow the language ---------- */
addEventListener('site:lang', () => {
    pickShot(shot, false);
    drawPreview();
    nameMotion();
    syncClips();
    menuBtn.setAttribute('aria-label', menu.classList.contains('is-open') ? ui.menuClose : ui.menuOpen);
    placeThumb();
    setTimeout(placeThumb, 1200);
});

motionChanged();
mountMotion();
scrolled();
(window.requestIdleCallback || ((fn) => setTimeout(fn, 2500)))(() => prefetch(otherLang()));
