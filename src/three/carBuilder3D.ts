import * as THREE from 'three';
import {
  CarChassisArchetype,
  CarSpec,
  CarTuningConfig,
  HEADLIGHT_TINT_OPTIONS,
  RIM_OPTIONS,
  RimDesign,
} from '../data/carsData';
import {
  createBrakeDiscTexture,
  createCarbonWeaveTexture,
  createMetallicFlakeBumpTexture,
} from './blenderBridge';

export interface BuiltCar3D {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  frontSteerLeft: THREE.Group;
  frontSteerRight: THREE.Group;
  wheelSpinners: THREE.Group[];
  nitroFlames: THREE.Mesh[];
  brakeGlowMats: THREE.MeshStandardMaterial[];
  underglowLight: THREE.PointLight | null;
  hoodCamOffset: THREE.Vector3;
  rearTrackHalfW: number;
  rearAxleZ: number;
  update: (
    speedMs: number,
    steerAngle: number,
    nitroOn: boolean,
    braking: boolean,
    dt: number,
    slipAngleRad?: number,
    extraPitch?: number,
    extraRoll?: number
  ) => void;
  dispose: () => void;
}

function createSideProfileShape(archetype: CarChassisArchetype, L: number): THREE.Shape {
  const halfL = L * 0.5;
  const s = new THREE.Shape();

  // Coordinates in (z, y): +z is FRONT, -z is REAR (beltline body shell; tapered greenhouse sits on top!)
  if (archetype === 'LAMBO_SVJ' || archetype === 'KOENIGSEGG_JESKO') {
    s.moveTo(-halfL, 0.24);
    s.lineTo(halfL * 0.96, 0.14);
    s.lineTo(halfL, 0.27);
    s.lineTo(halfL * 0.55, 0.56);
    s.lineTo(halfL * 0.25, 0.68);
    s.lineTo(-halfL * 0.42, 0.72);
    s.lineTo(-halfL * 0.95, 0.74);
    s.lineTo(-halfL, 0.42);
    s.closePath();
    return s;
  }

  if (archetype === 'FERRARI_SF90' || archetype === 'MCLAREN_P1') {
    s.moveTo(-halfL, 0.22);
    s.lineTo(halfL * 0.96, 0.15);
    s.lineTo(halfL, 0.34);
    s.bezierCurveTo(halfL * 0.78, 0.56, halfL * 0.46, 0.62, halfL * 0.24, 0.66);
    s.lineTo(-halfL * 0.4, 0.7);
    s.bezierCurveTo(-halfL * 0.72, 0.72, -halfL * 0.92, 0.7, -halfL * 0.98, 0.66);
    s.lineTo(-halfL, 0.36);
    s.closePath();
    return s;
  }

  if (archetype === 'BUGATTI_CHIRON') {
    s.moveTo(-halfL, 0.22);
    s.lineTo(halfL * 0.95, 0.17);
    s.lineTo(halfL, 0.42);
    s.bezierCurveTo(halfL * 0.85, 0.64, halfL * 0.45, 0.69, halfL * 0.24, 0.72);
    s.lineTo(-halfL * 0.45, 0.75);
    s.lineTo(-halfL * 0.96, 0.72);
    s.lineTo(-halfL, 0.36);
    s.closePath();
    return s;
  }

  if (archetype === 'PORSCHE_GT3' || archetype === 'HONDA_NSX') {
    s.moveTo(-halfL, 0.21);
    s.lineTo(halfL * 0.96, 0.16);
    s.lineTo(halfL, 0.41);
    s.bezierCurveTo(halfL * 0.78, 0.63, halfL * 0.48, 0.66, halfL * 0.26, 0.7);
    s.lineTo(-halfL * 0.45, 0.73);
    s.lineTo(-halfL * 0.97, 0.69);
    s.lineTo(-halfL, 0.34);
    s.closePath();
    return s;
  }

  if (archetype === 'CIVIC_TYPE_R') {
    // Aggressive hot-hatch FL5 Type R beltline with sculpted muscular haunches
    s.moveTo(-halfL, 0.21);
    s.lineTo(halfL * 0.96, 0.17);
    s.lineTo(halfL, 0.48);
    s.bezierCurveTo(halfL * 0.72, 0.68, halfL * 0.45, 0.72, halfL * 0.28, 0.74);
    s.lineTo(-halfL * 0.72, 0.76);
    s.lineTo(-halfL * 0.97, 0.72);
    s.lineTo(-halfL, 0.34);
    s.closePath();
    return s;
  }

  if (archetype === 'VW_BEETLE') {
    s.moveTo(-halfL * 0.94, 0.24);
    s.lineTo(halfL * 0.94, 0.22);
    s.bezierCurveTo(halfL * 1.0, 0.52, halfL * 0.62, 0.68, halfL * 0.36, 0.72);
    s.lineTo(-halfL * 0.45, 0.74);
    s.bezierCurveTo(-halfL * 0.85, 0.72, -halfL * 0.98, 0.5, -halfL * 0.94, 0.24);
    s.closePath();
    return s;
  }

  if (archetype === 'PORSCHE_356A') {
    s.moveTo(-halfL * 0.96, 0.22);
    s.lineTo(halfL * 0.95, 0.19);
    s.bezierCurveTo(halfL * 1.02, 0.45, halfL * 0.64, 0.61, halfL * 0.28, 0.66);
    s.lineTo(-halfL * 0.55, 0.68);
    s.bezierCurveTo(-halfL * 0.88, 0.64, -halfL * 0.99, 0.42, -halfL * 0.96, 0.22);
    s.closePath();
    return s;
  }

  if (archetype === 'G_WAGON_SUV') {
    // Tall boxy off-road Mercedes G-Class lower body
    s.moveTo(-halfL, 0.36);
    s.lineTo(halfL * 0.97, 0.34);
    s.lineTo(halfL, 0.9);
    s.lineTo(halfL * 0.34, 0.98);
    s.lineTo(-halfL * 0.96, 0.98);
    s.lineTo(-halfL, 0.46);
    s.closePath();
    return s;
  }

  if (archetype === 'PICKUP_TRUCK') {
    // Raised pickup truck body with front cab beltline & lower rear cargo bed rail
    s.moveTo(-halfL, 0.36);
    s.lineTo(halfL * 0.97, 0.34);
    s.lineTo(halfL, 0.86);
    s.lineTo(halfL * 0.34, 0.96);
    s.lineTo(-halfL * 0.18, 0.96);
    s.lineTo(-halfL * 0.2, 0.9);
    s.lineTo(-halfL * 0.97, 0.9);
    s.lineTo(-halfL, 0.48);
    s.closePath();
    return s;
  }

  if (archetype === 'MUSCLE_MUSTANG' || archetype === 'MUSCLE_CHALLENGER') {
    // Long muscular front hood & wide haunches
    s.moveTo(-halfL, 0.23);
    s.lineTo(halfL * 0.98, 0.2);
    s.lineTo(halfL, 0.62);
    s.lineTo(halfL * 0.24, 0.74);
    s.lineTo(-halfL * 0.62, 0.77);
    s.lineTo(-halfL * 0.98, 0.74);
    s.lineTo(-halfL, 0.36);
    s.closePath();
    return s;
  }

  if (archetype === 'PAGANI_ZONDA') {
    s.moveTo(-halfL, 0.22);
    s.lineTo(halfL * 0.96, 0.14);
    s.lineTo(halfL, 0.31);
    s.bezierCurveTo(halfL * 0.8, 0.54, halfL * 0.45, 0.61, halfL * 0.22, 0.67);
    s.lineTo(-halfL * 0.42, 0.72);
    s.lineTo(-halfL * 0.96, 0.68);
    s.lineTo(-halfL, 0.34);
    s.closePath();
    return s;
  }

  if (archetype === 'MIATA_ROADSTER') {
    s.moveTo(-halfL, 0.21);
    s.lineTo(halfL * 0.96, 0.18);
    s.lineTo(halfL, 0.44);
    s.bezierCurveTo(halfL * 0.72, 0.62, halfL * 0.44, 0.65, halfL * 0.22, 0.68);
    s.lineTo(-halfL * 0.72, 0.7);
    s.lineTo(-halfL * 0.97, 0.66);
    s.lineTo(-halfL, 0.34);
    s.closePath();
    return s;
  }

  if (archetype === 'BAJA_BUGGY') {
    s.moveTo(-halfL, 0.38);
    s.lineTo(halfL * 0.96, 0.36);
    s.lineTo(halfL, 0.74);
    s.lineTo(halfL * 0.42, 0.86);
    s.lineTo(-halfL * 0.52, 0.86);
    s.lineTo(-halfL * 0.96, 0.78);
    s.lineTo(-halfL, 0.44);
    s.closePath();
    return s;
  }

  if (
    archetype === 'NISSAN_R34' ||
    archetype === 'AE86_TRUENO' ||
    archetype === 'WRX_STI' ||
    archetype === 'POLICE_R35' ||
    archetype === 'BMW_M3_GTR'
  ) {
    // Crisp sculpted JDM / Euro coupe beltline
    const frontH = archetype === 'AE86_TRUENO' ? 0.51 : archetype === 'POLICE_R35' ? 0.54 : 0.58;
    s.moveTo(-halfL, 0.22);
    s.lineTo(halfL * 0.97, 0.19);
    s.lineTo(halfL, frontH);
    s.lineTo(halfL * 0.32, 0.72);
    s.lineTo(-halfL * 0.62, 0.74);
    s.lineTo(-halfL * 0.98, 0.75);
    s.lineTo(-halfL, 0.36);
    s.closePath();
    return s;
  }

  // RX7_FD / SILVIA_S15 / SUPRA_MK4: curved sculpted front fenders & rear haunches
  s.moveTo(-halfL, 0.21);
  s.lineTo(halfL * 0.96, 0.17);
  s.lineTo(halfL, 0.44);
  s.bezierCurveTo(halfL * 0.75, 0.65, halfL * 0.42, 0.68, halfL * 0.24, 0.71);
  s.lineTo(-halfL * 0.52, 0.74);
  s.bezierCurveTo(-halfL * 0.78, 0.76, -halfL * 0.94, 0.72, -halfL * 0.98, 0.68);
  s.lineTo(-halfL, 0.33);
  s.closePath();
  return s;
}

