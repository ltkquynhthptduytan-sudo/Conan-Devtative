import * as THREE from 'three';
import type { WorldCollider, WorldHouseDoor, WorldLandmark } from './openWorldBuilder';

export type SportGameId =
  | 'PICKLEBALL'
  | 'SURFING'
  | 'SWIMMING'
  | 'SOCCER'
  | 'DODGEBALL';

export interface SportSpot {
  id: string;
  gameId: SportGameId;
  name: string;
  subtitle: string;
  x: number;
  z: number;
  color: string;
}

export interface BeikaBeachAndSports {
  root: THREE.Group;
  colliders: WorldCollider[];
  landmarks: WorldLandmark[];
  houses: WorldHouseDoor[];
  sportSpots: SportSpot[];
  update: (elapsed: number) => void;
  dispose: () => void;
}

function createSignTexture(
  title: string,
  subtitle: string,
  bgHex: string,
  accentHex: string
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 144;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 512, 144);
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, 500, 132);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 40px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 256, 54);
  ctx.fillStyle = accentHex;
  ctx.font = 'bold 22px monospace';
  ctx.fillText(subtitle, 256, 102);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createSandTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#e7c98f';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle wind-swept sand ripples & warm speckles
  for (let y = 0; y < 256; y += 16) {
    ctx.fillStyle = 'rgba(217, 178, 114, 0.35)';
    ctx.fillRect(0, y, 256, 4);
    ctx.fillStyle = 'rgba(255, 244, 214, 0.3)';
    ctx.fillRect(0, y + 6, 256, 2);
  }
  for (let i = 0; i < 1600; i++) {
    const x = (i * 53) % 256;
    const y = (i * 97 + Math.floor(i / 5) * 11) % 256;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(194, 152, 92, 0.35)' : 'rgba(255, 248, 224, 0.4)';
    ctx.fillRect(x, y, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 4);
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

function createOceanTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#0ea5e9');
  grad.addColorStop(0.5, '#0284c7');
  grad.addColorStop(1, '#0369a1');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = 'rgba(224, 242, 254, 0.28)';
  ctx.lineWidth = 3;
  for (let y = 12; y < 256; y += 24) {
    ctx.beginPath();
    for (let x = 0; x <= 256; x += 16) {
      const wy = y + Math.sin((x / 256) * Math.PI * 4) * 3.5;
      if (x === 0) ctx.moveTo(x, wy);
      else ctx.lineTo(x, wy);
    }
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(18, 4);
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

function createPickleballCourtTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#0369a1';
  ctx.fillRect(0, 0, 512, 256);
  ctx.fillStyle = '#0f766e';
  ctx.fillRect(46, 32, 420, 192);
  // Kitchen / non-volley zones
  ctx.fillStyle = '#0284c7';
  ctx.fillRect(196, 32, 120, 192);

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 5;
  ctx.strokeRect(46, 32, 420, 192);
  ctx.beginPath();
  ctx.moveTo(196, 32);
  ctx.lineTo(196, 224);
  ctx.moveTo(316, 32);
  ctx.lineTo(316, 224);
  ctx.moveTo(46, 128);
  ctx.lineTo(196, 128);
  ctx.moveTo(316, 128);
  ctx.lineTo(466, 128);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

function createSoccerPitchTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 320;
  const ctx = canvas.getContext('2d')!;
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#15803d' : '#16a34a';
    ctx.fillRect(i * 64, 0, 64, 320);
  }
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 5;
  ctx.strokeRect(18, 18, 476, 284);
  ctx.beginPath();
  ctx.moveTo(256, 18);
  ctx.lineTo(256, 302);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(256, 160, 44, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeRect(18, 92, 66, 136);
  ctx.strokeRect(428, 92, 66, 136);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

function createHandballCourtTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 280;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#0284c7';
  ctx.fillRect(0, 0, 512, 280);
  ctx.fillStyle = '#f97316';
  ctx.fillRect(30, 26, 452, 228);

  // Goal creases
  ctx.fillStyle = '#0ea5e9';
  ctx.beginPath();
  ctx.arc(30, 140, 72, -Math.PI / 2, Math.PI / 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(482, 140, 72, Math.PI / 2, -Math.PI / 2);
  ctx.fill();

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 5;
  ctx.strokeRect(30, 26, 452, 228);
  ctx.beginPath();
  ctx.moveTo(256, 26);
  ctx.lineTo(256, 254);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(30, 140, 72, -Math.PI / 2, Math.PI / 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(482, 140, 72, Math.PI / 2, -Math.PI / 2);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

function createUmbrellaTexture(c1: string, c2: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 === 0 ? c1 : c2;
    ctx.fillRect(i * 32, 0, 32, 64);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function buildBeikaBeachAndSports(
  maxAniso: number,
  isSoftwareGl: boolean
): BeikaBeachAndSports {
  const root = new THREE.Group();
  const colliders: WorldCollider[] = [];
  const landmarks: WorldLandmark[] = [];
  const houses: WorldHouseDoor[] = [];
  const sportSpots: SportSpot[] = [];
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(d: T): T => {
    disposables.push(d);
    return d;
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

  const pulseRings: THREE.Mesh[] = [];
  const ringGeo = track(new THREE.RingGeometry(1.15, 1.55, 24));
  const createSpotRing = (x: number, z: number, colorHex: string) => {
    const ringMat = track(
      new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
      })
    );
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, 0.06, z);
    root.add(ring);
    pulseRings.push(ring);
  };

  // =========================================================================
  // 1. EXPANDED COASTAL GROUND, PROMENADE ROAD, GOLDEN BEACH & OCEAN
  // =========================================================================
  const coastalGrass = new THREE.Mesh(
    track(new THREE.PlaneGeometry(364, 40)),
    track(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.86 }))
  );
  coastalGrass.rotation.x = -Math.PI / 2;
  coastalGrass.position.set(0, -0.01, 184);
  coastalGrass.receiveShadow = !isSoftwareGl;
  root.add(coastalGrass);

  // Connector Boulevard linking Central Road (x=0, z=142) south to Coastal Promenade (z=200)
  const asphaltMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1f242d,
      roughness: 0.8,
      metalness: 0.06,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const connRoad = new THREE.Mesh(track(new THREE.PlaneGeometry(13, 62)), asphaltMat);
  connRoad.rotation.x = -Math.PI / 2;
  connRoad.position.set(0, 0.025, 171);
  root.add(connRoad);

  const coastalRoad = new THREE.Mesh(track(new THREE.PlaneGeometry(340, 11)), asphaltMat);
  coastalRoad.rotation.x = -Math.PI / 2;
  coastalRoad.position.set(0, 0.028, 200);
  root.add(coastalRoad);

  // Yellow dashed centerline on Coastal Promenade
  const dashGeo = track(new THREE.PlaneGeometry(7, 0.35));
  const dashMat = track(new THREE.MeshBasicMaterial({ color: 0xfbbf24 }));
  for (let dx = -152; dx <= 152; dx += 16) {
    const dash = new THREE.Mesh(dashGeo, dashMat);
    dash.rotation.x = -Math.PI / 2;
    dash.position.set(dx, 0.036, 200);
    root.add(dash);
  }

  // Wooden Beachfront Boardwalk (z = 207.5)
  const boardwalkMat = track(new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.82 }));
  const boardwalk = new THREE.Mesh(track(new THREE.BoxGeometry(344, 0.16, 4.2)), boardwalkMat);
  boardwalk.position.set(0, 0.06, 207.5);
  boardwalk.receiveShadow = !isSoftwareGl;
  root.add(boardwalk);

  // Golden Sand Beach (z = 209..254)
  const sandTex = track(createSandTexture(maxAniso));
  const sandMesh = new THREE.Mesh(
    track(new THREE.PlaneGeometry(420, 48)),
    track(new THREE.MeshStandardMaterial({ map: sandTex, roughness: 0.94, metalness: 0.02 }))
  );
  sandMesh.rotation.x = -Math.PI / 2;
  sandMesh.position.set(0, 0.01, 232);
  sandMesh.receiveShadow = !isSoftwareGl;
  root.add(sandMesh);

  // Shimmering Turquoise Ocean extending toward horizon (z = 250..360)
  const oceanTex = track(createOceanTexture(maxAniso));
  const oceanMat = track(
    new THREE.MeshPhysicalMaterial({
      map: oceanTex,
      color: 0x0ea5e9,
      roughness: 0.14,
      metalness: 0.18,
      clearcoat: 0.85,
    })
  );
  const oceanMesh = new THREE.Mesh(track(new THREE.PlaneGeometry(580, 120)), oceanMat);
  oceanMesh.rotation.x = -Math.PI / 2;
  oceanMesh.position.set(0, -0.02, 310);
  root.add(oceanMesh);

  // Animated White Surf Foam Line rolling gently onto the sand
  const foamMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.72,
    })
  );
  const foamStrip = new THREE.Mesh(track(new THREE.PlaneGeometry(420, 3.8)), foamMat);
  foamStrip.rotation.x = -Math.PI / 2;
  foamStrip.position.set(0, 0.03, 250.5);
  root.add(foamStrip);

  // =========================================================================
  // 2. NHÀ HÀNG NHẬT BẢN "SAKURA TEI" (x = -26, z = 181, facing South)
  // =========================================================================
  const lanternMeshes: THREE.Mesh[] = [];
  {
    const bx = -26;
    const bz = 181;
    const grp = new THREE.Group();
    grp.position.set(bx, 0, bz);

    const timberMat = track(new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.72 }));
    const plasterMat = track(new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.84 }));
    const kawaraMat = track(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.42, metalness: 0.25 }));
    const crimsonMat = track(new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.55 }));
    const goldMat = track(new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.35, metalness: 0.65 }));
    const shojiMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.7,
        roughness: 0.4,
      })
    );

    // Stone base terrace + wooden engawa porch
    const plinth = new THREE.Mesh(track(new THREE.BoxGeometry(17.5, 0.55, 13.0)), kawaraMat);
    plinth.position.y = 0.275;
    grp.add(plinth);

    const mainHall = new THREE.Mesh(track(new THREE.BoxGeometry(15.2, 5.2, 10.6)), plasterMat);
    mainHall.position.y = 3.15;
    mainHall.castShadow = !isSoftwareGl;
    grp.add(mainHall);

    // Timber frame pillars
    for (const px of [-7.4, -2.5, 2.5, 7.4]) {
      const col = new THREE.Mesh(track(new THREE.CylinderGeometry(0.24, 0.26, 5.2, 8)), timberMat);
      col.position.set(px, 3.15, 5.45);
      grp.add(col);
    }

    // Two-tier overhanging Japanese Kawara tiled roof
    const lowerEave = new THREE.Mesh(track(new THREE.BoxGeometry(18.6, 0.55, 13.8)), kawaraMat);
    lowerEave.position.y = 5.95;
    grp.add(lowerEave);

    const mainRoof = new THREE.Mesh(track(new THREE.ConeGeometry(12.2, 3.8, 4)), kawaraMat);
    mainRoof.rotation.y = Math.PI / 4;
    mainRoof.scale.set(1.22, 1, 0.85);
    mainRoof.position.y = 8.05;
    mainRoof.castShadow = !isSoftwareGl;
    grp.add(mainRoof);

    const ridgeGold = new THREE.Mesh(track(new THREE.BoxGeometry(7.2, 0.35, 0.55)), goldMat);
    ridgeGold.position.y = 9.95;
    grp.add(ridgeGold);

    // Warm Shoji Windows & Red Noren Entrance Curtains
    for (const wx of [-4.9, 4.9]) {
      const win = new THREE.Mesh(track(new THREE.BoxGeometry(3.6, 2.4, 0.22)), shojiMat);
      win.position.set(wx, 2.55, 5.36);
      grp.add(win);
    }
    for (let n = -1; n <= 1; n++) {
      const noren = new THREE.Mesh(track(new THREE.BoxGeometry(1.1, 1.15, 0.14)), crimsonMat);
      noren.position.set(n * 1.25, 3.25, 5.58);
      grp.add(noren);
    }
    const doorway = new THREE.Mesh(track(new THREE.BoxGeometry(3.4, 3.2, 0.22)), shojiMat);
    doorway.position.set(0, 2.1, 5.35);
    grp.add(doorway);

    // Swaying Glowing Red Chochin Lanterns
    const lanternMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xef4444,
        emissive: 0xdc2626,
        emissiveIntensity: 0.9,
        roughness: 0.38,
      })
    );
    for (const lx of [-6.4, -2.5, 2.5, 6.4]) {
      const lantern = new THREE.Mesh(track(new THREE.SphereGeometry(0.42, 10, 8)), lanternMat);
      lantern.scale.set(0.9, 1.35, 0.9);
      lantern.position.set(lx, 4.55, 6.35);
      grp.add(lantern);
      lanternMeshes.push(lantern);
    }

    // Japanese Signboard
    const signTex = track(
      createSignTexture('SAKURA TEI · 日本料理', 'RAMEN · SASHIMI · SUKIYAKI · UNAGI', '#450a0a', '#fbbf24')
    );
    const sign = new THREE.Mesh(
      track(new THREE.BoxGeometry(10.6, 1.45, 0.26)),
      track(new THREE.MeshBasicMaterial({ map: signTex }))
    );
    sign.position.set(0, 5.05, 5.65);
    grp.add(sign);

    // Side Koi Pond & Sakura Accent Tree
    const pond = new THREE.Mesh(
      track(new THREE.CylinderGeometry(2.3, 2.5, 0.26, 16)),
      track(new THREE.MeshPhysicalMaterial({ color: 0x0ea5e9, roughness: 0.1, clearcoat: 1 }))
    );
    pond.position.set(-10.8, 0.14, 1.2);
    const trunk = new THREE.Mesh(track(new THREE.CylinderGeometry(0.22, 0.32, 3.2, 8)), timberMat);
    trunk.position.set(10.4, 1.6, 1.8);
    const blossom = new THREE.Mesh(
      track(new THREE.DodecahedronGeometry(1.9, 1)),
      track(new THREE.MeshStandardMaterial({ color: 0xf9a8d4, roughness: 0.78 }))
    );
    blossom.position.set(10.4, 3.7, 1.8);
    grp.add(pond, trunk, blossom);

    root.add(grp);
    addBoxCollider('SAKURA_TEI_RESTAURANT', bx, bz, 17.6, 13.0);
    createSpotRing(bx, bz + 8.6, '#f43f5e');

    landmarks.push({
      id: 'LOC_JAPANESE_RESTAURANT',
      name: 'Nhà Hàng Nhật Bản Sakura Tei',
      subtitle: 'Ramen · Sashimi · Lẩu Sukiyaki & Cơm Lươn',
      x: bx,
      z: bz,
      doorX: bx,
      doorZ: bz + 8.6,
      color: '#f43f5e',
      actionType: 'LOCATION',
    });
    houses.push({
      id: 'HOUSE_LOC_JAPANESE_RESTAURANT',
      name: 'Nhà Hàng Nhật Bản Sakura Tei (3D)',
      subtitle: 'Quầy Ramen, Phòng Tatami & Lẩu Nóng',
      doorX: bx,
      doorZ: bz + 8.6,
      outsideYaw: 0,
      theme: 'JAPANESE_RESTAURANT',
      wallColorHex: 0xfef3c7,
      landmarkId: 'LOC_JAPANESE_RESTAURANT',
    });
  }

  // =========================================================================
  // 3. FIVE PLAYABLE 3D SPORTS VENUES (Pickleball, Soccer, Dodgeball, Swimming, Surfing)
  // =========================================================================
  const postMat = track(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35, metalness: 0.5 }));
  const netMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xe2e8f0,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
    })
  );

  // 3A. PICKLEBALL COURT (x = -76, z = 180)
  const pickleBall = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.24, 10, 8)),
    track(new THREE.MeshBasicMaterial({ color: 0xd9f99d }))
  );
  {
    const cx = -76;
    const cz = 180;
    const courtTex = track(createPickleballCourtTexture(maxAniso));
    const court = new THREE.Mesh(
      track(new THREE.PlaneGeometry(24, 13)),
      track(new THREE.MeshStandardMaterial({ map: courtTex, roughness: 0.65 }))
    );
    court.rotation.x = -Math.PI / 2;
    court.position.set(cx, 0.045, cz);
    root.add(court);

    // Net + twin side posts
    [-6.2, 6.2].forEach((pz) => {
      const p = new THREE.Mesh(track(new THREE.CylinderGeometry(0.1, 0.1, 1.3, 8)), postMat);
      p.position.set(cx, 0.65, cz + pz);
      root.add(p);
    });
    const net = new THREE.Mesh(track(new THREE.PlaneGeometry(12.4, 0.95)), netMat);
    net.rotation.y = Math.PI / 2;
    net.position.set(cx, 0.72, cz);
    root.add(net);

    pickleBall.position.set(cx, 1.5, cz);
    root.add(pickleBall);

    // Overhead signboard
    const sTex = track(createSignTexture('SÂN PICKLEBALL BEIKA', 'NHẤN F ĐỂ ĐÁNH RALLY', '#0f172a', '#34d399'));
    const board = new THREE.Mesh(
      track(new THREE.BoxGeometry(8.2, 1.5, 0.2)),
      track(new THREE.MeshBasicMaterial({ map: sTex }))
    );
    board.position.set(cx, 4.1, cz - 7.4);
    const poleL = new THREE.Mesh(track(new THREE.CylinderGeometry(0.12, 0.14, 4.2, 8)), postMat);
    poleL.position.set(cx - 3.6, 2.1, cz - 7.4);
    const poleR = new THREE.Mesh(track(new THREE.CylinderGeometry(0.12, 0.14, 4.2, 8)), postMat);
    poleR.position.set(cx + 3.6, 2.1, cz - 7.4);
    root.add(board, poleL, poleR);

    createSpotRing(cx, cz + 8.6, '#10b981');
    sportSpots.push({
      id: 'SPORT_PICKLEBALL',
      gameId: 'PICKLEBALL',
      name: 'Sân Pickleball Beika',
      subtitle: 'Đánh rally qua lưới với Bot AI',
      x: cx,
      z: cz + 8.6,
      color: '#10b981',
    });
  }

  // 3B. SOCCER FIELD (x = 32, z = 180)
  const soccerBall = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.32, 12, 10)),
    track(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 }))
  );
  {
    const cx = 32;
    const cz = 180;
    const pitchTex = track(createSoccerPitchTexture(maxAniso));
    const pitch = new THREE.Mesh(
      track(new THREE.PlaneGeometry(32, 18)),
      track(new THREE.MeshStandardMaterial({ map: pitchTex, roughness: 0.88 }))
    );
    pitch.rotation.x = -Math.PI / 2;
    pitch.position.set(cx, 0.045, cz);
    root.add(pitch);

    // Twin Soccer Goals
    [-14.6, 14.6].forEach((gx) => {
      const topBar = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, 0.18, 6.2)), postMat);
      topBar.position.set(cx + gx, 2.4, cz);
      const backNet = new THREE.Mesh(track(new THREE.PlaneGeometry(6.2, 2.4)), netMat);
      backNet.rotation.y = Math.PI / 2;
      backNet.position.set(cx + gx + (gx < 0 ? -0.9 : 0.9), 1.2, cz);
      const p1 = new THREE.Mesh(track(new THREE.CylinderGeometry(0.09, 0.09, 2.4, 8)), postMat);
      p1.position.set(cx + gx, 1.2, cz - 3.05);
      const p2 = new THREE.Mesh(track(new THREE.CylinderGeometry(0.09, 0.09, 2.4, 8)), postMat);
      p2.position.set(cx + gx, 1.2, cz + 3.05);
      root.add(topBar, backNet, p1, p2);
    });

    soccerBall.position.set(cx, 0.35, cz);
    root.add(soccerBall);

    const sTex = track(createSignTexture('SÂN BÓNG ĐÁ BEIKA', 'SÚT PHẠT ĐỀN 5 LƯỢT · PHÍM F', '#052e16', '#facc15'));
    const board = new THREE.Mesh(
      track(new THREE.BoxGeometry(8.6, 1.5, 0.2)),
      track(new THREE.MeshBasicMaterial({ map: sTex }))
    );
    board.position.set(cx, 4.3, cz - 10.2);
    root.add(board);

    createSpotRing(cx, cz + 11.2, '#22c55e');
    sportSpots.push({
      id: 'SPORT_SOCCER',
      gameId: 'SOCCER',
      name: 'Sân Bóng Đá Beika',
      subtitle: 'Sút phạt đền qua thủ môn robot',
      x: cx,
      z: cz + 11.2,
      color: '#22c55e',
    });
  }

  // 3C. HANDBALL / DODGEBALL COURT (x = 80, z = 180)
  const dodgeBall = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.32, 12, 10)),
    track(new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.38 }))
  );
  {
    const cx = 80;
    const cz = 180;
    const hbTex = track(createHandballCourtTexture(maxAniso));
    const court = new THREE.Mesh(
      track(new THREE.PlaneGeometry(24, 14)),
      track(new THREE.MeshStandardMaterial({ map: hbTex, roughness: 0.72 }))
    );
    court.rotation.x = -Math.PI / 2;
    court.position.set(cx, 0.045, cz);
    root.add(court);

    const goalOrange = track(new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.45 }));
    [-10.6, 10.6].forEach((gx) => {
      const top = new THREE.Mesh(track(new THREE.BoxGeometry(0.2, 0.2, 4.4)), goalOrange);
      top.position.set(cx + gx, 2.0, cz);
      const back = new THREE.Mesh(track(new THREE.PlaneGeometry(4.4, 2.0)), netMat);
      back.rotation.y = Math.PI / 2;
      back.position.set(cx + gx + (gx < 0 ? -0.6 : 0.6), 1.0, cz);
      root.add(top, back);
    });

    dodgeBall.position.set(cx, 1.3, cz);
    root.add(dodgeBall);

    const sTex = track(createSignTexture('SÂN BÓNG NÉM BEIKA', 'NÉ ĐÒN & NÉM BÓNG · PHÍM F', '#431407', '#fb923c'));
    const board = new THREE.Mesh(
      track(new THREE.BoxGeometry(8.2, 1.5, 0.2)),
      track(new THREE.MeshBasicMaterial({ map: sTex }))
    );
    board.position.set(cx, 4.0, cz - 8.2);
    root.add(board);

    createSpotRing(cx, cz + 9.2, '#f97316');
    sportSpots.push({
      id: 'SPORT_DODGEBALL',
      gameId: 'DODGEBALL',
      name: 'Sân Bóng Ném Beika',
      subtitle: 'Né đòn và ném bóng hạ mục tiêu',
      x: cx,
      z: cz + 9.2,
      color: '#f97316',
    });
  }

  // 3D. OLYMPIC SWIMMING POOL (x = 128, z = 180)
  const poolWaterMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x06b6d4,
      roughness: 0.08,
      metalness: 0.1,
      clearcoat: 1.0,
    })
  );
  {
    const cx = 128;
    const cz = 180;
    const deckMat = track(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.72 }));
    const deck = new THREE.Mesh(track(new THREE.BoxGeometry(24, 0.28, 16)), deckMat);
    deck.position.set(cx, 0.14, cz);
    root.add(deck);

    const poolWater = new THREE.Mesh(track(new THREE.PlaneGeometry(19.6, 11.4)), poolWaterMat);
    poolWater.rotation.x = -Math.PI / 2;
    poolWater.position.set(cx, 0.3, cz);
    root.add(poolWater);

    // Floating lane dividers
    const ropeMat = track(new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
    for (let li = -1; li <= 1; li++) {
      const rope = new THREE.Mesh(track(new THREE.BoxGeometry(19.0, 0.08, 0.16)), ropeMat);
      rope.position.set(cx, 0.34, cz + li * 2.8);
      root.add(rope);
    }
    // Starting blocks on West side
    for (let sb = -1; sb <= 1; sb++) {
      const block = new THREE.Mesh(track(new THREE.BoxGeometry(0.9, 0.65, 0.9)), postMat);
      block.position.set(cx - 10.6, 0.52, cz + sb * 3.0);
      root.add(block);
    }

    const sTex = track(createSignTexture('HỒ BƠI OLYMPIC BEIKA', 'ĐUA BƠI 50M · NHẤN F', '#083344', '#22d3ee'));
    const board = new THREE.Mesh(
      track(new THREE.BoxGeometry(8.2, 1.5, 0.2)),
      track(new THREE.MeshBasicMaterial({ map: sTex }))
    );
    board.position.set(cx, 4.0, cz - 9.0);
    root.add(board);

    createSpotRing(cx, cz + 9.8, '#06b6d4');
    sportSpots.push({
      id: 'SPORT_SWIMMING',
      gameId: 'SWIMMING',
      name: 'Hồ Bơi Olympic Beika',
      subtitle: 'Đua bơi sải 50m vượt đối thủ',
      x: cx,
      z: cz + 9.8,
      color: '#06b6d4',
    });
  }

  // 3E. SPORTS PARK MAIN HUB SIGN (x = 56, z = 194)
  landmarks.push({
    id: 'LOC_SPORTS_PARK',
    name: 'Tổ Hợp Thể Thao Ven Biển Beika',
    subtitle: 'Pickleball · Bóng Đá · Bóng Ném · Bơi & Lướt Sóng',
    x: 56,
    z: 180,
    doorX: 56,
    doorZ: 192.5,
    color: '#22c55e',
    actionType: 'LOCATION',
  });
  createSpotRing(56, 192.5, '#22c55e');

  // 3F. SURFING BEACH SPOT (x = 0, z = 242) + Beach Hub (x = -42, z = 222)
  {
    const sx = 0;
    const sz = 240;
    const boardColors = [0xf43f5e, 0xfacc15, 0x38bdf8, 0x10b981];
    boardColors.forEach((col, i) => {
      const sb = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.7, 3.2, 0.14)),
        track(new THREE.MeshStandardMaterial({ color: col, roughness: 0.28, metalness: 0.12 }))
      );
      sb.position.set(sx - 3.6 + i * 2.4, 1.45, sz - 4.0);
      sb.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.14;
      root.add(sb);
    });

    createSpotRing(sx, sz + 2.5, '#38bdf8');
    sportSpots.push({
      id: 'SPORT_SURFING',
      gameId: 'SURFING',
      name: 'Bãi Lướt Sóng Sóng Bạc',
      subtitle: 'Cưỡi sóng biển & nhào lộn trên không',
      x: sx,
      z: sz + 2.5,
      color: '#38bdf8',
    });

    // Lifeguard Tower on Beach
    const towerX = -26;
    const towerZ = 232;
    const towerWhite = track(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.6 }));
    const towerRed = track(new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.5 }));
    for (const dx of [-1.2, 1.2]) {
      for (const dz of [-1.2, 1.2]) {
        const leg = new THREE.Mesh(track(new THREE.BoxGeometry(0.26, 3.8, 0.26)), towerWhite);
        leg.position.set(towerX + dx, 1.9, towerZ + dz);
        root.add(leg);
      }
    }
    const booth = new THREE.Mesh(track(new THREE.BoxGeometry(3.2, 2.2, 3.2)), towerRed);
    booth.position.set(towerX, 4.9, towerZ);
    const roof = new THREE.Mesh(track(new THREE.ConeGeometry(2.8, 1.2, 4)), towerWhite);
    roof.rotation.y = Math.PI / 4;
    roof.position.set(towerX, 6.5, towerZ);
    root.add(booth, roof);
    addBoxCollider('LIFEGUARD_TOWER', towerX, towerZ, 3.4, 3.4);

    // Beach Snack Bar Hut (LOC_BEIKA_BEACH)
    const hutX = -46;
    const hutZ = 219;
    const hutBase = new THREE.Mesh(track(new THREE.BoxGeometry(9.2, 3.6, 5.8)), boardwalkMat);
    hutBase.position.set(hutX, 1.8, hutZ);
    const hutRoof = new THREE.Mesh(
      track(new THREE.ConeGeometry(7.2, 2.4, 4)),
      track(new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.88 }))
    );
    hutRoof.rotation.y = Math.PI / 4;
    hutRoof.scale.set(1.2, 1, 0.82);
    hutRoof.position.set(hutX, 4.75, hutZ);
    const hutSignTex = track(
      createSignTexture('BEIKA BEACH BAR', 'BÃI BIỂN · DỪA TƯƠI · LƯỚT SÓNG', '#0c4a6e', '#fde047')
    );
    const hutSign = new THREE.Mesh(
      track(new THREE.BoxGeometry(6.8, 1.1, 0.2)),
      track(new THREE.MeshBasicMaterial({ map: hutSignTex }))
    );
    hutSign.position.set(hutX, 3.2, hutZ + 3.0);
    root.add(hutBase, hutRoof, hutSign);
    addBoxCollider('BEACH_BAR_HUT', hutX, hutZ, 9.4, 6.0);

    createSpotRing(hutX, hutZ + 5.6, '#38bdf8');
    landmarks.push({
      id: 'LOC_BEIKA_BEACH',
      name: 'Bãi Biển Beika & Làng Lướt Sóng',
      subtitle: 'Tắm biển · BBQ Hải sản · Lướt sóng',
      x: hutX,
      z: hutZ,
      doorX: hutX,
      doorZ: hutZ + 5.6,
      color: '#38bdf8',
      actionType: 'LOCATION',
    });
  }

  // =========================================================================
  // 4. PALM TREES & STRIPED BEACH UMBRELLAS
  // =========================================================================
  const palmTrunkMat = track(new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 }));
  const palmLeafMat = track(new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.72 }));
  const palmCoords: Array<[number, number]> = [
    [-142, 214], [-116, 224], [-92, 216], [-68, 226], [-18, 214],
    [22, 216], [52, 224], [82, 215], [112, 225], [142, 216],
    [-128, 238], [126, 238],
  ];
  const trunkGeo = track(new THREE.CylinderGeometry(0.2, 0.34, 6.4, 8));
  const frondGeo = track(new THREE.BoxGeometry(3.8, 0.14, 0.7));
  for (const [px, pz] of palmCoords) {
    const pGrp = new THREE.Group();
    pGrp.position.set(px, 0, pz);
    const trunk = new THREE.Mesh(trunkGeo, palmTrunkMat);
    trunk.position.y = 3.1;
    trunk.rotation.z = 0.08 * ((px % 3) - 1);
    pGrp.add(trunk);
    for (let f = 0; f < 5; f++) {
      const ang = (f / 5) * Math.PI * 2;
      const frond = new THREE.Mesh(frondGeo, palmLeafMat);
      frond.position.set(Math.cos(ang) * 1.45, 6.2, Math.sin(ang) * 1.45);
      frond.rotation.y = -ang;
      frond.rotation.z = -0.35;
      pGrp.add(frond);
    }
    root.add(pGrp);
  }

  const umbTextures = [
    track(createUmbrellaTexture('#ef4444', '#ffffff')),
    track(createUmbrellaTexture('#0284c7', '#fef08a')),
    track(createUmbrellaTexture('#f97316', '#ffffff')),
  ];
  const loungerMat = track(new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.75 }));
  const umbCoords: Array<[number, number]> = [
    [-82, 230], [-62, 234], [-14, 230], [34, 230], [58, 236], [88, 230], [108, 234],
  ];
  umbCoords.forEach(([ux, uz], i) => {
    const pole = new THREE.Mesh(track(new THREE.CylinderGeometry(0.08, 0.08, 2.8, 8)), postMat);
    pole.position.set(ux, 1.4, uz);
    const canopy = new THREE.Mesh(
      track(new THREE.ConeGeometry(2.3, 0.9, 8)),
      track(new THREE.MeshStandardMaterial({ map: umbTextures[i % umbTextures.length], roughness: 0.6 }))
    );
    canopy.position.set(ux, 2.85, uz);
    const lounger = new THREE.Mesh(track(new THREE.BoxGeometry(1.1, 0.25, 2.2)), loungerMat);
    lounger.position.set(ux + 1.2, 0.14, uz + 0.4);
    root.add(pole, canopy, lounger);
  });

  // =========================================================================
  // 5. LIVE ANIMATION LOOP (Waves, Foam, Lanterns, Sports Balls)
  // =========================================================================
  const update = (elapsed: number) => {
    const pulse = 1 + 0.09 * Math.sin(elapsed * 3.8);
    for (const r of pulseRings) {
      r.scale.set(pulse, pulse, 1);
    }

    // Ocean wave scrolling & foam breathing
    oceanTex.offset.y = -elapsed * 0.14;
    foamStrip.position.z = 250.2 + Math.sin(elapsed * 1.4) * 1.65;
    foamMat.opacity = 0.52 + 0.24 * Math.sin(elapsed * 1.4);
    poolWaterMat.color.setHSL(0.53 + Math.sin(elapsed * 1.2) * 0.012, 0.9, 0.46);

    // Lantern sway at Sakura Tei
    lanternMeshes.forEach((l, i) => {
      l.rotation.z = Math.sin(elapsed * 2.1 + i * 0.9) * 0.12;
    });

    // Animated sports balls
    pickleBall.position.x = -76 + Math.sin(elapsed * 3.2) * 7.2;
    pickleBall.position.y = 0.85 + Math.abs(Math.cos(elapsed * 3.2)) * 1.9;
    pickleBall.position.z = 180 + Math.sin(elapsed * 1.6) * 2.8;

    soccerBall.position.x = 32 + Math.sin(elapsed * 1.8) * 10.5;
    soccerBall.position.y = 0.36 + Math.abs(Math.sin(elapsed * 3.6)) * 1.5;

    dodgeBall.position.x = 80 + Math.sin(elapsed * 2.9) * 8.0;
    dodgeBall.position.y = 0.9 + Math.abs(Math.sin(elapsed * 5.2)) * 1.2;
  };

  const dispose = () => {
    disposables.forEach((d) => d.dispose());
  };

  return {
    root,
    colliders,
    landmarks,
    houses,
    sportSpots,
    update,
    dispose,
  };
}
