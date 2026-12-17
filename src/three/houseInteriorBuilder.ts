import * as THREE from 'three';
import { WorldCollider } from './openWorldBuilder';

export type InteriorTheme =
  | 'KUDO_MANSION'
  | 'POIROT_CAFE'
  | 'MORI_AGENCY'
  | 'SUSHI_IROHA'
  | 'AGASA_LAB'
  | 'POLICE_HQ'
  | 'JOLLIBEE_DINER'
  | 'TOY_SHOP'
  | 'JAPANESE_HOUSE_1F'
  | 'JAPANESE_HOUSE_2F';

export interface IndoorInteractable {
  id: string;
  label: string;
  hint: string;
  x: number;
  z: number;
  radius: number;
  kind: 'EXIT' | 'REST' | 'SNACK' | 'CLUE' | 'LOCATION_MENU';
}

export interface BuiltHouseInterior {
  root: THREE.Group;
  halfW: number;
  halfD: number;
  ceilingH: number;
  spawnX: number;
  spawnZ: number;
  spawnYaw: number;
  colliders: WorldCollider[];
  interactables: IndoorInteractable[];
  update: (elapsed: number) => void;
  dispose: () => void;
}

function createWoodPlankTexture(baseHex: string, grainHex: string, maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  const plankW = 32;
  for (let x = 0; x < 256; x += plankW) {
    ctx.fillStyle = grainHex;
    ctx.fillRect(x, 0, 2, 256);
    for (let y = 0; y < 256; y += 64) {
      const offset = (x / plankW) % 2 === 0 ? 0 : 32;
      ctx.fillRect(x, (y + offset) % 256, plankW, 2);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 5);
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

function createTatamiTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#9aa86d';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle woven lines
  ctx.fillStyle = '#8b995e';
  for (let y = 0; y < 256; y += 4) {
    ctx.fillRect(0, y, 256, 1);
  }
  // Dark green cloth border
  ctx.strokeStyle = '#1e3a2f';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 246, 118);
  ctx.strokeRect(5, 133, 246, 118);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 3);
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

