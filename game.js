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

// أبعاد الخريطة الشاسعة (11,000 × 2,800) بـ 4 مناطق
const WORLD_WIDTH = 11000;
const SKY_TOP = -1600;
const SEA_LEVEL = 220;
const SEA_BOTTOM = 1100;

// 20 مرحلة تطور بفاصل إطلاق سريع (250ms إلى 160ms) وتسريع أول 5 مستويات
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
  { lvl: 20, name: "إمبراطور المجرة 👑",  era: "future", xp: 6500, hp: 3500, dmg: 220, size: 76, spd: 8.3, color: "#fbbf24", cd: 160, img: "تنزيل (18).jpeg" }
];

// التفريغ التلقائي للخلفية البيضاء وحفظ الصور في الذاكرة
const spriteCache = {};
STAGES.forEach((st, idx) => {
  const img = new Image();
  img.src = encodeURI(st.img);
  img.onload = () => {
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
    spriteCache[idx] = off;
  };
});

// تضاريس الخريطة بـ 4 مناطق: غرب (غابات وتلال)، وسط (محيط عميق)، شرق (جبال شاهقة)، أقصى الشرق (وادي بركاني)
function getTerrainY(x) {
  if (x < 3000) {
    return 140 + Math.sin(x * 0.004) * 90 + Math.cos(x * 0.009) * 40; // تلال خضراء
  } else if (x < 6500) {
    const seaDepth = Math.sin(((x - 3000) / 3500) * Math.PI);
    return 200 + seaDepth * 680 + Math.sin(x * 0.006) * 45; // محيط عميق
  } else if (x < 9000) {
    const mtnHeight = Math.sin(((x - 6500) / 2500) * Math.PI);
    return 160 - mtnHeight * 720 + Math.sin(x * 0.01) * 50; // جبال شاهقة يتسلقها الجندي والدبابة
  } else {
    return 180 + Math.sin(x * 0.005) * 110; // الوادي البركاني
  }
}

function getTerrainSlope(x) {
  return Math.atan2(getTerrainY(x + 12) - getTerrainY(x - 12), 24);
}

// أعمدة الجبال الشاهقة التي تمنع مرور الطائرات (6500 - 9000) ويتسلقها الجنود والدبابات
const mountainWalls = [
  { x: 7200, w: 320, topY: -620 },
  { x: 7850, w: 380, topY: -780 },
  { x: 8450, w: 300, topY: -580 }
];

// المخابئ السرية للصغار (1 - 10): أنفاق، شجيرات تمويه، وكهوف بحرية
const hideouts = [
  { x: 650,  y: 110, r: 75, type: "bush", label: "🌿 شجيرة تمويه" },
  { x: 1450, y: 150, r: 85, type: "bunker", label: "🕳️ نفق أرضي آمن" },
  { x: 2350, y: 120, r: 80, type: "bush", label: "🌿 شجيرة تمويه" },
  { x: 4200, y: 780, r: 95, type: "cave", label: "🪸 كهف مرجاني آمن" },
  { x: 5400, y: 760, r: 95, type: "cave", label: "🪸 كهف مرجاني آمن" },
  { x: 7360, y: -220, r: 90, type: "bunker", label: "⛰️ مخبأ جبلي" },
  { x: 8040, y: -320, r: 90, type: "bunker", label: "⛰️ مخبأ جبلي" }
];

const clouds = Array.from({ length: 35 }, () => ({
  x: Math.random() * WORLD_WIDTH, y: -1350 + Math.random() * 1100,
  scale: 0.7 + Math.random() * 0.9, spd: 0.25 + Math.random() * 0.3
}));

// الوحش الحارس المحايد (Neutral Boss) في الوادي البركاني
let boss = {
  x: 10050, y: getTerrainY(10050) - 95,
  hp: 15000, maxHp: 15000, alive: true, respawnTimer: 0,
  aggroTarget: null, aggroTimer: 0, lastShot: 0
};

let gameStarted = false;
let waveTime = 0;
let camera = { x: 400, y: 0, zoom: 1.0 };

let player = {
  id: "player", name: "البطل", x: 350, y: 0, vx: 0, vy: 0, facing: 1, tilt: 0,
  stage: 0, xp: 0, score: 0, hp: 110, maxHp: 110, oxy: 100,
  rebirths: 0, stars: 0, rebirthReady: false,
  lastShot: 0, dashCd: 0, hitCd: 0, hidden: false, grounded: false,
  autoAimUntil: 0, watchingAd: false
};

