// Creature: instantiates a morphology plan into a live, procedurally-animated
// rig. It owns the SDF body, drives the right locomotion controller for its
// kind, layers on spring-based secondary motion (spine jiggle, tail sway, head
// lag) and squash-&-stretch, and emits the world-space round-cone "bones" that
// the shader fuses into one seamless toon body.

import * as THREE from 'three';
import { SdfBody } from './sdfBody.js';
import { Spring, Spring3, clamp, lerp, damp, smoothstep } from './springs.js';
import { v3, localToWorld, solveIK2, Foot } from './locomotion.js';

const UP = [0, 1, 0];
const TWO_PI = Math.PI * 2;

export class Creature {
  constructor(plan, palette, scene, quality = 'high') {
    this.plan = plan;
    this.palette = palette;
    this.scene = scene;
    this.body = new SdfBody(palette, quality);
    scene.add(this.body.mesh);

    // --- root / steering state ---
    this.time = 0;
    this.pos = [0, 0, 0];
    this.yaw = 0;
    this.speed = 0;
    this.wander = [0, 0, 0];
    this._pickWander(6);

    // --- vertical / squash springs ---
    this.coreY = new Spring(plan.gait.restHeight, 90, 15);
    this.squash = new Spring(1, 160, 14); // 1 = neutral vertical scale

    // --- gait clock + feet ---
    this.clock = 0;
    this.feet = (plan.legs || []).map((l) => new Foot(l.phase, plan.gait.duty || 0.6));

    // --- spine as a lagging spring chain (secondary motion) ---
    this.spine = plan.spine.map((node, i) => {
      const t = i / (plan.spine.length - 1);
      // pelvis rigid, head loose -> natural bobble toward the tips.
      const s = lerp(260, 70, t);
      const sp = new Spring3(node.p[0], node.p[1], node.p[2], s, lerp(22, 12, t));
      return sp;
    });

    // --- tail spring chain (world space) ---
    if (plan.tail) {
      this.tail = plan.tail.segs.map(() => new Spring3(0, 0, 0, 120, 12));
      this._tailInit = false;
    }

    // --- hopper state ---
    this.hopT = Math.random ? 0 : 0; // (Math.random unused; kept 0 for determinism)
    this.hopPhase = 0;
    this.airborne = 0;

    // --- flyer state ---
    this.bank = new Spring(0, 90, 13);

    // --- eyes ---
    this._buildEyes();
    this.blink = 0;
    this.blinkTimer = 1 + (plan.scale % 1) * 3;

    this._bones = [];
  }

  // -------------------------------------------------------------------------
  //  Eyes: dark toon spheres with a white highlight + procedural blink.
  // -------------------------------------------------------------------------
  _buildEyes() {
    const e = this.plan.eyes;
    if (!e) return;
    this.eyeGroup = new THREE.Group();
    const eyeGeo = new THREE.SphereGeometry(e.size, 16, 12);
    const dark = new THREE.MeshBasicMaterial({ color: 0x14100f });
    const hiGeo = new THREE.SphereGeometry(e.size * 0.34, 10, 8);
    const white = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.eyes = [];
    for (let s = -1; s <= 1; s += 2) {
      const g = new THREE.Group();
      const ball = new THREE.Mesh(eyeGeo, dark);
      ball.scale.z = 0.7; // flatten against the face
      const hi = new THREE.Mesh(hiGeo, white);
      hi.position.set(e.size * 0.35, e.size * 0.4, e.size * 0.55);
      g.add(ball, hi);
      this.eyeGroup.add(g);
      this.eyes.push(g);
    }
    this.scene.add(this.eyeGroup);
  }

  _pickWander(r) {
    const a = ((this.pos[0] * 12.9898 + this.pos[2] * 78.233 + this.yaw * 3.77) % TWO_PI + TWO_PI) % TWO_PI;
    // deterministic-ish scatter without Math.random dependency
    const ang = a * 7.13 + this.time * 1.7;
    this.wander = [Math.cos(ang) * r * (0.4 + (Math.sin(ang * 3.1) * 0.5 + 0.5) * 0.6), 0,
                   Math.sin(ang * 1.3) * r * (0.4 + (Math.cos(ang * 2.2) * 0.5 + 0.5) * 0.6)];
  }

