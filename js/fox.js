/* ==========================================================================
   The glass fox

   The logo is an origami fox. Here it is a solid piece of crystal floating
   above the page, and the page is the sheet of paper underneath it:

   - refraction   every pixel of the fox is ray traced through its 27 facets
                  (up to four internal bounces). Where a ray leaves the glass
                  it lands on the page, so the letters you see through the fox
                  are the real letters of the heading, bent facet by facet
   - caustics     light is a parallel beam, and planar facets keep it parallel,
                  so the light patterns on the page have an exact solution:
                  each front facet clipped against each back facet, once per
                  wavelength. That is where the rainbow edges come from
   - the lamp     the pointer is the lamp. Move it and the light moves

   WebGL2, no libraries. Without WebGL2 the static SVG fox in the markup stays;
   with reduced motion a single still frame is drawn.
   ========================================================================== */

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const coarse = window.matchMedia('(hover: none), (pointer: coarse)').matches;

/* ---------- Small vector kit (plain arrays) ---------- */
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => mul(a, 1 / (Math.hypot(a[0], a[1], a[2]) || 1));
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const mix = (a, b, t) => a + (b - a) * t;

/* ---------- Geometry: the logo, closed into a solid ---------- */
// x and y come from the 100 × 100 logo artwork, z gives the folds their depth.
const POINTS = {
    earL: [-0.5, 0.7, 0.0], browL: [-0.2, 0.2, 0.17], cheekL: [-0.8, 0.1, -0.05],
    earR: [0.5, 0.7, 0.0], browR: [0.2, 0.2, 0.17], cheekR: [0.8, 0.1, -0.05],
    bridge: [0, 0.04, 0.36], muzzleL: [-0.08, -0.54, 0.165], muzzleR: [0.08, -0.54, 0.165],
    nose: [0, -0.54, 0.26], chin: [0, -0.7, 0.18],
    // Back of the head, never seen in the flat logo
    napeL: [-0.5, 0.32, -0.2], napeR: [0.5, 0.32, -0.2], crown: [0, 0.05, -0.44], throat: [0, -0.44, -0.18],
};

const FACETS = [
    ['earL', 'cheekL', 'browL', '#d8b4fe'],
    ['earR', 'browR', 'cheekR', '#a855f7'],
    ['browL', 'bridge', 'browR', '#f0abfc'],
    ['browL', 'nose', 'bridge', '#d98cfb'],
    ['browL', 'muzzleL', 'nose', '#d98cfb'],
    ['browR', 'bridge', 'nose', '#8b7cf8'],
    ['browR', 'nose', 'muzzleR', '#8b7cf8'],
    ['cheekL', 'muzzleL', 'browL', '#9333ea'],
    ['cheekL', 'chin', 'muzzleL', '#9333ea'],
    ['cheekR', 'browR', 'muzzleR', '#4f46e5'],
    ['cheekR', 'muzzleR', 'chin', '#4f46e5'],
    ['muzzleL', 'chin', 'nose', '#ffffff'],
    ['muzzleR', 'nose', 'chin', '#ffffff'],
    ['earL', 'napeL', 'cheekL', '#c8a2fb'],
    ['earL', 'browL', 'napeL', '#c8a2fb'],
    ['earR', 'cheekR', 'napeR', '#9b6bf5'],
    ['earR', 'napeR', 'browR', '#9b6bf5'],
    ['napeL', 'browL', 'crown', '#b57bfa'],
    ['napeL', 'crown', 'cheekL', '#a063f2'],
    ['napeR', 'crown', 'browR', '#7c6cf6'],
    ['napeR', 'cheekR', 'crown', '#6d5df0'],
    ['browL', 'browR', 'crown', '#c79bfd'],
    ['cheekL', 'crown', 'throat', '#8d45ec'],
    ['cheekR', 'throat', 'crown', '#5a50e8'],
    ['cheekL', 'throat', 'chin', '#8d45ec'],
    ['cheekR', 'chin', 'throat', '#5a50e8'],
];

const toLinear = (hex) => [1, 3, 5].map((i) => Math.pow(parseInt(hex.slice(i, i + 2), 16) / 255, 2.2));

function buildMesh() {
    const centre = [0, 0, -0.02];
    const facets = FACETS.map(([a, b, c, tint]) => ({
        keys: [a, b, c],
        v: [a, b, c].map((k) => sub(POINTS[k], centre)),
        tint: toLinear(tint),
    }));

    // Wind every facet the same way round, walking across shared edges, then face them outwards
    const seen = new Set([0]);
    const queue = [0];
    while (queue.length) {
        const f = facets[queue.shift()];
        for (let e = 0; e < 3; e += 1) {
            const a = f.keys[e];
            const b = f.keys[(e + 1) % 3];
            facets.forEach((g, j) => {
                if (g === f || seen.has(j) || !g.keys.includes(a) || !g.keys.includes(b)) return;
                const i = g.keys.indexOf(a);
                if (g.keys[(i + 1) % 3] === b) { g.keys.reverse(); g.v.reverse(); }
                seen.add(j);
                queue.push(j);
            });
        }
    }
    const volume = facets.reduce((s, f) => s + dot(f.v[0], cross(f.v[1], f.v[2])), 0);
    facets.forEach((f) => {
        if (volume < 0) { f.keys.reverse(); f.v.reverse(); }
        f.n = norm(cross(sub(f.v[1], f.v[0]), sub(f.v[2], f.v[0])));
    });
    // Edge normals: the polished bevel between two facets, which catches the light as a thin line
    facets.forEach((f) => {
        f.beside = [0, 1, 2].map((e) => {
            const a = f.keys[e];
            const b = f.keys[(e + 1) % 3];
            return facets.find((x) => x !== f && x.keys.includes(a) && x.keys.includes(b)) || f;
        });
        f.bevel = f.beside.map((g) => norm(add(f.n, g.n)));
    });
    return facets;
}

/** The same facets with their corners somewhere else: `at(key)` tells where. */
function reshape(facets, at) {
    const where = Object.fromEntries(Object.keys(POINTS).map((k) => [k, at(k)]));
    facets.forEach((f) => {
        f.v = f.keys.map((k) => where[k]);
        const n = cross(sub(f.v[1], f.v[0]), sub(f.v[2], f.v[0]));
        if (Math.hypot(...n) > 1e-9) f.n = norm(n);
    });
    facets.forEach((f) => { f.bevel = f.beside.map((g) => norm(add(f.n, g.n))); });
}

// The crystal grows from the chin up, and the ears come last (0 to 1 of the opening)
const ORDER = {
    chin: 0, nose: 0.03, muzzleL: 0.05, muzzleR: 0.07, throat: 0.06, bridge: 0.13, crown: 0.14, browL: 0.2, browR: 0.24,
    cheekL: 0.27, cheekR: 0.33, napeL: 0.42, napeR: 0.48, earL: 0.46, earR: 0.56,
};
const overshoot = (t) => { const u = clamp(t, 0, 1) - 1; return 1 + 2.5 * u * u * u + 1.5 * u * u; };

/** An ear turns about its base, the line between cheek and brow. */
function flick(tip, cheek, brow, angle) {
    const axis = norm(sub(brow, cheek));
    const arm = sub(tip, cheek);
    const [c, s] = [Math.cos(angle), Math.sin(angle)];
    return add(cheek, add(add(mul(arm, c), mul(cross(axis, arm), s)), mul(axis, dot(axis, arm) * (1 - c))));
}

/* ---------- Caustics: exact light transport through planar facets ---------- */
function refract(d, n, eta) {
    const c = dot(n, d);
    const k = 1 - eta * eta * (1 - c * c);
    if (k < 0) return null;
    return sub(mul(d, eta), mul(n, eta * c + Math.sqrt(k)));
}
const reflect = (d, n) => sub(d, mul(n, 2 * dot(n, d)));
const fresnel = (c) => 0.04 + 0.96 * Math.pow(1 - clamp(c, 0, 1), 5);

