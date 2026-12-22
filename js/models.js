// ============================================================
// ANIME MULTIVERSE CLASH 3D — Upgraded Arena-Scaled 3D Models & Forms
// Supports:
//  1) Online .GLB anime models with strict arena-fit scale & pivot clamping
//  2) Refined sculpted 3D rigs for all 6 heroes (Goku, Luffy, Naruto,
//     Gilgamesh, Sung Jin-Woo, Saber) + live multi-form transformations!
// ============================================================
window.AnimeArena = window.AnimeArena || {};

class CharacterModelFactory {
  constructor() {
    this.preferOnlineGLB = false;
    this.targetHeight = 2.55;
    this.toonGradient = this.createToonGradient();
    this.inkOutlineMat = new THREE.MeshBasicMaterial({ color: 0x09090b, side: THREE.BackSide });
  }

  // 3-step sharp anime cel-shading ramp (bright highlight -> vibrant midtone -> deep shadow)
  createToonGradient() {
    const data = new Uint8Array([
      85, 85, 85, 255,
      175, 175, 175, 255,
      255, 255, 255, 255
    ]);
    const tex = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
    tex.minFilter = THREE.NearestFilter;
    tex.magFilter = THREE.NearestFilter;
    tex.needsUpdate = true;
    return tex;
  }

