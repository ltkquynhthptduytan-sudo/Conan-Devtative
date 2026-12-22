import * as THREE from 'three';
import { applyUnityRimShader } from './customShaders';

export type CharacterGesture = 'NONE' | 'WAVE' | 'PEACE' | 'FLEX' | 'TAUNT_CHAN' | 'SORRY';

export interface DetectiveCharacter3D {
  root: THREE.Group;
  eyeHeight: number;
  updateWalk: (speedNorm: number, elapsed: number, dt: number) => void;
  setGesture: (gesture: CharacterGesture, duration?: number) => void;
  setRimIntensity: (intensity: number) => void;
  dispose: () => void;
}

interface CharacterStyle {
  jacketColor: number;
  sleeveColor?: number;
  vestColor?: number;
  pantsColor: number;
  shirtColor: number;
  tieColor: number;
  hairColor: number;
  skinColor: number;
  shoeColor: number;
  eyeColor: number;
  gloveColor?: number;
  hasGlasses?: boolean;
  hasMonocle?: boolean;
  hasTopHat?: boolean;
  hasBackwardsCap?: boolean;
  capColor?: number;
  capBrimColor?: number;
  hasCape?: boolean;
  hasLabCoat?: boolean;
  hasSwallowtail?: boolean;
  hasMustache?: boolean;
  hasSlickHair?: boolean;
  hasBobHair?: boolean;
  hasSpikyHair?: boolean;
  hasConanSpikes?: boolean;
  hasBlondPartedHair?: boolean;
  hasShorts?: boolean;
  hasSkirt?: boolean;
  isSneaker?: boolean;
  isPowerSneaker?: boolean;
  hasBowtie?: boolean;
  hasTurtleneck?: boolean;
  hasTeitanCrest?: boolean;
  hasVarsityCollar?: boolean;
  isKidProportion?: boolean;
  heightScale?: number;
  headScale?: number;
}

const CHARACTER_STYLES: Record<string, CharacterStyle> = {
  CHAR_CONAN: {
    jacketColor: 0x255196, // Conan cobalt-navy blazer
    pantsColor: 0x566882, // Steel slate-blue shorts
    shirtColor: 0xf4f7fb,
    tieColor: 0xc21e25, // Red voice-changing bowtie
    hairColor: 0x3b2316, // Warm dark chestnut hair
    skinColor: 0xf3cab0,
    shoeColor: 0xb91c1c, // Red & white power-enhancing sneakers
    eyeColor: 0x2563eb,
    hasGlasses: true,
    hasConanSpikes: true,
    hasShorts: true,
    isSneaker: true,
    isPowerSneaker: true,
    hasBowtie: true,
    isKidProportion: true,
    heightScale: 0.88,
    headScale: 1.44,
  },
  CHAR_KAITO_KID: {
    jacketColor: 0xf2f4f7, // Crisp cream-white tuxedo (matched to reference)
    pantsColor: 0xe6eaf0,
    shirtColor: 0x38588a, // Slate-royal blue shirt
    tieColor: 0xea6a19, // Vibrant orange necktie (matched to reference)
    hairColor: 0x2a1812, // Dark mahogany-brown hair
    skinColor: 0xf4ccb3,
    shoeColor: 0xe2e7ee,
    eyeColor: 0x2854a8,
    gloveColor: 0xf4f7fb, // White magician gloves
    hasTopHat: true,
    hasCape: true,
    hasMonocle: true,
    hasSwallowtail: true,
    hasSpikyHair: true,
    heightScale: 1.0,
    headScale: 1.24,
  },
  CHAR_HEIJI: {
    jacketColor: 0x165232, // Osaka dark green varsity jacket
    sleeveColor: 0xeef2f7, // White varsity sleeves
    pantsColor: 0x1e2533,
    shirtColor: 0x1c222d, // Dark inner tee
    tieColor: 0x165232,
    hairColor: 0x16161a,
    skinColor: 0xb87c52, // Tanned Osaka skin
    shoeColor: 0x252e3d,
    eyeColor: 0x1b5e36,
    hasBackwardsCap: true,
    capColor: 0x1c2738,
    capBrimColor: 0x94a3b8,
    hasVarsityCollar: true,
    hasSpikyHair: true,
    isSneaker: true,
    heightScale: 1.0,
    headScale: 1.24,
  },
  CHAR_SHINICHI: {
    jacketColor: 0x1f3b70, // Teitan High School navy blazer
    pantsColor: 0x283244,
    shirtColor: 0xf4f7fb,
    tieColor: 0xb21e26, // Crimson necktie
    hairColor: 0x1b1a1d,
    skinColor: 0xf2c8ad,
    shoeColor: 0x1e2430,
    eyeColor: 0x2455a4,
    hasSpikyHair: true,
    hasTeitanCrest: true,
    heightScale: 1.0,
    headScale: 1.24,
  },
  CHAR_KOGORO: {
    jacketColor: 0x4b4c5e, // Slate-grey suit
    pantsColor: 0x3b3c4b,
    shirtColor: 0xf4f7fb,
    tieColor: 0x1b2b4a, // Dark navy necktie
    hairColor: 0x17181d,
    skinColor: 0xe6b998,
    shoeColor: 0x1f1a17,
    eyeColor: 0x1f2937,
    hasMustache: true,
    hasSlickHair: true,
    heightScale: 1.02,
    headScale: 1.18,
  },
  CHAR_AMURO: {
    jacketColor: 0x1b2f52, // Navy three-piece suit jacket
    vestColor: 0x363e4a, // Charcoal waistcoat
    pantsColor: 0x1e2533,
    shirtColor: 0xf4f7fb,
    tieColor: 0x242a36, // Charcoal necktie
    hairColor: 0xe4c16f, // Golden-blond hair
    skinColor: 0xc88d60, // Warm tanned skin
    shoeColor: 0x2b2019,
    eyeColor: 0x3866a8,
    hasBlondPartedHair: true,
    heightScale: 1.0,
    headScale: 1.24,
  },
  CHAR_HAIBARA: {
    jacketColor: 0xecf0f6, // White lab coat
    pantsColor: 0x5c1a24, // Deep burgundy skirt
    shirtColor: 0x8e1e2e, // Deep crimson turtleneck sweater
    tieColor: 0x8e1e2e,
    hairColor: 0xc47448, // Ginger-chestnut wavy bob
    skinColor: 0xf5cfb8,
    shoeColor: 0x4a2210, // Brown loafers
    eyeColor: 0x26689e,
    hasLabCoat: true,
    hasBobHair: true,
    hasSkirt: true,
    hasTurtleneck: true,
    isKidProportion: true,
    heightScale: 0.87,
    headScale: 1.4,
  },
};