const orbs = [];
const bullets = [];
const particles = [];
const bots = [];

function spawnOrb(cx, cy, cval) {
  if (cx !== undefined) return { x: cx, y: cy, r: 10, color: "#fbbf24", val: cval, pulse: 0 };
  const ox = 80 + Math.random() * (WORLD_WIDTH - 160);
  const gy = getTerrainY(ox);
  const inSea = gy > SEA_LEVEL + 40;
  let oy, color, val;
  if (ox > 9000) {
    oy = gy - 30 - Math.random() * 500;
    color = "#f43f5e"; val = 55; // طاقة بركانية مضاعفة
  } else if (inSea && Math.random() < 0.7) {
    oy = SEA_LEVEL + 30 + Math.random() * (gy - SEA_LEVEL - 50);
    color = "#00f2fe"; val = 35;
  } else {
    oy = Math.min(gy - 25, SEA_LEVEL - 25) - Math.random() * 650;
    const cols = ["#facc15", "#4ade80", "#c084fc"];
    color = cols[Math.floor(Math.random() * cols.length)];
    val = 24;
  }
  return { x: ox, y: oy, r: 8, color, val, pulse: Math.random() * 6 };
}

const botNames = ["صقر_مصر", "النسر", "كابتن_عمر", "تنين_النار", "البرق", "الذئب", "شبح_السماء", "ألفا", "الصياد", "العاصفة", "فارس", "نجم_الشمال", "المدمر", "الجوكر", "الأسد", "الرامي"];

function createBot(id) {
  const st = Math.floor(Math.random() * 15);
  const sData = STAGES[st];
  let bx = 200 + Math.random() * (WORLD_WIDTH - 500);
  if (sData.era === "sea") bx = 3300 + Math.random() * 2800;
  const gy = getTerrainY(bx);
  let by = gy - sData.size * 0.65;
  if (sData.era === "sea") by = Math.max(SEA_LEVEL + 50, gy - 60);
  if (sData.era === "air" || sData.era === "future") by = -250 - Math.random() * 600;

  return {
    id, name: botNames[id % botNames.length],
    x: bx, y: by, vx: 0, vy: 0, facing: Math.random() < 0.5 ? 1 : -1, tilt: 0,
    stage: st, hp: sData.hp, maxHp: sData.hp, oxy: 100,
    rebirths: 0, stars: 0,
    lastShot: 0, hitCd: 0, hidden: false, grounded: false, provokedByPlayer: false
  };
}
function getMaxHp(ent) {
  return STAGES[ent.stage].hp * (1 + (ent.rebirths || 0) * 0.5);
}

function getDamage(ent) {
  return STAGES[ent.stage].dmg * (1 + (ent.rebirths || 0) * 0.4);
}

