import * as THREE from 'three';
import { BIOMES, type BiomeId, type EventTypeId } from '../data/eventGameConfig';
import {
  addLegoBrick,
  buildLegoFlag,
  buildLegoMinifig,
  createVolumetricBeamMesh,
  LegoMaterialBank,
  ResourceTracker,
  StudBatcher,
  TIX_LEGO,
} from './legoBrickPrimitives';

export interface CenterpieceBeamFixture {
  pivot: THREE.Object3D;
  beamUniforms: {
    uColor: { value: THREE.Color };
    uOpacity: { value: number };
    uTime: { value: number };
  };
  lensMat: THREE.MeshStandardMaterial;
  basePitch: number;
  baseYaw: number;
  sweepAmpYaw: number;
  sweepAmpPitch: number;
  sweepSpeed: number;
  phase: number;
  colorA: THREE.Color;
  colorB: THREE.Color;
  maxOpacity: number;
}

export interface BandPerformerHandle {
  role: 'vocalist' | 'guitarist' | 'bassist' | 'drummer' | 'keyboardist';
  group: THREE.Group;
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
  baseY: number;
  baseRotY: number;
  phase: number;
}

export interface BuiltCenterpiece {
  group: THREE.Group;
  obstacleBoxes: Array<{ cx: number; cz: number; w: number; d: number; pad?: number }>;
  obstacleCircles: Array<{ cx: number; cz: number; r: number }>;
  fixtures: CenterpieceBeamFixture[];
  nightPointAnchors: Array<{ x: number; y: number; z: number; color: number; intensity: number; distance: number }>;
  bandPerformers: BandPerformerHandle[];
}

/**
 * Draws a crisp printed banner texture whose canvas pixel aspect ratio EXACTLY matches
 * the target 3D plane dimensions (planeW / planeH) — guaranteeing ZERO squashed ("gepeng")
 * text and generous, balanced editorial whitespace!
 */
function createBannerTexture(
  tracker: ResourceTracker,
  opts: {
    planeW: number;
    planeH: number;
    bgHex: string;
    accentHex: string;
    secondaryHex?: string;
    title: string;
    subtitle?: string;
    yearBadge?: string;
    vertical?: boolean;
    maxAnisotropy: number;
  },
): THREE.CanvasTexture {
  const { planeW, planeH, bgHex, accentHex, secondaryHex, title, subtitle, yearBadge, vertical, maxAnisotropy } = opts;
  const aspect = Math.max(0.15, planeW / Math.max(0.05, planeH));
  let width: number;
  let height: number;
  if (vertical || aspect < 1) {
    height = 1024;
    width = Math.max(160, Math.round(height * aspect));
  } else {
    // High resolution while strictly preserving exact 1:1 planeW / planeH ratio
    height = aspect > 6 ? 192 : aspect > 3 ? 256 : 512;
    width = Math.round(height * aspect);
    if (width > 2048) {
      width = 2048;
      height = Math.max(96, Math.round(width / aspect));
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, bgHex);
    grad.addColorStop(1, '#1A104B');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    if (vertical) {
      // Diagonal geometric festival ribbon stripes with generous vertical breathing room
      ctx.fillStyle = accentHex;
      ctx.beginPath();
      ctx.moveTo(0, height * 0.13);
      ctx.lineTo(width, height * 0.07);
      ctx.lineTo(width, height * 0.13);
      ctx.lineTo(0, height * 0.19);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = secondaryHex ?? '#B6F51B';
      ctx.beginPath();
      ctx.moveTo(0, height * 0.83);
      ctx.lineTo(width, height * 0.78);
      ctx.lineTo(width, height * 0.84);
      ctx.lineTo(0, height * 0.89);
      ctx.closePath();
      ctx.fill();

      // Framed center text card with clean inner margins
      const padX = width * 0.11;
      const boxY = height * 0.34;
      const boxH = height * 0.32;
      ctx.fillStyle = 'rgba(20, 14, 52, 0.76)';
      ctx.fillRect(padX, boxY, width - padX * 2, boxH);
      ctx.strokeStyle = secondaryHex ?? '#B6F51B';
      ctx.lineWidth = Math.max(4, Math.round(width * 0.02));
      ctx.strokeRect(padX, boxY, width - padX * 2, boxH);

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#FFFFFF';
      const lines = title.split('\n');
      const maxLineW = (width - padX * 2) * 0.82;
      let fontSize = Math.round(Math.min(width * 0.18, (boxH / Math.max(lines.length, 1)) * 0.56));
      ctx.font = `900 ${fontSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
      for (const line of lines) {
        while (ctx.measureText(line).width > maxLineW && fontSize > 16) {
          fontSize -= 2;
          ctx.font = `900 ${fontSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
        }
      }
      const lineH = fontSize * 1.32;
      lines.forEach((line, idx) => {
        const yOff = height * 0.5 + (idx - (lines.length - 1) / 2) * lineH;
        ctx.fillText(line, width / 2, yOff);
      });
    } else {
      // Proportional horizontal padding so text NEVER hugs edges or looks cramped
      const sidePad = Math.max(height * 0.4, width * 0.055);
      if (yearBadge) {
        // Right-hand diagonal accent badge block
        const badgeStart = width * 0.76;
        const badgeEnd = width * 0.94;
        const slant = Math.min(height * 0.35, width * 0.045);

        ctx.fillStyle = accentHex;
        ctx.beginPath();
        ctx.moveTo(badgeStart + slant, 0);
        ctx.lineTo(badgeEnd + slant * 0.4, 0);
        ctx.lineTo(badgeEnd - slant * 0.4, height);
        ctx.lineTo(badgeStart - slant, height);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = secondaryHex ?? '#B6F51B';
        const stripeW = Math.max(6, Math.round(width * 0.01));
        ctx.beginPath();
        ctx.moveTo(badgeStart + slant - stripeW * 2, 0);
        ctx.lineTo(badgeStart + slant - stripeW, 0);
        ctx.lineTo(badgeStart - slant - stripeW, height);
        ctx.lineTo(badgeStart - slant - stripeW * 2, height);
        ctx.closePath();
        ctx.fill();

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#FFFFFF';
        let badgeSize = Math.round(height * 0.44);
        const badgeBoxW = (badgeEnd - badgeStart) * 0.72;
        ctx.font = `900 ${badgeSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
        while (ctx.measureText(yearBadge).width > badgeBoxW && badgeSize > 16) {
          badgeSize -= 2;
          ctx.font = `900 ${badgeSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
        }
        ctx.fillText(yearBadge, (badgeStart + badgeEnd) * 0.5, height * 0.52);
      } else {
        // Clean slim architectural accent bars at top & bottom (leaves 76% clean vertical space!)
        ctx.fillStyle = accentHex;
        ctx.fillRect(0, 0, width, Math.max(6, Math.round(height * 0.065)));
        if (secondaryHex) {
          ctx.fillStyle = secondaryHex;
          ctx.fillRect(0, height - Math.max(6, Math.round(height * 0.065)), width, Math.max(6, Math.round(height * 0.065)));
        }
      }

      // Clean subtle left chevron accent inside margin
      ctx.strokeStyle = secondaryHex ?? '#B6F51B';
      ctx.lineWidth = Math.max(3, Math.round(height * 0.032));
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      const chevX = sidePad * 0.42;
      const chevW = Math.min(height * 0.24, sidePad * 0.28);
      ctx.beginPath();
      ctx.moveTo(chevX, height * 0.30);
      ctx.lineTo(chevX + chevW, height * 0.50);
      ctx.lineTo(chevX, height * 0.70);
      ctx.stroke();

      // Main Title + Optional Subtitle with generous breathing whitespace!
      const textLeft = sidePad;
      const textRight = yearBadge ? width * 0.71 : width - sidePad;
      const textAreaW = Math.max(80, textRight - textLeft);
      const textCenterX = (textLeft + textRight) * 0.5;

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#FFFFFF';
      let fontSize = Math.round(height * (subtitle ? 0.28 : 0.42));
      ctx.font = `900 ${fontSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
      while (ctx.measureText(title).width > textAreaW && fontSize > 14) {
        fontSize -= 2;
        ctx.font = `900 ${fontSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
      }
      ctx.fillText(title, textCenterX, subtitle ? height * 0.41 : height * 0.52);

      if (subtitle) {
        ctx.fillStyle = secondaryHex ?? '#B6F51B';
        let subSize = Math.round(height * 0.135);
        ctx.font = `800 ${subSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
        while (ctx.measureText(subtitle).width > textAreaW && subSize > 11) {
          subSize -= 1;
          ctx.font = `800 ${subSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
        }
        ctx.fillText(subtitle, textCenterX, height * 0.71);
      }
    }
  }
  const tex = tracker.trackTex(new THREE.CanvasTexture(canvas));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Helper to build a true open 3D metallic LEGO box-truss vertical tower
 * (4 corner chord rails + horizontal rungs + diagonal cross struts) — zero solid grey slabs!
 */
function buildOpenTrussTower(
  parent: THREE.Object3D,
  tracker: ResourceTracker,
  mats: LegoMaterialBank,
  cx: number,
  bottomY: number,
  cz: number,
  height: number,
  width = 0.52,
  color: number = TIX_LEGO.TRUSS_SILVER,
) {
  const half = width / 2;
  const railThick = 0.068;
  const trussMat = mats.plastic(color, { metalness: 0.56, roughness: 0.34, noBump: true });

  // 4 vertical corner chords
  const chordGeo = tracker.trackGeo(new THREE.BoxGeometry(railThick, height, railThick));
  [
    [-half, -half],
    [half, -half],
    [-half, half],
    [half, half],
  ].forEach(([ox, oz]) => {
    const chord = new THREE.Mesh(chordGeo, trussMat);
    chord.position.set(cx + ox, bottomY + height / 2, cz + oz);
    chord.castShadow = true;
    chord.receiveShadow = true;
    parent.add(chord);
  });

  // Horizontal rung collars & crisp diagonal cross-struts along bays
  const bays = Math.max(4, Math.round(height / 0.72));
  const bayH = height / bays;
  const rungGeoX = tracker.trackGeo(new THREE.BoxGeometry(width, 0.048, 0.048));
  const rungGeoZ = tracker.trackGeo(new THREE.BoxGeometry(0.048, 0.048, width));
  const diagLen = Math.hypot(width, bayH);
  const diagAngle = Math.atan2(width, bayH);
  const diagGeo = tracker.trackGeo(new THREE.BoxGeometry(0.036, diagLen, 0.036));

  for (let b = 0; b <= bays; b++) {
    const ry = bottomY + b * bayH;
    // Front & back horizontal rungs
    [-half, half].forEach((oz) => {
      const r = new THREE.Mesh(rungGeoX, trussMat);
      r.position.set(cx, ry, cz + oz);
      r.castShadow = true;
      parent.add(r);
    });
    // Left & right horizontal rungs
    [-half, half].forEach((ox) => {
      const r = new THREE.Mesh(rungGeoZ, trussMat);
      r.position.set(cx + ox, ry, cz);
      r.castShadow = true;
      parent.add(r);
    });

    if (b < bays) {
      const midY = ry + bayH / 2;
      const sign = b % 2 === 0 ? 1 : -1;
      // Front & rear diagonal cross bracing
      [-half, half].forEach((oz) => {
        const d = new THREE.Mesh(diagGeo, trussMat);
        d.position.set(cx, midY, cz + oz);
        d.rotation.z = sign * diagAngle;
        parent.add(d);
      });
      // Left & right side diagonal bracing
      [-half, half].forEach((ox) => {
        const d = new THREE.Mesh(diagGeo, trussMat);
        d.position.set(cx + ox, midY, cz);
        d.rotation.x = -sign * diagAngle;
        parent.add(d);
      });
    }
  }
}

/**
 * Helper to build a horizontal open 3D box-truss beam spanning along X or Z.
 */
function buildHorizontalTrussBeam(
  parent: THREE.Object3D,
  tracker: ResourceTracker,
  mats: LegoMaterialBank,
  cx: number,
  bottomY: number,
  cz: number,
  length: number,
  axis: 'x' | 'z',
  crossSize = 0.48,
  color: number = TIX_LEGO.TRUSS_SILVER,
) {
  const half = crossSize / 2;
  const rail = 0.062;
  const trussMat = mats.plastic(color, { metalness: 0.56, roughness: 0.34, noBump: true });
  const centerY = bottomY + half;

  const chordGeo =
    axis === 'x'
      ? tracker.trackGeo(new THREE.BoxGeometry(length, rail, rail))
      : tracker.trackGeo(new THREE.BoxGeometry(rail, rail, length));

  [
    [-half, -half],
    [half, -half],
    [-half, half],
    [half, half],
  ].forEach(([o1, o2]) => {
    const chord = new THREE.Mesh(chordGeo, trussMat);
    if (axis === 'x') {
      chord.position.set(cx, centerY + o1, cz + o2);
    } else {
      chord.position.set(cx + o2, centerY + o1, cz);
    }
    chord.castShadow = true;
    parent.add(chord);
  });

  const segs = Math.max(4, Math.round(length / 0.78));
  const step = length / segs;
  const vertRungGeo = tracker.trackGeo(new THREE.BoxGeometry(0.044, crossSize, 0.044));
  const crossRungGeo =
    axis === 'x'
      ? tracker.trackGeo(new THREE.BoxGeometry(0.044, 0.044, crossSize))
      : tracker.trackGeo(new THREE.BoxGeometry(crossSize, 0.044, 0.044));

  for (let i = 0; i <= segs; i++) {
    const pos = -length / 2 + i * step;
    [-half, half].forEach((side) => {
      const vr = new THREE.Mesh(vertRungGeo, trussMat);
      if (axis === 'x') vr.position.set(cx + pos, centerY, cz + side);
      else vr.position.set(cx + side, centerY, cz + pos);
      parent.add(vr);

      const cr = new THREE.Mesh(crossRungGeo, trussMat);
      if (axis === 'x') cr.position.set(cx + pos, centerY + side, cz);
      else cr.position.set(cx, centerY + side, cz + pos);
      parent.add(cr);
    });
  }
}

