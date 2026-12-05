import * as THREE from 'three';

export type EnvironmentPresetMode =
  | 'PROCEDURAL_SKY'
  | 'CYBERPUNK_SPACE'
  | 'INDUSTRIAL_LAB'
  | 'MINIMAL_SLATE_FOG';

export interface SkyboxEnvironmentRig {
  root: THREE.Group;
  applyMode: (mode: EnvironmentPresetMode, uvOn: boolean, scene: THREE.Scene) => void;
  update: (elapsed: number) => void;
  dispose: () => void;
}

/**
 * 1. Procedural Daylight / Golden Sunset Sky Dome GLSL Shader (clouds + soft sun + horizon blend)
 */
function createProceduralSkyMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uLuminol: { value: 0.0 },
      uTopColor: { value: new THREE.Color(0x284b7e) },
      uMidColor: { value: new THREE.Color(0x5b7da6) },
      uHorizonColor: { value: new THREE.Color(0xd69f76) },
      uSunDir: { value: new THREE.Vector3(0.55, 0.24, -0.78).normalize() },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(worldPos.xyz);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uLuminol;
      uniform vec3 uTopColor;
      uniform vec3 uMidColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uSunDir;
      varying vec3 vWorldDir;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash21(i + vec2(0.0, 0.0)), hash21(i + vec2(1.0, 0.0)), u.x),
          mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p = p * 2.05 + vec2(1.7, 9.2);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        float h = clamp(dir.y, -0.25, 1.0);
        float upMix = smoothstep(-0.04, 0.28, h);
        float zenithMix = smoothstep(0.22, 0.85, h);

        vec3 sky = mix(uHorizonColor, uMidColor, upMix);
        sky = mix(sky, uTopColor, zenithMix);

        // Soft warm sun glow (kept subtle to prevent glare)
        float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
        sky += vec3(0.42, 0.28, 0.14) * pow(sunDot, 10.0);
        sky += vec3(0.32, 0.26, 0.18) * smoothstep(0.996, 0.9995, sunDot);

        // Drifting procedural clouds above horizon
        if (dir.y > 0.02) {
          vec2 cloudUv = dir.xz / (dir.y + 0.18) * 1.45 + vec2(uTime * 0.015, uTime * 0.008);
          float c = fbm(cloudUv);
          float cloudMask = smoothstep(0.48, 0.78, c) * smoothstep(0.02, 0.22, dir.y);
          vec3 cloudCol = mix(vec3(0.92, 0.82, 0.74), vec3(0.84, 0.89, 0.96), zenithMix);
          sky = mix(sky, cloudCol, cloudMask * 0.42);
        }

        // Luminol UV tint shift when forensic glasses are enabled
        if (uLuminol > 0.1) {
          vec3 uvNight = mix(vec3(0.05, 0.09, 0.22), vec3(0.02, 0.04, 0.12), zenithMix);
          sky = mix(sky, uvNight, uLuminol * 0.85);
        }

        gl_FragColor = vec4(sky, 1.0);
      }
    `,
    side: THREE.BackSide,
    depthWrite: false,
  });
}

/**
 * 2. Procedural Cyberpunk / Sci-Fi Space Skybox GLSL Shader (Milky Way, deep blue-violet nebula, twinkling stars)
 */
function createCyberpunkSpaceMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uLuminol: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(worldPos.xyz);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uLuminol;
      varying vec3 vWorldDir;

      float hash31(vec3 p) {
        p = fract(p * 0.1031);
        p += dot(p, p.yzx + 33.33);
        return fract((p.x + p.y) * p.z);
      }

      float noise2(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        float a = fract(sin(dot(i, vec2(127.1, 311.7))) * 43758.5453);
        float b = fract(sin(dot(i + vec2(1.0, 0.0), vec2(127.1, 311.7))) * 43758.5453);
        float c = fract(sin(dot(i + vec2(0.0, 1.0), vec2(127.1, 311.7))) * 43758.5453);
        float d = fract(sin(dot(i + vec2(1.0, 1.0), vec2(127.1, 311.7))) * 43758.5453);
        return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        vec2 uv = vec2(atan(dir.z, dir.x) * 1.6, dir.y * 3.0);

        // Deep cosmic base
        vec3 col = mix(vec3(0.03, 0.04, 0.10), vec3(0.07, 0.05, 0.18), smoothstep(-0.2, 0.7, dir.y));

        // Tilted Milky Way & Nebula clouds
        float band = exp(-pow((dir.y * 0.75 + dir.x * 0.35 - 0.15) * 3.2, 2.0));
        float neb1 = noise2(uv * 2.2 + vec2(uTime * 0.008, 0.0));
        float neb2 = noise2(uv * 4.5 - vec2(0.0, uTime * 0.006));
        float nebMix = neb1 * 0.6 + neb2 * 0.4;

        vec3 violetNeb = vec3(0.24, 0.10, 0.42);
        vec3 cyanNeb = vec3(0.04, 0.24, 0.38);
        col += violetNeb * band * nebMix * 0.65;
        col += cyanNeb * smoothstep(0.45, 0.85, neb2) * 0.38;

        // Sharp twinkling procedural stars
        vec3 cell = floor(dir * 95.0);
        float starRnd = hash31(cell);
        if (starRnd > 0.986) {
          float twinkle = 0.55 + 0.45 * sin(uTime * 2.4 + starRnd * 120.0);
          vec3 starCol = mix(vec3(0.7, 0.85, 1.0), vec3(0.95, 0.8, 1.0), fract(starRnd * 73.0));
          col += starCol * twinkle * 0.65;
        }

        // Subtle UV boost
        col += vec3(0.0, 0.04, 0.08) * uLuminol;

        gl_FragColor = vec4(col, 1.0);
      }
    `,
    side: THREE.BackSide,
    depthWrite: false,
  });
}

