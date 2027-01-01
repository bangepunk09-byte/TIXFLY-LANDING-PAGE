import * as THREE from 'three';
import { addSmoothBoothSpotlightRig } from './concertLightingTemplate';
import {
  createBoothBrandTexture,
  createFeatherFlagTexture,
  createGateLegChevronTexture,
  createGateShoulderRingsTexture,
  createMainGateBannerTexture,
  createVideotronTexture,
  type DynamicTextureController,
} from './stageScreenLogo';

export interface BuiltEventProp3D {
  group: THREE.Group;
  baseWidth: number;
  baseDepth: number;
}

export interface EventPropMeta {
  boothTitle?: string;
  boothSub?: string;
  menuItems?: Array<{ name: string; price: string }>;
  dynamicControllersOut?: DynamicTextureController[];
  scaleAspectXY?: number;
}

const BASE_PROP_FOOTPRINT: Record<string, { w: number; d: number }> = {
  'music-drum-kit': { w: 3.0, d: 2.4 },
  'music-keyboard': { w: 2.0, d: 1.4 },
  'music-guitar-amp': { w: 1.8, d: 1.5 },
  'music-dj-booth': { w: 3.2, d: 1.8 },
  'music-pa-tower': { w: 2.2, d: 2.2 },
  'booth-gate-arch': { w: 10.6, d: 5.4 },
  'booth-expo-2x2': { w: 2.4, d: 2.4 },
  'booth-expo-3x3': { w: 3.4, d: 3.4 },
  'booth-expo-6x3': { w: 6.2, d: 3.4 },
  'booth-fnb-kiosk': { w: 4.5, d: 2.8 },
  'stage-videotron-totem': { w: 4.4, d: 1.4 },
  'booth-registration': { w: 5.2, d: 2.0 },
  'booth-escalator': { w: 3.6, d: 8.2 },
  'furn-round-banquet': { w: 2.5, d: 2.5 },
  'furn-conf-table': { w: 3.4, d: 2.0 },
  'furn-cocktail-table': { w: 2.8, d: 1.6 },
  'furn-vip-sofa': { w: 3.8, d: 3.0 },
  'furn-barricade': { w: 5.0, d: 1.0 },
  'stage-lectern-podium': { w: 2.2, d: 1.6 },
  'stage-lighting-truss': { w: 5.5, d: 1.6 },
};

/**
 * Fresh per-prop dark obsidian / royal-purple / lime PBR palette standardized to match
 * Istora Senayan & Balai Sarbini (never shared across disposeGroup boundaries).
 */
function createPropPalette() {
  return {
    obsidian: new THREE.MeshStandardMaterial({ color: 0x110e22, roughness: 0.9, metalness: 0.04 }),
    slateDark: new THREE.MeshStandardMaterial({ color: 0x1a1632, roughness: 0.86, metalness: 0.08 }),
    canopyRoof: new THREE.MeshStandardMaterial({ color: 0x151129, roughness: 0.9, metalness: 0.05 }),
    purpleDeep: new THREE.MeshStandardMaterial({ color: 0x331666, roughness: 0.86, metalness: 0.04 }),
    purpleMain: new THREE.MeshStandardMaterial({ color: 0x5b21b6, roughness: 0.78, metalness: 0.06 }),
    purpleBright: new THREE.MeshStandardMaterial({
      color: 0x7c3aed,
      emissive: 0x2b1058,
      emissiveIntensity: 0.18,
      roughness: 0.65,
      metalness: 0.08,
    }),
    purpleGazebo: new THREE.MeshStandardMaterial({
      color: 0x5d25c4,
      emissive: 0x210c4a,
      emissiveIntensity: 0.12,
      roughness: 0.78,
      metalness: 0.04,
    }),
    limeTrim: new THREE.MeshStandardMaterial({
      color: 0x98c928,
      emissive: 0x334709,
      emissiveIntensity: 0.14,
      roughness: 0.65,
      metalness: 0.05,
    }),
    chrome: new THREE.MeshStandardMaterial({ color: 0x9aa6c4, roughness: 0.34, metalness: 0.75 }),
    brass: new THREE.MeshStandardMaterial({ color: 0xd9aa3f, roughness: 0.32, metalness: 0.76 }),
    whiteScreen: new THREE.MeshStandardMaterial({
      color: 0xdcd6f7,
      emissive: 0x3a2f66,
      emissiveIntensity: 0.15,
      roughness: 0.5,
      metalness: 0.02,
    }),
    ledFixtureBar: new THREE.MeshStandardMaterial({
      color: 0xf4f0ff,
      emissive: 0xc4b5fd,
      emissiveIntensity: 1.35,
      roughness: 0.25,
    }),
    cyanAccent: new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0c4a6e,
      emissiveIntensity: 0.2,
      roughness: 0.55,
      metalness: 0.1,
    }),
    amberAccent: new THREE.MeshStandardMaterial({
      color: 0xea9315,
      emissive: 0x5c2909,
      emissiveIntensity: 0.16,
      roughness: 0.68,
      metalness: 0.06,
    }),
    glassDark: new THREE.MeshStandardMaterial({
      color: 0x262146,
      roughness: 0.24,
      metalness: 0.18,
      transparent: true,
      opacity: 0.68,
      depthWrite: false,
    }),
  };
}

function addBox(
  parent: THREE.Object3D,
  mat: THREE.Material,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  rotY = 0,
  rotX = 0,
  rotZ = 0,
) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  if (rotY) m.rotation.y = rotY;
  if (rotX) m.rotation.x = rotX;
  if (rotZ) m.rotation.z = rotZ;
  parent.add(m);
  return m;
}

function addCyl(
  parent: THREE.Object3D,
  mat: THREE.Material,
  rt: number,
  rb: number,
  h: number,
  x: number,
  y: number,
  z: number,
  segs = 14,
  rotX = 0,
  rotZ = 0,
) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, segs), mat);
  m.position.set(x, y, z);
  if (rotX) m.rotation.x = rotX;
  if (rotZ) m.rotation.z = rotZ;
  parent.add(m);
  return m;
}

/** Four separate perimeter trim rails so floor pads & canopies never z-fight or turn solid neon */
function addPerimeterTrim(
  parent: THREE.Object3D,
  mat: THREE.Material,
  w: number,
  d: number,
  y: number,
  thick = 0.08,
  height = 0.05,
) {
  addBox(parent, mat, w, height, thick, 0, y, -d / 2 + thick / 2);
  addBox(parent, mat, w, height, thick, 0, y, d / 2 - thick / 2);
  addBox(parent, mat, thick, height, Math.max(0.05, d - thick * 2), -w / 2 + thick / 2, y, 0);
  addBox(parent, mat, thick, height, Math.max(0.05, d - thick * 2), w / 2 - thick / 2, y, 0);
}

