import * as THREE from 'three';
import { ProceduralTextureSet } from './proceduralTextures';
import {
  applyWaterRippleShader,
  createLightShaftMaterial,
  createLuminolSweepMaterial,
} from './customShaders';

export interface CameraPreset {
  position: [number, number, number];
  target: [number, number, number];
  label: string;
}

export interface HotspotAnchor {
  hotspotId: string;
  sceneIndex: number;
  group: THREE.Group;
  ringMesh: THREE.Mesh;
  beaconMesh: THREE.Mesh;
  labelOffset: THREE.Vector3;
}

export interface LuminolEntry {
  material: THREE.MeshStandardMaterial;
  normalEmissive: THREE.Color;
  normalIntensity: number;
  uvEmissive: THREE.Color;
  uvIntensity: number;
}

export interface WalkBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface RoomBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

export type ObstacleCollider =
  | { type: 'box'; minX: number; maxX: number; minZ: number; maxZ: number }
  | { type: 'circle'; x: number; z: number; radius: number };

export interface BuiltCrimeScene {
  root: THREE.Group;
  hotspotAnchors: HotspotAnchor[];
  luminolEntries: LuminolEntry[];
  cameraPresets: Record<number, CameraPreset>;
  walkBounds: WalkBounds;
  roomBounds: RoomBounds;
  obstacles: ObstacleCollider[];
  spawnPoints: Record<number, [number, number]>;
  keyLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  accentLight: THREE.PointLight;
  normalLighting: {
    bg: number;
    fogColor: number;
    fogNear: number;
    fogFar: number;
    keyColor: number;
    keyIntensity: number;
    hemiSky: number;
    hemiGround: number;
    hemiIntensity: number;
    accentColor: number;
    accentIntensity: number;
  };
  uvLighting: {
    bg: number;
    fogColor: number;
    keyColor: number;
    keyIntensity: number;
    hemiSky: number;
    hemiGround: number;
    hemiIntensity: number;
    accentColor: number;
    accentIntensity: number;
  };
  setShaderControls: (lightShaftIntensity: number, luminolActive: boolean) => void;
  update: (elapsed: number, dt: number) => void;
}

function addVolumetricLightShaft(
  root: THREE.Group,
  list: THREE.ShaderMaterial[],
  x: number,
  y: number,
  z: number,
  rotZ: number,
  rotX: number,
  colorHex: number,
  opacity = 0.2
) {
  const mat = createLightShaftMaterial(colorHex, opacity);
  list.push(mat);
  const beam = new THREE.Mesh(new THREE.ConeGeometry(1.75, 5.8, 24, 1, true), mat);
  beam.position.set(x, y, z);
  beam.rotation.z = rotZ;
  beam.rotation.x = rotX;
  root.add(beam);
}

function addContactShadow(parent: THREE.Group, tex: THREE.Texture, radius: number, y = 0.012) {
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
    opacity: 0.72,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2, radius * 2), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = y;
  parent.add(mesh);
}

function attachHotspotBeacon(
  group: THREE.Group,
  hotspotId: string,
  sceneIndex: number,
  ringRadius: number,
  beaconY: number,
  labelY: number
): HotspotAnchor {
  group.userData.hotspotId = hotspotId;
  group.userData.sceneIndex = sceneIndex;

  // Tag all child meshes for raycasting
  group.traverse((obj) => {
    obj.userData.hotspotId = hotspotId;
  });

  // Ground indicator ring
  const ringGeo = new THREE.RingGeometry(ringRadius * 0.78, ringRadius, 32);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xef4444,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.85,
  });
  const ringMesh = new THREE.Mesh(ringGeo, ringMat);
  ringMesh.rotation.x = -Math.PI / 2;
  ringMesh.position.y = 0.028;
  ringMesh.userData.hotspotId = hotspotId;
  group.add(ringMesh);

  // Floating diamond reticle
  const beaconGeo = new THREE.OctahedronGeometry(0.14, 0);
  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0xfde047,
    emissive: new THREE.Color(0xdc2626),
    emissiveIntensity: 0.62,
    roughness: 0.35,
    metalness: 0.2,
  });
  const beaconMesh = new THREE.Mesh(beaconGeo, beaconMat);
  beaconMesh.position.y = beaconY;
  beaconMesh.userData.baseY = beaconY;
  beaconMesh.userData.hotspotId = hotspotId;
  group.add(beaconMesh);

  // Invisible slightly larger hit proxy cylinder for effortless clicking
  const hitProxy = new THREE.Mesh(
    new THREE.CylinderGeometry(Math.max(0.45, ringRadius * 0.85), Math.max(0.45, ringRadius * 0.85), Math.max(0.7, beaconY + 0.3), 12),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitProxy.position.y = Math.max(0.35, (beaconY + 0.3) * 0.5);
  hitProxy.userData.hotspotId = hotspotId;
  group.add(hitProxy);

  return {
    hotspotId,
    sceneIndex,
    group,
    ringMesh,
    beaconMesh,
    labelOffset: new THREE.Vector3(0, labelY, 0),
  };
}

function createStylizedPlant(x: number, z: number, potColor = 0x9a3412, leafColor = 0x15803d): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const pot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.17, 0.36, 16),
    new THREE.MeshStandardMaterial({ color: potColor, roughness: 0.65 })
  );
  pot.position.y = 0.18;
  pot.castShadow = true;
  g.add(pot);

  const soil = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.22, 0.04, 14),
    new THREE.MeshStandardMaterial({ color: 0x3b2314, roughness: 0.95 })
  );
  soil.position.y = 0.35;
  g.add(soil);

  const leafMat = new THREE.MeshStandardMaterial({ color: leafColor, roughness: 0.72 });
  const clusters: Array<[number, number, number, number]> = [
    [0, 0.65, 0, 0.24],
    [-0.14, 0.54, 0.1, 0.17],
    [0.15, 0.56, -0.08, 0.18],
    [0.04, 0.78, 0.09, 0.15],
  ];
  for (const [lx, ly, lz, r] of clusters) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 12), leafMat);
    puff.scale.set(1.0, 0.85, 1.0);
    puff.position.set(lx, ly, lz);
    puff.castShadow = true;
    g.add(puff);
  }
  return g;
}

function registerLuminol(
  list: LuminolEntry[],
  material: THREE.MeshStandardMaterial,
  uvHex: number,
  uvIntensity = 1.4
) {
  list.push({
    material,
    normalEmissive: material.emissive.clone(),
    normalIntensity: material.emissiveIntensity,
    uvEmissive: new THREE.Color(uvHex),
    uvIntensity,
  });
}

function createTokyoTowerDistant(x: number, y: number, z: number): THREE.Group {
  const tower = new THREE.Group();
  tower.position.set(x, y, z);

  const orangeMat = new THREE.MeshStandardMaterial({
    color: 0xea580c,
    emissive: new THREE.Color(0xc2410c),
    emissiveIntensity: 0.48,
    roughness: 0.45,
    metalness: 0.4,
  });
  const whiteMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    emissive: new THREE.Color(0xfef3c7),
    emissiveIntensity: 0.42,
    roughness: 0.4,
  });

  // Base 4 legs
  const legOffsets = [
    [-1.1, -1.1],
    [1.1, -1.1],
    [-1.1, 1.1],
    [1.1, 1.1],
  ];
  for (const [lx, lz] of legOffsets) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, 5.2, 6), orangeMat);
    leg.position.set(lx * 0.7, 2.5, lz * 0.7);
    leg.lookAt(x, y + 6.5, z);
    // Keep vertical taper cleanly via tilted box/cylinder relative to tower
    leg.rotation.set(lz * 0.14, 0, -lx * 0.14);
    tower.add(leg);
  }

  // Main deck + upper shaft + spire
  const deck1 = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.55, 1.7), whiteMat);
  deck1.position.y = 4.9;
  tower.add(deck1);

  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.55, 4.6, 8), orangeMat);
  shaft.position.y = 7.4;
  tower.add(shaft);

  const deck2 = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.4, 0.95), whiteMat);
  deck2.position.y = 8.4;
  tower.add(deck2);

  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.14, 3.2, 8), whiteMat);
  spire.position.y = 11.2;
  tower.add(spire);

  return tower;
}

function createGearWheel(radius: number, thickness: number, teeth: number, mat: THREE.Material): THREE.Group {
  const gear = new THREE.Group();
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, thickness, 24), mat);
  rim.rotation.x = Math.PI / 2;
  gear.add(rim);

  const hub = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.28, radius * 0.28, thickness * 1.35, 16), mat);
  hub.rotation.x = Math.PI / 2;
  gear.add(hub);

  const toothW = (Math.PI * 2 * radius) / (teeth * 2.2);
  for (let i = 0; i < teeth; i++) {
    const angle = (i / teeth) * Math.PI * 2;
    const tooth = new THREE.Mesh(new THREE.BoxGeometry(toothW, radius * 0.22, thickness * 0.9), mat);
    tooth.position.set(Math.cos(angle) * (radius + radius * 0.08), Math.sin(angle) * (radius + radius * 0.08), 0);
    tooth.rotation.z = angle - Math.PI / 2;
    gear.add(tooth);
  }
  return gear;
}

