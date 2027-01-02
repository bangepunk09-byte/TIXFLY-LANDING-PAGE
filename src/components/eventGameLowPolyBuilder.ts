import * as THREE from 'three';
import {
  BIOMES,
  GAME_MODULES,
  isModuleAllowedForEventType,
  type BiomeConfig,
  type BiomeId,
  type EventTypeId,
  type GameModuleId,
} from '../data/eventGameConfig';
import {
  addLegoBrick,
  buildFloatingIslandUnderbelly,
  buildLegoCloud,
  buildLegoFoodTruck,
  buildLegoGlampingTent,
  buildLegoLampPost,
  buildLegoMinifig,
  buildLegoOakTree,
  buildLegoPalmTree,
  buildLegoPineTree,
  buildLegoPlotMarker,
  buildLegoSponsorBooth,
  buildLegoTowerCrane,
  buildVoxelRockCrag,
  buildVoxelSeaIslet,
  createMinifigFaceTexture,
  createResourceTracker,
  createVolumetricDustMotes,
  createVolumetricSunShafts,
  LegoMaterialBank,
  ObstacleRegistry,
  StudBatcher,
  TIX_LEGO,
  type VolumetricDustHandle,
  type VolumetricLightShaftHandle,
} from './legoBrickPrimitives';
import {
  buildEventCenterpiece,
  type BandPerformerHandle,
  type CenterpieceBeamFixture,
} from './legoEventCenterpieces';
import { addSixPurpleFnbTenants, populateVenueSurroundings } from './legoVenueSurroundings';
import {
  buildStageLeaderboardScreens,
  type StageLeaderboardScreensHandle,
} from './stageLeaderboardScreens';

export interface NightPointLightHandle {
  light: THREE.PointLight;
  maxIntensity: number;
  baseColor: THREE.Color;
  altColor?: THREE.Color;
  phase: number;
}

export interface NightGlowHandle {
  mat: THREE.MeshStandardMaterial;
  dayEmissive: number;
  nightEmissive: number;
}

export interface AnimatedWorldHandles {
  clouds: Array<{ mesh: THREE.Object3D; baseX: number; speed: number; phase: number }>;
  waterMesh: THREE.Mesh | null;
  waterBaseY: Float32Array | null;
  wildlife: Array<{ group: THREE.Object3D; head?: THREE.Object3D; phase: number }>;
  craneJibs: THREE.Object3D[];
  plotMarkers: Map<GameModuleId, { group: THREE.Group; pin: THREE.Object3D; baseY: number }>;
  incidentBeacons: Map<
    GameModuleId,
    { group: THREE.Group; diamond: THREE.Object3D; ring: THREE.Mesh; baseY: number }
  >;
  spinWheels: THREE.Object3D[];
  beacons: Array<{ mesh: THREE.Object3D; baseY: number; phase: number }>;
  visitors: VisitorAgent[];
  jumpProps: Array<{ x: number; z: number; r: number }>;
  obstacles: ObstacleRegistry;
  beamFixtures: CenterpieceBeamFixture[];
  bandPerformers: BandPerformerHandle[];
  nightPointLights: NightPointLightHandle[];
  nightGlows: NightGlowHandle[];
  starField: THREE.Points | null;
  sunsetSun: THREE.Group | null;
  volumetricShafts: VolumetricLightShaftHandle[];
  volumetricDust: VolumetricDustHandle;
  leaderboardScreens: StageLeaderboardScreensHandle;
  fnbHitTargets: THREE.Object3D[];
  disposables: {
    geometries: THREE.BufferGeometry[];
    materials: THREE.Material[];
    textures: THREE.Texture[];
  };
}

export interface VisitorAgent {
  group: THREE.Group;
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
  x: number;
  z: number;
  targetX: number;
  targetZ: number;
  finalTargetX: number;
  finalTargetZ: number;
  hasWaypoint: boolean;
  avoidSide: number;
  stuckTime: number;
  checkX: number;
  checkZ: number;
  checkTimer: number;
  yOffset: number;
  velY: number;
  jumpCooldown: number;
  speed: number;
  waitTimer: number;
  phase: number;
  alertSprite: THREE.Mesh;
}

function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Exact LEGO stepped baseplate height at (x, z) so every structure, tree,
 * TixFly module, and LEGO minifigure stands flush on the bricks with zero floating.
 */
export function groundHeightAt(biomeId: BiomeId, x: number, z: number): number {
  const ax = Math.abs(x);
  const az = Math.abs(z);

  if (biomeId === 'indoor') {
    return ax <= 25.4 && az <= 21.4 ? 0.42 : -0.35;
  }

  if (biomeId === 'beach') {
    if (z > 19.6 || x < -24.5 || Math.hypot(x * 0.88, z) > 28.5) return -0.38;
    return 0.42;
  }

  if (biomeId === 'stadium') {
    if (ax <= 24.4 && az <= 20.4) return 0.42;
    return 0.9;
  }

  if (biomeId === 'mountain') {
    if (x < -16.6 && z > 12.6 && z < 20.0) return -0.15; // alpine stream bed
    if (ax <= 24.4 && az <= 20.4) return 0.42;
    return 1.2;
  }

  // Forest: flat LEGO clearing + front-right turquoise stream cove
  if (x > 14.5 && x < 24.4 && z > 11.5 && z < 20.0) {
    return -0.18;
  }
  if (ax <= 24.4 && az <= 20.4) return 0.42;
  return 1.15;
}

/**
 * Creates a crisp LEGO printed sign tile texture whose pixel aspect ratio EXACTLY matches
 * (planeW / planeH) — guaranteeing ZERO squashed ("gepeng") text and generous margins!
 */
function createSignCanvasTexture(
  title: string,
  subtitle: string,
  bgColor: string,
  accentColor: string,
  textColor: string,
  maxAnisotropy: number,
  planeW = 2.8,
  planeH = 0.78,
): THREE.CanvasTexture {
  const aspect = Math.max(0.5, planeW / Math.max(0.1, planeH));
  const height = 320;
  const width = Math.min(1024, Math.max(320, Math.round(height * aspect)));
  const finalH = Math.max(160, Math.round(width / aspect));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = finalH;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, width, finalH);

    // Crisp LEGO tile border with generous breathing inset
    const borderW = Math.max(5, Math.round(finalH * 0.036));
    const inset = Math.round(finalH * 0.055);
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = borderW;
    ctx.strokeRect(inset, inset, width - inset * 2, finalH - inset * 2);

    // Sleek top electric lime accent stripe
    const barPad = inset + borderW + 4;
    ctx.fillStyle = accentColor;
    ctx.fillRect(barPad, barPad, width - barPad * 2, Math.max(8, Math.round(finalH * 0.09)));

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const maxTextW = width * 0.82;

    // Title with balanced vertical breathing room
    ctx.fillStyle = textColor;
    let titleSize = Math.round(finalH * 0.25);
    ctx.font = `800 ${titleSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
    while (ctx.measureText(title).width > maxTextW && titleSize > 16) {
      titleSize -= 2;
      ctx.font = `800 ${titleSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
    }
    ctx.fillText(title, width / 2, finalH * 0.49);

    // Subtitle
    ctx.fillStyle = accentColor;
    let subSize = Math.round(finalH * 0.135);
    ctx.font = `700 ${subSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
    while (ctx.measureText(subtitle).width > maxTextW && subSize > 12) {
      subSize -= 1;
      ctx.font = `700 ${subSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
    }
    ctx.fillText(subtitle, width / 2, finalH * 0.76);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

function makeCanvasMat(
  tracker: ReturnType<typeof createResourceTracker>,
  maxAnisotropy: number,
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  opts?: { emissiveIntensity?: number; roughness?: number },
): THREE.MeshStandardMaterial {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) draw(ctx, w, h);
  const tex = tracker.trackTex(new THREE.CanvasTexture(canvas));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tracker.trackMat(
    new THREE.MeshStandardMaterial({
      map: tex,
      emissiveMap: tex,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: opts?.emissiveIntensity ?? 0.22,
      roughness: opts?.roughness ?? 0.42,
    }),
  );
}

function buildPhotoTaggingStudio(
  group: THREE.Group,
  tracker: ReturnType<typeof createResourceTracker>,
  mats: LegoMaterialBank,
  maxAnisotropy: number,
): void {
  const PURPLE_HEX = 0x4c2ee5;
  const PURPLE_DEEP = 0x351ab0;
  const RED_HEX = 0xd91418;
  const BLACK_HEX = 0x181820;
  const SILVER_HEX = 0xd4d9e2;

  const purpleArchMat = mats.plastic(PURPLE_HEX, { roughness: 0.42, metalness: 0.04, noBump: true });
  const purpleDeckMat = mats.plastic(PURPLE_HEX, { roughness: 0.46, metalness: 0.03, noBump: true });
  const purpleDeepMat = mats.plastic(PURPLE_DEEP, { roughness: 0.48, metalness: 0.02, noBump: true });
  const redCleanMat = mats.plastic(RED_HEX, { roughness: 0.4, metalness: 0.04, noBump: true });
  const blackMat = mats.plastic(BLACK_HEX, { roughness: 0.34, metalness: 0.42, surface: 'metal', noBump: true });
  const silverMat = mats.plastic(SILVER_HEX, { roughness: 0.28, metalness: 0.65, surface: 'metal', noBump: true });
  const whitePaperMat = mats.plastic(0xffffff, { roughness: 0.55, noBump: true });

  // Ground contact shadow + Spacious Non-Overlapping Red Carpet & Rear Purple Stage Deck (5.0m x 2.8m)
  mats.addContactShadow(group, 0, 0, 0.04, 5.4, 3.3, 0.5);

  const redCarpet = new THREE.Mesh(
    tracker.trackGeo(new THREE.BoxGeometry(5.0, 0.06, 1.66)),
    mats.plastic(0xc90f13, { roughness: 0.78, noBump: true }),
  );
  redCarpet.position.set(0, 0.03, 0.54);
  redCarpet.receiveShadow = true;
  group.add(redCarpet);

  const purpleDeck = new THREE.Mesh(
    tracker.trackGeo(new THREE.BoxGeometry(5.0, 0.16, 1.06)),
    purpleDeckMat,
  );
  purpleDeck.position.set(0, 0.08, -0.82);
  purpleDeck.castShadow = true;
  purpleDeck.receiveShadow = true;
  group.add(purpleDeck);

  // Seamless Extruded Rounded-Corner Purple Tunnel Pavilion (Zero bulging cylinders!)
  const pav = new THREE.Group();
  pav.position.set(0.14, 0.16, -0.82);
  group.add(pav);

  const pavW = 2.7;
  const pavH = 1.72;
  const pavD = 0.88;
  const wallT = 0.13;
  const floorT = 0.08;
  const outerR = 0.28;
  const innerR = outerR - wallT;
  const hw = pavW / 2;
  const ihw = hw - wallT;
  const ihTop = pavH - wallT;

  const archShape = new THREE.Shape();
  archShape.moveTo(-hw, 0);
  archShape.lineTo(hw, 0);
  archShape.lineTo(hw, pavH - outerR);
  archShape.absarc(hw - outerR, pavH - outerR, outerR, 0, Math.PI / 2, false);
  archShape.lineTo(-hw + outerR, pavH);
  archShape.absarc(-hw + outerR, pavH - outerR, outerR, Math.PI / 2, Math.PI, false);
  archShape.lineTo(-hw, 0);

  const archHole = new THREE.Path();
  archHole.moveTo(-ihw, floorT);
  archHole.lineTo(-ihw, ihTop - innerR);
  archHole.absarc(-ihw + innerR, ihTop - innerR, innerR, Math.PI, Math.PI / 2, true);
  archHole.lineTo(ihw - innerR, ihTop);
  archHole.absarc(ihw - innerR, ihTop - innerR, innerR, Math.PI / 2, 0, true);
  archHole.lineTo(ihw, floorT);
  archHole.lineTo(-ihw, floorT);
  archShape.holes.push(archHole);

  const archGeo = tracker.trackGeo(
    new THREE.ExtrudeGeometry(archShape, {
      depth: pavD,
      bevelEnabled: false,
      curveSegments: 18,
    }),
  );
  archGeo.translate(0, 0, -pavD / 2);
  const archShell = new THREE.Mesh(archGeo, purpleArchMat);
  archShell.castShadow = true;
  archShell.receiveShadow = true;
  pav.add(archShell);

  // Subtle recessed inner plinth strip for depth
  const innerFloor = new THREE.Mesh(
    tracker.trackGeo(new THREE.BoxGeometry(ihw * 2, 0.016, pavD - 0.02)),
    purpleDeepMat,
  );
  innerFloor.position.set(0, floorT + 0.008, 0);
  innerFloor.receiveShadow = true;
  pav.add(innerFloor);

  // Solid Back Wall ONLY across the right ~63% (leaving crisp open window behind TixFly & Printer!)
  const backPanelW = ihw + 0.34;
  const backPanelMesh = new THREE.Mesh(
    tracker.trackGeo(new THREE.BoxGeometry(backPanelW, ihTop - floorT, 0.06)),
    purpleArchMat,
  );
  backPanelMesh.position.set(ihw - backPanelW / 2, floorT + (ihTop - floorT) / 2, -pavD / 2 + 0.03);
  backPanelMesh.castShadow = true;
  backPanelMesh.receiveShadow = true;
  pav.add(backPanelMesh);

  // Crisp Canvas Textures for Cubes, Standee, Collage, TV & Smartphone Standee
  const semuaEventMat = makeCanvasMat(tracker, maxAnisotropy, 256, 256, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#5B39F5');
    grad.addColorStop(1, '#3D1ECA');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 22px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText('TixFly', 30, 62);
    ctx.font = '800 27px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText('Semua', 30, 108);
    ctx.fillText('Jenis event', 30, 140);
    ctx.fillText('Dalam satu', 30, 172);
    ctx.fillText('Platform', 30, 204);
  });

  const lookinMat = makeCanvasMat(tracker, maxAnisotropy, 256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#DC1414';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 54px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText('Lookin', w / 2, h / 2 + 6);
  });

  const cuitMat = makeCanvasMat(tracker, maxAnisotropy, 256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#DC1414';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 62px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText('Cuit', w / 2, h / 2);
  });

  const tixPrinterMat = makeCanvasMat(tracker, maxAnisotropy, 256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#4C2EE5';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 42px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText('TixFly', w / 2, 66);
    ctx.fillStyle = '#181430';
    ctx.fillRect(32, 114, w - 64, 24);
  });

  const ticketCaptureMat = makeCanvasMat(tracker, maxAnisotropy, 320, 320, (ctx, w, h) => {
    ctx.fillStyle = '#4728DA';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#DC1414';
    ctx.lineWidth = 14;
    ctx.strokeRect(7, 7, w - 14, h - 14);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 18px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText('TixFly', 30, 108);
    ctx.fillText('Cuit', 36, 232);
    ctx.fillText('Lookin', 228, 174);
    ctx.fillStyle = '#FFD426';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 44px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText('TICKET', w / 2 + 10, 104);
    ctx.fillText('CAPTURE', w / 2, 162);
    ctx.fillText('CONNECT', w / 2 + 4, 220);
  });

  const collageWallMat = makeCanvasMat(tracker, maxAnisotropy, 512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#4C2EE5';
    ctx.fillRect(0, 0, w, h);
    const cards: Array<[number, number, number, number, string, string?]> = [
      [48, 66, 90, 112, '#DC1414', 'Lookin'],
      [148, 32, 88, 108, '#E6D6C8'],
      [246, 48, 86, 110, '#2F4670'],
      [342, 66, 94, 104, '#1A1C2C'],
      [42, 176, 96, 112, '#28456A'],
      [146, 144, 90, 112, '#533B2E'],
      [242, 138, 92, 118, '#B88948'],
      [338, 152, 104, 84, '#FFFFFF'],
      [78, 240, 92, 104, '#DC1414'],
      [178, 246, 90, 98, '#231C2B', 'ENOLA'],
      [274, 252, 88, 96, '#48289A'],
      [360, 248, 92, 110, '#DC1414', 'Cuit'],
      [94, 354, 88, 96, '#9A6C48'],
      [190, 358, 94, 96, '#262C3C'],
      [292, 362, 88, 88, '#394B64'],
    ];
    cards.forEach(([x, y, cw, ch, col, label]) => {
      ctx.fillStyle = col;
      ctx.fillRect(x, y, cw, ch);
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, cw, ch);
      if (label) {
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '800 20px "Plus Jakarta Sans", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, x + cw / 2, y + ch / 2);
      }
    });
    ctx.fillStyle = '#F5B800';
    ctx.beginPath();
    ctx.arc(360, 256, 22, 0, Math.PI * 2);
    ctx.fill();
  });

  const collabScreenMat = makeCanvasMat(
    tracker,
    maxAnisotropy,
    512,
    288,
    (ctx, w, h) => {
      ctx.fillStyle = '#3B1EC9';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.font = '800 22px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillText('TixFly', w * 0.44, 82);
      ctx.fillText('Cuit', w * 0.64, 90);
      ctx.fillText('Lookin', w * 0.46, 212);
      ctx.fillStyle = '#FFD426';
      ctx.textBaseline = 'middle';
      ctx.font = '900 58px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillText('COLLABORATION', w / 2, h / 2 + 4);
    },
    { emissiveIntensity: 0.34 },
  );

  const phoneFeedMat = makeCanvasMat(tracker, maxAnisotropy, 280, 480, (ctx, w, h) => {
    ctx.fillStyle = '#F6F7FB';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#DC1414';
    ctx.font = '900 24px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Cuit', w / 2, 36);
    ctx.strokeStyle = '#E58A8A';
    ctx.lineWidth = 3;
    ctx.strokeRect(22, 74, w - 44, 256);
    ctx.fillStyle = '#E3E7F2';
    ctx.fillRect(28, 80, w - 56, 244);
    ctx.fillStyle = '#2B2F44';
    ctx.beginPath();
    ctx.arc(38, 376, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(58, 370, 118, 10);
    ctx.fillStyle = '#8F96B0';
    ctx.fillRect(58, 388, 84, 8);
  });

  // 1. Far-left TixFly Purple Cube ("Semua Jenis event Dalam satu Platform") -> x = [-1.17 .. -0.75]
  const leftCube = new THREE.Mesh(
    tracker.trackGeo(new THREE.BoxGeometry(0.42, 0.42, 0.44)),
    [purpleArchMat, purpleArchMat, purpleArchMat, purpleArchMat, semuaEventMat, purpleArchMat],
  );
  leftCube.position.set(-0.96, floorT + 0.21, 0.06);
  leftCube.castShadow = true;
  leftCube.receiveShadow = true;
  pav.add(leftCube);

  // 2. Lookin Red Cube + Stacked TixFly Printer Cube + Crisp Curling Strip -> x = [-0.73 .. -0.31]
  const lookinCube = new THREE.Mesh(
    tracker.trackGeo(new THREE.BoxGeometry(0.42, 0.42, 0.44)),
    [cuitMat, redCleanMat, redCleanMat, redCleanMat, lookinMat, redCleanMat],
  );
  lookinCube.position.set(-0.52, floorT + 0.21, 0.06);
  lookinCube.castShadow = true;
  lookinCube.receiveShadow = true;
  pav.add(lookinCube);

  const printerCube = new THREE.Mesh(
    tracker.trackGeo(new THREE.BoxGeometry(0.42, 0.42, 0.44)),
    [semuaEventMat, purpleArchMat, purpleArchMat, purpleArchMat, tixPrinterMat, purpleArchMat],
  );
  printerCube.position.set(-0.52, floorT + 0.63, 0.06);
  printerCube.castShadow = true;
  printerCube.receiveShadow = true;
  pav.add(printerCube);

  // Curved white paper strip stopping cleanly above "Lookin" label
  const stripA = new THREE.Mesh(
    tracker.trackGeo(new THREE.BoxGeometry(0.22, 0.16, 0.02)),
    whitePaperMat,
  );
  stripA.position.set(-0.52, floorT + 0.59, 0.31);
  stripA.rotation.x = -0.38;
  pav.add(stripA);

  const stripB = new THREE.Mesh(
    tracker.trackGeo(new THREE.BoxGeometry(0.22, 0.16, 0.02)),
    whitePaperMat,
  );
  stripB.position.set(-0.52, floorT + 0.45, 0.34);
  stripB.rotation.x = 0.24;
  pav.add(stripB);

  // 3. Center Red Tubular Stand + "TICKET CAPTURE CONNECT" Board -> x = [-0.21 .. +0.29]
  const legMat = redCleanMat;
  [-0.14, 0.22].forEach((lx) => {
    const leg = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(0.018, 0.018, 0.96, 8)), legMat);
    leg.position.set(lx, floorT + 0.48, -0.04);
    leg.castShadow = true;
    pav.add(leg);
  });
  const topBar = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(0.018, 0.018, 0.38, 8)), legMat);
  topBar.rotation.z = Math.PI / 2;
  topBar.position.set(0.04, floorT + 0.96, -0.04);
  pav.add(topBar);
  const topHandle = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(0.2, 0.045, 0.05)), legMat);
  topHandle.position.set(0.04, floorT + 0.98, -0.04);
  pav.add(topHandle);

  const captureBoard = new THREE.Mesh(
    tracker.trackGeo(new THREE.BoxGeometry(0.5, 0.5, 0.036)),
    [redCleanMat, redCleanMat, redCleanMat, redCleanMat, ticketCaptureMat, redCleanMat],
  );
  captureBoard.position.set(0.04, floorT + 0.61, 0.0);
  captureBoard.castShadow = true;
  pav.add(captureBoard);

  // 4. Flat Photo Collage Posters mounted flush on Right Interior Back Wall
  const collagePoster = new THREE.Mesh(
    tracker.trackGeo(new THREE.BoxGeometry(1.06, 1.24, 0.01)),
    [purpleArchMat, purpleArchMat, purpleArchMat, purpleArchMat, collageWallMat, purpleArchMat],
  );
  collagePoster.position.set(0.6, floorT + 0.78, -pavD / 2 + 0.066);
  pav.add(collagePoster);

  // 5. Far-right Red Cube ("Cuit") -> x = [+0.73 .. +1.15] (clean gap from TICKET CAPTURE CONNECT)
  const cuitCube = new THREE.Mesh(
    tracker.trackGeo(new THREE.BoxGeometry(0.42, 0.42, 0.44)),
    [redCleanMat, lookinMat, redCleanMat, redCleanMat, cuitMat, redCleanMat],
  );
  cuitCube.position.set(0.94, floorT + 0.21, 0.12);
  cuitCube.castShadow = true;
  cuitCube.receiveShadow = true;
  pav.add(cuitCube);

  // ---- EXTERIOR NON-OVERLAPPING CARPET PROPS (Zero Human Characters) ----
  // A. Far-Left Tall Red Rounded Smartphone Social Standee ("Cuit")
  const phoneGroup = new THREE.Group();
  phoneGroup.position.set(-2.14, 0.06, 0.78);
  phoneGroup.rotation.y = 0.52;
  const phoneBase = new THREE.Mesh(
    tracker.trackGeo(new THREE.BoxGeometry(0.64, 0.07, 0.22)),
    redCleanMat,
  );
  phoneBase.position.set(0, 0.035, 0);
  phoneBase.castShadow = true;
  phoneGroup.add(phoneBase);

  const phW = 0.54;
  const phH = 0.96;
  const phR = 0.065;
  const phShape = new THREE.Shape();
  phShape.moveTo(-phW / 2 + phR, 0);
  phShape.lineTo(phW / 2 - phR, 0);
  phShape.absarc(phW / 2 - phR, phR, phR, -Math.PI / 2, 0, false);
  phShape.lineTo(phW / 2, phH - phR);
  phShape.absarc(phW / 2 - phR, phH - phR, phR, 0, Math.PI / 2, false);
  phShape.lineTo(-phW / 2 + phR, phH);
  phShape.absarc(-phW / 2 + phR, phH - phR, phR, Math.PI / 2, Math.PI, false);
  phShape.lineTo(-phW / 2, phR);
  phShape.absarc(-phW / 2 + phR, phR, phR, Math.PI, Math.PI * 1.5, false);
  const phFrameGeo = tracker.trackGeo(
    new THREE.ExtrudeGeometry(phShape, { depth: 0.055, bevelEnabled: false, curveSegments: 10 }),
  );
  phFrameGeo.translate(0, 0.07, -0.0275);
  const phFrame = new THREE.Mesh(phFrameGeo, redCleanMat);
  phFrame.castShadow = true;
  phoneGroup.add(phFrame);

  const phoneScreen = new THREE.Mesh(
    tracker.trackGeo(new THREE.BoxGeometry(0.45, 0.85, 0.012)),
    [redCleanMat, redCleanMat, redCleanMat, redCleanMat, phoneFeedMat, redCleanMat],
  );
  phoneScreen.position.set(0, 0.54, 0.032);
  phoneGroup.add(phoneScreen);
  group.add(phoneGroup);

  // B. Mid-Left Dual-Pole Black TV Stand ("COLLABORATION") — completely left of the Purple Pavilion!
  const tvGroup = new THREE.Group();
  tvGroup.position.set(-1.66, 0.06, -0.02);
  tvGroup.rotation.y = 0.16;
  const tvFootGeo = tracker.trackGeo(new THREE.BoxGeometry(0.46, 0.032, 0.08));
  [-0.62, 0.62].forEach((rot) => {
    const bar = new THREE.Mesh(tvFootGeo, blackMat);
    bar.position.set(0, 0.016, 0);
    bar.rotation.y = rot;
    bar.castShadow = true;
    tvGroup.add(bar);
  });
  const tvPoleGeo = tracker.trackGeo(new THREE.CylinderGeometry(0.016, 0.016, 1.32, 8));
  [-0.07, 0.07].forEach((px) => {
    const pole = new THREE.Mesh(tvPoleGeo, blackMat);
    pole.position.set(px, 0.68, -0.02);
    pole.castShadow = true;
    tvGroup.add(pole);
  });
  const tvBezel = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(0.84, 0.49, 0.038)), blackMat);
  tvBezel.position.set(0, 1.0, 0.015);
  tvBezel.castShadow = true;
  tvGroup.add(tvBezel);
  const tvScreen = new THREE.Mesh(
    tracker.trackGeo(new THREE.BoxGeometry(0.79, 0.44, 0.014)),
    [blackMat, blackMat, blackMat, blackMat, collabScreenMat, blackMat],
  );
  tvScreen.position.set(0, 1.0, 0.038);
  tvGroup.add(tvScreen);
  group.add(tvGroup);

  // C. Center DSLR Camera on Thin 3-Legged Tripod facing the Pavilion
  const tripodGroup = new THREE.Group();
  tripodGroup.position.set(0.16, 0.06, 0.88);
  const legGeo = tracker.trackGeo(new THREE.CylinderGeometry(0.013, 0.01, 0.84, 6));
  [
    [0, -0.17, 0.21, 0],
    [-0.16, 0.14, -0.15, -0.21],
    [0.16, 0.14, -0.15, 0.21],
  ].forEach(([lx, lz, rx, rz]) => {
    const leg = new THREE.Mesh(legGeo, blackMat);
    leg.position.set(lx * 0.52, 0.39, lz * 0.52);
    leg.rotation.set(rx, 0, rz);
    leg.castShadow = true;
    tripodGroup.add(leg);
  });
  const camBody = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(0.16, 0.11, 0.11)), blackMat);
  camBody.position.set(0, 0.82, 0);
  camBody.castShadow = true;
  tripodGroup.add(camBody);
  const camLens = new THREE.Mesh(
    tracker.trackGeo(new THREE.CylinderGeometry(0.04, 0.045, 0.09, 10)),
    silverMat,
  );
  camLens.rotation.x = Math.PI / 2;
  camLens.position.set(0, 0.82, -0.08);
  tripodGroup.add(camLens);
  group.add(tripodGroup);

  // D. Far-Right Standing Purple Roll-Up Banner — clear to the right of the Pavilion
  const rollupGroup = new THREE.Group();
  rollupGroup.position.set(2.12, 0.06, 0.66);
  rollupGroup.rotation.y = -0.52;
  const rollerCassette = new THREE.Mesh(
    tracker.trackGeo(new THREE.BoxGeometry(0.66, 0.06, 0.09)),
    silverMat,
  );
  rollerCassette.position.set(0, 0.03, 0);
  rollerCassette.castShadow = true;
  rollupGroup.add(rollerCassette);
  [-0.18, 0.18].forEach((fx) => {
    const foot = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(0.038, 0.02, 0.22)), blackMat);
    foot.position.set(fx, 0.01, 0.06);
    rollupGroup.add(foot);
  });
  const rollupBanner = new THREE.Mesh(
    tracker.trackGeo(new THREE.BoxGeometry(0.6, 1.3, 0.016)),
    purpleArchMat,
  );
  rollupBanner.position.set(0, 0.71, 0);
  rollupBanner.castShadow = true;
  rollupGroup.add(rollupBanner);
  const topClamp = new THREE.Mesh(
    tracker.trackGeo(new THREE.BoxGeometry(0.64, 0.032, 0.036)),
    silverMat,
  );
  topClamp.position.set(0, 1.375, 0);
  rollupGroup.add(topClamp);
  group.add(rollupGroup);
}