/**
 * Standardized smooth Fresnel volumetric spotlights + radial floor wash matching Main Stage lighting.
 */
function addBoothLighting(
  parent: THREE.Object3D,
  p: ReturnType<typeof createPropPalette>,
  opts: { width: number; ceilingY: number; zBar: number; accentHex?: number; beamIntensity?: number },
) {
  addSmoothBoothSpotlightRig({
    parent,
    fixtureBodyMat: p.obsidian,
    ledBarMat: p.ledFixtureBar,
    width: opts.width,
    ceilingY: opts.ceilingY,
    zBar: opts.zBar,
    colorHex: opts.accentHex ?? 0xc4b5fd,
    beamIntensity: opts.beamIntensity ?? 0.09,
  });
}

/** Builds a curved sail/feather flag geometry with clean 0..1 UVs for canvas artwork */
function createFeatherBladeGeometry(width: number, height: number): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.42);
  shape.lineTo(0, height - 0.55);
  shape.quadraticCurveTo(0.05, height, width * 0.65, height - 0.04);
  shape.quadraticCurveTo(width, height - 0.14, width, height * 0.58);
  shape.lineTo(width * 0.94, 0.56);
  shape.quadraticCurveTo(width * 0.52, 0.36, 0, 0.42);

  const geo = new THREE.ShapeGeometry(shape, 16);
  const pos = geo.attributes.position;
  const uvArr = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i);
    const py = pos.getY(i);
    uvArr[i * 2] = THREE.MathUtils.clamp(px / width, 0, 1);
    uvArr[i * 2 + 1] = THREE.MathUtils.clamp((py - 0.4) / (height - 0.4), 0, 1);
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
  geo.computeVertexNormals();
  return geo;
}

