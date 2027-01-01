import * as THREE from 'three';
import { buildIstoraStageLightingTemplate } from './concertLightingTemplate';
import type { IstoraCrowdController } from './istora3DBuilder';
import type { ZoneSelection3D } from './Seatmap3DPovViewer';
import { createStandardSpectatorMeshes } from './spectatorModel3D';
import { createBrandedStageScreenTexture } from './stageScreenLogo';

export const BALAI_SARBINI_DIMS = {
  pitFloorR: 12.2,
  innerStartR: 12.8,
  innerSteps: 6,
  innerStepD: 1.08,
  innerStepH: 0.42,
  innerBaseY: 1.05,
  aisleR: 19.28,
  outerStartR: 20.4,
  outerSteps: 7,
  outerStepD: 1.12,
  outerStepH: 0.52,
  outerBaseY: 3.9,
  outerShellR: 29.6,
  fohFloorY: 4.25,
  stageZ: -14.2,
  stageH: 1.2,
};

const INNER_OUTER_R =
  BALAI_SARBINI_DIMS.innerStartR + BALAI_SARBINI_DIMS.innerSteps * BALAI_SARBINI_DIMS.innerStepD; // 19.28
const INNER_TOP_Y =
  BALAI_SARBINI_DIMS.innerBaseY + BALAI_SARBINI_DIMS.innerSteps * BALAI_SARBINI_DIMS.innerStepH; // 3.57
const OUTER_END_R =
  BALAI_SARBINI_DIMS.outerStartR + BALAI_SARBINI_DIMS.outerSteps * BALAI_SARBINI_DIMS.outerStepD; // 28.24
const OUTER_TOP_Y =
  BALAI_SARBINI_DIMS.outerBaseY + BALAI_SARBINI_DIMS.outerSteps * BALAI_SARBINI_DIMS.outerStepH; // 7.54

const _dummy = new THREE.Object3D();
const _tmpColor = new THREE.Color();

function degToLathePhi(deg: number): number {
  return ((180 - deg) * Math.PI) / 180;
}

function degToWorldVec(deg: number, r: number): { x: number; z: number } {
  const rad = ((deg - 90) * Math.PI) / 180;
  return { x: Math.cos(rad) * r, z: Math.sin(rad) * r };
}

function createCreaseAoTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#c6c6c6');
    grad.addColorStop(0.14, '#ffffff');
    grad.addColorStop(0.84, '#f2f2f2');
    grad.addColorStop(1, '#787878');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);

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

