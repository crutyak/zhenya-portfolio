(() => {
  const lifecycle = new AbortController();
  const { signal } = lifecycle;
  const root = document.documentElement;
  document.addEventListener('astro:before-swap', () => { lifecycle.abort(); }, { once: true });
  const motion = matchMedia('(prefers-reduced-motion: no-preference)');
  const laptop = document.querySelector('[data-laptop]');
  const laptopTrack = laptop?.closest('[data-laptop-track]');
  const syncLaptopLayout = () => root.classList.toggle('has-laptop-scroll', Boolean(laptopTrack) && motion.matches);
  syncLaptopLayout();
  motion.addEventListener('change', syncLaptopLayout, { signal });

  if (root.classList.contains('booting')) {
    const count = document.querySelector('.boot-count');
    const images = [...document.querySelectorAll('[data-boot-critical], .boot-symbols img')];
    let start;
    let ready = false;
    Promise.allSettled(images.map(image => image.decode())).then(() => { ready = true; });

    function tick(now) {
      if (signal.aborted || !root.classList.contains('booting') || root.classList.contains('boot-ready')) return;
      start ??= now;
      const elapsed = now - start;
      const progress = Math.floor(Math.max(0, elapsed - 70) / 10.6);
      count.textContent = Math.min(99, progress) + '%';
      if (ready && elapsed >= 1140) window.finishPortfolioBoot();
      else requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  if ('IntersectionObserver' in window && motion.matches) {
    const observer = new IntersectionObserver(entries => {
      for (const { isIntersecting, target } of entries) {
        if (!isIntersecting) continue;
        target.classList.remove('fx-pending');
        target.classList.add('fx-enter');
        observer.unobserve(target);
      }
    });
    signal.addEventListener('abort', () => observer.disconnect(), { once: true });
    for (const target of document.querySelectorAll('[data-enter]')) {
      const bounds = target.getBoundingClientRect();
      if (bounds.top >= innerHeight) target.classList.add('fx-pending');
      if (bounds.bottom > 0) observer.observe(target);
    }
    motion.addEventListener('change', () => {
      if (motion.matches) return;
      observer.disconnect();
      document.querySelectorAll('.fx-pending').forEach(el => el.classList.remove('fx-pending'));
    }, { once: true, signal });
  }

  if ('IntersectionObserver' in window) {
    const loopObserver = new IntersectionObserver(entries => {
      for (const entry of entries) entry.target.classList.toggle('is-in-view', entry.isIntersecting);
    });
    signal.addEventListener('abort', () => loopObserver.disconnect(), { once: true });
    document.querySelectorAll('[data-loop], .hero-symbols, [data-laptop]').forEach(el => loopObserver.observe(el));
  }

  if (laptop && laptopTrack) {
    const scene = laptopTrack.closest('.stage-scene');
    const stage = scene.parentElement;
    // Corner coordinates on the original 1311 × 1122 artwork.
    const leftHinge = [250, 682];
    const rightHinge = [1118, 749];
    const coverFace = [[22, 944], [953, 1019], rightHinge, leftHinge];
    const screenFace = [[292, 92], [1169, 123], rightHinge, leftHinge];

    // Projects a unit square onto a quadrilateral, including its perspective.
    function squareToFace([[x0, y0], [x1, y1], [x2, y2], [x3, y3]]) {
      const dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3;
      const dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3;
      const determinant = dx1 * dy2 - dx2 * dy1;
      const g = (dx3 * dy2 - dx2 * dy3) / determinant;
      const h = (dx1 * dy3 - dx3 * dy1) / determinant;
      return [
        [x1 - x0 + g * x1, x3 - x0 + h * x3, x0],
        [y1 - y0 + g * y1, y3 - y0 + h * y3, y0],
        [g, h, 1],
      ];
    }

    function inverse([[a, b, c], [d, e, f], [g, h, i]]) {
      const determinant = a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g);
      return [
        [e * i - f * h, c * h - b * i, b * f - c * e],
        [f * g - d * i, a * i - c * g, c * d - a * f],
        [d * h - e * g, b * g - a * h, a * e - b * d],
      ].map(row => row.map(value => value / determinant));
    }

    const textureFromCover = inverse(squareToFace(coverFace));
    const textureFromScreen = inverse(squareToFace(screenFace));

    function projectLid(progress, scale) {
      // The free edge travels on an arc about the hinge. Its apparent depth
      // changes during the turn, so the cover narrows as it recedes.
      const angle = progress * Math.PI / 2;
      const cosine = Math.cos(angle);
      const sine = Math.sin(angle);
      const depth = 1 - .16 * Math.sin(2 * angle);
      const slope = (rightHinge[1] - leftHinge[1]) / (rightHinge[0] - leftHinge[0]);
      const edgeAngle = Math.atan2(280, 610);
      const showsCover = angle <= edgeAngle;
      const edgeDistance = showsCover
        ? Math.max(.001, Math.sin(edgeAngle - angle) / Math.sin(edgeAngle))
        : Math.max(.001, Math.sin(angle - edgeAngle) / Math.cos(edgeAngle));
      const freeEdge = [leftHinge, rightHinge].map(([x, y], side) => {
        const [faceX, faceY] = (showsCover ? coverFace : screenFace)[side];
        const horizontal = ((coverFace[side][0] - x) * cosine + (screenFace[side][0] - x) * sine) / depth;
        const normal = (faceY - y - slope * (faceX - x)) * edgeDistance / depth;
        return [x + horizontal, y + horizontal * slope + normal];
      });
      const destination = squareToFace([...freeEdge, rightHinge, leftHinge]);
      const sourceInverse = showsCover ? textureFromCover : textureFromScreen;
      const [[a, b, c], [d, e, f], [g, h, i]] = destination.map(row =>
        row.map((_, column) => row.reduce((sum, value, k) => sum + value * sourceInverse[k][column], 0)));
      const values = [a, d, 0, g / scale, b, e, 0, h / scale, 0, 0, 1, 0, c * scale, f * scale, 0, i];
      return { showsCover, transform: values.every(Number.isFinite) ? `matrix3d(${values.join(',')})` : 'none' };
    }

    let frame = 0;
    const syncLaptop = () => {
      frame = 0;
      if (signal.aborted) return;
      if (!motion.matches) {
        laptop.classList.remove('is-scrubbable', 'is-closed');
        return;
      }
      const stageBounds = stage.getBoundingClientRect();
      const runway = stageBounds.height - scene.getBoundingClientRect().height;
      const width = laptop.getBoundingClientRect().width;
      if (!width || runway <= 0) return;
      const pinTop = Number.parseFloat(getComputedStyle(scene).top);
      // Scroll positions can round to a different device pixel than the sticky inset.
      const distance = pinTop - stageBounds.top;
      const progress = distance <= .5 ? 0 : distance >= runway - .5 ? 1 : distance / runway;
      const { showsCover, transform } = projectLid(progress, width / 1311);
      laptop.style.setProperty('--lid-transform', transform);
      laptop.style.setProperty('--cover-visibility', showsCover ? 'visible' : 'hidden');
      laptop.style.setProperty('--lid-visibility', showsCover ? 'hidden' : 'visible');
      laptop.classList.toggle('is-closed', progress === 0);
      laptop.classList.add('is-scrubbable');
    };
    const requestLaptopFrame = () => {
      if (!frame) frame = requestAnimationFrame(syncLaptop);
    };
    window.addEventListener('scroll', requestLaptopFrame, { passive: true, signal });
    window.addEventListener('resize', requestLaptopFrame, { signal });
    motion.addEventListener('change', requestLaptopFrame, { signal });
    syncLaptop();
  }

  const star = document.querySelector('.about-star');
  if (star) {
    let scrollFrame = 0;
    const syncStar = () => {
      scrollFrame = 0;
      if (signal.aborted) return;
      if (motion.matches) star.style.setProperty('--scroll-angle', (-star.closest('.frame').getBoundingClientRect().top * .135) + 'deg');
    };
    window.addEventListener('scroll', () => {
      if (!scrollFrame) scrollFrame = requestAnimationFrame(syncStar);
    }, { passive: true, signal });
    syncStar();
  }

  const panels = document.querySelectorAll('[data-window]');
  for (const panel of panels) {
    const grip = panel.querySelector('[data-window-grip]');
    const stage = panel.closest('.hero-stage');
    const originX = Number(panel.style.getPropertyValue('--x'));
    const originY = Number(panel.style.getPropertyValue('--y'));
    let x = 0;
    let y = 0;
    let drag;
    const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
    const position = (nextX, nextY) => {
      const area = stage.getBoundingClientRect();
      const bounds = panel.getBoundingClientRect();
      const scale = area.width / 1440;
      if (!scale) return;
      x = clamp(nextX, -originX, (area.width - bounds.width) / scale - originX);
      y = clamp(nextY, 112 - originY, (area.height - bounds.height) / scale - originY);
      panel.style.setProperty('--window-x', String(x));
      panel.style.setProperty('--window-y', String(y));
    };

    grip.addEventListener('pointerdown', event => {
      if (event.button !== 0 || drag) return;
      drag = { id: event.pointerId, pointerX: event.clientX, pointerY: event.clientY,
        x, y, scale: stage.getBoundingClientRect().width / 1440 };
      grip.setPointerCapture(event.pointerId);
      panels.forEach(other => other.classList.remove('is-front'));
      panel.classList.add('is-moving', 'is-placed', 'is-front');
    });
    grip.addEventListener('pointermove', event => {
      if (drag?.id !== event.pointerId || !drag.scale) return;
      position(drag.x + (event.clientX - drag.pointerX) / drag.scale,
        drag.y + (event.clientY - drag.pointerY) / drag.scale);
    });
    for (const type of ['lostpointercapture', 'pointercancel', 'pointerup']) {
      grip.addEventListener(type, event => {
        if (drag?.id !== event.pointerId) return;
        drag = undefined;
        panel.classList.remove('is-moving');
      });
    }
    window.addEventListener('resize', () => position(x, y), { passive: true, signal });
  }

  const dialogs = document.querySelectorAll('.case-window');
  for (const dialog of dialogs) {
    if (!(dialog instanceof HTMLDialogElement) || !dialog.showModal) continue;
    let opener;
    const triggers = document.querySelectorAll('[data-case-window]');
    for (const trigger of triggers) {
      if ((trigger.getAttribute('aria-controls') || 'case-window') !== dialog.id) continue;
      trigger.addEventListener('click', event => {
        if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey ||
            event.shiftKey || event.altKey || dialog.open) return;
        event.preventDefault();
        opener = trigger;
        const bounds = trigger.getBoundingClientRect();
        dialog.style.setProperty('--from-x', Math.round((bounds.left + bounds.width / 2 - innerWidth / 2) * .32) + 'px');
        dialog.style.setProperty('--from-y', Math.round((bounds.top + bounds.height / 2 - innerHeight / 2) * .32) + 'px');
        dialog.showModal();
      });
    }
    dialog.addEventListener('click', event => {
      if (event.target.closest('a[href^="#"]')) dialog.close();
      if (event.target !== dialog) return;
      const bounds = dialog.getBoundingClientRect();
      if (event.clientX < bounds.left || event.clientX > bounds.right ||
          event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
    });
    dialog.addEventListener('close', () => opener?.focus({ preventScroll: true }));
  }

})();
