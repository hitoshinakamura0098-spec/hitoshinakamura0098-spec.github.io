(function(){
  const root = document.documentElement;
  if (root.dataset.gibiEffectsReady) return;

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  let frameId = null;
  let pending = null;
  let activeHero = null;
  let activeCard = null;

  const heroProperties = ['--fx-hero-x', '--fx-hero-y', '--fx-hero-shift-x', '--fx-hero-shift-y', '--fx-hero-active'];
  const cardProperties = ['--fx-card-x', '--fx-card-y'];

  function clearProperties(element, properties){
    if (element) properties.forEach(property => element.style.removeProperty(property));
  }

  function reset(){
    if (frameId !== null) cancelAnimationFrame(frameId);
    frameId = null;
    pending = null;
    clearProperties(activeHero, heroProperties);
    clearProperties(activeCard, cardProperties);
    activeHero = null;
    activeCard = null;
  }

  function enabled(){
    return !document.hidden && !reducedMotion.matches && finePointer.matches;
  }

  function renderPointer(){
    frameId = null;
    if (!enabled() || !pending || !pending.target.isConnected){
      reset();
      return;
    }
    const { x, y, target } = pending;
    pending = null;
    const hero = target.closest('.home-showcase-hero');
    const card = target.closest('.feature-card,.home-core-card');

    if (hero !== activeHero) clearProperties(activeHero, heroProperties);
    if (card !== activeCard) clearProperties(activeCard, cardProperties);
    activeHero = hero;
    activeCard = card;

    if (hero){
      const rect = hero.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0){
        const px = Math.max(0, Math.min(1, (x - rect.left) / rect.width));
        const py = Math.max(0, Math.min(1, (y - rect.top) / rect.height));
        hero.style.setProperty('--fx-hero-x', `${(px * 100).toFixed(2)}%`);
        hero.style.setProperty('--fx-hero-y', `${(py * 100).toFixed(2)}%`);
        hero.style.setProperty('--fx-hero-shift-x', `${((px - .5) * 10).toFixed(2)}px`);
        hero.style.setProperty('--fx-hero-shift-y', `${((py - .5) * 8).toFixed(2)}px`);
        hero.style.setProperty('--fx-hero-active', '1');
      }
    }

    if (card){
      const rect = card.getBoundingClientRect();
      card.style.setProperty('--fx-card-x', `${(x - rect.left).toFixed(1)}px`);
      card.style.setProperty('--fx-card-y', `${(y - rect.top).toFixed(1)}px`);
    }
  }

  document.addEventListener('pointermove', event => {
    if (!enabled() || event.pointerType !== 'mouse' || !(event.target instanceof Element)) return;
    pending = { x: event.clientX, y: event.clientY, target: event.target };
    if (frameId === null) frameId = requestAnimationFrame(renderPointer);
  }, { passive: true });

  document.addEventListener('pointerout', event => {
    if (!event.relatedTarget) reset();
  }, { passive: true });
  document.addEventListener('visibilitychange', reset);
  window.addEventListener('blur', reset);
  window.addEventListener('scroll', reset, { passive: true });
  window.addEventListener('resize', reset, { passive: true });
  window.addEventListener('pagehide', reset);

  for (const preference of [reducedMotion, finePointer]){
    if (preference.addEventListener) preference.addEventListener('change', reset);
    else preference.addListener(reset);
  }

  const main = document.getElementById('appMain');
  if (main) new MutationObserver(reset).observe(main, { childList: true });
  root.dataset.gibiEffectsReady = 'true';
})();
