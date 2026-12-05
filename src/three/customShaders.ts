import * as THREE from 'three';
import type { EnvironmentPresetMode } from './skyboxEnvironment';

export type ShaderPresetMode = 'UNITY_URP' | 'ANIME_TOON' | 'DETECTIVE_NOIR';

export interface ShaderSettings {
  preset: ShaderPresetMode;
  environment: EnvironmentPresetMode;
  bloomStrength: number;
  lightShaftIntensity: number;
  rimIntensity: number;
}

export const DEFAULT_SHADER_SETTINGS: ShaderSettings = {
  preset: 'UNITY_URP',
  environment: 'PROCEDURAL_SKY',
  bloomStrength: 0.16,
  lightShaftIntensity: 0.25,
  rimIntensity: 0.26,
};

/**
 * Custom Post-Processing ShaderPass mimicking Unity URP Volume Profiles:
 * - Mode 0 (UNITY_URP): Filmic contrast, subtle cinema vignette, UV cyan boost
 * - Mode 1 (ANIME_TOON): Cel-shaded luminance quantization + Sobel ink edges + vibrant color pop
 * - Mode 2 (DETECTIVE_NOIR): High-contrast Noir monochrome preserving Crimson Red clues & Luminol Cyan
 */
export const UnityPostProcessShader = {
  uniforms: {
    tDiffuse: { value: null },
    uResolution: { value: new THREE.Vector2(1280, 720) },
    uMode: { value: 0 },
    uTime: { value: 0 },
    uLuminol: { value: 0.0 },
    uVignette: { value: 0.26 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec2 uResolution;
    uniform int uMode;
    uniform float uTime;
    uniform float uLuminol;
    uniform float uVignette;
    varying vec2 vUv;

    float getLuma(vec3 c) {
      return dot(c, vec3(0.299, 0.587, 0.114));
    }

    void main() {
      vec4 tex = texture2D(tDiffuse, vUv);
      vec3 col = tex.rgb;

      if (uMode == 1) {
        // ANIME_TOON: Stylized cel ramp + crisp ink outline without harsh brightness boost
        vec2 px = 1.15 / max(uResolution, vec2(1.0));
        float tl = getLuma(texture2D(tDiffuse, vUv + vec2(-px.x,  px.y)).rgb);
        float tr = getLuma(texture2D(tDiffuse, vUv + vec2( px.x,  px.y)).rgb);
        float bl = getLuma(texture2D(tDiffuse, vUv + vec2(-px.x, -px.y)).rgb);
        float br = getLuma(texture2D(tDiffuse, vUv + vec2( px.x, -px.y)).rgb);
        float edge = abs(tl - br) + abs(tr - bl);
        float outline = smoothstep(0.18, 0.45, edge);

        float luma = max(getLuma(col), 0.001);
        float cel = floor(luma * 5.0 + 0.35) / 5.0;
        col = col * mix(1.0, cel / luma, 0.38);
        col = mix(col, vec3(0.04, 0.05, 0.09), outline * 0.58);
      } else if (uMode == 2) {
        // DETECTIVE_NOIR: Selective Crimson Red + Luminol Cyan preservation
        float luma = getLuma(col);
        vec3 mono = vec3(pow(luma, 1.12));
        float redMask = smoothstep(0.14, 0.36, col.r - max(col.g, col.b));
        float cyanMask = smoothstep(0.12, 0.35, min(col.g, col.b) - col.r) * max(uLuminol, 0.35);
        float keep = clamp(redMask + cyanMask, 0.0, 1.0);
        col = mix(mono, col * 1.05, keep);
      } else {
        // UNITY_URP: Soft balanced contrast without blown-out highlights
        col = mix(col, smoothstep(0.0, 1.0, col), 0.05);
      }

      // Gentle UV forensic scanline shimmer when Luminol is active
      if (uLuminol > 0.1) {
        float scan = sin(vUv.y * 160.0 - uTime * 5.5) * 0.5 + 0.5;
        col += vec3(0.0, 0.014, 0.03) * scan * uLuminol;
      }

      // Vignette
      vec2 centered = vUv - 0.5;
      float dist = dot(centered, centered);
      col *= 1.0 - dist * uVignette;

      gl_FragColor = vec4(clamp(col, 0.0, 1.0), tex.a);
    }
  `,
};

/**
 * Volumetric God-Ray / Light Shaft ShaderMaterial
 */
export function createLightShaftMaterial(colorHex: number, opacity = 0.09): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: opacity },
      uIntensity: { value: 0.25 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uIntensity;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;

      void main() {
        float beamFade = smoothstep(0.0, 0.85, vUv.y) * smoothstep(1.0, 0.72, vUv.y);
        float edgeFade = sin(vUv.x * 3.14159265);
        float fresnel = pow(abs(dot(normalize(vNormal), normalize(vViewDir))), 1.4);
        float shimmer = 0.85 + 0.15 * sin(vUv.y * 14.0 - uTime * 1.4 + vUv.x * 6.0);
        float alpha = beamFade * edgeFade * fresnel * shimmer * uOpacity * uIntensity;
        gl_FragColor = vec4(uColor, clamp(alpha, 0.0, 0.24));
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
}

/**
 * Holographic Forensic UV Scan Sweep Wave ShaderMaterial (Luminol floor pulse)
 */
export function createLuminolSweepMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uActive: { value: 0.0 },
      uColor: { value: new THREE.Color(0x22d3ee) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uActive;
      uniform vec3 uColor;
      varying vec2 vUv;

      void main() {
        if (uActive <= 0.01) discard;
        vec2 p = (vUv - 0.5) * 2.0;
        float dist = length(p);
        if (dist > 1.0) discard;

        float waveRadius = fract(uTime * 0.36);
        float ring = smoothstep(0.05, 0.0, abs(dist - waveRadius));

        // Subtle forensic grid lines
        vec2 grid = abs(fract(vUv * 24.0 - 0.5) - 0.5) / 0.06;
        float gridLine = 1.0 - min(min(grid.x, grid.y), 1.0);

        float radialFade = 1.0 - smoothstep(0.7, 1.0, dist);
        float alpha = (ring * 0.28 + gridLine * 0.06) * radialFade * uActive;
        gl_FragColor = vec4(uColor, clamp(alpha, 0.0, 0.28));
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
}

/**
 * Extends MeshStandardMaterial with animated concentric water ripples & caustics (Case 3 Koi Pond)
 */
export function applyWaterRippleShader(material: THREE.MeshStandardMaterial) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = { value: 0 };
    material.userData.customShader = shader;

    shader.vertexShader =
      'uniform float uTime;\nvarying vec2 vWaterUv;\n' +
      shader.vertexShader
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           vWaterUv = uv;
           float rippleD = length(uv - vec2(0.5));
           transformed.y += sin(rippleD * 34.0 - uTime * 3.2) * 0.014;`
        );

    shader.fragmentShader =
      'uniform float uTime;\nvarying vec2 vWaterUv;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
         float rDist = length(vWaterUv - vec2(0.5));
         float caustic = sin(rDist * 40.0 - uTime * 3.4) * 0.5 + 0.5;
         float shimmer = sin(vWaterUv.x * 26.0 + uTime * 2.1) * cos(vWaterUv.y * 26.0 - uTime * 1.7);
         diffuseColor.rgb += vec3(0.08, 0.24, 0.34) * pow(caustic, 3.0) * 0.65;
         diffuseColor.rgb += vec3(0.12, 0.25, 0.32) * max(shimmer, 0.0) * 0.25;`
      );
  };
  material.customProgramCacheKey = () => 'koi-water-ripple-pbr-v1';
}

/**
 * Extends MeshStandardMaterial with Unity URP Fresnel Rim Light (characters & props)
 */
export function applyUnityRimShader(
  material: THREE.MeshStandardMaterial,
  rimColorHex = 0x38bdf8,
  initialRimIntensity = 0.26
) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uRimColor = { value: new THREE.Color(rimColorHex) };
    shader.uniforms.uRimIntensity = { value: initialRimIntensity };
    material.userData.rimShader = shader;

    shader.fragmentShader =
      'uniform vec3 uRimColor;\nuniform float uRimIntensity;\n' +
      shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
         vec3 rimViewDir = normalize(vViewPosition);
         float rimFactor = 1.0 - saturate(dot(normal, rimViewDir));
         totalEmissiveRadiance += uRimColor * pow(rimFactor, 3.4) * uRimIntensity;`
      );
  };
  material.customProgramCacheKey = () => `unity-urp-rim-${rimColorHex}`;
}

