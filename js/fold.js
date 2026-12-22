/* ==========================================================================
   From a flat sheet to the fox, in four folds

   One fold for each step of the way of working, driven by the scroll:
   0 flat sheet with its creases, 1 the top half folds back, 2 the ears flip up,
   3 the muzzle pushes forward, 4 the colours arrive and the fox comes alive.
   Small 3D engine on a 2D canvas: hinge rotations, painter's order, one light.
   ========================================================================== */

const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const mix = (a, b, t) => a + (b - a) * t;
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const mixPoint = (a, b, t) => a.map((v, i) => mix(v, b[i], t));

// Final position of the points of the logo (x, y, depth)
const FOX = {
    earL: [-0.5, 0.7, 0], browL: [-0.2, 0.2, 0.17], cheekL: [-0.8, 0.1, -0.05],
    bridge: [0, 0.04, 0.36], nose: [0, -0.54, 0.26], muzzleL: [-0.08, -0.54, 0.165], chin: [0, -0.7, 0.18],
};
const mirror = ([x, y, z]) => [-x, y, z];

const hexToRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const LOGO = {
    earL: '#d8b4fe', earR: '#a855f7', brow: '#f0abfc', bridgeL: '#dc90fb', bridgeR: '#8b74f8',
    cheekL: '#9333ea', cheekR: '#4f46e5', tip: '#ffffff',
};

/** Rotates a flap about the line a→b. `u` is the position along the hinge, `d` the distance from it. */
function hinge(a, b, u, d, angle) {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const dir = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
    const up = [-dir[1], dir[0]];
    const h = d * Math.cos(angle);
    return [a[0] + dir[0] * u + up[0] * h, a[1] + dir[1] * u + up[1] * h, a[2] - d * Math.sin(angle)];
}

/** Every facet of the paper at progress p (0 to 4). */
function model(p) {
    const [t1, t2, t3, t4] = [0, 1, 2, 3].map((i) => ease(clamp((p - i) / 0.86)));
    const y0 = 0.1;
    const flat = (k, z = 0) => [FOX[k][0], FOX[k][1], z];

    const cheekL = mixPoint([-0.8, y0, 0], FOX.cheekL, t3);
    const cheekR = mirror(cheekL);
    const browL = mixPoint([-0.2, mix(y0, 0.2, t2), 0], FOX.browL, t3);
    const browR = mirror(browL);
    const bridge = mixPoint(flat('bridge'), FOX.bridge, t3);
    const nose = mixPoint(flat('nose'), FOX.nose, t3);
    const muzzleL = mixPoint(flat('muzzleL'), FOX.muzzleL, t3);
    const muzzleR = mirror(muzzleL);
    const chin = mixPoint(flat('chin'), FOX.chin, t3);

    // The top half turns back about the line between the cheeks
    const back = Math.PI * t1;
    const gap = -0.012;
    const top = [0, y0 + 0.8 * Math.cos(back), -0.8 * Math.sin(back) + gap * t1];

    // The ears are the corners of that half, turned up again from behind
    const lift = Math.PI * (1 - t2);
    const reach = mix(0.385, 0.5425, t2);
    const settle = (q) => [q[0], q[1], q[2] + mix(gap * t1, 0, t2)];
    let earL;
    if (t2 > 0) {
        earL = settle(hinge(cheekL, browL, 0.3946, reach, lift));
    } else {
        earL = [-0.8 + 0.3946, y0 + 0.385 * Math.cos(back), -0.385 * Math.sin(back) + gap * t1];
    }
    const twitch = t4 > 0 && t4 < 1 ? Math.sin(t4 * Math.PI * 3) * 0.03 * (1 - t4) : 0;
    earL = [earL[0] - twitch, earL[1] + twitch, earL[2]];
    const earR = mirror(earL);

    const hiddenTop = [[browL, earL, top], [browR, top, earR], [browL, top, browR]];
    const faces = [];
    const add = (pts, key, layer) => faces.push({ pts, key, layer });

    if (t1 < 1) hiddenTop.forEach((f) => add(f, 'sheet', 0));
    add([cheekL, earL, browL], 'earL', t2 > 0 ? 2 : 0);
    add([cheekR, browR, earR], 'earR', t2 > 0 ? 2 : 0);
    add([browL, browR, bridge], 'brow', 1);
    add([browL, bridge, nose], 'bridgeL', 1);
    add([browL, nose, muzzleL], 'bridgeL', 1);
    add([browR, nose, bridge], 'bridgeR', 1);
    add([browR, muzzleR, nose], 'bridgeR', 1);
    add([cheekL, browL, muzzleL], 'cheekL', 1);
    add([cheekL, muzzleL, chin], 'cheekL', 1);
    add([cheekR, muzzleR, browR], 'cheekR', 1);
    add([cheekR, chin, muzzleR], 'cheekR', 1);
    add([muzzleL, nose, chin], 'tip', 1);
    add([muzzleR, chin, nose], 'tip', 1);
    return { faces, t1, t2, t3, t4 };
}

