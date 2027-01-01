import * as THREE from 'three';

const TIXFLY_WHITE_LOGO_URL = '/assets/aistudio/WHITE_2_b1d56ce1.png';

let cachedLogoImg: HTMLImageElement | null = null;
let cachedLogoPromise: Promise<HTMLImageElement | null> | null = null;

export function loadWhiteTixFlyLogo(): Promise<HTMLImageElement | null> {
  if (cachedLogoImg && cachedLogoImg.complete && cachedLogoImg.naturalWidth > 0) {
    return Promise.resolve(cachedLogoImg);
  }
  if (cachedLogoPromise) return cachedLogoPromise;

  cachedLogoPromise = new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      cachedLogoImg = img;
      resolve(img);
    };
    img.onerror = () => {
      resolve(null);
    };
    img.src = TIXFLY_WHITE_LOGO_URL;
  });

  return cachedLogoPromise;
}

function drawWhiteLogoCentered(
  ctx: CanvasRenderingContext2D,
  logoImg: HTMLImageElement | null,
  cx: number,
  cy: number,
  targetH: number,
  maxW: number,
  fallbackSize = 34,
) {
  if (logoImg && logoImg.naturalWidth > 0 && logoImg.naturalHeight > 0) {
    const rawW = (logoImg.naturalWidth / logoImg.naturalHeight) * targetH;
    const drawW = Math.min(maxW, rawW);
    const drawH = drawW * (logoImg.naturalHeight / logoImg.naturalWidth);
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.38)';
    ctx.shadowBlur = 10;
    ctx.drawImage(logoImg, cx - drawW / 2, cy - drawH / 2, drawW, drawH);
    ctx.restore();
  } else {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `900 ${fallbackSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.fillText('TixFly', cx, cy);
    ctx.restore();
  }
}

export interface StageScreenOptions {
  title: string;
  subtitle: string;
  maxAniso?: number;
  aspectRatio?: number;
  accentHex?: string;
  bgTopHex?: string;
  bgMidHex?: string;
  bgBotHex?: string;
  onReady?: () => void;
}

export function createBrandedStageScreenTexture(opts: StageScreenOptions): THREE.CanvasTexture {
  const {
    title,
    subtitle,
    maxAniso = 4,
    aspectRatio = 2.0,
    accentHex = '#C6FF34',
    bgTopHex = '#0d0722',
    bgMidHex = '#4b2fd1',
    bgBotHex = '#110929',
    onReady,
  } = opts;

  const safeAspect = Math.max(0.8, Math.min(4.2, aspectRatio));
  const canvas = document.createElement('canvas');
  canvas.height = 448;
  canvas.width = Math.round(Math.max(448, Math.min(2048, canvas.height * safeAspect)));
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.max(1, maxAniso);

  const draw = (logoImg: HTMLImageElement | null) => {
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;

    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, bgTopHex);
    grad.addColorStop(0.5, bgMidHex);
    grad.addColorStop(1, bgBotHex);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    for (let i = 0; i < 4; i++) {
      const x = w * (0.125 + i * 0.25);
      const beam = ctx.createRadialGradient(x, 0, 8, x, h * 0.5, h * 0.65);
      beam.addColorStop(0, i % 2 === 0 ? 'rgba(255,255,255,0.16)' : 'rgba(168,85,247,0.28)');
      beam.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = beam;
      ctx.fillRect(0, 0, w, h);
    }

    drawWhiteLogoCentered(ctx, logoImg, w / 2, h * 0.2, h * 0.145, w * 0.44, 38);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = accentHex;
    ctx.font = `800 ${Math.round(h * 0.045)}px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.fillText('LIVE EVENT EXPERIENCE', w / 2, h * 0.38);

    const fittedTitle = fitTextToWidth(
      ctx,
      title.toUpperCase(),
      w - 84,
      (px) => `900 ${px}px "Plus Jakarta Sans", system-ui, sans-serif`,
      Math.round(h * 0.122),
      26,
    );
    ctx.fillStyle = '#FFFFFF';
    ctx.font = fittedTitle.font;
    ctx.fillText(fittedTitle.text, w / 2, h * 0.55);

    const fittedSub = fitTextToWidth(
      ctx,
      subtitle.toUpperCase(),
      w - 96,
      (px) => `700 ${px}px "Plus Jakarta Sans", system-ui, sans-serif`,
      Math.round(h * 0.05),
      15,
    );
    ctx.fillStyle = 'rgba(255,255,255,0.82)';
    ctx.font = fittedSub.font;
    ctx.fillText(fittedSub.text, w / 2, h * 0.695);

    ctx.fillStyle = accentHex;
    ctx.globalAlpha = 0.72;
    ctx.fillRect(w * 0.34, h * 0.79, w * 0.32, 3);
    ctx.globalAlpha = 1;

    tex.needsUpdate = true;
  };

  draw(cachedLogoImg);
  if (!cachedLogoImg) {
    void loadWhiteTixFlyLogo().then((img) => {
      if (img) {
        draw(img);
        onReady?.();
      }
    });
  }

  return tex;
}