export const UNITY_URP_SHADER_CODE = `Shader "ConanDetective/URP_LuminolForensicRim"
{
    Properties
    {
        _BaseColor ("Base Color", Color) = (0.12, 0.25, 0.58, 1)
        _RimColor ("Unity Rim Fresnel Color", Color) = (0.22, 0.82, 0.98, 1)
        _RimPower ("Rim Power", Range(1.0, 8.0)) = 3.0
        _RimStrength ("Rim Strength", Range(0.0, 2.5)) = 0.85
        _LuminolUV ("Luminol UV Active", Range(0.0, 1.0)) = 0.0
    }
    SubShader
    {
        Tags { "RenderType"="Opaque" "RenderPipeline"="UniversalPipeline" }
        Pass
        {
            HLSLPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Lighting.hlsl"

            struct Attributes { float4 positionOS : POSITION; float3 normalOS : NORMAL; };
            struct Varyings { float4 positionHCS : SV_POSITION; float3 normalWS : TEXCOORD0; float3 viewDirWS : TEXCOORD1; };

            CBUFFER_START(UnityPerMaterial)
                half4 _BaseColor; half4 _RimColor;
                float _RimPower; float _RimStrength; float _LuminolUV;
            CBUFFER_END

            Varyings vert(Attributes IN)
            {
                Varyings OUT;
                VertexPositionInputs pos = GetVertexPositionInputs(IN.positionOS.xyz);
                OUT.positionHCS = pos.positionCS;
                OUT.normalWS = TransformObjectToWorldNormal(IN.normalOS);
                OUT.viewDirWS = GetWorldSpaceNormalizeViewDir(pos.positionWS);
                return OUT;
            }

            half4 frag(Varyings IN) : SV_Target
            {
                Light mainLight = GetMainLight();
                float ndotl = saturate(dot(normalize(IN.normalWS), mainLight.direction));
                float fresnel = pow(1.0 - saturate(dot(normalize(IN.normalWS), normalize(IN.viewDirWS))), _RimPower);
                half3 lit = _BaseColor.rgb * (ndotl * mainLight.color + 0.28);
                half3 rim = _RimColor.rgb * fresnel * (_RimStrength + _LuminolUV * 1.4);
                return half4(lit + rim, 1.0);
            }
            ENDHLSL
        }
    }
}`;