  setPalette(p) {
    this.palette = p;
    this.body.setPalette(p);
    this.body.uniforms.uOutline.value = 0.02;
  }

  setLightDir(v) {
    this.body.setLightDir(v);
  }

  // -------------------------------------------------------------------------
  //  MAIN UPDATE
  // -------------------------------------------------------------------------
  update(dt, ctx) {
    this.time += dt;
    const speedScale = ctx.speedScale;
    const arenaR = ctx.arenaR;
    const groundY = ctx.groundY || 0;

    // Steer toward wander target; repick when close or occasionally.
    const toT = [this.wander[0] - this.pos[0], 0, this.wander[2] - this.pos[2]];
    const distT = Math.hypot(toT[0], toT[2]);
    if (distT < 0.8 || this.time - (this._lastPick || -99) > 5) {
      this._pickWander(arenaR * 0.7);
      this._lastPick = this.time;
    }
    const desiredYaw = Math.atan2(toT[0], toT[2]);
    this.yaw = this._turnToward(this.yaw, desiredYaw, dt * (this.plan.kind === 'flyer' ? 2.2 : 3.0));

    // Keep inside the arena (soft wall).
    const rNow = Math.hypot(this.pos[0], this.pos[2]);
    if (rNow > arenaR) {
      const inward = Math.atan2(-this.pos[0], -this.pos[2]);
      this.yaw = this._turnToward(this.yaw, inward, dt * 4);
    }

    switch (this.plan.kind) {
      case 'hopper': this._updateHopper(dt, speedScale, groundY, ctx); break;
      case 'flyer': this._updateFlyer(dt, speedScale, groundY, ctx); break;
      default: this._updateLegged(dt, speedScale, groundY, ctx); break;
    }

    this._updateSpine(dt);
    if (this.tail) this._updateTail(dt);
    this._updateEyesAndBlink(dt);

    const bones = this._buildBones(groundY);
    this.body.update(bones, this.time, this.plan.gooeyness * (ctx.gooeyScale || 1));
  }

  _turnToward(cur, target, maxStep) {
    let d = target - cur;
    while (d > Math.PI) d -= TWO_PI;
    while (d < -Math.PI) d += TWO_PI;
    return cur + clamp(d, -maxStep, maxStep);
  }

  get facing() {
    return [Math.sin(this.yaw), 0, Math.cos(this.yaw)];
  }

  // -------------------------------------------------------------------------
  //  LEGGED (biped / quadruped / hexapod)
  // -------------------------------------------------------------------------
  _updateLegged(dt, speedScale, groundY, ctx) {
    const g = this.plan.gait;
    const targetSpeed = g.speed * speedScale;
    this.speed = damp(this.speed, targetSpeed, 4, dt);

    const f = this.facing;
    this.pos[0] += f[0] * this.speed * dt;
    this.pos[2] += f[2] * this.speed * dt;

    // Gait clock advances so one cycle == one stride of ground travel.
    this.clock = (this.clock + (this.speed / g.stride) * dt) % 1;
    const moving = this.speed > 0.05;

    const cy = Math.cos(this.yaw);
    const sy = Math.sin(this.yaw);
    const lead = [f[0] * g.stride * 0.5, 0, f[2] * g.stride * 0.5];

    let swingCount = 0;
    this.plan.legs.forEach((leg, i) => {
      const splay = leg.splay || 1;
      const home = localToWorld(
        [leg.hipLocal[0] * splay, 0, leg.hipLocal[2]],
        this.pos, cy, sy
      );
      home[1] = groundY;
      const foot = this.feet[i];
      foot.update(this.clock, home, g.stepHeight, groundY, moving ? lead : [0, 0, 0], (p) => {
        // Footfall: dust + a little body dip.
        this.squash.target = 0.94;
        this.squash.nudge(-1.2);
        if (ctx.dust) ctx.dust(p, this.palette, 0.5 + this.speed * 0.2);
      });
      const c = (this.clock + leg.phase) % 1;
      if (c >= foot.duty) swingCount++;
    });

    // Body bob: dips while feet are airborne, plus a stride bounce.
    const bounce = Math.sin(this.clock * TWO_PI * 2) * (g.bob || 0.05) * (0.3 + speedScale);
    const support = 1 - swingCount / Math.max(1, this.feet.length);
    this.coreY.target = g.restHeight + bounce - (1 - support) * g.stepHeight * 0.12;
    this.squash.target += (1 - this.squash.target) * 0.15;
    this.coreY.step(dt);
    this.squash.step(dt);
    this.pos[1] = this.coreY.value;

    this._lean(dt);
  }

