{
  // Site-wide multiplayer "agent" cursors: glide to visible elements, pause, select with a W × H box
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const TARGETS = 'h1,h2,h3,p,a,button,img,canvas,.project-card,.cert-card,.role-card';
    const COLORS = ['#a78bfa', '#f9a8d4', '#67e8f9', '#fde68a', '#86efac', '#fdba74', '#c4b5fd', '#93c5fd'];
    const rand = (a, b) => a + Math.random() * (b - a);
    const layer = document.createElement('div');
    layer.className = 'ac-layer';
    layer.setAttribute('aria-hidden', 'true');
    document.body.appendChild(layer);

    const goal = a => {
      const list = [...document.querySelectorAll(TARGETS)].filter(e => {
        const r = e.getBoundingClientRect();
        return r.width > 24 && r.height > 12 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth;
      });
      a.t = Math.random() < .8 ? list[Math.random() * list.length | 0] : null;
      a.u = rand(.15, .85); a.v = rand(.2, .8);
      a.moving = true; a.box.classList.remove('on'); a.sel = false;
    };

    const agents = Array.from({ length: innerWidth < 768 ? 4 : 8 }, (_, i) => {
      layer.insertAdjacentHTML('beforeend',
        `<div class="ac-box"></div><div class="ac" style="--c:${COLORS[i]}"></div>`);
      const a = { box: layer.children[i * 2], el: layer.children[i * 2 + 1], x: rand(0, innerWidth), y: rand(0, innerHeight), s: rand(1.1, 2.6) };
      goal(a);
      return a;
    });

    let last = performance.now();
    const tick = now => {
      const dt = Math.min(.05, (now - last) / 1000); last = now;
      for (const a of agents) {
        const r = a.t && a.t.isConnected ? a.t.getBoundingClientRect() : { left: 0, top: 0, width: innerWidth, height: innerHeight };
        if (a.t && (r.bottom < 0 || r.top > innerHeight)) { goal(a); continue; }
        const gx = r.left + a.u * r.width, gy = r.top + a.v * r.height;
        if (a.moving) {
          const k = 1 - Math.exp(-dt * a.s);
          a.x += (gx - a.x) * k + Math.sin(now / 300 + a.s) * .15;
          a.y += (gy - a.y) * k + Math.cos(now / 340 + a.s) * .15;
          if (Math.hypot(gx - a.x, gy - a.y) < 4) {
            a.moving = false; a.wait = rand(700, 2200);
            if (a.t && Math.random() < .55) {
              a.sel = true; a.box.dataset.s = `${Math.round(r.width)} × ${Math.round(r.height)}`;
              a.box.style.width = r.width + 'px'; a.box.style.height = r.height + 'px'; a.box.classList.add('on');
            }
          }
        } else {
          a.x = gx; a.y = gy;
          if ((a.wait -= dt * 1000) <= 0) goal(a);
        }
        a.el.style.transform = `translate3d(${a.x}px,${a.y}px,0)`;
        if (a.sel) a.box.style.transform = `translate3d(${r.left}px,${r.top}px,0)`;
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
}
