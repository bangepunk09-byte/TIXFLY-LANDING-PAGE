import * as THREE from 'three';
import type { BiomeId } from '../data/eventGameConfig';
import {
  addLegoBrick,
  buildLegoMinifig,
  LegoMaterialBank,
  ObstacleRegistry,
  type ResourceTracker,
  TIX_LEGO,
} from './legoBrickPrimitives';

export interface FnbTenantSpec {
  id: string;
  name: string;
  sub: string;
  icon: 'coffee' | 'chicken' | 'noodle' | 'matcha' | 'burger' | 'gelato';
  x: number;
  z: number;
}

export const FNB_TENANTS: FnbTenantSpec[] = [
  // West Culinary Row (3 neat purple pop-up tenants)
  { id: 'kopi-fly', name: 'KOPI FLY', sub: 'COFFEE BAR', icon: 'coffee', x: -11.2, z: 10.8 },
  { id: 'crispy-bite', name: 'CRISPY BITE', sub: 'CHICKEN & FRIES', icon: 'chicken', x: -8.4, z: 10.8 },
  { id: 'noodle-lab', name: 'NOODLE LAB', sub: 'RAMEN & BAKMI', icon: 'noodle', x: -5.6, z: 10.8 },
  // East Culinary Row (3 neat purple pop-up tenants)
  { id: 'matcha-pop', name: 'MATCHA POP', sub: 'TEA & BOBA', icon: 'matcha', x: 5.6, z: 10.8 },
  { id: 'smash-box', name: 'SMASH BOX', sub: 'BURGER & GRILL', icon: 'burger', x: 8.4, z: 10.8 },
  { id: 'gelato-bar', name: 'GELATO BAR', sub: 'COLD DESSERT', icon: 'gelato', x: 11.2, z: 10.8 },
];

