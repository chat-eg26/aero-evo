(function() {
  "use strict";

  // تهيئة Firebase و Google Analytics لمشروعك
  const firebaseConfig = {
    apiKey: "AIzaSyCwJapIvecXrpoZMqnkkl3f7B1sPxCKndA",
    authDomain: "aero-evo-world.firebaseapp.com",
    databaseURL: "https://aero-evo-world-default-rtdb.firebaseio.com",
    projectId: "aero-evo-world",
    storageBucket: "aero-evo-world.firebasestorage.app",
    messagingSenderId: "53229291686",
    appId: "1:53229291686:web:2883131137af77a5300c67",
    measurementId: "G-7DXLZN0H7P"
  };
       let db = null;
  try {
    if (window.firebase && !firebase.apps.length) {
      firebase.initializeApp(firebaseConfig);
      firebase.analytics();
      db = firebase.database();
    }
  } catch (e) {}

  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas ? canvas.getContext("2d") : null;
  const miniCanvas = document.getElementById("minimap");
  const miniCtx = miniCanvas ? miniCanvas.getContext("2d") : null;

  const SEA_LEVEL = 1480;
  const WORLD_WIDTH = 11000;
  const WORLD_HEIGHT = 2500;
  const MAX_ORBS = 450;
  const BASE_ORBS = 420;
  const MAX_VOLCANO_ORBS = 15;
  const MAX_ROOM_PLAYERS = 25;
  const MAX_PARTICLES = 120;
  const MAX_FLOATING_TEXTS = 30;

  let width = window.innerWidth, height = window.innerHeight;
  let fsRestoreBtn = null;

  function resize() {
    width = window.innerWidth;
    height = window.innerHeight;
    if (canvas) {
      canvas.width = width;
      canvas.height = height;
    }
    updateFullscreenButton();
  }
  window.addEventListener("resize", resize);
  resize();

  function isFullscreenActive() {
    return Boolean(document.fullscreenElement || document.webkitFullscreenElement);
  }

  function updateFullscreenButton() {
    if (!fsRestoreBtn) return;
    if (gameRunning && !isFullscreenActive()) {
      fsRestoreBtn.style.display = "block";
    } else {
      fsRestoreBtn.style.display = "none";
    }
  }

  function enterFullscreenAndLandscape() {
    const elem = document.documentElement;
    if (!isFullscreenActive()) {
      if (elem.requestFullscreen) elem.requestFullscreen().catch(() => {});
      else if (elem.webkitRequestFullscreen) elem.webkitRequestFullscreen();
    }
    if (screen.orientation && screen.orientation.lock) {
      screen.orientation.lock("landscape").catch(() => {});
    }
    setTimeout(resize, 200);
  }

  // إنشاء زر عائم لإعادة تكبير الشاشة فوراً عند العودة من المتصفح
  function setupUIEnhancements() {
    fsRestoreBtn = document.createElement("button");
    fsRestoreBtn.id = "fs-restore-btn";
    fsRestoreBtn.innerText = "⛶ ملء الشاشة";
    Object.assign(fsRestoreBtn.style, {
      position: "fixed", top: "54px", left: "50%", transform: "translateX(-50%)",
      zIndex: "9999", padding: "7px 14px", borderRadius: "20px",
      border: "1px solid #38bdf8", background: "rgba(15, 23, 42, 0.9)",
      color: "#38bdf8", fontWeight: "bold", fontSize: "13px",
      cursor: "pointer", display: "none", boxShadow: "0 4px 12px rgba(0,0,0,0.5)"
    });
    fsRestoreBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      enterFullscreenAndLandscape();
    });
    document.body.appendChild(fsRestoreBtn);

    document.addEventListener("fullscreenchange", updateFullscreenButton);
    document.addEventListener("webkitfullscreenchange", updateFullscreenButton);
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) updateFullscreenButton();
    });

    // إعادة ملء الشاشة تلقائياً عند أول لمسة بعد العودة للمتصفح
    document.addEventListener("touchstart", () => {
      if (gameRunning && !isFullscreenActive()) {
        enterFullscreenAndLandscape();
      }
    }, { passive: true });
  }
  setupUIEnhancements();
  let adSafetyTimer = null;
  let adStartedAt = 0;

  function showRewardedAd(onRewardCallback) {
    if (player.watchingAd) return;
    player.watchingAd = true;
    adStartedAt = Date.now();
    syncMyPlayerData(true);

    if (adSafetyTimer) clearTimeout(adSafetyTimer);
    adSafetyTimer = setTimeout(() => {
      // منع أخذ المكافأة إذا أغلق اللاعب المتصفح في الخلفية
      if (player.watchingAd && !document.hidden) finishAd(true);
      else if (player.watchingAd) finishAd(false);
    }, 15000);

    const finishAd = (success) => {
      if (!player.watchingAd) return;
      if (adSafetyTimer) clearTimeout(adSafetyTimer);
      player.watchingAd = false;
      player.shieldUntil = Math.max(player.shieldUntil, Date.now() + 2500);
      syncMyPlayerData(true);
      if (success && typeof onRewardCallback === "function") onRewardCallback();
    };

    if (window.CrazyGames && window.CrazyGames.SDK && window.CrazyGames.SDK.ad) {
      window.CrazyGames.SDK.ad.requestAd("rewarded", {
        adFinished: () => finishAd(true),
        adError: () => finishAd(true)
      });
      return;
    }
    if (window.PokiSDK && window.PokiSDK.rewardedBreak) {
      window.PokiSDK.rewardedBreak().then((success) => {
        finishAd(Boolean(success));
      }).catch(() => finishAd(true));
      return;
    }
    if (window.ysdk && window.ysdk.adv && window.ysdk.adv.showRewardedVideo) {
      window.ysdk.adv.showRewardedVideo({
        callbacks: {
          onRewarded: () => finishAd(true),
          onClose: () => { if (player.watchingAd) finishAd(false); },
          onError: () => finishAd(true)
        }
      });
      return;
    }
    const overlay = document.getElementById("ad-overlay");
    const timerText = document.getElementById("ad-timer-text");
    if (!overlay || !timerText) { finishAd(true); return; }
    overlay.style.display = "flex";
    let sec = 3;
    timerText.innerText = `ستحصل على مكافأتك خلال ${sec} ثوانٍ`;
    const iv = setInterval(() => {
      if (document.hidden) return;
      sec--;
      if (sec > 0) {
        timerText.innerText = `ستحصل على مكافأتك خلال ${sec} ثوانٍ`;
      } else {
        clearInterval(iv);
        overlay.style.display = "none";
        finishAd(true);
      }
    }, 1000);
  }

  let isOnline = !!db;
  let onlineListenersAttached = false;
  let disconnectHooksSet = false;
  let roomRef = null, playersRef = null, bulletsRef = null, minesRef = null;
  let arenaRoomRef = db ? db.ref("arenaRoom") : null;
  let arenaQueueRef = db ? db.ref("arenaQueue") : null;
  let kingRef = db ? db.ref("globalKing") : null;
  let myId = "p_" + Math.random().toString(36).substring(2, 10) + "_" + Date.now().toString(36);
  let myRoom = "room_1";
  let remotePlayers = {};
  let arenaPlayers = {};
  let arenaChallengers = {};
  let globalKing = { uid: "none", name: "لا يوجد ملك بعد", stars: 0, defenses: 0, isPlayer: false };
  let lastProcessedBulletIds = new Set();
  let lastProcessedMineIds = new Set();
  let lastDamageSource = null; // لتتبع آخر لاعب أصابك لتأكيد القتل أونلاين

  const savedData = JSON.parse(localStorage.getItem("aeroEvoSave") || "{}");
  const nameEl = document.getElementById("player-name");
  if (savedData.name && nameEl) nameEl.value = savedData.name;

  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  let audioCtx = null;
  function playSfx(type) {
    try {
      if (!audioCtx) audioCtx = new AudioCtx();
      if (audioCtx.state === "suspended") audioCtx.resume();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.onended = () => {
        try { osc.disconnect(); gain.disconnect(); } catch (e) {}
      };
      const now = audioCtx.currentTime;
      if (type === "shoot") {
        osc.type = "sawtooth"; osc.frequency.setValueAtTime(520, now);
        osc.frequency.exponentialRampToValueAtTime(140, now + 0.08);
        gain.gain.setValueAtTime(0.06, now); gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
        osc.start(now); osc.stop(now + 0.08);
      } else if (type === "missile") {
        osc.type = "square"; osc.frequency.setValueAtTime(300, now);
        osc.frequency.exponentialRampToValueAtTime(750, now + 0.22);
        gain.gain.setValueAtTime(0.09, now); gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        osc.start(now); osc.stop(now + 0.22);
      } else if (type === "orb") {
        osc.type = "sine"; osc.frequency.setValueAtTime(600, now);
        osc.frequency.exponentialRampToValueAtTime(980, now + 0.06);
        gain.gain.setValueAtTime(0.05, now); gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
        osc.start(now); osc.stop(now + 0.06);
      } else if (type === "boom") {
        osc.type = "triangle"; osc.frequency.setValueAtTime(150, now);
        osc.frequency.exponentialRampToValueAtTime(35, now + 0.28);
        gain.gain.setValueAtTime(0.16, now); gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
        osc.start(now); osc.stop(now + 0.28);
      } else if (type === "evo") {
        osc.type = "triangle"; osc.frequency.setValueAtTime(320, now);
        osc.frequency.setValueAtTime(480, now + 0.09);
        osc.frequency.setValueAtTime(720, now + 0.18);
        gain.gain.setValueAtTime(0.12, now); gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
        osc.start(now); osc.stop(now + 0.35);
      } else if (type === "hurt") {
        osc.type = "sawtooth"; osc.frequency.setValueAtTime(180, now);
        osc.frequency.exponentialRampToValueAtTime(75, now + 0.12);
        gain.gain.setValueAtTime(0.09, now); gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
        osc.start(now); osc.stop(now + 0.12);
      }
    } catch (e) {}
  }

  function removeWhiteBackground(img) {
    const off = document.createElement("canvas");
    const maxDim = 256;
    let w = img.naturalWidth || 128;
    let h = img.naturalHeight || 128;
    if (w > maxDim || h > maxDim) {
      const ratio = Math.min(maxDim / w, maxDim / h);
      w = Math.round(w * ratio);
      h = Math.round(h * ratio);
    }
    off.width = w;
    off.height = h;
    const octx = off.getContext("2d");
    octx.drawImage(img, 0, 0, w, h);
    const imgData = octx.getImageData(0, 0, w, h);
    const d = imgData.data;
    const visited = new Uint8Array(w * h);
    const stack = [];
    for (let x = 0; x < w; x++) { stack.push(x); stack.push((h - 1) * w + x); }
    for (let y = 0; y < h; y++) { stack.push(y * w); stack.push(y * w + (w - 1)); }
    while (stack.length > 0) {
      const pos = stack.pop();
      if (visited[pos]) continue;
      visited[pos] = 1;
      const idx = pos * 4;
      if (d[idx] > 230 && d[idx + 1] > 230 && d[idx + 2] > 230) {
        d[idx + 3] = 0;
        const x = pos % w, y = (pos / w) | 0;
        if (x > 0) stack.push(pos - 1);
        if (x < w - 1) stack.push(pos + 1);
        if (y > 0) stack.push(pos - w);
        if (y < h - 1) stack.push(pos + w);
      }
    }
    octx.putImageData(imgData, 0, 0);
    return off;
  }
  const STAGES = [
    { name: "جندي مشاة", env: "infantry", xp: 130, hp: 110, speed: 6.4, dmg: 18, fireRate: 390, size: 30, color: "#4ade80", weapon: "rifle", img: "تنزيل.jpeg" },
    { name: "قناص محترف", env: "infantry", xp: 300, hp: 150, speed: 6.3, dmg: 26, fireRate: 365, size: 33, color: "#22c55e", weapon: "sniper", img: "تنزيل (1).jpeg" },
    { name: "جندي مدرع", env: "infantry", xp: 520, hp: 205, speed: 6.0, dmg: 34, fireRate: 340, size: 37, color: "#10b981", weapon: "heavy", img: "تنزيل (2).jpeg" },
    { name: "دبابة خفيفة", env: "tank", xp: 800, hp: 280, speed: 5.7, dmg: 45, fireRate: 410, size: 42, color: "#facc15", weapon: "cannon", img: "تنزيل (3).jpeg" },
    { name: "دبابة قتالية ثقيلة", env: "tank", xp: 1150, hp: 375, speed: 5.3, dmg: 58, fireRate: 395, size: 46, color: "#eab308", weapon: "heavy_cannon", img: "تنزيل (4).jpeg" },
    { name: "مركبة برمائية", env: "amphib", xp: 1600, hp: 460, speed: 5.8, dmg: 68, fireRate: 355, size: 46, color: "#2dd4bf", weapon: "dual", img: "تنزيل (5).jpeg" },
    { name: "قارب طوربيد سريع", env: "sea", xp: 2150, hp: 550, speed: 6.1, dmg: 80, fireRate: 325, size: 48, color: "#38bdf8", weapon: "torpedo", img: "تنزيل (6).jpeg" },
    { name: "غواصة هجومية", env: "sea", xp: 2800, hp: 660, speed: 5.7, dmg: 94, fireRate: 315, size: 51, color: "#0284c7", weapon: "torpedo", img: "تنزيل (7).jpeg" },
    { name: "غواصة نووية", env: "sea", xp: 3600, hp: 790, speed: 5.4, dmg: 110, fireRate: 300, size: 55, color: "#0369a1", weapon: "dual_torpedo", img: "تنزيل (8).jpeg" },
    { name: "مدمرة بحرية عملاقة", env: "sea", xp: 4500, hp: 950, speed: 5.0, dmg: 130, fireRate: 285, size: 60, color: "#60a5fa", weapon: "salvo", img: "تنزيل (9).jpeg" },
    { name: "مروحية هجومية", env: "air", xp: 5600, hp: 1100, speed: 5.6, dmg: 148, fireRate: 255, size: 54, color: "#a78bfa", weapon: "gatling", img: "تنزيل (10).jpeg" },
    { name: "طائرة استطلاع", env: "air", xp: 6900, hp: 1260, speed: 5.8, dmg: 168, fireRate: 245, size: 56, color: "#8b5cf6", weapon: "dual", img: "تنزيل (11).jpeg" },
    { name: "مقاتلة حربية", env: "air", xp: 8400, hp: 1440, speed: 5.5, dmg: 192, fireRate: 235, size: 59, color: "#c084fc", weapon: "missile", img: "تنزيل (12).jpeg" },
    { name: "مقاتلة نفاثة شبح", env: "air", xp: 10200, hp: 1650, speed: 5.3, dmg: 220, fireRate: 220, size: 62, color: "#e879f9", weapon: "dual_missile", img: "تنزيل (13).jpeg" },
    { name: "قاذفة قنابل استراتيجية", env: "air", xp: 12300, hp: 1920, speed: 4.9, dmg: 255, fireRate: 210, size: 67, color: "#f472b6", weapon: "tri_laser", img: "تنزيل (14).jpeg" },
    { name: "مكوك فضائي مسلح", env: "space", xp: 14800, hp: 2250, speed: 4.7, dmg: 295, fireRate: 200, size: 68, color: "#fb7185", weapon: "plasma", img: "تنزيل (15).jpeg" },
    { name: "مركبة ليزر مدارية", env: "space", xp: 17800, hp: 2650, speed: 4.5, dmg: 340, fireRate: 190, size: 71, color: "#f43f5e", weapon: "tri_laser", img: "تنزيل (16).jpeg" },
    { name: "طراد مجري", env: "space", xp: 21500, hp: 3150, speed: 4.3, dmg: 395, fireRate: 180, size: 75, color: "#fb923c", weapon: "omega", img: "تنزيل (17).jpeg" },
    { name: "مدمرة كواكب", env: "space", xp: 26000, hp: 3750, speed: 4.1, dmg: 460, fireRate: 170, size: 80, color: "#fbbf24", weapon: "omega", img: "تنزيل (18).jpeg" },
    { name: "إمبراطور المجرة الأسطوري", env: "space", xp: 32000, hp: 4600, speed: 3.9, dmg: 540, fireRate: 160, size: 86, color: "#fef08a", weapon: "god_ray", img: "تنزيل (19).jpeg" }
  ];
  const sprites = [];
  STAGES.forEach((st, idx) => {
    const img = new Image();
    img.src = encodeURI(st.img);
    img.onload = () => { sprites[idx] = removeWhiteBackground(img); };
  });

  let dragonImg = null, ufoBossImg = null, sharkBossImg = null;
  const rawDragon = new Image(); rawDragon.src = "image_95ab3e3f.jpg";
  rawDragon.onload = () => { dragonImg = removeWhiteBackground(rawDragon); };

  const rawUfo = new Image(); rawUfo.src = "1.webp";
  rawUfo.onload = () => { ufoBossImg = removeWhiteBackground(rawUfo); };

  const rawShark = new Image(); rawShark.src = "2.webp";
  rawShark.onload = () => { sharkBossImg = removeWhiteBackground(rawShark); };

  const SAFE_ZONES = [
    { id: "forest_cave", name: "🛡️ كهف الغابة الآمن", x: 1300, y: 1290, r: 210, maxStage: 11, color: "#4ade80" },
    { id: "coral_grotto", name: "🛡️ مغارة الشعاب الآمنة", x: 5100, y: 1850, r: 230, maxStage: 11, color: "#38bdf8" },
    { id: "orbital_hub", name: "🛡️ المحطة المدارية الآمنة", x: 8200, y: 580, r: 220, maxStage: 15, color: "#c084fc" }
  ];

  function getSafeZoneOccupancy(sz) {
    let count = 0;
    if (gameRunning && !inChampionsArena && !player.watchingAd && Math.hypot(player.x - sz.x, player.y - sz.y) <= sz.r) {
      count++;
    }
    for (let i = 0; i < bots.length; i++) {
      const b = bots[i];
      if (!b.inArena && Math.hypot(b.x - sz.x, b.y - sz.y) <= sz.r) count++;
    }
    Object.values(remotePlayers).forEach(rp => {
      if (rp && typeof rp.x === "number" && !rp.watchingAd && Math.hypot(rp.x - sz.x, rp.y - sz.y) <= sz.r) count++;
    });
    return count;
  }

  function getActiveSafeZone(x, y, stage, entityInArena = false, entityObj = null) {
    if (entityInArena) return null;
    const now = Date.now();
    if (entityObj && entityObj.safeZoneCooldownUntil && now < entityObj.safeZoneCooldownUntil) {
      return null;
    }
    for (let i = 0; i < SAFE_ZONES.length; i++) {
      const sz = SAFE_ZONES[i];
      if (stage <= sz.maxStage && Math.hypot(x - sz.x, y - sz.y) <= sz.r) {
        return sz;
      }
    }
    return null;
  }

  const CRATE_TYPES = [
    { id: "medkit", icon: "❤️", name: "حقيبة إسعاف (+40% صحة)" },
    { id: "homing", icon: "🚀", name: "صواريخ موجهة" },
    { id: "mines", icon: "💣", name: "ألغام متفجرة" },
    { id: "freeze", icon: "❄️", name: "موجة تجميد" },
    { id: "slow", icon: "⏳", name: "تبطيء زمني" },
    { id: "shield", icon: "🛡️", name: "درع حماية" },
    { id: "overdrive", icon: "⚡", name: "مضاعف الهجوم" },
    { id: "magnet", icon: "🧲", name: "مغناطيس خارق" },
    { id: "shockwave", icon: "🌪️", name: "موجة صدمة" },
    { id: "stealth", icon: "👻", name: "تمويه الشبح" }
  ];

  const QUEST_TEMPLATES = [
    { type: "orbs", target: 25, text: "🎯 اجمع 25 نجمة", rewardXp: 450 },
    { type: "kills", target: 3, text: "⚔️ اهزم 3 أعداء", rewardXp: 700 },
    { type: "crates", target: 2, text: "📦 التقط صندوقين", rewardXp: 500 },
    { type: "boss_hit", target: 15, text: "🐉 أصب زعيماً 15 مرة", rewardXp: 900 }
  ];

  let currentQuest = null;
  function assignNewQuest(savedQuest = null) {
    if (savedQuest && savedQuest.type && savedQuest.target) {
      currentQuest = { ...savedQuest };
    } else {
      const tpl = QUEST_TEMPLATES[Math.floor(Math.random() * QUEST_TEMPLATES.length)];
      currentQuest = { ...tpl, current: 0 };
    }
    updateQuestUI();
  }
  function updateQuestUI() {
    if (!currentQuest) return;
    const qText = document.getElementById("quest-text");
    const qProg = document.getElementById("quest-progress");
    if (qText) qText.innerText = currentQuest.text;
    if (qProg) qProg.innerText = `(${currentQuest.current}/${currentQuest.target})`;
  }
  function advanceQuest(type, amount = 1) {
    if (!currentQuest || currentQuest.type !== type || inChampionsArena) return;
    currentQuest.current += amount;
    if (currentQuest.current >= currentQuest.target) {
      player.xp += currentQuest.rewardXp;
      player.score += currentQuest.rewardXp;
      player.hp = Math.min(player.maxHp, player.hp + player.maxHp * 0.25);
      playSfx("evo");
      showBanner(`🎉 أنجزت المهمة! +${currentQuest.rewardXp} نقطة`);
      checkEvolution();
      assignNewQuest();
    } else {
      updateQuestUI();
    }
  }

  let gameRunning = false;
  let inChampionsArena = false;
  let arenaPrepUntil = 0;
  let arenaSoloStartAt = 0;
  let summonInterval = null;
  let botDefenseTimer = null;
  let camera = { x: 0, y: 0, zoom: 1.0, manualZoom: 1.0 };
  let screenShake = 0;

  let player = {
    name: "البطل", x: 1500, y: 1200, vx: 0, vy: 0, angle: 0, facing: 1, grounded: false,
    stage: 0, rebirths: 0, stars: 0, rebirthReady: false, baseRevivesUsed: 0,
    xp: 0, score: 0, hp: 100, maxHp: 100, oxygen: 100,
    skinColor: "#38bdf8", watchingAd: false, wasInSafeZone: false,
    safeZoneEnterAt: null, safeZoneCooldownUntil: 0, currentSafeZoneId: null, lastSzWarn: 0,
    lastShot: 0, skillCooldownUntil: 0, lastEnvWarn: 0, lastHurtSfx: 0,
    shieldUntil: 0, overdriveUntil: 0, magnetUntil: 0, stealthUntil: 0, autoFireUntil: 0,
    frozenUntil: 0, slowedUntil: 0, streakCount: 0, streakBoostUntil: 0,
    crateBag: [], trail: [],
    kills: 0, bossesDefeated: 0, maxStageReached: 1, startTime: 0
  };

  function saveProgress(clear = false) {
    if (clear) {
      localStorage.removeItem("aeroEvoActiveRun");
      localStorage.setItem("aeroEvoSave", JSON.stringify({ name: player.name }));
      return;
    }
    localStorage.setItem("aeroEvoSave", JSON.stringify({ name: player.name }));
    if (gameRunning && !inChampionsArena && player.hp > 0) {
      localStorage.setItem("aeroEvoActiveRun", JSON.stringify({
        stage: player.stage,
        xp: player.xp,
        score: player.score,
        rebirths: player.rebirths,
        stars: player.stars,
        baseRevivesUsed: player.baseRevivesUsed,
        skinColor: player.skinColor,
        kills: player.kills,
        bossesDefeated: player.bossesDefeated,
        quest: currentQuest,
        savedAt: Date.now()
      }));
    }
  }
  let orbs = [];
  let crates = [];
  let bullets = [];
  let mines = [];
  let shockwaves = [];
  let particles = [];
  let floatingTexts = [];
  let bots = [];

  function spawnFloatingText(x, y, text, color = "#fef08a", size = 15) {
    if (floatingTexts.length >= MAX_FLOATING_TEXTS) floatingTexts.shift();
    floatingTexts.push({ x, y, text, color, size, vy: -1.4, alpha: 1.0 });
  }

  function getEntityDropStats(stageIdx, isReverseBonus = false) {
    const mult = isReverseBonus ? 1.5 : 1.0;
    const totalXp = Math.round((260 + stageIdx * 240) * mult);
    const instantXp = Math.round(totalXp * 0.60);
    const groundXp = totalXp - instantXp;
    const count = Math.min(8, Math.max(3, 2 + Math.floor(stageIdx / 3)));
    const val = Math.max(25, Math.round(groundXp / count));
    return { totalXp, instantXp, count, val };
  }

  let bosses = [
    {
      id: "shark", name: "🦈 القرش العملاق",
      x: 4900, y: 1920, homeX: 4900, homeY: 1920,
      hp: 4500, maxHp: 4500, size: 115,
      alive: true, respawnAt: 0, lastShot: 0, vx: 2.2, vy: 0, dir: 1,
      crateDrops: 2, starDrops: 12
    },
    {
      id: "dragon", name: "🐉 التنين الحارس",
      x: 9800, y: 940, homeX: 9800, homeY: 940,
      hp: 12000, maxHp: 12000, size: 135,
      alive: true, respawnAt: 0, lastShot: 0, vx: 0, vy: 0, dir: -1,
      crateDrops: 3, starDrops: 18
    },
    {
      id: "ufo", name: "🛸 السفينة الأم الفضائية",
      x: 6800, y: 360, homeX: 6800, homeY: 360,
      hp: 35000, maxHp: 35000, size: 150,
      alive: true, respawnAt: 0, lastShot: 0, vx: 1.8, vy: 0, dir: 1,
      crateDrops: 5, starDrops: 25
    }
  ];

  document.querySelectorAll(".skin-dot").forEach(dot => {
    dot.addEventListener("click", (e) => {
      e.stopPropagation();
      document.querySelectorAll(".skin-dot").forEach(d => d.classList.remove("active"));
      dot.classList.add("active");
      player.skinColor = dot.getAttribute("data-color") || "#38bdf8";
    });
  });

  function updateCrateBagUI() {
    for (let i = 0; i < 3; i++) {
      const slotEl = document.querySelector(`.crate-slot[data-slot="${i}"]`);
      if (!slotEl) continue;
      const item = player.crateBag[i];
      if (item) {
        slotEl.innerText = item.icon;
        slotEl.classList.add("filled");
      } else {
        slotEl.innerText = "";
        slotEl.classList.remove("filled");
      }
    }
  }

  document.querySelectorAll(".crate-slot").forEach(slotEl => {
    const idx = parseInt(slotEl.getAttribute("data-slot"), 10);
    const triggerCrate = (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (!gameRunning || player.watchingAd || !player.crateBag[idx]) return;
      const crateItem = player.crateBag.splice(idx, 1)[0];
      updateCrateBagUI();
      activateCratePower(crateItem);
    };
    slotEl.addEventListener("touchstart", triggerCrate, { passive: false });
    slotEl.addEventListener("mousedown", triggerCrate);
  });

  function getActiveRemoteMap() {
    return inChampionsArena ? arenaPlayers : remotePlayers;
  }

  function getHitRefForTarget(pid) {
    if (!isOnline) return null;
    if (inChampionsArena) return arenaRoomRef ? arenaRoomRef.child(`hits/${pid}`) : null;
    return roomRef ? roomRef.child(`hits/${pid}`) : null;
  }

  function getEffectRefForTarget(pid) {
    if (!isOnline) return null;
    if (inChampionsArena) return arenaRoomRef ? arenaRoomRef.child(`effects/${pid}`) : null;
    return roomRef ? roomRef.child(`effects/${pid}`) : null;
  }

  function broadcastMine(mObj) {
    if (!isOnline) return;
    const targetMinesRef = inChampionsArena ? (arenaRoomRef ? arenaRoomRef.child("mines") : null) : minesRef;
    if (!targetMinesRef) return;
    const mId = myId + "_m_" + Date.now() + "_" + Math.floor(Math.random() * 999);
    const ref = targetMinesRef.child(mId);
    ref.set({
      id: mId,
      owner: myId,
      ownerStage: mObj.ownerStage,
      inArena: Boolean(mObj.inArena),
      x: Math.round(mObj.x),
      y: Math.round(mObj.y),
      dmg: Math.round(mObj.dmg),
      armedAt: mObj.armedAt,
      expiresAt: mObj.expiresAt,
      ts: Date.now()
    });
    setTimeout(() => { ref.remove().catch(() => {}); }, 35000);
  }

  function findSoftAimAngle(originX, originY, baseAngle, myStage, coneDeg = 28, maxDist = 750) {
    const activeRemotes = getActiveRemoteMap();
    const maxConeRad = (coneDeg * Math.PI) / 180;
    let bestAngle = baseAngle;
    let bestScore = Infinity;

    const evaluateTarget = (tx, ty, tStage, tInArena = false, tObj = null) => {
      if (Boolean(tInArena) !== Boolean(inChampionsArena)) return;
      if (getActiveSafeZone(tx, ty, tStage, tInArena, tObj)) return;
      if (myStage >= 14 && tStage <= 7) return;
      const dx = tx - originX;
      const dy = ty - originY;
      const dist = Math.hypot(dx, dy);
      if (dist < 10 || dist > maxDist) return;

      const targetAng = Math.atan2(dy, dx);
      let diff = targetAng - baseAngle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;

      const absDiff = Math.abs(diff);
      if (absDiff <= maxConeRad) {
        const score = absDiff * 400 + dist * 0.5;
        if (score < bestScore) {
          bestScore = score;
          bestAngle = targetAng;
        }
      }
    };

    bots.forEach(b => evaluateTarget(b.x, b.y, b.stage, b.inArena, b));
    Object.values(activeRemotes).forEach(rp => {
      if (!rp || typeof rp.x !== "number" || typeof rp.y !== "number") return;
      if (rp.stealth || rp.watchingAd || rp.shield) return;
      evaluateTarget(rp.x, rp.y, rp.stage || 0, inChampionsArena, rp);
    });
    if (!inChampionsArena) {
      bosses.forEach(bs => {
        if (bs.alive) evaluateTarget(bs.x, bs.y, 19, false, null);
      });
    }
    return bestAngle;
  }

  function activateCratePower(item) {
    const now = Date.now();
    const LOCAL_RANGE = 650;
    const activeRemotes = getActiveRemoteMap();
    const mult = 1 + player.rebirths * 0.4;

    if (item.id === "medkit") {
      playSfx("evo");
      const healAmt = Math.round(player.maxHp * 0.4);
      player.hp = Math.min(player.maxHp, player.hp + healAmt);
      spawnFloatingText(player.x, player.y - 30, `+${healAmt} ❤️`, "#4ade80", 17);
      showBanner("❤️ تم استخدام حقيبة الإسعاف (+40% صحة)!");
    } else if (item.id === "homing") {
      playSfx("missile");
      showBanner("🚀 إطلاق 3 صواريخ موجهة ذكية!");
      for (let i = -1; i <= 1; i++) {
        const ang = player.angle + i * 0.25;
        const bObj = {
          x: player.x, y: player.y,
          vx: Math.cos(ang) * 10, vy: Math.sin(ang) * 10,
          dmg: STAGES[player.stage].dmg * 2.4 * mult,
          owner: myId, ownerStage: player.stage, isPlayer: true, inArena: inChampionsArena, isHoming: true,
          color: "#fb923c", r: 9, life: 140
        };
        bullets.push(bObj);
        broadcastBullet(bObj);
      }
    } else if (item.id === "mines") {
      playSfx("boom");
      showBanner("💣 تم زرع 3 ألغام! تتفعّل خلال ثانية");
      for (let i = -1; i <= 1; i++) {
        const mObj = {
          x: player.x + i * 55, y: player.y + (Math.abs(i) * 20),
          dmg: STAGES[player.stage].dmg * 3.0 * mult,
          owner: myId, ownerStage: player.stage, inArena: inChampionsArena,
          armedAt: now + 800,
          expiresAt: now + 35000, pulse: Math.random() * 5
        };
        mines.push(mObj);
        broadcastMine(mObj);
      }
    } else if (item.id === "freeze") {
      playSfx("evo");
      showBanner("❄️ موجة تجميد للأعداء القريبين!");
      shockwaves.push({ x: player.x, y: player.y, r: 20, maxR: LOCAL_RANGE, color: "#38bdf8", alpha: 0.9 });
      bots.forEach(b => {
        if (Boolean(b.inArena) === Boolean(inChampionsArena) && !getActiveSafeZone(b.x, b.y, b.stage, b.inArena, b) && Math.hypot(b.x - player.x, b.y - player.y) <= LOCAL_RANGE) {
          b.frozenUntil = now + 4500;
        }
      });
      if (isOnline) {
        Object.keys(activeRemotes).forEach(pid => {
          const rp = activeRemotes[pid];
          if (rp && typeof rp.x === "number" && !getActiveSafeZone(rp.x, rp.y, rp.stage || 0, inChampionsArena, rp) && Math.hypot(rp.x - player.x, rp.y - player.y) <= LOCAL_RANGE) {
            const effTarget = getEffectRefForTarget(pid);
            if (effTarget) effTarget.set({ type: "freeze", until: now + 4500 });
          }
        });
      }
    } else if (item.id === "slow") {
      playSfx("evo");
      showBanner("⏳ تبطيء زمني للأعداء القريبين!");
      shockwaves.push({ x: player.x, y: player.y, r: 20, maxR: LOCAL_RANGE, color: "#c084fc", alpha: 0.9 });
      bots.forEach(b => {
        if (Boolean(b.inArena) === Boolean(inChampionsArena) && !getActiveSafeZone(b.x, b.y, b.stage, b.inArena, b) && Math.hypot(b.x - player.x, b.y - player.y) <= LOCAL_RANGE) {
          b.slowedUntil = now + 5500;
        }
      });
      if (isOnline) {
        Object.keys(activeRemotes).forEach(pid => {
          const rp = activeRemotes[pid];
          if (rp && typeof rp.x === "number" && !getActiveSafeZone(rp.x, rp.y, rp.stage || 0, inChampionsArena, rp) && Math.hypot(rp.x - player.x, rp.y - player.y) <= LOCAL_RANGE) {
            const effTarget = getEffectRefForTarget(pid);
            if (effTarget) effTarget.set({ type: "slow", until: now + 5500 });
          }
        });
      }
    } else if (item.id === "shield") {
      playSfx("evo");
      player.shieldUntil = now + 6000;
      showBanner("🛡️ درع الحماية الخارق مفعل (6 ثوانٍ)!");
    } else if (item.id === "overdrive") {
      playSfx("evo");
      player.overdriveUntil = now + 6500;
      showBanner("⚡ مضاعف الهجوم والسرعة مفعل!");
    } else if (item.id === "magnet") {
      playSfx("evo");
      player.magnetUntil = now + 7000;
      showBanner("🧲 مغناطيس النجوم الخارق (500 بكسل)!");
    } else if (item.id === "shockwave") {
      playSfx("boom");
      screenShake = 10;
      showBanner("🌪️ موجة صدمة دافعة!");
      shockwaves.push({ x: player.x, y: player.y, r: 20, maxR: 520, color: "#facc15", alpha: 0.95 });
      const waveDmg = STAGES[player.stage].dmg * 1.8 * mult;
      bots.forEach(b => {
        if (Boolean(b.inArena) !== Boolean(inChampionsArena)) return;
        if (getActiveSafeZone(b.x, b.y, b.stage, b.inArena, b)) return;
        const dist = Math.hypot(b.x - player.x, b.y - player.y);
        if (dist < 520 && dist > 1) {
          const pushAng = Math.atan2(b.y - player.y, b.x - player.x);
          b.x += Math.cos(pushAng) * 240;
          b.y = Math.min(getTerrainY(b.x) - STAGES[b.stage].size * 0.45, b.y + Math.sin(pushAng) * 240);
          if (!(player.stage >= 14 && b.stage <= 7)) {
            b.hp -= waveDmg;
            b.lastHitBy = myId;
            spawnFloatingText(b.x, b.y - 25, `-${Math.round(waveDmg)}`, "#facc15");
          }
        }
      });
      if (isOnline) {
        Object.keys(activeRemotes).forEach(pid => {
          const rp = activeRemotes[pid];
          if (!rp || typeof rp.x !== "number" || rp.watchingAd || rp.shield) return;
          if (getActiveSafeZone(rp.x, rp.y, rp.stage || 0, inChampionsArena, rp)) return;
          if (player.stage >= 14 && (rp.stage || 0) <= 7) return;
          const dist = Math.hypot(rp.x - player.x, rp.y - player.y);
          if (dist < 520 && dist > 1) {
            const pushAng = Math.atan2(rp.y - player.y, rp.x - player.x);
            const hitTarget = getHitRefForTarget(pid);
            if (hitTarget) {
              hitTarget.push({
                dmg: Math.round(waveDmg),
                from: myId,
                ownerStage: player.stage,
                pushX: Math.round(Math.cos(pushAng) * 240),
                pushY: Math.round(Math.sin(pushAng) * 240)
              });
            }
          }
        });
      }
      for (let i = bullets.length - 1; i >= 0; i--) {
        if (!bullets[i].isPlayer && Boolean(bullets[i].inArena) === Boolean(inChampionsArena) && Math.hypot(bullets[i].x - player.x, bullets[i].y - player.y) < 520) {
          bullets.splice(i, 1);
        }
      }
    } else if (item.id === "stealth") {
      playSfx("evo");
      player.stealthUntil = now + 6000;
      showBanner("👻 تمويه الشبح مفعل! أصبحت مخفياً");
    }
  }
  function activateSpecialSkill() {
    if (!gameRunning || player.watchingAd) return;
    if (getActiveSafeZone(player.x, player.y, player.stage, inChampionsArena, player)) {
      showBanner("🛡️ لا يمكن استخدام الأسلحة داخل الملاذ الآمن!");
      return;
    }
    const now = Date.now();
    if (now < player.skillCooldownUntil) return;
    if (inChampionsArena && now < arenaPrepUntil) return;

    const st = STAGES[player.stage];
    player.skillCooldownUntil = now + 12000;
    const mult = 1 + player.rebirths * 0.4;
    const aimAng = findSoftAimAngle(player.x, player.y, player.angle, player.stage, 28, 800);

    if (st.env === "infantry" || st.env === "tank" || st.env === "amphib") {
      playSfx("boom");
      screenShake = 7;
      player.vx += player.facing * 14;
      const bObj = {
        x: player.x, y: player.y,
        vx: Math.cos(aimAng) * 15, vy: Math.sin(aimAng) * 15,
        dmg: st.dmg * 2.8 * mult,
        owner: myId, ownerStage: player.stage, isPlayer: true, inArena: inChampionsArena, color: player.skinColor, r: 12, life: 85
      };
      bullets.push(bObj);
      broadcastBullet(bObj);
      showBanner("💥 قذيفة خارقة + اندفاع بري!");
    } else if (st.env === "sea") {
      playSfx("evo");
      player.hp = Math.min(player.maxHp, player.hp + player.maxHp * 0.22);
      shockwaves.push({ x: player.x, y: player.y, r: 15, maxR: 420, color: "#00f2fe", alpha: 0.85 });
      bots.forEach(b => {
        if (Boolean(b.inArena) === Boolean(inChampionsArena) && !getActiveSafeZone(b.x, b.y, b.stage, b.inArena, b) && Math.hypot(b.x - player.x, b.y - player.y) < 420) {
          b.slowedUntil = now + 3500;
        }
      });
      showBanner("🌊 موجة سونار علاجية!");
    } else if (st.env === "air") {
      playSfx("missile");
      player.vx += Math.cos(aimAng) * 15;
      player.vy += Math.sin(aimAng) * 15;
      for (let i = -2; i <= 2; i++) {
        const ang = aimAng + i * 0.14;
        const bObj = {
          x: player.x, y: player.y,
          vx: Math.cos(ang) * 14, vy: Math.sin(ang) * 14,
          dmg: st.dmg * 1.4 * mult,
          owner: myId, ownerStage: player.stage, isPlayer: true, inArena: inChampionsArena, color: player.skinColor, r: 7, life: 75
        };
        bullets.push(bObj);
        broadcastBullet(bObj);
      }
      showBanner("✈️ وابل جوي نفاث!");
    } else {
      playSfx("evo");
      player.shieldUntil = Math.max(player.shieldUntil, now + 3000);
      for (let i = 0; i < 12; i++) {
        const ang = (Math.PI * 2 / 12) * i;
        const bObj = {
          x: player.x, y: player.y,
          vx: Math.cos(ang) * 13, vy: Math.sin(ang) * 13,
          dmg: st.dmg * 1.5 * mult,
          owner: myId, ownerStage: player.stage, isPlayer: true, inArena: inChampionsArena, color: player.skinColor, r: 8, life: 70
        };
        bullets.push(bObj);
        broadcastBullet(bObj);
      }
      showBanner("🌌 انفجار البلازما الفضائي!");
    }
  }

  const skillBtn = document.getElementById("skill-btn");
  if (skillBtn) {
    skillBtn.addEventListener("touchstart", (e) => { e.preventDefault(); e.stopPropagation(); activateSpecialSkill(); }, { passive: false });
    skillBtn.addEventListener("mousedown", (e) => { e.stopPropagation(); activateSpecialSkill(); });
  }

  let lastBulletBroadcast = 0;
  function broadcastBullet(bObj) {
    if (!isOnline) return;
    const targetBulletsRef = inChampionsArena ? (arenaRoomRef ? arenaRoomRef.child("bullets") : null) : bulletsRef;
    if (!targetBulletsRef) return;

    const activeRemotes = getActiveRemoteMap();
    const hasNearbyHuman = Object.values(activeRemotes).some(rp =>
      rp && typeof rp.x === "number" && Math.hypot(rp.x - bObj.x, rp.y - bObj.y) < 2200
    );
    if (!hasNearbyHuman) return;

    const now = Date.now();
    if (!bObj.isHoming && now - lastBulletBroadcast < 140) return;
    lastBulletBroadcast = now;

    const bId = myId + "_" + now + "_" + Math.floor(Math.random() * 999);
    const ref = targetBulletsRef.child(bId);
    ref.set({
      id: bId,
      owner: myId,
      ownerStage: bObj.ownerStage || player.stage,
      inArena: inChampionsArena,
      x: Math.round(bObj.x),
      y: Math.round(bObj.y),
      vx: Number(bObj.vx.toFixed(2)),
      vy: Number(bObj.vy.toFixed(2)),
      color: bObj.color || "#38bdf8",
      r: bObj.r || 6,
      dmg: Math.round(bObj.dmg || 15),
      isHoming: !!bObj.isHoming,
      ts: now
    });
    setTimeout(() => { ref.remove().catch(() => {}); }, 2000);
  }

  function getTerrainY(x) {
    if (x < 2600) {
      return 1370 + Math.sin(x * 0.0025) * 45;
    }
    if (x < 7400) {
      const t = Math.sin(((x - 2600) / 4800) * Math.PI);
      return 1390 + t * 840 + Math.sin(x * 0.004) * 35;
    }
    if (x < 9000) {
      return 1380 + Math.cos(x * 0.003) * 40;
    }
    const volcanoDist = Math.abs(x - 9800);
    const volcanoHeight = volcanoDist < 750 ? Math.cos((volcanoDist / 750) * (Math.PI / 2)) * 320 : 0;
    return 1380 - volcanoHeight + Math.sin(x * 0.005) * 25;
  }

  function countVolcanoOrbs() {
    let c = 0;
    for (let i = 0; i < orbs.length; i++) {
      if (orbs[i].isVolcano) c++;
    }
    return c;
  }

  function spawnOrb(cx, cy, cval, forceStar = false, hasTimer = false, forceVolcano = false) {
    const expiresAt = hasTimer ? (Date.now() + 30000) : null;
    if (cx !== undefined) {
      return { x: cx, y: cy, r: 12, color: "#fbbf24", val: cval, pulse: 0, isStar: true, expiresAt, isVolcano: false };
    }

    const canSpawnVolcano = forceVolcano || (countVolcanoOrbs() < MAX_VOLCANO_ORBS && Math.random() < 0.07);
    if (canSpawnVolcano) {
      const ox = 8850 + Math.random() * (WORLD_WIDTH - 9000);
      const gy = getTerrainY(ox);
      const oy = gy - 35 - Math.random() * 420;
      return {
        x: ox, y: oy, r: 8, color: "#f43f5e", val: 35,
        pulse: Math.random() * 6, isStar: false,
        isVolcano: true,
        expiresAt: Date.now() + 25000
      };
    }

    const ox = 80 + Math.random() * 8700;
    const gy = getTerrainY(ox);
    const inSea = gy > SEA_LEVEL + 40;
    let oy, color, val, isStar = false;

    if (inSea && Math.random() < 0.7) {
      oy = SEA_LEVEL + 30 + Math.random() * (gy - SEA_LEVEL - 50);
      color = "#00f2fe"; val = 24;
    } else {
      oy = Math.min(gy - 25, SEA_LEVEL - 25) - Math.random() * 820;
      const cols = ["#facc15", "#4ade80", "#c084fc"];
      color = cols[Math.floor(Math.random() * cols.length)];
      val = 16;
      if (color === "#facc15" || forceStar) isStar = true;
    }
    return { x: ox, y: oy, r: isStar ? 9 : 7, color, val, pulse: Math.random() * 6, isStar, expiresAt, isVolcano: false };
  }

  let nextCrateBiome = 0; // 0: يابسة، 1: بحر، 2: جو، 3: بركان

  function spawnCrate(cx, cy) {
    const t = CRATE_TYPES[Math.floor(Math.random() * CRATE_TYPES.length)];
    if (cx !== undefined && cy !== undefined) {
      return { x: cx, y: cy, r: 18, type: t, bob: Math.random() * 6 };
    }

    const biome = nextCrateBiome;
    nextCrateBiome = (nextCrateBiome + 1) % 4;

    let x, y;
    if (biome === 0) {
      x = Math.random() < 0.65 ? (250 + Math.random() * 2200) : (7500 + Math.random() * 1400);
      y = getTerrainY(x) - 24;
    } else if (biome === 1) {
      x = 3000 + Math.random() * 4000;
      const gy = getTerrainY(x);
      y = SEA_LEVEL + 55 + Math.random() * Math.min(240, Math.max(80, gy - SEA_LEVEL - 90));
    } else if (biome === 2) {
      x = 500 + Math.random() * (WORLD_WIDTH - 1000);
      y = 220 + Math.random() * 550;
    } else {
      x = 8900 + Math.random() * 1800;
      y = getTerrainY(x) - 28 - Math.random() * 180;
    }

    return { x, y, r: 18, type: t, bob: Math.random() * 6 };
  }

  function spawnExplosion(x, y, color, count = 16) {
    const allowed = Math.max(0, MAX_PARTICLES - particles.length);
    const actualCount = Math.min(count, allowed);
    for (let i = 0; i < actualCount; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 1.5 + Math.random() * 5.5;
      particles.push({
        x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd,
        r: 2 + Math.random() * 4, color, alpha: 1, decay: 0.025 + Math.random() * 0.02
      });
    }
  }

  function showBanner(msg, bg) {
    const b = document.getElementById("evo-banner");
    if (!b) return;
    b.innerText = msg;
    if (bg) b.style.background = bg;
    b.classList.add("show");
    clearTimeout(b._t);
    b._t = setTimeout(() => b.classList.remove("show"), 2700);
  }

  function updateKingBanner() {
    const kb = document.getElementById("king-banner");
    if (kb) {
      if (!globalKing || globalKing.uid === "none" || !globalKing.name) {
        kb.innerText = `👑 عرش اللعبة شاغر! اجمع 3 نجوم ⭐ في مستوى 20 لتصبح أول ملك!`;
      } else {
        kb.innerText = `👑 ملك اللعبة الحالي: ${globalKing.name} ⭐${globalKing.stars || 3} (دفاعات: ${globalKing.defenses || 0})`;
      }
    }
  }
  function fireSmartBullet(shooter, isPlayer) {
    const now = Date.now();
    const shooterInArena = isPlayer ? inChampionsArena : Boolean(shooter.inArena);
    if (shooterInArena && now < (isPlayer ? arenaPrepUntil : (shooter.arenaPrepUntil || 0))) return;
    if (isPlayer && player.watchingAd) return;
    if (getActiveSafeZone(shooter.x, shooter.y, shooter.stage, shooterInArena, shooter)) return;

    const st = STAGES[shooter.stage];
    const mult = isPlayer ? (1 + player.rebirths * 0.4) : (1 + (shooter.rebirths || 0) * 0.4);
    const dmg = st.dmg * mult;
    const spd = 11.5 + shooter.stage * 0.2;
    const col = isPlayer
      ? (player.rebirths > 0 ? "#fbbf24" : player.skinColor)
      : ((shooter.rebirths || 0) > 0 ? "#fbbf24" : st.color);
    const ownerIdentifier = isPlayer ? myId : shooter.id;

    let baseAim = shooter.angle;
    if (isPlayer && now >= player.autoFireUntil) {
      baseAim = findSoftAimAngle(shooter.x, shooter.y, shooter.angle, shooter.stage, 28, 750);
    }

    const createOne = (angOffset, rSize = 6) => {
      const ang = baseAim + angOffset;
      const bObj = {
        x: shooter.x + Math.cos(ang) * (st.size * 0.7),
        y: shooter.y + Math.sin(ang) * (st.size * 0.7),
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        dmg, owner: ownerIdentifier, ownerStage: shooter.stage,
        isPlayer, isBot: !isPlayer, inArena: shooterInArena, color: col, r: rSize, life: 75
      };
      bullets.push(bObj);
      if (isPlayer) broadcastBullet(bObj);
    };

    if (st.weapon === "dual" || st.weapon === "dual_torpedo" || st.weapon === "dual_missile") {
      createOne(-0.08, 6);
      createOne(0.08, 6);
    } else if (st.weapon === "tri_laser" || st.weapon === "salvo" || st.weapon === "omega" || st.weapon === "god_ray") {
      createOne(-0.14, 7);
      createOne(0, 8);
      createOne(0.14, 7);
    } else {
      createOne(0, st.weapon === "cannon" || st.weapon === "heavy_cannon" ? 8 : 6);
    }
    if (isPlayer) playSfx("shoot");
  }

  function updateRebirthButton() {
    const rBtn = document.getElementById("rebirth-btn");
    if (!rBtn) return;
    if (player.rebirthReady && player.rebirths < 3) {
      rBtn.style.display = "flex";
    } else {
      rBtn.style.display = "none";
    }
  }

  function checkEvolution() {
    let leveledUp = false;
    while (player.stage < STAGES.length - 1 && player.xp >= STAGES[player.stage].xp) {
      player.xp -= STAGES[player.stage].xp;
      player.stage++;
      leveledUp = true;
    }

    if (leveledUp) {
      const st = STAGES[player.stage];
      player.maxHp = Math.round(st.hp * (1 + player.rebirths * 0.5));
      player.hp = player.maxHp;
      player.oxygen = 100;
      player.maxStageReached = Math.max(player.maxStageReached, player.stage + 1);
      playSfx("evo");
      spawnExplosion(player.x, player.y, "#fbbf24", 28);
      updateTargetsBar();

      // إخراج اللاعب فوراً إذا ارتقى لمستوى أعلى من حد الملاذ الآمن وهو بداخله
      if (!inChampionsArena) {
        SAFE_ZONES.forEach(sz => {
          if (player.stage > sz.maxStage) {
            const dist = Math.hypot(player.x - sz.x, player.y - sz.y);
            if (dist < sz.r + st.size) {
              const pushAng = Math.atan2(player.y - sz.y, player.x - sz.x);
              player.x = sz.x + Math.cos(pushAng) * (sz.r + st.size + 18);
              player.y = sz.y + Math.sin(pushAng) * (sz.r + st.size + 18);
              player.safeZoneEnterAt = null;
              player.currentSafeZoneId = null;
            }
          }
        });
      }

      saveProgress(false);

      if (player.stage === 19) {
        showBanner("🚨 وصلت للمستوى 20! اجمع 3 نجوم ⭐ لدخول ساحة الأبطال أو املأ الخبرة للترقية الذهبية!", "linear-gradient(135deg, #dc2626, #991b1b)");
      } else if (player.stage >= 6 && player.stage <= 9) {
        showBanner(`🌊 تطورت إلى: ${st.name} (مستوى ${player.stage + 1}) - انزل إلى المحيط!`, "linear-gradient(135deg, #0284c7, #0369a1)");
      } else {
        showBanner(`⚡ تطورت إلى: ${st.name} (مستوى ${player.stage + 1})`);
      }
    }

    if (player.stage === 19 && player.xp >= STAGES[19].xp && !player.rebirthReady && player.rebirths < 3) {
      player.rebirthReady = true;
      updateRebirthButton();
      playSfx("evo");
      showBanner(`👑 الترقية الذهبية #${player.rebirths + 1} جاهزة في الأعلى!`, "linear-gradient(135deg, #eab308, #b45309)");
    }
  }

  function updateTargetsBar() {
    const bar = document.getElementById("targets-bar");
    if (!bar) return;
    bar.innerHTML = "";
    if (player.stage > 0) {
      const preyImg = document.createElement("img");
      preyImg.src = encodeURI(STAGES[player.stage - 1].img);
      preyImg.className = "t-icon t-prey";
      preyImg.title = "فريسة سهلة";
      bar.appendChild(preyImg);
    }
    if (player.stage < STAGES.length - 1) {
      const dangerImg = document.createElement("img");
      dangerImg.src = encodeURI(STAGES[player.stage + 1].img);
      dangerImg.className = "t-icon t-danger";
      dangerImg.title = "احذر من هذا المستوى";
      bar.appendChild(dangerImg);
    }
  }

  const BOT_NAMES = ["صقر السماء", "كابتن عمر", "الذئب", "الجوكر", "النمر الأسود", "فارس", "الأمير", "الشبح", "النسر", "الأسطورة", "رعد", "برق", "كاسر", "القناص"];

  function spawnBot(savedBotState = null) {
    const stg = savedBotState ? Math.min(19, Math.max(0, savedBotState.stage || 0)) : 0;
    const reb = savedBotState ? Math.min(3, Math.max(0, savedBotState.rebirths || 0)) : 0;
    const st = STAGES[stg];
    const pos = findSafeSpawn(stg);
    const maxHpVal = Math.round(st.hp * (1 + reb * 0.5));
    return {
      id: "bot_" + Math.random().toString(36).substring(2, 9),
      name: (savedBotState && savedBotState.name) ? savedBotState.name : BOT_NAMES[Math.floor(Math.random() * BOT_NAMES.length)],
      x: pos.x, y: pos.y, vx: 0, vy: 0, angle: 0, facing: 1, grounded: false,
      stage: stg, rebirths: reb, hp: maxHpVal, maxHp: maxHpVal,
      xp: savedBotState ? (savedBotState.xp || 0) : 0,
      score: savedBotState ? (savedBotState.score || 0) : 0,
      stars: savedBotState ? Math.min(3, savedBotState.stars || 0) : 0,
      inArena: false, arenaPrepUntil: 0, arenaEnteredAt: 0,
      safeZoneEnterAt: null, safeZoneCooldownUntil: 0, currentSafeZoneId: null,
      lastShot: 0, aiTimer: 0, targetAngle: 0, strafeDir: Math.random() < 0.5 ? 1 : -1,
      oxygen: 100, crateBag: [], lastSkillAt: 0,
      frozenUntil: 0, slowedUntil: 0, shieldUntil: 0
    };
  }

  function checkBotProgression(bot) {
    while (bot.stage < STAGES.length - 1 && bot.xp >= STAGES[bot.stage].xp) {
      bot.xp -= STAGES[bot.stage].xp;
      bot.stage++;
      const st = STAGES[bot.stage];
      bot.maxHp = Math.round(st.hp * (1 + (bot.rebirths || 0) * 0.5));
      bot.hp = bot.maxHp;
      bot.oxygen = 100;
    }

    if (bot.stage === 19 && bot.xp >= STAGES[19].xp && (bot.rebirths || 0) < 3 && !bot.inArena) {
      bot.rebirths = (bot.rebirths || 0) + 1;
      bot.stars = 0;
      bot.xp = 0;
      if (bot.rebirths === 1) bot.stage = 13;
      else if (bot.rebirths === 2) bot.stage = 15;
      else bot.stage = 17;

      const st = STAGES[bot.stage];
      bot.maxHp = Math.round(st.hp * (1 + bot.rebirths * 0.5));
      bot.hp = bot.maxHp;
      spawnExplosion(bot.x, bot.y, "#fbbf24", 18);
    }
  }

  function balanceBotsWithHumans() {
    if (!gameRunning) return;
    const humanCount = Object.keys(remotePlayers).length + 1;
    const targetBotCount = Math.max(0, MAX_ROOM_PLAYERS - humanCount);

    while (bots.length > targetBotCount) {
      let removeIdx = -1;
      let maxD = -1;
      for (let i = 0; i < bots.length; i++) {
        if (bots[i].inArena || bots[i].id === globalKing.uid) continue;
        const d = Math.hypot(bots[i].x - player.x, bots[i].y - player.y);
        if (d > maxD) {
          maxD = d;
          removeIdx = i;
        }
      }
      if (removeIdx === -1) break;
      bots.splice(removeIdx, 1);
    }

    while (bots.length < targetBotCount) {
      bots.push(spawnBot());
    }
  }

  function findSafeSpawn(targetStage) {
    const st = STAGES[targetStage] || STAGES[0];
    let bestX = 1500, bestY = getTerrainY(1500) - st.size * 0.45;
    let bestScore = -999999;

    for (let attempt = 0; attempt < 25; attempt++) {
      // استبعاد منطقة البركان (x > 8750) من التولد العشوائي حتى لا يظهر اللاعب فوق التنين
      let cx = 300 + Math.random() * 8300;
      if (st.env === "infantry" || st.env === "tank" || st.env === "amphib") cx = 300 + Math.random() * 2100;
      else if (st.env === "sea") cx = 3400 + Math.random() * 3200;

      const gy = getTerrainY(cx);
      let cy = gy - st.size * 0.45;
      if (st.env === "sea") cy = Math.max(SEA_LEVEL + 70, gy - 80);
      else if (st.env === "air" || st.env === "space") cy = 280 + Math.random() * 620;

      let minDist = 99999;
      let dangerPenalty = 0;

      bots.forEach(b => {
        if (b.inArena) return;
        const d = Math.hypot(b.x - cx, b.y - cy);
        if (d < minDist) minDist = d;
        if (d < 650 && b.stage > targetStage) dangerPenalty += 5000;
      });
      Object.values(remotePlayers).forEach(rp => {
        const d = Math.hypot(rp.x - cx, rp.y - cy);
        if (d < minDist) minDist = d;
        if (d < 650 && rp.stage > targetStage) dangerPenalty += 5000;
      });

      const score = minDist - dangerPenalty;
      if (score > bestScore) {
        bestScore = score;
        bestX = cx;
        bestY = cy;
      }
    }
    return { x: bestX, y: bestY };
  }
  function sendBotToArena(bot, isDefending = false) {
    bot.inArena = true;
    bot.arenaPrepUntil = Date.now() + 3000;
    bot.arenaEnteredAt = Date.now();
    bot.shieldUntil = Date.now() + 4500;
    bot.safeZoneEnterAt = null;
    bot.currentSafeZoneId = null;
    bot.x = isDefending ? 6300 : (4300 + Math.random() * 1800);
    bot.y = 550 + Math.random() * 350;
    bot.vx = 0;
    bot.vy = 0;
    bot.hp = bot.maxHp;
    bot.oxygen = 100;
  }

  function handleKingChallenge(challengerId, challengerName, isBotChallenger) {
    if (globalKing.uid && globalKing.uid.startsWith("bot_")) {
      const kingBot = bots.find(b => b.id === globalKing.uid);
      if (botDefenseTimer) clearTimeout(botDefenseTimer);

      if (kingBot && kingBot.hp > 0 && !kingBot.inArena) {
        if (!isBotChallenger) {
          showBanner(`⏳ تم استدعاء الملك (${kingBot.name}) للدفاع عن عرشه أمامك...`, "linear-gradient(135deg, #7c3aed, #db2777)");
        }
        botDefenseTimer = setTimeout(() => {
          const acceptsDefense = Math.random() < 0.80 && kingBot.hp > 0;
          if (acceptsDefense) {
            sendBotToArena(kingBot, true);
            if (!isBotChallenger) {
              showBanner(`🛡️ الملك (${kingBot.name}) قبل التحدي ودخل الساحة لمواجهتك!`, "linear-gradient(135deg, #dc2626, #991b1b)");
            }
          } else {
            if (kingRef) kingRef.set({ uid: "none", name: "لا يوجد ملك بعد", stars: 0, defenses: 0 });
            globalKing = { uid: "none", name: "لا يوجد ملك بعد", stars: 0, defenses: 0, isPlayer: false };
            updateKingBanner();
            if (!isBotChallenger) {
              showBanner(`🏳️ الملك (${kingBot.name}) تنازل عن العرش! انتظر ثوانٍ للتتويج...`, "linear-gradient(135deg, #059669, #047857)");
            }
          }
        }, 2500);
      } else {
        if (kingRef) kingRef.set({ uid: "none", name: "لا يوجد ملك بعد", stars: 0, defenses: 0 });
        globalKing = { uid: "none", name: "لا يوجد ملك بعد", stars: 0, defenses: 0, isPlayer: false };
        updateKingBanner();
      }
    }
  }

  function enterChampionsArena(isKingDefending = false) {
    inChampionsArena = true;
    arenaPrepUntil = Date.now() + 3000;
    arenaSoloStartAt = Date.now();
    player.shieldUntil = Math.max(player.shieldUntil, Date.now() + 4500);
    player.safeZoneEnterAt = null;
    player.currentSafeZoneId = null;
    bullets.length = 0;
    mines.length = 0;

    if (isOnline && playersRef) {
      playersRef.child(myId).remove().catch(() => {});
    }

    const onlineCount = Object.keys(arenaChallengers).filter(uid => uid !== myId).length;
    const spawnPoints = [
      { x: 4200, y: 650 },
      { x: 6400, y: 650 },
      { x: 4700, y: 400 },
      { x: 5900, y: 400 },
      { x: 5300, y: 900 }
    ];

    const myPt = spawnPoints[onlineCount % spawnPoints.length];
    player.x = myPt.x;
    player.y = myPt.y;
    player.vx = 0;
    player.vy = 0;
    player.facing = 1;
    player.maxHp = Math.round(STAGES[player.stage].hp * (1 + player.rebirths * 0.5));
    player.hp = player.maxHp;
    player.oxygen = 100;

    syncMyPlayerData(true);
    playSfx("evo");

    if (!isKingDefending) {
      handleKingChallenge(myId, player.name, false);
    }

    showBanner(
      isKingDefending ? "🛡️ دخلت الساحة الموحدة للدفاع عن عرشك! (3ث استعداد)" : "🏆 دخلت ساحة الأبطال! بانتظار استجابة الملك أو التتويج (3ث)",
      "linear-gradient(135deg, #7c3aed, #db2777)"
    );
  }

  function triggerRoyalSummon(challengerName, challengerUid = "challenger") {
    if (!globalKing.isPlayer || inChampionsArena || !gameRunning || player.watchingAd) return;
    const modal = document.getElementById("summon-modal");
    const sText = document.getElementById("summon-text");
    if (!modal || !sText || modal.style.display === "block") return;

    sText.innerHTML = `المبارز (${challengerName}) دخل ساحة الأبطال! هل تريد المحافظة على اللقب؟ أمامك <span id="summon-timer">15</span> ثانية:`;
    modal.style.display = "block";
    playSfx("evo");

    let timeLeft = 15;
    if (summonInterval) clearInterval(summonInterval);
    summonInterval = setInterval(() => {
      timeLeft--;
      const tSpan = document.getElementById("summon-timer");
      if (tSpan) tSpan.innerText = timeLeft;
      if (timeLeft <= 0) {
        clearInterval(summonInterval);
        modal.style.display = "none";
        if (kingRef) {
          kingRef.onDisconnect().cancel().catch(() => {});
          kingRef.set({ uid: challengerUid, name: challengerName, stars: 3, defenses: 0 });
        }
        showBanner(`👑 انتهى الوقت! توج (${challengerName}) ملكاً جديداً للعبة!`, "linear-gradient(135deg, #dc2626, #991b1b)");
      }
    }, 1000);
  }

  const defendBtn = document.getElementById("defend-btn");
  if (defendBtn) {
    defendBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      if (summonInterval) clearInterval(summonInterval);
      const modal = document.getElementById("summon-modal");
      if (modal) modal.style.display = "none";
      enterChampionsArena(true);
    });
  }

  const forfeitBtn = document.getElementById("forfeit-btn");
  if (forfeitBtn) {
    forfeitBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      if (summonInterval) clearInterval(summonInterval);
      const modal = document.getElementById("summon-modal");
      if (modal) modal.style.display = "none";
      if (kingRef) {
        kingRef.onDisconnect().cancel().catch(() => {});
        kingRef.set({ uid: "none", name: "لا يوجد ملك بعد", stars: 0, defenses: 0 });
      }
      showBanner("🏳️ تنازلت عن اللقب وأصبح العرش شاغراً.", "linear-gradient(135deg, #475569, #1e293b)");
    });
  }

  const rebirthBtn = document.getElementById("rebirth-btn");
  if (rebirthBtn) {
    rebirthBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      if (!player.rebirthReady || player.rebirths >= 3) return;
      player.rebirths++;
      player.rebirthReady = false;
      player.stars = 0;

      if (player.rebirths === 1) player.stage = 13;
      else if (player.rebirths === 2) player.stage = 15;
      else player.stage = 17;

      player.xp = 0;
      const safePos = findSafeSpawn(player.stage);
      player.x = safePos.x;
      player.y = safePos.y;
      player.vx = 0;
      player.vy = 0;
      player.maxHp = Math.round(STAGES[player.stage].hp * (1 + player.rebirths * 0.5));
      player.hp = player.maxHp;
      player.oxygen = 100;

      updateRebirthButton();
      updateTargetsBar();
      saveProgress(false);
      playSfx("evo");

      const msg = player.rebirths === 3
        ? `👑 الترقية الذهبية الأخيرة (#3)! انطلقت من المستوى ${player.stage + 1} بأقصى قوة!`
        : `👑 ترقية ذهبية #${player.rebirths}! انطلقت مباشرة من المستوى ${player.stage + 1}!`;
      showBanner(msg, "linear-gradient(135deg, #eab308, #b45309)");
    });
  }

  // استرجاع وحفظ حالة الغرفة (البوتات والزعماء) بدون استنزاف الباقة
  async function loadRoomWorldState(targetRoomRef) {
    if (!isOnline || !targetRoomRef) return null;
    try {
      const snap = await targetRoomRef.child("worldState").once("value");
      const val = snap.val();
      if (!val || !val.bots) return null;
      return val;
    } catch (e) {
      return null;
    }
  }

  let lastWorldStateSave = 0;
  function saveRoomWorldStateIfHost() {
    if (!isOnline || !roomRef || !gameRunning || inChampionsArena) return;
    const now = Date.now();
    if (now - lastWorldStateSave < 25000) return; // كل 25 ثانية فقط لتوفير الباقة
    lastWorldStateSave = now;

    // المضيف هو صاحب أقل معرّف أبجدي بين اللاعبين المتصلين حالياً في الغرفة
    const activeIds = [myId, ...Object.keys(remotePlayers)].sort();
    if (activeIds[0] !== myId) return;

    const compactBots = bots.slice(0, 24).map(b => ({
      n: b.name,
      s: b.stage,
      r: b.rebirths || 0,
      x: Math.round(b.xp || 0),
      c: Math.round(b.score || 0),
      t: b.stars || 0
    }));

    const compactBosses = {};
    bosses.forEach(bs => {
      compactBosses[bs.id] = {
        hp: Math.max(0, Math.round(bs.hp)),
        alive: bs.alive
      };
    });

    roomRef.child("worldState").set({
      bots: compactBots,
      bosses: compactBosses,
      ts: now
    }).catch(() => {});
  }

  async function findAvailableRoom() {
    if (!isOnline || !db) return "room_1";
    const now = Date.now();
    for (let r = 1; r <= 20; r++) {
      const rName = "room_" + r;
      try {
        const snap = await db.ref(`rooms/${rName}/players`).once("value");
        const data = snap.val() || {};
        let activeCount = 0;
        Object.keys(data).forEach(k => {
          if (k !== myId && now - (data[k].ts || 0) < 12000) activeCount++;
        });
        if (activeCount < MAX_ROOM_PLAYERS) return rName;
      } catch (e) {
        return "room_1";
      }
    }
    return "room_1";
  }

  async function connectOnlineRoom() {
    if (!isOnline || !db) return;
    if (!onlineListenersAttached) {
      myRoom = await findAvailableRoom();
    }
    roomRef = db.ref(`rooms/${myRoom}`);
    playersRef = roomRef.child("players");
    bulletsRef = roomRef.child("bullets");
    minesRef = roomRef.child("mines");

    // استرجاع حالة البوتات والزعماء المحفوظة للغرفة إن وجدت
    const savedWorld = await loadRoomWorldState(roomRef);
    if (savedWorld && Array.isArray(savedWorld.bots) && savedWorld.bots.length > 0) {
      bots = savedWorld.bots.map(sb => spawnBot({
        name: sb.n, stage: sb.s, rebirths: sb.r, xp: sb.x, score: sb.c, stars: sb.t
      }));
      balanceBotsWithHumans();
      if (savedWorld.bosses) {
        bosses.forEach(bs => {
          const sb = savedWorld.bosses[bs.id];
          if (sb) {
            bs.alive = Boolean(sb.alive);
            bs.hp = sb.alive ? Math.max(100, sb.hp) : 0;
            if (!bs.alive) bs.respawnAt = Date.now() + 20000;
          }
        });
      }
    }

    if (!disconnectHooksSet) {
      disconnectHooksSet = true;
      playersRef.child(myId).onDisconnect().remove();
      if (arenaRoomRef) {
        arenaRoomRef.child(`players/${myId}`).onDisconnect().remove();
        arenaRoomRef.child(`hits/${myId}`).onDisconnect().remove();
        arenaRoomRef.child(`effects/${myId}`).onDisconnect().remove();
      }
      if (arenaQueueRef) arenaQueueRef.child(myId).onDisconnect().remove();
    }

    if (onlineListenersAttached) return;
    onlineListenersAttached = true;

    // استخدام child_added / child_changed / child_removed لتقليل استهلاك Firebase بنسبة 80%
    const handleRemoteUpdate = (snap) => {
      const k = snap.key;
      const p = snap.val();
      if (!k || k === myId) return;
      if (!p || typeof p.x !== "number" || typeof p.y !== "number" || Date.now() - (p.ts || 0) >= 12000 || p.watchingAd) {
        delete remotePlayers[k];
      } else {
        remotePlayers[k] = Object.assign(remotePlayers[k] || {}, p);
      }
      balanceBotsWithHumans();
    };
    playersRef.on("child_added", handleRemoteUpdate);
    playersRef.on("child_changed", handleRemoteUpdate);
    playersRef.on("child_removed", snap => {
      if (snap.key) delete remotePlayers[snap.key];
      balanceBotsWithHumans();
    });
    roomRef.child("drops").limitToLast(12).on("child_added", snap => {
      const d = snap.val();
      if (!d) return;
      if (Date.now() - (d.ts || 0) > 25000) {
        snap.ref.remove().catch(() => {});
        return;
      }
      if (inChampionsArena) return;
      const spaceLeft = Math.max(0, MAX_ORBS - orbs.length);
      const num = Math.min(d.count || 6, spaceLeft);
      for (let i = 0; i < num; i++) {
        orbs.push(spawnOrb(
          d.x + (Math.random() - 0.5) * 110,
          d.y + (Math.random() - 0.5) * 70,
          d.val || 85,
          true,
          true
        ));
      }
    });

    const attachMineStream = (mRef, isArenaStream) => {
      if (!mRef) return;
      mRef.limitToLast(15).on("child_added", snap => {
        const m = snap.val();
        if (!m || m.owner === myId || lastProcessedMineIds.has(m.id)) return;
        if (Date.now() > (m.expiresAt || 0)) {
          snap.ref.remove().catch(() => {});
          return;
        }
        lastProcessedMineIds.add(m.id);
        if (lastProcessedMineIds.size > 100) {
          const first = lastProcessedMineIds.values().next().value;
          lastProcessedMineIds.delete(first);
        }
        mines.push({
          x: m.x, y: m.y, dmg: m.dmg, owner: m.owner,
          ownerStage: m.ownerStage || 0, inArena: Boolean(isArenaStream),
          armedAt: m.armedAt || Date.now(), expiresAt: m.expiresAt || (Date.now() + 30000),
          pulse: 0
        });
      });
    };

    attachMineStream(minesRef, false);
    if (arenaRoomRef) attachMineStream(arenaRoomRef.child("mines"), true);

    const attachBulletStream = (refToListen, isArenaStream) => {
      if (!refToListen) return;
      refToListen.limitToLast(20).on("child_added", snap => {
        const b = snap.val();
        if (!b || b.owner === myId || lastProcessedBulletIds.has(b.id)) return;
        if (isArenaStream !== inChampionsArena) return;
        if (Date.now() - (b.ts || 0) > 2000) return;
        lastProcessedBulletIds.add(b.id);
        if (lastProcessedBulletIds.size > 150) {
          const first = lastProcessedBulletIds.values().next().value;
          lastProcessedBulletIds.delete(first);
        }
        bullets.push({
          x: b.x, y: b.y, vx: b.vx, vy: b.vy,
          dmg: b.dmg, owner: b.owner, ownerStage: b.ownerStage || 0,
          isPlayer: false, isRemotePlayer: true, inArena: isArenaStream,
          color: b.color || "#f87171", r: b.r || 6, life: 75, isHoming: !!b.isHoming
        });
      });
    };

    attachBulletStream(bulletsRef, false);
    if (arenaRoomRef) {
      attachBulletStream(arenaRoomRef.child("bullets"), true);
      const handleArenaPlayerUpdate = (snap) => {
        const k = snap.key;
        const p = snap.val();
        if (!k || k === myId) return;
        if (!p || typeof p.x !== "number" || typeof p.y !== "number" || Date.now() - (p.ts || 0) >= 12000 || p.watchingAd) {
          delete arenaPlayers[k];
        } else {
          arenaPlayers[k] = Object.assign(arenaPlayers[k] || {}, p);
        }
      };
      arenaRoomRef.child("players").on("child_added", handleArenaPlayerUpdate);
      arenaRoomRef.child("players").on("child_changed", handleArenaPlayerUpdate);
      arenaRoomRef.child("players").on("child_removed", snap => {
        if (snap.key) delete arenaPlayers[snap.key];
      });
    }

    const attachHitListener = (hRef) => {
      if (!hRef) return;
      hRef.onDisconnect().remove();
      hRef.on("child_added", snap => {
        const hit = snap.val();
        snap.ref.remove().catch(() => {});
        if (!hit || !gameRunning || player.hp <= 0 || player.watchingAd) return;

        // استقبال تأكيد القتل الدقيق من جهاز الخصم
        if (hit.type === "killConfirm") {
          const victimStage = hit.victimStage || 0;
          const isReverseKill = player.stage < victimStage;
          const dropInfo = getEntityDropStats(victimStage, isReverseKill);
          player.xp += dropInfo.instantXp;
          player.kills++;
          player.streakCount++;
          player.score += (victimStage + 1) * 140 * (isReverseKill ? 2 : 1) + dropInfo.instantXp;
          advanceQuest("kills", 1);
          checkEvolution();
          spawnFloatingText(player.x, player.y - 40, `+${dropInfo.instantXp} XP ⚡`, "#4ade80", 17);
          if (isReverseKill) showBanner("🔥 صيد عكسي مؤكد! حصلت على 60% خبرة فورية + نجوم!");
          if (player.stage === 19 && !inChampionsArena) {
            player.stars = Math.min(3, player.stars + 1);
            showBanner(`⭐ حصلت على نجمة أبطال (${player.stars}/3)!`);
            if (player.stars >= 3 && !globalKing.isPlayer) enterChampionsArena(false);
          }
          return;
        }

        if (Date.now() <= player.shieldUntil) return;
        if (getActiveSafeZone(player.x, player.y, player.stage, inChampionsArena, player)) return;
        const attackerStage = hit.ownerStage || 0;
        if (attackerStage >= 14 && player.stage <= 7) return;

        const dmgVal = hit.dmg || 20;
        player.hp -= dmgVal;
        if (hit.from) lastDamageSource = hit.from;

        if (hit.pushX || hit.pushY) {
          player.x += hit.pushX || 0;
          player.y = Math.min(getTerrainY(player.x) - STAGES[player.stage].size * 0.45, player.y + (hit.pushY || 0));
        }

        screenShake = 5;
        if (Date.now() - player.lastHurtSfx > 250) {
          player.lastHurtSfx = Date.now();
          playSfx("hurt");
        }
        spawnFloatingText(player.x, player.y - 25, `-${Math.round(dmgVal)}`, "#ef4444");
        spawnExplosion(player.x, player.y, "#ef4444", 8);
      });
    };

    attachHitListener(roomRef.child(`hits/${myId}`));
    if (arenaRoomRef) attachHitListener(arenaRoomRef.child(`hits/${myId}`));

    const attachEffectListener = (eRef) => {
      if (!eRef) return;
      eRef.onDisconnect().remove();
      eRef.on("value", snap => {
        const eff = snap.val();
        if (!eff || Date.now() > eff.until || player.watchingAd) return;
        if (getActiveSafeZone(player.x, player.y, player.stage, inChampionsArena, player)) {
          eRef.remove().catch(() => {});
          return;
        }
        if (eff.type === "freeze") {
          player.frozenUntil = eff.until;
          showBanner("❄️ تم تجميدك بواسطة لاعب قريب!");
        } else if (eff.type === "slow") {
          player.slowedUntil = eff.until;
          showBanner("⏳ تم تبطيء حركتك بواسطة لاعب قريب!");
        }
        eRef.remove().catch(() => {});
      });
    };

    attachEffectListener(roomRef.child(`effects/${myId}`));
    if (arenaRoomRef) attachEffectListener(arenaRoomRef.child(`effects/${myId}`));

    if (kingRef) {
      kingRef.on("value", snap => {
        if (snap.exists()) {
          const val = snap.val();
          const wasMe = globalKing.isPlayer;
          globalKing = {
            uid: val.uid || "none",
            name: val.name || "لا يوجد ملك بعد",
            stars: val.stars || 0,
            defenses: val.defenses || 0,
            isPlayer: val.uid === myId
          };
          if (globalKing.isPlayer && !wasMe) {
            kingRef.onDisconnect().set({ uid: "none", name: "لا يوجد ملك بعد", stars: 0, defenses: 0 }).catch(() => {});
          }
          updateKingBanner();
        }
      });
    }

    if (arenaQueueRef) {
      arenaQueueRef.on("value", snap => {
        const data = snap.val() || {};
        const now = Date.now();
        arenaChallengers = {};
        Object.entries(data).forEach(([uid, info]) => {
          if (info && now - info.ts < 15000) {
            arenaChallengers[uid] = info;
            if (uid !== myId && globalKing.isPlayer && !inChampionsArena && gameRunning) {
              triggerRoyalSummon(info.name, uid);
            }
          }
        });
      });
    }
  }

  let lastSync = 0;
  function syncMyPlayerData(force = false) {
    if (!isOnline || !gameRunning) return;
    const now = Date.now();
    // تقليل التحديث الدوري إلى 350ms لتوفير استهلاك البيانات دون التأثير على السلاسة
    if (!force && now - lastSync < 350) return;
    lastSync = now;

    const payload = {
      name: player.name,
      room: myRoom,
      x: Math.round(player.x),
      y: Math.round(player.y),
      angle: Number(player.angle.toFixed(2)),
      stage: player.stage,
      rebirths: player.rebirths,
      stars: player.stars,
      hp: Math.round(player.hp),
      maxHp: Math.round(player.maxHp),
      score: Math.round(player.score),
      skinColor: player.skinColor,
      stealth: now < player.stealthUntil || player.watchingAd,
      shield: now < player.shieldUntil || player.watchingAd || Boolean(getActiveSafeZone(player.x, player.y, player.stage, inChampionsArena, player)),
      watchingAd: player.watchingAd,
      inArena: inChampionsArena,
      ts: now
    };

    if (inChampionsArena) {
      if (arenaRoomRef) arenaRoomRef.child(`players/${myId}`).set(payload);
    } else {
      if (playersRef) playersRef.child(myId).set(payload);
      if (arenaRoomRef) arenaRoomRef.child(`players/${myId}`).remove().catch(() => {});
    }

    if (arenaQueueRef) {
      if (inChampionsArena && !player.watchingAd) {
        arenaQueueRef.child(myId).set({ name: player.name, stage: player.stage, ts: now });
      } else {
        arenaQueueRef.child(myId).remove().catch(() => {});
      }
    }
  }

  let joy = { active: false, id: null, sx: 0, sy: 0, dx: 0, dy: 0 };
  let aim = { active: false, id: null, sx: 0, sy: 0, dx: 0, dy: 0 };
  let keys = {};
  let isMouseMode = false;
  let mouseScreenX = width / 2, mouseScreenY = height / 2;

  window.addEventListener("keydown", e => {
    keys[e.key.toLowerCase()] = true;
    if (e.code === "Space") activateSpecialSkill();
  });
  window.addEventListener("keyup", e => { keys[e.key.toLowerCase()] = false; });

  const aimPad = document.getElementById("aim-pad");
  if (aimPad) {
    aimPad.addEventListener("touchstart", e => {
      e.preventDefault(); e.stopPropagation();
      isMouseMode = false;
      const t = e.changedTouches[0];
      aim = { active: true, id: t.identifier, sx: t.clientX, sy: t.clientY, dx: 0, dy: 0 };
    }, { passive: false });
  }

  if (canvas) {
    canvas.addEventListener("touchstart", e => {
      isMouseMode = false;
      for (const t of e.changedTouches) {
        if (t.clientX < width * 0.5 && !joy.active) {
          joy = { active: true, id: t.identifier, sx: t.clientX, sy: t.clientY, dx: 0, dy: 0 };
        } else if (t.clientX >= width * 0.5 && !aim.active) {
          aim = { active: true, id: t.identifier, sx: t.clientX, sy: t.clientY, dx: 0, dy: 0 };
        }
      }
    }, { passive: true });

    canvas.addEventListener("mousemove", e => {
      if (!gameRunning) return;
      isMouseMode = true;
      mouseScreenX = e.clientX;
      mouseScreenY = e.clientY;
    });
    canvas.addEventListener("mousedown", () => { if (gameRunning) { isMouseMode = true; aim.active = true; } });
  }

  window.addEventListener("touchmove", e => {
    for (const t of e.changedTouches) {
      if (joy.active && t.identifier === joy.id) {
        joy.dx = t.clientX - joy.sx;
        joy.dy = t.clientY - joy.sy;
      }
      if (aim.active && t.identifier === aim.id) {
        aim.dx = t.clientX - aim.sx;
        aim.dy = t.clientY - aim.sy;
        if (Math.hypot(aim.dx, aim.dy) > 6) player.angle = Math.atan2(aim.dy, aim.dx);
      }
    }
  }, { passive: true });

  window.addEventListener("touchend", e => {
    for (const t of e.changedTouches) {
      if (joy.active && t.identifier === joy.id) joy = { active: false, id: null, sx: 0, sy: 0, dx: 0, dy: 0 };
      if (aim.active && t.identifier === aim.id) aim = { active: false, id: null, sx: 0, sy: 0, dx: 0, dy: 0 };
    }
  });
  window.addEventListener("mouseup", () => { aim.active = false; });

  const zoomInBtn = document.getElementById("zoom-in-btn");
  if (zoomInBtn) zoomInBtn.addEventListener("click", (e) => { e.stopPropagation(); camera.manualZoom = Math.min(1.4, camera.manualZoom + 0.15); });
  const zoomOutBtn = document.getElementById("zoom-out-btn");
  if (zoomOutBtn) zoomOutBtn.addEventListener("click", (e) => { e.stopPropagation(); camera.manualZoom = Math.max(0.65, camera.manualZoom - 0.15); });
  const autoAdBtn = document.getElementById("auto-ad-btn");
  if (autoAdBtn) {
    autoAdBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      if (!gameRunning || player.watchingAd) return;
      if (Date.now() < player.autoFireUntil) return;
      showRewardedAd(() => {
        player.autoFireUntil = Date.now() + 25000;
        showBanner("🎯 التصويب وإطلاق النار التلقائي مفعل (25 ثانية)!");
      });
    });
  }
  // إنشاء نافذة اختيار (استكمال اللعب / بدء جديد) عند عمل Restart للصفحة
  function initResumePrompt() {
    const activeRun = JSON.parse(localStorage.getItem("aeroEvoActiveRun") || "null");
    const playBtnEl = document.getElementById("play-btn");
    if (!activeRun || !playBtnEl || activeRun.stage <= 0) return;

    const stName = (STAGES[activeRun.stage] && STAGES[activeRun.stage].name) || "متقدم";
    playBtnEl.innerText = `🔄 استكمال التقدم (مستوى ${activeRun.stage + 1} - ${stName})`;

    const newRunBtn = document.createElement("button");
    newRunBtn.id = "fresh-start-btn";
    newRunBtn.innerText = "🆕 بدء لعبة جديدة من المستوى 1";
    Object.assign(newRunBtn.style, {
      marginTop: "10px", padding: "10px 18px", borderRadius: "12px",
      border: "1px solid #94a3b8", background: "rgba(30, 41, 59, 0.9)",
      color: "#f8fafc", fontWeight: "bold", fontSize: "14px", cursor: "pointer",
      display: "block", width: "100%", maxWidth: "280px", marginInline: "auto"
    });
    newRunBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      localStorage.removeItem("aeroEvoActiveRun");
      newRunBtn.remove();
      playBtnEl.innerText = "🚀 ابدأ المعركة";
      startGame("fresh");
    });

    if (playBtnEl.parentNode) {
      playBtnEl.parentNode.insertBefore(newRunBtn, playBtnEl.nextSibling);
    }
  }
  initResumePrompt();

  async function startGame(reviveMode = "none") {
    try { enterFullscreenAndLandscape(); } catch (e) {}
    const nameInputEl = document.getElementById("player-name");
    const rawName = nameInputEl ? nameInputEl.value.trim() : "";
    if (rawName) {
      player.name = Array.from(rawName).slice(0, 14).join("");
    }

    const startScr = document.getElementById("start-screen");
    const goScr = document.getElementById("gameover-screen");
    const sModal = document.getElementById("summon-modal");
    const hudEl = document.getElementById("hud");
    const freshBtn = document.getElementById("fresh-start-btn");
    if (startScr) startScr.style.display = "none";
    if (goScr) goScr.style.display = "none";
    if (sModal) sModal.style.display = "none";
    if (freshBtn) freshBtn.remove();
    if (hudEl) hudEl.style.display = "flex";

    inChampionsArena = false;
    lastDamageSource = null;

    if (reviveMode === "none" || reviveMode === "fresh") {
      player.stage = 0;
      player.rebirths = 0;
      player.stars = 0;
      player.rebirthReady = false;
      player.baseRevivesUsed = 0;
      player.xp = 0;
      player.score = 0;
      player.kills = 0;
      player.bossesDefeated = 0;
      player.maxStageReached = 1;
      player.crateBag = [];

      const activeRun = reviveMode === "fresh" ? null : JSON.parse(localStorage.getItem("aeroEvoActiveRun") || "null");
      if (reviveMode === "fresh") localStorage.removeItem("aeroEvoActiveRun");

      if (activeRun && activeRun.stage > 0) {
        player.stage = Math.min(19, activeRun.stage);
        player.xp = activeRun.xp || 0;
        player.score = activeRun.score || 0;
        player.rebirths = Math.min(3, activeRun.rebirths || 0);
        player.stars = Math.min(3, activeRun.stars || 0);
        player.baseRevivesUsed = activeRun.baseRevivesUsed || 0;
        player.kills = activeRun.kills || 0;
        player.bossesDefeated = activeRun.bossesDefeated || 0;
        if (activeRun.skinColor) player.skinColor = activeRun.skinColor;
        player.maxStageReached = player.stage + 1;
        assignNewQuest(activeRun.quest || null);
      } else {
        assignNewQuest();
      }
    } else if (reviveMode === "base") {
      player.baseRevivesUsed++;
    } else if (reviveMode === "star") {
      if (player.stars > 0) player.stars--;
    } else if (reviveMode === "half") {
      player.stage = Math.floor(player.stage / 2);
      player.xp = 0;
    }

    orbs = [];
    for (let i = 0; i < BASE_ORBS; i++) orbs.push(spawnOrb());

    crates = [];
    for (let i = 0; i < 16; i++) crates.push(spawnCrate());

    bots = [];
    for (let i = 0; i < MAX_ROOM_PLAYERS - 1; i++) bots.push(spawnBot());

    const safePos = findSafeSpawn(player.stage);
    const st = STAGES[player.stage];
    player.maxHp = Math.round(st.hp * (1 + player.rebirths * 0.5));
    player.hp = player.maxHp;
    player.oxygen = 100;
    player.x = safePos.x;
    player.y = safePos.y;
    player.vx = 0;
    player.vy = 0;
    player.grounded = false;
    player.watchingAd = false;
    player.wasInSafeZone = false;
    player.safeZoneEnterAt = null;
    player.safeZoneCooldownUntil = 0;
    player.currentSafeZoneId = null;
    player.lastEnvWarn = 0;
    player.streakCount = 0;
    player.streakBoostUntil = 0;
    player.shieldUntil = Date.now() + 2500;
    player.startTime = Date.now();
    player.trail = [];

    bullets = [];
    mines = [];
    shockwaves = [];
    particles = [];
    floatingTexts = [];

    updateCrateBagUI();
    updateTargetsBar();
    updateRebirthButton();
    updateKingBanner();
    updateFullscreenButton();
    saveProgress(false);

    if (!gameRunning) {
      gameRunning = true;
      await connectOnlineRoom();
      requestAnimationFrame(loop);
    } else {
      await connectOnlineRoom();
    }
  }

  const playBtn = document.getElementById("play-btn");
  if (playBtn) playBtn.addEventListener("click", (e) => { e.stopPropagation(); startGame("none"); });

  const respawnBtn = document.getElementById("respawn-btn");
  if (respawnBtn) {
    respawnBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      saveProgress(true);
      startGame("fresh");
    });
  }

  const reviveAdBtn = document.getElementById("revive-ad-btn");
  if (reviveAdBtn) {
    reviveAdBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      if (reviveAdBtn.disabled || player.watchingAd) return;
      reviveAdBtn.disabled = true;

      let mode = "half";
      if (player.baseRevivesUsed < 2) {
        mode = "base";
      } else if (player.stars > 0) {
        mode = "star";
      }

      showRewardedAd(() => {
        startGame(mode);
        if (mode === "base") {
          const left = 2 - player.baseRevivesUsed;
          showBanner(`🎬 استكملت من نفس مستواك! (متبقي ${left} محاولة أساسية)`);
        } else if (mode === "star") {
          showBanner(`🎬 استخدمت نجمة ⭐ للبقاء في نفس مستواك! (المتبقي: ${player.stars} ⭐)`);
        } else {
          showBanner(`🎬 عدت للمعركة بنصف مستواك (المستوى ${player.stage + 1})!`);
        }
      });
    });
  }

  function triggerGameOver() {
    if (!gameRunning) return;
    const wasInArena = inChampionsArena;
    gameRunning = false;
    inChampionsArena = false;

    localStorage.removeItem("aeroEvoActiveRun");
    updateFullscreenButton();

    // إرسال تأكيد القتل الدقيق للاعب الأونلاين الذي قتلك
    if (isOnline && lastDamageSource) {
      const killerHitRef = wasInArena
        ? (arenaRoomRef ? arenaRoomRef.child(`hits/${lastDamageSource}`) : null)
        : (roomRef ? roomRef.child(`hits/${lastDamageSource}`) : null);
      if (killerHitRef) {
        killerHitRef.push({
          type: "killConfirm",
          victimId: myId,
          victimStage: player.stage,
          ts: Date.now()
        });
      }
    }

    if (!wasInArena && isOnline && roomRef) {
      const dropInfo = getEntityDropStats(player.stage, false);
      const dropRef = roomRef.child("drops").push();
      dropRef.set({
        x: Math.round(player.x),
        y: Math.round(player.y),
        count: dropInfo.count,
        val: dropInfo.val,
        ts: Date.now()
      });
      setTimeout(() => { dropRef.remove().catch(() => {}); }, 30000);
    }

    if (isOnline && playersRef) playersRef.child(myId).remove().catch(() => {});
    if (isOnline && arenaRoomRef) arenaRoomRef.child(`players/${myId}`).remove().catch(() => {});
    if (isOnline && arenaQueueRef) arenaQueueRef.child(myId).remove().catch(() => {});
    if (wasInArena && globalKing.isPlayer && kingRef) {
      kingRef.onDisconnect().cancel().catch(() => {});
      kingRef.set({ uid: "none", name: "لا يوجد ملك بعد", stars: 0, defenses: 0 });
    }

    const survivedSec = Math.floor((Date.now() - player.startTime) / 1000);
    const hudEl = document.getElementById("hud");
    const goScr = document.getElementById("gameover-screen");
    const fStats = document.getElementById("final-stats");
    if (hudEl) hudEl.style.display = "none";
    if (goScr) goScr.style.display = "flex";
    if (fStats) {
      fStats.innerText = wasInArena
        ? "سقطت في ساحة الأبطال! يمكنك الاستكمال أو البدء من المستوى 1."
        : `النقاط النهائية: ${Math.floor(player.score)} • النجوم: ${player.stars} ⭐`;
    }

    if (reviveAdBtn) {
      reviveAdBtn.disabled = false;
      reviveAdBtn.style.display = "inline-block";
      if (player.baseRevivesUsed < 2) {
        const remainingBase = 2 - player.baseRevivesUsed;
        reviveAdBtn.innerText = `🎬 شاهد إعلان وكمل من مستواك (${remainingBase} محاولة)`;
      } else if (player.stars > 0) {
        reviveAdBtn.innerText = `🎬 استكمال من مستواك مقابل نجمة ⭐ (${player.stars} متبقي)`;
      } else {
        const halfLvl = Math.floor(player.stage / 2) + 1;
        reviveAdBtn.innerText = `🎬 شاهد إعلان وكمل من نصف مستواك (مستوى ${halfLvl})`;
      }
    }

    const elLvl = document.getElementById("stat-max-lvl");
    const elKills = document.getElementById("stat-kills");
    const elBoss = document.getElementById("stat-bosses");
    const elTime = document.getElementById("stat-time");
    if (elLvl) elLvl.innerText = player.maxStageReached;
    if (elKills) elKills.innerText = player.kills;
    if (elBoss) elBoss.innerText = player.bossesDefeated;
    if (elTime) elTime.innerText = `${survivedSec}ث`;
  }

  function applyRealisticPhysics(ent, isPlayer, moveX, moveY, speedMult) {
    const st = STAGES[ent.stage];
    const inWater = ent.y > SEA_LEVEL;
    const entityInArena = isPlayer ? inChampionsArena : Boolean(ent.inArena);

    if (Math.abs(moveX) > 0.08) {
      const waterPenalty = (inWater && !entityInArena && (st.env === "infantry" || st.env === "tank")) ? 0.65 : 1.0;
      ent.vx += (moveX * st.speed * waterPenalty * speedMult - ent.vx) * 0.28;
      ent.facing = moveX > 0 ? 1 : -1;
    } else {
      ent.vx *= 0.82;
    }

    if (st.env === "infantry") {
      if (entityInArena) {
        const arenaFloor = 1350;
        ent.vy += 0.65;
        ent.x += ent.vx;
        ent.y += ent.vy;
        if (ent.y + st.size * 0.45 >= arenaFloor) {
          ent.y = arenaFloor - st.size * 0.45;
          ent.vy = 0;
          ent.grounded = true;
        }
      } else if (inWater) {
        ent.vy += (moveY * st.speed * 0.72 * speedMult - ent.vy) * 0.22;
        ent.x += ent.vx;
        ent.y += ent.vy;
        if (ent.y < SEA_LEVEL + 4 && moveY < 0) {
          ent.y = SEA_LEVEL + 4;
          ent.vy = 0;
        }
      } else {
        ent.vy += 0.68;
        ent.x += ent.vx;
        ent.y += ent.vy;
      }
    } else if (st.env === "tank") {
      if (entityInArena) {
        const arenaFloor = 1350;
        ent.vy += 0.75;
        ent.x += ent.vx;
        ent.y += ent.vy;
        if (ent.y + st.size * 0.45 >= arenaFloor) {
          ent.y = arenaFloor - st.size * 0.45;
          ent.vy = 0;
          ent.grounded = true;
        }
      } else if (inWater) {
        if (moveY < -0.45 && speedMult > 0) {
          ent.vy += (-3.4 * speedMult - ent.vy) * 0.16;
        } else {
          ent.vy += 0.42;
          if (ent.vy > 4.2) ent.vy = 4.2;
        }
        ent.x += ent.vx;
        ent.y += ent.vy;
      } else {
        ent.vy += 0.72;
        ent.x += ent.vx;
        ent.y += ent.vy;
      }
    } else if (st.env === "amphib") {
      if (inWater && !entityInArena) {
        ent.vy += (moveY * st.speed * speedMult - ent.vy) * 0.25;
      } else {
        ent.vy += 0.68;
      }
      ent.x += ent.vx;
      ent.y += ent.vy;
    } else if (st.env === "sea") {
      if (inWater || entityInArena) {
        ent.vy += (moveY * st.speed * speedMult - ent.vy) * 0.25;
      } else {
        ent.vy += 0.55;
        if (ent.grounded && (Math.abs(moveX) > 0.2 || moveY < -0.3) && speedMult > 0) {
          ent.vy = -8.5;
          const toSeaDir = ent.x < 5000 ? 1 : -1;
          ent.vx = (Math.abs(moveX) > 0.2 ? Math.sign(moveX) : toSeaDir) * (st.speed * 1.45);
          ent.grounded = false;
        }
      }
      ent.x += ent.vx;
      ent.y += ent.vy;
    } else {
      const waterSlow = (inWater && !entityInArena) ? 0.58 : 1.0;
      ent.vy += (moveY * st.speed * waterSlow * speedMult - ent.vy) * 0.25;
      ent.x += ent.vx;
      ent.y += ent.vy;
    }

    if (!entityInArena) {
      const now = Date.now();
      for (let i = 0; i < SAFE_ZONES.length; i++) {
        const sz = SAFE_ZONES[i];
        const dist = Math.hypot(ent.x - sz.x, ent.y - sz.y);
        const onCooldown = ent.safeZoneCooldownUntil && now < ent.safeZoneCooldownUntil;
        const alreadyInside = ent.currentSafeZoneId === sz.id;
        const isFull = !alreadyInside && getSafeZoneOccupancy(sz) >= 5;

        if ((ent.stage > sz.maxStage || onCooldown || isFull) && dist < sz.r + st.size * 0.5) {
          const pushAng = Math.atan2(ent.y - sz.y, ent.x - sz.x);
          ent.x = sz.x + Math.cos(pushAng) * (sz.r + st.size * 0.5 + 6);
          ent.y = sz.y + Math.sin(pushAng) * (sz.r + st.size * 0.5 + 6);
          if (isPlayer && (!ent.lastSzWarn || now - ent.lastSzWarn > 2500)) {
            ent.lastSzWarn = now;
            if (onCooldown) {
              const sec = Math.ceil((ent.safeZoneCooldownUntil - now) / 1000);
              showBanner(`⏳ ممنوع دخول الملاذ الآمن لمدة ${sec} ثانية!`);
            } else if (isFull) {
              showBanner("🚫 الملاذ الآمن مكتمل حالياً (5/5)!");
            }
          }
        }
      }

      const gy = getTerrainY(ent.x);
      const footY = ent.y + st.size * 0.45;
      const isGroundUnit = (st.env === "infantry" && !inWater) || st.env === "tank" || (st.env === "amphib" && !inWater);
      if (footY >= gy || (isGroundUnit && ent.vy >= 0 && gy - footY < 24 && gy - footY > -24)) {
        ent.y = gy - st.size * 0.45;
        ent.vy = 0;
        ent.grounded = true;
      } else {
        ent.grounded = false;
      }
    }

    const minX = entityInArena ? 3800 : 60;
    const maxX = entityInArena ? 6800 : (WORLD_WIDTH - 60);
    ent.x = Math.max(minX, Math.min(maxX, ent.x));
    ent.y = Math.max(80, Math.min(WORLD_HEIGHT - 60, ent.y));
  }
  function drawGoldStar(cx, cy, spikes, outerRadius, innerRadius, color) {
    if (!ctx) return;
    let rot = Math.PI / 2 * 3;
    const step = Math.PI / spikes;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx, cy - outerRadius);
    for (let i = 0; i < spikes; i++) {
      ctx.lineTo(cx + Math.cos(rot) * outerRadius, cy + Math.sin(rot) * outerRadius);
      rot += step;
      ctx.lineTo(cx + Math.cos(rot) * innerRadius, cy + Math.sin(rot) * innerRadius);
      rot += step;
    }
    ctx.lineTo(cx, cy - outerRadius);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = "#fffbeb";
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }

  let lastLbUpdate = 0;
  let frameTick = 0;
  let recentOnlineKills = new Set();

  function loop() {
    if (!gameRunning || !ctx) return;
    requestAnimationFrame(loop);
    frameTick++;
    const now = Date.now();
    const st = STAGES[player.stage];
    const activeRemotes = getActiveRemoteMap();

    if (isMouseMode) {
      const wx = (mouseScreenX - width / 2) / camera.zoom + camera.x;
      const wy = (mouseScreenY - height / 2) / camera.zoom + camera.y;
      player.angle = Math.atan2(wy - player.y, wx - player.x);
    }

    if (!player.watchingAd) {
      let moveX = 0, moveY = 0;
      if (keys["w"] || keys["arrowup"]) moveY -= 1;
      if (keys["s"] || keys["arrowdown"]) moveY += 1;
      if (keys["a"] || keys["arrowleft"]) moveX -= 1;
      if (keys["d"] || keys["arrowright"]) moveX += 1;
      if (joy.active && Math.hypot(joy.dx, joy.dy) > 8) {
        moveX = Math.max(-1, Math.min(1, joy.dx / 45));
        moveY = Math.max(-1, Math.min(1, joy.dy / 45));
        if (!aim.active && !isMouseMode && now >= player.autoFireUntil) player.angle = Math.atan2(joy.dy, joy.dx);
      }

      let speedMult = 1;
      if (now < player.frozenUntil) speedMult = 0;
      else if (now < player.slowedUntil) speedMult = 0.45;
      else if (now < player.overdriveUntil) speedMult = 1.35;

      applyRealisticPhysics(player, true, moveX, moveY, speedMult);

      const mySafeZone = getActiveSafeZone(player.x, player.y, player.stage, inChampionsArena, player);
      if (mySafeZone) {
        if (!player.wasInSafeZone) {
          player.wasInSafeZone = true;
          player.safeZoneEnterAt = now;
          player.currentSafeZoneId = mySafeZone.id;
          showBanner(`${mySafeZone.name} - محمي لمدة 20 ثانية!`);
        } else if (player.safeZoneEnterAt && now - player.safeZoneEnterAt >= 20000) {
          player.safeZoneCooldownUntil = now + 20000;
          player.safeZoneEnterAt = null;
          player.currentSafeZoneId = null;
          player.wasInSafeZone = false;
          const pushAng = Math.atan2(player.y - mySafeZone.y, player.x - mySafeZone.x);
          player.x = mySafeZone.x + Math.cos(pushAng) * (mySafeZone.r + st.size + 20);
          player.y = mySafeZone.y + Math.sin(pushAng) * (mySafeZone.r + st.size + 20);
          showBanner("⏰ انتهت مدة الملاذ الآمن (20ث)! ممنوع الدخول لمدة 20ث");
        }
        if (player.hp < player.maxHp) {
          player.hp = Math.min(player.maxHp, player.hp + 0.55);
        }
      } else {
        player.wasInSafeZone = false;
        player.safeZoneEnterAt = null;
        player.currentSafeZoneId = null;
      }

      const inWater = player.y > SEA_LEVEL;
      const outOfSea = player.y < SEA_LEVEL - 25;
      if (!inChampionsArena && !mySafeZone) {
        if (inWater && (st.env === "infantry" || st.env === "tank" || st.env === "air")) {
          player.oxygen = Math.max(0, player.oxygen - 0.22);
          if (now - player.lastEnvWarn > 4500) {
            player.lastEnvWarn = now;
            if (st.env === "tank") showBanner("⚠️ الدبابة تغرق! اصعد للأعلى واخرج إلى اليابسة بسرعة!", "linear-gradient(135deg, #dc2626, #991b1b)");
            else if (st.env === "air") showBanner("✈️ خطر الغرق! حلّق للأعلى واخرج من الماء بسرعة!", "linear-gradient(135deg, #dc2626, #991b1b)");
            else showBanner("⚠️ الأكسجين ينفد! اسبح واخرج من الماء بسرعة!", "linear-gradient(135deg, #dc2626, #991b1b)");
          }
          if (player.oxygen <= 0) player.hp -= 0.4;
        } else if (outOfSea && st.env === "sea") {
          player.oxygen = Math.max(0, player.oxygen - 0.16);
          if (now - player.lastEnvWarn > 4500) {
            player.lastEnvWarn = now;
            showBanner("🌊 أنت خارج الماء! عد إلى المحيط بسرعة!", "linear-gradient(135deg, #0284c7, #0369a1)");
          }
          if (player.oxygen <= 0) player.hp -= 0.35;
        } else {
          player.oxygen = Math.min(100, player.oxygen + 0.6);
        }
      } else {
        player.oxygen = 100;
      }

      if (player.hp < player.maxHp && player.hp > 0 && player.oxygen > 0) {
        player.hp += 0.05;
      }
      if (player.hp <= 0) { triggerGameOver(); return; }

      if (Math.hypot(player.vx, player.vy) > 1.2) {
        player.trail.push({ x: player.x, y: player.y, r: st.size * 0.28, alpha: 0.7 });
        if (player.trail.length > 18) player.trail.shift();
      }
      player.trail.forEach(tr => { tr.alpha *= 0.91; tr.r *= 0.95; });

      let fireRateMult = 1;
      if (now < player.overdriveUntil) fireRateMult *= 0.6;
      if (now < player.streakBoostUntil) fireRateMult *= 0.75;
      const fireInterval = st.fireRate * fireRateMult;

      if (!mySafeZone && (aim.active || keys["j"] || now < player.autoFireUntil) && now > player.frozenUntil && now - player.lastShot > fireInterval) {
        if (now < player.autoFireUntil) {
          let nearest = null, minD = 750;
          bots.forEach(b => {
            if (Boolean(b.inArena) !== Boolean(inChampionsArena)) return;
            if (getActiveSafeZone(b.x, b.y, b.stage, b.inArena, b)) return;
            if (player.stage >= 14 && b.stage <= 7) return;
            const d = Math.hypot(b.x - player.x, b.y - player.y);
            if (d < minD) { minD = d; nearest = b; }
          });
          Object.values(activeRemotes).forEach(rp => {
            if (!rp || typeof rp.x !== "number" || typeof rp.y !== "number") return;
            if (rp.stealth || rp.watchingAd) return;
            if (getActiveSafeZone(rp.x, rp.y, rp.stage || 0, inChampionsArena, rp)) return;
            if (player.stage >= 14 && (rp.stage || 0) <= 7) return;
            const d = Math.hypot(rp.x - player.x, rp.y - player.y);
            if (d < minD) { minD = d; nearest = rp; }
          });
          if (!inChampionsArena) {
            bosses.forEach(bs => { if (bs.alive) { const d = Math.hypot(bs.x - player.x, bs.y - player.y); if (d < minD) { minD = d; nearest = bs; } } });
          }
          if (nearest) player.angle = Math.atan2(nearest.y - player.y, nearest.x - player.x);
        }
        player.lastShot = now;
        fireSmartBullet(player, true);
      }

      if (!inChampionsArena) {
        const magnetR = now < player.magnetUntil ? 500 : (player.stage <= 4 ? 32 : 12);
        for (let i = orbs.length - 1; i >= 0; i--) {
          const o = orbs[i];
          if (o.expiresAt && now > o.expiresAt) {
            const wasVolcano = Boolean(o.isVolcano);
            orbs.splice(i, 1);
            if (wasVolcano) orbs.push(spawnOrb(undefined, undefined, undefined, false, false, true));
            continue;
          }
          const d = Math.hypot(player.x - o.x, player.y - o.y);
          if (now < player.magnetUntil && d < 500 && d > 10) {
            o.x += ((player.x - o.x) / d) * 11;
            o.y += ((player.y - o.y) / d) * 11;
          }
          if (d < st.size + o.r + (now < player.magnetUntil ? 15 : magnetR)) {
            const wasVolcano = Boolean(o.isVolcano);
            if (orbs.length > BASE_ORBS) orbs.splice(i, 1);
            else orbs[i] = spawnOrb(undefined, undefined, undefined, false, false, wasVolcano);
            player.xp += o.val;
            player.score += o.val;
            playSfx("orb");
            advanceQuest("orbs", 1);
            checkEvolution();
          }
        }

        for (let i = crates.length - 1; i >= 0; i--) {
          const c = crates[i];
          if (Math.hypot(player.x - c.x, player.y - c.y) < st.size + c.r + 10) {
            if (player.crateBag.length < 3) {
              player.crateBag.push(c.type);
              updateCrateBagUI();
              playSfx("orb");
              showBanner(`📦 حصلت على: ${c.type.icon} ${c.type.name}`);
            } else {
              player.xp += 150;
              player.score += 150;
              playSfx("orb");
              spawnFloatingText(player.x, player.y - 25, "+150 XP", "#38bdf8");
              showBanner("📦 الحقيبة ممتلئة! تحول الصندوق إلى +150 XP");
              checkEvolution();
            }
            advanceQuest("crates", 1);
            crates[i] = spawnCrate();
          }
        }
      }
    }

    let activeBoss = null;
    if (!inChampionsArena) {
      bosses.forEach(bs => {
        if (!bs.alive) {
          if (now > bs.respawnAt) {
            bs.alive = true;
            bs.hp = bs.maxHp;
            bs.x = bs.homeX;
            bs.y = bs.homeY;
          }
          return;
        }

        if (bs.id === "shark") {
          bs.x += bs.vx * bs.dir;
          if (Math.abs(bs.x - bs.homeX) > 850) bs.dir *= -1;
          bs.y = bs.homeY + Math.sin(now * 0.003) * 55;
        } else if (bs.id === "ufo") {
          bs.x += bs.vx * bs.dir;
          if (Math.abs(bs.x - bs.homeX) > 1050) bs.dir *= -1;
          bs.y = bs.homeY + Math.sin(now * 0.002) * 40;
        } else {
          bs.y = bs.homeY + Math.sin(now * 0.0025) * 20;
        }

        const distToPlayer = Math.hypot(player.x - bs.x, player.y - bs.y);
        if (!player.watchingAd && distToPlayer < 1100) activeBoss = bs;

        let bossTarget = null, minBT = 950;
        if (!player.watchingAd && now > player.stealthUntil && !getActiveSafeZone(player.x, player.y, player.stage, false, player) && distToPlayer < minBT) {
          minBT = distToPlayer;
          bossTarget = player;
        }
        bots.forEach(b => {
          if (b.inArena) return;
          if (getActiveSafeZone(b.x, b.y, b.stage, false, b)) return;
          const db = Math.hypot(b.x - bs.x, b.y - bs.y);
          if (db < minBT) { minBT = db; bossTarget = b; }
        });

        if (bossTarget) {
          if (bs.id === "shark" && now - bs.lastShot > 1700) {
            bs.lastShot = now;
            const ang = Math.atan2(bossTarget.y - bs.y, bossTarget.x - bs.x);
            for (let k = -1; k <= 1; k++) {
              bullets.push({
                x: bs.x, y: bs.y,
                vx: Math.cos(ang + k * 0.18) * 9, vy: Math.sin(ang + k * 0.18) * 9,
                dmg: 45, owner: "boss", isPlayer: false, isBoss: true, inArena: false, color: "#00f2fe", r: 9, life: 95
              });
            }
          } else if (bs.id === "dragon" && now - bs.lastShot > 1450) {
            bs.lastShot = now;
            const ang = Math.atan2(bossTarget.y - bs.y, bossTarget.x - bs.x);
            for (let k = -2; k <= 2; k++) {
              bullets.push({
                x: bs.x, y: bs.y,
                vx: Math.cos(ang + k * 0.22) * 10, vy: Math.sin(ang + k * 0.22) * 10,
                dmg: 85, owner: "boss", isPlayer: false, isBoss: true, inArena: false, color: "#f97316", r: 11, life: 100
              });
            }
          } else if (bs.id === "ufo" && now - bs.lastShot > 1300) {
            bs.lastShot = now;
            const rotOffset = (now * 0.001) % (Math.PI * 2);
            for (let k = 0; k < 12; k++) {
              const ang = rotOffset + (Math.PI * 2 / 12) * k;
              bullets.push({
                x: bs.x, y: bs.y,
                vx: Math.cos(ang) * 10.5, vy: Math.sin(ang) * 10.5,
                dmg: 140, owner: "boss", isPlayer: false, isBoss: true, inArena: false, color: "#e879f9", r: 12, life: 110
              });
            }
          }
        }

        if (bs.hp <= 0) {
          bs.alive = false;
          bs.respawnAt = now + 45000;
          if (bs.lastHitBy === myId) {
            player.bossesDefeated++;
            player.score += bs.maxHp * 0.5;
            showBanner(`🏆 هزمت ${bs.name}! التقط النجوم الذهبية وصناديق الأسلحة!`);
          }
          playSfx("boom");
          screenShake = 14;
          spawnExplosion(bs.x, bs.y, "#fbbf24", 45);

          for (let c = 0; c < bs.crateDrops; c++) {
            crates.push(spawnCrate(bs.x + (Math.random() - 0.5) * 180, bs.y - 30));
          }
          const spaceLeft = Math.max(0, MAX_ORBS - orbs.length);
          const dropCount = Math.min(bs.starDrops, spaceLeft);
          for (let s = 0; s < dropCount; s++) {
            orbs.push(spawnOrb(bs.x + (Math.random() - 0.5) * 200, bs.y - 40, 140, true, true));
          }
        }
      });
    }

    const bossHud = document.getElementById("boss-hud");
    const bossTitle = document.getElementById("boss-title");
    const bossHpBar = document.getElementById("boss-hp-bar");
    if (bossHud && bossTitle && bossHpBar) {
      if (activeBoss) {
        bossHud.style.display = "block";
        bossTitle.innerText = activeBoss.name;
        bossHpBar.style.width = `${Math.max(0, (activeBoss.hp / activeBoss.maxHp) * 100)}%`;
      } else {
        bossHud.style.display = "none";
      }
    }

    for (let i = mines.length - 1; i >= 0; i--) {
      const m = mines[i];
      m.pulse += 0.12;
      if (now > m.expiresAt) { mines.splice(i, 1); continue; }
      if (m.armedAt && now < m.armedAt) continue; // انتظار 0.8ث قبل تفعيل اللغم

      let detonated = false;
      if (m.owner !== myId && Boolean(m.inArena) === Boolean(inChampionsArena) && !player.watchingAd && now > player.shieldUntil) {
        if (!getActiveSafeZone(player.x, player.y, player.stage, inChampionsArena, player) && !((m.ownerStage || 0) >= 14 && player.stage <= 7)) {
          if (Math.hypot(player.x - m.x, player.y - m.y) < 65) {
            player.hp -= m.dmg;
            lastDamageSource = m.owner;
            spawnFloatingText(player.x, player.y - 25, `-${Math.round(m.dmg)}`, "#ef4444", 17);
            detonated = true;
          }
        }
      }

      if (!detonated) {
        bots.forEach(b => {
          if (!detonated && Boolean(b.inArena) === Boolean(m.inArena) && !getActiveSafeZone(b.x, b.y, b.stage, b.inArena, b) && Math.hypot(b.x - m.x, b.y - m.y) < 65) {
            if (!((m.ownerStage || 0) >= 14 && b.stage <= 7)) {
              b.hp -= m.dmg;
              b.lastHitBy = m.owner;
              spawnFloatingText(b.x, b.y - 25, `-${Math.round(m.dmg)}`, "#ef4444", 17);
              const pushAng = Math.atan2(b.y - m.y, b.x - m.x);
              b.x += Math.cos(pushAng) * 160;
              b.y = Math.min(getTerrainY(b.x) - STAGES[b.stage].size * 0.45, b.y + Math.sin(pushAng) * 160);
              detonated = true;
            }
          }
        });
      }

      if (!detonated && m.owner === myId && isOnline) {
        Object.keys(activeRemotes).forEach(pid => {
          const rp = activeRemotes[pid];
          if (!detonated && rp && typeof rp.x === "number" && !rp.watchingAd && !rp.shield && Math.hypot(rp.x - m.x, rp.y - m.y) < 65) {
            if (!getActiveSafeZone(rp.x, rp.y, rp.stage || 0, inChampionsArena, rp) && !((m.ownerStage || 0) >= 14 && (rp.stage || 0) <= 7)) {
              const hitTarget = getHitRefForTarget(pid);
              if (hitTarget) hitTarget.push({ dmg: Math.round(m.dmg), from: myId, ownerStage: m.ownerStage || 0 });
              spawnFloatingText(rp.x, rp.y - 25, `-${Math.round(m.dmg)}`, "#ef4444", 17);
              detonated = true;
            }
          }
        });
      }

      if (!detonated && !inChampionsArena && !m.inArena) {
        bosses.forEach(bs => {
          if (!detonated && bs.alive && Math.hypot(bs.x - m.x, bs.y - m.y) < bs.size * 0.7) {
            bs.hp -= m.dmg;
            bs.lastHitBy = m.owner;
            spawnFloatingText(bs.x, bs.y - 40, `-${Math.round(m.dmg)}`, "#ef4444", 18);
            detonated = true;
          }
        });
      }

      if (detonated) {
        playSfx("boom");
        screenShake = 8;
        spawnExplosion(m.x, m.y, "#ef4444", 30);
        mines.splice(i, 1);
      }
    }
    for (let i = bullets.length - 1; i >= 0; i--) {
      const b = bullets[i];
      b.life--;
      if (b.life <= 0) { bullets.splice(i, 1); continue; }

      if (b.isHoming && b.isPlayer) {
        let target = null, minD = 750;
        bots.forEach(bot => {
          if (Boolean(bot.inArena) !== Boolean(inChampionsArena)) return;
          if (getActiveSafeZone(bot.x, bot.y, bot.stage, bot.inArena, bot)) return;
          if (player.stage >= 14 && bot.stage <= 7) return;
          const d = Math.hypot(bot.x - b.x, bot.y - b.y);
          if (d < minD) { minD = d; target = bot; }
        });
        Object.values(activeRemotes).forEach(rp => {
          if (!rp || typeof rp.x !== "number" || typeof rp.y !== "number") return;
          if (rp.stealth || rp.watchingAd || rp.shield) return;
          if (getActiveSafeZone(rp.x, rp.y, rp.stage || 0, inChampionsArena, rp)) return;
          if (player.stage >= 14 && (rp.stage || 0) <= 7) return;
          const d = Math.hypot(rp.x - b.x, rp.y - b.y);
          if (d < minD) { minD = d; target = rp; }
        });
        if (!inChampionsArena) {
          bosses.forEach(bs => {
            if (bs.alive) {
              const d = Math.hypot(bs.x - b.x, bs.y - b.y);
              if (d < minD) { minD = d; target = bs; }
            }
          });
        }
        if (target) {
          const desiredAng = Math.atan2(target.y - b.y, target.x - b.x);
          const curAng = Math.atan2(b.vy, b.vx);
          let diff = desiredAng - curAng;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          const newAng = curAng + Math.sign(diff) * Math.min(Math.abs(diff), 0.14);
          const spd = Math.hypot(b.vx, b.vy);
          b.vx = Math.cos(newAng) * spd;
          b.vy = Math.sin(newAng) * spd;
        }
      }

      const prevX = b.x;
      const prevY = b.y;
      b.x += b.vx;
      b.y += b.vy;
      const midX = (prevX + b.x) * 0.5;
      const midY = (prevY + b.y) * 0.5;

      const checkHitCircle = (tx, ty, rad) => {
        return Math.hypot(tx - b.x, ty - b.y) < rad || Math.hypot(tx - midX, ty - midY) < rad;
      };

      if (!b.inArena) {
        let blockedByDome = false;
        for (let s = 0; s < SAFE_ZONES.length; s++) {
          const sz = SAFE_ZONES[s];
          if (Math.hypot(b.x - sz.x, b.y - sz.y) <= sz.r) {
            spawnExplosion(b.x, b.y, sz.color, 5);
            blockedByDome = true;
            break;
          }
        }
        if (blockedByDome) { bullets.splice(i, 1); continue; }
      }

      let hit = false;
      const shooterStage = b.ownerStage || 0;

      if (!b.isPlayer && Boolean(b.inArena) === Boolean(inChampionsArena) && !player.watchingAd && checkHitCircle(player.x, player.y, st.size * 0.55 + b.r)) {
        const protectedNewbie = !b.isBoss && shooterStage >= 14 && player.stage <= 7;
        const inSafe = Boolean(getActiveSafeZone(player.x, player.y, player.stage, inChampionsArena, player));
        if (!inSafe && !protectedNewbie && now > player.shieldUntil && !(inChampionsArena && now < arenaPrepUntil)) {
          player.hp -= b.dmg;
          if (b.owner && !b.isBot && !b.isBoss) lastDamageSource = b.owner;
          screenShake = 5;
          if (now - player.lastHurtSfx > 250) {
            player.lastHurtSfx = now;
            playSfx("hurt");
          }
          spawnFloatingText(player.x, player.y - 25, `-${Math.round(b.dmg)}`, "#ef4444");
        }
        spawnExplosion(b.x, b.y, b.color, 8);
        hit = true;
      }

      if (!hit) {
        for (let j = 0; j < bots.length; j++) {
          const bot = bots[j];
          if (b.owner === bot.id) continue;
          if (Boolean(b.inArena) !== Boolean(bot.inArena)) continue;
          const bst = STAGES[bot.stage];
          if (checkHitCircle(bot.x, bot.y, bst.size * 0.6 + b.r)) {
            const protectedNewbie = !b.isBoss && shooterStage >= 14 && bot.stage <= 7;
            const inSafe = Boolean(getActiveSafeZone(bot.x, bot.y, bot.stage, bot.inArena, bot));
            if (!inSafe && !protectedNewbie && !(bot.inArena && now < (bot.arenaPrepUntil || 0))) {
              bot.hp -= b.dmg;
              bot.lastHitBy = b.owner;
              if (b.isPlayer) spawnFloatingText(bot.x, bot.y - 25, `-${Math.round(b.dmg)}`, b.isHoming ? "#fb923c" : "#fef08a");
            }
            spawnExplosion(b.x, b.y, b.color, b.isHoming ? 18 : 7);
            hit = true;
            break;
          }
        }
      }

      if (!hit && !b.inArena && !b.isBoss) {
        bosses.forEach(bs => {
          if (!hit && bs.alive && checkHitCircle(bs.x, bs.y, bs.size * 0.65 + b.r)) {
            bs.hp -= b.dmg;
            bs.lastHitBy = b.owner;
            if (b.isPlayer) {
              advanceQuest("boss_hit", 1);
              spawnFloatingText(bs.x + (Math.random() - 0.5) * 30, bs.y - 40, `-${Math.round(b.dmg)}`, "#fbbf24");
            }
            spawnExplosion(b.x, b.y, b.color, 7);
            hit = true;
          }
        });
      }

      if (!hit && b.isPlayer && isOnline) {
        Object.keys(activeRemotes).forEach(pid => {
          const rp = activeRemotes[pid];
          if (!rp || typeof rp.x !== "number" || rp.watchingAd) return;
          if (getActiveSafeZone(rp.x, rp.y, rp.stage || 0, inChampionsArena, rp)) return;
          if (player.stage >= 14 && (rp.stage || 0) <= 7) return;
          if (!rp.shield && checkHitCircle(rp.x, rp.y, 42 + b.r)) {
            const hitTarget = getHitRefForTarget(pid);
            if (hitTarget) hitTarget.push({ dmg: Math.round(b.dmg), from: myId, ownerStage: player.stage });
            spawnFloatingText(rp.x, rp.y - 25, `-${Math.round(b.dmg)}`, "#facc15");
            const isReverseKill = player.stage < (rp.stage || 0);
            player.score += isReverseKill ? 70 : 35;
            spawnExplosion(b.x, b.y, b.color, 8);
            hit = true;
          }
        });
      }

      if (hit) bullets.splice(i, 1);
    }

    for (let i = bots.length - 1; i >= 0; i--) {
      const b = bots[i];
      const bst = STAGES[b.stage];
      b.aiTimer--;

      const bInWater = b.y > SEA_LEVEL;
      const bOutOfSea = b.y < SEA_LEVEL - 25;
      const bSafeZone = getActiveSafeZone(b.x, b.y, b.stage, b.inArena, b);

      if (bSafeZone) {
        b.safeZoneEnterAt = b.safeZoneEnterAt || now;
        b.currentSafeZoneId = bSafeZone.id;
        b.hp = Math.min(b.maxHp, b.hp + 0.85);
        if (now - b.safeZoneEnterAt >= 20000 || b.hp >= b.maxHp * 0.90) {
          b.safeZoneCooldownUntil = now + 20000;
          b.safeZoneEnterAt = null;
          b.currentSafeZoneId = null;
          const exitAng = Math.atan2(b.y - bSafeZone.y, b.x - bSafeZone.x);
          b.x = bSafeZone.x + Math.cos(exitAng) * (bSafeZone.r + bst.size + 25);
          b.y = bSafeZone.y + Math.sin(exitAng) * (bSafeZone.r + bst.size + 25);
          b.targetAngle = exitAng;
        }
      } else {
        b.safeZoneEnterAt = null;
        b.currentSafeZoneId = null;
      }

      if (!b.inArena && !bSafeZone) {
        if (bInWater && (bst.env === "infantry" || bst.env === "tank" || bst.env === "air")) {
          b.oxygen = Math.max(0, (b.oxygen ?? 100) - 0.22);
          if (b.oxygen <= 0) b.hp -= 0.4;
        } else if (bOutOfSea && bst.env === "sea") {
          b.oxygen = Math.max(0, (b.oxygen ?? 100) - 0.16);
          if (b.oxygen <= 0) b.hp -= 0.35;
        } else {
          b.oxygen = Math.min(100, (b.oxygen ?? 100) + 0.6);
        }
      } else {
        b.oxygen = 100;
      }

      if (!bSafeZone && b.hp < b.maxHp && b.hp > 0 && b.oxygen > 0) {
        b.hp += 0.05;
      }

      if (b.hp < b.maxHp * 0.45 && b.crateBag && b.crateBag.length > 0) {
        const medIdx = b.crateBag.findIndex(c => c.id === "medkit");
        if (medIdx !== -1) {
          b.crateBag.splice(medIdx, 1);
          b.hp = Math.min(b.maxHp, b.hp + b.maxHp * 0.4);
          spawnFloatingText(b.x, b.y - 25, `+${Math.round(b.maxHp * 0.4)} ❤️`, "#4ade80");
        }
      }
      let nearestTarget = null;
      let minTargetDist = b.inArena ? 2400 : 780;

      const considerCandidate = (cand, candStage, candX, candY, candInArena, candObj) => {
        if (Boolean(b.inArena) !== Boolean(candInArena)) return;
        if (getActiveSafeZone(candX, candY, candStage, candInArena, candObj)) return;
        if (b.stage >= 14 && candStage <= 7) return;
        const d = Math.hypot(candX - b.x, candY - b.y);
        if (d < minTargetDist) {
          minTargetDist = d;
          nearestTarget = cand;
        }
      };

      if (!player.watchingAd && now > player.stealthUntil && now > player.shieldUntil) {
        considerCandidate(player, player.stage, player.x, player.y, inChampionsArena, player);
      }
      Object.values(activeRemotes).forEach(rp => {
        if (!rp || typeof rp.x !== "number" || typeof rp.y !== "number") return;
        if (rp.stealth || rp.watchingAd || rp.shield) return;
        considerCandidate(rp, rp.stage || 0, rp.x, rp.y, inChampionsArena, rp);
      });
      for (let j = 0; j < bots.length; j++) {
        if (i === j) continue;
        const other = bots[j];
        if (now <= (other.shieldUntil || 0)) continue;
        considerCandidate(other, other.stage, other.x, other.y, other.inArena, other);
      }
      if (!b.inArena && b.stage >= 7) {
        bosses.forEach(bs => {
          if (bs.alive) considerCandidate(bs, 19, bs.x, bs.y, false, null);
        });
      }

      if (!b.inArena && frameTick % 4 === 0) {
        for (let k = orbs.length - 1; k >= 0; k--) {
          const o = orbs[k];
          if (Math.hypot(o.x - b.x, o.y - b.y) < bst.size + o.r + 12) {
            const wasVolcano = Boolean(o.isVolcano);
            if (orbs.length > BASE_ORBS) orbs.splice(k, 1);
            else orbs[k] = spawnOrb(undefined, undefined, undefined, false, false, wasVolcano);
            b.xp += o.val * 1.45;
            b.score += o.val;
            checkBotProgression(b);
          }
        }
        for (let c = crates.length - 1; c >= 0; c--) {
          const cr = crates[c];
          if (Math.hypot(cr.x - b.x, cr.y - b.y) < bst.size + cr.r + 8) {
            if (cr.type.id === "medkit") {
              b.hp = Math.min(b.maxHp, b.hp + b.maxHp * 0.4);
            } else if (cr.type.id === "shield") {
              b.shieldUntil = now + 5000;
            } else {
              if (!b.crateBag) b.crateBag = [];
              if (b.crateBag.length < 3) b.crateBag.push(cr.type);
              b.hp = Math.min(b.maxHp, b.hp + b.maxHp * 0.15);
            }
            b.xp += 150;
            checkBotProgression(b);
            crates[c] = spawnCrate();
          }
        }
      }

      let moveX = 0, moveY = 0;
      const needsAir = !b.inArena && bInWater && (bst.env === "infantry" || bst.env === "tank" || bst.env === "air") && b.oxygen < 65;
      const needsSea = !b.inArena && bOutOfSea && bst.env === "sea" && b.oxygen < 75;
      const isLowHp = b.hp < b.maxHp * 0.30;
      const canUseSafeZone = !b.safeZoneCooldownUntil || now > b.safeZoneCooldownUntil;

      if (needsAir) {
        moveY = -1;
        moveX = b.x < 5000 ? -0.8 : 0.8;
        b.targetAngle = Math.atan2(moveY, moveX);
      } else if (needsSea) {
        moveX = b.x < 5000 ? 1 : -1;
        moveY = 0.8;
        b.targetAngle = Math.atan2(moveY, moveX);
      } else if (bSafeZone) {
        if (b.aiTimer <= 0) {
          b.aiTimer = 25;
          b.targetAngle = Math.random() * Math.PI * 2;
        }
        moveX = Math.cos(b.targetAngle) * 0.35;
        moveY = Math.sin(b.targetAngle) * 0.35;
      } else if (isLowHp && !b.inArena && canUseSafeZone) {
        let bestZone = null, minZD = 1500;
        SAFE_ZONES.forEach(sz => {
          if (b.stage <= sz.maxStage && getSafeZoneOccupancy(sz) < 5) {
            const dz = Math.hypot(sz.x - b.x, sz.y - b.y);
            if (dz < minZD) { minZD = dz; bestZone = sz; }
          }
        });
        if (bestZone) {
          b.targetAngle = Math.atan2(bestZone.y - b.y, bestZone.x - b.x);
          moveX = Math.cos(b.targetAngle);
          moveY = Math.sin(b.targetAngle);
        } else if (nearestTarget) {
          b.targetAngle = Math.atan2(b.y - nearestTarget.y, b.x - nearestTarget.x);
          moveX = Math.cos(b.targetAngle);
          moveY = Math.sin(b.targetAngle);
        }
      } else if (nearestTarget) {
        const targetStage = nearestTarget.stage ?? 19;
        const dx = nearestTarget.x - b.x;
        const dy = nearestTarget.y - b.y;
        const leadX = nearestTarget.x + (nearestTarget.vx || 0) * 14;
        const leadY = nearestTarget.y + (nearestTarget.vy || 0) * 14;
        const humanError = (Math.random() - 0.5) * 0.14;
        b.targetAngle = Math.atan2(leadY - b.y, leadX - b.x) + humanError;

        if (b.aiTimer <= 0) {
          b.aiTimer = 35 + Math.floor(Math.random() * 40);
          b.strafeDir *= -1;
        }

        if (targetStage >= b.stage + 3 && !b.inArena) {
          const fleeAng = Math.atan2(-dy, -dx);
          moveX = Math.cos(fleeAng);
          moveY = Math.sin(fleeAng);
        } else {
          const angToEnemy = Math.atan2(dy, dx);
          const strafeAng = angToEnemy + (Math.PI / 2) * b.strafeDir;
          if (minTargetDist < 240) {
            moveX = -Math.cos(angToEnemy) * 0.7 + Math.cos(strafeAng) * 0.7;
            moveY = -Math.sin(angToEnemy) * 0.7 + Math.sin(strafeAng) * 0.7;
          } else if (minTargetDist > 380) {
            moveX = Math.cos(angToEnemy) * 0.8 + Math.cos(strafeAng) * 0.45;
            moveY = Math.sin(angToEnemy) * 0.8 + Math.sin(strafeAng) * 0.45;
          } else {
            moveX = Math.cos(strafeAng);
            moveY = Math.sin(strafeAng);
          }
        }
      } else {
        let lootTarget = null, minLootD = 550;
        if (!b.inArena) {
          crates.forEach(cr => {
            const dc = Math.hypot(cr.x - b.x, cr.y - b.y);
            if (dc < minLootD) { minLootD = dc; lootTarget = cr; }
          });
          if (!lootTarget) {
            orbs.forEach(o => {
              if (o.isStar || o.isVolcano) {
                const doDist = Math.hypot(o.x - b.x, o.y - b.y);
                if (doDist < minLootD) { minLootD = doDist; lootTarget = o; }
              }
            });
          }
        }
        if (lootTarget) {
          b.targetAngle = Math.atan2(lootTarget.y - b.y, lootTarget.x - b.x);
        } else if (b.aiTimer <= 0) {
          b.aiTimer = 45 + Math.floor(Math.random() * 50);
          b.targetAngle = Math.random() * Math.PI * 2;
        }
        moveX = Math.cos(b.targetAngle);
        moveY = Math.sin(b.targetAngle);
      }

      let bSpdMult = 0.82;
      if (now < b.frozenUntil) bSpdMult = 0;
      else if (now < b.slowedUntil) bSpdMult = 0.35;

      b.angle = b.targetAngle;
      applyRealisticPhysics(b, false, moveX, moveY, bSpdMult);

      const shootR = b.inArena ? 1100 : 650;
      if (nearestTarget && minTargetDist < shootR && now > b.frozenUntil && now - b.lastShot > bst.fireRate * 1.35) {
        b.lastShot = now;
        fireSmartBullet(b, false);
      }

      if (b.inArena && now > (b.arenaPrepUntil || 0) && now - (b.arenaEnteredAt || 0) > 5000) {
        const otherArenaBots = bots.filter(ob => ob.id !== b.id && ob.inArena && ob.hp > 0);
        const onlineArenaHumans = Object.values(arenaPlayers).filter(rp => rp && rp.hp > 0 && !rp.watchingAd);
        const playerIsAliveInArena = inChampionsArena && player.hp > 0 && !player.watchingAd;
        if (otherArenaBots.length === 0 && onlineArenaHumans.length === 0 && !playerIsAliveInArena) {
          b.inArena = false;
          b.stars = 0;
          const safePos = findSafeSpawn(b.stage);
          b.x = safePos.x;
          b.y = safePos.y;
          const newDef = globalKing.uid === b.id ? ((globalKing.defenses || 0) + 1) : 1;
          const hasOnlineHumans = Object.keys(remotePlayers).length > 0 || Object.keys(arenaPlayers).length > 0;
          if (kingRef && !hasOnlineHumans) kingRef.set({ uid: b.id, name: b.name, stars: 3, defenses: newDef });
          globalKing = { uid: b.id, name: b.name, stars: 3, defenses: newDef, isPlayer: false };
          updateKingBanner();
          showBanner(`👑 البوت (${b.name}) انتصر في ساحة الأبطال وتُوّج ملكاً للعبة!`, "linear-gradient(135deg, #eab308, #b45309)");
        }
      }

      if (b.hp <= 0) {
        playSfx("boom");
        spawnExplosion(b.x, b.y, bst.color, 25);
        let isReverseKill = false;
        const dropInfo = getEntityDropStats(b.stage, player.stage < b.stage);

        if (globalKing.uid === b.id && kingRef) {
          kingRef.set({ uid: "none", name: "لا يوجد ملك بعد", stars: 0, defenses: 0 });
        }

        if (b.lastHitBy === myId) {
          isReverseKill = player.stage < b.stage;
          const scoreMult = isReverseKill ? 2 : 1;
          player.kills++;
          player.streakCount++;
          player.xp += dropInfo.instantXp;
          player.score += (b.stage + 1) * 140 * scoreMult + dropInfo.instantXp;
          advanceQuest("kills", 1);
          checkEvolution();
          spawnFloatingText(player.x, player.y - 38, `+${dropInfo.instantXp} XP ⚡`, "#4ade80", 17);

          if (player.streakCount === 3 || player.streakCount === 5 || player.streakCount % 5 === 0) {
            player.streakBoostUntil = now + 5000;
            showBanner(`⚡ سلسلة انتصارات (${player.streakCount} قتلى)! سرعة إطلاق خارقة لمدة 5ث!`, "linear-gradient(135deg, #f59e0b, #b45309)");
          } else if (isReverseKill) {
            showBanner(`🔥 صيد عكسي! حصلت على 60% خبرة فورية + نجوم مضاعفة على الأرض!`, "linear-gradient(135deg, #ea580c, #dc2626)");
          }

          if (player.stage === 19 && !inChampionsArena) {
            player.stars = Math.min(3, player.stars + 1);
            showBanner(`⭐ حصلت على نجمة أبطال (${player.stars}/3)!`);
            if (player.stars >= 3 && !globalKing.isPlayer) {
              enterChampionsArena(false);
              break;
            }
          }
        } else if (b.lastHitBy) {
          const killerBot = bots.find(kb => kb.id === b.lastHitBy);
          if (killerBot) {
            killerBot.xp += dropInfo.instantXp * 1.4;
            killerBot.score += (b.stage + 1) * 140 + dropInfo.instantXp;
            checkBotProgression(killerBot);
            if (killerBot.stage === 19 && !killerBot.inArena) {
              killerBot.stars = Math.min(3, (killerBot.stars || 0) + 1);
              if (killerBot.stars >= 3 && globalKing.uid !== killerBot.id) {
                sendBotToArena(killerBot, false);
                if (globalKing.isPlayer && !inChampionsArena) {
                  triggerRoyalSummon(killerBot.name, killerBot.id);
                } else {
                  handleKingChallenge(killerBot.id, killerBot.name, true);
                  if (!inChampionsArena) {
                    showBanner(`⚔️ (${killerBot.name}) جمع 3 نجوم ودخل ساحة الأبطال للمنافسة على العرش!`, "linear-gradient(135deg, #7c3aed, #db2777)");
                  }
                }
              }
            }
          }
        }

        if (!b.inArena && orbs.length < MAX_ORBS) {
          const dropCount = Math.min(dropInfo.count, MAX_ORBS - orbs.length);
          for (let k = 0; k < dropCount; k++) {
            orbs.push(spawnOrb(b.x + (Math.random() - 0.5) * 90, b.y - 20, dropInfo.val, true, true));
          }
        }
        bots[i] = spawnBot();
      }
    }
    if (inChampionsArena && now > arenaPrepUntil) {
      const onlineInArena = Object.values(arenaPlayers).filter(rp => rp && rp.hp > 0 && !rp.watchingAd).length;
      const arenaBotsAlive = bots.filter(b => b.inArena && b.hp > 0).length;
      const hasHumanKing = globalKing.uid !== "none" && !globalKing.uid.startsWith("bot_") && !globalKing.isPlayer;
      const minWaitMs = hasHumanKing ? 16000 : 6000;
      const waitedEnough = now - arenaSoloStartAt > minWaitMs || onlineInArena > 0 || arenaBotsAlive > 0;
      if (arenaBotsAlive === 0 && onlineInArena === 0 && waitedEnough) {
        inChampionsArena = false;
        player.stars = 0;
        const newDef = globalKing.isPlayer ? (globalKing.defenses + 1) : 1;
        if (kingRef) {
          kingRef.set({ uid: myId, name: player.name, stars: 3, defenses: newDef });
          kingRef.onDisconnect().set({ uid: "none", name: "لا يوجد ملك بعد", stars: 0, defenses: 0 }).catch(() => {});
        }
        globalKing = { uid: myId, name: player.name, stars: 3, defenses: newDef, isPlayer: true };
        updateKingBanner();
        saveProgress(false);
        playSfx("evo");
        showBanner(`👑 تتويج ملكي! (${player.name}) هو ملك اللعبة الآن!`, "linear-gradient(135deg, #eab308, #b45309)");
        balanceBotsWithHumans();
      }
    }

    const autoZoom = Math.max(0.65, 1.05 - player.stage * 0.018);
    camera.zoom += ((autoZoom * camera.manualZoom) - camera.zoom) * 0.08;
    const lookAheadX = player.x + player.vx * 12;
    const lookAheadY = player.y + player.vy * 8;
    camera.x += (lookAheadX - camera.x) * 0.12;
    camera.y += (lookAheadY - camera.y) * 0.12;

    ctx.save();
    const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
    if (inChampionsArena) {
      skyGrad.addColorStop(0, "#1e0536");
      skyGrad.addColorStop(0.5, "#4c1d95");
      skyGrad.addColorStop(1, "#86198f");
    } else if (camera.y < 680) {
      skyGrad.addColorStop(0, "#020617");
      skyGrad.addColorStop(0.55, "#0f172a");
      skyGrad.addColorStop(1, "#1e3a8a");
    } else {
      skyGrad.addColorStop(0, "#090d16");
      skyGrad.addColorStop(0.45, "#0369a1");
      skyGrad.addColorStop(1, "#38bdf8");
    }
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, width, height);

    let shakeX = 0, shakeY = 0;
    if (screenShake > 0) {
      shakeX = (Math.random() - 0.5) * screenShake;
      shakeY = (Math.random() - 0.5) * screenShake;
      screenShake *= 0.85;
      if (screenShake < 0.4) screenShake = 0;
    }

    ctx.translate(width / 2 + shakeX, height / 2 + shakeY);
    ctx.scale(camera.zoom, camera.zoom);
    ctx.translate(-camera.x, -camera.y);

    const viewMargin = 1000 / camera.zoom;

    if (!inChampionsArena) {
      ctx.fillStyle = "rgba(255, 255, 255, 0.75)";
      for (let s = 0; s < 120; s++) {
        const sx = (s * 197) % WORLD_WIDTH;
        const sy = 90 + ((s * 83) % 620);
        if (Math.abs(sx - camera.x) < viewMargin && Math.abs(sy - camera.y) < viewMargin) {
          ctx.fillRect(sx, sy, (s % 2) + 1.5, (s % 2) + 1.5);
        }
      }

      const seaGrad = ctx.createLinearGradient(0, SEA_LEVEL, 0, WORLD_HEIGHT);
      seaGrad.addColorStop(0, "rgba(14, 165, 233, 0.52)");
      seaGrad.addColorStop(1, "rgba(3, 105, 161, 0.88)");
      ctx.fillStyle = seaGrad;
      ctx.fillRect(2600, SEA_LEVEL, 4800, WORLD_HEIGHT - SEA_LEVEL + 300);

      ctx.beginPath();
      for (let wx = 2600; wx <= 7400; wx += 45) {
        const wy = SEA_LEVEL + Math.sin(wx * 0.025 + now * 0.004) * 5;
        if (wx === 2600) ctx.moveTo(wx, wy);
        else ctx.lineTo(wx, wy);
      }
      ctx.strokeStyle = "#7dd3fc";
      ctx.lineWidth = 3.5;
      ctx.stroke();

      if (Math.abs(9800 - camera.x) < viewMargin + 800) {
        const vPeakY = getTerrainY(9800);
        ctx.save();
        const lavaGlow = ctx.createRadialGradient(9800, vPeakY, 15, 9800, vPeakY, 240);
        lavaGlow.addColorStop(0, "rgba(249, 115, 22, 0.85)");
        lavaGlow.addColorStop(1, "rgba(249, 115, 22, 0)");
        ctx.fillStyle = lavaGlow;
        ctx.beginPath();
        ctx.arc(9800, vPeakY, 240, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#ea580c";
        ctx.beginPath();
        ctx.ellipse(9800, vPeakY + 8, 85, 16, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#facc15";
        ctx.beginPath();
        ctx.ellipse(9800, vPeakY + 8, 50, 8, 0, 0, Math.PI * 2);
        ctx.fill();

        for (let p = 0; p < 10; p++) {
          const cycle = ((now * 0.0012) + p * 0.1) % 1;
          const px = 9800 + Math.sin(p * 2.1 + cycle * 4) * (35 + cycle * 80);
          const py = vPeakY - cycle * 220;
          ctx.globalAlpha = 1 - cycle;
          ctx.fillStyle = p % 2 === 0 ? "#fb923c" : "#64748b";
          ctx.beginPath();
          ctx.arc(px, py, p % 2 === 0 ? 5 : 13 * cycle + 5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      const startX = Math.max(0, Math.floor((camera.x - width / camera.zoom) / 40) * 40);
      const endX = Math.min(WORLD_WIDTH, Math.ceil((camera.x + width / camera.zoom) / 40) * 40);

      ctx.beginPath();
      ctx.moveTo(startX, WORLD_HEIGHT + 300);
      for (let gx = startX; gx <= endX; gx += 40) {
        ctx.lineTo(gx, getTerrainY(gx));
      }
      ctx.lineTo(endX, WORLD_HEIGHT + 300);
      ctx.closePath();

      const terrGrad = ctx.createLinearGradient(0, 1050, 0, WORLD_HEIGHT);
      if (camera.x < 2800) {
        terrGrad.addColorStop(0, "#15803d");
        terrGrad.addColorStop(1, "#052e16");
      } else if (camera.x < 7400) {
        terrGrad.addColorStop(0, "#1e3a5f");
        terrGrad.addColorStop(1, "#0f172a");
      } else if (camera.x < 9000) {
        terrGrad.addColorStop(0, "#ca8a04");
        terrGrad.addColorStop(1, "#713f12");
      } else {
        terrGrad.addColorStop(0, "#44403c");
        terrGrad.addColorStop(1, "#1c1917");
      }
      ctx.fillStyle = terrGrad;
      ctx.fill();

      ctx.beginPath();
      for (let gx = startX; gx <= endX; gx += 40) {
        const gy = getTerrainY(gx);
        if (gx === startX) ctx.moveTo(gx, gy);
        else ctx.lineTo(gx, gy);
      }
      ctx.strokeStyle = camera.x < 2800 ? "#4ade80" : (camera.x < 7400 ? "#38bdf8" : (camera.x < 9000 ? "#facc15" : "#f97316"));
      ctx.lineWidth = 5;
      ctx.stroke();

      if (startX < 2600) {
        for (let tx = 200; tx < 2500; tx += 240) {
          if (tx < startX - 100 || tx > endX + 100) continue;
          const ty = getTerrainY(tx);
          ctx.fillStyle = "#78350f";
          ctx.fillRect(tx - 8, ty - 55, 16, 55);
          ctx.fillStyle = "#16a34a";
          ctx.beginPath(); ctx.arc(tx, ty - 70, 36, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#22c55e";
          ctx.beginPath(); ctx.arc(tx - 16, ty - 55, 24, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(tx + 16, ty - 55, 24, 0, Math.PI * 2); ctx.fill();
        }
      }

      SAFE_ZONES.forEach(sz => {
        if (Math.abs(sz.x - camera.x) > viewMargin + sz.r) return;
        const occ = getSafeZoneOccupancy(sz);
        const isFull = occ >= 5;
        ctx.save();
        ctx.beginPath();
        ctx.arc(sz.x, sz.y, sz.r, 0, Math.PI * 2);
        ctx.fillStyle = isFull ? "rgba(239, 68, 68, 0.16)" : (sz.id === "forest_cave" ? "rgba(74, 222, 128, 0.14)" : (sz.id === "coral_grotto" ? "rgba(56, 189, 248, 0.14)" : "rgba(192, 132, 252, 0.14)"));
        ctx.fill();
        ctx.setLineDash([12, 8]);
        ctx.strokeStyle = isFull ? "#ef4444" : sz.color;
        ctx.lineWidth = 3.5;
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = isFull ? "#ef4444" : sz.color;
        ctx.font = "bold 14px system-ui";
        ctx.textAlign = "center";
        let statusTxt = isFull ? `🚫 مكتمل (${occ}/5)` : `${sz.name} (${occ}/5 - حتى مستوى ${sz.maxStage + 1})`;
        if (player.currentSafeZoneId === sz.id && player.safeZoneEnterAt) {
          const leftSec = Math.max(0, Math.ceil((20000 - (now - player.safeZoneEnterAt)) / 1000));
          statusTxt += ` ⏱️ ${leftSec}ث`;
        }
        ctx.fillText(statusTxt, sz.x, sz.y - sz.r - 12);
        ctx.restore();
      });
    } else {
      ctx.strokeStyle = "#fbbf24";
      ctx.lineWidth = 10;
      ctx.strokeRect(3800, 80, 3000, 1400);
    }
    if (!inChampionsArena) {
      orbs.forEach(o => {
        if (Math.abs(o.x - camera.x) > viewMargin || Math.abs(o.y - camera.y) > viewMargin) return;
        if (o.expiresAt && o.expiresAt - now < 5000 && Math.floor(now / 150) % 2 === 0) return;
        o.pulse += 0.08;
        if (o.isStar) {
          drawGoldStar(o.x, o.y, 5, o.r + Math.sin(o.pulse) * 1.8, (o.r + Math.sin(o.pulse) * 1.8) * 0.45, o.color);
        } else {
          ctx.beginPath();
          ctx.arc(o.x, o.y, o.r + Math.sin(o.pulse) * 1.5, 0, Math.PI * 2);
          ctx.fillStyle = o.color;
          ctx.fill();
        }
      });

      crates.forEach(c => {
        if (Math.abs(c.x - camera.x) > viewMargin || Math.abs(c.y - camera.y) > viewMargin) return;
        c.bob += 0.06;
        const cy = c.y + Math.sin(c.bob) * 5;
        ctx.save();
        ctx.fillStyle = "rgba(251, 191, 36, 0.25)";
        ctx.beginPath(); ctx.arc(c.x, cy, c.r + 5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#1e293b";
        ctx.strokeStyle = "#fbbf24";
        ctx.lineWidth = 2;
        ctx.fillRect(c.x - 15, cy - 15, 30, 30);
        ctx.strokeRect(c.x - 15, cy - 15, 30, 30);
        ctx.font = "16px system-ui";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(c.type.icon, c.x, cy);
        ctx.restore();
      });

      bosses.forEach(bs => {
        if (!bs.alive) return;
        const bImg = bs.id === "shark" ? sharkBossImg : (bs.id === "ufo" ? ufoBossImg : dragonImg);
        ctx.save();
        ctx.translate(bs.x, bs.y);
        if (bImg) {
          const aspect = bImg.width / bImg.height;
          const bh = bs.size * 1.6, bw = bh * aspect;
          if (bs.dir < 0) ctx.scale(-1, 1);
          ctx.drawImage(bImg, -bw / 2, -bh / 2, bw, bh);
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, bs.size * 0.7, 0, Math.PI * 2);
          ctx.fillStyle = bs.id === "shark" ? "#0284c7" : (bs.id === "ufo" ? "#a855f7" : "#dc2626");
          ctx.fill();
        }
        ctx.restore();

        ctx.fillStyle = "#fff";
        ctx.font = "bold 13px system-ui";
        ctx.textAlign = "center";
        ctx.fillText(`${bs.name} (${Math.ceil(bs.hp)})`, bs.x, bs.y - bs.size * 0.9);
      });
    }

    mines.forEach(m => {
      if (Boolean(m.inArena) !== Boolean(inChampionsArena)) return;
      const isArmed = !m.armedAt || now >= m.armedAt;
      ctx.save();
      ctx.globalAlpha = isArmed ? 1.0 : 0.55;
      ctx.beginPath();
      ctx.arc(m.x, m.y, 12 + Math.sin(m.pulse) * 2, 0, Math.PI * 2);
      ctx.fillStyle = "#1e293b";
      ctx.fill();
      ctx.strokeStyle = isArmed ? "#ef4444" : "#facc15";
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.font = "14px system-ui";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("💣", m.x, m.y);
      ctx.restore();
    });

    for (let i = shockwaves.length - 1; i >= 0; i--) {
      const sw = shockwaves[i];
      sw.r += 24;
      sw.alpha -= 0.035;
      if (sw.alpha <= 0 || sw.r >= sw.maxR) { shockwaves.splice(i, 1); continue; }
      ctx.save();
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
      ctx.strokeStyle = sw.color;
      ctx.globalAlpha = sw.alpha;
      ctx.lineWidth = 5;
      ctx.stroke();
      ctx.restore();
    }

    function drawEntity(ent, isMe = false, isRemote = false) {
      if (isMe && player.watchingAd) return;
      if (!isMe && (ent.stealth || ent.watchingAd)) return;
      const entInArena = isMe ? inChampionsArena : (isRemote ? inChampionsArena : Boolean(ent.inArena));
      if (entInArena !== inChampionsArena) return;

      const est = STAGES[ent.stage] || STAGES[0];
      const sp = sprites[ent.stage];
      ctx.save();
      if (isMe && now < player.stealthUntil) ctx.globalAlpha = 0.35;

      if (!isMe) {
        const stageDiff = (ent.stage || 0) - player.stage;
        if (stageDiff >= 3) {
          ctx.beginPath();
          ctx.arc(ent.x, ent.y, est.size * 1.15, 0, Math.PI * 2);
          ctx.strokeStyle = "rgba(239, 68, 68, 0.55)";
          ctx.lineWidth = 2.5;
          ctx.setLineDash([6, 4]);
          ctx.stroke();
          ctx.setLineDash([]);
        } else if (stageDiff < 0) {
          ctx.beginPath();
          ctx.arc(ent.x, ent.y, est.size * 1.1, 0, Math.PI * 2);
          ctx.strokeStyle = "rgba(74, 222, 128, 0.45)";
          ctx.lineWidth = 2;
          ctx.stroke();
        }
      }

      const entId = isMe ? myId : (ent.uid || ent.id);
      const isKing = (isMe && globalKing.isPlayer) || (entId && entId === globalKing.uid);
      const auraColor = isKing ? "#fbbf24" : (isMe ? player.skinColor : (ent.skinColor || est.color));

      ctx.beginPath();
      ctx.arc(ent.x, ent.y, est.size * 0.75, 0, Math.PI * 2);
      ctx.strokeStyle = auraColor;
      ctx.lineWidth = isMe || isKing ? 3 : 1.5;
      ctx.stroke();

      const inSafe = Boolean(getActiveSafeZone(ent.x, ent.y, ent.stage || 0, entInArena, ent));
      if ((isMe && (now < player.shieldUntil || inSafe)) || (!isMe && (ent.shield || inSafe || now < (ent.shieldUntil || 0)))) {
        ctx.beginPath();
        ctx.arc(ent.x, ent.y, est.size * 0.95, 0, Math.PI * 2);
        ctx.strokeStyle = inSafe ? "#4ade80" : "#38bdf8";
        ctx.lineWidth = 3.5;
        ctx.stroke();
      }

      if (now < (ent.frozenUntil || 0)) {
        ctx.beginPath();
        ctx.arc(ent.x, ent.y, est.size * 0.88, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(56, 189, 248, 0.35)";
        ctx.fill();
      } else if (now < (ent.slowedUntil || 0)) {
        ctx.beginPath();
        ctx.arc(ent.x, ent.y, est.size * 0.88, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(192, 132, 252, 0.30)";
        ctx.fill();
      }

      ctx.translate(ent.x, ent.y);
      const facingLeft = isMe
        ? (Math.abs(player.vx) > 0.3 ? player.vx < 0 : Math.cos(ent.angle) < 0)
        : (Math.cos(ent.angle) < 0);
      if (facingLeft) ctx.scale(-1, 1);
      if (sp) {
        const aspect = sp.width / sp.height;
        const dh = est.size * 1.35, dw = dh * aspect;
        ctx.drawImage(sp, -dw / 2, -dh / 2, dw, dh);
      } else {
        ctx.fillStyle = est.color;
        ctx.beginPath(); ctx.arc(0, 0, est.size * 0.5, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();

      if (!isMe && ent.hp && ent.maxHp && ent.hp < ent.maxHp) {
        const barW = 42;
        const hpRatio = Math.max(0, Math.min(1, ent.hp / ent.maxHp));
        ctx.fillStyle = "rgba(15, 23, 42, 0.8)";
        ctx.fillRect(ent.x - barW / 2, ent.y - est.size * 0.85 - 22, barW, 5);
        ctx.fillStyle = hpRatio > 0.4 ? "#4ade80" : "#ef4444";
        ctx.fillRect(ent.x - barW / 2, ent.y - est.size * 0.85 - 22, barW * hpRatio, 5);
      }

      const starTxt = (ent.stars || 0) > 0 ? ` ⭐${ent.stars}` : "";
      const prefix = isKing ? "👑 " : (isRemote ? "🌐 " : ((ent.rebirths || 0) > 0 ? "✨ " : ""));
      ctx.fillStyle = isKing || (ent.rebirths || 0) > 0 ? "#fbbf24" : (isMe ? "#fef08a" : "#fff");
      ctx.font = "bold 11px system-ui";
      ctx.textAlign = "center";
      ctx.fillText(`${prefix}[${ent.stage + 1}] ${ent.name}${starTxt}`, ent.x, ent.y - est.size * 0.85);
    }
    bots.forEach(b => {
      if (Boolean(b.inArena) === Boolean(inChampionsArena) && Math.abs(b.x - camera.x) < viewMargin) {
        drawEntity(b, false, false);
      }
    });
    Object.entries(activeRemotes).forEach(([uid, rp]) => {
      if (rp && typeof rp.x === "number" && Math.abs(rp.x - camera.x) < viewMargin) {
        drawEntity({ ...rp, uid }, false, true);
      }
    });

    if (!player.watchingAd) {
      player.trail.forEach(tr => {
        ctx.save();
        ctx.globalAlpha = tr.alpha;
        ctx.fillStyle = player.skinColor;
        ctx.beginPath();
        ctx.arc(tr.x, tr.y, tr.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      if (isMouseMode) {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(player.x + Math.cos(player.angle) * (st.size * 0.8), player.y + Math.sin(player.angle) * (st.size * 0.8));
        ctx.lineTo(player.x + Math.cos(player.angle) * 260, player.y + Math.sin(player.angle) * 260);
        ctx.strokeStyle = "rgba(250, 204, 21, 0.28)";
        ctx.setLineDash([6, 6]);
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();
      }

      drawEntity(player, true, false);
    }

    bullets.forEach(b => {
      if (Boolean(b.inArena) !== Boolean(inChampionsArena)) return;
      ctx.save();
      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
      if (b.isHoming) {
        ctx.strokeStyle = "#fef08a";
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      ctx.restore();
    });

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx; p.y += p.vy; p.alpha -= p.decay;
      if (p.alpha <= 0) { particles.splice(i, 1); continue; }
      ctx.save();
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    for (let i = floatingTexts.length - 1; i >= 0; i--) {
      const ft = floatingTexts[i];
      ft.y += ft.vy;
      ft.alpha -= 0.025;
      if (ft.alpha <= 0) { floatingTexts.splice(i, 1); continue; }
      ctx.save();
      ctx.globalAlpha = ft.alpha;
      ctx.fillStyle = ft.color;
      ctx.font = `bold ${ft.size}px system-ui`;
      ctx.textAlign = "center";
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }

    ctx.restore();

    if (!inChampionsArena && !player.watchingAd) {
      const drawEdgeIndicator = (targetX, targetY, label, color) => {
        const sx = (targetX - camera.x) * camera.zoom + width / 2;
        const sy = (targetY - camera.y) * camera.zoom + height / 2;
        if (sx >= 20 && sx <= width - 20 && sy >= 20 && sy <= height - 20) return;

        const ang = Math.atan2(targetY - camera.y, targetX - camera.x);
        const pad = 42;
        const ix = Math.max(pad, Math.min(width - pad, width / 2 + Math.cos(ang) * (width / 2 - pad)));
        const iy = Math.max(pad, Math.min(height - pad, height / 2 + Math.sin(ang) * (height / 2 - pad)));

        ctx.save();
        ctx.translate(ix, iy);
        ctx.rotate(ang);
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(12, 0);
        ctx.lineTo(-8, -8);
        ctx.lineTo(-4, 0);
        ctx.lineTo(-8, 8);
        ctx.closePath();
        ctx.fill();
        ctx.rotate(-ang);
        ctx.font = "bold 12px system-ui";
        ctx.textAlign = "center";
        ctx.fillText(label, 0, -13);
        ctx.restore();
      };

      bosses.forEach(bs => {
        if (!bs.alive) return;
        const icon = bs.id === "shark" ? "🦈" : (bs.id === "ufo" ? "🛸" : "🐉");
        const col = bs.id === "shark" ? "#38bdf8" : (bs.id === "ufo" ? "#e879f9" : "#f97316");
        drawEdgeIndicator(bs.x, bs.y, icon, col);
      });

      if (player.hp < player.maxHp * 0.35) {
        let nearestZone = null, minZD = Infinity;
        SAFE_ZONES.forEach(sz => {
          if (player.stage <= sz.maxStage && getSafeZoneOccupancy(sz) < 5) {
            const d = Math.hypot(sz.x - player.x, sz.y - player.y);
            if (d < minZD) { minZD = d; nearestZone = sz; }
          }
        });
        if (nearestZone) drawEdgeIndicator(nearestZone.x, nearestZone.y, "🛡️", nearestZone.color);
      }
    }

    if (joy.active) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(joy.sx, joy.sy, 42, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(255, 255, 255, 0.12)";
      ctx.fill();
      ctx.strokeStyle = "rgba(255, 255, 255, 0.35)";
      ctx.lineWidth = 2;
      ctx.stroke();
      const jDist = Math.min(42, Math.hypot(joy.dx, joy.dy));
      const jAng = Math.atan2(joy.dy, joy.dx);
      ctx.beginPath();
      ctx.arc(joy.sx + Math.cos(jAng) * jDist, joy.sy + Math.sin(jAng) * jDist, 18, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(56, 189, 248, 0.55)";
      ctx.fill();
      ctx.restore();
    }

    if (aim.active && aim.id !== null) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(aim.sx, aim.sy, 42, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(239, 68, 68, 0.12)";
      ctx.fill();
      ctx.strokeStyle = "rgba(239, 68, 68, 0.4)";
      ctx.lineWidth = 2;
      ctx.stroke();
      const aDist = Math.min(42, Math.hypot(aim.dx, aim.dy));
      const aAng = Math.atan2(aim.dy, aim.dx);
      ctx.beginPath();
      ctx.arc(aim.sx + Math.cos(aAng) * aDist, aim.sy + Math.sin(aAng) * aDist, 18, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(239, 68, 68, 0.6)";
      ctx.fill();
      ctx.restore();
    }

    const lvlEl = document.getElementById("lvl-text");
    const shipEl = document.getElementById("ship-title");
    const hpEl = document.getElementById("hp-bar");
    const xpEl = document.getElementById("xp-bar");
    const oxyEl = document.getElementById("oxy-bar");
    if (lvlEl) lvlEl.innerText = `المستوى ${player.stage + 1} / 20 ${player.rebirths > 0 ? `(👑×${player.rebirths})` : ""}`;
    if (shipEl) shipEl.innerText = st.name;
    if (hpEl) hpEl.style.width = `${Math.max(0, (player.hp / player.maxHp) * 100)}%`;
    if (xpEl) xpEl.style.width = `${Math.min(100, (player.xp / st.xp) * 100)}%`;
    if (oxyEl) oxyEl.style.width = `${player.oxygen}%`;

    const autoBtn = document.getElementById("auto-ad-btn");
    if (autoBtn) {
      const autoLeft = Math.ceil((player.autoFireUntil - now) / 1000);
      if (autoLeft > 0) {
        autoBtn.innerText = `🎯 تلقائي (${autoLeft}ث)`;
      } else {
        autoBtn.innerText = `🎬🎯 تلقائي (25ث)`;
      }
    }

    if (skillBtn) {
      const cdLeft = Math.ceil((player.skillCooldownUntil - now) / 1000);
      if (cdLeft > 0) {
        skillBtn.classList.add("cooldown");
        skillBtn.innerHTML = `⏳<br>${cdLeft}ث`;
      } else {
        skillBtn.classList.remove("cooldown");
        skillBtn.innerHTML = `⚡<br>قدرة`;
      }
    }

    if (now - lastLbUpdate > 500) {
      lastLbUpdate = now;
      const allList = [
        { name: player.name, score: player.score, isMe: true, gold: player.rebirths > 0 || globalKing.isPlayer, stars: player.stars },
        ...bots.map(b => ({ name: b.name, score: b.score, gold: b.id === globalKing.uid || (b.rebirths || 0) > 0, stars: b.stars || 0 })),
        ...Object.entries(activeRemotes).map(([uid, r]) => ({ name: "🌐 " + r.name, score: r.score || 0, gold: uid === globalKing.uid, stars: r.stars || 0 }))
      ];
      allList.sort((a, b) => b.score - a.score);
      const lbEl = document.getElementById("lb-list");
      if (lbEl) {
        lbEl.innerHTML = allList.slice(0, 5).map((item, idx) =>
          `<div class="lb-row ${item.gold ? "lb-gold" : (item.isMe ? "lb-me" : "")}"><span>${idx + 1}. ${item.name} ${item.stars > 0 ? "⭐" + item.stars : ""}</span><span>${Math.floor(item.score)}</span></div>`
        ).join("");
      }
    }

    if (miniCtx) {
      miniCtx.clearRect(0, 0, 120, 46);
      miniCtx.fillStyle = "#0f172a";
      miniCtx.fillRect(0, 0, 120, 46);
      if (!inChampionsArena) {
        SAFE_ZONES.forEach(sz => {
          miniCtx.fillStyle = getSafeZoneOccupancy(sz) >= 5 ? "#ef4444" : sz.color;
          miniCtx.beginPath();
          miniCtx.arc((sz.x / WORLD_WIDTH) * 120, (sz.y / WORLD_HEIGHT) * 46, 2.5, 0, Math.PI * 2);
          miniCtx.fill();
        });
        bosses.forEach(bs => {
          if (!bs.alive) return;
          miniCtx.fillStyle = bs.id === "shark" ? "#38bdf8" : (bs.id === "ufo" ? "#e879f9" : "#ef4444");
          miniCtx.fillRect((bs.x / WORLD_WIDTH) * 120 - 2, (bs.y / WORLD_HEIGHT) * 46 - 2, 4, 4);
        });
      }
      Object.values(activeRemotes).forEach(rp => {
        if (rp && typeof rp.x === "number" && !rp.watchingAd) {
          miniCtx.fillStyle = "#38bdf8";
          miniCtx.beginPath();
          miniCtx.arc((rp.x / WORLD_WIDTH) * 120, (rp.y / WORLD_HEIGHT) * 46, 2.2, 0, Math.PI * 2);
          miniCtx.fill();
        }
      });
      if (!player.watchingAd) {
        miniCtx.fillStyle = "#facc15";
        miniCtx.beginPath();
        miniCtx.arc((player.x / WORLD_WIDTH) * 120, (player.y / WORLD_HEIGHT) * 46, 3, 0, Math.PI * 2);
        miniCtx.fill();
      }
    }

    syncMyPlayerData(false);
    saveRoomWorldStateIfHost();
  }

  setInterval(() => { if (gameRunning && !player.watchingAd && player.hp > 0) saveProgress(false); }, 3000);
})();