  // -------------------------------------------------------------------------
  //  HOPPER (no legs) — crouch, ballistic launch, splat, settle.
  // -------------------------------------------------------------------------
  _updateHopper(dt, speedScale, groundY, ctx) {
    const g = this.plan.gait;
    const period = g.hopPeriod / Math.max(0.35, speedScale);
    this.hopPhase += dt / period;

    let landed = false;
    if (this.hopPhase >= 1) {
      this.hopPhase -= 1;
      landed = true;
    }
    const p = this.hopPhase;

    // Airborne window is the middle of the cycle; ends are ground contact.
    const air = smoothstep(0.15, 0.22, p) * (1 - smoothstep(0.8, 0.92, p));
    const height = g.hopHeight * 4 * Math.max(0, (p - 0.18) * (0.85 - p)) / 0.11 * 0.5;
    const h = Math.max(0, height) * smoothstep(0.15, 0.25, p);

    // Horizontal travel happens mostly while airborne.
    const f = this.facing;
    const travel = g.hopDist * speedScale * dt / period * (0.2 + air);
    this.pos[0] += f[0] * travel;
    this.pos[2] += f[2] * travel;

    // Squash choreography: crouch (pre-launch), stretch (rise), splat (land).
    let sq = 1;
    if (p < 0.15) sq = lerp(1, 0.7, smoothstep(0, 0.15, p)); // crouch
    else if (p < 0.4) sq = lerp(1.28, 1.0, smoothstep(0.2, 0.4, p)); // stretch up
    else if (p > 0.8) sq = lerp(1.0, 0.68, smoothstep(0.8, 0.98, p)); // splat
    this.squash.target = sq;
    if (landed) {
      this.squash.value = 0.66;
      this.squash.nudge(-2);
      if (ctx.dust) ctx.dust([this.pos[0], groundY, this.pos[2]], this.palette, 1.1);
      this._pickWander((ctx.arenaR || 6) * 0.7); // choose next hop direction
    }
    this.squash.step(dt);

    this.coreY.target = g.restHeight + h;
    this.coreY.stiffness = 200;
    this.coreY.step(dt);
    this.pos[1] = this.coreY.value;

    this._airFactor = air; // used to tuck feet
    this._lean(dt, 0.3);
  }

  // -------------------------------------------------------------------------
  //  FLYER — hover, bob, bank into turns, flap wings, tuck legs.
  // -------------------------------------------------------------------------
  _updateFlyer(dt, speedScale, groundY, ctx) {
    const g = this.plan.gait;
    const targetSpeed = g.speed * speedScale;
    this.speed = damp(this.speed, targetSpeed, 3, dt);
    const f = this.facing;
    this.pos[0] += f[0] * this.speed * dt;
    this.pos[2] += f[2] * this.speed * dt;

    // Bank from turn rate.
    this._turnDelta = this._shortAngle(this.yaw - (this._prevYaw ?? this.yaw));
    this._prevYaw = this.yaw;
    this.bank.target = clamp(-this._turnDelta / dt * 0.12, -0.5, 0.5);
    this.bank.step(dt);

    const bob = Math.sin(this.time * 2.1) * g.bob;
    this.coreY.target = g.restHeight + bob;
    this.coreY.step(dt);
    this.pos[1] = this.coreY.value;

    this.flap = Math.sin(this.time * g.flapHz * TWO_PI);
    this.squash.target = 1 + this.flap * 0.05;
    this.squash.step(dt);
  }

  _shortAngle(a) {
    while (a > Math.PI) a -= TWO_PI;
    while (a < -Math.PI) a += TWO_PI;
    return a;
  }

