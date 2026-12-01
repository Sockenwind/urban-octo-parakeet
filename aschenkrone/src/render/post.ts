import * as THREE from 'three';

/** Colour grade + vignette + hurt pulse + darkness + film grain (runs before tone mapping, in linear HDR). */
export const GradeShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uTime: { value: 0 },
    uAspect: { value: 1.6 },
    uHurt: { value: 0 },
    uDark: { value: 0 },
    uGrain: { value: 0.035 },
    uFade: { value: 0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime, uAspect, uHurt, uDark, uGrain, uFade;
    varying vec2 vUv;
    void main() {
      vec3 col = texture2D(tDiffuse, vUv).rgb;
      float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
      // split toning: shadows towards violet, lights towards orange
      vec3 shadowTint = vec3(0.86, 0.82, 1.12);
      vec3 lightTint = vec3(1.1, 1.0, 0.86);
      col *= mix(shadowTint, lightTint, smoothstep(0.02, 0.5, lum));
      vec2 d = vUv - 0.5;
      d.x *= uAspect;
      float r = length(d);
      float vig = smoothstep(1.05 - uDark * 0.35, 0.28 - uDark * 0.12, r);
      col *= mix(0.25, 1.0, vig);
      float edge = smoothstep(0.35, 0.95, r);
      col = mix(col, col * vec3(0.35, 0.05, 0.05) + vec3(0.32, 0.0, 0.0) * edge, clamp(uHurt, 0.0, 1.0) * edge);
      float g = fract(sin(dot(vUv * vec2(1213.1, 871.7) + fract(uTime * 7.13) * 91.3, vec2(12.9898, 78.233))) * 43758.5453);
      col += (g - 0.5) * uGrain * (0.25 + lum);
      col *= 1.0 - uFade;
      gl_FragColor = vec4(max(col, 0.0), 1.0);
    }
  `,
};
