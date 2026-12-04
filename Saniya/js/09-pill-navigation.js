// ===== Clean Pastel Scribble Navigation =====

(() => {
  const nav = document.querySelector(".desktop-nav.pill-nav");
  if (!nav) return;

  const links = [...nav.querySelectorAll("a")];
  if (!links.length) return;

  const colors = [
    "#C5A7FF", // Lavender
    "#91DCC2", // Mint
    "#FFB99F", // Peach
    "#91C9FF", // Sky blue
    "#F3A8CF", // Pink
    "#E9D17C"  // Butter yellow
  ];

  const svgNS = "http://www.w3.org/2000/svg";

  const oldSvg = nav.querySelector(".scribble-svg");
  if (oldSvg) oldSvg.remove();

  const svg = document.createElementNS(svgNS, "svg");
  svg.classList.add("scribble-svg");

  const path = document.createElementNS(svgNS, "path");
  path.classList.add("scribble-path");

  svg.appendChild(path);
  nav.appendChild(svg);

  let activeLink =
    links.find(link => link.classList.contains("active")) || links[0];

  let previousLink = null;
  let animationFrame;

  function getLinkPosition(link) {
    const navRect = nav.getBoundingClientRect();
    const rect = link.getBoundingClientRect();

    return {
      left: rect.left - navRect.left,
      right: rect.right - navRect.left,
      centerX: rect.left - navRect.left + rect.width / 2,
      centerY: rect.top - navRect.top + rect.height / 2,
      width: rect.width
    };
  }

  function drawScribble(target, from = null) {
    const pos = getLinkPosition(target);

    const rx = pos.width / 2 + 11;
    const ry = 18;

    const cx = pos.centerX;
    const cy = pos.centerY;

    const movingRight = !from || pos.centerX >= from.centerX;

    const startX = movingRight ? cx - rx : cx + rx;
    const startY = cy + 2;

    let d = "";

    // Connect the previous item to the new item.
    if (from) {
      const sourceX = movingRight ? from.right + 9 : from.left - 9;
      const sourceY = from.centerY;

      const middleX = (sourceX + startX) / 2;

      d += `
        M ${sourceX} ${sourceY}
        C ${middleX} ${sourceY},
          ${middleX} ${startY},
          ${startX} ${startY}
      `;
    } else {
      d += `M ${startX} ${startY}`;
    }

    // Thin, hand-drawn oval around the label.
    if (movingRight) {
      d += `
        C ${cx - rx} ${cy - ry * 1.15},
          ${cx - rx * 0.55} ${cy - ry},
          ${cx} ${cy - ry}

        C ${cx + rx * 0.8} ${cy - ry},
          ${cx + rx} ${cy - ry * 0.45},
          ${cx + rx} ${cy}

        C ${cx + rx} ${cy + ry * 0.75},
          ${cx + rx * 0.35} ${cy + ry},
          ${cx} ${cy + ry}

        C ${cx - rx * 0.8} ${cy + ry},
          ${cx - rx} ${cy + ry * 0.55},
          ${startX} ${startY}
      `;
    } else {
      d += `
        C ${cx + rx} ${cy - ry * 1.15},
          ${cx + rx * 0.55} ${cy - ry},
          ${cx} ${cy - ry}

        C ${cx - rx * 0.8} ${cy - ry},
          ${cx - rx} ${cy - ry * 0.45},
          ${cx - rx} ${cy}

        C ${cx - rx} ${cy + ry * 0.75},
          ${cx - rx * 0.35} ${cy + ry},
          ${cx} ${cy + ry}

        C ${cx + rx * 0.8} ${cy + ry},
          ${cx + rx} ${cy + ry * 0.55},
          ${startX} ${startY}
      `;
    }

    path.style.stroke = colors[links.indexOf(target) % colors.length];
    path.setAttribute("d", d.trim());

    const length = path.getTotalLength();

    cancelAnimationFrame(animationFrame);

    path.style.transition = "none";
    path.style.strokeDasharray = length;
    path.style.strokeDashoffset = length;

    path.getBoundingClientRect();

    animationFrame = requestAnimationFrame(() => {
      path.style.transition = "stroke-dashoffset 550ms ease-in-out";
      path.style.strokeDashoffset = "0";
    });
  }

  function getPosition(link) {
    return getLinkPosition(link);
  }

  links.forEach(link => {
    link.addEventListener("mouseenter", () => {
      const from = previousLink ? getPosition(previousLink) : null;

      drawScribble(link, from);
      previousLink = link;
    });

    link.addEventListener("click", () => {
      activeLink = link;
    });
  });

  nav.addEventListener("mouseleave", () => {
    previousLink = null;
    drawScribble(activeLink);
  });

  function resizeScribble() {
    if (!nav.matches(":hover")) {
      drawScribble(activeLink);
    }
  }

  window.addEventListener("resize", resizeScribble);

  // Initial active item
  drawScribble(activeLink);
})();