function showBanner(text, bg) {
  const b = document.getElementById('evo-banner');
  b.innerText = text;
  if (bg) b.style.background = bg;
  b.classList.add('show');
  setTimeout(() => b.classList.remove('show'), 2600);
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

function resetGame() {
  enterFullscreenAndLandscape();
  const n = document.getElementById('player-name').value.trim();
  if (n) player.name = n;
  player.x = 350;
  player.y = getTerrainY(350) - STAGES[0].size * 0.65;
  player.vx = 0; player.vy = 0; player.facing = 1; player.tilt = 0;
  player.stage = 0; player.xp = 0; player.score = 0;
  player.rebirths = 0; player.stars = 0; player.rebirthReady = false;
  player.maxHp = getMaxHp(player); player.hp = player.maxHp; player.oxy = 100;
  player.autoAimUntil = 0; player.watchingAd = false;

  orbs.length = 0;
  for (let i = 0; i < 420; i++) orbs.push(spawnOrb());

  bots.length = 0;
  for (let i = 0; i < 20; i++) bots.push(createBot(i));

  bullets.length = 0;
  particles.length = 0;
  boss.hp = boss.maxHp; boss.alive = true; boss.aggroTarget = null;

  gameStarted = true;
  document.getElementById('start-screen').style.display = 'none';
  document.getElementById('gameover-screen').style.display = 'none';
  document.getElementById('rebirth-btn').style.display = 'none';
  document.getElementById('hud').style.display = 'flex';
  updateTargetsBar();
}

document.getElementById('play-btn').addEventListener('click', resetGame);
document.getElementById('respawn-btn').addEventListener('click', resetGame);

// زر مكافأة الإعلان: يخفي اللاعب أثناء الإعلان ويفعّل التصويب التلقائي 45 ثانية
document.getElementById('auto-ad-btn').addEventListener('click', () => {
  if (!gameStarted || player.watchingAd) return;
  player.watchingAd = true;
  player.hidden = true;
  // محاكاة مشاهدة الإعلان (حالياً يفعّل المكافأة فوراً، وعند ربط SDK يوضع داخل callback الإعلان)
  setTimeout(() => {
    player.watchingAd = false;
    player.autoAimUntil = Date.now() + 45000;
    showBanner("🎯 تم تفعيل التصويب التلقائي الذكي لمدة 45 ثانية!", "linear-gradient(135deg, #d97706, #f59e0b)");
  }, 150);
});

// زر الترقية الذهبية (Rebirth) بعد المستوى 20
document.getElementById('rebirth-btn').addEventListener('click', () => {
  if (!player.rebirthReady) return;
  player.rebirths++;
  player.rebirthReady = false;
  player.stage = 0;
  player.xp = 0;
  player.x = 450;
  player.y = getTerrainY(450) - STAGES[0].size * 0.65;
  player.maxHp = getMaxHp(player);
  player.hp = player.maxHp;
  player.oxy = 100;
  document.getElementById('rebirth-btn').style.display = 'none';
  updateTargetsBar();
  showBanner(`👑 ترقية أسطورية #${player.rebirths}! عدت للمستوى 1 بقوة خارقة واسم ذهبي!`, "linear-gradient(135deg, #eab308, #b45309)");
});

// التحكم باللمس (عصا حركة يسار + عصا تصويب 360 يمين) والكيبورد والماوس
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

aimPad.addEventListener('touchend', (e) => {
  e.stopPropagation();
  aimTouch.active = false;
});

// دعم الكمبيوتر (ماوس وكيبورد)
let mouseFiring = false, mouseAngle = 0;
window.addEventListener('mousemove', (e) => {
  mouseAngle = Math.atan2(e.clientY - canvas.height / 2, e.clientX - canvas.width / 2);
});
window.addEventListener('mousedown', (e) => { if (e.target === canvas) mouseFiring = true; });
window.addEventListener('mouseup', () => { mouseFiring = false; });
window.addEventListener('keydown', (e) => { keys[e.key.toLowerCase()] = true; });
window.addEventListener('keyup', (e) => { keys[e.key.toLowerCase()] = false; });

// زر الاندفاع السريع (Dash)
document.getElementById('dash-btn').addEventListener('click', () => {
  if (!gameStarted || player.dashCd > 0) return;
  player.dashCd = 180; // 3 ثوانٍ
  const dir = player.facing;
  player.vx = dir * 16;
  if (STAGES[player.stage].era === "air" || STAGES[player.stage].era === "future") player.vy -= 5;
  spawnExplosion(player.x, player.y, "#38bdf8", 10);
});

function fireSmartBullet(owner, angle, isPlayer, isAuto) {
  const now = Date.now();
  const st = STAGES[owner.stage];
  const cooldown = isAuto ? st.cd * 0.85 : st.cd; // التلقائي أسرع بـ 15% فقط
  if (now - owner.lastShot < cooldown) return;
  owner.lastShot = now;
  owner.hidden = false;

  const speed = 13.5;
  bullets.push({
    x: owner.x + Math.cos(angle) * (st.size + 8),
    y: owner.y + Math.sin(angle) * (st.size + 8),
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    dmg: getDamage(owner),
    stage: owner.stage,
    color: owner.rebirths > 0 ? "#fbbf24" : st.color,
    ownerId: isPlayer ? "player" : owner.id,
    life: 52
  });
}

function spawnExplosion(x, y, color, count) {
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

      const nextSt = STAGES[player.stage];
      if (player.stage === 19) {
        showBanner("🚨 وصلت للمستوى 20! الكل يطاردك الآن!", "linear-gradient(135deg, #dc2626, #991b1b)");
      } else if (player.stage === 6) {
        showBanner("🌊 تحولت لغواصة! اتبع السهم الأزرق للبحر واقفز!", "linear-gradient(135deg, #0284c7, #0369a1)");
      } else {
        showBanner(`⚡ مستوى ${nextSt.lvl}: ${nextSt.name}!`, "linear-gradient(135deg, #0284c7, #4f46e5)");
      }
    } else if (!player.rebirthReady) {
      player.rebirthReady = true;
      document.getElementById('rebirth-btn').style.display = 'flex';
      showBanner("👑 الترقية الذهبية جاهزة في الأعلى!", "linear-gradient(135deg, #eab308, #b45309)");
    }
  }
}