function polygonArea3(poly, n) {
    let s = [0, 0, 0];
    for (let i = 1; i < poly.length - 1; i += 1) s = add(s, cross(sub(poly[i], poly[0]), sub(poly[i + 1], poly[0])));
    return Math.abs(dot(s, n)) / 2;
}

function clipHalf(poly, dist) {
    const out = [];
    for (let i = 0; i < poly.length; i += 1) {
        const p = poly[i];
        const q = poly[(i + 1) % poly.length];
        const a = dist(p);
        const b = dist(q);
        if (a >= 0) out.push(p);
        if ((a >= 0) !== (b >= 0)) out.push(add(p, mul(sub(q, p), a / (a - b))));
    }
    return out;
}

// Red to violet: relative index shift and the colour each band adds to the light
const BANDS = [
    { shift: -1, rgb: [0.62, 0.0, 0.03] },
    { shift: -0.45, rgb: [0.3, 0.3, 0.0] },
    { shift: 0.05, rgb: [0.02, 0.42, 0.08] },
    { shift: 0.5, rgb: [0.0, 0.24, 0.42] },
    { shift: 1, rgb: [0.06, 0.04, 0.47] },
];

/**
 * Light falling on the page (z = 0) through the crystal. `facets` are in page space.
 * Appends triangles as [x, y, r, g, b, a] to `out` and returns the number of floats.
 */
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

function traceCaustics(facets, light, ior, dispersion, bands, out) {
    let w = 0;
    const room = out.length - 6 * 3 * 12;
    const emit = (poly, density, dir, facet, tint) => {
        const area = polygonArea3(poly, facet.n);
        if (area < 4) return;
        const cosOut = dot(dir, facet.n);
        const through = density * cosOut * area * (1 - fresnel(cosOut));
        for (const band of bands) {
            const d2 = refract(dir, mul(facet.n, -1), ior + band.shift * dispersion);
            if (!d2 || d2[2] > -0.2) continue;
            // Light that leaves almost along a facet would land far away, as thin coloured slivers
            const steady = smooth(0.2, 0.5, -d2[2]) * smooth(0.1, 0.42, -dot(d2, mul(facet.n, -1)));
            const flat = poly.map((p) => {
                const t = -p[2] / d2[2];
                return [p[0] + d2[0] * t, p[1] + d2[1] * t];
            });
            let a2 = 0;
            for (let i = 0; i < flat.length; i += 1) {
                const p = flat[i];
                const q = flat[(i + 1) % flat.length];
                a2 += p[0] * q[1] - q[0] * p[1];
            }
            a2 = Math.abs(a2) / 2;
            const e = Math.min(through / Math.max(a2 * -light[2], 1), 3.2) * steady;
            if (e < 0.012 || w > room) continue;
            const r = e * band.rgb[0] * tint[0];
            const g = e * band.rgb[1] * tint[1];
            const b = e * band.rgb[2] * tint[2];
            for (let i = 1; i < flat.length - 1; i += 1) {
                for (const p of [flat[0], flat[i], flat[i + 1]]) {
                    out[w] = p[0]; out[w + 1] = p[1];
                    out[w + 2] = r; out[w + 3] = g; out[w + 4] = b; out[w + 5] = 0;
                    w += 6;
                }
            }
        }
    };

    const spread = (poly, density, dir, from, tint, depth) => {
        for (const g of facets) {
            if (g === from) continue;
            const c = dot(dir, g.n);
            if (c <= 0.03) continue;
            const reach = (p) => dot(sub(g.v[0], p), g.n) / c;
            let hit = clipHalf(poly, reach);
            if (hit.length < 3) continue;
            hit = hit.map((p) => add(p, mul(dir, reach(p))));
            for (let e = 0; e < 3 && hit.length > 2; e += 1) {
                const a = g.v[e];
                const inward = cross(g.n, sub(g.v[(e + 1) % 3], a));
                hit = clipHalf(hit, (p) => dot(inward, sub(p, a)));
            }
            if (hit.length < 3) continue;
            const t2 = [tint[0] * g.soft[0], tint[1] * g.soft[1], tint[2] * g.soft[2]];
            const total = refract(dir, mul(g.n, -1), ior) === null;
            if (!total) emit(hit, density, dir, g, t2);
            // Total internal reflection keeps all the light inside: follow it once more
            else if (depth > 0) spread(hit, density, reflect(dir, g.n), g, t2, depth - 1);
        }
    };

    for (const f of facets) {
        const c = -dot(light, f.n);
        // Shadow: the whole silhouette, projected along the light
        for (const p of f.v) {
            const t = -p[2] / light[2];
            out[w] = p[0] + light[0] * t; out[w + 1] = p[1] + light[1] * t;
            out[w + 2] = 0; out[w + 3] = 0; out[w + 4] = 0; out[w + 5] = 0.5;
            w += 6;
        }
        if (c <= 0.03) continue;
        const inside = refract(light, f.n, 1 / ior);
        const density = (c / -dot(inside, f.n)) * (1 - fresnel(c));
        spread(f.v, density, inside, f, f.soft, 1);
    }
    return w;
}

/* ---------- Shaders ---------- */
const QUAD_VS = `#version 300 es
in vec2 p; out vec2 uv; void main(){ uv = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }`;

const BEAM_VS = `#version 300 es
in vec2 p; in vec4 c; uniform vec2 uSize; out vec4 v;
void main(){ v = c; gl_Position = vec4(p.x / uSize.x * 2. - 1., 1. - p.y / uSize.y * 2., 0., 1.); }`;
const BEAM_FS = `#version 300 es
precision mediump float; in vec4 v; uniform float uGain; out vec4 o; void main(){ o = v * uGain; }`;

const BLUR_FS = `#version 300 es
precision mediump float; in vec2 uv; uniform sampler2D uTex; uniform vec2 uStep; out vec4 o;
void main(){
    o = texture(uTex, uv) * .227;
    o += (texture(uTex, uv + uStep * 1.385) + texture(uTex, uv - uStep * 1.385)) * .316;
    o += (texture(uTex, uv + uStep * 3.231) + texture(uTex, uv - uStep * 3.231)) * .0703;
}`;

// What the light does to the page itself: shadow (alpha) and caustics (added on top)
const LIGHT_FS = `#version 300 es
precision highp float; in vec2 uv;
uniform sampler2D uLight, uPage; uniform float uInvGain, uShadow, uCaustic, uFade, uPeak, uDark, uSpectrum; uniform vec3 uShadowTint, uGlow, uTint;
uniform vec2 uRes, uLamp, uEdge; out vec4 o;
void main(){
    vec4 l = texture(uLight, uv) * uInvGain;
    vec3 pg = texture(uPage, uv).rgb;
    float s = smoothstep(0., 1., min(l.a, 1.)) * uShadow;
    // The spectrum shows at the rims only, and the light never gets as bright as the letters
    vec3 hue = mix(vec3(dot(l.rgb, vec3(.3, .5, .2))), l.rgb, uSpectrum);
    vec3 c = (1. - exp(-pow(max(hue, 0.), vec3(.86)) * uCaustic)) * uPeak * uTint;
    // Dark ink on light paper reflects little: the letters keep their shape under the light
    c *= mix(1., mix(.22, 1., uDark), pg.r);
    // The sheet has been folded and opened again: each facet leans its own way under the lamp
    vec2 px = uv * uRes; vec2 P = vec2(px.x, uRes.y - px.y);
    vec2 L = uLamp - P; float d = length(L); float pool = exp(-d * d / (uRes.x * uRes.x * .11));
    float lean = dot((pg.gb - .502) * 2., L / (d + 90.)) * (.3 + .7 * pool) * (1. - .85 * pg.r);
    vec3 warm = uGlow * (max(lean, 0.) + pool * .22 * (1. - pg.r));
    s += max(-lean, 0.) * mix(.16, .34, uDark) * (1. - s);
    // Keep the pattern off the hard edges of the canvas
    vec2 q = min(px, uRes - px);
    float edge = smoothstep(0., uRes.y * uEdge.y, q.y) * smoothstep(0., uRes.x * uEdge.x, q.x) * uFade;
    // A full-width stage only melts into the page below it; a small one on every side
    float low = uEdge.x > .1 ? edge : smoothstep(0., uRes.y * .22, px.y) * uFade;
    float n = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5;
    float A = s * min(edge + low * .5, 1.);
    o = vec4(max(c * edge + warm * low + uShadowTint * A + n / 200. * uFade, 0.), A);
}`;

