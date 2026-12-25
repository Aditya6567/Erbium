import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, onAuthStateChanged,
  EmailAuthProvider, reauthenticateWithCredential, updatePassword, GoogleAuthProvider, signInWithPopup
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager, getFirestore,
  doc, getDoc, setDoc, updateDoc, deleteDoc, addDoc, collection, query, where, orderBy, limit,
  getDocs, onSnapshot, arrayUnion, arrayRemove, writeBatch
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";
/* ================= GOOGLE ANALYTICS ================= */
function trackEvent(eventName, parameters = {}) {
  if (typeof window.gtag === "function") {
    window.gtag("event", eventName, parameters);
  }
}
const configMissing = !firebaseConfig || Object.values(firebaseConfig).some(v => !v || String(v).includes("PASTE"));
let app = null, auth = null, db = null;
if (!configMissing) {
  try {
    app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
    auth = getAuth(app);
    window.erbiumAuth = auth;
    try {
      db = initializeFirestore(app, {
        localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() })
      });
    } catch {
      db = getFirestore(app);
    }
  } catch (err) {
    console.error("Firebase init failed:", err);
  }
}

/* ================= helpers ================= */
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const CURRENCIES = {
  INR: { sym: "₹", locale: "en-IN", name: "INR (₹) · India" },
  USD: { sym: "$", locale: "en-US", name: "USD ($) · US / Global" },
  EUR: { sym: "€", locale: "en-IE", name: "EUR (€) · Europe" },
  GBP: { sym: "£", locale: "en-GB", name: "GBP (£) · UK" },
  AED: { sym: "AED ", locale: "en-AE", name: "AED · UAE" },
  CAD: { sym: "CA$", locale: "en-CA", name: "CAD (CA$) · Canada" },
  AUD: { sym: "A$", locale: "en-AU", name: "AUD (A$) · Australia" },
  SGD: { sym: "S$", locale: "en-SG", name: "SGD (S$) · Singapore" }
};
const REGIONS = {
  IN: { name: "India", flag: "🇮🇳", currency: "INR", isIndia: true, pricing: { early: "₹9", monthly: "₹29", yearly: "₹199", payMethod: "UPI / Razorpay" } },
  US: { name: "United States", flag: "🇺🇸", currency: "USD", isIndia: false, pricing: { early: "$0.99", monthly: "$1.99", yearly: "$14.99", payMethod: "Card / PayPal" } },
  GB: { name: "United Kingdom", flag: "🇬🇧", currency: "GBP", isIndia: false, pricing: { early: "£0.79", monthly: "£1.49", yearly: "£11.99", payMethod: "Card / PayPal" } },
  EU: { name: "Europe", flag: "🇪🇺", currency: "EUR", isIndia: false, pricing: { early: "€0.99", monthly: "€1.99", yearly: "€14.99", payMethod: "Card / PayPal" } },
  AE: { name: "UAE", flag: "🇦🇪", currency: "AED", isIndia: false, pricing: { early: "AED 3.99", monthly: "AED 7.99", yearly: "AED 59", payMethod: "Card / Apple Pay" } },
  CA: { name: "Canada", flag: "🇨🇦", currency: "CAD", isIndia: false, pricing: { early: "CA$1.29", monthly: "CA$2.49", yearly: "CA$19.99", payMethod: "Card / PayPal" } },
  AU: { name: "Australia", flag: "🇦🇺", currency: "AUD", isIndia: false, pricing: { early: "A$1.49", monthly: "A$2.99", yearly: "A$22.99", payMethod: "Card / PayPal" } },
  SG: { name: "Singapore", flag: "🇸🇬", currency: "SGD", isIndia: false, pricing: { early: "S$1.29", monthly: "S$2.49", yearly: "S$19.99", payMethod: "Card / PayPal" } },
  GLOBAL: { name: "Other / Global", flag: "🌍", currency: "USD", isIndia: false, pricing: { early: "$0.99", monthly: "$1.99", yearly: "$14.99", payMethod: "Card / PayPal" } }
};
function detectDefaultOrigin() {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
    if (/Asia\/(Kolkata|Calcutta)/i.test(tz)) return "IN";
    if (/Europe\/London/i.test(tz)) return "GB";
    if (/^Europe\//i.test(tz)) return "EU";
    if (/Asia\/Dubai/i.test(tz)) return "AE";
    if (/Asia\/Singapore/i.test(tz)) return "SG";
    if (/^Australia\//i.test(tz)) return "AU";
    if (/America\/(Toronto|Vancouver|Edmonton|Winnipeg|Halifax|Montreal)/i.test(tz)) return "CAD" && "CA";
    if (/^America\//i.test(tz)) return "US";
  } catch {}
  return "GLOBAL";
}
const savedOrigin = () => { try { return localStorage.getItem("erb_origin") || ""; } catch { return ""; } };
const currentOrigin = () => (profile && profile.originCountry && REGIONS[profile.originCountry])
  ? profile.originCountry
  : (REGIONS[savedOrigin()] ? savedOrigin() : detectDefaultOrigin());
const currentRegion = () => REGIONS[currentOrigin()] || REGIONS.GLOBAL;
const originOptionsHtml = sel => Object.entries(REGIONS).map(([k, v]) => `<option value="${k}" ${k === sel ? "selected" : ""}>${v.flag} ${v.name} (${v.currency})</option>`).join("");
function detectDefaultCurrency() {
  return (REGIONS[detectDefaultOrigin()] || REGIONS.GLOBAL).currency;
}
const savedCurrency = () => { try { return localStorage.getItem("erb_currency") || ""; } catch { return ""; } };
const userCurrency = () => (profile && profile.currency && CURRENCIES[profile.currency]) ? profile.currency : (CURRENCIES[savedCurrency()] ? savedCurrency() : detectDefaultCurrency());
const activeCurrency = code => {
  if (code && CURRENCIES[code]) return code;
  const g = currentGroupId && Array.isArray(groups) ? groups.find(x => x.id === currentGroupId) : null;
  return (g && g.currency && CURRENCIES[g.currency]) ? g.currency : userCurrency();
};
const curInfo = code => CURRENCIES[activeCurrency(code)] || CURRENCIES.USD;
const curSym = code => curInfo(code).sym;
const curLocale = code => curInfo(code).locale;
const currencyOptionsHtml = sel => Object.entries(CURRENCIES).map(([k, v]) => `<option value="${k}" ${k === sel ? "selected" : ""}>${v.name}</option>`).join("");
const money = (p, code) => {
  const c = curInfo(code);
  return c.sym + (Math.abs(p) / 100).toLocaleString(c.locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};
const toEmail = username => username + "@billsplitter.app";
const COLORS = ["#14213d", "#0b8a5f", "#cf3f2e", "#6a4c93", "#1982c4", "#b36b00", "#8a5a44", "#2a9d8f"];
const colorFor = s => COLORS[[...String(s || "A")].reduce((a, c) => a + c.charCodeAt(0), 0) % COLORS.length];
const AVATAR_EMOJIS = ["", "😎", "🚀", "🦊", "🐼", "☕", "⚡", "🎸", "🌸", "👑", "🔥", "🍕", "🐱", "🎧", "🌙", "✨"];

const avatar = (name, cls = "", emoji = "") => {
  const safeName = String(name || "?");
  const content = emoji ? esc(emoji) : esc(safeName.slice(0, 2).toUpperCase());
  return `<span class="avatar ${cls} ${emoji ? "has-emoji" : ""}" style="background:${colorFor(safeName)}">${content}</span>`;
};

const myName = () => (profile.displayName && profile.displayName.trim()) || (me ? me.username : "");
const myEmoji = () => profile.avatarEmoji || "";
const nameOf = (g, uid) => (g.memberNames && g.memberNames[uid]) || (me && uid === me.uid ? myName() : "Someone");
const emojiOf = (g, uid) => (g.memberAvatars && g.memberAvatars[uid]) || (me && uid === me.uid ? myEmoji() : "");
const adminsOf = g => g.admins || [g.createdBy];
const isAdmin = (g, uid = me?.uid) => adminsOf(g).includes(uid);
const empty = (icon, title, text) => `<div class="empty"><div class="big">${icon}</div><b>${title}</b>${text}</div>`;

const CATS = [
  ["food", "🍽️", "Food", "#f5a524"],
  ["groceries", "🛒", "Groceries", "#2a9d8f"],
  ["travel", "🚌", "Travel", "#1982c4"],
  ["fuel", "⛽", "Fuel", "#e76f51"],
  ["rent", "🏠", "Rent/Stay", "#5e60ce"],
  ["bills", "💡", "Bills/Wi-Fi", "#14213d"],
  ["shopping", "🛍️", "Shopping", "#6a4c93"],
  ["work", "💼", "Work/Office", "#3a86ff"],
  ["study", "📚", "Study/Books", "#0096c7"],
  ["fun", "🎬", "Fun/Outing", "#cf3f2e"],
  ["health", "💊", "Health", "#0b8a5f"],
  ["subs", "📱", "Recharge", "#8338ec"],
  ["gifts", "🎁", "Gifts/Events", "#e63946"],
  ["other", "📦", "Other", "#667085"]
];
const catOf = k => CATS.find(c => c[0] === k) || CATS[CATS.length - 1];
const todayStr = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
const thisMonth = () => todayStr().slice(0, 7);
const monthLabel = m => new Date(m + "-01T00:00:00").toLocaleDateString("en-IN", { month: "long", year: "numeric" });
const shortMonthLabel = m => new Date(m + "-01T00:00:00").toLocaleDateString("en-IN", { month: "short" });
const shiftMonth = (m, n) => {
  const [y, mo] = m.split("-").map(Number);
  const d = new Date(y, mo - 1 + n, 1);
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0");
};

const incomeForMonth = m => {
  if (profile.incomes && typeof profile.incomes[m] === "number") return profile.incomes[m];
  return profile.monthlyIncome || 0;
};

function makeCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return [...crypto.getRandomValues(new Uint8Array(6))].map(b => chars[b % chars.length]).join("");
}

function makePublicUid() {
  const nums = [...crypto.getRandomValues(new Uint8Array(6))].map(b => b % 10).join("");
  return "ERB-" + nums;
}

/* Memory cache for user profiles */
const userCache = new Map();
async function fetchUserCached(uid, force = false) {
  if (!uid || !db) return { uid, displayName: "User", username: "user" };
  const hit = userCache.get(uid);
  if (!force && hit && Date.now() - hit.ts < 300000) return hit.data;
  try {
    const snap = await getDoc(doc(db, "users", uid));
    const data = snap.exists() ? { uid, ...snap.data() } : { uid, displayName: "User", username: "user" };
    userCache.set(uid, { data, ts: Date.now() });
    return data;
  } catch {
    return hit ? hit.data : { uid, displayName: "User", username: "user" };
  }
}

function compressImageFile(file, maxDim = 720, quality = 0.62, maxBytes = 180000) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith("image/")) return reject(new Error("Please select an image file."));
    const reader = new FileReader();
    reader.onload = ev => {
      const img = new Image();
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const r = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * r);
          height = Math.round(height * r);
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        canvas.getContext("2d").drawImage(img, 0, 0, width, height);
        let q = quality;
        let out = canvas.toDataURL("image/jpeg", q);
        while (out.length > maxBytes && q > 0.3) {
          q -= 0.1;
          out = canvas.toDataURL("image/jpeg", q);
        }
        if (out.length > 420000) return reject(new Error("Image is too large. Try a smaller photo."));
        resolve(out);
      };
      img.onerror = () => reject(new Error("Could not read image."));
      img.src = ev.target.result;
    };
    reader.onerror = () => reject(new Error("Could not read file."));
    reader.readAsDataURL(file);
  });
}

function toast(msg, type = "") {
  const t = $("toast");
  if (!t) return;
  t.textContent = msg;
  t.className = "show " + type;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => { t.className = ""; }, 2600);
}

function authError(code) {
  return ({
    "auth/email-already-in-use": "That username is taken. Try another one.",
    "auth/invalid-credential": "Wrong username or password.",
    "auth/invalid-login-credentials": "Wrong username or password.",
    "auth/wrong-password": "Wrong current password.",
    "auth/user-not-found": "Wrong username or password.",
    "auth/weak-password": "Password must be at least 6 characters.",
    "auth/requires-recent-login": "Please log out and log back in, then try again.",
    "auth/too-many-requests": "Too many attempts. Wait a minute and try again.",
    "auth/network-request-failed": "No internet connection.",
    "auth/popup-blocked": "Pop-up was blocked by browser. Allow pop-ups and try again.",
    "auth/cancelled-popup-request": "Login pop-up was cancelled. Try again.",
    "auth/internal-error": "Google login failed. Hard refresh (Ctrl+Shift+R) and try again.",
    "auth/unauthorized-domain": "Add this domain in Firebase Console -> Authentication -> Settings -> Authorized domains.",
    "auth/operation-not-allowed": "Enable this sign-in method in Firebase Console (Authentication)."
  })[code] || `Login error (${code || "unknown"}). Try again.`;
}

