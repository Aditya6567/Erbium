/* ==========================================================================
   ERBIUM — PRO THEME ENGINE v4
   6 Free Static Themes + 6 Premium Animated Worlds & Interactive Mascots
   File: erbium-worlds.js
   ========================================================================== */
(function () {
  'use strict';

  const STORAGE_KEY = 'erbium_world_theme';
  const BUG_LOCAL_KEY = 'erbium_local_bug_reports';

  // ===== 1. 6 FREE STATIC THEMES + 6 PREMIUM ANIMATED WORLDS =====
  const THEMES = {
    // --- FREE STATIC PALETTES (ZERO ANIMATION) ---
    'crimson-chrome': {
      id: 'crimson-chrome',
      name: 'Crimson Chrome',
      tier: 'free',
      animated: false,
      mascot: 'Erbium Classic',
      tagline: 'Obsidian black, chrome silver & laser crimson red.',
      lines: ['Clean, crisp, zero clutter. Upgrade to Pro for 6 Animated Worlds & Mascots.'],
      swatch: ['#060608', '#d4dce8', '#ff1e42']
    },
    'cherry': {
      id: 'cherry',
      name: 'Black Cherry',
      tier: 'free',
      animated: false,
      mascot: 'Erbium Classic',
      tagline: 'Deep black cherry, warm porcelain & vermilion red.',
      lines: ['Sharp luxury dark palette. Ready to settle your next split?'],
      swatch: ['#16060b', '#faf5ef', '#e63926']
    },
    'midnight-ice': {
      id: 'midnight-ice',
      name: 'Midnight Ice',
      tier: 'free',
      animated: false,
      mascot: 'Erbium Classic',
      tagline: 'Midnight navy, ice blue highlights & bold tangerine.',
      lines: ['Cool navy contrast with vibrant tangerine focus.'],
      swatch: ['#071024', '#7dd3fc', '#ff7b1c']
    },
    'noir-gold': {
      id: 'noir-gold',
      name: 'Noir Gold',
      tier: 'free',
      animated: false,
      mascot: 'Erbium Classic',
      tagline: 'Midnight black, pure white & vibrant golden yellow.',
      lines: ['High-contrast precision for effortless expense tracking.'],
      swatch: ['#050507', '#ffffff', '#ffd000']
    },
    'ivory-teal': {
      id: 'ivory-teal',
      name: 'Ivory Teal',
      tier: 'free',
      animated: false,
      mascot: 'Erbium Classic',
      tagline: 'Warm ivory light mode, deep teal green & coral orange.',
      lines: ['Daylight-ready ivory and teal clarity.'],
      swatch: ['#faf5eb', '#0b3a3e', '#ff6b4a']
    },
    'sunset-mist': {
      id: 'sunset-mist',
      name: 'Sunset Mist',
      tier: 'free',
      animated: false,
      mascot: 'Erbium Classic',
      tagline: 'Soft lavender white, powder blue & warm sunset peach.',
      lines: ['Soft pastel daylight palette with zero eye strain.'],
      swatch: ['#f5f2fc', '#8ec5fc', '#f47458']
    },

    // --- PREMIUM ANIMATED WORLDS (LIVE CANVAS + INTERACTIVE MASCOTS) ---
    'obsidian': {
      id: 'obsidian',
      name: 'Obsidian',
      tier: 'premium',
      animated: true,
      mascot: 'Panther',
      tagline: 'Animated vibranium shockwaves & violet energy sparks.',
      lines: [
        'Balance sharp, expenses sharper. Ready to split?',
        'Kinetic focus mode active. Zero wasted rupees.',
        'Every bill tracked with royal precision.'
      ],
      swatch: ['#090514', '#a855f7', '#e879f9']
    },
    'volt': {
      id: 'volt',
      name: 'Volt',
      tier: 'premium',
      animated: true,
      mascot: 'Blitz',
      tagline: 'Animated crimson-gold lightning streaks & speedster trails.',
      lines: [
        'Log it in two seconds flat. Zero friction.',
        'Split before the waiter even brings the card machine.',
        'High voltage, clean ledger.'
      ],
      swatch: ['#160409', '#ef233c', '#ffb703']
    },
    'frost': {
      id: 'frost',
      name: 'Frost',
      tier: 'premium',
      animated: true,
      mascot: 'Cryo',
      tagline: 'Animated falling snowflakes & glacier crystal glass.',
      lines: [
        'Stay cool and keep your monthly budget crystal clear.',
        'Chill splits, zero arguments.',
        'Fresh air, clean numbers.'
      ],
      swatch: ['#e6f4ff', '#0284c7', '#38bdf8']
    },
    'raghav': {
      id: 'raghav',
      name: 'Raghav',
      tier: 'premium',
      animated: true,
      mascot: 'Jatayu',
      tagline: 'Animated golden sunrays, sunset temple glow & fire embers.',
      lines: [
        'Guard every rupee with honour. Your ledger stands ready.',
        'Golden skies, disciplined savings. Nothing escapes my sight.',
        'Settle cleanly — true wealth is clarity.'
      ],
      swatch: ['#240c04', '#ff9f1c', '#ff3b1f']
    },
    'victor': {
      id: 'victor',
      name: 'Victor',
      tier: 'premium',
      animated: true,
      mascot: 'Doom',
      tagline: 'Animated Gothic stained-glass, emerald lightning & storm mist.',
      lines: [
        'Order demands precision. Command your finances.',
        'Chaos belongs to amateurs. Every paisa accounted for.',
        'Sovereign control over your monthly empire.'
      ],
      swatch: ['#06140c', '#22c55e', '#eab308']
    },
    'multiverse': {
      id: 'multiverse',
      name: 'Multiverse',
      tier: 'premium',
      animated: true,
      mascot: 'Groot',
      tagline: 'Animated Yggdrasil timeline branches & neon RGB glitches.',
      lines: [
        'Across every timeline, nobody forgets who paid.',
        'I am Groot — translation: split the dinner bill right now.',
        'All branches synced. Zero financial anomalies.'
      ],
      swatch: ['#031518', '#00ff88', '#ff2e63']
    }
  };

  const FREE_IDS = ['crimson-chrome', 'cherry', 'midnight-ice', 'noir-gold', 'ivory-teal', 'sunset-mist'];
  const PRO_IDS = ['obsidian', 'volt', 'frost', 'raghav', 'victor', 'multiverse'];

  // ===== 2. EMBLEM FOR FREE THEMES + 6 CUSTOM SVG MASCOTS FOR PREMIUM =====
  function getFreeEmblem(swatch) {
    return `
      <svg viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg" aria-label="Erbium Emblem">
        <rect x="6" y="6" width="68" height="68" rx="20" fill="${swatch[0]}" stroke="${swatch[2]}" stroke-width="3"/>
        <circle cx="56" cy="24" r="7" fill="${swatch[1]}" opacity="0.9"/>
        <text x="40" y="51" text-anchor="middle" fill="${swatch[2]}" font-family="Montserrat, Arial Black, sans-serif" font-weight="900" font-size="30">Er</text>
      </svg>`;
  }

  const MASCOTS = {
    obsidian: `
      <svg viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg" aria-label="Panther">
        <circle cx="40" cy="40" r="36" fill="#170a2e"/>
        <path d="M17 13L30 23H50L63 13L66 36L57 62L40 72L23 62L14 36L17 13Z" fill="#0d071a" stroke="#c084fc" stroke-width="2.6" stroke-linejoin="round"/>
        <path d="M22 25L32 30L28 45L19 37L22 25Z" fill="#2e1065"/>
        <path d="M58 25L48 30L52 45L61 37L58 25Z" fill="#2e1065"/>
        <path d="M22 33L36 39L26 44L22 33Z" fill="#f0abfc"/>
        <path d="M58 33L44 39L54 44L58 33Z" fill="#f0abfc"/>
        <path d="M40 23V57M27 52L40 61L53 52M21 20L29 26M59 20L51 26" stroke="#a855f7" stroke-width="2.2" stroke-linecap="round"/>
        <path d="M34 49L40 53L46 49" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round"/>
      </svg>`,
    volt: `
      <svg viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg" aria-label="Blitz">
        <circle cx="40" cy="40" r="34" fill="#2a060e" stroke="#ef233c" stroke-width="2.8"/>
        <path d="M7 29L21 24L17 38L7 29Z" fill="#ffb703"/>
        <path d="M73 29L59 24L63 38L73 29Z" fill="#ffb703"/>
        <path d="M20 35C27 30 53 30 60 35L54 48C46 44 34 44 26 48L20 35Z" fill="#ef233c" stroke="#ffb703" stroke-width="2.2"/>
        <path d="M44 15L31 40H42L35 65L53 36H42L44 15Z" fill="#ffd166" stroke="#ffffff" stroke-width="1.6" stroke-linejoin="round"/>
      </svg>`,
    frost: `
      <svg viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg" aria-label="Cryo">
        <circle cx="40" cy="40" r="35" fill="#bae6fd"/>
        <polygon points="40,7 55,19 69,28 63,49 54,67 40,73 26,67 17,49 11,28 25,19" fill="#ffffff" stroke="#0284c7" stroke-width="2.6" stroke-linejoin="round"/>
        <polygon points="40,13 49,24 40,31 31,24" fill="#38bdf8"/>
        <circle cx="30" cy="43" r="4.8" fill="#0b192c"/>
        <circle cx="50" cy="43" r="4.8" fill="#0b192c"/>
        <circle cx="31.5" cy="41.2" r="1.7" fill="#ffffff"/>
        <circle cx="51.5" cy="41.2" r="1.7" fill="#ffffff"/>
        <path d="M32 55C36 60 44 60 48 55" stroke="#0284c7" stroke-width="3" stroke-linecap="round"/>
        <path d="M17 37H23M57 37H63" stroke="#38bdf8" stroke-width="2.4" stroke-linecap="round"/>
      </svg>`,
    raghav: `
      <svg viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg" aria-label="Jatayu">
        <circle cx="40" cy="40" r="36" fill="#3b1205"/>
        <path d="M6 34C17 16 29 14 40 23C51 14 63 16 74 34C62 37 56 46 52 58L40 72L28 58C24 46 18 37 6 34Z" fill="#210903" stroke="#ff9f1c" stroke-width="2.8" stroke-linejoin="round"/>
        <path d="M12 34L28 39M68 34L52 39M18 44L31 48M62 44L49 48" stroke="#ff3b1f" stroke-width="2.6" stroke-linecap="round"/>
        <path d="M30 22L40 9L50 22" stroke="#fde047" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M27 34L36 38L29 42Z" fill="#fde047"/>
        <path d="M53 34L44 38L51 42Z" fill="#fde047"/>
        <path d="M34 45L40 60L46 45L40 50L34 45Z" fill="#ff9f1c" stroke="#fef08a" stroke-width="1.6"/>
      </svg>`,
    victor: `
      <svg viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg" aria-label="Doom">
        <circle cx="40" cy="40" r="36" fill="#072113"/>
        <path d="M40 7C19 11 11 28 13 55L23 72H57L67 55C69 28 61 11 40 7Z" fill="#0b2e1b" stroke="#22c55e" stroke-width="2.8" stroke-linejoin="round"/>
        <path d="M25 23H55L57 48L46 62H34L23 48L25 23Z" fill="#33413c" stroke="#cbd5e1" stroke-width="2.4" stroke-linejoin="round"/>
        <path d="M27 33L37 36L35 41L27 38Z" fill="#4ade80"/>
        <path d="M53 33L43 36L45 41L53 38Z" fill="#4ade80"/>
        <path d="M32 49H48M34 55H46M40 23V34" stroke="#e2e8f0" stroke-width="2.2" stroke-linecap="round"/>
      </svg>`,
    multiverse: `
      <svg viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg" aria-label="Groot">
        <circle cx="40" cy="40" r="36" fill="#052626"/>
        <path d="M23 22L19 9L30 18L36 8L43 18L51 9L57 22L61 37L55 63L40 72L25 63L19 37L23 22Z" fill="#0d2b24" stroke="#00ff88" stroke-width="2.8" stroke-linejoin="round"/>
        <path d="M27 25V58M53 25V58M40 18V32" stroke="#00f5d4" stroke-width="2" stroke-linecap="round"/>
        <circle cx="31" cy="41" r="5" fill="#00ff88"/>
        <circle cx="49" cy="41" r="5" fill="#00ff88"/>
        <circle cx="32.6" cy="39.4" r="1.6" fill="#ffffff"/>
        <circle cx="50.6" cy="39.4" r="1.6" fill="#ffffff"/>
        <path d="M33 54C37 58 43 58 47 54" stroke="#ff2e63" stroke-width="2.8" stroke-linecap="round"/>
        <path d="M56 14C63 13 67 19 62 24C57 25 54 20 56 14Z" fill="#00ff88"/>
      </svg>`
  };

  function getThemeGraphic(themeId) {
    const t = THEMES[themeId] || THEMES['crimson-chrome'];
    return t.animated ? MASCOTS[t.id] : getFreeEmblem(t.swatch);
  }

  // ===== 3. STATE & AUTO-PRO DETECTION =====
  let activeTheme = localStorage.getItem(STORAGE_KEY) || 'crimson-chrome';
  if (!THEMES[activeTheme]) activeTheme = 'crimson-chrome';
  let lineIdx = 0;
  let applyingInternal = false;

  function hasPremiumAccess() {
    try {
      if (window.isPremiumUser === true || window.ERBIUM_PREMIUM === true || window.isPro === true) return true;
      if (
        document.body.classList.contains('is-premium') ||
        document.body.classList.contains('is-pro') ||
        document.documentElement.classList.contains('is-premium') ||
        document.documentElement.classList.contains('is-pro')
      ) return true;

      for (const k of ['erbium_premium', 'erbium_pro_unlocked', 'erbium_is_pro', 'isPremium', 'isPro', 'erbium_plan']) {
        const v = (localStorage.getItem(k) || '').toLowerCase();
        if (v === 'true' || v === '1' || v === 'pro' || v === 'premium' || v === 'active') return true;
      }

      const appEl = document.getElementById('app') || document.body;
      const nodes = appEl.querySelectorAll('span, div, b, strong, small');
      for (const el of nodes) {
        if (el.closest('#erb-bottom-nav, #erb-worlds-modal, #erb-doom-modal, #erb-help-modal, #erb-mascot-strip, button, a')) continue;
        if (el.children.length > 2) continue;
        const txt = (el.textContent || '').replace(/\s+/g, ' ').trim().toUpperCase();
        if (/^[★⭐✦\s]*PRO$/.test(txt) || txt === 'PRO MEMBER' || txt === 'PREMIUM') {
          const st = window.getComputedStyle(el);
          if (st.display !== 'none' && st.visibility !== 'hidden' && parseFloat(st.opacity) > 0.1) return true;
        }
      }
    } catch (_) {}
    return false;
  }

  function showToastMsg(text) {
    if (typeof window.showToast === 'function') {
      try { window.showToast(text); return; } catch (_) {}
    }
    let t = document.getElementById('erb-world-toast');
    if (!t) {
      t = document.createElement('div');
      t.id = 'erb-world-toast';
      t.style.cssText = 'position:fixed;top:18px;left:50%;transform:translateX(-50%);z-index:100100;padding:10px 16px;border-radius:999px;background:var(--toast-bg,#111);color:var(--toast-text,#fff);border:1.5px solid var(--erb-frame-border,rgba(255,255,255,.25));font:700 0.8rem var(--font-display,sans-serif);box-shadow:0 12px 32px rgba(0,0,0,.5);transition:opacity .25s ease;';
      document.body.appendChild(t);
    }
    t.textContent = text;
    t.style.opacity = '1';
    clearTimeout(t._tm);
    t._tm = setTimeout(() => { t.style.opacity = '0'; }, 2800);
  }

  // ===== 4. APPLY THEME =====
  function applyWorld(themeId, opts = {}) {
    const theme = THEMES[themeId] || THEMES['crimson-chrome'];
    if (theme.tier === 'premium' && !hasPremiumAccess() && !opts.preview) {
      openDoomPremiumGate(theme.id);
      return false;
    }

    applyingInternal = true;
    activeTheme = theme.id;
    lineIdx = 0;
    document.documentElement.removeAttribute('style');
    document.documentElement.setAttribute('data-theme', theme.id);
    document.body.setAttribute('data-theme', theme.id);
    document.body.className = document.body.className.replace(/\btheme-[^\s]+/g, '').trim();
    localStorage.setItem(STORAGE_KEY, theme.id);
    applyingInternal = false;

    syncCanvasState();
    refreshMascotUI();
    refreshWorldsModal();

    if (!opts.silent) {
      showToastMsg(theme.animated
        ? `${theme.name} Animated World active • Mascot: ${theme.mascot}`
        : `${theme.name} theme active`);
    }
    return true;
  }

  // ===== 5. CANVAS ENGINE (ACTIVE ONLY FOR PREMIUM ANIMATED WORLDS) =====
  let canvas, ctx, particles = [], rafId = null;

  function initCanvas() {
    if (document.getElementById('erb-world-canvas')) return;
    canvas = document.createElement('canvas');
    canvas.id = 'erb-world-canvas';
    document.body.prepend(canvas);
    ctx = canvas.getContext('2d');

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    particles = Array.from({ length: 58 }, (_, i) => ({
      x: Math.random(),
      y: Math.random(),
      r: 1.8 + (i % 5) * 1.2,
      vx: (Math.random() - 0.5) * 0.001,
      vy: 0.0005 + Math.random() * 0.0018,
      p: Math.random() * Math.PI * 2
    }));
  }

  function syncCanvasState() {
    if (!canvas || !ctx) return;
    const isAnim = THEMES[activeTheme]?.animated === true;
    if (!isAnim) {
      if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      canvas.style.display = 'none';
      return;
    }
    canvas.style.display = 'block';
    if (!rafId) rafId = requestAnimationFrame(drawCanvasFrame);
  }

  function drawCanvasFrame(ts) {
    if (!THEMES[activeTheme]?.animated) {
      rafId = null;
      return;
    }
    const t = ts * 0.001;
    const w = canvas.width, h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    if (activeTheme === 'obsidian') {
      for (let ring = 0; ring < 2; ring++) {
        const prog = ((t * 0.28 + ring * 0.5) % 1);
        ctx.strokeStyle = `rgba(192, 132, 252, ${(1 - prog) * 0.28})`;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(w * 0.5, h * 0.36, 40 + prog * Math.max(w, h) * 0.55, 0, Math.PI * 2);
        ctx.stroke();
      }
      particles.forEach((pt) => {
        pt.y -= pt.vy * 0.65;
        if (pt.y < -0.05) { pt.y = 1.05; pt.x = Math.random(); }
        ctx.fillStyle = pt.r > 4 ? 'rgba(232, 121, 249, 0.6)' : 'rgba(168, 85, 247, 0.52)';
        ctx.beginPath();
        ctx.arc(pt.x * w + Math.sin(t * 1.2 + pt.p) * 16, pt.y * h, pt.r, 0, Math.PI * 2);
        ctx.fill();
      });
    } else if (activeTheme === 'volt') {
      particles.forEach((pt, idx) => {
        pt.x += 0.008 + (idx % 4) * 0.0035;
        if (pt.x > 1.2) { pt.x = -0.2; pt.y = Math.random(); }
        const px = pt.x * w, py = pt.y * h;
        const len = 60 + (idx % 5) * 32;
        const grad = ctx.createLinearGradient(px - len, py, px, py);
        grad.addColorStop(0, 'transparent');
        grad.addColorStop(1, idx % 2 === 0 ? 'rgba(255, 183, 3, 0.65)' : 'rgba(239, 35, 60, 0.58)');
        ctx.strokeStyle = grad;
        ctx.lineWidth = idx % 3 === 0 ? 2.4 : 1.3;
        ctx.beginPath();
        ctx.moveTo(px - len, py);
        ctx.lineTo(px - len * 0.4, py + Math.sin(t * 16 + pt.p) * 5);
        ctx.lineTo(px, py);
        ctx.stroke();
      });
    } else if (activeTheme === 'frost') {
      particles.forEach((pt) => {
        pt.y += pt.vy * 0.72;
        pt.x += Math.sin(t * 0.9 + pt.p) * 0.0005;
        if (pt.y > 1.05) { pt.y = -0.05; pt.x = Math.random(); }
        ctx.fillStyle = 'rgba(2, 132, 199, 0.34)';
        ctx.beginPath();
        ctx.arc(pt.x * w, pt.y * h, pt.r * 1.15, 0, Math.PI * 2);
        ctx.fill();
      });
    } else if (activeTheme === 'raghav') {
      const cx = w * 0.5, cy = -30;
      for (let r = 0; r < 7; r++) {
        const baseAng = Math.PI * 0.22 + (r / 6) * Math.PI * 0.56 + Math.sin(t * 0.35 + r) * 0.04;
        const grad = ctx.createLinearGradient(cx, cy, cx + Math.cos(baseAng) * h, cy + Math.sin(baseAng) * h);
        grad.addColorStop(0, 'rgba(254, 240, 138, 0.24)');
        grad.addColorStop(0.55, 'rgba(255, 159, 28, 0.09)');
        grad.addColorStop(1, 'transparent');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(baseAng - 0.045) * h * 1.1, cy + Math.sin(baseAng - 0.045) * h * 1.1);
        ctx.lineTo(cx + Math.cos(baseAng + 0.045) * h * 1.1, cy + Math.sin(baseAng + 0.045) * h * 1.1);
        ctx.closePath();
        ctx.fill();
      }
      particles.forEach((pt, idx) => {
        pt.y -= pt.vy * 1.25;
        pt.x += Math.sin(t * 1.8 + pt.p) * 0.0009;
        if (pt.y < -0.05) { pt.y = 1.05; pt.x = Math.random(); }
        const px = pt.x * w, py = pt.y * h;
        ctx.fillStyle = idx % 3 === 0 ? 'rgba(254, 240, 138, 0.88)' : (idx % 2 === 0 ? 'rgba(255, 159, 28, 0.78)' : 'rgba(255, 59, 31, 0.7)');
        ctx.beginPath();
        ctx.arc(px, py, pt.r * 1.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 159, 28, 0.32)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px - Math.sin(t * 2 + pt.p) * 7, py + 16);
        ctx.stroke();
      });
    } else if (activeTheme === 'victor') {
      const cx = w * 0.5, cy = h * 0.22;
      const rad = Math.min(w, h) * 0.36;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(t * 0.08);
      ctx.strokeStyle = 'rgba(74, 222, 128, 0.22)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, rad, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, rad * 0.64, 0, Math.PI * 2); ctx.stroke();
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        ctx.strokeStyle = i % 2 === 0 ? 'rgba(34, 197, 94, 0.22)' : 'rgba(234, 179, 8, 0.16)';
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * rad * 0.2, Math.sin(a) * rad * 0.2);
        ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
        ctx.stroke();
      }
      ctx.restore();
      particles.forEach((pt, idx) => {
        pt.y -= pt.vy * 0.85;
        pt.x += Math.cos(t * 0.7 + pt.p) * 0.0005;
        if (pt.y < -0.05) { pt.y = 1.05; pt.x = Math.random(); }
        ctx.fillStyle = idx % 4 === 0 ? 'rgba(250, 204, 21, 0.58)' : 'rgba(74, 222, 128, 0.65)';
        ctx.beginPath();
        ctx.arc(pt.x * w, pt.y * h, pt.r * 1.25, 0, Math.PI * 2);
        ctx.fill();
      });
      if (Math.sin(t * 3.1) > 0.94) {
        ctx.strokeStyle = 'rgba(74, 222, 128, 0.65)';
        ctx.lineWidth = 2.4;
        const sx = w * (0.15 + Math.random() * 0.7);
        ctx.beginPath();
        ctx.moveTo(sx, 0);
        ctx.lineTo(sx + (Math.random() - 0.5) * 90, h * 0.28);
        ctx.lineTo(sx + (Math.random() - 0.5) * 120, h * 0.55);
        ctx.stroke();
      }
    } else if (activeTheme === 'multiverse') {
      const cx = w * 0.5, cy = h * 0.34;
      const maxD = Math.max(w, h) * 0.78;
      for (let i = 0; i < 24; i++) {
        const ang = (i / 24) * Math.PI * 2 + Math.sin(t * 0.55 + i * 0.7) * 0.09;
        const pulse = 0.16 + 0.16 * (Math.sin(t * 2.2 + i) * 0.5 + 0.5);
        ctx.strokeStyle = i % 4 === 0 ? `rgba(0, 245, 212, ${pulse + 0.08})` : `rgba(0, 255, 136, ${pulse + 0.08})`;
        ctx.lineWidth = i % 3 === 0 ? 2.4 : 1.4;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.quadraticCurveTo(
          cx + Math.cos(ang + 0.22) * maxD * 0.42,
          cy + Math.sin(ang + 0.22) * maxD * 0.42,
          cx + Math.cos(ang) * maxD,
          cy + Math.sin(ang) * maxD
        );
        ctx.stroke();
      }
      particles.forEach((pt, idx) => {
        const prog = ((t * 0.3 + idx * 0.07) % 1);
        const ang = (idx / 24) * Math.PI * 2 + Math.sin(t * 0.55 + idx * 0.7) * 0.09;
        const px = cx + Math.cos(ang) * maxD * prog;
        const py = cy + Math.sin(ang) * maxD * prog;
        ctx.fillStyle = idx % 5 === 0 ? 'rgba(255, 46, 99, 0.8)' : 'rgba(0, 255, 136, 0.85)';
        ctx.beginPath();
        ctx.arc(px, py, 2.2 + (1 - prog) * 2, 0, Math.PI * 2);
        ctx.fill();
      });
      if (Math.sin(t * 6.4) > 0.91) {
        const gy = Math.random() * h;
        ctx.fillStyle = 'rgba(255, 46, 99, 0.28)';
        ctx.fillRect(0, gy, w, 4);
        ctx.fillStyle = 'rgba(0, 245, 212, 0.28)';
        ctx.fillRect(0, gy + 5, w, 3);
      }
    }

    rafId = requestAnimationFrame(drawCanvasFrame);
  }

  // ===== 6. ANIMATED LOGIN CARD =====
  function injectLoginCard() {
    const authHost = document.querySelector('#auth-screen, #login-screen, #auth-view, .auth-card, .login-box, #auth-box');
    if (!authHost || document.getElementById('erb-login-stage')) return;

    const w = THEMES[activeTheme];
    const stage = document.createElement('div');
    stage.id = 'erb-login-stage';
    stage.className = 'erb-login-stage';
    stage.innerHTML = `
      <div class="erb-virtual-card" id="erb-vc">
        <div class="erb-vc-top">
          <span class="erb-vc-brand">ERBIUM</span>
          <span class="erb-vc-badge" id="erb-vc-badge">${w.name}</span>
        </div>
        <div class="erb-vc-mid">
          <div class="erb-vc-copy">
            <b>Money, minus the drama.</b>
            <small>Split bills, track spend &amp; settle fast.</small>
          </div>
          <div class="erb-vc-mascot" id="erb-vc-mascot">${getThemeGraphic(activeTheme)}</div>
        </div>
        <div class="erb-vc-foot">
          <span>INSTANT SPLIT</span>
          <span>12 THEMES &amp; WORLDS</span>
        </div>
      </div>
    `;
    authHost.prepend(stage);
  }

  // ===== 7. DASHBOARD COMPANION / THEME BANNER =====
  function injectMascotStrip() {
    const appHost = document.querySelector('#app-content, #main-app, #dashboard, #app');
    if (!appHost || document.getElementById('erb-mascot-strip')) return;

    const strip = document.createElement('div');
    strip.id = 'erb-mascot-strip';
    strip.className = 'erb-mascot-strip';
    strip.innerHTML = `
      <div class="erb-mascot-av" id="erb-ms-av"></div>
      <div class="erb-mascot-txt">
        <b><span id="erb-ms-name"></span> <span class="erb-world-pill" id="erb-ms-pill"></span></b>
        <p id="erb-ms-msg"></p>
      </div>
      <button type="button" class="erb-mascot-switch" id="erb-ms-btn">Themes</button>
    `;

    const topBar = appHost.querySelector('header, .topbar, .app-header, .header');
    if (topBar && topBar.parentNode === appHost) {
      topBar.insertAdjacentElement('afterend', strip);
    } else {
      appHost.prepend(strip);
    }

    strip.addEventListener('click', (e) => {
      if (e.target.closest('#erb-ms-btn')) {
        openWorldsModal();
        return;
      }
      const w = THEMES[activeTheme];
      if (w.animated) {
        lineIdx = (lineIdx + 1) % w.lines.length;
        const msg = document.getElementById('erb-ms-msg');
        if (msg) msg.textContent = w.lines[lineIdx];
      } else {
        openWorldsModal();
      }
    });

    refreshMascotUI();
  }

  function refreshMascotUI() {
    const w = THEMES[activeTheme];
    const av = document.getElementById('erb-ms-av');
    const nm = document.getElementById('erb-ms-name');
    const pill = document.getElementById('erb-ms-pill');
    const msg = document.getElementById('erb-ms-msg');
    if (av) {
      av.innerHTML = getThemeGraphic(activeTheme);
      av.classList.toggle('is-animated', w.animated);
    }
    if (nm) nm.textContent = w.animated ? w.mascot : w.name;
    if (pill) pill.textContent = w.animated ? `${w.name} ★ PRO` : 'FREE THEME';
    if (msg) msg.textContent = w.lines[lineIdx % w.lines.length];

    const vcMascot = document.getElementById('erb-vc-mascot');
    const vcBadge = document.getElementById('erb-vc-badge');
    if (vcMascot) vcMascot.innerHTML = getThemeGraphic(activeTheme);
    if (vcBadge) vcBadge.textContent = w.animated ? `${w.name} • ${w.mascot}` : w.name;
  }

  // ===== 8. FLOATING BOTTOM NAVIGATION BAR =====
  function injectBottomNav() {
    if (document.getElementById('erb-bottom-nav')) return;
    const nav = document.createElement('nav');
    nav.id = 'erb-bottom-nav';
    nav.setAttribute('aria-label', 'Primary Navigation');
    nav.innerHTML = `
      <button type="button" class="erb-nav-btn is-active" data-nav="home">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1v-9.5z"/></svg>
        <span>Home</span>
      </button>
      <button type="button" class="erb-nav-btn" data-nav="worlds">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M3.6 9h16.8M3.6 15h16.8M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/></svg>
        <span>Themes</span>
      </button>
      <button type="button" class="erb-nav-fab" data-nav="add" aria-label="Add Expense">+</button>
      <button type="button" class="erb-nav-btn" data-nav="premium">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5L3 8z"/></svg>
        <span>Pro</span>
      </button>
      <button type="button" class="erb-nav-btn" data-nav="help">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 0 1 5 .8c0 1.7-2.5 2-2.5 3.7"/><circle cx="12" cy="17.2" r=".7" fill="currentColor"/></svg>
        <span>Help</span>
      </button>
    `;
    document.body.appendChild(nav);

    nav.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-nav]');
      if (!btn) return;
      const act = btn.dataset.nav;

      if (act === 'home') {
        nav.querySelectorAll('.erb-nav-btn').forEach(b => b.classList.remove('is-active'));
        btn.classList.add('is-active');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        const homeTab = document.querySelector('[data-tab="home"], [data-view="home"], #tab-home, #nav-home');
        if (homeTab) homeTab.click();
      } else if (act === 'worlds') {
        openWorldsModal();
      } else if (act === 'add') {
        const addBtn = document.querySelector('#add-expense-btn, #btn-add-expense, #fab-add, [data-action="add-expense"], button.add-btn');
        if (addBtn) addBtn.click();
        else {
          const desc = document.querySelector('#expense-desc, #exp-title, input[placeholder*="expense" i], input[placeholder*="dinner" i]');
          if (desc) { desc.scrollIntoView({ behavior: 'smooth', block: 'center' }); desc.focus(); }
          else showToastMsg('Open Personal or a Group to add an expense.');
        }
      } else if (act === 'premium') {
        if (window.ErbiumPremium && typeof window.ErbiumPremium.openProHub === 'function') {
          window.ErbiumPremium.openProHub();
        } else {
          openDoomPremiumGate('victor');
        }
      } else if (act === 'help') {
        openHelpModal();
      }
    });
  }

  // ===== 9. THEME & WORLDS PICKER MODAL =====
  function buildWorldsModal() {
    if (document.getElementById('erb-worlds-modal')) return;
    const modal = document.createElement('div');
    modal.id = 'erb-worlds-modal';
    modal.style.cssText = 'position:fixed;inset:0;z-index:100030;background:rgba(4,4,8,.78);backdrop-filter:blur(12px);display:none;align-items:center;justify-content:center;padding:16px;';
    modal.innerHTML = `
      <div class="erb-help-card">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">
          <div>
            <h3 style="margin:0;font-size:1.05rem;">Themes &amp; Animated Worlds</h3>
            <p style="margin:2px 0 0;font-size:0.75rem;color:var(--muted);">6 clean Free palettes • 6 Animated Pro Worlds with mascots.</p>
          </div>
          <button type="button" id="erb-wm-close" class="erb-btn-pro ghost" style="padding:6px 11px;font-size:0.78rem;">Close</button>
        </div>
        <div class="erb-tier-head"><span>Free Themes (Static)</span><span>6 Included</span></div>
        <div id="erb-wm-free" style="display:grid;gap:8px;"></div>
        <div class="erb-tier-head pro"><span>Premium Animated Worlds</span><span id="erb-wm-pro-status">Pro Required</span></div>
        <div id="erb-wm-pro" style="display:grid;gap:8px;"></div>
      </div>
    `;
    document.body.appendChild(modal);
    modal.addEventListener('click', (e) => { if (e.target === modal) modal.style.display = 'none'; });
    modal.querySelector('#erb-wm-close').onclick = () => { modal.style.display = 'none'; };
    refreshWorldsModal();
  }
   
