// Tiny orbit controller — pointer-drag to rotate, wheel/pinch to zoom, with
// inertia and slow auto-rotate. Replaces three's OrbitControls addon so the
// demo has zero external dependencies beyond core three.

import * as THREE from 'three';

export class OrbitControls {
  constructor(camera, dom) {
    this.camera = camera;
    this.dom = dom;
    this.target = new THREE.Vector3(0, 1, 0);

    this.enableDamping = true;
    this.dampingFactor = 0.06;
    this.autoRotate = false;
    this.autoRotateSpeed = 0.6;
    this.minDistance = 3;
    this.maxDistance = 30;
    this.minPolarAngle = 0.05;
    this.maxPolarAngle = Math.PI * 0.49;

    // Spherical state around target.
    const off = new THREE.Vector3().subVectors(camera.position, this.target);
    this.radius = off.length();
    this.theta = Math.atan2(off.x, off.z); // azimuth
    this.phi = Math.acos(THREE.MathUtils.clamp(off.y / this.radius, -1, 1)); // polar

    this._vTheta = 0;
    this._vPhi = 0;
    this._dragging = false;
    this._px = 0;
    this._py = 0;
    this._pointers = new Map();
    this._pinchDist = 0;

    this._bind();
  }

  _bind() {
    const d = this.dom;
    d.addEventListener('pointerdown', (e) => {
      d.setPointerCapture(e.pointerId);
      this._pointers.set(e.pointerId, [e.clientX, e.clientY]);
      this._dragging = true;
      this._px = e.clientX;
      this._py = e.clientY;
    });
    d.addEventListener('pointermove', (e) => {
      if (!this._pointers.has(e.pointerId)) return;
      this._pointers.set(e.pointerId, [e.clientX, e.clientY]);
      if (this._pointers.size >= 2) {
        // pinch zoom
        const pts = [...this._pointers.values()];
        const dist = Math.hypot(pts[0][0] - pts[1][0], pts[0][1] - pts[1][1]);
        if (this._pinchDist) this.radius *= this._pinchDist / dist;
        this._pinchDist = dist;
        this._clampRadius();
        return;
      }
      const dx = e.clientX - this._px;
      const dy = e.clientY - this._py;
      this._px = e.clientX;
      this._py = e.clientY;
      const speed = 0.005;
      this._vTheta -= dx * speed;
      this._vPhi -= dy * speed;
    });
    const up = (e) => {
      this._pointers.delete(e.pointerId);
      if (this._pointers.size < 2) this._pinchDist = 0;
      if (this._pointers.size === 0) this._dragging = false;
    };
    d.addEventListener('pointerup', up);
    d.addEventListener('pointercancel', up);
    d.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.radius *= 1 + Math.sign(e.deltaY) * 0.08;
      this._clampRadius();
    }, { passive: false });
  }

  _clampRadius() {
    this.radius = THREE.MathUtils.clamp(this.radius, this.minDistance, this.maxDistance);
  }

  update() {
    if (this.autoRotate && !this._dragging) this.theta -= this.autoRotateSpeed * 0.0025;

    this.theta += this._vTheta;
    this.phi += this._vPhi;
    if (this.enableDamping) {
      this._vTheta *= 1 - this.dampingFactor * 3;
      this._vPhi *= 1 - this.dampingFactor * 3;
    } else {
      this._vTheta = this._vPhi = 0;
    }
    this.phi = THREE.MathUtils.clamp(this.phi, this.minPolarAngle, this.maxPolarAngle);

    const sinPhi = Math.sin(this.phi);
    this.camera.position.set(
      this.target.x + this.radius * sinPhi * Math.sin(this.theta),
      this.target.y + this.radius * Math.cos(this.phi),
      this.target.z + this.radius * sinPhi * Math.cos(this.theta)
    );
    this.camera.lookAt(this.target);
  }
}