/**
 * Adds a sleek LEGO hanging moving-head par-can light with an animated Istora volumetric cone!
 */
function addMovingHeadSpotlight(
  parent: THREE.Object3D,
  tracker: ResourceTracker,
  mats: LegoMaterialBank,
  fixtures: CenterpieceBeamFixture[],
  opts: {
    x: number;
    y: number;
    z: number;
    colorA: number;
    colorB: number;
    basePitch: number;
    baseYaw: number;
    sweepAmpYaw: number;
    sweepAmpPitch: number;
    sweepSpeed: number;
    phase: number;
    beamLen?: number;
    beamTopR?: number;
    beamBotR?: number;
    maxOpacity?: number;
    upsideDown?: boolean;
  },
) {
  // Mounting yoke bracket
  const housing = new THREE.Group();
  housing.position.set(opts.x, opts.y, opts.z);
  addLegoBrick(housing, tracker, mats, 0, opts.upsideDown ? 0 : -0.14, 0, 0.26, 0.14, 0.26, TIX_LEGO.OBSIDIAN, {
    noBump: true,
  });

  // Gimbal pivot that sweeps smoothly like an Istora concert moving-head!
  const pivot = new THREE.Group();
  pivot.position.set(0, opts.upsideDown ? 0.22 : -0.24, 0);
  pivot.rotation.order = 'YXZ';
  pivot.rotation.y = opts.baseYaw;
  pivot.rotation.x = opts.basePitch;

  // Par-can lamp body barrel
  const barrel = new THREE.Mesh(
    tracker.trackGeo(new THREE.CylinderGeometry(0.14, 0.18, 0.34, 10)),
    mats.plastic(TIX_LEGO.OBSIDIAN, { roughness: 0.45, metalness: 0.25, noBump: true }),
  );
  barrel.castShadow = true;
  pivot.add(barrel);

  // Glowing lens cap
  const lensMat = tracker.trackMat(
    new THREE.MeshStandardMaterial({
      color: opts.colorA,
      emissive: new THREE.Color(opts.colorA),
      emissiveIntensity: 0.85,
      roughness: 0.2,
    }),
  );
  const lens = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(0.14, 0.14, 0.05, 10)), lensMat);
  lens.position.y = opts.upsideDown ? 0.18 : -0.18;
  pivot.add(lens);

  // Smooth volumetric cone (points -Y from emitter; flipped +Y if floor uplight)
  const { mesh: beamMesh, uniforms: beamUniforms } = createVolumetricBeamMesh(
    tracker,
    opts.colorA,
    opts.beamTopR ?? 0.15,
    opts.beamBotR ?? 1.95,
    opts.beamLen ?? 12.5,
  );
  beamMesh.position.y = opts.upsideDown ? 0.18 : -0.18;
  if (opts.upsideDown) {
    beamMesh.rotation.x = Math.PI;
  }
  pivot.add(beamMesh);

  housing.add(pivot);
  parent.add(housing);

  fixtures.push({
    pivot,
    beamUniforms,
    lensMat,
    basePitch: opts.basePitch,
    baseYaw: opts.baseYaw,
    sweepAmpYaw: opts.sweepAmpYaw,
    sweepAmpPitch: opts.sweepAmpPitch,
    sweepSpeed: opts.sweepSpeed,
    phase: opts.phase,
    colorA: new THREE.Color(opts.colorA),
    colorB: new THREE.Color(opts.colorB),
    maxOpacity: opts.maxOpacity ?? 0.28,
  });
}

/**
 * Builds one of 8 distinct, zero-crash, super-neat LEGO Event Centerpieces
 * matching all 8 official standardized TixFly Event Categories:
 * music | sports | activation | expo | themepark | hybrid | conference | tours
 */
