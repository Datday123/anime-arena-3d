// ============================================================
// ANIME MULTIVERSE CLASH 3D — 3 Iconic 3D Arenas
// 1. Thung Lũng Tận Cùng (Naruto - Final Valley)
// 2. God Valley (One Piece - Twin-Peak Split Island)
// 3. Mặt Kính Trong Suốt (Transparent Sky Glass Arena)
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
          if (Array.isArray(child.material)) child.material.forEach((m) => m.dispose());
          else child.material.dispose();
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

  createSkyDome(topColor, midColor, bottomColor, withStars = false) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, topColor);
    grad.addColorStop(0.52, midColor);
    grad.addColorStop(1, bottomColor);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    if (withStars) {
      for (let i = 0; i < 450; i++) {
        const x = Math.random() * 512;
        const y = Math.random() * 512;
        const r = Math.random() * 1.6 + 0.3;
        ctx.fillStyle = `rgba(255,255,255,${0.35 + Math.random() * 0.65})`;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      // Subtle aurora bands
      const aur = ctx.createLinearGradient(0, 80, 512, 220);
      aur.addColorStop(0, 'rgba(34,211,238,0)');
      aur.addColorStop(0.3, 'rgba(56,189,248,0.22)');
      aur.addColorStop(0.6, 'rgba(168,85,247,0.22)');
      aur.addColorStop(1, 'rgba(34,211,238,0)');
      ctx.fillStyle = aur;
      ctx.fillRect(0, 90, 512, 130);
    }

    const tex = new THREE.CanvasTexture(canvas);
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(360, 28, 20),
      new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, depthWrite: false })
    );
    this.group.add(sky);
    return sky;
  }

  createArenaBoundaryRing(radius, colorHex) {
    const ringGeo = new THREE.RingGeometry(radius - 0.65, radius, 96);
    const ringMat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.06;
    this.group.add(ring);
    return ring;
  }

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
  // ARENA 1: THUNG LŨNG TẬN CÙNG (FINAL VALLEY — NARUTO)
  // ============================================================
  buildFinalValley() {
    this.scene.fog = new THREE.FogExp2(0x8bb6cf, 0.0042);
    this.createSkyDome('#1e4e8c', '#6bb6d8', '#d7e9f2', false);

    // Sun, Sky Fill & Anime Rim Backlight (2048px soft shadows + glossy highlights!)
    const hemi = this.addLight(new THREE.HemisphereLight(0xe0f5ff, 0x3b5347, 0.95));
    hemi.position.set(0, 80, 0);
    const sun = this.addLight(new THREE.DirectionalLight(0xfff4dc, 1.5));
    sun.position.set(45, 95, -50);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.bias = -0.0004;
    sun.shadow.camera.near = 10;
    sun.shadow.camera.far = 260;
    sun.shadow.camera.left = -75;
    sun.shadow.camera.right = 75;
    sun.shadow.camera.top = 75;
    sun.shadow.camera.bottom = -75;
    // Crisp Anime Rim Backlight for gleaming armor & hair edge separation!
    const rimLight = this.addLight(new THREE.DirectionalLight(0xbbeeff, 0.72));
    rimLight.position.set(-55, 42, 65);

    // Glowing Sun disc
    const sunDisc = new THREE.Mesh(
      new THREE.SphereGeometry(12, 20, 20),
      new THREE.MeshBasicMaterial({ color: 0xfff7cc })
    );
    sunDisc.position.set(75, 130, -150);
    this.group.add(sunDisc);

    // Water Arena Surface (Chakra water walking)
    const waterCanvas = document.createElement('canvas');
    waterCanvas.width = 512;
    waterCanvas.height = 512;
    const wctx = waterCanvas.getContext('2d');
    const wg = wctx.createRadialGradient(256, 256, 20, 256, 256, 256);
    wg.addColorStop(0, '#1e88b8');
    wg.addColorStop(0.6, '#14628d');
    wg.addColorStop(1, '#0c3e5e');
    wctx.fillStyle = wg;
    wctx.fillRect(0, 0, 512, 512);
    wctx.strokeStyle = 'rgba(186,230,253,0.18)';
    wctx.lineWidth = 2;
    for (let i = 0; i < 65; i++) {
      wctx.beginPath();
      const x = Math.random() * 512;
      const y = Math.random() * 512;
      wctx.ellipse(x, y, 16 + Math.random() * 34, 4 + Math.random() * 6, 0, 0, Math.PI * 2);
      wctx.stroke();
    }
    const waterTex = new THREE.CanvasTexture(waterCanvas);
    waterTex.wrapS = waterTex.wrapT = THREE.RepeatWrapping;
    waterTex.repeat.set(4, 4);

    // Glossy Reflective Water Surface with Procedural Ripple Bump & High IBL Env Reflection!
    const waterMat = new THREE.MeshPhysicalMaterial({
      map: waterTex,
      bumpMap: waterTex,
      bumpScale: 0.14,
      color: 0x2692c4,
      roughness: 0.09,
      metalness: 0.28,
      clearcoat: 0.95,
      clearcoatRoughness: 0.08,
      envMapIntensity: 1.65,
      transparent: true,
      opacity: 0.92
    });
    const water = new THREE.Mesh(new THREE.CircleGeometry(150, 64), waterMat);
    water.rotation.x = -Math.PI / 2;
    water.receiveShadow = true;
    this.group.add(water);

    // Drifting Sunlit Mist & Golden Light Motes across Final Valley!
    const moteCount = 120;
    const motePos = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      motePos[i * 3] = (Math.random() - 0.5) * 115;
      motePos[i * 3 + 1] = 1 + Math.random() * 26;
      motePos[i * 3 + 2] = (Math.random() - 0.5) * 115;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
    const motes = new THREE.Points(
      moteGeo,
      new THREE.PointsMaterial({ color: 0xfff8d6, size: 0.42, transparent: true, opacity: 0.65 })
    );
    this.group.add(motes);
    this.updatables.push((dt, t) => {
      waterTex.offset.x = t * 0.015;
      waterTex.offset.y = Math.sin(t * 0.25) * 0.02;
      const arr = moteGeo.attributes.position.array;
      for (let i = 0; i < moteCount; i++) {
        arr[i * 3 + 1] += dt * 0.55;
        arr[i * 3] += Math.sin(t * 0.9 + i) * dt * 0.35;
        if (arr[i * 3 + 1] > 28) arr[i * 3 + 1] = 1.0;
      }
      moteGeo.attributes.position.needsUpdate = true;
    });

    // Subtle riverbed beneath water
    const bed = new THREE.Mesh(
      new THREE.CircleGeometry(150, 48),
      new THREE.MeshStandardMaterial({ color: 0x0b2a3d, roughness: 0.95 })
    );
    bed.rotation.x = -Math.PI / 2;
    bed.position.y = -2.2;
    this.group.add(bed);

    this.createArenaBoundaryRing(this.radius, 0x7dd3fc);

    // Massive Back Canyon Cliff + Waterfall
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x565c61, roughness: 0.92, flatShading: true });
    const darkRockMat = new THREE.MeshStandardMaterial({ color: 0x3b4046, roughness: 0.95, flatShading: true });
    const mossMat = new THREE.MeshStandardMaterial({ color: 0x2f5e3e, roughness: 0.9, flatShading: true });

    // Back waterfall cliff wall
    const cliffWall = new THREE.Mesh(new THREE.BoxGeometry(195, 88, 36), rockMat);
    cliffWall.position.set(0, 38, -84);
    cliffWall.receiveShadow = true;
    this.group.add(cliffWall);

    // Side canyon cliffs encircling the gorge
    const sideSpecs = [
      [-82, 34, -52, 48, 84, 58],
      [82, 34, -52, 48, 84, 58],
      [-92, 24, 10, 42, 62, 72],
      [92, 24, 10, 42, 62, 72],
      [-86, 18, 72, 46, 48, 56],
      [86, 18, 72, 46, 48, 56]
    ];
    sideSpecs.forEach(([x, y, z, w, h, d], idx) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), idx % 2 === 0 ? rockMat : darkRockMat);
      mesh.position.set(x, y, z);
      mesh.rotation.y = (idx % 2 === 0 ? 1 : -1) * 0.14;
      this.group.add(mesh);
      // Moss cap
      const cap = new THREE.Mesh(new THREE.BoxGeometry(w + 2, 4.5, d + 2), mossMat);
      cap.position.set(x, y + h / 2 + 1.5, z);
      cap.rotation.y = mesh.rotation.y;
      this.group.add(cap);
    });

    // Stylized Pine Trees on cliff ridges
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4b3621, roughness: 0.9 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x1e4d2b, roughness: 0.85, flatShading: true });
    for (let i = 0; i < 24; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const tx = side * (62 + Math.random() * 28);
      const tz = -72 + Math.random() * 110;
      const ty = tz < -25 ? 77 : 56;
      const tree = new THREE.Group();
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.9, 5, 6), trunkMat);
      trunk.position.y = 2.5;
      tree.add(trunk);
      for (let k = 0; k < 3; k++) {
        const cone = new THREE.Mesh(new THREE.ConeGeometry(4.2 - k * 0.9, 5.5, 7), leafMat);
        cone.position.y = 5.5 + k * 3.2;
        tree.add(cone);
      }
      tree.position.set(tx, ty, tz);
      this.group.add(tree);
    }

    // Colossal Central Waterfall Curtain
    const wfCanvas = document.createElement('canvas');
    wfCanvas.width = 256;
    wfCanvas.height = 512;
    const wfCtx = wfCanvas.getContext('2d');
    const wfGrad = wfCtx.createLinearGradient(0, 0, 256, 0);
    wfGrad.addColorStop(0, 'rgba(186,230,253,0.2)');
    wfGrad.addColorStop(0.2, 'rgba(224,242,254,0.88)');
    wfGrad.addColorStop(0.5, 'rgba(255,255,255,0.96)');
    wfGrad.addColorStop(0.8, 'rgba(224,242,254,0.88)');
    wfGrad.addColorStop(1, 'rgba(186,230,253,0.2)');
    wfCtx.fillStyle = wfGrad;
    wfCtx.fillRect(0, 0, 256, 512);
    for (let i = 0; i < 90; i++) {
      wfCtx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.55)' : 'rgba(56,189,248,0.35)';
      wfCtx.fillRect(Math.random() * 240, Math.random() * 512, 4 + Math.random() * 10, 40 + Math.random() * 90);
    }
    const wfTex = new THREE.CanvasTexture(wfCanvas);
    wfTex.wrapS = wfTex.wrapT = THREE.RepeatWrapping;
    const waterfall = new THREE.Mesh(
      new THREE.PlaneGeometry(34, 82),
      new THREE.MeshBasicMaterial({ map: wfTex, transparent: true, opacity: 0.9, side: THREE.DoubleSide })
    );
    waterfall.position.set(0, 41, -65.2);
    this.group.add(waterfall);

    // Waterfall Foam & Mist Clouds at Base
    const mistGroup = new THREE.Group();
    const mistPuffs = [];
    const mistMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.42 });
    for (let i = 0; i < 24; i++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(4 + Math.random() * 5, 10, 10), mistMat);
      const baseX = (Math.random() - 0.5) * 40;
      const baseZ = -62 + Math.random() * 10;
      puff.position.set(baseX, Math.random() * 8, baseZ);
      puff.userData = { baseX, baseZ, phase: Math.random() * Math.PI * 2, speed: 0.8 + Math.random() * 0.9 };
      mistGroup.add(puff);
      mistPuffs.push(puff);
    }
    this.group.add(mistGroup);

    // TWO ICONIC MONUMENTAL STATUES: HASHIRAMA (LEFT) & MADARA (RIGHT)
    this.buildFinalValleyStatue(-40, -54, 1, 'hashirama');
    this.buildFinalValleyStatue(40, -54, -1, 'madara');

    // Scattered shallow rocks near arena perimeter
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2;
      if (Math.abs(Math.cos(ang)) < 0.25 && Math.sin(ang) < 0) continue;
      const r = this.radius + 3 + Math.random() * 8;
      const rock = new THREE.Mesh(
        new THREE.DodecahedronGeometry(2.5 + Math.random() * 3.5, 0),
        darkRockMat
      );
      rock.position.set(Math.cos(ang) * r, 0.8, Math.sin(ang) * r);
      rock.scale.y = 0.55;
      this.group.add(rock);
    }

    this.updatables.push((dt, t) => {
      wfTex.offset.y += dt * 1.15;
      waterTex.offset.y -= dt * 0.04;
      waterTex.offset.x = Math.sin(t * 0.35) * 0.04;
      for (const p of mistPuffs) {
        const u = p.userData;
        p.position.y = 1.5 + ((t * u.speed + u.phase) % 1) * 11;
        p.position.x = u.baseX + Math.sin(t + u.phase) * 2.2;
      }
    });
  }

  buildFinalValleyStatue(x, z, faceDir, who) {
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x7c8287, roughness: 0.92, flatShading: true });
    const stoneDark = new THREE.MeshStandardMaterial({ color: 0x5c6268, roughness: 0.95, flatShading: true });
    const statue = new THREE.Group();
    statue.position.set(x, 0, z);
    // Face slightly toward the opponent statue & center gorge
    statue.rotation.y = faceDir > 0 ? Math.PI * 0.36 : -Math.PI * 0.36;

    // Massive Stone Cliff Pedestal
    const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(11, 14, 22, 8), stoneDark);
    pedestal.position.y = 11;
    statue.add(pedestal);

    // Lower Robe & Armored Skirt
    const lower = new THREE.Mesh(new THREE.CylinderGeometry(6.5, 9.2, 22, 8), stoneMat);
    lower.position.y = 33;
    statue.add(lower);

    // Layered Sengoku Armor Plates on Torso
    const torso = new THREE.Mesh(new THREE.BoxGeometry(13.5, 18, 8.5), stoneMat);
    torso.position.y = 52;
    statue.add(torso);

    // Pauldrons (Shoulder Armor)
    [-8.6, 8.6].forEach((sx) => {
      const pauldron = new THREE.Mesh(new THREE.BoxGeometry(5.5, 7, 9), stoneDark);
      pauldron.position.set(sx, 57, 0);
      pauldron.rotation.z = sx < 0 ? 0.2 : -0.2;
      statue.add(pauldron);
    });

    // Raised Iconic Confrontation Seal Hand!
    const arm = new THREE.Mesh(new THREE.BoxGeometry(4.2, 13, 4.2), stoneMat);
    arm.position.set(faceDir > 0 ? 7.5 : -7.5, 53, 5.5);
    arm.rotation.x = -0.55;
    statue.add(arm);
    const sealHand = new THREE.Mesh(new THREE.BoxGeometry(3.2, 6.5, 2.2), stoneMat);
    sealHand.position.set(faceDir > 0 ? 7.2 : -7.2, 60.5, 8.6);
    statue.add(sealHand);

    // Other arm resting
    const arm2 = new THREE.Mesh(new THREE.BoxGeometry(4.2, 15, 4.2), stoneMat);
    arm2.position.set(faceDir > 0 ? -8.5 : 8.5, 48, 0.5);
    statue.add(arm2);

    // Carved Head
    const head = new THREE.Mesh(new THREE.BoxGeometry(7.6, 9.2, 7.6), stoneMat);
    head.position.y = 66.5;
    statue.add(head);

    if (who === 'hashirama') {
      // Hashirama's long straight dark-stone hair & Konoha headband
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
      // Madara's iconic wild spiky hair + Gunbai war fan on back + faint crimson eyes
      for (let i = 0; i < 9; i++) {
        const spike = new THREE.Mesh(new THREE.ConeGeometry(2.6, 11, 5), stoneDark);
        const angle = (i / 8 - 0.5) * Math.PI * 1.1;
        spike.position.set(Math.sin(angle) * 5.2, 67 + Math.cos(angle) * 4.5, -2.5);
        spike.rotation.z = -angle * 0.9;
        spike.rotation.x = -0.35;
        statue.add(spike);
      }
      // Gunbai Fan on back
      const gunbai = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 5.2, 1.8, 12), stoneDark);
      gunbai.rotation.x = Math.PI / 2;
      gunbai.position.set(0, 52, -6.2);
      statue.add(gunbai);
      // Faint glowing Sharingan stone eyes
      const eyeMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
      [-1.9, 1.9].forEach((ex) => {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 8), eyeMat);
        eye.position.set(ex, 67.2, 3.9);
        statue.add(eye);
      });
    }

    this.group.add(statue);
  }

  // ============================================================
  // ARENA 2: GOD VALLEY (ONE PIECE — SPLIT TWIN-PEAK ISLAND)
  // ============================================================
  buildGodValley() {
    this.scene.fog = new THREE.FogExp2(0x3a1c22, 0.0048);
    this.createSkyDome('#140818', '#5e1d26', '#d95b26', false);

    // Dramatic Storm-Sunset Lighting
    this.addLight(new THREE.HemisphereLight(0xffa463, 0x2a1419, 0.85));
    const sun = this.addLight(new THREE.DirectionalLight(0xffa458, 1.55));
    sun.position.set(-55, 72, -60);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.bias = -0.0004;
    sun.shadow.camera.left = -75;
    sun.shadow.camera.right = 75;
    sun.shadow.camera.top = 75;
    sun.shadow.camera.bottom = -75;
    // Cool violet-blue rim backlight contrasting the fiery God Valley sky!
    const gvRim = this.addLight(new THREE.DirectionalLight(0x93c5fd, 0.72));
    gvRim.position.set(55, 40, 60);

    const lightningLight = this.addLight(new THREE.PointLight(0xa5f3fc, 0, 260));
    lightningLight.position.set(0, 95, -55);

    // Cracked Volcanic/Stone Plateau Combat Floor
    const floorCanvas = document.createElement('canvas');
    floorCanvas.width = 512;
    floorCanvas.height = 512;
    const fctx = floorCanvas.getContext('2d');
    fctx.fillStyle = '#3e3533';
    fctx.fillRect(0, 0, 512, 512);
    // Rocky grain
    for (let i = 0; i < 650; i++) {
      fctx.fillStyle = i % 3 === 0 ? 'rgba(82,70,66,0.45)' : 'rgba(28,22,22,0.45)';
      fctx.fillRect(Math.random() * 512, Math.random() * 512, 6 + Math.random() * 14, 6 + Math.random() * 14);
    }
    // Glowing lava/battle cracks
    fctx.strokeStyle = 'rgba(255,102,26,0.68)';
    fctx.lineWidth = 3.0;
    for (let c = 0; c < 14; c++) {
      fctx.beginPath();
      let cx = Math.random() * 512;
      let cy = Math.random() * 512;
      fctx.moveTo(cx, cy);
      for (let s = 0; s < 5; s++) {
        cx += (Math.random() - 0.5) * 90;
        cy += (Math.random() - 0.5) * 90;
        fctx.lineTo(cx, cy);
      }
      fctx.stroke();
    }
    const floorTex = new THREE.CanvasTexture(floorCanvas);
    floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
    floorTex.repeat.set(3, 3);

    const plateau = new THREE.Mesh(
      new THREE.CylinderGeometry(64, 72, 10, 40),
      new THREE.MeshStandardMaterial({
        map: floorTex,
        bumpMap: floorTex,
        bumpScale: 0.22,
        roughness: 0.72,
        metalness: 0.14,
        envMapIntensity: 0.85
      })
    );
    plateau.position.y = -5;
    plateau.receiveShadow = true;
    this.group.add(plateau);

    this.createArenaBoundaryRing(this.radius, 0xf97316);

    // Dark Grand Line Ocean Surrounding God Valley
    const sea = new THREE.Mesh(
      new THREE.CircleGeometry(280, 48),
      new THREE.MeshStandardMaterial({ color: 0x0f2438, roughness: 0.3, metalness: 0.4 })
    );
    sea.rotation.x = -Math.PI / 2;
    sea.position.y = -7.5;
    this.group.add(sea);

    // ICONIC GOD VALLEY SPLIT TWIN-PEAK MOUNTAINS!
    const mountainMat = new THREE.MeshStandardMaterial({ color: 0x4b3b38, roughness: 0.94, flatShading: true });
    const mountainDark = new THREE.MeshStandardMaterial({ color: 0x2c2222, roughness: 0.96, flatShading: true });

    const buildCurvedPeak = (side) => {
      const peakGroup = new THREE.Group();
      // Main massive fang-like mountain leaning inward over the split canyon
      const base = new THREE.Mesh(new THREE.ConeGeometry(42, 118, 7), mountainMat);
      base.position.set(side * 66, 48, -68);
      base.rotation.z = side * 0.24;
      peakGroup.add(base);

      // Upper hooked spire leaning toward center split
      const spire = new THREE.Mesh(new THREE.ConeGeometry(22, 68, 6), mountainDark);
      spire.position.set(side * 44, 102, -68);
      spire.rotation.z = side * 0.48;
      peakGroup.add(spire);

      // Secondary rocky ridge flanking the arena
      const ridge = new THREE.Mesh(new THREE.ConeGeometry(30, 62, 6), mountainDark);
      ridge.position.set(side * 78, 22, -16);
      ridge.rotation.z = side * 0.12;
      peakGroup.add(ridge);

      this.group.add(peakGroup);
    };
    buildCurvedPeak(-1);
    buildCurvedPeak(1);

    // Glowing Fiery Rift between the Twin Peaks
    const riftGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(36, 90),
      new THREE.MeshBasicMaterial({ color: 0xff5a1f, transparent: true, opacity: 0.16, side: THREE.DoubleSide })
    );
    riftGlow.position.set(0, 38, -74);
    this.group.add(riftGlow);

    // Broken Ancient Ruins & Stone Pillars around perimeter
    const ruinMat = new THREE.MeshStandardMaterial({ color: 0x8f857d, roughness: 0.88, flatShading: true });
    for (let i = 0; i < 14; i++) {
      const ang = (i / 14) * Math.PI * 2;
      const dist = this.radius + 1.8;
      const h = 5 + Math.random() * 11;
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.9, h, 8), ruinMat);
      pillar.position.set(Math.cos(ang) * dist, h / 2 - 0.5, Math.sin(ang) * dist);
      pillar.rotation.z = (Math.random() - 0.5) * 0.28;
      pillar.castShadow = true;
      this.group.add(pillar);
    }

    // Rising Battle Ember Particles
    const emberCount = 160;
    const emberPos = new Float32Array(emberCount * 3);
    for (let i = 0; i < emberCount; i++) {
      emberPos[i * 3] = (Math.random() - 0.5) * 125;
      emberPos[i * 3 + 1] = Math.random() * 48;
      emberPos[i * 3 + 2] = (Math.random() - 0.5) * 125;
    }
    const emberGeo = new THREE.BufferGeometry();
    emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
    const embers = new THREE.Points(
      emberGeo,
      new THREE.PointsMaterial({ color: 0xff8c2b, size: 0.75, transparent: true, opacity: 0.85 })
    );
    this.group.add(embers);

    this.updatables.push((dt, t) => {
      const arr = emberGeo.attributes.position.array;
      for (let i = 0; i < emberCount; i++) {
        arr[i * 3 + 1] += dt * (2.6 + (i % 4));
        arr[i * 3] += Math.sin(t * 1.4 + i) * dt * 1.2;
        if (arr[i * 3 + 1] > 52) arr[i * 3 + 1] = 0.5;
      }
      emberGeo.attributes.position.needsUpdate = true;
      // Occasional distant storm lightning flash
      const flash = Math.sin(t * 1.7) * Math.sin(t * 7.3) > 0.94 ? 5.5 : 0;
      lightningLight.intensity = flash;
      sea.position.y = -7.5 + Math.sin(t * 1.2) * 0.5;
    });
  }

  // ============================================================
  // ARENA 3: MẶT KÍNH TRONG SUỐT (TRANSPARENT CRYSTAL GLASS ARENA)
  // ============================================================
  buildGlassSky() {
    this.scene.fog = new THREE.FogExp2(0x09162e, 0.0022);
    this.createSkyDome('#05091a', '#0f254a', '#1d4d7a', true);

    // Crisp Celestial Lighting (2048px soft shadows + Anime Rim Backlight!)
    this.addLight(new THREE.HemisphereLight(0xc8f2ff, 0x2b1d52, 1.0));
    const dir = this.addLight(new THREE.DirectionalLight(0xe8f9ff, 1.5));
    dir.position.set(35, 85, 45);
    dir.castShadow = true;
    dir.shadow.mapSize.set(2048, 2048);
    dir.shadow.bias = -0.0004;
    dir.shadow.camera.left = -70;
    dir.shadow.camera.right = 70;
    dir.shadow.camera.top = 70;
    dir.shadow.camera.bottom = -70;
    const glassRim = this.addLight(new THREE.DirectionalLight(0xfef08a, 0.65));
    glassRim.position.set(-45, 38, -55);

    const underGlow = this.addLight(new THREE.PointLight(0x38bdf8, 1.4, 140));
    underGlow.position.set(0, -18, 0);

    // TRANSPARENT GLASS ARENA FLOOR (Crystal mirror clearcoat + real IBL reflections!)
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xb8f3ff,
      transparent: true,
      opacity: 0.24,
      roughness: 0.04,
      metalness: 0.18,
      reflectivity: 1.0,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      envMapIntensity: 2.1,
      side: THREE.DoubleSide
    });
    const glassDisk = new THREE.Mesh(new THREE.CylinderGeometry(this.radius, this.radius, 0.45, 64), glassMat);
    glassDisk.position.y = -0.225;
    glassDisk.receiveShadow = true;
    this.group.add(glassDisk);

    // Subtle Etched Glass Pane Grid (makes transparent surface depth crystal-clear!)
    const gridHelper = new THREE.PolarGridHelper(this.radius, 16, 8, 64, 0x67e8f9, 0x38bdf8);
    gridHelper.position.y = 0.03;
    gridHelper.material.transparent = true;
    gridHelper.material.opacity = 0.34;
    this.group.add(gridHelper);

    // Outer Crystal Rim & Glowing Trim Ring
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(this.radius, 0.55, 12, 96),
      new THREE.MeshStandardMaterial({
        color: 0xe0f2fe,
        emissive: 0x38bdf8,
        emissiveIntensity: 0.85,
        roughness: 0.1,
        metalness: 0.8
      })
    );
    rim.rotation.x = Math.PI / 2;
    this.group.add(rim);

    // Inner Glowing Sacred Geometry Center Ring
    const centerRing = new THREE.Mesh(
      new THREE.RingGeometry(8.5, 9.1, 6),
      new THREE.MeshBasicMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.48, side: THREE.DoubleSide })
    );
    centerRing.rotation.x = -Math.PI / 2;
    centerRing.position.y = 0.04;
    this.group.add(centerRing);

    // FLOATING SHATTERED GLASS SHARDS & CRYSTAL PRISMS AROUND PERIMETER
    const shards = [];
    const shardMat = new THREE.MeshPhysicalMaterial({
      color: 0xd8f8ff,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.22,
      transparent: true,
      opacity: 0.52,
      roughness: 0.05,
      metalness: 0.25,
      clearcoat: 1.0
    });
    for (let i = 0; i < 28; i++) {
      const ang = (i / 28) * Math.PI * 2;
      const dist = this.radius + 5 + Math.random() * 18;
      const shard = new THREE.Mesh(
        new THREE.OctahedronGeometry(1.4 + Math.random() * 3.2, 0),
        shardMat
      );
      shard.scale.set(0.7, 2.2 + Math.random() * 1.8, 0.35);
      const baseY = -8 + Math.random() * 26;
      shard.position.set(Math.cos(ang) * dist, baseY, Math.sin(ang) * dist);
      shard.userData = { baseY, phase: Math.random() * Math.PI * 2, rotSpeed: (Math.random() - 0.5) * 0.6 };
      this.group.add(shard);
      shards.push(shard);
    }

    // DRIFTING CLOUDS VISIBLE DIRECTLY BELOW THE TRANSPARENT GLASS FLOOR!
    const clouds = [];
    const cloudMat = new THREE.MeshStandardMaterial({
      color: 0xcfe9ff,
      emissive: 0x1e3a5f,
      emissiveIntensity: 0.35,
      transparent: true,
      opacity: 0.42,
      roughness: 1
    });
    for (let i = 0; i < 32; i++) {
      const cg = new THREE.Group();
      const puffs = 3 + Math.floor(Math.random() * 3);
      for (let p = 0; p < puffs; p++) {
        const s = new THREE.Mesh(new THREE.SphereGeometry(6 + Math.random() * 7, 10, 8), cloudMat);
        s.scale.y = 0.38;
        s.position.set((p - 1) * 7, (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 6);
        cg.add(s);
      }
      cg.position.set((Math.random() - 0.5) * 240, -18 - Math.random() * 38, (Math.random() - 0.5) * 240);
      cg.userData = { speed: 1.8 + Math.random() * 2.5 };
      this.group.add(cg);
      clouds.push(cg);
    }

    // DEEP COSMIC STARFIELD BELOW & AROUND THE GLASS ARENA
    const starCount = 600;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      starPos[i * 3] = (Math.random() - 0.5) * 320;
      starPos[i * 3 + 1] = -95 + Math.random() * 210;
      starPos[i * 3 + 2] = (Math.random() - 0.5) * 320;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const stars = new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({ color: 0xe0f2fe, size: 0.9, transparent: true, opacity: 0.85 })
    );
    this.group.add(stars);

    this.updatables.push((dt, t) => {
      centerRing.rotation.z = t * 0.25;
      stars.rotation.y = t * 0.012;
      for (const s of shards) {
        s.position.y = s.userData.baseY + Math.sin(t * 1.1 + s.userData.phase) * 1.8;
        s.rotation.y += dt * s.userData.rotSpeed;
      }
      for (const c of clouds) {
        c.position.x += dt * c.userData.speed;
        if (c.position.x > 130) c.position.x = -130;
      }
    });
  }

  update(dt, elapsed) {
    for (const fn of this.updatables) fn(dt, elapsed);
  }
}

window.AnimeArena.ArenaBuilder = ArenaBuilder;