function createSuitFabricTexture(baseHex: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const col = new THREE.Color(baseHex);
  const darkCol = col.clone().multiplyScalar(0.86);
  const lightCol = col.clone().lerp(new THREE.Color(0xffffff), 0.08);

  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, `#${lightCol.getHexString()}`);
  grad.addColorStop(0.5, `#${col.getHexString()}`);
  grad.addColorStop(1, `#${darkCol.getHexString()}`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  for (let y = 0; y < 128; y += 2) {
    for (let x = 0; x < 128; x += 2) {
      const diag = (x + y) % 8 === 0 ? 1 : (x - y + 128) % 8 === 0 ? -1 : 0;
      if (diag !== 0) {
        ctx.fillStyle = diag > 0 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.03)';
        ctx.fillRect(x, y, 2, 2);
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.needsUpdate = true;
  return tex;
}

function createHairTexture(baseHex: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const col = new THREE.Color(baseHex);
  const darkCol = col.clone().multiplyScalar(0.7);
  const midCol = col.clone();
  const sheenCol = col.clone().lerp(new THREE.Color(0xfff1e6), 0.28);

  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, `#${darkCol.getHexString()}`);
  grad.addColorStop(0.35, `#${midCol.getHexString()}`);
  grad.addColorStop(0.65, `#${midCol.getHexString()}`);
  grad.addColorStop(1, `#${darkCol.getHexString()}`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 128);

  ctx.save();
  ctx.beginPath();
  const baseY = 52;
  ctx.moveTo(0, baseY);
  const teeth = 16;
  for (let i = 0; i <= teeth; i++) {
    const px = (i / teeth) * 256;
    const py = baseY + (i % 2 === 0 ? -9 : 7);
    ctx.lineTo(px, py);
  }
  for (let i = teeth; i >= 0; i--) {
    const px = (i / teeth) * 256;
    const py = baseY + 12 + (i % 2 === 0 ? -7 : 8);
    ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = `rgba(${Math.round(sheenCol.r * 255)}, ${Math.round(sheenCol.g * 255)}, ${Math.round(sheenCol.b * 255)}, 0.42)`;
  ctx.fill();
  ctx.restore();

  for (let x = 0; x < 256; x += 6) {
    ctx.fillStyle = x % 12 === 0 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.03)';
    ctx.fillRect(x, 0, 3, 128);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

function createAnimeEyeTexture(irisHex: number, isLeft: boolean): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;
  const col = new THREE.Color(irisHex);
  const darkCol = col.clone().multiplyScalar(0.32);
  const glowCol = col.clone().lerp(new THREE.Color(0xe0f2fe), 0.62);

  ctx.clearRect(0, 0, 256, 192);

  const eyePath = () => {
    ctx.beginPath();
    if (isLeft) {
      ctx.moveTo(18, 86);
      ctx.bezierCurveTo(64, 24, 178, 22, 236, 74);
      ctx.bezierCurveTo(222, 148, 170, 172, 108, 170);
      ctx.bezierCurveTo(54, 168, 24, 134, 18, 86);
    } else {
      ctx.moveTo(238, 86);
      ctx.bezierCurveTo(192, 24, 78, 22, 20, 74);
      ctx.bezierCurveTo(34, 148, 86, 172, 148, 170);
      ctx.bezierCurveTo(202, 168, 232, 134, 238, 86);
    }
    ctx.closePath();
  };

  ctx.save();
  eyePath();
  ctx.clip();

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 256, 192);
  const topShadow = ctx.createLinearGradient(0, 20, 0, 78);
  topShadow.addColorStop(0, 'rgba(138, 155, 188, 0.42)');
  topShadow.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = topShadow;
  ctx.fillRect(0, 20, 256, 60);

  const ix = isLeft ? 136 : 120;
  const iy = 96;

  ctx.fillStyle = `#${darkCol.getHexString()}`;
  ctx.beginPath();
  ctx.ellipse(ix, iy, 50, 56, 0, 0, Math.PI * 2);
  ctx.fill();

  const irisGrad = ctx.createLinearGradient(ix, iy - 52, ix, iy + 52);
  irisGrad.addColorStop(0, `#${darkCol.getHexString()}`);
  irisGrad.addColorStop(0.45, `#${col.getHexString()}`);
  irisGrad.addColorStop(1, `#${glowCol.getHexString()}`);
  ctx.fillStyle = irisGrad;
  ctx.beginPath();
  ctx.ellipse(ix, iy, 45, 50, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#090d16';
  ctx.beginPath();
  ctx.ellipse(ix, iy - 3, 21, 25, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(ix - 21, iy - 22, 14, 13, -0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(ix + 21, iy + 22, 6.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  ctx.strokeStyle = '#111622';
  ctx.lineWidth = 11;
  ctx.lineCap = 'round';
  ctx.beginPath();
  if (isLeft) {
    ctx.moveTo(14, 86);
    ctx.bezierCurveTo(64, 22, 178, 20, 240, 74);
  } else {
    ctx.moveTo(242, 86);
    ctx.bezierCurveTo(192, 22, 78, 20, 16, 74);
  }
  ctx.stroke();

  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(22, 28, 42, 0.72)';
  ctx.beginPath();
  if (isLeft) {
    ctx.moveTo(54, 158);
    ctx.bezierCurveTo(96, 172, 162, 172, 206, 150);
  } else {
    ctx.moveTo(202, 158);
    ctx.bezierCurveTo(160, 172, 94, 172, 50, 150);
  }
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

const HEAD_PROFILE_POINTS: ReadonlyArray<[number, number]> = [
  [-0.078, 0.004],
  [-0.056, 0.062],
  [-0.012, 0.122],
  [0.052, 0.139],
  [0.115, 0.138],
  [0.175, 0.114],
  [0.212, 0.056],
  [0.222, 0.005],
];

function sampleHeadRadius(y: number): number {
  if (y <= HEAD_PROFILE_POINTS[0][0]) return HEAD_PROFILE_POINTS[0][1];
  const last = HEAD_PROFILE_POINTS[HEAD_PROFILE_POINTS.length - 1];
  if (y >= last[0]) return last[1];
  for (let i = 0; i < HEAD_PROFILE_POINTS.length - 1; i++) {
    const [y0, r0] = HEAD_PROFILE_POINTS[i];
    const [y1, r1] = HEAD_PROFILE_POINTS[i + 1];
    if (y >= y0 && y <= y1) {
      const t = (y - y0) / (y1 - y0);
      return r0 + (r1 - r0) * t;
    }
  }
  return 0.12;
}

interface ScalpOptions {
  crownLift?: number;
  backFullness?: number;
  sideFullness?: number;
  frontHairlineY?: number;
  napeY?: number;
  squareTemples?: boolean;
  bobFlair?: boolean;
}

/**
 * Full-coverage contour-fitted scalp shell matched precisely to headMesh scale (1.02, 0.98, 0.98)
 * with guaranteed positive radial clearance so skin NEVER pokes through at forehead or crown.
 */
function createScalpBaseGeometry(opts: ScalpOptions = {}): THREE.BufferGeometry {
  const phiSegs = 44;
  const vSegs = 24;
  const crownLift = opts.crownLift ?? 0.022;
  const backFullness = opts.backFullness ?? 0.022;
  const sideFullness = opts.sideFullness ?? 0.016;
  const frontHairlineY = opts.frontHairlineY ?? 0.104;
  const napeY = opts.napeY ?? -0.025;
  const yApex = 0.222 * 0.98 + crownLift;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= vSegs; iv++) {
    const v = iv / vSegs;
    for (let ip = 0; ip <= phiSegs; ip++) {
      const u = ip / phiSegs;
      const phi = (u - 0.5) * Math.PI * 2;
      const sinP = Math.sin(phi);
      const cosP = Math.cos(phi);
      const absPhi = Math.abs(phi);

      const backMask = Math.max(0, -cosP);
      const sideMask = Math.pow(Math.abs(sinP), 1.4);

      // Smooth monotonic hairline from brow -> temples -> behind ears -> nape (never bows upward)
      let hairlineY: number;
      if (absPhi <= Math.PI * 0.5) {
        const t = absPhi / (Math.PI * 0.5);
        hairlineY = THREE.MathUtils.lerp(frontHairlineY, 0.068, t * t);
      } else {
        const t = (absPhi - Math.PI * 0.5) / (Math.PI * 0.5);
        hairlineY = THREE.MathUtils.lerp(0.068, napeY, Math.pow(t, 0.75));
      }

      const y = THREE.MathUtils.lerp(hairlineY, yApex, Math.sin(v * Math.PI * 0.5));
      const headY = Math.min(0.221, Math.max(-0.07, y / 0.98));
      const baseR = sampleHeadRadius(headY);

      const volumeRamp = THREE.MathUtils.smoothstep(v, 0, 0.22);
      let radialAdd =
        0.012 +
        volumeRamp * (0.006 + sideFullness * sideMask + backFullness * backMask + crownLift * 0.55 * v);

      if (opts.squareTemples && v > 0.4 && v < 0.88) {
        const templeAlign = Math.abs(sinP * cosP) * 2.0;
        radialAdd += 0.011 * templeAlign * Math.sin(((v - 0.4) / 0.48) * Math.PI);
      }

      if (opts.bobFlair) {
        const lowCurve = Math.max(0, 1 - v * 1.45);
        radialAdd += 0.024 * lowCurve * (0.45 + 0.55 * (sideMask + backMask));
      }

      // Smoothly close the crown dome to r = 0 at the apex (v = 1) so there is ZERO bald hole on top!
      const polePinch = v > 0.84 ? Math.cos(((v - 0.84) / 0.16) * Math.PI * 0.5) : 1.0;

      const rx = (baseR * 1.03 + radialAdd) * polePinch * sinP;
      const rz = (baseR * 0.99 + radialAdd * (1.0 + 0.14 * backMask)) * polePinch * cosP;

      positions.push(rx, y, rz);
      uvs.push(u, 1 - v);
    }
  }

  const rowStride = phiSegs + 1;
  for (let iv = 0; iv < vSegs; iv++) {
    for (let ip = 0; ip < phiSegs; ip++) {
      const a = iv * rowStride + ip;
      const b = a + 1;
      const c = (iv + 1) * rowStride + ip;
      const d = c + 1;
      indices.push(a, b, d);
      indices.push(a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

const _strandHeadCenter = new THREE.Vector3(0, 0.085, 0);
const _strandFallbackZ = new THREE.Vector3(0, 0, 1);
const _strandFallbackY = new THREE.Vector3(0, 1, 0);

function createSculptedStrand(
  points: THREE.Vector3[],
  maxWidth: number,
  maxThickness: number,
  mat: THREE.Material,
  options: { curveSegments?: number; crossSegments?: number; rootScale?: number; tipPower?: number } = {}
): THREE.Mesh {
  const curveSegments = options.curveSegments ?? 14;
  const crossSegments = options.crossSegments ?? 8;
  const rootScale = options.rootScale ?? 0.78;
  const tipPower = options.tipPower ?? 0.65;

  const curve = new THREE.CatmullRomCurve3(points);
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const prevNormal = new THREE.Vector3();

  for (let i = 0; i <= curveSegments; i++) {
    const t = i / curveSegments;
    const center = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t).normalize();

    const normalDir = new THREE.Vector3();
    if (i === 0) {
      const out = center.clone().sub(_strandHeadCenter);
      if (out.lengthSq() < 1e-5) out.copy(_strandFallbackZ);
      else out.normalize();
      normalDir.copy(out).addScaledVector(tangent, -out.dot(tangent));
      if (normalDir.lengthSq() < 1e-5) {
        const fb = Math.abs(tangent.z) < 0.85 ? _strandFallbackZ : _strandFallbackY;
        normalDir.copy(fb).addScaledVector(tangent, -fb.dot(tangent));
      }
      normalDir.normalize();
    } else {
      normalDir.copy(prevNormal).addScaledVector(tangent, -prevNormal.dot(tangent));
      if (normalDir.lengthSq() < 1e-5) {
        const fb = Math.abs(tangent.z) < 0.85 ? _strandFallbackZ : _strandFallbackY;
        normalDir.copy(fb).addScaledVector(tangent, -fb.dot(tangent));
      }
      normalDir.normalize();
    }
    prevNormal.copy(normalDir);

    const binormal = new THREE.Vector3().crossVectors(tangent, normalDir).normalize();
    const swell = t < 0.25 ? THREE.MathUtils.lerp(rootScale, 1.0, t / 0.25) : 1.0;
    const taper = Math.max(0.02, Math.pow(1.0 - t, tipPower));
    const rx = maxWidth * 0.5 * swell * taper;
    const ry = maxThickness * 0.5 * swell * taper;

    for (let j = 0; j <= crossSegments; j++) {
      const u = j / crossSegments;
      const angle = u * Math.PI * 2;
      const cu = Math.cos(angle);
      const sv = Math.sin(angle);
      const ridge = sv >= 0 ? Math.pow(sv, 0.85) * 1.12 : sv * 0.68;
      const edgePinch = 1.0 - 0.14 * Math.abs(cu);

      positions.push(
        center.x + binormal.x * (cu * rx) + normalDir.x * (ridge * edgePinch * ry),
        center.y + binormal.y * (cu * rx) + normalDir.y * (ridge * edgePinch * ry),
        center.z + binormal.z * (cu * rx) + normalDir.z * (ridge * edgePinch * ry)
      );
      uvs.push(u, 1 - t);
    }
  }

  const ringStride = crossSegments + 1;
  for (let i = 0; i < curveSegments; i++) {
    for (let j = 0; j < crossSegments; j++) {
      const a = i * ringStride + j;
      const b = (i + 1) * ringStride + j;
      const c = (i + 1) * ringStride + (j + 1);
      const d = i * ringStride + (j + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const rootCenterIdx = positions.length / 3;
  const p0 = curve.getPointAt(0);
  positions.push(p0.x, p0.y, p0.z);
  uvs.push(0.5, 1);
  for (let j = 0; j < crossSegments; j++) indices.push(rootCenterIdx, j + 1, j);

  const tipCenterIdx = positions.length / 3;
  const p1 = curve.getPointAt(1);
  positions.push(p1.x, p1.y, p1.z);
  uvs.push(0.5, 0);
  const tipRingStart = curveSegments * ringStride;
  for (let j = 0; j < crossSegments; j++) indices.push(tipCenterIdx, tipRingStart + j, tipRingStart + j + 1);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  return mesh;
}

/**
 * Tailored open-front blazer/coat geometry wrapping smoothly around the dress-shirt torso
 * with clean chest V-neck opening above the waist button and inverted V-split hem below.
 */
function createTailoredJacketGeometry(
  torsoTopY: number,
  openBottomHem = true,
  isLongLabCoat = false
): THREE.BufferGeometry {
  const yMin = isLongLabCoat ? -0.21 : -0.075;
  const yMax = torsoTopY + 0.005;
  const ySegs = 22;
  const phiSegs = 36;
  const hMul = torsoTopY / 0.48;

  const sampleBodyRadius = (y: number): number => {
    const yn = y / hMul;
    if (yn <= -0.05) return 0.165;
    if (yn <= 0.06) return THREE.MathUtils.lerp(0.156, 0.146, (yn + 0.05) / 0.11);
    if (yn <= 0.17) return THREE.MathUtils.lerp(0.146, 0.136, (yn - 0.06) / 0.11);
    if (yn <= 0.34) return THREE.MathUtils.lerp(0.136, 0.162, (yn - 0.17) / 0.17);
    if (yn <= 0.44) return THREE.MathUtils.lerp(0.162, 0.166, (yn - 0.34) / 0.1);
    return THREE.MathUtils.lerp(0.166, 0.088, Math.min(1, (yn - 0.44) / 0.06));
  };

  const getOpenHalfAngle = (y: number): number => {
    if (isLongLabCoat) {
      // Open crisp lab coat down the entire front
      return THREE.MathUtils.lerp(0.32, 0.56, Math.max(0, (y - 0.05) / torsoTopY));
    }
    const buttonY = 0.15 * hMul;
    if (y >= buttonY) {
      // Clean V-neck opening up toward collar
      const t = Math.min(1, (y - buttonY) / Math.max(0.05, yMax - buttonY));
      return THREE.MathUtils.lerp(0.05, 0.52, Math.pow(t, 0.85));
    }
    if (!openBottomHem) return 0.06;
    // Inverted V-split flaring gently open over shorts/trousers
    const t = Math.min(1, (buttonY - y) / Math.max(0.05, buttonY - yMin));
    return THREE.MathUtils.lerp(0.05, 0.42, Math.pow(t, 0.92));
  };

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iy = 0; iy <= ySegs; iy++) {
    const v = iy / ySegs;
    const y = THREE.MathUtils.lerp(yMin, yMax, v);
    const r = sampleBodyRadius(y);
    const openAngle = getOpenHalfAngle(y);
    const startPhi = openAngle;
    const endPhi = Math.PI * 2 - openAngle;

    for (let ip = 0; ip <= phiSegs; ip++) {
      const u = ip / phiSegs;
      const phi = THREE.MathUtils.lerp(startPhi, endPhi, u);
      const x = r * 1.14 * Math.sin(phi);
      const z = r * 0.72 * Math.cos(phi);
      positions.push(x, y, z);
      uvs.push(u * 2, v);
    }
  }

  const rowStride = phiSegs + 1;
  for (let iy = 0; iy < ySegs; iy++) {
    for (let ip = 0; ip < phiSegs; ip++) {
      const a = iy * rowStride + ip;
      const b = a + 1;
      const c = (iy + 1) * rowStride + ip;
      const d = c + 1;
      indices.push(a, b, d);
      indices.push(a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Tailored notched lapel hugging the chest V-line smoothly
 */
function createLapelMesh(side: -1 | 1, height: number, mat: THREE.Material): THREE.Mesh {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(side * 0.056, height * 0.62);
  shape.lineTo(side * 0.028, height * 0.74);
  shape.lineTo(side * 0.044, height * 0.88);
  shape.lineTo(side * 0.01, height);
  shape.lineTo(-side * 0.012, height * 0.45);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.012,
    bevelEnabled: true,
    bevelThickness: 0.003,
    bevelSize: 0.003,
    bevelSegments: 2,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  return mesh;
}

/**
 * Crisp folded pointed shirt collar flaps (replaces clunky torus donut ring!)
 */
function createPointedShirtCollar(shirtMat: THREE.Material): THREE.Group {
  const grp = new THREE.Group();
  [-1, 1].forEach((side) => {
    const s = side as -1 | 1;
    const shape = new THREE.Shape();
    shape.moveTo(s * 0.005, 0.01);
    shape.lineTo(s * 0.068, 0.025);
    shape.lineTo(s * 0.046, -0.036);
    shape.lineTo(s * 0.01, -0.014);
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.008,
      bevelEnabled: true,
      bevelThickness: 0.002,
      bevelSize: 0.002,
      bevelSegments: 1,
    });
    const wing = new THREE.Mesh(geo, shirtMat);
    wing.position.set(0, 0, 0.058);
    wing.rotation.y = -s * 0.42;
    wing.rotation.x = 0.24;
    grp.add(wing);
  });

  // Back neck collar band
  const band = new THREE.Mesh(
    new THREE.CylinderGeometry(0.056, 0.062, 0.038, 18, 1, false, Math.PI * 0.3, Math.PI * 1.4),
    shirtMat
  );
  band.position.y = 0.006;
  grp.add(band);
  return grp;
}

/**
 * Faceted 3D tailored necktie with Windsor knot & diamond blade
 */
function createSculptedNecktie(tieMat: THREE.Material, length: number): THREE.Group {
  const grp = new THREE.Group();
  const knot = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.013, 0.028, 6), tieMat);
  knot.scale.set(1.1, 1.0, 0.72);
  knot.position.set(0, 0, 0.004);
  grp.add(knot);

  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(-0.011, 0);
  bladeShape.lineTo(0.011, 0);
  bladeShape.lineTo(0.022, -length * 0.8);
  bladeShape.lineTo(0, -length);
  bladeShape.lineTo(-0.022, -length * 0.8);
  bladeShape.closePath();

  const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
    depth: 0.008,
    bevelEnabled: true,
    bevelThickness: 0.002,
    bevelSize: 0.002,
    bevelSegments: 1,
  });
  const blade = new THREE.Mesh(bladeGeo, tieMat);
  blade.position.set(0, -0.012, -0.002);
  blade.rotation.x = -0.09;
  blade.castShadow = true;
  grp.add(blade);
  return grp;
}

/**
 * Kaito Kid's ruffled wavy cape clasps resting on both shoulders (matched to reference!)
 */
function createRuffledShoulderClasp(side: -1 | 1, capeMat: THREE.Material): THREE.Group {
  const grp = new THREE.Group();
  const ruffleShape = new THREE.Shape();
  ruffleShape.moveTo(-0.042, 0);
  ruffleShape.bezierCurveTo(-0.028, 0.032, -0.01, -0.01, 0.005, 0.034);
  ruffleShape.bezierCurveTo(0.02, 0.005, 0.036, 0.028, 0.048, -0.004);
  ruffleShape.lineTo(0.042, -0.026);
  ruffleShape.lineTo(-0.042, -0.022);
  ruffleShape.closePath();

  const ruffleGeo = new THREE.ExtrudeGeometry(ruffleShape, {
    depth: 0.068,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.004,
    bevelSegments: 2,
  });
  ruffleGeo.translate(0, 0, -0.034);
  const ruffle = new THREE.Mesh(ruffleGeo, capeMat);
  ruffle.rotation.y = side * 0.35;
  ruffle.castShadow = true;
  grp.add(ruffle);

  const stud = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.022, 0.016, 14), capeMat);
  stud.position.set(0, 0.024, 0.004);
  grp.add(stud);
  return grp;
}

function createConanGlassesSide(
  side: -1 | 1,
  frameMat: THREE.Material,
  lensMat: THREE.Material
): THREE.Group {
  const grp = new THREE.Group();
  const s = side;
  const pts = [
    new THREE.Vector3(-0.042 * s, 0.018, 0.002),
    new THREE.Vector3(0.0, 0.024, 0.006),
    new THREE.Vector3(0.042 * s, 0.014, -0.004),
    new THREE.Vector3(0.044 * s, -0.016, -0.004),
    new THREE.Vector3(0.018 * s, -0.036, 0.003),
    new THREE.Vector3(-0.022 * s, -0.035, 0.004),
    new THREE.Vector3(-0.042 * s, -0.01, 0.002),
  ];
  const curve = new THREE.CatmullRomCurve3(pts, true);
  grp.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 28, 0.0036, 8, true), frameMat));

  const lensShape = new THREE.Shape();
  const sampled = curve.getPoints(24);
  lensShape.moveTo(sampled[0].x, sampled[0].y);
  for (let i = 1; i < sampled.length; i++) lensShape.lineTo(sampled[i].x, sampled[i].y);
  lensShape.closePath();
  const lens = new THREE.Mesh(new THREE.ShapeGeometry(lensShape), lensMat);
  lens.position.z = 0.001;
  grp.add(lens);
  return grp;
}

export function createDetectiveCharacter3D(
  characterId: string,
  contactShadowTex: THREE.Texture
): DetectiveCharacter3D {
  const style = CHARACTER_STYLES[characterId] || CHARACTER_STYLES.CHAR_CONAN;
  const scale = style.heightScale ?? 1.0;
  const headScale = style.headScale ?? 1.24;
  const isKid = Boolean(style.isKidProportion);
  const localTextures: THREE.Texture[] = [];

  const jacketTex = createSuitFabricTexture(style.jacketColor);
  const hairTex = createHairTexture(style.hairColor);
  const leftEyeTex = createAnimeEyeTexture(style.eyeColor, true);
  const rightEyeTex = createAnimeEyeTexture(style.eyeColor, false);
  localTextures.push(jacketTex, hairTex, leftEyeTex, rightEyeTex);

  const root = new THREE.Group();

  const shadowMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.92, 0.92),
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.62,
    })
  );
  shadowMesh.rotation.x = -Math.PI / 2;
  shadowMesh.position.y = 0.016;
  root.add(shadowMesh);

  const rig = new THREE.Group();
  rig.scale.setScalar(scale);
  root.add(rig);

  const jacketMat = new THREE.MeshStandardMaterial({
    map: jacketTex,
    roughness: 0.72,
    metalness: 0.03,
    side: THREE.DoubleSide,
  });
  applyUnityRimShader(jacketMat, 0x93c5fd, 0.14);

  const sleeveMat = style.sleeveColor
    ? new THREE.MeshStandardMaterial({ color: style.sleeveColor, roughness: 0.72 })
    : jacketMat;
  const pantsMat = new THREE.MeshStandardMaterial({ color: style.pantsColor, roughness: 0.78, metalness: 0.02 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: style.shirtColor, roughness: 0.62 });
  const tieMat = new THREE.MeshStandardMaterial({ color: style.tieColor, roughness: 0.42, metalness: 0.06 });
  const hairMat = new THREE.MeshStandardMaterial({
    map: hairTex,
    roughness: 0.54,
    metalness: 0.04,
    side: THREE.DoubleSide,
  });
  const skinMat = new THREE.MeshStandardMaterial({ color: style.skinColor, roughness: 0.54, metalness: 0.01 });
  const handMat = style.gloveColor
    ? new THREE.MeshStandardMaterial({ color: style.gloveColor, roughness: 0.56 })
    : skinMat;
  const shoeMat = new THREE.MeshStandardMaterial({ color: style.shoeColor, roughness: 0.34, metalness: 0.1 });
  const sockMat = new THREE.MeshStandardMaterial({ color: 0xf4f7fb, roughness: 0.76 });
  const soleMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.72 });
  const darkSoleMat = new THREE.MeshStandardMaterial({ color: 0x1a1e26, roughness: 0.82 });
  const beltMat = new THREE.MeshStandardMaterial({ color: 0x181512, roughness: 0.42, metalness: 0.08 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.24, metalness: 0.85 });
  const silverMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.2, metalness: 0.88 });
  const leftEyeMat = new THREE.MeshStandardMaterial({
    map: leftEyeTex,
    transparent: true,
    alphaTest: 0.15,
    roughness: 0.2,
  });
  const rightEyeMat = new THREE.MeshStandardMaterial({
    map: rightEyeTex,
    transparent: true,
    alphaTest: 0.15,
    roughness: 0.2,
  });

  const hipHeight = isKid ? 0.64 : 0.74;
  const thighLen = isKid ? 0.27 : 0.34;
  const shinLen = isKid ? 0.29 : 0.33;
  const torsoTopY = isKid ? 0.44 : 0.48;

  // ---- 1. STYLIZED LEGS + LOOSE SHORTS + SCRUNCHED SOCKS + SNEAKERS ----
  const buildLeg = (xOffset: number, side: -1 | 1): { hip: THREE.Group; knee: THREE.Group } => {
    const hip = new THREE.Group();
    hip.position.set(xOffset, hipHeight, 0);
    const bareLegs = Boolean(style.hasShorts || style.hasSkirt);

    if (style.hasShorts) {
      const shortLeg = new THREE.Mesh(
        new THREE.CylinderGeometry(0.072, 0.084, thighLen * 0.82, 18),
        pantsMat
      );
      shortLeg.position.y = -thighLen * 0.36;
      shortLeg.castShadow = true;
      hip.add(shortLeg);

      const shortCuff = new THREE.Mesh(new THREE.TorusGeometry(0.081, 0.008, 8, 18), pantsMat);
      shortCuff.rotation.x = Math.PI / 2;
      shortCuff.position.y = -thighLen * 0.75;
      hip.add(shortCuff);

      const lowerThigh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.044, 0.04, thighLen * 0.35, 14),
        skinMat
      );
      lowerThigh.position.y = -thighLen * 0.84;
      hip.add(lowerThigh);
    } else {
      const thighMat = bareLegs ? skinMat : pantsMat;
      const thigh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.064, 0.052, thighLen, 16),
        thighMat
      );
      thigh.position.y = -thighLen * 0.48;
      thigh.castShadow = true;
      hip.add(thigh);
    }

    const knee = new THREE.Group();
    knee.position.set(0, -thighLen, 0);
    hip.add(knee);

    const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(bareLegs ? 0.042 : 0.05, 12, 10), bareLegs ? skinMat : pantsMat);
    knee.add(kneeCap);

    if (bareLegs) {
      const upperShin = new THREE.Mesh(
        new THREE.CylinderGeometry(0.042, 0.036, shinLen * 0.68, 14),
        skinMat
      );
      upperShin.position.y = -shinLen * 0.32;
      upperShin.castShadow = true;
      knee.add(upperShin);

      const sockBase = new THREE.Mesh(
        new THREE.CylinderGeometry(0.043, 0.041, shinLen * 0.34, 14),
        sockMat
      );
      sockBase.position.y = -shinLen * 0.78;
      knee.add(sockBase);

      [0, 0.018, 0.036].forEach((dy, idx) => {
        const fold = new THREE.Mesh(
          new THREE.TorusGeometry(0.042 + idx * 0.002, 0.009, 8, 16),
          sockMat
        );
        fold.rotation.x = Math.PI / 2;
        fold.position.y = -shinLen * 0.72 + dy;
        knee.add(fold);
      });
    } else {
      const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.042, shinLen, 16), pantsMat);
      shin.position.y = -shinLen * 0.5;
      shin.castShadow = true;
      knee.add(shin);

      const hem = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.048, 0.038, 14), pantsMat);
      hem.position.y = -shinLen * 0.92;
      knee.add(hem);
    }

    const shoeGroup = new THREE.Group();
    shoeGroup.position.set(0, -shinLen - 0.03, 0.036);
    knee.add(shoeGroup);

    const heel = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.048, 0.068, 14), shoeMat);
    heel.position.set(0, 0.012, -0.048);
    heel.castShadow = true;
    shoeGroup.add(heel);

    const vamp = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.095, 6, 12), shoeMat);
    vamp.rotation.x = Math.PI / 2;
    vamp.scale.set(1.06, 1.0, 0.78);
    vamp.position.set(0, -0.006, 0.02);
    vamp.castShadow = true;
    shoeGroup.add(vamp);

    if (style.isSneaker) {
      const toeCap = new THREE.Mesh(new THREE.SphereGeometry(0.046, 14, 10), soleMat);
      toeCap.scale.set(1.06, 0.72, 1.18);
      toeCap.position.set(0, -0.012, 0.072);
      shoeGroup.add(toeCap);

      const tongue = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.044, 0.032), soleMat);
      tongue.position.set(0, 0.034, -0.002);
      tongue.rotation.x = -0.25;
      shoeGroup.add(tongue);

      [-0.004, 0.022, 0.046].forEach((lz) => {
        const lace = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.008, 0.01), soleMat);
        lace.position.set(0, 0.022 - lz * 0.12, lz);
        shoeGroup.add(lace);
      });

      if (style.isPowerSneaker) {
        const ankleDial = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.012, 14), soleMat);
        ankleDial.rotation.z = Math.PI / 2;
        ankleDial.position.set(side * 0.048, 0.016, -0.042);
        shoeGroup.add(ankleDial);
      }
    }

    const sole = new THREE.Mesh(
      new THREE.BoxGeometry(0.102, 0.024, 0.225),
      style.isSneaker ? soleMat : darkSoleMat
    );
    sole.position.set(0, -0.035, 0.008);
    shoeGroup.add(sole);

    return { hip, knee };
  };

  const leftLeg = buildLeg(-0.088, -1);
  const rightLeg = buildLeg(0.088, 1);
  rig.add(leftLeg.hip);
  rig.add(rightLeg.hip);

  // ---- 2. TAILORED LAYERED TORSO (INNER SHIRT + SEAMLESS OPEN-V BLAZER SHELL + POINTED COLLAR + 3D TIE) ----
  const upperBody = new THREE.Group();
  upperBody.position.y = hipHeight;
  rig.add(upperBody);

  // Pelvis / Shorts Waistband / Skirt Base
  if (style.hasSkirt) {
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.132, 0.2, 0.22, 22), pantsMat);
    skirt.scale.set(1.12, 1.0, 0.8);
    skirt.position.y = -0.04;
    skirt.castShadow = true;
    upperBody.add(skirt);
  } else {
    const waistPants = new THREE.Mesh(new THREE.CylinderGeometry(0.132, 0.145, 0.14, 20), pantsMat);
    waistPants.scale.set(1.12, 1.0, 0.72);
    waistPants.position.y = 0.01;
    upperBody.add(waistPants);
  }

  // Inner fitted dress shirt torso (clean anatomical contour inside the jacket V-opening!)
  const hMul = torsoTopY / 0.48;
  const innerProfile = [
    new THREE.Vector2(0.01, 0.03),
    new THREE.Vector2(0.134, 0.05),
    new THREE.Vector2(0.122, 0.16 * hMul),
    new THREE.Vector2(0.148, 0.34 * hMul),
    new THREE.Vector2(0.15, 0.44 * hMul),
    new THREE.Vector2(0.082, 0.49 * hMul),
    new THREE.Vector2(0.04, 0.5 * hMul),
  ];
  const innerMat = style.vestColor
    ? new THREE.MeshStandardMaterial({ color: style.vestColor, roughness: 0.72 })
    : shirtMat;
  const innerTorso = new THREE.Mesh(new THREE.LatheGeometry(innerProfile, 24), innerMat);
  innerTorso.scale.set(1.1, 1.0, 0.66);
  upperBody.add(innerTorso);

  if (style.vestColor) {
    // Upper shirt V exposed cleanly in front of Amuro's charcoal waistcoat
    const upperShirt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.068, 0.022, torsoTopY * 0.36, 14),
      shirtMat
    );
    upperShirt.scale.set(1.06, 1.0, 0.56);
    upperShirt.position.set(0, torsoTopY * 0.85, 0.068);
    upperBody.add(upperShirt);
  }

  // Seamless Outer Tailored Blazer / Tuxedo / Varsity / Lab Coat Shell (NO colliding cardboard flaps!)
  const coatShell = new THREE.Mesh(
    createTailoredJacketGeometry(torsoTopY, !style.hasVarsityCollar, Boolean(style.hasLabCoat)),
    jacketMat
  );
  coatShell.castShadow = true;
  upperBody.add(coatShell);

  // Kaito Kid's Twin Swallowtail Tuxedo Tails
  if (style.hasSwallowtail) {
    [-0.06, 0.06].forEach((tx) => {
      const tailShape = new THREE.Shape();
      tailShape.moveTo(-0.044, 0);
      tailShape.lineTo(0.044, 0);
      tailShape.lineTo(0.026, -0.31);
      tailShape.lineTo(-0.026, -0.31);
      tailShape.closePath();
      const tailGeo = new THREE.ExtrudeGeometry(tailShape, {
        depth: 0.012,
        bevelEnabled: true,
        bevelSize: 0.003,
        bevelThickness: 0.003,
      });
      const tail = new THREE.Mesh(tailGeo, jacketMat);
      tail.position.set(tx, -0.05, -0.11);
      tail.rotation.x = 0.14;
      tail.castShadow = true;
      upperBody.add(tail);
    });
  }

  // Tailored Front Details: Varsity vs Turtleneck Lab Coat vs Blazer Lapels + Pointed Collar + 3D Tie
  if (style.hasVarsityCollar) {
    const collarRib = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.016, 10, 18), jacketMat);
    collarRib.rotation.x = Math.PI / 2;
    collarRib.position.set(0, torsoTopY + 0.008, 0.004);
    upperBody.add(collarRib);

    const collarStripe = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.005, 8, 18), sleeveMat);
    collarStripe.rotation.x = Math.PI / 2;
    collarStripe.position.set(0, torsoTopY + 0.018, 0.004);
    upperBody.add(collarStripe);

    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.038, torsoTopY * 0.92, 0.215), beltMat);
    strap.position.set(0, torsoTopY * 0.52, 0);
    strap.rotation.z = -0.58;
    upperBody.add(strap);
  } else if (style.hasTurtleneck) {
    const turtleNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.06, 0.08, 16), shirtMat);
    turtleNeck.position.set(0, torsoTopY + 0.032, 0);
    upperBody.add(turtleNeck);

    const lapelL = createLapelMesh(-1, torsoTopY * 0.56, jacketMat);
    lapelL.position.set(-0.044, torsoTopY * 0.44, 0.098);
    lapelL.rotation.y = 0.24;
    upperBody.add(lapelL);
    const lapelR = createLapelMesh(1, torsoTopY * 0.56, jacketMat);
    lapelR.position.set(0.044, torsoTopY * 0.44, 0.098);
    lapelR.rotation.y = -0.24;
    upperBody.add(lapelR);
  } else {
    // Crisp pointed folded dress-shirt collar
    const collar = createPointedShirtCollar(shirtMat);
    collar.position.set(0, torsoTopY + 0.008, 0);
    upperBody.add(collar);

    // Tailored notched blazer lapels following the exact V-opening
    const lapelL = createLapelMesh(-1, torsoTopY * 0.62, jacketMat);
    lapelL.position.set(-0.012, 0.16 * hMul, 0.098);
    lapelL.rotation.y = 0.22;
    upperBody.add(lapelL);

    const lapelR = createLapelMesh(1, torsoTopY * 0.62, jacketMat);
    lapelR.position.set(0.012, 0.16 * hMul, 0.098);
    lapelR.rotation.y = -0.22;
    upperBody.add(lapelR);

    if (style.hasTeitanCrest) {
      const crest = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.01, 12), goldMat);
      crest.rotation.x = Math.PI / 2;
      crest.position.set(0.092, torsoTopY * 0.72, 0.106);
      upperBody.add(crest);
    }

    // Suit waist button cleanly centered at the V-pinch
    const btn = new THREE.Mesh(
      new THREE.CylinderGeometry(0.016, 0.016, 0.012, 12),
      style.hasCape ? silverMat : goldMat
    );
    btn.rotation.x = Math.PI / 2;
    btn.position.set(0, 0.15 * hMul, 0.104);
    upperBody.add(btn);

    if (style.hasBowtie) {
      const bowGroup = new THREE.Group();
      bowGroup.position.set(0, torsoTopY * 0.94, 0.104);
      const bowL = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.068, 8), tieMat);
      bowL.rotation.z = -Math.PI / 2;
      bowL.position.x = -0.032;
      bowGroup.add(bowL);
      const bowR = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.068, 8), tieMat);
      bowR.rotation.z = Math.PI / 2;
      bowR.position.x = 0.032;
      bowGroup.add(bowR);
      bowGroup.add(new THREE.Mesh(new THREE.SphereGeometry(0.019, 10, 8), tieMat));

      const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.008, 12), silverMat);
      dial.rotation.x = Math.PI / 2;
      dial.position.set(0.032, -0.004, 0.018);
      bowGroup.add(dial);

      upperBody.add(bowGroup);
    } else {
      // Sculpted tapered 3D necktie with Windsor knot
      const tie = createSculptedNecktie(tieMat, torsoTopY * 0.48);
      tie.position.set(0, torsoTopY * 0.96, 0.088);
      upperBody.add(tie);
    }
  }

  // Tailored Shoulders & Neck
  const shoulderCap = new THREE.Mesh(new THREE.CapsuleGeometry(0.056, 0.25, 8, 16), jacketMat);
  shoulderCap.rotation.z = Math.PI / 2;
  shoulderCap.scale.set(0.84, 1.0, 0.92);
  shoulderCap.position.set(0, torsoTopY - 0.018, 0);
  shoulderCap.castShadow = true;
  upperBody.add(shoulderCap);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.05, 0.11, 14), skinMat);
  neck.position.set(0, torsoTopY + 0.055, 0);
  upperBody.add(neck);

  // Kaito Kid's Flowing Cape + Signature Multi-Fold Ruffled Shoulder Clasps (matched to reference!)
  let capeMesh: THREE.Mesh | null = null;
  if (style.hasCape) {
    const capeMat = new THREE.MeshStandardMaterial({
      color: 0xf4f7fb,
      roughness: 0.6,
      side: THREE.DoubleSide,
    });
    const capeGeo = new THREE.CylinderGeometry(0.14, 0.39, 0.88, 22, 1, true, Math.PI * 0.62, Math.PI * 0.76);
    capeMesh = new THREE.Mesh(capeGeo, capeMat);
    capeMesh.position.set(0, 0.04, -0.052);
    capeMesh.rotation.x = 0.12;
    capeMesh.castShadow = true;
    upperBody.add(capeMesh);

    [-1, 1].forEach((side) => {
      const clasp = createRuffledShoulderClasp(side as -1 | 1, capeMat);
      clasp.position.set(side * 0.145, torsoTopY + 0.032, 0.005);
      upperBody.add(clasp);
    });
  }

  // ---- 3. ARTICULATED ARMS + CUFFS + SCULPTED STYLIZED HANDS ----
  const upperArmLen = isKid ? 0.17 : 0.2;
  const forearmLen = isKid ? 0.16 : 0.185;
  const buildArm = (xOffset: number, isLeft: boolean): { shoulder: THREE.Group; elbow: THREE.Group } => {
    const shoulder = new THREE.Group();
    shoulder.position.set(xOffset, torsoTopY - 0.022, 0);

    shoulder.add(new THREE.Mesh(new THREE.SphereGeometry(0.052, 14, 12), sleeveMat));

    const upperArm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.048, 0.042, upperArmLen, 14),
      sleeveMat
    );
    upperArm.position.y = -upperArmLen * 0.5;
    upperArm.castShadow = true;
    shoulder.add(upperArm);

    const elbow = new THREE.Group();
    elbow.position.set(0, -upperArmLen, 0);
    elbow.rotation.x = -0.16;
    shoulder.add(elbow);

    elbow.add(new THREE.Mesh(new THREE.SphereGeometry(0.04, 12, 10), sleeveMat));

    const forearm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.035, forearmLen, 14),
      sleeveMat
    );
    forearm.position.y = -forearmLen * 0.5;
    forearm.castShadow = true;
    elbow.add(forearm);

    const cuffMat = style.hasVarsityCollar ? jacketMat : shirtMat;
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.037, 0.035, 0.028, 14), cuffMat);
    cuff.position.y = -forearmLen - 0.005;
    elbow.add(cuff);

    if (isLeft && !style.gloveColor) {
      const watchBand = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.016, 12), silverMat);
      watchBand.position.y = -forearmLen - 0.016;
      elbow.add(watchBand);
    }

    const handGrp = new THREE.Group();
    handGrp.position.set(0, -forearmLen - 0.044, 0.004);
    elbow.add(handGrp);

    const palm = new THREE.Mesh(new THREE.SphereGeometry(0.028, 12, 10), handMat);
    palm.scale.set(0.76, 1.08, 0.96);
    palm.castShadow = true;
    handGrp.add(palm);

    const fingers = new THREE.Mesh(new THREE.CapsuleGeometry(0.016, 0.028, 5, 10), handMat);
    fingers.scale.set(0.74, 1.0, 1.15);
    fingers.position.set(0, -0.026, 0.006);
    fingers.rotation.x = 0.14;
    handGrp.add(fingers);

    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.01, 0.022, 4, 8), handMat);
    thumb.position.set(isLeft ? 0.016 : -0.016, -0.006, 0.024);
    thumb.rotation.x = 0.55;
    handGrp.add(thumb);

    return { shoulder, elbow };
  };

  const leftArm = buildArm(-0.185, true);
  const rightArm = buildArm(0.185, false);
  upperBody.add(leftArm.shoulder);
  upperBody.add(rightArm.shoulder);

  // ---- 4. STYLIZED ANIME DETECTIVE HEAD, FACE & ZERO-BALDNESS HAIR ----
  const headY = torsoTopY + 0.14 + headScale * 0.042;
  const headGroup = new THREE.Group();
  headGroup.position.set(0, headY, 0);
  headGroup.scale.setScalar(headScale);
  upperBody.add(headGroup);

  const headGeo = new THREE.LatheGeometry(
    HEAD_PROFILE_POINTS.map(([y, r]) => new THREE.Vector2(r, y)),
    28
  );
  const headMesh = new THREE.Mesh(headGeo, skinMat);
  headMesh.scale.set(1.02, 0.98, 0.98);
  headMesh.castShadow = true;
  headGroup.add(headMesh);

  const earInnerMat = new THREE.MeshStandardMaterial({ color: 0xdfa888, roughness: 0.65 });
  [-0.138, 0.138].forEach((ex) => {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.028, 12, 10), skinMat);
    ear.scale.set(0.42, 1.18, 0.74);
    ear.position.set(ex, 0.044, -0.01);
    headGroup.add(ear);

    const earInner = new THREE.Mesh(new THREE.SphereGeometry(0.017, 10, 8), earInnerMat);
    earInner.scale.set(0.32, 0.92, 0.56);
    earInner.position.set(ex + (ex > 0 ? 0.004 : -0.004), 0.044, -0.006);
    headGroup.add(earInner);
  });

  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.01, 0.025, 4), skinMat);
  nose.rotation.x = Math.PI * 0.36;
  nose.position.set(0, 0.025, 0.136);
  headGroup.add(nose);

  const mouthMat = new THREE.MeshStandardMaterial({ color: 0x8f463d, roughness: 0.6 });
  const mouth = new THREE.Mesh(new THREE.CapsuleGeometry(0.0042, 0.032, 4, 8), mouthMat);
  mouth.rotation.z = Math.PI / 2 - 0.06;
  mouth.position.set(0, -0.022, 0.12);
  headGroup.add(mouth);

  const addEye = (ex: number, side: -1 | 1) => {
    const eyeGrp = new THREE.Group();
    eyeGrp.position.set(ex, 0.064, 0.128);
    eyeGrp.rotation.y = side * 0.2;

    const eyeGeo = new THREE.PlaneGeometry(0.056, 0.042, 4, 2);
    const pos = eyeGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i);
      pos.setZ(i, -px * px * 1.4);
    }
    eyeGeo.computeVertexNormals();

    const eyePatch = new THREE.Mesh(eyeGeo, side < 0 ? leftEyeMat : rightEyeMat);
    eyeGrp.add(eyePatch);

    const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.0038, 0.044, 4, 8), hairMat);
    brow.rotation.z = Math.PI / 2 - side * 0.2;
    brow.position.set(0, 0.036, 0.005);
    eyeGrp.add(brow);

    headGroup.add(eyeGrp);
  };
  addEye(-0.052, -1);
  addEye(0.052, 1);

  // ---- 4B. FULL-COVERAGE SCALP & OVERLAPPING SCULPTED BANGS (ZERO BALDNESS) ----
  const addStrand = (
    pts: Array<[number, number, number]>,
    width: number,
    thickness: number,
    opts?: { curveSegments?: number; crossSegments?: number; rootScale?: number; tipPower?: number }
  ) => {
    const strand = createSculptedStrand(
      pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
      width,
      thickness,
      hairMat,
      opts
    );
    headGroup.add(strand);
  };

  if (style.hasConanSpikes) {
    // CONAN EDOGAWA
    const scalp = new THREE.Mesh(
      createScalpBaseGeometry({
        crownLift: 0.022,
        backFullness: 0.022,
        sideFullness: 0.016,
        frontHairlineY: 0.112,
        napeY: -0.022,
      }),
      hairMat
    );
    scalp.castShadow = true;
    headGroup.add(scalp);

    // Dense overlapping forehead bangs covering entire upper brow
    const bangSpecs: Array<{ x0: number; x1: number; tipY: number; zMid: number; w: number }> = [
      { x0: -0.105, x1: -0.112, tipY: 0.072, zMid: 0.122, w: 0.054 },
      { x0: -0.072, x1: -0.062, tipY: 0.064, zMid: 0.138, w: 0.058 },
      { x0: -0.036, x1: -0.02, tipY: 0.056, zMid: 0.145, w: 0.06 },
      { x0: 0.0, x1: 0.02, tipY: 0.054, zMid: 0.148, w: 0.06 },
      { x0: 0.038, x1: 0.058, tipY: 0.062, zMid: 0.145, w: 0.058 },
      { x0: 0.074, x1: 0.092, tipY: 0.07, zMid: 0.136, w: 0.056 },
      { x0: 0.104, x1: 0.118, tipY: 0.078, zMid: 0.12, w: 0.05 },
    ];
    for (const b of bangSpecs) {
      addStrand(
        [
          [b.x0 * 0.72, 0.205, 0.055],
          [b.x0, 0.142, b.zMid],
          [b.x1, b.tipY, b.zMid - 0.004],
        ],
        b.w,
        0.026
      );
    }

    // 3 graceful C-curved sweeping locks on viewer's left (-X)
    addStrand(
      [
        [-0.065, 0.186, 0.042],
        [-0.148, 0.192, 0.045],
        [-0.222, 0.148, 0.038],
        [-0.238, 0.102, 0.03],
      ],
      0.068,
      0.034,
      { tipPower: 0.72 }
    );
    addStrand(
      [
        [-0.088, 0.145, 0.038],
        [-0.162, 0.128, 0.04],
        [-0.214, 0.068, 0.032],
      ],
      0.06,
      0.03,
      { tipPower: 0.72 }
    );
    addStrand(
      [
        [-0.105, 0.108, 0.028],
        [-0.156, 0.082, 0.03],
        [-0.175, 0.038, 0.024],
      ],
      0.048,
      0.026
    );

    addStrand(
      [
        [0.108, 0.138, 0.036],
        [0.138, 0.088, 0.03],
        [0.132, 0.034, 0.02],
      ],
      0.044,
      0.024
    );

    // Dual triangular cowlick spikes on top-right (+X, -Z)
    addStrand(
      [
        [0.058, 0.192, -0.045],
        [0.098, 0.252, -0.062],
        [0.138, 0.312, -0.072],
      ],
      0.064,
      0.036,
      { tipPower: 0.85 }
    );
    addStrand(
      [
        [0.082, 0.178, -0.058],
        [0.135, 0.218, -0.072],
        [0.188, 0.255, -0.082],
      ],
      0.04,
      0.024,
      { tipPower: 0.82 }
    );

    addStrand(
      [
        [0.072, 0.025, -0.118],
        [0.116, 0.004, -0.128],
        [0.156, -0.012, -0.13],
      ],
      0.04,
      0.022
    );

    [-0.088, -0.042, 0.005, 0.052, 0.094].forEach((bx, idx) => {
      const zCurve = -Math.sqrt(Math.max(0.005, 0.142 * 0.142 - bx * bx));
      addStrand(
        [
          [bx * 0.7, 0.198, zCurve * 0.55],
          [bx, 0.095, zCurve - 0.014],
          [bx * 1.06, -0.018 - (idx % 2) * 0.012, zCurve - 0.005],
        ],
        0.062,
        0.03
      );
    });
  } else if (style.hasBobHair) {
    // HAIBARA AI
    const scalp = new THREE.Mesh(
      createScalpBaseGeometry({
        crownLift: 0.022,
        backFullness: 0.024,
        sideFullness: 0.022,
        frontHairlineY: 0.112,
        napeY: -0.03,
        bobFlair: true,
      }),
      hairMat
    );
    scalp.castShadow = true;
    headGroup.add(scalp);

    const haibaraBangs: Array<[number, number, number, number]> = [
      [-0.1, -0.108, 0.068, 0.05],
      [-0.064, -0.072, 0.064, 0.054],
      [-0.028, -0.036, 0.058, 0.054],
      [0.008, -0.004, 0.054, 0.054],
      [0.044, 0.056, 0.062, 0.054],
      [0.082, 0.094, 0.07, 0.05],
    ];
    for (const [x0, x1, ty, w] of haibaraBangs) {
      addStrand(
        [
          [x0 * 0.72, 0.206, 0.058],
          [x0, 0.14, 0.138],
          [x1, ty, 0.128],
        ],
        w,
        0.024
      );
    }

    const bobAngles = [-2.85, -2.42, -2.02, -1.62, -1.25, 1.25, 1.62, 2.02, 2.42, 2.85, Math.PI];
    for (const ang of bobAngles) {
      const s = Math.sin(ang);
      const c = Math.cos(ang);
      const isSide = Math.abs(s) > 0.75;
      const midOut = isSide ? 0.166 : 0.162;
      const tipIn = isSide ? 0.138 : 0.148;
      addStrand(
        [
          [0.088 * s, 0.21, 0.088 * c - 0.008],
          [0.154 * s, 0.125, 0.152 * c - 0.008],
          [midOut * s, 0.035, midOut * c - 0.01],
          [tipIn * s, -0.068, tipIn * c - 0.006],
        ],
        0.074,
        0.036,
        { tipPower: 0.48 }
      );
    }
  } else if (style.hasSlickHair) {
    // KOGORO MOURI
    const scalp = new THREE.Mesh(
      createScalpBaseGeometry({
        crownLift: 0.018,
        backFullness: 0.015,
        sideFullness: 0.012,
        frontHairlineY: 0.122,
        napeY: 0.0,
        squareTemples: true,
      }),
      hairMat
    );
    scalp.castShadow = true;
    headGroup.add(scalp);

    [-1, 1].forEach((side) => {
      addStrand(
        [
          [side * 0.1, 0.155, 0.055],
          [side * 0.136, 0.09, 0.028],
          [side * 0.13, 0.032, 0.015],
        ],
        0.044,
        0.022
      );
    });

    addStrand(
      [
        [0.01, 0.195, 0.085],
        [-0.006, 0.142, 0.139],
        [-0.022, 0.096, 0.134],
      ],
      0.036,
      0.02,
      { tipPower: 0.72 }
    );
  } else if (style.hasBlondPartedHair) {
    // AMURO TOORU
    const scalp = new THREE.Mesh(
      createScalpBaseGeometry({
        crownLift: 0.02,
        backFullness: 0.02,
        sideFullness: 0.014,
        frontHairlineY: 0.112,
        napeY: -0.024,
      }),
      hairMat
    );
    scalp.castShadow = true;
    headGroup.add(scalp);

    const amuroBangs: Array<[number, number, number, number]> = [
      [-0.106, -0.114, 0.048, 0.052],
      [-0.072, -0.076, 0.054, 0.054],
      [-0.036, -0.028, 0.046, 0.056],
      [0.0, 0.01, 0.046, 0.056],
      [0.038, 0.052, 0.054, 0.054],
      [0.076, 0.092, 0.05, 0.052],
      [0.108, 0.118, 0.056, 0.048],
    ];
    for (const [x0, x1, ty, w] of amuroBangs) {
      addStrand(
        [
          [x0 * 0.65, 0.21, 0.05],
          [x0, 0.14, 0.14],
          [x1, ty, 0.13],
        ],
        w,
        0.026
      );
    }

    [-1, 1].forEach((side) => {
      addStrand(
        [
          [side * 0.1, 0.16, 0.03],
          [side * 0.142, 0.082, 0.025],
          [side * 0.13, 0.015, 0.012],
        ],
        0.05,
        0.026
      );
    });
    [-0.09, -0.045, 0, 0.045, 0.09].forEach((bx) => {
      const zCurve = -Math.sqrt(Math.max(0.005, 0.142 * 0.142 - bx * bx));
      addStrand(
        [
          [bx * 0.72, 0.195, zCurve * 0.55],
          [bx, 0.095, zCurve - 0.015],
          [bx * 0.92, -0.025, zCurve - 0.006],
        ],
        0.062,
        0.03
      );
    });
  } else if (style.hasBackwardsCap) {
    // HEIJI HATTORI
    const scalp = new THREE.Mesh(
      createScalpBaseGeometry({
        crownLift: 0.01,
        backFullness: 0.012,
        sideFullness: 0.012,
        frontHairlineY: 0.12,
        napeY: -0.018,
      }),
      hairMat
    );
    scalp.castShadow = true;
    headGroup.add(scalp);

    addStrand(
      [
        [-0.09, 0.132, 0.084],
        [-0.155, 0.118, 0.088],
        [-0.222, 0.096, 0.072],
      ],
      0.052,
      0.028,
      { tipPower: 0.78 }
    );
    addStrand(
      [
        [-0.096, 0.112, 0.074],
        [-0.148, 0.096, 0.078],
        [-0.198, 0.068, 0.064],
      ],
      0.044,
      0.024,
      { tipPower: 0.78 }
    );

    [-0.048, -0.01, 0.028, 0.062].forEach((fx) => {
      addStrand(
        [
          [fx, 0.146, 0.124],
          [fx - 0.006, 0.112, 0.14],
          [fx - 0.012, 0.082, 0.134],
        ],
        0.046,
        0.022
      );
    });

    [-1, 1].forEach((side) => {
      addStrand(
        [
          [side * 0.11, 0.115, 0.025],
          [side * 0.138, 0.068, 0.022],
          [side * 0.128, 0.024, 0.012],
        ],
        0.042,
        0.022
      );
    });
  } else if (style.hasTopHat) {
    // KAITO KID: Dense spiky bangs sweeping seamlessly beneath snug white top hat brim (zero forehead gap!)
    const scalp = new THREE.Mesh(
      createScalpBaseGeometry({
        crownLift: 0.012,
        backFullness: 0.018,
        sideFullness: 0.016,
        frontHairlineY: 0.106,
        napeY: -0.024,
      }),
      hairMat
    );
    scalp.castShadow = true;
    headGroup.add(scalp);

    // Dense overlapping spiky forehead bangs hugging right beneath hat brim
    [
      [-0.11, -0.122, 0.066, 0.052],
      [-0.076, -0.084, 0.062, 0.056],
      [-0.038, -0.048, 0.058, 0.058],
      [0.0, -0.012, 0.054, 0.058],
      [0.036, 0.048, 0.06, 0.056],
      [0.074, 0.088, 0.064, 0.054],
      [0.108, 0.122, 0.07, 0.05],
    ].forEach(([x0, x1, ty, w]) => {
      addStrand(
        [
          [x0 * 0.72, 0.178, 0.082],
          [x0, 0.132, 0.142],
          [x1, ty, 0.132],
        ],
        w,
        0.026
      );
    });

    [-1, 1].forEach((side) => {
      addStrand(
        [
          [side * 0.11, 0.15, 0.025],
          [side * 0.16, 0.128, 0.015],
          [side * 0.2, 0.102, 0.002],
        ],
        0.054,
        0.028
      );
      addStrand(
        [
          [side * 0.114, 0.11, -0.015],
          [side * 0.156, 0.082, -0.03],
          [side * 0.18, 0.046, -0.04],
        ],
        0.05,
        0.026
      );
    });

    [-0.088, -0.042, 0.005, 0.052, 0.092].forEach((bx) => {
      const zCurve = -Math.sqrt(Math.max(0.005, 0.144 * 0.144 - bx * bx));
      addStrand(
        [
          [bx * 0.78, 0.168, zCurve * 0.7],
          [bx, 0.082, zCurve - 0.015],
          [bx * 1.12, -0.02, zCurve - 0.024],
        ],
        0.062,
        0.03
      );
    });
  } else {
    // SHINICHI KUDO
    const scalp = new THREE.Mesh(
      createScalpBaseGeometry({
        crownLift: 0.022,
        backFullness: 0.022,
        sideFullness: 0.016,
        frontHairlineY: 0.112,
        napeY: -0.024,
      }),
      hairMat
    );
    scalp.castShadow = true;
    headGroup.add(scalp);

    [
      [-0.106, -0.114, 0.068, 0.054],
      [-0.07, -0.078, 0.06, 0.058],
      [-0.032, -0.042, 0.054, 0.06],
      [0.006, -0.006, 0.052, 0.06],
      [0.044, 0.054, 0.062, 0.058],
      [0.084, 0.098, 0.068, 0.054],
    ].forEach(([x0, x1, ty, w]) => {
      addStrand(
        [
          [x0 * 0.72, 0.208, 0.052],
          [x0, 0.14, 0.142],
          [x1, ty, 0.132],
        ],
        w,
        0.026
      );
    });

    const shinichiSpikes: Array<Array<[number, number, number]>> = [
      [
        [-0.048, 0.205, 0.01],
        [-0.122, 0.238, 0.015],
        [-0.188, 0.228, 0.012],
      ],
      [
        [-0.02, 0.218, -0.015],
        [-0.072, 0.268, -0.025],
        [-0.128, 0.282, -0.032],
      ],
      [
        [0.026, 0.218, -0.02],
        [0.078, 0.262, -0.032],
        [0.128, 0.268, -0.042],
      ],
      [
        [0.058, 0.195, -0.01],
        [0.13, 0.215, -0.015],
        [0.184, 0.192, -0.022],
      ],
    ];
    for (const pts of shinichiSpikes) {
      addStrand(pts, 0.062, 0.034, { tipPower: 0.78 });
    }

    [-1, 1].forEach((side) => {
      addStrand(
        [
          [side * 0.1, 0.15, 0.03],
          [side * 0.152, 0.112, 0.022],
          [side * 0.175, 0.068, 0.012],
        ],
        0.054,
        0.028
      );
    });
    [-0.088, -0.042, 0.005, 0.052, 0.094].forEach((bx, idx) => {
      const zCurve = -Math.sqrt(Math.max(0.005, 0.142 * 0.142 - bx * bx));
      addStrand(
        [
          [bx * 0.72, 0.198, zCurve * 0.55],
          [bx, 0.095, zCurve - 0.015],
          [bx * 1.06, -0.02 - (idx % 2) * 0.014, zCurve - 0.01],
        ],
        0.062,
        0.03
      );
    });
  }

  // Conan's Oversized D-Shaped Detective Glasses
  if (style.hasGlasses) {
    const glassLensMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.18,
      roughness: 0.05,
      metalness: 0.1,
    });
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x161c28, roughness: 0.28, metalness: 0.72 });
    [-1, 1].forEach((side) => {
      const sideNum = side as -1 | 1;
      const lensSide = createConanGlassesSide(sideNum, frameMat, glassLensMat);
      lensSide.position.set(side * 0.056, 0.062, 0.142);
      lensSide.rotation.y = side * 0.16;
      headGroup.add(lensSide);

      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.005, 0.135), frameMat);
      arm.position.set(side * 0.104, 0.072, 0.076);
      headGroup.add(arm);
    });
    const bridge = new THREE.Mesh(new THREE.CylinderGeometry(0.0032, 0.0032, 0.032, 8), frameMat);
    bridge.rotation.z = Math.PI / 2;
    bridge.position.set(0, 0.074, 0.144);
    headGroup.add(bridge);
  }

  // Kaito Kid's Monocle on Right Eye (viewer's left: -X, matched to reference!)
  if (style.hasMonocle) {
    const monocleLensMat = new THREE.MeshStandardMaterial({
      color: 0xdbeafe,
      transparent: true,
      opacity: 0.34,
      roughness: 0.06,
      metalness: 0.18,
    });
    const monocle = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.0055, 8, 22), silverMat);
    monocle.position.set(-0.054, 0.064, 0.142);
    headGroup.add(monocle);

    const monocleGlass = new THREE.Mesh(new THREE.CircleGeometry(0.034, 18), monocleLensMat);
    monocleGlass.position.set(-0.054, 0.064, 0.141);
    headGroup.add(monocleGlass);

    const hingeClasp = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.014, 0.01), silverMat);
    hingeClasp.position.set(-0.094, 0.064, 0.14);
    headGroup.add(hingeClasp);

    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.0022, 0.0022, 0.135, 6), silverMat);
    chain.position.set(-0.096, -0.005, 0.138);
    headGroup.add(chain);

    const clover = new THREE.Mesh(new THREE.OctahedronGeometry(0.013, 0), goldMat);
    clover.position.set(-0.096, -0.075, 0.138);
    headGroup.add(clover);
  }

  // Kaito Kid's Snug White Silk Top Hat with Navy Ribbon (seated securely over crown, ZERO gap!)
  if (style.hasTopHat) {
    const hatMat = new THREE.MeshStandardMaterial({ color: 0xf4f7fb, roughness: 0.45 });
    const hatBandMat = new THREE.MeshStandardMaterial({ color: 0x264378, roughness: 0.42 });
    const hatGrp = new THREE.Group();
    hatGrp.position.set(0, 0.162, -0.004);
    hatGrp.rotation.z = -0.08;
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.236, 0.236, 0.015, 28), hatMat);
    brim.castShadow = true;
    hatGrp.add(brim);
    const hatCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.174, 0.152, 0.245, 28), hatMat);
    hatCyl.position.y = 0.122;
    hatCyl.castShadow = true;
    hatGrp.add(hatCyl);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.158, 0.154, 0.042, 28), hatBandMat);
    band.position.y = 0.028;
    hatGrp.add(band);
    headGroup.add(hatGrp);
  }

  // Heiji Hattori's Snug Dark Navy Backwards Baseball Cap with Light Slate Visor
  if (style.hasBackwardsCap) {
    const capMat = new THREE.MeshStandardMaterial({ color: style.capColor ?? 0x1c2738, roughness: 0.65 });
    const brimMat = new THREE.MeshStandardMaterial({ color: style.capBrimColor ?? 0x94a3b8, roughness: 0.6 });
    const capDome = new THREE.Mesh(new THREE.SphereGeometry(0.152, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.5), capMat);
    capDome.scale.set(1.04, 0.96, 1.03);
    capDome.position.set(0, 0.122, -0.008);
    capDome.castShadow = true;
    headGroup.add(capDome);

    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.008, 8, 16, Math.PI), capMat);
    strap.position.set(0, 0.134, 0.132);
    headGroup.add(strap);

    const visor = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.014, 18, 1, false, -Math.PI * 0.5, Math.PI), brimMat);
    visor.position.set(0, 0.122, -0.132);
    visor.rotation.y = Math.PI;
    visor.rotation.x = 0.16;
    headGroup.add(visor);
  }

  // Kogoro Mouri's Signature Mustache
  if (style.hasMustache) {
    const stache = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.014, 0.016), hairMat);
    stache.position.set(0, 0.002, 0.132);
    headGroup.add(stache);
  }

  let walkPhase = 0;
  let activeGesture: CharacterGesture = 'NONE';
  let gestureTimer = 0;

  return {
    root,
    eyeHeight: scale * (hipHeight + headY + headScale * 0.064),
    setGesture: (gesture: CharacterGesture, duration = 2.4) => {
      activeGesture = gesture;
      gestureTimer = gesture === 'NONE' ? 0 : duration;
    },
    updateWalk: (speedNorm: number, elapsed: number, dt: number) => {
      if (gestureTimer > 0) {
        gestureTimer = Math.max(0, gestureTimer - dt);
        if (gestureTimer <= 0) activeGesture = 'NONE';
      }

      if (speedNorm > 0.05) {
        walkPhase += dt * (7.2 + speedNorm * 4.2);
        const amp = Math.min(speedNorm, 1.2);
        const swing = Math.sin(walkPhase) * 0.5 * amp;

        leftLeg.hip.rotation.x = swing;
        rightLeg.hip.rotation.x = -swing;
        leftLeg.knee.rotation.x = Math.max(0, -Math.sin(walkPhase)) * 0.55 * amp;
        rightLeg.knee.rotation.x = Math.max(0, Math.sin(walkPhase)) * 0.55 * amp;

        leftArm.shoulder.rotation.x = -swing * 0.78;
        rightArm.shoulder.rotation.x = swing * 0.78;
        leftArm.elbow.rotation.x = -0.22 - Math.max(0, -swing) * 0.45;
        rightArm.elbow.rotation.x = -0.22 - Math.max(0, swing) * 0.45;

        upperBody.rotation.y = Math.sin(walkPhase) * 0.065 * amp;
        upperBody.rotation.x = THREE.MathUtils.damp(upperBody.rotation.x, 0, 12, dt);
        upperBody.position.y = hipHeight + Math.abs(Math.sin(walkPhase)) * 0.025;

        if (capeMesh) {
          capeMesh.rotation.x = 0.16 + amp * 0.14 + Math.sin(walkPhase * 2) * 0.04;
        }
      } else {
        leftLeg.hip.rotation.x = THREE.MathUtils.damp(leftLeg.hip.rotation.x, 0, 12, dt);
        rightLeg.hip.rotation.x = THREE.MathUtils.damp(rightLeg.hip.rotation.x, 0, 12, dt);
        leftLeg.knee.rotation.x = THREE.MathUtils.damp(leftLeg.knee.rotation.x, 0, 12, dt);
        rightLeg.knee.rotation.x = THREE.MathUtils.damp(rightLeg.knee.rotation.x, 0, 12, dt);

        leftArm.shoulder.rotation.x = THREE.MathUtils.damp(leftArm.shoulder.rotation.x, 0, 12, dt);
        rightArm.shoulder.rotation.x = THREE.MathUtils.damp(rightArm.shoulder.rotation.x, 0, 12, dt);
        leftArm.elbow.rotation.x = THREE.MathUtils.damp(leftArm.elbow.rotation.x, -0.16, 12, dt);
        rightArm.elbow.rotation.x = THREE.MathUtils.damp(rightArm.elbow.rotation.x, -0.16, 12, dt);

        upperBody.rotation.y = THREE.MathUtils.damp(upperBody.rotation.y, 0, 10, dt);
        upperBody.rotation.x = THREE.MathUtils.damp(upperBody.rotation.x, 0, 10, dt);
        upperBody.position.y = THREE.MathUtils.damp(
          upperBody.position.y,
          hipHeight + Math.sin(elapsed * 2.0) * 0.006,
          10,
          dt
        );
        if (capeMesh) {
          capeMesh.rotation.x = THREE.MathUtils.damp(
            capeMesh.rotation.x,
            0.12 + Math.sin(elapsed * 1.8) * 0.025,
            8,
            dt
          );
        }
      }

      // Expressive hand gesture override (works both standing & running!)
      if (activeGesture === 'WAVE') {
        rightArm.shoulder.rotation.x = -2.45;
        rightArm.shoulder.rotation.z = -0.35 + Math.sin(elapsed * 11) * 0.35;
        rightArm.elbow.rotation.x = -0.55;
      } else if (activeGesture === 'PEACE') {
        rightArm.shoulder.rotation.x = -2.15;
        rightArm.shoulder.rotation.z = -0.25;
        rightArm.elbow.rotation.x = -0.9;
        leftArm.shoulder.rotation.x = -0.4;
        leftArm.shoulder.rotation.z = 0.28;
        upperBody.rotation.y = Math.sin(elapsed * 3) * 0.14;
      } else if (activeGesture === 'FLEX') {
        leftArm.shoulder.rotation.x = -1.65;
        leftArm.shoulder.rotation.z = 0.95;
        leftArm.elbow.rotation.x = -1.45;
        rightArm.shoulder.rotation.x = -1.65;
        rightArm.shoulder.rotation.z = -0.95;
        rightArm.elbow.rotation.x = -1.45;
        upperBody.position.y = hipHeight + 0.04 + Math.abs(Math.sin(elapsed * 6)) * 0.04;
      } else if (activeGesture === 'TAUNT_CHAN') {
        // Cheeky beckoning / defiant pointing taunt + bouncy hop!
        rightArm.shoulder.rotation.x = -1.75 + Math.sin(elapsed * 16) * 0.3;
        rightArm.shoulder.rotation.z = -0.15;
        rightArm.elbow.rotation.x = -0.25 + Math.sin(elapsed * 16) * 0.25;
        leftArm.shoulder.rotation.x = -1.15;
        leftArm.shoulder.rotation.z = 0.65;
        leftArm.elbow.rotation.x = -1.25;
        upperBody.rotation.x = 0.18;
        upperBody.position.y = hipHeight + Math.abs(Math.sin(elapsed * 11)) * 0.09;
      } else if (activeGesture === 'SORRY') {
        upperBody.rotation.x = 0.48;
        leftArm.shoulder.rotation.x = -0.8;
        rightArm.shoulder.rotation.x = -0.8;
        leftArm.shoulder.rotation.z = -0.25;
        rightArm.shoulder.rotation.z = 0.25;
        leftArm.elbow.rotation.x = -1.1;
        rightArm.elbow.rotation.x = -1.1;
      } else {
        leftArm.shoulder.rotation.z = THREE.MathUtils.damp(leftArm.shoulder.rotation.z, 0, 10, dt);
        rightArm.shoulder.rotation.z = THREE.MathUtils.damp(rightArm.shoulder.rotation.z, 0, 10, dt);
      }
    },
    setRimIntensity: (intensity: number) => {
      const shader = jacketMat.userData.rimShader as { uniforms?: { uRimIntensity?: { value: number } } } | undefined;
      if (shader?.uniforms?.uRimIntensity) {
        shader.uniforms.uRimIntensity.value = intensity;
      }
    },
    dispose: () => {
      localTextures.forEach((t) => t.dispose());
    },
  };
}
