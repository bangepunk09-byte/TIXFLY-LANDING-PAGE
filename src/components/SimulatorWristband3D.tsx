import { useEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Pause, Play, RotateCcw } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { formatDateRangeLabel } from './DateTimeRangePicker';
import { getThemeMeta, type SimTicketCategory, type SimulatorState } from '../types/simulator';
import {
  addLegoBrick,
  buildFloatingIslandUnderbelly,
  buildLegoCloud,
  buildLegoOakTree,
  buildVoxelRockCrag,
  createResourceTracker,
  LegoMaterialBank,
  TIX_LEGO,
} from './legoBrickPrimitives';
import {
  applyProceduralVoxelMapping,
  updateProceduralMappingTime,
} from './proceduralVoxelMapping';

export type WristbandViewMode = 'roll' | 'flat';

interface SimulatorWristband3DProps {
  state: SimulatorState;
  activeCategory: SimTicketCategory;
  isId: boolean;
  viewMode?: WristbandViewMode;
}

/** Detect software WebGL once from GPU renderer string (never UA) */
function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

/** Deterministic 8-digit wristband serial (like 00384854) */
function getBandSerial(state: SimulatorState, cat: SimTicketCategory): string {
  const seed = `${state.slug || 'event'}-${cat.id}-${cat.price}`;
  let out = '';
  for (let i = 0; i < 8; i++) {
    out += String((seed.charCodeAt(i % seed.length) * (i + 7) + i * 13) % 10);
  }
  return out;
}

/** Short tier monogram for the oval badge on right side (e.g. "VIP", "EB", "GA") */
function getTierCode(name: string): string {
  const clean = name.trim().toUpperCase();
  if (!clean) return 'GA';
  if (clean.includes('VVIP')) return 'VVIP';
  if (clean.includes('VIP')) return 'VIP';
  if (clean.includes('EARLY')) return 'EB';
  if (clean.includes('PRESS')) return 'PR';
  if (clean.includes('PASS')) return 'PA';
  const words = clean.split(/\s+/).filter(Boolean);
  if (words.length === 1) return words[0].slice(0, 2);
  return `${words[0][0]}${words[1][0]}`.slice(0, 3);
}

