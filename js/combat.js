// ============================================================
// ANIME MULTIVERSE CLASH 3D — Combat, Projectiles, Summons & 3D VFX
// ============================================================
window.AnimeArena = window.AnimeArena || {};

class CombatEngine {
  constructor(scene, game) {
    this.scene = scene;
    this.game = game;
    this.projectiles = [];
    this.effects = [];
    this.summons = [];
  }

  clear() {
    this.projectiles.forEach((p) => this.disposeObj(p.mesh));
    this.effects.forEach((e) => this.disposeObj(e.mesh));
    this.summons.forEach((s) => this.disposeObj(s.mesh));
    this.projectiles = [];
    this.effects = [];
    this.summons = [];
  }

  disposeObj(obj) {
    if (!obj) return;
    this.scene.remove(obj);
    obj.traverse((child) => {
      if (child.geometry) child.geometry.dispose();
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

    // Epic Transformation Light Pillar + Shockwave Burst
    const colHex = new THREE.Color(form.auraColor || '#fde047').getHex();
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
    this.game.addShake(0.75);
    this.game.showSkillBanner(`${fighter.config.name}: ${form.name.toUpperCase()} (${form.badge})!`, form.auraColor || '#fde047');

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
    const dmgScale = baseMult * (attacker.buffTimer > 0 ? 1.2 : 1.0);
    const sfx = window.AnimeArena.sound;

    // Broadcast skill to remote peer if local player initiated it
    if (!isRemoteReplay && this.game.mode === 'online' && attacker === this.game.localPlayer) {
      this.game.net.sendSkill(slotIndex, attacker.pos, attacker.yaw);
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
      case 'jinwoo_spatial_m1':
        this.doJinWooSpatialM1(attacker, target, skill, fwd, dmgScale);
        break;
      case 'aba_rulers_daggers':
        sfx.play('slash');
        this.game.showSkillBanner(`${attacker.config.name}: RULER'S AUTHORITY!`, skill.color);
        this.doABARulersDaggers(attacker, target, fwd, skill, dmgScale);
        break;
      case 'aba_monarch_domain':
        sfx.play('arise');
        this.game.showSkillBanner('LÃNH ĐỊA QUÂN VƯƠNG — MONARCH\'S DOMAIN!', skill.color);
        this.doABAMonarchDomain(attacker, target, skill, dmgScale);
        break;
      case 'aba_summon_commanders': {
        const nextStep = (attacker.shadowSummonStep || 0) + 1;
        attacker.shadowSummonStep = nextStep;
        attacker.anim = 'skill';
        attacker.animTimer = 0.65;
        this.summonNamedShadow(attacker, target, nextStep);
        break;
      }
      case 'aba_eternal_darkness':
        sfx.play('slash');
        this.game.showSkillBanner('ETERNAL DARKNESS SLASH!', skill.color);
        this.doABAEternalDarkness(attacker, target, fwd, skill, dmgScale);
        break;
      case 'aba_army_of_shadows':
        sfx.play('arise');
        this.game.showSkillBanner('"ARMY OF SHADOWS!" — 8 BÓNG LÍNH!', skill.color);
        attacker.anim = 'ultimate';
        attacker.animTimer = 0.95;
        this.spawnABAShadowArmy(attacker, target, skill.count || 8, (skill.damage * dmgScale) / 6);
        this.game.addShake(0.75);
        break;
      case 'aba_temporal_rift':
        sfx.play('teleport');
        this.game.showSkillBanner('TEMPORAL RIFT!', skill.color);
        this.doABATemporalRift(attacker, target, skill, dmgScale);
        break;
      case 'aba_arise_legion':
        sfx.play('arise');
        this.game.showSkillBanner('"TRỖI DẬY!" — ARISE! ĐẠI QUÂN BÓNG TỐI!', skill.color);
        attacker.anim = 'ultimate';
        attacker.animTimer = 0.9;
        this.summonNamedShadow(attacker, target, 3); // Igris + Beru together!
        this.spawnABAShadowArmy(attacker, target, skill.count || 10, (skill.damage * dmgScale) / 7);
        this.game.addShake(0.85);
        break;
      case 'aba_monarchs_wrath':
        sfx.play('beam');
        this.game.showSkillBanner('MONARCH\'S WRATH — THỊNH NỘ QUÂN VƯƠNG!', skill.color);
        attacker.anim = 'cast_beam';
        attacker.animTimer = 0.85;
        this.spawnBeam(attacker, target, fwd, '#7e22ce', 0xf5d0fe, skill.range, 2.2, skill.damage * dmgScale, 1.0);
        this.spawnRingWave(attacker.pos.clone().add(new THREE.Vector3(0, 1.8, 0)), 0xc084fc, 12, 0.55);
        this.game.addShake(0.65);
        break;
      case 'aba_endless_eclipse':
        sfx.play('arise');
        this.game.showSkillBanner('ENDLESS ECLIPSE — NHẬT THỰC VÔ TẬN!', skill.color);
        this.doABAEndlessEclipse(attacker, target, fwd, skill, dmgScale);
        break;
      case 'aba_reset_world':
        sfx.play('arise');
        this.game.showSkillBanner('KHAI THẾ: RESET THE WORLD — QUÂN VƯƠNG BÓNG TỐI!', '#e879f9');
        attacker.anim = 'ultimate';
        attacker.animTimer = 1.1;
        this.doABAEndlessEclipse(attacker, target, fwd, { ...skill, damage: skill.damage * 0.55 }, dmgScale);
        this.spawnBeam(attacker, target, fwd, '#9333ea', 0xfdf4ff, skill.range, 2.6, skill.damage * 0.45 * dmgScale, 1.15);
        this.summonNamedShadow(attacker, target, 3); // Both Igris & Beru!
        this.spawnABAShadowArmy(attacker, target, 6, 42 * dmgScale);
        this.game.addShake(0.95);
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

    // Visual slash/punch arc in front of fighter
    const arcGeo = new THREE.TorusGeometry(isFinisher ? 2.4 : 1.75, 0.14, 6, 18, Math.PI * 0.9);
    const arcMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(skill.color),
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide
    });
    const arc = new THREE.Mesh(arcGeo, arcMat);
    arc.position.copy(attacker.pos).add(new THREE.Vector3(fwd.x * 1.6, 2.0, fwd.z * 1.6));
    arc.rotation.y = attacker.yaw - Math.PI / 2;
    arc.rotation.x = attacker.comboStep % 2 === 0 ? 0.55 : -0.45;
    this.scene.add(arc);
    this.effects.push({
      mesh: arc,
      life: 0.22,
      maxLife: 0.22,
      update: (e, dt) => {
        e.mesh.scale.multiplyScalar(1 + dt * 2.5);
        e.mesh.material.opacity = e.life / e.maxLife;
      }
    });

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

  // --- SUNG JIN-WOO [5 / M1]: PURPLE SPATIAL SLASH (+50% RANGE!) ---
  doJinWooSpatialM1(attacker, target, skill, fwd, dmgScale) {
    attacker.comboStep = ((attacker.comboStep || 0) % 4) + 1;
    attacker.anim = 'attack';
    attacker.animTimer = 0.30;
    const isFinisher = attacker.comboStep === 4;

    // Crisp forward lunge matching extended spatial reach
    attacker.vel.x += fwd.x * (isFinisher ? 12.5 : 7.5);
    attacker.vel.z += fwd.z * (isFinisher ? 12.5 : 7.5);

    window.AnimeArena.sound.play('slash');

    const right = new THREE.Vector3(fwd.z, 0, -fwd.x);
    const spawnSpatialRift = (tiltZ, forwardOffset, scaleMult) => {
      const grp = new THREE.Group();
      grp.position.copy(attacker.pos)
        .add(new THREE.Vector3(fwd.x * forwardOffset, 1.95, fwd.z * forwardOffset));
      grp.rotation.y = attacker.yaw;
      grp.rotation.z = tiltZ;

      const isMonarch = (attacker.formIndex || 0) >= 1;
      // 1. Deep void-violet (or crimson-violet in Form 2 Kamish!) outer spatial arc
      const outerGeo = new THREE.RingGeometry(1.55 * scaleMult, 2.75 * scaleMult, 24, 1, -Math.PI * 0.44, Math.PI * 0.88);
      const outerMat = new THREE.MeshBasicMaterial({
        color: isMonarch ? 0x991b1b : 0x6d28d9,
        transparent: true,
        opacity: 0.92,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      });
      const outerArc = new THREE.Mesh(outerGeo, outerMat);
      outerArc.rotation.x = Math.PI / 2;
      outerArc.rotation.z = Math.PI / 2;
      outerArc.scale.set(1.35, 1.0, 1.0);
      grp.add(outerArc);

      // 2. Electric purple / magenta inner energy crescent
      const midGeo = new THREE.RingGeometry(1.95 * scaleMult, 2.52 * scaleMult, 22, 1, -Math.PI * 0.40, Math.PI * 0.80);
      const midMat = new THREE.MeshBasicMaterial({
        color: isMonarch ? 0xe879f9 : 0xc084fc,
        transparent: true,
        opacity: 0.98,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      });
      const midArc = new THREE.Mesh(midGeo, midMat);
      midArc.rotation.x = Math.PI / 2;
      midArc.rotation.z = Math.PI / 2;
      midArc.scale.set(1.35, 1.0, 1.0);
      grp.add(midArc);

      // 3. Sharp white-lavender spatial tear core ribbon stretching across the slash line
      const coreGeo = new THREE.PlaneGeometry(4.6 * scaleMult, (isFinisher ? 0.26 : 0.17) * scaleMult);
      const coreMat = new THREE.MeshBasicMaterial({
        color: 0xf5f3ff,
        transparent: true,
        opacity: 1.0,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      });
      const coreRibbon = new THREE.Mesh(coreGeo, coreMat);
      coreRibbon.position.z = 1.65 * scaleMult;
      grp.add(coreRibbon);

      // 4. Thin dark abyssal void seam right behind the white rift for high-contrast anime pop
      const seamGeo = new THREE.PlaneGeometry(5.1 * scaleMult, (isFinisher ? 0.56 : 0.36) * scaleMult);
      const seamMat = new THREE.MeshBasicMaterial({
        color: 0x1e0638,
        transparent: true,
        opacity: 0.82,
        side: THREE.DoubleSide,
        depthWrite: false
      });
      const seam = new THREE.Mesh(seamGeo, seamMat);
      seam.position.z = 1.56 * scaleMult;
      grp.add(seam);

      // 5. Flying dimensional spark shards along the extended slash trajectory
      const shardMats = [outerMat, midMat, coreMat];
      const shards = [];
      const shardCount = isFinisher ? 6 : 4;
      for (let i = 0; i < shardCount; i++) {
        const sMesh = new THREE.Mesh(
          new THREE.ConeGeometry(0.08 * scaleMult, 0.58 * scaleMult, 4),
          shardMats[i % shardMats.length]
        );
        const spread = (i / (shardCount - 1) - 0.5) * 3.8 * scaleMult;
        sMesh.position.set(spread, (Math.random() - 0.5) * 0.25, 1.45 * scaleMult);
        sMesh.rotation.x = Math.PI / 2;
        sMesh.rotation.z = (Math.random() - 0.5) * 0.6;
        grp.add(sMesh);
        shards.push({ mesh: sMesh, driftX: spread * 0.85, driftZ: 5.5 + Math.random() * 4.5 });
      }

      this.scene.add(grp);
      const maxLife = isFinisher ? 0.34 : 0.25;
      this.effects.push({
        mesh: grp,
        life: maxLife,
        maxLife,
        update: (e, dt) => {
          const t = Math.max(0, e.life / e.maxLife);
          // Propel the spatial slash wave outward across the full extended +50% reach!
          const advanceSpeed = isFinisher ? 13.5 : 10.5;
          grp.position.x += fwd.x * advanceSpeed * dt;
          grp.position.z += fwd.z * advanceSpeed * dt;
          grp.scale.x += dt * 1.9;
          grp.scale.z += dt * 2.2;
          outerMat.opacity = t * 0.92;
          midMat.opacity = t * 0.98;
          coreMat.opacity = Math.pow(t, 0.65);
          seamMat.opacity = t * 0.75;
          coreRibbon.scale.y = Math.max(0.15, t * 1.15);
          shards.forEach((sh) => {
            sh.mesh.position.x += sh.driftX * dt * 0.5;
            sh.mesh.position.z += sh.driftZ * dt;
          });
        }
      });
    };

    if (isFinisher) {
      // 4th hit finisher: dramatic crossed X spatial rift tear!
      spawnSpatialRift(0.58, 2.2, 1.25);
      spawnSpatialRift(-0.58, 2.4, 1.25);
      this.game.addShake(0.28);
    } else {
      const tilts = [0.52, -0.52, 0.06];
      spawnSpatialRift(tilts[(attacker.comboStep - 1) % 3], 1.85, 1.0);
    }

    // Extended hit check (+50% range: 7.5 base, 9.0 on 4th-hit X spatial finisher!)
    if (target && target.hp > 0) {
      const toTarget = new THREE.Vector3().subVectors(target.pos, attacker.pos);
      const dist = toTarget.length();
      toTarget.y = 0;
      const facingDot = dist > 0.01 ? toTarget.normalize().dot(fwd) : 1;
      const reach = skill.range + (isFinisher ? 1.5 : 0);
      if (dist <= reach && (dist < 2.6 || facingDot > 0.12)) {
        const dmg = skill.damage * (isFinisher ? 1.48 : 1.0) * dmgScale;
        const kb = fwd.clone().multiplyScalar(isFinisher ? 19 : 7.5);
        kb.y = isFinisher ? 8.0 : 2.2;
        this.applyDamage(attacker, target, dmg, kb, isFinisher ? 0.36 : 0.13, isFinisher);
        // Purple spatial impact burst on target
        const hitPt = target.pos.clone().add(new THREE.Vector3(0, 1.9, 0));
        this.spawnBurst(hitPt, isFinisher ? '#e9d5ff' : '#a855f7', isFinisher ? 16 : 9);
        attacker.energy = Math.min(attacker.maxEnergy, attacker.energy + 9);
      }
    }
    void right;
  }

  // --- ABA SUNG JIN-WOO [1]: RULER'S AUTHORITY (4 FLYING SHADOW DAGGERS!) ---
  doABARulersDaggers(attacker, target, fwd, skill, dmgScale) {
    attacker.anim = 'skill';
    attacker.animTimer = 0.55;
    const count = skill.count || 4;
    const right = new THREE.Vector3(fwd.z, 0, -fwd.x);
    const domainBonus = (attacker.domainBuffTimer || 0) > 0 ? 1.15 : 1.0;

    for (let i = 0; i < count; i++) {
      setTimeout(() => {
        if (attacker.hp <= 0) return;
        window.AnimeArena.sound.play('slash');
        const dag = new THREE.Group();
        const blade = new THREE.Mesh(
          new THREE.ConeGeometry(0.14, 1.55, 4),
          new THREE.MeshBasicMaterial({ color: 0xc084fc })
        );
        blade.rotation.x = Math.PI / 2;
        const glow = new THREE.Mesh(
          new THREE.ConeGeometry(0.24, 1.75, 4),
          new THREE.MeshBasicMaterial({ color: 0x6d28d9, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending })
        );
        glow.rotation.x = Math.PI / 2;
        dag.add(glow, blade);

        const fan = (i - (count - 1) / 2) * 1.1;
        dag.position.copy(attacker.pos)
          .add(new THREE.Vector3(0, 2.3 + (i % 2) * 0.45, 0))
          .addScaledVector(right, fan)
          .addScaledVector(fwd, 1.2);

        const aim = target && target.hp > 0
          ? target.pos.clone().add(new THREE.Vector3(0, 1.85, 0)).sub(dag.position).normalize()
          : fwd.clone();
        dag.rotation.y = Math.atan2(aim.x, aim.z);
        this.scene.add(dag);
        this.spawnBurst(dag.position.clone(), '#a855f7', 6);

        this.projectiles.push({
          mesh: dag,
          owner: attacker,
          target,
          vel: aim.multiplyScalar(42),
          damage: skill.damage * dmgScale * domainBonus,
          radius: 1.0,
          life: 1.6,
          homing: 7.5,
          kbForce: 8,
          explodeOnHit: true,
          color: '#a855f7'
        });
      }, i * 110);
    }
  }

  // --- ABA SUNG JIN-WOO [2]: MONARCH'S DOMAIN (10s BUFF: +15% DMG, +15% DR, +SPEED!) ---
  doABAMonarchDomain(attacker, target, skill, dmgScale) {
    attacker.anim = 'skill';
    attacker.animTimer = 0.65;
    attacker.domainBuffTimer = 10.0;
    attacker.buffTimer = Math.max(attacker.buffTimer || 0, 10.0);

    const center = attacker.pos.clone();
    const grp = new THREE.Group();
    grp.position.set(center.x, 0.14, center.z);

    const disk = new THREE.Mesh(
      new THREE.CircleGeometry(skill.range, 40),
      new THREE.MeshBasicMaterial({ color: 0x2e1065, transparent: true, opacity: 0.48, side: THREE.DoubleSide })
    );
    disk.rotation.x = -Math.PI / 2;
    grp.add(disk);

    const border = new THREE.Mesh(
      new THREE.RingGeometry(skill.range - 0.55, skill.range, 48),
      new THREE.MeshBasicMaterial({ color: 0xc084fc, transparent: true, opacity: 0.92, side: THREE.DoubleSide })
    );
    border.rotation.x = -Math.PI / 2;
    grp.add(border);

    const innerRing = new THREE.Mesh(
      new THREE.RingGeometry(skill.range * 0.48, skill.range * 0.51, 36),
      new THREE.MeshBasicMaterial({ color: 0x7c3aed, transparent: true, opacity: 0.78, side: THREE.DoubleSide })
    );
    innerRing.rotation.x = -Math.PI / 2;
    grp.add(innerRing);

    // Erupting shadow spikes around edge
    const spikeMat = new THREE.MeshBasicMaterial({ color: 0x0f0722, transparent: true, opacity: 0.92 });
    const spikeRimMat = new THREE.MeshBasicMaterial({ color: 0xa855f7, transparent: true, opacity: 0.7 });
    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 2;
      const r = skill.range * (0.55 + Math.random() * 0.42);
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.68, 4.8 + Math.random() * 2.0, 5), i % 3 === 0 ? spikeRimMat : spikeMat);
      spike.position.set(Math.cos(ang) * r, 2.2, Math.sin(ang) * r);
      grp.add(spike);
    }
    this.scene.add(grp);
    this.spawnRingWave(center.clone().add(new THREE.Vector3(0, 0.3, 0)), 0xa855f7, skill.range, 0.7);
    this.game.addShake(0.45);

