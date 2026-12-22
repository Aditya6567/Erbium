// premium-ui.js — Synced with Erbium Worlds v4 + FamPay UPI + 24hr Confirmation Popup
(() => {
  const API_BASE = "https://erbiumapi.erbium-97.workers.dev";

  // 👇 APNI FAMPAY UPI ID YAHAN DAALO (e.g. "yourname@fam")
  const FAMPAY_UPI_ID = "8778035119@fam";
  const FAMPAY_MERCHANT_NAME = "Erbium Pro";

  const PLANS = {
    early_bird: {
      key: 'early_bird',
      workerPlan: 'monthly',
      name: 'First-Time Early Bird',
      price: 19,
      regularPrice: 29,
      days: 30,
      sub: '30 days • 1st time only',
      tag: 'FIRST-TIME OFFER'
    },
    monthly: {
      key: 'monthly',
      workerPlan: 'monthly',
      name: 'Monthly',
      price: 29,
      days: 30,
      sub: '30 days • Flexible'
    },
    quarterly: {
      key: 'quarterly',
      workerPlan: 'monthly',
      name: '3 Months',
      price: 69,
      days: 90,
      sub: '90 days • ₹23/mo',
      tag: 'POPULAR'
    },
    yearly: {
      key: 'yearly',
      workerPlan: 'yearly',
      name: 'Yearly',
      price: 149,
      days: 365,
      sub: '365 days • Best value',
      tag: 'SAVE 57%'
    }
  };

  const state = { me: null, loadedUid: null };
  const esc = (s) =>
    String(s ?? '').replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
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
    if (!token) throw Object.assign(new Error('Please sign in first'), { status: 401 });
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

  function closeModal() {
    document.querySelector('.ex-overlay')?.remove();
  }

  // Sync Pro state cleanly with erbium-worlds.js
  function syncGlobalProFlags() {
    const isPro = !!(state.me?.premium || state.me?.isAdmin);
    window.isPremiumUser = isPro;
    window.ERBIUM_PREMIUM = isPro;
    document.documentElement.classList.toggle('is-premium', isPro);
    document.body.classList.toggle('is-premium', isPro);
    try {
      localStorage.setItem('erbium_premium', isPro ? 'true' : 'false');
    } catch (_) {}
  }

  function isEarlyBirdEligible() {
    const uid = getCurrentFirebaseUser()?.uid || 'guest';
    if (state.me?.premium || state.me?.premiumUntil || state.me?.usedEarlyBird || state.me?.hasHadPremium) {
      return false;
    }
    try {
      if (localStorage.getItem(`erbium_eb_used_${uid}`) === '1') return false;
    } catch (_) {}
    return true;
  }

  function getPendingRequest() {
    const uid = getCurrentFirebaseUser()?.uid || 'guest';
    try {
      const raw = localStorage.getItem(`erbium_pending_pro_${uid}`);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      // Clear pending banner automatically after 24 hours or once Pro is active
      if (state.me?.premium || Date.now() - parsed.ts > 24 * 60 * 60 * 1000) {
        localStorage.removeItem(`erbium_pending_pro_${uid}`);
        return null;
      }
      return parsed;
    } catch (_) {
      return null;
    }
  }

  /* 1. Sync user status, notifications & Dock Buttons */
  async function init() {
    const user = getCurrentFirebaseUser();
    if (!user || state.loadedUid === user.uid) return;
    try {
      state.me = await api('/me');
      state.loadedUid = user.uid;
      syncGlobalProFlags();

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
      if (notifs.unread > 0) toast(`You have ${notifs.unread} new notification${notifs.unread > 1 ? 's' : ''}`);
    } catch (e) {
      console.warn('ErbiumPremium init:', e.message);
    }
  }

  /* 2. PRO Hub (All 6 Exclusive Features in One Place) */
  function openProHub() {
    const isPro = !!(state.me?.premium || state.me?.isAdmin);
    const pending = !isPro ? getPendingRequest() : null;
    const until = state.me?.premiumUntil
      ? new Date(state.me.premiumUntil).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
      : (state.me?.isAdmin ? 'Admin Lifetime' : null);

    const priceHint = isEarlyBirdEligible() ? '₹19 first month' : '₹29/mo';

    const modal = showModal(`
      <h2>Erbium Exclusive <span class="ex-badge">${isPro ? 'ACTIVE' : 'PRO'}</span></h2>
      <p class="ex-muted" style="margin-bottom:12px;">
        ${isPro
          ? `Pro Active (${esc(until || 'Unlimited')}) · Boosts left: <b>${state.me?.boostsLeft ?? 0}</b>`
          : 'Unlock Pro to access animated theme worlds, mascots & smart finance tools.'}
      </p>
      ${pending ? `
        <div class="ex-pending-banner">
          <b>⏳ Verification in Progress</b>
          <span>Plan: ${esc(pending.planName)} (₹${pending.amount}) · UTR: ${esc(pending.utr)}<br/>Your Premium will be credited within 24 hours.</span>
        </div>
      ` : ''}
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:12px;">
        <button class="ex-btn" data-hub="scan">📸 AI Bill Scanner</button>
        <button class="ex-btn" data-hub="themes">🎨 Animated Worlds</button>
        <button class="ex-btn" data-hub="guard">🛡️ Spending Guard</button>
        <button class="ex-btn" data-hub="reminders">⏰ Reminders</button>
        <button class="ex-btn" data-hub="boost">🚀 Squad Boost</button>
        <button class="ex-btn" data-hub="wrapped">📊 Wrapped</button>
      </div>
      ${!isPro ? `<button id="ex-hub-upgrade" class="ex-btn ex-primary" style="width:100%;">Upgrade to PRO (${priceHint})</button>` : ''}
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
      <p class="ex-muted">Upload a bill or receipt photo (JPG/PNG/WebP, max 1.5MB).</p>
      <input id="ex-scan-file" type="file" accept="image/jpeg,image/png,image/webp" class="ex-input" style="margin-bottom:10px;">
      <button id="ex-scan-go" class="ex-btn ex-primary" style="width:100%;">Scan Bill</button>
      <div id="ex-scan-res" style="margin-top:12px;"></div>
    `);
    const btn = modal.querySelector('#ex-scan-go');
    const out = modal.querySelector('#ex-scan-res');
    btn.onclick = () => {
      const file = modal.querySelector('#ex-scan-file').files?.[0];
      if (!file) return toast('Please choose a receipt image first', 'error');
      if (file.size > 1500000) return toast('Image must be smaller than 1.5MB', 'error');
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
              ${res.items?.length
                ? `<ul style="margin:8px 0 0;padding-left:18px;font-size:0.84rem;">${res.items.map((i) => `<li>${esc(i.name)} ×${i.qty} — ₹${i.price}</li>`).join('')}</ul>`
                : '<p class="ex-muted">No line items detected.</p>'}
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
            : '<p class="ex-muted">No spending limits set yet.</p>'}
        </div>
      `);
      modal.querySelector('#ex-lim-save').onclick = async () => {
        const category = modal.querySelector('#ex-lim-cat').value.trim().toLowerCase();
        const limit = Number(modal.querySelector('#ex-lim-amt').value);
        if (!category) return toast('Please enter a category', 'error');
        try {
          await api('/limits', { method: 'PUT', body: { category, limit } });
          toast('Spending limit saved');
          openSpendingGuard();
        } catch (e) {
          if (e.status !== 402) toast(e.message, 'error');
        }
      };
    } catch (e) {
      if (e.status !== 402) toast(e.message, 'error');
    }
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
          ${reminders.length ? '' : '<p class="ex-muted">No active reminders right now.</p>'}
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
          toast('Reminder completed');
        };
        list.appendChild(card);
      });
      modal.querySelector('#ex-rem-add').onclick = async () => {
        const text = modal.querySelector('#ex-rem-txt').value.trim();
        const dueVal = modal.querySelector('#ex-rem-due').value;
        const due_at = dueVal ? new Date(dueVal).getTime() : 0;
        if (!text || !due_at) return toast('Enter both reminder text and time', 'error');
        try {
          await api('/reminders', { method: 'POST', body: { text, due_at, type: 'custom', repeat: 'none' } });
          toast('Reminder scheduled');
          openReminders();
        } catch (e) {
          if (e.status !== 402) toast(e.message, 'error');
        }
      };
    } catch (e) {
      if (e.status !== 402) toast(e.message, 'error');
    }
  }

  /* 2D. Squad Boost */
  function openSquadBoost() {
    const groups = window.ErbiumStore?.groups || [];
    const modal = showModal(`
      <h2>🚀 Squad Boost</h2>
      <p class="ex-muted">Boosts left this month: <b>${state.me?.boostsLeft ?? 0}</b> (unlocks Pro tools for all group members for 7 days)</p>
      <div id="ex-boost-list">
        ${groups.length
          ? groups.map((g) => `
            <div class="ex-card" style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
              <b>${esc(g.name || g.id)}</b>
              <button class="ex-btn ex-primary" data-boost-gid="${esc(g.id)}">Boost 🚀</button>
            </div>`).join('')
          : '<p class="ex-muted">Create or join a group first.</p>'}
      </div>
    `);
    modal.querySelectorAll('[data-boost-gid]').forEach((b) => {
      b.onclick = async () => {
        try {
          await api(`/groups/${encodeURIComponent(b.dataset.boostGid)}/boost`, { method: 'POST' });
          toast('Group boosted for 7 days');
          closeModal();
        } catch (e) {
          if (e.status !== 402) toast(e.message, 'error');
        }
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
            : '<p class="ex-muted">No Wrapped report ready yet. Auto-generated at the start of each month.</p>'}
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
    } catch (e) {
      toast(e.message, 'error');
    }
  }

  /* 3. Upgrade + FamPay UPI QR + 12-Digit UTR + 24-Hour Confirmation Flow */
  function openUpgradeModal(reason = '') {
    const eligibleEB = isEarlyBirdEligible();
    const pending = getPendingRequest();
    const visiblePlans = eligibleEB
      ? [PLANS.early_bird, PLANS.quarterly, PLANS.yearly]
      : [PLANS.monthly, PLANS.quarterly, PLANS.yearly];

    const modal = showModal(`
      <h2>Erbium Exclusive <span class="ex-badge">PRO</span></h2>
      ${reason ? `<p class="ex-warn">${esc(reason)}</p>` : ''}
      ${pending ? `
        <div class="ex-pending-banner">
          <b>⏳ Previous UTR Submitted</b>
          <span>UTR ${esc(pending.utr)} (₹${pending.amount}) is being verified. Premium credits within 24 hours.</span>
        </div>
      ` : ''}
      <ul class="ex-perks">
        <li><b>6 Animated Worlds &amp; Mascots:</b> Obsidian, Volt, Frost, Raghav, Victor &amp; Multiverse</li>
        <li>Unlimited receipt exports &amp; ⭐ PRO profile badge</li>
        <li>AI Bill Scanner &amp; 7-day Squad Boost</li>
        <li>Spending Guard, Reminders &amp; Monthly Wrapped</li>
      </ul>
      <div class="ex-plans ex-plans-3">
        ${visiblePlans.map((p) => `
          <button class="ex-plan ${p.key === 'early_bird' ? 'ex-plan-highlight' : ''}" data-plan="${p.key}">
            ${p.tag ? `<em class="ex-plan-tag">${p.tag}</em>` : ''}
            <b>${p.name}</b>
            <span>${p.regularPrice ? `<s class="ex-strike">₹${p.regularPrice}</s> ` : ''}₹${p.price}</span>
            <small>${p.sub}</small>
          </button>
        `).join('')}
      </div>
      <p class="ex-muted" style="font-size:0.72rem;text-align:center;margin:8px 0 0;">
        ${eligibleEB
          ? 'Early Bird (₹19) is valid once for first-time Pro members. Standard monthly renewal is ₹29/month.'
          : 'Pay securely via FamPay or any UPI app. Activated within 24 hours after UTR submission.'}
      </p>
    `);

    modal.querySelectorAll('.ex-plan').forEach((btn) => {
      btn.onclick = async () => {
        modal.querySelectorAll('.ex-plan').forEach((b) => (b.disabled = true));
        await startUpiPayment(btn.dataset.plan);
        modal.querySelectorAll('.ex-plan').forEach((b) => (b.disabled = false));
      };
    });
  }

  async function startUpiPayment(planKey) {
    const plan = PLANS[planKey] || PLANS.monthly;
    const user = getCurrentFirebaseUser();
    const uid = user?.uid || 'guest';

    // Try creating a tracking record on the Worker (non-blocking if custom plan)
    let workerPay = null;
    try {
      workerPay = await api('/pay/create', { method: 'POST', body: { plan: plan.workerPlan } });
    } catch (_) {}

    // Determine exact FamPay UPI link with the new price (19 / 29 / 69 / 149)
    let upiId = FAMPAY_UPI_ID;
    let upiLink = '';
    const note = `ErbiumPro-${plan.key}-${uid.slice(0, 6)}`;

    if (upiId && upiId !== 'YOUR_FAMPAY_ID@fam') {
      upiLink = `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(FAMPAY_MERCHANT_NAME)}&am=${plan.price}&cu=INR&tn=${encodeURIComponent(note)}`;
    } else if (workerPay?.upiLink) {
      // Fallback: use Worker's UPI link but enforce the updated price
      upiLink = workerPay.upiLink.replace(/am=[^&]+/, `am=${plan.price}`);
      const paMatch = upiLink.match(/pa=([^&]+)/);
      if (paMatch) upiId = decodeURIComponent(paMatch[1]);
    } else {
      toast('UPI ID is not configured yet. Please contact support.', 'error');
      return;
    }

    const mobile = isMobile();
    const modal = showModal(`
      <h2>Pay via FamPay / UPI</h2>
      <p class="ex-muted">
        Selected: <b>${esc(plan.name)}</b> (${plan.days} days)<br/>
        Pay exact <b>₹${plan.price}.00</b> so we can verify your UTR quickly.
      </p>
      <div class="ex-qr" id="ex-qr-box"></div>
      <div class="ex-upi-actions">
        ${mobile ? `<a class="ex-btn ex-primary" href="${esc(upiLink)}" style="width:100%;text-align:center;text-decoration:none;display:block;">Open FamPay / UPI App</a>` : ''}
        <button type="button" id="ex-copy-upi-id" class="ex-btn" style="width:100%;">Copy UPI ID (${esc(upiId)})</button>
      </div>
      <h3 style="margin:14px 0 6px;font-size:0.9rem;">Enter 12-Digit UTR Number</h3>
      <input id="ex-utr" class="ex-input" maxlength="12" inputmode="numeric" placeholder="e.g. 435612345678" style="margin-bottom:10px;">
      <button id="ex-utr-submit" class="ex-btn ex-primary" style="width:100%;">Submit UTR &amp; Confirm Payment</button>
    `);

    // Render crisp QR code (uses local QRCode library, falls back to QR image)
    const qrBox = modal.querySelector('#ex-qr-box');
    if (qrBox) {
      if (window.QRCode) {
        new QRCode(qrBox, { text: upiLink, width: 176, height: 176 });
      } else {
        qrBox.innerHTML = `<img src="https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(upiLink)}" alt="FamPay UPI QR" width="176" height="176" style="border-radius:10px;display:block;margin:0 auto;" />`;
      }
    }

    modal.querySelector('#ex-copy-upi-id').onclick = async () => {
      try {
        await navigator.clipboard.writeText(upiId);
        toast('UPI ID copied!');
      } catch {
        prompt('Copy UPI ID:', upiId);
      }
    };

    const submitBtn = modal.querySelector('#ex-utr-submit');
    submitBtn.onclick = async () => {
      const utr = modal.querySelector('#ex-utr').value.trim();
      if (!/^\d{12}$/.test(utr)) {
        toast('Please enter a valid 12-digit UTR number', 'error');
        return;
      }

      // Block duplicate UTR reuse on device
      let usedUtrs = [];
      try { usedUtrs = JSON.parse(localStorage.getItem('erbium_used_utrs') || '[]'); } catch (_) {}
      if (usedUtrs.includes(utr)) {
        toast('This UTR number has already been submitted.', 'error');
        return;
      }

      submitBtn.disabled = true;
      submitBtn.textContent = 'Submitting…';

      let submittedWorker = false;
      if (workerPay?.id) {
        try {
          await api('/pay/submit', { method: 'POST', body: { payment_id: workerPay.id, utr } });
          submittedWorker = true;
        } catch (_) {}
      }

      // Also save exact plan & amount to Firestore proRequests for easy admin approval
      try {
        const db = window.firebase?.firestore?.();
        if (db) {
          await db.collection('proRequests').add({
            uid,
            email: user?.email || '',
            planKey: plan.key,
            planName: plan.name,
            amount: plan.price,
            days: plan.days,
            utr,
            upiId,
            status: 'pending',
            workerSynced: submittedWorker,
            createdAt: new Date().toISOString()
          });
        }
      } catch (_) {}

      // Save local pending status & lock 1-time Early Bird offer
      try {
        usedUtrs.unshift(utr);
        localStorage.setItem('erbium_used_utrs', JSON.stringify(usedUtrs.slice(0, 30)));
        if (plan.key === 'early_bird') {
          localStorage.setItem(`erbium_eb_used_${uid}`, '1');
        }
        localStorage.setItem(`erbium_pending_pro_${uid}`, JSON.stringify({
          planKey: plan.key,
          planName: plan.name,
          amount: plan.price,
          days: plan.days,
          utr,
          ts: Date.now()
        }));
      } catch (_) {}

      // Show mandatory 24-hour confirmation popup
      openUtrConfirmationModal(plan, utr);
    };
  }

  /* 3B. Mandatory 24-Hour Premium Credit Confirmation Popup */
  function openUtrConfirmationModal(plan, utr) {
    const modal = showModal(`
      <div class="ex-confirm-wrap">
        <div class="ex-confirm-icon">✓</div>
        <h2 style="justify-content:center;margin:8px 0 6px;">Payment Submitted!</h2>
        <p class="ex-confirm-lead">
          Your <b>Erbium Premium</b> will be credited to your account within the <b>next 24 hours</b> once your UTR is verified.
        </p>
        <div class="ex-card ex-confirm-receipt">
          <div><span>Plan</span><b>${esc(plan.name)} (${plan.days} days)</b></div>
          <div><span>Amount</span><b>₹${plan.price}.00</b></div>
          <div><span>UTR Number</span><b>${esc(utr)}</b></div>
          <div><span>Status</span><b style="color:var(--warn,#fbbf24);">Pending Verification</b></div>
        </div>
        <button type="button" id="ex-conf-ok" class="ex-btn ex-primary" style="width:100%;margin-top:12px;">Got It</button>
        <button type="button" id="ex-conf-help" class="ex-btn" style="width:100%;margin-top:8px;">Need Help?</button>
      </div>
    `);
    modal.querySelector('#ex-conf-ok').onclick = () => closeModal();
    modal.querySelector('#ex-conf-help').onclick = () => {
      closeModal();
      if (window.ErbiumWorlds?.openHelpModal) window.ErbiumWorlds.openHelpModal();
    };
  }

  /* 4. Theme Picker (Redirects cleanly to the New 12 Themes & Animated Worlds Modal) */
  function openThemePicker() {
    closeModal();
    if (window.ErbiumWorlds?.openWorldsModal) {
      window.ErbiumWorlds.openWorldsModal();
      return;
    }
    toast('Themes modal is loading — please tap Themes again.');
  }

  /* 5. Admin Panel: Pro ON/OFF + Pending Payments (Worker + Firestore FamPay Requests) */
  async function openAdminPayments() {
    try {
      const { payments } = await api('/admin/payments?status=pending');
      let fsReqs = [];
      try {
        const db = window.firebase?.firestore?.();
        if (db) {
          const snap = await db.collection('proRequests').where('status', '==', 'pending').get();
          fsReqs = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        }
      } catch (_) {}

      const modal = showModal(`
        <h2>🛡️ Admin Control Panel</h2>
        <div class="ex-card" style="margin-bottom:14px;">
          <h3 style="margin:0 0 8px;">User Pro ON / OFF</h3>
          <input id="ex-adm-uid" class="ex-input" placeholder="Paste User Firebase UID" style="margin-bottom:8px;">
          <input id="ex-adm-days" class="ex-input" type="number" value="30" min="1" max="3650" placeholder="Days (30 / 90 / 365)" style="margin-bottom:8px;">
          <div style="display:flex;gap:8px;">
            <button id="ex-adm-on" class="ex-btn ex-primary" style="flex:1;">Pro ON ✅</button>
            <button id="ex-adm-off" class="ex-btn" style="flex:1;">Pro OFF ❌</button>
          </div>
        </div>
        <h3>Pending Payments (${payments.length + fsReqs.length})</h3>
        <div id="ex-adm-list">${payments.length + fsReqs.length ? '' : '<p class="ex-muted">No pending payments right now.</p>'}</div>
      `);

      const setPro = async (enable) => {
        const user_id = modal.querySelector('#ex-adm-uid').value.trim();
        const days = Number(modal.querySelector('#ex-adm-days').value) || 30;
        if (!user_id) return toast('Enter a User UID first', 'error');
        try {
          await api('/admin/premium/set', { method: 'POST', body: { user_id, enable, days } });
          toast(enable ? `Pro enabled (${days} days)` : 'Pro disabled');
        } catch (e) {
          toast(e.message, 'error');
        }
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
          <div style="display:flex;gap:8px;margin-top:8px;">
            <button class="ex-btn ex-primary" data-act="approve" style="flex:1;">Approve</button>
            <button class="ex-btn" data-act="reject" style="flex:1;">Reject</button>
          </div>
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

      fsReqs.forEach((r) => {
        const card = document.createElement('div');
        card.className = 'ex-card';
        card.innerHTML = `
          <div><b>FamPay Req:</b> ${esc(r.planName)} (₹${r.amount} · ${r.days}d)</div>
          <div><b>UID:</b> ${esc(r.uid)} | <b>UTR:</b> ${esc(r.utr)}</div>
          <button class="ex-btn ex-primary" style="width:100%;margin-top:8px;">Fill UID &amp; ${r.days} Days Above</button>
        `;
        card.querySelector('button').onclick = () => {
          modal.querySelector('#ex-adm-uid').value = r.uid || '';
          modal.querySelector('#ex-adm-days').value = r.days || 30;
          toast('UID filled — tap Pro ON to activate!');
        };
        list.appendChild(card);
      });
    } catch (e) {
      toast(e.message, 'error');
    }
  }

  /* 6. Receipt Limit & Pro Badges */
  async function checkReceiptAllowed() {
    try {
      await api('/receipt/consume', { method: 'POST' });
      return true;
    } catch {
      return false;
    }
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
      syncGlobalProFlags();
      paintProBadges();
    } catch {}
  }

  function paintProBadges() {
    const store = window.ErbiumStore || {};
    const app = document.getElementById('app');
    if (!app || !proUids.size) return;
    if (store.me?.uid && proUids.has(String(store.me.uid))) {
      const who = app.querySelector('.who b');
      if (who && !who.querySelector('.ex-badge')) {
        who.insertAdjacentHTML('beforeend', ' <span class="ex-badge">⭐ PRO</span>');
      }
    }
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
    init,
    state,
    openProHub,
    openUpgradeModal,
    openThemePicker,
    openAdminPayments,
    openBillScanner,
    openSpendingGuard,
    openReminders,
    openSquadBoost,
    openWrapped,
    checkReceiptAllowed,
    renderBadges,
  };
  // Also expose hook for Doom modal inside erbium-worlds.js
  window.openPremiumModal = openUpgradeModal;
})();