/**
 * 3. 3D Industrial Factory / Forensics Lab Surrounding Hall (Option 3)
 */
function createIndustrialEnclosure(): THREE.Group {
  const hall = new THREE.Group();

  const wallMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.85,
    metalness: 0.18,
    side: THREE.BackSide,
  });
  const trussMat = new THREE.MeshStandardMaterial({
    color: 0x2a364b,
    roughness: 0.65,
    metalness: 0.45,
  });
  const neonCyanMat = new THREE.MeshStandardMaterial({
    color: 0x22d3ee,
    emissive: new THREE.Color(0x0891b2),
    emissiveIntensity: 0.65,
    roughness: 0.3,
  });
  const neonAmberMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: new THREE.Color(0xd97706),
    emissiveIntensity: 0.52,
    roughness: 0.3,
  });

  // Expansive outer laboratory/warehouse hull surrounding the play space
  const outerShell = new THREE.Mesh(new THREE.BoxGeometry(36, 13, 30), wallMat);
  outerShell.position.set(0.5, 5.5, 0);
  hall.add(outerShell);

  // Outer floor skirt so play stage sits seamlessly inside the larger facility floor
  const outerFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(36, 30),
    new THREE.MeshStandardMaterial({ color: 0x161f30, roughness: 0.88, metalness: 0.12 })
  );
  outerFloor.rotation.x = -Math.PI / 2;
  outerFloor.position.set(0.5, -0.21, 0);
  hall.add(outerFloor);

  // Structural pillars & industrial ceiling beams
  for (let x = -14; x <= 14; x += 7) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.55, 29), trussMat);
    beam.position.set(x, 10.6, 0);
    hall.add(beam);

    const lightStrip = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 18), neonCyanMat);
    lightStrip.position.set(x, 10.3, 0);
    hall.add(lightStrip);

    [-13.8, 13.8].forEach((zPos) => {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.65, 11.5, 0.65), trussMat);
      col.position.set(x, 5.5, zPos);
      hall.add(col);
    });
  }

  // Subtle horizontal neon wall accent strips
  const backNeon = new THREE.Mesh(new THREE.BoxGeometry(32, 0.09, 0.09), neonAmberMat);
  backNeon.position.set(0.5, 3.9, -14.8);
  hall.add(backNeon);

  const rightNeon = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 26), neonCyanMat);
  rightNeon.position.set(18.3, 3.9, 0);
  hall.add(rightNeon);

  const leftNeon = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 26), neonCyanMat);
  leftNeon.position.set(-17.3, 3.9, 0);
  hall.add(leftNeon);

  return hall;
}

