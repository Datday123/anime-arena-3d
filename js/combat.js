// ============================================================
// ANIME MULTIVERSE CLASH 3D — Combat, Projectiles, Summons & 3D VFX
// ============================================================
window.AnimeArena = window.AnimeArena || {};

// ============================================================
// ZERO-ALLOCATION OBJECT-POOLED VFX SYSTEM (60 FPS SAFE)
// Pre-allocates Hit Sparks, Impact Flash Stars, Dust Puffs,
// Shockwave Rings, and Curved Tapered Ribbon Attack Trails.
// ============================================================
class VFXPool {
  constructor(scene, opts = {}) {
    this.scene = scene;
    this.root = new THREE.Group();
    this.root.name = 'CombatVFXPool';
    this.scene.add(this.root);

    // Scratch math objects (zero per-frame allocations)
    this._up = new THREE.Vector3(0, 1, 0);
    this._fwdZ = new THREE.Vector3(0, 0, 1);
    this._tmpDir = new THREE.Vector3();
    this._tmpRight = new THREE.Vector3();
    this._tmpUp = new THREE.Vector3();
    this._tmpCol = new THREE.Color();

    // Shared procedural textures (created ONCE at construction)
    this.dustTex = this._createDustTexture();
    this.ringTex = this._createRingTexture();
    this.flashTex = this._createFlashStarTexture();
    this.ribbonTex = this._createRibbonTexture();

    // 1. HIT SPARK POOL (~128 razor-sharp stretched energy sparks, HDR + Additive)
    const sparkCount = opts.sparkCount || 128;
    this.sparkGeo = new THREE.OctahedronGeometry(0.14, 0);
    this.sparkGeo.scale(0.36, 4.4, 0.36);
    this.sparks = [];
    this.activeSparks = [];
    this._sparkCursor = 0;
    for (let i = 0; i < sparkCount; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false
      });
      const mesh = new THREE.Mesh(this.sparkGeo, mat);
      mesh.visible = false;
      mesh.frustumCulled = false;
      this.root.add(mesh);
      this.sparks.push({
        mesh,
        mat,
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 0.25,
        drag: 3.5,
        gravity: 16,
        baseScale: 1,
        active: false
      });
    }

    // 2. IMPACT FLASH STAR POOL (~16 crisp white-gold hit stars, HDR + Additive)
    const flashCount = opts.flashCount || 16;
    this.flashes = [];
    this.activeFlashes = [];
    this._flashCursor = 0;
    for (let i = 0; i < flashCount; i++) {
      const mat = new THREE.SpriteMaterial({
        map: this.flashTex,
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false
      });
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      sprite.frustumCulled = false;
      this.root.add(sprite);
      this.flashes.push({
        sprite,
        mat,
        life: 0,
        maxLife: 0.11,
        baseScale: 3.0,
        spin: 0,
        active: false
      });
    }

    // 3. DUST PUFF POOL (~56 soft radial ground dust puffs, non-bloomed soft alpha)
    const dustCount = opts.dustCount || 56;
    this.dusts = [];
    this.activeDusts = [];
    this._dustCursor = 0;
    for (let i = 0; i < dustCount; i++) {
      const mat = new THREE.SpriteMaterial({
        map: this.dustTex,
        color: 0xd8cfc2,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        toneMapped: true
      });
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      sprite.frustumCulled = false;
      this.root.add(sprite);
      this.dusts.push({
        sprite,
        mat,
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 0.65,
        startScale: 1.0,
        endScale: 3.2,
        peakOpacity: 0.55,
        drag: 2.6,
        spin: 0,
        active: false
      });
    }

    // 4. SHOCKWAVE RING POOL (~20 luminous expanding rings, HDR + Additive)
    const ringCount = opts.ringCount || 20;
    this.ringGeo = new THREE.PlaneGeometry(2, 2);
    this.rings = [];
    this.activeRings = [];
    this._ringCursor = 0;
    for (let i = 0; i < ringCount; i++) {
      const mat = new THREE.MeshBasicMaterial({
        map: this.ringTex,
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false
      });
      const mesh = new THREE.Mesh(this.ringGeo, mat);
      mesh.visible = false;
      mesh.frustumCulled = false;
      this.root.add(mesh);
      this.rings.push({
        mesh,
        mat,
        life: 0,
        maxLife: 0.45,
        startScale: 0.6,
        maxRadius: 10,
        peakOpacity: 0.95,
        active: false
      });
    }

    // 5. CURVED TAPERED RIBBON TRAIL POOL (~24 sweeping attack trails, HDR + Additive)
    const ribbonCount = opts.ribbonCount || 24;
    this.ribbonGeo = this._createTaperedRibbonGeometry();
    this.ribbons = [];
    this.activeRibbons = [];
    this._ribbonCursor = 0;
    for (let i = 0; i < ribbonCount; i++) {
      const mat = new THREE.MeshBasicMaterial({
        map: this.ribbonTex,
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false
      });
      const mesh = new THREE.Mesh(this.ribbonGeo, mat);
      mesh.rotation.order = 'YXZ';
      mesh.visible = false;
      mesh.frustumCulled = false;
      this.root.add(mesh);
      this.ribbons.push({
        mesh,
        mat,
        life: 0,
        maxLife: 0.15,
        radius: 2.1,
        mirror: 1,
        spinRate: 4.0,
        peakOpacity: 0.95,
        vel: new THREE.Vector3(),
        active: false
      });
    }
  }

  _createDustTexture() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 128, 128);
    // Layered soft cloud lobes for stylized anime ground dust
    const lobes = [
      [64, 64, 58, 0.72],
      [48, 56, 36, 0.42],
      [80, 58, 34, 0.40],
      [62, 76, 38, 0.36]
    ];
    for (let i = 0; i < lobes.length; i++) {
      const [cx, cy, r, a] = lobes[i];
      const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, r);
      g.addColorStop(0, `rgba(255,250,242,${a})`);
      g.addColorStop(0.55, `rgba(232,222,208,${a * 0.55})`);
      g.addColorStop(1, 'rgba(210,198,184,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  _createRingTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 256, 256);
    const g = ctx.createRadialGradient(128, 128, 36, 128, 128, 126);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.52, 'rgba(255,255,255,0.06)');
    g.addColorStop(0.76, 'rgba(255,255,255,0.55)');
    g.addColorStop(0.87, 'rgba(255,255,255,1.0)');
    g.addColorStop(0.94, 'rgba(255,255,255,0.65)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(128, 128, 126, 0, Math.PI * 2);
    ctx.fill();
    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  _createFlashStarTexture() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 128, 128);
    // Hot glowing center halo
    const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 54);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.24, 'rgba(255,248,214,0.92)');
    g.addColorStop(0.55, 'rgba(255,214,102,0.35)');
    g.addColorStop(1, 'rgba(255,200,80,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    // Razor 4-point anime impact starburst rays
    ctx.save();
    ctx.translate(64, 64);
    for (let k = 0; k < 2; k++) {
      ctx.save();
      ctx.rotate(k === 0 ? 0 : Math.PI / 4);
      const rayLen = k === 0 ? 62 : 42;
      const rayW = k === 0 ? 7 : 4.5;
      for (let r = 0; r < 2; r++) {
        ctx.rotate(Math.PI / 2);
        const rg = ctx.createLinearGradient(-rayLen, 0, rayLen, 0);
        rg.addColorStop(0, 'rgba(255,240,180,0)');
        rg.addColorStop(0.42, 'rgba(255,252,235,0.85)');
        rg.addColorStop(0.5, 'rgba(255,255,255,1)');
        rg.addColorStop(0.58, 'rgba(255,252,235,0.85)');
        rg.addColorStop(1, 'rgba(255,240,180,0)');
        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.moveTo(-rayLen, 0);
        ctx.quadraticCurveTo(0, -rayW, rayLen, 0);
        ctx.quadraticCurveTo(0, rayW, -rayLen, 0);
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.restore();
    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  _createRibbonTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 64;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 256, 64);
    const img = ctx.createImageData(256, 64);
    const data = img.data;
    for (let y = 0; y < 64; y++) {
      const v = y / 63; // 0 = inner tail edge, 1 = outer blade edge
      // Soft feathered inner side, blazing bright outer blade edge
      const vCore = Math.exp(-Math.pow((v - 0.80) / 0.14, 2));
      const vBody = Math.pow(Math.sin(Math.min(1, v) * Math.PI), 0.75) * (0.35 + 0.65 * v);
      for (let x = 0; x < 256; x++) {
        const u = x / 255; // 0 = trail tail, 1 = leading strike tip
        // Comet tail ramp: fades smoothly from 0 at tail to peak near u=0.84, sharp tip at 1.0
        const uFade = u < 0.86
          ? Math.pow(u / 0.86, 1.45)
          : Math.max(0, 1 - (u - 0.86) / 0.14);
        const alpha = Math.min(1, (vBody * 0.78 + vCore * 0.65) * uFade);
        const idx = (y * 256 + x) * 4;
        // White-hot outer streak tinted by material color
        const hot = Math.min(1, 0.72 + vCore * 0.28);
        data[idx] = Math.round(255 * hot);
        data[idx + 1] = Math.round(255 * hot);
        data[idx + 2] = Math.round(255 * hot);
        data[idx + 3] = Math.round(alpha * 255);
      }
    }
    ctx.putImageData(img, 0, 0);
    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  _createTaperedRibbonGeometry() {
    const segs = 20;
    const arcSpan = Math.PI * 1.14;
    const halfArc = arcSpan * 0.5;
    const positions = new Float32Array((segs + 1) * 2 * 3);
    const uvs = new Float32Array((segs + 1) * 2 * 2);
    const indices = [];

    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const theta = -halfArc + t * arcSpan;
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);
      const rOut = 1.0 + Math.sin(t * Math.PI) * 0.10;
      // Tapered curved slash profile: pointed tail -> thick glowing sweep -> razor tip
      const width = 0.025 + Math.pow(Math.sin(t * Math.PI), 0.72) * (0.24 + 0.36 * t);
      const rIn = Math.max(0.16, rOut - width);
      const yLift = Math.sin(t * Math.PI) * 0.05;

      const vIdx = i * 2;
      // Inner vertex
      positions[vIdx * 3] = sinT * rIn;
      positions[vIdx * 3 + 1] = 0;
      positions[vIdx * 3 + 2] = cosT * rIn;
      uvs[vIdx * 2] = t;
      uvs[vIdx * 2 + 1] = 0;
      // Outer vertex
      positions[(vIdx + 1) * 3] = sinT * rOut;
      positions[(vIdx + 1) * 3 + 1] = yLift;
      positions[(vIdx + 1) * 3 + 2] = cosT * rOut;
      uvs[(vIdx + 1) * 2] = t;
      uvs[(vIdx + 1) * 2 + 1] = 1;

      if (i < segs) {
        const a = vIdx;
        const b = vIdx + 1;
        const c = vIdx + 2;
        const d = vIdx + 3;
        indices.push(a, b, c, b, d, c);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

  _acquireSlot(pool, activeList, cursorKey) {
    const len = pool.length;
    for (let n = 0; n < len; n++) {
      const idx = (this[cursorKey] + n) % len;
      if (!pool[idx].active) {
        this[cursorKey] = (idx + 1) % len;
        pool[idx].active = true;
        activeList.push(pool[idx]);
        return pool[idx];
      }
    }
    // Pool saturated: recycle next slot in ring buffer with zero allocation
    const slot = pool[this[cursorKey]];
    this[cursorKey] = (this[cursorKey] + 1) % len;
    return slot;
  }

  // Burst directional razor-sharp hit sparks biased along hitDir
  spawnHitSparks(pos, hitDir, color, count = 18, scale = 1.0) {
    this._tmpCol.set(color || '#ffe066');
    // Build orthonormal basis around hitDir so sparks fan out along strike direction
    if (hitDir && hitDir.lengthSq() > 0.0001) {
      this._tmpDir.copy(hitDir).normalize();
    } else {
      this._tmpDir.set(0, 0.35, 1).normalize();
    }
    if (Math.abs(this._tmpDir.y) < 0.92) {
      this._tmpRight.crossVectors(this._up, this._tmpDir).normalize();
    } else {
      this._tmpRight.set(1, 0, 0);
    }
    this._tmpUp.crossVectors(this._tmpDir, this._tmpRight).normalize();

    const n = Math.min(36, Math.max(1, count));
    for (let i = 0; i < n; i++) {
      const s = this._acquireSlot(this.sparks, this.activeSparks, '_sparkCursor');
      // 30% blazing white-gold hot core sparks, 70% vivid HDR character/impact sparks
      const isHotCore = (i % 3 === 0);
      if (isHotCore) {
        s.mat.color.setRGB(1.9, 1.78, 1.32);
      } else {
        s.mat.color.copy(this._tmpCol).multiplyScalar(1.7);
      }
      s.mat.opacity = 1.0;

      // Cone spread biased strongly along hitDir (plus a few crisp ricochet sparks)
      const isRicochet = (i >= n - 3);
      const fwdSpeed = (isRicochet ? -(6 + Math.random() * 10) : (14 + Math.random() * 22)) * scale;
      const spreadAng = Math.random() * Math.PI * 2;
      const spreadMag = (4 + Math.random() * 14) * scale;
      const cosA = Math.cos(spreadAng) * spreadMag;
      const sinA = Math.sin(spreadAng) * spreadMag;

      s.vel.set(
        this._tmpDir.x * fwdSpeed + this._tmpRight.x * cosA + this._tmpUp.x * sinA,
        this._tmpDir.y * fwdSpeed + this._tmpRight.y * cosA + this._tmpUp.y * sinA + (2.5 + Math.random() * 5.5),
        this._tmpDir.z * fwdSpeed + this._tmpRight.z * cosA + this._tmpUp.z * sinA
      );

      s.mesh.position.set(
        pos.x + (Math.random() - 0.5) * 0.45,
        pos.y + (Math.random() - 0.5) * 0.45,
        pos.z + (Math.random() - 0.5) * 0.45
      );
      s.life = s.maxLife = 0.18 + Math.random() * 0.22;
      s.drag = 3.2 + Math.random() * 2.2;
      s.gravity = 18;
      s.baseScale = (0.7 + Math.random() * 0.65) * scale;
      s.mesh.visible = true;

      // Orient immediately on frame 0 so even frame-1 hitstop shows razor directional streaks!
      const spd = s.vel.length();
      if (spd > 0.05) {
        this._tmpDir.copy(s.vel).multiplyScalar(1 / spd);
        if (this._tmpDir.y < -0.999) s.mesh.quaternion.set(1, 0, 0, 0);
        else s.mesh.quaternion.setFromUnitVectors(this._up, this._tmpDir);
        const stretch = Math.min(2.6, Math.max(0.5, spd * 0.068)) * s.baseScale;
        s.mesh.scale.set(s.baseScale, stretch, s.baseScale);
      }
      // Restore _tmpDir for next spark in loop
      if (hitDir && hitDir.lengthSq() > 0.0001) {
        this._tmpDir.copy(hitDir).normalize();
      } else {
        this._tmpDir.set(0, 0.35, 1).normalize();
      }
    }
  }

  // Omnidirectional spark burst (replaces allocating spawnBurst)
  spawnRadialSparks(pos, color, count = 16, speedScale = 1.0) {
    this._tmpCol.set(color || '#ffffff');
    const n = Math.min(34, Math.max(1, count));
    for (let i = 0; i < n; i++) {
      const s = this._acquireSlot(this.sparks, this.activeSparks, '_sparkCursor');
      if (i % 4 === 0) {
        s.mat.color.setRGB(1.8, 1.72, 1.45);
      } else {
        s.mat.color.copy(this._tmpCol).multiplyScalar(1.6);
      }
      s.mat.opacity = 1.0;

      const theta = Math.random() * Math.PI * 2;
      const phi = (Math.random() - 0.25) * Math.PI * 0.85;
      const spd = (10 + Math.random() * 18) * speedScale;
      s.vel.set(
        Math.cos(theta) * Math.cos(phi) * spd,
        Math.sin(phi) * spd + 4.0,
        Math.sin(theta) * Math.cos(phi) * spd
      );
      s.mesh.position.set(
        pos.x + (Math.random() - 0.5) * 0.5,
        pos.y + (Math.random() - 0.5) * 0.5,
        pos.z + (Math.random() - 0.5) * 0.5
      );
      s.life = s.maxLife = 0.24 + Math.random() * 0.22;
      s.drag = 2.8;
      s.gravity = 18;
      s.baseScale = 0.65 + Math.random() * 0.6;
      s.mesh.visible = true;

      const vLen = s.vel.length();
      if (vLen > 0.05) {
        this._tmpDir.copy(s.vel).multiplyScalar(1 / vLen);
        if (this._tmpDir.y < -0.999) s.mesh.quaternion.set(1, 0, 0, 0);
        else s.mesh.quaternion.setFromUnitVectors(this._up, this._tmpDir);
        s.mesh.scale.set(s.baseScale, Math.min(2.3, vLen * 0.065) * s.baseScale, s.baseScale);
      }
    }
  }

  // Crisp white-gold impact flash star
  spawnImpactFlash(pos, colorHex = 0xfff4c2, isHeavy = false) {
    const f = this._acquireSlot(this.flashes, this.activeFlashes, '_flashCursor');
    f.mat.color.set(colorHex).multiplyScalar(1.65);
    f.mat.opacity = 1.0;
    f.mat.rotation = Math.random() * Math.PI * 0.5;
    f.sprite.position.copy(pos);
    f.life = f.maxLife = isHeavy ? 0.14 : 0.10;
    f.baseScale = isHeavy ? 4.6 : 3.0;
    f.spin = (Math.random() < 0.5 ? 1 : -1) * (isHeavy ? 4.5 : 3.0);
    f.sprite.scale.set(f.baseScale * 0.65, f.baseScale * 0.65, 1);
    f.sprite.visible = true;
  }

  // Pooled foot-level radial dust burst for heavy strikes, finishers, specials & landings
  spawnDustBurst(pos, count = 10, opts = {}) {
    const spread = opts.spread !== undefined ? opts.spread : 1.4;
    const outSpeed = opts.speed !== undefined ? opts.speed : 9.5;
    const colorHex = opts.colorHex !== undefined ? opts.colorHex : 0xd8cfc2;
    const scaleMult = opts.scale !== undefined ? opts.scale : 1.0;
    const n = Math.min(20, Math.max(1, count));

    for (let i = 0; i < n; i++) {
      const d = this._acquireSlot(this.dusts, this.activeDusts, '_dustCursor');
      const ang = (i / n) * Math.PI * 2 + (Math.random() - 0.5) * 0.55;
      const r = Math.random() * spread;
      d.sprite.position.set(
        pos.x + Math.cos(ang) * r,
        Math.max(0.28, (pos.y || 0) + 0.28 + Math.random() * 0.45),
        pos.z + Math.sin(ang) * r
      );
      const spd = outSpeed * (0.55 + Math.random() * 0.75);
      d.vel.set(
        Math.cos(ang) * spd,
        (1.6 + Math.random() * 3.0) * scaleMult,
        Math.sin(ang) * spd
      );
      d.mat.color.set(colorHex);
      d.mat.rotation = Math.random() * Math.PI * 2;
      d.peakOpacity = opts.opacity !== undefined ? opts.opacity : 0.56;
      d.mat.opacity = d.peakOpacity;
      d.startScale = (0.95 + Math.random() * 0.55) * scaleMult;
      d.endScale = (2.7 + Math.random() * 1.4) * scaleMult;
      d.life = d.maxLife = (opts.duration || 0.58) * (0.8 + Math.random() * 0.4);
      d.drag = 2.7;
      d.spin = (Math.random() - 0.5) * 2.8;
      d.sprite.scale.set(d.startScale, d.startScale, 1);
      d.sprite.visible = true;
    }
  }

  // Pooled expanding luminous shockwave ring (ground flat or directional impact)
  spawnShockwaveRing(pos, colorHex = 0xfde047, maxRadius = 10, duration = 0.42, normalVec = null) {
    const r = this._acquireSlot(this.rings, this.activeRings, '_ringCursor');
    r.mesh.position.copy(pos);
    if (normalVec && normalVec.lengthSq() > 0.001) {
      this._tmpDir.copy(normalVec).normalize();
      if (this._tmpDir.z < -0.999) {
        r.mesh.quaternion.set(0, 1, 0, 0);
      } else {
        r.mesh.quaternion.setFromUnitVectors(this._fwdZ, this._tmpDir);
      }
    } else {
      r.mesh.rotation.set(-Math.PI / 2, 0, Math.random() * Math.PI * 2);
    }
    this._tmpCol.set(colorHex);
    r.mat.color.copy(this._tmpCol).multiplyScalar(1.55);
    r.peakOpacity = 0.92;
    r.mat.opacity = r.peakOpacity;
    r.startScale = Math.max(0.5, maxRadius * 0.12);
    r.maxRadius = Math.max(1.8, maxRadius);
    r.life = r.maxLife = Math.max(0.14, duration);
    r.mesh.scale.set(r.startScale, r.startScale, 1);
    r.mesh.visible = true;
  }

  // Pooled curved tapered ribbon attack trail (0.15s fade, HDR + Additive)
  spawnRibbon(pos, yaw, color, opts = {}) {
    const rb = this._acquireSlot(this.ribbons, this.activeRibbons, '_ribbonCursor');
    const radius = opts.radius || 2.15;
    const mirror = opts.mirror ? -1 : 1;
    const tiltX = opts.tiltX !== undefined ? opts.tiltX : 0.14;
    const tiltZ = opts.tiltZ !== undefined ? opts.tiltZ : 0.28;
    const yawOffset = opts.yawOffset !== undefined ? opts.yawOffset : (-0.32 * mirror);

    rb.mesh.position.copy(pos);
    rb.mesh.rotation.set(tiltX, yaw + yawOffset, tiltZ, 'YXZ');
    this._tmpCol.set(color || '#38bdf8');
    rb.mat.color.copy(this._tmpCol).multiplyScalar(opts.hdrBoost || 1.6);
    rb.peakOpacity = opts.opacity || 0.96;
    rb.mat.opacity = rb.peakOpacity;
    rb.radius = radius;
    rb.mirror = mirror;
    rb.spinRate = (opts.spinRate !== undefined ? opts.spinRate : 4.2) * mirror;
    rb.life = rb.maxLife = opts.duration || 0.15;
    if (opts.vel) rb.vel.copy(opts.vel);
    else rb.vel.set(0, 0, 0);
    rb.mesh.scale.set(mirror * radius * 0.88, radius * 0.88, radius * 0.88);
    rb.mesh.visible = true;
  }

  update(dt) {
    if (!dt || dt <= 0) return;

    // 1. Update pooled Hit Sparks (velocity-oriented razor streaks)
    for (let i = this.activeSparks.length - 1; i >= 0; i--) {
      const s = this.activeSparks[i];
      s.life -= dt;
      if (s.life <= 0) {
        s.active = false;
        s.mesh.visible = false;
        const last = this.activeSparks.pop();
        if (i < this.activeSparks.length) this.activeSparks[i] = last;
        continue;
      }
      const ratio = s.life / s.maxLife;
      const damp = Math.max(0, 1 - s.drag * dt);
      s.vel.x *= damp;
      s.vel.z *= damp;
      s.vel.y = s.vel.y * damp - s.gravity * dt;
      s.mesh.position.addScaledVector(s.vel, dt);
      if (s.mesh.position.y < 0.08) {
        s.mesh.position.y = 0.08;
        s.vel.y = Math.abs(s.vel.y) * 0.42;
      }

      const spdSq = s.vel.lengthSq();
      if (spdSq > 0.0025) {
        const spd = Math.sqrt(spdSq);
        this._tmpDir.copy(s.vel).multiplyScalar(1 / spd);
        if (this._tmpDir.y < -0.999) s.mesh.quaternion.set(1, 0, 0, 0);
        else s.mesh.quaternion.setFromUnitVectors(this._up, this._tmpDir);
        const stretch = Math.min(2.6, Math.max(0.42, spd * 0.068)) * s.baseScale;
        const thin = (0.28 + 0.72 * ratio) * s.baseScale;
        s.mesh.scale.set(thin, stretch * (0.35 + 0.65 * ratio), thin);
      }
      s.mat.opacity = Math.min(1, ratio * 1.5);
    }

    // 2. Update pooled Impact Flash Stars
    for (let i = this.activeFlashes.length - 1; i >= 0; i--) {
      const f = this.activeFlashes[i];
      f.life -= dt;
      if (f.life <= 0) {
        f.active = false;
        f.sprite.visible = false;
        const last = this.activeFlashes.pop();
        if (i < this.activeFlashes.length) this.activeFlashes[i] = last;
        continue;
      }
      const p = 1 - f.life / f.maxLife;
      // Snap big on first 22%, then collapse rapidly
      const sc = p < 0.22
        ? f.baseScale * (0.65 + (p / 0.22) * 0.45)
        : f.baseScale * Math.max(0.05, 1.1 * (1 - (p - 0.22) / 0.78));
      f.sprite.scale.set(sc, sc, 1);
      f.mat.rotation += f.spin * dt;
      f.mat.opacity = p < 0.2 ? 1.0 : Math.max(0, 1 - (p - 0.2) / 0.8);
    }

    // 3. Update pooled Dust Puffs
    for (let i = this.activeDusts.length - 1; i >= 0; i--) {
      const d = this.activeDusts[i];
      d.life -= dt;
      if (d.life <= 0) {
        d.active = false;
        d.sprite.visible = false;
        const last = this.activeDusts.pop();
        if (i < this.activeDusts.length) this.activeDusts[i] = last;
        continue;
      }
      const p = 1 - d.life / d.maxLife;
      const damp = Math.max(0, 1 - d.drag * dt);
      d.vel.multiplyScalar(damp);
      d.sprite.position.addScaledVector(d.vel, dt);
      const ease = 1 - Math.pow(1 - p, 2);
      const sc = d.startScale + (d.endScale - d.startScale) * ease;
      d.sprite.scale.set(sc, sc, 1);
      d.mat.rotation += d.spin * dt;
      d.mat.opacity = d.peakOpacity * Math.pow(1 - p, 1.35);
    }

    // 4. Update pooled Shockwave Rings
    for (let i = this.activeRings.length - 1; i >= 0; i--) {
      const r = this.activeRings[i];
      r.life -= dt;
      if (r.life <= 0) {
        r.active = false;
        r.mesh.visible = false;
        const last = this.activeRings.pop();
        if (i < this.activeRings.length) this.activeRings[i] = last;
        continue;
      }
      const p = 1 - r.life / r.maxLife;
      const ease = 1 - Math.pow(1 - p, 2.4);
      const sc = r.startScale + (r.maxRadius - r.startScale) * ease;
      r.mesh.scale.set(sc, sc, 1);
      r.mat.opacity = r.peakOpacity * Math.pow(1 - p, 1.3);
    }

    // 5. Update pooled Curved Tapered Ribbon Trails (smooth 0.15s sweep + fade)
    for (let i = this.activeRibbons.length - 1; i >= 0; i--) {
      const rb = this.activeRibbons[i];
      rb.life -= dt;
      if (rb.life <= 0) {
        rb.active = false;
        rb.mesh.visible = false;
        const last = this.activeRibbons.pop();
        if (i < this.activeRibbons.length) this.activeRibbons[i] = last;
        continue;
      }
      const p = 1 - rb.life / rb.maxLife;
      rb.mesh.rotation.y += rb.spinRate * dt;
      if (rb.vel.lengthSq() > 0.001) {
        rb.mesh.position.addScaledVector(rb.vel, dt);
      }
      const sc = rb.radius * (0.88 + 0.24 * Math.sqrt(p));
      rb.mesh.scale.set(rb.mirror * sc, sc, sc);
      const fade = p < 0.18 ? (0.75 + 0.25 * (p / 0.18)) : Math.pow(1 - (p - 0.18) / 0.82, 1.55);
      rb.mat.opacity = rb.peakOpacity * Math.max(0, fade);
    }
  }

  reset() {
    for (let i = 0; i < this.activeSparks.length; i++) {
      this.activeSparks[i].active = false;
      this.activeSparks[i].mesh.visible = false;
    }
    this.activeSparks.length = 0;

    for (let i = 0; i < this.activeFlashes.length; i++) {
      this.activeFlashes[i].active = false;
      this.activeFlashes[i].sprite.visible = false;
    }
    this.activeFlashes.length = 0;

    for (let i = 0; i < this.activeDusts.length; i++) {
      this.activeDusts[i].active = false;
      this.activeDusts[i].sprite.visible = false;
    }
    this.activeDusts.length = 0;

    for (let i = 0; i < this.activeRings.length; i++) {
      this.activeRings[i].active = false;
      this.activeRings[i].mesh.visible = false;
    }
    this.activeRings.length = 0;

    for (let i = 0; i < this.activeRibbons.length; i++) {
      this.activeRibbons[i].active = false;
      this.activeRibbons[i].mesh.visible = false;
    }
    this.activeRibbons.length = 0;
  }
}

window.AnimeArena.VFXPool = VFXPool;

class CombatEngine {
  constructor(scene, game) {
    this.scene = scene;
    this.game = game;
    this.projectiles = [];
    this.effects = [];
    this.summons = [];
    this.domainZones = [];
    this._lastHitstopAt = 0;
    this.vfxPool = new VFXPool(this.scene, {
      sparkCount: 128,
      flashCount: 16,
      dustCount: 56,
      ringCount: 20,
      ribbonCount: 24
    });
  }

  // Safe facial expression bridge with rig-face (models.js) & post-engine (game.js)
  setFighterExpression(fighter, state, duration = 0.45) {
    if (!fighter) return;
    if (duration > 0) {
      fighter.exprTimer = Math.max(fighter.exprTimer || 0, duration);
    }
    if (fighter.visual && typeof fighter.visual.setFaceExpression === 'function') {
      fighter.visual.setFaceExpression(state);
    }
  }

  // Resolve vivid character/form theme color for Bloom-friendly trails & sparks
  getFighterVFXColor(fighter, fallback = '#fde047') {
    if (!fighter) return fallback;
    if (window.AnimeArena && typeof window.AnimeArena.getFighterFormData === 'function') {
      const form = window.AnimeArena.getFighterFormData(fighter.charId, fighter.formIndex || 0);
      if (form && form.auraColor) return form.auraColor;
    }
    if (fighter.config) {
      return fighter.config.glowColor || fighter.config.accentColor || fighter.config.themeColor || fallback;
    }
    return fallback;
  }

  // Dynamic curved tapered ribbon trail sweeping along arm/leg/weapon arc (0.15s fade)
  spawnLimbTrail(attacker, opts = {}) {
    if (!attacker || !this.vfxPool) return;
    const step = opts.comboStep || attacker.comboStep || 1;
    const color = opts.color || this.getFighterVFXColor(attacker, '#fde047');
    const fwd = new THREE.Vector3(Math.sin(attacker.yaw), 0, Math.cos(attacker.yaw));
    const height = opts.height !== undefined ? opts.height : (step === 3 ? 1.55 : 1.92);
    const fwdOffset = opts.fwdOffset !== undefined ? opts.fwdOffset : 0.75;
    const pos = attacker.pos.clone().add(new THREE.Vector3(fwd.x * fwdOffset, height, fwd.z * fwdOffset));

    // Vary swing plane dynamically across combo steps (hook, cross, rising kick/uppercut, heavy finisher)
    const mirror = opts.mirror !== undefined ? opts.mirror : (step === 2);
    const tiltZ = opts.tiltZ !== undefined
      ? opts.tiltZ
      : (step === 1 ? 0.24 : (step === 2 ? -0.32 : (step === 3 ? 1.02 : 0.08)));
    const tiltX = opts.tiltX !== undefined
      ? opts.tiltX
      : (step === 3 ? -0.35 : 0.14);
    const radius = opts.radius !== undefined ? opts.radius : (step === 4 ? 2.65 : 2.05);
    const duration = opts.duration !== undefined ? opts.duration : 0.15;
    const vel = fwd.clone().multiplyScalar(opts.forwardDrift !== undefined ? opts.forwardDrift : 3.2);

    this.vfxPool.spawnRibbon(pos, attacker.yaw, color, {
      radius,
      mirror,
      tiltX,
      tiltZ,
      duration,
      spinRate: opts.spinRate !== undefined ? opts.spinRate : 4.8,
      hdrBoost: opts.hdrBoost !== undefined ? opts.hdrBoost : 1.65,
      vel
    });

    // Double-layer crisp white-hot core ribbon on finishers & heavy weapon arcs
    if (opts.isFinisher || step === 4) {
      this.vfxPool.spawnRibbon(pos, attacker.yaw, '#ffffff', {
        radius: radius * 0.88,
        mirror: !mirror,
        tiltX: -tiltX * 0.5,
        tiltZ: -tiltZ * 0.7 - 0.18,
        duration: duration * 0.92,
        spinRate: 5.6,
        hdrBoost: 1.85,
        opacity: 0.88,
        vel
      });
    }
  }

  // Heavy / Special / Finisher / Ultimate ground feedback: Shockwave Ring + foot-level Dust Burst
  triggerHeavyAttackGroundVFX(fighter, colorHex, intensity = 1.0) {
    if (!fighter || !this.vfxPool) return;
    const footPos = new THREE.Vector3(fighter.pos.x, Math.max(0.14, fighter.pos.y + 0.14), fighter.pos.z);
    const col = colorHex !== undefined ? colorHex : new THREE.Color(this.getFighterVFXColor(fighter, '#fde047')).getHex();
    this.vfxPool.spawnShockwaveRing(footPos, col, 6.8 * intensity, 0.36 + 0.08 * intensity);
    this.vfxPool.spawnDustBurst(footPos, Math.round(9 * intensity), {
      spread: 1.2 * intensity,
      speed: 8.5 * intensity,
      scale: 0.92 * Math.min(1.45, intensity),
      duration: 0.54
    });
  }

  isInDomain(fighter) {
    if (!fighter || !this.domainZones.length) return false;
    for (let i = 0; i < this.domainZones.length; i++) {
      const z = this.domainZones[i];
      if (z.owner === fighter && Math.hypot(fighter.pos.x - z.x, fighter.pos.z - z.z) <= z.radius) {
        return true;
      }
    }
    return false;
  }

  clear() {
    this.projectiles.forEach((p) => this.disposeObj(p.mesh));
    this.effects.forEach((e) => this.disposeObj(e.mesh));
    this.summons.forEach((s) => this.disposeObj(s.mesh));
    this.projectiles = [];
    this.effects = [];
    this.summons = [];
    this.domainZones = [];
    if (this.vfxPool) this.vfxPool.reset();
  }

  disposeObj(obj) {
    if (!obj) return;
    this.scene.remove(obj);
    obj.traverse((child) => {
      if (child.geometry && !(child.geometry.userData && child.geometry.userData._shared)) child.geometry.dispose();
      if (child.material) {
        if (Array.isArray(child.material)) child.material.forEach((m) => m.dispose());
        else child.material.dispose();
      }
    });
  }

  // Execute Form Evolution OR Sung Jin-Woo Shadow Commander Summon via [F] key (50 Energy!)
  transformFighter(fighter, isRemoteReplay = false, forcedFormIndex = null) {
    if (!fighter || fighter.hp <= 0) return false;

    // SPECIAL [F] ABILITY FOR SUNG JIN-WOO: ARISE IGRIS & BERU!
    if (fighter.config.fAbility === 'summon_shadow_commander') {
      if (!isRemoteReplay) {
        if (fighter.energy < 50) {
          if (fighter === this.game.localPlayer) {
            this.game.showToast(`Cần đủ 50 năng lượng để triệu hồi Igris / Beru [F] (${Math.floor(fighter.energy)}/50)!`, '#a855f7');
          }
          return false;
        }
        fighter.energy = Math.max(0, fighter.energy - 50);
      }
      const nextStep = forcedFormIndex !== null ? forcedFormIndex : ((fighter.shadowSummonStep || 0) + 1);
      fighter.shadowSummonStep = nextStep;
      const target = fighter === this.game.localPlayer ? this.game.remotePlayer : this.game.localPlayer;
      this.summonNamedShadow(fighter, target, nextStep);
      if (!isRemoteReplay && this.game.mode === 'online' && fighter === this.game.localPlayer) {
        this.game.net.sendTransform(nextStep);
      }
      return true;
    }

    const forms = fighter.config.forms;
    if (!forms || forms.length <= 1) {
      if (fighter === this.game.localPlayer && !isRemoteReplay) {
        this.game.showToast(`${fighter.config.name} không có biến hình phím [F].`, '#94a3b8');
      }
      return false;
    }

    const nextIdx = forcedFormIndex !== null ? forcedFormIndex : fighter.formIndex + 1;
    if (nextIdx >= forms.length) {
      if (fighter === this.game.localPlayer && !isRemoteReplay) {
        this.game.showToast('Đã đạt hình thái tối thượng cao nhất!', '#fde047');
      }
      return false;
    }

    if (!isRemoteReplay) {
      if (fighter.energy < 50) {
        if (fighter === this.game.localPlayer) {
          this.game.showToast(`Cần đủ 50 năng lượng để biến hình [F] (hiện có ${Math.floor(fighter.energy)}/50)!`, '#f59e0b');
        }
        return false;
      }
      fighter.energy = Math.max(0, fighter.energy - 50);
    }

    fighter.formIndex = nextIdx;
    const form = forms[nextIdx];
    window.AnimeArena.modelFactory.applyFormVisual(fighter.visual, nextIdx);
    window.AnimeArena.sound.play('transform');

    // Epic Transformation Light Pillar + Shockwave Burst + Pooled Foot Dust
    const colHex = new THREE.Color(form.auraColor || '#fde047').getHex();
    this.setFighterExpression(fighter, 'attack', 0.85);
    this.triggerHeavyAttackGroundVFX(fighter, colHex, 1.55);
    this.spawnRingWave(fighter.pos.clone().add(new THREE.Vector3(0, 0.25, 0)), colHex, 18, 0.9);
    this.spawnBurst(fighter.pos.clone().add(new THREE.Vector3(0, 2.0, 0)), form.auraColor || '#fde047', 34);

    const pillar = new THREE.Mesh(
      new THREE.CylinderGeometry(2.2, 2.8, 36, 16, 1, true),
      new THREE.MeshBasicMaterial({ color: colHex, transparent: true, opacity: 0.58, side: THREE.DoubleSide })
    );
    pillar.position.set(fighter.pos.x, 18, fighter.pos.z);
    this.scene.add(pillar);
    this.effects.push({
      mesh: pillar,
      life: 0.75,
      maxLife: 0.75,
      update: (e) => {
        const r = e.life / e.maxLife;
        pillar.scale.set(1 + (1 - r) * 0.8, 1, 1 + (1 - r) * 0.8);
        pillar.material.opacity = r * 0.6;
      }
    });

    fighter.invulnerable = Math.max(fighter.invulnerable, 1.0);
    // Jin-Woo 3-Form Shadow Monarch Ascension (Form 0: Arc Kien -> Form 1: Shadow Monarch -> Form 2: Horned Helmet Monarch)
    let healNote = '';
    if (fighter.charId === 'jinwoo') {
      if (fighter.hp < fighter.maxHp) {
        const gained = Math.min(175, Math.round(fighter.maxHp - fighter.hp));
        fighter.hp = Math.min(fighter.maxHp, fighter.hp + 175);
        if (gained > 0) {
          this.game.spawnDamagePopup(fighter.pos, `+${gained} HP (LEVEL UP!)`, '#4ade80');
          healNote = ` • +${gained} HP`;
        }
      } else {
        this.game.spawnDamagePopup(fighter.pos, nextIdx >= 2 ? 'SHADOW MONARCH MAX!' : 'ARISE — MONARCH!', '#c084fc');
      }
      if (nextIdx >= 1) {
        this.activateAwakening(fighter, nextIdx >= 2 ? 22 : 16);
        fighter.buffTimer = Math.max(fighter.buffTimer || 0, nextIdx >= 2 ? 12.0 : 8.0);
        if (this.vfxPool) {
          const jFoot = new THREE.Vector3(fighter.pos.x, Math.max(0.18, fighter.pos.y + 0.18), fighter.pos.z);
          this.vfxPool.spawnShockwaveRing(jFoot, 0x6b21a8, nextIdx >= 2 ? 24 : 18, 0.72);
          this.vfxPool.spawnShockwaveRing(jFoot.clone().add(new THREE.Vector3(0, 0.06, 0)), 0xc084fc, nextIdx >= 2 ? 17 : 12, 0.55);
          this.vfxPool.spawnRadialSparks(fighter.pos.clone().add(new THREE.Vector3(0, 2.0, 0)), '#7e22ce', 24, 1.25);
          this.vfxPool.spawnRadialSparks(fighter.pos.clone().add(new THREE.Vector3(0, 2.0, 0)), '#e9d5ff', 14, 1.1);
        }
      }
    }
    this.game.addShake(0.75);
    this.game.showSkillBanner(`${fighter.config.name}: ${form.name.toUpperCase()} (${form.badge})${healNote}!`, form.auraColor || '#fde047');

    // Exact ABA Awakening Cutscene for Gilgamesh ("Pathetic Mongrels..." on King's Throne: Burnished Gold/Royal Sapphire Seat + Velvet Crimson Canopy + Giant Babylonian Seal!)
    if (fighter.charId === 'gilgamesh' && nextIdx >= 1) {
      const throne = new THREE.Group();
      const imperialGoldMat = new THREE.MeshPhysicalMaterial({ color: 0xeab308, emissive: 0x92400e, emissiveIntensity: 0.42, metalness: 0.72, roughness: 0.18, clearcoat: 0.9 });
      const brightTrimMat = new THREE.MeshStandardMaterial({ color: 0xfde047, emissive: 0xd97706, emissiveIntensity: 0.55, metalness: 0.65, roughness: 0.16 });
      const royalSapphireMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, emissive: 0x1d4ed8, emissiveIntensity: 0.48, metalness: 0.35, roughness: 0.24 });
      const velvetCrimsonMat = new THREE.MeshStandardMaterial({ color: 0x7f1d1d, emissive: 0x450a0a, emissiveIntensity: 0.42, roughness: 0.58, side: THREE.DoubleSide });

      const dais = new THREE.Mesh(new THREE.CylinderGeometry(2.35, 2.65, 0.28, 8), imperialGoldMat);
      dais.position.y = 0.14;
      const daisTrim = new THREE.Mesh(new THREE.TorusGeometry(2.45, 0.07, 6, 24), brightTrimMat);
      daisTrim.rotation.x = Math.PI / 2;
      daisTrim.position.y = 0.28;

      const seat = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.78, 2.25), imperialGoldMat);
      seat.position.y = 0.56;
      const cushion = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.22, 1.85), velvetCrimsonMat);
      cushion.position.y = 1.0;
      const armL = new THREE.Mesh(new THREE.BoxGeometry(0.44, 1.6, 2.25), imperialGoldMat);
      armL.position.set(-1.38, 1.05, 0);
      const armR = armL.clone(); armR.position.x = 1.38;
      const stripeL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.66, 2.32), royalSapphireMat);
      stripeL.position.set(-1.38, 1.06, 0);
      const stripeR = stripeL.clone(); stripeR.position.x = 1.38;
      const backRest = new THREE.Mesh(new THREE.BoxGeometry(2.75, 3.15, 0.36), imperialGoldMat);
      backRest.position.set(0, 1.98, -0.96);
      const backBlueL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.22, 0.44), royalSapphireMat);
      backBlueL.position.set(-1.24, 1.98, -0.96);
      const backBlueR = backBlueL.clone(); backBlueR.position.x = 1.24;
      const crownCrest = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), brightTrimMat);
      crownCrest.position.set(0, 3.72, -0.96);

      const canopyL = new THREE.Mesh(new THREE.ConeGeometry(1.18, 4.6, 4), velvetCrimsonMat);
      canopyL.position.set(-0.96, 3.1, -0.82);
      canopyL.rotation.z = -0.26;
      const canopyR = new THREE.Mesh(new THREE.ConeGeometry(1.18, 4.6, 4), velvetCrimsonMat);
      canopyR.position.set(0.96, 3.1, -0.82);
      canopyR.rotation.z = 0.26;
      const canopyMid = new THREE.Mesh(new THREE.ConeGeometry(0.92, 4.9, 4), velvetCrimsonMat);
      canopyMid.position.set(0, 3.28, -1.06);
      const finialMid = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.7, 4), brightTrimMat);
      finialMid.position.set(0, 5.85, -1.06);

      // Giant Rotating Babylonian Imperial Magic Circle on the ground beneath the throne!
      const sealDisc = new THREE.Mesh(
        new THREE.PlaneGeometry(14.5, 14.5),
        new THREE.MeshBasicMaterial({
          map: this.getBabylonSealTexture('imperial'),
          transparent: true,
          opacity: 0.94,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
          toneMapped: false
        })
      );
      sealDisc.rotation.x = -Math.PI / 2;
      sealDisc.position.y = 0.12;

      const outerHalo = new THREE.Mesh(
        new THREE.PlaneGeometry(16.2, 16.2),
        new THREE.MeshBasicMaterial({
          map: this.getBabylonRuneRingTexture(true),
          transparent: true,
          opacity: 0.88,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
          toneMapped: false
        })
      );
      outerHalo.rotation.x = -Math.PI / 2;
      outerHalo.position.y = 0.16;

      // 6 Golden Vertical Pillar Rays rising around the King's Throne
      const rayRingGrp = new THREE.Group();
      const rayMat = new THREE.MeshBasicMaterial({
        color: 0xf59e0b,
        transparent: true,
        opacity: 0.42,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false
      });
      for (let ri = 0; ri < 6; ri++) {
        const ra = (ri / 6) * Math.PI * 2;
        const ray = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.48, 16, 8, 1, true), rayMat);
        ray.position.set(Math.cos(ra) * 5.2, 8.0, Math.sin(ra) * 5.2);
        rayRingGrp.add(ray);
      }

      throne.add(
        dais, daisTrim, seat, cushion, armL, armR, stripeL, stripeR,
        backRest, backBlueL, backBlueR, crownCrest,
        canopyL, canopyR, canopyMid, finialMid,
        sealDisc, outerHalo, rayRingGrp
      );
      throne.position.set(fighter.pos.x, fighter.pos.y, fighter.pos.z);
      throne.rotation.y = fighter.yaw;
      this.scene.add(throne);
      let emberAccum = 0;
      this.effects.push({
        mesh: throne,
        life: 1.75,
        maxLife: 1.75,
        update: (e, dt) => {
          const p = 1 - e.life / e.maxLife;
          const fade = p > 0.78 ? Math.max(0, (1 - p) / 0.22) : 1.0;
          throne.position.set(fighter.pos.x, fighter.pos.y + Math.sin(p * Math.PI) * 0.55, fighter.pos.z);
          throne.rotation.y = fighter.yaw;
          sealDisc.rotation.z += dt * 1.4;
          outerHalo.rotation.z -= dt * 2.2;
          rayRingGrp.rotation.y += dt * 0.9;
          sealDisc.material.opacity = 0.94 * fade;
          outerHalo.material.opacity = 0.88 * fade;
          rayMat.opacity = (0.34 + Math.sin(p * 18) * 0.1) * fade;
          emberAccum += dt;
          if (emberAccum >= 0.09 && this.vfxPool) {
            emberAccum = 0;
            this.vfxPool.spawnRadialSparks(
              fighter.pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 4.5, 0.8 + Math.random() * 2.5, (Math.random() - 0.5) * 4.5)),
              Math.random() < 0.45 ? '#dc2626' : '#f59e0b',
              5,
              0.72
            );
          }
        }
      });
    }

    // Immediately refresh HUD skill bar & form badge if local player transformed
    if (fighter === this.game.localPlayer) {
      this.game.buildSkillBarHUD();
      this.game.updateHUDNames();
    } else {
      this.game.updateHUDNames();
    }

    if (!isRemoteReplay && this.game.mode === 'online' && fighter === this.game.localPlayer) {
      this.game.net.sendTransform(fighter.formIndex);
    }
    return true;
  }

  // Execute a skill slot (1..6) for attacker against target
  triggerSkill(attacker, target, slotIndex, isRemoteReplay = false) {
    if (!attacker || attacker.hp <= 0) return false;
    if (!isRemoteReplay && attacker.stunTimer > 0) return false;

    const form = window.AnimeArena.getFighterFormData(attacker.charId, attacker.formIndex);
    const skill = form.skills[slotIndex - 1];
    if (!skill) return false;

    if (!isRemoteReplay) {
      if (attacker.cooldowns[slotIndex] > 0) return false;
      if (attacker.energy < skill.energyCost) {
        if (attacker === this.game.localPlayer) {
          this.game.showToast('Không đủ năng lượng (Mana/Ki)!', '#f59e0b');
        }
        return false;
      }
      attacker.cooldowns[slotIndex] = skill.cooldown;
      attacker.energy = Math.max(0, attacker.energy - skill.energyCost);
    }

    // Face opponent or forward aim direction when attacking
    if (target && target.hp > 0) {
      const dx = target.pos.x - attacker.pos.x;
      const dz = target.pos.z - attacker.pos.z;
      const dist = Math.hypot(dx, dz);
      if (dist < skill.range * 1.45 || skill.type.includes('teleport') || skill.type.includes('ultimate')) {
        attacker.yaw = Math.atan2(dx, dz);
      }
    }

    const fwd = new THREE.Vector3(Math.sin(attacker.yaw), 0, Math.cos(attacker.yaw)).normalize();
    // Apply +10% cumulative form multiplier (SSJ1-4, Gear 3-5, Kurama!) + temporary buff
    const baseMult = form.powerMult || 1.0;
    const domainDmg = this.isInDomain(attacker) ? 1.15 : 1.0;
    const dmgScale = baseMult * (attacker.buffTimer > 0 ? 1.2 : 1.0) * domainDmg;
    const sfx = window.AnimeArena.sound;

    // Broadcast skill to remote peer if local player initiated it
    if (!isRemoteReplay && this.game.mode === 'online' && attacker === this.game.localPlayer) {
      this.game.net.sendSkill(slotIndex, attacker.pos, attacker.yaw);
    }

    // Automatic attacker facial expression ('attack' for 0.45s)
    this.setFighterExpression(attacker, 'attack', 0.45);

    // Heavy / Special / Finisher / Ultimate ground Shockwave Ring + pooled foot-level Dust Burst
    const sType = skill.type || '';
    const isLightBasic = (sType === 'melee' || sType === 'aba_chain_m1' || sType === 'jinwoo_spatial_m1' || sType === 'sj_dodge_roll' || sType === 'sj_dagger_slash');
    if (!isLightBasic) {
      const isUlt = (
        slotIndex === 6 ||
        sType.includes('ultimate') ||
        sType.includes('bajrang') ||
        sType.includes('enuma') ||
        sType.includes('eclipse') ||
        sType.includes('arise') ||
        sType.includes('supreme') ||
        sType.includes('galaxy') ||
        sType.includes('shenron') ||
        sType.includes('kurama') ||
        sType.includes('heavens_throne')
      );
      const isSpecialOrHeavy = isUlt || (
        slotIndex !== 5 && (
          (skill.energyCost || 0) >= 12 ||
          (skill.damage || 0) >= 80 ||
          sType.includes('slam') ||
          sType.includes('beam') ||
          sType.includes('kame') ||
          sType.includes('dash') ||
          sType.includes('nova') ||
          sType.includes('giant') ||
          sType.includes('red_hawk') ||
          sType.includes('domain') ||
          sType.includes('wrath') ||
          sType.includes('claw') ||
          sType.includes('slash') ||
          sType.includes('strike') ||
          sType.includes('desperation')
        )
      );
      if (isSpecialOrHeavy) {
        const fxHex = new THREE.Color(skill.color || this.getFighterVFXColor(attacker, '#fde047')).getHex();
        this.triggerHeavyAttackGroundVFX(attacker, fxHex, isUlt ? 1.45 : 1.0);
      }
    }

    switch (skill.type) {
      case 'melee':
        this.doMeleeCombo(attacker, target, skill, fwd, dmgScale);
        break;
      case 'beam':
        sfx.play('beam');
        this.game.showSkillBanner(`${attacker.config.name}: ${skill.name.toUpperCase()}!`, skill.color);
        attacker.anim = 'cast_beam';
        attacker.animTimer = 0.85;
        this.spawnBeam(attacker, target, fwd, skill.color, 0xe0f7ff, skill.range, 1.35, skill.damage * dmgScale, 0.9);
        this.game.addShake(0.45);
        break;
      case 'teleport_strike':
      case 'shadow_teleport':
        sfx.play('teleport');
        this.doTeleportStrike(attacker, target, skill, dmgScale);
        break;
      case 'barrage':
        sfx.play('barrage');
        attacker.anim = 'skill';
        attacker.animTimer = 0.55;
        this.spawnBarrage(attacker, target, fwd, skill, dmgScale);
        break;
      case 'dash_dragon':
        sfx.play('transform');
        this.game.showSkillBanner('LONG QUYỀN — DRAGON FIST!', skill.color);
        this.doDashStrike(attacker, target, fwd, skill, dmgScale, true);
        break;
      case 'ultimate_spirit_bomb':
        sfx.play('transform');
        this.game.showSkillBanner(`${attacker.config.name}: ${skill.name.toUpperCase()}!`, skill.color);
        attacker.anim = 'ultimate';
        attacker.animTimer = 1.05;
        this.spawnGiantOrb(attacker, target, fwd, new THREE.Color(skill.color).getHex(), 0xffffff, 3.6, skill.damage * dmgScale, 28);
        this.game.addShake(0.8);
        break;
      case 'kame_charged':
        this.doKameCharged(attacker, target, fwd, skill, dmgScale);
        break;
      case 'kaioken_slam':
        this.doKaiokenSlam(attacker, target, fwd, skill, dmgScale);
        break;
      case 'spirit_bomb_charge':
        this.doSpiritBombCharge(attacker, target, fwd, skill, dmgScale);
        break;
      case 'angry_cone':
        this.doAngryCone(attacker, target, fwd, skill, dmgScale);
        break;
      case 'golden_nova':
        this.doGoldenNova(attacker, target, skill, dmgScale);
        break;
      case 'sky_lightning_strike':
        this.doSkyLightningStrike(attacker, target, skill, dmgScale);
        break;
      case 'vanish_blitz':
        this.doVanishBlitz(attacker, target, skill, dmgScale);
        break;
      case 'helix_waves':
        this.doHelixWaves(attacker, target, fwd, skill, dmgScale);
        break;
      case 'flank_barrage':
        this.doFlankBarrage(attacker, target, fwd, skill, dmgScale);
        break;
      case 'shenron_dragon_3d':
        this.doShenronDragon3D(attacker, target, fwd, skill, dmgScale);
        break;
      case 'twin_dragons':
        this.doTwinDragons(attacker, target, fwd, skill, dmgScale);
        break;
      case 'dimension_scream':
        this.doDimensionScream(attacker, target, skill, dmgScale);
        break;
      case 'ui_unseen_strikes':
        this.doUIUnseenStrikes(attacker, target, fwd, skill, dmgScale);
        break;
      case 'ui_galaxy_impact':
        this.doUIGalaxyImpact(attacker, target, skill, dmgScale);
        break;
      case 'ui_supreme_kame':
        this.doUISupremeKame(attacker, target, fwd, skill, dmgScale);
        break;
      case 'luffy_stretch_fist':
        this.doLuffyStretchFist(attacker, target, fwd, skill, dmgScale);
        break;
      case 'luffy_gatling_arms':
        this.doLuffyGatlingArms(attacker, target, fwd, skill, dmgScale);
        break;
      case 'luffy_twin_palms':
        this.doLuffyTwinPalms(attacker, target, fwd, skill, dmgScale);
        break;
      case 'luffy_bending_culverin':
        this.doLuffyBendingCulverin(attacker, target, fwd, skill, dmgScale);
        break;
      case 'luffy_leg_whip':
        this.doLuffyLegWhip(attacker, target, fwd, skill, dmgScale);
        break;
      case 'luffy_red_hawk':
        this.doLuffyRedHawk(attacker, target, fwd, skill, dmgScale);
        break;
      case 'luffy_giant_slam':
        this.doLuffyGiantSlam(attacker, target, fwd, skill, dmgScale);
        break;
      case 'luffy_bajrang_gun':
        this.doLuffyBajrangGun(attacker, target, fwd, skill, dmgScale);
        break;
      case 'luffy_kaminari':
        this.doLuffyKaminari(attacker, target, fwd, skill, dmgScale);
        break;
      case 'aba_gates_barrage':
        this.doABAGatesBarrage(attacker, target, fwd, skill, dmgScale);
        break;
      case 'aba_exterminate':
        this.doABAExterminate(attacker, target, fwd, skill, dmgScale);
        break;
      case 'aba_rapid_fire':
        this.doABARapidFire(attacker, target, fwd, skill, dmgScale);
        break;
      case 'aba_zasshu_counter':
        this.doABAZasshuCounter(attacker, target, skill, dmgScale);
        break;
      case 'aba_enuma_elish_air':
        this.doABAEnumaElishAir(attacker, target, fwd, skill, dmgScale);
        break;
      case 'aba_heavens_throne':
        this.doABAHeavensThrone(attacker, target, fwd, skill, dmgScale);
        break;
      case 'aba_enkidu_pierce':
        this.doABAEnkiduPierce(attacker, target, skill, dmgScale);
        break;
      case 'aba_chain_m1':
        this.doABAChainM1(attacker, target, skill, fwd, dmgScale);
        break;
      case 'instant_kamehameha':
        sfx.play('teleport');
        this.game.showSkillBanner(`${attacker.config.name}: ${skill.name.toUpperCase()}!`, skill.color);
        this.doInstantKamehameha(attacker, target, skill, dmgScale);
        break;
      case 'meteor_combination':
        sfx.play('teleport');
        this.game.showSkillBanner(`${attacker.config.name}: ${skill.name.toUpperCase()}!`, skill.color);
        this.doMeteorCombination(attacker, target, skill, dmgScale);
        break;
      case 'kurama_avatar':
        sfx.play('transform');
        this.game.showSkillBanner('KURAMA AVATAR — HÓA THÂN CỬU VĨ!', '#facc15');
        this.spawnKuramaAvatar(attacker, target, fwd, skill, dmgScale);
        break;
      case 'enkidu_bind':
        sfx.play('arise');
        this.game.showSkillBanner('ENKIDU: THIÊN CHI TỎA!', '#fde047');
        this.doEnkiduBind(attacker, target, skill, dmgScale);
        break;
      case 'sha_naqba_imuru':
        sfx.play('heal');
        this.game.showSkillBanner('SHA NAQBA IMURU — ĐÔI MẮT NHÌN THẤU VẠN VẬT!', '#fde047');
        this.doShaNaqbaImuru(attacker, target, skill, dmgScale);
        break;
      case 'gate_of_babylon':
        sfx.play('slash');
        this.game.showSkillBanner('GATE OF BABYLON — VƯƠNG TÀI BẢO KHỐ!', '#facc15');
        attacker.anim = 'skill';
        attacker.animTimer = 0.65;
        this.spawnGateOfBabylon(attacker, target, fwd, skill, dmgScale);
        break;
      case 'ultimate_enuma_elish':
        sfx.play('excalibur');
        this.game.showSkillBanner('ENUMA ELISH!! — THIÊN ĐỊA QUAI LY!', '#ef4444');
        attacker.anim = 'ultimate';
        attacker.animTimer = 1.2;
        this.spawnBeam(attacker, target, fwd, '#ef4444', 0xfef08a, skill.range, 3.1, skill.damage * dmgScale, 1.3);
        this.spawnRingWave(attacker.pos.clone().add(new THREE.Vector3(0, 0.25, 0)), 0xef4444, 22, 0.85);
        this.game.addShake(1.1);
        break;
      case 'dagger_rush':
        sfx.play('slash');
        this.doDaggerRush(attacker, target, fwd, skill, dmgScale);
        break;
      case 'gravity_pull':
        sfx.play('arise');
        this.doRulersAuthority(attacker, target, skill, dmgScale);
        break;
      case 'domain_aoe':
        sfx.play('arise');
        this.game.showSkillBanner('LÃNH ĐỊA QUÂN VƯƠNG!', '#a855f7');
        this.doMonarchDomain(attacker, target, skill, dmgScale);
        break;
      case 'ultimate_arise':
        sfx.play('arise');
        this.game.showSkillBanner('"TRỖI DẬY!" — ARISE!', '#9333ea');
        this.activateAwakening(attacker, 14);
        attacker.anim = 'ultimate';
        attacker.animTimer = 0.95;
        this.spawnShadowArmy(attacker, target, skill.damage * dmgScale);
        this.game.addShake(0.85);
        break;
      // --- SUNG JIN-WOO 3-FORM KIT & +200% DEEP-VIOLET SPATIAL SLASH M1 ---
      case 'jinwoo_spatial_m1':
        this.doJinWooSpatialSlashM1(attacker, target, skill, fwd, dmgScale);
        break;
      case 'sj_dagger_slash':
        this.doSjDaggerSlash(attacker, target, fwd, skill, dmgScale);
        break;
      case 'sj_dodge_roll':
        this.doSjDodgeRoll(attacker, fwd, skill);
        break;
      case 'sj_weak_strike':
        this.doSjWeakStrike(attacker, target, fwd, skill, dmgScale);
        break;
      case 'sj_hunters_desperation':
        this.doSjHuntersDesperation(attacker, target, fwd, skill, dmgScale);
        break;
      case 'sj_assassins_step':
        this.doSjAssassinsStep(attacker, target, skill, dmgScale);
        break;
      case 'sj_rulers_hand':
        this.doSjRulersHand(attacker, target, fwd, skill, dmgScale);
        break;
      case 'sj_void_step':
        this.doSjVoidStep(attacker, target, fwd, skill, dmgScale);
        break;
      case 'sj_summon_tank':
        this.doSjSummonTank(attacker, target, skill, dmgScale);
        break;
      case 'sj_shadow_rain':
        this.doSjShadowRain(attacker, target, fwd, skill, dmgScale);
        break;
      case 'sj_summon_beru':
        this.doSjSummonBeru(attacker, target, skill, dmgScale);
        break;
      case 'sj_dark_claw':
        this.doSjDarkClaw(attacker, target, fwd, skill, dmgScale);
        break;
      case 'sj_rulers_authority':
        this.doSjRulersAuthority(attacker, target, fwd, skill, dmgScale);
        break;
      case 'sj_monarch_domain':
        sfx.play('arise');
        this.game.showSkillBanner("MONARCH'S DOMAIN (+15% DMG/DEF/SPEED!)", '#a855f7');
        this.doSjMonarchDomain(attacker, target, skill, dmgScale);
        break;
      case 'sj_shadow_surge':
        this.doSjShadowSurge(attacker, target, skill, dmgScale);
        break;
      case 'sj_summon_igris':
        this.doSjSummonIgris(attacker, target, skill, dmgScale);
        break;
      case 'sj_army_small':
        this.doSjArmy(attacker, target, skill, dmgScale, 3, 'SHADOW SOLDIERS (3)!');
        break;
      case 'sj_army_of_shadows':
        this.doSjArmy(attacker, target, skill, dmgScale, skill.count || 8, 'ARMY OF SHADOWS (8)!');
        break;
      case 'sj_arise':
        this.activateAwakening(attacker, 14);
        this.doSjArmy(attacker, target, skill, dmgScale, skill.count || 18, '"ARISE!" — 18 SHADOW SOLDIERS!');
        break;
      case 'sj_eternal_slash':
        this.doSjEternalSlash(attacker, target, fwd, skill, dmgScale);
        break;
      case 'sj_temporal_rift':
        this.doSjTemporalRift(attacker, target, fwd, skill, dmgScale);
        break;
      case 'sj_monarch_wrath':
        this.doSjMonarchWrath(attacker, target, fwd, skill, dmgScale);
        break;
      case 'sj_endless_eclipse':
        this.doSjEndlessEclipse(attacker, target, fwd, skill, dmgScale);
        break;
      case 'wind_wave':
        sfx.play('rasengan');
        attacker.anim = 'skill';
        attacker.animTimer = 0.55;
        this.spawnWindWave(attacker, target, fwd, skill, dmgScale);
        break;
      case 'dash_cleave':
        sfx.play('slash');
        this.doDashStrike(attacker, target, fwd, skill, dmgScale, false);
        break;
      case 'sword_waves':
        sfx.play('slash');
        attacker.anim = 'skill';
        attacker.animTimer = 0.5;
        this.spawnCrescentWaves(attacker, target, fwd, skill, dmgScale);
        break;
      case 'heal_barrier':
        sfx.play('heal');
        this.game.showSkillBanner('AVALON — THÁNH ĐỊA BẤT TỬ!', '#fde047');
        this.doAvalonBarrier(attacker, target, skill, dmgScale);
        break;
      case 'ultimate_excalibur':
        sfx.play('excalibur');
        this.game.showSkillBanner(`${attacker.config.name}: ${skill.name.toUpperCase()}!`, skill.color);
        attacker.anim = 'ultimate';
        attacker.animTimer = 1.15;
        this.spawnBeam(attacker, target, fwd, skill.color, 0xffffff, skill.range, 2.75, skill.damage * dmgScale, 1.25);
        this.spawnRingWave(attacker.pos.clone().add(new THREE.Vector3(0, 0.2, 0)), new THREE.Color(skill.color).getHex(), 16, 0.7);
        this.game.addShake(1.0);
        break;
      case 'rasengan_dash':
        sfx.play('rasengan');
        this.doRasenganDash(attacker, target, fwd, skill, dmgScale);
        break;
      case 'summon_clones':
        sfx.play('teleport');
        this.spawnNarutoClones(attacker, target, skill.damage * dmgScale);
        break;
      case 'kunai_fan':
        sfx.play('slash');
        attacker.anim = 'skill';
        attacker.animTimer = 0.45;
        this.spawnKunaiFan(attacker, target, fwd, skill, dmgScale);
        break;
      case 'rasenshuriken':
        sfx.play('rasengan');
        this.game.showSkillBanner('PHONG ĐỘN: RASENSHURIKEN!', '#67e8f9');
        attacker.anim = 'skill';
        attacker.animTimer = 0.65;
        this.spawnRasenshuriken(attacker, target, fwd, skill.damage * dmgScale);
        break;
      case 'ultimate_bijuudama':
        sfx.play('transform');
        this.game.showSkillBanner(`${attacker.config.name}: ${skill.name.toUpperCase()}!`, skill.color);
        attacker.anim = 'ultimate';
        attacker.animTimer = 1.05;
        this.spawnGiantOrb(attacker, target, fwd, 0x2e1065, new THREE.Color(skill.color).getHex(), 3.4, skill.damage * dmgScale, 32);
        this.game.addShake(0.85);
        break;
    }

    return true;
  }

  activateAwakening(fighter, duration) {
    fighter.awakenedTimer = Math.max(fighter.awakenedTimer, duration);
    window.AnimeArena.modelFactory.setAwakened(fighter.visual, true);
    this.spawnRingWave(fighter.pos.clone().add(new THREE.Vector3(0, 0.2, 0)), new THREE.Color(fighter.config.glowColor).getHex(), 11, 0.65);
  }

  // --- BASIC ATTACK [5 / M1] 4-HIT COMBO ---
  doMeleeCombo(attacker, target, skill, fwd, dmgScale) {
    attacker.comboStep = ((attacker.comboStep || 0) % 4) + 1;
    attacker.anim = 'attack';
    attacker.animTimer = 0.32;
    const isFinisher = attacker.comboStep === 4;

    // Slight forward step on attack
    attacker.vel.x += fwd.x * (isFinisher ? 11 : 6.5);
    attacker.vel.z += fwd.z * (isFinisher ? 11 : 6.5);

    const isBlade = attacker.charId === 'saber' || attacker.charId === 'jinwoo';
    window.AnimeArena.sound.play(isBlade ? 'slash' : 'swing');

    // Dynamic Curved Tapered Ribbon Attack Trail (0.15s smooth fade, Additive + Bloom)
    const trailColor = skill.color || this.getFighterVFXColor(attacker, '#fde047');
    this.spawnLimbTrail(attacker, {
      comboStep: attacker.comboStep,
      color: trailColor,
      radius: isFinisher ? 2.75 : (isBlade ? 2.35 : 2.0),
      duration: 0.15,
      isFinisher
    });

    // Finisher (Step 4): Shockwave Ring + pooled foot-level Dust Burst beneath striker!
    if (isFinisher) {
      this.triggerHeavyAttackGroundVFX(attacker, new THREE.Color(trailColor).getHex(), 1.05);
    }

    // Hit check
    if (target && target.hp > 0) {
      const toTarget = new THREE.Vector3().subVectors(target.pos, attacker.pos);
      const dist = toTarget.length();
      toTarget.y = 0;
      const facingDot = dist > 0.01 ? toTarget.normalize().dot(fwd) : 1;
      if (dist <= skill.range + (isFinisher ? 1.2 : 0) && (dist < 2.4 || facingDot > 0.15)) {
        const dmg = skill.damage * (isFinisher ? 1.45 : 1.0) * dmgScale;
        const kb = fwd.clone().multiplyScalar(isFinisher ? 18 : 7);
        kb.y = isFinisher ? 7.5 : 2.0;
        this.applyDamage(attacker, target, dmg, kb, isFinisher ? 0.35 : 0.12, isFinisher);
        // Basic attacks regenerate energy!
        attacker.energy = Math.min(attacker.maxEnergy, attacker.energy + 9);
      }
    }
  }

  // --- TELEPORT BEHIND TARGET (Goku Instant Transmission / Jin-Woo Shadow Step) ---
  doTeleportStrike(attacker, target, skill, dmgScale) {
    const startPos = attacker.pos.clone();
    this.spawnBurst(startPos.clone().add(new THREE.Vector3(0, 1.8, 0)), skill.color, 18);

    if (target && target.hp > 0) {
      const backX = target.pos.x - Math.sin(target.yaw) * 3.0;
      const backZ = target.pos.z - Math.cos(target.yaw) * 3.0;
      attacker.pos.x = backX;
      attacker.pos.z = backZ;
      attacker.pos.y = target.pos.y;
      attacker.yaw = Math.atan2(target.pos.x - attacker.pos.x, target.pos.z - attacker.pos.z);
    } else {
      attacker.pos.x += Math.sin(attacker.yaw) * 14;
      attacker.pos.z += Math.cos(attacker.yaw) * 14;
    }

    this.spawnBurst(attacker.pos.clone().add(new THREE.Vector3(0, 1.8, 0)), skill.color, 22);
    attacker.anim = 'attack';
    attacker.animTimer = 0.45;
    this.spawnLimbTrail(attacker, { color: skill.color, radius: 2.55, tiltZ: -0.35, duration: 0.15, isFinisher: true });

    if (target && target.hp > 0 && attacker.pos.distanceTo(target.pos) <= 7.5) {
      const fwd = new THREE.Vector3(Math.sin(attacker.yaw), 0, Math.cos(attacker.yaw));
      const kb = fwd.multiplyScalar(15);
      kb.y = 5.5;
      this.applyDamage(attacker, target, skill.damage * dmgScale, kb, 0.45, true);
    }
  }

  // --- CONTINUOUS ENERGY BEAM (Kamehameha / Excalibur) ---
  spawnBeam(attacker, target, fwd, outerColorHex, coreColorHex, length, radius, damage, duration) {
    const beamGroup = new THREE.Group();
    const start = attacker.pos.clone().add(new THREE.Vector3(fwd.x * 1.4, 2.05, fwd.z * 1.4));
    beamGroup.position.copy(start);
    beamGroup.rotation.y = attacker.yaw;

    const outerGeo = new THREE.CylinderGeometry(radius, radius * 0.85, length, 16, 1, true);
    outerGeo.rotateX(Math.PI / 2);
    outerGeo.translate(0, 0, length / 2);
    const outerMesh = new THREE.Mesh(
      outerGeo,
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(outerColorHex),
        transparent: true,
        opacity: 0.65,
        side: THREE.DoubleSide
      })
    );
    beamGroup.add(outerMesh);

    const coreGeo = new THREE.CylinderGeometry(radius * 0.48, radius * 0.42, length, 12);
    coreGeo.rotateX(Math.PI / 2);
    coreGeo.translate(0, 0, length / 2);
    const coreMesh = new THREE.Mesh(coreGeo, new THREE.MeshBasicMaterial({ color: coreColorHex }));
    beamGroup.add(coreMesh);

    // Charge sphere at hands
    const originOrb = new THREE.Mesh(
      new THREE.SphereGeometry(radius * 1.25, 14, 14),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(outerColorHex), transparent: true, opacity: 0.85 })
    );
    beamGroup.add(originOrb);

    // Shockwave rings along beam
    for (let i = 1; i <= 5; i++) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(radius * 1.4, 0.12, 8, 20),
        new THREE.MeshBasicMaterial({ color: coreColorHex, transparent: true, opacity: 0.8 })
      );
      ring.position.z = (i / 5) * length * 0.85;
      beamGroup.add(ring);
    }

    this.scene.add(beamGroup);

    let hitApplied = false;
    this.effects.push({
      mesh: beamGroup,
      life: duration,
      maxLife: duration,
      update: (e, dt) => {
        const ratio = e.life / e.maxLife;
        const pulse = 0.85 + Math.sin(e.life * 40) * 0.18;
        beamGroup.scale.set(pulse * Math.min(1, ratio * 2.5), pulse * Math.min(1, ratio * 2.5), 1);

        // Ray-distance check against target while beam active
        if (!hitApplied && target && target.hp > 0) {
          const toT = new THREE.Vector3().subVectors(target.pos, start);
          const proj = toT.dot(fwd);
          if (proj > 0 && proj <= length) {
            const perp = toT.clone().addScaledVector(fwd, -proj);
            perp.y *= 0.6;
            if (perp.length() <= radius + 2.1) {
              hitApplied = true;
              const kb = fwd.clone().multiplyScalar(22);
              kb.y = 7;
              this.applyDamage(attacker, target, damage, kb, 0.65, true);
              this.spawnBurst(target.pos.clone().add(new THREE.Vector3(0, 2, 0)), outerColorHex, 28);
            }
          }
        }
      }
    });
  }

  // --- KI BLAST BARRAGE ---
  spawnBarrage(attacker, target, fwd, skill, dmgScale) {
    const count = skill.count || 6;
    for (let i = 0; i < count; i++) {
      setTimeout(() => {
        if (attacker.hp <= 0) return;
        window.AnimeArena.sound.play('barrage');
        const spread = (i - (count - 1) / 2) * 0.1;
        const dir = new THREE.Vector3(Math.sin(attacker.yaw + spread), 0, Math.cos(attacker.yaw + spread)).normalize();
        const mesh = new THREE.Mesh(
          new THREE.SphereGeometry(0.65, 10, 10),
          new THREE.MeshBasicMaterial({ color: new THREE.Color(skill.color) })
        );
        mesh.position.copy(attacker.pos).add(new THREE.Vector3(dir.x * 1.5, 2.1 + (Math.random() - 0.5) * 0.5, dir.z * 1.5));
        this.scene.add(mesh);
        this.projectiles.push({
          mesh,
          owner: attacker,
          target,
          vel: dir.multiplyScalar(42),
          homing: 3.4,
          radius: 1.4,
          damage: skill.damage * dmgScale,
          color: skill.color,
          life: 1.7,
          kbForce: 6
        });
      }, i * 75);
    }
  }

  // --- DASH STRIKES (Dragon Fist / Mana Burst) ---
  doDashStrike(attacker, target, fwd, skill, dmgScale, isDragon) {
    attacker.anim = 'skill';
    attacker.animTimer = 0.65;
    attacker.vel.x = fwd.x * 36;
    attacker.vel.z = fwd.z * 36;
    this.spawnLimbTrail(attacker, { color: skill.color, radius: isDragon ? 2.9 : 2.5, tiltZ: 0.16, duration: 0.16, isFinisher: isDragon });

    // Dragon energy cone or golden aura
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(isDragon ? 2.2 : 1.7, isDragon ? 7.5 : 5.0, 10, 1, true),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(skill.color),
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide
      })
    );
    cone.rotation.x = Math.PI / 2;
    this.scene.add(cone);

    let hitDone = false;
    this.effects.push({
      mesh: cone,
      life: 0.52,
      maxLife: 0.52,
      update: (e) => {
        cone.position.copy(attacker.pos).add(new THREE.Vector3(fwd.x * 2, 2.0, fwd.z * 2));
        cone.rotation.y = attacker.yaw;
        cone.rotation.z += 0.25;
        cone.material.opacity = (e.life / e.maxLife) * 0.78;
        if (!hitDone && target && target.hp > 0 && attacker.pos.distanceTo(target.pos) < 5.5) {
          hitDone = true;
          const kb = fwd.clone().multiplyScalar(22);
          kb.y = 9.5;
          this.applyDamage(attacker, target, skill.damage * dmgScale, kb, 0.75, true);
          this.spawnBurst(target.pos.clone().add(new THREE.Vector3(0, 2, 0)), skill.color, 30);
          this.game.addShake(0.65);
        }
      }
    });
  }

  // --- SUNG JIN-WOO: DAGGER RUSH (MUTILATE) ---
  doDaggerRush(attacker, target, fwd, skill, dmgScale) {
    attacker.anim = 'attack';
    attacker.animTimer = 0.65;
    attacker.vel.x = fwd.x * 28;
    attacker.vel.z = fwd.z * 28;

    // Spawn 5 rapid double X-cross slashes + shadow afterimage rings
    for (let i = 0; i < 5; i++) {
      setTimeout(() => {
        if (attacker.hp <= 0) return;
        window.AnimeArena.sound.play('slash');
        this.spawnLimbTrail(attacker, {
          color: i % 2 === 0 ? '#a855f7' : '#38bdf8',
          radius: i === 4 ? 2.75 : 2.25,
          mirror: i % 2 === 1,
          tiltZ: i % 2 === 0 ? 0.52 : -0.52,
          duration: 0.15,
          isFinisher: i === 4
        });
        const center = attacker.pos.clone().add(new THREE.Vector3(fwd.x * 2.2, 1.9, fwd.z * 2.2));
        [0, 1].forEach((pair) => {
          const slash = new THREE.Mesh(
            new THREE.RingGeometry(1.35 + pair * 0.25, 2.35 + pair * 0.15, 20, 1, 0, Math.PI * 1.18),
            new THREE.MeshBasicMaterial({
              color: (i + pair) % 2 === 0 ? 0xa855f7 : 0x38bdf8,
              transparent: true,
              opacity: 0.94,
              blending: THREE.AdditiveBlending,
              depthWrite: false,
              side: THREE.DoubleSide
            })
          );
          slash.position.copy(center);
          slash.rotation.set((pair === 0 ? 0.55 : -0.55) + (Math.random() - 0.5) * 0.4, attacker.yaw, (pair === 0 ? 0.78 : -0.78));
          this.scene.add(slash);
          this.effects.push({
            mesh: slash,
            life: 0.25,
            maxLife: 0.25,
            update: (e) => {
              const t = e.life / e.maxLife;
              e.mesh.material.opacity = t * 0.94;
              e.mesh.scale.setScalar(1.0 + (1 - t) * 0.35);
            }
          });
        });
        this.spawnBurst(attacker.pos.clone().add(new THREE.Vector3(0, 1.3, 0)), i % 2 === 0 ? '#7c3aed' : '#38bdf8', 5);
        if (target && target.hp > 0 && attacker.pos.distanceTo(target.pos) < 8.5) {
          this.applyDamage(attacker, target, (skill.damage / 5) * dmgScale, fwd.clone().multiplyScalar(5), 0.18, i === 4);
        }
      }, i * 85);
    }
  }

  // --- SUNG JIN-WOO: RULER'S AUTHORITY (TELEKINETIC PULL + CRUSH) ---
  doRulersAuthority(attacker, target, skill, dmgScale) {
    attacker.anim = 'skill';
    attacker.animTimer = 0.65;
    const center = target ? target.pos.clone() : attacker.pos.clone().add(new THREE.Vector3(Math.sin(attacker.yaw) * 12, 0, Math.cos(attacker.yaw) * 12));
    this.spawnRingWave(center.clone().add(new THREE.Vector3(0, 1.5, 0)), 0x38bdf8, 10, 0.55);
    this.spawnRingWave(center.clone().add(new THREE.Vector3(0, 2.3, 0)), 0x8b5cf6, 7.5, 0.42);

    if (target && target.hp > 0 && attacker.pos.distanceTo(target.pos) <= skill.range) {
      const pullDir = new THREE.Vector3().subVectors(attacker.pos, target.pos);
      pullDir.y = 0;
      const dist = pullDir.length();
      if (dist > 3.5) {
        pullDir.normalize();
        target.vel.x = pullDir.x * 26;
        target.vel.z = pullDir.z * 26;
        target.vel.y = 5.5;
      }
      this.applyDamage(attacker, target, skill.damage * dmgScale, new THREE.Vector3(0, -8, 0), 0.85, true);
      this.game.addShake(0.5);
    }
  }

  // --- SUNG JIN-WOO: DOMAIN OF THE MONARCH ---
  doMonarchDomain(attacker, target, skill, dmgScale) {
    attacker.anim = 'skill';
    attacker.animTimer = 0.7;
    attacker.buffTimer = 8.0;

    const grp = new THREE.Group();
    grp.position.set(attacker.pos.x, 0.12, attacker.pos.z);

    // Canvas-drawn gothic Shadow Monarch magic circle on the arena floor
    const mc = document.createElement('canvas'); mc.width = 512; mc.height = 512;
    const mctx = mc.getContext('2d');
    const g = mctx.createRadialGradient(256, 256, 20, 256, 256, 252);
    g.addColorStop(0, 'rgba(30, 10, 62, 0.88)');
    g.addColorStop(0.65, 'rgba(76, 29, 149, 0.56)');
    g.addColorStop(1, 'rgba(56, 189, 248, 0.08)');
    mctx.fillStyle = g; mctx.beginPath(); mctx.arc(256, 256, 250, 0, Math.PI * 2); mctx.fill();
    mctx.strokeStyle = '#c084fc'; mctx.lineWidth = 8;
    mctx.beginPath(); mctx.arc(256, 256, 240, 0, Math.PI * 2); mctx.stroke();
    mctx.strokeStyle = '#38bdf8'; mctx.lineWidth = 5;
    mctx.beginPath(); mctx.arc(256, 256, 198, 0, Math.PI * 2); mctx.stroke();
    mctx.beginPath();
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2, a2 = ((k + 2) / 6) * Math.PI * 2;
      mctx.moveTo(256 + Math.cos(a) * 195, 256 + Math.sin(a) * 195);
      mctx.lineTo(256 + Math.cos(a2) * 195, 256 + Math.sin(a2) * 195);
    }
    mctx.stroke();
    const runeTex = new THREE.CanvasTexture(mc); runeTex.needsUpdate = true;

    const disk = new THREE.Mesh(
      new THREE.CircleGeometry(skill.range, 40),
      new THREE.MeshBasicMaterial({ map: runeTex, transparent: true, opacity: 0.92, side: THREE.DoubleSide, depthWrite: false })
    );
    disk.rotation.x = -Math.PI / 2;
    grp.add(disk);

    const border = new THREE.Mesh(
      new THREE.RingGeometry(skill.range - 0.55, skill.range, 48),
      new THREE.MeshBasicMaterial({ color: 0xa855f7, transparent: true, opacity: 0.92, side: THREE.DoubleSide })
    );
    border.rotation.x = -Math.PI / 2;
    grp.add(border);

    // Erupting shadow spikes inside domain
    const spikeMat = new THREE.MeshBasicMaterial({ color: 0x1e1b4b, transparent: true, opacity: 0.9 });
    for (let i = 0; i < 14; i++) {
      const ang = (i / 14) * Math.PI * 2;
      const r = 4 + Math.random() * (skill.range - 5);
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.75, 5.5, 5), spikeMat);
      spike.position.set(Math.cos(ang) * r, 2.6, Math.sin(ang) * r);
      grp.add(spike);
    }
    this.scene.add(grp);

    if (target && target.hp > 0 && attacker.pos.distanceTo(target.pos) <= skill.range) {
      this.applyDamage(attacker, target, skill.damage * dmgScale, new THREE.Vector3(0, 12, 0), 0.7, true);
      this.game.addShake(0.6);
    }

    this.effects.push({
      mesh: grp,
      life: 2.2,
      maxLife: 2.2,
      update: (e, dt) => {
        grp.rotation.y += dt * 0.9;
        disk.material.opacity = (e.life / e.maxLife) * 0.45;
        border.material.opacity = (e.life / e.maxLife) * 0.85;
      }
    });
  }

  // =========================================================================
  // ENVIRONMENTAL VFX TOOLKIT: CRATERS, SMOKE CLOUDS, FLYING ROCKS,
  // SKY LIGHTNING, AFTERIMAGES, & 3D SCULPTED SHENRON DRAGON!
  // =========================================================================
  spawnCrater(pos, radius = 5.5, glowHex = 0xf97316) {
    const grp = new THREE.Group();
    grp.position.set(pos.x, 0.09, pos.z);
    const scorch = new THREE.Mesh(
      new THREE.CircleGeometry(radius, 24),
      new THREE.MeshBasicMaterial({ color: 0x18100d, transparent: true, opacity: 0.72, depthWrite: false })
    );
    scorch.rotation.x = -Math.PI / 2;
    grp.add(scorch);

    const rim = new THREE.Mesh(
      new THREE.RingGeometry(radius * 0.72, radius * 1.05, 16),
      new THREE.MeshBasicMaterial({ color: glowHex, transparent: true, opacity: 0.65, side: THREE.DoubleSide })
    );
    rim.rotation.x = -Math.PI / 2;
    rim.position.y = 0.02;
    grp.add(rim);

    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2 + Math.random() * 0.25;
      const crack = new THREE.Mesh(
        new THREE.PlaneGeometry(0.18, radius * 1.25),
        new THREE.MeshBasicMaterial({ color: glowHex, transparent: true, opacity: 0.7, side: THREE.DoubleSide })
      );
      crack.rotation.x = -Math.PI / 2;
      crack.rotation.z = ang;
      crack.position.set(Math.cos(ang) * radius * 0.45, 0.03, Math.sin(ang) * radius * 0.45);
      grp.add(crack);
    }

    this.scene.add(grp);
    this.effects.push({
      mesh: grp,
      life: 4.0,
      maxLife: 4.0,
      update: (e) => {
        const alpha = Math.min(1, e.life / 1.5);
        scorch.material.opacity = alpha * 0.72;
        rim.material.opacity = alpha * 0.65;
      }
    });
  }

  spawnRockDebris(pos, count = 12, speed = 15) {
    const grp = new THREE.Group();
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.92, flatShading: true });
    const rocks = [];
    for (let i = 0; i < count; i++) {
      const sz = 0.22 + Math.random() * 0.45;
      const m = new THREE.Mesh(new THREE.DodecahedronGeometry(sz, 0), rockMat);
      m.position.set(pos.x + (Math.random() - 0.5) * 2.4, 0.35, pos.z + (Math.random() - 0.5) * 2.4);
      const ang = Math.random() * Math.PI * 2;
      const spd = speed * (0.45 + Math.random() * 0.75);
      const v = new THREE.Vector3(Math.cos(ang) * spd, speed * (0.65 + Math.random() * 0.7), Math.sin(ang) * spd);
      grp.add(m);
      rocks.push({ m, v, rx: (Math.random() - 0.5) * 10, rz: (Math.random() - 0.5) * 10 });
    }
    this.scene.add(grp);
    this.effects.push({
      mesh: grp,
      life: 1.5,
      maxLife: 1.5,
      update: (e, dt) => {
        for (const r of rocks) {
          r.v.y -= 34 * dt;
          r.m.position.addScaledVector(r.v, dt);
          if (r.m.position.y < 0.15) {
            r.m.position.y = 0.15;
            r.v.y *= -0.35;
            r.v.x *= 0.65;
            r.v.z *= 0.65;
          }
          r.m.rotation.x += r.rx * dt;
          r.m.rotation.z += r.rz * dt;
          if (e.life < 0.4) r.m.scale.setScalar(Math.max(0.01, e.life / 0.4));
        }
      }
    });
  }

  spawnSmokeCloud(pos, count = 10, spread = 3.2, colorHex = 0xd6d3d1) {
    if (this.vfxPool) {
      this.vfxPool.spawnDustBurst(pos, count, {
        spread,
        speed: 4.5 + spread * 1.1,
        colorHex,
        scale: 1.05,
        opacity: 0.56,
        duration: 0.78
      });
      return;
    }
    const grp = new THREE.Group();
    const puffs = [];
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.65 + Math.random() * 0.85, 1),
        new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.55 })
      );
      const ang = Math.random() * Math.PI * 2;
      const r = Math.random() * spread;
      m.position.set(pos.x + Math.cos(ang) * r, 0.5 + Math.random() * 0.9, pos.z + Math.sin(ang) * r);
      const v = new THREE.Vector3(Math.cos(ang) * (2.5 + Math.random() * 4), 2.2 + Math.random() * 3.5, Math.sin(ang) * (2.5 + Math.random() * 4));
      grp.add(m);
      puffs.push({ m, v });
    }
    this.scene.add(grp);
    this.effects.push({
      mesh: grp,
      life: 1.05,
      maxLife: 1.05,
      update: (e, dt) => {
        const ratio = e.life / e.maxLife;
        for (const p of puffs) {
          p.m.position.addScaledVector(p.v, dt);
          p.m.scale.multiplyScalar(1 + dt * 1.4);
          p.m.material.opacity = ratio * 0.55;
        }
      }
    });
  }

  spawnSkyLightning(pos, colorHex = 0x7dd3fc) {
    const grp = new THREE.Group();
    const pts = [];
    let cx = pos.x, cz = pos.z;
    for (let i = 0; i <= 12; i++) {
      const y = 44 * (1 - i / 12);
      const jitter = i === 0 || i === 12 ? 0 : 1.85;
      pts.push(new THREE.Vector3(cx + (Math.random() - 0.5) * jitter, y, cz + (Math.random() - 0.5) * jitter));
    }
    const tube = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.36, 6, false),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.98 })
    );
    const outerTube = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.85, 6, false),
      new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.55 })
    );
    grp.add(tube, outerTube);
    this.scene.add(grp);
    this.spawnRingWave(new THREE.Vector3(pos.x, 0.16, pos.z), colorHex, 9, 0.45);
    this.spawnSmokeCloud(pos, 6, 2.2, 0xcbd5e1);
    this.effects.push({
      mesh: grp,
      life: 0.38,
      maxLife: 0.38,
      update: (e) => {
        const r = e.life / e.maxLife;
        tube.material.opacity = r;
        outerTube.material.opacity = r * 0.55;
      }
    });
  }

  spawnAfterimage(fighter, colorHex = 0x38bdf8) {
    const ghost = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.58 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.0, 0.48), mat);
    body.position.y = 1.45;
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.55, 12), mat);
    head.position.y = 2.25;
    const legs = new THREE.Mesh(new THREE.BoxGeometry(0.92, 1.0, 0.46), mat);
    legs.position.y = 0.5;
    ghost.add(body, head, legs);
    ghost.position.copy(fighter.pos);
    ghost.rotation.y = fighter.yaw;
    this.scene.add(ghost);
    this.effects.push({
      mesh: ghost,
      life: 0.42,
      maxLife: 0.42,
      update: (e) => {
        mat.opacity = (e.life / e.maxLife) * 0.58;
      }
    });
  }

  spawnChargeVFX(fighter) {
    const form = window.AnimeArena.getFighterFormData(fighter.charId, fighter.formIndex);
    const colHex = new THREE.Color(form.auraColor || '#fde047').getHex();
    this.spawnRingWave(new THREE.Vector3(fighter.pos.x, 0.14, fighter.pos.z), colHex, 7.5, 0.42);
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.9, flatShading: true });
    const grp = new THREE.Group();
    const stones = [];
    for (let i = 0; i < 4; i++) {
      const ang = Math.random() * Math.PI * 2;
      const rad = 1.6 + Math.random() * 2.2;
      const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.14 + Math.random() * 0.16, 0), rockMat);
      st.position.set(fighter.pos.x + Math.cos(ang) * rad, 0.25, fighter.pos.z + Math.sin(ang) * rad);
      grp.add(st);
      stones.push({ st, vy: 2.2 + Math.random() * 2.8, rot: (Math.random() - 0.5) * 6 });
    }
    this.scene.add(grp);
    this.effects.push({
      mesh: grp,
      life: 0.65,
      maxLife: 0.65,
      update: (e, dt) => {
        for (const s of stones) {
          s.st.position.y += s.vy * dt;
          s.st.rotation.y += s.rot * dt;
          s.st.scale.setScalar(Math.max(0.05, e.life / e.maxLife));
        }
      }
    });
  }

  // Zero-allocation pooled [Q] Dash VFX (60 FPS safe)
  spawnDashVFX(fighter, dashDir) {
    if (!fighter) return;
    const form = window.AnimeArena.getFighterFormData(fighter.charId, fighter.formIndex);
    const col = (form && form.auraColor) || (fighter.config && fighter.config.themeColor) || '#38bdf8';
    const dir = (dashDir && dashDir.lengthSq() > 0.0001)
      ? dashDir.clone().normalize()
      : new THREE.Vector3(Math.sin(fighter.yaw || 0), 0, Math.cos(fighter.yaw || 0));
    const footPos = new THREE.Vector3(fighter.pos.x, fighter.pos.y + 0.15, fighter.pos.z);
    const midPos = new THREE.Vector3(fighter.pos.x, fighter.pos.y + 1.55, fighter.pos.z);
    const backDir = dir.clone().negate();

    if (this.vfxPool) {
      this.vfxPool.spawnDustBurst(footPos, 9, { spread: 0.9, speed: 8.5, scale: 0.85, duration: 0.42 });
      this.vfxPool.spawnShockwaveRing(midPos, col, 4.4, 0.24, dir);
      this.vfxPool.spawnHitSparks(midPos, backDir, col, 14, 0.82);
      this.vfxPool.spawnRibbon(midPos, fighter.yaw, col, { radius: 1.95, duration: 0.16, tiltX: 0.08, tiltZ: 0.14, opacity: 0.88 });
    }

    if (window.AnimeArena && window.AnimeArena.sound) {
      window.AnimeArena.sound.play('swing');
      window.AnimeArena.sound.playTone(520, 170, 0.15, 'triangle', 0.24);
    }
  }

  // =========================================================================
  // BESPOKE GOKU FORM SKILLS (EACH FORM PLAYS & LOOKS COMPLETELY DIFFERENT!)
  // =========================================================================
  doKameCharged(attacker, target, fwd, skill, dmgScale) {
    const isSSJ4 = attacker.formIndex === 4;
    const isSSJ3 = attacker.formIndex === 3;
    const isSSJ2 = attacker.formIndex === 2;
    this.game.showSkillBanner(`${attacker.config.name}: ${skill.name.toUpperCase()}!`, skill.color);
    attacker.anim = 'cast_beam';
    attacker.animTimer = 1.25;
    window.AnimeArena.sound.play('transform');

    const colHex = new THREE.Color(skill.color).getHex();
    const chargeOrb = new THREE.Mesh(
      new THREE.SphereGeometry(0.75, 14, 14),
      new THREE.MeshBasicMaterial({ color: colHex, transparent: true, opacity: 0.9 })
    );
    chargeOrb.position.copy(attacker.pos).add(new THREE.Vector3(fwd.x * 1.1, 1.85, fwd.z * 1.1));
    this.scene.add(chargeOrb);
    this.effects.push({
      mesh: chargeOrb,
      life: 0.34,
      maxLife: 0.34,
      update: (e) => {
        const s = 0.5 + (1 - e.life / e.maxLife) * 1.3;
        chargeOrb.scale.setScalar(s);
        chargeOrb.position.copy(attacker.pos).add(new THREE.Vector3(fwd.x * 1.1, 1.85, fwd.z * 1.1));
      }
    });
    this.spawnRingWave(new THREE.Vector3(attacker.pos.x, 0.16, attacker.pos.z), colHex, 8, 0.35);

    setTimeout(() => {
      if (attacker.hp <= 0) return;
      window.AnimeArena.sound.play('beam');
      const liveFwd = new THREE.Vector3(Math.sin(attacker.yaw), 0, Math.cos(attacker.yaw)).normalize();
      const radius = isSSJ4 ? 2.4 : (isSSJ3 ? 2.1 : (isSSJ2 ? 1.75 : 1.45));
      this.spawnBeam(attacker, target, liveFwd, skill.color, isSSJ4 ? 0xfef08a : 0xffffff, skill.range, radius, skill.damage * dmgScale, 1.05);
      this.game.addShake(isSSJ4 || isSSJ3 ? 0.95 : 0.55);

      for (let d = 5; d <= 25; d += 7) {
        const p = attacker.pos.clone().addScaledVector(liveFwd, d);
        this.spawnSmokeCloud(p, 4, 1.8, isSSJ4 ? 0x7f1d1d : 0xd6d3d1);
        if (isSSJ3 || isSSJ4 || d === 12) this.spawnRockDebris(p, 5, 11);
      }
      if (isSSJ2 || isSSJ3 || isSSJ4) {
        this.spawnSkyLightning(attacker.pos.clone().addScaledVector(liveFwd, 12), isSSJ4 ? 0xef4444 : 0x7dd3fc);
      }
    }, 320);
  }

  doKaiokenSlam(attacker, target, fwd, skill, dmgScale) {
    window.AnimeArena.sound.play('transform');
    this.game.showSkillBanner('KAIOKEN x4 ĐỘT KÍCH!', '#ef4444');
    attacker.anim = 'skill';
    attacker.animTimer = 0.65;
    for (let i = 0; i < 3; i++) {
      setTimeout(() => {
        if (attacker.hp <= 0) return;
        this.spawnAfterimage(attacker, 0xef4444);
        attacker.pos.addScaledVector(fwd, 4.8);
      }, i * 70);
    }
    setTimeout(() => {
      if (attacker.hp <= 0) return;
      const slamPos = target && attacker.pos.distanceTo(target.pos) < 12 ? target.pos.clone() : attacker.pos.clone();
      this.spawnCrater(slamPos, 6.2, 0xef4444);
      this.spawnRockDebris(slamPos, 14, 16);
      this.spawnSmokeCloud(slamPos, 10, 3.2, 0xe7e5e4);
      window.AnimeArena.sound.play('explosion');
      this.game.addShake(0.8);
      if (target && target.hp > 0 && attacker.pos.distanceTo(target.pos) <= 10.5) {
        this.applyDamage(attacker, target, skill.damage * dmgScale, fwd.clone().multiplyScalar(20).setY(10), 0.7, true);
      }
    }, 240);
  }

  doSpiritBombCharge(attacker, target, fwd, skill, dmgScale) {
    window.AnimeArena.sound.play('transform');
    this.game.showSkillBanner(`${attacker.config.name}: ${skill.name.toUpperCase()}!`, skill.color);
    attacker.anim = 'ultimate';
    attacker.animTimer = 1.4;
    const colHex = new THREE.Color(skill.color).getHex();

    const orbPos = attacker.pos.clone().add(new THREE.Vector3(0, 6.2, 0));
    const chargeSphere = new THREE.Mesh(
      new THREE.SphereGeometry(0.6, 18, 18),
      new THREE.MeshBasicMaterial({ color: colHex, transparent: true, opacity: 0.78 })
    );
    chargeSphere.position.copy(orbPos);
    this.scene.add(chargeSphere);

    const moteGrp = new THREE.Group();
    const motes = [];
    for (let i = 0; i < 26; i++) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.22, 6, 6), new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0xffffff : colHex }));
      const ang = Math.random() * Math.PI * 2;
      const dist = 12 + Math.random() * 14;
      m.position.set(orbPos.x + Math.cos(ang) * dist, orbPos.y + (Math.random() - 0.3) * 14, orbPos.z + Math.sin(ang) * dist);
      moteGrp.add(m);
      motes.push(m);
    }
    this.scene.add(moteGrp);

    this.effects.push({
      mesh: chargeSphere,
      life: 0.68,
      maxLife: 0.68,
      update: (e) => {
        const p = 1 - e.life / e.maxLife;
        chargeSphere.scale.setScalar(1 + p * 4.8);
      }
    });
    this.effects.push({
      mesh: moteGrp,
      life: 0.68,
      maxLife: 0.68,
      update: (e, dt) => {
        for (const m of motes) m.position.lerp(orbPos, Math.min(1, dt * 6.5));
      }
    });

    setTimeout(() => {
      if (attacker.hp <= 0) return;
      const liveFwd = new THREE.Vector3(Math.sin(attacker.yaw), 0, Math.cos(attacker.yaw)).normalize();
      this.spawnGiantOrb(attacker, target, liveFwd, colHex, 0xffffff, 4.0, skill.damage * dmgScale, 28);
      this.game.addShake(0.9);
    }, 680);
  }

  doAngryCone(attacker, target, fwd, skill, dmgScale) {
    window.AnimeArena.sound.play('beam');
    this.game.showSkillBanner(`${attacker.config.name}: ${skill.name.toUpperCase()}!`, skill.color);
    attacker.anim = 'skill';
    attacker.animTimer = 0.68;
    const colHex = new THREE.Color(skill.color).getHex();

    const coneGeo = new THREE.ConeGeometry(6.5, skill.range * 0.72, 20, 1, true);
    coneGeo.rotateX(-Math.PI / 2);
    coneGeo.translate(0, 0, skill.range * 0.36);
    const cone = new THREE.Mesh(
      coneGeo,
      new THREE.MeshBasicMaterial({ color: colHex, transparent: true, opacity: 0.72, side: THREE.DoubleSide })
    );
    cone.position.copy(attacker.pos).add(new THREE.Vector3(fwd.x * 1.4, 1.85, fwd.z * 1.4));
    cone.rotation.y = attacker.yaw;
    this.scene.add(cone);

    this.spawnSmokeCloud(attacker.pos.clone().addScaledVector(fwd, 6), 9, 3.8, 0xe7e5e4);
    this.spawnRockDebris(attacker.pos.clone().addScaledVector(fwd, 5), 10, 14);
    this.game.addShake(0.65);

    if (target && target.hp > 0) {
      const toT = new THREE.Vector3().subVectors(target.pos, attacker.pos);
      const dist = toT.length();
      toT.y = 0;
      const dot = dist > 0.1 ? toT.normalize().dot(fwd) : 1;
      if (dist <= skill.range * 0.85 && dot > 0.35) {
        this.applyDamage(attacker, target, skill.damage * dmgScale, fwd.clone().multiplyScalar(28).setY(8), 0.55, true);
        this.spawnCrater(target.pos, 5.2, colHex);
      }
    }

    this.effects.push({
      mesh: cone,
      life: 0.52,
      maxLife: 0.52,
      update: (e) => {
        const p = 1 - e.life / e.maxLife;
        cone.scale.set(0.5 + p * 1.15, 0.5 + p * 1.15, 0.7 + p * 0.45);
        cone.material.opacity = (1 - p) * 0.75;
      }
    });
  }

  doGoldenNova(attacker, target, skill, dmgScale) {
    window.AnimeArena.sound.play('explosion');
    this.game.showSkillBanner('SIÊU SAIYAN BỘC KHÍ!', '#facc15');
    attacker.anim = 'ultimate';
    attacker.animTimer = 0.75;
    const pillar = new THREE.Mesh(
      new THREE.CylinderGeometry(5.5, 7.2, 32, 20, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.65, side: THREE.DoubleSide })
    );
    pillar.position.set(attacker.pos.x, 16, attacker.pos.z);
    this.scene.add(pillar);
    this.spawnCrater(attacker.pos, 8.5, 0xfacc15);
    this.spawnRockDebris(attacker.pos, 18, 19);
    this.spawnSmokeCloud(attacker.pos, 14, 5.5, 0xfef3c7);
    this.spawnRingWave(attacker.pos.clone().add(new THREE.Vector3(0, 0.2, 0)), 0xfde047, 20, 0.65);
    this.game.addShake(0.95);

    if (target && target.hp > 0 && attacker.pos.distanceTo(target.pos) <= skill.range) {
      const push = new THREE.Vector3().subVectors(target.pos, attacker.pos).setY(0).normalize();
      this.applyDamage(attacker, target, skill.damage * dmgScale, push.multiplyScalar(25).setY(12), 0.7, true);
    }
    this.effects.push({
      mesh: pillar,
      life: 0.68,
      maxLife: 0.68,
      update: (e) => {
        const r = e.life / e.maxLife;
        pillar.scale.set(1 + (1 - r) * 0.9, 1, 1 + (1 - r) * 0.9);
        pillar.material.opacity = r * 0.65;
      }
    });
  }

  doSkyLightningStrike(attacker, target, skill, dmgScale) {
    this.game.showSkillBanner('LÔI PHẠT THIÊN GIÁNG!', '#60a5fa');
    attacker.anim = 'skill';
    attacker.animTimer = 0.7;
    const basePos = target && target.hp > 0
      ? target.pos.clone()
      : attacker.pos.clone().add(new THREE.Vector3(Math.sin(attacker.yaw) * 16, 0, Math.cos(attacker.yaw) * 16));

    for (let i = 0; i < 3; i++) {
      setTimeout(() => {
        if (attacker.hp <= 0) return;
        window.AnimeArena.sound.play('explosion');
        const strikePos = i === 0 ? basePos.clone() : (target && target.hp > 0 ? target.pos.clone() : basePos.clone()).add(new THREE.Vector3((Math.random() - 0.5) * 3.5, 0, (Math.random() - 0.5) * 3.5));
        this.spawnSkyLightning(strikePos, 0x60a5fa);
        this.spawnCrater(strikePos, 4.8, 0x38bdf8);
        this.spawnRockDebris(strikePos, 8, 13);
        this.game.addShake(0.65);
        if (target && target.hp > 0 && target.pos.distanceTo(strikePos) <= 8.5) {
          this.applyDamage(attacker, target, (skill.damage / 3) * dmgScale, new THREE.Vector3(0, 7, 0), 0.55, i === 2);
        }
      }, i * 210);
    }
  }

  doVanishBlitz(attacker, target, skill, dmgScale) {
    this.game.showSkillBanner(`${attacker.config.name}: ${skill.name.toUpperCase()}!`, skill.color);
    const colHex = new THREE.Color(skill.color).getHex();
    const offsets = [[3.2, 0], [-3.2, 0], [0, -3.2], [2.4, 2.4], [0, 3.0]];
    offsets.forEach(([ox, oz], idx) => {
      setTimeout(() => {
        if (attacker.hp <= 0) return;
        const isFinisher = idx === offsets.length - 1;
        this.spawnAfterimage(attacker, colHex);
        if (target && target.hp > 0) {
          attacker.pos.set(target.pos.x + ox, target.pos.y + (isFinisher ? 2.4 : 0), target.pos.z + oz);
          attacker.yaw = Math.atan2(target.pos.x - attacker.pos.x, target.pos.z - attacker.pos.z);
        }
        attacker.anim = 'attack';
        attacker.animTimer = 0.25;
        attacker.comboStep = idx + 1;
        window.AnimeArena.sound.play(isFinisher ? 'explosion' : 'teleport');
        this.spawnLimbTrail(attacker, { comboStep: (idx % 4) + 1, color: skill.color, radius: isFinisher ? 2.8 : 2.15, duration: 0.15, isFinisher });
        this.spawnBurst(attacker.pos.clone().add(new THREE.Vector3(0, 1.5, 0)), skill.color, isFinisher ? 28 : 12);

        if (isFinisher) {
          const hitPos = target ? target.pos.clone() : attacker.pos.clone();
          this.spawnCrater(hitPos, 6.8, colHex);
          this.spawnRockDebris(hitPos, 14, 17);
          this.spawnSmokeCloud(hitPos, 10, 3.6, 0xe7e5e4);
          this.game.addShake(0.85);
        }
        if (target && target.hp > 0 && attacker.pos.distanceTo(target.pos) < 8.5) {
          const fwd = new THREE.Vector3(Math.sin(attacker.yaw), 0, Math.cos(attacker.yaw));
          const kb = isFinisher ? fwd.multiplyScalar(24).setY(10) : new THREE.Vector3(0, 2.2, 0);
          this.applyDamage(attacker, target, (skill.damage / offsets.length) * dmgScale, kb, isFinisher ? 0.75 : 0.3, isFinisher);
        }
      }, idx * 125);
    });
  }

  doHelixWaves(attacker, target, fwd, skill, dmgScale) {
    window.AnimeArena.sound.play('rasengan');
    attacker.anim = 'skill';
    attacker.animTimer = 0.55;
    const grp = new THREE.Group();
    const orb1 = new THREE.Mesh(new THREE.SphereGeometry(0.85, 12, 12), new THREE.MeshBasicMaterial({ color: 0xfde047 }));
    const orb2 = new THREE.Mesh(new THREE.SphereGeometry(0.85, 12, 12), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
    orb1.position.x = 1.4;
    orb2.position.x = -1.4;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.4, 0.14, 6, 18), new THREE.MeshBasicMaterial({ color: 0x60a5fa, transparent: true, opacity: 0.8 }));
    grp.add(orb1, orb2, ring);
    grp.position.copy(attacker.pos).add(new THREE.Vector3(fwd.x * 2, 1.8, fwd.z * 2));
    grp.rotation.y = attacker.yaw;
    this.scene.add(grp);

    this.projectiles.push({
      mesh: grp,
      owner: attacker,
      target,
      vel: fwd.clone().multiplyScalar(36),
      homing: 2.5,
      radius: 2.6,
      damage: skill.damage * dmgScale,
      color: '#38bdf8',
      life: 1.65,
      kbForce: 18,
      spinZ: 24,
      giantExplosion: 6.5
    });
  }

  doFlankBarrage(attacker, target, fwd, skill, dmgScale) {
    const count = skill.count || 8;
    for (let i = 0; i < count; i++) {
      setTimeout(() => {
        if (attacker.hp <= 0) return;
        window.AnimeArena.sound.play('barrage');
        const side = i % 2 === 0 ? 1 : -1;
        const ang = attacker.yaw + side * (0.65 - Math.floor(i / 2) * 0.08);
        const dir = new THREE.Vector3(Math.sin(ang), 0, Math.cos(ang)).normalize();
        const mesh = new THREE.Mesh(
          new THREE.SphereGeometry(0.62, 10, 10),
          new THREE.MeshBasicMaterial({ color: side > 0 ? 0xfde047 : 0x60a5fa })
        );
        mesh.position.copy(attacker.pos).add(new THREE.Vector3(dir.x * 1.8, 1.95, dir.z * 1.8));
        this.scene.add(mesh);
        this.projectiles.push({
          mesh,
          owner: attacker,
          target,
          vel: dir.multiplyScalar(38),
          homing: 5.2,
          radius: 1.5,
          damage: skill.damage * dmgScale,
          color: '#60a5fa',
          life: 1.8,
          kbForce: 8
        });
      }, i * 65);
    }
  }

  build3DDragonMesh(bodyHex, accentHex, scale = 1.0) {
    const dragon = new THREE.Group();
    const bodyMat = new THREE.MeshBasicMaterial({ color: bodyHex, transparent: true, opacity: 0.92 });
    const glowMat = new THREE.MeshBasicMaterial({ color: accentHex });

    const head = new THREE.Group();
    const snout = new THREE.Mesh(new THREE.ConeGeometry(0.95 * scale, 2.5 * scale, 6), bodyMat);
    snout.rotation.x = Math.PI / 2;
    head.add(snout);
    [-0.55, 0.55].forEach((sx) => {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.18 * scale, 1.5 * scale, 5), glowMat);
      horn.position.set(sx * scale, 0.75 * scale, -0.8 * scale);
      horn.rotation.x = -0.6;
      horn.rotation.z = sx < 0 ? 0.35 : -0.35;
      head.add(horn);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.22 * scale, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff2222 }));
      eye.position.set(sx * 0.65 * scale, 0.25 * scale, 0.35 * scale);
      head.add(eye);
      const whisker = new THREE.Mesh(new THREE.CylinderGeometry(0.05 * scale, 0.02 * scale, 2.2 * scale, 5), glowMat);
      whisker.position.set(sx * 0.9 * scale, -0.1 * scale, 0.5 * scale);
      whisker.rotation.z = sx < 0 ? 1.1 : -1.1;
      head.add(whisker);
    });
    dragon.add(head);

    const segments = [];
    for (let s = 1; s <= 14; s++) {
      const r = Math.max(0.22, (0.88 - s * 0.045)) * scale;
      const seg = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 8), s % 2 === 0 ? bodyMat : glowMat);
      seg.position.set(0, 0, -s * 0.78 * scale);
      dragon.add(seg);
      segments.push(seg);
    }
    dragon.userData.segments = segments;
    return dragon;
  }

  doShenronDragon3D(attacker, target, fwd, skill, dmgScale) {
    window.AnimeArena.sound.play('excalibur');
    this.game.showSkillBanner(`${attacker.config.name}: ${skill.name.toUpperCase()}!`, skill.color);
    attacker.anim = 'skill';
    attacker.animTimer = 0.85;
    attacker.vel.x = fwd.x * 26;
    attacker.vel.z = fwd.z * 26;

    const isCrimson = attacker.formIndex === 4;
    const dragon = this.build3DDragonMesh(isCrimson ? 0xef4444 : 0xfacc15, isCrimson ? 0xfde047 : 0xffffff, isCrimson ? 1.35 : 1.15);
    dragon.position.copy(attacker.pos).add(new THREE.Vector3(fwd.x * 2, 2.0, fwd.z * 2));
    dragon.rotation.y = attacker.yaw;
    this.scene.add(dragon);
    this.spawnSmokeCloud(attacker.pos, 10, 3.0, isCrimson ? 0xfca5a5 : 0xfef3c7);
    this.spawnRockDebris(attacker.pos, 10, 14);
    this.game.addShake(0.85);

    this.projectiles.push({
      mesh: dragon,
      owner: attacker,
      target,
      vel: fwd.clone().multiplyScalar(36),
      homing: 3.4,
      radius: 3.5,
      damage: skill.damage * dmgScale,
      color: skill.color,
      life: 1.75,
      kbForce: 28,
      giantExplosion: 10.5,
      dragonUndulate: true
    });
  }

  doTwinDragons(attacker, target, fwd, skill, dmgScale) {
    window.AnimeArena.sound.play('transform');
    this.game.showSkillBanner('SONG LONG XUNG THIÊN!', '#f59e0b');
    attacker.anim = 'skill';
    attacker.animTimer = 0.65;
    [-0.45, 0.45].forEach((offset) => {
      const ang = attacker.yaw + offset;
      const dir = new THREE.Vector3(Math.sin(ang), 0, Math.cos(ang)).normalize();
      const d = this.build3DDragonMesh(0xf59e0b, 0xfef08a, 0.78);
      d.position.copy(attacker.pos).add(new THREE.Vector3(dir.x * 2.2, 1.9, dir.z * 2.2));
      d.rotation.y = ang;
      this.scene.add(d);
      this.projectiles.push({
        mesh: d,
        owner: attacker,
        target,
        vel: dir.multiplyScalar(34),
        homing: 4.5,
        radius: 2.6,
        damage: (skill.damage / 2) * dmgScale,
        color: '#f59e0b',
        life: 1.7,
        kbForce: 18,
        giantExplosion: 6.5,
        dragonUndulate: true
      });
    });
  }

  doDimensionScream(attacker, target, skill, dmgScale) {
    window.AnimeArena.sound.play('excalibur');
    this.game.showSkillBanner(`${attacker.config.name}: ${skill.name.toUpperCase()}!`, skill.color);
    attacker.anim = 'ultimate';
    attacker.animTimer = 1.2;
    const colHex = new THREE.Color(skill.color).getHex();

    for (let w = 0; w < 3; w++) {
      setTimeout(() => {
        if (attacker.hp <= 0) return;
        window.AnimeArena.sound.play('explosion');
        this.spawnExplosionDome(attacker.pos.clone().add(new THREE.Vector3(0, 1.6, 0)), skill.color, 10 + w * 6);
        this.spawnRockDebris(attacker.pos, 14, 18);
        this.spawnSmokeCloud(attacker.pos, 12, 6, 0xe7e5e4);
        this.game.addShake(1.1);
        for (let b = 0; b < 2; b++) {
          const ang = Math.random() * Math.PI * 2;
          const dist = 6 + Math.random() * 14;
          this.spawnSkyLightning(new THREE.Vector3(attacker.pos.x + Math.cos(ang) * dist, 0, attacker.pos.z + Math.sin(ang) * dist), colHex);
        }
        if (w === 1) this.spawnCrater(attacker.pos, 11, colHex);
        if (target && target.hp > 0 && attacker.pos.distanceTo(target.pos) <= skill.range * 0.72) {
          const push = new THREE.Vector3().subVectors(target.pos, attacker.pos).setY(0).normalize();
          this.applyDamage(attacker, target, (skill.damage / 3) * dmgScale, push.multiplyScalar(18).setY(10), 0.7, true);
        }
      }, w * 280);
    }
  }

  // --- ULTRA GOKU [1]: THẦN KÍCH VÔ THANH (8 silver air-pressure shock blades!) ---
  doUIUnseenStrikes(attacker, target, fwd, skill, dmgScale) {
    attacker.anim = 'attack';
    attacker.animTimer = 0.65;
    const count = skill.count || 8;
    for (let i = 0; i < count; i++) {
      setTimeout(() => {
        if (attacker.hp <= 0) return;
        window.AnimeArena.sound.play('slash');
        const ang = attacker.yaw + (Math.random() - 0.5) * 0.28;
        const dir = new THREE.Vector3(Math.sin(ang), 0, Math.cos(ang)).normalize();
        const blade = new THREE.Mesh(
          new THREE.RingGeometry(1.1, 1.85, 16, 1, 0, Math.PI * 0.9),
          new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0xf8fafc : 0x7dd3fc, transparent: true, opacity: 0.92, side: THREE.DoubleSide })
        );
        blade.position.copy(attacker.pos).add(new THREE.Vector3(dir.x * 1.8, 1.5 + (Math.random() - 0.5) * 1.1, dir.z * 1.8));
        blade.rotation.set((Math.random() - 0.5) * 1.2, ang + Math.PI / 2, (Math.random() - 0.5) * 1.2);
        this.scene.add(blade);
        this.projectiles.push({
          mesh: blade,
          owner: attacker,
          target,
          vel: dir.multiplyScalar(54),
          homing: 3.8,
          radius: 1.9,
          damage: skill.damage * dmgScale,
          color: '#e0f2fe',
          life: 1.2,
          kbForce: 8
        });
      }, i * 60);
    }
  }

  // --- ULTRA GOKU [4]: ÁP LỰC HƯ KHÔNG (Silver-Blue Galaxy Impact Dome + Silver Sky Lightning!) ---
  doUIGalaxyImpact(attacker, target, skill, dmgScale) {
    window.AnimeArena.sound.play('excalibur');
    this.game.showSkillBanner('ULTRA GOKU: ÁP LỰC HƯ KHÔNG!', '#e0f2fe');
    attacker.anim = 'ultimate';
    attacker.animTimer = 0.85;
    this.spawnExplosionDome(attacker.pos.clone().add(new THREE.Vector3(0, 1.8, 0)), '#bae6fd', 15);
    this.spawnCrater(attacker.pos, 10, 0x38bdf8);
    this.spawnRockDebris(attacker.pos, 18, 19);
    this.spawnSmokeCloud(attacker.pos, 14, 5.5, 0xe0f2fe);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      this.spawnSkyLightning(new THREE.Vector3(attacker.pos.x + Math.cos(a) * 9, 0, attacker.pos.z + Math.sin(a) * 9), 0xe0f2fe);
    }
    this.game.addShake(1.0);
    if (target && target.hp > 0 && attacker.pos.distanceTo(target.pos) <= skill.range * 0.75) {
      const push = new THREE.Vector3().subVectors(target.pos, attacker.pos).setY(0).normalize();
      this.applyDamage(attacker, target, skill.damage * dmgScale, push.multiplyScalar(28).setY(11), 0.8, true);
    }
  }

  // --- ULTRA GOKU [6]: SUPREME KAMEHAMEHA (Cosmic Silver-Blue Beam + Sky Lightning!) ---
  doUISupremeKame(attacker, target, fwd, skill, dmgScale) {
    window.AnimeArena.sound.play('transform');
    this.game.showSkillBanner('SUPREME KAMEHAMEHA — BẢN NĂNG VÔ CỰC!', '#e0f2fe');
    attacker.anim = 'cast_beam';
    attacker.animTimer = 1.45;
    this.spawnRingWave(new THREE.Vector3(attacker.pos.x, 0.16, attacker.pos.z), 0xe0f2fe, 14, 0.45);
    this.spawnSkyLightning(attacker.pos.clone(), 0x7dd3fc);

    setTimeout(() => {
      if (attacker.hp <= 0) return;
      window.AnimeArena.sound.play('excalibur');
      const liveFwd = new THREE.Vector3(Math.sin(attacker.yaw), 0, Math.cos(attacker.yaw)).normalize();
      this.spawnBeam(attacker, target, liveFwd, '#38bdf8', 0xffffff, skill.range, 2.85, skill.damage * dmgScale, 1.3);
      this.game.addShake(1.15);
      for (let d = 6; d <= 30; d += 8) {
        const p = attacker.pos.clone().addScaledVector(liveFwd, d);
        this.spawnSmokeCloud(p, 5, 2.5, 0xe0f2fe);
        this.spawnRockDebris(p, 6, 14);
        this.spawnSkyLightning(p, 0xe0f2fe);
      }
    }, 340);
  }

  // =========================================================================
  // BESPOKE LUFFY GEAR VFX (STRETCHING FISTS, ELEPHANT SLAM, BAJRANG GUN, KAMINARI!)
  // =========================================================================
  doLuffyStretchFist(attacker, target, fwd, skill, dmgScale) {
    window.AnimeArena.sound.play('swing');
    attacker.anim = 'attack';
    attacker.animTimer = 0.52;
    this.spawnLimbTrail(attacker, { color: skill.color || '#ef4444', radius: 2.35, tiltZ: 0.18, duration: 0.15 });
    const isHaki = attacker.formIndex >= 1 && attacker.formIndex <= 3;
    const isG5 = attacker.formIndex === 4;
    const fistScale = attacker.formIndex === 1 ? 2.2 : (attacker.formIndex === 2 ? 1.75 : 1.0);
    const armCol = isG5 ? 0xffffff : (isHaki ? 0x18181b : 0xf3c396);
    const glowCol = isG5 ? 0xfef08a : (isHaki ? 0xdc2626 : 0xef4444);

    // 3D Stretching Rubber Arm + Fist shooting forward!
    const grp = new THREE.Group();
    const armLen = skill.range * 0.65;
    const armGeo = new THREE.CylinderGeometry(0.22 * fistScale, 0.18 * fistScale, armLen, 8);
    armGeo.rotateX(Math.PI / 2);
    armGeo.translate(0, 0, armLen / 2);
    const armMesh = new THREE.Mesh(armGeo, new THREE.MeshToonMaterial({ color: armCol }));
    const fistMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.62 * fistScale, 0.62 * fistScale, 0.72 * fistScale),
      new THREE.MeshStandardMaterial({ color: armCol, emissive: glowCol, emissiveIntensity: 0.45 })
    );
    fistMesh.position.z = armLen;
    grp.add(armMesh, fistMesh);
    grp.position.copy(attacker.pos).add(new THREE.Vector3(fwd.x * 1.0, 1.75, fwd.z * 1.0));
    grp.rotation.y = attacker.yaw;
    this.scene.add(grp);

    this.spawnSmokeCloud(attacker.pos.clone().addScaledVector(fwd, 4), 6, 2.2, 0xe7e5e4);
    let hitDone = false;
    this.effects.push({
      mesh: grp,
      life: 0.42,
      maxLife: 0.42,
      update: (e) => {
        const p = 1 - e.life / e.maxLife;
        const ext = p < 0.55 ? (p / 0.55) : (1 - (p - 0.55) / 0.45);
        grp.scale.set(1, 1, Math.max(0.08, ext));
        if (!hitDone && p > 0.25 && target && target.hp > 0) {
          const toT = new THREE.Vector3().subVectors(target.pos, attacker.pos);
          const dist = toT.length();
          toT.y = 0;
          const dot = dist > 0.1 ? toT.normalize().dot(fwd) : 1;
          if (dist <= armLen + 3.2 && dot > 0.35) {
            hitDone = true;
            this.applyDamage(attacker, target, skill.damage * dmgScale, fwd.clone().multiplyScalar(24).setY(7), 0.5, true);
            this.spawnCrater(target.pos, 4.5, glowCol);
            this.spawnRockDebris(target.pos, 10, 14);
            this.game.addShake(0.65);
          }
        }
      }
    });
  }

  // PURE RUBBER GATLING: Rapid flurry of 12-14 stretching 3D rubber arms & fists (ZERO energy balls!)
  doLuffyGatlingArms(attacker, target, fwd, skill, dmgScale) {
    attacker.anim = 'attack';
    attacker.animTimer = 0.85;
    const isHaki = attacker.formIndex >= 1 && attacker.formIndex <= 3;
    const isG5 = attacker.formIndex === 4;
    const armCol = isG5 ? 0xffffff : (isHaki ? 0x18181b : 0xf3c396);
    const rimCol = isG5 ? 0xfef08a : (isHaki ? 0xdc2626 : 0xef4444);
    const fScale = attacker.formIndex === 1 ? 1.85 : (attacker.formIndex === 2 ? 1.65 : 1.0);
    const count = skill.count || 10;
    const right = new THREE.Vector3(Math.cos(attacker.yaw), 0, -Math.sin(attacker.yaw));

    for (let i = 0; i < count; i++) {
      setTimeout(() => {
        if (attacker.hp <= 0) return;
        window.AnimeArena.sound.play('swing');
        const ox = (Math.random() - 0.5) * 2.2;
        const oy = 1.3 + Math.random() * 1.2;
        const reach = (skill.range * 0.52) * (0.75 + Math.random() * 0.35);

        const grp = new THREE.Group();
        const armGeo = new THREE.CylinderGeometry(0.18 * fScale, 0.14 * fScale, reach, 6);
        armGeo.rotateX(Math.PI / 2);
        armGeo.translate(0, 0, reach / 2);
        const arm = new THREE.Mesh(armGeo, new THREE.MeshToonMaterial({ color: armCol }));
        const fist = new THREE.Mesh(
          new THREE.BoxGeometry(0.54 * fScale, 0.54 * fScale, 0.62 * fScale),
          new THREE.MeshStandardMaterial({ color: armCol, emissive: rimCol, emissiveIntensity: 0.4 })
        );
        fist.position.z = reach;
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(0.4 * fScale, 0.75 * fScale, 12),
          new THREE.MeshBasicMaterial({ color: rimCol, transparent: true, opacity: 0.75, side: THREE.DoubleSide })
        );
        ring.position.z = reach * 0.9;
        grp.add(arm, fist, ring);
        grp.position.copy(attacker.pos).addScaledVector(right, ox).add(new THREE.Vector3(0, oy, 0));
        grp.rotation.y = attacker.yaw + (Math.random() - 0.5) * 0.18;
        this.scene.add(grp);

        this.effects.push({
          mesh: grp,
          life: 0.18,
          maxLife: 0.18,
          update: (e) => {
            const p = 1 - e.life / e.maxLife;
            grp.scale.set(1, 1, p < 0.5 ? p * 2 : (1 - p) * 2);
          }
        });

        if (target && target.hp > 0) {
          const toT = new THREE.Vector3().subVectors(target.pos, attacker.pos);
          const dist = toT.length();
          toT.y = 0;
          const dot = dist > 0.1 ? toT.normalize().dot(fwd) : 1;
          if (dist <= reach + 3.8 && dot > 0.25) {
            this.applyDamage(attacker, target, skill.damage * dmgScale, fwd.clone().multiplyScalar(5.5).setY(1.2), 0.16, i === count - 1);
            if (i % 3 === 0) this.spawnSmokeCloud(target.pos, 3, 1.5, 0xe7e5e4);
          }
        }
      }, i * 65);
    }
  }

  // PURE RUBBER TWIN PALMS (Bazooka / Grizzly Magnum / Kong Organ — BOTH arms stretch forward together!)
  doLuffyTwinPalms(attacker, target, fwd, skill, dmgScale) {
    window.AnimeArena.sound.play('heavy_hit');
    this.game.showSkillBanner(`${attacker.config.name}: ${skill.name.toUpperCase()}!`, skill.color);
    attacker.anim = 'cast_beam';
    attacker.animTimer = 0.58;
    const isHaki = attacker.formIndex >= 1;
    const fScale = attacker.formIndex === 1 ? 2.3 : (attacker.formIndex === 2 ? 2.0 : 1.15);
    const armCol = isHaki ? 0x18181b : 0xf3c396;
    const rimCol = isHaki ? 0xdc2626 : 0xef4444;
    const right = new THREE.Vector3(Math.cos(attacker.yaw), 0, -Math.sin(attacker.yaw));
    const reach = skill.range * 0.65;

    const grp = new THREE.Group();
    [-0.9 * (fScale > 1.5 ? 1.4 : 1), 0.9 * (fScale > 1.5 ? 1.4 : 1)].forEach((sideX) => {
      const armGeo = new THREE.CylinderGeometry(0.24 * fScale, 0.18 * fScale, reach, 8);
      armGeo.rotateX(Math.PI / 2);
      armGeo.translate(0, 0, reach / 2);
      const arm = new THREE.Mesh(armGeo, new THREE.MeshToonMaterial({ color: armCol }));
      arm.position.x = sideX;
      const palm = new THREE.Mesh(
        new THREE.BoxGeometry(0.82 * fScale, 0.85 * fScale, 0.45 * fScale),
        new THREE.MeshStandardMaterial({ color: armCol, emissive: rimCol, emissiveIntensity: 0.45 })
      );
      palm.position.set(sideX, 0, reach);
      grp.add(arm, palm);
    });
    grp.position.copy(attacker.pos).add(new THREE.Vector3(0, 1.75, 0));
    grp.rotation.y = attacker.yaw;
    this.scene.add(grp);
    this.spawnSmokeCloud(attacker.pos.clone().addScaledVector(fwd, 5), 10, 3.2, 0xe7e5e4);
    this.spawnRockDebris(attacker.pos.clone().addScaledVector(fwd, 5), 10, 14);
    this.game.addShake(0.75);

    let hitDone = false;
    this.effects.push({
      mesh: grp,
      life: 0.48,
      maxLife: 0.48,
      update: (e) => {
        const p = 1 - e.life / e.maxLife;
        grp.scale.set(1, 1, p < 0.5 ? p * 2 : (1 - p) * 2);
        if (!hitDone && p > 0.25 && target && target.hp > 0) {
          const toT = new THREE.Vector3().subVectors(target.pos, attacker.pos);
          const dist = toT.length();
          toT.y = 0;
          if (dist <= reach + 4.2 && (dist < 3 || toT.normalize().dot(fwd) > 0.3)) {
            hitDone = true;
            this.applyDamage(attacker, target, skill.damage * dmgScale, fwd.clone().multiplyScalar(32).setY(9), 0.65, true);
            this.spawnCrater(target.pos, 6.2, rimCol);
            this.spawnRockDebris(target.pos, 12, 16);
          }
        }
      }
    });
  }

  // BENDING ZIG-ZAG RUBBER HAKI ARMS (Culverin / Jet Culverin / Black Mamba / King Cobra / Hydra!)
  doLuffyBendingCulverin(attacker, target, fwd, skill, dmgScale) {
    this.game.showSkillBanner(`${attacker.config.name}: ${skill.name.toUpperCase()}!`, skill.color);
    attacker.anim = 'attack';
    attacker.animTimer = 0.75;
    const count = skill.count || 1;
    const isGiantCobra = skill.id === 'king_cobra' || skill.id === 'cobra_overdrive';
    const right = new THREE.Vector3(Math.cos(attacker.yaw), 0, -Math.sin(attacker.yaw));

    for (let i = 0; i < count; i++) {
      setTimeout(() => {
        if (attacker.hp <= 0) return;
        window.AnimeArena.sound.play(isGiantCobra ? 'heavy_hit' : 'swing');
        const start = attacker.pos.clone().add(new THREE.Vector3(0, 1.8, 0));
        const end = target && target.hp > 0
          ? target.pos.clone().add(new THREE.Vector3(0, 1.6, 0))
          : start.clone().addScaledVector(fwd, skill.range * 0.65);

        // Create authentic mid-air sharp 90° bend elbow(s)!
        const side = i % 2 === 0 ? 1 : -1;
        const bendOut = (4.5 + (i % 3) * 2.4) * side;
        const bendUp = 1.6 + (i % 3) * 1.4;
        const mid1 = start.clone().lerp(end, 0.38).addScaledVector(right, bendOut).add(new THREE.Vector3(0, bendUp, 0));
        const mid2 = start.clone().lerp(end, 0.72).addScaledVector(right, -bendOut * 0.55).add(new THREE.Vector3(0, bendUp * 0.6, 0));
        const pts = isGiantCobra ? [start, mid1, mid2, end] : [start, mid1, end];

        const grp = new THREE.Group();
        const radius = isGiantCobra ? 0.42 : 0.24;
        const tube = new THREE.Mesh(
          new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 18, radius, 8, false),
          new THREE.MeshStandardMaterial({ color: 0x18181b, emissive: 0xdc2626, emissiveIntensity: 0.48 })
        );
        const fistSize = isGiantCobra ? 1.85 : 0.85;
        const fist = new THREE.Mesh(
          new THREE.BoxGeometry(fistSize, fistSize, fistSize * 1.15),
          new THREE.MeshStandardMaterial({ color: 0x18181b, emissive: 0xef4444, emissiveIntensity: 0.65 })
        );
        fist.position.copy(end);
        // Sonic snap ring right at the sharp mid-air bend point!
        const snapRing = new THREE.Mesh(
          new THREE.RingGeometry(0.65, 1.25, 16),
          new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, side: THREE.DoubleSide })
        );
        snapRing.position.copy(mid1);
        snapRing.lookAt(end);
        grp.add(tube, fist, snapRing);
        this.scene.add(grp);

        this.effects.push({
          mesh: grp,
          life: isGiantCobra ? 0.52 : 0.30,
          maxLife: isGiantCobra ? 0.52 : 0.30,
          update: (e) => {
            const r = e.life / e.maxLife;
            snapRing.scale.setScalar(1 + (1 - r) * 1.8);
            snapRing.material.opacity = r * 0.85;
          }
        });

        if (target && target.hp > 0 && attacker.pos.distanceTo(target.pos) <= skill.range) {
          const hitDir = new THREE.Vector3().subVectors(end, mid1).setY(0).normalize();
          const dmgEach = count > 1 ? skill.damage * dmgScale : skill.damage * dmgScale;
          this.applyDamage(attacker, target, dmgEach, hitDir.multiplyScalar(isGiantCobra ? 28 : 9).setY(isGiantCobra ? 9 : 2.5), isGiantCobra ? 0.7 : 0.25, isGiantCobra || i === count - 1);
          if (isGiantCobra || i === count - 1) {
            this.spawnCrater(target.pos, isGiantCobra ? 7.5 : 4.2, 0xef4444);
            this.spawnRockDebris(target.pos, isGiantCobra ? 14 : 6, 15);
            this.spawnSmokeCloud(target.pos, 8, 2.8, 0xe7e5e4);
            this.game.addShake(isGiantCobra ? 0.95 : 0.45);
          }
        }
      }, i * 90);
    }
  }

  // STRETCHING RUBBER LEG WHIP / RHINO SCHNEIDER (Sweeping giant rubber leg OR twin jet-kick!)
  doLuffyLegWhip(attacker, target, fwd, skill, dmgScale) {
    window.AnimeArena.sound.play('heavy_hit');
    this.game.showSkillBanner(`${attacker.config.name}: ${skill.name.toUpperCase()}!`, skill.color);
    attacker.anim = 'attack';
    attacker.animTimer = 0.6;
    this.spawnLimbTrail(attacker, { color: skill.color || '#ef4444', radius: 3.1, height: 1.4, tiltZ: 0.08, duration: 0.18, isFinisher: true });
    const isG5 = attacker.formIndex === 4;
    const legCol = isG5 ? 0xffffff : 0x18181b;
    const rimCol = isG5 ? 0xfef08a : 0xef4444;
    const legLen = skill.range * 0.58;

    const pivot = new THREE.Group();
    pivot.position.copy(attacker.pos).add(new THREE.Vector3(0, 1.4, 0));
    pivot.rotation.y = attacker.yaw - 1.3;

    const legGeo = new THREE.CylinderGeometry(0.45, 0.28, legLen, 10);
    legGeo.rotateX(Math.PI / 2);
    legGeo.translate(0, 0, legLen / 2);
    const legMesh = new THREE.Mesh(legGeo, new THREE.MeshStandardMaterial({ color: legCol, emissive: rimCol, emissiveIntensity: 0.35 }));
    const footMesh = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 0.72, 1.85),
      new THREE.MeshStandardMaterial({ color: isG5 ? 0xf3c396 : 0x18181b, emissive: rimCol, emissiveIntensity: 0.5 })
    );
    footMesh.position.z = legLen;
    pivot.add(legMesh, footMesh);
    this.scene.add(pivot);

    this.spawnSmokeCloud(attacker.pos, 10, 4.0, isG5 ? 0xffffff : 0xd6d3d1);
    this.spawnRockDebris(attacker.pos, 10, 14);
    this.game.addShake(0.75);

    let hitDone = false;
    this.effects.push({
      mesh: pivot,
      life: 0.42,
      maxLife: 0.42,
      update: (e, dt) => {
        pivot.rotation.y += dt * 6.8;
        if (!hitDone && target && target.hp > 0 && attacker.pos.distanceTo(target.pos) <= legLen + 3.2) {
          hitDone = true;
          const push = new THREE.Vector3().subVectors(target.pos, attacker.pos).setY(0).normalize();
          this.applyDamage(attacker, target, skill.damage * dmgScale, push.multiplyScalar(28).setY(9), 0.65, true);
          this.spawnCrater(target.pos, 5.5, rimCol);
        }
      }
    });
  }

  // RED HAWK / RED ROC: Stretching flaming Haki punch exploding on impact!
  doLuffyRedHawk(attacker, target, fwd, skill, dmgScale) {
    window.AnimeArena.sound.play('explosion');
    this.game.showSkillBanner(`${attacker.config.name}: ${skill.name.toUpperCase()}!`, '#f97316');
    attacker.anim = 'attack';
    attacker.animTimer = 0.68;
    this.spawnLimbTrail(attacker, { color: '#f97316', radius: 2.75, tiltZ: 0.12, duration: 0.16, isFinisher: true });
    const isGiant = skill.id === 'red_roc';
    const fScale = isGiant ? 2.6 : 1.25;
    const reach = skill.range * 0.68;

    const grp = new THREE.Group();
    const armGeo = new THREE.CylinderGeometry(0.22 * fScale, 0.16 * fScale, reach, 8);
    armGeo.rotateX(Math.PI / 2);
    armGeo.translate(0, 0, reach / 2);
    const arm = new THREE.Mesh(armGeo, new THREE.MeshStandardMaterial({ color: 0x18181b, emissive: 0xea580c, emissiveIntensity: 0.55 }));
    const fist = new THREE.Mesh(
      new THREE.BoxGeometry(0.75 * fScale, 0.75 * fScale, 0.85 * fScale),
      new THREE.MeshStandardMaterial({ color: 0x18181b, emissive: 0xf97316, emissiveIntensity: 0.95 })
    );
    fist.position.z = reach;
    const fireShell = new THREE.Mesh(
      new THREE.SphereGeometry(0.95 * fScale, 12, 12),
      new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.68 })
    );
    fireShell.position.z = reach;
    grp.add(arm, fist, fireShell);
    grp.position.copy(attacker.pos).add(new THREE.Vector3(0, 1.8, 0));
    grp.rotation.y = attacker.yaw;
    this.scene.add(grp);

    this.spawnSmokeCloud(attacker.pos.clone().addScaledVector(fwd, 5), 10, 3.2, 0xfdba74);
    let hitDone = false;
    this.effects.push({
      mesh: grp,
      life: 0.52,
      maxLife: 0.52,
      update: (e) => {
        const p = 1 - e.life / e.maxLife;
        grp.scale.set(1, 1, p < 0.55 ? p / 0.55 : (1 - p) / 0.45);
        if (!hitDone && p > 0.3 && target && target.hp > 0) {
          const toT = new THREE.Vector3().subVectors(target.pos, attacker.pos);
          const dist = toT.length();
          toT.y = 0;
          if (dist <= reach + 4.5 && (dist < 3.5 || toT.normalize().dot(fwd) > 0.3)) {
            hitDone = true;
            this.applyDamage(attacker, target, skill.damage * dmgScale, fwd.clone().multiplyScalar(28).setY(10), 0.75, true);
            this.spawnExplosionDome(target.pos.clone().add(new THREE.Vector3(0, 1.8, 0)), '#f97316', isGiant ? 12 : 8);
            this.game.addShake(0.95);
          }
        }
      }
    });
  }

  doLuffyGiantSlam(attacker, target, fwd, skill, dmgScale) {
    window.AnimeArena.sound.play('explosion');
    this.game.showSkillBanner(`${attacker.config.name}: ${skill.name.toUpperCase()}!`, skill.color);
    attacker.anim = 'skill';
    attacker.animTimer = 0.72;
    const hitPos = target && target.hp > 0 && attacker.pos.distanceTo(target.pos) < skill.range
      ? target.pos.clone()
      : attacker.pos.clone().addScaledVector(fwd, 12);

    // Colossal Glossy Black-Crimson Armament Haki Fist dropping from above!
    const fist = new THREE.Mesh(
      new THREE.BoxGeometry(3.8, 4.2, 3.8),
      new THREE.MeshStandardMaterial({ color: 0x18181b, emissive: 0xdc2626, emissiveIntensity: 0.55, roughness: 0.2, metalness: 0.5 })
    );
    fist.position.set(hitPos.x, 18, hitPos.z);
    this.scene.add(fist);

    let slammed = false;
    this.effects.push({
      mesh: fist,
      life: 0.65,
      maxLife: 0.65,
      update: (e) => {
        const p = 1 - e.life / e.maxLife;
        if (p < 0.45) {
          fist.position.y = 18 * (1 - p / 0.45) + 2.0;
        } else if (!slammed) {
          slammed = true;
          fist.position.y = 2.0;
          this.spawnCrater(hitPos, 8.5, 0xdc2626);
          this.spawnRockDebris(hitPos, 18, 19);
          this.spawnSmokeCloud(hitPos, 14, 5.2, 0xd6d3d1);
          this.spawnRingWave(new THREE.Vector3(hitPos.x, 0.18, hitPos.z), 0xdc2626, 18, 0.55);
          this.game.addShake(1.0);
          if (target && target.hp > 0 && target.pos.distanceTo(hitPos) <= 10.5) {
            this.applyDamage(attacker, target, skill.damage * dmgScale, new THREE.Vector3(0, 12, 0), 0.85, true);
          }
        } else {
          fist.material.opacity = Math.max(0, 1 - (p - 0.45) / 0.55);
          fist.material.transparent = true;
        }
      }
    });
  }

  // GEAR 5 [1] & [6]: ISLAND-SIZED BAJRANG GUN WITH CONQUEROR HAKI BLACK-RED LIGHTNING!
  doLuffyBajrangGun(attacker, target, fwd, skill, dmgScale) {
    window.AnimeArena.sound.play('excalibur');
    this.game.showSkillBanner('GEAR 5: GOMU GOMU NO BAJRANG GUN!!', '#fef08a');
    attacker.anim = 'ultimate';
    attacker.animTimer = 1.25;
    const hitPos = target && target.hp > 0 ? target.pos.clone() : attacker.pos.clone().addScaledVector(fwd, 16);

    const fistGrp = new THREE.Group();
    const giantFist = new THREE.Mesh(
      new THREE.BoxGeometry(7.2, 7.6, 7.2),
      new THREE.MeshStandardMaterial({ color: 0x18181b, emissive: 0xef4444, emissiveIntensity: 0.72, roughness: 0.2 })
    );
    const whiteHalo = new THREE.Mesh(
      new THREE.TorusGeometry(5.6, 0.45, 8, 24),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.82 })
    );
    whiteHalo.rotation.x = Math.PI / 2;
    fistGrp.add(giantFist, whiteHalo);
    fistGrp.position.set(hitPos.x, 30, hitPos.z);
    this.scene.add(fistGrp);

    // Conqueror's Haki Crimson-Black Sky Lightning Bolts!
    this.spawnSkyLightning(hitPos, 0xef4444);
    this.spawnSkyLightning(hitPos.clone().add(new THREE.Vector3(5, 0, -4)), 0xfde047);

    let impacted = false;
    this.effects.push({
      mesh: fistGrp,
      life: 1.05,
      maxLife: 1.05,
      update: (e) => {
        const p = 1 - e.life / e.maxLife;
        if (p < 0.52) {
          fistGrp.position.y = 30 * (1 - p / 0.52) + 3.6;
          whiteHalo.rotation.z += 0.15;
        } else if (!impacted) {
          impacted = true;
          fistGrp.position.y = 3.6;
          this.spawnExplosionDome(hitPos.clone().add(new THREE.Vector3(0, 2, 0)), '#fef08a', 17);
          this.spawnCrater(hitPos, 13, 0xef4444);
          this.spawnRockDebris(hitPos, 24, 22);
          this.spawnSmokeCloud(hitPos, 18, 7.5, 0xffffff);
          this.spawnSkyLightning(hitPos.clone().add(new THREE.Vector3(-5, 0, 5)), 0xef4444);
          this.game.addShake(1.35);
          if (target && target.hp > 0 && target.pos.distanceTo(hitPos) <= 16) {
            this.applyDamage(attacker, target, skill.damage * dmgScale, new THREE.Vector3(0, 15, 0), 1.0, true);
          }
        } else {
          fistGrp.scale.multiplyScalar(0.95);
        }
      }
    });
  }

  // GEAR 5 [4]: GOMU GOMU NO KAMINARI (Grabs golden sky lightning & hurls a giant thunder spear!)
  doLuffyKaminari(attacker, target, fwd, skill, dmgScale) {
    window.AnimeArena.sound.play('excalibur');
    this.game.showSkillBanner('GEAR 5: GOMU GOMU NO KAMINARI (BẮT SÉT)!', '#fde047');
    attacker.anim = 'cast_beam';
    attacker.animTimer = 0.9;
    this.spawnSkyLightning(attacker.pos.clone(), 0xfde047);
    this.game.addShake(0.85);

    setTimeout(() => {
      if (attacker.hp <= 0) return;
      const liveFwd = new THREE.Vector3(Math.sin(attacker.yaw), 0, Math.cos(attacker.yaw)).normalize();
      this.spawnBeam(attacker, target, liveFwd, '#fde047', 0xffffff, skill.range, 2.2, skill.damage * dmgScale, 0.95);
      for (let d = 8; d <= 28; d += 10) {
        const p = attacker.pos.clone().addScaledVector(liveFwd, d);
        this.spawnSkyLightning(p, 0xfde047);
        this.spawnRockDebris(p, 6, 13);
      }
    }, 220);
  }

  // =========================================================================
  // ANIME BATTLE ARENA (ABA) GILGAMESH HYPER-ACCURATE MOVESET & ORNATE VFX!
  // Reference: https://animebattlearenaaba.fandom.com/wiki/Gilgamesh
  // =========================================================================

  // Helper: Cached trailing energy streak texture for flying Noble Phantasms
  getWeaponTrailTexture() {
    if (this._wepTrailTex) return this._wepTrailTex;
    const c = document.createElement('canvas');
    c.width = 64; c.height = 128;
    const ctx = c.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 0, 128);
    g.addColorStop(0.0, 'rgba(255, 247, 204, 0.95)');
    g.addColorStop(0.28, 'rgba(245, 158, 11, 0.82)');
    g.addColorStop(0.65, 'rgba(220, 38, 38, 0.45)');
    g.addColorStop(1.0, 'rgba(153, 27, 27, 0.0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(32, 0);
    ctx.lineTo(60, 26);
    ctx.lineTo(44, 128);
    ctx.lineTo(20, 128);
    ctx.lineTo(4, 26);
    ctx.closePath();
    ctx.fill();
    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    this._wepTrailTex = tex;
    return tex;
  }

  // Helper: Build ornate varied 3D Noble Phantasm weapon (Royal Greatsword, Crimson War Lance, Imperial Halberd, Winged Sabre)
  buildABANoblePhantasm(variant = 0, isAwakened = false) {
    const wep = new THREE.Group();
    const royalGoldMat = new THREE.MeshStandardMaterial({
      color: 0xeab308,
      emissive: 0xb45309,
      emissiveIntensity: 0.58,
      metalness: 0.72,
      roughness: 0.18
    });
    const obsidianMat = new THREE.MeshStandardMaterial({
      color: 0x1e1b2e,
      emissive: isAwakened ? 0x991b1b : 0x78350f,
      emissiveIntensity: 0.45,
      metalness: 0.82,
      roughness: 0.22
    });
    const edgeColor = variant % 4 === 0
      ? 0xfef08a
      : (variant % 4 === 1 ? 0xdc2626 : (variant % 4 === 2 ? 0xf59e0b : 0xfb7185));
    const bladeEdgeMat = new THREE.MeshBasicMaterial({ color: edgeColor, toneMapped: false });
    const gemColor = variant % 2 === 0 ? 0xdc2626 : 0x1d4ed8;
    const gemMat = new THREE.MeshStandardMaterial({
      color: gemColor,
      emissive: gemColor,
      emissiveIntensity: 1.15,
      metalness: 0.25,
      roughness: 0.15
    });

    const archetype = variant % 4;
    if (archetype === 0) {
      // Broad Imperial Greatsword with fuller groove, winged crossguard & ruby pommel
      const coreBlade = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.10, 2.55), obsidianMat);
      coreBlade.position.z = 0.28;
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.06, 2.5), royalGoldMat);
      blade.position.z = 0.28;
      const edgeTrim = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.03, 2.42), bladeEdgeMat);
      edgeTrim.position.z = 0.30;
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.92, 4), bladeEdgeMat);
      tip.rotation.x = Math.PI / 2; tip.position.z = 1.98;
      const guard = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.16, 0.18), royalGoldMat);
      guard.position.z = -0.98;
      const guardWingL = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.42, 4), royalGoldMat);
      guardWingL.rotation.z = Math.PI / 2 - 0.35; guardWingL.position.set(-0.56, 0, -0.88);
      const guardWingR = guardWingL.clone();
      guardWingR.rotation.z = -(Math.PI / 2 - 0.35); guardWingR.position.x = 0.56;
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 0), gemMat);
      gem.position.set(0, 0, -0.98);
      const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.055, 0.72, 6), obsidianMat);
      hilt.rotation.x = Math.PI / 2; hilt.position.z = -1.38;
      const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 0), royalGoldMat);
      pommel.position.z = -1.78;
      wep.add(coreBlade, blade, edgeTrim, tip, guard, guardWingL, guardWingR, gem, hilt, pommel);
    } else if (archetype === 1) {
      // Ornate Crimson-Gold War Lance (Gae Bolg / Babylonian Spear)
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.055, 2.85, 8), obsidianMat);
      shaft.rotation.x = Math.PI / 2; shaft.position.z = -0.22;
      const goldBand = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.42, 8), royalGoldMat);
      goldBand.rotation.x = Math.PI / 2; goldBand.position.z = 0.85;
      const head = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.45, 4), bladeEdgeMat);
      head.rotation.x = Math.PI / 2; head.position.z = 1.85;
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.20, 0.055, 6, 12), royalGoldMat);
      collar.position.z = 1.12;
      const jewel = new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 0), gemMat);
      jewel.position.z = 1.12;
      wep.add(shaft, goldBand, head, collar, jewel);
    } else if (archetype === 2) {
      // Imperial Twin-Crest Halberd / Axe-Lance
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 2.65, 8), royalGoldMat);
      shaft.rotation.x = Math.PI / 2;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.20, 1.05, 4), bladeEdgeMat);
      spike.rotation.x = Math.PI / 2; spike.position.z = 1.72;
      const axeBlade = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.08, 0.72), obsidianMat);
      axeBlade.position.set(0.32, 0, 0.92);
      const axeEdge = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.09, 0.78), bladeEdgeMat);
      axeEdge.position.set(0.68, 0, 0.92);
      const counterSpike = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.55, 4), royalGoldMat);
      counterSpike.rotation.z = Math.PI / 2; counterSpike.position.set(-0.28, 0, 0.92);
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 0), gemMat);
      gem.position.set(0, 0, 0.92);
      wep.add(shaft, spike, axeBlade, axeEdge, counterSpike, gem);
    } else {
      // Royal Winged Twin-Edge Babylonian Sabre
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.07, 2.35), obsidianMat);
      blade.position.z = 0.25;
      const goldSpine = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.11, 2.3), royalGoldMat);
      goldSpine.position.z = 0.25;
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.85, 4), bladeEdgeMat);
      tip.rotation.x = Math.PI / 2; tip.position.z = 1.82;
      const ringGuard = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.055, 6, 14), royalGoldMat);
      ringGuard.rotation.y = Math.PI / 2; ringGuard.position.z = -0.92;
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 0), gemMat);
      gem.position.z = -0.92;
      const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.62, 6), royalGoldMat);
      hilt.rotation.x = Math.PI / 2; hilt.position.z = -1.3;
      wep.add(blade, goldSpine, tip, ringGuard, gem, hilt);
    }

    // Blazing Deep-Gold & Crimson-Amber Trailing Energy Ribbons attached behind weapon!
    const trailMat = new THREE.MeshBasicMaterial({
      map: this.getWeaponTrailTexture(),
      color: isAwakened ? 0xf97316 : 0xf59e0b,
      transparent: true,
      opacity: isAwakened ? 0.92 : 0.82,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false
    });
    const trailGeo = new THREE.PlaneGeometry(isAwakened ? 0.95 : 0.78, isAwakened ? 3.8 : 3.0);
    const trailH = new THREE.Mesh(trailGeo, trailMat);
    trailH.rotation.x = Math.PI / 2;
    trailH.position.z = -1.65;
    const trailV = new THREE.Mesh(trailGeo, trailMat);
    trailV.rotation.x = Math.PI / 2;
    trailV.rotation.y = Math.PI / 2;
    trailV.position.z = -1.65;
    wep.add(trailH, trailV);

    return wep;
  }

  // Helper: Draw intricate Babylonian cuneiform wedges around a circle
  _drawBabylonCuneiformBand(ctx, cx, cy, rInner, rOuter, count, strokeStyle, fillStyle) {
    ctx.save();
    ctx.strokeStyle = strokeStyle;
    ctx.fillStyle = fillStyle;
    ctx.lineWidth = 2.2;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const rMid = (rInner + rOuter) * 0.5;
      const h = (rOuter - rInner) * 0.42;
      ctx.save();
      ctx.translate(cx + Math.cos(a) * rMid, cy + Math.sin(a) * rMid);
      ctx.rotate(a + Math.PI / 2);
      // Authentic Sumerian wedge glyphs (alternating double-wedge, chevron, triple-nail)
      const gType = i % 3;
      if (gType === 0) {
        ctx.beginPath();
        ctx.moveTo(0, -h);
        ctx.lineTo(5.5, -h * 0.35);
        ctx.lineTo(1.2, h);
        ctx.lineTo(-1.2, h);
        ctx.lineTo(-5.5, -h * 0.35);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(-7, 2);
        ctx.lineTo(7, 2);
        ctx.stroke();
      } else if (gType === 1) {
        ctx.beginPath();
        ctx.moveTo(-6, -h * 0.85);
        ctx.lineTo(0, 0);
        ctx.lineTo(-6, h * 0.85);
        ctx.moveTo(2, -h * 0.85);
        ctx.lineTo(8, 0);
        ctx.lineTo(2, h * 0.85);
        ctx.stroke();
      } else {
        for (let k = -1; k <= 1; k++) {
          ctx.beginPath();
          ctx.moveTo(k * 5.2, -h * 0.85);
          ctx.lineTo(k * 5.2 + 2.2, -h * 0.25);
          ctx.lineTo(k * 5.2, h * 0.85);
          ctx.lineTo(k * 5.2 - 2.2, -h * 0.25);
          ctx.closePath();
          ctx.fill();
        }
      }
      ctx.restore();
    }
    ctx.restore();
  }

  // Helper: Draw 8-Point Ancient Ishtar Star geometry
  _drawIshtarStar(ctx, cx, cy, outerR, innerR, strokeCol, fillCol, lineW = 3.5) {
    ctx.save();
    ctx.translate(cx, cy);
    // Two interlocking sacred squares (octagram)
    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = lineW * 0.85;
    for (let s = 0; s < 2; s++) {
      ctx.save();
      ctx.rotate(s * (Math.PI / 4));
      const side = outerR * 1.18;
      ctx.strokeRect(-side * 0.5, -side * 0.5, side, side);
      ctx.restore();
    }
    // Sharp 8-point radiant Ishtar Star
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 - Math.PI / 2;
      const r = i % 2 === 0 ? outerR : innerR;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    if (fillCol) {
      ctx.fillStyle = fillCol;
      ctx.fill();
    }
    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = lineW;
    ctx.stroke();
    ctx.restore();
  }

  // Helper: Cached Ornate Deep Molten-Gold / Royal Crimson-Gold Babylonian Gate Portal Texture (512x512!)
  getABAPortalTexture(crimsonVariant = false) {
    if (!crimsonVariant && this._abaPortalTex) return this._abaPortalTex;
    if (crimsonVariant && this._abaPortalCrimsonTex) return this._abaPortalCrimsonTex;

    const c = document.createElement('canvas');
    c.width = 512; c.height = 512;
    const ctx = c.getContext('2d');
    const cx = 256, cy = 256;

    // 1. Rich Molten Imperial Gold -> Burnt Amber -> Deep Burnished Gold -> Bronze/Crimson Halo
    const g = ctx.createRadialGradient(cx, cy, 12, cx, cy, 248);
    if (crimsonVariant) {
      g.addColorStop(0.0, 'rgba(255, 247, 204, 1.0)');
      g.addColorStop(0.20, 'rgba(245, 158, 11, 0.98)');
      g.addColorStop(0.45, 'rgba(217, 119, 6, 0.92)');
      g.addColorStop(0.68, 'rgba(185, 28, 28, 0.78)');
      g.addColorStop(0.86, 'rgba(127, 29, 29, 0.42)');
      g.addColorStop(1.0, 'rgba(127, 29, 29, 0.0)');
    } else {
      g.addColorStop(0.0, 'rgba(255, 247, 204, 1.0)');
      g.addColorStop(0.24, 'rgba(245, 158, 11, 0.98)');
      g.addColorStop(0.52, 'rgba(217, 119, 6, 0.90)');
      g.addColorStop(0.76, 'rgba(146, 64, 14, 0.62)');
      g.addColorStop(0.90, 'rgba(120, 53, 15, 0.25)');
      g.addColorStop(1.0, 'rgba(120, 53, 15, 0.0)');
    }
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 512);

    // 2. Swirling liquid golden ripple arcs inside the spatial rift
    ctx.save();
    for (let r = 52; r <= 122; r += 22) {
      ctx.strokeStyle = crimsonVariant ? 'rgba(255, 230, 150, 0.45)' : 'rgba(255, 247, 204, 0.52)';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(cx, cy, r, (r * 0.04), (r * 0.04) + Math.PI * 1.45);
      ctx.stroke();
    }
    ctx.restore();

    // 3. 8-Point Ancient Ishtar Star geometry
    this._drawIshtarStar(
      ctx, cx, cy, 142, 62,
      crimsonVariant ? 'rgba(255, 243, 176, 0.92)' : 'rgba(255, 250, 210, 0.95)',
      crimsonVariant ? 'rgba(220, 38, 38, 0.22)' : 'rgba(245, 158, 11, 0.20)',
      3.5
    );

    // 4. Concentric engraved imperial gold rings
    const ringSpecs = [
      [108, 4.5, 'rgba(255, 247, 204, 0.92)'],
      [146, 5.5, crimsonVariant ? 'rgba(254, 215, 102, 0.95)' : 'rgba(255, 243, 176, 0.96)'],
      [190, 5.0, crimsonVariant ? 'rgba(239, 68, 68, 0.90)' : 'rgba(245, 158, 11, 0.92)'],
      [204, 2.5, 'rgba(255, 247, 204, 0.72)']
    ];
    for (let i = 0; i < ringSpecs.length; i++) {
      const [rad, lw, col] = ringSpecs[i];
      ctx.strokeStyle = col;
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.arc(cx, cy, rad, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 5. 24 Painted Babylonian cuneiform glyphs in the sacred rune band
    this._drawBabylonCuneiformBand(
      ctx, cx, cy, 150, 186, 24,
      crimsonVariant ? 'rgba(255, 238, 170, 0.95)' : 'rgba(255, 250, 220, 0.96)',
      crimsonVariant ? 'rgba(254, 215, 102, 0.95)' : 'rgba(255, 247, 204, 0.96)'
    );

    // 6. Blazing jewel nodes on the 8 cardinal star tips
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      const jx = cx + Math.cos(a) * 146;
      const jy = cy + Math.sin(a) * 146;
      ctx.fillStyle = crimsonVariant ? '#ef4444' : '#fff7cc';
      ctx.beginPath();
      ctx.arc(jx, jy, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    if (crimsonVariant) this._abaPortalCrimsonTex = tex;
    else this._abaPortalTex = tex;
    return tex;
  }

  // Helper: Cached Counter-Rotating Thin Ornate Babylonian Filigree Rune Ring Texture
  getBabylonRuneRingTexture(crimsonVariant = false) {
    if (!crimsonVariant && this._babylonRingTex) return this._babylonRingTex;
    if (crimsonVariant && this._babylonRingCrimsonTex) return this._babylonRingCrimsonTex;

    const c = document.createElement('canvas');
    c.width = 512; c.height = 512;
    const ctx = c.getContext('2d');
    const cx = 256, cy = 256;
    ctx.clearRect(0, 0, 512, 512);

    const primary = crimsonVariant ? 'rgba(248, 113, 113, 0.95)' : 'rgba(251, 191, 36, 0.95)';
    const bright = 'rgba(255, 247, 204, 0.98)';

    // Thin double outer filigree rings
    ctx.strokeStyle = primary;
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(cx, cy, 232, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = bright;
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(cx, cy, 218, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, 186, 0, Math.PI * 2); ctx.stroke();

    // 16 Ornate golden diamond studs & cuneiform notches along outer perimeter
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      ctx.save();
      ctx.translate(cx + Math.cos(a) * 202, cy + Math.sin(a) * 202);
      ctx.rotate(a + Math.PI / 2);
      ctx.fillStyle = i % 2 === 0 ? bright : primary;
      ctx.beginPath();
      ctx.moveTo(0, -13);
      ctx.lineTo(7, 0);
      ctx.lineTo(0, 13);
      ctx.lineTo(-7, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    this._drawBabylonCuneiformBand(ctx, cx, cy, 218, 244, 16, bright, primary);

    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    if (crimsonVariant) this._babylonRingCrimsonTex = tex;
    else this._babylonRingTex = tex;
    return tex;
  }

  // Helper: Cached Ornate Babylonian Ground / Axis Magic Seal ('gold' | 'imperial' | 'emerald' | 'enuma')
  getBabylonSealTexture(theme = 'gold') {
    this._babylonSealCache = this._babylonSealCache || {};
    if (this._babylonSealCache[theme]) return this._babylonSealCache[theme];

    const c = document.createElement('canvas');
    c.width = 512; c.height = 512;
    const ctx = c.getContext('2d');
    const cx = 256, cy = 256;
    ctx.clearRect(0, 0, 512, 512);

    const palettes = {
      gold: {
        c0: 'rgba(255, 247, 204, 0.52)',
        c1: 'rgba(245, 158, 11, 0.36)',
        c2: 'rgba(180, 83, 9, 0.16)',
        ring: '#fbbf24',
        bright: '#fff7cc',
        accent: '#ea580c'
      },
      imperial: {
        c0: 'rgba(255, 243, 176, 0.55)',
        c1: 'rgba(220, 38, 38, 0.38)',
        c2: 'rgba(146, 64, 14, 0.20)',
        ring: '#f59e0b',
        bright: '#fff7cc',
        accent: '#dc2626'
      },
      emerald: {
        c0: 'rgba(236, 253, 245, 0.56)',
        c1: 'rgba(16, 185, 129, 0.42)',
        c2: 'rgba(217, 119, 6, 0.20)',
        ring: '#34d399',
        bright: '#fef08a',
        accent: '#f59e0b'
      },
      enuma: {
        c0: 'rgba(255, 243, 176, 0.48)',
        c1: 'rgba(185, 28, 28, 0.52)',
        c2: 'rgba(69, 10, 10, 0.34)',
        ring: '#ef4444',
        bright: '#fde047',
        accent: '#991b1b'
      }
    };
    const pal = palettes[theme] || palettes.gold;

    // Soft glowing radial field
    const g = ctx.createRadialGradient(cx, cy, 18, cx, cy, 246);
    g.addColorStop(0.0, pal.c0);
    g.addColorStop(0.55, pal.c1);
    g.addColorStop(0.84, pal.c2);
    g.addColorStop(1.0, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(cx, cy, 246, 0, Math.PI * 2); ctx.fill();

    // Outer & inner engraved concentric circles
    [[240, 6, pal.ring], [228, 3, pal.bright], [188, 5, pal.accent], [176, 2.5, pal.bright], [116, 4, pal.ring], [68, 3, pal.bright]].forEach(([rad, lw, col]) => {
      ctx.strokeStyle = col;
      ctx.lineWidth = lw;
      ctx.beginPath(); ctx.arc(cx, cy, rad, 0, Math.PI * 2); ctx.stroke();
    });

    // 32 Babylonian cuneiform wedges in outer band
    this._drawBabylonCuneiformBand(ctx, cx, cy, 192, 224, 32, pal.bright, pal.ring);

    // 8-Point Ishtar Star + Octagram inside
    this._drawIshtarStar(ctx, cx, cy, 174, 78, pal.bright, 'rgba(245, 158, 11, 0.14)', 4.0);
    this._drawIshtarStar(ctx, cx, cy, 114, 52, pal.accent, null, 2.6);

    // 16 Radial solar spokes & jewel studs
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      ctx.strokeStyle = i % 2 === 0 ? pal.bright : pal.ring;
      ctx.lineWidth = i % 2 === 0 ? 3 : 1.8;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 68, cy + Math.sin(a) * 68);
      ctx.lineTo(cx + Math.cos(a) * 176, cy + Math.sin(a) * 176);
      ctx.stroke();

      if (i % 2 === 0) {
        const jx = cx + Math.cos(a) * 182;
        const jy = cy + Math.sin(a) * 182;
        ctx.fillStyle = pal.accent;
        ctx.beginPath(); ctx.arc(jx, jy, 8.5, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = pal.bright;
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }
    }

    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    this._babylonSealCache[theme] = tex;
    return tex;
  }

  // Helper: Spawn Ornate Molten-Gold / Crimson-Rimmed Babylonian Gate Portal + Counter-Rotating Rune Ring + Pooled Embers!
  spawnBabylonPortal(pos, lookAtPos, scale = 1.0, duration = 0.85, opts = {}) {
    const isCrimson = !!opts.crimson;
    const portalGrp = new THREE.Group();
    portalGrp.position.copy(pos);
    if (lookAtPos) portalGrp.lookAt(lookAtPos);

    const discMat = new THREE.MeshBasicMaterial({
      map: this.getABAPortalTexture(isCrimson),
      transparent: true,
      opacity: 0.98,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false
    });
    const disc = new THREE.Mesh(new THREE.PlaneGeometry(2.55 * scale, 2.55 * scale), discMat);

    const ringMat = new THREE.MeshBasicMaterial({
      map: this.getBabylonRuneRingTexture(isCrimson),
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false
    });
    const runeRing = new THREE.Mesh(new THREE.PlaneGeometry(2.92 * scale, 2.92 * scale), ringMat);
    runeRing.position.z = 0.04;

    portalGrp.add(disc, runeRing);
    this.scene.add(portalGrp);

    // Subtle burst of pooled golden/crimson ember sparks when each Gate opens!
    if (this.vfxPool && !opts.skipEmbers) {
      this.vfxPool.spawnRadialSparks(pos, isCrimson ? '#f97316' : '#f59e0b', opts.emberCount || 4, 0.52);
    }

    this.effects.push({
      mesh: portalGrp,
      life: duration,
      maxLife: duration,
      update: (e, dt) => {
        const p = 1 - e.life / e.maxLife;
        const sc = p < 0.14 ? (p / 0.14) : (p > 0.78 ? Math.max(0.01, (1 - p) / 0.22) : 1.0);
        portalGrp.scale.setScalar(sc);
        disc.rotation.z += dt * 4.2;
        runeRing.rotation.z -= dt * 6.4;
        const fade = p > 0.78 ? Math.max(0, (1 - p) / 0.22) : 1.0;
        discMat.opacity = 0.98 * fade;
        ringMat.opacity = 0.92 * fade;
      }
    });
    return portalGrp;
  }

  // 1. PINPOINT SHOT (EXACT 16 GATES in Wide Semicircle Arc) & AWAKENING GATES OF BABYLON (EXACT 37 GATES 360° Sky Constellation!)
  doABAGatesBarrage(attacker, target, fwd, skill, dmgScale) {
    const count = skill.count || 16;
    const isWall = count >= 24;
    this.game.showSkillBanner(isWall ? 'GATES OF BABYLON — 37 CỔNG VƯƠNG KHỐ!' : 'PINPOINT SHOT — 16 CỔNG BABYLON!', isWall ? '#f97316' : '#f59e0b');
    attacker.anim = 'skill';
    attacker.animTimer = isWall ? 1.55 : 0.95;
    window.AnimeArena.sound.play('arise');
    const basePos = attacker.pos.clone();
    const baseYaw = attacker.yaw;

    // Form 2 (37 Gates): Imperial Sky Constellation Halo + Ground Babylonian Seal!
    if (isWall) {
      const skySeal = new THREE.Mesh(
        new THREE.PlaneGeometry(16.5, 16.5),
        new THREE.MeshBasicMaterial({
          map: this.getBabylonSealTexture('imperial'),
          transparent: true,
          opacity: 0.85,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
          toneMapped: false
        })
      );
      skySeal.rotation.x = -Math.PI / 2;
      skySeal.position.set(basePos.x, 7.6, basePos.z);
      const groundSeal = new THREE.Mesh(
        new THREE.PlaneGeometry(12.0, 12.0),
        new THREE.MeshBasicMaterial({
          map: this.getBabylonSealTexture('imperial'),
          transparent: true,
          opacity: 0.72,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
          toneMapped: false
        })
      );
      groundSeal.rotation.x = -Math.PI / 2;
      groundSeal.position.set(basePos.x, 0.14, basePos.z);
      const grpHalo = new THREE.Group();
      grpHalo.add(skySeal, groundSeal);
      this.scene.add(grpHalo);
      this.effects.push({
        mesh: grpHalo,
        life: 1.75,
        maxLife: 1.75,
        update: (e, dt) => {
          const p = 1 - e.life / e.maxLife;
          const fade = p > 0.78 ? Math.max(0, (1 - p) / 0.22) : 1.0;
          skySeal.rotation.z += dt * 1.6;
          groundSeal.rotation.z -= dt * 2.1;
          skySeal.material.opacity = 0.85 * fade;
          groundSeal.material.opacity = 0.72 * fade;
        }
      });
    }

    const portals = [];
    for (let i = 0; i < count; i++) {
      let origin;
      if (!isWall) {
        const tier = i < 10 ? 0 : 1;
        const idxInTier = tier === 0 ? i : (i - 10);
        const totalInTier = tier === 0 ? 10 : (count - 10);
        const frac = totalInTier > 1 ? (idxInTier / (totalInTier - 1) - 0.5) : 0;
        const ang = baseYaw + Math.PI + frac * (Math.PI * 1.35);
        const rad = tier === 0 ? 5.2 : 3.8;
        const oy = tier === 0 ? (2.3 + Math.cos(frac * Math.PI) * 1.4) : (4.8 + Math.cos(frac * Math.PI) * 1.2);
        origin = new THREE.Vector3(basePos.x + Math.sin(ang) * rad, oy, basePos.z + Math.cos(ang) * rad);
      } else {
        const tier = i < 15 ? 0 : (i < 28 ? 1 : 2);
        const idxInTier = tier === 0 ? i : (tier === 1 ? i - 15 : i - 28);
        const totalInTier = tier === 0 ? 15 : (tier === 1 ? 13 : (count - 28));
        const ang = baseYaw + (idxInTier / totalInTier) * Math.PI * 2 + tier * 0.25;
        const rad = tier === 0 ? 7.4 : (tier === 1 ? 5.6 : 3.8);
        const oy = tier === 0 ? 2.4 : (tier === 1 ? 4.6 : 6.6);
        origin = new THREE.Vector3(basePos.x + Math.sin(ang) * rad, oy, basePos.z + Math.cos(ang) * rad);
      }

      const aim = target && target.hp > 0
        ? target.pos.clone().add(new THREE.Vector3(0, 1.6, 0))
        : basePos.clone().addScaledVector(fwd, 28).add(new THREE.Vector3(0, 1.6, 0));

      this.spawnBabylonPortal(origin, aim, isWall ? 1.18 : 1.08, isWall ? 1.85 : 1.25, {
        crimson: isWall && (i % 2 === 0),
        skipEmbers: isWall ? (i % 3 !== 0) : (i % 2 !== 0),
        emberCount: 4
      });
      portals.push({ origin, i });
    }

    portals.forEach(({ origin, i }) => {
      const delay = 140 + i * (isWall ? 28 : 42);
      setTimeout(() => {
        if (attacker.hp <= 0) return;
        if (i % 2 === 0) window.AnimeArena.sound.play('slash');
        const wep = this.buildABANoblePhantasm(i, isWall);
        wep.position.copy(origin);
        const dir = fwd.clone();
        if (target && target.hp > 0) {
          dir.subVectors(
            target.pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 1.1, 1.5 + (Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 1.1)),
            origin
          ).normalize();
        }
        wep.lookAt(origin.clone().add(dir));
        this.scene.add(wep);

        // Staggered glowing launch rings from the Gate mouth!
        if (this.vfxPool && (isWall ? (i % 4 === 0) : (i % 3 === 0))) {
          this.vfxPool.spawnShockwaveRing(origin, isWall ? 0xdc2626 : 0xf59e0b, 2.4, 0.24, dir);
        }

        this.projectiles.push({
          mesh: wep,
          owner: attacker,
          target,
          vel: dir.multiplyScalar(isWall ? 60 : 55),
          homing: 2.6,
          radius: 1.55,
          damage: skill.damage * dmgScale,
          color: isWall ? '#f97316' : '#f59e0b',
          impactAccent: isWall ? '#dc2626' : '#fbbf24',
          ringColor: isWall ? 0xdc2626 : 0xf59e0b,
          babylonImpact: true,
          groundDetonate: isWall,
          life: 1.45,
          kbForce: 4.5
        });
      }, delay);
    });
  }

  // 2. EXTERMINATE (Rich Amber-Gold & Crimson-Orange Blast + Double Concentric Babylonian Ground Seals + Bursting Rune Shards!)
  doABAExterminate(attacker, target, fwd, skill, dmgScale) {
    this.game.showSkillBanner('GILGAMESH: EXTERMINATE! (PHÁ GIÁP)', '#ea580c');
    attacker.anim = 'gil_point_away';
    attacker.animTimer = 1.1;
    window.AnimeArena.sound.play('arise');
    const center = attacker.pos.clone().addScaledVector(fwd, 7.2);

    const extermGrp = new THREE.Group();
    extermGrp.position.set(center.x, 0.12, center.z);

    // Double Concentric Engraved Babylonian Ground Magic Circles!
    const outerSealMat = new THREE.MeshBasicMaterial({
      map: this.getBabylonSealTexture('gold'),
      transparent: true,
      opacity: 0.94,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false
    });
    const outerSeal = new THREE.Mesh(new THREE.PlaneGeometry(14.8, 14.8), outerSealMat);
    outerSeal.rotation.x = -Math.PI / 2;

    const innerSealMat = new THREE.MeshBasicMaterial({
      map: this.getBabylonSealTexture('imperial'),
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false
    });
    const innerSeal = new THREE.Mesh(new THREE.PlaneGeometry(9.4, 9.4), innerSealMat);
    innerSeal.rotation.x = -Math.PI / 2;
    innerSeal.position.y = 0.04;

    // Layered Hemispherical Blast Dome: Fiery Crimson-Orange Outer + Deep Amber-Gold Mid + Crisp Golden-White Shockwave Rim!
    const crimsonDomeMat = new THREE.MeshBasicMaterial({
      color: 0xea580c,
      transparent: true,
      opacity: 0.44,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false
    });
    const crimsonDome = new THREE.Mesh(new THREE.SphereGeometry(6.8, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2), crimsonDomeMat);

    const goldWhiteDomeMat = new THREE.MeshBasicMaterial({
      color: 0xfff7cc,
      transparent: true,
      opacity: 0.46,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false
    });
    const goldWhiteDome = new THREE.Mesh(new THREE.SphereGeometry(5.6, 22, 12, 0, Math.PI * 2, 0, Math.PI / 2), goldWhiteDomeMat);

    const shockRimMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.95,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false
    });
    const shockRim = new THREE.Mesh(new THREE.RingGeometry(6.2, 6.95, 36), shockRimMat);
    shockRim.rotation.x = -Math.PI / 2;
    shockRim.position.y = 0.06;

    // 8 Glowing Babylonian Rune Shards bursting outward from the blast!
    const shards = [];
    const shardGeo = new THREE.OctahedronGeometry(0.45, 0);
    shardGeo.scale(0.48, 2.2, 0.48);
    for (let si = 0; si < 8; si++) {
      const sa = (si / 8) * Math.PI * 2 + 0.2;
      const sm = new THREE.Mesh(
        shardGeo,
        new THREE.MeshBasicMaterial({
          color: si % 2 === 0 ? 0xf59e0b : 0xdc2626,
          transparent: true,
          opacity: 0.95,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          toneMapped: false
        })
      );
      sm.position.set(Math.cos(sa) * 1.4, 0.8, Math.sin(sa) * 1.4);
      extermGrp.add(sm);
      shards.push({
        mesh: sm,
        vel: new THREE.Vector3(Math.cos(sa) * 9.5, 4.2 + (si % 3) * 1.6, Math.sin(sa) * 9.5)
      });
    }

    extermGrp.add(outerSeal, innerSeal, crimsonDome, goldWhiteDome, shockRim);
    this.scene.add(extermGrp);
    this.effects.push({
      mesh: extermGrp,
      life: 1.15,
      maxLife: 1.15,
      update: (e, dt) => {
        const r = e.life / e.maxLife;
        const p = 1 - r;
        outerSeal.rotation.z += dt * 1.8;
        innerSeal.rotation.z -= dt * 3.1;
        outerSealMat.opacity = r * 0.94;
        innerSealMat.opacity = r * 0.92;
        crimsonDomeMat.opacity = r * 0.46;
        goldWhiteDomeMat.opacity = r * 0.44;
        shockRimMat.opacity = r * 0.95;
        crimsonDome.scale.setScalar(0.84 + p * 0.34);
        goldWhiteDome.scale.setScalar(0.82 + p * 0.28);
        shockRim.scale.setScalar(0.85 + p * 0.42);
        for (let k = 0; k < shards.length; k++) {
          const sh = shards[k];
          sh.mesh.position.addScaledVector(sh.vel, dt);
          sh.vel.multiplyScalar(Math.max(0, 1 - dt * 1.8));
          sh.mesh.rotation.x += dt * 7.5;
          sh.mesh.rotation.y += dt * 6.0;
          sh.mesh.material.opacity = r * 0.95;
          sh.mesh.scale.setScalar(0.55 + r * 0.65);
        }
      }
    });

    if (this.vfxPool) {
      this.vfxPool.spawnShockwaveRing(new THREE.Vector3(center.x, 0.2, center.z), 0xdc2626, 13.5, 0.55);
      this.vfxPool.spawnRadialSparks(center.clone().add(new THREE.Vector3(0, 1.5, 0)), '#f59e0b', 18, 1.1);
    }

    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const ringRad = i < 7 ? 4.6 : 2.3;
      const ringY = i < 7 ? 3.8 : 5.6;
      const pPos = new THREE.Vector3(center.x + Math.cos(a) * ringRad, ringY, center.z + Math.sin(a) * ringRad);
      this.spawnBabylonPortal(pPos, center.clone().add(new THREE.Vector3(0, 0.5, 0)), 1.38, 1.2, {
        crimson: i % 2 === 1,
        skipEmbers: i % 2 === 1
      });

      setTimeout(() => {
        if (attacker.hp <= 0) return;
        window.AnimeArena.sound.play('slash');
        const strikePt = center.clone().add(new THREE.Vector3((Math.random() - 0.5) * 4.8, 0.4, (Math.random() - 0.5) * 4.8));
        this.spawnExplosionDome(strikePt.clone().add(new THREE.Vector3(0, 0.6, 0)), i % 2 === 0 ? '#f59e0b' : '#dc2626', 5.8);
        if (this.vfxPool) {
          this.vfxPool.spawnRadialSparks(strikePt.clone().add(new THREE.Vector3(0, 1.2, 0)), i % 2 === 0 ? '#fbbf24' : '#ea580c', 8, 1.0);
        }
        if (i % 3 === 0) {
          this.spawnCrater(strikePt, 4.6, 0xea580c);
          this.spawnSmokeCloud(strikePt, 4, 2.2, 0x7c2d12);
        }
        if (target && target.hp > 0 && target.pos.distanceTo(center) <= 10.5) {
          target.blocking = false;
          target.vel.y = -22;
          this.applyDamage(attacker, target, (skill.damage / 5.5) * dmgScale, new THREE.Vector3(0, -14, 0), 0.38, i >= 9);
        }
      }, 100 + i * 72);
    }
  }

  // 3. RAPID FIRE (Rotating Ornate Golden Clockwork Magic Circle behind 6 Deep-Gold Portals firing Crimson-Gold Blades!)
  doABARapidFire(attacker, target, fwd, skill, dmgScale) {
    this.game.showSkillBanner('GILGAMESH: RAPID FIRE! (6 CỔNG XOAY)', '#f59e0b');
    attacker.anim = 'gil_point_away';
    attacker.animTimer = 1.45;
    window.AnimeArena.sound.play('arise');

    const wheelGrp = new THREE.Group();
    const clockSealMat = new THREE.MeshBasicMaterial({
      map: this.getBabylonSealTexture('gold'),
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false
    });
    const clockSeal = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 5.6), clockSealMat);
    clockSeal.position.z = -0.14;

    const clockRingMat = new THREE.MeshBasicMaterial({
      map: this.getBabylonRuneRingTexture(false),
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false
    });
    const clockOuterRing = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 6.4), clockRingMat);
    clockOuterRing.position.z = -0.10;

    // 12 Gilded Clockwork Gear Teeth around the rotating circle
    const gearGrp = new THREE.Group();
    const gearMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    for (let gi = 0; gi < 12; gi++) {
      const ga = (gi / 12) * Math.PI * 2;
      const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.42, 0.04), gearMat);
      tooth.position.set(Math.cos(ga) * 2.55, Math.sin(ga) * 2.55, -0.08);
      tooth.rotation.z = ga + Math.PI / 2;
      gearGrp.add(tooth);
    }

    const portalCluster = new THREE.Group();
    const pMat = new THREE.MeshBasicMaterial({
      map: this.getABAPortalTexture(false),
      transparent: true,
      opacity: 0.98,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false
    });
    const pRingMat = new THREE.MeshBasicMaterial({
      map: this.getBabylonRuneRingTexture(true),
      transparent: true,
      opacity: 0.86,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false
    });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const disc = new THREE.Mesh(new THREE.PlaneGeometry(1.92, 1.92), pMat);
      disc.position.set(Math.cos(a) * 1.42, Math.sin(a) * 1.42, 0);
      const miniRing = new THREE.Mesh(new THREE.PlaneGeometry(2.15, 2.15), pRingMat);
      miniRing.position.set(Math.cos(a) * 1.42, Math.sin(a) * 1.42, 0.03);
      portalCluster.add(disc, miniRing);
    }
    wheelGrp.add(clockSeal, clockOuterRing, gearGrp, portalCluster);
    this.scene.add(wheelGrp);
    this.effects.push({
      mesh: wheelGrp,
      life: 1.68,
      maxLife: 1.68,
      update: (e, dt) => {
        const p = 1 - e.life / e.maxLife;
        const fade = p > 0.82 ? Math.max(0, (1 - p) / 0.18) : 1.0;
        const liveFwd = new THREE.Vector3(Math.sin(attacker.yaw), 0, Math.cos(attacker.yaw)).normalize();
        wheelGrp.position.copy(attacker.pos).addScaledVector(liveFwd, 2.25).add(new THREE.Vector3(0, 2.38, 0));
        wheelGrp.rotation.y = attacker.yaw;
        portalCluster.rotation.z += dt * 6.5;
        clockSeal.rotation.z -= dt * 3.2;
        clockOuterRing.rotation.z += dt * 4.4;
        gearGrp.rotation.z -= dt * 5.0;
        clockSealMat.opacity = 0.92 * fade;
        clockRingMat.opacity = 0.95 * fade;
        pMat.opacity = 0.98 * fade;
        pRingMat.opacity = 0.86 * fade;
        gearMat.opacity = 0.85 * fade;
      }
    });

    const count = 18;
    for (let i = 0; i < count; i++) {
      setTimeout(() => {
        if (attacker.hp <= 0) return;
        window.AnimeArena.sound.play('slash');
        const liveFwd = new THREE.Vector3(Math.sin(attacker.yaw), 0, Math.cos(attacker.yaw)).normalize();
        const right = new THREE.Vector3(Math.cos(attacker.yaw), 0, -Math.sin(attacker.yaw));
        const ang = (i / 6) * Math.PI * 2 + i * 0.5;
        const origin = attacker.pos.clone()
          .addScaledVector(liveFwd, 2.25)
          .addScaledVector(right, Math.cos(ang) * 1.32)
          .add(new THREE.Vector3(0, 2.38 + Math.sin(ang) * 1.32, 0));

        const wep = this.buildABANoblePhantasm(i, i % 3 === 0);
        wep.position.copy(origin);
        const dir = target && target.hp > 0
          ? new THREE.Vector3().subVectors(target.pos.clone().add(new THREE.Vector3(0, 1.55, 0)), origin).normalize()
          : liveFwd.clone();
        wep.lookAt(origin.clone().add(dir));
        this.scene.add(wep);
        if (this.vfxPool && i % 2 === 0) {
          this.vfxPool.spawnRadialSparks(origin, i % 4 === 0 ? '#dc2626' : '#f59e0b', 4, 0.55);
        }
        this.projectiles.push({
          mesh: wep,
          owner: attacker,
          target,
          vel: dir.multiplyScalar(58),
          homing: 2.3,
          radius: 1.45,
          damage: (skill.damage * 0.72) * dmgScale,
          color: '#f59e0b',
          impactAccent: '#dc2626',
          ringColor: 0xf59e0b,
          babylonImpact: true,
          life: 1.35,
          kbForce: 3.5
        });
      }, 100 + i * 74);
    }
  }

  // 4. ZASSHU! (Intricate Rotating Babylonian Ground Seal + 4 Rising Golden Rune Light Pillars + Deep Gold-Crimson Counter Burst!)
  doABAZasshuCounter(attacker, target, skill, dmgScale) {
    window.AnimeArena.sound.play('ui');
    this.game.showSkillBanner('GILGAMESH: "ZASSHU!!" (TẠP CHỦNG — PHẢN ĐÒN)', '#f59e0b');
    this.game.spawnDamagePopup(attacker.pos.clone().add(new THREE.Vector3(0, 2.6, 0)), '👑 "ZASSHU!!"', '#f59e0b');
    attacker.anim = 'gil_zasshu_turn';
    attacker.animTimer = 2.4;
    attacker.zasshuCounterTimer = 2.4;
    attacker.zasshuSkill = skill;
    attacker.zasshuDmgScale = dmgScale;

    const sealGrp = new THREE.Group();
    const groundSealMat = new THREE.MeshBasicMaterial({
      map: this.getBabylonSealTexture('gold'),
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false
    });
    const groundSeal = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 7.2), groundSealMat);
    groundSeal.rotation.x = -Math.PI / 2;

    const outerRuneMat = new THREE.MeshBasicMaterial({
      map: this.getBabylonRuneRingTexture(true),
      transparent: true,
      opacity: 0.90,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false
    });
    const outerRune = new THREE.Mesh(new THREE.PlaneGeometry(8.4, 8.4), outerRuneMat);
    outerRune.rotation.x = -Math.PI / 2;
    outerRune.position.y = 0.04;

    // 4 Rising Golden Rune Light Pillars orbiting around Gilgamesh!
    const pillarRing = new THREE.Group();
    const pillarMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.48,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false
    });
    const pillarCoreMat = new THREE.MeshBasicMaterial({
      color: 0xfff7cc,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false
    });
    const pillarBases = [];
    for (let pi = 0; pi < 4; pi++) {
      const pa = (pi / 4) * Math.PI * 2;
      const px = Math.cos(pa) * 3.1;
      const pz = Math.sin(pa) * 3.1;
      const pOuter = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.36, 6.2, 8, 1, true), pillarMat);
      pOuter.position.set(px, 3.1, pz);
      const pCore = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.14, 6.2, 6, 1, true), pillarCoreMat);
      pCore.position.set(px, 3.1, pz);
      const pBase = new THREE.Mesh(
        new THREE.PlaneGeometry(1.5, 1.5),
        new THREE.MeshBasicMaterial({
          map: this.getBabylonRuneRingTexture(false),
          transparent: true,
          opacity: 0.9,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
          toneMapped: false
        })
      );
      pBase.rotation.x = -Math.PI / 2;
      pBase.position.set(px, 0.06, pz);
      pillarRing.add(pOuter, pCore, pBase);
      pillarBases.push(pBase);
    }

    sealGrp.add(groundSeal, outerRune, pillarRing);
    this.scene.add(sealGrp);

    if (this.vfxPool) {
      this.vfxPool.spawnShockwaveRing(attacker.pos.clone().add(new THREE.Vector3(0, 0.18, 0)), 0xf59e0b, 8.2, 0.42);
      this.vfxPool.spawnRadialSparks(attacker.pos.clone().add(new THREE.Vector3(0, 1.5, 0)), '#f59e0b', 12, 0.85);
    }

    let sparkAccum = 0;
    this.effects.push({
      mesh: sealGrp,
      life: 2.4,
      maxLife: 2.4,
      update: (e, dt) => {
        sealGrp.position.set(attacker.pos.x, attacker.pos.y + 0.14, attacker.pos.z);
        groundSeal.rotation.z += dt * 2.4;
        outerRune.rotation.z -= dt * 3.6;
        pillarRing.rotation.y += dt * 1.4;
        for (let k = 0; k < pillarBases.length; k++) pillarBases[k].rotation.z += dt * 4.5;
        sparkAccum += dt;
        if (sparkAccum >= 0.14 && this.vfxPool) {
          sparkAccum = 0;
          this.vfxPool.spawnRadialSparks(
            attacker.pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 3.5, 0.6 + Math.random() * 2.2, (Math.random() - 0.5) * 3.5)),
            Math.random() < 0.35 ? '#dc2626' : '#f59e0b',
            4,
            0.55
          );
        }
        if (attacker.zasshuCounterTimer <= 0) e.life = 0;
      }
    });

    if (target && target.isDummy) {
      setTimeout(() => {
        if (attacker.zasshuCounterTimer > 0) {
          attacker.zasshuCounterTimer = 0;
          attacker.anim = 'skill';
          attacker.animTimer = 0.65;
          if (this.vfxPool) {
            const cPt = attacker.pos.clone().add(new THREE.Vector3(0, 1.85, 0));
            this.vfxPool.spawnShockwaveRing(attacker.pos.clone().add(new THREE.Vector3(0, 0.2, 0)), 0xdc2626, 12.0, 0.45);
            this.vfxPool.spawnShockwaveRing(attacker.pos.clone().add(new THREE.Vector3(0, 0.25, 0)), 0xf59e0b, 8.6, 0.36);
            this.vfxPool.spawnRadialSparks(cPt, '#f59e0b', 16, 1.1);
            this.vfxPool.spawnRadialSparks(cPt, '#dc2626', 12, 1.0);
            this.vfxPool.spawnImpactFlash(cPt, 0xffd166, true);
          }
          this.doABAEnkiduPierce(attacker, target, skill, dmgScale);
        }
      }, 650);
    }
  }

  // 5. AWAKENING ENUMA ELISH — DEEP ANTI-WORLD REALITY CRACKS, 3 PULSING BABYLONIAN SEALS, 4-LAYER CRIMSON-GOLD BLAST & HELICAL LIGHTNING!
  doABAEnumaElishAir(attacker, target, fwd, skill, dmgScale) {
    window.AnimeArena.sound.play('arise');
    this.game.showSkillBanner('ENUMA ELISH!! — THIÊN ĐỊA KHAI TỊCH!', '#dc2626');
    attacker.anim = 'skill';
    attacker.animTimer = 2.15;
    attacker.invulnerable = Math.max(attacker.invulnerable, 1.95);

    // Ornate anti-world Babylonian Ground Seal beneath Gilgamesh during ascension
    const chargeSealGrp = new THREE.Group();
    chargeSealGrp.position.set(attacker.pos.x, 0.14, attacker.pos.z);
    const groundSeal = new THREE.Mesh(
      new THREE.PlaneGeometry(16.0, 16.0),
      new THREE.MeshBasicMaterial({
        map: this.getBabylonSealTexture('enuma'),
        transparent: true,
        opacity: 0.96,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false
      })
    );
    groundSeal.rotation.x = -Math.PI / 2;
    const groundHalo = new THREE.Mesh(
      new THREE.PlaneGeometry(18.2, 18.2),
      new THREE.MeshBasicMaterial({
        map: this.getBabylonRuneRingTexture(true),
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false
      })
    );
    groundHalo.rotation.x = -Math.PI / 2;
    groundHalo.position.y = 0.04;
    chargeSealGrp.add(groundSeal, groundHalo);
    this.scene.add(chargeSealGrp);
    this.effects.push({
      mesh: chargeSealGrp,
      life: 1.45,
      maxLife: 1.45,
      update: (e, dt) => {
        const r = e.life / e.maxLife;
        groundSeal.rotation.z += dt * 2.2;
        groundHalo.rotation.z -= dt * 3.4;
        groundSeal.material.opacity = Math.min(1, r * 1.4) * 0.96;
        groundHalo.material.opacity = Math.min(1, r * 1.4) * 0.92;
      }
    });

    const giantEa = new THREE.Group();
    const eaGold = new THREE.MeshStandardMaterial({ color: 0xeab308, emissive: 0xb45309, emissiveIntensity: 0.72, metalness: 0.75, roughness: 0.18 });
    const eaCylMat = new THREE.MeshStandardMaterial({ color: 0x09050a, emissive: 0xdc2626, emissiveIntensity: 1.45, metalness: 0.6, roughness: 0.22 });
    const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.78, 8), eaGold);
    const guard = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.09, 8, 16), eaGold);
    guard.position.y = 0.38;
    giantEa.add(hilt, guard);
    const eaCyls = [];
    for (let s = 0; s < 3; s++) {
      const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.26 - s * 0.025, 0.28 - s * 0.025, 0.88, 8), eaCylMat);
      seg.position.y = 0.96 + s * 0.90;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.31 - s * 0.02, 0.055, 6, 14), eaGold);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.96 + s * 0.90;
      giantEa.add(seg, ring);
      eaCyls.push(seg);
    }

    // Dark Crimson-Black Reality-Tearing Space Cracks swirling around Gilgamesh & Ea during charge!
    const cracksGrp = new THREE.Group();
    const cracks = [];
    for (let ci = 0; ci < 8; ci++) {
      const ca = (ci / 8) * Math.PI * 2;
      const cRad = 2.6 + (ci % 3) * 1.1;
      const crackHolder = new THREE.Group();
      const voidCore = new THREE.Mesh(
        new THREE.ConeGeometry(0.18, 2.8 + (ci % 2) * 0.9, 3),
        new THREE.MeshBasicMaterial({ color: 0x060108, side: THREE.DoubleSide })
      );
      const crimsonRim = new THREE.Mesh(
        new THREE.ConeGeometry(0.32, 3.25 + (ci % 2) * 0.9, 3),
        new THREE.MeshBasicMaterial({
          color: ci % 2 === 0 ? 0xdc2626 : 0x991b1b,
          transparent: true,
          opacity: 0.92,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
          toneMapped: false
        })
      );
      crackHolder.add(crimsonRim, voidCore);
      crackHolder.position.set(Math.cos(ca) * cRad, 1.4 + (ci % 3) * 1.2, Math.sin(ca) * cRad);
      crackHolder.rotation.set((Math.random() - 0.5) * 1.4, ca, (Math.random() - 0.5) * 1.4);
      cracksGrp.add(crackHolder);
      cracks.push(crackHolder);
    }
    giantEa.add(cracksGrp);

    const tipOrb = new THREE.Group();
    const orbVoid = new THREE.Mesh(new THREE.SphereGeometry(0.82, 16, 16), new THREE.MeshBasicMaterial({ color: 0x1a0308 }));
    const orbCore = new THREE.Mesh(new THREE.SphereGeometry(1.02, 16, 16), new THREE.MeshBasicMaterial({ color: 0xfff7cc, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    const orbMid = new THREE.Mesh(new THREE.SphereGeometry(1.48, 16, 16), new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.82, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    const orbOuter = new THREE.Mesh(new THREE.SphereGeometry(2.05, 16, 16), new THREE.MeshBasicMaterial({ color: 0x991b1b, transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    tipOrb.add(orbVoid, orbCore, orbMid, orbOuter);
    tipOrb.position.y = 3.6;
    tipOrb.scale.setScalar(0.05);
    giantEa.add(tipOrb);
    this.scene.add(giantEa);

    let tAcc = 0;
    this.effects.push({
      mesh: giantEa,
      life: 1.15,
      maxLife: 1.15,
      update: (e, dt) => {
        tAcc += dt;
        const liveFwd = new THREE.Vector3(Math.sin(attacker.yaw), 0, Math.cos(attacker.yaw)).normalize();
        if (tAcc < 0.32) {
          const p = tAcc / 0.32;
          giantEa.position.set(attacker.pos.x + liveFwd.x * 1.1, -1.2 + p * 3.4, attacker.pos.z + liveFwd.z * 1.1);
          giantEa.rotation.set(0, attacker.yaw, 0);
          cracksGrp.scale.setScalar(0.15 + p * 0.85);
        } else {
          const p = (tAcc - 0.32) / 0.83;
          attacker.anim = 'gil_enuma_charge';
          attacker.pos.y = THREE.MathUtils.lerp(attacker.pos.y, 6.4, Math.min(1, dt * 8));
          attacker.vel.set(0, 0, 0);
          giantEa.position.set(attacker.pos.x, attacker.pos.y + 3.45, attacker.pos.z);
          giantEa.rotation.set(0, attacker.yaw, 0);
          eaCyls.forEach((cyl, ci) => { cyl.rotation.y += dt * (ci % 2 === 0 ? 24 : -24); });
          cracksGrp.rotation.y += dt * 4.8;
          for (let ci = 0; ci < cracks.length; ci++) {
            cracks[ci].rotation.z += dt * (ci % 2 === 0 ? 6.5 : -6.5);
            cracks[ci].scale.setScalar(0.75 + Math.sin(tAcc * 26 + ci) * 0.35 + p * 0.4);
          }
          tipOrb.scale.setScalar(0.24 + p * 1.65);
          if (Math.random() < 0.45 && this.vfxPool) {
            this.vfxPool.spawnRadialSparks(
              giantEa.position.clone().add(new THREE.Vector3(0, 3.2, 0)),
              Math.random() < 0.6 ? '#dc2626' : '#f59e0b',
              5,
              1.05
            );
          }
        }
      }
    });
    this.spawnSkyLightning(attacker.pos.clone(), 0xdc2626);

    setTimeout(() => {
      if (attacker.hp <= 0) return;
      window.AnimeArena.sound.play('excalibur');
      attacker.anim = 'ultimate';
      attacker.animTimer = 1.0;
      const liveFwd = new THREE.Vector3(Math.sin(attacker.yaw), 0, Math.cos(attacker.yaw)).normalize();
      if (target && target.hp > 0) target.blocking = false;

      const blastLen = Math.min(skill.range || 54, 44);
      const blastGrp = new THREE.Group();
      const origin = attacker.pos.clone().add(new THREE.Vector3(0, 1.85, 0)).addScaledVector(liveFwd, 2.0);
      blastGrp.position.copy(origin);
      blastGrp.lookAt(origin.clone().add(liveFwd));

      const makeTeardropLayer = (rx, ry, len, col, op, additive = false) => {
        const g = new THREE.SphereGeometry(1, 24, 16);
        const pos = g.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
          const t = (z + 1) * 0.5;
          const swell = Math.pow(Math.sin(Math.pow(t, 0.70) * Math.PI), 0.72);
          pos.setXYZ(i, x * rx * swell, y * ry * swell, t * len);
        }
        g.computeVertexNormals();
        return new THREE.Mesh(
          g,
          new THREE.MeshBasicMaterial({
            color: col,
            transparent: true,
            opacity: op,
            side: THREE.DoubleSide,
            blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
            depthWrite: !additive,
            toneMapped: false
          })
        );
      };

      // 4-Layer Deep Anti-World Tapered Blast: Deep Blood-Crimson -> Intense Scarlet -> Molten Orange-Gold -> Blinding White-Gold Core!
      const voidCrimson = makeTeardropLayer(7.6, 5.9, blastLen * 1.02, 0x991b1b, 0.84, false);
      const scarletMid = makeTeardropLayer(5.9, 4.5, blastLen * 0.97, 0xdc2626, 0.88, true);
      const moltenGold = makeTeardropLayer(4.3, 3.2, blastLen * 0.91, 0xf59e0b, 0.92, true);
      const whiteGoldCore = makeTeardropLayer(2.7, 2.0, blastLen * 0.84, 0xfff7cc, 0.98, true);
      blastGrp.add(voidCrimson, scarletMid, moltenGold, whiteGoldCore);

      // 3 Pulsing Engraved Crimson-Gold Babylonian Seal Rings arrayed along the firing axis!
      const axisSeals = [];
      const sealDistances = [2.4, 9.6, 18.8];
      const sealSizes = [8.2, 11.4, 13.6];
      for (let si = 0; si < 3; si++) {
        const sHolder = new THREE.Group();
        sHolder.position.z = sealDistances[si];
        const sDisc = new THREE.Mesh(
          new THREE.PlaneGeometry(sealSizes[si], sealSizes[si]),
          new THREE.MeshBasicMaterial({
            map: this.getBabylonSealTexture('enuma'),
            transparent: true,
            opacity: 0.94,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide,
            toneMapped: false
          })
        );
        const sHalo = new THREE.Mesh(
          new THREE.PlaneGeometry(sealSizes[si] * 1.18, sealSizes[si] * 1.18),
          new THREE.MeshBasicMaterial({
            map: this.getBabylonRuneRingTexture(true),
            transparent: true,
            opacity: 0.92,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide,
            toneMapped: false
          })
        );
        sHalo.position.z = 0.08;
        sHolder.add(sDisc, sHalo);
        blastGrp.add(sHolder);
        axisSeals.push({ holder: sHolder, disc: sDisc, halo: sHalo, idx: si });
      }

      // 4 Jagged Dark-Crimson & Molten-Gold Helical Lightning Arcs spiraling around the beam!
      const boltGrp = new THREE.Group();
      for (let bi = 0; bi < 4; bi++) {
        const pts = [];
        const baseAng = (bi / 4) * Math.PI * 2;
        for (let k = 0; k <= 18; k++) {
          const t = k / 18;
          const swell = Math.pow(Math.sin(Math.pow(t, 0.72) * Math.PI), 0.75);
          const rad = (2.6 + swell * 5.6) + (Math.random() - 0.5) * 1.1;
          const ang = baseAng + t * Math.PI * 4.5;
          pts.push(new THREE.Vector3(Math.cos(ang) * rad, Math.sin(ang) * rad * 0.78, t * blastLen * 0.96));
        }
        const boltMesh = new THREE.Mesh(
          new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 28, bi % 2 === 0 ? 0.24 : 0.18, 5, false),
          new THREE.MeshBasicMaterial({
            color: bi % 2 === 0 ? 0xdc2626 : 0xf59e0b,
            transparent: true,
            opacity: 0.94,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            toneMapped: false
          })
        );
        boltGrp.add(boltMesh);
      }
      blastGrp.add(boltGrp);
      this.scene.add(blastGrp);

      let hitTick = 0;
      this.effects.push({
        mesh: blastGrp,
        life: 1.4,
        maxLife: 1.4,
        update: (e, dt) => {
          const p = 1 - e.life / e.maxLife;
          const sc = p < 0.12 ? (p / 0.12) : (p > 0.78 ? Math.max(0.05, (1 - p) / 0.22) : 1.0);
          blastGrp.scale.set(sc, sc, p < 0.15 ? (p / 0.15) : 1.0);
          voidCrimson.rotation.z += dt * 7.5;
          scarletMid.rotation.z -= dt * 11.0;
          moltenGold.rotation.z += dt * 14.0;
          boltGrp.rotation.z -= dt * 15.0;
          for (let si = 0; si < axisSeals.length; si++) {
            const as = axisSeals[si];
            as.disc.rotation.z += dt * (as.idx % 2 === 0 ? 4.8 : -4.8);
            as.halo.rotation.z -= dt * (as.idx % 2 === 0 ? 7.2 : -7.2);
            const pulse = 1.0 + Math.sin(p * 26 + as.idx * 1.4) * 0.14;
            as.holder.scale.setScalar(pulse);
          }

          hitTick += dt;
          if (hitTick >= 0.18 && target && target.hp > 0) {
            hitTick = 0;
            const toT = new THREE.Vector3().subVectors(target.pos, origin);
            const proj = toT.dot(liveFwd);
            if (proj > -2 && proj <= blastLen + 4) {
              const perp = toT.clone().addScaledVector(liveFwd, -proj).length();
              if (perp <= 7.8) {
                target.blocking = false;
                this.applyDamage(attacker, target, (skill.damage / 5.5) * dmgScale, liveFwd.clone().multiplyScalar(18).add(new THREE.Vector3(0, 6, 0)), 0.45, true);
              }
            }
          }
        }
      });

      this.game.addShake(1.4);
      for (let d = 6; d <= 38; d += 8) {
        const p = new THREE.Vector3(attacker.pos.x + liveFwd.x * d, 0, attacker.pos.z + liveFwd.z * d);
        this.spawnCrater(p, 8.6, 0xdc2626);
        this.spawnRockDebris(p, 10, 18);
        this.spawnSmokeCloud(p, 8, 4.2, 0x450a0a);
        if (this.vfxPool) {
          this.vfxPool.spawnShockwaveRing(new THREE.Vector3(p.x, 0.18, p.z), 0xdc2626, 16.5, 0.58);
          this.vfxPool.spawnShockwaveRing(new THREE.Vector3(p.x, 0.24, p.z), 0xf59e0b, 11.2, 0.45);
          this.vfxPool.spawnRadialSparks(new THREE.Vector3(p.x, 1.4, p.z), '#dc2626', 10, 1.25);
        }
        if (d % 16 === 6) this.spawnSkyLightning(p, 0xdc2626);
      }
    }, 1150);
  }

  // 6. HEAVEN'S THRONE (Burnished Gold + Royal Sapphire Vimana, Emerald-Gold Wingtip Trails & Underside Rune Emitter, Fiery Raining Swords!)
  doABAHeavensThrone(attacker, target, fwd, skill, dmgScale) {
    window.AnimeArena.sound.play('transform');
    this.game.showSkillBanner('HEAVEN\'S THRONE — VIMANA OANH TẠC!', '#f59e0b');
    attacker.anim = 'ultimate';
    attacker.animTimer = 1.75;
    attacker.invulnerable = Math.max(attacker.invulnerable, 1.55);

    const vimana = new THREE.Group();
    const goldMat = new THREE.MeshPhysicalMaterial({ color: 0xeab308, emissive: 0xb45309, emissiveIntensity: 0.52, metalness: 0.72, roughness: 0.18, clearcoat: 0.9 });
    const brightGoldMat = new THREE.MeshStandardMaterial({ color: 0xfde047, emissive: 0xf59e0b, emissiveIntensity: 0.65, metalness: 0.6, roughness: 0.15 });
    const sapphireMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, emissive: 0x1d4ed8, emissiveIntensity: 0.55, metalness: 0.38, roughness: 0.22 });
    const crimsonVelvetMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, emissive: 0x450a0a, emissiveIntensity: 0.4, roughness: 0.55 });
    const emeraldBeamMat = new THREE.MeshBasicMaterial({ color: 0x10b981, transparent: true, opacity: 0.82, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    const wingTrailMat = new THREE.MeshBasicMaterial({
      map: this.getWeaponTrailTexture(),
      color: 0x34d399,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false
    });

    const hull = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.58, 5.8), goldMat);
    const hullSapphireDeck = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.62, 4.9), sapphireMat);
    const throneSeat = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.45, 1.35), crimsonVelvetMat);
    throneSeat.position.set(0, 0.46, -0.4);
    const prow = new THREE.Mesh(new THREE.ConeGeometry(1.62, 3.6, 4), goldMat);
    prow.rotation.x = Math.PI / 2;
    prow.position.z = 4.35;
    const prowJewel = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), new THREE.MeshBasicMaterial({ color: 0x34d399, toneMapped: false }));
    prowJewel.position.set(0, 0.25, 3.15);

    const buildLongWing = (side) => {
      const wGrp = new THREE.Group();
      wGrp.position.set(side * 1.38, 0.18, 0.2);

      const mainSpar = new THREE.Mesh(new THREE.BoxGeometry(7.0, 0.24, 1.72), goldMat);
      mainSpar.position.set(side * 3.5, 0.15, -0.55);
      mainSpar.rotation.y = -side * 0.26;
      const sapphireInlay = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.28, 0.62), sapphireMat);
      sapphireInlay.position.set(side * 3.2, 0.16, -0.55);
      sapphireInlay.rotation.y = -side * 0.26;
      wGrp.add(mainSpar, sapphireInlay);

      const feathers = [
        [2.2, -1.1, 3.9, 0.68, -0.22],
        [3.6, -1.35, 4.9, 0.62, -0.26],
        [5.0, -1.55, 5.9, 0.56, -0.30],
        [6.3, -1.75, 6.6, 0.48, -0.34],
        [7.5, -1.95, 5.8, 0.38, -0.38]
      ];
      feathers.forEach(([fx, fz, flen, fw, sweep], fi) => {
        const fMesh = new THREE.Mesh(new THREE.ConeGeometry(fw, flen, 4), fi >= 3 ? brightGoldMat : goldMat);
        fMesh.scale.set(1.0, 1.0, 0.24);
        fMesh.position.set(side * fx, 0.12 + fi * 0.06, fz);
        fMesh.rotation.z = -side * (Math.PI / 2 - 0.12);
        fMesh.rotation.y = side * sweep;
        wGrp.add(fMesh);
      });

      // Ornate Wingtip Emerald-Gold Energy Ribbon Trails!
      const tipTrail = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 6.8), wingTrailMat);
      tipTrail.rotation.x = Math.PI / 2;
      tipTrail.position.set(side * 7.6, 0.35, -5.2);
      const tipTrailGold = new THREE.Mesh(
        new THREE.PlaneGeometry(0.65, 5.6),
        new THREE.MeshBasicMaterial({
          map: this.getWeaponTrailTexture(),
          color: 0xfbbf24,
          transparent: true,
          opacity: 0.92,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
          toneMapped: false
        })
      );
      tipTrailGold.rotation.x = Math.PI / 2;
      tipTrailGold.position.set(side * 7.6, 0.38, -4.6);
      wGrp.add(tipTrail, tipTrailGold);
      return wGrp;
    };

    const wingL = buildLongWing(-1);
    const wingR = buildLongWing(1);

    // Glowing Emerald-Gold Underside Babylonian Rune Emitter Circle!
    const underSeal = new THREE.Mesh(
      new THREE.PlaneGeometry(6.8, 6.8),
      new THREE.MeshBasicMaterial({
        map: this.getBabylonSealTexture('emerald'),
        transparent: true,
        opacity: 0.94,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false
      })
    );
    underSeal.rotation.x = Math.PI / 2;
    underSeal.position.set(0, -0.42, 0.2);

    [-1.4, 0, 1.4].forEach((bx) => {
      const ray = new THREE.Mesh(new THREE.ConeGeometry(0.52, 7.6, 8), emeraldBeamMat);
      ray.position.set(bx, -3.7, 0.4);
      ray.rotation.z = bx * -0.18;
      vimana.add(ray);
    });

    const tailGrp = new THREE.Group();
    [-0.32, 0, 0.32].forEach((ang, ti) => {
      const tf = new THREE.Mesh(new THREE.ConeGeometry(0.58, ti === 1 ? 4.0 : 3.2, 4), ti === 1 ? brightGoldMat : goldMat);
      tf.scale.set(1.0, 1.0, 0.25);
      tf.rotation.x = -Math.PI / 2;
      tf.rotation.z = ang;
      tf.position.set(Math.sin(ang) * 1.45, 0.1, -4.0);
      tailGrp.add(tf);
    });
    vimana.add(hull, hullSapphireDeck, throneSeat, prow, prowJewel, wingL, wingR, underSeal, tailGrp);
    this.scene.add(vimana);

    attacker.pos.y = 6.2;
    let bombTick = 0;
    let flapTime = 0;
    let swordIdx = 0;

    this.effects.push({
      mesh: vimana,
      life: 1.65,
      maxLife: 1.65,
      update: (e, dt) => {
        flapTime += dt;
        attacker.pos.y = 6.2;
        attacker.vel.y = 0;
        attacker.pos.addScaledVector(fwd, 24 * dt);
        vimana.position.set(attacker.pos.x, attacker.pos.y - 0.55, attacker.pos.z);
        vimana.rotation.y = attacker.yaw;
        const flap = Math.sin(flapTime * 8.5) * 0.22;
        wingL.rotation.z = -flap;
        wingR.rotation.z = flap;
        underSeal.rotation.z += dt * 4.5;

        bombTick += dt;
        if (bombTick >= 0.14) {
          bombTick = 0;
          swordIdx++;
          window.AnimeArena.sound.play('slash');
          const underPos = new THREE.Vector3(
            attacker.pos.x + (Math.random() - 0.5) * 3.4,
            attacker.pos.y - 1.15,
            attacker.pos.z + (Math.random() - 0.5) * 3.4
          );
          const dropPos = new THREE.Vector3(underPos.x + fwd.x * 2.2, 0.2, underPos.z + fwd.z * 2.2);
          this.spawnBabylonPortal(underPos, dropPos, 1.08, 0.52, { crimson: swordIdx % 2 === 0, skipEmbers: true });
          const fallingWep = this.buildABANoblePhantasm(swordIdx, true);
          fallingWep.position.copy(underPos);
          fallingWep.lookAt(dropPos);
          this.scene.add(fallingWep);
          this.effects.push({
            mesh: fallingWep,
            life: 0.16,
            maxLife: 0.16,
            update: (fe) => { fallingWep.position.lerpVectors(underPos, dropPos, 1 - fe.life / fe.maxLife); }
          });

          // Emerald-gold wingtip sparkles during Vimana flight
          if (this.vfxPool) {
            const sideRight = new THREE.Vector3(Math.cos(attacker.yaw), 0, -Math.sin(attacker.yaw));
            this.vfxPool.spawnRadialSparks(attacker.pos.clone().addScaledVector(sideRight, 6.2), '#34d399', 3, 0.55);
            this.vfxPool.spawnRadialSparks(attacker.pos.clone().addScaledVector(sideRight, -6.2), '#fbbf24', 3, 0.55);
          }

          setTimeout(() => {
            this.spawnExplosionDome(dropPos.clone().add(new THREE.Vector3(0, 0.5, 0)), swordIdx % 2 === 0 ? '#ea580c' : '#f59e0b', 5.6);
            if (this.vfxPool) {
              this.vfxPool.spawnShockwaveRing(new THREE.Vector3(dropPos.x, 0.18, dropPos.z), swordIdx % 2 === 0 ? 0xdc2626 : 0xf59e0b, 8.2, 0.38);
            }
            if (swordIdx % 2 === 0) this.spawnCrater(dropPos, 4.5, 0xea580c);
            if (target && target.hp > 0 && target.pos.distanceTo(dropPos) <= 9.5) {
              target.blocking = false;
              this.applyDamage(attacker, target, (skill.damage / 5.5) * dmgScale, new THREE.Vector3(0, 5.5, 0), 0.35, true);
            }
          }, 130);
        }
      }
    });
  }

  // 7. ENKIDU: CHAINS OF HEAVEN (Ornate Deep-Gold Portals, Antique-Gold & White-Hot Chains, Rotating Babylonian Binding Seals & Crimson-Gold Spears!)
  doABAEnkiduPierce(attacker, target, skill, dmgScale) {
    window.AnimeArena.sound.play('arise');
    this.game.showSkillBanner('ENKIDU: THIÊN CHI TỎA! (XUYÊN CHẶN)', '#f59e0b');
    attacker.anim = 'skill';
    attacker.animTimer = 0.75;
    const center = target && target.hp > 0
      ? target.pos.clone()
      : attacker.pos.clone().add(new THREE.Vector3(Math.sin(attacker.yaw) * 14, 0, Math.cos(attacker.yaw) * 14));

    const antiqueGoldChainMat = new THREE.MeshStandardMaterial({
      color: 0xeab308,
      emissive: 0xb45309,
      emissiveIntensity: 0.78,
      metalness: 0.76,
      roughness: 0.18
    });
    const whiteHotChainMat = new THREE.MeshBasicMaterial({ color: 0xfff7cc, toneMapped: false });
    const bindGrp = new THREE.Group();
    bindGrp.position.copy(center).add(new THREE.Vector3(0, 1.5, 0));

    // Rotating Babylonian Binding Seal on the ground + 2 Tilted Locking Rune Rings around target!
    const groundBindSeal = new THREE.Mesh(
      new THREE.PlaneGeometry(7.2, 7.2),
      new THREE.MeshBasicMaterial({
        map: this.getBabylonSealTexture('gold'),
        transparent: true,
        opacity: 0.94,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false
      })
    );
    groundBindSeal.rotation.x = -Math.PI / 2;
    groundBindSeal.position.y = -1.36;

    const lockRingA = new THREE.Mesh(
      new THREE.PlaneGeometry(4.4, 4.4),
      new THREE.MeshBasicMaterial({
        map: this.getBabylonRuneRingTexture(true),
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false
      })
    );
    lockRingA.rotation.set(Math.PI / 2 + 0.38, 0, 0);

    const lockRingB = new THREE.Mesh(
      new THREE.PlaneGeometry(3.8, 3.8),
      new THREE.MeshBasicMaterial({
        map: this.getBabylonRuneRingTexture(false),
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false
      })
    );
    lockRingB.rotation.set(Math.PI / 2 - 0.42, 0.5, 0);
    bindGrp.add(groundBindSeal, lockRingA, lockRingB);

    const coreFlash = this.spawnBabylonPortal(center.clone().add(new THREE.Vector3(0, 1.6, 0)), attacker.pos.clone().add(new THREE.Vector3(0, 2, 0)), 1.48, 2.0, { crimson: false });
    coreFlash.scale.setScalar(1.1);

    for (let c = 0; c < 4; c++) {
      const cy = -0.78 + c * 0.54;
      for (let li = 0; li < 12; li++) {
        const a = (li / 12) * Math.PI * 2;
        const link = new THREE.Mesh(
          new THREE.TorusGeometry(0.15, 0.048, 6, 10),
          (li + c) % 3 === 0 ? whiteHotChainMat : antiqueGoldChainMat
        );
        link.position.set(Math.cos(a) * 1.12, cy, Math.sin(a) * 1.12);
        link.rotation.y = -a + Math.PI / 2;
        link.rotation.x = li % 2 === 0 ? 0.3 : (Math.PI / 2 + 0.3);
        bindGrp.add(link);
      }
    }

    const anchorDirs = [
      [-5.4, 0.6, 0.0],
      [5.4, 0.6, 0.0],
      [-3.2, 5.2, -3.2],
      [3.2, 5.2, -3.2],
      [0.0, 6.2, 0.2]
    ];
    anchorDirs.forEach(([ax, ay, az], idx) => {
      const pPos = center.clone().add(new THREE.Vector3(ax, ay + 1.4, az));
      this.spawnBabylonPortal(pPos, center.clone().add(new THREE.Vector3(0, 1.5, 0)), 1.22, 2.0, { crimson: idx % 2 === 1 });
      const vec = new THREE.Vector3(ax, ay, az);
      const len = vec.length();
      const tether = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, len, 6), antiqueGoldChainMat);
      tether.position.copy(vec.clone().multiplyScalar(0.5));
      tether.lookAt(vec);
      tether.rotateX(Math.PI / 2);
      const tetherCore = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, len, 5), whiteHotChainMat);
      tetherCore.position.copy(tether.position);
      tetherCore.quaternion.copy(tether.quaternion);
      bindGrp.add(tether, tetherCore);
    });
    this.scene.add(bindGrp);
    this.effects.push({
      mesh: bindGrp,
      life: 2.0,
      maxLife: 2.0,
      update: (e, dt) => {
        if (target && target.hp > 0) bindGrp.position.copy(target.pos).add(new THREE.Vector3(0, 1.45, 0));
        groundBindSeal.rotation.z += dt * 2.5;
        lockRingA.rotation.z += dt * 5.2;
        lockRingB.rotation.z -= dt * 6.4;
      }
    });

    if (target && target.hp > 0 && attacker.pos.distanceTo(target.pos) <= (skill.range || 44)) {
      target.blocking = false;
      target.stunTimer = Math.max(target.stunTimer, 2.0);
      this.game.spawnDamagePopup(target.pos, '⛓️ ENKIDU TRÓI CHẶT!', '#f59e0b');

      for (let i = 0; i < 6; i++) {
        setTimeout(() => {
          if (attacker.hp <= 0 || target.hp <= 0) return;
          window.AnimeArena.sound.play('slash');
          const a = (i / 6) * Math.PI * 2;
          const pPos = target.pos.clone().add(new THREE.Vector3(Math.cos(a) * 5.6, 2.7, Math.sin(a) * 5.6));
          const hitPt = target.pos.clone().add(new THREE.Vector3(0, 1.6, 0));
          this.spawnBabylonPortal(pPos, hitPt, 1.05, 0.48, { crimson: true, skipEmbers: true });
          const spear = this.buildABANoblePhantasm(i + 1, true);
          spear.position.copy(pPos);
          spear.lookAt(hitPt);
          this.scene.add(spear);
          this.effects.push({
            mesh: spear,
            life: 0.14,
            maxLife: 0.14,
            update: (se) => { spear.position.lerpVectors(pPos, hitPt, 1 - se.life / se.maxLife); }
          });
          if (this.vfxPool) {
            const pierceDir = new THREE.Vector3().subVectors(hitPt, pPos).normalize();
            this.vfxPool.spawnHitSparks(hitPt, pierceDir, i % 2 === 0 ? '#dc2626' : '#f59e0b', 12, 1.05);
            this.vfxPool.spawnShockwaveRing(hitPt, i % 2 === 0 ? 0xdc2626 : 0xf59e0b, 3.8, 0.26, pierceDir);
          } else {
            this.spawnBurst(hitPt, '#f59e0b', 12);
          }
          this.applyDamage(attacker, target, (skill.damage / 6) * dmgScale, new THREE.Vector3(0, 1, 0), 0.4, i === 5);
        }, 180 + i * 115);
      }
    }
  }

  // 8. GILGAMESH ABA M1: SHOOT ANTIQUE-GOLD & CRIMSON-EDGED ENKIDU CHAINS FROM ORNATE BABYLONIAN RUNE PORTALS!
  doABAChainM1(attacker, target, skill, fwd, dmgScale) {
    attacker.comboStep = ((attacker.comboStep || 0) % 4) + 1;
    attacker.anim = 'attack';
    attacker.animTimer = 0.28;
    const step = attacker.comboStep;
    const isFinisher = step === 4;
    const isAwakened = (attacker.formIndex || 0) >= 1;

    window.AnimeArena.sound.play(isFinisher ? 'arise' : 'slash');
    this.spawnLimbTrail(attacker, {
      comboStep: step,
      color: isAwakened ? '#dc2626' : '#f59e0b',
      radius: isFinisher ? 2.55 : 1.9,
      duration: 0.15,
      isFinisher
    });
    if (isFinisher) {
      this.triggerHeavyAttackGroundVFX(attacker, isAwakened ? 0xdc2626 : 0xf59e0b, 1.08);
    }

    const right = new THREE.Vector3(fwd.z, 0, -fwd.x).normalize();
    const reach = (skill.range || 12.5) + (isFinisher ? 2.2 : 0);

    // Determine exact target aim point if enemy is within frontal cone, else straight forward
    let aimPoint = attacker.pos.clone().add(new THREE.Vector3(fwd.x * reach, 1.85, fwd.z * reach));
    let canHit = false;
    if (target && target.hp > 0) {
      const toTarget = new THREE.Vector3().subVectors(target.pos, attacker.pos);
      const dist = toTarget.length();
      const horiz = new THREE.Vector3(toTarget.x, 0, toTarget.z);
      const facingDot = horiz.length() > 0.01 ? horiz.normalize().dot(fwd) : 1;
      if (dist <= reach + 1.5 && (dist < 2.8 || facingDot > 0.25)) {
        canHit = true;
        aimPoint = target.pos.clone().add(new THREE.Vector3(0, 1.75, 0));
      }
    }

    // Spawn 1 spatial portal + chain on hits 1-3, or TWIN crossed portals + chains on Hit 4 Finisher!
    const portalConfigs = isFinisher
      ? [
          { side: -1.75, up: 2.35, back: -0.35 },
          { side: 1.75, up: 2.35, back: -0.35 }
        ]
      : step === 1
        ? [{ side: 1.65, up: 2.15, back: -0.25 }]
        : step === 2
          ? [{ side: -1.65, up: 2.05, back: -0.25 }]
          : [{ side: 0.45, up: 3.15, back: -0.45 }];

    const chainColor = isAwakened ? 0xeab308 : 0xd97706;
    const coreColor = isAwakened ? 0xdc2626 : 0xf59e0b;

    portalConfigs.forEach((cfg) => {
      const origin = attacker.pos.clone()
        .addScaledVector(right, cfg.side)
        .addScaledVector(fwd, cfg.back)
        .add(new THREE.Vector3(0, cfg.up, 0));

      const dirVec = new THREE.Vector3().subVectors(aimPoint, origin);
      const chainLen = Math.max(3.5, Math.min(reach + 1.5, dirVec.length() + 1.2));
      const chainDir = dirVec.clone().normalize();

      // Root container oriented from spatial portal straight toward aimPoint (+Z)
      const rootGrp = new THREE.Group();
      rootGrp.position.copy(origin);
      rootGrp.lookAt(aimPoint);

      // 1. Ornate Rune-Etched Deep-Gold Gate of Babylon Spatial Portal + Counter-Rotating Filigree Ring!
      const portalGrp = new THREE.Group();
      const portalDisc = new THREE.Mesh(
        new THREE.PlaneGeometry(2.35, 2.35),
        new THREE.MeshBasicMaterial({
          map: this.getABAPortalTexture(isAwakened),
          transparent: true,
          opacity: 0.98,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
          toneMapped: false
        })
      );
      const innerRuneRing = new THREE.Mesh(
        new THREE.PlaneGeometry(2.68, 2.68),
        new THREE.MeshBasicMaterial({
          map: this.getBabylonRuneRingTexture(isAwakened),
          transparent: true,
          opacity: 0.92,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
          toneMapped: false
        })
      );
      innerRuneRing.position.z = 0.04;
      portalGrp.add(portalDisc, innerRuneRing);
      rootGrp.add(portalGrp);

      // 2. 3D Interlocking Antique-Gold & Crimson-Edged Metallic Chain shooting out of the portal (+Z)!
      const chainGrp = new THREE.Group();
      const linkMat = new THREE.MeshStandardMaterial({
        color: chainColor,
        emissive: isAwakened ? 0xb91c1c : 0xb45309,
        emissiveIntensity: 0.72,
        metalness: 0.76,
        roughness: 0.18
      });
      const crimsonAccentMat = new THREE.MeshStandardMaterial({
        color: 0x991b1b,
        emissive: 0xdc2626,
        emissiveIntensity: 0.85,
        metalness: 0.65,
        roughness: 0.22
      });
      const tipMat = new THREE.MeshBasicMaterial({ color: isAwakened ? 0xfef08a : 0xfff7cc, toneMapped: false });

      const linkCount = Math.max(8, Math.floor(chainLen * 1.45));
      const spacing = (chainLen - 0.85) / linkCount;
      for (let i = 0; i < linkCount; i++) {
        const link = new THREE.Mesh(
          new THREE.TorusGeometry(0.19, 0.058, 6, 10),
          (isAwakened && i % 4 === 0) ? crimsonAccentMat : linkMat
        );
        link.position.z = 0.25 + i * spacing;
        link.scale.set(0.75, 1.38, 1.0);
        // Alternate 90-degree orientation so links visibly interlock like a real chain!
        link.rotation.y = Math.PI / 2;
        if (i % 2 === 1) link.rotation.z = Math.PI / 2;
        chainGrp.add(link);
      }
      // Razor-sharp Ornate Enkidu Spearhead Tip + Crimson Collar at front of chain!
      const spearTip = new THREE.Mesh(new THREE.ConeGeometry(0.26, 1.15, 4), tipMat);
      spearTip.rotation.x = Math.PI / 2;
      spearTip.position.z = chainLen;
      const tipCollar = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.055, 6, 12), crimsonAccentMat);
      tipCollar.position.z = chainLen - 0.52;
      chainGrp.add(spearTip, tipCollar);

      // Glowing golden-crimson energy streak core along chain path
      const streak = new THREE.Mesh(
        new THREE.CylinderGeometry(0.075, 0.055, chainLen, 6),
        new THREE.MeshBasicMaterial({
          color: coreColor,
          transparent: true,
          opacity: 0.72,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          toneMapped: false
        })
      );
      streak.rotation.x = Math.PI / 2;
      streak.position.z = chainLen * 0.5;
      chainGrp.add(streak);

      chainGrp.scale.set(1, 1, 0.05);
      rootGrp.add(chainGrp);
      this.scene.add(rootGrp);

      // Pooled Golden-Crimson Spark Bursts along the chain exit & midpoint!
      if (this.vfxPool) {
        this.vfxPool.spawnHitSparks(origin, chainDir, isAwakened ? '#dc2626' : '#f59e0b', 5, 0.72);
        const midPt = origin.clone().addScaledVector(chainDir, chainLen * 0.52);
        this.vfxPool.spawnHitSparks(midPt, chainDir, '#fbbf24', 5, 0.65);
      }

      this.effects.push({
        mesh: rootGrp,
        life: isFinisher ? 0.38 : 0.30,
        maxLife: isFinisher ? 0.38 : 0.30,
        update: (e, dt) => {
          const p = 1 - e.life / e.maxLife;
          // Portal pops open, counter-rotates rapidly, then closes
          const portalScale = p < 0.18 ? (p / 0.18) : (p > 0.78 ? Math.max(0.01, (1 - p) / 0.22) : 1.0);
          portalGrp.scale.setScalar(portalScale * (isFinisher ? 1.24 : 1.04));
          portalDisc.rotation.z += dt * 7.5;
          innerRuneRing.rotation.z -= dt * 11.0;

          // Chain shoots straight out in first 25%, holds pierce flash, then snaps cleanly back into portal!
          let ext;
          if (p < 0.24) ext = 0.08 + (p / 0.24) * 0.96;
          else if (p < 0.58) ext = 1.04;
          else ext = Math.max(0.02, 1.04 * (1 - (p - 0.58) / 0.42));
          chainGrp.scale.set(1, 1, ext);
        }
      });
    });

    // Apply Hit Damage + Deep Golden-Crimson Chain Impact Sparks + Energy Regen!
    if (canHit) {
      const dmg = skill.damage * (isFinisher ? 1.45 : 1.0) * dmgScale;
      const kb = fwd.clone().multiplyScalar(isFinisher ? 18 : 6.5);
      kb.y = isFinisher ? 7.0 : 1.8;
      this.applyDamage(attacker, target, dmg, kb, isFinisher ? 0.35 : 0.12, isFinisher);
      this.spawnBurst(aimPoint, isAwakened ? '#dc2626' : '#f59e0b', isFinisher ? 18 : 10);
      if (isFinisher) {
        this.spawnRingWave(aimPoint, isAwakened ? 0xdc2626 : 0xf59e0b, 8.2, 0.38);
        this.game.addShake(0.35);
      }
      attacker.energy = Math.min(attacker.maxEnergy, attacker.energy + 9);
    }
  }

  // --- SCULPTED ARTICULATED ROBLOX R6 SHADOW SOLDIERS (IGRIS, BERU, KNIGHT) ---
  buildShadowSoldierMesh(who) {
    const grp = new THREE.Group();
    const parts = { lLeg: null, rLeg: null, lArm: null, rArm: null, wings: [], plume: null };

    const obsidian = new THREE.MeshStandardMaterial({
      color: 0x090517, emissive: who === 'igris' ? 0x450a0a : 0x3b0764,
      emissiveIntensity: 0.72, metalness: 0.55, roughness: 0.28
    });
    const darkArmor = new THREE.MeshStandardMaterial({
      color: 0x110a24, emissive: who === 'beru' ? 0x0c4a6e : 0x4c1d95,
      emissiveIntensity: 0.62, metalness: 0.65, roughness: 0.24
    });
    const glowCyan = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const glowViolet = new THREE.MeshBasicMaterial({ color: 0xa855f7 });
    const glowCrimson = new THREE.MeshBasicMaterial({ color: 0xe11d48 });
    const accentGlow = who === 'igris' ? glowCrimson : (who === 'beru' ? glowCyan : glowViolet);

    // Shadow aura portal disc under feet
    const footRing = new THREE.Mesh(
      new THREE.RingGeometry(0.68, 1.05, 24),
      new THREE.MeshBasicMaterial({
        color: who === 'igris' ? 0xdc2626 : (who === 'beru' ? 0x38bdf8 : 0x8b5cf6),
        transparent: true, opacity: 0.78, side: THREE.DoubleSide, depthWrite: false
      })
    );
    footRing.rotation.x = -Math.PI / 2;
    footRing.position.y = 0.05;
    grp.add(footRing);

    const rig = new THREE.Group();
    rig.scale.setScalar(who === 'igris' ? 1.16 : (who === 'beru' ? 1.10 : 1.04));
    grp.add(rig);

    const hips = new THREE.Group();
    hips.position.y = 1.06;
    rig.add(hips);
    const torso = new THREE.Group();
    hips.add(torso);

    // Flush R6 legs (animated stride!)
    const makeLeg = (sx) => {
      const lg = new THREE.Group(); lg.position.set(sx, 0, 0);
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.46, 1.06, 0.46), obsidian);
      m.position.y = -0.53; m.castShadow = true;
      lg.add(m);
      const shin = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.10, 0.48), accentGlow);
      shin.position.y = -0.78;
      lg.add(shin);
      hips.add(lg);
      return lg;
    };
    parts.lLeg = makeLeg(-0.25);
    parts.rLeg = makeLeg(0.25);

    // Flush R6 Torso
    const chest = new THREE.Mesh(new THREE.BoxGeometry(0.98, 1.04, 0.50), darkArmor);
    chest.position.y = 0.52; chest.castShadow = true;
    torso.add(chest);

    const makeArm = (sx) => {
      const ag = new THREE.Group(); ag.position.set(sx, 0.96, 0);
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.44, 1.02, 0.44), obsidian);
      m.position.y = -0.49; m.castShadow = true;
      ag.add(m);
      torso.add(ag);
      return ag;
    };
    parts.lArm = makeArm(-0.72);
    parts.rArm = makeArm(0.72);

    const head = new THREE.Group();
    head.position.set(0, 1.08, 0);
    torso.add(head);

    if (who === 'igris') {
      // BLOOD-RED COMMANDER IGRIS: Armored Knight + Glowing Crimson Seams + Pauldrons + Billowing Plume + Greatsword!
      [-0.26, 0.26].forEach((tx) => {
        const seam = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.88, 0.52), glowCrimson);
        seam.position.set(tx, 0.52, 0); torso.add(seam);
      });
      const chestCore = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.26, 0.53), glowCrimson);
      chestCore.position.set(0, 0.64, 0); chestCore.rotation.z = Math.PI / 4; torso.add(chestCore);

      // Swept armored shoulder pauldrons
      [-1, 1].forEach((s) => {
        const armGrp = s < 0 ? parts.lArm : parts.rArm;
        const p = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.64, 5), darkArmor);
        p.position.set(s * 0.16, 0.08, 0); p.rotation.z = -s * 0.72;
        armGrp.add(p);
        const rim = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.07, 0.48), glowCrimson);
        rim.position.y = -0.02; armGrp.add(rim);
      });

      // Tattered shadow cape sweeping behind
      const cape = new THREE.Mesh(new THREE.BoxGeometry(0.96, 1.68, 0.08), obsidian);
      cape.position.set(0, 0.02, -0.34); cape.rotation.x = 0.22; torso.add(cape);

      // Sculpted dark knight helm + crimson visor crest + eyes
      const helmBase = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.66, 0.66), obsidian);
      helmBase.position.y = 0.33; head.add(helmBase);
      const crest = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.68, 4), darkArmor);
      crest.position.set(0, 0.78, -0.04); crest.rotation.x = -0.18; head.add(crest);
      [-1, 1].forEach((s) => {
        const horn = new THREE.Mesh(new THREE.ConeGeometry(0.10, 0.56, 4), darkArmor);
        horn.position.set(s * 0.34, 0.58, 0.04); horn.rotation.z = -s * 0.52; head.add(horn);
        const eye = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.055, 0.05), glowCrimson);
        eye.position.set(s * 0.16, 0.34, 0.34); eye.rotation.z = -s * 0.18; head.add(eye);
      });

      // Iconic multi-segment billowing blood-red helmet plume!
      const plumeGrp = new THREE.Group();
      plumeGrp.position.set(0, 0.90, -0.16);
      for (let i = 0; i < 4; i++) {
        const seg = new THREE.Mesh(new THREE.ConeGeometry(0.22 - i * 0.032, 0.78, 5), glowCrimson);
        seg.position.set(0, -i * 0.18, -0.20 - i * 0.32);
        seg.rotation.x = -1.25 - i * 0.12;
        plumeGrp.add(seg);
      }
      head.add(plumeGrp);
      parts.plume = plumeGrp;

      // Demon King's Longsword / Crimson-Violet Greatsword in right hand!
      const sw = new THREE.Group();
      sw.add(new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.62, 6), obsidian));
      const guard = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.14, 0.16), glowCrimson);
      guard.position.y = 0.32; sw.add(guard);
      const blade = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 2.75, 0.07),
        new THREE.MeshStandardMaterial({ color: 0xa855f7, emissive: 0xdc2626, emissiveIntensity: 0.95, metalness: 0.78, roughness: 0.18 })
      );
      blade.position.y = 1.72; sw.add(blade);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.56, 4), glowCrimson);
      tip.scale.set(1.0, 1.0, 0.35); tip.position.y = 3.36; sw.add(tip);
      sw.rotation.x = Math.PI * 0.46;
      sw.position.set(0, -0.96, 0.25);
      parts.rArm.add(sw);
    } else if (who === 'beru') {
      // ANT KING BERU: Sleek Shadow Insect King + Glowing Cyan Ribs + Mandibles + Flapping Wings + Razor Claws!
      [0.30, 0.52, 0.74].forEach((ry) => {
        const rib = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.08, 0.54), glowCyan);
        rib.position.y = ry; torso.add(rib);
      });
      // Royal jagged insect neck ruff
      for (let k = -2; k <= 2; k++) {
        const sp = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.44, 4), darkArmor);
        sp.position.set(k * 0.22, 1.12, -0.18); sp.rotation.x = -0.55; torso.add(sp);
      }
      // Sculpted Ant King head + curved mandibles + sweeping antennae + cyan eyes
      const aHead = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.80, 6), obsidian);
      aHead.position.set(0, 0.38, 0.08); aHead.rotation.x = Math.PI * 0.22; head.add(aHead);
      [-1, 1].forEach((s) => {
        const mand = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.46, 4), glowCyan);
        mand.position.set(s * 0.20, 0.14, 0.34); mand.rotation.x = 1.15; mand.rotation.z = s * 0.55; head.add(mand);
        const ant = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.72, 4), darkArmor);
        ant.position.set(s * 0.24, 0.78, -0.10); ant.rotation.x = -0.65; ant.rotation.z = -s * 0.42; head.add(ant);
        const eye = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.08, 0.06), glowCyan);
        eye.position.set(s * 0.17, 0.36, 0.34); eye.rotation.z = -s * 0.26; head.add(eye);
      });
      // Double pair of translucent glowing cyan-violet insect wings (animated flap!)
      const wingMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8, transparent: true, opacity: 0.58, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
      });
      [-1, 1].forEach((s) => {
        const wUpper = new THREE.Group(); wUpper.position.set(s * 0.24, 0.84, -0.26);
        const pU = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 0.62), wingMat);
        pU.position.set(s * 0.82, 0.18, -0.10); pU.rotation.z = s * 0.28; wUpper.add(pU);
        torso.add(wUpper); parts.wings.push({ grp: wUpper, side: s, phase: 0 });

        const wLower = new THREE.Group(); wLower.position.set(s * 0.22, 0.54, -0.28);
        const pL = new THREE.Mesh(new THREE.PlaneGeometry(1.30, 0.46), wingMat);
        pL.position.set(s * 0.62, -0.05, -0.08); pL.rotation.z = -s * 0.14; wLower.add(pL);
        torso.add(wLower); parts.wings.push({ grp: wLower, side: s, phase: 0.6 });
      });
      // Twin curved razor claws
      [parts.lArm, parts.rArm].forEach((armGrp) => {
        [-0.12, 0, 0.12].forEach((cx) => {
          const claw = new THREE.Mesh(new THREE.ConeGeometry(0.065, 1.02, 4), glowCyan);
          claw.rotation.x = Math.PI * 0.55;
          claw.position.set(cx, -0.98, 0.38);
          armGrp.add(claw);
        });
      });
    } else if (who === 'tank') {
      // SHADOW BEAR TANK: Massive hunched obsidian grizzly with glowing violet claws, eyes & armored shoulders!
      rig.scale.setScalar(1.42);
      const glowFur = new THREE.MeshBasicMaterial({ color: 0xa855f7 });
      chest.scale.set(1.38, 1.18, 1.38);
      const hump = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.44, 0.80), obsidian);
      hump.position.set(0, 1.02, -0.06); torso.add(hump);
      const snout = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.34, 0.56), darkArmor);
      snout.position.set(0, 0.24, 0.46); head.add(snout);
      const bearHead = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.64, 0.72), obsidian);
      bearHead.position.y = 0.32; head.add(bearHead);
      [-1, 1].forEach((s) => {
        const ear = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 0.14), darkArmor);
        ear.position.set(s * 0.32, 0.68, -0.02); head.add(ear);
        const eye = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.07, 0.05), glowFur);
        eye.position.set(s * 0.18, 0.36, 0.38); head.add(eye);
      });
      [parts.lArm, parts.rArm].forEach((armGrp) => {
        armGrp.scale.set(1.22, 1.08, 1.22);
        [-0.12, 0, 0.12].forEach((cx) => {
          const claw = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.56, 4), glowFur);
          claw.rotation.x = Math.PI * 0.55; claw.position.set(cx, -0.96, 0.30); armGrp.add(claw);
        });
      });
      footRing.material.color.setHex(0x9333ea);
    } else if (who === 'mage') {
      // SHADOW MAGE: Hooded dark robe + glowing cyan-violet floating orb staff (shoots blockable fireballs!)
      const mageGlow = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
      const robe = new THREE.Mesh(new THREE.ConeGeometry(0.78, 1.56, 6), obsidian);
      robe.position.y = -0.30; torso.add(robe);
      const hood = new THREE.Mesh(new THREE.ConeGeometry(0.56, 0.92, 6), darkArmor);
      hood.position.set(0, 0.44, -0.05); hood.rotation.x = -0.15; head.add(hood);
      [-1, 1].forEach((s) => {
        const eye = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.07, 0.05), mageGlow);
        eye.position.set(s * 0.14, 0.30, 0.30); head.add(eye);
      });
      const staff = new THREE.Group();
      staff.add(new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 2.35, 6), darkArmor));
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), mageGlow);
      orb.position.y = 1.28; staff.add(orb);
      staff.position.set(0.10, -0.42, 0.32);
      parts.rArm.add(staff);
      footRing.material.color.setHex(0x38bdf8);
    } else if (who === 'healer') {
      // SHADOW HEALER: Floating emerald-cyan support mage spirit following Jin-Woo & healing HP/s!
      const healGlow = new THREE.MeshBasicMaterial({ color: 0x4ade80 });
      const mantle = new THREE.Mesh(new THREE.ConeGeometry(0.72, 1.48, 6), obsidian);
      mantle.position.y = -0.26; torso.add(mantle);
      const halo = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.055, 8, 20), healGlow);
      halo.position.set(0, 0.95, -0.05); halo.rotation.x = Math.PI / 2; head.add(halo);
      [-1, 1].forEach((s) => {
        const eye = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.07, 0.05), healGlow);
        eye.position.set(s * 0.14, 0.30, 0.30); head.add(eye);
      });
      const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.24), healGlow);
      orb.position.set(0, -0.60, 0.38); parts.rArm.add(orb);
      footRing.material.color.setHex(0x4ade80);
    } else {
      // ARMORED SHADOW KNIGHT: Horned Helm + Kite Shield + Violet Greatsword!
      const chestV = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.10, 0.52), glowViolet);
      chestV.position.set(0, 0.62, 0); torso.add(chestV);
      const helm = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.64, 0.62), obsidian);
      helm.position.y = 0.32; head.add(helm);
      [-1, 1].forEach((s) => {
        const horn = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.54, 4), darkArmor);
        horn.position.set(s * 0.32, 0.66, 0); horn.rotation.z = -s * 0.45; head.add(horn);
        const eye = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.06, 0.05), glowCyan);
        eye.position.set(s * 0.15, 0.34, 0.32); head.add(eye);
      });
      // Shadow kite shield on left arm
      const shield = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.24, 0.88), darkArmor);
      shield.position.set(-0.30, -0.58, 0.18); parts.lArm.add(shield);
      const sTrim = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.90, 0.10), glowViolet);
      sTrim.position.set(-0.30, -0.58, 0.18); parts.lArm.add(sTrim);
      // Violet greatsword on right arm
      const sw = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.35, 0.08), glowViolet);
      sw.rotation.x = Math.PI * 0.46; sw.position.set(0, -0.92, 0.56);
      parts.rArm.add(sw);
    }

    return { grp, parts };
  }

  // --- SUNG JIN-WOO [F]: SUMMON NAMED SHADOW COMMANDERS (IGRIS & BERU!) ---
  summonNamedShadow(attacker, target, step) {
    window.AnimeArena.sound.play('arise');
    this.spawnRingWave(attacker.pos.clone().add(new THREE.Vector3(0, 0.25, 0)), 0x7c3aed, 18, 0.85);
    this.game.addShake(0.65);

    const spawnOne = (who, sideOffset) => {
      const built = this.buildShadowSoldierMesh(who);
      const grp = built.grp;
      const sx = attacker.pos.x + Math.sin(attacker.yaw + sideOffset) * 4.4;
      const sz = attacker.pos.z + Math.cos(attacker.yaw + sideOffset) * 4.4;
      grp.position.set(sx, -2.4, sz); // rises smoothly out of the shadow portal!
      this.scene.add(grp);
      const fxCol = who === 'igris' ? '#dc2626' : (who === 'beru' ? '#38bdf8' : '#a855f7');
      this.spawnRingWave(new THREE.Vector3(sx, 0.16, sz), who === 'igris' ? 0xdc2626 : 0x38bdf8, 6.5, 0.65);
      this.spawnBurst(new THREE.Vector3(sx, 1.5, sz), fxCol, 22);

      this.summons.push({
        mesh: grp,
        who,
        parts: built.parts,
        spawnRise: 1.0,
        swingTimer: 0,
        owner: attacker,
        target,
        speed: who === 'beru' ? 23.5 : 19.5,
        damage: who === 'beru' ? 88 : 98,
        hitCooldown: 0,
        hitsLeft: 4,
        life: 14,
        color: fxCol
      });
    };

    const mod = step % 3;
    if (mod === 1) {
      this.game.showSkillBanner('"TRỖI DẬY!" — HUYẾT HỒNG KỴ SĨ IGRIS!', '#dc2626');
      spawnOne('igris', 0.4);
    } else if (mod === 2) {
      this.game.showSkillBanner('"TRỖI DẬY!" — KIẾN VƯƠNG BERU!', '#38bdf8');
      spawnOne('beru', -0.4);
    } else {
      this.game.showSkillBanner('"TRỖI DẬY!" — SONG TƯỚNG IGRIS & BERU!', '#a855f7');
      spawnOne('igris', -0.65);
      spawnOne('beru', 0.65);
    }
  }

  // --- GOKU: INSTANT KAMEHAMEHA / INSTANT 10x KAMEHAMEHA ---
  doInstantKamehameha(attacker, target, skill, dmgScale) {
    this.spawnBurst(attacker.pos.clone().add(new THREE.Vector3(0, 1.6, 0)), skill.color, 20);
    if (target && target.hp > 0) {
      // Teleport directly in front of opponent at point-blank range!
      const fx = target.pos.x + Math.sin(target.yaw) * 5.2;
      const fz = target.pos.z + Math.cos(target.yaw) * 5.2;
      attacker.pos.set(fx, target.pos.y, fz);
      attacker.yaw = Math.atan2(target.pos.x - attacker.pos.x, target.pos.z - attacker.pos.z);
    }
    this.spawnBurst(attacker.pos.clone().add(new THREE.Vector3(0, 1.6, 0)), skill.color, 24);
    const fwd = new THREE.Vector3(Math.sin(attacker.yaw), 0, Math.cos(attacker.yaw)).normalize();
    attacker.anim = 'cast_beam';
    attacker.animTimer = 0.85;
    window.AnimeArena.sound.play('beam');
    this.spawnBeam(attacker, target, fwd, skill.color, 0xffffff, skill.range, 1.65, skill.damage * dmgScale, 0.88);
    this.game.addShake(0.6);
  }

  // --- GOKU: METEOR COMBINATION / RAPID MOVEMENT ASSAULT ---
  doMeteorCombination(attacker, target, skill, dmgScale) {
    if (target && target.hp > 0) {
      const bx = target.pos.x - Math.sin(target.yaw) * 2.8;
      const bz = target.pos.z - Math.cos(target.yaw) * 2.8;
      attacker.pos.set(bx, target.pos.y, bz);
      attacker.yaw = Math.atan2(target.pos.x - attacker.pos.x, target.pos.z - attacker.pos.z);
    }
    const fwd = new THREE.Vector3(Math.sin(attacker.yaw), 0, Math.cos(attacker.yaw)).normalize();
    attacker.anim = 'attack';
    attacker.animTimer = 0.72;
    for (let i = 0; i < 4; i++) {
      setTimeout(() => {
        if (attacker.hp <= 0) return;
        const isFinalBlast = i === 3;
        window.AnimeArena.sound.play(isFinalBlast ? 'explosion' : 'hit');
        this.spawnBurst(attacker.pos.clone().add(new THREE.Vector3(fwd.x * 2, 1.6, fwd.z * 2)), skill.color, isFinalBlast ? 26 : 12);
        if (target && target.hp > 0 && attacker.pos.distanceTo(target.pos) < 8.5) {
          const kb = fwd.clone().multiplyScalar(isFinalBlast ? 24 : 5).setY(isFinalBlast ? 9 : 2);
          this.applyDamage(attacker, target, (skill.damage / 4) * dmgScale, kb, isFinalBlast ? 0.6 : 0.2, isFinalBlast);
        }
      }, i * 110);
    }
  }

  // --- NARUTO KCM2: KURAMA AVATAR (GOLDEN CHAKRA NINE-TAILS HEAD LUNGE!) ---
  spawnKuramaAvatar(attacker, target, fwd, skill, dmgScale) {
    const fox = new THREE.Group();
    const chakraGold = new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.65 });
    const headMesh = new THREE.Mesh(new THREE.ConeGeometry(2.6, 5.2, 6), chakraGold);
    headMesh.rotation.x = Math.PI / 2;
    fox.add(headMesh);
    [-1.4, 1.4].forEach((ex) => {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.75, 2.8, 4), chakraGold);
      ear.position.set(ex, 1.9, -1.2);
      ear.rotation.z = ex < 0 ? 0.35 : -0.35;
      fox.add(ear);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
      eye.position.set(ex * 0.55, 0.5, 0.8);
      fox.add(eye);
    });
    fox.position.copy(attacker.pos).add(new THREE.Vector3(fwd.x * 2.5, 2.4, fwd.z * 2.5));
    fox.rotation.y = attacker.yaw;
    this.scene.add(fox);

    this.projectiles.push({
      mesh: fox,
      owner: attacker,
      target,
      vel: fwd.clone().multiplyScalar(36),
      homing: 2.6,
      radius: 3.6,
      damage: skill.damage * dmgScale,
      color: '#facc15',
      life: 1.7,
      kbForce: 26,
      giantExplosion: 10
    });
  }

  // --- GILGAMESH: ENKIDU CHAINS OF HEAVEN (GOLDEN BINDING COILS!) ---
  doEnkiduBind(attacker, target, skill, dmgScale) {
    attacker.anim = 'skill';
    attacker.animTimer = 0.65;
    const center = target ? target.pos.clone() : attacker.pos.clone().add(new THREE.Vector3(Math.sin(attacker.yaw) * 14, 0, Math.cos(attacker.yaw) * 14));

    // Visual Golden Chains wrapping around target!
    const chainGrp = new THREE.Group();
    chainGrp.position.copy(center).add(new THREE.Vector3(0, 1.5, 0));
    const goldMat = new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.92 });
    for (let i = 0; i < 4; i++) {
      const coil = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.12, 8, 22), goldMat);
      coil.rotation.set(i * 0.65, i * 0.8, i * 0.5);
      chainGrp.add(coil);
    }
    this.scene.add(chainGrp);
    this.effects.push({
      mesh: chainGrp,
      life: 1.6,
      maxLife: 1.6,
      update: (e, dt) => {
        if (target) chainGrp.position.copy(target.pos).add(new THREE.Vector3(0, 1.4, 0));
        chainGrp.rotation.y += dt * 3.5;
      }
    });

    if (target && target.hp > 0 && attacker.pos.distanceTo(target.pos) <= skill.range) {
      const pull = new THREE.Vector3().subVectors(attacker.pos, target.pos).setY(0);
      if (pull.length() > 5) {
        pull.normalize();
        target.vel.x = pull.x * 18;
        target.vel.z = pull.z * 18;
      }
      this.applyDamage(attacker, target, skill.damage * dmgScale, new THREE.Vector3(0, 2, 0), 1.6, true);
      this.game.spawnDamagePopup(target.pos, '⛓️ BỊ TRÓI ENKIDU!', '#fde047');
    }
  }

  // --- GILGAMESH: SHA NAQBA IMURU (CLAIRVOYANCE EVASION + +35% DAMAGE BUFF!) ---
  doShaNaqbaImuru(attacker, target, skill, dmgScale) {
    attacker.invulnerable = 3.5;
    attacker.buffTimer = 8.0;
    this.spawnRingWave(attacker.pos.clone().add(new THREE.Vector3(0, 0.2, 0)), 0xfde047, 14, 0.7);
    this.game.spawnDamagePopup(attacker.pos, '👁️ THẤU THỊ +35% ATK!', '#fde047');

    // Golden target halo over opponent showing clairvoyant prediction
    if (target && target.hp > 0) {
      const mark = new THREE.Mesh(
        new THREE.RingGeometry(1.4, 1.7, 24),
        new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.9, side: THREE.DoubleSide })
      );
      mark.rotation.x = -Math.PI / 2;
      this.scene.add(mark);
      this.effects.push({
        mesh: mark,
        life: 4.5,
        maxLife: 4.5,
        update: (e, dt) => {
          mark.position.set(target.pos.x, target.pos.y + 0.14, target.pos.z);
          mark.rotation.z += dt * 4;
        }
      });
      if (attacker.pos.distanceTo(target.pos) <= 14) {
        const push = new THREE.Vector3().subVectors(target.pos, attacker.pos).setY(0).normalize();
        this.applyDamage(attacker, target, skill.damage * dmgScale, push.multiplyScalar(16).setY(5), 0.4, false);
      }
    }
  }

  // --- SUNG JIN-WOO ULTIMATE: ARISE! SHADOW ARMY ---
  spawnShadowArmy(attacker, target, totalDamage) {
    this.spawnRingWave(attacker.pos.clone().add(new THREE.Vector3(0, 0.2, 0)), 0x7c3aed, 20, 0.9);
    const lineup = [
      { who: 'beru',   angle: -0.78, color: '#38bdf8', ring: 0x38bdf8, speed: 22.5 },
      { who: 'igris',  angle:  0.0,  color: '#dc2626', ring: 0xdc2626, speed: 19.5 },
      { who: 'knight', angle:  0.78, color: '#a855f7', ring: 0x8b5cf6, speed: 18.0 }
    ];
    lineup.forEach((entry, idx) => {
      const built = this.buildShadowSoldierMesh(entry.who);
      const knight = built.grp;
      const spawnX = attacker.pos.x + Math.sin(attacker.yaw + entry.angle) * 4.8;
      const spawnZ = attacker.pos.z + Math.cos(attacker.yaw + entry.angle) * 4.8;
      knight.position.set(spawnX, -2.6, spawnZ);
      this.scene.add(knight);
      this.spawnRingWave(new THREE.Vector3(spawnX, 0.16, spawnZ), entry.ring, 6.2, 0.65);
      this.spawnBurst(new THREE.Vector3(spawnX, 1.4, spawnZ), entry.color, 18);

      this.summons.push({
        mesh: knight,
        who: entry.who,
        parts: built.parts,
        spawnRise: 1.0,
        swingTimer: 0,
        owner: attacker,
        target,
        speed: entry.speed + idx * 0.4,
        damage: totalDamage / 3,
        hitCooldown: 0,
        hitsLeft: 2,
        life: 9.5,
        color: entry.color
      });
    });
  }

  // =========================================================================
  // ABA WIKI SUNG JIN-WOO FULL 7-STAGE SKILL HANDLERS
  // =========================================================================
  enforceSummonCap(maxCount = 22) {
    while (this.summons.length > maxCount) {
      const oldest = this.summons.shift();
      this.disposeObj(oldest.mesh);
    }
  }

  spawnSingleShadowSoldier(attacker, target, who, angleOffset, dist, opts = {}) {
    const built = this.buildShadowSoldierMesh(who);
    const grp = built.grp;
    const sx = attacker.pos.x + Math.sin(attacker.yaw + angleOffset) * dist;
    const sz = attacker.pos.z + Math.cos(attacker.yaw + angleOffset) * dist;
    grp.position.set(sx, -2.4, sz);
    this.scene.add(grp);
    const colMap = { igris: '#dc2626', beru: '#38bdf8', tank: '#9333ea', mage: '#38bdf8', healer: '#4ade80', knight: '#a855f7' };
    const hexMap = { igris: 0xdc2626, beru: 0x38bdf8, tank: 0x9333ea, mage: 0x38bdf8, healer: 0x4ade80, knight: 0x8b5cf6 };
    const fxCol = colMap[who] || '#a855f7';
    if (!opts.quiet) {
      this.spawnRingWave(new THREE.Vector3(sx, 0.16, sz), hexMap[who] || 0x8b5cf6, who === 'tank' ? 7.8 : 5.2, 0.55);
      this.spawnBurst(new THREE.Vector3(sx, 1.4, sz), fxCol, 12);
    }
    this.summons.push({
      mesh: grp,
      who,
      parts: built.parts,
      spawnRise: 1.0,
      swingTimer: 0,
      owner: attacker,
      target,
      speed: opts.speed || (who === 'beru' ? 25 : (who === 'tank' ? 22 : (who === 'healer' ? 18 : 17))),
      damage: opts.damage || 60,
      hitCooldown: 0,
      healTimer: 0.4,
      hitsLeft: opts.hitsLeft || (who === 'mage' ? 4 : (who === 'healer' ? 99 : 3)),
      life: opts.life || 11,
      color: fxCol,
      heavyKB: !!opts.heavyKB
    });
    this.enforceSummonCap(22);
  }

  // Cached procedural texture for Sung Jin-Woo's 3-layer Deep-Violet Spatial Rift Slash
  _getSpatialSlashTexture() {
    if (this._sjSpatialTex) return this._sjSpatialTex;
    const c = document.createElement('canvas');
    c.width = 256; c.height = 128;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 256, 128);
    const img = ctx.createImageData(256, 128);
    const d = img.data;
    for (let y = 0; y < 128; y++) {
      const v = y / 127; // 0 = inner trailing edge, 1 = outer razor cutting edge
      const coreBand = Math.exp(-Math.pow((v - 0.84) / 0.10, 2));
      const bodyBand = Math.pow(Math.sin(Math.min(1, v) * Math.PI), 0.65) * (0.25 + 0.75 * v);
      for (let x = 0; x < 256; x++) {
        const u = x / 255; // 0..1 across crescent arc tips
        const arcEnv = Math.pow(Math.sin(u * Math.PI), 0.58);
        // Subtle jagged spatial void streaks along arc
        const ripple = 0.82 + 0.18 * Math.sin(u * 38 + v * 14) * Math.cos(u * 21 - v * 9);
        const alpha = Math.min(1, (bodyBand * 0.84 + coreBand * 0.78) * arcEnv * ripple);
        const hot = Math.min(1, 0.62 + coreBand * 0.38);
        const idx = (y * 256 + x) * 4;
        d[idx] = Math.round(255 * hot);
        d[idx + 1] = Math.round(255 * (0.45 + coreBand * 0.55));
        d[idx + 2] = 255;
        d[idx + 3] = Math.round(alpha * 255);
      }
    }
    ctx.putImageData(img, 0, 0);
    // Paint crisp white-lavender razor edge & subtle void crack lines
    ctx.strokeStyle = 'rgba(233, 213, 255, 0.92)';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(14, 108);
    ctx.quadraticCurveTo(128, 100, 242, 108);
    ctx.stroke();
    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    this._sjSpatialTex = tex;
    return tex;
  }

  // Cached unit curved tapered crescent geometry for Jin-Woo's Spatial Slash (zero per-swing allocation)
  _getSpatialSlashGeometry() {
    if (this._sjSpatialGeo) return this._sjSpatialGeo;
    const segs = 24;
    const arcSpan = Math.PI * 0.96;
    const halfArc = arcSpan * 0.5;
    const positions = new Float32Array((segs + 1) * 2 * 3);
    const uvs = new Float32Array((segs + 1) * 2 * 2);
    const indices = [];
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const theta = -halfArc + t * arcSpan;
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);
      const rOut = 1.0;
      const thickness = 0.035 + Math.pow(Math.sin(t * Math.PI), 0.78) * 0.46;
      const rIn = Math.max(0.28, rOut - thickness);
      const yCurve = Math.sin(t * Math.PI) * 0.06;

      const vIdx = i * 2;
      positions[vIdx * 3] = sinT * rIn;
      positions[vIdx * 3 + 1] = 0;
      positions[vIdx * 3 + 2] = cosT * rIn;
      uvs[vIdx * 2] = t;
      uvs[vIdx * 2 + 1] = 0;

      positions[(vIdx + 1) * 3] = sinT * rOut;
      positions[(vIdx + 1) * 3 + 1] = yCurve;
      positions[(vIdx + 1) * 3 + 2] = cosT * rOut;
      uvs[(vIdx + 1) * 2] = t;
      uvs[(vIdx + 1) * 2 + 1] = 1;

      if (i < segs) {
        const a = vIdx, b = vIdx + 1, c = vIdx + 2, d = vIdx + 3;
        indices.push(a, b, c, b, d, c);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    geo.userData._shared = true;
    this._sjSpatialGeo = geo;
    return geo;
  }

  // Spawn a 3-Layer Deep-Violet Spatial Rift Crescent tearing across full ~12u reach + floating crack shards!
  spawnSpatialRiftArc(origin, yaw, fwd, reach, opts = {}) {
    const slashGeo = this._getSpatialSlashGeometry();
    const slashTex = this._getSpatialSlashTexture();
    const formIdx = opts.formIdx || 0;
    const isFinisher = !!opts.isFinisher;
    const tiltZ = opts.tiltZ !== undefined ? opts.tiltZ : 0.45;
    const tiltX = opts.tiltX !== undefined ? opts.tiltX : 0.08;
    const mirror = opts.mirror ? -1 : 1;
    const baseWidth = opts.width || (isFinisher ? 5.6 : 4.4);
    const duration = opts.duration || (isFinisher ? 0.36 : 0.28);

    const riftGrp = new THREE.Group();
    riftGrp.position.copy(origin);
    riftGrp.rotation.set(tiltX, yaw, tiltZ, 'YXZ');

    // Layer 1: Outer Deep Abyssal Indigo-Black Void Edge (#16052c)
    const voidMat = new THREE.MeshBasicMaterial({
      color: 0x16052c,
      transparent: true,
      opacity: 0.94,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const voidMesh = new THREE.Mesh(slashGeo, voidMat);
    voidMesh.scale.set(mirror * baseWidth * 1.12, 1.0, baseWidth * 0.72);
    voidMesh.position.y = -0.04;

    // Layer 2: Rich Saturated Deep Royal Violet-Purple Body (#6b21a8 / #7e22ce / #9333ea)
    const violetHex = formIdx >= 2 ? 0x9333ea : (formIdx === 1 ? 0x7e22ce : 0x6b21a8);
    const violetMat = new THREE.MeshBasicMaterial({
      map: slashTex,
      color: new THREE.Color(violetHex).multiplyScalar(1.55),
      transparent: true,
      opacity: 0.98,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false
    });
    const violetMesh = new THREE.Mesh(slashGeo, violetMat);
    violetMesh.scale.set(mirror * baseWidth, 1.0, baseWidth * 0.65);

    // Layer 3: Razor-Sharp Luminous Neon-Lavender Inner Cutting Core (#e9d5ff / #c084fc)
    const coreMat = new THREE.MeshBasicMaterial({
      map: slashTex,
      color: new THREE.Color(formIdx >= 2 ? 0xf5d0fe : 0xe9d5ff).multiplyScalar(1.7),
      transparent: true,
      opacity: 0.98,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false
    });
    const coreMesh = new THREE.Mesh(slashGeo, coreMat);
    coreMesh.scale.set(mirror * baseWidth * 0.92, 1.0, baseWidth * 0.56);
    coreMesh.position.set(0, 0.03, 0.24);

    riftGrp.add(voidMesh, violetMesh, coreMesh);
    this.scene.add(riftGrp);

    // Tear forward across the full ~12u extended spatial reach!
    const travelDist = Math.max(6.0, reach - 1.4);
    const startPos = origin.clone();
    this.effects.push({
      mesh: riftGrp,
      life: duration,
      maxLife: duration,
      update: (e, dt) => {
        const p = 1 - e.life / e.maxLife;
        const ease = 1 - Math.pow(1 - p, 2.35);
        riftGrp.position.copy(startPos).addScaledVector(fwd, travelDist * ease);
        const expand = 0.72 + ease * (isFinisher ? 0.68 : 0.52);
        riftGrp.scale.set(expand, 1.0, 0.85 + ease * 0.45);
        const fade = p < 0.2 ? 1.0 : Math.pow(1 - (p - 0.2) / 0.8, 1.35);
        voidMat.opacity = 0.94 * fade;
        violetMat.opacity = 0.98 * fade;
        coreMat.opacity = 0.98 * fade;
      }
    });

    // Floating Dark-Violet Spatial Crack Shards lingering along the ~12u slash line!
    if (!this._sjShardGeo) {
      this._sjShardGeo = new THREE.OctahedronGeometry(0.24, 0);
      this._sjShardGeo.scale(0.26, 3.2, 0.22);
      this._sjShardGeo.userData._shared = true;
    }
    const shardCount = opts.shardCount || (isFinisher ? 10 : 7);
    const shardGrp = new THREE.Group();
    const shards = [];
    const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
    const darkShardMat = new THREE.MeshBasicMaterial({
      color: 0x140426,
      transparent: true,
      opacity: 0.95,
      depthWrite: false
    });
    const glowShardMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(formIdx >= 2 ? 0xc084fc : 0x9333ea).multiplyScalar(1.6),
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false
    });

    for (let i = 0; i < shardCount; i++) {
      const frac = (i + 0.5) / shardCount;
      const distOut = 2.0 + frac * (reach - 1.6);
      const lat = ((i % 2 === 0 ? 1 : -1) * (0.4 + Math.sin(frac * Math.PI) * 2.4)) * mirror;
      const vert = Math.sin(tiltZ) * lat * 0.65 + (Math.random() - 0.5) * 0.7;

      const pair = new THREE.Group();
      const sDark = new THREE.Mesh(this._sjShardGeo, darkShardMat);
      const sGlow = new THREE.Mesh(this._sjShardGeo, glowShardMat);
      sGlow.scale.set(1.55, 1.12, 1.55);
      pair.add(sGlow, sDark);
      pair.position.copy(origin)
        .addScaledVector(fwd, distOut)
        .addScaledVector(right, lat)
        .add(new THREE.Vector3(0, vert, 0));
      pair.rotation.set(
        (Math.random() - 0.5) * 1.4,
        yaw + (Math.random() - 0.5) * 1.2,
        tiltZ + (Math.random() - 0.5) * 0.8
      );
      const sc = (0.65 + Math.random() * 0.75) * (isFinisher ? 1.2 : 1.0);
      pair.scale.setScalar(sc);
      shardGrp.add(pair);
      shards.push({
        mesh: pair,
        basePos: pair.position.clone(),
        baseScale: sc,
        phase: Math.random() * Math.PI * 2
      });
    }
    this.scene.add(shardGrp);
    this.effects.push({
      mesh: shardGrp,
      life: 0.36,
      maxLife: 0.36,
      update: (e, dt) => {
        const p = 1 - e.life / e.maxLife;
        const shrink = p > 0.62 ? Math.max(0.02, 1 - (p - 0.62) / 0.38) : 1.0;
        darkShardMat.opacity = 0.95 * shrink;
        glowShardMat.opacity = 0.92 * shrink;
        for (let k = 0; k < shards.length; k++) {
          const sh = shards[k];
          sh.mesh.position.y = sh.basePos.y + Math.sin(p * 18 + sh.phase) * 0.12 + p * 0.45;
          sh.mesh.rotation.y += dt * 4.2;
          sh.mesh.scale.setScalar(sh.baseScale * shrink);
        }
      }
    });
  }

  // NEW SUNG JIN-WOO M1: +200% EXTENDED DEEP-VIOLET SPATIAL SLASH (4-HIT ALTERNATING RIFT COMBO!)
  doJinWooSpatialSlashM1(attacker, target, skill, fwd, dmgScale) {
    attacker.comboStep = ((attacker.comboStep || 0) % 4) + 1;
    const step = attacker.comboStep;
    const isFinisher = step === 4;
    const formIdx = attacker.formIndex || 0;

    attacker.anim = 'attack';
    attacker.animTimer = isFinisher ? 0.38 : 0.30;
    attacker.vel.x += fwd.x * (isFinisher ? 10.5 : 5.8);
    attacker.vel.z += fwd.z * (isFinisher ? 10.5 : 5.8);

    window.AnimeArena.sound.play(isFinisher ? 'arise' : 'slash');

    const reach = (skill.range || 12.2) + (isFinisher ? 1.8 : 0);
    const origin = attacker.pos.clone().add(new THREE.Vector3(fwd.x * 1.15, 1.85, fwd.z * 1.15));
    const trailCol = formIdx >= 2 ? '#c084fc' : (formIdx === 1 ? '#9333ea' : '#7e22ce');

    // Close-range dark-violet dagger ribbon trail around Jin-Woo's arms
    this.spawnLimbTrail(attacker, {
      comboStep: step,
      color: trailCol,
      radius: isFinisher ? 3.1 : 2.45,
      tiltZ: step === 1 ? 0.48 : (step === 2 ? -0.48 : (step === 3 ? 0.05 : 0.60)),
      mirror: step === 2,
      duration: 0.16,
      isFinisher
    });

    // 4-Hit Alternating Deep-Violet Spatial Rift Crescents tearing across full ~12u reach!
    if (step === 1) {
      // Hit 1: Right-to-left diagonal spatial rift crescent
      this.spawnSpatialRiftArc(origin, attacker.yaw, fwd, reach, {
        tiltZ: 0.50, tiltX: 0.08, mirror: false, width: 4.5, formIdx
      });
    } else if (step === 2) {
      // Hit 2: Left-to-right opposite diagonal spatial rift crescent
      this.spawnSpatialRiftArc(origin, attacker.yaw, fwd, reach, {
        tiltZ: -0.50, tiltX: 0.10, mirror: true, width: 4.6, formIdx
      });
    } else if (step === 3) {
      // Hit 3: Wide razor horizontal void slash tearing forward
      this.spawnSpatialRiftArc(origin, attacker.yaw, fwd, reach, {
        tiltZ: 0.04, tiltX: 0.05, mirror: false, width: 5.4, formIdx
      });
    } else {
      // Hit 4 (Finisher): MASSIVE CROSSED X-SHAPED DEEP-VIOLET DIMENSIONAL RIFT SLASH!
      this.spawnSpatialRiftArc(origin, attacker.yaw, fwd, reach, {
        tiltZ: 0.64, tiltX: 0.08, mirror: false, width: 5.8, duration: 0.36, isFinisher: true, formIdx, shardCount: 8
      });
      this.spawnSpatialRiftArc(origin, attacker.yaw, fwd, reach, {
        tiltZ: -0.64, tiltX: 0.08, mirror: true, width: 5.8, duration: 0.36, isFinisher: true, formIdx, shardCount: 6
      });
      this.triggerHeavyAttackGroundVFX(attacker, 0x7e22ce, 1.2);
      if (this.vfxPool) {
        this.vfxPool.spawnShockwaveRing(
          attacker.pos.clone().add(new THREE.Vector3(fwd.x * (reach * 0.55), 0.22, fwd.z * (reach * 0.55))),
          0x9333ea,
          10.5,
          0.42
        );
      }
    }

    // +200% Extended Spatial Hitbox Check (slices targets from ~12-13.5+ units away!)
    if (target && target.hp > 0) {
      const toTarget = new THREE.Vector3().subVectors(target.pos, attacker.pos);
      const horiz = new THREE.Vector3(toTarget.x, 0, toTarget.z);
      const dist = horiz.length();
      const verticalDelta = Math.abs(toTarget.y);
      const facingDot = dist > 0.01 ? horiz.clone().normalize().dot(fwd) : 1;

      if (dist <= reach + 1.5 && verticalDelta <= 6.5 && (dist < 3.0 || facingDot > 0.20)) {
        const dmg = (skill.damage || 58) * (isFinisher ? 1.48 : 1.0) * dmgScale;
        const kb = fwd.clone().multiplyScalar(isFinisher ? 20 : 7.5);
        kb.y = isFinisher ? 7.8 : 2.2;
        const impactPt = target.pos.clone().add(new THREE.Vector3(0, 1.85, 0));

        this.applyDamage(attacker, target, dmg, kb, isFinisher ? 0.42 : 0.16, isFinisher);

        // Signature Deep-Purple & White-Violet Spatial Impact Sparks + Flash Star!
        if (this.vfxPool) {
          this.vfxPool.spawnHitSparks(impactPt, fwd, '#7e22ce', isFinisher ? 16 : 12, isFinisher ? 1.3 : 1.05);
          this.vfxPool.spawnHitSparks(impactPt, fwd, '#e9d5ff', isFinisher ? 8 : 6, isFinisher ? 1.1 : 0.9);
          this.vfxPool.spawnImpactFlash(impactPt, 0xe9d5ff, isFinisher);
          if (isFinisher) {
            this.vfxPool.spawnShockwaveRing(impactPt, 0xc084fc, 7.2, 0.34, fwd);
          }
        }
        attacker.energy = Math.min(attacker.maxEnergy, attacker.energy + 10);
      }
    }
  }

  doSjSlashArc(pos, yaw, colorHex, scale = 1.0, tiltZ = 0.2) {
    if (this.vfxPool) {
      this.vfxPool.spawnRibbon(pos, yaw, colorHex, {
        radius: 2.15 * scale,
        tiltZ,
        tiltX: 0.12,
        duration: 0.16,
        spinRate: 4.8,
        hdrBoost: 1.7
      });
      return;
    }
    const arc = new THREE.Mesh(
      new THREE.TorusGeometry(2.1 * scale, 0.16 * scale, 6, 20, Math.PI * 1.15),
      new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.94, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
    );
    arc.position.copy(pos);
    arc.rotation.set(Math.PI / 2 + 0.12, yaw - Math.PI * 0.55, tiltZ);
    this.scene.add(arc);
    this.effects.push({
      mesh: arc, life: 0.28, maxLife: 0.28,
      update: (e) => {
        const t = e.life / e.maxLife;
        arc.material.opacity = t * 0.94;
        arc.scale.setScalar(1 + (1 - t) * 0.38);
      }
    });
  }

  // 1. E Rank / Underdog: Dagger Slash
  doSjDaggerSlash(attacker, target, fwd, skill, dmgScale) {
    window.AnimeArena.sound.play('slash');
    attacker.anim = 'attack';
    attacker.animTimer = 0.36;
    attacker.pos.addScaledVector(fwd, 3.2);
    this.doSjSlashArc(attacker.pos.clone().add(new THREE.Vector3(fwd.x * 1.8, 1.5, fwd.z * 1.8)), attacker.yaw, new THREE.Color(skill.color || '#94a3b8').getHex(), 1.15, 0.35);
    this.spawnBurst(attacker.pos.clone().add(new THREE.Vector3(fwd.x * 2, 1.5, fwd.z * 2)), skill.color || '#cbd5e1', 12);
    if (target && target.hp > 0 && attacker.pos.distanceTo(target.pos) <= skill.range) {
      this.applyDamage(attacker, target, skill.damage * dmgScale, fwd.clone().multiplyScalar(10).setY(3), 0.38, false);
    }
  }

  // 2. E Rank / Underdog: Dodge Roll (i-frames!)
  doSjDodgeRoll(attacker, fwd, skill) {
    window.AnimeArena.sound.play('teleport');
    attacker.invulnerable = Math.max(attacker.invulnerable, 0.72);
    attacker.anim = 'dash';
    attacker.animTimer = 0.42;
    this.spawnAfterimage(attacker, 0x38bdf8);
    attacker.pos.addScaledVector(fwd, skill.range || 10.5);
    attacker.pos.x = Math.max(-52, Math.min(52, attacker.pos.x));
    attacker.pos.z = Math.max(-52, Math.min(52, attacker.pos.z));
    this.spawnRingWave(new THREE.Vector3(attacker.pos.x, 0.18, attacker.pos.z), 0x38bdf8, 5.5, 0.4);
    this.game.spawnDamagePopup(attacker.pos, 'DODGE ROLL (I-FRAME)!', '#38bdf8');
  }

  // 3. E Rank / Underdog: Weak Strike / Piercing Lunge (Guard Break dash stab)
  doSjWeakStrike(attacker, target, fwd, skill, dmgScale) {
    window.AnimeArena.sound.play('slash');
    attacker.anim = 'attack';
    attacker.animTimer = 0.44;
    this.spawnAfterimage(attacker, 0x60a5fa);
    this.spawnLimbTrail(attacker, { color: '#60a5fa', radius: 2.5, tiltZ: 0.18, duration: 0.15, isFinisher: true });
    attacker.pos.addScaledVector(fwd, Math.min(12, skill.range * 0.65));
    this.spawnRingWave(attacker.pos.clone().add(new THREE.Vector3(0, 1.4, 0)), 0x60a5fa, 6.2, 0.38);
    if (target && target.hp > 0 && attacker.pos.distanceTo(target.pos) <= 10.5) {
      const wasBlocking = target.blocking;
      target.blocking = false; // Guard Break!
      if (wasBlocking) this.game.spawnDamagePopup(target.pos, 'GUARD BREAK!', '#f87171');
      this.applyDamage(attacker, target, skill.damage * dmgScale, fwd.clone().multiplyScalar(18).setY(5), 0.62, true);
    }
  }

  // 4. E Rank: Hunter's Desperation
  doSjHuntersDesperation(attacker, target, fwd, skill, dmgScale) {
    window.AnimeArena.sound.play('heavy_hit');
    attacker.anim = 'skill';
    attacker.animTimer = 0.52;
    this.game.showSkillBanner("HUNTER'S DESPERATION!", '#f87171');
    this.spawnAfterimage(attacker, 0xf87171);
    if (target && target.hp > 0 && attacker.pos.distanceTo(target.pos) <= skill.range * 1.2) {
      const dir = new THREE.Vector3().subVectors(target.pos, attacker.pos).setY(0).normalize();
      attacker.pos.copy(target.pos).addScaledVector(dir, -2.6);
      attacker.yaw = Math.atan2(dir.x, dir.z);
    } else {
      attacker.pos.addScaledVector(fwd, 9.5);
    }
    this.doSjSlashArc(attacker.pos.clone().add(new THREE.Vector3(0, 1.5, 0)), attacker.yaw, 0xf87171, 1.45, -0.45);
    if (target && target.hp > 0 && attacker.pos.distanceTo(target.pos) <= 8.5) {
      target.blocking = false;
      this.applyDamage(attacker, target, skill.damage * dmgScale, fwd.clone().multiplyScalar(14).setY(8), 0.72, true);
      this.game.addShake(0.45);
    }
  }

  // 5. Underdog: Assassin's Step (teleport behind enemy & slam down)
  doSjAssassinsStep(attacker, target, skill, dmgScale) {
    window.AnimeArena.sound.play('teleport');
    attacker.anim = 'attack';
    attacker.animTimer = 0.5;
    this.spawnAfterimage(attacker, 0x6366f1);
    if (target && target.hp > 0 && attacker.pos.distanceTo(target.pos) <= skill.range) {
      const bx = target.pos.x - Math.sin(target.yaw) * 3.0;
      const bz = target.pos.z - Math.cos(target.yaw) * 3.0;
      attacker.pos.set(bx, target.pos.y, bz);
      attacker.yaw = Math.atan2(target.pos.x - attacker.pos.x, target.pos.z - attacker.pos.z);
      this.spawnRingWave(attacker.pos.clone().add(new THREE.Vector3(0, 0.25, 0)), 0x6366f1, 7.5, 0.45);
      this.doSjSlashArc(target.pos.clone().add(new THREE.Vector3(0, 1.6, 0)), attacker.yaw, 0x6366f1, 1.35, 0.8);
      this.applyDamage(attacker, target, skill.damage * dmgScale, new THREE.Vector3(0, -10, 0), 0.75, true);
      this.game.addShake(0.5);
    } else {
      const fwd = new THREE.Vector3(Math.sin(attacker.yaw), 0, Math.cos(attacker.yaw));
      attacker.pos.addScaledVector(fwd, 12);
    }
  }

  // 6. Necromancer / Ant Killer: Ruler's Hand (telekinetic rock throw!)
  doSjRulersHand(attacker, target, fwd, skill, dmgScale) {
    window.AnimeArena.sound.play('slash');
    attacker.anim = 'skill';
    attacker.animTimer = 0.42;
    const origin = attacker.pos.clone().add(new THREE.Vector3(fwd.x * 1.8, 2.2, fwd.z * 1.8));
    const rock = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.95, 0),
      new THREE.MeshStandardMaterial({ color: 0x475569, emissive: 0x3b82f6, emissiveIntensity: 0.45, roughness: 0.8 })
    );
    rock.position.copy(origin);
    this.scene.add(rock);
    const dir = fwd.clone();
    if (target && target.hp > 0) dir.subVectors(target.pos.clone().add(new THREE.Vector3(0, 1.6, 0)), origin).normalize();
    this.projectiles.push({
      mesh: rock, owner: attacker, target,
      vel: dir.multiplyScalar(42), homing: 1.8, radius: 1.9,
      damage: skill.damage * dmgScale, color: '#60a5fa', life: 1.5, kbForce: 14, spinZ: 8
    });
  }

  // 7. Necromancer / Ant Killer: Void Step (max speed horizontal slash + explosion!)
  doSjVoidStep(attacker, target, fwd, skill, dmgScale) {
    window.AnimeArena.sound.play('teleport');
    attacker.anim = 'dash';
    attacker.animTimer = 0.5;
    this.game.showSkillBanner('VOID STEP!', '#8b5cf6');
    const startPos = attacker.pos.clone();
    for (let k = 0; k < 3; k++) this.spawnAfterimage(attacker, 0x7c3aed);
    attacker.pos.addScaledVector(fwd, Math.min(18, skill.range * 0.72));
    attacker.pos.x = Math.max(-52, Math.min(52, attacker.pos.x));
    attacker.pos.z = Math.max(-52, Math.min(52, attacker.pos.z));
    this.doSjSlashArc(attacker.pos.clone().add(new THREE.Vector3(0, 1.5, 0)), attacker.yaw, 0x8b5cf6, 1.7, 0.05);
    this.spawnExplosionDome(attacker.pos.clone().add(new THREE.Vector3(0, 1.2, 0)), '#7c3aed', 5.5);
    if (target && target.hp > 0) {
      const seg = new THREE.Line3(startPos, attacker.pos);
      const closest = new THREE.Vector3();
      seg.closestPointToPoint(target.pos, true, closest);
      if (closest.distanceTo(target.pos) < 5.5 || attacker.pos.distanceTo(target.pos) < 7.5) {
        this.applyDamage(attacker, target, skill.damage * dmgScale, fwd.clone().multiplyScalar(20).setY(6), 0.58, true);
      }
    }
  }

  // 8. Necromancer: Summon: Tank (charging Shadow Bear!)
  doSjSummonTank(attacker, target, skill, dmgScale) {
    window.AnimeArena.sound.play('arise');
    this.game.showSkillBanner('"ARISE!" — SHADOW BEAR TANK!', '#9333ea');
    attacker.anim = 'skill';
    attacker.animTimer = 0.45;
    this.spawnSingleShadowSoldier(attacker, target, 'tank', 0, 3.8, {
      speed: 24, damage: skill.damage * dmgScale * 0.55, hitsLeft: 2, life: 9, heavyKB: true
    });
  }

  // 9. Necromancer: Shadow Rain (5 dark daggers raining forward)
  doSjShadowRain(attacker, target, fwd, skill, dmgScale) {
    attacker.anim = 'skill';
    attacker.animTimer = 0.55;
    const count = 5;
    for (let i = 0; i < count; i++) {
      setTimeout(() => {
        if (attacker.hp <= 0) return;
        window.AnimeArena.sound.play('slash');
        const right = new THREE.Vector3(Math.cos(attacker.yaw), 0, -Math.sin(attacker.yaw));
        const origin = attacker.pos.clone().addScaledVector(right, (i - 2) * 1.1).add(new THREE.Vector3(0, 5.2, 0));
        const dag = new THREE.Mesh(new THREE.ConeGeometry(0.24, 2.2, 4), new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0xa855f7 : 0x38bdf8 }));
        dag.rotation.x = Math.PI / 2;
        dag.position.copy(origin);
        let dir = fwd.clone().add(new THREE.Vector3(0, -0.25, 0)).normalize();
        if (target && target.hp > 0) dir = new THREE.Vector3().subVectors(target.pos.clone().add(new THREE.Vector3(0, 1.5, 0)), origin).normalize();
        dag.lookAt(origin.clone().add(dir));
        this.scene.add(dag);
        this.projectiles.push({
          mesh: dag, owner: attacker, target,
          vel: dir.multiplyScalar(48), homing: 2.2, radius: 1.8,
          damage: (skill.damage / count) * dmgScale, color: '#c084fc', life: 1.4, kbForce: 8
        });
      }, i * 75);
    }
  }

  // 10. Ant Killer: Summon: Beru (3 rapid slashes + guard break finisher!)
  doSjSummonBeru(attacker, target, skill, dmgScale) {
    window.AnimeArena.sound.play('arise');
    this.game.showSkillBanner('"ARISE!" — ANT KING BERU!', '#38bdf8');
    attacker.anim = 'skill';
    attacker.animTimer = 0.45;
    this.spawnSingleShadowSoldier(attacker, target, 'beru', 0.35, 3.6, {
      speed: 28, damage: skill.damage * dmgScale / 3, hitsLeft: 3, life: 10, heavyKB: true
    });
  }

  // 11. Ant Killer: Dark Claw (guard-breaking downward cleave)
  doSjDarkClaw(attacker, target, fwd, skill, dmgScale) {
    window.AnimeArena.sound.play('heavy_hit');
    attacker.anim = 'attack';
    attacker.animTimer = 0.48;
    attacker.pos.addScaledVector(fwd, 4.0);
    [-0.25, 0, 0.25].forEach((tz, idx) => {
      this.doSjSlashArc(attacker.pos.clone().add(new THREE.Vector3(fwd.x * 2.2, 1.8 - idx * 0.3, fwd.z * 2.2)), attacker.yaw, idx === 1 ? 0xa855f7 : 0x38bdf8, 1.55, tz + 0.65);
    });
    if (target && target.hp > 0 && attacker.pos.distanceTo(target.pos) <= skill.range) {
      target.blocking = false;
      this.applyDamage(attacker, target, skill.damage * dmgScale, new THREE.Vector3(0, -12, 0), 0.72, true);
      this.game.addShake(0.5);
    }
  }

  // 12. Giant Killer / King: Ruler's Authority (4 telekinetic guard-breaking daggers!)
  doSjRulersAuthority(attacker, target, fwd, skill, dmgScale) {
    attacker.anim = 'skill';
    attacker.animTimer = 0.58;
    const count = skill.count || 4;
    const right = new THREE.Vector3(Math.cos(attacker.yaw), 0, -Math.sin(attacker.yaw));
    for (let i = 0; i < count; i++) {
      setTimeout(() => {
        if (attacker.hp <= 0) return;
        window.AnimeArena.sound.play('slash');
        const origin = attacker.pos.clone().addScaledVector(right, (i - (count - 1) / 2) * 1.4).add(new THREE.Vector3(0, 2.8 + (i % 2) * 0.8, 0));
        const blade = new THREE.Mesh(
          new THREE.ConeGeometry(0.28, 2.8, 4),
          new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0x38bdf8 : 0xa855f7 })
        );
        blade.rotation.x = Math.PI / 2;
        blade.position.copy(origin);
        let dir = fwd.clone();
        if (target && target.hp > 0) dir = new THREE.Vector3().subVectors(target.pos.clone().add(new THREE.Vector3(0, 1.5, 0)), origin).normalize();
        blade.lookAt(origin.clone().add(dir));
        this.scene.add(blade);
        this.projectiles.push({
          mesh: blade, owner: attacker, target,
          vel: dir.multiplyScalar(52), homing: 2.6, radius: 2.1,
          damage: (skill.damage / count) * dmgScale, color: '#38bdf8', life: 1.5, kbForce: 10
        });
      }, i * 80);
    }
  }

  // 13. Giant Killer / King: Monarch's Domain (10s high-contrast zone: +15% DMG, +15% DEF, speed boost!)
  doSjMonarchDomain(attacker, target, skill, dmgScale) {
    attacker.anim = 'skill';
    attacker.animTimer = 0.7;
    const radius = skill.range || 20;
    const duration = 10.0;
    const cx = attacker.pos.x, cz = attacker.pos.z;

    const grp = new THREE.Group();
    grp.position.set(cx, 0.16, cz);

    const mc = document.createElement('canvas'); mc.width = 512; mc.height = 512;
    const mctx = mc.getContext('2d');
    const g = mctx.createRadialGradient(256, 256, 16, 256, 256, 252);
    g.addColorStop(0, 'rgba(18, 6, 42, 0.94)');
    g.addColorStop(0.6, 'rgba(76, 29, 149, 0.76)');
    g.addColorStop(0.92, 'rgba(147, 51, 234, 0.42)');
    g.addColorStop(1, 'rgba(56, 189, 248, 0.05)');
    mctx.fillStyle = g; mctx.beginPath(); mctx.arc(256, 256, 250, 0, Math.PI * 2); mctx.fill();
    mctx.strokeStyle = '#f0abfc'; mctx.lineWidth = 10;
    mctx.beginPath(); mctx.arc(256, 256, 240, 0, Math.PI * 2); mctx.stroke();
    mctx.strokeStyle = '#e0f2fe'; mctx.lineWidth = 6;
    mctx.beginPath(); mctx.arc(256, 256, 198, 0, Math.PI * 2); mctx.stroke();
    mctx.beginPath();
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2, a2 = ((k + 2) / 6) * Math.PI * 2;
      mctx.moveTo(256 + Math.cos(a) * 195, 256 + Math.sin(a) * 195);
      mctx.lineTo(256 + Math.cos(a2) * 195, 256 + Math.sin(a2) * 195);
    }
    mctx.stroke();
    const runeTex = new THREE.CanvasTexture(mc); runeTex.needsUpdate = true;

    const disk = new THREE.Mesh(
      new THREE.CircleGeometry(radius, 48),
      new THREE.MeshBasicMaterial({ map: runeTex, transparent: true, opacity: 0.92, side: THREE.DoubleSide, depthWrite: false })
    );
    disk.rotation.x = -Math.PI / 2;
    grp.add(disk);

    const border = new THREE.Mesh(
      new THREE.RingGeometry(radius - 0.65, radius, 48),
      new THREE.MeshBasicMaterial({ color: 0xc084fc, transparent: true, opacity: 0.96, side: THREE.DoubleSide })
    );
    border.rotation.x = -Math.PI / 2;
    grp.add(border);

    const spikeMat = new THREE.MeshBasicMaterial({ color: 0x1e1b4b, transparent: true, opacity: 0.9 });
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2;
      const r = radius * (0.45 + Math.random() * 0.48);
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.65, 4.8, 5), spikeMat);
      spike.position.set(Math.cos(ang) * r, 2.2, Math.sin(ang) * r);
      grp.add(spike);
    }
    this.scene.add(grp);

    const zone = { owner: attacker, x: cx, z: cz, radius };
    this.domainZones.push(zone);

    if (target && target.hp > 0 && attacker.pos.distanceTo(target.pos) <= radius) {
      this.applyDamage(attacker, target, skill.damage * dmgScale, new THREE.Vector3(0, 10, 0), 0.65, true);
      this.game.addShake(0.6);
    }

    this.effects.push({
      mesh: grp, life: duration, maxLife: duration,
      update: (e, dt) => {
        grp.rotation.y += dt * 0.45;
        const fade = Math.min(1, e.life / 1.5);
        disk.material.opacity = fade * 0.85;
        border.material.opacity = fade * 0.95;
        if (e.life <= dt * 1.5) {
          const idx = this.domainZones.indexOf(zone);
          if (idx >= 0) this.domainZones.splice(idx, 1);
        }
      }
    });
  }

  // 14. Giant Killer: Shadow Surge (ambush behind opponent!)
  doSjShadowSurge(attacker, target, skill, dmgScale) {
    window.AnimeArena.sound.play('arise');
    attacker.anim = 'skill';
    attacker.animTimer = 0.45;
    if (target && target.hp > 0 && attacker.pos.distanceTo(target.pos) <= skill.range) {
      this.spawnRingWave(target.pos.clone().add(new THREE.Vector3(0, 0.2, 0)), 0xa855f7, 7, 0.55);
      const bx = target.pos.x - Math.sin(target.yaw) * 3.2;
      const bz = target.pos.z - Math.cos(target.yaw) * 3.2;
      const savedPos = attacker.pos.clone();
      attacker.pos.set(bx, 0, bz);
      this.spawnSingleShadowSoldier(attacker, target, 'knight', 0, 0.5, { speed: 26, damage: skill.damage * dmgScale, hitsLeft: 1, life: 3.5, heavyKB: true });
      attacker.pos.copy(savedPos);
    } else {
      this.spawnSingleShadowSoldier(attacker, target, 'knight', 0, 4.5, { speed: 26, damage: skill.damage * dmgScale, hitsLeft: 1, life: 5 });
    }
  }

  // 15. Giant Killer: Summon: Igris (sweeping crimson greatsword + slam!)
  doSjSummonIgris(attacker, target, skill, dmgScale) {
    window.AnimeArena.sound.play('arise');
    this.game.showSkillBanner('"ARISE!" — BLOOD-RED IGRIS!', '#dc2626');
    attacker.anim = 'skill';
    attacker.animTimer = 0.45;
    this.spawnSingleShadowSoldier(attacker, target, 'igris', -0.3, 3.8, {
      speed: 24, damage: skill.damage * dmgScale * 0.52, hitsLeft: 2, life: 10, heavyKB: true
    });
  }

  // 16. E Rank / Underdog / King / Shadow Monarch: Random Army (3, 8, or 18 Knights / Mages / Healers!)
  doSjArmy(attacker, target, skill, dmgScale, count, bannerText) {
    window.AnimeArena.sound.play('arise');
    this.game.showSkillBanner(bannerText, '#a855f7');
    this.spawnRingWave(attacker.pos.clone().add(new THREE.Vector3(0, 0.2, 0)), 0x7c3aed, count >= 12 ? 26 : 16, 0.9);
    this.game.addShake(count >= 12 ? 0.95 : 0.6);
    attacker.anim = 'ultimate';
    attacker.animTimer = 0.72;
    const pool = ['knight', 'knight', 'mage', 'healer'];
    const isBig = count >= 12;
    for (let i = 0; i < count; i++) {
      const who = i === 0 ? 'knight' : (i === 1 ? 'mage' : (i === 2 ? 'healer' : pool[Math.floor(Math.random() * pool.length)]));
      const ang = (i / count) * Math.PI * 2;
      const dist = isBig ? (4.5 + (i % 3) * 2.6) : (3.8 + (i % 2) * 1.4);
      this.spawnSingleShadowSoldier(attacker, target, who, ang, dist, {
        quiet: isBig && i > 4,
        damage: (skill.damage || 60) * dmgScale * (isBig ? 0.52 : 0.85),
        hitsLeft: who === 'mage' ? 3 : (who === 'healer' ? 99 : 2),
        life: isBig ? 13 : 11
      });
    }
  }

  // 17. King: Eternal Darkness Slash (Kamish's Wrath massive guard-break crescent!)
  doSjEternalSlash(attacker, target, fwd, skill, dmgScale) {
    window.AnimeArena.sound.play('heavy_hit');
    this.game.showSkillBanner('ETERNAL DARKNESS SLASH!', '#e11d48');
    attacker.anim = 'ultimate';
    attacker.animTimer = 0.65;
    this.doSjSlashArc(attacker.pos.clone().add(new THREE.Vector3(fwd.x * 3.5, 1.8, fwd.z * 3.5)), attacker.yaw, 0xe11d48, 2.5, 0.12);
    this.doSjSlashArc(attacker.pos.clone().add(new THREE.Vector3(fwd.x * 3.5, 2.0, fwd.z * 3.5)), attacker.yaw, 0x7c3aed, 2.1, -0.15);
    this.spawnBurst(attacker.pos.clone().add(new THREE.Vector3(fwd.x * 4, 1.8, fwd.z * 4)), '#e11d48', 26);
    this.game.addShake(0.7);
    if (target && target.hp > 0 && attacker.pos.distanceTo(target.pos) <= skill.range) {
      target.blocking = false;
      this.applyDamage(attacker, target, skill.damage * dmgScale, fwd.clone().multiplyScalar(28).setY(8), 0.78, true);
    }
  }

  // 18. Shadow Monarch: Temporal Rift (swap/teleport to active shadow soldier or target!)
  doSjTemporalRift(attacker, target, fwd, skill, dmgScale) {
    window.AnimeArena.sound.play('teleport');
    this.game.showSkillBanner('TEMPORAL RIFT!', '#38bdf8');
    const mySummons = this.summons.filter((s) => s.owner === attacker && s.life > 0.5);
    let dest = null;
    if (mySummons.length > 0) {
      // Pick the summon closest to the enemy for aggressive swap!
      let best = mySummons[0];
      if (target && target.hp > 0) {
        let bestD = Infinity;
        mySummons.forEach((s) => {
          const d = s.mesh.position.distanceTo(target.pos);
          if (d < bestD) { bestD = d; best = s; }
        });
      }
      dest = new THREE.Vector3(best.mesh.position.x, 0, best.mesh.position.z);
    } else if (target && target.hp > 0 && attacker.pos.distanceTo(target.pos) <= skill.range) {
      dest = new THREE.Vector3(target.pos.x - Math.sin(target.yaw) * 3.4, 0, target.pos.z - Math.cos(target.yaw) * 3.4);
    } else {
      dest = attacker.pos.clone().addScaledVector(fwd, 18);
    }
    this.spawnRingWave(attacker.pos.clone().add(new THREE.Vector3(0, 1.5, 0)), 0x38bdf8, 8, 0.45);
    attacker.pos.set(Math.max(-52, Math.min(52, dest.x)), 0, Math.max(-52, Math.min(52, dest.z)));
    this.spawnRingWave(attacker.pos.clone().add(new THREE.Vector3(0, 1.5, 0)), 0xa855f7, 9, 0.5);
    if (target && target.hp > 0) {
      attacker.yaw = Math.atan2(target.pos.x - attacker.pos.x, target.pos.z - attacker.pos.z);
      if (attacker.pos.distanceTo(target.pos) <= 9) {
        this.applyDamage(attacker, target, skill.damage * dmgScale, new THREE.Vector3(0, 4, 0), 0.35, false);
      }
    }
  }

  // 19. Shadow Monarch: Monarch's Wrath (long dark beam wave!)
  doSjMonarchWrath(attacker, target, fwd, skill, dmgScale) {
    window.AnimeArena.sound.play('beam');
    this.game.showSkillBanner("MONARCH'S WRATH!", '#9333ea');
    attacker.anim = 'cast_beam';
    attacker.animTimer = 0.78;
    this.spawnBeam(attacker, target, fwd, '#9333ea', 0x38bdf8, skill.range, 2.1, skill.damage * dmgScale, 0.85);
    this.game.addShake(0.65);
  }

  // 20. Shadow Monarch: Endless Eclipse (pulling dark vortex + massive explosion!)
  doSjEndlessEclipse(attacker, target, fwd, skill, dmgScale) {
    window.AnimeArena.sound.play('arise');
    this.game.showSkillBanner('ENDLESS ECLIPSE!!', '#c084fc');
    attacker.anim = 'ultimate';
    attacker.animTimer = 0.9;
    const center = (target && target.hp > 0 && attacker.pos.distanceTo(target.pos) <= skill.range)
      ? target.pos.clone().add(new THREE.Vector3(0, 2.2, 0))
      : attacker.pos.clone().addScaledVector(fwd, 12).add(new THREE.Vector3(0, 2.2, 0));

    const vortex = new THREE.Group();
    const core = new THREE.Mesh(new THREE.SphereGeometry(2.0, 20, 16), new THREE.MeshBasicMaterial({ color: 0x05020d }));
    const rim = new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.25, 8, 28), new THREE.MeshBasicMaterial({ color: 0xa855f7 }));
    const rim2 = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.16, 8, 24), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
    rim2.rotation.x = Math.PI / 2;
    vortex.add(core, rim, rim2);
    vortex.position.copy(center);
    this.scene.add(vortex);

    let detonated = false;
    this.effects.push({
      mesh: vortex, life: 1.45, maxLife: 1.45,
      update: (e, dt) => {
        rim.rotation.z += dt * 7;
        rim2.rotation.y += dt * 9;
        const p = 1 - e.life / e.maxLife;
        vortex.scale.setScalar(0.6 + p * 1.15);
        if (target && target.hp > 0 && target.pos.distanceTo(center) < 22 && e.life > 0.35) {
          const pull = new THREE.Vector3().subVectors(center, target.pos).setY(0).normalize();
          target.pos.addScaledVector(pull, dt * 16);
        }
        if (!detonated && e.life <= 0.32) {
          detonated = true;
          this.spawnExplosionDome(center, '#7c3aed', 10.5);
          if (target && target.hp > 0 && target.pos.distanceTo(center) < 18) {
            target.blocking = false;
            const out = new THREE.Vector3().subVectors(target.pos, center).setY(0).normalize();
            this.applyDamage(attacker, target, skill.damage * dmgScale, out.multiplyScalar(24).setY(12), 0.95, true);
          }
        }
      }
    });
  }

  // --- SABER: STRIKE AIR WIND WAVE ---
  spawnWindWave(attacker, target, fwd, skill, dmgScale) {
    const grp = new THREE.Group();
    for (let i = 0; i < 3; i++) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(1.5 + i * 0.75, 0.18, 8, 20),
        new THREE.MeshBasicMaterial({ color: i === 1 ? 0xfef08a : 0x7dd3fc, transparent: true, opacity: 0.78 })
      );
      ring.position.z = i * 1.1;
      grp.add(ring);
    }
    grp.position.copy(attacker.pos).add(new THREE.Vector3(fwd.x * 2, 2.0, fwd.z * 2));
    grp.rotation.y = attacker.yaw;
    this.scene.add(grp);

    this.projectiles.push({
      mesh: grp,
      owner: attacker,
      target,
      vel: fwd.clone().multiplyScalar(32),
      homing: 1.5,
      radius: 3.1,
      damage: skill.damage * dmgScale,
      color: skill.color,
      life: 1.4,
      kbForce: 22,
      spinZ: 9
    });
  }

  // --- SABER: GOLDEN CRESCENT SWORD WAVES ---
  spawnCrescentWaves(attacker, target, fwd, skill, dmgScale) {
    this.spawnLimbTrail(attacker, { color: '#facc15', radius: 2.8, tiltZ: 0.15, duration: 0.16, isFinisher: true });
    [-0.24, 0, 0.24].forEach((angOffset) => {
      const dir = new THREE.Vector3(Math.sin(attacker.yaw + angOffset), 0, Math.cos(attacker.yaw + angOffset)).normalize();
      const wave = new THREE.Mesh(
        new THREE.TorusGeometry(2.0, 0.2, 6, 18, Math.PI * 0.85),
        new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.92 })
      );
      wave.position.copy(attacker.pos).add(new THREE.Vector3(dir.x * 2, 2.0, dir.z * 2));
      wave.rotation.y = attacker.yaw + angOffset + Math.PI / 2;
      this.scene.add(wave);
      this.projectiles.push({
        mesh: wave,
        owner: attacker,
        target,
        vel: dir.multiplyScalar(36),
        homing: 1.0,
        radius: 2.2,
        damage: skill.damage * dmgScale,
        color: '#facc15',
        life: 1.35,
        kbForce: 10
      });
    });
  }

  // --- SABER: AVALON HEAL & BARRIER ---
  doAvalonBarrier(attacker, target, skill, dmgScale) {
    attacker.hp = Math.min(attacker.maxHp, attacker.hp + 145);
    attacker.invulnerable = 2.6;
    this.game.spawnDamagePopup(attacker.pos, '+145 HP', '#4ade80');

    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(3.4, 20, 16),
      new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.35, wireframe: true })
    );
    this.scene.add(dome);
    this.effects.push({
      mesh: dome,
      life: 2.6,
      maxLife: 2.6,
      update: (e, dt) => {
        dome.position.copy(attacker.pos).add(new THREE.Vector3(0, 2.0, 0));
        dome.rotation.y += dt * 2.2;
        dome.material.opacity = (e.life / e.maxLife) * 0.42;
      }
    });

    if (target && target.hp > 0 && attacker.pos.distanceTo(target.pos) <= skill.range) {
      const push = new THREE.Vector3().subVectors(target.pos, attacker.pos).setY(0).normalize();
      this.applyDamage(attacker, target, skill.damage * dmgScale, push.multiplyScalar(22).setY(6), 0.4, false);
    }
  }

  // --- NARUTO: RASENGAN DASH ---
  doRasenganDash(attacker, target, fwd, skill, dmgScale) {
    attacker.anim = 'skill';
    attacker.animTimer = 0.6;
    attacker.vel.x = fwd.x * 34;
    attacker.vel.z = fwd.z * 34;
    this.spawnLimbTrail(attacker, { color: '#38bdf8', radius: 2.55, tiltZ: -0.22, duration: 0.16, isFinisher: true });

    const grp = new THREE.Group();
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(1.05, 16, 16),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.88 })
    );
    const shell = new THREE.Mesh(
      new THREE.TorusGeometry(1.35, 0.14, 8, 22),
      new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.9 })
    );
    grp.add(core, shell);
    this.scene.add(grp);

    let hitDone = false;
    this.effects.push({
      mesh: grp,
      life: 0.55,
      maxLife: 0.55,
      update: (e, dt) => {
        grp.position.copy(attacker.pos).add(new THREE.Vector3(fwd.x * 2.0, 2.0, fwd.z * 2.0));
        shell.rotation.x += dt * 24;
        shell.rotation.y += dt * 18;
        if (!hitDone && target && target.hp > 0 && attacker.pos.distanceTo(target.pos) < 5.2) {
          hitDone = true;
          const kb = fwd.clone().multiplyScalar(24);
          kb.y = 8;
          this.applyDamage(attacker, target, skill.damage * dmgScale, kb, 0.65, true);
          this.spawnBurst(target.pos.clone().add(new THREE.Vector3(0, 2, 0)), '#38bdf8', 30);
          this.game.addShake(0.65);
        }
      }
    });
  }

  // --- NARUTO: SHADOW CLONES ---
  spawnNarutoClones(attacker, target, totalDamage) {
    [-0.9, 0.9].forEach((side) => {
      const clone = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.9, 0.5), new THREE.MeshToonMaterial({ color: 0xf97316 }));
      body.position.y = 1.4;
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 10), new THREE.MeshToonMaterial({ color: 0xfacc15 }));
      head.position.y = 2.7;
      clone.add(body, head);

      const sx = attacker.pos.x + Math.sin(attacker.yaw + side) * 4.2;
      const sz = attacker.pos.z + Math.cos(attacker.yaw + side) * 4.2;
      clone.position.set(sx, 0, sz);
      this.scene.add(clone);
      this.spawnBurst(clone.position.clone().add(new THREE.Vector3(0, 1.5, 0)), '#f8fafc', 12);

      this.summons.push({
        mesh: clone,
        owner: attacker,
        target,
        speed: 19,
        damage: totalDamage / 2,
        hitCooldown: 0,
        hitsLeft: 1,
        life: 6.5,
        color: '#fb923c'
      });
    });
  }

  // --- NARUTO: EXPLOSIVE KUNAI FAN ---
  spawnKunaiFan(attacker, target, fwd, skill, dmgScale) {
    for (let i = -2; i <= 2; i++) {
      const ang = attacker.yaw + i * 0.14;
      const dir = new THREE.Vector3(Math.sin(ang), 0, Math.cos(ang)).normalize();
      const kunai = new THREE.Group();
      const blade = new THREE.Mesh(new THREE.ConeGeometry(0.18, 1.3, 4), new THREE.MeshStandardMaterial({ color: 0xd4d4d8, metalness: 0.8 }));
      blade.rotation.x = Math.PI / 2;
      const tag = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.55), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
      tag.position.z = -0.5;
      kunai.add(blade, tag);
      kunai.position.copy(attacker.pos).add(new THREE.Vector3(dir.x * 1.5, 2.2, dir.z * 1.5));
      kunai.rotation.y = ang;
      this.scene.add(kunai);

      this.projectiles.push({
        mesh: kunai,
        owner: attacker,
        target,
        vel: dir.multiplyScalar(44),
        homing: 1.8,
        radius: 1.5,
        damage: skill.damage * dmgScale,
        color: '#ef4444',
        life: 1.35,
        kbForce: 8,
        explodeOnHit: true
      });
    }
  }

  // --- NARUTO: WIND STYLE RASENSHURIKEN ---
  spawnRasenshuriken(attacker, target, fwd, damage) {
    const grp = new THREE.Group();
    const core = new THREE.Mesh(new THREE.SphereGeometry(1.0, 14, 14), new THREE.MeshBasicMaterial({ color: 0xe0f2fe }));
    grp.add(core);
    for (let i = 0; i < 4; i++) {
      const blade = new THREE.Mesh(
        new THREE.ConeGeometry(0.95, 3.6, 4),
        new THREE.MeshBasicMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.82 })
      );
      blade.rotation.z = (i * Math.PI) / 2;
      blade.rotation.x = Math.PI / 2;
      blade.position.set(Math.cos((i * Math.PI) / 2) * 1.8, 0, Math.sin((i * Math.PI) / 2) * 1.8);
      grp.add(blade);
    }
    grp.position.copy(attacker.pos).add(new THREE.Vector3(fwd.x * 2, 2.5, fwd.z * 2));
    this.scene.add(grp);

    this.projectiles.push({
      mesh: grp,
      owner: attacker,
      target,
      vel: fwd.clone().multiplyScalar(32),
      homing: 2.2,
      radius: 3.0,
      damage,
      color: '#67e8f9',
      life: 1.9,
      kbForce: 20,
      spinY: 22,
      giantExplosion: 9.5
    });
  }

  // --- GIANT ULTIMATE ORB (Spirit Bomb / Tailed Beast Bomb) ---
  spawnGiantOrb(attacker, target, fwd, colorHex, coreHex, radius, damage, speed) {
    const grp = new THREE.Group();
    const core = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.72, 18, 18), new THREE.MeshBasicMaterial({ color: coreHex }));
    const outer = new THREE.Mesh(
      new THREE.SphereGeometry(radius, 18, 18),
      new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.58 })
    );
    grp.add(core, outer);
    grp.position.copy(attacker.pos).add(new THREE.Vector3(fwd.x * 2.5, 4.6, fwd.z * 2.5));
    this.scene.add(grp);

    const dir = fwd.clone();
    if (target && target.hp > 0) {
      dir.subVectors(target.pos.clone().add(new THREE.Vector3(0, 1.8, 0)), grp.position).normalize();
    }
    this.projectiles.push({
      mesh: grp,
      owner: attacker,
      target,
      vel: dir.multiplyScalar(speed),
      homing: 2.6,
      radius: radius + 1.6,
      damage,
      color: '#' + new THREE.Color(colorHex).getHexString(),
      life: 2.8,
      kbForce: 28,
      giantExplosion: 13
    });
  }

  // --- VFX HELPERS (ZERO-ALLOCATION POOLED!) ---
  spawnRingWave(pos, colorHex, maxRadius, duration) {
    if (this.vfxPool) {
      this.vfxPool.spawnShockwaveRing(pos, colorHex, maxRadius, duration);
      return;
    }
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.6, 1.4, 32),
      new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.85, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.copy(pos);
    this.scene.add(ring);
    this.effects.push({
      mesh: ring,
      life: duration,
      maxLife: duration,
      update: (e) => {
        const p = 1 - e.life / e.maxLife;
        const s = 1 + p * maxRadius;
        ring.scale.set(s, s, 1);
        ring.material.opacity = (1 - p) * 0.85;
      }
    });
  }

  spawnBurst(pos, colorStr, count = 16) {
    if (this.vfxPool) {
      this.vfxPool.spawnRadialSparks(pos, colorStr, count, 1.0);
      return;
    }
    const grp = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(colorStr), transparent: true, opacity: 0.95 });
    const particles = [];
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.18 + Math.random() * 0.25, 6, 6), mat.clone());
      m.position.copy(pos);
      const v = new THREE.Vector3(
        (Math.random() - 0.5) * 20,
        (Math.random() - 0.2) * 18,
        (Math.random() - 0.5) * 20
      );
      grp.add(m);
      particles.push({ m, v });
    }
    this.scene.add(grp);
    this.effects.push({
      mesh: grp,
      life: 0.45,
      maxLife: 0.45,
      update: (e, dt) => {
        const alpha = e.life / e.maxLife;
        for (const pt of particles) {
          pt.m.position.addScaledVector(pt.v, dt);
          pt.v.y -= 18 * dt;
          pt.m.material.opacity = alpha;
          pt.m.scale.setScalar(Math.max(0.05, alpha));
        }
      }
    });
  }

  spawnExplosionDome(pos, colorStr, radius) {
    window.AnimeArena.sound.play('explosion');
    this.game.addShake(0.75);
    const colHex = new THREE.Color(colorStr).getHex();
    this.spawnCrater(pos, Math.min(12, radius * 0.75), colHex);
    this.spawnRockDebris(pos, 12, 16);
    this.spawnSmokeCloud(pos, 10, radius * 0.45, 0xd6d3d1);
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(1, 20, 16),
      new THREE.MeshBasicMaterial({ color: colHex, transparent: true, opacity: 0.72 })
    );
    dome.position.copy(pos);
    this.scene.add(dome);
    this.effects.push({
      mesh: dome,
      life: 0.6,
      maxLife: 0.6,
      update: (e) => {
        const p = 1 - e.life / e.maxLife;
        dome.scale.setScalar(1 + p * radius);
        dome.material.opacity = (1 - p) * 0.72;
      }
    });
    this.spawnRingWave(new THREE.Vector3(pos.x, 0.15, pos.z), colHex, radius * 1.4, 0.55);
  }

  // --- GILGAMESH: GATE OF BABYLON GOLDEN WEAPON HAILSTORM ---
  spawnGateOfBabylon(attacker, target, fwd, skill, dmgScale) {
    const count = skill.count || 8;
    const right = new THREE.Vector3(Math.cos(attacker.yaw), 0, -Math.sin(attacker.yaw));
    for (let i = 0; i < count; i++) {
      setTimeout(() => {
        if (attacker.hp <= 0) return;
        window.AnimeArena.sound.play('slash');
        const offsetX = (i - (count - 1) / 2) * 0.9;
        const offsetY = 2.4 + (i % 3) * 0.95;
        const origin = attacker.pos.clone()
          .addScaledVector(right, offsetX)
          .addScaledVector(fwd, -0.8)
          .add(new THREE.Vector3(0, offsetY, 0));

        // Glowing golden ripple portal
        const portal = new THREE.Mesh(
          new THREE.RingGeometry(0.45, 0.72, 16),
          new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.9, side: THREE.DoubleSide })
        );
        portal.position.copy(origin);
        portal.rotation.y = attacker.yaw;
        this.scene.add(portal);
        this.effects.push({
          mesh: portal,
          life: 0.55,
          maxLife: 0.55,
          update: (e) => {
            portal.rotation.z += 0.18;
            portal.material.opacity = e.life / e.maxLife;
          }
        });

        // Golden Noble Phantasm Spear/Sword launching from portal!
        const sword = new THREE.Group();
        const blade = new THREE.Mesh(
          new THREE.ConeGeometry(0.22, 2.5, 4),
          new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0xfacc15 : 0xfef08a })
        );
        blade.rotation.x = Math.PI / 2;
        const guard = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.14, 0.14), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
        guard.position.z = -0.9;
        sword.add(blade, guard);
        sword.position.copy(origin);

        const dir = fwd.clone();
        if (target && target.hp > 0) {
          dir.subVectors(target.pos.clone().add(new THREE.Vector3(0, 1.8, 0)), origin).normalize();
        }
        sword.lookAt(origin.clone().add(dir));
        this.scene.add(sword);

        this.projectiles.push({
          mesh: sword,
          owner: attacker,
          target,
          vel: dir.multiplyScalar(48),
          homing: 2.8,
          radius: 1.7,
          damage: skill.damage * dmgScale,
          color: '#facc15',
          life: 1.6,
          kbForce: 8
        });
      }, i * 75);
    }
  }

  // --- APPLY DAMAGE, KNOCKBACK & GILGAMESH IMMORTAL / ONE-SHOT PASSIVE ---
  applyDamage(attacker, target, rawDamage, knockbackVec, stunSec = 0.2, isHeavy = false, fromNetwork = false) {
    if (!target || target.hp <= 0) return;

    // Check Gilgamesh One-Shot Kill (Tất Sát) when his 10s Immortal Passive is active!
    const isOneShot = !!(attacker && (attacker.gilgameshImmortalTimer || 0) > 0);
    const effectiveRaw = isOneShot ? 9999 : rawDamage;

    // In Online Mode, attacker's client is authoritative for its own hits to prevent HP desync
    if (this.game.mode === 'online' && !fromNetwork) {
      if (attacker && !attacker.isLocal) return;
      if (attacker && attacker.isLocal) {
        this.game.net.sendHit(effectiveRaw, knockbackVec, stunSec, isHeavy || isOneShot);
      }
    }

    // GILGAMESH ZASSHU COUNTER CHECK!
    if ((target.zasshuCounterTimer || 0) > 0 && attacker && attacker !== target) {
      target.zasshuCounterTimer = 0;
      this.game.spawnDamagePopup(target.pos, '👑 ZASSHU!! PHẢN ĐÒN!', '#f59e0b');
      if (this.vfxPool) {
        const counterPt = target.pos.clone().add(new THREE.Vector3(0, 1.85, 0));
        this.vfxPool.spawnShockwaveRing(target.pos.clone().add(new THREE.Vector3(0, 0.2, 0)), 0xdc2626, 12.5, 0.45);
        this.vfxPool.spawnShockwaveRing(target.pos.clone().add(new THREE.Vector3(0, 0.25, 0)), 0xf59e0b, 8.8, 0.36);
        this.vfxPool.spawnRadialSparks(counterPt, '#f59e0b', 18, 1.15);
        this.vfxPool.spawnRadialSparks(counterPt, '#dc2626', 12, 1.0);
        this.vfxPool.spawnImpactFlash(counterPt, 0xffd166, true);
      }
      this.doABAEnkiduPierce(target, attacker, target.zasshuSkill || { damage: 165, range: 50 }, target.zasshuDmgScale || 1.0);
      return;
    }

    // Gilgamesh 10-Second Complete Immortality check!
    if ((target.gilgameshImmortalTimer || 0) > 0) {
      this.game.spawnDamagePopup(target.pos, '👑 BẤT TỬ!', '#fde047');
      window.AnimeArena.sound.play('block');
      return;
    }

    // ULTRA GOKU AUTONOMOUS ULTRA INSTINCT AUTO-DODGE (50% chance to dodge ANY enemy skill/hit!)
    const targetForm = window.AnimeArena.getFighterFormData(target.charId, target.formIndex);
    if (targetForm.dodgeChance && targetForm.dodgeChance > 0 && Math.random() < targetForm.dodgeChance) {
      this.spawnAfterimage(target, 0xe0f2fe);
      const side = Math.random() < 0.5 ? 1 : -1;
      const rightX = Math.cos(target.yaw) * side;
      const rightZ = -Math.sin(target.yaw) * side;
      target.pos.x += rightX * 3.8;
      target.pos.z += rightZ * 3.8;
      this.spawnRingWave(new THREE.Vector3(target.pos.x, 0.16, target.pos.z), 0xe0f2fe, 7, 0.35);
      this.game.spawnDamagePopup(target.pos, '⚡ BẢN NĂNG VÔ CỰC: NÉ!', '#e0f2fe');
      window.AnimeArena.sound.play('teleport');
      return;
    }

    if (target.invulnerable > 0) {
      this.game.spawnDamagePopup(target.pos, 'MIỄN NHIỄM!', '#fde047');
      window.AnimeArena.sound.play('block');
      return;
    }

    let finalDmg = isOneShot ? 9999 : effectiveRaw * (1 - (target.config.stats.defense || 0));
    if (!isOneShot && this.isInDomain(target)) {
      finalDmg *= 0.85; // Monarch's Domain +15% DEF!
    }
    let blocked = false;
    if (target.blocking && !isOneShot) {
      finalDmg *= 0.25;
      blocked = true;
      window.AnimeArena.sound.play('block');
    } else {
      window.AnimeArena.sound.play(isHeavy || isOneShot ? 'heavy_hit' : 'hit');
    }

    finalDmg = Math.max(4, Math.round(finalDmg));
    target.hp = Math.max(0, target.hp - finalDmg);
    target.energy = Math.min(target.maxEnergy, target.energy + 7);

    // TRIGGER GILGAMESH PASSIVE AT <= 30% HP: 10s IMMORTALITY + ONE-SHOT KILL!
    if (target.config.passive === 'gilgamesh_immortal_oneshot' && !target.gilgameshPassiveUsed && target.hp <= target.maxHp * 0.30) {
      target.gilgameshPassiveUsed = true;
      target.hp = Math.max(Math.ceil(target.maxHp * 0.15), target.hp); // Survives lethal blow & stands immortal!
      target.gilgameshImmortalTimer = 10.0;
      window.AnimeArena.sound.play('excalibur');
      this.spawnRingWave(target.pos.clone().add(new THREE.Vector3(0, 0.25, 0)), 0xfacc15, 22, 0.9);
      this.spawnBurst(target.pos.clone().add(new THREE.Vector3(0, 2.0, 0)), '#ef4444', 36);
      this.game.addShake(0.95);
      this.game.showSkillBanner('👑 GILGAMESH: BẤT TỬ 10 GIÂY — CHIÊU THỨC TẤT SÁT!', '#fde047');
    }

    // Compute visceral impact point & directional hit vector (biased along strike knockback)
    const kbMag = knockbackVec ? knockbackVec.length() : 0;
    const hitDir = new THREE.Vector3();
    if (kbMag > 0.05) {
      hitDir.copy(knockbackVec).multiplyScalar(1 / kbMag);
    } else if (attacker && attacker.pos) {
      hitDir.subVectors(target.pos, attacker.pos);
      hitDir.y = 0.25;
      if (hitDir.lengthSq() > 0.0001) hitDir.normalize();
      else hitDir.set(0, 0.3, 1);
    } else {
      hitDir.set(0, 0.3, 1);
    }
    const impactPos = target.pos.clone().add(new THREE.Vector3(0, 1.85, 0));
    if (attacker && attacker.pos) {
      const toAtk = new THREE.Vector3().subVectors(attacker.pos, target.pos);
      toAtk.y = 0;
      if (toAtk.lengthSq() > 0.01) {
        impactPos.addScaledVector(toAtk.normalize(), 0.55);
      }
    }

    if (!blocked) {
      target.vel.add(knockbackVec);
      target.stunTimer = Math.max(target.stunTimer, stunSec);
      target.anim = target.hp <= 0 ? 'ko' : 'hit';
      target.animTimer = target.hp <= 0 ? 99 : Math.max(0.28, stunSec);

      // 1. Directional Hit Sparks (15-20+) + Crisp White-Gold Impact Flash Star (ZERO per-hit allocations!)
      const sparkColor = isOneShot
        ? '#ff3b3b'
        : (isHeavy ? '#ffe066' : this.getFighterVFXColor(attacker, '#fff3b0'));
      const sparkCount = isOneShot ? 24 : (isHeavy ? 20 : 16);
      if (this.vfxPool) {
        this.vfxPool.spawnHitSparks(impactPos, hitDir, sparkColor, sparkCount, isHeavy || isOneShot ? 1.25 : 1.0);
        this.vfxPool.spawnImpactFlash(impactPos, isOneShot ? 0xffa066 : 0xfff5c8, isHeavy || isOneShot);
        if (isHeavy || isOneShot) {
          this.vfxPool.spawnShockwaveRing(impactPos, isOneShot ? 0xef4444 : new THREE.Color(sparkColor).getHex(), isOneShot ? 8.5 : 5.2, 0.28, hitDir);
          if (target.pos.y <= 1.2) {
            this.vfxPool.spawnDustBurst(target.pos, isOneShot ? 12 : 7, { spread: 1.1, speed: 7.5, scale: 0.85, duration: 0.48 });
          }
        }
      } else {
        this.spawnBurst(impactPos, sparkColor, sparkCount);
      }

      // 2. 2-Frame Bright White Hit Flash on struck fighter
      if (target && target.visual && typeof target.visual.setHitFlash === 'function') {
        target.hitFlashFrames = 2;
        target.visual.setHitFlash(true);
      }

      // 3. Automatic Facial Expression ('hurt' for 0.40s on damage taken)
      this.setFighterExpression(target, 'hurt', 0.40);

      // 4. Hitstop: 0.06s solid melee/skill hits, 0.088-0.10s Heavy/Special/Finisher/Ultimate (skip tiny rapid DoT ticks)
      const nowMs = (typeof performance !== 'undefined' ? performance.now() : Date.now());
      const sinceLastStop = nowMs - (this._lastHitstopAt || 0);
      const isTinyDoT = !isHeavy && !isOneShot && (rawDamage < 28 || (stunSec <= 0.18 && sinceLastStop < 160));
      if (!isTinyDoT && (isOneShot || sinceLastStop >= 150)) {
        const stopDur = (isOneShot || rawDamage >= 175)
          ? 0.10
          : ((isHeavy || rawDamage >= 95 || kbMag >= 18) ? 0.088 : 0.06);
        if (this.game && typeof this.game.triggerHitstop === 'function') {
          this.game.triggerHitstop(stopDur);
        }
        this._lastHitstopAt = nowMs;
      }

      // 5. Force-Scaled Camera Shake
      const shakeAmt = isOneShot
        ? 0.95
        : (isHeavy
          ? Math.min(0.85, 0.36 + kbMag * 0.016 + finalDmg * 0.0014)
          : Math.min(0.42, 0.16 + kbMag * 0.012 + finalDmg * 0.001));
      if (this.game && typeof this.game.addShake === 'function') {
        this.game.addShake(shakeAmt);
      }
    } else {
      target.vel.addScaledVector(knockbackVec, 0.28);
      if (this.vfxPool) {
        this.vfxPool.spawnHitSparks(impactPos, hitDir, '#93c5fd', 10, 0.8);
        this.vfxPool.spawnImpactFlash(impactPos, 0xbae6fd, false);
      }
      if (isHeavy && this.game && typeof this.game.addShake === 'function') {
        this.game.addShake(0.16);
      }
    }

    if (attacker) {
      attacker.hitCombo = (attacker.hitCombo || 0) + 1;
      attacker.hitComboReset = 2.6;
    }

    this.game.spawnDamagePopup(
      target.pos,
      isOneShot ? '⚡ TẤT SÁT -9999!!' : (blocked ? `CHẶN -${finalDmg}` : (isHeavy ? `-${finalDmg}!` : `-${finalDmg}`)),
      isOneShot ? '#ef4444' : (blocked ? '#93c5fd' : (isHeavy ? '#fde047' : '#f87171'))
    );

    if (target.isDummy) {
      target.dummyRegenDelay = 3.5;
      this.game.recordDummyDamage(finalDmg);
      if (target.hp <= 0) {
        target.hp = target.maxHp;
        this.spawnSmokeCloud(target.pos, 8, 2.2, 0xfef3c7);
        this.game.spawnDamagePopup(target.pos, '🔄 NGƯỜI RƠM HỒI ĐẦY MÁU!', '#4ade80');
      }
      return;
    }

    if (target.hp <= 0) {
      this.game.onFighterKO(attacker, target);
    }
  }

  // Update pooled VFX independently (convenience helper for hitstop frames)
  updateVFX(dt) {
    if (this.vfxPool) this.vfxPool.update(dt);
  }

  // --- UPDATE PROJECTILES, SUMMONS & VFX ---
  update(dt) {
    // Tick zero-allocation pooled Hit Sparks, Flash Stars, Dust Puffs, Shockwave Rings & Ribbon Trails
    if (this.vfxPool) this.vfxPool.update(dt);

    // Update projectiles
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;

      if (p.homing && p.target && p.target.hp > 0) {
        const desired = new THREE.Vector3()
          .subVectors(p.target.pos.clone().add(new THREE.Vector3(0, 1.9, 0)), p.mesh.position)
          .normalize()
          .multiplyScalar(p.vel.length());
        p.vel.lerp(desired, Math.min(1, dt * p.homing));
      }

      p.mesh.position.addScaledVector(p.vel, dt);
      if (p.babylonImpact && p.vel.lengthSq() > 0.01) {
        p.mesh.lookAt(p.mesh.position.x + p.vel.x, p.mesh.position.y + p.vel.y, p.mesh.position.z + p.vel.z);
      }
      if (p.spinY) p.mesh.rotation.y += dt * p.spinY;
      if (p.spinZ) p.mesh.rotation.z += dt * p.spinZ;
      if (p.dragonUndulate && p.mesh.userData && p.mesh.userData.segments) {
        p.mesh.rotation.y = Math.atan2(p.vel.x, p.vel.z);
        p.mesh.userData.segments.forEach((seg, idx) => {
          seg.position.x = Math.sin(p.life * 16 + idx * 0.65) * 0.62;
          seg.position.y = Math.cos(p.life * 14 + idx * 0.55) * 0.42;
        });
      }

      let hit = false;
      if (p.target && p.target.hp > 0) {
        const tCenter = p.target.pos.clone().add(new THREE.Vector3(0, 1.9, 0));
        if (p.mesh.position.distanceTo(tCenter) <= p.radius + 1.2) {
          hit = true;
          const kb = p.vel.clone().setY(0).normalize().multiplyScalar(p.kbForce || 10);
          kb.y = p.giantExplosion ? 10 : 4;
          this.applyDamage(p.owner, p.target, p.damage, kb, p.giantExplosion ? 0.8 : 0.25, !!p.giantExplosion);
        }
      }

      const groundHit = p.babylonImpact && p.mesh.position.y < 0.28;
      if (hit || groundHit || p.life <= 0 || p.mesh.position.y < -0.5) {
        if (p.giantExplosion) {
          this.spawnExplosionDome(p.mesh.position.clone(), p.color, p.giantExplosion);
        } else if (p.babylonImpact && (hit || groundHit)) {
          const hitPt = p.mesh.position.clone();
          if (this.vfxPool) {
            this.vfxPool.spawnRadialSparks(hitPt, p.color || '#f59e0b', 8, 0.92);
            this.vfxPool.spawnRadialSparks(hitPt, p.impactAccent || '#dc2626', 6, 0.85);
            const ringPt = groundHit ? new THREE.Vector3(hitPt.x, 0.16, hitPt.z) : hitPt;
            this.vfxPool.spawnShockwaveRing(
              ringPt,
              p.ringColor || 0xf59e0b,
              p.groundDetonate ? 4.6 : 2.9,
              p.groundDetonate ? 0.34 : 0.24,
              groundHit ? null : p.vel
            );
            if (p.groundDetonate && groundHit) {
              this.vfxPool.spawnDustBurst(ringPt, 4, { spread: 0.9, speed: 6.2, colorHex: 0xb45309, scale: 0.72, duration: 0.42 });
            }
          } else {
            this.spawnBurst(hitPt, p.color || '#f59e0b', 12);
          }
        } else if (hit || p.explodeOnHit) {
          this.spawnBurst(p.mesh.position.clone(), p.color, 14);
        }
        this.disposeObj(p.mesh);
        this.projectiles.splice(i, 1);
      }
    }

    // Update summons (Shadow Army Knights & Naruto Shadow Clones)
    for (let i = this.summons.length - 1; i >= 0; i--) {
      const s = this.summons[i];
      s.life -= dt;
      s.hitCooldown = Math.max(0, s.hitCooldown - dt);
      if (s.swingTimer > 0) s.swingTimer = Math.max(0, s.swingTimer - dt);

      // Rising smoothly out of shadow portal on spawn
      if (s.spawnRise && s.spawnRise > 0) {
        s.spawnRise = Math.max(0, s.spawnRise - dt * 2.4);
        s.mesh.position.y = -s.spawnRise * s.spawnRise * 2.4;
      }

      let isMoving = false;
      if (s.who === 'healer' && s.owner && s.owner.hp > 0) {
        // SHADOW HEALER: Follows Jin-Woo & heals +14 HP/s when nearby!
        const toO = new THREE.Vector3().subVectors(s.owner.pos, s.mesh.position);
        toO.y = 0;
        const distO = toO.length();
        if (distO > 0.1) s.mesh.rotation.y = Math.atan2(toO.x, toO.z);
        if (distO > 4.2 && (!s.spawnRise || s.spawnRise < 0.35)) {
          toO.normalize();
          s.mesh.position.addScaledVector(toO, s.speed * dt);
          isMoving = true;
        }
        if (!s.spawnRise || s.spawnRise <= 0) {
          s.mesh.position.y = 0.55 + Math.sin(s.life * 6.5) * 0.28;
        }
        s.healTimer = (s.healTimer || 0) - dt;
        if (distO <= 9.5 && s.healTimer <= 0 && (!s.spawnRise || s.spawnRise <= 0.1)) {
          s.healTimer = 1.0;
          if (s.owner.hp < s.owner.maxHp) {
            const hAmt = 14;
            s.owner.hp = Math.min(s.owner.maxHp, s.owner.hp + hAmt);
            this.spawnBurst(s.owner.pos.clone().add(new THREE.Vector3(0, 1.8, 0)), '#4ade80', 6);
            this.game.spawnDamagePopup(s.owner.pos, `+${hAmt} HP`, '#4ade80');
          }
        }
      } else if (s.who === 'mage' && s.target && s.target.hp > 0) {
        // SHADOW MAGE: Keeps ranged distance (~13-22) & fires blockable cyan-violet fireballs!
        const toT = new THREE.Vector3().subVectors(s.target.pos, s.mesh.position);
        toT.y = 0;
        const dist = toT.length();
        if (dist > 0.1) s.mesh.rotation.y = Math.atan2(toT.x, toT.z);
        if (dist > 19 && (!s.spawnRise || s.spawnRise < 0.35)) {
          toT.normalize();
          s.mesh.position.addScaledVector(toT, s.speed * 0.72 * dt);
          isMoving = true;
        } else if (dist < 10 && (!s.spawnRise || s.spawnRise < 0.35)) {
          toT.normalize();
          s.mesh.position.addScaledVector(toT, -s.speed * 0.5 * dt);
          isMoving = true;
        }
        if (dist <= 30 && s.hitCooldown <= 0 && (!s.spawnRise || s.spawnRise <= 0.1)) {
          s.hitCooldown = 2.0;
          s.swingTimer = 0.35;
          s.hitsLeft -= 1;
          const origin = s.mesh.position.clone().add(new THREE.Vector3(0, 2.1, 0));
          const dir = new THREE.Vector3().subVectors(s.target.pos.clone().add(new THREE.Vector3(0, 1.5, 0)), origin).normalize();
          const orb = new THREE.Mesh(
            new THREE.SphereGeometry(0.46, 10, 8),
            new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
          );
          orb.position.copy(origin);
          this.scene.add(orb);
          this.projectiles.push({
            mesh: orb, owner: s.owner, target: s.target,
            vel: dir.multiplyScalar(28), homing: 0.6, radius: 1.4,
            damage: Math.max(12, s.damage * 0.7), color: '#38bdf8', life: 2.0, kbForce: 6
          });
          this.spawnBurst(origin, '#38bdf8', 6);
        }
      } else if (s.target && s.target.hp > 0) {
        const toT = new THREE.Vector3().subVectors(s.target.pos, s.mesh.position);
        toT.y = 0;
        const dist = toT.length();
        const atkDist = s.who === 'tank' ? 3.5 : 2.6;
        if (dist > 0.1) {
          s.mesh.rotation.y = Math.atan2(toT.x, toT.z);
        }
        if (dist > atkDist && (!s.spawnRise || s.spawnRise < 0.35)) {
          toT.normalize();
          s.mesh.position.addScaledVector(toT, s.speed * dt);
          isMoving = true;
          if (!s.spawnRise || s.spawnRise <= 0) {
            s.mesh.position.y = s.who === 'beru'
              ? 0.45 + Math.sin(s.life * 10) * 0.25
              : Math.abs(Math.sin(s.life * 14)) * 0.22;
          }
        } else if (dist <= atkDist && s.hitCooldown <= 0 && (!s.spawnRise || s.spawnRise <= 0.1)) {
          s.hitCooldown = s.who === 'beru' ? 0.38 : 0.82;
          s.swingTimer = s.who === 'beru' ? 0.24 : 0.35;
          s.hitsLeft -= 1;
          const kbDir = dist > 0.05 ? toT.clone().normalize() : new THREE.Vector3(0, 0, 1);
          const isHeavy = s.heavyKB || s.who === 'tank' || (s.who === 'beru' && s.hitsLeft === 0);
          if (isHeavy) s.target.blocking = false;
          const kb = kbDir.multiplyScalar(s.who === 'tank' ? 22 : 11).setY(s.who === 'tank' ? 9 : 4);
          this.applyDamage(s.owner, s.target, s.damage, kb, s.who === 'tank' ? 0.65 : 0.35, isHeavy);
          this.spawnBurst(s.mesh.position.clone().add(new THREE.Vector3(0, 1.8, 0)), s.color, 12);
        }
      }

      // Animate articulated R6 Shadow Soldier joints!
      if (s.parts) {
        const cyc = s.life * 14;
        if (s.parts.lLeg && s.parts.rLeg) {
          s.parts.lLeg.rotation.x = isMoving ? Math.sin(cyc) * 0.75 : 0.08;
          s.parts.rLeg.rotation.x = isMoving ? -Math.sin(cyc) * 0.75 : -0.08;
        }
        if (s.parts.lArm && s.parts.rArm) {
          if (s.swingTimer > 0) {
            const p = Math.sin((s.swingTimer / 0.35) * Math.PI);
            s.parts.rArm.rotation.x = -1.9 + p * 2.1;
            s.parts.lArm.rotation.x = s.who === 'beru' ? (-1.7 + p * 1.9) : -0.45;
          } else {
            s.parts.rArm.rotation.x = isMoving ? -0.55 + Math.sin(cyc) * 0.3 : -0.35;
            s.parts.lArm.rotation.x = isMoving ? -Math.sin(cyc) * 0.45 : -0.22;
          }
        }
        if (s.parts.plume) {
          s.parts.plume.rotation.x = Math.sin(s.life * 9) * 0.16;
          s.parts.plume.rotation.y = Math.cos(s.life * 6.5) * 0.18;
        }
        if (s.parts.wings && s.parts.wings.length) {
          s.parts.wings.forEach((w) => {
            w.grp.rotation.y = w.side * (0.25 + Math.sin(s.life * 28 + w.phase) * 0.45);
          });
        }
      }

      if (s.life <= 0 || s.hitsLeft <= 0) {
        this.spawnBurst(s.mesh.position.clone().add(new THREE.Vector3(0, 1.6, 0)), s.color, 12);
        this.disposeObj(s.mesh);
        this.summons.splice(i, 1);
      }
    }

    // Update timed VFX
    for (let i = this.effects.length - 1; i >= 0; i--) {
      const e = this.effects[i];
      e.life -= dt;
      if (e.life <= 0) {
        this.disposeObj(e.mesh);
        this.effects.splice(i, 1);
      } else if (e.update) {
        e.update(e, dt);
      }
    }
  }
}

window.AnimeArena.CombatEngine = CombatEngine;