function buildCase1Scene(textures: ProceduralTextureSet): BuiltCrimeScene {
  const root = new THREE.Group();
  const hotspotAnchors: HotspotAnchor[] = [];
  const luminolEntries: LuminolEntry[] = [];

  // Lighting (soft balanced stylized illumination, zero harsh glare)
  const hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x291a10, 0.62);
  root.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xffe8cc, 1.35);
  keyLight.position.set(5.5, 9.5, 6.5);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.near = 1;
  keyLight.shadow.camera.far = 26;
  keyLight.shadow.camera.left = -9;
  keyLight.shadow.camera.right = 9;
  keyLight.shadow.camera.top = 7;
  keyLight.shadow.camera.bottom = -7;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.02;
  root.add(keyLight);

  const accentLight = new THREE.PointLight(0xf59e0b, 1.35, 12);
  accentLight.position.set(-0.5, 3.2, -0.5);
  root.add(accentLight);

  // Materials (Realistic PBR with bump maps, plaster & coffered ceilings)
  const floorMat = new THREE.MeshStandardMaterial({
    map: textures.hardwood,
    bumpMap: textures.woodBump,
    bumpScale: 0.015,
    roughness: 0.48,
    metalness: 0.04,
  });
  const rugMat = new THREE.MeshStandardMaterial({ map: textures.persianRug, color: 0xc2b296, roughness: 0.94, metalness: 0.0 });
  const wallMat = new THREE.MeshStandardMaterial({ map: textures.wallPlaster, roughness: 0.82, metalness: 0.02 });
  const ceilingMat = new THREE.MeshStandardMaterial({ map: textures.ceilingCoffer, roughness: 0.86, metalness: 0.02 });
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x452214,
    bumpMap: textures.woodBump,
    bumpScale: 0.01,
    roughness: 0.46,
    metalness: 0.05,
  });
  const brassMat = new THREE.MeshStandardMaterial({ map: textures.brushedBrass, roughness: 0.25, metalness: 0.88 });
  const balconyFloorMat = new THREE.MeshStandardMaterial({ map: textures.stoneTile, roughness: 0.56, metalness: 0.08 });
  const railMat = new THREE.MeshStandardMaterial({ color: 0x263142, roughness: 0.34, metalness: 0.82 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xbfe2f7,
    transparent: true,
    opacity: 0.22,
    roughness: 0.06,
    metalness: 0.14,
  });

  // Interior Floor
  const floor = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.2, 9.2), floorMat);
  floor.position.set(-0.8, -0.1, 0);
  floor.receiveShadow = true;
  root.add(floor);

  // Persian Rug
  const rug = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.025, 4.4), rugMat);
  rug.position.set(0.5, 0.0125, 0.6);
  rug.receiveShadow = true;
  root.add(rug);

  // Back Wall (spanning full Study + Enclosed Sunroom Balcony x: -5.9 .. 8.2)
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(14.3, 4.2, 0.26), wallMat);
  backWall.position.set(1.15, 2.1, -4.6);
  backWall.receiveShadow = true;
  root.add(backWall);

  // Front Wall (enclosed entrance wall z = +4.6)
  const frontWall = new THREE.Mesh(new THREE.BoxGeometry(14.3, 4.2, 0.26), wallMat);
  frontWall.position.set(1.15, 2.1, 4.6);
  frontWall.receiveShadow = true;
  root.add(frontWall);

  // Front Entrance Mahogany Double Doors + Brass Handles (inside z = 4.45)
  const entryTrim = new THREE.Mesh(new THREE.BoxGeometry(2.1, 2.85, 0.12), woodMat);
  entryTrim.position.set(-1.3, 1.425, 4.44);
  root.add(entryTrim);
  const entryDoorL = new THREE.Mesh(new THREE.BoxGeometry(0.92, 2.68, 0.08), woodMat);
  entryDoorL.position.set(-1.78, 1.34, 4.41);
  root.add(entryDoorL);
  const entryDoorR = new THREE.Mesh(new THREE.BoxGeometry(0.92, 2.68, 0.08), woodMat);
  entryDoorR.position.set(-0.82, 1.34, 4.41);
  root.add(entryDoorR);
  for (const hx of [-1.42, -1.18]) {
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.22, 10), brassMat);
    handle.position.set(hx, 1.18, 4.35);
    root.add(handle);
  }

  // Left Wall
  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.26, 4.2, 9.4), wallMat);
  leftWall.position.set(-5.9, 2.1, 0);
  leftWall.receiveShadow = true;
  root.add(leftWall);

  // Architectural Baseboards & Crown Moldings
  const baseboardBack = new THREE.Mesh(new THREE.BoxGeometry(14.1, 0.16, 0.06), woodMat);
  baseboardBack.position.set(1.15, 0.08, -4.45);
  root.add(baseboardBack);
  const baseboardFront = new THREE.Mesh(new THREE.BoxGeometry(14.1, 0.16, 0.06), woodMat);
  baseboardFront.position.set(1.15, 0.08, 4.45);
  root.add(baseboardFront);
  const baseboardLeft = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.16, 9.1), woodMat);
  baseboardLeft.position.set(-5.75, 0.08, 0);
  root.add(baseboardLeft);

  // Study Coffered Ceiling (x: -5.9 .. 4.2, y = 4.2) + Brass Chandelier
  const studyCeiling = new THREE.Mesh(new THREE.BoxGeometry(10.3, 0.22, 9.4), ceilingMat);
  studyCeiling.position.set(-0.8, 4.22, 0);
  studyCeiling.receiveShadow = true;
  root.add(studyCeiling);

  const chandelierGroup = new THREE.Group();
  chandelierGroup.position.set(-0.3, 4.1, 0.0);
  const cRod = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.42, 10), brassMat);
  cRod.position.y = -0.21;
  chandelierGroup.add(cRod);
  const cRing = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.03, 10, 28), brassMat);
  cRing.rotation.x = Math.PI / 2;
  cRing.position.y = -0.42;
  chandelierGroup.add(cRing);
  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: new THREE.Color(0xf59e0b),
    emissiveIntensity: 0.72,
    roughness: 0.25,
  });
  for (let b = 0; b < 6; b++) {
    const ang = (b / 6) * Math.PI * 2;
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 10), bulbMat);
    bulb.position.set(Math.cos(ang) * 0.55, -0.36, Math.sin(ang) * 0.55);
    chandelierGroup.add(bulb);
  }
  root.add(chandelierGroup);

  // Warm secondary fill light near study ceiling & balcony
  const balconyFill = new THREE.PointLight(0x93c5fd, 0.75, 10);
  balconyFill.position.set(6.0, 3.4, 0.0);
  root.add(balconyFill);

  // Balcony Floor & Enclosed Sunroom Glass Curtain Wall (x: 4.3 .. 8.2)
  const balconyFloor = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.2, 9.2), balconyFloorMat);
  balconyFloor.position.set(6.2, -0.1, 0);
  balconyFloor.receiveShadow = true;
  root.add(balconyFloor);

  // Conservatory Roof over Balcony (opaque dark night architectural glass + steel rafters so no void is visible)
  const balconyRoof = new THREE.Mesh(
    new THREE.BoxGeometry(4.2, 0.2, 9.4),
    new THREE.MeshStandardMaterial({ color: 0x0d1526, roughness: 0.35, metalness: 0.5 })
  );
  balconyRoof.position.set(6.2, 4.22, 0);
  root.add(balconyRoof);
  for (let rz = -3.8; rz <= 3.8; rz += 1.9) {
    const rafter = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.14, 0.14), railMat);
    rafter.position.set(6.2, 4.05, rz);
    root.add(rafter);
  }

  // Interior Glass Partition Wall with Sliding Door Gap
  const glassTopBeam = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.52, 9.2), wallMat);
  glassTopBeam.position.set(4.2, 3.85, 0);
  root.add(glassTopBeam);

  const glassPaneLeft = new THREE.Mesh(new THREE.BoxGeometry(0.06, 3.6, 3.4), glassMat);
  glassPaneLeft.position.set(4.2, 1.8, -2.8);
  root.add(glassPaneLeft);

  const glassPaneRight = new THREE.Mesh(new THREE.BoxGeometry(0.06, 3.6, 3.2), glassMat);
  glassPaneRight.position.set(4.2, 1.8, 2.9);
  root.add(glassPaneRight);

  // Right Exterior Balcony Parapet + Floor-to-Ceiling Panoramic Window Wall (x = 8.15)
  const parapet = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.05, 9.2), balconyFloorMat);
  parapet.position.set(8.15, 0.525, 0);
  parapet.receiveShadow = true;
  root.add(parapet);

  const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 9.2), railMat);
  topRail.position.set(8.12, 1.08, 0);
  root.add(topRail);

  const rightCurtainGlass = new THREE.Mesh(new THREE.BoxGeometry(0.05, 3.05, 9.0), glassMat);
  rightCurtainGlass.position.set(8.15, 2.6, 0);
  root.add(rightCurtainGlass);

  for (let rz = -4.2; rz <= 4.2; rz += 1.4) {
    const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.1, 3.1, 0.1), railMat);
    mullion.position.set(8.15, 2.6, rz);
    root.add(mullion);
  }

  // 3D Stylized Executive Desk & Rounded Swivel Chair (Scene 0 context)
  const desk = new THREE.Group();
  desk.position.set(-0.4, 0, -1.5);
  const deskTop = new THREE.Mesh(new THREE.BoxGeometry(2.75, 0.11, 1.3), woodMat);
  deskTop.position.y = 0.84;
  deskTop.castShadow = true;
  deskTop.receiveShadow = true;
  desk.add(deskTop);
  const legPos: Array<[number, number]> = [
    [-1.18, -0.48],
    [1.18, -0.48],
    [-1.18, 0.48],
    [1.18, 0.48],
  ];
  for (const [lx, lz] of legPos) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.04, 0.8, 12), woodMat);
    leg.position.set(lx, 0.4, lz);
    leg.castShadow = true;
    desk.add(leg);
  }
  const drawerUnit = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.64, 16), woodMat);
  drawerUnit.scale.set(0.95, 1.0, 1.3);
  drawerUnit.position.set(-0.88, 0.44, 0);
  drawerUnit.castShadow = true;
  desk.add(drawerUnit);
  // Stylized desk lamp & round brass clock
  const lampShade = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.22, 18), new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.5 }));
  lampShade.position.set(-1.0, 1.32, -0.3);
  desk.add(lampShade);
  const lampStem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.06, 0.42, 12), brassMat);
  lampStem.position.set(-1.0, 1.09, -0.3);
  desk.add(lampStem);
  const clockBody = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.15, 0.09, 18), brassMat);
  clockBody.rotation.x = Math.PI / 2;
  clockBody.position.set(0.75, 1.02, -0.25);
  desk.add(clockBody);

  // Stylized rounded leather executive chair
  const chairMat = new THREE.MeshStandardMaterial({ color: 0x3b1d14, roughness: 0.65 });
  const chairSeat = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.3, 0.1, 18), chairMat);
  chairSeat.position.set(0, 0.52, -0.82);
  chairSeat.castShadow = true;
  desk.add(chairSeat);
  const chairBack = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.36, 6, 14), chairMat);
  chairBack.scale.set(1.15, 1.0, 0.42);
  chairBack.position.set(0, 0.92, -1.04);
  chairBack.castShadow = true;
  desk.add(chairBack);
  const chairPedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.22, 0.48, 12), brassMat);
  chairPedestal.position.set(0, 0.24, -0.82);
  desk.add(chairPedestal);
  root.add(desk);

  // Stylized Potted Plants for warm room depth
  root.add(createStylizedPlant(3.35, -3.75));
  root.add(createStylizedPlant(-5.1, 3.4, 0x334155, 0x166534));

  // Tall Mahogany Bookcase (Scene 2 context)
  const bookcase = new THREE.Group();
  bookcase.position.set(-3.9, 0, -4.15);
  const bcFrame = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.9, 0.65), woodMat);
  bcFrame.position.y = 1.45;
  bcFrame.castShadow = true;
  bcFrame.receiveShadow = true;
  bookcase.add(bcFrame);
  const bookColors = [0x991b1b, 0x1e3a8a, 0x065f46, 0x92400e, 0x4c1d95];
  for (let s = 0; s < 3; s++) {
    for (let b = 0; b < 7; b++) {
      const book = new THREE.Mesh(
        new THREE.BoxGeometry(0.22, 0.42, 0.42),
        new THREE.MeshStandardMaterial({ color: bookColors[(s + b) % bookColors.length], roughness: 0.65 })
      );
      book.position.set(-0.78 + b * 0.25, 0.72 + s * 0.75, 0.16);
      bookcase.add(book);
    }
  }
  root.add(bookcase);

  // Sealed Exterior Tokyo Night Vista Chamber outside Panoramic Window (prevents seeing any void)
  const vistaBackdropMat = new THREE.MeshBasicMaterial({ map: textures.cityPanorama });
  const vistaBackWall = new THREE.Mesh(new THREE.PlaneGeometry(18, 9.5), vistaBackdropMat);
  vistaBackWall.position.set(16.8, 2.2, 0);
  vistaBackWall.rotation.y = -Math.PI / 2;
  root.add(vistaBackWall);

  const vistaSideMat = new THREE.MeshBasicMaterial({ color: 0x090e1c });
  const vistaNorth = new THREE.Mesh(new THREE.PlaneGeometry(10, 9.5), vistaSideMat);
  vistaNorth.position.set(12.5, 2.2, -7.2);
  root.add(vistaNorth);
  const vistaSouth = new THREE.Mesh(new THREE.PlaneGeometry(10, 9.5), vistaSideMat);
  vistaSouth.position.set(12.5, 2.2, 7.2);
  vistaSouth.rotation.y = Math.PI;
  root.add(vistaSouth);
  const vistaTop = new THREE.Mesh(new THREE.PlaneGeometry(10, 15), vistaSideMat);
  vistaTop.position.set(12.5, 6.8, 0);
  vistaTop.rotation.x = Math.PI / 2;
  root.add(vistaTop);
  const vistaBot = new THREE.Mesh(new THREE.PlaneGeometry(10, 15), vistaSideMat);
  vistaBot.position.set(12.5, -2.4, 0);
  vistaBot.rotation.x = -Math.PI / 2;
  root.add(vistaBot);

  root.add(createTokyoTowerDistant(14.5, -2.2, -3.2));

  const snowCount = 150;
  const snowPositions = new Float32Array(snowCount * 3);
  for (let i = 0; i < snowCount; i++) {
    snowPositions[i * 3] = 8.4 + Math.random() * 5.2;
    snowPositions[i * 3 + 1] = Math.random() * 5.2;
    snowPositions[i * 3 + 2] = -4.6 + Math.random() * 9.2;
  }
  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPositions, 3));
  const snowMat = new THREE.PointsMaterial({ color: 0xe2e8f0, size: 0.08, transparent: true, opacity: 0.8 });
  const snowPoints = new THREE.Points(snowGeo, snowMat);
  root.add(snowPoints);

  // ---- HOTSPOT 1: Victim Body & Blood "T" (Scene 0) ----
  {
    const g = new THREE.Group();
    g.position.set(1.4, 0.025, 1.25);
    addContactShadow(g, textures.contactShadow, 1.0);

    const suitMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.82 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xd6b49c, roughness: 0.7 });
    const bloodMat = new THREE.MeshStandardMaterial({
      color: 0x7f1d1d,
      roughness: 0.18,
      metalness: 0.1,
      emissive: new THREE.Color(0x2a0505),
      emissiveIntensity: 0.4,
    });
    registerLuminol(luminolEntries, bloodMat, 0x22d3ee, 3.0);

    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.56, 6, 14), suitMat);
    torso.rotation.z = Math.PI / 2;
    torso.rotation.y = 0.35;
    torso.scale.set(0.65, 1.0, 1.18);
    torso.position.set(0, 0.14, 0);
    torso.castShadow = true;
    g.add(torso);

    const legL = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.52, 6, 10), suitMat);
    legL.rotation.z = Math.PI / 2;
    legL.rotation.y = 0.22;
    legL.position.set(-0.72, 0.09, -0.34);
    legL.castShadow = true;
    g.add(legL);

    const legR = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.52, 6, 10), suitMat);
    legR.rotation.z = Math.PI / 2;
    legR.rotation.y = 0.36;
    legR.position.set(-0.72, 0.09, -0.14);
    legR.castShadow = true;
    g.add(legR);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 18, 16), skinMat);
    head.position.set(0.56, 0.15, 0.22);
    head.castShadow = true;
    g.add(head);

    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.42, 6, 10), suitMat);
    arm.rotation.z = Math.PI / 2;
    arm.position.set(0.45, 0.08, 0.55);
    arm.rotation.y = -0.4;
    g.add(arm);

    // Blood "T" writing on floor
    const tVert = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.02, 0.36), bloodMat);
    tVert.position.set(0.75, 0.02, 0.72);
    g.add(tVert);
    const tHoriz = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.02, 0.06), bloodMat);
    tHoriz.position.set(0.75, 0.02, 0.55);
    g.add(tHoriz);

    hotspotAnchors.push(attachHotspotBeacon(g, 'HOTSPOT_BODY', 0, 1.05, 0.75, 1.05));
    root.add(g);
  }

  // ---- HOTSPOT 2: Shattered Crystal Carafe & Cyanide (Scene 0) ----
  {
    const g = new THREE.Group();
    g.position.set(-1.1, 0.025, 1.75);
    addContactShadow(g, textures.contactShadow, 0.65);

    const puddleMat = new THREE.MeshStandardMaterial({
      color: 0x451a03,
      roughness: 0.12,
      metalness: 0.15,
    });
    registerLuminol(luminolEntries, puddleMat, 0x38bdf8, 3.2);

    const puddle = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.48, 0.02, 20), puddleMat);
    puddle.position.y = 0.015;
    g.add(puddle);

    const crystalMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      roughness: 0.08,
      metalness: 0.25,
      transparent: true,
      opacity: 0.8,
    });
    const bottleNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.16, 0.36, 12), crystalMat);
    bottleNeck.position.set(-0.08, 0.11, 0.04);
    bottleNeck.rotation.z = Math.PI / 2.2;
    bottleNeck.castShadow = true;
    g.add(bottleNeck);

    for (let i = 0; i < 4; i++) {
      const shard = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.14, 4), crystalMat);
      shard.position.set(Math.cos(i * 1.5) * 0.24, 0.05, Math.sin(i * 1.5) * 0.22);
      shard.rotation.set(0.8, i * 1.1, 0.9);
      g.add(shard);
    }

    hotspotAnchors.push(attachHotspotBeacon(g, 'HOTSPOT_CARAFE', 0, 0.65, 0.62, 0.92));
    root.add(g);
  }

  // ---- HOTSPOT 3: Door Latch & Fishing Line (Scene 0) ----
  {
    const g = new THREE.Group();
    g.position.set(-5.68, 0, 1.35);

    const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.75, 1.4), woodMat);
    doorPanel.position.y = 1.375;
    doorPanel.castShadow = true;
    g.add(doorPanel);

    const latchPlate = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.22, 0.38), brassMat);
    latchPlate.position.set(0.1, 1.25, 0.45);
    g.add(latchPlate);

    const latchBolt = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.26, 10), brassMat);
    latchBolt.rotation.x = Math.PI / 2;
    latchBolt.position.set(0.13, 1.25, 0.52);
    g.add(latchBolt);

    const wireMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: new THREE.Color(0x0284c7),
      emissiveIntensity: 0.4,
      roughness: 0.15,
    });
    registerLuminol(luminolEntries, wireMat, 0x22d3ee, 3.6);
    const filament = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 2.2, 6), wireMat);
    filament.rotation.z = Math.PI / 2;
    filament.rotation.y = 0.22;
    filament.position.set(1.15, 1.22, 0.4);
    g.add(filament);

    hotspotAnchors.push(attachHotspotBeacon(g, 'HOTSPOT_DOOR_LATCH', 0, 0.72, 1.9, 2.25));
    root.add(g);
  }

  // ---- HOTSPOT 4: Coat Rack & Poison Montblanc Pen (Scene 0) ----
  {
    const g = new THREE.Group();
    g.position.set(-4.35, 0, -2.1);
    addContactShadow(g, textures.contactShadow, 0.55);

    const standBase = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.08, 16), woodMat);
    standBase.position.y = 0.04;
    g.add(standBase);

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 2.05, 12), woodMat);
    pole.position.y = 1.05;
    pole.castShadow = true;
    g.add(pole);

    const coat = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.34, 1.15, 12),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.88 })
    );
    coat.position.set(0.1, 1.22, 0.08);
    coat.castShadow = true;
    g.add(coat);

    const penMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      metalness: 0.9,
      roughness: 0.18,
      emissive: new THREE.Color(0x92400e),
      emissiveIntensity: 0.35,
    });
    registerLuminol(luminolEntries, penMat, 0xa855f7, 2.8);
    const pen = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.015, 0.24, 10), penMat);
    pen.position.set(0.26, 1.28, 0.28);
    pen.rotation.z = -0.35;
    g.add(pen);

    hotspotAnchors.push(attachHotspotBeacon(g, 'HOTSPOT_COAT_RACK', 0, 0.62, 2.32, 2.62));
    root.add(g);
  }

  // ---- HOTSPOT 5: Balcony Window & Melted Ice Puddle (Scene 1) ----
  {
    const g = new THREE.Group();
    g.position.set(4.55, 0.01, 0.25);
    addContactShadow(g, textures.contactShadow, 0.6);

    const ledge = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.14, 1.9), balconyFloorMat);
    ledge.position.y = 0.07;
    g.add(ledge);

    const meltMat = new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      roughness: 0.06,
      metalness: 0.2,
      transparent: true,
      opacity: 0.82,
    });
    registerLuminol(luminolEntries, meltMat, 0x06b6d4, 3.2);
    const meltPuddle = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.025, 18), meltMat);
    meltPuddle.position.set(0.05, 0.155, 0);
    g.add(meltPuddle);

    const iceCore = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.13, 0.08, 12),
      new THREE.MeshStandardMaterial({ color: 0xe0f2fe, roughness: 0.12, transparent: true, opacity: 0.72 })
    );
    iceCore.position.set(0.06, 0.2, 0.03);
    g.add(iceCore);

    hotspotAnchors.push(attachHotspotBeacon(g, 'HOTSPOT_WINDOW_BALCONY', 1, 0.65, 0.68, 0.98));
    root.add(g);
  }

  // ---- HOTSPOT 6: Muddy Bootprints (Scene 1) ----
  {
    const g = new THREE.Group();
    g.position.set(6.15, 0.015, 2.15);
    const mudMat = new THREE.MeshStandardMaterial({ color: 0x573b26, roughness: 0.92 });
    registerLuminol(luminolEntries, mudMat, 0xfbbf24, 1.8);

    const boot1 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.02, 0.38), mudMat);
    boot1.position.set(-0.14, 0.015, 0.08);
    boot1.rotation.y = 0.2;
    g.add(boot1);

    const boot2 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.02, 0.38), mudMat);
    boot2.position.set(0.16, 0.015, -0.14);
    boot2.rotation.y = -0.15;
    g.add(boot2);

    const sole3 = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.02, 0.14), mudMat);
    sole3.position.set(0.18, 0.015, 0.12);
    g.add(sole3);

    hotspotAnchors.push(attachHotspotBeacon(g, 'HOTSPOT_BALCONY_BOOTPRINT', 1, 0.56, 0.56, 0.85));
    root.add(g);
  }

  // ---- HOTSPOT 7: Mild Seven Cigarette Butt (Scene 1) ----
  {
    const g = new THREE.Group();
    g.position.set(7.05, 0.015, -1.65);

    const paperMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.8 });
    const filterMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.7 });
    const ashMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.95 });

    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.24, 10), paperMat);
    body.rotation.z = Math.PI / 2;
    body.rotation.y = 0.5;
    body.position.y = 0.04;
    g.add(body);

    const filter = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.09, 10), filterMat);
    filter.rotation.z = Math.PI / 2;
    filter.rotation.y = 0.5;
    filter.position.set(-0.1, 0.04, 0.05);
    g.add(filter);

    const ash = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), ashMat);
    ash.scale.set(1.4, 0.35, 1.0);
    ash.position.set(0.14, 0.025, -0.08);
    g.add(ash);

    hotspotAnchors.push(attachHotspotBeacon(g, 'HOTSPOT_BALCONY_CIGARETTE', 1, 0.48, 0.55, 0.85));
    root.add(g);
  }

  // ---- HOTSPOT 8: Secret Wall Safe & Tokyo Tower Painting (Scene 2) ----
  {
    const g = new THREE.Group();
    g.position.set(-1.35, 0, -4.38);

    const safeBody = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 0.95, 0.26),
      new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.35, metalness: 0.78 })
    );
    safeBody.position.y = 1.65;
    safeBody.castShadow = true;
    g.add(safeBody);

    const ledMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: new THREE.Color(0xef4444),
      emissiveIntensity: 2.0,
      roughness: 0.2,
    });
    const ledScreen = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.04), ledMat);
    ledScreen.position.set(0.24, 1.85, 0.14);
    g.add(ledScreen);

    const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.06, 16), brassMat);
    dial.rotation.x = Math.PI / 2;
    dial.position.set(-0.22, 1.62, 0.14);
    g.add(dial);

    // Swung-open Tokyo Tower painting beside the safe
    const paintingFrame = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.88, 0.08), woodMat);
    paintingFrame.position.set(1.08, 1.66, 0.32);
    paintingFrame.rotation.y = -0.55;
    g.add(paintingFrame);

    const paintingCanvas = new THREE.Mesh(
      new THREE.PlaneGeometry(1.0, 0.74),
      new THREE.MeshStandardMaterial({ map: textures.tokyoPainting, roughness: 0.55 })
    );
    paintingCanvas.position.set(1.05, 1.66, 0.36);
    paintingCanvas.rotation.y = -0.55;
    g.add(paintingCanvas);

    hotspotAnchors.push(attachHotspotBeacon(g, 'HOTSPOT_DESK_SAFE', 2, 0.82, 2.48, 2.82));
    root.add(g);
  }

  // ---- HOTSPOT 9: Bank Check beneath Bookcase (Scene 2) ----
  {
    const g = new THREE.Group();
    g.position.set(-3.75, 0.015, -3.2);
    addContactShadow(g, textures.contactShadow, 0.48);

    const checkMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.72 });
    const check = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.02, 0.24), checkMat);
    check.position.y = 0.015;
    check.rotation.y = 0.32;
    g.add(check);

    const stamp = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.05, 0.022, 12),
      new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.5 })
    );
    stamp.position.set(0.11, 0.025, 0.03);
    g.add(stamp);

    const penHolder = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.24, 8), brassMat);
    penHolder.rotation.z = Math.PI / 2;
    penHolder.rotation.y = -0.5;
    penHolder.position.set(-0.15, 0.03, -0.06);
    g.add(penHolder);

    hotspotAnchors.push(attachHotspotBeacon(g, 'HOTSPOT_SECRET_CHECK', 2, 0.55, 0.55, 0.85));
    root.add(g);
  }

  // Volumetric God-Ray light shafts & Luminol UV sweep shader
  const lightShaftMats: THREE.ShaderMaterial[] = [];
  addVolumetricLightShaft(root, lightShaftMats, 2.4, 2.5, 0.2, 0.58, 0.08, 0x93c5fd, 0.08);
  addVolumetricLightShaft(root, lightShaftMats, -1.6, 2.7, -2.0, -0.35, 0.22, 0xfde68a, 0.07);

  const luminolSweepMat = createLuminolSweepMaterial();
  const luminolSweepMesh = new THREE.Mesh(new THREE.CircleGeometry(8.5, 48), luminolSweepMat);
  luminolSweepMesh.rotation.x = -Math.PI / 2;
  luminolSweepMesh.position.set(0.6, 0.021, 0);
  root.add(luminolSweepMesh);

  return {
    root,
    hotspotAnchors,
    luminolEntries,
    keyLight,
    hemiLight,
    accentLight,
    cameraPresets: {
      0: { position: [-1.1, 2.35, 3.65], target: [-0.2, 0.75, 0.2], label: 'Góc 1: Phòng Làm Việc' },
      1: { position: [4.75, 2.25, 3.65], target: [6.0, 0.7, 0.1], label: 'Góc 2: Ban Công Kính Tầng 38' },
      2: { position: [-1.6, 2.15, 0.85], target: [-2.8, 1.3, -3.9], label: 'Góc 3: Két Sắt & Tủ Sách' },
      [-1]: { position: [-5.0, 3.5, 3.85], target: [1.2, 0.9, -0.4], label: 'Toàn Cảnh 3D' },
    },
    walkBounds: { minX: -5.3, maxX: 7.7, minZ: -3.9, maxZ: 4.05 },
    roomBounds: { minX: -5.4, maxX: 7.75, minY: 0.45, maxY: 3.72, minZ: -4.1, maxZ: 4.1 },
    obstacles: [
      { type: 'box', minX: -1.95, maxX: 1.15, minZ: -2.3, maxZ: -0.7 },
      { type: 'box', minX: -5.1, maxX: -2.6, minZ: -4.5, maxZ: -3.6 },
      { type: 'box', minX: 3.95, maxX: 4.45, minZ: -4.6, maxZ: -1.0 },
      { type: 'box', minX: 3.95, maxX: 4.45, minZ: 1.2, maxZ: 4.6 },
    ],
    spawnPoints: {
      0: [-2.4, 2.4],
      1: [5.6, -0.15],
      2: [-2.1, -2.5],
    },
    normalLighting: {
      bg: 0x090e1c,
      fogColor: 0x090e1c,
      fogNear: 15,
      fogFar: 38,
      keyColor: 0xffe8cc,
      keyIntensity: 1.35,
      hemiSky: 0x93c5fd,
      hemiGround: 0x291a10,
      hemiIntensity: 0.62,
      accentColor: 0xf59e0b,
      accentIntensity: 1.35,
    },
    uvLighting: {
      bg: 0x040718,
      fogColor: 0x060b24,
      keyColor: 0x3b82f6,
      keyIntensity: 0.55,
      hemiSky: 0x4f46e5,
      hemiGround: 0x082f49,
      hemiIntensity: 0.48,
      accentColor: 0x06b6d4,
      accentIntensity: 2.0,
    },
    setShaderControls: (lightShaftIntensity: number, luminolActive: boolean) => {
      for (const m of lightShaftMats) {
        m.uniforms.uIntensity.value = lightShaftIntensity;
      }
      luminolSweepMat.uniforms.uActive.value = luminolActive ? 1.0 : 0.0;
    },
    update: (elapsed: number, dt: number) => {
      for (const m of lightShaftMats) {
        m.uniforms.uTime.value = elapsed;
      }
      luminolSweepMat.uniforms.uTime.value = elapsed;

      // Animate falling snow right outside panoramic window
      const posAttr = snowGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < snowCount; i++) {
        let ny = posAttr.getY(i) - dt * 1.45;
        let nx = posAttr.getX(i) - dt * 0.25;
        if (ny < 0) {
          ny = 5.2;
          nx = 8.4 + Math.random() * 5.2;
        }
        posAttr.setY(i, ny);
        posAttr.setX(i, nx);
      }
      posAttr.needsUpdate = true;

      // Gentle float on uncollected beacons
      for (const a of hotspotAnchors) {
        if (a.beaconMesh.visible) {
          a.beaconMesh.rotation.y = elapsed * 1.6;
          a.beaconMesh.position.y = (a.beaconMesh.userData.baseY as number) + Math.sin(elapsed * 2.5) * 0.06;
        }
      }
    },
  };
}

