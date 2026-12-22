import * as THREE from 'three';
import type { WorldCollider, WorldLandmark } from './openWorldBuilder';

export const MOUNTAIN_MIN_X = -188;
export const MOUNTAIN_MAX_X = 188;
export const MOUNTAIN_START_Z = -168; // Blends smoothly from y=0 right north of outer expressway
export const MOUNTAIN_END_Z = -488;
export const SUMMIT_HEIGHT = 118.0;
export const SUMMIT_POS = { x: 0, z: -428 };

export type GroundSurface = 'ROAD' | 'DIRT' | 'GRASS' | 'ROCK' | 'MUD' | 'SNOW';

// Epic 5-hairpin alpine switchback climbing steeply from y=0 to towering 118m snow summit!
const TRAIL_CONTROL_PTS: Array<[number, number, number]> = [
  [0, 0.0, -162],
  [0, 0.0, -176],
  [28, 7.5, -196],
  [72, 18.0, -216],
  [60, 27.0, -240],
  [0, 34.5, -246],
  [-74, 44.0, -262],
  [-68, 54.0, -288],
  [-6, 62.5, -296],
  [72, 72.5, -312],
  [66, 82.5, -342],
  [-8, 90.0, -350],
  [-62, 98.5, -368],
  [-48, 106.5, -396],
  [18, 112.5, -412],
  [0, SUMMIT_HEIGHT, -428],
];

export const TRAIL_MINIMAP_PTS: Array<[number, number]> = TRAIL_CONTROL_PTS.map(([x, , z]) => [x, z]);

const TRAIL_CURVE = new THREE.CatmullRomCurve3(
  TRAIL_CONTROL_PTS.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
  false,
  'catmullrom',
  0.42
);

interface TrailSample {
  x: number;
  y: number;
  z: number;
  tx: number;
  tz: number;
}

