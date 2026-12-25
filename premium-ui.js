// premium-ui.js — 100% Firebase Firestore Edition (Zero Cloudflare Worker)
(() => {
  // 👇 1. APNI FAMPAY UPI ID YAHAN DAALO (e.g. "yourname@fam")
  const FAMPAY_UPI_ID = "9241355773@fam";
  const FAMPAY_MERCHANT_NAME = "Erbium Pro";

  // 👇 2. APNA (AUR DOST KA) FIREBASE UID YAHAN DAALO (Admin Panel + Lifetime Pro ke liye)
const ADMIN_UIDS = [
    "a26irVRIqOax4hsxVEISgi7uAJw2",
    "a2PAeib0GaTiEWTxitcmFhJPc8A3"
  ];

  // 👇 3. INTERNATIONAL PAYMENT LINK (PayPal.me / LemonSqueezy / Gumroad / Razorpay Intl)
const INTL_PAYMENT_LINK = ""; // e.g. "https://paypal.me/yourusername"
const INTL_PAYMENT_LABEL = "PayPal / International Card";

const REGIONAL_PLANS = {
  IN: {
    label: '🇮🇳 India (INR)', sym: '₹', code: 'INR', isIndia: true,
    plans: {
      early_bird: { key: 'early_bird', name: 'First-Time Early Bird', price: 19, regularPrice: 29, days: 30, sub: '30 days • 1st time only', tag: 'FIRST-TIME OFFER' },
      monthly:    { key: 'monthly',    name: 'Monthly',               price: 29, days: 30,  sub: '30 days • Flexible' },
      quarterly:  { key: 'quarterly',  name: '3 Months',              price: 69, days: 90,  sub: '90 days • ₹23/mo', tag: 'POPULAR' },
      yearly:     { key: 'yearly',     name: 'Yearly',                price: 149, days: 365, sub: '365 days • Best value', tag: 'SAVE 57%' }
    }
  },
  US: {
    label: '🇺🇸 United States (USD)', sym: '$', code: 'USD', isIndia: false,
    plans: {
      early_bird: { key: 'early_bird', name: 'First-Time Early Bird', price: 0.99, regularPrice: 1.99, days: 30, sub: '30 days • 1st time only', tag: 'LAUNCH OFFER' },
      monthly:    { key: 'monthly',    name: 'Monthly',               price: 1.99, days: 30,  sub: '30 days • Flexible' },
      quarterly:  { key: 'quarterly',  name: '3 Months',              price: 4.99, days: 90,  sub: '90 days • $1.66/mo', tag: 'POPULAR' },
      yearly:     { key: 'yearly',     name: 'Yearly',                price: 14.99, days: 365, sub: '365 days • Best value', tag: 'SAVE 37%' }
    }
  },
  GB: {
    label: '🇬🇧 United Kingdom (GBP)', sym: '£', code: 'GBP', isIndia: false,
    plans: {
      early_bird: { key: 'early_bird', name: 'First-Time Early Bird', price: 0.79, regularPrice: 1.49, days: 30, sub: '30 days • 1st time only', tag: 'LAUNCH OFFER' },
      monthly:    { key: 'monthly',    name: 'Monthly',               price: 1.49, days: 30,  sub: '30 days • Flexible' },
      quarterly:  { key: 'quarterly',  name: '3 Months',              price: 3.99, days: 90,  sub: '90 days • £1.33/mo', tag: 'POPULAR' },
      yearly:     { key: 'yearly',     name: 'Yearly',                price: 11.99, days: 365, sub: '365 days • Best value', tag: 'SAVE 33%' }
    }
  },
  EU: {
    label: '🇪🇺 Europe (EUR)', sym: '€', code: 'EUR', isIndia: false,
    plans: {
      early_bird: { key: 'early_bird', name: 'First-Time Early Bird', price: 0.99, regularPrice: 1.99, days: 30, sub: '30 days • 1st time only', tag: 'LAUNCH OFFER' },
      monthly:    { key: 'monthly',    name: 'Monthly',               price: 1.99, days: 30,  sub: '30 days • Flexible' },
      quarterly:  { key: 'quarterly',  name: '3 Months',              price: 4.99, days: 90,  sub: '90 days • €1.66/mo', tag: 'POPULAR' },
      yearly:     { key: 'yearly',     name: 'Yearly',                price: 14.99, days: 365, sub: '365 days • Best value', tag: 'SAVE 37%' }
    }
  },
  AE: {
    label: '🇦🇪 UAE (AED)', sym: 'AED ', code: 'AED', isIndia: false,
    plans: {
      early_bird: { key: 'early_bird', name: 'First-Time Early Bird', price: 3.99, regularPrice: 7.99, days: 30, sub: '30 days • 1st time only', tag: 'LAUNCH OFFER' },
      monthly:    { key: 'monthly',    name: 'Monthly',               price: 7.99, days: 30,  sub: '30 days • Flexible' },
      quarterly:  { key: 'quarterly',  name: '3 Months',              price: 19,   days: 90,  sub: '90 days • AED 6.3/mo', tag: 'POPULAR' },
      yearly:     { key: 'yearly',     name: 'Yearly',                price: 59,   days: 365, sub: '365 days • Best value', tag: 'SAVE 38%' }
    }
  },
  CA: {
    label: '🇨🇦 Canada (CAD)', sym: 'CA$', code: 'CAD', isIndia: false,
    plans: {
      early_bird: { key: 'early_bird', name: 'First-Time Early Bird', price: 1.29, regularPrice: 2.49, days: 30, sub: '30 days • 1st time only', tag: 'LAUNCH OFFER' },
      monthly:    { key: 'monthly',    name: 'Monthly',               price: 2.49, days: 30,  sub: '30 days • Flexible' },
      quarterly:  { key: 'quarterly',  name: '3 Months',              price: 6.49, days: 90,  sub: '90 days • CA$2.16/mo', tag: 'POPULAR' },
      yearly:     { key: 'yearly',     name: 'Yearly',                price: 19.99, days: 365, sub: '365 days • Best value', tag: 'SAVE 33%' }
    }
  },
  AU: {
    label: '🇦🇺 Australia (AUD)', sym: 'A$', code: 'AUD', isIndia: false,
    plans: {
      early_bird: { key: 'early_bird', name: 'First-Time Early Bird', price: 1.49, regularPrice: 2.99, days: 30, sub: '30 days • 1st time only', tag: 'LAUNCH OFFER' },
      monthly:    { key: 'monthly',    name: 'Monthly',               price: 2.99, days: 30,  sub: '30 days • Flexible' },
      quarterly:  { key: 'quarterly',  name: '3 Months',              price: 7.49, days: 90,  sub: '90 days • A$2.50/mo', tag: 'POPULAR' },
      yearly:     { key: 'yearly',     name: 'Yearly',                price: 22.99, days: 365, sub: '365 days • Best value', tag: 'SAVE 36%' }
    }
  },
  SG: {
    label: '🇸🇬 Singapore (SGD)', sym: 'S$', code: 'SGD', isIndia: false,
    plans: {
      early_bird: { key: 'early_bird', name: 'First-Time Early Bird', price: 1.29, regularPrice: 2.49, days: 30, sub: '30 days • 1st time only', tag: 'LAUNCH OFFER' },
      monthly:    { key: 'monthly',    name: 'Monthly',               price: 2.49, days: 30,  sub: '30 days • Flexible' },
      quarterly:  { key: 'quarterly',  name: '3 Months',              price: 6.49, days: 90,  sub: '90 days • S$2.16/mo', tag: 'POPULAR' },
      yearly:     { key: 'yearly',     name: 'Yearly',                price: 19.99, days: 365, sub: '365 days • Best value', tag: 'SAVE 33%' }
    }
  }
};
REGIONAL_PLANS.GLOBAL = { ...REGIONAL_PLANS.US, label: '🌍 Global (USD)' };

function getRegionBilling() {
  let origin = window.ErbiumStore?.origin || '';
  if (!origin) {
    try { origin = localStorage.getItem('erb_origin') || ''; } catch (_) {}
  }
  if (!origin) {
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
      if (/Asia\/(Kolkata|Calcutta)/i.test(tz)) origin = 'IN';
      else if (/Europe\/London/i.test(tz)) origin = 'GB';
      else if (/^Europe\//i.test(tz)) origin = 'EU';
      else if (/Asia\/Dubai/i.test(tz)) origin = 'AE';
      else if (/Asia\/Singapore/i.test(tz)) origin = 'SG';
      else if (/^Australia\//i.test(tz)) origin = 'AU';
      else if (/America\/(Toronto|Vancouver|Edmonton|Winnipeg|Halifax|Montreal)/i.test(tz)) origin = 'CA';
      else if (/^America\//i.test(tz)) origin = 'US';
      else origin = 'GLOBAL';
    } catch (_) { origin = 'IN'; }
  }
  const cfg = REGIONAL_PLANS[origin] || REGIONAL_PLANS.GLOBAL;
  return { origin: REGIONAL_PLANS[origin] ? origin : 'GLOBAL', ...cfg };
}
const fmtPrice = (amt, sym) => `${sym}${Number.isInteger(amt) ? amt : Number(amt).toFixed(2)}`;
const PLANS = REGIONAL_PLANS.IN.plans;
  };

  const state = {
    me: null,
    data: { limits: {}, reminders: [], boostsUsedMonth: '', boostsUsed: 0, receiptMonth: '', receiptsUsed: 0 },
    loadedUid: null
  };

  const esc = (s) =>
    String(s ?? '').replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  const isMobile = () => /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  const currentMonthKey = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  };

  function getUser() {
    return window.erbiumAuth?.currentUser || window.firebase?.auth?.().currentUser || null;
  }

  async function getAuthInfo() {
    const user = getUser();
    if (!user) throw new Error('Please sign in first');
    const token = await user.getIdToken();
    let projectId =
      window.erbiumAuth?.app?.options?.projectId ||
      window.firebase?.app?.().options?.projectId ||
      window.firebaseConfig?.projectId || '';
    // Fallback: decode Firebase projectId straight from ID token `aud` claim
    if (!projectId && token) {
      try {
        const b64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
        projectId = JSON.parse(atob(b64)).aud || '';
      } catch (_) {}
    }
    if (!projectId) throw new Error('Firebase project ID not found');
    return { user, token, projectId };
  }

  /* ===== FIRESTORE REST HELPERS (WORKS WITH BOTH MODULAR & COMPAT SDK) ===== */
  function toFsVal(v) {
    if (v === null || v === undefined) return { nullValue: null };
    if (typeof v === 'boolean') return { booleanValue: v };
    if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
    if (typeof v === 'string') return { stringValue: v };
    if (Array.isArray(v)) return { arrayValue: { values: v.map(toFsVal) } };
    if (typeof v === 'object') {
      const fields = {};
      Object.entries(v).forEach(([k, val]) => {
        if (val !== undefined) fields[k] = toFsVal(val);
      });
      return { mapValue: { fields } };
    }
    return { stringValue: String(v) };
  }

  function fromFsVal(v) {
    if (!v || typeof v !== 'object') return null;
    if ('stringValue' in v) return v.stringValue;
    if ('booleanValue' in v) return v.booleanValue;
    if ('integerValue' in v) return Number(v.integerValue);
    if ('doubleValue' in v) return Number(v.doubleValue);
    if ('nullValue' in v) return null;
    if ('timestampValue' in v) return v.timestampValue;
    if ('arrayValue' in v) return (v.arrayValue.values || []).map(fromFsVal);
    if ('mapValue' in v) return fromFsFields(v.mapValue.fields || {});
    return null;
  }

  function fromFsFields(fields = {}) {
    const out = {};
    Object.entries(fields).forEach(([k, v]) => { out[k] = fromFsVal(v); });
    return out;
  }

  async function fsGet(docPath) {
    const { token, projectId } = await getAuthInfo();
    const res = await fetch(
      `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/${docPath}`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`Firestore read failed (${res.status})`);
    const json = await res.json();
    return fromFsFields(json.fields || {});
  }

  async function fsSet(docPath, obj) {
    const { token, projectId } = await getAuthInfo();
    const fields = {};
    Object.entries(obj).forEach(([k, v]) => { if (v !== undefined) fields[k] = toFsVal(v); });
    const res = await fetch(
      `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/${docPath}`,
      {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ fields })
      }
    );
    if (!res.ok) throw new Error(`Firestore write failed (${res.status})`);
    return true;
  }

  async function fsAdd(collectionPath, obj) {
    const { token, projectId } = await getAuthInfo();
    const fields = {};
    Object.entries(obj).forEach(([k, v]) => { if (v !== undefined) fields[k] = toFsVal(v); });
    const res = await fetch(
      `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/${collectionPath}`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ fields })
      }
    );
    if (!res.ok) throw new Error(`Firestore create failed (${res.status})`);
    return await res.json();
  }
  

  async function fsList(collectionPath) {
    const { token, projectId } = await getAuthInfo();
    const res = await fetch(
      `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/${collectionPath}?pageSize=50`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    if (!res.ok) throw new Error(`Firestore list failed (${res.status})`);
    const json = await res.json();
    return (json.documents || []).map((d) => ({
      id: d.name.split('/').pop(),
      ...fromFsFields(d.fields || {})
    }));
  }

  /* ===== UI HELPERS ===== */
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

  /* ===== PRO STATUS & LOCAL/FIRESTORE DATA SYNC ===== */
  const boosts = new Map(); // groupId -> boostedUntil
  const boostCheckedAt = new Map();

  function isBoosted() {
    return (window.ErbiumStore?.groups || []).some((g) => Number(boosts.get(g.id) || 0) > Date.now());
  }

  // Can use Pro features: paid Pro, or member of a boosted group
  function isProActive() {
    return hasOwnPro() || (Boolean(state.me) && isBoosted());
  }

  function hasOwnPro() {
  if (!state.me) return false;
  if (state.me.isAdmin) return true;
  if (!state.me.premium) return false;

  if (state.me.premiumUntil && Date.now() > Number(state.me.premiumUntil)) {
    const uid = state.me.uid;
    const expiry = Number(state.me.premiumUntil);
    const key = `erbium_expiry_${uid}_${expiry}`;

    if (uid && !localStorage.getItem(key)) {
      if (typeof window.gtag === "function") {
        window.gtag("event", "premium_expired");
      }
      localStorage.setItem(key, "1");
    }

    return false;
  }

  return true;
}
  function syncGlobalProFlags() {
    const pro = isProActive();
    window.isPremiumUser = pro;
    window.ERBIUM_PREMIUM = pro;
    document.documentElement.classList.toggle('is-premium', pro);
    document.body.classList.toggle('is-premium', pro);
    try { localStorage.setItem('erbium_premium', pro ? 'true' : 'false'); } catch (_) {}
  }

  function requirePro(featureName) {
    if (isProActive()) return true;
    openUpgradeModal(`Upgrade to Erbium PRO to unlock ${featureName}.`);
    return false;
  }

  function localDataKey(uid) { return `erbium_pro_data_${uid}`; }

  async function saveUserProData() {
    const user = getUser();
    if (!user) return;
    try { localStorage.setItem(localDataKey(user.uid), JSON.stringify(state.data)); } catch (_) {}
    try { await fsSet(`proData/${user.uid}`, state.data); } catch (_) {}
  }

  function isEarlyBirdEligible() {
    const uid = getUser()?.uid || 'guest';
    if (hasOwnPro() || state.me?.usedEarlyBird || state.me?.premiumUntil) return false;
    try { if (localStorage.getItem(`erbium_eb_used_${uid}`) === '1') return false; } catch (_) {}
    return true;
  }

  function getPendingRequest() {
    const uid = getUser()?.uid || 'guest';
    try {
      const raw = localStorage.getItem(`erbium_pending_pro_${uid}`);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (hasOwnPro() || Date.now() - parsed.ts > 24 * 60 * 60 * 1000) {
        localStorage.removeItem(`erbium_pending_pro_${uid}`);
        return null;
      }
      return parsed;
    } catch (_) { return null; }
  }

  function getBoostsLeft() {
    if (!hasOwnPro()) return 0;
    const mk = currentMonthKey();
    const used = state.data.boostsUsedMonth === mk ? Number(state.data.boostsUsed || 0) : 0;
    return Math.max(0, 3 - used);
  }
/* ===== 1. HYBRID INIT (OLD WORKER PRO + NEW FIRESTORE PRO) ===== */
  const LEGACY_API = "https://erbiumapi.erbium-97.workers.dev/api/premium";
  const proUids = new Set();

  async function fetchWorkerJson(path) {
    try {
      const { token } = await getAuthInfo();
      const res = await fetch(`${LEGACY_API}${path}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (_) {
      return null;
    }
  }

  async function init() {
    const user = getUser();
    if (!user || state.loadedUid === user.uid) return;
    state.loadedUid = user.uid;

    // 1) Read BOTH old Worker Pro status AND new Firestore Pro status in parallel
    const [workerMe, profile, legacyUser] = await Promise.all([
      fetchWorkerJson('/me'),
      fsGet(`proProfiles/${user.uid}`).catch(() => null),
      fsGet(`users/${user.uid}`).catch(() => null)
    ]);

    const isAdmin = Boolean(
      ADMIN_UIDS.includes(user.uid) ||
      workerMe?.isAdmin ||
      profile?.isAdmin
    );

    const premiumUntil = Math.max(
      Number(workerMe?.premiumUntil || 0),
      Number(profile?.premiumUntil || 0),
      Number(legacyUser?.premiumUntil || 0)
    );
    const activeByDate = premiumUntil > Date.now();

    const noExpiry = (d) => Boolean((d?.premium || d?.isPro) && !d?.premiumUntil);

    const premiumFlag = Boolean(
      isAdmin ||
      workerMe?.premium ||
      activeByDate ||
      noExpiry(profile) ||
      noExpiry(legacyUser)
    );

    state.me = {
      uid: user.uid,
      premium: premiumFlag,
      premiumUntil: premiumUntil || null,
      usedEarlyBird: Boolean(profile?.usedEarlyBird || workerMe?.premiumUntil || premiumUntil > 0),
      isAdmin
    };
    if (premiumFlag) proUids.add(String(user.uid));

    // 2) Load user's Pro workspace data from Firestore (with local backup)
    let savedData = null;
    try { savedData = await fsGet(`proData/${user.uid}`); } catch (_) {}
    if (!savedData) {
      try { savedData = JSON.parse(localStorage.getItem(localDataKey(user.uid)) || 'null'); } catch (_) {}
    }
    if (savedData && typeof savedData === 'object') {
      state.data = {
        limits: savedData.limits || {},
        reminders: Array.isArray(savedData.reminders) ? savedData.reminders : [],
        boostsUsedMonth: savedData.boostsUsedMonth || '',
        boostsUsed: Number(savedData.boostsUsed || 0),
        receiptMonth: savedData.receiptMonth || '',
        receiptsUsed: Number(savedData.receiptsUsed || 0)
      };
    }

    syncGlobalProFlags();
    syncAllProBadges();

    const dock = document.getElementById('switcher-dock');
    if (dock && state.me.isAdmin && !document.getElementById('ex-admin-btn')) {
      const btn = document.createElement('button');
      btn.id = 'ex-admin-btn';
      btn.className = 'picker-btn icon-only';
      btn.title = 'Admin Panel';
      btn.textContent = '🛡️';
      btn.onclick = () => openAdminPayments();
      dock.prepend(btn);
    }

    const dueCount = state.data.reminders.filter((r) => !r.done && Number(r.due_at) <= Date.now()).length;
    if (dueCount > 0) toast(`⏰ You have ${dueCount} due reminder${dueCount > 1 ? 's' : ''}!`);
  }

  const checkedAt = new Map(); // uid -> last check time

  async function loadProProfiles(uids) {
    const now = Date.now();
    const need = uids.filter((u) => !proUids.has(u) && now - (checkedAt.get(u) || 0) > 5 * 60 * 1000);
    if (!need.length) return;
    need.forEach((u) => checkedAt.set(u, now));

    try {
      const { token, projectId } = await getAuthInfo();
      const root = `projects/${projectId}/databases/(default)/documents`;

      for (let i = 0; i < need.length; i += 100) {
        const res = await fetch(`https://firestore.googleapis.com/v1/${root}:batchGet`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ documents: need.slice(i, i + 100).map((u) => `${root}/proProfiles/${u}`) })
        });
        if (!res.ok) throw new Error(`batchGet failed (${res.status})`);

        (await res.json()).forEach(({ found }) => {
          if (!found) return;
          const p = fromFsFields(found.fields || {});
          if ((p.premium || p.isPro) && (!p.premiumUntil || Number(p.premiumUntil) > Date.now())) {
            proUids.add(found.name.split('/').pop());
          }
        });
      }
    } catch (_) {
      need.forEach((u) => checkedAt.delete(u)); // retry next time
    }
  }

  async function loadBoosts() {
    const now = Date.now();
    const need = (window.ErbiumStore?.groups || []).map((g) => g.id)
      .filter((id) => now - (boostCheckedAt.get(id) || 0) > 5 * 60 * 1000);
    if (!need.length) return;
    need.forEach((id) => boostCheckedAt.set(id, now));

    try {
      const { token, projectId } = await getAuthInfo();
      const root = `projects/${projectId}/databases/(default)/documents`;

      for (let i = 0; i < need.length; i += 100) {
        const res = await fetch(`https://firestore.googleapis.com/v1/${root}:batchGet`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ documents: need.slice(i, i + 100).map((id) => `${root}/proBoosts/${id}`) })
        });
        if (!res.ok) throw new Error(`batchGet failed (${res.status})`);

        (await res.json()).forEach(({ found }) => {
          if (!found) return;
          const b = fromFsFields(found.fields || {});
          boosts.set(found.name.split('/').pop(), Number(b.boostedUntil || 0));
        });
      }
    } catch (_) {
      need.forEach((id) => boostCheckedAt.delete(id));
    }
  }

  // Restore Pro badges for ALL group members (from Worker + Firestore)
  async function syncAllProBadges() {
    await loadBoosts();
    if (state.me) syncGlobalProFlags();

    const store = window.ErbiumStore || {};
    const uids = new Set();
    if (store.me?.uid) uids.add(String(store.me.uid));
    if (getUser()?.uid) uids.add(String(getUser().uid));
    (store.groups || []).forEach((g) => (g.members || []).forEach((u) => uids.add(String(u))));
    if (!uids.size) return;

    const workerRes = await fetchWorkerJson(`/badges?ids=${encodeURIComponent([...uids].join(','))}`);
    if (Array.isArray(workerRes?.premium)) {
      workerRes.premium.forEach((u) => proUids.add(String(u)));
    }
    if (hasOwnPro() && getUser()?.uid) proUids.add(String(getUser().uid));

    // Also check new Firestore proProfiles for group members
    await loadProProfiles([...uids]);

    paintProBadges();
  }
  window.addEventListener('erbium:sync', () => syncAllProBadges());
  
  /* ===== 2. PRO HUB ===== */
  function openProHub() {
    const pro = isProActive();
    const own = hasOwnPro();
    const pending = !own ? getPendingRequest() : null;
    const until = state.me?.premiumUntil
      ? new Date(state.me.premiumUntil).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
      : (state.me?.isAdmin ? 'Admin Lifetime' : 'Active');
    const rb = getRegionBilling();
  const priceHint = isEarlyBirdEligible()
    ? `${fmtPrice(rb.plans.early_bird.price, rb.sym)} first month`
    : `${fmtPrice(rb.plans.monthly.price, rb.sym)}/mo`; ? '₹19 first month' : '₹29/mo';
    const uid = getUser()?.uid || '';

    const modal = showModal(`
      <h2>Erbium Exclusive <span class="ex-badge">✦ PRO</span></h2>
      <p class="ex-muted" style="margin-bottom:12px;">
        ${pro && !own
          ? 'Pro unlocked by a Squad Boost in your group'
          : pro
          ? `Pro Active (${esc(until)}) · Squad Boosts left: <b>${getBoostsLeft()}</b>`
          : 'Unlock Pro for 6 Animated Worlds, mascots & smart finance tools.'}
      </p>
      ${pending ? `
        <div class="ex-pending-banner">
          <b>⏳ Verification in Progress</b>
          <span>Plan: ${esc(pending.planName)} (${esc(pending.currencySym || rb.sym)}${pending.amount}) · ${esc(pending.refLabel || 'UTR')}: ${esc(pending.utr)}<br/>Your Premium will be credited within 24 hours.</span>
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
      ${state.me?.isAdmin ? `<button id="ex-hub-admin" class="ex-btn" style="width:100%;margin-bottom:8px;">🛡️ Open Admin Panel</button>` : ''}
      ${!own ? `<button id="ex-hub-upgrade" class="ex-btn ex-primary" style="width:100%;">Upgrade to PRO (${priceHint})</button>` : ''}
      ${uid ? `<button id="ex-copy-uid" class="ex-btn" style="width:100%;margin-top:8px;font-size:0.74rem;opacity:0.85;">Copy My UID (${esc(uid.slice(0, 10))}…)</button>` : ''}
    `);

    modal.querySelector('[data-hub="scan"]').onclick = () => openBillScanner();
    modal.querySelector('[data-hub="themes"]').onclick = () => openThemePicker();
    modal.querySelector('[data-hub="guard"]').onclick = () => openSpendingGuard();
    modal.querySelector('[data-hub="reminders"]').onclick = () => openReminders();
    modal.querySelector('[data-hub="boost"]').onclick = () => openSquadBoost();
    modal.querySelector('[data-hub="wrapped"]').onclick = () => openWrapped();

    const admBtn = modal.querySelector('#ex-hub-admin');
    if (admBtn) admBtn.onclick = () => openAdminPayments();
    const upg = modal.querySelector('#ex-hub-upgrade');
    if (upg) upg.onclick = () => openUpgradeModal();
    const uidBtn = modal.querySelector('#ex-copy-uid');
    if (uidBtn) {
      uidBtn.onclick = async () => {
        try { await navigator.clipboard.writeText(uid); toast('UID copied! Paste it in ADMIN_UIDS if needed.'); }
        catch { prompt('Your Firebase UID:', uid); }
      };
    }
  }

  /* ===== 2A. AI BILL SCANNER (100% FREE CLIENT-SIDE OCR VIA TESSERACT.JS) ===== */
  function loadTesseract() {
    if (window.Tesseract) return Promise.resolve(window.Tesseract);
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js';
      s.onload = () => resolve(window.Tesseract);
      s.onerror = () => reject(new Error('Could not load OCR engine. Check internet connection.'));
      document.head.appendChild(s);
    });
  }

  function parseReceiptText(rawText) {
    const lines = rawText.split(/\r?\n/).map((l) => l.trim()).filter((l) => l.length > 1);
    const merchant = lines.find((l) => /[A-Za-z]{3,}/.test(l) && !/invoice|receipt|tax|gst|date|bill/i.test(l)) || lines[0] || 'Receipt';
    const dateMatch = rawText.match(/\b(\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{2,4})\b/);
    const date = dateMatch ? dateMatch[1] : new Date().toLocaleDateString('en-IN');

    // Find Grand Total / Net Payable line first, else largest sensible rupee amount
    let total = 0;
    const totalLine = lines.find((l) => /(grand\s*total|net\s*payable|total\s*amount|amount\s*due|total|payable)/i.test(l) && /\d/.test(l));
    if (totalLine) {
      const nums = totalLine.match(/\d[\d,]*(\.\d{1,2})?/g);
      if (nums) total = parseFloat(nums[nums.length - 1].replace(/,/g, '')) || 0;
    }
    if (!total) {
      const allNums = (rawText.match(/(?:₹|Rs\.?|INR)?\s*\d{1,6}(?:\.\d{2})?\b/gi) || [])
        .map((n) => parseFloat(n.replace(/[^0-9.]/g, '')))
        .filter((n) => !isNaN(n) && n > 0 && n < 500000);
      if (allNums.length) total = Math.max(...allNums);
    }

    // Extract line items ending with a price
    const items = [];
    for (const l of lines) {
      if (/(total|subtotal|gst|cgst|sgst|tax|discount|round\s*off|change|cash|upi)/i.test(l)) continue;
      const m = l.match(/^(.{3,36}?)\s+(?:₹|Rs\.?)?\s*(\d{1,5}(?:\.\d{1,2})?)$/);
      if (m) {
        const price = parseFloat(m[2]);
        if (price > 0 && price <= (total || 100000)) {
          items.push({ name: m[1].replace(/[^A-Za-z0-9\s\-&]/g, '').trim(), price });
        }
      }
    }
    return { merchant, date, total: Number(total.toFixed(2)), items: items.slice(0, 12) };
  }

  function openBillScanner() {
    if (!requirePro('AI Bill Scanner')) return;
    const modal = showModal(`
      <h2>📸 AI Bill Scanner</h2>
      <p class="ex-muted">Upload a clear receipt photo (JPG/PNG/WebP). Runs privately right on your device — zero server errors.</p>
      <input id="ex-scan-file" type="file" accept="image/*" class="ex-input" style="margin-bottom:10px;">
      <button id="ex-scan-go" class="ex-btn ex-primary" style="width:100%;">Scan Receipt</button>
      <div id="ex-scan-res" style="margin-top:12px;"></div>
    `);
    const btn = modal.querySelector('#ex-scan-go');
    const out = modal.querySelector('#ex-scan-res');

    btn.onclick = async () => {
      const file = modal.querySelector('#ex-scan-file').files?.[0];
      if (!file) return toast('Please choose a receipt photo first', 'error');
      btn.disabled = true;
      btn.textContent = 'Loading OCR engine…';
      out.innerHTML = `<div class="ex-card"><span class="ex-muted">Preparing scanner (first scan takes ~5 seconds)…</span></div>`;
      try {
        const Tesseract = await loadTesseract();
        const result = await Tesseract.recognize(file, 'eng', {
          logger: (m) => {
            if (m.status === 'recognizing text') {
              const pct = Math.round((m.progress || 0) * 100);
              btn.textContent = `Scanning… ${pct}%`;
            }
          }
        });
        const parsed = parseReceiptText(result?.data?.text || '');
        out.innerHTML = `
          <div class="ex-card">
            <div><b>Merchant:</b> ${esc(parsed.merchant)}</div>
            <div><b>Date:</b> ${esc(parsed.date)} | <b>Total:</b> ₹${parsed.total}</div>
            ${parsed.items.length
              ? `<ul style="margin:8px 0 0;padding-left:18px;font-size:0.82rem;">${parsed.items.map((i) => `<li>${esc(i.name)} — ₹${i.price}</li>`).join('')}</ul>`
              : '<p class="ex-muted" style="margin:6px 0 0;">No separate line items matched — total detected above.</p>'}
            <button type="button" id="ex-scan-copy" class="ex-btn ex-primary" style="width:100%;margin-top:10px;">Copy Total (₹${parsed.total})</button>
          </div>
        `;
        out.querySelector('#ex-scan-copy').onclick = async () => {
          try { await navigator.clipboard.writeText(String(parsed.total)); toast(`Copied ₹${parsed.total}`); }
          catch { prompt('Total amount:', String(parsed.total)); }
        };
      } catch (e) {
        toast(e.message || 'Scan failed — try a clearer photo', 'error');
        out.innerHTML = '';
      } finally {
        btn.disabled = false;
        btn.textContent = 'Scan Receipt';
      }
    };
  }

  /* ===== 2B. SPENDING GUARD (FIRESTORE) ===== */
  function collectCurrentMonthExpenses() {
    const store = window.ErbiumStore || {};
    const all = [
      ...(store.personalExpenses || []),
      ...(store.personal || []),
      ...(store.expenses || [])
    ];
    const now = new Date();
    return all.filter((e) => {
      const dt = new Date(e.createdAt || e.date || e.ts || Date.now());
      return dt.getMonth() === now.getMonth() && dt.getFullYear() === now.getFullYear();
    });
  }

  function openSpendingGuard() {
    if (!requirePro('Spending Guard')) return;
    const limitsObj = state.data.limits || {};
    const monthExps = collectCurrentMonthExpenses();

    const rows = Object.entries(limitsObj).map(([cat, limit]) => {
      const spent = monthExps
        .filter((e) => `${e.category || ''} ${e.title || ''} ${e.note || ''}`.toLowerCase().includes(cat.toLowerCase()))
        .reduce((s, e) => s + Number(e.amount || 0), 0);
      const pct = limit > 0 ? Math.min(100, Math.round((spent / limit) * 100)) : 0;
      const level = spent > limit ? 'Exceeded' : (pct >= 80 ? 'Warning' : 'Safe');
      const color = level === 'Exceeded' ? 'var(--neg)' : (level === 'Warning' ? 'var(--warn)' : 'var(--pos)');
      return `
        <div class="ex-card">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <b style="text-transform:capitalize;">${esc(cat)}</b>
            <span style="font-size:0.75rem;font-weight:800;color:${color};">${level} (${pct}%)</span>
          </div>
          <div class="ex-muted" style="margin:4px 0 6px;">₹${spent.toFixed(0)} / ₹${Number(limit).toFixed(0)} this month</div>
          <div style="height:6px;border-radius:999px;background:rgba(255,255,255,0.1);overflow:hidden;">
            <div style="height:100%;width:${pct}%;background:${color};"></div>
          </div>
        </div>
      `;
    });

    const modal = showModal(`
      <h2>🛡️ Spending Guard</h2>
      <div class="ex-card" style="margin-bottom:12px;">
        <input id="ex-lim-cat" class="ex-input" placeholder="Category (e.g. food, travel, fun)" style="margin-bottom:8px;">
        <input id="ex-lim-amt" class="ex-input" type="number" placeholder="Monthly limit in ₹ (0 = remove)" style="margin-bottom:8px;">
        <button id="ex-lim-save" class="ex-btn ex-primary" style="width:100%;">Save Limit</button>
      </div>
      <div>${rows.length ? rows.join('') : '<p class="ex-muted">No spending limits set yet. Add one above!</p>'}</div>
    `);

    modal.querySelector('#ex-lim-save').onclick = async () => {
      const cat = modal.querySelector('#ex-lim-cat').value.trim().toLowerCase();
      const limit = Number(modal.querySelector('#ex-lim-amt').value);
      if (!cat) return toast('Enter a category name', 'error');
      if (isNaN(limit) || limit < 0) return toast('Enter a valid amount', 'error');
      if (limit === 0) delete state.data.limits[cat];
      else state.data.limits[cat] = limit;
      await saveUserProData();
      toast(limit === 0 ? `Removed ${cat} limit` : `Saved ₹${limit} limit for ${cat}`);
      openSpendingGuard();
    };
  }

  /* ===== 2C. REMINDERS (FIRESTORE) ===== */
  function openReminders() {
    if (!requirePro('Reminders')) return;
    const activeList = (state.data.reminders || [])
      .filter((r) => !r.done)
      .sort((a, b) => Number(a.due_at) - Number(b.due_at));

    const modal = showModal(`
      <h2>⏰ Reminders</h2>
      <div class="ex-card" style="margin-bottom:12px;">
        <input id="ex-rem-txt" class="ex-input" placeholder="e.g. Settle Goa trip bill / Pay hostel fee" style="margin-bottom:8px;">
        <input id="ex-rem-due" class="ex-input" type="datetime-local" style="margin-bottom:8px;">
        <button id="ex-rem-add" class="ex-btn ex-primary" style="width:100%;">Add Reminder</button>
      </div>
      <div id="ex-rem-list">
        ${activeList.length ? '' : '<p class="ex-muted">No active reminders right now.</p>'}
      </div>
    `);

    const list = modal.querySelector('#ex-rem-list');
    activeList.forEach((r) => {
      const card = document.createElement('div');
      card.className = 'ex-card';
      const overdue = Number(r.due_at) <= Date.now();
      card.innerHTML = `
        <div><b>${esc(r.text)}</b> ${overdue ? '<span style="color:var(--neg);font-size:0.72rem;font-weight:800;">• DUE</span>' : ''}</div>
        <div class="ex-muted">${new Date(Number(r.due_at)).toLocaleString('en-IN')}</div>
        <button class="ex-btn ex-primary" style="margin-top:8px;">Mark Done</button>
      `;
      card.querySelector('button').onclick = async () => {
        state.data.reminders = state.data.reminders.filter((x) => x.id !== r.id);
        await saveUserProData();
        toast('Reminder completed');
        openReminders();
      };
      list.appendChild(card);
    });

    modal.querySelector('#ex-rem-add').onclick = async () => {
      const text = modal.querySelector('#ex-rem-txt').value.trim();
      const dueVal = modal.querySelector('#ex-rem-due').value;
      const due_at = dueVal ? new Date(dueVal).getTime() : 0;
      if (!text || !due_at) return toast('Enter both reminder text and date/time', 'error');
      state.data.reminders.push({
        id: `rem_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        text,
        due_at,
        done: false
      });
      await saveUserProData();
      toast('Reminder saved');
      openReminders();
    };
  }

  /* ===== 2D. SQUAD BOOST (FIRESTORE) ===== */
  async function openSquadBoost() {
    if (!hasOwnPro()) return openUpgradeModal('Only paid Pro members can boost a group.');
    const groups = window.ErbiumStore?.groups || [];
    const boostsLeft = getBoostsLeft();

    const modal = showModal(`
      <h2>🚀 Squad Boost</h2>
      <p class="ex-muted">Boosts left this month: <b>${boostsLeft}</b> (highlights &amp; unlocks Pro badge perk for a squad for 7 days)</p>
      <div id="ex-boost-list">
        ${groups.length
          ? groups.map((g) => `
            <div class="ex-card" style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
              <div>
                <b>${esc(g.name || g.id)}</b>
                <div class="ex-muted" id="ex-bstat-${esc(g.id)}" style="font-size:0.72rem;">Checking status…</div>
              </div>
              <button class="ex-btn ex-primary" data-boost-gid="${esc(g.id)}">Boost 🚀</button>
            </div>`).join('')
          : '<p class="ex-muted">Create or open a Group first, then come back to boost it.</p>'}
      </div>
    `);

    // Load boost status from Firestore for each group
    groups.forEach(async (g) => {
      const stEl = modal.querySelector(`#ex-bstat-${CSS.escape(g.id)}`);
      try {
        const b = await fsGet(`proBoosts/${g.id}`);
        if (b && Number(b.boostedUntil) > Date.now()) {
          const days = Math.ceil((Number(b.boostedUntil) - Date.now()) / (24 * 60 * 60 * 1000));
          if (stEl) stEl.textContent = `⚡ Boosted (${days}d left)`;
        } else if (stEl) {
          stEl.textContent = 'Ready to boost';
        }
      } catch (_) {
        if (stEl) stEl.textContent = 'Ready to boost';
      }
    });

    modal.querySelectorAll('[data-boost-gid]').forEach((btn) => {
      btn.onclick = async () => {
        if (getBoostsLeft() <= 0) return toast('No boosts left this month (resets next month)', 'error');
        const gid = btn.dataset.boostGid;
        btn.disabled = true;
        btn.textContent = 'Boosting…';
        try {
          const mk = currentMonthKey();
          const until = Date.now() + 7 * 24 * 60 * 60 * 1000;
          await fsSet(`proBoosts/${gid}`, {
            groupId: gid,
            boostedBy: getUser()?.uid || '',
            boostedUntil: until,
            updatedAt: Date.now()
          });
          boosts.set(gid, until);
          state.data.boostsUsed = state.data.boostsUsedMonth === mk ? Number(state.data.boostsUsed || 0) + 1 : 1;
          state.data.boostsUsedMonth = mk;
          await saveUserProData();
          toast('Group boosted for 7 days! 🚀');
          openSquadBoost();
        } catch (e) {
          toast('Publish Firestore rules for proBoosts first', 'error');
          btn.disabled = false;
          btn.textContent = 'Boost 🚀';
        }
      };
    });
  }

  /* ===== 2E. ERBIUM WRAPPED (LIVE ANALYTICS FROM USER DATA) ===== */
  function openWrapped() {
    if (!requirePro('Erbium Wrapped')) return;
    const store = window.ErbiumStore || {};
    const monthName = new Date().toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
    const exps = collectCurrentMonthExpenses();
    const total = exps.reduce((s, e) => s + Number(e.amount || 0), 0);
    const count = exps.length;
    const biggest = exps.reduce((mx, e) => (Number(e.amount || 0) > Number(mx?.amount || 0) ? e : mx), null);
    const avg = count ? total / count : 0;

    // Fallback: also read visible monthly spend card if store didn't expose array
    let displayTotal = total;
    if (count === 0) {
      const amtEl = document.querySelector('#app .ticket .big, #app .ticket .amount, #app [id*="total-spend"]');
      const parsed = amtEl ? parseFloat((amtEl.textContent || '').replace(/[^0-9.]/g, '')) : 0;
      if (parsed > 0) displayTotal = parsed;
    }

    const catTotals = {};
    exps.forEach((e) => {
      const c = (e.category || 'General').toString();
      catTotals[c] = (catTotals[c] || 0) + Number(e.amount || 0);
    });
    const topCat = Object.entries(catTotals).sort((a, b) => b[1] - a[1])[0];

    const summaryText = `📊 My Erbium Wrapped (${monthName})\n• Total Spend: ₹${displayTotal.toFixed(2)}\n• Entries: ${count}\n• Active Groups: ${(store.groups || []).length}${biggest ? `\n• Biggest Spend: ${biggest.title || biggest.note || 'Expense'} (₹${biggest.amount})` : ''}`;

    const modal = showModal(`
      <h2>📊 Erbium Wrapped</h2>
      <p class="ex-muted">${esc(monthName)} • Live Financial Snapshot</p>
      <div class="ex-card" style="display:grid;gap:8px;margin-bottom:12px;">
        <div style="display:flex;justify-content:space-between;"><span class="ex-muted">Total Spend</span><b>₹${displayTotal.toFixed(2)}</b></div>
        <div style="display:flex;justify-content:space-between;"><span class="ex-muted">Recorded Entries</span><b>${count}</b></div>
        <div style="display:flex;justify-content:space-between;"><span class="ex-muted">Avg per Entry</span><b>₹${avg.toFixed(0)}</b></div>
        <div style="display:flex;justify-content:space-between;"><span class="ex-muted">Active Squads</span><b>${(store.groups || []).length}</b></div>
        ${topCat ? `<div style="display:flex;justify-content:space-between;"><span class="ex-muted">Top Category</span><b style="text-transform:capitalize;">${esc(topCat[0])} (₹${topCat[1].toFixed(0)})</b></div>` : ''}
        ${biggest ? `<div style="display:flex;justify-content:space-between;"><span class="ex-muted">Biggest Expense</span><b>${esc(biggest.title || biggest.note || 'Item')} (₹${biggest.amount})</b></div>` : ''}
      </div>
      <button type="button" id="ex-wrap-copy" class="ex-btn ex-primary" style="width:100%;">Share / Copy Wrapped Summary</button>
    `);

    modal.querySelector('#ex-wrap-copy').onclick = async () => {
      try { await navigator.clipboard.writeText(summaryText); toast('Wrapped summary copied!'); }
      catch { prompt('Copy your Wrapped:', summaryText); }
    };
  }

  /* ===== 3. UPGRADE + FAMPAY UPI QR + 12-DIGIT UTR + 24-HOUR CONFIRMATION ===== */
 function openUpgradeModal(reason = '') {
  const rb = getRegionBilling();
  const eligibleEB = isEarlyBirdEligible();
  const pending = getPendingRequest();
  const visiblePlans = eligibleEB
    ? [rb.plans.early_bird, rb.plans.quarterly, rb.plans.yearly]
    : [rb.plans.monthly, rb.plans.quarterly, rb.plans.yearly];

  const modal = showModal(`
    <h2>Erbium Exclusive <span class="ex-badge">✦ PRO</span></h2>
    <p class="ex-muted" style="font-size:0.74rem;margin:0 0 8px;">Region: <b>${esc(rb.label)}</b></p>
    ${reason ? `<p class="ex-muted" style="color:var(--warn)!important;margin-bottom:8px;">${esc(reason)}</p>` : ''}
    ${pending ? `
      <div class="ex-pending-banner">
        <b>⏳ Previous Payment Submitted</b>
        <span>${esc(pending.refLabel || 'Ref')} ${esc(pending.utr)} (${esc(pending.currencySym || rb.sym)}${pending.amount}) is being verified. Premium credits within 24 hours.</span>
      </div>
    ` : ''}
    <ul class="ex-perks">
      <li><b>6 Animated Worlds &amp; Mascots:</b> Obsidian, Volt, Frost, Raghav, Victor &amp; Multiverse</li>
      <li>Unlimited receipt exports &amp; metallic ✦ PRO badge</li>
      <li>AI Bill Scanner &amp; 7-day Squad Boost</li>
      <li>Spending Guard, Reminders &amp; Live Wrapped</li>
    </ul>
    <div class="ex-plans ex-plans-3">
      ${visiblePlans.map((p) => `
        <button class="ex-plan ${p.key === 'early_bird' ? 'ex-plan-highlight' : ''}" data-plan="${p.key}">
          ${p.tag ? `<em class="ex-plan-tag">${p.tag}</em>` : ''}
          <b>${p.name}</b>
          <span>${p.regularPrice ? `<s class="ex-strike">${fmtPrice(p.regularPrice, rb.sym)}</s> ` : ''}${fmtPrice(p.price, rb.sym)}</span>
          <small>${p.sub}</small>
        </button>
      `).join('')}
    </div>
    <p class="ex-muted" style="font-size:0.72rem;text-align:center;margin:8px 0 0;">
      ${rb.isIndia
        ? (eligibleEB ? 'Early Bird (₹19) is valid once for first-time Pro members. Standard renewal is ₹29/month.' : 'Pay securely via FamPay or any UPI app. Activated within 24 hours after UTR submission.')
        : (eligibleEB ? `Launch Offer (${fmtPrice(rb.plans.early_bird.price, rb.sym)}) is valid once for first-time Pro members. Standard renewal is ${fmtPrice(rb.plans.monthly.price, rb.sym)}/month.` : `Pay via ${INTL_PAYMENT_LABEL}. Activated within 24 hours after verification.`)}
    </p>
  `);

  modal.querySelectorAll('.ex-plan').forEach((btn) => {
    btn.onclick = () => rb.isIndia ? startUpiPayment(btn.dataset.plan) : startIntlPayment(btn.dataset.plan);
  });
}

