// Stylized backdrop: a gradient sky dome and a toon ground plane with a faint
// grid and a soft vignette so the world reads as infinite. Kept to two draw
// calls and simple math for mobile.

import * as THREE from 'three';

export const SCENE_THEMES = [
  { name: 'dusk',    top: 0x241a3a, horizon: 0xff9e7d, ground: 0x1a1330, grid: 0x3a2c5a, sun: 0xffd9a8 },
  { name: 'mint',    top: 0x123a3a, horizon: 0xbfeecb, ground: 0x0f2a2b, grid: 0x1f4f4a, sun: 0xeafff0 },
  { name: 'candy',   top: 0x2a1840, horizon: 0xffc2e8, ground: 0x241a3a, grid: 0x4a2c5a, sun: 0xffe0f4 },
  { name: 'noon',    top: 0x2f6fd0, horizon: 0xd8ecff, ground: 0x203a55, grid: 0x35597e, sun: 0xffffff },
];

export function makeSky(theme) {
  const geo = new THREE.SphereGeometry(60, 32, 16);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTop: { value: new THREE.Color(theme.top) },
      uHorizon: { value: new THREE.Color(theme.horizon) },
      uSun: { value: new THREE.Color(theme.sun) },
      uSunDir: { value: new THREE.Vector3(0.4, 0.55, 0.6).normalize() },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main(){
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vDir; uniform vec3 uTop; uniform vec3 uHorizon; uniform vec3 uSun; uniform vec3 uSunDir;
      void main(){
        float h = clamp(vDir.y*0.5+0.5, 0.0, 1.0);
        vec3 col = mix(uHorizon, uTop, pow(h, 0.8));
        float sun = pow(max(dot(normalize(vDir), normalize(uSunDir)), 0.0), 32.0);
        col += uSun * sun * 0.6;
        // gentle banding for that painted look
        col += (fract(h*8.0) - 0.5) * 0.008;
        gl_FragColor = vec4(col, 0.0); // alpha 0 -> never a bloom source
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  return mesh;
}

export function makeGround(theme) {
  const geo = new THREE.PlaneGeometry(120, 120, 1, 1);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uGround: { value: new THREE.Color(theme.ground) },
      uGrid: { value: new THREE.Color(theme.grid) },
      uHorizon: { value: new THREE.Color(theme.horizon) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      void main(){
        vec4 wp = modelMatrix * vec4(position,1.0);
        vWorld = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vWorld; uniform vec3 uGround; uniform vec3 uGrid; uniform vec3 uHorizon;
      float grid(vec2 p, float w){
        vec2 g = abs(fract(p - 0.5) - 0.5) / fwidth(p);
        float line = min(g.x, g.y);
        return 1.0 - min(line, 1.0);
      }
      void main(){
        float d = length(vWorld.xz);
        vec3 col = uGround;
        // two grid scales
        float g1 = grid(vWorld.xz, 1.0) * 0.5;
        float g2 = grid(vWorld.xz * 0.2, 1.0) * 0.5;
        col = mix(col, uGrid, clamp(g1 + g2, 0.0, 0.7));
        // radial glow toward the center where the action is
        col += uHorizon * 0.05 * (1.0 - smoothstep(0.0, 14.0, d));
        // fade to horizon color at the far edge -> infinite feel
        float fade = smoothstep(16.0, 48.0, d);
        col = mix(col, uHorizon, fade);
        gl_FragColor = vec4(col, 0.0); // alpha 0 -> never a bloom source
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  return mesh;
}