export function buildEventProp3D(
  assetId: string,
  onTextureReady?: () => void,
  meta?: EventPropMeta,
): BuiltEventProp3D {
  const p = createPropPalette();
  const g = new THREE.Group();
  const ax = Math.max(0.4, Math.min(2.8, meta?.scaleAspectXY ?? 1));

  const registerCtrl = (ctrl: DynamicTextureController) => {
    meta?.dynamicControllersOut?.push(ctrl);
    return ctrl;
  };

  switch (assetId) {
    case 'music-drum-kit': {
      addBox(g, p.purpleDeep, 2.9, 0.04, 2.3, 0, 0.02, 0);
      addBox(g, p.limeTrim, 2.9, 0.03, 0.06, 0, 0.055, 1.12);
      // Kick drum shell + proud front/rear white resonant heads (non-overlapping)
      addCyl(g, p.purpleBright, 0.42, 0.42, 0.46, 0, 0.46, 0.12, 18, Math.PI / 2, 0);
      addCyl(g, p.whiteScreen, 0.38, 0.38, 0.04, 0, 0.46, 0.36, 18, Math.PI / 2, 0);
      addCyl(g, p.whiteScreen, 0.38, 0.38, 0.04, 0, 0.46, -0.12, 18, Math.PI / 2, 0);
      // Twin rack toms
      addCyl(g, p.purpleBright, 0.17, 0.17, 0.22, -0.22, 0.94, 0.1, 14, 0.35, 0);
      addCyl(g, p.purpleBright, 0.19, 0.19, 0.24, 0.22, 0.94, 0.1, 14, 0.35, 0);
      // Floor tom & Snare
      addCyl(g, p.purpleBright, 0.24, 0.24, 0.42, -0.58, 0.54, -0.15, 14);
      addCyl(g, p.chrome, 0.18, 0.18, 0.12, 0.42, 0.74, -0.22, 14);
      addCyl(g, p.chrome, 0.025, 0.025, 0.66, 0.42, 0.37, -0.22, 8);
      // Cymbals & stands
      addCyl(g, p.chrome, 0.02, 0.02, 1.08, 0.76, 0.56, -0.08, 8);
      addCyl(g, p.brass, 0.22, 0.22, 0.02, 0.76, 1.11, -0.08, 16);
      addCyl(g, p.chrome, 0.02, 0.02, 1.3, -0.68, 0.67, 0.32, 8);
      addCyl(g, p.brass, 0.28, 0.28, 0.02, -0.68, 1.34, 0.32, 16, 0.18, -0.1);
      addCyl(g, p.chrome, 0.02, 0.02, 1.36, 0.68, 0.7, 0.36, 8);
      addCyl(g, p.brass, 0.3, 0.3, 0.02, 0.68, 1.39, 0.36, 16, 0.15, 0.12);
      // Drum throne
      addCyl(g, p.chrome, 0.025, 0.03, 0.46, 0, 0.27, -0.65, 8);
      addCyl(g, p.obsidian, 0.2, 0.2, 0.09, 0, 0.54, -0.65, 14);
      return { group: g, baseWidth: 3.0, baseDepth: 2.4 };
    }

    case 'music-keyboard': {
      addBox(g, p.obsidian, 1.9, 0.04, 1.25, 0, 0.02, 0);
      addBox(g, p.chrome, 0.05, 0.94, 0.05, -0.52, 0.49, 0, 0, 0.45, 0);
      addBox(g, p.chrome, 0.05, 0.94, 0.05, -0.52, 0.49, 0, 0, -0.45, 0);
      addBox(g, p.chrome, 0.05, 0.94, 0.05, 0.52, 0.49, 0, 0, 0.45, 0);
      addBox(g, p.chrome, 0.05, 0.94, 0.05, 0.52, 0.49, 0, 0, -0.45, 0);
      addBox(g, p.slateDark, 1.56, 0.12, 0.42, 0, 0.88, 0);
      addBox(g, p.whiteScreen, 1.38, 0.03, 0.15, 0, 0.955, 0.1);
      addBox(g, p.purpleBright, 1.56, 0.08, 0.04, 0, 0.88, -0.23);
      addBox(g, p.obsidian, 0.56, 0.28, 0.36, 0, 0.18, 0.42, 0, -0.32, 0);
      addBox(g, p.limeTrim, 0.52, 0.025, 0.03, 0, 0.32, 0.27);
      return { group: g, baseWidth: 2.0, baseDepth: 1.4 };
    }

    case 'music-guitar-amp': {
      addBox(g, p.obsidian, 1.7, 0.04, 1.4, 0, 0.02, 0);
      addBox(g, p.slateDark, 0.82, 0.82, 0.44, -0.28, 0.45, -0.25);
      addBox(g, p.purpleMain, 0.72, 0.72, 0.04, -0.28, 0.45, -0.01);
      addBox(g, p.obsidian, 0.78, 0.28, 0.34, -0.28, 1.01, -0.25);
      addBox(g, p.limeTrim, 0.72, 0.05, 0.04, -0.28, 1.01, -0.06);
      addCyl(g, p.chrome, 0.02, 0.02, 0.72, 0.42, 0.4, 0.14, 8);
      addBox(g, p.purpleBright, 0.34, 0.44, 0.06, 0.42, 0.48, 0.18, 0, -0.15, 0.08);
      addBox(g, p.obsidian, 0.06, 0.56, 0.03, 0.42, 0.96, 0.12, 0, -0.15, 0.08);
      return { group: g, baseWidth: 1.8, baseDepth: 1.5 };
    }

    case 'music-dj-booth': {
      addBox(g, p.obsidian, 3.1, 0.05, 1.7, 0, 0.025, 0);
      addBox(g, p.slateDark, 2.5, 1.06, 0.86, 0, 0.58, 0);
      addBox(g, p.purpleBright, 2.32, 0.86, 0.05, 0, 0.58, 0.455);
      addBox(g, p.limeTrim, 2.48, 0.04, 0.05, 0, 1.09, 0.455);
      addCyl(g, p.chrome, 0.14, 0.14, 0.04, -0.64, 1.13, 0.04, 16);
      addCyl(g, p.chrome, 0.14, 0.14, 0.04, 0.64, 1.13, 0.04, 16);
      addBox(g, p.obsidian, 0.46, 0.05, 0.42, 0, 1.135, 0.04);
      for (const sx of [-1.05, 1.05]) {
        addCyl(g, p.chrome, 0.03, 0.04, 0.34, sx, 1.28, -0.22, 8);
        addBox(g, p.obsidian, 0.3, 0.38, 0.28, sx, 1.54, -0.22);
        addBox(g, p.purpleMain, 0.24, 0.26, 0.03, sx, 1.54, -0.065);
      }
      return { group: g, baseWidth: 3.2, baseDepth: 1.8 };
    }

    case 'music-pa-tower': {
      addBox(g, p.obsidian, 2.1, 0.12, 2.1, 0, 0.06, 0);
      addBox(g, p.slateDark, 0.88, 0.72, 0.9, -0.48, 0.48, 0.32);
      addBox(g, p.slateDark, 0.88, 0.72, 0.9, 0.48, 0.48, 0.32);
      addBox(g, p.limeTrim, 1.84, 0.04, 0.05, 0, 0.86, 0.77);
      addBox(g, p.chrome, 0.34, 4.6, 0.34, 0, 2.42, -0.42);
      addBox(g, p.chrome, 0.36, 0.28, 1.2, 0, 4.65, 0.08);
      for (let i = 0; i < 4; i++) {
        addBox(g, p.obsidian, 1.15, 0.32, 0.54, 0, 4.25 - i * 0.36, 0.36 + i * 0.05, 0, i * 0.09, 0);
        addBox(g, p.purpleBright, 1.05, 0.06, 0.04, 0, 4.25 - i * 0.36, 0.65 + i * 0.05);
      }
      return { group: g, baseWidth: 2.2, baseDepth: 2.2 };
    }

    case 'booth-gate-arch': {
      // Sculpted Inflatable / Chamfered Purple + Lime Main Gate Arch with Real White TixFly Logo + 6 Curved Feather Flags
      const legTex = createGateLegChevronTexture(4);
      const shoulderTex = createGateShoulderRingsTexture(4);
      const bannerW = 4.35;
      const bannerH = 0.88;
      const bannerTex = createMainGateBannerTexture({
        title: 'TIXFLY CONFERENCE & EXPO',
        maxAniso: 4,
        aspectRatio: (bannerW / bannerH) * ax,
        onReady: onTextureReady,
      });
      const legMat = new THREE.MeshStandardMaterial({
        map: legTex,
        roughness: 0.45,
        metalness: 0.04,
      });
      const shoulderMat = new THREE.MeshStandardMaterial({
        map: shoulderTex,
        roughness: 0.42,
        metalness: 0.05,
      });
      const bannerMat = new THREE.MeshStandardMaterial({
        map: bannerTex,
        emissiveMap: bannerTex,
        emissive: 0x3b2478,
        emissiveIntensity: 0.24,
        roughness: 0.38,
        metalness: 0.04,
      });
      const archPurpleMat = new THREE.MeshStandardMaterial({
        color: 0x6243e8,
        roughness: 0.44,
        metalness: 0.06,
      });

      const archSpanHalf = 3.2;
      const colRadius = 0.52;

      // Subtle low entrance walkway runner (flush dark carpet with clean side lime rails)
      addBox(g, p.obsidian, 6.2, 0.04, 4.2, 0, 0.02, 0.8);
      addBox(g, p.limeTrim, 0.1, 0.05, 4.2, -3.05, 0.025, 0.8);
      addBox(g, p.limeTrim, 0.1, 0.05, 4.2, 3.05, 0.025, 0.8);

      // Left & Right Vertical Lime Chevron Pillars + Rounded Base Feet
      for (const sx of [-1, 1]) {
        addBox(g, p.slateDark, 1.38, 0.08, 1.38, sx * archSpanHalf, 0.04, -0.35);

        const legCyl = new THREE.Mesh(
          new THREE.CylinderGeometry(colRadius, colRadius * 1.04, 2.35, 22),
          legMat,
        );
        legCyl.position.set(sx * archSpanHalf, 1.25, -0.35);
        legCyl.rotation.y = sx === -1 ? Math.PI * 0.25 : -Math.PI * 0.25;
        g.add(legCyl);

        const botSphere = new THREE.Mesh(new THREE.SphereGeometry(colRadius * 1.03, 18, 12), legMat);
        botSphere.scale.set(1, 0.45, 1);
        botSphere.position.set(sx * archSpanHalf, 0.2, -0.35);
        g.add(botSphere);

        const elbow = new THREE.Mesh(
          new THREE.CylinderGeometry(colRadius * 0.98, colRadius * 1.02, 1.68, 22),
          shoulderMat,
        );
        elbow.position.set(sx * (archSpanHalf - 0.56), 2.95, -0.35);
        elbow.rotation.z = sx * 0.68;
        elbow.rotation.y = sx === -1 ? Math.PI * 0.5 : -Math.PI * 0.5;
        g.add(elbow);

        const topJoint = new THREE.Mesh(
          new THREE.SphereGeometry(colRadius * 0.98, 18, 14),
          archPurpleMat,
        );
        topJoint.position.set(sx * (archSpanHalf - 1.12), 3.55, -0.35);
        g.add(topJoint);
      }

      const topBeam = new THREE.Mesh(
        new THREE.CylinderGeometry(colRadius * 0.98, colRadius * 0.98, (archSpanHalf - 1.12) * 2, 24),
        archPurpleMat,
      );
      topBeam.rotation.z = Math.PI / 2;
      topBeam.position.set(0, 3.55, -0.35);
      g.add(topBeam);

      for (const faceDir of [1, -1]) {
        const bannerPlate = new THREE.Mesh(new THREE.PlaneGeometry(bannerW, bannerH), bannerMat);
        bannerPlate.position.set(0, 3.56, -0.35 + faceDir * (colRadius + 0.04));
        if (faceDir === -1) bannerPlate.rotation.y = Math.PI;
        g.add(bannerPlate);
      }

      for (const kx of [-2.18, 2.18]) {
        addBox(g, p.slateDark, 0.56, 0.94, 0.56, kx, 0.49, -0.35);
        addBox(g, p.limeTrim, 0.58, 0.05, 0.58, kx, 0.98, -0.35);
      }

      const flagAspect = (0.68 / 3.05) * ax;
      const purpleFlagTex = createFeatherFlagTexture({
        variant: 'purple',
        maxAniso: 4,
        aspectRatio: flagAspect,
        onReady: onTextureReady,
      });
      const limeFlagTex = createFeatherFlagTexture({
        variant: 'lime',
        maxAniso: 4,
        aspectRatio: flagAspect,
        onReady: onTextureReady,
      });
      const purpleFlagMat = new THREE.MeshStandardMaterial({
        map: purpleFlagTex,
        emissiveMap: purpleFlagTex,
        emissive: 0x2a1868,
        emissiveIntensity: 0.16,
        roughness: 0.52,
        side: THREE.DoubleSide,
      });
      const limeFlagMat = new THREE.MeshStandardMaterial({
        map: limeFlagTex,
        emissiveMap: limeFlagTex,
        emissive: 0x2d3f07,
        emissiveIntensity: 0.12,
        roughness: 0.52,
        side: THREE.DoubleSide,
      });
      const bladeGeo = createFeatherBladeGeometry(0.68, 3.05);

      const flagSlots: Array<{ x: number; z: number; variant: 'purple' | 'lime'; yaw: number }> = [
        { x: -4.15, z: 0.45, variant: 'purple', yaw: 0.48 },
        { x: -4.45, z: 1.45, variant: 'lime', yaw: 0.44 },
        { x: -4.75, z: 2.45, variant: 'purple', yaw: 0.4 },
        { x: 4.15, z: 0.45, variant: 'lime', yaw: -0.48 },
        { x: 4.45, z: 1.45, variant: 'purple', yaw: -0.44 },
        { x: 4.75, z: 2.45, variant: 'lime', yaw: -0.4 },
      ];

      for (const slot of flagSlots) {
        const fg = new THREE.Group();
        fg.position.set(slot.x, 0, slot.z);
        fg.rotation.y = slot.yaw;
        addBox(fg, p.obsidian, 0.54, 0.04, 0.54, 0, 0.02, 0);
        const bladeOffsetX = slot.x > 0 ? -0.68 : 0;
        addCyl(fg, p.chrome, 0.018, 0.022, 2.8, bladeOffsetX - 0.015, 1.44, 0, 8);
        const blade = new THREE.Mesh(
          bladeGeo,
          slot.variant === 'purple' ? purpleFlagMat : limeFlagMat,
        );
        blade.position.set(bladeOffsetX, 0.02, 0);
        fg.add(blade);
        g.add(fg);
      }

      return { group: g, baseWidth: 10.6, baseDepth: 5.4 };
    }

    case 'booth-expo-2x2': {
      const title = meta?.boothTitle ?? 'EXPO 2X2M';
      const sub = meta?.boothSub ?? 'SHELL SCHEME';
      const wallCtrl = registerCtrl(
        createBoothBrandTexture({
          title,
          subtitle: sub,
          variant: 'purple',
          aspectRatio: (1.82 / 1.5) * ax,
          onReady: onTextureReady,
        }),
      );
      const fasciaCtrl = registerCtrl(
        createBoothBrandTexture({
          title,
          subtitle: sub,
          variant: 'purple',
          aspectRatio: (2.2 / 0.3) * ax,
          onReady: onTextureReady,
        }),
      );
      const deskCtrl = registerCtrl(
        createBoothBrandTexture({
          title,
          subtitle: sub,
          variant: 'purple',
          aspectRatio: (1.14 / 0.68) * ax,
          onReady: onTextureReady,
        }),
      );
      const wallMat = new THREE.MeshStandardMaterial({
        map: wallCtrl.texture,
        emissiveMap: wallCtrl.texture,
        emissive: 0x2d1760,
        emissiveIntensity: 0.25,
        roughness: 0.55,
      });
      const fasciaMat = new THREE.MeshStandardMaterial({
        map: fasciaCtrl.texture,
        emissiveMap: fasciaCtrl.texture,
        emissive: 0x2a1458,
        emissiveIntensity: 0.28,
        roughness: 0.5,
      });
      const deskMat = new THREE.MeshStandardMaterial({
        map: deskCtrl.texture,
        emissiveMap: deskCtrl.texture,
        emissive: 0x2a1458,
        emissiveIntensity: 0.28,
        roughness: 0.5,
      });

      addBox(g, p.purpleDeep, 2.35, 0.06, 2.35, 0, 0.03, 0);
      addPerimeterTrim(g, p.limeTrim, 2.39, 2.39, 0.065, 0.05, 0.035);
      // Shell scheme back + side walls
      addBox(g, p.slateDark, 2.3, 2.45, 0.12, 0, 1.28, -1.08);
      addBox(g, p.slateDark, 0.12, 2.45, 2.26, -1.08, 1.28, 0);
      addBox(g, p.slateDark, 0.12, 2.45, 2.26, 1.08, 1.28, 0);
      // Illuminated branded graphic wall panel
      const backGraphic = new THREE.Mesh(new THREE.PlaneGeometry(1.82, 1.5), wallMat);
      backGraphic.position.set(0, 1.45, -1.0);
      g.add(backGraphic);

      // Front fascia header with booth code & sponsor logo + crisp lime top strip
      addBox(g, p.purpleMain, 2.34, 0.36, 0.14, 0, 2.34, 1.08);
      const frontFascia = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.3), fasciaMat);
      frontFascia.position.set(0, 2.34, 1.16);
      g.add(frontFascia);
      addBox(g, p.limeTrim, 2.36, 0.055, 0.16, 0, 2.55, 1.08);

      // Illuminated front reception desk
      addBox(g, p.obsidian, 1.25, 0.9, 0.54, 0, 0.51, 0.55);
      addBox(g, p.purpleBright, 1.28, 0.06, 0.58, 0, 0.99, 0.55);
      const deskGraphic = new THREE.Mesh(new THREE.PlaneGeometry(1.14, 0.68), deskMat);
      deskGraphic.position.set(0, 0.5, 0.83);
      g.add(deskGraphic);

      addBoothLighting(g, p, { width: 2.1, ceilingY: 2.38, zBar: 0.25 });
      return { group: g, baseWidth: 2.4, baseDepth: 2.4 };
    }

    case 'booth-expo-3x3': {
      const title = meta?.boothTitle ?? 'EXPO 3X3M';
      const sub = meta?.boothSub ?? 'STANDARD BOOTH';
      const wallCtrl = registerCtrl(
        createBoothBrandTexture({
          title,
          subtitle: sub,
          variant: 'purple',
          aspectRatio: (2.55 / 1.95) * ax,
          onReady: onTextureReady,
        }),
      );
      const fasciaCtrl = registerCtrl(
        createBoothBrandTexture({
          title,
          subtitle: sub,
          variant: 'purple',
          aspectRatio: (2.92 / 0.34) * ax,
          onReady: onTextureReady,
        }),
      );
      const counterCtrl = registerCtrl(
        createBoothBrandTexture({
          title,
          subtitle: sub,
          variant: 'purple',
          aspectRatio: (1.5 / 0.74) * ax,
          onReady: onTextureReady,
        }),
      );
      const wallMat = new THREE.MeshStandardMaterial({
        map: wallCtrl.texture,
        emissiveMap: wallCtrl.texture,
        emissive: 0x311868,
        emissiveIntensity: 0.28,
        roughness: 0.5,
      });
      const fasciaMat = new THREE.MeshStandardMaterial({
        map: fasciaCtrl.texture,
        emissiveMap: fasciaCtrl.texture,
        emissive: 0x2d1660,
        emissiveIntensity: 0.28,
        roughness: 0.48,
      });
      const counterMat = new THREE.MeshStandardMaterial({
        map: counterCtrl.texture,
        emissiveMap: counterCtrl.texture,
        emissive: 0x2d1660,
        emissiveIntensity: 0.28,
        roughness: 0.48,
      });

      addBox(g, p.purpleDeep, 3.35, 0.08, 3.35, 0, 0.04, 0);
      addPerimeterTrim(g, p.limeTrim, 3.39, 3.39, 0.085, 0.06, 0.04);
      // Rear backlit graphic wall + front pillars
      addBox(g, p.slateDark, 3.25, 2.8, 0.2, 0, 1.48, -1.52);
      const backGraphic = new THREE.Mesh(new THREE.PlaneGeometry(2.55, 1.95), wallMat);
      backGraphic.position.set(0, 1.56, -1.39);
      g.add(backGraphic);

      addBox(g, p.obsidian, 0.24, 2.86, 0.24, -1.52, 1.51, 1.52);
      addBox(g, p.obsidian, 0.24, 2.86, 0.24, 1.52, 1.51, 1.52);
      // Matte dark canopy roof + crisp perimeter-only lime & branded front fascia
      addBox(g, p.canopyRoof, 3.3, 0.36, 3.26, 0, 2.98, 0);
      const frontFascia = new THREE.Mesh(new THREE.PlaneGeometry(2.92, 0.34), fasciaMat);
      frontFascia.position.set(0, 2.98, 1.645);
      g.add(frontFascia);
      addPerimeterTrim(g, p.limeTrim, 3.36, 3.32, 3.15, 0.07, 0.06);
      addPerimeterTrim(g, p.purpleBright, 3.34, 3.3, 2.82, 0.06, 0.06);

      // Counter + barstool
      addBox(g, p.obsidian, 1.65, 0.98, 0.62, -0.45, 0.57, 0.72);
      addBox(g, p.purpleMain, 1.68, 0.06, 0.66, -0.45, 1.09, 0.72);
      const counterWrap = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.74), counterMat);
      counterWrap.position.set(-0.45, 0.56, 1.045);
      g.add(counterWrap);
      addBox(g, p.limeTrim, 1.68, 0.03, 0.04, -0.45, 1.04, 1.05);
      addCyl(g, p.chrome, 0.04, 0.05, 0.72, 0.95, 0.44, 0.45, 10);
      addCyl(g, p.purpleMain, 0.22, 0.22, 0.08, 0.95, 0.84, 0.45, 12);

      addBoothLighting(g, p, { width: 2.9, ceilingY: 2.78, zBar: 0.22 });
      return { group: g, baseWidth: 3.4, baseDepth: 3.4 };
    }

    case 'booth-expo-6x3': {
      const title = meta?.boothTitle ?? 'PAVILION 6X3M';
      const sub = meta?.boothSub ?? 'SPONSOR PAVILION';
      const wallCtrl = registerCtrl(
        createBoothBrandTexture({
          title,
          subtitle: sub,
          variant: 'purple',
          aspectRatio: (2.05 / 2.65) * ax,
          onReady: onTextureReady,
        }),
      );
      const fasciaCtrl = registerCtrl(
        createBoothBrandTexture({
          title,
          subtitle: sub,
          variant: 'purple',
          aspectRatio: (5.2 / 0.42) * ax,
          onReady: onTextureReady,
        }),
      );
      const counterCtrl = registerCtrl(
        createBoothBrandTexture({
          title,
          subtitle: sub,
          variant: 'purple',
          aspectRatio: (1.58 / 0.72) * ax,
          onReady: onTextureReady,
        }),
      );
      const wallMat = new THREE.MeshStandardMaterial({
        map: wallCtrl.texture,
        emissiveMap: wallCtrl.texture,
        emissive: 0x341970,
        emissiveIntensity: 0.3,
        roughness: 0.46,
      });
      const fasciaMat = new THREE.MeshStandardMaterial({
        map: fasciaCtrl.texture,
        emissiveMap: fasciaCtrl.texture,
        emissive: 0x2d1660,
        emissiveIntensity: 0.3,
        roughness: 0.46,
      });
      const counterMat = new THREE.MeshStandardMaterial({
        map: counterCtrl.texture,
        emissiveMap: counterCtrl.texture,
        emissive: 0x2d1660,
        emissiveIntensity: 0.3,
        roughness: 0.46,
      });

      addBox(g, p.purpleDeep, 6.1, 0.1, 3.35, 0, 0.05, 0);
      addPerimeterTrim(g, p.limeTrim, 6.16, 3.41, 0.105, 0.07, 0.04);
      // Center tall LED brand tower
      addBox(g, p.slateDark, 2.3, 3.7, 0.75, 0, 1.95, -0.95);
      const towerFace = new THREE.Mesh(new THREE.PlaneGeometry(2.05, 2.65), wallMat);
      towerFace.position.set(0, 2.1, -0.56);
      g.add(towerFace);

      // Overhead suspended canopy frame in sleek dark obsidian + branded fascia + perimeter lime rails
      addBox(g, p.canopyRoof, 5.76, 0.46, 2.86, 0, 3.85, 0);
      const overheadBanner = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 0.42), fasciaMat);
      overheadBanner.position.set(0, 3.85, 1.445);
      g.add(overheadBanner);
      addPerimeterTrim(g, p.limeTrim, 5.84, 2.94, 4.06, 0.08, 0.065);
      addPerimeterTrim(g, p.purpleBright, 5.82, 2.92, 3.66, 0.07, 0.06);

      // Corner support columns
      for (const cx of [-2.75, 2.75]) {
        for (const cz of [-1.3, 1.3]) {
          addBox(g, p.chrome, 0.2, 3.68, 0.2, cx, 1.94, cz);
        }
      }
      // Dual demo counters with illuminated sponsor wraps
      for (const dx of [-1.65, 1.65]) {
        addBox(g, p.obsidian, 1.75, 0.94, 0.65, dx, 0.57, 0.62);
        addBox(g, p.purpleMain, 1.78, 0.06, 0.68, dx, 1.07, 0.62);
        const counterBanner = new THREE.Mesh(new THREE.PlaneGeometry(1.58, 0.72), counterMat);
        counterBanner.position.set(dx, 0.56, 0.96);
        g.add(counterBanner);
      }

      addBoothLighting(g, p, { width: 5.2, ceilingY: 3.6, zBar: 0.28 });
      return { group: g, baseWidth: 6.2, baseDepth: 3.4 };
    }

    case 'booth-fnb-kiosk': {
      // Full-Purple Pyramidal Gazebo Tent + Half Side Walls + Counter + Standing Pole Flag + Dedicated LED Menu Screen
      const title = meta?.boothTitle ?? 'F&B KIOSK';
      const sub = meta?.boothSub ?? 'PURCHASE HERE';
      const valanceH = 0.54;
      const bannerCtrl = registerCtrl(
        createBoothBrandTexture({
          title,
          subtitle: sub,
          variant: 'fnb',
          aspectRatio: (3.32 / (valanceH - 0.08)) * ax,
          onReady: onTextureReady,
        }),
      );
      const counterCtrl = registerCtrl(
        createBoothBrandTexture({
          title,
          subtitle: sub,
          variant: 'fnb',
          aspectRatio: (1.82 / 0.78) * ax,
          onReady: onTextureReady,
        }),
      );
      const flagCtrl = registerCtrl(
        createBoothBrandTexture({
          title,
          subtitle: 'F&B TENANT',
          variant: 'flag',
          aspectRatio: (0.54 / 2.2) * ax,
          onReady: onTextureReady,
        }),
      );
      const menuCtrl = registerCtrl(
        createVideotronTexture({
          headline: `${title} · MENU`,
          subline: sub,
          mode: 'fnb-menu',
          aspectRatio: (1.94 / 1.08) * ax,
          menuItems: meta?.menuItems,
          onReady: onTextureReady,
        }),
      );

      const fabricMat = new THREE.MeshStandardMaterial({
        map: bannerCtrl.texture,
        emissiveMap: bannerCtrl.texture,
        emissive: 0x260d54,
        emissiveIntensity: 0.24,
        roughness: 0.62,
        side: THREE.DoubleSide,
      });
      const counterWrapMat = new THREE.MeshStandardMaterial({
        map: counterCtrl.texture,
        emissiveMap: counterCtrl.texture,
        emissive: 0x260d54,
        emissiveIntensity: 0.24,
        roughness: 0.62,
        side: THREE.DoubleSide,
      });
      const flagMat = new THREE.MeshStandardMaterial({
        map: flagCtrl.texture,
        emissiveMap: flagCtrl.texture,
        emissive: 0x260d54,
        emissiveIntensity: 0.24,
        roughness: 0.55,
        side: THREE.DoubleSide,
      });
      const menuMat = new THREE.MeshBasicMaterial({ map: menuCtrl.texture });

      // Floor pad & subtle lime trim
      addBox(g, p.purpleDeep, 3.6, 0.06, 2.6, 0, 0.03, 0);
      addPerimeterTrim(g, p.limeTrim, 3.64, 2.64, 0.065, 0.045, 0.03);

      // 4 Slender Vertical Gazebo Frame Poles
      for (const px of [-1.66, 1.66]) {
        for (const pz of [-1.16, 1.16]) {
          addCyl(g, p.chrome, 0.032, 0.036, 2.42, px, 1.24, pz, 10);
        }
      }

      // 4-Sided Full-Purple Pyramidal Peaked Gazebo Roof
      const pyramidRoof = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 2.46, 0.92, 4),
        p.purpleGazebo,
      );
      pyramidRoof.rotation.y = Math.PI / 4;
      pyramidRoof.scale.set(1.06, 1.0, 0.78);
      pyramidRoof.position.set(0, 3.22, 0);
      g.add(pyramidRoof);

      // Clean Full-Purple Valance Skirts: branded banner on front canopy ONLY so adjacent sides never clutter
      const valanceY = 2.53;
      addBox(g, p.purpleGazebo, 3.46, valanceH, 0.06, 0, valanceY, 1.2);
      const frontValanceSign = new THREE.Mesh(new THREE.PlaneGeometry(3.32, valanceH - 0.08), fabricMat);
      frontValanceSign.position.set(0, valanceY, 1.238);
      g.add(frontValanceSign);

      addBox(g, p.purpleGazebo, 3.46, valanceH, 0.06, 0, valanceY, -1.2);
      addBox(g, p.purpleGazebo, 0.06, valanceH, 2.44, -1.7, valanceY, 0);
      addBox(g, p.purpleGazebo, 0.06, valanceH, 2.44, 1.7, valanceY, 0);
      addPerimeterTrim(g, p.limeTrim, 3.5, 2.46, valanceY - valanceH / 2 + 0.02, 0.035, 0.025);

      // Clean Full-Purple Back Wall + Branded 16:9 LED Menu Screen inside each F&B booth
      addBox(g, p.purpleGazebo, 3.32, 2.24, 0.08, 0, 1.15, -1.14);
      addBox(g, p.obsidian, 2.08, 1.18, 0.08, 0, 1.56, -1.06);
      addBox(g, p.limeTrim, 2.1, 0.035, 0.1, 0, 2.16, -1.06);
      const menuScreen = new THREE.Mesh(new THREE.PlaneGeometry(1.94, 1.08), menuMat);
      menuScreen.position.set(0, 1.56, -1.01);
      g.add(menuScreen);

      // Waist-High Solid Purple Half Side Walls (clean architectural finish matching tent)
      for (const sx of [-1.68, 1.68]) {
        addBox(g, p.purpleGazebo, 0.06, 1.02, 2.28, sx, 0.54, 0);
        addBox(g, p.purpleBright, 0.075, 0.04, 2.28, sx, 1.06, 0);
      }

      // Front Rectangular Full-Purple Serving Counter with crisp front logo banner
      addBox(g, p.purpleGazebo, 1.94, 0.94, 0.68, 0, 0.53, 0.58);
      addBox(g, p.purpleBright, 1.98, 0.06, 0.72, 0, 1.02, 0.58);
      const counterFrontWrap = new THREE.Mesh(new THREE.PlaneGeometry(1.82, 0.78), counterWrapMat);
      counterFrontWrap.position.set(0, 0.52, 0.935);
      g.add(counterFrontWrap);

      // Flanking Vertical Rectangular Standing Pole Flag on Cross-Foot Stand
      const flagX = 2.08;
      const flagZ = 0.92;
      addBox(g, p.obsidian, 0.64, 0.03, 0.1, flagX, 0.02, flagZ, Math.PI / 4);
      addBox(g, p.obsidian, 0.64, 0.03, 0.1, flagX, 0.02, flagZ, -Math.PI / 4);
      addCyl(g, p.chrome, 0.02, 0.024, 3.02, flagX, 1.54, flagZ, 8);
      addBox(g, p.obsidian, 0.56, 0.04, 0.04, flagX + 0.27, 3.03, flagZ);
      const standingBlade = new THREE.Mesh(new THREE.PlaneGeometry(0.54, 2.2), flagMat);
      standingBlade.position.set(flagX + 0.28, 1.9, flagZ);
      g.add(standingBlade);

      // Smooth Volumetric Gazebo Lighting matching Main Stage
      addBoothLighting(g, p, { width: 3.0, ceilingY: 2.26, zBar: 0.18, accentHex: 0xc4b5fd, beamIntensity: 0.08 });

      return { group: g, baseWidth: 4.5, baseDepth: 2.8 };
    }

    case 'stage-videotron-totem': {
      // Sleek Hall LED Videotron Totem Billboard (16:9 Giant Screen on Obsidian/Truss Plinth)
      const headline = meta?.boothTitle ?? 'TIXFLY SPONSOR SPOTLIGHT';
      const subline = meta?.boothSub ?? 'ICE BSD · CONFERENCE & EXPO';
      const screenCtrl = registerCtrl(
        createVideotronTexture({
          headline,
          subline,
          mode: 'videotron',
          aspectRatio: (3.74 / 2.1) * ax,
          onReady: onTextureReady,
        }),
      );
      const screenMat = new THREE.MeshBasicMaterial({ map: screenCtrl.texture });

      // Heavy obsidian plinth base + lime safety rim
      addBox(g, p.obsidian, 4.35, 0.44, 1.3, 0, 0.22, 0);
      addPerimeterTrim(g, p.limeTrim, 4.4, 1.35, 0.45, 0.06, 0.04);

      // Twin vertical structural towers
      addBox(g, p.slateDark, 0.34, 3.4, 0.46, -1.98, 1.95, 0);
      addBox(g, p.slateDark, 0.34, 3.4, 0.46, 1.98, 1.95, 0);

      // Main 16:9 Cabinet Backing + Top Truss Header Light
      addBox(g, p.obsidian, 3.92, 2.28, 0.28, 0, 2.02, 0);
      addBox(g, p.limeTrim, 4.28, 0.08, 0.48, 0, 3.68, 0);
      addBox(g, p.ledFixtureBar, 3.4, 0.045, 0.08, 0, 3.62, 0.22);

      // Front & Back crisp 16:9 LED Screens so both aisle directions see vibrant sponsor content
      const frontScreen = new THREE.Mesh(new THREE.PlaneGeometry(3.74, 2.1), screenMat);
      frontScreen.position.set(0, 2.02, 0.155);
      g.add(frontScreen);

      const backScreen = new THREE.Mesh(new THREE.PlaneGeometry(3.74, 2.1), screenMat);
      backScreen.position.set(0, 2.02, -0.155);
      backScreen.rotation.y = Math.PI;
      g.add(backScreen);

      addBoothLighting(g, p, { width: 3.4, ceilingY: 3.58, zBar: 0.22, accentHex: 0xa855f7, beamIntensity: 0.075 });

      return { group: g, baseWidth: 4.4, baseDepth: 1.4 };
    }

    case 'booth-registration': {
      addBox(g, p.obsidian, 5.1, 0.06, 1.9, 0, 0.03, 0);
      addBox(g, p.slateDark, 4.8, 0.98, 0.68, 0, 0.55, -0.2);
      addBox(g, p.purpleBright, 4.76, 0.84, 0.04, 0, 0.55, 0.17);
      addBox(g, p.cyanAccent, 4.86, 0.06, 0.74, 0, 1.07, -0.2);
      for (const tx of [-1.5, 0, 1.5]) {
        const tablet = new THREE.Group();
        tablet.position.set(tx, 1.24, -0.1);
        tablet.rotation.x = -0.38;
        addBox(tablet, p.obsidian, 0.36, 0.28, 0.04, 0, 0, 0);
        addBox(tablet, p.whiteScreen, 0.3, 0.22, 0.02, 0, 0, 0.03);
        g.add(tablet);
      }
      for (const sx of [-2.2, -0.75, 0.75, 2.2]) {
        addCyl(g, p.chrome, 0.035, 0.04, 0.9, sx, 0.53, 0.68, 10);
        addCyl(g, p.obsidian, 0.14, 0.14, 0.04, sx, 0.08, 0.68, 12);
      }
      return { group: g, baseWidth: 5.2, baseDepth: 2.0 };
    }

    case 'booth-escalator': {
      const slopeLen = 6.9;
      const slopeAngle = 0.44;
      addBox(g, p.obsidian, 3.3, 0.08, 7.3, 0, 0.04, 0);
      addBox(g, p.slateDark, 2.8, 0.52, slopeLen, 0, 1.66, 0, 0, -slopeAngle, 0);
      for (const bx of [-1.32, 0, 1.32]) {
        addBox(g, p.glassDark, 0.08, 0.88, slopeLen, bx, 2.34, 0, 0, -slopeAngle, 0);
        addBox(g, p.limeTrim, 0.13, 0.08, slopeLen, bx, 2.82, 0, 0, -slopeAngle, 0);
      }
      addBox(g, p.obsidian, 3.0, 0.14, 0.85, 0, 0.15, 3.15);
      addBox(g, p.slateDark, 3.0, 3.06, 0.95, 0, 1.61, -3.1);
      return { group: g, baseWidth: 3.4, baseDepth: 7.4 };
    }

    case 'furn-round-banquet': {
      addCyl(g, p.purpleDeep, 0.92, 0.92, 0.06, 0, 0.76, 0, 20);
      addCyl(g, p.chrome, 0.07, 0.18, 0.72, 0, 0.36, 0, 12);
      addCyl(g, p.limeTrim, 0.14, 0.18, 0.16, 0, 0.88, 0, 12);
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        const cx = Math.cos(ang) * 1.15;
        const cz = Math.sin(ang) * 1.15;
        const chair = new THREE.Group();
        chair.position.set(cx, 0, cz);
        chair.rotation.y = Math.atan2(-cx, -cz);
        addBox(chair, p.purpleMain, 0.44, 0.07, 0.44, 0, 0.45, 0);
        addBox(chair, p.purpleBright, 0.44, 0.44, 0.07, 0, 0.71, -0.19);
        addBox(chair, p.obsidian, 0.36, 0.4, 0.36, 0, 0.21, 0);
        g.add(chair);
      }
      return { group: g, baseWidth: 2.6, baseDepth: 2.6 };
    }

    case 'furn-conf-table': {
      addBox(g, p.slateDark, 2.8, 0.07, 1.05, 0, 0.76, 0);
      addBox(g, p.limeTrim, 2.84, 0.025, 1.09, 0, 0.71, 0);
      addBox(g, p.chrome, 0.1, 0.69, 0.55, -1.1, 0.35, 0);
      addBox(g, p.chrome, 0.1, 0.69, 0.55, 1.1, 0.35, 0);
      for (const sx of [-0.9, 0, 0.9]) {
        for (const sz of [-0.78, 0.78]) {
          addBox(g, p.purpleMain, 0.42, 0.07, 0.42, sx, 0.44, sz);
          addBox(g, p.purpleBright, 0.42, 0.42, 0.07, sx, 0.69, sz + (sz > 0 ? 0.18 : -0.18));
        }
      }
      return { group: g, baseWidth: 3.4, baseDepth: 2.0 };
    }

    case 'furn-cocktail-table': {
      for (const tx of [-0.75, 0.75]) {
        addCyl(g, p.purpleMain, 0.44, 0.44, 0.05, tx, 1.08, 0, 16);
        addCyl(g, p.chrome, 0.04, 0.05, 1.01, tx, 0.55, 0, 10);
        addCyl(g, p.obsidian, 0.28, 0.32, 0.04, tx, 0.02, 0, 14);
        for (const sz of [-0.55, 0.55]) {
          addCyl(g, p.chrome, 0.025, 0.03, 0.72, tx + (tx > 0 ? 0.22 : -0.22), 0.36, sz, 8);
          addCyl(g, p.purpleBright, 0.18, 0.18, 0.07, tx + (tx > 0 ? 0.22 : -0.22), 0.76, sz, 12);
        }
      }
      return { group: g, baseWidth: 2.8, baseDepth: 1.6 };
    }

    case 'furn-vip-sofa': {
      addBox(g, p.purpleDeep, 3.6, 0.04, 2.8, 0, 0.02, 0);
      addBox(g, p.purpleMain, 2.8, 0.42, 0.92, -0.3, 0.25, -0.78);
      addBox(g, p.purpleBright, 2.8, 0.48, 0.22, -0.3, 0.71, -1.14);
      addBox(g, p.purpleMain, 0.92, 0.42, 1.65, 1.0, 0.25, -0.05);
      addBox(g, p.purpleBright, 0.22, 0.48, 1.65, 1.35, 0.71, -0.05);
      addBox(g, p.obsidian, 1.35, 0.36, 0.78, -0.35, 0.22, 0.45);
      addBox(g, p.glassDark, 1.42, 0.04, 0.84, -0.35, 0.43, 0.45);
      return { group: g, baseWidth: 3.8, baseDepth: 3.0 };
    }

    case 'furn-barricade': {
      for (let i = -2; i <= 2; i++) {
        const bx = i * 0.98;
        addBox(g, p.obsidian, 0.95, 0.06, 0.92, bx, 0.03, 0);
        addBox(g, p.slateDark, 0.95, 1.06, 0.14, bx, 0.59, -0.3, 0, -0.14, 0);
        addBox(g, p.limeTrim, 0.92, 0.07, 0.16, bx, 1.15, -0.38);
      }
      return { group: g, baseWidth: 5.0, baseDepth: 1.0 };
    }

    case 'stage-lectern-podium': {
      addBox(g, p.obsidian, 0.9, 0.06, 0.7, 0, 0.03, 0);
      addBox(g, p.slateDark, 0.72, 1.12, 0.52, 0, 0.62, 0);
      addBox(g, p.purpleBright, 0.7, 0.82, 0.04, 0, 0.64, 0.28);
      addBox(g, p.limeTrim, 0.82, 0.06, 0.62, 0, 1.22, 0.02, 0, 0.18, 0);
      addBox(g, p.obsidian, 0.55, 0.28, 0.36, -0.78, 0.18, 0.42, 0, -0.32, 0);
      addBox(g, p.obsidian, 0.55, 0.28, 0.36, 0.78, 0.18, 0.42, 0, -0.32, 0);
      return { group: g, baseWidth: 2.2, baseDepth: 1.6 };
    }

    case 'stage-lighting-truss':
    default: {
      for (const sx of [-2.45, 2.45]) {
        addBox(g, p.obsidian, 0.72, 0.1, 0.72, sx, 0.05, 0);
        addBox(g, p.chrome, 0.28, 4.35, 0.28, sx, 2.28, 0);
      }
      addBox(g, p.chrome, 5.4, 0.32, 0.32, 0, 4.5, 0);
      for (let i = 0; i < 4; i++) {
        const fx = -1.65 + i * 1.1;
        addBox(g, p.obsidian, 0.24, 0.28, 0.24, fx, 4.2, 0);
        addCyl(g, p.purpleBright, 0.11, 0.11, 0.16, fx, 3.98, 0.06, 10, 0.45, 0);
      }
      return { group: g, baseWidth: 5.5, baseDepth: 1.6 };
    }
  }
}

