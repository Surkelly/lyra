// Juice FX: footfall/landing dust puffs and soft contact shadows. Both are
// deliberately cheap (one draw call for all dust; a single textured quad per
// shadow) so they stay mobile-friendly.

import * as THREE from 'three';

// Soft radial sprite shared by dust and shadows.
function radialTexture(inner = 'rgba(255,255,255,1)', outer = 'rgba(255,255,255,0)') {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, inner);
  g.addColorStop(0.55, inner);
  g.addColorStop(1, outer);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ---------------------------------------------------------------------------
//  DustSystem — a fixed particle pool rendered as one soft additive Points.
// ---------------------------------------------------------------------------
export class DustSystem {
  constructor(scene, max = 320) {
    this.max = max;
    this.pos = new Float32Array(max * 3);
    this.vel = new Float32Array(max * 3);
    this.col = new Float32Array(max * 3);
    this.life = new Float32Array(max); // remaining, seconds
    this.maxLife = new Float32Array(max);
    this.size = new Float32Array(max);
    this.aLife = new Float32Array(max); // 0..1 for the shader
    this.head = 0;

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    geo.setAttribute('aLife', new THREE.BufferAttribute(this.aLife, 1));
    geo.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1));
    geo.setDrawRange(0, max);

    const tex = radialTexture();
    this.material = new THREE.ShaderMaterial({
      uniforms: { uTex: { value: tex }, uScale: { value: 1 } },
      vertexShader: /* glsl */ `
        attribute float aLife; attribute float aSize; attribute vec3 color;
        varying float vLife; varying vec3 vCol;
        uniform float uScale;
        void main(){
          vLife = aLife; vCol = color;
          vec4 mv = modelViewMatrix * vec4(position,1.0);
          gl_PointSize = aSize * uScale / max(-mv.z, 0.1);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D uTex; varying float vLife; varying vec3 vCol;
        void main(){
          float a = texture2D(uTex, gl_PointCoord).a;
          // fade + slight pop at birth
          float f = smoothstep(0.0, 0.15, vLife) * vLife;
          gl_FragColor = vec4(vCol, a * f * 0.9);
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
    });

    this.points = new THREE.Points(geo, this.material);
    this.points.frustumCulled = false;
    // Don't write the ALPHA channel — it is the bloom-key, and a moving herd
    // kicks up lots of dust that would otherwise register as a bloom source and
    // haze the frame. colorMask lets dust blend its RGB while leaving alpha be.
    this.points.onBeforeRender = (r) => r.getContext().colorMask(true, true, true, false);
    this.points.onAfterRender = (r) => r.getContext().colorMask(true, true, true, true);
    scene.add(this.points);
    this._tmp = new THREE.Color();
  }

  burst(pos, palette, strength = 1) {
    const n = Math.round(4 + strength * 6);
    for (let k = 0; k < n; k++) {
      const i = this.head;
      this.head = (this.head + 1) % this.max;
      const ang = (k / n) * Math.PI * 2 + Math.random() * 0.6;
      const spd = (0.5 + Math.random() * 1.2) * strength;
      this.vel[i * 3] = Math.cos(ang) * spd;
      this.vel[i * 3 + 1] = 0.6 + Math.random() * 1.4 * strength;
      this.vel[i * 3 + 2] = Math.sin(ang) * spd;
      this.pos[i * 3] = pos[0] + Math.cos(ang) * 0.05;
      this.pos[i * 3 + 1] = pos[1] + 0.02;
      this.pos[i * 3 + 2] = pos[2] + Math.sin(ang) * 0.05;
      // dust picks up a light, slightly desaturated tint from the creature
      this._tmp.copy(palette.accent.light).lerp(new THREE.Color(0xffffff), 0.4);
      this.col[i * 3] = this._tmp.r;
      this.col[i * 3 + 1] = this._tmp.g;
      this.col[i * 3 + 2] = this._tmp.b;
      const life = 0.4 + Math.random() * 0.35;
      this.life[i] = life;
      this.maxLife[i] = life;
      this.size[i] = (14 + Math.random() * 20) * (0.6 + strength * 0.4);
    }
  }

  update(dt) {
    for (let i = 0; i < this.max; i++) {
      if (this.life[i] <= 0) {
        this.aLife[i] = 0;
        continue;
      }
      this.life[i] -= dt;
      this.vel[i * 3 + 1] -= 2.2 * dt; // gravity-ish settle
      this.vel[i * 3] *= 0.92;
      this.vel[i * 3 + 2] *= 0.92;
      this.pos[i * 3] += this.vel[i * 3] * dt;
      this.pos[i * 3 + 1] = Math.max(0.01, this.pos[i * 3 + 1] + this.vel[i * 3 + 1] * dt);
      this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
      this.aLife[i] = Math.max(0, this.life[i] / this.maxLife[i]);
    }
    this.points.geometry.attributes.position.needsUpdate = true;
    this.points.geometry.attributes.color.needsUpdate = true;
    this.points.geometry.attributes.aLife.needsUpdate = true;
    this.points.geometry.attributes.aSize.needsUpdate = true;
  }

  setScale(px) {
    this.material.uniforms.uScale.value = px;
  }
}

// ---------------------------------------------------------------------------
//  ShadowBlob — a soft dark quad hugging the ground under each creature.
// ---------------------------------------------------------------------------
const SHADOW_TEX = { value: null };
export class ShadowBlob {
  constructor(scene, color) {
    if (!SHADOW_TEX.value) SHADOW_TEX.value = radialTexture('rgba(0,0,0,0.55)', 'rgba(0,0,0,0)');
    this.material = new THREE.MeshBasicMaterial({
      map: SHADOW_TEX.value,
      transparent: true,
      depthWrite: false,
      color: color || 0x1a1420,
      opacity: 0.8,
    });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.material);
    this.mesh.rotation.x = -Math.PI / 2;
    this.mesh.renderOrder = -1;
    // Leave the alpha (bloom-key) channel untouched — shadows never bloom.
    this.mesh.onBeforeRender = (r) => r.getContext().colorMask(true, true, true, false);
    this.mesh.onAfterRender = (r) => r.getContext().colorMask(true, true, true, true);
    scene.add(this.mesh);
    this.scene = scene;
  }

  update(pos, radius, height) {
    this.mesh.position.set(pos[0], 0.012, pos[2]);
    // higher off the ground -> larger and fainter (soft penumbra)
    const grow = 1 + height * 0.5;
    const s = radius * 2.6 * grow;
    this.mesh.scale.set(s, s, s);
    this.material.opacity = 0.8 * Math.max(0.12, 1 - height * 0.7);
  }

  dispose() {
    this.scene.remove(this.mesh);
    this.mesh.geometry.dispose();
    this.material.dispose();
  }
}
