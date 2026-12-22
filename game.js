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

    document.addEventListener("touchstart", () => {
      if (gameRunning && !isFullscreenActive()) {
        enterFullscreenAndLandscape();
      }
    }, { passive: true });
  }
  setupUIEnhancements();
  let adSafetyTimer = null;

  function showRewardedAd(onRewardCallback) {
    if (player.watchingAd) return;
    player.watchingAd = true;
    syncMyPlayerData(true);

    if (adSafetyTimer) clearTimeout(adSafetyTimer);
    adSafetyTimer = setTimeout(() => {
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
  let lastDamageSource = null;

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
      } else if (type === "dash") {
        osc.type = "sine"; osc.frequency.setValueAtTime(220, now);
        osc.frequency.exponentialRampToValueAtTime(540, now + 0.14);
        gain.gain.setValueAtTime(0.08, now); gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        osc.start(now); osc.stop(now + 0.14);
      } else if (type === "bite") {
        osc.type = "triangle"; osc.frequency.setValueAtTime(380, now);
        osc.frequency.exponentialRampToValueAtTime(120, now + 0.11);
        gain.gain.setValueAtTime(0.11, now); gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
        osc.start(now); osc.stop(now + 0.11);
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
    { name: "جندي مشاة", env: "infantry", xp: 130, hp: 110, speed: 6.6, dmg: 32, fireRate: 340, size: 30, color: "#4ade80", weapon: "rifle", img: "تنزيل.jpeg" },
    { name: "قناص محترف", env: "infantry", xp: 300, hp: 150, speed: 6.5, dmg: 44, fireRate: 320, size: 33, color: "#22c55e", weapon: "sniper", img: "تنزيل (1).jpeg" },
    { name: "جندي مدرع", env: "infantry", xp: 520, hp: 205, speed: 6.2, dmg: 58, fireRate: 300, size: 37, color: "#10b981", weapon: "heavy", img: "تنزيل (2).jpeg" },
    { name: "دبابة خفيفة", env: "tank", xp: 800, hp: 280, speed: 5.9, dmg: 76, fireRate: 340, size: 42, color: "#facc15", weapon: "cannon", img: "تنزيل (3).jpeg" },
    { name: "دبابة قتالية ثقيلة", env: "tank", xp: 1150, hp: 375, speed: 5.5, dmg: 98, fireRate: 330, size: 46, color: "#eab308", weapon: "heavy_cannon", img: "تنزيل (4).jpeg" },
    { name: "مركبة برمائية", env: "amphib", xp: 1600, hp: 460, speed: 6.0, dmg: 118, fireRate: 300, size: 46, color: "#2dd4bf", weapon: "dual", img: "تنزيل (5).jpeg" },
    { name: "قارب طوربيد سريع", env: "sea", xp: 2150, hp: 550, speed: 6.3, dmg: 140, fireRate: 280, size: 48, color: "#38bdf8", weapon: "torpedo", img: "تنزيل (6).jpeg" },
    { name: "غواصة هجومية", env: "sea", xp: 2800, hp: 660, speed: 5.9, dmg: 165, fireRate: 270, size: 51, color: "#0284c7", weapon: "torpedo", img: "تنزيل (7).jpeg" },
    { name: "غواصة نووية", env: "sea", xp: 3600, hp: 790, speed: 5.6, dmg: 195, fireRate: 260, size: 55, color: "#0369a1", weapon: "dual_torpedo", img: "تنزيل (8).jpeg" },
    { name: "مدمرة بحرية عملاقة", env: "sea", xp: 4500, hp: 950, speed: 5.2, dmg: 230, fireRate: 250, size: 60, color: "#60a5fa", weapon: "salvo", img: "تنزيل (9).jpeg" },
    { name: "مروحية هجومية", env: "air", xp: 5600, hp: 1100, speed: 5.8, dmg: 265, fireRate: 230, size: 54, color: "#a78bfa", weapon: "gatling", img: "تنزيل (10).jpeg" },
    { name: "طائرة استطلاع", env: "air", xp: 6900, hp: 1260, speed: 6.0, dmg: 305, fireRate: 220, size: 56, color: "#8b5cf6", weapon: "dual", img: "تنزيل (11).jpeg" },
    { name: "مقاتلة حربية", env: "air", xp: 8400, hp: 1440, speed: 5.7, dmg: 350, fireRate: 210, size: 59, color: "#c084fc", weapon: "missile", img: "تنزيل (12).jpeg" },
    { name: "مقاتلة نفاثة شبح", env: "air", xp: 10200, hp: 1650, speed: 5.5, dmg: 400, fireRate: 200, size: 62, color: "#e879f9", weapon: "dual_missile", img: "تنزيل (13).jpeg" },
    { name: "قاذفة قنابل استراتيجية", env: "air", xp: 12300, hp: 1920, speed: 5.1, dmg: 465, fireRate: 190, size: 67, color: "#f472b6", weapon: "tri_laser", img: "تنزيل (14).jpeg" },
    { name: "مكوك فضائي مسلح", env: "space", xp: 14800, hp: 2250, speed: 4.9, dmg: 540, fireRate: 180, size: 68, color: "#fb7185", weapon: "plasma", img: "تنزيل (15).jpeg" },
    { name: "مركبة ليزر مدارية", env: "space", xp: 17800, hp: 2650, speed: 4.7, dmg: 630, fireRate: 170, size: 71, color: "#f43f5e", weapon: "tri_laser", img: "تنزيل (16).jpeg" },
    { name: "طراد مجري", env: "space", xp: 21500, hp: 3150, speed: 4.5, dmg: 740, fireRate: 160, size: 75, color: "#fb923c", weapon: "omega", img: "تنزيل (17).jpeg" },
    { name: "مدمرة كواكب", env: "space", xp: 26000, hp: 3750, speed: 4.3, dmg: 870, fireRate: 150, size: 80, color: "#fbbf24", weapon: "omega", img: "تنزيل (18).jpeg" },
    { name: "إمبراطور المجرة الأسطوري", env: "space", xp: 32000, hp: 4600, speed: 4.1, dmg: 1050, fireRate: 140, size: 86, color: "#fef08a", weapon: "god_ray", img: "تنزيل (19).jpeg" }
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
      if (rp && typeof rp.x === "number" && !rp.watchingAd && Math.hypot(rp.x - sz.x, rp.y - sz.y) = currentQuest.target) {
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
      if (rp && typeof rp.x === "number" && !rp.watchingAd && Math.hypot(rp.x - sz.x, rp.y - sz.y) = currentQuest.target) {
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
    lastShot: 0, lastDashAt: 0, dashUntil: 0, lastMeleeAt: 0,
    skillCooldownUntil: 0, lastEnvWarn: 0, lastHurtSfx: 0,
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
      alive: true, respawnAt: 0, lastAttack: 0, vx: 2.2, vy: 0, dir: 1,
      crateDrops: 2, starDrops: 12
    },
    {
      id: "dragon", name: "🐉 التنين الحارس",
      x: 9800, y: 940, homeX: 9800, homeY: 940,
      hp: 12000, maxHp: 12000, size: 135,
      alive: true, respawnAt: 0, lastAttack: 0, vx: 0, vy: 0, dir: -1,
      crateDrops: 3, starDrops: 18
    },
    {
      id: "ufo", name: "🛸 السفينة الأم الفضائية",
      x: 6800, y: 360, homeX: 6800, homeY: 360,
      hp: 35000, maxHp: 35000, size: 150,
      alive: true, respawnAt: 0, lastAttack: 0, vx: 1.8, vy: 0, dir: 1,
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

  function triggerPlayerDash() {
    if (!gameRunning || player.watchingAd) return;
    const now = Date.now();
    if (now < player.frozenUntil) return;
    if (now - player.lastDashAt < 1600) return;

    player.lastDashAt = now;
    player.dashUntil = now + 260;
    const st = STAGES[player.stage];
    const dashSpeed = st.speed * 2.3;
    player.vx = Math.cos(player.angle) * dashSpeed;
    player.vy = Math.sin(player.angle) * dashSpeed;
    playSfx("dash");
    spawnExplosion(player.x, player.y, player.skinColor, 8);
  }
  function activateCratePower(item) {
    const now = Date.now();
    const LOCAL_RANGE = 650;
    const activeRemotes = getActiveRemoteMap();
    const mult = 1 + player.rebirths * 0.4;

    if (item.id === "gatling") {
      playSfx("evo");
      player.autoFireUntil = Math.max(player.autoFireUntil, now + 8000);
      showBanner("🔫 مدفع رشاش مؤقت مفعل لمدة 8 ثوانٍ!");
    } else if (item.id === "medkit") {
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
          dmg: STAGES[player.stage].dmg * 1.9 * mult,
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
          dmg: STAGES[player.stage].dmg * 2.4 * mult,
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
      const waveDmg = STAGES[player.stage].dmg * 1.4 * mult;
      bots.forEach(b => {
        if (Boolean(b.inArena) !== Boolean(inChampionsArena)) return;
        if (getActiveSafeZone(b.x, b.y, b.stage, b.inArena, b)) return;
        const dist = Math.hypot(b.x - player.x, b.y - player.y);
        if (dist < 520 && dist > 1) {
          const pushAng = Math.atan2(b.y - player.y, b.x - player.x);
          b.x += Math.cos(pushAng) * 240;
          b.y = Math.min(getTerrainY(b.x) - STAGES[b.stage].size * 0.45, b.y + Math.sin(pushAng) * 240);
          b.hp -= waveDmg;
          b.lastHitBy = myId;
          spawnFloatingText(b.x, b.y - 25, `-${Math.round(waveDmg)}`, "#facc15");
        }
      });
      if (isOnline) {
        Object.keys(activeRemotes).forEach(pid => {
          const rp = activeRemotes[pid];
          if (!rp || typeof rp.x !== "number" || rp.watchingAd || rp.shield) return;
          if (getActiveSafeZone(rp.x, rp.y, rp.stage || 0, inChampionsArena, rp)) return;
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
      showBanner("🛡️ لا يمكن استخدام القدرات داخل الملاذ الآمن!");
      return;
    }
    const now = Date.now();
    if (now < player.skillCooldownUntil) return;
    if (inChampionsArena && now < arenaPrepUntil) return;

    const st = STAGES[player.stage];
    player.skillCooldownUntil = now + 10000;
    const mult = 1 + player.rebirths * 0.4;
    const aimAng = findSoftAimAngle(player.x, player.y, player.angle, player.stage, 28, 800);

    if (st.env === "infantry" || st.env === "tank" || st.env === "amphib") {
      playSfx("boom");
      screenShake = 7;
      player.dashUntil = now + 380;
      player.vx = Math.cos(aimAng) * 18;
      player.vy = Math.sin(aimAng) * 14;
      shockwaves.push({ x: player.x, y: player.y, r: 15, maxR: 260, color: "#facc15", alpha: 0.85 });
      showBanner("💥 اندفاع مدرع ساحق!");
    } else if (st.env === "sea") {
      playSfx("evo");
      player.hp = Math.min(player.maxHp, player.hp + player.maxHp * 0.25);
      shockwaves.push({ x: player.x, y: player.y, r: 15, maxR: 420, color: "#00f2fe", alpha: 0.85 });
      bots.forEach(b => {
        if (Boolean(b.inArena) === Boolean(inChampionsArena) && !getActiveSafeZone(b.x, b.y, b.stage, b.inArena, b) && Math.hypot(b.x - player.x, b.y - player.y) < 420) {
          b.slowedUntil = now + 3500;
        }
      });
      showBanner("🌊 موجة سونار علاجية + تبطيء الأعداء!");
    } else if (st.env === "air") {
      playSfx("missile");
      player.dashUntil = now + 450;
      player.vx = Math.cos(aimAng) * 20;
      player.vy = Math.sin(aimAng) * 20;
      showBanner("✈️ سرعة نفاثة خارقة!");
    } else {
      playSfx("evo");
      player.shieldUntil = Math.max(player.shieldUntil, now + 3500);
      shockwaves.push({ x: player.x, y: player.y, r: 20, maxR: 380, color: "#e879f9", alpha: 0.9 });
      const novaDmg = st.dmg * 1.4 * mult;
      bots.forEach(b => {
        if (Boolean(b.inArena) === Boolean(inChampionsArena) && !getActiveSafeZone(b.x, b.y, b.stage, b.inArena, b) && Math.hypot(b.x - player.x, b.y - player.y) < 380) {
          b.hp -= novaDmg;
          b.lastHitBy = myId;
          spawnFloatingText(b.x, b.y - 25, `-${Math.round(novaDmg)}`, "#e879f9");
        }
      });
      showBanner("🌌 درع كوني + موجة طاقة!");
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

  let nextCrateBiome = 0;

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
    const dmg = st.dmg * 0.55 * mult;
    const spd = 12.5 + shooter.stage * 0.2;
    const col = isPlayer
      ? (player.rebirths > 0 ? "#fbbf24" : player.skinColor)
      : ((shooter.rebirths || 0) > 0 ? "#fbbf24" : st.color);
    const ownerIdentifier = isPlayer ? myId : shooter.id;

    let baseAim = shooter.angle;
    if (isPlayer) {
      baseAim = findSoftAimAngle(shooter.x, shooter.y, shooter.angle, shooter.stage, 32, 750);
    }

    const createOne = (angOffset, rSize = 6) => {
      const ang = baseAim + angOffset;
      const bObj = {
        x: shooter.x + Math.cos(ang) * (st.size * 0.7),
        y: shooter.y + Math.sin(ang) * (st.size * 0.7),
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        dmg, owner: ownerIdentifier, ownerStage: shooter.stage,
        isPlayer, isBot: !isPlayer, inArena: shooterInArena, color: col, r: rSize, life: 70
      };
      bullets.push(bObj);
      if (isPlayer) broadcastBullet(bObj);
    };

    createOne(-0.08, 6);
    createOne(0.08, 6);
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
        showBanner("🚨 وصلت للمستوى 20! افترس 3 أعداء ⭐ لدخول ساحة الأبطال أو املأ الخبرة للترقية الذهبية!", "linear-gradient(135deg, #dc2626, #991b1b)");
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
      preyImg.title = "فريسة (إطار أخضر)";
      bar.appendChild(preyImg);
    }
    if (player.stage < STAGES.length - 1) {
      const dangerImg = document.createElement("img");
      dangerImg.src = encodeURI(STAGES[player.stage + 1].img);
      dangerImg.className = "t-icon t-danger";
      dangerImg.title = "خطر (إطار أحمر - هاجمه من الخلف فقط!)";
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
      lastShot: 0, lastDashAt: 0, lastMeleeAt: 0, aiTimer: 0, targetAngle: 0, strafeDir: Math.random() < 0.5 ? 1 : -1,
      oxygen: 100, crateBag: [], lastSkillAt: 0, autoFireUntil: 0,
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
    if (now - lastWorldStateSave < 25000) return;
    lastWorldStateSave = now;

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
    if (e.key.toLowerCase() === "j" || e.key === "Shift") triggerPlayerDash();
  });
  window.addEventListener("keyup", e => { keys[e.key.toLowerCase()] = false; });

  const aimPad = document.getElementById("aim-pad");
  if (aimPad) {
    aimPad.addEventListener("touchstart", e => {
      e.preventDefault(); e.stopPropagation();
      isMouseMode = false;
      const t = e.changedTouches[0];
      aim = { active: true, id: t.identifier, sx: t.clientX, sy: t.clientY, dx: 0, dy: 0 };
      triggerPlayerDash();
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
          triggerPlayerDash();
        }
      }
    }, { passive: true });

    canvas.addEventListener("mousemove", e => {
      if (!gameRunning) return;
      isMouseMode = true;
      mouseScreenX = e.clientX;
      mouseScreenY = e.clientY;
    });
    canvas.addEventListener("mousedown", () => {
      if (gameRunning) {
        isMouseMode = true;
        aim.active = true;
        triggerPlayerDash();
      }
    });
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
        player.autoFireUntil = Date.now() + 20000;
        showBanner("🔥 المدفع الرشاش التلقائي مفعل (20 ثانية)!");
      });
    });
  }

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
    for (let i = 0; i < 18; i++) crates.push(spawnCrate());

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
    const isDashing = ent.dashUntil && Date.now() < ent.dashUntil;

    if (!isDashing) {
      if (Math.abs(moveX) > 0.08) {
        const waterPenalty = (inWater && !entityInArena && (st.env === "infantry" || st.env === "tank")) ? 0.65 : 1.0;
        ent.vx += (moveX * st.speed * waterPenalty * speedMult - ent.vx) * 0.28;
        ent.facing = moveX > 0 ? 1 : -1;
      } else {
        ent.vx *= 0.82;
      }
    } else {
      ent.vx *= 0.94;
      ent.vy *= 0.94;
    }

    if (st.env === "infantry") {
      if (entityInArena) {
        const arenaFloor = 1350;
        if (!isDashing) ent.vy += 0.65;
        ent.x += ent.vx;
        ent.y += ent.vy;
        if (ent.y + st.size * 0.45 >= arenaFloor) {
          ent.y = arenaFloor - st.size * 0.45;
          ent.vy = 0;
          ent.grounded = true;
        }
      } else if (inWater) {
        if (!isDashing) ent.vy += (moveY * st.speed * 0.72 * speedMult - ent.vy) * 0.22;
        ent.x += ent.vx;
        ent.y += ent.vy;
        if (ent.y = arenaFloor) {
          ent.y = arenaFloor - st.size * 0.45;
          ent.vy = 0;
          ent.grounded = true;
        }
      } else if (inWater) {
        if (!isDashing) {
          if (moveY < -0.45 && speedMult > 0) {
            ent.vy += (-3.4 * speedMult - ent.vy) * 0.16;
          } else {
            ent.vy += 0.42;
            if (ent.vy > 4.2) ent.vy = 4.2;
          }
        }
        ent.x += ent.vx;
        ent.y += ent.vy;
      } else {
        if (!isDashing) ent.vy += 0.72;
        ent.x += ent.vx;
        ent.y += ent.vy;
      }
    } else if (st.env === "amphib") {
      if (!isDashing) {
        if (inWater && !entityInArena) {
          ent.vy += (moveY * st.speed * speedMult - ent.vy) * 0.25;
        } else {
          ent.vy += 0.68;
        }
      }
      ent.x += ent.vx;
      ent.y += ent.vy;
    } else if (st.env === "sea") {
      if (!isDashing) {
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
      }
      ent.x += ent.vx;
      ent.y += ent.vy;
    } else {
      if (!isDashing) {
        const waterSlow = (inWater && !entityInArena) ? 0.58 : 1.0;
        ent.vy += (moveY * st.speed * waterSlow * speedMult - ent.vy) * 0.25;
      }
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
