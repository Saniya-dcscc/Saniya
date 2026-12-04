{
  // Site-wide "agents build the page": cursors draw a W × H box around each block, text types in, box fades out
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches && 'IntersectionObserver' in window) {
    const TEXT = 'main h1,main h2,main h3,main h4,main p,main li';
    const BOX = '.role-card,.skill-group,.exp-item,.project-card,.education-bar,.hero-art,#experience .section-heading';
    const SKIP = '#experience,.exp-grid,.cert-carousel,.education-graph,.project-card,.roadmap'; // these keep their own text animation
    const COLORS = ['#a78bfa', '#f9a8d4', '#67e8f9', '#fde68a', '#86efac', '#fdba74', '#c4b5fd', '#93c5fd'];
    const rand = (a, b) => a + Math.random() * (b - a);
    const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
    const ease = t => 1 - Math.pow(1 - t, 3);
    const typed = el => el.matches(TEXT) && !el.closest(SKIP) && !el.querySelector(TEXT);
    const layer = document.body.appendChild(Object.assign(document.createElement('div'), { className: 'ac-layer' }));
    layer.setAttribute('aria-hidden', 'true');

    // ---- agent cursors: wander over built blocks, or follow the typing of the block they were sent to ----
    const goal = a => {
      if (a.job) { a.job.agent = null; a.job = null; }
      const list = [...document.querySelectorAll(TEXT + ',' + BOX)].filter(e => {
        const r = e.getBoundingClientRect();
        return !e.classList.contains('ac-pend') && r.width > 24 && r.height > 12 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth;
      });
      a.t = Math.random() < .8 ? list[Math.random() * list.length | 0] : null;
      a.u = rand(.15, .85); a.v = rand(.2, .8); a.s = rand(1.1, 2.6); a.moving = true;
    };
    const agents = Array.from({ length: innerWidth < 768 ? 4 : 8 }, (_, i) => {
      const el = layer.appendChild(Object.assign(document.createElement('div'), { className: 'ac' }));
      el.style.setProperty('--c', COLORS[i]);
      const a = { el, x: rand(0, innerWidth), y: rand(0, innerHeight) };
      goal(a);
      return a;
    });

    // ---- build jobs: draw box (0 → W × H), type text with caret, fade box ----
    const jobs = [];
    const start = (el, delay) => {
      const j = { el, delay, t0: performance.now(), typed: typed(el), p: 0, box: layer.appendChild(Object.assign(document.createElement('div'), { className: 'ac-box' })) };
      if (j.typed) {
        const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), ns = [];
        for (let n; (n = w.nextNode());) if (n.nodeValue.trim()) ns.push(n);
        j.ns = ns.map(n => ({ n, t: n.data, c: Object.assign(document.createElement('i'), { className: 'ac-caret' }), r: Object.assign(document.createElement('span'), { className: 'ac-rest' }) }));
        j.ns.forEach(o => { o.r.textContent = o.t; o.c.style.display = 'none'; o.n.data = ''; o.n.after(o.c, o.r); });
        j.len = j.ns.reduce((s, o) => s + o.t.length, 0);
        el.classList.remove('ac-pend');
      }
      j.dur = j.typed ? clamp(j.len * 15, 320, 1100) : 0;
      const free = agents.filter(x => !x.job), a = free[Math.random() * free.length | 0];
      if (a) { a.job = j; j.agent = a; a.t = el; a.u = .05; a.v = .5; a.s = rand(3, 5); }
      jobs.push(j);
    };
    const finish = (j, i) => {
      if (j.typed) j.ns.forEach(o => { o.n.data = o.t; o.c.remove(); o.r.remove(); });
      j.box.classList.remove('on');
      setTimeout(() => j.box.remove(), 400);
      if (j.agent) j.agent.job = null;
      jobs.splice(i, 1);
    };

    const io = new IntersectionObserver(entries => {
      entries.filter(e => e.isIntersecting).forEach((e, i) => { io.unobserve(e.target); start(e.target, Math.min(i * 90, 600)); });
    }, { threshold: .15 });
    document.querySelectorAll(TEXT + ',' + BOX).forEach(el => { if (typed(el)) el.classList.add('ac-pend'); io.observe(el); });

    let last = performance.now(), lastBusy = 0;
    const tick = now => {
            const dt = Math.min(.05, (now - last) / 1000); last = now;
      if (jobs.length) lastBusy = now;
      layer.classList.toggle('idle', now - lastBusy > 700);

      const rects = jobs.map(j => j.el.getBoundingClientRect());   // read first, write after (one layout per frame)
      for (let i = jobs.length - 1; i >= 0; i--) {
        const j = jobs[i], r = rects[i], t = now - j.t0 - j.delay;
        if (!j.el.isConnected || t >= Math.max(240, 120 + j.dur) + 220) { finish(j, i); continue; }
        if (t < 0) continue;
        const d = ease(clamp(t / 240, 0, 1));
        j.box.classList.add('on');
        j.box.style.transform = `translate3d(${r.left}px,${r.top}px,0)`;
        if (d < 1 || !j.full) {
          j.box.style.width = r.width * d + 'px'; j.box.style.height = r.height * d + 'px';
          j.box.dataset.s = `${Math.round(r.width * d)} × ${Math.round(r.height * d)}`; j.full = d === 1;
        }
        if (j.typed) {
          j.p = clamp((t - 120) / j.dur, 0, 1);
          const n = Math.floor(j.p * j.len);
          if (n !== j.n) {
            j.n = n; let k = n, act = false;
            for (const o of j.ns) {
              const m = Math.min(k, o.t.length); k -= m;
              o.n.data = o.t.slice(0, m); o.r.textContent = o.t.slice(m);
              o.c.style.display = !act && m < o.t.length ? '' : 'none';
              if (m < o.t.length) act = true;
            }
          }
        }
      }

      for (const a of agents) {
        if (a.job) { a.moving = true; if (a.job.typed) { a.u = .05 + .9 * a.job.p; a.v = .5; } }
        const r = a.t && a.t.isConnected ? a.t.getBoundingClientRect() : { left: 0, top: 0, width: innerWidth, height: innerHeight };
        if (a.t && !a.job && (r.bottom < 0 || r.top > innerHeight)) { goal(a); continue; }
        const gx = r.left + a.u * r.width, gy = r.top + a.v * r.height;
        if (a.moving) {
          const k = 1 - Math.exp(-dt * a.s);
          a.x += (gx - a.x) * k + Math.sin(now / 300 + a.s) * .15;
          a.y += (gy - a.y) * k + Math.cos(now / 340 + a.s) * .15;
          if (!a.job && Math.hypot(gx - a.x, gy - a.y) < 4) { a.moving = false; a.wait = rand(700, 2200); }
        } else {
          a.x = gx; a.y = gy;
          if ((a.wait -= dt * 1000) <= 0) goal(a);
        }
        a.el.style.transform = `translate3d(${a.x}px,${a.y}px,0)`;
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
}