const TRAIL_SAMPLES: TrailSample[] = [];
const NUM_TRAIL_SAMPLES = 340;
for (let i = 0; i <= NUM_TRAIL_SAMPLES; i++) {
  const t = i / NUM_TRAIL_SAMPLES;
  const p = TRAIL_CURVE.getPoint(t);
  const tan = TRAIL_CURVE.getTangent(t);
  TRAIL_SAMPLES.push({ x: p.x, y: p.y, z: p.z, tx: tan.x, tz: tan.z });
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

// Deterministic multi-octave jagged alpine peak noise
function mountainNoise(x: number, z: number): number {
  return (
    Math.sin(x * 0.042 + 0.4) * Math.cos(z * 0.044 - 0.7) * 6.2 +
    Math.sin(x * 0.105 - z * 0.088) * 3.1 +
    Math.cos(x * 0.22 + z * 0.2) * 1.25 +
    Math.sin(x * 0.41 - z * 0.37) * 0.48
  );
}

function findNearestTrail(
  x: number,
  z: number
): { dist: number; y: number; idx: number; signedLat: number } {
  let bestD2 = Infinity;
  let bestY = 0;
  let bestIdx = 0;
  let bestSignedLat = 0;
  for (let i = 0; i < TRAIL_SAMPLES.length; i++) {
    const s = TRAIL_SAMPLES[i];
    const dx = x - s.x;
    const dz = z - s.z;
    const d2 = dx * dx + dz * dz;
    if (d2 < bestD2) {
      bestD2 = d2;
      bestY = s.y;
      bestIdx = i;
      const len = Math.hypot(s.tx, s.tz) || 1;
      const nx = -s.tz / len;
      const nz = s.tx / len;
      bestSignedLat = dx * nx + dz * nz;
    }
  }
  return { dist: Math.sqrt(bestD2), y: bestY, idx: bestIdx, signedLat: bestSignedLat };
}

/**
 * Rough offroad terrain modulation including jump crests (for airborne physics!),
 * deep washboard whoops, diagonal cross-axle moguls, and high-altitude rock ledges.
 */
function computeTrailRoughness(idx: number, signedLat: number, dist: number, halfRoad: number): number {
  if (idx < 16 || idx > NUM_TRAIL_SAMPLES - 18) return 0;
  const edgeFade = 1 - smoothstep(halfRoad * 0.72, halfRoad, dist);
  const progress = idx / NUM_TRAIL_SAMPLES;

  // 1. Rhythmic offroad whoops across the whole climb
  const whoops = Math.sin(idx * 1.05) * 0.42 + Math.sin(idx * 2.25 + 0.8) * 0.16;

  // 2. Dramatic Jump Crests / Tabletop Ramps (send fast cars flying!)
  let jumpBoost = 0;
  const jumpCenters = [68, 128, 198, 256];
  for (const jc of jumpCenters) {
    const dj = Math.abs(idx - jc);
    if (dj < 11) {
      const jt = 1 - dj / 11;
      jumpBoost = Math.max(jumpBoost, Math.sin(jt * Math.PI * 0.5) * 1.55);
    }
  }

  // 3. Asymmetric cross-axle moguls (alternating left/right humps that flex shocks hard!)
  const mogulWave = Math.sin(idx * 0.72) * Math.sin(signedLat * 1.12) * (0.42 + progress * 0.34);

  // 4. Steep rocky ledges on mid-upper mountain
  const rockyZone = smoothstep(0.28, 0.76, progress);
  const rockStep =
    rockyZone * (Math.sin(idx * 1.8 + signedLat * 0.65) > 0.58 ? 0.52 : 0) +
    rockyZone * Math.cos(idx * 2.9 - signedLat * 1.2) * 0.22;

  return (whoops + mogulWave + rockStep + jumpBoost) * edgeFade;
}

export function getTrailRoughnessFactor(x: number, z: number): number {
  if (z > MOUNTAIN_START_Z + 2 || x < MOUNTAIN_MIN_X || x > MOUNTAIN_MAX_X || z < MOUNTAIN_END_Z) {
    return 0;
  }
  const dPeak = Math.hypot(x - SUMMIT_POS.x, z - SUMMIT_POS.z);
  if (dPeak < 14) return 0.15;
  const tr = findNearestTrail(x, z);
  const progress = tr.idx / NUM_TRAIL_SAMPLES;
  if (tr.dist <= 5.5) {
    return Math.min(1, 0.36 + progress * 0.64);
  }
  return 0.98;
}

/**
 * Shared deterministic ground height function for both the 3D terrain mesh
 * and real-time vehicle airborne / suspension / slope physics.
 */
export function getOffroadHeight(x: number, z: number): number {
  if (z > MOUNTAIN_START_Z + 4 || x < MOUNTAIN_MIN_X - 8 || x > MOUNTAIN_MAX_X + 8 || z < MOUNTAIN_END_Z - 8) {
    return 0;
  }

  const fadeNorth = smoothstep(MOUNTAIN_START_Z + 2, MOUNTAIN_START_Z - 26, z);
  const fadeBack = smoothstep(MOUNTAIN_END_Z - 2, MOUNTAIN_END_Z + 34, z);
  const fadeSides =
    smoothstep(MOUNTAIN_MIN_X, MOUNTAIN_MIN_X + 34, x) *
    smoothstep(MOUNTAIN_MAX_X, MOUNTAIN_MAX_X - 34, x);
  const env = fadeNorth * fadeBack * fadeSides;

  // Colossal Central Alpine Peak (carved flat at 118m summit deck)
  const dxPeak = x - SUMMIT_POS.x;
  const dzPeak = z - SUMMIT_POS.z;
  const dPeak = Math.hypot(dxPeak, dzPeak);
  const mainPeak = 126.0 * Math.exp(-(dPeak * dPeak) / (2 * 78 * 78));

  // Towering flanking cathedral ridges & twin spires
  const dEast = Math.hypot(x - 102, z + 356);
  const eastRidge = 88.0 * Math.exp(-(dEast * dEast) / (2 * 48 * 48));
  const dWest = Math.hypot(x + 102, z + 368);
  const westRidge = 84.0 * Math.exp(-(dWest * dWest) / (2 * 50 * 50));
  const dMidE = Math.hypot(x - 56, z + 266);
  const midEast = 44.0 * Math.exp(-(dMidE * dMidE) / (2 * 44 * 44));
  const dMidW = Math.hypot(x + 62, z + 278);
  const midWest = 48.0 * Math.exp(-(dMidW * dMidW) / (2 * 44 * 44));

  let h = (mainPeak + eastRidge + westRidge + midEast + midWest + mountainNoise(x, z) * 1.6) * env;
  h = Math.max(0, h);

  // Carve flat Summit Lookout plateau (radius 14m at 118m!)
  if (dPeak < 24) {
    const platBlend = 1 - smoothstep(13, 24, dPeak);
    h = h * (1 - platBlend) + SUMMIT_HEIGHT * platBlend;
  }

  // Carve steep, challenging 5-hairpin offroad pass with jumps & moguls
  const tr = findNearestTrail(x, z);
  const halfRoad = 4.9;
  const shoulder = 9.0;
  if (tr.dist < shoulder) {
    const roadBlend = 1 - smoothstep(halfRoad, shoulder, tr.dist);
    const rough = computeTrailRoughness(tr.idx, tr.signedLat, tr.dist, halfRoad);
    h = h * (1 - roadBlend) + (tr.y + rough) * roadBlend;
  }

  return Math.max(0, h);
}

export function getOffroadSurface(x: number, z: number): GroundSurface {
  if (z > MOUNTAIN_START_Z + 2 || Math.abs(x) > MOUNTAIN_MAX_X || z < MOUNTAIN_END_Z) {
    return 'ROAD';
  }
  const h = getOffroadHeight(x, z);
  if (h >= 84) return 'SNOW';
  const dPeak = Math.hypot(x - SUMMIT_POS.x, z - SUMMIT_POS.z);
  if (dPeak < 14) return 'SNOW';

  const tr = findNearestTrail(x, z);
  if (tr.dist <= 5.5) {
    // Muddy bog pockets in lower forest zone (drag + wheelspin!)
    if (h > 4 && h < 36 && Math.sin(tr.idx * 0.28 + tr.signedLat * 0.4) > 0.48) {
      return 'MUD';
    }
    if (h > 46 && h < 84) {
      return 'ROCK';
    }
    return 'DIRT';
  }
  if (h > 42) return 'ROCK';
  return 'GRASS';
}

function createDirtGritTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#d4d4d8';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 4800; i++) {
    const px = (i * 97 + (i % 13) * 19) % 256;
    const py = (i * 53 + Math.floor(i / 17) * 31) % 256;
    const shade = 155 + ((i * 37) % 82);
    ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    ctx.fillRect(px, py, 2 + (i % 2), 2 + (i % 2));
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(34, 28);
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

function createTrailSignTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 496, 112);

  ctx.fillStyle = '#e0f2fe';
  ctx.font = 'bold 34px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ĐỈNH NÚI TUYẾT 118M ▲', 256, 56);

  ctx.fillStyle = '#facc15';
  ctx.font = '700 19px system-ui, -apple-system, sans-serif';
  ctx.fillText('BÙN · ĐÁ · TUYẾT · NHẤN L (4WD) · U (GIẢM XÓC)', 256, 95);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export interface BuiltOffroadMountain {
  root: THREE.Group;
  colliders: WorldCollider[];
  landmark: WorldLandmark;
  update: (elapsed: number) => void;
  dispose: () => void;
}