function buildCase2Scene(textures: ProceduralTextureSet): BuiltCrimeScene {
  const root = new THREE.Group();
  const hotspotAnchors: HotspotAnchor[] = [];
  const luminolEntries: LuminolEntry[] = [];

  const hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x1e293b, 0.64);
  root.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xf1f5f9, 1.35);
  keyLight.position.set(4, 10, 7);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.near = 1;
  keyLight.shadow.camera.far = 28;
  keyLight.shadow.camera.left = -9;
  keyLight.shadow.camera.right = 9;
  keyLight.shadow.camera.top = 7;
  keyLight.shadow.camera.bottom = -7;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.02;
  root.add(keyLight);

  const accentLight = new THREE.PointLight(0xef4444, 1.5, 11);
  accentLight.position.set(-0.6, 2.8, 0.8);
  root.add(accentLight);

  const steelFloorMat = new THREE.MeshStandardMaterial({
    map: textures.steelGrate,
    bumpMap: textures.steelGrate,
    bumpScale: 0.012,
    roughness: 0.42,
    metalness: 0.68,
  });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x2a3547, roughness: 0.38, metalness: 0.76 });
  const brassMat = new THREE.MeshStandardMaterial({ map: textures.brushedBrass, roughness: 0.24, metalness: 0.88 });
  const redTrussMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.44, metalness: 0.52 });
  const obsGlassMat = new THREE.MeshStandardMaterial({
    color: 0x93c5fd,
    transparent: true,
    opacity: 0.18,
    roughness: 0.06,
    metalness: 0.14,
  });

  // Main Tower Steel Platform
  const floor = new THREE.Mesh(new THREE.BoxGeometry(14.8, 0.24, 9.4), steelFloorMat);
  floor.position.set(0.1, -0.12, 0);
  floor.receiveShadow = true;
  root.add(floor);

  // Left Corridor Bulkhead Wall
  const leftCorrWall = new THREE.Mesh(new THREE.BoxGeometry(0.28, 4.2, 9.2), steelMat);
  leftCorrWall.position.set(-7.1, 2.1, 0);
  leftCorrWall.receiveShadow = true;
  root.add(leftCorrWall);
  for (let lz = -3.2; lz <= 3.2; lz += 2.1) {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.14, 4.1, 0.18), redTrussMat);
    rib.position.set(-6.94, 2.05, lz);
    root.add(rib);
  }

  // Front Steel Bulkhead Wall (z = +4.5) with Heavy Security Door
  const frontSteelWall = new THREE.Mesh(new THREE.BoxGeometry(14.6, 4.2, 0.26), steelMat);
  frontSteelWall.position.set(0.1, 2.1, 4.5);
  frontSteelWall.receiveShadow = true;
  root.add(frontSteelWall);

  const bulkheadDoor = new THREE.Mesh(
    new THREE.BoxGeometry(1.85, 2.7, 0.12),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.78 })
  );
  bulkheadDoor.position.set(-1.1, 1.35, 4.35);
  root.add(bulkheadDoor);
  const bulkheadCaution = new THREE.Mesh(
    new THREE.BoxGeometry(1.85, 0.12, 0.14),
    new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.5 })
  );
  bulkheadCaution.position.set(-1.1, 2.75, 4.35);
  root.add(bulkheadCaution);

  // Back Observation Glass Wall + Lower Parapet + Red Tokyo Tower Trusses
  const backParapet = new THREE.Mesh(new THREE.BoxGeometry(14.4, 0.96, 0.24), steelMat);
  backParapet.position.set(0.1, 0.48, -4.5);
  root.add(backParapet);

  const backGlass = new THREE.Mesh(new THREE.BoxGeometry(14.2, 3.25, 0.06), obsGlassMat);
  backGlass.position.set(0.1, 2.55, -4.5);
  root.add(backGlass);

  for (let tx = -5.5; tx <= 6.5; tx += 3.0) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.24, 4.2, 0.24), redTrussMat);
    beam.position.set(tx, 2.1, -4.45);
    root.add(beam);
  }

  // Right Observation Glass Wall + Lower Parapet + Steel Mullions (x = 7.3)
  const rightParapet = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.96, 9.2), steelMat);
  rightParapet.position.set(7.3, 0.48, 0);
  root.add(rightParapet);

  const rightGlass = new THREE.Mesh(new THREE.BoxGeometry(0.06, 3.25, 9.0), obsGlassMat);
  rightGlass.position.set(7.3, 2.55, 0);
  root.add(rightGlass);

  for (let rz = -3.6; rz <= 3.6; rz += 1.8) {
    const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.16, 4.2, 0.16), redTrussMat);
    mullion.position.set(7.26, 2.1, rz);
    root.add(mullion);
  }

  // Industrial Steel Ceiling + Red Roof Trusses + Recessed Cool Ceiling Light Bars (y = 4.2)
  const towerCeiling = new THREE.Mesh(
    new THREE.BoxGeometry(14.8, 0.22, 9.4),
    new THREE.MeshStandardMaterial({ color: 0x161f2e, roughness: 0.6, metalness: 0.5 })
  );
  towerCeiling.position.set(0.1, 4.22, 0);
  towerCeiling.receiveShadow = true;
  root.add(towerCeiling);

  const stripMat = new THREE.MeshStandardMaterial({
    color: 0xe0f2fe,
    emissive: new THREE.Color(0x38bdf8),
    emissiveIntensity: 0.48,
    roughness: 0.2,
  });
  for (let cx = -4.5; cx <= 4.5; cx += 4.5) {
    const truss = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 9.0), redTrussMat);
    truss.position.set(cx, 4.02, 0);
    root.add(truss);

    const lightBar = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 4.6), stripMat);
    lightBar.position.set(cx + 1.4, 4.08, 0);
    root.add(lightBar);
  }

  // Yellow Safety Line along Right Observation Deck
  const safetyLine = new THREE.Mesh(
    new THREE.BoxGeometry(4.4, 0.02, 0.18),
    new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.55 })
  );
  safetyLine.position.set(4.6, 0.012, 1.5);
  root.add(safetyLine);

  // Inner Observation Deck Guard Railings
  const railBar = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 8.2), steelMat);
  railBar.position.set(7.05, 1.12, -0.2);
  root.add(railBar);
  for (let rz = -3.8; rz <= 3.6; rz += 1.5) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.12, 8), steelMat);
    p.position.set(7.05, 0.56, rz);
    root.add(p);
  }

  // Control Console Desk (Center-Left)
  const consoleBase = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.92, 1.45), steelMat);
  consoleBase.position.set(-0.9, 0.46, 0.45);
  consoleBase.castShadow = true;
  consoleBase.receiveShadow = true;
  root.add(consoleBase);

  const monitorStand = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.72, 0.35), new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45 }));
  monitorStand.position.set(-1.95, 1.28, 0.05);
  monitorStand.castShadow = true;
  root.add(monitorStand);

  // Sealed Exterior Tokyo Night Vista Chamber behind Back & Right Observation Glass (zero void)
  const nightCityMat = new THREE.MeshBasicMaterial({ map: textures.cityPanorama });
  const nightBack = new THREE.Mesh(new THREE.PlaneGeometry(24, 9.5), nightCityMat);
  nightBack.position.set(1.5, 2.2, -9.8);
  root.add(nightBack);
  const nightRight = new THREE.Mesh(new THREE.PlaneGeometry(18, 9.5), nightCityMat);
  nightRight.position.set(12.6, 2.2, -1.2);
  nightRight.rotation.y = -Math.PI / 2;
  root.add(nightRight);

  const nightDarkMat = new THREE.MeshBasicMaterial({ color: 0x080d1a });
  const nightTop = new THREE.Mesh(new THREE.PlaneGeometry(24, 18), nightDarkMat);
  nightTop.position.set(2.5, 6.8, -2.0);
  nightTop.rotation.x = Math.PI / 2;
  root.add(nightTop);
  const nightBot = new THREE.Mesh(new THREE.PlaneGeometry(24, 18), nightDarkMat);
  nightBot.position.set(2.5, -2.5, -2.0);
  nightBot.rotation.x = -Math.PI / 2;
  root.add(nightBot);
  const nightLeftCap = new THREE.Mesh(new THREE.PlaneGeometry(10, 9.5), nightDarkMat);
  nightLeftCap.position.set(-7.6, 2.2, -7.2);
  nightLeftCap.rotation.y = Math.PI / 2;
  root.add(nightLeftCap);
  const nightSouthCap = new THREE.Mesh(new THREE.PlaneGeometry(10, 9.5), nightDarkMat);
  nightSouthCap.position.set(10.0, 2.2, 5.6);
  nightSouthCap.rotation.y = Math.PI;
  root.add(nightSouthCap);

  root.add(createTokyoTowerDistant(10.2, -3.4, -7.6));

  // ---- HOTSPOT 1: Hero C4 Bomb Casing (Scene 0) ----
  let blinkLedMat: THREE.MeshStandardMaterial | null = null;
  {
    const g = new THREE.Group();
    g.position.set(-0.35, 0.92, 0.52);

    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(1.12, 0.24, 0.72),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.75 })
    );
    frame.position.y = 0.12;
    frame.castShadow = true;
    g.add(frame);

    // Olive C4 Explosive Blocks
    const c4Mat = new THREE.MeshStandardMaterial({ color: 0x4d5d33, roughness: 0.85 });
    for (let i = 0; i < 3; i++) {
      const brick = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.44), c4Mat);
      brick.position.set(-0.3 + i * 0.28, 0.24, 0.06);
      g.add(brick);
    }

    // Digital Display
    const dispMat = new THREE.MeshStandardMaterial({
      map: textures.bombDisplay,
      emissive: new THREE.Color(0xef4444),
      emissiveMap: textures.bombDisplay,
      emissiveIntensity: 1.35,
      roughness: 0.2,
    });
    const disp = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.05, 0.26), dispMat);
    disp.position.set(0.28, 0.25, -0.14);
    g.add(disp);

    // 4 Colored Curved Wires (White, Red, Yellow, Blue)
    const wireColors = [0xf8fafc, 0xef4444, 0xfacc15, 0x3b82f6];
    wireColors.forEach((hex, idx) => {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.35 + idx * 0.14, 0.25, 0.24),
        new THREE.Vector3(-0.32 + idx * 0.14, 0.4, 0.08),
        new THREE.Vector3(-0.18 + idx * 0.14, 0.26, -0.1),
      ]);
      const wMat = new THREE.MeshStandardMaterial({ color: hex, roughness: 0.35 });
      if (hex === 0x3b82f6) {
        registerLuminol(luminolEntries, wMat, 0x22d3ee, 3.2);
      }
      const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 0.022, 8, false), wMat);
      g.add(tube);
    });

    blinkLedMat = new THREE.MeshStandardMaterial({
      color: 0xff0000,
      emissive: new THREE.Color(0xff0000),
      emissiveIntensity: 2.2,
    });
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 10), blinkLedMat);
    led.position.set(0.42, 0.28, 0.2);
    g.add(led);

    hotspotAnchors.push(attachHotspotBeacon(g, 'HOTSPOT_BOMB_CASING', 0, 0.72, 0.75, 1.05));
    root.add(g);
  }

  // ---- HOTSPOT 2: Black Rose Haiku Cipher Note (Scene 0) ----
  {
    const g = new THREE.Group();
    g.position.set(-1.95, 1.28, 0.24);

    const scroll = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.48, 0.02),
      new THREE.MeshStandardMaterial({ map: textures.haikuNote, roughness: 0.78 })
    );
    scroll.castShadow = true;
    g.add(scroll);

    const seal = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.055, 0.03, 12),
      new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.4 })
    );
    seal.rotation.x = Math.PI / 2;
    seal.position.set(0.11, -0.14, 0.02);
    g.add(seal);

    hotspotAnchors.push(attachHotspotBeacon(g, 'HOTSPOT_CIPHER_NOTE', 0, 0.48, 0.56, 0.84));
    root.add(g);
  }

  // ---- HOTSPOT 3: Rotating Clock Tower Brass Gears & FM Transmitter (Scene 1) ----
  let gearA: THREE.Group | null = null;
  let gearB: THREE.Group | null = null;
  {
    const g = new THREE.Group();
    g.position.set(4.55, 0, -3.1);

    gearA = createGearWheel(1.05, 0.22, 14, brassMat);
    gearA.position.set(-0.55, 1.9, 0);
    g.add(gearA);

    gearB = createGearWheel(0.68, 0.2, 10, brassMat);
    gearB.position.set(0.95, 1.32, 0.16);
    g.add(gearB);

    // Hidden FM Transmitter
    const fmMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.35,
      metalness: 0.6,
      emissive: new THREE.Color(0x0284c7),
      emissiveIntensity: 0.45,
    });
    registerLuminol(luminolEntries, fmMat, 0x22d3ee, 3.6);
    const fmBox = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.24, 0.22), fmMat);
    fmBox.position.set(-0.55, 1.15, 0.32);
    g.add(fmBox);

    const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.015, 0.65, 8), steelMat);
    antenna.position.set(-0.42, 1.55, 0.32);
    g.add(antenna);

    hotspotAnchors.push(attachHotspotBeacon(g, 'HOTSPOT_CLOCK_GEARS', 1, 1.1, 3.15, 3.45));
    root.add(g);
  }

  // ---- HOTSPOT 4: Ripped Ticket (Scene 1) ----
  {
    const g = new THREE.Group();
    g.position.set(3.25, 0.015, 1.85);

    const ticket = new THREE.Mesh(
      new THREE.BoxGeometry(0.38, 0.02, 0.18),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.72 })
    );
    ticket.position.y = 0.02;
    ticket.rotation.y = 0.4;
    g.add(ticket);

    const stub = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.02, 0.16),
      new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.72 })
    );
    stub.position.set(0.22, 0.022, 0.08);
    stub.rotation.y = -0.3;
    g.add(stub);

    hotspotAnchors.push(attachHotspotBeacon(g, 'HOTSPOT_TICKET_RIPPED', 1, 0.48, 0.52, 0.8));
    root.add(g);
  }

  // ---- HOTSPOT 5: Red Wool Gloves (Scene 1) ----
  {
    const g = new THREE.Group();
    g.position.set(6.25, 0.015, 0.45);
    addContactShadow(g, textures.contactShadow, 0.45);

    const woolMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.92 });
    const gloveL = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.14, 6, 12), woolMat);
    gloveL.rotation.x = Math.PI / 2;
    gloveL.position.set(-0.14, 0.06, 0);
    gloveL.rotation.z = 0.25;
    gloveL.castShadow = true;
    g.add(gloveL);

    const gloveR = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.14, 6, 12), woolMat);
    gloveR.rotation.x = Math.PI / 2;
    gloveR.position.set(0.15, 0.065, 0.08);
    gloveR.rotation.z = -0.35;
    gloveR.castShadow = true;
    g.add(gloveR);

    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.12, 12), woolMat);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.set(-0.18, 0.055, 0.18);
    g.add(cuff);

    hotspotAnchors.push(attachHotspotBeacon(g, 'HOTSPOT_GLOVES_RED', 1, 0.52, 0.55, 0.85));
    root.add(g);
  }

  // ---- HOTSPOT 6: Insulated Wire Cutters & Toolbox (Scene 2) ----
  {
    const g = new THREE.Group();
    g.position.set(-4.75, 0.015, 0.75);
    addContactShadow(g, textures.contactShadow, 0.65);

    const boxMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.44, metalness: 0.4 });
    const tray = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.24, 0.44), boxMat);
    tray.position.y = 0.13;
    tray.castShadow = true;
    g.add(tray);

    const handleA = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.025, 0.34, 8),
      new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.5 })
    );
    handleA.rotation.z = Math.PI / 2;
    handleA.rotation.y = 0.2;
    handleA.position.set(0.1, 0.28, 0.32);
    g.add(handleA);

    const blueScrapMat = new THREE.MeshStandardMaterial({ color: 0x3b82f6, roughness: 0.45 });
    registerLuminol(luminolEntries, blueScrapMat, 0x38bdf8, 1.8);
    const scrap = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.18, 8), blueScrapMat);
    scrap.rotation.z = Math.PI / 2;
    scrap.position.set(-0.22, 0.04, 0.36);
    g.add(scrap);

    hotspotAnchors.push(attachHotspotBeacon(g, 'HOTSPOT_TOOLKIT', 2, 0.68, 0.72, 1.0));
    root.add(g);
  }

  // ---- HOTSPOT 7: 1998 Circuit Schematic & Fuse Cabinet (Scene 2) ----
  {
    const g = new THREE.Group();
    g.position.set(-6.88, 0, -1.55);

    const cabinet = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.35, 1.15), steelMat);
    cabinet.position.y = 1.45;
    cabinet.castShadow = true;
    g.add(cabinet);

    const blueprint = new THREE.Mesh(
      new THREE.BoxGeometry(0.04, 0.72, 0.88),
      new THREE.MeshStandardMaterial({ map: textures.circuitBlueprint, roughness: 0.72 })
    );
    blueprint.position.set(0.16, 1.45, 0);
    g.add(blueprint);

    const breaker = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.2, 0.14), redTrussMat);
    breaker.position.set(0.18, 1.85, -0.35);
    g.add(breaker);

    hotspotAnchors.push(attachHotspotBeacon(g, 'HOTSPOT_CIRCUIT_OLD', 2, 0.65, 2.38, 2.68));
    root.add(g);
  }

  const lightShaftMats: THREE.ShaderMaterial[] = [];
  addVolumetricLightShaft(root, lightShaftMats, -0.5, 2.5, -1.5, 0.2, 0.42, 0x38bdf8, 0.08);
  addVolumetricLightShaft(root, lightShaftMats, 4.4, 2.6, -1.8, -0.25, 0.45, 0xf87171, 0.06);

  const luminolSweepMat = createLuminolSweepMaterial();
  const luminolSweepMesh = new THREE.Mesh(new THREE.CircleGeometry(8.5, 48), luminolSweepMat);
  luminolSweepMesh.rotation.x = -Math.PI / 2;
  luminolSweepMesh.position.set(0, 0.021, 0);
  root.add(luminolSweepMesh);

  return {
    root,
    hotspotAnchors,
    luminolEntries,
    keyLight,
    hemiLight,
    accentLight,
    cameraPresets: {
      0: { position: [-0.6, 2.35, 3.7], target: [-0.7, 0.9, 0.2], label: 'Góc 1: Bàn Điều Khiển Bom' },
      1: { position: [3.2, 2.35, 3.6], target: [4.6, 1.1, -1.0], label: 'Góc 2: Đài Quan Sát & Bánh Răng' },
      2: { position: [-2.1, 2.25, 3.45], target: [-5.5, 0.95, -0.3], label: 'Góc 3: Hành Lang Cầu Dao' },
      [-1]: { position: [6.2, 3.48, 3.75], target: [-1.0, 0.9, -0.3], label: 'Toàn Cảnh 3D' },
    },
    walkBounds: { minX: -6.5, maxX: 6.65, minZ: -4.0, maxZ: 4.0 },
    roomBounds: { minX: -6.65, maxX: 6.85, minY: 0.45, maxY: 3.72, minZ: -4.05, maxZ: 4.05 },
    obstacles: [
      { type: 'box', minX: -2.65, maxX: 0.85, minZ: -0.45, maxZ: 1.35 },
      { type: 'box', minX: 3.1, maxX: 6.0, minZ: -4.2, maxZ: -2.5 },
    ],
    spawnPoints: {
      0: [-0.8, 2.75],
      1: [4.5, 2.2],
      2: [-4.9, 2.3],
    },
    normalLighting: {
      bg: 0x0a1120,
      fogColor: 0x0a1120,
      fogNear: 15,
      fogFar: 38,
      keyColor: 0xf1f5f9,
      keyIntensity: 1.35,
      hemiSky: 0x93c5fd,
      hemiGround: 0x1e293b,
      hemiIntensity: 0.64,
      accentColor: 0xef4444,
      accentIntensity: 1.5,
    },
    uvLighting: {
      bg: 0x040718,
      fogColor: 0x060b24,
      keyColor: 0x3b82f6,
      keyIntensity: 0.55,
      hemiSky: 0x4f46e5,
      hemiGround: 0x0f172a,
      hemiIntensity: 0.48,
      accentColor: 0x06b6d4,
      accentIntensity: 2.1,
    },
    setShaderControls: (lightShaftIntensity: number, luminolActive: boolean) => {
      for (const m of lightShaftMats) {
        m.uniforms.uIntensity.value = lightShaftIntensity;
      }
      luminolSweepMat.uniforms.uActive.value = luminolActive ? 1.0 : 0.0;
    },
    update: (elapsed: number, dt: number) => {
      for (const m of lightShaftMats) {
        m.uniforms.uTime.value = elapsed;
      }
      luminolSweepMat.uniforms.uTime.value = elapsed;
      if (gearA) gearA.rotation.z += dt * 0.45;
      if (gearB) gearB.rotation.z -= dt * 0.72;
      if (blinkLedMat) {
        blinkLedMat.emissiveIntensity = Math.sin(elapsed * 6.5) > 0 ? 1.4 : 0.25;
      }
      for (const a of hotspotAnchors) {
        if (a.beaconMesh.visible) {
          a.beaconMesh.rotation.y = elapsed * 1.6;
          a.beaconMesh.position.y = (a.beaconMesh.userData.baseY as number) + Math.sin(elapsed * 2.5) * 0.06;
        }
      }
    },
  };
}

