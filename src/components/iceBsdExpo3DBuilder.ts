import * as THREE from 'three';
import { buildIstoraStageLightingTemplate } from './concertLightingTemplate';
import { placeScaledPropInGroup } from './eventProp3DBuilder';
import type { IstoraCrowdController } from './istora3DBuilder';
import type { ZoneSelection3D } from './Seatmap3DPovViewer';
import { createStandardSpectatorMeshes, type SpectatorPlacement } from './spectatorModel3D';
import {
  createBrandedStageScreenTexture,
  type DynamicTextureController,
} from './stageScreenLogo';

export const ICE_BSD_DIMS = {
  hallHalfW: 36,
  hallHalfD: 46,
  bayHalfW: 16.5,
};

export type BoothBookingStatus = 'available' | 'reserved' | 'booked';

export interface ExpoBoothUnit {
  id: string;
  code: string;
  label: string;
  categoryLabel: string;
  dimensions: string;
  status: BoothBookingStatus;
  tenantName: string;
  priceIdr: string;
  powerSpec: string;
  worldX: number;
  worldY: number;
  worldZ: number;
  facingYaw: number;
  visitorPos: THREE.Vector3;
  visitorLook: THREE.Vector3;
  insidePos: THREE.Vector3;
  insideLook: THREE.Vector3;
}

export interface IceBsdExpoController {
  boothUnits: ExpoBoothUnit[];
  applySponsorLogo: (img: HTMLImageElement | null) => void;
  setBoothStatusFilter: (filter: 'all' | BoothBookingStatus) => void;
  setTrafficFlowVisible: (visible: boolean) => void;
  highlightSelectedBooth: (boothId: string | null) => void;
}

export interface IceBsdExpoResult extends IstoraCrowdController {
  expoController: IceBsdExpoController;
}

/** Exact Istora/Balai Sarbini 2-part stadium chair geometry (seat pan + backrest) */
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

/**
 * Unobstructed, eye-level 3D camera POV poses for every ICE BSD Conference & Expo zone.
 * Every pose stands inside an open walkable aisle or concourse facing its stage, booth row, or gate.
 */
export function iceBsdZoneWorldPose(zone: ZoneSelection3D): {
  pos: THREE.Vector3;
  look: THREE.Vector3;
  surfaceY: number;
  distanceMeters: number;
} | null {
  switch (zone.id) {
    case 'ice-main-stage':
      return {
        pos: new THREE.Vector3(-8.8, 1.66, 14.5),
        look: new THREE.Vector3(12.2, 3.25, 14.5),
        surfaceY: 0.12,
        distanceMeters: 21,
      };
    case 'ice-stage-2':
      return {
        pos: new THREE.Vector3(-8.8, 1.66, -7.5),
        look: new THREE.Vector3(12.2, 3.0, -7.5),
        surfaceY: 0.12,
        distanceMeters: 21,
      };
    case 'ice-fnb':
      return {
        pos: new THREE.Vector3(0, 1.8, -20.6),
        look: new THREE.Vector3(0, 1.85, -37.2),
        surfaceY: 0.12,
        distanceMeters: 16,
      };
    case 'ice-expert':
      return {
        pos: new THREE.Vector3(-18.6, 1.76, -2.5),
        look: new THREE.Vector3(-29.6, 2.2, -2.5),
        surfaceY: 0.12,
        distanceMeters: 11,
      };
    case 'ice-vvip':
      return {
        pos: new THREE.Vector3(-19.2, 1.75, -36.0),
        look: new THREE.Vector3(-26.0, 1.15, -28.0),
        surfaceY: 0.12,
        distanceMeters: 10,
      };
    case 'ice-expo-s':
      return {
        pos: new THREE.Vector3(25.0, 1.72, -16.2),
        look: new THREE.Vector3(25.4, 1.65, -28.5),
        surfaceY: 0.06,
        distanceMeters: 12,
      };
    case 'ice-expo-m':
      return {
        pos: new THREE.Vector3(25.0, 1.72, 6.4),
        look: new THREE.Vector3(25.4, 1.75, -6.5),
        surfaceY: 0.06,
        distanceMeters: 13,
      };
    case 'ice-expo-l':
      return {
        pos: new THREE.Vector3(22.0, 1.75, 26.5),
        look: new THREE.Vector3(28.8, 2.2, 16.5),
        surfaceY: 0.06,
        distanceMeters: 12,
      };
    case 'ice-activation':
      return {
        pos: new THREE.Vector3(-11.2, 1.74, 37.8),
        look: new THREE.Vector3(-7.5, 2.1, 30.8),
        surfaceY: 0.06,
        distanceMeters: 8,
      };
    case 'ice-reg':
      return {
        pos: new THREE.Vector3(9.2, 1.74, 38.0),
        look: new THREE.Vector3(9.5, 1.25, 31.8),
        surfaceY: 0.06,
        distanceMeters: 7,
      };
    case 'ice-gate':
      return {
        pos: new THREE.Vector3(0, 2.1, 48.2),
        look: new THREE.Vector3(0, 2.35, 34.0),
        surfaceY: 0.06,
        distanceMeters: 14,
      };
    default:
      return null;
  }
}

const STATUS_COLORS: Record<BoothBookingStatus, number> = {
  available: 0xc6ff34,
  reserved: 0xf59e0b,
  booked: 0x7c3aed,
};

