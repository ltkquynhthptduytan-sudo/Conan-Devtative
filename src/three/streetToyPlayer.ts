import * as THREE from 'three';

export interface StreetToyController {
  root: THREE.Group;
  setActiveToy: (toyId: string | null) => void;
  triggerActionBurst: () => void;
  update: (dt: number, elapsed: number, playerX: number, playerZ: number, playerYaw: number) => void;
  dispose: () => void;
}

export function createStreetToyController(): StreetToyController {
  const root = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(r: T): T => {
    disposables.push(r);
    return r;
  };

  let currentToyId: string | null = null;
  let burstTimer = 0;

  // Shared toy materials with crisp roughness separation
  const redGlossMat = track(
    new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.25, metalness: 0.2 })
  );
  const blueGlossMat = track(
    new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.3, metalness: 0.15 })
  );
  const purpleGlossMat = track(
    new THREE.MeshStandardMaterial({ color: 0x8b5cf6, roughness: 0.28, metalness: 0.45 })
  );
  const pinkGlowMat = track(
    new THREE.MeshBasicMaterial({ color: 0xf472b6, transparent: true, opacity: 0.92 })
  );
  const whiteMat = track(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.55 }));
  const darkTireMat = track(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.85 }));
  const goldMat = track(
    new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.28, metalness: 0.65 })
  );
  const cyanGlowMat = track(
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.9 })
  );
  const emeraldGlowMat = track(
    new THREE.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.88 })
  );
  const plushClothMat = track(new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.9 }));
  const plushSkinMat = track(new THREE.MeshStandardMaterial({ color: 0xf4ccb3, roughness: 0.82 }));
  const amberBrickMat = track(new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.4 }));
  const emeraldBrickMat = track(new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.4 }));
  const laserConeMat = track(
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );

  // =========================================================================
  // 1. COMPOSITE 3D MINI 4WD RC CAR
  // =========================================================================
  const rcGroup = new THREE.Group();
  const rcChassis = new THREE.Mesh(track(new THREE.BoxGeometry(0.42, 0.1, 0.72)), redGlossMat);
  rcChassis.position.y = 0.09;
  const rcCanopy = new THREE.Mesh(track(new THREE.BoxGeometry(0.28, 0.1, 0.34)), cyanGlowMat);
  rcCanopy.position.set(0, 0.17, -0.04);
  const rcSpoiler = new THREE.Mesh(track(new THREE.BoxGeometry(0.46, 0.04, 0.14)), goldMat);
  rcSpoiler.position.set(0, 0.22, -0.32);
  const rcBumper = new THREE.Mesh(track(new THREE.BoxGeometry(0.46, 0.04, 0.08)), goldMat);
  rcBumper.position.set(0, 0.08, 0.38);
  const rcFlame = new THREE.Mesh(track(new THREE.ConeGeometry(0.08, 0.38, 8)), cyanGlowMat);
  rcFlame.rotation.x = -Math.PI / 2;
  rcFlame.position.set(0, 0.1, -0.52);

  const rcWheelGeo = track(new THREE.CylinderGeometry(0.08, 0.08, 0.06, 12));
  const rcWheels: THREE.Mesh[] = [];
  (
    [
      [-0.22, 0.08, 0.22],
      [0.22, 0.08, 0.22],
      [-0.22, 0.08, -0.22],
      [0.22, 0.08, -0.22],
    ] as const
  ).forEach(([wx, wy, wz]) => {
    const w = new THREE.Mesh(rcWheelGeo, darkTireMat);
    w.rotation.z = Math.PI / 2;
    w.position.set(wx, wy, wz);
    rcGroup.add(w);
    rcWheels.push(w);
  });
  rcGroup.add(rcChassis, rcCanopy, rcSpoiler, rcBumper, rcFlame);
  rcGroup.visible = false;
  root.add(rcGroup);

  // =========================================================================
  // 2. COMPOSITE 3D RECON MINI DRONE
  // =========================================================================
  const droneGroup = new THREE.Group();
  const droneBody = new THREE.Mesh(track(new THREE.CylinderGeometry(0.18, 0.22, 0.12, 12)), whiteMat);
  const droneEye = new THREE.Mesh(track(new THREE.SphereGeometry(0.06, 10, 8)), redGlossMat);
  droneEye.position.set(0, -0.04, 0.16);
  const droneBeam = new THREE.Mesh(track(new THREE.ConeGeometry(0.95, 2.2, 16, 1, true)), laserConeMat);
  droneBeam.position.set(0, -1.15, 0);
  droneGroup.add(droneBody, droneEye, droneBeam);

  const rotorArmGeo = track(new THREE.BoxGeometry(0.05, 0.03, 0.34));
  const rotorDiscGeo = track(new THREE.CylinderGeometry(0.16, 0.16, 0.015, 12));
  const droneRotors: THREE.Mesh[] = [];
  [Math.PI / 4, (3 * Math.PI) / 4, (5 * Math.PI) / 4, (7 * Math.PI) / 4].forEach((ang) => {
    const arm = new THREE.Mesh(rotorArmGeo, darkTireMat);
    arm.position.set(Math.sin(ang) * 0.22, 0.02, Math.cos(ang) * 0.22);
    arm.rotation.y = ang;
    const rotor = new THREE.Mesh(rotorDiscGeo, cyanGlowMat);
    rotor.position.set(Math.sin(ang) * 0.35, 0.06, Math.cos(ang) * 0.35);
    droneGroup.add(arm, rotor);
    droneRotors.push(rotor);
  });
  droneGroup.visible = false;
  root.add(droneGroup);

  // =========================================================================
  // 3. COMPOSITE 3D BOUNCING PLUSH DUO
  // =========================================================================
  const plushGroup = new THREE.Group();
  const buildMiniPlush = (suitMat: THREE.Material, hatColorHex?: number) => {
    const p = new THREE.Group();
    const torso = new THREE.Mesh(track(new THREE.CylinderGeometry(0.12, 0.15, 0.26, 10)), suitMat);
    torso.position.y = 0.13;
    const head = new THREE.Mesh(track(new THREE.SphereGeometry(0.14, 12, 10)), plushSkinMat);
    head.position.y = 0.36;
    const bow = new THREE.Mesh(track(new THREE.BoxGeometry(0.12, 0.05, 0.04)), redGlossMat);
    bow.position.set(0, 0.24, 0.11);
    p.add(torso, head, bow);
    if (hatColorHex) {
      const hatMat = track(new THREE.MeshStandardMaterial({ color: hatColorHex, roughness: 0.45 }));
      const brim = new THREE.Mesh(track(new THREE.CylinderGeometry(0.19, 0.19, 0.03, 12)), hatMat);
      brim.position.y = 0.48;
      const top = new THREE.Mesh(track(new THREE.CylinderGeometry(0.12, 0.12, 0.14, 12)), hatMat);
      top.position.y = 0.56;
      p.add(brim, top);
    }
    return p;
  };
  const plushConan = buildMiniPlush(plushClothMat);
  plushConan.position.set(-0.35, 0, 0);
  const plushKid = buildMiniPlush(whiteMat, 0xf8fafc);
  plushKid.position.set(0.35, 0, 0);
  plushGroup.add(plushConan, plushKid);
  plushGroup.visible = false;
  root.add(plushGroup);

  // =========================================================================
  // 4. COMPOSITE 3D BRICK MINI TOWER
  // =========================================================================
  const brickGroup = new THREE.Group();
  const brickDefs: Array<{ w: number; h: number; d: number; y: number; mat: THREE.Material }> = [
    { w: 0.65, h: 0.16, d: 0.5, y: 0.08, mat: emeraldBrickMat },
    { w: 0.58, h: 0.22, d: 0.44, y: 0.27, mat: amberBrickMat },
    { w: 0.54, h: 0.22, d: 0.4, y: 0.49, mat: blueGlossMat },
    { w: 0.62, h: 0.16, d: 0.48, y: 0.68, mat: redGlossMat },
  ];
  brickDefs.forEach((b) => {
    const m = new THREE.Mesh(track(new THREE.BoxGeometry(b.w, b.h, b.d)), b.mat);
    m.position.y = b.y;
    brickGroup.add(m);
  });
  brickGroup.visible = false;
  root.add(brickGroup);

  // =========================================================================
  // 5. COMPOSITE 3D DETECTIVE BADGE EMBLEM
  // =========================================================================
  const badgeGroup = new THREE.Group();
  const badgeShield = new THREE.Mesh(track(new THREE.CylinderGeometry(0.24, 0.24, 0.06, 6)), goldMat);
  badgeShield.rotation.x = Math.PI / 2;
  const badgeGem = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.11, 0)), cyanGlowMat);
  badgeGem.position.z = 0.04;
  badgeGroup.add(badgeShield, badgeGem);
  badgeGroup.visible = false;
  root.add(badgeGroup);

  // =========================================================================
  // 6. COMPOSITE 3D AGASA SOCCER BALL + TURBO RING
  // =========================================================================
  const soccerGroup = new THREE.Group();
  const soccerCore = new THREE.Mesh(track(new THREE.IcosahedronGeometry(0.23, 1)), whiteMat);
  const soccerBelt = new THREE.Mesh(track(new THREE.TorusGeometry(0.25, 0.03, 8, 20)), emeraldGlowMat);
  soccerBelt.rotation.x = Math.PI / 2;
  const soccerPatch = new THREE.Mesh(track(new THREE.DodecahedronGeometry(0.19, 0)), darkTireMat);
  soccerGroup.add(soccerCore, soccerBelt, soccerPatch);
  soccerGroup.visible = false;
  root.add(soccerGroup);

  // =========================================================================
  // 7. COMPOSITE 3D SOLAR TURBO SKATEBOARD
  // =========================================================================
  const skateGroup = new THREE.Group();
  const skateDeck = new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 0.05, 0.92)), blueGlossMat);
  skateDeck.position.y = 0.14;
  const skateSolar = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 0.02, 0.56)), cyanGlowMat);
  skateSolar.position.set(0, 0.175, 0.05);
  const skateJet = new THREE.Mesh(track(new THREE.CylinderGeometry(0.06, 0.08, 0.18, 10)), goldMat);
  skateJet.rotation.x = Math.PI / 2;
  skateJet.position.set(0, 0.13, -0.46);
  const skateFlame = new THREE.Mesh(track(new THREE.ConeGeometry(0.07, 0.34, 8)), cyanGlowMat);
  skateFlame.rotation.x = -Math.PI / 2;
  skateFlame.position.set(0, 0.13, -0.68);
  skateGroup.add(skateDeck, skateSolar, skateJet, skateFlame);
  const skWheelGeo = track(new THREE.CylinderGeometry(0.06, 0.06, 0.05, 10));
  (
    [
      [-0.14, 0.06, 0.28],
      [0.14, 0.06, 0.28],
      [-0.14, 0.06, -0.28],
      [0.14, 0.06, -0.28],
    ] as const
  ).forEach(([wx, wy, wz]) => {
    const w = new THREE.Mesh(skWheelGeo, redGlossMat);
    w.rotation.z = Math.PI / 2;
    w.position.set(wx, wy, wz);
    skateGroup.add(w);
  });
  skateGroup.visible = false;
  root.add(skateGroup);

  // =========================================================================
  // 8. COMPOSITE 3D BEIKA MECHA ROBOT + ENERGY SWORD
  // =========================================================================
  const mechaGroup = new THREE.Group();
  const mechaTorso = new THREE.Mesh(track(new THREE.BoxGeometry(0.36, 0.38, 0.24)), purpleGlossMat);
  mechaTorso.position.y = 0.45;
  const mechaChest = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 0.16, 0.06)), goldMat);
  mechaChest.position.set(0, 0.48, 0.13);
  const mechaHead = new THREE.Mesh(track(new THREE.BoxGeometry(0.22, 0.2, 0.22)), whiteMat);
  mechaHead.position.y = 0.76;
  const mechaVisor = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, 0.06, 0.05)), cyanGlowMat);
  mechaVisor.position.set(0, 0.76, 0.11);
  const mechaArmL = new THREE.Mesh(track(new THREE.BoxGeometry(0.1, 0.28, 0.1)), purpleGlossMat);
  mechaArmL.position.set(-0.26, 0.44, 0);
  const mechaArmR = new THREE.Group();
  mechaArmR.position.set(0.26, 0.56, 0);
  const armMeshR = new THREE.Mesh(track(new THREE.BoxGeometry(0.1, 0.26, 0.1)), purpleGlossMat);
  armMeshR.position.y = -0.12;
  const mechaSword = new THREE.Mesh(track(new THREE.BoxGeometry(0.04, 0.52, 0.06)), cyanGlowMat);
  mechaSword.position.set(0, 0.14, 0.24);
  mechaSword.rotation.x = Math.PI / 4;
  mechaArmR.add(armMeshR, mechaSword);
  const mechaLegL = new THREE.Mesh(track(new THREE.BoxGeometry(0.12, 0.26, 0.14)), darkTireMat);
  mechaLegL.position.set(-0.1, 0.13, 0);
  const mechaLegR = new THREE.Mesh(track(new THREE.BoxGeometry(0.12, 0.26, 0.14)), darkTireMat);
  mechaLegR.position.set(0.1, 0.13, 0);
  mechaGroup.add(mechaTorso, mechaChest, mechaHead, mechaVisor, mechaArmL, mechaArmR, mechaLegL, mechaLegR);
  mechaGroup.visible = false;
  root.add(mechaGroup);

  // =========================================================================
  // 9. COMPOSITE 3D LIGHT-UP YOYO
  // =========================================================================
  const yoyoGroup = new THREE.Group();
  const yoyoDisc1 = new THREE.Mesh(track(new THREE.CylinderGeometry(0.17, 0.17, 0.04, 18)), pinkGlowMat);
  yoyoDisc1.rotation.z = Math.PI / 2;
  yoyoDisc1.position.x = -0.04;
  const yoyoDisc2 = new THREE.Mesh(track(new THREE.CylinderGeometry(0.17, 0.17, 0.04, 18)), cyanGlowMat);
  yoyoDisc2.rotation.z = Math.PI / 2;
  yoyoDisc2.position.x = 0.04;
  const yoyoHalo = new THREE.Mesh(track(new THREE.TorusGeometry(0.24, 0.025, 8, 24)), goldMat);
  yoyoHalo.rotation.y = Math.PI / 2;
  yoyoGroup.add(yoyoDisc1, yoyoDisc2, yoyoHalo);
  yoyoGroup.visible = false;
  root.add(yoyoGroup);

  // =========================================================================
  // BURST SPARK PARTICLES (Pooled zero-GC burst spheres)
  // =========================================================================
  const burstGeo = track(new THREE.SphereGeometry(0.075, 6, 6));
  const burstPool: Array<{
    mesh: THREE.Mesh;
    mat: THREE.MeshBasicMaterial;
    vx: number;
    vy: number;
    vz: number;
    life: number;
  }> = [];
  const burstColors = [0xfacc15, 0x38bdf8, 0xf43f5e, 0x34d399];
  for (let i = 0; i < 20; i++) {
    const mat = track(
      new THREE.MeshBasicMaterial({
        color: burstColors[i % burstColors.length],
        transparent: true,
        opacity: 1,
      })
    );
    const mesh = new THREE.Mesh(burstGeo, mat);
    mesh.visible = false;
    root.add(mesh);
    burstPool.push({ mesh, mat, vx: 0, vy: 0, vz: 0, life: 0 });
  }

  const spawnBurstAt = (cx: number, cy: number, cz: number) => {
    for (let i = 0; i < burstPool.length; i++) {
      const p = burstPool[i];
      const ang = (i / burstPool.length) * Math.PI * 2 + Math.random() * 0.4;
      const spd = 1.8 + Math.random() * 2.4;
      p.mesh.visible = true;
      p.mesh.position.set(cx, cy, cz);
      p.vx = Math.cos(ang) * spd;
      p.vy = 1.6 + Math.random() * 2.2;
      p.vz = Math.sin(ang) * spd;
      p.life = 0.75;
    }
  };

  let lastAnchorX = 0;
  let lastAnchorY = 0.6;
  let lastAnchorZ = 0;

  const setActiveToy = (toyId: string | null) => {
    currentToyId = toyId;
    rcGroup.visible = toyId === 'TOY_MINI_4WD';
    droneGroup.visible = toyId === 'TOY_MINI_DRONE';
    plushGroup.visible = toyId === 'TOY_PLUSH_DUO';
    brickGroup.visible = toyId === 'TOY_BRICK_SET';
    badgeGroup.visible = toyId === 'TOY_BADGE_FREE';
    soccerGroup.visible = toyId === 'TOY_SOCCER_BELT';
    skateGroup.visible = toyId === 'TOY_TURBO_SKATE';
    mechaGroup.visible = toyId === 'TOY_MECHA_ROBOT';
    yoyoGroup.visible = toyId === 'TOY_YOYO_LIGHT';
    if (toyId) {
      burstTimer = 1.3;
      spawnBurstAt(lastAnchorX, Math.max(0.5, lastAnchorY), lastAnchorZ);
    }
  };

  const triggerActionBurst = () => {
    if (!currentToyId) return;
    burstTimer = 1.4;
    spawnBurstAt(lastAnchorX, Math.max(0.5, lastAnchorY), lastAnchorZ);
  };

  const update = (
    dt: number,
    elapsed: number,
    playerX: number,
    playerZ: number,
    playerYaw: number
  ) => {
    if (burstTimer > 0) burstTimer = Math.max(0, burstTimer - dt);

    for (const p of burstPool) {
      if (p.life > 0) {
        p.life -= dt;
        if (p.life <= 0) {
          p.mesh.visible = false;
        } else {
          p.vy -= 5.8 * dt;
          p.mesh.position.x += p.vx * dt;
          p.mesh.position.y = Math.max(0.05, p.mesh.position.y + p.vy * dt);
          p.mesh.position.z += p.vz * dt;
          p.mat.opacity = Math.min(1, p.life * 1.5);
          p.mesh.scale.setScalar(0.5 + p.life);
        }
      }
    }

    if (!currentToyId) {
      lastAnchorX = playerX;
      lastAnchorY = 0.6;
      lastAnchorZ = playerZ;
      return;
    }

    if (currentToyId === 'TOY_MINI_4WD') {
      const speedMult = burstTimer > 0 ? 5.2 : 2.8;
      const orbitAngle = elapsed * speedMult;
      const rx = 1.75;
      const rz = 1.35;
      const cx = playerX + Math.cos(orbitAngle) * rx;
      const cz = playerZ + Math.sin(orbitAngle) * rz;
      const tx = -Math.sin(orbitAngle) * rx;
      const tz = Math.cos(orbitAngle) * rz;
      rcGroup.position.set(cx, 0.01, cz);
      rcGroup.rotation.y = Math.atan2(tx, tz);
      rcFlame.visible = burstTimer > 0 || Math.sin(elapsed * 18) > 0;
      rcFlame.scale.set(1, burstTimer > 0 ? 1.85 : 0.9, 1);
      for (const w of rcWheels) {
        w.rotation.x += dt * (burstTimer > 0 ? 32 : 16);
      }
      lastAnchorX = cx;
      lastAnchorY = 0.3;
      lastAnchorZ = cz;
    } else if (currentToyId === 'TOY_MINI_DRONE') {
      const orbit = elapsed * 1.45;
      const dx = playerX + Math.cos(orbit) * 1.3;
      const dz = playerZ + Math.sin(orbit) * 1.3;
      const dy = 2.35 + Math.sin(elapsed * 3.5) * 0.16;
      droneGroup.position.set(dx, dy, dz);
      droneGroup.rotation.y = Math.atan2(playerX - dx, playerZ - dz);
      droneBeam.visible = burstTimer > 0 || Math.sin(elapsed * 2.5) > 0.2;
      laserConeMat.opacity = burstTimer > 0 ? 0.38 : 0.18;
      for (const r of droneRotors) {
        r.rotation.y += dt * 36;
      }
      lastAnchorX = dx;
      lastAnchorY = dy;
      lastAnchorZ = dz;
    } else if (currentToyId === 'TOY_PLUSH_DUO') {
      const sideX = playerX + Math.cos(playerYaw) * 1.05;
      const sideZ = playerZ - Math.sin(playerYaw) * 1.05;
      plushGroup.position.set(sideX, 0, sideZ);
      plushGroup.rotation.y = playerYaw;
      const amp = burstTimer > 0 ? 0.55 : 0.22;
      plushConan.position.y = Math.abs(Math.sin(elapsed * 5.2)) * amp;
      plushKid.position.y = Math.abs(Math.sin(elapsed * 5.2 + 1.4)) * amp;
      if (burstTimer > 0) {
        plushConan.rotation.y += dt * 8;
        plushKid.rotation.y -= dt * 8;
      } else {
        plushConan.rotation.y = 0;
        plushKid.rotation.y = 0;
      }
      lastAnchorX = sideX;
      lastAnchorY = 0.55;
      lastAnchorZ = sideZ;
    } else if (currentToyId === 'TOY_BRICK_SET') {
      const fx = playerX + Math.sin(playerYaw) * 1.55;
      const fz = playerZ + Math.cos(playerYaw) * 1.55;
      brickGroup.position.set(fx, 0, fz);
      brickGroup.rotation.y = elapsed * (burstTimer > 0 ? 2.8 : 0.6);
      const bounce = burstTimer > 0 ? 1 + 0.16 * Math.abs(Math.sin(elapsed * 12)) : 1;
      brickGroup.scale.setScalar(bounce);
      lastAnchorX = fx;
      lastAnchorY = 0.5;
      lastAnchorZ = fz;
    } else if (currentToyId === 'TOY_BADGE_FREE') {
      const bx = playerX - Math.cos(playerYaw) * 0.65;
      const bz = playerZ + Math.sin(playerYaw) * 0.65;
      const by = 1.42 + Math.sin(elapsed * 4) * 0.12;
      badgeGroup.position.set(bx, by, bz);
      badgeGroup.rotation.y = elapsed * (burstTimer > 0 ? 8 : 2.6);
      badgeGroup.scale.setScalar(burstTimer > 0 ? 1.45 : 1.0);
      lastAnchorX = bx;
      lastAnchorY = by;
      lastAnchorZ = bz;
    } else if (currentToyId === 'TOY_SOCCER_BELT') {
      const kickArc = burstTimer > 0 ? Math.abs(Math.sin(elapsed * 7.5)) * 1.35 : Math.abs(Math.sin(elapsed * 4.5)) * 0.42;
      const orbitDist = burstTimer > 0 ? 1.5 + Math.sin(elapsed * 6) * 0.7 : 1.25;
      const sx = playerX + Math.sin(playerYaw + 0.3) * orbitDist;
      const sz = playerZ + Math.cos(playerYaw + 0.3) * orbitDist;
      soccerGroup.position.set(sx, 0.24 + kickArc, sz);
      soccerGroup.rotation.x += dt * (burstTimer > 0 ? 18 : 7);
      soccerGroup.rotation.z += dt * (burstTimer > 0 ? 12 : 4);
      soccerBelt.visible = burstTimer > 0 || Math.sin(elapsed * 6) > 0;
      lastAnchorX = sx;
      lastAnchorY = 0.24 + kickArc;
      lastAnchorZ = sz;
    } else if (currentToyId === 'TOY_TURBO_SKATE') {
      const orbit = elapsed * (burstTimer > 0 ? 3.8 : 2.2);
      const sx = playerX + Math.cos(orbit) * 1.55;
      const sz = playerZ + Math.sin(orbit) * 1.55;
      const flipY = burstTimer > 0 ? Math.abs(Math.sin(elapsed * 8)) * 0.55 : 0.02;
      skateGroup.position.set(sx, flipY, sz);
      skateGroup.rotation.y = Math.atan2(-Math.sin(orbit), Math.cos(orbit));
      skateGroup.rotation.z = burstTimer > 0 ? elapsed * 10 : Math.sin(elapsed * 4) * 0.14;
      skateFlame.visible = burstTimer > 0 || Math.sin(elapsed * 14) > 0;
      lastAnchorX = sx;
      lastAnchorY = flipY + 0.2;
      lastAnchorZ = sz;
    } else if (currentToyId === 'TOY_MECHA_ROBOT') {
      const mx = playerX - Math.cos(playerYaw) * 1.15;
      const mz = playerZ + Math.sin(playerYaw) * 1.15;
      const hop = Math.abs(Math.sin(elapsed * 4)) * (burstTimer > 0 ? 0.35 : 0.08);
      mechaGroup.position.set(mx, hop, mz);
      mechaGroup.rotation.y = playerYaw;
      mechaArmR.rotation.x = burstTimer > 0 ? -Math.sin(elapsed * 16) * 1.2 : Math.sin(elapsed * 3) * 0.3;
      lastAnchorX = mx;
      lastAnchorY = 0.6 + hop;
      lastAnchorZ = mz;
    } else if (currentToyId === 'TOY_YOYO_LIGHT') {
      const swing = elapsed * (burstTimer > 0 ? 7.5 : 4.2);
      const yx = playerX + Math.cos(swing) * 1.05;
      const yz = playerZ + Math.sin(swing) * 1.05;
      const yy = 0.72 + Math.sin(elapsed * 6) * 0.32;
      yoyoGroup.position.set(yx, yy, yz);
      yoyoGroup.rotation.x += dt * 22;
      yoyoGroup.rotation.y = swing;
      yoyoHalo.scale.setScalar(burstTimer > 0 ? 1.55 : 1.0);
      lastAnchorX = yx;
      lastAnchorY = yy;
      lastAnchorZ = yz;
    }
  };

  const dispose = () => {
    disposables.forEach((d) => d.dispose());
  };

  return {
    root,
    setActiveToy,
    triggerActionBurst,
    update,
    dispose,
  };
}