export function buildEventCenterpiece(
  eventType: EventTypeId,
  biomeId: BiomeId,
  maxAnisotropy: number,
  langId: 'en' | 'id',
  tracker: ResourceTracker,
  mats: LegoMaterialBank,
  studs: StudBatcher,
  faceTex: THREE.CanvasTexture,
  centerZ = -14.8,
): BuiltCenterpiece {
  const biome = BIOMES[biomeId];
  const group = new THREE.Group();
  const fixtures: CenterpieceBeamFixture[] = [];
  const nightPointAnchors: BuiltCenterpiece['nightPointAnchors'] = [];
  const obstacleBoxes: BuiltCenterpiece['obstacleBoxes'] = [];
  const obstacleCircles: BuiltCenterpiece['obstacleCircles'] = [];
  const bandPerformers: BandPerformerHandle[] = [];

  // Grounding soft AO contact shadow under the entire centerpiece footprint
  mats.addContactShadow(group, 0, 0, 0, 14.5, 8.6, 0.54);

  // =========================================================================
  // 1. MUSIC & CONCERTS: PRO OPEN-TRUSS LEGO FESTIVAL STAGE
  // =========================================================================
  if (eventType === 'music') {
    const deckH = 0.88;
    const deckW = 11.4;
    const deckD = 5.6;

    // Stage Deck (dark architectural base + brushed light-gray LEGO deck top + front skirt banner)
    addLegoBrick(group, tracker, mats, 0, 0, 0, deckW, 0.72, deckD, TIX_LEGO.DEEP);
    addLegoBrick(group, tracker, mats, 0, 0.72, 0, deckW + 0.14, 0.16, deckD + 0.14, TIX_LEGO.LIGHT_GRAY, {
      roughness: 0.56,
    });
    // Subtle dark front lip trim
    addLegoBrick(group, tracker, mats, 0, 0.72, deckD / 2 + 0.09, deckW + 0.18, 0.16, 0.06, TIX_LEGO.OBSIDIAN);

    // Front Stage Skirt Printed Banner (exact 1:1 planeW/planeH ratio!)
    const skirtTex = createBannerTexture(tracker, {
      planeW: deckW - 0.1,
      planeH: 0.68,
      bgHex: '#4325CC',
      accentHex: '#F06529',
      secondaryHex: '#B6F51B',
      title: langId === 'id' ? 'SATU PANGGUNG · SATU PENGALAMAN · TIXFLY LIVE' : 'ONE STAGE · ONE EXPERIENCE · TIXFLY LIVE',
      maxAnisotropy,
    });
    const skirtMesh = new THREE.Mesh(
      tracker.trackGeo(new THREE.PlaneGeometry(deckW - 0.1, 0.68)),
      tracker.trackMat(
        new THREE.MeshStandardMaterial({
          map: skirtTex,
          emissiveMap: skirtTex,
          emissive: new THREE.Color(0xffffff),
          emissiveIntensity: 0.22,
          roughness: 0.55,
        }),
      ),
    );
    skirtMesh.position.set(0, 0.36, deckD / 2 + 0.04);
    skirtMesh.userData.nightGlow = true;
    skirtMesh.userData.dayEmissive = 0.18;
    skirtMesh.userData.nightEmissive = 0.72;
    group.add(skirtMesh);

    // 4 Open Silver Metallic 3D Box-Truss Towers (see-through lattice like image_23b16a90.png!)
    const trussH = 4.65;
    const tx = 5.2;
    const tzFront = 2.3;
    const tzBack = -2.3;
    buildOpenTrussTower(group, tracker, mats, -tx, deckH, tzFront, trussH);
    buildOpenTrussTower(group, tracker, mats, tx, deckH, tzFront, trussH);
    buildOpenTrussTower(group, tracker, mats, -tx, deckH, tzBack, trussH);
    buildOpenTrussTower(group, tracker, mats, tx, deckH, tzBack, trussH);

    // Overhead Open Box-Truss Roof Perimeter Ring + Mid Lighting Crossbars!
    const roofY = deckH + trussH;
    buildHorizontalTrussBeam(group, tracker, mats, 0, roofY, tzFront, tx * 2 + 0.52, 'x');
    buildHorizontalTrussBeam(group, tracker, mats, 0, roofY, tzBack, tx * 2 + 0.52, 'x');
    buildHorizontalTrussBeam(group, tracker, mats, -tx, roofY, 0, tzFront - tzBack + 0.52, 'z');
    buildHorizontalTrussBeam(group, tracker, mats, tx, roofY, 0, tzFront - tzBack + 0.52, 'z');
    // Interior lighting cross trusses
    buildHorizontalTrussBeam(group, tracker, mats, 0, roofY, 0.0, tx * 2 - 0.52, 'x', 0.36);

    // Iconic Full-Width Top Fascia Header Banner (mounted cleanly in front of front truss, 1:1 aspect ratio!)
    const headerTex = createBannerTexture(tracker, {
      planeW: 11.24,
      planeH: 1.04,
      bgHex: '#5232E5',
      accentHex: '#F06529',
      secondaryHex: '#B6F51B',
      title: `TIXFLY ${biome.defaultCity.toUpperCase()} FEST`,
      yearBadge: '2026',
      maxAnisotropy,
    });
    const headerBack = addLegoBrick(group, tracker, mats, 0, roofY, tzFront + 0.36, 11.4, 1.12, 0.14, TIX_LEGO.DEEP);
    headerBack.castShadow = true;
    const headerFace = new THREE.Mesh(
      tracker.trackGeo(new THREE.PlaneGeometry(11.24, 1.04)),
      tracker.trackMat(
        new THREE.MeshStandardMaterial({
          map: headerTex,
          emissiveMap: headerTex,
          emissive: new THREE.Color(0xffffff),
          emissiveIntensity: 0.16,
          roughness: 0.45,
        }),
      ),
    );
    headerFace.position.set(0, roofY + 0.56, tzFront + 0.445);
    headerFace.userData.nightGlow = true;
    headerFace.userData.dayEmissive = 0.16;
    headerFace.userData.nightEmissive = 0.58;
    group.add(headerFace);

    // Twin Tall Vertical Hanging Side Banners (exact 1:1 aspect ratio 1.56 x 4.34!)
    const leftBannerTex = createBannerTexture(tracker, {
      planeW: 1.56,
      planeH: 4.34,
      bgHex: '#5232E5',
      accentHex: '#F06529',
      secondaryHex: '#B6F51B',
      title: 'TIXFLY\nLIVE\n2026',
      vertical: true,
      maxAnisotropy,
    });
    const rightBannerTex = createBannerTexture(tracker, {
      planeW: 1.56,
      planeH: 4.34,
      bgHex: '#4222CC',
      accentHex: '#0EA5E9',
      secondaryHex: '#B6F51B',
      title: 'ONE\nEVENT\nWORLD',
      vertical: true,
      maxAnisotropy,
    });
    [
      { x: -4.15, tex: leftBannerTex },
      { x: 4.15, tex: rightBannerTex },
    ].forEach(({ x, tex }) => {
      addLegoBrick(group, tracker, mats, x, deckH + 0.12, tzFront + 0.34, 1.62, 4.42, 0.08, TIX_LEGO.DEEP);
      const bPlane = new THREE.Mesh(
        tracker.trackGeo(new THREE.PlaneGeometry(1.56, 4.34)),
        tracker.trackMat(
          new THREE.MeshStandardMaterial({
            map: tex,
            emissiveMap: tex,
            emissive: new THREE.Color(0xffffff),
            emissiveIntensity: 0.14,
            roughness: 0.48,
          }),
        ),
      );
      bPlane.position.set(x, deckH + 2.33, tzFront + 0.39);
      bPlane.userData.nightGlow = true;
      bPlane.userData.dayEmissive = 0.14;
      bPlane.userData.nightEmissive = 0.52;
      group.add(bPlane);
    });

    // Rear Printed Stage Backdrop Canvas inside the open truss bay (exact 8.0 x 4.0 aspect ratio!)
    const backdropTex = createBannerTexture(tracker, {
      planeW: 8.0,
      planeH: 4.0,
      bgHex: '#3B1FC4',
      accentHex: '#F06529',
      secondaryHex: '#B6F51B',
      title: biome.name[langId].toUpperCase(),
      subtitle: `TIXFLY CONCERT STAGE · ${biome.defaultCity.toUpperCase()}`,
      maxAnisotropy,
    });
    addLegoBrick(group, tracker, mats, 0, deckH + 0.25, tzBack + 0.18, 8.2, 4.18, 0.12, TIX_LEGO.OBSIDIAN);
    const backdropPlane = new THREE.Mesh(
      tracker.trackGeo(new THREE.PlaneGeometry(8.0, 4.0)),
      tracker.trackMat(
        new THREE.MeshStandardMaterial({
          map: backdropTex,
          emissiveMap: backdropTex,
          emissive: new THREE.Color(0xffffff),
          emissiveIntensity: 0.18,
          roughness: 0.42,
        }),
      ),
    );
    backdropPlane.position.set(0, deckH + 2.34, tzBack + 0.255);
    backdropPlane.userData.nightGlow = true;
    backdropPlane.userData.dayEmissive = 0.18;
    backdropPlane.userData.nightEmissive = 0.68;
    group.add(backdropPlane);

    // Left-Side Stepped Metallic LEGO Staircase with Handrail (matching image_23b16a90.png!)
    const stairX = -6.3;
    for (let s = 0; s < 4; s++) {
      const sh = 0.22;
      const sy = s * sh;
      const sz = 2.15 - s * 0.46;
      addLegoBrick(group, tracker, mats, stairX, sy, sz, 1.1, sh, 0.44, TIX_LEGO.TRUSS_SILVER, {
        metalness: 0.52,
        roughness: 0.38,
      });
    }
    // Stair landing cleanly behind top step (step 3 ends at z=0.55 -> landing spans -0.24..0.54)
    addLegoBrick(group, tracker, mats, stairX, 0.88 - 0.16, 0.15, 1.12, 0.16, 0.78, TIX_LEGO.TRUSS_SILVER, {
      metalness: 0.52,
      roughness: 0.38,
    });
    const railMat = mats.plastic(TIX_LEGO.TRUSS_SILVER, { metalness: 0.6, roughness: 0.32, noBump: true });
    [-0.52, 0.52].forEach((ox) => {
      const postLow = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(0.055, 0.88, 0.055)), railMat);
      postLow.position.set(stairX + ox, 0.44, 2.28);
      const postHigh = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(0.055, 0.92, 0.055)), railMat);
      postHigh.position.set(stairX + ox, 1.32, 0.42);
      const bar = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(0.055, 0.055, 2.08)), railMat);
      bar.position.set(stairX + ox, 1.32, 1.35);
      bar.rotation.x = 0.42;
      group.add(postLow, postHigh, bar);
    });

    // Right-Side Deck Safety Handrail (matching image_23b16a90.png!)
    [0.05, 1.25].forEach((rz) => {
      const post = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(0.06, 0.92, 0.06)), railMat);
      post.position.set(5.45, deckH + 0.46, rz);
      group.add(post);
    });
    [0.45, 0.88].forEach((ry) => {
      const bar = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(0.055, 0.055, 1.32)), railMat);
      bar.position.set(5.45, deckH + ry, 0.65);
      group.add(bar);
    });

    // Front-Lip Stage Equipment: 2 Wedge Floor Monitors + 3 Compact Moving-Head Wash Lights!
    [-1.4, 1.4].forEach((mx) => {
      const wedge = new THREE.Group();
      addLegoBrick(wedge, tracker, mats, 0, 0, 0, 1.08, 0.42, 0.56, TIX_LEGO.DARK_GRAY);
      const grille = addLegoBrick(wedge, tracker, mats, 0, 0.14, -0.26, 0.92, 0.28, 0.08, TIX_LEGO.OBSIDIAN);
      grille.rotation.x = -0.35;
      wedge.position.set(mx, deckH, 2.15);
      group.add(wedge);
    });
    // 3 Floor Uplight Moving-Heads along front lip
    [
      { x: -2.65, cA: 0x7c4dff, cB: 0x38bdf8, ph: 0.4 },
      { x: 0, cA: 0xb6f51b, cB: 0x7c4dff, ph: 1.9 },
      { x: 2.65, cA: 0x38bdf8, cB: 0xf59e0b, ph: 3.4 },
    ].forEach((fl) => {
      addMovingHeadSpotlight(group, tracker, mats, fixtures, {
        x: fl.x,
        y: deckH,
        z: 2.22,
        colorA: fl.cA,
        colorB: fl.cB,
        basePitch: -0.28,
        baseYaw: 0,
        sweepAmpYaw: 0.55,
        sweepAmpPitch: 0.16,
        sweepSpeed: 0.36,
        phase: fl.ph,
        beamLen: 10.5,
        beamTopR: 0.12,
        beamBotR: 1.5,
        maxOpacity: 0.2,
        upsideDown: true,
      });
    });

    // 4 Overhead Hanging Istora-Style Sweeping Par-Can Moving Heads under Front Top Truss!
    [
      { x: -2.55, cA: 0x8b5cf6, cB: 0x38bdf8, baseYaw: 0.28, ph: 0.0 },
      { x: -0.85, cA: 0x38bdf8, cB: 0xb6f51b, baseYaw: 0.1, ph: 1.4 },
      { x: 0.85, cA: 0xb6f51b, cB: 0xf59e0b, baseYaw: -0.1, ph: 2.8 },
      { x: 2.55, cA: 0xf59e0b, cB: 0x8b5cf6, baseYaw: -0.28, ph: 4.2 },
    ].forEach((ov) => {
      addMovingHeadSpotlight(group, tracker, mats, fixtures, {
        x: ov.x,
        y: roofY - 0.05,
        z: tzFront - 0.05,
        colorA: ov.cA,
        colorB: ov.cB,
        basePitch: 0.48,
        baseYaw: ov.baseYaw,
        sweepAmpYaw: 0.52,
        sweepAmpPitch: 0.24,
        sweepSpeed: 0.32,
        phase: ov.ph,
        beamLen: 15.5,
        beamTopR: 0.16,
        beamBotR: 2.55,
        maxOpacity: 0.26,
      });
    });

    // =========================================================================
    // LIVE 5-PIECE LEGO CONCERT BAND ON STAGE (SHOW IN PROGRESS!)
    // =========================================================================
    const chromeMat = mats.plastic(TIX_LEGO.TRUSS_SILVER, {
      metalness: 0.85,
      roughness: 0.22,
      surface: 'metal',
    });
    const brassMat = mats.plastic(TIX_LEGO.SUN_GOLD, {
      metalness: 0.88,
      roughness: 0.24,
      surface: 'metal',
    });

    // Helper: Sculpted LEGO Electric Guitar / Bass
    const buildGuitar = (bodyColor: number, isBass = false) => {
      const g = new THREE.Group();
      addLegoBrick(g, tracker, mats, 0, -0.1, 0, 0.28, 0.22, 0.06, bodyColor);
      addLegoBrick(g, tracker, mats, -0.1, 0.02, 0, 0.14, 0.1, 0.055, TIX_LEGO.WHITE);
      const neckLen = isBass ? 0.52 : 0.42;
      addLegoBrick(g, tracker, mats, 0.14 + neckLen / 2, -0.02, 0, neckLen, 0.06, 0.04, TIX_LEGO.WOOD_LIGHT);
      addLegoBrick(g, tracker, mats, 0.18 + neckLen, -0.02, 0, 0.11, 0.09, 0.045, TIX_LEGO.OBSIDIAN);
      return g;
    };

    // 1) Center-Back Elevated Drum Riser + Full LEGO Drum Kit + Seated Drummer
    const riserH = 0.24;
    const drumY = deckH + riserH;
    addLegoBrick(group, tracker, mats, 0, deckH, -1.05, 2.75, riserH, 1.65, TIX_LEGO.OBSIDIAN);
    addLegoBrick(group, tracker, mats, 0, deckH + riserH - 0.05, -0.22, 2.75, 0.05, 0.06, TIX_LEGO.LIME, {
      emissive: TIX_LEGO.LIME,
      emissiveIntensity: 0.6,
    });

    // Kick Drum (facing audience +Z with TixFly Purple shell & glowing Lime drumhead ring)
    const kickShell = new THREE.Mesh(
      tracker.trackGeo(new THREE.CylinderGeometry(0.42, 0.42, 0.46, 18)),
      mats.plastic(TIX_LEGO.PURPLE, { roughness: 0.28, clearcoat: 0.6 }),
    );
    kickShell.rotation.x = Math.PI / 2;
    kickShell.position.set(0, drumY + 0.42, -0.68);
    kickShell.castShadow = true;
    group.add(kickShell);

    const kickHead = new THREE.Mesh(
      tracker.trackGeo(new THREE.CylinderGeometry(0.36, 0.36, 0.04, 18)),
      mats.plastic(TIX_LEGO.WHITE, { roughness: 0.42 }),
    );
    kickHead.rotation.x = Math.PI / 2;
    kickHead.position.set(0, drumY + 0.42, -0.44);
    group.add(kickHead);

    const kickBadge = new THREE.Mesh(
      tracker.trackGeo(new THREE.CylinderGeometry(0.14, 0.14, 0.045, 14)),
      mats.plastic(TIX_LEGO.LIME, { emissive: TIX_LEGO.LIME, emissiveIntensity: 0.45 }),
    );
    kickBadge.rotation.x = Math.PI / 2;
    kickBadge.position.set(0, drumY + 0.42, -0.43);
    group.add(kickBadge);

    // Twin Rack Toms, Snare Drum & Floor Tom
    [
      { x: -0.22, y: 0.88, z: -0.72, r: 0.16, h: 0.18 },
      { x: 0.22, y: 0.88, z: -0.72, r: 0.16, h: 0.18 },
      { x: -0.46, y: 0.62, z: -0.96, r: 0.17, h: 0.14 },
      { x: 0.52, y: 0.5, z: -0.98, r: 0.22, h: 0.34 },
    ].forEach((t) => {
      const tom = new THREE.Mesh(
        tracker.trackGeo(new THREE.CylinderGeometry(t.r, t.r, t.h, 14)),
        mats.plastic(TIX_LEGO.PURPLE_BRIGHT, { roughness: 0.32 }),
      );
      tom.position.set(t.x, drumY + t.y, t.z);
      tom.castShadow = true;
      const topHead = new THREE.Mesh(
        tracker.trackGeo(new THREE.CylinderGeometry(t.r * 0.92, t.r * 0.92, 0.02, 14)),
        mats.plastic(TIX_LEGO.WHITE, { roughness: 0.4 }),
      );
      topHead.position.set(t.x, drumY + t.y + t.h / 2 + 0.01, t.z);
      group.add(tom, topHead);
    });

    // 3 Brushed-Gold Brass Cymbals on Chrome Stands (Hi-Hat, Crash, Ride)
    [
      { x: -0.76, y: 0.95, z: -0.82, r: 0.22, tilt: 0.1 },
      { x: -0.58, y: 1.24, z: -0.62, r: 0.28, tilt: 0.22 },
      { x: 0.68, y: 1.18, z: -0.66, r: 0.3, tilt: -0.18 },
    ].forEach((cym) => {
      const stand = new THREE.Mesh(
        tracker.trackGeo(new THREE.CylinderGeometry(0.025, 0.03, cym.y, 8)),
        chromeMat,
      );
      stand.position.set(cym.x, drumY + cym.y / 2, cym.z);
      const disc = new THREE.Mesh(
        tracker.trackGeo(new THREE.CylinderGeometry(cym.r, cym.r * 1.05, 0.025, 16)),
        brassMat,
      );
      disc.position.set(cym.x, drumY + cym.y + 0.02, cym.z);
      disc.rotation.z = cym.tilt;
      group.add(stand, disc);
    });

    // Drum Throne & Seated LEGO Drummer holding twin drumsticks
    addLegoBrick(group, tracker, mats, 0, drumY, -1.32, 0.34, 0.34, 0.34, TIX_LEGO.DARK_GRAY);
    const drummerFig = buildLegoMinifig(
      tracker,
      mats,
      faceTex,
      TIX_LEGO.CORAL_RED,
      TIX_LEGO.OBSIDIAN,
      'cap',
      TIX_LEGO.LIME,
      false,
      true,
    );
    drummerFig.group.position.set(0, drumY + 0.03, -1.32);
    drummerFig.leftArm.rotation.x = -0.95;
    drummerFig.rightArm.rotation.x = -1.15;
    // Wooden drumsticks in drummer's hands
    const stickGeo = tracker.trackGeo(new THREE.CylinderGeometry(0.015, 0.018, 0.34, 6));
    const stickMat = mats.plastic(TIX_LEGO.WOOD_LIGHT, { roughness: 0.5 });
    const lStick = new THREE.Mesh(stickGeo, stickMat);
    lStick.position.set(-0.02, -0.32, 0.14);
    lStick.rotation.x = Math.PI / 2.2;
    drummerFig.leftArm.add(lStick);
    const rStick = new THREE.Mesh(stickGeo, stickMat);
    rStick.position.set(0.02, -0.32, 0.14);
    rStick.rotation.x = Math.PI / 2.2;
    drummerFig.rightArm.add(rStick);
    group.add(drummerFig.group);
    bandPerformers.push({
      role: 'drummer',
      group: drummerFig.group,
      leftArm: drummerFig.leftArm,
      rightArm: drummerFig.rightArm,
      baseY: drumY + 0.03,
      baseRotY: 0,
      phase: 0.0,
    });

    // 2) Lead Vocalist (Center Front) + Chrome Microphone Stand
    const micBase = new THREE.Mesh(
      tracker.trackGeo(new THREE.CylinderGeometry(0.16, 0.18, 0.04, 12)),
      mats.plastic(TIX_LEGO.OBSIDIAN),
    );
    micBase.position.set(0, deckH + 0.02, 1.48);
    const micPole = new THREE.Mesh(
      tracker.trackGeo(new THREE.CylinderGeometry(0.022, 0.025, 0.96, 8)),
      chromeMat,
    );
    micPole.position.set(0, deckH + 0.5, 1.48);
    const micHead = new THREE.Mesh(
      tracker.trackGeo(new THREE.SphereGeometry(0.065, 10, 10)),
      chromeMat,
    );
    micHead.position.set(0, deckH + 1.0, 1.42);
    group.add(micBase, micPole, micHead);

    const vocalistFig = buildLegoMinifig(
      tracker,
      mats,
      faceTex,
      TIX_LEGO.PURPLE_BRIGHT,
      TIX_LEGO.OBSIDIAN,
      'hair',
      TIX_LEGO.OBSIDIAN,
    );
    vocalistFig.group.position.set(0, deckH, 1.08);
    vocalistFig.leftArm.rotation.x = -0.85;
    vocalistFig.rightArm.rotation.x = -2.05;
    group.add(vocalistFig.group);
    bandPerformers.push({
      role: 'vocalist',
      group: vocalistFig.group,
      leftArm: vocalistFig.leftArm,
      rightArm: vocalistFig.rightArm,
      baseY: deckH,
      baseRotY: 0,
      phase: 0.6,
    });

    // 3) Lead Guitarist (Stage Left) + Electric Guitar + Amp Stack
    addLegoBrick(group, tracker, mats, -3.55, deckH, -0.65, 0.95, 1.15, 0.58, TIX_LEGO.OBSIDIAN);
    addLegoBrick(group, tracker, mats, -3.55, deckH + 0.14, -0.34, 0.78, 0.86, 0.04, TIX_LEGO.DARK_GRAY);
    addLegoBrick(group, tracker, mats, -3.55, deckH + 1.15, -0.65, 0.88, 0.34, 0.5, TIX_LEGO.DEEP);
    addLegoBrick(group, tracker, mats, -3.55, deckH + 1.24, -0.38, 0.64, 0.08, 0.04, TIX_LEGO.LIME, {
      emissive: TIX_LEGO.LIME,
      emissiveIntensity: 0.55,
    });

    const guitaristFig = buildLegoMinifig(
      tracker,
      mats,
      faceTex,
      TIX_LEGO.CORAL_ORANGE,
      TIX_LEGO.DEEP,
      'hair',
      TIX_LEGO.WOOD_WARM,
    );
    guitaristFig.group.position.set(-2.35, deckH, 0.65);
    guitaristFig.group.rotation.y = 0.24;
    guitaristFig.leftArm.rotation.x = -0.78;
    guitaristFig.rightArm.rotation.x = -0.88;
    const leadGuitar = buildGuitar(TIX_LEGO.CORAL_RED, false);
    leadGuitar.position.set(0.05, 0.54, 0.2);
    leadGuitar.rotation.z = -0.28;
    guitaristFig.group.add(leadGuitar);
    group.add(guitaristFig.group);
    bandPerformers.push({
      role: 'guitarist',
      group: guitaristFig.group,
      leftArm: guitaristFig.leftArm,
      rightArm: guitaristFig.rightArm,
      baseY: deckH,
      baseRotY: 0.24,
      phase: 1.4,
    });

    // 4) Bassist (Stage Right) + Electric Bass + Bass Amp Cabinet
    addLegoBrick(group, tracker, mats, 3.55, deckH, -0.65, 0.95, 1.15, 0.58, TIX_LEGO.OBSIDIAN);
    addLegoBrick(group, tracker, mats, 3.55, deckH + 0.14, -0.34, 0.78, 0.86, 0.04, TIX_LEGO.DARK_GRAY);
    addLegoBrick(group, tracker, mats, 3.55, deckH + 1.15, -0.65, 0.88, 0.34, 0.5, TIX_LEGO.PURPLE);

    const bassistFig = buildLegoMinifig(
      tracker,
      mats,
      faceTex,
      TIX_LEGO.SKY_CYAN,
      TIX_LEGO.OBSIDIAN,
      'cap',
      TIX_LEGO.PURPLE,
    );
    bassistFig.group.position.set(2.35, deckH, 0.65);
    bassistFig.group.rotation.y = -0.24;
    bassistFig.leftArm.rotation.x = -0.75;
    bassistFig.rightArm.rotation.x = -0.85;
    const bassGuitar = buildGuitar(TIX_LEGO.LIME, true);
    bassGuitar.position.set(0.04, 0.54, 0.2);
    bassGuitar.rotation.z = -0.32;
    bassistFig.group.add(bassGuitar);
    group.add(bassistFig.group);
    bandPerformers.push({
      role: 'bassist',
      group: bassistFig.group,
      leftArm: bassistFig.leftArm,
      rightArm: bassistFig.rightArm,
      baseY: deckH,
      baseRotY: -0.24,
      phase: 2.3,
    });

    // 5) Keyboardist / Synth Player (Mid Stage-Right) + Dual-Tier Illuminated Synth Stand
    const synthGroup = new THREE.Group();
    synthGroup.position.set(2.15, deckH, -0.65);
    synthGroup.rotation.y = -0.38;
    addLegoBrick(synthGroup, tracker, mats, -0.48, 0, 0, 0.09, 0.74, 0.42, TIX_LEGO.TRUSS_SILVER, {
      metalness: 0.78,
      surface: 'metal',
    });
    addLegoBrick(synthGroup, tracker, mats, 0.48, 0, 0, 0.09, 0.74, 0.42, TIX_LEGO.TRUSS_SILVER, {
      metalness: 0.78,
      surface: 'metal',
    });
    addLegoBrick(synthGroup, tracker, mats, 0, 0.74, 0, 1.38, 0.12, 0.46, TIX_LEGO.OBSIDIAN);
    addLegoBrick(synthGroup, tracker, mats, 0, 0.86, 0.06, 1.24, 0.04, 0.26, TIX_LEGO.WHITE);
    const synthLed = addLegoBrick(synthGroup, tracker, mats, 0, 0.76, 0.24, 1.15, 0.07, 0.04, TIX_LEGO.SKY_CYAN, {
      emissive: TIX_LEGO.SKY_CYAN,
      emissiveIntensity: 0.7,
    });
    synthLed.userData.nightGlow = true;
    synthLed.userData.dayEmissive = 0.55;
    synthLed.userData.nightEmissive = 1.9;
    group.add(synthGroup);

    const synthFig = buildLegoMinifig(
      tracker,
      mats,
      faceTex,
      TIX_LEGO.LIME,
      TIX_LEGO.DEEP,
      'hair',
      TIX_LEGO.OBSIDIAN,
    );
    synthFig.group.position.set(2.38, deckH, -1.12);
    synthFig.group.rotation.y = -0.38;
    synthFig.leftArm.rotation.x = -0.95;
    synthFig.rightArm.rotation.x = -0.95;
    group.add(synthFig.group);
    bandPerformers.push({
      role: 'keyboardist',
      group: synthFig.group,
      leftArm: synthFig.leftArm,
      rightArm: synthFig.rightArm,
      baseY: deckH,
      baseRotY: -0.38,
      phase: 3.1,
    });

    // Front Stage Crowd Barricades & Flanking TixFly Feather Flags
    [-4.3, -2.6, 2.6, 4.3].forEach((bx) => {
      addLegoBrick(group, tracker, mats, bx, 0, 3.65, 1.32, 0.68, 0.16, TIX_LEGO.DARK_GRAY);
      addLegoBrick(group, tracker, mats, bx, 0.68, 3.65, 1.32, 0.12, 0.2, TIX_LEGO.LIME);
    });
    [-7.35, 6.9].forEach((fx, i) => {
      const fl = buildLegoFlag(tracker, mats, i === 0 ? TIX_LEGO.PURPLE : TIX_LEGO.DEEP, TIX_LEGO.LIME);
      fl.position.set(fx, 0, 2.1);
      fl.rotation.y = i === 0 ? 0.35 : -0.35;
      group.add(fl);
      obstacleCircles.push({ cx: fx, cz: centerZ + 2.1, r: 0.72 });
    });

    nightPointAnchors.push(
      { x: 0, y: 4.8, z: centerZ + 2.0, color: 0x8b5cf6, intensity: 22, distance: 20 },
      { x: -3.2, y: 2.2, z: centerZ + 3.2, color: 0x38bdf8, intensity: 12, distance: 14 },
      { x: 3.2, y: 2.2, z: centerZ + 3.2, color: 0xf59e0b, intensity: 12, distance: 14 },
    );
    obstacleBoxes.push(
      { cx: -0.3, cz: centerZ + 0.15, w: 13.6, d: 7.5, pad: 0.35 },
    );
  }

  // =========================================================================
  // 2. ARENA & SPORTS: START/FINISH RACE GANTRY, 3-LANE TRACK & WINNERS PODIUM
  // =========================================================================
  else if (eventType === 'sports') {
    // 3-Lane Terracotta LEGO Running Track Mat (elevated +0.06 flush on baseplate, ZERO Z-fighting)
    addLegoBrick(group, tracker, mats, 0, 0, 0.25, 6.8, 0.08, 6.4, 0xb84635, { castShadow: false });
    // Crisp White Lane Divider Strips & Checkered Start/Finish Line
    [-2.2, -0.75, 0.75, 2.2].forEach((lx) => {
      addLegoBrick(group, tracker, mats, lx, 0.08, 0.25, 0.12, 0.03, 6.2, TIX_LEGO.WHITE, { castShadow: false });
    });
    for (let ch = 0; ch < 10; ch++) {
      addLegoBrick(
        group,
        tracker,
        mats,
        -2.7 + ch * 0.6,
        0.08,
        1.1,
        0.58,
        0.04,
        0.55,
        ch % 2 === 0 ? TIX_LEGO.WHITE : TIX_LEGO.OBSIDIAN,
        { castShadow: false },
      );
    }

    // Open Metallic LEGO Start/Finish Gantry Towers & Overhead Truss Bridge
    buildOpenTrussTower(group, tracker, mats, -3.7, 0, 1.1, 4.9, 0.56);
    buildOpenTrussTower(group, tracker, mats, 3.7, 0, 1.1, 4.9, 0.56);
    buildHorizontalTrussBeam(group, tracker, mats, 0, 4.65, 1.1, 8.2, 'x', 0.54);

    // Bold Start/Finish Gantry Banner (exact 8.2 x 1.06 ratio!)
    const gantryTex = createBannerTexture(tracker, {
      planeW: 8.2,
      planeH: 1.06,
      bgHex: '#1B1054',
      accentHex: '#E02828',
      secondaryHex: '#B6F51B',
      title: 'START / FINISH · TIXFLY RUN',
      yearBadge: '10K',
      maxAnisotropy,
    });
    addLegoBrick(group, tracker, mats, 0, 4.55, 1.45, 8.4, 1.15, 0.18, TIX_LEGO.DEEP);
    const gantryFace = new THREE.Mesh(
      tracker.trackGeo(new THREE.PlaneGeometry(8.2, 1.06)),
      tracker.trackMat(
        new THREE.MeshStandardMaterial({
          map: gantryTex,
          emissiveMap: gantryTex,
          emissive: new THREE.Color(0xffffff),
          emissiveIntensity: 0.3,
          roughness: 0.42,
        }),
      ),
    );
    gantryFace.position.set(0, 5.12, 1.56);
    gantryFace.userData.nightGlow = true;
    gantryFace.userData.dayEmissive = 0.25;
    gantryFace.userData.nightEmissive = 1.05;
    group.add(gantryFace);

    // Glowing LED Race Timer Box suspended cleanly beneath the gantry (exact 2.38 x 0.66 ratio!)
    const clockTex = createBannerTexture(tracker, {
      planeW: 2.38,
      planeH: 0.66,
      bgHex: '#0C0A1D',
      accentHex: '#B6F51B',
      secondaryHex: '#B6F51B',
      title: '00:42:18',
      subtitle: 'OFFICIAL RACE CHIP TIMER',
      maxAnisotropy,
    });
    addLegoBrick(group, tracker, mats, 0, 3.68, 1.28, 2.55, 0.78, 0.24, TIX_LEGO.OBSIDIAN);
    const clockFace = new THREE.Mesh(
      tracker.trackGeo(new THREE.PlaneGeometry(2.38, 0.66)),
      tracker.trackMat(
        new THREE.MeshStandardMaterial({
          map: clockTex,
          emissiveMap: clockTex,
          emissive: new THREE.Color(0xffffff),
          emissiveIntensity: 0.6,
          roughness: 0.3,
        }),
      ),
    );
    clockFace.position.set(0, 4.07, 1.42);
    clockFace.userData.nightGlow = true;
    clockFace.userData.dayEmissive = 0.55;
    clockFace.userData.nightEmissive = 1.6;
    group.add(clockFace);

    // Left Wing: 1st / 2nd / 3rd LEGO Winners Podium + Trophy + Sponsor Backdrop Wall!
    const podGroup = new THREE.Group();
    podGroup.position.set(-4.5, 0, -1.6);
    podGroup.rotation.y = 0.24;
    addLegoBrick(podGroup, tracker, mats, 0, 0, -0.85, 3.6, 2.45, 0.26, TIX_LEGO.PURPLE);
    addLegoBrick(podGroup, tracker, mats, 0, 2.45, -0.85, 3.7, 0.22, 0.32, TIX_LEGO.LIME);
    // Podium steps: 2nd (left), 1st (center tall), 3rd (right)
    addLegoBrick(podGroup, tracker, mats, -1.05, 0, 0.25, 0.96, 0.62, 0.96, TIX_LEGO.LIGHT_GRAY, { studs });
    addLegoBrick(podGroup, tracker, mats, 0, 0, 0.25, 1.05, 0.96, 1.05, TIX_LEGO.SUN_GOLD, { studs });
    addLegoBrick(podGroup, tracker, mats, 1.05, 0, 0.25, 0.96, 0.44, 0.96, TIX_LEGO.CORAL_ORANGE, { studs });
    // Celebrating 1st-place LEGO Runner + Trophy
    const champ = buildLegoMinifig(tracker, mats, faceTex, TIX_LEGO.LIME, TIX_LEGO.OBSIDIAN, 'cap', TIX_LEGO.PURPLE);
    champ.group.position.set(0, 0.96, 0.25);
    champ.leftArm.rotation.x = -2.4;
    champ.rightArm.rotation.x = -2.4;
    podGroup.add(champ.group);
    group.add(podGroup);

    // Right Wing: Hydration & Medic Station Tent!
    const hydGroup = new THREE.Group();
    hydGroup.position.set(4.65, 0, -1.5);
    hydGroup.rotation.y = -0.24;
    addLegoBrick(hydGroup, tracker, mats, 0, 0, 0, 3.2, 0.16, 2.5, TIX_LEGO.WHITE);
    [-1.4, 1.4].forEach((px) => {
      [-1.05, 1.05].forEach((pz) => {
        addLegoBrick(hydGroup, tracker, mats, px, 0.16, pz, 0.18, 2.15, 0.18, TIX_LEGO.TRUSS_SILVER, {
          metalness: 0.5,
        });
      });
    });
    addLegoBrick(hydGroup, tracker, mats, 0, 2.31, 0, 3.4, 0.32, 2.7, TIX_LEGO.SKY_CYAN);
    addLegoBrick(hydGroup, tracker, mats, 0, 2.63, 0, 2.5, 0.22, 1.9, TIX_LEGO.LIME);
    // Water table + blue LEGO cup stacks
    addLegoBrick(hydGroup, tracker, mats, 0, 0.16, 0.45, 2.3, 0.78, 0.65, TIX_LEGO.WHITE);
    [-0.75, -0.25, 0.25, 0.75].forEach((cx) => {
      addLegoBrick(hydGroup, tracker, mats, cx, 0.94, 0.45, 0.22, 0.24, 0.22, TIX_LEGO.SKY_CYAN);
    });
    group.add(hydGroup);

    // 2 Running Minifigures sprinting through Start/Finish chute!
    [
      { x: -1.1, z: 0.4, col: TIX_LEGO.CORAL_RED },
      { x: 1.05, z: -0.35, col: TIX_LEGO.PURPLE },
    ].forEach((r) => {
      const runner = buildLegoMinifig(tracker, mats, faceTex, r.col, TIX_LEGO.OBSIDIAN, 'cap', TIX_LEGO.WHITE);
      runner.group.position.set(r.x, 0.08, r.z);
      runner.leftLeg.rotation.x = 0.45;
      runner.rightLeg.rotation.x = -0.45;
      runner.leftArm.rotation.x = -0.65;
      runner.rightArm.rotation.x = 0.55;
      group.add(runner.group);
    });

    // Overhead Gantry Night Spotlights (Istora Sport Arena Sweep!)
    [
      { x: -2.4, cA: 0xb6f51b, cB: 0x38bdf8, ph: 0.2 },
      { x: 0, cA: 0xffffff, cB: 0x7c4dff, ph: 1.8 },
      { x: 2.4, cA: 0x38bdf8, cB: 0xf59e0b, ph: 3.4 },
    ].forEach((sp, i) => {
      addMovingHeadSpotlight(group, tracker, mats, fixtures, {
        x: sp.x,
        y: 4.62,
        z: 1.25,
        colorA: sp.cA,
        colorB: sp.cB,
        basePitch: 0.46,
        baseYaw: (1 - i) * 0.22,
        sweepAmpYaw: 0.42,
        sweepAmpPitch: 0.18,
        sweepSpeed: 0.34,
        phase: sp.ph,
        beamLen: 14.5,
        beamBotR: 2.35,
        maxOpacity: 0.24,
      });
    });

    nightPointAnchors.push(
      { x: 0, y: 4.5, z: centerZ + 1.6, color: 0xb6f51b, intensity: 18, distance: 18 },
      { x: -4.4, y: 2.6, z: centerZ - 1.4, color: 0xf59e0b, intensity: 12, distance: 13 },
    );
    obstacleBoxes.push(
      { cx: 0, cz: centerZ, w: 12.8, d: 6.8, pad: 0.35 },
    );
  }

  // =========================================================================
  // 3. EXPO: GRAND SHOWCASE PAVILION, DEMO PEDESTALS & ARTISAN BAZAAR HUB!
  // =========================================================================
  else if (eventType === 'expo') {
    const padH = 0.28;
    // Sleek White & Lavender Exhibition Showcase Floor
    addLegoBrick(group, tracker, mats, 0, 0, 0, 11.8, padH, 6.2, TIX_LEGO.WHITE);
    addLegoBrick(group, tracker, mats, 0, padH, 0, 10.6, 0.08, 5.2, TIX_LEGO.LAVENDER, { castShadow: false });

    // Open Architectural Box-Truss Showcase Rotunda Frame (4 silver corner columns + sky fascia ring)
    buildOpenTrussTower(group, tracker, mats, -4.8, padH, -2.1, 4.7, 0.48);
    buildOpenTrussTower(group, tracker, mats, 4.8, padH, -2.1, 4.7, 0.48);
    buildOpenTrussTower(group, tracker, mats, -4.8, padH, 2.1, 4.7, 0.48);
    buildOpenTrussTower(group, tracker, mats, 4.8, padH, 2.1, 4.7, 0.48);

    // Floating Branded Sky Fascia Ring (TixFly Purple + Electric Lime lower LED strip)
    const skyY = padH + 4.55;
    addLegoBrick(group, tracker, mats, 0, skyY, 2.15, 10.4, 0.96, 0.44, TIX_LEGO.PURPLE);
    addLegoBrick(group, tracker, mats, 0, skyY, -2.15, 10.4, 0.96, 0.44, TIX_LEGO.DEEP);
    addLegoBrick(group, tracker, mats, -4.95, skyY, 0, 0.44, 0.96, 4.7, TIX_LEGO.INDIGO);
    addLegoBrick(group, tracker, mats, 4.95, skyY, 0, 0.44, 0.96, 4.7, TIX_LEGO.INDIGO);
    const ledStrip = addLegoBrick(group, tracker, mats, 0, skyY - 0.14, 2.18, 10.1, 0.14, 0.16, TIX_LEGO.LIME, {
      emissive: TIX_LEGO.LIME,
      emissiveIntensity: 0.72,
    });
    ledStrip.userData.nightGlow = true;
    ledStrip.userData.dayEmissive = 0.6;
    ledStrip.userData.nightEmissive = 2.2;

    const expoTex = createBannerTexture(tracker, {
      planeW: 10.2,
      planeH: 0.88,
      bgHex: '#5232E5',
      accentHex: '#0EA5E9',
      secondaryHex: '#B6F51B',
      title: langId === 'id' ? 'PAVILIUN PAMERAN & BAZAAR TIXFLY' : 'TIXFLY GRAND EXPO & BAZAAR HUB',
      yearBadge: 'EXPO',
      maxAnisotropy,
    });
    const expoSign = new THREE.Mesh(
      tracker.trackGeo(new THREE.PlaneGeometry(10.2, 0.88)),
      tracker.trackMat(
        new THREE.MeshStandardMaterial({
          map: expoTex,
          emissiveMap: expoTex,
          emissive: new THREE.Color(0xffffff),
          emissiveIntensity: 0.28,
          roughness: 0.42,
        }),
      ),
    );
    expoSign.position.set(0, skyY + 0.48, 2.39);
    expoSign.userData.nightGlow = true;
    expoSign.userData.dayEmissive = 0.26;
    expoSign.userData.nightEmissive = 0.98;
    group.add(expoSign);

    // 4 Illuminated Product Demo Pedestals with Clear Glass Display Domes!
    const pedPositions: Array<[number, number, number]> = [
      [-1.75, -0.75, TIX_LEGO.LIME],
      [1.75, -0.75, TIX_LEGO.SKY_CYAN],
      [-1.75, 1.05, TIX_LEGO.CORAL_ORANGE],
      [1.75, 1.05, TIX_LEGO.PURPLE_BRIGHT],
    ];
    for (const [px, pz, itemCol] of pedPositions) {
      addLegoBrick(group, tracker, mats, px, padH + 0.08, pz, 1.15, 0.82, 1.15, TIX_LEGO.WHITE);
      const ring = addLegoBrick(group, tracker, mats, px, padH + 0.9, pz, 1.2, 0.1, 1.2, itemCol, {
        emissive: itemCol,
        emissiveIntensity: 0.45,
      });
      ring.userData.nightGlow = true;
      ring.userData.dayEmissive = 0.4;
      ring.userData.nightEmissive = 1.65;
      // Miniature colorful LEGO hero product inside glass case
      addLegoBrick(group, tracker, mats, px, padH + 1.04, pz, 0.56, 0.36, 0.46, itemCol);
      addLegoBrick(group, tracker, mats, px, padH + 1.4, pz, 0.36, 0.24, 0.32, TIX_LEGO.WHITE);
      addLegoBrick(group, tracker, mats, px, padH + 1.0, pz, 0.96, 0.88, 0.96, TIX_LEGO.SKY_CYAN, {
        transparent: true,
        opacity: 0.28,
        castShadow: false,
      });
    }

    // Center Digital Wayfinding Totem + Twin Flanking Artisan Bazaar Stalls (zero screen-wall clip!)
    addLegoBrick(group, tracker, mats, 0, padH + 0.08, -1.65, 1.45, 2.85, 0.32, TIX_LEGO.OBSIDIAN);
    const totemFace = addLegoBrick(group, tracker, mats, 0, padH + 0.65, -1.45, 1.15, 1.85, 0.06, TIX_LEGO.SKY_CYAN, {
      emissive: TIX_LEGO.SKY_CYAN,
      emissiveIntensity: 0.55,
    });
    totemFace.userData.nightGlow = true;
    totemFace.userData.dayEmissive = 0.45;
    totemFace.userData.nightEmissive = 1.5;

    [-4.1, 4.1].forEach((bx, idx) => {
      const stall = new THREE.Group();
      addLegoBrick(stall, tracker, mats, 0, 0, 0, 2.1, 0.92, 1.35, TIX_LEGO.WHITE);
      addLegoBrick(stall, tracker, mats, 0, 0.92, 0, 2.2, 0.12, 1.45, idx === 0 ? TIX_LEGO.PURPLE : TIX_LEGO.LIME);
      for (let s = 0; s < 4; s++) {
        addLegoBrick(
          stall,
          tracker,
          mats,
          -0.78 + s * 0.52,
          2.15,
          0.1,
          0.5,
          0.16,
          1.65,
          s % 2 === 0 ? TIX_LEGO.PURPLE : TIX_LEGO.LIME,
        );
      }
      [-0.95, 0.95].forEach((px) => {
        addLegoBrick(stall, tracker, mats, px, 1.04, -0.55, 0.14, 1.15, 0.14, TIX_LEGO.DEEP);
      });
      const host = buildLegoMinifig(
        tracker,
        mats,
        faceTex,
        idx === 0 ? TIX_LEGO.PURPLE : TIX_LEGO.LIME,
        TIX_LEGO.OBSIDIAN,
        'hair',
        TIX_LEGO.OBSIDIAN,
      );
      host.group.position.set(0, 0, -0.95);
      stall.add(host.group);
      stall.position.set(bx, padH + 0.08, 0.15);
      stall.rotation.y = idx === 0 ? 0.45 : -0.45;
      group.add(stall);
    });

    // 4 Gallery Spotlights with Smooth Istora Exhibition Sweeps
    [
      { x: -3.0, cA: 0x38bdf8, cB: 0x7c4dff, ph: 0.3 },
      { x: -1.0, cA: 0xb6f51b, cB: 0x38bdf8, ph: 1.7 },
      { x: 1.0, cA: 0x7c4dff, cB: 0xf59e0b, ph: 3.1 },
      { x: 3.0, cA: 0xf59e0b, cB: 0xb6f51b, ph: 4.5 },
    ].forEach((sp, i) => {
      addMovingHeadSpotlight(group, tracker, mats, fixtures, {
        x: sp.x,
        y: skyY - 0.15,
        z: 1.95,
        colorA: sp.cA,
        colorB: sp.cB,
        basePitch: 0.42,
        baseYaw: (1.5 - i) * 0.18,
        sweepAmpYaw: 0.35,
        sweepAmpPitch: 0.16,
        sweepSpeed: 0.28,
        phase: sp.ph,
        beamLen: 13.5,
        beamBotR: 2.15,
        maxOpacity: 0.22,
      });
    });

    nightPointAnchors.push(
      { x: 0, y: 4.2, z: centerZ + 0.6, color: 0x7c4dff, intensity: 18, distance: 18 },
      { x: -3.6, y: 2.6, z: centerZ + 0.2, color: 0x38bdf8, intensity: 11, distance: 13 },
      { x: 3.6, y: 2.6, z: centerZ + 0.2, color: 0xb6f51b, intensity: 11, distance: 13 },
    );
    obstacleBoxes.push({ cx: 0, cz: centerZ, w: 12.2, d: 6.8, pad: 0.35 });
  }

  // =========================================================================
  // 4. BRAND ACTIVATION: POP-UP EXPERIENCE CUBE & PRODUCT LAUNCH PORTAL!
  // =========================================================================
  else if (eventType === 'activation') {
    const padH = 0.32;
    // Sleek dark obsidian plinth + electric lime perimeter trim + crisp white studded stage deck
    addLegoBrick(group, tracker, mats, 0, 0, 0, 11.4, padH, 6.2, TIX_LEGO.OBSIDIAN);
    addLegoBrick(group, tracker, mats, 0, padH, 0, 10.6, 0.1, 5.4, TIX_LEGO.WHITE, { studs, studPitch: 0.9 });
    const trimBar = addLegoBrick(group, tracker, mats, 0, padH + 0.02, 3.16, 11.2, 0.12, 0.12, TIX_LEGO.MAGENTA_POP, {
      emissive: TIX_LEGO.MAGENTA_POP,
      emissiveIntensity: 0.72,
    });
    trimBar.userData.nightGlow = true;
    trimBar.userData.dayEmissive = 0.6;
    trimBar.userData.nightEmissive = 2.2;

    // Iconic Sculptural Stepped LEGO Brand Portal Arch (Purple + Magenta + Lime Neon Ring!)
    [-4.3, 4.3].forEach((px) => {
      addLegoBrick(group, tracker, mats, px, padH + 0.1, -0.4, 1.35, 4.5, 1.5, TIX_LEGO.PURPLE);
      const vStrip = addLegoBrick(group, tracker, mats, px, padH + 0.35, 0.4, 0.24, 3.9, 0.08, TIX_LEGO.LIME, {
        emissive: TIX_LEGO.LIME,
        emissiveIntensity: 0.75,
      });
      vStrip.userData.nightGlow = true;
      vStrip.userData.dayEmissive = 0.55;
      vStrip.userData.nightEmissive = 2.1;
    });
    // Overhead cantilever brand launch bridge
    addLegoBrick(group, tracker, mats, 0, padH + 4.55, -0.4, 10.2, 1.15, 1.62, TIX_LEGO.DEEP);
    addLegoBrick(group, tracker, mats, 0, padH + 5.7, -0.4, 9.4, 0.24, 1.35, TIX_LEGO.MAGENTA_POP);

    const launchTex = createBannerTexture(tracker, {
      planeW: 9.8,
      planeH: 1.0,
      bgHex: '#25104E',
      accentHex: '#EC4899',
      secondaryHex: '#B6F51B',
      title: 'POP-UP BRAND ACTIVATION',
      yearBadge: 'DROP',
      maxAnisotropy,
    });
    const launchFace = new THREE.Mesh(
      tracker.trackGeo(new THREE.PlaneGeometry(9.8, 1.0)),
      tracker.trackMat(
        new THREE.MeshStandardMaterial({
          map: launchTex,
          emissiveMap: launchTex,
          emissive: new THREE.Color(0xffffff),
          emissiveIntensity: 0.32,
          roughness: 0.38,
        }),
      ),
    );
    launchFace.position.set(0, padH + 5.12, 0.44);
    launchFace.userData.nightGlow = true;
    launchFace.userData.dayEmissive = 0.28;
    launchFace.userData.nightEmissive = 1.15;
    group.add(launchFace);

    // Center Hero Product Launch Pedestal (Stepped circular-feel octagon + giant LEGO Hero Drop Cube!)
    addLegoBrick(group, tracker, mats, 0, padH + 0.1, 0.2, 3.2, 0.34, 2.8, TIX_LEGO.DEEP);
    const haloRing = addLegoBrick(group, tracker, mats, 0, padH + 0.44, 0.2, 2.5, 0.16, 2.2, TIX_LEGO.LIME, {
      emissive: TIX_LEGO.LIME,
      emissiveIntensity: 0.65,
    });
    haloRing.userData.nightGlow = true;
    haloRing.userData.dayEmissive = 0.55;
    haloRing.userData.nightEmissive = 2.0;
    addLegoBrick(group, tracker, mats, 0, padH + 0.6, 0.2, 1.9, 0.95, 1.6, TIX_LEGO.WHITE);
    // Giant Iconic LEGO Sneaker / Tech Sculpture mounted on pedestal
    addLegoBrick(group, tracker, mats, 0, padH + 1.55, 0.2, 1.35, 0.34, 0.72, TIX_LEGO.LIME);
    addLegoBrick(group, tracker, mats, -0.15, padH + 1.89, 0.2, 0.98, 0.55, 0.64, TIX_LEGO.PURPLE_BRIGHT);
    addLegoBrick(group, tracker, mats, 0.38, padH + 1.89, 0.2, 0.46, 0.28, 0.64, TIX_LEGO.MAGENTA_POP);
    // Clear display showcase frame around hero product
    addLegoBrick(group, tracker, mats, 0, padH + 1.55, 0.2, 1.75, 1.3, 1.25, TIX_LEGO.SKY_CYAN, {
      transparent: true,
      opacity: 0.24,
      castShadow: false,
    });

    // Left Wing: Interactive Selfie & Brand Photo Wall
    addLegoBrick(group, tracker, mats, -2.85, padH + 0.1, -1.8, 2.5, 2.55, 0.24, TIX_LEGO.MAGENTA_POP);
    addLegoBrick(group, tracker, mats, -2.85, padH + 0.45, -1.65, 2.1, 1.85, 0.08, TIX_LEGO.DEEP);
    // Right Wing: QR Check-in & Mystery Gift Dispenser Kiosk (screen cleanly flush in front!)
    addLegoBrick(group, tracker, mats, 2.85, padH + 0.1, -1.55, 1.65, 2.35, 0.95, TIX_LEGO.WHITE);
    const kioskScreen = addLegoBrick(group, tracker, mats, 2.85, padH + 1.15, -1.03, 1.15, 0.92, 0.06, TIX_LEGO.SKY_CYAN, {
      emissive: TIX_LEGO.SKY_CYAN,
      emissiveIntensity: 0.65,
    });
    kioskScreen.userData.nightGlow = true;
    kioskScreen.userData.dayEmissive = 0.5;
    kioskScreen.userData.nightEmissive = 1.75;

    // 2 Brand Ambassador Minifigs
    const ambL = buildLegoMinifig(tracker, mats, faceTex, TIX_LEGO.MAGENTA_POP, TIX_LEGO.OBSIDIAN, 'cap', TIX_LEGO.LIME);
    ambL.group.position.set(-2.35, padH + 0.1, 0.95);
    ambL.group.rotation.y = 0.35;
    const ambR = buildLegoMinifig(tracker, mats, faceTex, TIX_LEGO.LIME, TIX_LEGO.DEEP, 'hair', TIX_LEGO.OBSIDIAN);
    ambR.group.position.set(2.45, padH + 0.1, 0.95);
    ambR.group.rotation.y = -0.35;
    group.add(ambL.group, ambR.group);

    // 4 Dynamic Magenta / Cyan / Lime Launch Spotlights
    [
      { x: -2.8, cA: 0xec4899, cB: 0x7c4dff, ph: 0.2 },
      { x: -0.95, cA: 0xb6f51b, cB: 0xec4899, ph: 1.5 },
      { x: 0.95, cA: 0x38bdf8, cB: 0xb6f51b, ph: 2.8 },
      { x: 2.8, cA: 0x7c4dff, cB: 0x38bdf8, ph: 4.1 },
    ].forEach((sp, i) => {
      addMovingHeadSpotlight(group, tracker, mats, fixtures, {
        x: sp.x,
        y: padH + 4.48,
        z: 0.15,
        colorA: sp.cA,
        colorB: sp.cB,
        basePitch: 0.44,
        baseYaw: (1.5 - i) * 0.2,
        sweepAmpYaw: 0.44,
        sweepAmpPitch: 0.18,
        sweepSpeed: 0.34,
        phase: sp.ph,
        beamLen: 14.0,
        beamBotR: 2.25,
        maxOpacity: 0.25,
      });
    });

    nightPointAnchors.push(
      { x: 0, y: 4.2, z: centerZ + 0.6, color: 0xec4899, intensity: 20, distance: 18 },
      { x: -3.2, y: 2.4, z: centerZ + 0.6, color: 0xb6f51b, intensity: 12, distance: 14 },
      { x: 3.2, y: 2.4, z: centerZ + 0.6, color: 0x38bdf8, intensity: 12, distance: 14 },
    );
    obstacleBoxes.push({ cx: 0, cz: centerZ, w: 12.2, d: 6.8, pad: 0.35 });
  }

  // =========================================================================
  // 5. THEME PARK & ATTRACTIONS: LEGO CASTLE GATE & MINI COASTER LOOP HUB!
  // =========================================================================
  else if (eventType === 'themepark') {
    const padH = 0.28;
    // Festive Theme Park Cobblestone LEGO Plaza Base
    addLegoBrick(group, tracker, mats, 0, 0, 0, 12.0, padH, 6.4, TIX_LEGO.LIGHT_GRAY);
    addLegoBrick(group, tracker, mats, 0, padH, 0.2, 4.2, 0.08, 5.8, TIX_LEGO.LAVENDER, { castShadow: false });

    // Twin LEGO Castle Gate Turrets (Left & Right) with White Brick Walls & Purple Spires!
    [-3.15, 3.15].forEach((tx, idx) => {
      addLegoBrick(group, tracker, mats, tx, padH, -0.5, 2.25, 3.85, 2.25, TIX_LEGO.WHITE);
      addLegoBrick(group, tracker, mats, tx, padH + 3.85, -0.5, 2.48, 0.38, 2.48, TIX_LEGO.PURPLE);
      // Castle Battlement Crenellations
      [-0.95, 0, 0.95].forEach((cx) => {
        addLegoBrick(group, tracker, mats, tx + cx, padH + 4.23, 0.52, 0.45, 0.34, 0.34, TIX_LEGO.WHITE);
      });
      // Stepped Conical Purple + Lime LEGO Spire Tower
      addLegoBrick(group, tracker, mats, tx, padH + 4.23, -0.5, 1.5, 0.72, 1.5, TIX_LEGO.PURPLE_BRIGHT);
      addLegoBrick(group, tracker, mats, tx, padH + 4.95, -0.5, 0.92, 0.75, 0.92, TIX_LEGO.INDIGO);
      addLegoBrick(group, tracker, mats, tx, padH + 5.7, -0.5, 0.38, 0.65, 0.38, TIX_LEGO.LIME);
      // Pennant Flag seated cleanly atop Spire finial (top of lime brick = 5.7 + 0.65 = 6.35)
      const flag = buildLegoFlag(tracker, mats, idx === 0 ? TIX_LEGO.MAGENTA_POP : TIX_LEGO.SKY_CYAN, TIX_LEGO.SUN_GOLD);
      flag.scale.setScalar(0.55);
      flag.position.set(tx, padH + 6.35, -0.5);
      group.add(flag);
      // Glowing castle lantern window
      const win = addLegoBrick(group, tracker, mats, tx, padH + 2.1, 0.66, 0.56, 0.88, 0.08, TIX_LEGO.SUN_GOLD, {
        emissive: 0xffd166,
        emissiveIntensity: 0.75,
      });
      win.userData.nightGlow = true;
      win.userData.dayEmissive = 0.55;
      win.userData.nightEmissive = 2.2;
    });

    // Center Castle Arch Bridge & "TIXFLY WONDERLAND" Illuminated Marquee Sign (exact 4.2 x 0.96 ratio!)
    addLegoBrick(group, tracker, mats, 0, padH + 3.15, -0.5, 4.4, 1.12, 1.45, TIX_LEGO.PURPLE);
    addLegoBrick(group, tracker, mats, 0, padH + 4.27, -0.5, 4.6, 0.24, 1.55, TIX_LEGO.LIME);
    const parkTex = createBannerTexture(tracker, {
      planeW: 4.2,
      planeH: 0.96,
      bgHex: '#4C28E0',
      accentHex: '#F59E0B',
      secondaryHex: '#B6F51B',
      title: 'TIXFLY WONDERLAND',
      yearBadge: 'PASS',
      maxAnisotropy,
    });
    const parkSign = new THREE.Mesh(
      tracker.trackGeo(new THREE.PlaneGeometry(4.2, 0.96)),
      tracker.trackMat(
        new THREE.MeshStandardMaterial({
          map: parkTex,
          emissiveMap: parkTex,
          emissive: new THREE.Color(0xffffff),
          emissiveIntensity: 0.34,
          roughness: 0.4,
        }),
      ),
    );
    parkSign.position.set(0, padH + 3.72, 0.26);
    parkSign.userData.nightGlow = true;
    parkSign.userData.dayEmissive = 0.3;
    parkSign.userData.nightEmissive = 1.15;
    group.add(parkSign);

    // Center Turnstile Entry Gates inside the Castle Archway
    [-1.05, 0, 1.05].forEach((gx) => {
      addLegoBrick(group, tracker, mats, gx, padH + 0.08, 0.55, 0.26, 0.92, 0.72, TIX_LEGO.DEEP);
      const gl = addLegoBrick(group, tracker, mats, gx, padH + 1.0, 0.55, 0.24, 0.14, 0.24, TIX_LEGO.LIME, {
        emissive: TIX_LEGO.LIME,
        emissiveIntensity: 0.7,
      });
      gl.userData.nightGlow = true;
      gl.userData.dayEmissive = 0.55;
      gl.userData.nightEmissive = 2.0;
    });

    // Right-Back Wing: Iconic Looping LEGO Mini Coaster Track Arch!
    const loopRing = new THREE.Mesh(
      tracker.trackGeo(new THREE.TorusGeometry(2.05, 0.16, 10, 28)),
      mats.plastic(TIX_LEGO.SKY_CYAN, { roughness: 0.38, noBump: true }),
    );
    loopRing.position.set(4.55, padH + 2.35, -1.85);
    loopRing.rotation.y = -0.35;
    loopRing.castShadow = true;
    group.add(loopRing);
    // Coaster Support Pillars & Bright Yellow Coaster Car seated cleanly atop loop crown (y = 2.35 + 2.05 + 0.16 = 4.56)
    addLegoBrick(group, tracker, mats, 3.6, padH, -2.1, 0.28, 2.15, 0.28, TIX_LEGO.TRUSS_SILVER, { metalness: 0.5 });
    addLegoBrick(group, tracker, mats, 5.45, padH, -1.55, 0.28, 2.15, 0.28, TIX_LEGO.TRUSS_SILVER, { metalness: 0.5 });
    addLegoBrick(group, tracker, mats, 4.55, padH + 4.56, -1.85, 0.85, 0.42, 0.56, TIX_LEGO.SUN_GOLD);

    // Left Wing: Colorful LEGO Balloon Stand & Park Ticket Booth
    addLegoBrick(group, tracker, mats, -5.05, padH, 0.65, 1.65, 1.85, 1.45, TIX_LEGO.WHITE);
    addLegoBrick(group, tracker, mats, -5.05, padH + 1.85, 0.65, 1.95, 0.32, 1.75, TIX_LEGO.CORAL_ORANGE);
    // LEGO Balloon Cluster
    [
      [-4.1, 2.45, 1.25, TIX_LEGO.MAGENTA_POP],
      [-3.85, 2.68, 1.05, TIX_LEGO.LIME],
      [-4.25, 2.72, 0.95, TIX_LEGO.SKY_CYAN],
    ].forEach(([bx, by, bz, col]) => {
      const b = new THREE.Mesh(
        tracker.trackGeo(new THREE.SphereGeometry(0.24, 12, 10)),
        mats.plastic(col, { roughness: 0.32, noBump: true }),
      );
      b.position.set(bx, by, bz);
      b.castShadow = true;
      group.add(b);
    });

    // Park Host & Excited Visitor Minifigs
    const host = buildLegoMinifig(tracker, mats, faceTex, TIX_LEGO.PURPLE, TIX_LEGO.OBSIDIAN, 'cap', TIX_LEGO.SUN_GOLD);
    host.group.position.set(-1.35, padH + 0.08, 1.85);
    host.rightArm.rotation.x = -1.6;
    const guest = buildLegoMinifig(tracker, mats, faceTex, TIX_LEGO.SKY_CYAN, TIX_LEGO.DEEP, 'hair', TIX_LEGO.WOOD_WARM);
    guest.group.position.set(1.45, padH + 0.08, 1.75);
    group.add(host.group, guest.group);

    // 3 Festive Castle Turret Night Beams!
    [
      { x: -3.15, cA: 0xf59e0b, cB: 0xec4899, ph: 0.3 },
      { x: 0, cA: 0x38bdf8, cB: 0xb6f51b, ph: 1.9 },
      { x: 3.15, cA: 0x8b5cf6, cB: 0xf59e0b, ph: 3.5 },
    ].forEach((sp, i) => {
      addMovingHeadSpotlight(group, tracker, mats, fixtures, {
        x: sp.x,
        y: padH + 3.9,
        z: 0.4,
        colorA: sp.cA,
        colorB: sp.cB,
        basePitch: 0.4,
        baseYaw: (1 - i) * 0.25,
        sweepAmpYaw: 0.46,
        sweepAmpPitch: 0.2,
        sweepSpeed: 0.3,
        phase: sp.ph,
        beamLen: 14.0,
        beamBotR: 2.3,
        maxOpacity: 0.24,
      });
    });

    nightPointAnchors.push(
      { x: 0, y: 4.5, z: centerZ + 0.6, color: 0xf59e0b, intensity: 20, distance: 18 },
      { x: -3.2, y: 3.2, z: centerZ + 0.4, color: 0xec4899, intensity: 12, distance: 14 },
      { x: 3.8, y: 3.2, z: centerZ - 0.2, color: 0x38bdf8, intensity: 12, distance: 14 },
    );
    obstacleBoxes.push({ cx: 0, cz: centerZ, w: 12.6, d: 6.9, pad: 0.35 });
  }

  // =========================================================================
  // 6. HYBRID & VIRTUAL EVENTS: BROADCAST XR LED STUDIO STAGE!
  // =========================================================================
  else if (eventType === 'hybrid') {
    const deckH = 0.52;
    // Sleek Broadcast Studio Risers (Obsidian + Cyan/Purple Neon Rim!)
    addLegoBrick(group, tracker, mats, 0, 0, 0, 11.6, deckH, 6.0, TIX_LEGO.OBSIDIAN);
    addLegoBrick(group, tracker, mats, 0, deckH, 0, 10.8, 0.1, 5.2, TIX_LEGO.DARK_GRAY, { castShadow: false });
    const studioRim = addLegoBrick(group, tracker, mats, 0, deckH + 0.02, 2.94, 11.4, 0.1, 0.12, TIX_LEGO.SKY_CYAN, {
      emissive: TIX_LEGO.SKY_CYAN,
      emissiveIntensity: 0.85,
    });
    studioRim.userData.nightGlow = true;
    studioRim.userData.dayEmissive = 0.65;
    studioRim.userData.nightEmissive = 2.4;

    // Wrap-Around 3-Panel Curved XR LED Broadcast Wall (exact 1:1 aspect ratios!)
    const centerXrTex = createBannerTexture(tracker, {
      planeW: 5.55,
      planeH: 3.55,
      bgHex: '#0F173D',
      accentHex: '#0EA5E9',
      secondaryHex: '#B6F51B',
      title: 'HYBRID XR LIVE STREAM',
      subtitle: '12,480 ONLINE VIEWERS · MULTI-CAM SYNC',
      maxAnisotropy,
    });
    const wingXrTex = createBannerTexture(tracker, {
      planeW: 2.58,
      planeH: 3.55,
      bgHex: '#181047',
      accentHex: '#6043E8',
      secondaryHex: '#38BDF8',
      title: 'LIVE CHAT\n& Q&A FEED',
      vertical: true,
      maxAnisotropy,
    });

    // Center XR Wall
    addLegoBrick(group, tracker, mats, 0, deckH + 0.1, -2.05, 5.8, 3.85, 0.22, TIX_LEGO.OBSIDIAN);
    const centerXrFace = new THREE.Mesh(
      tracker.trackGeo(new THREE.PlaneGeometry(5.55, 3.55)),
      tracker.trackMat(
        new THREE.MeshStandardMaterial({
          map: centerXrTex,
          emissiveMap: centerXrTex,
          emissive: new THREE.Color(0xffffff),
          emissiveIntensity: 0.42,
          roughness: 0.34,
        }),
      ),
    );
    centerXrFace.position.set(0, deckH + 2.02, -1.91);
    centerXrFace.userData.nightGlow = true;
    centerXrFace.userData.dayEmissive = 0.38;
    centerXrFace.userData.nightEmissive = 1.35;
    group.add(centerXrFace);

    // Angled Left & Right XR LED Wing Panels
    [-4.1, 4.1].forEach((wx, idx) => {
      const wing = new THREE.Group();
      wing.position.set(wx, deckH + 0.1, -1.25);
      wing.rotation.y = idx === 0 ? 0.46 : -0.46;
      addLegoBrick(wing, tracker, mats, 0, 0, 0, 2.8, 3.85, 0.2, TIX_LEGO.OBSIDIAN);
      const wPlane = new THREE.Mesh(
        tracker.trackGeo(new THREE.PlaneGeometry(2.58, 3.55)),
        tracker.trackMat(
          new THREE.MeshStandardMaterial({
            map: wingXrTex,
            emissiveMap: wingXrTex,
            emissive: new THREE.Color(0xffffff),
            emissiveIntensity: 0.36,
            roughness: 0.34,
          }),
        ),
      );
      wPlane.position.set(0, 1.92, 0.12);
      wPlane.userData.nightGlow = true;
      wPlane.userData.dayEmissive = 0.34;
      wPlane.userData.nightEmissive = 1.2;
      wing.add(wPlane);
      group.add(wing);
    });

    // Overhead Metallic Studio Lighting Grid Truss + Glowing Red "ON AIR" Tally Sign!
    buildOpenTrussTower(group, tracker, mats, -5.2, deckH, 1.85, 4.2, 0.44);
    buildOpenTrussTower(group, tracker, mats, 5.2, deckH, 1.85, 4.2, 0.44);
    buildHorizontalTrussBeam(group, tracker, mats, 0, deckH + 4.05, 1.85, 10.9, 'x', 0.42);
    const onAirBar = addLegoBrick(group, tracker, mats, 0, deckH + 4.48, 1.85, 2.4, 0.46, 0.2, TIX_LEGO.CORAL_RED, {
      emissive: TIX_LEGO.CORAL_RED,
      emissiveIntensity: 0.9,
    });
    onAirBar.userData.nightGlow = true;
    onAirBar.userData.dayEmissive = 0.75;
    onAirBar.userData.nightEmissive = 2.4;

    // Broadcast Anchor Desk + Host Minifigures + Twin LEGO Broadcast Camera Tripods!
    addLegoBrick(group, tracker, mats, 0, deckH + 0.1, 0.45, 3.6, 0.94, 1.05, TIX_LEGO.WHITE);
    const deskGlow = addLegoBrick(group, tracker, mats, 0, deckH + 0.52, 1.0, 3.2, 0.16, 0.08, TIX_LEGO.SKY_CYAN, {
      emissive: TIX_LEGO.SKY_CYAN,
      emissiveIntensity: 0.75,
    });
    deskGlow.userData.nightGlow = true;
    deskGlow.userData.dayEmissive = 0.6;
    deskGlow.userData.nightEmissive = 2.1;

    const anchorL = buildLegoMinifig(tracker, mats, faceTex, TIX_LEGO.PURPLE, TIX_LEGO.OBSIDIAN, 'hair', TIX_LEGO.OBSIDIAN);
    anchorL.group.position.set(-0.78, deckH + 0.1, -0.35);
    const anchorR = buildLegoMinifig(tracker, mats, faceTex, TIX_LEGO.SKY_CYAN, TIX_LEGO.DEEP, 'hair', TIX_LEGO.WOOD_WARM);
    anchorR.group.position.set(0.78, deckH + 0.1, -0.35);
    group.add(anchorL.group, anchorR.group);

    // Twin LEGO Broadcast Cameras on Front-Left & Front-Right Deck Corners
    [-3.6, 3.6].forEach((cx, idx) => {
      addLegoBrick(group, tracker, mats, cx, deckH + 0.1, 1.75, 0.24, 1.25, 0.24, TIX_LEGO.OBSIDIAN);
      const camHead = new THREE.Group();
      camHead.position.set(cx, deckH + 1.48, 1.75);
      camHead.rotation.y = idx === 0 ? -0.55 : 0.55;
      addLegoBrick(camHead, tracker, mats, 0, 0, 0, 0.56, 0.42, 0.85, TIX_LEGO.DARK_GRAY);
      addLegoBrick(camHead, tracker, mats, 0, 0.06, -0.52, 0.28, 0.28, 0.34, TIX_LEGO.OBSIDIAN);
      addLegoBrick(camHead, tracker, mats, 0, 0.44, 0, 0.16, 0.12, 0.16, TIX_LEGO.CORAL_RED, {
        emissive: TIX_LEGO.CORAL_RED,
        emissiveIntensity: 0.9,
      });
      group.add(camHead);
    });

    // 4 Crisp Studio Overhead Moving-Head Key Lights
    [
      { x: -3.0, cA: 0x38bdf8, cB: 0x7c4dff, ph: 0.4 },
      { x: -1.0, cA: 0xffffff, cB: 0x38bdf8, ph: 1.6 },
      { x: 1.0, cA: 0x7c4dff, cB: 0xb6f51b, ph: 2.8 },
      { x: 3.0, cA: 0x38bdf8, cB: 0xffffff, ph: 4.0 },
    ].forEach((sp, i) => {
      addMovingHeadSpotlight(group, tracker, mats, fixtures, {
        x: sp.x,
        y: deckH + 4.0,
        z: 1.85,
        colorA: sp.cA,
        colorB: sp.cB,
        basePitch: 0.42,
        baseYaw: (1.5 - i) * 0.18,
        sweepAmpYaw: 0.36,
        sweepAmpPitch: 0.16,
        sweepSpeed: 0.28,
        phase: sp.ph,
        beamLen: 13.5,
        beamBotR: 2.15,
        maxOpacity: 0.23,
      });
    });

    nightPointAnchors.push(
      { x: 0, y: 4.2, z: centerZ + 0.8, color: 0x38bdf8, intensity: 22, distance: 18 },
      { x: -3.4, y: 2.8, z: centerZ + 0.6, color: 0x7c4dff, intensity: 12, distance: 14 },
      { x: 3.4, y: 2.8, z: centerZ + 0.6, color: 0x0ea5e9, intensity: 12, distance: 14 },
    );
    obstacleBoxes.push({ cx: 0, cz: centerZ, w: 12.2, d: 6.8, pad: 0.35 });
  }

  // =========================================================================
  // 7. CONFERENCE & SEMINARS: EXECUTIVE KEYNOTE AUDITORIUM STAGE!
  // =========================================================================
  else if (eventType === 'conference') {
    const deckH = 0.62;
    // Sleek Executive Auditorium Stage Deck (Deep Indigo base + Warm Oak stage floor + front steps!)
    addLegoBrick(group, tracker, mats, 0, 0, 0, 11.4, 0.48, 5.8, TIX_LEGO.DEEP);
    addLegoBrick(group, tracker, mats, 0, 0.48, 0, 11.0, 0.14, 5.4, TIX_LEGO.WOOD_LIGHT, { castShadow: false });
    // Center front auditorium steps
    addLegoBrick(group, tracker, mats, 0, 0, 3.12, 3.2, 0.24, 0.56, TIX_LEGO.DEEP);
    addLegoBrick(group, tracker, mats, 0, 0.24, 2.95, 3.2, 0.24, 0.36, TIX_LEGO.PURPLE);

    // Architectural Slatted Warm Wood & Deep Indigo Keynote Backdrop Wall!
    addLegoBrick(group, tracker, mats, 0, deckH, -2.2, 10.6, 4.15, 0.3, TIX_LEGO.DEEP);
    // Vertical architectural timber slats flanking both sides
    for (let s = 0; s < 5; s++) {
      addLegoBrick(group, tracker, mats, -4.85 + s * 0.38, deckH + 0.15, -2.02, 0.16, 3.85, 0.12, TIX_LEGO.WOOD_WARM);
      addLegoBrick(group, tracker, mats, 3.33 + s * 0.38, deckH + 0.15, -2.02, 0.16, 3.85, 0.12, TIX_LEGO.WOOD_WARM);
    }
    // Overhead architectural soffit beam with warm recessed cove LED strip
    addLegoBrick(group, tracker, mats, 0, deckH + 4.15, -1.75, 11.0, 0.42, 1.35, TIX_LEGO.OBSIDIAN);
    const coveLed = addLegoBrick(group, tracker, mats, 0, deckH + 4.02, -1.15, 10.4, 0.12, 0.12, TIX_LEGO.SUN_GOLD, {
      emissive: 0xffd27d,
      emissiveIntensity: 0.72,
    });
    coveLed.userData.nightGlow = true;
    coveLed.userData.dayEmissive = 0.55;
    coveLed.userData.nightEmissive = 2.0;

    // Main Widescreen Keynote Presentation Screen (exact 6.15 x 2.95 ratio!)
    const keynoteTex = createBannerTexture(tracker, {
      planeW: 6.15,
      planeH: 2.95,
      bgHex: '#18143B',
      accentHex: '#6043E8',
      secondaryHex: '#B6F51B',
      title: 'KEYNOTE SUMMIT & CONFERENCE',
      subtitle: `${biome.defaultCity.toUpperCase()} · MULTI-TRACK AGENDA · TIXFLY PASS`,
      maxAnisotropy,
    });
    const keynotePlane = new THREE.Mesh(
      tracker.trackGeo(new THREE.PlaneGeometry(6.15, 2.95)),
      tracker.trackMat(
        new THREE.MeshStandardMaterial({
          map: keynoteTex,
          emissiveMap: keynoteTex,
          emissive: new THREE.Color(0xffffff),
          emissiveIntensity: 0.34,
          roughness: 0.38,
        }),
      ),
    );
    keynotePlane.position.set(0, deckH + 2.25, -2.02);
    keynotePlane.userData.nightGlow = true;
    keynotePlane.userData.dayEmissive = 0.3;
    keynotePlane.userData.nightEmissive = 1.15;
    group.add(keynotePlane);

    // Sleek Glass & Purple Keynote Speaker Lectern (Left-Front) + Keynote Speaker Minifig!
    addLegoBrick(group, tracker, mats, -3.15, deckH, 1.05, 0.78, 1.12, 0.56, TIX_LEGO.WHITE);
    addLegoBrick(group, tracker, mats, -3.15, deckH + 1.12, 1.05, 0.92, 0.1, 0.68, TIX_LEGO.PURPLE);
    const speaker = buildLegoMinifig(tracker, mats, faceTex, TIX_LEGO.DEEP, TIX_LEGO.OBSIDIAN, 'hair', TIX_LEGO.OBSIDIAN);
    speaker.group.position.set(-3.15, deckH, 0.45);
    speaker.rightArm.rotation.x = -0.85;
    group.add(speaker.group);

    // Fireside Panel Discussion Lounge (3 Executive LEGO Armchairs + Low Coffee Table on Right-Center!)
    addLegoBrick(group, tracker, mats, 1.65, deckH, 0.45, 5.2, 0.06, 2.5, TIX_LEGO.LAVENDER, { castShadow: false });
    [0.0, 1.65, 3.3].forEach((cx, idx) => {
      addLegoBrick(group, tracker, mats, cx, deckH + 0.06, -0.05, 1.05, 0.44, 0.95, idx === 1 ? TIX_LEGO.PURPLE : TIX_LEGO.WHITE);
      addLegoBrick(group, tracker, mats, cx, deckH + 0.5, -0.42, 1.05, 0.68, 0.22, idx === 1 ? TIX_LEGO.PURPLE : TIX_LEGO.WHITE);
    });
    // Sleek low glass coffee table in front of panel
    addLegoBrick(group, tracker, mats, 1.65, deckH + 0.06, 1.15, 2.2, 0.36, 0.72, TIX_LEGO.OBSIDIAN);
    const modFig = buildLegoMinifig(tracker, mats, faceTex, TIX_LEGO.PURPLE_BRIGHT, TIX_LEGO.DARK_GRAY, 'hair', TIX_LEGO.WOOD_WARM);
    modFig.group.position.set(1.65, deckH + 0.06, 0.25);
    group.add(modFig.group);

    // 3 Warm Architectural Auditorium Spotlights
    [
      { x: -3.1, cA: 0xffd27d, cB: 0x8b5cf6, ph: 0.4 },
      { x: 0, cA: 0xffffff, cB: 0xffd27d, ph: 1.8 },
      { x: 3.1, cA: 0x8b5cf6, cB: 0x38bdf8, ph: 3.2 },
    ].forEach((sp, i) => {
      addMovingHeadSpotlight(group, tracker, mats, fixtures, {
        x: sp.x,
        y: deckH + 4.02,
        z: -1.15,
        colorA: sp.cA,
        colorB: sp.cB,
        basePitch: 0.45,
        baseYaw: (1 - i) * 0.2,
        sweepAmpYaw: 0.28,
        sweepAmpPitch: 0.14,
        sweepSpeed: 0.24,
        phase: sp.ph,
        beamLen: 13.0,
        beamBotR: 2.1,
        maxOpacity: 0.21,
      });
    });

    nightPointAnchors.push(
      { x: 0, y: 4.1, z: centerZ + 0.6, color: 0xffd27d, intensity: 20, distance: 18 },
      { x: -3.2, y: 2.8, z: centerZ + 1.0, color: 0x8b5cf6, intensity: 12, distance: 14 },
    );
    obstacleBoxes.push({ cx: 0, cz: centerZ, w: 12.2, d: 6.7, pad: 0.35 });
  }

  // =========================================================================
  // 8. TOURS & EXPERIENCES: TIMBER AMPHITHEATER, ACOUSTIC PERGOLA & CAMPFIRE!
  // =========================================================================
  else {
    // Natural Warm Timber Deck Base
    addLegoBrick(group, tracker, mats, 0, 0, -0.6, 11.4, 0.28, 6.2, TIX_LEGO.WOOD_WARM);
    addLegoBrick(group, tracker, mats, 0, 0.28, -0.6, 10.6, 0.12, 5.4, TIX_LEGO.WOOD_LIGHT, { studs, studPitch: 0.9 });

    // Acoustic Timber Pergola Gazebo (center-back, warm cedar posts + slatted pergola roof!)
    [-3.6, 3.6].forEach((px) => {
      [-2.8, 0.6].forEach((pz) => {
        addLegoBrick(group, tracker, mats, px, 0.4, pz, 0.42, 3.8, 0.42, TIX_LEGO.WOOD_WARM);
      });
    });
    // Cross pergola rafters
    addLegoBrick(group, tracker, mats, -3.6, 4.18, -1.1, 0.46, 0.34, 4.2, TIX_LEGO.WOOD_WARM);
    addLegoBrick(group, tracker, mats, 3.6, 4.18, -1.1, 0.46, 0.34, 4.2, TIX_LEGO.WOOD_WARM);
    for (let r = 0; r < 6; r++) {
      const rz = -2.8 + r * 0.68;
      addLegoBrick(group, tracker, mats, 0, 4.34, rz, 8.2, 0.26, 0.28, TIX_LEGO.WOOD_LIGHT);
    }

    // Hanging Warm Edison String-Light Bulbs across front pergola beam!
    for (let b = -3.0; b <= 3.0; b += 1.0) {
      const bulb = addLegoBrick(group, tracker, mats, b, 3.88, 0.62, 0.22, 0.26, 0.22, TIX_LEGO.SUN_GOLD, {
        emissive: 0xffc65c,
        emissiveIntensity: 0.75,
        noBump: true,
      });
      bulb.userData.nightGlow = true;
      bulb.userData.dayEmissive = 0.6;
      bulb.userData.nightEmissive = 2.6;
    }

    // Outdoor Talk / Acoustic Cinema Canvas Screen under the Timber Pergola (exact 5.92 x 2.60 ratio!)
    const talkTex = createBannerTexture(tracker, {
      planeW: 5.92,
      planeH: 2.6,
      bgHex: '#1F1746',
      accentHex: '#D97706',
      secondaryHex: '#B6F51B',
      title: langId === 'id' ? 'SESI AKUSTIK & WORKSHOP' : 'ACOUSTIC & CAMPFIRE TALKS',
      subtitle: `${biome.name[langId].toUpperCase()} · TIXFLY RETREAT`,
      maxAnisotropy,
    });
    addLegoBrick(group, tracker, mats, 0, 0.95, -2.55, 6.2, 2.85, 0.18, TIX_LEGO.DEEP);
    const talkPlane = new THREE.Mesh(
      tracker.trackGeo(new THREE.PlaneGeometry(5.92, 2.6)),
      tracker.trackMat(
        new THREE.MeshStandardMaterial({
          map: talkTex,
          emissiveMap: talkTex,
          emissive: new THREE.Color(0xffffff),
          emissiveIntensity: 0.28,
          roughness: 0.48,
        }),
      ),
    );
    talkPlane.position.set(0, 2.38, -2.44);
    talkPlane.userData.nightGlow = true;
    talkPlane.userData.dayEmissive = 0.26;
    talkPlane.userData.nightEmissive = 1.05;
    group.add(talkPlane);

    // Acoustic Musician & Host Minifigures on wooden rugs!
    const hostFig = buildLegoMinifig(tracker, mats, faceTex, TIX_LEGO.CORAL_ORANGE, TIX_LEGO.OBSIDIAN, 'hair', TIX_LEGO.WOOD_WARM);
    hostFig.group.position.set(-0.9, 0.4, -1.2);
    const guestFig = buildLegoMinifig(tracker, mats, faceTex, TIX_LEGO.PURPLE, TIX_LEGO.DARK_GRAY, 'cap', TIX_LEGO.LIME);
    guestFig.group.position.set(0.95, 0.4, -1.2);
    group.add(hostFig.group, guestFig.group);

    // Glowing Stone-Brick Community Campfire Center-Front!
    for (let s = 0; s < 8; s++) {
      const ang = (s / 8) * Math.PI * 2;
      addLegoBrick(group, tracker, mats, Math.cos(ang) * 0.82, 0.4, 1.35 + Math.sin(ang) * 0.82, 0.42, 0.34, 0.42, TIX_LEGO.ROCK_GRAY);
    }
    const flameOuter = addLegoBrick(group, tracker, mats, 0, 0.48, 1.35, 0.56, 0.72, 0.56, TIX_LEGO.FLAME_ORANGE, {
      emissive: TIX_LEGO.FLAME_ORANGE,
      emissiveIntensity: 0.85,
      noBump: true,
    });
    flameOuter.userData.nightGlow = true;
    flameOuter.userData.dayEmissive = 0.75;
    flameOuter.userData.nightEmissive = 2.6;
    const flameInner = addLegoBrick(group, tracker, mats, 0, 1.2, 1.35, 0.32, 0.44, 0.32, TIX_LEGO.SUN_GOLD, {
      emissive: TIX_LEGO.SUN_GOLD,
      emissiveIntensity: 0.95,
      noBump: true,
    });
    flameInner.userData.nightGlow = true;
    flameInner.userData.dayEmissive = 0.8;
    flameInner.userData.nightEmissive = 2.8;

    // Stepped Wooden LEGO Amphitheater Benches (Left Wing) + Artisan Coffee Bar (Right Wing)!
    for (let tier = 0; tier < 2; tier++) {
      const bx = -4.55 - tier * 0.75;
      addLegoBrick(group, tracker, mats, bx, 0.4, 0.6, 0.68, 0.44 + tier * 0.32, 3.2, TIX_LEGO.WOOD_WARM);
      addLegoBrick(group, tracker, mats, bx, 0.84 + tier * 0.32, 0.6, 0.58, 0.14, 2.8, tier === 0 ? TIX_LEGO.PURPLE : TIX_LEGO.LIME);
    }
    // Right Wing: Outdoor Pour-Over Coffee Bar
    addLegoBrick(group, tracker, mats, 4.75, 0.4, 0.45, 1.45, 0.92, 2.7, TIX_LEGO.WHITE);
    addLegoBrick(group, tracker, mats, 4.75, 1.32, 0.45, 1.56, 0.14, 2.8, TIX_LEGO.WOOD_WARM);
    addLegoBrick(group, tracker, mats, 4.75, 1.46, 0.25, 0.55, 0.52, 0.65, TIX_LEGO.OBSIDIAN);
    const coffeeGlow = addLegoBrick(group, tracker, mats, 4.75, 1.62, 0.6, 0.35, 0.2, 0.08, TIX_LEGO.SUN_GOLD, {
      emissive: TIX_LEGO.SUN_GOLD,
      emissiveIntensity: 0.7,
    });
    coffeeGlow.userData.nightGlow = true;
    coffeeGlow.userData.dayEmissive = 0.6;
    coffeeGlow.userData.nightEmissive = 2.0;

    // Warm Golden & Indigo Acoustic Wash Lights under Pergola
    [
      { x: -2.2, cA: 0xffb347, cB: 0x8b5cf6, ph: 0.6 },
      { x: 2.2, cA: 0xf59e0b, cB: 0xb6f51b, ph: 2.6 },
    ].forEach((sp, idx) => {
      addMovingHeadSpotlight(group, tracker, mats, fixtures, {
        x: sp.x,
        y: 4.25,
        z: 0.45,
        colorA: sp.cA,
        colorB: sp.cB,
        basePitch: 0.36,
        baseYaw: idx === 0 ? 0.22 : -0.22,
        sweepAmpYaw: 0.28,
        sweepAmpPitch: 0.12,
        sweepSpeed: 0.24,
        phase: sp.ph,
        beamLen: 12.0,
        beamBotR: 2.1,
        maxOpacity: 0.2,
      });
    });

    nightPointAnchors.push(
      { x: 0, y: 1.8, z: centerZ + 1.4, color: 0xff8c2b, intensity: 24, distance: 18 },
      { x: 0, y: 4.1, z: centerZ - 0.4, color: 0xffd166, intensity: 14, distance: 15 },
    );
    obstacleBoxes.push({ cx: 0, cz: centerZ - 0.3, w: 12.4, d: 6.9, pad: 0.35 });
  }

  return {
    group,
    obstacleBoxes,
    obstacleCircles,
    fixtures,
    nightPointAnchors,
    bandPerformers,
  };
}
