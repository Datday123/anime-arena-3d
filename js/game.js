// ============================================================
// ANIME MULTIVERSE CLASH 3D — Core Game Engine, Camera & Controls
// Controls:
//  - WASD: Move relative to camera | Space: Jump | Shift/F: Block
//  - 1, 2, 3, 4: Character Skills | 5 or Left Click (M1): Basic Attack
//  - 6: Ultimate / Awakening Skill | Click on-screen skill icons anytime!
//  - Mouse + Arrow Keys / Q,E: Rotate Camera | R: Switch Camera Mode
// ============================================================
window.AnimeArena = window.AnimeArena || {};

const CAMERA_MODES = [
  { id: 'lock_tps', label: 'Sau Lưng (Khóa Mục Tiêu)' },
  { id: 'free_tps', label: 'Tự Do 360° (Chuột & Phím)' },
  { id: 'side_25d', label: 'Đối Kháng Ngang (2.5D)' },
  { id: 'close_ots', label: 'Cận Cảnh Vai (Action)' }
];

class AnimeArenaGame {
  constructor() {
    if (THREE.ColorManagement) {
      THREE.ColorManagement.legacyMode = false;
    }
    this.canvas = document.getElementById('game-canvas');
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputEncoding = THREE.sRGBEncoding;
    if ('outputColorSpace' in this.renderer && THREE.SRGBColorSpace) {
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    }
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.00;

    this.scene = new THREE.Scene();
    this.scene.environment = this.createStudioEnvironment();
    this.camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.2, 600);

    // Cinematic Post-Processing Pipeline (HDR EffectComposer + RenderPass + Selective UnrealBloomPass + ACES/sRGB OutputPass)
    this.composer = null;
    this.renderPass = null;
    this.bloomPass = null;
    this.outputPass = null;
    this.initPostProcessing();

    this.arena = new window.AnimeArena.ArenaBuilder(this.scene);
    this.combat = new window.AnimeArena.CombatEngine(this.scene, this);
    this.ai = new window.AnimeArena.BotAI();
    this.net = new window.AnimeArena.NetworkManager();

    // Game State
    this.inMatch = false;
    this.matchOver = false;
    this.mode = 'solo'; // 'solo' | 'online'
    this.selectedP1Char = 'goku';
    this.selectedP2Char = 'naruto';
    this.selectedArena = 'final_valley';
    this.remoteChar = 'naruto';
    this.localReady = false;
    this.remoteReady = false;

    this.fighters = [];
    this.localPlayer = null;
    this.remotePlayer = null;

    // Input & Camera State
    this.keys = {};
    this.camModeIndex = 0;
    this.camYaw = 0;
    this.camPitch = 0.26;
    this.camOffsetYaw = 0;
    this.isRightDragging = false;
    this.pointerLocked = false;
    this.lastMouseX = 0;
    this.lastMouseY = 0;
    this.mouseNormX = 0;
    this.mouseNormY = 0;
    this.shakeAmount = 0;
    this.hitstopTimer = 0;
    this.netSyncAccum = 0;
    this.matchTimer = 180;
    this.chargeVfxAccum = 0;
    this.chargeSfxAccum = 0;
    this.hudChargeHeld = false;
    this.dummyTotalDmg = 0;
    this.dummyMaxHit = 0;

    // Preview background arena while on Menu
    this.arena.build(this.selectedArena);
    this.previewAngle = 0;

    this.clock = new THREE.Clock();
    this.elapsed = 0;
    this.fighterElapsed = 0;