/* ================= state ================= */
let ready = false;
let me = null;
let profile = { displayName: "", avatarEmoji: "", monthlyBudget: 0, monthlyIncome: 0, incomes: {}, publicUid: "", bio: "", upiId: "", paymentQr: "" };
let groups = [];
let expenses = [];
let currentGroupId = null;
let authMode = "login";
let tab = "balances";
let unsubProfile = null;
let unsubGroups = null;
let unsubExp = null;
let unsubPersonal = null;
let unsubMessages = null;
let unsubFriends = null;
let unsubFriendReqs = null;
let messages = [];
let personal = [];
let friends = [];
let friendRequests = [];
let friendSearchQuery = "";
let friendSearchResult = null;
let friendSearchError = "";
let ensuringUid = false;
let chatDraft = "";
let chatShown = -1;
let homeTab = "dashboard";
let month = thisMonth();
let expSearch = "";
let expCat = "all";
let expLimit = 40;
let pendingReceiptData = "";
let pendingQrData = "";
let pendingJoinCode = (new URLSearchParams(location.search).get("join") || "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
let netSummary = { gets: 0, owes: 0, breakdown: [], loading: false, ts: 0 };

/* Shared state bridge */
function publishStore(reason = "sync") {
  const reg = currentRegion();
  window.ErbiumStore = {
    auth, db, ready, me, profile, groups, personal, friends, friendRequests,
    currentGroupId, fetchUserCached,
    origin: currentOrigin(),
    region: reg,
    pricing: reg.pricing,
    isIndia: !!reg.isIndia
  };
  window.dispatchEvent(new CustomEvent("erbium:sync", { detail: { reason } }));
}

/* ================= MONEY MATH ================= */
function calcBalancesForList(g, expList) {
  const bal = {};
  (g.members || []).forEach(u => { bal[u] = 0; });
  for (const e of expList) {
    bal[e.payer] = (bal[e.payer] || 0) + e.paise;
    if (e.shares && Object.keys(e.shares).length) {
      for (const [p, amt] of Object.entries(e.shares)) bal[p] = (bal[p] || 0) - amt;
    } else if (e.participants && e.participants.length) {
      const people = [...e.participants].sort();
      const share = Math.floor(e.paise / people.length);
      let rem = e.paise - share * people.length;
      for (const p of people) bal[p] = (bal[p] || 0) - share - (rem-- > 0 ? 1 : 0);
    }
  }
  return bal;
}

const calcBalances = g => calcBalancesForList(g, expenses);

function pctToShares(paise, entries) {
  const totalPct = entries.reduce((s, e) => s + e.pct, 0);
  const raw = entries.map(e => {
    const exact = (paise * e.pct) / totalPct;
    const base = Math.floor(exact);
    return { uid: e.uid, base, frac: exact - base };
  });
  let rem = paise - raw.reduce((s, r) => s + r.base, 0);
  const byFrac = [...raw].sort((a, b) => b.frac - a.frac || a.uid.localeCompare(b.uid));
  for (let i = 0; rem > 0 && i < byFrac.length; i++, rem--) byFrac[i].base += 1;
  const shares = {};
  raw.forEach(r => { if (r.base > 0) shares[r.uid] = r.base; });
  return shares;
}

function calcSettlements(bal) {
  const creditors = [], debtors = [];
  for (const [u, v] of Object.entries(bal)) {
    if (v > 0) creditors.push({ u, v });
    else if (v < 0) debtors.push({ u, v: -v });
  }
  const order = (a, b) => b.v - a.v || a.u.localeCompare(b.u);
  creditors.sort(order);
  debtors.sort(order);
  const out = [];
  let i = 0, j = 0;
  while (i < debtors.length && j < creditors.length) {
    const pay = Math.min(debtors[i].v, creditors[j].v);
    out.push({ from: debtors[i].u, to: creditors[j].u, paise: pay });
    debtors[i].v -= pay;
    creditors[j].v -= pay;
    if (debtors[i].v === 0) i++;
    if (creditors[j].v === 0) j++;
  }
  return out;
}

/* Cross-Group Total Net Balance (Cached 45s) */
async function refreshCrossGroupNet(force = false) {
  if (!me || !db) return;
  if (!groups.length) {
    netSummary = { gets: 0, owes: 0, breakdown: [], loading: false, ts: Date.now() };
    return;
  }
  if (!force && netSummary.ts && Date.now() - netSummary.ts < 45000) return;
  if (netSummary.loading) return;

  netSummary.loading = true;
  try {
    const results = await Promise.all(
      groups.slice(0, 12).map(async g => {
        if (currentGroupId === g.id && expenses.length) {
          return { g, bal: calcBalancesForList(g, expenses)[me.uid] || 0 };
        }
        const snap = await getDocs(collection(db, "groups", g.id, "expenses"));
        const list = snap.docs.map(d => d.data());
        return { g, bal: calcBalancesForList(g, list)[me.uid] || 0 };
      })
    );
    let gets = 0, owes = 0;
    const breakdown = [];
    results.forEach(({ g, bal }) => {
      if (bal > 0) gets += bal;
      else if (bal < 0) owes += -bal;
      if (bal !== 0) breakdown.push({ id: g.id, name: g.name, bal });
    });
    breakdown.sort((a, b) => Math.abs(b.bal) - Math.abs(a.bal));
    netSummary = { gets, owes, breakdown, loading: false, ts: Date.now() };
    if (!currentGroupId && homeTab === "dashboard") scheduleRender();
  } catch (err) {
    console.warn("Cross-group net check skipped:", err);
    netSummary.loading = false;
  }
}

/* ================= CHARTS (Pure SVG) ================= */
function buildDonutChart(byCat, total) {
  if (!(total > 0)) return "";
  const entries = Object.entries(byCat).sort((a, b) => b[1] - a[1]);
  const r = 46, circ = 2 * Math.PI * r;
  let offset = 0;
  const slices = entries.map(([k, v]) => {
    const c = catOf(k), len = (v / total) * circ;
    const seg = `<circle cx="64" cy="64" r="${r}" fill="none" stroke="${c[3]}" stroke-width="18" stroke-dasharray="${len.toFixed(2)} ${circ.toFixed(2)}" stroke-dashoffset="${(-offset).toFixed(2)}" />`;
    offset += len;
    return seg;
  }).join("");

  const legend = entries.slice(0, 5).map(([k, v]) => {
    const c = catOf(k), pct = Math.round((v / total) * 100);
    return `<div class="donut-leg-row"><span class="donut-dot" style="background:${c[3]}"></span><span>${c[1]} ${c[2]}</span><b>${pct}%</b></div>`;
  }).join("");

  return `
    <div class="chart-donut-wrap">
      <div class="donut-svg-box">
        <svg viewBox="0 0 128 128" class="donut-svg" aria-label="Spending by category">
          <g transform="rotate(-90 64 64)">${slices}</g>
        </svg>
        <div class="donut-center">
          <small>Total</small>
          <b>${money(total).replace(/\.00$/, "")}</b>
        </div>
      </div>
      <div class="donut-legend">${legend}</div>
    </div>`;
}

function buildTrendChart(selectedMonth) {
  const months = [];
  for (let i = 5; i >= 0; i--) months.push(shiftMonth(selectedMonth, -i));
  const totals = months.map(m => ({
    m,
    label: shortMonthLabel(m),
    val: personal.filter(p => p.date && p.date.startsWith(m)).reduce((s, p) => s + p.paise, 0)
  }));
  const maxVal = Math.max(...totals.map(t => t.val), 1);
  if (totals.every(t => t.val === 0)) return "";

  return `
    <h3 class="sub">6-Month trend</h3>
    <div class="panel trend-panel">
      <div class="trend-bars">
        ${totals.map(t => {
          const h = t.val > 0 ? Math.max(8, Math.round((t.val / maxVal) * 100)) : 3;
          const active = t.m === selectedMonth ? "on" : "";
          return `
            <div class="trend-col ${active}" title="${monthLabel(t.m)}: ${money(t.val)}">
              <div class="trend-val">${t.val > 0 ? "₹" + Math.round(t.val / 100) : ""}</div>
              <div class="trend-track"><span class="trend-fill" style="height:${h}%"></span></div>
              <div class="trend-lbl">${t.label}</div>
            </div>`;
        }).join("")}
      </div>
    </div>`;
}

/* ================= EXPORT (CSV & FALLBACK RECEIPT) ================= */
function downloadCSV(filename, headers, rows) {
  const escCsv = v => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const csv = [headers.map(escCsv).join(","), ...rows.map(r => r.map(escCsv).join(","))].join("\n");
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  URL.revokeObjectURL(url);
  toast(`Downloaded ${filename}`);
}

function openPrintableReceipt({ title, subtitle, totalPaise, rows, summaryRows = [] }) {
  const win = window.open("", "_blank", "width=760,height=900");
  if (!win) return toast("Allow pop-ups to print receipt.", "bad");
  win.document.write(`<!DOCTYPE html>
  <html><head><meta charset="UTF-8"><title>${esc(title)}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: #111827; padding: 28px; max-width: 720px; margin: 0 auto; }
    .head { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px dashed #d1d5db; padding-bottom: 14px; margin-bottom: 18px; }
    h1 { margin: 0 0 4px; font-size: 1.5rem; } .sub { color: #6b7280; font-size: 0.9rem; }
    .total { text-align: right; } .total b { font-size: 1.5rem; font-family: monospace; }
    table { width: 100%; border-collapse: collapse; margin-top: 10px; font-size: 0.9rem; }
    th, td { text-align: left; padding: 9px 8px; border-bottom: 1px solid #e5e7eb; }
    th { font-size: 0.75rem; text-transform: uppercase; color: #6b7280; }
    td.num, th.num { text-align: right; font-family: monospace; font-weight: 700; }
    .sum { margin-top: 20px; padding: 14px; background: #f9fafb; border-radius: 10px; border: 1px solid #e5e7eb; }
    .foot { margin-top: 26px; text-align: center; font-size: 0.78rem; color: #9ca3af; }
  </style></head><body>
    <div class="head">
      <div><h1>Erbium · ${esc(title)}</h1><div class="sub">${esc(subtitle)}</div></div>
      <div class="total"><div class="sub">Total Spend</div><b>${money(totalPaise)}</b></div>
    </div>
    <table>
      <thead><tr><th>Date</th><th>Description</th><th>Category</th><th>Paid By</th><th class="num">Amount</th></tr></thead>
      <tbody>${rows.map(r => `<tr><td>${esc(r.date)}</td><td>${esc(r.desc)}</td><td>${esc(r.cat)}</td><td>${esc(r.payer)}</td><td class="num">${money(r.paise)}</td></tr>`).join("")}</tbody>
    </table>
    ${summaryRows.length ? `<div class="sum"><h3>Settlement Summary</h3>${summaryRows.map(s => `<div>• ${esc(s)}</div>`).join("")}</div>` : ""}
    <div class="foot">Generated by Erbium · Team Erbium</div>
    <script>window.onload = () => setTimeout(() => window.print(), 250);<\/script>
  </body></html>`);
  win.document.close();
}

/* ================= SMART GROUP ANALYTICS ================= */
function buildGroupAnalytics(g) {
  const real = expenses.filter(e => !e.isSettlement && e.category !== "settlement");
  if (!real.length) return "";
  const total = real.reduce((s, e) => s + e.paise, 0);
  const byMember = {};
  real.forEach(e => { byMember[e.payer] = (byMember[e.payer] || 0) + e.paise; });
  const ranked = Object.entries(byMember).sort((a, b) => b[1] - a[1]);
  const maxVal = ranked[0] ? ranked[0][1] : 1;

  const rows = ranked.map(([uid, val], idx) => {
    const pct = Math.round((val / total) * 100);
    const barW = Math.max(8, Math.round((val / maxVal) * 100));
    return `
      <div class="spender-row ${idx === 0 ? "is-top" : ""}">
        <div class="spender-top">
          <span class="spender-who">
            ${avatar(nameOf(g, uid), "sm", emojiOf(g, uid))}
            <span>${esc(nameOf(g, uid))}${uid === me.uid ? " (you)" : ""}</span>
            ${idx === 0 ? `<span class="spender-crown" title="Top Spender">👑</span>` : ""}
          </span>
          <span class="spender-amt">${money(val)}<span class="spender-pct">${pct}%</span></span>
        </div>
        <div class="spender-track"><span class="spender-fill" style="width:${barW}%"></span></div>
      </div>`;
  }).join("");

  return `
    <div class="analytics-card">
      <div class="analytics-head">
        <b>📊 Who spent the most</b>
        <small>${real.length} ${real.length === 1 ? "bill" : "bills"} · ${money(total)}</small>
      </div>
      <div class="spender-list">${rows}</div>
    </div>`;
}

/* ================= butter-smooth coalesced renderer ================= */
const $app = $("app");
const currentGroup = () => groups.find(g => g.id === currentGroupId);
let renderRaf = 0;
let renderTimer = 0;
let lastViewKey = "";
let hydrateUntil = Date.now() + 1800;

function scheduleRender(immediate = false) {
  if (!ready) return;
  const run = () => {
    renderTimer = 0;
    if (renderRaf) return;
    renderRaf = requestAnimationFrame(() => {
      renderRaf = 0;
      renderNow();
    });
  };
  if (immediate || Date.now() > hydrateUntil) {
    if (renderTimer) { clearTimeout(renderTimer); renderTimer = 0; }
    run();
  } else {
    clearTimeout(renderTimer);
    renderTimer = setTimeout(run, 130);
  }
}

function renderNow() {
  if (!ready) return;
  const ae = document.activeElement;
  const typingChat = !!(ae && ae.closest && (ae.closest("#messageForm") || ae.closest("#erb-chat-root") || ae.closest("#erb-diary-root")));
  const liveKey = !me ? "auth" : currentGroupId ? `g:${currentGroupId}:${tab}` : `h:${homeTab}`;
  if (typingChat && liveKey === lastViewKey) return;
  const typingSearch = !!(ae && ae.id === "expSearchInput");
  const typingUid = !!(ae && ae.id === "uidSearchInput");
  const oldScroll = $("chatScroll");
  const oldTop = oldScroll ? oldScroll.scrollTop : null;

  if (!me) renderAuth();
  else {
    const g = currentGroup();
    if (currentGroupId && g) renderGroup(g);
    else renderHome();
  }

  const viewKey = !me ? "auth" : currentGroupId ? `g:${currentGroupId}:${tab}` : `h:${homeTab}`;
  if (viewKey !== lastViewKey) {
    lastViewKey = viewKey;
    $app.classList.remove("erb-view-enter");
    void $app.offsetWidth;
    $app.classList.add("erb-view-enter");
  }

  const chatInput = document.querySelector('#messageForm input[name="text"]');
  if (chatInput) {
    chatInput.value = chatDraft;
    if (typingChat) { chatInput.focus(); chatInput.setSelectionRange(chatInput.value.length, chatInput.value.length); }
  }
  const searchInput = $("expSearchInput");
  if (searchInput) {
    searchInput.value = expSearch;
    if (typingSearch) { searchInput.focus(); searchInput.setSelectionRange(searchInput.value.length, searchInput.value.length); }
  }
  const uidInput = $("uidSearchInput");
  if (uidInput) {
    uidInput.value = friendSearchQuery;
    if (typingUid) { uidInput.focus(); uidInput.setSelectionRange(uidInput.value.length, uidInput.value.length); }
  }
  const sc = $("chatScroll");
  if (sc) {
    const fresh = messages.length !== chatShown;
    chatShown = messages.length;
    sc.scrollTop = fresh || oldTop === null ? sc.scrollHeight : oldTop;
  }
  window.dispatchEvent(new CustomEvent("erbium:rendered", {
    detail: { me, homeTab, currentGroupId, tab }
  }));
}

function renderAuth() {
  const login = authMode === "login";
  $app.innerHTML = `
    <div class="brand">
      <div class="logo">Er</div>
      <h1>Erbium</h1>
      <p>Split trips, flat bills &amp; outings with friends in seconds.</p>
    </div>
    <div class="panel">
      ${pendingJoinCode.length === 6 ? `<p class="note" style="margin:0 0 12px;font-weight:700;color:var(--gold,#5c8d6b);">Log in or sign up to join group <b>${esc(pendingJoinCode)}</b></p>` : ""}
      <div style="margin-bottom:12px;">
        <label for="authOriginSelect" style="margin-top:0;">Your Country / Region</label>
        <select id="authOriginSelect" name="originCountry">${originOptionsHtml(currentOrigin())}</select>
      </div>
      <button type="button" class="btn ghost" data-act="googleAuth" style="width:100%;display:flex;align-items:center;justify-content:center;gap:10px;margin-bottom:12px;">
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
          <path fill="#EA4335" d="M12 5c1.6 0 3 .6 4.1 1.6l3.1-3.1C17.3 1.7 14.8 1 12 1 7.4 1 3.5 3.6 1.6 7.4l3.6 2.8C6.1 7.2 8.8 5 12 5z"/>
          <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.7-.2-2.5H12v4.8h6.5c-.3 1.5-1.1 2.8-2.4 3.6l3.7 2.9c2.2-2 3.7-5 3.7-8.8z"/>
          <path fill="#FBBC05" d="M5.2 14.8c-.2-.8-.4-1.6-.4-2.5s.2-1.7.4-2.5L1.6 7C.6 9 0 11.2 0 13.5s.6 4.5 1.6 6.5l3.6-2.8z"/>
          <path fill="#34A853" d="M12 23c3.2 0 6-1.1 8-3l-3.7-2.9c-1.1.7-2.5 1.2-4.3 1.2-3.2 0-5.9-2.2-6.8-5.1l-3.6 2.8C3.5 19.9 7.4 23 12 23z"/>
        </svg>
        <span>Continue with Google</span>
      </button>
      <div style="text-align:center;font-size:0.75rem;color:var(--muted,#64748b);margin-bottom:12px;font-weight:700;">— OR USE USERNAME —</div>
      <div class="seg">
        <button class="${login ? "on" : ""}" data-act="authMode" data-mode="login">Log in</button>
        <button class="${login ? "" : "on"}" data-act="authMode" data-mode="signup">Sign up</button>
      </div>
      <form id="authForm">
        <label for="un">Username (Login ID)</label>
        <input id="un" name="username" autocomplete="username" autocapitalize="none" placeholder="e.g. aman_21" required>
        <label for="pw">Password</label>
        <input id="pw" name="password" type="password" autocomplete="${login ? "current-password" : "new-password"}" placeholder="At least 6 characters" required>
        <div class="err"></div>
        <button class="btn primary" type="submit">${login ? "Log in" : "Create account"}</button>
      </form>
      ${login ? "" : `<p class="note">Tip: Use "Continue with Google" for 1-tap login and automatic account recovery.</p>`}
    </div>`;
}

function groupRow(g) {
  const n = g.members.length;
  return `
    <button class="item" data-act="openGroup" data-id="${esc(g.id)}">
      <span class="l">
        <span class="stack">${g.members.slice(0, 3).map(u => avatar(nameOf(g, u), "sm", emojiOf(g, u))).join("")}</span>
        <span class="txt"><b>${esc(g.name)}</b><small>${n} ${n === 1 ? "member" : "members"}</small></span>
      </span>
      <span class="chev">›</span>
    </button>`;
}

function groupsView() {
  return `
    <div class="actions">
      <button class="btn primary" data-act="openCreate">Create group</button>
      <button class="btn ghost" data-act="openJoin">Join group</button>
    </div>
    <h2 class="section">Your groups</h2>
    ${groups.length
      ? `<div class="list">${groups.map(groupRow).join("")}</div>`
      : `<div class="list">${empty("👥", "No groups yet", "Create a group, or join one with the code your friend shares.")}</div>`}`;
}

function friendsView() {
  const myUid = profile.publicUid || "Generating…";

  let searchHtml = "";
  if (friendSearchError) {
    searchHtml = `<div class="err" style="margin-top:8px;">${esc(friendSearchError)}</div>`;
  } else if (friendSearchResult) {
    const u = friendSearchResult;
    const isMe = u.uid === me.uid;
    const isFriend = friends.some(f => f.uid === u.uid);
    const hasReq = friendRequests.some(r => r.fromUid === u.uid);
    const uName = u.displayName || u.username || "User";

    let actionBtn = "";
    if (isMe) actionBtn = `<span class="badge">You</span>`;
    else if (isFriend) actionBtn = `<span class="badge settled-badge">Friends ✓</span>`;
    else if (hasReq) actionBtn = `<button type="button" class="settle-btn" style="margin-top:0;" data-act="acceptFriend" data-uid="${esc(u.uid)}">Accept</button>`;
    else actionBtn = `<button type="button" class="mini neutral" style="margin-top:0;" data-act="sendFriendReq" data-uid="${esc(u.uid)}">+ Add friend</button>`;

    searchHtml = `
      <div class="list" style="margin-top:12px;">
        <div class="item">
          <span class="l">
            ${avatar(uName, "", u.avatarEmoji || "")}
            <span class="txt">
              <b>${esc(uName)}</b>
              <small>@${esc(u.username || "user")} · ${esc(u.publicUid || "")}</small>
            </span>
          </span>
          <div class="friend-acts">
            ${isFriend ? `<button type="button" class="mini neutral" data-act="openDM" data-uid="${esc(u.uid)}">💬 Chat</button>` : ""}
            <button type="button" class="mini neutral" data-act="viewUserProfile" data-uid="${esc(u.uid)}">Profile</button>
            ${actionBtn}
          </div>
        </div>
      </div>`;
  }

  const reqRows = friendRequests.map(r => {
    const rName = r.fromName || r.fromUsername || "User";
    return `
      <div class="item">
        <span class="l">
          ${avatar(rName, "sm", r.fromEmoji || "")}
          <span class="txt"><b>${esc(rName)}</b><small>${esc(r.fromPublicUid || "")}</small></span>
        </span>
        <div class="friend-acts">
          <button type="button" class="mini neutral" data-act="viewUserProfile" data-uid="${esc(r.fromUid)}">Profile</button>
          <button type="button" class="settle-btn" style="margin-top:0;" data-act="acceptFriend" data-uid="${esc(r.fromUid)}">Accept</button>
          <button type="button" class="mini" data-act="declineFriend" data-uid="${esc(r.fromUid)}">Decline</button>
        </div>
      </div>`;
  }).join("");

  const friendRows = friends.map(f => {
    const fName = f.displayName || f.username || "User";
    return `
      <div class="item">
        <span class="l">
          ${avatar(fName, "", f.avatarEmoji || "")}
          <span class="txt"><b>${esc(fName)}</b><small>@${esc(f.username || "user")} · ${esc(f.publicUid || "")}</small></span>
        </span>
        <div class="friend-acts">
          <button type="button" class="mini neutral" data-act="openDM" data-uid="${esc(f.uid)}">💬 Chat</button>
          <button type="button" class="mini neutral" data-act="viewUserProfile" data-uid="${esc(f.uid)}">Profile</button>
          <button type="button" class="mini" data-act="removeFriend" data-uid="${esc(f.uid)}">Remove</button>
        </div>
      </div>`;
  }).join("");

  return `
    <div class="invite uid-card">
      <small>Your unique Erbium UID. Share it so friends can add you.</small>
      <div class="code">${esc(myUid)}</div>
      <div class="row-btns">
        <button class="btn ghost" data-act="copyMyUid">Copy UID</button>
        <button class="btn wa" data-act="shareUidWA">Share on WhatsApp</button>
      </div>
    </div>
    <div class="panel" style="margin-bottom:20px;">
      <h3 style="margin:0 0 6px;font-family:var(--font-display);font-size:1.1rem;">Find friends by UID or username</h3>
      <form id="uidSearchForm" class="uid-search-form">
        <input id="uidSearchInput" name="uid" placeholder="ERB-482910 or username" autocomplete="off" value="${esc(friendSearchQuery)}" required>
        <button class="btn primary" type="submit">Search</button>
      </form>
      ${searchHtml}
    </div>
    ${friendRequests.length ? `<h3 class="sub">Friend requests (${friendRequests.length})</h3><div class="list">${reqRows}</div>` : ""}
    <h3 class="sub">My friends (${friends.length})</h3>
    <div class="list">${friendRows || empty("🤝", "No friends yet", "Share your UID above or search a friend's UID to connect.")}</div>`;
}

function budgetBlock(spentPaise, compact = false) {
  const budget = profile.monthlyBudget || 0;
  if (!(budget > 0)) {
    if (compact) return "";
    return `
      <div class="panel budget-empty">
        <div><b>Monthly budget</b><small>Set a limit to track your monthly spending progress.</small></div>
        <button class="mini neutral" data-act="openBudget">Set budget</button>
      </div>`;
  }
  const rawPct = Math.round((spentPaise / budget) * 100);
  const fillPct = Math.min(100, rawPct);
  const statusCls = rawPct > 100 ? "over" : rawPct >= 80 ? "warn" : "ok";
  const statusTxt =
    rawPct > 100 ? `Over budget by ${money(spentPaise - budget)}` :
    rawPct >= 80 ? `Heads up — ${money(budget - spentPaise)} left` :
    `${money(budget - spentPaise)} left`;

  return `
    <div class="panel budget-card">
      <div class="budget-head">
        <div><small>Monthly budget</small><b>${money(spentPaise)} <span class="budget-of">/ ${money(budget)}</span></b></div>
        <button class="mini neutral" data-act="openBudget">Edit</button>
      </div>
      <div class="budget-bar"><span class="budget-fill ${statusCls}" style="width:${fillPct}%"></span></div>
      <div class="budget-sub ${statusCls}"><span>${statusTxt}</span><span>${rawPct}%</span></div>
    </div>`;
}

function incomeSavingsBlock(spentPaise, selectedMonth, compact = false) {
  const inc = incomeForMonth(selectedMonth);
  if (!(inc > 0)) {
    if (compact) return "";
    return `
      <div class="panel budget-empty" style="margin-top:10px;">
        <div><b>Monthly income &amp; savings</b><small>Add pocket money or salary to track net savings.</small></div>
        <button class="mini neutral" data-act="openIncome">+ Set income</button>
      </div>`;
  }
  const saved = inc - spentPaise;
  const rate = Math.round((saved / inc) * 100);
  const fillPct = Math.max(0, Math.min(100, rate));
  const cls = saved < 0 ? "over" : rate < 20 ? "warn" : "ok";
  return `
    <div class="panel budget-card" style="margin-top:10px;">
      <div class="budget-head">
        <div>
          <small>Income &amp; Savings (${shortMonthLabel(selectedMonth)})</small>
          <b>${saved >= 0 ? money(saved) + " saved" : "Overspent " + money(-saved)} <span class="budget-of">/ ${money(inc)}</span></b>
        </div>
        <button class="mini neutral" data-act="openIncome">Edit</button>
      </div>
      <div class="budget-bar"><span class="budget-fill ${cls}" style="width:${fillPct}%"></span></div>
      <div class="budget-sub ${cls}"><span>${saved >= 0 ? `Savings rate: ${rate}%` : "Expenses exceeded income"}</span><span>Spent ${Math.round((spentPaise / inc) * 100)}%</span></div>
    </div>`;
}

function personalView() {
  const list = personal
    .filter(p => p.date && p.date.startsWith(month))
    .sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt || 0) - (a.createdAt || 0));
  const total = list.reduce((sum, p) => sum + p.paise, 0);
  const byCat = {};
  list.forEach(p => { byCat[p.category] = (byCat[p.category] || 0) + p.paise; });
  const catRows = Object.entries(byCat).sort((a, b) => b[1] - a[1]).map(([k, v]) => {
    const c = catOf(k);
    return `
      <div class="cat">
        <div class="cat-top"><span>${c[1]} ${c[2]}</span><b>${money(v)}</b></div>
        <div class="bar"><span style="width:${Math.max(4, Math.round(v * 100 / total))}%;background:${c[3]}"></span></div>
      </div>`;
  }).join("");
  const rows = list.map(p => {
    const c = catOf(p.category);
    const d = new Date(p.date + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short" });
    return `
      <div class="item">
        <span class="l"><span class="ico" style="background:${c[3]}22">${c[1]}</span>
          <span class="txt"><b>${esc(p.desc)}</b><small>${c[2]}, ${d}</small></span></span>
        <span class="right"><span class="amt">${money(p.paise)}</span><br>
          <button class="mini" data-act="delPersonal" data-id="${esc(p.id)}">Delete</button></span>
      </div>`;
  }).join("");
  return `
    <div class="monthbar">
      <button class="link-btn" data-act="monthPrev" aria-label="Previous month">‹</button>
      <b>${monthLabel(month)}</b>
      <button class="link-btn" data-act="monthNext" aria-label="Next month" ${month >= thisMonth() ? "disabled" : ""}>›</button>
    </div>
    <section class="ticket">
      <small>You spent</small>
      <strong>${money(total)}</strong>
      <div class="dash">Private. Only you can see these. ${list.length} ${list.length === 1 ? "entry" : "entries"} this month.</div>
    </section>
    ${budgetBlock(total, false)}
    ${incomeSavingsBlock(total, month, false)}
    ${list.length ? `
      <div class="export-bar">
        <button type="button" class="export-btn" data-act="exportPersonalCsv">📥 Export CSV</button>
        <button type="button" class="export-btn" data-act="printPersonalReceipt">🧾 Print / PDF Receipt</button>
      </div>` : ""}
    ${total ? `<h3 class="sub">Spending breakdown</h3><div class="panel cats">${buildDonutChart(byCat, total)}<div style="margin-top:16px;">${catRows}</div></div>` : ""}
    ${buildTrendChart(month)}
    <h3 class="sub">Your expenses</h3>
    <div class="list">${rows || empty("👛", "Nothing logged this month", "Tap Add expense to record what you spend.")}</div>
    <button class="fab" data-act="openAddPersonal">+ Add expense</button>`;
}

