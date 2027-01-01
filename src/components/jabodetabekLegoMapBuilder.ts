import * as THREE from 'three';
import type { BiomeId } from '../data/eventGameConfig';
import {
  addLegoBrick,
  buildLegoPalmTree,
  buildLegoPineTree,
  buildSeamlessMapPin,
  createResourceTracker,
  LegoMaterialBank,
  StudBatcher,
  TIX_LEGO,
} from './legoBrickPrimitives';

export interface JabodetabekPinHandle {
  biomeId: BiomeId;
  pinGroup: THREE.Group;
  ringMesh: THREE.Mesh;
  baseY: number;
  hitTarget: THREE.Mesh;
  worldPos: THREE.Vector3;
}

export interface JabodetabekMapHandles {
  mapGroup: THREE.Group;
  pins: Map<BiomeId, JabodetabekPinHandle>;
  hitTargets: THREE.Object3D[];
  disposables: {
    geometries: THREE.BufferGeometry[];
    materials: THREE.Material[];
    textures: THREE.Texture[];
  };
}

export interface JabodetabekRegionMeta {
  biomeId: BiomeId;
  areaLabel: string;
  subLabel: { en: string; id: string };
  x: number;
  z: number;
  pinTopY: number;
  pinColor: number;
}

/**
 * Staggered Jabodetabek coordinates resting squarely on non-overlapping rectilinear
 * LEGO landmass bricks, with generous separation so NO pin, ring, landmark, or label ever collides!
 */
export const JABODETABEK_REGIONS: JabodetabekRegionMeta[] = [
  {
    biomeId: 'beach',
    areaLabel: 'PIK · ANCOL',
    subLabel: { en: 'North Jakarta Coast', id: 'Pesisir Jakarta Utara' },
    x: -3.2,
    z: -5.4,
    pinTopY: 0.72,
    pinColor: TIX_LEGO.SKY_CYAN,
  },
  {
    biomeId: 'stadium',
    areaLabel: 'GBK SENAYAN',
    subLabel: { en: 'Central Jakarta', id: 'Jakarta Pusat' },
    x: 1.6,
    z: -1.2,
    pinTopY: 1.04,
    pinColor: TIX_LEGO.PURPLE,
  },
  {
    biomeId: 'indoor',
    areaLabel: 'ICE BSD',
    subLabel: { en: 'Tangerang · BSD', id: 'Tangerang · BSD' },
    x: -9.6,
    z: 2.8,
    pinTopY: 0.96,
    pinColor: TIX_LEGO.LIME,
  },
  {
    biomeId: 'forest',
    areaLabel: 'SENTUL BOGOR',
    subLabel: { en: 'Pine Forest · Blank Signal', id: 'Hutan Pinus · Blank Spot' },
    x: 7.8,
    z: 3.4,
    pinTopY: 1.44,
    pinColor: TIX_LEGO.SUN_GOLD,
  },
  {
    biomeId: 'mountain',
    areaLabel: 'PUNCAK RIDGE',
    subLabel: { en: 'South Bogor Highlands', id: 'Pegunungan Bogor Selatan' },
    x: -1.9,
    z: 7.6,
    pinTopY: 1.62,
    pinColor: TIX_LEGO.CORAL_RED,
  },
];