/** Generate clean outer Tyvek/paper wristband texture (2048x256) matching attached reference */
function createSimpleBandTextures(
  state: SimulatorState,
  activeCategory: SimTicketCategory,
  anisotropy: number,
  artworkImg?: HTMLImageElement | null,
): { outerTex: THREE.CanvasTexture; innerTex: THREE.CanvasTexture } {
  const W = 2048;
  const H = 256;
  const theme = getThemeMeta(state.landingTheme, state.customAccentColor);
  const bgHex = theme.accent === '#C6FF34' ? '#E9EE1E' : theme.accent;
  const isLightBg = theme.onAccent !== '#FFFFFF';
  const inkHex = isLightBg ? '#0B0B0D' : '#FFFFFF';
  const subInk = isLightBg ? 'rgba(11,11,13,0.85)' : 'rgba(255,255,255,0.88)';
  const serial = getBandSerial(state, activeCategory);
  const dateShort = formatDateRangeLabel(state.eventSchedule.startDate, state.eventSchedule.endDate)
    .split('–')[0]
    .trim()
    .toUpperCase();
  const titleUpper = (state.eventName || 'YOUR EVENT NAME').toUpperCase();
  const hashtag = (activeCategory.hashtag || `#${(state.slug || 'TIXFLY').replace(/-/g, '').slice(0, 14)}`).toUpperCase();
  const tierCode = getTierCode(activeCategory.name);

  // ---------- OUTER FACE CANVAS ----------
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  // Solid vibrant base color
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, W, H);

  // Optional custom wristband artwork wrap across print area (between seal & tier stamp)
  const sealW = 220;
  if (artworkImg && artworkImg.naturalWidth > 0 && artworkImg.naturalHeight > 0) {
    ctx.save();
    ctx.globalAlpha = 0.24;
    const printX = sealW;
    const printW = W - sealW;
    const imgRatio = artworkImg.naturalWidth / artworkImg.naturalHeight;
    const tileW = Math.max(H, Math.round(H * imgRatio));
    for (let tx = printX; tx < printX + printW; tx += tileW) {
      ctx.drawImage(artworkImg, tx, 0, tileW, H);
    }
    ctx.restore();
    // Subtle tint overlay so typography stays razor-sharp
    ctx.save();
    ctx.fillStyle = isLightBg ? 'rgba(233,238,30,0.42)' : 'rgba(12,10,26,0.46)';
    ctx.fillRect(sealW, 0, W - sealW, H);
    ctx.restore();
  }

  // Subtle fibrous Tyvek paper grain
  ctx.save();
  ctx.strokeStyle = isLightBg ? 'rgba(0,0,0,0.035)' : 'rgba(255,255,255,0.04)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 360; i++) {
    const x = (i * 113) % W;
    const y = (i * 67) % H;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 18, y + ((i % 3) - 1) * 9);
    ctx.stroke();
  }
  ctx.restore();

  // White tamper-evident adhesive seal zone on left seam (x: 0..220)
  ctx.fillStyle = '#E6E8EE';
  ctx.fillRect(0, 0, sealW, H);

  // Subtle zigzag die-cut tamper lines inside white seal zone
  ctx.save();
  ctx.strokeStyle = 'rgba(0,0,0,0.22)';
  ctx.lineWidth = 2;
  for (let col = 0; col < 5; col++) {
    const bx = 28 + col * 24;
    ctx.beginPath();
    for (let y = 16; y <= H - 16; y += 16) {
      const zx = bx + ((y / 16) % 2 === 0 ? 0 : 12);
      if (y === 16) ctx.moveTo(zx, y);
      else ctx.lineTo(zx, y);
    }
    ctx.stroke();
  }
  ctx.restore();

  // Vertical serial number right next to color edge (like 00384854)
  ctx.save();
  ctx.translate(sealW - 26, H / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.fillStyle = '#18181B';
  ctx.font = '700 28px "Plus Jakarta Sans", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(serial, 0, 0);
  ctx.restore();

  // Crisp square artwork emblem beside the seal if uploaded
  let textStartX = sealW + 46;
  if (artworkImg && artworkImg.naturalWidth > 0 && artworkImg.naturalHeight > 0) {
    const thumbSize = 188;
    const thumbX = sealW + 34;
    const thumbY = (H - thumbSize) / 2;
    ctx.save();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.roundRect(thumbX - 6, thumbY - 6, thumbSize + 12, thumbSize + 12, 16);
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(thumbX, thumbY, thumbSize, thumbSize, 12);
    ctx.clip();
    ctx.drawImage(artworkImg, thumbX, thumbY, thumbSize, thumbSize);
    ctx.restore();
    textStartX = thumbX + thumbSize + 38;
  }

  // Bold event name headline wrapping cleanly across main print band
  ctx.save();
  ctx.fillStyle = inkHex;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const maxPrintW = W - textStartX - 230;
  let fontSize = 128;
  ctx.font = `900 ${fontSize}px "Plus Jakarta Sans", sans-serif`;
  while (fontSize > 64 && ctx.measureText(titleUpper).width > maxPrintW) {
    fontSize -= 6;
    ctx.font = `900 ${fontSize}px "Plus Jakarta Sans", sans-serif`;
  }
  ctx.fillText(titleUpper, textStartX, H * 0.44);

  // Clean bottom repeating sub-line: hashtag · tier · date
  ctx.fillStyle = subInk;
  ctx.font = '800 32px "Plus Jakarta Sans", sans-serif';
  const subText = `${hashtag}      ${activeCategory.name.toUpperCase()}      ${dateShort} · ${state.eventSchedule.startTime}`;
  ctx.fillText(subText, textStartX + 4, H * 0.82);
  ctx.restore();

  // Crisp oval tier badge near end of band (matches reference image_318f1233)
  ctx.save();
  const badgeCx = W - 110;
  const badgeCy = H / 2;
  ctx.strokeStyle = inkHex;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(badgeCx, badgeCy, 74, 46, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = inkHex;
  ctx.font = '800 40px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(tierCode, badgeCx, badgeCy + 2);
  ctx.restore();

  // ---------- INNER FACE CANVAS (subtle reverse print bleed-through) ----------
  const innerCanvas = document.createElement('canvas');
  innerCanvas.width = W;
  innerCanvas.height = H;
  const ictx = innerCanvas.getContext('2d')!;
  // Slightly softer warm paper backing color
  ictx.fillStyle = isLightBg ? '#D7D58A' : '#E6E4F0';
  ictx.fillRect(0, 0, W, H);
  // Mirror outer canvas subtly onto inner side for realistic Tyvek translucency
  ictx.save();
  ictx.globalAlpha = isLightBg ? 0.16 : 0.1;
  ictx.translate(W, 0);
  ictx.scale(-1, 1);
  ictx.drawImage(canvas, 0, 0);
  ictx.restore();

  const outerTex = new THREE.CanvasTexture(canvas);
  outerTex.colorSpace = THREE.SRGBColorSpace;
  outerTex.anisotropy = anisotropy;
  outerTex.wrapS = THREE.RepeatWrapping;
  outerTex.needsUpdate = true;

  const innerTex = new THREE.CanvasTexture(innerCanvas);
  innerTex.colorSpace = THREE.SRGBColorSpace;
  innerTex.anisotropy = anisotropy;
  innerTex.wrapS = THREE.RepeatWrapping;
  innerTex.needsUpdate = true;

  return { outerTex, innerTex };
}

/** 3D Rolled Tyvek Wristband (Clean circular loop with subtle bleed-through inside) */
function RolledWristband3D({
  state,
  activeCategory,
  isId,
}: SimulatorWristband3DProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const [autoSpin, setAutoSpin] = useState(true);
  const autoSpinRef = useRef(autoSpin);
  const requestRenderRef = useRef<(() => void) | null>(null);
  const matsRef = useRef<{
    outerMat: THREE.MeshStandardMaterial;
    innerMat: THREE.MeshStandardMaterial;
    maxAniso: number;
  } | null>(null);
  const resetCamRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    autoSpinRef.current = autoSpin;
    requestRenderRef.current?.();
  }, [autoSpin]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    if (isSoftwareGl) {
      setAutoSpin(false);
      autoSpinRef.current = false;
    }

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.92;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const scene = new THREE.Scene();

    // Clean studio reflection environment
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const width = container.clientWidth || 560;
    const height = container.clientHeight || 340;
    renderer.setSize(width, height, false);

    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 40);
    const homePos: [number, number, number] = [0.25, -0.35, 3.85];
    camera.position.set(...homePos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 0, 0);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.enablePan = false;
    controls.minDistance = 2.0;
    controls.maxDistance = 6.5;
    controls.update();

    // Sunlit voxel diorama lighting rig so brand colors stay crisp with warm sun + turquoise sky bounce
    scene.add(new THREE.HemisphereLight(0x88d9ec, 0x5c422c, 0.56));
    const keyLight = new THREE.DirectionalLight(0xfff1d4, 1.28);
    keyLight.position.set(3.5, 5.0, 5.2);
    scene.add(keyLight);
    const fillLight = new THREE.DirectionalLight(0x74cde2, 0.42);
    fillLight.position.set(-4.2, -1.2, 2.8);
    scene.add(fillLight);

    // Miniature Floating Voxel Island Showcase Pedestal tucked cleanly beneath the wristband
    const voxelTracker = createResourceTracker();
    const voxelMats = new LegoMaterialBank(voxelTracker, maxAniso);
    const pedestalGroup = new THREE.Group();
    pedestalGroup.position.set(0, -0.78, -0.05);
    pedestalGroup.scale.setScalar(0.088);
    // Sunlit grass top terrace + terracotta cliff underbelly + turquoise sea halo
    addLegoBrick(pedestalGroup, voxelTracker, voxelMats, 0, 0, 0, 22, 0.9, 22, TIX_LEGO.LEAF_SUNLIT, {
      surface: 'grass',
      castShadow: false,
    });
    buildFloatingIslandUnderbelly(pedestalGroup, voxelTracker, voxelMats, 11.1, 11.1, -0.04, -4.6, 513);
    const miniOcean = new THREE.Mesh(
      voxelTracker.trackGeo(new THREE.CylinderGeometry(24, 24, 0.35, 32)),
      voxelMats.plastic(0x1b96b8, { surface: 'water', roughness: 0.22, uvRepeat: [6, 6] }),
    );
    miniOcean.position.y = -4.85;
    pedestalGroup.add(miniOcean);
    const miniCrag = buildVoxelRockCrag(voxelTracker, voxelMats, 1.05, 19);
    miniCrag.position.set(-8.2, 0.9, -6.4);
    const miniOak = buildLegoOakTree(voxelTracker, voxelMats, TIX_LEGO.LEAF_SUNLIT, TIX_LEGO.LEAF_MID, 1.15);
    miniOak.position.set(7.8, 0.9, -5.8);
    const miniCloudL = buildLegoCloud(voxelTracker, voxelMats, 0.95);
    miniCloudL.position.set(-16.5, 8.8, -12.0);
    const miniCloudR = buildLegoCloud(voxelTracker, voxelMats, 0.85);
    miniCloudR.position.set(17.0, 9.8, -11.0);
    pedestalGroup.add(miniCrag, miniOak, miniCloudL, miniCloudR);
    scene.add(pedestalGroup);

    // Clean circular wristband loop (slightly open perspective matches reference image_43e5388a)
    const bandGroup = new THREE.Group();
    bandGroup.position.y = 0.08;
    bandGroup.rotation.x = 0.12;
    bandGroup.rotation.y = -0.38;
    scene.add(bandGroup);

    const RADIUS = 1.28;
    const HEIGHT = 0.42;
    const radialSegs = 96;

    const outerGeo = new THREE.CylinderGeometry(RADIUS, RADIUS, HEIGHT, radialSegs, 1, true);
    const innerGeo = new THREE.CylinderGeometry(RADIUS - 0.008, RADIUS - 0.008, HEIGHT, radialSegs, 1, true);

    const { outerTex, innerTex } = createSimpleBandTextures(state, activeCategory, maxAniso);

    const outerMat = new THREE.MeshStandardMaterial({
      map: outerTex,
      roughness: 0.88,
      metalness: 0.0,
      envMapIntensity: 0.2,
      side: THREE.FrontSide,
    });
    const innerMat = new THREE.MeshStandardMaterial({
      map: innerTex,
      roughness: 0.92,
      metalness: 0.0,
      envMapIntensity: 0.14,
      side: THREE.BackSide,
    });
    applyProceduralVoxelMapping(outerMat, {
      mode: 'fabric',
      scale: 5.5,
      strength: 0.45,
      sunWarmth: 0.14,
    });
    applyProceduralVoxelMapping(innerMat, {
      mode: 'fabric',
      scale: 5.5,
      strength: 0.38,
      sunWarmth: 0.08,
    });

    const outerMesh = new THREE.Mesh(outerGeo, outerMat);
    const innerMesh = new THREE.Mesh(innerGeo, innerMat);
    bandGroup.add(outerMesh, innerMesh);

    matsRef.current = { outerMat, innerMat, maxAniso };

    // Paced on-demand render loop
    let frameId = 0;
    let disposed = false;
    let lastTime = performance.now();
    let renderBusy = false;
    let renderDirty = false;
    let resetting = false;

    const afterDraw = (cb: () => void) => {
      if (disposed) return;
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || !gl.fenceSync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (st === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const drawFrame = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      updateProceduralMappingTime(now / 1000);

      let needsMore = false;
      if (autoSpinRef.current) {
        bandGroup.rotation.y += dt * 0.45;
        pedestalGroup.rotation.y -= dt * 0.14;
        needsMore = true;
      }

      if (resetting) {
        camera.position.x = THREE.MathUtils.damp(camera.position.x, homePos[0], 7, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, homePos[1], 7, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, homePos[2], 7, dt);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, 0, 7, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, 0, 7, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, 0, 7, dt);
        if (camera.position.distanceTo(new THREE.Vector3(...homePos)) < 0.02) {
          resetting = false;
        } else {
          needsMore = true;
        }
      }

      controls.update();
      renderer.render(scene, camera);

      const done = () => {
        renderBusy = false;
        if (renderDirty || needsMore) {
          renderDirty = false;
          requestRender();
        }
      };
      if (isSoftwareGl) afterDraw(done);
      else done();
    };

    const requestRender = () => {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(drawFrame);
    };
    requestRenderRef.current = requestRender;

    resetCamRef.current = () => {
      resetting = true;
      bandGroup.rotation.set(0.12, -0.38, 0);
      requestRender();
    };

    const onStart = () => {
      resetting = false;
      setAutoSpin(false);
      autoSpinRef.current = false;
    };
    const onChange = () => requestRender();
    controls.addEventListener('start', onStart);
    controls.addEventListener('change', onChange);

    const ro = new ResizeObserver((entries) => {
      const e = entries[0];
      if (!e || disposed) return;
      const w = Math.max(120, Math.round(e.contentRect.width));
      const h = Math.max(120, Math.round(e.contentRect.height));
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      requestRender();
    });
    ro.observe(container);

    requestRender();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      ro.disconnect();
      controls.removeEventListener('start', onStart);
      controls.removeEventListener('change', onChange);
      controls.dispose();
      envTex.dispose();
      outerGeo.dispose();
      innerGeo.dispose();
      outerMat.map?.dispose();
      innerMat.map?.dispose();
      outerMat.dispose();
      innerMat.dispose();
      for (const g of voxelTracker.geometries) g.dispose();
      for (const m of voxelTracker.materials) m.dispose();
      for (const t of voxelTracker.textures) t.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      requestRenderRef.current = null;
      matsRef.current = null;
      resetCamRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const bandArtwork = activeCategory.wristbandImage || activeCategory.ticketImage || state.thumbnail;

  // Update textures reactively without tearing down WebGL (including uploaded wristband artwork)
  useEffect(() => {
    const mats = matsRef.current;
    if (!mats) return;

    let cancelled = false;
    const applyTextures = (img?: HTMLImageElement | null) => {
      if (cancelled || !matsRef.current) return;
      const { outerTex, innerTex } = createSimpleBandTextures(
        state,
        activeCategory,
        matsRef.current.maxAniso,
        img,
      );
      const oldOuter = matsRef.current.outerMat.map;
      const oldInner = matsRef.current.innerMat.map;
      matsRef.current.outerMat.map = outerTex;
      matsRef.current.innerMat.map = innerTex;
      matsRef.current.outerMat.needsUpdate = true;
      matsRef.current.innerMat.needsUpdate = true;
      oldOuter?.dispose();
      oldInner?.dispose();
      requestRenderRef.current?.();
    };

    if (bandArtwork) {
      applyTextures(null);
      const img = new Image();
      if (!bandArtwork.startsWith('data:')) img.crossOrigin = 'anonymous';
      img.onload = () => applyTextures(img);
      img.src = bandArtwork;
    } else {
      applyTextures(null);
    }

    return () => {
      cancelled = true;
    };
  }, [state, activeCategory, bandArtwork]);

  return (
    <div className="relative h-[300px] w-full overflow-hidden rounded-[20px] border border-white/10 bg-[#121214] sm:h-[320px]">
      <div className="pointer-events-none absolute left-3.5 top-3.5 z-10 rounded-full border border-white/12 bg-black/55 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-lime">
        {isId ? 'Drag putar 360° · Scroll zoom' : 'Drag to rotate 360° · Scroll to zoom'}
      </div>

      <div ref={mountRef} className="h-full w-full cursor-grab active:cursor-grabbing" />

      {/* Minimal bottom playback dock */}
      <div className="absolute bottom-3 left-1/2 z-10 flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-white/12 bg-[#1B1B1F]/95 px-2.5 py-1 shadow-lg">
        <button
          type="button"
          onClick={() => setAutoSpin((s) => !s)}
          className="inline-flex h-7 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-[11px] font-bold text-white transition-colors hover:text-lime"
        >
          {autoSpin ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
          <span>{autoSpin ? (isId ? 'Jeda Putar' : 'Pause') : (isId ? 'Putar Otomatis' : 'Auto Spin')}</span>
        </button>
        <span className="h-3.5 w-px bg-white/15" aria-hidden="true" />
        <button
          type="button"
          onClick={() => resetCamRef.current?.()}
          className="inline-flex h-7 items-center gap-1 whitespace-nowrap rounded-full px-2.5 text-[11px] font-semibold text-white/75 transition-colors hover:text-white"
        >
          <RotateCcw className="h-3 w-3" />
          <span>Reset</span>
        </button>
      </div>
    </div>
  );
}

