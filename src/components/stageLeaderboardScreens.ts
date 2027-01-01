import * as THREE from 'three';
import {
  addLegoBrick,
  TIX_LEGO,
  type LegoMaterialBank,
  type ResourceTracker,
} from './legoBrickPrimitives';
import type { PointsLeaderboardEntry, SpenderLeaderboardEntry } from '../lib/liveEventStore';

export interface StageLeaderboardScreensHandle {
  group: THREE.Group;
  obstacleBoxes: Array<{ cx: number; cz: number; w: number; d: number; pad?: number }>;
  update: (params: {
    spenderRows: SpenderLeaderboardEntry[];
    pointsRows: PointsLeaderboardEntry[];
    currentUid: string | null;
    isSignedIn: boolean;
    langId: 'en' | 'id';
  }) => void;
  nightGlows: Array<{
    mat: THREE.MeshStandardMaterial;
    dayEmissive: number;
    nightEmissive: number;
  }>;
}

function formatIdrCompact(val: number): string {
  if (val >= 1_000_000) return `Rp${(val / 1_000_000).toFixed(val % 1_000_000 === 0 ? 0 : 1)} jt`;
  if (val >= 1_000) return `Rp${Math.round(val / 1_000).toLocaleString('id-ID')} rb`;
  return `Rp${Math.round(val).toLocaleString('id-ID')}`;
}

function truncateName(name: string, maxLen = 16): string {
  const s = name.trim();
  return s.length > maxLen ? `${s.slice(0, maxLen - 1)}…` : s;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  ctx.lineTo(x + rr, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
  ctx.lineTo(x, y + rr);
  ctx.quadraticCurveTo(x, y, x + rr, y);
  ctx.closePath();
}

function drawLeaderboardCanvas(
  canvas: HTMLCanvasElement,
  kind: 'spender' | 'points',
  rows: Array<{ uid: string; name: string; scoreLabel: string }>,
  currentUid: string | null,
  isSignedIn: boolean,
  langId: 'en' | 'id',
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const w = canvas.width;
  const h = canvas.height;
  const isSpender = kind === 'spender';

  // Deep crisp matte background for max legibility & zero bloom ghosting
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, isSpender ? '#1E1448' : '#131842');
  bg.addColorStop(1, '#0F0D24');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle top accent bar
  ctx.fillStyle = isSpender ? '#F06529' : '#B6F51B';
  ctx.fillRect(0, 0, w, 22);

  // Header Badge
  drawRoundedRect(ctx, 40, 44, w - 80, 128, 22);
  ctx.fillStyle = isSpender ? 'rgba(240, 101, 41, 0.16)' : 'rgba(182, 245, 27, 0.14)';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = isSpender ? '#F06529' : '#B6F51B';
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = isSpender ? '#FFB185' : '#D9FF7A';
  ctx.font = '800 28px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(isSpender ? 'POSFLY LIVE COMMERCE' : 'TIXFLY GAMIFICATION', w / 2, 84, w - 120);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 46px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(isSpender ? 'TOP SPENDER' : 'TOP POINTS', w / 2, 134, w - 120);

  if (!isSignedIn) {
    drawRoundedRect(ctx, 48, 248, w - 96, 440, 28);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.stroke();

    ctx.fillStyle = isSpender ? '#F06529' : '#B6F51B';
    ctx.font = '900 40px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(langId === 'id' ? 'LIVE EVENT TERKUNCI' : 'LIVE EVENT LOCKED', w / 2, 390, w - 140);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 32px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(langId === 'id' ? 'Login akun Google untuk' : 'Sign in with Google to', w / 2, 478, w - 140);
    ctx.fillText(langId === 'id' ? 'masuk & tampil di ranking' : 'join & climb the board', w / 2, 526, w - 140);

    ctx.fillStyle = '#C4B5FD';
    ctx.font = '700 26px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText('TIXFLY LIVE 2026', w / 2, 620, w - 140);
  } else if (rows.length === 0) {
    drawRoundedRect(ctx, 48, 256, w - 96, 380, 28);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 38px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(langId === 'id' ? 'Belum ada skor' : 'No scores yet', w / 2, 415, w - 140);
    ctx.fillStyle = '#CBD5E1';
    ctx.font = '600 28px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(
      isSpender
        ? langId === 'id'
          ? 'Order di booth F&B sekarang!'
          : 'Order at any F&B tent!'
        : langId === 'id'
          ? 'Putar Spin Wheel sekarang!'
          : 'Play the Spin Wheel now!',
      w / 2,
      482,
      w - 140,
    );
  } else {
    const startY = 204;
    const rowH = 118;
    const gap = 16;
    const topFive = rows.slice(0, 5);
    topFive.forEach((row, idx) => {
      const y = startY + idx * (rowH + gap);
      const isMe = currentUid !== null && row.uid === currentUid;
      const rankColor =
        idx === 0 ? '#B6F51B' : idx === 1 ? '#38BDF8' : idx === 2 ? '#F59E0B' : '#94A3B8';

      drawRoundedRect(ctx, 40, y, w - 80, rowH, 20);
      ctx.fillStyle = isMe
        ? 'rgba(118, 92, 240, 0.36)'
        : idx === 0
          ? 'rgba(255, 255, 255, 0.11)'
          : 'rgba(255, 255, 255, 0.055)';
      ctx.fill();
      if (isMe || idx === 0) {
        ctx.lineWidth = isMe ? 4 : 3;
        ctx.strokeStyle = isMe ? '#B6F51B' : rankColor;
        ctx.stroke();
      }

      // Rank Badge
      drawRoundedRect(ctx, 60, y + 23, 72, 72, 16);
      ctx.fillStyle = rankColor;
      ctx.fill();
      ctx.fillStyle = '#0F0D24';
      ctx.textAlign = 'center';
      ctx.font = '900 34px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillText(`#${idx + 1}`, 96, y + 60, 62);

      // Player Name (strict maxWidth so it NEVER overlaps score!)
      ctx.textAlign = 'left';
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '800 32px "Plus Jakarta Sans", system-ui, sans-serif';
      const displayName = truncateName(row.name, isMe ? 11 : 14);
      ctx.fillText(isMe ? `${displayName} (YOU)` : displayName, 152, y + 60, 325);

      // Score value (strict maxWidth inside right edge!)
      ctx.textAlign = 'right';
      ctx.fillStyle = isSpender ? '#FDBA74' : '#D9FF7A';
      ctx.font = '900 32px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillText(row.scoreLabel, w - 62, y + 60, 215);
    });
  }

  // Footer strip (centered & safely bounded)
  ctx.textAlign = 'center';
  ctx.fillStyle = '#94A3B8';
  ctx.font = '700 22px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(
    isSignedIn ? 'LIVE SYNC · TOP 5 ARENA' : 'TIXFLY INTERACTIVE ARENA',
    w / 2,
    h - 36,
    w - 96,
  );
}

