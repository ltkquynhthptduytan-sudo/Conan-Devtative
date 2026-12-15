import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  ArrowLeft,
  ArrowLeftRight,
  Box,
  Camera,
  Check,
  Coins,
  Disc,
  Download,
  Flag,
  Flame,
  Gauge,
  Lock,
  MapPin,
  Maximize2,
  Minimize2,
  Palette,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Sparkles,
  Sun,
  Trash2,
  Trophy,
  Upload,
  Wind,
  Wrench,
  Zap,
} from 'lucide-react';
import {
  BodyStyle,
  CarSpec,
  CarTuningConfig,
  computeEffectiveStats,
  EXHAUST_OPTIONS,
  ExhaustStyle,
  FRONT_AERO_OPTIONS,
  FrontAeroStyle,
  HEADLIGHT_TINT_OPTIONS,
  HeadlightTint,
  HOOD_OPTIONS,
  HoodStyle,
  LIVERY_OPTIONS,
  LiveryStyle,
  loadGarageState,
  PAINT_OPTIONS,
  RACING_CARS,
  RacingGarageState,
  RIM_DESIGN_OPTIONS,
  RIM_OPTIONS,
  RimDesign,
  RimStyle,
  saveGarageState,
  SPOILER_OPTIONS,
  SpoilerStyle,
  STANCE_OPTIONS,
  StanceStyle,
  TUNING_BUILD_PRESETS,
  TuningBuildPreset,
  UNDERGLOW_OPTIONS,
} from '../data/carsData';
import { BuiltCar3D, createProceduralCar3D } from '../three/carBuilder3D';
import {
  applyViewportShading,
  BlenderCarBundle,
  exportCarToBlenderGLB,
  loadBlenderCarGLB,
  StudioLightingPreset,
  ViewportShadingMode,
} from '../three/blenderBridge';
import { createProceduralTextureSet } from '../three/proceduralTextures';
import { conanAudio } from '../audio/conanSoundEngine';
import {
  loadSelectedTrackId,
  RACING_TRACKS,
  RacingTrackSpec,
  saveSelectedTrackId,
} from '../data/tracksData';
import { SteeringWheelControl } from './SteeringWheelControl';

const MODS_OWNED_KEY = 'beika_racing_owned_mods_v2';

interface OwnedModsMap {
  [carId: string]: {
    spoilers: SpoilerStyle[];
    rims: RimStyle[];
    rimDesigns: RimDesign[];
    underglows: string[];
    liveries: LiveryStyle[];
    frontAeros: FrontAeroStyle[];
    exhausts: ExhaustStyle[];
    hoods: HoodStyle[];
    stances: StanceStyle[];
    headlights: HeadlightTint[];
    widebody: boolean;
    rollCage: boolean;
    roofScoop: boolean;
    presetsApplied: string[];
  };
}

function loadOwnedMods(): OwnedModsMap {
  try {
    const raw = localStorage.getItem(MODS_OWNED_KEY);
    if (raw) return JSON.parse(raw) as OwnedModsMap;
  } catch {
    // ignore
  }
  return {};
}

