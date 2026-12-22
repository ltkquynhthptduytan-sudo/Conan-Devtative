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
  | 'JAPANESE_RESTAURANT'
  | 'JAPANESE_HOUSE_1F'
  | 'JAPANESE_HOUSE_2F';

export interface IndoorInteractable {
  id: string;
  label: string;
  hint: string;
  x: number;
  z: number;
  radius: number;
  kind: 'EXIT' | 'REST' | 'SNACK' | 'CLUE' | 'LOCATION_MENU' | 'SEAT';
}

export interface RestaurantDish {
  id: string;
  name: string;
  price: number;
  energy: number;
  dishColor: number;
  sideColor: number;
  reactionLine: string;
}

export interface RestaurantSeat {
  id: string;
  label: string;
  seatX: number;
  seatZ: number;
  seatYaw: number;
  tableX: number;
  tableY: number;
  tableZ: number;
  waiterX: number;
  waiterZ: number;
}

export type WaiterStage =
  | 'IDLE'
  | 'ORDERED_WAIT_SEAT'
  | 'WAITER_DELIVERING'
  | 'SERVING_DROP'
  | 'SERVED_READY';

export interface IndoorRestaurantController {
  theme: InteriorTheme;
  staffLabel: string;
  npcNames: string[];
  menu: RestaurantDish[];
  seats: RestaurantSeat[];
  stage: WaiterStage;
  activeDish: RestaurantDish | null;
  activeSeatId: string | null;
  orderDish: (dish: RestaurantDish) => void;
  assignSeat: (seatId: string) => void;
  consumeFood: () => RestaurantDish | null;
  step: (
    elapsed: number,
    dt: number,
    seatedSeatId: string | null
  ) => { justPlacedFood: boolean; waiterMessage: string | null };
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
  restaurant: IndoorRestaurantController | null;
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
    theme === 'TOY_SHOP' ||
    theme === 'JAPANESE_RESTAURANT';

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
            : theme === 'KUDO_MANSION' || theme === 'JAPANESE_RESTAURANT'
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
      : theme === 'POIROT_CAFE' || theme === 'JAPANESE_RESTAURANT'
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
  const animatedIndoorNpcs: Array<{
    group: THREE.Group;
    armR: THREE.Group;
    baseY: number;
    baseYaw: number;
    phase: number;
    role: 'CHEF' | 'DINER' | 'WAITER';
  }> = [];
  let restaurantSeats: RestaurantSeat[] = [];
  let restaurantMenu: RestaurantDish[] = [];
  let restaurantNpcNames: string[] = [];
  let restaurantWaiterHome = { x: 1.8, z: -2.2, yaw: 0 };
  let restaurantStaffLabel = '';
  let waiterRig: {
    group: THREE.Group;
    trayGroup: THREE.Group;
    armR: THREE.Group;
    dishMesh: THREE.Mesh;
    sideMesh: THREE.Mesh;
  } | null = null;
  let tableDishGroup: THREE.Group | null = null;
  let tableDishMain: THREE.Mesh | null = null;
  let tableDishSide: THREE.Mesh | null = null;