// Hide redundant header Pro & Themes buttons (already in Bottom Nav)
        document.querySelectorAll('#app button').forEach((b) => {
          if (b.closest('#erb-bottom-nav, #erb-worlds-modal, #erb-doom-modal, #erb-help-modal, .ex-modal')) return;
          const t = (b.textContent || '').replace(/\s+/g, ' ').trim();
          if (/^[★⭐✨\s]*Pro$/i.test(t) || /^Themes$/i.test(t)) {
            b.style.display = 'none';
          }
        });
        // Clean double-star PRO badge into crisp "✦ PRO"
        document.querySelectorAll('.ex-badge').forEach((el) => {
          const t = (el.textContent || '').trim().toUpperCase();
          if (t.includes('PRO') && el.textContent !== '✦ PRO') el.textContent = '✦ PRO';
        });
  function refreshWorldsModal() {
    const freeBox = document.getElementById('erb-wm-free');
    const proBox = document.getElementById('erb-wm-pro');
    const proStatus = document.getElementById('erb-wm-pro-status');
    if (!freeBox || !proBox) return;

    const isPro = hasPremiumAccess();
    if (proStatus) proStatus.textContent = isPro ? '✓ All 6 Unlocked' : 'Unlock with Doom';

    const renderFreeCard = (w) => {
      const isCur = activeTheme === w.id;
      return `
        <button type="button" data-pick-world="${w.id}" style="display:flex;align-items:center;gap:12px;width:100%;padding:10px 12px;border-radius:16px;text-align:left;cursor:pointer;background:var(--card-elev);color:var(--ink);border:1.5px solid ${isCur ? 'var(--gold)' : 'var(--erb-card-border)'};">
          <div style="width:48px;height:48px;border-radius:13px;background:${w.swatch[0]};border:1.8px solid ${w.swatch[2]};display:flex;align-items:center;justify-content:center;flex-shrink:0;">
            <div class="erb-swatch-tri">
              <span class="erb-swatch-dot" style="background:${w.swatch[1]};"></span>
              <span class="erb-swatch-dot" style="background:${w.swatch[2]};"></span>
            </div>
          </div>
          <div style="flex:1;min-width:0;">
            <div style="display:flex;align-items:center;gap:6px;font-weight:800;font-size:0.86rem;color:var(--ink);">
              <span>${w.name}</span>
              ${isCur ? '<span class="erb-world-pill" style="margin-left:auto;">Active</span>' : ''}
            </div>
            <div style="font-size:0.72rem;color:var(--muted);margin-top:2px;line-height:1.32;">${w.tagline}</div>
          </div>
        </button>`;
    };

    const renderProCard = (w) => {
      const isCur = activeTheme === w.id;
      const locked = !isPro;
      const badgeHtml = isCur
        ? '<span class="erb-world-pill" style="margin-left:auto;">Active</span>'
        : (locked
          ? '<span class="erb-pro-lock">PRO</span>'
          : '<span class="erb-pro-unlocked">✓ PRO</span>');

      return `
        <button type="button" data-pick-world="${w.id}" style="display:flex;align-items:center;gap:12px;width:100%;padding:10px 12px;border-radius:16px;text-align:left;cursor:pointer;background:var(--card-elev);color:var(--ink);border:1.5px solid ${isCur ? 'var(--gold)' : 'var(--erb-card-border)'};">
          <div style="width:52px;height:52px;border-radius:14px;background:${w.swatch[0]};border:1.8px solid ${w.swatch[1]};display:grid;place-items:center;flex-shrink:0;box-shadow:0 0 14px ${w.swatch[1]}44;">
            <div style="width:44px;height:44px;">${MASCOTS[w.id]}</div>
          </div>
          <div style="flex:1;min-width:0;">
            <div style="display:flex;align-items:center;gap:6px;font-weight:800;font-size:0.86rem;color:var(--ink);">
              <span>${w.name}</span>
              <span style="font-size:0.68rem;color:var(--muted);font-weight:700;">• ${w.mascot}</span>
              ${badgeHtml}
            </div>
            <div style="font-size:0.72rem;color:var(--muted);margin-top:2px;line-height:1.32;">${w.tagline}</div>
          </div>
        </button>`;
    };

    freeBox.innerHTML = FREE_IDS.map(id => renderFreeCard(THEMES[id])).join('');
    proBox.innerHTML = PRO_IDS.map(id => renderProCard(THEMES[id])).join('');

    document.querySelectorAll('[data-pick-world]').forEach(btn => {
      btn.onclick = () => {
        const id = btn.getAttribute('data-pick-world');
        const ok = applyWorld(id);
        if (ok) document.getElementById('erb-worlds-modal').style.display = 'none';
      };
    });
  }

  function openWorldsModal() {
    buildWorldsModal();
    refreshWorldsModal();
    document.getElementById('erb-worlds-modal').style.display = 'flex';
  }

  // ===== 10. INTERACTIVE DOOM MASCOT PREMIUM GATE (ALL 6 ANIMATED WORLDS) =====
  let doomStep = 0;
  let doomAnswers = { goal: '', world: 'victor' };

  function buildDoomModal() {
    if (document.getElementById('erb-doom-modal')) return;
    const modal = document.createElement('div');
    modal.id = 'erb-doom-modal';
    modal.style.cssText = 'position:fixed;inset:0;background:rgba(3,6,5,.84);backdrop-filter:blur(12px);display:none;align-items:center;justify-content:center;padding:16px;';
    modal.innerHTML = `<div class="erb-pro-card" id="erb-doom-body"></div>`;
    document.body.appendChild(modal);
    modal.addEventListener('click', (e) => { if (e.target === modal) modal.style.display = 'none'; });
  }

  function renderDoomStep() {
    const body = document.getElementById('erb-doom-body');
    if (!body) return;
    const isPro = hasPremiumAccess();

    if (doomStep === 0) {
      body.innerHTML = `
        <div class="erb-doom-stage">
          <div class="erb-doom-avatar"><div style="width:82px;height:82px;">${MASCOTS.victor}</div></div>
          <span style="font-size:0.68rem;font-weight:800;letter-spacing:0.12em;color:#4ade80;">DOOM • ERBIUM PREMIUM GUARDIAN</span>
          <div class="erb-doom-bubble">${isPro
            ? '"Welcome back, Pro member. All 6 Animated Worlds obey your command."'
            : '"You seek access to Erbium Premium. Before I lift the seal, tell me — what brings you here?"'}</div>
        </div>
        <div class="erb-doom-opts">
          <button type="button" class="erb-doom-opt" data-q1="splits">⚡ Splitting trips, dinners &amp; squad bills effortlessly</button>
          <button type="button" class="erb-doom-opt" data-q1="budgets">📊 Mastering monthly budgets &amp; savings goals</button>
          <button type="button" class="erb-doom-opt" data-q1="worlds">👑 Unlocking all 6 Animated Worlds &amp; interactive mascots</button>
        </div>
        <button type="button" id="erb-doom-cancel" class="erb-btn-pro ghost" style="width:100%;padding:10px;">Close</button>
      `;
      body.querySelectorAll('[data-q1]').forEach(b => {
        b.onclick = () => { doomAnswers.goal = b.dataset.q1; doomStep = 1; renderDoomStep(); };
      });
      body.querySelector('#erb-doom-cancel').onclick = () => { document.getElementById('erb-doom-modal').style.display = 'none'; };
    } else if (doomStep === 1) {
      body.innerHTML = `
        <div class="erb-doom-stage">
          <div class="erb-doom-avatar"><div style="width:82px;height:82px;">${MASCOTS.victor}</div></div>
          <span style="font-size:0.68rem;font-weight:800;letter-spacing:0.12em;color:#4ade80;">STEP 2 OF 2 • CHOOSE YOUR ANIMATED WORLD</span>
          <div class="erb-doom-bubble">"Which Animated Premium World will you enter first?"</div>
        </div>
        <div class="erb-doom-opts">
          <button type="button" class="erb-doom-opt ${doomAnswers.world === 'obsidian' ? 'is-picked' : ''}" data-q2="obsidian">🟣 Obsidian — Vibranium Purple &amp; Panther Mascot</button>
          <button type="button" class="erb-doom-opt ${doomAnswers.world === 'volt' ? 'is-picked' : ''}" data-q2="volt">⚡ Volt — Speedster Lightning &amp; Blitz Mascot</button>
          <button type="button" class="erb-doom-opt ${doomAnswers.world === 'frost' ? 'is-picked' : ''}" data-q2="frost">❄️ Frost — Falling Snow Glass &amp; Cryo Mascot</button>
          <button type="button" class="erb-doom-opt ${doomAnswers.world === 'raghav' ? 'is-picked' : ''}" data-q2="raghav">🔥 Raghav — Sunset Temple Gold &amp; Jatayu Mascot</button>
          <button type="button" class="erb-doom-opt ${doomAnswers.world === 'victor' ? 'is-picked' : ''}" data-q2="victor">🛡️ Victor — Gothic Emerald &amp; Doom Mascot</button>
          <button type="button" class="erb-doom-opt ${doomAnswers.world === 'multiverse' ? 'is-picked' : ''}" data-q2="multiverse">🌌 Multiverse — Glowing Branches &amp; Groot Mascot</button>
        </div>
        <button type="button" id="erb-doom-back" class="erb-btn-pro ghost" style="width:100%;padding:10px;">Back</button>
      `;
      body.querySelectorAll('[data-q2]').forEach(b => {
        b.onclick = () => { doomAnswers.world = b.dataset.q2; doomStep = 2; renderDoomStep(); };
      });
      body.querySelector('#erb-doom-back').onclick = () => { doomStep = 0; renderDoomStep(); };
    } else {
      const target = THEMES[doomAnswers.world] || THEMES.victor;
      body.innerHTML = `
        <div class="erb-doom-stage">
          <div class="erb-doom-avatar"><div style="width:82px;height:82px;">${MASCOTS[target.id]}</div></div>
          <span style="font-size:0.68rem;font-weight:800;letter-spacing:0.12em;color:#fbbf24;">${isPro ? 'PRO VERIFIED • READY TO ENTER' : 'ERBIUM PREMIUM • SEAL READY'}</span>
          <div class="erb-doom-bubble">${isPro
            ? `"Your Pro badge is confirmed. Tap below to activate <b>${target.name}</b> immediately."`
            : `"Review the privileges and conditions before unlocking <b>${target.name}</b>."`}</div>
        </div>
        <div class="erb-doom-perks">
          <div>✦ <b>6 Live Animated Worlds:</b> Obsidian, Volt, Frost, Raghav, Victor &amp; Multiverse</div>
          <div>✦ <b>6 Interactive Mascots:</b> Panther, Blitz, Cryo, Jatayu, Doom &amp; Groot</div>
          <div>✦ <b>Pro Exclusive Polish:</b> Animated shimmer frames, particle backdrops &amp; early drops</div>
        </div>
        <div class="erb-doom-terms">
          <b>Conditions:</b> Premium unlocks all 6 Animated Worlds and interactive mascots on your signed-in Erbium Pro account. You can switch back to any of the 6 Free static colour themes anytime without losing expense data.
        </div>
        <div style="display:grid;gap:8px;">
          <button type="button" id="erb-doom-unlock" class="erb-btn-pro primary" style="width:100%;padding:13px;background:#22c55e!important;color:#04120a!important;">
            ${isPro ? `Activate ${target.name} World Now` : `Unlock Premium & Enter ${target.name}`}
          </button>
          ${!isPro ? `<button type="button" id="erb-doom-preview" class="erb-btn-pro ghost" style="width:100%;padding:10px;">Preview ${target.name} for 15 Seconds</button>` : ''}
          <button type="button" id="erb-doom-close" class="erb-btn-pro ghost" style="width:100%;padding:9px;opacity:0.8;">Close</button>
        </div>
      `;

      body.querySelector('#erb-doom-unlock').onclick = () => {
        document.getElementById('erb-doom-modal').style.display = 'none';
        if (hasPremiumAccess()) {
          applyWorld(target.id);
          return;
        }
        const legacyProBtn = document.querySelector('#premium-btn, #upgrade-btn, #buy-premium-btn, [data-action="upgrade"], .premium-cta');
        if (typeof window.openPremiumModal === 'function') {
          window.openPremiumModal();
        } else if (legacyProBtn) {
          legacyProBtn.click();
        } else {
          showToastMsg('Tap the ★ Pro button in the top bar to activate Premium.');
        }
      };

      const prevBtn = body.querySelector('#erb-doom-preview');
      if (prevBtn) {
        prevBtn.onclick = () => {
          const prev = activeTheme;
          document.getElementById('erb-doom-modal').style.display = 'none';
          applyWorld(target.id, { preview: true, silent: true });
          showToastMsg(`Previewing ${target.name} World for 15s...`);
          setTimeout(() => {
            if (!hasPremiumAccess() && activeTheme === target.id) {
              applyWorld(prev, { silent: true });
              showToastMsg('Preview ended. Unlock Premium to keep it!');
            }
          }, 15000);
        };
      }

      body.querySelector('#erb-doom-close').onclick = () => { document.getElementById('erb-doom-modal').style.display = 'none'; };
    }
  }

  function openDoomPremiumGate(preferredWorld = 'victor') {
    buildDoomModal();
    doomStep = hasPremiumAccess() ? 1 : 0;
    doomAnswers.world = THEMES[preferredWorld]?.tier === 'premium' ? preferredWorld : 'victor';
    renderDoomStep();
    document.getElementById('erb-doom-modal').style.display = 'flex';
  }

  // ===== 11. HELP & BUG REPORT CENTER =====
  let selectedIssueType = 'UI Glitch';

  function buildHelpModal() {
    if (document.getElementById('erb-help-modal')) return;
    const modal = document.createElement('div');
    modal.id = 'erb-help-modal';
    modal.style.cssText = 'position:fixed;inset:0;background:rgba(4,4,8,.78);backdrop-filter:blur(12px);display:none;align-items:center;justify-content:center;padding:16px;';
    modal.innerHTML = `
      <div class="erb-help-card">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;">
          <div>
            <h3 style="margin:0;font-size:1.05rem;">Help &amp; Report a Bug</h3>
            <p style="margin:2px 0 0;font-size:0.75rem;color:var(--muted);">Spot a glitch or have an idea? Send it straight to the Erbium team.</p>
          </div>
          <button type="button" id="erb-hp-close" class="erb-btn-pro ghost" style="padding:6px 11px;font-size:0.78rem;">Close</button>
        </div>

        <div class="erb-help-chips">
          ${['UI Glitch', 'Bill Split Error', 'Login / Sync', 'Theme / Mascot', 'Feature Idea'].map((lbl, i) =>
            `<button type="button" class="erb-help-chip ${i === 0 ? 'is-active' : ''}" data-chip="${lbl}">${lbl}</button>`
          ).join('')}
        </div>

        <input type="text" id="erb-hp-title" placeholder="Short summary (e.g. Button overlaps on mobile)" maxlength="100" />
        <textarea id="erb-hp-desc" rows="4" placeholder="Tell us what happened and which screen you were on..."></textarea>

        <div class="erb-help-meta" id="erb-hp-meta"></div>

        <button type="button" id="erb-hp-submit" class="erb-btn-pro primary" style="width:100%;padding:13px;">Submit Report</button>
      </div>
    `;
    document.body.appendChild(modal);

    modal.addEventListener('click', (e) => { if (e.target === modal) modal.style.display = 'none'; });
    modal.querySelector('#erb-hp-close').onclick = () => { modal.style.display = 'none'; };

    modal.querySelectorAll('.erb-help-chip').forEach(ch => {
      ch.onclick = () => {
        modal.querySelectorAll('.erb-help-chip').forEach(x => x.classList.remove('is-active'));
        ch.classList.add('is-active');
        selectedIssueType = ch.dataset.chip;
      };
    });

    modal.querySelector('#erb-hp-submit').onclick = async () => {
      const title = document.getElementById('erb-hp-title').value.trim();
      const desc = document.getElementById('erb-hp-desc').value.trim();
      if (!desc) { showToastMsg('Please describe the issue before submitting.'); return; }

      const btn = modal.querySelector('#erb-hp-submit');
      btn.disabled = true;
      btn.textContent = 'Sending...';

      const payload = {
        category: selectedIssueType,
        title: title || selectedIssueType,
        description: desc,
        themeWorld: activeTheme,
        isPro: hasPremiumAccess(),
        viewport: `${window.innerWidth}x${window.innerHeight}`,
        standalonePWA: window.matchMedia('(display-mode: standalone)').matches,
        createdAt: new Date().toISOString()
      };

      let savedRemote = false;
      try {
        if (window.firebase && typeof window.firebase.firestore === 'function') {
          await window.firebase.firestore().collection('bugReports').add(payload);
          savedRemote = true;
        }
      } catch (_) {}

      try {
        const list = JSON.parse(localStorage.getItem(BUG_LOCAL_KEY) || '[]');
        list.unshift(payload);
        localStorage.setItem(BUG_LOCAL_KEY, JSON.stringify(list.slice(0, 20)));
      } catch (_) {}

      btn.disabled = false;
      btn.textContent = 'Submit Report';
      document.getElementById('erb-hp-title').value = '';
      document.getElementById('erb-hp-desc').value = '';
      modal.style.display = 'none';
      showToastMsg(savedRemote ? 'Report sent to the Erbium team. Thank you!' : 'Report saved! Thank you for the feedback.');
    };
  }

  function openHelpModal() {
    buildHelpModal();
    const meta = document.getElementById('erb-hp-meta');
    if (meta) {
      meta.textContent = `Auto-attached: Theme=${THEMES[activeTheme].name} • Pro=${hasPremiumAccess() ? 'Yes' : 'No'} • Screen=${window.innerWidth}x${window.innerHeight}`;
    }
    document.getElementById('erb-help-modal').style.display = 'flex';
  }

  // ===== 12. BOOTSTRAP + LEGACY THEME GUARD =====
  function boot() {
    initCanvas();
    // If a non-Pro user somehow had a Pro theme saved from v3, safely fall back to Crimson Chrome after auth settles
    applyWorld(activeTheme, { silent: true, preview: true });
    injectLoginCard();
    injectMascotStrip();
    injectBottomNav();
    buildWorldsModal();

    const attrObs = new MutationObserver(() => {
      if (applyingInternal) return;
      const cur = document.documentElement.getAttribute('data-theme');
      if (cur && !THEMES[cur]) {
        applyWorld(activeTheme, { silent: true, preview: true });
      }
    });
    attrObs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

    let domTimer = null;
    const domObs = new MutationObserver(() => {
      clearTimeout(domTimer);
      domTimer = setTimeout(() => {
        injectLoginCard();
        injectMascotStrip();
        refreshWorldsModal();
      }, 220);
    });
    domObs.observe(document.body, { childList: true, subtree: true });

    // Check 3.5s after boot: if user is NOT Pro and is on a Premium World, switch to Free default
    setTimeout(() => {
      if (THEMES[activeTheme]?.tier === 'premium' && !hasPremiumAccess()) {
        applyWorld('crimson-chrome', { silent: true });
      }
    }, 3500);
  }

  window.ErbiumWorlds = {
    applyWorld,
    openWorldsModal,
    openDoomPremiumGate,
    openHelpModal,
    hasPremiumAccess,
    THEMES
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
