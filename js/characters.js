// ============================================================
// ANIME MULTIVERSE CLASH 3D — Canon Character Forms & Iconic 4-Skill Sets
// Goku (SSJ1-4) • Luffy (Gear 3/Boundman/Snakeman/Gear 5)
// Naruto (Sage/4-Tails/8-Tails/Kurama KCM2) • Gilgamesh • Sung Jin-Woo • Saber
// ============================================================
window.AnimeArena = window.AnimeArena || {};

window.AnimeArena.CHARACTERS = {
  // ==========================================================
  // 1. SON GOKU — DRAGON BALL (Base -> SSJ1 -> SSJ2 -> SSJ3 -> SSJ4)
  // ==========================================================
  goku: {
    id: 'goku',
    name: 'Son Goku',
    title: 'Chiến Binh Saiyan (SSJ1 → SSJ4 → ULTRA)',
    series: 'Dragon Ball',
    seriesTag: 'DRAGON BALL',
    themeColor: '#ff7b00',
    accentColor: '#00d4ff',
    glowColor: '#ffd700',
    stats: {
      maxHp: 1200,
      maxEnergy: 100,
      speed: 13.6,
      jumpForce: 15.6,
      baseDamage: 38,
      defense: 0.12
    },
    description: 'Nhấn [F] khi đủ 50 năng lượng để lên cấp: SSJ1 → SSJ2 → SSJ3 → SSJ4 (+10% sức mạnh & 4 chiêu biểu tượng riêng cho mỗi hình thái).',
    onlineModelHints: {
      githubRepo: 'fchapoulliep/dragondex3d',
      keywords: ['goku', 'son_goku', 'songoku'],
      sketchfabSearch: 'https://sketchfab.com/search?q=goku+glb&type=models&features=downloadable'
    },
    forms: [
      {
        level: 0,
        id: 'base',
        name: 'Goku Dạng Thường',
        badge: 'BASE',
        powerMult: 1.0,
        speedMult: 1.0,
        auraColor: '#38bdf8',
        skills: [
          { slot: 1, key: '1', id: 'kamehameha', name: 'Kamehameha (Tụ Khí)', shortName: 'Kamehameha', desc: 'Tụ cầu khí bên hông rồi bắn chùm Kamehameha cày khói mặt đất.', cooldown: 5.5, energyCost: 18, damage: 135, range: 44, type: 'kame_charged', color: '#00e5ff', icon: 'beam' },
          { slot: 2, key: '2', id: 'instant_transmission', name: 'Dịch Chuyển Tàn Ảnh', shortName: 'Dịch Chuyển', desc: 'Để lại tàn ảnh, biến ra sau lưng tung cước hất văng kèm khói bụi.', cooldown: 4.8, energyCost: 14, damage: 90, range: 38, type: 'teleport_strike', color: '#38bdf8', icon: 'teleport' },
          { slot: 3, key: '3', id: 'ki_palm_wave', name: 'Khí Công Chấn Động', shortName: 'Chấn Khí', desc: 'Đẩy sóng áp suất vô hình nổ tung đất đá & khói bụi trước mặt.', cooldown: 4.5, energyCost: 14, damage: 110, range: 22, type: 'angry_cone', color: '#7dd3fc', icon: 'wind' },
          { slot: 4, key: '4', id: 'kaioken_slam', name: 'Kaioken x4 Đập Đất', shortName: 'Kaioken x4', desc: 'Bộc khí đỏ lướt qua để lại 3 tàn ảnh rồi đập địch tạo hố nứt & đá văng!', cooldown: 7.0, energyCost: 22, damage: 150, range: 26, type: 'kaioken_slam', color: '#ef4444', icon: 'dragon' },
          { slot: 5, key: '5 / M1', id: 'basic_attack', name: 'Quy Phái Liên Quyền', shortName: 'Đánh (M1)', desc: 'Combo 4 đòn võ thuật (phím 5 / M1).', cooldown: 0.30, energyCost: 0, damage: 38, range: 4.8, type: 'melee', color: '#ff9500', icon: 'fist' },
          { slot: 6, key: '6', id: 'spirit_bomb_base', name: 'Spirit Bomb (Hút Khí Trời)', shortName: 'Genki Dama', desc: 'Giơ 2 tay hút ánh sáng từ khắp bầu trời thành Quả Cầu Genki nổ hố sâu!', cooldown: 14, energyCost: 40, damage: 245, range: 50, type: 'spirit_bomb_charge', color: '#38bdf8', icon: 'ultimate' }
        ]
      },
      {
        level: 1,
        id: 'ssj1',
        name: 'Super Saiyan 1 (SSJ1)',
        badge: 'SSJ 1 (+10%)',
        powerMult: 1.10,
        speedMult: 1.08,
        auraColor: '#fde047',
        skills: [
          { slot: 1, key: '1', id: 'super_kame_1', name: 'Super Kamehameha (Cháy Đất)', shortName: 'Super Kame', desc: 'Kamehameha cường hóa quét rực lửa, khói và mảnh đá bay dọc mặt đất!', cooldown: 5.5, energyCost: 20, damage: 158, range: 48, type: 'kame_charged', color: '#38bdf8', icon: 'beam' },
          { slot: 2, key: '2', id: 'instant_kame', name: 'Instant Kamehameha', shortName: 'D.Chuyển Kame', desc: 'Tụ khí rồi tốc biến ngay sát mặt địch bắn nổ khói mù không kịp trở tay!', cooldown: 6.2, energyCost: 22, damage: 170, range: 44, type: 'instant_kamehameha', color: '#00e5ff', icon: 'teleport' },
          { slot: 3, key: '3', id: 'angry_kame', name: 'Angry Kamehameha (Một Tay)', shortName: 'Angry Kame', desc: 'Đòn 1 tay kinh điển trên hành tinh Namek — quét sóng nón vàng khổng lồ!', cooldown: 5.8, energyCost: 20, damage: 165, range: 36, type: 'angry_cone', color: '#fde047', icon: 'wind' },
          { slot: 4, key: '4', id: 'ssj1_nova', name: 'Phẫn Nộ Bộc Khí (Golden Nova)', shortName: 'Bộc Khí Vàng', desc: 'Gồng bùng trụ lửa vàng hất tung đá tảng & sóng khói đẩy bay đối thủ!', cooldown: 7.2, energyCost: 24, damage: 175, range: 24, type: 'golden_nova', color: '#facc15', icon: 'domain' },
          { slot: 5, key: '5 / M1', id: 'basic_attack', name: 'Siêu Saiyan Liên Quyền', shortName: 'Đánh (M1)', desc: 'Combo võ thuật SSJ1 tốc độ cao.', cooldown: 0.28, energyCost: 0, damage: 38, range: 4.9, type: 'melee', color: '#fde047', icon: 'fist' },
          { slot: 6, key: '6', id: 'ssj1_spirit_bomb', name: 'Super Spirit Bomb (Siêu Genki)', shortName: 'Siêu Genki', desc: 'Hút năng lượng trời đất rồi đẩy Quả Cầu Genki vàng xanh nổ chấn động!', cooldown: 14, energyCost: 42, damage: 270, range: 52, type: 'spirit_bomb_charge', color: '#fde047', icon: 'ultimate' }
        ]
      },
      {
        level: 2,
        id: 'ssj2',
        name: 'Super Saiyan 2 (SSJ2)',
        badge: 'SSJ 2 (+21%)',
        powerMult: 1.21,
        speedMult: 1.16,
        auraColor: '#60a5fa',
        skills: [
          { slot: 1, key: '1', id: 'ssj2_sky_thunder', name: 'Lôi Phạt Thiên Giáng', shortName: 'Thiên Lôi', desc: 'Gọi 3 cột sét khổng lồ từ bầu trời giáng xuống vị trí địch nổ khói & hố cháy!', cooldown: 5.2, energyCost: 20, damage: 175, range: 48, type: 'sky_lightning_strike', color: '#60a5fa', icon: 'teleport' },
          { slot: 2, key: '2', id: 'meteor_combo', name: 'Meteor Combination (Tàn Ảnh 5 Hướng)', shortName: 'Meteor Combo', desc: 'Tốc biến đánh vòng quanh địch từ 4 hướng để lại tàn ảnh rồi chưởng đập đất!', cooldown: 5.8, energyCost: 20, damage: 185, range: 34, type: 'vanish_blitz', color: '#fde047', icon: 'fist' },
          { slot: 3, key: '3', id: 'spiral_energy_wave', name: 'Energy Wave (Sóng Khí Xoắn Kép)', shortName: 'Sóng Xoắn', desc: 'Bắn 2 dải năng lượng vàng xanh xoắn ốc quấn vào nhau phát nổ sấm sét!', cooldown: 4.6, energyCost: 16, damage: 155, range: 46, type: 'helix_waves', color: '#38bdf8', icon: 'wind' },
          { slot: 4, key: '4', id: 'double_sunday', name: 'Double Sunday (Gọng Kìm Sét)', shortName: 'Gọng Kìm Sét', desc: 'Phóng 2 chùm cầu sét uốn vòng từ hai cánh kẹp chặt khóa góc né đối thủ!', cooldown: 4.8, energyCost: 18, damage: 30, count: 8, range: 46, type: 'flank_barrage', color: '#60a5fa', icon: 'barrage' },
          { slot: 5, key: '5 / M1', id: 'basic_attack', name: 'Lôi Điện Liên Kích', shortName: 'Đánh (M1)', desc: 'Combo đòn kèm tia sét sinh học SSJ2.', cooldown: 0.26, energyCost: 0, damage: 38, range: 5.0, type: 'melee', color: '#60a5fa', icon: 'fist' },
          { slot: 6, key: '6', id: 'ssj2_kame_thunder', name: 'Super Kamehameha Lôi Bạo', shortName: 'Lôi Kame', desc: 'Kamehameha nạp siêu tốc bọc bão sét & rung chấn mặt đất dữ dội!', cooldown: 14, energyCost: 42, damage: 295, range: 56, type: 'kame_charged', color: '#60a5fa', icon: 'ultimate' }
        ]
      },
      {
        level: 3,
        id: 'ssj3',
        name: 'Super Saiyan 3 (SSJ3)',
        badge: 'SSJ 3 (+33%)',
        powerMult: 1.33,
        speedMult: 1.22,
        auraColor: '#fbbf24',
        skills: [
          { slot: 1, key: '1', id: 'dragon_fist_3', name: 'Dragon Fist — Rồng Thần 3D!', shortName: 'Long Quyền', desc: 'Triệu hồi Rồng Thần Shenron 3D vàng uốn lượn lao xuyên & cuộn nổ mục tiêu!', cooldown: 6.5, energyCost: 24, damage: 215, range: 42, type: 'shenron_dragon_3d', color: '#facc15', icon: 'dragon' },
          { slot: 2, key: '2', id: 'true_kame', name: 'True Kamehameha (Địa Chấn)', shortName: 'True Kame', desc: 'Chùm sáng vàng trắng siêu đại kèm đất rung, đá văng & bão sét!', cooldown: 6.2, energyCost: 24, damage: 210, range: 58, type: 'kame_charged', color: '#fbbf24', icon: 'beam' },
          { slot: 3, key: '3', id: 'twin_dragon', name: 'Super Dragon Twin Fists (Song Long)', shortName: 'Song Long', desc: 'Phóng 2 con rồng vàng xoắn từ hai cánh kẹp cắn vào đối thủ phát nổ!', cooldown: 5.8, energyCost: 22, damage: 195, range: 46, type: 'twin_dragons', color: '#f59e0b', icon: 'dragon' },
          { slot: 4, key: '4', id: 'rapid_assault', name: 'Rapid Movement Assault (5 Tàn Ảnh)', shortName: 'Siêu Tàn Ảnh', desc: 'Tốc độ cực đại đánh áp đảo từ 5 góc kèm sóng nổ âm thanh & khói bụi!', cooldown: 5.2, energyCost: 18, damage: 190, range: 38, type: 'vanish_blitz', color: '#fbbf24', icon: 'teleport' },
          { slot: 5, key: '5 / M1', id: 'basic_attack', name: 'Thần Quyền SSJ3', shortName: 'Đánh (M1)', desc: 'Combo đấm đá uy lực làm rung chuyển mặt đất.', cooldown: 0.25, energyCost: 0, damage: 38, range: 5.1, type: 'melee', color: '#fbbf24', icon: 'fist' },
          { slot: 6, key: '6', id: 'ssj3_scream', name: 'Tiếng Hét Xé Không Gian (SSJ3)', shortName: 'Xé Không Gian', desc: 'Gầm rung chuyển địa cầu, gọi sét trời + 3 vòng sóng chấn động & đá bay khắp sàn!', cooldown: 14, energyCost: 44, damage: 315, range: 40, type: 'dimension_scream', color: '#fbbf24', icon: 'ultimate' }
        ]
      },
      {
        level: 4,
        id: 'ssj4',
        name: 'Super Saiyan 4 (SSJ4)',
        badge: 'SSJ 4 (+46%)',
        powerMult: 1.46,
        speedMult: 1.28,
        auraColor: '#ef4444',
        skills: [
          { slot: 1, key: '1', id: 'kame_10x', name: '10x Kamehameha (Thập Bội Đỏ)', shortName: '10x Kame', desc: 'Hợp 2 cầu khí đỏ rồi bắn Thập Bội Kamehameha kèm sét đen đỏ & đất cháy!', cooldown: 5.8, energyCost: 22, damage: 225, range: 60, type: 'kame_charged', color: '#ef4444', icon: 'beam' },
          { slot: 2, key: '2', id: 'dragon_fist_4', name: 'Xích Long Quyền (SSJ4 Shenron 3D!)', shortName: 'Xích Long', desc: 'Rồng Thần Đỏ Vàng 3D khổng lồ xuyên thủng mục tiêu nổ cột lửa ngút trời!', cooldown: 6.5, energyCost: 24, damage: 235, range: 46, type: 'shenron_dragon_3d', color: '#dc2626', icon: 'dragon' },
          { slot: 3, key: '3', id: 'it_10x_kame', name: 'Instant Transmission 10x Kamehameha', shortName: 'D.Chuyển 10x', desc: 'Chớp đỏ biến ngay sát mặt địch nổ Thập Bội Kamehameha tạo hố sụt & đá văng!', cooldown: 7.0, energyCost: 26, damage: 240, range: 50, type: 'instant_kamehameha', color: '#ef4444', icon: 'teleport' },
          { slot: 4, key: '4', id: 'wild_punch', name: 'Blinding Wolf Fang (Dã Thú Liên Kích)', shortName: 'Wild Rampage', desc: 'Lao vào tung 5 đòn cào đấm đỏ rực tàn ảnh rồi đập vỡ mặt đất!', cooldown: 5.0, energyCost: 18, damage: 205, range: 32, type: 'vanish_blitz', color: '#f97316', icon: 'fist' },
          { slot: 5, key: '5 / M1', id: 'basic_attack', name: 'Bản Năng SSJ4', shortName: 'Đánh (M1)', desc: 'Combo dã thú SSJ4 cực nhanh và nặng.', cooldown: 0.24, energyCost: 0, damage: 38, range: 5.2, type: 'melee', color: '#ef4444', icon: 'fist' },
          { slot: 6, key: '6', id: 'kame_100x', name: 'CHUNG CỰC 100x BIG BANG KAMEHAMEHA!', shortName: '100x Big Bang', desc: 'Tối thượng huyết quang + bão sét trời + nổ địa chấn càn quét cả đấu trường!', cooldown: 14, energyCost: 44, damage: 350, range: 64, type: 'dimension_scream', color: '#ef4444', icon: 'ultimate' }
        ]
      },
      {
        level: 5,
        id: 'ultra',
        name: 'Ultra Goku (Bản Năng Vô Cực)',
        badge: 'ULTRA (+30% | NÉ 50%)',
        powerMult: 1.90,
        speedMult: 1.42,
        dodgeChance: 0.50,
        hpDrainPercent: 0.02,
        auraColor: '#e0f2fe',
        skills: [
          { slot: 1, key: '1', id: 'ui_unseen_strikes', name: 'Thần Kích Vô Thanh', shortName: 'Vô Thanh Kích', desc: 'Đấm vào hư không tạo 8 luồng sóng khí bạc vô hình chém liên hoàn từ xa!', cooldown: 4.0, energyCost: 16, damage: 28, count: 8, range: 48, type: 'ui_unseen_strikes', color: '#e0f2fe', icon: 'slash' },
          { slot: 2, key: '2', id: 'ui_instinct_blitz', name: 'Tự Chủ Phản Kích (6 Tàn Ảnh Bạc)', shortName: 'Vô Cực Tàn Ảnh', desc: 'Lướt 6 tàn ảnh ánh bạc siêu thanh đánh tứ phía rồi tung cú đấm bùng nổ!', cooldown: 5.0, energyCost: 20, damage: 215, range: 42, type: 'vanish_blitz', color: '#bae6fd', icon: 'teleport' },
          { slot: 3, key: '3', id: 'ui_surfing_kame', name: 'Lướt Sóng Kamehameha', shortName: 'Lướt Kame', desc: 'Tích cầu khí bạc xanh lướt sát mặt địch bắn nổ Kamehameha Bản Năng Vô Cực!', cooldown: 6.0, energyCost: 24, damage: 240, range: 52, type: 'instant_kamehameha', color: '#38bdf8', icon: 'beam' },
          { slot: 4, key: '4', id: 'ui_galaxy_impact', name: 'Áp Lực Hư Không (Galaxy Impact)', shortName: 'Hư Không', desc: 'Giải phóng vòng xoáy ngân hà bạc-xanh kéo đá bay, giáng sét bạc & thổi bay địch!', cooldown: 7.2, energyCost: 26, damage: 230, range: 36, type: 'ui_galaxy_impact', color: '#7dd3fc', icon: 'gravity' },
          { slot: 5, key: '5 / M1', id: 'basic_attack', name: 'Bản Năng Liên Hoàn', shortName: 'Đánh (M1)', desc: 'Chuỗi đòn Thần Tốc độ cao nhất game (0.2s).', cooldown: 0.20, energyCost: 0, damage: 42, range: 5.4, type: 'melee', color: '#e0f2fe', icon: 'fist' },
          { slot: 6, key: '6', id: 'ui_supreme_kame', name: 'SUPREME KAMEHAMEHA — BẢN NĂNG VÔ CỰC!', shortName: 'Supreme Kame', desc: 'Chùm tia ánh bạc-xanh vũ trụ hủy diệt kèm sét bạc & địa chấn cực đại!', cooldown: 13.5, energyCost: 44, damage: 345, range: 66, type: 'ui_supreme_kame', color: '#e0f2fe', icon: 'ultimate' }
        ]
      }
    ]
  },

  // ==========================================================
  // 2. MONKEY D. LUFFY — ONE PIECE (Base -> Gear 3 -> Boundman -> Snakeman -> Gear 5)
  // ==========================================================
  luffy: {
    id: 'luffy',
    name: 'Monkey D. Luffy',
    title: 'Mũ Rơm (Gear 3 → Boundman → Snakeman → Gear 5)',
    series: 'One Piece',
    seriesTag: 'ONE PIECE',
    themeColor: '#ef4444',
    accentColor: '#facc15',
    glowColor: '#f8fafc',
    stats: {
      maxHp: 1220,
      maxEnergy: 100,
      speed: 14.0,
      jumpForce: 16.0,
      baseDamage: 38,
      defense: 0.13
    },
    description: 'Nhấn [F] khi đủ 50 năng lượng để tiến hóa: Gear 3 → Gear 4 Boundman → Gear 4 Snakeman → Gear 5 Nika (+10% sức mạnh & 4 chiêu chuẩn nguyên tác mỗi Gear!).',
    onlineModelHints: {
      githubRepo: null,
      keywords: ['luffy', 'monkey_d_luffy'],
      sketchfabSearch: 'https://sketchfab.com/search?q=luffy+one+piece+glb&type=models&features=downloadable'
    },
    forms: [
      {
        level: 0,
        id: 'base',
        name: 'Luffy Mũ Rơm',
        badge: 'BASE',
        powerMult: 1.0,
        speedMult: 1.0,
        auraColor: '#ef4444',
        skills: [
          { slot: 1, key: '1', id: 'gomu_pistol', name: 'Gomu Gomu no Pistol', shortName: 'Pistol', desc: 'Duỗi dài cánh tay cao su 3D đấm văng đối thủ kèm khói bụi!', cooldown: 4.0, energyCost: 14, damage: 120, range: 32, type: 'luffy_stretch_fist', color: '#ef4444', icon: 'fist' },
          { slot: 2, key: '2', id: 'soru', name: 'Gear 2: Soru', shortName: 'Soru', desc: 'Bốc hơi nước đỏ tốc biến sau lưng tung cước cao su.', cooldown: 4.5, energyCost: 14, damage: 95, range: 36, type: 'teleport_strike', color: '#f97316', icon: 'teleport' },
          { slot: 3, key: '3', id: 'gomu_gatling', name: 'Gomu Gomu no Jet Gatling', shortName: 'Jet Gatling', desc: 'Duỗi hàng chục cánh tay cao su 3D đấm liên hoàn như súng máy!', cooldown: 4.6, energyCost: 16, damage: 22, count: 12, range: 32, type: 'luffy_gatling_arms', color: '#fb923c', icon: 'fist' },
          { slot: 4, key: '4', id: 'gomu_bazooka', name: 'Gomu Gomu no Bazooka', shortName: 'Bazooka', desc: 'Duỗi cả hai tay song chưởng đẩy văng đối thủ cực xa!', cooldown: 6.0, energyCost: 20, damage: 145, range: 30, type: 'luffy_twin_palms', color: '#ef4444', icon: 'fist' },
          { slot: 5, key: '5 / M1', id: 'basic_attack', name: 'Cao Su Liên Quyền', shortName: 'Đánh (M1)', desc: 'Combo 4 đòn cao su linh hoạt.', cooldown: 0.29, energyCost: 0, damage: 38, range: 4.9, type: 'melee', color: '#ef4444', icon: 'fist' },
          { slot: 6, key: '6', id: 'red_hawk', name: 'Gomu Gomu no Red Hawk', shortName: 'Red Hawk', desc: 'Duỗi tay bọc Haki bốc lửa đấm xuyên đối thủ phát nổ rực trời!', cooldown: 13, energyCost: 38, damage: 235, range: 38, type: 'luffy_red_hawk', color: '#f97316', icon: 'ultimate' }
        ]
      },
      {
        level: 1,
        id: 'gear3',
        name: 'Gear 3 (Bone Balloon)',
        badge: 'GEAR 3 (+10%)',
        powerMult: 1.10,
        speedMult: 0.98,
        auraColor: '#475569',
        skills: [
          { slot: 1, key: '1', id: 'gigant_pistol', name: 'Gomu Gomu no Gigant Pistol', shortName: 'Gigant Pistol', desc: 'Thổi phồng & duỗi cánh tay khổng lồ 3D đấm nát chiến hạm!', cooldown: 4.8, energyCost: 18, damage: 165, range: 36, type: 'luffy_stretch_fist', color: '#f97316', icon: 'fist' },
          { slot: 2, key: '2', id: 'elephant_gun', name: 'Gomu Gomu no Elephant Gun', shortName: 'Elephant Gun', desc: 'Nắm đấm khổng lồ bọc Haki đen bóng từ trời giáng xuống nổ hố sâu!', cooldown: 5.6, energyCost: 20, damage: 185, range: 34, type: 'luffy_giant_slam', color: '#334155', icon: 'fist' },
          { slot: 3, key: '3', id: 'elephant_gatling', name: 'Gomu Gomu no Elephant Gatling', shortName: 'E. Gatling', desc: 'Duỗi 10 cánh tay khổng lồ bọc Haki đấm liên hoàn như bão táp!', cooldown: 5.2, energyCost: 18, damage: 28, count: 10, range: 36, type: 'luffy_gatling_arms', color: '#64748b', icon: 'fist' },
          { slot: 4, key: '4', id: 'grizzly_magnum', name: 'Gomu Gomu no Grizzly Magnum', shortName: 'Grizzly Magnum', desc: 'Duỗi đồng thời hai cánh tay khổng lồ bọc Haki đánh bay địch!', cooldown: 6.4, energyCost: 22, damage: 190, range: 36, type: 'luffy_twin_palms', color: '#475569', icon: 'fist' },
          { slot: 5, key: '5 / M1', id: 'basic_attack', name: 'Khổng Lồ Thiết Quyền', shortName: 'Đánh (M1)', desc: 'Đòn đánh nặng Haki tầm xa hơn.', cooldown: 0.33, energyCost: 0, damage: 42, range: 5.5, type: 'melee', color: '#64748b', icon: 'fist' },
          { slot: 6, key: '6', id: 'red_roc', name: 'Gomu Gomu no Red Roc', shortName: 'Red Roc', desc: 'Cú đấm khổng lồ bốc lửa Haki duỗi dài đập nổ cả đấu trường!', cooldown: 14, energyCost: 40, damage: 270, range: 44, type: 'luffy_red_hawk', color: '#f97316', icon: 'ultimate' }
        ]
      },
      {
        level: 2,
        id: 'gear4',
        name: 'Gear 4 — Boundman',
        badge: 'BOUNDMAN (+21%)',
        powerMult: 1.21,
        speedMult: 1.16,
        auraColor: '#dc2626',
        skills: [
          { slot: 1, key: '1', id: 'kong_gun', name: 'Gomu Gomu no Kong Gun', shortName: 'Kong Gun', desc: 'Thu tay nén lò xo Haki rồi bắn nắm đấm đại bác thổi bay địch!', cooldown: 4.6, energyCost: 18, damage: 185, range: 36, type: 'luffy_stretch_fist', color: '#dc2626', icon: 'fist' },
          { slot: 2, key: '2', id: 'rhino_schneider', name: 'Gomu Gomu no Rhino Schneider', shortName: 'Rhino Kick', desc: 'Nén hai chân cao su quét cú song phi cực mạnh vào đối thủ!', cooldown: 5.0, energyCost: 18, damage: 175, range: 34, type: 'luffy_leg_whip', color: '#ef4444', icon: 'slash' },
          { slot: 3, key: '3', id: 'culverin', name: 'Gomu Gomu no Culverin', shortName: 'Culverin', desc: 'Duỗi tay bẻ góc 90° giữa không trung đuổi đánh mục tiêu!', cooldown: 4.5, energyCost: 16, damage: 165, count: 2, range: 46, type: 'luffy_bending_culverin', color: '#dc2626', icon: 'slash' },
          { slot: 4, key: '4', id: 'king_kong_gun', name: 'Gomu Gomu no King Kong Gun', shortName: 'King Kong Gun', desc: 'Thổi phồng nắm đấm siêu khổng lồ Gear 4 giáng từ trời đập nát mặt đất!', cooldown: 8.2, energyCost: 28, damage: 250, range: 46, type: 'luffy_giant_slam', color: '#b91c1c', icon: 'ultimate' },
          { slot: 5, key: '5 / M1', id: 'basic_attack', name: 'Boundman Đàn Hồi', shortName: 'Đánh (M1)', desc: 'Combo đàn hồi Haki đỏ đen uy lực lớn.', cooldown: 0.28, energyCost: 0, damage: 40, range: 5.4, type: 'melee', color: '#dc2626', icon: 'fist' },
          { slot: 6, key: '6', id: 'leo_bazooka_ult', name: 'Gomu Gomu no Kong Organ!', shortName: 'Kong Organ', desc: 'Duỗi bão 12 cánh tay Haki khổng lồ liên hoàn nghiền nát mục tiêu!', cooldown: 13.5, energyCost: 42, damage: 34, count: 12, range: 40, type: 'luffy_gatling_arms', color: '#dc2626', icon: 'ultimate' }
        ]
      },
      {
        level: 3,
        id: 'snakeman',
        name: 'Gear 4 — Snakeman',
        badge: 'SNAKEMAN (+33%)',
        powerMult: 1.33,
        speedMult: 1.34,
        auraColor: '#a855f7',
        skills: [
          { slot: 1, key: '1', id: 'jet_culverin', name: 'Gomu Gomu no Jet Culverin', shortName: 'Jet Culverin', desc: 'Cánh tay Haki duỗi siêu tốc bẻ góc 90° lao thẳng vào địch!', cooldown: 3.8, energyCost: 16, damage: 165, count: 1, range: 48, type: 'luffy_bending_culverin', color: '#e11d48', icon: 'slash' },
          { slot: 2, key: '2', id: 'black_mamba', name: 'Gomu Gomu no Black Mamba', shortName: 'Black Mamba', desc: '6 cánh tay Haki bẻ góc liên hoàn từ mọi phía khóa đường né!', cooldown: 4.8, energyCost: 18, damage: 42, count: 6, range: 48, type: 'luffy_bending_culverin', color: '#e11d48', icon: 'slash' },
          { slot: 3, key: '3', id: 'king_cobra', name: 'Gomu Gomu no King Cobra', shortName: 'King Cobra', desc: 'Kéo dài uốn lượn cánh tay nhiều vòng tích tốc độ tung đấm chí mạng!', cooldown: 6.2, energyCost: 22, damage: 225, count: 1, range: 52, type: 'luffy_bending_culverin', color: '#e11d48', icon: 'dragon' },
          { slot: 4, key: '4', id: 'hydra', name: 'Gomu Gomu no Hydra', shortName: 'Hydra', desc: 'Haki Bá Vương rẽ nhánh 8 cánh tay uốn lượn như rắn nhiều đầu!', cooldown: 6.0, energyCost: 24, damage: 36, count: 8, range: 48, type: 'luffy_bending_culverin', color: '#a855f7', icon: 'slash' },
          { slot: 5, key: '5 / M1', id: 'basic_attack', name: 'Xà Vương Liên Đả', shortName: 'Đánh (M1)', desc: 'Chuỗi đòn siêu tốc của Snakeman.', cooldown: 0.22, energyCost: 0, damage: 38, range: 5.3, type: 'melee', color: '#c084fc', icon: 'fist' },
          { slot: 6, key: '6', id: 'cobra_overdrive', name: 'SIÊU KING COBRA BÁ VƯƠNG!', shortName: 'Cobra Cực Đại', desc: 'Cánh tay Hổ Mang Chúa cuộn xoắn tốc độ tối đa đập vỡ mặt đất!', cooldown: 13.5, energyCost: 42, damage: 315, count: 1, range: 56, type: 'luffy_bending_culverin', color: '#e11d48', icon: 'ultimate' }
        ]
      },
      {
        level: 4,
        id: 'gear5',
        name: 'Gear 5 — Thần Mặt Trời Nika',
        badge: 'GEAR 5 (+46%)',
        powerMult: 1.46,
        speedMult: 1.36,
        auraColor: '#ffffff',
        skills: [
          { slot: 1, key: '1', id: 'bajrang_gun', name: 'Gomu Gomu no Bajrang Gun', shortName: 'Bajrang Gun', desc: 'Nắm đấm cỡ hòn đảo bọc Haki Bá Vương sét đỏ giáng từ bầu trời!', cooldown: 8.5, energyCost: 28, damage: 270, range: 54, type: 'luffy_bajrang_gun', color: '#fef08a', icon: 'ultimate' },
          { slot: 2, key: '2', id: 'dawn_rocket', name: 'Gomu Gomu no Dawn Rocket', shortName: 'Dawn Rocket', desc: 'Kéo giãn cơ thể như dây ná bắn bản thân xuyên qua đối thủ tốc độ ánh sáng!', cooldown: 4.8, energyCost: 18, damage: 205, range: 38, type: 'vanish_blitz', color: '#ffffff', icon: 'teleport' },
          { slot: 3, key: '3', id: 'dawn_whip', name: 'Gomu Gomu no Dawn Whip', shortName: 'Dawn Whip', desc: 'Kéo dài chân trắng khổng lồ quất ngang quét bay đối thủ!', cooldown: 4.5, energyCost: 16, damage: 195, range: 38, type: 'luffy_leg_whip', color: '#f8fafc', icon: 'slash' },
          { slot: 4, key: '4', id: 'kaminari', name: 'Gomu Gomu no Kaminari (Bắt Sét)', shortName: 'Bắt Sét', desc: 'Tay không tóm tia sét trên bầu trời ném thẳng vào kẻ thù!', cooldown: 5.5, energyCost: 22, damage: 225, range: 58, type: 'luffy_kaminari', color: '#fde047', icon: 'beam' },
          { slot: 5, key: '5 / M1', id: 'basic_attack', name: 'Nika Hoạt Hình Liên Đả', shortName: 'Đánh (M1)', desc: 'Combo Thần Mặt Trời tự do uy lực cực đại.', cooldown: 0.24, energyCost: 0, damage: 40, range: 5.4, type: 'melee', color: '#ffffff', icon: 'fist' },
          { slot: 6, key: '6', id: 'nika_finale', name: 'Gomu Gomu no Dawn Gatling Khổng Lồ!', shortName: 'Dawn Gatling', desc: 'Bão 14 cánh tay trắng Thần Mặt Trời duỗi dài oanh tạc toàn sân!', cooldown: 13.5, energyCost: 44, damage: 34, count: 14, range: 44, type: 'luffy_gatling_arms', color: '#ffffff', icon: 'ultimate' }
        ]
      }
    ]
  },

  // ==========================================================
  // 3. UZUMAKI NARUTO — (Base -> Tiên Nhân -> 4 Đuôi -> 8 Đuôi -> Cửu Vĩ KCM2)
  // ==========================================================
  naruto: {
    id: 'naruto',
    name: 'Uzumaki Naruto',
    title: 'Tiên Nhân → 4 Đuôi → 8 Đuôi → Cửu Vĩ KCM2',
    series: 'Naruto Shippuden',
    seriesTag: 'NARUTO',
    themeColor: '#f97316',
    accentColor: '#38bdf8',
    glowColor: '#fb923c',
    stats: {
      maxHp: 1180,
      maxEnergy: 100,
      speed: 14.2,
      jumpForce: 16.0,
      baseDamage: 37,
      defense: 0.11
    },
    description: 'Nhấn [F] khi đủ 50 năng lượng để tiến hóa: Tiên Nhân Thuật → Vĩ Thú 4 Đuôi → Vĩ Thú 8 Đuôi → Cửu Vĩ Hoàn Chỉnh KCM2 (+10% sức mạnh & 4 chiêu chuẩn nguyên tác mỗi cấp!).',
    onlineModelHints: {
      githubRepo: 'fchapoulliep/narutodex3d',
      keywords: ['naruto', 'uzumaki'],
      sketchfabSearch: 'https://sketchfab.com/search?q=naruto+uzumaki+glb&type=models&features=downloadable'
    },
    forms: [
      {
        level: 0,
        id: 'base',
        name: 'Naruto Shippuden',
        badge: 'BASE',
        powerMult: 1.0,
        speedMult: 1.0,
        auraColor: '#38bdf8',
        skills: [
          { slot: 1, key: '1', id: 'rasengan', name: 'Rasengan', shortName: 'Rasengan', desc: 'Cầu Chakra xoáy lao thẳng hất văng đối thủ.', cooldown: 5.0, energyCost: 18, damage: 130, range: 22, type: 'rasengan_dash', color: '#38bdf8', icon: 'orb' },
          { slot: 2, key: '2', id: 'shadow_clones', name: 'Ảnh Phân Thân Chi Thuật', shortName: 'Phân Thân', desc: 'Gọi 2 Ảnh Phân Thân tấn công gọng kìm.', cooldown: 6.2, energyCost: 20, damage: 120, range: 34, type: 'summon_clones', color: '#fb923c', icon: 'clones' },
          { slot: 3, key: '3', id: 'kunai_barrage', name: 'Kunai Bùa Nổ', shortName: 'Kunai Nổ', desc: 'Phóng 5 thanh Kunai bùa nổ hình quạt.', cooldown: 4.4, energyCost: 14, damage: 28, count: 5, range: 36, type: 'kunai_fan', color: '#ef4444', icon: 'barrage' },
          { slot: 4, key: '4', id: 'wind_rasen', name: 'Phong Độn: Rasengan', shortName: 'Phong Cầu', desc: 'Sóng gió Chakra cắt xé phía trước.', cooldown: 6.5, energyCost: 20, damage: 145, range: 34, type: 'wind_wave', color: '#67e8f9', icon: 'wind' },
          { slot: 5, key: '5 / M1', id: 'basic_attack', name: 'Thể Thuật Konoha', shortName: 'Đánh (M1)', desc: 'Combo 4 đòn Thể Thuật + Kunai.', cooldown: 0.30, energyCost: 0, damage: 37, range: 4.8, type: 'melee', color: '#fb923c', icon: 'fist' },
          { slot: 6, key: '6', id: 'odama_base', name: 'Đại Ngọc Rasengan', shortName: 'Đại Rasengan', desc: 'Quả cầu Rasengan khổng lồ nổ tung diện rộng.', cooldown: 13.5, energyCost: 40, damage: 225, range: 42, type: 'ultimate_spirit_bomb', color: '#38bdf8', icon: 'ultimate' }
        ]
      },
      {
        level: 1,
        id: 'sage',
        name: 'Tiên Nhân Thuật (Sage Mode)',
        badge: 'TIÊN NHÂN (+10%)',
        powerMult: 1.10,
        speedMult: 1.12,
        auraColor: '#fb923c',
        skills: [
          { slot: 1, key: '1', id: 'sage_rasenshuriken', name: 'Fūton: Rasenshuriken (Ném được)', shortName: 'Rasenshuriken', desc: 'Ném phi tiêu gió bay xa nổ thành cơn lốc châm kim cắt đứt Chakra!', cooldown: 6.5, energyCost: 22, damage: 175, range: 48, type: 'rasenshuriken', color: '#67e8f9', icon: 'wind' },
          { slot: 2, key: '2', id: 'odama_rasengan', name: 'Senpō: Ōdama Rasengan', shortName: 'Đại Ngọc Cầu', desc: 'Đại Ngọc Loát Toàn Hoàn cường hóa bằng năng lượng tự nhiên!', cooldown: 5.2, energyCost: 18, damage: 160, range: 26, type: 'rasengan_dash', color: '#38bdf8', icon: 'orb' },
          { slot: 3, key: '3', id: 'kawazu_kumite', name: 'Kawazu Kumite (Ếch Quyền)', shortName: 'Ếch Quyền', desc: 'Luồng khí tự nhiên vô hình đánh trúng và hất văng đối thủ dù ở tầm trung!', cooldown: 4.5, energyCost: 15, damage: 145, range: 26, type: 'wind_wave', color: '#fb923c', icon: 'fist' },
          { slot: 4, key: '4', id: 'cho_odama_tarengan', name: 'Chō Ōdama Rasengan Tarengan', shortName: 'Loạt Đại Cầu', desc: 'Phân thân cầm Đại Ngọc Rasengan ồ ạt đánh xuống cùng lúc!', cooldown: 7.5, energyCost: 24, damage: 210, range: 40, type: 'summon_clones', color: '#38bdf8', icon: 'clones' },
          { slot: 5, key: '5 / M1', id: 'basic_attack', name: 'Tiên Nhân Thể Thuật', shortName: 'Đánh (M1)', desc: 'Thể thuật Tiên Nhân tốc độ và tầm đánh mở rộng.', cooldown: 0.28, energyCost: 0, damage: 39, range: 5.3, type: 'melee', color: '#fb923c', icon: 'fist' },
          { slot: 6, key: '6', id: 'sage_mega_shuriken', name: 'Tiên Pháp: Siêu Rasenshuriken', shortName: 'Siêu Shuriken', desc: 'Phi tiêu gió Tiên Nhân khổng lồ càn quét toàn bộ chiến trường.', cooldown: 14, energyCost: 40, damage: 260, range: 52, type: 'rasenshuriken', color: '#67e8f9', icon: 'ultimate' }
        ]
      },
      {
        level: 2,
        id: 'tails4',
        name: 'Vĩ Thú 4 Đuôi (Version 2)',
        badge: '4 ĐUÔI (+21%)',
        powerMult: 1.21,
        speedMult: 1.18,
        auraColor: '#b91c1c',
        skills: [
          { slot: 1, key: '1', id: 'mini_bijuudama_beam', name: 'Bijūdama (Bom Vĩ Thú thu nhỏ)', shortName: 'Bom Vĩ Thú', desc: 'Nuốt cầu Chakra đen đặc rồi bắn chùm tia hủy diệt đỏ đen!', cooldown: 6.0, energyCost: 22, damage: 185, range: 52, type: 'beam', color: '#991b1b', icon: 'beam' },
          { slot: 2, key: '2', id: 'chakra_shockwave', name: 'Chakra Shockwave (Tiếng Gầm)', shortName: 'Tiếng Gầm', desc: 'Gầm lớn phát sóng xung kích xé toạc mặt đất và hất văng mọi thứ!', cooldown: 5.2, energyCost: 18, damage: 160, range: 28, type: 'domain_aoe', color: '#dc2626', icon: 'wind' },
          { slot: 3, key: '3', id: 'chakra_arms', name: 'Elongated Chakra Arms', shortName: 'Tay Chakra', desc: 'Kéo giãn cánh tay Chakra xuyên đất đá vồ lấy và quật mạnh đối thủ!', cooldown: 5.8, energyCost: 20, damage: 165, range: 34, type: 'gravity_pull', color: '#b91c1c', icon: 'gravity' },
          { slot: 4, key: '4', id: 'ground_split', name: 'Ground Split / Swipe', shortName: 'Xé Mặt Đất', desc: 'Vỗ móng vuốt tạo vết nứt và sóng năng lượng đỏ đen càn quét!', cooldown: 5.5, energyCost: 18, damage: 170, range: 36, type: 'wind_wave', color: '#dc2626', icon: 'slash' },
          { slot: 5, key: '5 / M1', id: 'basic_attack', name: 'Vuốt Huyết Tứ Vĩ', shortName: 'Đánh (M1)', desc: 'Combo vuốt Chakra đỏ sẫm cuồng bạo.', cooldown: 0.27, energyCost: 0, damage: 40, range: 5.3, type: 'melee', color: '#dc2626', icon: 'slash' },
          { slot: 6, key: '6', id: 't4_eruption', name: 'Bộc Phát Huyết Khí Tứ Vĩ', shortName: 'Huyết Bộc', desc: 'Bắn quả cầu Bom Vĩ Thú đỏ đen nổ tung mặt đất!', cooldown: 14, energyCost: 42, damage: 280, range: 50, type: 'ultimate_bijuudama', color: '#991b1b', icon: 'ultimate' }
        ]
      },
      {
        level: 3,
        id: 'tails8',
        name: 'Vĩ Thú 8 Đuôi (Hóa Cáo Xương)',
        badge: '8 ĐUÔI (+33%)',
        powerMult: 1.33,
        speedMult: 1.22,
        auraColor: '#ea580c',
        skills: [
          { slot: 1, key: '1', id: 'full_bijuudama', name: 'Full Bijūdama (Bom Vĩ Thú cực đại)', shortName: 'Full Bijūdama', desc: 'Bom Vĩ Thú khổng lồ sức công phá gấp nhiều lần dạng 4 đuôi!', cooldown: 7.5, energyCost: 26, damage: 230, range: 54, type: 'ultimate_bijuudama', color: '#dc2626', icon: 'orb' },
          { slot: 2, key: '2', id: 'tail_whip_8', name: 'Tailed Beast Tail Whip', shortName: 'Quật 8 Đuôi', desc: 'Quật 8 chiếc đuôi khổng lồ tạo động đất và sóng ép diện rộng!', cooldown: 5.8, energyCost: 20, damage: 190, range: 26, type: 'domain_aoe', color: '#ea580c', icon: 'domain' },
          { slot: 3, key: '3', id: 'brute_force_8', name: 'Physical Brute Force (Phá Phong Ấn)', shortName: 'Phá Phong Ấn', desc: 'Sức mạnh thuần túy xé nát cả Chibaku Tensei lao xuyên đối thủ!', cooldown: 5.5, energyCost: 20, damage: 195, range: 30, type: 'dash_dragon', color: '#ef4444', icon: 'dragon' },
          { slot: 4, key: '4', id: 'sonic_roar_8', name: 'Sonic Roar (Tiếng Gầm Siêu Thanh)', shortName: 'Gầm Siêu Thanh', desc: 'Luồng âm thanh và Chakra cực đại thổi bay mọi nhẫn thuật!', cooldown: 5.2, energyCost: 18, damage: 185, range: 48, type: 'beam', color: '#f97316', icon: 'wind' },
          { slot: 5, key: '5 / M1', id: 'basic_attack', name: 'Bát Vĩ Cuồng Trảo', shortName: 'Đánh (M1)', desc: 'Combo móng vuốt và đuôi khổng lồ cực nặng.', cooldown: 0.27, energyCost: 0, damage: 42, range: 5.6, type: 'melee', color: '#ea580c', icon: 'slash' },
          { slot: 6, key: '6', id: 't8_cataclysm', name: 'Đại Chấn Động Bát Vĩ', shortName: 'Đại Chấn Động', desc: 'Hủy diệt toàn bộ mặt đất bằng luồng Vĩ Thú Pháo cực đại!', cooldown: 14, energyCost: 44, damage: 310, range: 58, type: 'ultimate_excalibur', color: '#ea580c', icon: 'ultimate' }
        ]
      },
      {
        level: 4,
        id: 'kurama_mode',
        name: 'Cửu Vĩ Hoàn Chỉnh (Kurama Mode / KCM2)',
        badge: 'CỬU VĨ KCM2 (+46%)',
        powerMult: 1.46,
        speedMult: 1.32,
        auraColor: '#facc15',
        skills: [
          { slot: 1, key: '1', id: 'kurama_avatar', name: 'Kurama Avatar (Hóa Thân Cửu Vĩ)', shortName: 'Kurama Avatar', desc: 'Triệu hồi Hóa Thân Cửu Vĩ bằng Chakra vàng khổng lồ lao tới càn quét!', cooldown: 7.0, energyCost: 24, damage: 225, range: 44, type: 'kurama_avatar', color: '#facc15', icon: 'dragon' },
          { slot: 2, key: '2', id: 'cho_bijuu_shuriken', name: 'Chō Bijū Rasenshuriken', shortName: 'Chō Shuriken', desc: 'Kết hợp Chakra Cửu Vĩ vào Rasenshuriken tạo vụ nổ cực đại!', cooldown: 6.8, energyCost: 24, damage: 220, range: 52, type: 'rasenshuriken', color: '#fb923c', icon: 'wind' },
          { slot: 3, key: '3', id: 'bijuu_rasengan', name: 'Bijū Rasengan', shortName: 'Bijū Rasengan', desc: 'Rasengan nén theo nguyên lý Bom Vĩ Thú tốc độ thi triển siêu nhanh!', cooldown: 4.5, energyCost: 18, damage: 195, range: 30, type: 'rasengan_dash', color: '#a855f7', icon: 'orb' },
          { slot: 4, key: '4', id: 'rapid_bijuudama', name: 'Rapid Bijūdama Barrage', shortName: 'Loạt Bom V.Thú', desc: 'Bắn liên tiếp 7 quả Bom Vĩ Thú vàng tím truy đuổi cực nhanh!', cooldown: 5.5, energyCost: 22, damage: 34, count: 7, range: 50, type: 'barrage', color: '#facc15', icon: 'barrage' },
          { slot: 5, key: '5 / M1', id: 'basic_attack', name: 'Quang Tốc Kurama', shortName: 'Đánh (M1)', desc: 'Thể thuật tia chớp vàng KCM2 siêu tốc.', cooldown: 0.24, energyCost: 0, damage: 40, range: 5.4, type: 'melee', color: '#facc15', icon: 'fist' },
          { slot: 6, key: '6', id: 'kurama_super_beam', name: 'Cửu Vĩ Hoàn Chỉnh — Siêu Vĩ Thú Pháo', shortName: 'Siêu Vĩ Thú', desc: 'Cột sáng vàng cam từ Hóa Thân Cửu Vĩ thiêu rụi cả đấu trường!', cooldown: 14, energyCost: 44, damage: 340, range: 62, type: 'ultimate_excalibur', color: '#facc15', icon: 'ultimate' }
        ]
      }
    ]
  },

  // ==========================================================
  // 4. GILGAMESH — FATE / ANIME BATTLE ARENA (ABA)
  //    Base (Pinpoint Shot, Exterminate, Rapid Fire, ZASSHU Counter)
  //    -> [F] Awakening: "Pathetic Mongrels..." (37 Gates, Enuma Elish, Heaven's Throne, Enkidu)
  //    + Passive: HP <= 30% -> Bất Tử 10s & Tất Sát (-9999)!
  // ==========================================================
  gilgamesh: {
    id: 'gilgamesh',
    name: 'Gilgamesh',
    title: 'Vua Anh Hùng (ABA Awakening + HP≤30% Bất Tử 10s!)',
    series: 'Fate/Grand Order',
    seriesTag: 'FATE / ABA',
    themeColor: '#eab308',
    accentColor: '#ef4444',
    glowColor: '#fde047',
    passive: 'gilgamesh_immortal_oneshot',
    stats: {
      maxHp: 1200,
      maxEnergy: 100,
      speed: 13.5,
      jumpForce: 15.0,
      baseDamage: 42,
      defense: 0.14
    },
    description: 'Giáp vàng Babylon chuẩn ABA. Base: Pinpoint Shot, Exterminate, Rapid Fire, ZASSHU! Nhấn [F] (50 EN) thức tỉnh "Pathetic Mongrels..." (37 Gates, Enuma Elish bay trời, Heaven\'s Throne Vimana, Enkidu). HP ≤ 30%: BẤT TỬ 10s & TẤT SÁT!',
    onlineModelHints: {
      githubRepo: null,
      keywords: ['gilgamesh', 'fate'],
      sketchfabSearch: 'https://sketchfab.com/search?q=gilgamesh+fate+glb&type=models&features=downloadable'
    },
    forms: [
      {
        level: 0,
        id: 'base',
        name: 'Gilgamesh (Vua Anh Hùng)',
        badge: 'KING OF HEROES',
        powerMult: 1.0,
        speedMult: 1.0,
        auraColor: '#facc15',
        skills: [
          { slot: 1, key: '1', id: 'pinpoint_shot', name: 'Pinpoint Shot (16 Cổng Babylon)', shortName: 'Pinpoint 16', desc: 'Mở 16 Cổng Gate of Babylon sau lưng bắn mưa kiếm vàng chuẩn xác!', cooldown: 5.2, energyCost: 18, damage: 16, count: 16, range: 48, type: 'aba_gates_barrage', color: '#facc15', icon: 'barrage' },
          { slot: 2, key: '2', id: 'exterminate', name: 'Exterminate (Vòm Pháo Nổ)', shortName: 'Exterminate', desc: 'Mở vòng vòm cổng Babylon phía trước oanh tạc hàng loạt vụ nổ phá giáp!', cooldown: 6.5, energyCost: 22, damage: 155, range: 30, type: 'aba_exterminate', color: '#f97316', icon: 'domain' },
          { slot: 3, key: '3', id: 'rapid_fire', name: 'Rapid Fire (6 Cổng Xoay)', shortName: 'Rapid Fire', desc: 'Triệu hồi 6 cổng Babylon xoay liên tục quanh người xả kiếm không ngừng!', cooldown: 6.0, energyCost: 20, damage: 15, count: 12, range: 44, type: 'aba_rapid_fire', color: '#fde047', icon: 'slash' },
          { slot: 4, key: '4', id: 'zasshu', name: 'ZASSHU! (Phản Đòn Enkidu)', shortName: 'ZASSHU!', desc: 'Gọi địch là "Tạp Chủng!" — Phản đòn 2.5s: kẻ nào đánh trúng lập tức bị xích Enkidu trói & đâm xuyên!', cooldown: 7.5, energyCost: 18, damage: 165, range: 42, type: 'aba_zasshu_counter', color: '#fde047', icon: 'shield' },
          { slot: 5, key: '5 / M1', id: 'basic_attack', name: 'Xiềng Xích Babylon (M1)', shortName: 'Xích (M1)', desc: 'Mở cổng không gian bắn xích vàng đâm xuyên liên hoàn 4 đòn (tầm trung).', cooldown: 0.30, energyCost: 0, damage: 42, range: 12.5, type: 'aba_chain_m1', color: '#facc15', icon: 'sword' },
          { slot: 6, key: '6', id: 'royal_volley', name: 'Vương Khố Khai Mở', shortName: 'Vương Khố', desc: 'Giải phóng 20 Bảo Khí đồng loạt cùng sóng chấn động hoàng kim.', cooldown: 12.5, energyCost: 38, damage: 18, count: 20, range: 50, type: 'aba_gates_barrage', color: '#facc15', icon: 'ultimate' }
        ]
      },
      {
        level: 1,
        id: 'kings_throne',
        name: 'Pathetic Mongrels... (King\'s Throne)',
        badge: 'KING\'S THRONE (+25%)',
        powerMult: 1.25,
        speedMult: 1.15,
        auraColor: '#ef4444',
        skills: [
          { slot: 1, key: '1', id: 'gates_37', name: 'Gates of Babylon (37 Cổng!)', shortName: '37 Gates!', desc: 'Mở đồng loạt 37 Cổng Babylon rợp trời xả bão Bảo Khí đa dạng truy đuổi!', cooldown: 5.8, energyCost: 22, damage: 13, count: 37, range: 54, type: 'aba_gates_barrage', color: '#fde047', icon: 'barrage' },
          { slot: 2, key: '2', id: 'enuma_elish_aba', name: 'ENUMA ELISH! (Khai Thiên Lập Địa)', shortName: 'Enuma Elish', desc: 'Bay lên trời xoay 3 tầng kiếm Ea tụ cầu đỏ rồi bắn tia xé rách không gian!', cooldown: 9.5, energyCost: 34, damage: 320, range: 64, type: 'aba_enuma_elish_air', color: '#ef4444', icon: 'beam' },
          { slot: 3, key: '3', id: 'heavens_throne', name: 'Heaven\'s Throne (Vimana Oanh Tạc)', shortName: 'Vimana Bay', desc: 'Cưỡi ngai vàng Vimana bay lướt trên không thả mưa kiếm Babylon xuống mặt đất!', cooldown: 7.5, energyCost: 24, damage: 210, range: 56, type: 'aba_heavens_throne', color: '#facc15', icon: 'teleport' },
          { slot: 4, key: '4', id: 'enkidu_aba', name: 'Enkidu: Chains of Heaven', shortName: 'Xiềng Enkidu', desc: 'Trói chặt mục tiêu bất chấp đỡ đòn bằng xích thần vàng và đâm xuyên 8 ngọn giáo!', cooldown: 6.8, energyCost: 20, damage: 175, range: 44, type: 'aba_enkidu_pierce', color: '#fde047', icon: 'gravity' },
          { slot: 5, key: '5 / M1', id: 'basic_attack', name: 'Thiên Xích Enkidu (M1)', shortName: 'Xích (M1)', desc: 'Mở cổng không gian phóng xích Enkidu vàng-đỏ siêu tốc liên hoàn 4 đòn!', cooldown: 0.27, energyCost: 0, damage: 46, range: 14.0, type: 'aba_chain_m1', color: '#ef4444', icon: 'sword' },
          { slot: 6, key: '6', id: 'enuma_full_aba', name: 'CHUNG CỰC ENUMA ELISH — CHỐNG THẾ GIỚI!', shortName: 'Ea Tối Thượng', desc: 'Toàn lực Anti-World Enuma Elish thiêu rụi toàn bộ đấu trường!', cooldown: 14.5, energyCost: 44, damage: 380, range: 68, type: 'aba_enuma_elish_air', color: '#ef4444', icon: 'ultimate' }
        ]
      }
    ]
  },

  // ==========================================================
  // 5. SUNG JIN-WOO — ABA WIKI (E Rank → Underdog → Necromancer → Ant Killer → Giant Killer → King → Shadow Monarch!)
  // ==========================================================
  jinwoo: {
    id: 'jinwoo',
    name: 'Sung Jin-Woo',
    title: 'E Rank → Underdog → Necromancer → Ant Killer → Giant Killer → King → Shadow Monarch',
    series: 'Solo Leveling',
    seriesTag: 'SOLO LEVELING',
    themeColor: '#8b5cf6',
    accentColor: '#38bdf8',
    glowColor: '#a855f7',
    stats: {
      maxHp: 1150,
      maxEnergy: 100,
      speed: 15.0,
      jumpForce: 15.8,
      baseDamage: 38,
      defense: 0.11
    },
    description: 'Chuẩn Anime Battle Arena (ABA): Nội tại [F] Level Up hồi +175 HP & mở khóa trang phục/vũ khí mới qua 7 cấp: E Rank → Underdog → Necromancer → Ant Killer → Giant Killer → King → Shadow Monarch! Kèm 3 binh chủng bóng (Knight, Mage, Healer) + Tank, Beru, Igris!',
    onlineModelHints: {
      githubRepo: null,
      keywords: ['jinwoo', 'sung_jin_woo', 'solo_leveling'],
      sketchfabSearch: 'https://sketchfab.com/search?q=sung+jin+woo&type=models&features=downloadable'
    },
    forms: [
      {
        level: 0,
        id: 'e_rank',
        name: 'E Rank Hunter',
        badge: 'E RANK',
        powerMult: 1.0,
        speedMult: 1.0,
        auraColor: '#60a5fa',
        skills: [
          { slot: 1, key: '1', id: 'dagger_slash', name: 'Dagger Slash', shortName: 'Dagger Slash', desc: 'Vung dao găm chém gọn đối thủ.', cooldown: 4.5, energyCost: 12, damage: 100, range: 11, type: 'sj_dagger_slash', color: '#94a3b8', icon: 'slash' },
          { slot: 2, key: '2', id: 'dodge_roll', name: 'Dodge Roll', shortName: 'Dodge Roll', desc: 'Lộn né đòn, miễn nhiễm sát thương (i-frame) trong lúc lộn.', cooldown: 5.5, energyCost: 10, damage: 0, range: 11, type: 'sj_dodge_roll', color: '#38bdf8', icon: 'teleport' },
          { slot: 3, key: '3', id: 'weak_strike', name: 'Weak Strike', shortName: 'Weak Strike', desc: 'Lướt nhanh đâm thẳng phá giáp (Guard Break).', cooldown: 5.5, energyCost: 14, damage: 120, range: 16, type: 'sj_weak_strike', color: '#60a5fa', icon: 'dagger' },
          { slot: 4, key: '4', id: 'hunters_desperation', name: "Hunter's Desperation", shortName: 'Desperation', desc: 'Lao tới vung dao chém mở combo phá giáp.', cooldown: 6.0, energyCost: 16, damage: 145, range: 18, type: 'sj_hunters_desperation', color: '#f87171', icon: 'slash' },
          { slot: 5, key: '5 / M1', id: 'basic_attack', name: 'Dao Găm Săn Quái', shortName: 'Đánh (M1)', desc: 'Combo dao găm nhanh.', cooldown: 0.28, energyCost: 0, damage: 34, range: 4.8, type: 'melee', color: '#94a3b8', icon: 'dagger' },
          { slot: 6, key: '6', id: 'arise_starter', name: 'TRỖI DẬY! (Shadow Soldiers)', shortName: 'ARISE!', desc: 'Gọi 3 Bóng Tướng ngẫu nhiên (Knight / Mage / Healer).', cooldown: 14.0, energyCost: 38, damage: 90, range: 40, type: 'sj_army_small', color: '#8b5cf6', icon: 'clones' }
        ]
      },
      {
        level: 1,
        id: 'underdog',
        name: 'Underdog',
        badge: 'UNDERDOG (+8%)',
        powerMult: 1.08,
        speedMult: 1.06,
        auraColor: '#38bdf8',
        skills: [
          { slot: 1, key: '1', id: 'dagger_slash_u', name: 'Dagger Slash', shortName: 'Dagger Slash', desc: 'Vung Nanh Độc Kasaka chém sắc bén.', cooldown: 4.5, energyCost: 12, damage: 105, range: 12, type: 'sj_dagger_slash', color: '#38bdf8', icon: 'slash' },
          { slot: 2, key: '2', id: 'dodge_roll_u', name: 'Dodge Roll', shortName: 'Dodge Roll', desc: 'Lộn né đòn với i-frame.', cooldown: 5.5, energyCost: 10, damage: 0, range: 12, type: 'sj_dodge_roll', color: '#38bdf8', icon: 'teleport' },
          { slot: 3, key: '3', id: 'assassins_step', name: "Assassin's Step", shortName: 'Assassin Step', desc: 'Biến mất xuất hiện sau lưng đối thủ đâm và đập xuống.', cooldown: 6.5, energyCost: 18, damage: 165, range: 34, type: 'sj_assassins_step', color: '#6366f1', icon: 'teleport' },
          { slot: 4, key: '4', id: 'piercing_lunge', name: 'Piercing Lunge', shortName: 'Piercing Lunge', desc: 'Đâm xuyên phá giáp phía trước.', cooldown: 6.5, energyCost: 16, damage: 125, range: 18, type: 'sj_weak_strike', color: '#0ea5e9', icon: 'dagger' },
          { slot: 5, key: '5 / M1', id: 'basic_attack', name: "Kasaka's Venom Fang", shortName: 'Đánh (M1)', desc: 'Combo Nanh Độc Kasaka.', cooldown: 0.27, energyCost: 0, damage: 36, range: 5.0, type: 'melee', color: '#38bdf8', icon: 'dagger' },
          { slot: 6, key: '6', id: 'arise_underdog', name: 'TRỖI DẬY! (Shadow Soldiers)', shortName: 'ARISE!', desc: 'Gọi 3 Bóng Tướng ngẫu nhiên (Knight / Mage / Healer).', cooldown: 14.0, energyCost: 38, damage: 100, range: 40, type: 'sj_army_small', color: '#8b5cf6', icon: 'clones' }
        ]
      },
      {
        level: 2,
        id: 'necromancer',
        name: 'Necromancer',
        badge: 'NECRO (+16%)',
        powerMult: 1.16,
        speedMult: 1.12,
        auraColor: '#8b5cf6',
        skills: [
          { slot: 1, key: '1', id: 'rulers_hand', name: "Ruler's Hand", shortName: "Ruler's Hand", desc: 'Niệm lực nhặt tảng đá ném thẳng vào đối thủ.', cooldown: 4.0, energyCost: 12, damage: 95, range: 42, type: 'sj_rulers_hand', color: '#60a5fa', icon: 'orb' },
          { slot: 2, key: '2', id: 'void_step', name: 'Void Step', shortName: 'Void Step', desc: 'Lao tối đa tốc độ chém ngang để lại vụ nổ năng lượng.', cooldown: 6.5, energyCost: 18, damage: 150, range: 26, type: 'sj_void_step', color: '#7c3aed', icon: 'teleport' },
          { slot: 3, key: '3', id: 'summon_tank', name: 'Summon: Tank', shortName: 'Summon: Tank', desc: 'Gọi Gấu Bóng Tank lao thẳng càn quét & đập bay (Guard Break).', cooldown: 8.5, energyCost: 22, damage: 160, range: 36, type: 'sj_summon_tank', color: '#a855f7', icon: 'clones' },
          { slot: 4, key: '4', id: 'shadow_rain', name: 'Shadow Rain', shortName: 'Shadow Rain', desc: 'Gọi cơn mưa 5 dao găm bóng tối đâm xuyên phía trước.', cooldown: 7.0, energyCost: 20, damage: 135, range: 30, type: 'sj_shadow_rain', color: '#c084fc', icon: 'barrage' },
          { slot: 5, key: '5 / M1', id: 'basic_attack', name: 'Kasaka & Knight Killer', shortName: 'Đánh (M1)', desc: 'Song đao ám sát tốc độ cao.', cooldown: 0.26, energyCost: 0, damage: 38, range: 5.0, type: 'melee', color: '#a855f7', icon: 'dagger' },
          { slot: 6, key: '6', id: 'arise_necro', name: 'TRỖI DẬY! (Igris & Bóng Binh)', shortName: 'ARISE!', desc: 'Gọi đội hình Bóng Tướng vây đánh.', cooldown: 14.0, energyCost: 40, damage: 120, range: 44, type: 'sj_army_small', color: '#9333ea', icon: 'ultimate' }
        ]
      },
      {
        level: 3,
        id: 'ant_killer',
        name: 'Ant Killer (Jeju Island)',
        badge: 'ANT KILLER (+24%)',
        powerMult: 1.24,
        speedMult: 1.18,
        auraColor: '#38bdf8',
        skills: [
          { slot: 1, key: '1', id: 'rulers_hand_a', name: "Ruler's Hand", shortName: "Ruler's Hand", desc: 'Ném tảng đá niệm lực.', cooldown: 4.0, energyCost: 12, damage: 100, range: 42, type: 'sj_rulers_hand', color: '#60a5fa', icon: 'orb' },
          { slot: 2, key: '2', id: 'void_step_a', name: 'Void Step', shortName: 'Void Step', desc: 'Lướt tốc độ ánh sáng chém năng lượng bóng tối.', cooldown: 6.0, energyCost: 18, damage: 155, range: 26, type: 'sj_void_step', color: '#38bdf8', icon: 'teleport' },
          { slot: 3, key: '3', id: 'summon_beru', name: 'Summon: Beru', shortName: 'Summon: Beru', desc: 'Triệu hồi Kiến Vương Beru chém liên hoàn 3 nhát (Guard Break cú cuối).', cooldown: 8.0, energyCost: 22, damage: 180, range: 30, type: 'sj_summon_beru', color: '#38bdf8', icon: 'clones' },
          { slot: 4, key: '4', id: 'dark_claw', name: 'Dark Claw', shortName: 'Dark Claw', desc: 'Vung dao như vuốt quái chém phá giáp và đập xuống đất.', cooldown: 6.0, energyCost: 18, damage: 155, range: 18, type: 'sj_dark_claw', color: '#a855f7', icon: 'slash' },
          { slot: 5, key: '5 / M1', id: 'basic_attack', name: "Knight Killer & Baruka's Dagger", shortName: 'Đánh (M1)', desc: 'Song đao đỏ & băng trắng.', cooldown: 0.25, energyCost: 0, damage: 40, range: 5.1, type: 'melee', color: '#38bdf8', icon: 'dagger' },
          { slot: 6, key: '6', id: 'arise_ant', name: 'TRỖI DẬY! (Beru & Igris)', shortName: 'ARISE!', desc: 'Gọi Song Tướng Beru + Igris cùng Kỵ Sĩ Bóng Tối.', cooldown: 14.0, energyCost: 40, damage: 240, range: 44, type: 'ultimate_arise', color: '#38bdf8', icon: 'ultimate' }
        ]
      },
      {
        level: 4,
        id: 'giant_killer',
        name: 'Giant Killer (Japan Crisis)',
        badge: 'GIANT (+32%)',
        powerMult: 1.32,
        speedMult: 1.24,
        auraColor: '#6366f1',
        skills: [
          { slot: 1, key: '1', id: 'rulers_authority', name: "Ruler's Authority", shortName: "Ruler's Auth", desc: 'Điều khiển 4 dao găm bóng tối bắn phá giáp (tăng DMG trong Lãnh Địa).', cooldown: 6.5, energyCost: 18, damage: 210, count: 4, range: 44, type: 'sj_rulers_authority', color: '#38bdf8', icon: 'barrage' },
          { slot: 2, key: '2', id: 'monarch_domain', name: "Monarch's Domain", shortName: 'Lãnh Địa', desc: 'Mở Lãnh Địa 10s: +15% DMG, +15% giảm sát thương & tăng tốc khi đứng trong vùng!', cooldown: 10.0, energyCost: 20, damage: 120, range: 20, type: 'sj_monarch_domain', color: '#7c3aed', icon: 'domain' },
          { slot: 3, key: '3', id: 'shadow_surge', name: 'Shadow Surge', shortName: 'Shadow Surge', desc: 'Phóng lính bóng đi ngầm dưới đất đánh úp sau lưng đối thủ.', cooldown: 8.5, energyCost: 20, damage: 145, range: 42, type: 'sj_shadow_surge', color: '#a855f7', icon: 'teleport' },
          { slot: 4, key: '4', id: 'summon_igris', name: 'Summon: Igris', shortName: 'Summon: Igris', desc: 'Triệu hồi Huyết Hồng Kỵ Sĩ Igris lao tới chém ngang đập bay đối thủ!', cooldown: 8.5, energyCost: 22, damage: 195, range: 30, type: 'sj_summon_igris', color: '#dc2626', icon: 'clones' },
          { slot: 5, key: '5 / M1', id: 'basic_attack', name: "Demon King's Daggers", shortName: 'Đánh (M1)', desc: 'Song đao Ma Vương sấm xanh.', cooldown: 0.24, energyCost: 0, damage: 42, range: 5.2, type: 'melee', color: '#60a5fa', icon: 'dagger' },
          { slot: 6, key: '6', id: 'arise_giant', name: 'TRỖI DẬY! (Đại Quân)', shortName: 'ARISE!', desc: 'Gọi Beru, Igris & Kỵ Sĩ Bóng Tối bao vây.', cooldown: 14.0, energyCost: 42, damage: 270, range: 46, type: 'ultimate_arise', color: '#6366f1', icon: 'ultimate' }
        ]
      },
      {
        level: 5,
        id: 'king',
        name: 'King (Final Battle)',
        badge: 'KING (+40%)',
        powerMult: 1.40,
        speedMult: 1.28,
        auraColor: '#c084fc',
        skills: [
          { slot: 1, key: '1', id: 'rulers_authority_k', name: "Ruler's Authority", shortName: "Ruler's Auth", desc: 'Bắn 4 dao găm bóng tối phá giáp theo hướng ngắm.', cooldown: 6.0, energyCost: 18, damage: 225, count: 4, range: 46, type: 'sj_rulers_authority', color: '#38bdf8', icon: 'barrage' },
          { slot: 2, key: '2', id: 'monarch_domain_k', name: "Monarch's Domain", shortName: 'Lãnh Địa', desc: 'Mở Lãnh Địa 10s (+15% DMG, +15% DEF, tốc độ).', cooldown: 9.5, energyCost: 20, damage: 135, range: 22, type: 'sj_monarch_domain', color: '#7c3aed', icon: 'domain' },
          { slot: 3, key: '3', id: 'army_of_shadows', name: 'Army of Shadows', shortName: 'Army (8)', desc: 'Triệu hồi 8 Bóng Binh ngẫu nhiên (Knight / Mage bắn cầu lửa / Healer hồi máu)!', cooldown: 14.0, energyCost: 30, damage: 80, count: 8, range: 46, type: 'sj_army_of_shadows', color: '#a855f7', icon: 'clones' },
          { slot: 4, key: '4', id: 'eternal_darkness_slash', name: 'Eternal Darkness Slash', shortName: 'Eternal Slash', desc: 'Dồn bóng tối vào Kamish Wrath tung nhát chém hủy diệt phá giáp.', cooldown: 7.5, energyCost: 22, damage: 215, range: 24, type: 'sj_eternal_slash', color: '#e11d48', icon: 'slash' },
          { slot: 5, key: '5 / M1', id: 'basic_attack', name: "Kamish's Wrath", shortName: 'Đánh (M1)', desc: 'Song đao Răng Rồng Kamish đỏ rực.', cooldown: 0.23, energyCost: 0, damage: 44, range: 5.3, type: 'melee', color: '#e11d48', icon: 'dagger' },
          { slot: 6, key: '6', id: 'reset_the_world_hint', name: 'RESET THE WORLD (Nhấn [F] đủ 50 EN!)', shortName: 'MONARCH', desc: 'Nhấn [F] để thức tỉnh Shadow Monarch hoặc gọi Đại Quân!', cooldown: 14.0, energyCost: 42, damage: 290, range: 48, type: 'ultimate_arise', color: '#c084fc', icon: 'ultimate' }
        ]
      },
      {
        level: 6,
        id: 'shadow_monarch',
        name: 'Shadow Monarch (Reset the World)',
        badge: 'MONARCH (+55%)',
        powerMult: 1.55,
        speedMult: 1.36,
        auraColor: '#a855f7',
        skills: [
          { slot: 1, key: '1', id: 'temporal_rift', name: 'Temporal Rift', shortName: 'Temporal Rift', desc: 'Tạo khe nứt thời không dịch chuyển tới Bóng Binh đang có trên sân (hoặc áp sát đối thủ).', cooldown: 6.5, energyCost: 14, damage: 80, range: 60, type: 'sj_temporal_rift', color: '#38bdf8', icon: 'teleport' },
          { slot: 2, key: '2', id: 'arise_18', name: 'Arise (18 Shadow Soldiers)', shortName: 'ARISE (18)', desc: 'Hô "ARISE!" triệu hồi 18 Bóng Binh (Knights, Mages, Healers) tràn ngập chiến trường!', cooldown: 16.0, energyCost: 34, damage: 72, count: 18, range: 52, type: 'sj_arise', color: '#a855f7', icon: 'clones' },
          { slot: 3, key: '3', id: 'monarchs_wrath', name: "Monarch's Wrath", shortName: 'Wrath', desc: 'Vung tay phóng làn sóng năng lượng hắc ám dài phá giáp toàn đường thẳng.', cooldown: 6.0, energyCost: 20, damage: 175, range: 44, type: 'sj_monarch_wrath', color: '#9333ea', icon: 'beam' },
          { slot: 4, key: '4', id: 'endless_eclipse', name: 'Endless Eclipse', shortName: 'Eclipse', desc: 'Tạo hố đen xoáy năng lượng hút chặt đối thủ rồi phát nổ dữ dội!', cooldown: 10.5, energyCost: 28, damage: 245, range: 38, type: 'sj_endless_eclipse', color: '#c084fc', icon: 'gravity' },
          { slot: 5, key: '5 / M1', id: 'basic_attack', name: "Monarch's Kamish Wrath", shortName: 'Đánh (M1)', desc: 'Song đao Quân Vương Bóng Tối tối thượng.', cooldown: 0.22, energyCost: 0, damage: 46, range: 5.5, type: 'melee', color: '#a855f7', icon: 'dagger' },
          { slot: 6, key: '6', id: 'eclipse_cataclysm', name: 'ENDLESS ECLIPSE EX!', shortName: 'ECLIPSE EX', desc: 'Bão hố đen hắc ám hút toàn sân & phát nổ cực đại!', cooldown: 14.0, energyCost: 44, damage: 320, range: 50, type: 'sj_endless_eclipse', color: '#7c3aed', icon: 'ultimate' }
        ]
      }
    ]
  },

  // ==========================================================
  // 6. SABER — ARTORIA PENDRAGON (FATE/GRAND ORDER)
  // ==========================================================
  saber: {
    id: 'saber',
    name: 'Saber (Artoria)',
    title: 'Vua Hiệp Sĩ Anh Quốc',
    series: 'Fate/Grand Order',
    seriesTag: 'FATE/GRAND ORDER',
    themeColor: '#2563eb',
    accentColor: '#facc15',
    glowColor: '#fde047',
    stats: {
      maxHp: 1240,
      maxEnergy: 100,
      speed: 13.0,
      jumpForce: 14.8,
      baseDamage: 42,
      defense: 0.16
    },
    description: 'Anh Linh Saber sở hữu Thánh Kiếm Excalibur bất diệt, kết giới Avalon và Bảo Khí quang trụ hủy thiên diệt địa.',
    onlineModelHints: {
      githubRepo: null,
      keywords: ['saber', 'artoria', 'fate'],
      sketchfabSearch: 'https://sketchfab.com/search?q=artoria+pendragon+saber&type=models&features=downloadable'
    },
    skills: [
      { slot: 1, key: '1', id: 'strike_air', name: 'Phong Vương Kết Giới', shortName: 'Phong Vương', desc: 'Giải phóng cơn lốc gió nén từ Invisible Air hất tung kẻ thù.', cooldown: 5.4, energyCost: 18, damage: 125, range: 32, type: 'wind_wave', color: '#7dd3fc', icon: 'wind' },
      { slot: 2, key: '2', id: 'mana_burst', name: 'Ma Lực Bộc Phát', shortName: 'Ma Lực Xung', desc: 'Bùng nổ ma lực lao tới chém ngang phá giáp kèm vụ nổ hoàng kim.', cooldown: 5.8, energyCost: 20, damage: 145, range: 22, type: 'dash_cleave', color: '#3b82f6', icon: 'slash' },
      { slot: 3, key: '3', id: 'golden_crescent', name: 'Kiếm Khí Hoàng Kim', shortName: 'Kiếm Khí', desc: 'Phóng ra 3 vầng kiếm khí thánh quang hình trăng khuyết sắc bén.', cooldown: 4.8, energyCost: 16, damage: 50, count: 3, range: 38, type: 'sword_waves', color: '#facc15', icon: 'barrage' },
      { slot: 4, key: '4', id: 'avalon', name: 'Avalon — Thánh Địa', shortName: 'Avalon', desc: 'Dựng kết giới thánh quang hồi 150 HP, miễn nhiễm 2.6s và đẩy lùi kẻ địch.', cooldown: 11.0, energyCost: 25, damage: 75, range: 13, type: 'heal_barrier', color: '#fde047', icon: 'shield' },
      { slot: 5, key: '5 / M1', id: 'basic_attack', name: 'Thánh Kiếm Liên Trảm', shortName: 'Đánh (M1)', desc: 'Chuỗi 4 đường kiếm Excalibur uy lực (phím 5 hoặc Chuột Trái).', cooldown: 0.34, energyCost: 0, damage: 42, range: 5.4, type: 'melee', color: '#fbbf24', icon: 'sword' },
      { slot: 6, key: '6', id: 'excalibur_np', name: 'EXCALIBUR! — Bảo Khí Tối Thượng', shortName: 'EXCALIBUR', desc: 'Vung Thánh Kiếm giải phóng cột ánh sáng vàng khổng lồ thiêu rụi chiến trường.', cooldown: 15, energyCost: 44, damage: 290, range: 56, type: 'ultimate_excalibur', color: '#fef08a', icon: 'ultimate' }
    ]
  }
};

