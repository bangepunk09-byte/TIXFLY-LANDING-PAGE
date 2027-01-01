import * as THREE from 'three';
import { buildIstoraStageLightingTemplate } from './concertLightingTemplate';
import type { StageLayoutStyle, ZoneSelection3D } from './Seatmap3DPovViewer';
import { createStandardSpectatorMeshes } from './spectatorModel3D';
import { createBrandedStageScreenTexture } from './stageScreenLogo';

export const ISTORA_DIMS = {
  courtHalfW: 17.5,
  courtHalfD: 23.5,
  tribuneDepth: 13.5,
  outerHalfW: 31.0,
  outerHalfD: 37.0,
  wallH: 1.15,
  tiers: 13,
  topY: 6.95,
  stageH: 1.2,
};

export interface IstoraCrowdController {
  bodyMesh: THREE.InstancedMesh;
  headMesh: THREE.InstancedMesh;
  seatMesh: THREE.InstancedMesh;
  spectatorCount: number;
  seatCount: number;
  setCrowdVisible: (visible: boolean) => void;
  animateCrowd: (elapsedSec: number) => void;
}

const _dummy = new THREE.Object3D();
const _tmpColor = new THREE.Color();

/** Procedural linear AO + concrete micro-grain map so risers & corners get real crease depth */
function createCreaseAoTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Subtle vertical ambient occlusion: darker near bottom crease & top edge contact
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#c6c6c6');
    grad.addColorStop(0.14, '#ffffff');
    grad.addColorStop(0.84, '#f2f2f2');
    grad.addColorStop(1, '#787878');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);

    // Subtle horizontal edge darkening
    const sideGrad = ctx.createLinearGradient(0, 0, 256, 0);
    sideGrad.addColorStop(0, 'rgba(0,0,0,0.22)');
    sideGrad.addColorStop(0.08, 'rgba(0,0,0,0)');
    sideGrad.addColorStop(0.92, 'rgba(0,0,0,0)');
    sideGrad.addColorStop(1, 'rgba(0,0,0,0.22)');
    ctx.fillStyle = sideGrad;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  return tex;
}

