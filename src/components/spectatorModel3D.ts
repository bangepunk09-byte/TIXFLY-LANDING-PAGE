import * as THREE from 'three';

export interface SpectatorPlacement {
  x: number;
  y: number;
  z: number;
  yaw: number;
  phase?: number;
  /** Set true for foyer/corridor/aisle visitors standing on the floor so they render at realistic full standing height */
  standing?: boolean;
}

export interface SpectatorAnchor {
  x: number;
  y: number;
  z: number;
  yaw: number;
  phase: number;
  scale: number;
  standing: boolean;
}

export interface StandardCrowdMeshes {
  bodyMesh: THREE.InstancedMesh;
  headMesh: THREE.InstancedMesh;
  anchors: SpectatorAnchor[];
  animateCrowd: (elapsedSec: number) => void;
}

export const SPECTATOR_HEAD_TONES = [0xf1c27d, 0xe0ac69, 0xd49b6a, 0xf7d0a6];

const _dummy = new THREE.Object3D();
const _tmpColor = new THREE.Color();

/**
 * Standardized sculpted human spectator torso + rounded shoulders (merged 1-draw-call LatheGeometry).
 * Bottom-pivoted at y=0 so every spectator sits flush on chairs, tiers, or standing hips.
 */
export function createStandardSpectatorBodyGeometry(): THREE.BufferGeometry {
  const profile = [
    new THREE.Vector2(0.001, 0.0),
    new THREE.Vector2(0.118, 0.0),
    new THREE.Vector2(0.138, 0.09),
    new THREE.Vector2(0.146, 0.25),
    new THREE.Vector2(0.142, 0.34),
    new THREE.Vector2(0.105, 0.385),
    new THREE.Vector2(0.055, 0.405),
    new THREE.Vector2(0.001, 0.41),
  ];
  const geo = new THREE.LatheGeometry(profile, 10);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

/**
 * Standardized lower-body / trousers silhouette for standing attendees (y=0..0.78m).
 * Keeps the exact same Istora/Balai Sarbini stylized aesthetic while giving standing humans true adult stature (~1.58m).
 */
export function createStandardStandingLegsGeometry(): THREE.BufferGeometry {
  const profile = [
    new THREE.Vector2(0.001, 0.0),
    new THREE.Vector2(0.098, 0.0),
    new THREE.Vector2(0.108, 0.38),
    new THREE.Vector2(0.122, 0.74),
    new THREE.Vector2(0.114, 0.79),
    new THREE.Vector2(0.001, 0.8),
  ];
  const geo = new THREE.LatheGeometry(profile, 10);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

/**
 * Standardized rounded spectator head geometry.
 */
export function createStandardSpectatorHeadGeometry(): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(0.104, 1);
  geo.computeBoundingSphere();
  return geo;
}

/**
 * Creates standardized instanced purple spectators with varied natural skin-tone heads.
 * Supports both seated (on tribunes/chairs) and full-height standing (foyer/corridors/aisles) attendees.
 * Used uniformly across Istora Senayan, Balai Sarbini, ICE BSD, and Custom Layout / Tribune Builder.
 */
export function createStandardSpectatorMeshes(
  placements: SpectatorPlacement[],
  options?: { visible?: boolean },
): StandardCrowdMeshes {
  const bodyGeo = createStandardSpectatorBodyGeometry();
  const headGeo = createStandardSpectatorHeadGeometry();

  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0x6d28d9,
    emissive: 0x0e041e,
    emissiveIntensity: 0.08,
    roughness: 0.88,
    metalness: 0.0,
  });
  const headMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.72,
    metalness: 0.0,
  });

  const safeCount = Math.max(1, placements.length);
  const bodyMesh = new THREE.InstancedMesh(bodyGeo, bodyMat, safeCount);
  const headMesh = new THREE.InstancedMesh(headGeo, headMat, safeCount);
  const visible = options?.visible ?? true;
  bodyMesh.visible = visible;
  headMesh.visible = visible;

  const standingIndices: number[] = [];
  for (let i = 0; i < placements.length; i++) {
    if (placements[i].standing) standingIndices.push(i);
  }

  // Attach lower-body trousers InstancedMesh directly to bodyMesh when standing visitors exist
  // so every caller receives standard { bodyMesh, headMesh } without extra wiring & disposal is automatic.
  let legMesh: THREE.InstancedMesh | null = null;
  if (standingIndices.length > 0) {
    const legGeo = createStandardStandingLegsGeometry();
    const legMat = new THREE.MeshStandardMaterial({
      color: 0x1a1533,
      roughness: 0.92,
      metalness: 0.0,
    });
    legMesh = new THREE.InstancedMesh(legGeo, legMat, standingIndices.length);
    legMesh.frustumCulled = false;
    bodyMesh.add(legMesh);
  }

  const anchors: SpectatorAnchor[] = [];
  let legCursor = 0;

  for (let i = 0; i < placements.length; i++) {
    const p = placements[i];
    const scale = 0.94 + ((i * 37) % 11) * 0.01;
    const phase = p.phase ?? ((i * 1.37) % (Math.PI * 2));
    const standing = Boolean(p.standing);
    anchors.push({ x: p.x, y: p.y, z: p.z, yaw: p.yaw, phase, scale, standing });

    const hipY = standing ? p.y + 0.76 * scale : p.y;
    const torsoScaleY = standing ? scale * 1.15 : scale;
    const headY = standing ? p.y + 1.34 * scale : p.y + 0.505 * scale;

    if (standing && legMesh) {
      _dummy.position.set(p.x, p.y, p.z);
      _dummy.rotation.set(0, p.yaw, 0);
      _dummy.scale.setScalar(scale);
      _dummy.updateMatrix();
      legMesh.setMatrixAt(legCursor++, _dummy.matrix);
    }

    _dummy.position.set(p.x, hipY, p.z);
    _dummy.rotation.set(0, p.yaw, 0);
    _dummy.scale.set(scale, torsoScaleY, scale);
    _dummy.updateMatrix();
    bodyMesh.setMatrixAt(i, _dummy.matrix);

    _dummy.position.set(p.x, headY, p.z);
    _dummy.rotation.set(0, p.yaw, 0);
    _dummy.scale.setScalar(scale);
    _dummy.updateMatrix();
    headMesh.setMatrixAt(i, _dummy.matrix);

    _tmpColor.setHex(SPECTATOR_HEAD_TONES[i % SPECTATOR_HEAD_TONES.length]);
    headMesh.setColorAt(i, _tmpColor);
  }

  if (placements.length === 0) {
    _dummy.scale.setScalar(0);
    _dummy.updateMatrix();
    bodyMesh.setMatrixAt(0, _dummy.matrix);
    headMesh.setMatrixAt(0, _dummy.matrix);
  }

  bodyMesh.instanceMatrix.needsUpdate = true;
  headMesh.instanceMatrix.needsUpdate = true;
  if (headMesh.instanceColor) headMesh.instanceColor.needsUpdate = true;
  if (legMesh) legMesh.instanceMatrix.needsUpdate = true;
  bodyMesh.frustumCulled = false;
  headMesh.frustumCulled = false;

  const animateCrowd = (elapsedSec: number) => {
    if (!bodyMesh.visible || anchors.length === 0) return;
    let liveLegIdx = 0;
    for (let i = 0; i < anchors.length; i++) {
      const a = anchors[i];
      const wave = Math.sin(elapsedSec * (a.standing ? 1.8 : 3.1) + a.phase);
      const bob = Math.abs(wave) * (a.standing ? 0.015 : 0.045);
      const sway = Math.cos(elapsedSec * 2.1 + a.phase * 1.3) * (a.standing ? 0.025 : 0.05);

      if (a.standing && legMesh) {
        _dummy.position.set(a.x, a.y, a.z);
        _dummy.rotation.set(0, a.yaw + sway * 0.5, 0);
        _dummy.scale.setScalar(a.scale);
        _dummy.updateMatrix();
        legMesh.setMatrixAt(liveLegIdx++, _dummy.matrix);
      }

      const hipY = a.standing ? a.y + 0.76 * a.scale + bob : a.y + bob;
      const torsoScaleY = a.standing ? a.scale * 1.15 : a.scale;
      const headY = a.standing
        ? a.y + 1.34 * a.scale + bob * 1.1
        : a.y + 0.505 * a.scale + bob * 1.12;

      _dummy.position.set(a.x, hipY, a.z);
      _dummy.rotation.set(sway, a.yaw, 0);
      _dummy.scale.set(a.scale, torsoScaleY, a.scale);
      _dummy.updateMatrix();
      bodyMesh.setMatrixAt(i, _dummy.matrix);

      _dummy.position.set(a.x, headY, a.z);
      _dummy.rotation.set(sway * 1.1, a.yaw, 0);
      _dummy.scale.setScalar(a.scale);
      _dummy.updateMatrix();
      headMesh.setMatrixAt(i, _dummy.matrix);
    }
    bodyMesh.instanceMatrix.needsUpdate = true;
    headMesh.instanceMatrix.needsUpdate = true;
    if (legMesh) legMesh.instanceMatrix.needsUpdate = true;
  };

  return { bodyMesh, headMesh, anchors, animateCrowd };
}