window.AnimeArena.getFighterFormData = function (charId, formIndex = 0) {
  const cfg = window.AnimeArena.CHARACTERS[charId] || window.AnimeArena.CHARACTERS.goku;
  if (cfg.forms && cfg.forms.length > 0) {
    const idx = Math.max(0, Math.min(cfg.forms.length - 1, formIndex || 0));
    return cfg.forms[idx];
  }
  return {
    level: 0,
    id: 'base',
    name: cfg.name,
    badge: cfg.seriesTag,
    powerMult: 1.0,
    speedMult: 1.0,
    auraColor: cfg.glowColor,
    skills: cfg.skills
  };
};

window.AnimeArena.ARENAS = {
  final_valley: {
    id: 'final_valley',
    name: 'Thung Lũng Tận Cùng',
    subtitle: 'Naruto — Tượng Hashirama & Madara',
    badge: 'NARUTO',
    radius: 56,
    floorY: 0,
    accent: '#38bdf8',
    desc: 'Chiến trường huyền thoại giữa thác nước khổng lồ và hai bức tượng đá vĩ đại của Hashirama Senju cùng Madara Uchiha.'
  },
  god_valley: {
    id: 'god_valley',
    name: 'God Valley',
    subtitle: 'One Piece — Đảo Song Đỉnh Rực Lửa',
    badge: 'ONE PIECE',
    radius: 58,
    floorY: 0,
    accent: '#f97316',
    desc: 'Hòn đảo huyền thoại bị chẻ đôi với hai đỉnh núi đá khổng lồ, bão sấm sét và tàn tro chiến trận giữa biển khơi.'
  },
  glass_sky: {
    id: 'glass_sky',
    name: 'Mặt Kính Trong Suốt',
    subtitle: 'Đấu Trường Pha Lê Trên Không Trung',
    badge: 'CRYSTAL SKY',
    radius: 52,
    floorY: 0,
    accent: '#67e8f9',
    desc: 'Sàn kính pha lê trong suốt lơ lửng giữa biển mây, cực quang và dải ngân hà sâu thẳm nhìn xuyên qua dưới chân.'
  }
};