const FOX_VS = `#version 300 es
in vec3 aPos; in float aTri; in vec3 aBary, aB0, aB1, aB2;
uniform mat3 uM; uniform vec3 uC, uCam; uniform float uS; uniform vec2 uSize;
out vec3 vO; out vec3 vBary; flat out int vI; flat out vec3 vB0, vB1, vB2;
void main(){
    vec3 P = uC + uS * (uM * aPos);
    // Window projection: points on the page (z = 0) land exactly on their own pixel
    float w = (uCam.z - P.z) / uCam.z;
    vec2 s = uCam.xy + (P.xy - uCam.xy) / w;
    vec2 ndc = vec2(s.x / uSize.x * 2. - 1., 1. - s.y / uSize.y * 2.);
    gl_Position = vec4(ndc * w, -P.z / uCam.z * w, w);
    vO = aPos; vBary = aBary; vI = int(aTri + .5); vB0 = aB0; vB1 = aB1; vB2 = aB2;
}`;

const foxFS = (count, bounces) => `#version 300 es
precision highp float; precision highp int;
#define N ${count}
uniform vec3 uV[N * 3]; uniform vec3 uN[N]; uniform vec3 uT[N];
uniform mat3 uM; uniform vec3 uC, uCam, uLightDir, uPaper, uInk; uniform float uS, uIor, uDisp, uDark, uInvGain, uAlpha, uGlint, uBody, uSpectrum;
uniform vec2 uSize; uniform sampler2D uPage, uLight;
in vec3 vO; in vec3 vBary; flat in int vI; flat in vec3 vB0, vB1, vB2; out vec4 o;

// A rectangular lamp seen from the fox: soft edges, straight sides, like a studio softbox
float panel(vec3 d, vec3 c, vec2 h, float s){
    float k = dot(d, c); if (k <= 0.) return 0.;
    vec3 u = normalize(cross(vec3(.13, 1., .07), c)); vec3 v = cross(c, u);
    vec2 a = smoothstep(h + s, h - s, abs(vec2(dot(d, u), dot(d, v)) / k)); return a.x * a.y;
}
vec3 studio(vec3 d){
    vec3 key = vec3(1., .97, 1.) * panel(d, -uLightDir, vec2(.42, .3), .05);
    float right = panel(d, normalize(vec3(.94, .12, .32)), vec2(.2, .9), .08);
    float left = panel(d, normalize(vec3(-.92, .3, .25)), vec2(.26, .8), .1);
    float low = panel(d, normalize(vec3(.1, .95, .3)), vec2(.9, .22), .12);
    float up = smoothstep(-.7, .95, -d.y);
    vec3 dark = mix(vec3(.012, .004, .035), vec3(.10, .045, .24), up)
        + key * 5.5 + vec3(1., .42, .98) * right * 1.5 + vec3(.2, .22, 1.) * left * 1.7 + vec3(.55, .3, 1.) * low * .7;
    // Bright field on light paper: a white room, with dark cards that draw the edges
    vec3 light = mix(vec3(.62, .54, .82), vec3(1.), up) * (1. - .72 * right) * (1. - .66 * left) + key * 3. - vec3(.3, .42, .1) * low;
    return mix(max(light, 0.), dark, uDark);
}
vec3 page(vec2 q){
    vec2 uv = vec2(q.x / uSize.x, 1. - q.y / uSize.y);
    vec3 pg = texture(uPage, uv).rgb; vec4 li = texture(uLight, uv) * uInvGain;
    float lean = dot((pg.gb - .502) * 2., normalize(-uLightDir.xy + 1e-4));
    vec3 alb = mix(uPaper * (1. + lean * .5) + max(lean, 0.) * .02 * uDark, uInk, pg.r);
    float s = min(li.a, 1.);
    vec3 hue = mix(vec3(dot(li.rgb, vec3(.3, .5, .2))), li.rgb, uSpectrum);
    return alb * (1. - s * mix(.34, .3, uDark)) + hue * mix(.55, .8, uDark);
}
vec3 world(vec3 p, vec3 d){
    vec3 D = uM * d; vec3 e = studio(D);
    if (D.z < -.04) {
        vec3 P = uC + uS * (uM * p); vec2 q = P.xy - D.xy * (P.z / D.z);
        vec2 m = smoothstep(vec2(-220.), vec2(20.), q) * smoothstep(vec2(-220.), vec2(20.), uSize - q);
        e = mix(e, page(clamp(q, vec2(1.), uSize - 1.)), m.x * m.y * smoothstep(.04, .3, -D.z));
    }
    return e;
}
float schlick(float c){ float x = 1. - clamp(c, 0., 1.); float x2 = x * x; return .05 + .95 * x2 * x2 * x; }

bool trace(vec3 p, vec3 d, int self, out int id, out float t, out float rim){
    t = 1e9; id = -1; rim = 1.;
    for (int i = 0; i < N; i++) {
        if (i == self) continue;
        vec3 n = uN[i]; float dn = dot(n, d); if (dn <= 1e-4) continue;
        vec3 a = uV[i * 3]; float tt = dot(a - p, n) / dn; if (tt < 1e-4 || tt > t) continue;
        vec3 q = p + d * tt, b = uV[i * 3 + 1], c = uV[i * 3 + 2];
        vec3 e0 = b - a, e1 = c - b, e2 = a - c;
        float s0 = dot(cross(e0, q - a), n), s1 = dot(cross(e1, q - b), n), s2 = dot(cross(e2, q - c), n);
        if (min(s0, min(s1, s2)) < -1e-5) continue;
        t = tt; id = i; rim = min(s0 / length(e0), min(s1 / length(e1), s2 / length(e2)));
    }
    return id >= 0;
}

void main(){
    vec3 cam = transpose(uM) * (uCam - uC) / uS;
    vec3 rd = normalize(vO - cam); vec3 n = uN[vI];
    float cosi = -dot(rd, n); if (cosi <= 0.) discard;
    float F = schlick(cosi);
    vec3 col = F * studio(uM * reflect(rd, n));

    vec3 thr = (1. - F) * mix(vec3(1.), uT[vI], .42);
    vec3 d = refract(rd, n, 1. / uIor), p = vO; int self = vI;
    float px = 1.1 / uS;
    for (int b = 0; b < ${bounces}; b++) {
        int id; float t, rim;
        if (!trace(p, d, self, id, t, rim)) break;
        p += d * t; self = id;
        thr *= exp(-t * vec3(.34, .62, .1));
        vec3 m = uN[id]; float c = dot(d, m);
        float glint = (1. - smoothstep(px * .3, px * 1.5, rim)) * uGlint / float(1 + b * b);
        float k = 1. - uIor * uIor * (1. - c * c);
        if (k > 0.) {
            float f2 = schlick(sqrt(k));
            vec3 tr = thr * (1. - f2) * mix(vec3(1.), uT[id], .3);
            float ds = uDisp * smoothstep(0., .3, k); // no rainbow noise where the exit is almost grazing
            vec3 r = refract(d, -m, uIor - ds), g = refract(d, -m, uIor), v = refract(d, -m, uIor + ds);
            if (dot(r, r) == 0.) r = g; if (dot(v, v) == 0.) v = g;
            col += tr * vec3(world(p, r).r, world(p, g).g, world(p, v).b);
            thr *= f2;
        }
        col += thr * glint * .35 + (1. - F) * glint * mix(vec3(.16, .1, .24), vec3(.2, .13, .34), uDark);
        d = reflect(d, m);
        if (max(thr.r, max(thr.g, thr.b)) < .02) break;
    }
    col += thr * studio(uM * d) * .5;

    // Glow of the lamp inside the body, facet by facet: this is what keeps the logo readable
    float lit = max(dot(uM * n, -uLightDir), 0.);
    col += uT[vI] * uBody * mix(.05, .10 + .3 * lit * lit, uDark) * (.8 + .55 * vO.y);

    // Polished bevels between facets
    vec3 w = fwidth(vBary); vec3 e = 1. - smoothstep(w * .35, w * 1.5, vBary);
    vec3 bn = e.z > e.x && e.z > e.y ? vB0 : (e.x > e.y ? vB1 : vB2);
    float edge = max(e.x, max(e.y, e.z));
    vec3 spark = studio(uM * reflect(rd, bn));
    col = mix(col, max(col, mix(vec3(.62, .5, .9), vec3(.42, .3, .72), uDark)) + min(spark, 3.) * .5, edge * .85);

    col = mix(col, 1. - exp(-(col - .8) * 1.6) * .2, step(.8, col));
    o = vec4(pow(clamp(col, 0., 1.), vec3(1. / 2.2)), 1.) * uAlpha;
}`;