function crossGroupNetCard() {
  if (!groups.length) return "";
  const { gets, owes, breakdown, loading } = netSummary;
  const pills = breakdown.slice(0, 4).map(b => `
    <button type="button" class="cat-pill" data-act="openGroup" data-id="${esc(b.id)}" style="font-size:0.76rem;padding:5px 10px;">
      ${esc(b.name)}: <b style="color:${b.bal > 0 ? "var(--pos,#16986d)" : "var(--neg,#e05263)"};">${b.bal > 0 ? "+" : "-"}${money(b.bal)}</b>
    </button>`).join("");

  return `
    <h2 class="section">Across all groups</h2>
    <div class="panel" style="margin-bottom:14px;">
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
        <div style="padding:10px 12px;border-radius:12px;background:var(--pos-bg,#e4f8f0);">
          <small style="display:block;font-size:0.72rem;font-weight:700;color:var(--pos,#16986d);">OVERALL YOU GET</small>
          <b style="font-family:var(--font-mono);font-size:1.22rem;color:var(--pos,#16986d);">${loading && !netSummary.ts ? "…" : money(gets)}</b>
        </div>
        <div style="padding:10px 12px;border-radius:12px;background:var(--neg-bg,#ffecef);">
          <small style="display:block;font-size:0.72rem;font-weight:700;color:var(--neg,#e05263);">OVERALL YOU OWE</small>
          <b style="font-family:var(--font-mono);font-size:1.22rem;color:var(--neg,#e05263);">${loading && !netSummary.ts ? "…" : money(owes)}</b>
        </div>
      </div>
      ${pills ? `<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:10px;">${pills}</div>` : `<small class="note" style="margin:8px 0 0;">${loading ? "Syncing balances…" : "All settled across your groups ✓"}</small>`}
    </div>`;
}

function dashboardView() {
  const currentMonth = thisMonth();
  const monthlyExpenses = personal.filter(p => p.date && p.date.startsWith(currentMonth));
  const monthlyTotal = monthlyExpenses.reduce((sum, p) => sum + p.paise, 0);

  return `
    <section class="ticket">
      <small>Personal spending this month</small>
      <strong>${money(monthlyTotal)}</strong>
      <div class="dash">${monthlyExpenses.length} personal ${monthlyExpenses.length === 1 ? "expense" : "expenses"} recorded</div>
    </section>
    ${budgetBlock(monthlyTotal, true)}
    ${incomeSavingsBlock(monthlyTotal, currentMonth, true)}
    ${crossGroupNetCard()}
    <h2 class="section">Your overview</h2>
    <div class="actions">
      <div class="panel"><small>Total groups</small><h2>${groups.length}</h2></div>
      <div class="panel"><small>Friends</small><h2>${friends.length}</h2></div>
    </div>
    <h2 class="section">Quick actions</h2>
    <div class="actions">
      <button class="btn primary" data-act="openCreate">+ Create group</button>
      <button class="btn ghost" data-act="openJoin">Join group</button>
      <button class="btn ghost" style="grid-column: 1 / -1;" data-act="openAddPersonal">+ Add personal expense</button>
    </div>
    <h2 class="section">Recent groups</h2>
    <div class="list">
      ${groups.length ? groups.slice(0, 3).map(groupRow).join("") : empty("👥", "No groups yet", "Create a group or join one with an invite code.")}
    </div>
    <button class="btn ghost" style="margin-top:12px;" data-act="homeTab" data-tab="groups">View all groups →</button>`;
}

function renderHome() {
  $app.innerHTML = `
    <header class="top">
      <button type="button" class="who who-btn" data-act="openProfile" title="Profile settings">
        ${avatar(myName(), "", myEmoji())}
        <div><small>Welcome back</small><b>${esc(myName())}</b></div>
      </button>
      <div class="top-actions">
        <button class="link-btn" data-act="openUpgrade">★ Pro</button>
        <button class="link-btn" data-act="openThemes">Themes</button>
        <button class="link-btn" data-act="openProfile">Profile</button>
        <button class="link-btn" data-act="logout">Log out</button>
      </div>
    </header>
    <nav class="tabs" style="overflow-x:auto;">
      <button class="${homeTab === "dashboard" ? "on" : ""}" data-act="homeTab" data-tab="dashboard">Home</button>
      <button class="${homeTab === "groups" ? "on" : ""}" data-act="homeTab" data-tab="groups">Groups</button>
      <button class="${homeTab === "chats" ? "on" : ""}" data-act="homeTab" data-tab="chats">Chats</button>
      <button class="${homeTab === "diary" ? "on" : ""}" data-act="homeTab" data-tab="diary">Diary</button>
      <button class="${homeTab === "friends" ? "on" : ""}" data-act="homeTab" data-tab="friends">Friends${friendRequests.length ? `<i>${friendRequests.length}</i>` : ""}</button>
      <button class="${homeTab === "personal" ? "on" : ""}" data-act="homeTab" data-tab="personal">Personal</button>
    </nav>
    ${homeTab === "dashboard" ? dashboardView()
      : homeTab === "chats" ? `<div id="erb-chat-mount"></div>`
      : homeTab === "diary" ? `<div id="erb-diary-mount"></div>`
      : homeTab === "friends" ? friendsView()
      : homeTab === "personal" ? personalView()
      : groupsView()}`;
}

function amtHtml(v) {
  if (v > 0) return `<span class="amt pos">gets ${money(v)}</span>`;
  if (v < 0) return `<span class="amt neg">owes ${money(v)}</span>`;
  return `<span class="amt zero">settled</span>`;
}

function balancesTab(g, bal) {
  const sets = calcSettlements(bal);
  const setRows = sets.map(s => {
    const iPay = s.from === me.uid, iGet = s.to === me.uid;
    const from = iPay ? "You" : nameOf(g, s.from);
    const to = iGet ? "you" : nameOf(g, s.to);
    const canSettle = iPay || iGet || isAdmin(g);
    return `
      <div class="item ${iPay ? "pay" : iGet ? "recv" : ""}">
        <span class="l">
          ${avatar(nameOf(g, s.from), "sm", emojiOf(g, s.from))}
          <span class="txt"><b>${esc(from)} ${iPay ? "pay" : "pays"} ${esc(to)}</b></span>
        </span>
        <span class="right">
          <span class="amt">${money(s.paise)}</span>
          <div class="settle-acts">
            <button class="mini neutral" style="margin-top:6px;" data-act="openPayHub" data-to="${esc(s.to)}" data-paise="${s.paise}">💳 Pay / QR</button>
            <button class="mini neutral" style="margin-top:6px;" data-act="remindWA" data-from="${esc(s.from)}" data-to="${esc(s.to)}" data-paise="${s.paise}">🔔 Remind</button>
            ${canSettle ? `<button class="settle-btn" data-act="settleUp" data-from="${esc(s.from)}" data-to="${esc(s.to)}" data-paise="${s.paise}">✓ Paid</button>` : ""}
          </div>
        </span>
      </div>`;
  }).join("");

  const memberRows = Object.entries(bal)
    .filter(([u, v]) => g.members.includes(u) || v !== 0)
    .sort((a, b) => b[1] - a[1])
    .map(([u, v]) => `
      <div class="item">
        <span class="l">
          ${avatar(nameOf(g, u), "sm", emojiOf(g, u))}
          <span class="txt"><b>${esc(nameOf(g, u))}${u === me.uid ? " (you)" : ""}${!g.members.includes(u) ? ` <span class="badge">Left</span>` : ""}</b></span>
        </span>
        ${amtHtml(v)}
      </div>`).join("");

  return `
    <div class="pay-hub-banner">
      <div><b>Group Payment Hub</b><small>All members' Payment QRs &amp; UPI IDs in one place.</small></div>
      <button class="btn primary" style="width:auto;padding:10px 14px;font-size:0.84rem;" data-act="openPayHub">💳 Payment QRs</button>
    </div>
    <h3 class="sub">Who pays whom</h3>
    <div class="list">${setRows || empty("✅", "All settled up", expenses.length ? "Nobody owes anyone." : "Add the first expense to start splitting.")}</div>
    <h3 class="sub">Everyone's balance</h3>
    <div class="list">${memberRows}</div>`;
}

function filterGroupExpenses(g) {
  const q = expSearch.trim().toLowerCase();
  return expenses.filter(e => {
    const isSettle = !!e.isSettlement || e.category === "settlement";
    if (expCat === "settlement") { if (!isSettle) return false; }
    else if (expCat !== "all") { if (isSettle || (e.category || "other") !== expCat) return false; }
    if (q) {
      const payerName = nameOf(g, e.payer).toLowerCase();
      const catLabel = isSettle ? "settlement paid" : catOf(e.category)[2].toLowerCase();
      return String(e.desc || "").toLowerCase().includes(q) || payerName.includes(q) || catLabel.includes(q);
    }
    return true;
  });
}

function expenseItemsHtml(g) {
  const filtered = filterGroupExpenses(g);
  if (!filtered.length) {
    const hasFilters = expSearch.trim() || expCat !== "all";
    return `<div class="list">${empty(
      hasFilters ? "🔍" : "🧾",
      hasFilters ? "No matching expenses" : "No expenses yet",
      hasFilters ? "Try clearing your search or choosing another category." : "Tap Add expense to record the first one."
    )}</div>`;
  }

  const shown = filtered.slice(0, expLimit);
  const moreCount = filtered.length - shown.length;

  const html = shown.map(e => {
    const date = new Date(e.createdAt || Date.now()).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
    const isSettle = !!e.isSettlement || e.category === "settlement";
    if (isSettle) {
      const toUid = e.participants && e.participants[0];
      return `
        <div class="item settlement">
          <span class="l"><span class="ico" style="background:var(--pos-bg)">💸</span>
            <span class="txt"><b>${esc(nameOf(g, e.payer))} paid ${esc(nameOf(g, toUid))} <span class="badge settled-badge">Settled</span></b><small>${date}</small></span></span>
          <span class="right"><span class="amt pos">${money(e.paise)}</span>
            ${(e.createdBy === me.uid || isAdmin(g)) ? `<br><button class="mini" data-act="delExp" data-id="${esc(e.id)}">Undo</button>` : ""}</span>
        </div>`;
    }
    const c = catOf(e.category), n = (e.participants || []).length;
    const splitLabel = e.splitType === "itemized" ? `itemized (${n})` : e.splitType === "percent" ? `by % (${n})` : e.splitType === "exact" ? `custom split (${n})` : `split ${n} ${n === 1 ? "way" : "ways"}`;
    const canEdit = e.createdBy === me.uid || isAdmin(g);
    return `
      <div class="item">
        <span class="l"><span class="ico" style="background:${c[3]}22">${c[1]}</span>
          <span class="txt">
            <b>${esc(e.desc)}${e.editedAt ? ` <span class="badge" style="opacity:0.75;">Edited</span>` : ""}</b>
            <small>${esc(nameOf(g, e.payer))} paid · ${c[2]} · ${splitLabel}</small><small>${date}</small>
          </span></span>
        <span class="right">
          <span class="amt">${money(e.paise)}</span>
          <div class="exp-row-acts">
            ${e.receiptUrl ? `<button class="mini neutral" data-act="viewReceipt" data-id="${esc(e.id)}">🧾 Receipt</button>` : ""}
            <button class="mini neutral" data-act="repeatExp" data-id="${esc(e.id)}">↻ Repeat</button>
            ${canEdit ? `<button class="mini neutral" data-act="editExp" data-id="${esc(e.id)}">Edit</button>` : ""}
            ${canEdit ? `<button class="mini" data-act="delExp" data-id="${esc(e.id)}">Delete</button>` : ""}
          </div>
        </span>
      </div>`;
  }).join("");

  return `<div class="list">${html}</div>${moreCount > 0 ? `<button type="button" class="btn ghost" style="margin-top:10px;width:100%;" data-act="loadMoreExp">Load ${Math.min(40, moreCount)} more (${moreCount} remaining)</button>` : ""}`;
}

function expensesTab(g) {
  const realTotal = expenses.filter(e => !e.isSettlement && e.category !== "settlement").reduce((s, e) => s + e.paise, 0);
  const settleCount = expenses.filter(e => !!e.isSettlement || e.category === "settlement").length;
  const pills = [["all", "All"], ...CATS.map(c => [c[0], `${c[1]} ${c[2]}`]), ["settlement", `💸 Settled${settleCount ? ` (${settleCount})` : ""}`]];

  return `
    ${expenses.length ? `
      <div class="exp-tools">
        <div class="search-wrap">
          <input id="expSearchInput" type="search" placeholder="Search expenses, payer, category..." value="${esc(expSearch)}" autocomplete="off">
          ${expSearch ? `<button type="button" class="search-clear" data-act="clearSearch" aria-label="Clear search">✕</button>` : ""}
        </div>
        <div class="cat-pills">
          ${pills.map(([k, label]) => `<button type="button" class="cat-pill ${expCat === k ? "on" : ""}" data-act="expCat" data-cat="${k}">${label}</button>`).join("")}
        </div>
        <div class="group-spend-strip"><span>Total group spend</span><b>${money(realTotal)}</b></div>
        <div class="export-bar" style="margin-bottom:0;">
          <button type="button" class="export-btn" data-act="exportGroupCsv">📥 Export CSV</button>
          <button type="button" class="export-btn" data-act="printGroupReceipt">🧾 Print / PDF Receipt</button>
        </div>
      </div>` : ""}
    ${buildGroupAnalytics(g)}
    <div id="expListWrap">${expenseItemsHtml(g)}</div>`;
}

function membersTab(g) {
  const amOwner = g.createdBy === me.uid, amAdmin = isAdmin(g);
  const addableFriends = friends.filter(f => !g.members.includes(f.uid));
  const rows = g.members.map(u => {
    const owner = u === g.createdBy, admin = isAdmin(g, u);
    const badge = owner ? `<span class="badge">Owner</span>` : admin ? `<span class="badge">Admin</span>` : "";
    const canToggleAdmin = amAdmin && !owner && u !== me.uid;
    const canRemove = u !== me.uid && !owner && (amOwner || (amAdmin && !admin));
    return `
      <div class="item">
        <span class="l">${avatar(nameOf(g, u), "", emojiOf(g, u))}<span class="txt"><b>${esc(nameOf(g, u))}${u === me.uid ? " (you)" : ""}${badge}</b></span></span>
        <div class="member-acts">
          ${u !== me.uid ? `<button class="mini neutral" data-act="viewUserProfile" data-uid="${esc(u)}">Profile</button>` : ""}
          ${canToggleAdmin ? `<button class="mini neutral" data-act="toggleAdmin" data-uid="${esc(u)}">${admin ? "Remove admin" : "Make admin"}</button>` : ""}
          ${canRemove ? `<button class="mini" data-act="removeMember" data-uid="${esc(u)}">Remove</button>` : ""}
        </div>
      </div>`;
  }).join("");

  const addFriendsHtml = addableFriends.length ? `
    <h3 class="sub">Invite friends directly</h3>
    <div class="list" style="margin-bottom:18px;">
      ${addableFriends.map(f => {
        const fName = f.displayName || f.username || "User";
        return `
          <div class="item">
            <span class="l">${avatar(fName, "sm", f.avatarEmoji || "")}<span class="txt"><b>${esc(fName)}</b><small>${esc(f.publicUid || "")}</small></span></span>
            <button class="settle-btn" style="margin-top:0;" data-act="addFriendToGroup" data-uid="${esc(f.uid)}">+ Add</button>
          </div>`;
      }).join("")}
    </div>` : "";

  return `
    <div class="invite">
      <small>Group code. Only people who have it can join.</small>
      <div class="code">${esc(g.id)}</div>
      <div class="row-btns">
        <button class="btn ghost" data-act="copyCode">Copy code</button>
        <button class="btn wa" data-act="shareWA">Send on WhatsApp</button>
      </div>
    </div>
    ${addFriendsHtml}
    <p class="note" style="margin:0 0 12px">${amOwner ? "You are the owner of this group." : amAdmin ? "You are an admin of this group." : "Admins can manage group name, expenses, and messages."}</p>
    <div class="list">${rows}</div>
    <div class="danger-zone">
      ${amOwner ? `<button class="btn danger" data-act="deleteGroup">Delete group permanently</button>` : `<button class="btn danger" data-act="leaveGroup">Leave group</button>`}
    </div>`;
}

function chatTab(g) {
  const rows = messages.map(m => {
    const mine = m.senderId === me.uid;
    const known = nameOf(g, m.senderId);
    const sender = mine ? "You" : (known !== "Someone" ? known : (m.senderName || known));
    const canDelete = mine || isAdmin(g);
    const adminBadge = isAdmin(g, m.senderId) ? `<span class="badge">Admin</span>` : "";
    const time = new Date(m.createdAt || Date.now()).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
    return `
      <div class="item" style="align-items:flex-start;">
        <div class="txt" style="min-width:0;width:100%;">
          <b>${esc(sender)}${adminBadge}</b>
          <div style="white-space:pre-wrap;overflow-wrap:anywhere;margin-top:5px;">${esc(m.text)}</div>
          <small>${time}</small>
          ${canDelete ? `<button class="mini" data-act="delMsg" data-id="${esc(m.id)}">Delete</button>` : ""}
        </div>
      </div>`;
  }).join("");

  return `
    <section class="panel" style="margin-top:14px;">
      <h3 style="margin-top:0;">Group Chat</h3>
      <div id="chatScroll">${rows || empty("💬", "No messages yet", "Start the conversation!")}</div>
      <form id="messageForm" style="display:flex;gap:8px;margin-top:14px;">
        <input name="text" maxlength="1000" placeholder="Write a message..." autocomplete="off" required style="flex:1;min-width:0;">
        <button class="btn primary" type="submit" style="width:auto;flex:none;padding:12px 18px;">Send</button>
      </form>
      <p class="note">Showing latest ${messages.length} messages · visible to everyone in this group.</p>
    </section>`;
}

function renderGroup(g) {
  const bal = calcBalances(g);
  const mine = bal[me.uid] || 0;
  const realCount = expenses.filter(e => !e.isSettlement && e.category !== "settlement").length;
  const tabs = [["balances", "Balances"], ["expenses", "Expenses"], ["members", "Members"], ["diary", "Diary"], ["chat", "Chat"]];
  const body = tab === "expenses" ? expensesTab(g)
    : tab === "members" ? membersTab(g)
    : tab === "diary" ? `<div id="erb-diary-mount"></div>`
    : tab === "chat" ? `<div id="erb-chat-mount"></div>`
    : balancesTab(g, bal);

  $app.innerHTML = `
    <header class="top">
      <button class="link-btn" data-act="back">‹ Groups</button>
      <div class="title"><b>${esc(g.name)}</b><small>${g.members.length} ${g.members.length === 1 ? "member" : "members"}</small></div>
      ${isAdmin(g) ? `<button class="link-btn" data-act="openRename">Rename</button>` : `<span class="spacer"></span>`}
    </header>
    <section class="ticket ${mine > 0 ? "pos" : mine < 0 ? "neg" : ""}">
      <small>${mine > 0 ? "You are owed" : mine < 0 ? "You owe" : "You are all settled up"}</small>
      <strong>${money(mine)}</strong>
      <div class="dash">${realCount} ${realCount === 1 ? "expense" : "expenses"} in this group</div>
    </section>
    <nav class="tabs">
      ${tabs.map(([k, label]) => `<button class="${tab === k ? "on" : ""}" data-act="tab" data-tab="${k}">${label}${k === "expenses" && realCount ? `<i>${realCount}</i>` : ""}</button>`).join("")}
    </nav>
    ${body}
    ${tab === "chat" || tab === "members" ? "" : `<button class="fab" data-act="openAdd">+ Add expense</button>`}`;
}

/* ================= modals ================= */
function openModal(html) {
  const m = $("modal");
  m.innerHTML = `<div class="sheet">${html}</div>`;
  m.classList.remove("hidden");
  setTimeout(() => { const f = m.querySelector("input:not([type=hidden]):not([type=radio]):not([type=checkbox]):not([type=file])"); if (f) f.focus(); }, 60);
}
function closeModal() {
  const m = $("modal");
  m.classList.add("hidden");
  m.innerHTML = "";
}

function openCreate() {
  openModal(`
    <h3>Create a group</h3><p class="help">You get a private code to share with friends.</p>
    <form id="createForm">
      <label for="gn">Group name</label>
      <input id="gn" name="name" maxlength="40" placeholder="Weekend trip, Apartment 4B, Team lunch" required>
<label for="gcur">Group currency</label>
<select id="gcur" name="currency">${currencyOptionsHtml(userCurrency())}</select>
      <div class="err"></div>
      <div class="row-btns"><button type="button" class="btn ghost" data-act="closeModal">Cancel</button><button type="submit" class="btn primary">Create group</button></div>
    </form>`);
}

function openRename() {
  const g = currentGroup();
  if (!g || !isAdmin(g)) return;
  openModal(`
    <h3>Rename group</h3><p class="help">Everyone in the group will see the new name.</p>
    <form id="renameForm">
      <label for="rn">Group name</label>
      <input id="rn" name="name" maxlength="40" value="${esc(g.name)}" required>
      <div class="err"></div>
      <div class="row-btns"><button type="button" class="btn ghost" data-act="closeModal">Cancel</button><button type="submit" class="btn primary">Save name</button></div>
    </form>`);
  setTimeout(() => { const f = $("rn"); if (f) f.select(); }, 80);
}

function openJoin(prefill = "") {
  openModal(`
    <h3>Join a group</h3><p class="help">Enter the 6-character code your friend shared.</p>
    <form id="joinForm">
      <label for="gc">Group code</label>
      <input id="gc" name="code" maxlength="6" autocapitalize="characters" autocomplete="off" value="${esc(prefill)}" placeholder="K7P2QX" required>
      <div class="err"></div>
      <div class="row-btns"><button type="button" class="btn ghost" data-act="closeModal">Cancel</button><button type="submit" class="btn primary">Join group</button></div>
    </form>`);
}

function openBudget() {
  const cur = profile.monthlyBudget ? (profile.monthlyBudget / 100).toFixed(2).replace(/\.00$/, "") : "";
  openModal(`
    <h3>Monthly budget</h3><p class="help">Set a monthly spending limit for your personal expenses. Enter 0 to remove it.</p>
    <form id="budgetForm">
      <label for="bm">Budget amount in ₹</label>
      <input id="bm" name="budget" type="number" inputmode="decimal" min="0" step="1" placeholder="10000" value="${esc(cur)}">
      <div class="err"></div>
      <div class="row-btns"><button type="button" class="btn ghost" data-act="closeModal">Cancel</button><button type="submit" class="btn primary">Save budget</button></div>
    </form>`);
}

function openIncome() {
  const curPaise = incomeForMonth(month);
  const cur = curPaise ? (curPaise / 100).toFixed(2).replace(/\.00$/, "") : "";
  openModal(`
    <h3>Monthly income &amp; pocket money</h3>
    <p class="help">Track your savings for <b>${esc(monthLabel(month))}</b>. Enter 0 to clear.</p>
    <form id="incomeForm">
      <label for="incAmt">Income amount in ₹</label>
      <input id="incAmt" name="income" type="number" inputmode="decimal" min="0" step="1" placeholder="15000" value="${esc(cur)}">
      <label style="display:flex;align-items:center;gap:8px;margin-top:10px;font-weight:600;font-size:0.84rem;cursor:pointer;">
        <input type="checkbox" name="asDefault" checked style="width:16px;height:16px;margin:0;">
        <span>Use as default monthly income for future months</span>
      </label>
      <div class="err"></div>
      <div class="row-btns"><button type="button" class="btn ghost" data-act="closeModal">Cancel</button><button type="submit" class="btn primary">Save income</button></div>
    </form>`);
}

function openProfile(activeTab = "profile") {
  const curName = myName(), curEmoji = myEmoji(), curBio = profile.bio || "", curUpi = profile.upiId || "", curUid = profile.publicUid || "Generating…";
  pendingQrData = profile.paymentQr || "";
  const isProf = activeTab !== "password";

  openModal(`
    <h3>Profile settings</h3>
    <p class="help">${me.isGoogle ? "Signed in with Google" : `Login ID: <b>@${esc(me.username)}</b>`} · UID: <b>${esc(curUid)}</b> <button type="button" class="link-btn" style="padding:0 4px;font-size:0.82rem;" data-act="copyMyUid">Copy</button></p>
    ${window.ErbiumPremium?.state?.me?.isAdmin ? `<button type="button" class="btn ghost" style="margin-top:10px;width:100%;" data-act="openAdmin">🛡️ Admin Payments Panel</button>` : ""}
    ${me.isGoogle ? "" : `
      <div class="seg" style="margin-top:14px;">
        <button type="button" class="${isProf ? "on" : ""}" data-act="profileTab" data-tab="profile">Profile &amp; QR</button>
        <button type="button" class="${isProf ? "" : "on"}" data-act="profileTab" data-tab="password">Password</button>
      </div>`}
    <div id="prof-pane-profile" class="${isProf ? "" : "hidden"}">
      <form id="profileForm">
        <input type="hidden" name="avatarEmoji" value="${esc(curEmoji)}">
        <div class="profile-preview">
          <div id="profPreviewAvatar">${avatar(curName, "", curEmoji)}</div>
          <div><b id="profPreviewName">${esc(curName)}</b><small>Visible in all your groups &amp; friend list</small></div>
        </div>
        <label for="dn">Display name</label>
        <input id="dn" name="displayName" maxlength="24" value="${esc(curName)}" placeholder="Your name" required>
        <label for="ubio">Bio (optional)</label>
        <input id="ubio" name="bio" maxlength="80" value="${esc(curBio)}" placeholder="Hey there! I'm on Erbium.">
        <label for="ucur">Preferred currency</label>
<select id="ucur" name="currency">${currencyOptionsHtml(userCurrency())}</select>
        <label for="uupi">UPI ID (for 1-tap payments)</label>
        <input id="uupi" name="upiId" maxlength="60" value="${esc(curUpi)}" placeholder="yourname@okaxis">
        <span class="lbl">Payment QR Code (shown in Group Payment Hub)</span>
        <input type="file" id="qrFileInput" accept="image/*" hidden>
        <div class="upload-box">
          <div id="qrPreviewWrap">${pendingQrData ? `<img src="${pendingQrData}" class="qr-thumb" alt="Payment QR">` : `<small class="note" style="margin:0;">No QR uploaded yet.</small>`}</div>
          <div class="upload-btns">
            <button type="button" class="mini neutral" style="margin-top:0;" data-act="pickQr">📷 ${pendingQrData ? "Change QR" : "Upload QR"}</button>
            ${pendingQrData ? `<button type="button" class="mini" style="margin-top:0;" data-act="removeQr">Remove</button>` : ""}
          </div>
        </div>
        <span class="lbl">Avatar emoji</span>
        <div class="emoji-grid">${AVATAR_EMOJIS.map(em => `<button type="button" class="emoji-opt ${curEmoji === em ? "on" : ""}" data-act="pickEmoji" data-emoji="${esc(em)}">${em || "Aa"}</button>`).join("")}</div>
        <div class="err"></div>
        <div class="row-btns"><button type="button" class="btn ghost" data-act="closeModal">Cancel</button><button type="submit" class="btn primary">Save profile</button></div>
      </form>
    </div>
    <div id="prof-pane-password" class="${isProf ? "hidden" : ""}">
      <form id="passwordForm">
        <label for="curpw">Current password</label><input id="curpw" name="currentPassword" type="password" autocomplete="current-password" required>
        <label for="newpw">New password</label><input id="newpw" name="newPassword" type="password" autocomplete="new-password" required>
        <label for="confpw">Confirm new password</label><input id="confpw" name="confirmPassword" type="password" autocomplete="new-password" required>
        <div class="err"></div>
        <div class="row-btns"><button type="button" class="btn ghost" data-act="closeModal">Cancel</button><button type="submit" class="btn primary">Update password</button></div>
      </form>
    </div>`);
}

async function openPaymentHub(g, focusUid = null, amountPaise = 0) {
  openModal(`<div class="splash" style="padding:36px 0;">Loading Payment QRs…</div>`);
  try {
    const list = await Promise.all(
      g.members.map(async uid => {
        const d = await fetchUserCached(uid);
        return { uid, name: d.displayName || nameOf(g, uid), emoji: d.avatarEmoji || emojiOf(g, uid), upiId: d.upiId || "", paymentQr: d.paymentQr || "" };
      })
    );
    if (focusUid) list.sort((a, b) => (a.uid === focusUid ? -1 : b.uid === focusUid ? 1 : 0));

    const cards = list.map(m => {
      const isFocused = focusUid && m.uid === focusUid;
      const payPaise = isFocused ? amountPaise : 0;
      const payControl = m.upiId ? `<button type="button" class="settle-btn" style="margin-top:0;" data-act="payUpi" data-upi="${esc(m.upiId)}" data-name="${esc(m.name)}" data-paise="${payPaise}">Pay via UPI</button>` : "";
      return `
        <div class="qr-member-card ${isFocused ? "highlight" : ""}">
          <div class="qr-member-head">
            <span class="l">${avatar(m.name, "sm", m.emoji)}<b>${esc(m.name)}${m.uid === me.uid ? " (you)" : ""}</b></span>
            ${isFocused && amountPaise > 0 ? `<span class="badge settled-badge">Pay ${money(amountPaise)}</span>` : ""}
          </div>
          ${m.paymentQr ? `<img src="${m.paymentQr}" class="qr-full-img" alt="${esc(m.name)} Payment QR">` : `<div class="qr-empty-box">No QR uploaded yet${m.uid === me.uid ? ` · <button type="button" class="link-btn" style="padding:0;" data-act="openProfile">Upload yours</button>` : ""}</div>`}
          ${m.upiId ? `<div class="upi-row"><code>${esc(m.upiId)}</code><div class="upi-acts"><button type="button" class="mini neutral" style="margin-top:0;" data-act="copyUpi" data-upi="${esc(m.upiId)}">Copy</button>${payControl}</div></div>` : ""}
        </div>`;
    }).join("");

    openModal(`
      <h3>💳 Group Payment Hub</h3><p class="help">Scan any member's QR or pay via UPI in one place.</p>
      <div class="qr-hub-list">${cards}</div>
      <div style="margin-top:14px;"><button type="button" class="btn ghost" data-act="closeModal">Close</button></div>`);
  } catch (err) {
    console.error(err); closeModal(); toast("Could not load Payment QRs.", "bad");
  }
}

/* --- Pay via UPI --- */
const upiNote = g => ("Settle up: " + (g && g.name ? g.name : "group")).slice(0, 50);
function upiQuery(upi, name, paise, note) {
  const cleanUpi = encodeURIComponent(String(upi || "").trim()).replace(/%40/g, "@");
  const cleanName = encodeURIComponent(String(name || "Friend").trim());
  let q = `pa=${cleanUpi}&pn=${cleanName}&cu=INR`;
  if (paise > 0) q += `&am=${(paise / 100).toFixed(2)}`;
  if (note) q += `&tn=${encodeURIComponent(note)}`;
  return q;
}
function payPlatform() {
  const ua = navigator.userAgent || "", touch = navigator.maxTouchPoints || 0;
  if (/Android/i.test(ua)) return "android";
  if (/iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && touch > 1)) return "ios";
  if (/Linux|X11/i.test(ua) && touch > 1) return "android";
  return "desktop";
}
const UPI_APPS = [
  { name: "Google Pay", pkg: "com.google.android.apps.nbu.paisa.user", ios: "gpay://upi/pay?" },
  { name: "PhonePe",    pkg: "com.phonepe.app",                          ios: "phonepe://pay?" },
  { name: "Paytm",      pkg: "net.one97.paytm",                          ios: "paytmmp://pay?" },
  { name: "BHIM",       pkg: "in.org.npci.upiapp",                       ios: "" }
];
const playUrl = pkg => `https://play.google.com/store/apps/details?id=${pkg}`;
const androidIntent = (q, pkg) => `intent://pay?${q}#Intent;scheme=upi;package=${pkg};S.browser_fallback_url=${encodeURIComponent(playUrl(pkg))};end`;
const androidAnyIntent = q => `intent://pay?${q}#Intent;scheme=upi;end`;

let upiCopied = false, upiWatchTimer = null;
async function copyUpiId(upi) {
  try { await navigator.clipboard.writeText(upi); upiCopied = true; } catch { upiCopied = false; }
  const st = $("upiCopyState"); if (st) st.textContent = upiCopied ? "UPI ID copied" : "Tap Copy to copy the UPI ID";
  return upiCopied;
}
function watchUpiOpen(upi, paise, link) {
  clearTimeout(upiWatchTimer);
  let stop;
  const cancel = () => { clearTimeout(upiWatchTimer); stop(); };
  const onVis = () => { if (document.visibilityState === "hidden") cancel(); };
  stop = () => { document.removeEventListener("visibilitychange", onVis); window.removeEventListener("pagehide", cancel); window.removeEventListener("blur", cancel); };
  document.addEventListener("visibilitychange", onVis); window.addEventListener("pagehide", cancel); window.addEventListener("blur", cancel);
  upiWatchTimer = setTimeout(() => { stop(); showNoUpiApp(upi, paise, link); }, 2200);
}
function showNoUpiApp(upi, paise, link) {
  const install = UPI_APPS.slice(0, 3).map(a => `<a class="btn primary" style="text-decoration:none;" target="_blank" rel="noopener" href="${esc(playUrl(a.pkg))}">Install ${a.name}</a>`).join("");
  openModal(`
    <h3>No payment app found</h3><p class="help">Install a UPI app or scan the QR with another phone.</p>
    <div class="upi-row" style="margin-top:12px;"><div><code>${esc(upi)}</code><br><small id="upiCopyState" class="note" style="margin:0;">${upiCopied ? "UPI ID copied" : "Tap Copy"}</small></div><button type="button" class="mini neutral" style="margin-top:0;" data-act="copyUpi" data-upi="${esc(upi)}">Copy</button></div>
    <div style="display:grid;gap:10px;margin-top:14px;">${install}<button type="button" class="btn ghost" data-act="showUpiQr" data-upi="${esc(upi)}" data-paise="${paise}" data-link="${esc(link)}">Scan QR with another phone</button><button type="button" class="btn ghost" data-act="closeModal">Close</button></div>`);
}
function loadQrLib() {
  if (window.QRCode) return Promise.resolve();
  return new Promise((res, rej) => { const s = document.createElement("script"); s.src = "https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js"; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
}
async function showUpiQr(upi, paise, link) {
  openModal(`
    <h3>Scan to pay</h3><p class="help">Scan with any UPI app${paise > 0 ? ` to pay ${money(paise)}` : ""}.</p>
    <div style="display:grid;place-items:center;margin:14px 0;"><div id="upiQr" style="background:#fff;padding:12px;border-radius:14px;min-width:200px;min-height:200px;display:grid;place-items:center;"><small style="color:#667085;">Making QR code…</small></div></div>
    <div class="upi-row"><code>${esc(upi)}</code><button type="button" class="mini neutral" style="margin-top:0;" data-act="copyUpi" data-upi="${esc(upi)}">Copy</button></div>
    <div style="margin-top:14px;"><button type="button" class="btn ghost" data-act="closeModal">Close</button></div>`);
  try {
    await loadQrLib();
    const box = $("upiQr"); if (!box) return; box.innerHTML = "";
    new window.QRCode(box, { text: link, width: 200, height: 200, colorDark: "#000000", colorLight: "#ffffff", correctLevel: window.QRCode.CorrectLevel.M });
  } catch {
    const box = $("upiQr"); if (box) box.innerHTML = `<small style="color:#667085;text-align:center;">Copy the UPI ID and pay from your phone.</small>`;
  }
}
function payViaUpi(upi, name, paise) {
  const q = upiQuery(upi, name, paise, upiNote(currentGroup())), platform = payPlatform(), link = "upi://pay?" + q;
  if (platform === "desktop") return showUpiQr(upi, paise, link);
  copyUpiId(upi);
  if (platform === "android") {
    const btns = UPI_APPS.map(a => `<a class="btn primary" style="text-decoration:none;" href="${esc(androidIntent(q, a.pkg))}">${a.name}</a>`).join("");
    openModal(`
      <h3>Pay with</h3><p class="help">Choose a UPI app${paise > 0 ? ` to pay ${money(paise)}` : ""}.</p>
      <div class="upi-row" style="margin-top:12px;"><div><code>${esc(upi)}</code><br><small id="upiCopyState" class="note" style="margin:0;">UPI ID copied</small></div><button type="button" class="mini neutral" style="margin-top:0;" data-act="copyUpi" data-upi="${esc(upi)}">Copy</button></div>
      <div style="display:grid;gap:10px;margin-top:14px;"><a class="btn primary" style="text-decoration:none;" data-act="payOtherUpi" data-upi="${esc(upi)}" data-paise="${paise}" data-link="${esc(link)}" href="${esc(androidAnyIntent(q))}">Choose Any Installed UPI App</a>${btns}<button type="button" class="btn ghost" data-act="showUpiQr" data-upi="${esc(upi)}" data-paise="${paise}" data-link="${esc(link)}">Show QR Code</button><button type="button" class="btn ghost" data-act="closeModal">Cancel</button></div>`);
    return;
  }
  const apps = UPI_APPS.filter(a => a.ios).map(a => `<a class="btn primary" style="text-decoration:none;" href="${esc(a.ios + q)}">${a.name}</a>`).join("");
  openModal(`
    <h3>Pay with</h3><p class="help">Choose a payment app${paise > 0 ? ` to pay ${money(paise)}` : ""}.</p>
    <div class="upi-row" style="margin-top:12px;"><div><code>${esc(upi)}</code></div><button type="button" class="mini neutral" style="margin-top:0;" data-act="copyUpi" data-upi="${esc(upi)}">Copy</button></div>
    <div style="display:grid;gap:10px;margin-top:14px;">${apps}<button type="button" class="btn ghost" data-act="showUpiQr" data-upi="${esc(upi)}" data-paise="${paise}" data-link="${esc(link)}">Show QR Code</button><button type="button" class="btn ghost" data-act="closeModal">Cancel</button></div>`);
}

function openReceiptModal(expId) {
  const e = expenses.find(x => x.id === expId);
  if (!e || !e.receiptUrl) return;
  openModal(`
    <h3>🧾 Receipt Photo</h3><p class="help">${esc(e.desc)} · ${money(e.paise)}</p>
    <div style="margin:14px 0;text-align:center;"><img src="${e.receiptUrl}" class="receipt-full-img" alt="Receipt photo"></div>
    <button type="button" class="btn ghost" data-act="closeModal">Close</button>`);
}

async function openUserProfile(uid) {
  openModal(`<div class="splash" style="padding:36px 0;">Loading profile…</div>`);
  try {
    const u = await fetchUserCached(uid, true);
    const uName = u.displayName || u.username || "User";
    const isMe = uid === me.uid, isFriend = friends.some(f => f.uid === uid), hasReq = friendRequests.some(r => r.fromUid === uid);
    const mutual = groups.filter(g => g.members && g.members.includes(uid));
    let actionRow = `<button type="button" class="btn ghost" data-act="closeModal">Close</button>`;
    if (!isMe) {
      if (isFriend) actionRow = `<div class="row-btns"><button type="button" class="btn primary" data-act="openDM" data-uid="${esc(uid)}">💬 Message</button><button type="button" class="btn danger" data-act="removeFriendModal" data-uid="${esc(uid)}">Remove friend</button></div>`;
      else if (hasReq) actionRow = `<div class="row-btns"><button type="button" class="btn ghost" data-act="declineFriendModal" data-uid="${esc(uid)}">Decline</button><button type="button" class="btn primary" data-act="acceptFriendModal" data-uid="${esc(uid)}">Accept friend</button></div>`;
      else actionRow = `<div class="row-btns"><button type="button" class="btn ghost" data-act="closeModal">Close</button><button type="button" class="btn primary" data-act="sendFriendReqModal" data-uid="${esc(uid)}">+ Add friend</button></div>`;
    }
    openModal(`
      <div class="profile-modal-head">
        ${avatar(uName, "lg", u.avatarEmoji || "")}
        <h3>${esc(uName)}${isFriend ? ` <span class="badge settled-badge">Friend</span>` : ""}</h3>
        <p class="help">@${esc(u.username || "user")} · <strong style="font-family:var(--font-mono);">${esc(u.publicUid || "No UID")}</strong></p>
        ${u.bio ? `<p class="profile-bio">${esc(u.bio)}</p>` : `<p class="profile-bio muted">No bio added yet.</p>`}
      </div>
      ${u.paymentQr || u.upiId ? `<div class="mutual-box" style="text-align:center;"><small>Payment details</small>${u.paymentQr ? `<img src="${u.paymentQr}" class="qr-thumb" style="margin:6px auto;" alt="Payment QR">` : ""}${u.upiId ? `<div class="upi-row" style="margin-top:8px;"><code>${esc(u.upiId)}</code><button type="button" class="mini neutral" style="margin-top:0;" data-act="copyUpi" data-upi="${esc(u.upiId)}">Copy</button></div>` : ""}</div>` : ""}
      <div class="mutual-box"><small>Mutual groups (${mutual.length})</small>${mutual.length ? `<div class="mutual-tags">${mutual.map(g => `<span class="badge" style="margin:0;">${esc(g.name)}</span>`).join("")}</div>` : `<div class="note" style="margin-top:4px;">No shared groups yet.</div>`}</div>
      ${actionRow}`);
  } catch (err) {
    console.error(err); closeModal(); toast("Could not load profile.", "bad");
  }
}

/* Itemized Restaurant Split Helpers */
function makeItemRowHtml(g, item = { name: "", price: "", who: g.members }) {
  const whoSet = new Set(item.who || g.members);
  return `
    <div class="itm-row" style="padding:10px;border-radius:12px;border:1.5px solid var(--erb-card-border);background:var(--card,#fff);margin-bottom:8px;">
      <div style="display:flex;gap:6px;align-items:center;margin-bottom:7px;">
        <input type="text" data-itm-name placeholder="Item (e.g. Pizza, Coffee)" value="${esc(item.name || "")}" maxlength="40" style="flex:1;padding:8px 10px;font-size:0.84rem;">
        <input type="number" data-itm-price inputmode="decimal" min="0" step="0.01" placeholder="₹0" value="${esc(item.price || "")}" style="width:94px;padding:8px 10px;font-size:0.84rem;font-family:var(--font-mono);">
        <button type="button" class="mini" data-act="delBillItem" style="margin:0;padding:6px 9px;" aria-label="Remove item">✕</button>
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:5px;">
        ${g.members.map(u => `
          <label style="display:inline-flex;align-items:center;gap:4px;padding:3px 8px;border-radius:999px;border:1px solid var(--line,rgba(0,0,0,0.14));font-size:0.74rem;font-weight:600;cursor:pointer;">
            <input type="checkbox" data-itm-uid="${esc(u)}" ${whoSet.has(u) ? "checked" : ""} style="width:13px;height:13px;margin:0;">
            <span>${esc(nameOf(g, u))}</span>
          </label>`).join("")}
      </div>
    </div>`;
}

function computeItemizedShares(form) {
  const rows = [...form.querySelectorAll("#itemized-rows .itm-row")];
  const raw = {};
  let itemsSum = 0;
  for (const r of rows) {
    const pricePaise = Math.round((parseFloat(r.querySelector("[data-itm-price]")?.value) || 0) * 100);
    const uids = [...r.querySelectorAll("input[data-itm-uid]:checked")].map(c => c.dataset.itmUid);
    if (pricePaise > 0 && uids.length) {
      itemsSum += pricePaise;
      const each = pricePaise / uids.length;
      uids.forEach(u => { raw[u] = (raw[u] || 0) + each; });
    }
  }
  const taxPaise = Math.round((parseFloat(form.querySelector("#itm-tax")?.value) || 0) * 100);
  const grandPaise = itemsSum + taxPaise;
  const activeUids = Object.keys(raw);
  if (!activeUids.length || grandPaise <= 0) return { shares: {}, grandPaise: 0 };

  if (taxPaise > 0 && itemsSum > 0) {
    activeUids.forEach(u => { raw[u] += (raw[u] / itemsSum) * taxPaise; });
  }
  const floored = activeUids.map(uid => ({ uid, base: Math.floor(raw[uid]), frac: raw[uid] - Math.floor(raw[uid]) }));
  let rem = grandPaise - floored.reduce((s, x) => s + x.base, 0);
  [...floored].sort((a, b) => b.frac - a.frac || a.uid.localeCompare(b.uid)).forEach((x, i) => { if (i < rem) x.base += 1; });
  const shares = {};
  floored.forEach(x => { if (x.base > 0) shares[x.uid] = x.base; });
  return { shares, grandPaise };
}

function openAdd(editExp = null) {
  const g = currentGroup();
  if (!g) return;
  const isEdit = !!(editExp && editExp.id), hasSrc = !!editExp;
  const rawMode = (editExp && editExp.splitType) || "equal";
  const splitMode = ["equal", "exact", "percent", "itemized"].includes(rawMode) ? rawMode : "equal";
  const selCat = (editExp && editExp.category) || CATS[0][0], selPayer = (editExp && editExp.payer) || me.uid;
  const initAmt = editExp ? (editExp.paise / 100).toFixed(2).replace(/\.00$/, "") : "";
  pendingReceiptData = (editExp && editExp.receiptUrl) || "";

  const exactRows = g.members.map(u => {
    const val = (hasSrc && (splitMode === "exact" || splitMode === "itemized") && editExp.shares && editExp.shares[u]) ? (editExp.shares[u] / 100).toFixed(2) : "";
    return `<div class="split-row"><span class="l">${avatar(nameOf(g, u), "sm", emojiOf(g, u))}<span>${esc(nameOf(g, u))}${u === me.uid ? " (you)" : ""}</span></span><span class="split-inp"><span class="unit">₹</span><input type="number" inputmode="decimal" min="0" step="0.01" placeholder="0.00" value="${esc(val)}" data-uid="${esc(u)}"></span></div>`;
  }).join("");

  const pctRows = g.members.map(u => {
    const val = (hasSrc && splitMode === "percent" && editExp.shares && editExp.shares[u] && editExp.paise > 0) ? Number(((editExp.shares[u] / editExp.paise) * 100).toFixed(2)) : "";
    return `<div class="split-row"><span class="l">${avatar(nameOf(g, u), "sm", emojiOf(g, u))}<span>${esc(nameOf(g, u))}${u === me.uid ? " (you)" : ""}</span></span><span class="split-inp"><span class="split-sub" data-pct-amt="${esc(u)}">₹0.00</span><input type="number" inputmode="decimal" min="0" max="100" step="0.01" placeholder="0" value="${esc(val)}" data-uid="${esc(u)}"><span class="unit">%</span></span></div>`;
  }).join("");

  const initItems = [
    makeItemRowHtml(g, { name: "", price: "", who: g.members }),
    makeItemRowHtml(g, { name: "", price: "", who: g.members })
  ].join("");

  openModal(`
    <h3>${isEdit ? "Edit expense" : "Add expense"}</h3>
    <form id="expForm">
      <input type="hidden" name="editId" value="${isEdit ? esc(editExp.id) : ""}">
      <input type="hidden" name="splitType" value="${esc(splitMode)}">
      <label for="ed">What was it for?</label>
      <input id="ed" name="desc" maxlength="60" value="${hasSrc ? esc(editExp.desc) : ""}" placeholder="Dinner, cab, Wi-Fi bill" required>
      <div class="exp-hero-box">
        <label for="ea">Total Amount (₹)</label>
        <input id="ea" name="amount" type="number" inputmode="decimal" min="0.01" step="0.01" value="${esc(initAmt)}" placeholder="0.00" required>
      </div>
      <span class="lbl">Category</span>
      <div class="cat-grid-pro">${CATS.map(c => `<label class="cat-tile"><input type="radio" name="category" value="${c[0]}" ${c[0] === selCat ? "checked" : ""}><span class="cat-tile-box"><span class="cat-tile-ico">${c[1]}</span><span class="cat-tile-lbl">${c[2]}</span></span></label>`).join("")}</div>
      <label for="ep">Paid by</label>
      <select id="ep" name="payer">${g.members.map(u => `<option value="${esc(u)}" ${u === selPayer ? "selected" : ""}>${esc(nameOf(g, u))}${u === me.uid ? " (you)" : ""}</option>`).join("")}</select>
      <span class="lbl">Receipt photo (optional)</span>
      <input type="file" id="receiptFileInput" accept="image/*" hidden>
      <div class="upload-box">
        <div id="receiptPreviewWrap">${pendingReceiptData ? `<img src="${pendingReceiptData}" class="receipt-thumb" alt="Receipt">` : `<small class="note" style="margin:0;">Attach a bill or receipt photo.</small>`}</div>
        <div class="upload-btns">
          <button type="button" class="mini neutral" style="margin-top:0;" data-act="pickReceipt">📷 ${pendingReceiptData ? "Change" : "Attach"}</button>
          ${pendingReceiptData ? `<button type="button" class="mini" style="margin-top:0;" data-act="removeReceipt">Remove</button>` : ""}
        </div>
      </div>
      <span class="lbl">Split type</span>
      <div class="seg" style="grid-template-columns:repeat(4,1fr);">
        <button type="button" class="${splitMode === "equal" ? "on" : ""}" data-act="splitMode" data-mode="equal">Equal</button>
        <button type="button" class="${splitMode === "exact" ? "on" : ""}" data-act="splitMode" data-mode="exact">Exact ₹</button>
        <button type="button" class="${splitMode === "percent" ? "on" : ""}" data-act="splitMode" data-mode="percent">Percent %</button>
        <button type="button" class="${splitMode === "itemized" ? "on" : ""}" data-act="splitMode" data-mode="itemized">🍕 Items</button>
      </div>
      <div id="split-equal" class="split-pane ${splitMode === "equal" ? "" : "hidden"}">
        <div class="splitlabel" style="margin-top:10px"><span class="lbl" style="margin:0">Split equally between</span><button type="button" class="link-btn" data-act="toggleAll">Clear all</button></div>
        <div class="split-card-grid">${g.members.map(u => {
          const checked = !hasSrc || (editExp.participants && editExp.participants.includes(u));
          return `<label class="split-member-card"><input type="checkbox" value="${esc(u)}" ${checked ? "checked" : ""}><span class="smc-inner">${avatar(nameOf(g, u), "sm", emojiOf(g, u))}<span class="smc-meta"><b>${esc(nameOf(g, u))}${u === me.uid ? " (you)" : ""}</b><small data-eq-share="${esc(u)}">₹0.00</small></span><span class="smc-check">✓</span></span></label>`;
        }).join("")}</div>
      </div>
      <div id="split-exact" class="split-pane ${splitMode === "exact" ? "" : "hidden"}">
        <div class="splitlabel" style="margin-top:10px"><span class="lbl" style="margin:0">Enter each person's ₹ share</span><button type="button" class="link-btn" data-act="fillSplit">Fill equally</button></div>
        <div class="split-rows">${exactRows}</div>
      </div>
      <div id="split-percent" class="split-pane ${splitMode === "percent" ? "" : "hidden"}">
        <div class="splitlabel" style="margin-top:10px"><span class="lbl" style="margin:0">Enter each person's % share</span><button type="button" class="link-btn" data-act="fillSplit">Fill equally</button></div>
        <div class="split-rows">${pctRows}</div>
      </div>
      <div id="split-itemized" class="split-pane ${splitMode === "itemized" ? "" : "hidden"}">
        <div class="splitlabel" style="margin-top:10px"><span class="lbl" style="margin:0">Assign dishes/items to people</span><button type="button" class="link-btn" data-act="addBillItem">+ Add item</button></div>
        <div id="itemized-rows">${initItems}</div>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:6px;">
          <span style="font-size:0.8rem;font-weight:700;">Extra Tax / GST / Tip (₹)</span>
          <input type="number" id="itm-tax" inputmode="decimal" min="0" step="0.01" placeholder="0.00" style="width:110px;padding:7px 9px;font-family:var(--font-mono);">
        </div>
      </div>
      <div class="hint" id="perPerson"></div>
      <div class="err"></div>
      <div class="row-btns"><button type="button" class="btn ghost" data-act="closeModal">Cancel</button><button type="submit" class="btn primary">${isEdit ? "Update expense" : "Save expense"}</button></div>
    </form>`);
  updatePreview();
}

function openAddPersonal() {
  openModal(`
    <h3>Add personal expense</h3><p class="help">Only you can see this.</p>
    <form id="personalForm">
      <label for="pd">What was it for?</label><input id="pd" name="desc" maxlength="60" placeholder="Lunch, auto fare, recharge" required>
      <label for="pa">Amount in ₹</label><input id="pa" name="amount" type="number" inputmode="decimal" min="0.01" step="0.01" placeholder="0.00" required>
      <span class="lbl">Category</span>
      <div class="chips">${CATS.map((c, i) => `<label class="chip plain"><input type="radio" name="category" value="${c[0]}" ${i === 0 ? "checked" : ""}><span>${c[1]} ${c[2]}</span></label>`).join("")}</div>
      <label for="pt">Date</label><input id="pt" name="date" type="date" value="${todayStr()}" max="${todayStr()}" required>
      <div class="err"></div>
      <div class="row-btns"><button type="button" class="btn ghost" data-act="closeModal">Cancel</button><button type="submit" class="btn primary">Save expense</button></div>
    </form>`);
}

function updatePreview() {
  const f = $("expForm"), el = $("perPerson"), g = currentGroup();
  if (!f || !el) return;
  const paise = Math.round(parseFloat(f.elements.amount.value || 0) * 100);
  const mode = f.elements.splitType.value;

  if (mode === "equal") {
    const boxes = [...f.querySelectorAll("#split-equal input[type=checkbox]")];
    const checked = boxes.filter(b => b.checked);
    const each = paise > 0 && checked.length ? Math.round(paise / checked.length) : 0;
    boxes.forEach(b => {
      const sub = f.querySelector(`[data-eq-share="${b.value}"]`);
      if (sub) sub.textContent = b.checked && each > 0 ? money(each) : "Not included";
    });
    el.className = "hint";
    el.textContent = paise > 0 && checked.length ? `${money(each)} per person (${checked.length} selected)` : "";
    return;
  }
  if (mode === "exact") {
    const sum = [...f.querySelectorAll("#split-exact input[data-uid]")].reduce((s, inp) => s + Math.round((parseFloat(inp.value) || 0) * 100), 0);
    if (!(paise > 0)) { el.className = "hint"; el.textContent = "Enter total amount first."; }
    else if (sum === paise) { el.className = "hint ok"; el.textContent = "Exact match ✓"; }
    else if (sum < paise) { el.className = "hint bad"; el.textContent = `${money(paise - sum)} left to assign`; }
    else { el.className = "hint bad"; el.textContent = `${money(sum - paise)} over total`; }
    return;
  }
  if (mode === "percent") {
    let totalPct = 0;
    f.querySelectorAll("#split-percent input[data-uid]").forEach(inp => {
      const pct = parseFloat(inp.value) || 0; totalPct += pct;
      const sub = f.querySelector(`[data-pct-amt="${inp.dataset.uid}"]`);
      if (sub) sub.textContent = paise > 0 && pct > 0 ? money(Math.round((paise * pct) / 100)) : "₹0.00";
    });
    const fmt = v => Number(v.toFixed(2)).toString();
    if (Math.abs(totalPct - 100) <= 0.01) { el.className = "hint ok"; el.textContent = "100% matched ✓"; }
    else if (totalPct < 100) { el.className = "hint bad"; el.textContent = `${fmt(100 - totalPct)}% left (${fmt(totalPct)}% / 100%)`; }
    else { el.className = "hint bad"; el.textContent = `${fmt(totalPct - 100)}% extra (total must be 100%)`; }
    return;
  }
  if (mode === "itemized" && g) {
    const { shares, grandPaise } = computeItemizedShares(f);
    if (grandPaise > 0) {
      f.elements.amount.value = (grandPaise / 100).toFixed(2).replace(/\.00$/, "");
      const summary = Object.entries(shares).map(([uid, amt]) => `${nameOf(g, uid)}: ${money(amt)}`).join(" · ");
      el.className = "hint ok";
      el.textContent = `Items Total ${money(grandPaise)} → ${summary}`;
    } else {
      el.className = "hint";
      el.textContent = "Enter item prices and tick who shared each item.";
    }
  }
}

/* ================= friend actions ================= */
async function doSearchUid(form) {
  const rawInput = form.elements.uid.value.trim();
  friendSearchQuery = rawInput;
  friendSearchResult = null;
  friendSearchError = "";
  if (!rawInput) return scheduleRender(true);

  const cleaned = rawInput.replace(/^@/, "");
  const upper = /^\d{6}$/.test(cleaned) ? "ERB-" + cleaned : cleaned.toUpperCase();
  const lower = cleaned.toLowerCase();

  try {
    let snap = await getDocs(query(collection(db, "users"), where("publicUid", "==", upper), limit(1)));
    if (snap.empty) snap = await getDocs(query(collection(db, "users"), where("usernameLower", "==", lower), limit(1)));
    if (snap.empty) snap = await getDocs(query(collection(db, "users"), where("username", "==", lower), limit(1)));

    if (snap.empty) friendSearchError = `No user found for "${rawInput}".`;
    else {
      const d = snap.docs[0];
      friendSearchResult = { uid: d.id, ...d.data() };
      userCache.set(d.id, { data: friendSearchResult, ts: Date.now() });
    }
  } catch (err) {
    console.error(err);
    friendSearchError = "Search failed. Check your internet connection.";
  }
  scheduleRender(true);
}

async function doSendFriendRequest(targetUid) {
  if (!targetUid || targetUid === me.uid) return toast("You cannot add yourself.", "bad");
  if (friends.some(f => f.uid === targetUid)) return toast("Already friends!");
  try {
    await setDoc(doc(db, "users", targetUid, "friendRequests", me.uid), {
      fromUid: me.uid, fromPublicUid: profile.publicUid || "", fromName: myName(),
      fromUsername: me.username, fromEmoji: myEmoji(), sentAt: Date.now()
    });
    toast("Friend request sent! ✨");
  } catch (err) { console.error(err); toast("Could not send request.", "bad"); }
}

async function doAcceptFriend(senderUid) {
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, "users", me.uid, "friends", senderUid), { addedAt: Date.now() });
    batch.set(doc(db, "users", senderUid, "friends", me.uid), { addedAt: Date.now() });
    batch.delete(doc(db, "users", me.uid, "friendRequests", senderUid));
    await batch.commit();
    toast("Friend added! 🤝");
  } catch (err) { console.error(err); toast("Could not accept request.", "bad"); }
}

