/* Ambient starfield — subtle, slow-drifting points behind the UI.
   Violet/cyan tinted to match the HUD theme. Respects reduced-motion. */
(function () {
  const canvas = document.getElementById('starfield');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let w = 0, h = 0, dpr = Math.min(window.devicePixelRatio || 1, 2);
  let stars = [];
  const COLORS = ['167,139,250', '34,211,238', '255,255,255']; // violet, cyan, white

  function resize() {
    w = canvas.clientWidth = window.innerWidth;
    h = canvas.clientHeight = window.innerHeight;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // density scales with area; capped so it stays subtle
    const count = Math.min(150, Math.round((w * h) / 14000));
    stars = new Array(count).fill(0).map(makeStar);
  }

  function makeStar() {
    return {
      x: Math.random() * w,
      y: Math.random() * h,
      r: Math.random() * 1.3 + 0.3,
      vx: (Math.random() - 0.5) * 0.05,   // very slow drift
      vy: (Math.random() - 0.5) * 0.05 - 0.02,
      base: Math.random() * 0.4 + 0.15,    // base opacity
      tw: Math.random() * Math.PI * 2,     // twinkle phase
      tws: Math.random() * 0.6 + 0.2,      // twinkle speed
      c: COLORS[(Math.random() * COLORS.length) | 0],
    };
  }

  function frame(t) {
    ctx.clearRect(0, 0, w, h);
    const time = t * 0.001;
    for (const s of stars) {
      s.x += s.vx; s.y += s.vy;
      if (s.x < -2) s.x = w + 2; else if (s.x > w + 2) s.x = -2;
      if (s.y < -2) s.y = h + 2; else if (s.y > h + 2) s.y = -2;
      const a = s.base + Math.sin(time * s.tws + s.tw) * 0.12;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${s.c}, ${Math.max(0, a).toFixed(3)})`;
      ctx.fill();
    }
    requestAnimationFrame(frame);
  }

  function drawStatic() {
    ctx.clearRect(0, 0, w, h);
    for (const s of stars) {
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${s.c}, ${s.base.toFixed(3)})`;
      ctx.fill();
    }
  }

  window.addEventListener('resize', () => { resize(); if (reduced) drawStatic(); });
  resize();
  if (reduced) drawStatic();
  else requestAnimationFrame(frame);
})();