/* ---------- Renderer ---------- */
/** Compiles all programs at once. The driver works in the background and is asked for the
    result only when it is ready: asking earlier would freeze the page for that long. */
async function compile(gl, sources) {
    const make = (type, src) => {
        const s = gl.createShader(type);
        gl.shaderSource(s, src);
        gl.compileShader(s);
        return s;
    };
    const jobs = sources.map(([vs, fs]) => {
        const program = gl.createProgram();
        const shaders = [make(gl.VERTEX_SHADER, vs), make(gl.FRAGMENT_SHADER, fs)];
        shaders.forEach((s) => gl.attachShader(program, s));
        gl.linkProgram(program);
        return { program, shaders };
    });
    const parallel = gl.getExtension('KHR_parallel_shader_compile');
    // Every question waits for the card's thread, so there are few of them, and the slowest program is asked first
    const busy = () => [...jobs].reverse().some(({ program }) => !gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR));
    if (parallel) do await new Promise((r) => { setTimeout(r, 90); }); while (!gl.isContextLost() && busy());

    return jobs.map(({ program, shaders }) => {
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
            throw new Error(shaders.map((s) => gl.getShaderInfoLog(s)).join('\n') || gl.getProgramInfoLog(program));
        }
        const uniforms = {};
        const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
        for (let i = 0; i < count; i += 1) {
            const { name } = gl.getActiveUniform(program, i);
            uniforms[name.replace('[0]', '')] = gl.getUniformLocation(program, name);
        }
        return { program, u: uniforms, a: (n) => gl.getAttribLocation(program, n) };
    });
}

const MAX_FLOATS = 6 * 3 * 4200;

/* ---------- The graphics card ---------- */
const CONTEXT = { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true };

/** Without a real card the processor would have to trace every ray: the drawn fox is better there. */
function software(gl) {
    const name = gl.getParameter(gl.RENDERER);
    const more = /^webkit/i.test(name) && gl.getExtension('WEBGL_debug_renderer_info');
    return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(more ? gl.getParameter(more.UNMASKED_RENDERER_WEBGL) : name);
}

/** Waking the card can hold a thread for a good while: a worker goes first, so the page keeps moving. */
const wakeCard = () => new Promise((done) => {
    if (!window.Worker || !window.OffscreenCanvas) { done(true); return; }
    const job = `${software}
        const gl = new OffscreenCanvas(1, 1).getContext('webgl2', ${JSON.stringify(CONTEXT)});
        postMessage(!(gl && software(gl)));`;
    const url = URL.createObjectURL(new Blob([job], { type: 'text/javascript' }));
    const worker = new Worker(url);
    const end = (usable) => { worker.terminate(); URL.revokeObjectURL(url); done(usable); };
    worker.onmessage = (e) => end(e.data);
    worker.onerror = () => end(true);
    setTimeout(end, 4000, true);
});

class Renderer {
    static async create(canvas, facets) {
        const gl = canvas.getContext('webgl2', CONTEXT);
        if (!gl || software(gl)) throw new Error('No graphics card for WebGL2');
        const programs = await compile(gl, [[BEAM_VS, BEAM_FS], [QUAD_VS, BLUR_FS], [QUAD_VS, LIGHT_FS], [FOX_VS, foxFS(facets.length, coarse ? 3 : 4)]]);
        return new Renderer(gl, canvas, facets, programs);
    }