function startUpiPayment(planKey) {
  const rb = REGIONAL_PLANS.IN;
  const plan = rb.plans[planKey] || rb.plans.monthly;
  const user = getUser();
  const uid = user?.uid || 'guest';

  if (!FAMPAY_UPI_ID || FAMPAY_UPI_ID === 'YOUR_FAMPAY_ID@fam') {
    toast('Set your FamPay UPI ID in premium-ui.js line 4 first!', 'error');
    return;
  }

  const note = `ErbiumPro-${plan.key}-${uid.slice(0, 6)}`;
  const upiLink = `upi://pay?pa=${encodeURIComponent(FAMPAY_UPI_ID)}&pn=${encodeURIComponent(FAMPAY_MERCHANT_NAME)}&am=${plan.price}&cu=INR&tn=${encodeURIComponent(note)}`;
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
      <button type="button" id="ex-copy-upi-id" class="ex-btn" style="width:100%;">Copy UPI ID</button>
    </div>
    <h3 style="margin:14px 0 6px;font-size:0.9rem;">Enter 12-Digit UTR Number</h3>
    <input id="ex-utr" class="ex-input" maxlength="12" inputmode="numeric" placeholder="e.g. 435612345678" style="margin-bottom:10px;">
    <button id="ex-utr-submit" class="ex-btn ex-primary" style="width:100%;">Submit UTR &amp; Confirm Payment</button>
  `);

  const qrBox = modal.querySelector('#ex-qr-box');
  if (qrBox) {
    if (window.QRCode) {
      new QRCode(qrBox, { text: upiLink, width: 176, height: 176 });
    } else {
      qrBox.innerHTML = `<img src="https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(upiLink)}" alt="FamPay UPI QR" width="176" height="176" style="border-radius:10px;display:block;margin:0 auto;" />`;
    }
  }

  modal.querySelector('#ex-copy-upi-id').onclick = async () => {
    try { await navigator.clipboard.writeText(FAMPAY_UPI_ID); toast('UPI ID copied!'); }
    catch { prompt('Copy UPI ID:', FAMPAY_UPI_ID); }
  };

  const submitBtn = modal.querySelector('#ex-utr-submit');
  submitBtn.onclick = async () => {
    const utr = modal.querySelector('#ex-utr').value.trim();
    if (!/^\d{12}$/.test(utr)) return toast('Please enter a valid 12-digit UTR number', 'error');

    let usedUtrs = [];
    try { usedUtrs = JSON.parse(localStorage.getItem('erbium_used_utrs') || '[]'); } catch (_) {}
    if (usedUtrs.includes(utr)) return toast('This UTR number has already been submitted.', 'error');

    submitBtn.disabled = true;
    submitBtn.textContent = 'Submitting…';
    try {
      await fsAdd('proRequests', {
        uid, email: user?.email || '', planKey: plan.key, planName: plan.name,
        amount: plan.price, days: plan.days, utr, upiId: FAMPAY_UPI_ID,
        origin: 'IN', currency: 'INR', currencySym: '₹', paymentMethod: 'upi', refLabel: 'UTR',
        status: 'pending', createdAt: Date.now()
      });
      if (typeof window.gtag === "function") {
        window.gtag("event", "premium_payment_submitted", {
          plan_name: plan.name, amount: plan.price, currency: 'INR', origin: 'IN', duration_days: plan.days
        });
      }
    } catch (e) {
      console.warn('proRequests Firestore save:', e.message);
      toast('Could not submit. Please try again, and do not pay twice.', 'error');
      submitBtn.disabled = false;
      submitBtn.textContent = 'Submit UTR & Confirm Payment';
      return;
    }

    try {
      usedUtrs.unshift(utr);
      localStorage.setItem('erbium_used_utrs', JSON.stringify(usedUtrs.slice(0, 30)));
      if (plan.key === 'early_bird') localStorage.setItem(`erbium_eb_used_${uid}`, '1');
      localStorage.setItem(`erbium_pending_pro_${uid}`, JSON.stringify({
        planKey: plan.key, planName: plan.name, amount: plan.price, days: plan.days,
        utr, currencySym: '₹', refLabel: 'UTR', ts: Date.now()
      }));
    } catch (_) {}

    openUtrConfirmationModal(plan, utr, rb);
  };
}

function startIntlPayment(planKey) {
  const rb = getRegionBilling();
  const plan = rb.plans[planKey] || rb.plans.monthly;
  const user = getUser();
  const uid = user?.uid || 'guest';
  const priceStr = fmtPrice(plan.price, rb.sym);

  if (!INTL_PAYMENT_LINK) {
    const modal = showModal(`
      <h2>🌍 International Checkout</h2>
      <p class="ex-muted">
        Selected: <b>${esc(plan.name)}</b> (${plan.days} days) · <b>${esc(priceStr)} ${esc(rb.code)}</b>
      </p>
      <div class="ex-card" style="margin:12px 0;">
        <b>Card &amp; PayPal checkout is being activated for ${esc(rb.label)}.</b>
        <p class="ex-muted" style="margin:6px 0 0;">Enter your email below and we will send your direct payment link within 24 hours.</p>
      </div>
      <input id="ex-intl-email" class="ex-input" type="email" value="${esc(user?.email || '')}" placeholder="you@example.com" style="margin-bottom:10px;">
      <button id="ex-intl-req" class="ex-btn ex-primary" style="width:100%;">Request Payment Link</button>
    `);
    const btn = modal.querySelector('#ex-intl-req');
    btn.onclick = async () => {
      const email = modal.querySelector('#ex-intl-email').value.trim();
      if (!email || !email.includes('@')) return toast('Enter a valid email address', 'error');
      btn.disabled = true; btn.textContent = 'Sending request…';
      try {
        await fsAdd('proRequests', {
          uid, email, planKey: plan.key, planName: plan.name, amount: plan.price, days: plan.days,
          utr: `LINK-REQ-${email}`, origin: rb.origin, currency: rb.code, currencySym: rb.sym,
          paymentMethod: 'intl_link_request', refLabel: 'Email', status: 'pending', createdAt: Date.now()
        });
        toast('Request sent! We will email your checkout link soon.');
        closeModal();
      } catch (e) {
        toast('Could not submit request. Try again.', 'error');
        btn.disabled = false; btn.textContent = 'Request Payment Link';
      }
    };
    return;
  }

  const cleanBase = INTL_PAYMENT_LINK.replace(/\/+$/, '');
  const payUrl = /paypal\.me/i.test(cleanBase) ? `${cleanBase}/${plan.price}${rb.code}` : cleanBase;

  const modal = showModal(`
    <h2>🌍 Pay via ${esc(INTL_PAYMENT_LABEL)}</h2>
    <p class="ex-muted">
      Selected: <b>${esc(plan.name)}</b> (${plan.days} days)<br/>
      Amount: <b>${esc(priceStr)} ${esc(rb.code)}</b> · Region: ${esc(rb.label)}
    </p>
    <a class="ex-btn ex-primary" href="${esc(payUrl)}" target="_blank" rel="noopener" style="width:100%;text-align:center;text-decoration:none;display:block;margin:12px 0;">
      Pay ${esc(priceStr)} via ${esc(INTL_PAYMENT_LABEL)} ↗
    </a>
    <h3 style="margin:14px 0 6px;font-size:0.9rem;">Enter Payment / Transaction ID</h3>
    <input id="ex-intl-ref" class="ex-input" maxlength="40" placeholder="e.g. PayPal / Receipt ID" style="margin-bottom:10px;">
    <button id="ex-intl-submit" class="ex-btn ex-primary" style="width:100%;">Submit Receipt ID &amp; Confirm</button>
  `);

  const submitBtn = modal.querySelector('#ex-intl-submit');
  submitBtn.onclick = async () => {
    const ref = modal.querySelector('#ex-intl-ref').value.trim();
    if (!/^[A-Za-z0-9._-]{6,40}$/.test(ref)) return toast('Enter a valid Transaction / Receipt ID (min 6 chars)', 'error');

    submitBtn.disabled = true; submitBtn.textContent = 'Submitting…';
    try {
      await fsAdd('proRequests', {
        uid, email: user?.email || '', planKey: plan.key, planName: plan.name,
        amount: plan.price, days: plan.days, utr: ref,
        origin: rb.origin, currency: rb.code, currencySym: rb.sym,
        paymentMethod: 'international', refLabel: 'Txn ID', status: 'pending', createdAt: Date.now()
      });
      if (typeof window.gtag === "function") {
        window.gtag("event", "premium_payment_submitted", {
          plan_name: plan.name, amount: plan.price, currency: rb.code, origin: rb.origin, duration_days: plan.days
        });
      }
    } catch (e) {
      toast('Could not submit. Please try again, and do not pay twice.', 'error');
      submitBtn.disabled = false; submitBtn.textContent = 'Submit Receipt ID & Confirm';
      return;
    }

    try {
      if (plan.key === 'early_bird') localStorage.setItem(`erbium_eb_used_${uid}`, '1');
      localStorage.setItem(`erbium_pending_pro_${uid}`, JSON.stringify({
        planKey: plan.key, planName: plan.name, amount: plan.price, days: plan.days,
        utr: ref, currencySym: rb.sym, refLabel: 'Txn ID', ts: Date.now()
      }));
    } catch (_) {}

    openUtrConfirmationModal(plan, ref, rb);
  };
}

function openUtrConfirmationModal(plan, utr, rb = getRegionBilling()) {
  const modal = showModal(`
    <div class="ex-confirm-wrap">
      <div class="ex-confirm-icon">✓</div>
      <h2 style="justify-content:center;margin:8px 0 6px;">Payment Submitted!</h2>
      <p class="ex-confirm-lead">
        Your <b>Erbium Premium</b> will be credited to your account within the <b>next 24 hours</b> once verified.
      </p>
      <div class="ex-card ex-confirm-receipt">
        <div><span>Plan</span><b>${esc(plan.name)} (${plan.days} days)</b></div>
        <div><span>Amount</span><b>${esc(fmtPrice(plan.price, rb.sym))} ${esc(rb.code)}</b></div>
        <div><span>${rb.isIndia ? 'UTR Number' : 'Transaction ID'}</span><b>${esc(utr)}</b></div>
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

  /* ===== 4. THEME PICKER REDIRECT ===== */
  function openThemePicker() {
    closeModal();
    if (window.ErbiumWorlds?.openWorldsModal) window.ErbiumWorlds.openWorldsModal();
  }

  /* ===== 5. ADMIN PANEL (100% FIRESTORE) ===== */
  async function openAdminPayments() {
    if (!state.me?.isAdmin) return toast('Admin access required', 'error');
    let pendingReqs = [];
    try {
      const all = await fsList('proRequests');
      pendingReqs = all.filter((r) => r.status === 'pending').sort((a, b) => Number(b.createdAt || 0) - Number(a.createdAt || 0));
    } catch (e) {
      toast('Publish updated firestore.rules to view pending UTRs', 'error');
    }

    const modal = showModal(`
      <h2>🛡️ Admin Control Panel</h2>
      <div class="ex-card" style="margin-bottom:14px;">
        <h3 style="margin:0 0 8px;">Grant / Revoke User Pro</h3>
        <input id="ex-adm-uid" class="ex-input" placeholder="Paste User Firebase UID" style="margin-bottom:8px;">
        <input id="ex-adm-days" class="ex-input" type="number" value="30" min="1" max="3650" placeholder="Days (30 / 90 / 365)" style="margin-bottom:8px;">
        <div style="display:flex;gap:8px;">
          <button id="ex-adm-on" class="ex-btn ex-primary" style="flex:1;">Pro ON ✅</button>
          <button id="ex-adm-off" class="ex-btn" style="flex:1;">Pro OFF ❌</button>
        </div>
      </div>
      <h3>Pending Pro Payments (${pendingReqs.length})</h3>
      <div id="ex-adm-list">${pendingReqs.length ? '' : '<p class="ex-muted">No pending payments right now.</p>'}</div>
    `);

    const setPro = async (uid, enable, days, usedEarlyBird = false, activationMethod = "manual") => {
  if (!uid) return toast('Enter a User UID first', 'error');

  const until = enable ? Date.now() + Number(days || 30) * 24 * 60 * 60 * 1000 : 0;

  await fsSet(`proProfiles/${uid}`, {
    premium: !!enable,
    isPro: !!enable,
    premiumUntil: until,
    usedEarlyBird: usedEarlyBird || !!enable,
    updatedAt: Date.now()
  });

  if (enable && typeof window.gtag === "function") {
    window.gtag("event", "premium_activated", {
      duration_days: Number(days || 30),
      activation_method: activationMethod
    });
  }

  toast(enable ? `Pro enabled for ${days} days!` : 'Pro disabled');
};

    modal.querySelector('#ex-adm-on').onclick = async () => {
      try { await setPro(modal.querySelector('#ex-adm-uid').value.trim(), true, modal.querySelector('#ex-adm-days').value); }
      catch (e) { toast(e.message, 'error'); }
    };
    modal.querySelector('#ex-adm-off').onclick = async () => {
      try { await setPro(modal.querySelector('#ex-adm-uid').value.trim(), false, 0); }
      catch (e) { toast(e.message, 'error'); }
    };

    const list = modal.querySelector('#ex-adm-list');
    pendingReqs.forEach((r) => {
      const card = document.createElement('div');
      card.className = 'ex-card';
      card.innerHTML = `
        <div><b>${esc(r.planName)}</b> (${esc(r.currencySym || '₹')}${r.amount} ${esc(r.currency || 'INR')} · ${r.days}d · ${esc(r.origin || 'IN')})</div>
      <div class="ex-muted">${esc(r.refLabel || 'UTR')}: <b>${esc(r.utr)}</b> | UID: ${esc(r.uid)}</div>
        <div style="display:flex;gap:8px;margin-top:8px;">
          <button class="ex-btn ex-primary" data-act="approve" style="flex:1;">Approve ✅</button>
          <button class="ex-btn" data-act="reject" style="flex:1;">Reject ❌</button>
        </div>
      `;
      card.querySelector('[data-act="approve"]').onclick = async () => {
        try {
          await setPro(r.uid, true, r.days || 30, r.planKey === 'early_bird', "approval");
          await fsSet(`proRequests/${r.id}`, { ...r, status: 'approved', reviewedAt: Date.now() });
          card.remove();
          toast('Payment approved & Pro activated!');
        } catch (e) { toast(e.message, 'error'); }
      };
      card.querySelector('[data-act="reject"]').onclick = async () => {
        try {
          await fsSet(`proRequests/${r.id}`, { ...r, status: 'rejected', reviewedAt: Date.now() });
          card.remove();
          toast('Request rejected');
        } catch (e) { toast(e.message, 'error'); }
      };
      list.appendChild(card);
    });
  }

  /* ===== 6. RECEIPT LIMIT & CLEAN ✦ PRO BADGES ===== */
  async function checkReceiptAllowed() {
    if (isProActive()) return true;
    const mk = currentMonthKey();
    const used = state.data.receiptMonth === mk ? Number(state.data.receiptsUsed || 0) : 0;
    if (used >= 5) {
      openUpgradeModal('Free accounts include 5 receipts/month. Upgrade to PRO for unlimited receipts.');
      return false;
    }
    state.data.receiptMonth = mk;
    state.data.receiptsUsed = used + 1;
    saveUserProData();
    return true;
  }

  function paintProBadges() {
    const app = document.getElementById('app');
    if (!app || !hasOwnPro()) return;
    const who = app.querySelector('.who b');
    if (who && !who.querySelector('.ex-badge')) {
      who.insertAdjacentHTML('beforeend', ' <span class="ex-badge">✦ PRO</span>');
    }
  }

  let tries = 0;
  const timer = setInterval(() => {
    tries++;
    if (getUser()) {
      init();
      clearInterval(timer);
    } else if (tries > 24) {
      clearInterval(timer);
    }
  }, 500);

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
    renderBadges: async () => {}
  };
  window.openPremiumModal = openUpgradeModal;
})();