function createMapLabelTexture(
  areaTitle: string,
  subtitle: string,
  badgeHex: string,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  // Exact 3.6:1 aspect ratio matching sprite scale (3.60 x 1.00) -> ZERO stretched/squashed text!
  const w = 540;
  const h = 150;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#141126';
    ctx.beginPath();
    ctx.roundRect(8, 8, w - 16, h - 16, 26);
    ctx.fill();

    ctx.strokeStyle = badgeHex;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.roundRect(10, 10, w - 20, h - 20, 24);
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Generous breathing padding on title & subtitle
    ctx.fillStyle = '#FFFFFF';
    let titleSize = 36;
    ctx.font = `800 ${titleSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
    while (ctx.measureText(areaTitle).width > w * 0.82 && titleSize > 22) {
      titleSize -= 2;
      ctx.font = `800 ${titleSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
    }
    ctx.fillText(areaTitle, w / 2, h * 0.39);

    ctx.fillStyle = '#C6FF34';
    let subSize = 21;
    ctx.font = `700 ${subSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
    while (ctx.measureText(subtitle).width > w * 0.84 && subSize > 14) {
      subSize -= 1;
      ctx.font = `700 ${subSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
    }
    ctx.fillText(subtitle, w / 2, h * 0.72);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

interface MapLandBlock {
  x: number;
  z: number;
  w: number;
  h: number;
  d: number;
  bottomY: number;
  color: number;
}

/**
 * Builds the Iconic 3D LEGO Jabodetabek Interactive Venue Selector Map!
 * Every landmass tile sits on a strict non-overlapping rectilinear grid, hidden studs are culled,
 * and every map pin uses a single seamless beveled 3D sculpted teardrop mesh.
 */
export function buildJabodetabekLegoMap(
  maxAnisotropy: number,
  langId: 'en' | 'id',
): JabodetabekMapHandles {
  const mapGroup = new THREE.Group();
  const tracker = createResourceTracker();
  const mats = new LegoMaterialBank(tracker, maxAnisotropy);
  const studs = new StudBatcher();

  // 1. Expansive LEGO Studded Java Sea Ocean Baseplate with PBR Wave Normals
  const seaW = 50;
  const seaD = 38;
  addLegoBrick(mapGroup, tracker, mats, 0, -0.9, 0, seaW, 0.9, seaD, TIX_LEGO.WATER_BLUE, {
    castShadow: false,
    receiveShadow: true,
    surface: 'water',
    uvRepeat: [12, 10],
  });

  const oceanSkirt = new THREE.Mesh(
    tracker.trackGeo(new THREE.PlaneGeometry(160, 160)),
    mats.plastic(0x0c4c80, {
      roughness: 0.26,
      surface: 'water',
      uvRepeat: [32, 32],
    }),
  );
  oceanSkirt.rotation.x = -Math.PI / 2;
  oceanSkirt.position.y = -0.95;
  oceanSkirt.receiveShadow = true;
  mapGroup.add(oceanSkirt);

  // 2. Strict Non-Overlapping Rectilinear LEGO Jabodetabek Landmass Grid!
  // Verified boundary-to-boundary seams with ZERO intersecting X/Z footprints!
  const landBlocks: MapLandBlock[] = [
    // Row 0: Kepulauan Seribu (islands in the northern Java Sea, z <= -9.1)
    { x: -6.8, z: -10.4, w: 2.0, h: 0.44, d: 1.6, bottomY: 0, color: TIX_LEGO.GRASS_FRESH },
    { x: -2.6, z: -10.8, w: 1.6, h: 0.42, d: 1.4, bottomY: 0, color: TIX_LEGO.SAND_WARM },
    { x: 2.0, z: -9.8, w: 1.8, h: 0.44, d: 1.4, bottomY: 0, color: TIX_LEGO.GRASS_BRIGHT },
    { x: 6.8, z: -10.4, w: 1.8, h: 0.42, d: 1.4, bottomY: 0, color: TIX_LEGO.GRASS_FRESH },

    // Row 1: North Coast Waterfront (z: -7.2 .. -3.6)
    { x: -10.0, z: -5.0, w: 6.4, h: 0.68, d: 2.8, bottomY: 0, color: TIX_LEGO.SAND_WARM }, // x:[-13.2,-6.8], z:[-6.4,-3.6]
    { x: -3.2, z: -5.4, w: 7.2, h: 0.72, d: 3.6, bottomY: 0, color: TIX_LEGO.SAND_WARM }, // x:[-6.8,0.4], z:[-7.2,-3.6] (PIK)
    { x: 4.0, z: -5.4, w: 7.2, h: 0.68, d: 3.6, bottomY: 0, color: TIX_LEGO.SAND_WARM }, // x:[0.4,7.6], z:[-7.2,-3.6] (Ancol)
    { x: 10.0, z: -5.0, w: 4.8, h: 0.66, d: 2.8, bottomY: 0, color: TIX_LEGO.GRASS_FRESH }, // x:[7.6,12.4], z:[-6.4,-3.6]

    // Row 2: Central Belt — North Tangerang, Central Jakarta GBK, West Bekasi (z: -3.6 .. 1.2)
    { x: -10.5, z: -1.2, w: 7.4, h: 0.84, d: 4.8, bottomY: 0, color: TIX_LEGO.SAND_TAN }, // x:[-14.2,-6.8]
    { x: 0.0, z: -1.2, w: 13.6, h: 1.04, d: 4.8, bottomY: 0, color: TIX_LEGO.GRASS_BRIGHT }, // x:[-6.8,6.8] (GBK + Monas)
    { x: 10.0, z: -1.2, w: 6.4, h: 0.88, d: 4.8, bottomY: 0, color: TIX_LEGO.GRASS_FRESH }, // x:[6.8,13.2] (Bekasi)

    // Row 3: Mid-South Belt — ICE BSD, Depok/South Jakarta, Sentul Highlands (z: 1.2 .. 5.4)
    { x: -10.1, z: 3.3, w: 8.2, h: 0.96, d: 4.2, bottomY: 0, color: TIX_LEGO.GRASS_FRESH }, // x:[-14.2,-6.0] (ICE BSD)
    { x: -0.8, z: 3.3, w: 10.4, h: 1.12, d: 4.2, bottomY: 0, color: TIX_LEGO.GRASS_BRIGHT }, // x:[-6.0,4.4] (Depok)
    { x: 8.8, z: 3.3, w: 8.8, h: 1.44, d: 4.2, bottomY: 0, color: TIX_LEGO.GRASS_DARK }, // x:[4.4,13.2] (Sentul)

    // Row 4: Far South Highlands — West Bogor, Puncak Ridge, Mount Gede-Pangrango (z: 5.4 .. 10.2)
    { x: -7.9, z: 7.4, w: 5.0, h: 1.32, d: 4.0, bottomY: 0, color: TIX_LEGO.GRASS_DARK }, // x:[-10.4,-5.4], z:[5.4,9.4]
    { x: -1.9, z: 7.8, w: 7.0, h: 1.62, d: 4.8, bottomY: 0, color: TIX_LEGO.PINE_DEEP }, // x:[-5.4,1.6], z:[5.4,10.2] (Puncak)
    { x: 6.6, z: 7.8, w: 10.0, h: 1.72, d: 4.8, bottomY: 0, color: TIX_LEGO.PINE_DEEP }, // x:[1.6,11.6], z:[5.4,10.2]

    // Stepped Snow-Capped Mount Gede-Pangrango Crown sitting cleanly ON TOP of East Puncak tile!
    { x: 6.8, z: 8.0, w: 4.6, h: 0.65, d: 3.0, bottomY: 1.72, color: TIX_LEGO.ROCK_GRAY },
    { x: 6.8, z: 8.0, w: 2.6, h: 0.55, d: 1.8, bottomY: 2.37, color: TIX_LEGO.SNOW_WHITE },
  ];

  // Track occupied landmark/river/pin footprints so ZERO studs ever poke through objects!
  const clearCircles: Array<{ x: number; z: number; r: number }> = [
    ...JABODETABEK_REGIONS.map((r) => ({ x: r.x, z: r.z, r: 1.55 })),
    { x: 5.2, z: -1.8, r: 1.35 }, // Monas
    { x: 5.0, z: -5.2, r: 2.1 }, // Dufan coaster
    { x: -6.2, z: -5.2, r: 0.9 }, // Coast palm 1
    { x: -8.6, z: -4.8, r: 0.9 }, // Coast palm 2
    { x: -10.8, z: -1.6, r: 2.2 }, // ICE BSD Hall mini
    { x: -2.4, z: -1.2, r: 1.75 }, // GBK Stadium mini
    { x: 10.2, z: -0.6, r: 1.2 }, // Bekasi bldg 1
    { x: 11.8, z: 0.2, r: 1.05 }, // Bekasi bldg 2
    { x: 6.8, z: 8.0, r: 2.6 }, // Peak crown footprint on base
  ];

  const isInsideAnyBaseLand = (px: number, pz: number, pad = 0.25) => {
    for (let i = 0; i < landBlocks.length; i++) {
      const b = landBlocks[i];
      if (b.bottomY > 0) continue;
      if (
        px >= b.x - b.w / 2 - pad &&
        px <= b.x + b.w / 2 + pad &&
        pz >= b.z - b.d / 2 - pad &&
        pz <= b.z + b.d / 2 + pad
      ) {
        return true;
      }
    }
    return false;
  };

  // River tiles routed cleanly along x = 3.6..3.8 on their exact host block heights
  const riverTiles: Array<{ x: number; z: number; w: number; d: number; y: number }> = [
    { x: 3.6, z: 4.5, w: 0.85, d: 1.6, y: 1.12 },
    { x: 3.6, z: 2.5, w: 0.85, d: 1.8, y: 1.12 },
    { x: 3.6, z: 0.2, w: 0.85, d: 1.7, y: 1.04 },
    { x: 3.6, z: -1.9, w: 0.85, d: 1.8, y: 1.04 },
    { x: 3.2, z: -4.4, w: 0.92, d: 1.5, y: 0.68 },
  ];

  const isBlockedOnLand = (px: number, pz: number, blockBottomY: number) => {
    if (blockBottomY === 0) {
      for (const c of clearCircles) {
        if (Math.hypot(px - c.x, pz - c.z) < c.r) return true;
      }
      for (const rv of riverTiles) {
        if (Math.abs(px - rv.x) < rv.w / 2 + 0.35 && Math.abs(pz - rv.z) < rv.d / 2 + 0.35) {
          return true;
        }
      }
    } else if (blockBottomY === 1.72) {
      // Skip studs underneath snow cap
      if (Math.abs(px - 6.8) < 1.55 && Math.abs(pz - 8.0) < 1.15) return true;
    }
    return false;
  };

  // Stamp Ocean Studs ONLY where open Java Sea exists (skip all landmass footprints!)
  const pitch = 1.05;
  for (let ox = -seaW / 2 + 0.9; ox <= seaW / 2 - 0.9; ox += pitch) {
    for (let oz = -seaD / 2 + 0.9; oz <= seaD / 2 - 0.9; oz += pitch) {
      if (isInsideAnyBaseLand(ox, oz, 0.22)) continue;
      studs.add(ox, 0, oz, TIX_LEGO.WATER_BLUE, 1.02);
    }
  }

  // Build Landmass Bricks + Filtered Top Studs (zero overlapping bricks or buried studs!)
  for (const b of landBlocks) {
    addLegoBrick(mapGroup, tracker, mats, b.x, b.bottomY, b.z, b.w, b.h, b.d, b.color);
    const cols = Math.max(1, Math.floor((b.w - 0.28) / pitch));
    const rows = Math.max(1, Math.floor((b.d - 0.28) / pitch));
    const startX = b.x - ((cols - 1) * pitch) / 2;
    const startZ = b.z - ((rows - 1) * pitch) / 2;
    const topY = b.bottomY + b.h;
    for (let c = 0; c < cols; c++) {
      for (let r = 0; r < rows; r++) {
        const sx = startX + c * pitch;
        const sz = startZ + r * pitch;
        if (isBlockedOnLand(sx, sz, b.bottomY)) continue;
        studs.add(sx, topY, sz, b.color, 0.96);
      }
    }
  }

  // Ciliwung Blue LEGO River cleanly flush on each host block's top surface
  for (const rv of riverTiles) {
    addLegoBrick(mapGroup, tracker, mats, rv.x, rv.y, rv.z, rv.w, 0.1, rv.d, TIX_LEGO.WATER_TURQUOISE, {
      castShadow: false,
    });
  }

  // 3. Miniature LEGO Landmarks (ALL seated cleanly at exact host-tile topY, well clear of pins!)
  // 3a. Mini LEGO Monas Monument (East of Ciliwung on Jakarta Pusat tile h=1.04)
  const monas = new THREE.Group();
  mats.addContactShadow(monas, 0, 0, 0, 2.2, 2.2, 0.45);
  addLegoBrick(monas, tracker, mats, 0, 0, 0, 1.5, 0.35, 1.5, TIX_LEGO.WHITE);
  addLegoBrick(monas, tracker, mats, 0, 0.35, 0, 0.55, 2.1, 0.55, TIX_LEGO.WHITE);
  addLegoBrick(monas, tracker, mats, 0, 2.45, 0, 0.85, 0.24, 0.85, TIX_LEGO.LAVENDER);
  addLegoBrick(monas, tracker, mats, 0, 2.69, 0, 0.36, 0.55, 0.36, TIX_LEGO.SUN_GOLD, {
    emissive: TIX_LEGO.SUN_GOLD,
    emissiveIntensity: 0.55,
  });
  monas.position.set(5.2, 1.04, -1.8);
  mapGroup.add(monas);

  // 3b. Mini LEGO Dufan / Ancol Rollercoaster Arch (on Ancol tile h=0.68)
  const coaster = new THREE.Group();
  mats.addContactShadow(coaster, 0, 0, 0, 3.6, 1.6, 0.42);
  addLegoBrick(coaster, tracker, mats, 0, 0, 0, 3.2, 0.2, 1.1, TIX_LEGO.GRASS_BRIGHT);
  const trackCurve = new THREE.Mesh(
    tracker.trackGeo(new THREE.TorusGeometry(0.95, 0.13, 10, 22, Math.PI)),
    mats.plastic(TIX_LEGO.PURPLE, { noBump: true }),
  );
  trackCurve.position.set(-0.3, 0.2, 0);
  trackCurve.castShadow = true;
  const trackCurve2 = new THREE.Mesh(
    tracker.trackGeo(new THREE.TorusGeometry(0.62, 0.11, 10, 18, Math.PI)),
    mats.plastic(TIX_LEGO.LIME, { noBump: true }),
  );
  trackCurve2.position.set(0.95, 0.2, 0);
  trackCurve2.castShadow = true;
  coaster.add(trackCurve, trackCurve2);
  coaster.position.set(5.0, 0.68, -5.2);
  coaster.rotation.y = -0.18;
  mapGroup.add(coaster);

  // Coastal palms cleanly west of PIK pin
  const coastPalm1 = buildLegoPalmTree(tracker, mats, 0.52, 0.16);
  coastPalm1.position.set(-6.2, 0.72, -5.2);
  const coastPalm2 = buildLegoPalmTree(tracker, mats, 0.46, 0.15);
  coastPalm2.position.set(-8.6, 0.68, -4.8);
  coastPalm2.rotation.y = 2.1;
  mapGroup.add(coastPalm1, coastPalm2);

  // 3c. Mini LEGO ICE BSD Convention Pavilion (North of ICE BSD pin on Tangerang tile h=0.84)
  const bsdHall = new THREE.Group();
  mats.addContactShadow(bsdHall, 0, 0, 0, 3.4, 2.4, 0.46);
  addLegoBrick(bsdHall, tracker, mats, 0, 0, 0, 2.8, 0.9, 1.8, TIX_LEGO.WHITE);
  addLegoBrick(bsdHall, tracker, mats, 0, 0.9, 0, 2.95, 0.35, 1.95, TIX_LEGO.PURPLE);
  addLegoBrick(bsdHall, tracker, mats, 0, 1.25, 0, 2.4, 0.18, 0.35, TIX_LEGO.LIME);
  bsdHall.position.set(-10.8, 0.84, -1.6);
  bsdHall.rotation.y = 0.2;
  mapGroup.add(bsdHall);

  // 3d. Mini LEGO GBK Stadium Ring (cleanly west of GBK pin on Central Jakarta tile h=1.04)
  const gbkMini = new THREE.Group();
  mats.addContactShadow(gbkMini, 0, 0, 0, 2.8, 2.8, 0.44);
  const ringBowl = new THREE.Mesh(
    tracker.trackGeo(new THREE.TorusGeometry(1.02, 0.26, 10, 22)),
    mats.plastic(TIX_LEGO.WHITE, { noBump: true }),
  );
  ringBowl.rotation.x = Math.PI / 2;
  ringBowl.position.y = 0.28;
  ringBowl.castShadow = true;
  const ringRoof = new THREE.Mesh(
    tracker.trackGeo(new THREE.TorusGeometry(1.08, 0.13, 10, 22)),
    mats.plastic(TIX_LEGO.PURPLE, { noBump: true }),
  );
  ringRoof.rotation.x = Math.PI / 2;
  ringRoof.position.y = 0.6;
  ringRoof.castShadow = true;
  gbkMini.add(ringBowl, ringRoof);
  gbkMini.position.set(-2.4, 1.04, -1.2);
  mapGroup.add(gbkMini);

  // 3e. Mini LEGO Pine Groves in Sentul & Puncak Highlands (seated at exact host-tile topY!)
  const miniPines: Array<[number, number, number, number]> = [
    [10.8, 3.6, 1.44, 0.56],
    [11.6, 4.4, 1.44, 0.52],
    [5.6, 4.5, 1.44, 0.48],
    [-6.6, 7.2, 1.32, 0.56],
    [-8.6, 6.4, 1.32, 0.48],
    [2.6, 8.2, 1.72, 0.56],
    [8.8, -2.6, 0.88, 0.44],
  ];
  for (const [px, pz, py, sc] of miniPines) {
    const pine = buildLegoPineTree(tracker, mats, TIX_LEGO.PINE_DEEP, sc);
    pine.position.set(px, py, pz);
    mapGroup.add(pine);
  }

  // 3f. Cute Mini LEGO City Buildings in Bekasi (seated cleanly on Row 2 Bekasi tile h=0.88!)
  addLegoBrick(mapGroup, tracker, mats, 10.2, 0.88, -0.6, 1.35, 1.75, 1.25, TIX_LEGO.WHITE);
  addLegoBrick(mapGroup, tracker, mats, 10.2, 2.63, -0.6, 1.4, 0.25, 1.3, TIX_LEGO.PURPLE);
  addLegoBrick(mapGroup, tracker, mats, 11.8, 0.88, 0.2, 1.1, 1.28, 1.1, TIX_LEGO.LAVENDER);
  addLegoBrick(mapGroup, tracker, mats, 11.8, 2.16, 0.2, 1.16, 0.22, 1.16, TIX_LEGO.LIME);

  // 4. Interactive Seamless 3D Sculpted Map Pins + Crisp 1:1 Aspect Region Plaques!
  const pins = new Map<BiomeId, JabodetabekPinHandle>();
  const hitTargets: THREE.Object3D[] = [];

  for (const region of JABODETABEK_REGIONS) {
    const pinContainer = new THREE.Group();
    pinContainer.position.set(region.x, region.pinTopY, region.z);

    // Contact shadow beneath pin tip
    mats.addContactShadow(pinContainer, 0, 0.02, 0, 2.1, 2.1, 0.46);

    // Base selection glow ring on the bricks
    const ringMesh = new THREE.Mesh(
      tracker.trackGeo(new THREE.RingGeometry(0.86, 1.2, 28)),
      mats.plastic(TIX_LEGO.LIME, {
        emissive: TIX_LEGO.LIME,
        emissiveIntensity: 0.72,
        noBump: true,
      }),
    );
    ringMesh.rotation.x = -Math.PI / 2;
    ringMesh.position.y = 0.05;
    pinContainer.add(ringMesh);

    // Seamless Single-Mesh Beveled Teardrop Pin (ZERO Cone+Torus seams!)
    const pinGroup = new THREE.Group();
    const sculptedPin = buildSeamlessMapPin(tracker, mats, region.pinColor, 1.72);
    pinGroup.add(sculptedPin);
    pinGroup.position.y = 0.26;
    pinContainer.add(pinGroup);

    // Razor-sharp 1:1 Aspect Floating Plaque positioned cleanly above the pin crown
    const badgeHex = `#${region.pinColor.toString(16).padStart(6, '0')}`;
    const labelTex = tracker.trackTex(
      createMapLabelTexture(region.areaLabel, region.subLabel[langId], badgeHex, maxAnisotropy),
    );
    const labelSprite = new THREE.Sprite(
      tracker.trackMat(
        new THREE.SpriteMaterial({
          map: labelTex,
          transparent: true,
          depthTest: false,
        }),
      ),
    );
    labelSprite.scale.set(3.6, 1.0, 1);
    labelSprite.position.set(0, 3.22, 0);
    labelSprite.renderOrder = 20;
    pinGroup.add(labelSprite);

    const hitTarget = new THREE.Mesh(
      tracker.trackGeo(new THREE.CylinderGeometry(1.6, 1.6, 4.2, 12)),
      tracker.trackMat(new THREE.MeshBasicMaterial({ visible: false })),
    );
    hitTarget.position.y = 1.9;
    hitTarget.userData.biomeId = region.biomeId;
    pinContainer.add(hitTarget);
    hitTargets.push(hitTarget);

    mapGroup.add(pinContainer);
    pins.set(region.biomeId, {
      biomeId: region.biomeId,
      pinGroup,
      ringMesh,
      baseY: 0.26,
      hitTarget,
      worldPos: new THREE.Vector3(region.x, region.pinTopY, region.z),
    });
  }

  // Disable shadow casting on tiny studs for silky smooth shadow maps + clean SSAO crevices
  studs.flush(mapGroup, tracker, mats, false);

  return {
    mapGroup,
    pins,
    hitTargets,
    disposables: {
      geometries: tracker.geometries,
      materials: tracker.materials,
      textures: tracker.textures,
    },
  };
}
