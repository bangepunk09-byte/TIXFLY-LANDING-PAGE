export interface ConfettiOptions {
  originX?: number;
  originY?: number;
  count?: number;
  spread?: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  color: string;
  rotation: number;
  vr: number;
  opacity: number;
  shape: 'rect' | 'ticket' | 'circle';
  gravity: number;
  drag: number;
  swayAmp: number;
  swayFreq: number;
  phase: number;
  delay: number;
  life: number;
  maxLife: number;
}

const BRAND_COLORS = ['#6043E8', '#C6FF34', '#A855F7', '#22D3EE', '#FFFFFF', '#FDE047'];

export function triggerTixFlyConfetti(options: ConfettiOptions = {}): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const width = window.innerWidth;
  const height = window.innerHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  const canvas = document.createElement('canvas');
  canvas.width = Math.floor(width * dpr);
  canvas.height = Math.floor(height * dpr);
  canvas.style.position = 'fixed';
  canvas.style.inset = '0';
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  canvas.style.pointerEvents = 'none';
  canvas.style.zIndex = '160';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.appendChild(canvas);

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    canvas.remove();
    return;
  }
  ctx.scale(dpr, dpr);

  const count = options.count ?? 84;
  const originX = (options.originX ?? 0.5) * width;
  const originY = (options.originY ?? 0.42) * height;
  const spread = options.spread ?? Math.PI * 0.96;

  const shapes: Particle['shape'][] = ['rect', 'rect', 'ticket', 'circle'];
  const particles: Particle[] = [];

  for (let i = 0; i < count; i += 1) {
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * spread * 1.48;
    // Gentler burst velocity so particles bloom gracefully instead of snapping away
    const speed = 3.2 + Math.random() * 6.8;
    const shape = shapes[i % shapes.length];
    const isSecondWave = i >= Math.floor(count * 0.68);
    particles.push({
      x: originX + (Math.random() - 0.5) * 64,
      y: originY + (Math.random() - 0.5) * 28,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 1.6,
      w: shape === 'ticket' ? 12 + Math.random() * 4 : 6.5 + Math.random() * 5,
      h: shape === 'ticket' ? 6.5 + Math.random() * 2.5 : 4.5 + Math.random() * 4,
      color: BRAND_COLORS[i % BRAND_COLORS.length],
      rotation: Math.random() * Math.PI * 2,
      vr: (Math.random() - 0.5) * 0.095,
      opacity: 1,
      shape,
      // Light gravity + noticeable air drag + flutter sway for slow-motion celebratory drift
      gravity: 0.068 + Math.random() * 0.048,
      drag: 0.972,
      swayAmp: 0.25 + Math.random() * 0.45,
      swayFreq: 0.032 + Math.random() * 0.025,
      phase: Math.random() * Math.PI * 2,
      delay: isSecondWave ? 10 + Math.random() * 14 : Math.random() * 4,
      life: 0,
      maxLife: 210 + Math.random() * 95,
    });
  }

  let rafId = 0;
  let lastTimestamp = performance.now();

  const render = (now: number) => {
    // Frame-rate-independent delta normalized to 60fps (prevents 2x speed on 120Hz displays)
    const dt = Math.min(Math.max((now - lastTimestamp) / 16.667, 0.25), 2.2);
    lastTimestamp = now;

    ctx.clearRect(0, 0, width, height);
    let alive = 0;

    for (let i = 0; i < particles.length; i += 1) {
      const p = particles[i];
      if (p.delay > 0) {
        p.delay -= dt;
        alive += 1;
        continue;
      }

      p.life += dt;
      if (p.life >= p.maxLife || p.y > height + 48) continue;

      alive += 1;
      const dragFactor = Math.pow(p.drag, dt);
      p.vx *= dragFactor;
      p.vy = p.vy * dragFactor + p.gravity * dt;
      // Terminal drift speed keeps confetti floating softly down
      if (p.vy > 2.65) {
        p.vy = 2.65;
      }

      const flutterX = Math.sin(p.life * p.swayFreq + p.phase) * p.swayAmp;
      p.x += (p.vx + flutterX) * dt;
      p.y += p.vy * dt;
      p.rotation += p.vr * dt;

      const fadeStart = p.maxLife * 0.68;
      p.opacity =
        p.life > fadeStart
          ? Math.max(0, 1 - (p.life - fadeStart) / (p.maxLife - fadeStart))
          : Math.min(1, p.life / 8);

      ctx.save();
      ctx.globalAlpha = p.opacity;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation);
      ctx.fillStyle = p.color;

      if (p.shape === 'circle') {
        ctx.beginPath();
        ctx.arc(0, 0, p.w * 0.42, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.shape === 'ticket') {
        const hw = p.w / 2;
        const hh = p.h / 2;
        ctx.beginPath();
        ctx.roundRect(-hw, -hh, p.w, p.h, 1.8);
        ctx.fill();
      } else {
        const tiltScale = Math.cos(p.life * 0.085 + p.phase);
        ctx.scale(1, Math.max(0.28, Math.abs(tiltScale)));
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      }
      ctx.restore();
    }

    if (alive > 0) {
      rafId = window.requestAnimationFrame(render);
    } else {
      window.cancelAnimationFrame(rafId);
      canvas.remove();
    }
  };

  rafId = window.requestAnimationFrame(render);
}
