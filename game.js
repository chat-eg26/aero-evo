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
  const ctx = canvas.getContext("2d");
  const miniCanvas = document.getElementById("minimap");
  const miniCtx = miniCanvas.getContext("2d");

  const SEA_LEVEL = 1280;
  const GROUND_BASE = 1480;
  const WORLD_WIDTH = 11000;
  const MAX_ORBS = 450;

  let width = window.innerWidth, height = window.innerHeight;
  function resize() {
    width = canvas.width = window.innerWidth;
    height = canvas.height = window.innerHeight;
  }
  window.addEventListener("resize", resize);
  resize();

  // محرك الإعلانات الشامل (يدعم CrazyGames / Poki / Yandex + وضع الويب)
  function showRewardedAd(onRewardCallback) {
    if (window.CrazyGames && window.CrazyGames.SDK && window.CrazyGames.SDK.ad) {
      window.CrazyGames.SDK.ad.requestAd("rewarded", {
        adFinished: () => onRewardCallback(),
        adError: () => onRewardCallback()
      });
      return;
    }
    if (window.PokiSDK && window.PokiSDK.rewardedBreak) {
      window.PokiSDK.rewardedBreak().then((success) => {
        if (success) onRewardCallback();
      });
      return;
    }
    if (window.ysdk && window.ysdk.adv && window.ysdk.adv.showRewardedVideo) {
      window.ysdk.adv.showRewardedVideo({
        callbacks: { onRewarded: () => onRewardCallback() }
      });
      return;
    }
    const overlay = document.getElementById("ad-overlay");
    const timerText = document.getElementById("ad-timer-text");
    overlay.style.display = "flex";
    let sec = 3;
    timerText.innerText = `ستحصل على مكافأتك خلال ${sec} ثوانٍ`;
    const iv = setInterval(() => {
      sec--;
      if (sec > 0) {
        timerText.innerText = `ستحصل على مكافأتك خلال ${sec} ثوانٍ`;
      } else {
        clearInterval(iv);
        overlay.style.display = "none";
        onRewardCallback();
      }
    }, 1000);
  }

  let isOnline = !!db;
  let roomRef = null, playersRef = null, bulletsRef = null, arenaRef = null;
  let kingRef = db ? db.ref("globalKing") : null;
  let myId = "p_" + Math.random().toString(36).substr(2, 9);
  let myRoom = "room_1";
  let remotePlayers = {};
  let currentKing = { id: null, name: "لا يوجد ملك بعد", stage: 20, goldenTier: 0 };
  let arenaState = { challengerId: null, challengerName: "", defenderId: null, status: "empty", summonEndsAt: 0 };
  let isDefendingSummon = false;
  let lastProcessedBulletIds = new Set();

  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  let audioCtx = null;
  function playSfx(type) {
    try {
      if (!audioCtx) audioCtx = new AudioCtx();
      if (audioCtx.state === "suspended") audioCtx.resume();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.connect(gain); gain.connect(audioCtx.destination);
      const now = audioCtx.currentTime;
      if (type === 'shoot') {
        osc.type = 'sawtooth'; osc.frequency.setValueAtTime(520, now);
        osc.frequency.exponentialRampToValueAtTime(140, now + 0.08);
        gain.gain.setValueAtTime(0.06, now); gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
        osc.start(now); osc.stop(now + 0.08);
      } else if (type === 'missile') {
        osc.type = 'square'; osc.frequency.setValueAtTime(300, now);
        osc.frequency.exponentialRampToValueAtTime(750, now + 0.22);
        gain.gain.setValueAtTime(0.09, now); gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        osc.start(now); osc.stop(now + 0.22);
      } else if (type === 'orb') {
        osc.type = 'sine'; osc.frequency.setValueAtTime(600, now);
        osc.frequency.exponentialRampToValueAtTime(980, now + 0.06);
        gain.gain.setValueAtTime(0.05, now); gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
        osc.start(now); osc.stop(now + 0.06);
      } else if (type === 'boom') {
        osc.type = 'triangle'; osc.frequency.setValueAtTime(150, now);
        osc.frequency.exponentialRampToValueAtTime(35, now + 0.28);
        gain.gain.setValueAtTime(0.16, now); gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
        osc.start(now); osc.stop(now + 0.28);
      } else if (type === 'evo') {
        osc.type = 'triangle'; osc.frequency.setValueAtTime(320, now);
        osc.frequency.setValueAtTime(480, now + 0.09);
        osc.frequency.setValueAtTime(720, now + 0.18);
        gain.gain.setValueAtTime(0.12, now); gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
        osc.start(now); osc.stop(now + 0.35);
      }
    } catch (e) {}
  }

  function removeWhiteBackground(img) {
    const off = document.createElement('canvas');
    const w = img.naturalWidth, h = img.naturalHeight;
    off.width = w; off.height = h;
    const octx = off.getContext('2d');
    octx.drawImage(img, 0, 0);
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
    { name: "جندي مشاة", env: "land", xp: 130, hp: 100, speed: 4.3, dmg: 14, fireRate: 420, size: 30, color: "#4ade80", weapon: "rifle", img: "تنزيل.jpeg" },
    { name: "قناص محترف", env: "land", xp: 300, hp: 140, speed: 4.5, dmg: 22, fireRate: 390, size: 33, color: "#22c55e", weapon: "sniper", img: "تنزيل (1).jpeg" },
    { name: "جندي مدرع", env: "land", xp: 520, hp: 190, speed: 4.2, dmg: 28, fireRate: 350, size: 37, color: "#10b981", weapon: "heavy", img: "تنزيل (2).jpeg" },
    { name: "دبابة خفيفة", env: "land", xp: 800, hp: 260, speed: 4.0, dmg: 38, fireRate: 450, size: 42, color: "#facc15", weapon: "cannon", img: "تنزيل (3).jpeg" },
    { name: "دبابة قتالية ثقيلة", env: "land", xp: 1150, hp: 350, speed: 3.8, dmg: 50, fireRate: 430, size: 46, color: "#eab308", weapon: "heavy_cannon", img: "تنزيل (4).jpeg" },
    { name: "مركبة برمائية", env: "amphib", xp: 1600, hp: 430, speed: 4.7, dmg: 58, fireRate: 380, size: 46, color: "#2dd4bf", weapon: "dual", img: "تنزيل (5).jpeg" },
    { name: "قارب طوربيد سريع", env: "sea", xp: 2150, hp: 510, speed: 5.5, dmg: 68, fireRate: 340, size: 48, color: "#38bdf8", weapon: "torpedo", img: "تنزيل (6).jpeg" },
    { name: "غواصة هجومية", env: "sea", xp: 2800, hp: 620, speed: 5.3, dmg: 80, fireRate: 330, size: 51, color: "#0284c7", weapon: "torpedo", img: "تنزيل (7).jpeg" },
    { name: "غواصة نووية", env: "sea", xp: 3600, hp: 750, speed: 5.2, dmg: 95, fireRate: 310, size: 55, color: "#0369a1", weapon: "dual_torpedo", img: "تنزيل (8).jpeg" },
    { name: "مدمرة بحرية عملاقة", env: "sea", xp: 4500, hp: 900, speed: 4.9, dmg: 112, fireRate: 290, size: 60, color: "#60a5fa", weapon: "salvo", img: "تنزيل (9).jpeg" },
    { name: "مروحية هجومية", env: "air", xp: 5600, hp: 1020, speed: 6.2, dmg: 125, fireRate: 250, size: 54, color: "#a78bfa", weapon: "gatling", img: "تنزيل (10).jpeg" },
    { name: "طائرة استطلاع", env: "air", xp: 6900, hp: 1160, speed: 6.8, dmg: 140, fireRate: 240, size: 56, color: "#8b5cf6", weapon: "dual", img: "تنزيل (11).jpeg" },
    { name: "مقاتلة حربية", env: "air", xp: 8400, hp: 1320, speed: 7.3, dmg: 160, fireRate: 225, size: 59, color: "#c084fc", weapon: "missile", img: "تنزيل (12).jpeg" },
    { name: "مقاتلة نفاثة شبح", env: "air", xp: 10200, hp: 1500, speed: 7.9, dmg: 185, fireRate: 210, size: 62, color: "#e879f9", weapon: "dual_missile", img: "تنزيل (13).jpeg" },
    { name: "قاذفة قنابل استراتيجية", env: "air", xp: 12300, hp: 1750, speed: 7.4, dmg: 215, fireRate: 200, size: 67, color: "#f472b6", weapon: "tri_laser", img: "تنزيل (14).jpeg" },
    { name: "مكوك فضائي مسلح", env: "space", xp: 14800, hp: 2050, speed: 8.3, dmg: 250, fireRate: 185, size: 68, color: "#fb7185", weapon: "plasma", img: "تنزيل (15).jpeg" },
    { name: "مركبة ليزر مدارية", env: "space", xp: 17800, hp: 2400, speed: 8.7, dmg: 290, fireRate: 175, size: 71, color: "#f43f5e", weapon: "tri_laser", img: "تنزيل (16).jpeg" },
    { name: "طراد مجري", env: "space", xp: 21500, hp: 2850, speed: 9.0, dmg: 340, fireRate: 160, size: 75, color: "#fb923c", weapon: "omega", img: "تنزيل (17).jpeg" },
    { name: "مدمرة كواكب", env: "space", xp: 26000, hp: 3400, speed: 9.3, dmg: 400, fireRate: 150, size: 80, color: "#fbbf24", weapon: "omega", img: "تنزيل (18).jpeg" },
    { name: "إمبراطور المجرة الأسطوري", env: "space", xp: 9999999, hp: 4200, speed: 9.8, dmg: 480, fireRate: 135, size: 86, color: "#fef08a", weapon: "god_ray", img: "تنزيل (19).jpeg" }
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
  // تعريف الـ 9 صناديق التكتيكية
  const CRATE_TYPES = [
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

  // تعريف المهام السريعة
  const QUEST_TEMPLATES = [
    { type: "orbs", target: 25, text: "🎯 اجمع 25 نجمة", rewardXp: 450 },
    { type: "kills", target: 3, text: "⚔️ اهزم 3 أعداء", rewardXp: 700 },
    { type: "crates", target: 2, text: "📦 التقط صندوقين", rewardXp: 500 },
    { type: "boss_hit", target: 15, text: "🐉 أصب زعيماً 15 مرة", rewardXp: 900 }
  ];

  let currentQuest = null;
  function assignNewQuest() {
    const tpl = QUEST_TEMPLATES[Math.floor(Math.random() * QUEST_TEMPLATES.length)];
    currentQuest = { ...tpl, current: 0 };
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
    if (!currentQuest || currentQuest.type !== type) return;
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
  let camera = { x: 0, y: 0, zoom: 1.0, manualZoom: 1.0 };
  let screenShake = 0;

  let player = {
    name: "البطل", x: 1800, y: 1200, vx: 0, vy: 0, angle: 0,
    stage: 0, goldenTier: 0, xp: 0, score: 0,
    hp: 100, maxHp: 100, oxygen: 100,
    skinColor: "#38bdf8",
    lastShot: 0, skillCooldownUntil: 0,
    shieldUntil: 0, overdriveUntil: 0, magnetUntil: 0, stealthUntil: 0, autoFireUntil: 0,
    frozenUntil: 0, slowedUntil: 0,
    crateBag: [], // بحد أقصى 3 صناديق
    trail: [],
    kills: 0, bossesDefeated: 0, maxStageReached: 1, startTime: 0
  };

  let orbs = [];
  let crates = [];
  let bullets = [];
  let mines = [];
  let shockwaves = [];
  let particles = [];
  let bots = [];

  // الزعماء الثلاثة (القرش: دم متوسط | التنين: دم قوي | السفينة الفضائية: دم جبار وهجوم دائري شامل)
  let bosses = [
    {
      id: "shark", name: "🦈 القرش العملاق",
      x: 5200, y: 1750, homeX: 5200, homeY: 1750,
      hp: 4500, maxHp: 4500, size: 115,
      alive: true, respawnAt: 0, lastShot: 0, vx: 2.2, vy: 0, dir: 1,
      crateDrops: 2, starDrops: 12
    },
    {
      id: "dragon", name: "🐉 التنين الحارس",
      x: 9800, y: 1220, homeX: 9800, homeY: 1220,
      hp: 12000, maxHp: 12000, size: 135,
      alive: true, respawnAt: 0, lastShot: 0, vx: 0, vy: 0, dir: -1,
      crateDrops: 3, starDrops: 18
    },
    {
      id: "ufo", name: "🛸 السفينة الأم الفضائية",
      x: 7500, y: 360, homeX: 7500, homeY: 360,
      hp: 35000, maxHp: 35000, size: 150,
      alive: true, respawnAt: 0, lastShot: 0, vx: 1.8, vy: 0, dir: 1,
      crateDrops: 5, starDrops: 25
    }
  ];

  // اختيار لون التوهج والطلقات من شاشة البداية
  document.querySelectorAll(".skin-dot").forEach(dot => {
    dot.addEventListener("click", () => {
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

  // تفعيل الصندوق عند الضغط على خانته
  document.querySelectorAll(".crate-slot").forEach(slotEl => {
    const idx = parseInt(slotEl.getAttribute("data-slot"), 10);
    const triggerCrate = (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (!gameRunning || !player.crateBag[idx]) return;
      const crateItem = player.crateBag.splice(idx, 1)[0];
      updateCrateBagUI();
      activateCratePower(crateItem);
    };
    slotEl.addEventListener("touchstart", triggerCrate, { passive: false });
    slotEl.addEventListener("mousedown", triggerCrate);
  });

  // دالة تنفيذ قوة الصندوق عند الضغط عليه (تأثير محلي قريب + صواريخ موجهة + ألغام + الـ 9 قدرات)
  function activateCratePower(item) {
    const now = Date.now();
    const LOCAL_RANGE = 650; // نطاق التأثير القريب حول اللاعب

    if (item.id === "homing") {
      playSfx("missile");
      showBanner("🚀 إطلاق 3 صواريخ موجهة ذكية!");
      for (let i = -1; i <= 1; i++) {
        const ang = player.angle + i * 0.25;
        const bObj = {
          x: player.x, y: player.y,
          vx: Math.cos(ang) * 10, vy: Math.sin(ang) * 10,
          dmg: STAGES[player.stage].dmg * 2.4 * (1 + player.goldenTier * 0.35),
          owner: myId, isPlayer: true, isHoming: true,
          color: "#fb923c", r: 9, life: 130
        };
        bullets.push(bObj);
        broadcastBullet(bObj);
      }
    } else if (item.id === "mines") {
      playSfx("boom");
      showBanner("💣 تم زرع 3 ألغام متفجرة!");
      for (let i = -1; i <= 1; i++) {
        mines.push({
          x: player.x + i * 45, y: player.y + (Math.abs(i) * 15),
          dmg: STAGES[player.stage].dmg * 3.0 * (1 + player.goldenTier * 0.35),
          owner: myId, expiresAt: now + 35000, pulse: Math.random() * 5
        });
      }
    } else if (item.id === "freeze") {
      playSfx("evo");
      showBanner("❄️ موجة تجميد للأعداء القريبين (650م)!");
      shockwaves.push({ x: player.x, y: player.y, r: 20, maxR: LOCAL_RANGE, color: "#38bdf8", alpha: 0.9 });
      bots.forEach(b => {
        if (Math.hypot(b.x - player.x, b.y - player.y) <= LOCAL_RANGE) {
          b.frozenUntil = now + 4500;
        }
      });
      if (isOnline && roomRef) {
        Object.keys(remotePlayers).forEach(pid => {
          const rp = remotePlayers[pid];
          if (Math.hypot(rp.x - player.x, rp.y - player.y) <= LOCAL_RANGE) {
            roomRef.child(`effects/${pid}`).set({ type: "freeze", until: now + 4500 });
          }
        });
      }
    } else if (item.id === "slow") {
      playSfx("evo");
      showBanner("⏳ تبطيء زمني للأعداء القريبين (650م)!");
      shockwaves.push({ x: player.x, y: player.y, r: 20, maxR: LOCAL_RANGE, color: "#c084fc", alpha: 0.9 });
      bots.forEach(b => {
        if (Math.hypot(b.x - player.x, b.y - player.y) <= LOCAL_RANGE) {
          b.slowedUntil = now + 5500;
        }
      });
      if (isOnline && roomRef) {
        Object.keys(remotePlayers).forEach(pid => {
          const rp = remotePlayers[pid];
          if (Math.hypot(rp.x - player.x, rp.y - player.y) <= LOCAL_RANGE) {
            roomRef.child(`effects/${pid}`).set({ type: "slow", until: now + 5500 });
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
      bots.forEach(b => {
        const dist = Math.hypot(b.x - player.x, b.y - player.y);
        if (dist < 520 && dist > 1) {
          const pushAng = Math.atan2(b.y - player.y, b.x - player.x);
          b.x += Math.cos(pushAng) * 260;
          b.y += Math.sin(pushAng) * 260;
          b.hp -= STAGES[player.stage].dmg * 1.8;
        }
      });
      // مسح طلقات الأعداء القريبة
      for (let i = bullets.length - 1; i >= 0; i--) {
        if (!bullets[i].isPlayer && Math.hypot(bullets[i].x - player.x, bullets[i].y - player.y) < 520) {
          bullets.splice(i, 1);
        }
      }
    } else if (item.id === "stealth") {
      playSfx("evo");
      player.stealthUntil = now + 6000;
      showBanner("👻 تمويه الشبح مفعل! أصبحت مخفياً عن الأعداء");
    }
  }

  // زر القدرة الخاصة (مكان الاندفاع - تتغير حسب بيئة المركبة)
  function activateSpecialSkill() {
    if (!gameRunning) return;
    const now = Date.now();
    if (now < player.skillCooldownUntil) return;

    const st = STAGES[player.stage];
    player.skillCooldownUntil = now + 12000; // إعادة شحن 12 ثانية

    if (st.env === "land" || st.env === "amphib") {
      // قدرة البر: قذيفة مدفعية خارقة + دفعة سرعة
      playSfx("boom");
      screenShake = 7;
      player.vx += Math.cos(player.angle) * 14;
      player.vy += Math.sin(player.angle) * 14;
      const bObj = {
        x: player.x, y: player.y,
        vx: Math.cos(player.angle) * 15, vy: Math.sin(player.angle) * 15,
        dmg: st.dmg * 2.8 * (1 + player.goldenTier * 0.35),
        owner: myId, isPlayer: true, color: player.skinColor, r: 12, life: 85
      };
      bullets.push(bObj);
      broadcastBullet(bObj);
      showBanner("💥 قذيفة خارقة + اندفاع بري!");
    } else if (st.env === "sea") {
      // قدرة البحر: موجة سونار تشفي 20% وتبطئ القريبين
      playSfx("evo");
      player.hp = Math.min(player.maxHp, player.hp + player.maxHp * 0.22);
      shockwaves.push({ x: player.x, y: player.y, r: 15, maxR: 420, color: "#00f2fe", alpha: 0.85 });
      bots.forEach(b => {
        if (Math.hypot(b.x - player.x, b.y - player.y) < 420) b.slowedUntil = now + 3500;
      });
      showBanner("🌊 موجة سونار علاجية!");
    } else if (st.env === "air") {
      // قدرة الجو: مناورة نفاثة سريعة + وابل من 5 صواريخ
      playSfx("missile");
      player.vx += Math.cos(player.angle) * 18;
      player.vy += Math.sin(player.angle) * 18;
      for (let i = -2; i <= 2; i++) {
        const ang = player.angle + i * 0.14;
        const bObj = {
          x: player.x, y: player.y,
          vx: Math.cos(ang) * 14, vy: Math.sin(ang) * 14,
          dmg: st.dmg * 1.4 * (1 + player.goldenTier * 0.35),
          owner: myId, isPlayer: true, color: player.skinColor, r: 7, life: 75
        };
        bullets.push(bObj);
        broadcastBullet(bObj);
      }
      showBanner("✈️ وابل جوي نفاث!");
    } else {
      // قدرة الفضاء: انفجار بلازما 360 درجة + درع قصير
      playSfx("evo");
      player.shieldUntil = Math.max(player.shieldUntil, now + 3000);
      for (let i = 0; i < 12; i++) {
        const ang = (Math.PI * 2 / 12) * i;
        const bObj = {
          x: player.x, y: player.y,
          vx: Math.cos(ang) * 13, vy: Math.sin(ang) * 13,
          dmg: st.dmg * 1.5 * (1 + player.goldenTier * 0.35),
          owner: myId, isPlayer: true, color: player.skinColor, r: 8, life: 70
        };
        bullets.push(bObj);
        broadcastBullet(bObj);
      }
      showBanner("🌌 انفجار البلازما الفضائي!");
    }
  }

  const skillBtn = document.getElementById("skill-btn");
  if (skillBtn) {
    skillBtn.addEventListener("touchstart", (e) => { e.preventDefault(); activateSpecialSkill(); }, { passive: false });
    skillBtn.addEventListener("mousedown", activateSpecialSkill);
  }
  // مزامنة الطلقات أونلاين عبر Firebase (إرسال واستقبال الطلقات في الهواء)
  function broadcastBullet(bObj) {
    if (!isOnline || !bulletsRef) return;
    const bId = myId + "_" + Date.now() + "_" + Math.floor(Math.random() * 999);
    bulletsRef.child(bId).set({
      id: bId,
      owner: myId,
      x: Math.round(bObj.x),
      y: Math.round(bObj.y),
      vx: Number(bObj.vx.toFixed(2)),
      vy: Number(bObj.vy.toFixed(2)),
      color: bObj.color || "#38bdf8",
      r: bObj.r || 6,
      dmg: Math.round(bObj.dmg || 15),
      isHoming: !!bObj.isHoming,
      ts: Date.now()
    });
  }

  function getTerrainY(x) {
    if (x < 2600) return GROUND_BASE - 80 + Math.sin(x * 0.0025) * 65;
    if (x < 6800) {
      const t = Math.sin(((x - 2600) / 4200) * Math.PI);
      return GROUND_BASE + t * 560 + Math.sin(x * 0.004) * 40;
    }
    if (x < 9000) return GROUND_BASE - 60 + Math.cos(x * 0.003) * 55;
    return GROUND_BASE - 110 + Math.sin(x * 0.005) * 45;
  }

  function spawnOrb(cx, cy, cval, forceStar = false, hasTimer = false) {
    const expiresAt = hasTimer ? (Date.now() + 30000) : null;
    if (cx !== undefined) {
      return { x: cx, y: cy, r: 11, color: "#fbbf24", val: cval, pulse: 0, isStar: true, expiresAt };
    }
    const ox = 80 + Math.random() * (WORLD_WIDTH - 160);
    const gy = getTerrainY(ox);
    const inSea = gy > SEA_LEVEL + 40;
    let oy, color, val, isStar = false;
    if (ox > 9000) {
      oy = gy - 30 - Math.random() * 500;
      color = "#f43f5e"; val = 55;
    } else if (inSea && Math.random() < 0.7) {
      oy = SEA_LEVEL + 30 + Math.random() * (gy - SEA_LEVEL - 50);
      color = "#00f2fe"; val = 35;
    } else {
      oy = Math.min(gy - 25, SEA_LEVEL - 25) - Math.random() * 650;
      const cols = ["#facc15", "#4ade80", "#c084fc"];
      color = cols[Math.floor(Math.random() * cols.length)];
      val = 24;
      if (color === "#facc15" || forceStar) isStar = true;
    }
    return { x: ox, y: oy, r: isStar ? 10 : 8, color, val, pulse: Math.random() * 6, isStar, expiresAt };
  }

  function spawnCrate(cx, cy) {
    const t = CRATE_TYPES[Math.floor(Math.random() * CRATE_TYPES.length)];
    const x = cx !== undefined ? cx : (300 + Math.random() * (WORLD_WIDTH - 600));
    const gy = getTerrainY(x);
    const y = cy !== undefined ? cy : (Math.min(gy - 35, SEA_LEVEL - 35) - Math.random() * 450);
    return { x, y, r: 18, type: t, bob: Math.random() * 6 };
  }

  function spawnExplosion(x, y, color, count = 16) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 1.5 + Math.random() * 5.5;
      particles.push({
        x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd,
        r: 2 + Math.random() * 4, color, alpha: 1, decay: 0.025 + Math.random() * 0.02
      });
    }
  }

  function showBanner(msg) {
    const b = document.getElementById("evo-banner");
    if (!b) return;
    b.innerText = msg;
    b.classList.add("show");
    clearTimeout(b._t);
    b._t = setTimeout(() => b.classList.remove("show"), 2600);
  }

  function fireSmartBullet(shooter, isPlayer) {
    const st = STAGES[shooter.stage];
    const mult = isPlayer ? (1 + player.goldenTier * 0.35) : 1;
    const dmg = st.dmg * mult;
    const spd = 11.5 + shooter.stage * 0.25;
    const col = isPlayer ? player.skinColor : st.color;

    const createOne = (angOffset, rSize = 6) => {
      const ang = shooter.angle + angOffset;
      const bObj = {
        x: shooter.x + Math.cos(ang) * (st.size * 0.7),
        y: shooter.y + Math.sin(ang) * (st.size * 0.7),
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        dmg, owner: isPlayer ? myId : "bot", isPlayer, color: col, r: rSize, life: 75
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

  function checkEvolution() {
    while (player.stage < STAGES.length - 1 && player.xp >= STAGES[player.stage].xp) {
      player.xp -= STAGES[player.stage].xp;
      player.stage++;
      const st = STAGES[player.stage];
      player.maxHp = Math.round(st.hp * (1 + player.goldenTier * 0.4));
      player.hp = player.maxHp;
      player.maxStageReached = Math.max(player.maxStageReached, player.stage + 1);
      playSfx("evo");
      spawnExplosion(player.x, player.y, "#fbbf24", 28);
      showBanner(`⚡ تطورت إلى: ${st.name} (مستوى ${player.stage + 1})`);
      updateTargetsBar();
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

  function spawnBot() {
    const stg = Math.max(0, Math.min(STAGES.length - 1, player.stage + Math.floor(Math.random() * 5) - 2));
    const st = STAGES[stg];
    const bx = 250 + Math.random() * (WORLD_WIDTH - 500);
    const gy = getTerrainY(bx);
    const by = Math.min(gy - 40, SEA_LEVEL - 40) - Math.random() * 400;
    return {
      name: BOT_NAMES[Math.floor(Math.random() * BOT_NAMES.length)],
      x: bx, y: by, vx: 0, vy: 0, angle: 0,
      stage: stg, hp: st.hp, maxHp: st.hp,
      xp: 0, score: (stg + 1) * 180,
      lastShot: 0, aiTimer: 0, targetAngle: 0,
      frozenUntil: 0, slowedUntil: 0
    };
  }

  function connectOnlineRoom() {
    if (!isOnline || !db) return;
    roomRef = db.ref(`rooms/${myRoom}`);
    playersRef = roomRef.child("players");
    bulletsRef = roomRef.child("bullets");
    arenaRef = roomRef.child("arena");

    const myRef = playersRef.child(myId);
    myRef.onDisconnect().remove();

    playersRef.on("value", snap => {
      const data = snap.val() || {};
      remotePlayers = {};
      Object.keys(data).forEach(k => {
        if (k !== myId && Date.now() - (data[k].ts || 0) < 12000) {
          remotePlayers[k] = data[k];
        }
      });
    });

    // استقبال الطلقات الحية في الهواء من اللاعبين الأونلاين
    bulletsRef.limitToLast(25).on("child_added", snap => {
      const b = snap.val();
      if (!b || b.owner === myId || lastProcessedBulletIds.has(b.id)) return;
      if (Date.now() - (b.ts || 0) > 2500) return;
      lastProcessedBulletIds.add(b.id);
      if (lastProcessedBulletIds.size > 150) {
        const first = lastProcessedBulletIds.values().next().value;
        lastProcessedBulletIds.delete(first);
      }
      bullets.push({
        x: b.x, y: b.y, vx: b.vx, vy: b.vy,
        dmg: b.dmg, owner: b.owner, isPlayer: false, isRemotePlayer: true,
        color: b.color || "#f87171", r: b.r || 6, life: 75, isHoming: !!b.isHoming
      });
    });

    // استقبال التأثيرات القريبة (تجميد أو تبطيء زمني) من لاعبين آخرين
    roomRef.child(`effects/${myId}`).on("value", snap => {
      const eff = snap.val();
      if (!eff || Date.now() > eff.until) return;
      if (eff.type === "freeze") {
        player.frozenUntil = eff.until;
        showBanner("❄️ تم تجميدك بواسطة لاعب قريب!");
      } else if (eff.type === "slow") {
        player.slowedUntil = eff.until;
        showBanner("⏳ تم تبطيء حركتك بواسطة لاعب قريب!");
      }
      roomRef.child(`effects/${myId}`).remove();
    });

    if (kingRef) {
      kingRef.on("value", snap => {
        if (snap.exists()) {
          currentKing = snap.val();
          const kb = document.getElementById("king-banner");
          if (kb) kb.innerText = `👑 ملك اللعبة الحالي: ${currentKing.name} (${currentKing.goldenTier}×)`;
        }
      });
    }
  }

  let lastSync = 0;
  function syncMyPlayerData() {
    if (!isOnline || !playersRef || !gameRunning) return;
    const now = Date.now();
    if (now - lastSync < 140) return;
    lastSync = now;
    playersRef.child(myId).set({
      name: player.name,
      x: Math.round(player.x),
      y: Math.round(player.y),
      angle: Number(player.angle.toFixed(2)),
      stage: player.stage,
      goldenTier: player.goldenTier,
      hp: Math.round(player.hp),
      maxHp: Math.round(player.maxHp),
      score: Math.round(player.score),
      skinColor: player.skinColor,
      stealth: now < player.stealthUntil,
      shield: now < player.shieldUntil,
      ts: now
    });
  }

  let joy = { active: false, id: null, sx: 0, sy: 0, dx: 0, dy: 0 };
  let aim = { active: false, id: null, sx: 0, sy: 0, dx: 0, dy: 0 };
  let keys = {};

  window.addEventListener("keydown", e => {
    keys[e.key.toLowerCase()] = true;
    if (e.code === "Space") activateSpecialSkill();
  });
  window.addEventListener("keyup", e => { keys[e.key.toLowerCase()] = false; });

  const aimPad = document.getElementById("aim-pad");
  aimPad.addEventListener("touchstart", e => {
    e.preventDefault(); e.stopPropagation();
    const t = e.changedTouches[0];
    aim = { active: true, id: t.identifier, sx: t.clientX, sy: t.clientY, dx: 0, dy: 0 };
  }, { passive: false });

  canvas.addEventListener("touchstart", e => {
    for (const t of e.changedTouches) {
      if (t.clientX < width * 0.55 && !joy.active) {
        joy = { active: true, id: t.identifier, sx: t.clientX, sy: t.clientY, dx: 0, dy: 0 };
      }
    }
  }, { passive: true });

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

  canvas.addEventListener("mousemove", e => {
    if (!gameRunning) return;
    const wx = (e.clientX - width / 2) / camera.zoom + camera.x;
    const wy = (e.clientY - height / 2) / camera.zoom + camera.y;
    player.angle = Math.atan2(wy - player.y, wx - player.x);
  });
  canvas.addEventListener("mousedown", () => { if (gameRunning) aim.active = true; });
  window.addEventListener("mouseup", () => { aim.active = false; });

  document.getElementById("zoom-in-btn").addEventListener("click", () => { camera.manualZoom = Math.min(1.4, camera.manualZoom + 0.15); });
  document.getElementById("zoom-out-btn").addEventListener("click", () => { camera.manualZoom = Math.max(0.65, camera.manualZoom - 0.15); });
  document.getElementById("auto-ad-btn").addEventListener("click", () => {
    showRewardedAd(() => {
      player.autoFireUntil = Date.now() + 25000;
      showBanner("🎯 التصويب وإطلاق النار التلقائي مفعل (25 ثانية)!");
    });
  });

  function startGame(keepStage = false) {
    const nameInput = document.getElementById("player-name").value.trim();
    if (nameInput) player.name = nameInput;
    localStorage.setItem("aeroEvoPlayerName", player.name);

    document.getElementById("start-screen").style.display = "none";
    document.getElementById("gameover-screen").style.display = "none";
    document.getElementById("hud").style.display = "flex";

    if (!keepStage) {
      player.stage = 0;
      player.goldenTier = 0;
      player.xp = 0;
      player.score = 0;
      player.kills = 0;
      player.bossesDefeated = 0;
      player.maxStageReached = 1;
      player.crateBag = [];
    }

    const st = STAGES[player.stage];
    player.maxHp = Math.round(st.hp * (1 + player.goldenTier * 0.4));
    player.hp = player.maxHp;
    player.oxygen = 100;
    player.x = 1400 + Math.random() * 800;
    player.y = getTerrainY(player.x) - 60;
    player.vx = 0; player.vy = 0;
    player.startTime = Date.now();
    player.trail = [];
    updateCrateBagUI();
    updateTargetsBar();
    assignNewQuest();

    orbs = [];
    for (let i = 0; i < 420; i++) orbs.push(spawnOrb());

    crates = [];
    for (let i = 0; i < 16; i++) crates.push(spawnCrate());

    bots = [];
    for (let i = 0; i < 14; i++) bots.push(spawnBot());

    bullets = [];
    mines = [];
    shockwaves = [];
    particles = [];
    gameRunning = true;
    connectOnlineRoom();
    requestAnimationFrame(loop);
  }

  document.getElementById("play-btn").addEventListener("click", () => startGame(false));
  document.getElementById("respawn-btn").addEventListener("click", () => startGame(false));
  document.getElementById("revive-ad-btn").addEventListener("click", () => {
    showRewardedAd(() => startGame(true));
  });

  function triggerGameOver() {
    gameRunning = false;
    if (isOnline && playersRef) playersRef.child(myId).remove();
    const survivedSec = Math.floor((Date.now() - player.startTime) / 1000);
    document.getElementById("hud").style.display = "none";
    document.getElementById("gameover-screen").style.display = "flex";
    document.getElementById("final-stats").innerText = `النقاط النهائية: ${Math.floor(player.score)}`;
    document.getElementById("stat-max-lvl").innerText = player.maxStageReached;
    document.getElementById("stat-kills").innerText = player.kills;
    document.getElementById("stat-bosses").innerText = player.bossesDefeated;
    document.getElementById("stat-time").innerText = `${survivedSec}ث`;
  }

  function drawGoldStar(cx, cy, spikes, outerRadius, innerRadius, color) {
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

  function loop() {
    if (!gameRunning) return;
    requestAnimationFrame(loop);
    const now = Date.now();
    const st = STAGES[player.stage];

    // حركة اللاعب مع مراعاة التجميد أو التبطيء المحلي
    let moveX = 0, moveY = 0;
    if (keys["w"] || keys["arrowup"]) moveY -= 1;
    if (keys["s"] || keys["arrowdown"]) moveY += 1;
    if (keys["a"] || keys["arrowleft"]) moveX -= 1;
    if (keys["d"] || keys["arrowright"]) moveX += 1;
    if (joy.active && Math.hypot(joy.dx, joy.dy) > 8) {
      const ang = Math.atan2(joy.dy, joy.dx);
      moveX = Math.cos(ang); moveY = Math.sin(ang);
      if (!aim.active) player.angle = ang;
    }

    let speedMult = 1;
    if (now < player.frozenUntil) speedMult = 0;
    else if (now < player.slowedUntil) speedMult = 0.45;
    else if (now < player.overdriveUntil) speedMult = 1.35;

    player.vx = player.vx * 0.85 + moveX * st.speed * speedMult * 0.25;
    player.vy = player.vy * 0.85 + moveY * st.speed * speedMult * 0.25;
    player.x = Math.max(60, Math.min(WORLD_WIDTH - 60, player.x + player.vx));
    player.y = Math.max(80, player.y + player.vy);

    const gy = getTerrainY(player.x);
    const inWater = player.y > SEA_LEVEL;
    if (st.env === "land" && player.y > gy - st.size * 0.45) {
      player.y = gy - st.size * 0.45;
      player.vy = 0;
    } else if (player.y > gy - st.size * 0.4) {
      player.y = gy - st.size * 0.4;
    }

    // الأكسجين والصحة
    if (inWater && (st.env === "land" || st.env === "air")) {
      player.oxygen = Math.max(0, player.oxygen - 0.25);
      if (player.oxygen <= 0) player.hp -= 0.45;
    } else {
      player.oxygen = Math.min(100, player.oxygen + 0.6);
    }
    if (player.hp < player.maxHp && player.hp > 0) player.hp += 0.04;
    if (player.hp <= 0) { triggerGameOver(); return; }

    // أثر الحركة الضوئي (Trail) بلون السكن
    if (Math.hypot(player.vx, player.vy) > 1.2) {
      player.trail.push({ x: player.x, y: player.y, r: st.size * 0.28, alpha: 0.7 });
      if (player.trail.length > 18) player.trail.shift();
    }
    player.trail.forEach(tr => { tr.alpha *= 0.91; tr.r *= 0.95; });

    // التصويب التلقائي وإطلاق النار
    const fireInterval = now < player.overdriveUntil ? st.fireRate * 0.6 : st.fireRate;
    if ((aim.active || keys["j"] || now < player.autoFireUntil) && now > player.frozenUntil && now - player.lastShot > fireInterval) {
      if (now < player.autoFireUntil) {
        let nearest = null, minD = 750;
        bots.forEach(b => { const d = Math.hypot(b.x - player.x, b.y - player.y); if (d < minD) { minD = d; nearest = b; } });
        bosses.forEach(bs => { if (bs.alive) { const d = Math.hypot(bs.x - player.x, bs.y - player.y); if (d < minD) { minD = d; nearest = bs; } } });
        if (nearest) player.angle = Math.atan2(nearest.y - player.y, nearest.x - player.x);
      }
      player.lastShot = now;
      fireSmartBullet(player, true);
    }

    // جمع النجوم (مع المغناطيس الخارق 500 بكسل ومؤقت الـ 30 ثانية)
    const magnetR = now < player.magnetUntil ? 500 : (player.stage <= 4 ? 32 : 12);
    for (let i = orbs.length - 1; i >= 0; i--) {
      const o = orbs[i];
      if (o.expiresAt && now > o.expiresAt) { orbs.splice(i, 1); continue; }
      const d = Math.hypot(player.x - o.x, player.y - o.y);
      if (now < player.magnetUntil && d < 500 && d > 10) {
        o.x += ((player.x - o.x) / d) * 11;
        o.y += ((player.y - o.y) / d) * 11;
      }
      if (d < st.size + o.r + (now < player.magnetUntil ? 15 : magnetR)) {
        if (o.expiresAt || orbs.length > MAX_ORBS) orbs.splice(i, 1);
        else orbs[i] = spawnOrb();
        player.xp += o.val;
        player.score += o.val;
        playSfx("orb");
        advanceQuest("orbs", 1);
        checkEvolution();
      }
    }

    // التقاط الصناديق وتخزينها في حقيبة الـ 3 خانات (لا تُفعل تلقائياً)
    for (let i = crates.length - 1; i >= 0; i--) {
      const c = crates[i];
      if (Math.hypot(player.x - c.x, player.y - c.y) < st.size + c.r + 10) {
        if (player.crateBag.length < 3) {
          player.crateBag.push(c.type);
          updateCrateBagUI();
          playSfx("orb");
          showBanner(`📦 حصلت على: ${c.type.icon} ${c.type.name}`);
          advanceQuest("crates", 1);
          crates[i] = spawnCrate();
        }
      }
    }

    // تحديث الزعماء الثلاثة (القرش المتوسط | التنين القوي | السفينة الأم الفضائية الأسطورية)
    let activeBoss = null;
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

      // حركة الزعيم
      if (bs.id === "shark") {
        bs.x += bs.vx * bs.dir;
        if (Math.abs(bs.x - bs.homeX) > 650) bs.dir *= -1;
        bs.y = bs.homeY + Math.sin(now * 0.003) * 45;
      } else if (bs.id === "ufo") {
        bs.x += bs.vx * bs.dir;
        if (Math.abs(bs.x - bs.homeX) > 900) bs.dir *= -1;
        bs.y = bs.homeY + Math.sin(now * 0.002) * 35;
      } else {
        bs.y = bs.homeY + Math.sin(now * 0.0025) * 30;
      }

      const distToPlayer = Math.hypot(player.x - bs.x, player.y - bs.y);
      if (distToPlayer < 1100) activeBoss = bs;

      // هجمات الزعماء المتنوعة لإبعاد اللاعبين
      if (distToPlayer < 950 && now > player.stealthUntil) {
        if (bs.id === "shark" && now - bs.lastShot > 1700) {
          bs.lastShot = now;
          const ang = Math.atan2(player.y - bs.y, player.x - bs.x);
          for (let k = -1; k <= 1; k++) {
            bullets.push({
              x: bs.x, y: bs.y,
              vx: Math.cos(ang + k * 0.18) * 9, vy: Math.sin(ang + k * 0.18) * 9,
              dmg: 45, isPlayer: false, color: "#00f2fe", r: 9, life: 95
            });
          }
        } else if (bs.id === "dragon" && now - bs.lastShot > 1450) {
          bs.lastShot = now;
          const ang = Math.atan2(player.y - bs.y, player.x - bs.x);
          for (let k = -2; k <= 2; k++) {
            bullets.push({
              x: bs.x, y: bs.y,
              vx: Math.cos(ang + k * 0.22) * 10, vy: Math.sin(ang + k * 0.22) * 10,
              dmg: 85, isPlayer: false, color: "#f97316", r: 11, life: 100
            });
          }
        } else if (bs.id === "ufo" && now - bs.lastShot > 1300) {
          // السفينة الأم الفضائية: وابل ناري دائري شامل 12 شعاعاً لإبعاد أي مقترب حتى مستوى 20
          bs.lastShot = now;
          const rotOffset = (now * 0.001) % (Math.PI * 2);
          for (let k = 0; k < 12; k++) {
            const ang = rotOffset + (Math.PI * 2 / 12) * k;
            bullets.push({
              x: bs.x, y: bs.y,
              vx: Math.cos(ang) * 10.5, vy: Math.sin(ang) * 10.5,
              dmg: 140, isPlayer: false, color: "#e879f9", r: 12, life: 110
            });
          }
        }
      }

      // موت الزعيم وإسقاط صناديق الأسلحة والذهب
      if (bs.hp <= 0) {
        bs.alive = false;
        bs.respawnAt = now + 45000;
        player.bossesDefeated++;
        player.score += bs.maxHp * 0.5;
        player.xp += bs.maxHp * 0.35;
        playSfx("boom");
        screenShake = 14;
        spawnExplosion(bs.x, bs.y, "#fbbf24", 45);
        showBanner(`🏆 هزمت ${bs.name}! سقطت غنائم وصناديق أسلحة!`);
        checkEvolution();

        for (let c = 0; c < bs.crateDrops; c++) {
          crates.push(spawnCrate(bs.x + (Math.random() - 0.5) * 180, bs.y - 30));
        }
        const spaceLeft = Math.max(0, MAX_ORBS - orbs.length);
        const dropCount = Math.min(bs.starDrops, spaceLeft);
        for (let s = 0; s < dropCount; s++) {
          orbs.push(spawnOrb(bs.x + (Math.random() - 0.5) * 200, bs.y - 40, 110, true, true));
        }
      }
    });

    const bossHud = document.getElementById("boss-hud");
    if (activeBoss) {
      bossHud.style.display = "block";
      document.getElementById("boss-title").innerText = activeBoss.name;
      document.getElementById("boss-hp-bar").style.width = `${Math.max(0, (activeBoss.hp / activeBoss.maxHp) * 100)}%`;
    } else {
      bossHud.style.display = "none";
    }

    // تحديث الألغام المزروعة
    for (let i = mines.length - 1; i >= 0; i--) {
      const m = mines[i];
      m.pulse += 0.12;
      if (now > m.expiresAt) { mines.splice(i, 1); continue; }
      let detonated = false;
      bots.forEach(b => {
        if (!detonated && Math.hypot(b.x - m.x, b.y - m.y) < 65) {
          b.hp -= m.dmg;
          const pushAng = Math.atan2(b.y - m.y, b.x - m.x);
          b.x += Math.cos(pushAng) * 180;
          b.y += Math.sin(pushAng) * 180;
          detonated = true;
        }
      });
      bosses.forEach(bs => {
        if (!detonated && bs.alive && Math.hypot(bs.x - m.x, bs.y - m.y) < bs.size * 0.7) {
          bs.hp -= m.dmg;
          detonated = true;
        }
      });
      if (detonated) {
        playSfx("boom");
        screenShake = 8;
        spawnExplosion(m.x, m.y, "#ef4444", 30);
        mines.splice(i, 1);
      }
    }

    // تحديث الطلقات والصواريخ الموجهة
    for (let i = bullets.length - 1; i >= 0; i--) {
      const b = bullets[i];
      b.life--;
      if (b.life <= 0) { bullets.splice(i, 1); continue; }

      // توجيه الصواريخ الذكية نحو أقرب هدف
      if (b.isHoming && b.isPlayer) {
        let target = null, minD = 750;
        bots.forEach(bot => {
          const d = Math.hypot(bot.x - b.x, bot.y - b.y);
          if (d < minD) { minD = d; target = bot; }
        });
        bosses.forEach(bs => {
          if (bs.alive) {
            const d = Math.hypot(bs.x - b.x, bs.y - b.y);
            if (d < minD) { minD = d; target = bs; }
          }
        });
        if (target) {
          const desiredAng = Math.atan2(target.y - b.y, target.x - b.x);
          const curAng = Math.atan2(b.vy, b.vx);
          const newAng = curAng + Math.sin(desiredAng - curAng) * 0.14;
          const spd = Math.hypot(b.vx, b.vy);
          b.vx = Math.cos(newAng) * spd;
          b.vy = Math.sin(newAng) * spd;
        }
      }

      b.x += b.vx;
      b.y += b.vy;

      if (b.isPlayer) {
        let hit = false;
        bots.forEach(bot => {
          const bst = STAGES[bot.stage];
          if (!hit && Math.hypot(bot.x - b.x, bot.y - b.y) < bst.size * 0.6 + b.r) {
            bot.hp -= b.dmg;
            hit = true;
          }
        });
        bosses.forEach(bs => {
          if (!hit && bs.alive && Math.hypot(bs.x - b.x, bs.y - b.y) < bs.size * 0.65 + b.r) {
            bs.hp -= b.dmg;
            advanceQuest("boss_hit", 1);
            hit = true;
          }
        });
        // إصابة اللاعبين الأونلاين
        if (!hit && isOnline && roomRef) {
          Object.keys(remotePlayers).forEach(pid => {
            const rp = remotePlayers[pid];
            if (!rp.shield && Math.hypot(rp.x - b.x, rp.y - b.y) < 42 + b.r) {
              roomRef.child(`hits/${pid}`).push({ dmg: Math.round(b.dmg), from: myId });
              hit = true;
            }
          });
        }
        if (hit) {
          spawnExplosion(b.x, b.y, b.color, b.isHoming ? 18 : 7);
          bullets.splice(i, 1);
        }
      } else {
        if (Math.hypot(player.x - b.x, player.y - b.y) < st.size * 0.55 + b.r) {
          if (now > player.shieldUntil) {
            player.hp -= b.dmg;
            screenShake = 5;
          }
          spawnExplosion(b.x, b.y, b.color, 8);
          bullets.splice(i, 1);
        }
      }
    }
    // تحديث حركة وهجمات البوتات
    for (let i = bots.length - 1; i >= 0; i--) {
      const b = bots[i];
      const bst = STAGES[b.stage];
      b.aiTimer--;
      if (b.aiTimer <= 0) {
        b.aiTimer = 45 + Math.floor(Math.random() * 50);
        const distP = Math.hypot(player.x - b.x, player.y - b.y);
        if (distP < 650 && now > player.stealthUntil) {
          b.targetAngle = Math.atan2(player.y - b.y, player.x - b.x);
        } else {
          b.targetAngle = Math.random() * Math.PI * 2;
        }
      }

      let bSpd = bst.speed * 0.65;
      if (now < b.frozenUntil) bSpd = 0;
      else if (now < b.slowedUntil) bSpd *= 0.45;

      b.angle = b.targetAngle;
      b.vx = Math.cos(b.angle) * bSpd;
      b.vy = Math.sin(b.angle) * bSpd;
      b.x = Math.max(80, Math.min(WORLD_WIDTH - 80, b.x + b.vx));
      b.y = Math.max(90, Math.min(getTerrainY(b.x) - bst.size * 0.4, b.y + b.vy));

      if (Math.hypot(player.x - b.x, player.y - b.y) < 580 && now > player.stealthUntil && now > b.frozenUntil && now - b.lastShot > bst.fireRate * 1.6) {
        b.lastShot = now;
        fireSmartBullet(b, false);
      }

      if (b.hp <= 0) {
        playSfx("boom");
        spawnExplosion(b.x, b.y, bst.color, 25);
        player.kills++;
        player.score += (b.stage + 1) * 140;
        player.xp += (b.stage + 1) * 85;
        advanceQuest("kills", 1);
        checkEvolution();

        if (orbs.length < MAX_ORBS) {
          const dropCount = Math.min(5, MAX_ORBS - orbs.length);
          for (let k = 0; k < dropCount; k++) {
            orbs.push(spawnOrb(b.x + (Math.random() - 0.5) * 60, b.y - 20, 55, true, true));
          }
        }
        bots[i] = spawnBot();
      }
    }

    // الكاميرا والزوم التلقائي الذكي كلما كبرت المركبة
    const autoZoom = Math.max(0.65, 1.05 - player.stage * 0.018);
    camera.zoom += ((autoZoom * camera.manualZoom) - camera.zoom) * 0.08;
    camera.x += (player.x - camera.x) * 0.12;
    camera.y += (player.y - camera.y) * 0.12;

    // رسم العالم والكائنات
    ctx.save();
    ctx.fillStyle = "#0284c7";
    ctx.fillRect(0, 0, width, height);

    const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
    skyGrad.addColorStop(0, "#090d16");
    skyGrad.addColorStop(0.45, "#0369a1");
    skyGrad.addColorStop(1, "#38bdf8");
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

    // رسم البحر والأرض
    ctx.fillStyle = "rgba(2, 132, 199, 0.45)";
    ctx.fillRect(0, SEA_LEVEL, WORLD_WIDTH, 1200);

    ctx.beginPath();
    ctx.moveTo(0, 2600);
    const startX = Math.max(0, Math.floor((camera.x - width / camera.zoom) / 40) * 40);
    const endX = Math.min(WORLD_WIDTH, Math.ceil((camera.x + width / camera.zoom) / 40) * 40);
    for (let gx = startX; gx <= endX; gx += 40) {
      ctx.lineTo(gx, getTerrainY(gx));
    }
    ctx.lineTo(endX, 2600);
    ctx.closePath();
    ctx.fillStyle = "#14532d";
    ctx.fill();
    ctx.strokeStyle = "#22c55e";
    ctx.lineWidth = 5;
    ctx.stroke();

    // رسم النجوم الظاهرة في الكاميرا فقط + الوميض في آخر 5 ثوانٍ
    const viewMargin = 1000 / camera.zoom;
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

    // رسم الصناديق التكتيكية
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
    // رسم الألغام المزروعة
    mines.forEach(m => {
      ctx.save();
      ctx.beginPath();
      ctx.arc(m.x, m.y, 12 + Math.sin(m.pulse) * 2, 0, Math.PI * 2);
      ctx.fillStyle = "#1e293b";
      ctx.fill();
      ctx.strokeStyle = "#ef4444";
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.font = "14px system-ui";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("💣", m.x, m.y);
      ctx.restore();
    });

    // رسم موجات الصدمة والتجميد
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

    // رسم الزعماء الثلاثة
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

    // دالة رسم أي مركبة (لاعب أو بوت أو خصم أونلاين)
    function drawEntity(ent, isMe = false) {
      const est = STAGES[ent.stage] || STAGES[0];
      const sp = sprites[ent.stage];
      ctx.save();
      if (isMe && now < player.stealthUntil) ctx.globalAlpha = 0.35;
      if (!isMe && ent.stealth) { ctx.restore(); return; }

      const auraColor = isMe ? player.skinColor : (ent.skinColor || est.color);
      ctx.beginPath();
      ctx.arc(ent.x, ent.y, est.size * 0.75, 0, Math.PI * 2);
      ctx.strokeStyle = auraColor;
      ctx.lineWidth = isMe ? 3 : 1.5;
      ctx.stroke();

      if ((isMe && now < player.shieldUntil) || (!isMe && ent.shield)) {
        ctx.beginPath();
        ctx.arc(ent.x, ent.y, est.size * 0.95, 0, Math.PI * 2);
        ctx.strokeStyle = "#38bdf8";
        ctx.lineWidth = 3.5;
        ctx.stroke();
      }

      ctx.translate(ent.x, ent.y);
      const facingLeft = Math.cos(ent.angle) < 0;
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

      ctx.fillStyle = isMe ? "#fef08a" : "#fff";
      ctx.font = "bold 11px system-ui";
      ctx.textAlign = "center";
      ctx.fillText(ent.name, ent.x, ent.y - est.size * 0.85);
    }

    bots.forEach(b => {
      if (Math.abs(b.x - camera.x) < viewMargin) drawEntity(b, false);
    });
    Object.values(remotePlayers).forEach(rp => {
      if (Math.abs(rp.x - camera.x) < viewMargin) drawEntity(rp, false);
    });

    player.trail.forEach(tr => {
      ctx.save();
      ctx.globalAlpha = tr.alpha;
      ctx.fillStyle = player.skinColor;
      ctx.beginPath();
      ctx.arc(tr.x, tr.y, tr.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    drawEntity(player, true);

    bullets.forEach(b => {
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

    ctx.restore();

    document.getElementById("lvl-text").innerText = `المستوى ${player.stage + 1} / 20`;
    document.getElementById("ship-title").innerText = st.name;
    document.getElementById("hp-bar").style.width = `${Math.max(0, (player.hp / player.maxHp) * 100)}%`;
    document.getElementById("xp-bar").style.width = `${Math.min(100, (player.xp / st.xp) * 100)}%`;
    document.getElementById("oxy-bar").style.width = `${player.oxygen}%`;

    const cdLeft = Math.ceil((player.skillCooldownUntil - now) / 1000);
    if (cdLeft > 0) {
      skillBtn.classList.add("cooldown");
      skillBtn.innerHTML = `⏳<br>${cdLeft}ث`;
    } else {
      skillBtn.classList.remove("cooldown");
      skillBtn.innerHTML = `⚡<br>قدرة`;
    }

    const allList = [{ name: player.name, score: player.score, isMe: true }, ...bots.map(b => ({ name: b.name, score: b.score })), ...Object.values(remotePlayers).map(r => ({ name: r.name, score: r.score || 0 }))];
    allList.sort((a, b) => b.score - a.score);
    const lbEl = document.getElementById("lb-list");
    if (lbEl) {
      lbEl.innerHTML = allList.slice(0, 5).map((item, idx) =>
        `<div class="lb-row ${item.isMe ? 'lb-me' : ''}"><span>${idx + 1}. ${item.name}</span><span>${Math.floor(item.score)}</span></div>`
      ).join("");
    }

    miniCtx.clearRect(0, 0, 120, 46);
    miniCtx.fillStyle = "#0f172a";
    miniCtx.fillRect(0, 0, 120, 46);
    bosses.forEach(bs => {
      if (!bs.alive) return;
      miniCtx.fillStyle = bs.id === "shark" ? "#38bdf8" : (bs.id === "ufo" ? "#e879f9" : "#ef4444");
      miniCtx.fillRect((bs.x / WORLD_WIDTH) * 120 - 2, (bs.y / 2200) * 46 - 2, 4, 4);
    });
    miniCtx.fillStyle = "#facc15";
    miniCtx.beginPath();
    miniCtx.arc((player.x / WORLD_WIDTH) * 120, (player.y / 2200) * 46, 3, 0, Math.PI * 2);
    miniCtx.fill();

    syncMyPlayerData();
  }
})();
