import * as THREE from 'three';

export interface FigureUniforms {
  uAdd: { value: THREE.Color };
  uFlash: { value: number };
  uDark: { value: number };
  uDissolve: { value: number };
  uGlow: { value: number };
  /** See-through hole around the hero: screen x, y (render-target pixels), radius, window depth (0 = off). */
  uHole: { value: THREE.Vector4 };
}

export type FigureMaterial = THREE.MeshStandardMaterial & { userData: { u: FigureUniforms } };

/**
 * Flat-shaded vertex-colour material shared by all procedural models.
 * Extras: per-vertex glow (attribute `glow`), additive emissive (hit flash / hover),
 * darkness (figure turns into a silhouette outside light) and a blocky dissolve.
 */
export function makeFigureMaterial(opts: { roughness?: number; metalness?: number; transparent?: boolean; opacity?: number; uniforms?: FigureUniforms } = {}): FigureMaterial {
  const u: FigureUniforms = opts.uniforms ?? {
    uAdd: { value: new THREE.Color(0, 0, 0) },
    uFlash: { value: 0 },
    uDark: { value: 0 },
    uDissolve: { value: 0 },
    uGlow: { value: 1 },
    uHole: { value: new THREE.Vector4(0, 0, 0, 0) },
  };
  const m = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: opts.roughness ?? 0.78,
    metalness: opts.metalness ?? 0.15,
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1,
  }) as FigureMaterial;
  m.userData.u = u;
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uAdd = u.uAdd;
    shader.uniforms.uFlash = u.uFlash;
    shader.uniforms.uDark = u.uDark;
    shader.uniforms.uDissolve = u.uDissolve;
    shader.uniforms.uGlow = u.uGlow;
    shader.uniforms.uHole = u.uHole;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute float glow;\nvarying float vGlow;\nvarying vec3 vObjPos;',
      )
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = glow;\nvObjPos = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform vec3 uAdd;\nuniform float uFlash;\nuniform float uDark;\nuniform float uDissolve;\nuniform float uGlow;\nuniform vec4 uHole;\nvarying float vGlow;\nvarying vec3 vObjPos;',
      )
      .replace(
        '#include <clipping_planes_fragment>',
        `#include <clipping_planes_fragment>
        float dn = fract(sin(dot(floor(vObjPos * 9.0), vec3(12.9898, 78.233, 37.719))) * 43758.5453);
        if (uDissolve > 0.0 && dn < uDissolve) discard;
        if (uHole.z > 0.0 && gl_FragCoord.z < uHole.w) {
          float hr = length(gl_FragCoord.xy - uHole.xy) / uHole.z;
          float dith = mod(floor(gl_FragCoord.x) + 2.0 * floor(gl_FragCoord.y), 4.0) * 0.25;
          if (hr < 0.7 || (hr < 1.0 && dith >= (hr - 0.7) / 0.3)) discard;
        }`,
      )
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= 1.0 - 0.93 * uDark;')
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        #ifdef USE_COLOR
        totalEmissiveRadiance += vColor.rgb * vGlow * uGlow * 2.2;
        #endif
        totalEmissiveRadiance += uAdd;
        totalEmissiveRadiance += (diffuseColor.rgb * 1.6 + vec3(0.05, 0.035, 0.02)) * uFlash;
        if (uDissolve > 0.0 && dn < uDissolve + 0.07) totalEmissiveRadiance += vec3(2.4, 0.8, 0.15);`,
      );
  };
  m.customProgramCacheKey = () => 'figure-v2' + (m.transparent ? 't' : '');
  return m;
}

/** A second material with the same settings and the same uniforms (skinned body beside rigid weapon and shield). */
export function twinFigureMaterial(m: FigureMaterial): FigureMaterial {
  return makeFigureMaterial({ roughness: m.roughness, metalness: m.metalness, transparent: m.transparent, opacity: m.opacity, uniforms: m.userData.u });
}