/**
 * Creates a tapered, automotive-authentic 3D cabin greenhouse (narrower at the roof than at the beltline,
 * sloped A-pillar windshield and fastback C-pillar rear glass).
 */
function createTaperedCabinGeometry(
  bottomWidth: number,
  topWidth: number,
  height: number,
  frontZ: number,
  frontTopZ: number,
  rearTopZ: number,
  rearZ: number
): THREE.BufferGeometry {
  const bw = bottomWidth * 0.5;
  const tw = topWidth * 0.5;
  const y0 = 0;
  const y1 = height;

  // 8 corners: 4 bottom, 4 top
  const bfl = [-bw, y0, frontZ];
  const bfr = [bw, y0, frontZ];
  const brr = [bw, y0, rearZ];
  const brl = [-bw, y0, rearZ];

  const tfl = [-tw, y1, frontTopZ];
  const tfr = [tw, y1, frontTopZ];
  const trr = [tw, y1, rearTopZ];
  const trl = [-tw, y1, rearTopZ];

  const verts = [
    // Front windshield
    ...bfl, ...bfr, ...tfr, ...tfl,
    // Rear window
    ...brr, ...brl, ...trl, ...trr,
    // Left side window
    ...brl, ...bfl, ...tfl, ...trl,
    // Right side window
    ...bfr, ...brr, ...trr, ...tfr,
    // Roof
    ...tfl, ...tfr, ...trr, ...trl,
  ];

  const indices = [
    0, 1, 2, 0, 2, 3,       // front
    4, 5, 6, 4, 6, 7,       // rear
    8, 9, 10, 8, 10, 11,    // left
    12, 13, 14, 12, 14, 15, // right
    16, 17, 18, 16, 18, 19, // roof
  ];

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createWheelAssembly(
  radius: number,
  width: number,
  rimColorHex: string,
  rimDesign: RimDesign,
  isLeftSide: boolean,
  camberAngleRad: number,
  brakeDiscTex: THREE.Texture
): { steerGroup: THREE.Group; spinGroup: THREE.Group } {
  const steerGroup = new THREE.Group();
  const camberGroup = new THREE.Group();
  // Negative camber tilts top of tire inward toward chassis
  const sideSign = isLeftSide ? 1 : -1;
  camberGroup.rotation.z = sideSign * camberAngleRad;
  steerGroup.add(camberGroup);

  const spinGroup = new THREE.Group();
  camberGroup.add(spinGroup);

  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x14161b,
    roughness: 0.85,
    metalness: 0.05,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: rimColorHex,
    roughness: 0.2,
    metalness: 0.85,
  });
  const lipMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.14,
    metalness: 0.94,
  });
  const discMat = new THREE.MeshStandardMaterial({
    map: brakeDiscTex,
    color: 0xcbd5e1,
    roughness: 0.28,
    metalness: 0.9,
  });
  const caliperMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    roughness: 0.3,
    metalness: 0.5,
  });

  // Main tire tread cylinder
  const tireGeo = new THREE.CylinderGeometry(radius, radius, width * 0.88, 28);
  tireGeo.rotateZ(Math.PI / 2);
  const tireMesh = new THREE.Mesh(tireGeo, tireMat);
  tireMesh.castShadow = true;
  spinGroup.add(tireMesh);

  // Rounded tire sidewall shoulders (gives realistic plump automotive tire silhouette)
  const shoulderGeo = new THREE.TorusGeometry(radius * 0.83, radius * 0.17, 10, 28);
  shoulderGeo.rotateY(Math.PI / 2);
  [-width * 0.38, width * 0.38].forEach((sx) => {
    const sh = new THREE.Mesh(shoulderGeo, tireMat);
    sh.position.x = sx;
    spinGroup.add(sh);
  });

  // Deep-dish barrel + polished outer lip
  const barrelGeo = new THREE.CylinderGeometry(radius * 0.67, radius * 0.67, width * 0.92, 24);
  barrelGeo.rotateZ(Math.PI / 2);
  const barrel = new THREE.Mesh(barrelGeo, rimMat);
  spinGroup.add(barrel);

  const lipRingGeo = new THREE.TorusGeometry(radius * 0.66, 0.022, 8, 28);
  lipRingGeo.rotateY(Math.PI / 2);
  const lipRing = new THREE.Mesh(lipRingGeo, lipMat);
  lipRing.position.x = sideSign * (width * 0.45);
  spinGroup.add(lipRing);

  // Center hub + lug ring
  const hubGeo = new THREE.CylinderGeometry(radius * 0.17, radius * 0.21, 0.045, 16);
  hubGeo.rotateZ(Math.PI / 2);
  const hub = new THREE.Mesh(hubGeo, rimMat);
  hub.position.x = sideSign * (width * 0.41);
  spinGroup.add(hub);

  const spokeX = sideSign * (width * 0.4);
  if (rimDesign === 'TURBOFAN') {
    const fanGeo = new THREE.CylinderGeometry(radius * 0.64, radius * 0.64, 0.025, 24);
    fanGeo.rotateZ(Math.PI / 2);
    const fan = new THREE.Mesh(fanGeo, rimMat);
    fan.position.x = spokeX;
    spinGroup.add(fan);
    for (let i = 0; i < 10; i++) {
      const fin = new THREE.Mesh(
        new THREE.BoxGeometry(0.032, radius * 0.24, 0.02),
        lipMat
      );
      const a = (i / 10) * Math.PI * 2;
      fin.position.set(spokeX + sideSign * 0.01, Math.cos(a) * radius * 0.47, Math.sin(a) * radius * 0.47);
      fin.rotation.x = a + 0.35;
      spinGroup.add(fin);
    }
  } else if (rimDesign === 'MESH_BBS') {
    for (let i = 0; i < 10; i++) {
      const sp = new THREE.Mesh(new THREE.BoxGeometry(0.026, radius * 1.18, 0.024), rimMat);
      sp.position.x = spokeX;
      sp.rotation.x = (i * Math.PI) / 5 + 0.12;
      spinGroup.add(sp);
    }
  } else if (rimDesign === 'STAR_5') {
    for (let i = 0; i < 5; i++) {
      const a = (i * Math.PI * 2) / 5;
      const sp = new THREE.Mesh(new THREE.BoxGeometry(0.036, radius * 0.6, 0.056), rimMat);
      sp.position.set(spokeX, Math.cos(a) * radius * 0.36, Math.sin(a) * radius * 0.36);
      sp.rotation.x = -a;
      spinGroup.add(sp);
    }
  } else {
    // MULTI_6 (TE37 style)
    for (let i = 0; i < 6; i++) {
      const spoke = new THREE.Mesh(
        new THREE.BoxGeometry(0.032, radius * 1.24, 0.042),
        rimMat
      );
      spoke.position.x = spokeX;
      spoke.rotation.x = (i * Math.PI) / 3;
      spinGroup.add(spoke);
    }
  }

  // Brake disc + painted Brembo caliper
  const discGeo = new THREE.CylinderGeometry(radius * 0.54, radius * 0.54, 0.024, 20);
  discGeo.rotateZ(Math.PI / 2);
  const disc = new THREE.Mesh(discGeo, discMat);
  disc.position.x = sideSign * (width * 0.14);
  spinGroup.add(disc);

  const caliper = new THREE.Mesh(
    new THREE.BoxGeometry(0.058, radius * 0.4, radius * 0.25),
    caliperMat
  );
  caliper.position.set(sideSign * (width * 0.16), radius * 0.16, -radius * 0.35);
  camberGroup.add(caliper);

  return { steerGroup, spinGroup };
}

