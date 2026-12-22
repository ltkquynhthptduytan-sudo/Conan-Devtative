import * as THREE from 'three';
import { getDefaultTuningForCar, RACING_CARS } from '../data/carsData';
import { BuiltCar3D, createProceduralCar3D } from './carBuilder3D';
import {
  CharacterGesture,
  createDetectiveCharacter3D,
  DetectiveCharacter3D,
} from './detectiveCharacter3D';

export interface WorldNpcInfo {
  id: string;
  name: string;
  role: string;
  line: string;
  rewardCoins: number;
  rewardEnergy: number;
  color: string;
  x: number;
  z: number;
}

export interface DynamicCircleCollider {
  x: number;
  z: number;
  radius: number;
}

export interface NpcSpeechBubble {
  id: string;
  name: string;
  text: string;
  x: number;
  y: number;
  z: number;
  tone: 'info' | 'angry' | 'happy';
}

export interface BeikaNpcSystem {
  root: THREE.Group;
  getDynamicColliders: () => DynamicCircleCollider[];
  getNpcRadarPoints: () => Array<{ x: number; z: number; color: string; isCar?: boolean }>;
  findNearestNpc: (x: number, z: number) => WorldNpcInfo | null;
  focusNpcOnPoint: (npcId: string, targetX: number, targetZ: number) => void;
  triggerGestureReaction: (gesture: CharacterGesture, playerX: number, playerZ: number) => number;
  getSpeechBubbles: () => NpcSpeechBubble[];
  getChasingCount: () => number;
  update: (
    dt: number,
    elapsed: number,
    playerX: number,
    playerZ: number,
    playerIsDriving?: boolean,
    onCaught?: (npc: WorldNpcInfo) => void
  ) => void;
  dispose: () => void;
}

interface CitizenRig {
  root: THREE.Group;
  updateWalk: (speedNorm: number, elapsed: number) => void;
  dispose: () => void;
}

interface CitizenStyle {
  shirtColor: number;
  pantsColor: number;
  hairColor: number;
  skinColor: number;
  hatColor?: number;
  apronColor?: number;
  eyepatch?: boolean;
  heightScale?: number;
}

function createCitizenNpc3D(
  style: CitizenStyle,
  contactShadowTex: THREE.Texture
): CitizenRig {
  const disposables: Array<{ dispose: () => void }> = [];
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposables.push(m);
    return m;
  };
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };

  const root = new THREE.Group();
  const rig = new THREE.Group();
  rig.scale.setScalar(style.heightScale ?? 1.0);
  root.add(rig);

  const shadow = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(0.86, 0.86)),
    trackMat(
      new THREE.MeshBasicMaterial({
        map: contactShadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.56,
      })
    )
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.018;
  root.add(shadow);

  const shirtMat = trackMat(new THREE.MeshStandardMaterial({ color: style.shirtColor, roughness: 0.65 }));
  const pantsMat = trackMat(new THREE.MeshStandardMaterial({ color: style.pantsColor, roughness: 0.78 }));
  const skinMat = trackMat(new THREE.MeshStandardMaterial({ color: style.skinColor, roughness: 0.55 }));
  const hairMat = trackMat(new THREE.MeshStandardMaterial({ color: style.hairColor, roughness: 0.6 }));
  const shoeMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45 }));

  const legGeo = trackGeo(new THREE.CylinderGeometry(0.058, 0.048, 0.64, 10));
  const shoeGeo = trackGeo(new THREE.BoxGeometry(0.11, 0.06, 0.2));

  const leftLegPivot = new THREE.Group();
  leftLegPivot.position.set(-0.09, 0.68, 0);
  const leftLegMesh = new THREE.Mesh(legGeo, pantsMat);
  leftLegMesh.position.y = -0.32;
  leftLegMesh.castShadow = true;
  const leftShoe = new THREE.Mesh(shoeGeo, shoeMat);
  leftShoe.position.set(0, -0.65, 0.03);
  leftLegPivot.add(leftLegMesh, leftShoe);
  rig.add(leftLegPivot);

  const rightLegPivot = new THREE.Group();
  rightLegPivot.position.set(0.09, 0.68, 0);
  const rightLegMesh = new THREE.Mesh(legGeo, pantsMat);
  rightLegMesh.position.y = -0.32;
  rightLegMesh.castShadow = true;
  const rightShoe = new THREE.Mesh(shoeGeo, shoeMat);
  rightShoe.position.set(0, -0.65, 0.03);
  rightLegPivot.add(rightLegMesh, rightShoe);
  rig.add(rightLegPivot);

  const torso = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.16, 0.145, 0.54, 14)),
    shirtMat
  );
  torso.scale.set(1.15, 1.0, 0.72);
  torso.position.y = 0.96;
  torso.castShadow = true;
  rig.add(torso);

  if (style.apronColor !== undefined) {
    const apronMat = trackMat(
      new THREE.MeshStandardMaterial({ color: style.apronColor, roughness: 0.7 })
    );
    const apron = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 0.44, 0.04)), apronMat);
    apron.position.set(0, 0.86, 0.115);
    rig.add(apron);
  }

  const armGeo = trackGeo(new THREE.CylinderGeometry(0.045, 0.038, 0.46, 10));
  const handGeo = trackGeo(new THREE.SphereGeometry(0.042, 8, 8));

  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.22, 1.18, 0);
  const leftArmMesh = new THREE.Mesh(armGeo, shirtMat);
  leftArmMesh.position.y = -0.22;
  leftArmMesh.castShadow = true;
  const leftHand = new THREE.Mesh(handGeo, skinMat);
  leftHand.position.y = -0.47;
  leftArmPivot.add(leftArmMesh, leftHand);
  rig.add(leftArmPivot);

  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.22, 1.18, 0);
  const rightArmMesh = new THREE.Mesh(armGeo, shirtMat);
  rightArmMesh.position.y = -0.22;
  rightArmMesh.castShadow = true;
  const rightHand = new THREE.Mesh(handGeo, skinMat);
  rightHand.position.y = -0.47;
  rightArmPivot.add(rightArmMesh, rightHand);
  rig.add(rightArmPivot);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.4, 0);
  rig.add(headGroup);

  const head = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.165, 16, 14)), skinMat);
  head.scale.set(0.98, 1.05, 0.96);
  head.castShadow = true;
  headGroup.add(head);

  const hairCap = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.172, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62)),
    hairMat
  );
  hairCap.position.y = 0.018;
  hairCap.rotation.x = -0.24;
  headGroup.add(hairCap);

  const eyeMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x111827 }));
  const eyeGeo = trackGeo(new THREE.SphereGeometry(0.02, 8, 8));
  const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
  eyeL.position.set(-0.056, 0.015, 0.148);
  const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
  eyeR.position.set(0.056, 0.015, 0.148);
  headGroup.add(eyeL, eyeR);

  if (style.eyepatch) {
    const patch = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.036, 0.036, 0.015, 12)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.4 }))
    );
    patch.rotation.x = Math.PI / 2;
    patch.position.set(-0.058, 0.018, 0.155);
    headGroup.add(patch);
  }

  if (style.hatColor !== undefined) {
    const hatMat = trackMat(
      new THREE.MeshStandardMaterial({ color: style.hatColor, roughness: 0.55 })
    );
    const dome = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.176, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5)),
      hatMat
    );
    dome.position.y = 0.045;
    const brim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.22, 0.022, 0.14)), hatMat);
    brim.position.set(0, 0.055, 0.15);
    brim.rotation.x = 0.15;
    headGroup.add(dome, brim);
  }

  const updateWalk = (speedNorm: number, elapsed: number) => {
    const swing = Math.sin(elapsed * 7.2) * 0.52 * speedNorm;
    leftLegPivot.rotation.x = swing;
    rightLegPivot.rotation.x = -swing;
    leftArmPivot.rotation.x = -swing * 0.8;
    rightArmPivot.rotation.x = swing * 0.8;
    rig.position.y = Math.abs(Math.sin(elapsed * 7.2)) * 0.035 * speedNorm;
  };

  const dispose = () => {
    disposables.forEach((d) => d.dispose());
  };

  return { root, updateWalk, dispose };
}

