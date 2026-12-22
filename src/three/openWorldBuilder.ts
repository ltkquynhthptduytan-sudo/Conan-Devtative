import * as THREE from 'three';
import type { InteriorTheme } from './houseInteriorBuilder';
import { buildBeikaFestivalDistrict, FestivalStallSpot } from './festivalBuilder';
import { buildBeikaBeachAndSports, SportSpot } from './beachAndSportsBuilder';
import {
  buildBeikaOffroadMountain,
  getOffroadHeight,
  getOffroadSurface,
  GroundSurface,
  MOUNTAIN_END_Z,
} from './offroadMountainBuilder';

export interface WorldCollider {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface WorldLandmark {
  id: string;
  name: string;
  subtitle: string;
  x: number;
  z: number;
  doorX: number;
  doorZ: number;
  color: string;
  actionType: 'CRIME_SCENE' | 'RACING' | 'LOCATION' | 'GARAGE';
}

export interface WorldHouseDoor {
  id: string;
  name: string;
  subtitle: string;
  doorX: number;
  doorZ: number;
  outsideYaw: number;
  theme: InteriorTheme;
  wallColorHex: number;
  landmarkId?: string;
}

export interface BeikaOpenWorld {
  root: THREE.Group;
  colliders: WorldCollider[];
  landmarks: WorldLandmark[];
  houses: WorldHouseDoor[];
  festivalStalls: FestivalStallSpot[];
  sportSpots: SportSpot[];
  getGroundHeight: (x: number, z: number) => number;
  getGroundSurface: (x: number, z: number) => GroundSurface;
  update: (elapsed: number) => void;
  dispose: () => void;
}

export const WORLD_HALF_EXTENT = 178;
export const WORLD_MAX_Z = 248;
export const WORLD_MIN_Z = MOUNTAIN_END_Z + 8;

function createRoadAsphaltTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#1f242d';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 4200; i++) {
    const x = (i * 73) % 512;
    const y = (i * 197 + Math.floor(i / 7) * 19) % 512;
    const v = 28 + (i % 20);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Side curb edge markings + yellow/white center dashes
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(10, 0, 10, 512);
  ctx.fillRect(492, 0, 10, 512);

  ctx.fillStyle = '#fbbf24';
  ctx.fillRect(251, 24, 10, 180);
  ctx.fillRect(251, 280, 10, 180);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

function createSidewalkPaverTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#475569';
  ctx.fillRect(0, 0, 256, 256);

  const step = 32;
  for (let y = 0; y < 256; y += step) {
    for (let x = 0; x < 256; x += step) {
      const shade = ((x / step + y / step) % 2) * 8;
      ctx.fillStyle = `rgb(${74 + shade}, ${85 + shade}, ${102 + shade})`;
      ctx.fillRect(x + 2, y + 2, step - 4, step - 4);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 16);
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

function createSignboardTexture(title: string, subtitle: string, bgHex: string, accentHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 496, 144);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 42px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 256, 62);

