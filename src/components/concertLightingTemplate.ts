import * as THREE from 'three';

const _upVec = new THREE.Vector3(0, -1, 0);

/** Radial floor spotlight pool falloff texture matching Istora Senayan */
export function createStageLightPoolTexture(innerRgba: string, midRgba: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 256, 256);
    const grad = ctx.createRadialGradient(128, 128, 4, 128, 128, 126);
    grad.addColorStop(0, innerRgba);
    grad.addColorStop(0.42, midRgba);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Custom GLSL Volumetric Concert Light Beam Shader (Istora Template):
 * - Fresnel view-angle rim attenuation eliminates hard cone polygon silhouette edges
 * - Smooth vertical fade dissolves beams softly into dark arena air
 */
export function createVolumetricBeamMaterial(colorHex: number, intensity: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uIntensity: { value: intensity },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;

      void main() {
        vUv = uv;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uIntensity;
      varying vec2 vUv;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;

      void main() {
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float fresnel = pow(clamp(abs(dot(normalize(vWorldNormal), viewDir)), 0.0, 1.0), 2.8);
        float topHotspot = smoothstep(1.0, 0.88, vUv.y) * 0.4 + 0.6;
        float lengthFade = pow(clamp(vUv.y, 0.0, 1.0), 1.45);
        float bottomSoftFade = smoothstep(0.0, 0.28, vUv.y);
        float haze = 0.9 + 0.1 * sin(vUv.x * 18.8495 + vUv.y * 5.0);
        float alpha = fresnel * lengthFade * bottomSoftFade * topHotspot * haze * uIntensity;
        gl_FragColor = vec4(uColor * (0.95 + lengthFade * 0.45), alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    blending: THREE.AdditiveBlending,
  });
}

/**
 * Exact Istora Senayan End-Stage Lighting Rig Template:
 * - 4 calibrated SpotLights (white key/fill + dual purple side wash) aimed strictly at stage
 * - 6 overhead truss fixtures with glowing lenses & smooth GLSL volumetric purple/white cones
 * - Matte floor spotlight pools on the stage deck (tagged userData.noDofDepth so transparent cones never pollute DOF depth!)
 */
export function buildIstoraStageLightingTemplate(params: {
  group: THREE.Group;
  stageZ: number;
  stageH: number;
  trussY: number;
  beamStartZ: number;
  isCenter?: boolean;
  intensityScale?: number;
  beamSpread?: number;
}) {
  const {
    group,
    stageZ,
    stageH,
    trussY,
    beamStartZ,
    isCenter = false,
    intensityScale = 1,
    beamSpread = 7.5,
  } = params;

  const stageTarget = new THREE.Object3D();
  stageTarget.position.set(0, stageH, stageZ);
  group.add(stageTarget);

  const whiteSpotKey = new THREE.SpotLight(0xffffff, 220 * intensityScale, 46, 0.32, 0.72, 1.15);
  whiteSpotKey.position.set(-5.5, 13.5, stageZ + (isCenter ? 5.5 : 9.5));
  whiteSpotKey.target = stageTarget;
  whiteSpotKey.castShadow = true;
  whiteSpotKey.shadow.mapSize.set(1024, 1024);
  whiteSpotKey.shadow.camera.near = 2;
  whiteSpotKey.shadow.camera.far = 36;
  whiteSpotKey.shadow.bias = -0.0004;
  whiteSpotKey.shadow.normalBias = 0.02;
  group.add(whiteSpotKey);

  const whiteSpotFill = new THREE.SpotLight(0xf5f3ff, 140 * intensityScale, 46, 0.34, 0.75, 1.15);
  whiteSpotFill.position.set(5.5, 13.5, stageZ + (isCenter ? -5.5 : 9.0));
  whiteSpotFill.target = stageTarget;
  group.add(whiteSpotFill);

  const purpleSpotA = new THREE.SpotLight(0xa855f7, 250 * intensityScale, 48, 0.42, 0.78, 1.15);
  purpleSpotA.position.set(-8.5, 12.5, stageZ + (isCenter ? -6.5 : 7.5));
  purpleSpotA.target = stageTarget;
  group.add(purpleSpotA);

  const purpleSpotB = new THREE.SpotLight(0x7c3aed, 250 * intensityScale, 48, 0.42, 0.78, 1.15);
  purpleSpotB.position.set(8.5, 12.5, stageZ + (isCenter ? 6.5 : 8.5));
  purpleSpotB.target = stageTarget;
  group.add(purpleSpotB);

  // Subtle matte spotlight falloff pools on stage deck
  const poolScale = Math.min(1, 0.55 + intensityScale * 0.45);
  const purplePoolTex = createStageLightPoolTexture(
    `rgba(147, 51, 234, ${(0.22 * poolScale).toFixed(3)})`,
    `rgba(109, 40, 217, ${(0.08 * poolScale).toFixed(3)})`,
  );
  const whitePoolTex = createStageLightPoolTexture(
    `rgba(255, 255, 255, ${(0.18 * poolScale).toFixed(3)})`,
    `rgba(224, 214, 255, ${(0.06 * poolScale).toFixed(3)})`,
  );

  const whitePool = new THREE.Mesh(
    new THREE.PlaneGeometry(5.6, 5.6),
    new THREE.MeshBasicMaterial({ map: whitePoolTex, transparent: true, depthWrite: false }),
  );
  whitePool.rotation.x = -Math.PI / 2;
  whitePool.position.set(0, stageH + 0.03, isCenter ? 0 : stageZ + 1.2);
  whitePool.userData.noDofDepth = true;
  group.add(whitePool);

  const purplePool = new THREE.Mesh(
    new THREE.PlaneGeometry(9.6, 9.6),
    new THREE.MeshBasicMaterial({ map: purplePoolTex, transparent: true, depthWrite: false }),
  );
  purplePool.rotation.x = -Math.PI / 2;
  purplePool.position.set(0, stageH + 0.027, isCenter ? 0 : stageZ);
  purplePool.userData.noDofDepth = true;
  group.add(purplePool);

  const fixtureBodyMat = new THREE.MeshStandardMaterial({
    color: 0x161626,
    roughness: 0.45,
    metalness: 0.65,
  });

  const addConcertVolumetricBeam = (
    fromX: number,
    fromY: number,
    fromZ: number,
    toX: number,
    toY: number,
    toZ: number,
    colorHex: number,
    radiusBottom: number,
    intensity: number,
  ) => {
    const start = new THREE.Vector3(fromX, fromY, fromZ);
    const end = new THREE.Vector3(toX, toY, toZ);
    const dir = new THREE.Vector3().subVectors(end, start);
    const len = dir.length();
    const dirNorm = dir.clone().normalize();
    const quat = new THREE.Quaternion().setFromUnitVectors(_upVec, dirNorm);

    const can = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.42, 12), fixtureBodyMat);
    can.position.copy(start);
    can.quaternion.copy(quat);
    group.add(can);

    const lens = new THREE.Mesh(
      new THREE.CircleGeometry(0.17, 12),
      new THREE.MeshBasicMaterial({ color: colorHex }),
    );
    lens.rotation.x = Math.PI / 2;
    lens.position.copy(start).addScaledVector(dirNorm, 0.22);
    lens.quaternion.multiply(quat);
    lens.rotateX(Math.PI / 2);
    group.add(lens);

    const beamGeo = new THREE.CylinderGeometry(0.18, radiusBottom, len, 32, 1, true);
    const beamMat = createVolumetricBeamMaterial(colorHex, intensity);
    const beamMesh = new THREE.Mesh(beamGeo, beamMat);
    beamMesh.position.copy(start).addScaledVector(dir, 0.5);
    beamMesh.quaternion.copy(quat);
    beamMesh.userData.noDofDepth = true;
    group.add(beamMesh);
  };

  if (isCenter) {
    const rBeam = 6.2;
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const fx = Math.cos(ang) * rBeam;
      const fz = Math.sin(ang) * rBeam;
      const isWhite = i % 2 === 0;
      addConcertVolumetricBeam(
        fx,
        trussY - 0.12,
        fz,
        Math.cos(ang + 0.35) * 0.9,
        stageH - 0.25,
        Math.sin(ang + 0.35) * 0.9,
        isWhite ? 0xf8fafc : 0xa855f7,
        isWhite ? 2.6 : 3.4,
        (isWhite ? 0.14 : 0.19) * poolScale,
      );
    }
  } else {
    const ratios = [-1, -0.6, -0.2, 0.2, 0.6, 1];
    ratios.forEach((ratio, idx) => {
      const bx = ratio * beamSpread;
      const isWhite = idx % 2 === 1;
      addConcertVolumetricBeam(
        bx,
        trussY - 0.14,
        beamStartZ,
        bx * 0.28,
        stageH - 0.2,
        stageZ + 1.35,
        isWhite ? 0xf8fafc : 0xa855f7,
        isWhite ? 2.4 : 3.2,
        (isWhite ? 0.13 : 0.18) * poolScale,
      );
    });
  }
}