function saveOwnedMods(map: OwnedModsMap) {
  try {
    localStorage.setItem(MODS_OWNED_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

interface RacingTrackViewProps {
  conanCoins: number;
  onSpendCoins: (amount: number) => boolean;
  onEarnCoins: (amount: number) => void;
  onBack: () => void;
  onDriveInWorld?: () => void;
  garageHeadline?: string;
  blenderCar?: BlenderCarBundle | null;
  onBlenderCarChange?: (car: BlenderCarBundle | null) => void;
}

type RacingMode = 'GARAGE' | 'RACE' | 'DRIFT';
type TuningTab = 'CARS' | 'PRESETS' | 'APPEARANCE' | 'PERFORMANCE';
type CarFilter = 'ALL' | 'JDM' | 'SUPERCAR' | 'HYPERCAR' | 'MUSCLE' | 'SUV_OFFROAD' | 'CLASSIC';

interface RaceHudState {
  speedKmh: number;
  nitroPct: number;
  lap: number;
  totalLaps: number;
  rank: number;
  totalRacers: number;
  elapsedSec: number;
  driftTimeLeftSec: number;
  countdownText: string | null;
  finished: boolean;
  finalRank: number;
  rewardCoins: number;
  isDrifting: boolean;
  slipAngleDeg: number;
  liveDriftPts: number;
  driftMultiplier: number;
  totalDriftScore: number;
  steerVisual: number;
}

const TOTAL_LAPS = 3;
const DRIFT_SESSION_SEC = 90;
const TRACK_SAMPLES = 240;

function createAsphaltTexture(maxAniso = 4, asphaltHex = '#1e222b'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = asphaltHex;
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 6500; i++) {
    const x = (i * 73) % 512;
    const y = (i * 197 + Math.floor(i / 7) * 19) % 512;
    const v = 26 + (i % 24);
    ctx.fillStyle = `rgba(${v + 8},${v + 12},${v + 18}, 0.45)`;
    ctx.fillRect(x, y, 2, 2);
  }

  ctx.fillStyle = 'rgba(248, 250, 252, 0.55)';
  ctx.fillRect(250, 20, 12, 180);
  ctx.fillRect(250, 276, 12, 180);

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(10, 0, 14, 512);
  ctx.fillRect(488, 0, 14, 512);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

function createKerbTexture(colorA = '#dc2626', colorB = '#f8fafc'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = colorA;
  ctx.fillRect(0, 0, 64, 128);
  ctx.fillStyle = colorB;
  ctx.fillRect(0, 128, 64, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

function createCheckeredTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const size = 16;
  for (let y = 0; y < 64; y += size) {
    for (let x = 0; x < 256; x += size) {
      const even = ((x / size + y / size) & 1) === 0;
      ctx.fillStyle = even ? '#f8fafc' : '#0f172a';
      ctx.fillRect(x, y, size, size);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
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

function buildTrackRibbonGeometry(
  points: THREE.Vector3[],
  halfW: number,
  yOffset: number,
  uScale = 1,
  vRepeat = 70
): THREE.BufferGeometry {
  const n = points.length;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const tangent = new THREE.Vector3();
  const right = new THREE.Vector3();

  for (let i = 0; i <= n; i++) {
    const idx = i % n;
    const prev = points[(idx - 1 + n) % n];
    const curr = points[idx];
    const next = points[(idx + 1) % n];
    tangent.subVectors(next, prev).normalize();
    right.set(tangent.z, 0, -tangent.x).normalize();

    positions.push(curr.x - right.x * halfW, yOffset, curr.z - right.z * halfW);
    positions.push(curr.x + right.x * halfW, yOffset, curr.z + right.z * halfW);
    const v = (i / n) * vRepeat;
    uvs.push(0, v, uScale, v);
  }

  for (let i = 0; i < n; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    indices.push(a, b, c, b, d, c);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildSideStripGeometry(
  points: THREE.Vector3[],
  innerOffset: number,
  outerOffset: number,
  sideSign: -1 | 1,
  yBase: number,
  height: number,
  vRepeat = 90
): THREE.BufferGeometry {
  const n = points.length;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const tangent = new THREE.Vector3();
  const right = new THREE.Vector3();

  for (let i = 0; i <= n; i++) {
    const idx = i % n;
    const prev = points[(idx - 1 + n) % n];
    const curr = points[idx];
    const next = points[(idx + 1) % n];
    tangent.subVectors(next, prev).normalize();
    right.set(tangent.z, 0, -tangent.x).normalize();

    positions.push(
      curr.x + right.x * sideSign * innerOffset,
      yBase + height,
      curr.z + right.z * sideSign * innerOffset
    );
    positions.push(
      curr.x + right.x * sideSign * outerOffset,
      yBase,
      curr.z + right.z * sideSign * outerOffset
    );
    const v = (i / n) * vRepeat;
    uvs.push(0, v, 1, v);
  }

  for (let i = 0; i < n; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    if (sideSign > 0) indices.push(a, c, b, b, c, d);
    else indices.push(a, b, c, b, d, c);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function formatTime(sec: number): string {
  const mins = Math.floor(sec / 60);
  const rem = sec % 60;
  return `${mins}:${rem < 10 ? '0' : ''}${rem.toFixed(2)}`;
}

export const RacingTrackView: React.FC<RacingTrackViewProps> = ({
  conanCoins,
  onSpendCoins,
  onEarnCoins,
  onBack,
  onDriveInWorld,
  garageHeadline,
  blenderCar: controlledBlenderCar,
  onBlenderCarChange,
}) => {
  const [garageState, setGarageState] = useState<RacingGarageState>(() => loadGarageState());
  const [ownedMods, setOwnedMods] = useState<OwnedModsMap>(() => loadOwnedMods());
  const [mode, setMode] = useState<RacingMode>('GARAGE');
  const [selectedTrackId, setSelectedTrackId] = useState<string>(() => loadSelectedTrackId());
  const [isTrackMenuOpen, setIsTrackMenuOpen] = useState(false);
  const [useSteeringWheel, setUseSteeringWheel] = useState(true);
  const [tuningTab, setTuningTab] = useState<TuningTab>('CARS');
  const [carFilter, setCarFilter] = useState<CarFilter>('ALL');
  const [isFirstPerson, setIsFirstPerson] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [raceRunId, setRaceRunId] = useState(0);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [localBlenderCar, setLocalBlenderCar] = useState<BlenderCarBundle | null>(null);
  const blenderCar = controlledBlenderCar !== undefined ? controlledBlenderCar : localBlenderCar;
  const setBlenderCar: React.Dispatch<React.SetStateAction<BlenderCarBundle | null>> = (updater) => {
    const next = typeof updater === 'function' ? updater(blenderCar) : updater;
    if (onBlenderCarChange) onBlenderCarChange(next);
    else setLocalBlenderCar(next);
  };
  const [viewportShading, setViewportShading] = useState<ViewportShadingMode>('PBR');
  const [studioLighting, setStudioLighting] = useState<StudioLightingPreset>('STUDIO');
  const [autoRotate, setAutoRotate] = useState(true);
  const [isExportingGlb, setIsExportingGlb] = useState(false);
  const [hud, setHud] = useState<RaceHudState>({
    speedKmh: 0,
    nitroPct: 100,
    lap: 1,
    totalLaps: TOTAL_LAPS,
    rank: 1,
    totalRacers: 4,
    elapsedSec: 0,
    driftTimeLeftSec: DRIFT_SESSION_SEC,
    countdownText: null,
    finished: false,
    finalRank: 1,
    rewardCoins: 0,
    isDrifting: false,
    slipAngleDeg: 0,
    liveDriftPts: 0,
    driftMultiplier: 1,
    totalDriftScore: 0,
    steerVisual: 0,
  });

  const rootWrapperRef = useRef<HTMLDivElement | null>(null);
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const glbInputRef = useRef<HTMLInputElement | null>(null);
  const isFirstPersonRef = useRef(isFirstPerson);
  isFirstPersonRef.current = isFirstPerson;
  const blenderCarRef = useRef(blenderCar);
  blenderCarRef.current = blenderCar;
  const viewportShadingRef = useRef(viewportShading);
  viewportShadingRef.current = viewportShading;
  const autoRotateRef = useRef(autoRotate);
  autoRotateRef.current = autoRotate;

  const inputRef = useRef({
    throttle: false,
    brake: false,
    left: false,
    right: false,
    wheelSteer: 0,
    drift: false,
    nitro: false,
    resetRequested: false,
  });

  const selectedTrack: RacingTrackSpec = useMemo(
    () => RACING_TRACKS.find((t) => t.id === selectedTrackId) || RACING_TRACKS[0],
    [selectedTrackId]
  );

  useEffect(() => {
    saveSelectedTrackId(selectedTrackId);
  }, [selectedTrackId]);

  const selectedCar: CarSpec = useMemo(
    () => RACING_CARS.find((c) => c.id === garageState.selectedCarId) || RACING_CARS[0],
    [garageState.selectedCarId]
  );

  const selectedTuning: CarTuningConfig = useMemo(
    () => garageState.tuningByCar[selectedCar.id],
    [garageState.tuningByCar, selectedCar.id]
  );

  const selectedCarStats = useMemo(
    () => computeEffectiveStats(selectedCar, selectedTuning),
    [selectedCar, selectedTuning]
  );

  const filteredCars = useMemo(() => {
    if (carFilter === 'ALL') return RACING_CARS;
    return RACING_CARS.filter((c) => c.category === carFilter);
  }, [carFilter]);

  const currentOwned = useMemo(() => {
    const entry = ownedMods[selectedCar.id];
    const isTypeR = selectedCar.archetype === 'CIVIC_TYPE_R';
    return {
      spoilers: entry?.spoilers || (isTypeR ? ['NONE', 'STOCK', 'GT_WING'] : ['NONE', 'STOCK']),
      rims:
        entry?.rims ||
        (selectedCar.archetype === 'NISSAN_R34'
          ? ['SILVER', 'GOLD']
          : isTypeR
            ? ['SILVER', 'RACING_RED']
            : ['SILVER']),
      rimDesigns: entry?.rimDesigns || ['MULTI_6'],
      underglows: entry?.underglows || ['NONE'],
      liveries: entry?.liveries || (isTypeR ? ['NONE', 'TYPE_R_CHAMPION'] : ['NONE']),
      frontAeros: entry?.frontAeros || (isTypeR ? ['STOCK', 'LIP_SPLITTER'] : ['STOCK']),
      exhausts: entry?.exhausts || (isTypeR ? ['DUAL', 'CENTER_TRIPLE'] : ['DUAL']),
      hoods: entry?.hoods || (isTypeR ? ['STOCK', 'VENTED_CARBON'] : ['STOCK']),
      stances: entry?.stances || ['STOCK'],
      headlights: entry?.headlights || ['XENON_WHITE'],
      widebody: entry?.widebody || false,
      rollCage: entry?.rollCage || false,
      roofScoop: entry?.roofScoop || false,
      presetsApplied: entry?.presetsApplied || ['BUILD_OEM'],
    };
  }, [ownedMods, selectedCar]);

  useEffect(() => {
    saveGarageState(garageState);
  }, [garageState]);

  useEffect(() => {
    saveOwnedMods(ownedMods);
  }, [ownedMods]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 2400);
  };

  useEffect(() => {
    const onFsChange = () => {
      if (!document.fullscreenElement) {
        setIsFullscreen((prev) => (prev ? false : prev));
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const handleToggleFullscreen = async () => {
    const el = rootWrapperRef.current;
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

  // Keyboard listener for driving + drift + nitro
  useEffect(() => {
    if (mode === 'GARAGE') return;
    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) {
        e.preventDefault();
      }
      if (k === 'w' || k === 'arrowup') inputRef.current.throttle = true;
      if (k === 's' || k === 'arrowdown') inputRef.current.brake = true;
      if (k === 'a' || k === 'arrowleft') inputRef.current.left = true;
      if (k === 'd' || k === 'arrowright') inputRef.current.right = true;
      if (k === ' ') inputRef.current.drift = true;
      if (k === 'shift' || k === 'n') inputRef.current.nitro = true;
      if (k === 'c') setIsFirstPerson((prev) => !prev);
      if (k === 'r') inputRef.current.resetRequested = true;
      if (k === 'f') void handleToggleFullscreen();
    };
    const onKeyUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'w' || k === 'arrowup') inputRef.current.throttle = false;
      if (k === 's' || k === 'arrowdown') inputRef.current.brake = false;
      if (k === 'a' || k === 'arrowleft') inputRef.current.left = false;
      if (k === 'd' || k === 'arrowright') inputRef.current.right = false;
      if (k === ' ') inputRef.current.drift = false;
      if (k === 'shift' || k === 'n') inputRef.current.nitro = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      inputRef.current = {
        throttle: false,
        brake: false,
        left: false,
        right: false,
        wheelSteer: 0,
        drift: false,
        nitro: false,
        resetRequested: false,
      };
    };
  }, [mode]);

  const garageCarSlotRef = useRef<{
    scene: THREE.Scene | null;
    car: BuiltCar3D | null;
    contactTex: THREE.Texture | null;
    controls: OrbitControls | null;
    keyLight: THREE.DirectionalLight | null;
    rimLight: THREE.DirectionalLight | null;
    hemiLight: THREE.HemisphereLight | null;
    ringMat: THREE.MeshBasicMaterial | null;
    canopyMat: THREE.MeshBasicMaterial | null;
  }>({
    scene: null,
    car: null,
    contactTex: null,
    controls: null,
    keyLight: null,
    rimLight: null,
    hemiLight: null,
    ringMat: null,
    canopyMat: null,
  });

  // Main Three.js Scene Effect
  useEffect(() => {
    const container = canvasHostRef.current;
    if (!container) return;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    const gl = renderer.getContext();
    const glRendererStr = String(gl.getParameter(gl.RENDERER) || '');
    const isSoftwareGl = /SwiftShader|llvmpipe|Software Rasterizer|ANGLE.*SwiftShader/i.test(
      glRendererStr
    );

    const width = container.clientWidth || 960;
    const height = container.clientHeight || 540;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTex = pmrem.fromScene(roomEnv, 0.04).texture;
    scene.environment = envTex;
    roomEnv.dispose();

    const maxAniso = isSoftwareGl ? 1 : Math.min(4, renderer.capabilities.getMaxAnisotropy());
    const procTextures = createProceduralTextureSet(maxAniso);

    const camera = new THREE.PerspectiveCamera(
      mode === 'GARAGE' ? 42 : 58,
      width / height,
      0.15,
      900
    );

    let rafId = 0;
    let controls: OrbitControls | null = null;
    const disposables: Array<{ dispose: () => void }> = [];

    if (mode === 'GARAGE') {
      scene.background = new THREE.Color(0x090d16);
      scene.fog = new THREE.FogExp2(0x090d16, 0.022);
      camera.position.set(4.5, 1.95, 5.15);

      controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.dampingFactor = 0.07;
      controls.enablePan = false;
      controls.target.set(0, 0.65, 0);
      controls.minDistance = 3.1;
      controls.maxDistance = 8.5;
      controls.minPolarAngle = 0.24;
      controls.maxPolarAngle = Math.PI * 0.48;
      controls.autoRotate = autoRotateRef.current;
      controls.autoRotateSpeed = 0.85;

      const hemiLight = new THREE.HemisphereLight(0xcbd5e1, 0x0f172a, 0.85);
      scene.add(hemiLight);

      const keyLight = new THREE.DirectionalLight(0xfffbeb, 2.35);
      keyLight.position.set(6, 9, 6);
      if (!isSoftwareGl) {
        keyLight.castShadow = true;
        keyLight.shadow.mapSize.set(1024, 1024);
        keyLight.shadow.bias = -0.0005;
      }
      scene.add(keyLight);

      const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.45);
      rimLight.position.set(-7, 4, -6);
      scene.add(rimLight);

      const bayFloorGeo = new THREE.CircleGeometry(70, 48);
      const bayFloorMat = new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        roughness: 0.72,
        metalness: 0.18,
      });
      const bayFloor = new THREE.Mesh(bayFloorGeo, bayFloorMat);
      bayFloor.rotation.x = -Math.PI / 2;
      bayFloor.receiveShadow = true;
      scene.add(bayFloor);
      disposables.push(bayFloorGeo, bayFloorMat);

      const plinthGeo = new THREE.CylinderGeometry(3.35, 3.55, 0.08, 48);
      const plinthMat = new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        roughness: 0.3,
        metalness: 0.7,
      });
      const plinth = new THREE.Mesh(plinthGeo, plinthMat);
      plinth.position.y = 0.04;
      plinth.receiveShadow = true;
      scene.add(plinth);
      disposables.push(plinthGeo, plinthMat);

      const ringGeo = new THREE.RingGeometry(3.2, 3.32, 48);
      const ringMat = new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.082;
      scene.add(ring);
      disposables.push(ringGeo, ringMat);

      const canopyGeo = new THREE.TorusGeometry(3.45, 0.045, 10, 48);
      const canopyMat = new THREE.MeshBasicMaterial({ color: 0xbae6fd });
      const canopy = new THREE.Mesh(canopyGeo, canopyMat);
      canopy.rotation.x = Math.PI / 2;
      canopy.position.y = 3.7;
      scene.add(canopy);
      disposables.push(canopyGeo, canopyMat);

      garageCarSlotRef.current = {
        scene,
        car: null,
        contactTex: procTextures.contactShadow,
        controls,
        keyLight,
        rimLight,
        hemiLight,
        ringMat,
        canopyMat,
      };

      const clock = new THREE.Clock();
      const animateGarage = () => {
        rafId = requestAnimationFrame(animateGarage);
        const dt = Math.min(0.05, clock.getDelta());
        controls?.update();
        if (garageCarSlotRef.current.car) {
          garageCarSlotRef.current.car.update(0, 0.2, false, false, dt, 0);
        }
        renderer.render(scene, camera);
        if (isSoftwareGl && 'fenceSync' in gl) {
          const sync = (gl as WebGL2RenderingContext).fenceSync(
            (gl as WebGL2RenderingContext).SYNC_GPU_COMMANDS_COMPLETE,
            0
          );
          if (sync) {
            (gl as WebGL2RenderingContext).flush();
            (gl as WebGL2RenderingContext).deleteSync(sync);
          }
        }
      };
      animateGarage();
    } else {
      // ================================================================
      // MODE: RACE (3-Lap GP) OR DRIFT (90s Drift Attack)
      // ================================================================
      const isDriftMode = mode === 'DRIFT';
      const track = selectedTrack;
      const trackHalfW = track.trackHalfWidth;

      scene.background = new THREE.Color(track.skyColor);
      scene.fog = new THREE.FogExp2(track.fogColor, track.fogDensity);

      scene.add(
        new THREE.HemisphereLight(
          track.sceneryTheme === 'SNOW' ? 0xe0f2fe : 0x93c5fd,
          track.sceneryTheme === 'SNOW' ? 0x64748b : 0x1e293b,
          track.sceneryTheme === 'SNOW' ? 1.15 : 0.92
        )
      );

      const sunLight = new THREE.DirectionalLight(
        track.sceneryTheme === 'SNOW' ? 0xffffff : 0xfef3c7,
        track.sceneryTheme === 'SNOW' ? 2.35 : 2.25
      );
      sunLight.position.set(110, 140, 80);
      if (!isSoftwareGl) {
        sunLight.castShadow = true;
        sunLight.shadow.mapSize.set(1024, 1024);
        sunLight.shadow.camera.near = 20;
        sunLight.shadow.camera.far = 360;
        const d = 140;
        sunLight.shadow.camera.left = -d;
        sunLight.shadow.camera.right = d;
        sunLight.shadow.camera.top = d;
        sunLight.shadow.camera.bottom = -d;
      }
      scene.add(sunLight);

      if (track.sceneryTheme === 'BAY') {
        const waterGeo = new THREE.PlaneGeometry(1800, 1800);
        const waterMat = new THREE.MeshPhysicalMaterial({
          color: 0x082f49,
          roughness: 0.16,
          metalness: 0.25,
          clearcoat: 0.65,
          clearcoatRoughness: 0.18,
        });
        const waterMesh = new THREE.Mesh(waterGeo, waterMat);
        waterMesh.rotation.x = -Math.PI / 2;
        waterMesh.position.y = -0.18;
        scene.add(waterMesh);
        disposables.push(waterGeo, waterMat);
      } else {
        const groundGeo = new THREE.PlaneGeometry(1600, 1600);
        const groundMat = new THREE.MeshStandardMaterial({
          color: track.groundColor,
          roughness: track.sceneryTheme === 'SNOW' ? 0.82 : 0.96,
          metalness: 0.02,
        });
        const ground = new THREE.Mesh(groundGeo, groundMat);
        ground.rotation.x = -Math.PI / 2;
        ground.position.y = -0.05;
        ground.receiveShadow = true;
        scene.add(ground);
        disposables.push(groundGeo, groundMat);
      }

      const controlPts = track.controlPoints.map(([x, z]) => new THREE.Vector3(x, 0, z));
      const trackCurve = new THREE.CatmullRomCurve3(controlPts, true, 'catmullrom', 0.5);
      const trackPts = trackCurve.getSpacedPoints(TRACK_SAMPLES);
      trackPts.pop();
      const N = trackPts.length;
      const trackTotalLen = trackCurve.getLength();

      const trackTangents: THREE.Vector3[] = [];
      const trackRights: THREE.Vector3[] = [];
      for (let i = 0; i < N; i++) {
        const prev = trackPts[(i - 1 + N) % N];
        const next = trackPts[(i + 1) % N];
        const t = new THREE.Vector3().subVectors(next, prev).normalize();
        const r = new THREE.Vector3(t.z, 0, -t.x).normalize();
        trackTangents.push(t);
        trackRights.push(r);
      }

      if (track.sceneryTheme === 'BAY') {
        const causewayGeo = buildTrackRibbonGeometry(trackPts, trackHalfW + 3.2, -0.04, 1, 60);
        const causewayMat = new THREE.MeshStandardMaterial({
          color: 0x1e293b,
          roughness: 0.85,
          metalness: 0.25,
        });
        const causewayMesh = new THREE.Mesh(causewayGeo, causewayMat);
        causewayMesh.receiveShadow = true;
        scene.add(causewayMesh);
        disposables.push(causewayGeo, causewayMat);
      }

      const asphaltTex = createAsphaltTexture(maxAniso, track.asphaltTint);
      const asphaltGeo = buildTrackRibbonGeometry(trackPts, trackHalfW, 0.01, 1, 75);
      const asphaltMat = new THREE.MeshStandardMaterial({
        map: asphaltTex,
        roughness: track.sceneryTheme === 'SNOW' ? 0.58 : 0.78,
        metalness: track.sceneryTheme === 'SNOW' ? 0.16 : 0.08,
      });
      const asphaltMesh = new THREE.Mesh(asphaltGeo, asphaltMat);
      asphaltMesh.receiveShadow = true;
      scene.add(asphaltMesh);
      disposables.push(asphaltTex, asphaltGeo, asphaltMat);

      const kerbTex = createKerbTexture(track.kerbColorA, track.kerbColorB);
      const kerbMat = new THREE.MeshStandardMaterial({ map: kerbTex, roughness: 0.6 });
      const wallMat = new THREE.MeshStandardMaterial({
        color: track.sceneryTheme === 'SNOW' ? 0x64748b : 0x334155,
        roughness: 0.5,
        metalness: 0.45,
      });
      disposables.push(kerbTex, kerbMat, wallMat);

      ([-1, 1] as const).forEach((sideSign) => {
        const kerbGeo = buildSideStripGeometry(
          trackPts,
          trackHalfW,
          trackHalfW + 1.35,
          sideSign,
          0.02,
          0.06,
          110
        );
        const kerb = new THREE.Mesh(kerbGeo, kerbMat);
        kerb.receiveShadow = true;
        scene.add(kerb);

        const barrierGeo = buildSideStripGeometry(
          trackPts,
          trackHalfW + 1.45,
          trackHalfW + 2.0,
          sideSign,
          0.02,
          0.95,
          60
        );
        const barrier = new THREE.Mesh(barrierGeo, wallMat);
        barrier.castShadow = true;
        scene.add(barrier);
        disposables.push(kerbGeo, barrierGeo);
      });

      const sfPos = trackPts[0];
      const sfTan = trackTangents[0];
      const sfAngle = Math.atan2(sfTan.x, sfTan.z);

      const checkTex = createCheckeredTexture();
      const sfLineGeo = new THREE.PlaneGeometry(trackHalfW * 1.95, 3.6);
      const sfLineMat = new THREE.MeshStandardMaterial({ map: checkTex, roughness: 0.7 });
      const sfLine = new THREE.Mesh(sfLineGeo, sfLineMat);
      sfLine.rotation.x = -Math.PI / 2;
      sfLine.rotation.z = -sfAngle;
      sfLine.position.set(sfPos.x, 0.025, sfPos.z);
      scene.add(sfLine);
      disposables.push(checkTex, sfLineGeo, sfLineMat);

      const gantry = new THREE.Group();
      gantry.position.set(sfPos.x, 0, sfPos.z);
      gantry.rotation.y = sfAngle;
      const pillarMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7, roughness: 0.3 });
      const bannerMat = new THREE.MeshStandardMaterial({
        color: isDriftMode ? 0x0ea5e9 : track.gantryColor,
        emissive: isDriftMode ? 0x0369a1 : track.gantryColor,
        emissiveIntensity: 0.65,
      });
      const pGeo = new THREE.BoxGeometry(0.9, 7.2, 0.9);
      const pL = new THREE.Mesh(pGeo, pillarMat);
      pL.position.set(trackHalfW + 1.2, 3.6, 0);
      const pR = new THREE.Mesh(pGeo, pillarMat);
      pR.position.set(-(trackHalfW + 1.2), 3.6, 0);
      const crossGeo = new THREE.BoxGeometry(trackHalfW * 2 + 3.2, 1.5, 1.1);
      const cross = new THREE.Mesh(crossGeo, bannerMat);
      cross.position.set(0, 6.9, 0);
      gantry.add(pL, pR, cross);
      scene.add(gantry);
      disposables.push(pillarMat, bannerMat, pGeo, crossGeo);

      const poleGeo = new THREE.CylinderGeometry(0.18, 0.25, 11, 8);
      const lampGeo = new THREE.BoxGeometry(1.6, 0.4, 0.7);
      const lampMat = new THREE.MeshBasicMaterial({
        color:
          track.sceneryTheme === 'BAY'
            ? 0x38bdf8
            : track.sceneryTheme === 'MOUNTAIN'
              ? 0xfdba74
              : track.sceneryTheme === 'SNOW'
                ? 0xe0f2fe
                : 0xfef08a,
      });
      disposables.push(poleGeo, lampGeo, lampMat);

      for (let i = 0; i < N; i += 16) {
        const pt = trackPts[i];
        const rt = trackRights[i];
        const pole = new THREE.Mesh(poleGeo, pillarMat);
        pole.position.set(pt.x + rt.x * (trackHalfW + 3.2), 5.5, pt.z + rt.z * (trackHalfW + 3.2));
        scene.add(pole);
        const lamp = new THREE.Mesh(lampGeo, lampMat);
        lamp.position.set(pt.x + rt.x * (trackHalfW + 2.4), 11, pt.z + rt.z * (trackHalfW + 2.4));
        lamp.lookAt(pt.x, 0, pt.z);
        scene.add(lamp);
      }

      const isClearOfTrack = (wx: number, wz: number, minClear: number): boolean => {
        const c2 = minClear * minClear;
        for (let i = 0; i < N; i += 2) {
          const dx = wx - trackPts[i].x;
          const dz = wz - trackPts[i].z;
          if (dx * dx + dz * dz < c2) return false;
        }
        return true;
      };

      // Themed 3D Trackside Scenery (CITY / MOUNTAIN / BAY / SNOW)
      if (track.sceneryTheme === 'CITY') {
        const towerGeo = new THREE.BoxGeometry(14, 1, 14);
        const towerMat = new THREE.MeshStandardMaterial({
          color: 0x1e293b,
          emissive: 0x0f172a,
          roughness: 0.5,
        });
        const winMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
        const beaconGeo = new THREE.BoxGeometry(2.2, 1.2, 2.2);
        disposables.push(towerGeo, towerMat, winMat, beaconGeo);

        for (let b = 0; b < 38; b++) {
          const ang = (b / 38) * Math.PI * 2;
          const dist = 240 + (b % 4) * 35;
          const bx = Math.cos(ang) * dist;
          const bz = Math.sin(ang) * dist;
          const bh = 28 + ((b * 17) % 62);
          const bMesh = new THREE.Mesh(towerGeo, towerMat);
          bMesh.scale.set(1 + (b % 3) * 0.4, bh, 1 + ((b + 1) % 3) * 0.35);
          bMesh.position.set(bx, bh * 0.5, bz);
          scene.add(bMesh);

          const topBeacon = new THREE.Mesh(beaconGeo, b % 2 === 0 ? winMat : lampMat);
          topBeacon.position.set(bx, bh + 0.6, bz);
          scene.add(topBeacon);
        }
      } else if (track.sceneryTheme === 'MOUNTAIN' || track.sceneryTheme === 'SNOW') {
        const isSnow = track.sceneryTheme === 'SNOW';
        const peakGeo = new THREE.ConeGeometry(42, 72, 7);
        const peakMat = new THREE.MeshStandardMaterial({
          color: isSnow ? 0x64748b : 0x263829,
          roughness: 0.92,
        });
        const capGeo = new THREE.ConeGeometry(22, 34, 7);
        const capMat = new THREE.MeshStandardMaterial({
          color: 0xf8fafc,
          roughness: 0.78,
        });
        disposables.push(peakGeo, peakMat, capGeo, capMat);

        for (let m = 0; m < 22; m++) {
          const ang = (m / 22) * Math.PI * 2;
          const dist = 250 + (m % 3) * 42;
          const mx = Math.cos(ang) * dist;
          const mz = Math.sin(ang) * dist;
          const peak = new THREE.Mesh(peakGeo, peakMat);
          const sc = 0.85 + (m % 4) * 0.28;
          peak.scale.set(sc, sc * (0.9 + (m % 3) * 0.25), sc);
          peak.position.set(mx, 32 * sc, mz);
          peak.rotation.y = m * 0.7;
          scene.add(peak);
          if (isSnow) {
            const cap = new THREE.Mesh(capGeo, capMat);
            cap.scale.set(sc, sc * 0.95, sc);
            cap.position.set(mx, 54 * sc, mz);
            cap.rotation.y = m * 0.7;
            scene.add(cap);
          }
        }

        // Instanced mountain pine trees along slopes clear of the road
        const pineGeo = new THREE.ConeGeometry(2.5, 8.2, 6);
        const pineMat = new THREE.MeshStandardMaterial({
          color: isSnow ? 0x1e3a34 : 0x14532d,
          roughness: 0.88,
        });
        const trunkGeo = new THREE.CylinderGeometry(0.35, 0.45, 2.2, 6);
        const trunkMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.9 });
        disposables.push(pineGeo, pineMat, trunkGeo, trunkMat);

        const treeCoords: Array<[number, number, number]> = [];
        for (let i = 0; i < N; i += 3) {
          for (const side of [-1, 1] as const) {
            const d = trackHalfW + 14 + ((i * 7 + (side > 0 ? 5 : 11)) % 22);
            const tx = trackPts[i].x + trackRights[i].x * side * d;
            const tz = trackPts[i].z + trackRights[i].z * side * d;
            if (isClearOfTrack(tx, tz, trackHalfW + 10)) {
              treeCoords.push([tx, tz, 0.8 + ((i * 13) % 7) * 0.08]);
            }
          }
        }
        if (treeCoords.length > 0) {
          const pines = new THREE.InstancedMesh(pineGeo, pineMat, treeCoords.length);
          const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCoords.length);
          const dummy = new THREE.Object3D();
          treeCoords.forEach(([tx, tz, sc], idx) => {
            dummy.position.set(tx, 1.1 * sc, tz);
            dummy.scale.setScalar(sc);
            dummy.updateMatrix();
            trunks.setMatrixAt(idx, dummy.matrix);

            dummy.position.set(tx, 5.4 * sc, tz);
            dummy.updateMatrix();
            pines.setMatrixAt(idx, dummy.matrix);
          });
          pines.instanceMatrix.needsUpdate = true;
          trunks.instanceMatrix.needsUpdate = true;
          scene.add(trunks, pines);
        }
      } else if (track.sceneryTheme === 'BAY') {
        // Illuminated Suspension Bridge Pylons & Harbor Skyline Towers
        const pylonGeo = new THREE.BoxGeometry(2.6, 46, 2.6);
        const pylonMat = new THREE.MeshStandardMaterial({
          color: 0xe2e8f0,
          metalness: 0.5,
          roughness: 0.35,
        });
        const bridgeBeamGeo = new THREE.BoxGeometry(trackHalfW * 2 + 12, 1.6, 2.0);
        const bridgeGlowMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee });
        disposables.push(pylonGeo, pylonMat, bridgeBeamGeo, bridgeGlowMat);

        for (let k = 0; k < 4; k++) {
          const idx = Math.floor(((k + 0.25) / 4) * N) % N;
          const pt = trackPts[idx];
          const rt = trackRights[idx];
          const tn = trackTangents[idx];
          const yaw = Math.atan2(tn.x, tn.z);
          const arch = new THREE.Group();
          arch.position.set(pt.x, 0, pt.z);
          arch.rotation.y = yaw;
          const pLeft = new THREE.Mesh(pylonGeo, pylonMat);
          pLeft.position.set(trackHalfW + 4.8, 22, 0);
          const pRight = new THREE.Mesh(pylonGeo, pylonMat);
          pRight.position.set(-(trackHalfW + 4.8), 22, 0);
          const topBeam = new THREE.Mesh(bridgeBeamGeo, pylonMat);
          topBeam.position.set(0, 38, 0);
          const neonBeam = new THREE.Mesh(bridgeBeamGeo, bridgeGlowMat);
          neonBeam.scale.set(1, 0.35, 0.6);
          neonBeam.position.set(0, 39.2, 0);
          arch.add(pLeft, pRight, topBeam, neonBeam);
          scene.add(arch);
        }

        const portTowerGeo = new THREE.BoxGeometry(16, 1, 16);
        const portTowerMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.55 });
        const beaconGeo = new THREE.BoxGeometry(3, 1.2, 3);
        disposables.push(portTowerGeo, portTowerMat, beaconGeo);

        for (let b = 0; b < 24; b++) {
          const ang = (b / 24) * Math.PI * 2;
          const dist = 265 + (b % 3) * 38;
          const bx = Math.cos(ang) * dist;
          const bz = Math.sin(ang) * dist;
          const bh = 32 + ((b * 19) % 58);
          const tMesh = new THREE.Mesh(portTowerGeo, portTowerMat);
          tMesh.scale.set(1 + (b % 2) * 0.4, bh, 1 + (b % 3) * 0.3);
          tMesh.position.set(bx, bh * 0.5, bz);
          scene.add(tMesh);
          const bLamp = new THREE.Mesh(beaconGeo, b % 2 === 0 ? bridgeGlowMat : lampMat);
          bLamp.position.set(bx, bh + 0.6, bz);
          scene.add(bLamp);
        }
      }

      // Pooled Rear Tire Smoke Particles (zero per-frame allocations!)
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
      for (let i = 0; i < 72; i++) {
        const mat = new THREE.MeshBasicMaterial({
          map: smokeTex,
          transparent: true,
          depthWrite: false,
          opacity: 0,
        });
        const mesh = new THREE.Mesh(smokeGeo, mat);
        mesh.visible = false;
        scene.add(mesh);
        smokePool.push({ mesh, mat, life: 0, maxLife: 0.7, vx: 0, vy: 0, vz: 0 });
      }
      disposables.push(smokeTex, smokeGeo);
      smokePool.forEach((p) => disposables.push(p.mat));

      // Pooled Skid Mark Ring Buffer on Asphalt
      const skidGeo = new THREE.PlaneGeometry(0.32, 0.95);
      const skidMat = new THREE.MeshBasicMaterial({
        color: 0x090b0f,
        transparent: true,
        opacity: 0.52,
        depthWrite: false,
      });
      const skidMeshes: THREE.Mesh[] = [];
      for (let i = 0; i < 200; i++) {
        const m = new THREE.Mesh(skidGeo, skidMat);
        m.rotation.x = -Math.PI / 2;
        m.visible = false;
        scene.add(m);
        skidMeshes.push(m);
      }
      let skidCursor = 0;
      let skidCooldown = 0;
      let smokeCooldown = 0;
      disposables.push(skidGeo, skidMat);

      // Build Player Car (supports either procedural tuned car or custom Blender .GLB import)
      let playerCar = createProceduralCar3D(
        selectedCar,
        selectedTuning,
        procTextures.contactShadow
      );
      scene.add(playerCar.root);

      let raceSceneDisposed = false;
      if (blenderCarRef.current) {
        const bundle = blenderCarRef.current;
        loadBlenderCarGLB(
          bundle.buffer.slice(0),
          bundle.rotateTurns,
          procTextures.contactShadow
        )
          .then((customBuilt) => {
            if (raceSceneDisposed) {
              customBuilt.dispose();
              return;
            }
            scene.remove(playerCar.root);
            playerCar.dispose();
            playerCar = customBuilt;
            scene.add(playerCar.root);
          })
          .catch(() => {
            // Keep procedural car fallback if GLB fails during race load
          });
      }

      // AI Rivals (Active in RACE mode; hidden/none in solo DRIFT mode)
      const rivalSpecs = isDriftMode
        ? []
          : [
            RACING_CARS.find((c) => c.id === 'CAR_NISSAN_R34') || RACING_CARS[1],
            RACING_CARS.find((c) => c.id === 'CAR_CIVIC_TYPE_R') || RACING_CARS[2],
            RACING_CARS.find((c) => c.id === 'CAR_LAMBO_SVJ') || RACING_CARS[9],
          ].map((spec, idx) => {
            const rivalTuning: CarTuningConfig = {
              paintColor: idx === 0 ? '#1d4ed8' : idx === 1 ? '#f8fafc' : '#facc15',
              livery: idx === 1 ? 'TYPE_R_CHAMPION' : 'RACING_STRIPES',
              spoiler: idx === 2 ? 'TWIN_CARBON' : 'GT_WING',
              frontAero: 'LIP_SPLITTER',
              exhaust: idx === 1 ? 'CENTER_TRIPLE' : 'QUAD_TITANIUM',
              hoodStyle: 'VENTED_CARBON',
              rollCage: true,
              roofScoop: idx === 1,
              rimStyle: idx === 0 ? 'GOLD' : idx === 1 ? 'RACING_RED' : 'CARBON',
              rimDesign: idx === 0 ? 'MULTI_6' : 'STAR_5',
              stance: 'LOWERED',
              headlightTint: 'XENON_WHITE',
              underglowColor: idx === 0 ? '#22d3ee' : 'NONE',
              bodykit: 'WIDEBODY',
              engineLevel: 2 + idx,
              turboLevel: 2,
              tiresLevel: 2,
              nitroLevel: 2,
              driftKitLevel: 2,
              weightLevel: 2,
            };
            const built = createProceduralCar3D(spec, rivalTuning, procTextures.contactShadow);
            scene.add(built.root);
            return {
              built,
              sProgress: (N - 3 - idx * 2) / N,
              lap: 1,
              laneOffset: idx === 0 ? -3.6 : idx === 1 ? 3.6 : -1.4,
              baseSpeedUnits: 48 + idx * 4.5,
              totalProgress: -(0.02 + idx * 0.015),
            };
          });

      // Player 2D Drift + Momentum Physics State
      const startBackIdx = (N - 2) % N;
      const startPt = trackPts[startBackIdx];
      const startTan = trackTangents[startBackIdx];
      const startRight = trackRights[startBackIdx];

      const phys = {
        pos: new THREE.Vector3(
          startPt.x + startRight.x * (isDriftMode ? 0 : 2.5),
          0,
          startPt.z + startRight.z * (isDriftMode ? 0 : 2.5)
        ),
        yaw: Math.atan2(startTan.x, startTan.z),
        velX: 0,
        velZ: 0,
        steerVisual: 0,
        nitro: 100,
        lap: 1,
        passedMidCheckpoint: false,
        lastTrackIdx: startBackIdx,
        raceElapsed: 0,
        driftTimeLeft: DRIFT_SESSION_SEC,
        countdownTimer: 2.1,
        finished: false,
        rewardGranted: false,
        liveDriftPts: 0,
        driftMultiplier: 1,
        driftGraceTimer: 0,
        totalDriftScore: 0,
        camPos: new THREE.Vector3(
          startPt.x - startTan.x * 8,
          3.4,
          startPt.z - startTan.z * 8
        ),
        camLook: new THREE.Vector3(startPt.x, 1.0, startPt.z),
      };

      const maxPhysicsSpeed = 43 + (selectedCarStats.topSpeedKmh - 240) * 0.16;
      const accelUnits = 16 + selectedCarStats.accelScore * 2.0;
      const steerRateBase = 1.7 + selectedCarStats.handlingScore * 0.11;
      const driftAngleBoost = 1 + (selectedCarStats.driftScore - 7) * 0.11;
      const nitroCapacityDrain = Math.max(13, 27 - selectedCarStats.nitroScore * 1.2);

      const findNearestTrackIndex = (x: number, z: number, hintIdx: number): number => {
        let bestIdx = hintIdx;
        let bestDistSq = Infinity;
        for (let offset = -18; offset <= 18; offset++) {
          const idx = (hintIdx + offset + N) % N;
          const p = trackPts[idx];
          const dx = x - p.x;
          const dz = z - p.z;
          const d2 = dx * dx + dz * dz;
          if (d2 < bestDistSq) {
            bestDistSq = d2;
            bestIdx = idx;
          }
        }
        if (bestDistSq > 900) {
          for (let idx = 0; idx < N; idx++) {
            const p = trackPts[idx];
            const dx = x - p.x;
            const dz = z - p.z;
            const d2 = dx * dx + dz * dz;
            if (d2 < bestDistSq) {
              bestDistSq = d2;
              bestIdx = idx;
            }
          }
        }
        return bestIdx;
      };

      const spawnRearTireSmoke = (wx: number, wz: number, yawAngle: number) => {
        const slot = smokePool.find((p) => p.life <= 0);
        if (!slot) return;
        slot.life = 0.65;
        slot.maxLife = 0.65;
        slot.mesh.visible = true;
        slot.mesh.position.set(wx + (Math.random() - 0.5) * 0.25, 0.28, wz + (Math.random() - 0.5) * 0.25);
        slot.mesh.scale.setScalar(0.75);
        slot.vx = -Math.sin(yawAngle) * 1.4 + (Math.random() - 0.5) * 1.5;
        slot.vy = 1.25 + Math.random() * 0.9;
        slot.vz = -Math.cos(yawAngle) * 1.4 + (Math.random() - 0.5) * 1.5;
        slot.mat.opacity = 0.58;
      };

      const clock = new THREE.Clock();
      let hudSyncAccum = 0;

      const animateLoop = () => {
        rafId = requestAnimationFrame(animateLoop);
        const dt = Math.min(0.05, clock.getDelta());
        const inp = inputRef.current;

        let countdownLabel: string | null = null;
        if (phys.countdownTimer > 0) {
          phys.countdownTimer -= dt;
          if (phys.countdownTimer > 1.4) countdownLabel = '3';
          else if (phys.countdownTimer > 0.7) countdownLabel = '2';
          else if (phys.countdownTimer > 0) countdownLabel = '1';
        } else if (!phys.finished) {
          phys.raceElapsed += dt;
          if (isDriftMode) {
            phys.driftTimeLeft = Math.max(0, phys.driftTimeLeft - dt);
            if (phys.driftTimeLeft <= 0) {
              phys.finished = true;
              phys.totalDriftScore += Math.round(phys.liveDriftPts * phys.driftMultiplier);
              phys.liveDriftPts = 0;
              conanAudio.playEpiphany();
            }
          }
          if (phys.raceElapsed < 0.8) countdownLabel = isDriftMode ? 'DRIFT!' : 'CHẠY!';
        }

        const canDrive = phys.countdownTimer <= 0 && !phys.finished;

        if (inp.resetRequested) {
          inp.resetRequested = false;
          const rp = trackPts[phys.lastTrackIdx];
          const rt = trackTangents[phys.lastTrackIdx];
          phys.pos.set(rp.x, 0, rp.z);
          phys.yaw = Math.atan2(rt.x, rt.z);
          phys.velX = 0;
          phys.velZ = 0;
        }

        const fwdX = Math.sin(phys.yaw);
        const fwdZ = Math.cos(phys.yaw);
        const rightX = Math.cos(phys.yaw);
        const rightZ = -Math.sin(phys.yaw);

        // Project world velocity onto car's local forward and lateral axes
        let fwdSpeed = phys.velX * fwdX + phys.velZ * fwdZ;
        let latSpeed = phys.velX * rightX + phys.velZ * rightZ;

        const usingNitro =
          canDrive && inp.nitro && phys.nitro > 2 && (inp.throttle || fwdSpeed > 4);
        if (usingNitro) {
          phys.nitro = Math.max(0, phys.nitro - nitroCapacityDrain * dt);
        }

        const effectiveMaxSpeed = usingNitro ? maxPhysicsSpeed * 1.24 : maxPhysicsSpeed;
        const effectiveAccel = usingNitro ? accelUnits * 1.55 : accelUnits;

        if (canDrive && inp.throttle) {
          fwdSpeed += effectiveAccel * dt;
        } else if (canDrive && inp.brake) {
          if (fwdSpeed > 1.5) fwdSpeed -= 44 * dt;
          else fwdSpeed -= 17 * dt;
        } else {
          fwdSpeed = THREE.MathUtils.damp(fwdSpeed, 0, 1.2, dt);
        }
        fwdSpeed = Math.max(-14, Math.min(effectiveMaxSpeed, fwdSpeed));

        // Drift & Steering Physics (supports keyboard OR rotary SteeringWheelControl)
        const keySteer = (inp.left ? 1 : 0) - (inp.right ? 1 : 0);
        const rawSteer = Math.abs(inp.wheelSteer) > 0.02 ? inp.wheelSteer : keySteer;
        const steerInput = canDrive ? THREE.MathUtils.clamp(rawSteer, -1, 1) : 0;
        phys.steerVisual = THREE.MathUtils.damp(phys.steerVisual, steerInput * 0.44, 12, dt);

        const totalSpeed = Math.hypot(fwdSpeed, latSpeed);
        const wantsDrift = canDrive && inp.drift && totalSpeed > 9;

        if (totalSpeed > 0.4) {
          const speedFactor = Math.min(1, totalSpeed / 12);
          const dirSign = fwdSpeed >= 0 ? 1 : -1;
          const highSpeedEase = 1 - Math.min(0.4, totalSpeed / (maxPhysicsSpeed * 1.85));
          const yawGain = wantsDrift ? 1.38 * driftAngleBoost : 1.0;
          phys.yaw +=
            steerInput * steerRateBase * yawGain * speedFactor * highSpeedEase * dirSign * dt;
        }

        // Recompute local axes after yaw step to retain real momentum -> produces authentic slip angle!
        const nFwdX = Math.sin(phys.yaw);
        const nFwdZ = Math.cos(phys.yaw);
        const nRightX = Math.cos(phys.yaw);
        const nRightZ = -Math.sin(phys.yaw);

        // Convert updated local speeds back to world velocity, then apply lateral tire grip
        const prevWorldVx = fwdSpeed * fwdX + latSpeed * rightX;
        const prevWorldVz = fwdSpeed * fwdZ + latSpeed * rightZ;

        let newFwd = prevWorldVx * nFwdX + prevWorldVz * nFwdZ;
        let newLat = prevWorldVx * nRightX + prevWorldVz * nRightZ;

        // Lateral tire grip scaled by active track surface (e.g. Snow = slippier, Bay = grippier)
        const baseGrip = wantsDrift
          ? 1.55 + selectedCarStats.driftScore * 0.1
          : 7.4 + selectedCarStats.handlingScore * 0.35;
        const lateralGrip = baseGrip * track.gripMultiplier;
        newLat = THREE.MathUtils.damp(newLat, 0, lateralGrip, dt);

        // Kick out tail cleanly when initiating drift with steering
        if (wantsDrift && Math.abs(steerInput) > 0.1) {
          newLat -= steerInput * 11.5 * dt;
        }

        // Prevent uncontrollable spin-outs by clamping max lateral slip ratio
        const maxAllowedLat = Math.max(4, Math.abs(newFwd) * 0.85);
        newLat = THREE.MathUtils.clamp(newLat, -maxAllowedLat, maxAllowedLat);

        phys.velX = newFwd * nFwdX + newLat * nRightX;
        phys.velZ = newFwd * nFwdZ + newLat * nRightZ;

        phys.pos.x += phys.velX * dt;
        phys.pos.z += phys.velZ * dt;

        // Calculate Slip Angle for visual counter-steering, smoke, skidmarks, and drift points
        const slipAngleRad =
          totalSpeed > 5 ? Math.atan2(newLat, Math.max(3, Math.abs(newFwd))) : 0;
        const slipAngleDeg = Math.round(Math.abs(THREE.MathUtils.radToDeg(slipAngleRad)));
        const isDriftingNow = canDrive && totalSpeed > 11 && (slipAngleDeg >= 10 || wantsDrift);

        // Drift Scoring & Nitro Recharge
        if (isDriftingNow) {
          phys.driftGraceTimer = 0.85;
          const ptsGain = (slipAngleDeg * 2.4 + totalSpeed * 1.4) * dt * (0.8 + selectedCarStats.driftScore * 0.08);
          phys.liveDriftPts += ptsGain;
          phys.driftMultiplier = Math.min(5, 1 + Math.floor(phys.liveDriftPts / 650));
          // Drifting recharges Nitro!
          phys.nitro = Math.min(100, phys.nitro + 14 * dt);

          // Spawn rear tire smoke & asphalt skid marks
          smokeCooldown -= dt;
          skidCooldown -= dt;
          const cosY = Math.cos(phys.yaw);
          const sinY = Math.sin(phys.yaw);
          [-playerCar.rearTrackHalfW, playerCar.rearTrackHalfW].forEach((lx) => {
            const wx = phys.pos.x + lx * cosY + playerCar.rearAxleZ * sinY;
            const wz = phys.pos.z - lx * sinY + playerCar.rearAxleZ * cosY;
            if (smokeCooldown <= 0) {
              spawnRearTireSmoke(wx, wz, phys.yaw);
            }
            if (skidCooldown <= 0) {
              const skid = skidMeshes[skidCursor];
              skidCursor = (skidCursor + 1) % skidMeshes.length;
              skid.position.set(wx, 0.024, wz);
              skid.rotation.z = -Math.atan2(phys.velX, phys.velZ);
              skid.visible = true;
            }
          });
          if (smokeCooldown <= 0) smokeCooldown = 0.045;
          if (skidCooldown <= 0) skidCooldown = 0.032;
        } else if (phys.liveDriftPts > 0) {
          phys.driftGraceTimer -= dt;
          if (phys.driftGraceTimer <= 0) {
            phys.totalDriftScore += Math.round(phys.liveDriftPts * phys.driftMultiplier);
            phys.liveDriftPts = 0;
            phys.driftMultiplier = 1;
          }
        }

        if (!usingNitro && !isDriftingNow) {
          phys.nitro = Math.min(100, phys.nitro + 6.5 * dt);
        }

        // Update pooled smoke puffs
        for (const p of smokePool) {
          if (p.life > 0) {
            p.life -= dt;
            if (p.life <= 0) {
              p.mesh.visible = false;
            } else {
              p.mesh.position.x += p.vx * dt;
              p.mesh.position.y += p.vy * dt;
              p.mesh.position.z += p.vz * dt;
              const t = 1 - p.life / p.maxLife;
              p.mesh.scale.setScalar(0.8 + t * 2.1);
              p.mat.opacity = 0.55 * (1 - t);
              p.mesh.lookAt(camera.position);
            }
          }
        }

        // Track containment & lap progression
        const nearestIdx = findNearestTrackIndex(phys.pos.x, phys.pos.z, phys.lastTrackIdx);
        const cp = trackPts[nearestIdx];
        const rt = trackRights[nearestIdx];
        const tn = trackTangents[nearestIdx];

        const relX = phys.pos.x - cp.x;
        const relZ = phys.pos.z - cp.z;
        const lateralDist = relX * rt.x + relZ * rt.z;
        const maxLateral = trackHalfW - 0.65;
        if (Math.abs(lateralDist) > maxLateral) {
          const clampedLat = Math.sign(lateralDist) * maxLateral;
          const corr = clampedLat - lateralDist;
          phys.pos.x += rt.x * corr;
          phys.pos.z += rt.z * corr;
          phys.velX *= 0.92;
          phys.velZ *= 0.92;
          const trackYaw = Math.atan2(tn.x, tn.z);
          let yawDiff = ((trackYaw - phys.yaw + Math.PI) % (Math.PI * 2)) - Math.PI;
          if (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
          phys.yaw += yawDiff * 0.14;
        }

        if (!isDriftMode) {
          if (nearestIdx > N * 0.38 && nearestIdx < N * 0.72) {
            phys.passedMidCheckpoint = true;
          }
          if (phys.lastTrackIdx > N * 0.85 && nearestIdx < N * 0.15 && phys.passedMidCheckpoint) {
            phys.passedMidCheckpoint = false;
            if (phys.lap < TOTAL_LAPS) {
              phys.lap += 1;
              conanAudio.playClueFound();
            } else if (!phys.finished) {
              phys.finished = true;
              phys.totalDriftScore += Math.round(phys.liveDriftPts * phys.driftMultiplier);
              phys.liveDriftPts = 0;
              conanAudio.playEpiphany();
            }
          }
        }
        phys.lastTrackIdx = nearestIdx;

        // Update Player Car 3D Transform, Wheels, Counter-Steer & Nitro Flames
        playerCar.root.position.set(phys.pos.x, 0, phys.pos.z);
        playerCar.root.rotation.y = phys.yaw;
        playerCar.update(
          newFwd,
          phys.steerVisual,
          usingNitro,
          canDrive && (inp.brake || inp.drift) && totalSpeed > 2,
          dt,
          slipAngleRad
        );

        // Update AI Rivals in RACE mode
        const playerFrac = phys.lap - 1 + nearestIdx / N;
        let playerRank = 1;

        for (let r = 0; r < rivalSpecs.length; r++) {
          const rv = rivalSpecs[r];
          if (phys.countdownTimer <= 0) {
            const paceOsc = 1 + 0.08 * Math.sin(phys.raceElapsed * 0.7 + r * 2.1);
            const deltaFrac = (rv.baseSpeedUnits * paceOsc * dt) / trackTotalLen;
            rv.sProgress += deltaFrac;
            rv.totalProgress += deltaFrac;
            if (rv.sProgress >= 1) {
              rv.sProgress -= 1;
              rv.lap += 1;
            }
          }
          const idxFloat = (((rv.sProgress % 1) + 1) % 1) * N;
          const i0 = Math.floor(idxFloat) % N;
          const i1 = (i0 + 1) % N;
          const alpha = idxFloat - Math.floor(idxFloat);

          const p0 = trackPts[i0];
          const p1 = trackPts[i1];
          const r0 = trackRights[i0];
          const t0 = trackTangents[i0];

          const rx = THREE.MathUtils.lerp(p0.x, p1.x, alpha) + r0.x * rv.laneOffset;
          const rz = THREE.MathUtils.lerp(p0.z, p1.z, alpha) + r0.z * rv.laneOffset;
          const ryaw = Math.atan2(t0.x, t0.z);

          rv.built.root.position.set(rx, 0, rz);
          rv.built.root.rotation.y = ryaw;
          rv.built.update(
            phys.countdownTimer <= 0 ? rv.baseSpeedUnits : 0,
            0,
            phys.countdownTimer <= 0 && r === 2 && Math.sin(phys.raceElapsed * 1.5) > 0.6,
            false,
            dt,
            0
          );

          if (rv.totalProgress > playerFrac) playerRank += 1;
        }

        // Camera update (follows slight blend of car yaw & velocity vector for dynamic drift framing!)
        const velYaw = totalSpeed > 6 ? Math.atan2(phys.velX, phys.velZ) : phys.yaw;
        let camDiff = ((velYaw - phys.yaw + Math.PI) % (Math.PI * 2)) - Math.PI;
        if (camDiff < -Math.PI) camDiff += Math.PI * 2;
        const camYaw = phys.yaw + camDiff * 0.45;
        const camFwdX = Math.sin(camYaw);
        const camFwdZ = Math.cos(camYaw);

        if (isFirstPersonRef.current) {
          const hoodWorld = playerCar.hoodCamOffset
            .clone()
            .applyAxisAngle(new THREE.Vector3(0, 1, 0), phys.yaw)
            .add(phys.pos);
          camera.position.copy(hoodWorld);
          camera.lookAt(phys.pos.x + nFwdX * 28, 1.05, phys.pos.z + nFwdZ * 28);
        } else {
          const desiredDist = usingNitro ? 7.6 : 6.7;
          const desiredCam = new THREE.Vector3(
            phys.pos.x - camFwdX * desiredDist,
            2.75 + (usingNitro ? 0.18 : 0),
            phys.pos.z - camFwdZ * desiredDist
          );
          const desiredLook = new THREE.Vector3(
            phys.pos.x + camFwdX * 6.5,
            1.1,
            phys.pos.z + camFwdZ * 6.5
          );
          phys.camPos.lerp(desiredCam, Math.min(1, dt * 8.5));
          phys.camLook.lerp(desiredLook, Math.min(1, dt * 11));
          camera.position.copy(phys.camPos);
          camera.lookAt(phys.camLook);
        }

        const targetFov = isFirstPersonRef.current
          ? usingNitro
            ? 74
            : 66
          : usingNitro
            ? 67
            : 58;
        if (Math.abs(camera.fov - targetFov) > 0.1) {
          camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 7, dt);
          camera.updateProjectionMatrix();
        }

        // Grant rewards upon finish
        let reward = 0;
        if (phys.finished && !phys.rewardGranted) {
          phys.rewardGranted = true;
          if (isDriftMode) {
            reward = Math.min(140, Math.max(20, Math.round(phys.totalDriftScore / 180)));
          } else {
            const rankBonus = playerRank === 1 ? 80 : playerRank === 2 ? 50 : playerRank === 3 ? 35 : 20;
            const driftBonus = Math.min(40, Math.round(phys.totalDriftScore / 300));
            reward = rankBonus + driftBonus;
          }
          onEarnCoins(reward);
          setGarageState((prev) => ({
            ...prev,
            racesWon: prev.racesWon + (!isDriftMode && playerRank === 1 ? 1 : 0),
            bestLapSeconds:
              !isDriftMode &&
              (prev.bestLapSeconds === null || phys.raceElapsed < prev.bestLapSeconds)
                ? Number(phys.raceElapsed.toFixed(2))
                : prev.bestLapSeconds,
            bestDriftScore: Math.max(prev.bestDriftScore, phys.totalDriftScore),
          }));
        }

        hudSyncAccum += dt;
        if (hudSyncAccum >= 0.06 || phys.finished) {
          hudSyncAccum = 0;
          const displayKmh = Math.round(
            (totalSpeed / maxPhysicsSpeed) * selectedCarStats.topSpeedKmh
          );
          setHud((prev) => ({
            speedKmh: displayKmh,
            nitroPct: Math.round(phys.nitro),
            lap: phys.lap,
            totalLaps: TOTAL_LAPS,
            rank: phys.finished ? prev.finalRank : playerRank,
            totalRacers: isDriftMode ? 1 : 4,
            elapsedSec: phys.raceElapsed,
            driftTimeLeftSec: phys.driftTimeLeft,
            countdownText: countdownLabel,
            finished: phys.finished,
            finalRank: phys.finished && !prev.finished ? playerRank : prev.finalRank,
            rewardCoins: phys.finished && reward > 0 ? reward : prev.rewardCoins,
            isDrifting: isDriftingNow,
            slipAngleDeg,
            liveDriftPts: Math.round(phys.liveDriftPts),
            driftMultiplier: phys.driftMultiplier,
            totalDriftScore: phys.totalDriftScore,
            steerVisual: steerInput,
          }));
        }

        renderer.render(scene, camera);
        if (isSoftwareGl && 'fenceSync' in gl) {
          const sync = (gl as WebGL2RenderingContext).fenceSync(
            (gl as WebGL2RenderingContext).SYNC_GPU_COMMANDS_COMPLETE,
            0
          );
          if (sync) {
            (gl as WebGL2RenderingContext).flush();
            (gl as WebGL2RenderingContext).deleteSync(sync);
          }
        }
      };

      animateLoop();

      disposables.push({
        dispose: () => {
          raceSceneDisposed = true;
          playerCar.dispose();
          rivalSpecs.forEach((r) => r.built.dispose());
        },
      });
    }

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 960;
      const h = container.clientHeight || 540;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);
    const ro = new ResizeObserver(handleResize);
    ro.observe(container);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      ro.disconnect();
      controls?.dispose();
      if (garageCarSlotRef.current.car) {
        garageCarSlotRef.current.car.dispose();
        garageCarSlotRef.current.car = null;
      }
      garageCarSlotRef.current.scene = null;
      garageCarSlotRef.current.controls = null;
      garageCarSlotRef.current.keyLight = null;
      garageCarSlotRef.current.rimLight = null;
      garageCarSlotRef.current.hemiLight = null;
      garageCarSlotRef.current.ringMat = null;
      garageCarSlotRef.current.canopyMat = null;
      disposables.forEach((d) => d.dispose());
      procTextures.disposeAll();
      envTex.dispose();
      pmrem.dispose();
      renderer.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, raceRunId, selectedTrack.id]);

  // Live Garage Car Builder (procedural OR custom imported Blender .GLB)
  useEffect(() => {
    if (mode !== 'GARAGE') return;
    const slot = garageCarSlotRef.current;
    if (!slot.scene) return;
    let cancelled = false;

    const mountCar = (built: BuiltCar3D) => {
      if (cancelled || !slot.scene) {
        built.dispose();
        return;
      }
      if (slot.car) {
        slot.scene.remove(slot.car.root);
        slot.car.dispose();
        slot.car = null;
      }
      built.root.position.set(0, 0.08, 0);
      applyViewportShading(built.root, viewportShadingRef.current);
      slot.scene.add(built.root);
      slot.car = built;
    };

    if (blenderCar) {
      loadBlenderCarGLB(
        blenderCar.buffer.slice(0),
        blenderCar.rotateTurns,
        slot.contactTex || undefined
      )
        .then(mountCar)
        .catch(() => {
          showToast('Không thể đọc file .GLB/.GLTF này! Hãy xuất từ Blender (không nén Draco).');
          setBlenderCar(null);
        });
    } else {
      mountCar(
        createProceduralCar3D(selectedCar, selectedTuning, slot.contactTex || undefined)
      );
    }

    return () => {
      cancelled = true;
    };
  }, [mode, selectedCar, selectedTuning, blenderCar]);

  // Blender Viewport Shading Mode (PBR / Wireframe / Clay)
  useEffect(() => {
    if (mode !== 'GARAGE') return;
    const car = garageCarSlotRef.current.car;
    if (car) applyViewportShading(car.root, viewportShading);
  }, [mode, viewportShading]);

  // Blender 3-Point Studio Lighting & Turntable Rotation
  useEffect(() => {
    if (mode !== 'GARAGE') return;
    const slot = garageCarSlotRef.current;
    if (slot.controls) {
      slot.controls.autoRotate = autoRotate;
    }
    if (!slot.scene || !slot.keyLight || !slot.rimLight || !slot.hemiLight) return;

    if (studioLighting === 'STUDIO') {
      slot.scene.background = new THREE.Color(0x090d16);
      if (slot.scene.fog instanceof THREE.FogExp2) slot.scene.fog.color.setHex(0x090d16);
      slot.keyLight.color.setHex(0xfffbeb);
      slot.keyLight.intensity = 2.35;
      slot.rimLight.color.setHex(0x38bdf8);
      slot.rimLight.intensity = 1.45;
      slot.hemiLight.color.setHex(0xcbd5e1);
      slot.ringMat?.color.setHex(0xef4444);
      slot.canopyMat?.color.setHex(0xbae6fd);
    } else if (studioLighting === 'TOKYO') {
      slot.scene.background = new THREE.Color(0x1b0d1f);
      if (slot.scene.fog instanceof THREE.FogExp2) slot.scene.fog.color.setHex(0x1b0d1f);
      slot.keyLight.color.setHex(0xfb923c);
      slot.keyLight.intensity = 2.6;
      slot.rimLight.color.setHex(0xa855f7);
      slot.rimLight.intensity = 1.85;
      slot.hemiLight.color.setHex(0xfde68a);
      slot.ringMat?.color.setHex(0xf97316);
      slot.canopyMat?.color.setHex(0xfdba74);
    } else {
      slot.scene.background = new THREE.Color(0x03131b);
      if (slot.scene.fog instanceof THREE.FogExp2) slot.scene.fog.color.setHex(0x03131b);
      slot.keyLight.color.setHex(0x67e8f9);
      slot.keyLight.intensity = 2.4;
      slot.rimLight.color.setHex(0xf43f5e);
      slot.rimLight.intensity = 2.0;
      slot.hemiLight.color.setHex(0x38bdf8);
      slot.ringMat?.color.setHex(0x22d3ee);
      slot.canopyMat?.color.setHex(0x22d3ee);
    }
  }, [mode, studioLighting, autoRotate]);

  const handleImportGlbFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const buffer = await file.arrayBuffer();
      setBlenderCar({
        name: file.name,
        buffer,
        rotateTurns: 0,
      });
      conanAudio.playEpiphany();
      showToast(`Đã nạp mô hình Blender "${file.name}" vào Three.js!`);
    } catch {
      showToast('Không đọc được tệp mô hình Blender!');
    }
  };

  const handleExportGlbForBlender = async () => {
    const car = garageCarSlotRef.current.car;
    if (!car || isExportingGlb) return;
    setIsExportingGlb(true);
    try {
      await exportCarToBlenderGLB(car.root, blenderCar ? blenderCar.name.replace(/\.(glb|gltf)$/i, '') : selectedCar.name);
      // Re-apply current viewport shading if user was in Wireframe/Clay before export
      applyViewportShading(car.root, viewportShading);
      conanAudio.playEpiphany();
      showToast('Đã xuất tệp .GLB! Mở trực tiếp trong Blender (Import glTF 2.0).');
    } catch {
      showToast('Xuất .GLB thất bại, vui lòng thử lại.');
    } finally {
      setIsExportingGlb(false);
    }
  };

  // Garage Actions
  const handleSelectOrBuyCar = (car: CarSpec) => {
    const isUnlocked = garageState.unlockedCarIds.includes(car.id);
    if (isUnlocked) {
      setGarageState((prev) => ({ ...prev, selectedCarId: car.id }));
      conanAudio.playClueFound();
      return;
    }
    if (conanCoins < car.price) {
      showToast(`Cần ${car.price} Xu Conan để mở khóa ${car.name}!`);
      return;
    }
    if (onSpendCoins(car.price)) {
      setGarageState((prev) => ({
        ...prev,
        selectedCarId: car.id,
        unlockedCarIds: [...prev.unlockedCarIds, car.id],
      }));
      conanAudio.playEpiphany();
      showToast(`Đã tậu siêu xe ${car.name}!`);
    }
  };

  const updateSelectedCarTuning = (patch: Partial<CarTuningConfig>) => {
    setGarageState((prev) => ({
      ...prev,
      tuningByCar: {
        ...prev.tuningByCar,
        [selectedCar.id]: {
          ...prev.tuningByCar[selectedCar.id],
          ...patch,
        },
      },
    }));
  };

  function buyOrEquipMod<T extends string>(
    ownedList: T[],
    id: T,
    cost: number,
    ownedKey: keyof OwnedModsMap[string],
    tuningKey: keyof CarTuningConfig,
    label: string
  ) {
    if (ownedList.includes(id) || cost === 0) {
      updateSelectedCarTuning({ [tuningKey]: id } as Partial<CarTuningConfig>);
      conanAudio.playClueFound();
      return;
    }
    if (!onSpendCoins(cost)) {
      showToast(`Cần ${cost} Xu Conan để độ ${label}!`);
      return;
    }
    setOwnedMods((prev) => ({
      ...prev,
      [selectedCar.id]: {
        ...currentOwned,
        [ownedKey]: [...ownedList, id],
      },
    }));
    updateSelectedCarTuning({ [tuningKey]: id } as Partial<CarTuningConfig>);
    conanAudio.playEpiphany();
  }

  const handleToggleWidebody = (style: BodyStyle) => {
    if (style === 'STOCK' || currentOwned.widebody) {
      updateSelectedCarTuning({ bodykit: style });
      conanAudio.playClueFound();
      return;
    }
    const cost = 30;
    if (!onSpendCoins(cost)) {
      showToast(`Cần ${cost} Xu Conan để độ Widebody Kit!`);
      return;
    }
    setOwnedMods((prev) => ({
      ...prev,
      [selectedCar.id]: { ...currentOwned, widebody: true },
    }));
    updateSelectedCarTuning({ bodykit: 'WIDEBODY' });
    conanAudio.playEpiphany();
    showToast('Đã độ bộ Widebody thân rộng cực chiến!');
  };

  const handleToggleRollCage = () => {
    if (selectedTuning.rollCage) {
      updateSelectedCarTuning({ rollCage: false });
      conanAudio.playClueFound();
      return;
    }
    if (!currentOwned.rollCage) {
      if (!onSpendCoins(25)) {
        showToast('Cần 25 Xu Conan để lắp Khung Chống Lật Roll Cage!');
        return;
      }
      setOwnedMods((prev) => ({
        ...prev,
        [selectedCar.id]: { ...currentOwned, rollCage: true },
      }));
    }
    updateSelectedCarTuning({ rollCage: true });
    conanAudio.playEpiphany();
  };

  const handleToggleRoofScoop = () => {
    if (selectedTuning.roofScoop) {
      updateSelectedCarTuning({ roofScoop: false });
      conanAudio.playClueFound();
      return;
    }
    if (!currentOwned.roofScoop) {
      if (!onSpendCoins(20)) {
        showToast('Cần 20 Xu Conan để lắp Hốc Gió Nóc Roof Scoop!');
        return;
      }
      setOwnedMods((prev) => ({
        ...prev,
        [selectedCar.id]: { ...currentOwned, roofScoop: true },
      }));
    }
    updateSelectedCarTuning({ roofScoop: true });
    conanAudio.playEpiphany();
  };

  const handleApplyPreset = (preset: TuningBuildPreset) => {
    const alreadyOwned =
      preset.bundleCost === 0 || currentOwned.presetsApplied.includes(preset.id);
    if (!alreadyOwned) {
      if (!onSpendCoins(preset.bundleCost)) {
        showToast(`Cần ${preset.bundleCost} Xu Conan để áp dụng ${preset.name}!`);
        return;
      }
      const p = preset.tuningPatch;
      setOwnedMods((prev) => ({
        ...prev,
        [selectedCar.id]: {
          ...currentOwned,
          presetsApplied: [...currentOwned.presetsApplied, preset.id],
          spoilers:
            p.spoiler && !currentOwned.spoilers.includes(p.spoiler)
              ? [...currentOwned.spoilers, p.spoiler]
              : currentOwned.spoilers,
          rims:
            p.rimStyle && !currentOwned.rims.includes(p.rimStyle)
              ? [...currentOwned.rims, p.rimStyle]
              : currentOwned.rims,
          rimDesigns:
            p.rimDesign && !currentOwned.rimDesigns.includes(p.rimDesign)
              ? [...currentOwned.rimDesigns, p.rimDesign]
              : currentOwned.rimDesigns,
          underglows:
            p.underglowColor && !currentOwned.underglows.includes(p.underglowColor)
              ? [...currentOwned.underglows, p.underglowColor]
              : currentOwned.underglows,
          liveries:
            p.livery && !currentOwned.liveries.includes(p.livery)
              ? [...currentOwned.liveries, p.livery]
              : currentOwned.liveries,
          frontAeros:
            p.frontAero && !currentOwned.frontAeros.includes(p.frontAero)
              ? [...currentOwned.frontAeros, p.frontAero]
              : currentOwned.frontAeros,
          exhausts:
            p.exhaust && !currentOwned.exhausts.includes(p.exhaust)
              ? [...currentOwned.exhausts, p.exhaust]
              : currentOwned.exhausts,
          hoods:
            p.hoodStyle && !currentOwned.hoods.includes(p.hoodStyle)
              ? [...currentOwned.hoods, p.hoodStyle]
              : currentOwned.hoods,
          stances:
            p.stance && !currentOwned.stances.includes(p.stance)
              ? [...currentOwned.stances, p.stance]
              : currentOwned.stances,
          headlights:
            p.headlightTint && !currentOwned.headlights.includes(p.headlightTint)
              ? [...currentOwned.headlights, p.headlightTint]
              : currentOwned.headlights,
          widebody: currentOwned.widebody || p.bodykit === 'WIDEBODY',
          rollCage: currentOwned.rollCage || Boolean(p.rollCage),
          roofScoop: currentOwned.roofScoop || Boolean(p.roofScoop),
        },
      }));
    }

    // Never downgrade already-higher engine/turbo/tires/nitro/drift/weight levels
    const patch = preset.tuningPatch;
    updateSelectedCarTuning({
      ...patch,
      engineLevel: Math.max(selectedTuning.engineLevel, patch.engineLevel ?? 1),
      turboLevel: Math.max(selectedTuning.turboLevel, patch.turboLevel ?? 1),
      tiresLevel: Math.max(selectedTuning.tiresLevel, patch.tiresLevel ?? 1),
      nitroLevel: Math.max(selectedTuning.nitroLevel, patch.nitroLevel ?? 1),
      driftKitLevel: Math.max(selectedTuning.driftKitLevel, patch.driftKitLevel ?? 1),
      weightLevel: Math.max(selectedTuning.weightLevel, patch.weightLevel ?? 1),
    });
    conanAudio.playEpiphany();
    showToast(`Đã lắp ${preset.name}!`);
  };

  const handleUpgradeStat = (
    key: 'engineLevel' | 'turboLevel' | 'tiresLevel' | 'nitroLevel' | 'driftKitLevel' | 'weightLevel',
    label: string
  ) => {
    const curLv = selectedTuning[key];
    if (curLv >= 5) return;
    const cost = curLv * 15;
    if (!onSpendCoins(cost)) {
      showToast(`Cần ${cost} Xu Conan để nâng cấp ${label} lên Lv.${curLv + 1}!`);
      return;
    }
    updateSelectedCarTuning({ [key]: curLv + 1 });
    conanAudio.playEpiphany();
    showToast(`Đã nâng ${label} lên Lv.${curLv + 1}!`);
  };

  const resetHudForSession = (targetMode: 'RACE' | 'DRIFT') => {
    setHud({
      speedKmh: 0,
      nitroPct: 100,
      lap: 1,
      totalLaps: TOTAL_LAPS,
      rank: 1,
      totalRacers: targetMode === 'DRIFT' ? 1 : 4,
      elapsedSec: 0,
      driftTimeLeftSec: DRIFT_SESSION_SEC,
      countdownText: '3',
      finished: false,
      finalRank: 1,
      rewardCoins: 0,
      isDrifting: false,
      slipAngleDeg: 0,
      liveDriftPts: 0,
      driftMultiplier: 1,
      totalDriftScore: 0,
      steerVisual: 0,
    });
  };

  const handleSelectTrack = (trackId: string) => {
    const trk = RACING_TRACKS.find((t) => t.id === trackId) || RACING_TRACKS[0];
    setSelectedTrackId(trk.id);
    setIsTrackMenuOpen(false);
    conanAudio.playClueFound();
    showToast(`Đã chuyển đường đua: ${trk.name} (${trk.badge})`);
    if (mode !== 'GARAGE') {
      resetHudForSession(mode === 'DRIFT' ? 'DRIFT' : 'RACE');
      setRaceRunId((n) => n + 1);
    }
  };

  const handleCycleNextTrack = () => {
    const idx = RACING_TRACKS.findIndex((t) => t.id === selectedTrack.id);
    const next = RACING_TRACKS[(idx + 1) % RACING_TRACKS.length];
    handleSelectTrack(next.id);
  };

  const startSession = (targetMode: 'RACE' | 'DRIFT') => {
    setIsTrackMenuOpen(false);
    resetHudForSession(targetMode);
    setMode(targetMode);
    setRaceRunId((n) => n + 1);
    conanAudio.playEpiphany();
  };

  const bindTouchHold = (key: 'throttle' | 'brake' | 'left' | 'right' | 'drift' | 'nitro') => ({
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

  const isPlaying = mode !== 'GARAGE';

  return (
    <div
      ref={rootWrapperRef}
      className={
        isFullscreen
          ? 'fixed inset-0 z-50 bg-slate-950 flex flex-col text-slate-100 select-none overflow-hidden'
          : 'max-w-7xl mx-auto px-3 sm:px-6 py-4 sm:py-6 flex flex-col gap-4 text-slate-100 select-none'
      }
    >
      {/* Top Bar */}
      <div
        className={`flex flex-wrap items-center justify-between gap-2 ${
          isFullscreen ? 'px-4 py-2.5 bg-slate-950/90 border-b border-slate-800 shrink-0' : ''
        }`}
      >
        <div className="flex items-center gap-2.5">
          <button
            onClick={() => {
              if (isPlaying) setMode('GARAGE');
              else onBack();
            }}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-bold text-slate-200 cursor-pointer active:scale-95"
          >
            <ArrowLeft className="w-4 h-4 text-red-400" />
            <span>{isPlaying ? 'Về Xưởng Độ Xe' : 'Quay Lại'}</span>
          </button>

          <div>
            <h1 className="text-sm sm:text-lg font-black uppercase tracking-wide text-white flex items-center gap-2">
              <Flag className="w-4 h-4 text-red-500" />
              <span>
                {mode === 'GARAGE'
                  ? garageHeadline || `Gara Độ Xe 3D · ${RACING_CARS.length} Dòng Xe`
                  : mode === 'DRIFT'
                    ? `Drift Arena · ${selectedTrack.name}`
                    : selectedTrack.name}
              </span>
            </h1>
            <p className="text-[10px] sm:text-xs text-slate-400">
              {selectedCar.name} · {selectedCarStats.topSpeedKmh} km/h · Map: {selectedTrack.name}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-950/70 border border-amber-500/40 text-amber-300 text-xs font-bold font-mono">
            <Coins className="w-3.5 h-3.5 text-amber-400" />
            <span>{conanCoins} Xu</span>
          </div>

          <div className="relative">
            <button
              onClick={() => setIsTrackMenuOpen((v) => !v)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-cyan-500/60 text-xs font-bold text-cyan-300 cursor-pointer active:scale-95"
              title="Chọn hoặc chuyển sang đường đua khác"
            >
              <ArrowLeftRight className="w-3.5 h-3.5 text-cyan-400" />
              <span>Chuyển Đường Đua</span>
              <span className="hidden sm:inline text-[10px] font-mono px-1.5 py-0.5 rounded bg-cyan-950 border border-cyan-500/40 text-cyan-200">
                {selectedTrack.badge}
              </span>
            </button>

            {isTrackMenuOpen && (
              <div className="absolute right-0 mt-2 w-72 rounded-2xl bg-slate-900 border border-slate-700 p-2.5 shadow-2xl z-50 flex flex-col gap-1.5">
                <div className="flex items-center justify-between px-1 pb-1 border-b border-slate-800">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-cyan-300 font-bold">
                    Chọn Đường Đua ({RACING_TRACKS.length} Map)
                  </span>
                  <button
                    onClick={handleCycleNextTrack}
                    className="text-[10px] font-bold text-amber-300 hover:text-amber-200 cursor-pointer"
                  >
                    Đổi Nhanh ↻
                  </button>
                </div>
                {RACING_TRACKS.map((trk) => {
                  const active = trk.id === selectedTrack.id;
                  return (
                    <button
                      key={trk.id}
                      onClick={() => handleSelectTrack(trk.id)}
                      className={`w-full text-left p-2 rounded-xl border transition-all cursor-pointer ${
                        active
                          ? 'bg-cyan-950/70 border-cyan-400 text-white'
                          : 'bg-slate-950/80 border-slate-800 text-slate-300 hover:border-slate-600'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold truncate">{trk.name}</span>
                        <span className="text-[10px] font-mono text-amber-300 shrink-0">
                          {active ? 'Đang Chọn' : trk.difficulty}
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-400 mt-0.5 truncate">{trk.subtitle}</div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {isPlaying && (
            <>
              <button
                onClick={() => setUseSteeringWheel((v) => !v)}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-bold cursor-pointer active:scale-95 ${
                  useSteeringWheel
                    ? 'bg-emerald-600 text-white border-emerald-400'
                    : 'bg-slate-900 text-slate-200 border-slate-700 hover:bg-slate-800'
                }`}
                title="Chuyển đổi giữa Vô Lăng xoay và nút ◀ ▶"
              >
                <Disc className="w-3.5 h-3.5" />
                <span>{useSteeringWheel ? 'Vô Lăng' : 'Nút ◀ ▶'}</span>
              </button>

              <button
                onClick={() => setIsFirstPerson((v) => !v)}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-bold cursor-pointer active:scale-95 ${
                  isFirstPerson
                    ? 'bg-cyan-600 text-white border-cyan-400'
                    : 'bg-slate-900 text-slate-200 border-slate-700 hover:bg-slate-800'
                }`}
                title="Đổi góc nhìn 1P / 3P (Phím C)"
              >
                <Camera className="w-3.5 h-3.5" />
                <span>{isFirstPerson ? '1P Nắp Capô' : '3P Đuôi Xe'}</span>
              </button>

              <button
                onClick={() => {
                  inputRef.current.resetRequested = true;
                }}
                className="flex items-center gap-1 px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-bold text-slate-200 cursor-pointer active:scale-95"
                title="Đưa xe về giữa đường (Phím R)"
              >
                <RotateCcw className="w-3.5 h-3.5 text-amber-400" />
                <span className="hidden sm:inline">Đặt Lại</span>
              </button>
            </>
          )}

          <button
            onClick={handleToggleFullscreen}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-bold text-slate-200 cursor-pointer active:scale-95"
            title="Toàn màn hình (Phím F)"
          >
            {isFullscreen ? (
              <Minimize2 className="w-3.5 h-3.5 text-cyan-400" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5 text-cyan-400" />
            )}
            <span className="hidden sm:inline">{isFullscreen ? 'Thu Nhỏ' : 'Toàn Màn Hình'}</span>
          </button>
        </div>
      </div>

      {toastMsg && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-[60] px-4 py-2 rounded-xl bg-slate-900/95 border border-amber-400/60 text-amber-200 text-xs font-bold shadow-2xl">
          {toastMsg}
        </div>
      )}

      {/* Main Layout */}
      <div
        className={`grid gap-4 flex-1 ${
          mode === 'GARAGE'
            ? isFullscreen
              ? 'grid-cols-1 lg:grid-cols-12 p-3 overflow-hidden'
              : 'grid-cols-1 lg:grid-cols-12'
            : 'grid-cols-1'
        }`}
      >
        {/* 3D Viewport */}
        <div
          className={`relative rounded-2xl overflow-hidden border border-slate-800 bg-slate-950 shadow-2xl ${
            mode === 'GARAGE'
              ? isFullscreen
                ? 'lg:col-span-7 min-h-[300px] lg:h-full'
                : 'lg:col-span-7 h-[350px] sm:h-[470px] lg:h-[620px]'
              : isFullscreen
                ? 'h-full w-full'
                : 'h-[62vh] sm:h-[70vh] min-h-[430px] w-full'
          }`}
        >
          <div ref={canvasHostRef} className="w-full h-full touch-none" />

          {/* GARAGE Overlay Badge, Blender & Three.js Studio Toolbar, and Start Buttons */}
          {mode === 'GARAGE' && (
            <>
              <input
                ref={glbInputRef}
                type="file"
                accept=".glb,.gltf"
                onChange={handleImportGlbFile}
                className="hidden"
              />

              <div className="absolute top-3 left-3 flex flex-col gap-1.5 max-w-[230px] sm:max-w-xs">
                <div className="bg-slate-950/85 backdrop-blur-md border border-slate-800 rounded-xl px-3.5 py-2.5 pointer-events-none">
                  <div className="text-[10px] font-mono uppercase tracking-widest text-red-400 font-bold">
                    {blenderCar
                      ? 'BLENDER GLB · THREE.JS'
                      : `${selectedCar.brand} · ${selectedCar.category} · 360°`}
                  </div>
                  <div className="text-sm sm:text-base font-black text-white mt-0.5 truncate">
                    {blenderCar ? blenderCar.name : selectedCar.name}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5 line-clamp-2">
                    {blenderCar
                      ? 'Mô hình 3D Blender sẵn sàng chạy & drift trên đường đua!'
                      : selectedCar.nickname}
                  </div>
                </div>

                {blenderCar && (
                  <div className="flex items-center gap-1.5 pointer-events-auto">
                    <button
                      onClick={() =>
                        setBlenderCar((prev) =>
                          prev ? { ...prev, rotateTurns: (prev.rotateTurns + 1) % 4 } : null
                        )
                      }
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-950/90 hover:bg-slate-800 border border-cyan-500/50 text-cyan-300 text-[10px] font-bold cursor-pointer active:scale-95"
                      title="Xoay hướng đầu xe +90° cho khớp trục đường đua"
                    >
                      <RotateCw className="w-3 h-3" />
                      <span>Xoay 90°</span>
                    </button>
                    <button
                      onClick={() => setBlenderCar(null)}
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-950/90 hover:bg-red-950 border border-red-500/50 text-red-300 text-[10px] font-bold cursor-pointer active:scale-95"
                      title="Quay lại xe độ mặc định"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Gỡ GLB</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Blender & Three.js Studio Viewport Controls (Top-Right) */}
              <div className="absolute top-3 right-3 flex flex-col items-end gap-1.5 pointer-events-auto">
                <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-950/85 backdrop-blur-md border border-slate-800">
                  {(
                    [
                      { id: 'PBR', label: 'PBR' },
                      { id: 'WIREFRAME', label: 'Lưới' },
                      { id: 'CLAY', label: 'Clay' },
                    ] as const
                  ).map((sh) => (
                    <button
                      key={sh.id}
                      onClick={() => setViewportShading(sh.id)}
                      className={`px-2 py-1 rounded-lg text-[10px] font-mono font-bold cursor-pointer transition-all ${
                        viewportShading === sh.id
                          ? 'bg-cyan-500 text-slate-950'
                          : 'text-slate-300 hover:bg-slate-800'
                      }`}
                      title="Chế độ Blender Viewport Shading"
                    >
                      {sh.label}
                    </button>
                  ))}

                  <span className="w-px h-4 bg-slate-800 mx-0.5" />

                  <button
                    onClick={() =>
                      setStudioLighting((prev) =>
                        prev === 'STUDIO' ? 'TOKYO' : prev === 'TOKYO' ? 'CYBER' : 'STUDIO'
                      )
                    }
                    className="flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-mono font-bold text-amber-300 hover:bg-slate-800 cursor-pointer"
                    title="Đổi ánh sáng Blender Studio 3-điểm"
                  >
                    <Sun className="w-3 h-3" />
                    <span>{studioLighting === 'STUDIO' ? 'Studio' : studioLighting === 'TOKYO' ? 'Tokyo' : 'Neon'}</span>
                  </button>

                  <button
                    onClick={() => setAutoRotate((r) => !r)}
                    className="p-1.5 rounded-lg text-slate-300 hover:bg-slate-800 cursor-pointer"
                    title={autoRotate ? 'Dừng xoay bàn xoay' : 'Tiếp tục xoay 360°'}
                  >
                    {autoRotate ? <Pause className="w-3 h-3" /> : <RotateCw className="w-3 h-3" />}
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => glbInputRef.current?.click()}
                    className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-950/90 hover:bg-slate-800 border border-orange-500/50 text-orange-300 text-[10px] font-bold cursor-pointer active:scale-95 shadow-lg"
                    title="Nhập file .glb / .gltf xuất từ Blender vào Three.js"
                  >
                    <Upload className="w-3 h-3" />
                    <span>Nhập .GLB Blender</span>
                  </button>
                  <button
                    onClick={handleExportGlbForBlender}
                    disabled={isExportingGlb}
                    className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-950/90 hover:bg-slate-800 border border-emerald-500/50 text-emerald-300 text-[10px] font-bold cursor-pointer active:scale-95 shadow-lg disabled:opacity-50"
                    title="Xuất xe độ Three.js sang tệp .GLB để chỉnh sửa trong Blender"
                  >
                    {isExportingGlb ? <Box className="w-3 h-3 animate-spin" /> : <Download className="w-3 h-3" />}
                    <span>Xuất .GLB</span>
                  </button>
                </div>
              </div>

              <div className="absolute bottom-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
                <div className="flex flex-wrap items-center gap-2.5 px-3 py-2 rounded-xl bg-slate-950/85 border border-slate-800 text-[11px] text-slate-300 font-mono">
                  <span>🏆 Thắng: {garageState.racesWon}</span>
                  <span>🔥 Kỷ lục Drift: {garageState.bestDriftScore.toLocaleString()}</span>
                </div>

                <div className="flex flex-wrap items-center gap-2 pointer-events-auto">
                  <button
                    onClick={handleCycleNextTrack}
                    className="flex items-center gap-2 px-3.5 py-3 rounded-xl bg-slate-900/95 hover:bg-slate-800 border border-cyan-500/60 text-cyan-300 font-bold text-xs uppercase tracking-wider shadow-xl active:scale-95 cursor-pointer"
                    title="Chuyển nhanh sang map đường đua tiếp theo"
                  >
                    <ArrowLeftRight className="w-4 h-4" />
                    <span>Đổi Đường Đua</span>
                  </button>
                  {onDriveInWorld && (
                    <button
                      onClick={() => {
                        conanAudio.playEpiphany();
                        onDriveInWorld();
                      }}
                      className="flex items-center gap-2 px-4 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs sm:text-sm uppercase tracking-wider shadow-xl active:scale-95 cursor-pointer"
                    >
                      <Wrench className="w-4 h-4" />
                      <span>Lái Ra Phố Beika</span>
                    </button>
                  )}
                  <button
                    onClick={() => startSession('DRIFT')}
                    className="flex items-center gap-2 px-4 py-3 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-black text-xs sm:text-sm uppercase tracking-wider shadow-xl active:scale-95 cursor-pointer"
                  >
                    <Wind className="w-4 h-4" />
                    <span>Chế Độ Drift</span>
                  </button>
                  <button
                    onClick={() => startSession('RACE')}
                    className="flex items-center gap-2 px-5 py-3 rounded-xl bg-red-600 hover:bg-red-500 text-white font-black text-xs sm:text-sm uppercase tracking-wider shadow-2xl shadow-red-950/70 active:scale-95 cursor-pointer"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    <span>Đua 3 Vòng</span>
                  </button>
                </div>
              </div>
            </>
          )}

          {/* RACE / DRIFT HUD */}
          {isPlaying && (
            <>
              {/* Top-left Stats */}
              <div className="absolute top-3 left-3 flex flex-wrap items-center gap-2 pointer-events-none">
                {mode === 'RACE' ? (
                  <>
                    <div className="px-3 py-2 rounded-xl bg-slate-950/85 backdrop-blur-md border border-slate-700/80 text-center">
                      <div className="text-[9px] font-mono uppercase text-slate-400">HẠNG</div>
                      <div className="text-lg sm:text-xl font-black text-amber-400 font-mono leading-none">
                        {hud.rank}
                        <span className="text-xs text-slate-400">/{hud.totalRacers}</span>
                      </div>
                    </div>
                    <div className="px-3 py-2 rounded-xl bg-slate-950/85 backdrop-blur-md border border-slate-700/80 text-center">
                      <div className="text-[9px] font-mono uppercase text-slate-400">VÒNG ĐUA</div>
                      <div className="text-lg sm:text-xl font-black text-white font-mono leading-none">
                        {hud.lap}
                        <span className="text-xs text-slate-400">/{hud.totalLaps}</span>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="px-3.5 py-2 rounded-xl bg-slate-950/85 backdrop-blur-md border border-cyan-500/50 text-center">
                    <div className="text-[9px] font-mono uppercase text-cyan-300">CÒN LẠI</div>
                    <div className="text-lg sm:text-xl font-black text-white font-mono leading-none">
                      {Math.ceil(hud.driftTimeLeftSec)}s
                    </div>
                  </div>
                )}

                <div className="px-3 py-2 rounded-xl bg-slate-950/85 backdrop-blur-md border border-slate-700/80">
                  <div className="text-[9px] font-mono uppercase text-slate-400">
                    {mode === 'DRIFT' ? 'ĐIỂM DRIFT' : 'THỜI GIAN'}
                  </div>
                  <div className="text-sm sm:text-base font-bold text-amber-300 font-mono leading-none mt-0.5">
                    {mode === 'DRIFT'
                      ? hud.totalDriftScore.toLocaleString()
                      : formatTime(hud.elapsedSec)}
                  </div>
                </div>
              </div>

              {/* Live Center-Top Drift Combo Callout */}
              {(hud.isDrifting || hud.liveDriftPts > 0) && !hud.finished && (
                <div className="absolute top-20 sm:top-4 left-1/2 -translate-x-1/2 pointer-events-none text-center">
                  <div className="px-4 py-1.5 rounded-2xl bg-slate-950/90 border border-cyan-400/70 shadow-2xl">
                    <div className="text-[10px] font-mono font-bold uppercase tracking-widest text-cyan-300">
                      🔥 DRIFT {hud.slipAngleDeg}° · HỒI NITRO
                    </div>
                    <div className="text-xl sm:text-2xl font-black font-mono text-amber-400 leading-tight">
                      +{hud.liveDriftPts.toLocaleString()}
                      <span className="ml-1.5 text-sm text-white">x{hud.driftMultiplier}</span>
                    </div>
                  </div>
                </div>
              )}

              {/* Top-right Speedometer & Nitro */}
              <div className="absolute top-3 right-3 px-3.5 py-2.5 rounded-xl bg-slate-950/85 backdrop-blur-md border border-slate-700/80 text-right pointer-events-none min-w-[125px]">
                <div className="flex items-baseline justify-end gap-1">
                  <span className="text-2xl sm:text-3xl font-black font-mono text-white leading-none">
                    {hud.speedKmh}
                  </span>
                  <span className="text-[10px] font-mono text-slate-400">KM/H</span>
                </div>
                <div className="mt-1.5">
                  <div className="flex items-center justify-between text-[9px] font-mono text-cyan-300 mb-0.5">
                    <span>NITRO</span>
                    <span>{hud.nitroPct}%</span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-cyan-400 to-blue-500 transition-all duration-75"
                      style={{ width: `${hud.nitroPct}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Countdown */}
              {hud.countdownText && !hud.finished && (
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <div className="px-8 py-4 rounded-3xl bg-slate-950/80 border-2 border-red-500/70 text-5xl sm:text-7xl font-black font-mono text-white tracking-wider shadow-2xl animate-pulse">
                    {hud.countdownText}
                  </div>
                </div>
              )}

              {/* Desktop Key Hint Banner */}
              <div className="hidden lg:flex absolute bottom-3 left-1/2 -translate-x-1/2 px-4 py-1.5 rounded-full bg-slate-950/85 border border-slate-800 text-[11px] text-slate-300 font-mono gap-2.5 pointer-events-none whitespace-nowrap">
                <span>W/S: Ga/Phanh</span>
                <span>·</span>
                <span>A/D: Lái</span>
                <span>·</span>
                <span className="text-cyan-300 font-bold">Space: DRIFT</span>
                <span>·</span>
                <span className="text-amber-300 font-bold">Shift: NITRO</span>
                <span>·</span>
                <span>C: 1P/3P</span>
              </div>

              {/* Mobile & Touch Controls (Left Steering Wheel or Buttons, Right Drift + Nitro + Brake + Gas) */}
              {!hud.finished && (
                <div
                  className={`absolute bottom-3 left-3 right-3 flex items-end justify-between pointer-events-none ${
                    useSteeringWheel ? 'lg:opacity-95' : 'lg:opacity-80'
                  }`}
                >
                  <div className="flex items-center gap-2 pointer-events-auto">
                    {useSteeringWheel ? (
                      <SteeringWheelControl
                        size={134}
                        externalSteer={hud.steerVisual}
                        onSteerChange={(v) => {
                          inputRef.current.wheelSteer = v;
                        }}
                      />
                    ) : (
                      <>
                        <button
                          type="button"
                          {...bindTouchHold('left')}
                          className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-slate-900/85 active:bg-red-600 border border-slate-600 text-white font-black text-xl flex items-center justify-center shadow-xl touch-none select-none cursor-pointer"
                        >
                          ◀
                        </button>
                        <button
                          type="button"
                          {...bindTouchHold('right')}
                          className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-slate-900/85 active:bg-red-600 border border-slate-600 text-white font-black text-xl flex items-center justify-center shadow-xl touch-none select-none cursor-pointer"
                        >
                          ▶
                        </button>
                      </>
                    )}
                  </div>

                  <div className="flex items-end gap-1.5 sm:gap-2 pointer-events-auto">
                    <button
                      type="button"
                      {...bindTouchHold('drift')}
                      className="w-14 h-14 rounded-2xl bg-indigo-950/90 active:bg-indigo-500 border border-indigo-400/70 text-indigo-200 active:text-white font-black text-[10px] flex flex-col items-center justify-center shadow-xl touch-none select-none cursor-pointer"
                    >
                      <Wind className="w-4 h-4" />
                      <span>DRIFT</span>
                    </button>
                    <button
                      type="button"
                      {...bindTouchHold('nitro')}
                      className="w-14 h-14 rounded-2xl bg-cyan-950/90 active:bg-cyan-500 border border-cyan-400/70 text-cyan-200 active:text-slate-950 font-black text-[10px] flex flex-col items-center justify-center shadow-xl touch-none select-none cursor-pointer"
                    >
                      <Flame className="w-4 h-4" />
                      <span>NITRO</span>
                    </button>
                    <button
                      type="button"
                      {...bindTouchHold('brake')}
                      className="w-13 h-14 rounded-2xl bg-slate-900/85 active:bg-amber-600 border border-slate-600 text-amber-300 active:text-white font-black text-[10px] flex items-center justify-center shadow-xl touch-none select-none cursor-pointer px-2"
                    >
                      PHANH
                    </button>
                    <button
                      type="button"
                      {...bindTouchHold('throttle')}
                      className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-red-600/90 active:bg-red-500 border border-red-400 text-white font-black text-sm flex items-center justify-center shadow-xl touch-none select-none cursor-pointer"
                    >
                      GA
                    </button>
                  </div>
                </div>
              )}

              {/* Finished Overlay */}
              {hud.finished && (
                <div className="absolute inset-0 z-20 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md">
                  <div className="w-full max-w-md bg-slate-900 border border-amber-500/60 rounded-3xl p-6 text-center space-y-4 shadow-2xl">
                    <div className="w-16 h-16 rounded-full bg-amber-500/20 border-2 border-amber-400 flex items-center justify-center mx-auto">
                      <Trophy className="w-8 h-8 text-amber-400" />
                    </div>
                    <div>
                      <div className="text-xs font-mono uppercase tracking-widest text-amber-400 font-bold">
                        {mode === 'DRIFT'
                          ? 'KẾT THÚC PHIÊN DRIFT ARENA'
                          : 'HOÀN THÀNH 3 VÒNG BEIKA CIRCUIT'}
                      </div>
                      <h2 className="text-2xl font-black text-white mt-1">
                        {mode === 'DRIFT'
                          ? `${hud.totalDriftScore.toLocaleString()} ĐIỂM DRIFT!`
                          : `VỀ ĐÍCH HẠNG #${hud.finalRank}!`}
                      </h2>
                      <p className="text-xs text-slate-300 mt-1 font-mono">
                        {mode === 'DRIFT'
                          ? `Xe: ${selectedCar.name}`
                          : `Thời gian: ${formatTime(hud.elapsedSec)} · Điểm Drift: ${hud.totalDriftScore.toLocaleString()}`}
                      </p>
                    </div>

                    <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-amber-500/20 border border-amber-400/50 text-amber-300 font-bold text-sm">
                      <Coins className="w-4 h-4 text-amber-400" />
                      <span>THƯỞNG: +{hud.rewardCoins} XU CONAN!</span>
                    </div>

                    <div className="flex flex-wrap gap-2.5 justify-center pt-2">
                      <button
                        onClick={() => setMode('GARAGE')}
                        className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-slate-200 cursor-pointer"
                      >
                        Về Xưởng Độ Xe
                      </button>
                      <button
                        onClick={handleCycleNextTrack}
                        className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-cyan-950 hover:bg-cyan-900 border border-cyan-500/60 text-cyan-200 text-xs font-bold cursor-pointer"
                      >
                        <ArrowLeftRight className="w-3.5 h-3.5" />
                        <span>Chuyển Đường Đua Khác</span>
                      </button>
                      <button
                        onClick={() => startSession(mode === 'DRIFT' ? 'DRIFT' : 'RACE')}
                        className="px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-black uppercase tracking-wider cursor-pointer"
                      >
                        Chơi Lại Ngay
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* GARAGE Right Side: Track Map Selector, Tuning & Vehicle Catalog */}
        {mode === 'GARAGE' && (
          <div className="lg:col-span-5 bg-slate-900/95 border border-slate-800 rounded-2xl p-3.5 sm:p-4 flex flex-col gap-3 max-h-[620px] overflow-y-auto">
            {/* 4 Selectable Racing Track Maps */}
            <div className="p-2.5 rounded-xl bg-slate-950/90 border border-slate-800">
              <div className="flex items-center justify-between text-[11px] font-mono uppercase text-cyan-300 font-bold mb-2">
                <span className="flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-red-400" />
                  Chọn Map Đường Đua ({RACING_TRACKS.length} Map)
                </span>
                <span className="text-slate-400">{selectedTrack.badge}</span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {RACING_TRACKS.map((trk) => {
                  const active = trk.id === selectedTrack.id;
                  return (
                    <button
                      key={trk.id}
                      onClick={() => {
                        setSelectedTrackId(trk.id);
                        conanAudio.playClueFound();
                      }}
                      className={`p-2 rounded-xl border text-left transition-all cursor-pointer active:scale-[0.98] ${
                        active
                          ? 'bg-cyan-950/60 border-cyan-400 ring-1 ring-cyan-400/50 text-white'
                          : 'bg-slate-900/80 border-slate-800 text-slate-300 hover:border-slate-600'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[11px] font-bold truncate">{trk.name}</span>
                        <span className="px-1.5 py-0.5 rounded bg-slate-800 text-[9px] font-mono text-amber-300 shrink-0">
                          {trk.difficulty}
                        </span>
                      </div>
                      <div className="text-[9px] text-slate-400 mt-0.5 truncate">{trk.subtitle}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 5 Live Stat Bars */}
            <div className="grid grid-cols-2 gap-2 p-2.5 rounded-xl bg-slate-950/90 border border-slate-800">
              <div>
                <div className="flex justify-between text-[10px] font-mono text-slate-400">
                  <span>Tốc Độ Tối Đa</span>
                  <span className="text-white font-bold">{selectedCarStats.topSpeedKmh} km/h</span>
                </div>
                <div className="h-1.5 bg-slate-800 rounded-full mt-1 overflow-hidden">
                  <div
                    className="h-full bg-red-500"
                    style={{ width: `${Math.min(100, (selectedCarStats.topSpeedKmh / 480) * 100)}%` }}
                  />
                </div>
              </div>
              <div>
                <div className="flex justify-between text-[10px] font-mono text-slate-400">
                  <span>Tăng Tốc</span>
                  <span className="text-white font-bold">{selectedCarStats.accelScore}/10</span>
                </div>
                <div className="h-1.5 bg-slate-800 rounded-full mt-1 overflow-hidden">
                  <div
                    className="h-full bg-amber-400"
                    style={{ width: `${selectedCarStats.accelScore * 10}%` }}
                  />
                </div>
              </div>
              <div>
                <div className="flex justify-between text-[10px] font-mono text-slate-400">
                  <span>Vào Cua</span>
                  <span className="text-white font-bold">{selectedCarStats.handlingScore}/10</span>
                </div>
                <div className="h-1.5 bg-slate-800 rounded-full mt-1 overflow-hidden">
                  <div
                    className="h-full bg-emerald-400"
                    style={{ width: `${selectedCarStats.handlingScore * 10}%` }}
                  />
                </div>
              </div>
              <div>
                <div className="flex justify-between text-[10px] font-mono text-slate-400">
                  <span>Kỹ Năng Drift</span>
                  <span className="text-cyan-300 font-bold">{selectedCarStats.driftScore}/10</span>
                </div>
                <div className="h-1.5 bg-slate-800 rounded-full mt-1 overflow-hidden">
                  <div
                    className="h-full bg-cyan-400"
                    style={{ width: `${selectedCarStats.driftScore * 10}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Main Tuning Tabs */}
            <div className="grid grid-cols-4 gap-1 p-1 bg-slate-950 rounded-xl border border-slate-800">
              <button
                onClick={() => setTuningTab('CARS')}
                className={`py-2 px-1 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer transition-all ${
                  tuningTab === 'CARS'
                    ? 'bg-red-600 text-white shadow'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Gauge className="w-3.5 h-3.5 shrink-0" />
                <span>Xe ({RACING_CARS.length})</span>
              </button>
              <button
                onClick={() => setTuningTab('PRESETS')}
                className={`py-2 px-1 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer transition-all ${
                  tuningTab === 'PRESETS'
                    ? 'bg-amber-500 text-slate-950 shadow'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span>Bản Độ</span>
              </button>
              <button
                onClick={() => setTuningTab('APPEARANCE')}
                className={`py-2 px-1 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer transition-all ${
                  tuningTab === 'APPEARANCE'
                    ? 'bg-red-600 text-white shadow'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Palette className="w-3.5 h-3.5 shrink-0" />
                <span>Đồ Độ</span>
              </button>
              <button
                onClick={() => setTuningTab('PERFORMANCE')}
                className={`py-2 px-1 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer transition-all ${
                  tuningTab === 'PERFORMANCE'
                    ? 'bg-red-600 text-white shadow'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Wrench className="w-3.5 h-3.5 shrink-0" />
                <span>Độ Máy</span>
              </button>
            </div>

            {/* Tab 1.5: Ready-Made Tuning Build Presets (Các Bản Độ) */}
            {tuningTab === 'PRESETS' && (
              <div className="space-y-2">
                <div className="text-[11px] font-mono uppercase text-amber-300">
                  Chọn Nhanh Các Bản Độ Chuyên Nghiệp Cho {selectedCar.name}:
                </div>
                {TUNING_BUILD_PRESETS.map((preset) => {
                  const owned =
                    preset.bundleCost === 0 || currentOwned.presetsApplied.includes(preset.id);
                  return (
                    <div
                      key={preset.id}
                      className="p-3 rounded-xl bg-slate-950/85 border border-slate-800 hover:border-amber-500/50 transition-all flex items-center justify-between gap-2.5"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-white truncate">
                            {preset.name}
                          </span>
                          <span className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-500/40 text-amber-300 text-[9px] font-bold shrink-0">
                            {preset.badge}
                          </span>
                        </div>
                        <p className="text-[10px] text-slate-400 mt-1 leading-relaxed">
                          {preset.description}
                        </p>
                      </div>
                      <button
                        onClick={() => handleApplyPreset(preset)}
                        className={`shrink-0 px-3 py-2 rounded-xl text-[11px] font-black transition-all cursor-pointer active:scale-95 ${
                          owned
                            ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                            : 'bg-amber-500 hover:bg-amber-400 text-slate-950 font-mono'
                        }`}
                      >
                        {owned ? 'Lắp Ngay' : `${preset.bundleCost} Xu`}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Tab 1: Multi-Category Vehicle Catalog */}
            {tuningTab === 'CARS' && (
              <div className="space-y-2.5">
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: 'ALL', label: `Tất Cả (${RACING_CARS.length})` },
                      { id: 'JDM', label: 'JDM' },
                      { id: 'CLASSIC', label: 'Xe Cổ' },
                      { id: 'MUSCLE', label: 'Cơ Bắp Mỹ' },
                      { id: 'SUV_OFFROAD', label: 'SUV & Bán Tải' },
                      { id: 'SUPERCAR', label: 'Siêu Xe' },
                      { id: 'HYPERCAR', label: 'Hypercar' },
                    ] as const
                  ).map((cat) => (
                    <button
                      key={cat.id}
                      onClick={() => setCarFilter(cat.id)}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer transition-all ${
                        carFilter === cat.id
                          ? 'bg-red-600 border-red-400 text-white shadow'
                          : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>

                <div className="space-y-2">
                  {filteredCars.map((car) => {
                    const unlocked = garageState.unlockedCarIds.includes(car.id);
                    const isSel = garageState.selectedCarId === car.id;
                    return (
                      <button
                        key={car.id}
                        onClick={() => handleSelectOrBuyCar(car)}
                        className={`w-full text-left p-2.5 rounded-xl border transition-all flex items-center justify-between gap-2.5 cursor-pointer active:scale-[0.99] ${
                          isSel
                            ? 'bg-red-950/40 border-red-500 ring-1 ring-red-500/60'
                            : 'bg-slate-950/70 border-slate-800 hover:border-slate-700'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span
                              className="w-3 h-3 rounded-full border border-white/40 shrink-0"
                              style={{ backgroundColor: car.defaultColor }}
                            />
                            <span className="text-xs sm:text-sm font-bold text-white truncate">
                              {car.name}
                            </span>
                          </div>
                          <p className="text-[10px] text-slate-400 mt-0.5 line-clamp-1">
                            {car.nickname}
                          </p>
                          <div className="text-[10px] font-mono text-slate-500 mt-1">
                            {car.baseSpeed} km/h · Drift {car.baseDrift}/10 · {car.category}
                          </div>
                        </div>

                        <div className="shrink-0">
                          {isSel ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-red-600 text-white text-[11px] font-bold">
                              <Check className="w-3 h-3" /> Chọn
                            </span>
                          ) : unlocked ? (
                            <span className="px-2.5 py-1 rounded-lg bg-slate-800 text-slate-200 text-[11px] font-bold">
                              Lái Xe
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-950 border border-amber-500/50 text-amber-300 text-[11px] font-bold font-mono">
                              <Lock className="w-3 h-3" /> {car.price} Xu
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Tab 2: Deep Appearance Tuning */}
            {tuningTab === 'APPEARANCE' && (
              <div className="space-y-4">
                {/* Paint */}
                <div>
                  <div className="text-[11px] font-mono uppercase text-slate-400 mb-1.5">
                    1. Màu Sơn Cao Cấp (12 Màu Miễn Phí)
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {PAINT_OPTIONS.map((p) => {
                      const active = selectedTuning.paintColor === p.hex;
                      return (
                        <button
                          key={p.hex}
                          onClick={() => {
                            updateSelectedCarTuning({ paintColor: p.hex });
                            conanAudio.playClueFound();
                          }}
                          className={`p-1.5 rounded-xl border text-center cursor-pointer transition-all ${
                            active
                              ? 'border-white bg-slate-800 ring-1 ring-white'
                              : 'border-slate-800 bg-slate-950 hover:border-slate-700'
                          }`}
                        >
                          <div
                            className="w-5 h-5 rounded-full mx-auto border border-white/30"
                            style={{ backgroundColor: p.hex }}
                          />
                          <div className="text-[9px] text-slate-300 mt-1 truncate">{p.label}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Livery */}
                <div>
                  <div className="text-[11px] font-mono uppercase text-slate-400 mb-1.5">
                    2. Tem Đua & Phối Màu (Livery)
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {LIVERY_OPTIONS.map((lv) => {
                      const active = selectedTuning.livery === lv.id;
                      const owned = currentOwned.liveries.includes(lv.id) || lv.cost === 0;
                      return (
                        <button
                          key={lv.id}
                          onClick={() =>
                            buyOrEquipMod(
                              currentOwned.liveries,
                              lv.id,
                              lv.cost,
                              'liveries',
                              'livery',
                              lv.label
                            )
                          }
                          className={`p-2 rounded-xl border text-left text-[11px] cursor-pointer ${
                            active
                              ? 'bg-red-950/50 border-red-500 text-white font-bold'
                              : 'bg-slate-950 border-slate-800 text-slate-300'
                          }`}
                        >
                          <div className="truncate">{lv.label}</div>
                          <div className="text-[9px] font-mono text-amber-400">
                            {owned ? 'Sẵn sàng' : `${lv.cost} Xu`}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Bodykit, Stance, Hood, Roll Cage & Roof Scoop */}
                <div className="grid grid-cols-1 gap-3">
                  <div>
                    <div className="text-[11px] font-mono uppercase text-slate-400 mb-1.5">
                      3. Thân Rộng (Widebody), Nắp Capo & Nội Thất Đua
                    </div>
                    <div className="grid grid-cols-2 gap-1.5 mb-1.5">
                      <button
                        onClick={() => handleToggleWidebody('STOCK')}
                        className={`p-2 rounded-xl border text-[11px] font-bold cursor-pointer ${
                          selectedTuning.bodykit === 'STOCK'
                            ? 'bg-red-950/50 border-red-500 text-white'
                            : 'bg-slate-950 border-slate-800 text-slate-300'
                        }`}
                      >
                        Thân Zin
                      </button>
                      <button
                        onClick={() => handleToggleWidebody('WIDEBODY')}
                        className={`p-2 rounded-xl border text-[11px] font-bold cursor-pointer ${
                          selectedTuning.bodykit === 'WIDEBODY'
                            ? 'bg-red-950/50 border-red-500 text-white'
                            : 'bg-slate-950 border-slate-800 text-slate-300'
                        }`}
                      >
                        Widebody {currentOwned.widebody ? '✓' : '· 30 Xu'}
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-1.5 mb-1.5">
                      {HOOD_OPTIONS.map((hd) => {
                        const active = selectedTuning.hoodStyle === hd.id;
                        const owned = currentOwned.hoods.includes(hd.id) || hd.cost === 0;
                        return (
                          <button
                            key={hd.id}
                            onClick={() =>
                              buyOrEquipMod(
                                currentOwned.hoods,
                                hd.id,
                                hd.cost,
                                'hoods',
                                'hoodStyle',
                                hd.label
                              )
                            }
                            className={`p-1.5 rounded-xl border text-left text-[10px] cursor-pointer ${
                              active
                                ? 'bg-red-950/50 border-red-500 text-white font-bold'
                                : 'bg-slate-950 border-slate-800 text-slate-300'
                            }`}
                          >
                            <div className="truncate">{hd.label}</div>
                            <div className="text-[9px] font-mono text-amber-400">
                              {owned ? '✓' : `${hd.cost} Xu`}
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    <div className="grid grid-cols-2 gap-1.5 mb-1.5">
                      <button
                        onClick={handleToggleRollCage}
                        className={`p-2 rounded-xl border text-[10px] font-bold cursor-pointer ${
                          selectedTuning.rollCage
                            ? 'bg-red-950/50 border-red-500 text-white'
                            : 'bg-slate-950 border-slate-800 text-slate-300'
                        }`}
                      >
                        Khung Roll Cage {currentOwned.rollCage ? (selectedTuning.rollCage ? '· Đang Lắp' : '· Tắt') : '· 25 Xu'}
                      </button>
                      <button
                        onClick={handleToggleRoofScoop}
                        className={`p-2 rounded-xl border text-[10px] font-bold cursor-pointer ${
                          selectedTuning.roofScoop
                            ? 'bg-red-950/50 border-red-500 text-white'
                            : 'bg-slate-950 border-slate-800 text-slate-300'
                        }`}
                      >
                        Hốc Gió Nóc {currentOwned.roofScoop ? (selectedTuning.roofScoop ? '· Đang Lắp' : '· Tắt') : '· 20 Xu'}
                      </button>
                    </div>

                    <div className="grid grid-cols-3 gap-1.5">
                      {STANCE_OPTIONS.map((st) => {
                        const active = selectedTuning.stance === st.id;
                        const owned = currentOwned.stances.includes(st.id) || st.cost === 0;
                        return (
                          <button
                            key={st.id}
                            onClick={() =>
                              buyOrEquipMod(
                                currentOwned.stances,
                                st.id,
                                st.cost,
                                'stances',
                                'stance',
                                st.label
                              )
                            }
                            className={`p-1.5 rounded-xl border text-center text-[10px] cursor-pointer ${
                              active
                                ? 'bg-cyan-950/50 border-cyan-400 text-white font-bold'
                                : 'bg-slate-950 border-slate-800 text-slate-300'
                            }`}
                          >
                            <div className="truncate">{st.label}</div>
                            <div className="text-[9px] font-mono text-amber-400">
                              {owned ? '✓' : `${st.cost} Xu`}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Front Aero & Exhaust */}
                <div>
                  <div className="text-[11px] font-mono uppercase text-slate-400 mb-1.5">
                    4. Cản Trước Aero & Ống Xả
                  </div>
                  <div className="grid grid-cols-3 gap-1.5 mb-2">
                    {FRONT_AERO_OPTIONS.map((fa) => {
                      const active = selectedTuning.frontAero === fa.id;
                      const owned = currentOwned.frontAeros.includes(fa.id) || fa.cost === 0;
                      return (
                        <button
                          key={fa.id}
                          onClick={() =>
                            buyOrEquipMod(
                              currentOwned.frontAeros,
                              fa.id,
                              fa.cost,
                              'frontAeros',
                              'frontAero',
                              fa.label
                            )
                          }
                          className={`p-1.5 rounded-xl border text-center text-[10px] cursor-pointer ${
                            active
                              ? 'bg-red-950/50 border-red-500 text-white font-bold'
                              : 'bg-slate-950 border-slate-800 text-slate-300'
                          }`}
                        >
                          <div className="truncate">{fa.label}</div>
                          <div className="text-[9px] font-mono text-amber-400">
                            {owned ? '✓' : `${fa.cost} Xu`}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {EXHAUST_OPTIONS.map((ex) => {
                      const active = selectedTuning.exhaust === ex.id;
                      const owned = currentOwned.exhausts.includes(ex.id) || ex.cost === 0;
                      return (
                        <button
                          key={ex.id}
                          onClick={() =>
                            buyOrEquipMod(
                              currentOwned.exhausts,
                              ex.id,
                              ex.cost,
                              'exhausts',
                              'exhaust',
                              ex.label
                            )
                          }
                          className={`p-1.5 rounded-xl border text-center text-[10px] cursor-pointer ${
                            active
                              ? 'bg-red-950/50 border-red-500 text-white font-bold'
                              : 'bg-slate-950 border-slate-800 text-slate-300'
                          }`}
                        >
                          <div className="truncate">{ex.label}</div>
                          <div className="text-[9px] font-mono text-amber-400">
                            {owned ? '✓' : `${ex.cost} Xu`}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Spoiler */}
                <div>
                  <div className="text-[11px] font-mono uppercase text-slate-400 mb-1.5">
                    5. Cánh Gió Đuôi (6 Kiểu)
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {SPOILER_OPTIONS.map((sp) => {
                      const active = selectedTuning.spoiler === sp.id;
                      const owned = currentOwned.spoilers.includes(sp.id) || sp.cost === 0;
                      return (
                        <button
                          key={sp.id}
                          onClick={() =>
                            buyOrEquipMod(
                              currentOwned.spoilers,
                              sp.id,
                              sp.cost,
                              'spoilers',
                              'spoiler',
                              sp.label
                            )
                          }
                          className={`p-1.5 rounded-xl border text-center text-[10px] cursor-pointer ${
                            active
                              ? 'bg-red-950/50 border-red-500 text-white font-bold'
                              : 'bg-slate-950 border-slate-800 text-slate-300'
                          }`}
                        >
                          <div className="truncate">{sp.label}</div>
                          <div className="text-[9px] font-mono text-amber-400">
                            {owned ? '✓' : `${sp.cost} Xu`}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Rim Design + Rim Color */}
                <div>
                  <div className="text-[11px] font-mono uppercase text-slate-400 mb-1.5">
                    6. Kiểu Mâm & Màu Mâm Xe
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 mb-2">
                    {RIM_DESIGN_OPTIONS.map((rd) => {
                      const active = selectedTuning.rimDesign === rd.id;
                      const owned = currentOwned.rimDesigns.includes(rd.id) || rd.cost === 0;
                      return (
                        <button
                          key={rd.id}
                          onClick={() =>
                            buyOrEquipMod(
                              currentOwned.rimDesigns,
                              rd.id,
                              rd.cost,
                              'rimDesigns',
                              'rimDesign',
                              rd.label
                            )
                          }
                          className={`p-1.5 rounded-xl border text-left text-[11px] cursor-pointer flex justify-between items-center ${
                            active
                              ? 'bg-red-950/50 border-red-500 text-white font-bold'
                              : 'bg-slate-950 border-slate-800 text-slate-300'
                          }`}
                        >
                          <span className="truncate">{rd.label}</span>
                          <span className="text-[9px] font-mono text-amber-400">
                            {owned ? '✓' : `${rd.cost} Xu`}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {RIM_OPTIONS.map((rm) => {
                      const active = selectedTuning.rimStyle === rm.id;
                      const owned = currentOwned.rims.includes(rm.id) || rm.cost === 0;
                      return (
                        <button
                          key={rm.id}
                          onClick={() =>
                            buyOrEquipMod(
                              currentOwned.rims,
                              rm.id,
                              rm.cost,
                              'rims',
                              'rimStyle',
                              rm.label
                            )
                          }
                          className={`p-1.5 rounded-xl border flex items-center justify-between text-[10px] cursor-pointer ${
                            active
                              ? 'bg-red-950/50 border-red-500 text-white font-bold'
                              : 'bg-slate-950 border-slate-800 text-slate-300'
                          }`}
                        >
                          <div className="flex items-center gap-1 min-w-0">
                            <span
                              className="w-3 h-3 rounded-full border border-white/40 shrink-0"
                              style={{ backgroundColor: rm.hex }}
                            />
                            <span className="truncate">{rm.label}</span>
                          </div>
                          <span className="text-[9px] font-mono text-amber-400 shrink-0 ml-1">
                            {owned ? '✓' : `${rm.cost}`}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Headlight Tint & Underglow */}
                <div>
                  <div className="text-[11px] font-mono uppercase text-slate-400 mb-1.5">
                    7. Đèn Pha & Đèn Gầm Neon
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 mb-2">
                    {HEADLIGHT_TINT_OPTIONS.map((hl) => {
                      const active = selectedTuning.headlightTint === hl.id;
                      const owned = currentOwned.headlights.includes(hl.id) || hl.cost === 0;
                      return (
                        <button
                          key={hl.id}
                          onClick={() =>
                            buyOrEquipMod(
                              currentOwned.headlights,
                              hl.id,
                              hl.cost,
                              'headlights',
                              'headlightTint',
                              hl.label
                            )
                          }
                          className={`p-1.5 rounded-xl border flex items-center justify-between text-[10px] cursor-pointer ${
                            active
                              ? 'bg-cyan-950/50 border-cyan-400 text-white font-bold'
                              : 'bg-slate-950 border-slate-800 text-slate-300'
                          }`}
                        >
                          <div className="flex items-center gap-1.5">
                            <span
                              className="w-2.5 h-2.5 rounded-full"
                              style={{ backgroundColor: hl.hex }}
                            />
                            <span>{hl.label}</span>
                          </div>
                          <span className="text-[9px] font-mono text-amber-400">
                            {owned ? '✓' : `${hl.cost} Xu`}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {UNDERGLOW_OPTIONS.map((ug) => {
                      const active = selectedTuning.underglowColor === ug.id;
                      const owned = currentOwned.underglows.includes(ug.id) || ug.cost === 0;
                      return (
                        <button
                          key={ug.id}
                          onClick={() =>
                            buyOrEquipMod(
                              currentOwned.underglows,
                              ug.id,
                              ug.cost,
                              'underglows',
                              'underglowColor',
                              ug.label
                            )
                          }
                          className={`p-1.5 rounded-xl border text-center text-[10px] cursor-pointer ${
                            active
                              ? 'bg-cyan-950/60 border-cyan-400 text-white font-bold'
                              : 'bg-slate-950 border-slate-800 text-slate-300'
                          }`}
                        >
                          <div className="flex items-center justify-center gap-1">
                            {ug.id !== 'NONE' && (
                              <span
                                className="w-2.5 h-2.5 rounded-full"
                                style={{ backgroundColor: ug.id }}
                              />
                            )}
                            <span className="truncate">{ug.label}</span>
                          </div>
                          <div className="text-[9px] font-mono text-amber-400">
                            {owned ? '✓' : `${ug.cost} Xu`}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* Tab 3: 6 Performance & Drift Upgrades */}
            {tuningTab === 'PERFORMANCE' && (
              <div className="space-y-2">
                {(
                  [
                    {
                      key: 'engineLevel',
                      label: 'Động Cơ (Engine)',
                      desc: 'Tăng tốc độ tối đa (+18 km/h mỗi cấp)',
                      icon: <Zap className="w-4 h-4 text-red-400" />,
                    },
                    {
                      key: 'turboLevel',
                      label: 'Tăng Áp Đôi (Twin Turbo)',
                      desc: 'Cải thiện gia tốc đề-pa & bứt tốc',
                      icon: <Sparkles className="w-4 h-4 text-amber-400" />,
                    },
                    {
                      key: 'driftKitLevel',
                      label: 'Góc Lái Drift & Vi Sai LSD',
                      desc: 'Giữ góc trượt mượt hơn & nhân điểm Drift cao hơn',
                      icon: <Wind className="w-4 h-4 text-cyan-400" />,
                    },
                    {
                      key: 'tiresLevel',
                      label: 'Lốp Đua Semi-Slick',
                      desc: 'Tăng độ bám đường khi thoát cua tốc độ cao',
                      icon: <Gauge className="w-4 h-4 text-emerald-400" />,
                    },
                    {
                      key: 'weightLevel',
                      label: 'Giảm Trọng Lượng Carbon',
                      desc: 'Nhẹ xác xe, tăng tốc, phanh và vào cua nhạy hơn',
                      icon: <Sparkles className="w-4 h-4 text-purple-400" />,
                    },
                    {
                      key: 'nitroLevel',
                      label: 'Hệ Thống Nitro N2O',
                      desc: 'Bình Nitro lớn hơn và lực đẩy mạnh hơn',
                      icon: <Flame className="w-4 h-4 text-blue-400" />,
                    },
                  ] as const
                ).map((upg) => {
                  const lv = selectedTuning[upg.key];
                  const isMax = lv >= 5;
                  const nextCost = lv * 15;
                  return (
                    <div
                      key={upg.key}
                      className="p-2.5 rounded-xl bg-slate-950/80 border border-slate-800 flex items-center justify-between gap-2.5"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-white">
                          {upg.icon}
                          <span className="truncate">{upg.label}</span>
                          <span className="px-1.5 py-0.5 rounded bg-slate-800 text-[10px] font-mono text-amber-300 shrink-0">
                            Lv.{lv}/5
                          </span>
                        </div>
                        <p className="text-[10px] text-slate-400 mt-0.5 line-clamp-1">{upg.desc}</p>
                        <div className="flex gap-1 mt-1.5">
                          {[1, 2, 3, 4, 5].map((dot) => (
                            <span
                              key={dot}
                              className={`h-1.5 w-5 rounded-full ${
                                dot <= lv ? 'bg-amber-400' : 'bg-slate-800'
                              }`}
                            />
                          ))}
                        </div>
                      </div>

                      <button
                        disabled={isMax}
                        onClick={() => handleUpgradeStat(upg.key, upg.label)}
                        className={`shrink-0 px-2.5 py-2 rounded-xl text-[11px] font-bold font-mono transition-all ${
                          isMax
                            ? 'bg-emerald-950/60 border border-emerald-500/40 text-emerald-400 cursor-default'
                            : 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer active:scale-95'
                        }`}
                      >
                        {isMax ? 'MAX' : `Nâng (${nextCost} Xu)`}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