async function doDeclineFriend(senderUid) {
  try { await deleteDoc(doc(db, "users", me.uid, "friendRequests", senderUid)); toast("Request declined."); }
  catch (err) { console.error(err); toast("Could not decline request.", "bad"); }
}

async function doRemoveFriend(friendUid) {
  const f = friends.find(x => x.uid === friendUid);
  const label = f ? (f.displayName || f.username || "this friend") : "this friend";
  if (!confirm(`Remove ${label} from your friends?`)) return;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, "users", me.uid, "friends", friendUid));
    batch.delete(doc(db, "users", friendUid, "friends", me.uid));
    await batch.commit();
    toast(`${label} removed.`);
  } catch (err) { console.error(err); toast("Could not remove friend.", "bad"); }
}

async function doAddFriendToGroup(g, friendUid) {
  const f = friends.find(x => x.uid === friendUid);
  if (!f || g.members.includes(friendUid)) return;
  const fName = f.displayName || f.username || "Friend", fEmoji = f.avatarEmoji || "";
  try {
    await updateDoc(doc(db, "groups", g.id), {
      members: arrayUnion(friendUid),
      ["memberNames." + friendUid]: fName,
      ["memberAvatars." + friendUid]: fEmoji
    });
    toast(`${fName} added to ${g.name}!`);
  } catch (err) { console.error(err); toast("Could not add friend. Check Firestore rules.", "bad"); }
}