function createBoothHaloBorder(w: number, d: number, colorHex: number): {
  group: THREE.Group;
  material: THREE.MeshBasicMaterial;
} {
  const mat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.65,
    depthWrite: false,
  });
  const hg = new THREE.Group();
  const t = 0.09;
  const h = 0.03;

  const top = new THREE.Mesh(new THREE.BoxGeometry(w, h, t), mat);
  top.position.set(0, h / 2, -d / 2);
  const bot = new THREE.Mesh(new THREE.BoxGeometry(w, h, t), mat);
  bot.position.set(0, h / 2, d / 2);
  const left = new THREE.Mesh(new THREE.BoxGeometry(t, h, d), mat);
  left.position.set(-w / 2, h / 2, 0);
  const right = new THREE.Mesh(new THREE.BoxGeometry(t, h, d), mat);
  right.position.set(w / 2, h / 2, 0);

  hg.add(top, bot, left, right);
  return { group: hg, material: mat };
}

export function buildIceBsdExpo3D(params: {
  group: THREE.Group;
  unitBoxGeo: THREE.BufferGeometry;
  maxAniso: number;
  onTextureReady?: () => void;
}): IceBsdExpoResult {
  const { group, maxAniso, onTextureReady } = params;

  const boxGeo = new THREE.BoxGeometry(1, 1, 1);

  // Standardized Dark Obsidian + Purple + Lime palette matching Istora Senayan & Balai Sarbini
  const matHallFloor = new THREE.MeshStandardMaterial({ color: 0x06050d, roughness: 0.96, metalness: 0.0 });
  const matFoyerFloor = new THREE.MeshStandardMaterial({ color: 0x0e0c1d, roughness: 0.94, metalness: 0.02 });
  const matWallDark = new THREE.MeshStandardMaterial({ color: 0x0d0b1a, roughness: 0.92, metalness: 0.03 });
  const matCarpetPurple = new THREE.MeshStandardMaterial({ color: 0x26124d, roughness: 0.92, metalness: 0.02 });
  const matCarpetDeep = new THREE.MeshStandardMaterial({ color: 0x1d103c, roughness: 0.92, metalness: 0.02 });
  const matFnbFloor = new THREE.MeshStandardMaterial({ color: 0x21152e, roughness: 0.92, metalness: 0.02 });
  const matStageDeck = new THREE.MeshStandardMaterial({ color: 0x120f24, roughness: 0.92, metalness: 0.02 });
  const matStageTop = new THREE.MeshStandardMaterial({ color: 0x17132b, roughness: 0.94, metalness: 0.02 });
  const matLimeTrim = new THREE.MeshStandardMaterial({
    color: 0x8fb826,
    emissive: 0x334709,
    emissiveIntensity: 0.12,
    roughness: 0.72,
    metalness: 0.03,
  });
  const matPurpleGlow = new THREE.MeshStandardMaterial({
    color: 0x7c3aed,
    emissive: 0x2c115e,
    emissiveIntensity: 0.2,
    roughness: 0.65,
    metalness: 0.06,
  });
  const matTruss = new THREE.MeshStandardMaterial({ color: 0x7a85a8, roughness: 0.34, metalness: 0.76 });

  // Dynamic controllers shared across booths & videotrons so Sponsor Logo Upload updates everything live
  const dynamicTextureControllers: DynamicTextureController[] = [];
  const boothUnits: ExpoBoothUnit[] = [];
  const boothVisuals = new Map<
    string,
    {
      status: BoothBookingStatus;
      haloGroup: THREE.Group;
      haloMat: THREE.MeshBasicMaterial;
    }
  >();

  // 1. MAIN HALL SLAB + SOUTH ENTRANCE PLAZA (Zero ceiling, zero z-fighting!)
  const baseFloor = new THREE.Mesh(new THREE.PlaneGeometry(84, 112), matHallFloor);
  baseFloor.rotation.x = -Math.PI / 2;
  baseFloor.position.set(0, -0.01, 2);
  baseFloor.receiveShadow = true;
  group.add(baseFloor);

  const foyerDeck = new THREE.Mesh(boxGeo, matFoyerFloor);
  foyerDeck.scale.set(70, 0.06, 94);
  foyerDeck.position.set(0, 0.03, 2);
  foyerDeck.receiveShadow = true;
  group.add(foyerDeck);

  const perimBars: Array<[number, number, number, number, number]> = [
    [70, 1.3, 0.45, 0, -44.8],
    [0.45, 1.3, 94, -35, 2],
    [0.45, 1.3, 94, 35, 2],
    [22, 1.3, 0.45, -24, 48.8],
    [22, 1.3, 0.45, 24, 48.8],
  ];
  for (const [w, h, d, x, z] of perimBars) {
    const wall = new THREE.Mesh(boxGeo, matWallDark);
    wall.scale.set(w, h, d);
    wall.position.set(x, h / 2 + 0.06, z);
    group.add(wall);
  }

  const dividers: Array<[number, number, number, number]> = [
    [0.35, 62, -16.5, -5],
    [0.35, 62, 16.5, -5],
    [33.3, 0.35, 0, -18.5],
    [33.3, 0.35, 0, 3.5],
  ];
  for (const [w, d, x, z] of dividers) {
    const div = new THREE.Mesh(boxGeo, matWallDark);
    div.scale.set(w, 1.12, d);
    div.position.set(x, 0.06 + 0.56, z);
    group.add(div);

    const divCap = new THREE.Mesh(boxGeo, matPurpleGlow);
    divCap.scale.set(w + 0.04, 0.045, d + 0.04);
    divCap.position.set(x, 1.21, z);
    group.add(divCap);
  }

  // 2. THREE COLOR-CODED HALL BAYS
  const addBayCarpet = (w: number, d: number, x: number, z: number, mat: THREE.Material) => {
    const carpet = new THREE.Mesh(boxGeo, mat);
    carpet.scale.set(w, 0.05, d);
    carpet.position.set(x, 0.09, z);
    carpet.receiveShadow = true;
    group.add(carpet);
  };
  addBayCarpet(31.8, 20.4, 0, 14.5, matCarpetPurple);
  addBayCarpet(31.8, 20.4, 0, -7.5, matCarpetDeep);
  addBayCarpet(31.8, 20.8, 0, -30.0, matFnbFloor);

  // 3. SEAT & SPECTATOR TRACKING
  const seatTransforms: Array<{ x: number; y: number; z: number; yaw: number; colorHex: number }> = [];
  const crowdAnchors: SpectatorPlacement[] = [];
  let rngState = 48271;
  const rand = () => {
    rngState = (rngState * 16807) % 2147483647;
    return (rngState - 1) / 2147483646;
  };
  const pushSeatAndAttendee = (
    x: number,
    y: number,
    z: number,
    yaw: number,
    colorHex: number,
    occ = 0.86,
  ) => {
    seatTransforms.push({ x, y, z, yaw, colorHex });
    if (rand() < occ) {
      crowdAnchors.push({
        x: x + Math.sin(yaw) * 0.055,
        y: y + 0.19,
        z: z + Math.cos(yaw) * 0.055,
        yaw,
        phase: rand() * Math.PI * 2,
      });
    }
  };

  // 4. HALL 1 & HALL 2 CONFERENCE STAGES
  const buildConferenceStage = (
    stageZ: number,
    title: string,
    subtitle: string,
    isMain: boolean,
  ) => {
    const sg = new THREE.Group();
    sg.position.set(12.2, 0.115, stageZ);
    sg.rotation.y = -Math.PI / 2;

    const deckW = isMain ? 12.2 : 11.2;
    const deckD = 4.8;
    const stageH = isMain ? 1.15 : 0.95;

    const deck = new THREE.Mesh(boxGeo, matStageDeck);
    deck.scale.set(deckW, stageH, deckD);
    deck.position.y = stageH / 2;
    deck.receiveShadow = true;
    sg.add(deck);

    const deckTop = new THREE.Mesh(
      new THREE.PlaneGeometry(deckW - 0.32, deckD - 0.32),
      matStageTop,
    );
    deckTop.rotation.x = -Math.PI / 2;
    deckTop.position.y = stageH + 0.024;
    deckTop.receiveShadow = true;
    sg.add(deckTop);

    const lip = new THREE.Mesh(boxGeo, matLimeTrim);
    lip.scale.set(deckW + 0.1, 0.048, deckD + 0.1);
    lip.position.y = stageH - 0.028;
    sg.add(lip);

    const ledW = isMain ? 8.4 : 7.6;
    const ledH = isMain ? 4.4 : 3.9;
    const tex = createBrandedStageScreenTexture({
      title,
      subtitle,
      maxAniso,
      aspectRatio: ledW / ledH,
      onReady: onTextureReady,
    });
    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(ledW, ledH),
      new THREE.MeshBasicMaterial({ map: tex }),
    );
    screen.position.set(0, stageH + ledH / 2 + 0.32, -deckD * 0.25);
    sg.add(screen);

    const back = new THREE.Mesh(boxGeo, matWallDark);
    back.scale.set(ledW + 0.5, ledH + 0.5, 0.42);
    back.position.set(0, stageH + ledH / 2 + 0.32, -deckD * 0.25 - 0.26);
    sg.add(back);

    const trussY = stageH + ledH + 1.3;
    const truss = new THREE.Mesh(boxGeo, matTruss);
    truss.scale.set(deckW, 0.26, 0.26);
    truss.position.set(0, trussY, deckD * 0.25);
    sg.add(truss);

    placeScaledPropInGroup(sg, 'stage-lectern-podium', {
      x: 0,
      y: stageH + 0.024,
      z: 0.9,
      widthMeters: 2.0,
      depthMeters: 1.4,
      heightScale: 1,
      onTextureReady,
    });

    group.add(sg);

    if (isMain) {
      const lightGroup = new THREE.Group();
      lightGroup.position.set(12.2, 0.115, stageZ);
      lightGroup.rotation.y = -Math.PI / 2;
      buildIstoraStageLightingTemplate({
        group: lightGroup,
        stageZ: 0,
        stageH,
        trussY,
        beamStartZ: deckD * 0.25,
        isCenter: false,
        intensityScale: 0.36,
        beamSpread: 4.5,
      });
      group.add(lightGroup);
    }
  };

  buildConferenceStage(14.5, 'MAIN CONFERENCE', 'ICE BSD · NUSANTARA HALL 1', true);
  buildConferenceStage(-7.5, 'BREAKOUT STAGE 2', 'CUSTOMER GROWTH · HALL 2', false);

  for (const bayZ of [14.5, -7.5]) {
    for (let x = -13.2; x <= 6.2; x += 1.25) {
      for (let zOff = -7.6; zOff <= 7.6; zOff += 0.92) {
        if (Math.abs(zOff) < 1.15) continue;
        pushSeatAndAttendee(x, 0.115, bayZ + zOff, Math.PI / 2, x > 1.0 ? 0x6d28d9 : 0x4c1d95, 0.85);
      }
    }
  }

  // Helper to place an interactive, clickable Expo/F&B Booth with status halo + visitor/inside POV camera poses
  const registerExpoBooth = (cfg: {
    id: string;
    code: string;
    label: string;
    categoryLabel: string;
    dimensions: string;
    status: BoothBookingStatus;
    tenantName: string;
    priceIdr: string;
    powerSpec: string;
    assetId: string;
    x: number;
    y: number;
    z: number;
    widthMeters: number;
    depthMeters: number;
    heightScale?: number;
    rotY?: number;
    visitorDist?: number;
    menuItems?: Array<{ name: string; price: string }>;
  }) => {
    const yaw = cfg.rotY ?? 0;
    const fwdX = Math.sin(yaw);
    const fwdZ = Math.cos(yaw);
    const vDist = cfg.visitorDist ?? 4.6;

    const unit: ExpoBoothUnit = {
      id: cfg.id,
      code: cfg.code,
      label: cfg.label,
      categoryLabel: cfg.categoryLabel,
      dimensions: cfg.dimensions,
      status: cfg.status,
      tenantName: cfg.tenantName,
      priceIdr: cfg.priceIdr,
      powerSpec: cfg.powerSpec,
      worldX: cfg.x,
      worldY: cfg.y,
      worldZ: cfg.z,
      facingYaw: yaw,
      visitorPos: new THREE.Vector3(
        cfg.x + fwdX * vDist,
        cfg.y + 1.66,
        cfg.z + fwdZ * vDist,
      ),
      visitorLook: new THREE.Vector3(cfg.x, cfg.y + 1.48, cfg.z),
      insidePos: new THREE.Vector3(
        cfg.x - fwdX * 0.28,
        cfg.y + 1.68,
        cfg.z - fwdZ * 0.28,
      ),
      insideLook: new THREE.Vector3(
        cfg.x + fwdX * 9.5,
        cfg.y + 1.54,
        cfg.z + fwdZ * 9.5,
      ),
    };
    boothUnits.push(unit);

    const boothGroup = placeScaledPropInGroup(group, cfg.assetId, {
      x: cfg.x,
      y: cfg.y,
      z: cfg.z,
      widthMeters: cfg.widthMeters,
      depthMeters: cfg.depthMeters,
      heightScale: cfg.heightScale,
      rotY: yaw,
      onTextureReady,
      meta: {
        boothTitle: `${cfg.code} · ${cfg.status === 'available' ? 'OPEN SLOT' : cfg.tenantName}`,
        boothSub: `${cfg.dimensions} · ${cfg.priceIdr}`,
        menuItems: cfg.menuItems,
        dynamicControllersOut: dynamicTextureControllers,
      },
    });

    // Tag all child meshes for instant raycast click picking in 3D viewer
    boothGroup.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        child.userData.expoBoothId = cfg.id;
      }
    });

    // Status floor halo ring around booth perimeter
    const halo = createBoothHaloBorder(
      cfg.widthMeters + 0.36,
      cfg.depthMeters + 0.36,
      STATUS_COLORS[cfg.status],
    );
    halo.group.position.set(cfg.x, cfg.y + 0.015, cfg.z);
    halo.group.rotation.y = yaw;
    group.add(halo.group);
    boothVisuals.set(cfg.id, {
      status: cfg.status,
      haloGroup: halo.group,
      haloMat: halo.material,
    });
  };

  // 5. HALL 3 — FOOD & BEVERAGE GAZEBO BOOTHS (Full Purple + Individual LED Menu Screens!)
  const fnbConfigs: Array<{
    code: string;
    x: number;
    status: BoothBookingStatus;
    tenantName: string;
    priceIdr: string;
    menuItems: Array<{ name: string; price: string }>;
  }> = [
    {
      code: 'FNB-01',
      x: -11.5,
      status: 'booked',
      tenantName: 'KOPI NUSANTARA',
      priceIdr: 'Rp 18 Jt',
      menuItems: [
        { name: 'GULA AREN LATTE', price: '35K' },
        { name: 'COLD BREW TONIC', price: '38K' },
        { name: 'MATCHA OAT ICED', price: '42K' },
        { name: 'BUTTER CROISSANT', price: '32K' },
      ],
    },
    {
      code: 'FNB-02',
      x: -4.2,
      status: 'available',
      tenantName: 'SLOT TERSEDIA',
      priceIdr: 'Rp 18 Jt',
      menuItems: [
        { name: 'SIGNATURE COFFEE', price: '35K' },
        { name: 'CHICKEN KATSU BOWL', price: '55K' },
        { name: 'ICED LYCHEE TEA', price: '28K' },
        { name: 'CHURROS PACK', price: '30K' },
      ],
    },
    {
      code: 'FNB-03',
      x: 4.2,
      status: 'reserved',
      tenantName: 'BURGER STUDIO',
      priceIdr: 'Rp 18 Jt',
      menuItems: [
        { name: 'SMASH WAGYU BURGER', price: '65K' },
        { name: 'TRUFFLE FRIES', price: '38K' },
        { name: 'COLA ZERO / SODA', price: '20K' },
        { name: 'COMBO MEAL BOX', price: '79K' },
      ],
    },
    {
      code: 'FNB-04',
      x: 11.5,
      status: 'booked',
      tenantName: 'GELATO CLUB',
      priceIdr: 'Rp 18 Jt',
      menuItems: [
        { name: 'DOUBLE SCOOP CUP', price: '45K' },
        { name: 'PISTACHIO GELATO', price: '50K' },
        { name: 'AFFOGATO ESPRESSO', price: '48K' },
        { name: 'MINERAL SPARKLING', price: '18K' },
      ],
    },
  ];

  for (const fnb of fnbConfigs) {
    registerExpoBooth({
      id: `booth-${fnb.code.toLowerCase()}`,
      code: fnb.code,
      label: `Gazebo ${fnb.code}`,
      categoryLabel: 'F&B Gazebo Tent + Screen',
      dimensions: '4 × 3 m',
      status: fnb.status,
      tenantName: fnb.tenantName,
      priceIdr: fnb.priceIdr,
      powerSpec: '16A · 3.500W + Kitchen MCB',
      assetId: 'booth-fnb-kiosk',
      x: fnb.x,
      y: 0.115,
      z: -37.2,
      widthMeters: 4.6,
      depthMeters: 2.8,
      heightScale: 1.06,
      rotY: 0,
      visitorDist: 4.8,
      menuItems: fnb.menuItems,
    });
  }

  for (const tx of [-10.2, -4.2, 4.2, 10.2]) {
    for (const tz of [-30.0, -24.2]) {
      placeScaledPropInGroup(group, 'furn-conf-table', {
        x: tx,
        y: 0.115,
        z: tz,
        widthMeters: 3.4,
        depthMeters: 2.0,
        onTextureReady,
      });
      crowdAnchors.push({ x: tx - 0.85, y: 0.55, z: tz - 0.78, yaw: 0, phase: rand() * 6 });
      crowdAnchors.push({ x: tx + 0.85, y: 0.55, z: tz + 0.78, yaw: Math.PI, phase: rand() * 6 });
    }
  }
  for (const cx of [-7.2, 7.2]) {
    placeScaledPropInGroup(group, 'furn-cocktail-table', {
      x: cx,
      y: 0.115,
      z: -33.4,
      widthMeters: 2.8,
      depthMeters: 1.6,
      onTextureReady,
    });
  }

  // 6. WEST CORRIDOR — 3 EXPERT CLASS PODS + VVIP / GREEN ROOM LOUNGE
  const expertPods = [
    { z: 6.5, label: 'EXPERT CLASS 1' },
    { z: -2.5, label: 'EXPERT CLASS 2' },
    { z: -11.5, label: 'EXPERT CLASS 3' },
  ];
  for (const pod of expertPods) {
    const pg = new THREE.Group();
    pg.position.set(-25.5, 0.06, pod.z);
    pg.rotation.y = Math.PI / 2;
    const pad = new THREE.Mesh(boxGeo, matCarpetDeep);
    pad.scale.set(7.4, 0.08, 9.2);
    pad.position.y = 0.04;
    pg.add(pad);

    const miniTex = createBrandedStageScreenTexture({
      title: pod.label,
      subtitle: 'Workshop Session',
      maxAniso,
      aspectRatio: 5.6 / 2.6,
      onReady: onTextureReady,
    });
    const miniScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(5.6, 2.6),
      new THREE.MeshBasicMaterial({ map: miniTex }),
    );
    miniScreen.position.set(0, 2.3, -4.1);
    pg.add(miniScreen);
    group.add(pg);

    for (let px = -27.6; px <= -22.2; px += 1.25) {
      for (let pz = pod.z - 2.3; pz <= pod.z + 2.3; pz += 0.95) {
        pushSeatAndAttendee(px, 0.14, pz, -Math.PI / 2, 0x5b21b6, 0.8);
      }
    }
  }

  addBayCarpet(13.5, 18.0, -25.8, -29.0, matCarpetPurple);
  placeScaledPropInGroup(group, 'furn-vip-sofa', {
    x: -26.2,
    y: 0.115,
    z: -32.2,
    widthMeters: 4.5,
    depthMeters: 3.4,
    rotY: Math.PI / 2,
    onTextureReady,
  });
  placeScaledPropInGroup(group, 'furn-round-banquet', {
    x: -25.6,
    y: 0.115,
    z: -24.5,
    widthMeters: 3.2,
    depthMeters: 3.2,
    onTextureReady,
  });

  // 7. EAST CORRIDOR — EXHIBITION BOOTHS WITH WIDE WALKABLE AISLE DOWN X=25.0
  const smallZ = [-33.0, -27.5, -22.0];
  const smallTenants: Array<[BoothBookingStatus, string]> = [
    ['booked', 'CLOUDPAY ID'],
    ['available', 'SLOT TERSEDIA'],
    ['reserved', 'KILAT LOGISTIK'],
    ['available', 'SLOT TERSEDIA'],
    ['booked', 'DATAKU AI'],
    ['booked', 'FINTECH PLUS'],
  ];
  smallZ.forEach((bz, idx) => {
    const eastMeta = smallTenants[idx * 2];
    const westMeta = smallTenants[idx * 2 + 1];
    registerExpoBooth({
      id: `booth-s-0${idx * 2 + 1}`,
      code: `S-0${idx * 2 + 1}`,
      label: `Shell S-0${idx * 2 + 1}`,
      categoryLabel: 'Shell Scheme 2×2m',
      dimensions: '2 × 2 m',
      status: eastMeta[0],
      tenantName: eastMeta[1],
      priceIdr: 'Rp 12 Jt',
      powerSpec: '2A · 450W + 2 Spot LED',
      assetId: 'booth-expo-2x2',
      x: 30.8,
      y: 0.06,
      z: bz,
      widthMeters: 3.2,
      depthMeters: 3.2,
      rotY: -Math.PI / 2,
      visitorDist: 4.5,
    });
    registerExpoBooth({
      id: `booth-s-0${idx * 2 + 2}`,
      code: `S-0${idx * 2 + 2}`,
      label: `Shell S-0${idx * 2 + 2}`,
      categoryLabel: 'Shell Scheme 2×2m',
      dimensions: '2 × 2 m',
      status: westMeta[0],
      tenantName: westMeta[1],
      priceIdr: 'Rp 12 Jt',
      powerSpec: '2A · 450W + 2 Spot LED',
      assetId: 'booth-expo-2x2',
      x: 19.8,
      y: 0.06,
      z: bz,
      widthMeters: 3.0,
      depthMeters: 3.0,
      rotY: Math.PI / 2,
      visitorDist: 4.3,
    });
  });

  const medZ = [-11.5, -4.5, 2.5];
  const medTenants: Array<[BoothBookingStatus, string]> = [
    ['booked', 'NOVA TELECOM'],
    ['available', 'SLOT TERSEDIA'],
    ['reserved', 'BANK NUSANTARA'],
    ['booked', 'ASTRA DIGITAL'],
    ['available', 'SLOT TERSEDIA'],
    ['reserved', 'GARUDA PAY'],
  ];
  medZ.forEach((bz, idx) => {
    const eastMeta = medTenants[idx * 2];
    const westMeta = medTenants[idx * 2 + 1];
    registerExpoBooth({
      id: `booth-m-0${idx * 2 + 1}`,
      code: `M-0${idx * 2 + 1}`,
      label: `Standard M-0${idx * 2 + 1}`,
      categoryLabel: 'Standard Booth 3×3m',
      dimensions: '3 × 3 m',
      status: eastMeta[0],
      tenantName: eastMeta[1],
      priceIdr: 'Rp 24 Jt',
      powerSpec: '6A · 1.300W + Downlight',
      assetId: 'booth-expo-3x3',
      x: 30.6,
      y: 0.06,
      z: bz,
      widthMeters: 4.0,
      depthMeters: 4.0,
      rotY: -Math.PI / 2,
      visitorDist: 5.0,
    });
    registerExpoBooth({
      id: `booth-m-0${idx * 2 + 2}`,
      code: `M-0${idx * 2 + 2}`,
      label: `Standard M-0${idx * 2 + 2}`,
      categoryLabel: 'Standard Booth 3×3m',
      dimensions: '3 × 3 m',
      status: westMeta[0],
      tenantName: westMeta[1],
      priceIdr: 'Rp 24 Jt',
      powerSpec: '6A · 1.300W + Downlight',
      assetId: 'booth-expo-3x3',
      x: 19.8,
      y: 0.06,
      z: bz,
      widthMeters: 3.6,
      depthMeters: 3.6,
      rotY: Math.PI / 2,
      visitorDist: 4.8,
    });
  });

  registerExpoBooth({
    id: 'booth-pav-01',
    code: 'PAV-01',
    label: 'Sponsor Pavilion PAV-01',
    categoryLabel: 'Platinum Pavilion 6×3m',
    dimensions: '6 × 3 m',
    status: 'booked',
    tenantName: 'MAIN PARTNER TECH',
    priceIdr: 'Rp 58 Jt',
    powerSpec: '16A · 3.500W · 3 Spot LED',
    assetId: 'booth-expo-6x3',
    x: 29.5,
    y: 0.06,
    z: 12.5,
    widthMeters: 7.2,
    depthMeters: 4.0,
    rotY: -Math.PI / 2,
    visitorDist: 5.8,
  });

  registerExpoBooth({
    id: 'booth-pav-02',
    code: 'PAV-02',
    label: 'Sponsor Pavilion PAV-02',
    categoryLabel: 'Platinum Pavilion 6×3m',
    dimensions: '6 × 3 m',
    status: 'available',
    tenantName: 'SLOT TERSEDIA',
    priceIdr: 'Rp 58 Jt',
    powerSpec: '16A · 3.500W · 3 Spot LED',
    assetId: 'booth-expo-6x3',
    x: 29.5,
    y: 0.06,
    z: 21.5,
    widthMeters: 7.2,
    depthMeters: 4.0,
    rotY: -Math.PI / 2,
    visitorDist: 5.8,
  });

  // 8. SOUTH FOYER CONCOURSE — CURVED MAIN GATE ARCH + ACTIVATION + REGISTRATION + ESCALATORS
  placeScaledPropInGroup(group, 'booth-gate-arch', {
    x: 0,
    y: 0.06,
    z: 40.5,
    widthMeters: 12.2,
    depthMeters: 5.8,
    heightScale: 1.08,
    onTextureReady,
  });

  registerExpoBooth({
    id: 'booth-act-01',
    code: 'ACT-01',
    label: 'Activation Island ACT-01',
    categoryLabel: 'Foyer Anchor Pavilion 6×3m',
    dimensions: '6 × 3 m',
    status: 'reserved',
    tenantName: 'TIXFLY REWARDS',
    priceIdr: 'Rp 65 Jt',
    powerSpec: '16A · 3.500W · Prime Gate',
    assetId: 'booth-expo-6x3',
    x: -7.5,
    y: 0.06,
    z: 30.8,
    widthMeters: 7.4,
    depthMeters: 3.8,
    rotY: 0,
    visitorDist: 5.8,
  });

  placeScaledPropInGroup(group, 'booth-registration', {
    x: 9.5,
    y: 0.06,
    z: 31.8,
    widthMeters: 6.4,
    depthMeters: 2.2,
    onTextureReady,
  });
  placeScaledPropInGroup(group, 'booth-escalator', {
    x: -26.5,
    y: 0.06,
    z: 26.0,
    widthMeters: 3.8,
    depthMeters: 8.6,
    onTextureReady,
  });
  placeScaledPropInGroup(group, 'booth-escalator', {
    x: 26.5,
    y: 0.06,
    z: 33.0,
    widthMeters: 3.8,
    depthMeters: 8.6,
    onTextureReady,
  });

  // 9. STRATEGIC HALL LED VIDEOTRON PLACEMENTS (4 non-blocking 16:9 LED Totems)
  const videotronSlots: Array<{
    x: number;
    y: number;
    z: number;
    w: number;
    d: number;
    rotY: number;
    headline: string;
    subline: string;
  }> = [
    {
      x: 0,
      y: 0.115,
      z: -41.0,
      w: 5.0,
      d: 1.5,
      rotY: 0,
      headline: 'F&B PLAZA DIRECTORY',
      subline: 'TENANT FNB-01 S/D FNB-04 · CASHLESS TIXPAY',
    },
    {
      x: 25.0,
      y: 0.06,
      z: -38.6,
      w: 4.8,
      d: 1.4,
      rotY: 0,
      headline: 'EXPO AISLE NORTH GATE',
      subline: 'SHELL 2×2 · STANDARD 3×3 · PLATINUM PAVILION',
    },
    {
      x: 16.2,
      y: 0.06,
      z: 26.8,
      w: 4.6,
      d: 1.4,
      rotY: -0.58,
      headline: 'SPONSOR SPOTLIGHT',
      subline: 'EXPO CORRIDOR KE KANAN · HALL 1 KE TENGAH',
    },
    {
      x: -18.2,
      y: 0.06,
      z: 17.5,
      w: 4.6,
      d: 1.4,
      rotY: 0.72,
      headline: 'WORKSHOP & VIP LOUNGE',
      subline: 'EXPERT CLASS 1–3 · VVIP & GREEN ROOM',
    },
  ];
  for (const vt of videotronSlots) {
    placeScaledPropInGroup(group, 'stage-videotron-totem', {
      x: vt.x,
      y: vt.y,
      z: vt.z,
      widthMeters: vt.w,
      depthMeters: vt.d,
      rotY: vt.rotY,
      onTextureReady,
      meta: {
        boothTitle: vt.headline,
        boothSub: vt.subline,
        dynamicControllersOut: dynamicTextureControllers,
      },
    });
  }

  // 10. CALIBRATED CORRIDOR & F&B POINT LIGHTS (5 total hardware lights, safe WebGL cap!)
  const corridorLights: Array<[number, number, number, number, number, number]> = [
    [-7.5, 4.2, -33.5, 0xd8b4fe, 5.2, 18],
    [7.5, 4.2, -33.5, 0xd8b4fe, 5.2, 18],
    [25.0, 4.4, -27.5, 0xe9d5ff, 5.8, 19],
    [25.0, 4.4, -4.5, 0xe9d5ff, 5.8, 19],
    [25.0, 4.8, 17.0, 0xc4b5fd, 6.2, 21],
  ];
  for (const [lx, ly, lz, colHex, intensity, dist] of corridorLights) {
    const pt = new THREE.PointLight(colHex, intensity, dist, 2);
    pt.position.set(lx, ly, lz);
    group.add(pt);
  }

  // 11. VISITOR FOOT-TRAFFIC FLOW CHEVRON PATHWAY OVERLAY (Toggleable in HUD)
  const trafficFlowGroup = new THREE.Group();
  trafficFlowGroup.visible = false;
  const flowMat = new THREE.MeshBasicMaterial({
    color: 0xc6ff34,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
  });
  const addFlowChevron = (x: number, y: number, z: number, yaw: number) => {
    const cg = new THREE.Group();
    cg.position.set(x, y, z);
    cg.rotation.y = yaw;
    const armL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.02, 0.85), flowMat);
    armL.position.set(-0.24, 0, 0);
    armL.rotation.y = 0.55;
    const armR = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.02, 0.85), flowMat);
    armR.position.set(0.24, 0, 0);
    armR.rotation.y = -0.55;
    cg.add(armL, armR);
    trafficFlowGroup.add(cg);
  };
  // Main Gate -> Concourse North
  for (let z = 44.5; z >= 28.5; z -= 3.2) addFlowChevron(0, 0.08, z, 0);
  // Concourse East -> Expo Corridor Entry
  for (let x = 3.5; x <= 23.0; x += 3.9) addFlowChevron(x, 0.08, 27.2, -Math.PI / 2);
  // Expo Corridor Northward Loop
  for (let z = 23.0; z >= -34.0; z -= 4.2) addFlowChevron(25.0, 0.08, z, 0);
  // Concourse Center -> Hall 1 Main Stage Aisle
  for (let z = 25.0; z >= 16.0; z -= 3.0) addFlowChevron(-9.5, 0.13, z, 0);
  // West Corridor -> F&B Plaza
  for (let z = -19.5; z >= -33.5; z -= 3.5) addFlowChevron(0, 0.13, z, 0);
  group.add(trafficFlowGroup);

  // Full-height standardized standing visitors placed cleanly in walkable corridors & entrance foyer
  const standingVisitorSpots: Array<[number, number, number]> = [
    [-2.1, 41.2, 0.2],
    [1.8, 39.4, -0.3],
    [-1.4, 36.8, 0.4],
    [2.4, 35.6, -0.5],
    [-6.2, 34.4, 2.8],
    [-8.9, 34.1, 3.0],
    [7.8, 34.5, -2.9],
    [10.9, 34.2, 2.9],
    [-15.2, 33.0, 0.7],
    [15.4, 33.8, -0.8],
    [-3.2, 27.8, 0.2],
    [3.5, 27.5, -0.3],
    [24.3, -29.5, -1.4],
    [25.7, -25.0, 1.5],
    [24.1, -21.0, -1.2],
    [25.6, -9.8, 1.4],
    [24.2, -4.2, -1.6],
    [25.5, 1.5, 1.2],
    [24.6, 13.8, 1.5],
    [25.4, 19.8, 1.3],
    [-1.4, -34.2, 2.6],
    [1.5, -29.2, -2.5],
    [-1.6, -24.5, 0.4],
  ];
  for (const [vx, vz, vyaw] of standingVisitorSpots) {
    crowdAnchors.push({
      x: vx,
      y: 0.06,
      z: vz,
      yaw: vyaw,
      phase: rand() * Math.PI * 2,
      standing: true,
    });
  }

  // 12. INSTANCED ISTORA-STANDARD SEATS & HUMAN CROWD
  const chairGeo = createChairGeometry();
  const seatMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.88,
    metalness: 0.04,
  });
  const safeSeatCount = Math.max(1, seatTransforms.length);
  const seatMesh = new THREE.InstancedMesh(chairGeo, seatMat, safeSeatCount);
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();

  for (let i = 0; i < seatTransforms.length; i++) {
    const s = seatTransforms[i];
    dummy.position.set(s.x, s.y, s.z);
    dummy.rotation.set(0, s.yaw, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    seatMesh.setMatrixAt(i, dummy.matrix);
    col.setHex(s.colorHex);
    seatMesh.setColorAt(i, col);
  }
  seatMesh.instanceMatrix.needsUpdate = true;
  if (seatMesh.instanceColor) seatMesh.instanceColor.needsUpdate = true;
  seatMesh.computeBoundingSphere();
  group.add(seatMesh);

  const crowd = createStandardSpectatorMeshes(crowdAnchors);
  group.add(crowd.bodyMesh, crowd.headMesh);

  let currentFilter: 'all' | BoothBookingStatus = 'all';
  let currentSelectedBoothId: string | null = null;

  const refreshBoothVisualStates = () => {
    for (const [id, vis] of boothVisuals.entries()) {
      const isSelected = id === currentSelectedBoothId;
      const matchesFilter = currentFilter === 'all' || vis.status === currentFilter;
      if (isSelected) {
        vis.haloMat.color.setHex(0xffffff);
        vis.haloMat.opacity = 1;
        vis.haloGroup.scale.setScalar(1.03);
      } else {
        vis.haloMat.color.setHex(STATUS_COLORS[vis.status]);
        vis.haloMat.opacity = matchesFilter ? 0.78 : 0.12;
        vis.haloGroup.scale.setScalar(1);
      }
    }
  };
  refreshBoothVisualStates();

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
    expoController: {
      boothUnits,
      applySponsorLogo: (img: HTMLImageElement | null) => {
        for (const ctrl of dynamicTextureControllers) {
          ctrl.redraw(img);
        }
      },
      setBoothStatusFilter: (filter: 'all' | BoothBookingStatus) => {
        currentFilter = filter;
        refreshBoothVisualStates();
      },
      setTrafficFlowVisible: (visible: boolean) => {
        trafficFlowGroup.visible = visible;
      },
      highlightSelectedBooth: (boothId: string | null) => {
        currentSelectedBoothId = boothId;
        refreshBoothVisualStates();
      },
    },
  };
}

