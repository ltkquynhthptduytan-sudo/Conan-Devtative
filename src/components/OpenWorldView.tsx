import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  BatteryCharging,
  Camera,
  Car,
  Coins,
  Compass,
  Disc,
  DoorOpen,
  Flame,
  Footprints,
  Maximize2,
  MessageCircle,
  Minimize2,
  Navigation,
  Sparkles,
  Wind,
  Wrench,
  X,
  Gamepad2,
} from 'lucide-react';
import {
  computeEffectiveStats,
  loadGarageState,
  RACING_CARS,
} from '../data/carsData';
import { BuiltCar3D, createProceduralCar3D } from '../three/carBuilder3D';
import { BlenderCarBundle, loadBlenderCarGLB } from '../three/blenderBridge';
import { createDetectiveCharacter3D } from '../three/detectiveCharacter3D';
import {
  buildBeikaOpenWorld,
  WORLD_HALF_EXTENT,
  WorldCollider,
  WorldHouseDoor,
  WorldLandmark,
} from '../three/openWorldBuilder';
import {
  buildHouseInterior,
  BuiltHouseInterior,
  IndoorInteractable,
} from '../three/houseInteriorBuilder';
import {
  createBeikaNpcSystem,
  DynamicCircleCollider,
  WorldNpcInfo,
} from '../three/npcSystem';
import { createProceduralTextureSet } from '../three/proceduralTextures';
import { conanAudio } from '../audio/conanSoundEngine';
import { SteeringWheelControl } from './SteeringWheelControl';
import { Home, PartyPopper } from 'lucide-react';
import type { FestivalStallSpot } from '../three/festivalBuilder';
import {
  FestivalGamesModal,
  FestivalStallGameId,
} from './FestivalGamesModal';
import { ToyGamesModal } from './ToyGamesModal';
import {
  loadOwnedToys,
  TOY_STORE_MENU,
  ToyPlayGameId,
} from '../data/toysData';
import { createStreetToyController } from '../three/streetToyPlayer';
import {
  EatingEffectOverlay,
  EatingEffectPayload,
} from './EatingEffectOverlay';

export interface OpenWorldSessionState {
  playerX: number;
  playerZ: number;
  playerYaw: number;
  carX: number;
  carZ: number;
  carYaw: number;
  isDriving: boolean;
}

export const INITIAL_OPEN_WORLD_STATE: OpenWorldSessionState = {
  playerX: -16,
  playerZ: 14,
  playerYaw: Math.PI,
  carX: -11,
  carZ: 11,
  carYaw: Math.PI * 0.5,
  isDriving: false,
};

interface OpenWorldViewProps {
  activeCharacterId: string;
  activeCharacterName: string;
  conanCoins: number;
  detectiveEnergy: number;
  blenderCar?: BlenderCarBundle | null;
  savedState: OpenWorldSessionState;
  onSaveState: (next: OpenWorldSessionState) => void;
  onEnterLandmark: (landmark: WorldLandmark) => void;
  onOpenGarage?: () => void;
  onNpcReward?: (coins: number, energy: number, npcName: string) => void;
}

interface WorldHudSnapshot {
  isDriving: boolean;
  speedKmh: number;
  nitroPct: number;
  isDrifting: boolean;
  nearCar: boolean;
  nearestLandmark: WorldLandmark | null;
  nearestFestivalStall: FestivalStallSpot | null;
  nearestHouse: WorldHouseDoor | null;
  insideHouse: WorldHouseDoor | null;
  indoorInteractables: IndoorInteractable[];
  nearestInteractable: IndoorInteractable | null;
  indoorHalfW: number;
  indoorHalfD: number;
  nearestNpc: WorldNpcInfo | null;
  npcRadarPoints: Array<{ x: number; z: number; color: string; isCar?: boolean }>;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  carX: number;
  carZ: number;
  landmarks: WorldLandmark[];
  steerVisual: number;
}

// Pre-allocated math helpers (zero GC inside animation loop)
const _vFwd = new THREE.Vector3();
const _vRight = new THREE.Vector3();
const _vDesiredCam = new THREE.Vector3();
const _vDesiredLook = new THREE.Vector3();
const _vHoodWorld = new THREE.Vector3();
const _yAxis = new THREE.Vector3(0, 1, 0);

function resolveCircleColliders(
  x: number,
  z: number,
  radius: number,
  colliders: WorldCollider[],
  dynamicCircles?: DynamicCircleCollider[],
  boundX = WORLD_HALF_EXTENT,
  boundZ = WORLD_HALF_EXTENT
): { x: number; z: number; hit: boolean } {
  let px = THREE.MathUtils.clamp(x, -boundX, boundX);
  let pz = THREE.MathUtils.clamp(z, -boundZ, boundZ);
  let hit = px !== x || pz !== z;

  for (const box of colliders) {
    const closestX = THREE.MathUtils.clamp(px, box.minX, box.maxX);
    const closestZ = THREE.MathUtils.clamp(pz, box.minZ, box.maxZ);
    const dx = px - closestX;
    const dz = pz - closestZ;
    const distSq = dx * dx + dz * dz;
    if (distSq < radius * radius) {
      hit = true;
      const dist = Math.sqrt(distSq);
      if (dist > 0.0001) {
        const push = radius - dist;
        px += (dx / dist) * push;
        pz += (dz / dist) * push;
      } else {
        const dLeft = Math.abs(px - box.minX);
        const dRight = Math.abs(box.maxX - px);
        const dTop = Math.abs(pz - box.minZ);
        const dBot = Math.abs(box.maxZ - pz);
        const m = Math.min(dLeft, dRight, dTop, dBot);
        if (m === dLeft) px = box.minX - radius;
        else if (m === dRight) px = box.maxX + radius;
        else if (m === dTop) pz = box.minZ - radius;
        else pz = box.maxZ + radius;
      }
    }
  }

  if (dynamicCircles) {
    for (const c of dynamicCircles) {
      const dx = px - c.x;
      const dz = pz - c.z;
      const minDist = radius + c.radius;
      const distSq = dx * dx + dz * dz;
      if (distSq < minDist * minDist) {
        hit = true;
        const dist = Math.sqrt(distSq);
        if (dist > 0.0001) {
          const push = minDist - dist;
          px += (dx / dist) * push;
          pz += (dz / dist) * push;
        } else {
          px += minDist;
        }
      }
    }
  }

  return { x: px, z: pz, hit };
}

function createSmokeSpriteTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, 'rgba(241, 245, 249, 0.72)');
  grad.addColorStop(0.5, 'rgba(203, 213, 225, 0.35)');
  grad.addColorStop(1, 'rgba(203, 213, 225, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export const OpenWorldView: React.FC<OpenWorldViewProps> = ({
  activeCharacterId,
  activeCharacterName,
  conanCoins,
  detectiveEnergy,
  blenderCar,
  savedState,
  onSaveState,
  onEnterLandmark,
  onOpenGarage,
  onNpcReward,
}) => {
  const garageState = useMemo(() => loadGarageState(), []);
  const selectedCar = useMemo(
    () => RACING_CARS.find((c) => c.id === garageState.selectedCarId) || RACING_CARS[0],
    [garageState.selectedCarId]
  );
  const selectedTuning = useMemo(
    () => garageState.tuningByCar[selectedCar.id],
    [garageState.tuningByCar, selectedCar.id]
  );
  const carStats = useMemo(
    () => computeEffectiveStats(selectedCar, selectedTuning),
    [selectedCar, selectedTuning]
  );

  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isFirstPerson, setIsFirstPerson] = useState(false);
  const [useSteeringWheel, setUseSteeringWheel] = useState(true);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [activeDialogue, setActiveDialogue] = useState<{
    npc: WorldNpcInfo;
    rewardGranted: boolean;
  } | null>(null);
  const [activeFestivalGame, setActiveFestivalGame] =
    useState<FestivalStallGameId | null>(null);
  const activeFestivalGameRef = useRef<FestivalStallGameId | null>(null);
  activeFestivalGameRef.current = activeFestivalGame;
  const [activeToyGame, setActiveToyGame] = useState<ToyPlayGameId | null>(null);
  const activeToyGameRef = useRef<ToyPlayGameId | null>(null);
  activeToyGameRef.current = activeToyGame;
  const [eatingEffect, setEatingEffect] = useState<EatingEffectPayload | null>(null);
  const [ownedToys, setOwnedToys] = useState<string[]>(() => loadOwnedToys());
  const [activeStreetToyId, setActiveStreetToyId] = useState<string | null>(null);
  const activeStreetToyRef = useRef<string | null>(null);
  activeStreetToyRef.current = activeStreetToyId;
  const [hud, setHud] = useState<WorldHudSnapshot>({
    isDriving: savedState.isDriving,
    speedKmh: 0,
    nitroPct: 100,
    isDrifting: false,
    nearCar: false,
    nearestLandmark: null,
    nearestFestivalStall: null,
    nearestHouse: null,
    insideHouse: null,
    indoorInteractables: [],
    nearestInteractable: null,
    indoorHalfW: 7,
    indoorHalfD: 6,
    nearestNpc: null,
    npcRadarPoints: [],
    playerX: savedState.playerX,
    playerZ: savedState.playerZ,
    playerYaw: savedState.playerYaw,
    carX: savedState.carX,
    carZ: savedState.carZ,
    landmarks: [],
    steerVisual: 0,
  });

  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const minimapCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const isFirstPersonRef = useRef(isFirstPerson);
  isFirstPersonRef.current = isFirstPerson;
  const onSaveStateRef = useRef(onSaveState);
  onSaveStateRef.current = onSaveState;
  const onEnterLandmarkRef = useRef(onEnterLandmark);
  onEnterLandmarkRef.current = onEnterLandmark;
  const onOpenGarageRef = useRef(onOpenGarage);
  onOpenGarageRef.current = onOpenGarage;
  const onNpcRewardRef = useRef(onNpcReward);
  onNpcRewardRef.current = onNpcReward;
  const blenderCarRef = useRef(blenderCar);
  blenderCarRef.current = blenderCar;
  const metNpcIdsRef = useRef<Set<string>>(new Set());
  const usedIndoorActionsRef = useRef<Set<string>>(new Set());

  const actionsRef = useRef<{
    toggleEnterExitCar: () => void;
    enterNearestLandmark: () => void;
    playNearestStallGame: () => void;
    enterNearestHouse3D: () => void;
    exitHouse3D: () => void;
    interactIndoors: () => void;
    talkToNearestNpc: () => void;
    summonCar: () => void;
    toggleStreetToy: (toyId: string) => void;
    triggerStreetToyBurst: () => void;
  }>({
    toggleEnterExitCar: () => {},
    enterNearestLandmark: () => {},
    playNearestStallGame: () => {},
    enterNearestHouse3D: () => {},
    exitHouse3D: () => {},
    interactIndoors: () => {},
    talkToNearestNpc: () => {},
    summonCar: () => {},
    toggleStreetToy: () => {},
    triggerStreetToyBurst: () => {},
  });

  const inputRef = useRef({
    forward: false,
    backward: false,
    left: false,
    right: false,
    wheelSteer: 0,
    sprintOrNitro: false,
    drift: false,
  });

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 2400);
  };

  useEffect(() => {
    const onFsChange = () => {
      if (!document.fullscreenElement) setIsFullscreen(false);
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const handleToggleFullscreen = async () => {
    const el = wrapperRef.current;
    if (!el) return;
    try {
      if (!document.fullscreenElement) {
        if (el.requestFullscreen) await el.requestFullscreen();
        setIsFullscreen(true);
      } else {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch {
      setIsFullscreen((prev) => !prev);
    }
  };

  // Keyboard bindings for walking, driving, entering car (E), entering building (F), camera (C)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (activeFestivalGameRef.current || activeToyGameRef.current) {
        if (e.key === 'Escape') {
          setActiveFestivalGame(null);
          setActiveToyGame(null);
        }
        return;
      }
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) {
        e.preventDefault();
      }
      if (k === 'w' || k === 'arrowup') inputRef.current.forward = true;
      if (k === 's' || k === 'arrowdown') inputRef.current.backward = true;
      if (k === 'a' || k === 'arrowleft') inputRef.current.left = true;
      if (k === 'd' || k === 'arrowright') inputRef.current.right = true;
      if (k === 'shift') inputRef.current.sprintOrNitro = true;
      if (k === ' ') inputRef.current.drift = true;
      if (k === 'e' && !e.repeat) actionsRef.current.toggleEnterExitCar();
      if (k === 'f' && !e.repeat) actionsRef.current.enterNearestLandmark();
      if (k === 'v' && !e.repeat) actionsRef.current.enterNearestHouse3D();
      if (k === 't' && !e.repeat) actionsRef.current.talkToNearestNpc();
      if (k === 'g' && !e.repeat && onOpenGarageRef.current) onOpenGarageRef.current();
      if (k === 'h' && !e.repeat) actionsRef.current.summonCar();
      if (k === 'r' && !e.repeat) actionsRef.current.triggerStreetToyBurst();
      if (k === 'c' && !e.repeat) setIsFirstPerson((v) => !v);
      if (k === 'escape') setActiveDialogue(null);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'w' || k === 'arrowup') inputRef.current.forward = false;
      if (k === 's' || k === 'arrowdown') inputRef.current.backward = false;
      if (k === 'a' || k === 'arrowleft') inputRef.current.left = false;
      if (k === 'd' || k === 'arrowright') inputRef.current.right = false;
      if (k === 'shift') inputRef.current.sprintOrNitro = false;
      if (k === ' ') inputRef.current.drift = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      inputRef.current = {
        forward: false,
        backward: false,
        left: false,
        right: false,
        wheelSteer: 0,
        sprintOrNitro: false,
        drift: false,
      };
    };
  }, []);

  // Draw live minimap radar (navigation aid only, no teleportation)
  useEffect(() => {
    const canvas = minimapCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const size = 132;
    ctx.clearRect(0, 0, size, size);

    ctx.fillStyle = '#090d16';
    ctx.fillRect(0, 0, size, size);

    if (hud.insideHouse) {
      // Draw Indoor Floorplan Minimap!
      const pad = 12;
      const rw = size - pad * 2;
      const rd = size - pad * 2;
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(pad, pad, rw, rd);
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 2;
      ctx.strokeRect(pad, pad, rw, rd);

      const toRoom = (rx: number, rz: number) => ({
        x: pad + ((rx + hud.indoorHalfW) / (hud.indoorHalfW * 2)) * rw,
        y: pad + ((rz + hud.indoorHalfD) / (hud.indoorHalfD * 2)) * rd,
      });

      for (const item of hud.indoorInteractables) {
        const pt = toRoom(item.x, item.z);
        ctx.fillStyle =
          item.kind === 'EXIT'
            ? '#34d399'
            : item.kind === 'CLUE'
              ? '#fbbf24'
              : '#38bdf8';
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, item.kind === 'EXIT' ? 4.2 : 3.2, 0, Math.PI * 2);
        ctx.fill();
      }

      const pp = toRoom(hud.playerX, hud.playerZ);
      ctx.save();
      ctx.translate(pp.x, pp.y);
      ctx.rotate(-hud.playerYaw + Math.PI);
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.moveTo(0, -6);
      ctx.lineTo(4.5, 5);
      ctx.lineTo(0, 2.5);
      ctx.lineTo(-4.5, 5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      return;
    }

    const toMini = (wx: number, wz: number) => ({
      x: ((wx + WORLD_HALF_EXTENT) / (WORLD_HALF_EXTENT * 2)) * size,
      y: ((wz + WORLD_HALF_EXTENT) / (WORLD_HALF_EXTENT * 2)) * size,
    });

    // City street grid lines (inner ring ±74 + outer expressway ±142 + cross avenues)
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 3;
    const n142 = toMini(-142, -142);
    const p142 = toMini(142, 142);
    ctx.strokeRect(n142.x, n142.y, p142.x - n142.x, p142.y - n142.y);

    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 3.2;
    const c0 = toMini(0, 0);
    const n74 = toMini(-74, -74);
    const p74 = toMini(74, 74);
    const nAve = toMini(-166, -166);
    const pAve = toMini(166, 166);
    ctx.beginPath();
    ctx.moveTo(c0.x, nAve.y);
    ctx.lineTo(c0.x, pAve.y);
    ctx.moveTo(nAve.x, c0.y);
    ctx.lineTo(pAve.x, c0.y);
    ctx.strokeRect(n74.x, n74.y, p74.x - n74.x, p74.y - n74.y);
    ctx.stroke();

    // Landmarks
    for (const lm of hud.landmarks) {
      const p = toMini(lm.doorX, lm.doorZ);
      ctx.fillStyle = lm.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3.6, 0, Math.PI * 2);
      ctx.fill();
    }

    // NPCs & Traffic Vehicles
    for (const np of hud.npcRadarPoints) {
      const p = toMini(np.x, np.z);
      ctx.fillStyle = np.color;
      if (np.isCar) {
        ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Parked Car dot when walking
    if (!hud.isDriving) {
      const cp = toMini(hud.carX, hud.carZ);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(cp.x - 3, cp.y - 3, 6, 6);
    }

    // Player / Driving Car directional arrow
    const pp = toMini(hud.isDriving ? hud.carX : hud.playerX, hud.isDriving ? hud.carZ : hud.playerZ);
    ctx.save();
    ctx.translate(pp.x, pp.y);
    ctx.rotate(-hud.playerYaw + Math.PI);
    ctx.fillStyle = hud.isDriving ? '#38bdf8' : '#ef4444';
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(4.5, 5);
    ctx.lineTo(0, 2.5);
    ctx.lineTo(-4.5, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }, [hud]);

  // Main Three.js Open World Effect
  useEffect(() => {
    const container = canvasHostRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param) || '');
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    const width = container.clientWidth || 960;
    const height = container.clientHeight || 560;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const outdoorBgColor = new THREE.Color(0x131d32);
    const indoorBgColor = new THREE.Color(0x0b101b);
    const outdoorFog = new THREE.FogExp2(0x131d32, 0.0036);
    scene.background = outdoorBgColor;
    scene.fog = outdoorFog;

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTex = pmrem.fromScene(roomEnv, 0.04).texture;
    scene.environment = envTex;
    roomEnv.dispose();
    pmrem.dispose();

    const maxAniso = isSoftwareGl ? 1 : Math.min(4, renderer.capabilities.getMaxAnisotropy());
    const procTextures = createProceduralTextureSet(maxAniso);

    const camera = new THREE.PerspectiveCamera(60, width / height, 0.2, 560);

    // Warm sunset / twilight key light + cool hemisphere sky fill
    const hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x1e293b, 0.95);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfde68a, 2.25);
    sunLight.position.set(85, 110, 65);
    if (!isSoftwareGl) {
      sunLight.castShadow = true;
      sunLight.shadow.mapSize.set(1024, 1024);
      sunLight.shadow.camera.near = 10;
      sunLight.shadow.camera.far = 300;
      const d = 115;
      sunLight.shadow.camera.left = -d;
      sunLight.shadow.camera.right = d;
      sunLight.shadow.camera.top = d;
      sunLight.shadow.camera.bottom = -d;
      sunLight.shadow.bias = -0.0005;
      sunLight.shadow.normalBias = 0.02;
    }
    scene.add(sunLight);

    const world = buildBeikaOpenWorld(maxAniso, isSoftwareGl);
    scene.add(world.root);

    const npcSystem = createBeikaNpcSystem(procTextures.contactShadow);
    scene.add(npcSystem.root);

    const streetToyCtrl = createStreetToyController();
    streetToyCtrl.setActiveToy(activeStreetToyRef.current);
    scene.add(streetToyCtrl.root);

    // Pooled Rear Tire Smoke & Skid Marks
    const smokeTex = createSmokeSpriteTexture();
    const smokeGeo = new THREE.PlaneGeometry(1.1, 1.1);
    const smokePool: Array<{
      mesh: THREE.Mesh;
      mat: THREE.MeshBasicMaterial;
      life: number;
      maxLife: number;
      vx: number;
      vy: number;
      vz: number;
    }> = [];
    for (let i = 0; i < 48; i++) {
      const mat = new THREE.MeshBasicMaterial({
        map: smokeTex,
        transparent: true,
        depthWrite: false,
        opacity: 0,
      });
      const mesh = new THREE.Mesh(smokeGeo, mat);
      mesh.visible = false;
      scene.add(mesh);
      smokePool.push({ mesh, mat, life: 0, maxLife: 0.65, vx: 0, vy: 0, vz: 0 });
    }

    const skidGeo = new THREE.PlaneGeometry(0.32, 0.92);
    const skidMat = new THREE.MeshBasicMaterial({
      color: 0x090b0f,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
    });
    const skidMeshes: THREE.Mesh[] = [];
    for (let i = 0; i < 120; i++) {
      const m = new THREE.Mesh(skidGeo, skidMat);
      m.rotation.x = -Math.PI / 2;
      m.visible = false;
      scene.add(m);
      skidMeshes.push(m);
    }
    let skidCursor = 0;
    let skidCooldown = 0;
    let smokeCooldown = 0;

    // Build Detective Character 3D
    const detective = createDetectiveCharacter3D(activeCharacterId, procTextures.contactShadow);
    scene.add(detective.root);

    // Build Customized Player Car 3D (or imported Blender GLB!)
    let playerCar: BuiltCar3D = createProceduralCar3D(
      selectedCar,
      selectedTuning,
      procTextures.contactShadow
    );
    scene.add(playerCar.root);

    let disposed = false;
    if (blenderCarRef.current) {
      const bundle = blenderCarRef.current;
      loadBlenderCarGLB(bundle.buffer.slice(0), bundle.rotateTurns, procTextures.contactShadow)
        .then((customBuilt) => {
          if (disposed) {
            customBuilt.dispose();
            return;
          }
          scene.remove(playerCar.root);
          playerCar.dispose();
          playerCar = customBuilt;
          scene.add(playerCar.root);
        })
        .catch(() => {});
    }

    // World Physics & Player/Car State
    const st = {
      isDriving: savedState.isDriving,
      playerX: savedState.playerX,
      playerZ: savedState.playerZ,
      playerYaw: savedState.playerYaw,
      carX: savedState.carX,
      carZ: savedState.carZ,
      carYaw: savedState.carYaw,
      velX: 0,
      velZ: 0,
      steerVisual: 0,
      nitro: 100,
      camOrbitYaw: savedState.playerYaw,
      camOrbitPitch: 0.32,
      camPos: new THREE.Vector3(savedState.playerX, 3.2, savedState.playerZ + 6.5),
      camLook: new THREE.Vector3(savedState.playerX, 1.1, savedState.playerZ),
      insideHouse: null as WorldHouseDoor | null,
      indoorInterior: null as BuiltHouseInterior | null,
      indoorX: 0,
      indoorZ: 0,
      indoorYaw: Math.PI,
    };

    detective.root.visible = !st.isDriving;
    detective.root.position.set(st.playerX, 0, st.playerZ);
    detective.root.rotation.y = st.playerYaw;
    playerCar.root.position.set(st.carX, 0, st.carZ);
    playerCar.root.rotation.y = st.carYaw;

    // Pointer Drag Orbit Camera on Canvas (works on both mouse & touch)
    let isDraggingCam = false;
    let lastPtrX = 0;
    let lastPtrY = 0;
    const onPointerDown = (e: PointerEvent) => {
      isDraggingCam = true;
      lastPtrX = e.clientX;
      lastPtrY = e.clientY;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!isDraggingCam) return;
      const dx = e.clientX - lastPtrX;
      const dy = e.clientY - lastPtrY;
      lastPtrX = e.clientX;
      lastPtrY = e.clientY;
      st.camOrbitYaw -= dx * 0.0065;
      st.camOrbitPitch = THREE.MathUtils.clamp(st.camOrbitPitch + dy * 0.005, 0.12, 0.95);
    };
    const onPointerUp = () => {
      isDraggingCam = false;
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    // Interactive Actions wired to React HUD & Keyboard
    const findNearestLandmark = (x: number, z: number): WorldLandmark | null => {
      let best: WorldLandmark | null = null;
      let bestDistSq = 49; // 7.0m radius
      for (const lm of world.landmarks) {
        const dx = x - lm.doorX;
        const dz = z - lm.doorZ;
        const d2 = dx * dx + dz * dz;
        if (d2 < bestDistSq) {
          bestDistSq = d2;
          best = lm;
        }
      }
      return best;
    };

    const findNearestHouse = (x: number, z: number): WorldHouseDoor | null => {
      let best: WorldHouseDoor | null = null;
      let bestDistSq = 30.25; // 5.5m radius
      for (const h of world.houses) {
        const dx = x - h.doorX;
        const dz = z - h.doorZ;
        const d2 = dx * dx + dz * dz;
        if (d2 < bestDistSq) {
          bestDistSq = d2;
          best = h;
        }
      }
      return best;
    };

    const findNearestFestivalStall = (x: number, z: number): FestivalStallSpot | null => {
      let best: FestivalStallSpot | null = null;
      let bestDistSq = 12.25; // 3.5m radius
      for (const s of world.festivalStalls) {
        const dx = x - s.x;
        const dz = z - s.z;
        const d2 = dx * dx + dz * dz;
        if (d2 < bestDistSq) {
          bestDistSq = d2;
          best = s;
        }
      }
      return best;
    };

    const findNearestIndoorInteractable = (
      x: number,
      z: number,
      list: IndoorInteractable[]
    ): IndoorInteractable | null => {
      let best: IndoorInteractable | null = null;
      let bestDist = Infinity;
      for (const item of list) {
        const dist = Math.hypot(x - item.x, z - item.z);
        if (dist <= item.radius && dist < bestDist) {
          bestDist = dist;
          best = item;
        }
      }
      return best;
    };

    const persistStateNow = () => {
      onSaveStateRef.current({
        playerX: st.playerX,
        playerZ: st.playerZ,
        playerYaw: st.playerYaw,
        carX: st.carX,
        carZ: st.carZ,
        carYaw: st.carYaw,
        isDriving: st.isDriving,
      });
    };

    const enterHouseInterior = (house: WorldHouseDoor) => {
      if (st.insideHouse) return;
      if (st.isDriving) {
        st.isDriving = false;
        st.velX = 0;
        st.velZ = 0;
        inputRef.current.wheelSteer = 0;
      }
      st.playerX = house.doorX;
      st.playerZ = house.doorZ;
      st.playerYaw = house.outsideYaw;
      persistStateNow();

      if (st.indoorInterior) {
        scene.remove(st.indoorInterior.root);
        st.indoorInterior.dispose();
        st.indoorInterior = null;
      }

      const built = buildHouseInterior(
        house.theme,
        house.wallColorHex,
        house.name,
        Boolean(house.landmarkId),
        maxAniso,
        isSoftwareGl
      );
      st.insideHouse = house;
      st.indoorInterior = built;
      st.indoorX = built.spawnX;
      st.indoorZ = built.spawnZ;
      st.indoorYaw = built.spawnYaw;
      st.camOrbitYaw = built.spawnYaw;
      st.camOrbitPitch = 0.22;

      world.root.visible = false;
      npcSystem.root.visible = false;
      playerCar.root.visible = false;
      hemiLight.intensity = 0;
      sunLight.intensity = 0;
      scene.background = indoorBgColor;
      scene.fog = null;
      scene.add(built.root);

      camera.fov = 68;
      camera.updateProjectionMatrix();
      st.camPos.set(st.indoorX, 1.85, st.indoorZ + 2.2);
      st.camLook.set(st.indoorX, 1.05, st.indoorZ - 2.0);
      detective.root.visible = !isFirstPersonRef.current;
      detective.root.position.set(st.indoorX, 0, st.indoorZ);
      detective.root.rotation.y = st.indoorYaw;

      setActiveDialogue(null);
      conanAudio.playEpiphany();
      showToast(`Đã bước vào ${house.name} — WASD để đi lại trong nhà!`);
    };

    const exitHouseInterior = () => {
      if (!st.insideHouse || !st.indoorInterior) return;
      const house = st.insideHouse;
      scene.remove(st.indoorInterior.root);
      st.indoorInterior.dispose();
      st.indoorInterior = null;
      st.insideHouse = null;

      world.root.visible = true;
      npcSystem.root.visible = true;
      playerCar.root.visible = true;
      hemiLight.intensity = 0.95;
      sunLight.intensity = 2.25;
      scene.background = outdoorBgColor;
      scene.fog = outdoorFog;

      camera.fov = 60;
      camera.updateProjectionMatrix();

      st.playerX = house.doorX;
      st.playerZ = house.doorZ;
      st.playerYaw = house.outsideYaw;
      st.camOrbitYaw = house.outsideYaw;
      st.camOrbitPitch = 0.32;
      st.camPos.set(
        st.playerX - Math.sin(st.camOrbitYaw) * 4.2,
        2.5,
        st.playerZ - Math.cos(st.camOrbitYaw) * 4.2
      );
      st.camLook.set(st.playerX, 1.05, st.playerZ);
      detective.root.visible = !isFirstPersonRef.current;
      detective.root.position.set(st.playerX, 0, st.playerZ);
      detective.root.rotation.y = st.playerYaw;

      persistStateNow();
      conanAudio.playClueFound();
      showToast('Đã bước ra Phố Beika!');
    };

    const triggerIndoorInteraction = (item: IndoorInteractable) => {
      if (!st.insideHouse) return;
      if (item.kind === 'EXIT') {
        exitHouseInterior();
        return;
      }
      if (item.kind === 'LOCATION_MENU' && st.insideHouse.landmarkId) {
        const lm = world.landmarks.find((l) => l.id === st.insideHouse?.landmarkId);
        if (lm) {
          exitHouseInterior();
          onEnterLandmarkRef.current(lm);
        }
        return;
      }
      if (item.id === 'TOY_RC_SPOT') {
        inputRef.current.forward = false;
        inputRef.current.backward = false;
        inputRef.current.left = false;
        inputRef.current.right = false;
        conanAudio.playToyRcZoom();
        setActiveToyGame('MINI_4WD');
        return;
      }
      if (item.id === 'TOY_GACHA_SPOT') {
        inputRef.current.forward = false;
        inputRef.current.backward = false;
        inputRef.current.left = false;
        inputRef.current.right = false;
        conanAudio.playToyGachaSpin();
        setActiveToyGame('GACHA_MACHINE');
        return;
      }
      const actionKey = `${st.insideHouse.id}:${item.id}`;
      if (item.kind === 'SNACK') {
        const firstTime = !usedIndoorActionsRef.current.has(actionKey);
        if (firstTime) {
          usedIndoorActionsRef.current.add(actionKey);
          onNpcRewardRef.current?.(0, 15, st.insideHouse.name);
        }
        conanAudio.playEatCrunch();
        setEatingEffect({
          id: Date.now(),
          dishName: item.label,
          energyGain: firstTime ? 15 : 0,
          reactionLine: firstTime
            ? 'Ngon quá! Hồi phục thể lực tức thì luôn!'
            : 'Nếm thêm một miếng cho vui miệng nào!',
        });
        showToast(
          firstTime
            ? `${item.label} (+15% Thể lực)!`
            : `Đang thưởng thức lại ${item.label}!`
        );
        return;
      }
      if (usedIndoorActionsRef.current.has(actionKey)) {
        conanAudio.playClueFound();
        showToast(`${item.label} — Bạn đã kiểm tra vị trí này rồi!`);
        return;
      }
      usedIndoorActionsRef.current.add(actionKey);
      if (item.kind === 'REST') {
        const energyGain = 20;
        onNpcRewardRef.current?.(0, energyGain, st.insideHouse.name);
        conanAudio.playEpiphany();
        showToast(`${item.label} (+${energyGain}% Thể lực)!`);
      } else if (item.kind === 'CLUE') {
        const coinsGain = st.insideHouse.landmarkId ? 15 : 10;
        onNpcRewardRef.current?.(coinsGain, 0, st.insideHouse.name);
        conanAudio.playEpiphany();
        showToast(`${item.label} (+${coinsGain} Xu Conan)!`);
      }
    };

    actionsRef.current.toggleEnterExitCar = () => {
      if (st.insideHouse) {
        showToast('Hãy ra khỏi nhà trước khi lên xe!');
        return;
      }
      if (st.isDriving) {
        // Exit car onto the left sidewalk side
        const exitX = st.carX - Math.cos(st.carYaw) * 2.15;
        const exitZ = st.carZ + Math.sin(st.carYaw) * 2.15;
        const safe = resolveCircleColliders(exitX, exitZ, 0.55, world.colliders);
        st.isDriving = false;
        inputRef.current.wheelSteer = 0;
        st.playerX = safe.x;
        st.playerZ = safe.z;
        st.playerYaw = st.carYaw;
        st.velX = 0;
        st.velZ = 0;
        detective.root.visible = true;
        detective.root.position.set(st.playerX, 0, st.playerZ);
        detective.root.rotation.y = st.playerYaw;
        conanAudio.playClueFound();
        showToast('Đã xuống xe — Đang đi bộ khám phá Phố Beika!');
        persistStateNow();
      } else {
        const dist = Math.hypot(st.playerX - st.carX, st.playerZ - st.carZ);
        if (dist <= 5.5) {
          st.isDriving = true;
          detective.root.visible = false;
          conanAudio.playEpiphany();
          showToast(`Đã lên xe ${selectedCar.name} — Dùng W/A/S/D & Space để Drift!`);
          persistStateNow();
        } else {
          showToast('Hãy đi lại gần xe của bạn (hoặc bấm Triệu Hồi Xe)!');
        }
      }
    };

    actionsRef.current.playNearestStallGame = () => {
      if (st.insideHouse) return;
      const refX = st.isDriving ? st.carX : st.playerX;
      const refZ = st.isDriving ? st.carZ : st.playerZ;
      const stall = findNearestFestivalStall(refX, refZ);
      if (stall) {
        inputRef.current.forward = false;
        inputRef.current.backward = false;
        inputRef.current.left = false;
        inputRef.current.right = false;
        inputRef.current.drift = false;
        inputRef.current.sprintOrNitro = false;
        conanAudio.playEpiphany();
        setActiveFestivalGame(stall.gameId);
      }
    };

    actionsRef.current.enterNearestLandmark = () => {
      if (st.insideHouse && st.indoorInterior) {
        const item = findNearestIndoorInteractable(
          st.indoorX,
          st.indoorZ,
          st.indoorInterior.interactables
        );
        if (item) triggerIndoorInteraction(item);
        return;
      }
      const refX = st.isDriving ? st.carX : st.playerX;
      const refZ = st.isDriving ? st.carZ : st.playerZ;
      const stall = findNearestFestivalStall(refX, refZ);
      if (stall) {
        actionsRef.current.playNearestStallGame();
        return;
      }
      const lm = findNearestLandmark(refX, refZ);
      if (lm) {
        persistStateNow();
        conanAudio.playEpiphany();
        onEnterLandmarkRef.current(lm);
        return;
      }
      const house = findNearestHouse(refX, refZ);
      if (house) {
        enterHouseInterior(house);
      }
    };

    actionsRef.current.enterNearestHouse3D = () => {
      if (st.insideHouse) {
        exitHouseInterior();
        return;
      }
      const refX = st.isDriving ? st.carX : st.playerX;
      const refZ = st.isDriving ? st.carZ : st.playerZ;
      const house = findNearestHouse(refX, refZ);
      if (house) enterHouseInterior(house);
    };

    actionsRef.current.exitHouse3D = () => {
      exitHouseInterior();
    };

    actionsRef.current.interactIndoors = () => {
      if (!st.insideHouse || !st.indoorInterior) return;
      const item = findNearestIndoorInteractable(
        st.indoorX,
        st.indoorZ,
        st.indoorInterior.interactables
      );
      if (item) triggerIndoorInteraction(item);
    };

    actionsRef.current.talkToNearestNpc = () => {
      if (st.insideHouse) return;
      const refX = st.isDriving ? st.carX : st.playerX;
      const refZ = st.isDriving ? st.carZ : st.playerZ;
      const npc = npcSystem.findNearestNpc(refX, refZ);
      if (!npc) return;
      npcSystem.focusNpcOnPoint(npc.id, refX, refZ);
      const firstMeet = !metNpcIdsRef.current.has(npc.id);
      if (firstMeet) {
        metNpcIdsRef.current.add(npc.id);
        if ((npc.rewardCoins > 0 || npc.rewardEnergy > 0) && onNpcRewardRef.current) {
          onNpcRewardRef.current(npc.rewardCoins, npc.rewardEnergy, npc.name);
        }
      }
      conanAudio.playClueFound();
      setActiveDialogue({ npc, rewardGranted: firstMeet });
    };

    actionsRef.current.summonCar = () => {
      if (st.isDriving || st.insideHouse) return;
      const targetX = st.playerX + Math.cos(st.playerYaw) * 3.4;
      const targetZ = st.playerZ - Math.sin(st.playerYaw) * 3.4;
      const safe = resolveCircleColliders(targetX, targetZ, 2.0, world.colliders);
      st.carX = safe.x;
      st.carZ = safe.z;
      st.carYaw = st.playerYaw;
      st.velX = 0;
      st.velZ = 0;
      playerCar.root.position.set(st.carX, 0, st.carZ);
      playerCar.root.rotation.y = st.carYaw;
      conanAudio.playClueFound();
      showToast(`Xe ${selectedCar.name} đã đỗ ngay cạnh bạn!`);
      persistStateNow();
    };

    const playToySoundById = (toyId: string) => {
      if (toyId === 'TOY_MINI_4WD') conanAudio.playToyRcZoom();
      else if (toyId === 'TOY_PLUSH_DUO') conanAudio.playToySqueak();
      else if (toyId === 'TOY_BRICK_SET') conanAudio.playToyBrickSnap();
      else if (toyId === 'TOY_MINI_DRONE') conanAudio.playToyDroneFly();
      else if (toyId === 'TOY_SOCCER_BELT' || toyId === 'TOY_TURBO_SKATE') {
        conanAudio.playToyKickBoom();
      } else if (toyId === 'TOY_MECHA_ROBOT' || toyId === 'TOY_YOYO_LIGHT') {
        conanAudio.playToyMechaLaser();
      } else conanAudio.playToyGachaSpin();
    };

    actionsRef.current.toggleStreetToy = (toyId: string) => {
      const next = activeStreetToyRef.current === toyId ? null : toyId;
      activeStreetToyRef.current = next;
      setActiveStreetToyId(next);
      streetToyCtrl.setActiveToy(next);
      if (next) {
        playToySoundById(next);
        const info = TOY_STORE_MENU.find((t) => t.id === next);
        showToast(`Đang thả ${info?.shortLabel || 'đồ chơi'} ra chơi tại Phố Beika! (Bấm R bật hiệu ứng)`);
      } else {
        conanAudio.playBowtieDial();
        showToast('Đã cất đồ chơi vào túi!');
      }
    };

    actionsRef.current.triggerStreetToyBurst = () => {
      if (!activeStreetToyRef.current || st.insideHouse || st.isDriving) return;
      playToySoundById(activeStreetToyRef.current);
      streetToyCtrl.triggerActionBurst();
      const info = TOY_STORE_MENU.find((t) => t.id === activeStreetToyRef.current);
      showToast(`Kích hoạt tuyệt chiêu ${info?.shortLabel || 'đồ chơi'} ngoài phố!`);
    };

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const spawnRearSmoke = (wx: number, wz: number, yawAngle: number) => {
      const slot = smokePool.find((p) => p.life <= 0);
      if (!slot) return;
      slot.life = 0.65;
      slot.maxLife = 0.65;
      slot.mesh.visible = true;
      slot.mesh.position.set(wx + (Math.random() - 0.5) * 0.25, 0.28, wz + (Math.random() - 0.5) * 0.25);
      slot.mesh.scale.setScalar(0.75);
      slot.vx = -Math.sin(yawAngle) * 1.3 + (Math.random() - 0.5) * 1.4;
      slot.vy = 1.2 + Math.random() * 0.8;
      slot.vz = -Math.cos(yawAngle) * 1.3 + (Math.random() - 0.5) * 1.4;
      slot.mat.opacity = 0.55;
    };

    const maxPhysSpeed = 36 + (carStats.topSpeedKmh - 240) * 0.14;
    const accelUnits = 15 + carStats.accelScore * 1.8;
    const steerRateBase = 1.75 + carStats.handlingScore * 0.11;

    const clock = new THREE.Clock();
    let frameId = 0;
    let hudSyncAccum = 0;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const tick = () => {
      if (disposed) return;
      const dt = Math.min(0.05, clock.getDelta());
      const elapsed = clock.elapsedTime;
      const inp = inputRef.current;

      world.update(elapsed);
      const refPlayerX = st.isDriving ? st.carX : st.playerX;
      const refPlayerZ = st.isDriving ? st.carZ : st.playerZ;
      npcSystem.update(dt, elapsed, refPlayerX, refPlayerZ);
      streetToyCtrl.root.visible = !st.insideHouse && !st.isDriving;
      streetToyCtrl.update(dt, elapsed, st.playerX, st.playerZ, st.playerYaw);
      const dynamicColliders = npcSystem.getDynamicColliders();

      let displayKmh = 0;
      let isDriftingNow = false;
      let currentSteerInput = 0;

      if (st.insideHouse && st.indoorInterior) {
        // ============================================================
        // INDOOR 3D WALKING INSIDE HOUSE / INTERIOR
        // ============================================================
        const indoor = st.indoorInterior;
        indoor.update(elapsed);

        const moveFwd = (inp.forward ? 1 : 0) - (inp.backward ? 1 : 0);
        const turnOrStrafe = (inp.left ? 1 : 0) - (inp.right ? 1 : 0);
        const indoorWalkSpeed = inp.sprintOrNitro ? 6.0 : 3.6;

        if (isFirstPersonRef.current) {
          st.camOrbitYaw += turnOrStrafe * 2.4 * dt;
          _vFwd.set(Math.sin(st.camOrbitYaw), 0, Math.cos(st.camOrbitYaw));
          const vx = _vFwd.x * moveFwd * indoorWalkSpeed;
          const vz = _vFwd.z * moveFwd * indoorWalkSpeed;
          const safe = resolveCircleColliders(
            st.indoorX + vx * dt,
            st.indoorZ + vz * dt,
            0.42,
            indoor.colliders,
            undefined,
            indoor.halfW - 0.5,
            indoor.halfD - 0.5
          );
          st.indoorX = safe.x;
          st.indoorZ = safe.z;
          st.indoorYaw = st.camOrbitYaw;
          detective.root.visible = false;
          camera.position.set(st.indoorX, detective.eyeHeight, st.indoorZ);
          camera.lookAt(
            st.indoorX + _vFwd.x * 10,
            detective.eyeHeight - 0.08,
            st.indoorZ + _vFwd.z * 10
          );
          displayKmh = Math.round(Math.abs(moveFwd) * indoorWalkSpeed * 3.6);
        } else {
          if (!isDraggingCam && turnOrStrafe !== 0 && moveFwd !== 0) {
            st.camOrbitYaw += turnOrStrafe * 0.9 * dt;
          }
          _vFwd.set(Math.sin(st.camOrbitYaw), 0, Math.cos(st.camOrbitYaw));
          _vRight.set(Math.cos(st.camOrbitYaw), 0, -Math.sin(st.camOrbitYaw));

          let dirX = _vFwd.x * moveFwd + _vRight.x * turnOrStrafe;
          let dirZ = _vFwd.z * moveFwd + _vRight.z * turnOrStrafe;
          const mag = Math.hypot(dirX, dirZ);
          let speedNorm = 0;
          if (mag > 0.01) {
            dirX /= mag;
            dirZ /= mag;
            speedNorm = inp.sprintOrNitro ? 0.95 : 0.6;
            const safe = resolveCircleColliders(
              st.indoorX + dirX * indoorWalkSpeed * dt,
              st.indoorZ + dirZ * indoorWalkSpeed * dt,
              0.42,
              indoor.colliders,
              undefined,
              indoor.halfW - 0.5,
              indoor.halfD - 0.5
            );
            st.indoorX = safe.x;
            st.indoorZ = safe.z;

            const targetYaw = Math.atan2(dirX, dirZ);
            let yDiff = ((targetYaw - st.indoorYaw + Math.PI) % (Math.PI * 2)) - Math.PI;
            if (yDiff < -Math.PI) yDiff += Math.PI * 2;
            st.indoorYaw += yDiff * Math.min(1, dt * 12);
            displayKmh = Math.round(indoorWalkSpeed * 3.6);
          }

          detective.root.visible = true;
          detective.root.position.set(st.indoorX, 0, st.indoorZ);
          detective.root.rotation.y = st.indoorYaw;
          detective.updateWalk(speedNorm, elapsed, dt);

          const camDist = 2.65;
          const clampedPitch = THREE.MathUtils.clamp(st.camOrbitPitch, 0.08, 0.48);
          const horizDist = camDist * Math.cos(clampedPitch);
          const camH = Math.min(indoor.ceilingH - 0.28, 1.1 + camDist * Math.sin(clampedPitch));
          const desiredCamX = THREE.MathUtils.clamp(
            st.indoorX - Math.sin(st.camOrbitYaw) * horizDist,
            -(indoor.halfW - 0.35),
            indoor.halfW - 0.35
          );
          const desiredCamZ = THREE.MathUtils.clamp(
            st.indoorZ - Math.cos(st.camOrbitYaw) * horizDist,
            -(indoor.halfD - 0.35),
            indoor.halfD - 0.35
          );
          _vDesiredCam.set(desiredCamX, camH, desiredCamZ);
          _vDesiredLook.set(st.indoorX, 1.05, st.indoorZ);
          st.camPos.lerp(_vDesiredCam, Math.min(1, dt * 11));
          st.camLook.lerp(_vDesiredLook, Math.min(1, dt * 14));
          camera.position.copy(st.camPos);
          camera.lookAt(st.camLook);
        }
      } else if (st.isDriving) {
        // ============================================================
        // DRIVING + DRIFTING PHYSICS IN BEIKA OPEN WORLD
        // ============================================================
        const fwdX = Math.sin(st.carYaw);
        const fwdZ = Math.cos(st.carYaw);
        const rightX = Math.cos(st.carYaw);
        const rightZ = -Math.sin(st.carYaw);

        let fwdSpeed = st.velX * fwdX + st.velZ * fwdZ;
        const latSpeed = st.velX * rightX + st.velZ * rightZ;

        const usingNitro = inp.sprintOrNitro && st.nitro > 2 && (inp.forward || fwdSpeed > 3);
        if (usingNitro) st.nitro = Math.max(0, st.nitro - 18 * dt);

        const effMax = usingNitro ? maxPhysSpeed * 1.25 : maxPhysSpeed;
        const effAccel = usingNitro ? accelUnits * 1.5 : accelUnits;

        if (inp.forward) fwdSpeed += effAccel * dt;
        else if (inp.backward) {
          if (fwdSpeed > 1.5) fwdSpeed -= 42 * dt;
          else fwdSpeed -= 16 * dt;
        } else {
          fwdSpeed = THREE.MathUtils.damp(fwdSpeed, 0, 1.5, dt);
        }
        fwdSpeed = THREE.MathUtils.clamp(fwdSpeed, -14, effMax);

        const keySteer = (inp.left ? 1 : 0) - (inp.right ? 1 : 0);
        const rawSteer = Math.abs(inp.wheelSteer) > 0.02 ? inp.wheelSteer : keySteer;
        const steerInput = THREE.MathUtils.clamp(rawSteer, -1, 1);
        currentSteerInput = steerInput;
        st.steerVisual = THREE.MathUtils.damp(st.steerVisual, steerInput * 0.44, 12, dt);

        const totalSpeed = Math.hypot(fwdSpeed, latSpeed);
        const wantsDrift = inp.drift && totalSpeed > 8;
        if (totalSpeed > 0.35) {
          const speedFactor = Math.min(1, totalSpeed / 10);
          const dirSign = fwdSpeed >= 0 ? 1 : -1;
          const highSpeedEase = 1 - Math.min(0.4, totalSpeed / (maxPhysSpeed * 1.8));
          const yawGain = wantsDrift ? 1.42 : 1.0;
          st.carYaw += steerInput * steerRateBase * yawGain * speedFactor * highSpeedEase * dirSign * dt;
        }

        const nFwdX = Math.sin(st.carYaw);
        const nFwdZ = Math.cos(st.carYaw);
        const nRightX = Math.cos(st.carYaw);
        const nRightZ = -Math.sin(st.carYaw);

        const prevVx = fwdSpeed * fwdX + latSpeed * rightX;
        const prevVz = fwdSpeed * fwdZ + latSpeed * rightZ;
        const newFwd = prevVx * nFwdX + prevVz * nFwdZ;
        let newLat = prevVx * nRightX + prevVz * nRightZ;

        const grip = wantsDrift ? 1.7 : 7.6 + carStats.handlingScore * 0.32;
        newLat = THREE.MathUtils.damp(newLat, 0, grip, dt);
        if (wantsDrift && Math.abs(steerInput) > 0.1) {
          newLat -= steerInput * 10.5 * dt;
        }
        const maxLat = Math.max(3.5, Math.abs(newFwd) * 0.85);
        newLat = THREE.MathUtils.clamp(newLat, -maxLat, maxLat);

        st.velX = newFwd * nFwdX + newLat * nRightX;
        st.velZ = newFwd * nFwdZ + newLat * nRightZ;

        const nextPos = resolveCircleColliders(
          st.carX + st.velX * dt,
          st.carZ + st.velZ * dt,
          1.95,
          world.colliders,
          dynamicColliders
        );
        st.carX = nextPos.x;
        st.carZ = nextPos.z;
        if (nextPos.hit) {
          st.velX *= 0.65;
          st.velZ *= 0.65;
        }
        st.playerX = st.carX;
        st.playerZ = st.carZ;
        st.playerYaw = st.carYaw;

        const slipRad = totalSpeed > 5 ? Math.atan2(newLat, Math.max(3, Math.abs(newFwd))) : 0;
        const slipDeg = Math.abs(THREE.MathUtils.radToDeg(slipRad));
        isDriftingNow = totalSpeed > 10 && (slipDeg >= 10 || wantsDrift);

        if (isDriftingNow) {
          st.nitro = Math.min(100, st.nitro + 12 * dt);
          smokeCooldown -= dt;
          skidCooldown -= dt;
          const cosY = Math.cos(st.carYaw);
          const sinY = Math.sin(st.carYaw);
          for (const lx of [-playerCar.rearTrackHalfW, playerCar.rearTrackHalfW]) {
            const wx = st.carX + lx * cosY + playerCar.rearAxleZ * sinY;
            const wz = st.carZ - lx * sinY + playerCar.rearAxleZ * cosY;
            if (smokeCooldown <= 0) spawnRearSmoke(wx, wz, st.carYaw);
            if (skidCooldown <= 0) {
              const skid = skidMeshes[skidCursor];
              skidCursor = (skidCursor + 1) % skidMeshes.length;
              skid.position.set(wx, 0.04, wz);
              skid.rotation.z = -Math.atan2(st.velX, st.velZ);
              skid.visible = true;
            }
          }
          if (smokeCooldown <= 0) smokeCooldown = 0.05;
          if (skidCooldown <= 0) skidCooldown = 0.036;
        } else if (!usingNitro) {
          st.nitro = Math.min(100, st.nitro + 7 * dt);
        }

        playerCar.root.position.set(st.carX, 0, st.carZ);
        playerCar.root.rotation.y = st.carYaw;
        playerCar.update(
          newFwd,
          st.steerVisual,
          usingNitro,
          (inp.backward || inp.drift) && totalSpeed > 2,
          dt,
          slipRad
        );
        displayKmh = Math.round((totalSpeed / maxPhysSpeed) * carStats.topSpeedKmh);

        // Chase / Hood Camera for Driving
        const velYaw = totalSpeed > 5 ? Math.atan2(st.velX, st.velZ) : st.carYaw;
        let camDiff = ((velYaw - st.carYaw + Math.PI) % (Math.PI * 2)) - Math.PI;
        if (camDiff < -Math.PI) camDiff += Math.PI * 2;
        const camYaw = st.carYaw + camDiff * 0.42;
        const cFwdX = Math.sin(camYaw);
        const cFwdZ = Math.cos(camYaw);

        if (isFirstPersonRef.current) {
          _vHoodWorld.copy(playerCar.hoodCamOffset).applyAxisAngle(_yAxis, st.carYaw);
          camera.position.set(st.carX + _vHoodWorld.x, _vHoodWorld.y, st.carZ + _vHoodWorld.z);
          camera.lookAt(st.carX + nFwdX * 26, 1.05, st.carZ + nFwdZ * 26);
        } else {
          const dist = usingNitro ? 7.8 : 6.9;
          _vDesiredCam.set(st.carX - cFwdX * dist, 2.85, st.carZ - cFwdZ * dist);
          _vDesiredLook.set(st.carX + cFwdX * 6, 1.1, st.carZ + cFwdZ * 6);
          st.camPos.lerp(_vDesiredCam, Math.min(1, dt * 8.5));
          st.camLook.lerp(_vDesiredLook, Math.min(1, dt * 11));
          camera.position.copy(st.camPos);
          camera.lookAt(st.camLook);
        }
      } else {
        // ============================================================
        // ON-FOOT WALKING & SPRINTING AS 3D DETECTIVE
        // ============================================================
        // Subtle idle wheel update for parked car
        playerCar.update(0, 0.15, false, false, dt, 0);

        const moveFwd = (inp.forward ? 1 : 0) - (inp.backward ? 1 : 0);
        const turnOrStrafe = (inp.left ? 1 : 0) - (inp.right ? 1 : 0);

        if (isFirstPersonRef.current) {
          // 1P Walking: A/D rotates camera view smoothly, W/S walks along view
          st.camOrbitYaw += turnOrStrafe * 2.4 * dt;
          _vFwd.set(Math.sin(st.camOrbitYaw), 0, Math.cos(st.camOrbitYaw));
          const speed = inp.sprintOrNitro ? 9.5 : 5.4;
          const vx = _vFwd.x * moveFwd * speed;
          const vz = _vFwd.z * moveFwd * speed;
          const safe = resolveCircleColliders(
            st.playerX + vx * dt,
            st.playerZ + vz * dt,
            0.55,
            world.colliders,
            dynamicColliders
          );
          st.playerX = safe.x;
          st.playerZ = safe.z;
          st.playerYaw = st.camOrbitYaw;
          detective.root.visible = false;
          camera.position.set(st.playerX, detective.eyeHeight, st.playerZ);
          camera.lookAt(
            st.playerX + _vFwd.x * 16,
            detective.eyeHeight - 0.12,
            st.playerZ + _vFwd.z * 16
          );
          displayKmh = Math.round(Math.abs(moveFwd) * speed * 3.6);
        } else {
          // 3P Walking: Movement relative to camera orbit yaw; A/D also gently steers orbit if not dragging
          if (!isDraggingCam && turnOrStrafe !== 0 && moveFwd !== 0) {
            st.camOrbitYaw += turnOrStrafe * 0.9 * dt;
          }
          _vFwd.set(Math.sin(st.camOrbitYaw), 0, Math.cos(st.camOrbitYaw));
          _vRight.set(Math.cos(st.camOrbitYaw), 0, -Math.sin(st.camOrbitYaw));

          let dirX = _vFwd.x * moveFwd + _vRight.x * turnOrStrafe;
          let dirZ = _vFwd.z * moveFwd + _vRight.z * turnOrStrafe;
          const mag = Math.hypot(dirX, dirZ);
          let speedNorm = 0;

          if (mag > 0.01) {
            dirX /= mag;
            dirZ /= mag;
            const walkSpeed = inp.sprintOrNitro ? 9.6 : 5.5;
            speedNorm = inp.sprintOrNitro ? 1.0 : 0.65;
            const safe = resolveCircleColliders(
              st.playerX + dirX * walkSpeed * dt,
              st.playerZ + dirZ * walkSpeed * dt,
              0.55,
              world.colliders,
              dynamicColliders
            );
            st.playerX = safe.x;
            st.playerZ = safe.z;

            const targetYaw = Math.atan2(dirX, dirZ);
            let yDiff = ((targetYaw - st.playerYaw + Math.PI) % (Math.PI * 2)) - Math.PI;
            if (yDiff < -Math.PI) yDiff += Math.PI * 2;
            st.playerYaw += yDiff * Math.min(1, dt * 12);
            displayKmh = Math.round(walkSpeed * 3.6);
          }

          detective.root.visible = true;
          detective.root.position.set(st.playerX, 0, st.playerZ);
          detective.root.rotation.y = st.playerYaw;
          detective.updateWalk(speedNorm, elapsed, dt);

          const camDist = 4.6;
          const horizDist = camDist * Math.cos(st.camOrbitPitch);
          const camH = 1.15 + camDist * Math.sin(st.camOrbitPitch);
          _vDesiredCam.set(
            st.playerX - Math.sin(st.camOrbitYaw) * horizDist,
            camH,
            st.playerZ - Math.cos(st.camOrbitYaw) * horizDist
          );
          _vDesiredLook.set(st.playerX, 1.05, st.playerZ);
          st.camPos.lerp(_vDesiredCam, Math.min(1, dt * 10));
          st.camLook.lerp(_vDesiredLook, Math.min(1, dt * 14));
          camera.position.copy(st.camPos);
          camera.lookAt(st.camLook);
        }
      }

      // Update pooled smoke puffs
      for (const p of smokePool) {
        if (p.life > 0) {
          p.life -= dt;
          if (p.life <= 0) p.mesh.visible = false;
          else {
            p.mesh.position.x += p.vx * dt;
            p.mesh.position.y += p.vy * dt;
            p.mesh.position.z += p.vz * dt;
            const t = 1 - p.life / p.maxLife;
            p.mesh.scale.setScalar(0.75 + t * 1.9);
            p.mat.opacity = 0.52 * (1 - t);
            p.mesh.lookAt(camera.position);
          }
        }
      }

      // Sync React HUD at ~15Hz
      hudSyncAccum += dt;
      if (hudSyncAccum >= 0.066) {
        hudSyncAccum = 0;
        if (st.insideHouse && st.indoorInterior) {
          const nearestInteractable = findNearestIndoorInteractable(
            st.indoorX,
            st.indoorZ,
            st.indoorInterior.interactables
          );
          setHud({
            isDriving: false,
            speedKmh: displayKmh,
            nitroPct: Math.round(st.nitro),
            isDrifting: false,
            nearCar: false,
            nearestLandmark: null,
            nearestFestivalStall: null,
            nearestHouse: null,
            insideHouse: st.insideHouse,
            indoorInteractables: st.indoorInterior.interactables,
            nearestInteractable,
            indoorHalfW: st.indoorInterior.halfW,
            indoorHalfD: st.indoorInterior.halfD,
            nearestNpc: null,
            npcRadarPoints: [],
            playerX: st.indoorX,
            playerZ: st.indoorZ,
            playerYaw: st.indoorYaw,
            carX: st.carX,
            carZ: st.carZ,
            landmarks: world.landmarks,
            steerVisual: 0,
          });
        } else {
          const refX = st.isDriving ? st.carX : st.playerX;
          const refZ = st.isDriving ? st.carZ : st.playerZ;
          const nearCar = !st.isDriving && Math.hypot(st.playerX - st.carX, st.playerZ - st.carZ) <= 5.5;
          const nearestLandmark = findNearestLandmark(refX, refZ);
          const nearestFestivalStall = findNearestFestivalStall(refX, refZ);
          const nearestHouse = findNearestHouse(refX, refZ);
          const nearestNpc = npcSystem.findNearestNpc(refX, refZ);

          setHud({
            isDriving: st.isDriving,
            speedKmh: displayKmh,
            nitroPct: Math.round(st.nitro),
            isDrifting: isDriftingNow,
            nearCar,
            nearestLandmark,
            nearestFestivalStall,
            nearestHouse,
            insideHouse: null,
            indoorInteractables: [],
            nearestInteractable: null,
            indoorHalfW: 7,
            indoorHalfD: 6,
            nearestNpc,
            npcRadarPoints: npcSystem.getNpcRadarPoints(),
            playerX: st.playerX,
            playerZ: st.playerZ,
            playerYaw: st.playerYaw,
            carX: st.carX,
            carZ: st.carZ,
            landmarks: world.landmarks,
            steerVisual: currentSteerInput,
          });
        }
      }

      renderer.render(scene, camera);
      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    if (isSoftwareGl) afterDraw(tick);
    else frameId = requestAnimationFrame(tick);

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 960;
      const h = container.clientHeight || 560;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);
    const ro = new ResizeObserver(handleResize);
    ro.observe(container);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      persistStateNow();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('resize', handleResize);
      ro.disconnect();

      detective.dispose();
      playerCar.dispose();
      streetToyCtrl.dispose();
      npcSystem.dispose();
      if (st.indoorInterior) st.indoorInterior.dispose();
      world.dispose();
      smokeTex.dispose();
      smokeGeo.dispose();
      smokePool.forEach((p) => p.mat.dispose());
      skidGeo.dispose();
      skidMat.dispose();
      procTextures.disposeAll();
      envTex.dispose();
      renderer.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCharacterId, selectedCar, selectedTuning]);

  const bindTouchHold = (key: 'forward' | 'backward' | 'left' | 'right' | 'sprintOrNitro' | 'drift') => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      inputRef.current[key] = true;
    },
    onPointerUp: (e: React.PointerEvent) => {
      e.preventDefault();
      inputRef.current[key] = false;
    },
    onPointerLeave: () => {
      inputRef.current[key] = false;
    },
    onPointerCancel: () => {
      inputRef.current[key] = false;
    },
  });

  return (
    <div
      ref={wrapperRef}
      className={
        isFullscreen
          ? 'fixed inset-0 z-50 bg-slate-950 flex flex-col text-slate-100 select-none overflow-hidden'
          : 'relative w-full h-[calc(100vh-64px)] min-h-[520px] bg-slate-950 flex flex-col text-slate-100 select-none overflow-hidden'
      }
    >
      {/* Dedicated WebGL Mount Container */}
      <div ref={canvasHostRef} className="w-full h-full touch-none" />

      {/* Top-Left Minimal Mode Badge & Minimap Radar */}
      <div className="absolute top-3 left-3 flex flex-col gap-2 pointer-events-none">
        <div className="bg-slate-950/88 border border-slate-700/80 rounded-xl px-3 py-2 flex items-center gap-2.5 shadow-xl">
          <div className="p-1.5 rounded-lg bg-red-600/20 border border-red-500/40">
            {hud.isDriving ? (
              <Car className="w-4 h-4 text-cyan-400" />
            ) : (
              <Footprints className="w-4 h-4 text-red-400" />
            )}
          </div>
          <div>
            <div className="text-[10px] font-mono uppercase tracking-widest text-amber-400 font-bold">
              {hud.insideHouse ? 'ĐANG DI CHUYỂN TRONG NHÀ 3D' : 'THẾ GIỚI MỞ PHỐ BEIKA'}
            </div>
            <div className="text-xs sm:text-sm font-black text-white">
              {hud.insideHouse
                ? hud.insideHouse.name
                : hud.isDriving
                  ? blenderCar
                    ? blenderCar.name
                    : selectedCar.name
                  : `${activeCharacterName} (Đi Bộ)`}
            </div>
          </div>
        </div>

        {/* Live Minimap Radar (Visual Navigation Aid - No Teleport) */}
        <div className="bg-slate-950/90 border border-slate-700/80 rounded-xl p-1.5 shadow-xl w-fit">
          <canvas
            ref={minimapCanvasRef}
            width={132}
            height={132}
            className="rounded-lg block border border-slate-800"
          />
          <div className="mt-1 flex items-center justify-between text-[9px] font-mono text-slate-400 px-0.5">
            <span>{hud.insideHouse ? '● Nội thất' : '● Điểm/NPC'}</span>
            <span className={hud.insideHouse ? 'text-emerald-300' : 'text-amber-300'}>
              {hud.insideHouse ? '● Cửa ra' : '■ Xe'}
            </span>
          </div>
        </div>

        {/* Street Playable Purchased Toys Dock (Visible when walking outdoors with purchased toys) */}
        {!hud.insideHouse && !hud.isDriving && ownedToys.length > 0 && (
          <div className="pointer-events-auto bg-slate-950/92 border border-sky-500/45 rounded-xl p-2 shadow-xl max-w-[300px] space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-[10px] font-bold text-sky-300 uppercase tracking-wider">
              <span className="flex items-center gap-1">
                <Gamepad2 className="w-3 h-3" />
                <span>Chơi Đồ Chơi Tại Phố</span>
              </span>
              {activeStreetToyId && (
                <button
                  type="button"
                  onClick={() => actionsRef.current.triggerStreetToyBurst()}
                  className="px-1.5 py-0.5 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-[9px] cursor-pointer active:scale-95"
                >
                  Hiệu Ứng (R)
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-1">
              {TOY_STORE_MENU.filter((t) => ownedToys.includes(t.id)).map((toy) => {
                const isDeployed = activeStreetToyId === toy.id;
                return (
                  <button
                    key={toy.id}
                    type="button"
                    onClick={() => actionsRef.current.toggleStreetToy(toy.id)}
                    className={`px-2 py-1 rounded-lg text-[10px] font-bold transition-colors cursor-pointer ${
                      isDeployed
                        ? 'bg-sky-500 text-slate-950 shadow'
                        : 'bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-700'
                    }`}
                  >
                    {toy.shortLabel}
                  </button>
                );
              })}
            </div>
            {activeStreetToyId && (
              <button
                type="button"
                onClick={() => {
                  const found = TOY_STORE_MENU.find((t) => t.id === activeStreetToyId);
                  if (found) setActiveToyGame(found.gameId);
                }}
                className="w-full py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[10px] flex items-center justify-center gap-1 cursor-pointer active:scale-95"
              >
                <Sparkles className="w-3 h-3" />
                <span>Mở Sân Chơi Mini-Game</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Top-Right Compact Status & Camera/Fullscreen Controls */}
      <div className="absolute top-3 right-3 flex flex-col items-end gap-2 pointer-events-auto">
        <div className="flex flex-wrap items-center justify-end gap-1.5 bg-slate-950/88 border border-slate-700/80 rounded-xl px-3 py-1.5 text-xs font-mono shadow-xl">
          <span className="flex items-center gap-1 text-emerald-300 font-bold">
            <BatteryCharging className="w-3.5 h-3.5 text-emerald-400" />
            {detectiveEnergy}%
          </span>
          <span className="text-slate-600">|</span>
          <span className="flex items-center gap-1 text-amber-300 font-bold">
            <Coins className="w-3.5 h-3.5 text-amber-400" />
            {conanCoins.toLocaleString('vi-VN')}
          </span>
          {hud.isDriving && (
            <>
              <span className="text-slate-600">|</span>
              <span className="text-cyan-300 font-black">{hud.speedKmh} KM/H</span>
            </>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {hud.insideHouse && (
            <button
              onClick={() => actionsRef.current.exitHouse3D()}
              className="flex items-center gap-1 px-2.5 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white font-black text-[11px] shadow-lg cursor-pointer active:scale-95"
              title="Bước ra ngoài Phố Beika (Phím V)"
            >
              <DoorOpen className="w-3.5 h-3.5" />
              <span>Ra Ngoài Phố</span>
            </button>
          )}

          {onOpenGarage && !hud.insideHouse && (
            <button
              onClick={() => onOpenGarage()}
              className="flex items-center gap-1 px-2.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-[11px] shadow-lg cursor-pointer active:scale-95"
              title="Mở Gara Độ Xe 25 Dòng Xe (Phím G)"
            >
              <Wrench className="w-3.5 h-3.5" />
              <span>Gara Xe</span>
            </button>
          )}

          {!hud.isDriving && !hud.nearCar && !hud.insideHouse && (
            <button
              onClick={() => actionsRef.current.summonCar()}
              className="flex items-center gap-1 px-2.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-slate-950 font-black text-[11px] shadow-lg cursor-pointer active:scale-95"
              title="Gọi xe đến đỗ gần bạn (Phím H)"
            >
              <Navigation className="w-3.5 h-3.5" />
              <span>Gọi Xe</span>
            </button>
          )}

          {hud.isDriving && (
            <button
              onClick={() => setUseSteeringWheel((v) => !v)}
              className={`flex items-center gap-1 px-2.5 py-2 rounded-xl border text-[11px] font-bold cursor-pointer active:scale-95 shadow-lg ${
                useSteeringWheel
                  ? 'bg-emerald-600 text-white border-emerald-400'
                  : 'bg-slate-950/90 text-slate-200 border-slate-700 hover:bg-slate-800'
              }`}
              title="Chuyển đổi giữa Vô Lăng xoay và nút ◀ ▶"
            >
              <Disc className="w-3.5 h-3.5" />
              <span>{useSteeringWheel ? 'Vô Lăng' : 'Nút ◀ ▶'}</span>
            </button>
          )}

          <button
            onClick={() => setIsFirstPerson((v) => !v)}
            className={`flex items-center gap-1 px-2.5 py-2 rounded-xl border text-[11px] font-bold cursor-pointer active:scale-95 shadow-lg ${
              isFirstPerson
                ? 'bg-cyan-600 text-white border-cyan-400'
                : 'bg-slate-950/90 text-slate-200 border-slate-700 hover:bg-slate-800'
            }`}
            title="Đổi góc nhìn 1P / 3P (Phím C)"
          >
            <Camera className="w-3.5 h-3.5" />
            <span>{isFirstPerson ? 'Góc 1P' : 'Góc 3P'}</span>
          </button>

          <button
            onClick={handleToggleFullscreen}
            className="flex items-center gap-1 px-2.5 py-2 rounded-xl bg-slate-950/90 hover:bg-slate-800 border border-slate-700 text-slate-200 text-[11px] font-bold cursor-pointer active:scale-95 shadow-lg"
            title="Toàn màn hình"
          >
            {isFullscreen ? (
              <Minimize2 className="w-3.5 h-3.5 text-cyan-400" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5 text-cyan-400" />
            )}
          </button>
        </div>
      </div>

      {/* Interactive Toast */}
      {toastMsg && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 z-30 px-4 py-2 rounded-xl bg-slate-950/95 border border-amber-400/70 text-amber-200 text-xs font-bold shadow-2xl pointer-events-none">
          {toastMsg}
        </div>
      )}

      {/* NPC Dialogue Box (Solid dark surface over WebGL, no backdrop-blur) */}
      {activeDialogue && (
        <div className="absolute bottom-40 sm:bottom-36 left-1/2 -translate-x-1/2 w-[92%] max-w-xl z-30 bg-slate-950/95 border-2 border-amber-400/70 rounded-2xl p-4 shadow-2xl pointer-events-auto">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm sm:text-base font-black text-white">
                  {activeDialogue.npc.name}
                </span>
                <span className="px-2 py-0.5 rounded-md bg-amber-500/20 border border-amber-400/40 text-amber-300 text-[10px] font-bold">
                  {activeDialogue.npc.role}
                </span>
              </div>
              <p className="mt-2 text-xs sm:text-sm text-slate-200 leading-relaxed">
                "{activeDialogue.npc.line}"
              </p>
              {activeDialogue.rewardGranted &&
                (activeDialogue.npc.rewardCoins > 0 || activeDialogue.npc.rewardEnergy > 0) && (
                  <div className="mt-2 inline-flex items-center gap-2 px-2.5 py-1 rounded-lg bg-emerald-950 border border-emerald-500/50 text-emerald-300 text-[11px] font-bold font-mono">
                    {activeDialogue.npc.rewardCoins > 0 && (
                      <span>+{activeDialogue.npc.rewardCoins} Xu Conan</span>
                    )}
                    {activeDialogue.npc.rewardEnergy > 0 && (
                      <span>+{activeDialogue.npc.rewardEnergy}% Thể lực</span>
                    )}
                  </div>
                )}
            </div>
            <button
              onClick={() => setActiveDialogue(null)}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer shrink-0"
              aria-label="Đóng hội thoại"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Contextual Action Prompts (Enter/Exit Car + Talk to NPC + Enter House/Landmark + Indoor Interactables) */}
      <div className="absolute bottom-28 sm:bottom-24 left-1/2 -translate-x-1/2 flex flex-wrap items-center justify-center gap-2.5 z-20 pointer-events-auto">
        {hud.insideHouse ? (
          <>
            {hud.nearestInteractable && (
              <button
                onClick={() => actionsRef.current.interactIndoors()}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl border font-black text-xs uppercase tracking-wide shadow-2xl cursor-pointer active:scale-95 ${
                  hud.nearestInteractable.kind === 'EXIT'
                    ? 'bg-emerald-600 hover:bg-emerald-500 border-emerald-300 text-white'
                    : 'bg-amber-500 hover:bg-amber-400 border-amber-200 text-slate-950'
                }`}
              >
                <DoorOpen className="w-4 h-4" />
                <span>{hud.nearestInteractable.label} (Phím F)</span>
              </button>
            )}
            {(!hud.nearestInteractable || hud.nearestInteractable.kind !== 'EXIT') && (
              <button
                onClick={() => actionsRef.current.exitHouse3D()}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900/95 hover:bg-slate-800 border border-slate-600 text-slate-200 font-black text-xs uppercase tracking-wide shadow-2xl cursor-pointer active:scale-95"
              >
                <DoorOpen className="w-4 h-4 text-emerald-400" />
                <span>Ra Ngoài Phố (Phím V)</span>
              </button>
            )}
          </>
        ) : (
          <>
            {(hud.isDriving || hud.nearCar) && (
              <button
                onClick={() => actionsRef.current.toggleEnterExitCar()}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-black text-xs uppercase tracking-wide shadow-2xl border cursor-pointer active:scale-95 ${
                  hud.isDriving
                    ? 'bg-slate-900/95 hover:bg-slate-800 border-amber-400 text-amber-300'
                    : 'bg-cyan-600 hover:bg-cyan-500 border-cyan-300 text-white'
                }`}
              >
                <Car className="w-4 h-4" />
                <span>
                  {hud.isDriving ? 'Xuống Xe (Phím E)' : `Lên Xe ${selectedCar.name} (Phím E)`}
                </span>
              </button>
            )}

            {hud.nearestNpc && (
              <button
                onClick={() => actionsRef.current.talkToNearestNpc()}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 border border-amber-200 text-slate-950 font-black text-xs uppercase tracking-wide shadow-2xl cursor-pointer active:scale-95"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Nói chuyện: {hud.nearestNpc.name} (Phím T)</span>
              </button>
            )}

            {hud.nearestHouse && (
              <button
                onClick={() => actionsRef.current.enterNearestHouse3D()}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 border border-sky-300 text-white font-black text-xs uppercase tracking-wide shadow-2xl cursor-pointer active:scale-95"
              >
                <Home className="w-4 h-4" />
                <span>
                  Đi Vào Trong Nhà 3D ({hud.nearestLandmark ? 'Phím V' : 'Phím F'})
                </span>
              </button>
            )}

            {hud.nearestFestivalStall && (
              <button
                onClick={() => actionsRef.current.playNearestStallGame()}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 border border-rose-300 text-white font-black text-xs uppercase tracking-wide shadow-2xl cursor-pointer active:scale-95"
              >
                <PartyPopper className="w-4 h-4" />
                <span>Chơi {hud.nearestFestivalStall.name} (Phím F)</span>
              </button>
            )}

            {hud.nearestLandmark && !hud.nearestFestivalStall && (
              <button
                onClick={() => actionsRef.current.enterNearestLandmark()}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl border text-white font-black text-xs uppercase tracking-wide shadow-2xl cursor-pointer active:scale-95 ${
                  hud.nearestLandmark.actionType === 'GARAGE'
                    ? 'bg-emerald-600 hover:bg-emerald-500 border-emerald-300'
                    : 'bg-red-600 hover:bg-red-500 border-red-300'
                }`}
              >
                <DoorOpen className="w-4 h-4" />
                <span>Mở {hud.nearestLandmark.name} (Phím F)</span>
              </button>
            )}
          </>
        )}
      </div>

      {/* Desktop Keyboard Guide */}
      <div className="hidden lg:flex absolute bottom-3 left-1/2 -translate-x-1/2 px-4 py-1.5 rounded-xl bg-slate-950/90 border border-slate-800 text-[11px] text-slate-300 font-mono gap-2.5 pointer-events-none whitespace-nowrap">
        <span>
          WASD / Mũi tên: {hud.insideHouse ? 'Đi lại trong nhà' : hud.isDriving ? 'Lái xe' : 'Đi bộ'}
        </span>
        <span>·</span>
        <span>Kéo chuột: Xoay camera</span>
        <span>·</span>
        <span className="text-cyan-300 font-bold">
          {hud.isDriving ? 'Space: Drift | Shift: Nitro' : 'Shift: Chạy nhanh · C: Góc 1P/3P'}
        </span>
        <span>·</span>
        <span className="text-amber-300 font-bold">
          {hud.insideHouse
            ? 'F: Tương tác · V: Ra ngoài phố'
            : 'E: Xe · T: NPC · V: Vào nhà 3D · F: Vào địa điểm'}
        </span>
      </div>

      {/* Touch & Mobile Controls (Walking + Driving with Rotary Steering Wheel) */}
      <div
        className={`absolute bottom-3 left-3 right-3 flex items-end justify-between pointer-events-none ${
          hud.isDriving && useSteeringWheel ? 'lg:opacity-95' : 'lg:opacity-75'
        }`}
      >
        <div className="flex items-end gap-2 pointer-events-auto">
          {hud.isDriving && useSteeringWheel ? (
            <>
              <SteeringWheelControl
                size={126}
                externalSteer={hud.steerVisual}
                onSteerChange={(v) => {
                  inputRef.current.wheelSteer = v;
                }}
              />
              <button
                type="button"
                {...bindTouchHold('backward')}
                className="w-13 h-12 rounded-xl bg-slate-900/90 active:bg-amber-600 border border-slate-600 text-amber-300 font-black text-[11px] flex items-center justify-center shadow-xl touch-none cursor-pointer mb-4"
              >
                PHANH
              </button>
            </>
          ) : (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                {...bindTouchHold('left')}
                className="w-13 h-13 sm:w-14 sm:h-14 rounded-xl bg-slate-900/90 active:bg-red-600 border border-slate-600 text-white font-black text-lg flex items-center justify-center shadow-xl touch-none cursor-pointer"
              >
                ◀
              </button>
              <div className="flex flex-col gap-1.5">
                {!hud.isDriving && (
                  <button
                    type="button"
                    {...bindTouchHold('forward')}
                    className="w-13 h-11 rounded-xl bg-slate-900/90 active:bg-red-600 border border-slate-600 text-white font-black text-sm flex items-center justify-center shadow-xl touch-none cursor-pointer"
                  >
                    ▲
                  </button>
                )}
                <button
                  type="button"
                  {...bindTouchHold('backward')}
                  className="w-13 h-11 rounded-xl bg-slate-900/90 active:bg-amber-600 border border-slate-600 text-amber-300 font-black text-xs flex items-center justify-center shadow-xl touch-none cursor-pointer"
                >
                  {hud.isDriving ? 'PHANH' : '▼'}
                </button>
              </div>
              <button
                type="button"
                {...bindTouchHold('right')}
                className="w-13 h-13 sm:w-14 sm:h-14 rounded-xl bg-slate-900/90 active:bg-red-600 border border-slate-600 text-white font-black text-lg flex items-center justify-center shadow-xl touch-none cursor-pointer"
              >
                ▶
              </button>
            </div>
          )}
        </div>

        <div className="flex items-end gap-1.5 pointer-events-auto">
          {hud.isDriving ? (
            <>
              <button
                type="button"
                {...bindTouchHold('drift')}
                className="w-13 h-13 rounded-xl bg-indigo-950/90 active:bg-indigo-500 border border-indigo-400/70 text-indigo-200 font-black text-[10px] flex flex-col items-center justify-center shadow-xl touch-none cursor-pointer"
              >
                <Wind className="w-4 h-4" />
                <span>DRIFT</span>
              </button>
              <button
                type="button"
                {...bindTouchHold('sprintOrNitro')}
                className="w-13 h-13 rounded-xl bg-cyan-950/90 active:bg-cyan-500 border border-cyan-400/70 text-cyan-200 font-black text-[10px] flex flex-col items-center justify-center shadow-xl touch-none cursor-pointer"
              >
                <Flame className="w-4 h-4" />
                <span>NITRO</span>
              </button>
              <button
                type="button"
                {...bindTouchHold('forward')}
                className="w-16 h-16 rounded-xl bg-red-600/90 active:bg-red-500 border border-red-400 text-white font-black text-sm flex items-center justify-center shadow-xl touch-none cursor-pointer"
              >
                GA
              </button>
            </>
          ) : (
            <button
              type="button"
              {...bindTouchHold('sprintOrNitro')}
              className="px-4 h-14 rounded-xl bg-emerald-700/90 active:bg-emerald-500 border border-emerald-400 text-white font-black text-xs flex items-center gap-1.5 shadow-xl touch-none cursor-pointer"
            >
              <Compass className="w-4 h-4" />
              <span>CHẠY NHANH</span>
            </button>
          )}
        </div>
      </div>
      {activeFestivalGame && (
        <FestivalGamesModal
          initialGame={activeFestivalGame}
          onClose={() => setActiveFestivalGame(null)}
          onReward={(coinsGain, energyGain, label) => {
            onNpcRewardRef.current?.(coinsGain, energyGain, label);
            showToast(`${label}: +${coinsGain} Xu Conan & +${energyGain}% Thể lực!`);
          }}
        />
      )}

      {activeToyGame && (
        <ToyGamesModal
          initialToy={activeToyGame}
          onClose={() => setActiveToyGame(null)}
          onReward={(coinsGain, energyGain, label) => {
            onNpcRewardRef.current?.(coinsGain, energyGain, label);
            showToast(`${label}: +${coinsGain} Xu Conan & +${energyGain}% Thể lực!`);
          }}
        />
      )}

      <EatingEffectOverlay
        effect={eatingEffect}
        onDismiss={() => setEatingEffect(null)}
      />
    </div>
  );
};
