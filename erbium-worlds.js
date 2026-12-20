/* ==========================================================================
   ERBIUM — PRO THEME WORLDS, MASCOTS, NAV, DOOM PREMIUM GATE & HELP CENTER
   File: erbium-worlds.js
   ========================================================================== */
(function () {
  'use strict';

  const STORAGE_KEY = 'erbium_world_theme';
  const BUG_LOCAL_KEY = 'erbium_local_bug_reports';

  // ===== 1. ALL 6 THEME WORLDS CONFIG =====
  const WORLDS = {
    obsidian: {
      id: 'obsidian',
      name: 'Obsidian',
      tier: 'free',
      mascot: 'Panther',
      badge: 'FREE • FLAGSHIP',
      tagline: 'Vibranium dark matte with kinetic violet energy.',
      greeting: 'Balance sharp, expenses sharper. Ready to split?',
      swatch: ['#07060b', '#a855f7', '#d946ef']
    },
    volt: {
      id: 'volt',
      name: 'Volt',
      tier: 'free',
      mascot: 'Blitz',
      badge: 'FREE • SPEED',
      tagline: 'Crimson carbon & high-voltage lightning trails.',
      greeting: 'Log it in two seconds flat. Zero friction.',
      swatch: ['#110407', '#ef233c', '#ffb703']
    },
    frost: {
      id: 'frost',
      name: 'Frost',
      tier: 'free',
      mascot: 'Cryo',
      badge: 'FREE • LIGHT',
      tagline: 'Crisp glacier glass & gently drifting snow.',
      greeting: 'Stay cool and keep your monthly budget crystal clear.',
      swatch: ['#eaf6ff', '#0284c7', '#38bdf8']
    },
    raghav: {
      id: 'raghav',
      name: 'Raghav',
      tier: 'premium',
      mascot: 'Jatayu',
      badge: 'PREMIUM • EPIC',
      tagline: 'Sunset crimson, temple gold & sunlit embers.',
      greeting: 'Guard every rupee with honour. Your ledger stands ready.',
      swatch: ['#130906', '#f59e0b', '#dc2626']
    },
    victor: {
      id: 'victor',
      name: 'Victor',
      tier: 'premium',
      mascot: 'Doom',
      badge: 'PREMIUM • SOVEREIGN',
      tagline: 'Gothic emerald glow, forged iron & storm mist.',
      greeting: 'Order demands precision. Command your finances.',
      swatch: ['#060a08', '#22c55e', '#d97706']
    },
    multiverse: {
      id: 'multiverse',
      name: 'Multiverse',
      tier: 'premium',
      mascot: 'Groot',
      badge: 'PREMIUM • CYBER',
      tagline: 'Radiating emerald energy branches & neon glitches.',
      greeting: 'Across every timeline, nobody forgets who paid.',
      swatch: ['#030d0e', '#00ff88', '#ff2e63']
    }
  };

  // ===== 2. ORIGINAL STYLISED SVG MASCOTS =====
  const MASCOTS = {
    obsidian: `
      <svg viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg" aria-label="Panther Mascot">
        <defs>
          <linearGradient id="pG" x1="12" y1="8" x2="68" y2="72" gradientUnits="userSpaceOnUse">
            <stop stop-color="#2e1065"/><stop offset="1" stop-color="#090710"/>
          </linearGradient>
        </defs>
        <path d="M18 14L30 24H50L62 14L66 36L57 62L40 72L23 62L14 36L18 14Z" fill="url(#pG)" stroke="#a855f7" stroke-width="2.5" stroke-linejoin="round"/>
        <path d="M22 33L35 39L25 44L22 33Z" fill="#d946ef"/>
        <path d="M58 33L45 39L55 44L58 33Z" fill="#d946ef"/>
        <path d="M40 24V56M28 52L40 60L52 52M21 26L30 31M59 26L50 31" stroke="#c084fc" stroke-width="2" stroke-linecap="round" opacity="0.8"/>
        <path d="M35 50L40 54L45 50" stroke="#f5f3ff" stroke-width="2.2" stroke-linecap="round"/>
      </svg>`,
    volt: `
      <svg viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg" aria-label="Blitz Mascot">
        <circle cx="40" cy="40" r="29" fill="#22070d" stroke="#ef233c" stroke-width="2.5"/>
        <path d="M10 30L22 25L18 37L10 30Z" fill="#ffb703"/>
        <path d="M70 30L58 25L62 37L70 30Z" fill="#ffb703"/>
        <path d="M21 36C27 32 53 32 59 36L54 47C46 44 34 44 26 47L21 36Z" fill="#ef233c" stroke="#ffb703" stroke-width="2"/>
        <path d="M43 17L32 40H42L36 62L51 36H41L43 17Z" fill="#ffb703" stroke="#fff5f5" stroke-width="1.4" stroke-linejoin="round"/>
      </svg>`,
    frost: `
      <svg viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg" aria-label="Cryo Mascot">
        <polygon points="40,8 54,20 68,28 62,48 54,66 40,72 26,66 18,48 12,28 26,20" fill="#e0f2fe" stroke="#0284c7" stroke-width="2.5" stroke-linejoin="round"/>
        <polygon points="40,14 48,24 40,30 32,24" fill="#38bdf8"/>
        <circle cx="30" cy="42" r="4.5" fill="#0c192c"/>
        <circle cx="50" cy="42" r="4.5" fill="#0c192c"/>
        <circle cx="31.5" cy="40.5" r="1.5" fill="#ffffff"/>
        <circle cx="51.5" cy="40.5" r="1.5" fill="#ffffff"/>
        <path d="M33 54C36 58 44 58 47 54" stroke="#0284c7" stroke-width="2.8" stroke-linecap="round"/>
        <path d="M18 36H24M56 36H62" stroke="#38bdf8" stroke-width="2.2" stroke-linecap="round"/>
      </svg>`,
    raghav: `
      <svg viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg" aria-label="Jatayu Mascot">
        <path d="M8 34C18 18 30 16 40 24C50 16 62 18 72 34C61 36 55 44 52 56L40 69L28 56C25 44 19 36 8 34Z" fill="#2a1108" stroke="#f59e0b" stroke-width="2.5" stroke-linejoin="round"/>
        <path d="M15 33L29 38M65 33L51 38M22 44L32 47M58 44L48 47" stroke="#dc2626" stroke-width="2.2" stroke-linecap="round"/>
        <path d="M32 22L40 12L48 22" stroke="#fde68a" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M29 34L36 37L31 40Z" fill="#fde68a"/>
        <path d="M51 34L44 37L49 40Z" fill="#fde68a"/>
        <path d="M35 44L40 57L45 44L40 48L35 44Z" fill="#f59e0b" stroke="#fde68a" stroke-width="1.3"/>
      </svg>`,
    victor: `
      <svg viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg" aria-label="Doom Mascot">
        <path d="M40 8C20 12 12 28 14 54L24 70H56L66 54C68 28 60 12 40 8Z" fill="#0d2818" stroke="#22c55e" stroke-width="2.5" stroke-linejoin="round"/>
        <path d="M26 24H54L56 48L46 61H34L24 48L26 24Z" fill="#27302d" stroke="#a1a8b0" stroke-width="2.2" stroke-linejoin="round"/>
        <path d="M28 34L37 36L35 40L28 38Z" fill="#4ade80"/>
        <path d="M52 34L43 36L45 40L52 38Z" fill="#4ade80"/>
        <path d="M33 49H47M35 54H45M40 24V33" stroke="#9ca3af" stroke-width="2" stroke-linecap="round"/>
      </svg>`,
    multiverse: `
      <svg viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg" aria-label="Groot Mascot">
        <path d="M24 22L20 10L30 18L36 9L42 18L50 10L56 22L60 36L55 62L40 70L25 62L20 36L24 22Z" fill="#082421" stroke="#00ff88" stroke-width="2.5" stroke-linejoin="round"/>
        <path d="M27 25V58M53 25V58M40 18V32" stroke="#00f5d4" stroke-width="1.6" opacity="0.65" stroke-linecap="round"/>
        <circle cx="32" cy="40" r="4.5" fill="#00ff88"/>
        <circle cx="48" cy="40" r="4.5" fill="#00ff88"/>
        <circle cx="33.5" cy="38.5" r="1.4" fill="#ffffff"/>
        <circle cx="49.5" cy="38.5" r="1.4" fill="#ffffff"/>
        <path d="M34 52C37 55 43 55 46 52" stroke="#ff2e63" stroke-width="2.4" stroke-linecap="round"/>
        <path d="M56 15C62 14 66 19 62 23C58 24 55 20 56 15Z" fill="#00ff88"/>
      </svg>`
  };

  // ===== 3. STATE & PREMIUM DETECTION =====
  let activeTheme = localStorage.getItem(STORAGE_KEY) || 'obsidian';
  if (!WORLDS[activeTheme]) activeTheme = 'obsidian';

  function hasPremiumAccess() {
    try {
      if (window.isPremiumUser === true || window.ERBIUM_PREMIUM === true) return true;
      if (document.body.classList.contains('is-premium') || document.documentElement.classList.contains('is-premium')) return true;
      if (localStorage.getItem('erbium_premium') === 'true' || localStorage.getItem('erbium_pro_unlocked') === 'true') return true;
      const badge = document.querySelector('.premium-active, [data-premium-active="true"]');
      if (badge) return true;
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
      t.style.cssText = 'position:fixed;top:18px;left:50%;transform:translateX(-50%);z-index:100100;padding:10px 16px;border-radius:999px;background:var(--toast-bg,#111);color:var(--toast-text,#fff);border:1px solid var(--erb-frame-border,rgba(255,255,255,.2));font:700 0.8rem var(--font-display,sans-serif);box-shadow:0 12px 32px rgba(0,0,0,.45);transition:opacity .25s ease;';
      document.body.appendChild(t);
    }
    t.textContent = text;
    t.style.opacity = '1';
    clearTimeout(t._tm);
    t._tm = setTimeout(() => { t.style.opacity = '0'; }, 2800);
  }

  // ===== 4. APPLY THEME WORLD =====
  function applyWorld(worldId, opts = {}) {
    const world = WORLDS[worldId] || WORLDS.obsidian;
    if (world.tier === 'premium' && !hasPremiumAccess() && !opts.preview) {
      openDoomPremiumGate(world.id);
      return false;
    }
    activeTheme = world.id;
    document.documentElement.setAttribute('data-theme', world.id);
    document.body.setAttribute('data-theme', world.id);
     document.documentElement.removeAttribute('style');
    document.body.className = document.body.className.replace(/\btheme-[^\s]+/g, '').trim();
    localStorage.setItem(STORAGE_KEY, world.id);
    refreshMascotUI();
    refreshWorldsModal();
    if (!opts.silent) {
      showToastMsg(`${world.name} World active • Mascot: ${world.mascot}`);
    }
    return true;
  }

  // ===== 5. ANIMATED CANVAS BACKGROUNDS FOR ALL 6 WORLDS =====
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

    particles = Array.from({ length: 42 }, (_, i) => ({
      x: Math.random(),
      y: Math.random(),
      r: 1.5 + (i % 5) * 1.1,
      vx: (Math.random() - 0.5) * 0.0008,
      vy: 0.0004 + Math.random() * 0.0014,
      p: Math.random() * Math.PI * 2
    }));

    const draw = (ts) => {
      const t = ts * 0.001;
      const w = canvas.width, h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      if (activeTheme === 'obsidian') {
        // Kinetic vibranium purple energy pulses + drifting violet sparks
        const pulse = (Math.sin(t * 1.4) * 0.5 + 0.5);
        ctx.strokeStyle = `rgba(168, 85, 247, ${0.09 + pulse * 0.08})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(w * 0.5, h * 0.35, 110 + ((t * 48) % Math.max(w, h) * 0.55), 0, Math.PI * 2);
        ctx.stroke();

        particles.forEach((pt) => {
          pt.y -= pt.vy * 0.55;
          if (pt.y < -0.05) { pt.y = 1.05; pt.x = Math.random(); }
          ctx.fillStyle = pt.r > 3.5 ? 'rgba(217, 70, 239, 0.42)' : 'rgba(168, 85, 247, 0.36)';
          ctx.beginPath();
          ctx.arc(pt.x * w + Math.sin(t + pt.p) * 14, pt.y * h, pt.r, 0, Math.PI * 2);
          ctx.fill();
        });
      } else if (activeTheme === 'volt') {
        // High-speed crimson & golden lightning speed-streaks
        particles.forEach((pt, idx) => {
          pt.x += 0.007 + (idx % 4) * 0.003;
          if (pt.x > 1.2) { pt.x = -0.2; pt.y = Math.random(); }
          const px = pt.x * w, py = pt.y * h;
          const len = 55 + (idx % 5) * 28;
          const grad = ctx.createLinearGradient(px - len, py, px, py);
          grad.addColorStop(0, 'transparent');
          grad.addColorStop(1, idx % 2 === 0 ? 'rgba(255, 183, 3, 0.55)' : 'rgba(239, 35, 60, 0.48)');
          ctx.strokeStyle = grad;
          ctx.lineWidth = idx % 3 === 0 ? 2.2 : 1.2;
          ctx.beginPath();
          ctx.moveTo(px - len, py);
          ctx.lineTo(px - len * 0.4, py + Math.sin(t * 14 + pt.p) * 4);
          ctx.lineTo(px, py);
          ctx.stroke();
        });
      } else if (activeTheme === 'frost') {
        // Gently falling glowing snowflakes & winter crystals
        particles.forEach((pt) => {
          pt.y += pt.vy * 0.7;
          pt.x += Math.sin(t * 0.9 + pt.p) * 0.00045;
          if (pt.y > 1.05) { pt.y = -0.05; pt.x = Math.random(); }
          ctx.fillStyle = 'rgba(56, 189, 248, 0.42)';
          ctx.beginPath();
          ctx.arc(pt.x * w, pt.y * h, pt.r * 1.15, 0, Math.PI * 2);
          ctx.fill();
        });
      } else if (activeTheme === 'raghav') {
        // Warm golden forest sunrays & slow-rising temple embers
        const rayGrad = ctx.createLinearGradient(w * 0.5, 0, w * 0.5, h * 0.7);
        rayGrad.addColorStop(0, 'rgba(245, 158, 11, 0.14)');
        rayGrad.addColorStop(1, 'transparent');
        ctx.fillStyle = rayGrad;
        ctx.beginPath();
        ctx.moveTo(w * 0.32, 0); ctx.lineTo(w * 0.68, 0);
        ctx.lineTo(w * 0.88 + Math.sin(t * 0.5) * 30, h * 0.75);
        ctx.lineTo(w * 0.12 + Math.sin(t * 0.5) * 30, h * 0.75);
        ctx.closePath();
        ctx.fill();

        particles.forEach((pt, idx) => {
          pt.y -= pt.vy * 0.85;
          if (pt.y < -0.05) { pt.y = 1.05; pt.x = Math.random(); }
          ctx.fillStyle = idx % 3 === 0 ? 'rgba(253, 230, 138, 0.65)' : 'rgba(234, 88, 12, 0.52)';
          ctx.beginPath();
          ctx.arc(pt.x * w + Math.sin(t * 1.4 + pt.p) * 18, pt.y * h, pt.r, 0, Math.PI * 2);
          ctx.fill();
        });
      } else if (activeTheme === 'victor') {
        // Gothic emerald mist + sovereign stained-glass halo pulse
        const cx = w * 0.5, cy = h * 0.18;
        ctx.strokeStyle = 'rgba(34, 197, 94, 0.12)';
        ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.arc(cx, cy, 135 + Math.sin(t) * 6, 0, Math.PI * 2); ctx.stroke();
        particles.forEach((pt, idx) => {
          pt.x += Math.cos(t * 0.4 + pt.p) * 0.00035;
          pt.y -= pt.vy * 0.35;
          if (pt.y < -0.1) { pt.y = 1.1; pt.x = Math.random(); }
          ctx.fillStyle = idx % 4 === 0 ? 'rgba(217, 119, 6, 0.16)' : 'rgba(34, 197, 94, 0.22)';
          ctx.beginPath();
          ctx.arc(pt.x * w, pt.y * h, pt.r * 3.5, 0, Math.PI * 2);
          ctx.fill();
        });
      } else if (activeTheme === 'multiverse') {
        // Radiating emerald multiverse branches from centre + occasional glitch line
        const cx = w * 0.5, cy = h * 0.36;
        for (let i = 0; i < 16; i++) {
          const ang = (i / 16) * Math.PI * 2 + Math.sin(t * 0.45 + i) * 0.06;
          const dist = Math.max(w, h) * 0.68;
          ctx.strokeStyle = i % 5 === 0 ? 'rgba(0, 245, 212, 0.16)' : 'rgba(0, 255, 136, 0.14)';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.quadraticCurveTo(
            cx + Math.cos(ang + 0.15) * dist * 0.45,
            cy + Math.sin(ang + 0.15) * dist * 0.45,
            cx + Math.cos(ang) * dist,
            cy + Math.sin(ang) * dist
          );
          ctx.stroke();
        }
        if (Math.sin(t * 5.2) > 0.96) {
          ctx.fillStyle = 'rgba(255, 46, 99, 0.16)';
          ctx.fillRect(0, Math.random() * h, w, 3);
        }
      }

      rafId = requestAnimationFrame(draw);
    };
    rafId = requestAnimationFrame(draw);
  }

  // ===== 6. FAMPAY-STYLE ANIMATED LOGIN VIRTUAL CARD =====
  function injectLoginCard() {
    const authHost = document.querySelector('#auth-screen, #login-screen, #auth-view, .auth-card, .login-box, #auth-box');
    if (!authHost || document.getElementById('erb-login-stage')) return;

    const w = WORLDS[activeTheme];
    const stage = document.createElement('div');
    stage.id = 'erb-login-stage';
    stage.className = 'erb-login-stage';
    stage.innerHTML = `
      <div class="erb-virtual-card" id="erb-vc">
        <div class="erb-vc-top">
          <span class="erb-vc-brand">ERBIUM</span>
          <span class="erb-vc-badge" id="erb-vc-badge">${w.name} • ${w.mascot}</span>
        </div>
        <div class="erb-vc-mid">
          <div class="erb-vc-copy">
            <b>Money, minus the drama.</b>
            <small>Split bills, track spend &amp; settle fast.</small>
          </div>
          <div class="erb-vc-mascot" id="erb-vc-mascot">${MASCOTS[activeTheme]}</div>
        </div>
        <div class="erb-vc-foot">
          <span>INSTANT SPLIT</span>
          <span>6 THEME WORLDS</span>
        </div>
      </div>
    `;
    authHost.prepend(stage);
  }

  // ===== 7. DASHBOARD MASCOT COMPANION STRIP =====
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
      <button type="button" class="erb-mascot-switch" id="erb-ms-btn">Worlds</button>
    `;
    // Insert right after header if present, otherwise top of #app
    const topBar = appHost.querySelector('header, .topbar, .app-header');
    if (topBar && topBar.parentNode === appHost) {
      topBar.insertAdjacentElement('afterend', strip);
    } else {
      appHost.prepend(strip);
    }
    strip.querySelector('#erb-ms-btn').addEventListener('click', openWorldsModal);
    refreshMascotUI();
  }

  function refreshMascotUI() {
    const w = WORLDS[activeTheme];
    const av = document.getElementById('erb-ms-av');
    const nm = document.getElementById('erb-ms-name');
    const pill = document.getElementById('erb-ms-pill');
    const msg = document.getElementById('erb-ms-msg');
    if (av) av.innerHTML = MASCOTS[activeTheme];
    if (nm) nm.textContent = w.mascot;
    if (pill) pill.textContent = w.name;
    if (msg) msg.textContent = w.greeting;

    const vcMascot = document.getElementById('erb-vc-mascot');
    const vcBadge = document.getElementById('erb-vc-badge');
    if (vcMascot) vcMascot.innerHTML = MASCOTS[activeTheme];
    if (vcBadge) vcBadge.textContent = `${w.name} • ${w.mascot}`;
  }

  // ===== 8. FLOATING FROSTED BOTTOM NAVIGATION BAR =====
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
        <span>Worlds</span>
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
      }

      if (act === 'home') {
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
          else showToastMsg('Open a group to add a new expense.');
        }
      } else if (act === 'premium') {
        openDoomPremiumGate('victor');
      } else if (act === 'help') {
        openHelpModal();
      }
    });
  }

  // ===== 9. THEME WORLDS PICKER MODAL (FREE + PREMIUM) =====
  function buildWorldsModal() {
    if (document.getElementById('erb-worlds-modal')) return;
    const modal = document.createElement('div');
    modal.id = 'erb-worlds-modal';
    modal.style.cssText = 'position:fixed;inset:0;z-index:100030;background:rgba(4,4,8,.74);backdrop-filter:blur(10px);display:none;align-items:center;justify-content:center;padding:16px;';
    modal.innerHTML = `
      <div class="erb-help-card" style="max-width:460px;">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">
          <div>
            <h3 style="margin:0;font-size:1.05rem;">Theme Worlds</h3>
            <p style="margin:2px 0 0;font-size:0.75rem;color:var(--muted);">Animated backdrop, tactile UI skin &amp; mascot included.</p>
          </div>
          <button type="button" id="erb-wm-close" class="erb-btn-pro ghost" style="padding:6px 11px;font-size:0.78rem;">Close</button>
        </div>
        <div class="erb-tier-head"><span>Free Worlds</span><span>3 Included</span></div>
        <div id="erb-wm-free" style="display:grid;gap:8px;"></div>
        <div class="erb-tier-head pro"><span>Premium Worlds</span><span>Unlock with Doom</span></div>
        <div id="erb-wm-pro" style="display:grid;gap:8px;"></div>
      </div>
    `;
    document.body.appendChild(modal);
    modal.addEventListener('click', (e) => { if (e.target === modal) modal.style.display = 'none'; });
    modal.querySelector('#erb-wm-close').onclick = () => { modal.style.display = 'none'; };
    refreshWorldsModal();
  }

  function refreshWorldsModal() {
    const freeBox = document.getElementById('erb-wm-free');
    const proBox = document.getElementById('erb-wm-pro');
    if (!freeBox || !proBox) return;

    const renderCard = (w) => {
      const isCur = activeTheme === w.id;
      const locked = w.tier === 'premium' && !hasPremiumAccess();
      return `
        <button type="button" data-pick-world="${w.id}" style="display:flex;align-items:center;gap:12px;width:100%;padding:10px 12px;border-radius:16px;text-align:left;cursor:pointer;background:var(--card-elev);color:var(--ink);border:1.5px solid ${isCur ? 'var(--gold)' : 'var(--erb-card-border)'};">
          <div style="width:46px;height:46px;border-radius:12px;background:${w.swatch[0]};border:1.5px solid ${w.swatch[1]};display:grid;place-items:center;flex-shrink:0;">
            <div style="width:38px;height:38px;">${MASCOTS[w.id]}</div>
          </div>
          <div style="flex:1;min-width:0;">
            <div style="display:flex;align-items:center;gap:6px;font-weight:800;font-size:0.86rem;">
              <span>${w.name}</span>
              <span style="font-size:0.66rem;color:var(--muted);font-weight:700;">• ${w.mascot}</span>
              ${locked ? '<span class="erb-pro-lock">PRO</span>' : (isCur ? '<span class="erb-world-pill" style="margin-left:auto;">Active</span>' : '')}
            </div>
            <div style="font-size:0.72rem;color:var(--muted);margin-top:2px;">${w.tagline}</div>
          </div>
        </button>`;
    };

    freeBox.innerHTML = ['obsidian', 'volt', 'frost'].map(id => renderCard(WORLDS[id])).join('');
    proBox.innerHTML = ['raghav', 'victor', 'multiverse'].map(id => renderCard(WORLDS[id])).join('');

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

  // ===== 10. INTERACTIVE DOOM MASCOT PREMIUM GATE =====
  let doomStep = 0;
  let doomAnswers = { goal: '', world: 'victor' };

  function buildDoomModal() {
    if (document.getElementById('erb-doom-modal')) return;
    const modal = document.createElement('div');
    modal.id = 'erb-doom-modal';
    modal.style.cssText = 'position:fixed;inset:0;background:rgba(3,6,5,.82);backdrop-filter:blur(12px);display:none;align-items:center;justify-content:center;padding:16px;';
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
          <div class="erb-doom-avatar"><div style="width:76px;height:76px;">${MASCOTS.victor}</div></div>
          <span style="font-size:0.68rem;font-weight:800;letter-spacing:0.12em;color:#4ade80;">DOOM • ERBIUM PREMIUM GUARDIAN</span>
          <div class="erb-doom-bubble">"You seek access to Erbium Premium. Before I lift the seal, tell me — what brings you here?"</div>
        </div>
        <div class="erb-doom-opts">
          <button type="button" class="erb-doom-opt" data-q1="splits">⚡ Splitting trips, dinners &amp; squad bills effortlessly</button>
          <button type="button" class="erb-doom-opt" data-q1="budgets">📊 Mastering monthly budgets &amp; savings goals</button>
          <button type="button" class="erb-doom-opt" data-q1="worlds">👑 Unlocking animated Premium Worlds &amp; custom mascots</button>
        </div>
        <button type="button" id="erb-doom-cancel" class="erb-btn-pro ghost" style="width:100%;padding:10px;">Maybe Later</button>
      `;
      body.querySelectorAll('[data-q1]').forEach(b => {
        b.onclick = () => { doomAnswers.goal = b.dataset.q1; doomStep = 1; renderDoomStep(); };
      });
      body.querySelector('#erb-doom-cancel').onclick = () => { document.getElementById('erb-doom-modal').style.display = 'none'; };
    } else if (doomStep === 1) {
      body.innerHTML = `
        <div class="erb-doom-stage">
          <div class="erb-doom-avatar"><div style="width:76px;height:76px;">${MASCOTS.victor}</div></div>
          <span style="font-size:0.68rem;font-weight:800;letter-spacing:0.12em;color:#4ade80;">STEP 2 OF 2 • CHOOSE YOUR REALM</span>
          <div class="erb-doom-bubble">"A wise priority. Which Premium World will you activate first?"</div>
        </div>
        <div class="erb-doom-opts">
          <button type="button" class="erb-doom-opt ${doomAnswers.world === 'victor' ? 'is-picked' : ''}" data-q2="victor">🛡️ Victor — Obsidian Emerald &amp; Doom Mascot</button>
          <button type="button" class="erb-doom-opt ${doomAnswers.world === 'raghav' ? 'is-picked' : ''}" data-q2="raghav">🔥 Raghav — Sunset Temple Gold &amp; Jatayu Mascot</button>
          <button type="button" class="erb-doom-opt ${doomAnswers.world === 'multiverse' ? 'is-picked' : ''}" data-q2="multiverse">🌌 Multiverse — Radiating Energy &amp; Groot Mascot</button>
        </div>
        <button type="button" id="erb-doom-back" class="erb-btn-pro ghost" style="width:100%;padding:10px;">Back</button>
      `;
      body.querySelectorAll('[data-q2]').forEach(b => {
        b.onclick = () => { doomAnswers.world = b.dataset.q2; doomStep = 2; renderDoomStep(); };
      });
      body.querySelector('#erb-doom-back').onclick = () => { doomStep = 0; renderDoomStep(); };
    } else {
      const target = WORLDS[doomAnswers.world] || WORLDS.victor;
      body.innerHTML = `
        <div class="erb-doom-stage">
          <div class="erb-doom-avatar"><div style="width:76px;height:76px;">${MASCOTS.victor}</div></div>
          <span style="font-size:0.68rem;font-weight:800;letter-spacing:0.12em;color:#fbbf24;">ERBIUM PREMIUM • SEAL READY</span>
          <div class="erb-doom-bubble">"Very well. Review the privileges and conditions before unlocking <b>${target.name}</b>."</div>
        </div>
        <div class="erb-doom-perks">
          <div>✦ <b>3 Animated Premium Worlds:</b> Raghav, Victor &amp; Multiverse</div>
          <div>✦ <b>Exclusive Mascots:</b> Jatayu, Doom &amp; Groot companions</div>
          <div>✦ <b>Priority Features:</b> Ad-light experience, receipt themes &amp; early drops</div>
        </div>
        <div class="erb-doom-terms">
          <b>Conditions:</b> Premium unlocks all exclusive theme worlds on your signed-in Erbium account. You can switch back to any Free World (Obsidian, Volt, Frost) anytime without losing expense data. Standard Erbium beta terms apply.
        </div>
        <div style="display:grid;gap:8px;">
          <button type="button" id="erb-doom-unlock" class="erb-btn-pro primary" style="width:100%;padding:13px;background:#22c55e!important;color:#04120a!important;">
            ${isPro ? `Activate ${target.name} World` : `Unlock Premium & Enter ${target.name}`}
          </button>
          <button type="button" id="erb-doom-preview" class="erb-btn-pro ghost" style="width:100%;padding:10px;">Preview ${target.name} for 15 Seconds</button>
          <button type="button" id="erb-doom-close" class="erb-btn-pro ghost" style="width:100%;padding:9px;opacity:0.8;">Close</button>
        </div>
      `;

      body.querySelector('#erb-doom-unlock').onclick = () => {
        document.getElementById('erb-doom-modal').style.display = 'none';
        if (hasPremiumAccess()) {
          applyWorld(target.id);
          return;
        }
        // Trigger existing Erbium Razorpay / Premium modal if present
        const legacyProBtn = document.querySelector('#premium-btn, #upgrade-btn, #buy-premium-btn, [data-action="upgrade"], .premium-cta');
        if (typeof window.openPremiumModal === 'function') {
          window.openPremiumModal();
        } else if (legacyProBtn) {
          legacyProBtn.click();
        } else {
          showToastMsg('Sign in and tap Upgrade in Profile to complete Premium activation.');
        }
      };

      body.querySelector('#erb-doom-preview').onclick = () => {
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

      body.querySelector('#erb-doom-close').onclick = () => { document.getElementById('erb-doom-modal').style.display = 'none'; };
    }
  }

  function openDoomPremiumGate(preferredWorld = 'victor') {
    buildDoomModal();
    doomStep = 0;
    doomAnswers.world = WORLDS[preferredWorld]?.tier === 'premium' ? preferredWorld : 'victor';
    renderDoomStep();
    document.getElementById('erb-doom-modal').style.display = 'flex';
  }

  // ===== 11. HELP & BUG REPORT CENTER =====
  let selectedIssueType = 'UI Glitch';

  function buildHelpModal() {
    if (document.getElementById('erb-help-modal')) return;
    const modal = document.createElement('div');
    modal.id = 'erb-help-modal';
    modal.style.cssText = 'position:fixed;inset:0;background:rgba(4,4,8,.76);backdrop-filter:blur(10px);display:none;align-items:center;justify-content:center;padding:16px;';
    modal.innerHTML = `
      <div class="erb-help-card">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;">
          <div>
            <h3 style="margin:0;font-size:1.05rem;">Help &amp; Report a Bug</h3>
            <p style="margin:2px 0 0;font-size:0.75rem;color:var(--muted);">Spot a glitch or have an idea? Send it straight to the Erbium team.</p>
          </div>
          <button type="button" id="erb-hp-close" class="erb-btn-pro ghost" style="padding:6px 11px;font-size:0.78rem;">Close</button>
        </div>

        <div class="erb-help-chips" id="erb-hp-chips">
          ${['UI Glitch', 'Bill Split Error', 'Login / Sync', 'Theme / Mascot', 'Feature Idea'].map((lbl, i) =>
            `<button type="button" class="erb-help-chip ${i === 0 ? 'is-active' : ''}" data-chip="${lbl}">${lbl}</button>`
          ).join('')}
        </div>

        <input type="text" id="erb-hp-title" placeholder="Short summary (e.g. Button overlaps on small screen)" maxlength="100" />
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

      // Always keep a local backup so zero reports are lost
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
      meta.textContent = `Auto-attached: World=${WORLDS[activeTheme].name} • Screen=${window.innerWidth}x${window.innerHeight} • Mode=${window.matchMedia('(display-mode: standalone)').matches ? 'PWA' : 'Web'}`;
    }
    document.getElementById('erb-help-modal').style.display = 'flex';
  }

  // ===== 12. BOOTSTRAP =====
  function boot() {
    document.documentElement.setAttribute('data-theme', activeTheme);
    document.body.setAttribute('data-theme', activeTheme);
    initCanvas();
    injectLoginCard();
    injectMascotStrip();
    injectBottomNav();
    buildWorldsModal();

    // Watch for dynamic login/dashboard view changes
    const obs = new MutationObserver(() => {
      injectLoginCard();
      injectMascotStrip();
    });
    obs.observe(document.body, { childList: true, subtree: true });
  }

  // Expose clean global API
  window.ErbiumWorlds = {
    applyWorld,
    openWorldsModal,
    openDoomPremiumGate,
    openHelpModal,
    WORLDS
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
