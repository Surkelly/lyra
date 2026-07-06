// Wraps the raymarch shader into a drop-in Three.js object. Owns the proxy box
// and the uniform buffers, and every frame ingests the rig's world-space
// "bones" (round cones) and repositions the bounding box to hug them.

import * as THREE from 'three';
import { MAX_CAPS, vertexShader, makeFragmentShader } from './shaders.js';

export class SdfBody {
  constructor(palette, quality = 'high') {
    // Preallocated Vector4 uniform arrays — mutated in place, never reallocated.
    this._capsA = Array.from({ length: MAX_CAPS }, () => new THREE.Vector4());
    this._capsB = Array.from({ length: MAX_CAPS }, () => new THREE.Vector4());

    this.uniforms = {
      uCapsA: { value: this._capsA },
      uCapsB: { value: this._capsB },
      uCapCount: { value: 0 },
      uK: { value: 0.14 },
      uBoxMin: { value: new THREE.Vector3(-1, -1, -1) },
      uBoxMax: { value: new THREE.Vector3(1, 1, 1) },
      uShadow: { value: new THREE.Color() },
      uMid: { value: new THREE.Color() },
      uLight: { value: new THREE.Color() },
      uAccShadow: { value: new THREE.Color() },
      uAccMid: { value: new THREE.Color() },
      uAccLight: { value: new THREE.Color() },
      uRim: { value: new THREE.Color() },
      uOutlineColor: { value: new THREE.Color() },
      uLightDir: { value: new THREE.Vector3(0.5, 0.9, 0.35).normalize() },
      uEps: { value: 0.0026 },
      uOutline: { value: 0.02 },
      uTime: { value: 0 },
      uViewProj: { value: new THREE.Matrix4() },
    };

    this.material = new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3,
      uniforms: this.uniforms,
      vertexShader,
      fragmentShader: makeFragmentShader(quality),
      side: THREE.BackSide, // guarantees coverage even when the camera is inside
      transparent: false,
      depthTest: true,
      depthWrite: true,
    });

    // Unit cube proxy; scaled/positioned to the character AABB each frame.
    this.mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), this.material);
    this.mesh.frustumCulled = false;
    // Feed the current camera's view-projection to the depth-write path. Runs
    // right before this mesh draws, so it is always correct for whatever camera
    // (and works transparently through the post-processing composer).
    this.mesh.onBeforeRender = (renderer, scene, camera) => {
      this.uniforms.uViewProj.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    };

    this.setPalette(palette);

    this._min = new THREE.Vector3();
    this._max = new THREE.Vector3();
  }

  setPalette(p) {
    const u = this.uniforms;
    u.uShadow.value.copy(p.body.shadow);
    u.uMid.value.copy(p.body.mid);
    u.uLight.value.copy(p.body.light);
    u.uAccShadow.value.copy(p.accent.shadow);
    u.uAccMid.value.copy(p.accent.mid);
    u.uAccLight.value.copy(p.accent.light);
    u.uRim.value.copy(p.rim);
    // Outline = a very dark, slightly tinted version of the shadow tone.
    u.uOutlineColor.value.copy(p.body.shadow).multiplyScalar(0.28);
  }

  setLightDir(v) {
    this.uniforms.uLightDir.value.copy(v).normalize();
  }

  // bones: [{ a:[x,y,z], b:[x,y,z], r1, r2 }, ...] in WORLD space.
  update(bones, time, gooeyness = 0.14) {
    const n = Math.min(bones.length, MAX_CAPS);
    const min = this._min.set(Infinity, Infinity, Infinity);
    const max = this._max.set(-Infinity, -Infinity, -Infinity);

    for (let i = 0; i < n; i++) {
      const bo = bones[i];
      this._capsA[i].set(bo.a[0], bo.a[1], bo.a[2], bo.r1);
      this._capsB[i].set(bo.b[0], bo.b[1], bo.b[2], bo.r2);
      const r = Math.max(bo.r1, bo.r2);
      min.x = Math.min(min.x, bo.a[0] - r, bo.b[0] - r);
      min.y = Math.min(min.y, bo.a[1] - r, bo.b[1] - r);
      min.z = Math.min(min.z, bo.a[2] - r, bo.b[2] - r);
      max.x = Math.max(max.x, bo.a[0] + r, bo.b[0] + r);
      max.y = Math.max(max.y, bo.a[1] + r, bo.b[1] + r);
      max.z = Math.max(max.z, bo.a[2] + r, bo.b[2] + r);
    }

    this.uniforms.uCapCount.value = n;
    this.uniforms.uK.value = gooeyness;
    this.uniforms.uTime.value = time;

    // Pad the AABB by the smoothing radius + outline so the fused surface and
    // its contour never get clipped by the proxy box.
    const pad = gooeyness + this.uniforms.uOutline.value + 0.04;
    min.subScalar(pad);
    max.addScalar(pad);
    this.uniforms.uBoxMin.value.copy(min);
    this.uniforms.uBoxMax.value.copy(max);

    const c = this.mesh.position;
    c.set((min.x + max.x) * 0.5, (min.y + max.y) * 0.5, (min.z + max.z) * 0.5);
    this.mesh.scale.set(
      Math.max(0.001, max.x - min.x),
      Math.max(0.001, max.y - min.y),
      Math.max(0.001, max.z - min.z)
    );
    this.mesh.updateMatrixWorld();
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.material.dispose();
  }
}