  const skinMat = track(new THREE.MeshStandardMaterial({ color: 0xfad3b0, roughness: 0.72 }));
  const eyeMat = track(new THREE.MeshBasicMaterial({ color: 0x0f172a }));
  const apronWhiteMat = track(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.85 }));

  const buildIndoorNpc = (opts: {
    x: number;
    z: number;
    yaw: number;
    shirtHex: number;
    pantsHex: number;
    hairHex: number;
    apron?: boolean;
    hatHex?: number;
    seated?: boolean;
    role: 'CHEF' | 'DINER' | 'WAITER';
    phase?: number;
  }) => {
    const g = new THREE.Group();
    const baseY = opts.seated ? -0.32 : 0;
    g.position.set(opts.x, baseY, opts.z);
    g.rotation.y = opts.yaw;

    const shirtMat = track(new THREE.MeshStandardMaterial({ color: opts.shirtHex, roughness: 0.78 }));
    const pantsMat = track(new THREE.MeshStandardMaterial({ color: opts.pantsHex, roughness: 0.86 }));
    const hairMat = track(new THREE.MeshStandardMaterial({ color: opts.hairHex, roughness: 0.82 }));

    // Legs
    for (const lx of [-0.12, 0.12]) {
      const leg = new THREE.Mesh(unitBox, pantsMat);
      if (opts.seated) {
        leg.scale.set(0.16, 0.22, 0.42);
        leg.position.set(lx, 0.48, 0.16);
      } else {
        leg.scale.set(0.16, 0.56, 0.18);
        leg.position.set(lx, 0.28, 0);
      }
      g.add(leg);
    }

    // Torso
    const torso = new THREE.Mesh(unitBox, shirtMat);
    torso.scale.set(0.46, 0.58, 0.26);
    torso.position.y = 0.86;
    g.add(torso);

    if (opts.apron) {
      const apron = new THREE.Mesh(unitBox, apronWhiteMat);
      apron.scale.set(0.38, 0.46, 0.05);
      apron.position.set(0, 0.76, 0.145);
      g.add(apron);
    }

    // Arms
    const armL = new THREE.Mesh(unitBox, shirtMat);
    armL.scale.set(0.12, 0.46, 0.14);
    armL.position.set(-0.3, 0.86, opts.role === 'WAITER' ? 0.16 : 0.04);
    if (opts.role === 'WAITER') armL.rotation.x = -0.9;
    g.add(armL);

    const armR = new THREE.Group();
    armR.position.set(0.3, 1.06, 0);
    const armRMesh = new THREE.Mesh(unitBox, shirtMat);
    armRMesh.scale.set(0.12, 0.46, 0.14);
    armRMesh.position.set(0, -0.2, opts.role === 'WAITER' ? 0.16 : 0.02);
    if (opts.role === 'WAITER') armRMesh.rotation.x = -0.9;
    armR.add(armRMesh);
    g.add(armR);

    // Head + Hair + Eyes
    const head = new THREE.Mesh(track(new THREE.SphereGeometry(0.2, 12, 10)), skinMat);
    head.position.y = 1.38;
    const hair = new THREE.Mesh(track(new THREE.SphereGeometry(0.215, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.6)), hairMat);
    hair.position.set(0, 1.4, -0.02);
    const eyeL = new THREE.Mesh(track(new THREE.SphereGeometry(0.024, 6, 6)), eyeMat);
    eyeL.position.set(-0.07, 1.38, 0.18);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.07;
    g.add(head, hair, eyeL, eyeR);

    if (opts.hatHex !== undefined) {
      const hatMat = track(new THREE.MeshStandardMaterial({ color: opts.hatHex, roughness: 0.7 }));
      const hat = new THREE.Mesh(unitCyl, hatMat);
      hat.scale.set(0.38, 0.24, 0.38);
      hat.position.set(0, 1.62, 0);
      g.add(hat);
    }

    root.add(g);
    animatedIndoorNpcs.push({
      group: g,
      armR,
      baseY,
      baseYaw: opts.yaw,
      phase: opts.phase ?? Math.random() * 6,
      role: opts.role,
    });
    return { group: g, armR };
  };

  const buildWaiterWithTray = (x: number, z: number, yaw: number, shirtHex: number, pantsHex: number, hairHex: number) => {
    const { group, armR } = buildIndoorNpc({
      x,
      z,
      yaw,
      shirtHex,
      pantsHex,
      hairHex,
      apron: true,
      role: 'WAITER',
      phase: 0.4,
    });
    const trayGroup = new THREE.Group();
    trayGroup.position.set(0, 0.96, 0.42);
    const trayBase = new THREE.Mesh(
      unitCyl,
      track(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35, metalness: 0.55 }))
    );
    trayBase.scale.set(0.56, 0.04, 0.56);
    const dishMesh = new THREE.Mesh(
      unitCyl,
      track(new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.42 }))
    );
    dishMesh.scale.set(0.28, 0.14, 0.28);
    dishMesh.position.set(-0.08, 0.09, 0);
    const sideMesh = new THREE.Mesh(
      unitCyl,
      track(new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.35 }))
    );
    sideMesh.scale.set(0.14, 0.2, 0.14);
    sideMesh.position.set(0.15, 0.12, 0.04);
    trayGroup.add(trayBase, dishMesh, sideMesh);
    trayGroup.visible = false;
    group.add(trayGroup);

    // Table-placed food group (moved onto player's table when served!)
    tableDishGroup = new THREE.Group();
    const tdTray = new THREE.Mesh(
      unitBox,
      track(new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.55 }))
    );
    tdTray.scale.set(0.68, 0.04, 0.48);
    tableDishMain = new THREE.Mesh(
      unitCyl,
      track(new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.4 }))
    );
    tableDishMain.scale.set(0.32, 0.15, 0.32);
    tableDishMain.position.set(-0.1, 0.095, 0);
    tableDishSide = new THREE.Mesh(
      unitCyl,
      track(new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.3 }))
    );
    tableDishSide.scale.set(0.14, 0.22, 0.14);
    tableDishSide.position.set(0.18, 0.13, 0.02);
    tableDishGroup.add(tdTray, tableDishMain, tableDishSide);
    tableDishGroup.visible = false;
    root.add(tableDishGroup);

    waiterRig = { group, trayGroup, armR, dishMesh, sideMesh };
  };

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

    // 3 Café Tables with Velvet Seating + Empty Table for Player
    addSofa(4.5, -3.5, -Math.PI / 2, 2.4);
    addTableWithTea(2.7, -3.5, 1.3, 1.8, 0.72);
    addSofa(4.5, 1.2, -Math.PI / 2, 2.4);
    addTableWithTea(2.7, 1.2, 1.3, 1.8, 0.72);
    addSofa(-1.1, 3.0, Math.PI / 2, 2.0);
    addTableWithTea(0.45, 3.0, 1.15, 1.35, 0.72);
    addPottedPlant(-6.8, 5.6);
    addPottedPlant(6.8, 5.6);

    // Lively Café Poirot NPCs (Amuro barista, Azusa waitress, 2 diners)
    buildIndoorNpc({ x: -5.8, z: -2.0, yaw: Math.PI / 2, shirtHex: 0xf8fafc, pantsHex: 0x1e293b, hairHex: 0xfde047, apron: true, role: 'CHEF' });
    buildIndoorNpc({ x: 4.5, z: -3.5, yaw: -Math.PI / 2, shirtHex: 0x475569, pantsHex: 0x1e293b, hairHex: 0x0f172a, seated: true, role: 'DINER', phase: 1.2 });
    buildIndoorNpc({ x: 4.5, z: -2.6, yaw: -Math.PI / 2, shirtHex: 0xec4899, pantsHex: 0x334155, hairHex: 0x451a03, seated: true, role: 'DINER', phase: 2.5 });
    restaurantWaiterHome = { x: -2.6, z: -3.2, yaw: Math.PI / 2 };
    buildWaiterWithTray(restaurantWaiterHome.x, restaurantWaiterHome.z, restaurantWaiterHome.yaw, 0x0284c7, 0x0f172a, 0x78350f);
    restaurantStaffLabel = 'Nhân viên Azusa';
    restaurantNpcNames = ['Amuro Tooru', 'Azusa', 'Ông Mori', 'Khách quen'];
    restaurantMenu = [
      { id: 'POIROT_SANDWICH', name: 'Sandwich Ham & Phô Mai Amuro', price: 0, energy: 22, dishColor: 0xfbbf24, sideColor: 0x38bdf8, reactionLine: 'Bánh sandwich kiểu Amuro mềm thơm quá!' },
      { id: 'POIROT_PASTA', name: 'Mỳ Ý Napolitan Chảo Nóng', price: 12, energy: 28, dishColor: 0xef4444, sideColor: 0xfef08a, reactionLine: 'Sốt cà chua đậm đà chuẩn vị Café Poirot!' },
      { id: 'POIROT_LATTE', name: 'Cà Phê Latte & Bánh Tiramisu', price: 10, energy: 24, dishColor: 0x92400e, sideColor: 0xf8fafc, reactionLine: 'Ngụm cà phê ấm giúp đầu óc cực tỉnh táo!' },
      { id: 'POIROT_BANHMI_CHAO', name: 'Bánh Mì Chảo Phố Cổ Đặc Biệt', price: 0, energy: 34, dishColor: 0xd97706, sideColor: 0xef4444, reactionLine: 'Bánh mì giòn rụm chấm pate trứng ốp la đỉnh chóp!' },
      { id: 'POIROT_SALT_COFFEE', name: 'Cà Phê Muối Kem Béo Huế', price: 0, energy: 26, dishColor: 0x78350f, sideColor: 0xfef3c7, reactionLine: 'Vị mặn béo nhẹ hòa quyện cà phê cực cuốn!' },
      { id: 'POIROT_MATCHA_CHEESE', name: 'Matcha Latte Kem Cheese Uji', price: 0, energy: 25, dishColor: 0x22c55e, sideColor: 0xf8fafc, reactionLine: 'Lớp kem cheese mặn ngọt uống kèm matcha thơm ngậy!' },
      { id: 'POIROT_MANGO_BINGSU', name: 'Bingsu Xoài Phô Mai Tuyết', price: 0, energy: 30, dishColor: 0xfacc15, sideColor: 0xf8fafc, reactionLine: 'Mát lạnh tan ngay trong miệng giữa mùa hè Beika!' },
    ];
    restaurantSeats = [
      {
        id: 'POIROT_SEAT_1',
        label: 'Ghế Bàn Cửa Sổ Poirot',
        seatX: 4.45, seatZ: 1.2, seatYaw: -Math.PI / 2,
        tableX: 2.95, tableY: 0.76, tableZ: 1.2,
        waiterX: 1.35, waiterZ: 1.2,
      },
      {
        id: 'POIROT_SEAT_2',
        label: 'Ghế Bàn Trung Tâm Poirot',
        seatX: -1.05, seatZ: 3.0, seatYaw: Math.PI / 2,
        tableX: 0.2, tableY: 0.76, tableZ: 3.0,
        waiterX: 1.65, waiterZ: 3.0,
      },
    ];

    interactables.push(
      {
        id: 'POIROT_BAR',
        label: 'Quầy Gọi Món Café Poirot',
        hint: 'Chọn món để nhân viên Azusa mang tới bàn',
        x: -3.2,
        z: -1.6,
        radius: 2.5,
        kind: 'SNACK',
      },
      ...restaurantSeats.map((s) => ({
        id: s.id,
        label: s.label,
        hint: 'Ngồi vào bàn để nhân viên đặt món xuống',
        x: s.seatX,
        z: s.seatZ,
        radius: 2.4,
        kind: 'SEAT' as const,
      }))
    );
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

    // Lively Sushi Iroha NPCs (Chef Wakita, waiter Sato, 2 diners)
    buildIndoorNpc({ x: 0, z: -5.0, yaw: 0, shirtHex: 0xf8fafc, pantsHex: 0x0f172a, hairHex: 0x1e293b, hatHex: 0xffffff, apron: true, role: 'CHEF' });
    buildIndoorNpc({ x: 4.5, z: 2.35, yaw: Math.PI, shirtHex: 0x1d4ed8, pantsHex: 0x0f172a, hairHex: 0x27272a, seated: true, role: 'DINER', phase: 0.9 });
    buildIndoorNpc({ x: -4.8, z: 0.25, yaw: Math.PI / 2, shirtHex: 0x059669, pantsHex: 0x1e293b, hairHex: 0x451a03, seated: true, role: 'DINER', phase: 2.1 });
    restaurantWaiterHome = { x: 2.8, z: -2.2, yaw: 0 };
    buildWaiterWithTray(restaurantWaiterHome.x, restaurantWaiterHome.z, restaurantWaiterHome.yaw, 0x1e3a8a, 0x0f172a, 0x18181b);
    restaurantStaffLabel = 'Phục vụ Sato';
    restaurantNpcNames = ['Đầu bếp Wakita', 'Sato', 'Khách Tatami', 'Thực khách'];
    restaurantMenu = [
      { id: 'SUSHI_TUNA', name: 'Set Sushi Cá Ngừ & Cá Hồi', price: 0, energy: 24, dishColor: 0xf43f5e, sideColor: 0xf8fafc, reactionLine: 'Cá tươi tan ngay trong miệng tại Sushi Iroha!' },
      { id: 'SUSHI_EEL', name: 'Sushi Lươn Nướng Unagi', price: 15, energy: 30, dishColor: 0x92400e, sideColor: 0x22c55e, reactionLine: 'Sốt teriyaki thơm lừng khó cưỡng!' },
      { id: 'SUSHI_MISO', name: 'Súp Miso & Trà Xanh Matcha', price: 8, energy: 20, dishColor: 0xd97706, sideColor: 0x16a34a, reactionLine: 'Súp nóng hổi ăn kèm sushi thật tuyệt!' },
      { id: 'SUSHI_SALMON_BELLY', name: 'Sashimi Bụng Cá Hồi Béo Ngậy', price: 0, energy: 36, dishColor: 0xfb7185, sideColor: 0xfef08a, reactionLine: 'Từng lát bụng cá hồi béo mềm tươi ngon xuất sắc!' },
      { id: 'SUSHI_DRAGON_ROLL', name: 'Cơm Cuộn Rồng Đen Sốt Cay', price: 0, energy: 32, dishColor: 0x1e293b, sideColor: 0xef4444, reactionLine: 'Vừa giòn vừa cay nhẹ, ăn một miếng là ghiền!' },
      { id: 'SUSHI_SHRIMP_GYOZA', name: 'Há Cảo Tôm Chiên Giòn Gyoza', price: 0, energy: 28, dishColor: 0xf59e0b, sideColor: 0x84cc16, reactionLine: 'Vỏ giòn rụm, nhân tôm mọng nước thơm phức!' },
    ];
    restaurantSeats = [
      {
        id: 'SUSHI_SEAT_1',
        label: 'Ghế Bàn Tây Sushi Iroha',
        seatX: -4.75, seatZ: 1.55, seatYaw: Math.PI / 2,
        tableX: -3.15, tableY: 0.56, tableZ: 1.2,
        waiterX: -1.65, waiterZ: 1.2,
      },
      {
        id: 'SUSHI_SEAT_2',
        label: 'Đệm Tatami Đông Sushi Iroha',
        seatX: 4.5, seatZ: 0.05, seatYaw: 0,
        tableX: 4.5, tableY: 0.46, tableZ: 0.95,
        waiterX: 2.8, waiterZ: 0.4,
      },
    ];

    interactables.push(
      {
        id: 'SUSHI_EAT',
        label: 'Quầy Gọi Món Sushi Iroha',
        hint: 'Chọn món để nhân viên Sato mang tới bàn',
        x: 0,
        z: -2.4,
        radius: 2.6,
        kind: 'SNACK',
      },
      ...restaurantSeats.map((s) => ({
        id: s.id,
        label: s.label,
        hint: 'Ngồi vào bàn để nhân viên đặt sushi xuống',
        x: s.seatX,
        z: s.seatZ,
        radius: 2.5,
        kind: 'SEAT' as const,
      }))
    );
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
    addSofa(5.2, 2.6, -Math.PI / 2, 2.2);
    addTableWithTea(3.5, 2.6, 1.15, 1.65, 0.72);
    addPottedPlant(6.6, 5.4);
    addPottedPlant(-6.6, 5.4);

    // Lively Jollibee NPCs (Cashier Linh, Chef, Waiter Minh, 3 seated diners)
    buildIndoorNpc({ x: -1.4, z: -5.2, yaw: 0, shirtHex: 0xdc2626, pantsHex: 0x0f172a, hairHex: 0x18181b, hatHex: 0xfacc15, apron: true, role: 'CHEF' });
    buildIndoorNpc({ x: 1.8, z: -5.2, yaw: 0, shirtHex: 0xef4444, pantsHex: 0x0f172a, hairHex: 0x451a03, hatHex: 0xfacc15, role: 'CHEF', phase: 1.6 });
    buildIndoorNpc({ x: -5.2, z: -0.5, yaw: Math.PI / 2, shirtHex: 0x2563eb, pantsHex: 0x1e293b, hairHex: 0x1e293b, seated: true, role: 'DINER', phase: 0.7 });
    buildIndoorNpc({ x: 5.2, z: -0.5, yaw: -Math.PI / 2, shirtHex: 0xf59e0b, pantsHex: 0x334155, hairHex: 0x3b0764, seated: true, role: 'DINER', phase: 2.3 });
    restaurantWaiterHome = { x: 2.4, z: -2.4, yaw: 0 };
    buildWaiterWithTray(restaurantWaiterHome.x, restaurantWaiterHome.z, restaurantWaiterHome.yaw, 0xdc2626, 0x0f172a, 0x18181b);
    restaurantStaffLabel = 'Nhân viên Minh';
    restaurantNpcNames = ['Thu ngân Linh', 'Bếp trưởng Bee', 'Phục vụ Minh', 'Gia đình khách'];
    restaurantMenu = [
      { id: 'JB_CHICKEN', name: 'Gà Rán Chickenjoy Giòn Tan', price: 0, energy: 26, dishColor: 0xd97706, sideColor: 0xdc2626, reactionLine: 'Gà rán Jollibee giòn rụm chấm sốt gravy siêu ngon!' },
      { id: 'JB_SPAGHETTI', name: 'Mỳ Ý Jolly Spaghetti Phô Mai', price: 12, energy: 28, dishColor: 0xef4444, sideColor: 0xfacc15, reactionLine: 'Mỳ Ý ngọt béo đúng vị Jollibee!' },
      { id: 'JB_BURGER_STEAK', name: 'Cơm Bò Sốt Nấm Burger Steak', price: 15, energy: 32, dishColor: 0x78350f, sideColor: 0xfef3c7, reactionLine: 'Cơm bò nóng hổi no căng bụng luôn!' },
      { id: 'JB_MANGO_PIE', name: 'Bánh Đào Xoài & Kem Sundae', price: 8, energy: 20, dishColor: 0xfbbf24, sideColor: 0xf8fafc, reactionLine: 'Vỏ bánh chiên giòn nhân xoài đào thơm ngọt!' },
      { id: 'JB_CRISPY_CHICKEN_RICE', name: 'Cơm Gà Xối Mỡ Da Giòn', price: 0, energy: 36, dishColor: 0xb45309, sideColor: 0xfef08a, reactionLine: 'Da gà nổ giòn rụm ăn cùng cơm nóng quá đã!' },
      { id: 'JB_SPICY_NOODLE_7', name: 'Mỳ Cay 7 Cấp Độ Hải Sản', price: 0, energy: 38, dishColor: 0xdc2626, sideColor: 0xf97316, reactionLine: 'Cay xé lưỡi mà ngon chảy nước mắt luôn!' },
      { id: 'JB_BOBA_MILKTEA', name: 'Trà Sữa Trân Châu Đường Đen', price: 0, energy: 24, dishColor: 0x451a03, sideColor: 0xfde68a, reactionLine: 'Trân châu dai giòn, sữa béo ngọt cực đã khát!' },
      { id: 'JB_CHEESE_POPCORN', name: 'Gà Viên Lắc Phô Mai & Khoai Lắc', price: 0, energy: 29, dishColor: 0xfacc15, sideColor: 0xd97706, reactionLine: 'Phủ đầy bột phô mai béo ngậy ăn vặt hết sẩy!' },
    ];
    restaurantSeats = [
      {
        id: 'JB_SEAT_WEST',
        label: 'Ghế Bàn Trái Jollibee',
        seatX: -5.1, seatZ: 2.6, seatYaw: Math.PI / 2,
        tableX: -3.65, tableY: 0.76, tableZ: 2.6,
        waiterX: -2.0, waiterZ: 2.6,
      },
      {
        id: 'JB_SEAT_EAST',
        label: 'Ghế Bàn Phải Jollibee',
        seatX: 5.1, seatZ: 2.6, seatYaw: -Math.PI / 2,
        tableX: 3.65, tableY: 0.76, tableZ: 2.6,
        waiterX: 2.0, waiterZ: 2.6,
      },
    ];

    interactables.push(
      {
        id: 'JOLLIBEE_COUNTER_SPOT',
        label: 'Quầy Gọi Món Jollibee',
        hint: 'Chọn món để nhân viên Minh giao tới bàn',
        x: 0,
        z: -2.4,
        radius: 2.6,
        kind: 'SNACK',
      },
      ...restaurantSeats.map((s) => ({
        id: s.id,
        label: s.label,
        hint: 'Ngồi vào bàn để nhân viên đặt đồ ăn xuống',
        x: s.seatX,
        z: s.seatZ,
        radius: 2.5,
        kind: 'SEAT' as const,
      }))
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
  } else if (theme === 'JAPANESE_RESTAURANT') {
    const crimsonMat = track(new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.55 }));
    const goldMat = track(new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.35, metalness: 0.6 }));
    const tatamiMat = track(
      new THREE.MeshStandardMaterial({ map: track(createTatamiTexture(maxAniso)), roughness: 0.88 })
    );
    const lanternMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xef4444,
        emissive: 0xdc2626,
        emissiveIntensity: 0.9,
        roughness: 0.4,
      })
    );

    // Ramen & Teppanyaki Open Counter along North Wall
    const ramenCounter = new THREE.Mesh(unitBox, trimWoodMat);
    ramenCounter.scale.set(9.2, 1.05, 1.4);
    ramenCounter.position.set(0, 0.525, -4.1);
    const ramenTop = new THREE.Mesh(unitBox, lightWoodMat);
    ramenTop.scale.set(9.4, 0.14, 1.55);
    ramenTop.position.set(0, 1.08, -4.1);
    const noren = new THREE.Mesh(unitBox, crimsonMat);
    noren.scale.set(8.4, 0.85, 0.14);
    noren.position.set(0, 2.75, -4.7);
    root.add(ramenCounter, ramenTop, noren);
    addBoxCollider('SAKURA_COUNTER', 0, -4.1, 9.4, 1.6);

    // Wooden Bar Stools
    for (let sx = -3.2; sx <= 3.2; sx += 1.6) {
      const stool = new THREE.Mesh(unitCyl, crimsonMat);
      stool.scale.set(0.55, 0.65, 0.55);
      stool.position.set(sx, 0.325, -2.9);
      root.add(stool);
    }

    // Hanging Chochin Lanterns
    for (const lx of [-4.2, -1.4, 1.4, 4.2]) {
      const l = new THREE.Mesh(track(new THREE.SphereGeometry(0.32, 10, 8)), lanternMat);
      l.scale.set(0.85, 1.25, 0.85);
      l.position.set(lx, 3.25, -2.2);
      root.add(l);
    }

    // Side Tatami Dining Booths (East & West)
    [-5.0, 5.0].forEach((tx) => {
      const mat = new THREE.Mesh(unitBox, tatamiMat);
      mat.scale.set(4.2, 0.08, 6.2);
      mat.position.set(tx, 0.04, 1.2);
      root.add(mat);
      addTableWithTea(tx, 0.1, 1.4, 2.2, 0.48);
      addTableWithTea(tx, 2.8, 1.4, 2.2, 0.48);
    });

    // Golden Decorative Folding Screen
    const screen = new THREE.Mesh(unitBox, goldMat);
    screen.scale.set(4.6, 2.2, 0.16);
    screen.position.set(0, 1.35, -halfD + 0.16);
    root.add(screen);
    addPottedPlant(-6.6, 5.2);
    addPottedPlant(6.6, 5.2);

    // Lively Sakura Tei Japanese Restaurant NPCs (Chef Kenji, Waiter Yuki, 3 diners)
    buildIndoorNpc({ x: 0, z: -5.2, yaw: 0, shirtHex: 0x0f172a, pantsHex: 0x0f172a, hairHex: 0x18181b, hatHex: 0xef4444, apron: true, role: 'CHEF' });
    buildIndoorNpc({ x: -3.2, z: -2.9, yaw: Math.PI, shirtHex: 0x7c3aed, pantsHex: 0x1e293b, hairHex: 0x1e293b, seated: true, role: 'DINER', phase: 0.4 });
    buildIndoorNpc({ x: -5.0, z: -0.95, yaw: 0, shirtHex: 0x0d9488, pantsHex: 0x1e293b, hairHex: 0x451a03, seated: true, role: 'DINER', phase: 1.7 });
    buildIndoorNpc({ x: 5.0, z: -0.95, yaw: 0, shirtHex: 0xe11d48, pantsHex: 0x1e293b, hairHex: 0x27272a, seated: true, role: 'DINER', phase: 2.8 });
    restaurantWaiterHome = { x: 2.6, z: -2.2, yaw: 0 };
    buildWaiterWithTray(restaurantWaiterHome.x, restaurantWaiterHome.z, restaurantWaiterHome.yaw, 0x991b1b, 0x0f172a, 0x18181b);
    restaurantStaffLabel = 'Nhân viên Yuki';
    restaurantNpcNames = ['Bếp trưởng Kenji', 'Yuki', 'Khách Ramen', 'Đôi bạn Tatami'];
    restaurantMenu = [
      { id: 'JP_RAMEN', name: 'Ramen Tonkotsu Trứng Lòng Đào', price: 0, energy: 28, dishColor: 0xf59e0b, sideColor: 0xef4444, reactionLine: 'Nước dùng xương hầm béo ngậy ấm sực cả người!' },
      { id: 'JP_UNAGI', name: 'Cơm Lươn Nướng Unadon Hoàng Kim', price: 18, energy: 34, dishColor: 0x78350f, sideColor: 0xfef3c7, reactionLine: 'Thịt lươn mềm ngọt đúng chuẩn nhà hàng Sakura Tei!' },
      { id: 'JP_SUKIYAKI', name: 'Lẩu Bò Wagyu Sukiyaki Nóng Hổi', price: 22, energy: 38, dishColor: 0xb91c1c, sideColor: 0x84cc16, reactionLine: 'Thịt bò mềm tan thấm sốt sukiyaki đậm đà!' },
      { id: 'JP_TAKOYAKI', name: 'Bánh Bạch Tuộc Takoyaki & Trà Matcha', price: 10, energy: 24, dishColor: 0xd97706, sideColor: 0x16a34a, reactionLine: 'Bạch tuộc giòn sần sật, matcha thanh mát!' },
      { id: 'JP_BLACK_RAMEN', name: 'Ramen Tỏi Đen Black Garlic Xá Xíu', price: 0, energy: 36, dishColor: 0x18181b, sideColor: 0xfbbf24, reactionLine: 'Hương tỏi đen phi thơm lừng quyện nước súp đậm vị!' },
      { id: 'JP_CHEESE_TAKO', name: 'Takoyaki Phô Mai Chảy Kéo Sợi', price: 0, energy: 28, dishColor: 0xfacc15, sideColor: 0xd97706, reactionLine: 'Phô mai tan chảy béo ngậy kéo sợi siêu thích!' },
      { id: 'JP_OKONOMIYAKI', name: 'Bánh Xèo Nhật Okonomiyaki Osaka', price: 0, energy: 34, dishColor: 0x92400e, sideColor: 0x22c55e, reactionLine: 'Đậm vị Osaka của Heiji luôn, ngon tuyệt!' },
      { id: 'JP_WAGYU_BBQ', name: 'Thịt Nướng Wagyu Yakiniku Chảo Gang', price: 0, energy: 44, dishColor: 0x7f1d1d, sideColor: 0xf59e0b, reactionLine: 'Bò Wagyu nướng cháy cạnh mềm tan trong miệng!' },
    ];
    restaurantSeats = [
      {
        id: 'SAKURA_SEAT_WEST',
        label: 'Bàn Tatami Tây Sakura Tei',
        seatX: -4.95, seatZ: 4.15, seatYaw: Math.PI,
        tableX: -5.0, tableY: 0.52, tableZ: 3.1,
        waiterX: -3.2, waiterZ: 2.8,
      },
      {
        id: 'SAKURA_SEAT_EAST',
        label: 'Bàn Tatami Đông Sakura Tei',
        seatX: 4.95, seatZ: 4.15, seatYaw: Math.PI,
        tableX: 5.0, tableY: 0.52, tableZ: 3.1,
        waiterX: 3.2, waiterZ: 2.8,
      },
    ];

    interactables.push(
      {
        id: 'SAKURA_RAMEN_BAR',
        label: 'Quầy Gọi Món Sakura Tei',
        hint: 'Chọn món Nhật để nhân viên Yuki bưng tới bàn',
        x: 0,
        z: -2.2,
        radius: 2.5,
        kind: 'SNACK',
      },
      ...restaurantSeats.map((s) => ({
        id: s.id,
        label: s.label,
        hint: 'Ngồi vào bàn tatami để nhân viên đặt đồ ăn xuống',
        x: s.seatX,
        z: s.seatZ,
        radius: 2.5,
        kind: 'SEAT' as const,
      }))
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
  const seatRingMat = track(
    new THREE.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.72, side: THREE.DoubleSide })
  );
  const markerRings: THREE.Mesh[] = [exitRing];
  const seatMarkerRings: THREE.Mesh[] = [];
  for (const item of interactables) {
    if (item.kind === 'EXIT') continue;
    const mat =
      item.kind === 'CLUE'
        ? clueRingMat
        : item.kind === 'SEAT'
          ? seatRingMat
          : chillRingMat;
    const ring = new THREE.Mesh(markerRingGeo, mat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(item.x, 0.032, item.z);
    root.add(ring);
    markerRings.push(ring);
    if (item.kind === 'SEAT') seatMarkerRings.push(ring);
  }

  // Build waiter-delivery state controller for restaurants
  let restaurantController: IndoorRestaurantController | null = null;
  if (waiterRig && restaurantSeats.length > 0 && tableDishGroup && tableDishMain && tableDishSide) {
    const rig = waiterRig;
    const tdGroup = tableDishGroup;
    const tdMain = tableDishMain;
    const tdSide = tableDishSide;
    let servingTimer = 0;

    const moveWaiterToward = (tx: number, tz: number, speed: number, dt: number): boolean => {
      const dx = tx - rig.group.position.x;
      const dz = tz - rig.group.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist <= 0.14) {
        rig.group.position.x = tx;
        rig.group.position.z = tz;
        return true;
      }
      const stepDist = Math.min(dist, speed * dt);
      rig.group.position.x += (dx / dist) * stepDist;
      rig.group.position.z += (dz / dist) * stepDist;
      rig.group.rotation.y = Math.atan2(dx, dz);
      // Slight walking bob
      rig.group.position.y = Math.abs(Math.sin(performance.now() * 0.011)) * 0.06;
      return false;
    };

    const ctrl: IndoorRestaurantController = {
      theme,
      staffLabel: restaurantStaffLabel,
      npcNames: restaurantNpcNames,
      menu: restaurantMenu,
      seats: restaurantSeats,
      stage: 'IDLE',
      activeDish: null,
      activeSeatId: null,
      orderDish(dish: RestaurantDish) {
        ctrl.activeDish = dish;
        ctrl.activeSeatId = null;
        ctrl.stage = 'ORDERED_WAIT_SEAT';
        tdGroup.visible = false;
        (rig.dishMesh.material as THREE.MeshStandardMaterial).color.setHex(dish.dishColor);
        (rig.sideMesh.material as THREE.MeshStandardMaterial).color.setHex(dish.sideColor);
        (tdMain.material as THREE.MeshStandardMaterial).color.setHex(dish.dishColor);
        (tdSide.material as THREE.MeshStandardMaterial).color.setHex(dish.sideColor);
        rig.trayGroup.visible = true;
      },
      assignSeat(seatId: string) {
        if (!ctrl.activeDish) return;
        if (ctrl.stage === 'ORDERED_WAIT_SEAT' || ctrl.stage === 'WAITER_DELIVERING') {
          ctrl.activeSeatId = seatId;
          ctrl.stage = 'WAITER_DELIVERING';
        }
      },
      consumeFood() {
        if (ctrl.stage !== 'SERVED_READY' || !ctrl.activeDish) return null;
        const dish = ctrl.activeDish;
        tdGroup.visible = false;
        ctrl.activeDish = null;
        ctrl.activeSeatId = null;
        ctrl.stage = 'IDLE';
        return dish;
      },
      step(_elapsed: number, dt: number, seatedSeatId: string | null) {
        let justPlacedFood = false;
        let waiterMessage: string | null = null;

        // If player just sat down while order awaits seat, waiter immediately delivers to THAT table!
        if (ctrl.stage === 'ORDERED_WAIT_SEAT' && seatedSeatId) {
          ctrl.assignSeat(seatedSeatId);
        }

        // Highlight seat rings brighter when waiting for player to sit
        const awaitingSeat = ctrl.stage === 'ORDERED_WAIT_SEAT';
        seatRingMat.color.setHex(awaitingSeat ? 0xfacc15 : 0x34d399);
        seatRingMat.opacity = awaitingSeat ? 0.95 : 0.62;

        if (ctrl.stage === 'WAITER_DELIVERING' && ctrl.activeSeatId) {
          const seat = ctrl.seats.find((s) => s.id === ctrl.activeSeatId);
          if (seat) {
            // Walk via center aisle waypoint (x = 0) if waiter is far across room
            const needAisle =
              Math.abs(rig.group.position.z - seat.waiterZ) > 1.8 &&
              Math.abs(rig.group.position.x - 0) > 1.6 &&
              Math.sign(rig.group.position.x || 1) !== Math.sign(seat.waiterX || 1);
            const targetX = needAisle ? 0 : seat.waiterX;
            const targetZ = needAisle ? Math.min(seat.waiterZ, 0.2) : seat.waiterZ;
            const arrived = moveWaiterToward(targetX, targetZ, 2.7, dt);
            if (!needAisle && arrived) {
              rig.group.rotation.y = Math.atan2(
                seat.tableX - rig.group.position.x,
                seat.tableZ - rig.group.position.z
              );
              rig.group.position.y = 0;
              servingTimer = 0.55;
              ctrl.stage = 'SERVING_DROP';
            }
          }
        } else if (ctrl.stage === 'SERVING_DROP' && ctrl.activeSeatId) {
          const seat = ctrl.seats.find((s) => s.id === ctrl.activeSeatId);
          servingTimer -= dt;
          rig.trayGroup.position.z = 0.42 + (1 - Math.max(0, servingTimer / 0.55)) * 0.26;
          if (servingTimer <= 0 && seat) {
            rig.trayGroup.visible = false;
            rig.trayGroup.position.z = 0.42;
            tdGroup.position.set(seat.tableX, seat.tableY + 0.02, seat.tableZ);
            tdGroup.visible = true;
            ctrl.stage = 'SERVED_READY';
            justPlacedFood = true;
            waiterMessage = `${restaurantStaffLabel}: "Mời quý khách dùng ${ctrl.activeDish?.name}!"`;
          }
        } else if (ctrl.stage === 'SERVED_READY' || ctrl.stage === 'IDLE') {
          const back = moveWaiterToward(restaurantWaiterHome.x, restaurantWaiterHome.z, 2.1, dt);
          if (back) {
            rig.group.position.y = 0;
            rig.group.rotation.y = restaurantWaiterHome.yaw;
          }
        } else if (ctrl.stage === 'ORDERED_WAIT_SEAT') {
          // Wait near counter with tray ready & gently bobbing
          const atHome = moveWaiterToward(restaurantWaiterHome.x, restaurantWaiterHome.z + 0.35, 1.8, dt);
          if (atHome) {
            rig.group.position.y = 0;
            rig.group.rotation.y = 0;
          }
        }

        return { justPlacedFood, waiterMessage };
      },
    };
    restaurantController = ctrl;
  }

  const update = (elapsed: number) => {
    const pulse = 1 + 0.08 * Math.sin(elapsed * 3.6);
    for (const r of markerRings) {
      r.scale.set(pulse, pulse, 1);
    }
    if (restaurantController?.stage === 'ORDERED_WAIT_SEAT') {
      const seatPulse = 1.12 + 0.16 * Math.sin(elapsed * 6.5);
      for (const r of seatMarkerRings) {
        r.scale.set(seatPulse, seatPulse, 1);
      }
    }
    for (const npc of animatedIndoorNpcs) {
      if (npc.role === 'CHEF') {
        npc.armR.rotation.x = -0.35 + Math.sin(elapsed * 4.2 + npc.phase) * 0.25;
        npc.group.position.y = npc.baseY + Math.abs(Math.sin(elapsed * 2.2 + npc.phase)) * 0.025;
      } else if (npc.role === 'DINER') {
        npc.group.rotation.y = npc.baseYaw + Math.sin(elapsed * 0.9 + npc.phase) * 0.14;
        npc.armR.rotation.x = -0.45 + Math.sin(elapsed * 2.0 + npc.phase) * 0.22;
      }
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
    restaurant: restaurantController,
    update,
    dispose,
  };
}
