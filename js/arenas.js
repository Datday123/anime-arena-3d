// ============================================================
// ANIME MULTIVERSE CLASH 3D — 3 Stylized Daylight 3D Arenas (v27)
// 1. Thung Lũng Tận Cùng (BotW / Stylized Anime Daylight Valley)
// 2. God Valley (Vibrant Golden-Hour Sunset Twin-Peak Island)
// 3. Mặt Kính Trong Suốt (Crisp Cerulean Sky-Palace Crystal Arena)
// ============================================================
window.AnimeArena = window.AnimeArena || {};

class ArenaBuilder {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.scene.add(this.group);
    this.updatables = [];
    this.lights = [];
    this.currentArenaId = null;
    this.radius = 54;
  }

  clear() {
    while (this.group.children.length > 0) {
      const obj = this.group.children[0];
      this.group.remove(obj);
      obj.traverse((child) => {
        if (child.geometry) child.geometry.dispose();
        if (child.material) {
          const mats = Array.isArray(child.material) ? child.material : [child.material];
          mats.forEach((m) => {
            if (m.map) m.map.dispose();
            if (m.roughnessMap) m.roughnessMap.dispose();
            if (m.bumpMap) m.bumpMap.dispose();
            if (m.normalMap) m.normalMap.dispose();
            if (m.emissiveMap) m.emissiveMap.dispose();
            if (m.alphaMap) m.alphaMap.dispose();
            m.dispose();
          });
        }
      });
    }
    this.lights.forEach((l) => this.scene.remove(l));
    this.lights = [];
    this.updatables = [];
  }

  addLight(light) {
    this.scene.add(light);
    this.lights.push(light);
    return light;
  }

  // Three.js r147 sRGB helper with forward-compatible colorSpace guard
  setSRGB(tex) {
    if (!tex) return tex;
    tex.encoding = THREE.sRGBEncoding;
    if ('colorSpace' in tex) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  configureColorTexture(canvas, repeatX = 1, repeatY = 1) {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = 4;
    return this.setSRGB(tex);
  }

  configureDataTexture(canvas, repeatX = 1, repeatY = 1) {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = 4;
    return tex;
  }

  // Deterministic PRNG for repeatable painterly textures & natural scatter
  makeRng(seed) {
    let s = seed >>> 0;
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Fast tileable multi-octave value noise field (returns Float32Array [0..1])
  createTileableNoise(size, seed, octaves = 3) {
    const rng = this.makeRng(seed);
    const out = new Float32Array(size * size);
    let amp = 0.58;
    let totalAmp = 0;

    for (let o = 0; o < octaves; o++) {
      const grid = 16 << o;
      const lattice = new Float32Array(grid * grid);
      for (let i = 0; i < lattice.length; i++) lattice[i] = rng();
      const scale = grid / size;

      for (let y = 0; y < size; y++) {
        const gy = y * scale;
        const y0 = Math.floor(gy) % grid;
        const y1 = (y0 + 1) % grid;
        const fy = gy - Math.floor(gy);
        const sy = fy * fy * (3 - 2 * fy);
        const row0 = y0 * grid;
        const row1 = y1 * grid;
        const outRow = y * size;

        for (let x = 0; x < size; x++) {
          const gx = x * scale;
          const x0 = Math.floor(gx) % grid;
          const x1 = (x0 + 1) % grid;
          const fx = gx - Math.floor(gx);
          const sx = fx * fx * (3 - 2 * fx);

          const v00 = lattice[row0 + x0];
          const v10 = lattice[row0 + x1];
          const v01 = lattice[row1 + x0];
          const v11 = lattice[row1 + x1];
          const top = v00 + (v10 - v00) * sx;
          const bot = v01 + (v11 - v01) * sx;
          out[outRow + x] += (top + (bot - top) * sy) * amp;
        }
      }
      totalAmp += amp;
      amp *= 0.5;
    }

    const inv = 1 / totalAmp;
    for (let i = 0; i < out.length; i++) out[i] *= inv;
    return out;
  }

  paintNoiseBase(ctx, size, noise, minVal, maxVal) {
    const img = ctx.createImageData(size, size);
    const data = img.data;
    const span = maxVal - minVal;
    for (let i = 0; i < noise.length; i++) {
      const v = Math.max(0, Math.min(255, Math.round(minVal + noise[i] * span)));
      const p = i * 4;
      data[p] = v;
      data[p + 1] = v;
      data[p + 2] = v;
      data[p + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }

  paintTintedNoiseBase(ctx, size, noise, baseRgb, deltaRgb) {
    const img = ctx.createImageData(size, size);
    const data = img.data;
    for (let i = 0; i < noise.length; i++) {
      const n = noise[i] - 0.5;
      const p = i * 4;
      data[p] = Math.max(0, Math.min(255, Math.round(baseRgb[0] + n * deltaRgb[0])));
      data[p + 1] = Math.max(0, Math.min(255, Math.round(baseRgb[1] + n * deltaRgb[1])));
      data[p + 2] = Math.max(0, Math.min(255, Math.round(baseRgb[2] + n * deltaRgb[2])));
      data[p + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }

  // ============================================================
  // NATURAL STYLIZED DAYLIGHT 3-POINT LIGHTING SYSTEM
  // Warm sunlight key (left-upper-front) + sky-to-grass Hemi + refined dual rims
  // ============================================================
  setupCinematicLighting({
    keyColor = 0xfff3d6,
    keyIntensity = 0.95,
    keyPos = [-54, 78, 46],
    hemiSky = 0x7cc8f8,
    hemiGround = 0x4a6b35,
    hemiIntensity = 0.48,
    coolRimColor = 0x38bdf8,
    coolRimIntensity = 0.55,
    warmRimColor = 0xffb74d,
    warmRimIntensity = 0.62
  }) {
    // 1. Natural Sky-to-Grass Hemisphere Fill (rich painterly blue-green shadows, zero crushed black)
    const hemi = this.addLight(new THREE.HemisphereLight(hemiSky, hemiGround, hemiIntensity));
    hemi.position.set(0, 80, 0);

    // 2. Warm Sunlight Key Light from left-upper-front (matching golden sun on left horizon)
    const key = this.addLight(new THREE.DirectionalLight(keyColor, keyIntensity));
    key.position.set(keyPos[0], keyPos[1], keyPos[2]);
    key.castShadow = true;
    key.shadow.mapSize.width = 2048;
    key.shadow.mapSize.height = 2048;
    key.shadow.bias = -0.0004;
    if ('normalBias' in key.shadow) key.shadow.normalBias = 0.02;
    const bound = Math.min(68, Math.max(58, Math.ceil(this.radius + 6)));
    key.shadow.camera.near = 10;
    key.shadow.camera.far = 230;
    key.shadow.camera.left = -bound;
    key.shadow.camera.right = bound;
    key.shadow.camera.top = bound;
    key.shadow.camera.bottom = -bound;

    // 3. Refined Low/Rear Dual Rim Lights (subtle crisp silhouette separation, zero wash-out!)
    const coolRim = this.addLight(new THREE.DirectionalLight(coolRimColor, coolRimIntensity));
    coolRim.position.set(-68, 14, -54);

    const warmRim = this.addLight(new THREE.DirectionalLight(warmRimColor, warmRimIntensity));
    warmRim.position.set(68, 13, -52);

    return { hemi, key, coolRim, warmRim };
  }

  // ============================================================
  // PAINTERLY 1024x512 SKY DOME + GOLDEN SUN + 3D DRIFTING CLOUDS
  // ============================================================
  buildStylizedSkyDome(preset = 'daylight') {
    const W = 1024;
    const H = 512;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');

    const palettes = {
      daylight: {
        stops: [
          [0.0, '#1f84db'],
          [0.2, '#2b9de8'],
          [0.37, '#5ec8f2'],
          [0.47, '#b5eaf2'],
          [0.52, '#d6f3f0'],
          [0.56, '#fff4d4'],
          [0.64, '#d3ebd9'],
          [1.0, '#7ea882']
        ],
        sunX: W * 0.85,
        sunY: H * 0.43,
        sunCore: 'rgba(255, 250, 224, 0.94)',
        sunMid: 'rgba(255, 228, 165, 0.48)',
        sunOuter: 'rgba(255, 212, 148, 0.0)',
        cloudTop: 'rgba(255, 250, 238, 0.88)',
        cloudWarm: 'rgba(255, 226, 194, 0.65)',
        cloudShade: 'rgba(146, 192, 222, 0.42)',
        cloud3dColor: 0xfffaf0,
        cloud3dEmissive: 0x3b4d5e,
        cloud3dCount: 14,
        seed: 70711
      },
      golden_sunset: {
        stops: [
          [0.0, '#1e4278'],
          [0.2, '#3d6396'],
          [0.36, '#876685'],
          [0.47, '#e28855'],
          [0.53, '#f7ba74'],
          [0.58, '#ffe0a3'],
          [0.68, '#a67664'],
          [1.0, '#4c383a']
        ],
        sunX: W * 0.85,
        sunY: H * 0.45,
        sunCore: 'rgba(255, 245, 210, 0.95)',
        sunMid: 'rgba(255, 178, 92, 0.52)',
        sunOuter: 'rgba(242, 118, 56, 0.0)',
        cloudTop: 'rgba(255, 234, 198, 0.86)',
        cloudWarm: 'rgba(252, 176, 118, 0.68)',
        cloudShade: 'rgba(116, 86, 118, 0.46)',
        cloud3dColor: 0xffe4c4,
        cloud3dEmissive: 0x5c362c,
        cloud3dCount: 13,
        seed: 80822
      },
      celestial_day: {
        stops: [
          [0.0, '#1672cc'],
          [0.22, '#2d9ee8'],
          [0.4, '#6fd0f7'],
          [0.5, '#c6f0fc'],
          [0.56, '#edfaff'],
          [0.68, '#b8e4f7'],
          [1.0, '#6db6e0']
        ],
        sunX: W * 0.84,
        sunY: H * 0.4,
        sunCore: 'rgba(255, 253, 240, 0.92)',
        sunMid: 'rgba(196, 242, 255, 0.44)',
        sunOuter: 'rgba(125, 211, 252, 0.0)',
        cloudTop: 'rgba(255, 255, 255, 0.88)',
        cloudWarm: 'rgba(232, 248, 255, 0.65)',
        cloudShade: 'rgba(130, 188, 226, 0.36)',
        cloud3dColor: 0xf7fcff,
        cloud3dEmissive: 0x385e7a,
        cloud3dCount: 15,
        seed: 90933
      }
    };

    const pal = palettes[preset] || palettes.daylight;
    const rng = this.makeRng(pal.seed);

    // Base painterly sky gradient
    const skyGrad = ctx.createLinearGradient(0, 0, 0, H);
    pal.stops.forEach(([pos, col]) => skyGrad.addColorStop(pos, col));
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, W, H);

    // Soft golden sun glow on left-horizon side (wrapped seamlessly across equirectangular seam)
    [-W, 0, W].forEach((wrap) => {
      const sx = pal.sunX + wrap;
      if (sx + 185 < 0 || sx - 185 > W) return;
      const sunHalo = ctx.createRadialGradient(sx, pal.sunY, 8, sx, pal.sunY, 175);
      sunHalo.addColorStop(0, pal.sunCore);
      sunHalo.addColorStop(0.26, pal.sunMid);
      sunHalo.addColorStop(1, pal.sunOuter);
      ctx.fillStyle = sunHalo;
      ctx.fillRect(0, 0, W, H);
    });

    // Paint soft layered cumulus & cirrus cloud banks across the upper dome (wrap horizontally!)
    const drawCloudCluster = (cx, cy, scaleX, scaleY, isWarm) => {
      const puffs = 5 + Math.floor(rng() * 5);
      for (let p = 0; p < puffs; p++) {
        const ox = (p - puffs * 0.5) * (18 * scaleX) + (rng() - 0.5) * 16;
        const oy = (rng() - 0.5) * (14 * scaleY);
        const rx = (22 + rng() * 28) * scaleX;
        const ry = (10 + rng() * 14) * scaleY;

        [-W, 0, W].forEach((wrap) => {
          const px = cx + ox + wrap;
          if (px + rx < -40 || px - rx > W + 40) return;

          // Underside soft sky shade
          ctx.save();
          ctx.translate(px, cy + oy + ry * 0.28);
          ctx.scale(1, ry / rx);
          const sg = ctx.createRadialGradient(0, 0, rx * 0.12, 0, 0, rx);
          sg.addColorStop(0, pal.cloudShade);
          sg.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = sg;
          ctx.beginPath();
          ctx.arc(0, 0, rx, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          // Sunlit cream/peach cloud crown
          ctx.save();
          ctx.translate(px, cy + oy);
          ctx.scale(1, ry / rx);
          const cg = ctx.createRadialGradient(-rx * 0.15, -rx * 0.18, rx * 0.08, 0, 0, rx);
          cg.addColorStop(0, isWarm ? pal.cloudWarm : pal.cloudTop);
          cg.addColorStop(0.65, pal.cloudTop);
          cg.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.fillStyle = cg;
          ctx.beginPath();
          ctx.arc(0, 0, rx, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });
      }
    };

    for (let i = 0; i < 22; i++) {
      const cx = rng() * W;
      const cy = 62 + rng() * 150;
      const sx = 0.75 + rng() * 1.15;
      const sy = 0.6 + rng() * 0.85;
      const nearSun = Math.abs(cx - pal.sunX) < 220;
      drawCloudCluster(cx, cy, sx, sy, nearSun || i % 3 === 0);
    }

    // Subtle wispy horizon streaks
    for (let i = 0; i < 16; i++) {
      const sx = rng() * W;
      const sy = 195 + rng() * 52;
      const sw = 70 + rng() * 140;
      const sh = 5 + rng() * 9;
      const wg = ctx.createLinearGradient(sx, sy, sx + sw, sy);
      wg.addColorStop(0, 'rgba(255,250,235,0)');
      wg.addColorStop(0.5, 'rgba(255,248,230,0.38)');
      wg.addColorStop(1, 'rgba(255,250,235,0)');
      ctx.fillStyle = wg;
      ctx.fillRect(sx, sy, sw, sh);
    }

    const skyTex = this.setSRGB(new THREE.CanvasTexture(canvas));
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(280, 32, 20),
      new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, depthWrite: false, fog: false })
    );
    this.group.add(sky);

    // 12-16 Gentle 3D Stylized Fluffy Cloud Puffs drifting slowly high in the sky (y = 55..85)
    const cloudMat = new THREE.MeshStandardMaterial({
      color: pal.cloud3dColor,
      emissive: pal.cloud3dEmissive,
      emissiveIntensity: 0.22,
      roughness: 0.96,
      metalness: 0.0,
      transparent: true,
      opacity: 0.88
    });
    const skyClouds = [];
    for (let i = 0; i < pal.cloud3dCount; i++) {
      const cg = new THREE.Group();
      const ang = (i / pal.cloud3dCount) * Math.PI * 2 + (rng() - 0.5) * 0.3;
      const dist = 95 + rng() * 95;
      const y = 55 + rng() * 30;
      const puffCount = 3 + Math.floor(rng() * 3);

      for (let p = 0; p < puffCount; p++) {
        const rad = 6.5 + rng() * 6.5;
        const puff = new THREE.Mesh(new THREE.SphereGeometry(rad, 10, 8), cloudMat);
        puff.scale.set(1.45, 0.44 + rng() * 0.16, 1.05);
        puff.position.set(
          (p - (puffCount - 1) * 0.5) * 8.5,
          (rng() - 0.35) * 2.4,
          (rng() - 0.5) * 5.2
        );
        cg.add(puff);
      }

      cg.position.set(Math.cos(ang) * dist, y, Math.sin(ang) * dist);
      cg.rotation.y = rng() * Math.PI;
      cg.userData = {
        angle: ang,
        dist,
        baseY: y,
        orbitSpeed: 0.008 + rng() * 0.01,
        bobPhase: rng() * Math.PI * 2
      };
      this.group.add(cg);
      skyClouds.push(cg);
    }

    this.updatables.push((dt, t) => {
      for (const c of skyClouds) {
        const u = c.userData;
        u.angle += dt * u.orbitSpeed;
        c.position.x = Math.cos(u.angle) * u.dist;
        c.position.z = Math.sin(u.angle) * u.dist;
        c.position.y = u.baseY + Math.sin(t * 0.35 + u.bobPhase) * 0.9;
      }
    });

    return sky;
  }

  // Refined Luminous / Carved Perimeter Boundary Ring
  createArenaBoundaryRing(radius, colorHex, curbColor = 0x5c686e, opts = {}) {
    const emissiveIntensity = opts.emissiveIntensity !== undefined ? opts.emissiveIntensity : 1.25;
    const bandOpacity = opts.bandOpacity !== undefined ? opts.bandOpacity : 0.22;
    const pulseAmp = opts.pulseAmp !== undefined ? opts.pulseAmp : 0.1;
    const withPosts = opts.withPosts !== undefined ? opts.withPosts : true;

    const boundaryGroup = new THREE.Group();

    const curb = new THREE.Mesh(
      new THREE.TorusGeometry(radius + 0.24, 0.36, 10, 96),
      new THREE.MeshStandardMaterial({
        color: curbColor,
        roughness: 0.82,
        metalness: 0.18
      })
    );
    curb.rotation.x = Math.PI / 2;
    curb.position.y = 0.04;
    curb.receiveShadow = true;
    boundaryGroup.add(curb);

    const energyMat = new THREE.MeshStandardMaterial({
      color: colorHex,
      emissive: colorHex,
      emissiveIntensity,
      roughness: 0.3,
      metalness: 0.25
    });
    const energyRail = new THREE.Mesh(new THREE.TorusGeometry(radius - 0.12, 0.11, 8, 96), energyMat);
    energyRail.rotation.x = Math.PI / 2;
    energyRail.position.y = 0.12;
    boundaryGroup.add(energyRail);

    const glowMat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: bandOpacity,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    const innerBand = new THREE.Mesh(new THREE.RingGeometry(radius - 1.05, radius - 0.16, 96), glowMat);
    innerBand.rotation.x = -Math.PI / 2;
    innerBand.position.y = 0.03;
    boundaryGroup.add(innerBand);

    if (withPosts) {
      const nodeGeo = new THREE.CylinderGeometry(0.24, 0.34, 0.62, 6);
      const capGeo = new THREE.SphereGeometry(0.18, 8, 8);
      const postMat = new THREE.MeshStandardMaterial({ color: curbColor, roughness: 0.8, metalness: 0.2 });
      for (let i = 0; i < 16; i++) {
        const ang = (i / 16) * Math.PI * 2;
        const px = Math.cos(ang) * (radius + 0.5);
        const pz = Math.sin(ang) * (radius + 0.5);
        const post = new THREE.Mesh(nodeGeo, postMat);
        post.position.set(px, 0.28, pz);
        boundaryGroup.add(post);

        const cap = new THREE.Mesh(capGeo, energyMat);
        cap.position.set(px, 0.62, pz);
        boundaryGroup.add(cap);
      }
    }

    this.group.add(boundaryGroup);

    this.updatables.push((dt, t) => {
      energyMat.emissiveIntensity = emissiveIntensity + Math.sin(t * 2.1) * pulseAmp;
      glowMat.opacity = bandOpacity + Math.sin(t * 2.1) * 0.04;
    });

    return boundaryGroup;
  }

  // ============================================================
  // PROCEDURAL TEXTURE SETS (PAIRED ALBEDO + ROUGHNESS + BUMP)
  // ============================================================

  // 1A. Final Valley Highland Stone-and-Moss Combat Clearing (roughness 0.72..0.92, ZERO glare)
  createHighlandStoneFloorTextures() {
    const size = 512;
    const noise = this.createTileableNoise(size, 104729, 3);
    const rng = this.makeRng(104729);

    const albedoC = document.createElement('canvas');
    const roughC = document.createElement('canvas');
    const bumpC = document.createElement('canvas');
    [albedoC, roughC, bumpC].forEach((c) => {
      c.width = size;
      c.height = size;
    });

    const actx = albedoC.getContext('2d');
    const rctx = roughC.getContext('2d');
    const bctx = bumpC.getContext('2d');

    // Warm weathered highland flagstone base
    this.paintTintedNoiseBase(actx, size, noise, [118, 120, 112], [28, 26, 24]);
    // High matte roughness (184..236 => 0.72..0.92) so sunlight never causes white glare!
    this.paintNoiseBase(rctx, size, noise, 184, 236);
    this.paintNoiseBase(bctx, size, noise, 125, 220);

    const rows = 4;
    const cols = 4;
    const cellH = size / rows;
    const cellW = size / cols;

    for (let r = 0; r < rows; r++) {
      const xOffset = (r % 2) * (cellW * 0.5);
      for (let c = -1; c <= cols; c++) {
        const x = c * cellW + xOffset;
        const y = r * cellH;
        const tone = Math.round((rng() - 0.5) * 26);
        const warm = Math.round((rng() - 0.35) * 14);

        actx.fillStyle = `rgba(${116 + tone + warm}, ${118 + tone + Math.round(warm * 0.6)}, ${108 + tone}, 0.48)`;
        actx.fillRect(x + 4, y + 4, cellW - 8, cellH - 8);

        // Subtle sunlit chamfer on slab edge
        actx.strokeStyle = 'rgba(182, 186, 170, 0.26)';
        actx.lineWidth = 2;
        actx.strokeRect(x + 5, y + 5, cellW - 10, cellH - 10);

        // Raised bevel in bumpMap
        bctx.fillStyle = `rgba(${176 + Math.round(tone * 0.5)}, ${176 + Math.round(tone * 0.5)}, ${176 + Math.round(tone * 0.5)}, 0.36)`;
        bctx.fillRect(x + 5, y + 5, cellW - 10, cellH - 10);

        // Earthy moss-and-loam crevices between stones
        actx.strokeStyle = '#476832';
        actx.lineWidth = 7;
        actx.strokeRect(x, y, cellW, cellH);
        actx.strokeStyle = '#2d4521';
        actx.lineWidth = 3;
        actx.strokeRect(x, y, cellW, cellH);

        bctx.strokeStyle = '#181818';
        bctx.lineWidth = 8;
        bctx.strokeRect(x, y, cellW, cellH);

        rctx.strokeStyle = '#e8e8e8';
        rctx.lineWidth = 9;
        rctx.strokeRect(x, y, cellW, cellH);

        // Sunlit emerald moss tufts creeping over slab corners
        if (rng() > 0.3) {
          const mx = x + 6 + rng() * (cellW - 18);
          const my = y + 6 + rng() * 14;
          const rad = 12 + rng() * 20;
          const mg = actx.createRadialGradient(mx, my, 2, mx, my, rad);
          mg.addColorStop(0, 'rgba(92, 169, 53, 0.85)');
          mg.addColorStop(0.6, 'rgba(116, 186, 62, 0.52)');
          mg.addColorStop(1, 'rgba(72, 134, 44, 0)');
          actx.fillStyle = mg;
          actx.beginPath();
          actx.arc(mx, my, rad, 0, Math.PI * 2);
          actx.fill();

          rctx.fillStyle = 'rgba(242, 242, 242, 0.7)';
          rctx.beginPath();
          rctx.arc(mx, my, rad, 0, Math.PI * 2);
          rctx.fill();
        }
      }
    }

    // Subtle carved warm gold-jade ancient highland motifs on alternating stones
    const drawMotif = (ctx, cx, cy, col, lw) => {
      ctx.strokeStyle = col;
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.arc(cx, cy, 16, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - 21, cy);
      ctx.lineTo(cx + 21, cy);
      ctx.moveTo(cx, cy - 21);
      ctx.lineTo(cx, cy + 21);
      ctx.stroke();
    };
    [
      [cellW * 0.5, cellH * 0.5],
      [cellW * 2.5, cellH * 1.5],
      [cellW * 0.5, cellH * 2.5],
      [cellW * 2.5, cellH * 3.5]
    ].forEach(([mx, my]) => {
      drawMotif(actx, mx, my, 'rgba(196, 170, 96, 0.45)', 2.0);
      drawMotif(bctx, mx, my, '#444444', 3.0);
    });

    return {
      map: this.configureColorTexture(albedoC, 4, 4),
      roughnessMap: this.configureDataTexture(roughC, 4, 4),
      bumpMap: this.configureDataTexture(bumpC, 4, 4)
    };
  }

  // 1B. Painterly BotW Sunlit Emerald-Gold Grass Meadow Texture + Wildflowers
  createStylizedGrassTextures(repeatX = 14, repeatY = 14) {
    const size = 512;
    const noise = this.createTileableNoise(size, 441209, 3);
    const rng = this.makeRng(441209);

    const albedoC = document.createElement('canvas');
    const roughC = document.createElement('canvas');
    const bumpC = document.createElement('canvas');
    [albedoC, roughC, bumpC].forEach((c) => {
      c.width = size;
      c.height = size;
    });

    const actx = albedoC.getContext('2d');
    const rctx = roughC.getContext('2d');
    const bctx = bumpC.getContext('2d');

    // Sunlit BotW emerald-gold meadow base (#5ca935 .. #7ec843)
    this.paintTintedNoiseBase(actx, size, noise, [98, 168, 56], [42, 46, 22]);
    this.paintNoiseBase(rctx, size, noise, 212, 248);
    this.paintNoiseBase(bctx, size, noise, 96, 185);

    // Broad painterly sunlit yellow-green & cool emerald dappled meadow patches
    for (let i = 0; i < 34; i++) {
      const px = rng() * size;
      const py = rng() * size;
      const rad = 36 + rng() * 72;
      const sunlit = i % 2 === 0;
      const g = actx.createRadialGradient(px, py, 6, px, py, rad);
      if (sunlit) {
        g.addColorStop(0, 'rgba(154, 216, 74, 0.42)');
        g.addColorStop(1, 'rgba(154, 216, 74, 0)');
      } else {
        g.addColorStop(0, 'rgba(58, 126, 42, 0.38)');
        g.addColorStop(1, 'rgba(58, 126, 42, 0)');
      }
      actx.fillStyle = g;
      actx.beginPath();
      actx.arc(px, py, rad, 0, Math.PI * 2);
      actx.fill();
    }

    // Crisp painterly grass blade strokes (albedo + bump)
    actx.lineCap = 'round';
    bctx.lineCap = 'round';
    for (let i = 0; i < 1200; i++) {
      const x = rng() * size;
      const y = rng() * size;
      const len = 7 + rng() * 14;
      const lean = (rng() - 0.5) * 6;
      const t = rng();
      actx.strokeStyle = t > 0.65
        ? 'rgba(162, 222, 82, 0.65)'
        : (t > 0.25 ? 'rgba(92, 169, 53, 0.62)' : 'rgba(52, 114, 38, 0.58)');
      actx.lineWidth = 1.4 + rng() * 1.4;
      actx.beginPath();
      actx.moveTo(x, y);
      actx.lineTo(x + lean, y - len);
      actx.stroke();

      bctx.strokeStyle = t > 0.5 ? 'rgba(230,230,230,0.45)' : 'rgba(65,65,65,0.35)';
      bctx.lineWidth = 1.6;
      bctx.beginPath();
      bctx.moveTo(x, y);
      bctx.lineTo(x + lean, y - len);
      bctx.stroke();
    }

    // Delicate white & buttercup wildflower specks (exact BotW Hyrule Field accent!)
    for (let i = 0; i < 65; i++) {
      const fx = rng() * size;
      const fy = rng() * size;
      const r = 1.6 + rng() * 1.9;
      actx.fillStyle = i % 3 === 0 ? 'rgba(255, 232, 118, 0.92)' : 'rgba(255, 252, 240, 0.9)';
      actx.beginPath();
      actx.arc(fx, fy, r, 0, Math.PI * 2);
      actx.fill();
    }

    return {
      map: this.configureColorTexture(albedoC, repeatX, repeatY),
      roughnessMap: this.configureDataTexture(roughC, repeatX, repeatY),
      bumpMap: this.configureDataTexture(bumpC, repeatX, repeatY)
    };
  }

  // 2. God Valley Volcanic Basalt + Warm Glowing Magma Cracks
  createGodValleyFloorTextures() {
    const size = 512;
    const noise = this.createTileableNoise(size, 229913, 3);
    const rng = this.makeRng(229913);

    const albedoC = document.createElement('canvas');
    const roughC = document.createElement('canvas');
    const bumpC = document.createElement('canvas');
    const emissC = document.createElement('canvas');
    [albedoC, roughC, bumpC, emissC].forEach((c) => {
      c.width = size;
      c.height = size;
    });

    const actx = albedoC.getContext('2d');
    const rctx = roughC.getContext('2d');
    const bctx = bumpC.getContext('2d');
    const ectx = emissC.getContext('2d');

    // Warm sunlit volcanic basalt (crisp dark slate-brown, not muddy black)
    this.paintTintedNoiseBase(actx, size, noise, [64, 56, 54], [28, 24, 24]);
    this.paintNoiseBase(rctx, size, noise, 182, 236);
    this.paintNoiseBase(bctx, size, noise, 128, 228);
    ectx.fillStyle = '#000000';
    ectx.fillRect(0, 0, size, size);

    const hexR = 46;
    const hexH = hexR * Math.sqrt(3);
    const drawHex = (ctx, cx, cy, rad) => {
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        const hx = cx + Math.cos(a) * rad;
        const hy = cy + Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(hx, hy);
        else ctx.lineTo(hx, hy);
      }
      ctx.closePath();
    };

    for (let row = -1; row < 8; row++) {
      for (let col = -1; col < 9; col++) {
        const cx = col * hexR * 1.5;
        const cy = row * hexH + (col % 2 === 0 ? 0 : hexH * 0.5);
        const shade = Math.round((rng() - 0.5) * 24);
        const isDark = rng() > 0.68;

        drawHex(actx, cx, cy, hexR - 2.5);
        actx.fillStyle = isDark
          ? `rgba(${48 + shade}, ${44 + shade}, ${48 + shade}, 0.55)`
          : `rgba(${78 + shade}, ${66 + shade}, ${60 + shade}, 0.45)`;
        actx.fill();
        actx.strokeStyle = '#241818';
        actx.lineWidth = 4.5;
        actx.stroke();

        drawHex(rctx, cx, cy, hexR - 3);
        rctx.fillStyle = isDark ? 'rgba(155, 155, 155, 0.55)' : 'rgba(218, 218, 218, 0.45)';
        rctx.fill();

        drawHex(bctx, cx, cy, hexR - 3);
        bctx.fillStyle = `rgba(${185 + shade}, ${185 + shade}, ${185 + shade}, 0.35)`;
        bctx.fill();
        bctx.strokeStyle = '#141414';
        bctx.lineWidth = 5.5;
        bctx.stroke();
      }
    }

    // Warm Glowing Magma Veins
    for (let v = 0; v < 12; v++) {
      let x = rng() * size;
      let y = rng() * size;
      const pts = [[x, y]];
      for (let s = 0; s < 6; s++) {
        x += (rng() - 0.5) * 110;
        y += (rng() - 0.5) * 110;
        pts.push([x, y]);
      }

      const tracePath = (ctx) => {
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
      };

      bctx.lineCap = 'round';
      bctx.lineJoin = 'round';
      bctx.strokeStyle = '#080808';
      bctx.lineWidth = 7.5;
      tracePath(bctx);
      bctx.stroke();

      [actx, ectx].forEach((ctx, idx) => {
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = idx === 0 ? 'rgba(214, 66, 22, 0.72)' : 'rgba(232, 68, 20, 0.85)';
        ctx.lineWidth = 6.2;
        tracePath(ctx);
        ctx.stroke();

        ctx.strokeStyle = idx === 0 ? 'rgba(255, 162, 52, 0.92)' : 'rgba(255, 188, 68, 0.98)';
        ctx.lineWidth = 2.4;
        tracePath(ctx);
        ctx.stroke();
      });
    }

    return {
      map: this.configureColorTexture(albedoC, 4, 4),
      roughnessMap: this.configureDataTexture(roughC, 4, 4),
      bumpMap: this.configureDataTexture(bumpC, 4, 4),
      emissiveMap: this.configureColorTexture(emissC, 4, 4)
    };
  }

  // 3. Glass Sky Etched Sapphire Crystal + Brushed Steel Grid (crisp daylight, zero glare)
  createGlassSkyFloorTextures() {
    const size = 512;
    const noise = this.createTileableNoise(size, 771831, 3);

    const albedoC = document.createElement('canvas');
    const roughC = document.createElement('canvas');
    const bumpC = document.createElement('canvas');
    const emissC = document.createElement('canvas');
    [albedoC, roughC, bumpC, emissC].forEach((c) => {
      c.width = size;
      c.height = size;
    });

    const actx = albedoC.getContext('2d');
    const rctx = roughC.getContext('2d');
    const bctx = bumpC.getContext('2d');
    const ectx = emissC.getContext('2d');

    // Clear sky-sapphire crystal base with controlled satin roughness (no white flash glare!)
    this.paintTintedNoiseBase(actx, size, noise, [72, 146, 194], [18, 20, 22]);
    this.paintNoiseBase(rctx, size, noise, 102, 148);
    this.paintNoiseBase(bctx, size, noise, 108, 138);
    ectx.fillStyle = '#000000';
    ectx.fillRect(0, 0, size, size);

    const cells = 4;
    const step = size / cells;
    for (let r = 0; r < cells; r++) {
      for (let c = 0; c < cells; c++) {
        const x = c * step;
        const y = r * step;

        const pg = actx.createLinearGradient(x, y, x + step, y + step);
        pg.addColorStop(0, 'rgba(182, 234, 255, 0.24)');
        pg.addColorStop(0.5, 'rgba(62, 148, 204, 0.14)');
        pg.addColorStop(1, 'rgba(164, 226, 252, 0.2)');
        actx.fillStyle = pg;
        actx.fillRect(x + 8, y + 8, step - 16, step - 16);

        // Etched inner bevel
        actx.strokeStyle = 'rgba(196, 240, 255, 0.45)';
        actx.lineWidth = 1.6;
        actx.strokeRect(x + 14, y + 14, step - 28, step - 28);

        rctx.strokeStyle = '#a8a8a8';
        rctx.lineWidth = 2.6;
        rctx.strokeRect(x + 14, y + 14, step - 28, step - 28);

        bctx.strokeStyle = '#626262';
        bctx.lineWidth = 2.4;
        bctx.strokeRect(x + 14, y + 14, step - 28, step - 28);

        if ((r + c) % 2 === 0) {
          ectx.strokeStyle = 'rgba(56, 189, 248, 0.34)';
          ectx.lineWidth = 1.6;
          ectx.strokeRect(x + 14, y + 14, step - 28, step - 28);
        }

        // Brushed titanium-steel mullion frame
        actx.strokeStyle = '#2d415c';
        actx.lineWidth = 10;
        actx.strokeRect(x, y, step, step);
        actx.strokeStyle = '#6c8eb5';
        actx.lineWidth = 2.2;
        actx.strokeRect(x + 5, y + 5, step - 10, step - 10);

        rctx.strokeStyle = '#8a8a8a';
        rctx.lineWidth = 11;
        rctx.strokeRect(x, y, step, step);

        bctx.strokeStyle = '#efefef';
        bctx.lineWidth = 10;
        bctx.strokeRect(x, y, step, step);
      }
    }

    return {
      map: this.configureColorTexture(albedoC, 6, 6),
      roughnessMap: this.configureDataTexture(roughC, 6, 6),
      bumpMap: this.configureDataTexture(bumpC, 6, 6),
      emissiveMap: this.configureColorTexture(emissC, 6, 6)
    };
  }

  // ============================================================
  // SHARED NATURE HELPERS (Mossy Granite Boulders, Stylized Pines, Grass Tufts)
  // ============================================================
  createMossyBoulder(scale, seed, graniteMat, graniteLightMat, mossMat) {
    const rng = this.makeRng(seed);
    const group = new THREE.Group();

    const main = new THREE.Mesh(new THREE.DodecahedronGeometry(scale, 0), rng() > 0.45 ? graniteMat : graniteLightMat);
    main.scale.set(1.15 + rng() * 0.45, 0.68 + rng() * 0.32, 0.85 + rng() * 0.45);
    main.rotation.set((rng() - 0.5) * 0.5, rng() * Math.PI * 2, (rng() - 0.5) * 0.45);
    main.position.y = scale * 0.38;
    main.castShadow = true;
    main.receiveShadow = true;
    group.add(main);

    // Sculpted mossy cap nestled on top facet
    const moss = new THREE.Mesh(new THREE.DodecahedronGeometry(scale * 0.68, 0), mossMat);
    moss.scale.set(1.15, 0.28, 0.92);
    moss.position.set((rng() - 0.5) * scale * 0.2, scale * 0.78, (rng() - 0.5) * scale * 0.2);
    moss.rotation.y = rng() * Math.PI;
    moss.receiveShadow = true;
    group.add(moss);

    // Secondary flanking stone
    if (rng() > 0.35) {
      const sub = new THREE.Mesh(new THREE.DodecahedronGeometry(scale * 0.52, 0), graniteMat);
      sub.scale.set(1.2, 0.72, 0.9);
      sub.position.set(scale * 0.82, scale * 0.22, (rng() - 0.5) * scale * 0.6);
      sub.rotation.set(0.2, rng() * Math.PI, -0.35);
      sub.castShadow = true;
      sub.receiveShadow = true;
      group.add(sub);
    }

    return group;
  }

  createStylizedPineTree(heightScale, seed, trunkMat, darkLeafMat, midLeafMat, brightLeafMat) {
    const rng = this.makeRng(seed);
    const tree = new THREE.Group();

    const trunkH = 4.2 * heightScale;
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45 * heightScale, 0.78 * heightScale, trunkH, 6),
      trunkMat
    );
    trunk.position.y = trunkH * 0.5;
    trunk.castShadow = true;
    tree.add(trunk);

    const tiers = 4;
    const mats = [darkLeafMat, darkLeafMat, midLeafMat, brightLeafMat];
    for (let k = 0; k < tiers; k++) {
      const r = (4.1 - k * 0.78) * heightScale;
      const h = (4.8 - k * 0.45) * heightScale;
      const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), mats[k]);
      cone.position.y = trunkH * 0.72 + k * 2.55 * heightScale;
      cone.rotation.y = rng() * Math.PI;
      cone.castShadow = true;
      cone.receiveShadow = true;
      tree.add(cone);
    }

    return tree;
  }

  // ============================================================
  // BUILD DISPATCHER
  // ============================================================
  build(arenaId) {
    this.clear();
    this.currentArenaId = arenaId;
    const cfg = window.AnimeArena.ARENAS[arenaId] || window.AnimeArena.ARENAS.final_valley;
    this.radius = cfg.radius;

    if (arenaId === 'final_valley') this.buildFinalValley();
    else if (arenaId === 'god_valley') this.buildGodValley();
    else this.buildGlassSky();
  }

  // ============================================================
  // ARENA 1: THUNG LŨNG TẬN CÙNG (FLAGSHIP BOTW / ROBLOX VALLEY!)
  // ============================================================
  buildFinalValley() {
    // Crisp distant aerial-perspective haze ONLY — foreground stays 100% rich & vivid!
    this.scene.fog = new THREE.FogExp2(0xc4e5f0, 0.0022);

    // 1. Painterly Cerulean-Turquoise Sky Dome + Golden Sun + 3D Fluffy Drifting Clouds
    this.buildStylizedSkyDome('daylight');

    // 2. Natural Stylized Daylight 3-Point Lighting (Warm left-upper-front sun + Sky/Grass Hemi + Subtle Dual Rims)
    this.setupCinematicLighting({
      keyColor: 0xfff3d6,
      keyIntensity: 0.95,
      keyPos: [-56, 76, 46],
      hemiSky: 0x7cc8f8,
      hemiGround: 0x4a6b35,
      hemiIntensity: 0.48,
      coolRimColor: 0x38bdf8,
      coolRimIntensity: 0.55,
      warmRimColor: 0xffb74d,
      warmRimIntensity: 0.62
    });

    // 3. CENTRAL COMBAT FLOOR (r = 26): Weathered Highland Stone-and-Moss Clearing (roughness 0.72..0.92)
    const clearingRadius = 26;
    const stoneMaps = this.createHighlandStoneFloorTextures();
    const stoneFloorMat = new THREE.MeshStandardMaterial({
      map: stoneMaps.map,
      roughnessMap: stoneMaps.roughnessMap,
      bumpMap: stoneMaps.bumpMap,
      bumpScale: 0.28,
      roughness: 1.0,
      metalness: 0.04,
      envMapIntensity: 0.35
    });
    const combatClearing = new THREE.Mesh(
      new THREE.CylinderGeometry(clearingRadius, clearingRadius + 0.9, 0.5, 64),
      stoneFloorMat
    );
    combatClearing.position.y = -0.235; // Top cleanly flush at y = +0.015 over meadow
    combatClearing.receiveShadow = true;
    this.group.add(combatClearing);

    // Mossy Carved Stone Curbing + Subtle Warm Gold-Jade Perimeter Line around r = 26 (NOT glaring white!)
    const mossCurbMat = new THREE.MeshStandardMaterial({
      color: 0x6f7d7a,
      roughness: 0.88,
      metalness: 0.04,
      flatShading: true
    });
    const goldJadeMat = new THREE.MeshStandardMaterial({
      color: 0xc9b05a,
      emissive: 0x9e8b3a,
      emissiveIntensity: 0.42,
      roughness: 0.55,
      metalness: 0.35,
      side: THREE.DoubleSide
    });
    const clearingInlay = new THREE.Mesh(
      new THREE.RingGeometry(clearingRadius - 0.55, clearingRadius - 0.15, 72),
      goldJadeMat
    );
    clearingInlay.rotation.x = -Math.PI / 2;
    clearingInlay.position.y = 0.028;
    this.group.add(clearingInlay);

    // Subtle Center Highland Medallion
    const centerInlay = new THREE.Mesh(new THREE.RingGeometry(5.6, 6.05, 48), goldJadeMat);
    centerInlay.rotation.x = -Math.PI / 2;
    centerInlay.position.y = 0.028;
    this.group.add(centerInlay);

    // Segmented natural mossy curb stones framing the r=26 clearing
    const curbRng = this.makeRng(12031);
    const curbGeo = new THREE.BoxGeometry(2.5, 0.32, 0.95);
    for (let i = 0; i < 44; i++) {
      const ang = (i / 44) * Math.PI * 2;
      const block = new THREE.Mesh(curbGeo, mossCurbMat);
      block.position.set(
        Math.cos(ang) * (clearingRadius + 0.32),
        0.06 + (curbRng() - 0.5) * 0.04,
        Math.sin(ang) * (clearingRadius + 0.32)
      );
      block.rotation.y = -ang + Math.PI / 2;
      block.receiveShadow = true;
      this.group.add(block);
    }

    // Subtle outer playable arena boundary line (r = 56) in natural warm gold-jade
    this.createArenaBoundaryRing(this.radius, 0x94c96d, 0x63736b, {
      emissiveIntensity: 0.62,
      bandOpacity: 0.16,
      pulseAmp: 0.08,
      withPosts: false
    });

    // 4. LUSH SURROUNDING SUNLIT EMERALD-GOLD GRASS MEADOW & ROLLING HILLS (r = 25..230)
    const grassMaps = this.createStylizedGrassTextures(16, 16);
    const grassMat = new THREE.MeshStandardMaterial({
      map: grassMaps.map,
      roughnessMap: grassMaps.roughnessMap,
      bumpMap: grassMaps.bumpMap,
      bumpScale: 0.22,
      roughness: 1.0,
      metalness: 0.0,
      envMapIntensity: 0.28
    });

    // Sculpted rolling meadow terrain: perfectly flat (y = 0) across playable radius <= 58,
    // rising gently into BotW rolling green hills outside r > 58 and dipping into a river gorge at far -Z!
    const terrainGeo = new THREE.PlaneGeometry(440, 440, 84, 84);
    terrainGeo.rotateX(-Math.PI / 2);
    const tPos = terrainGeo.attributes.position;
    for (let i = 0; i < tPos.count; i++) {
      const x = tPos.getX(i);
      const z = tPos.getZ(i);
      const r = Math.hypot(x, z);
      let y = 0;
      if (r > 58) {
        const blend = Math.min(1, (r - 58) / 42);
        const smooth = blend * blend * (3 - 2 * blend);
        const rolling =
          Math.sin(x * 0.028 + 0.6) * Math.cos(z * 0.025) * 9.5 +
          Math.sin((x + z) * 0.018) * 6.5 +
          Math.cos(x * 0.055 - z * 0.04) * 3.2 +
          8.5;
        y = smooth * rolling;

        // Carve scenic river gorge basin directly behind the waterfall (|x| < 36, z < -62)
        if (z < -62 && Math.abs(x) < 42) {
          const riverMask = Math.max(0, 1 - Math.abs(x) / 42) * Math.min(1, (-62 - z) / 28);
          y = y * (1 - riverMask) - 3.2 * riverMask;
        }
      }
      tPos.setY(i, y);
    }
    terrainGeo.computeVertexNormals();
    const terrain = new THREE.Mesh(terrainGeo, grassMat);
    terrain.receiveShadow = true;
    this.group.add(terrain);

    // Helper matching the sculpted rolling hill height for placing boulders/trees flush on hills!
    const getHillY = (x, z) => {
      const r = Math.hypot(x, z);
      if (r <= 58) return 0;
      const blend = Math.min(1, (r - 58) / 42);
      const smooth = blend * blend * (3 - 2 * blend);
      const rolling =
        Math.sin(x * 0.028 + 0.6) * Math.cos(z * 0.025) * 9.5 +
        Math.sin((x + z) * 0.018) * 6.5 +
        Math.cos(x * 0.055 - z * 0.04) * 3.2 +
        8.5;
      return smooth * rolling;
    };

    // 5. SWAYING 3D STYLIZED GRASS TUFT CLUSTERS (InstancedMesh, 1 draw call, organic BotW wind waves!)
    const tuftRng = this.makeRng(51923);
    const tuftCount = 320;
    const bladeGeo = new THREE.ConeGeometry(0.36, 1.32, 4);
    bladeGeo.translate(0, 0.62, 0); // Pivot at root so blades sway from the ground!
    // Base white so instanceColor renders true vibrant sunlit BotW emerald-gold without multiplying darker!
    const bladeMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.9,
      metalness: 0.0,
      flatShading: true
    });
    const grassInst = new THREE.InstancedMesh(bladeGeo, bladeMat, tuftCount);
    grassInst.receiveShadow = true;

    const tuftData = [];
    const dummy = new THREE.Object3D();
    const tmpColor = new THREE.Color();
    const grassColors = [0x5ca935, 0x74c23e, 0x8fd149, 0x67b538, 0xa2dc58];

    for (let i = 0; i < tuftCount; i++) {
      const ang = tuftRng() * Math.PI * 2;
      // Dense meadow collar right outside the r=26 stone clearing, plus scattered across rolling meadow
      const isRimRing = i < 190;
      const dist = isRimRing
        ? clearingRadius + 0.7 + tuftRng() * 16
        : clearingRadius + 16 + tuftRng() * 56;
      const gx = Math.cos(ang) * dist;
      const gz = Math.sin(ang) * dist;
      // Keep out of river channel
      if (gz < -64 && Math.abs(gx) < 38) {
        tuftData.push({ x: gx, y: -50, z: gz, sx: 0.01, sy: 0.01, sz: 0.01, rotY: 0, phase: 0 });
        dummy.position.set(gx, -50, gz);
        dummy.scale.set(0.01, 0.01, 0.01);
        dummy.updateMatrix();
        grassInst.setMatrixAt(i, dummy.matrix);
        continue;
      }
      const gy = getHillY(gx, gz) - 0.08;
      const sx = isRimRing ? (0.75 + tuftRng() * 0.65) : (1.05 + tuftRng() * 0.95);
      const sy = isRimRing ? (0.58 + tuftRng() * 0.55) : (0.85 + tuftRng() * 0.9);
      const sz = sx;
      const rotY = tuftRng() * Math.PI * 2;
      const phase = gx * 0.08 + gz * 0.06;

      tuftData.push({ x: gx, y: gy, z: gz, sx, sy, sz, rotY, phase });
      dummy.position.set(gx, gy, gz);
      dummy.rotation.set(0, rotY, 0);
      dummy.scale.set(sx, sy, sz);
      dummy.updateMatrix();
      grassInst.setMatrixAt(i, dummy.matrix);

      tmpColor.setHex(grassColors[Math.floor(tuftRng() * grassColors.length)]);
      grassInst.setColorAt(i, tmpColor);
    }
    grassInst.instanceMatrix.needsUpdate = true;
    if (grassInst.instanceColor) grassInst.instanceColor.needsUpdate = true;
    this.group.add(grassInst);

    // 6. SCULPTED MOSSY GRANITE BOULDERS (echoing the BotW sunlit granite outcrops!)
    const graniteMat = new THREE.MeshStandardMaterial({ color: 0x768794, roughness: 0.88, metalness: 0.04, flatShading: true });
    const graniteLightMat = new THREE.MeshStandardMaterial({ color: 0x8d9ca6, roughness: 0.86, metalness: 0.04, flatShading: true });
    const boulderMossMat = new THREE.MeshStandardMaterial({ color: 0x5da636, roughness: 0.92, metalness: 0.0, flatShading: true });

    const boulderRng = this.makeRng(66217);
    const heroBoulders = [
      [-34, 24, 3.4],
      [33, 22, 4.1],
      [-46, -12, 4.8],
      [44, -18, 4.4],
      [-58, 12, 5.2],
      [56, 16, 4.9],
      [-32, -46, 4.6],
      [34, -44, 5.1],
      [62, -26, 5.8],
      [-64, -34, 5.5]
    ];
    heroBoulders.forEach(([bx, bz, sc], idx) => {
      // Keep playable center r < 30 totally unobstructed; these frame the meadow beautifully!
      const b = this.createMossyBoulder(sc, 9001 + idx * 37, graniteMat, graniteLightMat, boulderMossMat);
      b.position.set(bx, getHillY(bx, bz) - 0.35, bz);
      this.group.add(b);
    });
    for (let i = 0; i < 18; i++) {
      const ang = (i / 18) * Math.PI * 2 + (boulderRng() - 0.5) * 0.2;
      const dist = 60 + boulderRng() * 48;
      const bx = Math.cos(ang) * dist;
      const bz = Math.sin(ang) * dist;
      if (bz < -62 && Math.abs(bx) < 38) continue;
      const b = this.createMossyBoulder(2.4 + boulderRng() * 3.8, 14000 + i * 53, graniteMat, graniteLightMat, boulderMossMat);
      b.position.set(bx, getHillY(bx, bz) - 0.4, bz);
      this.group.add(b);
    }

    // 7. STYLIZED LAYERED PINE / EVERGREEN FORESTS (dense groves framing the right & valley ridges!)
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x523b28, roughness: 0.92 });
    const darkLeafMat = new THREE.MeshStandardMaterial({ color: 0x1d4a2b, roughness: 0.88, flatShading: true });
    const midLeafMat = new THREE.MeshStandardMaterial({ color: 0x2a6639, roughness: 0.86, flatShading: true });
    const brightLeafMat = new THREE.MeshStandardMaterial({ color: 0x3b7f45, roughness: 0.85, flatShading: true });

    const treeRng = this.makeRng(88312);
    // Rich pine cluster on the right meadow/slope (exact match to right side of BotW reference!)
    for (let i = 0; i < 26; i++) {
      const tx = 58 + treeRng() * 68;
      const tz = -72 + treeRng() * 116;
      const hs = 1.15 + treeRng() * 1.15;
      const tree = this.createStylizedPineTree(hs, 20000 + i * 29, trunkMat, darkLeafMat, midLeafMat, brightLeafMat);
      tree.position.set(tx, getHillY(tx, tz) - 0.5, tz);
      this.group.add(tree);
    }
    // Scenic left-side valley groves & far woodland ridges
    for (let i = 0; i < 22; i++) {
      const tx = -58 - treeRng() * 68;
      const tz = -75 + treeRng() * 115;
      const hs = 1.05 + treeRng() * 1.1;
      const tree = this.createStylizedPineTree(hs, 25000 + i * 31, trunkMat, darkLeafMat, midLeafMat, brightLeafMat);
      tree.position.set(tx, getHillY(tx, tz) - 0.5, tz);
      this.group.add(tree);
    }

    // 8. ICONIC FINAL VALLEY GORGE: TURQUOISE WATERFALL, RIVER & MOSSY HASHIRAMA / MADARA STATUES
    const cliffMat = new THREE.MeshStandardMaterial({ color: 0x6b7b85, roughness: 0.9, flatShading: true });
    const cliffMossCap = new THREE.MeshStandardMaterial({ color: 0x4f9436, roughness: 0.9, flatShading: true });

    const backCliff = new THREE.Mesh(new THREE.BoxGeometry(148, 72, 34), cliffMat);
    backCliff.position.set(0, 32, -106);
    backCliff.receiveShadow = true;
    this.group.add(backCliff);

    const backCliffCap = new THREE.Mesh(new THREE.BoxGeometry(152, 5.5, 38), cliffMossCap);
    backCliffCap.position.set(0, 70, -106);
    this.group.add(backCliffCap);

    // Sunlit Turquoise River Pool at Base of Waterfall
    const waterCanvas = document.createElement('canvas');
    waterCanvas.width = 256;
    waterCanvas.height = 256;
    const wctx = waterCanvas.getContext('2d');
    const wg = wctx.createLinearGradient(0, 0, 0, 256);
    wg.addColorStop(0, '#2aa8c9');
    wg.addColorStop(0.5, '#1e8ab0');
    wg.addColorStop(1, '#1a7599');
    wctx.fillStyle = wg;
    wctx.fillRect(0, 0, 256, 256);
    const wrng = this.makeRng(51201);
    wctx.strokeStyle = 'rgba(218, 248, 255, 0.32)';
    wctx.lineWidth = 2;
    for (let i = 0; i < 45; i++) {
      wctx.beginPath();
      wctx.ellipse(wrng() * 256, wrng() * 256, 12 + wrng() * 24, 3 + wrng() * 4, 0, 0, Math.PI * 2);
      wctx.stroke();
    }
    const waterTex = this.configureColorTexture(waterCanvas, 3, 3);
    const riverPool = new THREE.Mesh(
      new THREE.PlaneGeometry(78, 56),
      new THREE.MeshStandardMaterial({
        map: waterTex,
        roughness: 0.34,
        metalness: 0.1,
        envMapIntensity: 0.45,
        transparent: true,
        opacity: 0.92
      })
    );
    riverPool.rotation.x = -Math.PI / 2;
    riverPool.position.set(0, -1.2, -82);
    this.group.add(riverPool);

    // Turquoise-White Sunlit Waterfall Curtain
    const wfCanvas = document.createElement('canvas');
    wfCanvas.width = 256;
    wfCanvas.height = 512;
    const wfCtx = wfCanvas.getContext('2d');
    const wfGrad = wfCtx.createLinearGradient(0, 0, 256, 0);
    wfGrad.addColorStop(0, 'rgba(130, 224, 242, 0.16)');
    wfGrad.addColorStop(0.22, 'rgba(176, 236, 248, 0.78)');
    wfGrad.addColorStop(0.5, 'rgba(235, 250, 255, 0.9)');
    wfGrad.addColorStop(0.78, 'rgba(176, 236, 248, 0.78)');
    wfGrad.addColorStop(1, 'rgba(130, 224, 242, 0.16)');
    wfCtx.fillStyle = wfGrad;
    wfCtx.fillRect(0, 0, 256, 512);
    const wfRng = this.makeRng(99104);
    for (let i = 0; i < 80; i++) {
      wfCtx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.45)' : 'rgba(56,189,248,0.34)';
      wfCtx.fillRect(wfRng() * 240, wfRng() * 512, 4 + wfRng() * 10, 42 + wfRng() * 88);
    }
    const wfTex = this.configureColorTexture(wfCanvas, 1, 1);
    const waterfall = new THREE.Mesh(
      new THREE.PlaneGeometry(28, 70),
      new THREE.MeshBasicMaterial({ map: wfTex, transparent: true, opacity: 0.82, side: THREE.DoubleSide })
    );
    waterfall.position.set(0, 34, -88.2);
    this.group.add(waterfall);

    // Waterfall Foam & Soft Mist Puffs
    const mistPuffs = [];
    const mistMat = new THREE.MeshBasicMaterial({ color: 0xe6f8fc, transparent: true, opacity: 0.34 });
    for (let i = 0; i < 18; i++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(3.8 + wfRng() * 4.2, 8, 8), mistMat);
      const baseX = (wfRng() - 0.5) * 34;
      const baseZ = -84 + wfRng() * 8;
      puff.position.set(baseX, wfRng() * 6, baseZ);
      puff.userData = { baseX, baseZ, phase: wfRng() * Math.PI * 2, speed: 0.75 + wfRng() * 0.7 };
      this.group.add(puff);
      mistPuffs.push(puff);
    }

    // Monumental Weathered Daylight Statues: Hashirama (Left) & Madara (Right)
    this.buildFinalValleyStatue(-44, -80, 1, 'hashirama');
    this.buildFinalValleyStatue(44, -80, -1, 'madara');

    // 9. MULTI-LAYERED DISTANT BLUE-GREEN MOUNTAIN RIDGES (Aerial Perspective Depth!)
    const nearRidgeMat = new THREE.MeshStandardMaterial({ color: 0x5c8f68, roughness: 0.94, flatShading: true });
    const midRidgeMat = new THREE.MeshStandardMaterial({ color: 0x6f9ca3, roughness: 0.96, flatShading: true });
    const farPeakMat = new THREE.MeshStandardMaterial({ color: 0x8fb8c9, roughness: 0.98, flatShading: true });

    const ridgeSpecs = [
      // Midground sunlit sage-green mountain flanks
      [-128, 34, -120, 56, 98, 7, nearRidgeMat],
      [126, 38, -116, 58, 108, 7, nearRidgeMat],
      [142, 28, -22, 52, 84, 7, nearRidgeMat],
      [-146, 26, -18, 50, 80, 7, nearRidgeMat],
      // Mid-far alpine blue-green peaks
      [-86, 54, -168, 62, 134, 7, midRidgeMat],
      [88, 56, -166, 64, 142, 7, midRidgeMat],
      [-168, 44, -92, 60, 118, 6, midRidgeMat],
      [168, 48, -86, 62, 126, 6, midRidgeMat],
      [158, 34, 68, 56, 92, 6, midRidgeMat],
      [-160, 32, 74, 54, 88, 6, midRidgeMat],
      // Distant misty cerulean-grey highland silhouette peaks
      [-32, 68, -206, 72, 158, 7, farPeakMat],
      [42, 64, -210, 68, 152, 7, farPeakMat],
      [-132, 62, -192, 68, 146, 7, farPeakMat],
      [138, 66, -188, 70, 154, 7, farPeakMat],
      [0, 52, 198, 84, 122, 7, farPeakMat]
    ];
    ridgeSpecs.forEach(([x, y, z, rad, h, segs, mat]) => {
      const peak = new THREE.Mesh(new THREE.ConeGeometry(rad, h, segs), mat);
      peak.position.set(x, y, z);
      this.group.add(peak);
    });

    // Gentle Sunlit Floating Pollen / Meadow Motes
    const moteRng = this.makeRng(33445);
    const moteCount = 90;
    const motePos = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      motePos[i * 3] = (moteRng() - 0.5) * 105;
      motePos[i * 3 + 1] = 0.8 + moteRng() * 18;
      motePos[i * 3 + 2] = (moteRng() - 0.5) * 105;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
    const motes = new THREE.Points(
      moteGeo,
      new THREE.PointsMaterial({ color: 0xfff4bd, size: 0.34, transparent: true, opacity: 0.55 })
    );
    this.group.add(motes);

    // Smooth Per-Frame Animations (Swaying Grass Wind Waves, Waterfall, River, Mist & Sunlit Motes)
    this.updatables.push((dt, t) => {
      wfTex.offset.y += dt * 1.1;
      waterTex.offset.y -= dt * 0.05;
      waterTex.offset.x = Math.sin(t * 0.35) * 0.03;

      // Gentle BotW wind ripples across 3D grass tufts
      for (let i = 0; i < tuftCount; i++) {
        const td = tuftData[i];
        if (td.y < -20) continue;
        const sway = Math.sin(t * 1.85 + td.phase) * 0.14 + Math.sin(t * 0.8 + td.phase * 0.5) * 0.06;
        dummy.position.set(td.x, td.y, td.z);
        dummy.rotation.set(sway * 0.55, td.rotY, sway);
        dummy.scale.set(td.sx, td.sy, td.sz);
        dummy.updateMatrix();
        grassInst.setMatrixAt(i, dummy.matrix);
      }
      grassInst.instanceMatrix.needsUpdate = true;

      const arr = moteGeo.attributes.position.array;
      for (let i = 0; i < moteCount; i++) {
        arr[i * 3 + 1] += dt * 0.38;
        arr[i * 3] += Math.sin(t * 0.85 + i) * dt * 0.32;
        if (arr[i * 3 + 1] > 20) arr[i * 3 + 1] = 0.8;
      }
      moteGeo.attributes.position.needsUpdate = true;

      for (const p of mistPuffs) {
        const u = p.userData;
        p.position.y = 0.5 + ((t * u.speed + u.phase) % 1) * 9.5;
        p.position.x = u.baseX + Math.sin(t + u.phase) * 1.8;
      }
    });
  }

  buildFinalValleyStatue(x, z, faceDir, who) {
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x828c92, roughness: 0.9, flatShading: true });
    const stoneDark = new THREE.MeshStandardMaterial({ color: 0x626c73, roughness: 0.93, flatShading: true });
    const mossAccent = new THREE.MeshStandardMaterial({ color: 0x4f8c38, roughness: 0.92, flatShading: true });
    const statue = new THREE.Group();
    statue.position.set(x, 0, z);
    statue.rotation.y = faceDir > 0 ? Math.PI * 0.34 : -Math.PI * 0.34;

    const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(11, 14, 22, 8), stoneDark);
    pedestal.position.y = 11;
    statue.add(pedestal);

    const lower = new THREE.Mesh(new THREE.CylinderGeometry(6.5, 9.2, 22, 8), stoneMat);
    lower.position.y = 33;
    statue.add(lower);

    const torso = new THREE.Mesh(new THREE.BoxGeometry(13.5, 18, 8.5), stoneMat);
    torso.position.y = 52;
    statue.add(torso);

    [-8.6, 8.6].forEach((sx) => {
      const pauldron = new THREE.Mesh(new THREE.BoxGeometry(5.5, 7, 9), stoneDark);
      pauldron.position.set(sx, 57, 0);
      pauldron.rotation.z = sx < 0 ? 0.2 : -0.2;
      statue.add(pauldron);

      const pMoss = new THREE.Mesh(new THREE.BoxGeometry(5.2, 1.1, 8.2), mossAccent);
      pMoss.position.set(sx, 60.8, 0);
      statue.add(pMoss);
    });

    const arm = new THREE.Mesh(new THREE.BoxGeometry(4.2, 13, 4.2), stoneMat);
    arm.position.set(faceDir > 0 ? 7.5 : -7.5, 53, 5.5);
    arm.rotation.x = -0.55;
    statue.add(arm);
    const sealHand = new THREE.Mesh(new THREE.BoxGeometry(3.2, 6.5, 2.2), stoneMat);
    sealHand.position.set(faceDir > 0 ? 7.2 : -7.2, 60.5, 8.6);
    statue.add(sealHand);

    const arm2 = new THREE.Mesh(new THREE.BoxGeometry(4.2, 15, 4.2), stoneMat);
    arm2.position.set(faceDir > 0 ? -8.5 : 8.5, 48, 0.5);
    statue.add(arm2);

    const head = new THREE.Mesh(new THREE.BoxGeometry(7.6, 9.2, 7.6), stoneMat);
    head.position.y = 66.5;
    statue.add(head);

    if (who === 'hashirama') {
      const hairBack = new THREE.Mesh(new THREE.BoxGeometry(9.2, 17, 4.2), stoneDark);
      hairBack.position.set(0, 62, -3.5);
      statue.add(hairBack);
      const hairTop = new THREE.Mesh(new THREE.BoxGeometry(8.8, 3.2, 8.8), stoneDark);
      hairTop.position.set(0, 71.5, 0);
      statue.add(hairTop);
      const band = new THREE.Mesh(new THREE.BoxGeometry(8.2, 2.1, 8.2), stoneMat);
      band.position.set(0, 69.2, 0.2);
      statue.add(band);
    } else {
      for (let i = 0; i < 9; i++) {
        const spike = new THREE.Mesh(new THREE.ConeGeometry(2.6, 11, 5), stoneDark);
        const angle = (i / 8 - 0.5) * Math.PI * 1.1;
        spike.position.set(Math.sin(angle) * 5.2, 67 + Math.cos(angle) * 4.5, -2.5);
        spike.rotation.z = -angle * 0.9;
        spike.rotation.x = -0.35;
        statue.add(spike);
      }
      const gunbai = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 5.2, 1.8, 12), stoneDark);
      gunbai.rotation.x = Math.PI / 2;
      gunbai.position.set(0, 52, -6.2);
      statue.add(gunbai);
      const eyeMat = new THREE.MeshStandardMaterial({
        color: 0xff3b3b,
        emissive: 0xef4444,
        emissiveIntensity: 1.5
      });
      [-1.9, 1.9].forEach((ex) => {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 8), eyeMat);
        eye.position.set(ex, 67.2, 3.9);
        statue.add(eye);
      });
    }

    this.group.add(statue);
  }

  // ============================================================
  // ARENA 2: GOD VALLEY (GOLDEN-HOUR SUNSET TWIN-PEAK ISLAND)
  // ============================================================
  buildGodValley() {
    // Light warm sunset aerial fog (crisp foreground, atmospheric golden-hour distance)
    this.scene.fog = new THREE.FogExp2(0x8e6b5e, 0.0024);

    // Vibrant Golden-Hour Sunset Sky Dome + Dramatic Sunlit Clouds + 3D Clouds
    this.buildStylizedSkyDome('golden_sunset');

    // Natural Golden-Hour Daylight 3-Point Lighting
    this.setupCinematicLighting({
      keyColor: 0xffe2b8,
      keyIntensity: 0.98,
      keyPos: [-56, 72, 46],
      hemiSky: 0xffbe88,
      hemiGround: 0x45352d,
      hemiIntensity: 0.48,
      coolRimColor: 0x38bdf8,
      coolRimIntensity: 0.58,
      warmRimColor: 0xffb74d,
      warmRimIntensity: 0.65
    });

    const lightningLight = this.addLight(new THREE.PointLight(0xa5f3fc, 0, 260));
    lightningLight.position.set(0, 95, -55);

    // 1. VOLCANIC BASALT + WARM MAGMA VEINS COMBAT FLOOR (low glare, high detail)
    const gvMaps = this.createGodValleyFloorTextures();
    const plateauMat = new THREE.MeshStandardMaterial({
      map: gvMaps.map,
      roughnessMap: gvMaps.roughnessMap,
      bumpMap: gvMaps.bumpMap,
      bumpScale: 0.34,
      emissive: 0xff7b24,
      emissiveMap: gvMaps.emissiveMap,
      emissiveIntensity: 0.92,
      roughness: 1.0,
      metalness: 0.1,
      envMapIntensity: 0.42
    });
    const plateau = new THREE.Mesh(
      new THREE.CylinderGeometry(this.radius + 4.5, this.radius + 14, 10, 48),
      plateauMat
    );
    plateau.position.y = -5;
    plateau.receiveShadow = true;
    this.group.add(plateau);

    // Subtle Warm Ember Perimeter Ring
    this.createArenaBoundaryRing(this.radius, 0xf97316, 0x453836, {
      emissiveIntensity: 1.25,
      bandOpacity: 0.2,
      pulseAmp: 0.1
    });

    // Coastal Emerald Grass Patches clinging around the rocky outer cliff rim!
    const gvRng = this.makeRng(66209);
    const coastalGrassMat = new THREE.MeshStandardMaterial({
      color: 0x4f8c3a,
      roughness: 0.92,
      metalness: 0.0,
      flatShading: true
    });
    for (let i = 0; i < 20; i++) {
      const ang = (i / 20) * Math.PI * 2 + (gvRng() - 0.5) * 0.15;
      const dist = this.radius + 2.6 + gvRng() * 2.2;
      const patch = new THREE.Mesh(new THREE.CylinderGeometry(2.6 + gvRng() * 2.4, 3.2 + gvRng() * 2.4, 0.55, 7), coastalGrassMat);
      patch.position.set(Math.cos(ang) * dist, -0.1, Math.sin(ang) * dist);
      patch.scale.set(1.3, 1, 0.75);
      patch.rotation.y = -ang;
      patch.receiveShadow = true;
      this.group.add(patch);
    }

    // Deep Turquoise-Indigo Grand Line Ocean below
    const sea = new THREE.Mesh(
      new THREE.CircleGeometry(300, 48),
      new THREE.MeshStandardMaterial({
        color: 0x165a7d,
        roughness: 0.34,
        metalness: 0.28,
        envMapIntensity: 0.55
      })
    );
    sea.rotation.x = -Math.PI / 2;
    sea.position.y = -7.5;
    this.group.add(sea);

    // ICONIC GOD VALLEY SPLIT TWIN-PEAK MOUNTAINS (warm sunlit volcanic cliffs + mossy bases)
    const mountainMat = new THREE.MeshStandardMaterial({ color: 0x6e5950, roughness: 0.92, flatShading: true });
    const mountainDark = new THREE.MeshStandardMaterial({ color: 0x473a38, roughness: 0.95, flatShading: true });

    const buildCurvedPeak = (side) => {
      const peakGroup = new THREE.Group();
      const base = new THREE.Mesh(new THREE.ConeGeometry(42, 118, 7), mountainMat);
      base.position.set(side * 70, 48, -74);
      base.rotation.z = side * 0.24;
      peakGroup.add(base);

      const spire = new THREE.Mesh(new THREE.ConeGeometry(22, 68, 6), mountainDark);
      spire.position.set(side * 48, 102, -74);
      spire.rotation.z = side * 0.48;
      peakGroup.add(spire);

      const ridge = new THREE.Mesh(new THREE.ConeGeometry(30, 62, 6), mountainMat);
      ridge.position.set(side * 86, 22, -16);
      ridge.rotation.z = side * 0.12;
      peakGroup.add(ridge);

      // Sunlit coastal grass shelf on lower mountain flank
      const shelf = new THREE.Mesh(new THREE.ConeGeometry(26, 24, 6), coastalGrassMat);
      shelf.position.set(side * 78, 8, -42);
      peakGroup.add(shelf);

      this.group.add(peakGroup);
    };
    buildCurvedPeak(-1);
    buildCurvedPeak(1);

    // Warm Golden-Crimson Rift Glow between Twin Peaks
    const riftMat = new THREE.MeshBasicMaterial({
      color: 0xff7b36,
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide
    });
    const riftGlow = new THREE.Mesh(new THREE.PlaneGeometry(36, 92), riftMat);
    riftGlow.position.set(0, 38, -80);
    this.group.add(riftGlow);

    // Sunlit Jagged Rocky Sea-Cliffs, Obsidian Monoliths & Flaming Iron Braziers outside perimeter
    const cliffRockMat = new THREE.MeshStandardMaterial({ color: 0x5c4f4c, roughness: 0.88, flatShading: true });
    const ironMat = new THREE.MeshStandardMaterial({ color: 0x38343a, roughness: 0.56, metalness: 0.72 });
    const flameOuterMat = new THREE.MeshStandardMaterial({
      color: 0xff9234,
      emissive: 0xff5a14,
      emissiveIntensity: 1.55,
      transparent: true,
      opacity: 0.9
    });
    const flameCoreMat = new THREE.MeshStandardMaterial({
      color: 0xfff0a6,
      emissive: 0xffc43d,
      emissiveIntensity: 1.8
    });

    const brazierFlames = [];
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2 + 0.16;
      const dist = this.radius + 9 + gvRng() * 14;
      const h = 12 + gvRng() * 16;
      const shard = new THREE.Mesh(new THREE.ConeGeometry(3.5 + gvRng() * 2.2, h, 5), cliffRockMat);
      shard.position.set(Math.cos(ang) * dist, h * 0.36 - 4.5, Math.sin(ang) * dist);
      shard.rotation.set((gvRng() - 0.5) * 0.22, gvRng() * Math.PI, (gvRng() - 0.5) * 0.22);
      shard.castShadow = true;
      this.group.add(shard);
    }

    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const dist = this.radius + 3.4;
      const brazier = new THREE.Group();
      brazier.position.set(Math.cos(ang) * dist, 0, Math.sin(ang) * dist);

      const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 1.35, 3.2, 6), ironMat);
      stand.position.y = 1.6;
      brazier.add(stand);

      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 1.0, 1.25, 8), ironMat);
      bowl.position.y = 3.55;
      brazier.add(bowl);

      const outerFlame = new THREE.Mesh(new THREE.ConeGeometry(1.4, 3.6, 7), flameOuterMat);
      outerFlame.position.y = 5.35;
      brazier.add(outerFlame);

      const innerFlame = new THREE.Mesh(new THREE.ConeGeometry(0.7, 2.2, 6), flameCoreMat);
      innerFlame.position.y = 4.85;
      brazier.add(innerFlame);

      brazierFlames.push({ outer: outerFlame, inner: innerFlame, phase: i * 0.92 });
      this.group.add(brazier);
    }

    // Rising Golden-Orange Battle Embers
    const emberCount = 140;
    const emberPos = new Float32Array(emberCount * 3);
    for (let i = 0; i < emberCount; i++) {
      emberPos[i * 3] = (gvRng() - 0.5) * 125;
      emberPos[i * 3 + 1] = gvRng() * 44;
      emberPos[i * 3 + 2] = (gvRng() - 0.5) * 125;
    }
    const emberGeo = new THREE.BufferGeometry();
    emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
    const embers = new THREE.Points(
      emberGeo,
      new THREE.PointsMaterial({ color: 0xff9a3b, size: 0.65, transparent: true, opacity: 0.82 })
    );
    this.group.add(embers);

    this.updatables.push((dt, t) => {
      const arr = emberGeo.attributes.position.array;
      for (let i = 0; i < emberCount; i++) {
        arr[i * 3 + 1] += dt * (2.4 + (i % 4));
        arr[i * 3] += Math.sin(t * 1.4 + i) * dt * 1.1;
        if (arr[i * 3 + 1] > 48) arr[i * 3 + 1] = 0.5;
      }
      emberGeo.attributes.position.needsUpdate = true;

      plateauMat.emissiveIntensity = 0.86 + Math.sin(t * 2.1) * 0.16;
      riftMat.opacity = 0.13 + Math.sin(t * 1.8) * 0.04;

      for (const f of brazierFlames) {
        const s = 1 + Math.sin(t * 9.5 + f.phase) * 0.14 + Math.sin(t * 16.3 + f.phase) * 0.06;
        f.outer.scale.set(0.95 + Math.sin(t * 7 + f.phase) * 0.08, s, 0.95 + Math.cos(t * 7 + f.phase) * 0.08);
        f.inner.scale.set(1, 0.92 + Math.cos(t * 11 + f.phase) * 0.15, 1);
      }

      const flash = Math.sin(t * 1.7) * Math.sin(t * 7.3) > 0.95 ? 4.2 : 0;
      lightningLight.intensity = flash;
      sea.position.y = -7.5 + Math.sin(t * 1.2) * 0.45;
    });
  }

  // ============================================================
  // ARENA 3: MẶT KÍNH TRONG SUỐT (CRISP CERULEAN SKY-PALACE ARENA)
  // ============================================================
  buildGlassSky() {
    // Crisp sky-blue aerial perspective fog
    this.scene.fog = new THREE.FogExp2(0x9ad4f2, 0.0018);

    // Vivid Crisp Cerulean Sky Dome + Sunlit Clouds + Drifting 3D Sky Clouds
    this.buildStylizedSkyDome('celestial_day');

    // Natural Crisp Sky-Daylight 3-Point Lighting
    this.setupCinematicLighting({
      keyColor: 0xf7fbff,
      keyIntensity: 0.92,
      keyPos: [-52, 78, 48],
      hemiSky: 0x8fd8ff,
      hemiGround: 0x4c82ad,
      hemiIntensity: 0.48,
      coolRimColor: 0x38bdf8,
      coolRimIntensity: 0.55,
      warmRimColor: 0xffb74d,
      warmRimIntensity: 0.6
    });

    // 1. CRYSTAL-CLEAR TINTED GLASS & BRUSHED STEEL ARENA FLOOR (low glare so fighters pop cleanly!)
    const glassMaps = this.createGlassSkyFloorTextures();
    const glassMat = new THREE.MeshPhysicalMaterial({
      map: glassMaps.map,
      roughnessMap: glassMaps.roughnessMap,
      bumpMap: glassMaps.bumpMap,
      bumpScale: 0.18,
      emissive: 0x38bdf8,
      emissiveMap: glassMaps.emissiveMap,
      emissiveIntensity: 0.34,
      color: 0x62b4de,
      transparent: true,
      opacity: 0.44,
      roughness: 1.0,
      metalness: 0.2,
      reflectivity: 0.55,
      clearcoat: 0.22,
      clearcoatRoughness: 0.32,
      envMapIntensity: 0.52,
      side: THREE.DoubleSide
    });
    const glassDisk = new THREE.Mesh(
      new THREE.CylinderGeometry(this.radius, this.radius, 0.48, 72),
      glassMat
    );
    glassDisk.position.y = -0.24;
    glassDisk.receiveShadow = true;
    this.group.add(glassDisk);

    // Embedded Brushed Steel Structural Rings & Radial Spoke Beams
    const frameSteelMat = new THREE.MeshStandardMaterial({
      color: 0x324b6b,
      roughness: 0.36,
      metalness: 0.78,
      envMapIntensity: 0.85
    });
    [16, 34].forEach((r) => {
      const subRing = new THREE.Mesh(new THREE.TorusGeometry(r, 0.18, 8, 72), frameSteelMat);
      subRing.rotation.x = Math.PI / 2;
      subRing.position.y = -0.05;
      this.group.add(subRing);
    });
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, this.radius * 2), frameSteelMat);
      spoke.position.y = -0.14;
      spoke.rotation.y = ang;
      this.group.add(spoke);
    }

    const gridHelper = new THREE.PolarGridHelper(this.radius, 16, 8, 64, 0x52c4eb, 0x2f98cf);
    gridHelper.position.y = 0.028;
    gridHelper.material.transparent = true;
    gridHelper.material.opacity = 0.24;
    this.group.add(gridHelper);

    // Crisp Luminous Sky-Cyan Perimeter Boundary Ring
    this.createArenaBoundaryRing(this.radius, 0x38bdf8, 0x344c6b, {
      emissiveIntensity: 1.25,
      bandOpacity: 0.2,
      pulseAmp: 0.1
    });

    // Spinning Sacred Geometry Center Ring
    const centerRing = new THREE.Mesh(
      new THREE.RingGeometry(8.4, 9.0, 6),
      new THREE.MeshStandardMaterial({
        color: 0x7dd3fc,
        emissive: 0x38bdf8,
        emissiveIntensity: 1.18,
        transparent: true,
        opacity: 0.66,
        side: THREE.DoubleSide
      })
    );
    centerRing.rotation.x = -Math.PI / 2;
    centerRing.position.y = 0.04;
    this.group.add(centerRing);

    // 2. DISTANT FLOATING SKY-MOUNTAIN PEAKS & CRYSTAL SPIRES IN CERULEAN AERIAL HAZE
    const gsRng = this.makeRng(55027);
    const islandRockMat = new THREE.MeshStandardMaterial({ color: 0x6f8496, roughness: 0.88, flatShading: true });
    const islandGrassMat = new THREE.MeshStandardMaterial({ color: 0x62b046, roughness: 0.9, flatShading: true });
    const crystalMat = new THREE.MeshPhysicalMaterial({
      color: 0x8be0fa,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.28,
      transparent: true,
      opacity: 0.62,
      roughness: 0.18,
      metalness: 0.18,
      clearcoat: 0.45
    });

    const floatingIslands = [];
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2 + 0.22;
      const dist = this.radius + 36 + gsRng() * 64;
      const baseY = -6 + gsRng() * 34;
      const scale = 0.85 + gsRng() * 0.95;

      const isl = new THREE.Group();
      isl.position.set(Math.cos(ang) * dist, baseY, Math.sin(ang) * dist);

      // Inverted conical floating mountain underside
      const under = new THREE.Mesh(new THREE.ConeGeometry(13 * scale, 24 * scale, 7), islandRockMat);
      under.rotation.x = Math.PI;
      under.position.y = -11 * scale;
      isl.add(under);

      // Lush emerald grass cap + sky crystal spire rising from the floating peak
      const topCap = new THREE.Mesh(new THREE.CylinderGeometry(13.2 * scale, 11.8 * scale, 2.8 * scale, 7), islandGrassMat);
      topCap.position.y = 1.2 * scale;
      isl.add(topCap);

      const spire = new THREE.Mesh(new THREE.OctahedronGeometry(3.8 * scale, 0), crystalMat);
      spire.scale.set(0.75, 2.5, 0.75);
      spire.position.y = 9.5 * scale;
      isl.add(spire);

      isl.userData = { baseY, phase: i * 1.1 };
      this.group.add(isl);
      floatingIslands.push(isl);
    }

    // Sleek Floating Brushed-Steel & Crystal Sky Pylons right outside perimeter
    const steelPylonMat = new THREE.MeshStandardMaterial({
      color: 0x2c425e,
      roughness: 0.3,
      metalness: 0.8,
      envMapIntensity: 0.8
    });
    const cyanStripMat = new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      emissive: 0x22d3ee,
      emissiveIntensity: 1.4,
      roughness: 0.2
    });
    const goldStripMat = new THREE.MeshStandardMaterial({
      color: 0xfde68a,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.35,
      roughness: 0.2
    });

    const pylons = [];
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2 + Math.PI / 6;
      const dist = this.radius + 11 + (i % 2) * 4;
      const baseY = 5.5 + (i % 2) * 3.0;
      const pylon = new THREE.Group();
      pylon.position.set(Math.cos(ang) * dist, baseY, Math.sin(ang) * dist);
      pylon.rotation.y = -ang + Math.PI / 2;

      const h = 20 + (i % 2) * 5;
      const body = new THREE.Mesh(new THREE.BoxGeometry(2.8, h, 2.2), steelPylonMat);
      pylon.add(body);

      const topTip = new THREE.Mesh(new THREE.ConeGeometry(2.0, 4.8, 4), steelPylonMat);
      topTip.position.y = h / 2 + 2.4;
      topTip.rotation.y = Math.PI / 4;
      pylon.add(topTip);

      const botTip = new THREE.Mesh(new THREE.ConeGeometry(1.9, 5.6, 4), steelPylonMat);
      botTip.position.y = -h / 2 - 2.8;
      botTip.rotation.x = Math.PI;
      botTip.rotation.y = Math.PI / 4;
      pylon.add(botTip);

      const stripMat = i % 2 === 0 ? cyanStripMat : goldStripMat;
      [-1.35, 1.35].forEach((nx) => {
        const strip = new THREE.Mesh(new THREE.BoxGeometry(0.22, h * 0.84, 0.28), stripMat);
        strip.position.set(nx, 0, 1.05);
        pylon.add(strip);
      });

      pylon.userData = { baseY, phase: i * 0.95 };
      this.group.add(pylon);
      pylons.push(pylon);
    }

    // Floating Sunlit Crystal Prisms around perimeter
    const shards = [];
    for (let i = 0; i < 20; i++) {
      const ang = (i / 20) * Math.PI * 2;
      const dist = this.radius + 6 + gsRng() * 16;
      const shard = new THREE.Mesh(new THREE.OctahedronGeometry(1.3 + gsRng() * 2.4, 0), crystalMat);
      shard.scale.set(0.7, 2.2 + gsRng() * 1.5, 0.38);
      const baseY = -6 + gsRng() * 24;
      shard.position.set(Math.cos(ang) * dist, baseY, Math.sin(ang) * dist);
      shard.userData = { baseY, phase: gsRng() * Math.PI * 2, rotSpeed: (gsRng() - 0.5) * 0.55 };
      this.group.add(shard);
      shards.push(shard);
    }

    // BRIGHT SUNLIT FLUFFY CLOUD SEA DIRECTLY BELOW THE TRANSPARENT GLASS FLOOR
    const clouds = [];
    const cloudMat = new THREE.MeshStandardMaterial({
      color: 0xf7fbff,
      emissive: 0x5c8eb8,
      emissiveIntensity: 0.25,
      transparent: true,
      opacity: 0.78,
      roughness: 0.95
    });
    for (let i = 0; i < 34; i++) {
      const cg = new THREE.Group();
      const puffs = 3 + Math.floor(gsRng() * 3);
      for (let p = 0; p < puffs; p++) {
        const s = new THREE.Mesh(new THREE.SphereGeometry(7 + gsRng() * 7.5, 10, 8), cloudMat);
        s.scale.set(1.25, 0.38, 1.1);
        s.position.set((p - 1) * 7.5, (gsRng() - 0.5) * 2.2, (gsRng() - 0.5) * 6.5);
        cg.add(s);
      }
      cg.position.set((gsRng() - 0.5) * 260, -16 - gsRng() * 32, (gsRng() - 0.5) * 260);
      cg.userData = { speed: 1.8 + gsRng() * 2.4 };
      this.group.add(cg);
      clouds.push(cg);
    }

    this.updatables.push((dt, t) => {
      centerRing.rotation.z = t * 0.25;
      cyanStripMat.emissiveIntensity = 1.38 + Math.sin(t * 2.4) * 0.14;
      goldStripMat.emissiveIntensity = 1.32 + Math.cos(t * 2.4) * 0.14;

      for (const isl of floatingIslands) {
        isl.position.y = isl.userData.baseY + Math.sin(t * 0.65 + isl.userData.phase) * 1.1;
      }
      for (const py of pylons) {
        py.position.y = py.userData.baseY + Math.sin(t * 0.95 + py.userData.phase) * 1.25;
      }
      for (const s of shards) {
        s.position.y = s.userData.baseY + Math.sin(t * 1.1 + s.userData.phase) * 1.6;
        s.rotation.y += dt * s.userData.rotSpeed;
      }
      for (const c of clouds) {
        c.position.x += dt * c.userData.speed;
        if (c.position.x > 140) c.position.x = -140;
      }
    });
  }

  update(dt, elapsed) {
    for (const fn of this.updatables) fn(dt, elapsed);
  }
}

window.AnimeArena.ArenaBuilder = ArenaBuilder;
