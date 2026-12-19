(function() {
  "use strict";

  const TRANSLATIONS = {
    ar: {
      dir: "rtl",
      badge: "🌐 أونلاين مباشر • 20 مرحلة تطور ملحمية",
      story: "ابدأ كـ جندي مشاة، التهم النجوم وصناديق الطاقة لتتطور إلى دبابة، غواصة، مقاتلة نفاثة، وإمبراطور المجرة! تحدَّ اللاعبين أونلاين والتنين الحارس العملاق وادخل ساحة الأبطال لتنتزع عرش 👑 ملك اللعبة.",
      placeholder: "اكتب اسمك هنا...",
      playBtn: "🚀 ابدأ المعركة أونلاين",
      rotateTitle: "يرجى تدوير الهاتف بالعرض",
      rotateSub: "اللعبة مصممة للعب بالوضع الأفقي (Landscape).",
      gameOver: "انتهت المعركة!",
      reviveBtn: "🎬 شاهد إعلان وكمل من مستواك",
      respawnBtn: "البدء من المستوى 1",
      lbTitle: "🏆 المتصدرون",
      dash: "⚡<br>اندفاع",
      aim: "🎯<br>صوّب",
      autoAd: "🎬🎯 تلقائي (25ث)",
      rebirth: "👑 ترقية ذهبية",
      defendBtn: "🛡️ ادخل الساحة ودافع",
      forfeitBtn: "🏳️ تنازل عن اللقب",
      summonTitle: "⚔️ استدعاء ملكي للدفاع عن العرش!",
      dict: {
        "المستوى": "المستوى",
        "جندي مشاة": "جندي مشاة",
        "جندي صاعقة مدرع": "جندي صاعقة مدرع",
        "سيارة استطلاع مدرعة": "سيارة استطلاع مدرعة",
        "دبابة قتالية خفيفة": "دبابة قتالية خفيفة",
        "دبابة عملاقة ثقيلة": "دبابة عملاقة ثقيلة",
        "مدرعة برمائية": "مدرعة برمائية",
        "زورق صواريخ سريع": "زورق صواريخ سريع",
        "غواصة شبحية (تغوص)": "غواصة شبحية (تغوص)",
        "مدمرة بحرية": "مدمرة بحرية",
        "حاملة طائرات عملاقة": "حاملة طائرات عملاقة",
        "مسيّرة برمائية": "مسيّرة برمائية",
        "مسيّرة قتالية ثقيلة": "مسيّرة قتالية ثقيلة",
        "مروحية أباتشي": "مروحية أباتشي",
        "مقاتلة نفاثة شبحية": "مقاتلة نفاثة شبحية",
        "قاذفة استراتيجية": "قاذفة استراتيجية",
        "مقاتلة بلازما": "مقاتلة بلازما",
        "سفينة حربية مدارية": "سفينة حربية مدارية",
        "مدمرة كواكب": "مدمرة كواكب",
        "التنين الآلي الأسطوري": "التنين الآلي الأسطوري",
        "إمبراطور المجرة 👑": "إمبراطور المجرة 👑",
        "ملك اللعبة الحالي:": "ملك اللعبة الحالي:",
        "معركة أونلاين": "معركة أونلاين",
        "غوص شبح": "غوص شبح",
        "ساحة الأبطال": "ساحة الأبطال",
        "التنين الحارس العملاق": "التنين الحارس العملاق"
      }
    },
    en: {
      dir: "ltr",
      badge: "🌐 LIVE ONLINE • 20 EPIC EVOLUTION STAGES",
      story: "Start as an Infantry Soldier, collect stars & power crates to evolve into a Tank, Submarine, Stealth Jet, and Galaxy Emperor! Challenge online players & the Giant Guardian Dragon to claim the 👑 King of the Game crown.",
      placeholder: "Enter your name...",
      playBtn: "🚀 Play Online Now",
      rotateTitle: "Please Rotate Your Device",
      rotateSub: "This game is designed for Landscape mode.",
      gameOver: "Battle Over!",
      reviveBtn: "🎬 Watch Ad & Continue",
      respawnBtn: "Restart from Level 1",
      lbTitle: "🏆 Leaderboard",
      dash: "⚡<br>DASH",
      aim: "🎯<br>AIM",
      autoAd: "🎬🎯 Auto-Aim (25s)",
      rebirth: "👑 Golden Rebirth",
      defendBtn: "🛡️ Enter & Defend",
      forfeitBtn: "🏳️ Surrender Crown",
      summonTitle: "⚔️ Royal Summon to Defend the Throne!",
      dict: {
        "المستوى": "Level",
        "جندي مشاة": "Infantry Soldier",
        "جندي صاعقة مدرع": "Armored Commando",
        "سيارة استطلاع مدرعة": "Armored Scout Car",
        "دبابة قتالية خفيفة": "Light Battle Tank",
        "دبابة عملاقة ثقيلة": "Heavy Mega Tank",
        "مدرعة برمائية": "Amphibious APC",
        "زورق صواريخ سريع": "Missile Speedboat",
        "غواصة شبحية (تغوص)": "Stealth Submarine",
        "مدمرة بحرية": "Naval Destroyer",
        "حاملة طائرات عملاقة": "Super Aircraft Carrier",
        "مسيّرة برمائية": "Amphibious Drone",
        "مسيّرة قتالية ثقيلة": "Heavy Combat Drone",
        "مروحية أباتشي": "Apache Helicopter",
        "مقاتلة نفاثة شبحية": "Stealth Fighter Jet",
        "قاذفة استراتيجية": "Strategic Bomber",
        "مقاتلة بلازما": "Plasma Fighter",
        "سفينة حربية مدارية": "Orbital Warship",
        "مدمرة كواكب": "Planet Destroyer",
        "التنين الآلي الأسطوري": "Mecha Dragon",
        "إمبراطور المجرة 👑": "Galaxy Emperor 👑",
        "ملك اللعبة الحالي:": "Current Game King:",
        "معركة أونلاين": "Online Battle",
        "غوص شبح": "Stealth Dive",
        "ساحة الأبطال": "Champions Arena",
        "التنين الحارس العملاق": "Giant Guardian Dragon"
      }
    },
    ru: {
      dir: "ltr",
      badge: "🌐 ОНЛАЙН БИТВА • 20 УРОВНЕЙ ЭВОЛЮЦИИ",
      story: "Начни как пехотинец, собирай звезды и ящики силы, чтобы эволюционировать в танк, подлодку, истребитель и Императора Галактики! Победи Дракона и стань 👑 Королем Игры.",
      placeholder: "Введите ваше имя...",
      playBtn: "🚀 Играть Онлайн",
      rotateTitle: "Поверните устройство",
      rotateSub: "Игра предназначена для горизонтального режима.",
      gameOver: "Бой окончен!",
      reviveBtn: "🎬 Реклама и продолжить",
      respawnBtn: "Начать с 1 уровня",
      lbTitle: "🏆 Лидеры",
      dash: "⚡<br>РЫВОК",
      aim: "🎯<br>ОГОНЬ",
      autoAd: "🎬🎯 Авто-прицел (25с)",
      rebirth: "👑 Перерождение",
      defendBtn: "🛡️ Защитить трон",
      forfeitBtn: "🏳️ Сдать титул",
      summonTitle: "⚔️ Королевский вызов на арену!",
      dict: {
        "المستوى": "Уровень",
        "جندي مشاة": "Пехотинец",
        "جندي صاعقة مدرع": "Спецназовец",
        "سيارة استطلاع مدرعة": "Бронеавтомобиль",
        "دبابة قتالية خفيفة": "Легкий танк",
        "دبابة عملاقة ثقيلة": "Тяжелый танк",
        "مدرعة برمائية": "Амфибия",
        "زورق صواريخ سريع": "Ракетный катер",
        "غواصة شبحية (تغوص)": "Стелс-подлодка",
        "مدمرة بحرية": "Эсминец",
        "حاملة طائرات عملاقة": "Авианосец",
        "مسيّرة برمائية": "Дрон-амфибия",
        "مسيّرة قتالية ثقيلة": "Боевой дрон",
        "مروحية أباتشي": "Вертолет Апач",
        "مقاتلة نفاثة شبحية": "Стелс-истребитель",
        "قاذفة استراتيجية": "Бомбардировщик",
        "مقاتلة بلازما": "Плазменный истребитель",
        "سفينة حربية مدارية": "Орбитальный линкор",
        "مدمرة كواكب": "Разрушитель планет",
        "التنين الآلي الأسطوري": "Меха-Дракон",
        "إمبراطور المجرة 👑": "Император Галактики 👑",
        "ملك اللعبة الحالي:": "Король игры:",
        "معركة أونلاين": "Онлайн бой",
        "غوص شبح": "Скрытое погружение",
        "ساحة الأبطال": "Арена Чемпионов",
        "التنين الحارس العملاق": "Гигантский Дракон"
      }
    },
    es: {
      dir: "ltr",
      badge: "🌐 ONLINE EN VIVO • 20 ETAPAS DE EVOLUCIÓN",
      story: "¡Comienza como Soldado, recoge estrellas y cajas de poder para evolucionar en Tanque, Submarino, Jet y Emperador Galáctico! Desafía al Dragón Guardián y gana la corona de 👑 Rey del Juego.",
      placeholder: "Escribe tu nombre...",
      playBtn: "🚀 Jugar Online",
      rotateTitle: "Gira tu dispositivo",
      rotateSub: "El juego está diseñado para modo horizontal.",
      gameOver: "¡Batalla Terminada!",
      reviveBtn: "🎬 Ver Anuncio y Seguir",
      respawnBtn: "Reiniciar Nivel 1",
      lbTitle: "🏆 Clasificación",
      dash: "⚡<br>IMPULSO",
      aim: "🎯<br>APUNTAR",
      autoAd: "🎬🎯 Auto-Apuntado (25s)",
      rebirth: "👑 Renacimiento",
      defendBtn: "🛡️ Defender Trono",
      forfeitBtn: "🏳️ Rendirse",
      summonTitle: "⚔️ ¡Llamado Real para Defender el Trono!",
      dict: {
        "المستوى": "Nivel",
        "جندي مشاة": "Soldado de Infantería",
        "إمبراطور المجرة 👑": "Emperador Galáctico 👑",
        "ملك اللعبة الحالي:": "Rey Actual:",
        "معركة أونلاين": "Batalla Online",
        "ساحة الأبطال": "Arena de Campeones"
      }
    },
    fr: {
      dir: "ltr",
      badge: "🌐 EN LIGNE • 20 ÉTAPES D'ÉVOLUTION",
      story: "Commencez comme Soldat, collectez des étoiles pour évoluer en Char, Sous-marin, Jet furtif et Empereur Galactique ! Défiez le Dragon Gardien et devenez le 👑 Roi du Jeu.",
      placeholder: "Entrez votre nom...",
      playBtn: "🚀 Jouer en Ligne",
      rotateTitle: "Tournez votre appareil",
      rotateSub: "Ce jeu est conçu pour le mode paysage.",
      gameOver: "Combat Terminé !",
      reviveBtn: "🎬 Pub & Continuer",
      respawnBtn: "Recommencer Niveau 1",
      lbTitle: "🏆 Classement",
      dash: "⚡<br>TURBO",
      aim: "🎯<br>VISER",
      autoAd: "🎬🎯 Visée Auto (25s)",
      rebirth: "👑 Renaissance",
      defendBtn: "🛡️ Défendre le Trône",
      forfeitBtn: "🏳️ Abandonner",
      summonTitle: "⚔️ Appel Royal pour Défendre le Trône !",
      dict: {
        "المستوى": "Niveau",
        "جندي مشاة": "Soldat d'Infanterie",
        "إمبراطور المجرة 👑": "Empereur Galactique 👑",
        "ملك اللعبة الحالي:": "Roi Actuel:",
        "معركة أونلاين": "Combat en Ligne",
        "ساحة الأبطال": "Arène des Champions"
      }
    }
  };

  function detectLang() {
    const saved = localStorage.getItem('aeroEvoLang');
    if (saved && TRANSLATIONS[saved]) return saved;
    const nav = (navigator.language || navigator.userLanguage || "en").slice(0, 2).toLowerCase();
    return TRANSLATIONS[nav] ? nav : "en";
  }

  let currentLang = detectLang();

  function applyLanguage(lang) {
    currentLang = TRANSLATIONS[lang] ? lang : "en";
    localStorage.setItem('aeroEvoLang', currentLang);
    const t = TRANSLATIONS[currentLang];

    document.documentElement.lang = currentLang;
    document.documentElement.dir = t.dir;

    const sel = document.getElementById('lang-select');
    if (sel) sel.value = currentLang;

    const badge = document.querySelector('.story-badge');
    if (badge) badge.innerText = t.badge;
    const subP = document.querySelector('#start-screen .sub-p');
    if (subP) subP.innerText = t.story;
    const nameInp = document.getElementById('player-name');
    if (nameInp) {
      nameInp.placeholder = t.placeholder;
      if (nameInp.value === "البطل" && currentLang !== "ar") nameInp.value = "Hero";
    }
    const playBtn = document.getElementById('play-btn');
    if (playBtn) playBtn.innerText = t.playBtn;

    const rotH2 = document.querySelector('#rotate-warning h2');
    if (rotH2) rotH2.innerText = t.rotateTitle;
    const rotP = document.querySelector('#rotate-warning p');
    if (rotP) rotP.innerText = t.rotateSub;

    const goH1 = document.querySelector('#gameover-screen h1');
    if (goH1) goH1.innerText = t.gameOver;
    const revBtn = document.getElementById('revive-ad-btn');
    if (revBtn) revBtn.innerText = t.reviveBtn;
    const resBtn = document.getElementById('respawn-btn');
    if (resBtn) resBtn.innerText = t.respawnBtn;

    const dashBtn = document.getElementById('dash-btn');
    if (dashBtn) dashBtn.innerHTML = t.dash;
    const aimPad = document.getElementById('aim-pad');
    if (aimPad) aimPad.innerHTML = t.aim;
    const rebirthBtn = document.getElementById('rebirth-btn');
    if (rebirthBtn) rebirthBtn.innerText = t.rebirth;
    const defBtn = document.getElementById('defend-btn');
    if (defBtn) defBtn.innerText = t.defendBtn;
    const forBtn = document.getElementById('forfeit-btn');
    if (forBtn) forBtn.innerText = t.forfeitBtn;
    const sumH3 = document.querySelector('#summon-modal h3');
    if (sumH3) sumH3.innerText = t.summonTitle;
  }

  // مترجم تلقائي للنصوص الديناميكية داخل اللعبة أثناء اللعب
  setInterval(() => {
    if (currentLang === "ar") return;
    const dict = TRANSLATIONS[currentLang].dict || {};
    const ids = ['lvl-text', 'ship-title', 'king-banner', 'status-pill', 'boss-title', 'auto-ad-btn'];
    ids.forEach(id => {
      const el = document.getElementById(id);
      if (!el) return;
      let txt = el.innerText;
      Object.entries(dict).forEach(([arWord, trWord]) => {
        if (txt.includes(arWord)) txt = txt.replace(arWord, trWord);
      });
      if (txt !== el.innerText) el.innerText = txt;
    });
  }, 400);

  document.addEventListener('DOMContentLoaded', () => {
    applyLanguage(currentLang);
    const sel = document.getElementById('lang-select');
    if (sel) {
      sel.addEventListener('change', (e) => applyLanguage(e.target.value));
    }
  });
})();
