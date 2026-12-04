
// ===== Pastel Scribble Loop Navigation =====

const menuToggle = document.getElementById('menuToggle');
const mobileNav = document.getElementById('mobileNav');
const desktopNav = document.getElementById('desktopNav');


// ======================================
// MOBILE NAVIGATION
// ======================================

if (menuToggle && mobileNav) {

  const closeMenu = () => {
    mobileNav.classList.remove('open');
    menuToggle.classList.remove('active');

    menuToggle.setAttribute('aria-expanded', 'false');
    menuToggle.setAttribute('aria-label', 'Open navigation');
  };

  menuToggle.addEventListener('click', () => {
    const open = !mobileNav.classList.contains('open');

    mobileNav.classList.toggle('open', open);
    menuToggle.classList.toggle('active', open);

    menuToggle.setAttribute('aria-expanded', String(open));
    menuToggle.setAttribute(
      'aria-label',
      open ? 'Close navigation' : 'Open navigation'
    );
  });

  mobileNav.querySelectorAll('a').forEach(link => {
    link.addEventListener('click', closeMenu);
  });

  document.addEventListener('click', event => {
    if (
      mobileNav.classList.contains('open') &&
      !mobileNav.contains(event.target) &&
      !menuToggle.contains(event.target)
    ) {
      closeMenu();
    }
  });

  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') closeMenu();
  });
}


// ======================================
// DESKTOP SCRIBBLE LOOP NAVIGATION
// ======================================

if (desktopNav) {

  const links = [...desktopNav.querySelectorAll('a')];

  if (links.length) {

    // Create SVG animation automatically
    const svgNS = 'http://www.w3.org/2000/svg';

    const svg = document.createElementNS(svgNS, 'svg');
    svg.classList.add('scribble-svg');
    svg.setAttribute('aria-hidden', 'true');

    const path = document.createElementNS(svgNS, 'path');
    path.classList.add('scribble-path');

    svg.appendChild(path);
    desktopNav.appendChild(svg);

    let activeLink = null;
    let previousIndex = -1;
    let animationFrame = null;

    // Pastel colour for each navigation item
    const pastelColors = [
      '#C5A7FF',
      '#91DCC2',
      '#FFB99F',
      '#91C9FF',
      '#F3A8CF',
      '#E9D17C'
    ];


    // Draw the hand-drawn loop
    const createScribble = (link, previous) => {

      const navRect = desktopNav.getBoundingClientRect();
      const rect = link.getBoundingClientRect();

      const cx = rect.left - navRect.left + rect.width / 2;
      const cy = rect.top - navRect.top + rect.height / 2;

      const rx = rect.width / 2 + 15;
      const ry = rect.height / 2 + 9;

      const left = cx - rx;
      const right = cx + rx;
      const top = cy - ry;
      const bottom = cy + ry;

      let d = '';

      // Connect from the previous navigation item
      if (previous && previous !== link) {

        const prevRect = previous.getBoundingClientRect();

        const px =
          prevRect.left - navRect.left +
          prevRect.width / 2 +
          prevRect.width / 2 + 15;

        const py =
          prevRect.top - navRect.top +
          prevRect.height / 2;

        d = `
          M ${px} ${py}
          C ${px + 35} ${py - 8},
            ${left - 35} ${cy - 12},
            ${left} ${cy}
        `;

      } else {
        d = `M ${left} ${cy}`;
      }

      // Hand-drawn oval around the item
      d += `
        C ${left - 3} ${top + 2},
          ${cx - rx * 0.55} ${top - 4},
          ${cx} ${top}

        C ${cx + rx * 0.65} ${top - 3},
          ${right + 5} ${cy - ry * 0.45},
          ${right} ${cy}

        C ${right + 3} ${bottom + 3},
          ${cx + rx * 0.55} ${bottom + 4},
          ${cx} ${bottom}

        C ${cx - rx * 0.65} ${bottom + 2},
          ${left - 5} ${cy + ry * 0.45},
          ${left} ${cy}
      `;

      return d;
    };


    // Animate the scribble
    const moveScribble = (link, animate = true) => {

      if (!link) return;

      const index = links.indexOf(link);
      if (index < 0) return;

      const previous = previousIndex >= 0
        ? links[previousIndex]
        : null;

      if (animationFrame) {
        cancelAnimationFrame(animationFrame);
      }

      const color = pastelColors[index % pastelColors.length];

      path.classList.remove(
        'color-0', 'color-1', 'color-2',
        'color-3', 'color-4', 'color-5'
      );

      path.classList.add(`color-${index % 6}`);

      path.style.stroke = color;
      path.style.opacity = '1';

      const d = createScribble(
        link,
        animate ? previous : null
      );

      path.style.transition = 'none';
      path.style.strokeDasharray = 'none';
      path.style.strokeDashoffset = '0';
      path.setAttribute('d', d);

      const length = path.getTotalLength();

      if (animate) {

        path.style.strokeDasharray = `${length}`;
        path.style.strokeDashoffset = `${length}`;

        // Force browser to register the starting state
        path.getBoundingClientRect();

        animationFrame = requestAnimationFrame(() => {
          path.style.transition =
            'stroke-dashoffset 0.75s cubic-bezier(.22,1,.36,1)';

          path.style.strokeDashoffset = '0';
        });

      } else {

        path.style.strokeDasharray = 'none';
        path.style.strokeDashoffset = '0';
      }

      previousIndex = index;
    };


    // Activate a navigation link
    const activateLink = (link, animate = true) => {

      if (!link) return;

      links.forEach(item => {
        item.classList.toggle('active', item === link);
      });

      activeLink = link;

      moveScribble(link, animate);
    };


    // Hover animation
    links.forEach(link => {

      link.addEventListener('mouseenter', () => {
        moveScribble(link, true);
      });

      link.addEventListener('click', () => {
        activateLink(link, true);
      });

    });


    // Return to active item when cursor leaves
    desktopNav.addEventListener('mouseleave', () => {

      const active =
        activeLink ||
        links.find(link => link.classList.contains('active')) ||
        links[0];

      activateLink(active, true);
    });


    // Initial active navigation item
    const initial = links.find(link =>
      link.getAttribute('href') === window.location.hash
    ) || links.find(link => link.classList.contains('active'))
      || links[0];

    activateLink(initial, false);


    // Keep animation correctly positioned on resize
    window.addEventListener('resize', () => {

      const active =
        links.find(link => link.matches(':hover')) ||
        activeLink ||
        links[0];

      activateLink(active, false);
    });


    // Update active navigation while scrolling
    const sections = links
      .map(link => {
        const href = link.getAttribute('href');

        return href && href.startsWith('#')
          ? document.querySelector(href)
          : null;
      })
      .filter(Boolean);


    if ('IntersectionObserver' in window) {

      const observer = new IntersectionObserver(entries => {

        const visible = entries
          .filter(entry => entry.isIntersecting)
          .sort(
            (a, b) =>
              b.intersectionRatio - a.intersectionRatio
          )[0];

        if (visible) {

          const active = links.find(link =>
            link.getAttribute('href') ===
            `#${visible.target.id}`
          );

          if (active) {
            activeLink = active;

            links.forEach(item => {
              item.classList.toggle('active', item === active);
            });

            // Don't interrupt the animation while hovering
            if (!desktopNav.matches(':hover')) {
              moveScribble(active, true);
            }
          }
        }

      }, {
        rootMargin: '-20% 0px -65% 0px',
        threshold: [0, 0.2, 0.5]
      });

      sections.forEach(section => observer.observe(section));
    }

  }
}