function buildCase3Scene(textures: ProceduralTextureSet): BuiltCrimeScene {
  const root = new THREE.Group();
  const hotspotAnchors: HotspotAnchor[] = [];
  const luminolEntries: LuminolEntry[] = [];

  const hemiLight = new THREE.HemisphereLight(0xc7d2fe, 0x261a10, 0.64);
  root.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xfef3c7, 1.32);
  keyLight.position.set(5, 9, 6);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.near = 1;
  keyLight.shadow.camera.far = 26;
  keyLight.shadow.camera.left = -9;
  keyLight.shadow.camera.right = 9;
  keyLight.shadow.camera.top = 7;
  keyLight.shadow.camera.bottom = -7;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.02;
  root.add(keyLight);

  const accentLight = new THREE.PointLight(0xfbbf24, 1.25, 11);
  accentLight.position.set(-0.3, 2.6, 0.3);
  root.add(accentLight);

  const tatamiMat = new THREE.MeshStandardMaterial({ map: textures.tatami, roughness: 0.88 });
  const cedarMat = new THREE.MeshStandardMaterial({
    color: 0x4b2a17,
    bumpMap: textures.woodBump,
    bumpScale: 0.012,
    roughness: 0.54,
  });
  const ebonyMat = new THREE.MeshStandardMaterial({
    color: 0x1e1815,
    bumpMap: textures.woodBump,
    bumpScale: 0.008,
    roughness: 0.34,
    metalness: 0.08,
  });
  const stoneMat = new THREE.MeshStandardMaterial({ map: textures.stoneTile, roughness: 0.72 });
  const plasterCourtyardMat = new THREE.MeshStandardMaterial({ color: 0x2f3542, roughness: 0.88 });
  const shojiPaperMat = new THREE.MeshStandardMaterial({
    color: 0xe7dec8,
    emissive: new THREE.Color(0x453219),
    emissiveIntensity: 0.16,
    roughness: 0.88,
  });
  const bronzeMat = new THREE.MeshStandardMaterial({ map: textures.brushedBrass, color: 0xa16207, roughness: 0.35, metalness: 0.8 });

  // Center Tatami Floor
  const teaFloor = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.2, 8.6), tatamiMat);
  teaFloor.position.set(-0.4, -0.1, 0);
  teaFloor.receiveShadow = true;
  root.add(teaFloor);

  // Left Cellar Stone Floor
  const cellarFloor = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.2, 8.6), stoneMat);
  cellarFloor.position.set(-5.6, -0.1, 0);
  cellarFloor.receiveShadow = true;
  root.add(cellarFloor);

  // Right Garden + Koi Pond Floor
  const gardenFloor = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.16, 8.6), stoneMat);
  gardenFloor.position.set(5.2, -0.12, 0);
  gardenFloor.receiveShadow = true;
  root.add(gardenFloor);

  const pondWaterMat = new THREE.MeshStandardMaterial({
    map: textures.koiPond,
    roughness: 0.12,
    metalness: 0.24,
  });
  applyWaterRippleShader(pondWaterMat);
  const pondWater = new THREE.Mesh(
    new THREE.CylinderGeometry(1.75, 1.75, 0.06, 36, 1),
    pondWaterMat
  );
  pondWater.position.set(5.35, 0.0, 0.55);
  root.add(pondWater);

  // Back Walls (z = -4.3): Stone Cellar + Shoji Kumiko Tea Room + Plaster Courtyard
  const cellarBackWall = new THREE.Mesh(new THREE.BoxGeometry(3.8, 4.0, 0.24), stoneMat);
  cellarBackWall.position.set(-5.6, 2.0, -4.3);
  root.add(cellarBackWall);

  const shojiBack = new THREE.Mesh(new THREE.BoxGeometry(6.6, 4.0, 0.14), shojiPaperMat);
  shojiBack.position.set(-0.4, 2.0, -4.3);
  root.add(shojiBack);
  for (let kx = -3.4; kx <= 2.6; kx += 1.2) {
    const kPost = new THREE.Mesh(new THREE.BoxGeometry(0.08, 4.0, 0.18), cedarMat);
    kPost.position.set(kx, 2.0, -4.25);
    root.add(kPost);
  }
  for (let ky = 0.8; ky <= 3.2; ky += 1.2) {
    const kRail = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.07, 0.18), cedarMat);
    kRail.position.set(-0.4, ky, -4.25);
    root.add(kRail);
  }

  const gardenBackWall = new THREE.Mesh(new THREE.BoxGeometry(4.6, 4.0, 0.24), plasterCourtyardMat);
  gardenBackWall.position.set(5.2, 2.0, -4.3);
  root.add(gardenBackWall);

  // Front Walls (z = +4.3): fully enclosing all 3 sections with cedar doorway
  const cellarFrontWall = new THREE.Mesh(new THREE.BoxGeometry(3.8, 4.0, 0.24), stoneMat);
  cellarFrontWall.position.set(-5.6, 2.0, 4.3);
  root.add(cellarFrontWall);

  const teaFrontWall = new THREE.Mesh(new THREE.BoxGeometry(6.6, 4.0, 0.18), shojiPaperMat);
  teaFrontWall.position.set(-0.4, 2.0, 4.3);
  root.add(teaFrontWall);
  const frontFusumaDoor = new THREE.Mesh(new THREE.BoxGeometry(1.8, 2.6, 0.22), cedarMat);
  frontFusumaDoor.position.set(-0.3, 1.3, 4.24);
  root.add(frontFusumaDoor);

  const gardenFrontWall = new THREE.Mesh(new THREE.BoxGeometry(4.6, 4.0, 0.24), plasterCourtyardMat);
  gardenFrontWall.position.set(5.2, 2.0, 4.3);
  root.add(gardenFrontWall);

  // Left Cellar Wall & Right Courtyard Enclosure Wall (with Moon-Viewing Round Window)
  const cellarWall = new THREE.Mesh(new THREE.BoxGeometry(0.28, 4.0, 8.8), stoneMat);
  cellarWall.position.set(-7.35, 2.0, 0);
  root.add(cellarWall);

  const rightGardenWall = new THREE.Mesh(new THREE.BoxGeometry(0.28, 4.0, 8.8), plasterCourtyardMat);
  rightGardenWall.position.set(7.5, 2.0, 0);
  root.add(rightGardenWall);

  // Kawara Roof Coping Trim & Bamboo Courtyard Silhouettes
  const kawaraBack = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.24, 0.42), ebonyMat);
  kawaraBack.position.set(5.2, 3.85, -4.18);
  root.add(kawaraBack);
  const kawaraRight = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.24, 8.6), ebonyMat);
  kawaraRight.position.set(7.34, 3.85, 0);
  root.add(kawaraRight);
  const bambooMat = new THREE.MeshStandardMaterial({ color: 0x1e4620, roughness: 0.55 });
  for (const bz of [-3.6, -3.1, -2.6, 3.1, 3.5]) {
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 3.8, 8), bambooMat);
    stalk.position.set(7.12, 1.9, bz);
    root.add(stalk);
  }

  // Ceilings across Cellar, Tea Room & Covered Night Courtyard (y = 4.0)
  const cellarCeiling = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.2, 8.8), stoneMat);
  cellarCeiling.position.set(-5.6, 4.02, 0);
  root.add(cellarCeiling);

  const teaCeiling = new THREE.Mesh(
    new THREE.BoxGeometry(6.6, 0.2, 8.8),
    new THREE.MeshStandardMaterial({ map: textures.ceilingCoffer, color: 0x6b4b32, roughness: 0.78 })
  );
  teaCeiling.position.set(-0.4, 4.02, 0);
  root.add(teaCeiling);

  const gardenCanopy = new THREE.Mesh(
    new THREE.BoxGeometry(4.7, 0.2, 8.8),
    new THREE.MeshStandardMaterial({ color: 0x0b1224, roughness: 0.85 })
  );
  gardenCanopy.position.set(5.25, 4.02, 0);
  root.add(gardenCanopy);
  for (let gz = -3.4; gz <= 3.4; gz += 1.7) {
    const pBeam = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.14, 0.14), cedarMat);
    pBeam.position.set(5.2, 3.88, gz);
    root.add(pBeam);
  }

  // Hanging Japanese Paper Andon Lantern in Tea Room Ceiling
  const andon = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.54, 0.46),
    new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: new THREE.Color(0xf59e0b),
      emissiveIntensity: 0.58,
      roughness: 0.7,
    })
  );
  andon.position.set(-0.15, 3.35, 0.35);
  root.add(andon);

  // Wooden Engawa Porch Eaves above Wind Chime
  const eaveBeam = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.18, 5.2), cedarMat);
  eaveBeam.position.set(3.25, 2.95, -0.4);
  eaveBeam.castShadow = true;
  root.add(eaveBeam);

  // Soft Glowing Full Moon inset on Courtyard Night Canopy (zero exterior void)
  const moon = new THREE.Mesh(
    new THREE.SphereGeometry(0.75, 24, 24),
    new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: new THREE.Color(0xfef08a),
      emissiveIntensity: 0.55,
      roughness: 0.5,
    })
  );
  moon.position.set(5.9, 3.55, -2.9);
  root.add(moon);

  // 3D Stylized Low Ebony Chabudai Tea Table + Zabuton Cushions (Scene 0 centerpiece)
  const teaTable = new THREE.Group();
  teaTable.position.set(-0.15, 0, 0.35);
  const tableTop = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.92, 0.08, 24), ebonyMat);
  tableTop.scale.set(1.15, 1.0, 0.78);
  tableTop.position.y = 0.42;
  tableTop.castShadow = true;
  tableTop.receiveShadow = true;
  teaTable.add(tableTop);
  const legOffsets = [
    [-0.64, -0.4],
    [0.64, -0.4],
    [-0.64, 0.4],
    [0.64, 0.4],
  ];
  for (const [lx, lz] of legOffsets) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.038, 0.38, 10), ebonyMat);
    leg.position.set(lx, 0.19, lz);
    teaTable.add(leg);
  }
  const cushionMat = new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.88 });
  for (const [cx, cz] of [[0, -1.0], [1.22, 0.05], [-1.22, 0.05]]) {
    const zabuton = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.08, 16), cushionMat);
    zabuton.position.set(cx, 0.04, cz);
    zabuton.castShadow = true;
    teaTable.add(zabuton);
  }
  root.add(teaTable);

  // Stylized Garden Bonsai & Yukimi Stone Lantern beside Koi Pond
  root.add(createStylizedPlant(6.45, -2.55, 0x334155, 0x166534));
  {
    const lantern = new THREE.Group();
    lantern.position.set(4.1, 0, -2.4);
    const lPost = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 0.75, 10), stoneMat);
    lPost.position.y = 0.375;
    lantern.add(lPost);
    const lGlow = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.16, 0.22, 8),
      new THREE.MeshStandardMaterial({ color: 0xfde68a, emissive: new THREE.Color(0xf59e0b), emissiveIntensity: 0.55 })
    );
    lGlow.position.y = 0.85;
    lantern.add(lGlow);
    const lRoof = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.24, 6), stoneMat);
    lRoof.position.y = 1.06;
    lantern.add(lRoof);
    root.add(lantern);
  }

  // Antique Cellar Gears (Scene 2 ambience)
  const cellarGear = createGearWheel(0.95, 0.18, 12, bronzeMat);
  cellarGear.position.set(-6.95, 2.1, 1.45);
  cellarGear.rotation.y = Math.PI / 2;
  root.add(cellarGear);

  // ---- HOTSPOT 1: Victim Minamoto Body (Scene 0) ----
  {
    const g = new THREE.Group();
    g.position.set(-1.35, 0.02, 0.55);
    addContactShadow(g, textures.contactShadow, 0.85);

    const kimonoMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.86 });
    const kimonoBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.52, 6, 14), kimonoMat);
    kimonoBody.rotation.z = Math.PI / 2;
    kimonoBody.rotation.y = -0.3;
    kimonoBody.scale.set(0.68, 1.0, 1.2);
    kimonoBody.position.y = 0.14;
    kimonoBody.castShadow = true;
    g.add(kimonoBody);

    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.15, 16, 16),
      new THREE.MeshStandardMaterial({ color: 0xd6b49c, roughness: 0.72 })
    );
    head.position.set(0.45, 0.15, -0.15);
    g.add(head);

    const spillMat = new THREE.MeshStandardMaterial({ color: 0x4d7c0f, roughness: 0.22 });
    registerLuminol(luminolEntries, spillMat, 0x22d3ee, 2.8);
    const spill = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.3, 0.02, 16), spillMat);
    spill.position.set(0.35, 0.02, 0.38);
    g.add(spill);

    hotspotAnchors.push(attachHotspotBeacon(g, 'HOTSPOT_MINAMOTO_BODY', 0, 0.85, 0.75, 1.05));
    root.add(g);
  }

  // ---- HOTSPOT 2: Raku Chawan Tea Cup & Beeswax Film (Scene 0) ----
  {
    const g = new THREE.Group();
    g.position.set(0.2, 0.46, 0.35);

    const coaster = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.2, 0.025, 18), cedarMat);
    coaster.position.y = 0.015;
    g.add(coaster);

    const cup = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.1, 0.16, 18),
      new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.32, metalness: 0.15 })
    );
    cup.position.y = 0.11;
    cup.castShadow = true;
    g.add(cup);

    const waxMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      roughness: 0.2,
      transparent: true,
      opacity: 0.85,
    });
    registerLuminol(luminolEntries, waxMat, 0x38bdf8, 3.4);
    const waxRing = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.02, 16), waxMat);
    waxRing.position.y = 0.18;
    g.add(waxRing);

    hotspotAnchors.push(attachHotspotBeacon(g, 'HOTSPOT_CHAWAN_CUP', 0, 0.42, 0.56, 0.84));
    root.add(g);
  }

  // ---- HOTSPOT 3: Shindo's Sensu Fan & Debt Slip (Scene 0) ----
  {
    const g = new THREE.Group();
    g.position.set(1.55, 0.02, 1.45);
    addContactShadow(g, textures.contactShadow, 0.45);

    const fanBlade = new THREE.Mesh(
      new THREE.CylinderGeometry(0.34, 0.04, 0.02, 12, 1, false, -0.9, 1.8),
      new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.72 })
    );
    fanBlade.position.y = 0.025;
    g.add(fanBlade);

    const debtPaper = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.022, 0.16),
      new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.8 })
    );
    debtPaper.position.set(0.12, 0.04, 0.1);
    debtPaper.rotation.y = 0.35;
    g.add(debtPaper);

    const irLedMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: new THREE.Color(0xdc2626),
      emissiveIntensity: 0.8,
    });
    registerLuminol(luminolEntries, irLedMat, 0xec4899, 3.4);
    const irLed = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 10), irLedMat);
    irLed.position.set(-0.08, 0.045, 0.05);
    g.add(irLed);

    hotspotAnchors.push(attachHotspotBeacon(g, 'HOTSPOT_SHINDO_FAN', 0, 0.52, 0.52, 0.82));
    root.add(g);
  }

  // ---- HOTSPOT 4: Bronze Furin Wind Chime & Blood Moon Ruby (Scene 1) ----
  let chimePivot: THREE.Group | null = null;
  {
    const g = new THREE.Group();
    g.position.set(3.45, 0, -0.75);

    chimePivot = new THREE.Group();
    chimePivot.position.y = 2.86;
    g.add(chimePivot);

    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.45, 8), ebonyMat);
    cord.position.y = -0.22;
    chimePivot.add(cord);

    const bell = new THREE.Mesh(new THREE.SphereGeometry(0.24, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.65), bronzeMat);
    bell.position.y = -0.52;
    bell.castShadow = true;
    chimePivot.add(bell);

    // Hidden Glowing Blood Moon Ruby inside clapper!
    const rubyMat = new THREE.MeshStandardMaterial({
      color: 0xe11d48,
      emissive: new THREE.Color(0xbe123c),
      emissiveIntensity: 0.72,
      roughness: 0.15,
      metalness: 0.25,
    });
    registerLuminol(luminolEntries, rubyMat, 0xf43f5e, 2.2);
    const ruby = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), rubyMat);
    ruby.position.y = -0.68;
    chimePivot.add(ruby);

    const paperStrip = new THREE.Mesh(
      new THREE.BoxGeometry(0.1, 0.42, 0.015),
      new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.8 })
    );
    paperStrip.position.y = -1.04;
    chimePivot.add(paperStrip);

    hotspotAnchors.push(attachHotspotBeacon(g, 'HOTSPOT_WIND_CHIME', 1, 0.65, 2.95, 3.25));
    root.add(g);
  }

  // ---- HOTSPOT 5: Scraped Moss on Koi Pond Stone (Scene 1) ----
  {
    const g = new THREE.Group();
    g.position.set(5.25, 0.02, 2.28);

    const rockMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.88 });
    const mossMat = new THREE.MeshStandardMaterial({ color: 0x3f6212, roughness: 0.92 });

    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.38, 0), rockMat);
    rock.scale.set(1.5, 0.55, 1.1);
    rock.position.y = 0.14;
    rock.castShadow = true;
    g.add(rock);

    const mossA = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 10), mossMat);
    mossA.scale.set(1.3, 0.4, 1.0);
    mossA.position.set(-0.22, 0.22, 0.06);
    g.add(mossA);

    const scrape = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.04, 0.1),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.7 })
    );
    scrape.position.set(0.18, 0.28, -0.04);
    scrape.rotation.y = 0.4;
    g.add(scrape);

    hotspotAnchors.push(attachHotspotBeacon(g, 'HOTSPOT_MOSS_GARDEN', 1, 0.62, 0.72, 1.02));
    root.add(g);
  }

  // ---- HOTSPOT 6: Infrared Remote Fuse Box (Scene 2) ----
  {
    const g = new THREE.Group();
    g.position.set(-7.15, 0, -1.25);

    const box = new THREE.Mesh(
      new THREE.BoxGeometry(0.26, 0.92, 0.72),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.7 })
    );
    box.position.y = 1.55;
    box.castShadow = true;
    g.add(box);

    const chipMat = new THREE.MeshStandardMaterial({
      color: 0x059669,
      emissive: new THREE.Color(0xef4444),
      emissiveIntensity: 0.5,
      roughness: 0.4,
    });
    registerLuminol(luminolEntries, chipMat, 0x22d3ee, 2.0);
    const chip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.24, 0.26), chipMat);
    chip.position.set(0.15, 1.52, 0.04);
    g.add(chip);

    const switchHandle = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.08, 0.18),
      new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45 })
    );
    switchHandle.position.set(0.16, 1.82, -0.18);
    g.add(switchHandle);

    hotspotAnchors.push(attachHotspotBeacon(g, 'HOTSPOT_FUSE_BOX', 2, 0.62, 2.35, 2.65));
    root.add(g);
  }

  // ---- HOTSPOT 7: Cracked Antique Hourglass (Scene 2) ----
  {
    const g = new THREE.Group();
    g.position.set(-5.05, 0.02, 1.15);
    addContactShadow(g, textures.contactShadow, 0.48);

    const glassHour = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.03, 0.22, 12),
      new THREE.MeshStandardMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.55, roughness: 0.1 })
    );
    glassHour.position.y = 0.24;
    glassHour.rotation.z = 0.38;
    g.add(glassHour);

    const baseWood = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.05, 14), ebonyMat);
    baseWood.position.y = 0.03;
    g.add(baseWood);

    const sandPile = new THREE.Mesh(
      new THREE.ConeGeometry(0.24, 0.09, 14),
      new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.92 })
    );
    sandPile.position.set(0.22, 0.045, 0.08);
    g.add(sandPile);

    hotspotAnchors.push(attachHotspotBeacon(g, 'HOTSPOT_HOURGLASS_OLD', 2, 0.54, 0.65, 0.95));
    root.add(g);
  }

  const lightShaftMats: THREE.ShaderMaterial[] = [];
  addVolumetricLightShaft(root, lightShaftMats, 4.6, 2.7, -1.1, 0.48, 0.28, 0xfef08a, 0.08);
  addVolumetricLightShaft(root, lightShaftMats, -0.3, 2.5, -1.2, -0.15, 0.35, 0xfbbf24, 0.06);

  const luminolSweepMat = createLuminolSweepMaterial();
  const luminolSweepMesh = new THREE.Mesh(new THREE.CircleGeometry(8.5, 48), luminolSweepMat);
  luminolSweepMesh.rotation.x = -Math.PI / 2;
  luminolSweepMesh.position.set(0, 0.021, 0);
  root.add(luminolSweepMesh);

  return {
    root,
    hotspotAnchors,
    luminolEntries,
    keyLight,
    hemiLight,
    accentLight,
    cameraPresets: {
      0: { position: [-0.15, 2.25, 3.5], target: [-0.2, 0.5, 0.2], label: 'Góc 1: Phòng Trà Đạo' },
      1: { position: [3.2, 2.25, 3.45], target: [5.1, 0.75, 0.3], label: 'Góc 2: Hồ Cá & Chuông Gió' },
      2: { position: [-3.9, 2.15, 3.4], target: [-5.8, 0.9, 0.0], label: 'Góc 3: Hầm Bánh Răng' },
      [-1]: { position: [6.4, 3.32, 3.6], target: [-1.1, 0.8, 0.0], label: 'Toàn Cảnh 3D' },
    },
    walkBounds: { minX: -6.8, maxX: 6.95, minZ: -3.8, maxZ: 3.8 },
    roomBounds: { minX: -6.85, maxX: 7.0, minY: 0.45, maxY: 3.52, minZ: -3.85, maxZ: 3.85 },
    obstacles: [
      { type: 'box', minX: -1.2, maxX: 0.9, minZ: -0.42, maxZ: 1.12 },
      { type: 'circle', x: 5.35, z: 0.55, radius: 1.85 },
    ],
    spawnPoints: {
      0: [0.25, 2.55],
      1: [3.35, 1.4],
      2: [-5.3, 2.3],
    },
    normalLighting: {
      bg: 0x0b1022,
      fogColor: 0x0b1022,
      fogNear: 15,
      fogFar: 38,
      keyColor: 0xfef3c7,
      keyIntensity: 1.32,
      hemiSky: 0xc7d2fe,
      hemiGround: 0x261a10,
      hemiIntensity: 0.64,
      accentColor: 0xfbbf24,
      accentIntensity: 1.25,
    },
    uvLighting: {
      bg: 0x040718,
      fogColor: 0x060b24,
      keyColor: 0x3b82f6,
      keyIntensity: 0.55,
      hemiSky: 0x4f46e5,
      hemiGround: 0x082f49,
      hemiIntensity: 0.48,
      accentColor: 0x06b6d4,
      accentIntensity: 2.0,
    },
    setShaderControls: (lightShaftIntensity: number, luminolActive: boolean) => {
      for (const m of lightShaftMats) {
        m.uniforms.uIntensity.value = lightShaftIntensity;
      }
      luminolSweepMat.uniforms.uActive.value = luminolActive ? 1.0 : 0.0;
    },
    update: (elapsed: number, dt: number) => {
      for (const m of lightShaftMats) {
        m.uniforms.uTime.value = elapsed;
      }
      luminolSweepMat.uniforms.uTime.value = elapsed;
      const waterShader = pondWaterMat.userData.customShader as { uniforms?: { uTime?: { value: number } } } | undefined;
      if (waterShader?.uniforms?.uTime) {
        waterShader.uniforms.uTime.value = elapsed;
      }
      cellarGear.rotation.z += dt * 0.35;
      if (chimePivot) {
        chimePivot.rotation.z = Math.sin(elapsed * 1.45) * 0.08;
        chimePivot.rotation.x = Math.cos(elapsed * 1.1) * 0.04;
      }
      for (const a of hotspotAnchors) {
        if (a.beaconMesh.visible) {
          a.beaconMesh.rotation.y = elapsed * 1.6;
          a.beaconMesh.position.y = (a.beaconMesh.userData.baseY as number) + Math.sin(elapsed * 2.5) * 0.06;
        }
      }
    },
  };
}

export function buildCase3DScene(caseId: string, textures: ProceduralTextureSet): BuiltCrimeScene {
  if (caseId === 'CASE_02_CLOCK_TOWER') {
    return buildCase2Scene(textures);
  }
  if (caseId === 'CASE_03_MOONLIGHT_TEA') {
    return buildCase3Scene(textures);
  }
  return buildCase1Scene(textures);
}