/* ================= group & expense actions ================= */
function openGroup(id) {
  if (unsubExp) { unsubExp(); unsubExp = null; }
  if (unsubMessages) { unsubMessages(); unsubMessages = null; }

  currentGroupId = id;
  tab = "balances";
  expenses = [];
  messages = [];
  chatDraft = "";
  chatShown = -1;
  expSearch = "";
  expCat = "all";
  expLimit = 40;
  publishStore("openGroup");

  unsubExp = onSnapshot(
    collection(db, "groups", id, "expenses"),
    snap => {
      if (currentGroupId !== id) return;
      expenses = snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      netSummary.ts = 0;
      scheduleRender();
    },
    err => { console.error(err); toast("Could not load expenses.", "bad"); }
  );

  unsubMessages = onSnapshot(
    query(collection(db, "groups", id, "messages"), orderBy("createdAt", "desc"), limit(80)),
    snap => {
      if (currentGroupId !== id) return;
      messages = snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
      scheduleRender();
    },
    err => { console.error(err); toast("Could not load messages.", "bad"); }
  );

  scheduleRender(true);
}

function closeGroup() {
  if (unsubExp) { unsubExp(); unsubExp = null; }
  if (unsubMessages) { unsubMessages(); unsubMessages = null; }
  currentGroupId = null; expenses = []; messages = []; expSearch = ""; expCat = "all"; expLimit = 40;
  publishStore("closeGroup");
  refreshCrossGroupNet(false);
  scheduleRender(true);
}