/** `calm()` tells whether animations are off: then the finished fox is simply shown. */
export function mountFold(canvas, { calm = () => false } = {}) {
    const ctx = canvas.getContext('2d');
    let target = calm() ? 4 : 0;
    let p = target;
    let v = 0;
    let visible = false;
    let raf = 0;
    let last = 0;
    let time = 0;
    let size = [0, 0];
    let colours = null;
    const look = { x: 0, y: 0, tx: 0, ty: 0 };

    const readColours = () => {
        const css = getComputedStyle(canvas);
        const probe = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
        const rgb = (name) => {
            probe.fillStyle = css.getPropertyValue(name);
            probe.fillRect(0, 0, 1, 1);
            return [...probe.getImageData(0, 0, 1, 1).data.slice(0, 3)];
        };
        colours = { front: rgb('--sheet-front'), back: rgb('--sheet-back'), crease: rgb('--sheet-crease'), shadow: css.getPropertyValue('--sheet-shadow') };
    };

    function draw() {
        const [w, h] = size;
        if (!w) return;
        if (!colours) readColours();
        const dpr = canvas.width / w;
        const { faces, t1, t2, t3, t4 } = model(p);
        const alive = t4;

        // The sheet starts lying at an angle and turns to face you as it takes shape
        const pitch = mix(-0.92, -0.16, ease(clamp(p / 3))) * (1 - alive) + (look.y * 0.22 + Math.sin(time * 0.9) * 0.03) * alive;
        const yaw = (mix(0.5, -0.42, clamp(p / 3)) + Math.sin(time * 0.5) * 0.04) * (1 - alive) + (look.x * 0.4 + Math.sin(time * 0.6) * 0.09) * alive;
        const roll = mix(-0.34, 0.05, ease(clamp(p / 2.4))) * (1 - alive);
        const pop = 1 + Math.sin(clamp(t4 * 1.15) * Math.PI) * 0.07;
        const s = Math.min(w / 1.95, h / 1.95) * pop;
        const [cx, sx, cy, sy, cz, sz] = [Math.cos(pitch), Math.sin(pitch), Math.cos(yaw), Math.sin(yaw), Math.cos(roll), Math.sin(roll)];
        const turn = ([x, y, z]) => {
            const x1 = x * cz - y * sz;
            const y1 = x * sz + y * cz;
            const x2 = x1 * cy + z * sy;
            const z2 = -x1 * sy + z * cy;
            return [x2, y1 * cx - z2 * sx, y1 * sx + z2 * cx];
        };
        const centre = [w / 2, h * 0.5 + Math.sin(time * 0.8) * h * 0.008 - mix(0, 0.02, t1) * h];
        const depth = 5.2;
        const project = ([x, y, z]) => {
            const k = depth / (depth - z);
            return [centre[0] + x * s * k, centre[1] - (y - 0.04) * s * k];
        };
        const light = [-0.42, 0.62, 0.66];

        const solid = faces.map((f) => {
            const q = f.pts.map(turn);
            const a = [q[1][0] - q[0][0], q[1][1] - q[0][1], q[1][2] - q[0][2]];
            const b = [q[2][0] - q[0][0], q[2][1] - q[0][1], q[2][2] - q[0][2]];
            const n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
            const len = Math.hypot(...n) || 1;
            const facing = n[2] / len;
            const lit = ((n[0] * light[0] + n[1] * light[1] + n[2] * light[2]) / len) * (facing < 0 ? -1 : 1);
            return { ...f, q: q.map(project), z: (q[0][2] + q[1][2] + q[2][2]) / 3, lit, facing };
        });
        // Layers first (what is folded behind stays behind), then depth
        const behind = t1 > 0.5 ? 0 : 1;
        solid.sort((A, B) => (A.layer === 0 ? (behind ? 0 : -9) : 0) - (B.layer === 0 ? (behind ? 0 : -9) : 0) || A.z - B.z);

        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, w, h);

        // Shadow on the table: the same silhouette, blurred and pushed away from the light
        const lift = mix(0.035, 0.13, clamp(p / 4)) * h;
        ctx.save();
        ctx.shadowColor = colours.shadow;
        ctx.shadowBlur = mix(14, 60, clamp(p / 4)) * dpr;
        ctx.shadowOffsetX = (lift * 0.55 + w * 3) * dpr;
        ctx.shadowOffsetY = lift * dpr;
        ctx.fillStyle = '#000';
        ctx.beginPath();
        solid.forEach(({ q }) => {
            const ccw = (q[1][0] - q[0][0]) * (q[2][1] - q[0][1]) - (q[1][1] - q[0][1]) * (q[2][0] - q[0][0]) > 0;
            (ccw ? q : [q[0], q[2], q[1]]).forEach(([x, y], i) => (i ? ctx.lineTo(x - w * 3, y) : ctx.moveTo(x - w * 3, y)));
            ctx.closePath();
        });
        ctx.fill();
        ctx.restore();

        ctx.lineJoin = 'round';
        solid.forEach(({ q, key, lit, facing, layer }) => {
            // Which side of the paper is up: the back shows while a flap is turning over
            const showsBack = layer === 0 ? facing > 0 : key.startsWith('ear') && t2 > 0 && t2 < 0.5;
            const paper = showsBack ? colours.back : colours.front;
            const logo = LOGO[key] ? hexToRgb(LOGO[key]) : colours.front;
            const base = mixPoint(paper, logo, alive);
            const shade = mix(0.58 + 0.5 * clamp(lit, 0, 1), 0.86 + 0.18 * clamp(lit, 0, 1), alive);
            const tone = (k) => `rgb(${base.map((c) => Math.round(clamp(c * shade * k, 0, 255))).join(',')})`;
            const g = ctx.createLinearGradient(q[0][0], q[0][1], (q[1][0] + q[2][0]) / 2, (q[1][1] + q[2][1]) / 2);
            g.addColorStop(0, tone(1.05));
            g.addColorStop(1, tone(0.94));
            ctx.fillStyle = g;
            ctx.strokeStyle = g;
            ctx.lineWidth = 0.8;
            ctx.beginPath();
            q.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
        });

        // The creases, drawn on the sheet before they are used
        const crease = `rgba(${colours.crease.join(',')},`;
        const line = (a, b, alpha, dash) => {
            if (alpha <= 0.01) return;
            const [A, B] = [project(turn(a)), project(turn(b))];
            ctx.strokeStyle = `${crease}${alpha})`;
            ctx.setLineDash(dash || []);
            ctx.beginPath();
            ctx.moveTo(...A);
            ctx.lineTo(...B);
            ctx.stroke();
        };
        ctx.lineWidth = Math.max(1, s * 0.006);
        const f = solid.reduce((m, x) => ({ ...m, [x.key + x.layer]: x.pts }), {});
        const face = faces.filter((x) => x.layer === 1).map((x) => x.pts);
        const dash = [s * 0.035, s * 0.028];
        line([-0.8, 0.1, 0], [0.8, 0.1, 0], 0.8 * (1 - clamp(p * 1.6)), dash);
        if (t1 < 0.5 && f.earL0) {
            line(f.earL0[1], f.earL0[2], 0.6 * (1 - t1 * 2), dash);
            line(f.earR0[1], f.earR0[2], 0.6 * (1 - t1 * 2), dash);
        }
        const seam = 0.55 * (1 - t3);
        [[0, 0, 2], [0, 1, 2], [1, 1, 2], [3, 0, 1], [2, 0, 2], [4, 0, 1], [6, 1, 2], [9, 0, 1]].forEach(([i, a, b]) => line(face[i][a], face[i][b], seam, i > 4 ? null : dash));
        ctx.setLineDash([]);
    }

    function frame(now) {
        raf = 0;
        const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
        last = now;
        time += dt;
        const k = 60;
        v += ((target - p) * k - v * 2 * Math.sqrt(k)) * dt;
        p = clamp(p + v * dt, 0, 4);
        look.x += (look.tx - look.x) * Math.min(1, dt * 5);
        look.y += (look.ty - look.y) * Math.min(1, dt * 5);
        draw();
        wake();
    }

    function wake() {
        if (!raf && visible && !calm()) raf = requestAnimationFrame(frame);
    }

    const api = {
        /** 0 = flat sheet, 4 = finished fox. */
        to(value) {
            if (calm()) {
                if (p !== 4) api.set(4);
                return;
            }
            target = clamp(value, 0, 4);
            wake();
        },
        /** Jump without animating: used by still frames and tests. */
        set(value, at = time) {
            target = p = clamp(value, 0, 4);
            v = 0;
            time = at;
            draw();
        },
        refresh() {
            colours = null;
            last = 0;
            draw();
            wake();
        },
    };

    new ResizeObserver(() => {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        size = [canvas.clientWidth, canvas.clientHeight];
        canvas.width = Math.round(size[0] * dpr);
        canvas.height = Math.round(size[1] * dpr);
        draw();
    }).observe(canvas);
    new IntersectionObserver(([e]) => {
        visible = e.isIntersecting;
        last = 0;
        wake();
    }).observe(canvas);
    window.addEventListener('pointermove', (e) => {
        if (!visible || e.pointerType === 'touch') return;
        const r = canvas.getBoundingClientRect();
        look.tx = clamp((e.clientX - r.left - r.width / 2) / window.innerWidth, -0.8, 0.8) * 1.6;
        look.ty = clamp((e.clientY - r.top - r.height / 2) / window.innerHeight, -0.8, 0.8) * 1.6;
    }, { passive: true });
    return api;
}