  ctx.fillStyle = accentHex;
  ctx.font = 'bold 24px monospace';
  ctx.fillText(subtitle, 256, 114);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function buildBeikaOpenWorld(maxAniso: number, isSoftwareGl: boolean): BeikaOpenWorld {
  const root = new THREE.Group();
  const colliders: WorldCollider[] = [];
  const landmarks: WorldLandmark[] = [];
  const houses: WorldHouseDoor[] = [];
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(d: T): T => {
    disposables.push(d);
    return d;
  };

  // 1. Extended Natural Terrain Horizon + Inner City Grass Ground
  const outerGroundGeo = track(new THREE.PlaneGeometry(980, 980));
  const outerGroundMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x16241c,
      roughness: 0.94,
      metalness: 0.02,
    })
  );
  const outerGround = new THREE.Mesh(outerGroundGeo, outerGroundMat);
  outerGround.rotation.x = -Math.PI / 2;
  outerGround.position.y = -0.04;
  outerGround.receiveShadow = !isSoftwareGl;
  root.add(outerGround);

  // City Plaza Concrete/Paver Base (expanded to cover outer districts)
  const paverTex = track(createSidewalkPaverTexture(maxAniso));
  paverTex.repeat.set(30, 30);
  const cityBaseGeo = track(new THREE.PlaneGeometry(356, 356));
  const cityBaseMat = track(
    new THREE.MeshStandardMaterial({
      map: paverTex,
      roughness: 0.85,
      metalness: 0.06,
    })
  );
  const cityBase = new THREE.Mesh(cityBaseGeo, cityBaseMat);
  cityBase.rotation.x = -Math.PI / 2;
  cityBase.position.y = 0;
  cityBase.receiveShadow = !isSoftwareGl;
  root.add(cityBase);

  // 2. Drivable Asphalt Streets (Cross Boulevards + Inner Ring ±74 + Outer Expressway ±142)
  const asphaltTex = track(createRoadAsphaltTexture(maxAniso));
  const addRoadSegment = (
    cx: number,
    cz: number,
    width: number,
    length: number,
    rotateY: number,
    yOff: number
  ) => {
    const tex = asphaltTex.clone();
    tex.repeat.set(1, Math.max(1, Math.round(length / 18)));
    tex.needsUpdate = true;
    track(tex);
    const mat = track(
      new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.78,
        metalness: 0.08,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );
    const geo = track(new THREE.PlaneGeometry(width, length));
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.rotation.z = rotateY;
    mesh.position.set(cx, yOff, cz);
    mesh.receiveShadow = !isSoftwareGl;
    root.add(mesh);
  };

  // Extended North-South & East-West Central Boulevards (reach outer expressway!)
  addRoadSegment(0, 0, 13, 332, 0, 0.02);
  addRoadSegment(0, 0, 13, 332, Math.PI / 2, 0.024);
  // Inner Ring Boulevards (±74)
  addRoadSegment(-74, 0, 11, 160, 0, 0.03);
  addRoadSegment(74, 0, 11, 160, 0, 0.03);
  addRoadSegment(0, -74, 11, 160, Math.PI / 2, 0.034);
  addRoadSegment(0, 74, 11, 160, Math.PI / 2, 0.034);
  // Outer Expressway Ring Boulevards (±142)
  addRoadSegment(-142, 0, 12, 296, 0, 0.028);
  addRoadSegment(142, 0, 12, 296, 0, 0.028);
  addRoadSegment(0, -142, 12, 296, Math.PI / 2, 0.032);
  addRoadSegment(0, 142, 12, 296, Math.PI / 2, 0.032);

  // Shared Architectural Materials
  const glassMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      emissive: 0x0c4a6e,
      emissiveIntensity: 0.45,
      roughness: 0.12,
      metalness: 0.55,
      clearcoat: 0.9,
    })
  );
  const darkMetalMat = track(
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.42, metalness: 0.72 })
  );
  const warmWindowMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.85,
      roughness: 0.25,
    })
  );
  const roofMat = track(
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7, metalness: 0.15 })
  );

  // Helper: Glowing Entrance Ring & Pad for Landmarks
  const beaconRings: THREE.Mesh[] = [];
  const createEntrancePad = (x: number, z: number, colorHex: string) => {
    const padGeo = track(new THREE.RingGeometry(1.4, 1.9, 28));
    const padMat = track(
      new THREE.MeshBasicMaterial({
        color: colorHex,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
      })
    );
    const pad = new THREE.Mesh(padGeo, padMat);
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(x, 0.055, z);
    root.add(pad);
    beaconRings.push(pad);

    const beamGeo = track(new THREE.CylinderGeometry(0.18, 0.35, 3.6, 12, 1, true));
    const beamMat = track(
      new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.set(x, 1.85, z);
    root.add(beam);
  };

  const addBoxCollider = (id: string, cx: number, cz: number, w: number, d: number) => {
    colliders.push({
      id,
      minX: cx - w * 0.5,
      maxX: cx + w * 0.5,
      minZ: cz - d * 0.5,
      maxZ: cz + d * 0.5,
    });
  };

  // =========================================================================
  // LANDMARK 1 & 2: VĂN PHÒNG THÁM TỬ MORI + QUÁN CAFE POIROT (Tầng Trệt)
  // =========================================================================
  {
    const bx = -26;
    const bz = 26;
    const grp = new THREE.Group();
    grp.position.set(bx, 0, bz);

    const brickMat = track(
      new THREE.MeshStandardMaterial({ color: 0x9a5b47, roughness: 0.82, metalness: 0.05 })
    );
    const creamMat = track(
      new THREE.MeshStandardMaterial({ color: 0xe2d5c1, roughness: 0.72 })
    );
    const awningMat = track(
      new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.55 })
    );

    // 3-story building body
    const baseCafe = new THREE.Mesh(track(new THREE.BoxGeometry(14, 4.2, 12)), creamMat);
    baseCafe.position.y = 2.1;
    baseCafe.castShadow = !isSoftwareGl;
    baseCafe.receiveShadow = !isSoftwareGl;
    grp.add(baseCafe);

    const upperFloors = new THREE.Mesh(track(new THREE.BoxGeometry(14, 7.6, 12)), brickMat);
    upperFloors.position.y = 4.2 + 3.8;
    upperFloors.castShadow = !isSoftwareGl;
    grp.add(upperFloors);

    const roofCornice = new THREE.Mesh(track(new THREE.BoxGeometry(14.8, 0.7, 12.8)), roofMat);
    roofCornice.position.y = 12.1;
    grp.add(roofCornice);

    // Cafe Poirot front awning facing +X/+Z toward boulevard
    const awning = new THREE.Mesh(track(new THREE.BoxGeometry(10, 0.35, 2.2)), awningMat);
    awning.position.set(0, 3.6, -6.9);
    awning.rotation.x = 0.22;
    grp.add(awning);

    // Warm Cafe front windows & Mori 2F agency windows
    for (const wx of [-4, 0, 4]) {
      const cafeWin = new THREE.Mesh(track(new THREE.BoxGeometry(2.6, 2.2, 0.2)), warmWindowMat);
      cafeWin.position.set(wx, 1.8, -6.02);
      grp.add(cafeWin);

      const officeWin = new THREE.Mesh(track(new THREE.BoxGeometry(2.5, 1.8, 0.2)), glassMat);
      officeWin.position.set(wx, 6.2, -6.02);
      grp.add(officeWin);

      const topWin = new THREE.Mesh(track(new THREE.BoxGeometry(2.5, 1.6, 0.2)), warmWindowMat);
      topWin.position.set(wx, 9.6, -6.02);
      grp.add(topWin);
    }

    // Mori Agency & Poirot Signboard
    const signTex = track(createSignboardTexture('MORI AGENCY & POIROT', 'PHỐ BEIKA SỐ 5', '#1e293b', '#f59e0b'));
    const signBoard = new THREE.Mesh(
      track(new THREE.BoxGeometry(9.5, 1.5, 0.3)),
      track(new THREE.MeshBasicMaterial({ map: signTex }))
    );
    signBoard.position.set(0, 4.6, -6.18);
    signBoard.rotation.y = Math.PI;
    grp.add(signBoard);

    root.add(grp);
    addBoxCollider('MORI_POIROT', bx, bz, 14.6, 12.8);

    // Cafe Poirot Door Pad (facing boulevard -Z side of block)
    createEntrancePad(bx - 3.2, bz - 8.2, '#f59e0b');
    landmarks.push({
      id: 'LOC_POIROT',
      name: 'Quán Cafe Poirot',
      subtitle: 'Tầng trệt · Sandwich & Cà phê',
      x: bx,
      z: bz,
      doorX: bx - 3.2,
      doorZ: bz - 8.2,
      color: '#f59e0b',
      actionType: 'LOCATION',
    });
    houses.push({
      id: 'HOUSE_LOC_POIROT',
      name: 'Quán Cafe Poirot',
      subtitle: 'Tầng trệt · Quầy pha chế & Bàn ăn',
      doorX: bx - 3.2,
      doorZ: bz - 8.2,
      outsideYaw: Math.PI,
      theme: 'POIROT_CAFE',
      wallColorHex: 0xf3e8d2,
      landmarkId: 'LOC_POIROT',
    });

    // Văn Phòng Mori Door Pad
    createEntrancePad(bx + 3.4, bz - 8.2, '#3b82f6');
    landmarks.push({
      id: 'LOC_MORI_AGENCY',
      name: 'Văn Phòng Thám Tử Mori',
      subtitle: 'Tầng 2 · Trụ sở phá án',
      x: bx,
      z: bz,
      doorX: bx + 3.4,
      doorZ: bz - 8.2,
      color: '#3b82f6',
      actionType: 'LOCATION',
    });
    houses.push({
      id: 'HOUSE_LOC_MORI_AGENCY',
      name: 'Văn Phòng Thám Tử Mori',
      subtitle: 'Tầng 2 · Phòng làm việc & Bảng chứng cứ',
      doorX: bx + 3.4,
      doorZ: bz - 8.2,
      outsideYaw: Math.PI,
      theme: 'MORI_AGENCY',
      wallColorHex: 0xe7dec8,
      landmarkId: 'LOC_MORI_AGENCY',
    });
  }

  // =========================================================================
  // LANDMARK 3: QUÁN SUSHI BEIKA IROHA
  // =========================================================================
  {
    const bx = 26;
    const bz = 26;
    const grp = new THREE.Group();
    grp.position.set(bx, 0, bz);

    const timberMat = track(new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.78 }));
    const plasterMat = track(new THREE.MeshStandardMaterial({ color: 0xf1e8d6, roughness: 0.85 }));
    const tileMat = track(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55 }));

    const body = new THREE.Mesh(track(new THREE.BoxGeometry(12, 5.2, 10)), plasterMat);
    body.position.y = 2.6;
    body.castShadow = !isSoftwareGl;
    grp.add(body);

    // Sloped Japanese tiled roof
    const gable = new THREE.Mesh(track(new THREE.ConeGeometry(8.8, 3.2, 4)), tileMat);
    gable.rotation.y = Math.PI / 4;
    gable.position.y = 6.7;
    grp.add(gable);

    // Warm paper lanterns & wooden slats
    for (const lx of [-3.5, 0, 3.5]) {
      const lantern = new THREE.Mesh(
        track(new THREE.SphereGeometry(0.45, 10, 8)),
        track(new THREE.MeshBasicMaterial({ color: 0xfb7185 }))
      );
      lantern.scale.set(0.85, 1.35, 0.85);
      lantern.position.set(lx, 3.1, -5.5);
      grp.add(lantern);

      const beam = new THREE.Mesh(track(new THREE.BoxGeometry(0.35, 3.6, 0.3)), timberMat);
      beam.position.set(lx * 1.15, 1.8, -5.1);
      grp.add(beam);
    }

    const sushiSignTex = track(createSignboardTexture('BEIKA IROHA SUSHI', 'OTORO · SALMON · TAMAGO', '#450a0a', '#fb7185'));
    const sign = new THREE.Mesh(
      track(new THREE.BoxGeometry(8.6, 1.3, 0.25)),
      track(new THREE.MeshBasicMaterial({ map: sushiSignTex }))
    );
    sign.position.set(0, 4.4, -5.15);
    sign.rotation.y = Math.PI;
    grp.add(sign);

    root.add(grp);
    addBoxCollider('SUSHI', bx, bz, 12.6, 10.6);

    createEntrancePad(bx, bz - 7.6, '#f43f5e');
    landmarks.push({
      id: 'LOC_SUSHI_IROHA',
      name: 'Quán Sushi Beika Iroha',
      subtitle: 'Sushi truyền thống & Trà xanh',
      x: bx,
      z: bz,
      doorX: bx,
      doorZ: bz - 7.6,
      color: '#f43f5e',
      actionType: 'LOCATION',
    });
    houses.push({
      id: 'HOUSE_LOC_SUSHI_IROHA',
      name: 'Quán Sushi Beika Iroha',
      subtitle: 'Quầy Hinoki & Phòng ăn Tatami',
      doorX: bx,
      doorZ: bz - 7.6,
      outsideYaw: Math.PI,
      theme: 'SUSHI_IROHA',
      wallColorHex: 0xf1e8d6,
      landmarkId: 'LOC_SUSHI_IROHA',
    });
  }

  // =========================================================================
  // LANDMARK 4: KHÁCH SẠN BEIKA PENTHOUSE (HIỆN TRƯỜNG VỤ ÁN)
  // =========================================================================
  {
    const bx = -26;
    const bz = -26;
    const grp = new THREE.Group();
    grp.position.set(bx, 0, bz);

    const towerMat = track(
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.42, metalness: 0.45 })
    );
    const tower = new THREE.Mesh(track(new THREE.BoxGeometry(15, 28, 15)), towerMat);
    tower.position.y = 14;
    tower.castShadow = !isSoftwareGl;
    grp.add(tower);

    // Penthouse glass crown
    const crown = new THREE.Mesh(track(new THREE.BoxGeometry(13.5, 4.2, 13.5)), glassMat);
    crown.position.y = 30.1;
    grp.add(crown);

    // Police crime tape posts & flashing red/blue patrol warning light
    const tapeMat = track(new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
    const tapeStrip = new THREE.Mesh(track(new THREE.BoxGeometry(12, 0.14, 0.1)), tapeMat);
    tapeStrip.position.set(0, 1.15, 8.2);
    grp.add(tapeStrip);

    const sirenBar = new THREE.Mesh(
      track(new THREE.BoxGeometry(2.4, 0.4, 0.5)),
      track(new THREE.MeshBasicMaterial({ color: 0xef4444 }))
    );
    sirenBar.position.set(0, 4.8, 7.6);
    grp.add(sirenBar);

    const hotelSignTex = track(createSignboardTexture('BEIKA PENTHOUSE', 'HIỆN TRƯỜNG ÁN MẠNG', '#0f172a', '#ef4444'));
    const sign = new THREE.Mesh(
      track(new THREE.BoxGeometry(11, 1.6, 0.25)),
      track(new THREE.MeshBasicMaterial({ map: hotelSignTex }))
    );
    sign.position.set(0, 5.8, 7.65);
    grp.add(sign);

    root.add(grp);
    addBoxCollider('HOTEL', bx, bz, 15.6, 15.6);

    createEntrancePad(bx, bz + 9.8, '#ef4444');
    landmarks.push({
      id: 'LOC_CRIME_SCENE',
      name: 'Khách Sạn Beika Penthouse',
      subtitle: 'Tầng 38 · Hiện trường trọng án',
      x: bx,
      z: bz,
      doorX: bx,
      doorZ: bz + 9.8,
      color: '#ef4444',
      actionType: 'CRIME_SCENE',
    });
  }

  // =========================================================================
  // LANDMARK 5: SỞ CẢNH SÁT METROPOLITAN TOKYO
  // =========================================================================
  {
    const bx = 26;
    const bz = -26;
    const grp = new THREE.Group();
    grp.position.set(bx, 0, bz);

    const stoneMat = track(new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.78 }));
    const civicBody = new THREE.Mesh(track(new THREE.BoxGeometry(16, 12, 13)), stoneMat);
    civicBody.position.y = 6;
    civicBody.castShadow = !isSoftwareGl;
    grp.add(civicBody);

    const glassWall = new THREE.Mesh(track(new THREE.BoxGeometry(13.5, 9, 0.3)), glassMat);
    glassWall.position.set(0, 6.2, 6.55);
    grp.add(glassWall);

    // Police crest emblem
    const emblem = new THREE.Mesh(
      track(new THREE.CylinderGeometry(1.3, 1.3, 0.3, 16)),
      track(new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.85, roughness: 0.25 }))
    );
    emblem.rotation.x = Math.PI / 2;
    emblem.position.set(0, 9.8, 6.75);
    grp.add(emblem);

    const pdSignTex = track(createSignboardTexture('TOKYO POLICE HQ', 'PHÒNG ĐIỀU TRA SỐ 1', '#0f172a', '#38bdf8'));
    const sign = new THREE.Mesh(
      track(new THREE.BoxGeometry(10.5, 1.5, 0.25)),
      track(new THREE.MeshBasicMaterial({ map: pdSignTex }))
    );
    sign.position.set(0, 4.2, 6.75);
    grp.add(sign);

    root.add(grp);
    addBoxCollider('POLICE_HQ', bx, bz, 16.6, 13.6);

    createEntrancePad(bx, bz + 9.2, '#38bdf8');
    landmarks.push({
      id: 'LOC_POLICE_HQ',
      name: 'Sở Cảnh Sát Metropolitan',
      subtitle: 'Phòng điều tra hình sự',
      x: bx,
      z: bz,
      doorX: bx,
      doorZ: bz + 9.2,
      color: '#38bdf8',
      actionType: 'LOCATION',
    });
    houses.push({
      id: 'HOUSE_LOC_POLICE_HQ',
      name: 'Sở Cảnh Sát Metropolitan',
      subtitle: 'Phòng điều tra hình sự số 1',
      doorX: bx,
      doorZ: bz + 9.2,
      outsideYaw: 0,
      theme: 'POLICE_HQ',
      wallColorHex: 0xdbeafe,
      landmarkId: 'LOC_POLICE_HQ',
    });
  }

  // =========================================================================
  // LANDMARK 6: NHÀ TIẾN SĨ AGASA
  // =========================================================================
  {
    const bx = -54;
    const bz = -54;
    const grp = new THREE.Group();
    grp.position.set(bx, 0, bz);

    const stuccoMat = track(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.78 }));
    const domeMat = track(new THREE.MeshStandardMaterial({ color: 0x0d9488, roughness: 0.4, metalness: 0.3 }));

    const base = new THREE.Mesh(track(new THREE.BoxGeometry(12, 5.5, 11)), stuccoMat);
    base.position.y = 2.75;
    base.castShadow = !isSoftwareGl;
    grp.add(base);

    const dome = new THREE.Mesh(
      track(new THREE.SphereGeometry(5.2, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.5)),
      domeMat
    );
    dome.position.y = 5.4;
    grp.add(dome);

    const labSignTex = track(createSignboardTexture('NHÀ TIẾN SĨ AGASA', 'PHÒNG PHÁT MINH & BẢO BỐI', '#134e4a', '#5eead4'));
    const sign = new THREE.Mesh(
      track(new THREE.BoxGeometry(9, 1.3, 0.25)),
      track(new THREE.MeshBasicMaterial({ map: labSignTex }))
    );
    sign.position.set(0, 4.2, 5.65);
    grp.add(sign);

    root.add(grp);
    addBoxCollider('AGASA', bx, bz, 12.6, 11.6);

    createEntrancePad(bx, bz + 8.2, '#2dd4bf');
    landmarks.push({
      id: 'LOC_AGASA_LAB',
      name: 'Nhà Tiến Sĩ Agasa',
      subtitle: 'Phòng phát minh & Pháp y ADN',
      x: bx,
      z: bz,
      doorX: bx,
      doorZ: bz + 8.2,
      color: '#2dd4bf',
      actionType: 'LOCATION',
    });
    houses.push({
      id: 'HOUSE_LOC_AGASA_LAB',
      name: 'Nhà Tiến Sĩ Agasa',
      subtitle: 'Phòng thí nghiệm & Chế tạo bảo bối',
      doorX: bx,
      doorZ: bz + 8.2,
      outsideYaw: 0,
      theme: 'AGASA_LAB',
      wallColorHex: 0xe2e8f0,
      landmarkId: 'LOC_AGASA_LAB',
    });
  }

  // =========================================================================
  // LANDMARK 7: TRƯỜNG ĐUA XE BEIKA CIRCUIT & XƯỞNG ĐỘ BLENDER
  // =========================================================================
  {
    const bx = 54;
    const bz = -54;
    const grp = new THREE.Group();
    grp.position.set(bx, 0, bz);

    const garageBody = new THREE.Mesh(track(new THREE.BoxGeometry(16, 6.2, 12)), darkMetalMat);
    garageBody.position.y = 3.1;
    garageBody.castShadow = !isSoftwareGl;
    grp.add(garageBody);

    const neonTrim = new THREE.Mesh(
      track(new THREE.BoxGeometry(16.4, 0.45, 12.4)),
      track(new THREE.MeshBasicMaterial({ color: 0xf97316 }))
    );
    neonTrim.position.y = 6.2;
    grp.add(neonTrim);

    const raceSignTex = track(createSignboardTexture('BEIKA CIRCUIT', 'ĐUA 3 VÒNG · DRIFT · ĐỘ XE', '#090d16', '#f97316'));
    const sign = new THREE.Mesh(
      track(new THREE.BoxGeometry(12, 2.0, 0.3)),
      track(new THREE.MeshBasicMaterial({ map: raceSignTex }))
    );
    sign.position.set(0, 4.6, 6.2);
    grp.add(sign);

    root.add(grp);
    addBoxCollider('CIRCUIT', bx, bz, 16.6, 12.6);

    createEntrancePad(bx, bz + 8.8, '#f97316');
    landmarks.push({
      id: 'LOC_RACING_CIRCUIT',
      name: 'Trường Đua Xe Beika Circuit',
      subtitle: 'Xưởng độ 3D & Đua xe Drift',
      x: bx,
      z: bz,
      doorX: bx,
      doorZ: bz + 8.8,
      color: '#f97316',
      actionType: 'RACING',
    });
  }

  // =========================================================================
  // LANDMARK 8: THÁP TOKYO (TOKYO TOWER)
  // =========================================================================
  {
    const bx = 54;
    const bz = 54;
    const grp = new THREE.Group();
    grp.position.set(bx, 0, bz);

    const towerRedMat = track(
      new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4, metalness: 0.55 })
    );
    const towerWhiteMat = track(
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4, metalness: 0.4 })
    );

    const baseDeck = new THREE.Mesh(track(new THREE.BoxGeometry(11, 4.5, 11)), darkMetalMat);
    baseDeck.position.y = 2.25;
    grp.add(baseDeck);

    const lowerShaft = new THREE.Mesh(track(new THREE.CylinderGeometry(3.2, 5.6, 22, 4)), towerRedMat);
    lowerShaft.rotation.y = Math.PI / 4;
    lowerShaft.position.y = 15.5;
    lowerShaft.castShadow = !isSoftwareGl;
    grp.add(lowerShaft);

    const obsDeck = new THREE.Mesh(track(new THREE.BoxGeometry(7.2, 3.2, 7.2)), glassMat);
    obsDeck.position.y = 27.5;
    grp.add(obsDeck);

    const upperShaft = new THREE.Mesh(track(new THREE.CylinderGeometry(1.1, 2.8, 22, 4)), towerWhiteMat);
    upperShaft.rotation.y = Math.PI / 4;
    upperShaft.position.y = 40;
    grp.add(upperShaft);

    const topSpire = new THREE.Mesh(track(new THREE.CylinderGeometry(0.18, 0.8, 12, 8)), towerRedMat);
    topSpire.position.y = 57;
    grp.add(topSpire);

    const beacon = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.7, 10, 8)),
      track(new THREE.MeshBasicMaterial({ color: 0xfef08a }))
    );
    beacon.position.y = 63.4;
    grp.add(beacon);

    root.add(grp);
    addBoxCollider('TOKYO_TOWER', bx, bz, 11.6, 11.6);

    createEntrancePad(bx, bz - 8.4, '#22d3ee');
    landmarks.push({
      id: 'LOC_TOKYO_TOWER',
      name: 'Tháp Tokyo',
      subtitle: 'Đài quan sát toàn cảnh thành phố',
      x: bx,
      z: bz,
      doorX: bx,
      doorZ: bz - 8.4,
      color: '#22d3ee',
      actionType: 'LOCATION',
    });
  }

  // =========================================================================
  // LANDMARK 9: GARA ĐỘ XE BEIKA AUTO (West Plaza facing Mori & Main Avenue)
  // =========================================================================
  {
    const bx = -54;
    const bz = 24;
    const grp = new THREE.Group();
    grp.position.set(bx, 0, bz);

    const concreteMat = track(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.78 }));
    const emeraldNeonMat = track(new THREE.MeshBasicMaterial({ color: 0x10b981 }));
    const amberLiftMat = track(new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.35, metalness: 0.6 }));
    const bayGlowMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        emissive: 0x064e3b,
        emissiveIntensity: 0.85,
        roughness: 0.4,
      })
    );

    const mainHall = new THREE.Mesh(track(new THREE.BoxGeometry(14.5, 5.6, 12)), concreteMat);
    mainHall.position.y = 2.8;
    mainHall.castShadow = !isSoftwareGl;
    mainHall.receiveShadow = !isSoftwareGl;
    grp.add(mainHall);

    const roofTrim = new THREE.Mesh(track(new THREE.BoxGeometry(15.2, 0.55, 12.6)), roofMat);
    roofTrim.position.y = 5.85;
    grp.add(roofTrim);

    const neonBand = new THREE.Mesh(track(new THREE.BoxGeometry(15.3, 0.28, 12.7)), emeraldNeonMat);
    neonBand.position.y = 5.45;
    grp.add(neonBand);

    // Open Garage Service Bay facing East (+X toward boulevard)
    const openBay = new THREE.Mesh(track(new THREE.BoxGeometry(0.4, 3.8, 5.2)), bayGlowMat);
    openBay.position.set(7.2, 1.9, -2.2);
    grp.add(openBay);

    // Closed Ribbed Shutter Door (second bay)
    const shutterBay = new THREE.Mesh(track(new THREE.BoxGeometry(0.35, 3.8, 4.4)), darkMetalMat);
    shutterBay.position.set(7.2, 1.9, 3.3);
    grp.add(shutterBay);

    // 2-Post Hydraulic Car Lift Posts framing the open bay entrance
    [-4.3, -0.1].forEach((lz) => {
      const post = new THREE.Mesh(track(new THREE.BoxGeometry(0.35, 3.6, 0.35)), amberLiftMat);
      post.position.set(7.7, 1.8, lz);
      grp.add(post);
    });

    // Stacked Spare Tires outside Garage
    const tireMat = track(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.9 }));
    for (let t = 0; t < 3; t++) {
      const tire = new THREE.Mesh(track(new THREE.TorusGeometry(0.42, 0.16, 8, 16)), tireMat);
      tire.rotation.x = Math.PI / 2;
      tire.position.set(7.9, 0.18 + t * 0.32, 5.2);
      grp.add(tire);
    }

    const garageSignTex = track(createSignboardTexture('BEIKA AUTO GARAGE', 'GARA ĐỘ XE · 21 DÒNG XE', '#022c22', '#34d399'));
    const sign = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.3, 1.7, 10.6)),
      track(new THREE.MeshBasicMaterial({ map: garageSignTex }))
    );
    sign.position.set(7.45, 4.65, 0);
    sign.rotation.y = Math.PI / 2;
    grp.add(sign);

    root.add(grp);
    addBoxCollider('GARAGE_AUTO', bx, bz, 15.6, 12.6);

    createEntrancePad(bx + 9.8, bz, '#10b981');
    landmarks.push({
      id: 'LOC_GARAGE',
      name: 'Gara Độ Xe Beika Auto',
      subtitle: 'Kho 25 dòng xe · Sơn, Bodykit & Động cơ',
      x: bx,
      z: bz,
      doorX: bx + 9.8,
      doorZ: bz,
      color: '#10b981',
      actionType: 'GARAGE',
    });
  }

  // =========================================================================
  // SCENIC BEIKA PARK PLAZA (SW Block)
  // =========================================================================
  {
    const px = -54;
    const pz = 54;
    const fountainBasin = new THREE.Mesh(
      track(new THREE.CylinderGeometry(4.6, 5.0, 0.7, 24)),
      track(new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.6 }))
    );
    fountainBasin.position.set(px, 0.35, pz);
    root.add(fountainBasin);

    const water = new THREE.Mesh(
      track(new THREE.CylinderGeometry(4.1, 4.1, 0.76, 24)),
      track(new THREE.MeshPhysicalMaterial({ color: 0x0ea5e9, roughness: 0.08, clearcoat: 1.0 }))
    );
    water.position.set(px, 0.36, pz);
    root.add(water);
    addBoxCollider('FOUNTAIN', px, pz, 9.6, 9.6);
  }

  // =========================================================================
  // EXPANDED OUTER DISTRICTS (NW Shrine, NE Mall, SE Tokyo Bay Pier, SW Drift Pad)
  // =========================================================================
  // LANDMARK 10: ĐỀN CỔ & RỪNG HOA ANH ĐÀO BEIKA (NW Block)
  {
    const bx = -114;
    const bz = -114;
    const grp = new THREE.Group();
    grp.position.set(bx, 0, bz);

    const vermilionMat = track(new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.48 }));
    const woodMat = track(new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.75 }));
    const shrineBaseMat = track(new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.8 }));

    const terrace = new THREE.Mesh(track(new THREE.BoxGeometry(14, 0.9, 12)), shrineBaseMat);
    terrace.position.y = 0.45;
    grp.add(terrace);

    const hall = new THREE.Mesh(track(new THREE.BoxGeometry(10, 4.6, 8)), woodMat);
    hall.position.y = 3.2;
    hall.castShadow = !isSoftwareGl;
    grp.add(hall);

    const shrineRoof = new THREE.Mesh(track(new THREE.ConeGeometry(8.5, 3.0, 4)), darkMetalMat);
    shrineRoof.rotation.y = Math.PI / 4;
    shrineRoof.position.y = 6.9;
    grp.add(shrineRoof);

    // Vermilion Torii Gate framing entrance
    [-2.4, 2.4].forEach((tx) => {
      const col = new THREE.Mesh(track(new THREE.CylinderGeometry(0.28, 0.34, 5.2, 10)), vermilionMat);
      col.position.set(tx, 2.6, 7.6);
      grp.add(col);
    });
    const lintelTop = new THREE.Mesh(track(new THREE.BoxGeometry(7.2, 0.45, 0.6)), vermilionMat);
    lintelTop.position.set(0, 5.2, 7.6);
    const lintelMid = new THREE.Mesh(track(new THREE.BoxGeometry(5.8, 0.32, 0.45)), vermilionMat);
    lintelMid.position.set(0, 4.2, 7.6);
    grp.add(lintelTop, lintelMid);

    root.add(grp);
    addBoxCollider('SHRINE', bx, bz, 14.4, 12.4);
    createEntrancePad(bx + 9.8, bz + 6.5, '#f472b6');
    landmarks.push({
      id: 'LOC_BEIKA_SHRINE',
      name: 'Đền Cổ & Rừng Anh Đào',
      subtitle: 'Khu Tây Bắc · Điểm hẹn ngắm hoa sakura',
      x: bx,
      z: bz,
      doorX: bx + 9.8,
      doorZ: bz + 6.5,
      color: '#f472b6',
      actionType: 'LOCATION',
    });
  }

  // LANDMARK 11: TRUNG TÂM THƯƠNG MẠI BEIKA SKY MALL (NE Block)
  {
    const bx = 114;
    const bz = -114;
    const grp = new THREE.Group();
    grp.position.set(bx, 0, bz);

    const mallBodyMat = track(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.5 }));
    const mall = new THREE.Mesh(track(new THREE.BoxGeometry(18, 13, 14)), mallBodyMat);
    mall.position.y = 6.5;
    mall.castShadow = !isSoftwareGl;
    grp.add(mall);

    const atrium = new THREE.Mesh(track(new THREE.BoxGeometry(14, 9.5, 0.4)), glassMat);
    atrium.position.set(0, 6.2, 7.1);
    grp.add(atrium);

    const mallSignTex = track(createSignboardTexture('BEIKA SKY MALL', 'MUA SẮM · GIẢI TRÍ · ẨM THỰC', '#1e1b4b', '#c084fc'));
    const sign = new THREE.Mesh(
      track(new THREE.BoxGeometry(12, 2.0, 0.3)),
      track(new THREE.MeshBasicMaterial({ map: mallSignTex }))
    );
    sign.position.set(0, 11.4, 7.25);
    grp.add(sign);

    // Rooftop helipad ring
    const heliPad = new THREE.Mesh(
      track(new THREE.RingGeometry(3.2, 3.8, 24)),
      track(new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide }))
    );
    heliPad.rotation.x = -Math.PI / 2;
    heliPad.position.y = 13.05;
    grp.add(heliPad);

    root.add(grp);
    addBoxCollider('BEIKA_MALL', bx, bz, 18.6, 14.6);
    createEntrancePad(bx - 10.2, bz + 7.5, '#c084fc');
    landmarks.push({
      id: 'LOC_BEIKA_MALL',
      name: 'Beika Sky Mall',
      subtitle: 'Khu Đông Bắc · Trung tâm thương mại lớn',
      x: bx,
      z: bz,
      doorX: bx - 10.2,
      doorZ: bz + 7.5,
      color: '#c084fc',
      actionType: 'LOCATION',
    });
  }

  // LANDMARK 12: BẾN CẢNG VỊNH TOKYO & HẢI ĐĂNG (SE Block)
  {
    const bx = 114;
    const bz = 114;
    const grp = new THREE.Group();
    grp.position.set(bx, 0, bz);

    // Coastal bay water basin next to pier
    const waterGeo = track(new THREE.PlaneGeometry(38, 34));
    const waterMat = track(
      new THREE.MeshPhysicalMaterial({
        color: 0x0284c7,
        roughness: 0.12,
        metalness: 0.25,
        clearcoat: 1.0,
      })
    );
    const water = new THREE.Mesh(waterGeo, waterMat);
    water.rotation.x = -Math.PI / 2;
    water.position.set(4, 0.04, 4);
    grp.add(water);

    // Wooden boardwalk deck
    const deckMat = track(new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.85 }));
    const deck = new THREE.Mesh(track(new THREE.BoxGeometry(16, 0.65, 9)), deckMat);
    deck.position.set(-4, 0.32, -8);
    grp.add(deck);

    // Harbor Lighthouse
    const lhRed = track(new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.45 }));
    const lhWhite = track(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 }));
    const lhBase = new THREE.Mesh(track(new THREE.CylinderGeometry(1.7, 2.2, 8, 12)), lhWhite);
    lhBase.position.set(-10, 4, -8);
    const lhTop = new THREE.Mesh(track(new THREE.CylinderGeometry(1.2, 1.65, 5, 12)), lhRed);
    lhTop.position.set(-10, 10.5, -8);
    const lhLamp = new THREE.Mesh(track(new THREE.SphereGeometry(0.9, 10, 8)), warmWindowMat);
    lhLamp.position.set(-10, 13.8, -8);
    grp.add(lhBase, lhTop, lhLamp);

    // Moored White Yacht silhouette on the water
    const hull = new THREE.Mesh(track(new THREE.BoxGeometry(11, 1.5, 4.2)), lhWhite);
    hull.position.set(6, 0.85, 5);
    const cabin = new THREE.Mesh(track(new THREE.BoxGeometry(5.5, 1.6, 3.0)), glassMat);
    cabin.position.set(5, 2.2, 5);
    grp.add(hull, cabin);

    root.add(grp);
    addBoxCollider('TOKYO_BAY_WATER', bx + 4, bz + 4, 24, 22);
    addBoxCollider('LIGHTHOUSE', bx - 10, bz - 8, 4.6, 4.6);
    createEntrancePad(bx - 12.2, bz - 8, '#0ea5e9');
    landmarks.push({
      id: 'LOC_TOKYO_BAY_PIER',
      name: 'Bến Cảng Vịnh Tokyo',
      subtitle: 'Khu Đông Nam · Hải đăng & Bến du thuyền',
      x: bx,
      z: bz,
      doorX: bx - 12.2,
      doorZ: bz - 8,
      color: '#0ea5e9',
      actionType: 'LOCATION',
    });
  }

  // SW OUTER ZONE: BÃI TẬP DRIFT NGOẠI Ô (-112, 112) - Wide Open Asphalt Skidpad!
  {
    const px = -112;
    const pz = 112;
    const padGeo = track(new THREE.PlaneGeometry(42, 42));
    const padMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        roughness: 0.72,
        metalness: 0.1,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );
    const pad = new THREE.Mesh(padGeo, padMat);
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(px, 0.04, pz);
    root.add(pad);

    const driftRing = new THREE.Mesh(
      track(new THREE.RingGeometry(11.5, 12.4, 36)),
      track(new THREE.MeshBasicMaterial({ color: 0xf97316, side: THREE.DoubleSide }))
    );
    driftRing.rotation.x = -Math.PI / 2;
    driftRing.position.set(px, 0.06, pz);
    root.add(driftRing);

    const coneGeo = track(new THREE.ConeGeometry(0.42, 1.05, 8));
    const coneMat = track(new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.5 }));
    for (let c = 0; c < 8; c++) {
      const ang = (c / 8) * Math.PI * 2;
      const cone = new THREE.Mesh(coneGeo, coneMat);
      cone.position.set(px + Math.cos(ang) * 18.5, 0.52, pz + Math.sin(ang) * 18.5);
      root.add(cone);
    }
  }

  // =========================================================================
  // LANDMARK 13: BIỆT THỰ GIA ĐÌNH KUDO (NHÀ SHINICHI KUDO - SE Inner Block)
  // =========================================================================
  {
    const bx = 24;
    const bz = 52;
    const grp = new THREE.Group();
    grp.position.set(bx, 0, bz);

    const kudoWallMat = track(
      new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.78, metalness: 0.04 })
    );
    const kudoRoofMat = track(
      new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.45, metalness: 0.18 })
    );
    const kudoTrimMat = track(
      new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.72 })
    );

    const stoneBase = new THREE.Mesh(track(new THREE.BoxGeometry(14.6, 0.7, 12.6)), roofMat);
    stoneBase.position.y = 0.35;
    grp.add(stoneBase);

    const mainWing = new THREE.Mesh(track(new THREE.BoxGeometry(13.6, 6.2, 11.4)), kudoWallMat);
    mainWing.position.y = 3.8;
    mainWing.castShadow = !isSoftwareGl;
    mainWing.receiveShadow = !isSoftwareGl;
    grp.add(mainWing);

    const mainRoof = new THREE.Mesh(track(new THREE.ConeGeometry(9.8, 3.6, 4)), kudoRoofMat);
    mainRoof.rotation.y = Math.PI / 4;
    mainRoof.scale.set(1.15, 1, 0.96);
    mainRoof.position.y = 8.6;
    mainRoof.castShadow = !isSoftwareGl;
    grp.add(mainRoof);

    // Corner Library Turret & Cone Roof
    const turret = new THREE.Mesh(track(new THREE.CylinderGeometry(2.6, 2.8, 8.2, 10)), kudoWallMat);
    turret.position.set(-5.6, 4.1, -4.4);
    turret.castShadow = !isSoftwareGl;
    grp.add(turret);

    const turretRoof = new THREE.Mesh(track(new THREE.ConeGeometry(3.2, 3.4, 10)), kudoRoofMat);
    turretRoof.position.set(-5.6, 9.8, -4.4);
    grp.add(turretRoof);

    // Front Porch & Warm Lit Library Windows facing North (-Z toward alley/block)
    const porchDoor = new THREE.Mesh(track(new THREE.BoxGeometry(2.2, 3.0, 0.3)), kudoTrimMat);
    porchDoor.position.set(1.2, 1.85, -5.75);
    grp.add(porchDoor);

    for (const wx of [-2.4, 4.4]) {
      const winDown = new THREE.Mesh(track(new THREE.BoxGeometry(2.1, 2.0, 0.2)), warmWindowMat);
      winDown.position.set(wx, 2.4, -5.74);
      const winUp = new THREE.Mesh(track(new THREE.BoxGeometry(2.0, 1.8, 0.2)), warmWindowMat);
      winUp.position.set(wx, 5.2, -5.74);
      grp.add(winDown, winUp);
    }

    const kudoSignTex = track(
      createSignboardTexture('BIỆT THỰ KUDO', 'THƯ VIỆN TRINH THÁM · SHINICHI', '#172554', '#93c5fd')
    );
    const sign = new THREE.Mesh(
      track(new THREE.BoxGeometry(8.8, 1.35, 0.25)),
      track(new THREE.MeshBasicMaterial({ map: kudoSignTex }))
    );
    sign.position.set(1.0, 4.0, -5.92);
    sign.rotation.y = Math.PI;
    grp.add(sign);

    root.add(grp);
    addBoxCollider('KUDO_MANSION', bx, bz, 15.2, 13.0);

    createEntrancePad(bx + 1.0, bz - 8.6, '#60a5fa');
    landmarks.push({
      id: 'LOC_KUDO_MANSION',
      name: 'Biệt Thự Gia Đình Kudo',
      subtitle: 'Nhà Shinichi · Thư viện trinh thám',
      x: bx,
      z: bz,
      doorX: bx + 1.0,
      doorZ: bz - 8.6,
      color: '#60a5fa',
      actionType: 'LOCATION',
    });
    houses.push({
      id: 'HOUSE_LOC_KUDO_MANSION',
      name: 'Biệt Thự Gia Đình Kudo',
      subtitle: 'Thư viện trinh thám & Phòng khách Shinichi',
      doorX: bx + 1.0,
      doorZ: bz - 8.6,
      outsideYaw: Math.PI,
      theme: 'KUDO_MANSION',
      wallColorHex: 0xe7dec8,
      landmarkId: 'LOC_KUDO_MANSION',
    });
  }

  // =========================================================================
  // LANDMARK 14: CỬA HÀNG JOLLIBEE PHỐ BEIKA (NW Inner Boulevard Block)
  // =========================================================================
  {
    const bx = -54;
    const bz = -24;
    const grp = new THREE.Group();
    grp.position.set(bx, 0, bz);

    const jRedMat = track(new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.48 }));
    const jCreamMat = track(new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.72 }));
    const jYellowMat = track(new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.42 }));

    const dinerBody = new THREE.Mesh(track(new THREE.BoxGeometry(13, 5.2, 10.6)), jCreamMat);
    dinerBody.position.y = 2.6;
    dinerBody.castShadow = !isSoftwareGl;
    dinerBody.receiveShadow = !isSoftwareGl;
    grp.add(dinerBody);

    const redRoofBand = new THREE.Mesh(track(new THREE.BoxGeometry(13.6, 1.35, 11.2)), jRedMat);
    redRoofBand.position.y = 5.65;
    grp.add(redRoofBand);

    const goldStripe = new THREE.Mesh(track(new THREE.BoxGeometry(13.8, 0.35, 11.4)), jYellowMat);
    goldStripe.position.y = 4.95;
    grp.add(goldStripe);

    // Front Awning & Illuminated Glass Windows facing South (+Z toward Central Boulevard)
    const canopy = new THREE.Mesh(track(new THREE.BoxGeometry(9.6, 0.36, 2.1)), jRedMat);
    canopy.position.set(0, 3.35, 6.2);
    canopy.rotation.x = -0.18;
    grp.add(canopy);

    for (const wx of [-3.8, 0, 3.8]) {
      const win = new THREE.Mesh(track(new THREE.BoxGeometry(2.8, 2.2, 0.2)), warmWindowMat);
      win.position.set(wx, 1.85, 5.32);
      grp.add(win);
    }

    // Iconic Rooftop Jollibee Crest Emblem
    const mascotHead = new THREE.Mesh(track(new THREE.SphereGeometry(1.1, 14, 12)), jYellowMat);
    mascotHead.position.set(0, 7.25, 2.8);
    const mascotCap = new THREE.Mesh(track(new THREE.CylinderGeometry(0.95, 1.05, 0.6, 14)), jRedMat);
    mascotCap.position.set(0, 8.15, 2.8);
    grp.add(mascotHead, mascotCap);

    const jbSignTex = track(
      createSignboardTexture('JOLLIBEE BEIKA', 'CHICKENJOY · MỲ Ý · KEM', '#991b1b', '#facc15')
    );
    const sign = new THREE.Mesh(
      track(new THREE.BoxGeometry(9.4, 1.45, 0.28)),
      track(new THREE.MeshBasicMaterial({ map: jbSignTex }))
    );
    sign.position.set(0, 4.5, 5.52);
    grp.add(sign);

    root.add(grp);
    addBoxCollider('JOLLIBEE_BEIKA', bx, bz, 13.6, 11.4);

    createEntrancePad(bx, bz + 7.8, '#facc15');
    landmarks.push({
      id: 'LOC_JOLLIBEE',
      name: 'Jollibee Phố Beika',
      subtitle: 'Gà Rán Chickenjoy · Mỳ Ý & Kem',
      x: bx,
      z: bz,
      doorX: bx,
      doorZ: bz + 7.8,
      color: '#facc15',
      actionType: 'LOCATION',
    });
    houses.push({
      id: 'HOUSE_LOC_JOLLIBEE',
      name: 'Cửa Hàng Jollibee Phố Beika',
      subtitle: 'Quầy Gà Rán Chickenjoy & Bàn Ăn',
      doorX: bx,
      doorZ: bz + 7.8,
      outsideYaw: 0,
      theme: 'JOLLIBEE_DINER',
      wallColorHex: 0xfef3c7,
      landmarkId: 'LOC_JOLLIBEE',
    });
  }

  // =========================================================================
  // LANDMARK 15: CỬA HÀNG ĐỒ CHƠI BEIKA TOY KINGDOM (North Ring Block)
  // =========================================================================
  {
    const bx = -54;
    const bz = -90;
    const grp = new THREE.Group();
    grp.position.set(bx, 0, bz);

    const toyCreamMat = track(new THREE.MeshStandardMaterial({ color: 0xfef9c3, roughness: 0.72 }));
    const toySkyMat = track(new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.45 }));
    const toyCoralMat = track(new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.45 }));
    const toyGoldMat = track(new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35, metalness: 0.2 }));
    const toyMintMat = track(new THREE.MeshStandardMaterial({ color: 0x34d399, roughness: 0.45 }));

    const shopBody = new THREE.Mesh(track(new THREE.BoxGeometry(13.2, 5.4, 10.2)), toyCreamMat);
    shopBody.position.y = 2.7;
    shopBody.castShadow = !isSoftwareGl;
    shopBody.receiveShadow = !isSoftwareGl;
    grp.add(shopBody);

    // Colorful Toy-Block Roof Fascia
    const roofBand = new THREE.Mesh(track(new THREE.BoxGeometry(13.8, 1.2, 10.8)), toySkyMat);
    roofBand.position.y = 5.85;
    grp.add(roofBand);

    const blockColors = [toyCoralMat, toyGoldMat, toyMintMat, toySkyMat];
    for (let i = 0; i < 6; i++) {
      const stud = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.55, 0.55, 0.4, 12)),
        blockColors[i % blockColors.length]
      );
      stud.position.set(-5.0 + i * 2.0, 6.62, 3.8);
      grp.add(stud);
    }

    // Front Awning & Display Showcase Windows facing South (+Z toward North Ring Road)
    const awning = new THREE.Mesh(track(new THREE.BoxGeometry(10.2, 0.34, 2.0)), toyCoralMat);
    awning.position.set(0, 3.45, 5.95);
    awning.rotation.x = -0.18;
    grp.add(awning);

    for (const wx of [-3.9, 0, 3.9]) {
      const win = new THREE.Mesh(track(new THREE.BoxGeometry(2.9, 2.3, 0.2)), warmWindowMat);
      win.position.set(wx, 1.9, 5.12);
      grp.add(win);
    }

    // Giant Rooftop Toy Cube & Golden Star Emblem
    const toyCube = new THREE.Mesh(track(new THREE.BoxGeometry(2.2, 2.2, 2.2)), toyCoralMat);
    toyCube.position.set(0, 7.55, 1.4);
    toyCube.rotation.y = Math.PI / 6;
    const toyStar = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.95, 0)), toyGoldMat);
    toyStar.position.set(0, 9.35, 1.4);
    grp.add(toyCube, toyStar);

    const toySignTex = track(
      createSignboardTexture('BEIKA TOY KINGDOM', 'ĐỒ CHƠI · MINI 4WD · GACHA', '#1e3a8a', '#fde047')
    );
    const sign = new THREE.Mesh(
      track(new THREE.BoxGeometry(10.2, 1.45, 0.28)),
      track(new THREE.MeshBasicMaterial({ map: toySignTex }))
    );
    sign.position.set(0, 4.65, 5.32);
    grp.add(sign);

    root.add(grp);
    addBoxCollider('TOY_STORE', bx, bz, 13.6, 10.6);

    createEntrancePad(bx, bz + 7.6, '#38bdf8');
    landmarks.push({
      id: 'LOC_TOY_STORE',
      name: 'Cửa Hàng Đồ Chơi Beika Toy Kingdom',
      subtitle: 'Mô hình Xe Mini 4WD · Lego & Gacha',
      x: bx,
      z: bz,
      doorX: bx,
      doorZ: bz + 7.6,
      color: '#38bdf8',
      actionType: 'LOCATION',
    });
    houses.push({
      id: 'HOUSE_LOC_TOY_STORE',
      name: 'Beika Toy Kingdom (Nội Thất 3D)',
      subtitle: 'Đường đua Mini 4WD, Kệ Đồ Chơi & Máy Gacha',
      doorX: bx,
      doorZ: bz + 7.6,
      outsideYaw: 0,
      theme: 'TOY_SHOP',
      wallColorHex: 0xfef9c3,
      landmarkId: 'LOC_TOY_STORE',
    });
  }

  // =========================================================================
  // RESIDENTIAL HOUSES, TOWNHOUSES & APARTMENT NEIGHBORHOODS (Shared Geometry)
  // =========================================================================
  const unitBoxGeo = track(new THREE.BoxGeometry(1, 1, 1));
  const unitRoofGeo = track(new THREE.ConeGeometry(0.75, 1, 4));
  const housePlinthMat = track(new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.88 }));
  const houseTimberMat = track(new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.78 }));
  const houseHedgeMat = track(new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.88 }));
  const houseDoorMatGlow = track(
    new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.75, side: THREE.DoubleSide })
  );
  const houseWallColorHex = [0xf1e8d6, 0xd6c3a5, 0xcbd5e1, 0xbc8c6c, 0xe2e8f0];
  const houseWallMats = houseWallColorHex.map((hex) =>
    track(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.82 }))
  );
  const houseRoofMats = [
    track(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.48, metalness: 0.14 })), // Charcoal tile
    track(new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.52, metalness: 0.08 })), // Terracotta tile
    track(new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.46, metalness: 0.16 })), // Indigo ceramic
    track(new THREE.MeshStandardMaterial({ color: 0x14532d, roughness: 0.54, metalness: 0.08 })), // Mossy green tile
  ];
  const familyHouseNames = [
    'Nhà Gia Đình Tanaka',
    'Nhà Gia Đình Suzuki',
    'Nhà Cô Kobayashi',
    'Nhà Bác Takahashi',
    'Nhà Gia Đình Watanabe',
    'Nhà Thầy Giáo Ito',
    'Nhà Gia Đình Nakamura',
    'Nhà Gia Đình Yamamoto',
    'Nhà Phố Teitan',
    'Nhà Vườn Beika',
  ];

  // Multi-part Japanese House (7–10 parts: plinth, body, upper setback, pitched tiled roof, porch, door, windows, garden hedge)
  const addResidentialHouse = (
    hx: number,
    hz: number,
    w: number,
    d: number,
    stories: 1 | 2,
    rotY: number,
    wallIdx: number,
    roofIdx: number,
    idTag: string
  ) => {
    const grp = new THREE.Group();
    grp.position.set(hx, 0, hz);
    grp.rotation.y = rotY;

    const wallMat = houseWallMats[wallIdx % houseWallMats.length];
    const roofMat = houseRoofMats[roofIdx % houseRoofMats.length];
    const floorH = stories === 2 ? 5.6 : 3.4;

    // 1. Stone foundation plinth
    const plinth = new THREE.Mesh(unitBoxGeo, housePlinthMat);
    plinth.scale.set(w + 0.5, 0.45, d + 0.5);
    plinth.position.y = 0.225;
    grp.add(plinth);

    // 2. Main house body
    const body = new THREE.Mesh(unitBoxGeo, wallMat);
    body.scale.set(w, floorH, d);
    body.position.y = 0.45 + floorH * 0.5;
    body.castShadow = !isSoftwareGl;
    body.receiveShadow = !isSoftwareGl;
    grp.add(body);

    // 3. Overhanging pitched Japanese tiled roof + trim fascia
    const eave = new THREE.Mesh(unitBoxGeo, darkMetalMat);
    eave.scale.set(w + 0.9, 0.28, d + 0.9);
    eave.position.y = 0.45 + floorH + 0.12;
    grp.add(eave);

    const roof = new THREE.Mesh(unitRoofGeo, roofMat);
    const roofH = stories === 2 ? 2.5 : 2.1;
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(w + 1.15, roofH, d + 1.15);
    roof.position.y = 0.45 + floorH + 0.25 + roofH * 0.5;
    roof.castShadow = !isSoftwareGl;
    grp.add(roof);

    // 4. Wooden genkan front door + porch canopy (facing +Z in local coords)
    const canopy = new THREE.Mesh(unitBoxGeo, roofMat);
    canopy.scale.set(2.8, 0.22, 1.3);
    canopy.position.set(-w * 0.2, 2.75, d * 0.5 + 0.55);
    grp.add(canopy);

    const door = new THREE.Mesh(unitBoxGeo, houseTimberMat);
    door.scale.set(1.4, 2.2, 0.16);
    door.position.set(-w * 0.2, 1.55, d * 0.5 + 0.04);
    grp.add(door);

    // 5. Warm glowing windows (ground + upper floor)
    const win1 = new THREE.Mesh(unitBoxGeo, warmWindowMat);
    win1.scale.set(w * 0.32, 1.35, 0.14);
    win1.position.set(w * 0.2, 1.9, d * 0.5 + 0.04);
    grp.add(win1);

    if (stories === 2) {
      const winUpL = new THREE.Mesh(unitBoxGeo, warmWindowMat);
      winUpL.scale.set(w * 0.28, 1.25, 0.14);
      winUpL.position.set(-w * 0.22, 4.45, d * 0.5 + 0.04);
      const winUpR = new THREE.Mesh(unitBoxGeo, warmWindowMat);
      winUpR.scale.set(w * 0.28, 1.25, 0.14);
      winUpR.position.set(w * 0.22, 4.45, d * 0.5 + 0.04);
      const balcony = new THREE.Mesh(unitBoxGeo, darkMetalMat);
      balcony.scale.set(w * 0.44, 0.65, 0.9);
      balcony.position.set(w * 0.2, 3.65, d * 0.5 + 0.42);
      grp.add(winUpL, winUpR, balcony);
    }

    // 6. Low courtyard hedge flanking entrance + welcoming doorstep mat
    const hedge = new THREE.Mesh(unitBoxGeo, houseHedgeMat);
    hedge.scale.set(w * 0.46, 0.75, 0.65);
    hedge.position.set(w * 0.24, 0.38, d * 0.5 + 0.9);
    grp.add(hedge);

    const doorStep = new THREE.Mesh(unitBoxGeo, houseDoorMatGlow);
    doorStep.scale.set(1.5, 0.04, 0.95);
    doorStep.position.set(-w * 0.2, 0.035, d * 0.5 + 1.35);
    grp.add(doorStep);

    root.add(grp);
    const rotated = Math.abs(Math.sin(rotY)) > 0.7;
    addBoxCollider(
      idTag,
      hx,
      hz,
      (rotated ? d : w) + 0.9,
      (rotated ? w : d) + 0.9
    );

    const lx = -w * 0.2;
    const lz = d * 0.5 + 1.95;
    const doorWorldX = hx + lx * Math.cos(rotY) + lz * Math.sin(rotY);
    const doorWorldZ = hz - lx * Math.sin(rotY) + lz * Math.cos(rotY);
    const numIdx = parseInt(idTag.replace(/\D+/g, ''), 10) || 0;
    const baseName = familyHouseNames[numIdx % familyHouseNames.length];
    houses.push({
      id: idTag,
      name: `${baseName} #${numIdx + 1}`,
      subtitle: stories === 2 ? 'Nhà 2 tầng · Phòng khách & Tatami' : 'Nhà trệt Nhật Bản · Ấm cúng',
      doorX: doorWorldX,
      doorZ: doorWorldZ,
      outsideYaw: rotY,
      theme: stories === 2 ? 'JAPANESE_HOUSE_2F' : 'JAPANESE_HOUSE_1F',
      wallColorHex: houseWallColorHex[wallIdx % houseWallColorHex.length],
    });
  };

  // Multi-part Apartment / Commercial Townhouse Building (for main 8 outer corridor hubs)
  const addApartmentBuilding = (
    bx: number,
    bz: number,
    w: number,
    h: number,
    d: number,
    rotY: number,
    wallIdx: number,
    idTag: string
  ) => {
    const grp = new THREE.Group();
    grp.position.set(bx, 0, bz);
    grp.rotation.y = rotY;

    const facadeMat = houseWallMats[wallIdx % houseWallMats.length];
    const shopAwningMat = houseRoofMats[(wallIdx + 1) % houseRoofMats.length];

    const body = new THREE.Mesh(unitBoxGeo, facadeMat);
    body.scale.set(w, h, d);
    body.position.y = h * 0.5;
    body.castShadow = !isSoftwareGl;
    body.receiveShadow = !isSoftwareGl;
    grp.add(body);

    // Rooftop cornice + penthouse stair box
    const cornice = new THREE.Mesh(unitBoxGeo, roofMat);
    cornice.scale.set(w + 0.6, 0.55, d + 0.6);
    cornice.position.y = h + 0.25;
    const pentBox = new THREE.Mesh(unitBoxGeo, darkMetalMat);
    pentBox.scale.set(w * 0.38, 2.2, d * 0.38);
    pentBox.position.set(-w * 0.15, h + 1.5, -d * 0.15);
    grp.add(cornice, pentBox);

    // Ground storefront canopy + lit window strips on upper floors
    const awning = new THREE.Mesh(unitBoxGeo, shopAwningMat);
    awning.scale.set(w * 0.84, 0.42, 1.6);
    awning.position.set(0, 3.2, d * 0.5 + 0.75);
    grp.add(awning);

    const floors = Math.max(2, Math.floor((h - 3) / 3.2));
    for (let f = 0; f < floors; f++) {
      const wy = 4.6 + f * 3.1;
      const winBand = new THREE.Mesh(unitBoxGeo, f % 2 === 0 ? warmWindowMat : glassMat);
      winBand.scale.set(w * 0.74, 1.35, 0.16);
      winBand.position.set(0, wy, d * 0.5 + 0.04);
      const winBack = new THREE.Mesh(unitBoxGeo, f % 2 === 1 ? warmWindowMat : glassMat);
      winBack.scale.set(w * 0.74, 1.35, 0.16);
      winBack.position.set(0, wy, -d * 0.5 - 0.04);
      grp.add(winBand, winBack);
    }

    root.add(grp);
    const rotated = Math.abs(Math.sin(rotY)) > 0.7;
    addBoxCollider(idTag, bx, bz, (rotated ? d : w) + 0.8, (rotated ? w : d) + 0.8);
  };

  // 1) Upgrade the 8 Outer Corridor Blocks into Multi-Story Apartments & Townhouses
  const outerApartments: Array<[number, number, number, number, number, number, number]> = [
    [-112, -40, 12, 14, 11, Math.PI / 2, 0],
    [-112, 42, 13, 17, 11, Math.PI / 2, 2],
    [112, -40, 13, 19, 11, -Math.PI / 2, 1],
    [112, 42, 12, 15, 11, -Math.PI / 2, 4],
    [-40, -112, 13, 13, 11, 0, 3],
    [40, -112, 13, 18, 11, 0, 0],
    [-40, 112, 13, 14, 11, Math.PI, 2],
    [40, 112, 12, 16, 11, Math.PI, 1],
  ];
  outerApartments.forEach(([bx, bz, bw, bh, bd, rotY, wIdx], idx) => {
    addApartmentBuilding(bx, bz, bw, bh, bd, rotY, wIdx, `APT_BLK_${idx}`);
  });

  // 2) Inner & Mid-City Japanese Townhouses + Outer Neighborhood Villages (32 Houses)
  const neighborhoodHouses: Array<[number, number, number, number, 1 | 2, number, number, number]> = [
    // Inner Beika Residential Infill (clear of roads & existing landmarks)
    [-26, -54, 10, 8.5, 2, 0, 0, 1],        // Near Agasa Lab
    [52, -24, 10.5, 8.5, 2, -Math.PI / 2, 4, 2], // Near Police HQ / Racing
    [-24, 54, 10, 8.5, 2, Math.PI, 1, 0],    // Across from Park & Kudo Mansion
    [54, 24, 9.5, 8.2, 1, -Math.PI / 2, 3, 3],   // Cozy house near Sushi & Tower

    // NW Teitan Suburb (clear of Shrine & Ran at -100.5,-108)
    [-90, -86, 8.8, 7.6, 2, Math.PI / 2, 0, 0],
    [-124, -84, 8.8, 7.6, 1, Math.PI, 3, 1],
    [-90, -24, 9.0, 7.8, 2, Math.PI / 2, 2, 2],
    [-90, -58, 8.6, 7.4, 2, Math.PI / 2, 1, 3],
    [-124, -56, 8.6, 7.6, 1, 0, 4, 0],

    // NE Beika Hills Neighborhood (near Beika Sky Mall)
    [22, -92, 9.2, 7.8, 2, 0, 4, 2],
    [54, -92, 9.0, 7.8, 2, 0, 0, 1],
    [54, -122, 8.8, 7.6, 2, Math.PI, 2, 0],
    [90, -24, 8.8, 7.6, 2, -Math.PI / 2, 1, 3],
    [90, -58, 9.0, 7.8, 2, -Math.PI / 2, 3, 1],
    [124, -56, 8.6, 7.4, 1, Math.PI, 0, 2],

    // SE Bayfront Residential Quarter (near Tokyo Bay Pier)
    [22, 92, 9.2, 7.8, 2, Math.PI, 1, 2],
    [56, 92, 9.0, 7.8, 2, Math.PI, 4, 0],
    [56, 122, 8.8, 7.6, 1, 0, 3, 3],
    [90, 24, 8.8, 7.6, 2, -Math.PI / 2, 0, 1],
    [90, 58, 9.0, 7.8, 2, -Math.PI / 2, 2, 2],
    [124, 54, 8.6, 7.4, 2, 0, 4, 0],

    // SW Garden Homes (carefully keeping SW Drift Pad -134..-90 / 90..134 completely clear!)
    [-22, 92, 9.0, 7.8, 2, Math.PI, 0, 1],
    [-58, 92, 9.2, 7.8, 2, Math.PI, 3, 3],
    [-58, 122, 8.8, 7.6, 1, 0, 1, 0],
    [-90, 24, 8.8, 7.6, 2, Math.PI / 2, 4, 2],
    [-90, 58, 9.0, 7.8, 2, Math.PI / 2, 2, 1],
    [-124, 24, 8.6, 7.4, 1, Math.PI, 0, 3],

    // Outer Expressway Suburban Homes (±160 perimeter facing inward toward ±142 road)
    [-160, -116, 9.4, 8.2, 2, Math.PI / 2, 0, 1],
    [-160, -45, 9.4, 8.2, 2, Math.PI / 2, 3, 0],
    [-160, 45, 9.4, 8.2, 1, Math.PI / 2, 4, 3],
    [-160, 116, 9.4, 8.2, 2, Math.PI / 2, 1, 2],
    [160, -116, 9.4, 8.2, 2, -Math.PI / 2, 2, 2],
    [160, -45, 9.4, 8.2, 2, -Math.PI / 2, 0, 1],
    [160, 45, 9.4, 8.2, 2, -Math.PI / 2, 4, 0],
    [160, 116, 9.4, 8.2, 1, -Math.PI / 2, 3, 3],
    [-116, -160, 9.4, 8.2, 2, 0, 1, 1],
    [45, -160, 9.4, 8.2, 2, 0, 4, 2],
    [-45, 160, 9.4, 8.2, 2, Math.PI, 0, 3],
    [116, 160, 9.4, 8.2, 2, Math.PI, 2, 1],
  ];
  neighborhoodHouses.forEach(([hx, hz, hw, hd, st, rotY, wIdx, rIdx], idx) => {
    addResidentialHouse(hx, hz, hw, hd, st, rotY, wIdx, rIdx, `BEIKA_HOUSE_${idx}`);
  });

  // =========================================================================
  // INSTANCED TREES, STREET LAMPS & OUTER TOKYO SKYLINE (Low Draw Calls!)
  // =========================================================================
  const treeCoords: Array<[number, number]> = [
    [-40, -14], [-40, 14], [40, -14], [40, 14],
    [-14, -40], [14, -40], [-14, 40], [14, 40],
    [-64, 42], [-44, 42], [-64, 66], [-44, 66],
    [40, 40], [65, 38], [-64, -38], [64, -38],
    [-128, -96], [-128, -128], [-96, -128], [-98, -92],
    [-100, -14], [-100, 14], [100, -14], [100, 14],
    [-14, -100], [14, -100], [-14, 100], [14, 100],
    [94, 92], [128, -94], [-130, 88], [94, -92],
  ];
  const trunkGeo = track(new THREE.CylinderGeometry(0.24, 0.36, 2.8, 8));
  const trunkMat = track(new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.9 }));
  const foliageGeo = track(new THREE.DodecahedronGeometry(2.05, 1));
  const foliageMat = track(new THREE.MeshStandardMaterial({ roughness: 0.8 }));

  const trunksInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCoords.length);
  const crownsInst = new THREE.InstancedMesh(foliageGeo, foliageMat, treeCoords.length);
  const dummy = new THREE.Object3D();
  const cTmp = new THREE.Color();

  treeCoords.forEach(([tx, tz], i) => {
    const s = 0.88 + (i % 4) * 0.1;
    dummy.position.set(tx, 1.4 * s, tz);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    trunksInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tx, 3.6 * s, tz);
    dummy.scale.set(s, s * 0.95, s);
    dummy.updateMatrix();
    crownsInst.setMatrixAt(i, dummy.matrix);

    // Alternate cherry blossom sakura & lush park green
    cTmp.setHex(i % 3 === 0 || (tx < -85 && tz < -85) ? 0xf9a8d4 : i % 2 === 0 ? 0x15803d : 0x166534);
    crownsInst.setColorAt(i, cTmp);
  });
  trunksInst.instanceMatrix.needsUpdate = true;
  crownsInst.instanceMatrix.needsUpdate = true;
  if (crownsInst.instanceColor) crownsInst.instanceColor.needsUpdate = true;
  trunksInst.computeBoundingSphere();
  crownsInst.computeBoundingSphere();
  root.add(trunksInst, crownsInst);

  // Street Lamps along inner and outer boulevards
  const lampPos: Array<[number, number]> = [];
  for (let d = -132; d <= 132; d += 33) {
    if (Math.abs(d) > 10) {
      lampPos.push([7.8, d], [-7.8, d], [d, 7.8], [d, -7.8]);
    }
  }
  const poleGeo = track(new THREE.CylinderGeometry(0.12, 0.18, 6.2, 8));
  const bulbGeo = track(new THREE.BoxGeometry(0.9, 0.25, 0.45));
  const bulbMat = track(new THREE.MeshBasicMaterial({ color: 0xfef08a }));
  const polesInst = new THREE.InstancedMesh(poleGeo, darkMetalMat, lampPos.length);
  const bulbsInst = new THREE.InstancedMesh(bulbGeo, bulbMat, lampPos.length);

  lampPos.forEach(([lx, lz], i) => {
    dummy.position.set(lx, 3.1, lz);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    polesInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(lx, 6.25, lz);
    dummy.updateMatrix();
    bulbsInst.setMatrixAt(i, dummy.matrix);
  });
  polesInst.instanceMatrix.needsUpdate = true;
  bulbsInst.instanceMatrix.needsUpdate = true;
  polesInst.computeBoundingSphere();
  bulbsInst.computeBoundingSphere();
  root.add(polesInst, bulbsInst);

  // Outer Horizon Tokyo Skyline Blocks (keep southern ocean view open!)
  const skyGeo = track(new THREE.BoxGeometry(1, 1, 1));
  const skyMat = track(new THREE.MeshStandardMaterial({ roughness: 0.6, metalness: 0.2 }));
  const skyCount = 56;
  const skyInst = new THREE.InstancedMesh(skyGeo, skyMat, skyCount);
  let placedSky = 0;
  for (let i = 0; i < skyCount; i++) {
    const ang = (i / skyCount) * Math.PI * 2;
    const dist = 205 + (i % 5) * 18;
    const sx = Math.cos(ang) * dist;
    const sz = Math.sin(ang) * dist;
    if (
      (sz > 140 && Math.abs(sx) < 195) ||
      (sz < -140 && Math.abs(sx) < 205)
    ) {
      // Push southern beach & northern mountain towers out of sight so horizons open cleanly
      dummy.position.set(sx, -200, sz + (sz > 0 ? 350 : -350));
      dummy.scale.set(0.01, 0.01, 0.01);
      dummy.updateMatrix();
      skyInst.setMatrixAt(placedSky++, dummy.matrix);
      continue;
    }
    const w = 14 + (i % 4) * 6;
    const h = 28 + ((i * 19) % 66);
    const d = 14 + ((i + 2) % 3) * 6;
    dummy.position.set(sx, h * 0.5, sz);
    dummy.scale.set(w, h, d);
    dummy.updateMatrix();
    skyInst.setMatrixAt(placedSky++, dummy.matrix);
    cTmp.setHex(i % 2 === 0 ? 0x1e293b : 0x263246);
    skyInst.setColorAt(i, cTmp);
  }
  skyInst.instanceMatrix.needsUpdate = true;
  if (skyInst.instanceColor) skyInst.instanceColor.needsUpdate = true;
  skyInst.computeBoundingSphere();
  root.add(skyInst);

  const festival = buildBeikaFestivalDistrict(maxAniso, isSoftwareGl);
  root.add(festival.root);
  colliders.push(...festival.colliders);
  landmarks.push(festival.landmark);
  disposables.push(festival);

  const beachAndSports = buildBeikaBeachAndSports(maxAniso, isSoftwareGl);
  root.add(beachAndSports.root);
  colliders.push(...beachAndSports.colliders);
  landmarks.push(...beachAndSports.landmarks);
  houses.push(...beachAndSports.houses);
  disposables.push(beachAndSports);

  const offroadMountain = buildBeikaOffroadMountain(maxAniso, isSoftwareGl);
  root.add(offroadMountain.root);
  colliders.push(...offroadMountain.colliders);
  landmarks.push(offroadMountain.landmark);
  disposables.push(offroadMountain);

  const update = (elapsed: number) => {
    const pulse = 1 + 0.08 * Math.sin(elapsed * 3.5);
    for (const r of beaconRings) {
      r.scale.set(pulse, pulse, 1);
    }
    festival.update(elapsed);
    beachAndSports.update(elapsed);
    offroadMountain.update(elapsed);
  };

  const dispose = () => {
    disposables.forEach((d) => d.dispose());
  };

  return {
    root,
    colliders,
    landmarks,
    houses,
    festivalStalls: festival.stalls,
    sportSpots: beachAndSports.sportSpots,
    getGroundHeight: getOffroadHeight,
    getGroundSurface: getOffroadSurface,
    update,
    dispose,
  };
}