/**
 * Overhead header banner texture for the inflatable/arch Main Gate:
 * royal purple background + real white TixFly logo + crisp lime/white title & speed ticks.
 */
export function createMainGateBannerTexture(opts?: {
  title?: string;
  maxAniso?: number;
  aspectRatio?: number;
  onReady?: () => void;
}): THREE.CanvasTexture {
  const title = opts?.title ?? 'TIXFLY CONFERENCE & EXPO';
  const maxAniso = opts?.maxAniso ?? 4;
  const safeAspect = Math.max(2.0, Math.min(8.5, opts?.aspectRatio ?? 4.35 / 0.88));
  const onReady = opts?.onReady;

  const canvas = document.createElement('canvas');
  canvas.height = 260;
  canvas.width = Math.round(Math.max(640, Math.min(2048, canvas.height * safeAspect)));
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.max(1, maxAniso);

  const draw = (logoImg: HTMLImageElement | null) => {
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;

    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#5a39e8');
    grad.addColorStop(0.5, '#7353f5');
    grad.addColorStop(1, '#5535df');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle top & bottom highlight bands so cylindrical tube reads crisply
    ctx.fillStyle = 'rgba(255,255,255,0.1)';
    ctx.fillRect(0, 0, w, 16);
    ctx.fillStyle = 'rgba(18,10,48,0.22)';
    ctx.fillRect(0, h - 20, w, 20);

    // White TixFly logo on upper-center band
    drawWhiteLogoCentered(ctx, logoImg, w / 2, h * 0.29, h * 0.2, w * 0.28, 32);

    // Bold lime/white slanted speed headline + diagonal ticks matching gate mockup
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const fittedTitle = fitTextToWidth(
      ctx,
      title,
      w - 190,
      (px) => `italic 900 ${px}px "Plus Jakarta Sans", system-ui, sans-serif`,
      44,
      24,
    );
    ctx.fillStyle = '#C6FF34';
    ctx.font = fittedTitle.font;
    ctx.fillText(fittedTitle.text, w / 2 - 22, h * 0.65);

    // Diagonal speed ticks to the right of title
    const tickStartX = w / 2 + ctx.measureText(fittedTitle.text).width / 2 - 4;
    ctx.fillStyle = 'rgba(255,255,255,0.72)';
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      const tx = tickStartX + i * 11;
      ctx.moveTo(tx, h * 0.71);
      ctx.lineTo(tx + 7, h * 0.59);
      ctx.lineTo(tx + 12, h * 0.59);
      ctx.lineTo(tx + 5, h * 0.71);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    tex.needsUpdate = true;
  };

  draw(cachedLogoImg);
  if (!cachedLogoImg) {
    void loadWhiteTixFlyLogo().then((img) => {
      if (img) {
        draw(img);
        onReady?.();
      }
    });
  }

  return tex;
}

/** Bright lime column wrap with royal-purple upward chevron stripes matching gate mockup */
export function createGateLegChevronTexture(maxAniso = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#bdf230';
    ctx.fillRect(0, 0, 512, 512);

    // Subtle shaded vertical edge for round volume
    const shade = ctx.createLinearGradient(0, 0, 512, 0);
    shade.addColorStop(0, 'rgba(32, 46, 5, 0.2)');
    shade.addColorStop(0.5, 'rgba(255, 255, 255, 0.08)');
    shade.addColorStop(1, 'rgba(32, 46, 5, 0.2)');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, 512, 512);

    ctx.strokeStyle = '#6043E8';
    ctx.lineWidth = 34;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let cy = 120; cy <= 440; cy += 118) {
      ctx.beginPath();
      ctx.moveTo(46, cy + 56);
      ctx.lineTo(256, cy - 34);
      ctx.lineTo(466, cy + 56);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.max(1, maxAniso);
  return tex;
}