// فحص دخول مخبأ سري للصغار (1 - 10)
function checkHideout(ent) {
  if (ent.stage > 9) return null; // الكبار (11 - 20) لا يمكنهم دخول المخابئ
  for (const h of hideouts) {
    if (Math.hypot(ent.x - h.x, ent.y - h.y) < h.r) return h;
  }
  return null;
}

function handleUnitCollision(uA, uB) {
  if (uA.hidden || uB.hidden) return;
  const stA = STAGES[uA.stage], stB = STAGES[uB.stage];
  const dx = uB.x - uA.x, dy = uB.y - uA.y;
  const dist = Math.hypot(dx, dy);
  const minDist = (stA.size + stB.size) * 0.8;

  if (dist < minDist && dist > 0) {
    const nx = dx / dist, ny = dy / dist;
    const overlap = minDist - dist;

    // دهس الدبابة للجندي
    if (uA.stage >= 2 && uB.stage <= 1 && !(uB.id === "player" && uB.rebirths > 0)) {
      uB.hp = 0; spawnExplosion(uB.x, uB.y, "#ef4444", 16); return;
    }
    if (uB.stage >= 2 && uA.stage <= 1 && !(uA.id === "player" && uA.rebirths > 0)) {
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
      uA.hp -= getDamage(uB) * 0.7;
      uB.hp -= getDamage(uA) * 0.7;
    }
  }
}

function updatePhysics(ent, isPlayer, ix, iy) {
  const st = STAGES[ent.stage];
  const inWater = ent.y > SEA_LEVEL;
  if (ent.hitCd > 0) ent.hitCd--;

  if (Math.abs(ix) > 0.1) {
    const spdMult = (inWater && st.era === "land") ? 0.65 : 1.0;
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
      ent.vy = iy * st.spd;
      ent.tilt = Math.max(-0.35, Math.min(0.35, ent.vy * 0.06)) * ent.facing;
    } else {
      // حل التحول لغواصة على البر: قفز وانزلاق سريع نحو البحر!
      ent.vy += 0.45;
      if (ent.grounded && (Math.abs(ix) > 0.2 || iy < -0.3)) {
        ent.vy = -8.5;
        ent.vx = ent.facing * (st.spd * 1.45);
        ent.grounded = false;
      }
      ent.tilt = 0;
    }
  } else {
    // الطائرات والمسيّرات
    const waterSlow = (inWater && !st.stealth) ? 0.6 : 1.0;
    ent.vy = iy * st.spd * waterSlow;
    ent.tilt = Math.max(-0.4, Math.min(0.4, ent.vy * 0.055)) * ent.facing;
  }

  ent.x += ent.vx;
  ent.y += ent.vy;

  // منع الطائرات من اختراق أعمدة الجبال الشاهقة، بينما يتسلقها الجندي والدبابة
  if (st.era === "air" || st.era === "future") {
    for (const mw of mountainWalls) {
      if (ent.x + st.size * 0.6 > mw.x && ent.x - st.size * 0.6 < mw.x + mw.w && ent.y + st.size * 0.5 > mw.topY) {
        if (ent.x < mw.x + mw.w / 2) ent.x = mw.x - st.size * 0.6;
        else ent.x = mw.x + mw.w + st.size * 0.6;
        ent.vx = 0;
      }
    }
  }

  ent.x = Math.max(40, Math.min(WORLD_WIDTH - 40, ent.x));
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

  // قانون البيئات الثلاثة (الأكسجين والماء) + فترة سماح 15 ثانية للغواصة على البر
  if (st.era === "land" && inWater) {
    ent.oxy = Math.max(0, ent.oxy - 0.2);
    if (ent.oxy === 0) ent.hp -= 0.35;
  } else if (st.era === "sea" && !inWater && st.lvl >= 7) {
    ent.oxy = Math.max(0, ent.oxy - 0.11); // 15 ثانية سماح للقفز نحو البحر
    if (ent.oxy === 0) ent.hp -= 0.35;
  } else if ((st.era === "air" || st.era === "future") && inWater && !st.stealth) {
    ent.oxy = Math.max(0, ent.oxy - 0.3);
    if (ent.oxy === 0) ent.hp -= 0.4;
  } else {
    ent.oxy = Math.min(100, ent.oxy + 0.45);
  }

  // حالة الاختفاء (مخبأ سري، غواصة في الأعماق، أو مشاهدة إعلان)
  const hideout = checkHideout(ent);
  const deepStealth = inWater && st.stealth && ent.y > SEA_LEVEL + 65 && (Date.now() - ent.lastShot > 900);
  ent.hidden = Boolean(hideout || deepStealth || (isPlayer && player.watchingAd));
  return hideout;
}

