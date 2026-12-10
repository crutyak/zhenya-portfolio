(() => {
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  if (reduceMotion.matches || !('IntersectionObserver' in window)) return;
  const pieces = [...document.querySelectorAll('[data-case-piece]')];
  const observer = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      target.classList.remove('case-pending');
      observer.unobserve(target);
    }
  }, { rootMargin: '0px' });
  for (const piece of pieces) {
    if (piece.getBoundingClientRect().top < innerHeight) continue;
    piece.classList.add('case-pending');
    observer.observe(piece);
  }
  const finish = () => {
    observer.disconnect();
    for (const piece of pieces) piece.classList.remove('case-pending');
  };
  document.addEventListener('astro:before-swap', finish, { once: true });
  reduceMotion.addEventListener('change', finish, { once: true });
})();