    if (target && target.hp > 0 && center.distanceTo(target.pos) <= skill.range) {
      this.applyDamage(attacker, target, skill.damage * dmgScale, new THREE.Vector3(0, 8, 0), 0.45, true);
    }

    this.effects.push({
      mesh: grp,
      life: 10.0,
      maxLife: 10.0,
      update: (e, dt) => {
        innerRing.rotation.z += dt * 0.9;
        border.rotation.z -= dt * 0.35;
        const fade = Math.min(1, e.life / 1.5);
        disk.material.opacity = fade * 0.36;
        border.material.opacity = fade * 0.88;
        innerRing.material.opacity = fade * 0.65;
        // Authentic ABA Domain buff check: +15% DMG / +15% resistance while standing inside!
        if (e.life > 0.1 && attacker.pos.distanceTo(center) <= skill.range) {
          attacker.domainBuffTimer = 0.35;
        } else {
          attacker.domainBuffTimer = 0;
        }
      }
    });
  }

  // --- ABA SUNG JIN-WOO [4]: ETERNAL DARKNESS SLASH (HEAVY GUARD-BREAK WAVE!) ---
  doABAEternalDarkness(attacker, target, fwd, skill, dmgScale) {
    attacker.anim = 'attack';
    attacker.animTimer = 0.55;
    attacker.vel.x = fwd.x * 24;
    attacker.vel.z = fwd.z * 24;
    const domainBonus = (attacker.domainBuffTimer || 0) > 0 ? 1.15 : 1.0;

    const grp = new THREE.Group();
    grp.position.copy(attacker.pos).add(new THREE.Vector3(fwd.x * 2.4, 2.0, fwd.z * 2.4));
    grp.rotation.y = attacker.yaw;

    const outer = new THREE.Mesh(
      new THREE.RingGeometry(1.8, 4.6, 28, 1, -Math.PI * 0.55, Math.PI * 1.1),
      new THREE.MeshBasicMaterial({ color: 0x4c1d95, transparent: true, opacity: 0.95, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })
    );
    outer.rotation.x = Math.PI / 2;
    outer.rotation.z = Math.PI / 2;
    const core = new THREE.Mesh(
      new THREE.RingGeometry(2.6, 4.1, 24, 1, -Math.PI * 0.5, Math.PI * 1.0),
      new THREE.MeshBasicMaterial({ color: 0xf5d0fe, transparent: true, opacity: 1.0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })
    );
    core.rotation.x = Math.PI / 2;
    core.rotation.z = Math.PI / 2;
    grp.add(outer, core);
    this.scene.add(grp);
    this.spawnRingWave(attacker.pos.clone().add(new THREE.Vector3(0, 0.3, 0)), 0x9333ea, 14, 0.6);
    this.game.addShake(0.6);

    this.effects.push({
      mesh: grp,
      life: 0.52,
      maxLife: 0.52,
      update: (e, dt) => {
        const t = e.life / e.maxLife;
        grp.position.x += fwd.x * 28 * dt;
        grp.position.z += fwd.z * 28 * dt;
        grp.scale.multiplyScalar(1 + dt * 1.4);
        outer.material.opacity = t * 0.95;
        core.material.opacity = t;
      }
    });

    if (target && target.hp > 0 && attacker.pos.distanceTo(target.pos) <= skill.range) {
      const kb = fwd.clone().multiplyScalar(28).setY(10);
      this.applyDamage(attacker, target, skill.damage * dmgScale * domainBonus, kb, 0.85, true);
      this.spawnBurst(target.pos.clone().add(new THREE.Vector3(0, 2.0, 0)), '#c084fc', 24);
    }
  }

  // --- ABA SUNG JIN-WOO: ARMY OF SHADOWS / ARISE! (KNIGHT, MAGE, HEALER VARIANTS!) ---
  spawnABAShadowArmy(attacker, target, count, dmgPerHit) {
    this.spawnRingWave(attacker.pos.clone().add(new THREE.Vector3(0, 0.25, 0)), 0x7c3aed, 20, 0.85);
    const roles = ['knight', 'mage', 'healer'];
    for (let i = 0; i < count; i++) {
      // Guarantee balanced mix with random flavor (closer to wiki fun!)
      const role = i < 3 ? roles[i] : roles[Math.floor(Math.random() * roles.length)];
      const grp = new THREE.Group();
      const shadowBlack = new THREE.MeshStandardMaterial({ color: 0x090418, emissive: 0x4c1d95, emissiveIntensity: 0.72 });
      const glowColorHex = role === 'healer' ? 0x4ade80 : (role === 'mage' ? 0x38bdf8 : 0xc084fc);
      const glowMat = new THREE.MeshBasicMaterial({ color: glowColorHex });

      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.56, 2.1, 8), shadowBlack);
      body.position.y = 1.2;
      const head = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.8, 6), role === 'mage' ? new THREE.MeshBasicMaterial({ color: 0x1e3a8a }) : shadowBlack);
      head.position.y = 2.6;
      grp.add(body, head);

      // Glowing Eyes
      [-0.12, 0.12].forEach((ex) => {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 6), glowMat);
        eye.position.set(ex, 2.28, 0.30);
        grp.add(eye);
      });

      if (role === 'knight') {
        const sword = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.1, 0.08), glowMat);
        sword.position.set(0.55, 1.6, 0.45);
        sword.rotation.x = 0.68;
        grp.add(sword);
      } else if (role === 'mage') {
        const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.4, 6), glowMat);
        staff.position.set(0.52, 1.5, 0.25);
        const orb = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), glowMat);
        orb.position.set(0.52, 2.75, 0.25);
        grp.add(staff, orb);
      } else {
        // Healer aura halo floating overhead!
        const halo = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.05, 6, 16), glowMat);
        halo.rotation.x = Math.PI / 2;
        halo.position.y = 2.95;
        grp.add(halo);
      }

      const ang = (i / Math.max(1, count)) * Math.PI * 2 + attacker.yaw;
      const rad = 4.2 + (i % 3) * 1.4;
      grp.position.set(attacker.pos.x + Math.sin(ang) * rad, 0, attacker.pos.z + Math.cos(ang) * rad);
      this.scene.add(grp);
      this.spawnBurst(grp.position.clone().add(new THREE.Vector3(0, 1.2, 0)), role === 'healer' ? '#4ade80' : (role === 'mage' ? '#38bdf8' : '#a855f7'), 8);

      this.summons.push({
        mesh: grp,
        owner: attacker,
        target,
        role,
        speed: role === 'healer' ? 16 : (role === 'mage' ? 12 : 18.5),
        damage: role === 'mage' ? dmgPerHit * 0.72 : dmgPerHit,
        hitCooldown: role === 'healer' ? 0.6 : Math.random() * 0.4,
        hitsLeft: role === 'healer' ? 14 : (role === 'mage' ? 5 : 4),
        life: 18,
        color: role === 'healer' ? '#4ade80' : (role === 'mage' ? '#38bdf8' : '#a855f7')
      });
    }
  }

  // --- ABA SUNG JIN-WOO AWAKENING [1]: TEMPORAL RIFT (TP TO SHADOW SOLDIER OR ENEMY!) ---
  doABATemporalRift(attacker, target, skill, dmgScale) {
    this.spawnRingWave(attacker.pos.clone().add(new THREE.Vector3(0, 1.8, 0)), 0xc084fc, 9, 0.45);
    this.spawnBurst(attacker.pos.clone().add(new THREE.Vector3(0, 1.8, 0)), '#c084fc', 16);

    // Prefer teleporting near an active Shadow Soldier closest to target (authentic ABA mechanic!)
    const mySoldiers = this.summons.filter((s) => s.owner === attacker && s.mesh);
    let dest = null;
    if (mySoldiers.length && target && target.hp > 0) {
      let best = mySoldiers[0];
      let bestDist = best.mesh.position.distanceTo(target.pos);
      mySoldiers.forEach((s) => {
        const d = s.mesh.position.distanceTo(target.pos);
        if (d < bestDist) { bestDist = d; best = s; }
      });
      dest = best.mesh.position.clone();
    } else if (target && target.hp > 0) {
      dest = target.pos.clone().add(new THREE.Vector3(-Math.sin(target.yaw) * 3.8, 0, -Math.cos(target.yaw) * 3.8));
    }

    if (dest) {
      attacker.pos.set(dest.x, Math.max(0, dest.y), dest.z);
      if (target && target.hp > 0) {
        attacker.yaw = Math.atan2(target.pos.x - attacker.pos.x, target.pos.z - attacker.pos.z);
      }
      this.spawnRingWave(attacker.pos.clone().add(new THREE.Vector3(0, 1.8, 0)), 0xe879f9, 11, 0.5);
      this.spawnBurst(attacker.pos.clone().add(new THREE.Vector3(0, 1.8, 0)), '#f5d0fe', 18);
      attacker.anim = 'attack';
      attacker.animTimer = 0.4;
      if (target && target.hp > 0 && attacker.pos.distanceTo(target.pos) <= 10.5) {
        const kb = new THREE.Vector3(Math.sin(attacker.yaw) * 14, 5, Math.cos(attacker.yaw) * 14);
        this.applyDamage(attacker, target, skill.damage * dmgScale, kb, 0.5, true);
      }
    }
  }

  // --- ABA SUNG JIN-WOO AWAKENING [4]: ENDLESS ECLIPSE (PULL VORTEX + EXPLOSION!) ---
  doABAEndlessEclipse(attacker, target, fwd, skill, dmgScale) {
    attacker.anim = 'skill';
    attacker.animTimer = 0.85;
    const center = target && target.hp > 0
      ? target.pos.clone().setY(0.3)
      : attacker.pos.clone().add(new THREE.Vector3(fwd.x * 11, 0.3, fwd.z * 11));

    const grp = new THREE.Group();
    grp.position.copy(center);
    const coreSphere = new THREE.Mesh(
      new THREE.SphereGeometry(2.2, 18, 16),
      new THREE.MeshBasicMaterial({ color: 0x090216, transparent: true, opacity: 0.94 })
    );
    coreSphere.position.y = 2.0;
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(3.8, 0.25, 10, 32),
      new THREE.MeshBasicMaterial({ color: 0xc084fc, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending })
    );
    halo.rotation.x = Math.PI / 2;
    halo.position.y = 2.0;
    const outerRing = new THREE.Mesh(
      new THREE.RingGeometry(5.5, 6.4, 36),
      new THREE.MeshBasicMaterial({ color: 0x7c3aed, transparent: true, opacity: 0.8, side: THREE.DoubleSide })
    );
    outerRing.rotation.x = -Math.PI / 2;
    outerRing.position.y = 0.1;
    grp.add(coreSphere, halo, outerRing);
    this.scene.add(grp);

    let exploded = false;
    this.effects.push({
      mesh: grp,
      life: 1.5,
      maxLife: 1.5,
      update: (e, dt) => {
        halo.rotation.z += dt * 9;
        halo.rotation.x = Math.PI / 2 + Math.sin(e.life * 8) * 0.4;
        outerRing.rotation.z -= dt * 5;
        // Pull enemy continuously toward vortex center!
        if (!exploded && target && target.hp > 0 && e.life > 0.38) {
          const dist = target.pos.distanceTo(center);
          if (dist < skill.range) {
            const pull = new THREE.Vector3().subVectors(center, target.pos);
            pull.y = 0;
            if (pull.length() > 1.2) {
              pull.normalize();
              target.vel.x = pull.x * 22;
              target.vel.z = pull.z * 22;
            }
          }
        }
        // Final catastrophic Eclipse explosion!
        if (!exploded && e.life <= 0.38) {
          exploded = true;
          this.spawnExplosionDome(center.clone().add(new THREE.Vector3(0, 2.0, 0)), '#9333ea', 12);
          this.spawnRingWave(center.clone().add(new THREE.Vector3(0, 0.5, 0)), 0xe879f9, 18, 0.75);
          this.game.addShake(0.85);
          if (target && target.hp > 0 && target.pos.distanceTo(center) <= 13.5) {
            const kb = new THREE.Vector3().subVectors(target.pos, center).setY(0.6).normalize().multiplyScalar(26);
            this.applyDamage(attacker, target, skill.damage * dmgScale, kb, 0.95, true);
          }
        }
        if (exploded) {
          coreSphere.scale.multiplyScalar(1 + dt * 5.0);
          coreSphere.material.opacity = Math.max(0, (e.life / 0.38) * 0.9);
          halo.material.opacity = Math.max(0, e.life / 0.38);
          outerRing.material.opacity = Math.max(0, e.life / 0.38);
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

    // Spawn 5 rapid X-slash rings
    for (let i = 0; i < 5; i++) {
      setTimeout(() => {
        if (attacker.hp <= 0) return;
        window.AnimeArena.sound.play('slash');
        const slash = new THREE.Mesh(
          new THREE.RingGeometry(1.4, 2.3, 18, 1, 0, Math.PI * 1.15),
          new THREE.MeshBasicMaterial({
            color: i % 2 === 0 ? 0xa855f7 : 0x38bdf8,
            transparent: true,
            opacity: 0.9,
            side: THREE.DoubleSide
          })
        );
        slash.position.copy(attacker.pos).add(new THREE.Vector3(fwd.x * 2.2, 2.0, fwd.z * 2.2));
        slash.rotation.set((Math.random() - 0.5) * 1.6, attacker.yaw, (Math.random() - 0.5) * 2.2);
        this.scene.add(slash);
        this.effects.push({
          mesh: slash,
          life: 0.24,
          maxLife: 0.24,
          update: (e) => { e.mesh.material.opacity = e.life / e.maxLife; }
        });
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

    const disk = new THREE.Mesh(
      new THREE.CircleGeometry(skill.range, 36),
      new THREE.MeshBasicMaterial({ color: 0x4c1d95, transparent: true, opacity: 0.45, side: THREE.DoubleSide })
    );
    disk.rotation.x = -Math.PI / 2;
    grp.add(disk);

    const border = new THREE.Mesh(
      new THREE.RingGeometry(skill.range - 0.5, skill.range, 48),
      new THREE.MeshBasicMaterial({ color: 0xa855f7, transparent: true, opacity: 0.85, side: THREE.DoubleSide })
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
  // ANIME BATTLE ARENA (ABA) GILGAMESH BESPOKE VFX & MECHANICS!
  // =========================================================================

  // 1. PINPOINT SHOT (16 GATES) & AWAKENING GATES OF BABYLON (37 GATES!)
  doABAGatesBarrage(attacker, target, fwd, skill, dmgScale) {
    const count = skill.count || 16;
    const isWall = count >= 24;
    this.game.showSkillBanner(isWall ? 'GATES OF BABYLON (37 CỔNG VƯƠNG KHỐ)!' : `${skill.name.toUpperCase()}!`, '#facc15');
    attacker.anim = 'skill';
    attacker.animTimer = isWall ? 1.15 : 0.75;
    const right = new THREE.Vector3(Math.cos(attacker.yaw), 0, -Math.sin(attacker.yaw));

    for (let i = 0; i < count; i++) {
      setTimeout(() => {
        if (attacker.hp <= 0) return;
        if (i % 2 === 0) window.AnimeArena.sound.play('slash');
        const cols = isWall ? 8 : 6;
        const col = i % cols;
        const row = Math.floor(i / cols);
        const ox = (col - (cols - 1) / 2) * (isWall ? 1.35 : 1.05);
        const oy = 1.9 + row * 1.05 + (Math.random() - 0.5) * 0.35;
        const origin = attacker.pos.clone()
          .addScaledVector(right, ox)
          .addScaledVector(fwd, -1.2)
          .add(new THREE.Vector3(0, oy, 0));

        // Glowing Golden Portal Ring
        const portal = new THREE.Mesh(
          new THREE.RingGeometry(0.38, 0.62, 16),
          new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.92, side: THREE.DoubleSide })
        );
        portal.position.copy(origin);
        portal.rotation.y = attacker.yaw;
        this.scene.add(portal);
        this.effects.push({
          mesh: portal,
          life: 0.65,
          maxLife: 0.65,
          update: (e) => { portal.rotation.z += 0.22; portal.material.opacity = e.life / e.maxLife; }
        });

        // Distinct Golden Sword / Spear / Halberd launching out!
        const wep = new THREE.Group();
        const bladeCol = i % 3 === 0 ? 0xfacc15 : (i % 3 === 1 ? 0xfef08a : 0xfb923c);
        const blade = new THREE.Mesh(new THREE.ConeGeometry(0.18, 2.6, 4), new THREE.MeshBasicMaterial({ color: bladeCol }));
        blade.rotation.x = Math.PI / 2;
        const guard = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.12, 0.12), new THREE.MeshBasicMaterial({ color: 0xdc2626 }));
        guard.position.z = -0.9;
        wep.add(blade, guard);
        wep.position.copy(origin);

        const dir = fwd.clone();
        if (target && target.hp > 0) {
          dir.subVectors(target.pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 1.4, 1.5, (Math.random() - 0.5) * 1.4)), origin).normalize();
        }
        wep.lookAt(origin.clone().add(dir));
        this.scene.add(wep);

        this.projectiles.push({
          mesh: wep,
          owner: attacker,
          target,
          vel: dir.multiplyScalar(54),
          homing: 2.2,
          radius: 1.5,
          damage: skill.damage * dmgScale,
          color: '#facc15',
          life: 1.45,
          kbForce: 5
        });
      }, i * (isWall ? 35 : 48));
    }
  }

  // 2. EXTERMINATE: Dome of Gates of Babylon in front detonating magical guardbreak explosions!
  doABAExterminate(attacker, target, fwd, skill, dmgScale) {
    this.game.showSkillBanner('GILGAMESH: EXTERMINATE!', '#f97316');
    attacker.anim = 'skill';
    attacker.animTimer = 0.85;
    const center = attacker.pos.clone().addScaledVector(fwd, 9.5);

    // 8 Golden Portals forming a hemisphere dome above center!
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const pPos = new THREE.Vector3(center.x + Math.cos(a) * 5.2, 4.5 + (i % 2) * 1.6, center.z + Math.sin(a) * 5.2);
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.65, 1.05, 16),
        new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.92, side: THREE.DoubleSide })
      );
      ring.position.copy(pPos);
      ring.lookAt(center);
      this.scene.add(ring);
      this.effects.push({
        mesh: ring,
        life: 0.95,
        maxLife: 0.95,
        update: (e) => { ring.rotation.z += 0.2; ring.material.opacity = e.life / e.maxLife; }
      });

      // Cascading magical explosions inside the dome!
      setTimeout(() => {
        if (attacker.hp <= 0) return;
        const expPos = center.clone().add(new THREE.Vector3((Math.random() - 0.5) * 6, 0.8, (Math.random() - 0.5) * 6));
        this.spawnExplosionDome(expPos, i % 2 === 0 ? '#facc15' : '#f97316', 5.2);
        if (target && target.hp > 0 && target.pos.distanceTo(center) <= 11) {
          // Guardbreak!
          target.blocking = false;
          this.applyDamage(attacker, target, (skill.damage / 4) * dmgScale, new THREE.Vector3(0, 6, 0), 0.35, i >= 6);
        }
      }, i * 95);
    }
  }

  // 3. RAPID FIRE: 6 Orbiting Spinning Gates of Babylon firing a continuous barrage of swords!
  doABARapidFire(attacker, target, fwd, skill, dmgScale) {
    this.game.showSkillBanner('GILGAMESH: RAPID FIRE!', '#fde047');
    attacker.anim = 'skill';
    attacker.animTimer = 0.7;

    // Visual Orbiting Ring of 6 Golden Portals spinning around Gilgamesh!
    const orbitGrp = new THREE.Group();
    const portalMat = new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.9, side: THREE.DoubleSide });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const r = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.68, 16), portalMat);
      r.position.set(Math.cos(a) * 2.6, 2.0, Math.sin(a) * 2.6);
      r.lookAt(Math.cos(a) * 5, 2.0, Math.sin(a) * 5);
      orbitGrp.add(r);
    }
    this.scene.add(orbitGrp);
    this.effects.push({
      mesh: orbitGrp,
      life: 1.5,
      maxLife: 1.5,
      update: (e, dt) => {
        orbitGrp.position.copy(attacker.pos);
        orbitGrp.rotation.y += dt * 7.5;
      }
    });

    const count = skill.count || 12;
    for (let i = 0; i < count; i++) {
      setTimeout(() => {
        if (attacker.hp <= 0) return;
        window.AnimeArena.sound.play('slash');
        const ang = (i / count) * Math.PI * 4;
        const origin = attacker.pos.clone().add(new THREE.Vector3(Math.cos(ang) * 2.5, 2.0, Math.sin(ang) * 2.5));
        const blade = new THREE.Mesh(new THREE.ConeGeometry(0.17, 2.4, 4), new THREE.MeshBasicMaterial({ color: 0xfde047 }));
        blade.rotation.x = Math.PI / 2;
        const wrap = new THREE.Group();
        wrap.add(blade);
        wrap.position.copy(origin);
        const dir = target && target.hp > 0
          ? new THREE.Vector3().subVectors(target.pos.clone().add(new THREE.Vector3(0, 1.5, 0)), origin).normalize()
          : fwd.clone();
        wrap.lookAt(origin.clone().add(dir));
        this.scene.add(wrap);
        this.projectiles.push({
          mesh: wrap,
          owner: attacker,
          target,
          vel: dir.multiplyScalar(52),
          homing: 2.6,
          radius: 1.5,
          damage: skill.damage * dmgScale,
          color: '#fde047',
          life: 1.4,
          kbForce: 5
        });
      }, i * 105);
    }
  }

  // 4. ZASSHU! (Counter Stance -> Triggers Enkidu: Chains of Heaven + Piercing Swords!)
  doABAZasshuCounter(attacker, target, skill, dmgScale) {
    window.AnimeArena.sound.play('ui');
    this.game.showSkillBanner('GILGAMESH: "ZASSHU!!" (PHẢN ĐÒN)', '#fde047');
    attacker.zasshuCounterTimer = 2.5;
    attacker.zasshuSkill = skill;
    attacker.zasshuDmgScale = dmgScale;

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(1.5, 2.0, 28),
      new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.9, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    this.scene.add(ring);
    this.effects.push({
      mesh: ring,
      life: 2.5,
      maxLife: 2.5,
      update: (e, dt) => {
        ring.position.set(attacker.pos.x, attacker.pos.y + 0.16, attacker.pos.z);
        ring.rotation.z += dt * 4.5;
        if (attacker.zasshuCounterTimer <= 0) e.life = 0;
      }
    });

    // In Training Mode against Straw Dummy (which doesn't attack), auto-trigger ZASSHU counter after 0.6s so player can test it!
    if (target && target.isDummy) {
      setTimeout(() => {
        if (attacker.zasshuCounterTimer > 0) {
          attacker.zasshuCounterTimer = 0;
          this.doABAEnkiduPierce(attacker, target, skill, dmgScale);
        }
      }, 600);
    }
  }

  // 5. AWAKENING ENUMA ELISH: Levitate High into Air -> Spin Ea Charging Red Orb -> Space-Time Rupture Beam!
  doABAEnumaElishAir(attacker, target, fwd, skill, dmgScale) {
    window.AnimeArena.sound.play('excalibur');
    this.game.showSkillBanner('ENUMA ELISH!! — THIÊN ĐỊA KHAI TỊCH!', '#ef4444');
    attacker.anim = 'ultimate';
    attacker.animTimer = 1.65;
    attacker.invulnerable = Math.max(attacker.invulnerable, 1.35);

    // Levitate high into the sky!
    attacker.pos.y = 6.2;
    attacker.vel.set(0, 0, 0);

    // Pulsing Crimson-Black Spatial Singularity Orb at Ea!
    const orbPos = attacker.pos.clone().add(new THREE.Vector3(fwd.x * 2.2, 2.0, fwd.z * 2.2));
    const singGrp = new THREE.Group();
    const core = new THREE.Mesh(new THREE.SphereGeometry(1.2, 16, 16), new THREE.MeshBasicMaterial({ color: 0x09090b }));
    const redShell = new THREE.Mesh(new THREE.SphereGeometry(1.75, 16, 16), new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.72 }));
    const windRing = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.22, 8, 24), new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.9 }));
    singGrp.add(core, redShell, windRing);
    singGrp.position.copy(orbPos);
    this.scene.add(singGrp);
    this.spawnSkyLightning(attacker.pos.clone(), 0xef4444);

    this.effects.push({
      mesh: singGrp,
      life: 0.55,
      maxLife: 0.55,
      update: (e, dt) => {
        attacker.pos.y = 6.2;
        attacker.vel.y = 0;
        windRing.rotation.x += dt * 14;
        windRing.rotation.y += dt * 12;
        const s = 0.7 + (1 - e.life / e.maxLife) * 1.4;
        singGrp.scale.setScalar(s);
      }
    });

    setTimeout(() => {
      if (attacker.hp <= 0) return;
      window.AnimeArena.sound.play('excalibur');
      const liveFwd = new THREE.Vector3(Math.sin(attacker.yaw), 0, Math.cos(attacker.yaw)).normalize();
      // Colossal Crimson-Black-Gold Space-Time Dislocation Beam!
      this.spawnBeam(attacker, target, liveFwd, '#ef4444', 0xfef08a, skill.range, 3.4, skill.damage * dmgScale, 1.35);
      this.game.addShake(1.3);
      for (let d = 6; d <= 36; d += 10) {
        const p = new THREE.Vector3(attacker.pos.x + liveFwd.x * d, 0, attacker.pos.z + liveFwd.z * d);
        this.spawnCrater(p, 7.5, 0xef4444);
        this.spawnRockDebris(p, 10, 17);
        this.spawnSmokeCloud(p, 8, 3.8, 0x7f1d1d);
        this.spawnSkyLightning(p, 0xef4444);
      }
    }, 540);
  }

  // 6. HEAVEN'S THRONE (VIMANA): Summon Golden-Blue Vimana & Fly Straight Over Arena Raining Babylon Swords Below!
  doABAHeavensThrone(attacker, target, fwd, skill, dmgScale) {
    window.AnimeArena.sound.play('transform');
    this.game.showSkillBanner('HEAVEN\'S THRONE — VIMANA OANH TẠC!', '#facc15');
    attacker.anim = 'ultimate';
    attacker.animTimer = 1.65;
    attacker.invulnerable = Math.max(attacker.invulnerable, 1.45);

    // Build majestic LONG-WINGED Golden-Blue Celestial Bird Vimana Sky Throne beneath Gilgamesh!
    const vimana = new THREE.Group();
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xffd700, emissive: 0xc98a00, emissiveIntensity: 0.65, metalness: 0.38, roughness: 0.22 });
    const brightGoldMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    const blueMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

    const hull = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.55, 5.6), goldMat);
    const prow = new THREE.Mesh(new THREE.ConeGeometry(1.55, 3.4, 4), goldMat);
    prow.rotation.x = Math.PI / 2;
    prow.position.z = 4.2;

    // HUGE LONG SWEEPING GOLDEN BIRD WINGS (~16 units total wingspan!) with layered feathers & sapphire energy trim!
    const buildLongWing = (side) => {
      const wGrp = new THREE.Group();
      wGrp.position.set(side * 1.35, 0.18, 0.2);

      // Long primary swept-back golden wing spar
      const mainSpar = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.22, 1.5), goldMat);
      mainSpar.position.set(side * 3.3, 0.15, -0.55);
      mainSpar.rotation.y = -side * 0.26;
      wGrp.add(mainSpar);

      // Glowing celestial cyan energy edge along the full wing length
      const trim = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.12, 0.26), blueMat);
      trim.position.set(side * 3.4, 0.22, 0.16);
      trim.rotation.y = -side * 0.26;
      wGrp.add(trim);

      // 5 Long layered sweeping golden flight feather-blades fanning far outward!
      const feathers = [
        [2.2, -1.1, 3.6, 0.62, -0.22],
        [3.5, -1.35, 4.6, 0.58, -0.26],
        [4.8, -1.55, 5.5, 0.52, -0.30],
        [6.1, -1.75, 6.2, 0.44, -0.34],
        [7.2, -1.95, 5.4, 0.34, -0.38]
      ];
      feathers.forEach(([fx, fz, flen, fw, sweep], fi) => {
        const fMesh = new THREE.Mesh(
          new THREE.ConeGeometry(fw, flen, 4),
          fi >= 3 ? brightGoldMat : goldMat
        );
        fMesh.scale.set(1.0, 1.0, 0.24);
        fMesh.position.set(side * fx, 0.12 + fi * 0.06, fz);
        fMesh.rotation.z = -side * (Math.PI / 2 - 0.12);
        fMesh.rotation.y = side * sweep;
        wGrp.add(fMesh);
      });
      return wGrp;
    };

    const wingL = buildLongWing(-1);
    const wingR = buildLongWing(1);

    // Sweeping golden bird tail feathers fan behind engine!
    const tailGrp = new THREE.Group();
    [-0.32, 0, 0.32].forEach((ang, ti) => {
      const tf = new THREE.Mesh(new THREE.ConeGeometry(0.55, ti === 1 ? 3.8 : 3.1, 4), goldMat);
      tf.scale.set(1.0, 1.0, 0.25);
      tf.rotation.x = -Math.PI / 2;
      tf.rotation.z = ang;
      tf.position.set(Math.sin(ang) * 1.4, 0.1, -3.9);
      tailGrp.add(tf);
    });

    const engine = new THREE.Mesh(new THREE.SphereGeometry(0.75, 10, 10), blueMat);
    engine.position.set(0, 0, -2.9);
    vimana.add(hull, prow, wingL, wingR, tailGrp, engine);
    this.scene.add(vimana);

    attacker.pos.y = 6.0;
    let bombTick = 0;
    let flapTime = 0;

    this.effects.push({
      mesh: vimana,
      life: 1.55,
      maxLife: 1.55,
      update: (e, dt) => {
        flapTime += dt;
        attacker.pos.y = 6.0;
        attacker.vel.y = 0;
        attacker.pos.addScaledVector(fwd, 24 * dt);
        vimana.position.set(attacker.pos.x, attacker.pos.y - 0.55, attacker.pos.z);
        vimana.rotation.y = attacker.yaw;
        // Majestic slow soaring bird-wing flap while gliding across the arena!
        const flap = Math.sin(flapTime * 8.5) * 0.24;
        wingL.rotation.z = -flap;
        wingR.rotation.z = flap;

        bombTick += dt;
        if (bombTick >= 0.16) {
          bombTick = 0;
          window.AnimeArena.sound.play('slash');
          // Spawn Gate of Babylon underneath Vimana raining explosive swords down!
          const dropPos = new THREE.Vector3(attacker.pos.x + (Math.random() - 0.5) * 4, 0, attacker.pos.z + (Math.random() - 0.5) * 4);
          this.spawnExplosionDome(dropPos.clone().add(new THREE.Vector3(0, 0.8, 0)), '#facc15', 5.2);
          if (target && target.hp > 0 && target.pos.distanceTo(dropPos) <= 9.5) {
            target.blocking = false; // Guardbreak!
            this.applyDamage(attacker, target, (skill.damage / 5) * dmgScale, new THREE.Vector3(0, 6, 0), 0.35, true);
          }
        }
      }
    });
  }

  // 7. ENKIDU: CHAINS OF HEAVEN (Ignores Block, Binds Enemy in Golden Chains + 6 Piercing Babylon Swords!)
  doABAEnkiduPierce(attacker, target, skill, dmgScale) {
    window.AnimeArena.sound.play('arise');
    this.game.showSkillBanner('ENKIDU: THIÊN CHI TỎA!', '#fde047');
    attacker.anim = 'skill';
    attacker.animTimer = 0.7;
    const center = target && target.hp > 0
      ? target.pos.clone()
      : attacker.pos.clone().add(new THREE.Vector3(Math.sin(attacker.yaw) * 14, 0, Math.cos(attacker.yaw) * 14));

    const chainGrp = new THREE.Group();
    chainGrp.position.copy(center).add(new THREE.Vector3(0, 1.5, 0));
    const goldMat = new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.95 });
    for (let i = 0; i < 5; i++) {
      const coil = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.12, 8, 22), goldMat);
      coil.rotation.set(i * 0.55, i * 0.8, i * 0.4);
      chainGrp.add(coil);
    }
    this.scene.add(chainGrp);
    this.effects.push({
      mesh: chainGrp,
      life: 2.0,
      maxLife: 2.0,
      update: (e, dt) => {
        if (target) chainGrp.position.copy(target.pos).add(new THREE.Vector3(0, 1.4, 0));
        chainGrp.rotation.y += dt * 4.0;
      }
    });

    if (target && target.hp > 0 && attacker.pos.distanceTo(target.pos) <= (skill.range || 44)) {
      target.blocking = false; // Ignores Block!
      target.stunTimer = Math.max(target.stunTimer, 2.0);
      this.game.spawnDamagePopup(target.pos, '⛓️ ENKIDU TRÓI CHẶT!', '#fde047');
      // 6 Golden Swords pierce straight into the bound target!
      for (let i = 0; i < 6; i++) {
        setTimeout(() => {
          if (attacker.hp <= 0 || target.hp <= 0) return;
          window.AnimeArena.sound.play('slash');
          const a = (i / 6) * Math.PI * 2;
          const pPos = target.pos.clone().add(new THREE.Vector3(Math.cos(a) * 4.5, 2.4, Math.sin(a) * 4.5));
          this.spawnBurst(target.pos.clone().add(new THREE.Vector3(0, 1.6, 0)), '#fde047', 12);
          this.applyDamage(attacker, target, (skill.damage / 6) * dmgScale, new THREE.Vector3(0, 1, 0), 0.4, i === 5);
        }, i * 110);
      }
    }
  }

  // 8. GILGAMESH ABA M1: SHOOT GOLDEN ENKIDU CHAINS FROM SPATIAL GATE OF BABYLON PORTALS!
  doABAChainM1(attacker, target, skill, fwd, dmgScale) {
    attacker.comboStep = ((attacker.comboStep || 0) % 4) + 1;
    attacker.anim = 'attack';
    attacker.animTimer = 0.28;
    const step = attacker.comboStep;
    const isFinisher = step === 4;
    const isAwakened = (attacker.formIndex || 0) >= 1;

    window.AnimeArena.sound.play(isFinisher ? 'arise' : 'slash');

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

    const chainColor = isAwakened ? 0xffe066 : 0xfacc15;
    const coreColor = isAwakened ? 0xef4444 : 0xfef08a;

    portalConfigs.forEach((cfg) => {
      const origin = attacker.pos.clone()
        .addScaledVector(right, cfg.side)
        .addScaledVector(fwd, cfg.back)
        .add(new THREE.Vector3(0, cfg.up, 0));

      const dirVec = new THREE.Vector3().subVectors(aimPoint, origin);
      const chainLen = Math.max(3.5, Math.min(reach + 1.5, dirVec.length() + 1.2));

      // Root container oriented from spatial portal straight toward aimPoint (+Z)
      const rootGrp = new THREE.Group();
      rootGrp.position.copy(origin);
      rootGrp.lookAt(aimPoint);

      // 1. Shimmering Golden Gate of Babylon Spatial Portal!
      const portalGrp = new THREE.Group();
      const outerRing = new THREE.Mesh(
        new THREE.RingGeometry(0.68, 0.94, 24),
        new THREE.MeshBasicMaterial({ color: chainColor, transparent: true, opacity: 0.95, side: THREE.DoubleSide })
      );
      const innerRuneRing = new THREE.Mesh(
        new THREE.RingGeometry(0.42, 0.54, 12),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, side: THREE.DoubleSide })
      );
      const vortexCore = new THREE.Mesh(
        new THREE.CircleGeometry(0.66, 20),
        new THREE.MeshBasicMaterial({ color: coreColor, transparent: true, opacity: 0.58, side: THREE.DoubleSide })
      );
      vortexCore.position.z = -0.02;
      portalGrp.add(outerRing, innerRuneRing, vortexCore);
      rootGrp.add(portalGrp);

      // 2. 3D Interlocking Metallic Golden Chain shooting out of the portal (+Z)!
      const chainGrp = new THREE.Group();
      const linkMat = new THREE.MeshStandardMaterial({
        color: chainColor,
        emissive: isAwakened ? 0xdc2626 : 0xc98a00,
        emissiveIntensity: 0.65,
        metalness: 0.42,
        roughness: 0.2
      });
      const tipMat = new THREE.MeshBasicMaterial({ color: isAwakened ? 0xfca5a5 : 0xfef9c3 });

      const linkCount = Math.max(8, Math.floor(chainLen * 1.45));
      const spacing = (chainLen - 0.85) / linkCount;
      for (let i = 0; i < linkCount; i++) {
        const link = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.055, 6, 10), linkMat);
        link.position.z = 0.25 + i * spacing;
        link.scale.set(0.75, 1.35, 1.0);
        // Alternate 90-degree orientation so links visibly interlock like a real chain!
        link.rotation.y = Math.PI / 2;
        if (i % 2 === 1) link.rotation.z = Math.PI / 2;
        chainGrp.add(link);
      }
      // Razor-sharp Golden Enkidu Spearhead Tip at front of chain!
      const spearTip = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.05, 4), tipMat);
      spearTip.rotation.x = Math.PI / 2;
      spearTip.position.z = chainLen;
      chainGrp.add(spearTip);

      // Subtle energy streak core along chain
      const streak = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.06, chainLen, 6),
        new THREE.MeshBasicMaterial({ color: coreColor, transparent: true, opacity: 0.55 })
      );
      streak.rotation.x = Math.PI / 2;
      streak.position.z = chainLen * 0.5;
      chainGrp.add(streak);

      chainGrp.scale.set(1, 1, 0.05);
      rootGrp.add(chainGrp);
      this.scene.add(rootGrp);

      this.effects.push({
        mesh: rootGrp,
        life: isFinisher ? 0.36 : 0.28,
        maxLife: isFinisher ? 0.36 : 0.28,
        update: (e, dt) => {
          const p = 1 - e.life / e.maxLife;
          // Portal pops open, spins rapidly, then closes
          const portalScale = p < 0.18 ? (p / 0.18) : (p > 0.78 ? Math.max(0.01, (1 - p) / 0.22) : 1.0);
          portalGrp.scale.setScalar(portalScale * (isFinisher ? 1.2 : 1.0));
          outerRing.rotation.z += dt * 7.5;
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

    // Apply Hit Damage + Golden Chain Impact Sparks + Energy Regen!
    if (canHit) {
      const dmg = skill.damage * (isFinisher ? 1.45 : 1.0) * dmgScale;
      const kb = fwd.clone().multiplyScalar(isFinisher ? 18 : 6.5);
      kb.y = isFinisher ? 7.0 : 1.8;
      this.applyDamage(attacker, target, dmg, kb, isFinisher ? 0.35 : 0.12, isFinisher);
      this.spawnBurst(aimPoint, isAwakened ? '#ef4444' : '#fde047', isFinisher ? 16 : 8);
      if (isFinisher) {
        this.spawnRingWave(aimPoint, chainColor, 7.5, 0.35);
        this.game.addShake(0.32);
      }
      attacker.energy = Math.min(attacker.maxEnergy, attacker.energy + 9);
    }
  }

  // --- SUNG JIN-WOO [F]: SUMMON NAMED SHADOW COMMANDERS (IGRIS & BERU!) ---
  summonNamedShadow(attacker, target, step) {
    window.AnimeArena.sound.play('arise');
    this.spawnRingWave(attacker.pos.clone().add(new THREE.Vector3(0, 0.25, 0)), 0x7c3aed, 18, 0.85);
    this.game.addShake(0.65);

    const spawnOne = (who, sideOffset) => {
      const grp = new THREE.Group();
      const shadowBlack = new THREE.MeshStandardMaterial({ color: 0x0c061c, emissive: 0x581c87, emissiveIntensity: 0.75 });
      const glowCyan = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

      if (who === 'igris') {
        // BLOOD-RED COMMANDER IGRIS: Tall armored Shadow Knight + iconic crimson helmet plume + purple greatsword!
        const torso = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.35, 0.55), shadowBlack);
        torso.position.y = 1.65;
        const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.56, 1.1, 8), shadowBlack);
        legs.position.y = 0.55;
        const helm = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.78, 6), shadowBlack);
        helm.position.y = 2.68;
        // Iconic Long Flowing Crimson Plume!
        const plume = new THREE.Mesh(new THREE.ConeGeometry(0.18, 1.45, 5), new THREE.MeshBasicMaterial({ color: 0xdc2626 }));
        plume.position.set(0, 2.55, -0.62);
        plume.rotation.x = -1.1;
        const greatsword = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.8, 0.08), new THREE.MeshBasicMaterial({ color: 0xa855f7 }));
        greatsword.position.set(0.68, 1.9, 0.75);
        greatsword.rotation.x = 0.72;
        grp.add(torso, legs, helm, plume, greatsword);
      } else {
        // ANT KING BERU: Sleek winged Shadow Insect King + glowing cyan wings + razor claws!
        const thorax = new THREE.Mesh(new THREE.SphereGeometry(0.62, 10, 10), shadowBlack);
        thorax.scale.set(0.9, 1.35, 0.85);
        thorax.position.y = 1.65;
        const antHead = new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.72, 6), shadowBlack);
        antHead.rotation.x = Math.PI * 0.18;
        antHead.position.set(0, 2.58, 0.12);
        // Translucent Shadow Wings!
        const wingMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.55, side: THREE.DoubleSide });
        [-1, 1].forEach((s) => {
          const wing = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 0.65), wingMat);
          wing.position.set(s * 0.9, 2.0, -0.42);
          wing.rotation.y = s * 0.45;
          wing.rotation.z = s * 0.25;
          grp.add(wing);
        });
        // Razor Claws
        [-0.58, 0.58].forEach((cx) => {
          const claw = new THREE.Mesh(new THREE.ConeGeometry(0.12, 1.15, 4), glowCyan);
          claw.rotation.x = Math.PI / 2;
          claw.position.set(cx, 1.55, 0.75);
          grp.add(claw);
        });
        grp.add(thorax, antHead);
      }

      // Glowing Shadow Eyes
      [-0.14, 0.14].forEach((ex) => {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 6), glowCyan);
        eye.position.set(ex, 2.52, 0.36);
        grp.add(eye);
      });

      const sx = attacker.pos.x + Math.sin(attacker.yaw + sideOffset) * 4.2;
      const sz = attacker.pos.z + Math.cos(attacker.yaw + sideOffset) * 4.2;
      grp.position.set(sx, 0, sz);
      this.scene.add(grp);
      this.spawnBurst(grp.position.clone().add(new THREE.Vector3(0, 1.6, 0)), who === 'igris' ? '#dc2626' : '#38bdf8', 20);

      this.summons.push({
        mesh: grp,
        owner: attacker,
        target,
        speed: who === 'beru' ? 23 : 19,
        damage: who === 'beru' ? 88 : 98,
        hitCooldown: 0,
        hitsLeft: 4,
        life: 14,
        color: who === 'igris' ? '#dc2626' : '#38bdf8'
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
    this.spawnRingWave(attacker.pos.clone().add(new THREE.Vector3(0, 0.2, 0)), 0x7c3aed, 18, 0.85);
    const angles = [-0.7, 0, 0.7];
    angles.forEach((a, idx) => {
      const knight = new THREE.Group();
      const shadowBody = new THREE.Mesh(
        new THREE.CylinderGeometry(0.45, 0.72, 2.4, 8),
        new THREE.MeshBasicMaterial({ color: 0x110729, transparent: true, opacity: 0.92 })
      );
      shadowBody.position.y = 1.4;
      knight.add(shadowBody);

      const helm = new THREE.Mesh(
        new THREE.ConeGeometry(0.45, 1.0, 6),
        new THREE.MeshBasicMaterial({ color: idx === 1 ? 0x991b1b : 0x3b0764 })
      );
      helm.position.y = 3.0;
      knight.add(helm);

      // Glowing Shadow Soldier Eyes
      const eyeMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
      [-0.14, 0.14].forEach((ex) => {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 6), eyeMat);
        eye.position.set(ex, 2.65, 0.36);
        knight.add(eye);
      });

      // Shadow Greatsword
      const sword = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 2.4, 0.08),
        new THREE.MeshBasicMaterial({ color: 0xa855f7 })
      );
      sword.position.set(0.62, 1.8, 0.6);
      sword.rotation.x = 0.7;
      knight.add(sword);

      const spawnX = attacker.pos.x + Math.sin(attacker.yaw + a) * 4.5;
      const spawnZ = attacker.pos.z + Math.cos(attacker.yaw + a) * 4.5;
      knight.position.set(spawnX, 0, spawnZ);
      this.scene.add(knight);

      this.summons.push({
        mesh: knight,
        owner: attacker,
        target,
        speed: 17 + idx * 1.5,
        damage: totalDamage / 3,
        hitCooldown: 0,
        hitsLeft: 2,
        life: 8.5,
        color: '#a855f7'
      });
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

  // --- VFX HELPERS ---
  spawnRingWave(pos, colorHex, maxRadius, duration) {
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
      this.game.spawnDamagePopup(target.pos, '👑 ZASSHU!! PHẢN ĐÒN!', '#fde047');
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
    if (!isOneShot && (target.domainBuffTimer || 0) > 0) finalDmg *= 0.85;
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

    if (!blocked) {
      target.vel.add(knockbackVec);
      target.stunTimer = Math.max(target.stunTimer, stunSec);
      target.anim = target.hp <= 0 ? 'ko' : 'hit';
      target.animTimer = target.hp <= 0 ? 99 : Math.max(0.28, stunSec);
      this.spawnBurst(target.pos.clone().add(new THREE.Vector3(0, 2.0, 0)), isOneShot ? '#ef4444' : (isHeavy ? '#facc15' : '#ffffff'), isHeavy || isOneShot ? 22 : 10);
      if (isHeavy || isOneShot) this.game.addShake(isOneShot ? 0.9 : 0.38);
    } else {
      target.vel.addScaledVector(knockbackVec, 0.28);
    }

    attacker.hitCombo = (attacker.hitCombo || 0) + 1;
    attacker.hitComboReset = 2.6;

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

  // --- UPDATE PROJECTILES, SUMMONS & VFX ---
  update(dt) {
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

      if (hit || p.life <= 0 || p.mesh.position.y < -0.5) {
        if (p.giantExplosion) {
          this.spawnExplosionDome(p.mesh.position.clone(), p.color, p.giantExplosion);
        } else if (hit || p.explodeOnHit) {
          this.spawnBurst(p.mesh.position.clone(), p.color, 14);
        }
        this.disposeObj(p.mesh);
        this.projectiles.splice(i, 1);
      }
    }

    // Update summons (Shadow Army Knights / Mages / Healers & Naruto Shadow Clones)
    for (let i = this.summons.length - 1; i >= 0; i--) {
      const s = this.summons[i];
      s.life -= dt;
      s.hitCooldown = Math.max(0, s.hitCooldown - dt);

      if (s.role === 'healer' && s.owner && s.owner.hp > 0) {
        const toOwner = new THREE.Vector3().subVectors(s.owner.pos, s.mesh.position);
        toOwner.y = 0;
        const dist = toOwner.length();
        if (dist > 0.1) s.mesh.rotation.y = Math.atan2(toOwner.x, toOwner.z);
        if (dist > 3.6) {
          toOwner.normalize();
          s.mesh.position.addScaledVector(toOwner, s.speed * dt);
          s.mesh.position.y = Math.abs(Math.sin(s.life * 10)) * 0.28;
        } else if (s.hitCooldown <= 0) {
          s.hitCooldown = 1.1;
          s.hitsLeft -= 1;
          if (s.owner.hp < s.owner.maxHp) {
            const healAmt = 18;
            s.owner.hp = Math.min(s.owner.maxHp, s.owner.hp + healAmt);
            this.game.spawnDamagePopup(s.owner.pos.clone().add(new THREE.Vector3(0, 2.8, 0)), `+${healAmt} HP`, '#4ade80');
          }
          this.spawnBurst(s.owner.pos.clone().add(new THREE.Vector3(0, 1.8, 0)), '#4ade80', 6);
        }
      } else if (s.role === 'mage' && s.target && s.target.hp > 0) {
        const toT = new THREE.Vector3().subVectors(s.target.pos, s.mesh.position);
        toT.y = 0;
        const dist = toT.length();
        if (dist > 0.1) s.mesh.rotation.y = Math.atan2(toT.x, toT.z);
        if (dist > 15) {
          toT.normalize();
          s.mesh.position.addScaledVector(toT, s.speed * dt);
        } else if (dist < 8 && dist > 0.1) {
          toT.normalize();
          s.mesh.position.addScaledVector(toT, -s.speed * 0.45 * dt);
        }
        s.mesh.position.y = 0.25 + Math.sin(s.life * 6) * 0.18;
        if (s.hitCooldown <= 0) {
          s.hitCooldown = 1.65;
          s.hitsLeft -= 1;
          const orb = new THREE.Mesh(
            new THREE.SphereGeometry(0.32, 8, 8),
            new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
          );
          orb.position.copy(s.mesh.position).add(new THREE.Vector3(0, 2.1, 0));
          const aim = s.target.pos.clone().add(new THREE.Vector3(0, 1.8, 0)).sub(orb.position).normalize();
          this.scene.add(orb);
          this.projectiles.push({
            mesh: orb,
            owner: s.owner,
            target: s.target,
            vel: aim.multiplyScalar(28),
            damage: s.damage,
            radius: 0.7,
            life: 1.8,
            homing: 3.5,
            kbForce: 6,
            explodeOnHit: true,
            color: '#38bdf8'
          });
        }
      } else if (s.target && s.target.hp > 0) {
        const toT = new THREE.Vector3().subVectors(s.target.pos, s.mesh.position);
        toT.y = 0;
        const dist = toT.length();
        if (dist > 0.1) {
          s.mesh.rotation.y = Math.atan2(toT.x, toT.z);
        }
        if (dist > 2.4) {
          toT.normalize();
          s.mesh.position.addScaledVector(toT, s.speed * dt);
          s.mesh.position.y = Math.abs(Math.sin(s.life * 14)) * 0.35;
        } else if (s.hitCooldown <= 0) {
          s.hitCooldown = 0.85;
          s.hitsLeft -= 1;
          const kb = toT.normalize().multiplyScalar(11).setY(4);
          this.applyDamage(s.owner, s.target, s.damage, kb, 0.35, true);
          this.spawnBurst(s.mesh.position.clone().add(new THREE.Vector3(0, 1.8, 0)), s.color, 14);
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