function drawWorld() {
  // السماء (تتحول لأحمر بركاني في أقصى الشرق)
  const skyGrad = ctx.createLinearGradient(0, SKY_TOP, 0, SEA_LEVEL + 100);
  skyGrad.addColorStop(0, "#0284c7");
  skyGrad.addColorStop(0.65, "#38bdf8");
  skyGrad.addColorStop(1, "#bae6fd");
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, SKY_TOP, WORLD_WIDTH, SEA_LEVEL - SKY_TOP + 200);

  // الغيوم
  ctx.fillStyle = "rgba(255,255,255,0.8)";
  clouds.forEach(c => {
    c.x += c.spd;
    if (c.x > WORLD_WIDTH) c.x = 0;
    ctx.beginPath();
    ctx.arc(c.x, c.y, 34 * c.scale, 0, Math.PI * 2);
    ctx.arc(c.x + 32 * c.scale, c.y - 10 * c.scale, 40 * c.scale, 0, Math.PI * 2);
    ctx.fill();
  });

  // المحيط العميق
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

  // التضاريس الأرضية
  ctx.beginPath();
  ctx.moveTo(0, SEA_BOTTOM + 400);
  for (let gx = 0; gx <= WORLD_WIDTH; gx += 35) ctx.lineTo(gx, getTerrainY(gx));
  ctx.lineTo(WORLD_WIDTH, SEA_BOTTOM + 400);
  ctx.closePath();
  ctx.fillStyle = "#78350f";
  ctx.fill();

  // العشب والصخور البركانية
  ctx.lineWidth = 14;
  ctx.beginPath();
  for (let gx = 0; gx <= WORLD_WIDTH; gx += 35) {
    const gy = getTerrainY(gx);
    if (gx === 0) ctx.moveTo(gx, gy); else ctx.lineTo(gx, gy);
  }
  ctx.strokeStyle = "#22c55e";
  ctx.stroke();

  // رسم المخابئ السرية للصغار
  hideouts.forEach(h => {
    ctx.save();
    ctx.beginPath();
    ctx.arc(h.x, h.y, h.r, 0, Math.PI * 2);
    ctx.fillStyle = h.type === "bush" ? "rgba(22, 163, 74, 0.78)" :
                    h.type === "cave" ? "rgba(14, 116, 144, 0.8)" : "rgba(30, 41, 59, 0.85)";
    ctx.fill();
    ctx.strokeStyle = "#4ade80";
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.stroke();
    ctx.fillStyle = "#fff";
    ctx.font = "bold 11px system-ui";
    ctx.textAlign = "center";
    ctx.fillText(h.label, h.x, h.y - h.r - 6);
    ctx.restore();
  });

  // رسم الوحش الحارس المحايد
  if (boss.alive) {
    ctx.save();
    ctx.translate(boss.x, boss.y);
    ctx.fillStyle = boss.aggroTarget ? "#dc2626" : "#7c2d12";
    ctx.beginPath(); ctx.arc(0, 0, 88, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#fbbf24"; ctx.lineWidth = 4; ctx.stroke();
    ctx.fillStyle = "#fff"; ctx.font = "bold 14px system-ui"; ctx.textAlign = "center";
    ctx.fillText(boss.aggroTarget ? "😡 الوحش الغاضب!" : "💤 الوحش الحارس (مسالم)", 0, -102);
    ctx.restore();
  }
}

