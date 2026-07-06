// Lean bloom, hand-rolled so we depend only on core three. Pipeline:
//   scene -> HDR target -> bright-pass -> separable blur (½ res) -> composite.
// The composite also applies the sRGB output transform (three does this for
// direct-to-screen renders, but not when we render through our own targets).

import * as THREE from 'three';

const VERT = /* glsl */ `
  varying vec2 vUv;
  void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

export class PostFX {
  constructor(renderer, scene, camera, opts = {}) {
    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;
    this.strength = opts.strength ?? 0.6;
    this.radius = opts.radius ?? 1.0;
    this.threshold = opts.threshold ?? 0.7;

    this.quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quadScene = new THREE.Scene();
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null);
    this.quad.frustumCulled = false;
    this.quadScene.add(this.quad);

    // Bloom source = scene color masked by the alpha bloom-key written by the
    // materials (glints, eye sparkles). Broad surfaces have key 0 and never
    // bloom, so bloom is independent of body/sky brightness.
    this.brightMat = new THREE.ShaderMaterial({
      uniforms: { tDiffuse: { value: null }, uThreshold: { value: this.threshold } },
      vertexShader: VERT,
      fragmentShader: /* glsl */ `
        varying vec2 vUv; uniform sampler2D tDiffuse; uniform float uThreshold;
        void main(){
          vec4 t = texture2D(tDiffuse, vUv);
          gl_FragColor = vec4(t.rgb * t.a, 1.0);
        }`,
    });

    this.blurMat = new THREE.ShaderMaterial({
      uniforms: { tDiffuse: { value: null }, uDir: { value: new THREE.Vector2() } },
      vertexShader: VERT,
      fragmentShader: /* glsl */ `
        varying vec2 vUv; uniform sampler2D tDiffuse; uniform vec2 uDir;
        void main(){
          vec3 sum = vec3(0.0);
          sum += texture2D(tDiffuse, vUv - uDir * 4.0).rgb * 0.051;
          sum += texture2D(tDiffuse, vUv - uDir * 3.0).rgb * 0.0918;
          sum += texture2D(tDiffuse, vUv - uDir * 2.0).rgb * 0.1231;
          sum += texture2D(tDiffuse, vUv - uDir * 1.0).rgb * 0.1531;
          sum += texture2D(tDiffuse, vUv).rgb * 0.1638;
          sum += texture2D(tDiffuse, vUv + uDir * 1.0).rgb * 0.1531;
          sum += texture2D(tDiffuse, vUv + uDir * 2.0).rgb * 0.1231;
          sum += texture2D(tDiffuse, vUv + uDir * 3.0).rgb * 0.0918;
          sum += texture2D(tDiffuse, vUv + uDir * 4.0).rgb * 0.051;
          gl_FragColor = vec4(sum, 1.0);
        }`,
    });

    this.compositeMat = new THREE.ShaderMaterial({
      uniforms: { tScene: { value: null }, tBloom: { value: null }, uStrength: { value: this.strength } },
      vertexShader: VERT,
      fragmentShader: /* glsl */ `
        varying vec2 vUv; uniform sampler2D tScene; uniform sampler2D tBloom; uniform float uStrength;
        vec3 toSRGB(vec3 c){
          return mix(c * 12.92, 1.055 * pow(c, vec3(1.0/2.4)) - 0.055, step(0.0031308, c));
        }
        void main(){
          vec3 s = texture2D(tScene, vUv).rgb;
          vec3 b = texture2D(tBloom, vUv).rgb;
          vec3 col = s + b * uStrength;
          gl_FragColor = vec4(toSRGB(clamp(col, 0.0, 1.0)), 1.0);
        }`,
    });

    this.setSize(renderer.domElement.width, renderer.domElement.height);
  }

  setSize(w, h) {
    const opt = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    if (this.sceneRT) { this.sceneRT.dispose(); this.rtA.dispose(); this.rtB.dispose(); }
    this.sceneRT = new THREE.WebGLRenderTarget(w, h, { ...opt, depthBuffer: true });
    this._hw = Math.max(1, w >> 1);
    this._hh = Math.max(1, h >> 1);
    this.rtA = new THREE.WebGLRenderTarget(this._hw, this._hh, opt);
    this.rtB = new THREE.WebGLRenderTarget(this._hw, this._hh, opt);
  }

  _pass(mat, target) {
    this.quad.material = mat;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.quadScene, this.quadCam);
  }

  render() {
    const r = this.renderer;
    const prevAuto = r.autoClear;
    r.autoClear = true;

    r.setRenderTarget(this.sceneRT);
    r.render(this.scene, this.camera);

    this.brightMat.uniforms.tDiffuse.value = this.sceneRT.texture;
    this._pass(this.brightMat, this.rtA);

    this.blurMat.uniforms.tDiffuse.value = this.rtA.texture;
    this.blurMat.uniforms.uDir.value.set(this.radius / this._hw, 0);
    this._pass(this.blurMat, this.rtB);

    this.blurMat.uniforms.tDiffuse.value = this.rtB.texture;
    this.blurMat.uniforms.uDir.value.set(0, this.radius / this._hh);
    this._pass(this.blurMat, this.rtA);

    this.compositeMat.uniforms.tScene.value = this.sceneRT.texture;
    this.compositeMat.uniforms.tBloom.value = this.rtA.texture;
    this._pass(this.compositeMat, null);

    r.setRenderTarget(null);
    r.autoClear = prevAuto;
  }
}