export const UNITY_WALK_CONTROLLER_CS = `using UnityEngine;

[RequireComponent(typeof(CharacterController))]
public class DetectiveWalkController : MonoBehaviour
{
    public float walkSpeed = 2.75f;
    public float sprintSpeed = 4.4f;
    public float interactRange = 1.9f;
    public Transform cameraTransform;

    private CharacterController _controller;

    void Awake() => _controller = GetComponent<CharacterController>();

    void Update()
    {
        float h = Input.GetAxis("Horizontal");
        float v = Input.GetAxis("Vertical");
        Vector3 forward = Vector3.ProjectOnPlane(cameraTransform.forward, Vector3.up).normalized;
        Vector3 right = Vector3.ProjectOnPlane(cameraTransform.right, Vector3.up).normalized;
        Vector3 move = (forward * v + right * h).normalized;

        if (move.sqrMagnitude > 0.01f)
        {
            float speed = Input.GetKey(KeyCode.LeftShift) ? sprintSpeed : walkSpeed;
            _controller.SimpleMove(move * speed);
            transform.rotation = Quaternion.Slerp(transform.rotation, Quaternion.LookRotation(move), Time.deltaTime * 12f);
        }

        if (Input.GetKeyDown(KeyCode.E))
        {
            TryInspectNearestClue();
        }
    }

    void TryInspectNearestClue()
    {
        Collider[] hits = Physics.OverlapSphere(transform.position, interactRange);
        foreach (var hit in hits)
        {
            if (hit.CompareTag("EvidenceHotspot"))
            {
                hit.SendMessage("OnInspectClue", SendMessageOptions.DontRequireReceiver);
                break;
            }
        }
    }
}`;