    this.bindInputs();
    this.bindNetwork();
    this.bindUI();
    this.animate();
  }

  initPostProcessing() {
    try {
      if (THREE.EffectComposer && THREE.RenderPass && THREE.UnrealBloomPass && THREE.ShaderPass) {
        const w = window.innerWidth;
        const h = window.innerHeight;
        const canHalfFloat = !!(
          THREE.HalfFloatType &&
          this.renderer.capabilities &&
          (this.renderer.capabilities.isWebGL2 || this.renderer.extensions.get('EXT_color_buffer_half_float'))
        );
        const renderTarget = new THREE.WebGLRenderTarget(w, h, {
          minFilter: THREE.LinearFilter,
          magFilter: THREE.LinearFilter,
          format: THREE.RGBAFormat,
          type: canHalfFloat ? THREE.HalfFloatType : THREE.UnsignedByteType
        });

        this.composer = new THREE.EffectComposer(this.renderer, renderTarget);
        if (typeof this.composer.setPixelRatio === 'function') {
          this.composer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        }
        this.composer.setSize(w, h);

        this.renderPass = new THREE.RenderPass(this.scene, this.camera);
        this.composer.addPass(this.renderPass);

        // Crisp daylight HDR threshold (1.15) on HalfFloat buffer so ONLY glowing eyes, sun glare,
        // energy beams, sparks & skill trails bloom — zero haze on grass, sky, clouds, or fighters!
        this.bloomPass = new THREE.UnrealBloomPass(
          new THREE.Vector2(w, h),
          0.32,
          0.30,
          1.15
        );
        this.composer.addPass(this.bloomPass);

        // Final Output Pass: ACESFilmicToneMapping + Linear-to-sRGB encoding to screen
        const outputShader = {
          uniforms: {
            tDiffuse: { value: null },
            exposure: { value: 1.00 }
          },
          vertexShader: [
            'varying vec2 vUv;',
            'void main() {',
            '  vUv = uv;',
            '  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);',
            '}'
          ].join('\n'),
          fragmentShader: [
            'uniform sampler2D tDiffuse;',
            'uniform float exposure;',
            'varying vec2 vUv;',
            'vec3 RRTAndODTFit(vec3 v) {',
            '  vec3 a = v * (v + 0.0245786) - 0.000090537;',
            '  vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081;',
            '  return a / b;',
            '}',
            'vec3 acesFilmicToneMap(vec3 color, float expVal) {',
            '  mat3 ACESInputMat = mat3(',
            '    0.59719, 0.07600, 0.02840,',
            '    0.35458, 0.90834, 0.13383,',
            '    0.04823, 0.01566, 0.83777',
            '  );',
            '  mat3 ACESOutputMat = mat3(',
            '     1.60475, -0.10208, -0.00327,',
            '    -0.53108,  1.10813, -0.07276,',
            '    -0.07367, -0.00605,  1.07602',
            '  );',
            '  color *= expVal / 0.6;',
            '  color = ACESInputMat * color;',
            '  color = RRTAndODTFit(color);',
            '  color = ACESOutputMat * color;',
            '  return clamp(color, 0.0, 1.0);',
            '}',
            'vec3 linearToSRGB(vec3 c) {',
            '  vec3 safeC = max(c, vec3(0.0000001));',
            '  return mix(c * 12.92, 1.055 * pow(safeC, vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c));',
            '}',
            'void main() {',
            '  vec4 texel = texture2D(tDiffuse, vUv);',
            '  vec3 mapped = acesFilmicToneMap(max(texel.rgb, vec3(0.0)), exposure);',
            '  vec3 srgb = linearToSRGB(mapped);',
            '  gl_FragColor = vec4(srgb, texel.a);',
            '}'
          ].join('\n')
        };
        this.outputPass = new THREE.ShaderPass(outputShader);
        if (this.outputPass.material) {
          this.outputPass.material.toneMapped = false;
        }
        this.composer.addPass(this.outputPass);
      }
    } catch (err) {
      console.warn('[AnimeArena] Post-processing disabled, falling back to WebGLRenderer:', err);
      this.composer = null;
      this.renderPass = null;
      this.bloomPass = null;
      this.outputPass = null;
    }
  }

  // Build Studio-Grade Procedural IBL Environment Map for real glossy reflections on gold armor, hair, water & glass!
  createStudioEnvironment() {
    try {
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      pmrem.compileEquirectangularShader();
      const envScene = new THREE.Scene();

      // Stylized Daylight Anime Sky Gradient Sphere inside environment dome
      const c = document.createElement('canvas');
      c.width = 256; c.height = 128;
      const ctx = c.getContext('2d');
      const g = ctx.createLinearGradient(0, 0, 0, 128);
      g.addColorStop(0.0, '#3898e0');
      g.addColorStop(0.32, '#8fd4f5');
      g.addColorStop(0.50, '#f5ebd0');
      g.addColorStop(0.58, '#3b5932');
      g.addColorStop(1.0, '#23381e');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 256, 128);
      const skyTex = new THREE.CanvasTexture(c);
      skyTex.encoding = THREE.sRGBEncoding;
      if ('colorSpace' in skyTex && THREE.SRGBColorSpace) {
        skyTex.colorSpace = THREE.SRGBColorSpace;
      }
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(40, 24, 16),
        new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide })
      );
      envScene.add(dome);

      // Moderate Daylight Softbox Panels so gold armor & hair catch crisp natural highlights without washing out grass or skin
      const panels = [
        { pos: [-16, 20, 14], size: [10, 7], col: 0xc7b998, rot: [0.65, 0.55, 0] },
        { pos: [18, 14, 10], size: [9, 6], col: 0x6da9cc, rot: [0.4, -0.85, 0] },
        { pos: [0, 16, -20], size: [12, 6], col: 0x9e8c5c, rot: [-0.55, 0, 0] },
        { pos: [0, -14, 0], size: [24, 24], col: 0x2f4a28, rot: [-Math.PI / 2, 0, 0] }
      ];
      panels.forEach((p) => {
        const m = new THREE.Mesh(
          new THREE.PlaneGeometry(p.size[0], p.size[1]),
          new THREE.MeshBasicMaterial({ color: p.col, side: THREE.DoubleSide })
        );
        m.position.set(p.pos[0], p.pos[1], p.pos[2]);
        m.rotation.set(p.rot[0], p.rot[1], p.rot[2]);
        envScene.add(m);
      });

      const rt = pmrem.fromScene(envScene, 0.04);
      pmrem.dispose();
      return rt.texture;
    } catch (_) {
      return null;
    }
  }

  // ============================================================
  // FIGHTER CREATION & MATCH LIFECYCLE
  // ============================================================
  createFighter(charId, spawnPos, yaw, isLocal) {
    const isDummy = charId === 'dummy';
    const cfg = isDummy
      ? { id: 'dummy', name: 'Người Rơm Tập Luyện', seriesTag: 'TRAINING DUMMY', stats: { maxHp: 5000, maxEnergy: 100, speed: 0, jumpForce: 0, baseDamage: 0, defense: 0 }, skills: [] }
      : (window.AnimeArena.CHARACTERS[charId] || window.AnimeArena.CHARACTERS.goku);
    const visual = window.AnimeArena.modelFactory.createFighterVisual(charId, false, null);
    visual.root.position.copy(spawnPos);
    visual.root.rotation.y = yaw;
    this.scene.add(visual.root);

    return {
      charId,
      isDummy,
      dummyRegenDelay: 0,
      config: cfg,
      visual,
      isLocal,
      pos: spawnPos.clone(),
      vel: new THREE.Vector3(),
      targetNetPos: spawnPos.clone(),
      yaw,
      hp: cfg.stats.maxHp,
      maxHp: cfg.stats.maxHp,
      energy: 50,
      maxEnergy: cfg.stats.maxEnergy,
      formIndex: 0,
      gilgameshPassiveUsed: false,
      gilgameshImmortalTimer: 0,
      cooldowns: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 },
      onGround: true,
      jumpsLeft: 2,
      blocking: false,
      charging: false,
      anim: 'idle',
      animTimer: 0,
      stunTimer: 0,
      invulnerable: 0,
      awakenedTimer: 0,
      buffTimer: 0,
      comboStep: 0,
      hitCombo: 0,
      hitComboReset: 0,
      hitFlashFrames: 0,
      exprTimer: 0,
      _autoExpr: 'idle',
      _hadExprTimer: false
    };
  }

  clearFighters() {
    this.fighters.forEach((f) => {
      if (f.visual && f.visual.root) this.scene.remove(f.visual.root);
    });
    this.fighters = [];
    this.localPlayer = null;
    this.remotePlayer = null;
  }

  startMatch(mode, p1Char, p2Char, arenaId) {
    window.AnimeArena.sound.play('transform');
    this.mode = mode;
    this.selectedArena = arenaId;
    this.inMatch = true;
    this.matchOver = false;
    this.hitstopTimer = 0;
    this.matchTimer = 180;
    this.dummyTotalDmg = 0;
    this.dummyMaxHit = 0;

    this.combat.clear();
    this.clearFighters();
    this.arena.build(arenaId);

    const isHost = mode !== 'online' || this.net.role === 'host';
    const localChar = isHost ? p1Char : p2Char;
    const oppChar = mode === 'training' ? 'dummy' : (isHost ? p2Char : p1Char);

    const p1Pos = new THREE.Vector3(0, 0, 18);
    const p2Pos = new THREE.Vector3(0, 0, -18);

    const localSpawn = isHost ? p1Pos : p2Pos;
    const oppSpawn = isHost ? p2Pos : p1Pos;
    const localYaw = isHost ? Math.PI : 0;
    const oppYaw = isHost ? 0 : Math.PI;

    this.localPlayer = this.createFighter(localChar, localSpawn, localYaw, true);
    this.remotePlayer = this.createFighter(oppChar, oppSpawn, oppYaw, false);
    this.fighters = [this.localPlayer, this.remotePlayer];

    this.camYaw = localYaw;
    this.camOffsetYaw = 0;
    this.camPitch = 0.26;

    // Show HUD, hide Menu
    document.getElementById('menu-overlay').classList.add('hidden');
    document.getElementById('ko-overlay').classList.add('hidden');
    document.getElementById('hud').classList.remove('hidden');

    this.buildSkillBarHUD();
    this.updateHUDNames();
    this.updateCameraBadge();
    const dummyPanel = document.getElementById('dummy-stats-pill');
    if (dummyPanel) dummyPanel.classList.toggle('hidden', mode !== 'training');
    this.showSkillBanner(mode === 'training' ? 'CHẾ ĐỘ TẬP LUYỆN — ĐÁNH NGƯỜI RƠM!' : 'BẮT ĐẦU TRẬN ĐẤU!', mode === 'training' ? '#4ade80' : '#38bdf8');
  }

  recordDummyDamage(dmg) {
    this.dummyTotalDmg += dmg;
    if (dmg > this.dummyMaxHit) this.dummyMaxHit = dmg;
    const el = document.getElementById('dummy-stats-pill');
    if (el) el.textContent = `🎯 Tổng DMG: ${this.dummyTotalDmg} | Đòn mạnh nhất: ${this.dummyMaxHit}`;
  }

  returnToMenu() {
    this.inMatch = false;
    this.matchOver = false;
    this.hitstopTimer = 0;
    if (document.pointerLockElement) {
      document.exitPointerLock();
    }
    this.combat.clear();
    this.clearFighters();
    document.getElementById('hud').classList.add('hidden');
    document.getElementById('ko-overlay').classList.add('hidden');
    document.getElementById('menu-overlay').classList.remove('hidden');
  }

  onFighterKO(winner, loser) {
    if (this.matchOver) return;
    this.matchOver = true;
    window.AnimeArena.sound.play('ko');
    this.addShake(1.1);
    if (winner && winner.visual && typeof winner.visual.setFaceExpression === 'function') {
      winner.exprTimer = 0;
      winner._autoExpr = 'win';
      winner.visual.setFaceExpression('win');
    }
    if (loser && loser.visual && typeof loser.visual.setFaceExpression === 'function') {
      loser.exprTimer = 0;
      loser._autoExpr = 'hurt';
      loser.visual.setFaceExpression('hurt');
    }
    const localWon = winner === this.localPlayer;
    const koOverlay = document.getElementById('ko-overlay');
    document.getElementById('ko-title').textContent = localWon ? 'CHIẾN THẮNG!' : 'THẤT BẠI!';
    document.getElementById('ko-title').style.color = localWon ? '#fde047' : '#f87171';
    document.getElementById('ko-sub').textContent = `${winner.config.name} đã hạ gục ${loser.config.name}!`;
    setTimeout(() => {
      koOverlay.classList.remove('hidden');
    }, 900);
  }

  // ============================================================
  // INPUTS: WASD, 1-6, M1, MOUSE CAMERA, KEYBOARD CAMERA, R KEY
  // ============================================================
  bindInputs() {
    window.addEventListener('resize', () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
      if (this.composer) {
        this.composer.setSize(w, h);
      }
      if (this.bloomPass) {
        this.bloomPass.setSize(w, h);
      }
    });

    window.addEventListener('keydown', (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      const code = e.code;
      this.keys[code] = true;

      if (!this.inMatch || this.matchOver) return;

      // Skills 1 - 6 (Numbers 1..6 and Numpad 1..6)
      if (code === 'Digit1' || code === 'Numpad1') this.useLocalSkill(1);
      else if (code === 'Digit2' || code === 'Numpad2') this.useLocalSkill(2);
      else if (code === 'Digit3' || code === 'Numpad3') this.useLocalSkill(3);
      else if (code === 'Digit4' || code === 'Numpad4') this.useLocalSkill(4);
      else if (code === 'Digit5' || code === 'Numpad5') this.useLocalSkill(5);
      else if (code === 'Digit6' || code === 'Numpad6') this.useLocalSkill(6);
      else if (code === 'KeyF') {
        this.combat.transformFighter(this.localPlayer, false);
      } else if (code === 'KeyR') {
        this.cycleCameraMode();
      } else if (code === 'Space') {
        e.preventDefault();
        this.tryJump(this.localPlayer);
      } else if (code === 'KeyL') {
        this.togglePointerLock();
      } else if (code === 'Escape' && document.pointerLockElement) {
        document.exitPointerLock();
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys[e.code] = false;
    });

    // Mouse: Left Click (M1) on canvas = Basic Attack [5], Right Click drag = Free 360 Camera Orbit
    this.canvas.addEventListener('mousedown', (e) => {
      if (!this.inMatch || this.matchOver) return;
      if (e.button === 0) {
        this.useLocalSkill(5);
      } else if (e.button === 2) {
        this.isRightDragging = true;
        this.lastMouseX = e.clientX;
        this.lastMouseY = e.clientY;
      }
    });

    window.addEventListener('mouseup', (e) => {
      if (e.button === 2) this.isRightDragging = false;
    });

    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    window.addEventListener('mousemove', (e) => {
      if (!this.inMatch) return;

      if (this.pointerLocked) {
        this.rotateCameraBy(e.movementX * 0.0042, e.movementY * 0.0032);
      } else if (this.isRightDragging) {
        const dx = e.clientX - this.lastMouseX;
        const dy = e.clientY - this.lastMouseY;
        this.lastMouseX = e.clientX;
        this.lastMouseY = e.clientY;
        this.rotateCameraBy(dx * 0.0065, dy * 0.0045);
      } else {
        // Gentle mouse-follow camera sway even without holding RMB or locking cursor,
        // so moving mouse always responds smoothly while keeping Skill Icons 100% clickable!
        const nx = (e.clientX / window.innerWidth) * 2 - 1;
        const ny = (e.clientY / window.innerHeight) * 2 - 1;
        const dx = nx - this.mouseNormX;
        const dy = ny - this.mouseNormY;
        this.mouseNormX = nx;
        this.mouseNormY = ny;
        if (e.target === this.canvas) {
          this.rotateCameraBy(dx * 0.85, dy * 0.35);
        }
      }
    });

    document.addEventListener('pointerlockchange', () => {
      this.pointerLocked = document.pointerLockElement === this.canvas;
      const btn = document.getElementById('btn-lock-mouse');
      if (btn) {
        btn.textContent = this.pointerLocked ? '🔓 Mở Khóa Chuột (ESC)' : '🖱️ Khóa Chuột 360° (L)';
      }
    });
  }

  togglePointerLock() {
    if (!this.inMatch) return;
    if (document.pointerLockElement === this.canvas) {
      document.exitPointerLock();
    } else if (this.canvas.requestPointerLock) {
      this.canvas.requestPointerLock();
    }
  }

  rotateCameraBy(deltaYaw, deltaPitch) {
    const mode = CAMERA_MODES[this.camModeIndex].id;
    if (mode === 'lock_tps') {
      this.camOffsetYaw = Math.max(-1.45, Math.min(1.45, this.camOffsetYaw - deltaYaw));
    } else {
      this.camYaw -= deltaYaw;
    }
    this.camPitch = Math.max(0.06, Math.min(1.12, this.camPitch + deltaPitch));
  }

  cycleCameraMode() {
    this.camModeIndex = (this.camModeIndex + 1) % CAMERA_MODES.length;
    this.camOffsetYaw = 0;
    window.AnimeArena.sound.play('ui');
    this.updateCameraBadge();
    this.showToast(`Góc quay [R]: ${CAMERA_MODES[this.camModeIndex].label}`, '#38bdf8');
  }

  updateCameraBadge() {
    const el = document.getElementById('hud-cam-mode');
    if (el) el.textContent = `🎥 [R] ${CAMERA_MODES[this.camModeIndex].label}`;
  }

  useLocalSkill(slotIndex) {
    if (!this.inMatch || this.matchOver || !this.localPlayer) return;
    this.combat.triggerSkill(this.localPlayer, this.remotePlayer, slotIndex, false);
  }

  tryJump(fighter) {
    if (!fighter || fighter.hp <= 0 || fighter.stunTimer > 0) return;
    if (fighter.jumpsLeft > 0) {
      fighter.vel.y = fighter.config.stats.jumpForce;
      fighter.onGround = false;
      fighter.jumpsLeft -= 1;
      window.AnimeArena.sound.play('jump');
    }
  }

  // ============================================================
  // PHYSICS, PLAYER MOVEMENT & CAMERA UPDATE
  // ============================================================
  updateLocalPlayer(dt) {
    const p = this.localPlayer;
    if (!p || p.hp <= 0) return;

    // Keyboard camera rotation (Arrow keys or Q/E)
    const keyRotSpeed = 2.25;
    if (this.keys['ArrowLeft'] || this.keys['KeyQ']) this.rotateCameraBy(-keyRotSpeed * dt, 0);
    if (this.keys['ArrowRight'] || this.keys['KeyE']) this.rotateCameraBy(keyRotSpeed * dt, 0);
    if (this.keys['ArrowUp']) this.rotateCameraBy(0, -1.4 * dt);
    if (this.keys['ArrowDown']) this.rotateCameraBy(0, 1.4 * dt);

    // Shift blocks/guards cleanly; Hold [G] (or HUD button) to Charge Ki/Energy (Vận Công!)
    p.blocking = !!(this.keys['ShiftLeft'] || this.keys['ShiftRight']) && p.stunTimer <= 0;
    const wantsCharge = !!(this.keys['KeyG'] || this.hudChargeHeld) && p.stunTimer <= 0 && !p.blocking && p.animTimer <= 0;
    p.charging = wantsCharge;

    if (p.charging) {
      p.energy = Math.min(p.maxEnergy, p.energy + dt * 36);
      this.addShake(0.14);
      this.chargeVfxAccum += dt;
      this.chargeSfxAccum += dt;
      if (this.chargeVfxAccum >= 0.24) {
        this.chargeVfxAccum = 0;
        this.combat.spawnChargeVFX(p);
      }
      if (this.chargeSfxAccum >= 0.45) {
        this.chargeSfxAccum = 0;
        window.AnimeArena.sound.playTone(150 + p.energy * 3.5, 280 + p.energy * 4.5, 0.38, 'sawtooth', 0.16);
      }
      p.anim = 'idle';
      return;
    }

    if (p.stunTimer > 0 || p.blocking) {
      if (p.blocking && p.animTimer <= 0) p.anim = 'idle';
      return;
    }

    // Compute WASD movement relative to camera's forward horizontal direction
    let inF = 0, inR = 0;
    if (this.keys['KeyW']) inF += 1;
    if (this.keys['KeyS']) inF -= 1;
    if (this.keys['KeyD']) inR += 1;
    if (this.keys['KeyA']) inR -= 1;

    if (inF !== 0 || inR !== 0) {
      const camFwd = new THREE.Vector3();
      this.camera.getWorldDirection(camFwd);
      camFwd.y = 0;
      if (camFwd.lengthSq() < 0.001) camFwd.set(0, 0, -1);
      camFwd.normalize();
      const camRight = new THREE.Vector3().crossVectors(camFwd, new THREE.Vector3(0, 1, 0)).normalize();

      const moveDir = new THREE.Vector3()
        .addScaledVector(camFwd, inF)
        .addScaledVector(camRight, inR)
        .normalize();

      const form = window.AnimeArena.getFighterFormData(p.charId, p.formIndex);
      const domainSpd = (this.combat && this.combat.isInDomain(p)) ? 1.18 : 1.0;
      const speed = p.config.stats.speed * (form.speedMult || 1.0) * domainSpd;
      p.pos.addScaledVector(moveDir, speed * dt);

      if (p.animTimer <= 0) {
        p.yaw = Math.atan2(moveDir.x, moveDir.z);
        p.anim = 'run';
      }
    } else if (p.animTimer <= 0) {
      p.anim = 'idle';
    }
  }

  updateFighterPhysics(f, dt) {
    // Timers & passive energy regen
    f.stunTimer = Math.max(0, f.stunTimer - dt);
    f.animTimer = Math.max(0, f.animTimer - dt);
    f.invulnerable = Math.max(0, f.invulnerable - dt);
    f.buffTimer = Math.max(0, f.buffTimer - dt);
    if (f.gilgameshImmortalTimer > 0) {
      f.gilgameshImmortalTimer = Math.max(0, f.gilgameshImmortalTimer - dt);
    }
    if (f.zasshuCounterTimer > 0) {
      f.zasshuCounterTimer = Math.max(0, f.zasshuCounterTimer - dt);
    }
    f.hitComboReset = Math.max(0, f.hitComboReset - dt);
    if (f.hitComboReset <= 0) f.hitCombo = 0;

    if (f.awakenedTimer > 0) {
      f.awakenedTimer = Math.max(0, f.awakenedTimer - dt);
      if (f.awakenedTimer <= 0) {
        window.AnimeArena.modelFactory.setAwakened(f.visual, false);
      }
    }

    for (let s = 1; s <= 6; s++) {
      f.cooldowns[s] = Math.max(0, f.cooldowns[s] - dt);
    }

    if (f.hp > 0) {
      f.energy = Math.min(f.maxEnergy, f.energy + dt * 5.8);
      // ULTRA GOKU BODY STRAIN DEBUFF: -2% Max HP per second!
      if (!f.isDummy && !this.matchOver) {
        const curForm = window.AnimeArena.getFighterFormData(f.charId, f.formIndex);
        if (curForm.hpDrainPercent && curForm.hpDrainPercent > 0) {
          const drain = f.maxHp * curForm.hpDrainPercent * dt;
          if (this.mode === 'training') {
            f.hp = Math.max(1, f.hp - drain);
          } else {
            f.hp = Math.max(0, f.hp - drain);
            if (f.hp <= 0) {
              const other = f === this.localPlayer ? this.remotePlayer : this.localPlayer;
              this.onFighterKO(other, f);
            }
          }
        }
      }
    }

    // Straw Training Dummy auto-regens HP after 3.5s without being hit & gently drifts back toward arena center
    if (f.isDummy) {
      if (f.dummyRegenDelay > 0) {
        f.dummyRegenDelay = Math.max(0, f.dummyRegenDelay - dt);
      } else if (f.hp < f.maxHp) {
        f.hp = Math.min(f.maxHp, f.hp + dt * 1200);
      }
      if (f.stunTimer <= 0 && f.pos.distanceTo(new THREE.Vector3(0, 0, -14)) > 20) {
        f.pos.lerp(new THREE.Vector3(0, 0, -14), Math.min(1, dt * 0.8));
      }
    }

    // Apply velocity & gravity
    f.vel.y -= 36 * dt;
    f.pos.addScaledVector(f.vel, dt);

    // Horizontal friction / damping
    const damp = Math.pow(0.06, dt);
    f.vel.x *= damp;
    f.vel.z *= damp;

    // Ground collision
    if (f.pos.y <= 0) {
      f.pos.y = 0;
      f.vel.y = 0;
      f.onGround = true;
      f.jumpsLeft = 2;
    }

    // Keep inside Arena boundary circle
    const maxR = this.arena.radius - 2.0;
    const distFromCenter = Math.hypot(f.pos.x, f.pos.z);
    if (distFromCenter > maxR) {
      const k = maxR / distFromCenter;
      f.pos.x *= k;
      f.pos.z *= k;
    }

    // Smooth remote player position in online mode
    if (this.mode === 'online' && !f.isLocal && f.targetNetPos) {
      f.pos.lerp(f.targetNetPos, Math.min(1, dt * 14));
    }

    f.visual.root.position.copy(f.pos);
    f.visual.root.rotation.y = f.yaw;
    window.AnimeArena.modelFactory.animateFighter(f.visual, f, dt, this.fighterElapsed);
  }

  updateFighterHitFlash(f) {
    if (!f) return;
    if ((f.hitFlashFrames || 0) > 0) {
      f.hitFlashFrames -= 1;
      if (f.hitFlashFrames <= 0) {
        f.hitFlashFrames = 0;
        if (f.visual && typeof f.visual.setHitFlash === 'function') {
          f.visual.setHitFlash(false);
        }
      }
    }
  }

  updateFighterExpression(f, dt) {
    if (!f || !f.visual || typeof f.visual.setFaceExpression !== 'function') return;

    if (this.matchOver && f.hp > 0) {
      if (f._autoExpr !== 'win') {
        f._autoExpr = 'win';
        f.visual.setFaceExpression('win');
      }
      return;
    }

    if (f.hp <= 0) {
      if (f._autoExpr !== 'hurt') {
        f._autoExpr = 'hurt';
        f.visual.setFaceExpression('hurt');
      }
      return;
    }

    if ((f.exprTimer || 0) > 0) {
      f.exprTimer = Math.max(0, f.exprTimer - dt);
      f._hadExprTimer = true;
      if (f.exprTimer <= 0) {
        f._hadExprTimer = false;
        const nextExpr = (f.stunTimer || 0) > 0 ? 'hurt' : 'idle';
        f._autoExpr = nextExpr;
        f.visual.setFaceExpression(nextExpr);
      }
    } else if ((f.stunTimer || 0) > 0) {
      if (f._autoExpr !== 'hurt') {
        f._autoExpr = 'hurt';
        f.visual.setFaceExpression('hurt');
      }
    } else if (f._autoExpr === 'hurt' || f._autoExpr === 'win' || f._hadExprTimer) {
      f._hadExprTimer = false;
      f._autoExpr = 'idle';
      f.visual.setFaceExpression('idle');
    }
  }

  updateCamera(dt) {
    if (!this.inMatch || !this.localPlayer) {
      // Sweeping cinematic menu preview orbit around selected arena
      this.previewAngle += dt * 0.14;
      const r = 46;
      this.camera.position.set(Math.sin(this.previewAngle) * r, 22, Math.cos(this.previewAngle) * r);
      this.camera.lookAt(0, 7, -14);
      return;
    }

    const p = this.localPlayer;
    const opp = this.remotePlayer;
    const mode = CAMERA_MODES[this.camModeIndex].id;

    const desiredPos = new THREE.Vector3();
    const lookTarget = new THREE.Vector3();

    if (mode === 'lock_tps' && opp) {
      // Classic Anime Arena Fighter Lock-On Camera behind player looking toward opponent + mouse offset!
      const toOpp = new THREE.Vector3().subVectors(opp.pos, p.pos);
      const baseYaw = Math.atan2(toOpp.x, toOpp.z) + this.camOffsetYaw;
      const dist = 14.2;
      const height = 4.4 + this.camPitch * 7.0;
      desiredPos.set(
        p.pos.x - Math.sin(baseYaw) * dist,
        p.pos.y + height,
        p.pos.z - Math.cos(baseYaw) * dist
      );
      lookTarget.set(
        p.pos.x * 0.55 + opp.pos.x * 0.45,
        p.pos.y * 0.6 + opp.pos.y * 0.4 + 1.8,
        p.pos.z * 0.55 + opp.pos.z * 0.45
      );
    } else if (mode === 'side_25d' && opp) {
      // Cinematic 2.5D Fighting Game Side Camera framing both fighters
      const mid = new THREE.Vector3().addVectors(p.pos, opp.pos).multiplyScalar(0.5);
      const diff = new THREE.Vector3().subVectors(opp.pos, p.pos);
      const sep = Math.max(12, diff.length());
      const perp = new THREE.Vector3(-diff.z, 0, diff.x);
      if (perp.lengthSq() < 0.01) perp.set(1, 0, 0);
      perp.normalize();
      const camDist = Math.min(34, sep * 0.95 + 8);
      desiredPos.set(mid.x + perp.x * camDist, mid.y + 7.2 + this.camPitch * 4, mid.z + perp.z * camDist);
      lookTarget.set(mid.x, mid.y + 2.2, mid.z);
    } else if (mode === 'close_ots') {
      // Intense Over-the-Shoulder / Action Close-Up
      const yaw = this.camYaw;
      const rightX = Math.cos(yaw);
      const rightZ = -Math.sin(yaw);
      desiredPos.set(
        p.pos.x - Math.sin(yaw) * 5.2 + rightX * 1.45,
        p.pos.y + 3.1 + this.camPitch * 2.2,
        p.pos.z - Math.cos(yaw) * 5.2 + rightZ * 1.45
      );
      lookTarget.set(
        p.pos.x + Math.sin(yaw) * 14,
        p.pos.y + 2.5 - this.camPitch * 3.5,
        p.pos.z + Math.cos(yaw) * 14
      );
    } else {
      // Free Orbit 360 TPS Camera controlled freely by Mouse + Arrow keys / Q-E
      const dist = 14.8;
      const horiz = Math.cos(this.camPitch) * dist;
      const vert = Math.sin(this.camPitch) * dist + 2.4;
      desiredPos.set(
        p.pos.x - Math.sin(this.camYaw) * horiz,
        p.pos.y + vert,
        p.pos.z - Math.cos(this.camYaw) * horiz
      );
      lookTarget.set(p.pos.x, p.pos.y + 1.9, p.pos.z);
    }

    // Clamp above floor slightly so glass/water floor always looks clean
    desiredPos.y = Math.max(1.2, desiredPos.y);

    this.camera.position.lerp(desiredPos, Math.min(1, dt * 10));

    // Apply screen shake
    if (this.shakeAmount > 0.01) {
      this.camera.position.x += (Math.random() - 0.5) * this.shakeAmount;
      this.camera.position.y += (Math.random() - 0.5) * this.shakeAmount;
      this.shakeAmount = Math.max(0, this.shakeAmount - dt * 2.8);
    }

    this.camera.lookAt(lookTarget);
  }

  addShake(val) {
    this.shakeAmount = Math.min(1.8, Math.max(this.shakeAmount, val));
  }

  triggerHitstop(duration = 0.07) {
    const dur = Math.max(0, Math.min(0.12, typeof duration === 'number' ? duration : 0.07));
    this.hitstopTimer = Math.max(this.hitstopTimer, dur);
  }

  // ============================================================
  // NETWORKING SYNC (ONLINE ROOM CODE MULTIPLAYER)
  // ============================================================
  bindNetwork() {
    this.net.on('status', (text) => {
      const el = document.getElementById('room-status');
      if (el) { el.textContent = text; el.style.color = '#7dd3fc'; }
    });

    this.net.on('error', (text) => {
      const el = document.getElementById('room-status');
      if (el) { el.textContent = '⚠️ ' + text; el.style.color = '#f87171'; }
    });

    this.net.on('room_created', ({ code }) => {
      document.getElementById('active-room-code').textContent = code;
      document.getElementById('room-share-box').classList.remove('hidden');
      this.updateOnlineLobbyUI();
    });

    this.net.on('connected', ({ role, code }) => {
      window.AnimeArena.sound.play('heal');
      document.getElementById('active-room-code').textContent = code;
      document.getElementById('room-share-box').classList.remove('hidden');
      const el = document.getElementById('room-status');
      el.textContent = role === 'host'
        ? `✅ Bạn bè đã vào phòng [${code}]! Chọn nhân vật & bấm Bắt Đầu Trận Đấu.`
        : `✅ Đã kết nối vào phòng [${code}]! Hãy chọn nhân vật và chờ Chủ phòng bắt đầu.`;
      el.style.color = '#4ade80';
      this.net.sendLobby(this.selectedP1Char, this.selectedArena, true);
      this.updateOnlineLobbyUI();
    });

    this.net.on('disconnected', (reason) => {
      const el = document.getElementById('room-status');
      if (el) { el.textContent = '❌ ' + reason; el.style.color = '#f87171'; }
      if (this.inMatch && this.mode === 'online') {
        this.showToast(reason, '#f87171');
      }
      this.updateOnlineLobbyUI();
    });

    this.net.on('message', (msg) => {
      if (msg.type === 'lobby') {
        this.remoteChar = msg.charId || 'naruto';
        if (this.net.role === 'guest' && msg.arenaId) {
          this.selectedArena = msg.arenaId;
          this.arena.build(msg.arenaId);
          this.refreshArenaCards();
        }
        this.remoteReady = !!msg.ready;
        this.updateOnlineLobbyUI();
      } else if (msg.type === 'start_match') {
        this.startMatch('online', msg.hostChar, msg.guestChar, msg.arenaId);
      } else if (msg.type === 'state' && this.remotePlayer) {
        this.remotePlayer.targetNetPos.set(msg.x, msg.y, msg.z);
        this.remotePlayer.vel.set(msg.vx, msg.vy, msg.vz);
        this.remotePlayer.yaw = msg.yaw;
        this.remotePlayer.anim = msg.anim;
        this.remotePlayer.blocking = msg.blocking;
        this.remotePlayer.charging = !!msg.charging;
        this.remotePlayer.onGround = msg.onGround;
        if (typeof msg.gilgameshImmortal === 'number') {
          this.remotePlayer.gilgameshImmortalTimer = msg.gilgameshImmortal;
        }
        if (typeof msg.formIndex === 'number' && msg.formIndex !== this.remotePlayer.formIndex) {
          this.combat.transformFighter(this.remotePlayer, true, msg.formIndex);
        }
      } else if (msg.type === 'transform' && this.remotePlayer) {
        this.combat.transformFighter(this.remotePlayer, true, msg.formIndex);
      } else if (msg.type === 'skill' && this.remotePlayer) {
        this.remotePlayer.pos.set(msg.x, msg.y, msg.z);
        this.remotePlayer.yaw = msg.yaw;
        this.combat.triggerSkill(this.remotePlayer, this.localPlayer, msg.slot, true);
      } else if (msg.type === 'hit' && this.localPlayer && this.remotePlayer) {
        const kb = new THREE.Vector3(msg.kb[0], msg.kb[1], msg.kb[2]);
        this.combat.applyDamage(this.remotePlayer, this.localPlayer, msg.damage, kb, msg.stun, msg.isHeavy, true);
      } else if (msg.type === 'rematch') {
        if (this.net.role === 'host') {
          this.net.sendStartMatch(this.selectedP1Char, this.remoteChar, this.selectedArena);
          this.startMatch('online', this.selectedP1Char, this.remoteChar, this.selectedArena);
        }
      }
    });
  }

  updateOnlineLobbyUI() {
    const startBtn = document.getElementById('btn-start-online');
    const peerInfo = document.getElementById('online-peer-info');
    if (!startBtn || !peerInfo) return;
    if (this.net.connected) {
      const oppName = (window.AnimeArena.CHARACTERS[this.remoteChar] || {}).name || 'Đối thủ';
      peerInfo.textContent = `Đối thủ Online đã sẵn sàng — Nhân vật: ${oppName}`;
      peerInfo.style.color = '#4ade80';
      if (this.net.role === 'host') {
        startBtn.disabled = false;
        startBtn.textContent = '⚔️ BẮT ĐẦU TRẬN ONLINE!';
      } else {
        startBtn.disabled = true;
        startBtn.textContent = '⏳ Chờ Chủ Phòng Bắt Đầu...';
      }
    } else {
      peerInfo.textContent = 'Chưa có đối thủ kết nối vào phòng.';
      peerInfo.style.color = '#94a3b8';
      startBtn.disabled = true;
      startBtn.textContent = 'Chờ Bạn Bè Vào Phòng...';
    }
  }

  // ============================================================
  // HUD & FLOATING DAMAGE POPUPS
  // ============================================================
  buildSkillBarHUD() {
    const bar = document.getElementById('skill-bar');
    bar.innerHTML = '';
    const form = window.AnimeArena.getFighterFormData(this.localPlayer.charId, this.localPlayer.formIndex);
    const skills = form.skills;
    const icons = window.AnimeArena.SKILL_ICONS_SVG;

    skills.forEach((sk) => {
      const btn = document.createElement('button');
      btn.className = `skill-slot ${sk.slot === 6 ? 'ultimate-slot' : ''} ${sk.slot === 5 ? 'attack-slot' : ''}`;
      btn.dataset.slot = sk.slot;
      btn.style.setProperty('--sk-color', sk.color);
      btn.title = `[${sk.key}] ${sk.name} — ${sk.desc} (Năng lượng: ${sk.energyCost})`;
      btn.innerHTML = `
        <span class="skill-key">${sk.key}</span>
        <div class="skill-icon">${icons[sk.icon] || icons.ultimate}</div>
        <div class="skill-name">${sk.shortName}</div>
        ${sk.energyCost > 0 ? `<span class="skill-cost">${sk.energyCost}</span>` : '<span class="skill-cost free">M1</span>'}
        <div class="skill-cd-overlay"><span class="skill-cd-text"></span></div>
      `;
      btn.addEventListener('mousedown', (e) => {
        e.stopPropagation();
        this.useLocalSkill(sk.slot);
      });
      bar.appendChild(btn);
    });

    // Dedicated clickable [F] Button for Goku/Luffy/Naruto Evolution OR Jin-Woo Igris & Beru Summon!
    if (this.localPlayer.config.forms && this.localPlayer.config.forms.length > 1) {
      const nextIdx = this.localPlayer.formIndex + 1;
      const nextForm = this.localPlayer.config.forms[nextIdx];
      const fBtn = document.createElement('button');
      fBtn.id = 'btn-transform-f';
      fBtn.className = 'skill-slot transform-slot';
      fBtn.style.setProperty('--sk-color', nextForm ? nextForm.auraColor : '#fde047');
      fBtn.innerHTML = `
        <span class="skill-key">F</span>
        <div class="skill-icon">${icons.ultimate}</div>
        <div class="skill-name">${nextForm ? nextForm.badge.split(' ')[0] + ' ' + (nextForm.badge.split(' ')[1] || '') : 'MAX FORM'}</div>
        <span class="skill-cost">${nextForm ? '50' : 'MAX'}</span>
      `;
      fBtn.title = nextForm
        ? `[F] Biến hình lên ${nextForm.name} (Cần 50 năng lượng, +10% sức mạnh & 4 chiêu biểu tượng mới!)`
        : 'Đã đạt hình thái tối thượng cao nhất!';
      fBtn.addEventListener('mousedown', (e) => {
        e.stopPropagation();
        this.combat.transformFighter(this.localPlayer, false);
      });
      bar.appendChild(fBtn);
    } else if (this.localPlayer.config.fAbility === 'summon_shadow_commander') {
      const fBtn = document.createElement('button');
      fBtn.id = 'btn-transform-f';
      fBtn.className = 'skill-slot transform-slot';
      fBtn.style.setProperty('--sk-color', '#a855f7');
      fBtn.innerHTML = `
        <span class="skill-key">F</span>
        <div class="skill-icon">${icons.clones}</div>
        <div class="skill-name">Igris / Beru</div>
        <span class="skill-cost">50</span>
      `;
      fBtn.title = '[F] TRỖI DẬY! Triệu hồi Bóng Tướng IGRIS hoặc BERU (Cần 50 năng lượng)';
      fBtn.addEventListener('mousedown', (e) => {
        e.stopPropagation();
        this.combat.transformFighter(this.localPlayer, false);
      });
      bar.appendChild(fBtn);
    }

    // Dedicated press-and-hold [G] Vận Công (Charge Energy) button!
    const gBtn = document.createElement('button');
    gBtn.id = 'btn-charge-g';
    gBtn.className = 'skill-slot charge-slot';
    gBtn.style.setProperty('--sk-color', '#38bdf8');
    gBtn.title = 'Giữ phím [G] hoặc giữ nút này để Vận Công hồi Năng Lượng siêu nhanh (+36/giây)!';
    gBtn.innerHTML = `
      <span class="skill-key">G</span>
      <div class="skill-icon">${icons.orb}</div>
      <div class="skill-name">Vận Công</div>
      <span class="skill-cost free">+EN</span>
    `;
    const stopCharge = () => { this.hudChargeHeld = false; };
    gBtn.addEventListener('mousedown', (e) => { e.stopPropagation(); this.hudChargeHeld = true; });
    gBtn.addEventListener('mouseup', stopCharge);
    gBtn.addEventListener('mouseleave', stopCharge);
    bar.appendChild(gBtn);
  }

  updateHUDNames() {
    const f1 = window.AnimeArena.getFighterFormData(this.localPlayer.charId, this.localPlayer.formIndex);
    const f2 = this.remotePlayer.isDummy ? { badge: 'HÌNH NHÂN TEST' } : window.AnimeArena.getFighterFormData(this.remotePlayer.charId, this.remotePlayer.formIndex);
    document.getElementById('p1-name').textContent = `${this.localPlayer.config.name} (Bạn)`;
    document.getElementById('p1-series').textContent = this.localPlayer.config.forms ? f1.badge : this.localPlayer.config.seriesTag;
    document.getElementById('p2-name').textContent = this.remotePlayer.isDummy
      ? 'Người Rơm (Test Chiêu)'
      : `${this.remotePlayer.config.name} (${this.mode === 'online' ? 'Online' : 'AI Bot'})`;
    document.getElementById('p2-series').textContent = this.remotePlayer.isDummy
      ? 'HÌNH NHÂN TEST'
      : (this.remotePlayer.config.forms ? f2.badge : this.remotePlayer.config.seriesTag);
  }

  updateHUD(dt) {
    if (!this.inMatch || !this.localPlayer || !this.remotePlayer) return;

    if (this.mode === 'training') {
      document.getElementById('hud-timer').textContent = '∞ TEST';
    } else if (!this.matchOver) {
      this.matchTimer = Math.max(0, this.matchTimer - dt);
      const mins = Math.floor(this.matchTimer / 60);
      const secs = Math.floor(this.matchTimer % 60);
      document.getElementById('hud-timer').textContent = `${mins}:${secs < 10 ? '0' : ''}${secs}`;
      if (this.matchTimer <= 0) {
        const winner = this.localPlayer.hp >= this.remotePlayer.hp ? this.localPlayer : this.remotePlayer;
        const loser = winner === this.localPlayer ? this.remotePlayer : this.localPlayer;
        this.onFighterKO(winner, loser);
      }
    }

    const p1 = this.localPlayer;
    const p2 = this.remotePlayer;

    document.getElementById('p1-hp-bar').style.width = `${(p1.hp / p1.maxHp) * 100}%`;
    document.getElementById('p1-hp-text').textContent = `${Math.ceil(p1.hp)} / ${p1.maxHp}`;
    document.getElementById('p1-en-bar').style.width = `${(p1.energy / p1.maxEnergy) * 100}%`;
    document.getElementById('p1-en-text').textContent = `${Math.floor(p1.energy)} / ${p1.maxEnergy}`;

    document.getElementById('p2-hp-bar').style.width = `${(p2.hp / p2.maxHp) * 100}%`;
    document.getElementById('p2-hp-text').textContent = `${Math.ceil(p2.hp)} / ${p2.maxHp}`;
    document.getElementById('p2-en-bar').style.width = `${(p2.energy / p2.maxEnergy) * 100}%`;

    // Combo Counter
    const comboEl = document.getElementById('combo-counter');
    if (p1.hitCombo >= 2) {
      comboEl.classList.remove('hidden');
      comboEl.textContent = `${p1.hitCombo} HIT COMBO!`;
    } else {
      comboEl.classList.add('hidden');
    }

    // Gilgamesh Immortal / Ultra Goku Strain live HUD badges
    const p1Series = document.getElementById('p1-series');
    const p2Series = document.getElementById('p2-series');
    if (p1.gilgameshImmortalTimer > 0) {
      p1Series.textContent = `👑 BẤT TỬ & TẤT SÁT: ${p1.gilgameshImmortalTimer.toFixed(1)}s`;
      p1Series.style.background = 'rgba(239,68,68,0.85)';
      p1Series.style.color = '#fef08a';
    } else if (p1.charId === 'goku' && p1.formIndex === 5) {
      p1Series.textContent = '⚡ ULTRA (NÉ 50% | -2% HP/s)';
      p1Series.style.background = 'rgba(56,189,248,0.38)';
      p1Series.style.color = '#f8fafc';
    } else {
      p1Series.style.background = '';
      p1Series.style.color = '';
      if (p1.charId === 'gilgamesh') {
        p1Series.textContent = p1.gilgameshPassiveUsed ? 'FATE/GRAND ORDER' : '👑 HP≤30%: BẤT TỬ 10s';
      }
    }
    if (p2.gilgameshImmortalTimer > 0) {
      p2Series.textContent = `👑 BẤT TỬ & TẤT SÁT: ${p2.gilgameshImmortalTimer.toFixed(1)}s`;
      p2Series.style.background = 'rgba(239,68,68,0.85)';
      p2Series.style.color = '#fef08a';
    } else {
      p2Series.style.background = '';
      p2Series.style.color = '';
    }

    // Skill Cooldowns & Mana States (dynamically read active form skills!)
    const activeForm = window.AnimeArena.getFighterFormData(p1.charId, p1.formIndex);
    const slots = document.querySelectorAll('#skill-bar .skill-slot[data-slot]');
    slots.forEach((btn) => {
      const s = Number(btn.dataset.slot);
      const sk = activeForm.skills[s - 1];
      if (!sk) return;
      const cd = p1.cooldowns[s];
      const overlay = btn.querySelector('.skill-cd-overlay');
      const cdText = btn.querySelector('.skill-cd-text');
      const noEnergy = p1.energy < sk.energyCost;

      btn.classList.toggle('no-energy', noEnergy && cd <= 0);
      if (cd > 0) {
        overlay.style.height = `${Math.min(100, (cd / sk.cooldown) * 100)}%`;
        cdText.textContent = cd >= 1 ? Math.ceil(cd) : cd.toFixed(1);
        btn.classList.add('on-cd');
      } else {
        overlay.style.height = '0%';
        cdText.textContent = '';
        btn.classList.remove('on-cd');
      }
    });

    // Pulse [F] Button when >= 50 energy (for Multi-Form OR Jin-Woo Igris/Beru Summon!)
    const fBtn = document.getElementById('btn-transform-f');
    if (fBtn) {
      if (p1.config.forms) {
        const canEvolve = p1.formIndex < p1.config.forms.length - 1 && p1.energy >= 50;
        const maxed = p1.formIndex >= p1.config.forms.length - 1;
        fBtn.classList.toggle('ready-evolve', canEvolve);
        fBtn.classList.toggle('no-energy', !canEvolve && !maxed);
      } else if (p1.config.fAbility === 'summon_shadow_commander') {
        const canSummon = p1.energy >= 50;
        fBtn.classList.toggle('ready-evolve', canSummon);
        fBtn.classList.toggle('no-energy', !canSummon);
      }
    }
  }

  spawnDamagePopup(worldPos, text, color) {
    const v = worldPos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 1.6, 3.6, 0));
    v.project(this.camera);
    if (v.z > 1) return;
    const x = (v.x * 0.5 + 0.5) * window.innerWidth;
    const y = (-v.y * 0.5 + 0.5) * window.innerHeight;
    const el = document.createElement('div');
    el.className = 'damage-popup';
    el.textContent = text;
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    el.style.color = color;
    document.getElementById('fx-layer').appendChild(el);
    setTimeout(() => el.remove(), 900);
  }

  showSkillBanner(text, color = '#fde047') {
    const el = document.getElementById('skill-banner');
    if (!el) return;
    el.textContent = text;
    el.style.borderColor = color;
    el.style.color = color;
    el.classList.remove('hidden');
    clearTimeout(this._bannerTimeout);
    this._bannerTimeout = setTimeout(() => el.classList.add('hidden'), 1750);
  }

  showToast(text, color = '#38bdf8') {
    const el = document.getElementById('toast-msg');
    if (!el) return;
    el.textContent = text;
    el.style.borderLeftColor = color;
    el.classList.remove('hidden');
    clearTimeout(this._toastTimeout);
    this._toastTimeout = setTimeout(() => el.classList.add('hidden'), 2200);
  }

  // ============================================================
  // MENU & UI WIRING
  // ============================================================
  bindUI() {
    this.renderCharacterGrids();
    this.renderArenaGrid();

    // Tab switches (Solo vs Online Room)
    document.querySelectorAll('.mode-tab').forEach((tab) => {
      tab.addEventListener('click', () => {
        window.AnimeArena.sound.play('ui');
        document.querySelectorAll('.mode-tab').forEach((t) => t.classList.remove('active'));
        tab.classList.add('active');
        const target = tab.dataset.tab;
        document.getElementById('panel-solo').classList.toggle('hidden', target !== 'solo');
        document.getElementById('panel-training').classList.toggle('hidden', target !== 'training');
        document.getElementById('panel-online').classList.toggle('hidden', target !== 'online');
      });
    });

    // Solo Fight Start
    document.getElementById('btn-start-solo').addEventListener('click', () => {
      const diff = document.getElementById('bot-difficulty').value;
      this.ai.setDifficulty(diff);
      this.startMatch('solo', this.selectedP1Char, this.selectedP2Char, this.selectedArena);
    });

    // Training Mode (Straw Dummy) Start!
    document.getElementById('btn-start-training').addEventListener('click', () => {
      this.startMatch('training', this.selectedP1Char, 'dummy', this.selectedArena);
    });

    // Online Room Controls
    const roomInput = document.getElementById('room-code-input');
    const transportSelect = document.getElementById('online-transport');

    document.getElementById('btn-gen-code').addEventListener('click', () => {
      window.AnimeArena.sound.play('ui');
      roomInput.value = this.net.generateRandomCode();
    });

    document.getElementById('btn-create-room').addEventListener('click', () => {
      window.AnimeArena.sound.play('ui');
      const code = this.net.createRoom(roomInput.value, transportSelect.value);
      roomInput.value = code;
    });

    document.getElementById('btn-join-room').addEventListener('click', () => {
      window.AnimeArena.sound.play('ui');
      this.net.joinRoom(roomInput.value, transportSelect.value);
    });

    document.getElementById('btn-copy-code').addEventListener('click', () => {
      const code = document.getElementById('active-room-code').textContent;
      if (navigator.clipboard) navigator.clipboard.writeText(code).catch(() => {});
      this.showToast(`Đã sao chép mã phòng: ${code}`, '#4ade80');
    });

    document.getElementById('btn-start-online').addEventListener('click', () => {
      if (!this.net.connected || this.net.role !== 'host') return;
      this.net.sendStartMatch(this.selectedP1Char, this.remoteChar, this.selectedArena);
      this.startMatch('online', this.selectedP1Char, this.remoteChar, this.selectedArena);
    });

    // HUD Quick Buttons
    document.getElementById('btn-switch-cam').addEventListener('click', (e) => {
      e.stopPropagation();
      this.cycleCameraMode();
    });
    document.getElementById('btn-lock-mouse').addEventListener('click', (e) => {
      e.stopPropagation();
      this.togglePointerLock();
    });
    document.getElementById('btn-mute').addEventListener('click', (e) => {
      e.stopPropagation();
      const muted = window.AnimeArena.sound.toggleMute();
      e.target.textContent = muted ? '🔇 Tắt Tiếng' : '🔊 Âm Thanh';
    });
    document.getElementById('btn-exit-match').addEventListener('click', (e) => {
      e.stopPropagation();
      this.returnToMenu();
    });

    // KO Rematch & Menu
    document.getElementById('btn-rematch').addEventListener('click', () => {
      if (this.mode === 'online') {
        if (this.net.role === 'host') {
          this.net.sendStartMatch(this.selectedP1Char, this.remoteChar, this.selectedArena);
          this.startMatch('online', this.selectedP1Char, this.remoteChar, this.selectedArena);
        } else {
          this.net.sendRematch();
          this.showToast('Đã gửi yêu cầu tái đấu tới Chủ phòng!', '#38bdf8');
        }
      } else {
        this.startMatch('solo', this.selectedP1Char, this.selectedP2Char, this.selectedArena);
      }
    });
    document.getElementById('btn-ko-menu').addEventListener('click', () => this.returnToMenu());
  }

  renderCharacterGrids() {
    const chars = Object.values(window.AnimeArena.CHARACTERS);
    const p1Grid = document.getElementById('p1-char-grid');
    const p2Grid = document.getElementById('p2-char-grid');
    p1Grid.innerHTML = '';
    p2Grid.innerHTML = '';

    const makeCard = (ch, isSelected, onClick) => {
      const form0 = window.AnimeArena.getFighterFormData(ch.id, 0);
      const card = document.createElement('div');
      card.className = `char-card ${isSelected ? 'selected' : ''}`;
      card.style.setProperty('--accent', ch.themeColor);
      const formNote = ch.forms
        ? `<span class="form-tag">⚡ [F] ${ch.forms.slice(1).map((f) => f.badge.split(' ')[0] + (f.badge.split(' ')[1] ? ' ' + f.badge.split(' ')[1] : '')).join(' → ')}</span>`
        : (ch.fAbility === 'summon_shadow_commander'
          ? '<span class="form-tag">👤 [F] Triệu hồi Igris & Beru (50 EN)</span>'
          : (ch.passive === 'gilgamesh_immortal_oneshot' ? '<span class="form-tag passive-tag">👑 HP≤30%: Bất Tử 10s + Tất Sát</span>' : ''));
      card.innerHTML = `
        <div class="char-series">${ch.seriesTag}</div>
        <div class="char-name">${ch.name}</div>
        <div class="char-title">${ch.title}</div>
        <div class="char-skills-preview">
          ${formNote}
          <span>[1] ${form0.skills[0].shortName}</span>
          <span>[6] ${form0.skills[5].shortName}</span>
        </div>
      `;
      card.addEventListener('click', () => {
        window.AnimeArena.sound.play('ui');
        onClick();
      });
      return card;
    };

    chars.forEach((ch) => {
      p1Grid.appendChild(makeCard(ch, ch.id === this.selectedP1Char, () => {
        this.selectedP1Char = ch.id;
        this.renderCharacterGrids();
        if (this.net.connected) this.net.sendLobby(this.selectedP1Char, this.selectedArena, true);
      }));
      p2Grid.appendChild(makeCard(ch, ch.id === this.selectedP2Char, () => {
        this.selectedP2Char = ch.id;
        this.renderCharacterGrids();
      }));
    });
  }

  renderArenaGrid() {
    const grid = document.getElementById('arena-grid');
    grid.innerHTML = '';
    Object.values(window.AnimeArena.ARENAS).forEach((ar) => {
      const card = document.createElement('div');
      card.className = `arena-card ${ar.id === this.selectedArena ? 'selected' : ''}`;
      card.dataset.arena = ar.id;
      card.style.setProperty('--accent', ar.accent);
      card.innerHTML = `
        <div class="arena-badge">${ar.badge}</div>
        <div class="arena-name">${ar.name}</div>
        <div class="arena-sub">${ar.subtitle}</div>
      `;
      card.addEventListener('click', () => {
        window.AnimeArena.sound.play('ui');
        this.selectedArena = ar.id;
        this.arena.build(ar.id); // Live 3D background preview updates immediately!
        this.refreshArenaCards();
        if (this.net.connected && this.net.role === 'host') {
          this.net.sendLobby(this.selectedP1Char, this.selectedArena, true);
        }
      });
      grid.appendChild(card);
    });
  }

  refreshArenaCards() {
    document.querySelectorAll('#arena-grid .arena-card').forEach((c) => {
      c.classList.toggle('selected', c.dataset.arena === this.selectedArena);
    });
  }

  openCustomModelModal() {
    const body = document.getElementById('model-modal-list');
    body.innerHTML = '';
    Object.values(window.AnimeArena.CHARACTERS).forEach((ch) => {
      const row = document.createElement('div');
      row.className = 'model-row';
      const hasCustom = !!window.AnimeArena.modelFactory.customModelUrls[ch.id];
      row.innerHTML = `
        <div>
          <strong>${ch.name}</strong> <span class="muted">(${ch.series})</span>
          <div class="muted small">${hasCustom ? '✅ Đã gắn Model .GLB tùy chỉnh' : (ch.onlineModelHints.githubRepo ? '🌐 Tự động nạp .GLB từ GitHub + Anime Rig dự phòng' : '🎨 Anime 3D Rig tích hợp (có thể nạp .GLB Sketchfab)')}</div>
        </div>
        <div class="model-actions">
          <label class="btn-mini">
            📂 Chọn file .GLB
            <input type="file" accept=".glb,.gltf" style="display:none" />
          </label>
          <a class="btn-mini link-btn" href="${ch.onlineModelHints.sketchfabSearch}" target="_blank" rel="noopener">🔍 Tìm trên Sketchfab</a>
        </div>
      `;
      const input = row.querySelector('input[type="file"]');
      input.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file) return;
        window.AnimeArena.modelFactory.setCustomModelFile(ch.id, file);
        this.showToast(`Đã nạp model 3D [${file.name}] cho ${ch.name}!`, '#4ade80');
        this.openCustomModelModal();
      });
      body.appendChild(row);
    });
    document.getElementById('model-modal').classList.remove('hidden');
  }

  // ============================================================
  // MAIN GAME LOOP
  // ============================================================
  animate() {
    requestAnimationFrame(() => this.animate());
    const dt = Math.min(this.clock.getDelta(), 0.05);
    this.elapsed += dt;

    // Hitstop: crisp fighter freeze on heavy impacts while keeping camera shake,
    // hit-flash countdown, and combat VFX particles ticking smoothly!
    let dtFighter = dt;
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      dtFighter = 0;
    }
    this.fighterElapsed += dtFighter;

    this.arena.update(dt, this.elapsed);

    if (this.inMatch) {
      for (const f of this.fighters) {
        this.updateFighterHitFlash(f);
      }

      if (dtFighter > 0) {
        if (!this.matchOver) {
          this.updateLocalPlayer(dtFighter);
          if (this.mode === 'solo') {
            this.ai.update(this.remotePlayer, this.localPlayer, dtFighter, this.combat);
          }
        }

        for (const f of this.fighters) {
          this.updateFighterPhysics(f, dtFighter);
        }
      }

      this.combat.update(dt);

      for (const f of this.fighters) {
        this.updateFighterExpression(f, dt);
      }

      this.updateHUD(dtFighter);

      // Online 30Hz state sync
      if (this.mode === 'online' && this.net.connected && this.localPlayer) {
        this.netSyncAccum += dt;
        if (this.netSyncAccum >= 0.035) {
          this.netSyncAccum = 0;
          this.net.sendState(this.localPlayer);
        }
      }
    }

    this.updateCamera(dt);
    if (this.composer) {
      this.composer.render(dt);
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }
}

window.addEventListener('DOMContentLoaded', () => {
  const game = new AnimeArenaGame();
  window.AnimeArena.game = game;
  window.game = game;
});
