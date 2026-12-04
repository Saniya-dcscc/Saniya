
// ===== Continuous Pastel Scribble Navigation =====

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

  nav.querySelector(".scribble-svg")?.remove();

  const svg = document.createElementNS(NS, "svg");
  svg.classList.add("scribble-svg");
  nav.appendChild(svg);

  let lastIndex = -1;
  let previousPosition = null;
  let animationFrame = null;
  let resizeTimer = null;

  function getPosition(link) {
    const navRect = nav.getBoundingClientRect();
    const rect = link.getBoundingClientRect();

    const width = rect.width;
    const height = rect.height;

    return {
      x: rect.left - navRect.left + width / 2,
      y: rect.top - navRect.top + height / 2,
      rx: width / 2 + 10,
      ry: height / 2 + 7
    };
  }

  // An intentionally imperfect, open hand-drawn loop.
  // It starts at the upper-left and finishes at the lower-left,
  // leaving a natural exit for the connecting stroke.
  function makeLoop(p) {
    const { x, y, rx, ry } = p;

    return `
      C ${x - rx - 5} ${y - ry * 0.65},
        ${x - rx * 0.45} ${y - ry - 3},
        ${x + 2} ${y - ry}

      C ${x + rx * 0.7} ${y - ry - 2},
        ${x + rx + 5} ${y - ry * 0.4},
        ${x + rx} ${y + 1}

      C ${x + rx + 2} ${y + ry * 0.7},
        ${x + rx * 0.4} ${y + ry + 3},
        ${x - 2} ${y + ry}

      C ${x - rx * 0.7} ${y + ry + 2},
        ${x - rx - 4} ${y + ry * 0.5},
        ${x - rx} ${y + 2}
    `;
  }

  function drawNextLoop(target, from, index) {
    const current = getPosition(target);

    const direction =
      !from || current.x >= from.x ? 1 : -1;

    const startX = from
      ? (direction > 0 ? from.x - from.rx : from.x + from.rx)
      : current.x - current.rx;

    const startY = from
      ? from.y + 2
      : current.y + 2;

    const endX = direction > 0
      ? current.x - current.rx
      : current.x + current.rx;

    const endY = current.y - current.ry + 1;

    let d;

    if (!from) {
      // First loop.
      d = `
        M ${current.x - current.rx} ${current.y + 2}
        ${makeLoop(current)}
      `;
    } else {
      // Connector from the previous loop to the next word.
      const controlX = (startX + endX) / 2;

      d = `
        M ${startX} ${startY}

        C ${controlX} ${startY},
          ${controlX} ${endY},
          ${endX} ${endY}

        ${makeLoop(current)}
      `;
    }

    const path = document.createElementNS(NS, "path");
    path.classList.add("scribble-path");
    path.setAttribute("d", d.trim());
    path.style.stroke = colors[index % colors.length];

    svg.appendChild(path);

    // Animate only the newly added section.
    // Earlier loops remain visible.
    const length = path.getTotalLength();

    path.style.strokeDasharray = `${length}`;
    path.style.strokeDashoffset = `${length}`;

    path.getBoundingClientRect();

    requestAnimationFrame(() => {
      path.style.transition =
        "stroke-dashoffset 700ms cubic-bezier(.45, 0, .2, 1)";

      path.style.strokeDashoffset = "0";
    });

    return current;
  }

  function resetSequence() {
    if (animationFrame) {
      cancelAnimationFrame(animationFrame);
    }

    svg.replaceChildren();
    previousPosition = null;
    lastIndex = -1;
  }

  links.forEach((link, index) => {
    link.addEventListener("mouseenter", () => {
      if (index === lastIndex) return;

      // Going backwards starts a fresh sequence.
      if (lastIndex !== -1 && index < lastIndex) {
        resetSequence();
      }

      previousPosition = drawNextLoop(
        link,
        previousPosition,
        index
      );

      lastIndex = index;
    });
  });

  // Clear the drawing when the pointer leaves the navigation.
  nav.addEventListener("mouseleave", () => {
    resetSequence();
  });

  // Recalculate after resizing.
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(resetSequence, 150);
  });
})();