export function placeScaledPropInGroup(
  parent: THREE.Group,
  assetId: string,
  opts: {
    x: number;
    y?: number;
    z: number;
    widthMeters: number;
    depthMeters: number;
    heightScale?: number;
    rotY?: number;
    onTextureReady?: () => void;
    meta?: EventPropMeta;
  },
): THREE.Group {
  const fp = BASE_PROP_FOOTPRINT[assetId];
  const sy = Math.max(0.25, opts.heightScale ?? 1);
  const preSx = fp ? Math.max(0.25, opts.widthMeters / Math.max(0.4, fp.w)) : 1;
  const enrichedMeta: EventPropMeta | undefined =
    opts.meta || fp
      ? {
          ...opts.meta,
          scaleAspectXY: opts.meta?.scaleAspectXY ?? preSx / sy,
        }
      : undefined;

  const built = buildEventProp3D(assetId, opts.onTextureReady, enrichedMeta);
  const sx = Math.max(0.25, opts.widthMeters / Math.max(0.4, built.baseWidth));
  const sz = Math.max(0.25, opts.depthMeters / Math.max(0.4, built.baseDepth));
  built.group.scale.set(sx, sy, sz);
  built.group.position.set(opts.x, opts.y ?? 0, opts.z);
  built.group.rotation.y = opts.rotY ?? 0;
  parent.add(built.group);
  return built.group;
}