    constructor(gl, canvas, facets, programs) {
        this.gl = gl;
        this.canvas = canvas;
        this.facets = facets;
        // Half-float light buffer where it can be rendered to; otherwise 8 bits with headroom
        this.hdr = Boolean(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
        this.gain = this.hdr ? 1 : 0.22;
        this.light = { a: null, b: null, w: 0, h: 0 };
        this.beams = new Float32Array(MAX_FLOATS);

        [this.pBeam, this.pBlur, this.pLight, this.pFox] = programs;

        this.quad = gl.createVertexArray();
        gl.bindVertexArray(this.quad);
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
        [this.pBlur, this.pLight].forEach((p) => {
            gl.enableVertexAttribArray(p.a('p'));
            gl.vertexAttribPointer(p.a('p'), 2, gl.FLOAT, false, 0, 0);
        });

        this.beamVao = gl.createVertexArray();
        this.beamBuffer = gl.createBuffer();
        gl.bindVertexArray(this.beamVao);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.beamBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, this.beams.byteLength, gl.DYNAMIC_DRAW);
        gl.enableVertexAttribArray(this.pBeam.a('p'));
        gl.vertexAttribPointer(this.pBeam.a('p'), 2, gl.FLOAT, false, 24, 0);
        gl.enableVertexAttribArray(this.pBeam.a('c'));
        gl.vertexAttribPointer(this.pBeam.a('c'), 4, gl.FLOAT, false, 24, 8);

        this.foxVao = gl.createVertexArray();
        this.foxBuffer = gl.createBuffer();
        gl.bindVertexArray(this.foxVao);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.foxBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, this.mesh(), gl.DYNAMIC_DRAW);
        [['aPos', 3, 0], ['aTri', 1, 12], ['aBary', 3, 16], ['aB0', 3, 28], ['aB1', 3, 40], ['aB2', 3, 52]].forEach(([name, size, offset]) => {
            const loc = this.pFox.a(name);
            if (loc < 0) return;
            gl.enableVertexAttribArray(loc);
            gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 64, offset);
        });
        gl.bindVertexArray(null);

        gl.useProgram(this.pFox.program);
        gl.uniform3fv(this.pFox.u.uT, new Float32Array(facets.flatMap((f) => f.tint)));
        this.solid();

        this.pageTex = this.texture(gl.LINEAR);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 128, 128, 255]));
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    }

    /** Three corners a facet, sixteen numbers a corner: position, facet, which corner, the three bevels. */
    mesh() {
        const out = this.corners ||= new Float32Array(this.facets.length * 48);
        this.facets.forEach((f, i) => f.v.forEach((p, k) => {
            const at = (i * 3 + k) * 16;
            out.set(p, at);
            out[at + 3] = i;
            out[at + 4 + k] = 1;
            f.bevel.forEach((n, e) => out.set(n, at + 7 + e * 3));
        }));
        return out;
    }

    /** Tells the ray tracer where the facets are. */
    solid() {
        const { gl, facets, pFox } = this;
        const v = this.places ||= new Float32Array(facets.length * 9);
        const n = this.normals ||= new Float32Array(facets.length * 3);
        facets.forEach((f, i) => {
            f.v.forEach((p, k) => v.set(p, i * 9 + k * 3));
            n.set(f.n, i * 3);
        });
        gl.useProgram(pFox.program);
        gl.uniform3fv(pFox.u.uV, v);
        gl.uniform3fv(pFox.u.uN, n);
    }

    /** `at(key)` gives the position of every corner of the fox. */
    shape(at) {
        const { gl } = this;
        reshape(this.facets, at);
        this.solid();
        gl.bindBuffer(gl.ARRAY_BUFFER, this.foxBuffer);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.mesh());
    }

    texture(filter) {
        const { gl } = this;
        const t = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, t);
        [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER].forEach((k) => gl.texParameteri(gl.TEXTURE_2D, k, filter));
        [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach((k) => gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE));
        return t;
    }

    resize(w, h, dpr) {
        const { gl, canvas } = this;
        this.w = w;
        this.h = h;
        canvas.width = Math.max(1, Math.round(w * dpr));
        canvas.height = Math.max(1, Math.round(h * dpr));
        const k = Math.min(0.75, 1100 / Math.max(w, h));
        const lw = Math.max(2, Math.round(w * k));
        const lh = Math.max(2, Math.round(h * k));
        ['a', 'b'].forEach((key) => {
            const old = this.light[key];
            if (old) { gl.deleteTexture(old.tex); gl.deleteFramebuffer(old.fbo); }
            const tex = this.texture(gl.LINEAR);
            if (this.hdr) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, lw, lh, 0, gl.RGBA, gl.HALF_FLOAT, null);
            else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, lw, lh, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
            const fbo = gl.createFramebuffer();
            gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
            gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
            this.light[key] = { tex, fbo };
        });
        this.light.w = lw;
        this.light.h = lh;
        this.light.k = k;
    }

    setPage(source) {
        const { gl } = this;
        gl.bindTexture(gl.TEXTURE_2D, this.pageTex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    }

    /** pose: { m (3×3, column major), c [x,y,z] px, s px, light [x,y,z], alpha, fade } */
    draw(pose, theme) {
        const { gl, light } = this;
        const { m, c, s } = pose;
        const place = (v) => [
            c[0] + s * (m[0] * v[0] + m[3] * v[1] + m[6] * v[2]),
            c[1] + s * (m[1] * v[0] + m[4] * v[1] + m[7] * v[2]),
            c[2] + s * (m[2] * v[0] + m[5] * v[1] + m[8] * v[2]),
        ];
        const turn = (v) => [m[0] * v[0] + m[3] * v[1] + m[6] * v[2], m[1] * v[0] + m[4] * v[1] + m[7] * v[2], m[2] * v[0] + m[5] * v[1] + m[8] * v[2]];
        const world = this.facets.map((f) => {
            const v = f.v.map(place);
            const n = turn(f.n);
            // The page is a mirror image (y points down): keep the winding consistent with the normal
            return { v: [v[0], v[2], v[1]], n, soft: f.tint.map((t) => mix(1, t, 0.3)) };
        });
        const floats = traceCaustics(world, pose.light, theme.ior, theme.dispersion * (pose.bands.length < BANDS.length ? 1 : 1.7), pose.bands, this.beams);

        // 1. Light on the page
        gl.disable(gl.DEPTH_TEST);
        gl.bindFramebuffer(gl.FRAMEBUFFER, light.a.fbo);
        gl.viewport(0, 0, light.w, light.h);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE);
        gl.useProgram(this.pBeam.program);
        gl.uniform2f(this.pBeam.u.uSize, this.w, this.h);
        gl.uniform1f(this.pBeam.u.uGain, this.gain);
        gl.bindVertexArray(this.beamVao);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.beamBuffer);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.beams, 0, floats);
        gl.drawArrays(gl.TRIANGLES, 0, floats / 6);

        // 2. Penumbra
        gl.disable(gl.BLEND);
        gl.useProgram(this.pBlur.program);
        gl.uniform1i(this.pBlur.u.uTex, 0);
        gl.bindVertexArray(this.quad);
        gl.activeTexture(gl.TEXTURE0);
        const r = (theme.softness || 1) * light.k * 1.5;
        // A fine pass first: the wide one alone would leave a comb of copies
        [r * 0.4, r].flatMap((d) => [[light.b, light.a, d / light.w, 0], [light.a, light.b, 0, d / light.h]]).forEach(([to, from, x, y]) => {
            gl.bindFramebuffer(gl.FRAMEBUFFER, to.fbo);
            gl.bindTexture(gl.TEXTURE_2D, from.tex);
            gl.uniform2f(this.pBlur.u.uStep, x, y);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
        });

        // 3. Shadow and caustics over the page
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.viewport(0, 0, this.canvas.width, this.canvas.height);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.useProgram(this.pLight.program);
        gl.bindTexture(gl.TEXTURE_2D, light.a.tex);
        gl.uniform1i(this.pLight.u.uLight, 0);
        gl.uniform1f(this.pLight.u.uInvGain, 1 / this.gain);
        gl.uniform1f(this.pLight.u.uShadow, theme.shadow * pose.dim);
        gl.uniform1f(this.pLight.u.uCaustic, theme.caustic * (1 + pose.flash));
        gl.uniform1f(this.pLight.u.uFade, pose.fade);
        gl.uniform1f(this.pLight.u.uPeak, theme.peak * pose.dim * (1 + pose.flash * 0.6));
        gl.uniform1f(this.pLight.u.uSpectrum, theme.spectrum);
        gl.uniform3fv(this.pLight.u.uTint, theme.tint);
        gl.uniform3fv(this.pLight.u.uShadowTint, theme.shadowTint);
        gl.uniform2f(this.pLight.u.uRes, this.w, this.h);
        gl.uniform2f(this.pLight.u.uLamp, pose.lamp[0], pose.lamp[1]);
        gl.uniform2fv(this.pLight.u.uEdge, pose.edge);
        gl.uniform3fv(this.pLight.u.uGlow, theme.glow);
        gl.uniform1f(this.pLight.u.uDark, theme.dark);
        gl.uniform1i(this.pLight.u.uPage, 1);
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, this.pageTex);
        gl.activeTexture(gl.TEXTURE0);
        gl.drawArrays(gl.TRIANGLES, 0, 3);

        // 4. The fox
        const { u, program } = this.pFox;
        gl.enable(gl.DEPTH_TEST);
        gl.useProgram(program);
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, this.pageTex);
        gl.activeTexture(gl.TEXTURE0);
        gl.uniform1i(u.uPage, 1);
        gl.uniform1i(u.uLight, 0);
        gl.uniformMatrix3fv(u.uM, false, m);
        gl.uniform3fv(u.uC, c);
        gl.uniform1f(u.uS, s);
        gl.uniform3f(u.uCam, this.w / 2, this.h / 2, theme.camera);
        gl.uniform3fv(u.uLightDir, pose.light);
        gl.uniform2f(u.uSize, this.w, this.h);
        gl.uniform3fv(u.uPaper, theme.paper);
        gl.uniform3fv(u.uInk, theme.ink);
        gl.uniform1f(u.uIor, theme.ior);
        gl.uniform1f(u.uDisp, theme.dispersion);
        gl.uniform1f(u.uDark, theme.dark);
        gl.uniform1f(u.uSpectrum, theme.spectrum);
        gl.uniform1f(u.uInvGain, 1 / this.gain);
        gl.uniform1f(u.uAlpha, pose.alpha);
        gl.uniform1f(u.uGlint, theme.glint);
        gl.uniform1f(u.uBody, theme.body);
        gl.bindVertexArray(this.foxVao);
        gl.drawArrays(gl.TRIANGLES, 0, this.facets.length * 3);
    }
}