function createFeatherFlagTexture(
  label: string,
  variant: 'chevrons' | 'circles',
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const w = 224;
  const h = 560;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    if (variant === 'chevrons') {
      grad.addColorStop(0, '#4324D4');
      grad.addColorStop(1, '#6C4BFF');
    } else {
      grad.addColorStop(0, '#2B1985');
      grad.addColorStop(1, '#5232E5');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Sleek vertical lime edge stripe
    ctx.fillStyle = '#C6FF34';
    ctx.fillRect(0, 0, 14, h);

    // Top branding band
    ctx.fillStyle = '#1B1054';
    ctx.fillRect(22, 62, w - 34, 72);
    ctx.fillStyle = '#C6FF34';
    ctx.font = '900 30px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, w * 0.54, 98);

    // Motif matching reference umbul-umbul chevrons / circles
    ctx.strokeStyle = variant === 'chevrons' ? '#C6FF34' : '#FFFFFF';
    ctx.lineWidth = 11;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (variant === 'chevrons') {
      for (let i = 0; i < 6; i++) {
        const cy = 220 + i * 48;
        ctx.beginPath();
        ctx.moveTo(48, cy + 18);
        ctx.lineTo(w * 0.54, cy - 10);
        ctx.lineTo(w - 28, cy + 18);
        ctx.stroke();
      }
    } else {
      for (let i = 0; i < 5; i++) {
        const cy = 218 + i * 58;
        ctx.strokeStyle = i % 2 === 0 ? '#C6FF34' : '#FFFFFF';
        ctx.beginPath();
        ctx.arc(w * 0.54, cy, 20, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

export function buildLowPolyBiomeWorld(
  biomeId: BiomeId,
  eventType: EventTypeId,
  maxAnisotropy: number,
  langId: 'en' | 'id',
): { worldGroup: THREE.Group; handles: AnimatedWorldHandles } {
  const biome: BiomeConfig = BIOMES[biomeId];
  const worldGroup = new THREE.Group();
  const rand = seededRandom(
    biomeId.split('').reduce((acc, ch) => acc * 37 + ch.charCodeAt(0), 29),
  );

  const tracker = createResourceTracker();
  const mats = new LegoMaterialBank(tracker, maxAnisotropy);
  const studs = new StudBatcher();
  const obstacles = new ObstacleRegistry();
  const faceTex = createMinifigFaceTexture(tracker);

  const activeBiomePlots = biome.plots.filter((p) =>
    isModuleAllowedForEventType(p.moduleId, eventType),
  );
  const getPlotHalfExtents = (moduleId: GameModuleId): [number, number] => {
    if (moduleId === 'qrCheckin') return [4.85, 2.55];
    if (moduleId === 'multipleGates') return [2.35, 3.75];
    if (moduleId === 'seatmap') return [3.85, 2.35];
    return [1.85, 1.6];
  };
  const isNearPlot = (x: number, z: number, pad = 1.0) =>
    activeBiomePlots.some((p) => {
      const [hw, hd] = getPlotHalfExtents(p.moduleId);
      if (Math.abs(p.x - x) < hw + pad && Math.abs(p.z - z) < hd + pad) return true;
      // Multiple Gates renders twin arches at BOTH the West (-20.8, 3.2) and East (+20.8, 3.2) road ends
      if (p.moduleId === 'multipleGates') {
        return Math.abs(-p.x - x) < hw + pad && Math.abs(p.z - z) < hd + pad;
      }
      return false;
    });

  // =========================================================================
  // 1. FLOATING VOXEL ISLAND BASEPLATE + TURQUOISE SEA + TERRACOTTA CLIFFS
  // =========================================================================
  const horizonColor =
    biomeId === 'indoor'
      ? 0x1a7e9e
      : biomeId === 'beach'
        ? TIX_LEGO.WATER_TURQUOISE
        : 0x1896b8;

  const horizonPlate = new THREE.Mesh(
    tracker.trackGeo(new THREE.CylinderGeometry(142, 146, 1.4, 40)),
    mats.plastic(horizonColor, {
      surface: 'water',
      roughness: 0.22,
      uvRepeat: [34, 34],
    }),
  );
  horizonPlate.position.y = -2.22;
  horizonPlate.receiveShadow = false;
  worldGroup.add(horizonPlate);

  // Outer thick LEGO diorama plinth skirt (strictly non-overlapping vertical layers!)
  const plateW = biomeId === 'indoor' ? 52.0 : 50.0;
  const plateD = biomeId === 'indoor' ? 44.0 : 42.0;

  // Dramatic Stepped Earthy-Brown & Terracotta Floating Island Underbelly strictly BELOW purple rim (ZERO Z-fighting!)
  buildFloatingIslandUnderbelly(
    worldGroup,
    tracker,
    mats,
    plateW / 2 + 0.72,
    plateD / 2 + 0.72,
    -0.04,
    -1.52,
    biomeId.charCodeAt(0) * 19 + 41,
  );

  addLegoBrick(worldGroup, tracker, mats, 0, -0.85, 0, plateW + 1.4, 0.85, plateD + 1.4, TIX_LEGO.TERRACOTTA_DARK, {
    castShadow: false,
    surface: 'rock',
  });
  addLegoBrick(worldGroup, tracker, mats, 0, 0.0, 0, plateW + 0.75, 0.14, plateD + 0.75, TIX_LEGO.PURPLE, {
    castShadow: false,
  });

  // Main playable LEGO baseplate slab with biome-matched high-res tiled PBR textures
  const mainSurfaceColor =
    biomeId === 'indoor'
      ? TIX_LEGO.WHITE
      : biomeId === 'beach'
        ? TIX_LEGO.SAND_WARM
        : biomeId === 'stadium'
          ? TIX_LEGO.GRASS_FRESH
          : biomeId === 'mountain'
            ? TIX_LEGO.GRASS_BRIGHT
            : TIX_LEGO.GRASS_FRESH;

  const mainSurfacePbr =
    biomeId === 'indoor' ? 'tile' : biomeId === 'beach' ? 'sand' : 'grass';

  addLegoBrick(worldGroup, tracker, mats, 0, 0.14, 0, plateW, 0.28, plateD, mainSurfaceColor, {
    castShadow: false,
    surface: mainSurfacePbr,
    uvRepeat: biomeId === 'indoor' ? [16, 14] : [14, 12],
  });

  // Note: Baseplate studs are stamped AFTER all walkways, centerpieces, plots & obstacles are registered
  // (at the end of buildLowPolyBiomeWorld) so ZERO studs ever clip through walkways, props, or plots!

  // TixFly Purple & Electric Lime stepped mosaic walkway from Front Gate -> Cross-Aisle -> VIP Plaza!
  // Stops cleanly before seatmap at z = -4.4 so zero tiles clip into the tribune base!
  const walkwayPbr = biomeId === 'indoor' ? 'tile' : 'paver';
  const tileY = 0.42;
  const tileH = 0.08;
  for (let row = 0; row < 16; row++) {
    const tz = 18.8 - row * 1.35;
    const isAccentRow = row % 3 === 0;
    const rowColor =
      biomeId === 'indoor'
        ? isAccentRow
          ? TIX_LEGO.LIME
          : TIX_LEGO.PURPLE
        : isAccentRow
          ? TIX_LEGO.LAVENDER
          : TIX_LEGO.LIGHT_GRAY;

    addLegoBrick(worldGroup, tracker, mats, 0, tileY, tz, 3.2, tileH, 1.18, rowColor, {
      castShadow: false,
      surface: walkwayPbr,
      uvRepeat: [2, 1],
    });
    // Side border trim bricks in TixFly Purple / Lime
    const edgeColor = row % 2 === 0 ? TIX_LEGO.PURPLE : TIX_LEGO.LIME;
    addLegoBrick(worldGroup, tracker, mats, -1.85, tileY, tz, 0.36, tileH + 0.03, 1.18, edgeColor, {
      castShadow: false,
    });
    addLegoBrick(worldGroup, tracker, mats, 1.85, tileY, tz, 0.36, tileH + 0.03, 1.18, edgeColor, {
      castShadow: false,
    });
    studs.add(-1.85, tileY + tileH + 0.03, tz, edgeColor, 0.85);
    studs.add(1.85, tileY + tileH + 0.03, tz, edgeColor, 0.85);
  }

  // Cross-aisle brick stepping road extending cleanly all the way to the West & East Side Gates (z = 3.2)
  for (let col = -15; col <= 15; col++) {
    if (Math.abs(col) <= 1) continue;
    const tx = col * 1.55;
    const stepCol = col % 2 === 0 ? TIX_LEGO.LAVENDER : TIX_LEGO.WHITE;
    addLegoBrick(worldGroup, tracker, mats, tx, tileY, 3.2, 1.36, tileH, 2.15, stepCol, {
      castShadow: false,
      surface: walkwayPbr,
      uvRepeat: [1, 2],
    });
    const trimCol = Math.abs(col) % 2 === 0 ? TIX_LEGO.PURPLE : TIX_LEGO.LIME;
    addLegoBrick(worldGroup, tracker, mats, tx, tileY, 1.94, 1.36, tileH + 0.02, 0.24, trimCol, {
      castShadow: false,
    });
    addLegoBrick(worldGroup, tracker, mats, tx, tileY, 4.46, 1.36, tileH + 0.02, 0.24, trimCol, {
      castShadow: false,
    });
    studs.add(tx, tileY + tileH + 0.02, 1.94, trimCol, 0.8);
    studs.add(tx, tileY + tileH + 0.02, 4.46, trimCol, 0.8);
  }

  // =========================================================================
  // 2. VARIATIVE HERO LEGO EVENT CENTERPIECE (Concert / Sport / Expo / Retreat!)
  // =========================================================================
  const STAGE_Z = -14.8;
  const stageY = groundHeightAt(biomeId, 0, STAGE_Z);
  const builtCenterpiece = buildEventCenterpiece(
    eventType,
    biomeId,
    maxAnisotropy,
    langId,
    tracker,
    mats,
    studs,
    faceTex,
    STAGE_Z,
  );
  builtCenterpiece.group.position.set(0, stageY, STAGE_Z);
  worldGroup.add(builtCenterpiece.group);

  for (const box of builtCenterpiece.obstacleBoxes) {
    obstacles.addBox(box.cx, box.cz, box.w, box.d, box.pad ?? 0.35, 11.2);
  }
  for (const circ of builtCenterpiece.obstacleCircles) {
    obstacles.addCircle(circ.cx, circ.cz, circ.r, 11.2);
  }

  // Twin flanking 3D LED Leaderboard Screens (Left: Top Spender POSFly, Right: Top Gamification Points)
  const leaderboardScreens = buildStageLeaderboardScreens(
    tracker,
    mats,
    STAGE_Z,
    maxAnisotropy,
    (x, z) => groundHeightAt(biomeId, x, z),
  );
  worldGroup.add(leaderboardScreens.group);
  for (const box of leaderboardScreens.obstacleBoxes) {
    obstacles.addBox(box.cx, box.cz, box.w, box.d, box.pad ?? 0.25, 10.6);
  }

  // Night PointLights (smoothly ramped up in Night Mode for rich Istora color wash & warm lamps!)
  const nightPointLights: NightPointLightHandle[] = [];
  builtCenterpiece.nightPointAnchors.forEach((a, idx) => {
    const pt = new THREE.PointLight(a.color, 0, a.distance, 1.75);
    pt.position.set(a.x, stageY + a.y, a.z);
    worldGroup.add(pt);
    nightPointLights.push({
      light: pt,
      maxIntensity: a.intensity,
      baseColor: new THREE.Color(a.color),
      altColor: new THREE.Color(idx % 2 === 0 ? 0x38bdf8 : 0xb6f51b),
      phase: idx * 1.6,
    });
  });

  // Subtle Night Starfield Dome (fades in smoothly when Night Mode is toggled!)
  const starCount = 180;
  const starPos = new Float32Array(starCount * 3);
  for (let s = 0; s < starCount; s++) {
    const theta = rand() * Math.PI * 2;
    const phi = 0.12 + rand() * 0.65;
    const rad = 62 + rand() * 16;
    starPos[s * 3] = Math.cos(theta) * Math.cos(phi) * rad;
    starPos[s * 3 + 1] = 14 + Math.sin(phi) * rad * 0.72;
    starPos[s * 3 + 2] = Math.sin(theta) * Math.cos(phi) * rad;
  }
  const starGeo = tracker.trackGeo(new THREE.BufferGeometry());
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starMat = tracker.trackMat(
    new THREE.PointsMaterial({
      color: 0xe9e6ff,
      size: 0.48,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    }),
  );
  const starField = new THREE.Points(starGeo, starMat);
  worldGroup.add(starField);

  // =========================================================================
  // 3. WATER, BRIDGES & BIOME-SPECIFIC RICH LEGO LANDMARKS
  // =========================================================================
  let waterMesh: THREE.Mesh | null = null;
  let waterBaseY: Float32Array | null = null;
  const wildlife: AnimatedWorldHandles['wildlife'] = [];
  const craneJibs: THREE.Object3D[] = [];

  if (biomeId === 'forest' || biomeId === 'beach' || biomeId === 'mountain') {
    const waterW = biomeId === 'beach' ? 124 : biomeId === 'forest' ? 9.4 : 8.4;
    const waterD = biomeId === 'beach' ? 124 : biomeId === 'forest' ? 8.8 : 7.6;
    const segs = biomeId === 'beach' ? 28 : 10;
    const wGeo = tracker.trackGeo(new THREE.PlaneGeometry(waterW, waterD, segs, segs));
    wGeo.rotateX(-Math.PI / 2);
    const posAttr = wGeo.attributes.position as THREE.BufferAttribute;
    waterBaseY = new Float32Array(posAttr.count);
    for (let i = 0; i < posAttr.count; i++) {
      waterBaseY[i] = posAttr.getY(i);
    }
    const waterMat = mats.plastic(
      biomeId === 'beach' ? TIX_LEGO.WATER_TURQUOISE : TIX_LEGO.WATER_BLUE,
      {
        surface: 'water',
        uvRepeat: biomeId === 'beach' ? [26, 26] : [4, 4],
        roughness: 0.18,
        clearcoat: 0.92,
        transparent: true,
        opacity: 0.9,
      },
    );
    waterMesh = new THREE.Mesh(wGeo, waterMat);
    if (biomeId === 'beach') {
      // Positioned cleanly above horizonPlate (-1.52) with zero overlap against the island plinth!
      waterMesh.position.set(0, -1.44, 16);
      obstacles.addBox(0, 22.8, 60, 9.6, 0.25, 1.2);
    } else if (biomeId === 'forest') {
      // Recessed warm earthy stone stream bed (top 0.46) well below animated water waves (y = 0.54) -> zero Z-fighting!
      addLegoBrick(worldGroup, tracker, mats, 19.4, 0.425, 16.0, 9.8, 0.035, 9.2, TIX_LEGO.TERRACOTTA_DARK, {
        castShadow: false,
      });
      // Non-overlapping 4-sided stone embankment curbs framing the pool
      addLegoBrick(worldGroup, tracker, mats, 19.4, 0.425, 11.2, 10.2, 0.16, 0.4, TIX_LEGO.BARK_RICH, { castShadow: false });
      addLegoBrick(worldGroup, tracker, mats, 19.4, 0.425, 20.8, 10.2, 0.16, 0.4, TIX_LEGO.BARK_RICH, { castShadow: false });
      addLegoBrick(worldGroup, tracker, mats, 14.5, 0.425, 16.0, 0.4, 0.16, 9.16, TIX_LEGO.WOOD_WARM, { castShadow: false });
      addLegoBrick(worldGroup, tracker, mats, 24.3, 0.425, 16.0, 0.4, 0.16, 9.16, TIX_LEGO.WOOD_WARM, { castShadow: false });
      waterMesh.position.set(19.4, 0.545, 16.0);
      obstacles.addBox(19.4, 16.0, 10.2, 9.6, 0.25, 1.2);
    } else {
      addLegoBrick(worldGroup, tracker, mats, -20.5, 0.425, 16.6, 8.8, 0.035, 8.0, TIX_LEGO.TERRACOTTA_DARK, {
        castShadow: false,
      });
      addLegoBrick(worldGroup, tracker, mats, -20.5, 0.425, 12.4, 9.2, 0.16, 0.4, TIX_LEGO.BARK_RICH, { castShadow: false });
      addLegoBrick(worldGroup, tracker, mats, -20.5, 0.425, 20.8, 9.2, 0.16, 0.4, TIX_LEGO.BARK_RICH, { castShadow: false });
      addLegoBrick(worldGroup, tracker, mats, -24.9, 0.425, 16.6, 0.4, 0.16, 7.96, TIX_LEGO.WOOD_WARM, { castShadow: false });
      addLegoBrick(worldGroup, tracker, mats, -16.1, 0.425, 16.6, 0.4, 0.16, 7.96, TIX_LEGO.WOOD_WARM, { castShadow: false });
      waterMesh.position.set(-20.5, 0.545, 16.6);
      obstacles.addBox(-20.5, 16.6, 9.2, 8.4, 0.25, 1.2);
    }
    waterMesh.receiveShadow = false;
    worldGroup.add(waterMesh);
  }

  // ---- BIOME 1: PINE FOREST & GLAMPING ----
  if (biomeId === 'forest') {
    // Stepped Perimeter Hill Terraces seated cleanly OUTSIDE the island cliffs (zero rim clipping!)
    const hillCoords: Array<[number, number, number, number, number]> = [
      [-32.4, -11.5, 6.8, 3.6, 12.5],
      [-32.4, 13.0, 6.4, 3.1, 10.5],
      [32.4, -11.5, 6.8, 3.7, 12.5],
      [32.4, 13.0, 6.4, 3.0, 10.5],
      [-14, -29.2, 16.2, 3.8, 6.4],
      [14, -29.2, 16.2, 4.1, 6.4],
    ];
    for (const [hx, hz, hw, hh, hd] of hillCoords) {
      addLegoBrick(worldGroup, tracker, mats, hx, -1.58, hz, hw, hh, hd, TIX_LEGO.WOOD_WARM, { surface: 'rock' });
      addLegoBrick(worldGroup, tracker, mats, hx, -1.58 + hh, hz, hw + 0.3, 0.38, hd + 0.3, TIX_LEGO.GRASS_BRIGHT, {
        surface: 'grass',
      });
      obstacles.addBox(hx, hz, hw + 0.4, hd + 0.4, 0.25, 4.6);
    }

    // Iconic Stepped Wooden Bridge over the forest stream (cleanly clears water & bank!)
    const bridge = new THREE.Group();
    const bridgeSteps = 7;
    for (let s = 0; s < bridgeSteps; s++) {
      const bz = -2.1 + s * 0.7;
      const archY = Math.sin((s / (bridgeSteps - 1)) * Math.PI) * 0.45;
      addLegoBrick(bridge, tracker, mats, 0, archY, bz, 2.5, 0.22, 0.64, TIX_LEGO.WOOD_LIGHT);
    }
    [-1.15, 1.15].forEach((rx) => {
      addLegoBrick(bridge, tracker, mats, rx, 0, -1.9, 0.24, 0.95, 0.24, TIX_LEGO.WOOD_WARM);
      addLegoBrick(bridge, tracker, mats, rx, 0, 1.9, 0.24, 0.95, 0.24, TIX_LEGO.WOOD_WARM);
      addLegoBrick(bridge, tracker, mats, rx, 0.95, 0, 0.18, 0.16, 4.1, TIX_LEGO.WOOD_WARM);
    });
    const explorer = buildLegoMinifig(
      tracker,
      mats,
      faceTex,
      TIX_LEGO.FLAME_ORANGE,
      TIX_LEGO.DARK_GRAY,
      'hair',
      TIX_LEGO.OBSIDIAN,
      true,
    );
    explorer.group.position.set(0.15, 0.68, 0.15);
    explorer.group.rotation.y = -0.6;
    bridge.add(explorer.group);
    bridge.position.set(17.2, 0.56, 15.2);
    bridge.rotation.y = -0.55;
    worldGroup.add(bridge);
    obstacles.addCircle(17.2, 15.2, 2.55, 2.5);

    // 4 TixFly Purple/Lime LEGO Glamping Tents nestled in the outer pines (strictly clear of West/East gates!)
    const tentSpots: Array<[number, number, number, number]> = [
      [-21.2, -13.0, 0.65, TIX_LEGO.PURPLE],
      [21.2, -13.0, -0.65, TIX_LEGO.INDIGO],
      [-21.4, 11.4, 1.15, TIX_LEGO.PURPLE],
      [21.6, -5.8, -1.25, TIX_LEGO.INDIGO],
    ];
    for (const [tx, tz, rot, col] of tentSpots) {
      const tent = buildLegoGlampingTent(tracker, mats, col, TIX_LEGO.LIME);
      tent.position.set(tx, groundHeightAt(biomeId, tx, tz), tz);
      tent.rotation.y = rot;
      worldGroup.add(tent);
      obstacles.addCircle(tx, tz, 2.4, 4.6);
    }

    // Cozy LEGO Campfire Ring + Log Benches on far west glamping lawn
    const camp = new THREE.Group();
    for (let r = 0; r < 6; r++) {
      const ang = (r / 6) * Math.PI * 2;
      addLegoBrick(camp, tracker, mats, Math.cos(ang) * 0.72, 0, Math.sin(ang) * 0.72, 0.42, 0.3, 0.42, TIX_LEGO.ROCK_GRAY);
    }
    addLegoBrick(camp, tracker, mats, 0, 0.1, 0, 0.52, 0.68, 0.52, TIX_LEGO.FLAME_ORANGE, {
      emissive: TIX_LEGO.FLAME_ORANGE,
      emissiveIntensity: 0.65,
    });
    addLegoBrick(camp, tracker, mats, 0, 0.78, 0, 0.32, 0.42, 0.32, TIX_LEGO.SUN_GOLD, {
      emissive: TIX_LEGO.SUN_GOLD,
      emissiveIntensity: 0.7,
    });
    addLegoBrick(camp, tracker, mats, -1.65, 0, 0, 0.48, 0.42, 1.8, TIX_LEGO.WOOD_WARM);
    addLegoBrick(camp, tracker, mats, 1.65, 0, 0, 0.48, 0.42, 1.8, TIX_LEGO.WOOD_WARM);
    camp.position.set(-21.8, 0.42, -5.8);
    worldGroup.add(camp);
    obstacles.addBox(-21.8, -5.8, 4.3, 2.6, 0.3, 2.4);

    // TixFly Festival Van parked by entry woods
    const van = buildLegoFoodTruck(tracker, mats, TIX_LEGO.PURPLE);
    van.position.set(-20.4, 0.42, 16.5);
    van.rotation.y = 0.55;
    worldGroup.add(van);
    obstacles.addCircle(-20.4, 16.5, 2.85, 4.2);
  }

  // ---- BIOME 2: MOUNTAIN RIDGE & TRAIL ----
  if (biomeId === 'mountain') {
    // Glowing Golden LEGO Sun Disc in the alpine sky
    const sunDisc = new THREE.Mesh(
      tracker.trackGeo(new THREE.CylinderGeometry(3.1, 3.1, 0.6, 16)),
      mats.plastic(TIX_LEGO.SUN_GOLD, {
        emissive: TIX_LEGO.SUN_GOLD,
        emissiveIntensity: 0.85,
        roughness: 0.18,
      }),
    );
    sunDisc.rotation.x = Math.PI / 2;
    sunDisc.position.set(18, 19.5, -34);
    worldGroup.add(sunDisc);

    // Stepped Earthy-Brown Voxel Mountain Peaks strictly clear of the island cliff perimeter!
    const peakData: Array<[number, number, number, number]> = [
      [-24.8, -30.0, 6, 2.0],
      [-8.8, -31.0, 8, 2.2],
      [8.6, -30.0, 7, 2.1],
      [25.2, -29.0, 6, 1.9],
      [-33.6, -9.8, 5, 1.8],
      [33.6, -8.2, 5, 1.8],
    ];
    const mountainBrownStrata = [
      TIX_LEGO.BARK_RICH,
      TIX_LEGO.TERRACOTTA_DARK,
      TIX_LEGO.WOOD_WARM,
      TIX_LEGO.TERRACOTTA,
      TIX_LEGO.WOOD_LIGHT,
      TIX_LEGO.SAND_TAN,
    ];
    for (const [px, pz, layers, baseScale] of peakData) {
      const mtn = new THREE.Group();
      // Solid earthy base anchored cleanly into the ocean floor (-1.58 .. 0.0)
      const baseW = 5.8 * baseScale;
      const baseD = 5.2 * baseScale;
      addLegoBrick(mtn, tracker, mats, 0, -1.58, 0, baseW, 1.58, baseD, TIX_LEGO.BARK_RICH, {
        surface: 'rock',
      });
      for (let l = 0; l < layers; l++) {
        const shrink = 1 - (l + 0.35) / (layers + 0.6);
        const w = 5.6 * baseScale * shrink;
        const d = 5.0 * baseScale * shrink;
        const strataIdx = Math.min(
          mountainBrownStrata.length - 1,
          Math.floor((l / Math.max(1, layers - 1)) * (mountainBrownStrata.length - 1)),
        );
        const col = l === layers - 1 ? TIX_LEGO.SAND_TAN : mountainBrownStrata[strataIdx];
        addLegoBrick(mtn, tracker, mats, 0, l * 1.45, 0, w, 1.45, d, col, { surface: 'rock' });
      }
      mtn.position.set(px, 0, pz);
      worldGroup.add(mtn);
      obstacles.addBox(px, pz, 5.4 * baseScale, 4.8 * baseScale, 0.35, layers * 1.45 + 0.6, -2);
    }

    // Iconic Alpine Basecamp Lodge
    const lodge = new THREE.Group();
    addLegoBrick(lodge, tracker, mats, 0, 0, 0, 5.2, 0.32, 4.2, TIX_LEGO.DARK_GRAY);
    addLegoBrick(lodge, tracker, mats, 0, 0.32, 0, 4.6, 0.65, 3.6, TIX_LEGO.WOOD_WARM);
    addLegoBrick(lodge, tracker, mats, 0, 0.97, 0, 4.6, 0.72, 3.6, TIX_LEGO.WHITE);
    addLegoBrick(lodge, tracker, mats, 0, 1.69, 0, 4.6, 0.55, 3.6, TIX_LEGO.PURPLE);
    addLegoBrick(lodge, tracker, mats, 0, 0.32, 1.88, 1.05, 1.45, 0.12, TIX_LEGO.LIME);
    [-1.4, 1.4].forEach((wx) => {
      addLegoBrick(lodge, tracker, mats, wx, 0.98, 1.88, 0.92, 0.85, 0.12, TIX_LEGO.SUN_GOLD, {
        emissive: TIX_LEGO.SUN_GOLD,
        emissiveIntensity: 0.6,
      });
    });
    for (let r = 0; r < 5; r++) {
      addLegoBrick(
        lodge,
        tracker,
        mats,
        0,
        2.24 + r * 0.42,
        0,
        5.1 - r * 0.85,
        0.42,
        4.1 - r * 0.15,
        r % 2 === 0 ? TIX_LEGO.PURPLE : TIX_LEGO.DEEP,
      );
    }
    addLegoBrick(lodge, tracker, mats, 1.4, 3.4, -0.7, 0.72, 1.45, 0.72, TIX_LEGO.WHITE);
    lodge.position.set(21.2, 0.42, -12.6);
    lodge.rotation.y = -0.6;
    worldGroup.add(lodge);
    obstacles.addCircle(21.2, -12.6, 3.6, 5.8);

    // TixFly Trail-Run Start/Finish Brick Gantry on north-west ridge
    const gantry = new THREE.Group();
    addLegoBrick(gantry, tracker, mats, -2.6, 0, 0, 0.55, 3.4, 0.55, TIX_LEGO.PURPLE);
    addLegoBrick(gantry, tracker, mats, 2.6, 0, 0, 0.55, 3.4, 0.55, TIX_LEGO.PURPLE);
    addLegoBrick(gantry, tracker, mats, 0, 3.4, 0, 6.2, 0.72, 0.65, TIX_LEGO.DEEP);
    addLegoBrick(gantry, tracker, mats, 0, 3.64, 0.39, 5.4, 0.25, 0.1, TIX_LEGO.LIME, {
      emissive: TIX_LEGO.LIME,
      emissiveIntensity: 0.5,
    });
    gantry.position.set(-21.0, 0.42, -12.5);
    gantry.rotation.y = 0.55;
    worldGroup.add(gantry);
    obstacles.addCircle(-21.0, -12.5, 2.9, 5.0);

    // Wooden Stream Bridge front-left cleanly above water & stream bank
    const bridge = new THREE.Group();
    for (let s = 0; s < 6; s++) {
      const bz = -1.75 + s * 0.7;
      const archY = Math.sin((s / 5) * Math.PI) * 0.38;
      addLegoBrick(bridge, tracker, mats, 0, archY, bz, 2.4, 0.22, 0.64, TIX_LEGO.WOOD_LIGHT);
    }
    bridge.position.set(-19.6, 0.56, 16.2);
    bridge.rotation.y = 0.48;
    worldGroup.add(bridge);
    obstacles.addCircle(-19.6, 16.2, 2.4, 2.4);
  }

  // ---- BIOME 3: TROPICAL SUNSET BEACH ----
  if (biomeId === 'beach') {
    // Wooden Boardwalk Pier extending cleanly into the turquoise sea (pilings reach seabed!)
    const pier = new THREE.Group();
    for (let p = 0; p < 7; p++) {
      addLegoBrick(pier, tracker, mats, 0, 0.42, p * 1.15, 3.4, 0.22, 0.98, TIX_LEGO.WOOD_LIGHT);
      if (p % 2 === 0) {
        addLegoBrick(pier, tracker, mats, -1.5, -1.65, p * 1.15, 0.34, 2.07, 0.34, TIX_LEGO.WOOD_WARM);
        addLegoBrick(pier, tracker, mats, 1.5, -1.65, p * 1.15, 0.34, 2.07, 0.34, TIX_LEGO.WOOD_WARM);
      }
    }
    const pierLamp = buildLegoLampPost(tracker, mats, 2.6);
    pierLamp.position.set(1.35, 0.64, 6.8);
    pier.add(pierLamp);
    pier.position.set(13.8, 0, 21.8);
    worldGroup.add(pier);

    // TixFly Purple & Electric Lime Striped Beach Cabanas + Sun Loungers
    const cabanaSpots: Array<[number, number, number]> = [
      [-21.5, -12.5, 0.55],
      [21.5, -12.0, -0.55],
      [-21.8, 11.2, 0.85],
    ];
    for (const [cx, cz, rot] of cabanaSpots) {
      const cab = new THREE.Group();
      addLegoBrick(cab, tracker, mats, 0, 0, 0, 3.4, 0.22, 2.8, TIX_LEGO.WOOD_LIGHT);
      [-1.4, 1.4].forEach((px) => {
        [-1.1, 1.1].forEach((pz) => {
          addLegoBrick(cab, tracker, mats, px, 0.22, pz, 0.22, 2.2, 0.22, TIX_LEGO.WHITE);
        });
      });
      for (let st = 0; st < 5; st++) {
        addLegoBrick(
          cab,
          tracker,
          mats,
          -1.4 + st * 0.7,
          2.42,
          0,
          0.7,
          0.24,
          3.1,
          st % 2 === 0 ? TIX_LEGO.PURPLE : TIX_LEGO.LIME,
        );
      }
      addLegoBrick(cab, tracker, mats, -0.65, 0.22, 0, 0.95, 0.34, 1.9, TIX_LEGO.WHITE);
      addLegoBrick(cab, tracker, mats, 0.65, 0.22, 0, 0.95, 0.34, 1.9, TIX_LEGO.LAVENDER);
      cab.position.set(cx, 0.42, cz);
      cab.rotation.y = rot;
      worldGroup.add(cab);
      obstacles.addCircle(cx, cz, 2.55, 4.0);
    }

    // Beach Umbrellas (strictly clear of all 15 plots, twin side gates & the 6 F&B tenants!)
    const umbSpots: Array<[number, number, number]> = [
      [-14.2, 17.6, TIX_LEGO.PURPLE],
      [14.8, 15.2, TIX_LEGO.LIME],
      [21.2, 11.8, TIX_LEGO.PURPLE],
      [-20.4, 15.6, TIX_LEGO.LIME],
    ];
    for (const [ux, uz, col] of umbSpots) {
      if (isNearPlot(ux, uz, 0.9)) continue;
      const umb = new THREE.Group();
      const pole = new THREE.Mesh(
        tracker.trackGeo(new THREE.CylinderGeometry(0.06, 0.06, 2.2, 8)),
        mats.plastic(TIX_LEGO.WHITE),
      );
      pole.position.y = 1.1;
      umb.add(pole);
      addLegoBrick(umb, tracker, mats, 0, 2.1, 0, 2.1, 0.26, 2.1, col);
      addLegoBrick(umb, tracker, mats, 0, 2.36, 0, 1.15, 0.2, 1.15, TIX_LEGO.WHITE);
      addLegoBrick(umb, tracker, mats, 0.45, 0, 0.2, 0.85, 0.14, 1.65, TIX_LEGO.LAVENDER);
      umb.position.set(ux, 0.42, uz);
      worldGroup.add(umb);
      obstacles.addCircle(ux, uz, 1.55, 3.4);
    }

    // Standing Surfboard Rack (Purple, Lime & Cyan)
    const surfColors = [TIX_LEGO.PURPLE, TIX_LEGO.LIME, TIX_LEGO.SKY_CYAN];
    surfColors.forEach((sc, idx) => {
      addLegoBrick(worldGroup, tracker, mats, -21.4 + idx * 0.65, 0.42, -5.8, 0.42, 2.15, 0.14, sc, {
        rotY: 0.3,
      });
    });
    obstacles.addBox(-20.75, -5.8, 2.6, 1.2, 0.28, 3.2);

    // TixFly LEGO Catamaran Sailboat offshore!
    const boat = new THREE.Group();
    addLegoBrick(boat, tracker, mats, -0.75, 0, 0, 0.55, 0.45, 3.4, TIX_LEGO.WHITE);
    addLegoBrick(boat, tracker, mats, 0.75, 0, 0, 0.55, 0.45, 3.4, TIX_LEGO.WHITE);
    addLegoBrick(boat, tracker, mats, 0, 0.45, 0, 2.15, 0.2, 2.4, TIX_LEGO.PURPLE);
    addLegoBrick(boat, tracker, mats, 0, 0.65, 0, 0.16, 3.4, 0.16, TIX_LEGO.WHITE);
    addLegoBrick(boat, tracker, mats, 0, 1.25, 0.55, 0.12, 2.5, 1.55, TIX_LEGO.LIME);
    addLegoBrick(boat, tracker, mats, 0, 3.85, -0.35, 0.1, 0.42, 0.8, TIX_LEGO.PURPLE);
    boat.position.set(-14.5, -1.44, 27.5);
    boat.rotation.y = 0.62;
    worldGroup.add(boat);
    obstacles.addCircle(-14.5, 27.5, 2.4, 4.6, -2);
    wildlife.push({ group: boat, phase: 0.4 });
  }

  // ---- BIOME 4: CITY PARK & OPEN STADIUM ----
  if (biomeId === 'stadium') {
    // Full 3-Tier TixFly LEGO Stadium Bleachers framing the outer perimeter (open at West/East gates!)
    const standAngles = [-2.55, -2.15, -1.75, -1.35, -0.95, -0.55, 0.42, 2.72];
    standAngles.forEach((ang, idx) => {
      const r = 28.5;
      const sx = Math.cos(ang) * r;
      const sz = Math.sin(ang) * r;
      const stand = new THREE.Group();
      // Solid masonry pier grounding overhanging upper bleacher tiers down to horizon plinth (zero floating!)
      addLegoBrick(stand, tracker, mats, 0, -1.97, -1.15, 6.4, 1.97, 3.65, TIX_LEGO.TERRACOTTA_DARK, {
        castShadow: false,
        surface: 'rock',
      });
      for (let tier = 0; tier < 3; tier++) {
        const tierCol = tier === 0 ? TIX_LEGO.WHITE : tier === 1 ? TIX_LEGO.PURPLE : TIX_LEGO.DEEP;
        addLegoBrick(stand, tracker, mats, 0, tier * 0.9, -tier * 1.15, 6.4, 0.9, 1.35, tierCol);
        for (let seat = -2; seat <= 2; seat++) {
          addLegoBrick(
            stand,
            tracker,
            mats,
            seat * 1.15,
            tier * 0.9 + 0.9,
            -tier * 1.15,
            0.82,
            0.35,
            0.62,
            (seat + tier) % 2 === 0 ? TIX_LEGO.LIME : TIX_LEGO.PURPLE_BRIGHT,
          );
        }
      }
      stand.position.set(sx, 0.42, sz);
      stand.lookAt(0, 0.42, 0);
      worldGroup.add(stand);
      obstacles.addCircle(sx, sz, 3.6, 4.8);

      // Towering Stadium Floodlight Trusses
      if (idx % 2 === 0) {
        const mast = new THREE.Group();
        addLegoBrick(mast, tracker, mats, 0, 0, 0, 0.9, 0.9, 0.9, TIX_LEGO.DEEP);
        addLegoBrick(mast, tracker, mats, 0, 0.9, 0, 0.44, 9.6, 0.44, TIX_LEGO.LIGHT_GRAY);
        addLegoBrick(mast, tracker, mats, 0, 10.5, 0.2, 2.7, 1.2, 0.58, TIX_LEGO.OBSIDIAN);
        addLegoBrick(mast, tracker, mats, 0, 10.65, 0.52, 2.3, 0.86, 0.14, TIX_LEGO.LIME, {
          emissive: TIX_LEGO.LIME,
          emissiveIntensity: 0.8,
        });
        mast.position.set(sx * 1.24, 0.42, sz * 1.24);
        mast.lookAt(0, 3, 0);
        worldGroup.add(mast);
        obstacles.addCircle(sx * 1.24, sz * 1.24, 1.6, 13.0);
      }
    });

    // Iconic TixFly LEGO Tower Crane on far SE corner (cleanly seated inside baseplate, clear of bleachers)
    const { group: craneGroup, jibGroup } = buildLegoTowerCrane(tracker, mats);
    craneGroup.position.set(22.0, 0.42, 16.8);
    craneGroup.rotation.y = -2.35;
    worldGroup.add(craneGroup);
    craneJibs.push(jibGroup);

    // Colorful Modular LEGO City Buildings on outer skyline (clear of West & East gate avenues)
    const buildings: Array<[number, number, number, number, number]> = [
      [-28.8, 12.8, 4.6, 7.6, 4.0],
      [-29.5, -5.5, 4.2, 6.0, 3.8],
      [29.2, -4.8, 4.4, 6.8, 3.8],
    ];
    for (const [bx, bz, bw, bh, bd] of buildings) {
      const bldg = new THREE.Group();
      const floors = Math.round(bh / 1.4);
      for (let f = 0; f < floors; f++) {
        const col = f % 3 === 0 ? TIX_LEGO.PURPLE : f % 3 === 1 ? TIX_LEGO.WHITE : TIX_LEGO.LAVENDER;
        addLegoBrick(bldg, tracker, mats, 0, f * 1.4, 0, bw, 1.4, bd, col);
        [-1.0, 1.0].forEach((wx) => {
          addLegoBrick(bldg, tracker, mats, wx, f * 1.4 + 0.35, bd / 2 + 0.04, 0.85, 0.72, 0.08, TIX_LEGO.SKY_CYAN, {
            transparent: true,
            opacity: 0.78,
          });
        });
      }
      addLegoBrick(bldg, tracker, mats, 0, floors * 1.4, 0, bw + 0.2, 0.35, bd + 0.2, TIX_LEGO.LIME);
      bldg.position.set(bx, 0.42, bz);
      bldg.lookAt(0, 0.42, 0);
      worldGroup.add(bldg);
      obstacles.addCircle(bx, bz, Math.max(bw, bd) * 0.65, bh + 1.8);
    }

    // 2 TixFly LEGO Festival Food Trucks parked cleanly in outer corners (clear of West & East side gates!)
    const truck1 = buildLegoFoodTruck(tracker, mats, TIX_LEGO.PURPLE);
    truck1.position.set(-21.2, 0.42, 14.5);
    truck1.rotation.y = 0.65;
    const truck2 = buildLegoFoodTruck(tracker, mats, TIX_LEGO.DEEP);
    truck2.position.set(21.2, 0.42, -11.8);
    truck2.rotation.y = -2.35;
    worldGroup.add(truck1, truck2);
    obstacles.addCircle(-21.2, 14.5, 2.85, 5.2);
    obstacles.addCircle(21.2, -11.8, 2.85, 5.2);
    obstacles.addCircle(22.0, 16.8, 4.2, 14.8);
  }

  // ---- BIOME 5: CONVENTION & EXPO HALL (ICE BSD — open-top unobstructed view) ----
  if (biomeId === 'indoor') {
    // Rear Curtain Wall Window Panels (low-profile architectural backdrop, zero ceiling pillars/trusses)
    addLegoBrick(worldGroup, tracker, mats, 0, 0.42, -21.2, 50.8, 1.4, 0.6, TIX_LEGO.DEEP);
    addLegoBrick(worldGroup, tracker, mats, 0, 1.82, -21.2, 50.8, 8.6, 0.25, TIX_LEGO.LAVENDER, {
      transparent: true,
      opacity: 0.36,
    });
    obstacles.addBox(0, -21.2, 51.0, 1.2, 0.25, 11.2);

    // 6 Pre-Populated Bustling LEGO Sponsor Exhibition Booths along far Left & Right Wings (clear of z = 3.2 side gates!)
    const sponsorBoothSpecs: Array<[number, number, number, number, number]> = [
      [-22.6, -12.6, Math.PI / 2, TIX_LEGO.PURPLE, TIX_LEGO.LIME],
      [-22.6, -5.8, Math.PI / 2, TIX_LEGO.INDIGO, TIX_LEGO.SKY_CYAN],
      [-22.6, 12.8, Math.PI / 2, TIX_LEGO.PURPLE, TIX_LEGO.MAGENTA_POP],
      [22.6, -12.6, -Math.PI / 2, TIX_LEGO.DEEP, TIX_LEGO.LIME],
      [22.6, -5.8, -Math.PI / 2, TIX_LEGO.PURPLE, TIX_LEGO.SUN_GOLD],
      [22.6, 12.8, -Math.PI / 2, TIX_LEGO.INDIGO, TIX_LEGO.LIME],
    ];
    for (const [bx, bz, rot, pCol, aCol] of sponsorBoothSpecs) {
      const booth = buildLegoSponsorBooth(tracker, mats, pCol, aCol);
      const staff = buildLegoMinifig(
        tracker,
        mats,
        faceTex,
        pCol,
        TIX_LEGO.OBSIDIAN,
        'hair',
        TIX_LEGO.OBSIDIAN,
      );
      staff.group.position.set(0.2, 0.14, -0.2);
      booth.add(staff.group);
      booth.position.set(bx, 0.42, bz);
      booth.rotation.y = rot;
      worldGroup.add(booth);
      obstacles.addBox(bx, bz, 3.2, 4.1, 0.3, 4.8);
    }

    // 2 Mid-Floor LEGO Networking Lounges (strictly clear of all 15 plots, walkways & F&B courts!)
    [
      [-6.8, 6.4],
      [6.8, 6.4],
    ].forEach(([lx, lz]) => {
      const lounge = new THREE.Group();
      addLegoBrick(lounge, tracker, mats, 0, 0, 0, 3.0, 0.08, 2.4, TIX_LEGO.LAVENDER, {
        castShadow: false,
      });
      addLegoBrick(lounge, tracker, mats, -0.95, 0.08, 0, 0.64, 0.45, 1.7, TIX_LEGO.PURPLE);
      addLegoBrick(lounge, tracker, mats, -1.2, 0.53, 0, 0.2, 0.45, 1.7, TIX_LEGO.DEEP);
      addLegoBrick(lounge, tracker, mats, 0.95, 0.08, 0, 0.64, 0.45, 1.7, TIX_LEGO.PURPLE);
      addLegoBrick(lounge, tracker, mats, 1.2, 0.53, 0, 0.2, 0.45, 1.7, TIX_LEGO.DEEP);
      addLegoBrick(lounge, tracker, mats, 0, 0.08, 0, 0.78, 0.36, 1.15, TIX_LEGO.WHITE);
      addLegoBrick(lounge, tracker, mats, 0, 0.44, 0.12, 0.2, 0.2, 0.2, TIX_LEGO.LIME);
      lounge.position.set(lx, 0.42, lz);
      worldGroup.add(lounge);
      obstacles.addBox(lx, lz, 3.2, 2.6, 0.25, 2.2);
    });

    // Potted LEGO Planter Trees framing the Convention Hall
    [
      [-19.5, 17.8],
      [19.5, 17.8],
      [-11.8, -17.5],
      [11.8, -17.5],
      [-4.6, -8.6],
      [4.6, -8.6],
      [-19.5, -17.5],
      [19.5, -17.5],
    ].forEach(([px, pz]) => {
      addLegoBrick(worldGroup, tracker, mats, px, 0.42, pz, 1.25, 0.65, 1.25, TIX_LEGO.WHITE);
      addLegoBrick(worldGroup, tracker, mats, px, 1.07, pz, 1.35, 0.14, 1.35, TIX_LEGO.PURPLE);
      const tree = buildLegoOakTree(tracker, mats, TIX_LEGO.GRASS_BRIGHT, TIX_LEGO.LIME_MID, 0.62);
      tree.position.set(px, 1.15, pz);
      worldGroup.add(tree);
      obstacles.addBox(px, pz, 1.55, 1.55, 0.25, 6.0);
    });
  }

  // =========================================================================
  // 3B. 6 NEAT PURPLE POP-UP F&B TENANT BOOTHS (3 WEST + 3 EAST) IN EVERY VENUE
  // =========================================================================
  const fnbHitTargets = addSixPurpleFnbTenants(
    worldGroup,
    tracker,
    mats,
    obstacles,
    faceTex,
    maxAnisotropy,
    0.42,
  );

  // =========================================================================
  // 3C. LUSH 360° VENUE SURROUNDINGS (NATURE TREES/PLANTS OR URBAN SKYLINE!)
  // =========================================================================
  populateVenueSurroundings(worldGroup, biomeId, tracker, mats, rand, obstacles);

  // =========================================================================
  // 4. DENSE LEGO TREES, FLOWERS, ROCKS, FENCES & LAMP POSTS (ZERO CLIPPING!)
  // =========================================================================
  const jumpProps: Array<{ x: number; z: number; r: number }> = [];

  if (biomeId !== 'indoor') {
    // Glowing TixFly Street Lamps lining the expanded festival plaza
    const lampSpots: Array<[number, number]> = [
      [-3.5, 12.2],
      [3.5, 12.2],
      [-4.4, 0.6],
      [4.4, 0.6],
      [-11.5, -1.8],
      [11.5, -1.8],
    ];
    for (let li = 0; li < lampSpots.length; li++) {
      const [lx, lz] = lampSpots[li];
      if (isNearPlot(lx, lz, 0.9) || obstacles.isBlocked(lx, lz, 1.1)) continue;
      const lamp = buildLegoLampPost(tracker, mats, 3.1);
      const gy = groundHeightAt(biomeId, lx, lz);
      lamp.position.set(lx, gy, lz);
      worldGroup.add(lamp);
      obstacles.addCircle(lx, lz, 0.72, 4.5);
      if (li === 0 || li === 3) {
        const lPt = new THREE.PointLight(0xffcf77, 0, 16, 1.8);
        lPt.position.set(lx, gy + 3.6, lz);
        worldGroup.add(lPt);
        nightPointLights.push({
          light: lPt,
          maxIntensity: 10,
          baseColor: new THREE.Color(0xffcf77),
          phase: li * 1.1,
        });
      }
    }

    // Perimeter LEGO Trees (Strict zero-overlap against EVERY obstacle, tent, F&B court, and plot!)
    const treeCount = biomeId === 'forest' ? 74 : biomeId === 'mountain' ? 62 : biomeId === 'beach' ? 42 : 42;
    const placedTrees: Array<[number, number]> = [];
    let tries = 0;
    while (placedTrees.length < treeCount && tries < 900) {
      tries++;
      const ang = rand() * Math.PI * 2;
      const dist = 18.4 + rand() * 11.4;
      const tx = Math.cos(ang) * dist;
      const tz = Math.sin(ang) * dist;

      // Clear center stage, front gate entrance, handover booth frontage, West/East side gate approaches, water, plots & ALL registered props!
      if (tz > 14.5 && Math.abs(tx) < 7.5) continue;
      if (tx > 4.5 && tx < 14.5 && tz > 12.0 && tz < 25.0) continue;
      if (Math.abs(tz - 3.2) < 4.4 && Math.abs(tx) > 14.8 && Math.abs(tx) < 28.0) continue;
      if (Math.abs(tx) < 9.5 && tz < -9.5 && tz > -20.5) continue;
      if (isNearPlot(tx, tz, 1.65)) continue;
      if (obstacles.isBlocked(tx, tz, 1.95)) continue;
      if (biomeId === 'forest' && tx > 13.6 && tz > 10.8) continue;
      if (biomeId === 'mountain' && tx < -15.6 && tz > 11.8) continue;
      if (biomeId === 'beach' && (tz > 17.5 || tx < -23.5)) continue;
      if (biomeId === 'stadium' && dist > 25.2) continue;
      if (placedTrees.some(([px, pz]) => Math.hypot(px - tx, pz - tz) < 2.45)) continue;

      placedTrees.push([tx, tz]);
      const gy = groundHeightAt(biomeId, tx, tz);
      const sc = 0.78 + rand() * 0.44;

      if (biomeId === 'beach') {
        const palm = buildLegoPalmTree(tracker, mats, sc, 0.14 + rand() * 0.08);
        palm.position.set(tx, gy, tz);
        palm.rotation.y = rand() * Math.PI * 2;
        worldGroup.add(palm);
      } else if (biomeId === 'stadium') {
        addLegoBrick(worldGroup, tracker, mats, tx, gy, tz, 1.35, 0.45, 1.35, TIX_LEGO.WHITE);
        const oak = buildLegoOakTree(tracker, mats, TIX_LEGO.GRASS_BRIGHT, TIX_LEGO.LIME_MID, sc * 0.85);
        oak.position.set(tx, gy + 0.42, tz);
        worldGroup.add(oak);
      } else {
        const isPine = biomeId === 'mountain' ? rand() > 0.2 : rand() > 0.42;
        if (isPine) {
          const pCols = [TIX_LEGO.PINE_DEEP, TIX_LEGO.PINE_TEAL, TIX_LEGO.GRASS_DARK];
          const pine = buildLegoPineTree(tracker, mats, pCols[placedTrees.length % pCols.length], sc);
          pine.position.set(tx, gy, tz);
          worldGroup.add(pine);
        } else {
          const oak = buildLegoOakTree(tracker, mats, TIX_LEGO.GRASS_BRIGHT, TIX_LEGO.GRASS_FRESH, sc);
          oak.position.set(tx, gy, tz);
          oak.rotation.y = rand() * Math.PI * 2;
          worldGroup.add(oak);
        }
      }
      obstacles.addCircle(tx, tz, 1.3 * sc, 10.8);
    }

    // Subtle Scattered LEGO Wildflower Bushes & Shrubs (spaced neatly, strictly clear of walkways/obstacles!)
    const flowerColors = [TIX_LEGO.LIME, TIX_LEGO.PURPLE_BRIGHT, TIX_LEGO.SUN_GOLD, TIX_LEGO.CORAL_RED, TIX_LEGO.WHITE];
    const bushCount = 26;
    const bushGeo = tracker.trackGeo(new THREE.BoxGeometry(0.58, 0.38, 0.58));
    const flowerGeo = tracker.trackGeo(new THREE.BoxGeometry(0.24, 0.18, 0.24));
    const bushMat = mats.plastic(TIX_LEGO.GRASS_BRIGHT);
    const flowerMat = mats.plastic(0xffffff);
    const bushInst = new THREE.InstancedMesh(bushGeo, bushMat, bushCount);
    const flowerInst = new THREE.InstancedMesh(flowerGeo, flowerMat, bushCount);
    const dummy = new THREE.Object3D();
    const fCol = new THREE.Color();
    const placedBushes: Array<[number, number]> = [];

    let placedFlowers = 0;
    for (let i = 0; i < 650 && placedFlowers < bushCount; i++) {
      const fx = (rand() - 0.5) * 46;
      const fz = (rand() - 0.5) * 38;
      if (Math.abs(fx) < 3.1 && fz > -3.2 && fz < 19.6) continue;
      if (Math.abs(fz - 3.2) < 2.35 && Math.abs(fx) < 24.8) continue;
      if (Math.abs(fx) < 8.6 && fz < -9.2 && fz > -19.8) continue;
      if (Math.abs(fx) > 3.6 && Math.abs(fx) < 13.2 && fz > 7.6 && fz < 13.2) continue;
      if (isNearPlot(fx, fz, 1.45)) continue;
      if (obstacles.isBlocked(fx, fz, 1.45)) continue;
      if (placedBushes.some(([bx, bz]) => Math.hypot(bx - fx, bz - fz) < 2.8)) continue;
      if (biomeId === 'forest' && fx > 13.8 && fz > 10.8) continue;
      if (biomeId === 'mountain' && fx < -15.8 && fz > 11.8) continue;
      if (biomeId === 'beach' && fz > 18.2) continue;

      placedBushes.push([fx, fz]);
      const gy = groundHeightAt(biomeId, fx, fz);
      dummy.position.set(fx, gy + 0.19, fz);
      dummy.rotation.set(0, rand() * Math.PI, 0);
      dummy.scale.setScalar(0.85 + rand() * 0.45);
      dummy.updateMatrix();
      bushInst.setMatrixAt(placedFlowers, dummy.matrix);

      dummy.position.set(fx, gy + 0.44, fz);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      flowerInst.setMatrixAt(placedFlowers, dummy.matrix);
      fCol.setHex(flowerColors[placedFlowers % flowerColors.length]);
      flowerInst.setColorAt(placedFlowers, fCol);
      jumpProps.push({ x: fx, z: fz, r: 0.45 });
      placedFlowers++;
    }
    bushInst.count = placedFlowers;
    flowerInst.count = placedFlowers;
    bushInst.instanceMatrix.needsUpdate = true;
    flowerInst.instanceMatrix.needsUpdate = true;
    if (flowerInst.instanceColor) flowerInst.instanceColor.needsUpdate = true;
    worldGroup.add(bushInst, flowerInst);

    // Sculpted Sandstone/Terracotta Voxel Rock Crags framing the outer island cliffs (zero clipping!)
    const cragCandidates: Array<[number, number, number]> = [
      [-23.2, -18.5, 1.15],
      [23.2, -18.5, 1.12],
      [-23.6, -9.8, 0.96],
      [23.6, -9.8, 0.98],
      [-23.8, 17.8, 1.04],
      [23.8, 17.8, 0.94],
      [-15.2, -19.2, 1.05],
      [15.2, -19.2, 1.02],
      [-14.2, 19.2, 0.86],
      [14.2, 19.2, 0.88],
    ];
    for (let ci = 0; ci < cragCandidates.length; ci++) {
      const [cx, cz, sc] = cragCandidates[ci];
      if (isNearPlot(cx, cz, 1.6) || obstacles.isBlocked(cx, cz, 2.0)) continue;
      if (biomeId === 'forest' && cx > 13.8 && cz > 10.8) continue;
      if (biomeId === 'mountain' && cx < -15.6 && cz > 11.8) continue;
      const gy = groundHeightAt(biomeId, cx, cz);
      const crag = buildVoxelRockCrag(tracker, mats, sc, ci * 13 + 7);
      crag.position.set(cx, gy, cz);
      crag.rotation.y = (ci % 4) * (Math.PI / 2) + 0.25;
      worldGroup.add(crag);
      obstacles.addCircle(cx, cz, 1.6 * sc, gy + 2.8 * sc + 0.6, gy - 2);
    }

    // 160 Ground-Flush Micro-Voxel Moss & Sandstone Accent Tiles (zero leg-clipping against minifigs!)
    const tuftCount = 160;
    const tuftGeo = tracker.trackGeo(new THREE.BoxGeometry(0.38, 0.045, 0.38));
    const tuftMat = mats.plastic(0xffffff, { surface: 'grass' });
    const tuftInst = new THREE.InstancedMesh(tuftGeo, tuftMat, tuftCount);
    tuftInst.receiveShadow = true;
    const tuftPalette = [
      TIX_LEGO.LEAF_SUNLIT,
      TIX_LEGO.LEAF_MID,
      TIX_LEGO.SANDSTONE_GOLD,
      TIX_LEGO.TERRACOTTA,
      TIX_LEGO.LIME_MID,
    ];
    let placedTufts = 0;
    for (let i = 0; i < 820 && placedTufts < tuftCount; i++) {
      const tx = (rand() - 0.5) * 47.5;
      const tz = (rand() - 0.5) * 39.5;
      if (Math.abs(tx) < 3.2 && tz > -3.5 && tz < 19.6) continue;
      if (Math.abs(tz - 3.2) < 2.35 && Math.abs(tx) < 24.8) continue;
      if (Math.abs(tx) < 8.8 && tz < -9.2 && tz > -20.0) continue;
      if (Math.abs(tx) > 3.6 && Math.abs(tx) < 13.0 && tz > 8.2 && tz < 12.8) continue;
      if (isNearPlot(tx, tz, 1.15)) continue;
      if (obstacles.isBlocked(tx, tz, 0.95)) continue;
      if (biomeId === 'forest' && tx > 13.8 && tz > 10.8) continue;
      if (biomeId === 'mountain' && tx < -15.8 && tz > 11.8) continue;
      if (biomeId === 'beach' && tz > 18.2) continue;

      const gy = groundHeightAt(biomeId, tx, tz);
      const sxy = 0.72 + rand() * 0.75;
      const sy = 0.75 + rand() * 0.55;
      dummy.position.set(tx, gy + 0.022 * sy, tz);
      dummy.rotation.set(0, Math.floor(rand() * 4) * (Math.PI / 2), 0);
      dummy.scale.set(sxy, sy, sxy);
      dummy.updateMatrix();
      tuftInst.setMatrixAt(placedTufts, dummy.matrix);
      fCol.setHex(tuftPalette[placedTufts % tuftPalette.length]);
      tuftInst.setColorAt(placedTufts, fCol);
      placedTufts++;
    }
    tuftInst.count = placedTufts;
    tuftInst.instanceMatrix.needsUpdate = true;
    if (tuftInst.instanceColor) tuftInst.instanceColor.needsUpdate = true;
    worldGroup.add(tuftInst);
  }

  // Surrounding 12 Mossy Stepped Voxel Sea-Stack Islets with Crisp White Foam Rings!
  const isletAngles = [
    [36, -32, 3.2, 3.8],
    [-38, -30, 3.5, 4.2],
    [42, -8, 2.9, 3.3],
    [-42, -6, 3.1, 3.6],
    [40, 18, 3.4, 3.9],
    [-40, 20, 3.0, 3.4],
    [24, 34, 3.3, 3.7],
    [-24, 34, 3.5, 4.1],
    [0, 37, 2.8, 3.1],
    [14, -38, 3.6, 4.4],
    [-16, -38, 3.2, 3.8],
    [52, 6, 3.8, 4.5],
  ];
  for (let ii = 0; ii < isletAngles.length; ii++) {
    const [ix, iz, ir, ih] = isletAngles[ii];
    const islet = buildVoxelSeaIslet(tracker, mats, ir, ih, ii * 29 + 13);
    islet.position.set(ix, -1.52, iz);
    islet.rotation.y = ii * 0.9;
    worldGroup.add(islet);
  }

  // =========================================================================
  // 5. STEPPED PURE-WHITE VOXEL CLOUDS & LEGO WILDLIFE
  // =========================================================================
  const clouds: AnimatedWorldHandles['clouds'] = [];
  const cloudPlacements: Array<[number, number, number, number]> = [
    [-32, 11.4, -26, 1.3],
    [-17, 13.0, -31, 1.48],
    [-2, 12.2, -26, 1.18],
    [14, 13.6, -30, 1.42],
    [30, 11.8, -24, 1.28],
    [38, 10.8, -7, 1.15],
    [-38, 11.2, -8, 1.2],
    [40, 12.0, 8, 1.12],
    [-40, 12.4, 9, 1.18],
    [-26, 14.0, -36, 1.25],
    [25, 13.4, -35, 1.22],
    [0, 14.6, -37, 1.55],
  ];
  for (let c = 0; c < cloudPlacements.length; c++) {
    const [bx, by, bz, sc] = cloudPlacements[c];
    const cloud = buildLegoCloud(tracker, mats, sc);
    cloud.position.set(bx, by, bz);
    worldGroup.add(cloud);
    clouds.push({
      mesh: cloud,
      baseX: bx,
      speed: 0.18 + (c % 4) * 0.055,
      phase: c * 0.85,
    });
  }

  // Low Golden-Hour Sunset Sun Orb + Soft Atmospheric Halo (sinks & fades smoothly in Night Mode!)
  let sunsetSun: THREE.Group | null = null;
  if (biomeId !== 'indoor') {
    sunsetSun = new THREE.Group();
    const sunCoreMat = tracker.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xffd78a,
        transparent: true,
        opacity: 0.96,
        fog: false,
      }),
    );
    const sunCore = new THREE.Mesh(tracker.trackGeo(new THREE.SphereGeometry(2.6, 20, 16)), sunCoreMat);
    sunCore.userData.isSunCore = true;
    sunsetSun.add(sunCore);

    // Soft radial golden sunset halo sprite
    const haloCanvas = document.createElement('canvas');
    haloCanvas.width = 256;
    haloCanvas.height = 256;
    const hCtx = haloCanvas.getContext('2d');
    if (hCtx) {
      const grad = hCtx.createRadialGradient(128, 128, 8, 128, 128, 126);
      grad.addColorStop(0, 'rgba(255, 224, 150, 0.95)');
      grad.addColorStop(0.28, 'rgba(255, 162, 76, 0.52)');
      grad.addColorStop(0.62, 'rgba(255, 114, 62, 0.16)');
      grad.addColorStop(1, 'rgba(255, 114, 62, 0.0)');
      hCtx.fillStyle = grad;
      hCtx.fillRect(0, 0, 256, 256);
    }
    const haloTex = tracker.trackTex(new THREE.CanvasTexture(haloCanvas));
    haloTex.colorSpace = THREE.SRGBColorSpace;
    const haloMat = tracker.trackMat(
      new THREE.SpriteMaterial({
        map: haloTex,
        transparent: true,
        opacity: 0.88,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      }),
    );
    const haloSprite = new THREE.Sprite(haloMat);
    haloSprite.scale.set(20, 20, 1);
    haloSprite.userData.isSunHalo = true;
    sunsetSun.add(haloSprite);

    sunsetSun.position.set(-42, 11.5, -34);
    worldGroup.add(sunsetSun);
  }

  // Volumetric Atmospheric Light Shafts (Golden-Hour God Rays outdoors / Skylight Rigging Beams indoors)
  const volumetricShafts = createVolumetricSunShafts(
    tracker,
    worldGroup,
    biomeId === 'indoor'
      ? [
          {
            from: [-9.5, 16.5, -8.0],
            to: [-5.5, 0.2, -3.5],
            topRadius: 1.1,
            bottomRadius: 4.2,
            colorHex: 0xffe4b8,
            dayOpacity: 0.16,
            nightOpacity: 0.22,
            phase: 0.3,
          },
          {
            from: [0.0, 17.2, -9.2],
            to: [0.0, 0.2, -3.2],
            topRadius: 1.4,
            bottomRadius: 5.2,
            colorHex: 0xffebb8,
            dayOpacity: 0.19,
            nightOpacity: 0.26,
            phase: 1.4,
          },
          {
            from: [9.5, 16.5, -8.0],
            to: [5.5, 0.2, -3.5],
            topRadius: 1.1,
            bottomRadius: 4.2,
            colorHex: 0xffe4b8,
            dayOpacity: 0.16,
            nightOpacity: 0.22,
            phase: 2.5,
          },
          {
            from: [-10.5, 16.5, 4.5],
            to: [-6.5, 0.2, 6.2],
            topRadius: 1.2,
            bottomRadius: 4.4,
            colorHex: 0xffe0ad,
            dayOpacity: 0.14,
            nightOpacity: 0.2,
            phase: 3.6,
          },
          {
            from: [0.0, 17.0, 3.8],
            to: [0.0, 0.2, 6.8],
            topRadius: 1.3,
            bottomRadius: 4.8,
            colorHex: 0xffe5b8,
            dayOpacity: 0.15,
            nightOpacity: 0.22,
            phase: 4.7,
          },
          {
            from: [10.5, 16.5, 4.5],
            to: [6.5, 0.2, 6.2],
            topRadius: 1.2,
            bottomRadius: 4.4,
            colorHex: 0xffe0ad,
            dayOpacity: 0.14,
            nightOpacity: 0.2,
            phase: 5.5,
          },
        ]
      : [
          {
            from: [-27.5, 18.5, 6.0],
            to: [-6.0, 0.2, -6.5],
            topRadius: 1.8,
            bottomRadius: 5.8,
            colorHex: 0xffd287,
            dayOpacity: 0.16,
            nightOpacity: 0.15,
            phase: 0.2,
          },
          {
            from: [-24.5, 20.0, 11.5],
            to: [0.0, 0.4, -3.5],
            topRadius: 2.1,
            bottomRadius: 6.8,
            colorHex: 0xffdc96,
            dayOpacity: 0.2,
            nightOpacity: 0.18,
            phase: 1.3,
          },
          {
            from: [-19.5, 19.5, 16.0],
            to: [8.0, 0.3, -1.5],
            topRadius: 1.8,
            bottomRadius: 6.0,
            colorHex: 0xffcf82,
            dayOpacity: 0.15,
            nightOpacity: 0.14,
            phase: 2.4,
          },
          {
            from: [-26.0, 18.0, 18.0],
            to: [-4.5, 0.2, 5.8],
            topRadius: 1.7,
            bottomRadius: 5.6,
            colorHex: 0xffca78,
            dayOpacity: 0.15,
            nightOpacity: 0.14,
            phase: 3.5,
          },
          {
            from: [-20.0, 19.0, 22.0],
            to: [5.5, 0.2, 9.0],
            topRadius: 1.9,
            bottomRadius: 6.2,
            colorHex: 0xffd68e,
            dayOpacity: 0.14,
            nightOpacity: 0.14,
            phase: 4.6,
          },
          {
            from: [-13.5, 20.5, 9.0],
            to: [13.0, 0.2, -5.5],
            topRadius: 1.6,
            bottomRadius: 5.4,
            colorHex: 0xffcf84,
            dayOpacity: 0.13,
            nightOpacity: 0.13,
            phase: 5.4,
          },
        ],
  );

  // Floating Illuminated Volumetric Dust Motes drifting through the shafts & concert beams
  const volumetricDust = createVolumetricDustMotes(tracker, worldGroup, {
    count: 130,
    radiusX: 21,
    radiusZ: 19,
    minY: 1.0,
    maxY: 13.5,
    size: 0.34,
    colorHex: 0xffe4ad,
    dayOpacity: 0.44,
    nightOpacity: 0.62,
    seed: 7331 + biomeId.length * 101,
  });

  if (biomeId === 'forest' || biomeId === 'mountain') {
    const deerSpots: Array<[number, number, number]> = [
      [-21.8, 13.8, 0.6],
      [21.8, -3.8, -1.1],
    ];
    deerSpots.forEach(([dx, dz, rot], idx) => {
      if (obstacles.isBlocked(dx, dz, 1.1)) return;
      const deer = new THREE.Group();
      addLegoBrick(deer, tracker, mats, 0, 0.56, 0, 0.58, 0.48, 1.05, TIX_LEGO.WOOD_LIGHT);
      [
        [-0.18, 0.36],
        [0.18, 0.36],
        [-0.18, -0.36],
        [0.18, -0.36],
      ].forEach(([lx, lz]) => {
        addLegoBrick(deer, tracker, mats, lx, 0, lz, 0.14, 0.56, 0.14, TIX_LEGO.WOOD_WARM);
      });
      const headGroup = new THREE.Group();
      headGroup.position.set(0, 1.02, 0.44);
      addLegoBrick(headGroup, tracker, mats, 0, 0, 0, 0.26, 0.34, 0.26, TIX_LEGO.WOOD_LIGHT);
      addLegoBrick(headGroup, tracker, mats, 0, 0.28, 0.16, 0.28, 0.26, 0.42, TIX_LEGO.WOOD_LIGHT);
      addLegoBrick(headGroup, tracker, mats, -0.15, 0.54, 0.08, 0.08, 0.34, 0.08, TIX_LEGO.WHITE);
      addLegoBrick(headGroup, tracker, mats, 0.15, 0.54, 0.08, 0.08, 0.34, 0.08, TIX_LEGO.WHITE);
      deer.add(headGroup);
      deer.position.set(dx, groundHeightAt(biomeId, dx, dz), dz);
      deer.rotation.y = rot;
      worldGroup.add(deer);
      obstacles.addCircle(dx, dz, 1.05, 2.4);
      wildlife.push({ group: deer, head: headGroup, phase: idx * 2.1 });
    });
  }

  // =========================================================================
  // 6. SEAMLESS 3D PLOT PINS + LIVE INCIDENT ALERT BEACONS (ALL 15 ZONES!)
  // =========================================================================
  const plotMarkers = new Map<GameModuleId, { group: THREE.Group; pin: THREE.Object3D; baseY: number }>();
  const incidentBeacons = new Map<
    GameModuleId,
    { group: THREE.Group; diamond: THREE.Object3D; ring: THREE.Mesh; baseY: number }
  >();

  activeBiomePlots.forEach((plot) => {
    const modCfg = GAME_MODULES[plot.moduleId];
    const isCritical = biome.criticalModules.includes(plot.moduleId);
    const py = groundHeightAt(biomeId, plot.x, plot.z);

    // Only place subtle standing plot pins on key biome plots so the empty venue stays crisp & uncluttered!
    if (isCritical) {
      const pinColor = TIX_LEGO.LIME;
      const { group, pin } = buildLegoPlotMarker(tracker, mats, pinColor);
      group.position.set(plot.x, py, plot.z);
      worldGroup.add(group);
      if (plot.moduleId !== 'qrCheckin' && plot.moduleId !== 'multipleGates') {
        obstacles.addCircle(plot.x, plot.z, 1.25, py + 2.4);
      }
      plotMarkers.set(plot.moduleId, { group, pin, baseY: 0.48 });
    } else {
      // Keep non-critical plot pad lightly reserved from props without cluttering empty space with 15 pins
      const padAccent = Number.parseInt(modCfg.accentHex.replace('#', ''), 16);
      const subtleRingGeo = tracker.trackGeo(new THREE.RingGeometry(0.9, 1.12, 24));
      const subtleRingMat = tracker.trackMat(
        new THREE.MeshBasicMaterial({
          color: padAccent,
          transparent: true,
          opacity: 0.22,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      const subtleRing = new THREE.Mesh(subtleRingGeo, subtleRingMat);
      subtleRing.rotation.x = -Math.PI / 2;
      subtleRing.position.set(plot.x, py + 0.03, plot.z);
      worldGroup.add(subtleRing);
      if (plot.moduleId === 'multipleGates') {
        const eastRing = new THREE.Mesh(subtleRingGeo, subtleRingMat);
        eastRing.rotation.x = -Math.PI / 2;
        eastRing.position.set(-plot.x, py + 0.03, plot.z);
        worldGroup.add(eastRing);
      }
    }

    // 3D Live Incident Alert Beacon (hidden until a field crisis erupts in this zone!)
    const incGroup = new THREE.Group();
    incGroup.position.set(plot.x, py, plot.z);
    incGroup.visible = false;

    const ring = new THREE.Mesh(
      tracker.trackGeo(new THREE.RingGeometry(1.55, 1.95, 28)),
      tracker.trackMat(
        new THREE.MeshBasicMaterial({
          color: 0xef4444,
          transparent: true,
          opacity: 0.82,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      ),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.06;
    incGroup.add(ring);

    const diamondGroup = new THREE.Group();
    diamondGroup.position.y = 4.55;
    const alertMat = tracker.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xef4444,
        emissive: 0xef4444,
        emissiveIntensity: 0.95,
        roughness: 0.28,
        metalness: 0.05,
      }),
    );
    const exclamBar = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(0.28, 0.92, 0.28)), alertMat);
    exclamBar.position.y = 0.35;
    const exclamDot = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(0.28, 0.28, 0.28)), alertMat);
    exclamDot.position.y = -0.35;
    const haloBox = new THREE.Mesh(
      tracker.trackGeo(new THREE.OctahedronGeometry(0.85, 0)),
      tracker.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xf59e0b,
          emissive: 0xf59e0b,
          emissiveIntensity: 0.55,
          wireframe: true,
          transparent: true,
          opacity: 0.65,
        }),
      ),
    );
    haloBox.position.y = 0.1;
    diamondGroup.add(exclamBar, exclamDot, haloBox);
    incGroup.add(diamondGroup);

    worldGroup.add(incGroup);
    incidentBeacons.set(plot.moduleId, { group: incGroup, diamond: diamondGroup, ring, baseY: 4.55 });
  });

  // =========================================================================
  // 7. 40 ARTICULATED LEGO MINIFIGURE VISITORS (SPAWNED STRICTLY IN CLEAR SPACE!)
  // =========================================================================
  const visitors: VisitorAgent[] = [];
  const shirtPalette = [
    TIX_LEGO.PURPLE,
    TIX_LEGO.LIME,
    TIX_LEGO.WHITE,
    TIX_LEGO.PURPLE_BRIGHT,
    TIX_LEGO.SKY_CYAN,
    TIX_LEGO.FLAME_ORANGE,
    TIX_LEGO.MAGENTA_POP,
    TIX_LEGO.INDIGO,
  ];
  const pantsPalette = [TIX_LEGO.OBSIDIAN, TIX_LEGO.DEEP, TIX_LEGO.DARK_GRAY, TIX_LEGO.INDIGO];
  const hatStyles: Array<'hair' | 'cap' | 'helmet' | 'none'> = ['hair', 'cap', 'hair', 'cap', 'helmet', 'none'];
  const hatPalette = [TIX_LEGO.OBSIDIAN, TIX_LEGO.PURPLE, TIX_LEGO.LIME, TIX_LEGO.WOOD_WARM, TIX_LEGO.WHITE];

  const findClearWalkPoint = (avoidOthers = false): [number, number] => {
    for (let attempt = 0; attempt < 90; attempt++) {
      const cx = (rand() - 0.5) * 42;
      const cz = -9.5 + rand() * 27.5;
      if (obstacles.isBlocked(cx, cz, 0.78)) continue;
      if (jumpProps.some((jp) => Math.hypot(jp.x - cx, jp.z - cz) < 0.85)) continue;
      if (isNearPlot(cx, cz, 0.85)) continue;
      if (
        avoidOthers &&
        visitors.some((other) => Math.hypot(other.x - cx, other.z - cz) < 1.65)
      ) {
        continue;
      }
      return [cx, cz];
    }
    return [((visitors.length % 5) - 2) * 1.15, 3.2 + (visitors.length % 3) * 1.4];
  };

  for (let i = 0; i < 40; i++) {
    const fig = buildLegoMinifig(
      tracker,
      mats,
      faceTex,
      shirtPalette[i % shirtPalette.length],
      pantsPalette[i % pantsPalette.length],
      hatStyles[i % hatStyles.length],
      hatPalette[i % hatPalette.length],
      (biomeId === 'mountain' || biomeId === 'forest') && i % 4 === 0,
    );

    const [vx, vz] = findClearWalkPoint(true);
    const [tx, tz] = findClearWalkPoint(false);
    fig.group.position.set(vx, groundHeightAt(biomeId, vx, vz), vz);
    worldGroup.add(fig.group);

    visitors.push({
      group: fig.group,
      leftLeg: fig.leftLeg,
      rightLeg: fig.rightLeg,
      leftArm: fig.leftArm,
      rightArm: fig.rightArm,
      x: vx,
      z: vz,
      targetX: tx,
      targetZ: tz,
      finalTargetX: tx,
      finalTargetZ: tz,
      hasWaypoint: false,
      avoidSide: i % 2 === 0 ? 1 : -1,
      stuckTime: 0,
      checkX: vx,
      checkZ: vz,
      checkTimer: 0.35 + rand() * 0.45,
      yOffset: 0,
      velY: 0,
      jumpCooldown: 1.5 + rand() * 4.5,
      speed: 1.45 + rand() * 0.95,
      waitTimer: rand() * 2.0,
      phase: rand() * Math.PI * 2,
      alertSprite: fig.alertSprite,
    });
  }

  // Stamp clean LEGO Baseplate Studs AFTER all props & obstacles are registered
  const studStep = 1.25;
  for (let gx = -plateW / 2 + 0.9; gx <= plateW / 2 - 0.9; gx += studStep) {
    for (let gz = -plateD / 2 + 0.9; gz <= plateD / 2 - 0.9; gz += studStep) {
      if (Math.abs(gx) < 2.38 && gz > -2.4 && gz < 19.6) continue;
      if (Math.abs(gz - 3.2) < 1.55 && Math.abs(gx) < 24.4) continue;
      if (isNearPlot(gx, gz, 0.48)) continue;
      if (obstacles.isBlocked(gx, gz, 0.52)) continue;
      if (jumpProps.some((jp) => Math.hypot(jp.x - gx, jp.z - gz) < 0.62)) continue;
      if (biomeId === 'forest' && gx > 12.8 && gz > 10.8) continue;
      if (biomeId === 'mountain' && gx < -15.8 && gz > 11.8) continue;
      if (biomeId === 'beach' && gz > 18.8) continue;

      let sCol: number = mainSurfaceColor;
      if (biomeId === 'indoor') {
        sCol = (Math.floor(gx / 2.2) + Math.floor(gz / 2.2)) % 2 === 0 ? TIX_LEGO.LAVENDER : TIX_LEGO.WHITE;
      } else if (biomeId === 'beach') {
        sCol = gz > 15.0 ? TIX_LEGO.SAND_TAN : TIX_LEGO.SAND_WARM;
      } else if (biomeId === 'forest' || biomeId === 'mountain') {
        sCol = (Math.round(gx) + Math.round(gz)) % 3 === 0 ? TIX_LEGO.GRASS_BRIGHT : mainSurfaceColor;
      }
      studs.add(gx, 0.42, gz, sCol, 1.05);
    }
  }

  // Flush all LEGO cylindrical studs into ONE satin-doff InstancedMesh (no noisy shadow casting; SSAO shades every stud!)
  studs.flush(worldGroup, tracker, mats, false);

  // Collect all night-reactive emissive meshes in the world so Day <-> Night transition glows seamlessly!
  const nightGlows: NightGlowHandle[] = [];
  const seenMats = new Set<THREE.Material>();
  worldGroup.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj.userData.nightGlow) {
      const m = obj.material;
      if (m instanceof THREE.MeshStandardMaterial && !seenMats.has(m)) {
        seenMats.add(m);
        nightGlows.push({
          mat: m,
          dayEmissive: typeof obj.userData.dayEmissive === 'number' ? obj.userData.dayEmissive : 0.35,
          nightEmissive: typeof obj.userData.nightEmissive === 'number' ? obj.userData.nightEmissive : 1.8,
        });
      }
    }
  });
  for (const g of leaderboardScreens.nightGlows) {
    nightGlows.push(g);
  }

  return {
    worldGroup,
    handles: {
      clouds,
      waterMesh,
      waterBaseY,
      wildlife,
      craneJibs,
      plotMarkers,
      incidentBeacons,
      spinWheels: [],
      beacons: [],
      visitors,
      jumpProps,
      obstacles,
      beamFixtures: builtCenterpiece.fixtures,
      bandPerformers: builtCenterpiece.bandPerformers,
      nightPointLights,
      nightGlows,
      starField,
      sunsetSun,
      volumetricShafts,
      volumetricDust,
      leaderboardScreens,
      fnbHitTargets,
      disposables: {
        geometries: tracker.geometries,
        materials: tracker.materials,
        textures: tracker.textures,
      },
    },
  };
}