export function createProceduralCar3D(
  spec: CarSpec,
  tuning: CarTuningConfig,
  contactShadowTex?: THREE.Texture
): BuiltCar3D {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const L = spec.length;
  const W = spec.width;
  const isWidebody = tuning.bodykit === 'WIDEBODY';
  const bodyWidth = W * (isWidebody ? 0.94 : 0.87);

  const stanceDrop =
    tuning.stance === 'STANCE_DRIFT'
      ? -0.055
      : tuning.stance === 'LOWERED'
        ? -0.035
        : isWidebody
          ? -0.025
          : 0;
  const camberRad = tuning.stance === 'STANCE_DRIFT' ? 0.105 : 0.015;

  const carbonWeave = createCarbonWeaveTexture();
  const brakeDiscTex = createBrakeDiscTexture();
  const flakeBumpTex = createMetallicFlakeBumpTexture();

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: tuning.paintColor,
    roughness: 0.15,
    metalness: 0.38,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    bumpMap: flakeBumpTex,
    bumpScale: 0.0022,
  });

  const carbonMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: carbonWeave.map,
    bumpMap: carbonWeave.bumpMap,
    bumpScale: 0.008,
    roughness: 0.28,
    metalness: 0.38,
    clearcoat: 0.85,
    clearcoatRoughness: 0.12,
  });

  const darkTrimMat = new THREE.MeshStandardMaterial({
    color: 0x090d14,
    roughness: 0.65,
    metalness: 0.2,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b1322,
    roughness: 0.04,
    metalness: 0.12,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    transparent: true,
    opacity: 0.62,
  });

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.14,
    metalness: 0.94,
  });

  const burntTitaniumMat = new THREE.MeshStandardMaterial({
    color: 0x60a5fa,
    emissive: 0x3b0764,
    emissiveIntensity: 0.35,
    roughness: 0.18,
    metalness: 0.92,
  });

  const headlightHex =
    HEADLIGHT_TINT_OPTIONS.find((h) => h.id === tuning.headlightTint)?.hex || '#f0f9ff';
  const headlightMat = new THREE.MeshStandardMaterial({
    color: headlightHex,
    emissive: headlightHex,
    emissiveIntensity: 2.2,
    roughness: 0.08,
  });

  const taillightMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 2.3,
    roughness: 0.14,
  });

  const accentStripeMat = new THREE.MeshPhysicalMaterial({
    color: tuning.paintColor === '#f8fafc' ? '#1d4ed8' : '#f8fafc',
    roughness: 0.2,
    clearcoat: 0.85,
  });

  const driftDecalMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    roughness: 0.25,
    metalness: 0.2,
  });

  const spoonBlueMat = new THREE.MeshPhysicalMaterial({
    color: 0x1d4ed8,
    roughness: 0.18,
    metalness: 0.3,
    clearcoat: 0.9,
  });

  const goldDecalMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    roughness: 0.22,
    metalness: 0.75,
  });

  const rollCageMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    roughness: 0.25,
    metalness: 0.55,
  });

  // Contact shadow
  if (contactShadowTex) {
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(W * 1.48, L * 1.2),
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

  // 1. Sculpted Lower Chassis Beltline
  const profile = createSideProfileShape(spec.archetype, L);
  const chassisGeo = new THREE.ExtrudeGeometry(profile, {
    depth: bodyWidth,
    bevelEnabled: true,
    bevelThickness: 0.085,
    bevelSize: 0.06,
    bevelSegments: 4,
    curveSegments: 20,
  });
  chassisGeo.translate(0, 0, -bodyWidth * 0.5);
  chassisGeo.rotateY(-Math.PI / 2);
  chassisGeo.computeVertexNormals();

  const chassis = new THREE.Mesh(chassisGeo, paintMat);
  chassis.position.y = stanceDrop;
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  bodyGroup.add(chassis);

  // Sculpted Hood Style (Stock / Vented Carbon / Turbo Scoop / Clear Window over VTEC/V8 Engine!)
  const useCarbonHood =
    tuning.livery === 'CARBON_HOOD' || tuning.hoodStyle === 'VENTED_CARBON';
  const hoodMat =
    tuning.livery === 'SPOON_YELLOW_BLUE'
      ? spoonBlueMat
      : useCarbonHood
        ? carbonMat
        : paintMat;

  const isSuv = spec.archetype === 'G_WAGON_SUV';
  const isTruck = spec.archetype === 'PICKUP_TRUCK';
  const isBuggy = spec.archetype === 'BAJA_BUGGY';
  const isRoadster = spec.archetype === 'MIATA_ROADSTER';
  const isBeetle = spec.archetype === 'VW_BEETLE';
  const isPolice = spec.archetype === 'POLICE_R35';
  const bodyLift = isSuv || isTruck || isBuggy ? 0.24 : 0;

  if (tuning.hoodStyle === 'CLEAR_ENGINE') {
    // Detailed visible red engine valve cover + 4 intake runners under clear hood window!
    const engineBlock = new THREE.Mesh(
      new THREE.BoxGeometry(bodyWidth * 0.44, 0.12, L * 0.22),
      rollCageMat
    );
    engineBlock.position.set(0, 0.6 + bodyLift + stanceDrop, L * 0.29);
    bodyGroup.add(engineBlock);
    [-0.12, -0.04, 0.04, 0.12].forEach((rx) => {
      const runner = new THREE.Mesh(
        new THREE.CylinderGeometry(0.022, 0.022, L * 0.18, 8),
        chromeMat
      );
      runner.rotation.x = Math.PI / 2;
      runner.position.set(rx, 0.67 + bodyLift + stanceDrop, L * 0.29);
      bodyGroup.add(runner);
    });
    const clearHood = new THREE.Mesh(
      new THREE.BoxGeometry(bodyWidth * 0.64, 0.025, L * 0.3),
      glassMat
    );
    clearHood.position.set(0, 0.67 + bodyLift + stanceDrop, L * 0.29);
    clearHood.rotation.x = 0.09;
    bodyGroup.add(clearHood);
  } else {
    const hoodBulge = new THREE.Mesh(
      new THREE.BoxGeometry(bodyWidth * 0.48, 0.045, L * 0.29),
      hoodMat
    );
    hoodBulge.position.set(0, 0.64 + bodyLift + stanceDrop, L * 0.28);
    hoodBulge.rotation.x = 0.09;
    bodyGroup.add(hoodBulge);

    if (useCarbonHood || tuning.livery === 'SPOON_YELLOW_BLUE') {
      const hoodSkin = new THREE.Mesh(
        new THREE.BoxGeometry(bodyWidth * 0.74, 0.03, L * 0.34),
        hoodMat
      );
      hoodSkin.position.set(0, 0.625 + bodyLift + stanceDrop, L * 0.3);
      hoodSkin.rotation.x = 0.11;
      bodyGroup.add(hoodSkin);
    }

    if (tuning.hoodStyle === 'VENTED_CARBON') {
      [-bodyWidth * 0.18, bodyWidth * 0.18].forEach((vx) => {
        const louver = new THREE.Mesh(
          new THREE.BoxGeometry(0.2, 0.035, 0.22),
          darkTrimMat
        );
        louver.position.set(vx, 0.655 + bodyLift + stanceDrop, L * 0.31);
        louver.rotation.x = 0.2;
        bodyGroup.add(louver);
      });
    } else if (tuning.hoodStyle === 'SCOOP_TURBO') {
      const scoop = new THREE.Mesh(
        new THREE.BoxGeometry(bodyWidth * 0.32, 0.09, L * 0.17),
        carbonMat
      );
      scoop.position.set(0, 0.695 + bodyLift + stanceDrop, L * 0.27);
      scoop.rotation.x = 0.06;
      bodyGroup.add(scoop);

      const scoopMouth = new THREE.Mesh(
        new THREE.BoxGeometry(bodyWidth * 0.26, 0.055, 0.03),
        darkTrimMat
      );
      scoopMouth.position.set(0, 0.7 + bodyLift + stanceDrop, L * 0.355);
      bodyGroup.add(scoopMouth);
    }
  }

  // 2. Tapered Automotive Cabin Greenhouse + Visible Cockpit Interior
  const isMidEngine = [
    'HONDA_NSX',
    'FERRARI_SF90',
    'LAMBO_SVJ',
    'MCLAREN_P1',
    'BUGATTI_CHIRON',
    'KOENIGSEGG_JESKO',
    'PAGANI_ZONDA',
  ].includes(spec.archetype);
  const isHatch = spec.archetype === 'CIVIC_TYPE_R';

  const cabinFrontZ = isMidEngine
    ? L * 0.25
    : isSuv || isTruck || isBuggy
      ? L * 0.24
      : isHatch || isBeetle
        ? L * 0.21
        : L * 0.18;
  const cabinFrontTopZ = isSuv
    ? L * 0.14
    : isTruck || isBuggy
      ? L * 0.14
      : isMidEngine
        ? L * 0.05
        : isHatch
          ? L * 0.04
          : L * 0.02;
  const cabinRearTopZ = isSuv
    ? -L * 0.42
    : isTruck || isBuggy
      ? -L * 0.14
      : isMidEngine
        ? -L * 0.18
        : isHatch
          ? -L * 0.31
          : -L * 0.21;
  const cabinRearZ = isSuv
    ? -L * 0.47
    : isTruck || isBuggy
      ? -L * 0.26
      : isMidEngine
        ? -L * 0.38
        : isHatch
          ? -L * 0.44
          : -L * 0.37;
  const cabinHeight = isSuv || isTruck || isBuggy
    ? 0.58
    : isBeetle
      ? 0.56
      : spec.category === 'HYPERCAR'
        ? 0.36
        : isRoadster
          ? 0.34
          : isHatch
            ? 0.44
            : 0.42;
  const cabinBaseY = (isSuv || isTruck || isBuggy ? 0.94 : 0.7) + stanceDrop;

  // Interior cockpit tub + racing bucket seats + steering wheel (visible through glass!)
  const interiorGroup = new THREE.Group();
  interiorGroup.position.y = cabinBaseY;
  const dash = new THREE.Mesh(
    new THREE.BoxGeometry(bodyWidth * 0.7, 0.14, 0.24),
    darkTrimMat
  );
  dash.position.set(0, 0.08, cabinFrontZ - 0.24);
  interiorGroup.add(dash);

  const steeringWheel = new THREE.Mesh(
    new THREE.TorusGeometry(0.11, 0.018, 8, 16),
    carbonMat
  );
  steeringWheel.position.set(bodyWidth * 0.18, 0.15, cabinFrontZ - 0.38);
  steeringWheel.rotation.x = 0.35;
  interiorGroup.add(steeringWheel);

  [-bodyWidth * 0.19, bodyWidth * 0.19].forEach((sx) => {
    const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.3, 0.08), darkTrimMat);
    seatBack.position.set(sx, 0.15, cabinRearTopZ + 0.12);
    seatBack.rotation.x = -0.18;
    interiorGroup.add(seatBack);

    const headrest = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.07), driftDecalMat);
    headrest.position.set(sx, 0.31, cabinRearTopZ + 0.08);
    interiorGroup.add(headrest);
  });

  // Optional Tubular Racing Roll Cage inside cabin!
  if (tuning.rollCage) {
    const hoopBar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.022, bodyWidth * 0.62, 8),
      rollCageMat
    );
    hoopBar.rotation.z = Math.PI / 2;
    hoopBar.position.set(0, cabinHeight - 0.06, cabinRearTopZ + 0.05);
    interiorGroup.add(hoopBar);

    [-1, 1].forEach((side) => {
      const pillar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.02, 0.02, cabinHeight * 0.9, 8),
        rollCageMat
      );
      pillar.position.set(side * bodyWidth * 0.28, cabinHeight * 0.45, cabinRearTopZ + 0.05);
      interiorGroup.add(pillar);

      const diag = new THREE.Mesh(
        new THREE.CylinderGeometry(0.018, 0.018, Math.abs(cabinFrontTopZ - cabinRearTopZ), 8),
        rollCageMat
      );
      diag.rotation.x = Math.PI / 2;
      diag.position.set(
        side * bodyWidth * 0.28,
        cabinHeight - 0.07,
        (cabinFrontTopZ + cabinRearTopZ) * 0.5
      );
      interiorGroup.add(diag);
    });
  }
  bodyGroup.add(interiorGroup);

  // Tapered glazed greenhouse shell
  const cabinGeo = createTaperedCabinGeometry(
    bodyWidth * 0.84,
    bodyWidth * 0.64,
    cabinHeight,
    cabinFrontZ,
    cabinFrontTopZ,
    cabinRearTopZ,
    cabinRearZ
  );
  const cabinGlassMesh = new THREE.Mesh(cabinGeo, glassMat);
  cabinGlassMesh.position.y = cabinBaseY;
  bodyGroup.add(cabinGlassMesh);

  // Painted Roof Cap & Roof Scoop
  const roofCapLen = Math.abs(cabinFrontTopZ - cabinRearTopZ) + 0.05;
  const roofCapMat =
    tuning.livery === 'SPOON_YELLOW_BLUE'
      ? spoonBlueMat
      : tuning.livery === 'CARBON_HOOD' || tuning.livery === 'PANDA_TWO_TONE'
        ? carbonMat
        : paintMat;
  const roofCap = new THREE.Mesh(
    new THREE.BoxGeometry(bodyWidth * 0.65, 0.04, roofCapLen),
    roofCapMat
  );
  roofCap.position.set(
    0,
    cabinBaseY + cabinHeight + 0.005,
    (cabinFrontTopZ + cabinRearTopZ) * 0.5
  );
  roofCap.castShadow = true;
  bodyGroup.add(roofCap);

  if (tuning.roofScoop) {
    const rScoop = new THREE.Mesh(
      new THREE.BoxGeometry(bodyWidth * 0.24, 0.095, roofCapLen * 0.65),
      carbonMat
    );
    rScoop.position.set(
      0,
      cabinBaseY + cabinHeight + 0.06,
      (cabinFrontTopZ + cabinRearTopZ) * 0.5 - 0.04
    );
    rScoop.castShadow = true;
    bodyGroup.add(rScoop);
  }

  // Special Vehicle Class Attachments (Police Lightbar, G-Wagon Spare Wheel, Pickup Bed & Roll Bar)
  let policeRedLight: THREE.MeshStandardMaterial | null = null;
  let policeBlueLight: THREE.MeshStandardMaterial | null = null;
  if (isPolice) {
    const barZ = (cabinFrontTopZ + cabinRearTopZ) * 0.5 + 0.06;
    const barY = cabinBaseY + cabinHeight + 0.075;
    const barBase = new THREE.Mesh(new THREE.BoxGeometry(bodyWidth * 0.6, 0.045, 0.22), darkTrimMat);
    barBase.position.set(0, barY, barZ);
    bodyGroup.add(barBase);

    policeRedLight = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xef4444,
      emissiveIntensity: 2.2,
    });
    policeBlueLight = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 2.2,
    });
    const redPod = new THREE.Mesh(new THREE.BoxGeometry(bodyWidth * 0.26, 0.075, 0.2), policeRedLight);
    redPod.position.set(-bodyWidth * 0.16, barY + 0.045, barZ);
    bodyGroup.add(redPod);

    const bluePod = new THREE.Mesh(new THREE.BoxGeometry(bodyWidth * 0.26, 0.075, 0.2), policeBlueLight);
    bluePod.position.set(bodyWidth * 0.16, barY + 0.045, barZ);
    bodyGroup.add(bluePod);
  }

  if (isSuv) {
    // G-Class Rear Door Spare Tire + Roof Expedition Rack
    const spareTire = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.36, 0.24, 20),
      darkTrimMat
    );
    spareTire.rotation.x = Math.PI / 2;
    spareTire.position.set(0, 0.85 + stanceDrop, -L * 0.53);
    spareTire.castShadow = true;
    bodyGroup.add(spareTire);

    const spareCover = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.28, 0.26, 18),
      paintMat
    );
    spareCover.rotation.x = Math.PI / 2;
    spareCover.position.set(0, 0.85 + stanceDrop, -L * 0.54);
    bodyGroup.add(spareCover);
  }

  if (isTruck || isBuggy) {
    // Open Cargo Bed Liner / Offroad Rear Spare Tire + Sport Roll Bar
    const bedLiner = new THREE.Mesh(
      new THREE.BoxGeometry(bodyWidth * 0.84, 0.05, L * 0.32),
      darkTrimMat
    );
    bedLiner.position.set(0, 0.88 + stanceDrop, -L * 0.33);
    bodyGroup.add(bedLiner);

    const rollHoops = new THREE.Mesh(
      new THREE.BoxGeometry(bodyWidth * 0.82, 0.38, 0.12),
      isBuggy ? headlightMat : darkTrimMat
    );
    rollHoops.position.set(0, 1.08 + stanceDrop, -L * 0.19);
    bodyGroup.add(rollHoops);

    if (isBuggy) {
      const spare = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.24, 18), darkTrimMat);
      spare.rotation.x = Math.PI / 2;
      spare.rotation.z = 0.25;
      spare.position.set(0, 1.12 + stanceDrop, -L * 0.38);
      bodyGroup.add(spare);
    }
  }

  // Side Mirrors on sculpted stalks (red mirror caps for Type R Champion!)
  const mirrorMat = tuning.livery === 'TYPE_R_CHAMPION' ? rollCageMat : paintMat;
  [-1, 1].forEach((side) => {
    const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.03, 0.04), darkTrimMat);
    stalk.position.set(side * (bodyWidth * 0.48), cabinBaseY + 0.04, cabinFrontZ - 0.12);
    bodyGroup.add(stalk);

    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.075, 0.11), mirrorMat);
    mirror.position.set(side * (bodyWidth * 0.56), cabinBaseY + 0.07, cabinFrontZ - 0.13);
    mirror.castShadow = true;
    bodyGroup.add(mirror);
  });

  // 3. Livery Graphics
  if (tuning.livery === 'RACING_STRIPES') {
    [-0.14, 0.14].forEach((sx) => {
      const hoodStripe = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, 0.025, L * 0.36),
        accentStripeMat
      );
      hoodStripe.position.set(sx, 0.625 + stanceDrop, L * 0.31);
      hoodStripe.rotation.x = 0.11;
      bodyGroup.add(hoodStripe);

      const roofStripe = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, 0.044, roofCapLen + 0.02),
        accentStripeMat
      );
      roofStripe.position.set(
        sx,
        cabinBaseY + cabinHeight + 0.01,
        (cabinFrontTopZ + cabinRearTopZ) * 0.5
      );
      bodyGroup.add(roofStripe);
    });
  } else if (tuning.livery === 'PANDA_TWO_TONE') {
    [-1, 1].forEach((side) => {
      const pandaLower = new THREE.Mesh(
        new THREE.BoxGeometry(0.05, 0.2, L * 0.96),
        darkTrimMat
      );
      pandaLower.position.set(side * (bodyWidth * 0.505), 0.29 + stanceDrop, 0);
      bodyGroup.add(pandaLower);
    });
  } else if (tuning.livery === 'DRIFT_FLAME') {
    [-1, 1].forEach((side) => {
      const flank = new THREE.Mesh(
        new THREE.BoxGeometry(0.04, 0.22, L * 0.52),
        driftDecalMat
      );
      flank.position.set(side * (bodyWidth * 0.51), 0.42 + stanceDrop, -L * 0.04);
      flank.rotation.x = -0.14;
      bodyGroup.add(flank);
    });
  } else if (tuning.livery === 'TYPE_R_CHAMPION') {
    // Signature Type R red front lip pinstripe + red rocker accents + red emblem badge
    const redFrontPin = new THREE.Mesh(
      new THREE.BoxGeometry(bodyWidth * 1.05, 0.022, 0.04),
      rollCageMat
    );
    redFrontPin.position.set(0, 0.195 + stanceDrop, L * 0.54);
    bodyGroup.add(redFrontPin);

    [-1, 1].forEach((side) => {
      const sidePin = new THREE.Mesh(
        new THREE.BoxGeometry(0.04, 0.032, L * 0.56),
        rollCageMat
      );
      sidePin.position.set(side * (bodyWidth * 0.54), 0.225 + stanceDrop, 0);
      bodyGroup.add(sidePin);
    });

    const badge = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.08, 0.04), rollCageMat);
    badge.position.set(0, 0.43 + stanceDrop, L * 0.515);
    bodyGroup.add(badge);
  } else if (tuning.livery === 'LIBERTY_GOLD') {
    [-1, 1].forEach((side) => {
      const goldStripe = new THREE.Mesh(
        new THREE.BoxGeometry(0.045, 0.12, L * 0.72),
        goldDecalMat
      );
      goldStripe.position.set(side * (bodyWidth * 0.515), 0.36 + stanceDrop, 0);
      bodyGroup.add(goldStripe);
    });
  }

  // 4. Mid-Engine Side Air Intakes / Door Scallops
  [-1, 1].forEach((side) => {
    if (isMidEngine) {
      const intake = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.26, L * 0.22), darkTrimMat);
      intake.position.set(side * (bodyWidth * 0.49), 0.46 + stanceDrop, -L * 0.08);
      bodyGroup.add(intake);
    } else {
      // Door crease / side vent behind front wheel
      const gill = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.18, 0.16), darkTrimMat);
      gill.position.set(side * (bodyWidth * 0.5), 0.43 + stanceDrop, L * 0.14);
      bodyGroup.add(gill);
    }
  });

  // 5. Front Aero Bumper, Grille & Canards
  const yBump = isSuv || isTruck ? 0.15 : 0;
  const splitterScale =
    tuning.frontAero === 'TIME_ATTACK' ? 1.18 : tuning.frontAero === 'LIP_SPLITTER' ? 1.09 : 1.02;
  const splitterDepth = tuning.frontAero === 'TIME_ATTACK' ? 0.42 : 0.32;
  const frontSplitter = new THREE.Mesh(
    new THREE.BoxGeometry(bodyWidth * splitterScale * (isWidebody ? 1.08 : 1.0), 0.055, splitterDepth),
    carbonMat
  );
  frontSplitter.position.set(0, 0.16 + yBump + stanceDrop, L * 0.49);
  frontSplitter.castShadow = true;
  bodyGroup.add(frontSplitter);

  if (tuning.frontAero !== 'STOCK') {
    // Metallic splitter support struts
    [-bodyWidth * 0.22, bodyWidth * 0.22].forEach((rx) => {
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.16, 8), chromeMat);
      rod.position.set(rx, 0.24 + yBump + stanceDrop, L * 0.54);
      rod.rotation.x = -0.25;
      bodyGroup.add(rod);
    });
  }

  if (tuning.frontAero === 'TIME_ATTACK') {
    // Front bumper dive-plane canards
    [-1, 1].forEach((side) => {
      const canard = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.03, 0.24), carbonMat);
      canard.position.set(side * (bodyWidth * 0.55), 0.28 + yBump + stanceDrop, L * 0.46);
      canard.rotation.z = side * 0.22;
      bodyGroup.add(canard);
    });
  }

  // Front Recessed Intercooler Grille
  const grilleW = spec.archetype === 'BUGATTI_CHIRON' ? bodyWidth * 0.34 : bodyWidth * 0.6;
  const grille = new THREE.Mesh(new THREE.BoxGeometry(grilleW, isSuv || isTruck ? 0.28 : 0.18, 0.08), darkTrimMat);
  grille.position.set(0, 0.27 + (isSuv || isTruck ? 0.26 : 0) + stanceDrop, L * 0.505);
  bodyGroup.add(grille);

  // Side Skirts + Widebody Fender Overfenders + Dark Wheel Wells
  const skirtDepth = isWidebody ? 0.13 : 0.07;
  const frontAxleZ = L * 0.31;
  const rearAxleZ = -L * 0.31;
  const wellR = isSuv || isTruck ? 0.46 : 0.39;

  [-1, 1].forEach((side) => {
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(skirtDepth, 0.085, L * 0.56), carbonMat);
    skirt.position.set(side * (bodyWidth * 0.51 + skirtDepth * 0.35), 0.17 + yBump + stanceDrop, 0);
    skirt.castShadow = true;
    bodyGroup.add(skirt);

    [frontAxleZ, rearAxleZ].forEach((az) => {
      // Dark recessed inner wheel well
      const well = new THREE.Mesh(
        new THREE.CylinderGeometry(wellR, wellR, 0.28, 16, 1, false, -Math.PI * 0.5, Math.PI),
        darkTrimMat
      );
      well.rotation.z = Math.PI / 2;
      well.position.set(side * (bodyWidth * 0.41), wellR - 0.04 + stanceDrop, az);
      bodyGroup.add(well);

      if (isWidebody) {
        const arch = new THREE.Mesh(
          new THREE.CylinderGeometry(wellR + 0.04, wellR + 0.04, 0.14, 18, 1, false, -Math.PI * 0.5, Math.PI),
          paintMat
        );
        arch.rotation.z = Math.PI / 2;
        arch.position.set(side * (bodyWidth * 0.52), wellR - 0.05 + stanceDrop, az);
        arch.castShadow = true;
        bodyGroup.add(arch);
      }
    });
  });

  // Rear Fascia Panel + Aggressive Diffuser Fins
  const rearFascia = new THREE.Mesh(
    new THREE.BoxGeometry(bodyWidth * 0.92, 0.34, 0.06),
    darkTrimMat
  );
  rearFascia.position.set(0, 0.42 + yBump + stanceDrop, -L * 0.505);
  bodyGroup.add(rearFascia);

  const rearDiffuser = new THREE.Mesh(
    new THREE.BoxGeometry(bodyWidth * 0.92, 0.14, 0.26),
    carbonMat
  );
  rearDiffuser.position.set(0, 0.18 + yBump + stanceDrop, -L * 0.5);
  bodyGroup.add(rearDiffuser);

  // 4 Vertical Diffuser Strakes
  [-0.3, -0.1, 0.1, 0.3].forEach((frac) => {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.13, 0.22), carbonMat);
    fin.position.set(bodyWidth * frac, 0.17 + yBump + stanceDrop, -L * 0.52);
    bodyGroup.add(fin);
  });

  // 6. Multi-Element Headlights & Taillights
  const lightY = isSuv || isTruck ? 0.68 : 0.43;
  [-1, 1].forEach((side) => {
    const hx = side * bodyWidth * 0.35;
    // Recessed housing
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.11, 0.08), darkTrimMat);
    housing.position.set(hx, lightY + stanceDrop, L * 0.49);
    bodyGroup.add(housing);

    // Dual projector orbs inside housing
    [-0.07, 0.07].forEach((ox) => {
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 10), headlightMat);
      orb.position.set(hx + ox, lightY + stanceDrop, L * 0.525);
      bodyGroup.add(orb);
    });

    // Sharp DRL LED brow
    const drl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.02, 0.03), headlightMat);
    drl.position.set(hx, lightY + 0.05 + stanceDrop, L * 0.52);
    bodyGroup.add(drl);

    // Signature Taillights
    if (spec.archetype === 'NISSAN_R34' || spec.archetype === 'FERRARI_SF90') {
      [0.24, 0.39].forEach((txFrac, idx) => {
        const r = idx === 0 ? 0.056 : 0.072;
        const halo = new THREE.Mesh(new THREE.TorusGeometry(r, 0.018, 10, 20), taillightMat);
        halo.position.set(side * bodyWidth * txFrac, 0.54 + stanceDrop, -L * 0.528);
        bodyGroup.add(halo);
      });
    } else if (spec.archetype === 'CIVIC_TYPE_R') {
      // Type R C-shaped LED light bar spanning rear hatch
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.042, 0.04), taillightMat);
      bar.position.set(side * bodyWidth * 0.25, 0.58 + stanceDrop, -L * 0.525);
      bodyGroup.add(bar);
      const hook = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.12, 0.04), taillightMat);
      hook.position.set(side * bodyWidth * 0.44, 0.53 + stanceDrop, -L * 0.525);
      bodyGroup.add(hook);
    } else if (spec.archetype === 'LAMBO_SVJ' || spec.archetype === 'KOENIGSEGG_JESKO') {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.035, 0.04), taillightMat);
      bar.position.set(side * bodyWidth * 0.31, 0.54 + stanceDrop, -L * 0.525);
      bodyGroup.add(bar);
      const yArm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.025, 0.04), taillightMat);
      yArm.position.set(side * bodyWidth * 0.42, 0.58 + stanceDrop, -L * 0.525);
      yArm.rotation.z = side * 0.65;
      bodyGroup.add(yArm);
    } else {
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.07, 0.04), taillightMat);
      tail.position.set(side * bodyWidth * 0.31, (isSuv || isTruck ? 0.72 : 0.54) + stanceDrop, -L * 0.525);
      bodyGroup.add(tail);
    }
  });

  // 7. Selectable Exhaust (Dual / Quad Titanium / Supercar Center / Civic Type R Triple!)
  const nitroFlames: THREE.Mesh[] = [];
  const flameMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.92,
  });

  const exhaustMat = tuning.exhaust === 'QUAD_TITANIUM' ? burntTitaniumMat : chromeMat;
  const pipeOffsets =
    tuning.exhaust === 'CENTER_TRIPLE'
      ? [-0.11, 0, 0.11]
      : tuning.exhaust === 'CENTER_SUPERCAR'
        ? [-0.085, 0.085]
        : tuning.exhaust === 'QUAD_TITANIUM'
          ? [-bodyWidth * 0.32, -bodyWidth * 0.22, bodyWidth * 0.22, bodyWidth * 0.32]
          : [-bodyWidth * 0.28, bodyWidth * 0.28];

  pipeOffsets.forEach((ex, idx) => {
    const isCenterRedTip = tuning.exhaust === 'CENTER_TRIPLE' && idx === 1;
    const tipR = isCenterRedTip ? 0.042 : 0.055;
    const pipe = new THREE.Mesh(
      new THREE.CylinderGeometry(tipR, tipR * 1.05, 0.16, 12),
      isCenterRedTip ? rollCageMat : exhaustMat
    );
    pipe.rotation.x = Math.PI / 2;
    pipe.position.set(ex, 0.22 + yBump + stanceDrop, -L * 0.525);
    bodyGroup.add(pipe);

    if (idx < 2 || (tuning.exhaust !== 'QUAD_TITANIUM' && tuning.exhaust !== 'CENTER_TRIPLE') || (tuning.exhaust === 'CENTER_TRIPLE' && idx !== 1) || idx === 0 || idx === 3) {
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.072, 0.6, 10), flameMat);
      flame.rotation.x = -Math.PI / 2;
      flame.position.set(ex, 0.22 + yBump + stanceDrop, -L * 0.59 - 0.26);
      flame.visible = false;
      flame.userData.noExport = true;
      bodyGroup.add(flame);
      nitroFlames.push(flame);
    }
  });

  // 8. Selectable Rear Spoiler (6 styles!)
  if (tuning.spoiler !== 'NONE') {
    const rearDeckY = (isSuv || isTruck ? 0.94 : 0.7) + stanceDrop;
    const wingZ = -L * 0.45;
    if (tuning.spoiler === 'DUCKTAIL') {
      const duck = new THREE.Mesh(
        new THREE.BoxGeometry(bodyWidth * 0.92, 0.14, 0.16),
        paintMat
      );
      duck.position.set(0, rearDeckY + 0.05, wingZ - 0.04);
      duck.rotation.x = 0.45;
      duck.castShadow = true;
      bodyGroup.add(duck);
    } else {
      const wingY =
        tuning.spoiler === 'TWIN_CARBON' || tuning.spoiler === 'SWAN_NECK'
          ? 1.0
          : tuning.spoiler === 'GT_WING'
            ? 0.93
            : 0.79;
      const wingMat = tuning.spoiler === 'STOCK' ? paintMat : carbonMat;
      const wingW = tuning.spoiler === 'STOCK' ? bodyWidth * 0.94 : bodyWidth * 1.1;

      [-bodyWidth * 0.27, bodyWidth * 0.27].forEach((sx) => {
        const strutH = Math.max(0.09, wingY + stanceDrop - rearDeckY);
        const strut = new THREE.Mesh(new THREE.BoxGeometry(0.04, strutH, 0.14), carbonMat);
        strut.position.set(
          sx,
          rearDeckY + strutH * 0.5 + (tuning.spoiler === 'SWAN_NECK' ? 0.05 : 0),
          wingZ
        );
        strut.castShadow = true;
        bodyGroup.add(strut);
      });

      const blade = new THREE.Mesh(new THREE.BoxGeometry(wingW, 0.042, 0.25), wingMat);
      blade.position.set(0, wingY + stanceDrop, wingZ - 0.03);
      blade.rotation.x = -0.15;
      blade.castShadow = true;
      bodyGroup.add(blade);

      if (tuning.spoiler === 'TWIN_CARBON') {
        const upperBlade = new THREE.Mesh(
          new THREE.BoxGeometry(wingW * 0.96, 0.032, 0.16),
          paintMat
        );
        upperBlade.position.set(0, wingY + 0.095 + stanceDrop, wingZ - 0.06);
        upperBlade.rotation.x = -0.18;
        upperBlade.castShadow = true;
        bodyGroup.add(upperBlade);
      }

      [-1, 1].forEach((side) => {
        const endplate = new THREE.Mesh(
          new THREE.BoxGeometry(0.025, tuning.spoiler === 'STOCK' ? 0.1 : 0.2, 0.3),
          wingMat
        );
        endplate.position.set(side * wingW * 0.5, wingY + stanceDrop, wingZ - 0.03);
        bodyGroup.add(endplate);
      });
    }
  }

  // 9. Neon Underglow
  let underglowLight: THREE.PointLight | null = null;
  if (tuning.underglowColor !== 'NONE') {
    const glowColor = new THREE.Color(tuning.underglowColor);
    const glowMat = new THREE.MeshBasicMaterial({
      color: glowColor,
      transparent: true,
      opacity: 0.82,
    });
    const glowBar = new THREE.Mesh(new THREE.PlaneGeometry(bodyWidth * 1.18, L * 0.9), glowMat);
    glowBar.rotation.x = -Math.PI / 2;
    glowBar.position.y = 0.022;
    glowBar.userData.noExport = true;
    root.add(glowBar);

    underglowLight = new THREE.PointLight(glowColor, 2.4, 5.0, 1.7);
    underglowLight.position.set(0, 0.16, 0);
    underglowLight.userData.noExport = true;
    root.add(underglowLight);
  }

  // 10. Articulated 4 Wheels with Rounded Sidewalls, Rim Design & Stance Camber
  const wheelRadius = isSuv || isTruck || isBuggy ? 0.42 : 0.34;
  const wheelWidth = isSuv || isTruck || isBuggy ? 0.32 : isWidebody ? 0.3 : 0.255;
  const rimHex = RIM_OPTIONS.find((r) => r.id === tuning.rimStyle)?.hex || '#e2e8f0';
  const trackHalfW = W * 0.5 - wheelWidth * 0.3 + (isWidebody ? 0.045 : 0);

  const fl = createWheelAssembly(wheelRadius, wheelWidth, rimHex, tuning.rimDesign, true, camberRad, brakeDiscTex);
  fl.steerGroup.position.set(trackHalfW, wheelRadius, frontAxleZ);
  root.add(fl.steerGroup);

  const fr = createWheelAssembly(wheelRadius, wheelWidth, rimHex, tuning.rimDesign, false, camberRad, brakeDiscTex);
  fr.steerGroup.position.set(-trackHalfW, wheelRadius, frontAxleZ);
  root.add(fr.steerGroup);

  const rl = createWheelAssembly(wheelRadius, wheelWidth, rimHex, tuning.rimDesign, true, camberRad, brakeDiscTex);
  rl.steerGroup.position.set(trackHalfW, wheelRadius, rearAxleZ);
  root.add(rl.steerGroup);

  const rr = createWheelAssembly(wheelRadius, wheelWidth, rimHex, tuning.rimDesign, false, camberRad, brakeDiscTex);
  rr.steerGroup.position.set(-trackHalfW, wheelRadius, rearAxleZ);
  root.add(rr.steerGroup);

  const wheelSpinners = [fl.spinGroup, fr.spinGroup, rl.spinGroup, rr.spinGroup];
  let policeFlashPhase = 0;

  const update = (
    speedMs: number,
    steerAngle: number,
    nitroOn: boolean,
    braking: boolean,
    dt: number,
    slipAngleRad = 0,
    extraPitch = 0,
    extraRoll = 0
  ) => {
    // During drift, visually counter-steer front wheels toward the velocity direction!
    const visualSteer = steerAngle - slipAngleRad * 0.55;
    fl.steerGroup.rotation.y = THREE.MathUtils.clamp(visualSteer, -0.58, 0.58);
    fr.steerGroup.rotation.y = THREE.MathUtils.clamp(visualSteer, -0.58, 0.58);

    const spinDelta = (speedMs / wheelRadius) * dt;
    for (const w of wheelSpinners) {
      w.rotation.x += spinDelta;
    }

    // Dynamic chassis roll & pitch under cornering, drift, nitro & offroad suspension bounce
    const lateralRoll =
      (-steerAngle * Math.min(1, Math.abs(speedMs) / 26) * 0.085) -
      slipAngleRad * 0.075 +
      extraRoll;
    bodyGroup.rotation.z = THREE.MathUtils.damp(bodyGroup.rotation.z, lateralRoll, 12, dt);
    bodyGroup.rotation.x = THREE.MathUtils.damp(
      bodyGroup.rotation.x,
      (braking ? 0.032 : nitroOn ? -0.028 : 0) + extraPitch,
      12,
      dt
    );

    taillightMat.emissiveIntensity = braking ? 4.8 : 2.1;

    if (policeRedLight && policeBlueLight) {
      policeFlashPhase += dt * 10;
      const alt = Math.sin(policeFlashPhase) > 0;
      policeRedLight.emissiveIntensity = alt ? 3.5 : 0.4;
      policeBlueLight.emissiveIntensity = alt ? 0.4 : 3.5;
    }

    for (const flame of nitroFlames) {
      flame.visible = nitroOn;
      if (nitroOn) {
        const flicker = 0.85 + Math.random() * 0.45;
        flame.scale.set(1, flicker, 1);
      }
    }
  };

  const dispose = () => {
    carbonWeave.dispose();
    brakeDiscTex.dispose();
    flakeBumpTex.dispose();
    root.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.geometry) mesh.geometry.dispose();
      if (mesh.material) {
        if (Array.isArray(mesh.material)) mesh.material.forEach((m) => m.dispose());
        else mesh.material.dispose();
      }
    });
  };

  return {
    root,
    bodyGroup,
    frontSteerLeft: fl.steerGroup,
    frontSteerRight: fr.steerGroup,
    wheelSpinners,
    nitroFlames,
    brakeGlowMats: [taillightMat],
    underglowLight,
    hoodCamOffset: new THREE.Vector3(0, (isSuv || isTruck ? 1.62 : 1.24) + stanceDrop, L * 0.08),
    rearTrackHalfW: trackHalfW,
    rearAxleZ,
    update,
    dispose,
  };
}
