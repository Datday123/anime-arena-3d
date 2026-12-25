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
    this.maxFootprint = 2.0;
    this.customModelUrls = {};
    this.onlineUrlCache = {};
    this.faceCache = {};
    this.jinwooMatCache = {};
    this.objPartCache = {};
    this.pendingAssetPromises = [];
    this.gilFaceImages = {};
    this.gilFaceLoadPromise = null;
    this.gilFaceImagesReady = false;
    this.liveGilgameshVisuals = new Set();
    this.toonGradient = this.createToonGradient();
    this.inkOutlineMat = new THREE.MeshBasicMaterial({ color: 0x09090b, side: THREE.BackSide });
    this.hitFlashMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xffffff,
      emissiveIntensity: 1.65,
      roughness: 0.15,
      metalness: 0.0
    });
    const emptyData = new Uint8Array([0, 0, 0, 255, 0, 0, 0, 255, 0, 0, 0, 255, 0, 0, 0, 255]);
    this.emptyEmissiveTex = new THREE.DataTexture(emptyData, 2, 2, THREE.RGBAFormat);
    this.emptyEmissiveTex.needsUpdate = true;
  }

  setSRGB(tex) {
    if (!tex) return tex;
    tex.encoding = THREE.sRGBEncoding;
    if ('colorSpace' in tex && THREE.SRGBColorSpace) {
      tex.colorSpace = THREE.SRGBColorSpace;
    }
    tex.needsUpdate = true;
    return tex;
  }

  whenAssetsReady() {
    if (!this.pendingAssetPromises || !this.pendingAssetPromises.length) {
      return Promise.resolve([]);
    }
    return Promise.all(this.pendingAssetPromises.map((p) => p.catch(() => null)));
  }

  // Reusable cached Roblox Studio OBJ/MTL loader with automatic PBR cleanup:
  // - Strips Roblox `map_d` alphaMap / transparency bug
  // - Overrides dark Roblox `Kd` tint to 0xffffff so diffuse PNGs stay crisp & vibrant
  // - Promotes `_nmap` bump maps to linear normalMap & caps Roblox `Ke 1 1 1` emissive so Bloom never blows out
  // - Auto-centers vertices at bounding-box center (or custom pivotOffset for weapons)
  loadRobloxObjPart(dirUrl, objFile, mtlFile, opts = {}) {
    if (typeof THREE === 'undefined' || !THREE.MTLLoader || !THREE.OBJLoader) {
      return Promise.resolve(null);
    }
    const baseDir = dirUrl.endsWith('/') ? dirUrl : `${dirUrl}/`;
    const style = opts.style || 'default';
    const pivKey = opts.pivotOffset ? `${opts.pivotOffset.x},${opts.pivotOffset.y},${opts.pivotOffset.z}` : 'center';
    const cacheKey = `${baseDir}|${objFile}|${mtlFile}|${style}|${pivKey}`;

    if (!this.objPartCache[cacheKey]) {
      this.objPartCache[cacheKey] = new Promise((resolve) => {
        try {
          const finalizeObj = (rawObj, isMatless) => {
            const convertMat = (srcMat, meshName) => {
              if (isMatless && opts.fallbackMaterial) return opts.fallbackMaterial;
              const diffMap = srcMat && srcMat.map ? this.setSRGB(srcMat.map) : null;
              let normMap = srcMat && srcMat.normalMap ? srcMat.normalMap : null;
              let bumpMap = srcMat && srcMat.bumpMap ? srcMat.bumpMap : null;
              // Roblox MTL writes normal maps under `map_Bump *_nmap.png`; promote them to true normalMap!
              if (!normMap && bumpMap) {
                const imgSrc = (bumpMap.image && (bumpMap.image.currentSrc || bumpMap.image.src)) || bumpMap.name || '';
                if (/_nmap/i.test(imgSrc)) {
                  normMap = bumpMap;
                  bumpMap = null;
                }
              }

              if (style === 'hair') {
                return new THREE.MeshStandardMaterial({
                  map: diffMap,
                  color: 0xffffff,
                  emissive: 0x000000,
                  emissiveIntensity: 0,
                  metalness: 0.06,
                  roughness: 0.54,
                  envMapIntensity: 0.35,
                  transparent: false,
                  alphaMap: null,
                  opacity: 1.0,
                  side: THREE.DoubleSide
                });
              }
              if (style === 'gold') {
                const goldOpts = {
                  map: diffMap,
                  color: 0xffffff,
                  emissive: 0x9a6505,
                  emissiveMap: diffMap,
                  emissiveIntensity: 0.14,
                  metalness: 0.58,
                  roughness: 0.28,
                  clearcoat: 0.45,
                  clearcoatRoughness: 0.24,
                  envMapIntensity: 1.05,
                  transparent: false,
                  alphaMap: null,
                  opacity: 1.0,
                  side: THREE.DoubleSide
                };
                if (normMap) {
                  goldOpts.normalMap = normMap;
                  goldOpts.normalScale = new THREE.Vector2(0.75, 0.75);
                } else if (bumpMap) {
                  goldOpts.bumpMap = bumpMap;
                  goldOpts.bumpScale = 0.015;
                }
                return new THREE.MeshPhysicalMaterial(goldOpts);
              }
              if (style === 'body') {
                return new THREE.MeshStandardMaterial({
                  map: diffMap,
                  color: 0xffffff,
                  emissive: 0x7c5208,
                  emissiveMap: diffMap,
                  emissiveIntensity: 0.10,
                  metalness: 0.36,
                  roughness: 0.40,
                  envMapIntensity: 0.78,
                  transparent: false,
                  alphaMap: null,
                  opacity: 1.0,
                  side: THREE.DoubleSide
                });
              }
              if (style === 'head') {
                return new THREE.MeshStandardMaterial({
                  map: diffMap,
                  color: 0xffffff,
                  emissive: 0x000000,
                  emissiveIntensity: 0,
                  metalness: 0.0,
                  roughness: 0.78,
                  envMapIntensity: 0.22,
                  transparent: false,
                  alphaMap: null,
                  opacity: 1.0,
                  side: THREE.DoubleSide
                });
              }
              if (style === 'ea') {
                const isBladeSeg = /sword[123]/i.test(meshName || '');
                return new THREE.MeshStandardMaterial({
                  map: diffMap,
                  color: 0xffffff,
                  emissive: isBladeSeg ? 0xb91c1c : 0x000000,
                  emissiveIntensity: isBladeSeg ? 0.30 : 0.0,
                  metalness: isBladeSeg ? 0.62 : 0.55,
                  roughness: 0.26,
                  envMapIntensity: 0.95,
                  transparent: false,
                  alphaMap: null,
                  opacity: 1.0,
                  side: THREE.DoubleSide
                });
              }
              return new THREE.MeshStandardMaterial({
                map: diffMap,
                normalMap: normMap || null,
                color: 0xffffff,
                metalness: 0.25,
                roughness: 0.5,
                transparent: false,
                alphaMap: null,
                opacity: 1.0,
                side: THREE.DoubleSide
              });
            };

            rawObj.traverse((child) => {
              if (!child.isMesh) return;
              child.castShadow = true;
              child.receiveShadow = true;
              if (child.geometry && !child.geometry.attributes.normal) {
                child.geometry.computeVertexNormals();
              }
              if (Array.isArray(child.material)) {
                child.material = child.material.map((m) => convertMat(m, child.name));
              } else {
                child.material = convertMat(child.material, child.name);
              }
            });

            rawObj.updateMatrixWorld(true);
            const box = new THREE.Box3().setFromObject(rawObj);
            const pivot = opts.pivotOffset ? opts.pivotOffset.clone() : box.getCenter(new THREE.Vector3());
            rawObj.position.sub(pivot);

            const template = new THREE.Group();
            template.add(rawObj);
            resolve(template);
          };

          if (!mtlFile) {
            const objLoader = new THREE.OBJLoader();
            objLoader.setPath(baseDir);
            objLoader.load(
              objFile,
              (rawObj) => finalizeObj(rawObj, true),
              undefined,
              (err) => {
                console.warn(`[OBJLoader] Failed to load ${baseDir}${objFile}:`, err);
                resolve(null);
              }
            );
            return;
          }

          const mtlLoader = new THREE.MTLLoader();
          mtlLoader.setPath(baseDir);
          mtlLoader.setResourcePath(baseDir);
          mtlLoader.load(
            mtlFile,
            (materials) => {
              try {
                materials.preload();
                const objLoader = new THREE.OBJLoader();
                objLoader.setMaterials(materials);
                objLoader.setPath(baseDir);
                objLoader.load(
                  objFile,
                  (rawObj) => finalizeObj(rawObj, false),
                  undefined,
                  (err) => {
                    console.warn(`[OBJLoader] Failed to load ${baseDir}${objFile}:`, err);
                    resolve(null);
                  }
                );
              } catch (e) {
                console.warn(`[OBJLoader] Setup error for ${baseDir}${objFile}:`, e);
                resolve(null);
              }
            },
            undefined,
            (err) => {
              console.warn(`[MTLLoader] Failed to load ${baseDir}${mtlFile}:`, err);
              resolve(null);
            }
          );
        } catch (err) {
          console.warn(`[RobloxOBJ] Exception loading ${baseDir}${objFile}:`, err);
          resolve(null);
        }
      });
    }

    return this.objPartCache[cacheKey].then((tpl) => (tpl ? tpl.clone(true) : null));
  }

  syncGilgameshObjVisibility(ex, formIndex = 0) {
    if (!ex) return;
    const awakened = formIndex >= 1;
    const refs = ex.gilObjRefs || {};

    // Head: real Roblox rounded head.obj (517 verts) replaces procedural cylinder+domes while keeping curved 4-expression face decal!
    if (refs.headObj) {
      refs.headObj.visible = true;
      if (ex.r6HeadMesh) ex.r6HeadMesh.visible = false;
      if (ex.gilHeadTopDome) ex.gilHeadTopDome.visible = false;
      if (ex.gilHeadBotDome) ex.gilHeadBotDome.visible = false;
    }

    // Hair: real hair.obj stays visible in BOTH Form 1 & Form 2 once loaded!
    if (refs.hair) {
      refs.hair.visible = true;
      if (ex.gilProcHair) ex.gilProcHair.visible = false;
      if (ex.gilHeadTopDome) ex.gilHeadTopDome.visible = false;
    }

    // Real Roblox 3D skirt/Torso.obj:
    // - Form 1: ALL 3 groups (Armor1 waist/belt/skirt + Armor2/Armor3 upper chest/collar gold trim) visible!
    // - Form 2: Armor1 (golden waist belt, rune tabard, tassels & crimson velvet skirt) STAYS VISIBLE,
    //           while ONLY Armor2 & Armor3 (upper chest/collar trim) are hidden!
    const hasArmorSkirtObj = !!refs.armorSkirt;
    if (refs.armorSkirt) {
      refs.armorSkirt.visible = true;
      refs.armorSkirt.traverse((ch) => {
        if (!ch.isMesh) return;
        const nm = (ch.name || '').toLowerCase();
        if (nm.includes('armor2') || nm.includes('armor3')) {
          ch.visible = !awakened;
        } else {
          ch.visible = true;
        }
      });
    }
    if (ex.gilForm1Collar) ex.gilForm1Collar.visible = !awakened && !hasArmorSkirtObj;
    if (ex.gilRoyalLower) ex.gilRoyalLower.visible = !hasArmorSkirtObj;

    const hasPauldronsObj = !!(refs.pauldronRight && refs.pauldronLeft);
    if (refs.pauldronRight) refs.pauldronRight.visible = !awakened;
    if (refs.pauldronLeft) refs.pauldronLeft.visible = !awakened;
    if (ex.gilForm1Pauldrons) {
      ex.gilForm1Pauldrons.forEach((p) => { p.visible = !awakened && !hasPauldronsObj; });
    }

    // Form 1 Roblox R6 body armor meshes (TO.obj, rightarrm.obj, leftarm.obj) vs Form 2 shirtless procedural tattoo meshes!
    const hasTorsoBodyObj = !!refs.torsoBody;
    if (refs.torsoBody) refs.torsoBody.visible = !awakened;
    if (ex.r6TorsoMesh) ex.r6TorsoMesh.visible = awakened || !hasTorsoBodyObj;

    const hasArmBodyObj = !!(refs.rightArmBody && refs.leftArmBody);
    if (refs.rightArmBody) refs.rightArmBody.visible = !awakened;
    if (refs.leftArmBody) refs.leftArmBody.visible = !awakened;
    if (ex.armMeshes && ex.armMeshes.length >= 2) {
      ex.armMeshes[0].visible = awakened || !hasArmBodyObj;
      ex.armMeshes[1].visible = awakened || !hasArmBodyObj;
    }

    // Golden armored greave legs (rightleg.obj & leftleg.obj): visible in BOTH Form 1 & Form 2!
    const hasLegBodyObj = !!(refs.rightLegBody && refs.leftLegBody);
    if (refs.rightLegBody) refs.rightLegBody.visible = true;
    if (refs.leftLegBody) refs.leftLegBody.visible = true;
    if (ex.legMeshes && ex.legMeshes.length >= 2) {
      ex.legMeshes[0].visible = !hasLegBodyObj;
      ex.legMeshes[1].visible = !hasLegBodyObj;
    }

    // Form 2 Sword of Rupture — EA.obj (replaces procedural Ea once loaded!)
    if (refs.ea) {
      refs.ea.visible = awakened;
      if (ex.eaWeapon) ex.eaWeapon.visible = false;
    } else if (ex.eaWeapon) {
      ex.eaWeapon.visible = awakened;
    }

    // Form 2 overlays
    if (ex.gilForm2Collar) ex.gilForm2Collar.visible = awakened;
    if (ex.gilForm2Chains) ex.gilForm2Chains.visible = awakened;
  }

  // Standardized Roblox R6 smooth domed head (radius 0.36, height 0.60) + Curved-Plane Face Decal (+Z, ZERO Z-fighting)
  buildR6Head(head, skinMat, topCapMat, extra) {
    const headCyl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.36, 0.60, 28, 1, true),
      skinMat
    );
    headCyl.position.y = 0.30;
    headCyl.castShadow = true;
    head.add(headCyl);
    extra.r6HeadMesh = headCyl;

    const topDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.36, 22, 10, 0, Math.PI * 2, 0, Math.PI / 2),
      topCapMat || skinMat
    );
    topDome.scale.y = 0.28;
    topDome.position.y = 0.60;
    const botDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.36, 22, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
      skinMat
    );
    botDome.scale.y = 0.22;
    botDome.position.y = 0.0;
    head.add(topDome, botDome);

    // Curved Cylinder Segment overlay mounted directly in front (+Z) at radius headR + 0.015 = 0.375
    // CylinderGeometry maps theta = u * thetaLength + thetaStart with x = R*sin(theta), z = R*cos(theta):
    //   thetaStart = -0.34*PI, thetaLength = 0.68*PI, rotation.y = 0
    //   -> u=0.5 is at theta=0 -> (0, y, +0.375) directly facing +Z
    //   -> u=0 is at -X (viewer left), u=1 is at +X (viewer right) -> upright, NOT mirrored!
    const faceGeo = new THREE.CylinderGeometry(
      0.375, 0.375, 0.54, 24, 1, true,
      -Math.PI * 0.34, Math.PI * 0.68
    );
    const faceMat = new THREE.MeshStandardMaterial({
      map: null,
      emissive: new THREE.Color(0x000000),
      emissiveMap: this.emptyEmissiveTex,
      emissiveIntensity: 0,
      transparent: true,
      depthWrite: false,
      side: THREE.FrontSide,
      roughness: 0.85,
      metalness: 0.0,
      envMapIntensity: 0.22
    });
    const faceOverlay = new THREE.Mesh(faceGeo, faceMat);
    faceOverlay.position.y = 0.30;
    faceOverlay.rotation.y = 0;
    faceOverlay.renderOrder = 2;
    head.add(faceOverlay);
    extra.r6FaceMesh = faceOverlay;
    extra.faceDecalMesh = faceOverlay;
    return { headCyl, faceOverlay, topDome, botDome };
  }

  // O(1) Cached 4-Expression Dynamic Face System ('idle' | 'attack' | 'hurt' | 'win')
  getFaceFormKey(visual) {
    const fi = visual.formIndex || 0;
    const cid = visual.charId;
    if (cid === 'goku' || cid === 'luffy' || cid === 'naruto') return String(fi);
    if (cid === 'gilgamesh') return (fi >= 1 || visual.awakened) ? '1' : '0';
    if (cid === 'jinwoo') {
      if (fi >= 6) return 'helmet';
      if (fi >= 4 || visual.awakened) return 'monarch';
      if (fi >= 1) return 'mid';
      return 'erank';
    }
    if (cid === 'saber') return (fi >= 1 || visual.awakened) ? '1' : '0';
    return '0';
  }

  // Aspect-compensated 512x512 transparent face overlay canvas builder
  // Curved segment arc width = 0.375 * PI * 0.68 = 0.8011, height = 0.54 -> horizontal scale = 0.54 / 0.8011 = 0.674
  // Inside drawFn(ctx, ectx), uniform coordinates (cx=256) map 1:1 physically onto the curved cylinder with ZERO distortion!
  createCurvedFaceOverlay(drawFn) {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 512, 512);

    const e = document.createElement('canvas');
    e.width = 512;
    e.height = 512;
    const ectx = e.getContext('2d');
    ectx.fillStyle = '#000000';
    ectx.fillRect(0, 0, 512, 512);

    const applyUniform = (g) => {
      g.save();
      g.translate(256, 0);
      g.scale(0.674, 1.0);
      g.translate(-256, 0);
    };
    applyUniform(ctx);
    applyUniform(ectx);
    const emissiveIntensity = drawFn(ctx, ectx) || 0;
    ctx.restore();
    ectx.restore();

    const map = this.setSRGB(new THREE.CanvasTexture(c));
    const emissiveMap = emissiveIntensity > 0 ? this.setSRGB(new THREE.CanvasTexture(e)) : null;
    return { map, emissiveMap, emissiveIntensity };
  }

  // Helper: Draw crisp anime tightly-shut wincing '> <' hurt eyes
  drawHurtWinceEyes(ctx, cx, eyeDx, ey, eyeColor = '#09090b', lineW = 10) {
    ctx.strokeStyle = eyeColor;
    ctx.lineWidth = lineW;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    [-1, 1].forEach((s) => {
      const ex = cx + s * eyeDx;
      ctx.beginPath();
      ctx.moveTo(ex + s * 46, ey - 24);
      ctx.lineTo(ex - s * 36, ey + 2);
      ctx.lineTo(ex + s * 44, ey + 26);
      ctx.stroke();
      // Subtle lower wince crease
      ctx.lineWidth = lineW * 0.48;
      ctx.beginPath();
      ctx.moveTo(ex - s * 14, ey + 26);
      ctx.quadraticCurveTo(ex + s * 14, ey + 34, ex + s * 36, ey + 32);
      ctx.stroke();
      ctx.lineWidth = lineW;
    });
  }

  // Helper: Draw anime shout / battle cry mouth ('attack')
  drawAttackMouth(ctx, cx, my, wide = 62, tall = 46, gritted = false) {
    ctx.strokeStyle = '#180c06';
    ctx.lineWidth = 6;
    ctx.lineJoin = 'round';
    if (gritted) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(cx - wide, my - tall * 0.35);
      ctx.quadraticCurveTo(cx, my - tall * 0.55, cx + wide, my - tall * 0.35);
      ctx.quadraticCurveTo(cx + wide * 0.92, my + tall * 0.45, cx + wide * 0.72, my + tall * 0.45);
      ctx.quadraticCurveTo(cx, my + tall * 0.62, cx - wide * 0.72, my + tall * 0.45);
      ctx.quadraticCurveTo(cx - wide * 0.92, my + tall * 0.45, cx - wide, my - tall * 0.35);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(cx - wide * 0.88, my + 2);
      ctx.quadraticCurveTo(cx, my + 8, cx + wide * 0.88, my + 2);
      for (let gx = -2; gx <= 2; gx++) {
        ctx.moveTo(cx + gx * (wide * 0.34), my - tall * 0.35);
        ctx.lineTo(cx + gx * (wide * 0.32), my + tall * 0.42);
      }
      ctx.stroke();
      return;
    }
    ctx.fillStyle = '#5c0e14';
    ctx.beginPath();
    ctx.moveTo(cx - wide, my - tall * 0.25);
    ctx.quadraticCurveTo(cx, my - tall * 0.52, cx + wide, my - tall * 0.25);
    ctx.quadraticCurveTo(cx + wide * 0.86, my + tall * 0.82, cx, my + tall * 0.92);
    ctx.quadraticCurveTo(cx - wide * 0.86, my + tall * 0.82, cx - wide, my - tall * 0.25);
    ctx.closePath();
    ctx.fill();
    // Tongue highlight
    ctx.fillStyle = '#c2414b';
    ctx.beginPath();
    ctx.ellipse(cx, my + tall * 0.56, wide * 0.48, tall * 0.26, 0, 0, Math.PI * 2);
    ctx.fill();
    // Upper teeth bar
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(cx - wide * 0.86, my - tall * 0.22);
    ctx.quadraticCurveTo(cx, my - tall * 0.42, cx + wide * 0.86, my - tall * 0.22);
    ctx.lineTo(cx + wide * 0.72, my + tall * 0.08);
    ctx.quadraticCurveTo(cx, my - tall * 0.04, cx - wide * 0.72, my + tall * 0.08);
    ctx.closePath();
    ctx.fill();
    // Outer outline
    ctx.beginPath();
    ctx.moveTo(cx - wide, my - tall * 0.25);
    ctx.quadraticCurveTo(cx, my - tall * 0.52, cx + wide, my - tall * 0.25);
    ctx.quadraticCurveTo(cx + wide * 0.86, my + tall * 0.82, cx, my + tall * 0.92);
    ctx.quadraticCurveTo(cx - wide * 0.86, my + tall * 0.82, cx - wide, my - tall * 0.25);
    ctx.closePath();
    ctx.stroke();
  }

  // Helper: Draw recoiling hurt grimace mouth ('hurt')
  drawHurtMouth(ctx, cx, my, wide = 52) {
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#180c06';
    ctx.lineWidth = 5.5;
    ctx.beginPath();
    ctx.moveTo(cx - wide, my + 8);
    ctx.quadraticCurveTo(cx - wide * 0.35, my - 20, cx, my - 12);
    ctx.quadraticCurveTo(cx + wide * 0.35, my - 20, cx + wide, my + 8);
    ctx.quadraticCurveTo(cx + wide * 0.55, my + 32, cx, my + 24);
    ctx.quadraticCurveTo(cx - wide * 0.55, my + 32, cx - wide, my + 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx - wide * 0.72, my + 6);
    ctx.quadraticCurveTo(cx, my + 2, cx + wide * 0.72, my + 6);
    ctx.stroke();
  }

  generateFaceOverlay(charId, formKey, state) {
    if (charId === 'goku') return this.createGokuFaceOverlay(parseInt(formKey, 10) || 0, state);
    if (charId === 'luffy') return this.createLuffyFaceOverlay(parseInt(formKey, 10) || 0, state);
    if (charId === 'gilgamesh') return this.createGilgameshFaceOverlay(parseInt(formKey, 10) || 0, state);
    if (charId === 'jinwoo') return this.createJinWooFaceOverlay(formKey, state);
    if (charId === 'naruto') return this.createNarutoFaceOverlay(parseInt(formKey, 10) || 0, state);
    return this.createSaberFaceOverlay(parseInt(formKey, 10) >= 1, state);
  }

  setFaceExpression(visual, state = 'idle') {
    if (!visual || visual.charId === 'dummy') return;
    const faceMesh = visual.extra && visual.extra.faceDecalMesh;
    if (!faceMesh || !faceMesh.material) return;

    const normState = (state === 'attack' || state === 'hurt' || state === 'win') ? state : 'idle';
    const formKey = this.getFaceFormKey(visual);
    const cacheKey = `${visual.charId}_${formKey}_${normState}`;
    visual.faceState = normState;

    if (visual._faceCacheKey === cacheKey) return;
    visual._faceCacheKey = cacheKey;

    let entry = this.faceCache[cacheKey];
    if (!entry) {
      entry = this.generateFaceOverlay(visual.charId, formKey, normState);
      this.faceCache[cacheKey] = entry;
    }

    const mat = faceMesh.material;
    mat.map = entry.map;
    if (entry.emissiveMap && entry.emissiveIntensity > 0) {
      mat.emissive.setHex(0xffffff);
      mat.emissiveMap = entry.emissiveMap;
      mat.emissiveIntensity = entry.emissiveIntensity;
    } else {
      mat.emissive.setHex(0x000000);
      mat.emissiveMap = this.emptyEmissiveTex;
      mat.emissiveIntensity = 0;
    }
  }

  setHitFlash(visual, active) {
    if (!visual || !visual.rigRoot) return;
    const ex = visual.extra || {};
    if (active) {
      if (visual._hitFlashing) return;
      visual._hitFlashing = true;
      if (!visual._savedHitFlashMats) visual._savedHitFlashMats = [];
      visual._savedHitFlashMats.length = 0;
      visual.rigRoot.traverse((obj) => {
        if (!obj.isMesh || !obj.material) return;
        if (obj.material === this.inkOutlineMat) return;
        if (obj === ex.faceDecalMesh) return;
        if (ex.astdBackAura && (obj === ex.astdBackAura || obj.parent === ex.astdBackAura)) return;
        if (ex.ssjLightning && (obj === ex.ssjLightning || obj.parent === ex.ssjLightning)) return;
        if (!Array.isArray(obj.material) && obj.material.blending === THREE.AdditiveBlending) return;
        visual._savedHitFlashMats.push([obj, obj.material]);
        obj.material = this.hitFlashMat;
      });
    } else {
      if (!visual._hitFlashing) return;
      if (visual._savedHitFlashMats) {
        for (let i = 0; i < visual._savedHitFlashMats.length; i++) {
          const pair = visual._savedHitFlashMats[i];
          if (pair[0]) pair[0].material = pair[1];
        }
        visual._savedHitFlashMats.length = 0;
      }
      visual._hitFlashing = false;
    }
  }

  // --- 1. GOKU 512x512 TRANSPARENT 4-EXPRESSION FACE OVERLAY (Base / SSJ1-3 / SSJ4 / UI) ---
  createGokuFaceOverlay(formIndex = 0, state = 'idle') {
    return this.createCurvedFaceOverlay((ctx, ectx) => {
      const cx = 256;
      const eyeDx = 128;
      const ey = 262;
      const isSSJ12 = formIndex === 1 || formIndex === 2;
      const isSSJ3 = formIndex === 3;
      const isSSJ4 = formIndex === 4;
      const isUI = formIndex === 5;
      const isGlowing = isSSJ12 || isSSJ3 || isSSJ4 || isUI;

      const irisColor = isUI ? '#cbd5e1' : ((isSSJ12 || isSSJ3) ? '#14b8a6' : (isSSJ4 ? '#facc15' : '#09090b'));
      const irisBright = isUI ? '#ffffff' : ((isSSJ12 || isSSJ3) ? '#5eead4' : (isSSJ4 ? '#fef08a' : '#27272a'));
      const browColor = isSSJ12 ? '#e5c158' : (isUI ? '#e2e8f0' : '#09090b');

      // Hatch tension lines between brows
      ctx.strokeStyle = '#6b3b20';
      ctx.lineWidth = state === 'attack' ? 5 : 4;
      ctx.beginPath();
      ctx.moveTo(cx - 12, 210); ctx.lineTo(cx - 10, 246);
      ctx.moveTo(cx + 12, 210); ctx.lineTo(cx + 10, 246);
      ctx.stroke();

      // Eyebrows (or iconic SSJ3 heavy brow ridge with NO eyebrows!)
      if (isSSJ3) {
        ctx.fillStyle = 'rgba(145, 78, 42, 0.52)';
        const ridgeDrop = state === 'attack' ? 14 : (state === 'hurt' ? -12 : 0);
        ctx.beginPath();
        ctx.moveTo(cx - 210, 198 - ridgeDrop * 0.4);
        ctx.lineTo(cx, 238 + ridgeDrop);
        ctx.lineTo(cx + 210, 198 - ridgeDrop * 0.4);
        ctx.lineTo(cx + 202, 232 - ridgeDrop * 0.3);
        ctx.lineTo(cx, 260 + ridgeDrop);
        ctx.lineTo(cx - 202, 232 - ridgeDrop * 0.3);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#4a2511';
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.moveTo(cx - 206, 212 - ridgeDrop * 0.3); ctx.lineTo(cx - 16, 248 + ridgeDrop);
        ctx.moveTo(cx + 206, 212 - ridgeDrop * 0.3); ctx.lineTo(cx + 16, 248 + ridgeDrop);
        ctx.stroke();
      } else {
        ctx.fillStyle = browColor;
        ctx.strokeStyle = '#09090b';
        ctx.lineWidth = 3.5;
        [-1, 1].forEach((s) => {
          ctx.beginPath();
          if (state === 'hurt') {
            ctx.moveTo(cx + s * 28, 212);
            ctx.lineTo(cx + s * 195, 236);
            ctx.lineTo(cx + s * 192, 250);
            ctx.lineTo(cx + s * 26, 228);
          } else if (state === 'win') {
            ctx.moveTo(cx + s * 24, 224);
            ctx.lineTo(cx + s * 198, 194);
            ctx.lineTo(cx + s * 202, 210);
            ctx.lineTo(cx + s * 28, 236);
          } else {
            const anger = state === 'attack' ? 16 : 0;
            ctx.moveTo(cx + s * 20, 238 + anger);
            ctx.lineTo(cx + s * 204, 196 - anger * 0.5);
            ctx.lineTo(cx + s * 208, 214 - anger * 0.5);
            ctx.lineTo(cx + s * 24, 254 + anger);
          }
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        });
      }

      // Eyes
      let emIntensity = 0;
      if (state === 'hurt') {
        if (isSSJ4) {
          ctx.strokeStyle = '#dc2626';
          ctx.lineWidth = 22;
          ctx.lineCap = 'round';
          [-1, 1].forEach((s) => {
            const ex = cx + s * eyeDx;
            ctx.beginPath();
            ctx.moveTo(ex + s * 46, ey - 24);
            ctx.lineTo(ex - s * 36, ey + 2);
            ctx.lineTo(ex + s * 44, ey + 26);
            ctx.stroke();
          });
        }
        this.drawHurtWinceEyes(ctx, cx, eyeDx, ey, '#09090b', 11);
      } else {
        const lidDrop = state === 'win' ? 10 : (state === 'attack' ? -5 : 0);
        [-1, 1].forEach((s) => {
          const ex = cx + s * eyeDx;

          if (isSSJ4) {
            ctx.fillStyle = '#dc2626';
            ctx.beginPath();
            ctx.moveTo(ex - s * 74, ey - 18 + lidDrop);
            ctx.lineTo(ex + s * 80, ey - 38 + lidDrop);
            ctx.lineTo(ex + s * 70, ey + 34);
            ctx.lineTo(ex - s * 64, ey + 28);
            ctx.closePath();
            ctx.fill();
          }

          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.moveTo(ex - s * 60, ey - 10 + lidDrop);
          ctx.lineTo(ex + s * 68, ey - 28 + lidDrop);
          ctx.lineTo(ex + s * 58, ey + 22);
          ctx.lineTo(ex - s * 54, ey + 20);
          ctx.closePath();
          ctx.fill();

          ctx.strokeStyle = '#09090b';
          ctx.lineWidth = 10;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(ex - s * 64, ey - 10 + lidDrop);
          ctx.lineTo(ex + s * 72, ey - 29 + lidDrop);
          ctx.stroke();
          ctx.lineWidth = 4.5;
          ctx.beginPath();
          ctx.moveTo(ex - s * 54, ey + 20);
          ctx.lineTo(ex + s * 58, ey + 22);
          ctx.stroke();

          const ir = state === 'attack' ? 22 : 24;
          ctx.fillStyle = irisColor;
          ctx.beginPath(); ctx.arc(ex - s * 4, ey + 2, ir, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = irisBright;
          ctx.beginPath(); ctx.arc(ex - s * 4, ey + 5, ir * 0.55, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#09090b';
          ctx.beginPath(); ctx.arc(ex - s * 4, ey + 2, ir * 0.34, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath(); ctx.arc(ex - s * 12, ey - 8, 6, 0, Math.PI * 2); ctx.fill();

          if (isGlowing) {
            const eg = ectx.createRadialGradient(ex - s * 4, ey + 2, 3, ex - s * 4, ey + 2, 34);
            eg.addColorStop(0, irisBright);
            eg.addColorStop(0.65, irisColor);
            eg.addColorStop(1, '#000000');
            ectx.fillStyle = eg;
            ectx.beginPath(); ectx.arc(ex - s * 4, ey + 2, 34, 0, Math.PI * 2); ectx.fill();
          }
        });
        if (isGlowing) {
          emIntensity = isUI ? 1.65 : (isSSJ4 ? 1.45 : 1.35);
          if (state === 'attack') emIntensity += 0.25;
        }
      }

      // Sharp DBZ nose
      ctx.strokeStyle = '#5c3118';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx, 294);
      ctx.lineTo(cx - 12, 330);
      ctx.lineTo(cx + 10, 334);
      ctx.stroke();

      // Mouth per expression
      if (state === 'attack') {
        this.drawAttackMouth(ctx, cx, 392, 68, 48, false);
      } else if (state === 'hurt') {
        this.drawHurtMouth(ctx, cx, 392, 58);
      } else if (state === 'win') {
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#1f0d06';
        ctx.lineWidth = 6.5;
        ctx.beginPath();
        ctx.moveTo(cx - 64, 376);
        ctx.quadraticCurveTo(cx + 6, 386, cx + 72, 360);
        ctx.quadraticCurveTo(cx + 14, 424, cx - 64, 376);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.strokeStyle = '#1f0d06';
        ctx.lineWidth = 7;
        ctx.lineCap = 'round';
        ctx.beginPath();
        if (formIndex === 0 || isSSJ4) {
          ctx.moveTo(cx - 52, 384);
          ctx.quadraticCurveTo(cx + 8, 398, cx + 64, 372);
        } else {
          ctx.moveTo(cx - 52, 388);
          ctx.quadraticCurveTo(cx, 376, cx + 52, 388);
        }
        ctx.stroke();
      }

      return emIntensity;
    });
  }

  // --- 2. LUFFY 512x512 TRANSPARENT 4-EXPRESSION FACE OVERLAY (Base / G3 / Boundman / Snakeman / Gear 5) ---
  createLuffyFaceOverlay(formIndex = 0, state = 'idle') {
    return this.createCurvedFaceOverlay((ctx, ectx) => {
      const cx = 256;
      const eyeDx = 128;
      const ey = 258;
      const isBoundman = formIndex === 2;
      const isSnakeman = formIndex === 3;
      const isGear5 = formIndex === 4;

      // Eyebrows
      if (isGear5) {
        ctx.lineCap = 'round';
        [-1, 1].forEach((s) => {
          const by = state === 'hurt' ? 226 : (state === 'attack' ? 206 : 210);
          ctx.strokeStyle = '#64748b';
          ctx.lineWidth = 18;
          ctx.beginPath();
          ctx.arc(cx + s * 134, by, 44, Math.PI, Math.PI * 2.15);
          ctx.stroke();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 12;
          ctx.beginPath();
          ctx.arc(cx + s * 134, by, 44, Math.PI, Math.PI * 2.15);
          ctx.stroke();
        });
      } else {
        ctx.strokeStyle = '#09090b';
        ctx.lineWidth = (isBoundman || isSnakeman || state === 'attack') ? 13 : 10;
        ctx.lineCap = 'round';
        [-1, 1].forEach((s) => {
          ctx.beginPath();
          if (state === 'hurt') {
            ctx.moveTo(cx + s * 36, 206);
            ctx.lineTo(cx + s * 184, 232);
          } else if (isBoundman || isSnakeman || state === 'attack') {
            ctx.moveTo(cx + s * 28, 236);
            ctx.lineTo(cx + s * 190, 192);
          } else if (state === 'win') {
            ctx.moveTo(cx + s * 44, 200);
            ctx.quadraticCurveTo(cx + s * 124, 174, cx + s * 188, 198);
          } else {
            ctx.moveTo(cx + s * 44, 208);
            ctx.quadraticCurveTo(cx + s * 122, 184, cx + s * 186, 206);
          }
          ctx.stroke();
        });
      }

      // Eyes
      let emIntensity = 0;
      if (state === 'hurt') {
        this.drawHurtWinceEyes(ctx, cx, eyeDx, ey, '#09090b', 11);
      } else if (state === 'win' && !isBoundman && !isSnakeman) {
        // Joyful anime happy-curved eyes or wide beaming Nika eyes!
        [-1, 1].forEach((s) => {
          const ex = cx + s * eyeDx;
          if (isGear5) {
            ctx.fillStyle = '#ffffff';
            ctx.strokeStyle = '#09090b';
            ctx.lineWidth = 8;
            ctx.beginPath(); ctx.ellipse(ex, ey, 54, 46, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            ctx.fillStyle = '#f43f5e';
            ctx.beginPath(); ctx.arc(ex, ey, 28, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#ffffff';
            ctx.beginPath(); ctx.arc(ex, ey, 11, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#09090b';
            ctx.beginPath(); ctx.arc(ex, ey, 5.5, 0, Math.PI * 2); ctx.fill();
            ectx.fillStyle = '#fb7185';
            ectx.beginPath(); ectx.arc(ex, ey, 30, 0, Math.PI * 2); ectx.fill();
            emIntensity = 1.4;
          } else {
            ctx.strokeStyle = '#09090b';
            ctx.lineWidth = 12;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.arc(ex, ey + 14, 42, Math.PI * 1.12, Math.PI * 1.88);
            ctx.stroke();
          }
        });
      } else {
        [-1, 1].forEach((s) => {
          const ex = cx + s * eyeDx;
          if (isBoundman) {
            ctx.fillStyle = '#18181b';
            ctx.beginPath(); ctx.ellipse(ex, ey, 68, 46, 0, 0, Math.PI * 2); ctx.fill();
          }
          ctx.fillStyle = '#ffffff';
          ctx.strokeStyle = '#09090b';
          ctx.lineWidth = 7.5;
          ctx.beginPath();
          if (isGear5) ctx.ellipse(ex, ey, 54, 46, 0, 0, Math.PI * 2);
          else if (isBoundman || isSnakeman || state === 'attack') ctx.ellipse(ex, ey + 4, 52, 30, 0, 0, Math.PI * 2);
          else ctx.ellipse(ex, ey, 48, 42, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          if (isGear5) {
            ctx.fillStyle = '#f43f5e';
            ctx.beginPath(); ctx.arc(ex, ey, 28, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = '#be123c';
            ctx.lineWidth = 5;
            ctx.stroke();
            ctx.fillStyle = '#ffffff';
            ctx.beginPath(); ctx.arc(ex, ey, 11, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#09090b';
            ctx.beginPath(); ctx.arc(ex, ey, 5.5, 0, Math.PI * 2); ctx.fill();
            const eg = ectx.createRadialGradient(ex, ey, 4, ex, ey, 36);
            eg.addColorStop(0, '#ffe4e6');
            eg.addColorStop(0.55, '#f43f5e');
            eg.addColorStop(1, '#000000');
            ectx.fillStyle = eg;
            ectx.beginPath(); ectx.arc(ex, ey, 36, 0, Math.PI * 2); ectx.fill();
            emIntensity = state === 'attack' ? 1.6 : 1.35;
          } else {
            ctx.fillStyle = '#09090b';
            ctx.beginPath(); ctx.arc(ex - s * 4, ey + 2, isBoundman ? 14 : 18, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#ffffff';
            ctx.beginPath(); ctx.arc(ex - s * 10, ey - 8, 6, 0, Math.PI * 2); ctx.fill();
          }
        });
      }

      // Signature Stitched Scar under Luffy's Left Eye (viewer's RIGHT = cx + eyeDx!)
      ctx.strokeStyle = '#3f120b';
      ctx.lineWidth = 6.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx + eyeDx - 52, 316);
      ctx.quadraticCurveTo(cx + eyeDx + 6, 336, cx + eyeDx + 62, 310);
      ctx.stroke();
      ctx.lineWidth = 4.5;
      [-24, 6, 36].forEach((ox) => {
        ctx.beginPath();
        ctx.moveTo(cx + eyeDx + ox, 308);
        ctx.lineTo(cx + eyeDx + ox, 338);
        ctx.stroke();
      });

      // Nose
      ctx.strokeStyle = '#6b3b20';
      ctx.lineWidth = 5.5;
      ctx.beginPath();
      ctx.moveTo(cx, 294);
      ctx.lineTo(cx - 10, 326);
      ctx.stroke();

      // Mouth
      if (state === 'attack') {
        this.drawAttackMouth(ctx, cx, 394, 82, 52, isBoundman);
      } else if (state === 'hurt') {
        this.drawHurtMouth(ctx, cx, 394, 64);
      } else if (state === 'win' || formIndex === 0 || formIndex === 1 || isGear5) {
        const grinW = state === 'win' || isGear5 ? 102 : 88;
        const grinH = state === 'win' || isGear5 ? 72 : 56;
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#180d07';
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.moveTo(cx - grinW, 366);
        ctx.quadraticCurveTo(cx, 384, cx + grinW, 366);
        ctx.quadraticCurveTo(cx, 366 + grinH, cx - grinW, 366);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(cx - grinW * 0.82, 392);
        ctx.quadraticCurveTo(cx, 408, cx + grinW * 0.82, 392);
        ctx.stroke();
      } else if (isBoundman) {
        this.drawAttackMouth(ctx, cx, 390, 76, 40, true);
      } else {
        ctx.strokeStyle = '#180d07';
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.moveTo(cx - 56, 390);
        ctx.quadraticCurveTo(cx, 376, cx + 56, 390);
        ctx.stroke();
      }

      return emIntensity;
    });
  }

  // Preload all 4 studio-anime 1024x1024 illustrated Gilgamesh face textures (idle/attack/hurt/win)
  // Registers in pendingAssetPromises so whenAssetsReady() & 'anime-assets-ready' auto-refresh portraits!
  loadGilgameshFaceImages() {
    if (this.gilFaceLoadPromise) return this.gilFaceLoadPromise;
    if (typeof Image === 'undefined') {
      this.gilFaceLoadPromise = Promise.resolve(this.gilFaceImages);
      return this.gilFaceLoadPromise;
    }
    const keys = ['idle', 'attack', 'hurt', 'win'];
    const baseDir = 'assets/textures/gilgamesh/face/';
    this.gilFaceLoadPromise = Promise.all(
      keys.map((key) => new Promise((resolve) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
          this.gilFaceImages[key] = img;
          resolve(img);
        };
        img.onerror = () => resolve(null);
        img.src = `${baseDir}face_${key}.jpg`;
      }))
    ).then(() => {
      this.gilFaceImagesReady = true;
      // Invalidate any fallback procedural Gilgamesh entries in faceCache so illustrated textures take over immediately
      Object.keys(this.faceCache).forEach((k) => {
        if (k.startsWith('gilgamesh_')) delete this.faceCache[k];
      });
      // Refresh all live Gilgamesh visuals cleanly and release references
      this.liveGilgameshVisuals.forEach((v) => {
        if (!v || !v.extra || !v.extra.faceDecalMesh) return;
        v._faceCacheKey = '';
        this.setFaceExpression(v, v.faceState || 'idle');
        if (v.extra.faceDecalMesh.material) v.extra.faceDecalMesh.material.needsUpdate = true;
      });
      this.liveGilgameshVisuals.clear();
      if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
        window.dispatchEvent(new CustomEvent('anime-assets-ready', { detail: { charId: 'gilgamesh', source: 'face-images' } }));
      }
      return this.gilFaceImages;
    });
    this.pendingAssetPromises.push(this.gilFaceLoadPromise);
    return this.gilFaceLoadPromise;
  }

  // Seamless skin-key composite of studio-anime 1024x1024 Gilgamesh face JPG onto aspect-compensated 512x512 curved overlay
  createGilgameshIllustratedFaceOverlay(img, isForm2 = false, state = 'idle') {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 512, 512);

    const e = document.createElement('canvas');
    e.width = 512;
    e.height = 512;
    const ectx = e.getContext('2d');
    ectx.fillStyle = '#000000';
    ectx.fillRect(0, 0, 512, 512);

    // Aspect-compensated framing on curved cylinder (arcWidth 0.8011 vs height 0.54 -> 0.674 horizontal factor)
    // drawW=345, drawH=512 preserves exact 1:1 physical proportions; drawY=+18 keeps brows cleanly below hair.obj widow's peak!
    const drawH = 512;
    const drawW = 345;
    const drawX = Math.round((512 - drawW) * 0.5);
    const drawY = 18;
    ctx.drawImage(img, drawX, drawY, drawW, drawH);

    const imgData = ctx.getImageData(0, 0, 512, 512);
    const d = imgData.data;
    const emData = ectx.createImageData(512, 512);
    const ed = emData.data;

    // Sample uniform skin background RGB from 4 clean margin corners inside the drawn face rect
    const samplePts = [
      [drawX + 4, drawY + 4],
      [drawX + drawW - 5, drawY + 4],
      [drawX + 4, Math.min(507, drawY + drawH - 24)],
      [drawX + drawW - 5, Math.min(507, drawY + drawH - 24)]
    ];
    let bgR = 0, bgG = 0, bgB = 0;
    for (let i = 0; i < samplePts.length; i++) {
      const pIdx = (samplePts[i][1] * 512 + samplePts[i][0]) * 4;
      bgR += d[pIdx];
      bgG += d[pIdx + 1];
      bgB += d[pIdx + 2];
    }
    bgR /= samplePts.length;
    bgG /= samplePts.length;
    bgB /= samplePts.length;

    const halfW = drawW * 0.5;
    const halfH = drawH * 0.5;
    const midX = drawX + halfW;
    const midY = drawY + halfH;
    const eyeBandTop = drawY + drawH * 0.34;
    const eyeBandBot = drawY + drawH * 0.54;
    const drawRight = drawX + drawW;
    const drawBot = Math.min(512, drawY + drawH);
    let emissiveCount = 0;

    for (let y = 0; y < 512; y++) {
      const inY = y >= drawY && y < drawBot;
      const inEyeY = y >= eyeBandTop && y <= eyeBandBot;
      const ny = (y - midY) / halfH;
      for (let x = 0; x < 512; x++) {
        const idx = (y * 512 + x) * 4;
        if (!inY || x < drawX || x >= drawRight) {
          d[idx + 3] = 0;
          ed[idx] = 0; ed[idx + 1] = 0; ed[idx + 2] = 0; ed[idx + 3] = 255;
          continue;
        }
        const r = d[idx];
        const g = d[idx + 1];
        const b = d[idx + 2];
        const dist = Math.hypot(r - bgR, g - bgG, b - bgB);
        let alpha;
        if (dist <= 12) {
          alpha = 0;
        } else if (dist < 34) {
          alpha = Math.round(255 * ((dist - 12) / 22));
        } else {
          alpha = 255;
        }

        // Gentle elliptical border feather on outer 12% so zero rectangular edge can ever appear
        if (alpha > 0) {
          const nx = (x - midX) / halfW;
          const rad = Math.hypot(nx, ny);
          if (rad > 0.88) {
            const ef = Math.max(0, (1.0 - rad) / 0.12);
            alpha = Math.round(alpha * ef);
          }
        }
        d[idx + 3] = alpha;

        // Subtle royal crimson glint strictly on ruby-red iris pixels (never skin shadows or open mouth!)
        if (
          state !== 'hurt' &&
          inEyeY &&
          alpha > 140 &&
          r > 110 &&
          (r - g) > 65 &&
          (r - b) > 60 &&
          g < 85 &&
          (g - b) < 16
        ) {
          ed[idx] = Math.min(255, Math.round(r * 1.15));
          ed[idx + 1] = Math.round(g * 0.42);
          ed[idx + 2] = Math.round(b * 0.42);
          ed[idx + 3] = 255;
          emissiveCount++;
        } else {
          ed[idx] = 0; ed[idx + 1] = 0; ed[idx + 2] = 0; ed[idx + 3] = 255;
        }
      }
    }

    ctx.putImageData(imgData, 0, 0);
    ectx.putImageData(emData, 0, 0);

    // Form 2 shirtless Gilgamesh: crisp subtle vertical crimson Babylonian markings on forehead & cheeks!
    if (isForm2) {
      ctx.save();
      ctx.globalAlpha = 0.92;
      ctx.fillStyle = '#c81e24';
      const cx = 256;
      // Forehead vertical diamond-taper mark cleanly below hair.obj widow's peak
      ctx.beginPath();
      ctx.moveTo(cx - 5.5, 148);
      ctx.lineTo(cx + 5.5, 148);
      ctx.lineTo(cx, 194);
      ctx.closePath();
      ctx.fill();
      // Twin tapered vertical crimson streaks beneath each eye
      [-1, 1].forEach((s) => {
        ctx.beginPath();
        ctx.moveTo(cx + s * 72 - 5.2, 278);
        ctx.lineTo(cx + s * 72 + 5.2, 278);
        ctx.lineTo(cx + s * 76, 356);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(cx + s * 102 - 3.8, 272);
        ctx.lineTo(cx + s * 102 + 3.8, 272);
        ctx.lineTo(cx + s * 106, 330);
        ctx.closePath();
        ctx.fill();
      });
      ctx.restore();
    }

    const map = this.setSRGB(new THREE.CanvasTexture(c));
    const hasGlow = emissiveCount > 20 && state !== 'hurt';
    const emissiveMap = hasGlow ? this.setSRGB(new THREE.CanvasTexture(e)) : null;
    const emissiveIntensity = hasGlow ? (isForm2 ? 0.68 : 0.48) + (state === 'attack' ? 0.18 : 0) : 0;
    return { map, emissiveMap, emissiveIntensity };
  }

  // --- 3. GILGAMESH 512x512 TRANSPARENT 4-EXPRESSION FACE OVERLAY (Form 1 Armor & Form 2 Markings) ---
  createGilgameshFaceOverlay(formIndex = 0, state = 'idle') {
    const isForm2 = formIndex >= 1;
    const imgKey = (isForm2 && state === 'idle') ? 'win' : state;
    const img = this.gilFaceImages && this.gilFaceImages[imgKey];
    if (img && img.complete && img.naturalWidth > 0) {
      return this.createGilgameshIllustratedFaceOverlay(img, isForm2, state);
    }
    return this.createCurvedFaceOverlay((ctx, ectx) => {
      const cx = 256;
      const eyeDx = 148;
      const ey = 254;

      // Forehead left 100% transparent so real Roblox `hair.obj` & `head.obj` (#e6b993) frame his hairline seamlessly!

      // Eyebrows (refined low calm aristocratic brow harmonized with #e6b993 skin!)
      ctx.fillStyle = isForm2 ? '#7c5310' : '#7a502f';
      ctx.strokeStyle = '#180c06';
      ctx.lineWidth = isForm2 ? 4 : 2.0;
      [-1, 1].forEach((s) => {
        ctx.beginPath();
        if (state === 'hurt') {
          ctx.moveTo(cx + s * 36, 202);
          ctx.lineTo(cx + s * 214, 228);
          ctx.lineTo(cx + s * 212, 240);
          ctx.lineTo(cx + s * 34, 216);
        } else if (state === 'attack') {
          ctx.moveTo(cx + s * 24, 240);
          ctx.lineTo(cx + s * 220, 188);
          ctx.lineTo(cx + s * 224, 204);
          ctx.lineTo(cx + s * 28, 254);
        } else if (state === 'win') {
          const cock = s === 1 ? -16 : 4;
          ctx.moveTo(cx + s * 34, 218 + cock * 0.4);
          ctx.lineTo(cx + s * 216, 192 + cock);
          ctx.lineTo(cx + s * 218, 206 + cock);
          ctx.lineTo(cx + s * 38, 230 + cock * 0.4);
        } else if (!isForm2) {
          ctx.moveTo(cx + s * 34, 226);
          ctx.lineTo(cx + s * 216, 208);
          ctx.lineTo(cx + s * 220, 218);
          ctx.lineTo(cx + s * 38, 236);
        } else {
          ctx.moveTo(cx + s * 30, 220);
          ctx.lineTo(cx + s * 222, 184);
          ctx.lineTo(cx + s * 226, 200);
          ctx.lineTo(cx + s * 34, 234);
        }
        ctx.closePath();
        ctx.fill();
        if (isForm2 || state === 'attack') ctx.stroke();
      });

      // Sharp Aristocratic Crimson Eyes (1:1 match to close-up reference!)
      let emIntensity = 0;
      if (state === 'hurt') {
        this.drawHurtWinceEyes(ctx, cx, eyeDx, ey, '#24140e', 10);
      } else {
        const fierce = state === 'attack' || isForm2;
        [-1, 1].forEach((s) => {
          const ex = cx + s * eyeDx;
          // Soft warm brown inner-brow socket shading harmonized with #e6b993 skin
          const sg = ctx.createRadialGradient(ex - s * 18, ey - 10, 10, ex - s * 10, ey - 8, 86);
          sg.addColorStop(0, 'rgba(118, 68, 38, 0.42)');
          sg.addColorStop(0.65, 'rgba(118, 68, 38, 0.16)');
          sg.addColorStop(1, 'rgba(118, 68, 38, 0)');
          ctx.fillStyle = sg;
          ctx.fillRect(ex - 96, ey - 66, 192, 104);

          // Crisp wider sharp almond sclera
          ctx.fillStyle = '#fcf7f4';
          ctx.beginPath();
          if (fierce) {
            ctx.moveTo(ex - s * 72, ey - 4);
            ctx.lineTo(ex + s * 82, ey - 26);
            ctx.lineTo(ex + s * 70, ey + 26);
            ctx.lineTo(ex - s * 62, ey + 22);
          } else {
            ctx.moveTo(ex - s * 72, ey - 2);
            ctx.lineTo(ex + s * 78, ey - 11);
            ctx.lineTo(ex + s * 66, ey + 21);
            ctx.lineTo(ex - s * 58, ey + 20);
          }
          ctx.closePath();
          ctx.fill();

          // Deep Ruby-Crimson Iris + Pupil + Pinpoint Catchlight
          const ir = fierce ? 26 : 23;
          ctx.fillStyle = isForm2 ? '#991b1b' : '#7c1418';
          ctx.beginPath(); ctx.arc(ex, ey + 5, ir, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = isForm2 ? '#ef4444' : '#c41f25';
          ctx.beginPath(); ctx.arc(ex, ey + 7, ir * 0.62, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#0c0606';
          if (isForm2 || state === 'attack') {
            ctx.fillRect(ex - 4, ey - 12, 8, 32);
          } else {
            ctx.beginPath(); ctx.arc(ex, ey + 5, 8.5, 0, Math.PI * 2); ctx.fill();
          }
          ctx.fillStyle = '#ffffff';
          ctx.beginPath(); ctx.arc(ex - s * 10, ey - 3, 5.0, 0, Math.PI * 2); ctx.fill();

          // Heavy cold aristocratic dark upper lash line hooding top of iris
          ctx.fillStyle = '#1c0f0a';
          ctx.beginPath();
          if (fierce) {
            ctx.moveTo(ex - s * 78, ey - 8);
            ctx.lineTo(ex + s * 88, ey - 32);
            ctx.lineTo(ex + s * 84, ey - 14);
            ctx.lineTo(ex - s * 72, ey + 4);
          } else {
            ctx.moveTo(ex - s * 76, ey - 8);
            ctx.lineTo(ex + s * 82, ey - 17);
            ctx.lineTo(ex + s * 78, ey + 3);
            ctx.lineTo(ex - s * 68, ey + 3);
          }
          ctx.closePath();
          ctx.fill();

          // Subtle fine lower lid line framing bottom of eye
          ctx.strokeStyle = 'rgba(72, 38, 22, 0.58)';
          ctx.lineWidth = 3.6;
          ctx.beginPath();
          ctx.moveTo(ex - s * 56, ey + 21);
          ctx.lineTo(ex + s * 64, ey + 21);
          ctx.stroke();

          // Controlled crimson emissive glow for UnrealBloomPass
          const eg = ectx.createRadialGradient(ex, ey + 5, 3, ex, ey + 5, isForm2 ? 44 : 32);
          eg.addColorStop(0, '#ff8080');
          eg.addColorStop(0.45, '#ef4444');
          eg.addColorStop(0.85, '#991b1b');
          eg.addColorStop(1, '#000000');
          ectx.fillStyle = eg;
          ectx.beginPath(); ectx.ellipse(ex, ey + 5, isForm2 ? 44 : 34, isForm2 ? 26 : 19, 0, 0, Math.PI * 2); ectx.fill();
        });
        emIntensity = (isForm2 ? 1.55 : 1.25) + (state === 'attack' ? 0.30 : 0);
      }

      // Vertical Crimson Babylonian Face Markings (Form 2!)
      if (isForm2) {
        ctx.fillStyle = '#dc2626';
        ctx.beginPath();
        ctx.moveTo(cx - 10, 128); ctx.lineTo(cx + 10, 128); ctx.lineTo(cx, 192); ctx.closePath();
        ctx.fill();
        [-1, 1].forEach((s) => {
          const ex = cx + s * eyeDx;
          ctx.beginPath();
          ctx.moveTo(ex + s * 10 - 8, 294); ctx.lineTo(ex + s * 10 + 8, 294); ctx.lineTo(ex + s * 16, 396); ctx.closePath();
          ctx.fill();
          ctx.beginPath();
          ctx.moveTo(ex + s * 58 - 6, 290); ctx.lineTo(ex + s * 58 + 6, 290); ctx.lineTo(ex + s * 64, 366); ctx.closePath();
          ctx.fill();
        });
      }

      // Exact slender warm-brown tapered nose bridge harmonized with #e6b993 skin!
      const ng = ctx.createLinearGradient(cx, 304, cx, 362);
      ng.addColorStop(0, 'rgba(112, 64, 36, 0.0)');
      ng.addColorStop(0.55, 'rgba(104, 58, 32, 0.52)');
      ng.addColorStop(1, 'rgba(92, 48, 26, 0.64)');
      ctx.fillStyle = ng;
      ctx.beginPath();
      ctx.moveTo(cx - 3.5, 304); ctx.lineTo(cx + 3.5, 304); ctx.lineTo(cx + 6.5, 360); ctx.lineTo(cx - 5.5, 362); ctx.closePath();
      ctx.fill();

      // Mouth per expression
      if (state === 'attack') {
        this.drawAttackMouth(ctx, cx, 408, 68, 44, false);
      } else if (state === 'hurt') {
        this.drawHurtMouth(ctx, cx, 408, 56);
      } else if (state === 'win' || isForm2) {
        // Arrogant King smirk!
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#240f08';
        ctx.lineWidth = 6.5;
        ctx.beginPath();
        ctx.moveTo(cx - 68, 404);
        ctx.quadraticCurveTo(cx + 6, 410, cx + 82, 382);
        ctx.quadraticCurveTo(cx + 14, 440, cx - 68, 404);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        // Form 1 poised twin-dash aristocratic mouth + subtle lower-lip shadow
        ctx.strokeStyle = '#683b24';
        ctx.lineWidth = 6.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx - 56, 406); ctx.lineTo(cx - 12, 406);
        ctx.moveTo(cx + 12, 406); ctx.lineTo(cx + 56, 406);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(102, 56, 32, 0.68)';
        ctx.lineWidth = 6.8;
        ctx.beginPath();
        ctx.moveTo(cx - 18, 428); ctx.lineTo(cx + 18, 428);
        ctx.stroke();
      }

      return emIntensity;
    });
  }

  // --- 4. SUNG JIN-WOO 512x512 TRANSPARENT 4-EXPRESSION FACE OVERLAY (All 7 ABA Stages!) ---
  // Tiers: 'erank' (Stage 0: steel-blue eyes + white cheek bandage),
  //        'mid' (Stages 1-3: sharp cold dark-steel/ice-blue eyes),
  //        'monarch' (Stages 4-5 & Awakened: 1:1 ABA glowing violet-white Shadow Monarch eyes!),
  //        'helmet' (Stage 6: glowing neon-violet horned knight visor eyes!)
  createJinWooFaceOverlay(tier = 'monarch', state = 'idle') {
    const faceTier = (tier === 'erank' || tier === 'mid' || tier === 'monarch' || tier === 'helmet')
      ? tier
      : (tier ? 'monarch' : 'mid');

    return this.createCurvedFaceOverlay((ctx, ectx) => {
      const cx = 256;
      const eyeDx = 144;
      const ey = 262;

      // === STAGE 6: HORNED SHADOW MONARCH KNIGHT VISOR EYES & ENERGY SEAMS ===
      if (faceTier === 'helmet') {
        // Dark obsidian faceplate backing inside visor slit
        ctx.fillStyle = '#07050c';
        ctx.fillRect(cx - 380, 0, 760, 512);

        // Glowing neon-violet vertical forehead & cheek energy seams matching ABA Shadow Monarch helmet!
        const drawSeam = (g, col, lw) => {
          g.strokeStyle = col;
          g.lineWidth = lw;
          g.lineCap = 'round';
          g.lineJoin = 'round';
          g.beginPath();
          // Central brow-to-nose crown seam
          g.moveTo(cx, 54); g.lineTo(cx, 232);
          g.moveTo(cx - 46, 154); g.lineTo(cx, 204); g.lineTo(cx + 46, 154);
          // Cheekplate angular armor seams
          g.moveTo(cx - 196, 304); g.lineTo(cx - 98, 356); g.lineTo(cx - 64, 444);
          g.moveTo(cx + 196, 304); g.lineTo(cx + 98, 356); g.lineTo(cx + 64, 444);
          g.moveTo(cx - 48, 386); g.lineTo(cx, 412); g.lineTo(cx + 48, 386);
          g.stroke();
        };
        drawSeam(ctx, 'rgba(168, 85, 247, 0.55)', 18);
        drawSeam(ctx, '#e9d5ff', 6);
        drawSeam(ectx, '#a855f7', 14);
        drawSeam(ectx, '#ffffff', 4.5);

        // Slanted glowing neon-violet knight visor eyes reacting dynamically across all 4 states!
        [-1, 1].forEach((s) => {
          const ex = cx + s * 134;
          const vey = ey + 2;
          const drawVisor = (g, col) => {
            g.fillStyle = col;
            g.beginPath();
            if (state === 'hurt') {
              // Flickering jagged pinched visor slits on hit recoil
              g.moveTo(ex - s * 54, vey + 8);
              g.lineTo(ex + s * 64, vey - 10);
              g.lineTo(ex + s * 48, vey + 12);
              g.lineTo(ex - s * 46, vey + 18);
            } else if (state === 'attack') {
              // Blazing widened furious V-visor
              g.moveTo(ex - s * 64, vey + 10);
              g.lineTo(ex + s * 86, vey - 34);
              g.lineTo(ex + s * 68, vey + 22);
              g.lineTo(ex - s * 54, vey + 26);
            } else if (state === 'win') {
              // Narrowed cool triumphant royal visor glow
              g.moveTo(ex - s * 60, vey + 6);
              g.lineTo(ex + s * 78, vey - 22);
              g.lineTo(ex + s * 62, vey + 12);
              g.lineTo(ex - s * 52, vey + 16);
            } else {
              // Iconic ABA Shadow Monarch glowing V-slanted visor eyes
              g.moveTo(ex - s * 62, vey + 8);
              g.lineTo(ex + s * 80, vey - 26);
              g.lineTo(ex + s * 66, vey + 16);
              g.lineTo(ex - s * 52, vey + 20);
            }
            g.closePath();
            g.fill();
          };

          // Outer lavender aura bloom
          const ag = ctx.createRadialGradient(ex + s * 8, vey, 8, ex + s * 8, vey, 96);
          ag.addColorStop(0, 'rgba(245, 208, 254, 0.92)');
          ag.addColorStop(0.45, 'rgba(168, 85, 247, 0.65)');
          ag.addColorStop(1, 'rgba(168, 85, 247, 0)');
          ctx.fillStyle = ag;
          ctx.fillRect(ex - 96, vey - 96, 192, 192);

          drawVisor(ctx, '#f5d0fe');
          const eg = ectx.createRadialGradient(ex + s * 8, vey, 6, ex + s * 8, vey, 82);
          eg.addColorStop(0, '#ffffff');
          eg.addColorStop(0.4, '#e9d5ff');
          eg.addColorStop(0.75, '#a855f7');
          eg.addColorStop(1, '#000000');
          ectx.fillStyle = eg;
          ectx.beginPath(); ectx.ellipse(ex + s * 8, vey, 84, 42, -s * 0.22, 0, Math.PI * 2); ectx.fill();
          drawVisor(ectx, '#ffffff');
        });
        return state === 'hurt' ? 1.15 : (state === 'attack' ? 2.15 : 1.85);
      }

      // === STAGES 0..5 (HUMAN / AWAKENED FACES) ===
      const isERank = faceTier === 'erank';
      const isMid = faceTier === 'mid';
      const isMonarch = faceTier === 'monarch';

      // 1. Subtle dark cast shadow beneath shaggy bangs across forehead & upper eyes
      const bangShadow = ctx.createLinearGradient(0, 76, 0, isERank ? 228 : 258);
      bangShadow.addColorStop(0, isERank ? 'rgba(12, 10, 16, 0.34)' : 'rgba(10, 8, 18, 0.52)');
      bangShadow.addColorStop(0.62, isERank ? 'rgba(16, 12, 22, 0.14)' : 'rgba(16, 12, 26, 0.24)');
      bangShadow.addColorStop(1, 'rgba(16, 12, 26, 0)');
      ctx.fillStyle = bangShadow;
      ctx.fillRect(cx - 380, 76, 760, 182);

      // Pitch-black upper hairline cap hidden cleanly beneath sculpted crown
      ctx.fillStyle = '#08080c';
      ctx.fillRect(cx - 380, 0, 760, 96);

      // 2. Eyebrows (softer earnest brows in E Rank, sharp cold Monarch brows in higher stages)
      ctx.fillStyle = isERank ? '#231a16' : '#2d1c16';
      [-1, 1].forEach((s) => {
        ctx.beginPath();
        if (state === 'hurt') {
          ctx.moveTo(cx + s * 36, 206);
          ctx.lineTo(cx + s * 208, 232);
          ctx.lineTo(cx + s * 206, 244);
          ctx.lineTo(cx + s * 34, 218);
        } else if (state === 'attack') {
          ctx.moveTo(cx + s * 24, 240);
          ctx.lineTo(cx + s * 214, 196);
          ctx.lineTo(cx + s * 218, 211);
          ctx.lineTo(cx + s * 28, 253);
        } else if (state === 'win') {
          const lift = s === 1 ? -12 : 2;
          ctx.moveTo(cx + s * 36, 222 + lift * 0.4);
          ctx.lineTo(cx + s * 210, 202 + lift);
          ctx.lineTo(cx + s * 212, 214 + lift);
          ctx.lineTo(cx + s * 40, 234 + lift * 0.4);
        } else if (isERank) {
          ctx.moveTo(cx + s * 38, 222);
          ctx.lineTo(cx + s * 204, 214);
          ctx.lineTo(cx + s * 206, 224);
          ctx.lineTo(cx + s * 40, 233);
        } else {
          ctx.moveTo(cx + s * 36, 226);
          ctx.lineTo(cx + s * 212, 210);
          ctx.lineTo(cx + s * 216, 222);
          ctx.lineTo(cx + s * 40, 238);
        }
        ctx.closePath();
        ctx.fill();
      });

      // 3. Stage-Accurate Anime Eyes!
      let emIntensity = 0;
      if (state === 'hurt') {
        this.drawHurtWinceEyes(ctx, cx, eyeDx, ey, '#0e0a14', 10);
        if (isMonarch) {
          // Faint violet flicker bleeding between tightly shut lids
          [-1, 1].forEach((s) => {
            const ex = cx + s * eyeDx;
            const eg = ectx.createRadialGradient(ex, ey + 2, 2, ex, ey + 2, 26);
            eg.addColorStop(0, '#c084fc');
            eg.addColorStop(1, '#000000');
            ectx.fillStyle = eg;
            ectx.beginPath(); ectx.ellipse(ex, ey + 2, 24, 9, 0, 0, Math.PI * 2); ectx.fill();
          });
          emIntensity = 0.55;
        }
      } else if (isERank) {
        // STAGE 0 (E Rank): Soft earnest steel-blue anime eyes (NO violet glow yet!)
        [-1, 1].forEach((s) => {
          const ex = cx + s * (eyeDx - 6);
          const openH = state === 'attack' ? 28 : (state === 'win' ? 20 : 24);
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.moveTo(ex - s * 62, ey - 2);
          ctx.lineTo(ex + s * 68, ey - 16);
          ctx.lineTo(ex + s * 58, ey + openH);
          ctx.lineTo(ex - s * 52, ey + openH);
          ctx.closePath();
          ctx.fill();

          // Deep steel-blue anime iris with sky-blue lower glow crescent
          const ig = ctx.createRadialGradient(ex, ey + 8, 3, ex, ey + 4, 28);
          ig.addColorStop(0.0, '#93c5fd');
          ig.addColorStop(0.45, '#3b82f6');
          ig.addColorStop(0.82, '#1d4ed8');
          ig.addColorStop(1.0, '#172554');
          ctx.fillStyle = ig;
          ctx.beginPath(); ctx.arc(ex, ey + 4, 26, 0, Math.PI * 2); ctx.fill();

          // Crisp pupil + twin anime catchlights
          ctx.fillStyle = '#090d16';
          ctx.beginPath(); ctx.arc(ex, ey + 4, 10.5, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath(); ctx.arc(ex - s * 10, ey - 6, 7.5, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(ex + s * 8, ey + 11, 3.8, 0, Math.PI * 2); ctx.fill();

          // Crisp black upper lash line & fine lower lid
          ctx.fillStyle = '#0c0d14';
          ctx.beginPath();
          ctx.moveTo(ex - s * 66, ey - 6);
          ctx.lineTo(ex + s * 74, ey - 22);
          ctx.lineTo(ex + s * 68, ey - 8);
          ctx.lineTo(ex - s * 58, ey + 4);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = 'rgba(42, 32, 28, 0.55)';
          ctx.lineWidth = 3.8;
          ctx.beginPath();
          ctx.moveTo(ex - s * 48, ey + openH + 2);
          ctx.lineTo(ex + s * 54, ey + openH + 1);
          ctx.stroke();
        });
      } else if (isMid) {
        // STAGES 1..3 (Underdog / Necromancer / Ant Killer): Sharp cold dark-steel / icy grey-blue eyes!
        [-1, 1].forEach((s) => {
          const ex = cx + s * eyeDx;
          const openH = state === 'attack' ? 24 : (state === 'win' ? 16 : 20);
          ctx.fillStyle = '#f8fafc';
          ctx.beginPath();
          ctx.moveTo(ex - s * 68, ey + 1);
          ctx.lineTo(ex + s * 76, ey - 16);
          ctx.lineTo(ex + s * 62, ey + openH);
          ctx.lineTo(ex - s * 54, ey + openH);
          ctx.closePath();
          ctx.fill();

          // Cold sharp dark-steel / ice-blue iris
          const ig = ctx.createRadialGradient(ex, ey + 5, 3, ex, ey + 3, 27);
          ig.addColorStop(0.0, '#bae6fd');
          ig.addColorStop(0.42, '#475569');
          ig.addColorStop(0.78, '#1e293b');
          ig.addColorStop(1.0, '#090d16');
          ctx.fillStyle = ig;
          ctx.beginPath(); ctx.arc(ex, ey + 3, 25, 0, Math.PI * 2); ctx.fill();

          ctx.fillStyle = '#05070c';
          ctx.beginPath(); ctx.arc(ex, ey + 3, 10, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath(); ctx.arc(ex - s * 9, ey - 5, 6.2, 0, Math.PI * 2); ctx.fill();

          // Heavy sharp dark upper lash casting cold intense stare
          ctx.fillStyle = '#0a0b10';
          ctx.beginPath();
          ctx.moveTo(ex - s * 74, ey - 3);
          ctx.lineTo(ex + s * 82, ey - 22);
          ctx.lineTo(ex + s * 76, ey - 6);
          ctx.lineTo(ex - s * 66, ey + 7);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = 'rgba(42, 34, 46, 0.58)';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(ex - s * 52, ey + openH + 2);
          ctx.lineTo(ex + s * 58, ey + openH + 1);
          ctx.stroke();
        });
      } else {
        // STAGES 4..5 & AWAKENED (Giant Killer / King): Exact 1:1 ABA Blazing Luminous Violet-White Eyes!
        const boost = state === 'attack';
        [-1, 1].forEach((s) => {
          const ex = cx + s * eyeDx;
          const auraR = boost ? 96 : 82;

          // Radiant lavender-violet aura bleeding softly around eye socket
          const auraG = ctx.createRadialGradient(ex, ey + 2, 8, ex, ey + 2, auraR);
          auraG.addColorStop(0, boost ? 'rgba(243, 232, 255, 0.94)' : 'rgba(233, 213, 255, 0.82)');
          auraG.addColorStop(0.45, boost ? 'rgba(168, 85, 247, 0.68)' : 'rgba(168, 85, 247, 0.52)');
          auraG.addColorStop(1, 'rgba(168, 85, 247, 0)');
          ctx.fillStyle = auraG;
          ctx.fillRect(ex - auraR - 4, ey - auraR, auraR * 2 + 8, auraR * 2 + 8);

          // Narrow sharp luminous sclera
          const openH = state === 'attack' ? 24 : (state === 'win' ? 16 : 20);
          ctx.fillStyle = '#f5f0ff';
          ctx.beginPath();
          ctx.moveTo(ex - s * 70, ey + 2);
          ctx.lineTo(ex + s * 78, ey - 16);
          ctx.lineTo(ex + s * 64, ey + openH);
          ctx.lineTo(ex - s * 56, ey + openH);
          ctx.closePath();
          ctx.fill();

          // Luminous violet-purple iris + intense white-hot pupil core
          const irisG = ctx.createRadialGradient(ex, ey + 3, 4, ex, ey + 3, 30);
          irisG.addColorStop(0.0, '#ffffff');
          irisG.addColorStop(0.38, '#faf5ff');
          irisG.addColorStop(0.64, '#c084fc');
          irisG.addColorStop(0.86, '#9333ea');
          irisG.addColorStop(1.0, 'rgba(107, 33, 168, 0.15)');
          ctx.fillStyle = irisG;
          ctx.beginPath();
          ctx.arc(ex, ey + 3, 30, 0, Math.PI * 2);
          ctx.fill();

          // Crisp horizontal violet-white light flare streak across pupil
          const flareW = boost ? 76 : 60;
          const flareG = ctx.createLinearGradient(ex - flareW, ey + 3, ex + flareW, ey + 3);
          flareG.addColorStop(0, 'rgba(192, 132, 252, 0)');
          flareG.addColorStop(0.28, 'rgba(233, 213, 255, 0.92)');
          flareG.addColorStop(0.5, '#ffffff');
          flareG.addColorStop(0.72, 'rgba(233, 213, 255, 0.92)');
          flareG.addColorStop(1, 'rgba(192, 132, 252, 0)');
          ctx.fillStyle = flareG;
          ctx.fillRect(ex - flareW, ey - 4, flareW * 2, 14);

          // Sharp jet-black upper lash line casting cold menacing shadow
          ctx.fillStyle = '#0e0a14';
          ctx.beginPath();
          ctx.moveTo(ex - s * 76, ey - 2);
          ctx.lineTo(ex + s * 84, ey - 22);
          ctx.lineTo(ex + s * 78, ey - 6);
          ctx.lineTo(ex - s * 68, ey + 8);
          ctx.closePath();
          ctx.fill();

          // Soft lower lid line
          ctx.strokeStyle = 'rgba(72, 46, 86, 0.58)';
          ctx.lineWidth = 4.2;
          ctx.beginPath();
          ctx.moveTo(ex - s * 54, ey + openH + 2);
          ctx.lineTo(ex + s * 60, ey + openH + 1);
          ctx.stroke();

          // Emissive glow map triggering UnrealBloomPass cleanly without overexposure!
          const eg = ectx.createRadialGradient(ex, ey + 3, 5, ex, ey + 3, boost ? 76 : 62);
          eg.addColorStop(0.0, '#ffffff');
          eg.addColorStop(0.28, '#f3e8ff');
          eg.addColorStop(0.56, '#c084fc');
          eg.addColorStop(0.82, '#7c3aed');
          eg.addColorStop(1.0, '#000000');
          ectx.fillStyle = eg;
          ectx.beginPath();
          ectx.ellipse(ex, ey + 3, boost ? 76 : 62, boost ? 34 : 26, 0, 0, Math.PI * 2);
          ectx.fill();
        });
        emIntensity = state === 'attack' ? 1.85 : 1.55;
      }

      // 4. Stage 0 (E Rank): Iconic Crisp White Adhesive Bandage Plaster on Viewer's Right Cheek!
      if (isERank) {
        ctx.save();
        ctx.translate(cx + 154, 336);
        ctx.rotate(-0.14);
        ctx.fillStyle = '#f8fafc';
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 4;
        ctx.fillRect(-52, -22, 104, 44);
        ctx.strokeRect(-52, -22, 104, 44);
        // Inner sterile gauze pad
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(-20, -16, 40, 32);
        ctx.strokeStyle = 'rgba(100, 116, 139, 0.55)';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(-20, -16, 40, 32);
        ctx.restore();
      }

      // 5. Clean thin vertical center nose bridge shadow (1:1 match to close-up reference!)
      const ng = ctx.createLinearGradient(cx, 300, cx, 366);
      ng.addColorStop(0, 'rgba(110, 66, 40, 0.12)');
      ng.addColorStop(0.35, 'rgba(104, 62, 36, 0.72)');
      ng.addColorStop(0.85, 'rgba(96, 56, 32, 0.80)');
      ng.addColorStop(1, 'rgba(96, 56, 32, 0.15)');
      ctx.fillStyle = ng;
      ctx.beginPath();
      ctx.moveTo(cx - 5, 300); ctx.lineTo(cx + 5, 300); ctx.lineTo(cx + 7, 364); ctx.lineTo(cx - 7, 364); ctx.closePath();
      ctx.fill();

      // 6. Expressive Mouths across all 4 states
      if (state === 'attack') {
        this.drawAttackMouth(ctx, cx, 408, 66, isERank ? 44 : 36, !isERank);
      } else if (state === 'hurt') {
        this.drawHurtMouth(ctx, cx, 408, 54);
      } else if (state === 'win') {
        if (isERank) {
          ctx.strokeStyle = '#5a3220';
          ctx.lineWidth = 6.5;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(cx - 48, 402);
          ctx.quadraticCurveTo(cx + 4, 424, cx + 56, 394);
          ctx.stroke();
        } else {
          // Cool Shadow Monarch smirk ("Arise.")
          ctx.strokeStyle = '#3b2114';
          ctx.lineWidth = 6.5;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(cx - 50, 412);
          ctx.quadraticCurveTo(cx + 12, 416, cx + 70, 388);
          ctx.stroke();
        }
      } else {
        ctx.strokeStyle = '#744c34';
        ctx.lineWidth = 6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx - 56, 408);
        ctx.quadraticCurveTo(cx, isERank ? 412 : 400, cx + 56, 408);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(108, 66, 42, 0.72)';
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.moveTo(cx - 20, 428); ctx.lineTo(cx + 20, 428);
        ctx.stroke();
      }

      return emIntensity;
    });
  }

  // --- 5. NARUTO 512x512 TRANSPARENT 4-EXPRESSION FACE OVERLAY (Base / Sage / 4-Tail / 8-Tail / KCM2) ---
  createNarutoFaceOverlay(formIndex = 0, state = 'idle') {
    return this.createCurvedFaceOverlay((ctx, ectx) => {
      const cx = 256;
      const eyeDx = 126;
      const ey = 266;
      const isSage = formIndex === 1;
      const isBeast = formIndex === 2 || formIndex === 3;
      const isKCM2 = formIndex === 4;
      const isGlowing = isSage || isBeast || isKCM2;

      // Eyebrows (blonde in Base/Sage/KCM2, dark crimson in 4-8 Tails)
      ctx.fillStyle = isBeast ? '#450a0a' : (isKCM2 ? '#fef08a' : '#ca8a04');
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 3.5;
      [-1, 1].forEach((s) => {
        ctx.beginPath();
        if (state === 'hurt') {
          ctx.moveTo(cx + s * 30, 214);
          ctx.lineTo(cx + s * 188, 238);
          ctx.lineTo(cx + s * 186, 250);
          ctx.lineTo(cx + s * 28, 228);
        } else if (state === 'attack' || isBeast) {
          ctx.moveTo(cx + s * 22, 242);
          ctx.lineTo(cx + s * 194, 200);
          ctx.lineTo(cx + s * 198, 216);
          ctx.lineTo(cx + s * 26, 256);
        } else if (state === 'win') {
          ctx.moveTo(cx + s * 32, 220);
          ctx.lineTo(cx + s * 192, 198);
          ctx.lineTo(cx + s * 194, 212);
          ctx.lineTo(cx + s * 36, 232);
        } else {
          ctx.moveTo(cx + s * 26, 232);
          ctx.lineTo(cx + s * 192, 208);
          ctx.lineTo(cx + s * 196, 222);
          ctx.lineTo(cx + s * 30, 244);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      });

      // Eyes
      let emIntensity = 0;
      if (state === 'hurt') {
        this.drawHurtWinceEyes(ctx, cx, eyeDx, ey, '#09090b', 10);
      } else {
        [-1, 1].forEach((s) => {
          const ex = cx + s * eyeDx;

          // Sage Mode iconic orange-red pigmentation around eyes!
          if (isSage || isKCM2) {
            ctx.fillStyle = isKCM2 ? 'rgba(249, 115, 22, 0.72)' : 'rgba(234, 88, 12, 0.85)';
            ctx.beginPath();
            ctx.moveTo(ex - s * 68, ey - 18);
            ctx.lineTo(ex + s * 86, ey - 32);
            ctx.lineTo(ex + s * 78, ey + 28);
            ctx.lineTo(ex - s * 60, ey + 24);
            ctx.closePath();
            ctx.fill();
          }

          // Sclera
          ctx.fillStyle = isBeast ? '#fef08a' : '#ffffff';
          ctx.beginPath();
          ctx.moveTo(ex - s * 56, ey - 10);
          ctx.lineTo(ex + s * 66, ey - 22);
          ctx.lineTo(ex + s * 56, ey + 24);
          ctx.lineTo(ex - s * 50, ey + 22);
          ctx.closePath();
          ctx.fill();

          ctx.strokeStyle = '#09090b';
          ctx.lineWidth = 9;
          ctx.beginPath();
          ctx.moveTo(ex - s * 60, ey - 10);
          ctx.lineTo(ex + s * 70, ey - 24);
          ctx.stroke();
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(ex - s * 50, ey + 22);
          ctx.lineTo(ex + s * 56, ey + 24);
          ctx.stroke();

          // Iris & Pupils per form
          const irisCol = isBeast ? '#dc2626' : (isSage || isKCM2 ? '#f59e0b' : '#0284c7');
          const brightCol = isBeast ? '#fca5a5' : (isSage || isKCM2 ? '#fef08a' : '#38bdf8');
          ctx.fillStyle = irisCol;
          ctx.beginPath(); ctx.arc(ex, ey + 2, 24, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = brightCol;
          ctx.beginPath(); ctx.arc(ex, ey + 5, 14, 0, Math.PI * 2); ctx.fill();

          ctx.fillStyle = '#09090b';
          if (isKCM2) {
            // Iconic Kurama + Sage Cross-Slit Pupil!
            ctx.fillRect(ex - 16, ey - 2, 32, 7);
            ctx.fillRect(ex - 3.5, ey - 15, 7, 34);
          } else if (isSage) {
            // Iconic Horizontal Toad-Sage Bar Pupil!
            ctx.fillRect(ex - 16, ey - 2, 32, 8);
          } else if (isBeast) {
            // Fierce Vertical Fox Slit Pupil!
            ctx.fillRect(ex - 4, ey - 17, 8, 38);
          } else {
            ctx.beginPath(); ctx.arc(ex, ey + 2, 9, 0, Math.PI * 2); ctx.fill();
          }

          ctx.fillStyle = '#ffffff';
          ctx.beginPath(); ctx.arc(ex - s * 10, ey - 8, 5.5, 0, Math.PI * 2); ctx.fill();

          if (isGlowing) {
            const eg = ectx.createRadialGradient(ex, ey + 2, 4, ex, ey + 2, 36);
            eg.addColorStop(0, brightCol);
            eg.addColorStop(0.55, irisCol);
            eg.addColorStop(1, '#000000');
            ectx.fillStyle = eg;
            ectx.beginPath(); ectx.arc(ex, ey + 2, 36, 0, Math.PI * 2); ectx.fill();
          }
        });
        if (isGlowing) {
          emIntensity = isKCM2 ? 1.65 : (isBeast ? 1.50 : 1.35);
          if (state === 'attack') emIntensity += 0.25;
        }
      }

      // Signature 3 Fox Whiskers on EACH cheek!
      ctx.strokeStyle = isBeast ? '#270909' : '#4a2b16';
      ctx.lineWidth = isBeast ? 8.5 : 6.5;
      ctx.lineCap = 'round';
      [-1, 1].forEach((s) => {
        for (let w = 0; w < 3; w++) {
          const wy = 314 + w * 22;
          ctx.beginPath();
          ctx.moveTo(cx + s * 136, wy);
          ctx.lineTo(cx + s * 246, wy - 8 + w * 6);
          ctx.stroke();
        }
      });

      // Nose
      ctx.strokeStyle = '#5c3118';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(cx, 302);
      ctx.lineTo(cx - 8, 330);
      ctx.stroke();

      // Mouth per expression
      if (state === 'attack') {
        this.drawAttackMouth(ctx, cx, 396, 74, 48, false);
      } else if (state === 'hurt') {
        this.drawHurtMouth(ctx, cx, 396, 58);
      } else if (state === 'win') {
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#180d07';
        ctx.lineWidth = 6.5;
        ctx.beginPath();
        ctx.moveTo(cx - 82, 374);
        ctx.quadraticCurveTo(cx, 390, cx + 82, 374);
        ctx.quadraticCurveTo(cx, 434, cx - 82, 374);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (isBeast) {
        this.drawAttackMouth(ctx, cx, 394, 72, 38, true);
      } else {
        ctx.strokeStyle = '#180d07';
        ctx.lineWidth = 7;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx - 56, 388);
        ctx.quadraticCurveTo(cx + 4, 408, cx + 68, 376);
        ctx.stroke();
      }

      return emIntensity;
    });
  }

  // --- 6. SABER (ARTORIA PENDRAGON) 512x512 TRANSPARENT 4-EXPRESSION FACE OVERLAY ---
  createSaberFaceOverlay(awakened = false, state = 'idle') {
    return this.createCurvedFaceOverlay((ctx, ectx) => {
      const cx = 256;
      const eyeDx = 126;
      const ey = 264;

      // Delicate golden-blonde eyebrows
      ctx.strokeStyle = '#b48216';
      ctx.lineWidth = 8;
      ctx.lineCap = 'round';
      [-1, 1].forEach((s) => {
        ctx.beginPath();
        if (state === 'hurt') {
          ctx.moveTo(cx + s * 36, 206);
          ctx.lineTo(cx + s * 184, 228);
        } else if (state === 'attack') {
          ctx.moveTo(cx + s * 28, 232);
          ctx.lineTo(cx + s * 188, 198);
        } else if (state === 'win') {
          ctx.moveTo(cx + s * 38, 214);
          ctx.quadraticCurveTo(cx + s * 116, 194, cx + s * 186, 210);
        } else {
          ctx.moveTo(cx + s * 36, 222);
          ctx.quadraticCurveTo(cx + s * 116, 204, cx + s * 186, 216);
        }
        ctx.stroke();
      });

      // Noble Emerald-Green Anime Eyes
      let emIntensity = 0;
      if (state === 'hurt') {
        this.drawHurtWinceEyes(ctx, cx, eyeDx, ey, '#1c1917', 9.5);
      } else {
        [-1, 1].forEach((s) => {
          const ex = cx + s * eyeDx;
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.ellipse(ex, ey, 54, state === 'win' ? 36 : 42, 0, 0, Math.PI * 2);
          ctx.fill();

          // Emerald iris gradient
          const ig = ctx.createRadialGradient(ex, ey + 6, 4, ex, ey + 2, 32);
          ig.addColorStop(0.0, '#6ee7b7');
          ig.addColorStop(0.45, '#10b981');
          ig.addColorStop(0.85, '#047857');
          ig.addColorStop(1.0, '#064e3b');
          ctx.fillStyle = ig;
          ctx.beginPath(); ctx.arc(ex, ey + 2, 30, 0, Math.PI * 2); ctx.fill();

          // Pupil + anime twin catchlights
          ctx.fillStyle = '#052e16';
          ctx.beginPath(); ctx.arc(ex, ey + 2, 11, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath(); ctx.arc(ex - s * 12, ey - 10, 8, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(ex + s * 10, ey + 12, 4.2, 0, Math.PI * 2); ctx.fill();

          // Graceful dark upper lash arch
          ctx.strokeStyle = '#18181b';
          ctx.lineWidth = 10;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(ex - s * 56, ey - 4);
          ctx.quadraticCurveTo(ex, ey - 44, ex + s * 62, ey - 14);
          ctx.stroke();
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.moveTo(ex - s * 42, ey + 34);
          ctx.quadraticCurveTo(ex, ey + 42, ex + s * 46, ey + 32);
          ctx.stroke();

          if (awakened || state === 'attack') {
            const eg = ectx.createRadialGradient(ex, ey + 2, 4, ex, ey + 2, 34);
            eg.addColorStop(0, '#a7f3d0');
            eg.addColorStop(0.6, '#10b981');
            eg.addColorStop(1, '#000000');
            ectx.fillStyle = eg;
            ectx.beginPath(); ectx.arc(ex, ey + 2, 34, 0, Math.PI * 2); ectx.fill();
          }
        });
        if (awakened || state === 'attack') {
          emIntensity = awakened ? 1.35 : 1.20;
        }
      }

      // Delicate anime nose dot/shadow
      ctx.fillStyle = '#a16244';
      ctx.beginPath(); ctx.arc(cx, 330, 4.2, 0, Math.PI * 2); ctx.fill();

      // Mouth per expression
      if (state === 'attack') {
        this.drawAttackMouth(ctx, cx, 396, 60, 42, false);
      } else if (state === 'hurt') {
        this.drawHurtMouth(ctx, cx, 396, 48);
      } else if (state === 'win') {
        ctx.strokeStyle = '#7c2d12';
        ctx.lineWidth = 6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx - 46, 386);
        ctx.quadraticCurveTo(cx, 408, cx + 52, 380);
        ctx.stroke();
      } else {
        ctx.strokeStyle = '#7c2d12';
        ctx.lineWidth = 5.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx - 38, 392);
        ctx.quadraticCurveTo(cx, 396, cx + 38, 392);
        ctx.stroke();
      }

      return emIntensity;
    });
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
    return this.setSRGB(new THREE.CanvasTexture(c));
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

    return this.setSRGB(new THREE.CanvasTexture(canvas));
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
    hips.position.y = 1.06;
    rigRoot.add(hips);

    const torso = new THREE.Group();
    hips.add(torso);

    const headGroup = new THREE.Group();
    headGroup.position.set(0, 1.06, 0);
    torso.add(headGroup);

    const leftArm = new THREE.Group();
    leftArm.position.set(-0.78, 1.04, 0);
    torso.add(leftArm);

    const rightArm = new THREE.Group();
    rightArm.position.set(0.78, 1.04, 0);
    torso.add(rightArm);

    const leftLeg = new THREE.Group();
    leftLeg.position.set(-0.26, 0.0, 0);
    hips.add(leftLeg);

    const rightLeg = new THREE.Group();
    rightLeg.position.set(0.26, 0.0, 0);
    hips.add(rightLeg);

    const extra = {
      hairMeshes: [],
      chestMeshes: [],
      armMeshes: [],
      legMeshes: [],
      r6HeadMesh: null,
      r6FaceMesh: null,
      faceDecalMesh: null,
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

    // STANDARDIZED FLUSH ROBLOX R6 PROPORTIONS FOR ALL 6 FIGHTERS
    // Torso: 2:2:1 (1.04 x 1.06 x 0.52) | Limbs: 1:2:1 (0.52 x 1.06 x 0.52) | Head: R6 domed cylinder (r=0.36, h=0.60)
    rigRoot.scale.setScalar(charId === 'gilgamesh' ? 0.93 : 0.92);

    if (charId === 'goku') {
      this.dressGokuR6ASTD(torso, headGroup, leftArm, rightArm, leftLeg, rightLeg, extra);
    } else if (charId === 'luffy') {
      this.dressLuffyR6(torso, headGroup, leftArm, rightArm, leftLeg, rightLeg, extra);
    } else if (charId === 'gilgamesh') {
      this.dressGilgameshR6(torso, headGroup, leftArm, rightArm, leftLeg, rightLeg, extra);
    } else if (charId === 'jinwoo') {
      this.dressJinWooR6(torso, headGroup, leftArm, rightArm, leftLeg, rightLeg, extra);
    } else if (charId === 'naruto') {
      this.dressNarutoR6(torso, headGroup, leftArm, rightArm, leftLeg, rightLeg, extra);
    } else {
      this.dressSaberR6(torso, headGroup, leftArm, rightArm, leftLeg, rightLeg, extra);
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
        depthWrite: false,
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
        depthWrite: false,
        side: THREE.DoubleSide
      })
    );
    auraShell.position.y = 1.55;
    auraShell.visible = false;
    root.add(auraShell);

    // Block / Guard Shield
    const guardShield = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1.62, 1),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(cfg.accentColor),
        transparent: true,
        opacity: 0,
        depthWrite: false,
        wireframe: true
      })
    );
    guardShield.position.y = 1.45;
    guardShield.visible = false;
    root.add(guardShield);
    extra.guardShield = guardShield;

    // Gilgamesh Immortal / One-Shot Divine Aura Dome (HP <= 30%!)
    const immortalDome = new THREE.Mesh(
      new THREE.SphereGeometry(1.92, 18, 14),
      new THREE.MeshBasicMaterial({
        color: 0xfacc15,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        wireframe: true
      })
    );
    immortalDome.position.y = 1.5;
    immortalDome.visible = false;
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
      faceState: 'idle',
      _faceCacheKey: '',
      _hitFlashing: false,
      _savedHitFlashMats: [],
      parts: { hips, torso, headGroup, leftArm, rightArm, leftLeg, rightLeg },
      extra,
      auraShell,
      groundRing,
      awakened: false
    };

    visual.setFaceExpression = (state) => this.setFaceExpression(visual, state);
    visual.setHitFlash = (active) => this.setHitFlash(visual, active);
    this.setFaceExpression(visual, 'idle');
    if (charId === 'gilgamesh') {
      if (!this.gilFaceImagesReady) this.liveGilgameshVisuals.add(visual);
      this.loadGilgameshFaceImages();
    }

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

    return this.setSRGB(new THREE.CanvasTexture(c));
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
      const tex = this.setSRGB(new THREE.CanvasTexture(c));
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

    const tex = this.setSRGB(new THREE.CanvasTexture(c));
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

    const tex = this.setSRGB(new THREE.CanvasTexture(c));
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

    // 1. STANDARDIZED ROBLOX R6 SMOOTH DOMED HEAD + CURVED-PLANE FACE DECAL (+Z, ZERO Z-FIGHTING!)
    this.buildR6Head(head, skinMat, skinMat, extra);

    // 2. TRUE FLUSH ROBLOX R6 TORSO (2:2:1 — 1.04 x 1.06 x 0.52) WITH CRISP INK OUTLINE!
    const torsoMesh = new THREE.Mesh(
      new THREE.BoxGeometry(1.04, 1.06, 0.52),
      this.createGokuASTDTorsoMaterials(false)
    );
    torsoMesh.position.y = 0.53;
    torsoMesh.castShadow = true;
    this.addInkOutline(torsoMesh, 1.035);
    torso.add(torsoMesh);
    extra.r6TorsoMesh = torsoMesh;

    // 3. TRUE FLUSH ROBLOX R6 ARMS (1:2:1 — 0.52 x 1.06 x 0.52) — SITTING FLUSH AGAINST TORSO SIDES!
    const armMat = this.createGokuASTDArmMaterial(false);
    [lArm, rArm].forEach((arm) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.52, 1.06, 0.52), armMat);
      m.position.y = -0.51;
      m.castShadow = true;
      this.addInkOutline(m, 1.04);
      arm.add(m);
      extra.armMeshes.push(m);
    });

    // 4. TRUE FLUSH ROBLOX R6 LEGS (1:2:1 — 0.52 x 1.06 x 0.52) — SITTING FLUSH UNDER TORSO & TOGETHER!
    const legMat = this.createGokuASTDLegMaterial(false);
    [lLeg, rLeg].forEach((leg) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.52, 1.06, 0.52), legMat);
      m.position.y = -0.53;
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
    const targetMat = new THREE.MeshToonMaterial({ map: this.setSRGB(new THREE.CanvasTexture(tc)), gradientMap: this.toonGradient });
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
      new THREE.MeshToonMaterial({ map: this.setSRGB(new THREE.CanvasTexture(hc)), gradientMap: this.toonGradient })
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
      new THREE.MeshBasicMaterial({ color: 0x4ade80, transparent: true, opacity: 0.65, depthWrite: false, side: THREE.DoubleSide })
    );
    groundRing.rotation.x = -Math.PI / 2;
    groundRing.position.y = 0.06;
    root.add(groundRing);

    const auraShell = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.1, 4), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
    auraShell.visible = false;
    root.add(auraShell);

    const empty = new THREE.Group();
    const dummyVisual = {
      charId: 'dummy',
      root,
      rigRoot,
      glbRoot: null,
      glbMixer: null,
      hasGLB: false,
      usingGLB: false,
      formIndex: 0,
      faceState: 'idle',
      _faceCacheKey: '',
      _hitFlashing: false,
      _savedHitFlashMats: [],
      parts: { hips, torso, headGroup: empty, leftArm: empty, rightArm: empty, leftLeg: empty, rightLeg: empty },
      extra: { hairMeshes: [], chestMeshes: [], armMeshes: [], legMeshes: [], kuramaTails: [], babylonPortals: [], luffyGear3Fists: [], guardShield: null, immortalDome: null },
      auraShell,
      groundRing,
      awakened: false
    };
    dummyVisual.setFaceExpression = (state) => this.setFaceExpression(dummyVisual, state);
    dummyVisual.setHitFlash = (active) => this.setHitFlash(dummyVisual, active);
    return dummyVisual;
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

    return this.setSRGB(new THREE.CanvasTexture(c));
  }

  createLuffyTorsoMaterials(formIndex) {
    const makePanel = (drawFn) => {
      const c = document.createElement('canvas');
      c.width = 512; c.height = 512;
      const ctx = c.getContext('2d');
      drawFn(ctx);
      const tex = this.setSRGB(new THREE.CanvasTexture(c));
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

    const tex = this.setSRGB(new THREE.CanvasTexture(c));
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
    const tex = this.setSRGB(new THREE.CanvasTexture(c));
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

    // 1. Standardized Flush Roblox R6 Domed Head + Curved-Plane Luffy Face Decal
    this.buildR6Head(head, skinMat, skinMat, extra);

    // 2. Flush Roblox R6 Torso (2:2:1 — 1.04 x 1.06 x 0.52)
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

    // 4. Flush Roblox R6 Arms (1:2:1 — 0.52 x 1.06 x 0.52) + Hidden Gear 3 Giant Glossy Haki Fists!
    const armMat = this.createLuffyArmMaterial(0);
    const giantHakiMat = new THREE.MeshStandardMaterial({ color: 0x18181b, emissive: 0x991b1b, emissiveIntensity: 0.45, metalness: 0.55, roughness: 0.2 });
    [lArm, rArm].forEach((arm) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.52, 1.06, 0.52), armMat);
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

    // 5. Flush Roblox R6 Legs (1:2:1 — 0.52 x 1.06 x 0.52)
    const legMat = this.createLuffyLegMaterial(0);
    [lLeg, rLeg].forEach((leg) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.52, 1.06, 0.52), legMat);
      m.position.y = -0.53;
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

  // =========================================================================
  // 3. NARUTO UZUMAKI — HIGH-GRADE FLUSH ROBLOX R6
  //    Base Shippuden -> Sage Mode -> 4-Tails V2 -> 8-Tails Skeleton -> Kurama KCM2!
  // =========================================================================
  createNarutoR6Materials(formIndex = 0) {
    const mk = (drawFn, emissiveHex = 0x000000, emInt = 0) => {
      const c = document.createElement('canvas');
      c.width = 512; c.height = 512;
      const ctx = c.getContext('2d');
      drawFn(ctx);
      const tex = this.setSRGB(new THREE.CanvasTexture(c));
      if (emInt > 0) {
        return new THREE.MeshStandardMaterial({
          map: tex,
          emissive: new THREE.Color(emissiveHex),
          emissiveMap: tex,
          emissiveIntensity: emInt,
          roughness: 0.45,
          metalness: 0.05
        });
      }
      return new THREE.MeshToonMaterial({ map: tex, gradientMap: this.toonGradient });
    };

    if (formIndex === 2) {
      // 4-TAILS VERSION 2: Bubbling Dark Blood-Crimson Chakra Cloak
      const darkBlood = mk((ctx) => {
        const g = ctx.createLinearGradient(0, 0, 512, 512);
        g.addColorStop(0, '#3b0707'); g.addColorStop(0.5, '#7f1d1d'); g.addColorStop(1, '#2a0505');
        ctx.fillStyle = g; ctx.fillRect(0, 0, 512, 512);
        ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 10;
        for (let y = 40; y < 480; y += 76) {
          ctx.beginPath(); ctx.moveTo(0, y); ctx.quadraticCurveTo(256, y - 34, 512, y); ctx.stroke();
        }
        ctx.strokeStyle = '#09090b'; ctx.lineWidth = 14; ctx.strokeRect(6, 6, 500, 500);
      }, 0xb91c1c, 0.85);
      return { torsoMats: [darkBlood, darkBlood, darkBlood, darkBlood, darkBlood, darkBlood], armMat: darkBlood, legMat: darkBlood };
    }

    if (formIndex === 3) {
      // 8-TAILS: Exposed Crimson-Orange Beast Muscle
      const muscleRed = mk((ctx) => {
        ctx.fillStyle = '#991b1b'; ctx.fillRect(0, 0, 512, 512);
        ctx.strokeStyle = '#fb923c'; ctx.lineWidth = 12;
        for (let i = 0; i < 8; i++) {
          ctx.beginPath(); ctx.moveTo(0, i * 68); ctx.quadraticCurveTo(256, i * 68 + 38, 512, i * 68); ctx.stroke();
        }
        ctx.strokeStyle = '#450a0a'; ctx.lineWidth = 14; ctx.strokeRect(6, 6, 500, 500);
      }, 0xea580c, 0.90);
      return { torsoMats: [muscleRed, muscleRed, muscleRed, muscleRed, muscleRed, muscleRed], armMat: muscleRed, legMat: muscleRed };
    }

    if (formIndex === 4) {
      // KURAMA LINK MODE (KCM2): Radiant Golden Chakra Cloak + Black Six-Magatama Seal Collar!
      const kcmFront = mk((ctx) => {
        const g = ctx.createLinearGradient(0, 0, 512, 512);
        g.addColorStop(0, '#fef08a'); g.addColorStop(0.5, '#facc15'); g.addColorStop(1, '#f97316');
        ctx.fillStyle = g; ctx.fillRect(0, 0, 512, 512);
        // Iconic black KCM2 collar & 6 magatama seal beads + center seal spiral!
        ctx.strokeStyle = '#09090b'; ctx.lineWidth = 14;
        ctx.beginPath(); ctx.arc(256, 36, 130, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
        ctx.fillStyle = '#09090b';
        for (let m = 0; m < 6; m++) {
          const a = 0.22 * Math.PI + (m / 5) * 0.56 * Math.PI;
          ctx.beginPath(); ctx.arc(256 + Math.cos(a) * 130, 36 + Math.sin(a) * 130, 14, 0, Math.PI * 2); ctx.fill();
        }
        // Center jacket split & stomach seal swirl
        ctx.lineWidth = 12;
        ctx.beginPath(); ctx.moveTo(256, 166); ctx.lineTo(256, 500); ctx.stroke();
        ctx.beginPath(); ctx.arc(256, 315, 42, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = '#09090b'; ctx.lineWidth = 14; ctx.strokeRect(6, 6, 500, 500);
      }, 0xf97316, 1.05);
      const kcmBack = mk((ctx) => {
        ctx.fillStyle = '#facc15'; ctx.fillRect(0, 0, 512, 512);
        ctx.strokeStyle = '#09090b'; ctx.lineWidth = 16;
        ctx.beginPath(); ctx.arc(256, 220, 82, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.arc(256, 220, 44, 0, Math.PI * 1.6); ctx.stroke();
        ctx.strokeRect(6, 6, 500, 500);
      }, 0xf97316, 1.05);
      const kcmLimb = mk((ctx) => {
        ctx.fillStyle = '#fde047'; ctx.fillRect(0, 0, 512, 512);
        ctx.strokeStyle = '#09090b'; ctx.lineWidth = 14;
        ctx.beginPath(); ctx.moveTo(0, 180); ctx.lineTo(512, 210); ctx.moveTo(0, 340); ctx.lineTo(512, 310); ctx.stroke();
        ctx.strokeRect(6, 6, 500, 500);
      }, 0xf97316, 1.0);
      return { torsoMats: [kcmLimb, kcmLimb, kcmLimb, kcmLimb, kcmFront, kcmBack], armMat: kcmLimb, legMat: kcmLimb };
    }

    // BASE & SAGE MODE: Iconic Naruto Shippuden Black-and-Orange Tracksuit Jacket + Uzumaki Back Crest!
    const front = mk((ctx) => {
      ctx.fillStyle = '#f97316'; ctx.fillRect(0, 0, 512, 512);
      // Black upper chest & shoulders
      ctx.fillStyle = '#18181b'; ctx.fillRect(0, 0, 512, 220);
      // White high collar & center zipper
      ctx.fillStyle = '#f8fafc'; ctx.fillRect(242, 0, 28, 496);
      ctx.fillStyle = '#18181b'; ctx.fillRect(253, 0, 6, 496);
      // Black hem trim at bottom
      ctx.fillStyle = '#18181b'; ctx.fillRect(0, 446, 512, 66);
      ctx.strokeStyle = '#09090b'; ctx.lineWidth = 10; ctx.strokeRect(6, 6, 500, 500);
    });
    const back = mk((ctx) => {
      ctx.fillStyle = '#f97316'; ctx.fillRect(0, 0, 512, 512);
      ctx.fillStyle = '#18181b'; ctx.fillRect(0, 0, 512, 185);
      // Iconic Red Uzumaki Swirl Crest on Back!
      ctx.fillStyle = '#dc2626';
      ctx.beginPath(); ctx.arc(256, 260, 82, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 12;
      ctx.beginPath(); ctx.arc(256, 260, 50, 0, Math.PI * 1.65); ctx.stroke();
      ctx.beginPath(); ctx.arc(256, 260, 22, 0, Math.PI * 1.5); ctx.stroke();
      ctx.fillStyle = '#18181b'; ctx.fillRect(0, 446, 512, 66);
      ctx.strokeStyle = '#09090b'; ctx.lineWidth = 10; ctx.strokeRect(6, 6, 500, 500);
    });
    const armMat = mk((ctx) => {
      ctx.fillStyle = '#18181b'; ctx.fillRect(0, 0, 512, 195);
      ctx.fillStyle = '#f97316'; ctx.fillRect(0, 195, 512, 195);
      ctx.fillStyle = '#18181b'; ctx.fillRect(0, 355, 512, 40);
      ctx.fillStyle = '#f4caa2'; ctx.fillRect(0, 395, 512, 117);
      // Red Uzumaki shoulder spiral patch
      ctx.fillStyle = '#dc2626'; ctx.beginPath(); ctx.arc(256, 98, 42, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#09090b'; ctx.lineWidth = 10; ctx.strokeRect(6, 6, 500, 500);
    });
    const legMat = mk((ctx) => {
      ctx.fillStyle = '#f97316'; ctx.fillRect(0, 0, 512, 370);
      // White shinobi thigh bandage wrap + black kunai holster strap
      ctx.fillStyle = '#f8fafc'; ctx.fillRect(0, 110, 512, 72);
      ctx.fillStyle = '#18181b'; ctx.fillRect(0, 132, 512, 28);
      // Black shinobi sandals + exposed skin toes
      ctx.fillStyle = '#18181b'; ctx.fillRect(0, 370, 512, 142);
      ctx.fillStyle = '#f4caa2'; ctx.fillRect(140, 446, 232, 58);
      ctx.strokeStyle = '#09090b'; ctx.lineWidth = 10; ctx.strokeRect(6, 6, 500, 500);
    });
    const sideMat = new THREE.MeshToonMaterial({ color: 0xf97316, gradientMap: this.toonGradient });
    const topMat = new THREE.MeshToonMaterial({ color: 0x18181b, gradientMap: this.toonGradient });
    return { torsoMats: [sideMat, sideMat, topMat, topMat, front, back], armMat, legMat };
  }

  dressNarutoR6(torso, head, lArm, rArm, lLeg, rLeg, extra) {
    const skinMat = new THREE.MeshToonMaterial({ color: 0xf4caa2, gradientMap: this.toonGradient });
    const navyMat = new THREE.MeshToonMaterial({ color: 0x1e3a8a, gradientMap: this.toonGradient });
    const metalMat = new THREE.MeshStandardMaterial({ color: 0xd4d4d8, metalness: 0.85, roughness: 0.22 });
    const blondeMat = new THREE.MeshToonMaterial({ color: 0xfacc15, gradientMap: this.toonGradient });
    const mats = this.createNarutoR6Materials(0);

    // 1. Standardized Flush Roblox R6 Domed Head + Curved-Plane Naruto Face Decal (Whiskers + Dynamic Eyes!)
    this.buildR6Head(head, skinMat, blondeMat, extra);

    // 2. Iconic Konoha Forehead Protector Headband (r=0.388 > 0.375 face decal -> ZERO Z-fighting!)
    const headband = new THREE.Mesh(
      new THREE.CylinderGeometry(0.388, 0.388, 0.13, 24, 1, true),
      navyMat
    );
    headband.position.y = 0.50;
    head.add(headband);
    const metalPlate = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.11, 0.05), metalMat);
    metalPlate.position.set(0, 0.50, 0.382);
    this.addInkOutline(metalPlate, 1.05);
    head.add(metalPlate);

    // 3. Sculpted Spiky Golden-Blonde Anime Hair (Curved Hair Locks!)
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.385, 18, 12), blondeMat);
    cap.position.set(0, 0.57, -0.02);
    cap.scale.set(1.06, 0.78, 1.06);
    this.addInkOutline(cap, 1.05);
    head.add(cap);
    extra.hairMeshes.push(cap);
    extra.narutoHairMat = blondeMat;

    const narutoLocks = [
      [0.0, 0.72, -0.02, -0.10, 0, 0.02, 0.68, 0.18, -0.22],
      [0.20, 0.66, -0.02, -0.06, 0, -0.45, 0.66, 0.17, -0.20],
      [-0.20, 0.66, -0.02, -0.06, 0, 0.45, 0.66, 0.17, -0.20],
      [0.32, 0.54, -0.04, 0.0, 0, -0.88, 0.58, 0.15, -0.16],
      [-0.32, 0.54, -0.04, 0.0, 0, 0.88, 0.58, 0.15, -0.16],
      [0.0, 0.62, -0.22, -0.58, 0, 0.0, 0.64, 0.19, -0.22],
      [0.22, 0.56, -0.20, -0.55, 0, -0.38, 0.58, 0.16, -0.18],
      [-0.22, 0.56, -0.20, -0.55, 0, 0.38, 0.58, 0.16, -0.18],
      // Iconic cheek-framing blonde bangs below headband!
      [0.28, 0.48, 0.24, 2.55, 0, -0.35, 0.36, 0.095, 0.12],
      [-0.28, 0.48, 0.24, 2.55, 0, 0.35, 0.36, 0.095, 0.12],
      [0.14, 0.58, 0.28, 2.52, 0, -0.18, 0.30, 0.09, 0.10],
      [-0.14, 0.58, 0.28, 2.52, 0, 0.18, 0.30, 0.09, 0.10]
    ];
    narutoLocks.forEach(([x, y, z, rx, ry, rz, len, w, curve]) => {
      const l = this.createCurvedHairLock(len, w, curve, blondeMat, true);
      l.position.set(x, y, z);
      l.rotation.set(rx, ry, rz);
      head.add(l);
      extra.hairMeshes.push(l);
    });

    // 4. Flush Roblox R6 Torso (2:2:1 — 1.04 x 1.06 x 0.52)
    const torsoMesh = new THREE.Mesh(new THREE.BoxGeometry(1.04, 1.06, 0.52), mats.torsoMats);
    torsoMesh.position.y = 0.53;
    torsoMesh.castShadow = true;
    this.addInkOutline(torsoMesh, 1.035);
    torso.add(torsoMesh);
    extra.r6TorsoMesh = torsoMesh;
    extra.chestMeshes.push(torsoMesh);

    // 5. Flush Roblox R6 Arms (1:2:1 — 0.52 x 1.06 x 0.52)
    [lArm, rArm].forEach((arm) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.52, 1.06, 0.52), mats.armMat);
      m.position.y = -0.51;
      m.castShadow = true;
      this.addInkOutline(m, 1.04);
      arm.add(m);
      extra.armMeshes.push(m);
    });

    // 6. Flush Roblox R6 Legs (1:2:1 — 0.52 x 1.06 x 0.52)
    [lLeg, rLeg].forEach((leg) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.52, 1.06, 0.52), mats.legMat);
      m.position.y = -0.53;
      m.castShadow = true;
      this.addInkOutline(m, 1.04);
      leg.add(m);
      extra.legMeshes.push(m);
    });

    // 7. 9 Articulated Fox Tails (4 in 4-Tail, 8 in 8-Tail, 9 in KCM2!)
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

    // 8. SAGE MODE (Tiên Nhân Thuật): Red-Black Flame Cloak + Giant Summoning Scroll on Back!
    const sageGroup = new THREE.Group();
    const sageCape = new THREE.Mesh(
      new THREE.BoxGeometry(1.18, 1.32, 0.12),
      new THREE.MeshToonMaterial({ color: 0xdc2626, gradientMap: this.toonGradient })
    );
    sageCape.position.set(0, 0.16, -0.32);
    sageCape.rotation.x = 0.14;
    this.addInkOutline(sageCape, 1.035);
    const scrollCyl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.18, 1.38, 10),
      new THREE.MeshToonMaterial({ color: 0x991b1b, gradientMap: this.toonGradient })
    );
    scrollCyl.rotation.z = Math.PI / 2;
    scrollCyl.position.set(0, 0.56, -0.44);
    const scrollCapL = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.12, 10), new THREE.MeshToonMaterial({ color: 0xfef3c7 }));
    scrollCapL.rotation.z = Math.PI / 2;
    scrollCapL.position.set(-0.70, 0.56, -0.44);
    const scrollCapR = scrollCapL.clone();
    scrollCapR.position.x = 0.70;
    sageGroup.add(sageCape, scrollCyl, scrollCapL, scrollCapR);
    sageGroup.visible = false;
    torso.add(sageGroup);
    extra.sageCloak = sageGroup;

    // 9. 8-TAILS TRANSFORMATION: Exposed White Fox Ribcage + Fox Skull Mask!
    const skelGroup = new THREE.Group();
    const boneMat = new THREE.MeshToonMaterial({ color: 0xf8fafc, gradientMap: this.toonGradient });
    for (let r = 0; r < 3; r++) {
      const rib = new THREE.Mesh(new THREE.TorusGeometry(0.60, 0.06, 6, 14, Math.PI * 1.3), boneMat);
      rib.position.set(0, 0.34 + r * 0.26, 0.04);
      rib.rotation.x = Math.PI / 2;
      rib.rotation.z = -Math.PI * 0.15;
      skelGroup.add(rib);
    }
    const skullSnout = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.68, 5), boneMat);
    skullSnout.rotation.x = Math.PI / 2;
    skullSnout.position.set(0, 1.36, 0.44);
    skelGroup.add(skullSnout);
    skelGroup.visible = false;
    torso.add(skelGroup);
    extra.eightTailsSkeleton = skelGroup;

    // 10. Glowing Flame Aura Planes (Crimson for 4-8 Tails, Radiant Gold for KCM2!)
    const auraGrp = new THREE.Group();
    const flameMat = new THREE.MeshBasicMaterial({
      map: this.createFlameAuraTexture('rgba(254, 240, 138, 0.90)', 'rgba(249, 115, 22, 0.46)'),
      transparent: true,
      opacity: 0.78,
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

    // Warm matte tan-peach skin matching exact close-up reference (#cfa17d)
    ctx.fillStyle = isForm2 ? '#dbb08e' : '#cfa17d';
    ctx.fillRect(0, 0, 512, 512);
    // Soft warm shading along bottom jawline
    const jawG = ctx.createLinearGradient(0, 400, 0, 512);
    jawG.addColorStop(0, 'rgba(115, 68, 42, 0)');
    jawG.addColorStop(1, 'rgba(98, 54, 30, 0.28)');
    ctx.fillStyle = jawG;
    ctx.fillRect(0, 400, 512, 112);

    // Exact clean golden widow's peak V-hairline at top (clean open forehead & temples, NO boxy cheek bars!)
    ctx.fillStyle = '#c99f2a';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(512, 0);
    ctx.lineTo(512, 136);
    ctx.lineTo(356, 134);
    ctx.lineTo(cx, 168); // Crisp low central widow's peak V-point!
    ctx.lineTo(156, 134);
    ctx.lineTo(0, 136);
    ctx.closePath();
    ctx.fill();

    if (!isForm2) {
      // === FORM 1 EXACT CLOSE-UP FACE (1:1 Match to reference!) ===
      // 1. Soft warm brown eye-socket / brow furrow shadows directly under inner brows
      [-1, 1].forEach((s) => {
        const sg = ctx.createRadialGradient(cx + s * 36, 250, 6, cx + s * 42, 250, 38);
        sg.addColorStop(0, 'rgba(110, 62, 34, 0.42)');
        sg.addColorStop(1, 'rgba(110, 62, 34, 0)');
        ctx.fillStyle = sg;
        ctx.fillRect(cx + s * 42 - 42, 218, 84, 56);
      });

      // 2. Very low, subtly furrowed, calm aristocratic eyebrows
      ctx.fillStyle = '#6e4729';
      [-1, 1].forEach((s) => {
        ctx.beginPath();
        ctx.moveTo(cx + s * 14, 240);
        ctx.lineTo(cx + s * 68, 229);
        ctx.lineTo(cx + s * 72, 234);
        ctx.lineTo(cx + s * 16, 246);
        ctx.closePath();
        ctx.fill();
      });

      // 3. Narrow, cold, half-lidded horizontal piercing dark-crimson eyes!
      [-1, 1].forEach((s) => {
        const ex = cx + s * 46;
        const ey = 258;
        // Narrow sclera
        ctx.fillStyle = '#f8f2ee';
        ctx.beginPath();
        ctx.moveTo(ex - s * 22, ey - 2);
        ctx.lineTo(ex + s * 24, ey - 5);
        ctx.lineTo(ex + s * 20, ey + 8);
        ctx.lineTo(ex - s * 18, ey + 8);
        ctx.closePath();
        ctx.fill();

        // Deep dark-crimson iris (slightly hooded under flat heavy upper eyelid)
        ctx.fillStyle = '#7c1719';
        ctx.beginPath();
        ctx.arc(ex, ey + 2, 9.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#a82024';
        ctx.beginPath();
        ctx.arc(ex, ey + 3.5, 5.2, 0, Math.PI * 2);
        ctx.fill();
        // Dark pupil + tiny crisp catchlight
        ctx.fillStyle = '#140908';
        ctx.beginPath();
        ctx.arc(ex, ey + 2, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(ex - s * 3.5, ey - 0.5, 1.8, 0, Math.PI * 2);
        ctx.fill();

        // Heavy flat dark upper eyelid casting shadow over top of eye
        ctx.fillStyle = '#24140e';
        ctx.beginPath();
        ctx.moveTo(ex - s * 24, ey - 4);
        ctx.lineTo(ex + s * 26, ey - 7);
        ctx.lineTo(ex + s * 24, ey + 1);
        ctx.lineTo(ex - s * 21, ey + 1);
        ctx.closePath();
        ctx.fill();
        // Subtle fine lower lid line
        ctx.strokeStyle = 'rgba(72, 38, 22, 0.55)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(ex - s * 16, ey + 9);
        ctx.lineTo(ex + s * 18, ey + 8.5);
        ctx.stroke();
      });

      // 4. Exact short vertical brown-shaded nose bridge right at center
      const ng = ctx.createLinearGradient(cx, 292, cx, 348);
      ng.addColorStop(0, 'rgba(110, 62, 36, 0.15)');
      ng.addColorStop(0.55, 'rgba(92, 48, 26, 0.72)');
      ng.addColorStop(1, 'rgba(84, 42, 22, 0.85)');
      ctx.fillStyle = ng;
      ctx.beginPath();
      ctx.moveTo(cx - 2, 294);
      ctx.lineTo(cx + 3, 294);
      ctx.lineTo(cx + 5, 344);
      ctx.lineTo(cx - 4, 346);
      ctx.closePath();
      ctx.fill();

      // 5. Exact delicate flat serious mouth (two crisp lip dashes + tiny lower-lip shadow!)
      ctx.strokeStyle = '#5c331e';
      ctx.lineWidth = 3.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - 22, 372); ctx.lineTo(cx - 4, 372);
      ctx.moveTo(cx + 4, 372); ctx.lineTo(cx + 22, 372);
      ctx.stroke();
      // Small subtle lower-lip chin shadow directly beneath center
      ctx.strokeStyle = 'rgba(92, 48, 26, 0.72)';
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.moveTo(cx - 7, 388); ctx.lineTo(cx + 7, 388);
      ctx.stroke();
    } else {
      // === FORM 2: AWAKENED ARROGANT KING SMIRK + VERTICAL CRIMSON BABYLONIAN MARKINGS! ===
      ctx.fillStyle = '#7c5310';
      ctx.strokeStyle = '#180c06';
      ctx.lineWidth = 3.0;
      [-1, 1].forEach((s) => {
        ctx.beginPath();
        ctx.moveTo(cx + s * 12, 226);
        ctx.lineTo(cx + s * 76, 198);
        ctx.lineTo(cx + s * 78, 210);
        ctx.lineTo(cx + s * 13, 236);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
      });

      [-1, 1].forEach((s) => {
        const ex = cx + s * 45;
        const ey = 256;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(ex - s * 24, ey - 3);
        ctx.lineTo(ex + s * 28, ey - 14);
        ctx.lineTo(ex + s * 23, ey + 14);
        ctx.lineTo(ex - s * 20, ey + 12);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#09090b';
        ctx.lineWidth = 7.2;
        ctx.beginPath();
        ctx.moveTo(ex - s * 26, ey - 3); ctx.lineTo(ex + s * 30, ey - 15);
        ctx.stroke();
        ctx.fillStyle = '#991b1b';
        ctx.beginPath(); ctx.arc(ex - s * 2, ey + 1, 12.0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ef4444';
        ctx.beginPath(); ctx.arc(ex - s * 2, ey + 2.5, 7.2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#09090b';
        ctx.fillRect(ex - s * 2 - 2.0, ey - 7, 4.0, 15);
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(ex - s * 6, ey - 3.5, 3.4, 0, Math.PI * 2); ctx.fill();
      });

      ctx.strokeStyle = '#6e3d24';
      ctx.lineWidth = 4.0;
      ctx.beginPath();
      ctx.moveTo(cx, 272); ctx.lineTo(cx - 2, 326); ctx.lineTo(cx + 5, 330);
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#240f08';
      ctx.lineWidth = 4.6;
      ctx.beginPath();
      ctx.moveTo(cx - 30, 362);
      ctx.quadraticCurveTo(cx + 2, 366, cx + 34, 352);
      ctx.quadraticCurveTo(cx + 5, 384, cx - 30, 362);
      ctx.closePath();
      ctx.fill(); ctx.stroke();

      // Vertical Crimson Babylonian Face Markings (Awakening Form 2!)
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.moveTo(cx - 3.5, 146); ctx.lineTo(cx + 3.5, 146); ctx.lineTo(cx, 196); ctx.closePath();
      ctx.fill();
      [-1, 1].forEach((s) => {
        const ex = cx + s * 45;
        ctx.beginPath();
        ctx.moveTo(ex + s * 4 - 3.0, 278); ctx.lineTo(ex + s * 4 + 3.0, 278); ctx.lineTo(ex + s * 6, 362); ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(ex + s * 22 - 2.2, 276); ctx.lineTo(ex + s * 22 + 2.2, 276); ctx.lineTo(ex + s * 24, 338); ctx.closePath();
        ctx.fill();
      });
    }

    return this.setSRGB(new THREE.CanvasTexture(c));
  }

  createGilgameshMaterials(formIndex = 0) {
    const isForm2 = formIndex >= 1;

    // Using emissiveMap: tex + real PBR IBL reflections: bright gold gleams with studio gloss while BLACK INK LINES stay 100% JET-BLACK!
    const makeGoldPanel = (drawFn) => {
      const c = document.createElement('canvas');
      c.width = 512; c.height = 512;
      const ctx = c.getContext('2d');
      drawFn(ctx);
      const tex = this.setSRGB(new THREE.CanvasTexture(c));
      return new THREE.MeshStandardMaterial({
        map: tex,
        bumpMap: tex,
        bumpScale: 0.025,
        emissive: 0xc28606,
        emissiveMap: tex,
        emissiveIntensity: 0.32,
        metalness: 0.56,
        roughness: 0.24,
        envMapIntensity: 1.35
      });
    };

    const makeSkinPanel = (drawFn) => {
      const c = document.createElement('canvas');
      c.width = 512; c.height = 512;
      const ctx = c.getContext('2d');
      drawFn(ctx);
      const tex = this.setSRGB(new THREE.CanvasTexture(c));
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

    // === FORM 2: SHIRTLESS MUSCULAR KING — 1024x1024 ANIME CEL-SHADED SKIN (#e6b993) + BUMP MAPS + BABYLONIAN MARKINGS! ===
    const skinTone = '#e6b993';
    const skinShadow = '#d49b72';
    const skinDeep = '#b97b52';
    const skinHigh = '#f2cfb0';
    const inkLine = '#24120a';

    const makeAnimeSkinPanel = (drawFn, bumpFn, matOpts = {}) => {
      const size = matOpts.size || 1024;
      const c = document.createElement('canvas');
      c.width = size; c.height = size;
      const ctx = c.getContext('2d');
      drawFn(ctx, size);
      const tex = this.setSRGB(new THREE.CanvasTexture(c));

      let bumpTex = null;
      if (bumpFn) {
        const bc = document.createElement('canvas');
        bc.width = size; bc.height = size;
        const bctx = bc.getContext('2d');
        bctx.fillStyle = '#808080';
        bctx.fillRect(0, 0, size, size);
        bumpFn(bctx, size);
        bumpTex = new THREE.CanvasTexture(bc);
        bumpTex.needsUpdate = true;
      }

      const opts = {
        map: tex,
        roughness: matOpts.roughness !== undefined ? matOpts.roughness : 0.72,
        metalness: matOpts.metalness !== undefined ? matOpts.metalness : 0.02,
        envMapIntensity: matOpts.envMapIntensity !== undefined ? matOpts.envMapIntensity : 0.25
      };
      if (bumpTex) {
        opts.bumpMap = bumpTex;
        opts.bumpScale = matOpts.bumpScale !== undefined ? matOpts.bumpScale : 0.018;
      }
      if (matOpts.roughnessMap) opts.roughnessMap = matOpts.roughnessMap;
      if (matOpts.metalnessMap) opts.metalnessMap = matOpts.metalnessMap;
      return new THREE.MeshStandardMaterial(opts);
    };

    const drawCrimsonMark = (ctx, pathFn, width = 26) => {
      ctx.save();
      ctx.lineCap = 'square';
      ctx.lineJoin = 'miter';
      ctx.strokeStyle = '#6f0f13';
      ctx.lineWidth = width + 6;
      ctx.beginPath();
      pathFn(ctx);
      ctx.stroke();
      ctx.strokeStyle = '#b91c1c';
      ctx.lineWidth = width;
      ctx.beginPath();
      pathFn(ctx);
      ctx.stroke();
      ctx.strokeStyle = '#dc2626';
      ctx.lineWidth = Math.max(6, width * 0.45);
      ctx.beginPath();
      pathFn(ctx);
      ctx.stroke();
      ctx.restore();
    };

    const torsoFrontF2 = makeAnimeSkinPanel((ctx) => {
      // Base #e6b993 studio-lit anime skin matching head.obj seamlessly
      const baseG = ctx.createLinearGradient(0, 0, 0, 1024);
      baseG.addColorStop(0, '#ebbf9b');
      baseG.addColorStop(0.45, skinTone);
      baseG.addColorStop(1, '#dba980');
      ctx.fillStyle = baseG;
      ctx.fillRect(0, 0, 1024, 1024);

      // Soft warm ambient occlusion along outer flanks for rounded athletic volume
      const flankL = ctx.createLinearGradient(0, 0, 150, 0);
      flankL.addColorStop(0, 'rgba(154, 96, 58, 0.34)');
      flankL.addColorStop(1, 'rgba(154, 96, 58, 0)');
      ctx.fillStyle = flankL;
      ctx.fillRect(0, 0, 150, 1024);
      const flankR = ctx.createLinearGradient(1024, 0, 874, 0);
      flankR.addColorStop(0, 'rgba(154, 96, 58, 0.34)');
      flankR.addColorStop(1, 'rgba(154, 96, 58, 0)');
      ctx.fillStyle = flankR;
      ctx.fillRect(874, 0, 150, 1024);

      // Subtle warm cel-shade under collarbone / neck hollow
      ctx.fillStyle = 'rgba(182, 118, 76, 0.34)';
      ctx.beginPath();
      ctx.moveTo(90, 116); ctx.quadraticCurveTo(310, 162, 512, 178);
      ctx.quadraticCurveTo(714, 162, 934, 116);
      ctx.lineTo(934, 184); ctx.quadraticCurveTo(714, 214, 512, 224);
      ctx.quadraticCurveTo(310, 214, 90, 184); ctx.closePath();
      ctx.fill();

      // Upper pectoral sculpted highlight domes (#f2cfb0)
      [295, 729].forEach((px) => {
        const hg = ctx.createRadialGradient(px, 246, 22, px, 268, 178);
        hg.addColorStop(0, 'rgba(248, 218, 190, 0.72)');
        hg.addColorStop(0.65, 'rgba(242, 207, 176, 0.24)');
        hg.addColorStop(1, 'rgba(242, 207, 176, 0)');
        ctx.fillStyle = hg;
        ctx.beginPath(); ctx.ellipse(px, 268, 185, 96, 0, 0, Math.PI * 2); ctx.fill();
      });

      // Chiseled warm pectoral underside shadow wedges + central sternum cleft shadow
      ctx.fillStyle = skinShadow;
      [-1, 1].forEach((s) => {
        ctx.beginPath();
        ctx.moveTo(512 + s * 22, 344);
        ctx.quadraticCurveTo(512 + s * 215, 384, 512 + s * 405, 340);
        ctx.lineTo(512 + s * 395, 396);
        ctx.quadraticCurveTo(512 + s * 215, 434, 512 + s * 16, 396);
        ctx.closePath();
        ctx.fill();
      });
      ctx.fillStyle = 'rgba(164, 102, 62, 0.36)';
      ctx.beginPath();
      ctx.moveTo(494, 212); ctx.lineTo(530, 212); ctx.lineTo(542, 396); ctx.lineTo(482, 396);
      ctx.closePath();
      ctx.fill();

      // Sculpted 6-pack abdominal cel-shading (highlights + undersides + oblique taper)
      const abRows = [
        { y: 416, h: 112, w: 174 },
        { y: 544, h: 112, w: 166 },
        { y: 672, h: 124, w: 150 }
      ];
      abRows.forEach((row) => {
        [-1, 1].forEach((s) => {
          const ax = 512 + s * (row.w * 0.54);
          // Warm highlight on upper half of ab block
          const ah = ctx.createRadialGradient(ax, row.y + row.h * 0.32, 10, ax, row.y + row.h * 0.42, row.w * 0.62);
          ah.addColorStop(0, 'rgba(246, 214, 184, 0.65)');
          ah.addColorStop(1, 'rgba(246, 214, 184, 0)');
          ctx.fillStyle = ah;
          ctx.beginPath(); ctx.ellipse(ax, row.y + row.h * 0.42, row.w * 0.44, row.h * 0.38, 0, 0, Math.PI * 2); ctx.fill();
          // Cel-shaded bottom edge of ab block
          ctx.fillStyle = 'rgba(186, 122, 80, 0.45)';
          ctx.beginPath();
          ctx.moveTo(512 + s * 12, row.y + row.h * 0.72);
          ctx.quadraticCurveTo(ax, row.y + row.h * 0.96, 512 + s * row.w, row.y + row.h * 0.72);
          ctx.lineTo(512 + s * (row.w - 8), row.y + row.h);
          ctx.quadraticCurveTo(ax, row.y + row.h * 1.12, 512 + s * 10, row.y + row.h * 0.96);
          ctx.closePath();
          ctx.fill();
        });
      });

      // Serratus / ribcage warm diagonal cel-shaded wedges along both sides
      ctx.fillStyle = 'rgba(176, 114, 74, 0.44)';
      for (let r = 0; r < 4; r++) {
        const ry = 434 + r * 62;
        [-1, 1].forEach((s) => {
          ctx.beginPath();
          ctx.moveTo(512 + s * 452, ry - 12);
          ctx.lineTo(512 + s * 224, ry + 20);
          ctx.lineTo(512 + s * 238, ry + 42);
          ctx.lineTo(512 + s * 456, ry + 14);
          ctx.closePath();
          ctx.fill();
        });
      }

      // Crisp Fate/stay night anime/manga dark-brown ink anatomy linework (#24120a)
      ctx.strokeStyle = inkLine;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      // Shoulder trap / collarbone ink arches
      ctx.lineWidth = 12;
      ctx.beginPath();
      ctx.moveTo(28, 224); ctx.quadraticCurveTo(106, 118, 368, 134);
      ctx.moveTo(996, 224); ctx.quadraticCurveTo(918, 118, 656, 134);
      ctx.stroke();
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(154, 152); ctx.quadraticCurveTo(340, 178, 488, 168);
      ctx.moveTo(870, 152); ctx.quadraticCurveTo(684, 178, 536, 168);
      ctx.stroke();

      // Bold sculpted pectoral underside curves & sternum line
      ctx.lineWidth = 15;
      ctx.beginPath();
      ctx.moveTo(92, 364); ctx.quadraticCurveTo(288, 428, 496, 384);
      ctx.moveTo(932, 364); ctx.quadraticCurveTo(736, 428, 528, 384);
      ctx.stroke();
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.moveTo(512, 232); ctx.lineTo(512, 388);
      ctx.stroke();

      // Crisp anime rib/serratus hatching strokes along flanks
      ctx.lineWidth = 8.5;
      for (let r = 0; r < 4; r++) {
        const ry = 442 + r * 60;
        ctx.beginPath();
        ctx.moveTo(64, ry); ctx.quadraticCurveTo(188, ry + 26, 294, ry + 22);
        ctx.moveTo(960, ry); ctx.quadraticCurveTo(836, ry + 26, 730, ry + 22);
        ctx.stroke();
      }

      // Chiseled 6-pack abs & iliac V-taper ink contours
      ctx.lineWidth = 12;
      ctx.beginPath();
      ctx.moveTo(512, 396); ctx.lineTo(512, 836);
      ctx.moveTo(324, 412); ctx.quadraticCurveTo(304, 608, 356, 838);
      ctx.moveTo(700, 412); ctx.quadraticCurveTo(720, 608, 668, 838);
      ctx.stroke();
      ctx.lineWidth = 11;
      ctx.beginPath();
      ctx.moveTo(334, 526); ctx.quadraticCurveTo(512, 550, 690, 526);
      ctx.moveTo(336, 654); ctx.quadraticCurveTo(512, 678, 688, 654);
      ctx.moveTo(352, 774); ctx.quadraticCurveTo(512, 798, 672, 774);
      ctx.stroke();
      // Subtle navel crease & V-taper oblique grooves
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(506, 756); ctx.quadraticCurveTo(512, 774, 518, 756);
      ctx.moveTo(132, 734); ctx.quadraticCurveTo(222, 816, 304, 882);
      ctx.moveTo(892, 734); ctx.quadraticCurveTo(802, 816, 720, 882);
      ctx.stroke();

      // EXACT CRIMSON-RED BABYLONIAN RITUAL MARKINGS matching Form 2 references 1:1!
      drawCrimsonMark(ctx, (g) => {
        // Viewer's LEFT side (character's right chest): bold collar diagonal + sharp pectoral/rib zigzag
        g.moveTo(382, 174); g.lineTo(148, 286); g.lineTo(0, 344);
        g.moveTo(0, 326); g.lineTo(356, 464); g.lineTo(118, 548); g.lineTo(0, 588);
        // Viewer's RIGHT side (character's left chest): bold neck-to-pec branching lightning rune
        g.moveTo(696, 126); g.lineTo(798, 286); g.lineTo(668, 396); g.lineTo(862, 476); g.lineTo(1024, 424);
        g.moveTo(776, 256); g.lineTo(1024, 304);
        g.moveTo(732, 342); g.lineTo(1024, 524);
        // Lower-right abdominal crimson Babylonian V-chevron
        g.moveTo(1024, 622); g.lineTo(682, 636); g.lineTo(848, 846);
      }, 24);

      // Golden waist rim tucked cleanly at bottom behind real 3D Armor1 belt!
      const wg = ctx.createLinearGradient(0, 892, 0, 1024);
      wg.addColorStop(0, '#fef08a'); wg.addColorStop(0.5, '#eab308'); wg.addColorStop(1, '#9a6505');
      ctx.fillStyle = wg;
      ctx.fillRect(0, 898, 1024, 126);
      ctx.strokeStyle = '#140c06';
      ctx.lineWidth = 12;
      ctx.strokeRect(6, 898, 1012, 120);
    }, (bctx) => {
      // Paired 1024x1024 muscle-contour bumpMap (raised pecs, clavicles, 6-pack abs; recessed grooves)
      [295, 729].forEach((px) => {
        const g = bctx.createRadialGradient(px, 275, 24, px, 290, 190);
        g.addColorStop(0, '#d8d8d8'); g.addColorStop(0.75, '#a2a2a2'); g.addColorStop(1, '#808080');
        bctx.fillStyle = g;
        bctx.beginPath(); bctx.ellipse(px, 285, 195, 105, 0, 0, Math.PI * 2); bctx.fill();
      });
      [472, 600, 728].forEach((ay) => {
        [-1, 1].forEach((s) => {
          const g = bctx.createRadialGradient(512 + s * 86, ay, 12, 512 + s * 86, ay, 82);
          g.addColorStop(0, '#cecece'); g.addColorStop(1, '#808080');
          bctx.fillStyle = g;
          bctx.beginPath(); bctx.ellipse(512 + s * 86, ay, 76, 48, 0, 0, Math.PI * 2); bctx.fill();
        });
      });
      bctx.strokeStyle = '#383838';
      bctx.lineWidth = 18;
      bctx.lineCap = 'round';
      bctx.beginPath();
      bctx.moveTo(92, 368); bctx.quadraticCurveTo(288, 430, 496, 386);
      bctx.moveTo(932, 368); bctx.quadraticCurveTo(736, 430, 528, 386);
      bctx.moveTo(512, 232); bctx.lineTo(512, 836);
      bctx.moveTo(334, 526); bctx.quadraticCurveTo(512, 550, 690, 526);
      bctx.moveTo(336, 654); bctx.quadraticCurveTo(512, 678, 688, 654);
      bctx.stroke();
    });

    const torsoBackF2 = makeAnimeSkinPanel((ctx) => {
      const baseG = ctx.createLinearGradient(0, 0, 0, 1024);
      baseG.addColorStop(0, '#ebbf9b');
      baseG.addColorStop(0.5, skinTone);
      baseG.addColorStop(1, '#d8a57c');
      ctx.fillStyle = baseG;
      ctx.fillRect(0, 0, 1024, 1024);

      // Sculpted trapezius, scapulae & lats cel-shading
      [310, 714].forEach((sx) => {
        const hg = ctx.createRadialGradient(sx, 290, 24, sx, 310, 180);
        hg.addColorStop(0, 'rgba(248, 218, 190, 0.65)');
        hg.addColorStop(1, 'rgba(248, 218, 190, 0)');
        ctx.fillStyle = hg;
        ctx.beginPath(); ctx.ellipse(sx, 305, 175, 120, 0, 0, Math.PI * 2); ctx.fill();
      });
      // Spine valley shadow
      const spG = ctx.createLinearGradient(454, 0, 570, 0);
      spG.addColorStop(0, 'rgba(176, 114, 74, 0)');
      spG.addColorStop(0.5, 'rgba(176, 114, 74, 0.44)');
      spG.addColorStop(1, 'rgba(176, 114, 74, 0)');
      ctx.fillStyle = spG;
      ctx.fillRect(454, 130, 116, 750);

      // Crisp anime back anatomy linework
      ctx.strokeStyle = inkLine;
      ctx.lineWidth = 12;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(512, 138); ctx.lineTo(512, 868);
      ctx.moveTo(156, 236); ctx.quadraticCurveTo(320, 420, 412, 572);
      ctx.moveTo(868, 236); ctx.quadraticCurveTo(704, 420, 612, 572);
      ctx.moveTo(212, 190); ctx.quadraticCurveTo(350, 290, 456, 326);
      ctx.moveTo(812, 190); ctx.quadraticCurveTo(674, 290, 568, 326);
      ctx.stroke();

      // Sweeping crimson Babylonian markings continuing across upper back & lats
      drawCrimsonMark(ctx, (g) => {
        g.moveTo(0, 304); g.lineTo(298, 240); g.lineTo(426, 418); g.lineTo(222, 608); g.lineTo(0, 622);
        g.moveTo(1024, 344); g.lineTo(744, 434); g.lineTo(862, 574); g.lineTo(1024, 588);
      }, 24);

      ctx.fillStyle = '#eab308';
      ctx.fillRect(0, 898, 1024, 126);
    }, (bctx) => {
      [310, 714].forEach((sx) => {
        const g = bctx.createRadialGradient(sx, 310, 24, sx, 310, 185);
        g.addColorStop(0, '#d2d2d2'); g.addColorStop(1, '#808080');
        bctx.fillStyle = g;
        bctx.beginPath(); bctx.ellipse(sx, 310, 175, 135, 0, 0, Math.PI * 2); bctx.fill();
      });
      bctx.strokeStyle = '#383838';
      bctx.lineWidth = 22;
      bctx.beginPath();
      bctx.moveTo(512, 138); bctx.lineTo(512, 868);
      bctx.stroke();
    });

    // Per-pixel roughness & metalness maps for rightArmF2 so upper 72% stays silky matte skin & lower 28% gleams as metallic gold bracer!
    const armRoughCanvas = document.createElement('canvas');
    armRoughCanvas.width = 64; armRoughCanvas.height = 256;
    const arCtx = armRoughCanvas.getContext('2d');
    arCtx.fillStyle = 'rgb(186, 186, 186)'; // ~0.73 roughness for matte anime skin
    arCtx.fillRect(0, 0, 64, 182);
    arCtx.fillStyle = 'rgb(56, 56, 56)';    // ~0.22 roughness for polished golden bracer
    arCtx.fillRect(0, 182, 64, 74);
    const armRoughTex = new THREE.CanvasTexture(armRoughCanvas);
    armRoughTex.needsUpdate = true;

    const armMetalCanvas = document.createElement('canvas');
    armMetalCanvas.width = 64; armMetalCanvas.height = 256;
    const amCtx = armMetalCanvas.getContext('2d');
    amCtx.fillStyle = 'rgb(5, 5, 5)';       // ~0.02 metalness for skin
    amCtx.fillRect(0, 0, 64, 182);
    amCtx.fillStyle = 'rgb(198, 198, 198)'; // ~0.78 metalness for golden bracer
    amCtx.fillRect(0, 182, 64, 74);
    const armMetalTex = new THREE.CanvasTexture(armMetalCanvas);
    armMetalTex.needsUpdate = true;

    // Anatomical RIGHT arm (viewer's LEFT, lArm): Muscular #e6b993 arm + bold crimson bands + glossy metallic golden forearm bracer!
    const rightArmF2 = makeAnimeSkinPanel((ctx) => {
      const bg = ctx.createLinearGradient(0, 0, 1024, 0);
      bg.addColorStop(0, '#d8a67d');
      bg.addColorStop(0.28, '#ecc19d');
      bg.addColorStop(0.55, skinTone);
      bg.addColorStop(0.84, '#d9a77e');
      bg.addColorStop(1, '#cc976d');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, 1024, 1024);

      // Warm cel-shaded deltoid & bicep muscular highlights & shadows
      const dh = ctx.createRadialGradient(512, 236, 30, 512, 260, 260);
      dh.addColorStop(0, 'rgba(248, 218, 190, 0.62)');
      dh.addColorStop(1, 'rgba(248, 218, 190, 0)');
      ctx.fillStyle = dh;
      ctx.fillRect(140, 60, 744, 420);
      ctx.fillStyle = 'rgba(176, 114, 74, 0.36)';
      ctx.beginPath();
      ctx.moveTo(210, 250); ctx.quadraticCurveTo(320, 440, 275, 680);
      ctx.lineTo(222, 680); ctx.quadraticCurveTo(254, 440, 162, 250); ctx.closePath();
      ctx.fill();

      // Bold anime arm muscle ink anatomy (shoulder dimple, deltoid cap, bicep/tricep split, forearm contour)
      ctx.strokeStyle = inkLine;
      ctx.lineCap = 'round';
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.moveTo(418, 116); ctx.quadraticCurveTo(512, 134, 606, 116);
      ctx.moveTo(192, 244); ctx.quadraticCurveTo(340, 446, 286, 684);
      ctx.moveTo(832, 244); ctx.quadraticCurveTo(684, 446, 738, 684);
      ctx.moveTo(286, 314); ctx.quadraticCurveTo(512, 242, 738, 314);
      ctx.moveTo(494, 476); ctx.quadraticCurveTo(526, 588, 504, 694);
      ctx.stroke();

      // Exact bold crimson-red horizontal/angled Babylonian ritual bands wrapping upper arm & bicep!
      drawCrimsonMark(ctx, (g) => {
        g.moveTo(0, 294); g.lineTo(446, 342); g.lineTo(1024, 274);
        g.moveTo(0, 488); g.lineTo(548, 542); g.lineTo(1024, 504);
      }, 28);

      // Rich glossy metallic GOLDEN FOREARM BRACER / CUFF covering lower 28% (y = 728..1024)!
      const cuffG = ctx.createLinearGradient(0, 728, 1024, 728);
      cuffG.addColorStop(0, '#6e4004');
      cuffG.addColorStop(0.18, '#d99108');
      cuffG.addColorStop(0.38, '#fef3a8');
      cuffG.addColorStop(0.56, '#facc15');
      cuffG.addColorStop(0.80, '#b87206');
      cuffG.addColorStop(1, '#5c3203');
      ctx.fillStyle = cuffG;
      ctx.fillRect(0, 728, 1024, 296);

      // Warm dark-bronze shadows & bright specular bevels across horizontal armor bands
      ctx.fillStyle = 'rgba(72, 34, 4, 0.45)';
      ctx.fillRect(0, 766, 1024, 22);
      ctx.fillRect(0, 938, 1024, 22);
      ctx.fillStyle = 'rgba(255, 250, 205, 0.55)';
      ctx.fillRect(0, 792, 1024, 14);
      ctx.fillRect(0, 964, 1024, 12);

      // Crisp dark-bronze horizontal recessed grooves + navy-black wrist edge
      ctx.strokeStyle = '#140c06';
      ctx.lineWidth = 22;
      ctx.strokeRect(8, 734, 1008, 282);
      ctx.lineWidth = 18;
      ctx.beginPath();
      ctx.moveTo(0, 782); ctx.lineTo(1024, 782);
      ctx.moveTo(0, 954); ctx.lineTo(1024, 954);
      ctx.stroke();
      ctx.fillStyle = '#0e1320';
      ctx.fillRect(0, 998, 1024, 26);
    }, (bctx) => {
      // Sculpted bicep/deltoid relief + sharp horizontal golden bracer grooves
      const g = bctx.createRadialGradient(512, 380, 40, 512, 380, 290);
      g.addColorStop(0, '#cfcfcf'); g.addColorStop(1, '#808080');
      bctx.fillStyle = g;
      bctx.fillRect(160, 140, 704, 540);
      bctx.fillStyle = '#c4c4c4';
      bctx.fillRect(0, 734, 1024, 282);
      bctx.fillStyle = '#262626';
      bctx.fillRect(0, 724, 1024, 22);
      bctx.fillRect(0, 774, 1024, 20);
      bctx.fillRect(0, 946, 1024, 20);
    }, {
      roughness: 1.0,
      metalness: 1.0,
      roughnessMap: armRoughTex,
      metalnessMap: armMetalTex,
      envMapIntensity: 0.72,
      bumpScale: 0.022
    });

    // Anatomical LEFT arm (viewer's RIGHT, rArm): Pure muscular #e6b993 bare arm (NO bracer so silver Enkidu chains pop!)
    const leftArmF2 = makeAnimeSkinPanel((ctx) => {
      const bg = ctx.createLinearGradient(0, 0, 1024, 0);
      bg.addColorStop(0, '#cc976d');
      bg.addColorStop(0.18, '#d9a77e');
      bg.addColorStop(0.48, skinTone);
      bg.addColorStop(0.74, '#ecc19d');
      bg.addColorStop(1, '#d8a67d');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, 1024, 1024);

      const dh = ctx.createRadialGradient(512, 260, 30, 512, 310, 290);
      dh.addColorStop(0, 'rgba(248, 218, 190, 0.62)');
      dh.addColorStop(1, 'rgba(248, 218, 190, 0)');
      ctx.fillStyle = dh;
      ctx.fillRect(140, 70, 744, 520);

      ctx.strokeStyle = inkLine;
      ctx.lineCap = 'round';
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.moveTo(418, 118); ctx.quadraticCurveTo(512, 136, 606, 118);
      ctx.moveTo(196, 252); ctx.quadraticCurveTo(342, 464, 296, 782);
      ctx.moveTo(828, 252); ctx.quadraticCurveTo(682, 464, 728, 782);
      ctx.moveTo(292, 320); ctx.quadraticCurveTo(512, 248, 732, 320);
      ctx.moveTo(504, 488); ctx.quadraticCurveTo(476, 624, 510, 810);
      ctx.stroke();
    }, (bctx) => {
      const g = bctx.createRadialGradient(512, 420, 40, 512, 420, 320);
      g.addColorStop(0, '#cfcfcf'); g.addColorStop(1, '#808080');
      bctx.fillStyle = g;
      bctx.fillRect(150, 140, 724, 720);
    });

    const skinSide = new THREE.MeshStandardMaterial({
      color: 0xe6b993,
      roughness: 0.72,
      metalness: 0.02,
      envMapIntensity: 0.25
    });
    const bracerCapMat = new THREE.MeshStandardMaterial({
      color: 0xb87a08,
      metalness: 0.72,
      roughness: 0.24,
      envMapIntensity: 0.9
    });
    return {
      torsoMats: [skinSide, skinSide, skinSide, goldSolid, torsoFrontF2, torsoBackF2],
      rightArmMat: [rightArmF2, rightArmF2, skinSide, bracerCapMat, rightArmF2, rightArmF2],
      leftArmMat: [leftArmF2, leftArmF2, skinSide, skinSide, leftArmF2, leftArmF2],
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
    const tex = this.setSRGB(new THREE.CanvasTexture(c));
    return new THREE.MeshStandardMaterial({
      map: tex,
      emissive: 0xa16207,
      emissiveIntensity: 0.36,
      metalness: 0.36,
      roughness: 0.22
    });
  }

  dressGilgameshR6(torso, head, lArm, rArm, lLeg, rLeg, extra) {
    const skinMat = new THREE.MeshToonMaterial({ color: 0xd3a481, gradientMap: this.toonGradient });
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

    // 1. Standardized Flush Roblox R6 Domed Head + Curved-Plane Gilgamesh Face Decal!
    const headParts = this.buildR6Head(head, skinMat, blondeMat, extra);
    extra.gilHeadTopDome = headParts.topDome;
    extra.gilHeadBotDome = headParts.botDome;
    extra.gilSkinMat = skinMat;
    extra.gilFormIndex = 0;
    extra.gilObjRefs = {};
    extra.eaSpinSegments = [];

    // 2. 100%-EXACT SCULPTED SILKY-TEXTURED GOLDEN CROWN HAIR (1:1 Match to close-up reference!)
    //    Procedural root-to-tip honey-to-blonde silky strand texture + bumpMap + real IBL studio gloss!
    const hairColorCanvas = document.createElement('canvas');
    hairColorCanvas.width = 512; hairColorCanvas.height = 256;
    const hctx = hairColorCanvas.getContext('2d');
    const hg = hctx.createLinearGradient(0, 0, 512, 0); // u = 0 (root) -> u = 1 (tip) along TubeGeometry!
    hg.addColorStop(0.0, '#9c680b');  // Deep warm honey-amber root at hairline
    hg.addColorStop(0.24, '#c99618'); // Rich warm gold lower body
    hg.addColorStop(0.60, '#ebd048'); // Luminous satin-gold mid-upper sheen
    hg.addColorStop(0.86, '#faeb7c'); // Bright creamy golden highlight near tip
    hg.addColorStop(1.0, '#e3c036');  // Crisp sculpted golden point
    hctx.fillStyle = hg;
    hctx.fillRect(0, 0, 512, 256);

    const hairBumpCanvas = document.createElement('canvas');
    hairBumpCanvas.width = 512; hairBumpCanvas.height = 256;
    const bctx = hairBumpCanvas.getContext('2d');
    bctx.fillStyle = '#808080';
    bctx.fillRect(0, 0, 512, 256);

    // 48 fine silky hair-fiber streaks running root-to-tip for authentic sculpted Roblox anime hair texture!
    for (let s = 0; s < 48; s++) {
      const sy = (s / 48) * 256;
      const isHi = s % 2 === 0;
      hctx.strokeStyle = isHi ? 'rgba(255, 252, 210, 0.24)' : 'rgba(120, 74, 6, 0.22)';
      hctx.lineWidth = isHi ? 2.6 : 3.2;
      hctx.beginPath(); hctx.moveTo(0, sy); hctx.lineTo(512, sy); hctx.stroke();
      bctx.strokeStyle = isHi ? '#c8c8c8' : '#404040';
      bctx.lineWidth = 3.0;
      bctx.beginPath(); bctx.moveTo(0, sy); bctx.lineTo(512, sy); bctx.stroke();
    }
    const hairMap = this.setSRGB(new THREE.CanvasTexture(hairColorCanvas));
    const hairBump = new THREE.CanvasTexture(hairBumpCanvas);

    const hairSilkyMat = new THREE.MeshStandardMaterial({
      map: hairMap,
      bumpMap: hairBump,
      bumpScale: 0.024,
      roughness: 0.34,
      metalness: 0.16,
      envMapIntensity: 1.25
    });
    const hairCapMat = new THREE.MeshStandardMaterial({
      color: 0xc28f16,
      roughness: 0.42,
      metalness: 0.14,
      envMapIntensity: 1.1
    });

    const procHairGrp = new THREE.Group();
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.385, 20, 14), hairCapMat);
    cap.position.set(0, 0.55, -0.05);
    cap.scale.set(1.07, 0.72, 1.05);
    procHairGrp.add(cap);

    // Helper: Plump curved golden hair ribbon with BOTH lateral sweep (curveX) & depth sweep (curveZ)!
    const makeGoldPlume = (len, w, curveX, curveZ) => {
      const pts = [
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(curveX * 0.22, len * 0.34, curveZ * 0.25),
        new THREE.Vector3(curveX * 0.66, len * 0.72, curveZ * 0.68),
        new THREE.Vector3(curveX, len, curveZ)
      ];
      const crv = new THREE.CatmullRomCurve3(pts);
      const geo = new THREE.TubeGeometry(crv, 12, w, 8, false);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const y = pos.getY(i);
        const t = Math.max(0, Math.min(1, y / len));
        // Thick silky root swelling slightly in lower-mid, tapering smoothly into a razor-clean curved tip!
        const profile = t < 0.20 ? (0.85 + t * 0.95) : Math.pow(Math.max(0.018, 1 - (t - 0.20) / 0.80), 0.74);
        const cPt = crv.getPoint(t);
        pos.setX(i, cPt.x + (pos.getX(i) - cPt.x) * profile * 1.15);
        pos.setZ(i, cPt.z + (pos.getZ(i) - cPt.z) * profile * 0.82);
      }
      geo.computeVertexNormals();
      return new THREE.Mesh(geo, hairSilkyMat);
    };

    // 1:1 LOCK-FOR-LOCK SILHOUETTE FROM CLOSE-UP REFERENCE:
    // Left temple flare sweeping up-left + 8 densely packed parallel front-crown locks sweeping UP & RIGHT!
    // Format: [x, y, z, rx, ry, rz, len, width, curveX, curveZ]
    const gHair = [
      // --- FRONT HAIRLINE ROW (Packed tightly shoulder-to-shoulder right along V-widow's peak!) ---
      // Left-side temple locks (viewer's LEFT = -X) sweeping cleanly UP & OUT to 10 o'clock!
      [-0.35, 0.36, 0.08, 0.04, 0, 0.62, 0.44, 0.115, -0.14, -0.06],
      [-0.34, 0.46, 0.14, 0.02, 0, 0.46, 0.50, 0.12, -0.15, -0.08],
      [-0.28, 0.53, 0.19, -0.02, 0, 0.26, 0.56, 0.125, -0.10, -0.10],

      // Signature Unified Parallel Sweeping Wave (Center-Left -> Center -> Right sweeping UP-AND-RIGHT!)
      [-0.21, 0.56, 0.23, -0.05, 0, 0.08, 0.62, 0.13, 0.06, -0.12],
      [-0.13, 0.57, 0.25, -0.06, 0, -0.04, 0.65, 0.13, 0.11, -0.13],
      [-0.04, 0.54, 0.26, -0.06, 0, -0.14, 0.68, 0.135, 0.14, -0.13], // Sweeps right off center V-peak!
      [0.05, 0.56, 0.25, -0.06, 0, -0.24, 0.70, 0.135, 0.16, -0.13],  // Tallest royal apex (~12:30)!
      [0.14, 0.57, 0.22, -0.05, 0, -0.38, 0.65, 0.13, 0.18, -0.12],
      [0.23, 0.55, 0.18, -0.03, 0, -0.54, 0.59, 0.125, 0.18, -0.10],
      [0.31, 0.49, 0.12, 0.00, 0, -0.72, 0.52, 0.12, 0.16, -0.08],
      [0.35, 0.38, 0.07, 0.03, 0, -0.88, 0.44, 0.11, 0.14, -0.05],

      // --- MID CROWN SUPPORTING WAVE (Adds thick stepped golden ridges behind front row!) ---
      [-0.28, 0.58, 0.04, -0.12, 0, 0.36, 0.60, 0.13, -0.08, -0.14],
      [-0.16, 0.63, 0.06, -0.14, 0, 0.12, 0.67, 0.135, 0.06, -0.15],
      [-0.03, 0.65, 0.06, -0.15, 0, -0.08, 0.72, 0.14, 0.12, -0.16],
      [0.11, 0.64, 0.04, -0.15, 0, -0.28, 0.69, 0.135, 0.16, -0.15],
      [0.24, 0.60, 0.01, -0.14, 0, -0.48, 0.63, 0.13, 0.18, -0.13],
      [0.34, 0.51, -0.03, -0.10, 0, -0.70, 0.54, 0.12, 0.15, -0.10],
      [-0.36, 0.48, -0.02, -0.08, 0, 0.68, 0.50, 0.12, -0.12, -0.10],

      // --- BACK CROWN VOLUMETRIC FULLNESS (Clean 360° golden hair silhouette from behind!) ---
      [0.0, 0.62, -0.15, -0.42, 0, -0.06, 0.64, 0.145, 0.08, -0.18],
      [0.16, 0.59, -0.14, -0.40, 0, -0.32, 0.60, 0.135, 0.12, -0.17],
      [-0.16, 0.59, -0.14, -0.40, 0, 0.26, 0.60, 0.135, -0.06, -0.17],
      [0.30, 0.51, -0.14, -0.38, 0, -0.58, 0.54, 0.125, 0.12, -0.15],
      [-0.30, 0.51, -0.14, -0.38, 0, 0.54, 0.54, 0.125, -0.10, -0.15],
      [0.0, 0.46, -0.26, -0.74, 0, 0.0, 0.52, 0.15, 0.04, -0.14],
      [0.18, 0.42, -0.24, -0.70, 0, -0.32, 0.48, 0.13, 0.08, -0.13],
      [-0.18, 0.42, -0.24, -0.70, 0, 0.32, 0.48, 0.13, -0.06, -0.13],
      [0.0, 0.28, -0.30, -1.06, 0, 0.0, 0.40, 0.15, 0.0, -0.08]
    ];
    gHair.forEach(([x, y, z, rx, ry, rz, len, w, cxCurve, czCurve]) => {
      const l = makeGoldPlume(len, w, cxCurve, czCurve);
      l.position.set(x, y, z);
      l.rotation.set(rx, ry, rz);
      procHairGrp.add(l);
    });
    head.add(procHairGrp);
    extra.gilProcHair = procHairGrp;

    // 3. Flush R6 Torso (Swaps live between Form 1 Full Gold Armor <-> Form 2 Shirtless Babylonian Tattoos!)
    const torsoMesh = new THREE.Mesh(new THREE.BoxGeometry(1.04, 1.06, 0.52), matsF1.torsoMats);
    torsoMesh.position.y = 0.53;
    torsoMesh.castShadow = true;
    this.addInkOutline(torsoMesh, 1.035);
    torso.add(torsoMesh);
    extra.r6TorsoMesh = torsoMesh;

    // REAL PBR CLEARCOAT GOLD MATERIALS (Reflects Studio Sky Environment Map like real polished gold!)
    const pauldronGoldMain = new THREE.MeshPhysicalMaterial({
      color: 0xffd22b,
      emissive: 0x7a4e00,
      emissiveIntensity: 0.20,
      metalness: 0.72,
      roughness: 0.20,
      clearcoat: 0.90,
      clearcoatRoughness: 0.12,
      envMapIntensity: 1.45
    });
    const pauldronGoldRim = new THREE.MeshPhysicalMaterial({
      color: 0xd9960c,
      emissive: 0x5c3600,
      emissiveIntensity: 0.18,
      metalness: 0.75,
      roughness: 0.26,
      clearcoat: 0.75,
      clearcoatRoughness: 0.18,
      envMapIntensity: 1.35
    });
    const pauldronGoldSpike = new THREE.MeshPhysicalMaterial({
      color: 0xffe454,
      emissive: 0x8a5e00,
      emissiveIntensity: 0.22,
      metalness: 0.70,
      roughness: 0.16,
      clearcoat: 0.95,
      clearcoatRoughness: 0.10,
      envMapIntensity: 1.55
    });
    const navyArmorMat = new THREE.MeshPhysicalMaterial({
      color: 0x162038,
      emissive: 0x090e1c,
      emissiveIntensity: 0.18,
      metalness: 0.60,
      roughness: 0.28,
      clearcoat: 0.65,
      envMapIntensity: 1.25
    });

    // 3b. FORM 1 ONLY: REAL 3D SCULPTED EMBOSSED ARMOR PLATES ON CHEST & BACK (hides automatically in Form 2!)
    const f1CollarGrp = new THREE.Group();

    // Sleek golden neck collar ring + raised back neck guard
    const neckCollarRim = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.04, 8, 22), pauldronGoldRim);
    neckCollarRim.rotation.x = Math.PI / 2;
    neckCollarRim.position.set(0, 1.05, 0.0);
    f1CollarGrp.add(neckCollarRim);
    const backNeckGuard = new THREE.Mesh(
      new THREE.CylinderGeometry(0.39, 0.42, 0.16, 16, 1, true, Math.PI * 0.65, Math.PI * 0.7),
      pauldronGoldMain
    );
    backNeckGuard.position.set(0, 1.08, -0.02);
    f1CollarGrp.add(backNeckGuard);

    // --- FRONT 3D RAISED CHEST ARMOR PLATES ---
    // 2 Sculpted 3D Raised Golden Pectoral Plates (with crisp dark backing bevel!)
    [-1, 1].forEach((sd) => {
      const pecBack = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 14), navyArmorMat);
      pecBack.scale.set(0.25, 0.20, 0.055);
      pecBack.position.set(sd * 0.26, 0.77, 0.255);
      f1CollarGrp.add(pecBack);

      const pecPlate = new THREE.Mesh(new THREE.SphereGeometry(1, 22, 16), pauldronGoldMain);
      pecPlate.scale.set(0.235, 0.185, 0.085);
      pecPlate.position.set(sd * 0.26, 0.77, 0.268);
      pecPlate.rotation.y = sd * 0.12;
      pecPlate.castShadow = true;
      f1CollarGrp.add(pecPlate);

      // Raised 3D golden V-neck collar bevel rails framing neck
      const vRail = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.30, 0.06), pauldronGoldSpike);
      vRail.position.set(sd * 0.13, 0.92, 0.275);
      vRail.rotation.z = sd * 0.46;
      f1CollarGrp.add(vRail);
    });

    // Raised 3D Sculpted Golden Abdominal Cuirass Plate + Central Vertical Keel Ridge
    const absPlate = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.36, 0.075), pauldronGoldMain);
    absPlate.position.set(0, 0.41, 0.268);
    this.addInkOutline(absPlate, 1.03);
    f1CollarGrp.add(absPlate);

    const absDome = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 12), pauldronGoldMain);
    absDome.scale.set(0.38, 0.20, 0.065);
    absDome.position.set(0, 0.43, 0.285);
    f1CollarGrp.add(absDome);

    const centerRidge = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.44, 0.06), pauldronGoldRim);
    centerRidge.position.set(0, 0.46, 0.312);
    f1CollarGrp.add(centerRidge);

    // 3D Sculpted Dark-Navy Braided Y-Clasp Bow, Knot & Two Hanging Cords on Front Chest!
    const claspKnot = new THREE.Mesh(new THREE.SphereGeometry(0.062, 12, 10), navyArmorMat);
    claspKnot.scale.set(1.0, 1.0, 0.7);
    claspKnot.position.set(0, 0.71, 0.328);
    f1CollarGrp.add(claspKnot);
    [-1, 1].forEach((sd) => {
      const upperCord = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.042, 0.042), navyArmorMat);
      upperCord.position.set(sd * 0.10, 0.73, 0.322);
      upperCord.rotation.z = sd * 0.16;
      const hangCord = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.28, 0.036), navyArmorMat);
      hangCord.position.set(sd * 0.055, 0.56, 0.332);
      hangCord.rotation.z = sd * -0.18;
      f1CollarGrp.add(upperCord, hangCord);
    });

    // --- BACK 3D RAISED ARMOR PLATES ---
    // 2 Sculpted 3D Raised Golden Shoulder-Blade / Scapula Plates
    [-1, 1].forEach((sd) => {
      const backScap = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), pauldronGoldMain);
      backScap.scale.set(0.24, 0.20, 0.08);
      backScap.position.set(sd * 0.26, 0.78, -0.268);
      backScap.rotation.y = -sd * 0.10;
      backScap.castShadow = true;
      f1CollarGrp.add(backScap);
    });
    // Raised 3D Central Golden Spine Ridge on Back
    const spineRidge = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.78, 0.075), pauldronGoldRim);
    spineRidge.position.set(0, 0.58, -0.278);
    this.addInkOutline(spineRidge, 1.04);
    f1CollarGrp.add(spineRidge);
    // 3 Layered Horizontal Raised Sculpted Golden Back Plates stepping down to waist belt!
    [
      [0.62, 0.88, 0.13, -0.272],
      [0.46, 0.84, 0.13, -0.276],
      [0.30, 0.80, 0.14, -0.272]
    ].forEach(([by, bw, bh, bz]) => {
      const bp = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 0.068), pauldronGoldMain);
      bp.position.set(0, by, bz);
      this.addInkOutline(bp, 1.03);
      f1CollarGrp.add(bp);
    });

    torso.add(f1CollarGrp);
    extra.gilForm1Collar = f1CollarGrp;

    // Helper: Vertex-sculpted golden shoulder dome (sleek forged royal silhouette!)
    const createPauldronLeafGeo = (sideDir, radX, radY, radZ, archOut) => {
      const geo = new THREE.SphereGeometry(1, 28, 22);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        let vx = pos.getX(i);
        let vy = pos.getY(i);
        let vz = pos.getZ(i);

        // Smooth contoured almond-petal top crest curving cleanly into plump rounded dome!
        let taper = 1.0;
        if (vy > 0) {
          taper = Math.pow(Math.max(0.18, 1.0 - vy * 0.58), 0.42);
        } else {
          taper = 1.0 - Math.pow(Math.abs(vy), 2.1) * 0.22;
        }

        let nx = vx * taper * radX;
        let ny = vy * radY;
        let nz = vz * taper * radZ;

        if (vy > -0.15) {
          const t = (vy + 0.15) / 1.15;
          nx += sideDir * Math.pow(t, 1.55) * archOut;
        }
        if (vz > 0 && vy > -0.4 && vy < 0.65) {
          nz += Math.sin(((vy + 0.4) / 1.05) * Math.PI) * 0.055 * vz;
        }
        pos.setXYZ(i, nx, ny, nz);
      }
      geo.computeVertexNormals();
      return geo;
    };

    // 4. Flush R6 Arms (1:2:1 — 0.52 x 1.06 x 0.52) + Form 1 REFINED SCULPTED PAULDRONS + Form 2 Coiled Silver Chains & Ea!
    extra.gilForm1Pauldrons = [];
    [lArm, rArm].forEach((arm, idx) => {
      // Note: idx 0 = lArm (-X, viewer's LEFT = anatomical RIGHT arm!)
      //       idx 1 = rArm (+X, viewer's RIGHT = anatomical LEFT arm!)
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.52, 1.06, 0.52), idx === 0 ? matsF1.rightArmMat : matsF1.leftArmMat);
      m.position.y = -0.51;
      m.castShadow = true;
      this.addInkOutline(m, 1.04);
      arm.add(m);
      extra.armMeshes.push(m);

      // FORM 1 ONLY: REFINED FORGED GOLDEN PAULDRON (snug over shoulder, cleanly bridging to 3D chestplate!)
      const paulGrp = new THREE.Group();
      const sideDir = idx === 0 ? -1 : 1; // -X outer on lArm, +X outer on rArm

      // Layer 1: Main plump gleaming sculpted golden shoulder dome
      const mainShell = new THREE.Mesh(
        createPauldronLeafGeo(sideDir, 0.42, 0.38, 0.42, 0.16),
        pauldronGoldMain
      );
      mainShell.position.set(sideDir * 0.01, 0.08, 0.0);
      mainShell.castShadow = true;
      paulGrp.add(mainShell);

      // Layer 2: Outer layered sculpted golden crescent bevel
      const outerCrescent = new THREE.Mesh(
        createPauldronLeafGeo(sideDir, 0.44, 0.40, 0.36, 0.19),
        pauldronGoldRim
      );
      outerCrescent.position.set(sideDir * 0.07, 0.09, -0.02);
      paulGrp.add(outerCrescent);

      // Layer 3: Sculpted lower golden shoulder cuff hugging upper bicep cleanly
      const lowerCuff = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.048, 8, 18), pauldronGoldRim);
      lowerCuff.rotation.x = Math.PI / 2;
      lowerCuff.scale.set(1.08, 1.05, 0.85);
      lowerCuff.position.set(sideDir * 0.01, -0.17, 0.0);
      paulGrp.add(lowerCuff);

      // Layer 4: Inner upright curved golden shoulder flap neatly framing jaw/neck
      const innerFlap = new THREE.Mesh(
        createPauldronLeafGeo(-sideDir, 0.17, 0.25, 0.34, 0.025),
        pauldronGoldRim
      );
      innerFlap.position.set(-sideDir * 0.23, 0.11, 0.0);
      innerFlap.rotation.z = sideDir * 0.08;
      paulGrp.add(innerFlap);

      // Layer 5: 2 Sleek Forged Bright-Gold Wing-Spikes emerging cleanly from outer flank
      [
        [0.40, 0.02, -1.26, 0.27, 0.155],
        [0.42, -0.13, -1.66, 0.26, 0.155]
      ].forEach(([ox, oy, ang, len, rad]) => {
        const fin = new THREE.Mesh(new THREE.ConeGeometry(rad, len, 4), pauldronGoldSpike);
        fin.scale.set(1.0, 1.0, 0.36);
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

      // FORM 2 ONLY (Anatomical LEFT arm = rArm, idx 1, viewer's RIGHT): TIGHTLY-COILED INTERLOCKING 3D SILVER ENKIDU CHAINS!
      if (idx === 1) {
        const chainGrp = new THREE.Group();
        const steelChainMat = new THREE.MeshPhysicalMaterial({
          color: 0xd4dde8,
          emissive: 0x334155,
          emissiveIntensity: 0.16,
          metalness: 0.84,
          roughness: 0.24,
          clearcoat: 0.45,
          clearcoatRoughness: 0.22,
          envMapIntensity: 1.15
        });
        const linkGeo = new THREE.TorusGeometry(0.044, 0.014, 7, 14);
        linkGeo.scale(1.42, 0.72, 1.0);

        // Helper: rounded-square (superellipse) perimeter hugging the 0.52 x 0.52 arm snugly (ZERO floating gap!)
        const sampleArmPerimeter = (t, yBase, tiltSlope) => {
          const half = 0.278;
          const a = t * Math.PI * 2;
          const ca = Math.cos(a);
          const sa = Math.sin(a);
          // Superellipse exponent p=4.5 hugs flat arm faces tightly while clearing corners smoothly!
          const p = 2 / 4.5;
          const px = Math.sign(ca) * Math.pow(Math.abs(ca), p) * half;
          const pz = Math.sign(sa) * Math.pow(Math.abs(sa), p) * half;
          const py = yBase + px * tiltSlope;
          return new THREE.Vector3(px, py, pz);
        };

        const placeLink = (pos, nextPos, twistAlternator) => {
          const link = new THREE.Mesh(linkGeo, steelChainMat);
          link.position.copy(pos);
          const dir = nextPos.clone().sub(pos).normalize();
          const upRef = Math.abs(dir.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
          const side = new THREE.Vector3().crossVectors(upRef, dir).normalize();
          const orthoUp = new THREE.Vector3().crossVectors(dir, side).normalize();
          // Basis where local X = link length along chain tangent
          const m4 = new THREE.Matrix4().makeBasis(dir, orthoUp, side);
          link.quaternion.setFromRotationMatrix(m4);
          if (twistAlternator) link.rotateX(Math.PI * 0.5);
          link.castShadow = true;
          this.addInkOutline(link, 1.07);
          chainGrp.add(link);
        };

        // 4 snug alternating-slant diagonal coils wrapping the 0.52x0.52 bare left arm!
        const coils = [
          { y: -0.26, slope: -0.18 },
          { y: -0.43, slope:  0.16 },
          { y: -0.60, slope: -0.18 },
          { y: -0.77, slope:  0.15 }
        ];
        const linksPerCoil = 20;
        coils.forEach((coil, ci) => {
          for (let li = 0; li < linksPerCoil; li++) {
            const t0 = li / linksPerCoil;
            const t1 = (li + 1) / linksPerCoil;
            const p0 = sampleArmPerimeter(t0, coil.y, coil.slope);
            const p1 = sampleArmPerimeter(t1, coil.y, coil.slope);
            placeLink(p0, p1, (li + ci) % 2 === 1);
          }
        });

        // Crisp short trailing silver chain tail rising gently off outer-top shoulder (exact Form 2 silhouette!)
        const tailPts = [
          new THREE.Vector3(0.28, -0.14, -0.02),
          new THREE.Vector3(0.29, -0.02, -0.04),
          new THREE.Vector3(0.25,  0.09, -0.05),
          new THREE.Vector3(0.19,  0.19, -0.06),
          new THREE.Vector3(0.12,  0.28, -0.05),
          new THREE.Vector3(0.05,  0.36, -0.04),
          new THREE.Vector3(-0.02, 0.42, -0.03)
        ];
        for (let ti = 0; ti < tailPts.length - 1; ti++) {
          const mid = tailPts[ti].clone().add(tailPts[ti + 1]).multiplyScalar(0.5);
          placeLink(mid, tailPts[ti + 1], ti % 2 === 1);
        }

        chainGrp.visible = false;
        arm.add(chainGrp);
        extra.gilForm2Chains = chainGrp;
      }
    });

    // 5. Flush R6 Ornate Golden Armored Legs (1:2:1 — 0.52 x 1.06 x 0.52 with Dark-Navy Diamond Knee Guards!)
    [lLeg, rLeg].forEach((leg) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.52, 1.06, 0.52), matsF1.legMat);
      m.position.y = -0.53;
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
    extra.gilRoyalLower = royalLower;

    // 7. FORM 2 ONLY: SLEEK PBR CLEARCOAT 3D SPIKED GOLD NECKLACE COLLAR hugging cleanly around head.obj base!
    const f2Collar = new THREE.Group();
    const collarGoldMat = new THREE.MeshPhysicalMaterial({
      color: 0xf4c430,
      emissive: 0x925800,
      emissiveIntensity: 0.22,
      metalness: 0.72,
      roughness: 0.20,
      clearcoat: 0.85,
      clearcoatRoughness: 0.14,
      envMapIntensity: 1.15
    });
    const neckRing = new THREE.Mesh(new THREE.TorusGeometry(0.30, 0.032, 10, 24), collarGoldMat);
    neckRing.rotation.x = Math.PI / 2;
    neckRing.scale.set(1.12, 0.86, 1.0);
    neckRing.position.set(0, 1.068, 0.01);
    f2Collar.add(neckRing);

    // Helper: diamond-faceted PBR gold spike pointing downward/outward cleanly outside torso box (z=+-0.26, top y=1.06)!
    const addCollarSpike = (x, y, z, len, rad, rotX, rotY, rotZ) => {
      const geo = new THREE.ConeGeometry(rad, len, 4);
      geo.rotateY(Math.PI * 0.25);
      const sp = new THREE.Mesh(geo, collarGoldMat);
      sp.scale.set(1.0, 1.0, 0.56);
      sp.position.set(x, y, z);
      sp.rotation.order = 'YXZ';
      sp.rotation.set(rotX, rotY, rotZ);
      sp.castShadow = true;
      this.addInkOutline(sp, 1.05);
      f2Collar.add(sp);
    };

    // Front 5 spikes draping cleanly over sternum & upper chest (+0.02 outside z=0.26 front face!)
    addCollarSpike( 0.000, 0.905, 0.282, 0.34, 0.068, Math.PI - 0.05,  0.00,  0.00);
    addCollarSpike(-0.135, 0.955, 0.280, 0.25, 0.058, Math.PI - 0.07, -0.10, -0.18);
    addCollarSpike( 0.135, 0.955, 0.280, 0.25, 0.058, Math.PI - 0.07,  0.10,  0.18);
    addCollarSpike(-0.265, 0.990, 0.278, 0.21, 0.052, Math.PI - 0.09, -0.18, -0.34);
    addCollarSpike( 0.265, 0.990, 0.278, 0.21, 0.052, Math.PI - 0.09,  0.18,  0.34);

    // Flanking 4 upper collarbone/shoulder spikes fanning cleanly across top of torso (y >= 1.065, zero chest clip!)
    addCollarSpike(-0.365, 1.068, 0.205, 0.19, 0.048, Math.PI * 0.62, -0.58, -0.68);
    addCollarSpike( 0.365, 1.068, 0.205, 0.19, 0.048, Math.PI * 0.62,  0.58,  0.68);
    addCollarSpike(-0.405, 1.082, 0.040, 0.17, 0.044, Math.PI * 0.56, -1.25, -0.82);
    addCollarSpike( 0.405, 1.082, 0.040, 0.17, 0.044, Math.PI * 0.56,  1.25,  0.82);

    // Back 4 spikes draping cleanly over upper back (z = -0.278)
    addCollarSpike(-0.135, 0.985, -0.278, 0.19, 0.048, Math.PI + 0.07,  0.10, -0.14);
    addCollarSpike( 0.135, 0.985, -0.278, 0.19, 0.048, Math.PI + 0.07, -0.10,  0.14);
    addCollarSpike(-0.265, 1.005, -0.276, 0.16, 0.044, Math.PI + 0.09,  0.18, -0.28);
    addCollarSpike( 0.265, 1.005, -0.276, 0.16, 0.044, Math.PI + 0.09, -0.18,  0.28);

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

    // 8. ASYNC REAL ROBLOX STUDIO .OBJ / .MTL / .PNG MESHES FOR GILGAMESH (1:1 Authentic Geometry & Textures!)
    // Roblox faces -Z -> rotation.y = Math.PI faces +Z; Roblox Right(+X) -> lArm(-X), Roblox Left(-X) -> rArm(+X)!
    const eaPivot = new THREE.Vector3(-0.554, 5.40, -0.841);
    const loadPromise = Promise.all([
      this.loadRobloxObjPart('assets/models/gilgamesh/hair/', 'hair.obj', 'hair.mtl', { style: 'hair' }),
      this.loadRobloxObjPart('assets/models/gilgamesh/pauldron_right/', 'Rightshoulder.obj', 'Rightshoulder.mtl', { style: 'gold' }),
      this.loadRobloxObjPart('assets/models/gilgamesh/pauldron_left/', 'Leftshoulder.obj', 'Leftshoulder.mtl', { style: 'gold' }),
      this.loadRobloxObjPart('assets/models/gilgamesh/skirt/', 'Torso.obj', 'Torso.mtl', { style: 'gold' }),
      this.loadRobloxObjPart('assets/models/gilgamesh/ea/', 'EA.obj', 'EA.mtl', { style: 'ea', pivotOffset: eaPivot }),
      this.loadRobloxObjPart('assets/textures/gilgamesh/torso/', 'TO.obj', 'TO.mtl', { style: 'body' }),
      this.loadRobloxObjPart('assets/textures/gilgamesh/right_arm/', 'rightarrm.obj', 'rightarrm.mtl', { style: 'body' }),
      this.loadRobloxObjPart('assets/textures/gilgamesh/left_arm/', 'leftarm.obj', 'leftarm.mtl', { style: 'body' }),
      this.loadRobloxObjPart('assets/textures/gilgamesh/right_leg/', 'rightleg.obj', 'rightleg.mtl', { style: 'body' }),
      this.loadRobloxObjPart('assets/textures/gilgamesh/left_leg/', 'leftleg.obj', 'leftleg.mtl', { style: 'body' }),
      this.loadRobloxObjPart('assets/textures/gilgamesh/face/', 'head.obj', 'head.mtl', { style: 'head' }),
      this.loadGilgameshFaceImages()
    ]).then(([hairObj, paulRObj, paulLObj, armorSkirtObj, eaObj, torsoBodyObj, rArmBodyObj, lArmBodyObj, rLegBodyObj, lLegBodyObj, headObj]) => {
      if (headObj) {
        // Keep real Roblox head.mtl peach-tan skin texture (#e6b993) + curved-plane 4-expression face overlay cleanly on top!
        headObj.scale.setScalar(0.60);
        headObj.rotation.y = Math.PI;
        headObj.position.set(0, 0.30, 0);
        head.add(headObj);
        extra.gilObjRefs.headObj = headObj;
      }
      if (hairObj) {
        hairObj.scale.setScalar(0.58);
        hairObj.rotation.y = Math.PI;
        hairObj.position.set(0, 0.49, -0.035);
        head.add(hairObj);
        extra.gilObjRefs.hair = hairObj;
      }
      if (paulRObj) {
        paulRObj.scale.set(0.52, 0.53, 0.52);
        paulRObj.rotation.y = Math.PI;
        paulRObj.position.set(-0.104, -0.008, 0.002);
        lArm.add(paulRObj);
        extra.gilObjRefs.pauldronRight = paulRObj;
      }
      if (paulLObj) {
        paulLObj.scale.set(0.52, 0.53, 0.52);
        paulLObj.rotation.y = Math.PI;
        paulLObj.position.set(0.104, -0.008, 0.002);
        rArm.add(paulLObj);
        extra.gilObjRefs.pauldronLeft = paulLObj;
      }
      if (armorSkirtObj) {
        armorSkirtObj.scale.set(0.52, 0.53, 0.52);
        armorSkirtObj.rotation.y = Math.PI;
        armorSkirtObj.position.set(-0.007, 0.183, -0.033);
        torso.add(armorSkirtObj);
        extra.gilObjRefs.armorSkirt = armorSkirtObj;
      }
      if (eaObj) {
        eaObj.scale.setScalar(0.36);
        eaObj.rotation.set(Math.PI * 0.48, Math.PI, 0);
        eaObj.position.set(0, -1.04, 0.24);
        eaObj.visible = false;
        // Keep all EA.obj segments locked solidly together in their exact Roblox relative positions!
        extra.eaSpinSegments = [];
        lArm.add(eaObj);
        extra.gilObjRefs.ea = eaObj;
      }
      if (torsoBodyObj) {
        torsoBodyObj.scale.set(0.52, 0.53, 0.52);
        torsoBodyObj.rotation.y = Math.PI;
        torsoBodyObj.position.set(0, 0.53, 0);
        torso.add(torsoBodyObj);
        extra.gilObjRefs.torsoBody = torsoBodyObj;
      }
      if (rArmBodyObj) {
        rArmBodyObj.scale.set(0.52, 0.53, 0.52);
        rArmBodyObj.rotation.y = Math.PI;
        rArmBodyObj.position.set(0, -0.51, 0);
        lArm.add(rArmBodyObj);
        extra.gilObjRefs.rightArmBody = rArmBodyObj;
      }
      if (lArmBodyObj) {
        lArmBodyObj.scale.set(0.52, 0.53, 0.52);
        lArmBodyObj.rotation.y = Math.PI;
        lArmBodyObj.position.set(0, -0.51, 0);
        rArm.add(lArmBodyObj);
        extra.gilObjRefs.leftArmBody = lArmBodyObj;
      }
      if (rLegBodyObj) {
        rLegBodyObj.scale.set(0.52, 0.53, 0.52);
        rLegBodyObj.rotation.y = Math.PI;
        rLegBodyObj.position.set(0, -0.53, 0);
        lLeg.add(rLegBodyObj);
        extra.gilObjRefs.rightLegBody = rLegBodyObj;
      }
      if (lLegBodyObj) {
        lLegBodyObj.scale.set(0.52, 0.53, 0.52);
        lLegBodyObj.rotation.y = Math.PI;
        lLegBodyObj.position.set(0, -0.53, 0);
        rLeg.add(lLegBodyObj);
        extra.gilObjRefs.leftLegBody = lLegBodyObj;
      }

      this.syncGilgameshObjVisibility(extra, extra.gilFormIndex || 0);
      if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
        window.dispatchEvent(new CustomEvent('anime-assets-ready', { detail: { charId: 'gilgamesh' } }));
      }
    });
    this.pendingAssetPromises.push(loadPromise);
  }

  // ---- 5. SUNG JIN-WOO — 1:1 ABA HEAD (GLOWING VIOLET EYES + SHAGGY BLACK HAIR) + FULL 7-STAGE R6 BODY! ----
  createJinWooFace(awakened = false) {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 512;
    const ctx = c.getContext('2d');

    const e = document.createElement('canvas');
    e.width = 512; e.height = 512;
    const ectx = e.getContext('2d');
    ectx.fillStyle = '#000000';
    ectx.fillRect(0, 0, 512, 512);

    const cx = 256;

    // 1. Warm matte tan-peach skin matching exact ABA close-up reference (#c89f79)
    ctx.fillStyle = '#c89f79';
    ctx.fillRect(0, 0, 512, 512);

    // Soft warm jawline contour shading along chin
    const jawG = ctx.createLinearGradient(0, 412, 0, 512);
    jawG.addColorStop(0, 'rgba(104, 62, 36, 0)');
    jawG.addColorStop(1, 'rgba(92, 52, 28, 0.28)');
    ctx.fillStyle = jawG;
    ctx.fillRect(0, 412, 512, 100);

    // Subtle dark cast shadow beneath the heavy shaggy bangs across forehead & upper eyes
    const bangShadow = ctx.createLinearGradient(0, 145, 0, 266);
    bangShadow.addColorStop(0, 'rgba(12, 10, 18, 0.42)');
    bangShadow.addColorStop(0.65, 'rgba(18, 12, 24, 0.22)');
    bangShadow.addColorStop(1, 'rgba(18, 12, 24, 0)');
    ctx.fillStyle = bangShadow;
    ctx.fillRect(0, 145, 512, 121);

    // Pitch-black top hairline cap so zero skin peeks between crown locks
    ctx.fillStyle = '#09090d';
    ctx.fillRect(0, 0, 512, 148);

    // 2. Calm serious dark eyebrows (mostly veiled under bangs, subtly peeking through right-eye slit!)
    ctx.fillStyle = '#3c261c';
    [-1, 1].forEach((s) => {
      ctx.beginPath();
      ctx.moveTo(cx + s * 14, 232);
      ctx.lineTo(cx + s * 72, 222);
      ctx.lineTo(cx + s * 74, 228);
      ctx.lineTo(cx + s * 16, 238);
      ctx.closePath();
      ctx.fill();
    });

    // 3. Signature Cold Glowing Violet-White Shadow Monarch Eyes (intensifies further in Stage 4+!)
    [-1, 1].forEach((s) => {
      const ex = cx + s * 45;
      const ey = 258;
      const auraR = awakened ? 42 : 34;

      // Radiant lavender-violet aura bleeding gently around the eye socket
      const auraG = ctx.createRadialGradient(ex, ey + 2, 4, ex, ey + 2, auraR);
      auraG.addColorStop(0, awakened ? 'rgba(233, 213, 255, 0.88)' : 'rgba(216, 180, 254, 0.72)');
      auraG.addColorStop(0.45, awakened ? 'rgba(168, 85, 247, 0.62)' : 'rgba(168, 85, 247, 0.46)');
      auraG.addColorStop(1, 'rgba(168, 85, 247, 0)');
      ctx.fillStyle = auraG;
      ctx.fillRect(ex - auraR - 2, ey - auraR, auraR * 2 + 4, auraR * 2 + 4);

      // Narrow, sharp luminous sclera
      ctx.fillStyle = '#f5f0ff';
      ctx.beginPath();
      ctx.moveTo(ex - s * 25, ey + 1);
      ctx.lineTo(ex + s * 28, ey - 7);
      ctx.lineTo(ex + s * 23, ey + 11);
      ctx.lineTo(ex - s * 20, ey + 11);
      ctx.closePath();
      ctx.fill();

      // Luminous violet-purple iris + intense white-hot pupil core
      const irisG = ctx.createRadialGradient(ex, ey + 2, 1.5, ex, ey + 2, 14.5);
      irisG.addColorStop(0.0, '#ffffff');
      irisG.addColorStop(0.36, '#faf5ff');
      irisG.addColorStop(0.62, '#c084fc');
      irisG.addColorStop(0.86, '#9333ea');
      irisG.addColorStop(1.0, 'rgba(107, 33, 168, 0.15)');
      ctx.fillStyle = irisG;
      ctx.beginPath();
      ctx.arc(ex, ey + 2, 14.5, 0, Math.PI * 2);
      ctx.fill();

      // Crisp violet-white light-flare streak horizontally across the glowing pupil
      const flareW = awakened ? 26 : 20;
      const flareG = ctx.createLinearGradient(ex - flareW, ey + 2, ex + flareW, ey + 2);
      flareG.addColorStop(0, 'rgba(192, 132, 252, 0)');
      flareG.addColorStop(0.3, 'rgba(233, 213, 255, 0.88)');
      flareG.addColorStop(0.5, '#ffffff');
      flareG.addColorStop(0.7, 'rgba(233, 213, 255, 0.88)');
      flareG.addColorStop(1, 'rgba(192, 132, 252, 0)');
      ctx.fillStyle = flareG;
      ctx.fillRect(ex - flareW, ey - 1.5, flareW * 2, 6.5);

      // Sharp dark upper lash line casting cold menacing shadow
      ctx.fillStyle = '#0e0a14';
      ctx.beginPath();
      ctx.moveTo(ex - s * 27, ey - 1);
      ctx.lineTo(ex + s * 30, ey - 10);
      ctx.lineTo(ex + s * 28, ey - 2);
      ctx.lineTo(ex - s * 24, ey + 3);
      ctx.closePath();
      ctx.fill();

      // Soft muted violet-brown lower eyelid line
      ctx.strokeStyle = 'rgba(72, 46, 86, 0.58)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(ex - s * 19, ey + 12);
      ctx.lineTo(ex + s * 21, ey + 11.5);
      ctx.stroke();

      // --- Matching Emissive Glow Map (makes ONLY the violet-white eyes glow in 3D!) ---
      const eg = ectx.createRadialGradient(ex, ey + 2, 2, ex, ey + 2, awakened ? 32 : 26);
      eg.addColorStop(0.0, '#ffffff');
      eg.addColorStop(0.28, '#f3e8ff');
      eg.addColorStop(0.54, '#c084fc');
      eg.addColorStop(0.80, '#7c3aed');
      eg.addColorStop(1.0, '#000000');
      ectx.fillStyle = eg;
      ectx.beginPath();
      ectx.ellipse(ex, ey + 2, awakened ? 30 : 25, awakened ? 17 : 14, 0, 0, Math.PI * 2);
      ectx.fill();
    });

    // 4. Clean thin vertical center nose bridge shadow (exact match to photo!)
    const ng = ctx.createLinearGradient(cx, 296, cx, 354);
    ng.addColorStop(0, 'rgba(110, 66, 40, 0.12)');
    ng.addColorStop(0.35, 'rgba(104, 62, 36, 0.72)');
    ng.addColorStop(0.85, 'rgba(96, 56, 32, 0.80)');
    ng.addColorStop(1, 'rgba(96, 56, 32, 0.15)');
    ctx.fillStyle = ng;
    ctx.beginPath();
    ctx.moveTo(cx - 2.0, 298);
    ctx.lineTo(cx + 2.2, 298);
    ctx.lineTo(cx + 2.8, 352);
    ctx.lineTo(cx - 2.6, 352);
    ctx.closePath();
    ctx.fill();

    // 5. Calm, stoic flat-neutral closed mouth + subtle centered lower-lip shadow!
    ctx.strokeStyle = '#744c34';
    ctx.lineWidth = 3.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - 22, 388);
    ctx.quadraticCurveTo(cx, 384, cx + 22, 388);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(108, 66, 42, 0.72)';
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(cx - 8, 401);
    ctx.lineTo(cx + 8, 401);
    ctx.stroke();

    const map = this.setSRGB(new THREE.CanvasTexture(c));
    const emissiveMap = this.setSRGB(new THREE.CanvasTexture(e));
    return { map, emissiveMap };
  }

  createJinWooFaceMaterial(awakened = false) {
    const f = this.createJinWooFace(awakened);
    return new THREE.MeshStandardMaterial({
      map: f.map,
      emissive: new THREE.Color(0xffffff),
      emissiveMap: f.emissiveMap,
      emissiveIntensity: awakened ? 1.85 : 1.40,
      roughness: 0.86,
      metalness: 0.0,
      envMapIntensity: 0.25
    });
  }

  createJinWooMaterials(stage = 0) {
    const st = Math.max(0, Math.min(6, stage | 0));
    if (this.jinwooMatCache && this.jinwooMatCache[st]) {
      return this.jinwooMatCache[st];
    }

    const mkCloth = (drawFn, drawBumpFn = null) => {
      const c = document.createElement('canvas'); c.width = 512; c.height = 512;
      const ctx = c.getContext('2d');
      drawFn(ctx);
      const tex = this.setSRGB(new THREE.CanvasTexture(c));
      let bumpTex = null;
      if (drawBumpFn) {
        const bc = document.createElement('canvas'); bc.width = 256; bc.height = 256;
        const bctx = bc.getContext('2d');
        bctx.fillStyle = '#808080'; bctx.fillRect(0, 0, 256, 256);
        drawBumpFn(bctx);
        bumpTex = new THREE.CanvasTexture(bc);
        bumpTex.needsUpdate = true;
      }
      return new THREE.MeshStandardMaterial({
        map: tex,
        bumpMap: bumpTex,
        bumpScale: bumpTex ? 0.014 : 0,
        roughness: 0.80,
        metalness: 0.04,
        envMapIntensity: 0.34
      });
    };

    const mkMonarchArmor = (drawFn) => {
      const c = document.createElement('canvas'); c.width = 512; c.height = 512;
      const ctx = c.getContext('2d');
      const e = document.createElement('canvas'); e.width = 512; e.height = 512;
      const ectx = e.getContext('2d');
      ectx.fillStyle = '#000000'; ectx.fillRect(0, 0, 512, 512);
      const b = document.createElement('canvas'); b.width = 512; b.height = 512;
      const bctx = b.getContext('2d');
      bctx.fillStyle = '#808080'; bctx.fillRect(0, 0, 512, 512);

      const drawGlowCrack = (pts, w = 10) => {
        const strokePts = (g, col, lw) => {
          g.strokeStyle = col; g.lineWidth = lw; g.lineCap = 'round'; g.lineJoin = 'round';
          g.beginPath();
          pts.forEach((p, i) => { if (i === 0) g.moveTo(p[0], p[1]); else g.lineTo(p[0], p[1]); });
          g.stroke();
        };
        strokePts(ctx, 'rgba(139, 92, 246, 0.55)', w * 2.1);
        strokePts(ctx, '#c084fc', w);
        strokePts(ctx, '#faf5ff', Math.max(2.5, w * 0.42));
        strokePts(ectx, '#9333ea', w * 1.6);
        strokePts(ectx, '#e9d5ff', w * 0.8);
        strokePts(ectx, '#ffffff', Math.max(2.2, w * 0.35));
        strokePts(bctx, '#282828', w * 1.2);
      };

      drawFn(ctx, ectx, bctx, drawGlowCrack);

      const map = this.setSRGB(new THREE.CanvasTexture(c));
      const emissiveMap = this.setSRGB(new THREE.CanvasTexture(e));
      const bumpMap = new THREE.CanvasTexture(b);
      bumpMap.needsUpdate = true;

      return new THREE.MeshStandardMaterial({
        map,
        bumpMap,
        bumpScale: 0.024,
        emissive: new THREE.Color(0xffffff),
        emissiveMap,
        emissiveIntensity: st === 6 ? 1.62 : 1.48,
        roughness: 0.28,
        metalness: 0.64,
        envMapIntensity: 1.05
      });
    };

    const drawClothFoldsBump = (bctx) => {
      bctx.strokeStyle = '#565656'; bctx.lineWidth = 4;
      for (let i = 0; i < 6; i++) {
        bctx.beginPath();
        bctx.moveTo(18 + i * 38, 22); bctx.quadraticCurveTo(34 + i * 36, 128, 14 + i * 40, 232);
        bctx.stroke();
      }
    };

    const skinERank = '#d6ad8a';
    const skinTone = '#c89f79';
    let result;

    if (st === 0) {
      // === STAGE 0: E RANK HUNTER (1:1 ABA Wiki: Royal-Blue Hoodie + Black Drawstrings + Olive Backpack Straps + Striped Hem + Green/White Sneakers) ===
      const sideBlue = new THREE.MeshStandardMaterial({ color: 0x225a9c, roughness: 0.82, metalness: 0.02, envMapIntensity: 0.32 });
      const torsoFront = mkCloth((ctx) => {
        const g = ctx.createLinearGradient(0, 0, 512, 512);
        g.addColorStop(0, '#2a6bb8'); g.addColorStop(0.5, '#22599c'); g.addColorStop(1, '#1c4a82');
        ctx.fillStyle = g; ctx.fillRect(0, 0, 512, 512);
        // Subtle tan neck & folded hoodie collar opening
        ctx.fillStyle = skinERank;
        ctx.beginPath(); ctx.moveTo(192, 0); ctx.lineTo(320, 0); ctx.lineTo(256, 56); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#0c182c'; ctx.lineWidth = 10;
        ctx.beginPath(); ctx.moveTo(164, 0); ctx.quadraticCurveTo(256, 98, 348, 0); ctx.stroke();
        // Bold comic cloth V-drape fold lines across chest & waist
        ctx.strokeStyle = '#0f2342'; ctx.lineWidth = 7; ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(135, 118); ctx.quadraticCurveTo(256, 206, 375, 118);
        ctx.moveTo(118, 232); ctx.quadraticCurveTo(240, 296, 384, 214);
        ctx.moveTo(126, 326); ctx.quadraticCurveTo(256, 376, 392, 314);
        ctx.moveTo(188, 368); ctx.lineTo(324, 368);
        ctx.stroke();
        // Black hood drawstrings hanging down center chest
        ctx.strokeStyle = '#0d111a'; ctx.lineWidth = 9;
        ctx.beginPath();
        ctx.moveTo(222, 62); ctx.quadraticCurveTo(212, 134, 218, 198);
        ctx.moveTo(290, 62); ctx.quadraticCurveTo(302, 134, 294, 192);
        ctx.stroke();
        // Iconic OLIVE-GREEN BACKPACK STRAPS over both shoulders!
        [-1, 1].forEach((s) => {
          ctx.fillStyle = '#3f5f3a';
          ctx.strokeStyle = '#142112'; ctx.lineWidth = 8;
          ctx.beginPath();
          ctx.moveTo(256 + s * 158, 0);
          ctx.lineTo(256 + s * 222, 0);
          ctx.quadraticCurveTo(256 + s * 212, 236, 256 + s * 246, 404);
          ctx.lineTo(256 + s * 184, 404);
          ctx.quadraticCurveTo(256 + s * 148, 236, 256 + s * 158, 0);
          ctx.closePath();
          ctx.fill(); ctx.stroke();
          // Strap buckle detail
          ctx.fillStyle = '#1f2937';
          ctx.fillRect(256 + s * (s > 0 ? 182 : 226), 278, 44, 24);
        });
        // Dark-grey & white horizontal striped ribbed hoodie hem
        ctx.fillStyle = '#2c3340'; ctx.fillRect(0, 424, 512, 88);
        ctx.fillStyle = '#cbd5e1';
        [436, 458, 480].forEach((sy) => ctx.fillRect(0, sy, 512, 9));
        ctx.strokeStyle = '#090c14'; ctx.lineWidth = 12; ctx.strokeRect(6, 6, 500, 500);
      }, drawClothFoldsBump);

      const torsoBack = mkCloth((ctx) => {
        ctx.fillStyle = '#22599c'; ctx.fillRect(0, 0, 512, 512);
        // Folded hoodie hood at upper back
        ctx.fillStyle = '#1b477e'; ctx.fillRect(120, 0, 272, 118);
        ctx.strokeStyle = '#0c182c'; ctx.lineWidth = 9; ctx.strokeRect(120, 4, 272, 114);
        // Olive-green Hunter Backpack on back!
        ctx.fillStyle = '#3f5f3a'; ctx.fillRect(72, 112, 368, 304);
        ctx.strokeStyle = '#142112'; ctx.lineWidth = 10; ctx.strokeRect(72, 112, 368, 304);
        ctx.fillStyle = '#324c2e'; ctx.fillRect(108, 268, 296, 118);
        ctx.strokeRect(108, 268, 296, 118);
        // Striped hem
        ctx.fillStyle = '#2c3340'; ctx.fillRect(0, 424, 512, 88);
        ctx.fillStyle = '#cbd5e1';
        [436, 458, 480].forEach((sy) => ctx.fillRect(0, sy, 512, 9));
        ctx.strokeStyle = '#090c14'; ctx.lineWidth = 12; ctx.strokeRect(6, 6, 500, 500);
      }, drawClothFoldsBump);

      const armMat = mkCloth((ctx) => {
        ctx.fillStyle = '#2561a8'; ctx.fillRect(0, 0, 512, 376);
        ctx.strokeStyle = '#0f2342'; ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.moveTo(40, 148); ctx.quadraticCurveTo(256, 198, 472, 136);
        ctx.moveTo(48, 266); ctx.quadraticCurveTo(256, 308, 464, 252);
        ctx.stroke();
        // Striped dark/light cuff
        ctx.fillStyle = '#2c3340'; ctx.fillRect(0, 356, 512, 54);
        ctx.fillStyle = '#cbd5e1'; ctx.fillRect(0, 368, 512, 9); ctx.fillRect(0, 388, 512, 9);
        // Warm tan hand
        ctx.fillStyle = skinERank; ctx.fillRect(0, 410, 512, 102);
        ctx.strokeStyle = '#090c14'; ctx.lineWidth = 10; ctx.strokeRect(5, 5, 502, 502);
      }, drawClothFoldsBump);

      const legMat = mkCloth((ctx) => {
        // Dark navy baggy pants
        ctx.fillStyle = '#1e2444'; ctx.fillRect(0, 0, 512, 404);
        ctx.strokeStyle = '#0d1124'; ctx.lineWidth = 9;
        ctx.beginPath();
        ctx.moveTo(148, 24); ctx.lineTo(176, 384);
        ctx.moveTo(364, 24); ctx.lineTo(336, 384);
        ctx.moveTo(48, 232); ctx.quadraticCurveTo(256, 262, 464, 232);
        ctx.stroke();
        // Iconic Forest-Green, Grey & White E-Rank Sneakers!
        ctx.fillStyle = '#366846'; ctx.fillRect(0, 404, 512, 108);
        ctx.fillStyle = '#94a3b8'; ctx.fillRect(88, 416, 336, 48);
        ctx.fillStyle = '#f8fafc'; ctx.fillRect(0, 476, 512, 36);
        ctx.strokeStyle = '#090c14'; ctx.lineWidth = 10; ctx.strokeRect(5, 5, 502, 502);
      }, drawClothFoldsBump);

      result = { torsoMats: [sideBlue, sideBlue, sideBlue, sideBlue, torsoFront, torsoBack], armMat, legMat, coatBase: sideBlue };
    } else if (st === 1) {
      // === STAGE 1: UNDERDOG (1:1 ABA Wiki: Open Medium-Blue Jacket over Black Tee + Rolled Sleeves w/ Tan Forearms + Blue Jeans) ===
      const sideBlue = new THREE.MeshStandardMaterial({ color: 0x2a76c4, roughness: 0.78, metalness: 0.04, envMapIntensity: 0.35 });
      const torsoFront = mkCloth((ctx) => {
        // Fitted charcoal-black t-shirt center
        ctx.fillStyle = '#141720'; ctx.fillRect(0, 0, 512, 512);
        ctx.fillStyle = skinTone;
        ctx.beginPath(); ctx.moveTo(192, 0); ctx.lineTo(320, 0); ctx.lineTo(256, 48); ctx.closePath(); ctx.fill();
        // Open medium-bright blue jacket halves + sky-blue lapel trim
        ctx.fillStyle = '#2b78c6';
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(174, 0); ctx.lineTo(148, 512); ctx.lineTo(0, 512); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.moveTo(512, 0); ctx.lineTo(338, 0); ctx.lineTo(364, 512); ctx.lineTo(512, 512); ctx.closePath(); ctx.fill();
        // Crisp light-blue lapel edges & black comic outlines
        ctx.strokeStyle = '#7dd3fc'; ctx.lineWidth = 14;
        ctx.beginPath(); ctx.moveTo(166, 0); ctx.lineTo(140, 512); ctx.moveTo(346, 0); ctx.lineTo(372, 512); ctx.stroke();
        ctx.strokeStyle = '#0b192c'; ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.moveTo(176, 0); ctx.lineTo(150, 512);
        ctx.moveTo(336, 0); ctx.lineTo(362, 512);
        ctx.moveTo(20, 290); ctx.lineTo(120, 340);
        ctx.moveTo(492, 290); ctx.lineTo(392, 340);
        ctx.stroke();
        ctx.strokeStyle = '#090c14'; ctx.lineWidth = 12; ctx.strokeRect(6, 6, 500, 500);
      }, drawClothFoldsBump);

      const torsoBack = mkCloth((ctx) => {
        ctx.fillStyle = '#2b78c6'; ctx.fillRect(0, 0, 512, 512);
        ctx.strokeStyle = '#0f2744'; ctx.lineWidth = 9;
        ctx.beginPath(); ctx.moveTo(0, 128); ctx.lineTo(512, 128); ctx.moveTo(256, 128); ctx.lineTo(256, 480); ctx.stroke();
        ctx.strokeStyle = '#090c14'; ctx.lineWidth = 12; ctx.strokeRect(6, 6, 500, 500);
      }, drawClothFoldsBump);

      const armMat = mkCloth((ctx) => {
        // Rolled blue jacket sleeve -> light-blue cuff -> bare muscular tan forearm!
        ctx.fillStyle = '#2b78c6'; ctx.fillRect(0, 0, 512, 316);
        ctx.fillStyle = '#7dd3fc'; ctx.fillRect(0, 294, 512, 26);
        ctx.strokeStyle = '#0b192c'; ctx.lineWidth = 8; ctx.strokeRect(4, 294, 504, 26);
        ctx.fillStyle = skinTone; ctx.fillRect(0, 320, 512, 192);
        ctx.strokeStyle = '#6b4228'; ctx.lineWidth = 6;
        ctx.beginPath(); ctx.moveTo(164, 342); ctx.lineTo(188, 444); ctx.moveTo(348, 342); ctx.lineTo(324, 444); ctx.stroke();
        ctx.strokeStyle = '#090c14'; ctx.lineWidth = 10; ctx.strokeRect(5, 5, 502, 502);
      }, drawClothFoldsBump);

      const legMat = mkCloth((ctx) => {
        // Vibrant cobalt-blue denim jeans with bold comic knee folds
        ctx.fillStyle = '#2556b8'; ctx.fillRect(0, 0, 512, 412);
        ctx.strokeStyle = '#0c1c42'; ctx.lineWidth = 9;
        ctx.beginPath();
        ctx.moveTo(76, 168); ctx.quadraticCurveTo(256, 224, 436, 168);
        ctx.moveTo(64, 272); ctx.quadraticCurveTo(256, 318, 448, 272);
        ctx.moveTo(256, 20); ctx.lineTo(256, 148);
        ctx.stroke();
        // Dark brown/charcoal laced boots
        ctx.fillStyle = '#272324'; ctx.fillRect(0, 412, 512, 100);
        ctx.strokeStyle = '#78716c'; ctx.lineWidth = 8;
        ctx.beginPath(); ctx.moveTo(140, 436); ctx.lineTo(372, 436); ctx.moveTo(140, 468); ctx.lineTo(372, 468); ctx.stroke();
        ctx.strokeStyle = '#090c14'; ctx.lineWidth = 10; ctx.strokeRect(5, 5, 502, 502);
      }, drawClothFoldsBump);

      result = { torsoMats: [sideBlue, sideBlue, sideBlue, sideBlue, torsoFront, torsoBack], armMat, legMat, coatBase: sideBlue };
    } else if (st === 2) {
      // === STAGE 2: NECROMANCER (1:1 ABA Wiki: Deep Cobalt-Navy Hoodie + Crisp Drawstrings + Jet-Black Pants + Black/White Sneakers) ===
      const sideNavy = new THREE.MeshStandardMaterial({ color: 0x1a4484, roughness: 0.80, metalness: 0.04, envMapIntensity: 0.34 });
      const torsoFront = mkCloth((ctx) => {
        const g = ctx.createLinearGradient(0, 0, 512, 512);
        g.addColorStop(0, '#1f4f96'); g.addColorStop(0.55, '#173e78'); g.addColorStop(1, '#112e5c');
        ctx.fillStyle = g; ctx.fillRect(0, 0, 512, 512);
        ctx.fillStyle = skinTone;
        ctx.beginPath(); ctx.moveTo(206, 0); ctx.lineTo(306, 0); ctx.lineTo(256, 40); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#081326'; ctx.lineWidth = 10;
        ctx.beginPath(); ctx.moveTo(154, 0); ctx.quadraticCurveTo(256, 92, 358, 0); ctx.stroke();
        // Crisp light-grey/white hood drawstrings
        ctx.strokeStyle = '#dbeafe'; ctx.lineWidth = 9; ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(214, 58); ctx.quadraticCurveTo(206, 146, 214, 218);
        ctx.moveTo(298, 58); ctx.quadraticCurveTo(306, 146, 298, 212);
        ctx.stroke();
        // Bold comic hoodie crease shading
        ctx.strokeStyle = '#0a1830'; ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.moveTo(78, 178); ctx.quadraticCurveTo(212, 260, 424, 152);
        ctx.moveTo(86, 294); ctx.quadraticCurveTo(256, 358, 434, 272);
        ctx.moveTo(132, 384); ctx.lineTo(380, 384);
        ctx.stroke();
        ctx.fillStyle = '#0f254a'; ctx.fillRect(0, 444, 512, 68);
        ctx.strokeStyle = '#070a12'; ctx.lineWidth = 12; ctx.strokeRect(6, 6, 500, 500);
      }, drawClothFoldsBump);

      const torsoBack = mkCloth((ctx) => {
        ctx.fillStyle = '#173e78'; ctx.fillRect(0, 0, 512, 512);
        ctx.fillStyle = '#123160'; ctx.fillRect(114, 0, 284, 128);
        ctx.strokeStyle = '#081326'; ctx.lineWidth = 10; ctx.strokeRect(114, 4, 284, 124);
        ctx.fillStyle = '#0f254a'; ctx.fillRect(0, 444, 512, 68);
        ctx.strokeStyle = '#070a12'; ctx.lineWidth = 12; ctx.strokeRect(6, 6, 500, 500);
      }, drawClothFoldsBump);

      const armMat = mkCloth((ctx) => {
        ctx.fillStyle = '#1c498c'; ctx.fillRect(0, 0, 512, 386);
        ctx.strokeStyle = '#0a1830'; ctx.lineWidth = 8;
        ctx.beginPath(); ctx.moveTo(42, 184); ctx.quadraticCurveTo(256, 224, 470, 174); ctx.stroke();
        ctx.fillStyle = '#0f254a'; ctx.fillRect(0, 352, 512, 42);
        ctx.fillStyle = skinTone; ctx.fillRect(0, 394, 512, 118);
        ctx.strokeStyle = '#070a12'; ctx.lineWidth = 10; ctx.strokeRect(5, 5, 502, 502);
      }, drawClothFoldsBump);

      const legMat = mkCloth((ctx) => {
        ctx.fillStyle = '#12141c'; ctx.fillRect(0, 0, 512, 418);
        ctx.strokeStyle = '#252938'; ctx.lineWidth = 7;
        ctx.beginPath(); ctx.moveTo(158, 36); ctx.lineTo(176, 392); ctx.moveTo(354, 36); ctx.lineTo(336, 392); ctx.stroke();
        // Black sneakers with crisp white sole & toe highlights
        ctx.fillStyle = '#0b0c12'; ctx.fillRect(0, 418, 512, 94);
        ctx.fillStyle = '#e2e8f0'; ctx.fillRect(0, 480, 512, 32);
        ctx.fillStyle = '#94a3b8'; ctx.fillRect(142, 442, 228, 22);
        ctx.strokeStyle = '#05060a'; ctx.lineWidth = 10; ctx.strokeRect(5, 5, 502, 502);
      }, drawClothFoldsBump);

      result = { torsoMats: [sideNavy, sideNavy, sideNavy, sideNavy, torsoFront, torsoBack], armMat, legMat, coatBase: sideNavy };
    } else if (st === 3) {
      // === STAGE 3: ANT KILLER (1:1 ABA Wiki: Open Pitch-Black Trenchcoat + Pushed-Up Sleeves w/ Tan Forearms + Rumpled White Shirt + Collarbone!) ===
      const coatBlack = new THREE.MeshStandardMaterial({ color: 0x0d0e14, roughness: 0.72, metalness: 0.08, envMapIntensity: 0.36 });
      const torsoFront = mkCloth((ctx) => {
        // Untucked rumpled crisp white button-up shirt in center
        ctx.fillStyle = '#e8edf5'; ctx.fillRect(118, 0, 276, 466);
        // Open collar showing sculpted tan neck & collarbone linework
        ctx.fillStyle = skinTone;
        ctx.beginPath(); ctx.moveTo(176, 0); ctx.lineTo(336, 0); ctx.lineTo(256, 86); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#5c3822'; ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(206, 26); ctx.quadraticCurveTo(234, 46, 250, 44);
        ctx.moveTo(306, 26); ctx.quadraticCurveTo(278, 46, 262, 44);
        ctx.stroke();
        // Crisp black-ink horizontal rumpled shirt folds (1:1 match to Jeju Island Ant Killer!)
        ctx.strokeStyle = '#1e2430'; ctx.lineWidth = 6.5; ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(156, 118); ctx.quadraticCurveTo(256, 146, 356, 114);
        ctx.moveTo(144, 194); ctx.quadraticCurveTo(256, 224, 368, 186);
        ctx.moveTo(148, 276); ctx.quadraticCurveTo(256, 304, 364, 270);
        ctx.moveTo(152, 356); ctx.quadraticCurveTo(256, 384, 360, 350);
        ctx.moveTo(164, 424); ctx.quadraticCurveTo(256, 446, 348, 418);
        ctx.stroke();
        // Wide open pitch-black trenchcoat panels on left & right
        ctx.fillStyle = '#0c0d12';
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(156, 0); ctx.lineTo(132, 512); ctx.lineTo(0, 512); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.moveTo(512, 0); ctx.lineTo(356, 0); ctx.lineTo(380, 512); ctx.lineTo(512, 512); ctx.closePath(); ctx.fill();
        // Black trousers waistband peek under untucked shirt
        ctx.fillStyle = '#0c0d12'; ctx.fillRect(128, 462, 256, 50);
        // Subtle grey-charcoal lapel seam sheen
        ctx.strokeStyle = '#262938'; ctx.lineWidth = 7;
        ctx.beginPath(); ctx.moveTo(154, 0); ctx.lineTo(130, 512); ctx.moveTo(358, 0); ctx.lineTo(382, 512); ctx.stroke();
        ctx.strokeStyle = '#040508'; ctx.lineWidth = 12; ctx.strokeRect(6, 6, 500, 500);
      }, drawClothFoldsBump);

      const torsoBack = mkCloth((ctx) => {
        ctx.fillStyle = '#0c0d12'; ctx.fillRect(0, 0, 512, 512);
        ctx.strokeStyle = '#222534'; ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.moveTo(0, 142); ctx.quadraticCurveTo(256, 178, 512, 142);
        ctx.moveTo(256, 168); ctx.lineTo(256, 492);
        ctx.stroke();
        ctx.strokeStyle = '#040508'; ctx.lineWidth = 12; ctx.strokeRect(6, 6, 500, 500);
      }, drawClothFoldsBump);

      const armMat = mkCloth((ctx) => {
        // Pushed-up pitch-black trenchcoat sleeve showing muscular tan forearms!
        ctx.fillStyle = '#0c0d12'; ctx.fillRect(0, 0, 512, 268);
        ctx.strokeStyle = '#252838'; ctx.lineWidth = 8;
        ctx.beginPath(); ctx.moveTo(0, 242); ctx.lineTo(512, 242); ctx.stroke();
        ctx.fillStyle = skinTone; ctx.fillRect(0, 268, 512, 244);
        // Crisp anime forearm tendon & muscle contour lines!
        ctx.strokeStyle = '#5c3822'; ctx.lineWidth = 6.5;
        ctx.beginPath();
        ctx.moveTo(156, 294); ctx.quadraticCurveTo(188, 376, 164, 446);
        ctx.moveTo(356, 294); ctx.quadraticCurveTo(324, 376, 348, 446);
        ctx.stroke();
        ctx.strokeStyle = '#040508'; ctx.lineWidth = 10; ctx.strokeRect(5, 5, 502, 502);
      }, drawClothFoldsBump);

      const legMat = mkCloth((ctx) => {
        ctx.fillStyle = '#0e1017'; ctx.fillRect(0, 0, 512, 424);
        ctx.strokeStyle = '#222534'; ctx.lineWidth = 7;
        ctx.beginPath(); ctx.moveTo(160, 28); ctx.lineTo(176, 404); ctx.moveTo(352, 28); ctx.lineTo(336, 404); ctx.stroke();
        ctx.fillStyle = '#07080d'; ctx.fillRect(0, 424, 512, 88);
        ctx.strokeStyle = '#334155'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(40, 466); ctx.lineTo(472, 466); ctx.stroke();
        ctx.strokeStyle = '#040508'; ctx.lineWidth = 10; ctx.strokeRect(5, 5, 502, 502);
      }, drawClothFoldsBump);

      result = { torsoMats: [coatBlack, coatBlack, coatBlack, coatBlack, torsoFront, torsoBack], armMat, legMat, coatBase: coatBlack };
    } else if (st === 4) {
      // === STAGE 4: GIANT KILLER (1:1 ABA Wiki: Sharp All-Black Button-Up Collared Shirt + Black Trousers!) ===
      const shirtBlack = new THREE.MeshStandardMaterial({ color: 0x0d0e15, roughness: 0.70, metalness: 0.08, envMapIntensity: 0.36 });
      const torsoFront = mkCloth((ctx) => {
        ctx.fillStyle = '#0e1018'; ctx.fillRect(0, 0, 512, 512);
        // Small crisp V-neck tan skin peek + sharp black shirt collar lapels
        ctx.fillStyle = skinTone;
        ctx.beginPath(); ctx.moveTo(222, 0); ctx.lineTo(290, 0); ctx.lineTo(256, 56); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#2d3246'; ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.moveTo(162, 0); ctx.lineTo(256, 78); ctx.lineTo(350, 0);
        ctx.moveTo(256, 78); ctx.lineTo(256, 496);
        ctx.stroke();
        // Subtle tailored shirt buttons down placket
        ctx.fillStyle = '#3f465e';
        [136, 212, 288, 364, 434].forEach((by) => {
          ctx.beginPath(); ctx.arc(256, by, 7, 0, Math.PI * 2); ctx.fill();
        });
        // Sleek dark cloth contour creases
        ctx.strokeStyle = '#1d2030'; ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(58, 174); ctx.quadraticCurveTo(156, 206, 224, 172);
        ctx.moveTo(454, 174); ctx.quadraticCurveTo(356, 206, 288, 172);
        ctx.moveTo(64, 344); ctx.quadraticCurveTo(164, 364, 228, 336);
        ctx.moveTo(448, 344); ctx.quadraticCurveTo(348, 364, 284, 336);
        ctx.stroke();
        ctx.strokeStyle = '#040508'; ctx.lineWidth = 12; ctx.strokeRect(6, 6, 500, 500);
      }, drawClothFoldsBump);

      const torsoBack = mkCloth((ctx) => {
        ctx.fillStyle = '#0d0e16'; ctx.fillRect(0, 0, 512, 512);
        ctx.strokeStyle = '#232738'; ctx.lineWidth = 7;
        ctx.beginPath(); ctx.moveTo(0, 128); ctx.lineTo(512, 128); ctx.moveTo(256, 128); ctx.lineTo(256, 488); ctx.stroke();
        ctx.strokeStyle = '#040508'; ctx.lineWidth = 12; ctx.strokeRect(6, 6, 500, 500);
      }, drawClothFoldsBump);

      const armMat = mkCloth((ctx) => {
        ctx.fillStyle = '#0e1018'; ctx.fillRect(0, 0, 512, 396);
        ctx.strokeStyle = '#25293b'; ctx.lineWidth = 7;
        ctx.beginPath(); ctx.moveTo(0, 366); ctx.lineTo(512, 366); ctx.stroke();
        ctx.fillStyle = skinTone; ctx.fillRect(0, 396, 512, 116);
        ctx.strokeStyle = '#040508'; ctx.lineWidth = 10; ctx.strokeRect(5, 5, 502, 502);
      }, drawClothFoldsBump);

      const legMat = mkCloth((ctx) => {
        ctx.fillStyle = '#0d0f16'; ctx.fillRect(0, 0, 512, 428);
        ctx.strokeStyle = '#222636'; ctx.lineWidth = 7;
        ctx.beginPath(); ctx.moveTo(164, 34); ctx.lineTo(178, 412); ctx.moveTo(348, 34); ctx.lineTo(334, 412); ctx.stroke();
        ctx.fillStyle = '#06070c'; ctx.fillRect(0, 428, 512, 84);
        ctx.strokeStyle = '#040508'; ctx.lineWidth = 10; ctx.strokeRect(5, 5, 502, 502);
      }, drawClothFoldsBump);

      result = { torsoMats: [shirtBlack, shirtBlack, shirtBlack, shirtBlack, torsoFront, torsoBack], armMat, legMat, coatBase: shirtBlack };
    } else {
      // === STAGES 5 (KING) & 6 (SHADOW MONARCH): 1:1 ABA FULL BLACK MONARCH PLATE ARMOR + BLAZING NEON-VIOLET ENERGY CRACKS! ===
      const armorSide = new THREE.MeshStandardMaterial({
        color: 0x0a0712,
        emissive: 0x2e1065,
        emissiveIntensity: 0.45,
        roughness: 0.28,
        metalness: 0.66,
        envMapIntensity: 1.0
      });

      const torsoFront = mkMonarchArmor((ctx, ectx, bctx, crack) => {
        const bg = ctx.createLinearGradient(0, 0, 512, 512);
        bg.addColorStop(0, '#090611'); bg.addColorStop(0.5, '#130b24'); bg.addColorStop(1, '#07050e');
        ctx.fillStyle = bg; ctx.fillRect(0, 0, 512, 512);

        // Raised metallic plate bevel highlights on bump map
        bctx.fillStyle = '#b4b4b4';
        bctx.fillRect(36, 44, 198, 176); bctx.fillRect(278, 44, 198, 176);
        bctx.fillRect(68, 250, 376, 196);

        // Iconic ABA Jagged Neon-Violet Chestplate Crack Veins (1:1 match to King & Shadow Monarch!)
        crack([[24, 36], [156, 84], [256, 134], [356, 84], [488, 36]], 10);
        crack([[256, 16], [256, 488]], 10);
        crack([[24, 152], [134, 186], [256, 254], [378, 186], [488, 152]], 9);
        crack([[48, 286], [174, 326], [256, 368], [338, 326], [464, 286]], 8.5);
        crack([[68, 404], [192, 434], [256, 464], [320, 434], [444, 404]], 8);
        // Diagonal jagged energy fracture forks across pecs
        crack([[104, 72], [142, 138], [108, 224]], 6.5);
        crack([[408, 72], [370, 138], [404, 224]], 6.5);
        crack([[20, 20], [492, 20], [492, 492], [20, 492], [20, 20]], 6);

        // Stage 6 Shadow Monarch: BLAZING WHITE-VIOLET CHEST CORE STARBURST!
        if (st === 6) {
          const cg = ctx.createRadialGradient(256, 208, 12, 256, 208, 136);
          cg.addColorStop(0.0, '#ffffff');
          cg.addColorStop(0.28, '#f5d0fe');
          cg.addColorStop(0.58, 'rgba(168, 85, 247, 0.85)');
          cg.addColorStop(1.0, 'rgba(126, 34, 206, 0)');
          ctx.fillStyle = cg; ctx.fillRect(96, 64, 320, 288);

          const eg = ectx.createRadialGradient(256, 208, 12, 256, 208, 132);
          eg.addColorStop(0.0, '#ffffff');
          eg.addColorStop(0.36, '#f3e8ff');
          eg.addColorStop(0.72, '#a855f7');
          eg.addColorStop(1.0, '#000000');
          ectx.fillStyle = eg; ectx.beginPath(); ectx.arc(256, 208, 132, 0, Math.PI * 2); ectx.fill();
        }
      });

      const torsoBack = mkMonarchArmor((ctx, ectx, bctx, crack) => {
        ctx.fillStyle = '#090611'; ctx.fillRect(0, 0, 512, 512);
        crack([[256, 20], [256, 492]], 10);
        crack([[36, 86], [164, 152], [256, 198], [348, 152], [476, 86]], 9);
        crack([[54, 244], [184, 294], [256, 326], [328, 294], [458, 244]], 8.5);
        crack([[76, 392], [198, 424], [256, 452], [314, 424], [436, 392]], 8);
        crack([[20, 20], [492, 20], [492, 492], [20, 492], [20, 20]], 6);
      });

      const armMat = mkMonarchArmor((ctx, ectx, bctx, crack) => {
        ctx.fillStyle = '#090611'; ctx.fillRect(0, 0, 512, 512);
        crack([[24, 96], [168, 134], [344, 134], [488, 96]], 9);
        crack([[24, 232], [256, 286], [488, 232]], 9);
        crack([[24, 368], [256, 412], [488, 368]], 9);
        crack([[256, 34], [234, 186], [278, 324], [256, 488]], 7.5);
        crack([[18, 18], [494, 18], [494, 494], [18, 494], [18, 18]], 6);
      });

      const legMat = mkMonarchArmor((ctx, ectx, bctx, crack) => {
        ctx.fillStyle = '#090611'; ctx.fillRect(0, 0, 512, 512);
        // Segmented overlapping horizontal V-chevron leg armor seams matching King & Shadow Monarch!
        crack([[24, 74], [256, 124], [488, 74]], 9);
        crack([[24, 178], [256, 232], [488, 178]], 9.5);
        crack([[24, 292], [256, 342], [488, 292]], 9);
        crack([[24, 404], [256, 446], [488, 404]], 9);
        crack([[256, 20], [256, 492]], 7.5);
        crack([[18, 18], [494, 18], [494, 494], [18, 494], [18, 18]], 6);
      });

      result = { torsoMats: [armorSide, armorSide, armorSide, armorSide, torsoFront, torsoBack], armMat, legMat, coatBase: armorSide };
    }

    if (this.jinwooMatCache) this.jinwooMatCache[st] = result;
    return result;
  }

  dressJinWooR6(torso, head, lArm, rArm, lLeg, rLeg, extra) {
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xd6ad8a, roughness: 0.86, metalness: 0.0, envMapIntensity: 0.25 });
    const mats = this.createJinWooMaterials(0);

    // 1. SILKY-MATTE JET-BLACK ANIME HAIR MATERIALS (Smooth skull-cap + subtle low-contrast lock strands!)
    const hCanvas = document.createElement('canvas');
    hCanvas.width = 512; hCanvas.height = 256;
    const hctx = hCanvas.getContext('2d');
    const hg = hctx.createLinearGradient(0, 0, 512, 0);
    hg.addColorStop(0.00, '#06060a'); // Deep jet-black root
    hg.addColorStop(0.32, '#0c0d14'); // Silky velvet black
    hg.addColorStop(0.52, '#131520'); // Subtle natural satin crown sheen
    hg.addColorStop(0.76, '#0a0b11'); // Deep charcoal-black mid-lower
    hg.addColorStop(1.00, '#050508'); // Pitch-black tips
    hctx.fillStyle = hg;
    hctx.fillRect(0, 0, 512, 256);

    const bCanvas = document.createElement('canvas');
    bCanvas.width = 512; bCanvas.height = 256;
    const bctx = bCanvas.getContext('2d');
    bctx.fillStyle = '#808080';
    bctx.fillRect(0, 0, 512, 256);

    // Subtle low-contrast silky hair-fiber streaks (NO corrugated wire-brush ridges!)
    for (let s = 0; s < 56; s++) {
      const sy = (s / 56) * 256;
      const isHi = s % 2 === 0;
      hctx.strokeStyle = isHi ? 'rgba(38, 42, 62, 0.14)' : 'rgba(2, 2, 5, 0.24)';
      hctx.lineWidth = 2.2;
      hctx.beginPath(); hctx.moveTo(0, sy); hctx.lineTo(512, sy); hctx.stroke();
      bctx.strokeStyle = isHi ? '#8d8d8d' : '#737373';
      bctx.lineWidth = 2.0;
      bctx.beginPath(); bctx.moveTo(0, sy); bctx.lineTo(512, sy); bctx.stroke();
    }

    const jwHairMap = this.setSRGB(new THREE.CanvasTexture(hCanvas));
    const jwHairBump = new THREE.CanvasTexture(bCanvas);
    jwHairBump.needsUpdate = true;

    // Dedicated smooth silky jet-black skull-cap material (NO striped bumpMap -> ZERO horizontal rings on back of head!)
    const blackCapMat = new THREE.MeshStandardMaterial({
      color: 0x090a0f,
      roughness: 0.74,
      metalness: 0.02,
      envMapIntensity: 0.16
    });

    const blackHairMat = new THREE.MeshStandardMaterial({
      map: jwHairMap,
      bumpMap: jwHairBump,
      bumpScale: 0.003,
      color: 0xffffff,
      roughness: 0.66,
      metalness: 0.02,
      envMapIntensity: 0.19
    });

    // Standardized Flush Roblox R6 Domed Head + Curved-Plane Face Decal (+Z, ZERO Z-fighting!)
    const headParts = this.buildR6Head(head, skinMat, blackCapMat, extra);
    extra.sjHeadTopDome = headParts.topDome;

    // Helper: 3D directional tapered anime hair blade (works in ANY direction via TubeGeometry UV.x!)
    const makeBlackStrand = (pts, baseR, flatZ = 0.62) => {
      const vecs = pts.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
      const crv = new THREE.CatmullRomCurve3(vecs);
      const geo = new THREE.TubeGeometry(crv, 14, baseR, 8, false);
      const pos = geo.attributes.position;
      const uv = geo.attributes.uv;
      for (let i = 0; i < pos.count; i++) {
        const t = Math.max(0, Math.min(1, uv.getX(i)));
        const profile = t < 0.18 ? (0.88 + t * 0.72) : Math.pow(Math.max(0.02, 1 - (t - 0.18) / 0.82), 0.78);
        const cPt = crv.getPoint(t);
        pos.setX(i, cPt.x + (pos.getX(i) - cPt.x) * profile);
        pos.setY(i, cPt.y + (pos.getY(i) - cPt.y) * profile);
        pos.setZ(i, cPt.z + (pos.getZ(i) - cPt.z) * profile * flatZ);
      }
      geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, blackHairMat);
      mesh.castShadow = true;
      return mesh;
    };

    const addHairBaseCaps = (grp, capScaleX = 1.12, capScaleY = 0.84) => {
      const mainCap = new THREE.Mesh(new THREE.SphereGeometry(0.398, 22, 16), blackCapMat);
      mainCap.position.set(0.0, 0.54, -0.03);
      mainCap.scale.set(capScaleX, capScaleY, 1.13);
      mainCap.castShadow = true;
      grp.add(mainCap);

      const frontCushion = new THREE.Mesh(new THREE.SphereGeometry(0.35, 18, 12), blackCapMat);
      frontCushion.position.set(0.0, 0.54, 0.14);
      frontCushion.scale.set(1.12, 0.58, 0.82);
      grp.add(frontCushion);

      const backCap = new THREE.Mesh(new THREE.SphereGeometry(0.378, 18, 14), blackCapMat);
      backCap.position.set(0.0, 0.32, -0.15);
      backCap.scale.set(1.09, 0.96, 0.88);
      grp.add(backCap);
    };

    // Shared 360° back & rear-side layered hair strands (ZERO bald gaps from behind/3-4!)
    const sharedBackStrands = [
      { r: 0.122, fz: 0.75, pts: [[-0.34, 0.56, -0.065], [-0.415, 0.42, -0.095], [-0.435, 0.27, -0.105], [-0.38, 0.12, -0.085]] },
      { r: 0.122, fz: 0.75, pts: [[0.34, 0.56, -0.065], [0.415, 0.42, -0.095], [0.435, 0.27, -0.105], [0.38, 0.12, -0.085]] },
      { r: 0.132, fz: 0.78, pts: [[-0.235, 0.60, -0.19], [-0.29, 0.43, -0.29], [-0.30, 0.25, -0.32], [-0.265, 0.07, -0.30]] },
      { r: 0.132, fz: 0.78, pts: [[0.235, 0.60, -0.19], [0.29, 0.43, -0.29], [0.30, 0.25, -0.32], [0.265, 0.07, -0.30]] },
      { r: 0.138, fz: 0.80, pts: [[-0.085, 0.64, -0.235], [-0.105, 0.45, -0.36], [-0.115, 0.25, -0.395], [-0.105, 0.05, -0.36]] },
      { r: 0.138, fz: 0.80, pts: [[0.085, 0.64, -0.235], [0.105, 0.45, -0.36], [0.115, 0.25, -0.395], [0.105, 0.05, -0.36]] },
      { r: 0.128, fz: 0.78, pts: [[0.00, 0.67, -0.19], [0.00, 0.48, -0.37], [0.00, 0.27, -0.425], [0.00, 0.06, -0.395]] },
      { r: 0.100, fz: 0.75, pts: [[-0.17, 0.61, -0.21], [-0.255, 0.54, -0.35], [-0.32, 0.47, -0.445], [-0.37, 0.40, -0.50]] },
      { r: 0.100, fz: 0.75, pts: [[0.17, 0.61, -0.21], [0.255, 0.54, -0.35], [0.32, 0.47, -0.445], [0.37, 0.40, -0.50]] }
    ];

    // === HAIR TIER 1: STAGES 0..2 (E Rank / Underdog / Necromancer) — Soft Fuller Rounded Shaggy Bowl-Cut Bangs! ===
    const hairERank = new THREE.Group();
    addHairBaseCaps(hairERank, 1.11, 0.85);
    const eRankStrands = [
      // Soft rounded crown contour wisps (no wild flared side spikes!)
      { r: 0.102, fz: 0.76, pts: [[0.06, 0.68, 0.04], [0.11, 0.79, 0.02], [0.17, 0.83, -0.02], [0.24, 0.80, -0.05]] },
      { r: 0.095, fz: 0.74, pts: [[-0.08, 0.68, 0.04], [-0.17, 0.77, 0.02], [-0.26, 0.79, -0.01], [-0.34, 0.76, -0.04]] },
      // Soft fuller bowl-cut bangs hovering cleanly in front of curved face overlay (r > 0.39) & framing eyes cleanly!
      { r: 0.096, fz: 0.58, pts: [[-0.36, 0.54, 0.15], [-0.41, 0.39, 0.21], [-0.39, 0.23, 0.25], [-0.34, 0.11, 0.26]] },
      { r: 0.100, fz: 0.55, pts: [[-0.28, 0.62, 0.24], [-0.32, 0.49, 0.32], [-0.30, 0.36, 0.35], [-0.25, 0.28, 0.35]] },
      { r: 0.104, fz: 0.54, pts: [[-0.17, 0.65, 0.31], [-0.19, 0.53, 0.385], [-0.18, 0.41, 0.405], [-0.15, 0.335, 0.395]] },
      { r: 0.102, fz: 0.54, pts: [[-0.06, 0.67, 0.34], [-0.06, 0.54, 0.41], [-0.05, 0.42, 0.425], [-0.03, 0.325, 0.415]] },
      { r: 0.104, fz: 0.54, pts: [[0.06, 0.67, 0.34], [0.06, 0.54, 0.41], [0.055, 0.42, 0.425], [0.05, 0.32, 0.415]] },
      { r: 0.102, fz: 0.54, pts: [[0.17, 0.65, 0.31], [0.185, 0.53, 0.385], [0.18, 0.41, 0.405], [0.16, 0.335, 0.395]] },
      { r: 0.100, fz: 0.55, pts: [[0.28, 0.62, 0.24], [0.32, 0.49, 0.32], [0.30, 0.36, 0.35], [0.25, 0.28, 0.35]] },
      { r: 0.096, fz: 0.58, pts: [[0.36, 0.54, 0.15], [0.41, 0.39, 0.21], [0.39, 0.23, 0.25], [0.34, 0.11, 0.26]] },
      // Upper forehead filler layer for thick seamless shaggy crown
      { r: 0.118, fz: 0.62, pts: [[-0.22, 0.69, 0.18], [-0.25, 0.58, 0.30], [-0.22, 0.47, 0.35], [-0.16, 0.39, 0.36]] },
      { r: 0.118, fz: 0.62, pts: [[0.00, 0.71, 0.22], [0.00, 0.60, 0.35], [0.00, 0.49, 0.395], [0.00, 0.39, 0.395]] },
      { r: 0.118, fz: 0.62, pts: [[0.22, 0.69, 0.18], [0.25, 0.58, 0.30], [0.22, 0.47, 0.35], [0.16, 0.39, 0.36]] },
      ...sharedBackStrands
    ];
    eRankStrands.forEach((s) => {
      const m = makeBlackStrand(s.pts, s.r, s.fz);
      hairERank.add(m);
      extra.hairMeshes.push(m);
    });
    head.add(hairERank);
    extra.sjHairERank = hairERank;

    // === HAIR TIER 2: STAGES 3..5 (Ant Killer / Giant Killer / King) — 1:1 Iconic Tousled Shadow Monarch Hair! ===
    const hairMonarch = new THREE.Group();
    addHairBaseCaps(hairMonarch, 1.13, 0.84);
    const monarchStrands = [
      // A. TOP CROWN COWLICKS & MESSY WISPS
      { r: 0.112, fz: 0.75, pts: [[0.15, 0.65, 0.02], [0.18, 0.78, 0.02], [0.14, 0.90, 0.01], [0.075, 1.01, 0.00]] },
      { r: 0.122, fz: 0.80, pts: [[-0.02, 0.67, 0.04], [0.055, 0.80, 0.03], [0.14, 0.86, 0.01], [0.23, 0.84, -0.02]] },
      { r: 0.094, fz: 0.72, pts: [[-0.13, 0.66, 0.04], [-0.22, 0.78, 0.03], [-0.31, 0.83, 0.00], [-0.38, 0.86, -0.03]] },
      { r: 0.084, fz: 0.70, pts: [[-0.23, 0.63, 0.06], [-0.35, 0.72, 0.04], [-0.45, 0.74, 0.01], [-0.50, 0.71, -0.02]] },
      { r: 0.090, fz: 0.72, pts: [[0.24, 0.65, 0.02], [0.36, 0.73, 0.00], [0.45, 0.73, -0.03], [0.50, 0.68, -0.05]] },
      { r: 0.076, fz: 0.72, pts: [[0.37, 0.50, 0.03], [0.46, 0.49, 0.02], [0.52, 0.47, 0.00], [0.56, 0.44, -0.03]] },

      // B. SIGNATURE 3 LEFT-SIDE DRAMATIC FLARED SPIKES (Viewer's LEFT = -X!)
      { r: 0.106, fz: 0.72, pts: [[-0.33, 0.54, 0.06], [-0.47, 0.51, 0.04], [-0.60, 0.50, 0.01], [-0.70, 0.54, -0.02]] },
      { r: 0.100, fz: 0.72, pts: [[-0.34, 0.46, 0.09], [-0.48, 0.42, 0.07], [-0.60, 0.39, 0.04], [-0.67, 0.37, 0.01]] },
      { r: 0.088, fz: 0.70, pts: [[-0.35, 0.37, 0.13], [-0.46, 0.33, 0.11], [-0.54, 0.30, 0.08], [-0.59, 0.28, 0.05]] },

      // C. SIGNATURE JAGGED SHAGGY FRONT BANGS (Veiling upper lashes with clean clearance in front of r=0.375 curved face!)
      { r: 0.094, fz: 0.65, pts: [[-0.36, 0.54, 0.16], [-0.40, 0.41, 0.22], [-0.38, 0.28, 0.26], [-0.32, 0.20, 0.29]] },
      { r: 0.100, fz: 0.56, pts: [[-0.29, 0.62, 0.24], [-0.33, 0.48, 0.32], [-0.31, 0.35, 0.355], [-0.24, 0.265, 0.365]] },
      { r: 0.106, fz: 0.54, pts: [[-0.18, 0.65, 0.31], [-0.20, 0.52, 0.385], [-0.19, 0.405, 0.405], [-0.155, 0.325, 0.40]] },
      { r: 0.104, fz: 0.54, pts: [[-0.085, 0.67, 0.34], [-0.085, 0.53, 0.415], [-0.065, 0.405, 0.428], [-0.025, 0.30, 0.42]] },
      // Iconic long central-right diagonal bang dipping neatly between both glowing eyes!
      { r: 0.116, fz: 0.54, pts: [[0.00, 0.68, 0.35], [0.02, 0.53, 0.422], [0.055, 0.385, 0.436], [0.10, 0.255, 0.422]] },
      { r: 0.096, fz: 0.54, pts: [[0.095, 0.66, 0.34], [0.105, 0.53, 0.41], [0.12, 0.415, 0.416], [0.14, 0.318, 0.404]] },
      // Iconic narrow vertical brow slit at x ≈ +0.17..+0.21 with fine wispy micro-strand!
      { r: 0.036, fz: 0.54, pts: [[0.18, 0.62, 0.32], [0.19, 0.50, 0.385], [0.19, 0.415, 0.392], [0.178, 0.35, 0.382]] },
      { r: 0.100, fz: 0.56, pts: [[0.255, 0.63, 0.27], [0.29, 0.49, 0.345], [0.30, 0.37, 0.36], [0.26, 0.285, 0.355]] },
      { r: 0.096, fz: 0.64, pts: [[0.34, 0.58, 0.18], [0.39, 0.45, 0.23], [0.38, 0.31, 0.25], [0.33, 0.22, 0.26]] },
      // Signature razor-sharp right jawline sideburn
      { r: 0.058, fz: 0.66, pts: [[0.38, 0.50, 0.095], [0.41, 0.35, 0.115], [0.405, 0.21, 0.115], [0.385, 0.08, 0.105]] },

      // D. UPPER-FOREHEAD FILLER LAYER
      { r: 0.118, fz: 0.64, pts: [[-0.235, 0.69, 0.18], [-0.255, 0.58, 0.30], [-0.22, 0.47, 0.355], [-0.16, 0.39, 0.365]] },
      { r: 0.118, fz: 0.64, pts: [[-0.04, 0.71, 0.22], [-0.03, 0.60, 0.35], [0.00, 0.485, 0.398], [0.04, 0.37, 0.398]] },
      { r: 0.112, fz: 0.64, pts: [[0.21, 0.67, 0.18], [0.255, 0.56, 0.285], [0.275, 0.45, 0.325], [0.245, 0.36, 0.335]] },
      ...sharedBackStrands
    ];
    monarchStrands.forEach((s) => {
      const m = makeBlackStrand(s.pts, s.r, s.fz);
      hairMonarch.add(m);
      extra.hairMeshes.push(m);
    });
    hairMonarch.visible = false;
    head.add(hairMonarch);
    extra.sjHairMonarch = hairMonarch;

    // === HAIR TIER 3 (STAGE 6 ONLY): 3D SCULPTED HORNED SHADOW MONARCH KNIGHT HELMET! ===
    const helmetGrp = new THREE.Group();
    const helmObsidian = new THREE.MeshStandardMaterial({
      color: 0x090612,
      emissive: 0x1e0b3a,
      emissiveIntensity: 0.35,
      metalness: 0.72,
      roughness: 0.24,
      envMapIntensity: 1.15
    });
    const helmGlowMat = new THREE.MeshStandardMaterial({
      color: 0xf5d0fe,
      emissive: 0xc084fc,
      emissiveIntensity: 1.75,
      roughness: 0.18,
      metalness: 0.2
    });

    // Upper obsidian helmet crown dome & back shell (leaves front recessed visor window open for r=0.375 glowing visor decal!)
    const helmDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.415, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.56),
      helmObsidian
    );
    helmDome.position.set(0, 0.44, -0.01);
    helmDome.scale.set(1.04, 0.96, 1.05);
    helmDome.castShadow = true;
    helmetGrp.add(helmDome);

    const helmBack = new THREE.Mesh(
      new THREE.CylinderGeometry(0.405, 0.42, 0.56, 20, 1, false, Math.PI * 0.36, Math.PI * 1.28),
      helmObsidian
    );
    helmBack.position.y = 0.29;
    helmetGrp.add(helmBack);

    // Angular brow visor overhang & pointed chin guard framing the glowing visor slit
    const helmBrow = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.15, 0.14), helmObsidian);
    helmBrow.position.set(0, 0.46, 0.355);
    helmBrow.rotation.x = 0.16;
    helmetGrp.add(helmBrow);
    const helmBrowTrim = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.028, 0.155), helmGlowMat);
    helmBrowTrim.position.set(0, 0.40, 0.365);
    helmetGrp.add(helmBrowTrim);

    const helmChin = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.18, 0.12), helmObsidian);
    helmChin.position.set(0, 0.08, 0.355);
    helmChin.rotation.x = -0.14;
    helmetGrp.add(helmChin);
    const helmChinTrim = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.026, 0.132), helmGlowMat);
    helmChinTrim.position.set(0, 0.16, 0.362);
    helmetGrp.add(helmChinTrim);

    // Angular cheek armor guards framing left/right of visor
    [-1, 1].forEach((s) => {
      const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.46, 0.32), helmObsidian);
      cheek.position.set(s * 0.37, 0.26, 0.16);
      cheek.rotation.y = s * 0.22;
      helmetGrp.add(cheek);
      const cheekGlow = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.36, 0.05), helmGlowMat);
      cheekGlow.position.set(s * 0.32, 0.26, 0.31);
      cheekGlow.rotation.z = -s * 0.12;
      helmetGrp.add(cheekGlow);
    });

    // Tall jagged central crown spike + flanking spikes
    const crownCenter = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.46, 4), helmObsidian);
    crownCenter.position.set(0, 0.94, 0.06);
    crownCenter.rotation.x = -0.12;
    helmetGrp.add(crownCenter);
    const crownCenterGlow = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.38, 0.04), helmGlowMat);
    crownCenterGlow.position.set(0, 0.80, 0.16);
    helmetGrp.add(crownCenterGlow);

    [-1, 1].forEach((s) => {
      const subSpike = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.32, 4), helmObsidian);
      subSpike.position.set(s * 0.20, 0.84, 0.04);
      subSpike.rotation.z = -s * 0.34;
      helmetGrp.add(subSpike);

      // Dramatic outward-curving black Shadow Monarch demon horns!
      const hPts = [
        new THREE.Vector3(s * 0.32, 0.56, 0.04),
        new THREE.Vector3(s * 0.54, 0.62, 0.05),
        new THREE.Vector3(s * 0.68, 0.78, 0.03),
        new THREE.Vector3(s * 0.72, 0.98, 0.00)
      ];
      const hCrv = new THREE.CatmullRomCurve3(hPts);
      const hGeo = new THREE.TubeGeometry(hCrv, 14, 0.095, 8, false);
      const hPos = hGeo.attributes.position;
      const hUv = hGeo.attributes.uv;
      for (let i = 0; i < hPos.count; i++) {
        const t = Math.max(0, Math.min(1, hUv.getX(i)));
        const prof = Math.pow(Math.max(0.03, 1 - t), 0.72);
        const cp = hCrv.getPoint(t);
        hPos.setXYZ(i, cp.x + (hPos.getX(i) - cp.x) * prof, cp.y + (hPos.getY(i) - cp.y) * prof, cp.z + (hPos.getZ(i) - cp.z) * prof);
      }
      hGeo.computeVertexNormals();
      const hornMesh = new THREE.Mesh(hGeo, helmObsidian);
      hornMesh.castShadow = true;
      helmetGrp.add(hornMesh);

      const hGlowGeo = new THREE.TubeGeometry(hCrv, 12, 0.022, 6, false);
      const hGlow = new THREE.Mesh(hGlowGeo, helmGlowMat);
      hGlow.position.z = 0.055;
      helmetGrp.add(hGlow);
    });

    helmetGrp.visible = false;
    head.add(helmetGrp);
    extra.sjMonarchHelmet = helmetGrp;

    // 2. Flush Roblox R6 Torso (2:2:1 — 1.04 x 1.06 x 0.52)
    const torsoMesh = new THREE.Mesh(new THREE.BoxGeometry(1.04, 1.06, 0.52), mats.torsoMats);
    torsoMesh.position.y = 0.53;
    torsoMesh.castShadow = true;
    this.addInkOutline(torsoMesh, 1.035);
    torso.add(torsoMesh);
    extra.r6TorsoMesh = torsoMesh;

    // 3. Stage 3 (Ant Killer) Open Pitch-Black Trenchcoat Collar & Flowing Coat Tails!
    const trenchBlackMat = new THREE.MeshStandardMaterial({ color: 0x0b0c12, roughness: 0.72, metalness: 0.08, envMapIntensity: 0.35 });
    const collarGrp = new THREE.Group();
    const backCollar = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.26, 0.10), trenchBlackMat);
    backCollar.position.set(0, 1.12, -0.24);
    backCollar.rotation.x = -0.18;
    this.addInkOutline(backCollar, 1.04);
    collarGrp.add(backCollar);
    [-1, 1].forEach((s) => {
      const sideCollar = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.26, 0.44), trenchBlackMat);
      sideCollar.position.set(s * 0.44, 1.10, -0.05);
      sideCollar.rotation.z = s * 0.22;
      this.addInkOutline(sideCollar, 1.04);
      collarGrp.add(sideCollar);
    });
    collarGrp.visible = false;
    torso.add(collarGrp);
    extra.sjCollar = collarGrp;
    extra.sjCoatMeshes = [backCollar, collarGrp.children[1], collarGrp.children[2]];

    const coatTailsGrp = new THREE.Group();
    [-0.28, 0.28].forEach((tx, idx) => {
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.94, 0.10), trenchBlackMat);
      tail.position.set(tx, -0.44, -0.26);
      tail.rotation.x = 0.20;
      tail.rotation.z = idx === 0 ? -0.06 : 0.06;
      tail.castShadow = true;
      this.addInkOutline(tail, 1.035);
      coatTailsGrp.add(tail);
      extra.sjCoatMeshes.push(tail);
    });
    [-1, 1].forEach((s) => {
      const sideSkirt = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.88, 0.50), trenchBlackMat);
      sideSkirt.position.set(s * 0.52, -0.42, -0.02);
      sideSkirt.rotation.z = s * 0.16;
      this.addInkOutline(sideSkirt, 1.035);
      coatTailsGrp.add(sideSkirt);
      extra.sjCoatMeshes.push(sideSkirt);
    });
    coatTailsGrp.visible = false;
    torso.add(coatTailsGrp);
    extra.sjCoatTails = coatTailsGrp;

    // 4. STAGES 5 (KING) & 6 (SHADOW MONARCH): 1:1 ABA 3D SCULPTED BLACK MONARCH ARMOR + UPWARD-SPIKED PAULDRONS!
    const monarchGrp = new THREE.Group();
    const monarchObsidian = new THREE.MeshStandardMaterial({
      color: 0x090612,
      emissive: 0x260d4d,
      emissiveIntensity: 0.42,
      metalness: 0.72,
      roughness: 0.22,
      envMapIntensity: 1.15
    });
    const monarchNeonViolet = new THREE.MeshStandardMaterial({
      color: 0xf5d0fe,
      emissive: 0xc084fc,
      emissiveIntensity: 1.70,
      roughness: 0.18,
      metalness: 0.25
    });

    // Sculpted jagged armor neck gorget / collar plates framing chest & shoulders
    const gorgetFront = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.18, 0.14), monarchObsidian);
    gorgetFront.position.set(0, 0.99, 0.25);
    gorgetFront.rotation.x = -0.15;
    monarchGrp.add(gorgetFront);
    const gorgetTrim = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.036, 0.16), monarchNeonViolet);
    gorgetTrim.position.set(0, 1.07, 0.25);
    monarchGrp.add(gorgetTrim);

    // Sculpted raised obsidian pectoral armor bevel plates + glowing V-seam
    [-1, 1].forEach((s) => {
      const pec = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.34, 0.10), monarchObsidian);
      pec.position.set(s * 0.27, 0.74, 0.27);
      pec.rotation.y = s * 0.10;
      monarchGrp.add(pec);
      const pecTrim = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.032, 0.115), monarchNeonViolet);
      pecTrim.position.set(s * 0.27, 0.58, 0.28);
      pecTrim.rotation.z = -s * 0.18;
      monarchGrp.add(pecTrim);
      // Angular jagged back-collar shoulder fins
      const backFin = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.42, 4), monarchObsidian);
      backFin.position.set(s * 0.34, 1.16, -0.24);
      backFin.rotation.x = -0.32;
      backFin.rotation.z = -s * 0.36;
      monarchGrp.add(backFin);
    });

    // Sculpted angular waist armor tassets with glowing violet edges
    const waistPlate = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.20, 0.58), monarchObsidian);
    waistPlate.position.set(0, 0.08, 0);
    monarchGrp.add(waistPlate);
    const waistGlow = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.034, 0.60), monarchNeonViolet);
    waistGlow.position.set(0, 0.16, 0);
    monarchGrp.add(waistGlow);

    monarchGrp.visible = false;
    torso.add(monarchGrp);
    extra.sjMonarchArmor = monarchGrp;

    // Stage 6 ONLY: Blazing White-Violet Shadow Monarch Chest Core Starburst (1:1 match to gallery screenshot!)
    const coreGrp = new THREE.Group();
    const coreOrb = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.20, 1),
      new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xe9d5ff, emissiveIntensity: 2.2, roughness: 0.1 })
    );
    coreOrb.scale.set(1.0, 1.25, 0.55);
    coreOrb.position.set(0, 0.68, 0.31);
    coreGrp.add(coreOrb);
    const coreHalo = new THREE.Mesh(
      new THREE.PlaneGeometry(0.95, 0.95),
      new THREE.MeshBasicMaterial({
        map: this.createFlameAuraTexture('rgba(255, 255, 255, 0.96)', 'rgba(192, 132, 252, 0.62)'),
        transparent: true,
        opacity: 0.90,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide
      })
    );
    coreHalo.position.set(0, 0.68, 0.36);
    coreGrp.add(coreHalo);
    coreGrp.visible = false;
    torso.add(coreGrp);
    extra.sjMonarchCore = coreGrp;

    // 5. Forged 1:1 ABA Iconic Daggers Builder (Sleek outward reverse-grip stance — ZERO torso/chin clipping!)
    const buildIconicDagger = (variant, sideDir = 1) => {
      const specs = {
        iron:          { guard: 0x475569, blade: 0xcbd5e1, emissive: 0x1e293b, emInt: 0.10, fuller: 0xf8fafc, len: 0.84, w: 0.085, curved: false },
        kasaka:        { guard: 0x7c2d12, blade: 0x93c5fd, emissive: 0x3b82f6, emInt: 0.65, fuller: 0xe0f2fe, len: 1.06, w: 0.105, curved: true },
        knight_killer: { guard: 0x3f3f46, blade: 0xdc2626, emissive: 0x991b1b, emInt: 0.95, fuller: 0xfca5a5, len: 1.08, w: 0.110, curved: false },
        baruka:        { guard: 0xe2e8f0, blade: 0x7dd3fc, emissive: 0x38bdf8, emInt: 1.18, fuller: 0xffffff, len: 1.18, w: 0.115, curved: true },
        demon_king:    { guard: 0x18181b, blade: 0xb91c1c, emissive: 0xef4444, emInt: 1.22, fuller: 0xfecaca, len: 1.22, w: 0.135, curved: false },
        kamish:        { guard: 0xf8fafc, blade: 0xe11d48, emissive: 0xf43f5e, emInt: 1.38, fuller: 0xfff1f2, len: 1.28, w: 0.125, curved: true },
        monarch:       { guard: 0x1e0b3a, blade: 0xe9d5ff, emissive: 0xa855f7, emInt: 1.75, fuller: 0xffffff, len: 1.34, w: 0.125, curved: true }
      };
      const sp = specs[variant] || specs.iron;
      const dag = new THREE.Group();
      const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.040, 0.34, 8), new THREE.MeshToonMaterial({ color: 0x18181b }));
      dag.add(grip);
      const guard = new THREE.Mesh(
        new THREE.BoxGeometry(variant === 'demon_king' || variant === 'kamish' || variant === 'monarch' ? 0.34 : 0.26, 0.068, 0.10),
        new THREE.MeshStandardMaterial({ color: sp.guard, metalness: 0.72, roughness: 0.22 })
      );
      guard.position.y = 0.18;
      dag.add(guard);
      const bladeMat = new THREE.MeshStandardMaterial({
        color: sp.blade,
        emissive: sp.emissive,
        emissiveIntensity: sp.emInt,
        metalness: 0.76,
        roughness: 0.16
      });
      const blade = new THREE.Mesh(new THREE.ConeGeometry(sp.w, sp.len, 4), bladeMat);
      blade.scale.set(0.32, 1.0, 1.25);
      blade.position.y = 0.18 + sp.len * 0.50;
      if (sp.curved) {
        blade.rotation.z = -sideDir * 0.12;
        blade.position.x = sideDir * 0.04;
      }
      dag.add(blade);
      const fuller = new THREE.Mesh(
        new THREE.BoxGeometry(0.034, sp.len * 0.64, 0.05),
        new THREE.MeshBasicMaterial({ color: sp.fuller })
      );
      fuller.position.y = 0.18 + sp.len * 0.34;
      if (sp.curved) fuller.rotation.z = -sideDir * 0.10;
      dag.add(fuller);
      // Reverse-grip downward-forward-outward assassin stance (keeps torso, chest core & chin 100% clear!)
      dag.rotation.set(Math.PI * 0.74, 0, sideDir * 0.34);
      dag.position.set(sideDir * 0.12, -1.02, 0.12);
      dag.visible = false;
      return dag;
    };

    extra.sjLeftDaggers = {};
    extra.sjRightDaggers = {};
    extra.sjMonarchPauldrons = [];
    const leftVariants = ['kasaka', 'knight_killer', 'demon_king', 'kamish', 'monarch'];
    const rightVariants = ['iron', 'kasaka', 'knight_killer', 'baruka', 'demon_king', 'kamish', 'monarch'];

    // 6. Flush R6 Arms (1:2:1 — 0.52 x 1.06 x 0.52) + Sculpted 3D Upward-Spiked Monarch Pauldrons (Stages 5 & 6!) + Daggers
    [lArm, rArm].forEach((arm, idx) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.52, 1.06, 0.52), mats.armMat);
      m.position.y = -0.51;
      m.castShadow = true;
      this.addInkOutline(m, 1.04);
      arm.add(m);
      extra.armMeshes.push(m);

      // Massive 3D Upward-Spiked Obsidian Monarch Shoulder Pauldron + Gauntlet Wing Fin (visible on Stages 5 & 6!)
      const sideDir = idx === 0 ? -1 : 1;
      const paulGrp = new THREE.Group();
      const baseDome = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.44, 0.64), monarchObsidian);
      baseDome.position.set(sideDir * 0.06, -0.02, 0);
      baseDome.rotation.z = -sideDir * 0.14;
      baseDome.castShadow = true;
      paulGrp.add(baseDome);
      const domeGlow = new THREE.Mesh(new THREE.BoxGeometry(0.67, 0.042, 0.67), monarchNeonViolet);
      domeGlow.position.set(sideDir * 0.06, 0.12, 0);
      domeGlow.rotation.z = -sideDir * 0.14;
      paulGrp.add(domeGlow);
      // Iconic dramatic upward-curving shoulder horn spike (1:1 match to King & Shadow Monarch!)
      const topHorn = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.66, 4), monarchObsidian);
      topHorn.position.set(sideDir * 0.34, 0.32, 0);
      topHorn.rotation.z = -sideDir * 0.24;
      paulGrp.add(topHorn);
      const topHornTrim = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.58, 4), monarchNeonViolet);
      topHornTrim.position.set(sideDir * 0.32, 0.30, 0.12);
      topHornTrim.rotation.z = -sideDir * 0.24;
      paulGrp.add(topHornTrim);
      // Secondary outward jagged armor wing flare
      const midWing = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.46, 4), monarchObsidian);
      midWing.position.set(sideDir * 0.38, -0.10, 0);
      midWing.rotation.z = -sideDir * 1.12;
      paulGrp.add(midWing);
      // Forearm gauntlet spike
      const gauntFin = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.38, 4), monarchObsidian);
      gauntFin.position.set(sideDir * 0.30, -0.66, 0);
      gauntFin.rotation.z = -sideDir * 1.25;
      paulGrp.add(gauntFin);
      paulGrp.visible = false;
      arm.add(paulGrp);
      extra.sjMonarchPauldrons.push(paulGrp);

      if (idx === 0) {
        leftVariants.forEach((v) => {
          const d = buildIconicDagger(v, sideDir);
          arm.add(d);
          extra.sjLeftDaggers[v] = d;
        });
      } else {
        rightVariants.forEach((v) => {
          const d = buildIconicDagger(v, sideDir);
          if (v === 'iron') d.visible = true; // E Rank starts with single iron dagger
          arm.add(d);
          extra.sjRightDaggers[v] = d;
        });
      }
    });

    [lLeg, rLeg].forEach((leg) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.52, 1.06, 0.52), mats.legMat);
      m.position.y = -0.53;
      m.castShadow = true;
      this.addInkOutline(m, 1.04);
      leg.add(m);
      extra.legMeshes.push(m);
    });

    // 7. Shadow Monarch Violet-Cyan Flame Aura Planes (active on King/Monarch, [G] Charge, Domain, or Awakened!)
    const auraGrp = new THREE.Group();
    const flameMat = new THREE.MeshBasicMaterial({
      map: this.createFlameAuraTexture('rgba(168, 85, 247, 0.90)', 'rgba(56, 189, 248, 0.44)'),
      transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
    });
    const p1 = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.9), flameMat);
    p1.position.y = 0.74;
    const p2 = p1.clone(); p2.rotation.y = Math.PI / 2;
    auraGrp.add(p1, p2);
    auraGrp.visible = false;
    torso.add(auraGrp);
    extra.astdBackAura = auraGrp;
    extra.flameMat = flameMat;
  }

  // ---- LEGACY JIN-WOO FALLBACK (redirected to R6) ----
  dressJinWoo(torso, head, lArm, rArm, lLeg, rLeg, skinMat, extra) {
    const coatMat = new THREE.MeshToonMaterial({ color: 0x111320 });
    const innerMat = new THREE.MeshToonMaterial({ color: 0x1e1b33 });
    const violetGlow = new THREE.MeshBasicMaterial({ color: 0xa855f7 });
    const hairMat = new THREE.MeshToonMaterial({ color: 0x0c0e16 });

    const chest = new THREE.Mesh(new THREE.BoxGeometry(0.82, 1.02, 0.46), coatMat);
    chest.position.y = 0.52;
    chest.castShadow = true;
    torso.add(chest);
    [-0.18, 0.18].forEach((tx) => {
      const trim = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.94, 0.48), violetGlow);
      trim.position.set(tx, 0.5, 0);
      torso.add(trim);
    });
    const backCoat = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.2, 0.12), coatMat);
    backCoat.position.set(0, -0.56, -0.24);
    backCoat.rotation.x = 0.15;
    torso.add(backCoat);

    const buildDagger = (bladeColor, edgeColor) => {
      const dag = new THREE.Group();
      dag.add(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.34, 6), innerMat));
      const blade = new THREE.Mesh(
        new THREE.ConeGeometry(0.11, 1.12, 4),
        new THREE.MeshStandardMaterial({ color: bladeColor, emissive: edgeColor, emissiveIntensity: 0.75, metalness: 0.82, roughness: 0.2 })
      );
      blade.scale.set(0.45, 1, 1.2);
      blade.position.y = 0.72;
      dag.add(blade);
      dag.rotation.x = Math.PI * 0.52;
      dag.position.set(0, -0.94, 0.18);
      return dag;
    };

    [lArm, rArm].forEach((arm, idx) => {
      const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.13, 0.84, 8), coatMat);
      sleeve.position.y = -0.44;
      arm.add(sleeve);
      arm.add(idx === 0 ? buildDagger(0x38bdf8, 0x7c3aed) : buildDagger(0xe11d48, 0xa855f7));
    });

    [lLeg, rLeg].forEach((leg) => {
      const pant = new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.145, 1.44, 8), innerMat);
      pant.position.y = -0.72;
      leg.add(pant);
      const boot = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.24, 0.44), coatMat);
      boot.position.set(0, -1.52, 0.1);
      leg.add(boot);
    });

    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.37, 10, 10), hairMat);
    cap.position.set(0, 0.52, -0.04);
    head.add(cap);
    for (let i = 0; i < 8; i++) {
      const a = (i / 7 - 0.5) * Math.PI * 1.3;
      const bang = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.46, 5), hairMat);
      bang.position.set(Math.sin(a) * 0.32, 0.6, Math.cos(a) * 0.3);
      bang.rotation.x = Math.cos(a) * 0.55;
      bang.rotation.z = -Math.sin(a) * 0.6;
      head.add(bang);
    }
  }

  // =========================================================================
  // 6. SABER — ARTORIA PENDRAGON (HIGH-GRADE FLUSH ROBLOX R6 — FATE/GRAND ORDER!)
  // =========================================================================
  createSaberR6Materials() {
    const mk = (drawFn, metal = false) => {
      const c = document.createElement('canvas');
      c.width = 512; c.height = 512;
      const ctx = c.getContext('2d');
      drawFn(ctx);
      const tex = this.setSRGB(new THREE.CanvasTexture(c));
      if (metal) {
        return new THREE.MeshStandardMaterial({
          map: tex,
          metalness: 0.52,
          roughness: 0.26,
          envMapIntensity: 1.25
        });
      }
      return new THREE.MeshToonMaterial({ map: tex, gradientMap: this.toonGradient });
    };

    const torsoFront = mk((ctx) => {
      ctx.fillStyle = '#1d4ed8'; ctx.fillRect(0, 0, 512, 512);
      // White blouse high collar & gold ribbon trim
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath(); ctx.moveTo(156, 0); ctx.lineTo(356, 0); ctx.lineTo(298, 92); ctx.lineTo(214, 92); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#facc15'; ctx.lineWidth = 8; ctx.stroke();
      // Polished silver knight breastplate cuirass
      const sg = ctx.createLinearGradient(60, 88, 452, 410);
      sg.addColorStop(0, '#94a3b8'); sg.addColorStop(0.32, '#f8fafc'); sg.addColorStop(0.68, '#cbd5e1'); sg.addColorStop(1, '#64748b');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.moveTo(54, 96); ctx.lineTo(458, 96); ctx.lineTo(426, 396); ctx.lineTo(256, 434); ctx.lineTo(86, 396); ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 10; ctx.stroke();
      // Royal gold dragon/lion filigree & center keel line
      ctx.strokeStyle = '#eab308'; ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(256, 108); ctx.lineTo(256, 416);
      ctx.moveTo(118, 162); ctx.quadraticCurveTo(256, 212, 394, 162);
      ctx.moveTo(132, 326); ctx.quadraticCurveTo(256, 366, 380, 326);
      ctx.stroke();
      // Royal blue & gold waist sash
      ctx.fillStyle = '#1e3a8a'; ctx.fillRect(0, 424, 512, 88);
      ctx.fillStyle = '#facc15'; ctx.fillRect(0, 424, 512, 16);
      ctx.strokeStyle = '#09090b'; ctx.lineWidth = 10; ctx.strokeRect(6, 6, 500, 500);
    }, true);

    const torsoBack = mk((ctx) => {
      ctx.fillStyle = '#1d4ed8'; ctx.fillRect(0, 0, 512, 512);
      ctx.fillStyle = '#cbd5e1'; ctx.fillRect(72, 92, 368, 324);
      ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 10; ctx.strokeRect(72, 92, 368, 324);
      ctx.strokeStyle = '#eab308'; ctx.lineWidth = 8;
      ctx.beginPath(); ctx.moveTo(256, 92); ctx.lineTo(256, 416); ctx.stroke();
      ctx.fillStyle = '#1e3a8a'; ctx.fillRect(0, 424, 512, 88);
      ctx.strokeStyle = '#09090b'; ctx.lineWidth = 10; ctx.strokeRect(6, 6, 500, 500);
    }, true);

    const armMat = mk((ctx) => {
      // Royal blue puffy sleeve -> white cuff -> silver knight gauntlet!
      ctx.fillStyle = '#1d4ed8'; ctx.fillRect(0, 0, 512, 236);
      ctx.fillStyle = '#f8fafc'; ctx.fillRect(0, 212, 512, 30);
      const sg = ctx.createLinearGradient(0, 242, 512, 242);
      sg.addColorStop(0, '#94a3b8'); sg.addColorStop(0.4, '#f8fafc'); sg.addColorStop(1, '#64748b');
      ctx.fillStyle = sg; ctx.fillRect(0, 242, 512, 270);
      ctx.strokeStyle = '#eab308'; ctx.lineWidth = 10;
      ctx.beginPath(); ctx.moveTo(0, 250); ctx.lineTo(512, 250); ctx.moveTo(0, 396); ctx.lineTo(512, 396); ctx.stroke();
      ctx.strokeStyle = '#09090b'; ctx.lineWidth = 10; ctx.strokeRect(6, 6, 500, 500);
    }, true);

    const legMat = mk((ctx) => {
      // Royal blue stocking upper -> polished silver armored greaves & sabatons!
      ctx.fillStyle = '#1e3a8a'; ctx.fillRect(0, 0, 512, 165);
      const sg = ctx.createLinearGradient(0, 165, 512, 165);
      sg.addColorStop(0, '#94a3b8'); sg.addColorStop(0.4, '#f8fafc'); sg.addColorStop(1, '#64748b');
      ctx.fillStyle = sg; ctx.fillRect(0, 165, 512, 347);
      ctx.strokeStyle = '#1d4ed8'; ctx.lineWidth = 14;
      ctx.beginPath(); ctx.moveTo(256, 175); ctx.lineTo(256, 470); ctx.stroke();
      ctx.strokeStyle = '#eab308'; ctx.lineWidth = 10;
      ctx.beginPath(); ctx.moveTo(0, 172); ctx.lineTo(512, 172); ctx.moveTo(0, 320); ctx.lineTo(512, 320); ctx.stroke();
      ctx.strokeStyle = '#09090b'; ctx.lineWidth = 10; ctx.strokeRect(6, 6, 500, 500);
    }, true);

    const blueSide = new THREE.MeshToonMaterial({ color: 0x1d4ed8, gradientMap: this.toonGradient });
    return { torsoMats: [blueSide, blueSide, blueSide, blueSide, torsoFront, torsoBack], armMat, legMat };
  }

  dressSaberR6(torso, head, lArm, rArm, lLeg, rLeg, extra) {
    const skinMat = new THREE.MeshToonMaterial({ color: 0xfce1cc, gradientMap: this.toonGradient });
    const royalBlue = new THREE.MeshToonMaterial({ color: 0x1d4ed8, gradientMap: this.toonGradient });
    const whiteCloth = new THREE.MeshToonMaterial({ color: 0xf8fafc, gradientMap: this.toonGradient });
    const silverArmor = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, emissive: 0x475569, emissiveIntensity: 0.25, metalness: 0.62, roughness: 0.22 });
    const goldTrim = new THREE.MeshStandardMaterial({ color: 0xffd700, emissive: 0xc98a00, emissiveIntensity: 0.45, metalness: 0.52, roughness: 0.20 });
    const blondeHair = new THREE.MeshToonMaterial({ color: 0xf5d056, gradientMap: this.toonGradient });
    const mats = this.createSaberR6Materials();

    // 1. Standardized Flush Roblox R6 Domed Head + Curved-Plane Saber Face Decal (Emerald Eyes!)
    this.buildR6Head(head, skinMat, blondeHair, extra);

    // 2. Sculpted Golden-Blonde Hair Cap + Cheek Framing Bangs + Back Bun + Royal Blue Ribbon + Iconic Ahoge!
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.39, 20, 14), blondeHair);
    cap.position.set(0, 0.55, -0.03);
    cap.scale.set(1.06, 0.80, 1.06);
    this.addInkOutline(cap, 1.045);
    head.add(cap);
    extra.hairMeshes.push(cap);

    // Soft side bangs framing forehead & cheeks cleanly outside face decal radius (r > 0.375)
    const saberStrands = [
      [0.0, 0.63, 0.31, 2.72, 0, 0.04, 0.30, 0.095, 0.12],
      [0.14, 0.62, 0.29, 2.66, 0, -0.18, 0.32, 0.09, 0.11],
      [-0.14, 0.62, 0.29, 2.66, 0, 0.18, 0.32, 0.09, 0.11],
      [0.30, 0.56, 0.20, 2.62, 0, -0.34, 0.48, 0.10, 0.10],
      [-0.30, 0.56, 0.20, 2.62, 0, 0.34, 0.48, 0.10, 0.10],
      [0.34, 0.52, 0.02, 2.52, 0, -0.42, 0.46, 0.10, 0.08],
      [-0.34, 0.52, 0.02, 2.52, 0, 0.42, 0.46, 0.10, 0.08]
    ];
    saberStrands.forEach(([x, y, z, rx, ry, rz, len, w, curve]) => {
      const s = this.createSmoothHairStrand(len, w, curve, blondeHair);
      s.position.set(x, y, z);
      s.rotation.set(rx, ry, rz);
      head.add(s);
      extra.hairMeshes.push(s);
    });

    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 12), blondeHair);
    bun.position.set(0, 0.50, -0.42);
    this.addInkOutline(bun, 1.05);
    head.add(bun);
    extra.hairMeshes.push(bun);

    // Royal blue ribbon bow behind bun
    const ribbon = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.10, 0.08), royalBlue);
    ribbon.position.set(0, 0.56, -0.36);
    this.addInkOutline(ribbon, 1.05);
    head.add(ribbon);

    // Iconic curved golden Ahoge strand on top of head!
    const ahoge = this.createCurvedHairLock(0.42, 0.055, 0.16, blondeHair, true);
    ahoge.position.set(0.04, 0.80, 0.04);
    ahoge.rotation.set(0.18, 0, -0.32);
    head.add(ahoge);
    extra.hairMeshes.push(ahoge);

    // 3. Flush Roblox R6 Torso (2:2:1 — 1.04 x 1.06 x 0.52) + Flowing Royal Knight Skirt & White Apron!
    const torsoMesh = new THREE.Mesh(new THREE.BoxGeometry(1.04, 1.06, 0.52), mats.torsoMats);
    torsoMesh.position.y = 0.53;
    torsoMesh.castShadow = true;
    this.addInkOutline(torsoMesh, 1.035);
    torso.add(torsoMesh);
    extra.r6TorsoMesh = torsoMesh;

    // 3D Sculpted Silver Waist Tassets & Royal Pleated Knight Skirt (fits cleanly above R6 boots!)
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.94, 0.94, 14), royalBlue);
    skirt.position.y = -0.43;
    this.addInkOutline(skirt, 1.03);
    torso.add(skirt);
    const goldHem = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.032, 6, 20), goldTrim);
    goldHem.rotation.x = Math.PI / 2;
    goldHem.position.y = -0.88;
    torso.add(goldHem);
    const apron = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.94, 0.10), whiteCloth);
    apron.position.set(0, -0.43, 0.54);
    apron.rotation.x = -0.28;
    this.addInkOutline(apron, 1.04);
    torso.add(apron);
    [-1, 1].forEach((sd) => {
      const tasset = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.56, 0.58), silverArmor);
      tasset.position.set(sd * 0.62, -0.22, 0);
      tasset.rotation.z = sd * 0.24;
      this.addInkOutline(tasset, 1.04);
      torso.add(tasset);
    });

    // 4. Flush Roblox R6 Arms (1:2:1 — 0.52 x 1.06 x 0.52) + Silver Shoulder Pauldrons + EXCALIBUR!
    [lArm, rArm].forEach((arm, idx) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.52, 1.06, 0.52), mats.armMat);
      m.position.y = -0.51;
      m.castShadow = true;
      this.addInkOutline(m, 1.04);
      arm.add(m);
      extra.armMeshes.push(m);

      const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), silverArmor);
      pauldron.position.y = 0.04;
      pauldron.scale.set(1.06, 0.85, 1.06);
      this.addInkOutline(pauldron, 1.04);
      arm.add(pauldron);

      if (idx === 1) {
        const sword = new THREE.Group();
        sword.add(new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.46, 8), royalBlue));
        const guard = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.16, 0.13), goldTrim);
        guard.position.y = 0.24;
        this.addInkOutline(guard, 1.05);
        sword.add(guard);
        const blade = new THREE.Mesh(
          new THREE.BoxGeometry(0.16, 2.30, 0.055),
          new THREE.MeshStandardMaterial({ color: 0xfef9c3, emissive: 0xfacc15, emissiveIntensity: 1.15, metalness: 0.85, roughness: 0.14 })
        );
        blade.position.y = 1.46;
        sword.add(blade);
        sword.rotation.x = Math.PI * 0.48;
        sword.position.set(0, -1.04, 0.24);
        arm.add(sword);
      }
    });

    // 5. Flush Roblox R6 Legs (1:2:1 — 0.52 x 1.06 x 0.52)
    [lLeg, rLeg].forEach((leg) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.52, 1.06, 0.52), mats.legMat);
      m.position.y = -0.53;
      m.castShadow = true;
      this.addInkOutline(m, 1.04);
      leg.add(m);
      extra.legMeshes.push(m);
    });
  }

  // ============================================================
  // APPLY VISUAL TRANSFORMATION FOR FORM LEVEL (SSJ1-4, GEAR 3-5, KURAMA!)
  // ============================================================
  applyFormVisual(visual, formIndex) {
    if (visual._hitFlashing) this.setHitFlash(visual, false);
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
    visual.awakened = visual.charId === 'jinwoo' ? formIndex >= 5 : formIndex > 0;

    // --- GOKU HIGH-GRADE R6: BASE -> SSJ1/2 -> SSJ3 -> SSJ4 -> ULTRA INSTINCT! ---
    if (visual.charId === 'goku') {
      const isSSJ4 = formIndex === 4;
      const isUI = formIndex === 5;
      const outfitMode = isUI ? 5 : (isSSJ4 ? 4 : 0);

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
      ex.gilFormIndex = formIndex;
      const gMats = this.createGilgameshMaterials(awakened ? 1 : 0);

      if (ex.r6HeadMesh && ex.r6HeadMesh.material) {
        ex.r6HeadMesh.material.color.setHex(awakened ? 0xe6b993 : 0xd3a481);
      }
      if (ex.r6TorsoMesh) ex.r6TorsoMesh.material = gMats.torsoMats;
      if (ex.armMeshes.length >= 2) {
        ex.armMeshes[0].material = gMats.rightArmMat; // lArm (-X, viewer's LEFT = right arm bracer)
        ex.armMeshes[1].material = gMats.leftArmMat;  // rArm (+X, viewer's RIGHT = bare + chains)
      }

      // Sync real Roblox OBJ meshes + Form 1/2 overlays cleanly!
      this.syncGilgameshObjVisibility(ex, formIndex);
      if (ex.astdBackAura) ex.astdBackAura.visible = awakened;
      visual.auraShell.material.opacity = 0;
    }

    // --- SUNG JIN-WOO: 7 ABA STAGES (0=E Rank -> 1=Underdog -> 2=Necromancer -> 3=Ant Killer -> 4=Giant Killer -> 5=King -> 6=Shadow Monarch!) ---
    if (visual.charId === 'jinwoo') {
      const sjMats = this.createJinWooMaterials(formIndex);
      if (ex.r6TorsoMesh) ex.r6TorsoMesh.material = sjMats.torsoMats;
      ex.armMeshes.forEach((m) => { m.material = sjMats.armMat; });
      ex.legMeshes.forEach((m) => { m.material = sjMats.legMat; });
      if (ex.r6HeadMesh && ex.r6HeadMesh.material) {
        ex.r6HeadMesh.material.color.setHex(
          formIndex === 0 ? 0xd6ad8a : (formIndex === 6 ? 0x07050c : 0xc89f79)
        );
      }

      // 2-Tier ABA Hair vs Stage 6 Horned Shadow Monarch Helmet
      if (ex.sjHairERank) ex.sjHairERank.visible = formIndex <= 2;
      if (ex.sjHairMonarch) ex.sjHairMonarch.visible = formIndex >= 3 && formIndex <= 5;
      if (ex.sjMonarchHelmet) ex.sjMonarchHelmet.visible = formIndex === 6;
      if (ex.sjHeadTopDome) ex.sjHeadTopDome.visible = formIndex !== 6;

      // Stage 3 Ant Killer open black trenchcoat collar & coat tails ONLY
      if (ex.sjCollar) ex.sjCollar.visible = formIndex === 3;
      if (ex.sjCoatTails) ex.sjCoatTails.visible = formIndex === 3;

      // Stages 5 (King) & 6 (Shadow Monarch): Full Black Monarch Plate Armor + Upward-Spiked Pauldrons (+ Stage 6 Chest Core!)
      if (ex.sjMonarchArmor) ex.sjMonarchArmor.visible = formIndex >= 5;
      if (ex.sjMonarchPauldrons) ex.sjMonarchPauldrons.forEach((p) => { p.visible = formIndex >= 5; });
      if (ex.sjMonarchCore) ex.sjMonarchCore.visible = formIndex === 6;

      // Exact ABA Weapon Loadout per stage:
      // 0: R=iron | 1: R=kasaka | 2: L=kasaka, R=knight_killer | 3: L=knight_killer, R=baruka
      // 4: Dual demon_king | 5: Dual kamish | 6: Dual monarch
      const loadout = [
        { l: null,            r: 'iron' },
        { l: null,            r: 'kasaka' },
        { l: 'kasaka',        r: 'knight_killer' },
        { l: 'knight_killer', r: 'baruka' },
        { l: 'demon_king',    r: 'demon_king' },
        { l: 'kamish',        r: 'kamish' },
        { l: 'monarch',       r: 'monarch' }
      ][Math.max(0, Math.min(6, formIndex))];

      if (ex.sjLeftDaggers) {
        Object.keys(ex.sjLeftDaggers).forEach((k) => { ex.sjLeftDaggers[k].visible = (k === loadout.l); });
      }
      if (ex.sjRightDaggers) {
        Object.keys(ex.sjRightDaggers).forEach((k) => { ex.sjRightDaggers[k].visible = (k === loadout.r); });
      }

      if (ex.astdBackAura && ex.flameMat) {
        ex.astdBackAura.visible = formIndex >= 5;
        ex.astdBackAura.scale.setScalar(formIndex === 6 ? 1.24 : 1.0);
        ex.flameMat.map = formIndex === 6
          ? this.createFlameAuraTexture('rgba(216, 180, 254, 0.96)', 'rgba(139, 92, 246, 0.56)')
          : this.createFlameAuraTexture('rgba(168, 85, 247, 0.88)', 'rgba(56, 189, 248, 0.44)');
        ex.flameMat.needsUpdate = true;
      }
      visual.auraShell.material.opacity = 0;
    }

    // --- NARUTO R6: 1=SAGE MODE, 2=4-TAILS V2, 3=8-TAILS SKELETON, 4=KURAMA KCM2 ---
    if (visual.charId === 'naruto') {
      const nMats = this.createNarutoR6Materials(formIndex);
      if (ex.r6TorsoMesh) ex.r6TorsoMesh.material = nMats.torsoMats;
      ex.armMeshes.forEach((m) => { m.material = nMats.armMat; });
      ex.legMeshes.forEach((m) => { m.material = nMats.legMat; });
      if (ex.r6HeadMesh && ex.r6HeadMesh.material) {
        ex.r6HeadMesh.material.color.setHex(
          formIndex === 2 ? 0x7f1d1d : (formIndex === 3 ? 0xb91c1c : (formIndex === 4 ? 0xfde047 : 0xf4caa2))
        );
      }
      if (ex.narutoHairMat) {
        ex.narutoHairMat.color.setHex(
          formIndex === 2 ? 0x5c0a0a : (formIndex === 3 ? 0x991b1b : (formIndex === 4 ? 0xfef08a : 0xfacc15))
        );
      }

      if (ex.sageCloak) ex.sageCloak.visible = formIndex === 1;
      if (ex.eightTailsSkeleton) ex.eightTailsSkeleton.visible = formIndex === 3;
      visual.rigRoot.scale.setScalar(formIndex === 3 ? 0.92 * 1.15 : 0.92);

      ex.kuramaTails.forEach((tail, idx) => {
        if (formIndex <= 1) {
          tail.visible = false;
        } else if (formIndex === 2) {
          tail.visible = idx >= 2 && idx <= 5;
          tail.material.color.setHex(0x991b1b);
        } else if (formIndex === 3) {
          tail.visible = idx < 8;
          tail.material.color.setHex(0xea580c);
        } else {
          tail.visible = true;
          tail.material.color.setHex(0xfde047);
        }
      });

      if (ex.astdBackAura && ex.flameMat) {
        ex.astdBackAura.visible = formIndex >= 2;
        ex.flameMat.map = formIndex === 4
          ? this.createFlameAuraTexture('rgba(254, 249, 195, 0.95)', 'rgba(249, 115, 22, 0.52)')
          : this.createFlameAuraTexture('rgba(254, 202, 202, 0.85)', 'rgba(185, 28, 28, 0.55)');
        ex.flameMat.needsUpdate = true;
      }
      visual.auraShell.material.opacity = 0;
    }

    // Refresh curved-plane face expression cleanly for the new form!
    visual.auraShell.visible = visual.auraShell.material.opacity > 0.005;
    this.setFaceExpression(visual, visual.faceState || 'idle');
  }

  setAwakened(visual, active) {
    visual.awakened = active || (visual.charId === 'jinwoo' ? visual.formIndex >= 5 : visual.formIndex > 0);
    if (visual.charId === 'jinwoo') {
      visual.auraShell.material.opacity = 0;
      visual.auraShell.visible = false;
      const auraOn = active || visual.formIndex >= 5;
      if (visual.extra.astdBackAura) visual.extra.astdBackAura.visible = auraOn;
      this.setFaceExpression(visual, visual.faceState || 'idle');
      return;
    }
    if (visual.awakened) {
      visual.auraShell.material.opacity = (visual.charId === 'saber') ? 0.34 : 0;
    } else {
      visual.auraShell.material.opacity = 0;
    }
    visual.auraShell.visible = visual.auraShell.material.opacity > 0.005;
    this.setFaceExpression(visual, visual.faceState || 'idle');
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

    // Aura & Form Extras Animation (Goku, Luffy, Gilgamesh, Jin-Woo & Naruto use soft flame aura planes!)
    const usesFlamePlanes = visual.charId === 'goku' || visual.charId === 'luffy' || visual.charId === 'gilgamesh' || visual.charId === 'jinwoo' || visual.charId === 'naruto';
    if (!usesFlamePlanes && (visual.awakened || visual.formIndex > 0 || state.charging || state.anim === 'cast_beam' || state.anim === 'ultimate')) {
      visual.auraShell.material.opacity = state.charging ? 0.42 : (0.24 + Math.sin(elapsed * 14) * 0.1);
      visual.auraShell.rotation.y += dt * (state.charging ? 8.5 : 4.0);
    } else {
      visual.auraShell.material.opacity = Math.max(0, visual.auraShell.material.opacity - dt * 2.5);
    }
    visual.auraShell.visible = visual.auraShell.material.opacity > 0.005;

    if (visual.extra.ssjLightning) {
      const hasLightning = (visual.charId === 'goku' && visual.formIndex >= 2) || (state.charging && visual.charId === 'goku' && visual.formIndex >= 1);
      visual.extra.ssjLightning.visible = hasLightning && Math.sin(elapsed * 26) > -0.55;
      if (hasLightning) visual.extra.ssjLightning.rotation.y += dt * 12.0;
    }
    if (visual.extra.astdBackAura) {
      const showFlame = visual.charId === 'jinwoo'
        ? (visual.formIndex >= 5 || state.charging || (state.awakenedTimer || 0) > 0 || (state.buffTimer || 0) > 0)
        : (visual.charId === 'naruto'
          ? (visual.formIndex >= 2 || state.charging)
          : (visual.formIndex >= 1 || state.charging));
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
    if (visual.extra.eaWeapon && visual.extra.eaWeapon.visible) {
      visual.extra.eaWeapon.rotation.y += dt * 3.2;
    }

    // Gilgamesh Immortal / One-Shot Golden Sphere (HP <= 30%!)
    if (visual.extra.immortalDome) {
      const imm = (state.gilgameshImmortalTimer || 0) > 0;
      visual.extra.immortalDome.material.opacity = imm ? 0.55 + Math.sin(elapsed * 18) * 0.15 : 0;
      visual.extra.immortalDome.visible = visual.extra.immortalDome.material.opacity > 0.005;
      if (imm) {
        visual.extra.immortalDome.rotation.y += dt * 3.5;
        visual.extra.immortalDome.rotation.x += dt * 1.8;
      }
    }

    if (visual.extra.guardShield) {
      const targetOp = state.blocking || state.invulnerable > 0 ? 0.48 : 0;
      visual.extra.guardShield.material.opacity += (targetOp - visual.extra.guardShield.material.opacity) * Math.min(1, dt * 12);
      visual.extra.guardShield.visible = visual.extra.guardShield.material.opacity > 0.005;
      if (visual.extra.guardShield.visible) {
        visual.extra.guardShield.rotation.y += dt * 2.5;
      }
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

    const baseHipY = 1.06;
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
    } else if (state.anim === 'gil_point_away') {
      // Exact ABA Exterminate / Rapid Fire pose: Gilgamesh looks arrogantly away while pointing forward!
      torsoRy = -0.68;
      torsoRx = -0.04;
      rArmRx = -1.52;
      rArmRz = -0.58;
      lArmRx = 0.14;
      lArmRz = 0.22;
      lLegRx = -0.06;
      rLegRx = 0.06;
    } else if (state.anim === 'gil_zasshu_turn') {
      // Exact ABA ZASSHU! counter pose: Turns his back 180° disdainfully calling opponent "Mongrel"!
      torsoRy = Math.PI * 0.94;
      torsoRx = -0.05;
      lArmRx = -0.45; lArmRz = -0.32;
      rArmRx = -0.45; rArmRz = 0.32;
    } else if (state.anim === 'gil_enuma_charge') {
      // Exact ABA Enuma Elish pose: Levitates high holding spinning Ea straight ABOVE HIS HEAD!
      hipY = baseHipY + 0.14;
      torsoRx = -0.14;
      torsoRy = -0.18;
      lArmRx = -2.92;
      lArmRz = 0.18;
      rArmRx = 0.12;
      rArmRz = -0.35;
      lLegRx = 0.22;
      rLegRx = -0.18;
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
      } else if (visual.charId === 'jinwoo') {
        // High-speed dual-dagger assassin X-slash!
        torsoRy = odd ? -0.62 : 0.62;
        torsoRx = 0.28;
        lArmRx = -1.55 + swing * 0.95;
        rArmRx = -1.55 - swing * 0.95;
        lArmRz = 0.36; rArmRz = -0.36;
        lLegRx = -0.30; rLegRx = 0.30;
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
      const isJinWoo = visual.charId === 'jinwoo';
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
      } else if (isJinWoo) {
        // Shadow Monarch cool low-ready outward dual-dagger assassin stance (arms clear of torso!)
        torsoRy = -0.10;
        torsoRx = 0.04;
        lArmRx = -0.12 + b * 0.03;
        rArmRx = -0.18 - b * 0.03;
        lArmRz = -0.14;
        rArmRz = 0.14;
        lLegRx = -0.08;
        rLegRx = 0.10;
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