/* ---------- Theme ---------- */
const probe = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
function linearColour(css) {
    probe.canvas.width = 1;
    probe.canvas.height = 1;
    probe.fillStyle = css;
    probe.fillRect(0, 0, 1, 1);
    return [...probe.getImageData(0, 0, 1, 1).data.slice(0, 3)].map((v) => Math.pow(v / 255, 2.2));
}

function readTheme(stage) {
    const css = getComputedStyle(stage);
    const dark = document.documentElement.dataset.theme !== 'light';
    return {
        dark: dark ? 1 : 0,
        paper: linearColour(css.getPropertyValue('--fox-paper') || css.backgroundColor),
        ink: linearColour(css.getPropertyValue('--fox-ink') || css.color),
        shadowTint: dark ? [0, 0, 0] : [0.33, 0.22, 0.6],
        shadow: dark ? 0.5 : 0.27,
        caustic: dark ? 1.2 : 0.95,
        peak: dark ? 0.66 : 0.2,
        tint: dark ? [0.82, 0.66, 1] : [1, 1, 1],
        spectrum: 0.5,
        glow: dark ? [0.16, 0.085, 0.3] : [0.05, 0.05, 0.04],
        ior: 1.16,
        dispersion: 0.03,
        glint: 0.35,
        body: 1,
        softness: 1.7,
        camera: 2400,
    };
}

/* ---------- Motion ---------- */
/** Critically damped spring: position eases to its target and carries its own momentum. */
class Spring {
    constructor(value, stiffness) {
        this.x = value;
        this.v = 0;
        this.k = stiffness;
    }

    to(target, dt) {
        const c = 2 * Math.sqrt(this.k);
        this.v += ((target - this.x) * this.k - this.v * c) * dt;
        this.x += this.v * dt;
        return this.x;
    }
}

function rotation(yaw, pitch, roll) {
    const [cy, sy, cp, sp, cr, sr] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch), Math.cos(roll), Math.sin(roll)];
    // Rx(pitch) · Ry(yaw) · Rz(roll), then y flipped: on the page y points down. Column major.
    return new Float32Array([
        cy * cr, -(cp * sr + sp * sy * cr), sp * sr - cp * sy * cr,
        -cy * sr, -(cp * cr - sp * sy * sr), sp * cr + cp * sy * sr,
        sy, sp * cy, cp * cy,
    ]);
}

const easeOut = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 4);

/* ---------- What lies under the glass ---------- */
// The page is a sheet that has been folded and opened again. Facets: corner points in
// stage units, then which way the facet leans (x, y).
const SHEET = (() => {
    const [a, b, c, d] = [[0, 0], [0.31, 0], [0.69, 0], [1, 0]];
    const [e, f, g, h, i] = [[0, 0.46], [0.17, 0.27], [0.47, 0.5], [0.83, 0.31], [1, 0.16]];
    const [j, k, l, m, n, o] = [[0, 1], [0.27, 1], [0.6, 0.83], [0.76, 1], [1, 1], [1, 0.64]];
    return [
        [[a, b, f, e], [-0.55, -0.35]], [[b, g, f], [0.3, 0.6]], [[b, c, h, g], [-0.2, -0.7]], [[c, d, i, h], [0.6, -0.1]],
        [[e, f, k, j], [-0.5, 0.5]], [[f, g, l, k], [0.45, -0.25]], [[g, h, l], [-0.3, 0.55]], [[h, i, o, l], [0.5, 0.35]],
        [[l, o, n, m], [0.2, -0.6]], [[k, l, m], [-0.35, 0.4]],
    ];
})();

const CREASES = {
    hero: (w, h) => SHEET.map(([pts, n]) => ({ pts: pts.map(([x, y]) => [x * w, y * h]), n })),
    // Under the second fox, its own crease pattern: the thirteen facets of the logo
    about: (w, h) => {
        const s = Math.min(w * 0.6, h * 0.6);
        return FACETS.slice(0, 13).map(([p, q, r]) => {
            const v = [p, q, r].map((k) => POINTS[k]);
            const n = norm(cross(sub(v[1], v[0]), sub(v[2], v[0])));
            const side = n[2] < 0 ? -1 : 1;
            return { pts: v.map(([x, y]) => [w * 0.5 + x * s, h * 0.5 - y * s]), n: [n[0] * side * 1.3, -n[1] * side * 1.3] };
        });
    },
};

/** Where an element lies in the stage, even while it is still unfolding into its place. */
function placeIn(stage, el) {
    let [x, y] = [-stage.offsetLeft, -stage.offsetTop];
    for (let e = el; e && e !== stage.offsetParent; e = e.offsetParent) { x += e.offsetLeft; y += e.offsetTop; }
    return { x, y, height: el.offsetHeight };
}

