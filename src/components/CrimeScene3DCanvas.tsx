import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { Hotspot, EvidenceItem } from '../types';
import { createProceduralTextureSet, ProceduralTextureSet } from '../three/proceduralTextures';
import { buildCase3DScene, BuiltCrimeScene, CameraPreset, ObstacleCollider, RoomBounds, WalkBounds } from '../three/caseScenesBuilder';
import { createDetectiveCharacter3D, DetectiveCharacter3D } from '../three/detectiveCharacter3D';
import { DEFAULT_SHADER_SETTINGS, ShaderSettings, UnityPostProcessShader } from '../three/customShaders';
import { createSkyboxEnvironmentRig } from '../three/skyboxEnvironment';
import { UnityShaderPackModal } from './UnityShaderPackModal';
import {
  Eye,
  EyeOff,
  RotateCcw,
  RotateCw,
  Compass,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  Search,
  Sparkles,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Footprints,
  Sliders,
  Maximize2,
  Minimize2,
  Gamepad2,
  Zap,
} from 'lucide-react';

interface CrimeScene3DCanvasProps {
  caseId: string;
  characterId?: string;
  hotspots: Hotspot[];
  evidenceList: EvidenceItem[];
  activeSceneIndex: number;
  activeGlassesMode: boolean;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
  onSelectHotspot: (hotspot: Hotspot) => void;
  onChangeSceneIndex: (idx: number) => void;
}

// Reusable module-scope math temporaries (zero per-frame heap allocations)
const _pointerNdc = new THREE.Vector2();
const _projVec = new THREE.Vector3();
const _camForward = new THREE.Vector3();
const _camRight = new THREE.Vector3();
const _moveDir = new THREE.Vector3();
const _groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _groundHit = new THREE.Vector3();
const _prevTarget = new THREE.Vector3();
const _upAxis = new THREE.Vector3(0, 1, 0);
const _camOrbitOffset = new THREE.Vector3();

function disposeGroupResources(group: THREE.Object3D) {
  group.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    if (mesh.material) {
      if (Array.isArray(mesh.material)) {
        mesh.material.forEach((m) => m.dispose());
      } else {
        mesh.material.dispose();
      }
    }
  });
}

function resolveCollision(
  x: number,
  z: number,
  bounds: WalkBounds,
  obstacles: ObstacleCollider[],
  playerRadius = 0.36
): [number, number] {
  let nx = Math.max(bounds.minX + playerRadius, Math.min(bounds.maxX - playerRadius, x));
  let nz = Math.max(bounds.minZ + playerRadius, Math.min(bounds.maxZ - playerRadius, z));

  for (const obs of obstacles) {
    if (obs.type === 'box') {
      const closestX = Math.max(obs.minX, Math.min(nx, obs.maxX));
      const closestZ = Math.max(obs.minZ, Math.min(nz, obs.maxZ));
      const dx = nx - closestX;
      const dz = nz - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < playerRadius * playerRadius) {
        if (distSq > 0.00001) {
          const dist = Math.sqrt(distSq);
          const push = (playerRadius - dist) / dist;
          nx += dx * push;
          nz += dz * push;
        } else {
          // Inside box: push out toward nearest edge
          const penLeft = Math.abs(nx - obs.minX);
          const penRight = Math.abs(obs.maxX - nx);
          const penTop = Math.abs(nz - obs.minZ);
          const penBot = Math.abs(obs.maxZ - nz);
          const minPen = Math.min(penLeft, penRight, penTop, penBot);
          if (minPen === penLeft) nx = obs.minX - playerRadius;
          else if (minPen === penRight) nx = obs.maxX + playerRadius;
          else if (minPen === penTop) nz = obs.minZ - playerRadius;
          else nz = obs.maxZ + playerRadius;
        }
      }
    } else if (obs.type === 'circle') {
      const dx = nx - obs.x;
      const dz = nz - obs.z;
      const minDist = obs.radius + playerRadius;
      const distSq = dx * dx + dz * dz;
      if (distSq < minDist * minDist && distSq > 0.00001) {
        const dist = Math.sqrt(distSq);
        const push = (minDist - dist) / dist;
        nx += dx * push;
        nz += dz * push;
      }
    }
  }

  nx = Math.max(bounds.minX + playerRadius, Math.min(bounds.maxX - playerRadius, nx));
  nz = Math.max(bounds.minZ + playerRadius, Math.min(bounds.maxZ - playerRadius, nz));
  return [nx, nz];
}