/** Flat Extended Strip Wristband (`Memanjang`) matching attached reference image_318f1233 */
function FlatWristbandStrip({
  state,
  activeCategory,
}: {
  state: SimulatorState;
  activeCategory: SimTicketCategory;
}) {
  const theme = getThemeMeta(state.landingTheme, state.customAccentColor);
  const bgHex = theme.accent === '#C6FF34' ? '#E9EE1E' : theme.accent;
  const isLightBg = theme.onAccent !== '#FFFFFF';
  const inkHex = isLightBg ? '#0B0B0D' : '#FFFFFF';
  const serial = getBandSerial(state, activeCategory);
  const tierCode = getTierCode(activeCategory.name);
  const dateLabel = formatDateRangeLabel(state.eventSchedule.startDate, state.eventSchedule.endDate)
    .split('–')[0]
    .trim()
    .toUpperCase();
  const qrValue = `https://event.tixfly.id/band/${state.slug || 'event'}-${serial}`;
  const artwork = activeCategory.wristbandImage || activeCategory.ticketImage || state.thumbnail;

  const stripRef = useRef<HTMLDivElement>(null);
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const rotX = useSpring(useTransform(my, [-0.5, 0.5], [10, -10]), { stiffness: 260, damping: 24 });
  const rotY = useSpring(useTransform(mx, [-0.5, 0.5], [-6, 6]), { stiffness: 260, damping: 24 });

  const handleMove = (e: MouseEvent<HTMLDivElement>) => {
    if (!stripRef.current) return;
    const rect = stripRef.current.getBoundingClientRect();
    mx.set((e.clientX - rect.left) / rect.width - 0.5);
    my.set((e.clientY - rect.top) / rect.height - 0.5);
  };

  return (
    <div
      ref={stripRef}
      onMouseMove={handleMove}
      onMouseLeave={() => {
        mx.set(0);
        my.set(0);
      }}
      className="flex min-h-[260px] w-full flex-col items-center justify-center rounded-[20px] border border-white/10 bg-[#121214] px-3 py-10 [perspective:1200px] sm:px-5"
    >
      <motion.div
        style={{
          rotateX: rotX,
          rotateY: rotY,
          transformStyle: 'preserve-3d',
          backgroundColor: bgHex,
          color: inkHex,
        }}
        className="flex w-full max-w-[660px] h-[68px] sm:h-[78px] select-none items-stretch overflow-hidden rounded-[4px] shadow-[0_22px_40px_rgba(0,0,0,0.55)]"
      >
        {/* Left white adhesive flap with 2 punch holes + zigzag tamper slits */}
        <div className="relative flex w-[76px] sm:w-[96px] shrink-0 items-center bg-[#F3F4F6] text-black pl-1.5 pr-1">
          <div className="flex flex-col justify-between h-[42px] sm:h-[48px] shrink-0 mr-1">
            <span className="h-2.5 w-2.5 rounded-full bg-[#121214]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#121214]" />
          </div>
          {/* Zigzag die-cut slits */}
          <svg viewBox="0 0 44 64" className="h-full w-full opacity-55" aria-hidden="true">
            {[4, 13, 22, 31].map((x) => (
              <path
                key={x}
                d={`M${x} 4 L${x + 6} 12 L${x} 20 L${x + 6} 28 L${x} 36 L${x + 6} 44 L${x} 52 L${x + 6} 60`}
                fill="none"
                stroke="#0B0B0D"
                strokeWidth="1.3"
              />
            ))}
          </svg>
        </div>

        {/* Main vibrant printed zone */}
        <div className="flex flex-1 min-w-0 items-center justify-between gap-2 px-2.5 sm:px-3.5">
          {/* Left admission + date */}
          <div className="hidden sm:flex shrink-0 flex-col leading-[1.1] text-center">
            <span className="text-[7px] font-black uppercase tracking-wider opacity-85">
              {activeCategory.name || 'ADMISSION'}
            </span>
            <span className="mt-0.5 text-[7px] font-bold tabular-nums opacity-75">
              {dateLabel}
            </span>
            <span className="mt-0.5 text-[6px] font-mono font-bold tracking-wider opacity-65">
              #{serial}
            </span>
          </div>

          {/* Mini QR or uploaded artwork icon */}
          <div className="flex h-10 w-10 sm:h-11 sm:w-11 shrink-0 items-center justify-center overflow-hidden rounded-[4px] bg-white p-0.5 shadow-xs">
            {artwork ? (
              <img
                src={artwork}
                alt={state.eventName}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover rounded-[2px]"
              />
            ) : (
              <QRCodeSVG value={qrValue} size={38} level="L" bgColor="#FFFFFF" fgColor="#0B0B0D" />
            )}
          </div>

          {/* Bold central event title */}
          <div className="min-w-0 flex-1 text-center">
            <p className="truncate text-[15px] font-black uppercase tracking-[-0.02em] leading-none sm:text-[20px]">
              {state.eventName || 'Your Event Name'}
            </p>
            <p className="mt-1 truncate text-[7px] font-bold uppercase tracking-[0.12em] opacity-80 sm:text-[8px]">
              {state.category} · {state.location || 'Venue'}
            </p>
          </div>

          {/* Oval Tier Stamp matching reference image_318f1233 */}
          <div
            style={{ borderColor: inkHex }}
            className="flex h-8 w-12 sm:h-9 sm:w-14 shrink-0 items-center justify-center rounded-full border-[1.75px] text-[10px] sm:text-[11px] font-black tracking-tight"
          >
            {tierCode}
          </div>
        </div>

        {/* Right white alignment tip tab */}
        <div className="flex w-[22px] sm:w-[26px] shrink-0 flex-col items-center justify-between bg-[#F3F4F6] py-2.5 sm:py-3">
          <span className="h-2.5 w-2.5 rounded-full bg-[#121214]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#121214]" />
        </div>
      </motion.div>
    </div>
  );
}