async function doGoogleAuth() {
  if (!auth) return;
  try {
    await signInWithPopup(auth, new GoogleAuthProvider());
    trackEvent("login", { method: "google" });
    toast("Signed in with Google! ✨");
  } catch (err) {
    if (err?.code === "auth/popup-closed-by-user") return;
    console.error("Google sign-in error:", err);
    toast(authError(err.code), "bad");
  }
}

async function doAuth(form, fail) {
  const username = form.elements.username.value.trim().toLowerCase();
  const pass = form.elements.password.value;
  if (!/^[a-z0-9_]{3,20}$/.test(username)) return fail("Username: 3 to 20 letters, numbers or underscores.");
  if (pass.length < 6) return fail("Password must be at least 6 characters.");
  try {
  if (authMode === "signup") {
    await createUserWithEmailAndPassword(auth, toEmail(username), pass);
    trackEvent("sign_up", { method: "username" });
  } else {
    await signInWithEmailAndPassword(auth, toEmail(username), pass);
    trackEvent("login", { method: "username" });
  }
  } catch (err) { console.error(err); fail(authError(err.code)); }
}

async function doCreate(form, fail) {
  const name = form.elements.name.value.trim();
  if (name.length < 2) return fail("Group name needs at least 2 letters.");
  const code = makeCode();
  try {
    await setDoc(doc(db, "groups", code), {
      name, members: [me.uid], memberNames: { [me.uid]: myName() }, memberAvatars: { [me.uid]: myEmoji() },
      currency: form.elements.currency ? form.elements.currency.value : userCurrency(), createdBy: me.uid, admins: [me.uid], createdAt: Date.now()
    });
    trackEvent("group_created");
    closeModal(); openGroup(code); tab = "members"; scheduleRender(true);
    toast("Group created. Share the code or add friends.");
  } catch (err) { console.error(err); fail("Could not create the group."); }
}