  // -------------------------------------------------------------------------
  //  Spine posing + secondary motion
  // -------------------------------------------------------------------------
  _lean(dt, amt = 1) {
    // Store a lean amount used when computing spine targets.
    const targetLean = clamp(this.speed * 0.06 * amt, 0, 0.18);
    this._lean0 = damp(this._lean0 || 0, targetLean, 6, dt);
    this._turnLean = damp(this._turnLean || 0, (this._turnDelta || 0) * 6, 6, dt);
  }

  _updateSpine(dt) {
    const sq = this.squash.value;
    const sxz = 1 / Math.sqrt(Math.max(0.2, sq)); // volume-preserving girth
    const n = this.spine.length;
    for (let i = 0; i < n; i++) {
      const base = this.plan.spine[i].p;
      const t = i / (n - 1);
      // squash: scale height, breathe, lean forward with speed, sway with turns
      const breathe = Math.sin(this.time * 1.6 + i * 0.7) * 0.012 * this.plan.scale;
      const lean = (this._lean0 || 0) * t;
      const sway = (this._turnLean || 0) * t * 0.4;
      const tx = base[0] * sxz - sway;
      const ty = base[1] * sq + breathe;
      const tz = base[2] * sxz + lean;
      this.spine[i].setTarget(tx, ty, tz);
      // node 0 (pelvis) stays rigid to the root.
      if (i === 0) {
        this.spine[i].value[0] = tx;
        this.spine[i].value[1] = ty;
        this.spine[i].value[2] = tz;
        this.spine[i].vel[0] = this.spine[i].vel[1] = this.spine[i].vel[2] = 0;
      } else {
        this.spine[i].step(dt);
      }
    }
  }

  _spineWorld(i) {
    const cy = Math.cos(this.yaw);
    const sy = Math.sin(this.yaw);
    return localToWorld(this.spine[i].value, this.pos, cy, sy);
  }

  _updateTail(dt) {
    const plan = this.plan.tail;
    const baseW = this._spineWorld(plan.baseIndex);
    const cy = Math.cos(this.yaw);
    const sy = Math.sin(this.yaw);
    // world rest direction of the tail
    let dir = localToWorld(plan.baseDir, [0, 0, 0], cy, sy);
    dir = v3.norm(dir);
    if (!this._tailInit) {
      let p = [...baseW];
      this.tail.forEach((sp, k) => {
        p = v3.add(p, v3.scale(dir, plan.segs[k].len));
        sp.value = [...p];
        sp.target = [...p];
      });
      this._tailInit = true;
    }
    let prev = baseW;
    let prevDir = dir;
    this.tail.forEach((sp, k) => {
      const seg = plan.segs[k];
      // desired: extend from prev along a droopy version of prevDir
      const droop = v3.norm([prevDir[0], prevDir[1] - 0.5, prevDir[2]]);
      const target = v3.add(prev, v3.scale(droop, seg.len));
      sp.setTarget(target[0], target[1], target[2]);
      sp.step(dt);
      // Rope constraint: a tail segment can never exceed its rest length, so
      // fast body motion can't stretch the chain into a thin spike.
      const d = v3.sub(sp.value, prev);
      const dl = v3.len(d);
      if (dl > seg.len) {
        const c = v3.add(prev, v3.scale(d, seg.len / dl));
        sp.value[0] = c[0]; sp.value[1] = c[1]; sp.value[2] = c[2];
      }
      prevDir = v3.norm(v3.sub(sp.value, prev));
      prev = sp.value;
    });
  }

  _updateEyesAndBlink(dt) {
    if (!this.eyeGroup) return;
    this.blinkTimer -= dt;
    if (this.blinkTimer <= 0) {
      this.blink = 1;
      this.blinkTimer = 2.5 + ((this.time * 13) % 3);
    }
    this.blink = Math.max(0, this.blink - dt * 7);
    const open = 1 - smoothstep(0, 1, this.blink) * 0.92;

    const head = this._spineWorld(this.plan.headIndex);
    const f = this.facing;
    const right = [Math.cos(this.yaw), 0, -Math.sin(this.yaw)];
    const e = this.plan.eyes;
    this.eyes.forEach((g, idx) => {
      const s = idx === 0 ? -1 : 1;
      g.position.set(
        head[0] + f[0] * e.fwd + right[0] * e.sep * s,
        head[1] + e.up,
        head[2] + f[2] * e.fwd + right[2] * e.sep * s
      );
      g.scale.set(1, open, 1);
      g.lookAt(g.position.x + f[0], g.position.y, g.position.z + f[2]);
    });
  }