/** Paints the stage's own content into the texture the glass refracts: red is ink, green and blue the lean of the paper. */
function paintPage(stage, canvas, scale) {
    const box = stage.getBoundingClientRect();
    canvas.width = Math.max(2, Math.round(box.width * scale));
    canvas.height = Math.max(2, Math.round(box.height * scale));
    const ctx = canvas.getContext('2d');
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.fillStyle = 'rgb(0,128,128)';
    ctx.fillRect(0, 0, box.width, box.height);
    CREASES[stage.dataset.fox](box.width, box.height).forEach(({ pts, n }) => {
        ctx.fillStyle = `rgb(0,${Math.round(128 + clamp(n[0], -1, 1) * 127)},${Math.round(128 + clamp(n[1], -1, 1) * 127)})`;
        ctx.strokeStyle = ctx.fillStyle; // closes the hairline between neighbours
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        pts.forEach(([x, y]) => ctx.lineTo(x, y));
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
    });

    const scope = stage.closest('[data-fox-scope]') || stage;
    scope.querySelectorAll('[data-fox-ink]').forEach((el) => {
        const css = getComputedStyle(el);
        const r = placeIn(stage, el);
        const text = css.textTransform === 'uppercase' ? el.textContent.trim().toUpperCase() : el.textContent.trim();
        ctx.font = `${css.fontWeight} ${css.fontSize} ${css.fontFamily}`;
        ctx.textBaseline = 'alphabetic';
        const m = ctx.measureText(text);
        ctx.fillStyle = 'rgb(255,128,128)';
        const { x } = r;
        const y = r.y + (r.height + m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2;
        const gap = parseFloat(css.letterSpacing) || 0;
        if ('letterSpacing' in ctx) {
            ctx.letterSpacing = `${gap}px`;
            ctx.fillText(text, x, y);
        } else {
            // Safari: letter by letter, or the name seen through the glass would not match the one on the page
            const width = (t) => ctx.measureText(t).width;
            [...text].forEach((ch, i) => ctx.fillText(ch, x + width(text.slice(0, i + 1)) - width(ch) + i * gap, y));
        }
    });
}

/* ---------- Where the fox floats in each stage ---------- */
const PLACES = {
    hero(w, h, name) {
        if (w < 760 || h > w * 1.15) {
            // Between the bar and the name: only the chin dips into the first line
            const top = 84;
            const s = Math.max(78, Math.min(w * 0.43, (name + 6 - top) / 1.56));
            return { x: w * (s < w * 0.36 ? 0.68 : 0.56), y: name + 6 - s * 0.62, s, z: s * 0.9, yaw: -0.24, pitch: 0.1, roll: 0.05, lamp: [w * 1.1, h * 0.02], dim: 0.75 };
        }
        return { x: w * (h < 480 ? 0.8 : 0.735), y: h * 0.475, s: Math.min(w * 0.215, h * 0.37), z: 180, yaw: -0.3, pitch: 0.1, roll: 0.06, lamp: [w * 1.02, h * 0.02] };
    },
    about(w, h) {
        return { x: w * 0.5, y: h * 0.45, s: Math.min(w * 0.46, h * 0.44), z: 190, yaw: 0.3, pitch: 0.08, roll: -0.04, lamp: [w * 0.05, h * 0.02], edge: [0.2, 0.2] };
    },
};

/** Milliseconds between two frames of an idle screen: 16.7 as a rule, 33 when a phone is saving battery. */
const screenPace = () => new Promise((done) => {
    let best = 34;
    let last = 0;
    let n = 0;
    const tick = (now) => {
        if (last) best = Math.min(best, now - last);
        last = now;
        n += 1;
        if (n < 9) requestAnimationFrame(tick);
        else done(Math.max(best, 16.7));
    };
    requestAnimationFrame(tick);
    setTimeout(done, 700, 16.7); // hidden tab: no frames at all
});

export class Fox {
    /** stages: elements with data-fox="hero" | "about". One canvas travels between them. */
    static async create(stages) {
        const canvas = document.createElement('canvas');
        canvas.className = 'fox-canvas';
        canvas.setAttribute('aria-hidden', 'true');
        if (!await wakeCard()) throw new Error('No graphics card for WebGL2');
        const [renderer, pace] = await Promise.all([Renderer.create(canvas, buildMesh()), screenPace()]);
        return new Fox(stages, canvas, renderer, pace);
    }

    constructor(stages, canvas, renderer, pace) {
        this.stages = stages;
        this.canvas = canvas;
        this.renderer = renderer;
        this.pace = pace;
        this.page = document.createElement('canvas');
        this.dpr = Math.min(window.devicePixelRatio || 1, coarse ? 1.75 : 2);
        this.quality = { bands: coarse ? [BANDS[0], BANDS[2], BANDS[4]] : BANDS, slow: 0, sum: 0, frames: 0 };
        if (coarse) this.quality.bands = this.quality.bands.map((b, i) => ({ shift: b.shift, rgb: [[1, 0.08, 0.05], [0.05, 0.84, 0.2], [0.05, 0.12, 0.9]][i] }));
        this.time = Math.random() * 40;
        this.born = 0;
        this.met = new Set();
        this.ears = [{ x: 0, v: 0 }, { x: 0, v: 0 }];
        this.nextFlick = 0;
        this.moulded = false;
        this.springs = { x: new Spring(0, 26), y: new Spring(0, 26), lx: new Spring(0, 14), ly: new Spring(0, 14), sx: new Spring(0, 30), sy: new Spring(0, 30) };
        this.pointer = { x: 0, y: 0, seen: -1e9 };
        this.spin = { yaw: 0, pitch: 0, vy: 0, vp: 0, held: false };
        this.turning = false;
        this.visible = new Map();
        this.stage = null;
        this.place = null;
        this.glide = { x: 0, y: 0, s: 0 };
        this.frame = this.frame.bind(this);
        this.listen();
    }

    listen() {
        const seen = new IntersectionObserver((entries) => {
            entries.forEach((e) => this.visible.set(e.target, e.isIntersecting ? e.intersectionRatio * e.boundingClientRect.height : 0));
            const best = [...this.visible.entries()].sort((a, b) => b[1] - a[1])[0];
            if (best && best[1] > 0) this.enter(best[0]);
            this.toggle();
        }, { threshold: [0, 0.05, 0.25, 0.5, 0.75, 1] });
        this.stages.forEach((s) => seen.observe(s));

        new ResizeObserver(() => this.layout()).observe(this.canvas);
        document.addEventListener('visibilitychange', () => this.toggle());
        reducedMotion.addEventListener('change', () => { this.toggle(); this.still(); });
        window.addEventListener('pointermove', (e) => {
            if (e.pointerType !== 'touch') this.pointer = { x: e.clientX, y: e.clientY, seen: performance.now() };
        }, { passive: true });

        // The fox can be turned by hand where its stage allows it
        this.stages.filter((s) => s.hasAttribute('data-fox-drag')).forEach((s) => {
            let last = null;
            s.addEventListener('pointerdown', (e) => {
                if (e.button || e.ctrlKey || !e.isPrimary) return;
                last = [e.clientX, e.clientY];
                this.spin.held = true;
                s.setPointerCapture(e.pointerId);
                s.classList.add('is-held');
            });
            s.addEventListener('pointermove', (e) => {
                if (!last || !e.isPrimary) return;
                if (e.pointerType === 'mouse' && !e.buttons) { drop(); return; } // the release went to a menu or to another window
                const k = 2.6 / Math.max(this.renderer.w || 1, 200);
                this.spin.vy = (e.clientX - last[0]) * k * 60;
                this.spin.vp = (e.clientY - last[1]) * k * 60;
                this.spin.yaw += (e.clientX - last[0]) * k;
                this.spin.pitch = clamp(this.spin.pitch + (e.clientY - last[1]) * k, -1.1, 1.1);
                last = [e.clientX, e.clientY];
                // Animations off: it moves only while the hand moves it
                if (this.running || this.turning) return;
                this.turning = true;
                requestAnimationFrame(() => { this.turning = false; this.still(); });
            });
            const drop = () => {
                last = null;
                this.spin.held = false;
                if (!this.running) Object.assign(this.spin, { vy: 0, vp: 0 });
                s.classList.remove('is-held');
            };
            s.addEventListener('pointerup', drop);
            s.addEventListener('pointercancel', drop);
        });

        // Phones take the graphics memory back from pages left in the background: the drawn fox stands in until it returns
        this.canvas.addEventListener('webglcontextlost', (e) => {
            e.preventDefault();
            this.lost = true;
            this.toggle();
            document.documentElement.classList.add('no-gl');
        });
        this.canvas.addEventListener('webglcontextrestored', async () => {
            try { this.renderer = await Renderer.create(this.canvas, buildMesh()); } catch { return; }
            this.lost = false;
            document.documentElement.classList.remove('no-gl');
            this.layout();
            this.toggle();
        });
    }

    enter(stage) {
        if (this.stage === stage) return;
        this.stage = stage;
        this.place = null;
        if (!this.met.has(stage)) this.born = 0; // it takes shape again the first time you meet it in a new place
        this.met.add(stage);
        stage.appendChild(this.canvas);
        this.layout();
    }

    layout() {
        if (!this.stage) return;
        const w = this.stage.clientWidth;
        const h = this.stage.clientHeight;
        if (!w || !h) return;
        this.renderer.resize(w, h, this.dpr);
        const ink = (this.stage.closest('[data-fox-scope]') || this.stage).querySelector('[data-fox-ink]');
        const inkTop = ink ? placeIn(this.stage, ink).y : h / 2;
        const from = this.place;
        const to = PLACES[this.stage.dataset.fox](w, h, inkTop);
        // Words of another length move its place: it glides there
        ['x', 'y', 's'].forEach((k) => { this.glide[k] = from ? this.glide[k] + from[k] - to[k] : 0; });
        this.place = to;
        this.refresh();
    }

    /** Re-reads colours and the content under the glass (theme, language, fonts, size). */
    refresh() {
        if (!this.stage || !this.renderer.w) return;
        this.theme = readTheme(this.stage);
        paintPage(this.stage, this.page, Math.min(2, 2048 / this.renderer.w, this.dpr));
        this.renderer.setPage(this.page);
        this.still();
    }

    /** One frame now: used without animation, and to keep a theme change in step with the page. */
    still() {
        if (this.stage && this.theme && !this.lost) this.render(this.running ? 0 : 1e-6);
    }

    toggle() {
        const run = !this.lost && !this.paused && !this.tired && !document.hidden && !reducedMotion.matches && [...this.visible.values()].some((v) => v > 0);
        if (run === this.running) return;
        this.running = run;
        if (run) {
            this.last = 0;
            requestAnimationFrame(this.frame);
        }
    }

    /** Hold the animation (motion switched off, or a game is open on top of the page). */
    pause(on) {
        this.paused = on;
        this.toggle();
        if (on) this.still();
    }

    frame(now) {
        if (!this.running) return;
        requestAnimationFrame(this.frame);
        const dt = this.last ? now - this.last : 16.7;
        if (dt < 11) return; // 120/144 Hz screens: every other frame is enough here
        this.last = now;
        this.adapt(dt);
        this.render(Math.min(dt, 50) / 1000);
    }

    /** Lower the resolution, then the number of colour bands, if the device cannot keep up. */
    adapt(dt) {
        const q = this.quality;
        q.frames += 1;
        q.slow += dt > this.pace * 1.45 ? 1 : 0;
        q.sum += dt;
        if (q.frames < 50 && q.sum < 1600) return;
        const struggling = q.slow > q.frames * 0.4;
        const hopeless = q.sum / q.frames > 70;
        q.frames = 0;
        q.slow = 0;
        q.sum = 0;
        if (!struggling) return;
        if (this.dpr > 1) {
            this.dpr = Math.max(1, this.dpr * 0.75);
            this.renderer.resize(this.renderer.w, this.renderer.h, this.dpr);
        } else if (q.bands.length > 1) {
            q.bands = [{ shift: 0, rgb: [1, 1, 1] }];
        } else if (hopeless) {
            this.tired = true; // a still fox is better than a page that stutters
            this.toggle();
            this.still();
        }
    }

    /** The corners of the fox now: growing at the opening, then with ears that listen. */
    mould(dt, near, speed) {
        const grown = this.born >= 1;
        const t = this.time;
        if (dt > 1e-5 && grown) {
            if (t > this.nextFlick) {
                const ear = this.ears[Math.random() < 0.5 ? 0 : 1];
                if (this.nextFlick) ear.v += 13;
                this.nextFlick = t + 2.5 + Math.random() * 5;
            }
            // Pricked up when the pointer comes near, laid back by the wind of a fast scroll
            const back = Math.min(0.8, Math.abs(speed) / 3200);
            this.ears.forEach((ear) => {
                ear.v += ((back - near * 0.2 - ear.x) * 130 - ear.v * 11) * dt;
                ear.x += ear.v * dt;
            });
        }
        const still = grown && this.ears.every((ear) => Math.abs(ear.x) < 0.002 && Math.abs(ear.v) < 0.02);
        if (still && !this.moulded) return;
        this.moulded = !still;
        const seed = (k) => [POINTS[k][0] * 0.05, -0.12 + POINTS[k][1] * 0.05, POINTS[k][2] * 0.05];
        const corner = (k) => {
            if (grown) return POINTS[k];
            const g = overshoot((this.born - ORDER[k]) / 0.44);
            const from = seed(k);
            return POINTS[k].map((v, i) => mix(from[i], v, this.born <= ORDER[k] ? 0 : g));
        };
        this.renderer.shape((k) => {
            let p = corner(k);
            if (grown && !still && /^(ear|nape)/.test(k)) {
                const side = k.at(-1);
                const lay = this.ears[side === 'L' ? 0 : 1].x * (side === 'L' ? -1 : 1) * (k.startsWith('ear') ? 0.85 : 0.2);
                p = flick(p, POINTS[`cheek${side}`], POINTS[`brow${side}`], lay);
            }
            return [p[0], p[1], p[2] + 0.02];
        });
    }

    render(dt) {
        const { place, glide: g, springs: s, renderer: r, spin } = this;
        const left = this.running ? Math.exp(-dt * 5) : 0;
        ['x', 'y', 's'].forEach((k) => { g[k] *= left; });
        const p = { ...place, x: place.x + g.x, y: place.y + g.y, s: place.s + g.s };
        const box = this.stage.getBoundingClientRect();
        this.time += dt;
        this.born = reducedMotion.matches || this.paused || this.tired ? 1 : Math.min(1, this.born + dt / 1.9);
        const intro = easeOut(this.born);
        const t = this.time;

        // The lamp: the pointer while it moves, a slow arc of its own otherwise
        const idle = performance.now() - this.pointer.seen > 6000;
        const lampX = idle ? p.lamp[0] + Math.sin(t * 0.21) * r.w * 0.16 : this.pointer.x - box.left;
        const lampY = idle ? p.lamp[1] + Math.sin(t * 0.17 + 1) * r.h * 0.12 : this.pointer.y - box.top;
        if (dt && !this.lit) { s.lx.x = p.lamp[0]; s.ly.x = p.lamp[1]; this.lit = true; }
        const lx = dt > 1e-5 ? s.lx.to(lampX, dt) : s.lx.x;
        const ly = dt > 1e-5 ? s.ly.to(lampY, dt) : s.ly.x;

        // It leans towards the lamp, drifts on slow, unrelated waves and trails behind the scroll
        const aimX = clamp((lx - p.x) / r.w, -0.9, 0.9);
        const aimY = clamp((ly - p.y) / r.h, -0.9, 0.9);
        const leanX = s.x.to(aimX, dt);
        const leanY = s.y.to(aimY, dt);
        const away = clamp(-box.top / Math.max(box.height, 1), -1, 1);

        if (!spin.held) {
            spin.yaw += spin.vy * dt;
            spin.pitch += spin.vp * dt;
            const rest = Math.round(spin.yaw / (Math.PI * 2)) * Math.PI * 2;
            spin.vy += ((rest - spin.yaw) * 5 - spin.vy * 2.1) * dt;
            spin.vp += (-spin.pitch * 7 - spin.vp * 3.2) * dt;
        }

        const yaw = p.yaw + leanX * 0.42 + Math.sin(t * 0.53) * 0.12 + Math.sin(t * 0.31 + 2) * 0.06 - (1 - intro) * 3.4 + away * 0.5 + spin.yaw;
        const pitch = p.pitch + leanY * 0.26 + Math.sin(t * 0.43 + 1) * 0.075 + (1 - intro) * 0.35 + away * 0.25 + spin.pitch;
        const roll = p.roll + Math.sin(t * 0.37 + 4) * 0.045;
        const size = p.s * mix(0.9, 1, intro);
        const c = [
            p.x + leanX * r.w * 0.012 + Math.sin(t * 0.29) * size * 0.045,
            p.y + Math.sin(t * 0.61) * size * 0.075 + Math.sin(t * 0.23 + 2) * size * 0.03 + away * r.h * 0.12 - (1 - intro) * r.h * 0.1,
            p.z + Math.sin(t * 0.61 + 0.7) * size * 0.09 + (1 - intro) * 160,
        ];

        const speed = dt > 1e-5 && this.lastTop !== undefined ? (this.lastTop - box.top) / dt : 0;
        this.lastTop = box.top;
        this.wind = mix(this.wind || 0, speed, Math.min(1, dt * 14));
        const close = idle ? 0 : clamp(1.6 - Math.hypot(this.pointer.x - box.left - c[0], this.pointer.y - box.top - c[1]) / size, 0, 1);
        this.mould(dt, close, this.wind);
        // The moment it is whole, the light goes through it: a flash of colours over the name
        const flash = this.born < 1 ? Math.pow(Math.sin(clamp((this.born - 0.34) / 0.66, 0, 1) * Math.PI), 2) * 1.7 : 0;

        // Light: a parallel beam from the lamp, never so low that the pattern leaves the page
        const reach = Math.max(r.w, 900) * 0.62;
        let dx = (c[0] - lx) / reach;
        let dy = (c[1] - ly) / reach;
        const tilt = Math.hypot(dx, dy);
        const cap = 0.95;
        if (tilt > cap) { dx *= cap / tilt; dy *= cap / tilt; }

        r.draw({
            m: rotation(yaw, pitch, roll), c, s: size, light: norm([dx, dy, -1]), lamp: [lx, ly],
            alpha: clamp(this.born * 9, 0, 1), fade: smooth(0.12, 0.62, this.born), flash, bands: this.quality.bands, edge: p.edge || [0.02, 0.1], dim: p.dim || 1,
        }, this.theme);
    }
}