function drawCharacter(ent, isPlayer) {
  const st = STAGES[ent.stage];
  const s = st.size;
  if (!isPlayer && ent.hidden) return;

  ctx.save();
  if (ent.hidden) ctx.globalAlpha = 0.35;
  ctx.translate(ent.x, ent.y);

  // الاسم الذهبي والنجوم للمرقّين (Rebirth)
  const isGold = (ent.rebirths || 0) > 0;
  ctx.fillStyle = isGold ? "#fbbf24" : "#0f172a";
  ctx.font = "bold 12px system-ui";
  ctx.textAlign = "center";
  const starTxt = ent.stars > 0 ? ` ⭐${ent.stars}` : "";
  const crownTxt = isGold ? `👑 ` : "";
  ctx.fillText(`${crownTxt}[${st.lvl}] ${ent.name}${starTxt}`, 0, -s - 18);

  const hpW = Math.max(36, s * 1.4);
  ctx.fillStyle = "rgba(0,0,0,0.6)";
  ctx.fillRect(-hpW / 2, -s - 13, hpW, 5);
  ctx.fillStyle = isPlayer ? "#22c55e" : "#ef4444";
  ctx.fillRect(-hpW / 2, -s - 13, hpW * Math.max(0, ent.hp / ent.maxHp), 5);

  ctx.scale(ent.facing, 1);
  ctx.rotate((ent.tilt || 0) * ent.facing);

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

  // مناطق الخريطة
  miniCtx.fillStyle = "#166534"; miniCtx.fillRect(0, 0, 3000 * sx, mh);
  miniCtx.fillStyle = "#0369a1"; miniCtx.fillRect(3000 * sx, 0, 3500 * sx, mh);
  miniCtx.fillStyle = "#475569"; miniCtx.fillRect(6500 * sx, 0, 2500 * sx, mh);
  miniCtx.fillStyle = "#991b1b"; miniCtx.fillRect(9000 * sx, 0, 2000 * sx, mh);

  // الوحش الحارس
  if (boss.alive) {
    miniCtx.fillStyle = "#fbbf24";
    miniCtx.beginPath(); miniCtx.arc(boss.x * sx, mh * 0.6, 3.5, 0, Math.PI * 2); miniCtx.fill();
  }

  // اللاعب
  miniCtx.fillStyle = "#4ade80";
  miniCtx.beginPath(); miniCtx.arc(player.x * sx, mh * 0.5, 3, 0, Math.PI * 2); miniCtx.fill();
}