/**
 * Builds a distinctive, authentic TixFly-colored LEGO Brick Set for ALL 15 TixFly
 * products & add-ons. Every set sits on a compact 3.2 x 2.8 studded LEGO baseplate
 * so all 15 modules coexist with guaranteed zero overlaps on every Jabodetabek biome.
 */
export function buildGameModuleMesh(
  moduleId: GameModuleId,
  maxAnisotropy: number,
  langId: 'en' | 'id',
): {
  group: THREE.Group;
  spinWheel?: THREE.Object3D;
  beacon: THREE.Mesh;
  eastBeacon?: THREE.Mesh;
  beaconBaseY: number;
  hoverRing: THREE.Mesh;
  hitProxy: THREE.Mesh;
  disposables: AnimatedWorldHandles['disposables'];
} {
  const mod = GAME_MODULES[moduleId];
  const group = new THREE.Group();
  const tracker = createResourceTracker();
  const mats = new LegoMaterialBank(tracker, maxAnisotropy);
  const studs = new StudBatcher();
  const faceTex = createMinifigFaceTexture(tracker);
  const modAccent = Number.parseInt(mod.accentHex.replace('#', ''), 16);

  const isCustomFootprint =
    moduleId === 'qrCheckin' ||
    moduleId === 'multipleGates' ||
    moduleId === 'seatmap' ||
    moduleId === 'photoTagging';

  if (!isCustomFootprint) {
    // Grounded AO contact shadow beneath standard booths
    mats.addContactShadow(group, 0, 0, 0, 3.85, 3.45, 0.54);

    // Smooth tiled LEGO Module Baseplate (ZERO interior studs so walls/counters/minifigs never clip!)
    addLegoBrick(group, tracker, mats, 0, 0, 0, 3.2, 0.22, 2.8, TIX_LEGO.DEEP);
    addLegoBrick(group, tracker, mats, 0, 0.22, 0, 2.85, 0.14, 2.45, TIX_LEGO.LAVENDER);
  }

  // Helper to build a crisp 1:1 aspect ratio signboard (optionally double-sided for gates)
  const makeSignBoard = (
    w: number,
    h: number,
    d: number,
    frameColor: number = TIX_LEGO.PURPLE,
    doubleSided = false,
  ) => {
    const tex = tracker.trackTex(
      createSignCanvasTexture(
        mod.shortName.toUpperCase(),
        mod.categoryLabel[langId].toUpperCase(),
        '#231759',
        '#C6FF34',
        '#FFFFFF',
        maxAnisotropy,
        w,
        h,
      ),
    );
    const faceMat = tracker.trackMat(
      new THREE.MeshStandardMaterial({
        map: tex,
        emissiveMap: tex,
        emissive: new THREE.Color(0xffffff),
        emissiveIntensity: 0.18,
        roughness: 0.36,
      }),
    );
    const frameMat = mats.plastic(frameColor);
    const mesh = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(w, h, d)), [
      frameMat,
      frameMat,
      frameMat,
      frameMat,
      faceMat,
      doubleSided ? faceMat : frameMat,
    ]);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  };

  // Stationed TixFly LEGO Crew Minifigure (placed strictly outside walk-through lanes; omitted on Photo Tagging booth!)
  if (moduleId !== 'photoTagging') {
    const crew = buildLegoMinifig(
      tracker,
      mats,
      faceTex,
      TIX_LEGO.PURPLE,
      TIX_LEGO.OBSIDIAN,
      'cap',
      TIX_LEGO.LIME,
    );
    if (moduleId === 'qrCheckin') {
      crew.group.position.set(3.12, 0.08, 1.05);
      crew.group.rotation.y = -0.4;
    } else if (moduleId === 'multipleGates') {
      crew.group.position.set(2.38, 0.08, 0.92);
      crew.group.rotation.y = -0.38;
    } else if (moduleId === 'seatmap') {
      crew.group.position.set(2.92, 0.16, 1.18);
      crew.group.rotation.y = -0.45;
    } else {
      crew.group.position.set(1.06, 0.36, 0.94);
      crew.group.rotation.y = -0.38;
    }
    group.add(crew.group);
  }

  let spinWheel: THREE.Object3D | undefined;

  // Helper: Chamfered Octagonal TixFly Purple Inflatable Event Arch (supports attaching to any sub-group)
  const addChamferedPurpleArch = (
    spanX: number,
    legH: number,
    diagDx: number,
    diagDy: number,
    rad: number,
    targetGroup: THREE.Group = group,
  ) => {
    const archMat = mats.plastic(TIX_LEGO.PURPLE, { roughness: 0.42 });
    const collarMat = mats.plastic(TIX_LEGO.DEEP, { roughness: 0.48 });
    const accentMat = mats.plastic(TIX_LEGO.LIME, { roughness: 0.42 });
    const diagLen = Math.hypot(diagDx, diagDy);
    const diagAngle = Math.atan2(diagDx, diagDy);
    const elbowY = 0.18 + legH;
    const topY = elbowY + diagDy;
    const topSpan = (spanX - diagDx) * 2;

    [-1, 1].forEach((dir) => {
      const px = dir * spanX;
      mats.addContactShadow(targetGroup, px, 0, 0, 1.45, 1.85, 0.46);
      addLegoBrick(targetGroup, tracker, mats, px, 0, 0, 1.18, 0.08, 1.45, TIX_LEGO.DEEP);

      const baseCollar = new THREE.Mesh(
        tracker.trackGeo(new THREE.CylinderGeometry(rad * 1.14, rad * 1.22, 0.2, 16)),
        collarMat,
      );
      baseCollar.position.set(px, 0.14, 0);
      baseCollar.castShadow = true;
      baseCollar.receiveShadow = true;
      targetGroup.add(baseCollar);

      const leg = new THREE.Mesh(
        tracker.trackGeo(new THREE.CylinderGeometry(rad, rad, legH, 18)),
        archMat,
      );
      leg.position.set(px, 0.18 + legH / 2, 0);
      leg.castShadow = true;
      leg.receiveShadow = true;
      targetGroup.add(leg);

      // Vibrant electric-lime chevron stripe bands around the purple arch legs
      [0.65, 1.22].forEach((bandY) => {
        const band = new THREE.Mesh(
          tracker.trackGeo(new THREE.CylinderGeometry(rad + 0.018, rad + 0.018, 0.16, 18)),
          accentMat,
        );
        band.position.set(px, bandY, 0);
        band.rotation.z = dir * 0.16;
        band.castShadow = true;
        targetGroup.add(band);
      });

      const lowerElbow = new THREE.Mesh(
        tracker.trackGeo(new THREE.SphereGeometry(rad * 1.01, 14, 12)),
        archMat,
      );
      lowerElbow.position.set(px, elbowY, 0);
      lowerElbow.castShadow = true;
      targetGroup.add(lowerElbow);

      const diagBeam = new THREE.Mesh(
        tracker.trackGeo(new THREE.CylinderGeometry(rad, rad, diagLen, 18)),
        archMat,
      );
      diagBeam.position.set(px - dir * (diagDx / 2), elbowY + diagDy / 2, 0);
      diagBeam.rotation.z = dir * diagAngle;
      diagBeam.castShadow = true;
      diagBeam.receiveShadow = true;
      targetGroup.add(diagBeam);

      const shoulderRing = new THREE.Mesh(
        tracker.trackGeo(new THREE.CylinderGeometry(rad + 0.018, rad + 0.018, 0.14, 18)),
        accentMat,
      );
      shoulderRing.position.set(px - dir * (diagDx / 2), elbowY + diagDy / 2, 0);
      shoulderRing.rotation.z = dir * diagAngle;
      targetGroup.add(shoulderRing);

      const upperElbow = new THREE.Mesh(
        tracker.trackGeo(new THREE.SphereGeometry(rad * 1.01, 14, 12)),
        archMat,
      );
      upperElbow.position.set(px - dir * diagDx, topY, 0);
      upperElbow.castShadow = true;
      targetGroup.add(upperElbow);
    });

    const topBeam = new THREE.Mesh(
      tracker.trackGeo(new THREE.CylinderGeometry(rad, rad, topSpan, 18)),
      archMat,
    );
    topBeam.position.set(0, topY, 0);
    topBeam.rotation.z = Math.PI / 2;
    topBeam.castShadow = true;
    topBeam.receiveShadow = true;
    targetGroup.add(topBeam);

    return { topY, topSpan };
  };

  // Helper: Festive Purple Feather-Flag Umbul-Umbul with Weighted Base
  const addFeatherUmbul = (
    ux: number,
    uz: number,
    rotY: number,
    label: string,
    variant: 'chevrons' | 'circles',
    targetGroup: THREE.Group = group,
  ) => {
    const flagGroup = new THREE.Group();
    flagGroup.position.set(ux, 0, uz);
    flagGroup.rotation.y = rotY;

    mats.addContactShadow(flagGroup, 0, 0, 0, 0.78, 0.78, 0.36);
    addLegoBrick(flagGroup, tracker, mats, 0, 0, 0, 0.52, 0.06, 0.52, TIX_LEGO.DEEP);

    const pole = new THREE.Mesh(
      tracker.trackGeo(new THREE.CylinderGeometry(0.03, 0.038, 3.25, 8)),
      mats.plastic(TIX_LEGO.OBSIDIAN),
    );
    pole.position.y = 1.625;
    pole.castShadow = true;
    flagGroup.add(pole);

    const sailShape = new THREE.Shape();
    sailShape.moveTo(0.03, 0.68);
    sailShape.lineTo(0.62, 0.8);
    sailShape.quadraticCurveTo(0.7, 1.85, 0.54, 2.75);
    sailShape.quadraticCurveTo(0.32, 3.24, 0.05, 3.22);
    sailShape.lineTo(0.03, 3.12);
    sailShape.closePath();

    const sailGeo = tracker.trackGeo(
      new THREE.ExtrudeGeometry(sailShape, {
        depth: 0.032,
        bevelEnabled: false,
        curveSegments: 10,
      }),
    );
    // Normalize shape planar UVs strictly into [0..1] for crisp texture mapping
    const posAttr = sailGeo.attributes.position as THREE.BufferAttribute;
    const uvAttr = sailGeo.attributes.uv as THREE.BufferAttribute;
    for (let k = 0; k < posAttr.count; k++) {
      const sx = posAttr.getX(k);
      const sy = posAttr.getY(k);
      uvAttr.setXY(k, (sx - 0.03) / 0.67, (sy - 0.68) / 2.56);
    }
    uvAttr.needsUpdate = true;

    const flagTex = tracker.trackTex(createFeatherFlagTexture(label, variant, maxAnisotropy));
    const flagMat = tracker.trackMat(
      new THREE.MeshStandardMaterial({
        map: flagTex,
        emissiveMap: flagTex,
        emissive: new THREE.Color(0xffffff),
        emissiveIntensity: 0.22,
        roughness: 0.44,
      }),
    );
    const sailMesh = new THREE.Mesh(sailGeo, flagMat);
    sailMesh.position.z = -0.016;
    sailMesh.castShadow = true;
    sailMesh.receiveShadow = true;
    flagGroup.add(sailMesh);

    targetGroup.add(flagGroup);
  };

  // Helper: Sleek Brushed-Steel Tripod Turnstile Pair inside a Gate Arch
  const addDualTripodTurnstiles = (
    offsetX: number,
    targetGroup: THREE.Group = group,
  ) => {
    [-offsetX, offsetX].forEach((tx, idx) => {
      addLegoBrick(targetGroup, tracker, mats, tx, 0.085, 0, 0.24, 0.86, 0.82, TIX_LEGO.WHITE);
      addLegoBrick(targetGroup, tracker, mats, tx, 0.46, 0, 0.26, 0.14, 0.84, TIX_LEGO.PURPLE);
      addLegoBrick(targetGroup, tracker, mats, tx, 0.945, 0, 0.26, 0.12, 0.86, TIX_LEGO.DEEP);
      addLegoBrick(targetGroup, tracker, mats, tx, 1.065, 0.12, 0.18, 0.06, 0.24, TIX_LEGO.LIME, {
        emissive: TIX_LEGO.LIME,
        emissiveIntensity: 0.9,
      });

      const hubMat = mats.plastic(TIX_LEGO.TRUSS_SILVER, { roughness: 0.28, metalness: 0.65 });
      const hubSide = idx === 0 ? 1 : -1;
      const hub = new THREE.Mesh(
        tracker.trackGeo(new THREE.CylinderGeometry(0.065, 0.065, 0.09, 10)),
        hubMat,
      );
      hub.rotation.z = Math.PI / 2;
      hub.position.set(tx + hubSide * 0.15, 0.82, 0.14);
      targetGroup.add(hub);

      [0.42, -0.55].forEach((armPitch) => {
        const arm = new THREE.Mesh(
          tracker.trackGeo(new THREE.CylinderGeometry(0.02, 0.02, 0.22, 8)),
          hubMat,
        );
        arm.position.set(tx + hubSide * 0.21, 0.74, 0.14 + Math.sin(armPitch) * 0.06);
        arm.rotation.z = hubSide * (Math.PI / 3);
        arm.rotation.x = armPitch * 0.5;
        targetGroup.add(arm);
      });
    });
  };

  if (moduleId === 'qrCheckin') {
    // 1. Main South Gate: Wide Chamfered Purple Arch + 2 Spaced Tripod Turnstiles + 6 Festive Umbul-Umbul!
    // Wide lanes: center gap 2.36u, side gaps 1.76u (comfortably wider than player diameter 1.00u!)
    const { topY } = addChamferedPurpleArch(3.58, 2.08, 1.35, 1.2, 0.44);

    const signBoard = makeSignBoard(3.65, 0.68, 0.14, TIX_LEGO.DEEP, true);
    signBoard.position.set(0, topY, 0.48);
    group.add(signBoard);

    addDualTripodTurnstiles(1.32, group);

    // 6 Festive TixFly Purple Umbul-Umbul staggered symmetrically along both gate flanks
    const flagPairs: Array<[number, number, 'chevrons' | 'circles', string]> = [
      [4.38, -1.5, 'circles', 'TIXFLY'],
      [4.68, 0.25, 'chevrons', 'QR GATE'],
      [4.98, 2.0, 'circles', 'EVENT GO'],
    ];
    flagPairs.forEach(([fx, fz, varType, label]) => {
      addFeatherUmbul(-fx, fz, -(Math.PI - 0.34), label, varType);
      addFeatherUmbul(fx, fz, -0.34, label, varType);
    });
  } else if (moduleId === 'multipleGates') {
    // 2. Twin Left & Right Road-End Multiple Gates (West at x = -20.8 & East at x = +20.8, z = 3.2!)
    // Wide lanes: center gap 2.16u, side gaps 1.55u (comfortably passable in Walk Mode!)
    const buildSideGateArch = (
      offsetZ: number,
      rotY: number,
      leftFlagLabel: string,
      rightFlagLabel: string,
      addEastCrew: boolean,
    ) => {
      const sideGate = new THREE.Group();
      sideGate.position.set(0, 0, offsetZ);
      sideGate.rotation.y = rotY;

      const { topY } = addChamferedPurpleArch(3.15, 1.92, 1.08, 0.95, 0.36, sideGate);
      addDualTripodTurnstiles(1.22, sideGate);

      const signBoard = makeSignBoard(3.25, 0.64, 0.14, TIX_LEGO.DEEP, true);
      signBoard.position.set(0, topY, 0.42);
      sideGate.add(signBoard);

      addFeatherUmbul(-3.75, 0.78, -(Math.PI - 0.35), leftFlagLabel, 'chevrons', sideGate);
      addFeatherUmbul(3.75, 0.78, -0.35, rightFlagLabel, 'circles', sideGate);

      if (addEastCrew) {
        const eastCrew = buildLegoMinifig(
          tracker,
          mats,
          faceTex,
          TIX_LEGO.PURPLE,
          TIX_LEGO.OBSIDIAN,
          'cap',
          TIX_LEGO.LIME,
        );
        eastCrew.group.position.set(-3.12, 0.08, 0.92);
        eastCrew.group.rotation.y = 0.38;
        sideGate.add(eastCrew.group);
      }

      group.add(sideGate);
    };

    // West Cross-Road End Gate (world x = -20.8, z = 3.2, facing East into arena)
    buildSideGateArch(0, 0, 'WEST GATE', 'VIP LANE', false);
    // East Cross-Road End Gate (world x = +20.8, z = 3.2, facing West into arena)
    buildSideGateArch(41.6, Math.PI, 'EAST GATE', 'FAST LANE', true);
  } else if (moduleId === 'antiForgery') {
    // 3. TixFly Anti Forgery ID: Fortified E-KTP Optical Authenticity Booth
    addLegoBrick(group, tracker, mats, -0.22, 0.36, -0.2, 2.15, 0.94, 1.15, TIX_LEGO.DEEP);
    addLegoBrick(group, tracker, mats, -0.22, 1.3, -0.2, 2.25, 0.14, 1.25, TIX_LEGO.CORAL_RED);
    // Twin Optical E-KTP Scanner Beds with glowing verification lasers
    [-0.75, 0.25].forEach((sx) => {
      addLegoBrick(group, tracker, mats, sx, 1.44, 0.05, 0.48, 0.18, 0.48, TIX_LEGO.OBSIDIAN);
      addLegoBrick(group, tracker, mats, sx, 1.62, 0.05, 0.34, 0.08, 0.34, TIX_LEGO.LIME, {
        emissive: TIX_LEGO.LIME,
        emissiveIntensity: 0.9,
      });
    });
    addLegoBrick(group, tracker, mats, -0.22, 0.36, -0.88, 2.35, 2.35, 0.28, TIX_LEGO.OBSIDIAN);
    addLegoBrick(group, tracker, mats, -0.22, 2.71, -0.28, 2.65, 0.26, 1.65, TIX_LEGO.CORAL_RED);
    const signBoard = makeSignBoard(2.55, 0.66, 0.12, TIX_LEGO.OBSIDIAN);
    signBoard.position.set(-0.1, 3.34, 0.56);
    group.add(signBoard);
  } else if (moduleId === 'handover') {
    // 4. Official Handover KYC Glass Desk Pavilion
    addLegoBrick(group, tracker, mats, -0.22, 0.36, -0.1, 2.15, 0.92, 1.15, TIX_LEGO.WHITE);
    addLegoBrick(group, tracker, mats, -0.22, 1.28, -0.1, 2.25, 0.14, 1.25, TIX_LEGO.PINE_TEAL);
    addLegoBrick(group, tracker, mats, -0.22, 1.42, 0.35, 1.95, 1.05, 0.1, TIX_LEGO.SKY_CYAN, {
      transparent: true,
      opacity: 0.48,
    });
    addLegoBrick(group, tracker, mats, 0, 2.52, -0.1, 2.85, 0.32, 1.85, TIX_LEGO.DEEP);
    addLegoBrick(group, tracker, mats, 0, 2.84, -0.1, 2.0, 0.18, 1.25, TIX_LEGO.LIME, {
      studs,
      studPitch: 0.68,
    });
    const signBoard = makeSignBoard(2.55, 0.66, 0.12, TIX_LEGO.DEEP);
    signBoard.position.set(0, 2.94, 0.96);
    group.add(signBoard);
  } else if (moduleId === 'closeLoop') {
    // 5. TixFly Close-Loop NFC Ticket-as-eWallet Pavilion
    [-1.15, 1.15].forEach((px) => {
      [-0.72, 0.72].forEach((pz) => {
        addLegoBrick(group, tracker, mats, px, 0.36, pz, 0.3, 2.2, 0.3, TIX_LEGO.DEEP);
      });
    });
    addLegoBrick(group, tracker, mats, 0, 2.56, 0, 3.05, 0.38, 2.25, TIX_LEGO.PURPLE);
    addLegoBrick(group, tracker, mats, 0, 2.94, 0, 2.15, 0.34, 1.65, TIX_LEGO.INDIGO);
    addLegoBrick(group, tracker, mats, 0, 3.28, 0, 1.1, 0.3, 0.95, TIX_LEGO.LIME, {
      emissive: TIX_LEGO.LIME,
      emissiveIntensity: 0.55,
    });
    addLegoBrick(group, tracker, mats, -0.22, 0.36, 0.08, 1.85, 0.88, 0.72, TIX_LEGO.WHITE);
    addLegoBrick(group, tracker, mats, -0.22, 1.24, 0.08, 1.95, 0.14, 0.82, TIX_LEGO.PURPLE);
    [-0.65, 0.22].forEach((tx) => {
      addLegoBrick(group, tracker, mats, tx, 1.38, 0.16, 0.4, 0.16, 0.4, TIX_LEGO.OBSIDIAN);
      addLegoBrick(group, tracker, mats, tx, 1.54, 0.16, 0.26, 0.08, 0.26, TIX_LEGO.LIME, {
        emissive: TIX_LEGO.LIME,
        emissiveIntensity: 0.85,
      });
    });
    const signBoard = makeSignBoard(2.55, 0.66, 0.12, TIX_LEGO.PURPLE);
    signBoard.position.set(0, 2.75, 1.24);
    group.add(signBoard);
  } else if (moduleId === 'posFly') {
    // 6. POSFly Tenant & F&B LEGO Café Kiosk (Striped Purple/Lime Awning + Dual Tablet Bricks)
    addLegoBrick(group, tracker, mats, -0.22, 0.36, -0.15, 2.2, 0.92, 1.25, TIX_LEGO.WHITE);
    addLegoBrick(group, tracker, mats, -0.22, 1.28, -0.15, 2.3, 0.14, 1.35, TIX_LEGO.PURPLE);
    addLegoBrick(group, tracker, mats, -0.22, 0.36, -0.82, 2.3, 2.48, 0.28, TIX_LEGO.DEEP);
    for (let s = 0; s < 5; s++) {
      const slat = addLegoBrick(
        group,
        tracker,
        mats,
        -1.18 + s * 0.48,
        2.42,
        0.02,
        0.46,
        0.18,
        1.75,
        s % 2 === 0 ? TIX_LEGO.PURPLE : TIX_LEGO.LIME,
      );
      slat.rotation.x = 0.22;
    }
    [-0.78, 0.28].forEach((px) => {
      addLegoBrick(group, tracker, mats, px, 1.42, 0.18, 0.16, 0.22, 0.16, TIX_LEGO.OBSIDIAN);
      const tab = addLegoBrick(group, tracker, mats, px, 1.62, 0.2, 0.48, 0.34, 0.08, TIX_LEGO.LIME, {
        emissive: TIX_LEGO.LIME,
        emissiveIntensity: 0.6,
      });
      tab.rotation.x = -0.3;
    });
    const signBoard = makeSignBoard(2.55, 0.66, 0.12, TIX_LEGO.DEEP);
    signBoard.position.set(0, 3.22, -0.68);
    group.add(signBoard);
  } else if (moduleId === 'customBranding') {
    // 7. Custom Branding White-Label Flagship Arch & Illuminated Lightbox Monolith!
    [-1.18, 1.18].forEach((bx) => {
      addLegoBrick(group, tracker, mats, bx, 0.36, -0.2, 0.48, 2.9, 0.48, TIX_LEGO.WHITE);
      addLegoBrick(group, tracker, mats, bx, 0.36, 0.12, 0.24, 2.9, 0.12, TIX_LEGO.PURPLE_BRIGHT, {
        emissive: TIX_LEGO.PURPLE_BRIGHT,
        emissiveIntensity: 0.65,
      });
    });
    addLegoBrick(group, tracker, mats, 0, 3.26, -0.2, 2.95, 0.56, 0.64, TIX_LEGO.PURPLE);
    // Center Illuminated White-Label Brand Showcase Pedestal
    addLegoBrick(group, tracker, mats, -0.15, 0.36, -0.2, 1.25, 1.85, 0.65, TIX_LEGO.DEEP);
    addLegoBrick(group, tracker, mats, -0.15, 0.72, 0.16, 0.95, 1.2, 0.08, TIX_LEGO.LIME, {
      emissive: TIX_LEGO.LIME,
      emissiveIntensity: 0.55,
    });
    const signBoard = makeSignBoard(2.65, 0.66, 0.12, TIX_LEGO.PURPLE);
    signBoard.position.set(0, 3.55, 0.24);
    group.add(signBoard);
  } else if (moduleId === 'gamification') {
    // 8. TixFly LEGO Gamification Prize Wheel + Stacked Mystery Gift Bricks!
    addLegoBrick(group, tracker, mats, -0.1, 0.36, -0.32, 0.48, 2.3, 0.48, TIX_LEGO.DEEP);

    const wheelGroup = new THREE.Group();
    wheelGroup.position.set(-0.1, 2.6, 0.02);
    const wheelColors = [
      TIX_LEGO.PURPLE,
      TIX_LEGO.LIME,
      TIX_LEGO.WHITE,
      TIX_LEGO.INDIGO,
      TIX_LEGO.LIME,
      TIX_LEGO.PURPLE_BRIGHT,
    ];
    for (let w = 0; w < 6; w++) {
      const wedge = new THREE.Mesh(
        tracker.trackGeo(
          new THREE.CylinderGeometry(1.05, 1.05, 0.22, 4, 1, false, (w / 6) * Math.PI * 2, (Math.PI * 2) / 6),
        ),
        mats.plastic(wheelColors[w]),
      );
      wedge.rotation.x = Math.PI / 2;
      wheelGroup.add(wedge);
    }
    const rim = new THREE.Mesh(
      tracker.trackGeo(new THREE.TorusGeometry(1.07, 0.09, 8, 18)),
      mats.plastic(TIX_LEGO.DEEP),
    );
    const hub = new THREE.Mesh(
      tracker.trackGeo(new THREE.CylinderGeometry(0.24, 0.24, 0.28, 10)),
      mats.plastic(TIX_LEGO.LIME, { emissive: TIX_LEGO.LIME, emissiveIntensity: 0.6 }),
    );
    hub.rotation.x = Math.PI / 2;
    wheelGroup.add(rim, hub);
    spinWheel = wheelGroup;
    group.add(wheelGroup);

    addLegoBrick(group, tracker, mats, -0.95, 0.36, 0.42, 0.66, 0.66, 0.66, TIX_LEGO.PURPLE);
    addLegoBrick(group, tracker, mats, -0.95, 1.02, 0.42, 0.7, 0.16, 0.7, TIX_LEGO.LIME);
    addLegoBrick(group, tracker, mats, 0.08, 0.36, 0.48, 0.54, 0.54, 0.54, TIX_LEGO.WHITE);

    const signBoard = makeSignBoard(2.3, 0.62, 0.12, TIX_LEGO.DEEP);
    signBoard.position.set(-0.15, 0.84, 1.14);
    group.add(signBoard);
  } else if (moduleId === 'photoTagging') {
    // 9. Exact Recreation of Reference Photo Tagging Collaboration Booth (Zero Human Characters)
    buildPhotoTaggingStudio(group, tracker, mats, maxAnisotropy);
  } else if (moduleId === 'racePack') {
    // 10. Race Pack Collection (RPC) Counter: BIB Display Rack + Folded Jersey Bricks!
    addLegoBrick(group, tracker, mats, -0.18, 0.36, -0.74, 2.55, 2.25, 0.32, TIX_LEGO.PINE_TEAL);
    // Hanging BIB number tiles in front of back wall (no coplanar overlap!)
    [-0.78, -0.18, 0.42].forEach((bx) => {
      addLegoBrick(group, tracker, mats, bx, 1.48, -0.52, 0.46, 0.54, 0.08, TIX_LEGO.WHITE);
      addLegoBrick(group, tracker, mats, bx, 1.66, -0.45, 0.34, 0.14, 0.04, TIX_LEGO.LIME);
    });
    // Front handover counter + neatly stacked folded jersey bricks (S, M, L)
    addLegoBrick(group, tracker, mats, -0.22, 0.36, 0.32, 2.1, 0.86, 0.72, TIX_LEGO.WHITE);
    addLegoBrick(group, tracker, mats, -0.22, 1.22, 0.32, 2.2, 0.12, 0.8, TIX_LEGO.LIME);
    [TIX_LEGO.PURPLE, TIX_LEGO.LIME, TIX_LEGO.SKY_CYAN].forEach((jCol, idx) => {
      addLegoBrick(group, tracker, mats, -0.82 + idx * 0.55, 1.34, 0.32, 0.4, 0.24, 0.34, jCol);
      addLegoBrick(group, tracker, mats, -0.82 + idx * 0.55, 1.58, 0.32, 0.38, 0.22, 0.32, TIX_LEGO.WHITE);
    });
    const signBoard = makeSignBoard(2.55, 0.66, 0.12, TIX_LEGO.DEEP);
    signBoard.position.set(0, 3.02, -0.68);
    group.add(signBoard);
  } else if (moduleId === 'bagDrop') {
    // 11. Bag Drop Digital Lockers (12-Cubby Modular Wall + Front QR Pairing Desk)
    addLegoBrick(group, tracker, mats, 0, 0.36, -0.74, 2.65, 2.25, 0.64, TIX_LEGO.DEEP);
    const cubbyCols = [TIX_LEGO.PURPLE, TIX_LEGO.LIME, TIX_LEGO.WHITE, TIX_LEGO.PURPLE_BRIGHT];
    for (let col = 0; col < 4; col++) {
      for (let row = 0; row < 3; row++) {
        addLegoBrick(
          group,
          tracker,
          mats,
          -0.9 + col * 0.6,
          0.52 + row * 0.66,
          -0.34,
          0.5,
          0.52,
          0.1,
          cubbyCols[(col + row) % cubbyCols.length],
        );
      }
    }
    addLegoBrick(group, tracker, mats, -0.25, 0.36, 0.45, 1.85, 0.84, 0.62, TIX_LEGO.WHITE);
    addLegoBrick(group, tracker, mats, -0.25, 1.2, 0.45, 1.95, 0.12, 0.7, TIX_LEGO.LIME);
    const signBoard = makeSignBoard(2.55, 0.66, 0.12, TIX_LEGO.DEEP);
    signBoard.position.set(0, 3.02, -0.68);
    group.add(signBoard);
  } else if (moduleId === 'seatmap') {
    // 12. Spacious 10x5 Sideways Audience Chair Grid with Neatly Seated LEGO Spectators!
    mats.addContactShadow(group, 0, 0, 0, 8.0, 5.1, 0.48);
    addLegoBrick(group, tracker, mats, 0, 0, 0, 7.4, 0.1, 4.4, TIX_LEGO.DEEP);
    addLegoBrick(group, tracker, mats, 0, 0.1, 0, 7.1, 0.06, 4.1, TIX_LEGO.LAVENDER, {
      surface: 'tile',
      uvRepeat: [4, 3],
    });

    // Curated staggered occupancy map so spectators sit neatly in clusters with comfortable spacing
    const seatedShirts = [
      TIX_LEGO.PURPLE_BRIGHT,
      TIX_LEGO.CORAL_ORANGE,
      TIX_LEGO.SKY_CYAN,
      TIX_LEGO.LIME,
      TIX_LEGO.MAGENTA_POP,
      TIX_LEGO.WHITE,
      TIX_LEGO.SUN_GOLD,
      TIX_LEGO.CORAL_RED,
    ];
    const seatedPants = [TIX_LEGO.OBSIDIAN, TIX_LEGO.DEEP, TIX_LEGO.DARK_GRAY, TIX_LEGO.INDIGO];
    const seatedHats: Array<'hair' | 'cap' | 'none'> = ['hair', 'cap', 'hair', 'none'];
    const seatedHatCols = [
      TIX_LEGO.OBSIDIAN,
      TIX_LEGO.WOOD_WARM,
      TIX_LEGO.LIME,
      TIX_LEGO.PURPLE,
      TIX_LEGO.WHITE,
    ];

    for (let row = 0; row < 5; row++) {
      // Generous 0.68m row pitch so seated legs & chair backrests never feel cramped
      const cz = -1.42 + row * 0.68;
      const seatCol =
        row === 0 ? TIX_LEGO.LIME : row <= 2 ? TIX_LEGO.PURPLE_BRIGHT : TIX_LEGO.SKY_CYAN;
      for (let col = 0; col < 10; col++) {
        // Generous 0.60m seat pitch sideways + wide 0.84m center aisle between seats 5 and 6
        const cx = (col - 4.5) * 0.6 + (col >= 5 ? 0.3 : -0.3);
        // Seat cushion (top at y = 0.38)
        addLegoBrick(group, tracker, mats, cx, 0.16, cz, 0.38, 0.22, 0.36, seatCol);
        // Chair backrest (at +Z so chairs face -Z Stage)
        addLegoBrick(group, tracker, mats, cx, 0.38, cz + 0.135, 0.38, 0.36, 0.09, seatCol);

        // Staggered occupancy (~54% occupied, never jammed shoulder-to-shoulder on every seat)
        const isOccupied =
          (row === 0 && (col === 0 || col === 2 || col === 4 || col === 5 || col === 7 || col === 9)) ||
          (row === 1 && (col === 1 || col === 3 || col === 5 || col === 6 || col === 8)) ||
          (row === 2 && (col === 0 || col === 2 || col === 4 || col === 7 || col === 9)) ||
          (row === 3 && (col === 1 || col === 3 || col === 6 || col === 8)) ||
          (row === 4 && (col === 0 || col === 2 || col === 5 || col === 7 || col === 9));

        if (isOccupied) {
          const seedIdx = row * 11 + col * 3;
          const fig = buildLegoMinifig(
            tracker,
            mats,
            faceTex,
            seatedShirts[seedIdx % seatedShirts.length],
            seatedPants[seedIdx % seatedPants.length],
            seatedHats[seedIdx % seatedHats.length],
            seatedHatCols[seedIdx % seatedHatCols.length],
            false,
            true,
          );
          // Hips rest flush on seat cushion (y = 0.38) facing -Z toward the main stage!
          fig.group.position.set(cx, 0.075, cz - 0.01);
          fig.group.rotation.y = Math.PI + ((seedIdx % 3) - 1) * 0.05;
          // Natural audience sitting poses (some cheering, some relaxed on lap)
          if (seedIdx % 4 === 0) {
            fig.leftArm.rotation.x = -0.55;
            fig.rightArm.rotation.x = -2.15;
          } else if (seedIdx % 4 === 1) {
            fig.leftArm.rotation.x = -1.95;
            fig.rightArm.rotation.x = -0.55;
          } else {
            fig.leftArm.rotation.x = -0.68;
            fig.rightArm.rotation.x = -0.68;
          }
          group.add(fig.group);
        }
      }
    }

    // Twin slim signboard posts strictly behind the back row (+Z = 1.92) so stage view is wide open
    [-1.65, 1.65].forEach((px) => {
      addLegoBrick(group, tracker, mats, px, 0.16, 1.92, 0.18, 1.78, 0.18, TIX_LEGO.DEEP);
    });
    const signBoard = makeSignBoard(3.5, 0.68, 0.12, TIX_LEGO.PURPLE);
    signBoard.position.set(0, 2.28, 1.92);
    group.add(signBoard);
  } else if (moduleId === 'sessionMgmt') {
    // 13. Session Management Multi-Track Breakout Schedule Board & Room Control Desk
    addLegoBrick(group, tracker, mats, -0.15, 0.36, -0.7, 2.5, 2.45, 0.34, TIX_LEGO.INDIGO);
    [
      { y: 2.18, col: TIX_LEGO.LIME },
      { y: 1.62, col: TIX_LEGO.SKY_CYAN },
      { y: 1.06, col: TIX_LEGO.MAGENTA_POP },
    ].forEach((tr) => {
      addLegoBrick(group, tracker, mats, -0.15, tr.y, -0.47, 2.05, 0.32, 0.08, tr.col, {
        emissive: tr.col,
        emissiveIntensity: 0.52,
      });
    });
    addLegoBrick(group, tracker, mats, -0.32, 0.36, 0.45, 0.85, 1.05, 0.58, TIX_LEGO.WHITE);
    addLegoBrick(group, tracker, mats, -0.32, 1.41, 0.45, 0.68, 0.14, 0.42, TIX_LEGO.LIME, {
      emissive: TIX_LEGO.LIME,
      emissiveIntensity: 0.65,
    });
    const signBoard = makeSignBoard(2.55, 0.66, 0.12, TIX_LEGO.DEEP);
    signBoard.position.set(-0.1, 3.2, -0.62);
    group.add(signBoard);
  } else if (moduleId === 'certificate') {
    // 14. Auto Certificate Management Self-Service PDF Kiosk
    addLegoBrick(group, tracker, mats, -0.18, 0.36, -0.35, 1.9, 2.2, 0.85, TIX_LEGO.WHITE);
    addLegoBrick(group, tracker, mats, -0.18, 2.56, -0.35, 2.1, 0.28, 1.02, TIX_LEGO.INDIGO);
    addLegoBrick(group, tracker, mats, -0.18, 1.24, 0.14, 1.42, 0.96, 0.08, TIX_LEGO.SKY_CYAN, {
      emissive: TIX_LEGO.SKY_CYAN,
      emissiveIntensity: 0.5,
    });
    addLegoBrick(group, tracker, mats, 0.28, 1.38, 0.22, 0.28, 0.28, 0.08, TIX_LEGO.SUN_GOLD, {
      emissive: TIX_LEGO.SUN_GOLD,
      emissiveIntensity: 0.7,
    });
    addLegoBrick(group, tracker, mats, -0.18, 0.82, 0.28, 1.5, 0.16, 0.42, TIX_LEGO.PURPLE);
    const signBoard = makeSignBoard(2.45, 0.66, 0.12, TIX_LEGO.INDIGO);
    signBoard.position.set(-0.1, 3.22, -0.1);
    group.add(signBoard);
  } else {
    // 15. Advanced Analytics & Spending Habit BI Command Tower
    addLegoBrick(group, tracker, mats, -0.18, 0.36, -0.35, 2.25, 0.96, 1.25, TIX_LEGO.DEEP);
    addLegoBrick(group, tracker, mats, -0.18, 1.32, -0.35, 2.35, 0.12, 1.35, TIX_LEGO.SKY_CYAN);
    addLegoBrick(group, tracker, mats, -0.18, 0.36, -0.82, 2.45, 2.55, 0.3, TIX_LEGO.OBSIDIAN);
    const bars: Array<[number, number, number]> = [
      [-0.85, 0.65, TIX_LEGO.PURPLE_BRIGHT],
      [-0.38, 1.15, TIX_LEGO.SKY_CYAN],
      [0.08, 1.55, TIX_LEGO.LIME],
      [0.54, 0.95, TIX_LEGO.SUN_GOLD],
    ];
    bars.forEach(([bx, bh, bCol]) => {
      addLegoBrick(group, tracker, mats, bx, 0.78, -0.58, 0.3, bh, 0.14, bCol, {
        emissive: bCol,
        emissiveIntensity: 0.65,
      });
    });
    addLegoBrick(group, tracker, mats, -0.85, 2.91, -0.82, 0.18, 0.75, 0.18, TIX_LEGO.LIGHT_GRAY);
    const dish = new THREE.Mesh(
      tracker.trackGeo(new THREE.CylinderGeometry(0.45, 0.14, 0.24, 12)),
      mats.plastic(TIX_LEGO.LIME, { emissive: TIX_LEGO.LIME, emissiveIntensity: 0.55 }),
    );
    dish.rotation.x = 0.55;
    dish.position.set(-0.85, 3.72, -0.74);
    group.add(dish);
    const signBoard = makeSignBoard(2.55, 0.66, 0.12, TIX_LEGO.OBSIDIAN);
    signBoard.position.set(0.05, 3.3, -0.56);
    group.add(signBoard);
  }

  // Floating Glossy LEGO Status Stud Crystal positioned strictly clear above each module's tallest roof/arch/sign
  const beaconBaseY =
    moduleId === 'qrCheckin'
      ? 4.78
      : moduleId === 'advancedAnalytics'
        ? 4.74
        : moduleId === 'customBranding'
          ? 4.68
          : moduleId === 'gamification'
            ? 4.58
            : moduleId === 'multipleGates'
              ? 4.38
              : moduleId === 'seatmap'
                ? 3.48
                : moduleId === 'photoTagging'
                  ? 2.75
                  : 4.42;
  const beaconGeo = tracker.trackGeo(new THREE.OctahedronGeometry(0.22, 0));
  const beaconMat = mats.plastic(modAccent, { emissive: modAccent, emissiveIntensity: 0.8 });
  const beacon = new THREE.Mesh(beaconGeo, beaconMat);
  beacon.position.y = beaconBaseY;
  group.add(beacon);

  let eastBeacon: THREE.Mesh | undefined;
  if (moduleId === 'multipleGates') {
    eastBeacon = new THREE.Mesh(beaconGeo, beaconMat);
    eastBeacon.position.set(0, beaconBaseY, 41.6);
    group.add(eastBeacon);
  }

  // Subtle Ground Highlight Ring sized cleanly to module footprint
  const [ringIn, ringOut] =
    moduleId === 'qrCheckin'
      ? [4.65, 4.95]
      : moduleId === 'multipleGates'
        ? [3.15, 3.45]
        : moduleId === 'seatmap'
          ? [3.85, 4.15]
          : moduleId === 'photoTagging'
            ? [2.68, 2.96]
            : [1.95, 2.22];
  const hoverRingGeo = tracker.trackGeo(new THREE.RingGeometry(ringIn, ringOut, 36));
  hoverRingGeo.rotateX(-Math.PI / 2);
  const hoverRingMat = tracker.trackMat(
    new THREE.MeshBasicMaterial({
      color: TIX_LEGO.LIME,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
    }),
  );
  const hoverRing = new THREE.Mesh(hoverRingGeo, hoverRingMat);
  hoverRing.position.y = 0.05;
  hoverRing.visible = false;
  if (moduleId === 'multipleGates') {
    const eastHoverRing = new THREE.Mesh(hoverRingGeo, hoverRingMat);
    eastHoverRing.position.set(0, 0, 41.6);
    hoverRing.add(eastHoverRing);
  }
  group.add(hoverRing);

  // Invisible Raycast Hit Proxy enclosing the station so pointer hover/click never misses
  const [hitW, hitH, hitD] =
    moduleId === 'qrCheckin'
      ? [9.4, 4.7, 4.8]
      : moduleId === 'multipleGates'
        ? [6.5, 4.2, 2.8]
        : moduleId === 'seatmap'
          ? [7.6, 3.6, 4.6]
          : moduleId === 'photoTagging'
            ? [5.2, 2.8, 3.1]
            : [4.0, 4.7, 3.5];
  const hitProxyGeo = tracker.trackGeo(new THREE.BoxGeometry(hitW, hitH, hitD));
  const hitProxyMat = tracker.trackMat(
    new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
      colorWrite: false,
    }),
  );
  const hitProxy = new THREE.Mesh(hitProxyGeo, hitProxyMat);
  hitProxy.position.y = hitH * 0.49;
  hitProxy.userData.moduleId = moduleId;
  if (moduleId === 'multipleGates') {
    hitProxy.userData.gateSide = 'west';
    const eastHitProxy = new THREE.Mesh(hitProxyGeo, hitProxyMat);
    eastHitProxy.position.set(0, 0, 41.6);
    eastHitProxy.userData.moduleId = moduleId;
    eastHitProxy.userData.gateSide = 'east';
    hitProxy.add(eastHitProxy);
  }
  group.add(hitProxy);

  // Flush module studs in 1 draw call (no shadow casting for crisp smooth shadows + SSAO!)
  studs.flush(group, tracker, mats, false);

  return {
    group,
    spinWheel,
    beacon,
    eastBeacon,
    beaconBaseY,
    hoverRing,
    hitProxy,
    disposables: {
      geometries: tracker.geometries,
      materials: tracker.materials,
      textures: tracker.textures,
    },
  };
}
