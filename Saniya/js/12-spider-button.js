/* Spider button (WebGL lacquer pill + web-shooting cursor) — plain-JS port of the Originkit "Spider Button".
   Usage: <div data-spider data-label="Let's talk ↗" data-href="#contact" data-size="40"></div>
   The red pill is drawn by a small WebGL canvas inside the host (so it stays under the header's blur).
   The cobwebs, threads and pointer are drawn on one full-viewport canvas appended to <body>
   (the header has backdrop-filter, which would otherwise clip a fixed canvas to the header's box). */
(function () {
  "use strict";

  /* ---------- settings ---------- */
  const CURSOR = "arrow";          // "arrow" | "glove" | "native"
  const STRANDS = 7;
  const A = {
    sense: 180, reach: 110, release: 170,
    cobwebSize: 34, threadBorder: true, senseLines: true,
    rim: 100, glint: 100, shadow: 0,
    gloveScale: 120, pressScale: 96, strandWidth: 100, stretchThin: 50,
    gravity: 65, damping: 92, snapDamping: 86, sway: 5, lungeMs: 140,
    splatInMs: 900, splatOutMs: 600, hairs: true, webs: true,
  };

  /* ---------- artwork ---------- */
  const GLOVE = "M9 14V3.6a2.5 2.5 0 0 1 5 0V12.2a2.2 2.2 0 0 1 4.4 0.4a2.2 2.2 0 0 1 4.4 0.8a2.2 2.2 0 0 1 4.2 1.6V22c0 4-2.6 7-6 7H14.6c-3 0-5.4-1.8-6.6-4.4L4.1 18.6a2.3 2.3 0 0 1 3.6-2.8L9 17.4Z";
  const GLOVE_LINES = "M18.4 12.6V17.2M22.8 13.4V17.6M14 12.2V16.6";
  const CUFF = "M12.6 28.6h12.2a1.6 1.6 0 0 1 1.6 1.6v3.4a1.6 1.6 0 0 1-1.6 1.6H12.6a1.6 1.6 0 0 1-1.6-1.6v-3.4a1.6 1.6 0 0 1 1.6-1.6Z";
  const CUFF_LINES = "M15.4 29.2v5.4M18.7 29.2v5.4M22 29.2v5.4";
  const HOT_X = 11.5, HOT_Y = 1;
  const GRIPS = [[11.5, 3.6], [16.2, 13.2], [20.6, 14], [24.9, 15.8], [5.6, 18], [11.5, 10], [18.5, 22], [18.7, 31.6]];
  const ARROW = "M1.5 1.5V23.2L6.6 18.4L10.1 26.4L13.6 24.9L10.2 17.1H17.3Z";
  const ARROW_HOT_X = 1.5, ARROW_HOT_Y = 1.5;
  const ARROW_GRIPS = [[2.6, 4.2], [2.4, 10], [6.5, 7.5], [11.5, 12.5], [2.4, 17.5], [14.5, 16], [11.5, 24.2], [6.8, 17.5]];
  const NATIVE_GRIPS = [[0, 0], [5, 7], [-4, 6], [8, 13], [-2, 12], [3, 3], [6, 18], [0, 16]];

  const MS = 7;   // most thick threads
  const NP = 12;  // points per thread

  const VERT = "attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}";

  const FRAG = `precision highp float;
uniform vec2 uRes;
uniform float uDpr;
uniform vec4 uPill;
uniform float uLean;
uniform vec3 uBase;
uniform vec3 uShine;
uniform float uRim;
uniform float uGlint;
uniform float uShadow;

vec2 field(vec2 p){
  float rr = uPill.w * 0.5;
  vec2 c = vec2(uPill.x + uPill.z * 0.5, uPill.y + rr);
  float a = max(0.0, uPill.z * 0.5 - rr);
  vec2 q = p - c;
  return vec2(length(q - vec2(clamp(q.x, -a, a), 0.0)) - rr, rr);
}
float dist(vec2 p){ return field(p).x; }

float env(vec3 R){
  R.x += uLean * 0.18;
  float up = -R.y;
  float e = 0.015;
  e += smoothstep(0.3, 0.5, up) * smoothstep(0.75, 0.55, up) * smoothstep(0.8, 0.5, abs(R.x)) * 2.6;
  e += smoothstep(0.8, 0.95, up) * 0.6;
  e += smoothstep(-0.5, -0.7, R.x) * smoothstep(0.5, 0.25, abs(R.y)) * 1.1;
  e += smoothstep(0.6, 0.85, R.x) * smoothstep(0.6, 0.2, abs(R.y)) * 0.5;
  e += smoothstep(0.25, 0.7, R.y) * 1.25;
  return e;
}

void main(){
  vec2 p = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) / uDpr;
  vec2 f = field(p);
  float d = f.x;
  float aa = clamp(0.5 - d * uDpr, 0.0, 1.0);

  float sh = 0.0;
  if (aa < 1.0 && uShadow > 0.0 && d < 30.0) {
    float ds = dist(p - vec2(2.0, 9.0));
    sh = (1.0 - smoothstep(-4.0, 16.0, ds)) * uShadow;
  }

  vec3 col = vec3(0.0);
  if (aa > 0.0) {
    float B = max(f.y, 0.8);
    float s = clamp(-d, 0.0, B);
    float z = sqrt(max(1e-3, s * (2.0 * B - s)));
    float slope = min((B - s) / z, 6.0);
    float e = 0.5;
    vec2 g = vec2(dist(p + vec2(e, 0.0)) - d, dist(p + vec2(0.0, e)) - d);
    g = length(g) > 1e-6 ? normalize(g) : vec2(0.0);
    vec3 n = normalize(vec3(g * slope, 1.0));
    vec3 R = reflect(vec3(0.0, 0.0, -1.0), n);
    float fres = 0.05 + 0.95 * pow(1.0 - max(n.z, 0.0), 3.0);
    col = uBase + min(env(R) * fres * uRim, 1.0) * uShine;
    col += pow(max(dot(R, normalize(vec3(-0.35, -0.75, 0.56))), 0.0), 70.0) * 1.2 * uGlint;
    col += pow(max(dot(R, normalize(vec3(0.55, -0.35, 0.76))), 0.0), 140.0) * 0.55 * uGlint;
  }
  float alpha = aa + (1.0 - aa) * sh;
  gl_FragColor = vec4(col * aa, alpha);
}`;

  /* ---------- helpers ---------- */
  const SUIT = [0.784, 0.071, 0.11];      // #C8121C
  const SHINE = [0.929, 0.941, 0.969];    // #EDF0F7
  const PILL_WEB = [0.96, 0.96, 0.97];    // thread + cobwebs inside the red pill
  const WEB_DARK_PAGE = [0.96, 0.96, 0.97];
  const WEB_LIGHT_PAGE = [0, 0, 0];

  const num = (v, fallback, lo, hi) => {
    const n = typeof v === "number" && Number.isFinite(v) ? v : fallback;
    return Math.max(lo, Math.min(hi, n));
  };
  const mixRgb = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const cssRgb = (c, a = 1) => `rgba(${Math.round(c[0] * 255)},${Math.round(c[1] * 255)},${Math.round(c[2] * 255)},${a})`;

  function mount(host) {
    const label = host.dataset.label || "Let's talk ↗";
    const href = host.dataset.href || "";
    const size = num(parseFloat(host.dataset.size), 40, 24, 240);
    const PAD = 34;
    const reduced = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    const touchOnly = !!(window.matchMedia && window.matchMedia("(hover: none) and (pointer: coarse)").matches);

    /* ---------- DOM ---------- */
    host.replaceChildren();
    Object.assign(host.style, { position: "relative", display: "inline-flex", alignItems: "center" });

    const glc = document.createElement("canvas");
    glc.setAttribute("aria-hidden", "true");
    Object.assign(glc.style, { position: "absolute", left: -PAD + "px", top: -PAD + "px", maxWidth: "none", maxHeight: "none", pointerEvents: "none", zIndex: "0" });

    const hc = document.createElement("canvas");
    hc.setAttribute("aria-hidden", "true");
    Object.assign(hc.style, { position: "fixed", left: "0", top: "0", maxWidth: "none", maxHeight: "none", pointerEvents: "none", zIndex: "200" });

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "spider-pill";
    btn.textContent = label;
    Object.assign(btn.style, {
      position: "relative", zIndex: "1", height: size + "px", padding: `0 ${Math.round(size * 0.5)}px`,
      borderRadius: "9999px", border: "0", margin: "0", color: "#F4F4F4", cursor: "pointer",
      fontFamily: "var(--font-head), -apple-system, 'Helvetica Neue', system-ui, sans-serif",
      fontSize: Math.round(size * 0.36) + "px", fontWeight: "700", letterSpacing: "-0.02em", lineHeight: "1",
      whiteSpace: "nowrap", transformOrigin: "50% 50%", background: "transparent", boxShadow: "none",
      textShadow: "0 1px 0 rgba(0,0,0,.75), 0 -0.5px 0 rgba(255,255,255,.25)",
    });
    btn.style.setProperty("-webkit-tap-highlight-color", "transparent");
    btn.addEventListener("click", () => { if (href) window.location.href = href; });

    const st = document.createElement("style");
    st.textContent =
      ".spider-pill{outline:none}.spider-pill:focus-visible{outline:3px solid rgba(255,255,255,.35);outline-offset:5px}" +
      "html.spider-active,html.spider-active *{cursor:none!important}";
    host.append(st, glc, btn);

    /* ---------- WebGL ---------- */
    const gl = glc.getContext("webgl", { premultipliedAlpha: true, antialias: false, alpha: true });
    let prog = null;
    if (gl) {
      const sh = (t, src) => { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); return s; };
      const vs = sh(gl.VERTEX_SHADER, VERT), fs = sh(gl.FRAGMENT_SHADER, FRAG);
      const p = gl.createProgram();
      gl.attachShader(p, vs); gl.attachShader(p, fs); gl.linkProgram(p);
      if (gl.getProgramParameter(p, gl.LINK_STATUS)) prog = p;
    }
    const plainPill = () => {
      glc.remove();
      btn.style.background = `linear-gradient(180deg,${cssRgb(mixRgb(SUIT, [1, 1, 1], 0.1))} 0%,${cssRgb(SUIT)} 42%,${cssRgb(mixRgb(SUIT, [0, 0, 0], 0.7))} 100%)`;
      btn.style.boxShadow = "inset 0 1px 0 rgba(255,255,255,.14), inset 0 -1.5px 0 rgba(255,255,255,.22)";
    };
    if (!gl || !prog) { plainPill(); return; }
    glc.addEventListener("webglcontextlost", (e) => { e.preventDefault(); plainPill(); });
    document.body.appendChild(hc);
    const hx = hc.getContext("2d");
    if (!hx) { plainPill(); return; }

    gl.useProgram(prog);
    const U = {};
    ["uRes", "uDpr", "uPill", "uLean", "uBase", "uShine", "uRim", "uGlint", "uShadow"].forEach((n) => { U[n] = gl.getUniformLocation(prog, n); });
    const quad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const aLoc = gl.getAttribLocation(prog, "a");
    gl.enableVertexAttribArray(aLoc);
    gl.vertexAttribPointer(aLoc, 2, gl.FLOAT, false, 0, 0);

    let w = 0, h = 0, dpr = 1;
    let lastGlKey = "", lastOvKey = "";

    const gloveP = new Path2D(GLOVE), gloveL = new Path2D(GLOVE_LINES), cuffP = new Path2D(CUFF), cuffL = new Path2D(CUFF_LINES);
    const arrowP = new Path2D(ARROW);
    const SHAPES = {
      glove: {
        shadow: [gloveP, cuffP], fill: [cuffP, gloveP], stroke: [[cuffP, 1.9], [cuffL, 1.1], [gloveP, 1.9], [gloveL, 1.1]],
        grips: GRIPS, hot: [HOT_X, HOT_Y], mid: [16, 18], creep: [17, 20],
      },
      arrow: {
        shadow: [arrowP], fill: [arrowP], stroke: [[arrowP, 1.5]],
        grips: ARROW_GRIPS, hot: [ARROW_HOT_X, ARROW_HOT_Y], mid: [7.5, 14], creep: [7, 14],
      },
    };
    const drawn = CURSOR !== "native" && !reduced;
    const shape = CURSOR === "glove" ? SHAPES.glove : SHAPES.arrow;
    const grips = drawn ? shape.grips : NATIVE_GRIPS;
    const sc = num(A.gloveScale, 120, 50, 400) / 100;

    /* the press spring */
    let pressed = false;
    let press = 1, pressV = 0;

    /* the pill in viewport coordinates (the overlay canvas is full-viewport, so these are client px) */
    const pill = { x: 0, y: 0, w: 0, h: 0, r: 0, ls: 0, P: 1 };
    const measure = () => {
      const r = btn.getBoundingClientRect();   // includes the press scale
      pill.x = r.left; pill.y = r.top; pill.w = r.width; pill.h = r.height;
      pill.r = pill.h / 2;
      pill.ls = Math.max(0, pill.w - pill.h);
      pill.P = 2 * pill.ls + 2 * Math.PI * pill.r || 1;
    };
    const at = (s) => {
      const { x, y, w: W, h: H, r, ls, P } = pill;
      s = ((s % P) + P) % P;
      if (s < ls) return { x: x + r + s, y, nx: 0, ny: -1 };
      s -= ls;
      if (s < Math.PI * r) {
        const a = -Math.PI / 2 + s / r;
        return { x: x + W - r + Math.cos(a) * r, y: y + r + Math.sin(a) * r, nx: Math.cos(a), ny: Math.sin(a) };
      }
      s -= Math.PI * r;
      if (s < ls) return { x: x + W - r - s, y: y + H, nx: 0, ny: 1 };
      s -= ls;
      const a = Math.PI / 2 + s / r;
      return { x: x + r + Math.cos(a) * r, y: y + r + Math.sin(a) * r, nx: Math.cos(a), ny: Math.sin(a) };
    };
    const nearest = (qx, qy) => {
      const { x, w: W, r, ls } = pill;
      const cy = pill.y + r;
      const cx = Math.max(x + r, Math.min(x + W - r, qx));
      const dist = Math.hypot(qx - cx, qy - cy) - r;
      let s;
      if (qx > x + W - r) s = ls + (Math.atan2(qy - cy, qx - cx) + Math.PI / 2) * r;
      else if (qx < x + r) {
        let a = Math.atan2(qy - cy, qx - cx);
        if (a < -Math.PI / 2) a += Math.PI * 2;
        s = 2 * ls + Math.PI * r + (a - Math.PI / 2) * r;
      } else s = qy < cy ? qx - (x + r) : ls + Math.PI * r + (x + W - r - qx);
      return { s, dist };
    };
    const loopDiff = (a, b) => {
      const P = pill.P;
      let d = (b - a) % P;
      if (d > P / 2) d -= P;
      if (d < -P / 2) d += P;
      return d;
    };

    const fit = () => {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      // pill layer: just the button plus room round it
      const gw = btn.offsetWidth + PAD * 2, gh = btn.offsetHeight + PAD * 2;
      glc.style.width = gw + "px"; glc.style.height = gh + "px";
      glc.width = Math.max(1, Math.round(gw * dpr)); glc.height = Math.max(1, Math.round(gh * dpr));
      gl.viewport(0, 0, glc.width, glc.height);
      // overlay: the whole viewport
      w = document.documentElement.clientWidth; h = window.innerHeight;
      hc.style.width = w + "px"; hc.style.height = h + "px";
      hc.width = Math.max(1, Math.round(w * dpr)); hc.height = Math.max(1, Math.round(h * dpr));
      lastGlKey = ""; lastOvKey = "";
      measure();
    };

    /* ---------- pointer ---------- */
    const ptr = { x: -999, y: -999, inside: false };
    const onMove = (e) => {
      if (e.pointerType === "touch") return;
      ptr.x = e.clientX; ptr.y = e.clientY; ptr.inside = true;
    };
    const onLeave = () => { ptr.inside = false; };
    const onDown = () => { if (!reduced) pressed = true; };
    const onUp = () => { pressed = false; };
    window.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("mouseleave", onLeave);
    window.addEventListener("blur", onLeave);
    btn.addEventListener("pointerdown", onDown, { passive: true });
    window.addEventListener("pointerup", onUp, { passive: true });
    window.addEventListener("pointercancel", onUp, { passive: true });
    btn.addEventListener("keydown", (e) => { if ((e.key === " " || e.key === "Enter") && !reduced) pressed = true; });
    btn.addEventListener("keyup", onUp);
    btn.addEventListener("blur", onUp);

    /* ---------- web state ---------- */
    let mode = "idle";   // idle -> seek -> grow -> hold -> snap
    let violentSnap = false;
    let grow = 0, seekF = 0;
    let list = [];
    let webs = [];
    let near = { s: 0, dist: 999 };
    let fireS = 0;
    let hand = { x: -999, y: -999 };
    let anchor = { x: 0, y: 0 };
    let stretch = 0, lean = 0;
    let cursorHidden = false;
    const coat = new Float32Array(GRIPS.length);
    let splat = [];

    const gripAt = (g) =>
      drawn ? { x: hand.x + (g[0] - shape.hot[0]) * sc, y: hand.y + (g[1] - shape.hot[1]) * sc } : { x: hand.x + g[0], y: hand.y + g[1] };

    const spawn = () => {
      list = [];
      const main = Math.max(2, Math.min(MS, Math.round(num(STRANDS, 7, 2, MS))));
      const total = main * 2 - 1;
      const root = at(fireS);
      for (let k = 0; k < total; k++) {
        const hair = k % 2 === 1;
        const mi = Math.floor(k / 2);
        const g = hair
          ? [(grips[mi % grips.length][0] + grips[(mi + 1) % grips.length][0]) / 2, (grips[mi % grips.length][1] + grips[(mi + 1) % grips.length][1]) / 2]
          : grips[mi % grips.length];
        list.push({
          x: new Float32Array(NP).fill(root.x), y: new Float32Array(NP).fill(root.y),
          px: new Float32Array(NP).fill(root.x), py: new Float32Array(NP).fill(root.y),
          spread: (k / (total - 1)) * 2 - 1 + (Math.random() - 0.5) * 0.15,
          s: fireS,
          slack: 1.02 + Math.random() * (hair ? 0.2 : 0.12),
          width: hair ? 0.5 : 0.8 + Math.random() * 0.45,
          grip: g,
          gi: hair ? -1 : mi % grips.length,
          ex: root.x, ey: root.y,
          follow: 9 + Math.random() * 8,
          seg: 0, phase: Math.random() * 10, hair,
        });
      }
      webs = [];
      for (let k = 0; k < list.length - 1; k++) {
        const count = 2 + Math.floor(Math.random() * 3);
        for (let c = 0; c < count; c++) {
          const i = 3 + Math.floor(Math.random() * (NP - 5));
          const j = Math.max(2, Math.min(NP - 2, i + Math.round((Math.random() - 0.5) * 3)));
          webs.push([k, k + 1, i, j, (Math.random() - 0.5) * 5]);
        }
      }
      splat = Array.from({ length: 9 }, () => [(Math.random() - 0.5) * 0.35, 0.8 + Math.random() * 0.35]);
      grow = 0;
      mode = "seek";
    };

    const snap = (violent) => {
      if (mode === "idle" || mode === "snap") return;
      mode = "snap";
      violentSnap = violent;
    };

    /* ---------- cobwebs inside the pill ---------- */
    const capS = (a) => {
      const { r, ls } = pill;
      if (Math.cos(a) >= 0) return ls + (a + Math.PI / 2) * r;
      const b = a < Math.PI / 2 ? a + Math.PI * 2 : a;
      return 2 * ls + Math.PI * r + (b - Math.PI / 2) * r;
    };
    const cobwebs = (sz) => {
      const k = Math.min(sz, pill.h * 1.05);
      return [
        { s: capS(-Math.PI * 0.75), size: k, drape: false },
        { s: capS(Math.PI * 0.22), size: k * 0.9, drape: false },
        { s: capS(Math.PI * 0.8), size: k * 0.55, drape: false },
        { s: pill.ls * 0.8, size: k * 0.7, drape: true },
      ];
    };
    const hash = (k, salt) => {
      const v = Math.sin((k + salt * 17.3) * 12.9898) * 43758.5453;
      return v - Math.floor(v);
    };
    const pillPath = () => {
      const { x, y, w: W, h: H, r } = pill;
      hx.beginPath();
      hx.moveTo(x + r, y);
      hx.lineTo(x + W - r, y);
      hx.arc(x + W - r, y + r, r, -Math.PI / 2, Math.PI / 2);
      hx.lineTo(x + r, y + H);
      hx.arc(x + r, y + r, r, Math.PI / 2, (Math.PI * 3) / 2);
      hx.closePath();
    };
    const drawCobwebs = (cwList, thread, web, tingle) => {
      hx.save();
      pillPath();
      hx.clip();
      hx.lineCap = "round";
      hx.lineJoin = "round";
      if (thread) {
        const n = Math.max(24, Math.round(pill.P / 5));
        for (const [phase, alpha, width] of [[0, 0.85, 0.9], [Math.PI, 0.5, 0.6]]) {
          hx.strokeStyle = cssRgb(web, alpha);
          hx.lineWidth = width;
          hx.beginPath();
          for (let k = 0; k <= n; k++) {
            const sk = (k / n) * pill.P;
            const q = at(sk);
            const inset = 2.6 + 0.7 * Math.sin(sk * 0.21 + phase) + 0.35 * Math.sin(sk * 0.053 + phase * 0.5);
            const x = q.x - q.nx * inset, y = q.y - q.ny * inset;
            if (k === 0) hx.moveTo(x, y);
            else hx.lineTo(x, y);
          }
          hx.closePath();
          hx.stroke();
        }
      }
      hx.lineWidth = 0.75;
      cwList.forEach((c, salt) => drawCobweb(c, salt, web, tingle));
      hx.restore();
    };
    const drawCobweb = (c, salt, web, tingle) => {
      const q = at(c.s);
      const cx = pill.x + pill.w / 2, cy = pill.y + pill.h / 2;
      const facing = Math.max(0, Math.cos(Math.atan2(q.y - cy, q.x - cx) - Math.atan2(anchor.y - cy, anchor.x - cx)));
      hx.strokeStyle = cssRgb(web, Math.min(1, 0.72 + 0.28 * tingle * facing * facing));
      hx.beginPath();
      if (c.drape) {
        const loop = (s0, s1, sag) => {
          const a = at(s0), b = at(s1);
          hx.moveTo(a.x, a.y);
          hx.quadraticCurveTo((a.x + b.x) / 2, Math.min(a.y, b.y) + sag * 2, b.x, b.y);
        };
        loop(c.s - c.size * 0.7, c.s + c.size * 0.7, c.size * 0.3);
        loop(c.s - c.size * 0.35, c.s + c.size * 1.05, c.size * 0.42);
        loop(c.s - c.size * 0.95, c.s + c.size * 0.2, c.size * 0.2);
        const b = at(c.s + c.size * 0.35);
        const lowY = b.y + c.size * 0.4;
        hx.moveTo(b.x, lowY);
        hx.quadraticCurveTo(b.x + 2, lowY + c.size * 0.2, b.x - 1, lowY + c.size * 0.38);
        hx.stroke();
        return;
      }
      const na = Math.atan2(-q.ny, -q.nx);
      const hubX = q.x - q.nx * 0.5, hubY = q.y - q.ny * 0.5;
      const m = 7;
      const spokes = [];
      for (let k = 0; k < m; k++) {
        const a = na + ((k / (m - 1)) * 2 - 1) * 1.25 + (hash(k, salt) - 0.5) * 0.2;
        const L = c.size * (0.7 + 0.45 * hash(k, salt + 3));
        spokes.push([Math.cos(a) * L, Math.sin(a) * L]);
        hx.moveTo(hubX, hubY);
        hx.lineTo(hubX + Math.cos(a) * L, hubY + Math.sin(a) * L);
      }
      const guy = (tipX, tipY, g) => {
        hx.moveTo(tipX, tipY);
        hx.quadraticCurveTo((tipX + g.x) / 2, Math.max(tipY, g.y) + c.size * 0.06, g.x, g.y);
      };
      guy(hubX + spokes[0][0], hubY + spokes[0][1], at(c.s - c.size * 0.6));
      guy(hubX + spokes[m - 1][0], hubY + spokes[m - 1][1], at(c.s + c.size * 0.6));
      let low = 0;
      for (let k = 1; k < m; k++) if (spokes[k][1] > spokes[low][1]) low = k;
      const lx = hubX + spokes[low][0], ly = hubY + spokes[low][1];
      const hang = c.size * (0.25 + 0.25 * hash(low, salt + 5));
      hx.moveTo(lx, ly);
      hx.quadraticCurveTo(lx + 2, ly + hang * 0.55, lx + 1, ly + hang);
      const rings = [0.3, 0.5, 0.7, 0.88];
      rings.forEach((f, ri) => {
        for (let k = 0; k < m - 1; k++) {
          const ax = hubX + spokes[k][0] * f, ay = hubY + spokes[k][1] * f;
          const bx = hubX + spokes[k + 1][0] * f, by = hubY + spokes[k + 1][1] * f;
          if (hash(k * 5 + ri, salt + 11) < 0.16) {
            const len = c.size * (0.1 + 0.14 * hash(k + ri, salt + 13));
            hx.moveTo(ax, ay);
            hx.quadraticCurveTo(ax + (bx - ax) * 0.2, ay + len * 0.6, ax + (bx - ax) * 0.1, ay + len);
            continue;
          }
          hx.moveTo(ax, ay);
          hx.quadraticCurveTo(hubX + ((ax + bx) / 2 - hubX) * 0.8, hubY + ((ay + by) / 2 - hubY) * 0.8, bx, by);
        }
      });
      hx.stroke();
    };

    /* ---------- frame ---------- */
    let prev = -1, t0 = -1;
    const draw = (now) => {
      const dt = prev < 0 ? 0 : Math.min(0.033, (now - prev) / 1000);
      prev = now;
      if (t0 < 0) t0 = now;
      if (!w || !h) return;

      const isDark = document.body.classList.contains("dark");
      const web = isDark ? WEB_DARK_PAGE : WEB_LIGHT_PAGE;   // threads that cross the page
      const halo = isDark ? "rgba(0,0,0,0.35)" : "rgba(255,255,255,0.7)";
      const thinK = num(A.stretchThin, 50, 0, 90) / 100;
      const widthK = num(A.strandWidth, 100, 20, 300) / 100;
      const borderOn = true;
      const cw = cobwebs(num(A.cobwebSize, 34, 10, 120));
      const threadOn = A.threadBorder !== false;

      // press spring
      const pressTo = pressed ? num(A.pressScale, 96, 50, 100) / 100 : 1;
      for (let i = 0; i < 4; i++) {
        const q = dt / 4;
        pressV += (420 * (pressTo - press) - 18 * pressV) * q;
        press += pressV * q;
      }
      if (Math.abs(press - 1) < 1e-4 && Math.abs(pressV) < 1e-3) { press = 1; pressV = 0; }
      const transform = press === 1 ? "" : `scale(${press})`;
      if (btn.style.transform !== transform) btn.style.transform = transform;
      measure();
      const time = (now - t0) / 1000;

      const present = ptr.inside && !touchOnly && !reduced;
      hand = { x: ptr.x, y: ptr.y };

      anchor = drawn ? { x: hand.x + (shape.mid[0] - shape.hot[0]) * sc, y: hand.y + (shape.mid[1] - shape.hot[1]) * sc } : { x: hand.x, y: hand.y };
      near = nearest(anchor.x, anchor.y);
      fireS = near.s;
      const D = Math.max(0, near.dist);
      const sn = num(A.sense, 180, 0, 2000), rc = num(A.reach, 110, 0, 2000), rl = num(A.release, 170, 0, 2000);
      const cx = pill.x + pill.w / 2;
      lean += ((present ? Math.max(-1, Math.min(1, (hand.x - cx) / (pill.w * 1.5))) : 0) - lean) * Math.min(1, dt * 4);

      if (!reduced) {
        if (mode === "idle" && present && D < sn) spawn();
        else if (mode === "snap" && !violentSnap && present && D < sn) mode = "seek";
        else if (mode === "seek" && (!present || D > sn + 25)) snap(false);
        else if (mode === "seek" && D < rc) { mode = "grow"; grow = 0; }
        else if ((mode === "grow" || mode === "hold") && (!present || D > rl)) snap(true);
      }
      const holding = mode === "hold" || mode === "grow";
      const seeking = mode === "seek";
      // the pointer is drawn (and the system cursor hidden) only while the spider is reacting to it
      const handOn = drawn && present && (seeking || holding);
      if (handOn !== cursorHidden) {
        cursorHidden = handOn;
        document.documentElement.classList.toggle("spider-active", handOn);
      }
      const fT = seeking ? Math.max(0, Math.min(1, (sn - D) / Math.max(1, sn - rc))) : holding ? 1 : 0;
      seekF += (fT - seekF) * Math.min(1, dt * 5);
      stretch = holding ? Math.min(1, D / Math.max(1, rl)) : 0;
      if (mode === "grow") {
        grow = Math.min(1, grow + dt / (num(A.lungeMs, 140, 50, 3000) / 1000));
        if (grow >= 1) mode = "hold";
      }

      // ---- simulate ----
      const gravity = num(A.gravity, 65, 0, 2000);
      const swayAmp = num(A.sway, 5, 0, 100);
      const taut = (s) => 1 + (s.slack - 1) * 0.25;
      const spreadPx = Math.max(14, Math.min(pill.w * 0.3, D * 0.4 + 14)) * (seeking ? 0.65 : 1);
      let alive = 0;
      for (const s of list) {
        const target = fireS + s.spread * spreadPx;
        s.s += loopDiff(s.s, target) * Math.min(1, dt * (mode === "snap" ? 1.5 : 6));
        const root = at(s.s);
        const out = -2.6;
        const rx = root.x + root.nx * out, ry = root.y + root.ny * out;
        let pinTip = false;
        const gp = gripAt(s.grip);
        if (seeking) {
          s.ex = rx; s.ey = ry; pinTip = true; s.seg = 0.01;
        } else if (mode === "grow") {
          const e = 1 - Math.pow(1 - grow, 3);
          s.ex = rx + (gp.x - rx) * e;
          s.ey = ry + (gp.y - ry) * e;
          pinTip = true;
          s.seg = (Math.hypot(s.ex - rx, s.ey - ry) * taut(s)) / (NP - 1);
        } else if (holding) {
          const k = 1 - Math.exp(-dt * s.follow * 1.4);
          s.ex += (gp.x - s.ex) * k;
          s.ey += (gp.y - s.ey) * k;
          pinTip = true;
          s.seg = (Math.hypot(s.ex - rx, s.ey - ry) * taut(s)) / (NP - 1);
        } else {
          s.seg *= Math.exp(-dt * 5.5);
          if (s.seg * (NP - 1) > 1.5) alive++;
        }
        const damp = mode === "snap" ? num(A.snapDamping, 86, 0, 99) / 100 : num(A.damping, 92, 0, 99) / 100;
        for (let i = 1; i < NP; i++) {
          const vx = (s.x[i] - s.px[i]) * damp, vy = (s.y[i] - s.py[i]) * damp;
          s.px[i] = s.x[i]; s.py[i] = s.y[i];
          const mid = Math.sin((i / (NP - 1)) * Math.PI);
          const wx = Math.sin(time * 1.6 + s.phase + i * 0.55) * swayAmp * mid;
          const wy = Math.cos(time * 1.3 + s.phase * 1.3 + i * 0.45) * swayAmp * mid;
          s.x[i] += vx + wx * dt * dt;
          s.y[i] += vy + (gravity + wy) * dt * dt;
        }
        s.x[0] = s.px[0] = rx; s.y[0] = s.py[0] = ry;
        if (pinTip) { s.x[NP - 1] = s.ex; s.y[NP - 1] = s.ey; }
        const len = Math.max(0.01, s.seg);
        for (let it = 0; it < 14; it++) {
          for (let i = 0; i < NP - 1; i++) {
            const dx = s.x[i + 1] - s.x[i], dy = s.y[i + 1] - s.y[i];
            const d = Math.hypot(dx, dy) || 0.0001;
            const diff = (d - len) / d;
            const a = i === 0 ? 0 : 0.5, b = pinTip && i + 1 === NP - 1 ? 0 : i === 0 ? 1 : 0.5;
            const m = a + b || 1;
            s.x[i] += dx * diff * (a / m); s.y[i] += dy * diff * (a / m);
            s.x[i + 1] -= dx * diff * (b / m); s.y[i + 1] -= dy * diff * (b / m);
          }
        }
        for (let pass = 0; pass < 2; pass++) {
          for (let i = 1; i < NP - 1; i++) {
            s.x[i] += ((s.x[i - 1] + s.x[i + 1]) / 2 - s.x[i]) * 0.22;
            s.y[i] += ((s.y[i - 1] + s.y[i + 1]) / 2 - s.y[i]) * 0.22;
          }
        }
        if (!Number.isFinite(s.x[NP - 1])) { s.x.fill(rx); s.y.fill(ry); s.px.fill(rx); s.py.fill(ry); }
      }
      if (mode === "snap" && alive === 0) { mode = "idle"; list = []; webs = []; }

      const thin = 1 - thinK * stretch;

      // ---- the pill (WebGL), redrawn only when it changes ----
      const rim = num(A.rim, 100, 0, 300) / 100, glint = num(A.glint, 100, 0, 300) / 100;
      const g = glc.getBoundingClientRect();
      const px = pill.x - g.left, py = pill.y - g.top;
      const glKey = [glc.width, glc.height, px.toFixed(2), py.toFixed(2), pill.w.toFixed(2), pill.h.toFixed(2), lean.toFixed(3)].join("|");
      if (glKey !== lastGlKey) {
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.uniform2f(U.uRes, glc.width, glc.height);
        gl.uniform1f(U.uDpr, dpr);
        gl.uniform4f(U.uPill, px, py, pill.w, pill.h);
        gl.uniform1f(U.uLean, lean);
        gl.uniform3f(U.uBase, SUIT[0], SUIT[1], SUIT[2]);
        gl.uniform3f(U.uShine, SHINE[0], SHINE[1], SHINE[2]);
        gl.uniform1f(U.uRim, rim);
        gl.uniform1f(U.uGlint, glint);
        gl.uniform1f(U.uShadow, num(A.shadow, 0, 0, 100) / 100);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      lastGlKey = glKey;

      // ---- web splatting over the pointer ----
      const splatIn = 1000 / num(A.splatInMs, 900, 100, 20000);
      const splatOut = 1000 / num(A.splatOutMs, 600, 50, 20000);
      for (let k = 0; k < coat.length; k++) {
        const caught = holding && list.some((s) => s.gi === k && Math.hypot(s.ex - gripAt(s.grip).x, s.ey - gripAt(s.grip).y) < 6);
        coat[k] = caught ? Math.min(1, coat[k] + dt * splatIn) : Math.max(0, coat[k] - dt * splatOut);
      }

      // ---- the overlay ----
      const tingle = seeking && A.senseLines !== false ? seekF : 0;
      const ovMoving = list.length > 0 || handOn || tingle > 0.02;
      const ovKey = ovMoving ? "" : [w, h, pill.x.toFixed(2), pill.y.toFixed(2), pill.w.toFixed(2), pill.h.toFixed(2), threadOn].join("|");
      if (ovMoving || ovKey !== lastOvKey) {
        hx.setTransform(dpr, 0, 0, dpr, 0, 0);
        hx.clearRect(0, 0, w, h);
        if (borderOn) drawCobwebs(cw, threadOn, PILL_WEB, tingle);
      }
      lastOvKey = ovKey;
      hx.lineCap = "round";
      hx.lineJoin = "round";

      if (tingle > 0.02) {
        const pcx = pill.x + pill.w / 2, pcy = pill.y + pill.h / 2;
        const toward = Math.atan2(anchor.y - pcy, anchor.x - pcx);
        hx.strokeStyle = cssRgb(web, Math.min(1, 0.25 + 0.85 * tingle));
        hx.lineWidth = 2;
        const n = 7;
        for (let k = 0; k < n; k++) {
          const a = toward + ((k / (n - 1)) * 2 - 1) * 1.22;
          const ca = Math.cos(a), sa = Math.sin(a);
          const off = 10;
          const r0x = pill.w / 2 + off, r0y = pill.h / 2 + off;
          const flick = 0.75 + 0.25 * Math.sin(time * 31 + k * 2.3);
          const len = (10 + 20 * tingle) * flick;
          const bx = pcx + ca * r0x, by = pcy + sa * r0y;
          hx.beginPath();
          hx.moveTo(bx, by);
          for (let z = 1; z <= 4; z++) {
            const t = (z / 4) * len, side = (z % 2 ? 1 : -1) * 3.2 * (z < 4 ? 1 : 0);
            hx.lineTo(bx + ca * t - sa * side, by + sa * t + ca * side);
          }
          hx.stroke();
        }
      }
      if (list.length && !seeking) {
        hx.strokeStyle = cssRgb(web, 0.95);
        for (const s of list) {
          if (s.hair && A.hairs === false) continue;
          hx.lineWidth = (s.hair ? 0.7 : 1.5 * s.width) * widthK * thin;
          hx.beginPath();
          hx.moveTo(s.x[0], s.y[0]);
          for (let i = 1; i < NP - 1; i++) hx.quadraticCurveTo(s.x[i], s.y[i], (s.x[i] + s.x[i + 1]) / 2, (s.y[i] + s.y[i + 1]) / 2);
          hx.lineTo(s.x[NP - 1], s.y[NP - 1]);
          hx.stroke();
        }
        if (holding && A.webs !== false) {
          hx.strokeStyle = cssRgb(web, 0.7);
          hx.lineWidth = 0.6 * widthK;
          for (const [a, b, i, j, kink] of webs) {
            const As = list[a], Bs = list[b];
            if (!As || !Bs) continue;
            hx.beginPath();
            hx.moveTo(As.x[i], As.y[i]);
            hx.quadraticCurveTo((As.x[i] + Bs.x[j]) / 2 + kink * 0.3, (As.y[i] + Bs.y[j]) / 2 + Math.abs(kink) * 0.8, Bs.x[j], Bs.y[j]);
            hx.stroke();
          }
        }
      }

      // ---- the pointer, then the splat over it ----
      if (handOn) {
        hx.save();
        hx.translate(hand.x - shape.hot[0] * sc, hand.y - shape.hot[1] * sc);
        hx.scale(sc, sc);
        hx.save();
        hx.translate(2.5, 4.5);
        hx.fillStyle = "rgba(0,0,0,0.15)";
        for (const p of shape.shadow) hx.fill(p);
        hx.restore();
        hx.fillStyle = "#ffffff";
        for (const p of shape.fill) hx.fill(p);
        hx.strokeStyle = "#0b0b0b";
        hx.lineJoin = "round";
        for (const [p, lw] of shape.stroke) { hx.lineWidth = lw; hx.stroke(p); }
        let held = 0;
        for (let k = 0; k < coat.length; k++) held = Math.max(held, coat[k]);
        if (held > 0.01 && splat.length) {
          const e = held * held * (3 - 2 * held);
          const [mx, my] = shape.creep;
          const R = 5 + e * 11;
          const spokes = splat.map(([j, l], k) => {
            const a = (k / splat.length) * Math.PI * 2 + j;
            return [mx + Math.cos(a) * R * l, my + Math.sin(a) * R * l, a];
          });
          hx.lineCap = "round";
          hx.lineJoin = "round";
          const ink = (width) => {
            hx.strokeStyle = halo;
            hx.lineWidth = width + 0.6;
            hx.stroke();
            hx.strokeStyle = cssRgb(web);
            hx.lineWidth = width;
            hx.stroke();
          };
          hx.beginPath();
          for (const [x, y] of spokes) { hx.moveTo(mx, my); hx.lineTo(x, y); }
          ink(0.6);
          for (const f of [0.38, 0.7, 1]) {
            if (f > 0.4 + e) continue;
            hx.beginPath();
            spokes.forEach(([x, y], k) => {
              const [nx, ny] = spokes[(k + 1) % spokes.length];
              const ax = mx + (x - mx) * f, ay = my + (y - my) * f;
              const bx = mx + (nx - mx) * f, by = my + (ny - my) * f;
              const sx = mx + ((ax + bx) / 2 - mx) * 0.78, sy = my + ((ay + by) / 2 - my) * 0.78;
              if (k === 0) hx.moveTo(ax, ay);
              hx.quadraticCurveTo(sx, sy, bx, by);
            });
            ink(0.45);
          }
        }
        hx.restore();
      }
      if (holding && list.length) {
        hx.lineCap = "round";
        hx.lineJoin = "round";
        for (const s of list) {
          const gp = gripAt(s.grip);
          const gap = Math.hypot(s.ex - gp.x, s.ey - gp.y);
          const on = Math.max(0, Math.min(1, 1 - gap / 14));
          if (on <= 0) continue;
          if (s.hair && A.hairs === false) continue;
          const from = NP - 4;
          hx.globalAlpha = on;
          hx.beginPath();
          hx.moveTo(s.x[from], s.y[from]);
          for (let i = from + 1; i < NP - 1; i++) hx.quadraticCurveTo(s.x[i], s.y[i], (s.x[i] + s.x[i + 1]) / 2, (s.y[i] + s.y[i + 1]) / 2);
          hx.lineTo(s.x[NP - 1], s.y[NP - 1]);
          const lw = (s.hair ? 0.7 : 1.5 * s.width) * widthK * thin;
          hx.strokeStyle = halo;
          hx.lineWidth = lw + 0.8;
          hx.stroke();
          hx.strokeStyle = cssRgb(web);
          hx.lineWidth = lw;
          hx.stroke();
          hx.globalAlpha = 1;
        }
      }
    };

    const frame = (now) => {
      requestAnimationFrame(frame);
      draw(now);
    };
    const ro = new ResizeObserver(fit);
    ro.observe(btn);
    window.addEventListener("resize", fit);
    fit();
    requestAnimationFrame(frame);
  }

  function init() { document.querySelectorAll("[data-spider]").forEach(mount); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