function loop() {
  requestAnimationFrame(loop);
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  if (gameStarted) {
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

    // التجديد التلقائي للدم يتوقف في المستوى 20!
    if (player.stage < 19 && player.hp < player.maxHp && player.oxy > 0) {
      player.hp += 0.08;
    }

    // التصويب اليدوي أو التلقائي المؤقت (مكافأة الإعلان)
    const autoActive = Date.now() < player.autoAimUntil;
    const adBtn = document.getElementById('auto-ad-btn');
    if (autoActive) {
      const rem = Math.ceil((player.autoAimUntil - Date.now()) / 1000);
      adBtn.innerText = `🎯 تلقائي (${rem}ث)`;
    } else {
      adBtn.innerText = "🎯 تلقائي (45ث)";
    }

    if (!player.hidden) {
      if (autoActive) {
        let nearest = null, minD = 480;
        bots.forEach(b => {
          if (b.hidden) return;
          const d = Math.hypot(b.x - player.x, b.y - player.y);
          if (d < minD) { minD = d; nearest = b; }
        });
        if (nearest) {
          fireSmartBullet(player, Math.atan2(nearest.y - player.y, nearest.x - player.x), true, true);
        }
      } else if (aimTouch.active) {
        fireSmartBullet(player, aimTouch.angle, true, false);
      } else if (mouseFiring) {
        fireSmartBullet(player, mouseAngle, true, false);
      }
    }

    // جمع كرات الطاقة (مغناطيس خفيف للمستويات 1 - 5)
    const st = STAGES[player.stage];
    const magnetR = player.stage <= 4 ? 32 : 8;
    for (let i = orbs.length - 1; i >= 0; i--) {
      const o = orbs[i];
      const d = Math.hypot(player.x - o.x, player.y - o.y);
      if (d < st.size + o.r + magnetR) {
        orbs[i] = spawnOrb();
        player.xp += o.val;
        player.score += o.val;
        checkEvolution();
      }
    }

    // تحديث الوحش الحارس المحايد
    if (!boss.alive) {
      boss.respawnTimer--;
      if (boss.respawnTimer <= 0) { boss.hp = boss.maxHp; boss.alive = true; boss.aggroTarget = null; }
    } else if (boss.aggroTarget) {
      boss.aggroTimer--;
      if (boss.aggroTimer <= 0) boss.aggroTarget = null;
      else if (Date.now() - boss.lastShot > 650) {
        boss.lastShot = Date.now();
        const ang = Math.atan2(boss.aggroTarget.y - boss.y, boss.aggroTarget.x - boss.x);
        bullets.push({ x: boss.x, y: boss.y, vx: Math.cos(ang) * 11, vy: Math.sin(ang) * 11, dmg: 65, stage: 18, color: "#ef4444", ownerId: "boss", life: 60 });
      }
    }

    // ذكاء البوتات (حماية المبتدئين 1-3، ومطاردة الكل للمستوى 20!)
    const someoneLvl20 = player.stage === 19 || bots.some(b => b.stage === 19);
    for (let i = 0; i < bots.length; i++) {
      const b = bots[i];
      let target = null, minD = 460;

      // الكل يهاجم صاحب المستوى 20!
      if (player.stage === 19 && !player.hidden && Math.hypot(player.x - b.x, player.y - b.y) < 950) {
        target = player;
      } else if (!player.hidden && (player.stage >= 3 || b.provokedByPlayer)) {
        const dp = Math.hypot(player.x - b.x, player.y - b.y);
        if (dp < minD) { minD = dp; target = player; }
      }

      if (!target) {
        for (let j = 0; j < bots.length; j++) {
          if (i === j || bots[j].hidden) continue;
          const distB = Math.hypot(bots[j].x - b.x, bots[j].y - b.y);
          if (bots[j].stage === 19 && distB < 950) { target = bots[j]; break; }
          if (distB < minD) { minD = distB; target = bots[j]; }
        }
      }

      let bxIn = b.facing, byIn = 0;
      if (target && !b.hidden) {
        bxIn = target.x > b.x ? 1 : -1;
        byIn = target.y > b.y ? 0.6 : -0.8;
        fireSmartBullet(b, Math.atan2(target.y - b.y, target.x - b.x), false, false);
      } else {
        if (Math.random() < 0.02) b.facing *= -1;
        bxIn = b.facing * 0.7;
        byIn = Math.sin(Date.now() * 0.002 + b.id) * 0.5;
      }

      updatePhysics(b, false, bxIn, byIn);
      handleUnitCollision(player, b);
      for (let j = i + 1; j < bots.length; j++) handleUnitCollision(b, bots[j]);
    }

    // تحديث الطلقات الذكية (Smart Homing)
    for (let i = bullets.length - 1; i >= 0; i--) {
      const bul = bullets[i];

      // تتبع ذكي خفيف لأقرب هدف في مسار الطلقة
      let nearestT = null, bestD = 150;
      if (bul.ownerId !== "player" && !player.hidden) {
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
        if (Math.abs(diff) < 0.35) { // زاوية تصحيح خفيفة 20 درجة
          const spd = Math.hypot(bul.vx, bul.vy);
          const newAng = curAng + diff * 0.14;
          bul.vx = Math.cos(newAng) * spd;
          bul.vy = Math.sin(newAng) * spd;
        }
      }

      bul.x += bul.vx; bul.y += bul.vy; bul.life--;
      let hit = false;

      // إصابة الوحش الحارس
      if (boss.alive && bul.ownerId !== "boss" && Math.hypot(bul.x - boss.x, bul.y - boss.y) < 88) {
        boss.hp -= bul.dmg;
        boss.aggroTarget = bul.ownerId === "player" ? player : bots.find(b => b.id === bul.ownerId);
        boss.aggroTimer = 360;
        spawnExplosion(bul.x, bul.y, "#fbbf24", 6);
        hit = true;
        if (boss.hp <= 0) {
          boss.alive = false; boss.respawnTimer = 3600;
          spawnExplosion(boss.x, boss.y, "#fbbf24", 45);
          for (let k = 0; k < 22; k++) orbs.push(spawnOrb(boss.x + (Math.random() - 0.5) * 160, boss.y - 40, 90));
          if (bul.ownerId === "player") {
            player.xp += 1800; player.score += 2500; checkEvolution();
            showBanner(`🏆 ${player.name} قضى على الوحش الحارس (+2500 نقطة)!`, "linear-gradient(135deg, #eab308, #b45309)");
          }
        }
      }

      // إصابة اللاعب
      if (!hit && bul.ownerId !== "player" && !player.hidden) {
        if (Math.hypot(bul.x - player.x, bul.y - player.y) < st.size) {
          const diff = bul.stage - player.stage;
          const mult = diff >= 4 ? 0.32 : (player.stage - bul.stage >= 3 ? 0.15 : 1.0);
          player.hp -= bul.dmg * mult;
          spawnExplosion(bul.x, bul.y, bul.color, 5);
          hit = true;
        }
      }

      // إصابة البوتات
      if (!hit) {
        for (let j = bots.length - 1; j >= 0; j--) {
          const b = bots[j];
          if (bul.ownerId === b.id || b.hidden) continue;
          const bst = STAGES[b.stage];
          if (Math.hypot(bul.x - b.x, bul.y - b.y) < bst.size) {
            if (bul.ownerId === "player") b.provokedByPlayer = true;
            const diff = bul.stage - b.stage;
            const mult = diff >= 4 ? 0.32 : (b.stage - bul.stage >= 3 ? 0.15 : 1.0);
            b.hp -= bul.dmg * mult;
            spawnExplosion(bul.x, bul.y, bul.color, 6);
            hit = true;

            if (b.hp <= 0) {
              spawnExplosion(b.x, b.y, bst.color, 25);
              for (let k = 0; k < 7; k++) orbs.push(spawnOrb(b.x + (Math.random() - 0.5) * 60, b.y - 20, 55));
              if (bul.ownerId === "player") {
                player.score += 180;
                player.xp += 130;
                // استرجاع الدم النسبي عند القتل (2% من الصغير، 15% متوسط، 50% من الكبير)
                const lvlGap = player.stage - b.stage;
                const healPct = lvlGap <= 1 ? 0.50 : (lvlGap <= 7 ? 0.15 : 0.02);
                player.hp = Math.min(player.maxHp, player.hp + player.maxHp * healPct);
                if (player.stage === 19) player.stars++;
                checkEvolution();
              }
              bots[j] = createBot(b.id);
            }
            break;
          }
        }
      }

      if (hit || bul.life <= 0) bullets.splice(i, 1);
    }

    // إعادة توليد البوتات المدهوسة
    for (let j = bots.length - 1; j >= 0; j--) {
      if (bots[j].hp <= 0) bots[j] = createBot(bots[j].id);
    }

    if (player.hp <= 0) {
      gameStarted = false;
      document.getElementById('hud').style.display = 'none';
      document.getElementById('gameover-screen').style.display = 'flex';
      document.getElementById('final-stats').innerText = `وصلت إلى المستوى ${st.lvl} (${st.name}) • النجوم: ${player.stars} ⭐`;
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

    // تحديث الواجهة
    document.getElementById('lvl-text').innerText = `المستوى ${st.lvl} / 20 ${player.rebirths > 0 ? `(👑×${player.rebirths})` : ''}`;
    document.getElementById('ship-title').innerText = st.name;
    document.getElementById('hp-bar').style.width = Math.max(0, (player.hp / player.maxHp) * 100) + '%';
    document.getElementById('xp-bar').style.width = Math.min(100, (player.xp / st.xp) * 100) + '%';
    document.getElementById('oxy-bar').style.width = player.oxy + '%';

    const bossHud = document.getElementById('boss-hud');
    if (boss.alive && Math.hypot(player.x - boss.x, player.y - boss.y) < 1100) {
      bossHud.style.display = 'block';
      document.getElementById('boss-hp-bar').style.width = Math.max(0, (boss.hp / boss.maxHp) * 100) + '%';
    } else {
      bossHud.style.display = 'none';
    }

    const pill = document.getElementById('status-pill');
    pill.innerText = myHideout ? `${myHideout.label} (مخفي 100%)` : (player.hidden ? "🤿 غوص شبح" : "⚔️ معركة حية");

    const all = [{ name: player.name, score: player.score, me: true, gold: player.rebirths > 0, stars: player.stars }, ...bots.map(b => ({ name: b.name, score: (b.stage + 1) * 200, me: false, gold: false, stars: 0 }))];
    all.sort((a, b) => b.score - a.score);
    document.getElementById('lb-list').innerHTML = all.slice(0, 4).map((p, i) =>
      `<div class="lb-row ${p.gold ? 'lb-gold' : (p.me ? 'lb-me' : '')}"><span>${i + 1}. ${p.name} ${p.stars > 0 ? '⭐' + p.stars : ''}</span><span>${Math.floor(p.score)}</span></div>`
    ).join('');
  }

  // الرسم
  ctx.save();
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.scale(camera.zoom, camera.zoom);
  ctx.translate(-camera.x, -camera.y);

  drawWorld();

  orbs.forEach(o => {
    o.pulse += 0.08;
    ctx.beginPath(); ctx.arc(o.x, o.y, o.r + Math.sin(o.pulse) * 1.5, 0, Math.PI * 2);
    ctx.fillStyle = o.color; ctx.fill();
  });

  bullets.forEach(bul => {
    ctx.beginPath(); ctx.arc(bul.x, bul.y, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = bul.color; ctx.fill();
  });

  bots.forEach(b => drawCharacter(b, false));
  if (gameStarted) {
    drawCharacter(player, true);
    // سهم إرشادي أزرق للبحر إذا تحول لغواصة على البر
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
  if (gameStarted) drawMinimap();
}

loop();
