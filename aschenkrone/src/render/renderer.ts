import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import type { Quality } from '../core/config';
import { PAL } from '../art/palette';
import { GradeShader } from './post';

export function hasWebGL2(): boolean {
  try {
    const c = document.createElement('canvas');
    return !!c.getContext('webgl2');
  } catch {
    return false;
  }
}

export class RenderCore {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(35, 16 / 9, 1, 120);
  readonly composer: EffectComposer;
  readonly bloom: UnrealBloomPass;
  readonly grade: ShaderPass;
  private readonly pass: RenderPass;
  quality: Quality;
  width = 1;
  height = 1;

  constructor(
    readonly canvas: HTMLCanvasElement,
    quality: Quality,
    opts: { preserve?: boolean } = {},
  ) {
    this.quality = quality;
    // no MSAA on the canvas: every frame goes through the composer's render targets, the canvas only gets the final
    // full-screen quad, so multisampling there cost fill rate (on HiDPI screens a lot) without smoothing any edge
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!opts.preserve });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.info.autoReset = false;
    this.scene.background = new THREE.Color(PAL.void);
    this.scene.fog = new THREE.FogExp2(PAL.void, 0.022);
    this.composer = new EffectComposer(this.renderer);
    this.pass = new RenderPass(this.scene, this.camera);
    this.composer.addPass(this.pass);
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.7, 0.5, 0.85);
    this.composer.addPass(this.bloom);
    this.grade = new ShaderPass(GradeShader);
    this.composer.addPass(this.grade);
    this.composer.addPass(new OutputPass());
    this.setQuality(quality);
    this.resize();
  }

  setQuality(q: Quality): void {
    this.quality = q;
    // HiDPI: 1.5× is barely softer than 2× under bloom and grain, but needs ~45 % fewer pixels per pass
    const pr = Math.min(window.devicePixelRatio || 1, q === 'high' ? 1.5 : 1);
    this.renderer.setPixelRatio(pr);
    this.composer.setPixelRatio(pr);
    this.bloom.enabled = q === 'high';
    this.resize();
  }

  resize(w = window.innerWidth, h = window.innerHeight): void {
    this.width = w;
    this.height = h;
    this.renderer.setSize(w, h, false);
    this.composer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.grade.uniforms.uAspect.value = w / h;
  }

  /** Render another scene/camera through the same post-processing chain (used by cutscenes). */
  renderScene(scene: THREE.Scene, camera: THREE.PerspectiveCamera, time: number): void {
    this.pass.scene = scene;
    this.pass.camera = camera;
    camera.aspect = this.width / this.height;
    camera.updateProjectionMatrix();
    this.render(time);
    this.pass.scene = this.scene;
    this.pass.camera = this.camera;
  }

  render(time: number): void {
    this.renderer.info.reset();
    this.grade.uniforms.uTime.value = time;
    this.composer.render();
  }
}