/**
 * Standardized smooth volumetric spotlight rig for tenant booths, F&B kiosks, and hall videotrons.
 * Uses the exact same GLSL Fresnel beam shader & soft radial floor pool as the Istora/Main Stage rig
 * so booth spotlights never show harsh polygon cone edges.
 */
export function addSmoothBoothSpotlightRig(opts: {
  parent: THREE.Object3D;
  fixtureBodyMat: THREE.Material;
  ledBarMat: THREE.Material;
  width: number;
  ceilingY: number;
  zBar: number;
  colorHex?: number;
  beamIntensity?: number;
  poolRadius?: number;
}) {
  const {
    parent,
    fixtureBodyMat,
    ledBarMat,
    width,
    ceilingY,
    zBar,
    colorHex = 0xc4b5fd,
    beamIntensity = 0.085,
    poolRadius = Math.min(2.6, Math.max(1.5, width * 0.72)),
  } = opts;

  const barW = Math.max(1.1, width * 0.72);
  const bar = new THREE.Mesh(new THREE.BoxGeometry(barW, 0.04, 0.065), ledBarMat);
  bar.position.set(0, ceilingY - 0.03, zBar);
  parent.add(bar);

  // Soft radial floor light pool matching main stage deck wash
  const c = new THREE.Color(colorHex);
  const r = Math.round(c.r * 255);
  const g = Math.round(c.g * 255);
  const b = Math.round(c.b * 255);
  const poolTex = createStageLightPoolTexture(
    `rgba(${r}, ${g}, ${b}, 0.20)`,
    `rgba(${r}, ${g}, ${b}, 0.06)`,
  );
  const floorPool = new THREE.Mesh(
    new THREE.PlaneGeometry(poolRadius * 2, poolRadius * 1.45),
    new THREE.MeshBasicMaterial({
      map: poolTex,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  floorPool.rotation.x = -Math.PI / 2;
  floorPool.position.set(0, 0.068, zBar + 0.32);
  floorPool.userData.noDofDepth = true;
  parent.add(floorPool);

  const offsets = width >= 4.5 ? [-width * 0.3, 0, width * 0.3] : [-width * 0.24, width * 0.24];
  const beamH = Math.max(1.15, ceilingY * 0.78);
  const beamRadBot = Math.min(1.05, width * 0.24);
  const dirNorm = new THREE.Vector3(0, -1, 0.14).normalize();
  const quat = new THREE.Quaternion().setFromUnitVectors(_upVec, dirNorm);

  const sharedBeamMat = createVolumetricBeamMaterial(colorHex, beamIntensity);
  const lensMat = new THREE.MeshBasicMaterial({ color: colorHex });

  for (const sx of offsets) {
    const start = new THREE.Vector3(sx, ceilingY - 0.08, zBar + 0.06);
    const can = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.072, 0.14, 14), fixtureBodyMat);
    can.position.copy(start);
    can.quaternion.copy(quat);
    parent.add(can);

    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.052, 14), lensMat);
    lens.rotation.x = Math.PI / 2;
    lens.position.copy(start).addScaledVector(dirNorm, 0.072);
    lens.quaternion.multiply(quat);
    lens.rotateX(Math.PI / 2);
    parent.add(lens);

    const coneGeo = new THREE.CylinderGeometry(0.048, beamRadBot, beamH, 28, 1, true);
    const cone = new THREE.Mesh(coneGeo, sharedBeamMat);
    cone.position.copy(start).addScaledVector(dirNorm, 0.07 + beamH * 0.5);
    cone.quaternion.copy(quat);
    cone.userData.noDofDepth = true;
    parent.add(cone);
  }
}