function drawEmblemIcon(
  ctx: CanvasRenderingContext2D,
  icon: FnbTenantSpec['icon'],
  cx: number,
  cy: number,
  r: number,
) {
  ctx.save();
  ctx.strokeStyle = '#FFFFFF';
  ctx.fillStyle = '#FFFFFF';
  ctx.lineWidth = Math.max(4, r * 0.12);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (icon === 'coffee' || icon === 'matcha') {
    // Cup + handle + steam (cross-browser rounded rect)
    const rx = cx - r * 0.42;
    const ry = cy - r * 0.18;
    const rw = r * 0.72;
    const rh = r * 0.66;
    const cr = 8;
    ctx.beginPath();
    ctx.moveTo(rx + cr, ry);
    ctx.lineTo(rx + rw - cr, ry);
    ctx.quadraticCurveTo(rx + rw, ry, rx + rw, ry + cr);
    ctx.lineTo(rx + rw, ry + rh - cr);
    ctx.quadraticCurveTo(rx + rw, ry + rh, rx + rw - cr, ry + rh);
    ctx.lineTo(rx + cr, ry + rh);
    ctx.quadraticCurveTo(rx, ry + rh, rx, ry + rh - cr);
    ctx.lineTo(rx, ry + cr);
    ctx.quadraticCurveTo(rx, ry, rx + cr, ry);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx + r * 0.34, cy + r * 0.12, r * 0.22, -Math.PI / 2, Math.PI / 2);
    ctx.stroke();
    [-0.22, 0.08].forEach((ox) => {
      ctx.beginPath();
      ctx.moveTo(cx + r * ox, cy - r * 0.32);
      ctx.quadraticCurveTo(cx + r * (ox - 0.1), cy - r * 0.52, cx + r * ox, cy - r * 0.66);
      ctx.stroke();
    });
  } else if (icon === 'chicken') {
    // Drumstick silhouette
    ctx.beginPath();
    ctx.arc(cx - r * 0.12, cy - r * 0.12, r * 0.38, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx + r * 0.14, cy + r * 0.14);
    ctx.lineTo(cx + r * 0.46, cy + r * 0.44);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx + r * 0.48, cy + r * 0.48, r * 0.11, 0, Math.PI * 2);
    ctx.fill();
  } else if (icon === 'noodle') {
    // Bowl + chopsticks
    ctx.beginPath();
    ctx.arc(cx, cy + r * 0.06, r * 0.48, 0, Math.PI);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.46, cy - r * 0.18);
    ctx.lineTo(cx + r * 0.48, cy - r * 0.46);
    ctx.moveTo(cx - r * 0.42, cy - r * 0.06);
    ctx.lineTo(cx + r * 0.48, cy - r * 0.26);
    ctx.stroke();
  } else if (icon === 'burger') {
    // Bun + patty + bun
    ctx.beginPath();
    ctx.arc(cx, cy - r * 0.04, r * 0.48, Math.PI, 0);
    ctx.fill();
    ctx.fillRect(cx - r * 0.52, cy + r * 0.06, r * 1.04, r * 0.16);
    ctx.fillRect(cx - r * 0.46, cy + r * 0.3, r * 0.92, r * 0.18);
  } else {
    // Ice cream cone
    ctx.beginPath();
    ctx.arc(cx, cy - r * 0.2, r * 0.34, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.28, cy + r * 0.04);
    ctx.lineTo(cx + r * 0.28, cy + r * 0.04);
    ctx.lineTo(cx, cy + r * 0.62);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function createFnbValanceTexture(
  name: string,
  maxAnisotropy: number,
  tracker: ResourceTracker,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#5232E5';
    ctx.fillRect(0, 0, 512, 96);
    ctx.fillStyle = '#C6FF34';
    ctx.fillRect(0, 0, 512, 7);
    ctx.fillRect(0, 89, 512, 7);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 32px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const label = `${name}   ·   ${name}`;
    ctx.fillText(label, 256, 50, 476);
  }
  const tex = tracker.trackTex(new THREE.CanvasTexture(canvas));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(4, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

function createFnbBackdropTexture(
  spec: FnbTenantSpec,
  maxAnisotropy: number,
  tracker: ResourceTracker,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = 384;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 384);
    grad.addColorStop(0, '#5A38EE');
    grad.addColorStop(1, '#3D22B8');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 384, 384);

    // Circular brand seal in center (matching the Popeyes pop-up backdrop emblem!)
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(192, 148, 84, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#C6FF34';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(192, 148, 72, 0, Math.PI * 2);
    ctx.stroke();

    drawEmblemIcon(ctx, spec.icon, 192, 148, 48);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 44px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(spec.name, 192, 276, 344);

    ctx.fillStyle = '#C6FF34';
    ctx.font = '800 21px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(spec.sub, 192, 326, 340);
  }
  const tex = tracker.trackTex(new THREE.CanvasTexture(canvas));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(4, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

function createFnbTableTexture(
  name: string,
  maxAnisotropy: number,
  tracker: ResourceTracker,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = 176;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#4B2BD6';
    ctx.fillRect(0, 0, 384, 176);
    ctx.fillStyle = '#381EA8';
    ctx.fillRect(0, 0, 384, 12);
    ctx.fillStyle = '#C6FF34';
    ctx.fillRect(0, 166, 384, 10);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 44px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(name, 192, 92, 336);
  }
  const tex = tracker.trackTex(new THREE.CanvasTexture(canvas));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(4, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

function buildSinglePurpleFnbTent(
  spec: FnbTenantSpec,
  tracker: ResourceTracker,
  mats: LegoMaterialBank,
  faceTex: THREE.CanvasTexture,
  maxAnisotropy: number,
  idx: number,
): THREE.Group {
  const tent = new THREE.Group();
  const poleMat = mats.plastic(TIX_LEGO.WHITE, { roughness: 0.3, metalness: 0.45, surface: 'metal' });
  const trussMat = mats.plastic(TIX_LEGO.OBSIDIAN, { roughness: 0.42, metalness: 0.55, surface: 'metal' });
  const purpleMat = mats.plastic(TIX_LEGO.PURPLE, { roughness: 0.82, surface: 'fabric', uvRepeat: [3, 3] });
  const deepPurpleMat = mats.plastic(TIX_LEGO.INDIGO, { roughness: 0.82, surface: 'fabric', uvRepeat: [3, 3] });
  const steelMat = mats.plastic(TIX_LEGO.TRUSS_SILVER, { roughness: 0.24, metalness: 0.82, surface: 'metal' });

  const halfW = 1.05;
  const eaveY = 1.88;

  // 4 slim white aluminum corner poles + dark feet
  [
    [-halfW, -halfW],
    [halfW, -halfW],
    [-halfW, halfW],
    [halfW, halfW],
  ].forEach(([px, pz]) => {
    addLegoBrick(tent, tracker, mats, px, 0, pz, 0.14, 0.06, 0.14, TIX_LEGO.OBSIDIAN);
    const pole = new THREE.Mesh(
      tracker.trackGeo(new THREE.BoxGeometry(0.075, eaveY, 0.075)),
      poleMat,
    );
    pole.position.set(px, 0.06 + eaveY / 2, pz);
    pole.castShadow = true;
    pole.receiveShadow = true;
    tent.add(pole);
  });

  // Interior scissor-truss crossbars just under canopy eaves (strictly non-overlapping corners!)
  const barXGeo = tracker.trackGeo(new THREE.BoxGeometry(halfW * 2 - 0.08, 0.05, 0.05));
  const barZGeo = tracker.trackGeo(new THREE.BoxGeometry(0.05, 0.05, halfW * 2 - 0.18));
  [-halfW + 0.04, halfW - 0.04].forEach((zPos) => {
    const bx = new THREE.Mesh(barXGeo, trussMat);
    bx.position.set(0, eaveY - 0.04, zPos);
    tent.add(bx);
  });
  [-halfW + 0.04, halfW - 0.04].forEach((xPos) => {
    const bz = new THREE.Mesh(barZGeo, trussMat);
    bz.position.set(xPos, eaveY - 0.04, 0);
    tent.add(bz);
  });

  // 4-sided pyramid canopy roof in rich TixFly Purple!
  const roofH = 0.88;
  const roofCone = new THREE.Mesh(
    tracker.trackGeo(new THREE.ConeGeometry(1.58, roofH, 4)),
    purpleMat,
  );
  roofCone.rotation.y = Math.PI / 4;
  roofCone.position.set(0, eaveY + 0.24 + roofH / 2, 0);
  roofCone.castShadow = true;
  roofCone.receiveShadow = true;
  tent.add(roofCone);

  // Crisp roof crest finial
  const finial = new THREE.Mesh(
    tracker.trackGeo(new THREE.CylinderGeometry(0.05, 0.08, 0.1, 8)),
    mats.plastic(TIX_LEGO.LIME),
  );
  finial.position.set(0, eaveY + 0.24 + roofH + 0.03, 0);
  tent.add(finial);

  // Canopy valance fascia on all 4 sides with printed repeating tenant name!
  const valTex = createFnbValanceTexture(spec.name, maxAnisotropy, tracker);
  const valMat = tracker.trackMat(
    new THREE.MeshStandardMaterial({
      map: valTex,
      emissiveMap: valTex,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.24,
      roughness: 0.48,
    }),
  );
  const valH = 0.28;
  const valY = eaveY + 0.11;
  const valSpan = halfW * 2 + 0.12;

  const frontBackValGeo = tracker.trackGeo(new THREE.BoxGeometry(valSpan, valH, 0.04));
  const leftRightValGeo = tracker.trackGeo(new THREE.BoxGeometry(0.04, valH, valSpan - 0.09));
  const fbMats = [purpleMat, purpleMat, purpleMat, purpleMat, valMat, valMat];
  const lrMats = [valMat, valMat, purpleMat, purpleMat, purpleMat, purpleMat];

  const fVal = new THREE.Mesh(frontBackValGeo, fbMats);
  fVal.position.set(0, valY, halfW + 0.04);
  fVal.castShadow = true;
  const bVal = new THREE.Mesh(frontBackValGeo, fbMats);
  bVal.position.set(0, valY, -(halfW + 0.04));
  const lVal = new THREE.Mesh(leftRightValGeo, lrMats);
  lVal.position.set(-(halfW + 0.04), valY, 0);
  const rVal = new THREE.Mesh(leftRightValGeo, lrMats);
  rVal.position.set(halfW + 0.04, valY, 0);
  tent.add(fVal, bVal, lVal, rVal);

  // Full rear backdrop banner wall with circular emblem + tenant branding
  const backTex = createFnbBackdropTexture(spec, maxAnisotropy, tracker);
  const backMat = tracker.trackMat(
    new THREE.MeshStandardMaterial({
      map: backTex,
      emissiveMap: backTex,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.2,
      roughness: 0.5,
    }),
  );
  const backWall = new THREE.Mesh(
    tracker.trackGeo(new THREE.BoxGeometry(halfW * 2 - 0.06, eaveY - 0.06, 0.05)),
    [deepPurpleMat, deepPurpleMat, deepPurpleMat, deepPurpleMat, backMat, deepPurpleMat],
  );
  backWall.position.set(0, 0.06 + (eaveY - 0.06) / 2, -halfW + 0.01);
  backWall.castShadow = true;
  backWall.receiveShadow = true;
  tent.add(backWall);

  // Half-height left & right branded side skirt banners (exact Popeyes canopy silhouette!)
  const tableTex = createFnbTableTexture(spec.name, maxAnisotropy, tracker);
  const tablePrintMat = tracker.trackMat(
    new THREE.MeshStandardMaterial({
      map: tableTex,
      emissiveMap: tableTex,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.18,
      roughness: 0.52,
    }),
  );
  const sideWallGeo = tracker.trackGeo(new THREE.BoxGeometry(0.045, 0.84, halfW * 2 - 0.08));
  const leftWall = new THREE.Mesh(sideWallGeo, [
    deepPurpleMat,
    tablePrintMat,
    deepPurpleMat,
    deepPurpleMat,
    deepPurpleMat,
    deepPurpleMat,
  ]);
  leftWall.position.set(-halfW + 0.01, 0.48, 0);
  leftWall.castShadow = true;

  const rightWall = new THREE.Mesh(sideWallGeo, [
    tablePrintMat,
    deepPurpleMat,
    deepPurpleMat,
    deepPurpleMat,
    deepPurpleMat,
    deepPurpleMat,
  ]);
  rightWall.position.set(halfW - 0.01, 0.48, 0);
  rightWall.castShadow = true;
  tent.add(leftWall, rightWall);

  // Front draped serving table wrapped in purple tablecloth with crisp white branding
  const tableMesh = new THREE.Mesh(
    tracker.trackGeo(new THREE.BoxGeometry(1.78, 0.82, 0.64)),
    [purpleMat, purpleMat, purpleMat, purpleMat, tablePrintMat, deepPurpleMat],
  );
  tableMesh.position.set(0, 0.41, 0.6);
  tableMesh.castShadow = true;
  tableMesh.receiveShadow = true;
  tent.add(tableMesh);

  // Tabletop food warmer tray + golden crispy bites + menu card + cups + takeaway boxes!
  const tray = new THREE.Mesh(
    tracker.trackGeo(new THREE.BoxGeometry(0.56, 0.1, 0.34)),
    steelMat,
  );
  tray.position.set(-0.22, 0.87, 0.58);
  tray.castShadow = true;
  tent.add(tray);

  // Food items inside tray
  const foodCol =
    idx % 3 === 0 ? TIX_LEGO.SUN_GOLD : idx % 3 === 1 ? TIX_LEGO.FLAME_ORANGE : TIX_LEGO.LIME;
  addLegoBrick(tent, tracker, mats, -0.22, 0.91, 0.58, 0.46, 0.07, 0.24, foodCol);

  // Upright menu display card on left side of counter
  addLegoBrick(tent, tracker, mats, -0.68, 0.82, 0.66, 0.24, 0.32, 0.05, TIX_LEGO.LIME);
  addLegoBrick(tent, tracker, mats, -0.68, 0.82, 0.5, 0.18, 0.08, 0.16, TIX_LEGO.WHITE);

  // Stacked takeaway boxes & drink cups on right side of counter
  addLegoBrick(tent, tracker, mats, 0.26, 0.82, 0.58, 0.24, 0.11, 0.22, TIX_LEGO.WHITE);
  addLegoBrick(tent, tracker, mats, 0.26, 0.93, 0.58, 0.22, 0.1, 0.2, TIX_LEGO.LAVENDER);

  const cupStack = new THREE.Mesh(
    tracker.trackGeo(new THREE.CylinderGeometry(0.07, 0.055, 0.24, 10)),
    mats.plastic(TIX_LEGO.WHITE),
  );
  cupStack.position.set(0.58, 0.94, 0.62);
  cupStack.castShadow = true;
  tent.add(cupStack);

  const napkinBox = new THREE.Mesh(
    tracker.trackGeo(new THREE.BoxGeometry(0.18, 0.12, 0.14)),
    mats.plastic(TIX_LEGO.LIME),
  );
  napkinBox.position.set(0.74, 0.88, 0.54);
  tent.add(napkinBox);

  // Friendly LEGO tenant vendor behind the serving table
  const vendor = buildLegoMinifig(
    tracker,
    mats,
    faceTex,
    idx % 2 === 0 ? TIX_LEGO.PURPLE_BRIGHT : TIX_LEGO.DEEP,
    TIX_LEGO.OBSIDIAN,
    'cap',
    TIX_LEGO.LIME,
  );
  vendor.group.position.set(0.08, 0.05, -0.18);
  vendor.group.rotation.y = 0.08;
  tent.add(vendor.group);

  // Invisible hit proxy for instant direct 3D clicking on any F&B tent
  const hitProxy = new THREE.Mesh(
    tracker.trackGeo(new THREE.BoxGeometry(2.55, 2.75, 2.55)),
    tracker.trackMat(new THREE.MeshBasicMaterial({ visible: false })),
  );
  hitProxy.position.set(0, 1.38, 0);
  hitProxy.userData.fnbTenant = spec;
  tent.add(hitProxy);
  tent.userData.fnbHitProxy = hitProxy;

  return tent;
}

/**
 * Places 6 neatly organized purple pop-up F&B tenant tents (3 West + 3 East)
 * across EVERY venue with clean patio mats and zero overlap against plots/walkways.
 */
export function addSixPurpleFnbTenants(
  worldGroup: THREE.Group,
  tracker: ResourceTracker,
  mats: LegoMaterialBank,
  obstacles: ObstacleRegistry,
  faceTex: THREE.CanvasTexture,
  maxAnisotropy: number,
  groundY = 0.42,
): THREE.Object3D[] {
  // Sleek symmetrical dining patio strips beneath the West (3) & East (3) F&B courts
  [-8.4, 8.4].forEach((cx) => {
    mats.addContactShadow(worldGroup, cx, groundY, 10.8, 8.9, 3.05, 0.42);
    addLegoBrick(worldGroup, tracker, mats, cx, groundY, 10.8, 8.4, 0.05, 2.65, TIX_LEGO.DEEP, {
      castShadow: false,
    });
    addLegoBrick(
      worldGroup,
      tracker,
      mats,
      cx,
      groundY + 0.05,
      10.8,
      8.1,
      0.03,
      2.38,
      TIX_LEGO.LAVENDER,
      { castShadow: false },
    );
    obstacles.addBox(cx, 10.8, 8.25, 2.5, 0.2, 3.9);
  });

  const hitTargets: THREE.Object3D[] = [];
  FNB_TENANTS.forEach((spec, idx) => {
    const tent = buildSinglePurpleFnbTent(spec, tracker, mats, faceTex, maxAnisotropy, idx);
    tent.position.set(spec.x, groundY + 0.08, spec.z);
    worldGroup.add(tent);
    if (tent.userData.fnbHitProxy instanceof THREE.Object3D) {
      hitTargets.push(tent.userData.fnbHitProxy);
    }
  });
  return hitTargets;
}

/**
 * Populates the surrounding perimeter outside every venue so NO venue feels empty:
 * - Nature biomes (forest, mountain, beach): dense rings of instanced LEGO trees, bushes,
 *   plants, rocks & coastal greenery.
 * - Urban venues (stadium, indoor): full 360° LEGO cityscape of varied skyscrapers,
 *   apartments, street trees & manicured green planters.
 */
export function populateVenueSurroundings(
  worldGroup: THREE.Group,
  biomeId: BiomeId,
  tracker: ResourceTracker,
  mats: LegoMaterialBank,
  rand: () => number,
  obstacles?: ObstacleRegistry,
): void {
  const outerGroundY = -1.52; // Exact top surface of horizonPlate ocean cylinder (ZERO floating!)
  const dummy = new THREE.Object3D();
  const colTmp = new THREE.Color();

  const isUrban = biomeId === 'stadium' || biomeId === 'indoor';
  const isBeach = biomeId === 'beach';

  if (isUrban) {
    // -----------------------------------------------------------------------
    // URBAN SKYLINE: 30 Modular LEGO City Buildings + Street Trees & Hedges!
    // -----------------------------------------------------------------------
    const placedBldgs: Array<[number, number, number]> = [];
    const bldgPalette = [
      TIX_LEGO.WHITE,
      TIX_LEGO.LAVENDER,
      TIX_LEGO.PURPLE,
      TIX_LEGO.INDIGO,
      TIX_LEGO.DEEP,
      TIX_LEGO.LIGHT_GRAY,
      TIX_LEGO.MID_GRAY,
    ];
    const trimPalette = [TIX_LEGO.LIME, TIX_LEGO.PURPLE_BRIGHT, TIX_LEGO.SKY_CYAN, TIX_LEGO.WHITE];

    const ringSpecs = [
      { count: 16, rMin: 32.5, rMax: 42.5, hMin: 6.5, hMax: 13.0 },
      { count: 18, rMin: 46.0, rMax: 61.0, hMin: 10.5, hMax: 21.0 },
    ];

    for (const ring of ringSpecs) {
      for (let i = 0; i < ring.count; i++) {
        const ang = (i / ring.count) * Math.PI * 2 + (rand() - 0.5) * 0.16;
        // Keep slight sightline breathing right in front of the South-East isometric camera corner
        const dist = ring.rMin + rand() * (ring.rMax - ring.rMin);
        const bx = Math.cos(ang) * dist;
        const bz = Math.sin(ang) * dist;

        // Avoid overlapping stadium stands & inner baseplate
        if (Math.abs(bx) < 28.5 && Math.abs(bz) < 24.5) continue;
        if (biomeId === 'stadium' && dist < 35.5 && Math.sin(ang) < 0.25) continue;
        // Keep immediate front-right camera foreground slightly lower so it never blocks the arena
        const isFrontCamSector = bx > 14 && bz > 20 && dist < 44;
        if (isFrontCamSector) continue;

        const bw = 4.2 + rand() * 3.0;
        const bd = 3.8 + rand() * 2.8;
        const rad = Math.max(bw, bd) * 0.72;
        if (placedBldgs.some(([px, pz, pr]) => Math.hypot(px - bx, pz - bz) < pr + rad + 2.4)) {
          continue;
        }
        placedBldgs.push([bx, bz, rad]);

        const bh = ring.hMin + rand() * (ring.hMax - ring.hMin);
        const floors = Math.max(3, Math.round(bh / 1.7));
        const totalH = floors * 1.7;
        const bodyCol = bldgPalette[(i + Math.floor(rand() * 3)) % bldgPalette.length];
        const stripeCol =
          bodyCol === TIX_LEGO.PURPLE || bodyCol === TIX_LEGO.DEEP
            ? TIX_LEGO.LAVENDER
            : TIX_LEGO.PURPLE;
        const roofTrim = trimPalette[i % trimPalette.length];

        const bldg = new THREE.Group();
        // Ground sidewalk podium
        addLegoBrick(bldg, tracker, mats, 0, 0, 0, bw + 1.4, 0.35, bd + 1.4, TIX_LEGO.DARK_GRAY, {
          castShadow: false,
        });
        // Main tower shaft
        addLegoBrick(bldg, tracker, mats, 0, 0.35, 0, bw, totalH, bd, bodyCol, {
          castShadow: false,
        });
        // Mid-height architectural band
        addLegoBrick(
          bldg,
          tracker,
          mats,
          0,
          0.35 + Math.floor(floors * 0.5) * 1.7,
          0,
          bw + 0.18,
          0.42,
          bd + 0.18,
          stripeCol,
          { castShadow: false },
        );
        // Roof parapet + penthouse block
        addLegoBrick(bldg, tracker, mats, 0, 0.35 + totalH, 0, bw + 0.24, 0.38, bd + 0.24, roofTrim, {
          castShadow: false,
        });
        if (floors >= 6) {
          addLegoBrick(
            bldg,
            tracker,
            mats,
            0,
            0.73 + totalH,
            0,
            bw * 0.58,
            1.45,
            bd * 0.58,
            TIX_LEGO.DEEP,
            { castShadow: false },
          );
        }

        // Illuminated window strips facing inward toward the venue
        const winCol = i % 3 === 0 ? TIX_LEGO.SUN_GOLD : TIX_LEGO.SKY_CYAN;
        for (let f = 0; f < floors; f++) {
          const wy = 0.8 + f * 1.7;
          addLegoBrick(bldg, tracker, mats, 0, wy, bd / 2 + 0.05, bw * 0.72, 0.68, 0.08, winCol, {
            castShadow: false,
            emissive: winCol,
            emissiveIntensity: 0.35,
          });
        }

        bldg.position.set(bx, outerGroundY, bz);
        bldg.lookAt(0, outerGroundY, 0);
        worldGroup.add(bldg);
        if (obstacles && Math.hypot(bx, bz) <= 55) {
          obstacles.addCircle(
            bx,
            bz,
            Math.max(bw, bd) * 0.68,
            outerGroundY + totalH + (floors >= 6 ? 2.4 : 1.0),
            outerGroundY - 2,
          );
        }
      }
    }

    // Instanced Urban Boulevard Oak Trees + Solid Voxel Planter Islets weaving around the city!
    const urbanTreeCount = 86;
    const urbanTreeBaseInst = new THREE.InstancedMesh(
      tracker.trackGeo(new THREE.BoxGeometry(2.05, 0.56, 2.05)),
      mats.plastic(TIX_LEGO.TERRACOTTA_DARK, { surface: 'rock' }),
      urbanTreeCount,
    );
    const trunkInst = new THREE.InstancedMesh(
      tracker.trackGeo(new THREE.CylinderGeometry(0.24, 0.3, 1.85, 7)),
      mats.plastic(TIX_LEGO.WOOD_WARM),
      urbanTreeCount,
    );
    const canopyLowInst = new THREE.InstancedMesh(
      tracker.trackGeo(new THREE.BoxGeometry(2.35, 1.25, 2.35)),
      mats.plastic(0xffffff),
      urbanTreeCount,
    );
    const canopyTopInst = new THREE.InstancedMesh(
      tracker.trackGeo(new THREE.BoxGeometry(1.55, 0.9, 1.55)),
      mats.plastic(0xffffff),
      urbanTreeCount,
    );

    const urbanTreeColors = [TIX_LEGO.GRASS_BRIGHT, TIX_LEGO.GRASS_FRESH, TIX_LEGO.LIME_MID];
    let uTrees = 0;
    for (let tries = 0; tries < 500 && uTrees < urbanTreeCount; tries++) {
      const ang = rand() * Math.PI * 2;
      const dist = 28.5 + rand() * 34;
      const tx = Math.cos(ang) * dist;
      const tz = Math.sin(ang) * dist;
      if (Math.abs(tx) < 27.6 && Math.abs(tz) < 23.6) continue;
      if (placedBldgs.some(([px, pz, pr]) => Math.hypot(px - tx, pz - tz) < pr + 2.3)) continue;

      const sc = 0.85 + rand() * 0.55;
      const rot = rand() * Math.PI * 2;

      dummy.position.set(tx, outerGroundY + 0.24, tz);
      dummy.rotation.set(0, rot, 0);
      dummy.scale.set(sc, 1, sc);
      dummy.updateMatrix();
      urbanTreeBaseInst.setMatrixAt(uTrees, dummy.matrix);

      dummy.position.set(tx, outerGroundY + 0.5 + 0.92 * sc, tz);
      dummy.rotation.set(0, rot, 0);
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(uTrees, dummy.matrix);

      dummy.position.set(tx, outerGroundY + 0.5 + 2.25 * sc, tz);
      dummy.updateMatrix();
      canopyLowInst.setMatrixAt(uTrees, dummy.matrix);
      colTmp.setHex(urbanTreeColors[uTrees % urbanTreeColors.length]);
      canopyLowInst.setColorAt(uTrees, colTmp);

      dummy.position.set(tx, outerGroundY + 0.5 + 3.15 * sc, tz);
      dummy.updateMatrix();
      canopyTopInst.setMatrixAt(uTrees, dummy.matrix);
      colTmp.setHex(urbanTreeColors[(uTrees + 1) % urbanTreeColors.length]);
      canopyTopInst.setColorAt(uTrees, colTmp);

      if (obstacles && dist <= 48) {
        obstacles.addCircle(tx, tz, 1.45 * sc, outerGroundY + 4.3 * sc, outerGroundY - 2);
      }
      uTrees++;
    }
    urbanTreeBaseInst.count = uTrees;
    trunkInst.count = uTrees;
    canopyLowInst.count = uTrees;
    canopyTopInst.count = uTrees;
    urbanTreeBaseInst.instanceMatrix.needsUpdate = true;
    trunkInst.instanceMatrix.needsUpdate = true;
    canopyLowInst.instanceMatrix.needsUpdate = true;
    canopyTopInst.instanceMatrix.needsUpdate = true;
    if (canopyLowInst.instanceColor) canopyLowInst.instanceColor.needsUpdate = true;
    if (canopyTopInst.instanceColor) canopyTopInst.instanceColor.needsUpdate = true;
    worldGroup.add(urbanTreeBaseInst, trunkInst, canopyLowInst, canopyTopInst);

    // Manicured Urban Hedges & Shrubs around avenues
    const hedgeCount = 130;
    const hedgeInst = new THREE.InstancedMesh(
      tracker.trackGeo(new THREE.BoxGeometry(1.45, 0.82, 0.95)),
      mats.plastic(0xffffff),
      hedgeCount,
    );
    let uHedges = 0;
    for (let tries = 0; tries < 500 && uHedges < hedgeCount; tries++) {
      const ang = rand() * Math.PI * 2;
      const dist = 27.8 + rand() * 32;
      const hx = Math.cos(ang) * dist;
      const hz = Math.sin(ang) * dist;
      if (Math.abs(hx) < 27.2 && Math.abs(hz) < 23.2) continue;
      if (placedBldgs.some(([px, pz, pr]) => Math.hypot(px - hx, pz - hz) < pr + 1.4)) continue;

      const sc = 0.8 + rand() * 0.65;
      dummy.position.set(hx, outerGroundY + 0.41 * sc, hz);
      dummy.rotation.set(0, ang + Math.PI / 2, 0);
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      hedgeInst.setMatrixAt(uHedges, dummy.matrix);
      colTmp.setHex(uHedges % 3 === 0 ? TIX_LEGO.GRASS_BRIGHT : TIX_LEGO.GRASS_FRESH);
      hedgeInst.setColorAt(uHedges, colTmp);
      uHedges++;
    }
    hedgeInst.count = uHedges;
    hedgeInst.instanceMatrix.needsUpdate = true;
    if (hedgeInst.instanceColor) hedgeInst.instanceColor.needsUpdate = true;
    worldGroup.add(hedgeInst);
    return;
  }

  // -------------------------------------------------------------------------
  // NATURE BIOMES (Forest, Mountain, Beach): Dense Lush Trees, Plants & Rocks
  // -------------------------------------------------------------------------
  if (isBeach) {
    // Strictly non-overlapping raised sandy coastal dune islets framing the North, West, and East shores
    const duneCoords: Array<[number, number, number, number, number]> = [
      [-37, -14, 11.5, 1.45, 16],
      [-37, 7, 11.0, 1.15, 14],
      [37, -13, 11.5, 1.5, 16],
      [37, 8, 11.0, 1.2, 14],
      [-15.5, -31.5, 18.5, 1.65, 10.5],
      [15.5, -31.5, 18.5, 1.78, 10.5],
      [0, -44.5, 34, 2.2, 10.5],
    ];
    for (const [dx, dz, dw, dh, dd] of duneCoords) {
      addLegoBrick(worldGroup, tracker, mats, dx, outerGroundY - 0.06, dz, dw, dh, dd, TIX_LEGO.SAND_WARM, {
        castShadow: false,
        surface: 'sand',
      });
    }

    // 78 Coastal LEGO Palm Trees + Lush Tropical Bushes on surrounding sandy dunes
    const palmCount = 78;
    const palmTrunkInst = new THREE.InstancedMesh(
      tracker.trackGeo(new THREE.CylinderGeometry(0.18, 0.28, 4.4, 7)),
      mats.plastic(TIX_LEGO.WOOD_LIGHT),
      palmCount,
    );
    const frondAInst = new THREE.InstancedMesh(
      tracker.trackGeo(new THREE.BoxGeometry(3.2, 0.28, 0.72)),
      mats.plastic(TIX_LEGO.GRASS_BRIGHT),
      palmCount,
    );
    const frondBInst = new THREE.InstancedMesh(
      tracker.trackGeo(new THREE.BoxGeometry(0.72, 0.28, 3.2)),
      mats.plastic(TIX_LEGO.LIME_MID),
      palmCount,
    );

    let pPlaced = 0;
    for (let tries = 0; tries < 550 && pPlaced < palmCount; tries++) {
      const ang = Math.PI * 0.96 + rand() * (Math.PI * 1.16); // North/West/East coastal arc
      const dist = 27.5 + rand() * 24;
      const px = Math.cos(ang) * dist;
      const pz = Math.sin(ang) * dist;
      if (pz > 16.5) continue;
      if (Math.abs(px) < 26.8 && Math.abs(pz) < 22.8) continue;

      const sc = 0.85 + rand() * 0.55;
      const baseY = outerGroundY + 1.15;
      const lean = (rand() - 0.5) * 0.16;
      const rot = rand() * Math.PI * 2;

      dummy.position.set(px, baseY + 2.1 * sc, pz);
      dummy.rotation.set(lean, rot, -lean);
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      palmTrunkInst.setMatrixAt(pPlaced, dummy.matrix);

      dummy.position.set(px, baseY + 4.35 * sc, pz);
      dummy.rotation.set(0.08, rot, 0);
      dummy.updateMatrix();
      frondAInst.setMatrixAt(pPlaced, dummy.matrix);

      dummy.rotation.set(0, rot + 0.18, 0.08);
      dummy.updateMatrix();
      frondBInst.setMatrixAt(pPlaced, dummy.matrix);

      if (obstacles && dist <= 48) {
        obstacles.addCircle(px, pz, 1.55 * sc, outerGroundY + 6.0 * sc, outerGroundY - 2);
      }
      pPlaced++;
    }
    palmTrunkInst.count = pPlaced;
    frondAInst.count = pPlaced;
    frondBInst.count = pPlaced;
    palmTrunkInst.instanceMatrix.needsUpdate = true;
    frondAInst.instanceMatrix.needsUpdate = true;
    frondBInst.instanceMatrix.needsUpdate = true;
    worldGroup.add(palmTrunkInst, frondAInst, frondBInst);
  } else {
    // -----------------------------------------------------------------------
    // FOREST & MOUNTAIN: Dense 360° Woodland Ring anchored on solid earthy-moss voxel islets!
    // -----------------------------------------------------------------------
    const pineCount = biomeId === 'forest' ? 165 : 145;
    const pineIsletInst = new THREE.InstancedMesh(
      tracker.trackGeo(new THREE.BoxGeometry(2.15, 0.62, 2.15)),
      mats.plastic(TIX_LEGO.TERRACOTTA_DARK, { surface: 'rock' }),
      pineCount,
    );
    const pineMossInst = new THREE.InstancedMesh(
      tracker.trackGeo(new THREE.BoxGeometry(2.22, 0.16, 2.22)),
      mats.plastic(TIX_LEGO.LEAF_DEEP, { surface: 'grass' }),
      pineCount,
    );
    const pineTrunkInst = new THREE.InstancedMesh(
      tracker.trackGeo(new THREE.CylinderGeometry(0.24, 0.32, 1.5, 7)),
      mats.plastic(TIX_LEGO.WOOD_WARM),
      pineCount,
    );
    const pineTier1Inst = new THREE.InstancedMesh(
      tracker.trackGeo(new THREE.CylinderGeometry(0.95, 1.48, 1.25, 7)),
      mats.plastic(0xffffff),
      pineCount,
    );
    const pineTier2Inst = new THREE.InstancedMesh(
      tracker.trackGeo(new THREE.CylinderGeometry(0.62, 1.12, 1.15, 7)),
      mats.plastic(0xffffff),
      pineCount,
    );
    const pineTier3Inst = new THREE.InstancedMesh(
      tracker.trackGeo(new THREE.CylinderGeometry(0.16, 0.72, 1.05, 7)),
      mats.plastic(0xffffff),
      pineCount,
    );

    const pinePalette = [
      TIX_LEGO.PINE_DEEP,
      TIX_LEGO.PINE_TEAL,
      TIX_LEGO.GRASS_DARK,
      TIX_LEGO.GRASS_BRIGHT,
    ];

    let placedPines = 0;
    for (let tries = 0; tries < 950 && placedPines < pineCount; tries++) {
      const ang = rand() * Math.PI * 2;
      const dist = 30.5 + rand() * 36.0;
      const px = Math.cos(ang) * dist;
      const pz = Math.sin(ang) * dist;
      if (Math.abs(px) < 29.8 && Math.abs(pz) < 25.8) continue;
      // Keep mountain peaks clear of outer trees
      if (biomeId === 'mountain' && pz < -22 && dist < 39) continue;
      if (biomeId === 'mountain' && Math.abs(px) > 27 && Math.abs(px) < 40 && pz > -16 && pz < -2) continue;

      const sc = 0.85 + rand() * 0.85;
      const rot = rand() * Math.PI * 2;
      const colHex = pinePalette[placedPines % pinePalette.length];
      const isletTopY = outerGroundY + 0.62;

      dummy.position.set(px, outerGroundY + 0.28, pz);
      dummy.rotation.set(0, rot, 0);
      dummy.scale.set(sc * 0.95, 1, sc * 0.95);
      dummy.updateMatrix();
      pineIsletInst.setMatrixAt(placedPines, dummy.matrix);

      dummy.position.set(px, isletTopY + 0.06, pz);
      dummy.updateMatrix();
      pineMossInst.setMatrixAt(placedPines, dummy.matrix);

      dummy.position.set(px, isletTopY + 0.14 + 0.75 * sc, pz);
      dummy.rotation.set(0, rot, 0);
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      pineTrunkInst.setMatrixAt(placedPines, dummy.matrix);

      dummy.position.set(px, isletTopY + 0.14 + 1.85 * sc, pz);
      dummy.updateMatrix();
      pineTier1Inst.setMatrixAt(placedPines, dummy.matrix);
      colTmp.setHex(colHex);
      pineTier1Inst.setColorAt(placedPines, colTmp);

      dummy.position.set(px, isletTopY + 0.14 + 2.85 * sc, pz);
      dummy.updateMatrix();
      pineTier2Inst.setMatrixAt(placedPines, dummy.matrix);
      pineTier2Inst.setColorAt(placedPines, colTmp);

      dummy.position.set(px, isletTopY + 0.14 + 3.75 * sc, pz);
      dummy.updateMatrix();
      pineTier3Inst.setMatrixAt(placedPines, dummy.matrix);
      colTmp.setHex(colHex);
      pineTier3Inst.setColorAt(placedPines, colTmp);

      if (obstacles && dist <= 50) {
        obstacles.addCircle(px, pz, 1.5 * sc, outerGroundY + 5.2 * sc, outerGroundY - 2);
      }
      placedPines++;
    }
    pineIsletInst.count = placedPines;
    pineMossInst.count = placedPines;
    pineTrunkInst.count = placedPines;
    pineTier1Inst.count = placedPines;
    pineTier2Inst.count = placedPines;
    pineTier3Inst.count = placedPines;
    pineIsletInst.instanceMatrix.needsUpdate = true;
    pineMossInst.instanceMatrix.needsUpdate = true;
    pineTrunkInst.instanceMatrix.needsUpdate = true;
    pineTier1Inst.instanceMatrix.needsUpdate = true;
    pineTier2Inst.instanceMatrix.needsUpdate = true;
    pineTier3Inst.instanceMatrix.needsUpdate = true;
    if (pineTier1Inst.instanceColor) pineTier1Inst.instanceColor.needsUpdate = true;
    if (pineTier2Inst.instanceColor) pineTier2Inst.instanceColor.needsUpdate = true;
    if (pineTier3Inst.instanceColor) pineTier3Inst.instanceColor.needsUpdate = true;
    worldGroup.add(pineIsletInst, pineMossInst, pineTrunkInst, pineTier1Inst, pineTier2Inst, pineTier3Inst);

    // Broadleaf Oak Trees mixed into outer woodland anchored on solid earthy islets
    const oakCount = 65;
    const oakIsletInst = new THREE.InstancedMesh(
      tracker.trackGeo(new THREE.BoxGeometry(2.1, 0.58, 2.1)),
      mats.plastic(TIX_LEGO.BARK_RICH, { surface: 'rock' }),
      oakCount,
    );
    const oakTrunkInst = new THREE.InstancedMesh(
      tracker.trackGeo(new THREE.CylinderGeometry(0.24, 0.3, 1.8, 7)),
      mats.plastic(TIX_LEGO.WOOD_WARM),
      oakCount,
    );
    const oakCanopyInst = new THREE.InstancedMesh(
      tracker.trackGeo(new THREE.BoxGeometry(2.5, 1.55, 2.5)),
      mats.plastic(0xffffff),
      oakCount,
    );
    let placedOaks = 0;
    for (let tries = 0; tries < 450 && placedOaks < oakCount; tries++) {
      const ang = rand() * Math.PI * 2;
      const dist = 31.0 + rand() * 34.0;
      const ox = Math.cos(ang) * dist;
      const oz = Math.sin(ang) * dist;
      if (Math.abs(ox) < 30.0 && Math.abs(oz) < 26.0) continue;
      if (biomeId === 'mountain' && oz < -22 && dist < 39) continue;

      const sc = 0.8 + rand() * 0.65;
      const rot = rand() * Math.PI * 2;

      dummy.position.set(ox, outerGroundY + 0.26, oz);
      dummy.rotation.set(0, rot, 0);
      dummy.scale.set(sc * 0.95, 1, sc * 0.95);
      dummy.updateMatrix();
      oakIsletInst.setMatrixAt(placedOaks, dummy.matrix);

      dummy.position.set(ox, outerGroundY + 0.55 + 0.9 * sc, oz);
      dummy.rotation.set(0, rot, 0);
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      oakTrunkInst.setMatrixAt(placedOaks, dummy.matrix);

      dummy.position.set(ox, outerGroundY + 0.55 + 2.3 * sc, oz);
      dummy.updateMatrix();
      oakCanopyInst.setMatrixAt(placedOaks, dummy.matrix);
      colTmp.setHex(placedOaks % 2 === 0 ? TIX_LEGO.GRASS_BRIGHT : TIX_LEGO.LIME_MID);
      oakCanopyInst.setColorAt(placedOaks, colTmp);
      if (obstacles && dist <= 50) {
        obstacles.addCircle(ox, oz, 1.5 * sc, outerGroundY + 4.2 * sc, outerGroundY - 2);
      }
      placedOaks++;
    }
    oakIsletInst.count = placedOaks;
    oakTrunkInst.count = placedOaks;
    oakCanopyInst.count = placedOaks;
    oakIsletInst.instanceMatrix.needsUpdate = true;
    oakTrunkInst.instanceMatrix.needsUpdate = true;
    oakCanopyInst.instanceMatrix.needsUpdate = true;
    if (oakCanopyInst.instanceColor) oakCanopyInst.instanceColor.needsUpdate = true;
    worldGroup.add(oakIsletInst, oakTrunkInst, oakCanopyInst);
  }

  // Lush Outer Undergrowth: Flowering Bushes, Ferns & Earthy Brown Boulders surrounding nature biomes
  const shrubCount = isBeach ? 95 : 185;
  const shrubInst = new THREE.InstancedMesh(
    tracker.trackGeo(new THREE.BoxGeometry(1.15, 0.72, 1.15)),
    mats.plastic(0xffffff),
    shrubCount,
  );
  const rockCount = 55;
  const rockInst = new THREE.InstancedMesh(
    tracker.trackGeo(new THREE.DodecahedronGeometry(0.95, 0)),
    mats.plastic(TIX_LEGO.TERRACOTTA_DARK, { surface: 'rock' }),
    rockCount,
  );

  const shrubCols = [
    TIX_LEGO.GRASS_BRIGHT,
    TIX_LEGO.GRASS_FRESH,
    TIX_LEGO.PINE_TEAL,
    TIX_LEGO.LIME_MID,
  ];
  let sPlaced = 0;
  for (let tries = 0; tries < 750 && sPlaced < shrubCount; tries++) {
    const ang = isBeach ? Math.PI * 0.96 + rand() * (Math.PI * 1.16) : rand() * Math.PI * 2;
    const dist = 27.2 + rand() * (isBeach ? 23 : 36);
    const sx = Math.cos(ang) * dist;
    const sz = Math.sin(ang) * dist;
    if (isBeach && sz > 16.5) continue;
    if (Math.abs(sx) < 26.8 && Math.abs(sz) < 22.8) continue;

    const sc = 0.7 + rand() * 0.9;
    const baseY = isBeach ? outerGroundY + 1.1 : outerGroundY;
    dummy.position.set(sx, baseY + 0.34 * sc, sz);
    dummy.rotation.set(0, rand() * Math.PI, 0);
    dummy.scale.set(sc, sc * (0.75 + rand() * 0.45), sc);
    dummy.updateMatrix();
    shrubInst.setMatrixAt(sPlaced, dummy.matrix);
    colTmp.setHex(shrubCols[sPlaced % shrubCols.length]);
    shrubInst.setColorAt(sPlaced, colTmp);
    sPlaced++;
  }
  shrubInst.count = sPlaced;
  shrubInst.instanceMatrix.needsUpdate = true;
  if (shrubInst.instanceColor) shrubInst.instanceColor.needsUpdate = true;
  worldGroup.add(shrubInst);

  let rPlaced = 0;
  for (let tries = 0; tries < 280 && rPlaced < rockCount; tries++) {
    const ang = isBeach ? Math.PI * 0.96 + rand() * (Math.PI * 1.16) : rand() * Math.PI * 2;
    const dist = 27.8 + rand() * (isBeach ? 22 : 34);
    const rx = Math.cos(ang) * dist;
    const rz = Math.sin(ang) * dist;
    if (isBeach && rz > 17.5) continue;
    if (Math.abs(rx) < 26.8 && Math.abs(rz) < 22.8) continue;

    const sc = 0.65 + rand() * 1.05;
    const baseY = isBeach ? outerGroundY + 1.0 : outerGroundY;
    dummy.position.set(rx, baseY + 0.42 * sc, rz);
    dummy.rotation.set(rand() * 0.5, rand() * Math.PI * 2, rand() * 0.5);
    dummy.scale.set(sc * 1.25, sc * 0.72, sc);
    dummy.updateMatrix();
    rockInst.setMatrixAt(rPlaced, dummy.matrix);
    rPlaced++;
  }
  rockInst.count = rPlaced;
  rockInst.instanceMatrix.needsUpdate = true;
  worldGroup.add(rockInst);
}
