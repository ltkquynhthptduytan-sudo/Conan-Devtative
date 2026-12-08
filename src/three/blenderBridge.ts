import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { BuiltCar3D } from './carBuilder3D';

export type ViewportShadingMode = 'PBR' | 'WIREFRAME' | 'CLAY';
export type StudioLightingPreset = 'STUDIO' | 'TOKYO' | 'CYBER';

export interface BlenderCarBundle {
  name: string;
  buffer: ArrayBuffer;
  rotateTurns: number;
}

/**
 * Generates a realistic 2x2 diagonal twill Carbon Fiber weave texture + bump map
 * for Blender-grade automotive aero parts (hoods, splitters, wings, diffusers).
 */
export function createCarbonWeaveTexture(): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  dispose: () => void;
} {
  const size = 64;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  const cell = 8;
  for (let y = 0; y < size; y += cell) {
    for (let x = 0; x < size; x += cell) {
      const ix = x / cell;
      const iy = y / cell;
      const diag = (ix + iy) % 4;
      const isWarp = diag < 2;

      const grad = cCtx.createLinearGradient(x, y, x + cell, y + cell);
      if (isWarp) {
        grad.addColorStop(0, '#1f2937');
        grad.addColorStop(0.5, '#374151');
        grad.addColorStop(1, '#0f172a');
      } else {
        grad.addColorStop(0, '#090d14');
        grad.addColorStop(0.5, '#1e293b');
        grad.addColorStop(1, '#030712');
      }
      cCtx.fillStyle = grad;
      cCtx.fillRect(x, y, cell, cell);

      bCtx.fillStyle = isWarp ? '#d4d4d8' : '#52525b';
      bCtx.fillRect(x, y, cell - 1, cell - 1);
      bCtx.fillStyle = '#18181b';
      bCtx.fillRect(x + cell - 1, y, 1, cell);
      bCtx.fillRect(x, y + cell - 1, cell, 1);
    }
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(9, 9);
  map.needsUpdate = true;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.colorSpace = THREE.NoColorSpace;
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(9, 9);
  bumpMap.needsUpdate = true;

  return {
    map,
    bumpMap,
    dispose: () => {
      map.dispose();
      bumpMap.dispose();
    },
  };
}

/**
 * Generates cross-drilled & brushed steel brake rotor texture.
 */
export function createBrakeDiscTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const cx = size / 2;
  const cy = size / 2;
  ctx.fillStyle = '#64748b';
  ctx.fillRect(0, 0, size, size);

  const grad = ctx.createRadialGradient(cx, cy, 24, cx, cy, 124);
  grad.addColorStop(0, '#1e293b');
  grad.addColorStop(0.36, '#334155');
  grad.addColorStop(0.4, '#94a3b8');
  grad.addColorStop(0.75, '#cbd5e1');
  grad.addColorStop(0.95, '#64748b');
  grad.addColorStop(1, '#1e293b');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, 124, 0, Math.PI * 2);
  ctx.fill();

  // Concentric brushed machining grooves
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.28)';
  ctx.lineWidth = 1.5;
  for (let r = 56; r <= 114; r += 7) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Cross-drilled cooling holes in spiral arms
  ctx.fillStyle = '#0f172a';
  const arms = 10;
  for (let a = 0; a < arms; a++) {
    const baseAngle = (a / arms) * Math.PI * 2;
    for (let h = 0; h < 3; h++) {
      const r = 64 + h * 18;
      const ang = baseAngle + h * 0.14;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(ang) * r, cy + Math.sin(ang) * r, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates subtle micro-flake clearcoat bump texture for Blender Principled BSDF automotive paint look.
 */
export function createMetallicFlakeBumpTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 1600; i++) {
    const x = (i * 53) % size;
    const y = (i * 97 + Math.floor(i / 11) * 17) % size;
    const v = 112 + (i % 32);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(x, y, 1, 1);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  tex.needsUpdate = true;
  return tex;
}

const clayMaterial = new THREE.MeshStandardMaterial({
  color: 0xd6d1c8,
  roughness: 0.58,
  metalness: 0.04,
});

const wireOverrideMaterial = new THREE.MeshBasicMaterial({
  color: 0x38bdf8,
  wireframe: true,
});

/**
 * Non-destructively switches a Three.js car hierarchy between PBR Real, Blender Wireframe,
 * and Blender Sculpt Clay Viewport Shading modes.
 */
export function applyViewportShading(root: THREE.Object3D, mode: ViewportShadingMode) {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    if (mesh.userData?.noExport) return;

    if (!mesh.userData.__origMat) {
      mesh.userData.__origMat = mesh.material;
    }

    if (mode === 'PBR') {
      mesh.material = mesh.userData.__origMat;
    } else if (mode === 'WIREFRAME') {
      mesh.material = wireOverrideMaterial;
    } else {
      // CLAY mode: keep transparent glass slightly tinted so interior rollcage stays visible
      const orig = mesh.userData.__origMat as THREE.Material | THREE.Material[];
      const isTransparent = Array.isArray(orig) ? orig[0]?.transparent : orig?.transparent;
      if (isTransparent) {
        mesh.material = orig;
      } else {
        mesh.material = clayMaterial;
      }
    }
  });
}