function shortestAngleDiff(from: number, to: number): number {
  let diff = ((to - from + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

function clampVecToRoom(vec: THREE.Vector3, bounds: RoomBounds) {
  vec.x = Math.max(bounds.minX, Math.min(bounds.maxX, vec.x));
  vec.y = Math.max(bounds.minY, Math.min(bounds.maxY, vec.y));
  vec.z = Math.max(bounds.minZ, Math.min(bounds.maxZ, vec.z));
}

export const CrimeScene3DCanvas: React.FC<CrimeScene3DCanvasProps> = ({
  caseId,
  characterId = 'CHAR_CONAN',
  hotspots,
  evidenceList,
  activeSceneIndex,
  activeGlassesMode,
  isFullscreen = false,
  onToggleFullscreen,
  onSelectHotspot,
  onChangeSceneIndex,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mountRef = useRef<HTMLDivElement | null>(null);

  const [hoveredHotspot, setHoveredHotspot] = useState<Hotspot | null>(null);
  const [nearbyHotspot, setNearbyHotspot] = useState<Hotspot | null>(null);
  const [hoverScreenPos, setHoverScreenPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [showPins, setShowPins] = useState<boolean>(true);
  const [isOverview, setIsOverview] = useState<boolean>(false);
  const [isFirstPerson, setIsFirstPerson] = useState<boolean>(false);
  const [isDockCollapsed, setIsDockCollapsed] = useState<boolean>(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState<boolean>(false);
  const [showMobileControls, setShowMobileControls] = useState<boolean>(true);
  const [mobileSprint, setMobileSprint] = useState<boolean>(false);
  const [padUiState, setPadUiState] = useState<{
    up: boolean;
    down: boolean;
    left: boolean;
    right: boolean;
  }>({ up: false, down: false, left: false, right: false });
  const [camRotUi, setCamRotUi] = useState<{ left: boolean; right: boolean }>({
    left: false,
    right: false,
  });
  const [webglError, setWebglError] = useState<string | null>(null);
  const [shaderSettings, setShaderSettings] = useState<ShaderSettings>(DEFAULT_SHADER_SETTINGS);
  const [isShaderModalOpen, setIsShaderModalOpen] = useState<boolean>(false);

  const propsRef = useRef({
    caseId,
    characterId,
    hotspots,
    evidenceList,
    activeSceneIndex,
    activeGlassesMode,
    onSelectHotspot,
    onToggleFullscreen,
    showPins,
    isOverview,
    isFirstPerson,
    nearbyHotspot,
    shaderSettings,
  });
  propsRef.current = {
    caseId,
    characterId,
    hotspots,
    evidenceList,
    activeSceneIndex,
    activeGlassesMode,
    onSelectHotspot,
    onToggleFullscreen,
    showPins,
    isOverview,
    isFirstPerson,
    nearbyHotspot,
    shaderSettings,
  };

  // Input state (keyboard + virtual D-pad + mobile camera orbit + click-to-walk target)
  const inputRef = useRef<{
    keys: Set<string>;
    pad: { up: boolean; down: boolean; left: boolean; right: boolean };
    camRot: { left: boolean; right: boolean };
    mobileSprint: boolean;
    walkTarget: THREE.Vector2 | null;
  }>({
    keys: new Set<string>(),
    pad: { up: false, down: false, left: false, right: false },
    camRot: { left: false, right: false },
    mobileSprint: false,
    walkTarget: null,
  });

  const dpadRef = useRef<HTMLDivElement | null>(null);
  const dpadPointerIdRef = useRef<number | null>(null);

  const pinElsRef = useRef<Record<string, HTMLButtonElement | null>>({});

  const engineRef = useRef<{
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    composer: EffectComposer | null;
    bloomPass: UnrealBloomPass | null;
    postShaderPass: ShaderPass | null;
    textures: ProceduralTextureSet;
    builtScene: BuiltCrimeScene | null;
    player: DetectiveCharacter3D;
    walkMarker: THREE.Mesh;
    followPlayer: boolean;
    transitionGoal: { pos: THREE.Vector3; target: THREE.Vector3 } | null;
    applyGlassesState: (uvOn: boolean) => void;
    applyHotspotVisuals: () => void;
    applyShaderSettings: (settings: ShaderSettings, uvOn: boolean) => void;
    applyPerspectiveMode: (firstPerson: boolean) => void;
    goToPreset: (presetKey: number, teleportPlayer?: boolean) => void;
  } | null>(null);

  // 1. Initialize Three.js Scene & Character Once
  useEffect(() => {
    const mountEl = mountRef.current;
    const containerEl = containerRef.current;
    if (!mountEl || !containerEl) return;

    let renderer: THREE.WebGLRenderer;
    try {
      const probeCanvas = document.createElement('canvas');
      const probeGl =
        (probeCanvas.getContext('webgl2') as WebGL2RenderingContext | null) ||
        (probeCanvas.getContext('webgl') as WebGLRenderingContext | null);
      let rendererName = '';
      if (probeGl) {
        const dbg = probeGl.getExtension('WEBGL_debug_renderer_info');
        if (dbg) {
          rendererName = String(probeGl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '');
        }
      }
      const isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(rendererName);

      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: isSoftwareGl ? 'default' : 'high-performance',
      });
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 0.94;
      renderer.shadowMap.enabled = !isSoftwareGl;
      if (!isSoftwareGl) {
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      }

      const initW = Math.max(containerEl.clientWidth || mountEl.clientWidth, 320);
      const initH = Math.max(containerEl.clientHeight || mountEl.clientHeight, 360);
      renderer.setSize(initW, initH, false);
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      renderer.domElement.style.display = 'block';
      mountEl.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(54, initW / initH, 0.1, 80);

      const pmrem = new THREE.PMREMGenerator(renderer);
      const roomEnv = new RoomEnvironment();
      const envRT = pmrem.fromScene(roomEnv, 0.04);
      scene.environment = envRT.texture;
      roomEnv.dispose();
      pmrem.dispose();

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = !isSoftwareGl;
      controls.dampingFactor = 0.08;
      controls.enablePan = false;
      controls.maxPolarAngle = Math.PI * 0.48;
      controls.minPolarAngle = 0.2;
      controls.minDistance = 1.1;
      controls.maxDistance = 7.2;
      controls.autoRotate = false;

      const maxAniso = isSoftwareGl ? 1 : Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
      const textures = createProceduralTextureSet(maxAniso);

      const skyboxRig = createSkyboxEnvironmentRig();
      skyboxRig.root.visible = false;
      scene.add(skyboxRig.root);

      const builtScene = buildCase3DScene(propsRef.current.caseId, textures);
      scene.add(builtScene.root);

      // Detective Player 3D Model
      const player = createDetectiveCharacter3D(propsRef.current.characterId, textures.contactShadow);
      const spawn = builtScene.spawnPoints[propsRef.current.activeSceneIndex] || builtScene.spawnPoints[0] || [0, 2];
      player.root.position.set(spawn[0], 0, spawn[1]);
      scene.add(player.root);

      // Click-to-walk floor marker ring
      const walkMarker = new THREE.Mesh(
        new THREE.RingGeometry(0.22, 0.34, 24),
        new THREE.MeshBasicMaterial({
          color: 0x22d3ee,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.85,
        })
      );
      walkMarker.rotation.x = -Math.PI / 2;
      walkMarker.position.y = 0.03;
      walkMarker.visible = false;
      scene.add(walkMarker);

      // Frame camera behind/above spawned player strictly inside the enclosed room
      const initialPreset: CameraPreset =
        builtScene.cameraPresets[propsRef.current.activeSceneIndex] || builtScene.cameraPresets[0];
      camera.position.set(...initialPreset.position);
      clampVecToRoom(camera.position, builtScene.roomBounds);
      controls.target.set(spawn[0], 0.9, spawn[1]);
      clampVecToRoom(controls.target, builtScene.roomBounds);
      controls.update();

      // GPU Post-Processing (EffectComposer + UnrealBloom + UnityPostProcessShader + OutputPass)
      // Strictly bypassed on software WebGL (SwiftShader/llvmpipe) per Three.js runtime rules
      let composer: EffectComposer | null = null;
      let bloomPass: UnrealBloomPass | null = null;
      let postShaderPass: ShaderPass | null = null;

      if (!isSoftwareGl) {
        composer = new EffectComposer(renderer);
        composer.setSize(initW, initH);

        const renderPass = new RenderPass(scene, camera);
        composer.addPass(renderPass);

        bloomPass = new UnrealBloomPass(
          new THREE.Vector2(initW, initH),
          propsRef.current.shaderSettings.bloomStrength,
          0.3,
          0.94
        );
        composer.addPass(bloomPass);

        postShaderPass = new ShaderPass(UnityPostProcessShader);
        postShaderPass.uniforms.uResolution.value.set(initW, initH);
        composer.addPass(postShaderPass);

        const outputPass = new OutputPass();
        composer.addPass(outputPass);
      }

      const applyShaderSettings = (settings: ShaderSettings, uvOn: boolean) => {
        const eng = engineRef.current;
        if (eng?.builtScene) {
          eng.builtScene.setShaderControls(settings.lightShaftIntensity, uvOn);
        }
        if (eng?.player) {
          eng.player.setRimIntensity(settings.rimIntensity);
        }
        if (bloomPass) {
          bloomPass.strength = settings.bloomStrength;
        }
        if (postShaderPass) {
          postShaderPass.uniforms.uMode.value =
            settings.preset === 'ANIME_TOON' ? 1 : settings.preset === 'DETECTIVE_NOIR' ? 2 : 0;
          postShaderPass.uniforms.uLuminol.value = uvOn ? 1.0 : 0.0;
        }
      };

      const applyPerspectiveMode = (firstPerson: boolean) => {
        const eng = engineRef.current;
        if (!eng?.builtScene) return;
        eng.transitionGoal = null;
        if (firstPerson) {
          eng.followPlayer = true;
          eng.player.root.visible = false;
          eng.camera.fov = 64;
          eng.camera.updateProjectionMatrix();
          eng.controls.minDistance = 0.06;
          eng.controls.maxDistance = 0.1;
          eng.controls.minPolarAngle = 0.25;
          eng.controls.maxPolarAngle = Math.PI * 0.78;
          eng.controls.rotateSpeed = -0.55;

          const px = eng.player.root.position.x;
          const pz = eng.player.root.position.z;
          const eyeY = eng.player.eyeHeight;
          const yaw = eng.player.root.rotation.y;
          eng.controls.target.set(px, eyeY, pz);
          eng.camera.position.set(px - Math.sin(yaw) * 0.08, eyeY + 0.01, pz - Math.cos(yaw) * 0.08);
          clampVecToRoom(eng.camera.position, eng.builtScene.roomBounds);
          eng.controls.update();
        } else {
          eng.player.root.visible = true;
          eng.camera.fov = 54;
          eng.camera.updateProjectionMatrix();
          eng.controls.minDistance = 1.1;
          eng.controls.maxDistance = 7.2;
          eng.controls.minPolarAngle = 0.2;
          eng.controls.maxPolarAngle = Math.PI * 0.48;
          eng.controls.rotateSpeed = 1.0;

          const preset =
            eng.builtScene.cameraPresets[propsRef.current.activeSceneIndex] ||
            eng.builtScene.cameraPresets[0];
          eng.followPlayer = true;
          const px = eng.player.root.position.x;
          const pz = eng.player.root.position.z;
          eng.controls.target.set(px, 0.9, pz);
          eng.camera.position.set(
            px + (preset.position[0] - preset.target[0]),
            preset.position[1],
            pz + (preset.position[2] - preset.target[2])
          );
          clampVecToRoom(eng.camera.position, eng.builtScene.roomBounds);
          eng.controls.update();
        }
      };

      const applyGlassesState = (uvOn: boolean) => {
        const activeBuilt = engineRef.current?.builtScene;
        if (!activeBuilt) return;
        const cfg = uvOn ? activeBuilt.uvLighting : activeBuilt.normalLighting;
        scene.background = new THREE.Color(cfg.bg);
        scene.fog = new THREE.Fog(
          cfg.fogColor,
          activeBuilt.normalLighting.fogNear,
          activeBuilt.normalLighting.fogFar
        );
        activeBuilt.keyLight.color.setHex(cfg.keyColor);
        activeBuilt.keyLight.intensity = cfg.keyIntensity;
        activeBuilt.hemiLight.color.setHex(cfg.hemiSky);
        activeBuilt.hemiLight.groundColor.setHex(cfg.hemiGround);
        activeBuilt.hemiLight.intensity = cfg.hemiIntensity;
        activeBuilt.accentLight.color.setHex(cfg.accentColor);
        activeBuilt.accentLight.intensity = cfg.accentIntensity;

        for (const entry of activeBuilt.luminolEntries) {
          if (uvOn) {
            entry.material.emissive.copy(entry.uvEmissive);
            entry.material.emissiveIntensity = entry.uvIntensity;
          } else {
            entry.material.emissive.copy(entry.normalEmissive);
            entry.material.emissiveIntensity = entry.normalIntensity;
          }
        }
      };

      const applyHotspotVisuals = () => {
        const activeBuilt = engineRef.current?.builtScene;
        if (!activeBuilt) return;
        const { hotspots: curHotspots, evidenceList: curEvidence } = propsRef.current;

        for (const anchor of activeBuilt.hotspotAnchors) {
          const hs = curHotspots.find((h) => h.id === anchor.hotspotId);
          const ev = hs?.evidenceIdGranted
            ? curEvidence.find((e) => e.id === hs.evidenceIdGranted)
            : undefined;
          const isCollected = Boolean(ev?.collected);

          const ringMat = anchor.ringMesh.material as THREE.MeshBasicMaterial;
          if (isCollected) {
            ringMat.color.setHex(0x10b981);
            ringMat.opacity = 0.52;
            anchor.beaconMesh.visible = false;
          } else {
            ringMat.color.setHex(0xef4444);
            ringMat.opacity = 0.78;
            anchor.beaconMesh.visible = true;
          }
        }
      };

      const goToPreset = (presetKey: number, teleportPlayer = false) => {
        const eng = engineRef.current;
        if (!eng?.builtScene) return;

        inputRef.current.walkTarget = null;
        eng.walkMarker.visible = false;

        if (presetKey === -1) {
          if (propsRef.current.isFirstPerson) {
            setIsFirstPerson(false);
          }
          eng.followPlayer = false;
          eng.player.root.visible = true;
          eng.camera.fov = 58;
          eng.camera.updateProjectionMatrix();
          eng.controls.minDistance = 1.1;
          eng.controls.maxDistance = 7.2;
          eng.controls.minPolarAngle = 0.2;
          eng.controls.maxPolarAngle = Math.PI * 0.48;
          eng.controls.rotateSpeed = 1.0;

          const preset = eng.builtScene.cameraPresets[-1];
          const goalPos = new THREE.Vector3(...preset.position);
          const goalTarget = new THREE.Vector3(...preset.target);
          clampVecToRoom(goalPos, eng.builtScene.roomBounds);
          clampVecToRoom(goalTarget, eng.builtScene.roomBounds);
          eng.transitionGoal = {
            pos: goalPos,
            target: goalTarget,
          };
          return;
        }

        eng.followPlayer = true;
        if (teleportPlayer) {
          const sp = eng.builtScene.spawnPoints[presetKey] || eng.builtScene.spawnPoints[0];
          if (sp) {
            eng.player.root.position.set(sp[0], 0, sp[1]);
          }
        }
        if (propsRef.current.isFirstPerson) {
          applyPerspectiveMode(true);
          return;
        }
        eng.camera.fov = 54;
        eng.camera.updateProjectionMatrix();
        const preset = eng.builtScene.cameraPresets[presetKey] || eng.builtScene.cameraPresets[0];
        const goalPos = new THREE.Vector3(...preset.position);
        const goalTarget = new THREE.Vector3(eng.player.root.position.x, 0.9, eng.player.root.position.z);
        clampVecToRoom(goalPos, eng.builtScene.roomBounds);
        clampVecToRoom(goalTarget, eng.builtScene.roomBounds);
        eng.transitionGoal = {
          pos: goalPos,
          target: goalTarget,
        };
      };

      engineRef.current = {
        scene,
        camera,
        controls,
        composer,
        bloomPass,
        postShaderPass,
        textures,
        builtScene,
        player,
        walkMarker,
        followPlayer: true,
        transitionGoal: null,
        applyGlassesState,
        applyHotspotVisuals,
        applyShaderSettings,
        applyPerspectiveMode,
        goToPreset,
      };

      applyGlassesState(propsRef.current.activeGlassesMode);
      applyShaderSettings(propsRef.current.shaderSettings, propsRef.current.activeGlassesMode);
      applyHotspotVisuals();

      const onControlStart = () => {
        if (engineRef.current) {
          engineRef.current.transitionGoal = null;
        }
      };
      controls.addEventListener('start', onControlStart);

      // Keyboard movement listeners (ignore when typing in inputs/modals)
      const onKeyDown = (e: KeyboardEvent) => {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
        const code = e.code;
        if (
          code === 'KeyW' ||
          code === 'KeyA' ||
          code === 'KeyS' ||
          code === 'KeyD' ||
          code === 'ArrowUp' ||
          code === 'ArrowDown' ||
          code === 'ArrowLeft' ||
          code === 'ArrowRight' ||
          code === 'ShiftLeft' ||
          code === 'ShiftRight'
        ) {
          inputRef.current.keys.add(code);
          inputRef.current.walkTarget = null;
          if (engineRef.current) {
            engineRef.current.walkMarker.visible = false;
            engineRef.current.followPlayer = true;
            engineRef.current.transitionGoal = null;
          }
          if (code.startsWith('Arrow')) {
            e.preventDefault();
          }
        } else if (code === 'KeyE' || code === 'Space') {
          const nearby = propsRef.current.nearbyHotspot;
          if (nearby) {
            e.preventDefault();
            propsRef.current.onSelectHotspot(nearby);
          }
        } else if (code === 'KeyC') {
          e.preventDefault();
          setIsOverview(false);
          setIsFirstPerson((prev) => !prev);
        } else if (code === 'KeyF' && !e.ctrlKey && !e.metaKey && !e.altKey) {
          e.preventDefault();
          propsRef.current.onToggleFullscreen?.();
        }
      };

      const onKeyUp = (e: KeyboardEvent) => {
        inputRef.current.keys.delete(e.code);
      };

      const onWindowBlur = () => {
        inputRef.current.keys.clear();
        inputRef.current.pad = { up: false, down: false, left: false, right: false };
        inputRef.current.camRot = { left: false, right: false };
        dpadPointerIdRef.current = null;
        setPadUiState({ up: false, down: false, left: false, right: false });
        setCamRotUi({ left: false, right: false });
      };

      window.addEventListener('keydown', onKeyDown);
      window.addEventListener('keyup', onKeyUp);
      window.addEventListener('blur', onWindowBlur);

      // Raycaster for Hotspots AND Click-to-Walk Floor
      const raycaster = new THREE.Raycaster();
      let downX = 0;
      let downY = 0;
      let currentHoveredId: string | null = null;

      const pickHotspot = (clientX: number, clientY: number): Hotspot | null => {
        const eng = engineRef.current;
        if (!eng?.builtScene) return null;
        const rect = renderer.domElement.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return null;
        _pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
        _pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;

        raycaster.setFromCamera(_pointerNdc, eng.camera);
        const targetGroups = eng.builtScene.hotspotAnchors.map((a) => a.group);
        const hits = raycaster.intersectObjects(targetGroups, true);
        for (const hit of hits) {
          const hid = hit.object.userData?.hotspotId as string | undefined;
          if (hid) {
            const match = propsRef.current.hotspots.find((h) => h.id === hid);
            if (match) return match;
          }
        }
        return null;
      };

      const onPointerDown = (e: PointerEvent) => {
        downX = e.clientX;
        downY = e.clientY;
      };

      const onPointerMove = (e: PointerEvent) => {
        const hitHs = pickHotspot(e.clientX, e.clientY);
        const nextId = hitHs?.id ?? null;

        if (nextId !== currentHoveredId) {
          currentHoveredId = nextId;
          const eng = engineRef.current;
          if (eng?.builtScene) {
            for (const anchor of eng.builtScene.hotspotAnchors) {
              const isHover = anchor.hotspotId === nextId;
              const scale = isHover ? 1.18 : 1.0;
              anchor.ringMesh.scale.set(scale, scale, 1);
              const beaconMat = anchor.beaconMesh.material as THREE.MeshStandardMaterial;
              if (isHover) {
                beaconMat.emissive.setHex(0xfacc15);
                beaconMat.emissiveIntensity = 2.6;
              } else {
                beaconMat.emissive.setHex(0xdc2626);
                beaconMat.emissiveIntensity = 1.4;
              }
            }
          }
          renderer.domElement.style.cursor = hitHs ? 'pointer' : 'grab';
          setHoveredHotspot(hitHs);
        }

        if (hitHs) {
          const rect = containerEl.getBoundingClientRect();
          setHoverScreenPos({
            x: e.clientX - rect.left,
            y: e.clientY - rect.top,
          });
        }
      };

      const onPointerUp = (e: PointerEvent) => {
        const dx = e.clientX - downX;
        const dy = e.clientY - downY;
        if (Math.hypot(dx, dy) > 6) return;

        // 1. Hotspot direct click
        const hitHs = pickHotspot(e.clientX, e.clientY);
        if (hitHs) {
          propsRef.current.onSelectHotspot(hitHs);
          return;
        }

        // 2. Otherwise click ground to walk there!
        const eng = engineRef.current;
        if (!eng?.builtScene) return;
        const rect = renderer.domElement.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return;
        _pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        _pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(_pointerNdc, eng.camera);
        if (raycaster.ray.intersectPlane(_groundPlane, _groundHit)) {
          const [clampedX, clampedZ] = resolveCollision(
            _groundHit.x,
            _groundHit.z,
            eng.builtScene.walkBounds,
            eng.builtScene.obstacles
          );
          if (!inputRef.current.walkTarget) {
            inputRef.current.walkTarget = new THREE.Vector2(clampedX, clampedZ);
          } else {
            inputRef.current.walkTarget.set(clampedX, clampedZ);
          }
          eng.walkMarker.position.set(clampedX, 0.03, clampedZ);
          eng.walkMarker.visible = true;
          eng.followPlayer = true;
          eng.transitionGoal = null;
          setIsOverview(false);
        }
      };

      renderer.domElement.addEventListener('pointerdown', onPointerDown);
      renderer.domElement.addEventListener('pointermove', onPointerMove);
      renderer.domElement.addEventListener('pointerup', onPointerUp);

      const resizeObserver = new ResizeObserver((entries) => {
        const entry = entries[0];
        if (!entry) return;
        const w = Math.max(Math.floor(entry.contentRect.width), 100);
        const h = Math.max(Math.floor(entry.contentRect.height), 100);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
        if (composer) {
          composer.setSize(w, h);
        }
        if (bloomPass) {
          bloomPass.resolution.set(w, h);
        }
        if (postShaderPass) {
          postShaderPass.uniforms.uResolution.value.set(w, h);
        }
      });
      resizeObserver.observe(mountEl);

      const glCtx = renderer.getContext();
      const isWebGL2 = typeof WebGL2RenderingContext !== 'undefined' && glCtx instanceof WebGL2RenderingContext;

      const afterDraw = (cb: () => void) => {
        if (!isWebGL2) {
          rafId = requestAnimationFrame(cb);
          return;
        }
        const gl2 = glCtx as WebGL2RenderingContext;
        const sync = gl2.fenceSync(gl2.SYNC_GPU_COMMANDS_COMPLETE, 0);
        if (!sync) {
          rafId = requestAnimationFrame(cb);
          return;
        }
        gl2.flush();
        const startTime = performance.now();
        const poll = () => {
          if (disposed) {
            gl2.deleteSync(sync);
            return;
          }
          const status = gl2.clientWaitSync(sync, 0, 0);
          if (status === gl2.ALREADY_SIGNALED || status === gl2.CONDITION_SATISFIED || performance.now() - startTime > 80) {
            gl2.deleteSync(sync);
            rafId = requestAnimationFrame(cb);
          } else {
            rafId = requestAnimationFrame(poll);
          }
        };
        rafId = requestAnimationFrame(poll);
      };

      let disposed = false;
      let rafId = 0;
      let prevTime = performance.now();
      let elapsed = 0;
      let lastNearbyId: string | null = null;

      const tick = () => {
        if (disposed) return;
        const now = performance.now();
        const dt = Math.min((now - prevTime) / 1000, 0.05);
        prevTime = now;
        elapsed += dt;

        const eng = engineRef.current;
        if (eng && eng.builtScene) {
          // --- 1. Player Movement (Keyboard / D-Pad / Click-to-Walk) ---
          const { keys, pad, camRot, mobileSprint: isMobileSprint, walkTarget } = inputRef.current;
          const up = keys.has('KeyW') || keys.has('ArrowUp') || pad.up;
          const down = keys.has('KeyS') || keys.has('ArrowDown') || pad.down;
          const left = keys.has('KeyA') || keys.has('ArrowLeft') || pad.left;
          const right = keys.has('KeyD') || keys.has('ArrowRight') || pad.right;
          const sprinting = keys.has('ShiftLeft') || keys.has('ShiftRight') || isMobileSprint;

          _moveDir.set(0, 0, 0);

          if (up || down || left || right) {
            eng.camera.getWorldDirection(_camForward);
            _camForward.y = 0;
            if (_camForward.lengthSq() < 0.0001) _camForward.set(0, 0, -1);
            _camForward.normalize();
            _camRight.set(-_camForward.z, 0, _camForward.x);

            if (up) _moveDir.add(_camForward);
            if (down) _moveDir.sub(_camForward);
            if (right) _moveDir.add(_camRight);
            if (left) _moveDir.sub(_camRight);
          } else if (walkTarget) {
            const dx = walkTarget.x - eng.player.root.position.x;
            const dz = walkTarget.y - eng.player.root.position.z;
            const dist = Math.hypot(dx, dz);
            if (dist < 0.16) {
              inputRef.current.walkTarget = null;
              eng.walkMarker.visible = false;
            } else {
              _moveDir.set(dx / dist, 0, dz / dist);
            }
          }

          let speedNorm = 0;
          if (_moveDir.lengthSq() > 0.0001) {
            _moveDir.normalize();
            const moveSpeed = sprinting ? 4.4 : 2.75;
            speedNorm = sprinting ? 1.2 : 0.85;

            const rawX = eng.player.root.position.x + _moveDir.x * moveSpeed * dt;
            const rawZ = eng.player.root.position.z + _moveDir.z * moveSpeed * dt;
            const [safeX, safeZ] = resolveCollision(
              rawX,
              rawZ,
              eng.builtScene.walkBounds,
              eng.builtScene.obstacles
            );
            eng.player.root.position.set(safeX, 0, safeZ);

            // Smooth character rotation toward movement direction
            const targetYaw = Math.atan2(_moveDir.x, _moveDir.z);
            const diff = shortestAngleDiff(eng.player.root.rotation.y, targetYaw);
            eng.player.root.rotation.y += diff * Math.min(1, dt * 12);

            if (eng.walkMarker.visible) {
              eng.walkMarker.rotation.z = elapsed * 2.2;
            }
          }

          eng.player.updateWalk(speedNorm, elapsed, dt);

          // --- 2. Camera Transition or Follow Player ---
          if (eng.transitionGoal) {
            const lambda = isSoftwareGl ? 18 : 6.5;
            eng.camera.position.x = THREE.MathUtils.damp(eng.camera.position.x, eng.transitionGoal.pos.x, lambda, dt);
            eng.camera.position.y = THREE.MathUtils.damp(eng.camera.position.y, eng.transitionGoal.pos.y, lambda, dt);
            eng.camera.position.z = THREE.MathUtils.damp(eng.camera.position.z, eng.transitionGoal.pos.z, lambda, dt);

            eng.controls.target.x = THREE.MathUtils.damp(eng.controls.target.x, eng.transitionGoal.target.x, lambda, dt);
            eng.controls.target.y = THREE.MathUtils.damp(eng.controls.target.y, eng.transitionGoal.target.y, lambda, dt);
            eng.controls.target.z = THREE.MathUtils.damp(eng.controls.target.z, eng.transitionGoal.target.z, lambda, dt);

            if (
              eng.camera.position.distanceTo(eng.transitionGoal.pos) < 0.03 &&
              eng.controls.target.distanceTo(eng.transitionGoal.target) < 0.03
            ) {
              eng.camera.position.copy(eng.transitionGoal.pos);
              eng.controls.target.copy(eng.transitionGoal.target);
              eng.transitionGoal = null;
            }
          } else if (eng.followPlayer) {
            _prevTarget.copy(eng.controls.target);
            const isFp = propsRef.current.isFirstPerson;
            const followLambda = isFp ? 28 : isSoftwareGl ? 16 : 7.5;
            const targetEyeY = isFp ? eng.player.eyeHeight : 0.9;
            const nextTx = THREE.MathUtils.damp(eng.controls.target.x, eng.player.root.position.x, followLambda, dt);
            const nextTy = THREE.MathUtils.damp(eng.controls.target.y, targetEyeY, followLambda, dt);
            const nextTz = THREE.MathUtils.damp(eng.controls.target.z, eng.player.root.position.z, followLambda, dt);

            eng.camera.position.x += nextTx - _prevTarget.x;
            eng.camera.position.y += nextTy - _prevTarget.y;
            eng.camera.position.z += nextTz - _prevTarget.z;
            eng.controls.target.set(nextTx, nextTy, nextTz);
          }

          // Mobile camera orbit buttons (left/right rotation around player/eye target)
          if (camRot.left || camRot.right) {
            eng.transitionGoal = null;
            const rotSpeed = propsRef.current.isFirstPerson ? 1.8 : 1.55;
            const angleDelta = ((camRot.left ? 1 : 0) - (camRot.right ? 1 : 0)) * rotSpeed * dt;
            _camOrbitOffset.copy(eng.camera.position).sub(eng.controls.target);
            _camOrbitOffset.applyAxisAngle(_upAxis, angleDelta);
            eng.camera.position.copy(eng.controls.target).add(_camOrbitOffset);
          }

          eng.controls.update();
          clampVecToRoom(eng.camera.position, eng.builtScene.roomBounds);
          clampVecToRoom(eng.controls.target, eng.builtScene.roomBounds);
          eng.builtScene.update(elapsed, dt);

          // --- 3. Proximity Clue Detection ---
          let closestAnchorId: string | null = null;
          let closestDist = 1.9;
          const px = eng.player.root.position.x;
          const pz = eng.player.root.position.z;
          for (const anchor of eng.builtScene.hotspotAnchors) {
            const dx = anchor.group.position.x - px;
            const dz = anchor.group.position.z - pz;
            const d = Math.hypot(dx, dz);
            if (d < closestDist) {
              closestDist = d;
              closestAnchorId = anchor.hotspotId;
            }
          }
          if (closestAnchorId !== lastNearbyId) {
            lastNearbyId = closestAnchorId;
            const found = closestAnchorId
              ? propsRef.current.hotspots.find((h) => h.id === closestAnchorId) ?? null
              : null;
            setNearbyHotspot(found);
          }

          // --- 4. Project 3D Pin Badges ---
          const { showPins: visiblePins, isOverview: overviewOn, activeSceneIndex: curScene } = propsRef.current;
          const width = renderer.domElement.clientWidth;
          const height = renderer.domElement.clientHeight;

          for (const anchor of eng.builtScene.hotspotAnchors) {
            const el = pinElsRef.current[anchor.hotspotId];
            if (!el) continue;

            const distToPlayer = Math.hypot(anchor.group.position.x - px, anchor.group.position.z - pz);
            const matchScene = overviewOn || anchor.sceneIndex === curScene || distToPlayer < 4.5;
            if (!visiblePins || !matchScene) {
              el.style.display = 'none';
              continue;
            }

            _projVec.copy(anchor.group.position).add(anchor.labelOffset);
            _projVec.project(eng.camera);

            if (_projVec.z > 1 || _projVec.z < -1) {
              el.style.display = 'none';
              continue;
            }

            const sx = (_projVec.x * 0.5 + 0.5) * width;
            const sy = (-_projVec.y * 0.5 + 0.5) * height;
            if (sx < 24 || sx > width - 24 || sy < 24 || sy > height - 48) {
              el.style.display = 'none';
              continue;
            }

            el.style.display = 'flex';
            el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
          }

          if (eng.postShaderPass) {
            eng.postShaderPass.uniforms.uTime.value = elapsed;
          }
          if (eng.composer && !isSoftwareGl) {
            eng.composer.render();
          } else {
            renderer.render(eng.scene, eng.camera);
          }
        }

        if (isSoftwareGl) {
          afterDraw(tick);
        } else {
          rafId = requestAnimationFrame(tick);
        }
      };

      rafId = requestAnimationFrame(tick);

      return () => {
        disposed = true;
        cancelAnimationFrame(rafId);
        resizeObserver.disconnect();
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('keyup', onKeyUp);
        window.removeEventListener('blur', onWindowBlur);
        controls.removeEventListener('start', onControlStart);
        renderer.domElement.removeEventListener('pointerdown', onPointerDown);
        renderer.domElement.removeEventListener('pointermove', onPointerMove);
        renderer.domElement.removeEventListener('pointerup', onPointerUp);
        controls.dispose();
        composer?.dispose();
        skyboxRig.dispose();
        if (engineRef.current?.builtScene) {
          disposeGroupResources(engineRef.current.builtScene.root);
        }
        if (engineRef.current?.player) {
          engineRef.current.player.dispose();
          disposeGroupResources(engineRef.current.player.root);
        }
        disposeGroupResources(walkMarker);
        textures.disposeAll();
        envRT.dispose();
        renderer.dispose();
        if (renderer.domElement.parentNode === mountEl) {
          mountEl.removeChild(renderer.domElement);
        }
        engineRef.current = null;
      };
    } catch (err) {
      setWebglError(err instanceof Error ? err.message : 'Không thể khởi tạo WebGL 3D');
    }
  }, []);

  // 2. Swap 3D Scene when caseId changes
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng) return;

    if (eng.builtScene) {
      eng.scene.remove(eng.builtScene.root);
      disposeGroupResources(eng.builtScene.root);
    }

    const nextBuilt = buildCase3DScene(caseId, eng.textures);
    eng.builtScene = nextBuilt;
    eng.scene.add(nextBuilt.root);

    inputRef.current.walkTarget = null;
    eng.walkMarker.visible = false;
    eng.followPlayer = true;
    setIsOverview(false);
    eng.applyGlassesState(propsRef.current.activeGlassesMode);
    eng.applyShaderSettings(propsRef.current.shaderSettings, propsRef.current.activeGlassesMode);
    eng.applyHotspotVisuals();

    const sp = nextBuilt.spawnPoints[propsRef.current.activeSceneIndex] || nextBuilt.spawnPoints[0] || [0, 2];
    eng.player.root.position.set(sp[0], 0, sp[1]);

    const preset = nextBuilt.cameraPresets[propsRef.current.activeSceneIndex] || nextBuilt.cameraPresets[0];
    eng.camera.position.set(...preset.position);
    clampVecToRoom(eng.camera.position, nextBuilt.roomBounds);
    eng.controls.target.set(sp[0], 0.9, sp[1]);
    clampVecToRoom(eng.controls.target, nextBuilt.roomBounds);
    eng.controls.update();
    eng.transitionGoal = null;
  }, [caseId]);

  // 3. Rebuild 3D character mesh when selected characterId changes
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng) return;

    const prevPos = eng.player.root.position.clone();
    const prevRotY = eng.player.root.rotation.y;
    eng.scene.remove(eng.player.root);
    eng.player.dispose();
    disposeGroupResources(eng.player.root);

    const nextChar = createDetectiveCharacter3D(characterId, eng.textures.contactShadow);
    nextChar.root.position.copy(prevPos);
    nextChar.root.rotation.y = prevRotY;
    nextChar.root.visible = !propsRef.current.isFirstPerson;
    nextChar.setRimIntensity(propsRef.current.shaderSettings.rimIntensity);
    eng.scene.add(nextChar.root);
    eng.player = nextChar;
  }, [characterId]);

  // 4. Transition to sub-scene spawn & camera preset when tab changes
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng) return;
    setIsOverview(false);
    eng.goToPreset(activeSceneIndex, true);
  }, [activeSceneIndex]);

  // 5. Luminol UV lighting update
  useEffect(() => {
    engineRef.current?.applyGlassesState(activeGlassesMode);
  }, [activeGlassesMode]);

  // 6. Update collected/uncollected beacon visuals
  useEffect(() => {
    engineRef.current?.applyHotspotVisuals();
  }, [hotspots, evidenceList]);

  // 7. Sync live Unity URP & Custom Shader uniforms
  useEffect(() => {
    engineRef.current?.applyShaderSettings(shaderSettings, activeGlassesMode);
  }, [shaderSettings, activeGlassesMode]);

  // 8. Sync First-Person (1P) vs Third-Person (3P) perspective
  useEffect(() => {
    engineRef.current?.applyPerspectiveMode(isFirstPerson);
  }, [isFirstPerson]);

  const isHotspotCollected = (hs: Hotspot) => {
    if (!hs.evidenceIdGranted) return false;
    const ev = evidenceList.find((e) => e.id === hs.evidenceIdGranted);
    return Boolean(ev?.collected);
  };

  const applyPadDirs = (next: { up: boolean; down: boolean; left: boolean; right: boolean }) => {
    const cur = inputRef.current.pad;
    if (
      cur.up === next.up &&
      cur.down === next.down &&
      cur.left === next.left &&
      cur.right === next.right
    ) {
      return;
    }
    inputRef.current.pad = next;
    setPadUiState(next);
    if (next.up || next.down || next.left || next.right) {
      inputRef.current.walkTarget = null;
      if (engineRef.current) {
        engineRef.current.walkMarker.visible = false;
        engineRef.current.followPlayer = true;
        engineRef.current.transitionGoal = null;
      }
      setIsOverview(false);
    }
  };

  const updateDpadFromPointer = (clientX: number, clientY: number) => {
    const el = dpadRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist < 11) {
      applyPadDirs({ up: false, down: false, left: false, right: false });
      return;
    }
    applyPadDirs({
      up: dy < -11 && Math.abs(dy) >= Math.abs(dx) * 0.42,
      down: dy > 11 && Math.abs(dy) >= Math.abs(dx) * 0.42,
      left: dx < -11 && Math.abs(dx) >= Math.abs(dy) * 0.42,
      right: dx > 11 && Math.abs(dx) >= Math.abs(dy) * 0.42,
    });
  };

  const handleDpadPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    dpadPointerIdRef.current = e.pointerId;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if synthetic event lacks pointer capture
    }
    updateDpadFromPointer(e.clientX, e.clientY);
  };

  const handleDpadPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dpadPointerIdRef.current !== e.pointerId) return;
    e.preventDefault();
    updateDpadFromPointer(e.clientX, e.clientY);
  };

  const handleDpadPointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dpadPointerIdRef.current !== null && dpadPointerIdRef.current !== e.pointerId) return;
    dpadPointerIdRef.current = null;
    applyPadDirs({ up: false, down: false, left: false, right: false });
  };

  const setCamRotDir = (dir: 'left' | 'right', active: boolean) => {
    if (inputRef.current.camRot[dir] === active) return;
    inputRef.current.camRot[dir] = active;
    setCamRotUi({ ...inputRef.current.camRot });
  };

  const toggleMobileSprint = () => {
    setMobileSprint((prev) => {
      const next = !prev;
      inputRef.current.mobileSprint = next;
      return next;
    });
  };

  if (webglError) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center bg-slate-950 text-slate-300 p-6 text-center">
        <p className="text-sm font-bold text-red-400 mb-2">Trình duyệt chưa hỗ trợ WebGL 3D</p>
        <p className="text-xs text-slate-400">{webglError}</p>
      </div>
    );
  }

  return (
    <div ref={containerRef} className="relative w-full h-full bg-slate-950 overflow-hidden select-none">
      {/* Dedicated WebGL Mount (absolute inset-0 ensures 100% width & height fill) */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {/* Projected 3D Pin Buttons */}
      {hotspots.map((hs) => {
        const collected = isHotspotCollected(hs);
        return (
          <button
            key={hs.id}
            ref={(el) => {
              pinElsRef.current[hs.id] = el;
            }}
            onClick={() => onSelectHotspot(hs)}
            style={{ display: 'none', left: 0, top: 0 }}
            className={`absolute z-10 items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-bold shadow-lg transition-colors cursor-pointer whitespace-nowrap touch-manipulation ${
              collected
                ? 'bg-emerald-950/90 border-emerald-400 text-emerald-200 hover:bg-emerald-900'
                : 'bg-slate-900/92 border-red-500 text-white hover:bg-red-700'
            }`}
            title={hs.title}
          >
            {collected ? (
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            ) : (
              <Search className="w-3.5 h-3.5 text-red-400 shrink-0" />
            )}
            <span className="max-w-[150px] truncate">{hs.title}</span>
          </button>
        );
      })}

      {/* Hover Tooltip near Cursor */}
      {hoveredHotspot && (
        <div
          style={{
            left: Math.min(hoverScreenPos.x + 14, (containerRef.current?.clientWidth ?? 600) - 210),
            top: Math.max(hoverScreenPos.y - 54, 12),
          }}
          className="pointer-events-none absolute z-20 px-3 py-2 bg-slate-950/95 border border-amber-400/70 rounded-xl shadow-xl max-w-[220px]"
        >
          <div className="text-xs font-bold text-amber-300 leading-tight">{hoveredHotspot.title}</div>
          <div className="text-[10px] text-slate-300 mt-0.5">
            {isHotspotCollected(hoveredHotspot) ? '✓ Đã thu thập tang chứng' : 'Nhấp chuột để khảo sát 3D'}
          </div>
        </div>
      )}

      {/* Top-Left HUD: Desktop Guide + Mobile Compact Menu Toggle + Luminol Status */}
      <div className="absolute top-3 left-3 z-20 flex flex-col items-start gap-1.5 pointer-events-none">
        {/* Desktop Walk Hint */}
        <div className="hidden lg:flex items-center gap-2 px-2.5 py-1 bg-slate-950/88 border border-slate-700 rounded-lg text-[11px] font-mono text-slate-200 shadow-lg">
          <Footprints className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
          <span>WASD / Chạm sàn · C đổi góc 1P/3P · F Toàn màn hình</span>
        </div>

        {/* Mobile/Tablet Quick 3D Scene Menu Toggle (keeps bottom corners 100% open for thumbs) */}
        <div className="lg:hidden pointer-events-auto relative">
          <button
            onClick={() => setIsMobileMenuOpen((v) => !v)}
            className="flex items-center gap-1.5 min-h-[40px] px-2.5 py-1.5 bg-slate-950/90 border border-slate-700 hover:border-cyan-400 rounded-xl text-xs font-bold text-slate-100 shadow-xl cursor-pointer touch-manipulation whitespace-nowrap"
          >
            <Compass className="w-4 h-4 text-red-400 shrink-0" />
            <span>Khu {activeSceneIndex + 1} · Điều Khiển</span>
            {isMobileMenuOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>

          {isMobileMenuOpen && (
            <div className="mt-1.5 w-[240px] p-2 bg-slate-950/95 backdrop-blur-md border border-slate-700 rounded-xl shadow-2xl flex flex-col gap-1.5">
              <div className="grid grid-cols-3 gap-1">
                {[0, 1, 2].map((idx) => {
                  const active = !isOverview && activeSceneIndex === idx;
                  return (
                    <button
                      key={idx}
                      onClick={() => {
                        setIsOverview(false);
                        onChangeSceneIndex(idx);
                        engineRef.current?.goToPreset(idx, true);
                        setIsMobileMenuOpen(false);
                      }}
                      className={`py-2 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                        active
                          ? 'bg-red-600 border-red-400 text-white'
                          : 'bg-slate-900 border-slate-700 text-slate-300'
                      }`}
                    >
                      Khu {idx + 1}
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-2 gap-1">
                <button
                  onClick={() => {
                    setIsOverview(true);
                    engineRef.current?.goToPreset(-1, false);
                    setIsMobileMenuOpen(false);
                  }}
                  className={`py-2 px-2 rounded-lg text-[11px] font-bold border cursor-pointer ${
                    isOverview
                      ? 'bg-amber-600 border-amber-400 text-white'
                      : 'bg-slate-900 border-slate-700 text-slate-300'
                  }`}
                >
                  Toàn Cảnh
                </button>
                <button
                  onClick={() => {
                    setIsOverview(false);
                    engineRef.current?.goToPreset(activeSceneIndex, false);
                    setIsMobileMenuOpen(false);
                  }}
                  className="flex items-center justify-center gap-1 py-2 px-2 rounded-lg text-[11px] font-bold bg-slate-900 border border-slate-700 text-slate-300 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-amber-400" />
                  <span>Về NV</span>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-1">
                <button
                  onClick={() => setShowPins((v) => !v)}
                  className={`flex items-center justify-center gap-1 py-2 px-2 rounded-lg text-[11px] font-bold border cursor-pointer ${
                    showPins
                      ? 'bg-emerald-950/90 border-emerald-500/60 text-emerald-300'
                      : 'bg-slate-900 border-slate-700 text-slate-400'
                  }`}
                >
                  {showPins ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  <span>{showPins ? 'Ẩn Nhãn' : 'Hiện Nhãn'}</span>
                </button>
                <button
                  onClick={() => {
                    setShowMobileControls((v) => !v);
                    setIsMobileMenuOpen(false);
                  }}
                  className={`flex items-center justify-center gap-1 py-2 px-2 rounded-lg text-[11px] font-bold border cursor-pointer ${
                    showMobileControls
                      ? 'bg-cyan-950/90 border-cyan-500/60 text-cyan-300'
                      : 'bg-slate-900 border-slate-700 text-slate-400'
                  }`}
                >
                  <Gamepad2 className="w-3.5 h-3.5" />
                  <span>{showMobileControls ? 'Ẩn Phím' : 'Hiện Phím'}</span>
                </button>
              </div>

              <button
                onClick={() => {
                  setIsShaderModalOpen(true);
                  setIsMobileMenuOpen(false);
                }}
                className="flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-[11px] font-bold bg-slate-900 border border-slate-700 text-cyan-300 cursor-pointer"
              >
                <Sliders className="w-3.5 h-3.5 text-cyan-400" />
                <span>Unity &amp; Shader</span>
              </button>
            </div>
          )}
        </div>

        {activeGlassesMode && (
          <div className="flex items-center gap-2 px-2.5 py-1 bg-cyan-950/90 border border-cyan-400/70 rounded-lg text-[10px] sm:text-[11px] font-mono font-bold text-cyan-200 shadow-lg w-fit">
            <Sparkles className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
            <span>KÍNH LUMINOL 3D ĐANG BẬT</span>
          </div>
        )}
      </div>

      {/* Top-Right Dedicated Buttons: 1P/3P Perspective Toggle + Fullscreen Toggle */}
      <div className="absolute top-3 right-3 z-20 flex items-center gap-1.5 sm:gap-2">
        <button
          onClick={() => {
            setIsOverview(false);
            setIsFirstPerson((prev) => !prev);
          }}
          className={`flex items-center gap-1.5 min-h-[40px] px-2.5 sm:px-3 py-1.5 rounded-xl border text-xs font-bold shadow-xl cursor-pointer transition-colors touch-manipulation whitespace-nowrap shrink-0 ${
            isFirstPerson
              ? 'bg-cyan-600 border-cyan-300 text-white'
              : 'bg-slate-950/90 border-slate-700 text-slate-100 hover:border-cyan-400'
          }`}
          title="Đổi góc nhìn thứ nhất (1P) / thứ ba (3P) — Phím C"
        >
          <Eye className={`w-4 h-4 shrink-0 ${isFirstPerson ? 'text-white' : 'text-cyan-400'}`} />
          <span className="sm:hidden">{isFirstPerson ? '1P' : '3P'}</span>
          <span className="hidden sm:inline">{isFirstPerson ? 'Góc 1P (C)' : 'Góc 3P (C)'}</span>
        </button>

        {onToggleFullscreen && (
          <button
            onClick={onToggleFullscreen}
            className={`flex items-center gap-1.5 min-h-[40px] px-2.5 sm:px-3 py-1.5 rounded-xl border text-xs font-bold shadow-xl cursor-pointer transition-colors touch-manipulation whitespace-nowrap shrink-0 ${
              isFullscreen
                ? 'bg-cyan-600 border-cyan-300 text-white'
                : 'bg-slate-950/90 border-slate-700 text-slate-100 hover:border-cyan-400'
            }`}
            title={isFullscreen ? 'Thu nhỏ màn hình (Esc / F)' : 'Mở toàn màn hình (F)'}
          >
            {isFullscreen ? (
              <Minimize2 className="w-4 h-4 text-white shrink-0" />
            ) : (
              <Maximize2 className="w-4 h-4 text-cyan-400 shrink-0" />
            )}
            <span className="sm:hidden">{isFullscreen ? 'Thu Nhỏ' : 'Toàn MH'}</span>
            <span className="hidden sm:inline">{isFullscreen ? 'Thu Nhỏ (Esc)' : 'Toàn Màn Hình (F)'}</span>
          </button>
        )}
      </div>

      {/* MOBILE NAVIGATION CONTROLS — Bottom-Left Ergonomic Slide-Capable Cross D-Pad */}
      {showMobileControls && (
        <div
          ref={dpadRef}
          onPointerDown={handleDpadPointerDown}
          onPointerMove={handleDpadPointerMove}
          onPointerUp={handleDpadPointerEnd}
          onPointerCancel={handleDpadPointerEnd}
          onContextMenu={(e) => e.preventDefault()}
          aria-label="Phím điều hướng di chuyển nhân vật"
          className="absolute bottom-7 sm:bottom-8 left-3 z-20 w-[138px] h-[138px] sm:w-[146px] sm:h-[146px] rounded-full bg-slate-950/65 backdrop-blur-md border border-slate-700/80 shadow-2xl grid grid-cols-3 grid-rows-3 p-1.5 gap-1 touch-none select-none"
        >
          {/* Row 1: Up */}
          <div />
          <div
            className={`flex items-center justify-center rounded-xl border transition-all ${
              padUiState.up
                ? 'bg-cyan-500 border-cyan-200 text-slate-950 scale-95 shadow-lg shadow-cyan-500/40'
                : 'bg-slate-800/85 border-slate-600/80 text-slate-100'
            }`}
          >
            <ArrowUp className="w-5 h-5" />
          </div>
          <div />

          {/* Row 2: Left, Sprint Center, Right */}
          <div
            className={`flex items-center justify-center rounded-xl border transition-all ${
              padUiState.left
                ? 'bg-cyan-500 border-cyan-200 text-slate-950 scale-95 shadow-lg shadow-cyan-500/40'
                : 'bg-slate-800/85 border-slate-600/80 text-slate-100'
            }`}
          >
            <ArrowLeft className="w-5 h-5" />
          </div>
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              toggleMobileSprint();
            }}
            className={`flex items-center justify-center rounded-full border cursor-pointer transition-all ${
              mobileSprint
                ? 'bg-amber-500 border-amber-200 text-slate-950 shadow-lg shadow-amber-500/40'
                : 'bg-slate-900/95 border-slate-600 text-slate-300 hover:text-amber-300'
            }`}
            title={mobileSprint ? 'Đang bật chạy nhanh' : 'Bật/tắt chạy nhanh'}
          >
            <Zap className="w-4 h-4" />
          </button>
          <div
            className={`flex items-center justify-center rounded-xl border transition-all ${
              padUiState.right
                ? 'bg-cyan-500 border-cyan-200 text-slate-950 scale-95 shadow-lg shadow-cyan-500/40'
                : 'bg-slate-800/85 border-slate-600/80 text-slate-100'
            }`}
          >
            <ArrowRight className="w-5 h-5" />
          </div>

          {/* Row 3: Down */}
          <div />
          <div
            className={`flex items-center justify-center rounded-xl border transition-all ${
              padUiState.down
                ? 'bg-cyan-500 border-cyan-200 text-slate-950 scale-95 shadow-lg shadow-cyan-500/40'
                : 'bg-slate-800/85 border-slate-600/80 text-slate-100'
            }`}
          >
            <ArrowDown className="w-5 h-5" />
          </div>
          <div />
        </div>
      )}

      {/* MOBILE CAMERA ORBIT & ACTION KEYS — Bottom-Right Thumb Zone */}
      {showMobileControls && (
        <div
          onContextMenu={(e) => e.preventDefault()}
          className="absolute bottom-7 sm:bottom-8 right-3 z-20 flex flex-col items-end gap-2 select-none"
        >
          {nearbyHotspot && (
            <button
              onClick={() => onSelectHotspot(nearbyHotspot)}
              className="flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 bg-red-600 hover:bg-red-500 active:scale-95 border-2 border-amber-300 text-white rounded-xl text-xs font-bold shadow-2xl cursor-pointer transition-all touch-manipulation whitespace-nowrap"
            >
              <Search className="w-4 h-4 text-amber-200 shrink-0" />
              <span>Khảo Sát: {nearbyHotspot.title}</span>
            </button>
          )}

          <div className="flex items-center gap-2 p-1.5 rounded-2xl bg-slate-950/65 backdrop-blur-md border border-slate-700/80 shadow-2xl">
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                try {
                  e.currentTarget.setPointerCapture(e.pointerId);
                } catch {
                  // Ignore
                }
                setCamRotDir('left', true);
              }}
              onPointerUp={() => setCamRotDir('left', false)}
              onPointerCancel={() => setCamRotDir('left', false)}
              onPointerLeave={() => setCamRotDir('left', false)}
              className={`min-w-[46px] min-h-[46px] flex items-center justify-center rounded-xl border cursor-pointer touch-none transition-all ${
                camRotUi.left
                  ? 'bg-cyan-500 border-cyan-200 text-slate-950 scale-95'
                  : 'bg-slate-800/90 border-slate-600/80 text-slate-100'
              }`}
              title="Xoay góc nhìn sang trái"
              aria-label="Xoay góc nhìn sang trái"
            >
              <RotateCcw className="w-5 h-5" />
            </button>

            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                try {
                  e.currentTarget.setPointerCapture(e.pointerId);
                } catch {
                  // Ignore
                }
                setCamRotDir('right', true);
              }}
              onPointerUp={() => setCamRotDir('right', false)}
              onPointerCancel={() => setCamRotDir('right', false)}
              onPointerLeave={() => setCamRotDir('right', false)}
              className={`min-w-[46px] min-h-[46px] flex items-center justify-center rounded-xl border cursor-pointer touch-none transition-all ${
                camRotUi.right
                  ? 'bg-cyan-500 border-cyan-200 text-slate-950 scale-95'
                  : 'bg-slate-800/90 border-slate-600/80 text-slate-100'
              }`}
              title="Xoay góc nhìn sang phải"
              aria-label="Xoay góc nhìn sang phải"
            >
              <RotateCw className="w-5 h-5" />
            </button>
          </div>
        </div>
      )}

      {/* Desktop Collapsible Bottom 3D Control Dock (hidden on < lg where mobile HUD takes over cleanly) */}
      <div className="hidden lg:flex absolute bottom-6 left-1/2 -translate-x-1/2 z-20 flex-col items-center max-w-[97%]">
        {/* Proximity Action Prompt above Dock when Mobile Pad is hidden */}
        {nearbyHotspot && !showMobileControls && (
          <button
            onClick={() => onSelectHotspot(nearbyHotspot)}
            className="mb-1.5 flex items-center gap-2 px-3.5 py-1.5 bg-red-600 hover:bg-red-500 border-2 border-amber-300 text-white rounded-xl text-xs font-bold shadow-2xl cursor-pointer transition-colors"
          >
            <Search className="w-4 h-4 text-amber-200 shrink-0" />
            <span>[E] Khảo Sát: {nearbyHotspot.title}</span>
          </button>
        )}

        <button
          onClick={() => setIsDockCollapsed((v) => !v)}
          className="flex items-center gap-1.5 px-3 py-0.5 bg-slate-900/95 border border-slate-700 border-b-0 rounded-t-lg text-[10px] font-mono font-bold text-slate-300 hover:text-white cursor-pointer"
        >
          <Compass className="w-3 h-3 text-red-400" />
          <span>ĐIỀU KHIỂN 3D</span>
          {isDockCollapsed ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
        </button>

        {!isDockCollapsed && (
          <div className="flex flex-wrap items-center justify-center gap-1.5 p-1.5 bg-slate-950/90 border border-slate-700 rounded-xl shadow-2xl">
            {[0, 1, 2].map((idx) => {
              const active = !isOverview && activeSceneIndex === idx;
              return (
                <button
                  key={idx}
                  onClick={() => {
                    setIsOverview(false);
                    onChangeSceneIndex(idx);
                    engineRef.current?.goToPreset(idx, true);
                  }}
                  className={`px-2 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-red-600 border-red-400 text-white'
                      : 'bg-slate-900 border-slate-700 text-slate-300 hover:text-white hover:border-slate-500'
                  }`}
                >
                  Khu {idx + 1}
                </button>
              );
            })}

            <button
              onClick={() => {
                setIsOverview(true);
                engineRef.current?.goToPreset(-1, false);
              }}
              className={`px-2 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer whitespace-nowrap ${
                isOverview
                  ? 'bg-amber-600 border-amber-400 text-white'
                  : 'bg-slate-900 border-slate-700 text-slate-300 hover:text-white hover:border-slate-500'
              }`}
            >
              Toàn Cảnh
            </button>

            <button
              onClick={() => {
                setIsOverview(false);
                engineRef.current?.goToPreset(activeSceneIndex, false);
              }}
              className="flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold bg-slate-900 border border-slate-700 text-slate-300 hover:text-white hover:border-slate-500 cursor-pointer whitespace-nowrap"
              title="Đưa góc quay về nhân vật"
            >
              <RotateCcw className="w-3.5 h-3.5 text-amber-400" />
              <span>Theo Nhân Vật</span>
            </button>

            <button
              onClick={() => {
                setIsOverview(false);
                setIsFirstPerson((v) => !v);
              }}
              className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold border cursor-pointer whitespace-nowrap ${
                isFirstPerson
                  ? 'bg-cyan-600 border-cyan-400 text-white'
                  : 'bg-slate-900 border-slate-700 text-slate-300 hover:text-white'
              }`}
              title="Chuyển góc nhìn thứ nhất (1P) / thứ ba (3P) — Phím C"
            >
              <Eye className="w-3.5 h-3.5 text-cyan-300" />
              <span>{isFirstPerson ? '1P' : '3P'}</span>
            </button>

            <button
              onClick={() => setShowPins((v) => !v)}
              className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold border cursor-pointer whitespace-nowrap ${
                showPins
                  ? 'bg-emerald-950/90 border-emerald-500/60 text-emerald-300'
                  : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-white'
              }`}
              title="Hiện hoặc ẩn nhãn vật chứng 3D"
            >
              {showPins ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              <span>{showPins ? 'Ẩn Nhãn' : 'Hiện Nhãn'}</span>
            </button>

            <button
              onClick={() => setShowMobileControls((v) => !v)}
              className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold border cursor-pointer whitespace-nowrap ${
                showMobileControls
                  ? 'bg-cyan-950/90 border-cyan-500/60 text-cyan-200'
                  : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-white'
              }`}
              title="Bật/tắt phím điều hướng cảm ứng Mobile trên màn hình"
            >
              <Gamepad2 className="w-3.5 h-3.5 text-cyan-400" />
              <span>Phím Mobile</span>
            </button>

            <button
              onClick={() => setIsShaderModalOpen(true)}
              className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold border cursor-pointer transition-colors whitespace-nowrap ${
                shaderSettings.preset !== 'UNITY_URP'
                  ? 'bg-cyan-950/90 border-cyan-400 text-cyan-200'
                  : 'bg-slate-900 border-slate-700 text-cyan-300 hover:text-white hover:border-cyan-500/60'
              }`}
              title="Cấu hình Unity URP, Bầu Trời & Custom GLSL Shaders"
            >
              <Sliders className="w-3.5 h-3.5 text-cyan-400" />
              <span>Unity &amp; Shader</span>
            </button>
          </div>
        )}
      </div>

      <UnityShaderPackModal
        isOpen={isShaderModalOpen}
        onClose={() => setIsShaderModalOpen(false)}
        settings={shaderSettings}
        onUpdateSettings={setShaderSettings}
      />
    </div>
  );
};
