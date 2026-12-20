// premium-ui.js
(() => {
  const API_BASE = "https://erbiumapi.erbium-97.workers.dev";

  const state = { me: null, loadedUid: null };
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
  const isMobile = () => /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

  function getCurrentFirebaseUser() {
    return window.erbiumAuth?.currentUser || window.firebase?.auth?.().currentUser || null;
  }

  async function getAuthToken() {
    const user = getCurrentFirebaseUser();
    return user ? await user.getIdToken() : '';
  }

  async function api(path, opts = {}) {
    const token = await getAuthToken();
    if (!token) throw Object.assign(new Error('Pehle login karo'), { status: 401 });

    const res = await fetch(`${API_BASE}/api/premium${path}`, {
      method: opts.method || 'GET',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: opts.body ? JSON.stringify(opts.body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    if (res.status === 402 && data.upgrade) {
      openUpgradeModal(data.error);
      throw Object.assign(new Error(data.error || 'Upgrade required'), { status: 402, data });
    }
    if (!res.ok) throw Object.assign(new Error(data.error || 'Request failed'), { status: res.status, data });
    return data;
  }

  function toast(msg, type = '') {
    const el = document.createElement('div');
    el.className = `ex-toast ${type ? 'ex-' + type : ''}`;
    el.textContent = msg;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 3500);
  }

  function showModal(html) {
    closeModal();
    const ov = document.createElement('div');
    ov.className = 'ex-overlay';
    ov.innerHTML = `<div class="ex-modal"><button class="ex-close" aria-label="Close">&times;</button>${html}</div>`;
    ov.addEventListener('click', (e) => {
      if (e.target === ov || e.target.classList.contains('ex-close')) closeModal();
    });
    document.body.appendChild(ov);
    return ov.querySelector('.ex-modal');
  }
  function closeModal() { document.querySelector('.ex-overlay')?.remove(); }

  /* 1. Sync user status, theme, notifications & Dock Buttons */
  async function init() {
    const user = getCurrentFirebaseUser();
    if (!user || state.loadedUid === user.uid) return;
    try {
      state.me = await api('/me');
      state.loadedUid = user.uid;
      if (state.me.theme && state.me.theme !== 'default') {
        document.documentElement.setAttribute('data-theme', state.me.theme);
      }

      const dock = document.getElementById('switcher-dock');
      if (dock) {
        if (!document.getElementById('ex-pro-btn')) {
          const proBtn = document.createElement('button');
          proBtn.id = 'ex-pro-btn';
          proBtn.className = 'picker-btn icon-only';
          proBtn.title = state.me?.premium ? 'Erbium PRO Hub' : 'Upgrade to PRO';
          proBtn.textContent = '✨';
          proBtn.onclick = () => openProHub();
          dock.prepend(proBtn);
        }

        if (state.me?.isAdmin && !document.getElementById('ex-admin-btn')) {
          const btn = document.createElement('button');
          btn.id = 'ex-admin-btn';
          btn.className = 'picker-btn icon-only';
          btn.title = 'Admin Panel';
          btn.textContent = '🛡️';
          btn.onclick = () => openAdminPayments();
          dock.prepend(btn);
        }
      }

      const notifs = await api('/notifications');
      if (notifs.unread > 0) toast(`${notifs.unread} naye notification hain`);
    } catch (e) {
      console.warn('ErbiumPremium init:', e.message);
    }
  }

  /* 2. PRO Hub (All 6 Exclusive Features in One Place) */
  function openProHub() {
    const isPro = !!state.me?.premium;
    const until = state.me?.premiumUntil
      ? new Date(state.me.premiumUntil).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
      : (state.me?.isAdmin ? 'Admin Lifetime' : null);

    const modal = showModal(`
      <h2>Erbium Exclusive <span class="ex-badge">${isPro ? 'ACTIVE' : 'PRO'}</span></h2>
      <p class="ex-muted" style="margin-bottom:12px;">
        ${isPro
          ? `Pro Active (${esc(until || 'Unlimited')}) · Boosts left: <b>${state.me?.boostsLeft ?? 0}</b>`
          : 'Pro unlock karke saare exclusive tools use karo.'}
      </p>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:12px;">
        <button class="ex-btn" data-hub="scan">📸 AI Bill Scanner</button>
        <button class="ex-btn" data-hub="themes">🎨 Pro Themes</button>
        <button class="ex-btn" data-hub="guard">🛡️ Spending Guard</button>
        <button class="ex-btn" data-hub="reminders">⏰ Reminders</button>
        <button class="ex-btn" data-hub="boost">🚀 Squad Boost</button>
        <button class="ex-btn" data-hub="wrapped">📊 Wrapped</button>
      </div>
      ${!isPro ? `<button id="ex-hub-upgrade" class="ex-btn ex-primary" style="width:100%;">Upgrade to PRO (₹49/mo)</button>` : ''}
    `);

    modal.querySelector('[data-hub="scan"]').onclick = () => openBillScanner();
    modal.querySelector('[data-hub="themes"]').onclick = () => openThemePicker();
    modal.querySelector('[data-hub="guard"]').onclick = () => openSpendingGuard();
    modal.querySelector('[data-hub="reminders"]').onclick = () => openReminders();
    modal.querySelector('[data-hub="boost"]').onclick = () => openSquadBoost();
    modal.querySelector('[data-hub="wrapped"]').onclick = () => openWrapped();
    const upg = modal.querySelector('#ex-hub-upgrade');
    if (upg) upg.onclick = () => openUpgradeModal();
  }

  /* 2A. AI Bill Scanner */
  function openBillScanner() {
    const modal = showModal(`
      <h2>📸 AI Bill Scanner</h2>
      <p class="ex-muted">Bill ya receipt ki photo upload karo (JPG/PNG/WebP, max 1.5MB).</p>
      <input id="ex-scan-file" type="file" accept="image/jpeg,image/png,image/webp" class="ex-input" style="margin-bottom:10px;">
      <button id="ex-scan-go" class="ex-btn ex-primary" style="width:100%;">Scan Bill</button>
      <div id="ex-scan-res" style="margin-top:12px;"></div>
    `);

    const btn = modal.querySelector('#ex-scan-go');
    const out = modal.querySelector('#ex-scan-res');
    btn.onclick = () => {
      const file = modal.querySelector('#ex-scan-file').files?.[0];
      if (!file) return toast('Pehle bill ki photo choose karo', 'error');
      if (file.size > 1500000) return toast('Photo 1.5MB se chhoti honi chahiye', 'error');

      btn.disabled = true;
      btn.textContent = 'Scanning…';
      const reader = new FileReader();
      reader.onload = async () => {
        try {
          const base64 = String(reader.result).split(',')[1];
          const res = await api('/scan', {
            method: 'POST',
            body: { image: base64, mediaType: file.type },
          });
          out.innerHTML = `
            <div class="ex-card">
              <div><b>Merchant:</b> ${esc(res.merchant || 'Unknown')}</div>
              <div><b>Date:</b> ${esc(res.date || '—')} | <b>Total:</b> ₹${res.total}</div>
              ${res.items?.length ? `<ul style="margin:8px 0 0;padding-left:18px;font-size:0.84rem;">${res.items.map((i) => `<li>${esc(i.name)} ×${i.qty} — ₹${i.price}</li>`).join('')}</ul>` : '<p class="ex-muted">Items detect nahi hue.</p>'}
            </div>
          `;
        } catch (e) {
          if (e.status !== 402) toast(e.message, 'error');
        } finally {
          btn.disabled = false;
          btn.textContent = 'Scan Bill';
        }
      };
      reader.readAsDataURL(file);
    };
  }

  /* 2B. Personal Spending Guard */
  async function openSpendingGuard() {
    try {
      const { limits } = await api('/limits');
      const modal = showModal(`
        <h2>🛡️ Spending Guard</h2>
        <div class="ex-card" style="margin-bottom:12px;">
          <input id="ex-lim-cat" class="ex-input" placeholder="Category (e.g. food, travel, fun)" style="margin-bottom:8px;">
          <input id="ex-lim-amt" class="ex-input" type="number" placeholder="Monthly limit in ₹ (0 = remove)" style="margin-bottom:8px;">
          <button id="ex-lim-save" class="ex-btn ex-primary" style="width:100%;">Save Limit</button>
        </div>
        <div id="ex-lim-list">
          ${limits.length
            ? limits.map((l) => `<div class="ex-card"><b>${esc(l.category)}</b>: ₹${l.spent} / ₹${l.limit} (${l.percent}% · ${esc(l.level)})</div>`).join('')
            : '<p class="ex-muted">Abhi koi limit set nahi hai.</p>'}
        </div>
      `);
      modal.querySelector('#ex-lim-save').onclick = async () => {
        const category = modal.querySelector('#ex-lim-cat').value.trim().toLowerCase();
        const limit = Number(modal.querySelector('#ex-lim-amt').value);
        if (!category) return toast('Category daalo', 'error');
        try {
          await api('/limits', { method: 'PUT', body: { category, limit } });
          toast('Limit save ho gayi ✅');
          openSpendingGuard();
        } catch (e) { if (e.status !== 402) toast(e.message, 'error'); }
      };
    } catch (e) { if (e.status !== 402) toast(e.message, 'error'); }
  }

  /* 2C. Reminder Cards */
  async function openReminders() {
    try {
      const { reminders } = await api('/reminders');
      const modal = showModal(`
        <h2>⏰ Reminders</h2>
        <div class="ex-card" style="margin-bottom:12px;">
          <input id="ex-rem-txt" class="ex-input" placeholder="e.g. Pay rent / Settle trip bill" style="margin-bottom:8px;">
          <input id="ex-rem-due" class="ex-input" type="datetime-local" style="margin-bottom:8px;">
          <button id="ex-rem-add" class="ex-btn ex-primary" style="width:100%;">Add Reminder</button>
        </div>
        <div id="ex-rem-list">
          ${reminders.length ? '' : '<p class="ex-muted">Koi active reminder nahi hai.</p>'}
        </div>
      `);

      const list = modal.querySelector('#ex-rem-list');
      reminders.forEach((r) => {
        const card = document.createElement('div');
        card.className = 'ex-card';
        card.innerHTML = `
          <div><b>${esc(r.text)}</b></div>
          <div class="ex-muted">${new Date(r.due_at).toLocaleString('en-IN')}</div>
          <button class="ex-btn ex-primary" style="margin-top:6px;">Mark Done</button>
        `;
        card.querySelector('button').onclick = async () => {
          await api(`/reminders/${r.id}/done`, { method: 'POST' });
          card.remove();
          toast('Reminder done ✅');
        };
        list.appendChild(card);
      });

      modal.querySelector('#ex-rem-add').onclick = async () => {
        const text = modal.querySelector('#ex-rem-txt').value.trim();
        const dueVal = modal.querySelector('#ex-rem-due').value;
        const due_at = dueVal ? new Date(dueVal).getTime() : 0;
        if (!text || !due_at) return toast('Text aur time dono daalo', 'error');
        try {
          await api('/reminders', { method: 'POST', body: { text, due_at, type: 'custom', repeat: 'none' } });
          toast('Reminder set ho gaya ⏰');
          openReminders();
        } catch (e) { if (e.status !== 402) toast(e.message, 'error'); }
      };
    } catch (e) { if (e.status !== 402) toast(e.message, 'error'); }
  }

  /* 2D. Squad Boost */
  function openSquadBoost() {
    const groups = window.ErbiumStore?.groups || [];
    const modal = showModal(`
      <h2>🚀 Squad Boost</h2>
      <p class="ex-muted">Boosts left this month: <b>${state.me?.boostsLeft ?? 0}</b> (7 din ke liye sab members ko Pro tools)</p>
      <div id="ex-boost-list">
        ${groups.length
          ? groups.map((g) => `
              <div class="ex-card" style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
                <b>${esc(g.name || g.id)}</b>
                <button class="ex-btn ex-primary" data-boost-gid="${esc(g.id)}">Boost 🚀</button>
              </div>`).join('')
          : '<p class="ex-muted">Pehle koi group join ya create karo.</p>'}
      </div>
    `);

    modal.querySelectorAll('[data-boost-gid]').forEach((b) => {
      b.onclick = async () => {
        try {
          await api(`/groups/${encodeURIComponent(b.dataset.boostGid)}/boost`, { method: 'POST' });
          toast('Group 7 din ke liye boost ho gaya 🚀');
          closeModal();
        } catch (e) { if (e.status !== 402) toast(e.message, 'error'); }
      };
    });
  }

  /* 2E. Erbium Wrapped */
  async function openWrapped() {
    try {
      const { items } = await api('/wrapped');
      const modal = showModal(`
        <h2>📊 Erbium Wrapped</h2>
        <div id="ex-wrap-list">
          ${items.length
            ? items.map((w) => `<div class="ex-card"><b>${esc(w.scope.toUpperCase())}</b> · ${esc(w.period)} <button class="ex-btn" data-wid="${w.id}" style="margin-left:8px;">View</button></div>`).join('')
            : '<p class="ex-muted">Abhi koi Wrapped ready nahi hai. Mahine ke start mein auto-generate hoga.</p>'}
        </div>
      `);
      modal.querySelectorAll('[data-wid]').forEach((b) => {
        b.onclick = async () => {
          const w = await api(`/wrapped/${b.dataset.wid}`);
          showModal(`
            <h2>📊 Wrapped (${esc(w.period)})</h2>
            <div class="ex-card">
              <div><b>Total Spend:</b> ₹${w.data?.total ?? 0}</div>
              <div><b>Entries:</b> ${w.data?.count ?? 0}</div>
              ${w.data?.biggest ? `<div><b>Biggest:</b> ${esc(w.data.biggest.title)} (₹${w.data.biggest.amount})</div>` : ''}
            </div>
          `);
        };
      });
    } catch (e) { toast(e.message, 'error'); }
  }

  /* 3. Upgrade + Manual UPI QR + UTR Flow */
  function openUpgradeModal(reason = '') {
    const plans = state.me?.plans || { monthly: { price: 49, days: 30 }, yearly: { price: 399, days: 365 } };
    const modal = showModal(`
      <h2>Erbium Exclusive <span class="ex-badge">PRO</span></h2>
      ${reason ? `<p class="ex-warn">${esc(reason)}</p>` : ''}
      <ul class="ex-perks">
        <li>Unlimited receipts aur Pro badge</li>
        <li>Exclusive themes (Doomsday, Neon, Midnight, Sakura)</li>
        <li>AI Bill Scanner &amp; Squad Boost</li>
        <li>Spending Guard, Reminders &amp; Wrapped</li>
      </ul>
      <div class="ex-plans">
        <button class="ex-plan" data-plan="monthly">Monthly<span>₹${plans.monthly.price}</span><small>30 din</small></button>
        <button class="ex-plan" data-plan="yearly">Yearly<span>₹${plans.yearly.price}</span><small>365 din</small></button>
      </div>
    `);
    modal.querySelectorAll('.ex-plan').forEach((btn) => {
      btn.onclick = async () => {
        modal.querySelectorAll('.ex-plan').forEach((b) => (b.disabled = true));
        await startUpiPayment(btn.dataset.plan);
        modal.querySelectorAll('.ex-plan').forEach((b) => (b.disabled = false));
      };
    });
  }

  async function startUpiPayment(plan) {
    try {
      const pay = await api('/pay/create', { method: 'POST', body: { plan } });
      const mobile = isMobile();

      const modal = showModal(`
        <h2>UPI se Pay karo</h2>
        <p class="ex-muted">Exact <b>₹${Number(pay.amount).toFixed(2)}</b> pay karo taaki verification fast ho.</p>
        <div class="ex-qr" id="ex-qr-box"></div>
        ${mobile
          ? `<a class="ex-btn ex-primary" href="${esc(pay.upiLink)}">Open UPI App (GPay / PhonePe)</a>`
          : `<p class="ex-muted" style="margin:6px 0 8px;">Phone ke GPay / PhonePe / Paytm se QR scan karo.</p>
             <button type="button" id="ex-copy-upi" class="ex-btn">Copy UPI Link</button>`
        }
        <h3>Payment ke baad UTR daalo</h3>
        <input id="ex-utr" class="ex-input" maxlength="12" inputmode="numeric" placeholder="12-digit UTR number">
        <button id="ex-utr-submit" class="ex-btn ex-primary">I have paid</button>
      `);

      const qrBox = modal.querySelector('#ex-qr-box');
      if (window.QRCode && qrBox) {
        new QRCode(qrBox, { text: pay.upiLink, width: 180, height: 180 });
      }

      const copyBtn = modal.querySelector('#ex-copy-upi');
      if (copyBtn) {
        copyBtn.onclick = async () => {
          try {
            await navigator.clipboard.writeText(pay.upiLink);
            toast('UPI link copy ho gaya!');
          } catch {
            prompt('Copy UPI link:', pay.upiLink);
          }
        };
      }

      const submitBtn = modal.querySelector('#ex-utr-submit');
      submitBtn.onclick = async () => {
        const utr = modal.querySelector('#ex-utr').value.trim();
        if (!/^\d{12}$/.test(utr)) {
          toast('Valid 12-digit UTR number daalo', 'error');
          return;
        }
        submitBtn.disabled = true;
        submitBtn.textContent = 'Submitting…';
        try {
          await api('/pay/submit', { method: 'POST', body: { payment_id: pay.id, utr } });
          closeModal();
          toast('UTR submit ho gaya! 24 ghante mein verify hoga.');
        } catch (e) {
          toast(e.message, 'error');
          submitBtn.disabled = false;
          submitBtn.textContent = 'I have paid';
        }
      };
    } catch (e) { toast(e.message, 'error'); }
  }

  /* 4. Theme Picker */
  function openThemePicker() {
    const list = [
      { id: 'default', name: 'Default', pro: false },
      { id: 'dark', name: 'Dark', pro: false },
      { id: 'doomsday', name: 'Doomsday', pro: true },
      { id: 'neon', name: 'Neon Nights', pro: true },
      { id: 'midnight', name: 'Midnight Gold', pro: true },
      { id: 'sakura', name: 'Sakura', pro: true },
    ];
    const modal = showModal(`
      <h2>Choose Theme</h2>
      <div class="ex-themes">
        ${list.map((t) => `
          <button class="ex-theme" data-theme="${t.id}" data-pick="${t.id}">
            <span class="ex-sw"></span>
            <span>${t.name}${t.pro && !state.me?.premium ? ' 🔒' : ''}</span>
          </button>`).join('')}
      </div>
    `);
    modal.querySelectorAll('[data-pick]').forEach((btn) => {
      btn.onclick = async () => {
        const theme = btn.dataset.pick;
        try {
          await api('/theme', { method: 'PUT', body: { theme } });
          document.documentElement.setAttribute('data-theme', theme);
          if (state.me) state.me.theme = theme;
          toast(`${theme} theme apply ho gaya`);
          closeModal();
        } catch (e) { if (e.status !== 402) toast(e.message, 'error'); }
      };
    });
  }

  /* 5. Admin Panel: Pro ON/OFF + Pending Payments */
  async function openAdminPayments() {
    try {
      const { payments } = await api('/admin/payments?status=pending');
      const modal = showModal(`
        <h2>🛡️ Admin Control Panel</h2>

        <div class="ex-card" style="margin-bottom:14px;">
          <h3 style="margin:0 0 8px;">User Pro ON / OFF</h3>
          <input id="ex-adm-uid" class="ex-input" placeholder="User ki Firebase UID daalo" style="margin-bottom:8px;">
          <input id="ex-adm-days" class="ex-input" type="number" value="30" min="1" max="3650" placeholder="Kitne din? (default 30)" style="margin-bottom:8px;">
          <div style="display:flex;gap:8px;">
            <button id="ex-adm-on" class="ex-btn ex-primary" style="flex:1;">Pro ON ✅</button>
            <button id="ex-adm-off" class="ex-btn" style="flex:1;">Pro OFF ❌</button>
          </div>
        </div>

        <h3>Pending Payments (${payments.length})</h3>
        <div id="ex-adm-list">${payments.length ? '' : '<p class="ex-muted">Koi pending payment nahi hai.</p>'}</div>
      `);

      const setPro = async (enable) => {
        const user_id = modal.querySelector('#ex-adm-uid').value.trim();
        const days = Number(modal.querySelector('#ex-adm-days').value) || 30;
        if (!user_id) return toast('Pehle User ID daalo', 'error');
        try {
          await api('/admin/premium/set', { method: 'POST', body: { user_id, enable, days } });
          toast(enable ? `Pro ON ho gaya (${days} din) ✅` : 'Pro OFF kar diya ❌');
        } catch (e) { toast(e.message, 'error'); }
      };
      modal.querySelector('#ex-adm-on').onclick = () => setPro(true);
      modal.querySelector('#ex-adm-off').onclick = () => setPro(false);

      const list = modal.querySelector('#ex-adm-list');
      payments.forEach((p) => {
        const card = document.createElement('div');
        card.className = 'ex-card';
        card.innerHTML = `
          <div><b>User:</b> ${esc(p.user_id)} | <b>Plan:</b> ${esc(p.plan)}</div>
          <div><b>Amount:</b> ₹${(p.amount_paise / 100).toFixed(2)} | <b>UTR:</b> ${esc(p.utr)}</div>
          <button class="ex-btn ex-primary" data-act="approve">Approve</button>
          <button class="ex-btn" data-act="reject">Reject</button>
        `;
        card.querySelectorAll('[data-act]').forEach((b) => {
          b.onclick = async () => {
            const act = b.dataset.act;
            const reason = act === 'reject' ? prompt('Reject reason:') || '' : '';
            await api(`/admin/payments/${p.id}/${act}`, { method: 'POST', body: { reason } });
            card.remove();
            toast(`Payment ${act}d`);
          };
        });
        list.appendChild(card);
      });
    } catch (e) { toast(e.message, 'error'); }
  }

  /* 6. Receipt Limit & Pro Badges */
  async function checkReceiptAllowed() {
    try { await api('/receipt/consume', { method: 'POST' }); return true; }
    catch { return false; }
  }

  async function renderBadges(selector = '[data-user-id]') {
    const els = [...document.querySelectorAll(selector)];
    const ids = [...new Set(els.map((e) => e.dataset.userId).filter(Boolean))];
    if (!ids.length) return;
    const { premium } = await api(`/badges?ids=${encodeURIComponent(ids.join(','))}`);
    const set = new Set(premium.map(String));
    els.forEach((el) => {
      if (set.has(String(el.dataset.userId)) && !el.querySelector('.ex-badge')) {
        el.insertAdjacentHTML('beforeend', `<span class="ex-badge">PRO</span>`);
      }
    });
  }

  let tries = 0;
  const timer = setInterval(() => {
    tries++;
    if (getCurrentFirebaseUser()) {
      init();
      clearInterval(timer);
    } else if (tries > 20) {
      clearInterval(timer);
    }
  }, 500);
/* 7. Auto ⭐ PRO Badge on Profile & Group Members */
  const proUids = new Set();

  async function syncProBadges() {
    const store = window.ErbiumStore || {};
    const uids = new Set();
    if (store.me?.uid) uids.add(store.me.uid);
    (store.groups || []).forEach((g) => (g.members || []).forEach((u) => uids.add(u)));
    if (!uids.size) return;

    try {
      const { premium } = await api(`/badges?ids=${encodeURIComponent([...uids].join(','))}`);
      proUids.clear();
      premium.forEach((u) => proUids.add(String(u)));
      if (state.me?.premium && store.me?.uid) proUids.add(String(store.me.uid));
      paintProBadges();
    } catch {}
  }

  function paintProBadges() {
    const store = window.ErbiumStore || {};
    const app = document.getElementById('app');
    if (!app || !proUids.size) return;

    // 1. Current user ke header naam pe ⭐ PRO
    if (store.me?.uid && proUids.has(String(store.me.uid))) {
      const who = app.querySelector('.who b');
      if (who && !who.querySelector('.ex-badge')) {
        who.insertAdjacentHTML('beforeend', ' <span class="ex-badge">⭐ PRO</span>');
      }
    }

    // 2. Group Members list mein Pro users ke naam pe ⭐ PRO
    const proNames = new Set();
    (store.groups || []).forEach((g) => {
      Object.entries(g.memberNames || {}).forEach(([uid, name]) => {
        if (proUids.has(String(uid)) && name) proNames.add(name.trim().toLowerCase());
      });
    });

    app.querySelectorAll('.item b, .member b, .who b').forEach((el) => {
      if (el.querySelector('.ex-badge')) return;
      const txt = el.textContent.replace(/\(you\)/i, '').trim().toLowerCase();
      if (proNames.has(txt)) {
        el.insertAdjacentHTML('beforeend', ' <span class="ex-badge">⭐ PRO</span>');
      }
    });
  }

  window.addEventListener('erbium:sync', () => syncProBadges());
  const appEl = document.getElementById('app');
  if (appEl) new MutationObserver(() => paintProBadges()).observe(appEl, { childList: true, subtree: true });
  window.ErbiumPremium = {
    init, state, openProHub, openUpgradeModal, openThemePicker,
    openAdminPayments, openBillScanner, openSpendingGuard,
    openReminders, openSquadBoost, openWrapped,
    checkReceiptAllowed, renderBadges,
  };
})();