/**
 * Exports the live Three.js customized car scene hierarchy as a binary `.glb` file
 * ready to open directly inside Blender (File -> Import -> glTF 2.0).
 */
export async function exportCarToBlenderGLB(
  carRoot: THREE.Object3D,
  fileName: string
): Promise<void> {
  // Temporarily restore PBR materials & hide runtime-only helpers (contact shadow / underglow / flames)
  applyViewportShading(carRoot, 'PBR');
  const restoredStates: Array<{ obj: THREE.Object3D; prevVisible: boolean }> = [];

  carRoot.traverse((obj) => {
    if (obj.userData?.noExport) {
      restoredStates.push({ obj, prevVisible: obj.visible });
      obj.visible = false;
    }
  });

  try {
    const exporter = new GLTFExporter();
    const result = await exporter.parseAsync(carRoot, {
      binary: true,
      onlyVisible: true,
    });

    if (!(result instanceof ArrayBuffer)) {
      throw new Error('GLTFExporter did not return a binary GLB buffer.');
    }

    const blob = new Blob([result], { type: 'model/gltf-binary' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const safeName = fileName
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/g, '-')
      .replace(/^-+|-+$/g, '');
    link.href = url;
    link.download = `${safeName || 'beika-custom-car'}.glb`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  } finally {
    for (const item of restoredStates) {
      item.obj.visible = item.prevVisible;
    }
  }
}

/**
 * Loads a user-created `.glb` / `.gltf` car exported from Blender, normalizes scale & floor alignment,
 * binds wheel spin & braking emissives where detectable, and adapts it into BuiltCar3D so it works
 * in both the 3D Garage and Beika Racing / Drift Circuit!
 */
export async function loadBlenderCarGLB(
  arrayBuffer: ArrayBuffer,
  rotationQuarterTurns = 0,
  contactShadowTex?: THREE.Texture
): Promise<BuiltCar3D> {
  const loader = new GLTFLoader();
  const gltf = await loader.parseAsync(arrayBuffer, '');
  const modelRoot = gltf.scene;

  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // Rotate according to user axis correction (Blender -Y forward vs Three.js +Z forward)
  modelRoot.rotation.y = rotationQuarterTurns * (Math.PI / 2);
  modelRoot.updateMatrixWorld(true);

  const initialBox = new THREE.Box3().setFromObject(modelRoot);
  const initialSize = new THREE.Vector3();
  initialBox.getSize(initialSize);

  const maxHoriz = Math.max(initialSize.x, initialSize.z, 0.001);
  const targetLen = 4.45;
  const normScale = targetLen / maxHoriz;

  modelRoot.scale.multiplyScalar(normScale);
  modelRoot.updateMatrixWorld(true);

  const scaledBox = new THREE.Box3().setFromObject(modelRoot);
  const scaledCenter = new THREE.Vector3();
  const scaledSize = new THREE.Vector3();
  scaledBox.getCenter(scaledCenter);
  scaledBox.getSize(scaledSize);

  // Center X/Z around 0 and rest wheels flush on ground (y = 0)
  modelRoot.position.x -= scaledCenter.x;
  modelRoot.position.z -= scaledCenter.z;
  modelRoot.position.y -= scaledBox.min.y;
  bodyGroup.add(modelRoot);

  const wheelSpinners: THREE.Group[] = [];
  const brakeGlowMats: THREE.MeshStandardMaterial[] = [];

  modelRoot.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;

      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        const std = m as THREE.MeshStandardMaterial;
        if (std && 'envMapIntensity' in std) {
          std.envMapIntensity = Math.max(std.envMapIntensity || 1, 1.25);
        }
        if (
          std &&
          std.isMeshStandardMaterial &&
          (/tail|brake|stop/i.test(mesh.name) || /tail|brake|stop/i.test(std.name))
        ) {
          brakeGlowMats.push(std);
        }
      }
    }

    if (/wheel|tire|tyre|rim|banh/i.test(obj.name) && obj !== modelRoot) {
      if (obj instanceof THREE.Group) {
        wheelSpinners.push(obj);
      }
    }
  });

  const carLength = Math.max(3.6, Math.min(5.2, scaledSize.z));
  const carWidth = Math.max(1.6, Math.min(2.4, scaledSize.x));
  const carHeight = Math.max(1.0, Math.min(2.0, scaledSize.y));

  if (contactShadowTex) {
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(carWidth * 1.48, carLength * 1.18),
      new THREE.MeshBasicMaterial({
        map: contactShadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.78,
      })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.015;
    shadow.userData.noExport = true;
    root.add(shadow);
  }

  // Dual Nitro Exhaust Flames at rear so imported Blender cars still get full N2O visual feedback
  const nitroFlames: THREE.Mesh[] = [];
  const flameMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.92,
  });
  [-carWidth * 0.25, carWidth * 0.25].forEach((ex) => {
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.62, 10), flameMat);
    flame.rotation.x = -Math.PI / 2;
    flame.position.set(ex, 0.24, -carLength * 0.52 - 0.24);
    flame.visible = false;
    flame.userData.noExport = true;
    bodyGroup.add(flame);
    nitroFlames.push(flame);
  });

  const dummySteerL = new THREE.Group();
  const dummySteerR = new THREE.Group();

  const wheelRadius = 0.34;
  const update = (
    speedMs: number,
    steerAngle: number,
    nitroOn: boolean,
    braking: boolean,
    dt: number,
    slipAngleRad = 0
  ) => {
    const spinDelta = (speedMs / wheelRadius) * dt;
    for (const w of wheelSpinners) {
      w.rotation.x += spinDelta;
    }

    const lateralRoll =
      -steerAngle * Math.min(1, Math.abs(speedMs) / 26) * 0.08 - slipAngleRad * 0.07;
    bodyGroup.rotation.z = THREE.MathUtils.damp(bodyGroup.rotation.z, lateralRoll, 10, dt);
    bodyGroup.rotation.x = THREE.MathUtils.damp(
      bodyGroup.rotation.x,
      braking ? 0.03 : nitroOn ? -0.025 : 0,
      10,
      dt
    );

    for (const mat of brakeGlowMats) {
      mat.emissiveIntensity = braking ? 4.2 : 1.8;
    }

    for (const flame of nitroFlames) {
      flame.visible = nitroOn;
      if (nitroOn) {
        flame.scale.set(1, 0.85 + Math.random() * 0.45, 1);
      }
    }
  };

  const dispose = () => {
    root.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.geometry) mesh.geometry.dispose();
      if (mesh.material) {
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of mats) {
          const std = m as THREE.MeshStandardMaterial;
          std.map?.dispose();
          std.normalMap?.dispose();
          std.roughnessMap?.dispose();
          std.metalnessMap?.dispose();
          std.emissiveMap?.dispose();
          m.dispose();
        }
      }
    });
  };

  return {
    root,
    bodyGroup,
    frontSteerLeft: dummySteerL,
    frontSteerRight: dummySteerR,
    wheelSpinners,
    nitroFlames,
    brakeGlowMats,
    underglowLight: null,
    hoodCamOffset: new THREE.Vector3(0, carHeight * 0.92, carLength * 0.08),
    rearTrackHalfW: carWidth * 0.42,
    rearAxleZ: -carLength * 0.31,
    update,
    dispose,
  };
}