export function buildStageLeaderboardScreens(
  tracker: ResourceTracker,
  mats: LegoMaterialBank,
  stageZ: number,
  maxAnisotropy: number,
  groundHeightAt: (x: number, z: number) => number,
): StageLeaderboardScreensHandle {
  const group = new THREE.Group();
  const obstacleBoxes: Array<{ cx: number; cz: number; w: number; d: number; pad?: number }> = [];
  const nightGlows: StageLeaderboardScreensHandle['nightGlows'] = [];

  const screenZ = stageZ + 0.65;
  const specs: Array<{ kind: 'spender' | 'points'; x: number; yaw: number; accent: number }> = [
    { kind: 'spender', x: -9.35, yaw: 0.24, accent: TIX_LEGO.CORAL_ORANGE },
    { kind: 'points', x: 9.35, yaw: -0.24, accent: TIX_LEGO.LIME },
  ];

  const canvases: Record<'spender' | 'points', HTMLCanvasElement> = {
    spender: document.createElement('canvas'),
    points: document.createElement('canvas'),
  };
  const textures: Record<'spender' | 'points', THREE.CanvasTexture> = {
    spender: tracker.trackTex(new THREE.CanvasTexture(canvases.spender)),
    points: tracker.trackTex(new THREE.CanvasTexture(canvases.points)),
  };

  specs.forEach(({ kind, x, yaw, accent }) => {
    const canvas = canvases[kind];
    canvas.width = 768;
    canvas.height = 960;
    const tex = textures[kind];
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = Math.min(8, maxAnisotropy);
    tex.needsUpdate = true;

    const tower = new THREE.Group();
    const gy = groundHeightAt(x, screenZ);
    tower.position.set(x, gy, screenZ);
    tower.rotation.y = yaw;

    // Grounded plinth base + contact shadow
    mats.addContactShadow(tower, 0, 0, -0.2, 4.6, 1.8, 0.48);
    addLegoBrick(tower, tracker, mats, 0, 0, -0.22, 4.15, 0.26, 1.15, TIX_LEGO.OBSIDIAN);
    addLegoBrick(tower, tracker, mats, 0, 0.26, -0.22, 3.85, 0.14, 0.92, TIX_LEGO.DEEP);

    // Twin steel truss columns placed STRICTLY BEHIND the cabinet (zero overlap with front LED!)
    [-1.45, 1.45].forEach((px) => {
      addLegoBrick(tower, tracker, mats, px, 0.4, -0.42, 0.3, 5.4, 0.26, TIX_LEGO.TRUSS_SILVER, {
        metalness: 0.55,
        roughness: 0.36,
      });
      addLegoBrick(tower, tracker, mats, px, 0.4, -0.42, 0.42, 0.22, 0.38, TIX_LEGO.DEEP);
    });

    // Screen cabinet housing (front face sits at z = +0.06, rear at z = -0.26)
    const screenW = 3.84;
    const screenH = 4.8;
    const screenCenterY = 4.08;
    addLegoBrick(
      tower,
      tracker,
      mats,
      0,
      screenCenterY - screenH / 2 - 0.14,
      -0.1,
      screenW + 0.3,
      screenH + 0.3,
      0.32,
      TIX_LEGO.OBSIDIAN,
    );

    // Accent header & bottom LED trim bars (centered on housing depth so clean frame!)
    const topLedMat = mats.plastic(accent, {
      emissive: accent,
      emissiveIntensity: 0.5,
      roughness: 0.35,
    });
    const topLed = new THREE.Mesh(
      tracker.trackGeo(new THREE.BoxGeometry(screenW + 0.34, 0.14, 0.38)),
      topLedMat,
    );
    topLed.position.set(0, screenCenterY + screenH / 2 + 0.21, -0.09);
    tower.add(topLed);
    nightGlows.push({ mat: topLedMat, dayEmissive: 0.5, nightEmissive: 1.65 });

    const botTrim = addLegoBrick(
      tower,
      tracker,
      mats,
      0,
      screenCenterY - screenH / 2 - 0.24,
      -0.09,
      screenW + 0.34,
      0.12,
      0.38,
      accent,
    );
    botTrim.castShadow = false;

    // Front Dynamic Leaderboard Display Plane (cleanly proud at z = +0.085, ZERO pillar overlap!)
    const screenMat = tracker.trackMat(
      new THREE.MeshStandardMaterial({
        map: tex,
        emissiveMap: tex,
        emissive: new THREE.Color(0xffffff),
        emissiveIntensity: 0.18,
        roughness: 0.42,
        metalness: 0.04,
      }),
    );
    const screenPlane = new THREE.Mesh(
      tracker.trackGeo(new THREE.PlaneGeometry(screenW, screenH)),
      screenMat,
    );
    screenPlane.position.set(0, screenCenterY, 0.085);
    tower.add(screenPlane);
    nightGlows.push({ mat: screenMat, dayEmissive: 0.18, nightEmissive: 0.46 });

    group.add(tower);
    obstacleBoxes.push({ cx: x, cz: screenZ - 0.2, w: 3.9, d: 1.0, pad: 0.15 });
  });

  const update: StageLeaderboardScreensHandle['update'] = ({
    spenderRows,
    pointsRows,
    currentUid,
    isSignedIn,
    langId,
  }) => {
    drawLeaderboardCanvas(
      canvases.spender,
      'spender',
      spenderRows.map((r) => ({
        uid: r.uid,
        name: r.displayName,
        scoreLabel: formatIdrCompact(r.totalSpendIdr),
      })),
      currentUid,
      isSignedIn,
      langId,
    );
    textures.spender.needsUpdate = true;

    drawLeaderboardCanvas(
      canvases.points,
      'points',
      pointsRows.map((r) => ({
        uid: r.uid,
        name: r.displayName,
        scoreLabel: `${r.gamificationPoints.toLocaleString('id-ID')} PTS`,
      })),
      currentUid,
      isSignedIn,
      langId,
    );
    textures.points.needsUpdate = true;
  };

  // Initial locked placeholder render
  update({
    spenderRows: [],
    pointsRows: [],
    currentUid: null,
    isSignedIn: false,
    langId: 'id',
  });

  return { group, obstacleBoxes, update, nightGlows };
}
