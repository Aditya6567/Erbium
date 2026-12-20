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

  /* 1. Sync user status, theme, notifications & Admin button */
  async function init() {
    const user = getCurrentFirebaseUser();
    if (!user || state.loadedUid === user.uid) return;
    try {
      state.me = await api('/me');
      state.loadedUid = user.uid;
      document.documentElement.setAttribute('data-theme', state.me.theme || 'default');

      if (state.me?.isAdmin && !document.getElementById('ex-admin-btn')) {
        const dock = document.getElementById('switcher-dock');
        if (dock) {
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

  /* 2. Upgrade + Manual UPI QR + UTR Flow */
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

  /* 3. Theme Picker */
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

  /* 4. Admin Panel: Pro ON/OFF + Pending Payments */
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

  /* 5. Receipt Limit & Pro Badges */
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

  window.ErbiumPremium = {
    init, state, openUpgradeModal, openThemePicker,
    openAdminPayments, checkReceiptAllowed, renderBadges,
  };
})();