async function doRenameGroup(form, fail) {
  const g = currentGroup();
  if (!g) return fail("Group not found.");
  if (!isAdmin(g)) return fail("Only admins can rename the group.");
  const name = form.elements.name.value.trim();
  if (name.length < 2) return fail("Group name needs at least 2 letters.");
  if (name === g.name) return closeModal();
  try { await updateDoc(doc(db, "groups", g.id), { name }); closeModal(); toast("Group renamed."); }
  catch (err) { console.error(err); fail("Could not rename the group. Check Firestore rules."); }
}

async function doJoin(form, fail) {
  const code = form.elements.code.value.trim().toUpperCase();
  if (code.length !== 6) return fail("A group code has 6 characters.");
  if (groups.some(g => g.id === code)) { closeModal(); openGroup(code); return; }
  try {
    await updateDoc(doc(db, "groups", code), {
      members: arrayUnion(me.uid), ["memberNames." + me.uid]: myName(), ["memberAvatars." + me.uid]: myEmoji()
    });
    closeModal(); openGroup(code); toast("You joined the group.");
  } catch (err) { console.error(err); fail("That code did not work. Check it and try again."); }
}

async function doAddPersonal(form, fail) {
  const desc = form.elements.desc.value.trim();
  const paise = Math.round(parseFloat(form.elements.amount.value) * 100);
  const category = form.elements.category.value, date = form.elements.date.value;
  if (!desc) return fail("Write what the expense was for.");
  if (!(paise > 0)) return fail("Enter an amount above ₹0.");
  if (paise > 1e9) return fail("That amount is too large.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return fail("Pick a date.");
  try {
    await addDoc(collection(db, "users", me.uid, "personal"), { desc, paise, category, date, createdAt: Date.now() });
    trackEvent("expense_created", { expense_type: "personal", category });
    month = date.slice(0, 7); closeModal(); toast("Expense saved."); scheduleRender(true);
  } catch (err) { console.error(err); fail("Could not save. Check your connection."); }
}

async function doSaveBudget(form, fail) {
  const raw = form.elements.budget.value.trim(), num = raw === "" ? 0 : parseFloat(raw);
  if (isNaN(num) || num < 0) return fail("Enter a valid amount (0 or more).");
  if (num > 1e7) return fail("That budget amount is too large.");
  const monthlyBudget = Math.round(num * 100);
  try {
    await setDoc(doc(db, "users", me.uid), { monthlyBudget }, { merge: true });
    profile.monthlyBudget = monthlyBudget; closeModal();
    toast(monthlyBudget > 0 ? "Monthly budget updated." : "Monthly budget cleared.");
    scheduleRender(true);
  } catch (err) { console.error(err); fail("Could not save budget."); }
}

async function doSaveIncome(form, fail) {
  const raw = form.elements.income.value.trim(), num = raw === "" ? 0 : parseFloat(raw);
  if (isNaN(num) || num < 0) return fail("Enter a valid amount (0 or more).");
  if (num > 1e8) return fail("That income amount is too large.");
  const incPaise = Math.round(num * 100);
  const asDefault = !!form.elements.asDefault?.checked;
  const nextIncomes = { ...(profile.incomes || {}), [month]: incPaise };
  const patch = { incomes: nextIncomes };
  if (asDefault) patch.monthlyIncome = incPaise;
  try {
    await setDoc(doc(db, "users", me.uid), patch, { merge: true });
    profile.incomes = nextIncomes;
    if (asDefault) profile.monthlyIncome = incPaise;
    closeModal();
    toast(incPaise > 0 ? "Income saved! Savings tracker updated." : "Income cleared.");
    scheduleRender(true);
  } catch (err) { console.error(err); fail("Could not save income."); }
}
async function doSaveProfile(form, fail) {
  const displayName = form.elements.displayName.value.trim();
  const avatarEmoji = form.elements.avatarEmoji.value || "";
  const bio = form.elements.bio ? form.elements.bio.value.trim() : "";
  const upiId = form.elements.upiId ? form.elements.upiId.value.trim() : "";
  const currency = form.elements.currency ? form.elements.currency.value : userCurrency();
  if (displayName.length < 2) return fail("Display name needs at least 2 characters.");
  try {
    await setDoc(doc(db, "users", me.uid), {
      displayName, avatarEmoji, bio, upiId, currency, paymentQr: pendingQrData || "",
      username: me.username, usernameLower: me.username.toLowerCase()
    }, { merge: true });
    profile = { ...profile, displayName, avatarEmoji, bio, upiId, currency, paymentQr: pendingQrData || "" };
    try { localStorage.setItem("erb_currency", currency); } catch {}
    userCache.delete(me.uid);
    await Promise.allSettled(
      groups.map(g => updateDoc(doc(db, "groups", g.id), { ["memberNames." + me.uid]: displayName, ["memberAvatars." + me.uid]: avatarEmoji }))
    );
    closeModal(); toast("Profile & Payment QR updated."); scheduleRender(true);
  } catch (err) { console.error(err); fail("Could not update profile."); }
}

async function doChangePassword(form, fail) {
  fail("");
  const cur = form.elements.currentPassword.value;
  const next = form.elements.newPassword.value;
  const conf = form.elements.confirmPassword.value;
  if (!auth || !auth.currentUser) return fail("Session expired. Please log out and log in again.");
  if (!cur) return fail("Enter your current password.");
  if (next.length < 6) return fail("New password must be at least 6 characters.");
  if (next !== conf) return fail("New passwords do not match.");
  if (next === cur) return fail("New password must be different from current password.");
  const btn = form.querySelector("button[type=submit]");
  const oldTxt = btn ? btn.textContent : "";
  if (btn) btn.textContent = "Updating…";
  try {
    const email = auth.currentUser.email || toEmail(me.username);
    const cred = EmailAuthProvider.credential(email, cur);
    await reauthenticateWithCredential(auth.currentUser, cred);
    await updatePassword(auth.currentUser, next);
    closeModal();
    toast("Password updated successfully! 🔒");
  } catch (err) {
    console.error("Password update error:", err);
    if (["auth/invalid-credential", "auth/invalid-login-credentials", "auth/wrong-password"].includes(err.code)) {
      fail("Current password is incorrect.");
    } else {
      fail(authError(err.code));
    }
  } finally {
    if (btn && oldTxt) btn.textContent = oldTxt;
  }
}

async function doAddExpense(form, fail) {
  const editId = form.elements.editId ? form.elements.editId.value.trim() : "";
  const desc = form.elements.desc.value.trim();
  let paise = Math.round(parseFloat(form.elements.amount.value) * 100);
  const payer = form.elements.payer.value, category = form.elements.category ? form.elements.category.value : "other";
  const splitType = form.elements.splitType.value || "equal";
  if (!desc) return fail("Write what the expense was for.");
  let participants = [], shares = null;
  if (splitType === "itemized") {
    const res = computeItemizedShares(form);
    if (!(res.grandPaise > 0)) return fail("Add at least one item with a price and select who shared it.");
    paise = res.grandPaise;
    shares = res.shares;
    participants = Object.keys(shares);
  } else {
    if (!(paise > 0)) return fail("Enter an amount above ₹0.");
    if (paise > 1e9) return fail("That amount is too large.");
    if (splitType === "equal") {
      participants = [...form.querySelectorAll("#split-equal input[type=checkbox]:checked")].map(c => c.value);
      if (!participants.length) return fail("Pick at least one person to split with.");
    } else if (splitType === "exact") {
      shares = {}; let sum = 0;
      for (const inp of form.querySelectorAll("#split-exact input[data-uid]")) {
        const val = inp.value.trim() === "" ? 0 : parseFloat(inp.value);
        if (isNaN(val) || val < 0) return fail("Enter valid amounts (0 or more).");
        const p = Math.round(val * 100); sum += p;
        if (p > 0) { shares[inp.dataset.uid] = p; participants.push(inp.dataset.uid); }
      }
      if (!participants.length) return fail("Enter an amount for at least one person.");
      if (sum !== paise) return fail(sum < paise ? `Total is short by ${money(paise - sum)}.` : `Total exceeds bill by ${money(sum - paise)}.`);
    } else if (splitType === "percent") {
      const entries = []; let totalPct = 0;
      for (const inp of form.querySelectorAll("#split-percent input[data-uid]")) {
        const pct = inp.value.trim() === "" ? 0 : parseFloat(inp.value);
        if (isNaN(pct) || pct < 0) return fail("Enter valid percentages (0 or more).");
        totalPct += pct; if (pct > 0) entries.push({ uid: inp.dataset.uid, pct });
      }
      if (!entries.length) return fail("Enter a percentage for at least one person.");
      if (Math.abs(totalPct - 100) > 0.01) return fail(`Percentages must add up to 100% (currently ${Number(totalPct.toFixed(2))}%).`);
      shares = pctToShares(paise, entries);
      participants = Object.keys(shares);
    }
  }

  try {
    const payload = { desc, paise, payer, category, participants, splitType, shares: shares || null, receiptUrl: pendingReceiptData || "" };
    if (editId) {
      payload.editedAt = Date.now();
      await updateDoc(doc(db, "groups", currentGroupId, "expenses", editId), payload);
      closeModal(); toast("Expense updated.");
    } else {
      payload.createdBy = me.uid; payload.createdAt = Date.now();
      await addDoc(collection(db, "groups", currentGroupId, "expenses"), payload);
      
      trackEvent("expense_created", {
        expense_type: "group",
        category,
        split_type: splitType
      });
      closeModal(); toast("Expense added.");
    }
    netSummary.ts = 0;
  } catch (err) { console.error(err); fail("Could not save. Publish the latest Firestore rules."); }
}

async function doSendMessage(form) {
  const text = form.elements.text.value.trim();
  if (!text || !currentGroupId) return;
  if (text.length > 1000) return toast("Message is too long.", "bad");
  chatDraft = ""; form.reset();
  try {
    await addDoc(collection(db, "groups", currentGroupId, "messages"), {
      senderId: me.uid, senderName: myName(), text, createdAt: Date.now()
    });
  } catch (err) { console.error(err); chatDraft = text; toast("Could not send the message.", "bad"); scheduleRender(true); }
}

async function doSettleUp(g, from, to, paise) {
  const fromName = from === me.uid ? "You" : nameOf(g, from), toName = to === me.uid ? "you" : nameOf(g, to);
  if (!confirm(`Mark ${money(paise)} paid by ${fromName} to ${toName}?`)) return;
  try {
    await addDoc(collection(db, "groups", g.id, "expenses"), {
      desc: `Settlement: ${nameOf(g, from)} → ${nameOf(g, to)}`, paise, payer: from,
      participants: [to], shares: { [to]: paise }, splitType: "exact", category: "settlement",
      isSettlement: true, createdBy: me.uid, createdAt: Date.now()
    });
    netSummary.ts = 0;
    toast("Marked as paid! ✨");
  } catch (err) { console.error(err); toast("Could not settle up.", "bad"); }
}

async function doRemoveMember(g, uid) {
  const bal = calcBalances(g)[uid] || 0, label = nameOf(g, uid);
  const msg = bal !== 0 ? `${label} still has an unsettled balance (${money(bal)}). Remove anyway?` : `Remove ${label} from "${g.name}"?`;
  if (!confirm(msg)) return;
  try {
    const patch = { members: arrayRemove(uid) };
    if (g.admins && g.admins.includes(uid)) patch.admins = arrayRemove(uid);
    await updateDoc(doc(db, "groups", g.id), patch);
    toast(`${label} removed.`);
  } catch (err) { console.error(err); toast("Could not remove member.", "bad"); }
}

async function doLeaveGroup(g) {
  const mine = calcBalances(g)[me.uid] || 0;
  const msg = mine !== 0 ? `You still have an unsettled balance (${money(mine)}). Leave "${g.name}" anyway?` : `Leave "${g.name}"?`;
  if (!confirm(msg)) return;
  try {
    const patch = { members: arrayRemove(me.uid) };
    if (g.admins && g.admins.includes(me.uid)) patch.admins = arrayRemove(me.uid);
    await updateDoc(doc(db, "groups", g.id), patch);
    closeGroup(); toast("You left the group.");
  } catch (err) { console.error(err); toast("Could not leave group.", "bad"); }
}

async function doDeleteGroup(g) {
  if (!confirm(`Delete "${g.name}" permanently? All expenses and messages will be removed.`)) return;
  try {
    await Promise.allSettled([
      ...expenses.map(e => deleteDoc(doc(db, "groups", g.id, "expenses", e.id))),
      ...messages.map(m => deleteDoc(doc(db, "groups", g.id, "messages", m.id)))
    ]);
    await deleteDoc(doc(db, "groups", g.id));
    closeGroup(); toast("Group deleted.");
  } catch (err) { console.error(err); toast("Could not delete group.", "bad"); }
}

/* ================= events ================= */
document.addEventListener("submit", async e => {
  e.preventDefault();
  const form = e.target, btn = form.querySelector("button[type=submit]");
  const fail = msg => { const el = form.querySelector(".err"); if (el) el.textContent = msg; };
  if (btn) btn.disabled = true;
  try {
    if (form.id === "authForm") await doAuth(form, fail);
    else if (form.id === "createForm") await doCreate(form, fail);
    else if (form.id === "joinForm") await doJoin(form, fail);
    else if (form.id === "renameForm") await doRenameGroup(form, fail);
    else if (form.id === "expForm") await doAddExpense(form, fail);
    else if (form.id === "messageForm") await doSendMessage(form);
    else if (form.id === "personalForm") await doAddPersonal(form, fail);
    else if (form.id === "budgetForm") await doSaveBudget(form, fail);
    else if (form.id === "incomeForm") await doSaveIncome(form, fail);
    else if (form.id === "profileForm") await doSaveProfile(form, fail);
    else if (form.id === "passwordForm") await doChangePassword(form, fail);
    else if (form.id === "uidSearchForm") await doSearchUid(form);
  } finally {
    if (btn) btn.disabled = false;
  }
});

document.addEventListener("change", async e => {
  if (e.target.id === "authOriginSelect") {
    const code = e.target.value;
    const reg = REGIONS[code] || REGIONS.GLOBAL;
    try {
      localStorage.setItem("erb_origin", code);
      localStorage.setItem("erb_currency", reg.currency);
    } catch {}
    publishStore("origin");
  }
  if (e.target.closest && e.target.closest("#expForm")) updatePreview();
  if (e.target.id === "receiptFileInput") {
    const file = e.target.files && e.target.files[0]; if (!file) return;
    try {
      pendingReceiptData = await compressImageFile(file, 720, 0.62, 180000);
      const wrap = $("receiptPreviewWrap");
      if (wrap) wrap.innerHTML = `<img src="${pendingReceiptData}" class="receipt-thumb" alt="Receipt">`;
      toast("Receipt attached.");
    } catch (err) { toast(err.message || "Could not load image.", "bad"); }
    e.target.value = "";
  } else if (e.target.id === "qrFileInput") {
    const file = e.target.files && e.target.files[0]; if (!file) return;
    try {
      pendingQrData = await compressImageFile(file, 480, 0.7, 120000);
      const wrap = $("qrPreviewWrap");
      if (wrap) wrap.innerHTML = `<img src="${pendingQrData}" class="qr-thumb" alt="Payment QR">`;
      toast("QR ready — click Save profile.");
    } catch (err) { toast(err.message || "Could not load QR.", "bad"); }
    e.target.value = "";
  }
});

document.addEventListener("input", e => {
  if (e.target.closest && e.target.closest("#expForm")) updatePreview();
  if (e.target.matches && e.target.matches('#messageForm input[name="text"]')) chatDraft = e.target.value;
  if (e.target.id === "uidSearchInput") friendSearchQuery = e.target.value;
  if (e.target.id === "expSearchInput") {
    expSearch = e.target.value; expLimit = 40;
    const g = currentGroup(), wrap = $("expListWrap");
    if (g && wrap) wrap.innerHTML = expenseItemsHtml(g);
  }
  if (e.target.id === "dn") {
    const f = $("profileForm");
    if (f) {
      const nm = e.target.value.trim() || me.username, em = f.elements.avatarEmoji.value || "";
      const avWrap = $("profPreviewAvatar"), nmEl = $("profPreviewName");
      if (avWrap) avWrap.innerHTML = avatar(nm, "", em);
      if (nmEl) nmEl.textContent = nm;
    }
  }
});

document.addEventListener("click", async e => {
  if (e.target.id === "modal") return closeModal();
  const el = e.target.closest("[data-act]");
  if (!el) return;
  const g = currentGroup();
  switch (el.dataset.act) {
    case "googleAuth": await doGoogleAuth(); break;
    case "authMode": authMode = el.dataset.mode; scheduleRender(true); break;
    case "logout": await signOut(auth); break;
    case "openCreate": openCreate(); break;
    case "openJoin": openJoin(); break;
    case "openRename": openRename(); break;
    case "openBudget": openBudget(); break;
    case "openIncome": openIncome(); break;
    case "openProfile": openProfile("profile"); break;
    case "openUpgrade": window.ErbiumPremium?.openUpgradeModal(); break;
    case "openThemes": window.ErbiumPremium?.openThemePicker(); break;
    case "openAdmin": closeModal(); window.ErbiumPremium?.openAdminPayments(); break;
    case "pickReceipt": $("receiptFileInput")?.click(); break;
    case "removeReceipt": pendingReceiptData = ""; if ($("receiptPreviewWrap")) $("receiptPreviewWrap").innerHTML = `<small class="note" style="margin:0;">Attach a bill or receipt photo.</small>`; break;
    case "pickQr": $("qrFileInput")?.click(); break;
    case "removeQr": pendingQrData = ""; if ($("qrPreviewWrap")) $("qrPreviewWrap").innerHTML = `<small class="note" style="margin:0;">No QR uploaded yet.</small>`; break;
    case "viewReceipt": openReceiptModal(el.dataset.id); break;
    case "editExp": { const target = expenses.find(x => x.id === el.dataset.id); if (target) openAdd(target); break; }
    case "repeatExp": { const orig = expenses.find(x => x.id === el.dataset.id); if (orig) openAdd({ ...orig, id: "", receiptUrl: "" }); break; }
    case "addBillItem": {
      const box = $("itemized-rows");
      if (g && box) { box.insertAdjacentHTML("beforeend", makeItemRowHtml(g)); updatePreview(); }
      break;
    }
    case "delBillItem": {
      const row = el.closest(".itm-row");
      const box = $("itemized-rows");
      if (row && box && box.children.length > 1) { row.remove(); updatePreview(); }
      else toast("At least 1 item row is required.", "bad");
      break;
    }
    case "loadMoreExp": expLimit += 40; if (g && $("expListWrap")) $("expListWrap").innerHTML = expenseItemsHtml(g); break;
    case "exportPersonalCsv": {
      const list = personal.filter(p => p.date && p.date.startsWith(month)).sort((a, b) => b.date.localeCompare(a.date));
      if (!list.length) return toast("No expenses to export.", "bad");
      downloadCSV(`erbium-personal-${month}.csv`, ["Date", "Description", "Category", "Amount (INR)"], list.map(p => [p.date, p.desc, catOf(p.category)[2], (p.paise / 100).toFixed(2)]));
      break;
    }
    case "printPersonalReceipt": {
      const list = personal.filter(p => p.date && p.date.startsWith(month)).sort((a, b) => b.date.localeCompare(a.date));
      if (!list.length) return toast("No expenses to print.", "bad");
      if (window.ErbiumPremium && !(await window.ErbiumPremium.checkReceiptAllowed())) break;
      openPrintableReceipt({ title: "Personal Expenses", subtitle: `${myName()} · ${monthLabel(month)}`, totalPaise: list.reduce((s, p) => s + p.paise, 0), rows: list.map(p => ({ date: p.date, desc: p.desc, cat: catOf(p.category)[2], payer: myName(), paise: p.paise })) });
      break;
    }
    case "exportGroupCsv": {
      if (!g || !expenses.length) return toast("No expenses to export.", "bad");
      const rows = expenses.map(ex => [new Date(ex.createdAt || Date.now()).toISOString().slice(0, 10), ex.desc, (ex.isSettlement || ex.category === "settlement") ? "Settlement" : catOf(ex.category)[2], nameOf(g, ex.payer), (ex.paise / 100).toFixed(2)]);
      const slug = g.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || g.id;
      downloadCSV(`erbium-${slug}.csv`, ["Date", "Description", "Category", "Paid By", "Amount (INR)"], rows);
      break;
    }
    case "printGroupReceipt": {
      if (!g || !expenses.length) return toast("No expenses to print.", "bad");
      if (window.ErbiumPremium && !(await window.ErbiumPremium.checkReceiptAllowed())) break;
      const real = expenses.filter(ex => !ex.isSettlement && ex.category !== "settlement");
      const sets = calcSettlements(calcBalances(g));
      openPrintableReceipt({
        title: g.name, subtitle: `Group code: ${g.id} · ${g.members.length} members`, totalPaise: real.reduce((s, ex) => s + ex.paise, 0),
        rows: expenses.map(ex => ({ date: new Date(ex.createdAt || Date.now()).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }), desc: ex.desc, cat: (ex.isSettlement || ex.category === "settlement") ? "Settlement" : catOf(ex.category)[2], payer: nameOf(g, ex.payer), paise: ex.paise })),
        summaryRows: sets.map(s => `${nameOf(g, s.from)} pays ${nameOf(g, s.to)} ${money(s.paise)}`)
      });
      break;
    }
    case "openPayHub": if (g) await openPaymentHub(g, el.dataset.to || null, Number(el.dataset.paise || 0)); break;
    case "payUpi": if (el.dataset.upi) payViaUpi(el.dataset.upi, el.dataset.name || "Friend", Number(el.dataset.paise || 0)); break;
    case "payOtherUpi": copyUpiId(el.dataset.upi); watchUpiOpen(el.dataset.upi, Number(el.dataset.paise || 0), el.dataset.link || el.getAttribute("href")); break;
    case "showUpiQr": showUpiQr(el.dataset.upi, Number(el.dataset.paise || 0), el.dataset.link); break;
    case "copyUpi": if (el.dataset.upi) { try { await navigator.clipboard.writeText(el.dataset.upi); toast("UPI ID copied!"); } catch { toast(el.dataset.upi); } } break;
    case "addFriendToGroup": if (g) await doAddFriendToGroup(g, el.dataset.uid); break;
    case "profileTab": {
      const isProf = el.dataset.tab !== "password";
      document.querySelectorAll('[data-act="profileTab"]').forEach(b => b.classList.toggle("on", b.dataset.tab === el.dataset.tab));
      $("prof-pane-profile")?.classList.toggle("hidden", !isProf);
      $("prof-pane-password")?.classList.toggle("hidden", isProf);
      break;
    }
    case "pickEmoji": {
      const f = $("profileForm"); if (!f) break;
      const em = el.dataset.emoji || ""; f.elements.avatarEmoji.value = em;
      f.querySelectorAll(".emoji-opt").forEach(b => b.classList.toggle("on", (b.dataset.emoji || "") === em));
      const avWrap = $("profPreviewAvatar"); if (avWrap) avWrap.innerHTML = avatar(f.elements.displayName.value.trim() || me.username, "", em);
      break;
    }
    case "closeModal": closeModal(); break;
    case "openDM": {
      const dmUid = el.dataset.uid;
      if (!dmUid) break;
      closeModal();
      if (currentGroupId) closeGroup();
      homeTab = "chats";
      scheduleRender(true);
      setTimeout(() => window.ErbiumChat?.openPrivateWith(dmUid), 50);
      break;
    }
    case "openGroup": openGroup(el.dataset.id); break;
    case "back": closeGroup(); break;
    case "tab": tab = el.dataset.tab; if (tab === "chat") chatShown = -1; scheduleRender(true); break;
    case "openAdd": openAdd(null); break;
    case "homeTab": homeTab = el.dataset.tab; if (homeTab === "dashboard") refreshCrossGroupNet(false); scheduleRender(true); break;
    case "monthPrev": month = shiftMonth(month, -1); scheduleRender(true); break;
    case "monthNext": if (month < thisMonth()) { month = shiftMonth(month, 1); scheduleRender(true); } break;
    case "openAddPersonal": openAddPersonal(); break;
    case "copyMyUid": if (profile.publicUid) { try { await navigator.clipboard.writeText(profile.publicUid); toast("UID copied!"); } catch { toast("Your UID is " + profile.publicUid); } } break;
    case "shareUidWA": if (profile.publicUid) window.open("https://wa.me/?text=" + encodeURIComponent(`Add me as a friend on Erbium!\nMy UID: ${profile.publicUid}\n${location.origin}${location.pathname}`), "_blank"); break;
    case "viewUserProfile": await openUserProfile(el.dataset.uid); break;
    case "sendFriendReq": await doSendFriendRequest(el.dataset.uid); break;
    case "sendFriendReqModal": await doSendFriendRequest(el.dataset.uid); closeModal(); break;
    case "acceptFriend": await doAcceptFriend(el.dataset.uid); break;
    case "acceptFriendModal": await doAcceptFriend(el.dataset.uid); closeModal(); break;
    case "declineFriend": await doDeclineFriend(el.dataset.uid); break;
    case "declineFriendModal": await doDeclineFriend(el.dataset.uid); closeModal(); break;
    case "removeFriend": await doRemoveFriend(el.dataset.uid); break;
    case "removeFriendModal": await doRemoveFriend(el.dataset.uid); closeModal(); break;
    case "expCat": expCat = el.dataset.cat; expLimit = 40; scheduleRender(true); break;
    case "clearSearch": expSearch = ""; expLimit = 40; scheduleRender(true); break;
    case "settleUp": if (g) await doSettleUp(g, el.dataset.from, el.dataset.to, Number(el.dataset.paise)); break;
    case "removeMember": if (g) await doRemoveMember(g, el.dataset.uid); break;
    case "leaveGroup": if (g) await doLeaveGroup(g); break;
    case "deleteGroup": if (g) await doDeleteGroup(g); break;
    case "delPersonal": if (confirm("Delete this expense?")) { try { await deleteDoc(doc(db, "users", me.uid, "personal", el.dataset.id)); toast("Expense deleted."); } catch { toast("Could not delete.", "bad"); } } break;
    case "splitMode": {
      const f = $("expForm"); if (!f) break;
      const mode = el.dataset.mode; f.elements.splitType.value = mode;
      f.querySelectorAll('[data-act="splitMode"]').forEach(b => b.classList.toggle("on", b.dataset.mode === mode));
      ["equal", "exact", "percent", "itemized"].forEach(m => $("split-" + m)?.classList.toggle("hidden", m !== mode));
      const errEl = f.querySelector(".err"); if (errEl) errEl.textContent = "";
      updatePreview(); break;
    }
    case "fillSplit": {
      const f = $("expForm"); if (!f) break;
      const mode = f.elements.splitType.value, inputs = [...f.querySelectorAll(`#split-${mode} input[data-uid]`)];
      if (!inputs.length) break;
      if (mode === "exact") {
        const paise = Math.round(parseFloat(f.elements.amount.value || 0) * 100);
        if (!(paise > 0)) { toast("Enter total amount first.", "bad"); break; }
        const share = Math.floor(paise / inputs.length); let rem = paise - share * inputs.length;
        inputs.forEach(inp => { inp.value = ((share + (rem-- > 0 ? 1 : 0)) / 100).toFixed(2); });
      } else if (mode === "percent") {
        const base = Math.floor(10000 / inputs.length); let rem = 10000 - base * inputs.length;
        inputs.forEach(inp => { inp.value = Number(((base + (rem-- > 0 ? 1 : 0)) / 100).toFixed(2)); });
      }
      updatePreview(); break;
    }
    case "toggleAll": {
      const boxes = [...document.querySelectorAll("#split-equal input[type=checkbox]")], all = boxes.every(b => b.checked);
      boxes.forEach(b => { b.checked = !all; }); el.textContent = all ? "Select all" : "Clear all"; updatePreview(); break;
    }
    case "delExp": if (confirm("Delete this entry?")) { try { await deleteDoc(doc(db, "groups", currentGroupId, "expenses", el.dataset.id)); toast("Entry deleted."); netSummary.ts = 0; } catch { toast("Could not delete.", "bad"); } } break;
    case "delMsg": if (confirm("Delete this message?")) { try { await deleteDoc(doc(db, "groups", currentGroupId, "messages", el.dataset.id)); toast("Message deleted."); } catch { toast("Could not delete.", "bad"); } } break;
    case "toggleAdmin": {
      const uid = el.dataset.uid; if (!g || !isAdmin(g) || uid === g.createdBy) break;
      const wasAdmin = isAdmin(g, uid), next = wasAdmin ? adminsOf(g).filter(x => x !== uid) : [...new Set([...adminsOf(g), uid])];
      try { await updateDoc(doc(db, "groups", g.id), { admins: next }); toast(wasAdmin ? "Admin removed." : "New admin added."); } catch { toast("Could not change admin.", "bad"); }
      break;
    }
    case "copyCode": try { await navigator.clipboard.writeText(g.id); toast("Code copied."); } catch { toast("Your code is " + g.id); } break;
    case "remindWA": {
      if (!g) break;
      const fromNm = nameOf(g, el.dataset.from);
      const toUid = el.dataset.to;
      const toNm = nameOf(g, toUid);
      const amt = money(Number(el.dataset.paise || 0));
      const rec = await fetchUserCached(toUid);
      const upiLine = rec && rec.upiId ? `\nUPI ID: ${rec.upiId}` : "";
      const txt = `Hey ${fromNm}! Friendly reminder from Erbium 😊\n${amt} is pending for "${g.name}" (to ${toNm}).${upiLine}\nOpen Erbium: ${location.origin}${location.pathname}`;
      window.open("https://wa.me/?text=" + encodeURIComponent(txt), "_blank");
      break;
    }
    case "shareWA": {
      const joinLink = `${location.origin}${location.pathname}?join=${encodeURIComponent(g.id)}`;
      window.open("https://wa.me/?text=" + encodeURIComponent(`Join my group "${g.name}" on Erbium!\nTap to join: ${joinLink}\nOr enter code: ${g.id}`), "_blank");
      break;
    }
  }
});