function createTileFloorTexture(c1: string, c2: string, maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const step = 64;
  for (let y = 0; y < 256; y += step) {
    for (let x = 0; x < 256; x += step) {
      ctx.fillStyle = ((x / step + y / step) % 2 === 0) ? c1 : c2;
      ctx.fillRect(x, y, step, step);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 5);
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

export function buildHouseInterior(
  theme: InteriorTheme,
  wallTintHex: number,
  houseLabel: string,
  hasLinkedLandmark: boolean,
  maxAniso: number,
  isSoftwareGl: boolean
): BuiltHouseInterior {
  const root = new THREE.Group();
  const colliders: WorldCollider[] = [];
  const interactables: IndoorInteractable[] = [];
  const disposables: Array<{ dispose: () => void }> = [];

  const track = <T extends { dispose: () => void }>(d: T): T => {
    disposables.push(d);
    return d;
  };

  const isLargeHall =
    theme === 'KUDO_MANSION' ||
    theme === 'POIROT_CAFE' ||
    theme === 'MORI_AGENCY' ||
    theme === 'SUSHI_IROHA' ||
    theme === 'AGASA_LAB' ||
    theme === 'POLICE_HQ' ||
    theme === 'JOLLIBEE_DINER' ||
    theme === 'TOY_SHOP';

  const halfW = isLargeHall ? 8.0 : 7.0;
  const halfD = isLargeHall ? 7.0 : 6.0;
  const ceilingH = isLargeHall ? 4.1 : 3.6;

  // Shared unit geometry for crisp furniture & walls
  const unitBox = track(new THREE.BoxGeometry(1, 1, 1));
  const unitCyl = track(new THREE.CylinderGeometry(0.5, 0.5, 1, 14));

  const addBoxCollider = (id: string, cx: number, cz: number, w: number, d: number) => {
    colliders.push({
      id,
      minX: cx - w * 0.5,
      maxX: cx + w * 0.5,
      minZ: cz - d * 0.5,
      maxZ: cz + d * 0.5,
    });
  };

  // Materials tuned by theme
  const floorTex = track(
    theme === 'AGASA_LAB' || theme === 'POLICE_HQ'
      ? createTileFloorTexture('#cbd5e1', '#94a3b8', maxAniso)
      : theme === 'JOLLIBEE_DINER'
        ? createTileFloorTexture('#fef3c7', '#fca5a5', maxAniso)
        : theme === 'TOY_SHOP'
          ? createTileFloorTexture('#e0f2fe', '#fef08a', maxAniso)
          : theme === 'POIROT_CAFE'
            ? createWoodPlankTexture('#7c4a2d', '#54301b', maxAniso)
            : theme === 'KUDO_MANSION'
              ? createWoodPlankTexture('#5c361e', '#3c2110', maxAniso)
              : createWoodPlankTexture('#8c6239', '#6b4725', maxAniso)
  );

  const floorMat = track(
    new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: theme === 'AGASA_LAB' || theme === 'JOLLIBEE_DINER' ? 0.35 : 0.62,
      metalness: 0.05,
    })
  );

  const wallColor =
    theme === 'KUDO_MANSION'
      ? 0xe7dec8
      : theme === 'POIROT_CAFE'
        ? 0xf3e8d2
        : theme === 'JOLLIBEE_DINER'
          ? 0xfef3c7
          : theme === 'AGASA_LAB'
            ? 0xe2e8f0
            : theme === 'POLICE_HQ'
              ? 0xdbeafe
              : wallTintHex || 0xf1e8d6;

  const wallMat = track(
    new THREE.MeshStandardMaterial({ color: wallColor, roughness: 0.84, metalness: 0.02 })
  );
  const trimWoodMat = track(
    new THREE.MeshStandardMaterial({ color: 0x452613, roughness: 0.68, metalness: 0.05 })
  );
  const lightWoodMat = track(
    new THREE.MeshStandardMaterial({ color: 0xb08968, roughness: 0.65, metalness: 0.04 })
  );
  const ceilingMat = track(
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.9 })
  );
  const sofaMat = track(
    new THREE.MeshStandardMaterial({
      color: theme === 'KUDO_MANSION' ? 0x7f1d1d : theme === 'POIROT_CAFE' ? 0xb91c1c : 0x334155,
      roughness: 0.9,
    })
  );
  const darkMetalMat = track(
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.72 })
  );
  const brassMat = track(
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.25, metalness: 0.85 })
  );
  const shojiGlowMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xfde68a,
      emissiveIntensity: 0.45,
      roughness: 0.5,
    })
  );
  const lampShadeMat = track(
    new THREE.MeshBasicMaterial({ color: 0xfef08a })
  );
  const plantMat = track(
    new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.82 })
  );

  // =========================================================================
  // 1. INDOOR LIGHTING RIG (Warm Cozy Ceiling Lights + Ambient Fill)
  // =========================================================================
  const hemi = new THREE.HemisphereLight(0xfffbeb, 0x334155, 1.05);
  root.add(hemi);

  const mainLight = new THREE.PointLight(0xfff1d0, 38, 28, 1.35);
  mainLight.position.set(0, ceilingH - 0.55, -0.5);
  if (!isSoftwareGl) {
    mainLight.castShadow = true;
    mainLight.shadow.mapSize.set(512, 512);
    mainLight.shadow.bias = -0.001;
  }
  root.add(mainLight);

  const sideLight = new THREE.PointLight(0xfde68a, 22, 22, 1.4);
  sideLight.position.set(-halfW * 0.45, ceilingH - 0.6, -halfD * 0.3);
  root.add(sideLight);

  const rightLight = new THREE.PointLight(0xe0f2fe, 16, 20, 1.45);
  rightLight.position.set(halfW * 0.48, ceilingH - 0.6, halfD * 0.2);
  root.add(rightLight);

  // =========================================================================
  // 2. ROOM SHELL (Floor, Ceiling, Baseboards, 4 Exterior Walls, Windows, Door)
  // =========================================================================
  const floor = new THREE.Mesh(track(new THREE.PlaneGeometry(halfW * 2, halfD * 2)), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = !isSoftwareGl;
  root.add(floor);

  const ceiling = new THREE.Mesh(track(new THREE.PlaneGeometry(halfW * 2, halfD * 2)), ceilingMat);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = ceilingH;
  root.add(ceiling);

  // 4 Perimeter Walls (thickness 0.3)
  const addWall = (cx: number, cz: number, w: number, d: number, colliderId?: string) => {
    const wall = new THREE.Mesh(unitBox, wallMat);
    wall.scale.set(w, ceilingH, d);
    wall.position.set(cx, ceilingH * 0.5, cz);
    wall.receiveShadow = !isSoftwareGl;
    root.add(wall);

    const skirt = new THREE.Mesh(unitBox, trimWoodMat);
    skirt.scale.set(w + 0.04, 0.18, d + 0.04);
    skirt.position.set(cx, 0.09, cz);
    root.add(skirt);

    if (colliderId) addBoxCollider(colliderId, cx, cz, w, d);
  };

  addWall(0, -halfD - 0.15, halfW * 2 + 0.6, 0.3); // North wall (-Z)
  addWall(0, halfD + 0.15, halfW * 2 + 0.6, 0.3);  // South front wall (+Z)
  addWall(-halfW - 0.15, 0, 0.3, halfD * 2);       // West wall (-X)
  addWall(halfW + 0.15, 0, 0.3, halfD * 2);        // East wall (+X)

  // Glowing Shoji / Glass Windows on back/side walls
  const addWindowPanel = (wx: number, wy: number, wz: number, w: number, h: number, rotY = 0) => {
    const winGrp = new THREE.Group();
    winGrp.position.set(wx, wy, wz);
    winGrp.rotation.y = rotY;
    const frame = new THREE.Mesh(unitBox, trimWoodMat);
    frame.scale.set(w + 0.16, h + 0.16, 0.08);
    const pane = new THREE.Mesh(unitBox, shojiGlowMat);
    pane.scale.set(w, h, 0.1);
    const barV = new THREE.Mesh(unitBox, trimWoodMat);
    barV.scale.set(0.06, h, 0.12);
    const barH = new THREE.Mesh(unitBox, trimWoodMat);
    barH.scale.set(w, 0.06, 0.12);
    winGrp.add(frame, pane, barV, barH);
    root.add(winGrp);
  };

  addWindowPanel(-halfW * 0.45, 2.0, -halfD + 0.03, 2.4, 1.5, 0);
  addWindowPanel(halfW * 0.45, 2.0, -halfD + 0.03, 2.4, 1.5, 0);
  addWindowPanel(-halfW + 0.03, 2.0, 0, 2.2, 1.5, Math.PI / 2);

  // Ceiling Pendant Lamp Fixtures
  for (const lx of [-halfW * 0.4, halfW * 0.4]) {
    const cord = new THREE.Mesh(unitCyl, darkMetalMat);
    cord.scale.set(0.05, 0.55, 0.05);
    cord.position.set(lx, ceilingH - 0.28, -0.5);
    const shade = new THREE.Mesh(track(new THREE.ConeGeometry(0.42, 0.32, 16)), lampShadeMat);
    shade.position.set(lx, ceilingH - 0.62, -0.5);
    root.add(cord, shade);
  }

  // Front Entrance Genkan Door (on +Z wall at x = 0)
  const doorFrame = new THREE.Mesh(unitBox, trimWoodMat);
  doorFrame.scale.set(1.85, 2.55, 0.14);
  doorFrame.position.set(0, 1.28, halfD - 0.02);
  const doorPanel = new THREE.Mesh(unitBox, lightWoodMat);
  doorPanel.scale.set(1.6, 2.35, 0.16);
  doorPanel.position.set(0, 1.2, halfD - 0.01);
  const doorHandle = new THREE.Mesh(unitBox, brassMat);
  doorHandle.scale.set(0.08, 0.25, 0.22);
  doorHandle.position.set(0.55, 1.15, halfD - 0.03);
  root.add(doorFrame, doorPanel, doorHandle);

  // Glowing Exit Mat right inside front door
  const exitPadMat = track(
    new THREE.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.72, side: THREE.DoubleSide })
  );
  const exitRing = new THREE.Mesh(track(new THREE.RingGeometry(0.75, 1.05, 24)), exitPadMat);
  exitRing.rotation.x = -Math.PI / 2;
  exitRing.position.set(0, 0.025, halfD - 0.85);
  root.add(exitRing);

  const welcomeMat = new THREE.Mesh(unitBox, trimWoodMat);
  welcomeMat.scale.set(1.5, 0.03, 0.85);
  welcomeMat.position.set(0, 0.015, halfD - 0.7);
  root.add(welcomeMat);

  interactables.push({
    id: 'EXIT_DOOR',
    label: 'Cửa Ra Ngoài Phố Beika',
    hint: `Rời khỏi ${houseLabel}`,
    x: 0,
    z: halfD - 0.85,
    radius: 2.1,
    kind: 'EXIT',
  });

  const animatedRcCars: THREE.Mesh[] = [];
  const animatedGachaGlobes: THREE.Mesh[] = [];

  // =========================================================================
  // 3. COMPOSITE FURNITURE HELPERS (Each 3-7 Parts + AABB Collider)
  // =========================================================================
  const addSofa = (sx: number, sz: number, rotY: number, width = 2.6) => {
    const g = new THREE.Group();
    g.position.set(sx, 0, sz);
    g.rotation.y = rotY;
    const base = new THREE.Mesh(unitBox, trimWoodMat);
    base.scale.set(width, 0.18, 0.95);
    base.position.y = 0.09;
    const seat = new THREE.Mesh(unitBox, sofaMat);
    seat.scale.set(width - 0.12, 0.34, 0.88);
    seat.position.y = 0.35;
    const back = new THREE.Mesh(unitBox, sofaMat);
    back.scale.set(width, 0.65, 0.24);
    back.position.set(0, 0.68, -0.34);
    const armL = new THREE.Mesh(unitBox, sofaMat);
    armL.scale.set(0.22, 0.5, 0.92);
    armL.position.set(-width * 0.5 + 0.11, 0.44, 0);
    const armR = new THREE.Mesh(unitBox, sofaMat);
    armR.scale.set(0.22, 0.5, 0.92);
    armR.position.set(width * 0.5 - 0.11, 0.44, 0);
    g.add(base, seat, back, armL, armR);
    root.add(g);
    const rot = Math.abs(Math.sin(rotY)) > 0.7;
    addBoxCollider(`SOFA_${sx}_${sz}`, sx, sz, rot ? 1.05 : width + 0.1, rot ? width + 0.1 : 1.05);
  };

  const addTableWithTea = (tx: number, tz: number, w = 1.6, d = 0.95, h = 0.48) => {
    const g = new THREE.Group();
    g.position.set(tx, 0, tz);
    const top = new THREE.Mesh(unitBox, lightWoodMat);
    top.scale.set(w, 0.08, d);
    top.position.y = h;
    for (const lx of [-w * 0.42, w * 0.42]) {
      for (const lz of [-d * 0.38, d * 0.38]) {
        const leg = new THREE.Mesh(unitBox, trimWoodMat);
        leg.scale.set(0.08, h, 0.08);
        leg.position.set(lx, h * 0.5, lz);
        g.add(leg);
      }
    }
    // Ceramic teapot & 2 teacups
    const pot = new THREE.Mesh(unitCyl, darkMetalMat);
    pot.scale.set(0.22, 0.18, 0.22);
    pot.position.set(-0.2, h + 0.12, 0);
    const cup1 = new THREE.Mesh(unitCyl, ceilingMat);
    cup1.scale.set(0.11, 0.1, 0.11);
    cup1.position.set(0.22, h + 0.09, 0.12);
    const cup2 = new THREE.Mesh(unitCyl, ceilingMat);
    cup2.scale.set(0.11, 0.1, 0.11);
    cup2.position.set(0.28, h + 0.09, -0.14);
    g.add(top, pot, cup1, cup2);
    root.add(g);
    addBoxCollider(`TBL_${tx}_${tz}`, tx, tz, w + 0.1, d + 0.1);
  };

  const addBookshelf = (bx: number, bz: number, rotY: number, w = 2.4, h = 2.6) => {
    const g = new THREE.Group();
    g.position.set(bx, 0, bz);
    g.rotation.y = rotY;
    const frame = new THREE.Mesh(unitBox, trimWoodMat);
    frame.scale.set(w, h, 0.48);
    frame.position.y = h * 0.5;
    g.add(frame);

    const bookColors = [0xb91c1c, 0x1d4ed8, 0x047857, 0xd97706, 0x7c3aed];
    for (let s = 0; s < 4; s++) {
      const sy = 0.48 + s * (h * 0.21);
      const bookRow = new THREE.Mesh(
        unitBox,
        track(new THREE.MeshStandardMaterial({ color: bookColors[s % bookColors.length], roughness: 0.72 }))
      );
      bookRow.scale.set(w - 0.24, 0.3, 0.34);
      bookRow.position.set(0, sy, 0.11);
      g.add(bookRow);
    }
    root.add(g);
    const rot = Math.abs(Math.sin(rotY)) > 0.7;
    addBoxCollider(`SHELF_${bx}_${bz}`, bx, bz, rot ? 0.65 : w + 0.1, rot ? w + 0.1 : 0.65);
  };

  const addPottedPlant = (px: number, pz: number) => {
    const g = new THREE.Group();
    g.position.set(px, 0, pz);
    const pot = new THREE.Mesh(unitCyl, lightWoodMat);
    pot.scale.set(0.45, 0.42, 0.45);
    pot.position.y = 0.21;
    const crown = new THREE.Mesh(track(new THREE.DodecahedronGeometry(0.42, 1)), plantMat);
    crown.position.y = 0.72;
    g.add(pot, crown);
    root.add(g);
    addBoxCollider(`PLANT_${px}_${pz}`, px, pz, 0.75, 0.75);
  };

  const addDeskAndLamp = (dx: number, dz: number, rotY: number) => {
    const g = new THREE.Group();
    g.position.set(dx, 0, dz);
    g.rotation.y = rotY;
    const top = new THREE.Mesh(unitBox, trimWoodMat);
    top.scale.set(1.85, 0.08, 0.9);
    top.position.y = 0.76;
    const pedL = new THREE.Mesh(unitBox, lightWoodMat);
    pedL.scale.set(0.42, 0.74, 0.8);
    pedL.position.set(-0.68, 0.37, 0);
    const pedR = new THREE.Mesh(unitBox, lightWoodMat);
    pedR.scale.set(0.42, 0.74, 0.8);
    pedR.position.set(0.68, 0.37, 0);
    const lampStem = new THREE.Mesh(unitCyl, brassMat);
    lampStem.scale.set(0.06, 0.4, 0.06);
    lampStem.position.set(-0.55, 1.0, -0.18);
    const lampCap = new THREE.Mesh(track(new THREE.ConeGeometry(0.22, 0.18, 12)), lampShadeMat);
    lampCap.position.set(-0.55, 1.22, -0.18);
    const laptop = new THREE.Mesh(unitBox, darkMetalMat);
    laptop.scale.set(0.46, 0.04, 0.32);
    laptop.position.set(0.15, 0.82, 0.05);
    const screen = new THREE.Mesh(unitBox, shojiGlowMat);
    screen.scale.set(0.44, 0.3, 0.03);
    screen.position.set(0.15, 0.98, -0.1);
    screen.rotation.x = -0.18;
    g.add(top, pedL, pedR, lampStem, lampCap, laptop, screen);
    root.add(g);
    const rot = Math.abs(Math.sin(rotY)) > 0.7;
    addBoxCollider(`DESK_${dx}_${dz}`, dx, dz, rot ? 1.05 : 1.95, rot ? 1.95 : 1.05);
  };

  // =========================================================================
  // 4. THEME-SPECIFIC ROOM LAYOUTS & PARTITION WALLS
  // =========================================================================
  if (theme === 'KUDO_MANSION') {
    // Crimson library rug
    const rug = new THREE.Mesh(
      unitBox,
      track(new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.94 }))
    );
    rug.scale.set(8.2, 0.02, 7.6);
    rug.position.set(1.6, 0.012, -0.2);
    root.add(rug);

    // Library partition wall with wide 3.0m open archway at x = -2.4
    addWall(-2.4, -4.6, 0.28, 4.8, 'LIB_WALL_N');
    addWall(-2.4, 2.6, 0.28, 3.2, 'LIB_WALL_S');

    // Tall Mahogany Bookshelves lining Kudo Library
    addBookshelf(-7.4, -3.5, Math.PI / 2, 3.4, 3.4);
    addBookshelf(-7.4, 0.5, Math.PI / 2, 3.4, 3.4);
    addBookshelf(-5.1, -6.5, 0, 3.2, 3.4);
    addBookshelf(1.2, -6.5, 0, 3.2, 3.4);
    addBookshelf(5.2, -6.5, 0, 3.2, 3.4);

    // Shinichi's Study Desk + Lounge Sofa + Tea Table
    addDeskAndLamp(-5.2, -2.5, 0);
    addSofa(3.2, 1.5, Math.PI, 3.2);
    addTableWithTea(3.2, -0.5, 2.0, 1.1, 0.48);
    addPottedPlant(6.8, -5.8);
    addPottedPlant(-6.8, 5.8);

    interactables.push(
      {
        id: 'KUDO_TEA',
        label: 'Nghỉ Ngơi Tại Phòng Khách Kudo',
        hint: 'Thưởng trà & đọc sách (+20% Thể lực)',
        x: 3.2,
        z: -0.5,
        radius: 2.5,
        kind: 'REST',
      },
      {
        id: 'KUDO_CLUE',
        label: 'Tra Cứu Kho Sách Trinh Thám',
        hint: 'Khám phá hồ sơ vụ án (+15 Xu Conan)',
        x: -5.0,
        z: -1.8,
        radius: 2.6,
        kind: 'CLUE',
      }
    );
  } else if (theme === 'POIROT_CAFE') {
    // Long L-shaped Cafe Counter on Left
    const counterTop = new THREE.Mesh(unitBox, lightWoodMat);
    counterTop.scale.set(1.2, 1.08, 7.6);
    counterTop.position.set(-4.6, 0.54, -1.6);
    const espresso = new THREE.Mesh(unitBox, darkMetalMat);
    espresso.scale.set(0.6, 0.55, 0.85);
    espresso.position.set(-4.6, 1.35, -3.2);
    root.add(counterTop, espresso);
    addBoxCollider('POIROT_COUNTER', -4.6, -1.6, 1.4, 7.8);

    // 3 Café Tables with Velvet Seating
    addSofa(4.5, -3.5, -Math.PI / 2, 2.4);
    addTableWithTea(2.7, -3.5, 1.3, 1.8, 0.72);
    addSofa(4.5, 1.2, -Math.PI / 2, 2.4);
    addTableWithTea(2.7, 1.2, 1.3, 1.8, 0.72);
    addPottedPlant(-6.8, 5.6);
    addPottedPlant(6.8, 5.6);

    interactables.push({
      id: 'POIROT_BAR',
      label: 'Quầy Pha Chế Cafe Poirot',
      hint: 'Uống cà phê & ăn sandwich (+18% Thể lực)',
      x: -3.2,
      z: -1.6,
      radius: 2.5,
      kind: 'SNACK',
    });
  } else if (theme === 'SUSHI_IROHA') {
    // Hinoki Sushi Counter + Glass Display Case
    const counter = new THREE.Mesh(unitBox, lightWoodMat);
    counter.scale.set(8.8, 1.05, 1.2);
    counter.position.set(0, 0.525, -3.8);
    const glassCase = new THREE.Mesh(unitBox, shojiGlowMat);
    glassCase.scale.set(3.2, 0.38, 0.55);
    glassCase.position.set(0, 1.22, -3.8);
    root.add(counter, glassCase);
    addBoxCollider('SUSHI_COUNTER', 0, -3.8, 9.0, 1.4);

    // Tatami dining area on right & left
    const tatamiMat = track(
      new THREE.MeshStandardMaterial({ map: track(createTatamiTexture(maxAniso)), roughness: 0.88 })
    );
    const tatami = new THREE.Mesh(unitBox, tatamiMat);
    tatami.scale.set(5.4, 0.08, 4.4);
    tatami.position.set(4.5, 0.04, 1.2);
    root.add(tatami);
    addTableWithTea(4.5, 1.2, 2.0, 1.2, 0.42);
    addSofa(-4.8, 1.0, Math.PI / 2, 2.4);
    addTableWithTea(-3.0, 1.0, 1.2, 1.6, 0.52);

    interactables.push({
      id: 'SUSHI_EAT',
      label: 'Quầy Sushi Tươi Wakita',
      hint: 'Thưởng thức sushi cá ngừ (+20% Thể lực)',
      x: 0,
      z: -2.4,
      radius: 2.6,
      kind: 'SNACK',
    });
  } else if (theme === 'MORI_AGENCY' || theme === 'POLICE_HQ') {
    const isPolice = theme === 'POLICE_HQ';
    addDeskAndLamp(0, -4.4, 0);
    addBookshelf(-7.2, -2.0, Math.PI / 2, 3.2, 2.7);
    addBookshelf(7.2, -2.0, -Math.PI / 2, 3.2, 2.7);
    addSofa(4.2, 1.6, -Math.PI / 2, 2.6);
    addTableWithTea(2.2, 1.6, 1.4, 1.8, 0.5);
    addPottedPlant(-6.6, 5.4);

    // Cork Clue / Case Evidence Board on back wall
    const board = new THREE.Mesh(unitBox, lightWoodMat);
    board.scale.set(3.4, 1.8, 0.1);
    board.position.set(-4.2, 2.0, -halfD + 0.08);
    root.add(board);

    interactables.push({
      id: isPolice ? 'PD_FILES' : 'MORI_BOARD',
      label: isPolice ? 'Tủ Hồ Sơ Hình Sự' : 'Bảng Suy Luận Thám Tử Mori',
      hint: 'Kiểm tra manh mối vụ án (+15 Xu Conan)',
      x: 0,
      z: -3.2,
      radius: 2.5,
      kind: 'CLUE',
    });
  } else if (theme === 'AGASA_LAB') {
    addDeskAndLamp(-4.5, -3.8, 0);
    addDeskAndLamp(4.5, -3.8, 0);
    // Central Invention Hologram Bench
    const bench = new THREE.Mesh(unitBox, darkMetalMat);
    bench.scale.set(3.2, 0.95, 1.6);
    bench.position.set(0, 0.475, -0.5);
    const tube = new THREE.Mesh(
      unitCyl,
      track(new THREE.MeshBasicMaterial({ color: 0x22d3ee }))
    );
    tube.scale.set(0.45, 1.1, 0.45);
    tube.position.set(0, 1.5, -0.5);
    root.add(bench, tube);
    addBoxCollider('LAB_BENCH', 0, -0.5, 3.4, 1.8);
    addBookshelf(-7.2, 1.2, Math.PI / 2, 2.6, 2.5);

    interactables.push({
      id: 'AGASA_INVENT',
      label: 'Bàn Thí Nghiệm Tiến Sĩ Agasa',
      hint: 'Kiểm tra bảo bối & nạp pin (+15 Xu Conan)',
      x: 0,
      z: 1.0,
      radius: 2.5,
      kind: 'CLUE',
    });
  } else if (theme === 'JOLLIBEE_DINER') {
    const jRedMat = track(new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45 }));
    const jGoldMat = track(new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.38 }));

    // Bright Red & Gold Ordering Counter along North wall
    const orderCounter = new THREE.Mesh(unitBox, jRedMat);
    orderCounter.scale.set(8.6, 1.05, 1.35);
    orderCounter.position.set(0, 0.525, -4.0);
    const counterTrim = new THREE.Mesh(unitBox, jGoldMat);
    counterTrim.scale.set(8.7, 0.14, 1.42);
    counterTrim.position.set(0, 1.08, -4.0);
    // Warm menu lightbox behind counter
    const menuWall = new THREE.Mesh(unitBox, jRedMat);
    menuWall.scale.set(7.4, 1.65, 0.16);
    menuWall.position.set(0, 2.55, -halfD + 0.15);
    const menuGlow = new THREE.Mesh(unitBox, shojiGlowMat);
    menuGlow.scale.set(6.8, 1.25, 0.18);
    menuGlow.position.set(0, 2.55, -halfD + 0.16);
    root.add(orderCounter, counterTrim, menuWall, menuGlow);
    addBoxCollider('JOLLIBEE_COUNTER', 0, -4.0, 8.8, 1.55);

    // 4 Red Diner Booths & Golden Chickenjoy Trays
    addSofa(-5.2, -0.5, Math.PI / 2, 2.2);
    addTableWithTea(-3.5, -0.5, 1.15, 1.65, 0.72);
    addSofa(5.2, -0.5, -Math.PI / 2, 2.2);
    addTableWithTea(3.5, -0.5, 1.15, 1.65, 0.72);
    addSofa(-5.2, 2.6, Math.PI / 2, 2.2);
    addTableWithTea(-3.5, 2.6, 1.15, 1.65, 0.72);
    addPottedPlant(6.6, 5.4);
    addPottedPlant(-6.6, 5.4);

    interactables.push(
      {
        id: 'JOLLIBEE_COUNTER_SPOT',
        label: 'Quầy Gọi Gà Rán Chickenjoy & Cơm Bò',
        hint: 'Ăn nhanh Gà Giòn & Mỳ Ý (+22% Thể lực)',
        x: 0,
        z: -2.4,
        radius: 2.6,
        kind: 'SNACK',
      },
      {
        id: 'JOLLIBEE_PIE_DESSERT',
        label: 'Quầy Bánh Đào Xoài & Kem Sundae',
        hint: 'Thưởng thức bánh chiên giòn ngọt (+18% Thể lực)',
        x: 3.5,
        z: 1.5,
        radius: 2.2,
        kind: 'SNACK',
      }
    );
  } else if (theme === 'TOY_SHOP') {
    const toyBlueMat = track(new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.4 }));
    const toyPinkMat = track(new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.45 }));
    const toyYellowMat = track(new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35 }));
    const toyGreenMat = track(new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.45 }));

    // Checkout Counter along North Wall
    const counter = new THREE.Mesh(unitBox, toyBlueMat);
    counter.scale.set(6.8, 1.0, 1.25);
    counter.position.set(0, 0.5, -4.6);
    const counterTop = new THREE.Mesh(unitBox, toyYellowMat);
    counterTop.scale.set(7.0, 0.14, 1.35);
    counterTop.position.set(0, 1.05, -4.6);
    root.add(counter, counterTop);
    addBoxCollider('TOY_CHECKOUT', 0, -4.6, 7.2, 1.45);

    // Colorful Side Toy Shelves (West & East Walls)
    const shelfMatList = [toyPinkMat, toyBlueMat, toyYellowMat, toyGreenMat];
    [-7.1, 7.1].forEach((sx, sideIdx) => {
      const rack = new THREE.Mesh(unitBox, lightWoodMat);
      rack.scale.set(1.0, 2.5, 7.6);
      rack.position.set(sx, 1.25, -0.5);
      root.add(rack);
      addBoxCollider(`TOY_SHELF_${sideIdx}`, sx, -0.5, 1.2, 7.8);

      for (let ti = 0; ti < 5; ti++) {
        const box = new THREE.Mesh(unitBox, shelfMatList[(ti + sideIdx) % shelfMatList.length]);
        box.scale.set(0.55, 0.52, 0.72);
        box.position.set(sx + (sideIdx === 0 ? 0.32 : -0.32), 1.65 + (ti % 2) * 0.65, -3.0 + ti * 1.4);
        root.add(box);
      }
    });

    // Center Mini 4WD RC Car Track Table & Animated Demo Toy Cars
    const rcTable = new THREE.Mesh(unitBox, toyGreenMat);
    rcTable.scale.set(4.4, 0.78, 2.4);
    rcTable.position.set(0, 0.39, 0.8);
    const rcTrack = new THREE.Mesh(unitBox, darkMetalMat);
    rcTrack.scale.set(4.0, 0.08, 2.0);
    rcTrack.position.set(0, 0.82, 0.8);
    const miniCar1 = new THREE.Mesh(unitBox, toyPinkMat);
    miniCar1.scale.set(0.45, 0.18, 0.25);
    miniCar1.position.set(-0.9, 0.94, 0.4);
    const miniCar2 = new THREE.Mesh(unitBox, toyYellowMat);
    miniCar2.scale.set(0.45, 0.18, 0.25);
    miniCar2.position.set(0.9, 0.94, 1.2);
    root.add(rcTable, rcTrack, miniCar1, miniCar2);
    animatedRcCars.push(miniCar1, miniCar2);
    addBoxCollider('TOY_RC_TABLE', 0, 0.8, 4.6, 2.6);

    // Gashapon Capsule Vending Machine Trio (SE Corner)
    const gachaGlobeMat = track(
      new THREE.MeshPhysicalMaterial({
        color: 0xe0f2fe,
        roughness: 0.12,
        metalness: 0.05,
        transparent: true,
        opacity: 0.72,
      })
    );
    for (let g = 0; g < 3; g++) {
      const gx = 4.6 + g * 1.05;
      const base = new THREE.Mesh(unitBox, g === 1 ? toyYellowMat : toyPinkMat);
      base.scale.set(0.85, 1.15, 0.85);
      base.position.set(gx, 0.575, 4.4);
      const globe = new THREE.Mesh(unitCyl, gachaGlobeMat);
      globe.scale.set(0.75, 0.78, 0.75);
      globe.position.set(gx, 1.54, 4.4);
      root.add(base, globe);
      animatedGachaGlobes.push(globe);
    }
    addBoxCollider('TOY_GACHA', 5.65, 4.4, 3.0, 1.1);

    interactables.push(
      {
        id: 'TOY_RC_SPOT',
        label: 'Đường Đua Xe Điều Khiển Mini 4WD',
        hint: 'Chơi thử xe mô hình & nhận quà (+15 Xu Conan)',
        x: 0,
        z: 2.7,
        radius: 2.3,
        kind: 'CLUE',
      },
      {
        id: 'TOY_GACHA_SPOT',
        label: 'Máy Quay Trứng Gacha Đồ Chơi',
        hint: 'Nhận mô hình may mắn (+15% Thể lực)',
        x: 4.8,
        z: 2.8,
        radius: 2.2,
        kind: 'SNACK',
      }
    );
  } else {
    // =========================================================================
    // STANDARD JAPANESE NEIGHBORHOOD HOUSE (1F / 2F) — Multi-Room Walkable!
    // =========================================================================
    // Interior Partition Wall creating a separate East Tatami Bedroom (+X side)
    // Doorway gap open at z ∈ [-2.4, +0.2] (2.6m wide for smooth walking!)
    addWall(1.8, -4.2, 0.24, 3.6, 'INT_PART_N');
    addWall(1.8, 1.1, 0.24, 1.8, 'INT_PART_S');
    addWall(4.4, 2.0, 5.2, 0.24, 'INT_PART_E');

    // Woven Green Tatami Mat Floor inside East Room
    const tatamiMat = track(
      new THREE.MeshStandardMaterial({ map: track(createTatamiTexture(maxAniso)), roughness: 0.88 })
    );
    const tatamiFloor = new THREE.Mesh(unitBox, tatamiMat);
    tatamiFloor.scale.set(4.8, 0.04, 7.4);
    tatamiFloor.position.set(4.4, 0.02, -2.0);
    root.add(tatamiFloor);

    // East Room: Futon Bed + Study Desk + Bookshelf
    const futonFrame = new THREE.Mesh(unitBox, lightWoodMat);
    futonFrame.scale.set(2.1, 0.18, 2.6);
    futonFrame.position.set(5.3, 0.1, -4.3);
    const futonMattress = new THREE.Mesh(unitBox, ceilingMat);
    futonMattress.scale.set(1.9, 0.18, 2.4);
    futonMattress.position.set(5.3, 0.26, -4.3);
    const blanket = new THREE.Mesh(
      unitBox,
      track(new THREE.MeshStandardMaterial({ color: theme === 'JAPANESE_HOUSE_2F' ? 0x1e40af : 0x0f766e, roughness: 0.9 }))
    );
    blanket.scale.set(1.92, 0.12, 1.55);
    blanket.position.set(5.3, 0.36, -3.9);
    root.add(futonFrame, futonMattress, blanket);
    addBoxCollider('FUTON_BED', 5.3, -4.3, 2.2, 2.7);

    addDeskAndLamp(5.5, 0.8, Math.PI);

    // Back-Left Kitchen Counter & Refrigerator
    const kitchen = new THREE.Mesh(unitBox, lightWoodMat);
    kitchen.scale.set(3.8, 0.92, 1.0);
    kitchen.position.set(-3.2, 0.46, -5.35);
    const fridge = new THREE.Mesh(unitBox, ceilingMat);
    fridge.scale.set(0.95, 2.1, 0.95);
    fridge.position.set(-6.0, 1.05, -5.35);
    root.add(kitchen, fridge);
    addBoxCollider('KITCHEN', -4.1, -5.35, 5.2, 1.15);

    // Left Living Room: TV Stand + Sofa + Chabudai Tea Table
    const tvCabinet = new THREE.Mesh(unitBox, trimWoodMat);
    tvCabinet.scale.set(0.7, 0.55, 2.4);
    tvCabinet.position.set(-6.4, 0.275, 0.4);
    const tvScreen = new THREE.Mesh(unitBox, darkMetalMat);
    tvScreen.scale.set(0.12, 1.05, 1.8);
    tvScreen.position.set(-6.45, 1.15, 0.4);
    root.add(tvCabinet, tvScreen);
    addBoxCollider('TV_CAB', -6.4, 0.4, 0.85, 2.5);

    addSofa(-2.2, 0.4, Math.PI / 2, 2.5);
    addTableWithTea(-4.1, 0.4, 1.05, 1.55, 0.46);
    addBookshelf(-0.3, -5.6, 0, 2.2, 2.3);
    addPottedPlant(-6.2, 4.9);

    interactables.push(
      {
        id: 'HOUSE_REST',
        label: 'Nghỉ Ngơi Trên Sofa / Phòng Tatami',
        hint: 'Hồi phục +15% Thể lực miễn phí',
        x: -3.5,
        z: 0.4,
        radius: 2.4,
        kind: 'REST',
      },
      {
        id: 'HOUSE_KITCHEN',
        label: 'Bàn Bếp & Tủ Lạnh Gia Đình',
        hint: 'Uống trà ấm (+12% Thể lực)',
        x: -3.2,
        z: -4.1,
        radius: 2.2,
        kind: 'SNACK',
      },
      {
        id: 'HOUSE_STUDY',
        label: 'Bàn Học & Giá Sách Phòng Ngủ',
        hint: 'Tìm manh mối nhỏ (+10 Xu Conan)',
        x: 4.5,
        z: -0.4,
        radius: 2.4,
        kind: 'CLUE',
      }
    );
  }

  if (hasLinkedLandmark) {
    interactables.push({
      id: 'LANDMARK_MENU',
      label: `Mở Bảng Hoạt Động ${houseLabel}`,
      hint: 'Truy cập thực đơn, hồ sơ & nhiệm vụ tại đây',
      x: 0,
      z: -1.4,
      radius: 2.0,
      kind: 'LOCATION_MENU',
    });
  }

  const markerRingGeo = track(new THREE.RingGeometry(0.38, 0.52, 20));
  const clueRingMat = track(
    new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.65, side: THREE.DoubleSide })
  );
  const chillRingMat = track(
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.6, side: THREE.DoubleSide })
  );
  const markerRings: THREE.Mesh[] = [exitRing];
  for (const item of interactables) {
    if (item.kind === 'EXIT') continue;
    const mat = item.kind === 'CLUE' ? clueRingMat : chillRingMat;
    const ring = new THREE.Mesh(markerRingGeo, mat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(item.x, 0.032, item.z);
    root.add(ring);
    markerRings.push(ring);
  }

  const update = (elapsed: number) => {
    const pulse = 1 + 0.08 * Math.sin(elapsed * 3.6);
    for (const r of markerRings) {
      r.scale.set(pulse, pulse, 1);
    }
    animatedRcCars.forEach((car, idx) => {
      const t = elapsed * (2.6 + idx * 0.4) + idx * Math.PI;
      const cx = Math.cos(t) * 1.45;
      const cz = 0.8 + Math.sin(t) * 0.58;
      car.position.set(cx, 0.94, cz);
      car.rotation.y = -Math.atan2(0.58 * Math.cos(t), -1.45 * Math.sin(t));
    });
    animatedGachaGlobes.forEach((globe, idx) => {
      globe.rotation.y = elapsed * (0.9 + idx * 0.25);
      globe.position.y = 1.54 + Math.sin(elapsed * 3 + idx) * 0.03;
    });
  };

  const dispose = () => {
    disposables.forEach((d) => d.dispose());
  };

  return {
    root,
    halfW,
    halfD,
    ceilingH,
    spawnX: 0,
    spawnZ: halfD - 1.65,
    spawnYaw: Math.PI,
    colliders,
    interactables,
    update,
    dispose,
  };
}