/** Exact spectator-eye-level POV pose inside Balai Sarbini Auditorium */
export function balaiSarbiniZoneWorldPose(
  zone: ZoneSelection3D,
): { pos: THREE.Vector3; look: THREE.Vector3; surfaceY: number; distanceMeters: number } | null {
  const stageZ = BALAI_SARBINI_DIMS.stageZ;
  const stageH = BALAI_SARBINI_DIMS.stageH;
  const lookTargetY = stageH + 1.45;

  const makeFromPolar = (deg: number, r: number, surfaceY: number, eyeH = 1.32) => {
    const { x, z } = degToWorldVec(deg, r);
    const pos = new THREE.Vector3(x, surfaceY + eyeH, z);
    const look = new THREE.Vector3(0, lookTargetY, stageZ);
    const distanceMeters = Math.max(6, Math.round(Math.hypot(x, z - stageZ)));
    return { pos, look, surfaceY, distanceMeters };
  };

  const innerMidR = (BALAI_SARBINI_DIMS.innerStartR + INNER_OUTER_R) * 0.5;
  const innerMidY = (BALAI_SARBINI_DIMS.innerBaseY + INNER_TOP_Y) * 0.5;
  const outerMidR = (BALAI_SARBINI_DIMS.outerStartR + OUTER_END_R) * 0.5;
  const outerMidY = (BALAI_SARBINI_DIMS.outerBaseY + OUTER_TOP_Y) * 0.5;

  switch (zone.id) {
    // Center Orchestra Pit (Front & Back pairs split by center aisle)
    case 'bs-pit-fl':
    case 'bs-pit-l':
      return {
        pos: new THREE.Vector3(-4.3, 1.4, -1.8),
        look: new THREE.Vector3(0, lookTargetY, stageZ),
        surfaceY: 0.08,
        distanceMeters: 13,
      };
    case 'bs-pit-fr':
    case 'bs-pit-r':
      return {
        pos: new THREE.Vector3(4.3, 1.4, -1.8),
        look: new THREE.Vector3(0, lookTargetY, stageZ),
        surfaceY: 0.08,
        distanceMeters: 13,
      };
    case 'bs-pit-bl':
      return {
        pos: new THREE.Vector3(-4.3, 1.46, 5.2),
        look: new THREE.Vector3(0, lookTargetY, stageZ),
        surfaceY: 0.14,
        distanceMeters: 20,
      };
    case 'bs-pit-br':
      return {
        pos: new THREE.Vector3(4.3, 1.46, 5.2),
        look: new THREE.Vector3(0, lookTargetY, stageZ),
        surfaceY: 0.14,
        distanceMeters: 20,
      };

    // Inner Horseshoe Ring
    case 'bs-vip-r':
    case 'bs-vip-d':
      return makeFromPolar(79, innerMidR, innerMidY);
    case 'bs-silver-r1':
    case 'bs-vip-f':
      return makeFromPolar(119, innerMidR, innerMidY);
    case 'bs-silver-r2':
    case 'bs-vip-h':
      return makeFromPolar(151, innerMidR, innerMidY);
    case 'bs-plat-c':
    case 'bs-vip-i':
      return makeFromPolar(180, innerMidR + 0.4, innerMidY);
    case 'bs-silver-l2':
      return makeFromPolar(209, innerMidR, innerMidY);
    case 'bs-silver-l1':
    case 'bs-vip-e':
      return makeFromPolar(241, innerMidR, innerMidY);
    case 'bs-vip-l':
    case 'bs-vip-a':
      return makeFromPolar(281, innerMidR, innerMidY);

    // Outer Horseshoe Tribune Ring
    case 'bs-trib-r1':
    case 'bs-blue-r1':
      return makeFromPolar(74, outerMidR, outerMidY);
    case 'bs-trib-r2':
    case 'bs-blue-r2':
      return makeFromPolar(113, outerMidR, outerMidY);
    case 'bs-trib-r3':
    case 'bs-green-r':
      return makeFromPolar(148.5, outerMidR, outerMidY);

    case 'bs-trib-l3':
    case 'bs-green-l':
      return makeFromPolar(211.5, outerMidR, outerMidY);
    case 'bs-trib-l2':
    case 'bs-blue-l2':
      return makeFromPolar(247, outerMidR, outerMidY);
    case 'bs-trib-l1':
    case 'bs-blue-l1':
      return makeFromPolar(286, outerMidR, outerMidY);

    // Unobstructed FOH Control Room eye view directly above center aisle & rear Platinum terrace
    case 'bs-foh':
      return makeFromPolar(180, BALAI_SARBINI_DIMS.outerStartR + 1.25, BALAI_SARBINI_DIMS.fohFloorY, 1.68);
    default:
      return null;
  }
}