export function createSkyboxEnvironmentRig(): SkyboxEnvironmentRig {
  const root = new THREE.Group();

  // 1. Procedural Sky Dome
  const skyMat = createProceduralSkyMaterial();
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(52, 32, 20), skyMat);
  skyDome.visible = false;
  root.add(skyDome);

  // 2. Cyberpunk Space Dome + 3D Star Particles
  const spaceMat = createCyberpunkSpaceMaterial();
  const spaceDome = new THREE.Mesh(new THREE.SphereGeometry(52, 32, 20), spaceMat);
  spaceDome.visible = false;
  root.add(spaceDome);

  const starCount = 320;
  const starPositions = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(Math.random() * 0.88 + 0.08); // mostly upper hemisphere
    const r = 22 + Math.random() * 18;
    starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPositions[i * 3 + 1] = r * Math.cos(phi) - 1.5;
    starPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  const starPoints = new THREE.Points(
    starGeo,
    new THREE.PointsMaterial({ color: 0xc4b5fd, size: 0.16, transparent: true, opacity: 0.75 })
  );
  starPoints.visible = false;
  root.add(starPoints);

  // 3. Industrial / Forensics Lab Enclosure
  const industrialHall = createIndustrialEnclosure();
  industrialHall.visible = false;
  root.add(industrialHall);

  // 4. Soft Infinite Horizon Blend Plane (sits subtly below scene floor so Fog blends floor edges seamlessly)
  const horizonSkirtMat = new THREE.MeshBasicMaterial({
    color: 0x3b4d6b,
    transparent: true,
    opacity: 0.38,
    depthWrite: false,
  });
  const horizonSkirt = new THREE.Mesh(new THREE.RingGeometry(7.2, 46, 48), horizonSkirtMat);
  horizonSkirt.rotation.x = -Math.PI / 2;
  horizonSkirt.position.set(0.5, -0.22, 0);
  root.add(horizonSkirt);

  let currentMode: EnvironmentPresetMode = 'PROCEDURAL_SKY';

  return {
    root,
    applyMode: (mode: EnvironmentPresetMode, uvOn: boolean, scene: THREE.Scene) => {
      currentMode = mode;
      skyDome.visible = mode === 'PROCEDURAL_SKY';
      spaceDome.visible = mode === 'CYBERPUNK_SPACE';
      starPoints.visible = mode === 'CYBERPUNK_SPACE';
      industrialHall.visible = mode === 'INDUSTRIAL_LAB';
      horizonSkirt.visible = mode !== 'INDUSTRIAL_LAB';

      skyMat.uniforms.uLuminol.value = uvOn ? 1.0 : 0.0;
      spaceMat.uniforms.uLuminol.value = uvOn ? 1.0 : 0.0;

      if (mode === 'PROCEDURAL_SKY') {
        const fogCol = uvOn ? 0x0a132b : 0x8ea0b5;
        scene.background = new THREE.Color(fogCol);
        scene.fog = new THREE.Fog(fogCol, 11, 30);
        horizonSkirtMat.color.setHex(uvOn ? 0x091326 : 0x5d6e82);
        horizonSkirtMat.opacity = 0.45;
      } else if (mode === 'CYBERPUNK_SPACE') {
        const fogCol = uvOn ? 0x06091e : 0x0d1026;
        scene.background = new THREE.Color(fogCol);
        scene.fog = new THREE.FogExp2(fogCol, 0.036);
        horizonSkirtMat.color.setHex(0x111530);
        horizonSkirtMat.opacity = 0.55;
      } else if (mode === 'INDUSTRIAL_LAB') {
        const fogCol = uvOn ? 0x060b20 : 0x141d2e;
        scene.background = new THREE.Color(fogCol);
        scene.fog = new THREE.Fog(fogCol, 10, 29);
      } else {
        // MINIMAL_SLATE_FOG (lightweight slate-blue + matching seamless Fog)
        const fogCol = uvOn ? 0x0c1630 : 0x4b607a;
        scene.background = new THREE.Color(fogCol);
        scene.fog = new THREE.Fog(fogCol, 9, 27);
        horizonSkirtMat.color.setHex(fogCol);
        horizonSkirtMat.opacity = 0.6;
      }
    },
    update: (elapsed: number) => {
      if (currentMode === 'PROCEDURAL_SKY') {
        skyMat.uniforms.uTime.value = elapsed;
      } else if (currentMode === 'CYBERPUNK_SPACE') {
        spaceMat.uniforms.uTime.value = elapsed;
        starPoints.rotation.y = elapsed * 0.012;
      }
    },
    dispose: () => {
      root.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
        if (mesh.material) {
          if (Array.isArray(mesh.material)) mesh.material.forEach((m) => m.dispose());
          else mesh.material.dispose();
        }
      });
    },
  };
}