  // Sculpted CURVED & TAPERED 3D Anime Hair Blade (replaces stiff straight cones!)
  createCurvedHairLock(length, width, curveAmount, material, withOutline = true) {
    const segsY = 7;
    const geo = new THREE.CylinderGeometry(0.012, width, length, 5, segsY, false);
    geo.translate(0, length / 2, 0);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const t = Math.max(0, Math.min(1, y / length));
      // Natural anime blade taper (plump near root/mid, razor sharp at tip!)
      const profile = Math.sin(Math.pow(1 - t, 0.72) * Math.PI * 0.85) + (1 - t) * 0.35;
      const sx = x * profile * 1.12;
      const sz = z * profile * 0.76;
      // Graceful parabolic bend along Z/X
      const bend = curveAmount * t * t;
      pos.setXYZ(i, sx, y, sz + bend);
    }
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, material);
    mesh.castShadow = true;
    if (withOutline) {
      const outline = new THREE.Mesh(geo, this.inkOutlineMat);
      outline.scale.set(1.07, 1.02, 1.07);
      mesh.add(outline);
    }
    return mesh;
  }

  // Add subtle inverted-hull anime ink outline to any box/cylinder mesh
  addInkOutline(mesh, pad = 1.045) {
    const out = new THREE.Mesh(mesh.geometry, this.inkOutlineMat);
    out.scale.setScalar(pad);
    mesh.add(out);
    return out;
  }

  // Soft glowing anime Flame Aura billboard texture (like Roblox SSJ3 / ASTD aura!)
  createFlameAuraTexture(innerHex, outerHex) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 384;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 256, 384);
    const grad = ctx.createRadialGradient(128, 220, 12, 128, 200, 140);
    grad.addColorStop(0, innerHex);
    grad.addColorStop(0.45, outerHex);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(128, 12);
    ctx.quadraticCurveTo(185, 85, 226, 175);
    ctx.quadraticCurveTo(248, 270, 196, 365);
    ctx.lineTo(60, 365);
    ctx.quadraticCurveTo(8, 270, 30, 175);
    ctx.quadraticCurveTo(71, 85, 128, 12);
    ctx.closePath();
    ctx.fill();
    // Sharp inner flame tongues
    ctx.fillStyle = innerHex;
    ctx.globalAlpha = 0.55;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(128 + i * 28, 350);
      ctx.quadraticCurveTo(128 + i * 38, 180, 128 + i * 22, 42 + Math.abs(i) * 32);
      ctx.quadraticCurveTo(128 + i * 14, 180, 128 + i * 10, 350);
      ctx.fill();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  // Jagged electric zig-zag lightning bolts (SSJ2 / SSJ3 / SSJ4!)
  createZigZagLightningGroup(colorHex = 0x7dd3fc) {
    const grp = new THREE.Group();
    const mat = new THREE.LineBasicMaterial({ color: colorHex, transparent: true, opacity: 0.95 });
    for (let b = 0; b < 7; b++) {
      const pts = [];
      const baseAng = (b / 7) * Math.PI * 2;
      const r = 0.72 + (b % 2) * 0.25;
      for (let s = 0; s <= 6; s++) {
        const y = -0.25 + (s / 6) * 2.15;
        const jitterA = baseAng + (s % 2 === 0 ? 0.22 : -0.22);
        const jitterR = r + (s % 2 === 0 ? 0.14 : -0.08);
        pts.push(new THREE.Vector3(Math.cos(jitterA) * jitterR, y, Math.sin(jitterA) * jitterR));
      }
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), mat);
      grp.add(line);
    }
    return grp;
  }

  setCustomModelFile(charId, file) {
    const url = URL.createObjectURL(file);
    this.customModelUrls[charId] = url;
    return url;
  }

  async resolveOnlineModelUrl(charId) {
    if (this.customModelUrls[charId]) return this.customModelUrls[charId];
    // Goku now uses the dedicated Roblox R6 ASTD multi-form anime model by default!
    if (charId === 'goku') return null;
    if (!this.preferOnlineGLB) return null;
    if (charId in this.onlineUrlCache) return this.onlineUrlCache[charId];

    const cfg = window.AnimeArena.CHARACTERS[charId];
    if (!cfg || !cfg.onlineModelHints || !cfg.onlineModelHints.githubRepo) {
      this.onlineUrlCache[charId] = null;
      return null;
    }

    const repo = cfg.onlineModelHints.githubRepo;
    const keywords = cfg.onlineModelHints.keywords || [charId];

    try {
      const apiUrl = `https://api.github.com/repos/${repo}/git/trees/main?recursive=1`;
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 3200);
      const res = await fetch(apiUrl, { signal: ctrl.signal });
      clearTimeout(timer);
      if (res.ok) {
        const data = await res.json();
        const glbFiles = (data.tree || []).filter((item) => item.path && item.path.toLowerCase().endsWith('.glb'));
        const match = glbFiles.find((item) => keywords.some((kw) => item.path.toLowerCase().includes(kw)));
        if (match) {
          const encoded = match.path.split('/').map(encodeURIComponent).join('/');
          const resolved = `https://cdn.jsdelivr.net/gh/${repo}@main/${encoded}`;
          this.onlineUrlCache[charId] = resolved;
          return resolved;
        }
      }
    } catch (_) {}

    this.onlineUrlCache[charId] = null;
    return null;
  }

  // Strictly normalize external online .GLB so it fits cleanly inside the arena
  async attachExternalGLB(charId, fighterVisual, onStatus) {
    if (!this.gltfLoader) return false;
    const url = await this.resolveOnlineModelUrl(charId);
    if (!url) {
      if (onStatus) onStatus('rig');
      return false;
    }

    try {
      if (onStatus) onStatus('loading');
      const gltf = await new Promise((resolve, reject) => {
        this.gltfLoader.load(url, resolve, undefined, reject);
      });

      const model = gltf.scene;
      // Wrap inside a clean container so we NEVER overwrite model's internal Blender/FBX root scale!
      const normGroup = new THREE.Group();
      normGroup.add(model);

      let mixer = null;
      if (gltf.animations && gltf.animations.length > 0) {
        mixer = new THREE.AnimationMixer(model);
        mixer.clipAction(gltf.animations[0]).play();
        mixer.update(0.016);
      }

      model.traverse((obj) => {
        if (obj.isMesh) {
          obj.castShadow = true;
          obj.receiveShadow = true;
        }
      });

      // Measure TRUE GPU-rendered world bounding box (handles SkinnedMesh bone scales accurately!)
      const computeTrueBox = (rootObj) => {
        rootObj.updateMatrixWorld(true);
        const box = new THREE.Box3();
        const v = new THREE.Vector3();
        rootObj.traverse((obj) => {
          if (!obj.isMesh || !obj.geometry || !obj.geometry.attributes.position) return;
          const posAttr = obj.geometry.attributes.position;
          const count = posAttr.count;
          const step = Math.max(1, Math.floor(count / 350));
          if (obj.isSkinnedMesh && obj.skeleton && typeof obj.boneTransform === 'function') {
            obj.skeleton.update();
            for (let i = 0; i < count; i += step) {
              v.fromBufferAttribute(posAttr, i);
              obj.boneTransform(i, v);
              v.applyMatrix4(obj.matrixWorld);
              if (Number.isFinite(v.x) && Number.isFinite(v.y) && Number.isFinite(v.z)) {
                box.expandByPoint(v);
              }
            }
          } else {
            obj.geometry.computeBoundingBox();
            if (obj.geometry.boundingBox) {
              box.union(obj.geometry.boundingBox.clone().applyMatrix4(obj.matrixWorld));
            }
          }
        });
        return box.isEmpty() ? new THREE.Box3().setFromObject(rootObj) : box;
      };

      const rawBox = computeTrueBox(normGroup);
      const size = new THREE.Vector3();
      rawBox.getSize(size);

      const safeY = Math.max(size.y, 0.001);
      const safeHoriz = Math.max(size.x, size.z, 0.001);
      const scaleByHeight = this.targetHeight / safeY;
      const scaleByWidth = this.maxFootprint / safeHoriz;
      const finalScale = Math.min(scaleByHeight, scaleByWidth * 1.15);

      // Scale outer wrapper cleanly (never overwrites internal Blender/FBX scale!)
      normGroup.scale.setScalar(finalScale);

      // Re-measure true skinned box after scaling & ground feet exactly to y = 0
      const finalBox = computeTrueBox(normGroup);
      const finalSize = new THREE.Vector3();
      finalBox.getSize(finalSize);
      if (finalSize.y > this.targetHeight * 1.06 && Number.isFinite(finalSize.y)) {
        normGroup.scale.multiplyScalar(this.targetHeight / finalSize.y);
      }

      const groundedBox = computeTrueBox(normGroup);
      const center = new THREE.Vector3();
      groundedBox.getCenter(center);
      normGroup.position.x -= center.x;
      normGroup.position.z -= center.z;
      normGroup.position.y -= groundedBox.min.y;

      const glbWrap = new THREE.Group();
      glbWrap.add(normGroup);

      if (fighterVisual.glbRoot) fighterVisual.root.remove(fighterVisual.glbRoot);
      fighterVisual.glbRoot = glbWrap;
      fighterVisual.root.add(glbWrap);
      if (mixer) fighterVisual.glbMixer = mixer;

      fighterVisual.hasGLB = true;
      // Show GLB in Base form; switch smoothly to sculpted form rig when transformed so SSJ/Gears/Kurama look authentic!
      const showGlbNow = fighterVisual.formIndex === 0;
      fighterVisual.glbRoot.visible = showGlbNow;
      fighterVisual.rigRoot.visible = !showGlbNow;
      fighterVisual.usingGLB = showGlbNow;

      if (onStatus) onStatus('glb');
      return true;
    } catch (err) {
      console.warn(`[ModelLoader] Fallback to sculpted rig for ${charId}:`, err);
      if (onStatus) onStatus('rig');
      return false;
    }
  }

  createFaceTexture(options) {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = options.skin || '#f6cfa8';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = 'rgba(180,110,75,0.12)';
    ctx.fillRect(0, 198, 256, 58);

    // Eyebrows
    ctx.strokeStyle = options.browColor || '#1a1a1a';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(54, 96);
    ctx.lineTo(106, 108);
    ctx.moveTo(202, 96);
    ctx.lineTo(150, 108);
    ctx.stroke();

    const drawEye = (cx) => {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(cx, 128, 22, 16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#111827';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(cx, 130, 22, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
      ctx.fillStyle = options.eyeColor || '#1e293b';
      ctx.beginPath();
      ctx.arc(cx, 129, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = options.eyeGlow || '#09090b';
      ctx.beginPath();
      ctx.arc(cx, 129, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(cx - 4, 123, 3.8, 0, Math.PI * 2);
      ctx.fill();
    };
    drawEye(82);
    drawEye(174);

    if (options.scar) {
      // Luffy's iconic cheek scar under left eye
      ctx.strokeStyle = '#7f1d1d';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(154, 152);
      ctx.quadraticCurveTo(176, 160, 198, 150);
      ctx.stroke();
      ctx.lineWidth = 2.5;
      [164, 176, 188].forEach((sx) => {
        ctx.beginPath();
        ctx.moveTo(sx, 148);
        ctx.lineTo(sx, 160);
        ctx.stroke();
      });
    }

    if (options.whiskers) {
      ctx.strokeStyle = '#5c3c24';
      ctx.lineWidth = 4;
      for (let w = 0; w < 3; w++) {
        const y = 148 + w * 11;
        ctx.beginPath();
        ctx.moveTo(30, y);
        ctx.lineTo(66, y + 3);
        ctx.moveTo(226, y);
        ctx.lineTo(190, y + 3);
        ctx.stroke();
      }
    }

    ctx.strokeStyle = '#5a2d22';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    if (options.smirk) {
      ctx.moveTo(104, 184);
      ctx.quadraticCurveTo(132, 196, 156, 178);
    } else {
      ctx.moveTo(108, 185);
      ctx.quadraticCurveTo(128, 189, 148, 184);
    }
    ctx.stroke();

    const tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    return tex;
  }

  // Create complete fighter visual scaled accurately to 3.15 units tall
  createFighterVisual(charId, autoLoadOnline = true, onModelStatus = null) {
    const cfg = window.AnimeArena.CHARACTERS[charId] || window.AnimeArena.CHARACTERS.goku;
    const root = new THREE.Group();
    const rigRoot = new THREE.Group();
    // Sleek anime fighter proportion (~2.55 units tall, matching normalized online GLBs!)
    rigRoot.scale.setScalar(0.76);
    root.add(rigRoot);

    const skinMat = new THREE.MeshToonMaterial({ color: charId === 'jinwoo' ? 0xf5dbc8 : 0xf4caa2 });

    const hips = new THREE.Group();
    hips.position.y = 1.68;
    rigRoot.add(hips);

    const torso = new THREE.Group();
    hips.add(torso);

    const headGroup = new THREE.Group();
    headGroup.position.set(0, 1.04, 0);
    torso.add(headGroup);

    const leftArm = new THREE.Group();
    leftArm.position.set(-0.54, 0.85, 0);
    torso.add(leftArm);

    const rightArm = new THREE.Group();
    rightArm.position.set(0.54, 0.85, 0);
    torso.add(rightArm);

    const leftLeg = new THREE.Group();
    leftLeg.position.set(-0.23, -0.04, 0);
    hips.add(leftLeg);

    const rightLeg = new THREE.Group();
    rightLeg.position.set(0.23, -0.04, 0);
    hips.add(rightLeg);

    const extra = {
      hairMeshes: [],
      chestMeshes: [],
      armMeshes: [],
      legMeshes: [],
      r6FaceMesh: null,
      r6TorsoMesh: null,
      astdBackAura: null,
      ssj1Spikes: null,
      ssj2Bangs: null,
      ssj3Mane: null,
      ssj4Tail: null,
      ssjLightning: null,
      kuramaTails: [],
      sageCloak: null,
      eightTailsSkeleton: null,
      luffyGear3Fists: [],
      luffyScarf: null,
      luffyHat: null,
      babylonPortals: [],
      eaWeapon: null,
      immortalDome: null,
      guardShield: null,
      auraRings: []
    };

    if (charId === 'dummy') {
      return this.createStrawDummyVisual();
    }

    if (charId === 'goku') {
      // EXACT FLUSH ROBLOX R6 PROPORTIONS (2:2:1 Torso, 1:2:1 Arms & Legs — ZERO GAPS!)
      hips.position.y = 1.12;
      headGroup.position.set(0, 1.06, 0);
      leftArm.position.set(-0.78, 1.04, 0);
      rightArm.position.set(0.78, 1.04, 0);
      leftLeg.position.set(-0.26, 0.0, 0);
      rightLeg.position.set(0.26, 0.0, 0);
      rigRoot.scale.setScalar(0.92);
      this.dressGokuR6ASTD(torso, headGroup, leftArm, rightArm, leftLeg, rightLeg, extra);
    } else if (charId === 'luffy') {
      // EXACT FLUSH ROBLOX R6 PROPORTIONS FOR LUFFY (Base -> Gear 3 -> Boundman -> Snakeman -> Gear 5!)
      hips.position.y = 1.12;
      headGroup.position.set(0, 1.06, 0);
      leftArm.position.set(-0.78, 1.04, 0);
      rightArm.position.set(0.78, 1.04, 0);
      leftLeg.position.set(-0.26, 0.0, 0);
      rightLeg.position.set(0.26, 0.0, 0);
      rigRoot.scale.setScalar(0.92);
      this.dressLuffyR6(torso, headGroup, leftArm, rightArm, leftLeg, rightLeg, extra);
    } else if (charId === 'gilgamesh') {
      // EXACT FLUSH ROBLOX R6 PROPORTIONS FOR ABA GILGAMESH (Golden Babylonian Armor + King's Throne!)
      hips.position.y = 1.12;
      headGroup.position.set(0, 1.06, 0);
      leftArm.position.set(-0.78, 1.04, 0);
      rightArm.position.set(0.78, 1.04, 0);
      leftLeg.position.set(-0.26, 0.0, 0);
      rightLeg.position.set(0.26, 0.0, 0);
      rigRoot.scale.setScalar(0.93);
      this.dressGilgameshR6(torso, headGroup, leftArm, rightArm, leftLeg, rightLeg, extra);
    } else if (charId === 'jinwoo') {
      // EXACT FLUSH ROBLOX R6 PROPORTIONS FOR SUNG JIN-WOO (Dark Rolled Shirt + Messy Bangs + Violet Eyes + Kasaka Dagger!)
      hips.position.y = 1.12;
      headGroup.position.set(0, 1.06, 0);
      leftArm.position.set(-0.78, 1.04, 0);
      rightArm.position.set(0.78, 1.04, 0);
      leftLeg.position.set(-0.26, 0.0, 0);
      rightLeg.position.set(0.26, 0.0, 0);
      rigRoot.scale.setScalar(0.92);
      this.dressJinWooR6(torso, headGroup, leftArm, rightArm, leftLeg, rightLeg, extra);
    } else {
      const faceMap = {
        luffy: { eyeColor: '#111827', browColor: '#111827', smirk: true, scar: true },
        naruto: { eyeColor: '#0284c7', browColor: '#d97706', whiskers: true, smirk: true },
        gilgamesh: { skin: '#fae0cb', eyeColor: '#dc2626', eyeGlow: '#ef4444', browColor: '#ca8a04', smirk: true },
        jinwoo: { skin: '#e2b997', eyeColor: '#a78bfa', eyeGlow: '#e9d5ff', browColor: '#09090b', smirk: false },
        saber: { skin: '#fce1cc', eyeColor: '#10b981', browColor: '#ca8a04', smirk: false }
      };
      const faceTex = this.createFaceTexture(faceMap[charId] || faceMap.luffy);
      const headMats = [skinMat, skinMat, skinMat, skinMat, new THREE.MeshToonMaterial({ map: faceTex }), skinMat];
      const headMesh = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.68, 0.62), headMats);
      headMesh.position.y = 0.34;
      headMesh.castShadow = true;
      headGroup.add(headMesh);

      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.2, 8), skinMat);
      neck.position.y = 0.02;
      headGroup.add(neck);

      if (charId === 'luffy') this.dressLuffy(torso, headGroup, leftArm, rightArm, leftLeg, rightLeg, skinMat, extra);
      else if (charId === 'naruto') this.dressNaruto(torso, headGroup, leftArm, rightArm, leftLeg, rightLeg, skinMat, extra);
      else if (charId === 'gilgamesh') this.dressGilgamesh(torso, headGroup, leftArm, rightArm, leftLeg, rightLeg, skinMat, extra);
      else this.dressSaber(torso, headGroup, leftArm, rightArm, leftLeg, rightLeg, skinMat, extra);
    }

    // Contact shadow disc directly beneath feet for crisp spatial grounding
    const contactShadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.85, 24),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.32, depthWrite: false })
    );
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = 0.04;
    root.add(contactShadow);

    // Subtle team/character ground ring
    const groundRing = new THREE.Mesh(
      new THREE.RingGeometry(0.76, 0.96, 32),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(cfg.themeColor),
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide
      })
    );
    groundRing.rotation.x = -Math.PI / 2;
    groundRing.position.y = 0.06;
    root.add(groundRing);

    // Dynamic Form Power Aura Shell
    const auraShell = new THREE.Mesh(
      new THREE.ConeGeometry(1.12, 3.0, 14, 1, true),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(cfg.glowColor),
        transparent: true,
        opacity: 0.0,
        side: THREE.DoubleSide
      })
    );
    auraShell.position.y = 1.55;
    root.add(auraShell);

    // Block / Guard Shield
    const guardShield = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1.62, 1),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(cfg.accentColor),
        transparent: true,
        opacity: 0,
        wireframe: true
      })
    );
    guardShield.position.y = 1.45;
    root.add(guardShield);
    extra.guardShield = guardShield;

    // Gilgamesh Immortal / One-Shot Divine Aura Dome (HP <= 30%!)
    const immortalDome = new THREE.Mesh(
      new THREE.SphereGeometry(1.92, 18, 14),
      new THREE.MeshBasicMaterial({
        color: 0xfacc15,
        transparent: true,
        opacity: 0,
        wireframe: true
      })
    );
    immortalDome.position.y = 1.5;
    root.add(immortalDome);
    extra.immortalDome = immortalDome;

    const visual = {
      charId,
      root,
      rigRoot,
      glbRoot: null,
      glbMixer: null,
      hasGLB: false,
      usingGLB: false,
      formIndex: 0,
      parts: { hips, torso, headGroup, leftArm, rightArm, leftLeg, rightLeg },
      extra,
      auraShell,
      groundRing,
      awakened: false
    };

    return visual;
  }

  // =========================================================================
  // 1. SON GOKU — HIGH-GRADE ROBLOX R6 ANIME (Base @iamphel | SSJ1-2 @JohnJoh_n
  //    | SSJ3 @Sabertooth11123 | SSJ4 Kovegu IV!)
  // =========================================================================
  createGokuASTDFace(formIndex) {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d');

    // Warm Dragon Ball anime skin
    ctx.fillStyle = '#f5c79e';
    ctx.fillRect(0, 0, 512, 512);
    // Subtle chin/jaw shadow
    ctx.fillStyle = 'rgba(185, 112, 68, 0.18)';
    ctx.fillRect(0, 410, 512, 102);

    // TIGHT front-facing center (x = 256 ± 56) so eyes never look stretched on cylinder!
    const cx = 256;
    const isSSJ12 = formIndex === 1 || formIndex === 2;
    const isSSJ3 = formIndex === 3;
    const isSSJ4 = formIndex === 4;
    const isUI = formIndex === 5;

    const irisColor = isUI ? '#cbd5e1' : ((isSSJ12 || isSSJ3) ? '#14b8a6' : (isSSJ4 ? '#facc15' : '#09090b'));
    const irisBright = isUI ? '#ffffff' : ((isSSJ12 || isSSJ3) ? '#5eead4' : (isSSJ4 ? '#fef08a' : '#27272a'));
    const browColor = isSSJ12 ? '#e5c158' : '#09090b';

    // Intense anime hatch lines between brows (Kovegu IV / DBZ style!)
    ctx.strokeStyle = '#6b3b20';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx - 5, 224); ctx.lineTo(cx - 5, 252);
    ctx.moveTo(cx + 5, 224); ctx.lineTo(cx + 5, 252);
    ctx.stroke();

    if (isSSJ3) {
      // SSJ3 iconic heavy protruding brow ridge — NO EYEBROWS!
      ctx.fillStyle = 'rgba(155, 88, 48, 0.48)';
      ctx.beginPath();
      ctx.moveTo(cx - 64, 212);
      ctx.lineTo(cx, 240);
      ctx.lineTo(cx + 64, 212);
      ctx.lineTo(cx + 62, 236);
      ctx.lineTo(cx, 256);
      ctx.lineTo(cx - 62, 236);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#4a2511';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(cx - 62, 222); ctx.lineTo(cx - 7, 246);
      ctx.moveTo(cx + 62, 222); ctx.lineTo(cx + 7, 246);
      ctx.stroke();
    } else {
      // Sharp V-angled Dragon Ball brows meeting tightly near nose bridge!
      ctx.fillStyle = browColor;
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 2.5;
      [-1, 1].forEach((side) => {
        ctx.beginPath();
        ctx.moveTo(cx + side * 8, 244);
        ctx.lineTo(cx + side * 62, 214);
        ctx.lineTo(cx + side * 64, 226);
        ctx.lineTo(cx + side * 9, 254);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      });
    }

    // Tight, Fierce DBZ Anime Eyes
    [-1, 1].forEach((side) => {
      const ex = cx + side * 34;
      const ey = 264;

      // SSJ4 iconic crimson-red eyeliner rim!
      if (isSSJ4) {
        ctx.fillStyle = '#dc2626';
        ctx.beginPath();
        ctx.moveTo(ex - side * 24, ey - 10);
        ctx.lineTo(ex + side * 26, ey - 20);
        ctx.lineTo(ex + side * 22, ey + 18);
        ctx.lineTo(ex - side * 20, ey + 15);
        ctx.closePath();
        ctx.fill();
      }

      // Crisp white eye sclera
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(ex - side * 19, ey - 6);
      ctx.lineTo(ex + side * 22, ey - 14);
      ctx.lineTo(ex + side * 18, ey + 11);
      ctx.lineTo(ex - side * 17, ey + 10);
      ctx.closePath();
      ctx.fill();

      // Thick black comic eyeliner
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 5.5;
      ctx.beginPath();
      ctx.moveTo(ex - side * 20, ey - 6);
      ctx.lineTo(ex + side * 23, ey - 15);
      ctx.stroke();
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(ex - side * 17, ey + 10);
      ctx.lineTo(ex + side * 18, ey + 11);
      ctx.stroke();

      // Sharp iris + pinpoint pupil + catchlight
      ctx.fillStyle = irisColor;
      ctx.beginPath();
      ctx.arc(ex - side * 2, ey + 1, 9.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = irisBright;
      ctx.beginPath();
      ctx.arc(ex - side * 2, ey + 2.5, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#09090b';
      ctx.beginPath();
      ctx.arc(ex - side * 2, ey + 1, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex - side * 4.5, ey - 3, 2.5, 0, Math.PI * 2);
      ctx.fill();
    });

    // Minimal sharp DBZ nose line
    ctx.strokeStyle = '#5c3118';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(cx, 286);
    ctx.lineTo(cx - 5, 308);
    ctx.lineTo(cx + 4, 310);
    ctx.stroke();

    // Tight serious mouth / confident smirk
    ctx.strokeStyle = '#1f0d06';
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    if (formIndex === 0) {
      ctx.moveTo(cx - 18, 342);
      ctx.quadraticCurveTo(cx + 2, 348, cx + 22, 336);
    } else if (isSSJ4) {
      ctx.moveTo(cx - 19, 344);
      ctx.quadraticCurveTo(cx + 4, 352, cx + 24, 336);
    } else {
      ctx.moveTo(cx - 18, 344);
      ctx.quadraticCurveTo(cx, 338, cx + 18, 344);
    }
    ctx.stroke();

    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  createGokuASTDTorsoMaterials(mode) {
    // mode: 0 = Normal Gi, 4 = SSJ4 Red Fur, 5 = Ultra Instinct Battle-Torn Shirtless!
    const isSSJ4 = mode === 4 || mode === true;
    const isUI = mode === 5;
    const makePanel = (drawFn) => {
      const c = document.createElement('canvas');
      c.width = 512;
      c.height = 512;
      const ctx = c.getContext('2d');
      drawFn(ctx);
      const tex = new THREE.CanvasTexture(c);
      tex.needsUpdate = true;
      return new THREE.MeshToonMaterial({ map: tex, gradientMap: this.toonGradient });
    };

    if (isUI) {
      // ULTRA INSTINCT GOKU (@trollface3475): Bare muscular chest + shredded dark-navy undershirt over left shoulder!
      const front = makePanel((ctx) => {
        ctx.fillStyle = '#f2c399';
        ctx.fillRect(0, 0, 512, 512);
        // Cel muscle shadows
        ctx.fillStyle = 'rgba(180, 108, 66, 0.25)';
        ctx.fillRect(32, 130, 190, 48);
        ctx.fillRect(140, 220, 220, 175);
        // Bold black anime chest & 6-pack abs linework!
        ctx.strokeStyle = '#180d07';
        ctx.lineWidth = 7;
        ctx.beginPath();
        // Collarbones & Pecs
        ctx.moveTo(60, 56); ctx.quadraticCurveTo(160, 90, 252, 64);
        ctx.moveTo(256, 62); ctx.lineTo(256, 392);
        ctx.moveTo(46, 152); ctx.quadraticCurveTo(155, 190, 256, 156);
        // 6-pack sculpted abs
        ctx.moveTo(155, 220); ctx.lineTo(355, 220);
        ctx.moveTo(160, 286); ctx.lineTo(350, 286);
        ctx.moveTo(170, 352); ctx.lineTo(340, 352);
        ctx.moveTo(155, 185); ctx.lineTo(175, 390);
        ctx.moveTo(355, 185); ctx.lineTo(335, 390);
        ctx.stroke();

        // Iconic shredded dark navy-blue undershirt hanging diagonally over left shoulder/chest!
        ctx.fillStyle = '#172554';
        ctx.beginPath();
        ctx.moveTo(325, 0);
        ctx.lineTo(512, 0);
        ctx.lineTo(512, 405);
        ctx.lineTo(295, 405);
        ctx.lineTo(342, 325);
        ctx.lineTo(278, 260);
        ctx.lineTo(335, 195);
        ctx.lineTo(295, 110);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#09090b';
        ctx.lineWidth = 8;
        ctx.stroke();

        // Dark blue waist sash + tattered orange belt overhang
        ctx.fillStyle = '#1e3a8a';
        ctx.fillRect(0, 402, 512, 110);
        ctx.strokeStyle = '#09090b';
        ctx.lineWidth = 8;
        ctx.strokeRect(4, 404, 504, 104);
      });
      const back = makePanel((ctx) => {
        ctx.fillStyle = '#f2c399';
        ctx.fillRect(0, 0, 512, 512);
        ctx.fillStyle = '#172554';
        ctx.beginPath();
        ctx.moveTo(0, 0); ctx.lineTo(215, 0); ctx.lineTo(170, 175); ctx.lineTo(235, 290); ctx.lineTo(185, 405); ctx.lineTo(0, 405); ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#09090b';
        ctx.lineWidth = 7;
        ctx.stroke();
        ctx.fillStyle = '#1e3a8a';
        ctx.fillRect(0, 402, 512, 110);
      });
      const skinSide = new THREE.MeshToonMaterial({ color: 0xf2c399, gradientMap: this.toonGradient });
      const navySide = new THREE.MeshToonMaterial({ color: 0x172554, gradientMap: this.toonGradient });
      return [navySide, skinSide, skinSide, navySide, front, back];
    }

    if (isSSJ4) {
      const front = makePanel((ctx) => {
        ctx.fillStyle = '#a81818';
        ctx.fillRect(0, 0, 512, 512);
        // High-contrast crimson fur tuft linework (Kovegu IV style!)
        ctx.strokeStyle = '#450a0a';
        ctx.lineWidth = 7;
        for (let y = 18; y < 410; y += 34) {
          for (let x = 14; x < 498; x += 48) {
            ctx.beginPath();
            ctx.moveTo(x, y); ctx.lineTo(x + 12, y + 18); ctx.lineTo(x + 26, y);
            ctx.stroke();
          }
        }
        // Sculpted muscular exposed torso center with bold black comic shading
        ctx.fillStyle = '#f2be92';
        ctx.strokeStyle = '#180a05';
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.moveTo(192, 0); ctx.lineTo(320, 0);
        ctx.lineTo(348, 178); ctx.lineTo(324, 405);
        ctx.lineTo(188, 405); ctx.lineTo(164, 178);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
        // Bold comic ab & pectoral shadow lines
        ctx.strokeStyle = '#7c4321';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(256, 20); ctx.lineTo(256, 392);
        ctx.moveTo(184, 152); ctx.quadraticCurveTo(256, 178, 328, 152);
        ctx.moveTo(198, 228); ctx.lineTo(314, 228);
        ctx.moveTo(202, 304); ctx.lineTo(310, 304);
        ctx.stroke();
        // Dark Blue GT Belt Sash with crisp comic outline
        ctx.fillStyle = '#1e3a8a';
        ctx.fillRect(0, 404, 512, 108);
        ctx.strokeStyle = '#09090b';
        ctx.lineWidth = 9;
        ctx.strokeRect(4, 406, 504, 102);
      });
      const back = makePanel((ctx) => {
        ctx.fillStyle = '#a81818';
        ctx.fillRect(0, 0, 512, 512);
        ctx.strokeStyle = '#450a0a';
        ctx.lineWidth = 7;
        for (let y = 26; y < 400; y += 42) {
          for (let x = 22; x < 480; x += 62) {
            ctx.beginPath();
            ctx.moveTo(x, y); ctx.lineTo(x + 16, y + 22); ctx.lineTo(x + 32, y);
            ctx.stroke();
          }
        }
        ctx.fillStyle = '#1e3a8a';
        ctx.fillRect(0, 404, 512, 108);
      });
      const side = new THREE.MeshToonMaterial({ color: 0xa81818, gradientMap: this.toonGradient });
      return [side, side, side, new THREE.MeshToonMaterial({ color: 0x1e3a8a }), front, back];
    }

    // Crisp Anime Cel-Shaded Orange Gi + Deep Navy Undershirt + Bold Black Ink Folds (@JohnJoh_n / @iamphel!)
    const front = makePanel((ctx) => {
      ctx.fillStyle = '#ea580c';
      ctx.fillRect(0, 0, 512, 512);
      // Warm orange highlight areas
      ctx.fillStyle = '#f97316';
      ctx.fillRect(18, 18, 476, 376);
      // Deep dark-navy V-neck undershirt
      ctx.fillStyle = '#172554';
      ctx.beginPath();
      ctx.moveTo(106, 0); ctx.lineTo(406, 0); ctx.lineTo(256, 232); ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 9;
      ctx.stroke();
      // Undershirt chest muscle ink lines
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(175, 58); ctx.quadraticCurveTo(256, 108, 337, 58);
      ctx.moveTo(256, 86); ctx.lineTo(256, 178);
      ctx.stroke();
      // Bold black-ink Gi cloth fold lines!
      ctx.strokeStyle = '#1c1008';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(96, 0); ctx.lineTo(256, 242); ctx.lineTo(416, 0);
      ctx.moveTo(256, 242); ctx.lineTo(256, 402);
      ctx.moveTo(64, 240); ctx.lineTo(208, 305);
      ctx.moveTo(448, 240); ctx.lineTo(304, 305);
      ctx.moveTo(80, 340); ctx.lineTo(222, 375);
      ctx.moveTo(432, 340); ctx.lineTo(290, 375);
      ctx.stroke();
      // Classic Kame Kanji Badge on left chest
      ctx.fillStyle = '#fef3c7';
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(372, 206, 44, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#09090b';
      ctx.font = 'bold 50px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('悟', 372, 209);
      // Dark Navy Waist Sash with crisp ink fold lines
      ctx.fillStyle = '#1e3a8a';
      ctx.fillRect(0, 400, 512, 112);
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 8;
      ctx.strokeRect(4, 402, 504, 106);
      ctx.beginPath();
      ctx.moveTo(18, 444); ctx.lineTo(494, 444);
      ctx.moveTo(18, 476); ctx.lineTo(494, 476);
      ctx.stroke();
    });

    const back = makePanel((ctx) => {
      ctx.fillStyle = '#f97316';
      ctx.fillRect(0, 0, 512, 512);
      ctx.fillStyle = '#fef3c7';
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(256, 205, 86, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#09090b';
      ctx.font = 'bold 98px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('悟', 256, 212);
      ctx.fillStyle = '#1e3a8a';
      ctx.fillRect(0, 400, 512, 112);
    });

    const orangeSide = new THREE.MeshToonMaterial({ color: 0xea580c, gradientMap: this.toonGradient });
    const navyTop = new THREE.MeshToonMaterial({ color: 0x172554, gradientMap: this.toonGradient });
    return [orangeSide, orangeSide, navyTop, navyTop, front, back];
  }

  createGokuASTDArmMaterial(mode) {
    const isSSJ4 = mode === 4 || mode === true;
    const isUI = mode === 5;
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 512;
    const ctx = c.getContext('2d');
    if (isSSJ4) {
      ctx.fillStyle = '#a81818';
      ctx.fillRect(0, 0, 256, 336);
      ctx.strokeStyle = '#450a0a';
      ctx.lineWidth = 6;
      for (let y = 26; y < 320; y += 40) {
        ctx.beginPath();
        ctx.moveTo(18, y); ctx.lineTo(128, y + 20); ctx.lineTo(238, y);
        ctx.stroke();
      }
    } else if (isUI) {
      // ULTRA INSTINCT: Completely BARE muscular arms with bold black comic muscle linework!
      ctx.fillStyle = '#f2c399';
      ctx.fillRect(0, 0, 256, 336);
      ctx.fillStyle = 'rgba(180, 108, 66, 0.25)';
      ctx.fillRect(166, 0, 90, 336);
      ctx.strokeStyle = '#180d07';
      ctx.lineWidth = 6.5;
      ctx.beginPath();
      // Deltoid shoulder muscle curve
      ctx.moveTo(24, 128); ctx.quadraticCurveTo(128, 162, 232, 122);
      // Bicep & forearm contour lines
      ctx.moveTo(64, 152); ctx.quadraticCurveTo(132, 215, 72, 302);
      ctx.moveTo(188, 152); ctx.quadraticCurveTo(136, 228, 182, 312);
      ctx.stroke();
    } else {
      // Deep Navy-Blue Undershirt Sleeve (like @JohnJoh_n & @Sabertooth11123!)
      ctx.fillStyle = '#172554';
      ctx.fillRect(0, 0, 256, 152);
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 7;
      ctx.strokeRect(3, 3, 250, 148);
      // Muscular bare anime arm with crisp black comic bicep/forearm shading!
      ctx.fillStyle = '#f5c79e';
      ctx.fillRect(0, 152, 256, 184);
      ctx.fillStyle = 'rgba(180, 108, 65, 0.25)';
      ctx.fillRect(168, 152, 88, 184);
      ctx.strokeStyle = '#29150b';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(64, 175); ctx.quadraticCurveTo(132, 220, 74, 295);
      ctx.moveTo(188, 175); ctx.quadraticCurveTo(136, 232, 180, 310);
      ctx.stroke();
    }
    // Dark Navy Wristband + Skin Fist
    ctx.fillStyle = '#1e3a8a';
    ctx.fillRect(0, 336, 256, 92);
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 7;
    ctx.strokeRect(3, 336, 250, 92);
    ctx.fillStyle = '#f5c79e';
    ctx.fillRect(0, 428, 256, 84);

    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return new THREE.MeshToonMaterial({ map: tex, gradientMap: this.toonGradient });
  }

  createGokuASTDLegMaterial(isSSJ4) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 512;
    const ctx = c.getContext('2d');
    // Orange Gi Pants with sharp black vertical comic folds (or GT ochre-gold pants in SSJ4!)
    ctx.fillStyle = isSSJ4 ? '#ca8a04' : '#ea580c';
    ctx.fillRect(0, 0, 256, 335);
    ctx.fillStyle = isSSJ4 ? '#eab308' : '#f97316';
    ctx.fillRect(18, 0, 165, 335);
    ctx.strokeStyle = '#1c1008';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(75, 25); ctx.lineTo(115, 295);
    ctx.moveTo(192, 40); ctx.lineTo(148, 305);
    ctx.moveTo(28, 165); ctx.lineTo(138, 195);
    ctx.moveTo(226, 210); ctx.lineTo(118, 248);
    ctx.stroke();
    // Classic Dark Navy Boots + Yellow Trim + Red Center Stripe
    ctx.fillStyle = '#facc15';
    ctx.fillRect(0, 330, 256, 26);
    ctx.fillStyle = '#172554';
    ctx.fillRect(0, 356, 256, 156);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(108, 356, 40, 120);
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 7;
    ctx.strokeRect(3, 330, 250, 178);

    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return new THREE.MeshToonMaterial({ map: tex, gradientMap: this.toonGradient });
  }

  // Build 4 Distinct Sculpted Curved-Blade Hair Meshes for Goku (Base, SSJ1/2, SSJ3, SSJ4!)
  buildGokuHairSets(head, extra) {
    const blackMat = new THREE.MeshToonMaterial({ color: 0x161820, gradientMap: this.toonGradient });
    const ssjPaleGold = new THREE.MeshStandardMaterial({
      color: 0xf7e686,
      emissive: 0xd4a72c,
      emissiveIntensity: 0.42,
      roughness: 0.3,
      metalness: 0.1
    });

    const makeCap = (mat) => {
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.38, 16, 12), mat);
      cap.position.set(0, 0.56, -0.03);
      cap.scale.set(1.05, 0.78, 1.05);
      this.addInkOutline(cap, 1.055);
      return cap;
    };

    // --- SET 0: BASE GOKU (@iamphel sweeping asymmetric wide curved spikes!) ---
    const hairBase = new THREE.Group();
    hairBase.add(makeCap(blackMat));
    const baseLocks = [
      // Huge iconic right sweeping spikes
      [0.24, 0.62, -0.02, 0.08, 0, -0.95, 1.05, 0.24, -0.35],
      [0.30, 0.44, -0.04, 0.1, 0, -1.32, 0.98, 0.22, -0.30],
      [0.26, 0.28, -0.08, 0.12, 0, -1.62, 0.72, 0.18, -0.22],
      // Left sweeping spikes
      [-0.24, 0.64, -0.02, 0.08, 0, 0.92, 0.98, 0.23, -0.32],
      [-0.28, 0.42, -0.06, 0.1, 0, 1.38, 0.82, 0.20, -0.26],
      // Tall sweeping crown spikes
      [0.06, 0.74, -0.04, -0.15, 0, -0.22, 0.95, 0.24, -0.38],
      [-0.14, 0.72, -0.08, -0.18, 0, 0.34, 0.88, 0.22, -0.34],
      // Back volume spikes
      [0.0, 0.56, -0.26, -0.85, 0, 0, 0.85, 0.26, -0.28],
      [0.20, 0.48, -0.24, -0.75, 0, -0.45, 0.76, 0.20, -0.22],
      [-0.20, 0.48, -0.24, -0.75, 0, 0.45, 0.76, 0.20, -0.22],
      // Forehead bangs
      [0.14, 0.62, 0.26, 2.35, 0, -0.32, 0.44, 0.11, 0.16],
      [-0.15, 0.62, 0.26, 2.35, 0, 0.34, 0.42, 0.11, 0.16],
      [0.0, 0.66, 0.29, 2.55, 0, 0.05, 0.38, 0.095, 0.14]
    ];
    baseLocks.forEach(([x, y, z, rx, ry, rz, len, w, curve]) => {
      const l = this.createCurvedHairLock(len, w, curve, blackMat, true);
      l.position.set(x, y, z);
      l.rotation.set(rx, ry, rz);
      hairBase.add(l);
    });
    head.add(hairBase);

    // --- SET 1 & 2: SSJ1 / SSJ2 (@JohnJoh_n tall upward golden flame-crown + sharp central bang!) ---
    const hairSSJ = new THREE.Group();
    hairSSJ.add(makeCap(ssjPaleGold));
    const ssjLocks = [
      // Tall vertical flame spikes peaking sharply at crown!
      [0.0, 0.74, -0.04, -0.08, 0, 0.02, 1.18, 0.24, -0.28],
      [0.18, 0.70, -0.02, -0.06, 0, -0.28, 1.08, 0.22, -0.25],
      [-0.18, 0.70, -0.02, -0.06, 0, 0.28, 1.08, 0.22, -0.25],
      [0.28, 0.58, -0.04, -0.04, 0, -0.58, 0.92, 0.20, -0.22],
      [-0.28, 0.58, -0.04, -0.04, 0, 0.58, 0.92, 0.20, -0.22],
      [0.32, 0.42, -0.08, 0.0, 0, -0.92, 0.72, 0.17, -0.18],
      [-0.32, 0.42, -0.08, 0.0, 0, 0.92, 0.72, 0.17, -0.18],
      // Back upright layer
      [0.0, 0.64, -0.22, -0.45, 0, 0, 1.02, 0.25, -0.32],
      [0.22, 0.56, -0.20, -0.48, 0, -0.35, 0.88, 0.21, -0.26],
      [-0.22, 0.56, -0.20, -0.48, 0, 0.35, 0.88, 0.21, -0.26],
      // Iconic SINGLE SHARP CENTRAL BANG hanging between brows + side temple locks!
      [0.0, 0.66, 0.32, 2.75, 0, 0.04, 0.48, 0.105, 0.15],
      [0.24, 0.60, 0.24, 2.55, 0, -0.42, 0.42, 0.095, 0.12],
      [-0.24, 0.60, 0.24, 2.55, 0, 0.42, 0.42, 0.095, 0.12]
    ];
    ssjLocks.forEach(([x, y, z, rx, ry, rz, len, w, curve]) => {
      const l = this.createCurvedHairLock(len, w, curve, ssjPaleGold, true);
      l.position.set(x, y, z);
      l.rotation.set(rx, ry, rz);
      hairSSJ.add(l);
    });
    hairSSJ.visible = false;
    head.add(hairSSJ);

    // --- SET 3: SSJ3 (@Sabertooth11123 massive sweeping waist-length golden mane + central bang!) ---
    const hairSSJ3 = new THREE.Group();
    hairSSJ3.add(makeCap(ssjPaleGold));
    const ssj3Locks = [
      // Rounded spiky golden crown sweeping backward
      [0.0, 0.72, -0.06, -0.55, 0, 0, 1.05, 0.26, -0.42],
      [0.22, 0.66, -0.06, -0.50, 0, -0.42, 0.96, 0.24, -0.36],
      [-0.22, 0.66, -0.06, -0.50, 0, 0.42, 0.96, 0.24, -0.36],
      [0.34, 0.50, -0.10, -0.40, 0, -0.88, 0.88, 0.22, -0.32],
      [-0.34, 0.50, -0.10, -0.40, 0, 0.88, 0.88, 0.22, -0.32],
      // MASSIVE cascading waist-length back mane layers!
      [0.0, 0.56, -0.26, -2.55, 0, 0, 2.15, 0.34, -0.45],
      [0.26, 0.52, -0.24, -2.45, 0, -0.24, 1.98, 0.30, -0.38],
      [-0.26, 0.52, -0.24, -2.45, 0, 0.24, 1.98, 0.30, -0.38],
      [0.44, 0.42, -0.20, -2.25, 0, -0.48, 1.65, 0.26, -0.30],
      [-0.44, 0.42, -0.20, -2.25, 0, 0.48, 1.65, 0.26, -0.30],
      [0.16, 0.34, -0.36, -2.72, 0, -0.12, 2.05, 0.28, -0.25],
      [-0.16, 0.34, -0.36, -2.72, 0, 0.12, 2.05, 0.28, -0.25],
      // Iconic SSJ3 single sharp central bang!
      [0.0, 0.66, 0.33, 2.82, 0, 0.02, 0.52, 0.11, 0.16]
    ];
    ssj3Locks.forEach(([x, y, z, rx, ry, rz, len, w, curve]) => {
      const l = this.createCurvedHairLock(len, w, curve, ssjPaleGold, true);
      l.position.set(x, y, z);
      l.rotation.set(rx, ry, rz);
      hairSSJ3.add(l);
    });
    hairSSJ3.visible = false;
    head.add(hairSSJ3);

    // --- SET 4: SSJ4 (Kovegu IV massive wild voluminous black lion-mane cascading past cheeks!) ---
    const hairSSJ4 = new THREE.Group();
    hairSSJ4.add(makeCap(blackMat));
    const ssj4Locks = [
      // Huge wide wild upper crown spikes
      [0.0, 0.72, -0.04, -0.18, 0, 0, 1.08, 0.27, -0.38],
      [0.24, 0.68, -0.02, -0.12, 0, -0.58, 1.15, 0.28, -0.40],
      [-0.24, 0.68, -0.02, -0.12, 0, 0.58, 1.15, 0.28, -0.40],
      [0.36, 0.52, -0.04, -0.05, 0, -1.08, 1.12, 0.26, -0.36],
      [-0.36, 0.52, -0.04, -0.05, 0, 1.08, 1.12, 0.26, -0.36],
      // Iconic Kovegu IV huge sweeping cheek/shoulder mane locks framing face!
      [0.34, 0.42, 0.08, 2.55, 0, -0.52, 1.12, 0.24, 0.26],
      [-0.34, 0.42, 0.08, 2.55, 0, 0.52, 1.12, 0.24, 0.26],
      // Thick long wild back hair draping over shoulders
      [0.0, 0.54, -0.26, -2.45, 0, 0, 1.48, 0.34, -0.32],
      [0.28, 0.48, -0.22, -2.35, 0, -0.32, 1.42, 0.28, -0.28],
      [-0.28, 0.48, -0.22, -2.35, 0, 0.32, 1.42, 0.28, -0.28],
      // Sharp central forehead bang!
      [0.0, 0.66, 0.33, 2.78, 0, 0.02, 0.50, 0.115, 0.16]
    ];
    ssj4Locks.forEach(([x, y, z, rx, ry, rz, len, w, curve]) => {
      const l = this.createCurvedHairLock(len, w, curve, blackMat, true);
      l.position.set(x, y, z);
      l.rotation.set(rx, ry, rz);
      hairSSJ4.add(l);
    });
    hairSSJ4.visible = false;
    head.add(hairSSJ4);

    // --- SET 5: ULTRA INSTINCT GOKU (@trollface3475 slender razor-sharp silver-white spikes!) ---
    const silverMat = new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      emissive: 0xbae6fd,
      emissiveIntensity: 0.45,
      roughness: 0.22,
      metalness: 0.28
    });
    const hairUI = new THREE.Group();
    hairUI.add(makeCap(silverMat));
    const uiLocks = [
      // Long slender silver-white spikes shooting high upward & flaring outward!
      [0.0, 0.74, -0.03, -0.1, 0, 0.04, 1.32, 0.21, -0.34],
      [0.20, 0.70, -0.02, -0.06, 0, -0.42, 1.24, 0.20, -0.32],
      [-0.20, 0.70, -0.02, -0.06, 0, 0.42, 1.24, 0.20, -0.32],
      [0.32, 0.56, -0.04, 0.0, 0, -0.82, 1.05, 0.18, -0.28],
      [-0.32, 0.56, -0.04, 0.0, 0, 0.82, 1.05, 0.18, -0.28],
      [0.34, 0.36, -0.08, 0.04, 0, -1.22, 0.82, 0.16, -0.20],
      [-0.34, 0.36, -0.08, 0.04, 0, 1.22, 0.82, 0.16, -0.20],
      // Back crown silver layer
      [0.0, 0.64, -0.22, -0.52, 0, 0, 1.08, 0.24, -0.34],
      [0.24, 0.54, -0.20, -0.50, 0, -0.4, 0.92, 0.19, -0.26],
      [-0.24, 0.54, -0.20, -0.50, 0, 0.4, 0.92, 0.19, -0.26],
      // Sharp slender silver front bangs framing forehead!
      [0.0, 0.66, 0.33, 2.74, 0, 0.02, 0.46, 0.09, 0.14],
      [0.18, 0.63, 0.29, 2.58, 0, -0.34, 0.44, 0.085, 0.13],
      [-0.18, 0.63, 0.29, 2.58, 0, 0.34, 0.44, 0.085, 0.13]
    ];
    uiLocks.forEach(([x, y, z, rx, ry, rz, len, w, curve]) => {
      const l = this.createCurvedHairLock(len, w, curve, silverMat, true);
      l.position.set(x, y, z);
      l.rotation.set(rx, ry, rz);
      hairUI.add(l);
    });
    hairUI.visible = false;
    head.add(hairUI);

    extra.gokuHairSets = { base: hairBase, ssj: hairSSJ, ssj3: hairSSJ3, ssj4: hairSSJ4, ultra: hairUI };
  }

  dressGokuR6ASTD(torso, head, lArm, rArm, lLeg, rLeg, extra) {
    const skinMat = new THREE.MeshToonMaterial({ color: 0xf5c79e, gradientMap: this.toonGradient });

    // 1. TRUE ROBLOX R6 SMOOTH DOMED CYLINDRICAL HEAD (ZERO GAPS!)
    const faceMat = new THREE.MeshToonMaterial({ map: this.createGokuASTDFace(0), gradientMap: this.toonGradient });
    const headCyl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.36, 0.60, 24, 1, true),
      faceMat
    );
    headCyl.position.y = 0.30;
    headCyl.rotation.y = Math.PI; // UV center faces +Z
    headCyl.castShadow = true;
    head.add(headCyl);
    extra.r6FaceMesh = headCyl;

    const topDome = new THREE.Mesh(new THREE.SphereGeometry(0.36, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), skinMat);
    topDome.scale.y = 0.28;
    topDome.position.y = 0.60;
    const botDome = new THREE.Mesh(new THREE.SphereGeometry(0.36, 20, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), skinMat);
    botDome.scale.y = 0.22;
    botDome.position.y = 0.0;
    head.add(topDome, botDome);

    // 2. TRUE FLUSH ROBLOX R6 TORSO (2:2:1) WITH CRISP INK OUTLINE!
    const torsoMesh = new THREE.Mesh(
      new THREE.BoxGeometry(1.04, 1.06, 0.52),
      this.createGokuASTDTorsoMaterials(false)
    );
    torsoMesh.position.y = 0.53;
    torsoMesh.castShadow = true;
    this.addInkOutline(torsoMesh, 1.035);
    torso.add(torsoMesh);
    extra.r6TorsoMesh = torsoMesh;

    // 3. TRUE FLUSH ROBLOX R6 ARMS (1:2:1) — SITTING FLUSH AGAINST TORSO SIDES!
    const armMat = this.createGokuASTDArmMaterial(false);
    [lArm, rArm].forEach((arm) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.50, 1.06, 0.50), armMat);
      m.position.y = -0.51;
      m.castShadow = true;
      this.addInkOutline(m, 1.04);
      arm.add(m);
      extra.armMeshes.push(m);
    });

    // 4. TRUE FLUSH ROBLOX R6 LEGS (1:2:1) — SITTING FLUSH UNDER TORSO & TOGETHER!
    const legMat = this.createGokuASTDLegMaterial(false);
    [lLeg, rLeg].forEach((leg) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.51, 1.12, 0.51), legMat);
      m.position.y = -0.56;
      m.castShadow = true;
      this.addInkOutline(m, 1.04);
      leg.add(m);
      extra.legMeshes.push(m);
    });

    // 5. ALL 4 DEDICATED CURVED-BLADE SCULPTED HAIR SETS (BASE, SSJ1/2, SSJ3, SSJ4!)
    this.buildGokuHairSets(head, extra);

    // 6. SSJ4 Curved Crimson Monkey Tail
    const tailGrp = new THREE.Group();
    const tailMat = new THREE.MeshToonMaterial({ color: 0xa81818, gradientMap: this.toonGradient });
    const t1 = this.createCurvedHairLock(1.35, 0.11, -0.45, tailMat, true);
    t1.rotation.x = -1.25;
    t1.position.set(0, 0.14, -0.26);
    tailGrp.add(t1);
    tailGrp.visible = false;
    torso.add(tailGrp);
    extra.ssj4Tail = tailGrp;

    // 7. SOFT GLOWING ANIME FLAME AURA PLANES (Like @Sabertooth11123 SSJ3!)
    const auraGrp = new THREE.Group();
    const flameTexGold = this.createFlameAuraTexture('rgba(254, 240, 138, 0.85)', 'rgba(250, 204, 21, 0.38)');
    const flameMat = new THREE.MeshBasicMaterial({
      map: flameTexGold,
      transparent: true,
      opacity: 0.82,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const p1 = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 4.0), flameMat);
    p1.position.y = 0.72;
    const p2 = p1.clone();
    p2.rotation.y = Math.PI / 2;
    auraGrp.add(p1, p2);
    auraGrp.visible = false;
    torso.add(auraGrp);
    extra.astdBackAura = auraGrp;
    extra.flameMat = flameMat;

    // 8. REAL JAGGED ZIG-ZAG ELECTRIC LIGHTNING BOLTS (SSJ2, SSJ3, SSJ4!)
    const sparks = this.createZigZagLightningGroup(0x7dd3fc);
    sparks.visible = false;
    torso.add(sparks);
    extra.ssjLightning = sparks;
  }

  // ---- STRAW TRAINING DUMMY (NGƯỜI RƠM TEST NHÂN VẬT!) ----
  createStrawDummyVisual() {
    const root = new THREE.Group();
    const rigRoot = new THREE.Group();
    root.add(rigRoot);

    const woodMat = new THREE.MeshToonMaterial({ color: 0x78350f, gradientMap: this.toonGradient });
    const strawMat = new THREE.MeshToonMaterial({ color: 0xeab308, gradientMap: this.toonGradient });
    const burlapMat = new THREE.MeshToonMaterial({ color: 0xd6b078, gradientMap: this.toonGradient });
    const ropeMat = new THREE.MeshToonMaterial({ color: 0x92400e });

    const hips = new THREE.Group();
    hips.position.y = 0;
    rigRoot.add(hips);
    const torso = new THREE.Group();
    hips.add(torso);

    // Wooden base stand + central wooden pole
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.85, 0.16, 12), woodMat);
    base.position.y = 0.08;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 2.4, 8), woodMat);
    pole.position.y = 1.2;
    this.addInkOutline(pole, 1.08);
    torso.add(base, pole);

    // Burlap torso sack with painted bullseye target on front!
    const tc = document.createElement('canvas');
    tc.width = 256; tc.height = 256;
    const tctx = tc.getContext('2d');
    tctx.fillStyle = '#d6b078';
    tctx.fillRect(0, 0, 256, 256);
    // Bullseye target rings
    [['#ef4444', 76], ['#ffffff', 52], ['#ef4444', 28]].forEach(([col, rad]) => {
      tctx.fillStyle = col;
      tctx.beginPath(); tctx.arc(128, 128, rad, 0, Math.PI * 2); tctx.fill();
    });
    const targetMat = new THREE.MeshToonMaterial({ map: new THREE.CanvasTexture(tc), gradientMap: this.toonGradient });
    const sack = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.52, 1.15, 14), [targetMat, burlapMat, burlapMat]);
    sack.position.y = 1.38;
    sack.rotation.y = Math.PI;
    sack.castShadow = true;
    this.addInkOutline(sack, 1.04);
    torso.add(sack);

    // Rope tie at waist + protruding straw wisps
    const rope = new THREE.Mesh(new THREE.TorusGeometry(0.49, 0.055, 6, 16), ropeMat);
    rope.rotation.x = Math.PI / 2;
    rope.position.y = 0.92;
    torso.add(rope);

    // Crossed wooden arms with straw tufts at ends!
    const crossBar = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.95, 8), woodMat);
    crossBar.rotation.z = Math.PI / 2;
    crossBar.position.y = 1.72;
    torso.add(crossBar);
    [-1.02, 1.02].forEach((sx) => {
      const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.45, 7), strawMat);
      tuft.rotation.z = sx < 0 ? Math.PI / 2 : -Math.PI / 2;
      tuft.position.set(sx, 1.72, 0);
      torso.add(tuft);
    });

    // Burlap Head with stitched X-eyes + conical Vietnamese straw hat (Nón lá / rơm)!
    const hc = document.createElement('canvas');
    hc.width = 256; hc.height = 256;
    const hctx = hc.getContext('2d');
    hctx.fillStyle = '#e2c28b';
    hctx.fillRect(0, 0, 256, 256);
    hctx.strokeStyle = '#1c1917';
    hctx.lineWidth = 7;
    // X-stitch eyes
    [104, 152].forEach((ex) => {
      hctx.beginPath();
      hctx.moveTo(ex - 11, 108); hctx.lineTo(ex + 11, 130);
      hctx.moveTo(ex + 11, 108); hctx.lineTo(ex - 11, 130);
      hctx.stroke();
    });
    // Stitched smile
    hctx.beginPath(); hctx.moveTo(96, 162); hctx.lineTo(160, 162); hctx.stroke();
    const headMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.34, 0.56, 16),
      new THREE.MeshToonMaterial({ map: new THREE.CanvasTexture(hc), gradientMap: this.toonGradient })
    );
    headMesh.position.y = 2.26;
    headMesh.rotation.y = Math.PI;
    this.addInkOutline(headMesh, 1.05);
    torso.add(headMesh);

    const strawHat = new THREE.Mesh(new THREE.ConeGeometry(0.76, 0.36, 16), strawMat);
    strawHat.position.y = 2.66;
    this.addInkOutline(strawHat, 1.04);
    torso.add(strawHat);

    const groundRing = new THREE.Mesh(
      new THREE.RingGeometry(0.82, 1.0, 24),
      new THREE.MeshBasicMaterial({ color: 0x4ade80, transparent: true, opacity: 0.65, side: THREE.DoubleSide })
    );
    groundRing.rotation.x = -Math.PI / 2;
    groundRing.position.y = 0.06;
    root.add(groundRing);

    const auraShell = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.1, 4), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0 }));
    root.add(auraShell);

    const empty = new THREE.Group();
    return {
      charId: 'dummy',
      root,
      rigRoot,
      glbRoot: null,
      glbMixer: null,
      hasGLB: false,
      usingGLB: false,
      formIndex: 0,
      parts: { hips, torso, headGroup: empty, leftArm: empty, rightArm: empty, leftLeg: empty, rightLeg: empty },
      extra: { hairMeshes: [], chestMeshes: [], armMeshes: [], legMeshes: [], kuramaTails: [], babylonPortals: [], luffyGear3Fists: [], guardShield: null, immortalDome: null },
      auraShell,
      groundRing,
      awakened: false
    };
  }

  // =========================================================================
  // 2. MONKEY D. LUFFY — HIGH-GRADE ROBLOX R6 ANIME
  //    Base (@seasdemise) -> Gear 3 -> Boundman (@aziss444)
  //    -> Snakeman (@Hazelcasts) -> Gear 5 Nika (@kittenmaster309)!
  // =========================================================================
  createLuffyFace(formIndex) {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d');
    const cx = 256;

    ctx.fillStyle = '#f3c396';
    ctx.fillRect(0, 0, 512, 512);
    ctx.fillStyle = 'rgba(180, 108, 66, 0.16)';
    ctx.fillRect(0, 412, 512, 100);

    const isBoundman = formIndex === 2;
    const isSnakeman = formIndex === 3;
    const isGear5 = formIndex === 4;

    // Eyebrows (White curled spiral eyebrows in Gear 5, fierce dark brows in Gear 4/Snakeman!)
    if (isGear5) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 8;
      ctx.lineCap = 'round';
      [-1, 1].forEach((side) => {
        ctx.beginPath();
        ctx.arc(cx + side * 38, 224, 18, Math.PI, Math.PI * 2.15);
        ctx.stroke();
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 8;
      });
    } else {
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = isBoundman || isSnakeman ? 8 : 6;
      [-1, 1].forEach((side) => {
        ctx.beginPath();
        if (isBoundman || isSnakeman) {
          ctx.moveTo(cx + side * 10, 240);
          ctx.lineTo(cx + side * 60, 212);
        } else {
          ctx.moveTo(cx + side * 14, 222);
          ctx.quadraticCurveTo(cx + side * 36, 206, cx + side * 56, 220);
        }
        ctx.stroke();
      });
    }

    // Eyes
    [-1, 1].forEach((side) => {
      const ex = cx + side * 34;
      const ey = 264;
      if (isBoundman) {
        // Boundman heavy dark rimmed eyes!
        ctx.fillStyle = '#18181b';
        ctx.beginPath();
        ctx.ellipse(ex, ey, 23, 18, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      if (isGear5) {
        ctx.ellipse(ex, ey, 19, 17, 0, 0, Math.PI * 2);
      } else if (isBoundman || isSnakeman) {
        ctx.ellipse(ex, ey + 2, 17, 11, 0, 0, Math.PI * 2);
      } else {
        ctx.ellipse(ex, ey, 17, 15, 0, 0, Math.PI * 2);
      }
      ctx.fill();
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 4;
      ctx.stroke();

      // Iris / Pupil (Pinkish-Crimson ringed eyes in Gear 5!)
      if (isGear5) {
        ctx.fillStyle = '#f43f5e';
        ctx.beginPath();
        ctx.arc(ex, ey, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#be123c';
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(ex, ey, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#09090b';
        ctx.beginPath();
        ctx.arc(ex, ey, 2.2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#09090b';
        ctx.beginPath();
        ctx.arc(ex - side * 2, ey + 1, isBoundman ? 5.5 : 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(ex - side * 4, ey - 3, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    });

    // Iconic Curved Stitched Scar under Luffy's Left Eye (viewer right: cx + 34)!
    ctx.strokeStyle = '#3f120b';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(cx + 16, 290);
    ctx.quadraticCurveTo(cx + 36, 300, cx + 56, 287);
    ctx.stroke();
    ctx.lineWidth = 2.4;
    [25, 36, 47].forEach((ox) => {
      ctx.beginPath();
      ctx.moveTo(cx + ox, 286);
      ctx.lineTo(cx + ox, 300);
      ctx.stroke();
    });

    // Nose
    ctx.strokeStyle = '#6b3b20';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx, 282);
    ctx.lineTo(cx - 4, 302);
    ctx.stroke();

    // Mouth (Huge joyful toothy grin in Base/Gear 3/Gear 5; Fierce gritted teeth in Boundman; Stern in Snakeman!)
    ctx.strokeStyle = '#180d07';
    ctx.lineWidth = 4;
    if (formIndex === 0 || formIndex === 1 || isGear5) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(cx - 34, 330);
      ctx.quadraticCurveTo(cx, isGear5 ? 344 : 338, cx + 34, 330);
      ctx.quadraticCurveTo(cx, isGear5 ? 386 : 374, cx - 34, 330);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Tooth divider line
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(cx - 28, 348);
      ctx.quadraticCurveTo(cx, 356, cx + 28, 348);
      ctx.stroke();
    } else if (isBoundman) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(cx - 28, 332, 56, 24, 6) : ctx.rect(cx - 28, 332, 56, 24);
      ctx.fill();
      ctx.stroke();
      ctx.lineWidth = 2.2;
      for (let gx = -16; gx <= 16; gx += 11) {
        ctx.beginPath(); ctx.moveTo(cx + gx, 332); ctx.lineTo(cx + gx, 356); ctx.stroke();
      }
    } else {
      ctx.beginPath();
      ctx.moveTo(cx - 20, 344);
      ctx.quadraticCurveTo(cx, 338, cx + 20, 344);
      ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  createLuffyTorsoMaterials(formIndex) {
    const makePanel = (drawFn) => {
      const c = document.createElement('canvas');
      c.width = 512; c.height = 512;
      const ctx = c.getContext('2d');
      drawFn(ctx);
      const tex = new THREE.CanvasTexture(c);
      tex.needsUpdate = true;
      return new THREE.MeshToonMaterial({ map: tex, gradientMap: this.toonGradient });
    };

    const drawChestAndXScar = (ctx, xColor = '#8c3b2b') => {
      ctx.fillStyle = '#f3c396';
      ctx.fillRect(0, 0, 512, 512);
      // Light anime chest & ab shading
      ctx.strokeStyle = '#5c3118';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(155, 165); ctx.quadraticCurveTo(256, 185, 357, 165);
      ctx.moveTo(256, 175); ctx.lineTo(256, 385);
      ctx.moveTo(195, 248); ctx.lineTo(317, 248);
      ctx.moveTo(200, 316); ctx.lineTo(312, 316);
      ctx.stroke();
      // Iconic LARGE X-SHAPED CHEST SCAR!
      ctx.strokeStyle = xColor;
      ctx.lineWidth = 26;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(170, 95); ctx.lineTo(342, 265);
      ctx.moveTo(342, 95); ctx.lineTo(170, 265);
      ctx.stroke();
      ctx.strokeStyle = '#270e07';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(170, 95); ctx.lineTo(342, 265);
      ctx.moveTo(342, 95); ctx.lineTo(170, 265);
      ctx.stroke();
    };

    if (formIndex === 2) {
      // GEAR 4 BOUNDMAN (@aziss444): Glossy Black-Crimson Flame Haki across upper chest + X-scar + yellow sash!
      const front = makePanel((ctx) => {
        drawChestAndXScar(ctx, '#7f1d1d');
        // Swirling black Haki with crimson flame border over upper shoulders/chest!
        ctx.fillStyle = '#18181b';
        ctx.strokeStyle = '#dc2626';
        ctx.lineWidth = 14;
        ctx.beginPath();
        ctx.moveTo(0, 0); ctx.lineTo(512, 0); ctx.lineTo(512, 235);
        ctx.quadraticCurveTo(420, 275, 365, 180);
        ctx.quadraticCurveTo(256, 115, 147, 180);
        ctx.quadraticCurveTo(92, 275, 0, 235);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
        // Open red vest edges on extreme left & right
        ctx.fillStyle = '#b91c1c';
        ctx.fillRect(0, 190, 56, 215);
        ctx.fillRect(456, 190, 56, 215);
        // Yellow Waist Sash
        ctx.fillStyle = '#eab308';
        ctx.fillRect(0, 404, 512, 108);
        ctx.strokeStyle = '#09090b';
        ctx.lineWidth = 8;
        ctx.strokeRect(4, 404, 504, 104);
      });
      const back = makePanel((ctx) => {
        ctx.fillStyle = '#18181b';
        ctx.fillRect(0, 0, 512, 260);
        ctx.fillStyle = '#b91c1c';
        ctx.fillRect(0, 240, 512, 170);
        ctx.fillStyle = '#eab308';
        ctx.fillRect(0, 404, 512, 108);
      });
      const side = new THREE.MeshToonMaterial({ color: 0xb91c1c, gradientMap: this.toonGradient });
      return [side, side, new THREE.MeshToonMaterial({ color: 0x18181b }), side, front, back];
    }

    if (formIndex === 3) {
      // GEAR 4 SNAKEMAN (@Hazelcasts): Shirtless muscular chest + X-scar + jagged black Haki on shoulders!
      const front = makePanel((ctx) => {
        drawChestAndXScar(ctx, '#7f1d1d');
        ctx.fillStyle = '#18181b';
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.moveTo(0, 0); ctx.lineTo(175, 0); ctx.lineTo(125, 125); ctx.lineTo(65, 95); ctx.lineTo(0, 155); ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(512, 0); ctx.lineTo(337, 0); ctx.lineTo(387, 125); ctx.lineTo(447, 95); ctx.lineTo(512, 155); ctx.closePath();
        ctx.fill(); ctx.stroke();
        // Thin yellow waist sash over crimson shorts
        ctx.fillStyle = '#eab308';
        ctx.fillRect(0, 415, 512, 97);
        ctx.strokeStyle = '#09090b';
        ctx.lineWidth = 8;
        ctx.strokeRect(4, 415, 504, 93);
      });
      const back = makePanel((ctx) => {
        ctx.fillStyle = '#f3c396';
        ctx.fillRect(0, 0, 512, 415);
        ctx.fillStyle = '#18181b';
        ctx.fillRect(0, 0, 512, 130);
        ctx.fillStyle = '#eab308';
        ctx.fillRect(0, 415, 512, 97);
      });
      const skinSide = new THREE.MeshToonMaterial({ color: 0xf3c396, gradientMap: this.toonGradient });
      return [skinSide, skinSide, new THREE.MeshToonMaterial({ color: 0x18181b }), skinSide, front, back];
    }

    if (formIndex === 4) {
      // GEAR 5 NIKA (@kittenmaster309): All-WHITE open shirt + bare chest X-scar + DEEP PURPLE waist sash!
      const front = makePanel((ctx) => {
        drawChestAndXScar(ctx, '#b91c1c');
        // Open PURE WHITE cardigan halves with crisp grey anime folds
        ctx.fillStyle = '#f8fafc';
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 7;
        ctx.fillRect(0, 0, 148, 405); ctx.strokeRect(3, 3, 145, 402);
        ctx.fillRect(364, 0, 148, 405); ctx.strokeRect(364, 3, 145, 402);
        // Deep Purple Waist Sash!
        ctx.fillStyle = '#6b21a8';
        ctx.fillRect(0, 400, 512, 112);
        ctx.strokeStyle = '#1e1b4b';
        ctx.lineWidth = 8;
        ctx.strokeRect(4, 402, 504, 106);
        ctx.fillStyle = '#9333ea';
        ctx.fillRect(320, 415, 95, 78);
      });
      const back = makePanel((ctx) => {
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(0, 0, 512, 405);
        ctx.fillStyle = '#6b21a8';
        ctx.fillRect(0, 400, 512, 112);
      });
      const whiteSide = new THREE.MeshToonMaterial({ color: 0xf8fafc, gradientMap: this.toonGradient });
      return [whiteSide, whiteSide, whiteSide, new THREE.MeshToonMaterial({ color: 0x6b21a8 }), front, back];
    }

    // BASE & GEAR 3 (@seasdemise): Open Deep-Red Cardigan + Gold Buttons + X-Scar + Yellow Waist Sash!
    const front = makePanel((ctx) => {
      drawChestAndXScar(ctx, '#7f1d1d');
      ctx.fillStyle = '#b91c1c';
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 7;
      ctx.fillRect(0, 0, 152, 405); ctx.strokeRect(3, 3, 149, 402);
      ctx.fillRect(360, 0, 152, 405); ctx.strokeRect(360, 3, 149, 402);
      // Gold buttons along left placket
      ctx.fillStyle = '#facc15';
      [115, 225, 335].forEach((by) => {
        ctx.beginPath(); ctx.arc(124, by, 14, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      });
      // Bright Yellow Waist Sash with gathered side tie
      ctx.fillStyle = '#eab308';
      ctx.fillRect(0, 400, 512, 112);
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 8;
      ctx.strokeRect(4, 402, 504, 106);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(310, 412, 105, 86); ctx.strokeRect(310, 412, 105, 86);
    });
    const back = makePanel((ctx) => {
      ctx.fillStyle = '#b91c1c';
      ctx.fillRect(0, 0, 512, 405);
      ctx.fillStyle = '#eab308';
      ctx.fillRect(0, 400, 512, 112);
    });
    const redSide = new THREE.MeshToonMaterial({ color: 0xb91c1c, gradientMap: this.toonGradient });
    return [redSide, redSide, redSide, new THREE.MeshToonMaterial({ color: 0xeab308 }), front, back];
  }

  createLuffyArmMaterial(formIndex) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 512;
    const ctx = c.getContext('2d');

    if (formIndex === 2 || formIndex === 3) {
      // Boundman & Snakeman: Bare upper arm -> GLOSSY BLACK ARMAMENT HAKI WITH CRIMSON FLAME RIM!
      ctx.fillStyle = formIndex === 2 ? '#18181b' : '#f3c396';
      ctx.fillRect(0, 0, 256, 200);
      ctx.fillStyle = '#111116';
      ctx.fillRect(0, 195, 256, 317);
      // Crimson red Haki flame transition border & glowing rim!
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.moveTo(0, 200); ctx.lineTo(64, 165); ctx.lineTo(128, 210); ctx.lineTo(192, 165); ctx.lineTo(256, 200);
      ctx.stroke();
      ctx.strokeStyle = '#dc2626';
      ctx.lineWidth = 10;
      ctx.strokeRect(5, 200, 246, 306);
    } else if (formIndex === 4) {
      // Gear 5: White 3/4 sleeve -> bare skin forearm
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(0, 0, 256, 310);
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 7;
      ctx.strokeRect(3, 3, 250, 305);
      ctx.fillStyle = '#f3c396';
      ctx.fillRect(0, 310, 256, 202);
    } else {
      // Base & Gear 3 (@seasdemise): Deep-red 3/4 sleeve with ruffled edge -> bare skin forearm
      ctx.fillStyle = '#b91c1c';
      ctx.fillRect(0, 0, 256, 325);
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 7;
      ctx.strokeRect(3, 3, 250, 320);
      ctx.fillStyle = '#f3c396';
      ctx.fillRect(0, 325, 256, 187);
    }

    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return new THREE.MeshToonMaterial({ map: tex, gradientMap: this.toonGradient });
  }

  createLuffyLegMaterial(formIndex) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 512;
    const ctx = c.getContext('2d');
    // Shorts color: Dark Navy (Base/G3/Boundman), Crimson Red (Snakeman @Hazelcasts!), Pure White (Gear 5!)
    const shortCol = formIndex === 4 ? '#f8fafc' : (formIndex === 3 ? '#b91c1c' : '#1e3a8a');
    ctx.fillStyle = shortCol;
    ctx.fillRect(0, 0, 256, 285);
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(85, 25); ctx.lineTo(115, 265); ctx.moveTo(185, 40); ctx.lineTo(155, 265); ctx.stroke();
    // Fluffy White Rolled Cuff!
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 275, 256, 54);
    ctx.strokeRect(3, 275, 250, 54);
    // Bare shin (or black/crimson Haki feet in Snakeman!)
    ctx.fillStyle = '#f3c396';
    ctx.fillRect(0, 329, 256, 183);
    if (formIndex === 3) {
      ctx.fillStyle = '#18181b';
      ctx.fillRect(0, 405, 256, 107);
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 10;
      ctx.strokeRect(5, 408, 246, 100);
    } else {
      // Classic Brown Straw Sandals!
      ctx.fillStyle = '#78350f';
      ctx.fillRect(0, 456, 256, 56);
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(20, 456); ctx.lineTo(128, 418); ctx.lineTo(236, 456);
      ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return new THREE.MeshToonMaterial({ map: tex, gradientMap: this.toonGradient });
  }

  // Smooth rounded hair strand (8 radial sides, gentle curve, soft tip — no harsh sharp spikes!)
  createSmoothHairStrand(length, width, curveAmount, material) {
    const geo = new THREE.CylinderGeometry(width * 0.22, width, length, 8, 6, false);
    geo.translate(0, length / 2, 0);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const t = Math.max(0, Math.min(1, y / length));
      const profile = Math.sin(Math.pow(1 - t, 0.55) * Math.PI * 0.9) * 0.85 + 0.25 * (1 - t);
      pos.setXYZ(i, x * profile, y, z * profile * 0.78 + curveAmount * t * t);
    }
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, material);
    mesh.castShadow = true;
    const out = new THREE.Mesh(geo, this.inkOutlineMat);
    out.scale.set(1.06, 1.02, 1.06);
    mesh.add(out);
    return mesh;
  }

  buildLuffyHairSets(head, extra) {
    const blackMat = new THREE.MeshToonMaterial({ color: 0x161820, gradientMap: this.toonGradient });
    const whiteNikaMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xe2e8f0,
      emissiveIntensity: 0.58,
      roughness: 0.22,
      metalness: 0.08
    });

    const makeCap = (mat, scaleY = 0.82) => {
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.39, 20, 14), mat);
      cap.position.set(0, 0.52, -0.02);
      cap.scale.set(1.04, scaleY, 1.04);
      this.addInkOutline(cap, 1.05);
      return cap;
    };

    // SET 0: Base / Gear 3 / Boundman — compact, smooth, softly draped black locks (@seasdemise!)
    const hairBase = new THREE.Group();
    hairBase.add(makeCap(blackMat, 0.84));
    // Soft rounded bangs gently hugging forehead & sides (compact, smooth, NOT spiky!)
    const baseStrands = [
      // Gentle forehead bangs draping down smoothly
      [0.0, 0.62, 0.30, 2.75, 0, 0.05, 0.28, 0.085, 0.12],
      [0.14, 0.61, 0.28, 2.65, 0, -0.22, 0.30, 0.085, 0.12],
      [-0.14, 0.61, 0.28, 2.65, 0, 0.22, 0.30, 0.085, 0.12],
      [0.25, 0.57, 0.20, 2.55, 0, -0.45, 0.32, 0.08, 0.10],
      [-0.25, 0.57, 0.20, 2.55, 0, 0.45, 0.32, 0.08, 0.10],
      // Soft side & back tousled locks hugging head tightly
      [0.34, 0.52, 0.02, 2.35, 0, -0.72, 0.32, 0.09, 0.10],
      [-0.34, 0.52, 0.02, 2.35, 0, 0.72, 0.32, 0.09, 0.10],
      [0.26, 0.54, -0.22, -2.35, 0, -0.45, 0.34, 0.095, -0.10],
      [-0.26, 0.54, -0.22, -2.35, 0, 0.45, 0.34, 0.095, -0.10],
      [0.0, 0.56, -0.30, -2.45, 0, 0, 0.35, 0.11, -0.12],
      // Subtle soft crown tufts
      [0.08, 0.74, -0.04, -0.25, 0, -0.35, 0.26, 0.09, -0.10],
      [-0.10, 0.74, -0.04, -0.25, 0, 0.38, 0.25, 0.09, -0.10]
    ];
    baseStrands.forEach(([x, y, z, rx, ry, rz, len, w, curve]) => {
      const s = this.createSmoothHairStrand(len, w, curve, blackMat);
      s.position.set(x, y, z);
      s.rotation.set(rx, ry, rz);
      hairBase.add(s);
    });
    head.add(hairBase);

    // SET 1: Snakeman — smooth slender wavy flame locks rising gracefully (@Hazelcasts!)
    const hairSnake = new THREE.Group();
    hairSnake.add(makeCap(blackMat, 0.86));
    const snakeStrands = [
      [0, 0.70, -0.02, -0.12, 0, 0, 0.76, 0.14, -0.26],
      [0.18, 0.66, -0.02, -0.08, 0, -0.35, 0.68, 0.125, -0.22],
      [-0.18, 0.66, -0.02, -0.08, 0, 0.35, 0.68, 0.125, -0.22],
      [0.28, 0.52, -0.04, 0, 0, -0.72, 0.56, 0.115, -0.18],
      [-0.28, 0.52, -0.04, 0, 0, 0.72, 0.56, 0.115, -0.18],
      [0.24, 0.48, 0.08, 2.55, 0, -0.4, 0.52, 0.10, 0.15],
      [-0.24, 0.48, 0.08, 2.55, 0, 0.4, 0.52, 0.10, 0.15],
      [0, 0.62, 0.30, 2.7, 0, 0.05, 0.32, 0.085, 0.11]
    ];
    snakeStrands.forEach(([x, y, z, rx, ry, rz, len, w, curve]) => {
      const s = this.createSmoothHairStrand(len, w, curve, blackMat);
      s.position.set(x, y, z);
      s.rotation.set(rx, ry, rz);
      hairSnake.add(s);
    });
    hairSnake.visible = false;
    head.add(hairSnake);

    // SET 2: Gear 5 Nika — soft puffy white cloud-curls & silky flame wisps (@kittenmaster309!)
    const hairG5 = new THREE.Group();
    hairG5.add(makeCap(whiteNikaMat, 0.88));
    // Soft cloud curl puffs framing crown & temples
    const puffPos = [
      [0, 0.78, 0.02, 0.24], [0.22, 0.72, 0.04, 0.20], [-0.22, 0.72, 0.04, 0.20],
      [0.32, 0.58, 0.0, 0.17], [-0.32, 0.58, 0.0, 0.17], [0, 0.68, -0.22, 0.24]
    ];
    puffPos.forEach(([x, y, z, r]) => {
      const pf = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 12), whiteNikaMat);
      pf.position.set(x, y, z);
      this.addInkOutline(pf, 1.05);
      hairG5.add(pf);
    });
    // Graceful sleek white swirling flame wisps
    const g5Strands = [
      [0, 0.78, -0.02, -0.1, 0, 0.08, 0.72, 0.14, -0.32],
      [0.20, 0.72, -0.02, -0.08, 0, -0.45, 0.64, 0.125, -0.26],
      [-0.20, 0.72, -0.02, -0.08, 0, 0.45, 0.64, 0.125, -0.26],
      [0.14, 0.62, 0.29, 2.62, 0, -0.28, 0.30, 0.085, 0.14],
      [-0.14, 0.62, 0.29, 2.62, 0, 0.28, 0.30, 0.085, 0.14]
    ];
    g5Strands.forEach(([x, y, z, rx, ry, rz, len, w, curve]) => {
      const s = this.createSmoothHairStrand(len, w, curve, whiteNikaMat);
      s.position.set(x, y, z);
      s.rotation.set(rx, ry, rz);
      hairG5.add(s);
    });
    hairG5.visible = false;
    head.add(hairG5);

    extra.luffyHairSets = { base: hairBase, snake: hairSnake, gear5: hairG5 };
  }

  dressLuffyR6(torso, head, lArm, rArm, lLeg, rLeg, extra) {
    const skinMat = new THREE.MeshToonMaterial({ color: 0xf3c396, gradientMap: this.toonGradient });

    // 1. Flush Roblox R6 Cylindrical Head + Luffy Anime Face
    const headCyl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.36, 0.60, 24, 1, true),
      new THREE.MeshToonMaterial({ map: this.createLuffyFace(0), gradientMap: this.toonGradient })
    );
    headCyl.position.y = 0.30;
    headCyl.rotation.y = Math.PI;
    headCyl.castShadow = true;
    head.add(headCyl);
    extra.r6FaceMesh = headCyl;

    const topDome = new THREE.Mesh(new THREE.SphereGeometry(0.36, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), skinMat);
    topDome.scale.y = 0.28; topDome.position.y = 0.60;
    const botDome = new THREE.Mesh(new THREE.SphereGeometry(0.36, 20, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), skinMat);
    botDome.scale.y = 0.22; botDome.position.y = 0.0;
    head.add(topDome, botDome);

    // 2. Flush Roblox R6 Torso (2:2:1)
    const torsoMesh = new THREE.Mesh(new THREE.BoxGeometry(1.04, 1.06, 0.52), this.createLuffyTorsoMaterials(0));
    torsoMesh.position.y = 0.53;
    torsoMesh.castShadow = true;
    this.addInkOutline(torsoMesh, 1.035);
    torso.add(torsoMesh);
    extra.r6TorsoMesh = torsoMesh;

    // 3. Iconic Straw Hat Hanging Neatly on Back of Neck (visible in Base & Gear 3!)
    const hatGrp = new THREE.Group();
    const strawMat = new THREE.MeshToonMaterial({ color: 0xfde047, gradientMap: this.toonGradient });
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.64, 0.05, 18), strawMat);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), strawMat);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.09, 14), new THREE.MeshToonMaterial({ color: 0xdc2626 }));
    band.position.y = 0.06;
    hatGrp.add(brim, dome, band);
    hatGrp.rotation.x = -Math.PI * 0.42;
    hatGrp.position.set(0, 0.78, -0.34);
    torso.add(hatGrp);
    extra.luffyHat = hatGrp;

    // 4. Flush Roblox R6 Arms + Hidden Gear 3 Giant Glossy Haki Fists!
    const armMat = this.createLuffyArmMaterial(0);
    const giantHakiMat = new THREE.MeshStandardMaterial({ color: 0x18181b, emissive: 0x991b1b, emissiveIntensity: 0.45, metalness: 0.55, roughness: 0.2 });
    [lArm, rArm].forEach((arm) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.50, 1.06, 0.50), armMat);
      m.position.y = -0.51;
      m.castShadow = true;
      this.addInkOutline(m, 1.04);
      arm.add(m);
      extra.armMeshes.push(m);

      // Gear 3 Giant Inflated Armament Haki Fist!
      const gf = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.96, 0.92), giantHakiMat);
      gf.position.y = -1.06;
      this.addInkOutline(gf, 1.05);
      gf.visible = false;
      arm.add(gf);
      extra.luffyGear3Fists.push(gf);
    });

    // 5. Flush Roblox R6 Legs
    const legMat = this.createLuffyLegMaterial(0);
    [lLeg, rLeg].forEach((leg) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.51, 1.12, 0.51), legMat);
      m.position.y = -0.56;
      m.castShadow = true;
      this.addInkOutline(m, 1.04);
      leg.add(m);
      extra.legMeshes.push(m);
    });

    // 6. All 3 Luffy Hair Sets (Base, Snakeman, Gear 5 White Curls!)
    this.buildLuffyHairSets(head, extra);

    // 7. Sculpted Puffy White Steam / Hagoromo Cloud Scarf (Boundman, Snakeman & Gear 5!)
    const scarfGrp = new THREE.Group();
    const cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.86 });
    const arcPts = [
      new THREE.Vector3(-0.98, 0.55, 0.35),
      new THREE.Vector3(-1.12, 1.25, -0.18),
      new THREE.Vector3(-0.62, 1.92, -0.32),
      new THREE.Vector3(0.0, 2.08, -0.36),
      new THREE.Vector3(0.62, 1.92, -0.32),
      new THREE.Vector3(1.12, 1.25, -0.18),
      new THREE.Vector3(0.98, 0.55, 0.35)
    ];
    const scarfTube = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(arcPts), 24, 0.19, 8, false),
      cloudMat
    );
    scarfGrp.add(scarfTube);
    // Puffy cloud puffs along the Hagoromo ring
    arcPts.forEach((pt) => {
      const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 1), cloudMat);
      puff.position.copy(pt);
      scarfGrp.add(puff);
    });
    scarfGrp.visible = false;
    torso.add(scarfGrp);
    extra.luffyScarf = scarfGrp;

    // 8. Soft Glowing Flame/Steam Aura Planes (Red-Black Haki in Gear 4/Snakeman, Pure White-Gold in Gear 5!)
    const auraGrp = new THREE.Group();
    const flameMat = new THREE.MeshBasicMaterial({
      map: this.createFlameAuraTexture('rgba(255, 255, 255, 0.85)', 'rgba(220, 38, 38, 0.45)'),
      transparent: true,
      opacity: 0.8,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const p1 = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.8), flameMat);
    p1.position.y = 0.72;
    const p2 = p1.clone(); p2.rotation.y = Math.PI / 2;
    auraGrp.add(p1, p2);
    auraGrp.visible = false;
    torso.add(auraGrp);
    extra.astdBackAura = auraGrp;
    extra.flameMat = flameMat;
  }

  // ---- 3. NARUTO UZUMAKI (4-TAIL CRIMSON, 9-TAIL BEAST & GOLDEN KURAMA LINK MODE!) ----
  dressNaruto(torso, head, lArm, rArm, lLeg, rLeg, skinMat, extra) {
    const orangeMat = new THREE.MeshToonMaterial({ color: 0xf97316 });
    const blackMat = new THREE.MeshToonMaterial({ color: 0x18181b });
    const redMat = new THREE.MeshToonMaterial({ color: 0xdc2626 });
    const navyMat = new THREE.MeshToonMaterial({ color: 0x1e3a8a });
    const metalMat = new THREE.MeshStandardMaterial({ color: 0xd4d4d8, metalness: 0.85, roughness: 0.2 });
    const blondeMat = new THREE.MeshToonMaterial({ color: 0xfacc15 });

    const lowerChest = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.56, 0.46), orangeMat);
    lowerChest.position.y = 0.28;
    lowerChest.castShadow = true;
    torso.add(lowerChest);
    extra.chestMeshes.push(lowerChest);

    const upperChest = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.48, 0.48), blackMat);
    upperChest.position.y = 0.78;
    upperChest.castShadow = true;
    torso.add(upperChest);
    extra.chestMeshes.push(upperChest);

    const crest = new THREE.Mesh(new THREE.CircleGeometry(0.22, 16), redMat);
    crest.position.set(0, 0.56, -0.25);
    crest.rotation.y = Math.PI;
    torso.add(crest);

    [lArm, rArm].forEach((arm) => {
      const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.145, 0.44, 8), blackMat);
      upper.position.y = -0.22;
      arm.add(upper);
      extra.armMeshes.push(upper);
      const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.135, 0.44, 8), orangeMat);
      lower.position.y = -0.64;
      arm.add(lower);
      extra.armMeshes.push(lower);
      const fist = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), skinMat);
      fist.position.y = -0.94;
      arm.add(fist);
    });

    [lLeg, rLeg].forEach((leg) => {
      const pant = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.17, 1.36, 8), orangeMat);
      pant.position.y = -0.68;
      pant.castShadow = true;
      leg.add(pant);
      const sandal = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.22, 0.42), blackMat);
      sandal.position.set(0, -1.52, 0.08);
      leg.add(sandal);
    });

    const headband = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.17, 0.68), navyMat);
    headband.position.set(0, 0.61, 0);
    head.add(headband);
    const metalPlate = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.13, 0.06), metalMat);
    metalPlate.position.set(0, 0.61, 0.34);
    head.add(metalPlate);

    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.36, 10, 10), blondeMat);
    cap.position.set(0, 0.63, -0.02);
    head.add(cap);
    extra.hairMeshes.push(cap);
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * Math.PI * 2;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.48, 5), blondeMat);
      spike.position.set(Math.sin(a) * 0.3, 0.81, Math.cos(a) * 0.28);
      spike.rotation.z = -Math.sin(a) * 0.72;
      spike.rotation.x = Math.cos(a) * 0.62;
      head.add(spike);
      extra.hairMeshes.push(spike);
    }

    // 9 Articulated Fox Tails (4 in 4-Tail, 8 in 8-Tail, 9 in KCM2!)
    for (let t = 0; t < 9; t++) {
      const tail = new THREE.Mesh(
        new THREE.ConeGeometry(0.18, 2.55, 6),
        new THREE.MeshBasicMaterial({ color: 0xb91c1c, transparent: true, opacity: 0.85 })
      );
      const spread = (t - 4) * 0.26;
      tail.position.set(Math.sin(spread) * 0.9, 0.55 + Math.abs(t - 4) * 0.05, -0.88);
      tail.rotation.x = -1.12;
      tail.rotation.z = -spread * 1.05;
      tail.visible = false;
      torso.add(tail);
      extra.kuramaTails.push(tail);
    }

    // SAGE MODE (Tiên Nhân Thuật): Red-Black Cloak + Giant Summoning Scroll on Back!
    const sageGroup = new THREE.Group();
    const sageCape = new THREE.Mesh(
      new THREE.BoxGeometry(1.12, 1.48, 0.14),
      new THREE.MeshToonMaterial({ color: 0xdc2626 })
    );
    sageCape.position.set(0, -0.1, -0.32);
    sageCape.rotation.x = 0.14;
    const scrollCyl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.18, 1.35, 10),
      new THREE.MeshToonMaterial({ color: 0x991b1b })
    );
    scrollCyl.rotation.z = Math.PI / 2;
    scrollCyl.position.set(0, 0.48, -0.44);
    const scrollCapL = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.12, 10), new THREE.MeshToonMaterial({ color: 0xfef3c7 }));
    scrollCapL.rotation.z = Math.PI / 2;
    scrollCapL.position.set(-0.68, 0.48, -0.44);
    const scrollCapR = scrollCapL.clone();
    scrollCapR.position.x = 0.68;
    sageGroup.add(sageCape, scrollCyl, scrollCapL, scrollCapR);
    sageGroup.visible = false;
    torso.add(sageGroup);
    extra.sageCloak = sageGroup;

    // 8-TAILS TRANSFORMATION: Exposed White Fox Ribcage + Fox Skull Mask!
    const skelGroup = new THREE.Group();
    const boneMat = new THREE.MeshToonMaterial({ color: 0xf8fafc });
    for (let r = 0; r < 3; r++) {
      const rib = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.06, 6, 14, Math.PI * 1.3), boneMat);
      rib.position.set(0, 0.35 + r * 0.26, 0.04);
      rib.rotation.x = Math.PI / 2;
      rib.rotation.z = -Math.PI * 0.15;
      skelGroup.add(rib);
    }
    const skullSnout = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.68, 5), boneMat);
    skullSnout.rotation.x = Math.PI / 2;
    skullSnout.position.set(0, 1.36, 0.42);
    skelGroup.add(skullSnout);
    skelGroup.visible = false;
    torso.add(skelGroup);
    extra.eightTailsSkeleton = skelGroup;
  }

  // =========================================================================
  // 4. GILGAMESH — KING OF HEROES (FORM 1: FULL GOLDEN ARMOR + MASSIVE SPIKED PAULDRONS
  //    & FORM 2: SHIRTLESS BABYLONIAN MARKINGS, SPIKED NECKLACE, SILVER CHAINS & CRIMSON SKIRT!)
  // =========================================================================
  createGilgameshFace(formIndex = 0) {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 512;
    const ctx = c.getContext('2d');
    const cx = 256;
    const isForm2 = formIndex >= 1;

    // Warm smooth peach-tan anime skin matching reference photo
    ctx.fillStyle = '#dfb594';
    ctx.fillRect(0, 0, 512, 512);
    // Soft cheek/jaw shading for 3D anime depth
    const jawG = ctx.createLinearGradient(0, 380, 0, 512);
    jawG.addColorStop(0, 'rgba(140, 82, 52, 0)');
    jawG.addColorStop(1, 'rgba(120, 62, 36, 0.32)');
    ctx.fillStyle = jawG;
    ctx.fillRect(0, 380, 512, 132);

    // Subtle hairline at very top (leaving wide open regal forehead so face features stand out boldly!)
    ctx.fillStyle = '#e5be28';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(512, 0);
    ctx.lineTo(512, 128);
    ctx.lineTo(352, 126);
    ctx.lineTo(324, 108);
    ctx.lineTo(cx, 152); // Sharp V widow's peak
    ctx.lineTo(188, 108);
    ctx.lineTo(160, 126);
    ctx.lineTo(0, 128);
    ctx.closePath();
    ctx.fill();
    // Golden sideburns cleanly framing edges
    ctx.fillRect(0, 120, 96, 175);
    ctx.fillRect(416, 120, 96, 175);

    // BOLD, SHARP ANIME EYEBROWS (Stern low king furrow in Form 1; Cocked arrogant brows in Form 2!)
    ctx.fillStyle = '#7c5310';
    ctx.strokeStyle = '#180c06';
    ctx.lineWidth = 3.2;
    [-1, 1].forEach((s) => {
      ctx.beginPath();
      if (isForm2) {
        ctx.moveTo(cx + s * 12, 226);
        ctx.lineTo(cx + s * 76, 198);
        ctx.lineTo(cx + s * 78, 210);
        ctx.lineTo(cx + s * 13, 236);
      } else {
        ctx.moveTo(cx + s * 12, 228);
        ctx.lineTo(cx + s * 74, 214);
        ctx.lineTo(cx + s * 76, 225);
        ctx.lineTo(cx + s * 13, 238);
      }
      ctx.closePath();
      ctx.fill(); ctx.stroke();
    });
    // Subtle stern brow furrow crease between eyes (gives true King of Heroes intensity!)
    ctx.strokeStyle = '#8b573c';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(cx - 7, 224); ctx.lineTo(cx - 4, 244);
    ctx.moveTo(cx + 7, 224); ctx.lineTo(cx + 4, 244);
    ctx.stroke();

    // BIG, CLEAR, PIERCING CRIMSON-RED KING OF HEROES EYES!
    [-1, 1].forEach((s) => {
      const ex = cx + s * 45;
      const ey = 256;
      const eyeH = isForm2 ? 14 : 11.5;

      // Crisp white sclera
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(ex - s * 24, ey - 3);
      ctx.lineTo(ex + s * 28, ey - eyeH);
      ctx.lineTo(ex + s * 23, ey + eyeH);
      ctx.lineTo(ex - s * 20, ey + eyeH - 2);
      ctx.closePath();
      ctx.fill();

      // Bold jet-black winged upper eyelash & subtle lower lash
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 7.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(ex - s * 26, ey - 3);
      ctx.lineTo(ex + s * 30, ey - eyeH - 1);
      ctx.stroke();
      ctx.lineWidth = 3.0;
      ctx.beginPath();
      ctx.moveTo(ex - s * 19, ey + eyeH - 1);
      ctx.lineTo(ex + s * 21, ey + eyeH);
      ctx.stroke();

      // Luminous Crimson Iris + Dark Ring + Vertical Slit Pupil + Bright White Catchlight!
      ctx.fillStyle = '#991b1b';
      ctx.beginPath();
      ctx.arc(ex - s * 2, ey + 1, isForm2 ? 12.2 : 10.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(ex - s * 2, ey + 2.5, isForm2 ? 7.5 : 6.2, 0, Math.PI * 2);
      ctx.fill();
      // Vertical dragon/king slit pupil
      ctx.fillStyle = '#09090b';
      ctx.fillRect(ex - s * 2 - 2.0, ey - 7, 4.0, 15);
      // Crisp white anime eye highlight
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex - s * 6, ey - 3.5, 3.4, 0, Math.PI * 2);
      ctx.fill();
    });

    // Clear Anime Nose Bridge & Shadow (matches reference close-up!)
    ctx.strokeStyle = '#6e3d24';
    ctx.lineWidth = 4.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx, 272);
    ctx.lineTo(cx - 2, 326);
    ctx.lineTo(cx + 5, 330);
    ctx.stroke();
    ctx.fillStyle = 'rgba(110, 61, 36, 0.22)';
    ctx.beginPath();
    ctx.moveTo(cx, 272); ctx.lineTo(cx - 11, 326); ctx.lineTo(cx - 2, 326); ctx.closePath();
    ctx.fill();

    // Expressive Royal Mouth (Form 1: Cold stern mouth + chin dimple | Form 2: Smug arrogant toothy smirk!)
    if (isForm2) {
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#240f08';
      ctx.lineWidth = 4.8;
      ctx.beginPath();
      ctx.moveTo(cx - 30, 362);
      ctx.quadraticCurveTo(cx + 2, 366, cx + 34, 352);
      ctx.quadraticCurveTo(cx + 5, 384, cx - 30, 362);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.strokeStyle = '#2d140a';
      ctx.lineWidth = 5.2;
      ctx.beginPath();
      ctx.moveTo(cx - 20, 364);
      ctx.quadraticCurveTo(cx, 361, cx + 20, 364);
      ctx.stroke();
      // Subtle lower lip shadow dash
      ctx.strokeStyle = 'rgba(105, 56, 34, 0.55)';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(cx - 9, 376);
      ctx.lineTo(cx + 9, 376);
      ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  createGilgameshMaterials(formIndex = 0) {
    const isForm2 = formIndex >= 1;

    // Using emissiveMap: tex ensures bright gold gleams while BLACK INK ARMOR LINES stay 100% JET-BLACK & BOLD!
    const makeGoldPanel = (drawFn) => {
      const c = document.createElement('canvas');
      c.width = 512; c.height = 512;
      const ctx = c.getContext('2d');
      drawFn(ctx);
      const tex = new THREE.CanvasTexture(c);
      tex.needsUpdate = true;
      return new THREE.MeshStandardMaterial({
        map: tex,
        emissive: 0xd99b08,
        emissiveMap: tex,
        emissiveIntensity: 0.42,
        metalness: 0.34,
        roughness: 0.24
      });
    };

    const makeSkinPanel = (drawFn) => {
      const c = document.createElement('canvas');
      c.width = 512; c.height = 512;
      const ctx = c.getContext('2d');
      drawFn(ctx);
      const tex = new THREE.CanvasTexture(c);
      tex.needsUpdate = true;
      return new THREE.MeshToonMaterial({ map: tex, gradientMap: this.toonGradient });
    };

    // Shared Ornate Golden Greaves / Leg Armor with EXTRA-BOLD Black Engraved Lines & Dark-Navy Knee Diamonds!
    const legMat = makeGoldPanel((ctx) => {
      const g = ctx.createLinearGradient(0, 0, 512, 0);
      g.addColorStop(0, '#9c6804');
      g.addColorStop(0.24, '#fef08a');
      g.addColorStop(0.54, '#facc15');
      g.addColorStop(0.80, '#d99808');
      g.addColorStop(1, '#6b4203');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 512, 512);

      // Deep warm metallic shadow strips beneath each horizontal armor plate for crisp 3D depth!
      ctx.fillStyle = 'rgba(72, 34, 4, 0.48)';
      [78, 148, 224, 310, 392, 444].forEach((y) => {
        ctx.fillRect(8, y - 14, 496, 14);
      });

      // EXTRA-BOLD jet-black armor outlines & plate seams!
      ctx.strokeStyle = '#050507';
      ctx.lineWidth = 18;
      ctx.strokeRect(8, 8, 496, 496);

      ctx.lineWidth = 15;
      [78, 148, 224, 310, 392, 444].forEach((y) => {
        ctx.beginPath(); ctx.moveTo(8, y); ctx.lineTo(504, y); ctx.stroke();
      });
      // Bold vertical decorative thigh plate ribs + rivets
      ctx.lineWidth = 12;
      ctx.beginPath();
      ctx.moveTo(118, 12); ctx.lineTo(118, 224);
      ctx.moveTo(394, 12); ctx.lineTo(394, 224);
      ctx.moveTo(256, 310); ctx.lineTo(256, 444);
      ctx.stroke();

      // Iconic Dark-Navy Diamond / Chevron Knee Accents with HEAVY Black Framing!
      ctx.fillStyle = '#141d34';
      ctx.beginPath();
      ctx.moveTo(16, 224); ctx.lineTo(152, 224); ctx.lineTo(84, 310); ctx.closePath();
      ctx.moveTo(360, 224); ctx.lineTo(496, 224); ctx.lineTo(428, 310); ctx.closePath();
      ctx.moveTo(154, 310); ctx.lineTo(256, 226); ctx.lineTo(358, 310); ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#050507';
      ctx.lineWidth = 14;
      ctx.stroke();

      // Bold sculpted golden armored sabaton toe/boot overlapping chevrons at bottom!
      ctx.lineWidth = 15;
      ctx.beginPath();
      ctx.moveTo(10, 500); ctx.lineTo(256, 404); ctx.lineTo(502, 500);
      ctx.moveTo(58, 500); ctx.lineTo(256, 442); ctx.lineTo(454, 500);
      ctx.moveTo(130, 500); ctx.lineTo(256, 472); ctx.lineTo(382, 500);
      ctx.stroke();
    });

    const goldSolid = new THREE.MeshStandardMaterial({
      color: 0xf7cd36,
      emissive: 0xb87e00,
      emissiveIntensity: 0.42,
      metalness: 0.36,
      roughness: 0.22
    });

    if (!isForm2) {
      // === FORM 1: FULL GLEAMING GOLDEN ARMOR WITH EXTRA-BOLD ENGRAVED BLACK INK LINES! ===
      const torsoFront = makeGoldPanel((ctx) => {
        // Rich warm metallic gold base gradient
        const g = ctx.createLinearGradient(0, 0, 512, 512);
        g.addColorStop(0, '#9c6304');
        g.addColorStop(0.26, '#fef08a');
        g.addColorStop(0.54, '#eab308');
        g.addColorStop(0.84, '#b87406');
        g.addColorStop(1, '#6b3e04');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 512, 512);

        // Dark-navy high neck undersuit + outer side rib armor cutouts
        ctx.fillStyle = '#0e1422';
        ctx.beginPath();
        ctx.moveTo(126, 0); ctx.lineTo(386, 0); ctx.lineTo(320, 114); ctx.lineTo(192, 114); ctx.closePath();
        ctx.fill();
        ctx.fillRect(0, 200, 48, 180);
        ctx.fillRect(464, 200, 48, 180);

        // TWO SCULPTED ROUNDED GOLDEN PECTORAL PLATES with BOLD dark ink contour & rich metallic depth!
        [136, 376].forEach((px) => {
          const pg = ctx.createRadialGradient(px, 118, 14, px, 136, 138);
          pg.addColorStop(0, '#fef9c3');
          pg.addColorStop(0.42, '#facc15');
          pg.addColorStop(0.76, '#b87606');
          pg.addColorStop(1, '#572e06');
          ctx.fillStyle = pg;
          ctx.beginPath();
          ctx.ellipse(px, 140, 114, 84, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#050507';
          ctx.lineWidth = 17;
          ctx.stroke();
        });

        // Sculpted golden center abdominal cuirass plate with bold engraved border!
        const ag = ctx.createLinearGradient(60, 220, 452, 420);
        ag.addColorStop(0, '#854d0e');
        ag.addColorStop(0.32, '#fef08a');
        ag.addColorStop(0.62, '#eab308');
        ag.addColorStop(1, '#6b3e04');
        ctx.fillStyle = ag;
        ctx.beginPath();
        ctx.moveTo(32, 228); ctx.quadraticCurveTo(256, 184, 480, 228);
        ctx.lineTo(490, 404); ctx.lineTo(22, 404); ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#050507';
        ctx.lineWidth = 17;
        ctx.stroke();

        // Bold outer chest border, V-collar frame & crisp armor seam lines
        ctx.strokeStyle = '#050507';
        ctx.lineWidth = 18;
        ctx.strokeRect(6, 6, 500, 500);
        ctx.lineWidth = 15;
        ctx.beginPath();
        ctx.moveTo(126, 0); ctx.lineTo(256, 152); ctx.lineTo(386, 0);
        ctx.moveTo(256, 152); ctx.lineTo(256, 396);
        ctx.moveTo(22, 386); ctx.lineTo(490, 386);
        ctx.stroke();

        // EXTRA-BOLD Signature Dark-Navy Braided Y-Clasp Bow & Vertical Cords in Center Valley!
        ctx.strokeStyle = '#090e1a';
        ctx.lineWidth = 28;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(142, 180); ctx.quadraticCurveTo(212, 152, 256, 174);
        ctx.moveTo(370, 180); ctx.quadraticCurveTo(300, 152, 256, 174);
        ctx.moveTo(246, 174); ctx.quadraticCurveTo(224, 250, 210, 326);
        ctx.moveTo(266, 174); ctx.quadraticCurveTo(288, 250, 302, 326);
        ctx.stroke();
        ctx.strokeStyle = '#1e3a5f';
        ctx.lineWidth = 10;
        ctx.stroke();
        ctx.fillStyle = '#090e1a';
        ctx.beginPath(); ctx.arc(256, 174, 24, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#60a5fa';
        ctx.lineWidth = 3.5;
        ctx.stroke();

        // Golden waist rim blending behind 3D waist belt
        ctx.fillStyle = '#eab308';
        ctx.fillRect(0, 406, 512, 106);
        ctx.strokeStyle = '#050507';
        ctx.lineWidth = 16;
        ctx.strokeRect(6, 406, 500, 100);
      });

      const torsoBack = makeGoldPanel((ctx) => {
        const g = ctx.createLinearGradient(0, 0, 512, 512);
        g.addColorStop(0, '#fef08a'); g.addColorStop(0.5, '#eab308'); g.addColorStop(1, '#713f12');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 512, 512);
        ctx.fillStyle = '#0e1422';
        ctx.fillRect(145, 0, 222, 74);
        ctx.strokeStyle = '#050507';
        ctx.lineWidth = 18;
        ctx.strokeRect(8, 8, 496, 496);
        ctx.lineWidth = 15;
        ctx.beginPath();
        ctx.moveTo(256, 74); ctx.lineTo(256, 496);
        ctx.moveTo(16, 185); ctx.lineTo(496, 185);
        ctx.moveTo(16, 320); ctx.lineTo(496, 320);
        ctx.moveTo(16, 415); ctx.lineTo(496, 415);
        ctx.stroke();
      });

      // Form 1 Arms: Bold dark-navy bicep sleeve + crisp heavy-inked golden rings & broad golden gauntlet!
      const armForm1 = makeGoldPanel((ctx) => {
        const goldGrad = (y) => {
          const bg = ctx.createLinearGradient(0, y, 512, y);
          bg.addColorStop(0, '#6b3e04');
          bg.addColorStop(0.28, '#fef08a');
          bg.addColorStop(0.58, '#eab308');
          bg.addColorStop(0.86, '#b87606');
          bg.addColorStop(1, '#572e06');
          return bg;
        };
        ctx.fillStyle = '#0e1422';
        ctx.fillRect(0, 0, 512, 512);
        ctx.fillStyle = goldGrad(0);
        ctx.fillRect(0, 0, 512, 132);
        ctx.strokeStyle = '#050507';
        ctx.lineWidth = 16;
        ctx.strokeRect(4, 4, 504, 128);
        const nv = ctx.createLinearGradient(0, 132, 512, 132);
        nv.addColorStop(0, '#070b14'); nv.addColorStop(0.42, '#223357'); nv.addColorStop(1, '#070b14');
        ctx.fillStyle = nv;
        ctx.fillRect(0, 132, 512, 86);
        [218, 250, 282].forEach((by) => {
          ctx.fillStyle = goldGrad(by);
          ctx.fillRect(6, by, 500, 24);
          ctx.strokeStyle = '#050507';
          ctx.lineWidth = 12;
          ctx.strokeRect(6, by, 500, 24);
        });
        ctx.fillStyle = goldGrad(316);
        ctx.fillRect(6, 314, 500, 114);
        ctx.strokeStyle = '#050507';
        ctx.lineWidth = 16;
        ctx.strokeRect(6, 314, 500, 114);
        [434, 472].forEach((by) => {
          ctx.fillStyle = goldGrad(by);
          ctx.fillRect(6, by, 500, 32);
          ctx.strokeStyle = '#050507';
          ctx.lineWidth = 13;
          ctx.strokeRect(6, by, 500, 32);
        });
      });

      return {
        torsoMats: [goldSolid, goldSolid, goldSolid, goldSolid, torsoFront, torsoBack],
        rightArmMat: armForm1,
        leftArmMat: armForm1,
        legMat,
        goldSolid
      };
    }

    // === FORM 2: SHIRTLESS MUSCULAR KING WITH RED BABYLONIAN MARKINGS! ===
    const skinTone = '#d9a780';
    const torsoFrontF2 = makeSkinPanel((ctx) => {
      ctx.fillStyle = skinTone;
      ctx.fillRect(0, 0, 512, 512);

      // Bold comic/anime chest, shoulder, rib & 6-pack abs shading (exact Form 2 art style!)
      ctx.strokeStyle = '#1e100a';
      ctx.fillStyle = 'rgba(72, 34, 18, 0.28)';
      ctx.lineWidth = 7;
      // Shoulder/collarbone shadow arches
      ctx.beginPath();
      ctx.moveTo(12, 130); ctx.quadraticCurveTo(95, 56, 200, 74);
      ctx.moveTo(500, 130); ctx.quadraticCurveTo(417, 56, 312, 74);
      ctx.stroke();
      // Sculpted pec lines
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.moveTo(64, 215); ctx.quadraticCurveTo(160, 248, 252, 224);
      ctx.moveTo(448, 215); ctx.quadraticCurveTo(352, 248, 260, 224);
      ctx.stroke();
      // Ribcage serratus hatch strokes
      ctx.lineWidth = 5;
      for (let r = 0; r < 4; r++) {
        const ry = 250 + r * 30;
        ctx.beginPath();
        ctx.moveTo(54, ry); ctx.lineTo(138, ry + 14);
        ctx.moveTo(458, ry); ctx.lineTo(374, ry + 14);
        ctx.stroke();
      }
      // Crisp 6-pack abs
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(256, 228); ctx.lineTo(256, 442);
      ctx.moveTo(168, 242); ctx.quadraticCurveTo(156, 336, 178, 434);
      ctx.moveTo(344, 242); ctx.quadraticCurveTo(356, 336, 334, 434);
      ctx.moveTo(174, 294); ctx.quadraticCurveTo(256, 306, 338, 294);
      ctx.moveTo(176, 356); ctx.quadraticCurveTo(256, 368, 336, 356);
      ctx.moveTo(182, 412); ctx.quadraticCurveTo(256, 422, 330, 412);
      ctx.stroke();

      // ICONIC ANGULAR CRIMSON-RED BABYLONIAN MARKINGS across chest & abs!
      ctx.strokeStyle = '#b91c1c';
      ctx.lineWidth = 14;
      ctx.lineCap = 'square';
      ctx.lineJoin = 'miter';
      ctx.beginPath();
      // Left-viewer diagonal slash across pec
      ctx.moveTo(0, 174); ctx.lineTo(148, 128); ctx.lineTo(188, 92);
      ctx.moveTo(18, 188); ctx.lineTo(168, 242); ctx.lineTo(92, 276);
      // Right-viewer sharp zigzag lightning curse across pec & ribs
      ctx.moveTo(372, 68); ctx.lineTo(440, 178); ctx.lineTo(366, 244); ctx.lineTo(448, 286);
      ctx.moveTo(384, 152); ctx.lineTo(512, 166);
      // Lower right abdominal crimson V-chevron
      ctx.moveTo(486, 336); ctx.lineTo(354, 344); ctx.lineTo(416, 432);
      ctx.stroke();

      // Golden armored waist rim at bottom edge of torso
      const wg = ctx.createLinearGradient(0, 432, 0, 512);
      wg.addColorStop(0, '#fef08a'); wg.addColorStop(0.5, '#eab308'); wg.addColorStop(1, '#9a6505');
      ctx.fillStyle = wg;
      ctx.fillRect(0, 444, 512, 68);
      ctx.strokeStyle = '#111113';
      ctx.lineWidth = 8;
      ctx.strokeRect(4, 444, 504, 64);
    });

    const torsoBackF2 = makeSkinPanel((ctx) => {
      ctx.fillStyle = skinTone;
      ctx.fillRect(0, 0, 512, 512);
      ctx.strokeStyle = '#1e100a';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(256, 75); ctx.lineTo(256, 440);
      ctx.moveTo(95, 130); ctx.quadraticCurveTo(165, 220, 210, 290);
      ctx.moveTo(417, 130); ctx.quadraticCurveTo(347, 220, 302, 290);
      ctx.stroke();
      // Back Babylonian crimson markings
      ctx.strokeStyle = '#b91c1c';
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.moveTo(60, 120); ctx.lineTo(210, 210); ctx.lineTo(120, 315);
      ctx.moveTo(452, 120); ctx.lineTo(302, 210); ctx.lineTo(392, 315);
      ctx.stroke();
      ctx.fillStyle = '#eab308';
      ctx.fillRect(0, 444, 512, 68);
    });

    // Anatomical RIGHT arm (viewer's LEFT, lArm): Bare muscular upper arm + crimson markings + GOLDEN FOREARM BRACER!
    const rightArmF2 = makeSkinPanel((ctx) => {
      ctx.fillStyle = skinTone;
      ctx.fillRect(0, 0, 512, 512);
      // Bold muscular arm linework
      ctx.strokeStyle = '#1e100a';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(112, 118); ctx.quadraticCurveTo(168, 225, 148, 336);
      ctx.moveTo(396, 118); ctx.quadraticCurveTo(342, 225, 362, 336);
      ctx.moveTo(154, 152); ctx.quadraticCurveTo(256, 120, 358, 152);
      ctx.stroke();
      // Angular crimson-red tattoo bands across bare upper arm!
      ctx.strokeStyle = '#b91c1c';
      ctx.lineWidth = 16;
      ctx.beginPath();
      ctx.moveTo(0, 142); ctx.lineTo(240, 178); ctx.lineTo(512, 136);
      ctx.moveTo(0, 258); ctx.lineTo(270, 286); ctx.lineTo(512, 266);
      ctx.stroke();
      // Thick gleaming GOLDEN ARMORED VAMBRACE / BRACER on lower forearm!
      const bg = ctx.createLinearGradient(0, 356, 512, 356);
      bg.addColorStop(0, '#9a6505');
      bg.addColorStop(0.32, '#fef08a');
      bg.addColorStop(0.65, '#eab308');
      bg.addColorStop(1, '#8a5604');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 358, 512, 154);
      ctx.strokeStyle = '#111113';
      ctx.lineWidth = 12;
      ctx.strokeRect(4, 358, 504, 150);
      ctx.beginPath();
      ctx.moveTo(0, 392); ctx.lineTo(512, 392);
      ctx.moveTo(0, 474); ctx.lineTo(512, 474);
      ctx.stroke();
    });

    // Anatomical LEFT arm (viewer's RIGHT, rArm): Bare muscular arm ready for 3D Coiled Silver Chains!
    const leftArmF2 = makeSkinPanel((ctx) => {
      ctx.fillStyle = skinTone;
      ctx.fillRect(0, 0, 512, 512);
      ctx.strokeStyle = '#1e100a';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(118, 128); ctx.quadraticCurveTo(175, 240, 155, 390);
      ctx.moveTo(394, 128); ctx.quadraticCurveTo(337, 240, 357, 390);
      ctx.moveTo(156, 158); ctx.quadraticCurveTo(256, 126, 356, 158);
      ctx.stroke();
    });

    const skinSide = new THREE.MeshToonMaterial({ color: 0xd9a780, gradientMap: this.toonGradient });
    return {
      torsoMats: [skinSide, skinSide, skinSide, goldSolid, torsoFrontF2, torsoBackF2],
      rightArmMat: rightArmF2,
      leftArmMat: leftArmF2,
      legMat,
      goldSolid
    };
  }

  createGilgameshRuneTabardMaterial() {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 512;
    const ctx = c.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 256, 0);
    g.addColorStop(0, '#9a6505');
    g.addColorStop(0.32, '#fef08a');
    g.addColorStop(0.65, '#eab308');
    g.addColorStop(1, '#8c5a04');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 512);
    ctx.strokeStyle = '#111113';
    ctx.lineWidth = 10;
    ctx.strokeRect(6, 6, 244, 500);
    // Ancient Sumerian / Babylonian Black Calligraphy Runes down the center!
    ctx.strokeStyle = '#140c06';
    ctx.fillStyle = '#140c06';
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    // Upper glyph
    ctx.arc(136, 118, 22, -Math.PI * 0.6, Math.PI * 0.8);
    ctx.moveTo(104, 174); ctx.lineTo(154, 168);
    // Middle sweeping ancient rune
    ctx.moveTo(128, 210); ctx.quadraticCurveTo(88, 254, 148, 266); ctx.quadraticCurveTo(106, 304, 134, 332);
    ctx.stroke();
    // Lower cuneiform triangular dots
    [368, 404, 438].forEach((ry, i) => {
      ctx.beginPath();
      ctx.moveTo(116 + i * 2, ry);
      ctx.lineTo(140 - i * 2, ry);
      ctx.lineTo(128, ry + 20);
      ctx.closePath();
      ctx.fill();
    });
    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return new THREE.MeshStandardMaterial({
      map: tex,
      emissive: 0xa16207,
      emissiveIntensity: 0.36,
      metalness: 0.36,
      roughness: 0.22
    });
  }

  dressGilgameshR6(torso, head, lArm, rArm, lLeg, rLeg, extra) {
    const skinMat = new THREE.MeshToonMaterial({ color: 0xd9a780, gradientMap: this.toonGradient });
    const matsF1 = this.createGilgameshMaterials(0);
    const blondeMat = new THREE.MeshToonMaterial({ color: 0xecc72e, gradientMap: this.toonGradient });
    const crimsonVelvetMat = new THREE.MeshToonMaterial({ color: 0x8b0a14, gradientMap: this.toonGradient, side: THREE.DoubleSide });
    const goldBright = new THREE.MeshStandardMaterial({
      color: 0xf7cd36,
      emissive: 0xc28600,
      emissiveIntensity: 0.48,
      metalness: 0.38,
      roughness: 0.20
    });
    const silverChainMat = new THREE.MeshStandardMaterial({
      color: 0xdbe4f0,
      emissive: 0x64748b,
      emissiveIntensity: 0.34,
      metalness: 0.55,
      roughness: 0.26
    });
    const tabardMat = this.createGilgameshRuneTabardMaterial();

    // 1. Flush Roblox R6 Cylindrical Head + Regal Cold/Smug Crimson-Eyed Face
    const headCyl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.36, 0.60, 24, 1, true),
      new THREE.MeshToonMaterial({ map: this.createGilgameshFace(0), gradientMap: this.toonGradient })
    );
    headCyl.position.y = 0.30;
    headCyl.rotation.y = Math.PI;
    headCyl.castShadow = true;
    head.add(headCyl);
    extra.r6FaceMesh = headCyl;

    const topDome = new THREE.Mesh(new THREE.SphereGeometry(0.36, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), blondeMat);
    topDome.scale.y = 0.28; topDome.position.y = 0.60;
    const botDome = new THREE.Mesh(new THREE.SphereGeometry(0.36, 20, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), skinMat);
    botDome.scale.y = 0.22; botDome.position.y = 0.0;
    head.add(topDome, botDome);

    // 2. ULTRA-DENSE, RAZOR-SHARP 36-LOCK GOLDEN CROWN HAIR (Full, layered & sharp from all 360°!)
    const blondeDeepMat = new THREE.MeshToonMaterial({ color: 0xd4a017, gradientMap: this.toonGradient });
    const blondeBrightMat = new THREE.MeshToonMaterial({ color: 0xffe14d, gradientMap: this.toonGradient });
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.39, 18, 14), blondeDeepMat);
    cap.position.set(0, 0.56, -0.05);
    cap.scale.set(1.07, 0.74, 1.07);
    this.addInkOutline(cap, 1.035);
    head.add(cap);

    // 36 sculpted sharp tapered golden spikes in 3 concentric tiers: Front Fan + Tall Crown + Dense Back/Sides!
    const gHair = [
      // TIER 1: Front Hairline Fan rising sharply off the widow's peak forehead & temples (11 crisp locks)
      [0.0, 0.65, 0.24, -0.04, 0, 0.0, 0.50, 0.105, -0.10, true],
      [0.10, 0.65, 0.23, -0.05, 0, -0.17, 0.49, 0.10, -0.10, true],
      [-0.10, 0.65, 0.23, -0.05, 0, 0.17, 0.49, 0.10, -0.10, true],
      [0.20, 0.62, 0.20, -0.04, 0, -0.34, 0.47, 0.095, -0.09, true],
      [-0.20, 0.62, 0.20, -0.04, 0, 0.34, 0.47, 0.095, -0.09, true],
      [0.29, 0.57, 0.15, -0.02, 0, -0.52, 0.44, 0.09, -0.08, true],
      [-0.29, 0.57, 0.15, -0.02, 0, 0.52, 0.44, 0.09, -0.08, true],
      [0.35, 0.48, 0.09, 0.02, 0, -0.72, 0.40, 0.085, -0.07, false],
      [-0.35, 0.48, 0.09, 0.02, 0, 0.72, 0.40, 0.085, -0.07, false],
      [0.36, 0.36, 0.04, 0.05, 0, -0.92, 0.34, 0.08, -0.05, false],
      [-0.36, 0.36, 0.04, 0.05, 0, 0.92, 0.34, 0.08, -0.05, false],

      // TIER 2: Tall Dense Main Crown Flame Spikes (13 bold razor-sharp golden spikes!)
      [0.0, 0.72, 0.06, -0.16, 0, 0.02, 0.72, 0.125, -0.14, true],
      [0.09, 0.71, 0.07, -0.16, 0, -0.13, 0.69, 0.12, -0.14, true],
      [-0.09, 0.71, 0.07, -0.16, 0, 0.13, 0.69, 0.12, -0.14, true],
      [0.18, 0.69, 0.05, -0.16, 0, -0.28, 0.66, 0.115, -0.13, true],
      [-0.18, 0.69, 0.05, -0.16, 0, 0.28, 0.66, 0.115, -0.13, true],
      [0.27, 0.64, 0.01, -0.16, 0, -0.45, 0.62, 0.11, -0.12, true],
      [-0.27, 0.64, 0.01, -0.16, 0, 0.45, 0.62, 0.11, -0.12, true],
      [0.34, 0.56, -0.03, -0.15, 0, -0.66, 0.56, 0.105, -0.11, false],
      [-0.34, 0.56, -0.03, -0.15, 0, 0.66, 0.56, 0.105, -0.11, false],
      [0.37, 0.45, -0.08, -0.14, 0, -0.88, 0.48, 0.10, -0.09, false],
      [-0.37, 0.45, -0.08, -0.14, 0, 0.88, 0.48, 0.10, -0.09, false],
      [0.05, 0.74, -0.06, -0.28, 0, -0.08, 0.70, 0.12, -0.16, true],
      [-0.05, 0.74, -0.06, -0.28, 0, 0.08, 0.70, 0.12, -0.16, true],

      // TIER 3: Full Volumetric Back & Outer Crown Spikes (12 dense locks so rear/side views look full!)
      [0.0, 0.66, -0.17, -0.46, 0, 0.0, 0.66, 0.13, -0.18, false],
      [0.14, 0.64, -0.16, -0.44, 0, -0.24, 0.62, 0.12, -0.17, true],
      [-0.14, 0.64, -0.16, -0.44, 0, 0.24, 0.62, 0.12, -0.17, true],
      [0.27, 0.57, -0.15, -0.42, 0, -0.50, 0.56, 0.11, -0.15, false],
      [-0.27, 0.57, -0.15, -0.42, 0, 0.50, 0.56, 0.11, -0.15, false],
      [0.0, 0.52, -0.27, -0.78, 0, 0.0, 0.54, 0.14, -0.15, false],
      [0.16, 0.49, -0.25, -0.74, 0, -0.28, 0.50, 0.12, -0.14, false],
      [-0.16, 0.49, -0.25, -0.74, 0, 0.28, 0.50, 0.12, -0.14, false],
      [0.28, 0.40, -0.22, -0.70, 0, -0.56, 0.45, 0.11, -0.12, false],
      [-0.28, 0.40, -0.22, -0.70, 0, 0.56, 0.45, 0.11, -0.12, false],
      [0.0, 0.34, -0.32, -1.10, 0, 0.0, 0.40, 0.15, -0.08, false],
      [0.18, 0.30, -0.29, -1.05, 0, -0.32, 0.36, 0.12, -0.08, false]
    ];
    gHair.forEach(([x, y, z, rx, ry, rz, len, w, curve, bright]) => {
      const l = this.createCurvedHairLock(len, w, curve, bright ? blondeBrightMat : blondeDeepMat, true);
      l.position.set(x, y, z);
      l.rotation.set(rx, ry, rz);
      head.add(l);
    });

    // 3. Flush R6 Torso (Swaps live between Form 1 Full Gold Armor <-> Form 2 Shirtless Babylonian Tattoos!)
    const torsoMesh = new THREE.Mesh(new THREE.BoxGeometry(1.04, 1.06, 0.52), matsF1.torsoMats);
    torsoMesh.position.y = 0.53;
    torsoMesh.castShadow = true;
    this.addInkOutline(torsoMesh, 1.035);
    torso.add(torsoMesh);
    extra.r6TorsoMesh = torsoMesh;

    // 3b. FORM 1 ONLY: Clean sleek golden neck rim (subtle, letting the sculpted pauldron inner flaps shine!)
    const f1CollarGrp = new THREE.Group();
    const neckCollarRim = new THREE.Mesh(
      new THREE.TorusGeometry(0.35, 0.036, 8, 20),
      new THREE.MeshPhongMaterial({ color: 0xefb918, emissive: 0x7a4d00, emissiveIntensity: 0.32, specular: 0xfff8c8, shininess: 90 })
    );
    neckCollarRim.rotation.x = Math.PI / 2;
    neckCollarRim.position.set(0, 1.05, 0.0);
    f1CollarGrp.add(neckCollarRim);
    torso.add(f1CollarGrp);
    extra.gilForm1Collar = f1CollarGrp;

    // Helper: Vertex-sculpted plump golden shoulder dome (40% shorter & softer rounded crest!)
    const createPauldronLeafGeo = (sideDir, radX, radY, radZ, archOut) => {
      const geo = new THREE.SphereGeometry(1, 28, 22);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        let vx = pos.getX(i);
        let vy = pos.getY(i);
        let vz = pos.getZ(i);

        // 40% LESS POINTY & SHORTER: Plump smooth rounded golden shoulder dome!
        let taper = 1.0;
        if (vy > 0) {
          taper = Math.pow(Math.max(0.28, 1.0 - vy * 0.46), 0.36);
        } else {
          taper = 1.0 - Math.pow(Math.abs(vy), 2.1) * 0.24;
        }

        let nx = vx * taper * radX;
        let ny = vy * radY;
        let nz = vz * taper * radZ;

        if (vy > -0.15) {
          const t = (vy + 0.15) / 1.15;
          nx += sideDir * Math.pow(t, 1.55) * archOut;
        }
        if (vz > 0 && vy > -0.4 && vy < 0.65) {
          nz += Math.sin(((vy + 0.4) / 1.05) * Math.PI) * 0.05 * vz;
        }
        pos.setXYZ(i, nx, ny, nz);
      }
      geo.computeVertexNormals();
      return geo;
    };

    const pauldronGoldMain = new THREE.MeshPhongMaterial({
      color: 0xf7c924,
      emissive: 0x8a5800,
      emissiveIntensity: 0.34,
      specular: 0xfffde6,
      shininess: 98
    });
    const pauldronGoldRim = new THREE.MeshPhongMaterial({
      color: 0xd99a0e,
      emissive: 0x6b3e00,
      emissiveIntensity: 0.30,
      specular: 0xfef08a,
      shininess: 72
    });
    const pauldronGoldSpike = new THREE.MeshPhongMaterial({
      color: 0xffe44d,
      emissive: 0x996a00,
      emissiveIntensity: 0.36,
      specular: 0xffffff,
      shininess: 115
    });

    // 4. Flush R6 Arms + Form 1 SCULPTED SWEEPING LEAF PAULDRONS + Form 2 Coiled Silver Chains & Ea!
    extra.gilForm1Pauldrons = [];
    [lArm, rArm].forEach((arm, idx) => {
      // Note: idx 0 = lArm (-X, viewer's LEFT = anatomical RIGHT arm!)
      //       idx 1 = rArm (+X, viewer's RIGHT = anatomical LEFT arm!)
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.50, 1.06, 0.50), idx === 0 ? matsF1.rightArmMat : matsF1.leftArmMat);
      m.position.y = -0.51;
      m.castShadow = true;
      this.addInkOutline(m, 1.04);
      arm.add(m);
      extra.armMeshes.push(m);

      // FORM 1 ONLY: EXACT SCULPTED SWEEPING GOLDEN TEARDROP-LEAF PAULDRON (NO clunky black outline!)
      const paulGrp = new THREE.Group();
      const sideDir = idx === 0 ? -1 : 1; // -X outer on lArm, +X outer on rArm

      // Layer 1: Main plump gleaming sculpted shoulder dome (40% shorter & softer!)
      const mainShell = new THREE.Mesh(
        createPauldronLeafGeo(sideDir, 0.41, 0.31, 0.40, 0.11),
        pauldronGoldMain
      );
      mainShell.position.set(sideDir * 0.03, 0.06, 0.01);
      mainShell.castShadow = true;
      paulGrp.add(mainShell);

      // Layer 2: Outer layered sculpted golden crescent bevel
      const outerCrescent = new THREE.Mesh(
        createPauldronLeafGeo(sideDir, 0.43, 0.33, 0.35, 0.14),
        pauldronGoldRim
      );
      outerCrescent.position.set(sideDir * 0.08, 0.07, -0.02);
      paulGrp.add(outerCrescent);

      // Layer 3: Compact inner upright curved golden shoulder flap near collar
      const innerFlap = new THREE.Mesh(
        createPauldronLeafGeo(-sideDir, 0.17, 0.21, 0.33, 0.02),
        pauldronGoldRim
      );
      innerFlap.position.set(-sideDir * 0.24, 0.10, 0.0);
      innerFlap.rotation.z = sideDir * 0.08;
      paulGrp.add(innerFlap);

      // Layer 4: 2 Short Compact Forged Bright-Gold Wing-Spikes (40% shorter & less pointy!)
      [
        [0.39, 0.01, -1.28, 0.21, 0.15],
        [0.41, -0.13, -1.68, 0.20, 0.15]
      ].forEach(([ox, oy, ang, len, rad]) => {
        const fin = new THREE.Mesh(new THREE.ConeGeometry(rad, len, 4), pauldronGoldSpike);
        fin.scale.set(1.0, 1.0, 0.40);
        fin.position.set(sideDir * ox, oy, -0.02);
        fin.rotation.z = sideDir * ang;
        paulGrp.add(fin);
      });

      arm.add(paulGrp);
      extra.gilForm1Pauldrons.push(paulGrp);

      // FORM 2 ONLY (Anatomical RIGHT hand = lArm, idx 0): SWORD OF RUPTURE — EA!
      if (idx === 0) {
        const ea = new THREE.Group();
        const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.45, 8), goldBright);
        const guard = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.05, 6, 14), goldBright);
        guard.position.y = 0.24;
        ea.add(hilt, guard);
        for (let seg = 0; seg < 3; seg++) {
          const cyl = new THREE.Mesh(
            new THREE.CylinderGeometry(0.14 - seg * 0.015, 0.15 - seg * 0.015, 0.56, 10),
            new THREE.MeshStandardMaterial({ color: 0x27272a, emissive: 0xef4444, emissiveIntensity: 0.95 })
          );
          cyl.position.y = 0.58 + seg * 0.58;
          const ring = new THREE.Mesh(new THREE.TorusGeometry(0.16 - seg * 0.01, 0.032, 6, 12), goldBright);
          ring.rotation.x = Math.PI / 2;
          ring.position.y = 0.58 + seg * 0.58;
          ea.add(cyl, ring);
        }
        ea.rotation.x = Math.PI * 0.48;
        ea.position.set(0, -1.04, 0.24);
        ea.visible = false;
        arm.add(ea);
        extra.eaWeapon = ea;
      }

      // FORM 2 ONLY (Anatomical LEFT arm = rArm, idx 1, viewer's RIGHT): HEAVY 3D COILED SILVER CHAINS!
      if (idx === 1) {
        const chainGrp = new THREE.Group();
        // 4 tight spiral coils of interlocking silver-grey metallic chain links around bare arm!
        const coilHeights = [-0.28, -0.46, -0.64, -0.82];
        coilHeights.forEach((cy, ci) => {
          const linksPerCoil = 14;
          const radX = 0.305;
          const radZ = 0.305;
          for (let li = 0; li < linksPerCoil; li++) {
            const a = (li / linksPerCoil) * Math.PI * 2;
            const link = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.022, 6, 10), silverChainMat);
            const slantY = cy + Math.sin(a) * 0.045;
            link.position.set(Math.cos(a) * radX, slantY, Math.sin(a) * radZ);
            link.rotation.y = -a + Math.PI / 2;
            link.rotation.x = (li % 2 === 0) ? 0.35 : (Math.PI / 2 + 0.35);
            this.addInkOutline(link, 1.08);
            chainGrp.add(link);
          }
        });
        // Iconic trailing silver chain tail arching UP behind his left shoulder!
        const tailPts = [
          [0.18, -0.18, -0.22],
          [0.24, 0.04, -0.26],
          [0.16, 0.24, -0.28],
          [0.02, 0.40, -0.24],
          [-0.12, 0.52, -0.18]
        ];
        tailPts.forEach(([tx, ty, tz], ti) => {
          const link = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.023, 6, 10), silverChainMat);
          link.position.set(tx, ty, tz);
          link.rotation.set(ti % 2 === 0 ? 0.4 : 1.5, 0.6, 0.5);
          this.addInkOutline(link, 1.08);
          chainGrp.add(link);
        });
        chainGrp.visible = false;
        arm.add(chainGrp);
        extra.gilForm2Chains = chainGrp;
      }
    });

    // 5. Flush R6 Ornate Golden Armored Legs (with Dark-Navy Diamond Knee Guards!)
    [lLeg, rLeg].forEach((leg) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.51, 1.12, 0.51), matsF1.legMat);
      m.position.y = -0.56;
      m.castShadow = true;
      this.addInkOutline(m, 1.04);
      leg.add(m);
      extra.legMeshes.push(m);
    });

    // 6. SHARED ROYAL LOWER ARMOR (PRESENT IN *BOTH* FORM 1 & FORM 2!):
    //    3D Golden Waist Belt + Upward Center Crest + Flanking Cylindrical Ornaments + Rune Tabard + Flowing Crimson Skirt!
    const royalLower = new THREE.Group();

    const beltBand = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.22, 0.58), goldBright);
    beltBand.position.set(0, 0.06, 0.0);
    this.addInkOutline(beltBand, 1.04);
    royalLower.add(beltBand);

    const centerCrest = new THREE.Mesh(new THREE.ConeGeometry(0.21, 0.36, 4), goldBright);
    centerCrest.position.set(0, 0.21, 0.30);
    centerCrest.rotation.y = Math.PI / 4;
    centerCrest.scale.set(1.0, 1.0, 0.36);
    this.addInkOutline(centerCrest, 1.05);
    royalLower.add(centerCrest);

    // Flanking sculpted hanging cylindrical golden ornaments / tassels
    [-0.27, 0.27].forEach((ox) => {
      const orn = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.068, 0.36, 10), goldBright);
      orn.position.set(ox, -0.15, 0.29);
      this.addInkOutline(orn, 1.05);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), goldBright);
      cap.position.set(ox, -0.32, 0.29);
      royalLower.add(orn, cap);
    });

    // Long Sculpted Central Golden Rune-Inscribed Front Tabard!
    const frontTabard = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.72, 0.09), tabardMat);
    frontTabard.position.set(0, -0.34, 0.32);
    frontTabard.rotation.x = -0.06;
    this.addInkOutline(frontTabard, 1.05);
    royalLower.add(frontTabard);

    // Dramatic Flowing Dark-Crimson Royal Skirt Panels (Side flares + central drape + back drape!)
    [-1, 1].forEach((sd) => {
      const sideSkirt = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.96, 0.56), crimsonVelvetMat);
      sideSkirt.position.set(sd * 0.46, -0.46, 0.0);
      sideSkirt.rotation.z = sd * 0.24;
      this.addInkOutline(sideSkirt, 1.04);
      royalLower.add(sideSkirt);
    });
    const frontCrimsonDrape = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.92, 0.06), crimsonVelvetMat);
    frontCrimsonDrape.position.set(0, -0.46, 0.27);
    frontCrimsonDrape.rotation.x = -0.08;
    this.addInkOutline(frontCrimsonDrape, 1.04);
    const backCrimsonDrape = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.94, 0.07), crimsonVelvetMat);
    backCrimsonDrape.position.set(0, -0.46, -0.30);
    backCrimsonDrape.rotation.x = 0.14;
    this.addInkOutline(backCrimsonDrape, 1.04);
    royalLower.add(frontCrimsonDrape, backCrimsonDrape);
    torso.add(royalLower);

    // 7. FORM 2 ONLY: ICONIC 3D GOLDEN SPIKED COLLAR / NECKLACE around his bare neck!
    const f2Collar = new THREE.Group();
    const neckRing = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.042, 8, 20), goldBright);
    neckRing.rotation.x = Math.PI / 2;
    neckRing.position.set(0, 1.04, 0.0);
    f2Collar.add(neckRing);
    const spikeCount = 11;
    for (let si = 0; si < spikeCount; si++) {
      const ang = (si / spikeCount) * Math.PI * 2;
      const frontWeight = Math.max(0, Math.cos(ang));
      const spLen = 0.19 + frontWeight * 0.16;
      const spRad = 0.055 + frontWeight * 0.024;
      const sp = new THREE.Mesh(new THREE.ConeGeometry(spRad, spLen, 5), goldBright);
      sp.position.set(Math.sin(ang) * 0.37, 1.01 - spLen * 0.36, Math.cos(ang) * 0.29);
      sp.rotation.x = Math.PI + Math.cos(ang) * 0.18;
      sp.rotation.z = -Math.sin(ang) * 0.22;
      this.addInkOutline(sp, 1.06);
      f2Collar.add(sp);
    }
    f2Collar.visible = false;
    torso.add(f2Collar);
    extra.gilForm2Collar = f2Collar;

    // Back kept 100% clean (no permanent floating rings behind Gilgamesh — portals open dynamically on attack!)

    // Golden-Crimson Flame Aura Planes (Awakening Form 2!)
    const auraGrp = new THREE.Group();
    const flameMat = new THREE.MeshBasicMaterial({
      map: this.createFlameAuraTexture('rgba(254, 240, 138, 0.85)', 'rgba(220, 38, 38, 0.38)'),
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const p1 = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.8), flameMat);
    p1.position.y = 0.72;
    const p2 = p1.clone(); p2.rotation.y = Math.PI / 2;
    auraGrp.add(p1, p2);
    auraGrp.visible = false;
    torso.add(auraGrp);
    extra.astdBackAura = auraGrp;
    extra.flameMat = flameMat;
  }

  // ---- 5. SUNG JIN-WOO — PURE ROBLOX R6 ANIME (Dark Rolled-Sleeve Shirt + Messy Bangs + Violet Eyes + Kasaka Dagger!) ----
  createJinWooFace(formIndex = 0) {
    const isMonarch = formIndex >= 1;
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d');

    // Fair warm-neutral Solo Leveling skin tone matching reference image
    ctx.fillStyle = isMonarch ? '#d6aa86' : '#e0b795';
    ctx.fillRect(0, 0, 512, 512);

    // Subtle soft cool shadow along bottom jawline and upper forehead under messy bangs
    const topShade = ctx.createLinearGradient(0, 0, 0, 250);
    topShade.addColorStop(0, isMonarch ? 'rgba(22, 12, 42, 0.42)' : 'rgba(30, 24, 34, 0.34)');
    topShade.addColorStop(0.75, 'rgba(30, 24, 34, 0.16)');
    topShade.addColorStop(1, 'rgba(30, 24, 34, 0)');
    ctx.fillStyle = topShade;
    ctx.fillRect(0, 0, 512, 250);

    const chinShade = ctx.createLinearGradient(0, 395, 0, 512);
    chinShade.addColorStop(0, 'rgba(138, 92, 68, 0)');
    chinShade.addColorStop(1, 'rgba(122, 78, 56, 0.28)');
    ctx.fillStyle = chinShade;
    ctx.fillRect(0, 395, 512, 117);

    // Tight front center (x = 256 ± 48) so eyes sit naturally on R6 cylinder
    const cx = 256;
    const ey = 256;

    [-1, 1].forEach((side) => {
      const ex = cx + side * 48;

      if (isMonarch) {
        // Subtle electric violet eye aura halo for Shadow Monarch Form 2!
        const aura = ctx.createRadialGradient(ex, ey + 1, 6, ex, ey + 1, 34);
        aura.addColorStop(0, 'rgba(192, 132, 252, 0.55)');
        aura.addColorStop(1, 'rgba(124, 58, 237, 0)');
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.ellipse(ex, ey + 1, 34, 20, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Soft dark ambient lid shadow right under bangs
      ctx.fillStyle = 'rgba(28, 22, 42, 0.22)';
      ctx.beginPath();
      ctx.ellipse(ex, ey - 8, 27, 13, side * -0.06, 0, Math.PI * 2);
      ctx.fill();

      // Sharp calm anime eye sclera
      ctx.fillStyle = '#f8f7fc';
      ctx.beginPath();
      ctx.moveTo(ex - side * 22, ey + 2);
      ctx.quadraticCurveTo(ex, ey - 14, ex + side * 24, ey - 4);
      ctx.quadraticCurveTo(ex + side * 12, ey + 11, ex - side * 18, ey + 9);
      ctx.closePath();
      ctx.fill();

      // Glowing soft violet / lavender Monarch iris (extra bright in Form 2!)
      const ig = ctx.createRadialGradient(ex - side * 2, ey + 2, 2, ex - side * 2, ey + 1, isMonarch ? 13.5 : 12);
      ig.addColorStop(0, '#ffffff');
      ig.addColorStop(0.32, isMonarch ? '#f5d0fe' : '#e9d5ff');
      ig.addColorStop(0.68, isMonarch ? '#c084fc' : '#a78bfa');
      ig.addColorStop(1, isMonarch ? '#7e22ce' : '#5b21b6');
      ctx.fillStyle = ig;
      ctx.beginPath();
      ctx.ellipse(ex - side * 1.5, ey + 1.5, 10.5, 9.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Subtle inner dark iris rim & pinpoint pupil
      ctx.strokeStyle = '#3b0764';
      ctx.lineWidth = 2.0;
      ctx.stroke();

      ctx.fillStyle = '#1e1036';
      ctx.beginPath();
      ctx.arc(ex - side * 1.5, ey + 1.5, 3.6, 0, Math.PI * 2);
      ctx.fill();

      // Crisp bright anime eye catchlight
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex - side * 5, ey - 2.5, 2.6, 0, Math.PI * 2);
      ctx.fill();

      // Heavy sleek black upper lash line & delicate lower lid line
      ctx.strokeStyle = '#09090d';
      ctx.lineWidth = 6.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(ex - side * 23, ey + 1);
      ctx.quadraticCurveTo(ex, ey - 15, ex + side * 25, ey - 5);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(42, 30, 32, 0.72)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(ex - side * 18, ey + 9.5);
      ctx.quadraticCurveTo(ex + side * 2, ey + 11.5, ex + side * 19, ey + 7);
      ctx.stroke();

      // Sharp dark brows sitting low (mostly framed by the messy bangs)
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 5.0;
      ctx.beginPath();
      ctx.moveTo(ex - side * 21, ey - 13);
      ctx.lineTo(ex + side * 24, ey - 19);
      ctx.stroke();
    });

    // Subtle sharp anime nose shadow dot/line
    ctx.strokeStyle = 'rgba(122, 82, 58, 0.58)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(cx - 2, 306);
    ctx.lineTo(cx + 3, 316);
    ctx.stroke();

    // Calm, stoic flat thin line mouth with soft lower-lip shade
    ctx.strokeStyle = '#3b241c';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - 16, 356);
    ctx.quadraticCurveTo(cx, 359, cx + 16, 355);
    ctx.stroke();
    ctx.fillStyle = 'rgba(130, 86, 66, 0.25)';
    ctx.beginPath();
    ctx.ellipse(cx, 365, 10, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();

    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  createJinWooShirtMaterials() {
    const makePanel = (drawFn) => {
      const c = document.createElement('canvas');
      c.width = 512;
      c.height = 512;
      const ctx = c.getContext('2d');
      drawFn(ctx);
      const tex = new THREE.CanvasTexture(c);
      tex.needsUpdate = true;
      return new THREE.MeshToonMaterial({ map: tex, gradientMap: this.toonGradient });
    };

    // Dark slate-navy charcoal base shirt fabric matching reference image
    const baseHex = '#1b242f';
    const shadeHex = '#10161f';
    const lightHex = '#273444';
    const inkHex = '#06080c';

    const frontMat = makePanel((ctx) => {
      ctx.fillStyle = baseHex;
      ctx.fillRect(0, 0, 512, 512);

      // Subtle vertical torso shading (lit chest center, darker sides/waist)
      const g = ctx.createLinearGradient(0, 0, 512, 0);
      g.addColorStop(0, '#0e141c');
      g.addColorStop(0.22, baseHex);
      g.addColorStop(0.5, lightHex);
      g.addColorStop(0.78, baseHex);
      g.addColorStop(1, '#0e141c');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 512, 512);

      // Dark bottom waist tuck shadow blending smoothly into black slacks
      const waistGrad = ctx.createLinearGradient(0, 415, 0, 512);
      waistGrad.addColorStop(0, 'rgba(6, 8, 12, 0)');
      waistGrad.addColorStop(0.55, 'rgba(6, 8, 12, 0.58)');
      waistGrad.addColorStop(1, '#08090d');
      ctx.fillStyle = waistGrad;
      ctx.fillRect(0, 415, 512, 97);

      // Crisp bottom waistband line
      ctx.fillStyle = '#090b10';
      ctx.fillRect(0, 466, 512, 46);

      // Open V-neck skin triangle + sharp shirt collar lapels (exact match to reference!)
      ctx.fillStyle = '#e0b795';
      ctx.beginPath();
      ctx.moveTo(212, 0);
      ctx.lineTo(300, 0);
      ctx.lineTo(256, 76);
      ctx.closePath();
      ctx.fill();

      // Collar lapels
      ctx.fillStyle = shadeHex;
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = 10;
      ctx.lineJoin = 'round';
      [-1, 1].forEach((side) => {
        ctx.beginPath();
        ctx.moveTo(256 + side * 48, 0);
        ctx.lineTo(256 + side * 124, 24);
        ctx.lineTo(256 + side * 78, 86);
        ctx.lineTo(256 + side * 4, 72);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Lighter top lapel highlight
        ctx.fillStyle = lightHex;
        ctx.beginPath();
        ctx.moveTo(256 + side * 52, 8);
        ctx.lineTo(256 + side * 106, 26);
        ctx.lineTo(256 + side * 74, 68);
        ctx.lineTo(256 + side * 20, 56);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = shadeHex;
      });

      // Central curved anime button-up placket (subtle muscular chest curve like reference)
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = 11;
      ctx.beginPath();
      ctx.moveTo(246, 68);
      ctx.quadraticCurveTo(234, 210, 250, 320);
      ctx.quadraticCurveTo(260, 395, 254, 466);
      ctx.stroke();

      ctx.strokeStyle = '#0d131b';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(266, 68);
      ctx.quadraticCurveTo(254, 210, 270, 320);
      ctx.quadraticCurveTo(280, 395, 274, 466);
      ctx.stroke();

      // Subtle dark buttons along placket
      [130, 212, 294, 376].forEach((by, i) => {
        const bx = i === 1 ? 248 : (i === 2 ? 258 : 256);
        ctx.fillStyle = '#07090e';
        ctx.beginPath();
        ctx.arc(bx, by, 6.5, 0, Math.PI * 2);
        ctx.fill();
      });

      // Signature diagonal anime fabric folds across torso & abs (exact vibe from image!)
      ctx.strokeStyle = inkHex;
      ctx.lineCap = 'round';
      ctx.lineWidth = 10;
      const folds = [
        // Chest tension folds
        [44, 152, 118, 224, 186, 236],
        [468, 158, 394, 224, 328, 236],
        // Lower torso sweeping diagonal creases
        [24, 266, 134, 324, 238, 368],
        [72, 344, 158, 374, 240, 412],
        [488, 286, 378, 340, 276, 392],
        [448, 372, 360, 402, 282, 434]
      ];
      folds.forEach(([x0, y0, cx0, cy0, x1, y1]) => {
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.quadraticCurveTo(cx0, cy0, x1, y1);
        ctx.stroke();
      });

      // Soft darker fold shadow wedges underneath main creases
      ctx.fillStyle = 'rgba(7, 10, 16, 0.52)';
      ctx.beginPath();
      ctx.moveTo(26, 268);
      ctx.quadraticCurveTo(132, 326, 236, 370);
      ctx.lineTo(228, 390);
      ctx.quadraticCurveTo(118, 352, 18, 296);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(488, 288);
      ctx.quadraticCurveTo(378, 342, 276, 394);
      ctx.lineTo(282, 412);
      ctx.quadraticCurveTo(386, 366, 492, 316);
      ctx.closePath();
      ctx.fill();

      // Subtle outer anime border ink
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = 10;
      ctx.strokeRect(5, 5, 502, 502);
    });

    const backMat = makePanel((ctx) => {
      ctx.fillStyle = baseHex;
      ctx.fillRect(0, 0, 512, 512);
      // Shoulder yoke line
      ctx.fillStyle = shadeHex;
      ctx.fillRect(0, 0, 512, 112);
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(0, 112);
      ctx.lineTo(512, 112);
      // Clean vertical shirt back folds
      ctx.moveTo(118, 128); ctx.quadraticCurveTo(138, 290, 96, 456);
      ctx.moveTo(394, 128); ctx.quadraticCurveTo(374, 290, 416, 456);
      ctx.moveTo(256, 120); ctx.lineTo(256, 456);
      ctx.stroke();
      ctx.fillStyle = '#090b10';
      ctx.fillRect(0, 466, 512, 46);
      ctx.strokeRect(5, 5, 502, 502);
    });

    const sideMat = makePanel((ctx) => {
      ctx.fillStyle = baseHex;
      ctx.fillRect(0, 0, 512, 512);
      ctx.fillStyle = '#090b10';
      ctx.fillRect(0, 466, 512, 46);
      ctx.strokeStyle = inkHex;
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(80, 180); ctx.quadraticCurveTo(220, 260, 420, 310);
      ctx.stroke();
      ctx.strokeRect(5, 5, 502, 502);
    });

    const topMat = makePanel((ctx) => {
      ctx.fillStyle = shadeHex;
      ctx.fillRect(0, 0, 512, 512);
      ctx.fillStyle = '#e0b795';
      ctx.beginPath();
      ctx.ellipse(256, 256, 112, 92, 0, 0, Math.PI * 2);
      ctx.fill();
    });

    return [sideMat, sideMat, topMat, new THREE.MeshToonMaterial({ color: 0x0b0d12, gradientMap: this.toonGradient }), frontMat, backMat];
  }

  createJinWooArmMaterial() {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d');

    // Top 62%: Rolled-up dark slate-navy dress shirt sleeve
    const sg = ctx.createLinearGradient(0, 0, 512, 0);
    sg.addColorStop(0, '#0f151d');
    sg.addColorStop(0.32, '#253242');
    sg.addColorStop(0.68, '#1b242f');
    sg.addColorStop(1, '#0e141c');
    ctx.fillStyle = sg;
    ctx.fillRect(0, 0, 512, 318);

    // Rolled sleeve folds & crisp diagonal anime crease lines (matching reference!)
    ctx.strokeStyle = '#06080c';
    ctx.lineCap = 'round';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(30, 128); ctx.quadraticCurveTo(210, 186, 480, 148);
    ctx.moveTo(50, 214); ctx.quadraticCurveTo(260, 252, 476, 224);
    ctx.stroke();

    // Thick folded dark cuff band right below elbow
    ctx.fillStyle = '#111722';
    ctx.fillRect(0, 266, 512, 54);
    ctx.strokeStyle = '#06080c';
    ctx.lineWidth = 12;
    ctx.strokeRect(4, 266, 504, 54);

    // Subtle crisp dark edge framing top/sides of sleeve
    ctx.lineWidth = 9;
    ctx.strokeRect(4, 4, 504, 314);

    // Bottom 38%: Bare fair peach forearm & hand
    ctx.fillStyle = '#e0b795';
    ctx.fillRect(0, 320, 512, 192);
    // Soft ambient shadow cast by rolled sleeve cuff
    const cuffShade = ctx.createLinearGradient(0, 320, 0, 376);
    cuffShade.addColorStop(0, 'rgba(20, 16, 22, 0.34)');
    cuffShade.addColorStop(1, 'rgba(20, 16, 22, 0)');
    ctx.fillStyle = cuffShade;
    ctx.fillRect(0, 320, 512, 56);

    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return new THREE.MeshToonMaterial({ map: tex, gradientMap: this.toonGradient });
  }

  createJinWooLegMaterial() {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d');

    // Deep matte black dress slacks matching reference image
    const pg = ctx.createLinearGradient(0, 0, 512, 0);
    pg.addColorStop(0, '#07080b');
    pg.addColorStop(0.35, '#13161e');
    pg.addColorStop(0.68, '#0c0e14');
    pg.addColorStop(1, '#06070a');
    ctx.fillStyle = pg;
    ctx.fillRect(0, 0, 512, 430);

    // Subtle dark anime crease lines at knee & thigh
    ctx.strokeStyle = '#030406';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(42, 232); ctx.quadraticCurveTo(256, 258, 470, 226);
    ctx.moveTo(64, 388); ctx.quadraticCurveTo(256, 408, 448, 386);
    ctx.stroke();

    // Sleek black shoes / dress loafers at bottom
    ctx.fillStyle = '#07080c';
    ctx.fillRect(0, 430, 512, 82);
    ctx.fillStyle = '#181c26';
    ctx.fillRect(28, 440, 456, 14);

    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return new THREE.MeshToonMaterial({ map: tex, gradientMap: this.toonGradient });
  }

  buildKasakaDagger() {
    // Iconic curved icy-steel blue blade of Kasaka's Venom Fang (matching reference!)
    const grp = new THREE.Group();

    const gripMat = new THREE.MeshToonMaterial({ color: 0xe2e8f0, gradientMap: this.toonGradient });
    const guardMat = new THREE.MeshStandardMaterial({ color: 0x111827, metalness: 0.6, roughness: 0.3 });
    const bladeMat = new THREE.MeshStandardMaterial({
      color: 0x628cb8,
      emissive: 0x2a4d78,
      emissiveIntensity: 0.38,
      metalness: 0.68,
      roughness: 0.22
    });
    const edgeGlowMat = new THREE.MeshBasicMaterial({ color: 0xb6d8f8, transparent: true, opacity: 0.85 });

    // Wrapped light hilt + pommel
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.048, 0.34, 8), gripMat);
    grip.position.y = -0.02;
    const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.056, 8, 8), guardMat);
    pommel.position.y = -0.20;
    grp.add(grip, pommel);

    // Dark flared diamond crossguard
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.055, 0.075), guardMat);
    guard.position.y = 0.16;
    const guardCore = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.14, 4), guardMat);
    guardCore.position.y = 0.20;
    guardCore.scale.set(0.9, 1, 0.6);
    grp.add(guard, guardCore);

    // Sculpted curved crescent fang blade via ExtrudeGeometry
    const bladeShape = new THREE.Shape();
    bladeShape.moveTo(-0.055, 0.17);
    bladeShape.quadraticCurveTo(-0.18, 0.44, -0.05, 0.84);
    bladeShape.quadraticCurveTo(0.03, 1.02, 0.14, 1.12); // Swept sharp fang tip
    bladeShape.quadraticCurveTo(0.02, 0.84, 0.05, 0.56);
    bladeShape.quadraticCurveTo(0.075, 0.34, 0.06, 0.17);
    bladeShape.closePath();

    const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
      depth: 0.036,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.012,
      bevelSegments: 2
    });
    bladeGeo.translate(0, 0, -0.018);
    const blade = new THREE.Mesh(bladeGeo, bladeMat);
    this.addInkOutline(blade, 1.05);
    grp.add(blade);

    // Crisp gleaming blue-white outer cutting edge highlight
    const edgeShape = new THREE.Shape();
    edgeShape.moveTo(-0.06, 0.22);
    edgeShape.quadraticCurveTo(-0.19, 0.46, -0.05, 0.86);
    edgeShape.quadraticCurveTo(0.04, 1.04, 0.14, 1.12);
    edgeShape.quadraticCurveTo(0.01, 0.96, -0.09, 0.80);
    edgeShape.quadraticCurveTo(-0.14, 0.48, -0.03, 0.24);
    edgeShape.closePath();
    const edgeGeo = new THREE.ShapeGeometry(edgeShape);
    const edgeHighlight = new THREE.Mesh(edgeGeo, edgeGlowMat);
    edgeHighlight.position.z = 0.032;
    const edgeHighlightBack = new THREE.Mesh(edgeGeo, edgeGlowMat);
    edgeHighlightBack.position.z = -0.032;
    grp.add(edgeHighlight, edgeHighlightBack);

    return grp;
  }

  dressJinWooR6(torso, head, lArm, rArm, lLeg, rLeg, extra) {
    const skinMat = new THREE.MeshToonMaterial({ color: 0xe0b795, gradientMap: this.toonGradient });
    const hairMainMat = new THREE.MeshToonMaterial({ color: 0x07080c, gradientMap: this.toonGradient });
    const hairSoftMat = new THREE.MeshToonMaterial({ color: 0x10131c, gradientMap: this.toonGradient });
    const shirtMats = this.createJinWooShirtMaterials();
    const armMat = this.createJinWooArmMaterial();
    const legMat = this.createJinWooLegMaterial();
    const skinBottomMat = new THREE.MeshToonMaterial({ color: 0xe0b795, gradientMap: this.toonGradient });
    const shirtTopMat = new THREE.MeshToonMaterial({ color: 0x18202b, gradientMap: this.toonGradient });
    const shoeMat = new THREE.MeshToonMaterial({ color: 0x07080c, gradientMap: this.toonGradient });

    // 1. Flush Roblox R6 Cylindrical Head + Calm Cold Glowing Violet-Eyed Face
    const headCyl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.36, 0.60, 24, 1, true),
      new THREE.MeshToonMaterial({ map: this.createJinWooFace(), gradientMap: this.toonGradient })
    );
    headCyl.position.y = 0.30;
    headCyl.rotation.y = Math.PI;
    headCyl.castShadow = true;
    head.add(headCyl);
    extra.r6FaceMesh = headCyl;

    const topDome = new THREE.Mesh(new THREE.SphereGeometry(0.36, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), hairMainMat);
    topDome.scale.y = 0.30;
    topDome.position.y = 0.60;
    const botDome = new THREE.Mesh(new THREE.SphereGeometry(0.36, 20, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), skinMat);
    botDome.scale.y = 0.22;
    botDome.position.y = 0.0;
    head.add(topDome, botDome);

    // 2. DENSE MESSY JET-BLACK ANIME HAIR (Thick forward-swept bangs veiling upper eyes — exact reference match!)
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.405, 18, 14), hairMainMat);
    cap.position.set(0, 0.50, -0.02);
    cap.scale.set(1.06, 0.72, 1.08);
    this.addInkOutline(cap, 1.03);
    head.add(cap);

    // Crown volume tuft dome slightly fuller on top-back
    const crownPuff = new THREE.Mesh(new THREE.SphereGeometry(0.36, 14, 12), hairSoftMat);
    crownPuff.position.set(0.02, 0.62, -0.03);
    crownPuff.scale.set(1.08, 0.58, 1.05);
    this.addInkOutline(crownPuff, 1.025);
    head.add(crownPuff);

    // Layered messy curved locks: [x, y, z, rx, ry, rz, len, w, curve, soft]
    const jwHair = [
      // FRONT BANGS sweeping straight down across forehead & partially covering eyes (just like image!)
      [0.0, 0.64, 0.29, 2.74, 0, 0.08, 0.42, 0.125, -0.10, false],
      [-0.08, 0.64, 0.29, 2.68, 0, -0.10, 0.40, 0.12, -0.10, true],
      [0.09, 0.64, 0.29, 2.70, 0, 0.14, 0.44, 0.125, -0.11, false],
      [-0.17, 0.62, 0.26, 2.66, -0.15, -0.22, 0.43, 0.12, -0.09, false],
      [0.18, 0.62, 0.25, 2.66, 0.15, 0.22, 0.42, 0.12, -0.09, true],
      [-0.25, 0.58, 0.20, 2.60, -0.35, -0.32, 0.46, 0.115, -0.08, false],
      [0.26, 0.58, 0.20, 2.60, 0.35, 0.32, 0.45, 0.115, -0.08, false],
      // Extra jagged feathered side fringe tips sticking outward slightly like reference
      [-0.31, 0.49, 0.18, 2.45, -0.5, -0.58, 0.32, 0.095, -0.06, false],
      [-0.33, 0.54, 0.09, 2.40, -0.8, -0.78, 0.30, 0.095, -0.07, true],
      [0.32, 0.50, 0.16, 2.46, 0.55, 0.52, 0.31, 0.095, -0.06, false],
      [0.34, 0.55, 0.06, 2.42, 0.85, 0.72, 0.29, 0.09, -0.06, true],
      // Side locks hugging temples & cheeks
      [-0.36, 0.48, 0.04, 2.95, -0.2, -0.18, 0.46, 0.12, -0.04, false],
      [0.36, 0.48, 0.04, 2.95, 0.2, 0.18, 0.46, 0.12, -0.04, false],
      [-0.35, 0.44, -0.10, 2.90, -0.5, -0.20, 0.45, 0.125, -0.04, true],
      [0.35, 0.44, -0.10, 2.90, 0.5, 0.20, 0.45, 0.125, -0.04, true],
      // Fluffy messy top crown tufts sweeping slightly forward-left/right
      [0.0, 0.72, 0.06, 0.75, 0, -0.25, 0.36, 0.125, 0.12, false],
      [-0.14, 0.70, 0.10, 0.85, -0.2, 0.22, 0.34, 0.115, 0.10, true],
      [0.14, 0.70, 0.08, 0.82, 0.25, -0.35, 0.34, 0.115, 0.10, false],
      [-0.22, 0.65, -0.02, 0.65, -0.4, 0.68, 0.34, 0.115, 0.10, false],
      [0.24, 0.64, -0.02, 0.62, 0.4, -0.68, 0.34, 0.115, 0.10, true],
      [0.04, 0.72, -0.12, -0.70, 0, 0.18, 0.36, 0.125, -0.12, false],
      // Full layered back hair so rear angle looks sharp and rich
      [0.0, 0.60, -0.26, -1.65, 0, 0.0, 0.44, 0.15, -0.08, false],
      [-0.15, 0.58, -0.25, -1.68, -0.25, 0.15, 0.44, 0.14, -0.08, true],
      [0.15, 0.58, -0.25, -1.68, 0.25, -0.15, 0.44, 0.14, -0.08, false],
      [-0.27, 0.50, -0.22, -1.95, -0.45, 0.22, 0.46, 0.13, -0.07, false],
      [0.27, 0.50, -0.22, -1.95, 0.45, -0.22, 0.46, 0.13, -0.07, true],
      [0.0, 0.40, -0.34, -2.55, 0, 0.0, 0.42, 0.15, -0.05, false],
      [-0.17, 0.38, -0.31, -2.60, -0.2, 0.12, 0.40, 0.13, -0.05, false],
      [0.17, 0.38, -0.31, -2.60, 0.2, -0.12, 0.40, 0.13, -0.05, true]
    ];
    jwHair.forEach(([x, y, z, rx, ry, rz, len, w, curve, soft]) => {
      const l = this.createCurvedHairLock(len, w, curve, soft ? hairSoftMat : hairMainMat, true);
      l.position.set(x, y, z);
      l.rotation.set(rx, ry, rz);
      head.add(l);
    });

    // 3. Flush R6 Dark Slate-Navy Button-Up Dress Shirt Torso
    const torsoMesh = new THREE.Mesh(new THREE.BoxGeometry(1.04, 1.06, 0.52), shirtMats);
    torsoMesh.position.y = 0.53;
    torsoMesh.castShadow = true;
    this.addInkOutline(torsoMesh, 1.035);
    torso.add(torsoMesh);
    extra.r6TorsoMesh = torsoMesh;

    // 3b. FORM 1 ONLY: Subtle 3D shirt collar rim framing neck V-opening cleanly
    const f1CollarGrp = new THREE.Group();
    [-1, 1].forEach((side) => {
      const collarWing = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 0.14), shirtTopMat);
      collarWing.position.set(side * 0.21, 1.07, 0.10);
      collarWing.rotation.set(0.18, side * -0.42, side * 0.16);
      this.addInkOutline(collarWing, 1.05);
      f1CollarGrp.add(collarWing);
    });
    torso.add(f1CollarGrp);
    extra.jwForm1Collar = f1CollarGrp;

    // 4. Flush R6 Arms with Rolled-Up Sleeves + Bare Forearms + Kasaka Dagger (Form 1) / Dual Kamish's Wrath (Form 2!)
    const armMats = [armMat, armMat, shirtTopMat, skinBottomMat, armMat, armMat];
    extra.jwForm1TorsoMats = shirtMats;
    extra.jwForm1ArmMats = armMats;
    extra.jwKamishDaggers = [];
    extra.jwForm2Armor = [];

    // Shared glowing neon-purple & obsidian-black materials for Shadow Monarch Form 2 Armor
    const monarchVoidMat = new THREE.MeshStandardMaterial({
      color: 0x070312,
      emissive: 0x2e1065,
      emissiveIntensity: 0.48,
      metalness: 0.52,
      roughness: 0.28
    });
    const monarchGlowMat = new THREE.MeshBasicMaterial({
      color: 0xd8b4fe
    });
    const monarchTrimMat = new THREE.MeshBasicMaterial({
      color: 0x9333ea
    });

    const addArmorSpike = (parent, pos, rot, radius, height, scaleZ = 0.45) => {
      const grp = new THREE.Group();
      const body = new THREE.Mesh(new THREE.ConeGeometry(radius, height, 4), monarchVoidMat);
      body.scale.set(1.0, 1.0, scaleZ);
      const glow = new THREE.Mesh(new THREE.ConeGeometry(radius * 1.12, height * 1.06, 4), monarchTrimMat);
      glow.scale.set(1.0, 1.0, scaleZ * 0.72);
      glow.position.z = 0.01;
      const tipCore = new THREE.Mesh(new THREE.ConeGeometry(radius * 0.55, height * 0.85, 4), monarchGlowMat);
      tipCore.scale.set(1.0, 1.0, scaleZ * 0.5);
      tipCore.position.set(0, height * 0.14, 0.02);
      grp.add(glow, body, tipCore);
      grp.position.set(pos[0], pos[1], pos[2]);
      grp.rotation.set(rot[0], rot[1], rot[2]);
      parent.add(grp);
      return grp;
    };

    // High Jagged Spiked Collar / Gorget around chin (Form 2 ONLY — exact match to reference!)
    const f2Collar = new THREE.Group();
    const gorgetBand = new THREE.Mesh(new THREE.CylinderGeometry(0.41, 0.46, 0.24, 10), monarchVoidMat);
    gorgetBand.position.set(0, 1.04, 0.0);
    const gorgetRim = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.026, 6, 14), monarchGlowMat);
    gorgetRim.rotation.x = Math.PI / 2;
    gorgetRim.position.set(0, 1.10, 0.02);
    f2Collar.add(gorgetBand, gorgetRim);
    // Spiked jaw-guard teeth along front/sides framing chin
    [-0.30, -0.15, 0, 0.15, 0.30].forEach((tx, idx) => {
      const th = idx === 2 ? 0.14 : 0.18;
      addArmorSpike(f2Collar, [tx, 1.08, 0.28 - Math.abs(tx) * 0.25], [-0.25, 0, -tx * 0.5], 0.09, th, 0.45);
    });
    // Glowing chest T-core crest ridge in 3D for silhouette pop
    const coreVert = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.72, 0.06), monarchGlowMat);
    coreVert.position.set(0, 0.62, 0.28);
    const coreHoriz = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.05, 0.06), monarchGlowMat);
    coreHoriz.position.set(0, 0.70, 0.28);
    f2Collar.add(coreVert, coreHoriz);
    f2Collar.visible = false;
    torso.add(f2Collar);
    extra.jwForm2Armor.push(f2Collar);

    [lArm, rArm].forEach((arm, idx) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.50, 1.06, 0.50), armMats);
      m.position.y = -0.51;
      m.castShadow = true;
      this.addInkOutline(m, 1.04);
      arm.add(m);
      extra.armMeshes.push(m);

      // Form 1: Attach Kasaka's Venom Fang to anatomical RIGHT hand (idx 0 = lArm = viewer's LEFT!)
      if (idx === 0) {
        const dagger = this.buildKasakaDagger();
        dagger.position.set(-0.02, -0.96, 0.22);
        dagger.rotation.set(Math.PI * 0.52, -0.18, 0.22);
        arm.add(dagger);
        extra.jinwooDagger = dagger;
      }

      // Form 2 ONLY: Giant Jagged Horned Shadow Monarch Shoulder Pauldrons & Forearm Spikes!
      const sideDir = idx === 0 ? -1 : 1;
      const f2ArmArmor = new THREE.Group();
      // Main obsidian curved pauldron cap sitting over shoulder
      const capBlock = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.42, 0.62), monarchVoidMat);
      capBlock.position.set(sideDir * 0.06, 0.06, 0);
      capBlock.rotation.z = sideDir * -0.18;
      f2ArmArmor.add(capBlock);
      // Glowing neon-purple horizontal ribs wrapping pauldron
      [0.14, 0.0, -0.14].forEach((ry) => {
        const rib = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.036, 0.65), monarchGlowMat);
        rib.position.set(sideDir * 0.06, ry + 0.04, 0);
        rib.rotation.z = sideDir * -0.18;
        f2ArmArmor.add(rib);
      });
      // Dramatic towering horned shoulder spikes curving upward (exact match to image!)
      addArmorSpike(f2ArmArmor, [sideDir * 0.26, 0.48, 0.0], [0, 0, sideDir * -0.22], 0.20, 0.66, 0.55);
      addArmorSpike(f2ArmArmor, [sideDir * 0.36, 0.14, 0.02], [0, 0, sideDir * -1.05], 0.16, 0.46, 0.48);
      // Lower jagged elbow & gauntlet claw fins flaring outward
      addArmorSpike(f2ArmArmor, [sideDir * 0.33, -0.28, 0.02], [0, 0, sideDir * -1.42], 0.14, 0.38, 0.46);
      addArmorSpike(f2ArmArmor, [sideDir * 0.32, -0.62, 0.0], [0, 0, sideDir * -1.65], 0.14, 0.36, 0.45);
      addArmorSpike(f2ArmArmor, [sideDir * 0.30, -0.84, 0.0], [0, 0, sideDir * -2.25], 0.11, 0.30, 0.42);
      f2ArmArmor.visible = false;
      arm.add(f2ArmArmor);
      extra.jwForm2Armor.push(f2ArmArmor);

      // Form 2 ONLY: DUAL-WIELD KAMISH'S WRATH (bone-white dragon hilt + glowing crimson serrated blade!)
      const kamish = this.buildKamishDagger();
      kamish.position.set(sideDir * 0.06, -0.96, 0.24);
      kamish.rotation.set(Math.PI * 0.52, sideDir * 0.16, sideDir * -0.26);
      kamish.visible = false;
      arm.add(kamish);
      extra.jwKamishDaggers.push(kamish);
    });

    // 5. Flush R6 Solid Black Slacks & Shoes (Form 1) <-> Obsidian/Neon-Purple Greaves (Form 2!)
    const legMats = [legMat, legMat, shoeMat, shoeMat, legMat, legMat];
    extra.jwForm1LegMats = legMats;
    [lLeg, rLeg].forEach((leg, idx) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.51, 1.12, 0.51), legMats);
      m.position.y = -0.56;
      m.castShadow = true;
      this.addInkOutline(m, 1.04);
      leg.add(m);
      extra.legMeshes.push(m);

      // Form 2 ONLY: Jagged side knee spikes on greaves matching reference!
      const sideDir = idx === 0 ? -1 : 1;
      const f2LegArmor = new THREE.Group();
      addArmorSpike(f2LegArmor, [sideDir * 0.32, -0.34, 0.12], [0.15, 0, sideDir * -1.05], 0.13, 0.36, 0.45);
      addArmorSpike(f2LegArmor, [0, -0.38, 0.29], [0.45, 0, 0], 0.12, 0.26, 0.42);
      f2LegArmor.visible = false;
      leg.add(f2LegArmor);
      extra.jwForm2Armor.push(f2LegArmor);
    });

    // 6. Shadow Monarch Purple Flame Aura (flares constantly in Form 2 and when charging [G]!)
    const flameTex = this.createFlameAuraTexture('rgba(192, 132, 252, 0.88)', 'rgba(88, 28, 135, 0.48)');
    const flameMat = new THREE.MeshBasicMaterial({
      map: flameTex,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending
    });
    const backAura = new THREE.Group();
    for (let i = 0; i < 4; i++) {
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 4.0), flameMat);
      plane.position.y = 1.6;
      plane.rotation.y = (i / 4) * Math.PI;
      backAura.add(plane);
    }
    backAura.visible = false;
    torso.add(backAura);
    extra.astdBackAura = backAura;
    extra.flameMat = flameMat;
  }

  buildKamishDagger() {
    // Form 2: Kamish's Wrath — Bone-white dragon-tooth hilt + glowing crimson-red curved serrated blade!
    const grp = new THREE.Group();
    const boneMat = new THREE.MeshToonMaterial({ color: 0xebe0c9, gradientMap: this.toonGradient });
    const wrapMat = new THREE.MeshToonMaterial({ color: 0x18181b, gradientMap: this.toonGradient });
    const bladeMat = new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      emissive: 0x991b1b,
      emissiveIntensity: 0.72,
      metalness: 0.45,
      roughness: 0.24
    });
    const edgeGlowMat = new THREE.MeshBasicMaterial({ color: 0xff8a8a, transparent: true, opacity: 0.9 });

    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.052, 0.38, 8), wrapMat);
    grip.position.y = -0.02;
    const bonePommel = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.16, 5), boneMat);
    bonePommel.rotation.x = Math.PI;
    bonePommel.position.y = -0.24;
    grp.add(grip, bonePommel);

    // Swept bone-white dragon jaw crossguard
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.09, 0.11), boneMat);
    guard.position.y = 0.18;
    [-1, 1].forEach((s) => {
      const tusk = new THREE.Mesh(new THREE.ConeGeometry(0.052, 0.22, 4), boneMat);
      tusk.position.set(s * 0.18, 0.26, 0);
      tusk.rotation.z = s * -0.45;
      grp.add(tusk);
    });
    grp.add(guard);

    // Broad jagged crimson fang blade
    const shape = new THREE.Shape();
    shape.moveTo(-0.08, 0.19);
    shape.lineTo(-0.15, 0.42);
    shape.lineTo(-0.09, 0.62);
    shape.lineTo(-0.16, 0.80);
    shape.quadraticCurveTo(-0.05, 1.06, 0.14, 1.24); // Swept sharp dragon fang tip
    shape.quadraticCurveTo(0.06, 0.92, 0.09, 0.62);
    shape.quadraticCurveTo(0.11, 0.38, 0.08, 0.19);
    shape.closePath();

    const bladeGeo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.042,
      bevelEnabled: true,
      bevelThickness: 0.014,
      bevelSize: 0.012,
      bevelSegments: 2
    });
    bladeGeo.translate(0, 0, -0.021);
    const blade = new THREE.Mesh(bladeGeo, bladeMat);
    this.addInkOutline(blade, 1.04);
    grp.add(blade);

    const edgeGeo = new THREE.ShapeGeometry(shape);
    const glowF = new THREE.Mesh(edgeGeo, edgeGlowMat);
    glowF.scale.set(0.75, 0.96, 1);
    glowF.position.set(-0.02, 0.04, 0.036);
    const glowB = glowF.clone();
    glowB.position.z = -0.036;
    grp.add(glowF, glowB);

    return grp;
  }

  createJinWooMonarchMaterials() {
    // Form 2: Pitch-black obsidian armor covered in electric glowing neon-purple jagged veins!
    const drawVeins = (ctx, lines, lineWidth = 11) => {
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      // Wide electric violet outer glow
      ctx.strokeStyle = 'rgba(139, 92, 246, 0.65)';
      ctx.lineWidth = lineWidth * 2.2;
      lines.forEach((pts) => {
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
        ctx.stroke();
      });
      // Vivid bright purple mid glow
      ctx.strokeStyle = '#a855f7';
      ctx.lineWidth = lineWidth * 1.15;
      lines.forEach((pts) => {
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
        ctx.stroke();
      });
      // Crisp glowing white-lavender core
      ctx.strokeStyle = '#f5e8ff';
      ctx.lineWidth = lineWidth * 0.42;
      lines.forEach((pts) => {
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
        ctx.stroke();
      });
    };

    const makePanel = (drawFn) => {
      const c = document.createElement('canvas');
      c.width = 512;
      c.height = 512;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#06030d';
      ctx.fillRect(0, 0, 512, 512);
      drawFn(ctx);
      const tex = new THREE.CanvasTexture(c);
      tex.needsUpdate = true;
      return new THREE.MeshBasicMaterial({ map: tex });
    };

    const frontMat = makePanel((ctx) => {
      // Exact glowing neon-purple armor pattern matching reference image!
      drawVeins(ctx, [
        // Central vertical spine / T-core crest
        [[256, 36], [256, 474]],
        // Collar V-ribs
        [[148, 22], [256, 76], [364, 22]],
        [[186, 8], [256, 42], [326, 8]],
        // Upper dramatic horned chest plate sweep
        [[14, 72], [116, 134], [256, 108], [396, 134], [498, 72]],
        [[12, 160], [118, 210], [256, 188], [394, 210], [500, 160]],
        // Iconic sharp glowing winged pectoral outline
        [[28, 256], [134, 222], [256, 268], [378, 222], [484, 256]],
        [[84, 296], [164, 274], [256, 314], [348, 274], [428, 296]],
        // Lower abdominal spiked armor bands
        [[22, 368], [136, 336], [256, 362], [376, 336], [490, 368]],
        [[30, 428], [150, 396], [256, 422], [362, 396], [482, 428]],
        [[14, 492], [148, 466], [256, 494], [364, 466], [498, 492]],
        // Outer framing border glow
        [[10, 12], [10, 500]],
        [[502, 12], [502, 500]]
      ], 11);
    });

    const backMat = makePanel((ctx) => {
      drawVeins(ctx, [
        [[256, 18], [256, 492]],
        [[18, 66], [156, 136], [256, 114], [356, 136], [494, 66]],
        [[22, 194], [140, 240], [256, 212], [372, 240], [490, 194]],
        [[28, 326], [160, 356], [256, 332], [352, 356], [484, 326]],
        [[22, 444], [174, 466], [256, 448], [338, 466], [490, 444]]
      ], 10);
    });

    const sideMat = makePanel((ctx) => {
      drawVeins(ctx, [
        [[14, 92], [256, 138], [498, 92]],
        [[14, 214], [256, 258], [498, 214]],
        [[14, 344], [256, 382], [498, 344]],
        [[14, 462], [256, 488], [498, 462]]
      ], 9);
    });

    const armMat = makePanel((ctx) => {
      drawVeins(ctx, [
        [[14, 44], [142, 18], [256, 72], [370, 18], [498, 44]],
        [[18, 136], [148, 104], [256, 154], [364, 104], [494, 136]],
        [[14, 224], [126, 202], [256, 248], [386, 202], [498, 224]],
        [[20, 316], [142, 294], [256, 338], [370, 294], [492, 316]],
        [[16, 404], [156, 388], [256, 424], [356, 388], [496, 404]],
        [[12, 482], [256, 496], [500, 482]],
        [[10, 10], [10, 502]],
        [[502, 10], [502, 502]]
      ], 11);
    });

    const legMat = makePanel((ctx) => {
      drawVeins(ctx, [
        [[12, 38], [158, 72], [256, 42], [354, 72], [500, 38]],
        [[14, 132], [146, 168], [256, 126], [366, 168], [498, 132]],
        [[10, 232], [144, 214], [256, 258], [368, 214], [502, 232]],
        [[22, 326], [152, 304], [256, 344], [360, 304], [490, 326]],
        [[16, 426], [154, 402], [256, 444], [358, 402], [496, 426]],
        [[20, 492], [256, 476], [492, 492]],
        [[10, 12], [10, 500]],
        [[502, 12], [502, 500]]
      ], 11);
    });

    const darkCap = new THREE.MeshBasicMaterial({ color: 0x06030d });
    return {
      torsoMats: [sideMat, sideMat, darkCap, darkCap, frontMat, backMat],
      armMats: [armMat, armMat, darkCap, darkCap, armMat, armMat],
      legMats: [legMat, legMat, darkCap, darkCap, legMat, legMat]
    };
  }

  // ---- 6. SABER — ARTORIA PENDRAGON (FATE/GRAND ORDER) ----
  dressSaber(torso, head, lArm, rArm, lLeg, rLeg, skinMat, extra) {
    const royalBlue = new THREE.MeshToonMaterial({ color: 0x1d4ed8 });
    const whiteCloth = new THREE.MeshToonMaterial({ color: 0xf8fafc });
    const silverArmor = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, emissive: 0x64748b, emissiveIntensity: 0.3, metalness: 0.35, roughness: 0.25 });
    const goldTrim = new THREE.MeshStandardMaterial({ color: 0xffd700, emissive: 0xc98a00, emissiveIntensity: 0.45, metalness: 0.35, roughness: 0.22 });
    const blondeHair = new THREE.MeshToonMaterial({ color: 0xf5d056 });

    const bodice = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.96, 0.46), royalBlue);
    bodice.position.y = 0.5;
    torso.add(bodice);
    const cuirass = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.6, 0.52), silverArmor);
    cuirass.position.y = 0.6;
    torso.add(cuirass);
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 1.0, 1.24, 12), royalBlue);
    skirt.position.y = -0.54;
    torso.add(skirt);
    const apron = new THREE.Mesh(new THREE.BoxGeometry(0.44, 1.2, 0.14), whiteCloth);
    apron.position.set(0, -0.54, 0.64);
    apron.rotation.x = -0.25;
    torso.add(apron);

    [lArm, rArm].forEach((arm, idx) => {
      const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.23, 10, 8), silverArmor);
      pauldron.position.y = -0.05;
      arm.add(pauldron);
      const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.125, 0.44, 8), royalBlue);
      sleeve.position.y = -0.34;
      arm.add(sleeve);
      const gauntlet = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.12, 0.44, 8), silverArmor);
      gauntlet.position.y = -0.74;
      arm.add(gauntlet);

      if (idx === 1) {
        const sword = new THREE.Group();
        sword.add(new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.46, 8), royalBlue));
        const guard = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.15, 0.13), goldTrim);
        guard.position.y = 0.24;
        sword.add(guard);
        const blade = new THREE.Mesh(
          new THREE.BoxGeometry(0.15, 2.25, 0.05),
          new THREE.MeshStandardMaterial({ color: 0xfef9c3, emissive: 0xfacc15, emissiveIntensity: 0.65, metalness: 0.9, roughness: 0.12 })
        );
        blade.position.y = 1.44;
        sword.add(blade);
        sword.rotation.x = Math.PI * 0.48;
        sword.position.set(0, -0.96, 0.22);
        arm.add(sword);
      }
    });

    [lLeg, rLeg].forEach((leg) => {
      const greave = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.135, 1.44, 8), silverArmor);
      greave.position.y = -0.72;
      leg.add(greave);
    });

    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.38, 10, 10), blondeHair);
    cap.position.set(0, 0.52, -0.04);
    head.add(cap);
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 10), blondeHair);
    bun.position.set(0, 0.52, -0.42);
    head.add(bun);
    const ahoge = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.38, 5), blondeHair);
    ahoge.position.set(0.05, 1.0, 0.06);
    ahoge.rotation.z = -0.35;
    head.add(ahoge);
  }

  // ============================================================
  // APPLY VISUAL TRANSFORMATION FOR FORM LEVEL (SSJ1-4, GEAR 3-5, KURAMA!)
  // ============================================================
  applyFormVisual(visual, formIndex) {
    visual.formIndex = formIndex;
    const form = window.AnimeArena.getFighterFormData(visual.charId, formIndex);
    const ex = visual.extra;

    // Show sculpted transformation rig whenever transformed (>0), or online GLB in Base (0)
    if (visual.hasGLB && visual.glbRoot) {
      const showGlb = formIndex === 0;
      visual.glbRoot.visible = showGlb;
      visual.rigRoot.visible = !showGlb;
      visual.usingGLB = showGlb;
    }

    visual.auraShell.material.color.set(form.auraColor || '#fde047');
    visual.auraShell.material.opacity = formIndex > 0 ? 0.34 : 0.0;
    visual.groundRing.material.color.set(form.auraColor || '#38bdf8');
    visual.awakened = formIndex > 0;

    // --- GOKU HIGH-GRADE R6: BASE -> SSJ1/2 -> SSJ3 -> SSJ4 -> ULTRA INSTINCT! ---
    if (visual.charId === 'goku') {
      const isSSJ4 = formIndex === 4;
      const isUI = formIndex === 5;
      const outfitMode = isUI ? 5 : (isSSJ4 ? 4 : 0);

      if (ex.r6FaceMesh) {
        ex.r6FaceMesh.material = new THREE.MeshToonMaterial({ map: this.createGokuASTDFace(formIndex), gradientMap: this.toonGradient });
      }

      if (ex.r6TorsoMesh) ex.r6TorsoMesh.material = this.createGokuASTDTorsoMaterials(outfitMode);
      const armMat = this.createGokuASTDArmMaterial(outfitMode);
      ex.armMeshes.forEach((m) => { m.material = armMat; });
      const legMat = this.createGokuASTDLegMaterial(isSSJ4);
      ex.legMeshes.forEach((m) => { m.material = legMat; });

      if (ex.gokuHairSets) {
        ex.gokuHairSets.base.visible = formIndex === 0;
        ex.gokuHairSets.ssj.visible = formIndex === 1 || formIndex === 2;
        ex.gokuHairSets.ssj.scale.y = formIndex === 2 ? 1.12 : 1.0;
        ex.gokuHairSets.ssj3.visible = formIndex === 3;
        ex.gokuHairSets.ssj4.visible = formIndex === 4;
        if (ex.gokuHairSets.ultra) ex.gokuHairSets.ultra.visible = isUI;
      }

      if (ex.ssj4Tail) ex.ssj4Tail.visible = isSSJ4;
      if (ex.ssjLightning) ex.ssjLightning.visible = formIndex >= 2;

      // Flame Aura: Golden (SSJ1-3), Crimson-Gold (SSJ4), Electric Blue-Silver Cosmic Glow (Ultra Goku!)
      if (ex.astdBackAura && ex.flameMat) {
        ex.astdBackAura.visible = formIndex >= 1;
        ex.flameMat.map = isUI
          ? this.createFlameAuraTexture('rgba(248, 250, 252, 0.92)', 'rgba(56, 189, 248, 0.55)')
          : (isSSJ4
            ? this.createFlameAuraTexture('rgba(254, 215, 170, 0.85)', 'rgba(220, 38, 38, 0.45)')
            : this.createFlameAuraTexture('rgba(254, 249, 195, 0.85)', 'rgba(250, 204, 21, 0.42)'));
        ex.flameMat.needsUpdate = true;
      }
      visual.auraShell.material.opacity = 0;
    }

    // --- LUFFY R6 HIGH-GRADE: BASE (@seasdemise) -> GEAR 3 -> BOUNDMAN (@aziss444) -> SNAKEMAN (@Hazelcasts) -> GEAR 5 (@kittenmaster309!) ---
    if (visual.charId === 'luffy') {
      if (ex.r6FaceMesh) {
        ex.r6FaceMesh.material = new THREE.MeshToonMaterial({ map: this.createLuffyFace(formIndex), gradientMap: this.toonGradient });
      }
      if (ex.r6TorsoMesh) ex.r6TorsoMesh.material = this.createLuffyTorsoMaterials(formIndex);
      const armMat = this.createLuffyArmMaterial(formIndex);
      ex.armMeshes.forEach((m) => { m.material = armMat; });
      const legMat = this.createLuffyLegMaterial(formIndex);
      ex.legMeshes.forEach((m) => { m.material = legMat; });

      // Gear 3 Giant Haki Fists
      ex.luffyGear3Fists.forEach((f) => { f.visible = formIndex === 1; });

      // Boundman (+15% LARGER overall body + barrel-inflated upper torso & huge arms over shorter legs!)
      const isBoundman = formIndex === 2;
      visual.rigRoot.scale.setScalar(isBoundman ? 0.92 * 1.15 : 0.92);
      visual.parts.torso.scale.set(isBoundman ? 1.48 : 1.0, isBoundman ? 1.16 : 1.0, isBoundman ? 1.42 : 1.0);
      visual.parts.leftArm.scale.set(isBoundman ? 1.24 : 1.0, isBoundman ? 1.1 : 1.0, isBoundman ? 1.24 : 1.0);
      visual.parts.rightArm.scale.set(isBoundman ? 1.24 : 1.0, isBoundman ? 1.1 : 1.0, isBoundman ? 1.24 : 1.0);
      visual.parts.leftLeg.scale.y = isBoundman ? 0.80 : 1.0;
      visual.parts.rightLeg.scale.y = isBoundman ? 0.80 : 1.0;

      // Hair Sets (Base/G3/Boundman, Snakeman flame spikes, Gear 5 Pure White curls!)
      if (ex.luffyHairSets) {
        ex.luffyHairSets.base.visible = formIndex <= 2;
        ex.luffyHairSets.snake.visible = formIndex === 3;
        ex.luffyHairSets.gear5.visible = formIndex === 4;
      }

      // White Steam / Hagoromo Cloud Scarf (Boundman, Snakeman & Gear 5!)
      if (ex.luffyScarf) ex.luffyScarf.visible = formIndex >= 2;
      // Straw hat on back in Base & Gear 3
      if (ex.luffyHat) ex.luffyHat.visible = formIndex <= 1;

      if (ex.astdBackAura && ex.flameMat) {
        ex.astdBackAura.visible = formIndex >= 2;
        ex.flameMat.map = formIndex === 4
          ? this.createFlameAuraTexture('rgba(255, 255, 255, 0.92)', 'rgba(254, 240, 138, 0.48)')
          : (formIndex === 3
            ? this.createFlameAuraTexture('rgba(248, 113, 113, 0.85)', 'rgba(168, 85, 247, 0.45)')
            : this.createFlameAuraTexture('rgba(254, 202, 202, 0.8)', 'rgba(220, 38, 38, 0.48)'));
        ex.flameMat.needsUpdate = true;
      }
      visual.auraShell.material.opacity = 0;
    }

    // --- GILGAMESH FORM 1 (FULL GOLDEN ARMOR) <-> FORM 2 (SHIRTLESS BABYLONIAN KING!) ---
    if (visual.charId === 'gilgamesh') {
      const awakened = formIndex >= 1;
      const gMats = this.createGilgameshMaterials(awakened ? 1 : 0);

      if (ex.r6FaceMesh) {
        ex.r6FaceMesh.material = new THREE.MeshToonMaterial({
          map: this.createGilgameshFace(awakened ? 1 : 0),
          gradientMap: this.toonGradient
        });
      }
      if (ex.r6TorsoMesh) ex.r6TorsoMesh.material = gMats.torsoMats;
      if (ex.armMeshes.length >= 2) {
        ex.armMeshes[0].material = gMats.rightArmMat; // lArm (-X, viewer's LEFT = right arm bracer)
        ex.armMeshes[1].material = gMats.leftArmMat;  // rArm (+X, viewer's RIGHT = bare + chains)
      }

      // Toggle Form 1 Pauldrons & V-Collar vs Form 2 Spiked Necklace, Coiled Chains & Ea!
      // (Shared royal golden waist belt, center crest, rune tabard & flowing crimson skirt stay on BOTH forms!)
      if (ex.gilForm1Pauldrons) ex.gilForm1Pauldrons.forEach((p) => { p.visible = !awakened; });
      if (ex.gilForm1Collar) ex.gilForm1Collar.visible = !awakened;
      if (ex.gilForm2Collar) ex.gilForm2Collar.visible = awakened;
      if (ex.gilForm2Chains) ex.gilForm2Chains.visible = awakened;
      if (ex.eaWeapon) ex.eaWeapon.visible = awakened;
      if (ex.astdBackAura) ex.astdBackAura.visible = awakened;
      visual.auraShell.material.opacity = 0;
    }

    // --- SUNG JIN-WOO FORM 1 (DARK SHIRT + KASAKA) <-> FORM 2 (SHADOW MONARCH ARMOR + DUAL KAMISH'S WRATH!) ---
    if (visual.charId === 'jinwoo') {
      const awakened = formIndex >= 1;
      if (awakened && !ex.jwForm2Mats) {
        ex.jwForm2Mats = this.createJinWooMonarchMaterials();
      }
      if (ex.r6FaceMesh) {
        ex.r6FaceMesh.material = new THREE.MeshToonMaterial({
          map: this.createJinWooFace(awakened ? 1 : 0),
          gradientMap: this.toonGradient
        });
      }
      if (ex.r6TorsoMesh && ex.jwForm1TorsoMats) {
        ex.r6TorsoMesh.material = awakened ? ex.jwForm2Mats.torsoMats : ex.jwForm1TorsoMats;
      }
      if (ex.armMeshes.length >= 2 && ex.jwForm1ArmMats) {
        const nextArm = awakened ? ex.jwForm2Mats.armMats : ex.jwForm1ArmMats;
        ex.armMeshes.forEach((m) => { m.material = nextArm; });
      }
      if (ex.legMeshes.length >= 2 && ex.jwForm1LegMats) {
        const nextLeg = awakened ? ex.jwForm2Mats.legMats : ex.jwForm1LegMats;
        ex.legMeshes.forEach((m) => { m.material = nextLeg; });
      }
      if (ex.jwForm1Collar) ex.jwForm1Collar.visible = !awakened;
      if (ex.jinwooDagger) ex.jinwooDagger.visible = !awakened;
      if (ex.jwKamishDaggers) ex.jwKamishDaggers.forEach((d) => { d.visible = awakened; });
      if (ex.jwForm2Armor) ex.jwForm2Armor.forEach((p) => { p.visible = awakened; });
      if (ex.astdBackAura) ex.astdBackAura.visible = awakened;
      visual.auraShell.material.opacity = 0;
    }

    // --- NARUTO: 1=SAGE MODE, 2=4-TAILS V2, 3=8-TAILS SKELETON, 4=KURAMA KCM2 ---
    if (visual.charId === 'naruto') {
      const darkBlood = new THREE.MeshStandardMaterial({ color: 0x450a0a, emissive: 0xb91c1c, emissiveIntensity: 0.72 });
      const muscleRed = new THREE.MeshStandardMaterial({ color: 0x991b1b, emissive: 0xea580c, emissiveIntensity: 0.75 });
      const goldenKcm = new THREE.MeshStandardMaterial({ color: 0xfde047, emissive: 0xf97316, emissiveIntensity: 0.92 });
      const orangeMat = new THREE.MeshToonMaterial({ color: 0xf97316 });
      const blackMat = new THREE.MeshToonMaterial({ color: 0x18181b });

      if (ex.sageCloak) ex.sageCloak.visible = formIndex === 1;
      if (ex.eightTailsSkeleton) ex.eightTailsSkeleton.visible = formIndex === 3;
      visual.rigRoot.scale.setScalar(formIndex === 3 ? 0.88 : 0.76);

      ex.kuramaTails.forEach((tail, idx) => {
        if (formIndex <= 1) {
          tail.visible = false;
        } else if (formIndex === 2) {
          // Vĩ Thú 4 Đuôi: 4 dark blood-crimson tails
          tail.visible = idx >= 2 && idx <= 5;
          tail.material.color.setHex(0x991b1b);
        } else if (formIndex === 3) {
          // Vĩ Thú 8 Đuôi: 8 huge raging crimson-orange tails
          tail.visible = idx < 8;
          tail.material.color.setHex(0xea580c);
        } else {
          // Cửu Vĩ Hoàn Chỉnh KCM2: all 9 glowing golden tails!
          tail.visible = true;
          tail.material.color.setHex(0xfde047);
        }
      });

      ex.chestMeshes.forEach((m, idx) => {
        if (formIndex === 2) m.material = darkBlood;
        else if (formIndex === 3) m.material = muscleRed;
        else if (formIndex === 4) m.material = goldenKcm;
        else m.material = idx === 0 ? orangeMat : blackMat;
      });
    }
  }

  setAwakened(visual, active) {
    visual.awakened = active || visual.formIndex > 0;
    if (visual.awakened) {
      visual.auraShell.material.opacity = 0.34;
    } else {
      visual.auraShell.material.opacity = 0;
    }
  }

  animateFighter(visual, state, dt, elapsed) {
    if (visual.glbMixer) visual.glbMixer.update(dt);

    if (visual.charId === 'dummy') {
      // Straw Training Dummy wobbles & springs back realistically when struck!
      const tgtRx = state.anim === 'hit' ? -0.45 : Math.sin(elapsed * 2.2) * 0.03;
      const tgtRz = state.anim === 'hit' ? Math.sin(elapsed * 45) * 0.28 : 0;
      visual.parts.torso.rotation.x += (tgtRx - visual.parts.torso.rotation.x) * Math.min(1, dt * 16);
      visual.parts.torso.rotation.z += (tgtRz - visual.parts.torso.rotation.z) * Math.min(1, dt * 16);
      return;
    }

    // Aura & Form Extras Animation (Goku, Luffy & Gilgamesh use soft flame aura planes!)
    const usesFlamePlanes = visual.charId === 'goku' || visual.charId === 'luffy' || visual.charId === 'gilgamesh' || visual.charId === 'jinwoo';
    if (!usesFlamePlanes && (visual.awakened || visual.formIndex > 0 || state.charging || state.anim === 'cast_beam' || state.anim === 'ultimate')) {
      visual.auraShell.material.opacity = state.charging ? 0.42 : (0.24 + Math.sin(elapsed * 14) * 0.1);
      visual.auraShell.rotation.y += dt * (state.charging ? 8.5 : 4.0);
    } else {
      visual.auraShell.material.opacity = Math.max(0, visual.auraShell.material.opacity - dt * 2.5);
    }

    if (visual.extra.ssjLightning) {
      const hasLightning = (visual.charId === 'goku' && visual.formIndex >= 2) || (state.charging && visual.charId === 'goku' && visual.formIndex >= 1);
      visual.extra.ssjLightning.visible = hasLightning && Math.sin(elapsed * 26) > -0.55;
      if (hasLightning) visual.extra.ssjLightning.rotation.y += dt * 12.0;
    }
    if (visual.extra.astdBackAura) {
      const showFlame = visual.formIndex >= 1 || state.charging;
      visual.extra.astdBackAura.visible = showFlame;
      if (showFlame) {
        visual.extra.astdBackAura.rotation.y += dt * (state.charging ? 5.5 : 2.2);
        const boost = state.charging ? 1.24 : 1.0;
        const pulseX = boost * (0.96 + Math.sin(elapsed * 14) * 0.1);
        const pulseY = boost * (0.96 + Math.cos(elapsed * 16) * 0.09);
        visual.extra.astdBackAura.scale.set(pulseX, pulseY, pulseX);
      }
    }

    if (visual.extra.kuramaTails.length && visual.formIndex > 0) {
      visual.extra.kuramaTails.forEach((tail, idx) => {
        if (tail.visible) tail.rotation.y = Math.sin(elapsed * 6.5 + idx * 0.75) * 0.35;
      });
    }

    if (visual.extra.babylonPortals.length) {
      visual.extra.babylonPortals.forEach((pt, idx) => {
        pt.rotation.z = elapsed * (idx % 2 === 0 ? 2.4 : -2.4);
      });
    }
    if (visual.extra.eaWeapon) {
      visual.extra.eaWeapon.rotation.y += dt * 3.2;
    }

    // Gilgamesh Immortal / One-Shot Golden Sphere (HP <= 30%!)
    if (visual.extra.immortalDome) {
      const imm = (state.gilgameshImmortalTimer || 0) > 0;
      visual.extra.immortalDome.material.opacity = imm ? 0.55 + Math.sin(elapsed * 18) * 0.15 : 0;
      if (imm) {
        visual.extra.immortalDome.rotation.y += dt * 3.5;
        visual.extra.immortalDome.rotation.x += dt * 1.8;
      }
    }

    if (visual.extra.guardShield) {
      const targetOp = state.blocking || state.invulnerable > 0 ? 0.48 : 0;
      visual.extra.guardShield.material.opacity += (targetOp - visual.extra.guardShield.material.opacity) * Math.min(1, dt * 12);
      visual.extra.guardShield.rotation.y += dt * 2.5;
    }

    // Smooth procedural motion for Online GLB models
    if (visual.usingGLB && visual.glbRoot) {
      const g = visual.glbRoot;
      let rx = 0, rz = 0, py = 0;
      if (state.anim === 'run') {
        rx = 0.15;
        py = Math.abs(Math.sin(elapsed * 14)) * 0.14;
      } else if (state.anim === 'attack') {
        rx = 0.22;
        rz = Math.sin(state.animTimer * 26) * 0.2;
      } else if (state.anim === 'hit') {
        rx = -0.28;
      } else if (state.anim === 'ko') {
        rx = -Math.PI / 2;
        py = 0.3;
      } else {
        py = Math.sin(elapsed * 3) * 0.03;
      }
      g.rotation.x += (rx - g.rotation.x) * Math.min(1, dt * 14);
      g.rotation.z += (rz - g.rotation.z) * Math.min(1, dt * 14);
      g.position.y += (py - g.position.y) * Math.min(1, dt * 14);
      return;
    }

    // Smooth Articulated Rig Animations
    const p = visual.parts;
    const lerp = (cur, tgt, spd = 15) => cur + (tgt - cur) * Math.min(1, dt * spd);

    const baseHipY = (visual.charId === 'goku' || visual.charId === 'luffy' || visual.charId === 'gilgamesh') ? 1.12 : 1.68;
    let hipY = baseHipY, torsoRx = 0, torsoRy = 0;
    let lArmRx = 0.15, rArmRx = 0.15, lArmRz = 0.14, rArmRz = -0.14;
    let lLegRx = 0, rLegRx = 0;

    if (state.anim === 'ko') {
      hipY = 0.42; torsoRx = -Math.PI / 2; lArmRz = 0.8; rArmRz = -0.8;
    } else if (state.anim === 'hit') {
      torsoRx = -0.34; lArmRx = -0.68; rArmRx = -0.68;
    } else if (state.charging) {
      // Iconic Anime Ki-Charging Power-Up Stance ([G] Vận Công!)
      hipY = baseHipY - 0.12 + Math.sin(elapsed * 28) * 0.03;
      torsoRx = -0.14;
      lArmRx = -0.55;
      rArmRx = -0.55;
      lArmRz = 0.62;
      rArmRz = -0.62;
      lLegRx = -0.22;
      rLegRx = 0.22;
    } else if (state.blocking) {
      torsoRx = 0.12; lArmRx = -1.35; rArmRx = -1.35; lArmRz = -0.52; rArmRz = 0.52;
    } else if (state.anim === 'cast_beam' || state.anim === 'ultimate') {
      torsoRx = 0.12; lArmRx = -1.55; rArmRx = -1.55; lArmRz = -0.2; rArmRz = 0.2;
      hipY = baseHipY + 0.04 + Math.sin(elapsed * 20) * 0.05;
    } else if (state.anim === 'attack' || state.anim === 'skill') {
      const swing = Math.sin(state.animTimer * 24);
      const odd = (state.comboStep || 0) % 2 === 1;
      if (visual.charId === 'gilgamesh') {
        // Regal King of Heroes commanding spatial portals with poised arm gesture!
        torsoRy = odd ? -0.18 : 0.18;
        torsoRx = -0.04;
        if (odd) { rArmRx = -1.35; rArmRz = -0.25; lArmRx = 0.08; lArmRz = 0.15; }
        else { lArmRx = -1.35; lArmRz = 0.25; rArmRx = 0.08; rArmRz = -0.15; }
        lLegRx = -0.06; rLegRx = 0.06;
      } else {
        torsoRy = odd ? -0.55 : 0.55;
        torsoRx = 0.2;
        if (odd) { rArmRx = -1.65 + swing * 0.65; lArmRx = 0.35; }
        else { lArmRx = -1.65 + swing * 0.65; rArmRx = -0.85 + swing * 0.4; }
        lLegRx = -0.28; rLegRx = 0.28;
      }
    } else if (!state.onGround) {
      hipY = baseHipY + 0.1; lLegRx = 0.45; rLegRx = -0.32; lArmRx = -0.58; rArmRx = -0.58; lArmRz = 0.42; rArmRz = -0.42;
    } else if (state.anim === 'run') {
      const cyc = elapsed * 13.5;
      torsoRx = 0.2;
      hipY = baseHipY + Math.abs(Math.sin(cyc)) * 0.1;
      lLegRx = Math.sin(cyc) * 0.82;
      rLegRx = -Math.sin(cyc) * 0.82;
      lArmRx = -Math.sin(cyc) * 0.74;
      rArmRx = Math.sin(cyc) * 0.74;
    } else {
      // Gear 4 Boundman continuously bounces elastically on the ground!
      const isBoundman = visual.charId === 'luffy' && visual.formIndex === 2;
      const isGilgamesh = visual.charId === 'gilgamesh';
      const b = Math.sin(elapsed * (isBoundman ? 8.5 : 3.4));
      hipY = baseHipY - 0.02 + (isBoundman ? Math.abs(b) * 0.24 : b * 0.035);
      if (isGilgamesh) {
        // Regal, proud, unbothered King of Heroes standing stance!
        torsoRy = 0.04;
        torsoRx = -0.04;
        lArmRx = visual.formIndex >= 1 ? -0.22 + b * 0.03 : 0.04 + b * 0.03;
        rArmRx = 0.05 - b * 0.03;
        lArmRz = 0.11;
        rArmRz = -0.11;
        lLegRx = -0.04;
        rLegRx = 0.04;
      } else {
        torsoRy = 0.16;
        lArmRx = -0.52 + b * 0.05;
        rArmRx = -0.72 - b * 0.05;
        lArmRz = 0.2; rArmRz = -0.2;
        lLegRx = -0.1; rLegRx = 0.12;
      }
    }

    p.hips.position.y = lerp(p.hips.position.y, hipY);
    p.torso.rotation.x = lerp(p.torso.rotation.x, torsoRx);
    p.torso.rotation.y = lerp(p.torso.rotation.y, torsoRy);
    p.leftArm.rotation.x = lerp(p.leftArm.rotation.x, lArmRx, 18);
    p.rightArm.rotation.x = lerp(p.rightArm.rotation.x, rArmRx, 18);
    p.leftArm.rotation.z = lerp(p.leftArm.rotation.z, lArmRz, 16);
    p.rightArm.rotation.z = lerp(p.rightArm.rotation.z, rArmRz, 16);
    p.leftLeg.rotation.x = lerp(p.leftLeg.rotation.x, lLegRx, 16);
    p.rightLeg.rotation.x = lerp(p.rightLeg.rotation.x, rLegRx, 16);
  }
}

window.AnimeArena.modelFactory = new CharacterModelFactory();