export function buildBeikaOffroadMountain(
  maxAniso: number,
  isSoftwareGl: boolean
): BuiltOffroadMountain {
  const root = new THREE.Group();
  const colliders: WorldCollider[] = [];
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // 1. Massive high-resolution alpine heightfield (376m x 320m, peaking at 118m!)
  const width = MOUNTAIN_MAX_X - MOUNTAIN_MIN_X;
  const depth = MOUNTAIN_START_Z - MOUNTAIN_END_Z;
  const segX = isSoftwareGl ? 88 : 152;
  const segZ = isSoftwareGl ? 68 : 120;

  const terrainGeo = track(new THREE.PlaneGeometry(width, depth, segX, segZ));
  terrainGeo.rotateX(-Math.PI / 2);

  const centerZ = (MOUNTAIN_START_Z + MOUNTAIN_END_Z) * 0.5;
  const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < posAttr.count; i++) {
    const lx = posAttr.getX(i);
    const lz = posAttr.getZ(i);
    posAttr.setY(i, getOffroadHeight(lx, lz + centerZ));
  }
  terrainGeo.computeVertexNormals();

  // Multi-biome vertex colors: Lush forest -> Mud bog -> Packed clay -> Granite rock -> Alpine snow!
  const normAttr = terrainGeo.attributes.normal as THREE.BufferAttribute;
  const colors = new Float32Array(posAttr.count * 3);
  const cTmp = new THREE.Color();
  const cGrass = new THREE.Color(0x365314);
  const cGrassLight = new THREE.Color(0x4d7c0f);
  const cMud = new THREE.Color(0x3f2410);
  const cDirt = new THREE.Color(0x9a6324);
  const cDirtRut = new THREE.Color(0x5c3410);
  const cRock = new THREE.Color(0x3f3f46);
  const cSlate = new THREE.Color(0x64748b);
  const cSnow = new THREE.Color(0xe0f2fe);
  const cIce = new THREE.Color(0xbae6fd);

  for (let i = 0; i < posAttr.count; i++) {
    const wx = posAttr.getX(i);
    const wy = posAttr.getY(i);
    const wz = posAttr.getZ(i) + centerZ;
    const ny = normAttr.getY(i);

    const tr = findNearestTrail(wx, wz);
    const dPeak = Math.hypot(wx - SUMMIT_POS.x, wz - SUMMIT_POS.z);

    if (tr.dist < 5.2 || dPeak < 14) {
      const rutBlend = Math.abs(Math.sin(tr.signedLat * 1.45)) * 0.5;
      if (wy >= 84 || dPeak < 14) {
        // Snowy icy summit switchbacks!
        cTmp.copy(cSnow).lerp(cIce, rutBlend * 0.7);
      } else if (wy > 4 && wy < 36 && Math.sin(tr.idx * 0.28 + tr.signedLat * 0.4) > 0.48) {
        // Dark slick mud pit
        cTmp.copy(cMud);
      } else if (wy > 46) {
        // Craggy rocky alpine trail
        cTmp.copy(cSlate).lerp(cRock, rutBlend * 0.6);
      } else {
        cTmp.copy(cDirt).lerp(cDirtRut, rutBlend);
      }
    } else if (ny < 0.74) {
      // Dramatic steep granite cliff faces
      cTmp.copy(cRock).lerp(cSlate, smoothstep(38, 96, wy) * 0.6);
      if (wy > 86 && ny > 0.52) {
        cTmp.lerp(cSnow, smoothstep(86, 110, wy) * 0.58);
      }
    } else {
      const gVar = 0.5 + 0.5 * Math.sin(wx * 0.08 + wz * 0.1);
      cTmp.copy(cGrass).lerp(cGrassLight, gVar * 0.6);
      if (tr.dist < 8.4) {
        cTmp.lerp(cDirt, (1 - smoothstep(5.2, 8.4, tr.dist)) * 0.55);
      }
      if (wy > 34) {
        cTmp.lerp(cRock, smoothstep(34, 62, wy) * 0.85);
      }
      if (wy > 78) {
        cTmp.lerp(cSnow, smoothstep(78, 98, wy) * 0.88);
      }
    }

    colors[i * 3] = cTmp.r;
    colors[i * 3 + 1] = cTmp.g;
    colors[i * 3 + 2] = cTmp.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const gritTex = track(createDirtGritTexture(maxAniso));
  const terrainMat = track(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: gritTex,
      roughness: 0.92,
      metalness: 0.04,
    })
  );
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.position.set(0, 0.01, centerZ);
  terrainMesh.receiveShadow = true;
  root.add(terrainMesh);

  // 2. Trailhead Approach Dirt Pad connecting North Expressway (z=-148) to Arch (z=-172)
  const approachGeo = track(new THREE.PlaneGeometry(14, 28));
  approachGeo.rotateX(-Math.PI / 2);
  const approachMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x8d5b24,
      map: gritTex,
      roughness: 0.96,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const approachMesh = new THREE.Mesh(approachGeo, approachMat);
  approachMesh.position.set(0, 0.04, -159);
  approachMesh.receiveShadow = true;
  root.add(approachMesh);

  // 3. Trailhead Wooden & Cyan Beacon Arch Gate
  const woodMat = track(new THREE.MeshStandardMaterial({ color: 0x5c3416, roughness: 0.86 }));
  const darkIronMat = track(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.68 }));
  const amberGlowMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.5,
      roughness: 0.3,
    })
  );
  const iceGlowMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      emissive: 0x0284c7,
      emissiveIntensity: 1.8,
      roughness: 0.25,
    })
  );

  const archGroup = new THREE.Group();
  const postGeo = track(new THREE.CylinderGeometry(0.45, 0.55, 8.6, 10));
  const leftPost = new THREE.Mesh(postGeo, woodMat);
  leftPost.position.set(-7.2, 4.3, -171);
  leftPost.castShadow = true;
  const rightPost = new THREE.Mesh(postGeo, woodMat);
  rightPost.position.set(7.2, 4.3, -171);
  rightPost.castShadow = true;

  const crossBeam = new THREE.Mesh(track(new THREE.BoxGeometry(16.8, 1.1, 1.1)), woodMat);
  crossBeam.position.set(0, 8.3, -171);
  crossBeam.castShadow = true;

  const signTex = track(createTrailSignTexture());
  const signBoard = new THREE.Mesh(
    track(new THREE.BoxGeometry(12.2, 2.6, 0.36)),
    track(new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.52 }))
  );
  signBoard.position.set(0, 8.35, -170.35);

  const lampGeo = track(new THREE.SphereGeometry(0.44, 10, 8));
  const lampL = new THREE.Mesh(lampGeo, iceGlowMat);
  lampL.position.set(-6.4, 9.1, -171);
  const lampR = new THREE.Mesh(lampGeo, iceGlowMat);
  lampR.position.set(6.4, 9.1, -171);
  archGroup.add(leftPost, rightPost, crossBeam, signBoard, lampL, lampR);
  root.add(archGroup);

  colliders.push(
    { id: 'MOUNTAIN_ARCH_L', minX: -7.9, maxX: -6.5, minZ: -171.7, maxZ: -170.3 },
    { id: 'MOUNTAIN_ARCH_R', minX: 6.5, maxX: 7.9, minZ: -171.7, maxZ: -170.3 }
  );

  // 4. Reflective Wooden/Ice Guide Posts lining all 5 switchback hairpins
  const guidePostGeo = track(new THREE.CylinderGeometry(0.14, 0.16, 1.45, 8));
  const guideCapGeo = track(new THREE.BoxGeometry(0.32, 0.24, 0.32));
  const guidePosts: Array<{ x: number; y: number; z: number; snow: boolean }> = [];

  for (let i = 10; i < NUM_TRAIL_SAMPLES - 14; i += 9) {
    const s = TRAIL_SAMPLES[i];
    const len = Math.hypot(s.tx, s.tz) || 1;
    const nx = -s.tz / len;
    const nz = s.tx / len;
    for (const side of [-1, 1]) {
      const px = s.x + nx * side * 5.85;
      const pz = s.z + nz * side * 5.85;
      guidePosts.push({ x: px, y: getOffroadHeight(px, pz), z: pz, snow: s.y >= 84 });
    }
  }

  const guideInst = new THREE.InstancedMesh(guidePostGeo, woodMat, guidePosts.length);
  const lowCaps = guidePosts.filter((p) => !p.snow);
  const highCaps = guidePosts.filter((p) => p.snow);
  const capLowInst = new THREE.InstancedMesh(guideCapGeo, amberGlowMat, Math.max(1, lowCaps.length));
  const capHighInst = new THREE.InstancedMesh(guideCapGeo, iceGlowMat, Math.max(1, highCaps.length));
  const dummy = new THREE.Object3D();

  guidePosts.forEach((p, idx) => {
    dummy.position.set(p.x, p.y + 0.7, p.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    guideInst.setMatrixAt(idx, dummy.matrix);
  });
  lowCaps.forEach((p, idx) => {
    dummy.position.set(p.x, p.y + 1.48, p.z);
    dummy.updateMatrix();
    capLowInst.setMatrixAt(idx, dummy.matrix);
  });
  highCaps.forEach((p, idx) => {
    dummy.position.set(p.x, p.y + 1.48, p.z);
    dummy.updateMatrix();
    capHighInst.setMatrixAt(idx, dummy.matrix);
  });
  [guideInst, capLowInst, capHighInst].forEach((m) => {
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
    root.add(m);
  });

  // 5. Trail-edge Rock Hazards along the climb (forces slalom driving)
  const rockGeo = track(new THREE.DodecahedronGeometry(1.0, 0));
  const rockMat = track(new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.92 }));
  const hazardCoords: Array<{ x: number; y: number; z: number; sx: number; sy: number; sz: number }> = [];
  for (let i = 48; i < NUM_TRAIL_SAMPLES - 28; i += 28) {
    const s = TRAIL_SAMPLES[i];
    const len = Math.hypot(s.tx, s.tz) || 1;
    const nx = -s.tz / len;
    const nz = s.tx / len;
    const side = (i / 28) % 2 === 0 ? 1 : -1;
    const rx = s.x + nx * side * 3.35;
    const rz = s.z + nz * side * 3.35;
    const ry = getOffroadHeight(rx, rz);
    hazardCoords.push({ x: rx, y: ry, z: rz, sx: 1.15, sy: 0.78, sz: 1.05 });
    colliders.push({
      id: `MOUNTAIN_ROCK_HAZARD_${i}`,
      minX: rx - 0.9,
      maxX: rx + 0.9,
      minZ: rz - 0.9,
      maxZ: rz + 0.9,
    });
  }

  // 6. Instanced Alpine Pine Trees (below timberline y < 68m)
  const treeCoords: Array<{ x: number; y: number; z: number; s: number }> = [];
  for (let k = 0; k < 340; k++) {
    const tx = -168 + ((k * 97) % 336);
    const tz = -176 - ((k * 73) % 290);
    const tr = findNearestTrail(tx, tz);
    const dPeak = Math.hypot(tx - SUMMIT_POS.x, tz - SUMMIT_POS.z);
    if (tr.dist < 10.2 || dPeak < 22) continue;
    const ty = getOffroadHeight(tx, tz);
    if (ty < 0.8 || ty > 68) continue;
    const sc = 0.85 + ((k * 17) % 10) * 0.095;
    treeCoords.push({ x: tx, y: ty, z: tz, s: sc });
  }

  const trunkGeo = track(new THREE.CylinderGeometry(0.28, 0.42, 2.2, 7));
  const pineMat = track(new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.86 }));
  const cone1Geo = track(new THREE.ConeGeometry(2.1, 3.6, 8));
  const cone2Geo = track(new THREE.ConeGeometry(1.55, 3.1, 8));
  const cone3Geo = track(new THREE.ConeGeometry(0.95, 2.4, 8));

  const trunkInst = new THREE.InstancedMesh(trunkGeo, woodMat, treeCoords.length);
  const c1Inst = new THREE.InstancedMesh(cone1Geo, pineMat, treeCoords.length);
  const c2Inst = new THREE.InstancedMesh(cone2Geo, pineMat, treeCoords.length);
  const c3Inst = new THREE.InstancedMesh(cone3Geo, pineMat, treeCoords.length);
  const pineColor = new THREE.Color();

  treeCoords.forEach((t, idx) => {
    dummy.rotation.set(0, idx * 0.7, 0);
    dummy.scale.setScalar(t.s);

    dummy.position.set(t.x, t.y + 1.0 * t.s, t.z);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(t.x, t.y + 3.1 * t.s, t.z);
    dummy.updateMatrix();
    c1Inst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(t.x, t.y + 4.9 * t.s, t.z);
    dummy.updateMatrix();
    c2Inst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(t.x, t.y + 6.4 * t.s, t.z);
    dummy.updateMatrix();
    c3Inst.setMatrixAt(idx, dummy.matrix);

    pineColor.setHSL(0.32 + (idx % 5) * 0.015, 0.42, 0.21 + (idx % 4) * 0.035);
    c1Inst.setColorAt(idx, pineColor);
    c2Inst.setColorAt(idx, pineColor);
    c3Inst.setColorAt(idx, pineColor);
  });
  [trunkInst, c1Inst, c2Inst, c3Inst].forEach((m) => {
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.computeBoundingSphere();
    root.add(m);
  });

  // 7. Instanced Massive Craggy Mountain Boulders
  const rockCoords: Array<{ x: number; y: number; z: number; sx: number; sy: number; sz: number }> = [
    ...hazardCoords,
  ];
  for (let r = 0; r < 185; r++) {
    const rx = -168 + ((r * 101) % 336);
    const rz = -176 - ((r * 61) % 288);
    const tr = findNearestTrail(rx, rz);
    const dPeak = Math.hypot(rx - SUMMIT_POS.x, rz - SUMMIT_POS.z);
    if (tr.dist < 8.4 || dPeak < 17) continue;
    const ry = getOffroadHeight(rx, rz);
    if (ry < 0.8) continue;
    rockCoords.push({
      x: rx,
      y: ry,
      z: rz,
      sx: 1.6 + (r % 4) * 1.15,
      sy: 1.3 + (r % 3) * 1.0,
      sz: 1.5 + ((r + 1) % 4) * 1.05,
    });
  }
  const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, rockCoords.length);
  const rockColor = new THREE.Color();
  rockCoords.forEach((rk, idx) => {
    dummy.position.set(rk.x, rk.y + rk.sy * 0.28, rk.z);
    dummy.rotation.set(idx * 0.4, idx * 1.1, idx * 0.3);
    dummy.scale.set(rk.sx, rk.sy, rk.sz);
    dummy.updateMatrix();
    rockInst.setMatrixAt(idx, dummy.matrix);
    rockColor.setScalar(0.62 + (idx % 4) * 0.14);
    rockInst.setColorAt(idx, rockColor);
  });
  rockInst.instanceMatrix.needsUpdate = true;
  if (rockInst.instanceColor) rockInst.instanceColor.needsUpdate = true;
  rockInst.computeBoundingSphere();
  root.add(rockInst);

  // 8. Summit Alpine Lookout Station atop the Colossal 118m Snow Peak!
  const summitGroup = new THREE.Group();
  const sY = getOffroadHeight(SUMMIT_POS.x, SUMMIT_POS.z);
  summitGroup.position.set(SUMMIT_POS.x, sY, SUMMIT_POS.z);

  const deck = new THREE.Mesh(
    track(new THREE.CylinderGeometry(10.0, 10.8, 0.56, 12)),
    woodMat
  );
  deck.position.y = 0.15;
  deck.receiveShadow = true;
  summitGroup.add(deck);

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const gp = new THREE.Mesh(track(new THREE.CylinderGeometry(0.22, 0.26, 4.2, 8)), darkIronMat);
    gp.position.set(Math.cos(a) * 7.2, 2.25, Math.sin(a) * 7.2);
    summitGroup.add(gp);
  }
  const roof = new THREE.Mesh(
    track(new THREE.ConeGeometry(9.2, 3.0, 6)),
    track(new THREE.MeshStandardMaterial({ color: 0x0369a1, roughness: 0.48 }))
  );
  roof.position.y = 5.5;
  roof.castShadow = true;
  summitGroup.add(roof);

  // Monumental 22m Summit Beacon Spire (visible across ALL of Beika City!)
  const pole = new THREE.Mesh(track(new THREE.CylinderGeometry(0.18, 0.3, 22.0, 8)), darkIronMat);
  pole.position.set(0, 11.2, 0);
  const flagMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0x991b1b,
      emissiveIntensity: 0.65,
      side: THREE.DoubleSide,
      roughness: 0.52,
    })
  );
  const flag = new THREE.Mesh(track(new THREE.PlaneGeometry(7.2, 3.4, 4, 1)), flagMat);
  flag.position.set(3.6, 19.6, 0);
  const summitBeacon = new THREE.Mesh(
    track(new THREE.SphereGeometry(1.15, 12, 10)),
    track(
      new THREE.MeshStandardMaterial({
        color: 0xe0f2fe,
        emissive: 0x38bdf8,
        emissiveIntensity: 2.8,
      })
    )
  );
  summitBeacon.position.set(0, 22.6, 0);
  summitGroup.add(pole, flag, summitBeacon);

  const ringMat = track(
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.82,
      side: THREE.DoubleSide,
    })
  );
  const summitRing = new THREE.Mesh(track(new THREE.RingGeometry(11.4, 12.8, 32)), ringMat);
  summitRing.rotation.x = -Math.PI / 2;
  summitRing.position.y = 0.28;
  summitGroup.add(summitRing);

  root.add(summitGroup);

  const landmark: WorldLandmark = {
    id: 'LOC_OFFROAD_MOUNTAIN',
    name: 'Đỉnh Núi Tuyết Beika 118m',
    subtitle: 'Bùn lầy · Đá hộc · Gờ bay · Tuyết trơn đỉnh 118m!',
    x: SUMMIT_POS.x,
    z: SUMMIT_POS.z,
    doorX: SUMMIT_POS.x,
    doorZ: SUMMIT_POS.z,
    color: '#38bdf8',
    actionType: 'LOCATION',
  };

  const update = (elapsed: number) => {
    flag.rotation.y = Math.sin(elapsed * 4.8) * 0.28;
    const pulse = 1 + Math.sin(elapsed * 3.0) * 0.08;
    summitRing.scale.set(pulse, pulse, 1);
  };

  const dispose = () => {
    disposables.forEach((d) => d.dispose());
  };

  return {
    root,
    colliders,
    landmark,
    update,
    dispose,
  };
}