/** Soft contact shadow texture to ground stages, catwalks, & court seating onto the dark floor */
function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 256, 256);
    const grad = ctx.createRadialGradient(128, 128, 36, 128, 128, 128);
    grad.addColorStop(0, 'rgba(0,0,0,0.88)');
    grad.addColorStop(0.55, 'rgba(0,0,0,0.52)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}


/** Lightweight merged 2-part stadium chair geometry (seat pan + backrest, ~24 triangles) */
function createChairGeometry(): THREE.BufferGeometry {
  const parts: number[] = [];
  const normals: number[] = [];

  const pushBox = (
    cx: number,
    cy: number,
    cz: number,
    sx: number,
    sy: number,
    sz: number,
  ) => {
    const b = new THREE.BoxGeometry(sx, sy, sz);
    const nonIdx = b.toNonIndexed();
    const pos = nonIdx.attributes.position;
    const norm = nonIdx.attributes.normal;
    for (let i = 0; i < pos.count; i++) {
      parts.push(pos.getX(i) + cx, pos.getY(i) + cy, pos.getZ(i) + cz);
      normals.push(norm.getX(i), norm.getY(i), norm.getZ(i));
    }
    nonIdx.dispose();
    b.dispose();
  };

  pushBox(0, 0.2, 0.04, 0.44, 0.065, 0.36);
  pushBox(0, 0.4, -0.15, 0.44, 0.38, 0.065);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(parts, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.computeBoundingSphere();
  return geo;
}

/** Returns exact spectator-eye-level POV pose inside Istora stands or court floor seats */
export function istoraZoneWorldPose(
  zone: ZoneSelection3D,
  stageStyle: StageLayoutStyle,
): { pos: THREE.Vector3; look: THREE.Vector3; surfaceY: number; distanceMeters: number } | null {
  const isCenter = stageStyle === 'center';
  const stageZ = isCenter ? 0 : -16.8;
  const stageH = ISTORA_DIMS.stageH;
  // Aim directly at performer chest/stage height so floor deck, performers, AND overhead lights frame cleanly!
  const targetY = stageH + 1.38;

  const makeResult = (x: number, surfaceY: number, z: number, eyeH = 1.32) => {
    const pos = new THREE.Vector3(x, surfaceY + eyeH, z);
    const look = new THREE.Vector3(0, targetY, stageZ);
    const distanceMeters = Math.max(6, Math.round(Math.hypot(x, z - stageZ)));
    return { pos, look, surfaceY, distanceMeters };
  };

  switch (zone.id) {
    // Permanent Istora architectural tribunes
    case 'ist-trib-n':
      return makeResult(0, 4.1, -29.2);
    case 'ist-trib-s':
      return makeResult(0, 4.1, 29.2);
    case 'ist-royal':
      return makeResult(-21.2, 4.5, 0);
    case 'ist-vip-wn':
      return makeResult(-22.8, 3.85, isCenter ? -10.5 : -7.8);
    case 'ist-vip-ws':
      return makeResult(-22.8, 3.85, 10.5);
    case 'ist-vip-w':
      return makeResult(-22.8, 3.85, 9.5);
    case 'ist-vip-en':
      return makeResult(22.8, 3.85, isCenter ? -9.5 : -6.2);
    case 'ist-vip-es':
      return makeResult(22.8, 3.85, 9.0);
    case 'ist-vip-e':
      return makeResult(22.8, 3.85, 6.5);
    case 'ist-corner-nw':
      return makeResult(-24.5, 4.2, -29.0);
    case 'ist-corner-ne':
      return makeResult(24.5, 4.2, -29.0);
    case 'ist-corner-sw':
      return makeResult(-24.5, 4.2, 29.0);
    case 'ist-corner-se':
      return makeResult(24.5, 4.2, 29.0);

    // Extra Court Seating in 360° Center Stage mode (mid-riser eye height sees stage surface + lights!)
    case 'ist-floor-n':
      return makeResult(0, 0.72, -14.2);
    case 'ist-floor-s':
      return makeResult(0, 0.72, 14.2);
    case 'ist-floor-w':
      return makeResult(-11.8, 0.68, 0);
    case 'ist-floor-e':
      return makeResult(11.8, 0.68, 0);

    // Extra Court Seating in Half Arena (End Stage / Catwalk) mode
    case 'ist-floor-fl':
    case 'ist-pit-l':
      return makeResult(-9.4, 0.48, -3.5, 1.42);
    case 'ist-floor-fr':
    case 'ist-pit-r':
      return makeResult(9.4, 0.48, -3.5, 1.42);
    case 'ist-floor-bl':
      return makeResult(-9.4, 0.72, 11.8);
    case 'ist-floor-br':
      return makeResult(9.4, 0.72, 11.8);
    case 'ist-ctrl':
      return makeResult(0, 0.85, 12.2, 1.58);
    default:
      return null;
  }
}

export function buildIstoraSenayan3D(params: {
  group: THREE.Group;
  stageStyle: StageLayoutStyle;
  courtSeating: boolean;
  unitBoxGeo: THREE.BufferGeometry;
  maxAniso: number;
  selectedZoneId: string;
  onTextureReady?: () => void;
}): IstoraCrowdController {
  const { group, stageStyle, courtSeating, maxAniso, onTextureReady } = params;
  const isCenter = stageStyle === 'center';
  const { courtHalfW, courtHalfD, tribuneDepth, outerHalfW, outerHalfD, wallH, tiers, topY, stageH } =
    ISTORA_DIMS;

  const stepRise = (topY - wallH) / tiers;
  const stepRun = tribuneDepth / tiers;

  // Dedicated box geometry with uv2 enabled for real procedural Ambient Occlusion creases!
  const aoBoxGeo = new THREE.BoxGeometry(1, 1, 1);
  aoBoxGeo.setAttribute('uv2', aoBoxGeo.attributes.uv);

  const creaseAoMap = createCreaseAoTexture();
  const contactShadowTex = createContactShadowTexture();

  // Matte-doff dark concrete & court materials so arena stays dark & non-reflective outside stage
  const matCourtFloor = new THREE.MeshStandardMaterial({
    color: 0x06050c,
    roughness: 0.96,
    metalness: 0.0,
  });
  const matConcrete = new THREE.MeshStandardMaterial({
    color: 0x131526,
    roughness: 0.92,
    metalness: 0.02,
    aoMap: creaseAoMap,
    aoMapIntensity: 0.85,
  });
  const matConcreteDark = new THREE.MeshStandardMaterial({
    color: 0x0a0b16,
    roughness: 0.94,
    metalness: 0.02,
    aoMap: creaseAoMap,
    aoMapIntensity: 0.9,
  });
  const matOuterWall = new THREE.MeshStandardMaterial({
    color: 0x070610,
    roughness: 0.95,
    metalness: 0.02,
    aoMap: creaseAoMap,
    aoMapIntensity: 0.8,
  });

  const matCornerRiser = new THREE.MeshStandardMaterial({
    color: 0x0c1021,
    roughness: 0.92,
    metalness: 0.02,
    aoMap: creaseAoMap,
    aoMapIntensity: 0.9,
  });
  const matCornerTread = new THREE.MeshStandardMaterial({
    color: 0x121830,
    roughness: 0.9,
    metalness: 0.02,
    aoMap: creaseAoMap,
    aoMapIntensity: 0.8,
  });
  const matWingNSRiser = new THREE.MeshStandardMaterial({
    color: 0x0b1220,
    roughness: 0.92,
    metalness: 0.02,
    aoMap: creaseAoMap,
    aoMapIntensity: 0.9,
  });
  const matWingNSTread = new THREE.MeshStandardMaterial({
    color: 0x111c30,
    roughness: 0.9,
    metalness: 0.02,
    aoMap: creaseAoMap,
    aoMapIntensity: 0.8,
  });
  const matVipRiser = new THREE.MeshStandardMaterial({
    color: 0x110d22,
    roughness: 0.92,
    metalness: 0.02,
    aoMap: creaseAoMap,
    aoMapIntensity: 0.9,
  });
  const matVipTread = new THREE.MeshStandardMaterial({
    color: 0x191333,
    roughness: 0.9,
    metalness: 0.02,
    aoMap: creaseAoMap,
    aoMapIntensity: 0.8,
  });
  const matPortalHood = new THREE.MeshStandardMaterial({
    color: 0x1b1738,
    roughness: 0.85,
    metalness: 0.05,
    aoMap: creaseAoMap,
    aoMapIntensity: 0.8,
  });
  const matRoyalBox = new THREE.MeshStandardMaterial({
    color: 0x1d122b,
    roughness: 0.88,
    metalness: 0.04,
    aoMap: creaseAoMap,
    aoMapIntensity: 0.85,
  });
  const matRoyalTrim = new THREE.MeshStandardMaterial({
    color: 0xa61562,
    emissive: 0x38051e,
    emissiveIntensity: 0.1,
    roughness: 0.78,
    metalness: 0.05,
  });
  const matBroadcast = new THREE.MeshStandardMaterial({
    color: 0x0b0b17,
    roughness: 0.94,
    metalness: 0.02,
  });
  const matBackstageDrape = new THREE.MeshStandardMaterial({
    color: 0x05040a,
    roughness: 0.98,
    metalness: 0.0,
  });

  // 1. Matte-Doff Black Arena Court Floor (no text, no glow)
  const courtMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(courtHalfW * 2 + 1.2, courtHalfD * 2 + 1.2),
    matCourtFloor,
  );
  courtMesh.rotation.x = -Math.PI / 2;
  courtMesh.position.y = 0.015;
  courtMesh.receiveShadow = true;
  group.add(courtMesh);

  // Subtle non-glowing dark court perimeter line
  const pThick = 0.14;
  const courtRimMat = new THREE.MeshBasicMaterial({
    color: 0x29214d,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
  });
  const cW = courtHalfW * 2 - 0.8;
  const cD = courtHalfD * 2 - 0.8;
  for (const [bw, bd, bx, bz] of [
    [cW, pThick, 0, -cD / 2],
    [cW, pThick, 0, cD / 2],
    [pThick, cD, -cW / 2, 0],
    [pThick, cD, cW / 2, 0],
  ]) {
    const bar = new THREE.Mesh(aoBoxGeo, courtRimMat);
    bar.scale.set(bw, 0.025, bd);
    bar.position.set(bx, 0.028, bz);
    group.add(bar);
  }

  // Deep dark outer base
  const outerBase = new THREE.Mesh(
    new THREE.PlaneGeometry(outerHalfW * 2 + 12, outerHalfD * 2 + 12),
    new THREE.MeshStandardMaterial({ color: 0x040309, roughness: 0.95, metalness: 0.0 }),
  );
  outerBase.rotation.x = -Math.PI / 2;
  outerBase.position.y = -0.02;
  group.add(outerBase);

  const addBoxBounds = (
    mat: THREE.Material,
    x0: number,
    x1: number,
    y0: number,
    y1: number,
    z0: number,
    z1: number,
  ) => {
    const w = Math.abs(x1 - x0);
    const h = Math.abs(y1 - y0);
    const d = Math.abs(z1 - z0);
    if (w < 0.02 || h < 0.02 || d < 0.02) return;
    const m = new THREE.Mesh(aoBoxGeo, mat);
    m.scale.set(w, h, d);
    m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    group.add(m);
  };

  const addContactShadow = (cx: number, cz: number, w: number, d: number, opacity = 0.72) => {
    const sh = new THREE.Mesh(
      new THREE.PlaneGeometry(w + 2.8, d + 2.8),
      new THREE.MeshBasicMaterial({
        map: contactShadowTex,
        transparent: true,
        opacity,
        depthWrite: false,
      }),
    );
    sh.rotation.x = -Math.PI / 2;
    sh.position.set(cx, 0.022, cz);
    sh.userData.noDofDepth = true;
    group.add(sh);
  };

  const seatTransforms: Array<{ x: number; y: number; z: number; yaw: number; colorHex: number }> =
    [];
  const crowdAnchors: Array<{
    x: number;
    y: number;
    z: number;
    yaw: number;
    phase: number;
  }> = [];

  let seed = 42197;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const pushSeatAndMaybePerson = (
    x: number,
    y: number,
    z: number,
    yaw: number,
    seatHex: number,
    fillRatio: number,
  ) => {
    seatTransforms.push({ x, y, z, yaw, colorHex: seatHex });
    if (rand() <= fillRatio) {
      crowdAnchors.push({
        x: x + Math.sin(yaw) * 0.055,
        y: y + 0.19,
        z: z + Math.cos(yaw) * 0.055,
        yaw,
        phase: rand() * Math.PI * 2,
      });
    }
  };

  // 2. Dark Concrete Court Retaining Wall & Outer Rim Shell
  const rimTop = topY + 0.72;
  const wallThick = 1.0;
  addBoxBounds(
    matOuterWall,
    -outerHalfW - wallThick,
    outerHalfW + wallThick,
    0,
    rimTop,
    -outerHalfD - wallThick,
    -outerHalfD,
  );
  addBoxBounds(
    matOuterWall,
    -outerHalfW - wallThick,
    outerHalfW + wallThick,
    0,
    rimTop,
    outerHalfD,
    outerHalfD + wallThick,
  );
  addBoxBounds(
    matOuterWall,
    -outerHalfW - wallThick,
    -outerHalfW,
    0,
    rimTop,
    -outerHalfD,
    outerHalfD,
  );
  addBoxBounds(
    matOuterWall,
    outerHalfW,
    outerHalfW + wallThick,
    0,
    rimTop,
    -outerHalfD,
    outerHalfD,
  );

  addBoxBounds(matConcreteDark, -courtHalfW, courtHalfW, 0, wallH, -courtHalfD - 0.35, -courtHalfD);
  addBoxBounds(matConcreteDark, -courtHalfW, courtHalfW, 0, wallH, courtHalfD, courtHalfD + 0.35);
  addBoxBounds(matConcreteDark, -courtHalfW - 0.35, -courtHalfW, 0, wallH, -courtHalfD, courtHalfD);
  addBoxBounds(matConcreteDark, courtHalfW, courtHalfW + 0.35, 0, wallH, -courtHalfD, courtHalfD);

  // 3. NORTH & SOUTH TRIBUNE WINGS
  const buildNorthSouthWing = (sideZ: -1 | 1, activeAudience: boolean) => {
    const yaw = sideZ === -1 ? 0 : Math.PI;
    const wingW = 24.4;
    const fillRatio = activeAudience ? 0.88 : 0;
    const riserMat = activeAudience ? matWingNSRiser : matConcreteDark;
    const treadMat = activeAudience ? matWingNSTread : matConcreteDark;

    for (let s = 0; s < tiers; s++) {
      const yBottom = wallH + s * stepRise;
      const yTop = yBottom + stepRise;
      const zInner = sideZ * (courtHalfD + s * stepRun);
      const zOuter = sideZ * (courtHalfD + (s + 1) * stepRun);
      const zMin = Math.min(zInner, zOuter);
      const zMax = Math.max(zInner, zOuter);

      addBoxBounds(riserMat, -wingW / 2, wingW / 2, 0, yTop - 0.08, zMin, zMax);
      addBoxBounds(treadMat, -wingW / 2, wingW / 2, yTop - 0.08, yTop, zMin, zMax);

      const zSeat = (zMin + zMax) * 0.5;
      for (let x = -wingW / 2 + 0.78; x <= wingW / 2 - 0.78; x += 0.9) {
        if (Math.abs(Math.abs(x) - 5.4) < 1.15) continue;
        if (s >= 4 && s <= 8 && Math.abs(Math.abs(x) - 5.4) < 1.55) continue;
        pushSeatAndMaybePerson(x, yTop, zSeat, yaw, activeAudience ? 0x25638f : 0x1e2238, fillRatio);
      }
    }

    for (const ax of [-5.4, 5.4]) {
      for (let s = 0; s < tiers; s++) {
        const yTop = wallH + (s + 1) * stepRise + 0.03;
        const z0 = sideZ * (courtHalfD + s * stepRun);
        const z1 = sideZ * (courtHalfD + (s + 1) * stepRun);
        addBoxBounds(
          matConcrete,
          ax - 0.72,
          ax + 0.72,
          yTop - 0.14,
          yTop,
          Math.min(z0, z1),
          Math.max(z0, z1),
        );
      }
      const hoodZ = sideZ * (courtHalfD + 6.2 * stepRun);
      addBoxBounds(
        matConcreteDark,
        ax - 1.1,
        ax + 1.1,
        wallH + 4.5 * stepRise,
        wallH + 8.0 * stepRise,
        hoodZ - 0.85,
        hoodZ + 0.85,
      );
    }
  };

  buildNorthSouthWing(-1, isCenter);
  buildNorthSouthWing(1, true);

  // 4. WEST & EAST VIP STANDS
  const buildWestEastWing = (sideX: -1 | 1) => {
    const yaw = sideX === -1 ? Math.PI / 2 : -Math.PI / 2;
    const wingD = 34.4;
    const activeHalfLimitZ = isCenter ? -999 : -11.5;

    for (let s = 0; s < tiers; s++) {
      const yTop = wallH + (s + 1) * stepRise;
      const xInner = sideX * (courtHalfW + s * stepRun);
      const xOuter = sideX * (courtHalfW + (s + 1) * stepRun);
      const xMin = Math.min(xInner, xOuter);
      const xMax = Math.max(xInner, xOuter);

      addBoxBounds(matVipRiser, xMin, xMax, 0, yTop - 0.08, -wingD / 2, wingD / 2);
      addBoxBounds(matVipTread, xMin, xMax, yTop - 0.08, yTop, -wingD / 2, wingD / 2);

      const xSeat = (xMin + xMax) * 0.5;
      for (let z = -wingD / 2 + 0.82; z <= wingD / 2 - 0.82; z += 0.9) {
        if (Math.abs(Math.abs(z) - 5.8) < 1.32) continue;
        if (Math.abs(Math.abs(z) - 13.6) < 1.15) continue;
        if (sideX === -1 && s >= 3 && s <= 10 && Math.abs(z) < 4.0) continue;

        const isAudience = z >= activeHalfLimitZ;
        pushSeatAndMaybePerson(
          xSeat,
          yTop,
          z,
          yaw,
          isAudience ? 0x3b2a7a : 0x1e2238,
          isAudience ? 0.9 : 0,
        );
      }
    }

    for (const az of [-13.6, -5.8, 5.8, 13.6]) {
      const aisleW = Math.abs(az) < 7 ? 0.88 : 0.72;
      for (let s = 0; s < tiers; s++) {
        const yTop = wallH + (s + 1) * stepRise + 0.03;
        const x0 = sideX * (courtHalfW + s * stepRun);
        const x1 = sideX * (courtHalfW + (s + 1) * stepRun);
        addBoxBounds(
          matConcrete,
          Math.min(x0, x1),
          Math.max(x0, x1),
          yTop - 0.14,
          yTop,
          az - aisleW,
          az + aisleW,
        );
      }
      const pX = sideX * (courtHalfW + 3.2 * stepRun);
      addBoxBounds(
        matConcreteDark,
        pX - 1.05,
        pX + 1.05,
        wallH + 1.5 * stepRise,
        wallH + 4.1 * stepRise,
        az - 0.7,
        az + 0.7,
      );
    }

    if (sideX === -1) {
      const rbX0 = -(courtHalfW + 3.5 * stepRun);
      const rbX1 = -(courtHalfW + 9.4 * stepRun);
      const rbBaseY = wallH + 4.2 * stepRise;
      const rbFloorY = rbBaseY + 1.15;
      addBoxBounds(matRoyalBox, rbX1, rbX0, rbBaseY - 0.4, rbFloorY, -3.5, 3.5);
      addBoxBounds(matRoyalTrim, rbX0 - 0.22, rbX0 + 0.06, rbFloorY, rbFloorY + 0.42, -3.5, 3.5);
      addBoxBounds(matRoyalTrim, rbX1, rbX0, rbFloorY, rbFloorY + 0.42, -3.5, -3.28);
      addBoxBounds(matRoyalTrim, rbX1, rbX0, rbFloorY, rbFloorY + 0.42, 3.28, 3.5);

      for (let r = 0; r < 2; r++) {
        const rx = rbX0 - 1.2 - r * 1.45;
        const ry = rbFloorY + r * 0.42;
        addBoxBounds(matRoyalBox, rx - 0.65, rx + 0.65, rbFloorY, ry, -3.1, 3.1);
        for (let rz = -2.4; rz <= 2.4; rz += 0.96) {
          pushSeatAndMaybePerson(rx, ry, rz, Math.PI / 2, 0xe11d84, 0.95);
        }
      }
    } else {
      addBoxBounds(matBroadcast, outerHalfW - 1.2, outerHalfW, topY, topY + 2.4, -24, 24);
    }
  };

  buildWestEastWing(-1);
  buildWestEastWing(1);

  // 5. FOUR STEPPED CORNER TRIBUNES + DIAGONAL STAIRS + PORTAL HOODS
  const corners: Array<{ sx: -1 | 1; sz: -1 | 1; active: boolean }> = [
    { sx: -1, sz: -1, active: isCenter },
    { sx: 1, sz: -1, active: isCenter },
    { sx: -1, sz: 1, active: true },
    { sx: 1, sz: 1, active: true },
  ];

  for (const { sx, sz, active } of corners) {
    const yaw = Math.atan2(-sx, -sz);
    const riserMat = active ? matCornerRiser : matConcreteDark;
    const treadMat = active ? matCornerTread : matConcreteDark;
    const fillRatio = active ? 0.86 : 0;

    for (let s = 0; s < tiers; s++) {
      const yTop = wallH + (s + 1) * stepRise;
      const xIn = sx * (courtHalfW + s * stepRun);
      const xOut = sx * (courtHalfW + (s + 1) * stepRun);
      const zIn = sz * (courtHalfD + s * stepRun);
      const zOut = sz * (courtHalfD + (s + 1) * stepRun);

      const legAX0 = sx * 12.2;
      const legAX1 = xOut;
      addBoxBounds(
        riserMat,
        Math.min(legAX0, legAX1),
        Math.max(legAX0, legAX1),
        0,
        yTop - 0.08,
        Math.min(zIn, zOut),
        Math.max(zIn, zOut),
      );
      addBoxBounds(
        treadMat,
        Math.min(legAX0, legAX1),
        Math.max(legAX0, legAX1),
        yTop - 0.08,
        yTop,
        Math.min(zIn, zOut),
        Math.max(zIn, zOut),
      );

      const legBZ0 = sz * 17.2;
      const legBZ1 = zIn;
      addBoxBounds(
        riserMat,
        Math.min(xIn, xOut),
        Math.max(xIn, xOut),
        0,
        yTop - 0.08,
        Math.min(legBZ0, legBZ1),
        Math.max(legBZ0, legBZ1),
      );
      addBoxBounds(
        treadMat,
        Math.min(xIn, xOut),
        Math.max(xIn, xOut),
        yTop - 0.08,
        yTop,
        Math.min(legBZ0, legBZ1),
        Math.max(legBZ0, legBZ1),
      );

      const isClearOfCornerStair = (absX: number, absZ: number) => {
        const dx = absX - courtHalfW;
        const dz = absZ - courtHalfD;
        const perpDist = Math.abs(dx - dz) * Math.SQRT1_2;
        if (perpDist < 2.15) return false;
        if (s >= 6 && s <= 11 && perpDist < 2.55) return false;
        return true;
      };

      const zMidA = (zIn + zOut) * 0.5;
      for (let xAbs = 13.0; xAbs <= courtHalfW + s * stepRun - 0.45; xAbs += 0.92) {
        if (!isClearOfCornerStair(xAbs, Math.abs(zMidA))) continue;
        pushSeatAndMaybePerson(
          sx * xAbs,
          yTop,
          zMidA,
          sz === -1 ? 0 : Math.PI,
          active ? 0x25498f : 0x1e2238,
          fillRatio,
        );
      }

      const xMidB = (xIn + xOut) * 0.5;
      for (let zAbs = 18.0; zAbs <= courtHalfD + s * stepRun - 0.45; zAbs += 0.92) {
        if (!isClearOfCornerStair(Math.abs(xMidB), zAbs)) continue;
        pushSeatAndMaybePerson(
          xMidB,
          yTop,
          sz * zAbs,
          sx === -1 ? Math.PI / 2 : -Math.PI / 2,
          active ? 0x25498f : 0x1e2238,
          fillRatio,
        );
      }
    }

    for (let s = 0; s < tiers; s++) {
      const yTop = wallH + (s + 1) * stepRise + 0.04;
      const sxPos = sx * (courtHalfW + (s + 0.5) * stepRun);
      const szPos = sz * (courtHalfD + (s + 0.5) * stepRun);
      const stair = new THREE.Mesh(aoBoxGeo, matConcrete);
      stair.scale.set(2.4, yTop, 1.32);
      stair.position.set(sxPos, yTop / 2, szPos);
      stair.rotation.y = yaw;
      group.add(stair);
    }

    const portalGroup = new THREE.Group();
    const pRadiusSteps = 8.4;
    portalGroup.position.set(
      sx * (courtHalfW + pRadiusSteps * stepRun),
      wallH + pRadiusSteps * stepRise + 0.55,
      sz * (courtHalfD + pRadiusSteps * stepRun),
    );
    portalGroup.rotation.y = yaw;

    const hoodRoof = new THREE.Mesh(aoBoxGeo, matPortalHood);
    hoodRoof.scale.set(2.6, 0.34, 3.1);
    hoodRoof.position.set(0, 1.05, 0);
    portalGroup.add(hoodRoof);

    const hoodLeft = new THREE.Mesh(aoBoxGeo, matPortalHood);
    hoodLeft.scale.set(0.28, 1.4, 3.0);
    hoodLeft.position.set(-1.18, 0.35, 0);
    portalGroup.add(hoodLeft);

    const hoodRight = new THREE.Mesh(aoBoxGeo, matPortalHood);
    hoodRight.scale.set(0.28, 1.4, 3.0);
    hoodRight.position.set(1.18, 0.35, 0);
    portalGroup.add(hoodRight);

    const hoodVoid = new THREE.Mesh(aoBoxGeo, matConcreteDark);
    hoodVoid.scale.set(2.0, 1.25, 0.5);
    hoodVoid.position.set(0, 0.3, -1.2);
    portalGroup.add(hoodVoid);

    group.add(portalGroup);
  }

  // 6. REALISTIC PBR CONCERT STAGE + GLSL VOLUMETRIC PURPLE/WHITE SPOTLIGHTS
  const stageGroup = new THREE.Group();
  const stageZ = isCenter ? 0 : -16.8;
  const ledTex = createBrandedStageScreenTexture({
    title: 'ISTORA SENAYAN',
    subtitle: isCenter
      ? '360° Center Stage'
      : stageStyle === 'catwalk'
        ? 'Half Arena + T-Catwalk'
        : 'Half Arena End Stage',
    maxAniso,
    aspectRatio: 16.8 / 6.2,
    onReady: onTextureReady,
  });
  const stageDeckMat = new THREE.MeshStandardMaterial({
    color: 0x120f24,
    roughness: 0.92,
    metalness: 0.02,
    aoMap: creaseAoMap,
    aoMapIntensity: 0.85,
  });
  // Doff matte black stage floor so there's zero glossy glare
  const stageTopMat = new THREE.MeshStandardMaterial({
    color: 0x18142e,
    roughness: 0.92,
    metalness: 0.02,
  });
  const limeTrimMat = new THREE.MeshStandardMaterial({
    color: 0x8fb826,
    emissive: 0x3b4d0f,
    emissiveIntensity: 0.1,
    roughness: 0.78,
    metalness: 0.02,
  });
  const trussMat = new THREE.MeshStandardMaterial({
    color: 0x7a85a8,
    roughness: 0.32,
    metalness: 0.78,
  });

  if (isCenter) {
    const sW = 10.6;
    const sD = 11.6;
    stageGroup.position.set(0, 0, 0);
    addContactShadow(0, 0, sW, sD, 0.8);

    const mainDeck = new THREE.Mesh(aoBoxGeo, stageDeckMat);
    mainDeck.scale.set(sW, stageH, sD);
    mainDeck.position.y = stageH / 2;
    mainDeck.receiveShadow = true;
    stageGroup.add(mainDeck);

    const topPlinth = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 4.1, 0.14, 32), stageTopMat);
    topPlinth.position.y = stageH + 0.07;
    topPlinth.receiveShadow = true;
    stageGroup.add(topPlinth);

    const rimStrip = new THREE.Mesh(aoBoxGeo, limeTrimMat);
    rimStrip.scale.set(sW + 0.08, 0.045, sD + 0.08);
    rimStrip.position.y = stageH - 0.03;
    stageGroup.add(rimStrip);

    // Sleek 4-sided Suspended 360° Center Jumbotron Cube
    const cubeY = stageH + 7.2;
    const cubeW = 5.4;
    const cubeH = 2.45;
    const screenMat = new THREE.MeshBasicMaterial({ map: ledTex });
    const capMat = new THREE.MeshStandardMaterial({ color: 0x0f0e1c, roughness: 0.7, metalness: 0.25 });
    const cube = new THREE.Mesh(aoBoxGeo, [
      screenMat,
      screenMat,
      capMat,
      capMat,
      screenMat,
      screenMat,
    ]);
    cube.scale.set(cubeW, cubeH, cubeW);
    cube.position.y = cubeY;
    stageGroup.add(cube);

    const trussY = cubeY + cubeH / 2 + 0.95;
    const haloTruss = new THREE.Mesh(new THREE.TorusGeometry(6.4, 0.2, 8, 36), trussMat);
    haloTruss.rotation.x = Math.PI / 2;
    haloTruss.position.y = trussY;
    stageGroup.add(haloTruss);

    buildIstoraStageLightingTemplate({
      group,
      stageZ: 0,
      stageH,
      trussY,
      beamStartZ: 0,
      isCenter: true,
    });

    // COURT SEATING AROUND 360° CENTER STAGE (with realistic stepped floor risers)
    if (courtSeating) {
      const floorDeckMat = new THREE.MeshStandardMaterial({
        color: 0x16142e,
        roughness: 0.72,
        metalness: 0.1,
        aoMap: creaseAoMap,
        aoMapIntensity: 0.8,
      });
      const courtBlocks: Array<{
        x0: number;
        x1: number;
        z0: number;
        z1: number;
        yaw: number;
        rowsAlong: 'x' | 'z';
        stepDir: -1 | 1;
      }> = [
        { x0: -9.8, x1: 9.8, z0: -18.5, z1: -8.2, yaw: 0, rowsAlong: 'z', stepDir: -1 },
        { x0: -9.8, x1: 9.8, z0: 8.2, z1: 18.5, yaw: Math.PI, rowsAlong: 'z', stepDir: 1 },
        { x0: -14.8, x1: -7.5, z0: -7.4, z1: 7.4, yaw: Math.PI / 2, rowsAlong: 'x', stepDir: -1 },
        { x0: 7.5, x1: 14.8, z0: -7.4, z1: 7.4, yaw: -Math.PI / 2, rowsAlong: 'x', stepDir: 1 },
      ];

      for (const blk of courtBlocks) {
        const w = blk.x1 - blk.x0;
        const d = blk.z1 - blk.z0;
        const cx = (blk.x0 + blk.x1) / 2;
        const cz = (blk.z0 + blk.z1) / 2;
        addContactShadow(cx, cz, w, d, 0.58);

        const basePad = new THREE.Mesh(aoBoxGeo, floorDeckMat);
        basePad.scale.set(w, 0.24, d);
        basePad.position.set(cx, 0.12, cz);
        group.add(basePad);

        if (blk.rowsAlong === 'z') {
          const rowCount = 7;
          const rowStepD = (d - 0.9) / rowCount;
          for (let r = 0; r < rowCount; r++) {
            const rz = blk.stepDir === -1 ? blk.z1 - 0.75 - r * rowStepD : blk.z0 + 0.75 + r * rowStepD;
            const ry = 0.24 + r * 0.14;
            if (r > 0) {
              addBoxBounds(
                floorDeckMat,
                blk.x0,
                blk.x1,
                0.24,
                ry,
                rz - rowStepD * 0.48,
                rz + rowStepD * 0.48,
              );
            }
            for (let rx = blk.x0 + 0.85; rx <= blk.x1 - 0.85; rx += 0.92) {
              if (Math.abs(rx) < 0.85) continue;
              pushSeatAndMaybePerson(rx, ry, rz, blk.yaw, 0x4c1d95, 0.92);
            }
          }
        } else {
          const rowCount = 5;
          const rowStepX = (w - 0.9) / rowCount;
          for (let r = 0; r < rowCount; r++) {
            const rx = blk.stepDir === -1 ? blk.x1 - 0.75 - r * rowStepX : blk.x0 + 0.75 + r * rowStepX;
            const ry = 0.24 + r * 0.16;
            if (r > 0) {
              addBoxBounds(
                floorDeckMat,
                rx - rowStepX * 0.48,
                rx + rowStepX * 0.48,
                0.24,
                ry,
                blk.z0,
                blk.z1,
              );
            }
            for (let rz = blk.z0 + 0.85; rz <= blk.z1 - 0.85; rz += 0.92) {
              if (Math.abs(rz) < 0.85) continue;
              pushSeatAndMaybePerson(rx, ry, rz, blk.yaw, 0x4c1d95, 0.92);
            }
          }
        }
      }
    }
  } else {
    // HALF ARENA END STAGE (standard or catwalk) at North side (z = -16.8)
    const deckW = 22.0;
    const deckD = 9.4;
    stageGroup.position.set(0, 0, stageZ);
    addContactShadow(0, stageZ, deckW, deckD, 0.8);

    const deck = new THREE.Mesh(aoBoxGeo, stageDeckMat);
    deck.scale.set(deckW, stageH, deckD);
    deck.position.y = stageH / 2;
    deck.receiveShadow = true;
    stageGroup.add(deck);

    const deckTop = new THREE.Mesh(new THREE.PlaneGeometry(deckW - 0.5, deckD - 0.5), stageTopMat);
    deckTop.rotation.x = -Math.PI / 2;
    deckTop.position.y = stageH + 0.02;
    deckTop.receiveShadow = true;
    stageGroup.add(deckTop);

    const strip = new THREE.Mesh(aoBoxGeo, limeTrimMat);
    strip.scale.set(deckW + 0.1, 0.055, deckD + 0.1);
    strip.position.y = stageH - 0.035;
    stageGroup.add(strip);

    const drape = new THREE.Mesh(aoBoxGeo, matBackstageDrape);
    drape.scale.set(34.5, 9.5, 0.45);
    drape.position.set(0, 4.75, -deckD / 2 - 1.3);
    stageGroup.add(drape);

    const ledW = 16.8;
    const ledH = 6.2;
    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(ledW, ledH),
      new THREE.MeshBasicMaterial({ map: ledTex }),
    );
    screen.position.set(0, stageH + ledH / 2 + 0.35, -deckD * 0.24);
    stageGroup.add(screen);

    const backFrame = new THREE.Mesh(
      aoBoxGeo,
      new THREE.MeshStandardMaterial({ color: 0x0a0914, roughness: 0.6, metalness: 0.3 }),
    );
    backFrame.scale.set(ledW + 0.65, ledH + 0.65, 0.5);
    backFrame.position.set(0, stageH + ledH / 2 + 0.35, -deckD * 0.24 - 0.28);
    stageGroup.add(backFrame);

    const trussY = stageH + ledH + 1.8;
    const trussBar = new THREE.Mesh(aoBoxGeo, trussMat);
    trussBar.scale.set(deckW, 0.32, 0.32);
    trussBar.position.set(0, trussY, deckD * 0.28);
    stageGroup.add(trussBar);

    buildIstoraStageLightingTemplate({
      group,
      stageZ,
      stageH,
      trussY,
      beamStartZ: stageZ + deckD * 0.28,
      isCenter: false,
    });

    if (stageStyle === 'catwalk') {
      const runway = new THREE.Mesh(aoBoxGeo, stageDeckMat);
      runway.scale.set(3.2, stageH, 9.6);
      runway.position.set(0, stageH / 2, deckD / 2 + 4.8);
      runway.receiveShadow = true;
      stageGroup.add(runway);

      const runwayLip = new THREE.Mesh(aoBoxGeo, limeTrimMat);
      runwayLip.scale.set(3.3, 0.045, 9.7);
      runwayLip.position.set(0, stageH - 0.03, deckD / 2 + 4.8);
      stageGroup.add(runwayLip);

      const tip = new THREE.Mesh(aoBoxGeo, stageTopMat);
      tip.scale.set(6.8, stageH, 5.2);
      tip.position.set(0, stageH / 2, deckD / 2 + 9.6 + 2.6);
      tip.receiveShadow = true;
      stageGroup.add(tip);

      const tipLip = new THREE.Mesh(aoBoxGeo, limeTrimMat);
      tipLip.scale.set(6.9, 0.045, 5.3);
      tipLip.position.set(0, stageH - 0.03, deckD / 2 + 9.6 + 2.6);
      stageGroup.add(tipLip);
    }

    if (courtSeating) {
      const floorDeckMat = new THREE.MeshStandardMaterial({
        color: 0x0e0c1f,
        roughness: 0.9,
        metalness: 0.02,
        aoMap: creaseAoMap,
        aoMapIntensity: 0.85,
      });
      const splitGap = stageStyle === 'catwalk' ? 4.4 : 1.1;
      const frontBlocks: Array<[number, number]> = [
        [-14.2, -splitGap],
        [splitGap, 14.2],
      ];
      for (const [bx0, bx1] of frontBlocks) {
        addContactShadow((bx0 + bx1) / 2, -3.0, bx1 - bx0, 12.4, 0.55);
        addBoxBounds(floorDeckMat, bx0, bx1, 0, 0.24, -9.2, 3.2);
        for (let rz = -8.3; rz <= 2.3; rz += 1.32) {
          for (let rx = bx0 + 0.8; rx <= bx1 - 0.8; rx += 0.92) {
            pushSeatAndMaybePerson(rx, 0.24, rz, Math.PI, 0x3b1875, 0.92);
          }
        }
      }

      addBoxBounds(matConcreteDark, -3.2, 3.2, 0, 0.75, 9.2, 14.5);
      const backBlocks: Array<[number, number]> = [
        [-14.2, -4.4],
        [4.4, 14.2],
      ];
      for (const [bx0, bx1] of backBlocks) {
        addContactShadow((bx0 + bx1) / 2, 11.8, bx1 - bx0, 12.0, 0.58);
        addBoxBounds(floorDeckMat, bx0, bx1, 0, 0.48, 5.8, 17.8);
        for (let rz = 6.7; rz <= 16.9; rz += 1.36) {
          for (let rx = bx0 + 0.8; rx <= bx1 - 0.8; rx += 0.92) {
            pushSeatAndMaybePerson(rx, 0.48, rz, Math.PI, 0x2e2161, 0.88);
          }
        }
      }
    }
  }

  group.add(stageGroup);

  // 7. ULTRA-FAST INSTANCED PBR SEATS & UNIFORM-PURPLE 3D SPECTATORS
  const chairGeo = createChairGeometry();
  const seatMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.88,
    metalness: 0.04,
  });
  const safeSeatCount = Math.max(1, seatTransforms.length);
  const seatMesh = new THREE.InstancedMesh(chairGeo, seatMat, safeSeatCount);

  for (let i = 0; i < seatTransforms.length; i++) {
    const s = seatTransforms[i];
    _dummy.position.set(s.x, s.y, s.z);
    _dummy.rotation.set(0, s.yaw, 0);
    _dummy.scale.setScalar(1);
    _dummy.updateMatrix();
    seatMesh.setMatrixAt(i, _dummy.matrix);
    _tmpColor.setHex(s.colorHex);
    seatMesh.setColorAt(i, _tmpColor);
  }
  if (seatTransforms.length === 0) {
    _dummy.scale.setScalar(0);
    _dummy.updateMatrix();
    seatMesh.setMatrixAt(0, _dummy.matrix);
  }
  seatMesh.instanceMatrix.needsUpdate = true;
  if (seatMesh.instanceColor) seatMesh.instanceColor.needsUpdate = true;
  seatMesh.computeBoundingSphere();
  group.add(seatMesh);

  const crowd = createStandardSpectatorMeshes(crowdAnchors);
  group.add(crowd.bodyMesh, crowd.headMesh);

  return {
    bodyMesh: crowd.bodyMesh,
    headMesh: crowd.headMesh,
    seatMesh,
    spectatorCount: crowd.anchors.length,
    seatCount: seatTransforms.length,
    setCrowdVisible: (visible: boolean) => {
      crowd.bodyMesh.visible = visible;
      crowd.headMesh.visible = visible;
    },
    animateCrowd: crowd.animateCrowd,
  };
}