/** Royal-purple arch shoulder wrap with concentric crisp white target rings matching gate mockup */
export function createGateShoulderRingsTexture(maxAniso = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#6043E8';
    ctx.fillRect(0, 0, 512, 512);

    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.lineWidth = 14;
    for (const r of [42, 78, 114, 150, 186]) {
      ctx.beginPath();
      ctx.arc(256, 256, r, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.max(1, maxAniso);
  return tex;
}

/** Feather flag canvas texture (alternating purple + lime curved flags with white TixFly logo) */
export function createFeatherFlagTexture(opts: {
  variant: 'purple' | 'lime';
  maxAniso?: number;
  aspectRatio?: number;
  onReady?: () => void;
}): THREE.CanvasTexture {
  const { variant, maxAniso = 4, aspectRatio = 0.68 / 3.05, onReady } = opts;
  const safeAspect = Math.max(0.16, Math.min(0.6, aspectRatio));
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = Math.round(Math.max(512, Math.min(1400, canvas.width / safeAspect)));
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.max(1, maxAniso);

  const draw = (logoImg: HTMLImageElement | null) => {
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    const isPurple = variant === 'purple';

    const grad = ctx.createLinearGradient(0, 0, 0, h);
    if (isPurple) {
      grad.addColorStop(0, '#7858f7');
      grad.addColorStop(1, '#5837e0');
    } else {
      grad.addColorStop(0, '#d2ff47');
      grad.addColorStop(1, '#a7df25');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    const logoCenterY = h * 0.21;
    // Top dark pill badge on lime flag so white TixFly logo stays ultra-crisp
    if (!isPurple) {
      ctx.fillStyle = '#1b1438';
      ctx.fillRect(24, logoCenterY - 34, w - 48, 68);
    }

    drawWhiteLogoCentered(ctx, logoImg, w / 2, logoCenterY, 32, 180, 24);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = isPurple ? '#C6FF34' : '#1b1438';
    ctx.font = '900 22px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText('EXPO GATE', w / 2, h * 0.305);

    ctx.fillStyle = isPurple ? 'rgba(255,255,255,0.85)' : '#3b2478';
    ctx.font = '800 14px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText('ICE BSD HALL', w / 2, h * 0.35);

    if (isPurple) {
      // Crisp white/lime upward chevron stacks like reference flag
      ctx.strokeStyle = 'rgba(255,255,255,0.88)';
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      const step = Math.round(h * 0.064);
      for (let cy = Math.round(h * 0.45); cy <= h * 0.84; cy += step) {
        ctx.beginPath();
        ctx.moveTo(64, cy + 20);
        ctx.lineTo(w / 2, cy - 10);
        ctx.lineTo(w - 64, cy + 20);
        ctx.stroke();
      }
    } else {
      // Royal purple vertical ring stack like reference lime flag
      ctx.strokeStyle = '#6043E8';
      ctx.lineWidth = 12;
      const step = Math.round(h * 0.092);
      for (let cy = Math.round(h * 0.46); cy <= h * 0.84; cy += step) {
        ctx.beginPath();
        ctx.arc(w / 2, cy, 24, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    tex.needsUpdate = true;
  };

  draw(cachedLogoImg);
  if (!cachedLogoImg) {
    void loadWhiteTixFlyLogo().then((img) => {
      if (img) {
        draw(img);
        onReady?.();
      }
    });
  }

  return tex;
}

export interface DynamicTextureController {
  texture: THREE.CanvasTexture;
  redraw: (customLogo?: HTMLImageElement | null) => void;
}

function drawContainedImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  cx: number,
  cy: number,
  boxW: number,
  boxH: number,
) {
  if (img.naturalWidth <= 0 || img.naturalHeight <= 0) return;
  const aspect = img.naturalWidth / img.naturalHeight;
  let dw = boxW;
  let dh = dw / aspect;
  if (dh > boxH) {
    dh = boxH;
    dw = dh * aspect;
  }
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.35)';
  ctx.shadowBlur = 8;
  ctx.drawImage(img, cx - dw / 2, cy - dh / 2, dw, dh);
  ctx.restore();
}

function fitTextToWidth(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  fontTemplate: (px: number) => string,
  startPx: number,
  minPx: number,
): { text: string; font: string } {
  let px = startPx;
  while (px > minPx) {
    ctx.font = fontTemplate(px);
    if (ctx.measureText(text).width <= maxWidth) {
      return { text, font: ctx.font };
    }
    px -= 2;
  }
  ctx.font = fontTemplate(minPx);
  let clipped = text;
  while (clipped.length > 3 && ctx.measureText(`${clipped}…`).width > maxWidth) {
    clipped = clipped.slice(0, -1);
  }
  return { text: clipped === text ? text : `${clipped}…`, font: ctx.font };
}

/**
 * Dynamic canvas texture for Booth walls, counters, gazebo valance skirts, and standing flags.
 * Supports instant live redraw when a tenant/sponsor uploads their own brand logo.
 */
export function createBoothBrandTexture(opts: {
  title: string;
  subtitle?: string;
  variant: 'purple' | 'fnb' | 'flag';
  aspect?: 'wide' | 'square' | 'tall';
  aspectRatio?: number;
  maxAniso?: number;
  customLogo?: HTMLImageElement | null;
  onReady?: () => void;
}): DynamicTextureController {
  const {
    title,
    subtitle = 'TIXFLY EXPO PARTNER',
    variant,
    aspect = variant === 'flag' ? 'tall' : 'wide',
    aspectRatio,
    maxAniso = 4,
    customLogo = null,
    onReady,
  } = opts;

  const fallbackAspect = aspect === 'tall' ? 0.25 : aspect === 'square' ? 1.0 : 3.0;
  const effectiveAspect = Math.max(0.18, Math.min(20, aspectRatio ?? fallbackAspect));

  const canvas = document.createElement('canvas');
  if (effectiveAspect < 0.45) {
    canvas.width = 256;
    canvas.height = Math.min(1400, Math.round(canvas.width / effectiveAspect));
  } else if (effectiveAspect < 1.5) {
    canvas.height = 512;
    canvas.width = Math.round(canvas.height * effectiveAspect);
  } else if (effectiveAspect < 4.0) {
    canvas.height = 340;
    canvas.width = Math.round(canvas.height * effectiveAspect);
  } else {
    const targetW = Math.round(220 * effectiveAspect);
    canvas.width = Math.min(2048, targetW);
    canvas.height = Math.max(110, Math.round(canvas.width / effectiveAspect));
  }

  const ctx = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.max(1, maxAniso);

  let currentCustomLogo: HTMLImageElement | null = customLogo;

  const draw = (tixflyImg: HTMLImageElement | null, sponsorImg: HTMLImageElement | null) => {
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;

    const grad = ctx.createLinearGradient(0, 0, w, h);
    if (variant === 'fnb') {
      grad.addColorStop(0, '#36126b');
      grad.addColorStop(0.52, '#5521b5');
      grad.addColorStop(1, '#3f1780');
    } else if (variant === 'flag') {
      grad.addColorStop(0, '#6d28d9');
      grad.addColorStop(1, '#3b1475');
    } else {
      grad.addColorStop(0, '#271154');
      grad.addColorStop(0.5, '#4c1d95');
      grad.addColorStop(1, '#34146e');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle crisp trim grid only on non-F&B panels
    if (variant !== 'fnb') {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.045)';
      ctx.lineWidth = 1;
      const step = effectiveAspect < 0.45 ? 38 : Math.max(36, Math.round(h * 0.22));
      for (let gx = step; gx < w; gx += step) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, h);
        ctx.stroke();
      }
      for (let gy = step; gy < h; gy += step) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(w, gy);
        ctx.stroke();
      }
    }

    // Crisp lime accent trim rail scaled cleanly to canvas height
    const railH = Math.max(4, Math.min(8, Math.round(h * 0.032)));
    ctx.fillStyle = '#C6FF34';
    ctx.fillRect(0, 0, w, railH);
    ctx.fillRect(0, h - railH, w, railH);

    const activeLogo = sponsorImg && sponsorImg.naturalWidth > 0 ? sponsorImg : tixflyImg;
    const cleanTitle = title.toUpperCase();
    const cleanSub = subtitle.toUpperCase();

    if (effectiveAspect < 0.45) {
      // Tall pole flag: vertical 1:1 proportions
      const logoCenterY = h * 0.165;
      if (sponsorImg && sponsorImg.naturalWidth > 0) {
        ctx.fillStyle = 'rgba(13, 8, 30, 0.72)';
        ctx.fillRect(24, logoCenterY - 68, w - 48, 136);
        drawContainedImage(ctx, sponsorImg, w / 2, logoCenterY, w - 76, 110);
      } else {
        drawWhiteLogoCentered(ctx, tixflyImg, w / 2, logoCenterY, 32, w - 72, 24);
      }

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const fittedTitle = fitTextToWidth(
        ctx,
        cleanTitle,
        w - 36,
        (px) => `900 ${px}px "Plus Jakarta Sans", system-ui, sans-serif`,
        22,
        13,
      );
      ctx.fillStyle = '#C6FF34';
      ctx.font = fittedTitle.font;
      ctx.fillText(fittedTitle.text, w / 2, h * 0.34);

      const fittedSub = fitTextToWidth(
        ctx,
        cleanSub,
        w - 36,
        (px) => `700 ${px}px "Plus Jakarta Sans", system-ui, sans-serif`,
        15,
        11,
      );
      ctx.fillStyle = 'rgba(255,255,255,0.88)';
      ctx.font = fittedSub.font;
      ctx.fillText(fittedSub.text, w / 2, h * 0.39);

      ctx.strokeStyle = 'rgba(198, 255, 52, 0.45)';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      const chevronStep = Math.round(h * 0.065);
      for (let cy = Math.round(h * 0.51); cy <= h * 0.85; cy += chevronStep) {
        ctx.beginPath();
        ctx.moveTo(w * 0.28, cy + 16);
        ctx.lineTo(w / 2, cy - 8);
        ctx.lineTo(w * 0.72, cy + 16);
        ctx.stroke();
      }
    } else if (effectiveAspect < 1.95) {
      // Square / Upright wall / Compact desk graphic: centered stacked composition in 1:1 aspect
      const logoH = Math.round(h * 0.14);
      const logoY = h * 0.27;
      if (sponsorImg && sponsorImg.naturalWidth > 0) {
        const boxW = Math.min(w * 0.68, h * 0.72);
        const boxH = h * 0.3;
        ctx.fillStyle = 'rgba(13, 8, 30, 0.7)';
        ctx.fillRect((w - boxW) / 2, logoY - boxH / 2, boxW, boxH);
        drawContainedImage(ctx, sponsorImg, w / 2, logoY, boxW - 28, boxH - 22);
      } else {
        drawWhiteLogoCentered(ctx, activeLogo, w / 2, logoY, logoH, w * 0.62, 28);
      }

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const fittedTitle = fitTextToWidth(
        ctx,
        cleanTitle,
        w - 52,
        (px) => `900 ${px}px "Plus Jakarta Sans", system-ui, sans-serif`,
        Math.round(h * 0.095),
        18,
      );
      ctx.fillStyle = '#FFFFFF';
      ctx.font = fittedTitle.font;
      ctx.fillText(fittedTitle.text, w / 2, h * 0.57);

      const fittedSub = fitTextToWidth(
        ctx,
        cleanSub,
        w - 52,
        (px) => `800 ${px}px "Plus Jakarta Sans", system-ui, sans-serif`,
        Math.round(h * 0.056),
        13,
      );
      ctx.fillStyle = '#C6FF34';
      ctx.font = fittedSub.font;
      ctx.fillText(fittedSub.text, w / 2, h * 0.71);
    } else {
      // Wide counter / fascia / valance banner: strict non-overlapping left logo + vertical divider + right text
      const padX = Math.max(18, Math.round(h * 0.14));
      const logoSlotW = Math.round(Math.min(w * 0.28, Math.max(132, h * 1.38)));
      const logoCenterX = padX + logoSlotW / 2;
      const dividerX = padX + logoSlotW + Math.round(padX * 0.85);

      if (sponsorImg && sponsorImg.naturalWidth > 0) {
        const boxH = Math.max(54, h - Math.round(h * 0.24));
        ctx.fillStyle = 'rgba(13, 8, 30, 0.74)';
        ctx.fillRect(padX, (h - boxH) / 2, logoSlotW, boxH);
        drawContainedImage(ctx, sponsorImg, logoCenterX, h / 2, logoSlotW - 22, boxH - 16);
      } else {
        drawWhiteLogoCentered(
          ctx,
          tixflyImg,
          logoCenterX,
          h / 2,
          Math.max(24, Math.round(h * 0.26)),
          logoSlotW - 12,
          24,
        );
      }

      ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.fillRect(dividerX, Math.round(h * 0.18), 2, Math.round(h * 0.64));

      const textX = dividerX + Math.max(20, Math.round(h * 0.16));
      const textMaxW = Math.max(120, w - textX - padX);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';

      const fittedTitle = fitTextToWidth(
        ctx,
        cleanTitle,
        textMaxW,
        (px) => `900 ${px}px "Plus Jakarta Sans", system-ui, sans-serif`,
        Math.max(22, Math.round(h * 0.295)),
        15,
      );
      ctx.fillStyle = '#FFFFFF';
      ctx.font = fittedTitle.font;
      ctx.fillText(fittedTitle.text, textX, h * 0.39);

      const fittedSub = fitTextToWidth(
        ctx,
        cleanSub,
        textMaxW,
        (px) => `800 ${px}px "Plus Jakarta Sans", system-ui, sans-serif`,
        Math.max(14, Math.round(h * 0.175)),
        11,
      );
      ctx.fillStyle = '#C6FF34';
      ctx.font = fittedSub.font;
      ctx.fillText(fittedSub.text, textX, h * 0.7);
    }

    texture.needsUpdate = true;
  };

  draw(cachedLogoImg, currentCustomLogo);
  if (!cachedLogoImg) {
    void loadWhiteTixFlyLogo().then((img) => {
      if (img) {
        draw(img, currentCustomLogo);
        onReady?.();
      }
    });
  }

  return {
    texture,
    redraw: (nextCustomLogo?: HTMLImageElement | null) => {
      currentCustomLogo = nextCustomLogo ?? null;
      draw(cachedLogoImg, currentCustomLogo);
      onReady?.();
    },
  };
}

/**
 * Dynamic 16:9 LED screen texture for both freestanding Hall Videotrons and F&B Menu Boards.
 */
export function createVideotronTexture(opts: {
  headline: string;
  subline?: string;
  mode: 'videotron' | 'fnb-menu';
  aspectRatio?: number;
  menuItems?: Array<{ name: string; price: string }>;
  maxAniso?: number;
  customLogo?: HTMLImageElement | null;
  onReady?: () => void;
}): DynamicTextureController {
  const {
    headline,
    subline = 'ICE BSD CONFERENCE & EXPO',
    mode,
    aspectRatio = 16 / 9,
    menuItems = [
      { name: 'ESPRESSO / ICED LATTE', price: '35K' },
      { name: 'ARTISAN BEEF BOWL', price: '55K' },
      { name: 'MATCHA CREAM CHILL', price: '42K' },
      { name: 'SPARKLING CITRUS', price: '28K' },
    ],
    maxAniso = 4,
    customLogo = null,
    onReady,
  } = opts;

  const safeAspect = Math.max(1.0, Math.min(3.5, aspectRatio));
  const canvas = document.createElement('canvas');
  canvas.height = 432;
  canvas.width = Math.round(Math.max(432, Math.min(1536, canvas.height * safeAspect)));
  const ctx = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.max(1, maxAniso);

  let currentCustomLogo: HTMLImageElement | null = customLogo;

  const draw = (tixflyImg: HTMLImageElement | null, sponsorImg: HTMLImageElement | null) => {
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;

    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#0c061d');
    grad.addColorStop(0.5, mode === 'fnb-menu' ? '#3d157a' : '#4b28b8');
    grad.addColorStop(1, '#12092b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    const glow = ctx.createRadialGradient(w * 0.5, h * 0.15, 16, w * 0.5, h * 0.35, 320);
    glow.addColorStop(0, 'rgba(124, 58, 237, 0.36)');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = '#C6FF34';
    ctx.fillRect(0, 0, w, 6);
    ctx.fillRect(0, h - 6, w, 6);

    if (mode === 'fnb-menu') {
      // Strictly separated header: Logo (left x:28..176) | Divider (190) | Menu Title (x:208..w-40)
      ctx.fillStyle = 'rgba(15, 9, 34, 0.84)';
      ctx.fillRect(28, 22, w - 56, 78);

      if (sponsorImg && sponsorImg.naturalWidth > 0) {
        drawContainedImage(ctx, sponsorImg, 102, 61, 126, 54);
      } else {
        drawWhiteLogoCentered(ctx, tixflyImg, 102, 61, 28, 128, 20);
      }

      ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
      ctx.fillRect(184, 34, 2, 54);

      const headerMaxW = w - 42 - 204;
      const fittedHead = fitTextToWidth(
        ctx,
        headline.toUpperCase(),
        headerMaxW,
        (px) => `900 ${px}px "Plus Jakarta Sans", system-ui, sans-serif`,
        24,
        15,
      );
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#C6FF34';
      ctx.font = fittedHead.font;
      ctx.fillText(fittedHead.text, w - 44, 48);

      const fittedSub = fitTextToWidth(
        ctx,
        subline.toUpperCase(),
        headerMaxW,
        (px) => `700 ${px}px "Plus Jakarta Sans", system-ui, sans-serif`,
        15,
        11,
      );
      ctx.fillStyle = 'rgba(255,255,255,0.82)';
      ctx.font = fittedSub.font;
      ctx.fillText(fittedSub.text, w - 44, 76);

      menuItems.slice(0, 4).forEach((item, idx) => {
        const yRow = 128 + idx * 68;
        ctx.fillStyle = idx % 2 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(198,255,52,0.07)';
        ctx.fillRect(36, yRow, w - 72, 54);

        const fittedItem = fitTextToWidth(
          ctx,
          item.name.toUpperCase(),
          w - 240,
          (px) => `800 ${px}px "Plus Jakarta Sans", system-ui, sans-serif`,
          22,
          14,
        );
        ctx.textAlign = 'left';
        ctx.fillStyle = '#FFFFFF';
        ctx.font = fittedItem.font;
        ctx.fillText(fittedItem.text, 56, yRow + 27);

        ctx.textAlign = 'right';
        ctx.fillStyle = '#C6FF34';
        ctx.font = '900 23px "Plus Jakarta Sans", system-ui, sans-serif';
        ctx.fillText(item.price, w - 56, yRow + 27);
      });
    } else {
      // Hall Videotron Billboard
      if (sponsorImg && sponsorImg.naturalWidth > 0) {
        ctx.fillStyle = 'rgba(12, 7, 29, 0.72)';
        ctx.fillRect(w * 0.25, 34, w * 0.5, 112);
        drawContainedImage(ctx, sponsorImg, w / 2, 90, w * 0.42, 90);
      } else {
        drawWhiteLogoCentered(ctx, tixflyImg, w / 2, 76, 52, 260, 32);
      }

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#C6FF34';
      ctx.font = '800 19px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillText('LIVE SPONSOR SPOTLIGHT · EXPO DIRECTORY', w / 2, 174);

      const fittedVidHead = fitTextToWidth(
        ctx,
        headline.toUpperCase(),
        w - 80,
        (px) => `900 ${px}px "Plus Jakarta Sans", system-ui, sans-serif`,
        42,
        24,
      );
      ctx.fillStyle = '#FFFFFF';
      ctx.font = fittedVidHead.font;
      ctx.fillText(fittedVidHead.text, w / 2, 240);

      const fittedVidSub = fitTextToWidth(
        ctx,
        subline.toUpperCase(),
        w - 96,
        (px) => `700 ${px}px "Plus Jakarta Sans", system-ui, sans-serif`,
        21,
        14,
      );
      ctx.fillStyle = 'rgba(255,255,255,0.84)';
      ctx.font = fittedVidSub.font;
      ctx.fillText(fittedVidSub.text, w / 2, 304);

      ctx.fillStyle = '#C6FF34';
      ctx.fillRect(w * 0.34, 354, w * 0.32, 4);
    }

    texture.needsUpdate = true;
  };

  draw(cachedLogoImg, currentCustomLogo);
  if (!cachedLogoImg) {
    void loadWhiteTixFlyLogo().then((img) => {
      if (img) {
        draw(img, currentCustomLogo);
        onReady?.();
      }
    });
  }

  return {
    texture,
    redraw: (nextCustomLogo?: HTMLImageElement | null) => {
      currentCustomLogo = nextCustomLogo ?? null;
      draw(cachedLogoImg, currentCustomLogo);
      onReady?.();
    },
  };
}