/* ================= start ================= */
if (configMissing || !auth || !db) {
  $app.innerHTML = `<div class="brand"><div class="logo">Er</div><h1>One step left</h1></div><div class="panel"><p>Configure <b>firebase-config.js</b> and reload.</p></div>`;
} else {
  onAuthStateChanged(auth, user => {
    [unsubProfile, unsubGroups, unsubExp, unsubMessages, unsubPersonal, unsubFriends, unsubFriendReqs].forEach(fn => { if (fn) fn(); });
    unsubProfile = unsubGroups = unsubExp = unsubMessages = unsubPersonal = unsubFriends = unsubFriendReqs = null;

    profile = { displayName: "", avatarEmoji: "", monthlyBudget: 0, monthlyIncome: 0, incomes: {}, publicUid: "", bio: "", upiId: "", paymentQr: "" };
    messages = []; chatDraft = ""; personal = []; friends = []; friendRequests = [];
    friendSearchQuery = ""; friendSearchResult = null; friendSearchError = ""; ensuringUid = false;
    homeTab = "dashboard"; month = thisMonth(); groups = []; expenses = []; currentGroupId = null; expSearch = ""; expCat = "all"; expLimit = 40;
    netSummary = { gets: 0, owes: 0, breakdown: [], loading: false, ts: 0 };
    hydrateUntil = Date.now() + 1800;
    userCache.clear();
    closeModal();

    if (user) {
      const rawPrefix = (user.email || "user").split("@")[0].toLowerCase().replace(/[^a-z0-9_]/g, "_").replace(/^_+|_+$/g, "").slice(0, 20);
      me = {
        uid: user.uid,
        username: rawPrefix || "user",
        isGoogle: !!(user.providerData && user.providerData.some(p => p.providerId === "google.com"))
      };
    } else {
      me = null;
    }
    ready = true;
    publishStore("auth");
    if (me) window.ErbiumPremium?.init();

    if (me) {
      unsubProfile = onSnapshot(doc(db, "users", me.uid), async snap => {
        const d = snap.exists() ? snap.data() : {};
        currency: d.currency || "", originCountry: d.originCountry || "", onboardingDone: !!d.onboardingDone
        };
        if ((!d.publicUid || !d.username || !d.usernameLower || !d.originCountry) && !ensuringUid) {
          ensuringUid = true;
          const initOrigin = d.originCountry || savedOrigin() || detectDefaultOrigin();
          const initCur = d.currency || (REGIONS[initOrigin]?.currency || "USD");
          try {
            await setDoc(doc(db, "users", me.uid), {
              publicUid: d.publicUid || makePublicUid(),
              username: me.username,
              usernameLower: me.username.toLowerCase(),
              displayName: d.displayName || user.displayName || me.username,
              originCountry: initOrigin,
              currency: initCur
            }, { merge: true });
            try {
              localStorage.setItem("erb_origin", initOrigin);
              localStorage.setItem("erb_currency", initCur);
            } catch {}
          } catch (err) { console.error("Profile sync error:", err); }
        }
        };
        if ((!d.publicUid || !d.username || !d.usernameLower) && !ensuringUid) {
          ensuringUid = true;
          try {
            await setDoc(doc(db, "users", me.uid), {
              publicUid: d.publicUid || makePublicUid(),
              username: me.username,
              usernameLower: me.username.toLowerCase(),
              displayName: d.displayName || user.displayName || me.username
            }, { merge: true });
          } catch (err) { console.error("Profile sync error:", err); }
        }
        publishStore("profile");
        scheduleRender();
      }, err => console.error("Profile listener error:", err));

      unsubGroups = onSnapshot(query(collection(db, "groups"), where("members", "array-contains", me.uid)), snap => {
        groups = snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        netSummary.ts = 0;
        refreshCrossGroupNet(true);
        if (pendingJoinCode && pendingJoinCode.length === 6) {
          const codeToJoin = pendingJoinCode;
          pendingJoinCode = "";
          try { history.replaceState({}, "", location.pathname); } catch {}
          if (groups.some(g => g.id === codeToJoin)) openGroup(codeToJoin);
          else openJoin(codeToJoin);
        }
        if (currentGroupId && !groups.some(g => g.id === currentGroupId)) closeGroup();
        else { publishStore("groups"); scheduleRender(); }
      }, err => { console.error(err); toast("Could not load groups.", "bad"); });

      unsubPersonal = onSnapshot(collection(db, "users", me.uid, "personal"), snap => {
        personal = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        publishStore("personal");
        scheduleRender();
      }, err => { console.error(err); toast("Could not load personal expenses.", "bad"); });

      unsubFriendReqs = onSnapshot(collection(db, "users", me.uid, "friendRequests"), snap => {
        friendRequests = snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (b.sentAt || 0) - (a.sentAt || 0));
        publishStore("requests");
        scheduleRender();
      }, err => console.error("Friend requests listener error:", err));

      unsubFriends = onSnapshot(collection(db, "users", me.uid, "friends"), async snap => {
        const list = await Promise.all(snap.docs.map(fDoc => fetchUserCached(fDoc.id)));
        friends = list.sort((a, b) => (a.displayName || a.username || "").localeCompare(b.displayName || b.username || ""));
        publishStore("friends");
        scheduleRender();
      }, err => console.error("Friends listener error:", err));
    }
    scheduleRender(true);
  });
}
if (window.Capacitor && window.Capacitor.isNativePlatform()) {
  const { PushNotifications } = window.Capacitor.Plugins;
  PushNotifications.requestPermissions().then(r => {
    if (r.receive === 'granted') PushNotifications.register();
  });
  PushNotifications.addListener('registration', t => console.log('token', t.value));
}