  // -------------------------------------------------------------------------
  //  Bone emission -> round cones for the SDF shader (world space)
  // -------------------------------------------------------------------------
  _pushCone(a, b, r1, r2) {
    this._bones.push({ a, b, r1, r2 });
  }

  _headBasis() {
    const f = this.facing;
    const right = [Math.cos(this.yaw), 0, -Math.sin(this.yaw)];
    return { fwd: f, up: UP, right };
  }

  _basisPoint(anchor, basis, o) {
    return [
      anchor[0] + basis.right[0] * o[0] + basis.up[0] * o[1] + basis.fwd[0] * o[2],
      anchor[1] + basis.right[1] * o[0] + basis.up[1] * o[1] + basis.fwd[1] * o[2],
      anchor[2] + basis.right[2] * o[0] + basis.up[2] * o[1] + basis.fwd[2] * o[2],
    ];
  }

  _buildBones(groundY) {
    const P = this.plan;
    this._bones.length = 0;
    const cy = Math.cos(this.yaw);
    const sy = Math.sin(this.yaw);

    // Spine chain (torso + neck + head).
    const spineW = [];
    for (let i = 0; i < P.spine.length; i++) spineW.push(this._spineWorld(i));
    for (let i = 0; i < spineW.length - 1; i++) {
      this._pushCone(spineW[i], spineW[i + 1], P.spine[i].r, P.spine[i + 1].r);
    }

    const head = spineW[P.headIndex];
    const basis = this._headBasis();

    // Head extras: ears / antennae / snout / beak.
    const extras = [];
    if (P.ears) extras.push(...P.ears);
    if (P.antennae) extras.push(...P.antennae);
    for (const ex of extras) {
      const a = this._basisPoint(head, basis, ex.pos);
      const b = this._basisPoint(head, basis, [
        ex.pos[0] + ex.dir[0] * ex.len,
        ex.pos[1] + ex.dir[1] * ex.len,
        ex.pos[2] + ex.dir[2] * ex.len,
      ]);
      this._pushCone(a, b, ex.r1, ex.r2);
    }
    if (P.snout) {
      const a = this._basisPoint(head, basis, P.snout.pos);
      const b = this._basisPoint(head, basis, [
        P.snout.pos[0] + P.snout.dir[0] * P.snout.len,
        P.snout.pos[1] + P.snout.dir[1] * P.snout.len,
        P.snout.pos[2] + P.snout.dir[2] * P.snout.len,
      ]);
      this._pushCone(a, b, P.snout.r1, P.snout.r2);
    }

    // Legs with 2-bone IK.
    if (P.legs) {
      P.legs.forEach((leg, i) => {
        const hip = localToWorld(leg.hipLocal, this.pos, cy, sy);
        // add spine-node motion to the hip (so hips follow body bob)
        const node = this._spineWorld(leg.hipIndex);
        hip[1] = node[1] + leg.hipLocal[1];
        // Clamp the foot to within leg reach so a foot that is momentarily far
        // from its hip (repositioning, arena wrap) can never stretch the shin
        // cone into a giant blob.
        let foot = this.feet[i].pos;
        const reach = (leg.upper + leg.lower) * 0.985;
        const fd = v3.sub(foot, hip);
        const fl = v3.len(fd);
        if (fl > reach) foot = v3.add(hip, v3.scale(fd, reach / fl));
        const pole = localToWorld(leg.poleDir, [0, 0, 0], cy, sy);
        const knee = solveIK2(hip, foot, leg.upper, leg.lower, pole);
        this._pushCone(hip, knee, leg.rHip, leg.rKnee);
        this._pushCone(knee, foot, leg.rKnee, leg.rFoot);
        // little forward toe
        const toe = [foot[0] + this.facing[0] * leg.footLen, groundY + leg.rFoot * 0.4, foot[2] + this.facing[2] * leg.footLen];
        this._pushCone(foot, toe, leg.rFoot, leg.rFoot * 0.8);
      });
    }

    // Arms with counter-swing (biped).
    if (P.arms) {
      P.arms.forEach((arm) => {
        const sh = this._spineWorld(arm.shoulderIndex);
        const shoulder = [
          sh[0] + basis.right[0] * arm.shoulderLocal[0],
          sh[1] + arm.shoulderLocal[1],
          sh[2] + basis.right[2] * arm.shoulderLocal[0],
        ];
        const swing = Math.sin((this.clock + arm.phase) * TWO_PI) * 0.5 * (0.3 + this.speed * 0.4);
        const hand = [
          shoulder[0] + this.facing[0] * swing + basis.right[0] * arm.shoulderLocal[0] * 0.2,
          shoulder[1] - (arm.upper + arm.lower) * 0.72 + Math.abs(swing) * 0.1,
          shoulder[2] + this.facing[2] * swing + basis.right[2] * arm.shoulderLocal[0] * 0.2,
        ];
        const pole = localToWorld(arm.poleDir, [0, 0, 0], cy, sy);
        const elbow = solveIK2(shoulder, hand, arm.upper, arm.lower, pole);
        this._pushCone(shoulder, elbow, arm.rShoulder, arm.rElbow);
        this._pushCone(elbow, hand, arm.rElbow, arm.rHand);
      });
    }

    // Wings (flyer).
    if (P.wings) {
      const flap = this.flap || 0;
      P.wings.forEach((w) => {
        const sh = this._spineWorld(w.shoulderIndex);
        const shoulder = [
          sh[0] + basis.right[0] * w.shoulderLocal[0],
          sh[1] + w.shoulderLocal[1],
          sh[2] + basis.right[2] * w.shoulderLocal[0],
        ];
        const flapAng = flap * 0.8 * w.side * -1;
        const outUp = 0.25 + flap * 0.35;
        const mid = [
          shoulder[0] + basis.right[0] * w.span * 0.5 * w.side,
          shoulder[1] + outUp * w.span * 0.5,
          shoulder[2] - w.chord * 0.15,
        ];
        const tip = [
          shoulder[0] + basis.right[0] * w.span * w.side,
          shoulder[1] + (outUp + flapAng) * w.span,
          shoulder[2] - w.chord * 0.35,
        ];
        this._pushCone(shoulder, mid, w.r, w.r * 0.85);
        this._pushCone(mid, tip, w.r * 0.85, w.r * 0.4);
        // trailing membrane feel
        const back = [tip[0], tip[1] - 0.05, tip[2] - w.chord];
        this._pushCone(mid, back, w.r * 0.5, w.r * 0.25);
      });
    }

    // Hopper / flyer little feet (tuck when airborne).
    if (P.feet) {
      const tuck = this.plan.kind === 'hopper' ? (this._airFactor || 0) : 0.4;
      P.feet.forEach((ft) => {
        const anchor = this._spineWorld(0);
        const pos = [...ft.pos];
        pos[1] += tuck * 0.28; // pull up when airborne
        const a = [
          anchor[0] + basis.right[0] * pos[0],
          anchor[1] + pos[1],
          anchor[2] + basis.right[2] * pos[0] + basis.fwd[2] * pos[2],
        ];
        const dir = [ft.dir[0], ft.dir[1] + tuck * 0.6, ft.dir[2]];
        const b = [
          a[0] + basis.fwd[0] * dir[2] * ft.len + basis.right[0] * dir[0] * ft.len,
          a[1] + dir[1] * ft.len,
          a[2] + basis.fwd[2] * dir[2] * ft.len + basis.right[2] * dir[0] * ft.len,
        ];
        this._pushCone(a, b, ft.r1, ft.r2);
      });
    }

    // Tail chain.
    if (this.tail && this._tailInit) {
      let prev = this._spineWorld(this.plan.tail.baseIndex);
      this.tail.forEach((sp, k) => {
        const seg = this.plan.tail.segs[k];
        this._pushCone(prev, sp.value, seg.r, this.plan.tail.segs[k + 1] ? this.plan.tail.segs[k + 1].r : seg.r * 0.5);
        prev = sp.value;
      });
    }

    return this._bones;
  }

  dispose() {
    this.scene.remove(this.body.mesh);
    this.body.dispose();
    if (this.eyeGroup) this.scene.remove(this.eyeGroup);
  }
}