export function buildBalaiSarbini3D(params: {
  group: THREE.Group;
  unitBoxGeo: THREE.BufferGeometry;
  maxAniso: number;
  onTextureReady?: () => void;
}): IstoraCrowdController {
  const { group, maxAniso, onTextureReady } = params;
  const {
    pitFloorR,
    innerStartR,
    innerSteps,
    innerStepD,
    innerStepH,
    innerBaseY,
    outerStartR,
    outerSteps,
    outerStepD,
    outerStepH,
    outerBaseY,
    outerShellR,
    fohFloorY,
    stageZ,
    stageH,
  } = BALAI_SARBINI_DIMS;

  const aoBoxGeo = new THREE.BoxGeometry(1, 1, 1);
  aoBoxGeo.setAttribute('uv2', aoBoxGeo.attributes.uv);

  const creaseAoMap = createCreaseAoTexture();
  const contactShadowTex = createContactShadowTexture();

  // Exact Istora Senayan matte-doff dark concrete & deep purple architectural material palette
  const matCourtFloor = new THREE.MeshStandardMaterial({
    color: 0x06050c,
    roughness: 0.96,
    metalness: 0.0,
  });
  const matOuterWall = new THREE.MeshStandardMaterial({
    color: 0x070610,
    roughness: 0.95,
    metalness: 0.02,
    aoMap: creaseAoMap,
    aoMapIntensity: 0.8,
    side: THREE.DoubleSide,
  });
  const matConcreteDark = new THREE.MeshStandardMaterial({
    color: 0x0a0b16,
    roughness: 0.94,
    metalness: 0.02,
    aoMap: creaseAoMap,
    aoMapIntensity: 0.9,
    side: THREE.DoubleSide,
  });
  const matConcrete = new THREE.MeshStandardMaterial({
    color: 0x131526,
    roughness: 0.92,
    metalness: 0.02,
    aoMap: creaseAoMap,
    aoMapIntensity: 0.85,
    side: THREE.DoubleSide,
  });
  const matVipRiser = new THREE.MeshStandardMaterial({
    color: 0x110d22,
    roughness: 0.92,
    metalness: 0.02,
    aoMap: creaseAoMap,
    aoMapIntensity: 0.9,
    side: THREE.DoubleSide,
  });
  const matOuterTribune = new THREE.MeshStandardMaterial({
    color: 0x0f0c1f,
    roughness: 0.92,
    metalness: 0.02,
    aoMap: creaseAoMap,
    aoMapIntensity: 0.9,
    side: THREE.DoubleSide,
  });
  const matParapet = new THREE.MeshStandardMaterial({
    color: 0x141029,
    roughness: 0.9,
    metalness: 0.02,
    aoMap: creaseAoMap,
    aoMapIntensity: 0.85,
    side: THREE.DoubleSide,
  });
  const matBackstageDrape = new THREE.MeshStandardMaterial({
    color: 0x05040a,
    roughness: 0.98,
    metalness: 0.0,
  });

  // 1. Matte-Doff Black Circular Hall Floor
  const floorDisk = new THREE.Mesh(new THREE.CircleGeometry(outerShellR + 1.5, 64), matCourtFloor);
  floorDisk.rotation.x = -Math.PI / 2;
  floorDisk.position.y = 0.012;
  floorDisk.receiveShadow = true;
  group.add(floorDisk);

  const outerBase = new THREE.Mesh(
    new THREE.CircleGeometry(outerShellR + 16, 48),
    new THREE.MeshStandardMaterial({ color: 0x040309, roughness: 0.96, metalness: 0.0 }),
  );
  outerBase.rotation.x = -Math.PI / 2;
  outerBase.position.y = -0.02;
  group.add(outerBase);

  // 2. Open-Top Circular Drum Outer Wall (NO CEILING!) matching Istora's dark perimeter shell
  const wallH = OUTER_TOP_Y + 0.9;
  const drumGeo = new THREE.CylinderGeometry(outerShellR, outerShellR, wallH, 48, 1, true);
  const drumMesh = new THREE.Mesh(drumGeo, matOuterWall);
  drumMesh.position.y = wallH / 2;
  group.add(drumMesh);

  // Subtle dark pilaster ribs along upper circular wall
  const ribCount = 24;
  for (let i = 0; i < ribCount; i++) {
    const deg = 56 + (i / (ribCount - 1)) * 248;
    const { x, z } = degToWorldVec(deg, outerShellR - 0.35);
    const rib = new THREE.Mesh(aoBoxGeo, matConcreteDark);
    rib.scale.set(0.38, wallH, 0.45);
    rib.position.set(x, wallH / 2, z);
    rib.rotation.y = Math.atan2(-x, -z);
    group.add(rib);
  }

  // Curved inner parapet wall dividing Center Orchestra Pit from Inner Horseshoe Ring
  const pitWallPts = [
    new THREE.Vector2(pitFloorR - 0.25, 0),
    new THREE.Vector2(pitFloorR - 0.25, innerBaseY + 0.2),
    new THREE.Vector2(innerStartR, innerBaseY + 0.2),
    new THREE.Vector2(innerStartR, 0),
  ];
  const pitWallGeo = new THREE.LatheGeometry(
    pitWallPts,
    36,
    degToLathePhi(305),
    degToLathePhi(55) - degToLathePhi(305),
  );
  pitWallGeo.setAttribute('uv2', pitWallGeo.attributes.uv);
  group.add(new THREE.Mesh(pitWallGeo, matParapet));

  // Curved fascia wall dividing Inner Ring from Outer Horseshoe Tribune (low at FOH bay so sightline stays clear)
  const midWallPts = [
    new THREE.Vector2(INNER_OUTER_R, 0),
    new THREE.Vector2(INNER_OUTER_R, outerBaseY + 0.14),
    new THREE.Vector2(outerStartR, outerBaseY + 0.14),
    new THREE.Vector2(outerStartR, 0),
  ];
  const midWallGeo = new THREE.LatheGeometry(
    midWallPts,
    36,
    degToLathePhi(305),
    degToLathePhi(55) - degToLathePhi(305),
  );
  midWallGeo.setAttribute('uv2', midWallGeo.attributes.uv);
  group.add(new THREE.Mesh(midWallGeo, matParapet));

  const addContactShadow = (cx: number, cz: number, w: number, d: number, opacity = 0.7) => {
    const sh = new THREE.Mesh(
      new THREE.PlaneGeometry(w + 2.6, d + 2.6),
      new THREE.MeshBasicMaterial({
        map: contactShadowTex,
        transparent: true,
        opacity,
        depthWrite: false,
      }),
    );
    sh.rotation.x = -Math.PI / 2;
    sh.position.set(cx, 0.02, cz);
    sh.userData.noDofDepth = true;
    group.add(sh);
  };

  // Seat & Spectator accumulation
  const seatTransforms: Array<{ x: number; y: number; z: number; yaw: number; colorHex: number }> =
    [];
  const crowdAnchors: Array<{
    x: number;
    y: number;
    z: number;
    yaw: number;
    phase: number;
  }> = [];

  let seed = 77319;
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

  // Helper to construct a stepped curved concrete tribune sector + purple seats & standardized spectators
  const buildCurvedSector = (opts: {
    startDeg: number;
    endDeg: number;
    startR: number;
    steps: number;
    stepD: number;
    stepH: number;
    baseY: number;
    mat: THREE.Material;
    seatHex: number;
    fillRatio: number;
  }) => {
    const { startDeg, endDeg, startR, steps, stepD, stepH, baseY, mat, seatHex, fillRatio } = opts;
    const pts: THREE.Vector2[] = [new THREE.Vector2(startR, 0), new THREE.Vector2(startR, baseY)];
    for (let s = 0; s < steps; s++) {
      const r0 = startR + s * stepD;
      const r1 = r0 + stepD;
      const yTop = baseY + (s + 1) * stepH;
      pts.push(new THREE.Vector2(r0, yTop), new THREE.Vector2(r1, yTop));
    }
    const endR = startR + steps * stepD;
    pts.push(new THREE.Vector2(endR, 0));

    const phiStart = degToLathePhi(endDeg);
    const phiLen = degToLathePhi(startDeg) - phiStart;
    const segs = Math.max(4, Math.round((endDeg - startDeg) / 5));
    const latheGeo = new THREE.LatheGeometry(pts, segs, phiStart, phiLen);
    latheGeo.setAttribute('uv2', latheGeo.attributes.uv);
    group.add(new THREE.Mesh(latheGeo, mat));

    for (let s = 0; s < steps; s++) {
      const rMid = startR + (s + 0.5) * stepD;
      const yTop = baseY + (s + 1) * stepH;
      const arcSpanMeters = (((endDeg - startDeg) * Math.PI) / 180) * rMid;
      const seatSpacing = 0.88;
      const count = Math.max(2, Math.floor((arcSpanMeters - 0.9) / seatSpacing));
      for (let i = 0; i < count; i++) {
        const frac = count === 1 ? 0.5 : i / (count - 1);
        const deg = startDeg + 1.8 + frac * Math.max(1, endDeg - startDeg - 3.6);
        const { x, z } = degToWorldVec(deg, rMid);
        const yaw = Math.atan2(-x, stageZ - z);
        pushSeatAndMaybePerson(x, yTop, z, yaw, seatHex, fillRatio);
      }
    }
  };

  const buildStairAisle = (
    startDeg: number,
    endDeg: number,
    startR: number,
    steps: number,
    stepD: number,
    stepH: number,
    baseY: number,
  ) => {
    const pts: THREE.Vector2[] = [new THREE.Vector2(startR, 0)];
    for (let s = 0; s < steps * 2; s++) {
      const r0 = startR + s * (stepD * 0.5);
      const r1 = r0 + stepD * 0.5;
      const yTop = baseY + (s + 1) * (stepH * 0.5) + 0.04;
      pts.push(new THREE.Vector2(r0, yTop), new THREE.Vector2(r1, yTop));
    }
    pts.push(new THREE.Vector2(startR + steps * stepD, 0));
    const phiStart = degToLathePhi(endDeg);
    const phiLen = degToLathePhi(startDeg) - phiStart;
    const stairGeo = new THREE.LatheGeometry(pts, 2, phiStart, phiLen);
    stairGeo.setAttribute('uv2', stairGeo.attributes.uv);
    group.add(new THREE.Mesh(stairGeo, matConcrete));
  };

  // 3. INNER HORSESHOE RING (ALL PURPLE SEATS MATCHING ISTORA!)
  const innerWedges: Array<[number, number, number, number]> = [
    [58, 100, innerStartR, 0x3b1875],       // VIP R Wing
    [104, 134, innerStartR, 0x3b1875],      // SILVER R1
    [138, 164, innerStartR, 0x3b1875],      // SILVER R2
    [168, 192, innerStartR + 0.8, 0x4c1d95],// PLATINUM Center Bay (in front of FOH Control Room)
    [196, 222, innerStartR, 0x3b1875],      // SILVER L2
    [226, 256, innerStartR, 0x3b1875],      // SILVER L1
    [260, 302, innerStartR, 0x3b1875],      // VIP L Wing
  ];
  for (const [a0, a1, rStart, hex] of innerWedges) {
    const stepsAdj = rStart > innerStartR ? innerSteps - 1 : innerSteps;
    buildCurvedSector({
      startDeg: a0,
      endDeg: a1,
      startR: rStart,
      steps: stepsAdj,
      stepD: innerStepD,
      stepH: innerStepH,
      baseY: innerBaseY,
      mat: matVipRiser,
      seatHex: hex,
      fillRatio: 0.9,
    });
  }
  for (const [g0, g1] of [
    [54, 58],
    [100, 104],
    [134, 138],
    [164, 168],
    [192, 196],
    [222, 226],
    [256, 260],
    [302, 306],
  ]) {
    buildStairAisle(g0, g1, innerStartR, innerSteps, innerStepD, innerStepH, innerBaseY);
  }

  // 4. OUTER UPPER HORSESHOE TRIBUNE RING (ALL PURPLE SEATS MATCHING ISTORA!)
  const outerWedges: Array<[number, number, number]> = [
    [56, 92, 0x2e1f60],   // TRIBUN R1
    [96, 130, 0x2e1f60],  // TRIBUN R2
    [134, 163, 0x2e1f60], // TRIBUN R3
    [197, 226, 0x2e1f60], // TRIBUN L3
    [230, 264, 0x2e1f60], // TRIBUN L2
    [268, 304, 0x2e1f60], // TRIBUN L1
  ];
  for (const [a0, a1, hex] of outerWedges) {
    buildCurvedSector({
      startDeg: a0,
      endDeg: a1,
      startR: outerStartR,
      steps: outerSteps,
      stepD: outerStepD,
      stepH: outerStepH,
      baseY: outerBaseY,
      mat: matOuterTribune,
      seatHex: hex,
      fillRatio: 0.88,
    });
  }
  for (const [g0, g1] of [
    [52, 56],
    [92, 96],
    [130, 134],
    [163, 167],
    [193, 197],
    [226, 230],
    [264, 268],
    [304, 308],
  ]) {
    buildStairAisle(g0, g1, outerStartR, outerSteps, outerStepD, outerStepH, outerBaseY);
  }

  // FOH / Control Room Terrace at South Center (167..193 deg) — waist-high console so view is 100% unobstructed!
  const fohDeckPts = [
    new THREE.Vector2(outerStartR, 0),
    new THREE.Vector2(outerStartR, fohFloorY),
    new THREE.Vector2(OUTER_END_R, fohFloorY),
    new THREE.Vector2(OUTER_END_R, 0),
  ];
  const fohDeckGeo = new THREE.LatheGeometry(
    fohDeckPts,
    8,
    degToLathePhi(193),
    degToLathePhi(167) - degToLathePhi(193),
  );
  fohDeckGeo.setAttribute('uv2', fohDeckGeo.attributes.uv);
  group.add(new THREE.Mesh(fohDeckGeo, matParapet));

  // Low front control desk & sound engineer console strictly below operator eye height (4.25..5.02m < 5.93m)
  const fohConsolePos = degToWorldVec(180, outerStartR + 0.55);
  const fohConsole = new THREE.Mesh(aoBoxGeo, matConcreteDark);
  fohConsole.scale.set(4.6, 0.78, 0.72);
  fohConsole.position.set(fohConsolePos.x, fohFloorY + 0.39, fohConsolePos.z);
  group.add(fohConsole);

  // 5. CENTER ORCHESTRA / FLOOR PIT (2 wide full blocks divided by slim center aisle, purple seats like Istora)
  const pitBlocks: Array<[number, number]> = [
    [-8.1, -0.78],
    [0.78, 8.1],
  ];
  const pitDepth = 13.4;
  const pitCenterZ = 2.1; // z: -4.6 .. +8.8
  for (const [bx0, bx1] of pitBlocks) {
    addContactShadow((bx0 + bx1) / 2, pitCenterZ, bx1 - bx0, pitDepth, 0.6);
    const pad = new THREE.Mesh(aoBoxGeo, matVipRiser);
    pad.scale.set(bx1 - bx0, 0.08, pitDepth);
    pad.position.set((bx0 + bx1) / 2, 0.04, pitCenterZ);
    group.add(pad);

    for (let rz = -4.1; rz <= 8.35; rz += 0.95) {
      for (let rx = bx0 + 0.45; rx <= bx1 - 0.35; rx += 0.72) {
        const isFrontHalf = rz < 2.1;
        pushSeatAndMaybePerson(rx, 0.08, rz, Math.PI, isFrontHalf ? 0x4c1d95 : 0x3b1875, 0.94);
      }
    }
  }

  // 6. BALAI SARBINI PROSCENIUM STAGE USING EXACT ISTORA LIGHTING TEMPLATE
  const stageGroup = new THREE.Group();
  stageGroup.position.set(0, 0, stageZ);

  const stageDeckMat = new THREE.MeshStandardMaterial({
    color: 0x120f24,
    roughness: 0.92,
    metalness: 0.02,
    aoMap: creaseAoMap,
    aoMapIntensity: 0.85,
  });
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

  const deckW = 20.6;
  const deckD = 7.6;
  addContactShadow(0, stageZ + 0.8, deckW, deckD + 2.8, 0.82);

  const deck = new THREE.Mesh(aoBoxGeo, stageDeckMat);
  deck.scale.set(deckW, stageH, deckD);
  deck.position.set(0, stageH / 2, 0);
  deck.receiveShadow = true;
  stageGroup.add(deck);

  // Subtle curved thrust apron matching Balai Sarbini proscenium front
  const apron = new THREE.Mesh(
    new THREE.CylinderGeometry(6.6, 6.75, stageH, 32, 1, false, -Math.PI * 0.5, Math.PI),
    stageTopMat,
  );
  apron.position.set(0, stageH / 2 + 0.005, deckD / 2 - 2.3);
  apron.receiveShadow = true;
  stageGroup.add(apron);

  const apronRim = new THREE.Mesh(
    new THREE.CylinderGeometry(6.82, 6.82, 0.055, 32, 1, true, -Math.PI * 0.5, Math.PI),
    limeTrimMat,
  );
  apronRim.position.set(0, stageH - 0.02, deckD / 2 - 2.3);
  stageGroup.add(apronRim);

  const stageFrontStrip = new THREE.Mesh(aoBoxGeo, limeTrimMat);
  stageFrontStrip.scale.set(deckW + 0.1, 0.055, deckD + 0.1);
  stageFrontStrip.position.set(0, stageH - 0.03, 0);
  stageGroup.add(stageFrontStrip);

  const drape = new THREE.Mesh(aoBoxGeo, matBackstageDrape);
  drape.scale.set(34, 9.5, 0.45);
  drape.position.set(0, 4.75, -deckD / 2 - 1.3);
  stageGroup.add(drape);

  const ledW = 16.4;
  const ledH = 6.0;
  const ledTex = createBrandedStageScreenTexture({
    title: 'BALAI SARBINI',
    subtitle: 'Circular Auditorium · Jakarta',
    maxAniso,
    aspectRatio: ledW / ledH,
    onReady: onTextureReady,
  });
  const mainScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(ledW, ledH),
    new THREE.MeshBasicMaterial({ map: ledTex }),
  );
  mainScreen.position.set(0, stageH + ledH / 2 + 0.35, -deckD * 0.24);
  stageGroup.add(mainScreen);

  const backFrame = new THREE.Mesh(
    aoBoxGeo,
    new THREE.MeshStandardMaterial({ color: 0x0a0914, roughness: 0.6, metalness: 0.3 }),
  );
  backFrame.scale.set(ledW + 0.65, ledH + 0.65, 0.5);
  backFrame.position.set(0, stageH + ledH / 2 + 0.35, -deckD * 0.24 - 0.28);
  stageGroup.add(backFrame);

  // Illuminated purple side IMAG wing screens flanking main Balai Sarbini screen + subtle side stairs
  const wingCanvas = document.createElement('canvas');
  wingCanvas.width = 256;
  wingCanvas.height = 384;
  const wingCtx = wingCanvas.getContext('2d');
  if (wingCtx) {
    const grad = wingCtx.createLinearGradient(0, 0, 256, 384);
    grad.addColorStop(0, '#0f0826');
    grad.addColorStop(0.5, '#4b2fd1');
    grad.addColorStop(1, '#140b30');
    wingCtx.fillStyle = grad;
    wingCtx.fillRect(0, 0, 256, 384);

    const wash = wingCtx.createRadialGradient(128, 128, 10, 128, 180, 190);
    wash.addColorStop(0, 'rgba(168, 85, 247, 0.34)');
    wash.addColorStop(1, 'rgba(0, 0, 0, 0)');
    wingCtx.fillStyle = wash;
    wingCtx.fillRect(0, 0, 256, 384);

    wingCtx.fillStyle = '#C6FF34';
    wingCtx.globalAlpha = 0.68;
    wingCtx.fillRect(28, 342, 200, 3);
    wingCtx.globalAlpha = 1;
  }
  const wingTex = new THREE.CanvasTexture(wingCanvas);
  wingTex.colorSpace = THREE.SRGBColorSpace;
  wingTex.anisotropy = Math.max(1, maxAniso);

  const wingFrameMat = new THREE.MeshStandardMaterial({
    color: 0x0a0916,
    roughness: 0.72,
    metalness: 0.16,
  });
  const wingScreenMat = new THREE.MeshBasicMaterial({ map: wingTex });

  for (const side of [-1, 1]) {
    const wingGroup = new THREE.Group();
    wingGroup.position.set(side * (ledW / 2 + 2.3), stageH + 3.1, -deckD * 0.14);
    wingGroup.rotation.y = side * -0.22;

    const wingFrame = new THREE.Mesh(aoBoxGeo, wingFrameMat);
    wingFrame.scale.set(4.1, 6.0, 0.44);
    wingGroup.add(wingFrame);

    const wingScreen = new THREE.Mesh(new THREE.PlaneGeometry(3.45, 5.25), wingScreenMat);
    wingScreen.position.z = 0.24;
    wingGroup.add(wingScreen);

    stageGroup.add(wingGroup);

    const sideStair = new THREE.Mesh(aoBoxGeo, matConcrete);
    sideStair.scale.set(3.2, stageH * 0.72, 2.2);
    sideStair.position.set(side * (deckW / 2 - 1.4), stageH * 0.36, deckD / 2 + 1.15);
    sideStair.rotation.y = side * 0.25;
    stageGroup.add(sideStair);
  }

  const trussY = stageH + ledH + 1.8;
  const trussBar = new THREE.Mesh(aoBoxGeo, trussMat);
  trussBar.scale.set(deckW, 0.32, 0.32);
  trussBar.position.set(0, trussY, deckD * 0.28);
  stageGroup.add(trussBar);

  group.add(stageGroup);

  // Apply the exact Istora Senayan lighting rig & volumetric beams template!
  buildIstoraStageLightingTemplate({
    group,
    stageZ,
    stageH,
    trussY,
    beamStartZ: stageZ + deckD * 0.28,
    isCenter: false,
  });

  // 7. INSTANCED PURPLE AUDITORIUM SEATS + STANDARDIZED PURPLE 3D SPECTATORS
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
