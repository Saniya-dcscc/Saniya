// ===== Continuous Pastel Scribble Navigation (hand-drawn trail) =====

(() => {
  const nav = document.querySelector(".desktop-nav.pill-nav");
  if (!nav) return;

  const links = [...nav.querySelectorAll("a")];
  if (!links.length) return;

  const colors = [
    "#C5A7FF", // About - Lavender
    "#91DCC2", // Skills - Mint
    "#FFB99F", // Experience - Peach
    "#91C9FF", // Projects - Sky
    "#F3A8CF", // Journey - Pink
    "#E9D17C"  // Contact - Butter
  ];

  const NS = "http://www.w3.org/2000/svg";
  const DRAW_MS = 650;     // pen speed: connector + loop
  const ERASE_MS = 700;    // how fast old strokes vanish behind the pen
  const CLEAR_AFTER = 1200; // wipe the trail this long after the pointer leaves the nav

  nav.querySelector(".scribble-svg")?.remove();

  const svg = document.createElementNS(NS, "svg");
  svg.classList.add("scribble-svg");
  nav.appendChild(svg);

  let lastIndex = -1;
  let prev = null;
  let idleTimer = null;
  let resizeTimer = null;

  const ease = t => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

  // Runs fn(0..1) over ms. A new tween on the same path + key (a = tail, b = head) replaces the old one.
  function tween(p, key, ms, delay, fn, done) {
    const id = (p["_" + key] = {});
    const t0 = performance.now() + delay;
    const step = now => {
      if (p["_" + key] !== id) return;
      const t = Math.min(1, Math.max(0, (now - t0) / ms));
      fn(ease(t));
      if (t < 1) requestAnimationFrame(step);
      else if (done) done();
    };
    requestAnimationFrame(step);
  }

  // Show only the stretch of the stroke between the tail (p.a) and the head (p.b).
  function paint(p) {
    const visible = p.b - p.a;
    p.style.strokeDasharray = `${Math.max(visible, 0)} ${p.len * 2}`;
    p.style.strokeDashoffset = -p.a;
    p.style.opacity = visible > 0.5 ? 1 : 0;
  }

  function erase(p, to, ms, delay, done) {
    const from = p.a;
    tween(p, "a", ms, delay, t => {
      p.a = from + (to - from) * t;
      paint(p);
    }, done);
  }

  // Loop size comes from the font size, like the reference: wide and generous, sitting a little low.
  function shape(link) {
    const navRect = nav.getBoundingClientRect();
    const rect = link.getBoundingClientRect();
    const fs = parseFloat(getComputedStyle(link).fontSize);

    const x = rect.left - navRect.left + rect.width / 2;
    const y = rect.top - navRect.top + rect.height / 2 + fs * 0.3;
    const rx = rect.width / 2 + fs * 1.2;
    const ry = fs * 1.1;

    return {
      x, y, rx, ry,
      sx: x - rx * 0.92, sy: y + ry * 0.1,   // loop starts: lower left
      ex: x - rx * 0.7,  ey: y - ry * 0.88   // loop ends: upper left, crossing its own start
    };
  }

  // One imperfect, overlapping hand-drawn loop (clockwise).
  function loop({ x, y, rx, ry }) {
    return `
      C ${x - rx * 1.02} ${y - ry * 0.6}, ${x - rx * 0.5} ${y - ry * 1.05}, ${x + rx * 0.02} ${y - ry}
      C ${x + rx * 0.6} ${y - ry * 0.96}, ${x + rx * 1.04} ${y - ry * 0.5}, ${x + rx} ${y + ry * 0.05}
      C ${x + rx * 0.98} ${y + ry * 0.7}, ${x + rx * 0.5} ${y + ry * 1.05}, ${x - rx * 0.05} ${y + ry}
      C ${x - rx * 0.7} ${y + ry * 0.95}, ${x - rx * 1.06} ${y + ry * 0.45}, ${x - rx} ${y - ry * 0.1}
      C ${x - rx * 0.98} ${y - ry * 0.45}, ${x - rx * 0.9} ${y - ry * 0.75}, ${x - rx * 0.7} ${y - ry * 0.88}
    `;
  }

  function drawNext(link, index) {
    const s = shape(link);
    let d, conn = 0;

    if (prev) {
      // The pen leaves the last loop and swoops across to the next word.
      const dx = (s.sx - prev.ex) * 0.3;
      d = `M ${prev.ex} ${prev.ey}
           C ${prev.ex + dx} ${prev.ey + s.ry * 0.9}, ${s.sx - dx} ${s.sy - s.ry * 0.7}, ${s.sx} ${s.sy}
           ${loop(s)}`;
      conn = Math.hypot(s.sx - prev.ex, s.sy - prev.ey) * 1.1;
    } else {
      d = `M ${s.sx} ${s.sy} ${loop(s)}`;
    }

    // Older strokes erase from their tail while the new one is drawn.
    [...svg.children].forEach(old => erase(old, old.len, ERASE_MS, 120, () => old.remove()));

    const path = document.createElementNS(NS, "path");
    path.classList.add("scribble-path");
    path.setAttribute("d", d.replace(/\s+/g, " ").trim());
    path.style.stroke = colors[index % colors.length];
    svg.appendChild(path);

    path.len = path.getTotalLength();
    path.a = 0;
    path.b = 0;
    paint(path);

    tween(path, "b", DRAW_MS, 0, t => {
      path.b = path.len * t;
      paint(path);
    });

    // Once drawn, the long connector fades back so only the loop (and a short tail) stays.
    if (conn) erase(path, conn * 0.8, 500, DRAW_MS + 250);

    return s;
  }

  function clearTrail() {
    [...svg.children].forEach(p => erase(p, p.len, ERASE_MS, 0, () => p.remove()));
    prev = null;
    lastIndex = -1;
  }

  links.forEach((link, index) => {
    link.addEventListener("mouseenter", () => {
      clearTimeout(idleTimer);
      if (index === lastIndex) return;
      prev = drawNext(link, index);
      lastIndex = index;
    });
  });

  nav.addEventListener("mouseenter", () => clearTimeout(idleTimer));
  nav.addEventListener("mouseleave", () => {
    idleTimer = setTimeout(clearTrail, CLEAR_AFTER);
  });

  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      svg.replaceChildren();
      prev = null;
      lastIndex = -1;
    }, 150);
  });
})();
