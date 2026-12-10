(() => {
  const timers = new Set();
  const later = (fn, ms) => { const id = setTimeout(() => { timers.delete(id); fn(); }, ms); timers.add(id); return id; };
  const root = document.documentElement;
  const motion = matchMedia('(prefers-reduced-motion: no-preference)');
  root.classList.add('booting');
  const viewport = window.visualViewport;
  const syncViewport = () => {
    root.style.setProperty('--boot-width', (viewport?.width || innerWidth) + 'px');
    root.style.setProperty('--boot-height', (viewport?.height || innerHeight) + 'px');
    root.style.setProperty('--boot-top', (viewport?.offsetTop || 0) + 'px');
    root.style.setProperty('--boot-left', (viewport?.offsetLeft || 0) + 'px');
  };
  const cleanup = () => {
    window.removeEventListener('resize', syncViewport);
    viewport?.removeEventListener('resize', syncViewport);
    viewport?.removeEventListener('scroll', syncViewport);
    for (const key of ['width', 'height', 'top', 'left']) root.style.removeProperty('--boot-' + key);
  };
  syncViewport();
  window.addEventListener('resize', syncViewport, { passive: true });
  viewport?.addEventListener('resize', syncViewport, { passive: true });
  viewport?.addEventListener('scroll', syncViewport, { passive: true });
  document.addEventListener('astro:before-swap', () => {
    for (const id of timers) clearTimeout(id);
    cleanup();
  }, { once: true });

  window.finishPortfolioBoot = () => {
    if (!root.classList.contains('booting') || root.classList.contains('boot-ready')) return;
    clearTimeout(deadline);
    const count = document.querySelector('.boot-count');
    if (count) count.textContent = '100%';
    root.classList.add('boot-ready');
    later(() => {
      root.classList.replace('booting', 'boot-out');
      if (motion.matches) {
        root.classList.add('hero-entering');
        later(() => root.classList.remove('hero-entering'), 930);
      }
      later(() => { root.classList.remove('boot-out'); cleanup(); }, motion.matches ? 310 : 0);
    }, 160);
  };

  const deadline = later(window.finishPortfolioBoot, 2100);
})();
