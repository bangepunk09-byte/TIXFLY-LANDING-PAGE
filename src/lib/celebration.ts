export function playCelebrationFanfare(enabled: boolean, variant: 'jackpot' | 'rank1' | 'gate' = 'jackpot') {
  if (!enabled || typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const notes =
      variant === 'rank1'
        ? [523.25, 659.25, 783.99, 1046.5, 1318.5]
        : variant === 'gate'
          ? [587.33, 739.99, 880, 1174.66]
          : [523.25, 659.25, 783.99, 1046.5];

    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = i === notes.length - 1 ? 'triangle' : 'sine';
      const t = now + i * 0.085;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.exponentialRampToValueAtTime(0.11, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.44);
    });
    window.setTimeout(() => void ctx.close().catch(() => {}), 950);
  } catch {
    // Ignore audio context restrictions
  }
}

const CONFETTI_COLORS = ['#B6F51B', '#6043E8', '#9D7BFF', '#FDBA74', '#34D399', '#FFFFFF'];

export function spawnConfettiBurst(particleCount = 42) {
  if (typeof document === 'undefined' || !document.body) return;
  const host = document.createElement('div');
  host.setAttribute('aria-hidden', 'true');
  host.style.position = 'fixed';
  host.style.inset = '0';
  host.style.pointerEvents = 'none';
  host.style.overflow = 'hidden';
  host.style.zIndex = '220';
  document.body.appendChild(host);

  const originX = window.innerWidth * 0.5;
  const originY = window.innerHeight * 0.38;

  for (let i = 0; i < particleCount; i++) {
    const piece = document.createElement('span');
    const size = 6 + Math.random() * 6;
    const angle = Math.random() * Math.PI * 2;
    const spread = 120 + Math.random() * 240;
    const dx = Math.cos(angle) * spread;
    const dy = Math.sin(angle) * spread - 120 + Math.random() * 280;
    const rot = (Math.random() - 0.5) * 720;
    const color = CONFETTI_COLORS[i % CONFETTI_COLORS.length];

    piece.style.position = 'fixed';
    piece.style.left = `${originX}px`;
    piece.style.top = `${originY}px`;
    piece.style.width = `${size}px`;
    piece.style.height = `${size * (i % 2 === 0 ? 1 : 0.6)}px`;
    piece.style.borderRadius = i % 3 === 0 ? '999px' : '2px';
    piece.style.backgroundColor = color;
    piece.style.opacity = '1';
    host.appendChild(piece);

    piece.animate(
      [
        { transform: 'translate(0px, 0px) rotate(0deg) scale(1)', opacity: 1 },
        {
          transform: `translate(${dx}px, ${dy}px) rotate(${rot}deg) scale(0.7)`,
          opacity: 0,
        },
      ],
      {
        duration: 950 + Math.random() * 550,
        easing: 'cubic-bezier(0.16, 0.88, 0.32, 1)',
        fill: 'forwards',
      },
    );
  }

  window.setTimeout(() => {
    host.remove();
  }, 1650);
}
