(function(){
  const canvas = document.getElementById('bgNet');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  const colors = {
    light: { dot: 'rgba(55,97,125,0.82)', link: '55,97,125', signal: '38,92,129', alpha: 0.34 },
    dark: { dot: 'rgba(179,205,224,0.75)', link: '151,190,218', signal: '209,231,247', alpha: 0.28 }
  };
  const frameInterval = 1000 / 30;
  const pointer = { x: 0, y: 0, active: false };
  let width = 1;
  let height = 1;
  let points = [];
  let links = [];
  let signals = [];
  let nextSignal = 0.4;
  let frameId = null;
  let previousTime = null;
  let lastDrawTime = null;

  function createPoint(){
    const angle = Math.random() * Math.PI * 2;
    const speed = 3 + Math.random() * 6;
    return {
      x: Math.random() * width,
      y: Math.random() * height,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      offsetX: 0,
      offsetY: 0,
      proximity: 0
    };
  }

  function position(point){
    return { x: point.x + point.offsetX, y: point.y + point.offsetY };
  }

  function draw(){
    const palette = document.documentElement.dataset.theme === 'dark' ? colors.dark : colors.light;
    const linkDistance = Math.min(145, Math.max(95, width / 4));
    const linkDistanceSquared = linkDistance * linkDistance;
    ctx.clearRect(0, 0, width, height);
    ctx.lineWidth = 1;
    links = [];
    const rendered = points.map(position);

    for (let i = 0; i < points.length; i++){
      for (let j = i + 1; j < points.length; j++){
        const from = rendered[i];
        const to = rendered[j];
        const dx = from.x - to.x;
        const dy = from.y - to.y;
        const distanceSquared = dx * dx + dy * dy;
        if (distanceSquared >= linkDistanceSquared) continue;
        const distance = Math.sqrt(distanceSquared);
        const proximity = Math.max(points[i].proximity, points[j].proximity);
        const alpha = (palette.alpha + proximity * 0.1) * (1 - distance / linkDistance);
        if (distance > 35 && distance < linkDistance * 0.85) links.push([i, j]);
        ctx.strokeStyle = `rgba(${palette.link},${alpha})`;
        ctx.beginPath();
        ctx.moveTo(from.x, from.y);
        ctx.lineTo(to.x, to.y);
        ctx.stroke();
      }
    }

    ctx.fillStyle = palette.dot;
    for (let i = 0; i < points.length; i++){
      const point = points[i];
      const p = rendered[i];
      ctx.beginPath();
      ctx.arc(p.x, p.y, 1.6 + point.proximity * 0.35, 0, Math.PI * 2);
      ctx.fill();
    }

    if (reducedMotion.matches) return;
    for (const signal of signals){
      const from = rendered[signal.from];
      const to = rendered[signal.to];
      const dx = to.x - from.x;
      const dy = to.y - from.y;
      const distance = Math.hypot(dx, dy);
      if (distance >= linkDistance || distance < 1) continue;
      const progress = signal.elapsed / signal.duration;
      const fade = Math.max(0, Math.min(1, progress * 8, (1 - progress) * 8));
      const tail = Math.max(0, progress - 12 / distance);
      const x = from.x + dx * progress;
      const y = from.y + dy * progress;
      const tailX = from.x + dx * tail;
      const tailY = from.y + dy * tail;
      const gradient = ctx.createLinearGradient(tailX, tailY, x, y);
      gradient.addColorStop(0, `rgba(${palette.signal},0)`);
      gradient.addColorStop(1, `rgba(${palette.signal},${fade * 0.75})`);
      ctx.strokeStyle = gradient;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(tailX, tailY);
      ctx.lineTo(x, y);
      ctx.stroke();
      ctx.fillStyle = `rgba(${palette.signal},${fade * 0.14})`;
      ctx.beginPath();
      ctx.arc(x, y, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(${palette.signal},${fade})`;
      ctx.beginPath();
      ctx.arc(x, y, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function advanceSignals(dt){
    for (const signal of signals) signal.elapsed += dt;
    signals = signals.filter(signal => signal.elapsed < signal.duration);
    nextSignal -= dt;
    if (nextSignal > 0 || signals.length >= 4) return;
    nextSignal = 1.1 + Math.random() * 0.65;
    const available = links.filter(([from, to]) => !signals.some(signal =>
      (signal.from === from && signal.to === to) || (signal.from === to && signal.to === from)));
    if (!available.length) return;
    const pair = available[Math.floor(Math.random() * available.length)];
    const reverse = Math.random() > 0.5;
    signals.push({
      from: pair[reverse ? 1 : 0],
      to: pair[reverse ? 0 : 1],
      elapsed: 0,
      duration: 1.8 + Math.random() * 1.2
    });
  }

  function stop(){
    if (frameId !== null) cancelAnimationFrame(frameId);
    frameId = null;
    previousTime = null;
    lastDrawTime = null;
  }

  function tick(now){
    frameId = null;
    if (document.hidden || reducedMotion.matches){
      previousTime = null;
      lastDrawTime = null;
      return;
    }

    if (lastDrawTime !== null && now - lastDrawTime < frameInterval - 0.5){
      frameId = requestAnimationFrame(tick);
      return;
    }

    const dt = previousTime === null ? 0 : Math.min(0.05, Math.max(0, (now - previousTime) / 1000));
    previousTime = now;
    lastDrawTime = now;
    const blend = 1 - Math.exp(-dt * 6);
    for (const point of points){
      point.x += point.vx * dt;
      point.y += point.vy * dt;
      if (point.x <= 0){
        point.x = 0;
        point.vx = Math.abs(point.vx);
      } else if (point.x >= width){
        point.x = width;
        point.vx = -Math.abs(point.vx);
      }
      if (point.y <= 0){
        point.y = 0;
        point.vy = Math.abs(point.vy);
      } else if (point.y >= height){
        point.y = height;
        point.vy = -Math.abs(point.vy);
      }

      const dx = pointer.x - point.x;
      const dy = pointer.y - point.y;
      const distance = Math.hypot(dx, dy);
      const proximity = pointer.active ? Math.max(0, 1 - distance / 180) : 0;
      const pull = proximity * 8 / Math.max(1, distance);
      point.offsetX += (dx * pull - point.offsetX) * blend;
      point.offsetY += (dy * pull - point.offsetY) * blend;
      point.proximity += (proximity - point.proximity) * blend;
    }

    advanceSignals(dt);
    draw();
    frameId = requestAnimationFrame(tick);
  }

  function syncAnimation(){
    stop();
    if (document.hidden || reducedMotion.matches || !finePointer.matches){
      pointer.active = false;
      for (const point of points){
        point.offsetX = 0;
        point.offsetY = 0;
        point.proximity = 0;
      }
    }
    if (reducedMotion.matches) signals = [];
    if (document.hidden) return;
    draw();
    if (!reducedMotion.matches) frameId = requestAnimationFrame(tick);
  }

  function resize(){
    const oldWidth = width;
    const oldHeight = height;
    width = Math.max(1, window.innerWidth);
    height = Math.max(1, window.innerHeight);
    const dpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    points.forEach((point) => {
      point.x = point.x / oldWidth * width;
      point.y = point.y / oldHeight * height;
      point.offsetX = 0;
      point.offsetY = 0;
      point.proximity = 0;
    });
    const count = Math.min(70, Math.max(26, Math.floor(width * height / 24000)));
    points = points.slice(0, count);
    while (points.length < count) points.push(createPoint());
    signals = [];
    nextSignal = 0.4;
    pointer.active = false;
    syncAnimation();
  }

  const themeObserver = new MutationObserver(() => {
    if (!document.hidden) draw();
  });
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  document.addEventListener('visibilitychange', syncAnimation);
  window.addEventListener('resize', resize);
  window.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse' || !finePointer.matches || reducedMotion.matches || document.hidden){
      pointer.active = false;
      return;
    }
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    pointer.active = true;
  }, { passive: true });
  window.addEventListener('pointerout', event => {
    if (!event.relatedTarget) pointer.active = false;
  }, { passive: true });
  window.addEventListener('pointercancel', () => { pointer.active = false; }, { passive: true });
  window.addEventListener('blur', () => { pointer.active = false; });
  for (const query of [reducedMotion, finePointer]){
    if (query.addEventListener){
      query.addEventListener('change', syncAnimation);
    } else {
      query.addListener(syncAnimation);
    }
  }

  resize();
})();
