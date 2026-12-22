/* ==========================================================================
   Glass for the controls

   The material is CSS (.glass in css/site.css) and works everywhere: frosted,
   saturated backdrop, bright rim, a highlight that follows the pointer.
   Chromium also gets real refraction at the rim: an SVG displacement filter used
   as a backdrop-filter, with a map generated for the element's exact size and
   corner radius. It bends whatever is behind the glass right now.

   Markup: class="glass" data-lens="strength bevel [split]"
   ========================================================================== */

const SVG = 'http://www.w3.org/2000/svg';
const canBend = (() => {
    const ua = navigator.userAgent;
    const chromium = /Chrome|Chromium|Edg\//.test(ua) && !/iPhone|iPad|iPod/.test(ua);
    return chromium
        && typeof ResizeObserver !== 'undefined'
        && CSS.supports('backdrop-filter', 'url(#x)')
        && !matchMedia('(prefers-reduced-transparency: reduce)').matches;
})();

/** Displacement map of a rounded rectangle: red and green pull inwards, more towards the rim.
    A bitmap written byte by byte: even the smallest canvas waits for the graphics card, which is busy at the start. */
const maps = new Map();
function lensMap(w, h, radius, bevel) {
    const key = `${w}x${h}-${radius.toFixed(1)}-${bevel}`;
    if (maps.has(key)) return maps.get(key);
    const s = Math.min(1, 320 / Math.max(w, h)); // feImage stretches it smoothly
    const cw = Math.max(2, Math.round(w * s));
    const ch = Math.max(2, Math.round(h * s));
    const row = Math.ceil((cw * 3) / 4) * 4;
    const file = new Uint8ClampedArray(54 + row * ch);
    const head = new DataView(file.buffer);
    head.setUint16(0, 0x424d); // "BM", then size, start of the pixels, width, height, one plane of 24 bits
    [[2, file.length], [10, 54], [14, 40], [18, cw], [22, ch], [26, 1 + (24 << 16)]].forEach(([at, v]) => head.setUint32(at, v, true));
    const r = Math.min(radius, w / 2, h / 2);
    for (let y = 0; y < ch; y += 1) {
        for (let x = 0; x < cw; x += 1) {
            const cx = (x + 0.5) / s - w / 2;
            const cy = (y + 0.5) / s - h / 2;
            const qx = Math.abs(cx) - (w / 2 - r);
            const qy = Math.abs(cy) - (h / 2 - r);
            const outside = Math.hypot(Math.max(qx, 0), Math.max(qy, 0));
            const depth = r - outside - Math.min(Math.max(qx, qy), 0);
            let dx = 0;
            let dy = 0;
            if (depth >= 0 && depth < bevel) {
                const corner = qx > 0 && qy > 0 && outside > 0;
                const nx = corner ? (Math.sign(cx) * qx) / outside : qx > qy ? Math.sign(cx) : 0;
                const ny = corner ? (Math.sign(cy) * qy) / outside : qx > qy ? 0 : Math.sign(cy);
                const t = 1 - depth / bevel;
                // A smooth shoulder plus a faint inner ripple, like the edge of a drop
                const pull = t * t * (3 - 2 * t) + 0.08 * Math.sin(t * Math.PI);
                dx = -nx * pull;
                dy = -ny * pull;
            }
            const i = 54 + (ch - 1 - y) * row + x * 3; // rows from the bottom up; blue, green, red
            file[i] = 128;
            file[i + 1] = Math.round(128 + dy * 127);
            file[i + 2] = Math.round(128 + dx * 127);
        }
    }
    let text = '';
    file.forEach((byte) => { text += String.fromCharCode(byte); });
    maps.set(key, `data:image/bmp;base64,${btoa(text)}`);
    return maps.get(key);
}

const bend = (scale, result = '') => `<feDisplacementMap in="SourceGraphic" in2="map" scale="${scale}" xChannelSelector="R" yChannelSelector="G"${result && ` result="${result}"`}/>`;
const only = (row, from, result) => `<feColorMatrix in="${from}" type="matrix" values="${[0, 1, 2].map((i) => (i === row ? [0, 1, 2, 3, 4].map((j) => +(j === row)).join(' ') : '0 0 0 0 0')).join(' ')} 0 0 0 1 0" result="${result}"/>`;

let defs = null;
let count = 0;

function bendBehind(el) {
    const [strength, bevel, split] = el.dataset.lens.split(' ').map(Number);
    count += 1;
    const id = `lens-${count}`;
    let built = '';

    const build = () => {
        const w = el.offsetWidth;
        const h = el.offsetHeight;
        if (!w || !h) return;
        const css = getComputedStyle(el);
        const r = Math.min(parseFloat(css.borderTopLeftRadius) || 0, w / 2, h / 2);
        const b = Math.min(bevel, h / 2, w / 2);
        const key = `${w}x${h}-${r}`;
        if (built === key) return;
        built = key;
        if (!defs) {
            const svg = document.createElementNS(SVG, 'svg');
            svg.setAttribute('aria-hidden', 'true');
            svg.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
            defs = svg.appendChild(document.createElementNS(SVG, 'defs'));
            document.body.append(svg);
        }
        const old = document.getElementById(id);
        const filter = document.createElementNS(SVG, 'filter');
        Object.entries({ id, x: 0, y: 0, width: w, height: h, filterUnits: 'userSpaceOnUse', 'color-interpolation-filters': 'sRGB' })
            .forEach(([k, v]) => filter.setAttribute(k, v));
        filter.innerHTML = `<feImage href="${lensMap(w, h, r, b)}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="none" result="map"/>${split
            ? bend(strength * 2, 'dr') + only(0, 'dr', 'r') + bend(strength * 2.12, 'dg') + only(1, 'dg', 'g') + bend(strength * 2.26, 'db') + only(2, 'db', 'b')
                + '<feBlend in="r" in2="g" mode="screen" result="rg"/><feBlend in="rg" in2="b" mode="screen"/>'
            : bend(strength * 2)}`;
        if (old) old.replaceWith(filter);
        else defs.append(filter);
        el.style.setProperty('--lens', `url(#${id}) blur(var(--g-lens-blur, 3px)) saturate(var(--g-saturate, 1.9)) brightness(var(--g-bright, 1.06))`);
        el.dataset.lensOn = '';
    };

    // Rebuild once a resize settles, not on every frame of it
    let timer = 0;
    new ResizeObserver(() => {
        clearTimeout(timer);
        timer = setTimeout(build, built ? 140 : 0);
    }).observe(el);
}

/** Highlight under the pointer or the finger. */
function shine(el) {
    const move = (e) => {
        const r = el.getBoundingClientRect();
        el.style.setProperty('--lx', `${(((e.clientX - r.left) / r.width) * 100).toFixed(1)}%`);
        el.style.setProperty('--ly', `${(((e.clientY - r.top) / r.height) * 100).toFixed(1)}%`);
    };
    el.addEventListener('pointermove', move, { passive: true });
    el.addEventListener('pointerdown', move, { passive: true });
    el.addEventListener('pointerleave', () => ['--lx', '--ly'].forEach((p) => el.style.removeProperty(p)), { passive: true });
}

export function glass(scope = document) {
    scope.querySelectorAll('.glass').forEach((el) => {
        if (el.dataset.glass) return;
        el.dataset.glass = '1';
        shine(el);
        if (canBend && el.dataset.lens) bendBehind(el);
    });
}