interface ManagedNpc {
  info: WorldNpcInfo;
  group: THREE.Group;
  detectiveRig?: DetectiveCharacter3D;
  citizenRig?: CitizenRig;
  waypoints?: Array<[number, number]>;
  waypointIdx: number;
  speed: number;
  pauseTimer: number;
  baseYaw: number;
  facingOverrideTimer: number;
  homeX: number;
  homeZ: number;
  pinMat?: THREE.MeshBasicMaterial;
  originalPinColor: string;
  chaseTimer: number;
  chaseCooldown: number;
  speechText: string;
  speechTimer: number;
  speechTone: 'info' | 'angry' | 'happy';
}

interface TrafficVehicle {
  car: BuiltCar3D;
  waypoints: Array<[number, number]>;
  wpIdx: number;
  x: number;
  z: number;
  yaw: number;
  cruiseSpeed: number;
  currentSpeed: number;
  braking: boolean;
  color: string;
}

export function createBeikaNpcSystem(
  contactShadowTex: THREE.Texture
): BeikaNpcSystem {
  const root = new THREE.Group();
  const npcs: ManagedNpc[] = [];
  const traffic: TrafficVehicle[] = [];
  const markerGeo = new THREE.OctahedronGeometry(0.16, 0);
  const markerMats: THREE.MeshBasicMaterial[] = [];

  const addNpcFloatingPin = (group: THREE.Group, hexColor: string, yHeight: number) => {
    const mat = new THREE.MeshBasicMaterial({ color: hexColor });
    markerMats.push(mat);
    const pin = new THREE.Mesh(markerGeo, mat);
    pin.position.y = yHeight;
    pin.userData.isNpcPin = true;
    pin.userData.baseY = yHeight;
    group.add(pin);
    return mat;
  };

  const addDetectiveNpc = (
    charId: string,
    info: Omit<WorldNpcInfo, 'x' | 'z'>,
    spawnX: number,
    spawnZ: number,
    yaw: number,
    waypoints?: Array<[number, number]>
  ) => {
    const rig = createDetectiveCharacter3D(charId, contactShadowTex);
    rig.root.position.set(spawnX, 0, spawnZ);
    rig.root.rotation.y = yaw;
    const pinMat = addNpcFloatingPin(rig.root, info.color, charId === 'CHAR_HAIBARA' ? 2.15 : 2.38);
    root.add(rig.root);

    npcs.push({
      info: { ...info, x: spawnX, z: spawnZ },
      group: rig.root,
      detectiveRig: rig,
      waypoints,
      waypointIdx: waypoints && waypoints.length > 1 ? 1 : 0,
      speed: 2.35,
      pauseTimer: 0,
      baseYaw: yaw,
      facingOverrideTimer: 0,
      homeX: spawnX,
      homeZ: spawnZ,
      pinMat,
      originalPinColor: info.color,
      chaseTimer: 0,
      chaseCooldown: 0,
      speechText: '',
      speechTimer: 0,
      speechTone: 'info',
    });
  };

  const addCitizenNpc = (
    style: CitizenStyle,
    info: Omit<WorldNpcInfo, 'x' | 'z'>,
    spawnX: number,
    spawnZ: number,
    yaw: number,
    waypoints?: Array<[number, number]>,
    speed = 2.15
  ) => {
    const rig = createCitizenNpc3D(style, contactShadowTex);
    rig.root.position.set(spawnX, 0, spawnZ);
    rig.root.rotation.y = yaw;
    const pinMat = addNpcFloatingPin(rig.root, info.color, style.heightScale && style.heightScale < 0.9 ? 1.85 : 2.08);
    root.add(rig.root);

    npcs.push({
      info: { ...info, x: spawnX, z: spawnZ },
      group: rig.root,
      citizenRig: rig,
      waypoints,
      waypointIdx: waypoints && waypoints.length > 1 ? 1 : 0,
      speed,
      pauseTimer: 0,
      baseYaw: yaw,
      facingOverrideTimer: 0,
      homeX: spawnX,
      homeZ: spawnZ,
      pinMat,
      originalPinColor: info.color,
      chaseTimer: 0,
      chaseCooldown: 0,
      speechText: '',
      speechTimer: 0,
      speechTone: 'info',
    });
  };

  // 1. Named Conan Detective & Ally NPCs across Beika landmarks
  addDetectiveNpc(
    'CHAR_AMURO',
    {
      id: 'NPC_AMURO',
      name: 'Amuro Tooru',
      role: 'Phục vụ Café Poirot · Chủ nhân RX-7 FD3S',
      line: 'Conan-kun! Cà phê và bánh sandwich Ham ở Poirot vừa ra lò, còn chiếc RX-7 trắng của anh cũng mới bảo dưỡng xong ở Gara Beika Auto đấy!',
      rewardCoins: 15,
      rewardEnergy: 8,
      color: '#f59e0b',
    },
    -31.5,
    16.5,
    Math.PI * 0.92
  );

  addDetectiveNpc(
    'CHAR_KOGORO',
    {
      id: 'NPC_KOGORO',
      name: 'Thám Tử Mouri Kogoro',
      role: 'Văn phòng Thám Tử Mouri · Tầng 2',
      line: 'Hừm! Nhóc Conan lại chạy long nhong ngoài phố hả? Mau lái xe ra đường đua hoặc điều tra hiện trường biệt thự phía Bắc cùng ta đi!',
      rewardCoins: 10,
      rewardEnergy: 0,
      color: '#ef4444',
    },
    -19.5,
    16.5,
    -Math.PI * 0.85
  );

  addDetectiveNpc(
    'CHAR_HAIBARA',
    {
      id: 'NPC_HAIBARA',
      name: 'Haibara Ai',
      role: 'Phòng Nghiên Cứu Nhà Tiến Sĩ Agasa',
      line: 'Cẩn thận đấy Kudo-kun... Có một chiếc Porsche 356A đen vừa chạy tuần tra ngoài đại lộ vành đai. Tiến sĩ Agasa cũng vừa cất Con Bọ Vàng trong Gara mới!',
      rewardCoins: 15,
      rewardEnergy: 5,
      color: '#a855f7',
    },
    -49.5,
    -44.2,
    0.35
  );

  addDetectiveNpc(
    'CHAR_HEIJI',
    {
      id: 'NPC_HEIJI',
      name: 'Hattori Heiji',
      role: 'Thám Tử Miền Tây Osaka',
      line: 'Này Kudo! Công viên Beika rộng thật đấy! Chút nữa thử so tài Drift với chiếc Subaru WRX STI hay Mustang mới ở Trường Đua xem ai thắng nhé!',
      rewardCoins: 15,
      rewardEnergy: 5,
      color: '#22c55e',
    },
    -46,
    46,
    Math.PI,
    [
      [-46, 46],
      [-62, 46],
      [-62, 62],
      [-46, 62],
    ]
  );

  addDetectiveNpc(
    'CHAR_KAITO_KID',
    {
      id: 'NPC_KAITO_KID',
      name: 'Siêu Đạo Chích Kaito Kid',
      role: 'Khách Mời Bí Ẩn Dưới Tháp Tokyo Beika',
      line: 'Chào thám tử nhí! Ánh đèn tháp Tokyo đêm nay thật rực rỡ. Nếu muốn rượt đuổi tôi trên đường phố, hãy ghé Gara nâng cấp siêu xe lên tối đa đi nhé!',
      rewardCoins: 20,
      rewardEnergy: 0,
      color: '#e2e8f0',
    },
    47.2,
    44.5,
    -Math.PI * 0.72
  );

  // 2. Specialist Beika NPCs (Garage Mechanic, Sushi Chef, Police Officer)
  addCitizenNpc(
    {
      shirtColor: 0x1d4ed8,
      pantsColor: 0x1e3a8a,
      hairColor: 0x1e293b,
      skinColor: 0xe6b998,
      hatColor: 0xdc2626,
      apronColor: 0x0f172a,
    },
    {
      id: 'NPC_KENSUKE',
      name: 'Kỹ Sư Độ Xe Kensuke',
      role: 'Gara Độ Xe Beika Auto (25 Dòng Xe)',
      line: 'Chào mừng đến Beika Auto! Trong gara hiện có 25 dòng xe từ JDM, Siêu Xe, Pagani Zonda, BMW M3 GTR, Miata MX-5 đến Xe Địa Hình Baja Buggy. Vào chọn xe rồi lái thẳng ra phố nhé!',
      rewardCoins: 15,
      rewardEnergy: 0,
      color: '#10b981',
    },
    -42.8,
    27.8,
    Math.PI * 0.55
  );

  addCitizenNpc(
    {
      shirtColor: 0xf8fafc,
      pantsColor: 0x1f2937,
      hairColor: 0x111827,
      skinColor: 0xe6b998,
      apronColor: 0x334155,
      eyepatch: true,
    },
    {
      id: 'NPC_WAKITA',
      name: 'Đầu Bếp Wakita Kanenori',
      role: 'Quán Sushi Beika Iroha',
      line: 'Mời cậu nhóc Conan ghé quán Sushi Iroha dùng cơm nắm cá ngừ! Ăn no lấy lại 100% thể lực rồi hãy tiếp tục tuần tra phố Beika nhé!',
      rewardCoins: 10,
      rewardEnergy: 12,
      color: '#ec4899',
    },
    31.5,
    17.5,
    -Math.PI * 0.8
  );

  addCitizenNpc(
    {
      shirtColor: 0x1e293b,
      pantsColor: 0x0f172a,
      hairColor: 0x271c19,
      skinColor: 0xefc4a4,
    },
    {
      id: 'NPC_TAKAGI',
      name: 'Trung Úy Takagi Wataru',
      role: 'Sở Cảnh Sát Thủ Đô Tokyo',
      line: 'Chào Conan! Đội tuần tra GT-R R35 Cảnh Sát Tokyo vừa xuất phát dọc đại lộ vành đai để giữ trật tự giao thông. Hãy lái xe cẩn thận khi qua ngã tư nhé!',
      rewardCoins: 12,
      rewardEnergy: 5,
      color: '#38bdf8',
    },
    19.8,
    -16.2,
    0.35
  );

  // 3. Patrolling Beika Sidewalk Pedestrians
  addCitizenNpc(
    {
      shirtColor: 0x0284c7,
      pantsColor: 0x334155,
      hairColor: 0x3f2419,
      skinColor: 0xf2c8ad,
    },
    {
      id: 'NPC_YUMI',
      name: 'Cô Yumi (Cảnh Sát Giao Thông)',
      role: 'Tuần tra vỉa hè Khu Bắc Beika',
      line: 'Nhắc nhẹ các tay lái phố Beika: có thể bấm nút E để lên xuống xe bất kỳ lúc nào và giữ Space khi ôm cua để Drift cực mượt!',
      rewardCoins: 10,
      rewardEnergy: 0,
      color: '#38bdf8',
    },
    -34,
    -10.6,
    Math.PI * 0.5,
    [
      [-34, -10.6],
      [-14, -10.6],
    ],
    2.1
  );

  addCitizenNpc(
    {
      shirtColor: 0xfbbf24,
      pantsColor: 0x991b1b,
      hairColor: 0x451a03,
      skinColor: 0xf4ccb3,
      heightScale: 0.78,
    },
    {
      id: 'NPC_AYUMI',
      name: 'Yoshida Ayumi',
      role: 'Đội Thám Tử Nhí Teitan',
      line: 'Conan-kun ơi! Bọn tớ vừa thấy xe Con Bọ của Tiến sĩ Agasa chạy ngang qua đại lộ vành đai đó!',
      rewardCoins: 10,
      rewardEnergy: 5,
      color: '#fbbf24',
    },
    10.6,
    12,
    0,
    [
      [10.6, 12],
      [10.6, 34],
    ],
    2.0
  );

  addCitizenNpc(
    {
      shirtColor: 0x0d9488,
      pantsColor: 0x1e293b,
      hairColor: 0x171717,
      skinColor: 0xe6b998,
    },
    {
      id: 'NPC_KENJI',
      name: 'Nhiếp Ảnh Gia Kenji',
      role: 'Phóng Viên Phố Beika',
      line: 'Tôi đang săn ảnh những chiếc siêu xe độ bước ra từ Gara Beika Auto. Xe của cậu nhìn ngầu thật đấy!',
      rewardCoins: 10,
      rewardEnergy: 0,
      color: '#2dd4bf',
    },
    -10.6,
    12,
    0,
    [
      [-10.6, 12],
      [-10.6, 35],
    ],
    1.95
  );

  // Outer District NPCs (NW Shrine, NE Mall, SE Tokyo Bay Pier)
  addCitizenNpc(
    {
      shirtColor: 0x1e3a8a,
      pantsColor: 0x1e293b,
      hairColor: 0x261a16,
      skinColor: 0xf4ccb3,
    },
    {
      id: 'NPC_RAN',
      name: 'Mouri Ran',
      role: 'Đền Cổ & Rừng Hoa Anh Đào Beika',
      line: 'Shinichi ơi... à nhầm Conan-kun! Rừng hoa anh đào ở Khu Tây Bắc hôm nay nở đẹp quá! Em vừa cầu nguyện cho mọi vụ án đều bình an.',
      rewardCoins: 15,
      rewardEnergy: 10,
      color: '#f472b6',
    },
    -100.5,
    -108,
    0.45
  );

  addCitizenNpc(
    {
      shirtColor: 0xdb2777,
      pantsColor: 0x1e293b,
      hairColor: 0x5c3a21,
      skinColor: 0xf4ccb3,
      hatColor: 0xfef08a,
    },
    {
      id: 'NPC_SONOKO',
      name: 'Suzuki Sonoko',
      role: 'Trung Tâm Thương Mại Beika Sky Mall',
      line: 'Này nhóc Conan! Đại lộ vành đai ngoài vừa mở rộng siêu hoành tráng! Lái siêu xe sang đây tớ tài trợ thêm Xu Conan mua đồ độ xe nhé!',
      rewardCoins: 25,
      rewardEnergy: 0,
      color: '#c084fc',
    },
    100.5,
    -108,
    -0.55
  );

  addCitizenNpc(
    {
      shirtColor: 0x334155,
      pantsColor: 0x0f172a,
      hairColor: 0x3b2316,
      skinColor: 0xf2c8ad,
    },
    {
      id: 'NPC_SATO',
      name: 'Thiếu Úy Sato Miwako',
      role: 'Bến Cảng Vịnh Tokyo · Tuần Tra Ngoại Ô',
      line: 'Chào Conan! Khu Bãi Tập Drift ở phía Tây Nam rất an toàn để thử xe mới, còn tuyến cao tốc ±142m quanh vịnh thì chạy cực kỳ đã luôn!',
      rewardCoins: 15,
      rewardEnergy: 5,
      color: '#0ea5e9',
    },
    99.5,
    108,
    -Math.PI * 0.65
  );

  // Festival District NPCs (Detective Boys Genta & Mitsuhiko at Beika Matsuri 27, -55)
  addCitizenNpc(
    {
      shirtColor: 0xea580c,
      pantsColor: 0x1e293b,
      hairColor: 0x1c1917,
      skinColor: 0xe6b998,
      heightScale: 0.9,
    },
    {
      id: 'NPC_GENTA',
      name: 'Kojima Genta',
      role: 'Đội Thám Tử Nhí · Quầy Takoyaki Lễ Hội',
      line: 'Oa Conan ơi! Lễ hội Beika Matsuri hôm nay có món Takoyaki bạch tuộc thơm nức mũi luôn, lát nữa còn bắn pháo hoa rợp trời nữa đấy!',
      rewardCoins: 15,
      rewardEnergy: 10,
      color: '#fb923c',
    },
    20.5,
    -59.2,
    Math.PI
  );

  addCitizenNpc(
    {
      shirtColor: 0x2563eb,
      pantsColor: 0x1e293b,
      hairColor: 0x271c19,
      skinColor: 0xf4ccb3,
      heightScale: 0.82,
    },
    {
      id: 'NPC_MITSUHIKO',
      name: 'Tsuburaya Mitsuhiko',
      role: 'Đội Thám Tử Nhí · Đài Trống Taiko Lễ Hội',
      line: 'Chào cậu Conan! Cậu thử vào chơi Vớt Cá Vàng hoặc rút quẻ Omikuji tại cổng Torii lễ hội chưa? Pháo hoa bắn lên đẹp tuyệt vời luôn!',
      rewardCoins: 15,
      rewardEnergy: 5,
      color: '#fb7185',
    },
    31.2,
    -55,
    -Math.PI * 0.5
  );

  addCitizenNpc(
    {
      shirtColor: 0x0ea5e9,
      pantsColor: 0xf43f5e,
      hairColor: 0x451a03,
      skinColor: 0xf4ccb3,
      apronColor: 0xfef08a,
    },
    {
      id: 'NPC_TOY_OWNER',
      name: 'Cô Chủ Tiệm Đồ Chơi Hana',
      role: 'Beika Toy Kingdom · Đường Đua Mini 4WD & Gacha',
      line: 'Chào Conan-kun! Cửa hàng vừa nhập thêm xe đua Mini 4WD, Lego thám tử và máy quay trứng Gacha may mắn! Ghé vào tham quan và thử vận may nhé!',
      rewardCoins: 15,
      rewardEnergy: 10,
      color: '#38bdf8',
    },
    -49.2,
    -81.4,
    0.25
  );

  addCitizenNpc(
    {
      shirtColor: 0x1e293b,
      pantsColor: 0x334155,
      hairColor: 0x0f172a,
      skinColor: 0xf4ccb3,
      apronColor: 0xdc2626,
      hatColor: 0xfef3c7,
    },
    {
      id: 'NPC_JAPANESE_CHEF',
      name: 'Đầu Bếp Trưởng Kenshiro',
      role: 'Nhà Hàng Nhật Bản Sakura Tei · Ramen & Lẩu',
      line: 'Irasshaimase! Hôm nay có Ramen Tonkotsu, Sashimi tươi sống, Cơm lươn Unagi và Lẩu Sukiyaki nóng hổi. Mời vào thưởng thức nhé!',
      rewardCoins: 20,
      rewardEnergy: 12,
      color: '#f43f5e',
    },
    -20.0,
    190.5,
    0.2
  );

  addCitizenNpc(
    {
      shirtColor: 0x10b981,
      pantsColor: 0x0f172a,
      hairColor: 0x1c1917,
      skinColor: 0xe6b89c,
      hatColor: 0xfacc15,
    },
    {
      id: 'NPC_SPORTS_COACH',
      name: 'HLV Thể Thao Makoto',
      role: 'Tổ Hợp Thể Thao Ven Biển Beika',
      line: 'Nào cùng rèn luyện thể lực! Đủ cả 5 bộ môn: Pickleball, Bóng Đá, Bóng Ném, Bơi Lội Olympic và Lướt Sóng ngay tại đây!',
      rewardCoins: 25,
      rewardEnergy: 15,
      color: '#22c55e',
    },
    52.0,
    192.5,
    -0.3
  );

  addCitizenNpc(
    {
      shirtColor: 0xef4444,
      pantsColor: 0x0284c7,
      hairColor: 0x78350f,
      skinColor: 0xdca57a,
    },
    {
      id: 'NPC_BEACH_LIFEGUARD',
      name: 'Cứu Hộ Bãi Biển Kai',
      role: 'Bãi Biển Beika & Làng Lướt Sóng',
      line: 'Gió biển mát rượi! Hãy ra bãi ván lướt sóng phía trước hoặc ghé Beach Bar giải khát dừa tươi nhé!',
      rewardCoins: 20,
      rewardEnergy: 15,
      color: '#38bdf8',
    },
    -40.0,
    224.0,
    0.4
  );

  // 4. Ambient AI Traffic Vehicles cruising Inner Ring (±74) AND Outer Expressway (±142)
  const spawnTrafficCar = (
    carId: string,
    waypoints: Array<[number, number]>,
    startIdx: number,
    cruiseSpeed: number,
    overrideColor?: string
  ) => {
    const spec = RACING_CARS.find((c) => c.id === carId) || RACING_CARS[0];
    const tuning = getDefaultTuningForCar(spec);
    if (overrideColor) tuning.paintColor = overrideColor;

    const built = createProceduralCar3D(spec, tuning, contactShadowTex);
    const p0 = waypoints[startIdx % waypoints.length];
    const p1 = waypoints[(startIdx + 1) % waypoints.length];
    const yaw = Math.atan2(p1[0] - p0[0], p1[1] - p0[1]);
    built.root.position.set(p0[0], 0, p0[1]);
    built.root.rotation.y = yaw;
    root.add(built.root);

    traffic.push({
      car: built,
      waypoints,
      wpIdx: (startIdx + 1) % waypoints.length,
      x: p0[0],
      z: p0[1],
      yaw,
      cruiseSpeed,
      currentSpeed: cruiseSpeed,
      braking: false,
      color: tuning.paintColor,
    });
  };

  // Inner Clockwise Lane (±76.6) & Counter-Clockwise Lane (±71.4)
  const outerLaneCW: Array<[number, number]> = [
    [-76.6, -76.6],
    [76.6, -76.6],
    [76.6, 76.6],
    [-76.6, 76.6],
  ];
  const innerLaneCCW: Array<[number, number]> = [
    [71.4, -71.4],
    [-71.4, -71.4],
    [-71.4, 71.4],
    [71.4, 71.4],
  ];
  // Expanded Outer Expressway Ring (±144.6 CW / ±139.4 CCW)
  const expresswayCW: Array<[number, number]> = [
    [-144.6, -144.6],
    [144.6, -144.6],
    [144.6, 144.6],
    [-144.6, 144.6],
  ];
  const expresswayCCW: Array<[number, number]> = [
    [139.4, -139.4],
    [-139.4, -139.4],
    [-139.4, 139.4],
    [139.4, 139.4],
  ];

  spawnTrafficCar('CAR_AGASA_BEETLE', outerLaneCW, 0, 12.5);
  spawnTrafficCar('CAR_GIN_PORSCHE_356A', outerLaneCW, 2, 15.0);
  spawnTrafficCar('CAR_POLICE_R35', innerLaneCCW, 1, 16.5);
  spawnTrafficCar('CAR_AMG_G63', innerLaneCCW, 3, 13.5);
  spawnTrafficCar('CAR_MUSTANG_GT500', expresswayCW, 1, 18.5);
  spawnTrafficCar('CAR_CIVIC_TYPE_R', expresswayCCW, 3, 17.5);
  spawnTrafficCar('CAR_PAGANI_ZONDA', expresswayCW, 3, 19.5);
  spawnTrafficCar('CAR_BMW_M3_GTR', outerLaneCW, 1, 16.0);

  const getDynamicColliders = (): DynamicCircleCollider[] => {
    const cols: DynamicCircleCollider[] = [];
    for (const n of npcs) {
      cols.push({ x: n.info.x, z: n.info.z, radius: 0.45 });
    }
    for (const t of traffic) {
      cols.push({ x: t.x, z: t.z, radius: 2.1 });
    }
    return cols;
  };

  const getNpcRadarPoints = () => {
    const pts: Array<{ x: number; z: number; color: string; isCar?: boolean }> = [];
    for (const n of npcs) {
      pts.push({ x: n.info.x, z: n.info.z, color: n.info.color });
    }
    for (const t of traffic) {
      pts.push({ x: t.x, z: t.z, color: '#cbd5e1', isCar: true });
    }
    return pts;
  };

  const findNearestNpc = (x: number, z: number): WorldNpcInfo | null => {
    let best: WorldNpcInfo | null = null;
    let bestD2 = 30.25; // 5.5m radius
    for (const n of npcs) {
      const dx = x - n.info.x;
      const dz = z - n.info.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestD2) {
        bestD2 = d2;
        best = n.info;
      }
    }
    return best;
  };

  const focusNpcOnPoint = (npcId: string, targetX: number, targetZ: number) => {
    const found = npcs.find((n) => n.info.id === npcId);
    if (!found) return;
    found.baseYaw = Math.atan2(targetX - found.info.x, targetZ - found.info.z);
    found.facingOverrideTimer = 5.5;
  };

  const ANGRY_LINES = [
    'Ê nhóc nói gì đó?! Đứng lại!',
    'Láo à, dí nó coi!',
    'Chan ai cơ?! Thử chạy đi!',
    'Bắt lấy nhóc đó!',
    'Tới công chuyện luôn!',
    'Đứng lại để tao chan một cái!',
  ];
  const WAVE_LINES = ['Chào bạn nhé!', 'Đi chơi vui vẻ nha!', 'Hôm nay trời đẹp quá!'];
  const PEACE_LINES = ['Ngầu quá nha!', 'Tạo dáng chất lừ!', 'Đỉnh của chóp!'];
  const FLEX_LINES = ['Khỏe thế nhờ!', 'Cho xin bí quyết tập!', 'Chơi thể thao giỏi quá!'];
  const SORRY_LINES = ['Thôi tha lần này đó!', 'Biết lỗi là tốt nha!', 'Lần sau đừng gáy nữa!'];

  const triggerGestureReaction = (
    gesture: CharacterGesture,
    playerX: number,
    playerZ: number
  ): number => {
    let affected = 0;
    const sorted = [...npcs].sort((a, b) => {
      const da = Math.hypot(a.info.x - playerX, a.info.z - playerZ);
      const db = Math.hypot(b.info.x - playerX, b.info.z - playerZ);
      return da - db;
    });

    if (gesture === 'TAUNT_CHAN') {
      sorted.forEach((n, idx) => {
        const d = Math.hypot(n.info.x - playerX, n.info.z - playerZ);
        if (d <= 44 || (idx < 3 && d <= 80)) {
          n.chaseTimer = 18;
          n.chaseCooldown = 0;
          n.speechText = ANGRY_LINES[Math.floor(Math.random() * ANGRY_LINES.length)];
          n.speechTimer = 4.2;
          n.speechTone = 'angry';
          if (n.pinMat) n.pinMat.color.set('#ef4444');
          affected += 1;
        }
      });
    } else if (gesture === 'SORRY') {
      npcs.forEach((n) => {
        if (n.chaseTimer > 0) {
          n.chaseTimer = 0;
          n.speechText = SORRY_LINES[Math.floor(Math.random() * SORRY_LINES.length)];
          n.speechTimer = 3.2;
          n.speechTone = 'happy';
          if (n.pinMat) n.pinMat.color.set(n.originalPinColor);
          affected += 1;
        }
      });
    } else if (gesture === 'WAVE' || gesture === 'PEACE' || gesture === 'FLEX') {
      const pool =
        gesture === 'WAVE' ? WAVE_LINES : gesture === 'PEACE' ? PEACE_LINES : FLEX_LINES;
      sorted.forEach((n) => {
        const d = Math.hypot(n.info.x - playerX, n.info.z - playerZ);
        if (d <= 18 && n.chaseTimer <= 0) {
          n.facingOverrideTimer = 3.0;
          n.baseYaw = Math.atan2(playerX - n.info.x, playerZ - n.info.z);
          n.speechText = pool[Math.floor(Math.random() * pool.length)];
          n.speechTimer = 3.0;
          n.speechTone = 'happy';
          affected += 1;
        }
      });
    }
    return affected;
  };

  const getSpeechBubbles = (): NpcSpeechBubble[] => {
    const out: NpcSpeechBubble[] = [];
    for (const n of npcs) {
      if (n.speechTimer > 0 && n.speechText) {
        out.push({
          id: n.info.id,
          name: n.info.name,
          text: n.speechText,
          x: n.info.x,
          y: n.detectiveRig ? 2.55 : 2.28,
          z: n.info.z,
          tone: n.speechTone,
        });
      }
    }
    return out;
  };

  const getChasingCount = () => npcs.filter((n) => n.chaseTimer > 0).length;

  const update = (
    dt: number,
    elapsed: number,
    playerX: number,
    playerZ: number,
    playerIsDriving = false,
    onCaught?: (npc: WorldNpcInfo) => void
  ) => {
    // Update NPCs (chase mode / sidewalk patrol / return home + gentle pin hover)
    for (let i = 0; i < npcs.length; i++) {
      const n = npcs[i];
      let movingNorm = 0;

      if (n.speechTimer > 0) n.speechTimer = Math.max(0, n.speechTimer - dt);
      if (n.chaseCooldown > 0) n.chaseCooldown = Math.max(0, n.chaseCooldown - dt);

      if (n.chaseTimer > 0) {
        n.chaseTimer = Math.max(0, n.chaseTimer - dt);
        const dx = playerX - n.info.x;
        const dz = playerZ - n.info.z;
        const dist = Math.hypot(dx, dz);

        if (dist > 62 || n.chaseTimer <= 0) {
          n.chaseTimer = 0;
          n.speechText = 'Chạy nhanh ghê... tha đó!';
          n.speechTimer = 2.6;
          n.speechTone = 'info';
          if (n.pinMat) n.pinMat.color.set(n.originalPinColor);
        } else if (!playerIsDriving && dist < 1.35 && n.chaseCooldown <= 0) {
          // Caught the player! Playful bonk/chan!
          n.chaseTimer = 0;
          n.chaseCooldown = 2.5;
          n.speechText = 'Bắt được rồi nha! Bớt gáy đi!';
          n.speechTimer = 3.5;
          n.speechTone = 'angry';
          if (n.pinMat) n.pinMat.color.set(n.originalPinColor);
          n.detectiveRig?.setGesture('TAUNT_CHAN', 1.2);
          onCaught?.(n.info);
        } else {
          // Sprint aggressively toward player (slightly slower than player Shift sprint!)
          const chaseSpeed = 5.15 + (i % 3) * 0.25;
          const step = Math.min(Math.max(0, dist - 0.9), chaseSpeed * dt);
          if (dist > 0.05) {
            n.info.x += (dx / dist) * step;
            n.info.z += (dz / dist) * step;
            n.group.position.set(n.info.x, 0, n.info.z);
            const targetYaw = Math.atan2(dx, dz);
            let diff = ((targetYaw - n.group.rotation.y + Math.PI) % (Math.PI * 2)) - Math.PI;
            if (diff < -Math.PI) diff += Math.PI * 2;
            n.group.rotation.y += diff * Math.min(1, dt * 11);
            movingNorm = 1.2;
          }
          if (n.pinMat) {
            n.pinMat.color.set(Math.floor(elapsed * 8) % 2 === 0 ? '#ef4444' : '#facc15');
          }
        }
      } else if (n.facingOverrideTimer > 0) {
        n.facingOverrideTimer = Math.max(0, n.facingOverrideTimer - dt);
        let diff = ((n.baseYaw - n.group.rotation.y + Math.PI) % (Math.PI * 2)) - Math.PI;
        if (diff < -Math.PI) diff += Math.PI * 2;
        n.group.rotation.y += diff * Math.min(1, dt * 8);
      } else if (n.waypoints && n.waypoints.length >= 2) {
        const [tx, tz] = n.waypoints[n.waypointIdx];
        const dx = tx - n.info.x;
        const dz = tz - n.info.z;
        const dist = Math.hypot(dx, dz);
        const distPlayer = Math.hypot(playerX - n.info.x, playerZ - n.info.z);

        if (distPlayer < 2.2) {
          movingNorm = 0;
        } else if (dist < 0.45) {
          n.waypointIdx = (n.waypointIdx + 1) % n.waypoints.length;
        } else {
          const step = Math.min(dist, n.speed * dt);
          n.info.x += (dx / dist) * step;
          n.info.z += (dz / dist) * step;
          n.group.position.set(n.info.x, 0, n.info.z);

          const targetYaw = Math.atan2(dx, dz);
          let diff = ((targetYaw - n.group.rotation.y + Math.PI) % (Math.PI * 2)) - Math.PI;
          if (diff < -Math.PI) diff += Math.PI * 2;
          n.group.rotation.y += diff * Math.min(1, dt * 7);
          movingNorm = 0.65;
        }
      } else {
        // Walk back home peacefully if displaced by a chase
        const hdx = n.homeX - n.info.x;
        const hdz = n.homeZ - n.info.z;
        const hDist = Math.hypot(hdx, hdz);
        if (hDist > 0.6) {
          const step = Math.min(hDist, 2.5 * dt);
          n.info.x += (hdx / hDist) * step;
          n.info.z += (hdz / hDist) * step;
          n.group.position.set(n.info.x, 0, n.info.z);
          const targetYaw = Math.atan2(hdx, hdz);
          let diff = ((targetYaw - n.group.rotation.y + Math.PI) % (Math.PI * 2)) - Math.PI;
          if (diff < -Math.PI) diff += Math.PI * 2;
          n.group.rotation.y += diff * Math.min(1, dt * 7);
          movingNorm = 0.7;
        } else {
          let diff = ((n.baseYaw - n.group.rotation.y + Math.PI) % (Math.PI * 2)) - Math.PI;
          if (diff < -Math.PI) diff += Math.PI * 2;
          n.group.rotation.y += diff * Math.min(1, dt * 5);
        }
      }

      if (n.detectiveRig) {
        n.detectiveRig.updateWalk(movingNorm, elapsed + i * 0.7, dt);
      } else if (n.citizenRig) {
        n.citizenRig.updateWalk(movingNorm, elapsed + i * 0.9);
      }

      // Bob floating indicator pin subtly
      for (const child of n.group.children) {
        if (child.userData.isNpcPin) {
          const bounceSpeed = n.chaseTimer > 0 ? 11.0 : 3.2;
          child.position.y = (child.userData.baseY as number) + Math.sin(elapsed * bounceSpeed + i) * 0.08;
          child.rotation.y = elapsed * (n.chaseTimer > 0 ? 6.0 : 1.8) + i;
        }
      }
    }

    // Update AI Traffic Cars along Outer Ring Boulevards
    for (const t of traffic) {
      const [tx, tz] = t.waypoints[t.wpIdx];
      const dx = tx - t.x;
      const dz = tz - t.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 1.8) {
        t.wpIdx = (t.wpIdx + 1) % t.waypoints.length;
      }

      const desiredYaw = Math.atan2(dx, dz);
      let yawDiff = ((desiredYaw - t.yaw + Math.PI) % (Math.PI * 2)) - Math.PI;
      if (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
      const steerVisual = THREE.MathUtils.clamp(yawDiff * 0.55, -0.4, 0.4);
      t.yaw += yawDiff * Math.min(1, dt * 4.5);

      const fwdX = Math.sin(t.yaw);
      const fwdZ = Math.cos(t.yaw);

      // Check player proximity ahead of traffic vehicle to brake smoothly
      const toPlayerX = playerX - t.x;
      const toPlayerZ = playerZ - t.z;
      const playerDist = Math.hypot(toPlayerX, toPlayerZ);
      const forwardDot = playerDist > 0.01 ? (toPlayerX * fwdX + toPlayerZ * fwdZ) / playerDist : 0;
      const blockedByPlayer = playerDist < 9.0 && forwardDot > 0.45;
      const slowCorner = Math.abs(yawDiff) > 0.35;

      const targetSpeed = blockedByPlayer ? 0 : slowCorner ? t.cruiseSpeed * 0.62 : t.cruiseSpeed;
      t.braking = blockedByPlayer || t.currentSpeed > targetSpeed + 1.5;
      t.currentSpeed = THREE.MathUtils.damp(t.currentSpeed, targetSpeed, blockedByPlayer ? 7.5 : 3.2, dt);

      t.x += fwdX * t.currentSpeed * dt;
      t.z += fwdZ * t.currentSpeed * dt;
      t.car.root.position.set(t.x, 0, t.z);
      t.car.root.rotation.y = t.yaw;
      t.car.update(t.currentSpeed, steerVisual, false, t.braking, dt, 0);
    }
  };

  const dispose = () => {
    markerGeo.dispose();
    markerMats.forEach((m) => m.dispose());
    npcs.forEach((n) => {
      n.detectiveRig?.dispose();
      n.citizenRig?.dispose();
    });
    traffic.forEach((t) => t.car.dispose());
  };

  return {
    root,
    getDynamicColliders,
    getNpcRadarPoints,
    findNearestNpc,
    focusNpcOnPoint,
    triggerGestureReaction,
    getSpeechBubbles,
    getChasingCount,
    update,
    dispose,
  };
}