window.AnimeArena.SKILL_ICONS_SVG = {
  beam: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="6" cy="12" r="3" fill="currentColor"/><path d="M9 12h13M14 7l8 5-8 5"/></svg>',
  teleport: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M13 2L4 14h7l-1 8 10-12h-7l0-8z" fill="currentColor" fill-opacity="0.25"/></svg>',
  barrage: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="7" cy="7" r="2.5" fill="currentColor"/><circle cx="16" cy="8" r="2.5" fill="currentColor"/><circle cx="12" cy="16" r="3" fill="currentColor"/><path d="M4 17l4-3M18 16l3-2"/></svg>',
  dragon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 18c2-6 6-10 14-12-2 5-1 8 2 10-6 0-10 2-16 2z" fill="currentColor" fill-opacity="0.25"/><circle cx="15" cy="9" r="1.2" fill="currentColor"/></svg>',
  fist: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 12V8a2 2 0 014 0v2m0-3a2 2 0 014 0v3m0-2a2 2 0 014 0v5a6 6 0 01-6 6h-2a6 6 0 01-6-6v-3a2 2 0 012-2z"/></svg>',
  dagger: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 20l6-6m0 0l9-10-4 1-6 6m1 3l3 3m-6-6l-3-3"/></svg>',
  sword: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 3l-8 10-4-4-2 2 4 4-5 5 2 1 5-5 4 4 2-2-4-4L21 5z" fill="currentColor" fill-opacity="0.2"/></svg>',
  slash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M4 19C9 16 15 10 20 4"/><path d="M7 20C12 16 16 12 20 9" opacity="0.6"/></svg>',
  gravity: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="4" fill="currentColor" fill-opacity="0.3"/><circle cx="12" cy="12" r="9" stroke-dasharray="3 2"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg>',
  domain: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><polygon points="12,2 21,7 21,17 12,22 3,17 3,7"/><circle cx="12" cy="12" r="4"/></svg>',
  wind: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 9h11a3 3 0 100-6 3 3 0 00-3 3"/><path d="M3 14h15a3 3 0 110 6 3 3 0 01-3-3"/><path d="M3 19h7"/></svg>',
  shield: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3l8 3v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10V6l8-3z" fill="currentColor" fill-opacity="0.2"/></svg>',
  orb: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="7" fill="currentColor" fill-opacity="0.2"/><path d="M8 12a4 4 0 018 0M12 8a4 4 0 010 8"/></svg>',
  clones: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="6" r="2.5"/><path d="M8 19v-5a4 4 0 018 0v5"/><circle cx="5.5" cy="9" r="2" opacity="0.65"/><circle cx="18.5" cy="9" r="2" opacity="0.65"/></svg>',
  ultimate: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2l2.6 6.6L21 9.5l-5 4.4 1.5 6.6L12 17l-5.5 3.5L8 13.9 3 9.5l6.4-.9L12 2z" fill="currentColor" fill-opacity="0.3"/></svg>'
};