export function SimulatorWristband3D({
  state,
  activeCategory,
  isId,
  viewMode: controlledViewMode,
}: SimulatorWristband3DProps) {
  const [internalViewMode, setInternalViewMode] = useState<WristbandViewMode>('roll');
  const viewMode = controlledViewMode ?? internalViewMode;

  const modes = useMemo(
    () => [
      { id: 'roll' as const, label: isId ? '3D Loop' : '3D Loop' },
      { id: 'flat' as const, label: isId ? 'Flat' : 'Flat' },
    ],
    [isId],
  );

  return (
    <div className="flex flex-col items-center gap-3">
      {!controlledViewMode && (
        <div className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/5 p-1">
          {modes.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setInternalViewMode(m.id)}
              className={`h-7 whitespace-nowrap rounded-full px-3 text-[11px] font-bold transition-all ${
                viewMode === m.id
                  ? 'bg-lime text-black'
                  : 'text-white/75 hover:text-white'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      )}

      {viewMode === 'roll' ? (
        <div className="w-full">
          <RolledWristband3D state={state} activeCategory={activeCategory} isId={isId} />
        </div>
      ) : (
        <FlatWristbandStrip state={state} activeCategory={activeCategory} />
      )}

      <p className="max-w-md text-center text-xs text-white/65">
        {viewMode === 'roll'
          ? isId
            ? 'Versi gelang bulat simpel (Tyvek) dengan segel zigzag putih, nomor seri vertikal, dan efek cetak tembus tipis di bagian dalam.'
            : 'Simple rolled Tyvek wristband with white tamper-seal flap, vertical serial number, and subtle inner print bleed-through.'
          : isId
            ? 'Versi memanjang end-to-end dengan lubang alignment, pola zigzag segel, QR/artwork, judul event, dan cap kategori oval.'
            : 'Flat extended wristband showing alignment punch holes, tamper zigzag slits, QR/artwork, event headline, and oval tier stamp.'}
      </p>
    </div>
  );
}
