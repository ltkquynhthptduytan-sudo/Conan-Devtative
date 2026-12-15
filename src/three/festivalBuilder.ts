import * as THREE from 'three';
import type { WorldCollider, WorldLandmark } from './openWorldBuilder';
import type { FestivalStallGameId } from '../components/FestivalGamesModal';

export interface FestivalStallSpot {
  id: string;
  gameId: FestivalStallGameId;
  name: string;
  subtitle: string;
  x: number;
  z: number;
  color: string;
}

export interface BeikaFestivalDistrict {
  root: THREE.Group;
  colliders: WorldCollider[];
  landmark: WorldLandmark;
  stalls: FestivalStallSpot[];
  doorPad: THREE.Mesh;
  update: (elapsed: number) => void;
  dispose: () => void;
}

function createStripedAwningTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const stripeW = 32;
  for (let x = 0; x < 256; x += stripeW) {
    ctx.fillStyle = (x / stripeW) % 2 === 0 ? '#dc2626' : '#fef2f2';
    ctx.fillRect(x, 0, stripeW, 128);
  }
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  ctx.fillRect(0, 108, 256, 20);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

function createMatsuriSignTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 144;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#450a0a';
  ctx.fillRect(0, 0, 512, 144);
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 496, 128);

  ctx.fillStyle = '#fef08a';
  ctx.font = 'bold 40px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('LỄ HỘI BEIKA MATSURI', 256, 54);

  ctx.fillStyle = '#fda4af';
  ctx.font = 'bold 22px monospace';
  ctx.fillText('TAKOYAKI · CÁ VÀNG · PHÁO HOA', 256, 102);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createStallSignTexture(title: string, bgHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 384, 96);
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 6;
  ctx.strokeRect(5, 5, 374, 86);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 192, 48);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createSparkSpriteTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.35, 'rgba(255,245,200,0.85)');
  grad.addColorStop(1, 'rgba(255,200,120,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function buildBeikaFestivalDistrict(
  maxAniso: number,
  isSoftwareGl: boolean
): BeikaFestivalDistrict {
  const fx = 27;
  const fz = -55;

  const root = new THREE.Group();
  root.position.set(fx, 0, fz);

  const colliders: WorldCollider[] = [];
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(d: T): T => {
    disposables.push(d);
    return d;
  };

  const addLocalCollider = (id: string, lx: number, lz: number, w: number, d: number) => {
    colliders.push({
      id,
      minX: fx + lx - w * 0.5,
      maxX: fx + lx + w * 0.5,
      minZ: fz + lz - d * 0.5,
      maxZ: fz + lz + d * 0.5,
    });
  };

  // Materials
  const plazaStoneMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x3f2e26,
      roughness: 0.85,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const redWoodMat = track(new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.55 }));
  const darkWoodMat = track(new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.78 }));
  const bambooMat = track(new THREE.MeshStandardMaterial({ color: 0xd6b88d, roughness: 0.72 }));
  const whiteClothMat = track(new THREE.MeshStandardMaterial({ color: 0xfef2f2, roughness: 0.88 }));
  const goldMat = track(new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.3, metalness: 0.75 }));
  const awningMat = track(
    new THREE.MeshStandardMaterial({ map: track(createStripedAwningTexture(maxAniso)), roughness: 0.65 })
  );
  const lanternRedMat = track(new THREE.MeshBasicMaterial({ color: 0xfb7185 }));
  const lanternGoldMat = track(new THREE.MeshBasicMaterial({ color: 0xfde047 }));
  const cyanWaterMat = track(
    new THREE.MeshPhysicalMaterial({ color: 0x06b6d4, roughness: 0.1, clearcoat: 0.9 })
  );

  // 1. Stone & Festive Brick Plaza Ground (24m x 20m)
  const plazaFloor = new THREE.Mesh(track(new THREE.PlaneGeometry(24, 20)), plazaStoneMat);
  plazaFloor.rotation.x = -Math.PI / 2;
  plazaFloor.position.y = 0.032;
  plazaFloor.receiveShadow = !isSoftwareGl;
  root.add(plazaFloor);

  // Festive red carpet runner from West Torii entrance to center Yagura stage
  const carpetMat = track(new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.9 }));
  const carpet = new THREE.Mesh(track(new THREE.PlaneGeometry(9.5, 2.4)), carpetMat);
  carpet.rotation.x = -Math.PI / 2;
  carpet.position.set(-6.5, 0.044, 0);
  root.add(carpet);

  // 2. Festival West Entry Torii Gate & Signboard
  const toriiX = -11.4;
  for (const tz of [-2.4, 2.4]) {
    const col = new THREE.Mesh(track(new THREE.CylinderGeometry(0.24, 0.28, 5.0, 10)), redWoodMat);
    col.position.set(toriiX, 2.5, tz);
    col.castShadow = !isSoftwareGl;
    root.add(col);
    addLocalCollider(`FEST_TORII_${tz}`, toriiX, tz, 0.9, 0.9);
  }
  const beamTop = new THREE.Mesh(track(new THREE.BoxGeometry(0.55, 0.42, 6.8)), redWoodMat);
  beamTop.position.set(toriiX, 4.95, 0);
  const beamMid = new THREE.Mesh(track(new THREE.BoxGeometry(0.4, 0.3, 5.6)), redWoodMat);
  beamMid.position.set(toriiX, 4.05, 0);
  const signTex = track(createMatsuriSignTexture());
  const sign = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.24, 1.35, 5.2)),
    track(new THREE.MeshBasicMaterial({ map: signTex }))
  );
  sign.position.set(toriiX - 0.12, 4.5, 0);
  root.add(beamTop, beamMid, sign);

  // 3. Central Yagura Taiko Drum Stage (Composite 10+ parts)
  const yagura = new THREE.Group();
  const stageBase = new THREE.Mesh(track(new THREE.BoxGeometry(4.4, 0.65, 4.4)), darkWoodMat);
  stageBase.position.y = 0.325;
  yagura.add(stageBase);

  const stageSkirt = new THREE.Mesh(track(new THREE.BoxGeometry(4.5, 0.42, 4.5)), redWoodMat);
  stageSkirt.position.y = 0.55;
  yagura.add(stageSkirt);

  const deckMat = new THREE.Mesh(track(new THREE.BoxGeometry(3.4, 0.25, 3.4)), bambooMat);
  deckMat.position.y = 2.55;
  yagura.add(deckMat);

  for (const px of [-1.45, 1.45]) {
    for (const pz of [-1.45, 1.45]) {
      const post = new THREE.Mesh(track(new THREE.CylinderGeometry(0.12, 0.14, 4.6, 8)), redWoodMat);
      post.position.set(px, 2.3, pz);
      post.castShadow = !isSoftwareGl;
      yagura.add(post);
    }
  }

  // Yagura pitched roof canopy
  const yaguraRoof = new THREE.Mesh(track(new THREE.ConeGeometry(3.3, 1.35, 4)), redWoodMat);
  yaguraRoof.rotation.y = Math.PI / 4;
  yaguraRoof.position.y = 5.15;
  yagura.add(yaguraRoof);

  // Giant Taiko Festival Drum on deck
  const drumStand = new THREE.Mesh(track(new THREE.BoxGeometry(1.1, 0.55, 0.9)), darkWoodMat);
  drumStand.position.y = 2.95;
  const drumBody = new THREE.Mesh(track(new THREE.CylinderGeometry(0.62, 0.62, 1.15, 16)), redWoodMat);
  drumBody.rotation.z = Math.PI / 2;
  drumBody.position.y = 3.45;
  const drumHead = new THREE.Mesh(track(new THREE.CylinderGeometry(0.54, 0.54, 1.18, 16)), whiteClothMat);
  drumHead.rotation.z = Math.PI / 2;
  drumHead.position.y = 3.45;
  yagura.add(drumStand, drumBody, drumHead);

  root.add(yagura);
  addLocalCollider('FEST_YAGURA', 0, 0, 4.6, 4.6);

  // 4. 4 Authentic Japanese Yatai Food & Game Stalls (Interactive!)
  const lanternMeshes: THREE.Mesh[] = [];
  const stallPadMeshes: THREE.Mesh[] = [];
  const swimmingFishMeshes: THREE.Mesh[] = [];
  const stalls: FestivalStallSpot[] = [];
  const lanternGeo = track(new THREE.SphereGeometry(0.24, 10, 8));
  const stallPadGeo = track(new THREE.RingGeometry(0.95, 1.35, 24));

  const addYataiStall = (
    sx: number,
    sz: number,
    rotY: number,
    accentHex: number,
    accentCss: string,
    gameId: FestivalStallGameId,
    stallTitle: string,
    stallSubtitle: string,
    signHex: string,
    idTag: string
  ) => {
    const g = new THREE.Group();
    g.position.set(sx, 0, sz);
    g.rotation.y = rotY;

    const counter = new THREE.Mesh(track(new THREE.BoxGeometry(4.0, 0.95, 1.8)), bambooMat);
    counter.position.y = 0.475;
    counter.castShadow = !isSoftwareGl;
    g.add(counter);

    const curtain = new THREE.Mesh(
      track(new THREE.BoxGeometry(3.9, 0.55, 0.12)),
      track(new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.72 }))
    );
    curtain.position.set(0, 0.6, 0.92);
    g.add(curtain);

    for (const px of [-1.85, 1.85]) {
      for (const pz of [-0.8, 0.8]) {
        const post = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 2.75, 0.14)), darkWoodMat);
        post.position.set(px, 1.375, pz);
        g.add(post);
      }
    }

    const roof = new THREE.Mesh(track(new THREE.BoxGeometry(4.4, 0.28, 2.5)), awningMat);
    roof.position.set(0, 2.85, 0.12);
    roof.rotation.x = 0.14;
    g.add(roof);

    // Overhead Stall Name Signboard
    const sTex = track(createStallSignTexture(stallTitle, signHex));
    const sBoard = new THREE.Mesh(
      track(new THREE.BoxGeometry(3.2, 0.76, 0.12)),
      track(new THREE.MeshBasicMaterial({ map: sTex }))
    );
    sBoard.position.set(0, 3.35, 0.95);
    g.add(sBoard);

    if (gameId === 'GOLDFISH') {
      const pool = new THREE.Mesh(track(new THREE.BoxGeometry(2.8, 0.22, 1.1)), cyanWaterMat);
      pool.position.set(0, 1.0, 0);
      g.add(pool);
      const fishColors = [0xf97316, 0xef4444, 0xfacc15, 0xfef2f2];
      for (let fi = 0; fi < 4; fi++) {
        const fish = new THREE.Mesh(
          track(new THREE.SphereGeometry(0.085, 6, 6)),
          track(new THREE.MeshBasicMaterial({ color: fishColors[fi] }))
        );
        fish.scale.set(1.5, 0.85, 0.85);
        fish.position.set((fi - 1.5) * 0.55, 1.13, 0);
        fish.userData.phase = fi * 1.6;
        g.add(fish);
        swimmingFishMeshes.push(fish);
      }
    } else if (gameId === 'TAKOYAKI') {
      const griddle = new THREE.Mesh(
        track(new THREE.BoxGeometry(2.3, 0.12, 0.95)),
        track(new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7, roughness: 0.4 }))
      );
      griddle.position.set(0, 1.01, 0);
      g.add(griddle);
      for (const bx of [-0.65, 0, 0.65]) {
        const ball = new THREE.Mesh(track(new THREE.SphereGeometry(0.14, 8, 8)), goldMat);
        ball.position.set(bx, 1.12, 0);
        g.add(ball);
      }
    } else if (gameId === 'KAKIGORI') {
      for (const cx of [-0.7, 0, 0.7]) {
        const cup = new THREE.Mesh(
          track(new THREE.CylinderGeometry(0.16, 0.1, 0.34, 8)),
          whiteClothMat
        );
        cup.position.set(cx, 1.12, 0);
        const ice = new THREE.Mesh(
          track(new THREE.ConeGeometry(0.17, 0.22, 8)),
          track(new THREE.MeshBasicMaterial({ color: cx < 0 ? 0xfb7185 : cx === 0 ? 0x38bdf8 : 0x34d399 }))
        );
        ice.position.set(cx, 1.38, 0);
        g.add(cup, ice);
      }
    } else {
      // WANAGE ring toss pegs on counter
      for (const px of [-0.9, -0.3, 0.3, 0.9]) {
        const peg = new THREE.Mesh(track(new THREE.CylinderGeometry(0.06, 0.08, 0.5, 8)), goldMat);
        peg.position.set(px, 1.2, -0.15);
        g.add(peg);
      }
    }

    // Hanging glowing chochin lanterns along stall front eaves
    for (const lx of [-1.3, 0, 1.3]) {
      const lan = new THREE.Mesh(lanternGeo, lx === 0 ? lanternGoldMat : lanternRedMat);
      lan.scale.set(0.95, 1.35, 0.95);
      lan.position.set(lx, 2.38, 1.05);
      lan.userData.baseY = 2.38;
      g.add(lan);
      lanternMeshes.push(lan);
    }

    // Interactive Play Pad in front of counter (local +Z = 1.95)
    const padMat = track(
      new THREE.MeshBasicMaterial({
        color: accentHex,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.9,
      })
    );
    const sPad = new THREE.Mesh(stallPadGeo, padMat);
    sPad.rotation.x = -Math.PI / 2;
    sPad.position.set(0, 0.058, 1.95);
    g.add(sPad);
    stallPadMeshes.push(sPad);

    root.add(g);
    addLocalCollider(idTag, sx, sz, 4.4, 2.4);

    // Compute world-space coordinates of the stall play pad
    const sinR = Math.sin(rotY);
    const cosR = Math.cos(rotY);
    const worldPadX = fx + sx + 1.95 * sinR;
    const worldPadZ = fz + sz + 1.95 * cosR;
    stalls.push({
      id: idTag,
      gameId,
      name: stallTitle,
      subtitle: stallSubtitle,
      x: worldPadX,
      z: worldPadZ,
      color: accentCss,
    });
  };

  addYataiStall(
    -6.5,
    -7.2,
    0,
    0xef4444,
    '#ef4444',
    'TAKOYAKI',
    'Sạp Nướng Takoyaki',
    'Lật bánh bạch tuộc đúng độ chín',
    '#7f1d1d',
    'STALL_TAKOYAKI'
  );
  addYataiStall(
    6.5,
    -7.2,
    0,
    0x0ea5e9,
    '#0ea5e9',
    'KAKIGORI',
    'Sạp Đá Bào Kakigori',
    'Bào đá tuyết & pha siro mùa hè',
    '#0c4a6e',
    'STALL_KAKIGORI'
  );
  addYataiStall(
    -6.5,
    7.2,
    Math.PI,
    0xf59e0b,
    '#f59e0b',
    'GOLDFISH',
    'Sạp Tự Vớt Cá Vàng',
    'Tự cầm vợt giấy vớt cá Kingyo-Sukui',
    '#78350f',
    'STALL_GOLDFISH'
  );
  addYataiStall(
    6.5,
    7.2,
    Math.PI,
    0xa855f7,
    '#a855f7',
    'WANAGE',
    'Sạp Mặt Nạ & Ném Vòng',
    'Căn lực ném vòng tre trúng quà lễ hội',
    '#581c87',
    'STALL_MASKS'
  );

  // 5. Overhead Garland String Lights connecting Yagura to Corners
  const cornerPosts: Array<[number, number]> = [
    [-10.2, -8.5],
    [10.2, -8.5],
    [-10.2, 8.5],
    [10.2, 8.5],
  ];
  for (const [cx, cz] of cornerPosts) {
    const pole = new THREE.Mesh(track(new THREE.CylinderGeometry(0.1, 0.14, 4.4, 8)), darkWoodMat);
    pole.position.set(cx, 2.2, cz);
    root.add(pole);

    // 4 suspended festival lanterns along the cable from corner pole to central Yagura
    for (let s = 1; s <= 4; s++) {
      const t = s / 5;
      const lx = cx * (1 - t);
      const lz = cz * (1 - t);
      const sag = Math.sin(t * Math.PI) * 0.45;
      const lan = new THREE.Mesh(lanternGeo, s % 2 === 0 ? lanternGoldMat : lanternRedMat);
      lan.scale.set(0.85, 1.2, 0.85);
      lan.position.set(lx, 4.3 - sag, lz);
      lan.userData.baseY = 4.3 - sag;
      root.add(lan);
      lanternMeshes.push(lan);
    }
  }

  // 6. Glowing Entrance Pad for LOC_FESTIVAL outside the West Torii
  const doorPadGeo = track(new THREE.RingGeometry(1.4, 1.9, 28));
  const doorPadMat = track(
    new THREE.MeshBasicMaterial({
      color: '#fb7185',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.88,
    })
  );
  const doorPad = new THREE.Mesh(doorPadGeo, doorPadMat);
  doorPad.rotation.x = -Math.PI / 2;
  doorPad.position.set(-13.8, 0.055, 0);
  root.add(doorPad);

  const beam = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.18, 0.35, 3.8, 12, 1, true)),
    track(
      new THREE.MeshBasicMaterial({
        color: '#fb7185',
        transparent: true,
        opacity: 0.24,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    )
  );
  beam.position.set(-13.8, 1.95, 0);
  root.add(beam);

  // 7. Pooled 3D Fireworks System Over the Festival Square (Zero GC in update loop!)
  const sparkTex = track(createSparkSpriteTexture());
  const SPARK_COUNT = 64;
  const FIREWORK_COLORS = [0xfb7185, 0xfde047, 0x38bdf8, 0xc084fc, 0x34d399];

  interface FireworkSlot {
    phase: 'COOLDOWN' | 'RISING' | 'BURST';
    timer: number;
    rx: number;
    ry: number;
    rz: number;
    burstH: number;
    rocket: THREE.Mesh;
    points: THREE.Points;
    posAttr: THREE.BufferAttribute;
    mat: THREE.PointsMaterial;
    vx: Float32Array;
    vy: Float32Array;
    vz: Float32Array;
    colorIdx: number;
  }

  const rocketGeo = track(new THREE.SphereGeometry(0.24, 6, 6));
  const fireworks: FireworkSlot[] = [];

  for (let s = 0; s < 3; s++) {
    const colorHex = FIREWORK_COLORS[s % FIREWORK_COLORS.length];
    const rocketMat = track(new THREE.MeshBasicMaterial({ color: colorHex }));
    const rocket = new THREE.Mesh(rocketGeo, rocketMat);
    rocket.visible = false;
    root.add(rocket);

    const posArr = new Float32Array(SPARK_COUNT * 3);
    const ptsGeo = track(new THREE.BufferGeometry());
    const posAttr = new THREE.BufferAttribute(posArr, 3);
    ptsGeo.setAttribute('position', posAttr);

    const ptsMat = track(
      new THREE.PointsMaterial({
        size: isSoftwareGl ? 1.5 : 1.85,
        map: sparkTex,
        color: colorHex,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const points = new THREE.Points(ptsGeo, ptsMat);
    points.visible = false;
    points.frustumCulled = false;
    root.add(points);

    fireworks.push({
      phase: 'COOLDOWN',
      timer: s * 1.1 + 0.3,
      rx: (s - 1) * 6,
      ry: 5,
      rz: (s % 2 === 0 ? -3 : 3),
      burstH: 26 + s * 4,
      rocket,
      points,
      posAttr,
      mat: ptsMat,
      vx: new Float32Array(SPARK_COUNT),
      vy: new Float32Array(SPARK_COUNT),
      vz: new Float32Array(SPARK_COUNT),
      colorIdx: s,
    });
  }

  let prevElapsed = 0;

  const update = (elapsed: number) => {
    const dt = prevElapsed === 0 ? 0.016 : Math.min(0.05, Math.max(0, elapsed - prevElapsed));
    prevElapsed = elapsed;

    // Gentle sway of hanging Matsuri lanterns
    for (let i = 0; i < lanternMeshes.length; i++) {
      const m = lanternMeshes[i];
      const baseY = m.userData.baseY as number;
      m.position.y = baseY + Math.sin(elapsed * 2.6 + i * 0.7) * 0.04;
      m.rotation.z = Math.sin(elapsed * 2.1 + i) * 0.08;
    }

    // Pulse entrance ring and per-stall play pads
    const pulse = 1 + 0.09 * Math.sin(elapsed * 3.8);
    doorPad.scale.set(pulse, pulse, 1);
    for (let i = 0; i < stallPadMeshes.length; i++) {
      const sp = stallPadMeshes[i];
      const sPulse = 1 + 0.08 * Math.sin(elapsed * 4.2 + i * 1.1);
      sp.scale.set(sPulse, sPulse, 1);
    }

    // Animate 3D goldfish swimming inside the pool
    for (let i = 0; i < swimmingFishMeshes.length; i++) {
      const f = swimmingFishMeshes[i];
      const ph = (f.userData.phase as number) + elapsed * (1.2 + (i % 2) * 0.35);
      f.position.x = Math.cos(ph) * 0.95;
      f.position.z = Math.sin(ph * 1.3) * 0.34;
      f.rotation.y = -ph + Math.PI * 0.5;
    }

    // Update 3D Fireworks
    for (let s = 0; s < fireworks.length; s++) {
      const fw = fireworks[s];
      fw.timer -= dt;

      if (fw.phase === 'COOLDOWN') {
        if (fw.timer <= 0) {
          fw.phase = 'RISING';
          fw.rx = ((Math.sin(elapsed * 3.1 + s * 2.3)) * 7.5);
          fw.rz = ((Math.cos(elapsed * 2.7 + s * 1.9)) * 6.0);
          fw.ry = 5.4;
          fw.burstH = 24 + ((s * 5 + Math.floor(elapsed)) % 12);
          fw.colorIdx = (fw.colorIdx + 1) % FIREWORK_COLORS.length;
          const nextHex = FIREWORK_COLORS[fw.colorIdx];
          (fw.rocket.material as THREE.MeshBasicMaterial).color.setHex(nextHex);
          fw.mat.color.setHex(nextHex);
          fw.rocket.visible = true;
          fw.rocket.position.set(fw.rx, fw.ry, fw.rz);
        }
      } else if (fw.phase === 'RISING') {
        fw.ry += 20 * dt;
        fw.rocket.position.set(fw.rx, fw.ry, fw.rz);
        if (fw.ry >= fw.burstH) {
          fw.rocket.visible = false;
          fw.phase = 'BURST';
          fw.timer = 1.65;
          fw.points.visible = true;
          fw.mat.opacity = 1;

          const arr = fw.posAttr.array as Float32Array;
          for (let i = 0; i < SPARK_COUNT; i++) {
            // Spherical golden-angle distribution for crisp chrysanthemum firework shell
            const phi = Math.acos(1 - (2 * (i + 0.5)) / SPARK_COUNT);
            const theta = Math.PI * (1 + Math.sqrt(5)) * i + s;
            const speed = 7.5 + (i % 5) * 1.3;
            fw.vx[i] = Math.sin(phi) * Math.cos(theta) * speed;
            fw.vy[i] = Math.cos(phi) * speed + 2.0;
            fw.vz[i] = Math.sin(phi) * Math.sin(theta) * speed;
            arr[i * 3] = fw.rx;
            arr[i * 3 + 1] = fw.ry;
            arr[i * 3 + 2] = fw.rz;
          }
          fw.posAttr.needsUpdate = true;
        }
      } else if (fw.phase === 'BURST') {
        const arr = fw.posAttr.array as Float32Array;
        const drag = Math.max(0, 1 - 1.25 * dt);
        for (let i = 0; i < SPARK_COUNT; i++) {
          fw.vx[i] *= drag;
          fw.vy[i] = fw.vy[i] * drag - 6.8 * dt;
          fw.vz[i] *= drag;
          arr[i * 3] += fw.vx[i] * dt;
          arr[i * 3 + 1] += fw.vy[i] * dt;
          arr[i * 3 + 2] += fw.vz[i] * dt;
        }
        fw.posAttr.needsUpdate = true;
        fw.mat.opacity = Math.max(0, fw.timer / 1.65);

        if (fw.timer <= 0) {
          fw.points.visible = false;
          fw.phase = 'COOLDOWN';
          fw.timer = 0.9 + (s % 2) * 0.7;
        }
      }
    }
  };

  const dispose = () => {
    disposables.forEach((d) => d.dispose());
  };

  const landmark: WorldLandmark = {
    id: 'LOC_FESTIVAL',
    name: 'Lễ Hội Beika Matsuri',
    subtitle: 'Takoyaki · Vớt Cá Vàng · Pháo Hoa',
    x: fx,
    z: fz,
    doorX: fx - 13.8,
    doorZ: fz,
    color: '#fb7185',
    actionType: 'LOCATION',
  };

  return {
    root,
    colliders,
    landmark,
    stalls,
    doorPad,
    update,
    dispose,
  };
}
