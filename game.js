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
    const overlay = document.getElementById('ad-overlay');
    const timerTxt = document.getElementById('ad-timer-text');
    overlay.style.display = 'flex';
    let sec = 3;
    timerTxt.innerText = `ستحصل على مكافأتك خلال ${sec} ثوانٍ...`;
    const iv = setInterval(() => {
      sec--;
      if (sec > 0) {
        timerTxt.innerText = `ستحصل على مكافأتك خلال ${sec} ثوانٍ...`;
      } else {
        clearInterval(iv);
        overlay.style.display = 'none';
        onRewardCallback();
      }
    }, 1000);
  }

  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');
  const miniCanvas = document.getElementById('minimap');
  const miniCtx = miniCanvas.getContext('2d');

  function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }
  window.addEventListener('resize', resize);
  resize();

  const myUid = "u_" + Math.random().toString(36).substring(2, 10) + "_" + Date.now().toString(36);
  let currentRoomId = "room_1";
  const remotePlayers = {};
  const arenaChallengers = {};

  const savedData = JSON.parse(localStorage.getItem('aeroEvoSave') || '{}');
  if (savedData.name && document.getElementById('player-name')) {
    document.getElementById('player-name').value = savedData.name;
  }

  function saveProgress(clear = false) {
    if (clear) {
      localStorage.removeItem('aeroEvoActiveRun');
      localStorage.setItem('aeroEvoSave', JSON.stringify({ name: player.name }));
      return;
    }
    localStorage.setItem('aeroEvoSave', JSON.stringify({ name: player.name }));
    if (gameStarted && !inChampionsArena && player.hp > 0) {
      localStorage.setItem('aeroEvoActiveRun', JSON.stringify({
        stage: player.stage,
        xp: player.xp,
        score: player.score,
        hp: player.hp,
        rebirths: player.rebirths,
        stars: player.stars,
        x: player.x,
        y: player.y
      }));
    }
  }

  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  let audioCtx = null;
  function playSfx(type) {
    try {
      if (!audioCtx) audioCtx = new AudioCtx();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      const now = audioCtx.currentTime;

      if (type === 'shoot') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(520, now);
        osc.frequency.exponentialRampToValueAtTime(140, now + 0.08);
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
        osc.start(now); osc.stop(now + 0.08);
      } else if (type === 'boom') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(130, now);
        osc.frequency.exponentialRampToValueAtTime(30, now + 0.25);
        gain.gain.setValueAtTime(0.18, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
        osc.start(now); osc.stop(now + 0.25);
      } else if (type === 'orb') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(660, now);
        osc.frequency.exponentialRampToValueAtTime(980, now + 0.07);
        gain.gain.setValueAtTime(0.06, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
        osc.start(now); osc.stop(now + 0.07);
      } else if (type === 'evo' || type === 'powerup') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(440, now);
        osc.frequency.setValueAtTime(554, now + 0.08);
        osc.frequency.setValueAtTime(659, now + 0.16);
        gain.gain.setValueAtTime(0.14, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
        osc.start(now); osc.stop(now + 0.35);
      } else if (type === 'freeze') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(1200, now);
        osc.frequency.exponentialRampToValueAtTime(400, now + 0.3);
        gain.gain.setValueAtTime(0.15, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
        osc.start(now); osc.stop(now + 0.3);
      }
    } catch (e) {}
  }

  function enterFullscreenAndLandscape() {
    const elem = document.documentElement;
    if (elem.requestFullscreen) elem.requestFullscreen().catch(() => {});
    else if (elem.webkitRequestFullscreen) elem.webkitRequestFullscreen();
    if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => {});
    setTimeout(resize, 200);
  }

  document.addEventListener('touchstart', function autoLandscape() {
    enterFullscreenAndLandscape();
    document.removeEventListener('touchstart', autoLandscape);
  }, { once: true });

  let manualZoomOffset = 0;
  document.getElementById('zoom-in-btn').addEventListener('click', () => {
    manualZoomOffset = Math.min(0.45, manualZoomOffset + 0.12);
  });
  document.getElementById('zoom-out-btn').addEventListener('click', () => {
    manualZoomOffset = Math.max(-0.38, manualZoomOffset - 0.12);
  });

  const WORLD_WIDTH = 11000;
  const SKY_TOP = -1600;
  const SEA_LEVEL = 220;
  const SEA_BOTTOM = 1100;

  const STAGES = [
    { lvl: 1,  name: "جندي مشاة",           era: "land",   xp: 35,   hp: 110, dmg: 12, size: 22, spd: 4.8, color: "#22c55e", cd: 250, img: "تنزيل.jpeg" },
    { lvl: 2,  name: "جندي صاعقة مدرع",     era: "land",   xp: 65,   hp: 145, dmg: 15, size: 24, spd: 5.0, color: "#16a34a", cd: 245, img: "تنزيل (1).jpeg" },
    { lvl: 3,  name: "سيارة استطلاع مدرعة", era: "land",   xp: 110,  hp: 190, dmg: 19, size: 30, spd: 5.8, color: "#84cc16", cd: 240, img: "تنزيل (2).jpeg" },
    { lvl: 4,  name: "دبابة قتالية خفيفة",  era: "land",   xp: 170,  hp: 260, dmg: 24, size: 34, spd: 5.1, color: "#eab308", cd: 235, img: "تنزيل (3).jpeg" },
    { lvl: 5,  name: "دبابة عملاقة ثقيلة",  era: "land",   xp: 240,  hp: 340, dmg: 30, size: 38, spd: 4.8, color: "#ca8a04", cd: 230, img: "تنزيل (4).jpeg" },

    { lvl: 6,  name: "مدرعة برمائية",       era: "sea",    xp: 360,  hp: 410, dmg: 35, size: 36, spd: 5.4, color: "#14b8a6", cd: 220, img: "تنزيل (5).jpeg" },
    { lvl: 7,  name: "زورق صواريخ سريع",    era: "sea",    xp: 500,  hp: 480, dmg: 41, size: 38, spd: 6.2, color: "#06b6d4", cd: 215, img: "تنزيل (6).jpeg" },
    { lvl: 8,  name: "غواصة شبحية (تغوص)",  era: "sea",    xp: 670,  hp: 560, dmg: 48, size: 42, spd: 5.8, color: "#0284c7", cd: 210, stealth: true, img: "تنزيل (7).jpeg" },
    { lvl: 9,  name: "مدمرة بحرية",         era: "sea",    xp: 860,  hp: 660, dmg: 56, size: 46, spd: 5.5, color: "#2563eb", cd: 205, img: "تنزيل (8).jpeg" },
    { lvl: 10, name: "حاملة طائرات عملاقة", era: "sea",    xp: 1100, hp: 790, dmg: 65, size: 52, spd: 5.1, color: "#1d4ed8", cd: 200, img: "تنزيل (9).jpeg" },

    { lvl: 11, name: "مسيّرة برمائية",       era: "air",    xp: 1380, hp: 860,  dmg: 72,  size: 40, spd: 6.4, color: "#38bdf8", cd: 195, stealth: true, img: "تنزيل (10).jpeg" },
    { lvl: 12, name: "مسيّرة قتالية ثقيلة",  era: "air",    xp: 1700, hp: 960,  dmg: 80,  size: 44, spd: 6.7, color: "#6366f1", cd: 190, img: "تنزيل (11).jpeg" },
    { lvl: 13, name: "مروحية أباتشي",       era: "air",    xp: 2050, hp: 1100, dmg: 90,  size: 48, spd: 6.8, color: "#8b5cf6", cd: 185, img: "تنزيل (12).jpeg" },
    { lvl: 14, name: "مقاتلة نفاثة شبحية",  era: "air",    xp: 2450, hp: 1280, dmg: 102, size: 50, spd: 7.5, color: "#d946ef", cd: 180, img: "تنزيل (13).jpeg" },
    { lvl: 15, name: "قاذفة استراتيجية",    era: "air",    xp: 2900, hp: 1480, dmg: 115, size: 54, spd: 7.1, color: "#ec4899", cd: 175, img: "تنزيل (14).jpeg" },

    { lvl: 16, name: "مقاتلة بلازما",       era: "future", xp: 3400, hp: 1720, dmg: 130, size: 56, spd: 7.7, color: "#f43f5e", cd: 170, img: "تنزيل (15).jpeg" },
    { lvl: 17, name: "سفينة حربية مدارية",  era: "future", xp: 4000, hp: 2000, dmg: 148, size: 60, spd: 7.6, color: "#fb923c", cd: 168, img: "تنزيل (19).jpeg" },
    { lvl: 18, name: "مدمرة كواكب",         era: "future", xp: 4700, hp: 2350, dmg: 168, size: 65, spd: 7.5, color: "#f97316", cd: 165, img: "تنزيل (16).jpeg" },
    { lvl: 19, name: "التنين الآلي الأسطوري",era: "future", xp: 5500, hp: 2800, dmg: 190, size: 70, spd: 8.0, color: "#ef4444", cd: 162, img: "تنزيل (17).jpeg" },
    { lvl: 20, name: "إمبراطور المجرة 👑",  era: "future", xp: 6500, hp: 3500, dmg: 220, size: 94, spd: 8.3, color: "#fbbf24", cd: 160, img: "تنزيل (18).jpeg" }
  ];

  function removeWhiteBg(img) {
    const off = document.createElement('canvas');
    const w = img.naturalWidth, h = img.naturalHeight;
    off.width = w; off.height = h;
    const octx = off.getContext('2d');
    octx.drawImage(img, 0, 0);
    const imgData = octx.getImageData(0, 0, w, h);
    const d = imgData.data;
    const vis = new Uint8Array(w * h);
    const stack = [];
    for (let x = 0; x < w; x++) stack.push(x, (h - 1) * w + x);
    for (let y = 0; y < h; y++) stack.push(y * w, y * w + (w - 1));
    while (stack.length > 0) {
      const p = stack.pop();
      if (vis[p]) continue;
      vis[p] = 1;
      const i = p * 4;
      if (d[i] > 230 && d[i + 1] > 230 && d[i + 2] > 230) {
        d[i + 3] = 0;
        const x = p % w, y = (p / w) | 0;
        if (x > 0) stack.push(p - 1);
        if (x < w - 1) stack.push(p + 1);
        if (y > 0) stack.push(p - w);
        if (y < h - 1) stack.push(p + w);
      }
    }
    octx.putImageData(imgData, 0, 0);
    return off;
  }

  const spriteCache = {};
  STAGES.forEach((st, idx) => {
    const img = new Image();
    img.src = encodeURI(st.img);
    img.onload = () => { spriteCache[idx] = removeWhiteBg(img); };
  });

  let bossSprite = null;
  const bossImg = new Image();
  bossImg.src = "image_95ab3e3f.jpg";
  bossImg.onload = () => { bossSprite = removeWhiteBg(bossImg); };

  function getTerrainY(x) {
    if (x < 3000) return 140 + Math.sin(x * 0.004) * 90 + Math.cos(x * 0.009) * 40;
    if (x < 6500) return 200 + Math.sin(((x - 3000) / 3500) * Math.PI) * 680 + Math.sin(x * 0.006) * 45;
    if (x < 9000) return 160 - Math.sin(((x - 6500) / 2500) * Math.PI) * 720 + Math.sin(x * 0.01) * 50;
    return 180 + Math.sin(x * 0.005) * 110;
  }

  function getTerrainSlope(x) {
    return Math.atan2(getTerrainY(x + 12) - getTerrainY(x - 12), 24);
  }

  const hideouts = [
    { x: 650,  y: 110, r: 75, type: "bush", label: "🌿 شجيرة تمويه" },
    { x: 1450, y: 150, r: 85, type: "bunker", label: "🕳️ نفق أرضي آمن" },
    { x: 2350, y: 120, r: 80, type: "bush", label: "🌿 شجيرة تمويه" },
    { x: 4200, y: 780, r: 95, type: "cave", label: "🪸 كهف مرجاني آمن" },
    { x: 5400, y: 760, r: 95, type: "cave", label: "🪸 كهف مرجاني آمن" },
    { x: 7360, y: -220, r: 90, type: "bunker", label: "⛰️ مخبأ جبلي" },
    { x: 8040, y: -320, r: 90, type: "bunker", label: "⛰️ مخبأ جبلي" }
  ];

  const POWERUP_TYPES = [
    { id: "xp_boost", icon: "🎁", name: "صندوق خبرة XP",     color: "#f59e0b", duration: 0 },
    { id: "freeze",   icon: "❄️", name: "تجميد الأعداء",     color: "#38bdf8", duration: 8000 },
    { id: "slow",     icon: "⏳", name: "إبطاء الجميع 50%",  color: "#a855f7", duration: 8000 },
    { id: "turbo",    icon: "⚡", name: "سرعة خارقة +45%",   color: "#facc15", duration: 8000 },
    { id: "power",    icon: "🔥", name: "قوة مضاعفة ×2",     color: "#ef4444", duration: 8000 },
    { id: "shield",   icon: "🛡️", name: "درع حماية كامل",    color: "#22c55e", duration: 7000 }
  ];
  const crates = [];
  function spawnCrate() {
    const cx = 300 + Math.random() * (WORLD_WIDTH - 600);
    const gy = getTerrainY(cx);
    const cy = Math.random() < 0.5 ? gy - 45 : (gy - 180 - Math.random() * 400);
    const pType = POWERUP_TYPES[Math.floor(Math.random() * POWERUP_TYPES.length)];
    return { x: cx, y: cy, type: pType, bob: Math.random() * 6 };
  }

  const clouds = Array.from({ length: 35 }, () => ({
    x: Math.random() * WORLD_WIDTH, y: -1350 + Math.random() * 1100,
    scale: 0.7 + Math.random() * 0.9, spd: 0.25 + Math.random() * 0.3
  }));

  let boss = {
    x: 10050, y: getTerrainY(10050) - 105,
    hp: 15000, maxHp: 15000, alive: true, respawnTimer: 0,
    aggroTarget: null, aggroTimer: 0, lastShot: 0, facing: -1
  };
  let globalKing = { uid: "bot_king", name: "حارس_السماء", stars: 3, defenses: 1, isPlayer: false };
  let inChampionsArena = false;
  let arenaPrepUntil = 0;
  let summonInterval = null;
  let screenShake = 0;

  let gameStarted = false;
  let waveTime = 0;
  let camera = { x: 400, y: 0, zoom: 1.0 };

  let player = {
    id: myUid, name: "البطل", x: 350, y: 0, vx: 0, vy: 0, facing: 1, tilt: 0,
    stage: 0, xp: 0, score: 0, hp: 110, maxHp: 110, oxy: 100,
    rebirths: 0, stars: 0, rebirthReady: false,
    lastShot: 0, dashCd: 0, hitCd: 0, hidden: false, grounded: false,
    autoAimUntil: 0, watchingAd: false,
    activePower: null, powerUntil: 0
  };

  const orbs = [];
  const bullets = [];
  const particles = [];
  const bots = [];

  if (db) {
    db.ref('globalKing').on('value', (snap) => {
      const val = snap.val();
      if (val && val.name) {
        globalKing = {
          uid: val.uid || "bot_king",
          name: val.name,
          stars: val.stars || 3,
          defenses: val.defenses || 0,
          isPlayer: val.uid === myUid
        };
        updateKingBanner();
      }
    });

    db.ref('arenaQueue').on('value', (snap) => {
      const data = snap.val() || {};
      const now = Date.now();
      Object.keys(arenaChallengers).forEach(k => delete arenaChallengers[k]);
      Object.entries(data).forEach(([uid, info]) => {
        if (info && now - info.ts < 15000) {
          arenaChallengers[uid] = info;
          if (uid !== myUid && globalKing.isPlayer && !inChampionsArena && gameStarted) {
            triggerRoyalSummon(info.name, true);
          }
        }
      });
    });
  }

  function joinOnlineRoom() {
    if (!db) return;
    db.ref('rooms').once('value', (snap) => {
      const rooms = snap.val() || {};
      let chosenRoom = "room_1";
      const now = Date.now();
      for (let r = 1; r <= 20; r++) {
        const rName = "room_" + r;
        const pMap = (rooms[rName] && rooms[rName].players) ? rooms[rName].players : {};
        const activeCount = Object.values(pMap).filter(p => p && now - p.ts < 10000).length;
        if (activeCount < 22) {
          chosenRoom = rName;
          break;
        }
      }
      currentRoomId = chosenRoom;
      document.getElementById('room-title').innerText = `🏆 المتصدرون (${chosenRoom.replace('room_', 'غرفة ')})`;

      const myRef = db.ref(`rooms/${currentRoomId}/players/${myUid}`);
      myRef.onDisconnect().remove();
      db.ref(`arenaQueue/${myUid}`).onDisconnect().remove();

      db.ref(`rooms/${currentRoomId}/players`).on('value', (pSnap) => {
        const pData = pSnap.val() || {};
        const tNow = Date.now();
        Object.keys(remotePlayers).forEach(uid => {
          if (!pData[uid] || tNow - pData[uid].ts > 10000) delete remotePlayers[uid];
        });
        Object.entries(pData).forEach(([uid, p]) => {
          if (uid === myUid || !p || tNow - p.ts > 10000) return;
          if (!remotePlayers[uid]) {
            remotePlayers[uid] = { ...p, id: uid };
          } else {
            Object.assign(remotePlayers[uid], p);
          }
        });
      });

      const hitsRef = db.ref(`rooms/${currentRoomId}/hits/${myUid}`);
      hitsRef.onDisconnect().remove();
      hitsRef.on('child_added', (hSnap) => {
        const hit = hSnap.val();
        hSnap.ref.remove();
        if (hit && gameStarted && player.hp > 0 && !player.hidden) {
          const hasShield = player.activePower === "shield" && Date.now() < player.powerUntil;
          if (!hasShield) {
            player.hp -= (hit.dmg || 20);
            spawnExplosion(player.x, player.y, "#ef4444", 8);
          }
        }
      });
    });
  }

  function syncMyOnlineState() {
    if (!db || !gameStarted) return;
    const payload = {
      name: player.name,
      x: Math.round(player.x),
      y: Math.round(player.y),
      facing: player.facing,
      tilt: Number((player.tilt || 0).toFixed(2)),
      stage: player.stage,
      hp: Math.round(player.hp),
      maxHp: Math.round(player.maxHp),
      score: Math.round(player.score),
      stars: player.stars,
      rebirths: player.rebirths,
      hidden: player.hidden,
      inArena: inChampionsArena,
      ts: Date.now()
    };
    db.ref(`rooms/${currentRoomId}/players/${myUid}`).set(payload);
    if (inChampionsArena) {
      db.ref(`arenaQueue/${myUid}`).set({ name: player.name, stage: player.stage, ts: Date.now() });
    } else {
      db.ref(`arenaQueue/${myUid}`).remove();
    }
  }
  setInterval(syncMyOnlineState, 220);

   const MAX_ORBS = 450;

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


  const botNames = ["صقر_مصر", "النسر", "كابتن_عمر", "تنين_النار", "البرق", "الذئب", "شبح_السماء", "ألفا", "الصياد", "العاصفة", "فارس", "نجم_الشمال", "المدمر", "الجوكر", "الأسد", "الرامي"];

  function createBot(id, isEliteChampion = false, customX = null, customY = null) {
    const st = isEliteChampion ? 19 : Math.floor(Math.random() * 15);
    const sData = STAGES[st];
    let bx = customX !== null ? customX : (200 + Math.random() * (WORLD_WIDTH - 500));
    if (customX === null && !isEliteChampion && sData.era === "sea") bx = 3300 + Math.random() * 2800;
    const gy = getTerrainY(bx);
    let by = customY !== null ? customY : (gy - sData.size * 0.65);
    if (customY === null && !isEliteChampion) {
      if (sData.era === "sea") by = Math.max(SEA_LEVEL + 50, gy - 60);
      if (sData.era === "air" || sData.era === "future") by = -250 - Math.random() * 500;
    }

    return {
      id, name: isEliteChampion ? `🛡️ حارس_العرش_${id + 1}` : botNames[id % botNames.length],
      x: bx, y: by, vx: 0, vy: 0, facing: Math.random() < 0.5 ? 1 : -1, tilt: 0,
      stage: st, hp: sData.hp, maxHp: sData.hp, oxy: 100,
      xp: 0, score: (st + 1) * 150,
      rebirths: 0, stars: isEliteChampion ? 3 : 0, isElite: isEliteChampion,
      lastShot: 0, hitCd: 0, hidden: false, grounded: false, provokedByPlayer: isEliteChampion,
      frozenUntil: 0,
      bossHunter: !isEliteChampion && (id % 3 === 0)
    };
  }

  function getMaxHp(ent) {
    return STAGES[ent.stage].hp * (1 + (ent.rebirths || 0) * 0.5);
  }

  function getDamage(ent) {
    let dmg = STAGES[ent.stage].dmg * (1 + (ent.rebirths || 0) * 0.4);
    if (ent.id === myUid && player.activePower === "power" && Date.now() < player.powerUntil) dmg *= 2;
    return dmg;
  }

  function showBanner(text, bg) {
    const b = document.getElementById('evo-banner');
    b.innerText = text;
    if (bg) b.style.background = bg;
    b.classList.add('show');
    setTimeout(() => b.classList.remove('show'), 2800);
  }

  function updateKingBanner() {
    const kb = document.getElementById('king-banner');
    kb.innerText = `👑 ملك اللعبة الحالي: ${globalKing.name} ⭐${globalKing.stars} (دفاعات: ${globalKing.defenses})`;
  }

  function updateTargetsBar() {
    const bar = document.getElementById('targets-bar');
    const cur = player.stage;
    let html = '';
    for (let i = Math.max(0, cur - 2); i <= cur; i++) {
      html += `<img src="${encodeURI(STAGES[i].img)}" class="t-icon t-prey" title="فريسة" />`;
    }
    if (cur < STAGES.length - 1) {
      html += `<img src="${encodeURI(STAGES[cur + 1].img)}" class="t-icon t-danger" title="خطر" />`;
    }
    bar.innerHTML = html;
  }

  function enterChampionsArena(isKingDefending = false) {
    inChampionsArena = true;
    arenaPrepUntil = Date.now() + 3000;
    bullets.length = 0;
    bots.length = 0;

    const onlineCount = Object.keys(arenaChallengers).filter(uid => uid !== myUid).length;
    const spawnPoints = [
      { x: 3780, y: -350 },
      { x: 5820, y: -350 },
      { x: 4350, y: -620 },
      { x: 5250, y: -620 },
      { x: 4800, y: -150 }
    ];

    const myPt = spawnPoints[onlineCount % spawnPoints.length];
    player.x = myPt.x;
    player.y = myPt.y;
    player.vx = 0; player.vy = 0;
    player.facing = 1;
    player.maxHp = getMaxHp(player);
    player.hp = player.maxHp;
    player.oxy = 100;

    const botsNeeded = onlineCount >= 1 ? 0 : 1;
    for (let i = 0; i < botsNeeded; i++) {
      const pt = spawnPoints[(i + 1) % spawnPoints.length];
      bots.push(createBot(i, true, pt.x, pt.y));
    }

    syncMyOnlineState();
    playSfx('evo');
    showBanner(
      isKingDefending ? "🛡️ دخلت الساحة للدفاع عن عرشك! (3ث استعداد)" : "🏆 ساحة الأبطال! البقاء للأقوى (3ث استعداد)",
      "linear-gradient(135deg, #7c3aed, #db2777)"
    );
  }

  function triggerRoyalSummon(challengerName, isRealHuman = true) {
    if (!isRealHuman || !globalKing.isPlayer || inChampionsArena) return;
    const modal = document.getElementById('summon-modal');
    document.getElementById('summon-text').innerHTML = `المبارز البشري (${challengerName}) دخل ساحة الأبطال! هل تريد المحافظة على اللقب؟ أمامك <span id="summon-timer">15</span> ثانية:`;
    modal.style.display = 'block';
    playSfx('evo');

    let timeLeft = 15;
    if (summonInterval) clearInterval(summonInterval);
    summonInterval = setInterval(() => {
      timeLeft--;
      const tSpan = document.getElementById('summon-timer');
      if (tSpan) tSpan.innerText = timeLeft;
      if (timeLeft <= 0) {
        clearInterval(summonInterval);
        modal.style.display = 'none';
        if (db) {
          db.ref('globalKing').set({ uid: "challenger", name: challengerName, stars: 3, defenses: 0 });
        }
        showBanner(`👑 انتهى الوقت! توج (${challengerName}) ملكاً جديداً للعبة!`, "linear-gradient(135deg, #dc2626, #991b1b)");
      }
    }, 1000);
  }

  document.getElementById('defend-btn').addEventListener('click', () => {
    if (summonInterval) clearInterval(summonInterval);
    document.getElementById('summon-modal').style.display = 'none';
    enterChampionsArena(true);
  });

  document.getElementById('forfeit-btn').addEventListener('click', () => {
    if (summonInterval) clearInterval(summonInterval);
    document.getElementById('summon-modal').style.display = 'none';
    if (db) {
      db.ref('globalKing').set({ uid: "bot_king", name: "صقر_الأبطال", stars: 3, defenses: 0 });
    }
    showBanner("🏳️ تنازلت عن اللقب وبقيت في غرفتك.", "linear-gradient(135deg, #475569, #1e293b)");
  });

  function drawGoldStar(cx, cy, spikes, outerRadius, innerRadius, color) {
    let rot = Math.PI / 2 * 3;
    let x = cx, y = cy;
    const step = Math.PI / spikes;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx, cy - outerRadius);
    for (let i = 0; i < spikes; i++) {
      x = cx + Math.cos(rot) * outerRadius;
      y = cy + Math.sin(rot) * outerRadius;
      ctx.lineTo(x, y);
      rot += step;
      x = cx + Math.cos(rot) * innerRadius;
      y = cy + Math.sin(rot) * innerRadius;
      ctx.lineTo(x, y);
      rot += step;
    }
    ctx.lineTo(cx, cy - outerRadius);
    ctx.closePath();
    ctx.shadowColor = color;
    ctx.shadowBlur = 10;
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = "#fffbeb";
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();
  }

  function drawBossMonster() {
    if (!boss.alive) return;
    const angry = Boolean(boss.aggroTarget);

    ctx.save();
    ctx.translate(boss.x, boss.y);

    const auraGrad = ctx.createRadialGradient(0, 0, 20, 0, 0, 145);
    auraGrad.addColorStop(0, angry ? "rgba(239, 68, 68, 0.4)" : "rgba(56, 189, 248, 0.25)");
    auraGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = auraGrad;
    ctx.beginPath(); ctx.arc(0, 0, 145, 0, Math.PI * 2); ctx.fill();

    ctx.save();
    ctx.scale(-boss.facing, 1);

    if (bossSprite) {
      const aspect = bossSprite.width / bossSprite.height;
      const drawH = 220;
      const drawW = drawH * aspect;
      ctx.drawImage(bossSprite, -drawW / 2, -drawH / 2, drawW, drawH);
    } else {
      ctx.fillStyle = angry ? "#dc2626" : "#b45309";
      ctx.beginPath(); ctx.arc(0, 0, 88, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();

    ctx.fillStyle = "#fff";
    ctx.font = "bold 14px system-ui";
    ctx.textAlign = "center";
    ctx.fillText(angry ? "🔥 التنين الحارس (غاضب ويهاجم!)" : "🐉 التنين الحارس العملاق", 0, -125);
    ctx.restore();
  }

  // اختيار نقطة نزول آمنة وفاضية أو وسط لاعبين من نفس مستواك
  function findSafeSpawn(targetStage) {
    const st = STAGES[targetStage] || STAGES[0];
    let bestX = 350, bestY = getTerrainY(350) - st.size * 0.65;
    let bestScore = -999999;

    for (let attempt = 0; attempt < 30; attempt++) {
      let cx = 200 + Math.random() * (WORLD_WIDTH - 1600);
      if (st.era === "land") cx = 200 + Math.random() * 2500;
      else if (st.era === "sea") cx = 3300 + Math.random() * 2800;

      const gy = getTerrainY(cx);
      let cy = gy - st.size * 0.65;
      if (st.era === "sea") cy = Math.max(SEA_LEVEL + 60, gy - 80);
      else if (st.era === "air" || st.era === "future") cy = -300 - Math.random() * 450;

      let minDist = 99999;
      let dangerPenalty = 0;

      bots.forEach(b => {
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

  function startGame(isRevive = false) {
    try { enterFullscreenAndLandscape(); } catch (e) {}
    const nInput = document.getElementById('player-name');
    const n = nInput ? nInput.value.trim() : "";
    if (n) player.name = n;

    inChampionsArena = false;
    if (!isRevive) {
      player.vx = 0; player.vy = 0; player.facing = 1; player.tilt = 0;
      player.stage = 0; player.xp = 0; player.score = 0;
      player.rebirths = 0; player.stars = 0; player.rebirthReady = false;

      const activeRun = JSON.parse(localStorage.getItem('aeroEvoActiveRun') || 'null');
      if (activeRun && activeRun.stage > 0) {
        player.stage = Math.min(19, activeRun.stage);
        player.xp = activeRun.xp || 0;
        player.score = activeRun.score || 0;
        player.rebirths = activeRun.rebirths || 0;
        player.stars = Math.min(3, activeRun.stars || 0);
      }
    }

    if (orbs.length === 0) {
      for (let i = 0; i < 420; i++) orbs.push(spawnOrb());
    }
    if (crates.length === 0) {
      for (let i = 0; i < 16; i++) crates.push(spawnCrate());
    }
    if (bots.length === 0) {
      for (let i = 0; i < 18; i++) bots.push(createBot(i, false));
    }

    const safePos = findSafeSpawn(player.stage);
    player.x = safePos.x;
    player.y = safePos.y;
    player.vx = 0;
    player.vy = 0;

    player.maxHp = getMaxHp(player);
    player.hp = player.maxHp;
    player.oxy = 100;
    player.autoAimUntil = 0;
    player.watchingAd = false;
    player.activePower = null;
    player.powerUntil = 0;

    bullets.length = 0;
    particles.length = 0;
    boss.hp = boss.maxHp; boss.alive = true; boss.aggroTarget = null;

    gameStarted = true;
    saveProgress(false);
    joinOnlineRoom();

    document.getElementById('start-screen').style.display = 'none';
    document.getElementById('gameover-screen').style.display = 'none';
    document.getElementById('rebirth-btn').style.display = player.rebirthReady ? 'flex' : 'none';
    document.getElementById('summon-modal').style.display = 'none';
    document.getElementById('hud').style.display = 'flex';
    updateTargetsBar();
    updateKingBanner();
  }

  document.getElementById('play-btn').addEventListener('click', () => startGame(false));
  document.getElementById('respawn-btn').addEventListener('click', () => {
    saveProgress(true);
    startGame(false);
  });

  document.getElementById('revive-ad-btn').addEventListener('click', () => {
    showRewardedAd(() => {
      startGame(true);
      playSfx('evo');
      showBanner("🎬 عدت للمعركة من نفس مستواك بكامل طاقتك!", "linear-gradient(135deg, #16a34a, #22c55e)");
    });
  });

  document.getElementById('auto-ad-btn').addEventListener('click', () => {
    if (!gameStarted || player.watchingAd) return;
    player.watchingAd = true;
    player.hidden = true;
    showRewardedAd(() => {
      player.watchingAd = false;
      player.autoAimUntil = Date.now() + 25000;
      playSfx('powerup');
      showBanner("🎯 تم تفعيل التصويب التلقائي الذكي لمدة 25 ثانية!", "linear-gradient(135deg, #d97706, #f59e0b)");
    });
  });

  document.getElementById('rebirth-btn').addEventListener('click', () => {
    if (!player.rebirthReady) return;
    player.rebirths++;
    player.rebirthReady = false;
    player.stars = 0;

    if (player.rebirths === 1) player.stage = 14;
    else if (player.rebirths === 2) player.stage = 16;
    else player.stage = 18;

    player.xp = 0;
    const safePos = findSafeSpawn(player.stage);
    player.x = safePos.x;
    player.y = safePos.y;
    player.maxHp = getMaxHp(player);
    player.hp = player.maxHp;
    player.oxy = 100;
    document.getElementById('rebirth-btn').style.display = 'none';
    updateTargetsBar();
    saveProgress(false);
    playSfx('evo');
    const newLvl = STAGES[player.stage].lvl;
    showBanner(`👑 ترقية ذهبية #${player.rebirths}! انطلقت مباشرة من المستوى ${newLvl} بقوة خارقة!`, "linear-gradient(135deg, #eab308, #b45309)");
  });
  let moveTouch = { id: null, sx: 0, sy: 0, dx: 0, dy: 0 };
  let aimTouch = { id: null, sx: 0, sy: 0, angle: 0, active: false };
  const keys = {};

  canvas.addEventListener('touchstart', (e) => {
    if (!gameStarted) return;
    for (const t of e.changedTouches) {
      if (moveTouch.id === null) {
        moveTouch = { id: t.identifier, sx: t.clientX, sy: t.clientY, dx: 0, dy: 0 };
      }
    }
  }, { passive: true });

  canvas.addEventListener('touchmove', (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === moveTouch.id) {
        moveTouch.dx = t.clientX - moveTouch.sx;
        moveTouch.dy = t.clientY - moveTouch.sy;
      }
    }
  }, { passive: true });

  canvas.addEventListener('touchend', (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === moveTouch.id) moveTouch = { id: null, sx: 0, sy: 0, dx: 0, dy: 0 };
    }
  });

  const aimPad = document.getElementById('aim-pad');
  aimPad.addEventListener('touchstart', (e) => {
    e.stopPropagation();
    const t = e.changedTouches[0];
    const rect = aimPad.getBoundingClientRect();
    aimTouch = { id: t.identifier, sx: rect.left + rect.width / 2, sy: rect.top + rect.height / 2, angle: player.facing === 1 ? 0 : Math.PI, active: true };
  }, { passive: true });

  aimPad.addEventListener('touchmove', (e) => {
    e.stopPropagation();
    for (const t of e.changedTouches) {
      if (t.identifier === aimTouch.id) {
        const dx = t.clientX - aimTouch.sx;
        const dy = t.clientY - aimTouch.sy;
        if (Math.hypot(dx, dy) > 6) aimTouch.angle = Math.atan2(dy, dx);
      }
    }
  }, { passive: true });

  aimPad.addEventListener('touchend', (e) => { e.stopPropagation(); aimTouch.active = false; });

  let mouseFiring = false, mouseAngle = 0;
  window.addEventListener('mousemove', (e) => {
    mouseAngle = Math.atan2(e.clientY - canvas.height / 2, e.clientX - canvas.width / 2);
  });
  window.addEventListener('mousedown', (e) => { if (e.target === canvas) mouseFiring = true; });
  window.addEventListener('mouseup', () => { mouseFiring = false; });
  window.addEventListener('keydown', (e) => { keys[e.key.toLowerCase()] = true; });
  window.addEventListener('keyup', (e) => { keys[e.key.toLowerCase()] = false; });

  document.getElementById('dash-btn').addEventListener('click', () => {
    if (!gameStarted || player.dashCd > 0) return;
    player.dashCd = 180;
    player.vx = player.facing * 16;
    if (STAGES[player.stage].era === "air" || STAGES[player.stage].era === "future") player.vy -= 5;
    playSfx('shoot');
    spawnExplosion(player.x, player.y, "#38bdf8", 10);
  });

  function fireSmartBullet(owner, angle, isPlayer, isAuto) {
    const now = Date.now();
    if (inChampionsArena && now < arenaPrepUntil) return;
    if (owner.frozenUntil && now < owner.frozenUntil) return;
    const st = STAGES[owner.stage];
    let cooldown = isAuto ? st.cd * 0.85 : st.cd;
    if (!isPlayer) cooldown *= (owner.stage <= 12 ? 1.30 : 1.20);
    if (isPlayer && player.activePower === "turbo" && now < player.powerUntil) cooldown *= 0.65;
    if (now - owner.lastShot < cooldown) return;
    owner.lastShot = now;
    owner.hidden = false;

    if (isPlayer) playSfx('shoot');

    const speed = 13.5;
    const isPowered = isPlayer && player.activePower === "power" && now < player.powerUntil;
    bullets.push({
      x: owner.x + Math.cos(angle) * (st.size + 8),
      y: owner.y + Math.sin(angle) * (st.size + 8),
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      dmg: getDamage(owner),
      stage: owner.stage,
      color: isPowered ? "#ef4444" : (owner.rebirths > 0 ? "#fbbf24" : st.color),
      radius: isPowered ? 7.5 : 4.5,
      ownerId: isPlayer ? myUid : owner.id,
      life: 52
    });
  }

  function spawnExplosion(x, y, color, count) {
    if (Math.hypot(x - player.x, y - player.y) < 700) {
      screenShake = Math.min(12, screenShake + count * 0.25);
    }
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 1 + Math.random() * 5;
      particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, color, life: 22 + Math.random() * 12, size: 3 + Math.random() * 3.5 });
    }
  }

  function checkEvolution() {
    const st = STAGES[player.stage];
    if (player.xp >= st.xp) {
      if (player.stage < STAGES.length - 1) {
        player.xp -= st.xp;
        player.stage++;
        player.maxHp = getMaxHp(player);
        player.hp = player.maxHp;
        player.oxy = 100;
        updateTargetsBar();
        saveProgress(false);
        playSfx('evo');

        const nextSt = STAGES[player.stage];
        if (player.stage === 19) {
          showBanner("🚨 وصلت للمستوى 20! اجمع 3 نجوم لدخول ساحة الأبطال!", "linear-gradient(135deg, #dc2626, #991b1b)");
        } else if (player.stage === 6) {
          showBanner("🌊 تحولت لغواصة! اتبع السهم الأزرق للبحر واقفز!", "linear-gradient(135deg, #0284c7, #0369a1)");
        } else {
          showBanner(`⚡ مستوى ${nextSt.lvl}: ${nextSt.name}!`, "linear-gradient(135deg, #0284c7, #4f46e5)");
        }
      } else if (!player.rebirthReady) {
        player.rebirthReady = true;
        document.getElementById('rebirth-btn').style.display = 'flex';
        playSfx('evo');
        showBanner("👑 الترقية الذهبية جاهزة في الأعلى!", "linear-gradient(135deg, #eab308, #b45309)");
      }
    }
  }

  function checkHideout(ent) {
    if (ent.stage > 9 || inChampionsArena) return null;
    for (const h of hideouts) {
      if (Math.hypot(ent.x - h.x, ent.y - h.y) < h.r) return h;
    }
    return null;
  }

  function handleUnitCollision(uA, uB) {
    if (uA.hidden || uB.hidden) return;
    if (inChampionsArena && Date.now() < arenaPrepUntil) return;
    const stA = STAGES[uA.stage], stB = STAGES[uB.stage];
    const dx = uB.x - uA.x, dy = uB.y - uA.y;
    const dist = Math.hypot(dx, dy);
    const minDist = (stA.size + stB.size) * 0.8;

    if (dist < minDist && dist > 0) {
      const nx = dx / dist, ny = dy / dist;
      const overlap = minDist - dist;

      if (uA.stage >= 2 && uB.stage <= 1 && !(uB.id === myUid && uB.rebirths > 0)) {
        uB.hp = 0; spawnExplosion(uB.x, uB.y, "#ef4444", 16); return;
      }
      if (uB.stage >= 2 && uA.stage <= 1 && !(uA.id === myUid && uA.rebirths > 0)) {
        uA.hp = 0; spawnExplosion(uA.x, uA.y, "#ef4444", 16); return;
      }

      uA.x -= nx * overlap * 0.55;
      uB.x += nx * overlap * 0.55;
      if (stA.era !== "land") uA.y -= ny * overlap * 0.55;
      if (stB.era !== "land") uB.y += ny * overlap * 0.55;

      uA.vx = -nx * 7;
      uB.vx = nx * 7;

      if (uA.hitCd <= 0 && uB.hitCd <= 0) {
        uA.hitCd = 24; uB.hitCd = 24;
        spawnExplosion((uA.x + uB.x) / 2, (uA.y + uB.y) / 2, "#fbbf24", 8);
        const shieldA = (uA.id === myUid && player.activePower === "shield" && Date.now() < player.powerUntil) ? 0 : 1;
        const shieldB = (uB.id === myUid && player.activePower === "shield" && Date.now() < player.powerUntil) ? 0 : 1;
        uA.hp -= getDamage(uB) * 0.7 * shieldA;
        uB.hp -= getDamage(uA) * 0.7 * shieldB;
      }
    }
  }

  function updatePhysics(ent, isPlayer, ix, iy) {
    const now = Date.now();
    if (ent.frozenUntil && now < ent.frozenUntil) return null;

    const st = STAGES[ent.stage];
    const inWater = ent.y > SEA_LEVEL;
    if (ent.hitCd > 0) ent.hitCd--;

    let powerSpdMult = 1.0;
    if (isPlayer && player.activePower === "turbo" && now < player.powerUntil) powerSpdMult = 1.45;
    if (!isPlayer && player.activePower === "slow" && now < player.powerUntil) powerSpdMult = 0.5;

    if (Math.abs(ix) > 0.1) {
      const spdMult = ((inWater && st.era === "land") ? 0.65 : 1.0) * powerSpdMult;
      ent.vx += (ix * st.spd * spdMult - ent.vx) * 0.25;
      ent.facing = ix > 0 ? 1 : -1;
    } else {
      ent.vx *= 0.82;
    }

    if (st.era === "land") {
      if (inWater) {
        ent.vy += 0.12;
        if (iy < -0.25) ent.vy = -4.0;
        ent.vy *= 0.9;
        ent.tilt = 0;
      } else {
        if (st.lvl <= 2 && iy < -0.55 && ent.grounded) {
          ent.vy = -9.8; ent.grounded = false;
        } else {
          ent.vy += 0.55;
        }
      }
    } else if (st.era === "sea") {
      if (inWater) {
        ent.vy = iy * st.spd * powerSpdMult;
        ent.tilt = Math.max(-0.35, Math.min(0.35, ent.vy * 0.06)) * ent.facing;
      } else {
        ent.vy += 0.45;
        if (ent.grounded && (Math.abs(ix) > 0.2 || iy < -0.3)) {
          ent.vy = -8.5;
          ent.vx = ent.facing * (st.spd * 1.45);
          ent.grounded = false;
        }
        ent.tilt = 0;
      }
    } else {
      const waterSlow = (inWater && !st.stealth) ? 0.6 : 1.0;
      ent.vy = iy * st.spd * waterSlow * powerSpdMult;
      ent.tilt = Math.max(-0.4, Math.min(0.4, ent.vy * 0.055)) * ent.facing;
    }

    ent.x += ent.vx;
    ent.y += ent.vy;

    const minX = inChampionsArena ? 3600 : 40;
    const maxX = inChampionsArena ? 6000 : (WORLD_WIDTH - 40);
    ent.x = Math.max(minX, Math.min(maxX, ent.x));
    ent.y = Math.max(SKY_TOP + 50, ent.y);

    const gy = getTerrainY(ent.x);
    const footY = ent.y + st.size * 0.65;
    if (footY >= gy || (st.era === "land" && !inWater && ent.grounded && gy - footY < 16)) {
      ent.y = gy - st.size * 0.65;
      ent.vy = 0;
      ent.grounded = true;
      ent.tilt = st.lvl >= 3 ? getTerrainSlope(ent.x) * 0.65 : 0;
    } else {
      ent.grounded = false;
      if (st.era === "land") ent.tilt = 0;
    }

    if (st.era === "land" && inWater) {
      ent.oxy = Math.max(0, ent.oxy - 0.2);
      if (ent.oxy === 0) ent.hp -= 0.35;
    } else if (st.era === "sea" && !inWater && st.lvl >= 7) {
      ent.oxy = Math.max(0, ent.oxy - 0.11);
      if (ent.oxy === 0) ent.hp -= 0.35;
    } else if ((st.era === "air" || st.era === "future") && inWater && !st.stealth) {
      ent.oxy = Math.max(0, ent.oxy - 0.3);
      if (ent.oxy === 0) ent.hp -= 0.4;
    } else {
      ent.oxy = Math.min(100, ent.oxy + 0.45);
    }

    const hideout = checkHideout(ent);
    const deepStealth = inWater && st.stealth && ent.y > SEA_LEVEL + 65 && (now - ent.lastShot > 900);
    ent.hidden = Boolean(hideout || deepStealth || (isPlayer && player.watchingAd));
    return hideout;
  }

  function drawWorld() {
    const skyGrad = ctx.createLinearGradient(0, SKY_TOP, 0, SEA_LEVEL + 100);
    if (inChampionsArena) {
      skyGrad.addColorStop(0, "#3b0764");
      skyGrad.addColorStop(1, "#7e22ce");
    } else {
      skyGrad.addColorStop(0, "#0284c7");
      skyGrad.addColorStop(0.65, "#38bdf8");
      skyGrad.addColorStop(1, "#bae6fd");
    }
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, SKY_TOP, WORLD_WIDTH, SEA_LEVEL - SKY_TOP + 200);

    ctx.fillStyle = "rgba(255,255,255,0.8)";
    clouds.forEach(c => {
      c.x += c.spd;
      if (c.x > WORLD_WIDTH) c.x = 0;
      ctx.beginPath();
      ctx.arc(c.x, c.y, 34 * c.scale, 0, Math.PI * 2);
      ctx.arc(c.x + 32 * c.scale, c.y - 10 * c.scale, 40 * c.scale, 0, Math.PI * 2);
      ctx.fill();
    });

    const seaGrad = ctx.createLinearGradient(0, SEA_LEVEL, 0, SEA_BOTTOM);
    seaGrad.addColorStop(0, "rgba(2, 132, 199, 0.85)");
    seaGrad.addColorStop(1, "rgba(7, 89, 133, 0.98)");
    ctx.fillStyle = seaGrad;
    ctx.fillRect(2800, SEA_LEVEL, 4000, SEA_BOTTOM - SEA_LEVEL + 300);

    waveTime += 0.05;
    ctx.strokeStyle = "#e0f2fe";
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (let wx = 2800; wx <= 6800; wx += 40) {
      const wy = SEA_LEVEL + Math.sin(wx * 0.02 + waveTime) * 5;
      if (wx === 2800) ctx.moveTo(wx, wy); else ctx.lineTo(wx, wy);
    }
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, SEA_BOTTOM + 400);
    for (let gx = 0; gx <= WORLD_WIDTH; gx += 35) ctx.lineTo(gx, getTerrainY(gx));
    ctx.lineTo(WORLD_WIDTH, SEA_BOTTOM + 400);
    ctx.closePath();
    ctx.fillStyle = "#78350f";
    ctx.fill();

    ctx.lineWidth = 14;
    ctx.beginPath();
    for (let gx = 0; gx <= WORLD_WIDTH; gx += 35) {
      const gy = getTerrainY(gx);
      if (gx === 0) ctx.moveTo(gx, gy); else ctx.lineTo(gx, gy);
    }
    ctx.strokeStyle = "#22c55e";
    ctx.stroke();

    if (!inChampionsArena) {
      hideouts.forEach(h => {
        ctx.save();
        ctx.beginPath(); ctx.arc(h.x, h.y, h.r, 0, Math.PI * 2);
        ctx.fillStyle = h.type === "bush" ? "rgba(22, 163, 74, 0.78)" :
                        h.type === "cave" ? "rgba(14, 116, 144, 0.8)" : "rgba(30, 41, 59, 0.85)";
        ctx.fill();
        ctx.strokeStyle = "#4ade80"; ctx.lineWidth = 2; ctx.setLineDash([6, 4]); ctx.stroke();
        ctx.fillStyle = "#fff"; ctx.font = "bold 11px system-ui"; ctx.textAlign = "center";
        ctx.fillText(h.label, h.x, h.y - h.r - 6);
        ctx.restore();
      });

      drawBossMonster();
    } else {
      ctx.strokeStyle = "#fbbf24";
      ctx.lineWidth = 10;
      ctx.strokeRect(3600, SKY_TOP + 40, 2400, SEA_BOTTOM - SKY_TOP);
    }
  }

  function drawCharacter(ent, isPlayer, isOnlineHuman = false) {
    const st = STAGES[ent.stage] || STAGES[0];
    const s = st.size;
    if (!isPlayer && ent.hidden) return;

    ctx.save();
    if (ent.hidden) ctx.globalAlpha = 0.35;
    ctx.translate(ent.x, ent.y);

    const now = Date.now();
    if (isPlayer && player.activePower === "shield" && now < player.powerUntil) {
      ctx.beginPath(); ctx.arc(0, 0, s * 1.4, 0, Math.PI * 2);
      ctx.strokeStyle = "#4ade80"; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = "rgba(74, 222, 128, 0.18)"; ctx.fill();
    }
    if (ent.frozenUntil && now < ent.frozenUntil) {
      ctx.beginPath(); ctx.arc(0, 0, s * 1.35, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(56, 189, 248, 0.45)"; ctx.fill();
    }

    const isKing = (isPlayer && globalKing.isPlayer) || (!isPlayer && ent.id === globalKing.uid);
    const isGold = (ent.rebirths || 0) > 0 || isKing;
    ctx.fillStyle = isGold ? "#fbbf24" : (isOnlineHuman ? "#38bdf8" : "#0f172a");
    ctx.font = "bold 12px system-ui";
    ctx.textAlign = "center";
    const starTxt = ent.stars > 0 ? ` ⭐${ent.stars}` : "";
    const titleTxt = isKing ? "👑 ملك اللعبة: " : (isOnlineHuman ? "🌐 " : (isGold ? "👑 " : ""));
    ctx.fillText(`${titleTxt}[${st.lvl}] ${ent.name}${starTxt}`, 0, -s - 18);

    const hpW = Math.max(36, s * 1.4);
    ctx.fillStyle = "rgba(0,0,0,0.6)";
    ctx.fillRect(-hpW / 2, -s - 13, hpW, 5);
    ctx.fillStyle = isPlayer ? "#22c55e" : (isOnlineHuman ? "#38bdf8" : "#ef4444");
    ctx.fillRect(-hpW / 2, -s - 13, hpW * Math.max(0, ent.hp / (ent.maxHp || st.hp)), 5);

    ctx.scale(ent.facing || 1, 1);
    ctx.rotate((ent.tilt || 0) * (ent.facing || 1));

    const cached = spriteCache[ent.stage];
    if (cached) {
      const aspect = cached.width / cached.height;
      const drawH = s * 2.1;
      const drawW = drawH * aspect;
      ctx.drawImage(cached, -drawW / 2, -drawH / 2, drawW, drawH);
    } else {
      ctx.fillStyle = st.color;
      ctx.beginPath(); ctx.arc(0, 0, s * 0.7, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  function drawMinimap() {
    const mw = miniCanvas.width, mh = miniCanvas.height;
    miniCtx.clearRect(0, 0, mw, mh);
    const sx = mw / WORLD_WIDTH;

    miniCtx.fillStyle = "#166534"; miniCtx.fillRect(0, 0, 3000 * sx, mh);
    miniCtx.fillStyle = "#0369a1"; miniCtx.fillRect(3000 * sx, 0, 3500 * sx, mh);
    miniCtx.fillStyle = "#475569"; miniCtx.fillRect(6500 * sx, 0, 2500 * sx, mh);
    miniCtx.fillStyle = "#991b1b"; miniCtx.fillRect(9000 * sx, 0, 2000 * sx, mh);

    if (boss.alive && !inChampionsArena) {
      miniCtx.fillStyle = "#fbbf24";
      miniCtx.beginPath(); miniCtx.arc(boss.x * sx, mh * 0.6, 3.5, 0, Math.PI * 2); miniCtx.fill();
    }

    Object.values(remotePlayers).forEach(rp => {
      if (Boolean(rp.inArena) === inChampionsArena) {
        miniCtx.fillStyle = "#38bdf8";
        miniCtx.beginPath(); miniCtx.arc(rp.x * sx, mh * 0.5, 2.5, 0, Math.PI * 2); miniCtx.fill();
      }
    });

    miniCtx.fillStyle = "#4ade80";
    miniCtx.beginPath(); miniCtx.arc(player.x * sx, mh * 0.5, 3, 0, Math.PI * 2); miniCtx.fill();
  }

  function loop() {
    requestAnimationFrame(loop);
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (gameStarted) {
      const now = Date.now();
      if (player.dashCd > 0) player.dashCd--;

      let ix = 0, iy = 0;
      if (moveTouch.id !== null) {
        ix = Math.max(-1, Math.min(1, moveTouch.dx / 45));
        iy = Math.max(-1, Math.min(1, moveTouch.dy / 45));
      }
      if (keys['arrowright'] || keys['d']) ix = 1;
      if (keys['arrowleft'] || keys['a']) ix = -1;
      if (keys['arrowup'] || keys['w']) iy = -1;
      if (keys['arrowdown'] || keys['s']) iy = 1;

      const myHideout = updatePhysics(player, true, ix, iy);

      if (player.stage < 19 && player.hp < player.maxHp && player.oxy > 0) {
        player.hp += 0.08;
      }

      const pHud = document.getElementById('powerup-hud');
      if (player.activePower && now < player.powerUntil) {
        const pObj = POWERUP_TYPES.find(p => p.id === player.activePower);
        const rem = Math.ceil((player.powerUntil - now) / 1000);
        pHud.style.display = 'block';
        pHud.innerText = `${pObj.icon} ${pObj.name} (${rem}ث)`;
      } else {
        player.activePower = null;
        pHud.style.display = 'none';
      }

      const autoActive = now < player.autoAimUntil;
      const adBtn = document.getElementById('auto-ad-btn');
      if (autoActive) {
        adBtn.innerText = `🎯 تلقائي (${Math.ceil((player.autoAimUntil - now) / 1000)}ث)`;
      } else {
        adBtn.innerText = "🎬🎯 تلقائي (25ث)";
      }

      if (!player.hidden) {
        if (autoActive) {
          let nearest = null, minD = 480;
          bots.forEach(b => {
            if (b.hidden) return;
            const d = Math.hypot(b.x - player.x, b.y - player.y);
            if (d < minD) { minD = d; nearest = b; }
          });
          Object.values(remotePlayers).forEach(rp => {
            if (rp.hidden || Boolean(rp.inArena) !== inChampionsArena) return;
            const d = Math.hypot(rp.x - player.x, rp.y - player.y);
            if (d < minD) { minD = d; nearest = rp; }
          });
          if (nearest) fireSmartBullet(player, Math.atan2(nearest.y - player.y, nearest.x - player.x), true, true);
        } else if (aimTouch.active) {
          fireSmartBullet(player, aimTouch.angle, true, false);
        } else if (mouseFiring) {
          fireSmartBullet(player, mouseAngle, true, false);
        }
      }

            const st = STAGES[player.stage];
      const magnetR = player.stage <= 4 ? 32 : 8;
      for (let i = orbs.length - 1; i >= 0; i--) {
        const o = orbs[i];

        if (o.expiresAt && now > o.expiresAt) {
          orbs.splice(i, 1);
          continue;
        }

        if (Math.hypot(player.x - o.x, player.y - o.y) < st.size + o.r + magnetR) {
          if (o.expiresAt || orbs.length > MAX_ORBS) {
            orbs.splice(i, 1);
          } else {
            orbs[i] = spawnOrb();
          }
          player.xp += o.val;
          player.score += o.val;
          playSfx('orb');
          checkEvolution();
        }
      }



      for (let i = crates.length - 1; i >= 0; i--) {
        const c = crates[i];
        if (Math.hypot(player.x - c.x, player.y - c.y) < st.size + 24) {
          if (c.type.id === "xp_boost") {
            const curLvl = player.stage + 1;
            let pct = 1.0;
            if (curLvl <= 10) pct = 1.0;
            else if (curLvl <= 15) pct = 0.50;
            else if (curLvl <= 17) pct = 0.25;
            else pct = 0.12;

            const gainedXp = Math.floor(st.xp * pct);
            player.xp += gainedXp;
            player.score += gainedXp;
            playSfx('evo');
            spawnExplosion(c.x, c.y, "#f59e0b", 22);
            showBanner(`🎁 صندوق خبرة! +${gainedXp} XP (${Math.round(pct * 100)}% من المستوى)`, "linear-gradient(135deg, #d97706, #f59e0b)");
            checkEvolution();
          } else {
            player.activePower = c.type.id;
            player.powerUntil = now + c.type.duration;
            playSfx(c.type.id === "freeze" ? 'freeze' : 'powerup');
            spawnExplosion(c.x, c.y, c.type.color, 18);

            if (c.type.id === "freeze") {
              bots.forEach(b => {
                if (Math.hypot(b.x - player.x, b.y - player.y) < 750) b.frozenUntil = now + 4500;
              });
              showBanner("❄️ موجة تجميد! تم تجميد جميع الأعداء القريبين!", "linear-gradient(135deg, #0284c7, #38bdf8)");
            } else {
              showBanner(`${c.type.icon} حصلت على قدرة: ${c.type.name}!`, "linear-gradient(135deg, #4f46e5, #0ea5e9)");
            }
          }
          crates[i] = spawnCrate();
        }
      }

      if (!inChampionsArena) {
        if (!boss.alive) {
          boss.respawnTimer--;
          if (boss.respawnTimer <= 0) { boss.hp = boss.maxHp; boss.alive = true; boss.aggroTarget = null; }
        } else if (boss.aggroTarget) {
          boss.aggroTimer--;
          if (boss.aggroTimer <= 0 || boss.aggroTarget.hp <= 0) {
            boss.aggroTarget = null;
          } else {
            boss.facing = boss.aggroTarget.x >= boss.x ? 1 : -1;
            if (now - boss.lastShot > 650) {
              boss.lastShot = now;
              const ang = Math.atan2(boss.aggroTarget.y - boss.y, boss.aggroTarget.x - boss.x);
              bullets.push({ x: boss.x + boss.facing * 75, y: boss.y - 10, vx: Math.cos(ang) * 11, vy: Math.sin(ang) * 11, dmg: 65, stage: 18, color: "#ef4444", radius: 7, ownerId: "boss", life: 60 });
            }
          }
        }
      }

      for (let i = 0; i < bots.length; i++) {
        const b = bots[i];
        const bst = STAGES[b.stage];
        let target = null, minD = inChampionsArena ? 2200 : 460;
        let attackBoss = false;

        if (inChampionsArena) {
          if (!player.hidden) {
            const dp = Math.hypot(player.x - b.x, player.y - b.y);
            if (dp < minD) { minD = dp; target = player; }
          }
          for (let j = 0; j < bots.length; j++) {
            if (i === j || bots[j].hidden) continue;
            const distB = Math.hypot(bots[j].x - b.x, bots[j].y - b.y);
            if (distB < minD) { minD = distB; target = bots[j]; }
          }
        } else {
          if (b.bossHunter && boss.alive && b.stage >= 8 && Math.hypot(boss.x - b.x, boss.y - b.y) < 650) {
            target = boss;
            attackBoss = true;
          } else if (!player.hidden && (player.stage >= 3 || b.provokedByPlayer)) {
            const dp = Math.hypot(player.x - b.x, player.y - b.y);
            if (dp < minD) { minD = dp; target = player; }
          }

          if (!target) {
            for (let j = 0; j < bots.length; j++) {
              if (i === j || bots[j].hidden) continue;
              const distB = Math.hypot(bots[j].x - b.x, bots[j].y - b.y);
              if (distB < minD) { minD = distB; target = bots[j]; }
            }
          }
        }

        let nearestOrb = null, minOrbD = 300;
        if (!inChampionsArena) {
          for (let k = orbs.length - 1; k >= 0; k--) {
            const o = orbs[k];
            const od = Math.hypot(o.x - b.x, o.y - b.y);
            if (od < bst.size + o.r + 10) {
              if (o.expiresAt || orbs.length > MAX_ORBS) {
                orbs.splice(k, 1);
              } else {
                orbs[k] = spawnOrb();
              }
              b.xp = (b.xp || 0) + o.val * 0.65;
              b.score = (b.score || (b.stage + 1) * 150) + o.val;
              if (b.xp >= bst.xp && b.stage < 19) {
                b.xp -= bst.xp; b.stage++;
                b.maxHp = STAGES[b.stage].hp; b.hp = b.maxHp;
              }
            } else if (od < minOrbD && b.stage < 19) {
              minOrbD = od; nearestOrb = o;
            }
          }
        }

        let bxIn = b.facing, byIn = 0;
        if (target && !b.hidden) {
          const distToTarget = Math.hypot(target.x - b.x, target.y - b.y);
          if (attackBoss && distToTarget < 260) {
            bxIn = (target.x > b.x ? -0.5 : 0.5);
            byIn = Math.sin(now * 0.004 + b.id) * 0.8;
          } else {
            bxIn = target.x > b.x ? 1 : -1;
            byIn = target.y > b.y ? 0.6 : -0.8;
          }
          fireSmartBullet(b, Math.atan2(target.y - b.y, target.x - b.x), false, false);
        } else if (nearestOrb) {
          bxIn = nearestOrb.x > b.x ? 0.8 : -0.8;
          byIn = nearestOrb.y > b.y ? 0.6 : -0.7;
        } else {
          if (Math.random() < 0.02) b.facing *= -1;
          bxIn = b.facing * 0.7;
          byIn = Math.sin(now * 0.002 + b.id) * 0.5;
        }

        updatePhysics(b, false, bxIn, byIn);
        handleUnitCollision(player, b);
        for (let j = i + 1; j < bots.length; j++) handleUnitCollision(b, bots[j]);
      }

      for (let i = bullets.length - 1; i >= 0; i--) {
        const bul = bullets[i];
        let nearestT = null, bestD = 150;
        if (bul.ownerId !== myUid && !player.hidden) {
          const d = Math.hypot(player.x - bul.x, player.y - bul.y);
          if (d < bestD) { bestD = d; nearestT = player; }
        }
        bots.forEach(b => {
          if (bul.ownerId === b.id || b.hidden) return;
          const d = Math.hypot(b.x - bul.x, b.y - bul.y);
          if (d < bestD) { bestD = d; nearestT = b; }
        });
        if (nearestT) {
          const curAng = Math.atan2(bul.vy, bul.vx);
          const tarAng = Math.atan2(nearestT.y - bul.y, nearestT.x - bul.x);
          let diff = tarAng - curAng;
          while (diff < -Math.PI) diff += Math.PI * 2;
          while (diff > Math.PI) diff -= Math.PI * 2;
          if (Math.abs(diff) < 0.35) {
            const spd = Math.hypot(bul.vx, bul.vy);
            const newAng = curAng + diff * 0.14;
            bul.vx = Math.cos(newAng) * spd;
            bul.vy = Math.sin(newAng) * spd;
          }
        }

        bul.x += bul.vx; bul.y += bul.vy; bul.life--;
        let hit = false;

        if (!inChampionsArena && boss.alive && bul.ownerId !== "boss" && Math.hypot(bul.x - boss.x, bul.y - boss.y) < 88) {
          boss.hp -= bul.dmg;
          const attacker = bul.ownerId === myUid ? player : bots.find(b => b.id === bul.ownerId);
          if (attacker) {
            boss.aggroTarget = attacker;
            boss.aggroTimer = 360;
          }
          spawnExplosion(bul.x, bul.y, "#fbbf24", 6);
          hit = true;
          if (boss.hp <= 0) {
            boss.alive = false; boss.respawnTimer = 3600;
            playSfx('boom');
            spawnExplosion(boss.x, boss.y, "#fbbf24", 45);
            const spaceLeft = Math.max(0, MAX_ORBS - orbs.length);
            const dropCount = Math.min(18, spaceLeft);
            for (let k = 0; k < dropCount; k++) {
              orbs.push(spawnOrb(boss.x + (Math.random() - 0.5) * 160, boss.y - 40, 90, true, true));
            }
            if (bul.ownerId === myUid) {
              player.xp += 1800; player.score += 2500; checkEvolution();
              showBanner(`🏆 ${player.name} قضى على التنين الحارس (+2500 نقطة)!`, "linear-gradient(135deg, #eab308, #b45309)");
            }
          }
        }

        if (!hit && bul.ownerId === myUid) {
          for (const rp of Object.values(remotePlayers)) {
            if (rp.hidden || Boolean(rp.inArena) !== inChampionsArena) continue;
            const rpSt = STAGES[rp.stage] || STAGES[0];
            if (Math.hypot(bul.x - rp.x, bul.y - rp.y) < rpSt.size) {
              if (db) {
                db.ref(`rooms/${currentRoomId}/hits/${rp.id}`).push({ from: myUid, dmg: Math.round(bul.dmg) });
              }
              spawnExplosion(bul.x, bul.y, bul.color, 8);
              player.score += 35;
              hit = true;
              break;
            }
          }
        }

        if (!hit && bul.ownerId !== myUid && !player.hidden) {
          if (Math.hypot(bul.x - player.x, bul.y - player.y) < st.size) {
            const hasShield = player.activePower === "shield" && now < player.powerUntil;
            if (!hasShield) {
              const diff = bul.stage - player.stage;
              const mult = diff >= 4 ? 0.32 : (player.stage - bul.stage >= 3 ? 0.15 : 1.0);
              player.hp -= bul.dmg * mult;
            }
            spawnExplosion(bul.x, bul.y, bul.color, 5);
            hit = true;
          }
        }

        if (!hit) {
          for (let j = bots.length - 1; j >= 0; j--) {
            const b = bots[j];
            if (bul.ownerId === b.id || b.hidden) continue;
            const bst = STAGES[b.stage];
            if (Math.hypot(bul.x - b.x, bul.y - b.y) < bst.size) {
              if (bul.ownerId === myUid) b.provokedByPlayer = true;
              const diff = bul.stage - b.stage;
              const mult = diff >= 4 ? 0.32 : (b.stage - bul.stage >= 3 ? 0.15 : 1.0);
              b.hp -= bul.dmg * mult;
              spawnExplosion(bul.x, bul.y, bul.color, 6);
              hit = true;

              if (b.hp <= 0) {
                playSfx('boom');
                spawnExplosion(b.x, b.y, bst.color, 25);
                if (!inChampionsArena && orbs.length < MAX_ORBS) {
                  const dropCount = Math.min(5, MAX_ORBS - orbs.length);
                  for (let k = 0; k < dropCount; k++) {
                    orbs.push(spawnOrb(b.x + (Math.random() - 0.5) * 60, b.y - 20, 55, true, true));
                  }
                }
                
                if (bul.ownerId === myUid) {
                  player.score += 180;
                  player.xp += 130;
                  const lvlGap = player.stage - b.stage;
                  const healPct = lvlGap <= 1 ? 0.50 : (lvlGap <= 7 ? 0.15 : 0.02);
                  player.hp = Math.min(player.maxHp, player.hp + player.maxHp * healPct);
                  if (player.stage === 19) {
                    player.stars = Math.min(3, player.stars + 1);
                    if (player.stars >= 3 && !inChampionsArena && !globalKing.isPlayer) {
                      enterChampionsArena(false);
                    }
                  }
                  checkEvolution();
                }
                if (inChampionsArena) {
                  bots.splice(j, 1);
                } else {
                  bots[j] = createBot(b.id, false);
                }
              }
              break;
            }
          }
        }

        if (hit || bul.life <= 0) bullets.splice(i, 1);
      }

      if (inChampionsArena && now > arenaPrepUntil) {
        const onlineInArena = Object.values(remotePlayers).filter(rp => rp.inArena && rp.hp > 0).length;
        if (bots.length === 0 && onlineInArena === 0) {
          inChampionsArena = false;
          player.stars = 0;
          const newDef = globalKing.isPlayer ? (globalKing.defenses + 1) : 1;
          if (db) {
            db.ref('globalKing').set({ uid: myUid, name: player.name, stars: 3, defenses: newDef });
          }
          globalKing = { uid: myUid, name: player.name, stars: 3, defenses: newDef, isPlayer: true };
          updateKingBanner();
          saveProgress(false);
          playSfx('evo');
          showBanner(`👑 تتويج ملكي أونلاين! (${player.name}) هو ملك اللعبة الآن!`, "linear-gradient(135deg, #eab308, #b45309)");
          for (let m = 0; m < 18; m++) bots.push(createBot(m, false));
        }
      }

      for (let j = bots.length - 1; j >= 0; j--) {
        if (bots[j].hp <= 0) {
          if (inChampionsArena) bots.splice(j, 1);
          else bots[j] = createBot(bots[j].id, false);
        }
      }

      if (player.hp <= 0) {
        playSfx('boom');
        const wasInArena = inChampionsArena;
        gameStarted = false;
        inChampionsArena = false;
        saveProgress(true);
        if (wasInArena && globalKing.isPlayer && db) {
          db.ref('globalKing').set({ uid: "bot_king", name: "حارس_العرش", stars: 3, defenses: 0 });
        }
        document.getElementById('hud').style.display = 'none';
        document.getElementById('gameover-screen').style.display = 'flex';
        document.getElementById('final-stats').innerText = wasInArena
          ? "سقطت في ساحة الأبطال! يمكنك العودة بإعلان أو البدء من المستوى 1."
          : `وصلت إلى المستوى ${st.lvl} (${st.name}) • النجوم: ${player.stars} ⭐`;
      }

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx; p.y += p.vy; p.life--;
        if (p.life <= 0) particles.splice(i, 1);
      }

      const autoZoom = 1.0 - player.stage * 0.015;
      const targetZoom = Math.max(0.45, Math.min(1.5, autoZoom + manualZoomOffset));
      camera.zoom += (targetZoom - camera.zoom) * 0.08;
      camera.x += (player.x - camera.x) * 0.1;
      camera.y += (player.y - camera.y) * 0.1;

      document.getElementById('lvl-text').innerText = `المستوى ${st.lvl} / 20 ${player.rebirths > 0 ? `(👑×${player.rebirths})` : ''}`;
      document.getElementById('ship-title').innerText = st.name;
      document.getElementById('hp-bar').style.width = Math.max(0, (player.hp / player.maxHp) * 100) + '%';
      document.getElementById('xp-bar').style.width = Math.min(100, (player.xp / st.xp) * 100) + '%';
      document.getElementById('oxy-bar').style.width = player.oxy + '%';

      const bossHud = document.getElementById('boss-hud');
      if (!inChampionsArena && boss.alive && Math.hypot(player.x - boss.x, player.y - boss.y) < 1100) {
        bossHud.style.display = 'block';
        document.getElementById('boss-hp-bar').style.width = Math.max(0, (boss.hp / boss.maxHp) * 100) + '%';
      } else {
        bossHud.style.display = 'none';
      }

      const pill = document.getElementById('status-pill');
      if (inChampionsArena) {
        const prepLeft = Math.ceil((arenaPrepUntil - now) / 1000);
        pill.innerText = prepLeft > 0 ? `⏳ استعد للمعركة (${prepLeft}ث)...` : `🏆 ساحة الأبطال`;
      } else {
        pill.innerText = myHideout ? `${myHideout.label} (مخفي 100%)` : (player.hidden ? "🤿 غوص شبح" : "⚔️ معركة أونلاين");
      }

      const onlineEntries = Object.values(remotePlayers).map(rp => ({
        name: "🌐 " + rp.name, score: rp.score || 0, me: false, gold: rp.id === globalKing.uid, stars: rp.stars || 0
      }));
      const all = [
        { name: player.name, score: player.score, me: true, gold: player.rebirths > 0 || globalKing.isPlayer, stars: player.stars },
        ...onlineEntries,
        ...bots.map(b => ({ name: b.name, score: b.score || (b.stage + 1) * 150, me: false, gold: false, stars: b.stars }))
      ];
      all.sort((a, b) => b.score - a.score);
      document.getElementById('lb-list').innerHTML = all.slice(0, 4).map((p, i) =>
        `<div class="lb-row ${p.gold ? 'lb-gold' : (p.me ? 'lb-me' : '')}"><span>${i + 1}. ${p.name} ${p.stars > 0 ? '⭐' + p.stars : ''}</span><span>${Math.floor(p.score)}</span></div>`
      ).join('');
    }

    ctx.save();
    let shakeX = 0, shakeY = 0;
    if (screenShake > 0.2) {
      shakeX = (Math.random() - 0.5) * screenShake;
      shakeY = (Math.random() - 0.5) * screenShake;
      screenShake *= 0.85;
    }
    ctx.translate(canvas.width / 2 + shakeX, canvas.height / 2 + shakeY);
    ctx.scale(camera.zoom, camera.zoom);
    ctx.translate(-camera.x, -camera.y);

    drawWorld();

    if (!inChampionsArena) {
      const viewMargin = 1000 / camera.zoom;
      const nowDraw = Date.now();
      orbs.forEach(o => {
        if (Math.abs(o.x - camera.x) > viewMargin || Math.abs(o.y - camera.y) > viewMargin) return;
        
        if (o.expiresAt && o.expiresAt - nowDraw < 5000) {
          if (Math.floor(nowDraw / 150) % 2 === 0) return;
        }

        o.pulse += 0.08;
        if (o.isStar || o.color === "#facc15" || o.color === "#fbbf24") {
          drawGoldStar(o.x, o.y, 5, o.r + Math.sin(o.pulse) * 1.8, (o.r + Math.sin(o.pulse) * 1.8) * 0.45, o.color);
        } else {
          ctx.beginPath(); ctx.arc(o.x, o.y, o.r + Math.sin(o.pulse) * 1.5, 0, Math.PI * 2);
          ctx.fillStyle = o.color; ctx.fill();
        }
      });


      crates.forEach(c => {
        c.bob += 0.06;
        const cy = c.y + Math.sin(c.bob) * 6;
        ctx.save();
        ctx.translate(c.x, cy);
        ctx.fillStyle = "rgba(15, 23, 42, 0.9)";
        ctx.strokeStyle = c.type.color;
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.roundRect(-18, -18, 36, 36, 8); ctx.fill(); ctx.stroke();
        ctx.font = "18px system-ui"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText(c.type.icon, 0, 1);
        ctx.restore();
      });
    }

    bullets.forEach(bul => {
      ctx.beginPath(); ctx.arc(bul.x, bul.y, bul.radius || 4.5, 0, Math.PI * 2);
      ctx.fillStyle = bul.color; ctx.fill();
    });

    bots.forEach(b => drawCharacter(b, false, false));

    Object.values(remotePlayers).forEach(rp => {
      if (Boolean(rp.inArena) === inChampionsArena) {
        drawCharacter(rp, false, true);
      }
    });

    if (gameStarted) {
      drawCharacter(player, true, false);

      if (inChampionsArena && bots.length > 0) {
        let closestBot = bots[0], bestDist = Infinity;
        bots.forEach(b => {
          const d = Math.hypot(b.x - player.x, b.y - player.y);
          if (d < bestDist) { bestDist = d; closestBot = b; }
        });
        if (bestDist > 260) {
          const ang = Math.atan2(closestBot.y - player.y, closestBot.x - player.x);
          ctx.save();
          ctx.translate(player.x + Math.cos(ang) * 110, player.y + Math.sin(ang) * 110);
          ctx.rotate(ang);
          ctx.fillStyle = "#fbbf24";
          ctx.beginPath();
          ctx.moveTo(14, 0); ctx.lineTo(-8, -8); ctx.lineTo(-4, 0); ctx.lineTo(-8, 8);
          ctx.closePath(); ctx.fill();
          ctx.restore();
        }
      }

      if (STAGES[player.stage].era === "sea" && player.y <= SEA_LEVEL) {
        ctx.save();
        ctx.translate(player.x, player.y - 55);
        const dirToSea = player.x < 4800 ? 1 : -1;
        ctx.fillStyle = "#38bdf8"; ctx.font = "bold 14px system-ui"; ctx.textAlign = "center";
        ctx.fillText(dirToSea === 1 ? "🌊 اتجه للبحر يميناً ➔" : "⬅ 🌊 اتجه للبحر يساراً", 0, 0);
        ctx.restore();
      }
    }

    particles.forEach(p => {
      ctx.fillStyle = p.color; ctx.globalAlpha = p.life / 35;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    });

    ctx.restore();

    if (gameStarted && moveTouch.id !== null) {
      ctx.save();
      ctx.beginPath(); ctx.arc(moveTouch.sx, moveTouch.sy, 42, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(255, 255, 255, 0.35)"; ctx.lineWidth = 2; ctx.stroke();
      ctx.beginPath(); ctx.arc(moveTouch.sx + Math.max(-35, Math.min(35, moveTouch.dx)), moveTouch.sy + Math.max(-35, Math.min(35, moveTouch.dy)), 18, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(56, 189, 248, 0.5)"; ctx.fill();
      ctx.restore();
    }

    if (gameStarted) drawMinimap();
  }

  setInterval(() => { if (gameStarted) saveProgress(false); }, 3000);
  loop();
})();
