import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, onAuthStateChanged,
  EmailAuthProvider, reauthenticateWithCredential, updatePassword
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  getFirestore, doc, getDoc, setDoc, updateDoc, deleteDoc, addDoc, collection, query, where,
  getDocs, onSnapshot, arrayUnion, arrayRemove, writeBatch
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

const configMissing = !firebaseConfig || Object.values(firebaseConfig).some(v => !v || String(v).includes("PASTE"));
let app = null, auth = null, db = null;
if (!configMissing) {
  try {
    app = initializeApp(firebaseConfig);
    auth = getAuth(app);
    db = getFirestore(app);
  } catch (err) {
    console.error("Firebase init failed:", err);
  }
}

/* ================= helpers ================= */
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const money = p => "â‚¹" + (Math.abs(p) / 100).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const toEmail = username => username + "@billsplitter.app";
const COLORS = ["#14213d", "#0b8a5f", "#cf3f2e", "#6a4c93", "#1982c4", "#b36b00", "#8a5a44", "#2a9d8f"];
const colorFor = s => COLORS[[...String(s || "A")].reduce((a, c) => a + c.charCodeAt(0), 0) % COLORS.length];
const AVATAR_EMOJIS = ["", "ðŸ˜Ž", "ðŸš€", "ðŸ¦Š", "ðŸ¼", "â˜•", "âš¡", "ðŸŽ¸", "ðŸŒ¸", "ðŸ‘‘", "ðŸ”¥", "ðŸ•", "ðŸ±", "ðŸŽ§", "ðŸŒ™", "âœ¨"];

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
const isAdmin = (g, uid = me.uid) => adminsOf(g).includes(uid);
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

function makeCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return [...crypto.getRandomValues(new Uint8Array(6))].map(b => chars[b % chars.length]).join("");
}

function makePublicUid() {
  const nums = [...crypto.getRandomValues(new Uint8Array(6))].map(b => b % 10).join("");
  return "ERB-" + nums;
}

function compressImageFile(file, maxDim = 800, quality = 0.72) {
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
        resolve(canvas.toDataURL("image/jpeg", quality));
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
    "auth/operation-not-allowed": "Turn on Email/Password sign-in in the Firebase console (Authentication)."
  })[code] || "Something went wrong. Try again.";
}

/* ================= state ================= */
let ready = false;
let me = null;
let profile = { displayName: "", avatarEmoji: "", monthlyBudget: 0, publicUid: "", bio: "", upiId: "", paymentQr: "" };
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
let pendingReceiptData = "";
let pendingQrData = "";

/* ================= MONEY MATH ================= */
function calcBalances(g) {
  const bal = {};
  g.members.forEach(u => { bal[u] = 0; });
  for (const e of expenses) {
    bal[e.payer] = (bal[e.payer] || 0) + e.paise;
    if (e.shares && Object.keys(e.shares).length) {
      for (const [p, amt] of Object.entries(e.shares)) {
        bal[p] = (bal[p] || 0) - amt;
      }
    } else {
      const people = [...e.participants].sort();
      const share = Math.floor(e.paise / people.length);
      let rem = e.paise - share * people.length;
      for (const p of people) bal[p] = (bal[p] || 0) - share - (rem-- > 0 ? 1 : 0);
    }
  }
  return bal;
}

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

/* ================= CHARTS (Pure SVG) ================= */
function buildDonutChart(byCat, total) {
  if (!(total > 0)) return "";
  const entries = Object.entries(byCat).sort((a, b) => b[1] - a[1]);
  const r = 46;
  const circ = 2 * Math.PI * r;
  let offset = 0;
  const slices = entries.map(([k, v]) => {
    const c = catOf(k);
    const len = (v / total) * circ;
    const seg = `<circle cx="64" cy="64" r="${r}" fill="none" stroke="${c[3]}" stroke-width="18" stroke-dasharray="${len.toFixed(2)} ${circ.toFixed(2)}" stroke-dashoffset="${(-offset).toFixed(2)}" />`;
    offset += len;
    return seg;
  }).join("");

  const legend = entries.slice(0, 5).map(([k, v]) => {
    const c = catOf(k);
    const pct = Math.round((v / total) * 100);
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
              <div class="trend-val">${t.val > 0 ? "â‚¹" + Math.round(t.val / 100) : ""}</div>
              <div class="trend-track"><span class="trend-fill" style="height:${h}%"></span></div>
              <div class="trend-lbl">${t.label}</div>
            </div>`;
        }).join("")}
      </div>
    </div>`;
}
/* ================= EXPORT (CSV & PRINTABLE RECEIPT) ================= */
function downloadCSV(filename, headers, rows) {
  const escCsv = v => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const csv = [headers.map(escCsv).join(","), ...rows.map(r => r.map(escCsv).join(","))].join("\n");
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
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
    h1 { margin: 0 0 4px; font-size: 1.5rem; }
    .sub { color: #6b7280; font-size: 0.9rem; }
    .total { text-align: right; }
    .total b { font-size: 1.5rem; font-family: monospace; }
    table { width: 100%; border-collapse: collapse; margin-top: 10px; font-size: 0.9rem; }
    th, td { text-align: left; padding: 9px 8px; border-bottom: 1px solid #e5e7eb; }
    th { font-size: 0.75rem; text-transform: uppercase; color: #6b7280; }
    td.num, th.num { text-align: right; font-family: monospace; font-weight: 700; }
    .sum { margin-top: 20px; padding: 14px; background: #f9fafb; border-radius: 10px; border: 1px solid #e5e7eb; }
    .sum h3 { margin: 0 0 8px; font-size: 0.95rem; }
    .foot { margin-top: 26px; text-align: center; font-size: 0.78rem; color: #9ca3af; }
    @media print { .no-print { display: none; } }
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
    <div class="foot">Generated by Erbium on ${new Date().toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</div>
    <script>window.onload = () => setTimeout(() => window.print(), 250);</script>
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

/* ================= screens ================= */
const $app = $("app");
const currentGroup = () => groups.find(g => g.id === currentGroupId);

function render() {
  if (!ready) return;
  const ae = document.activeElement;
  const typingChat = !!(ae && ae.closest && ae.closest("#messageForm"));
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
}

function renderAuth() {
  const login = authMode === "login";
  $app.innerHTML = `
    <div class="brand">
      <div class="logo">Er</div>
      <h1>Erbium</h1>
      <p>Split bills with your friends and see who owes what.</p>
    </div>
    <div class="panel">
      <div class="seg">
        <button class="${login ? "on" : ""}" data-act="authMode" data-mode="login">Log in</button>
        <button class="${login ? "" : "on"}" data-act="authMode" data-mode="signup">Sign up</button>
      </div>
      <form id="authForm">
        <label for="un">Username</label>
        <input id="un" name="username" autocomplete="username" autocapitalize="none" placeholder="for example aman_21" required>
        <label for="pw">Password</label>
        <input id="pw" name="password" type="password" autocomplete="${login ? "current-password" : "new-password"}" placeholder="At least 6 characters" required>
        <div class="err"></div>
        <button class="btn primary" type="submit">${login ? "Log in" : "Create account"}</button>
      </form>
      ${login ? "" : `<p class="note">Remember your password. There is no email, so it cannot be reset.</p>`}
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
      <span class="chev">â€º</span>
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
      : `<div class="list">${empty("ðŸ‘¥", "No groups yet", "Create a group, or join one with the code your friend shares.")}</div>`}`;
}

function friendsView() {
  const myUid = profile.publicUid || "Generatingâ€¦";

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
    else if (isFriend) actionBtn = `<span class="badge settled-badge">Friends âœ“</span>`;
    else if (hasReq) actionBtn = `<button type="button" class="settle-btn" style="margin-top:0;" data-act="acceptFriend" data-uid="${esc(u.uid)}">Accept</button>`;
    else actionBtn = `<button type="button" class="mini neutral" style="margin-top:0;" data-act="sendFriendReq" data-uid="${esc(u.uid)}">ï¼‹ Add friend</button>`;

    searchHtml = `
      <div class="list" style="margin-top:12px;">
        <div class="item">
          <span class="l">
            ${avatar(uName, "", u.avatarEmoji || "")}
            <span class="txt">
              <b>${esc(uName)}</b>
              <small>@${esc(u.username || "user")} Â· ${esc(u.publicUid || "")}</small>
            </span>
          </span>
          <div class="friend-acts">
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
          <span class="txt">
            <b>${esc(rName)}</b>
            <small>${esc(r.fromPublicUid || "")}</small>
          </span>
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
          <span class="txt">
            <b>${esc(fName)}</b>
            <small>@${esc(f.username || "user")} Â· ${esc(f.publicUid || "")}</small>
          </span>
        </span>
        <div class="friend-acts">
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
      <h3 style="margin:0 0 6px;font-family:var(--font-display);font-size:1.15rem;">Find friends by UID</h3>
      <form id="uidSearchForm" class="uid-search-form">
        <input id="uidSearchInput" name="uid" placeholder="Enter UID (e.g. ERB-482910)" autocomplete="off" autocapitalize="characters" value="${esc(friendSearchQuery)}" required>
        <button class="btn primary" type="submit">Search</button>
      </form>
      ${searchHtml}
    </div>

    ${friendRequests.length ? `
      <h3 class="sub">Friend requests (${friendRequests.length})</h3>
      <div class="list">${reqRows}</div>
    ` : ""}

    <h3 class="sub">My friends (${friends.length})</h3>
    <div class="list">
      ${friendRows || empty("ðŸ¤", "No friends yet", "Share your UID above or search a friend's UID to connect.")}
    </div>`;
}

function budgetBlock(spentPaise, compact = false) {
  const budget = profile.monthlyBudget || 0;
  if (!(budget > 0)) {
    if (compact) return "";
    return `
      <div class="panel budget-empty">
        <div>
          <b>Monthly budget</b>
          <small>Set a limit to track your monthly spending progress.</small>
        </div>
        <button class="mini neutral" data-act="openBudget">Set budget</button>
      </div>`;
  }
  const rawPct = Math.round((spentPaise / budget) * 100);
  const fillPct = Math.min(100, rawPct);
  const statusCls = rawPct > 100 ? "over" : rawPct >= 80 ? "warn" : "ok";
  const statusTxt =
    rawPct > 100 ? `Over budget by ${money(spentPaise - budget)}` :
    rawPct >= 80 ? `Heads up â€” ${money(budget - spentPaise)} left` :
    `${money(budget - spentPaise)} left`;

  return `
    <div class="panel budget-card">
      <div class="budget-head">
        <div>
          <small>Monthly budget</small>
          <b>${money(spentPaise)} <span class="budget-of">/ ${money(budget)}</span></b>
        </div>
        <button class="mini neutral" data-act="openBudget">Edit</button>
      </div>
      <div class="budget-bar">
        <span class="budget-fill ${statusCls}" style="width:${fillPct}%"></span>
      </div>
      <div class="budget-sub ${statusCls}">
        <span>${statusTxt}</span>
        <span>${rawPct}%</span>
      </div>
    </div>`;
}

function personalView() {
  const list = personal
    .filter(p => p.date && p.date.startsWith(month))
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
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
      <button class="link-btn" data-act="monthPrev" aria-label="Previous month">â€¹</button>
      <b>${monthLabel(month)}</b>
      <button class="link-btn" data-act="monthNext" aria-label="Next month" ${month >= thisMonth() ? "disabled" : ""}>â€º</button>
    </div>
    <section class="ticket">
      <small>You spent</small>
      <strong>${money(total)}</strong>
      <div class="dash">Private. Only you can see these. ${list.length} ${list.length === 1 ? "entry" : "entries"} this month.</div>
    </section>
    ${budgetBlock(total, false)}${list.length ? `
      <div class="export-bar">
        <button type="button" class="export-btn" data-act="exportPersonalCsv">📥 Export CSV</button>
        <button type="button" class="export-btn" data-act="printPersonalReceipt">🧾 Print / PDF Receipt</button>
      </div>` : ""}
    ${total ? `<h3 class="sub">Spending breakdown</h3><div class="panel cats">${buildDonutChart(byCat, total)}<div style="margin-top:16px;">${catRows}</div></div>` : ""}
    ${buildTrendChart(month)}
    <h3 class="sub">Your expenses</h3>
    <div class="list">${rows || empty("ðŸ‘›", "Nothing logged this month", "Tap Add expense to record what you spend.")}</div>
    <button class="fab" data-act="openAddPersonal">ï¼‹ Add expense</button>`;
}

function dashboardView() {
  const currentMonth = thisMonth();
  const monthlyExpenses = personal.filter(p => p.date && p.date.startsWith(currentMonth));
  const monthlyTotal = monthlyExpenses.reduce((sum, p) => sum + p.paise, 0);

  return `
    <section class="ticket">
      <small>Personal spending this month</small>
      <strong>${money(monthlyTotal)}</strong>
      <div class="dash">
        ${monthlyExpenses.length} personal ${monthlyExpenses.length === 1 ? "expense" : "expenses"} recorded
      </div>
    </section>

    ${budgetBlock(monthlyTotal, true)}

    <h2 class="section">Your overview</h2>

    <div class="actions">
      <div class="panel">
        <small>Total groups</small>
        <h2>${groups.length}</h2>
      </div>
      <div class="panel">
        <small>Friends</small>
        <h2>${friends.length}</h2>
      </div>
    </div>

    <h2 class="section">Quick actions</h2>

    <div class="actions">
      <button class="btn primary" data-act="openCreate">ï¼‹ Create group</button>
      <button class="btn ghost" data-act="openJoin">Join group</button>
      <button class="btn ghost" style="grid-column: 1 / -1;" data-act="openAddPersonal">ï¼‹ Add personal expense</button>
    </div>

    <h2 class="section">Recent groups</h2>

    <div class="list">
      ${groups.length
        ? groups.slice(0, 3).map(groupRow).join("")
        : empty("ðŸ‘¥", "No groups yet", "Create a group or join one with an invite code.")}
    </div>

    <button class="btn ghost" style="margin-top:12px;" data-act="homeTab" data-tab="groups">
      View all groups â†’
    </button>`;
}

function renderHome() {
  $app.innerHTML = `
    <header class="top">
      <button type="button" class="who who-btn" data-act="openProfile" title="Profile settings">
        ${avatar(myName(), "", myEmoji())}
        <div>
          <small>Welcome back</small>
          <b>${esc(myName())}</b>
        </div>
      </button>
      <div class="top-actions">
        <button class="link-btn" data-act="openProfile">Profile</button>
        <button class="link-btn" data-act="logout">Log out</button>
      </div>
    </header>

    <nav class="tabs">
      <button class="${homeTab === "dashboard" ? "on" : ""}" data-act="homeTab" data-tab="dashboard">Home</button>
      <button class="${homeTab === "groups" ? "on" : ""}" data-act="homeTab" data-tab="groups">Groups</button>
      <button class="${homeTab === "friends" ? "on" : ""}" data-act="homeTab" data-tab="friends">Friends${friendRequests.length ? `<i>${friendRequests.length}</i>` : ""}</button>
      <button class="${homeTab === "personal" ? "on" : ""}" data-act="homeTab" data-tab="personal">Personal</button>
    </nav>

    ${homeTab === "dashboard"
      ? dashboardView()
      : homeTab === "friends"
        ? friendsView()
        : homeTab === "personal"
          ? personalView()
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
            <button class="mini neutral" style="margin-top:6px;" data-act="openPayHub" data-to="${esc(s.to)}" data-paise="${s.paise}">ðŸ’³ Pay / QR</button>
            ${canSettle ? `<button class="settle-btn" data-act="settleUp" data-from="${esc(s.from)}" data-to="${esc(s.to)}" data-paise="${s.paise}">âœ“ Paid</button>` : ""}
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
      <div>
        <b>Group Payment Hub</b>
        <small>All members' Payment QRs &amp; UPI IDs in one place.</small>
      </div>
      <button class="btn primary" style="width:auto;padding:10px 14px;font-size:0.84rem;" data-act="openPayHub">ðŸ’³ Payment QRs</button>
    </div>
    <h3 class="sub">Who pays whom</h3>
    <div class="list">${setRows || empty("âœ…", "All settled up", expenses.length ? "Nobody owes anyone." : "Add the first expense to start splitting.")}</div>
    <h3 class="sub">Everyone's balance</h3>
    <div class="list">${memberRows}</div>`;
}

function filterGroupExpenses(g) {
  const q = expSearch.trim().toLowerCase();
  return expenses.filter(e => {
    const isSettle = !!e.isSettlement || e.category === "settlement";
    if (expCat === "settlement") {
      if (!isSettle) return false;
    } else if (expCat !== "all") {
      if (isSettle) return false;
      const key = e.category || "other";
      if (key !== expCat) return false;
    }
    if (q) {
      const payerName = nameOf(g, e.payer).toLowerCase();
      const catLabel = isSettle ? "settlement paid" : catOf(e.category)[2].toLowerCase();
      const desc = String(e.desc || "").toLowerCase();
      return desc.includes(q) || payerName.includes(q) || catLabel.includes(q);
    }
    return true;
  });
}

function expenseItemsHtml(g) {
  const filtered = filterGroupExpenses(g);
  if (!filtered.length) {
    const hasFilters = expSearch.trim() || expCat !== "all";
    return `<div class="list">${empty(
      hasFilters ? "ðŸ”" : "ðŸ§¾",
      hasFilters ? "No matching expenses" : "No expenses yet",
      hasFilters ? "Try clearing your search or choosing another category." : "Tap Add expense to record the first one."
    )}</div>`;
  }

  return `<div class="list">${filtered.map(e => {
    const date = new Date(e.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
    const isSettle = !!e.isSettlement || e.category === "settlement";

    if (isSettle) {
      const toUid = e.participants && e.participants[0];
      const title = `${nameOf(g, e.payer)} paid ${nameOf(g, toUid)}`;
      return `
        <div class="item settlement">
          <span class="l">
            <span class="ico" style="background:var(--pos-bg)">ðŸ’¸</span>
            <span class="txt">
              <b>${esc(title)} <span class="badge settled-badge">Settled</span></b>
              <small>${date}</small>
            </span>
          </span>
          <span class="right">
            <span class="amt pos">${money(e.paise)}</span>
            ${(e.createdBy === me.uid || isAdmin(g)) ? `<br><button class="mini" data-act="delExp" data-id="${esc(e.id)}">Undo</button>` : ""}
          </span>
        </div>`;
    }

    const c = catOf(e.category);
    const n = e.participants.length;
    const splitLabel =
      e.splitType === "percent" ? `by % (${n} ${n === 1 ? "person" : "people"})` :
      e.splitType === "exact" ? `custom split (${n} ${n === 1 ? "person" : "people"})` :
      `split ${n} ${n === 1 ? "way" : "ways"}`;
    const canEdit = e.createdBy === me.uid || isAdmin(g);

    return `
      <div class="item">
        <span class="l">
          <span class="ico" style="background:${c[3]}22">${c[1]}</span>
          <span class="txt">
            <b>${esc(e.desc)}${e.editedAt ? ` <span class="badge" style="opacity:0.75;">Edited</span>` : ""}</b>
            <small>${esc(nameOf(g, e.payer))} paid Â· ${c[2]} Â· ${splitLabel}</small>
            <small>${date}</small>
          </span>
        </span>
        <span class="right">
          <span class="amt">${money(e.paise)}</span>
          <div class="exp-row-acts">
            ${e.receiptUrl ? `<button class="mini neutral" data-act="viewReceipt" data-id="${esc(e.id)}">ðŸ§¾ Receipt</button>` : ""}
            ${canEdit ? `<button class="mini neutral" data-act="editExp" data-id="${esc(e.id)}">Edit</button>` : ""}
            ${canEdit ? `<button class="mini" data-act="delExp" data-id="${esc(e.id)}">Delete</button>` : ""}
          </div>
        </span>
      </div>`;
  }).join("")}</div>`;
}

function expensesTab(g) {
  const realTotal = expenses.filter(e => !e.isSettlement && e.category !== "settlement").reduce((s, e) => s + e.paise, 0);
  const pills = [
    ["all", "All"],
    ...CATS.map(c => [c[0], `${c[1]} ${c[2]}`]),
    ["settlement", "ðŸ’¸ Settled"]
  ];

  return `
    ${expenses.length ? `
      <div class="exp-tools">
        <div class="search-wrap">
          <input id="expSearchInput" type="search" placeholder="Search expenses, payer, category..." value="${esc(expSearch)}" autocomplete="off">
          ${expSearch ? `<button type="button" class="search-clear" data-act="clearSearch" aria-label="Clear search">âœ•</button>` : ""}
        </div>
        <div class="cat-pills">
          ${pills.map(([k, label]) =>
            `<button type="button" class="cat-pill ${expCat === k ? "on" : ""}" data-act="expCat" data-cat="${k}">${label}</button>`
          ).join("")}
        </div>
        <div class="group-spend-strip">
          <span>Total group spend</span>
          <b>${money(realTotal)}</b>
        </div>
        <div class="export-bar" style="margin-bottom:0;">
          <button type="button" class="export-btn" data-act="exportGroupCsv">📥 Export CSV</button>
          <button type="button" class="export-btn" data-act="printGroupReceipt">🧾 Print / PDF Receipt</button>
        </div>
      </div>` : ""}
      ${buildGroupAnalytics(g)}
    <div id="expListWrap">${expenseItemsHtml(g)}</div>`;
}

function membersTab(g) {
  const amOwner = g.createdBy === me.uid;
  const amAdmin = isAdmin(g);
  const addableFriends = friends.filter(f => !g.members.includes(f.uid));

  const rows = g.members.map(u => {
    const owner = u === g.createdBy, admin = isAdmin(g, u);
    const badge = owner ? `<span class="badge">Owner</span>` : admin ? `<span class="badge">Admin</span>` : "";
    const canToggleAdmin = amAdmin && !owner && u !== me.uid;
    const canRemove = u !== me.uid && !owner && (amOwner || (amAdmin && !admin));

    return `
      <div class="item">
        <span class="l">
          ${avatar(nameOf(g, u), "", emojiOf(g, u))}
          <span class="txt"><b>${esc(nameOf(g, u))}${u === me.uid ? " (you)" : ""}${badge}</b></span>
        </span>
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
            <span class="l">
              ${avatar(fName, "sm", f.avatarEmoji || "")}
              <span class="txt"><b>${esc(fName)}</b><small>${esc(f.publicUid || "")}</small></span>
            </span>
            <button class="settle-btn" style="margin-top:0;" data-act="addFriendToGroup" data-uid="${esc(f.uid)}">ï¼‹ Add</button>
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
    <p class="note" style="margin:0 0 12px">${amOwner
      ? "You are the owner of this group. You can manage admins, remove members, or delete this group."
      : amAdmin
        ? "You are an admin of this group. You can manage expenses, messages, and non-admin members."
        : "Admins can delete any expense or message in this group. You can edit or delete the ones you added."}</p>
    <div class="list">${rows}</div>
    <div class="danger-zone">
      ${amOwner
        ? `<button class="btn danger" data-act="deleteGroup">Delete group permanently</button>`
        : `<button class="btn danger" data-act="leaveGroup">Leave group</button>`}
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
      <div id="chatScroll">
        ${rows || empty("ðŸ’¬", "No messages yet", "Start the conversation!")}
      </div>
      <form id="messageForm" style="display:flex;gap:8px;margin-top:14px;">
        <input name="text" maxlength="1000" placeholder="Write a message..." autocomplete="off" required style="flex:1;min-width:0;">
        <button class="btn primary" type="submit" style="width:auto;flex:none;padding:12px 18px;">Send</button>
      </form>
      <p class="note">Messages are visible to everyone in this group.</p>
    </section>`;
}

function renderGroup(g) {
  const bal = calcBalances(g);
  const mine = bal[me.uid] || 0;
  const realCount = expenses.filter(e => !e.isSettlement && e.category !== "settlement").length;
  const tabs = [
    ["balances", "Balances"],
    ["expenses", "Expenses"],
    ["members", "Members"],
    ["chat", "Chat"]
  ];

  const body =
    tab === "expenses" ? expensesTab(g) :
    tab === "members" ? membersTab(g) :
    tab === "chat" ? chatTab(g) :
    balancesTab(g, bal);

  $app.innerHTML = `
    <header class="top">
      <button class="link-btn" data-act="back">â€¹ Groups</button>
      <div class="title">
        <b>${esc(g.name)}</b>
        <small>${g.members.length} ${g.members.length === 1 ? "member" : "members"}</small>
      </div>
      ${isAdmin(g)
        ? `<button class="link-btn" data-act="openRename">Rename</button>`
        : `<span class="spacer"></span>`}
    </header>

    <section class="ticket ${mine > 0 ? "pos" : mine < 0 ? "neg" : ""}">
      <small>${mine > 0 ? "You are owed" : mine < 0 ? "You owe" : "You are all settled up"}</small>
      <strong>${money(mine)}</strong>
      <div class="dash">${realCount} ${realCount === 1 ? "expense" : "expenses"} in this group</div>
    </section>

    <nav class="tabs">
      ${tabs.map(([k, label]) =>
        `<button class="${tab === k ? "on" : ""}" data-act="tab" data-tab="${k}">
          ${label}${k === "expenses" && expenses.length ? `<i>${expenses.length}</i>` : ""}
        </button>`
      ).join("")}
    </nav>

    ${body}
    ${tab === "chat" || tab === "members" ? "" : `<button class="fab" data-act="openAdd">ï¼‹ Add expense</button>`}`;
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
    <h3>Create a group</h3>
    <p class="help">You get a private code to share with friends.</p>
    <form id="createForm">
      <label for="gn">Group name</label>
      <input id="gn" name="name" maxlength="40" placeholder="Goa trip, Flat 302, Office lunch" required>
      <div class="err"></div>
      <div class="row-btns">
        <button type="button" class="btn ghost" data-act="closeModal">Cancel</button>
        <button type="submit" class="btn primary">Create group</button>
      </div>
    </form>`);
}

function openRename() {
  const g = currentGroup();
  if (!g || !isAdmin(g)) return;
  openModal(`
    <h3>Rename group</h3>
    <p class="help">Everyone in the group will see the new name.</p>
    <form id="renameForm">
      <label for="rn">Group name</label>
      <input id="rn" name="name" maxlength="40" value="${esc(g.name)}" required>
      <div class="err"></div>
      <div class="row-btns">
        <button type="button" class="btn ghost" data-act="closeModal">Cancel</button>
        <button type="submit" class="btn primary">Save name</button>
      </div>
    </form>`);
  setTimeout(() => { const f = $("rn"); if (f) f.select(); }, 80);
}

function openJoin() {
  openModal(`
    <h3>Join a group</h3>
    <p class="help">Enter the 6-character code your friend shared.</p>
    <form id="joinForm">
      <label for="gc">Group code</label>
      <input id="gc" name="code" maxlength="6" autocapitalize="characters" autocomplete="off" placeholder="K7P2QX" required>
      <div class="err"></div>
      <div class="row-btns">
        <button type="button" class="btn ghost" data-act="closeModal">Cancel</button>
        <button type="submit" class="btn primary">Join group</button>
      </div>
    </form>`);
}

function openBudget() {
  const cur = profile.monthlyBudget ? (profile.monthlyBudget / 100).toFixed(2).replace(/\.00$/, "") : "";
  openModal(`
    <h3>Monthly budget</h3>
    <p class="help">Set a monthly spending limit for your personal expenses. Enter 0 to remove it.</p>
    <form id="budgetForm">
      <label for="bm">Budget amount in â‚¹</label>
      <input id="bm" name="budget" type="number" inputmode="decimal" min="0" step="1" placeholder="10000" value="${esc(cur)}">
      <div class="err"></div>
      <div class="row-btns">
        <button type="button" class="btn ghost" data-act="closeModal">Cancel</button>
        <button type="submit" class="btn primary">Save budget</button>
      </div>
    </form>`);
}

function openProfile(activeTab = "profile") {
  const curName = myName();
  const curEmoji = myEmoji();
  const curBio = profile.bio || "";
  const curUpi = profile.upiId || "";
  const curUid = profile.publicUid || "Generatingâ€¦";
  pendingQrData = profile.paymentQr || "";
  const isProf = activeTab !== "password";

  openModal(`
    <h3>Profile settings</h3>
    <p class="help">@${esc(me.username)} Â· UID: <b>${esc(curUid)}</b> <button type="button" class="link-btn" style="padding:0 4px;font-size:0.82rem;" data-act="copyMyUid">Copy</button></p>
    <div class="seg" style="margin-top:14px;">
      <button type="button" class="${isProf ? "on" : ""}" data-act="profileTab" data-tab="profile">Profile &amp; QR</button>
      <button type="button" class="${isProf ? "" : "on"}" data-act="profileTab" data-tab="password">Password</button>
    </div>

    <div id="prof-pane-profile" class="${isProf ? "" : "hidden"}">
      <form id="profileForm">
        <input type="hidden" name="avatarEmoji" value="${esc(curEmoji)}">
        <div class="profile-preview">
          <div id="profPreviewAvatar">${avatar(curName, "", curEmoji)}</div>
          <div>
            <b id="profPreviewName">${esc(curName)}</b>
            <small>Visible in all your groups &amp; friend list</small>
          </div>
        </div>
        <label for="dn">Display name</label>
        <input id="dn" name="displayName" maxlength="24" value="${esc(curName)}" placeholder="Your name" required>
        <label for="ubio">Bio (optional)</label>
        <input id="ubio" name="bio" maxlength="80" value="${esc(curBio)}" placeholder="Hey there! I'm on Erbium.">
        <label for="uupi">UPI ID (for 1-tap payments)</label>
        <input id="uupi" name="upiId" maxlength="60" value="${esc(curUpi)}" placeholder="yourname@okaxis">

        <span class="lbl">Payment QR Code (shown in Group Payment Hub)</span>
        <input type="file" id="qrFileInput" accept="image/*" hidden>
        <div class="upload-box">
          <div id="qrPreviewWrap">${pendingQrData ? `<img src="${pendingQrData}" class="qr-thumb" alt="Payment QR">` : `<small class="note" style="margin:0;">No QR uploaded yet.</small>`}</div>
          <div class="upload-btns">
            <button type="button" class="mini neutral" style="margin-top:0;" data-act="pickQr">ðŸ“· ${pendingQrData ? "Change QR" : "Upload QR"}</button>
            ${pendingQrData ? `<button type="button" class="mini" style="margin-top:0;" data-act="removeQr">Remove</button>` : ""}
          </div>
        </div>

        <span class="lbl">Avatar emoji</span>
        <div class="emoji-grid">
          ${AVATAR_EMOJIS.map(em => `
            <button type="button" class="emoji-opt ${curEmoji === em ? "on" : ""}" data-act="pickEmoji" data-emoji="${esc(em)}">
              ${em || "Aa"}
            </button>`).join("")}
        </div>
        <div class="err"></div>
        <div class="row-btns">
          <button type="button" class="btn ghost" data-act="closeModal">Cancel</button>
          <button type="submit" class="btn primary">Save profile</button>
        </div>
      </form>
    </div>

    <div id="prof-pane-password" class="${isProf ? "hidden" : ""}">
      <form id="passwordForm">
        <label for="curpw">Current password</label>
        <input id="curpw" name="currentPassword" type="password" autocomplete="current-password" placeholder="Enter current password" required>
        <label for="newpw">New password</label>
        <input id="newpw" name="newPassword" type="password" autocomplete="new-password" placeholder="At least 6 characters" required>
        <label for="confpw">Confirm new password</label>
        <input id="confpw" name="confirmPassword" type="password" autocomplete="new-password" placeholder="Re-enter new password" required>
        <div class="err"></div>
        <div class="row-btns">
          <button type="button" class="btn ghost" data-act="closeModal">Cancel</button>
          <button type="submit" class="btn primary">Update password</button>
        </div>
      </form>
    </div>`);
}

async function openPaymentHub(g, focusUid = null, amountPaise = 0) {
  openModal(`<div class="splash" style="padding:36px 0;">Loading Payment QRsâ€¦</div>`);
  try {
    const list = await Promise.all(
      g.members.map(async uid => {
        try {
          const snap = await getDoc(doc(db, "users", uid));
          const d = snap.exists() ? snap.data() : {};
          return {
            uid,
            name: d.displayName || nameOf(g, uid),
            emoji: d.avatarEmoji || emojiOf(g, uid),
            upiId: d.upiId || "",
            paymentQr: d.paymentQr || ""
          };
        } catch {
          return { uid, name: nameOf(g, uid), emoji: emojiOf(g, uid), upiId: "", paymentQr: "" };
        }
      })
    );

    if (focusUid) {
      list.sort((a, b) => (a.uid === focusUid ? -1 : b.uid === focusUid ? 1 : 0));
    }

    const cards = list.map(m => {
      const isFocused = focusUid && m.uid === focusUid;
      const payPaise = isFocused ? amountPaise : 0;
      const payControl = !m.upiId
        ? ""
        : `<button type="button" class="settle-btn" style="margin-top:0;" data-act="payUpi" data-upi="${esc(m.upiId)}" data-name="${esc(m.name)}" data-paise="${payPaise}">Pay via UPI</button>`;

      return `
        <div class="qr-member-card ${isFocused ? "highlight" : ""}">
          <div class="qr-member-head">
            <span class="l">${avatar(m.name, "sm", m.emoji)}<b>${esc(m.name)}${m.uid === me.uid ? " (you)" : ""}</b></span>
            ${isFocused && amountPaise > 0 ? `<span class="badge settled-badge">Pay ${money(amountPaise)}</span>` : ""}
          </div>
          ${m.paymentQr
            ? `<img src="${m.paymentQr}" class="qr-full-img" alt="${esc(m.name)} Payment QR">`
            : `<div class="qr-empty-box">No QR uploaded yet${m.uid === me.uid ? ` Â· <button type="button" class="link-btn" style="padding:0;" data-act="openProfile">Upload yours</button>` : ""}</div>`}
          ${m.upiId ? `
            <div class="upi-row">
              <code>${esc(m.upiId)}</code>
              <div class="upi-acts">
                <button type="button" class="mini neutral" style="margin-top:0;" data-act="copyUpi" data-upi="${esc(m.upiId)}">Copy</button>
                ${payControl}
              </div>
            </div>` : ""}
        </div>`;
    }).join("");

    openModal(`
      <h3>ðŸ’³ Group Payment Hub</h3>
      <p class="help">Scan any member's QR or pay via UPI in one place.</p>
      <div class="qr-hub-list">${cards}</div>
      <div style="margin-top:14px;">
        <button type="button" class="btn ghost" data-act="closeModal">Close</button>
      </div>`);
  } catch (err) {
    console.error(err);
    closeModal();
    toast("Could not load Payment QRs.", "bad");
  }
}

// --- Pay via UPI: opens the user's payment app (Google Pay, PhonePe, Paytm, BHIM ...) ---
const upiNote = g => ("Settle up: " + (g && g.name ? g.name : "group")).slice(0, 50);

function upiQuery(upi, name, paise, note) {
  const cleanUpi = encodeURIComponent(String(upi || "").trim()).replace(/%40/g, "@");
  const cleanName = encodeURIComponent(String(name || "Friend").trim());
  let q = `pa=${cleanUpi}&pn=${cleanName}&cu=INR`;
  if (paise > 0) q += `&am=${(paise / 100).toFixed(2)}`;
  if (note) q += `&tn=${encodeURIComponent(note)}`;
  return q;
}

// Which kind of device is this? It decides how "Pay via UPI" opens a payment app.
function payPlatform() {
  const ua = navigator.userAgent || "";
  const touch = navigator.maxTouchPoints || 0;
  if (/Android/i.test(ua)) return "android";
  if (/iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && touch > 1)) return "ios";   // iPad in "desktop site" mode
  if (/Linux|X11/i.test(ua) && touch > 1) return "android";                                  // Android in "desktop site" mode
  return "desktop";
}

// Payment apps people can pick from: Android package name + iPhone link type
const UPI_APPS = [
  { name: "Google Pay", pkg: "com.google.android.apps.nbu.paisa.user", ios: "gpay://upi/pay?" },
  { name: "PhonePe",    pkg: "com.phonepe.app",                          ios: "phonepe://pay?" },
  { name: "Paytm",      pkg: "net.one97.paytm",                          ios: "paytmmp://pay?" },
  { name: "BHIM",       pkg: "in.org.npci.upiapp",                       ios: "" }
];
const playUrl = pkg => `https://play.google.com/store/apps/details?id=${pkg}`;
// Opens the app if it is installed, otherwise Chrome takes the person to that app's Play Store page
const androidIntent = (q, pkg) => `intent://pay?${q}#Intent;scheme=upi;package=${pkg};S.browser_fallback_url=${encodeURIComponent(playUrl(pkg))};end`;
const androidAnyIntent = q => `intent://pay?${q}#Intent;scheme=upi;end`;

// Copy the UPI ID whenever someone taps Pay via UPI, so it can be pasted into any payment app
let upiCopied = false;
async function copyUpiId(upi) {
  try { await navigator.clipboard.writeText(upi); upiCopied = true; }
  catch { upiCopied = false; }
  const st = $("upiCopyState");
  if (st) st.textContent = upiCopied ? "UPI ID copied" : "Tap Copy to copy the UPI ID";
  return upiCopied;
}

// If "Choose Any Installed UPI App" opens nothing, this device probably has no payment app: show the install popup
let upiWatchTimer = null;
function watchUpiOpen(upi, paise, link) {
  clearTimeout(upiWatchTimer);
  let stop;
  const cancel = () => { clearTimeout(upiWatchTimer); stop(); };
  const onVis = () => { if (document.visibilityState === "hidden") cancel(); };
  stop = () => {
    document.removeEventListener("visibilitychange", onVis);
    window.removeEventListener("pagehide", cancel);
    window.removeEventListener("blur", cancel);
  };
  document.addEventListener("visibilitychange", onVis);
  window.addEventListener("pagehide", cancel);
  window.addEventListener("blur", cancel);          // a payment app or the phone's app picker took over
  upiWatchTimer = setTimeout(() => { stop(); showNoUpiApp(upi, paise, link); }, 2200);
}

function showNoUpiApp(upi, paise, link) {
  const install = UPI_APPS.slice(0, 3).map(a =>
    `<a class="btn primary" style="text-decoration:none;" target="_blank" rel="noopener" href="${esc(playUrl(a.pkg))}">Install ${a.name}</a>`).join("");
  openModal(`
    <h3>No payment app found</h3>
    <p class="help">This device does not seem to have a UPI payment app. Install one, then tap Pay via UPI again.</p>
    <div class="upi-row" style="margin-top:12px;">
      <div><code>${esc(upi)}</code><br><small id="upiCopyState" class="note" style="margin:0;">${upiCopied ? "UPI ID copied" : "Tap Copy to copy the UPI ID"}</small></div>
      <button type="button" class="mini neutral" style="margin-top:0;" data-act="copyUpi" data-upi="${esc(upi)}">Copy</button>
    </div>
    <div style="display:grid;gap:10px;margin-top:14px;">
      ${install}
      <button type="button" class="btn ghost" data-act="showUpiQr" data-upi="${esc(upi)}" data-paise="${paise}" data-link="${esc(link)}">Scan QR with another phone</button>
      <button type="button" class="btn ghost" data-act="closeModal">Close</button>
    </div>
    <p class="note" style="margin-top:12px;">Tablets without a SIM card often cannot set up UPI apps. Use your phone, or scan the QR code with it.</p>`);
}

// QR code library, loaded only when it is needed
function loadQrLib() {
  if (window.QRCode) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const sc = document.createElement("script");
    sc.src = "https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js";
    sc.onload = resolve;
    sc.onerror = reject;
    document.head.appendChild(sc);
  });
}

// A QR code that the person scans with a UPI app on another phone
async function showUpiQr(upi, paise, link) {
  openModal(`
    <h3>Scan to pay</h3>
    <p class="help">Open any UPI app (Google Pay, PhonePe, Paytm...) on your phone and scan this code${paise > 0 ? ` to pay ${money(paise)}` : ""}.</p>
    <div style="display:grid;place-items:center;margin:14px 0;">
      <div id="upiQr" style="background:#fff;padding:12px;border-radius:14px;min-width:200px;min-height:200px;display:grid;place-items:center;">
        <small style="color:#667085;">Making QR codeâ€¦</small>
      </div>
    </div>
    <div class="upi-row"><code>${esc(upi)}</code><button type="button" class="mini neutral" style="margin-top:0;" data-act="copyUpi" data-upi="${esc(upi)}">Copy</button></div>
    <div style="margin-top:14px;"><button type="button" class="btn ghost" data-act="closeModal">Close</button></div>`);
  try {
    await loadQrLib();
    const box = $("upiQr");
    if (!box) return;                       // the person closed the window meanwhile
    box.innerHTML = "";
    new window.QRCode(box, { text: link, width: 200, height: 200, colorDark: "#000000", colorLight: "#ffffff", correctLevel: window.QRCode.CorrectLevel.M });
  } catch (err) {
    console.error(err);
    const box = $("upiQr");
    if (box) box.innerHTML = `<small style="color:#667085;text-align:center;">Could not make the QR code. Copy the UPI ID and pay from your phone.</small>`;
  }
}

// Pay via UPI: Android uses Chrome-compatible intent:// links,
// desktop shows a scannable QR, iPhone shows the available app links.
function payViaUpi(upi, name, paise) {
  const q = upiQuery(upi, name, paise, upiNote(currentGroup()));
  const platform = payPlatform();
  const link = "upi://pay?" + q;

  if (platform === "desktop") {
    showUpiQr(upi, paise, link);
    return;
  }

  copyUpiId(upi);

  if (platform === "android") {
    const appBtns = UPI_APPS.map(a =>
      `<a class="btn primary" style="text-decoration:none;" href="${esc(androidIntent(q, a.pkg))}">${a.name}</a>`
    ).join("");

    openModal(`
      <h3>Pay with</h3>
      <p class="help">Choose a UPI app${paise > 0 ? ` to pay ${money(paise)}` : ""}.</p>
      <div class="upi-row" style="margin-top:12px;">
        <div><code>${esc(upi)}</code><br><small id="upiCopyState" class="note" style="margin:0;">UPI ID copied</small></div>
        <button type="button" class="mini neutral" style="margin-top:0;" data-act="copyUpi" data-upi="${esc(upi)}">Copy</button>
      </div>
      <div style="display:grid;gap:10px;margin-top:14px;">
        <a class="btn primary" style="text-decoration:none;" data-act="payOtherUpi" data-upi="${esc(upi)}" data-paise="${paise}" data-link="${esc(link)}" href="${esc(androidAnyIntent(q))}">Choose Any Installed UPI App</a>
        ${appBtns}
        <button type="button" class="btn ghost" data-act="showUpiQr" data-upi="${esc(upi)}" data-paise="${paise}" data-link="${esc(link)}">Show QR Code</button>
        <button type="button" class="btn ghost" data-act="closeModal">Cancel</button>
      </div>`);
    return;
  }

  const apps = UPI_APPS
    .filter(a => a.ios)
    .map(a => `<a class="btn primary" style="text-decoration:none;" href="${esc(a.ios + q)}">${a.name}</a>`)
    .join("");

  openModal(`
    <h3>Pay with</h3>
    <p class="help">Choose a payment app${paise > 0 ? ` to pay ${money(paise)}` : ""}.</p>
    <div class="upi-row" style="margin-top:12px;">
      <div><code>${esc(upi)}</code></div>
      <button type="button" class="mini neutral" style="margin-top:0;" data-act="copyUpi" data-upi="${esc(upi)}">Copy</button>
    </div>
    <div style="display:grid;gap:10px;margin-top:14px;">
      ${apps || `<p class="help">No compatible payment app link is available on this device. Copy the UPI ID and pay from your UPI app.</p>`}
      <button type="button" class="btn ghost" data-act="showUpiQr" data-upi="${esc(upi)}" data-paise="${paise}" data-link="${esc(link)}">Show QR Code</button>
      <button type="button" class="btn ghost" data-act="closeModal">Cancel</button>
    </div>`);
}

function openReceiptModal(expId) {
  const e = expenses.find(x => x.id === expId);
  if (!e || !e.receiptUrl) return;
  openModal(`
    <h3>ðŸ§¾ Receipt Photo</h3>
    <p class="help">${esc(e.desc)} Â· ${money(e.paise)}</p>
    <div style="margin:14px 0;text-align:center;">
      <img src="${e.receiptUrl}" class="receipt-full-img" alt="Receipt photo">
    </div>
    <button type="button" class="btn ghost" data-act="closeModal">Close</button>`);
}

async function openUserProfile(uid) {
  openModal(`<div class="splash" style="padding:36px 0;">Loading profileâ€¦</div>`);
  try {
    const snap = await getDoc(doc(db, "users", uid));
    const u = snap.exists() ? { uid, ...snap.data() } : { uid, displayName: "Erbium User", username: "user", publicUid: "â€”" };
    const uName = u.displayName || u.username || "User";
    const isMe = uid === me.uid;
    const isFriend = friends.some(f => f.uid === uid);
    const hasReq = friendRequests.some(r => r.fromUid === uid);
    const mutual = groups.filter(g => g.members && g.members.includes(uid));

    let actionRow = `<button type="button" class="btn ghost" data-act="closeModal">Close</button>`;
    if (!isMe) {
      if (isFriend) {
        actionRow = `
          <div class="row-btns">
            <button type="button" class="btn ghost" data-act="closeModal">Close</button>
            <button type="button" class="btn danger" data-act="removeFriendModal" data-uid="${esc(uid)}">Remove friend</button>
          </div>`;
      } else if (hasReq) {
        actionRow = `
          <div class="row-btns">
            <button type="button" class="btn ghost" data-act="declineFriendModal" data-uid="${esc(uid)}">Decline</button>
            <button type="button" class="btn primary" data-act="acceptFriendModal" data-uid="${esc(uid)}">Accept friend</button>
          </div>`;
      } else {
        actionRow = `
          <div class="row-btns">
            <button type="button" class="btn ghost" data-act="closeModal">Close</button>
            <button type="button" class="btn primary" data-act="sendFriendReqModal" data-uid="${esc(uid)}">ï¼‹ Add friend</button>
          </div>`;
      }
    }

    openModal(`
      <div class="profile-modal-head">
        ${avatar(uName, "lg", u.avatarEmoji || "")}
        <h3>${esc(uName)}${isFriend ? ` <span class="badge settled-badge">Friend</span>` : ""}</h3>
        <p class="help">@${esc(u.username || "user")} Â· <strong style="font-family:var(--font-mono);">${esc(u.publicUid || "No UID")}</strong></p>
        ${u.bio ? `<p class="profile-bio">${esc(u.bio)}</p>` : `<p class="profile-bio muted">No bio added yet.</p>`}
      </div>

      ${u.paymentQr || u.upiId ? `
        <div class="mutual-box" style="text-align:center;">
          <small>Payment details</small>
          ${u.paymentQr ? `<img src="${u.paymentQr}" class="qr-thumb" style="margin:6px auto;" alt="Payment QR">` : ""}
          ${u.upiId ? `<div class="upi-row" style="margin-top:8px;"><code>${esc(u.upiId)}</code><button type="button" class="mini neutral" style="margin-top:0;" data-act="copyUpi" data-upi="${esc(u.upiId)}">Copy</button></div>` : ""}
        </div>` : ""}

      <div class="mutual-box">
        <small>Mutual groups (${mutual.length})</small>
        ${mutual.length
          ? `<div class="mutual-tags">${mutual.map(g => `<span class="badge" style="margin:0;">${esc(g.name)}</span>`).join("")}</div>`
          : `<div class="note" style="margin-top:4px;">No shared groups yet.</div>`}
      </div>

      ${actionRow}`);
  } catch (err) {
    console.error(err);
    closeModal();
    toast("Could not load profile.", "bad");
  }
}

function openAdd(editExp = null) {
  const g = currentGroup();
  if (!g) return;
  const isEdit = !!editExp;
  const splitMode = (editExp && editExp.splitType) || "equal";
  const selCat = (editExp && editExp.category) || CATS[0][0];
  const selPayer = (editExp && editExp.payer) || me.uid;
  const initAmt = editExp ? (editExp.paise / 100).toFixed(2).replace(/\.00$/, "") : "";
  pendingReceiptData = (editExp && editExp.receiptUrl) || "";

  const exactRows = g.members.map(u => {
    const val = (isEdit && splitMode === "exact" && editExp.shares && editExp.shares[u])
      ? (editExp.shares[u] / 100).toFixed(2)
      : "";
    return `
      <div class="split-row">
        <span class="l">${avatar(nameOf(g, u), "sm", emojiOf(g, u))}<span>${esc(nameOf(g, u))}${u === me.uid ? " (you)" : ""}</span></span>
        <span class="split-inp">
          <span class="unit">₹</span>
          <input type="number" inputmode="decimal" min="0" step="0.01" placeholder="0.00" value="${esc(val)}" data-uid="${esc(u)}">
        </span>
      </div>`;
  }).join("");

  const pctRows = g.members.map(u => {
    const val = (isEdit && splitMode === "percent" && editExp.shares && editExp.shares[u] && editExp.paise > 0)
      ? Number(((editExp.shares[u] / editExp.paise) * 100).toFixed(2))
      : "";
    return `
      <div class="split-row">
        <span class="l">${avatar(nameOf(g, u), "sm", emojiOf(g, u))}<span>${esc(nameOf(g, u))}${u === me.uid ? " (you)" : ""}</span></span>
        <span class="split-inp">
          <span class="split-sub" data-pct-amt="${esc(u)}">₹0.00</span>
          <input type="number" inputmode="decimal" min="0" max="100" step="0.01" placeholder="0" value="${esc(val)}" data-uid="${esc(u)}">
          <span class="unit">%</span>
        </span>
      </div>`;
  }).join("");

  openModal(`
    <h3>${isEdit ? "Edit expense" : "Add expense"}</h3>
    <form id="expForm">
      <input type="hidden" name="editId" value="${isEdit ? esc(editExp.id) : ""}">
      <input type="hidden" name="splitType" value="${esc(splitMode)}">

      <label for="ed">What was it for?</label>
      <input id="ed" name="desc" maxlength="60" value="${isEdit ? esc(editExp.desc) : ""}" placeholder="Dinner, cab, Wi-Fi bill, office supplies" required>

      <div class="exp-hero-box">
        <label for="ea">Total Amount (₹)</label>
        <input id="ea" name="amount" type="number" inputmode="decimal" min="0.01" step="0.01" value="${esc(initAmt)}" placeholder="0.00" required>
      </div>

      <span class="lbl">Category</span>
      <div class="cat-grid-pro">
        ${CATS.map(c => `
          <label class="cat-tile">
            <input type="radio" name="category" value="${c[0]}" ${c[0] === selCat ? "checked" : ""}>
            <span class="cat-tile-box">
              <span class="cat-tile-ico">${c[1]}</span>
              <span class="cat-tile-lbl">${c[2]}</span>
            </span>
          </label>`).join("")}
      </div>

      <label for="ep">Paid by</label>
      <select id="ep" name="payer">${g.members.map(u =>
        `<option value="${esc(u)}" ${u === selPayer ? "selected" : ""}>${esc(nameOf(g, u))}${u === me.uid ? " (you)" : ""}</option>`).join("")}</select>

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
      <div class="seg three">
        <button type="button" class="${splitMode === "equal" ? "on" : ""}" data-act="splitMode" data-mode="equal">Equal</button>
        <button type="button" class="${splitMode === "exact" ? "on" : ""}" data-act="splitMode" data-mode="exact">Exact ₹</button>
        <button type="button" class="${splitMode === "percent" ? "on" : ""}" data-act="splitMode" data-mode="percent">Percent %</button>
      </div>

      <div id="split-equal" class="split-pane ${splitMode === "equal" ? "" : "hidden"}">
        <div class="splitlabel" style="margin-top:10px">
          <span class="lbl" style="margin:0">Split equally between</span>
          <button type="button" class="link-btn" data-act="toggleAll">Clear all</button>
        </div>
        <div class="split-card-grid">${g.members.map(u => {
          const checked = !isEdit || (editExp.participants && editExp.participants.includes(u));
          return `
            <label class="split-member-card">
              <input type="checkbox" value="${esc(u)}" ${checked ? "checked" : ""}>
              <span class="smc-inner">
                ${avatar(nameOf(g, u), "sm", emojiOf(g, u))}
                <span class="smc-meta">
                  <b>${esc(nameOf(g, u))}${u === me.uid ? " (you)" : ""}</b>
                  <small data-eq-share="${esc(u)}">₹0.00</small>
                </span>
                <span class="smc-check">✓</span>
              </span>
            </label>`;
        }).join("")}</div>
      </div>

      <div id="split-exact" class="split-pane ${splitMode === "exact" ? "" : "hidden"}">
        <div class="splitlabel" style="margin-top:10px">
          <span class="lbl" style="margin:0">Enter each person's ₹ share</span>
          <button type="button" class="link-btn" data-act="fillSplit">Fill equally</button>
        </div>
        <div class="split-rows">${exactRows}</div>
      </div>

      <div id="split-percent" class="split-pane ${splitMode === "percent" ? "" : "hidden"}">
        <div class="splitlabel" style="margin-top:10px">
          <span class="lbl" style="margin:0">Enter each person's % share</span>
          <button type="button" class="link-btn" data-act="fillSplit">Fill equally</button>
        </div>
        <div class="split-rows">${pctRows}</div>
      </div>

      <div class="hint" id="perPerson"></div>
      <div class="err"></div>
      <div class="row-btns">
        <button type="button" class="btn ghost" data-act="closeModal">Cancel</button>
        <button type="submit" class="btn primary">${isEdit ? "Update expense" : "Save expense"}</button>
      </div>
    </form>`);
  updatePreview();
}

  const pctRows = g.members.map(u => {
    const val = (isEdit && splitMode === "percent" && editExp.shares && editExp.shares[u] && editExp.paise > 0)
      ? Number(((editExp.shares[u] / editExp.paise) * 100).toFixed(2))
      : "";
    return `
      <div class="split-row">
        <span class="l">${avatar(nameOf(g, u), "sm", emojiOf(g, u))}<span>${esc(nameOf(g, u))}${u === me.uid ? " (you)" : ""}</span></span>
        <span class="split-inp">
          <span class="split-sub" data-pct-amt="${esc(u)}">â‚¹0.00</span>
          <input type="number" inputmode="decimal" min="0" max="100" step="0.01" placeholder="0" value="${esc(val)}" data-uid="${esc(u)}">
          <span class="unit">%</span>
        </span>
      </div>`;
  }).join("");

  openModal(`
    <h3>${isEdit ? "Edit expense" : "Add expense"}</h3>
    <form id="expForm">
      <input type="hidden" name="editId" value="${isEdit ? esc(editExp.id) : ""}">
      <input type="hidden" name="splitType" value="${esc(splitMode)}">
      <label for="ed">What was it for?</label>
      <input id="ed" name="desc" maxlength="60" value="${isEdit ? esc(editExp.desc) : ""}" placeholder="Dinner, cab, groceries" required>
      <label for="ea">Amount in â‚¹</label>
      <input id="ea" name="amount" type="number" inputmode="decimal" min="0.01" step="0.01" value="${esc(initAmt)}" placeholder="0.00" required>

      <span class="lbl">Category</span>
      <div class="chips">${CATS.map(c =>
        `<label class="chip plain"><input type="radio" name="category" value="${c[0]}" ${c[0] === selCat ? "checked" : ""}><span>${c[1]} ${c[2]}</span></label>`).join("")}</div>

      <label for="ep">Paid by</label>
      <select id="ep" name="payer">${g.members.map(u =>
        `<option value="${esc(u)}" ${u === selPayer ? "selected" : ""}>${esc(nameOf(g, u))}${u === me.uid ? " (you)" : ""}</option>`).join("")}</select>

      <span class="lbl">Receipt photo (optional)</span>
      <input type="file" id="receiptFileInput" accept="image/*" hidden>
      <div class="upload-box">
        <div id="receiptPreviewWrap">${pendingReceiptData ? `<img src="${pendingReceiptData}" class="receipt-thumb" alt="Receipt">` : `<small class="note" style="margin:0;">Attach a bill or receipt photo.</small>`}</div>
        <div class="upload-btns">
          <button type="button" class="mini neutral" style="margin-top:0;" data-act="pickReceipt">ðŸ“· ${pendingReceiptData ? "Change" : "Attach"}</button>
          ${pendingReceiptData ? `<button type="button" class="mini" style="margin-top:0;" data-act="removeReceipt">Remove</button>` : ""}
        </div>
      </div>

      <span class="lbl">Split type</span>
      <div class="seg three">
        <button type="button" class="${splitMode === "equal" ? "on" : ""}" data-act="splitMode" data-mode="equal">Equal</button>
        <button type="button" class="${splitMode === "exact" ? "on" : ""}" data-act="splitMode" data-mode="exact">Exact â‚¹</button>
        <button type="button" class="${splitMode === "percent" ? "on" : ""}" data-act="splitMode" data-mode="percent">Percent %</button>
      </div>

      <div id="split-equal" class="split-pane ${splitMode === "equal" ? "" : "hidden"}">
        <div class="splitlabel" style="margin-top:10px">
          <span class="lbl" style="margin:0">Split equally between</span>
          <button type="button" class="link-btn" data-act="toggleAll">Clear all</button>
        </div>
        <div class="chips" style="margin-top:8px">${g.members.map(u => {
          const checked = !isEdit || (editExp.participants && editExp.participants.includes(u));
          return `<label class="chip"><input type="checkbox" value="${esc(u)}" ${checked ? "checked" : ""}><span>${avatar(nameOf(g, u), "sm", emojiOf(g, u))}${esc(nameOf(g, u))}</span></label>`;
        }).join("")}</div>
      </div>

      <div id="split-exact" class="split-pane ${splitMode === "exact" ? "" : "hidden"}">
        <div class="splitlabel" style="margin-top:10px">
          <span class="lbl" style="margin:0">Enter each person's â‚¹ share</span>
          <button type="button" class="link-btn" data-act="fillSplit">Fill equally</button>
        </div>
        <div class="split-rows">${exactRows}</div>
      </div>

      <div id="split-percent" class="split-pane ${splitMode === "percent" ? "" : "hidden"}">
        <div class="splitlabel" style="margin-top:10px">
          <span class="lbl" style="margin:0">Enter each person's % share</span>
          <button type="button" class="link-btn" data-act="fillSplit">Fill equally</button>
        </div>
        <div class="split-rows">${pctRows}</div>
      </div>

      <div class="hint" id="perPerson"></div>
      <div class="err"></div>
      <div class="row-btns">
        <button type="button" class="btn ghost" data-act="closeModal">Cancel</button>
        <button type="submit" class="btn primary">${isEdit ? "Update expense" : "Save expense"}</button>
      </div>
    </form>`);
  updatePreview();


function openAddPersonal() {
  openModal(`
    <h3>Add personal expense</h3>
    <p class="help">Only you can see this.</p>
    <form id="personalForm">
      <label for="pd">What was it for?</label>
      <input id="pd" name="desc" maxlength="60" placeholder="Lunch, auto fare, recharge" required>
      <label for="pa">Amount in â‚¹</label>
      <input id="pa" name="amount" type="number" inputmode="decimal" min="0.01" step="0.01" placeholder="0.00" required>
      <span class="lbl">Category</span>
      <div class="chips">${CATS.map((c, i) =>
        `<label class="chip plain"><input type="radio" name="category" value="${c[0]}" ${i === 0 ? "checked" : ""}><span>${c[1]} ${c[2]}</span></label>`).join("")}</div>
      <label for="pt">Date</label>
      <input id="pt" name="date" type="date" value="${todayStr()}" max="${todayStr()}" required>
      <div class="err"></div>
      <div class="row-btns">
        <button type="button" class="btn ghost" data-act="closeModal">Cancel</button>
        <button type="submit" class="btn primary">Save expense</button>
      </div>
    </form>`);
}

function updatePreview() {
  const f = $("expForm"), el = $("perPerson");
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
    const inputs = [...f.querySelectorAll("#split-exact input[data-uid]")];
    const sum = inputs.reduce((s, inp) => s + Math.round((parseFloat(inp.value) || 0) * 100), 0);
    if (!(paise > 0)) {
      el.className = "hint";
      el.textContent = "Enter total amount first.";
    } else if (sum === paise) {
      el.className = "hint ok";
      el.textContent = "Exact match ✓";
    } else if (sum < paise) {
      el.className = "hint bad";
      el.textContent = `${money(paise - sum)} left to assign`;
    } else {
      el.className = "hint bad";
      el.textContent = `${money(sum - paise)} over total`;
    }
    return;
  }

  if (mode === "percent") {
    const inputs = [...f.querySelectorAll("#split-percent input[data-uid]")];
    let totalPct = 0;
    inputs.forEach(inp => {
      const pct = parseFloat(inp.value) || 0;
      totalPct += pct;
      const sub = f.querySelector(`[data-pct-amt="${inp.dataset.uid}"]`);
      if (sub) sub.textContent = paise > 0 && pct > 0 ? money(Math.round((paise * pct) / 100)) : "₹0.00";
    });
    const fmt = v => Number(v.toFixed(2)).toString();
    if (Math.abs(totalPct - 100) <= 0.01) {
      el.className = "hint ok";
      el.textContent = "100% matched ✓";
    } else if (totalPct < 100) {
      el.className = "hint bad";
      el.textContent = `${fmt(100 - totalPct)}% left (${fmt(totalPct)}% / 100%)`;
    } else {
      el.className = "hint bad";
      el.textContent = `${fmt(totalPct - 100)}% extra (total must be 100%)`;
    }
  }
}
  if (mode === "exact") {
    const inputs = [...f.querySelectorAll("#split-exact input[data-uid]")];
    const sum = inputs.reduce((s, inp) => s + Math.round((parseFloat(inp.value) || 0) * 100), 0);
    if (!(paise > 0)) {
      el.className = "hint";
      el.textContent = "Enter total amount first.";
    } else if (sum === paise) {
      el.className = "hint ok";
      el.textContent = "Exact match âœ“";
    } else if (sum < paise) {
      el.className = "hint bad";
      el.textContent = `${money(paise - sum)} left to assign`;
    } else {
      el.className = "hint bad";
      el.textContent = `${money(sum - paise)} over total`;
    }
    return;
  }

  if (mode === "percent") {
    const inputs = [...f.querySelectorAll("#split-percent input[data-uid]")];
    let totalPct = 0;
    inputs.forEach(inp => {
      const pct = parseFloat(inp.value) || 0;
      totalPct += pct;
      const sub = f.querySelector(`[data-pct-amt="${inp.dataset.uid}"]`);
      if (sub) sub.textContent = paise > 0 && pct > 0 ? money(Math.round((paise * pct) / 100)) : "â‚¹0.00";
    });
    const fmt = v => Number(v.toFixed(2)).toString();
    if (Math.abs(totalPct - 100) <= 0.01) {
      el.className = "hint ok";
      el.textContent = "100% matched âœ“";
    } else if (totalPct < 100) {
      el.className = "hint bad";
      el.textContent = `${fmt(100 - totalPct)}% left (${fmt(totalPct)}% / 100%)`;
    } else {
      el.className = "hint bad";
      el.textContent = `${fmt(totalPct - 100)}% extra (total must be 100%)`;
    }
  }


/* ================= friend actions ================= */
async function doSearchUid(form) {
  let raw = form.elements.uid.value.trim().toUpperCase();
  friendSearchQuery = raw;
  friendSearchResult = null;
  friendSearchError = "";

  if (!raw) return render();
  if (/^\d{6}$/.test(raw)) raw = "ERB-" + raw;

  try {
    const q = query(collection(db, "users"), where("publicUid", "==", raw));
    const snap = await getDocs(q);
    if (snap.empty) {
      friendSearchError = `No user found with UID "${raw}".`;
    } else {
      const d = snap.docs[0];
      friendSearchResult = { uid: d.id, ...d.data() };
    }
  } catch (err) {
    console.error(err);
    friendSearchError = "Search failed. Check your Firestore rules.";
  }
  render();
}

async function doSendFriendRequest(targetUid) {
  if (!targetUid || targetUid === me.uid) return toast("You cannot add yourself.", "bad");
  if (friends.some(f => f.uid === targetUid)) return toast("Already friends!");
  try {
    await setDoc(doc(db, "users", targetUid, "friendRequests", me.uid), {
      fromUid: me.uid,
      fromPublicUid: profile.publicUid || "",
      fromName: myName(),
      fromUsername: me.username,
      fromEmoji: myEmoji(),
      sentAt: Date.now()
    });
    toast("Friend request sent! âœ¨");
  } catch (err) {
    console.error(err);
    toast("Could not send request. Check your Firestore rules.", "bad");
  }
}

async function doAcceptFriend(senderUid) {
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, "users", me.uid, "friends", senderUid), { addedAt: Date.now() });
    batch.set(doc(db, "users", senderUid, "friends", me.uid), { addedAt: Date.now() });
    batch.delete(doc(db, "users", me.uid, "friendRequests", senderUid));
    await batch.commit();
    toast("Friend added! ðŸ¤");
  } catch (err) {
    console.error(err);
    toast("Could not accept request. Check your Firestore rules.", "bad");
  }
}

async function doDeclineFriend(senderUid) {
  try {
    await deleteDoc(doc(db, "users", me.uid, "friendRequests", senderUid));
    toast("Request declined.");
  } catch (err) {
    console.error(err);
    toast("Could not decline request.", "bad");
  }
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
  } catch (err) {
    console.error(err);
    toast("Could not remove friend.", "bad");
  }
}

async function doAddFriendToGroup(g, friendUid) {
  const f = friends.find(x => x.uid === friendUid);
  if (!f || g.members.includes(friendUid)) return;
  const fName = f.displayName || f.username || "Friend";
  const fEmoji = f.avatarEmoji || "";
  try {
    await updateDoc(doc(db, "groups", g.id), {
      members: arrayUnion(friendUid),
      ["memberNames." + friendUid]: fName,
      ["memberAvatars." + friendUid]: fEmoji
    });
    toast(`${fName} added to ${g.name}!`);
  } catch (err) {
    console.error(err);
    toast("Could not add friend. Publish the updated Firestore rules.", "bad");
  }
}

/* ================= actions ================= */
function openGroup(id) {
  if (unsubExp) unsubExp();
  if (unsubMessages) unsubMessages();

  currentGroupId = id;
  tab = "balances";
  expenses = [];
  messages = [];
  chatDraft = "";
  chatShown = -1;
  expSearch = "";
  expCat = "all";

  unsubExp = onSnapshot(
    collection(db, "groups", id, "expenses"),
    snap => {
      expenses = snap.docs.map(d => ({ id: d.id, ...d.data() }))
        .sort((a, b) => b.createdAt - a.createdAt);
      render();
    },
    err => {
      console.error(err);
      toast("Could not load expenses.", "bad");
    }
  );

  unsubMessages = onSnapshot(
    collection(db, "groups", id, "messages"),
    snap => {
      messages = snap.docs.map(d => ({ id: d.id, ...d.data() }))
        .sort((a, b) => a.createdAt - b.createdAt);
      render();
    },
    err => {
      console.error(err);
      toast("Could not load messages.", "bad");
    }
  );

  render();
}

function closeGroup() {
  if (unsubExp) unsubExp();
  if (unsubMessages) unsubMessages();
  unsubExp = null;
  unsubMessages = null;
  currentGroupId = null;
  expenses = [];
  messages = [];
  expSearch = "";
  expCat = "all";
  render();
}

async function doAuth(form, fail) {
  const username = form.elements.username.value.trim().toLowerCase();
  const pass = form.elements.password.value;
  if (!/^[a-z0-9_]{3,20}$/.test(username)) return fail("Username: 3 to 20 letters, numbers or underscores.");
  if (pass.length < 6) return fail("Password must be at least 6 characters.");
  try {
    if (authMode === "signup") await createUserWithEmailAndPassword(auth, toEmail(username), pass);
    else await signInWithEmailAndPassword(auth, toEmail(username), pass);
  } catch (err) {
    console.error(err);
    fail(authError(err.code));
  }
}

async function doCreate(form, fail) {
  const name = form.elements.name.value.trim();
  if (name.length < 2) return fail("Group name needs at least 2 letters.");
  const code = makeCode();
  try {
    await setDoc(doc(db, "groups", code), {
      name,
      members: [me.uid],
      memberNames: { [me.uid]: myName() },
      memberAvatars: { [me.uid]: myEmoji() },
      createdBy: me.uid,
      admins: [me.uid],
      createdAt: Date.now()
    });
    closeModal();
    openGroup(code);
    tab = "members";
    render();
    toast("Group created. Share the code or add friends.");
  } catch (err) {
    console.error(err);
    fail("Could not create the group. Check your Firestore rules.");
  }
}

async function doRenameGroup(form, fail) {
  const g = currentGroup();
  if (!g) return fail("Group not found.");
  if (!isAdmin(g)) return fail("Only the group owner or an admin can rename the group.");
  const name = form.elements.name.value.trim();
  if (name.length < 2) return fail("Group name needs at least 2 letters.");
  if (name === g.name) { closeModal(); return; }
  try {
    await updateDoc(doc(db, "groups", g.id), { name });
    closeModal();
    toast("Group renamed.");
  } catch (err) {
    console.error(err);
    fail("Could not rename the group. Check your Firestore rules.");
  }
}

async function doJoin(form, fail) {
  const code = form.elements.code.value.trim().toUpperCase();
  if (code.length !== 6) return fail("A group code has 6 characters.");
  if (groups.some(g => g.id === code)) { closeModal(); openGroup(code); return; }
  try {
    await updateDoc(doc(db, "groups", code), {
      members: arrayUnion(me.uid),
      ["memberNames." + me.uid]: myName(),
      ["memberAvatars." + me.uid]: myEmoji()
    });
    closeModal();
    openGroup(code);
    toast("You joined the group.");
  } catch (err) {
    console.error(err);
    fail("That code did not work. Check it and try again.");
  }
}

async function doAddPersonal(form, fail) {
  const desc = form.elements.desc.value.trim();
  const paise = Math.round(parseFloat(form.elements.amount.value) * 100);
  const category = form.elements.category.value;
  const date = form.elements.date.value;
  if (!desc) return fail("Write what the expense was for.");
  if (!(paise > 0)) return fail("Enter an amount above â‚¹0.");
  if (paise > 1e9) return fail("That amount is too large.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return fail("Pick a date.");
  try {
    await addDoc(collection(db, "users", me.uid, "personal"), { desc, paise, category, date, createdAt: Date.now() });
    month = date.slice(0, 7);
    closeModal();
    toast("Expense saved.");
    render();
  } catch (err) {
    console.error(err);
    fail("Could not save. Check your internet and Firestore rules.");
  }
}

async function doSaveBudget(form, fail) {
  const raw = form.elements.budget.value.trim();
  const num = raw === "" ? 0 : parseFloat(raw);
  if (isNaN(num) || num < 0) return fail("Enter a valid amount (0 or more).");
  if (num > 1e7) return fail("That budget amount is too large.");
  const monthlyBudget = Math.round(num * 100);
  try {
    await setDoc(doc(db, "users", me.uid), { monthlyBudget }, { merge: true });
    profile.monthlyBudget = monthlyBudget;
    closeModal();
    toast(monthlyBudget > 0 ? "Monthly budget updated." : "Monthly budget cleared.");
    render();
  } catch (err) {
    console.error(err);
    fail("Could not save budget. Check your Firestore rules.");
  }
}

async function doSaveProfile(form, fail) {
  const displayName = form.elements.displayName.value.trim();
  const avatarEmoji = form.elements.avatarEmoji.value || "";
  const bio = form.elements.bio ? form.elements.bio.value.trim() : "";
  const upiId = form.elements.upiId ? form.elements.upiId.value.trim() : "";
  if (displayName.length < 2) return fail("Display name needs at least 2 characters.");
  try {
    await setDoc(doc(db, "users", me.uid), {
      displayName,
      avatarEmoji,
      bio,
      upiId,
      paymentQr: pendingQrData || "",
      username: me.username
    }, { merge: true });
    profile.displayName = displayName;
    profile.avatarEmoji = avatarEmoji;
    profile.bio = bio;
    profile.upiId = upiId;
    profile.paymentQr = pendingQrData || "";
    await Promise.allSettled(
      groups.map(g => updateDoc(doc(db, "groups", g.id), {
        ["memberNames." + me.uid]: displayName,
        ["memberAvatars." + me.uid]: avatarEmoji
      }))
    );
    closeModal();
    toast("Profile & Payment QR updated.");
    render();
  } catch (err) {
    console.error(err);
    fail("Could not update profile. Check your Firestore rules.");
  }
}

async function doChangePassword(form, fail) {
  const cur = form.elements.currentPassword.value;
  const next = form.elements.newPassword.value;
  const conf = form.elements.confirmPassword.value;
  if (!cur) return fail("Enter your current password.");
  if (next.length < 6) return fail("New password must be at least 6 characters.");
  if (next !== conf) return fail("New passwords do not match.");
  if (next === cur) return fail("New password must be different from the current one.");
  try {
    const cred = EmailAuthProvider.credential(auth.currentUser.email, cur);
    await reauthenticateWithCredential(auth.currentUser, cred);
    await updatePassword(auth.currentUser, next);
    closeModal();
    toast("Password updated.");
  } catch (err) {
    console.error(err);
    fail(authError(err.code));
  }
}

async function doAddExpense(form, fail) {
  const editId = form.elements.editId ? form.elements.editId.value.trim() : "";
  const desc = form.elements.desc.value.trim();
  const amount = parseFloat(form.elements.amount.value);
  const paise = Math.round(amount * 100);
  const payer = form.elements.payer.value;
  const category = form.elements.category ? form.elements.category.value : "other";
  const splitType = form.elements.splitType.value || "equal";

  if (!desc) return fail("Write what the expense was for.");
  if (!(paise > 0)) return fail("Enter an amount above â‚¹0.");
  if (paise > 1e9) return fail("That amount is too large.");

  let participants = [];
  let shares = null;
  if (splitType === "equal") {
    participants = [...form.querySelectorAll("#split-equal input[type=checkbox]:checked")].map(c => c.value);
    if (!participants.length) return fail("Pick at least one person to split with.");
  }
  else if (splitType === "exact") {
    const inputs = [...form.querySelectorAll("#split-exact input[data-uid]")];
    shares = {};
    let sum = 0;
    for (const inp of inputs) {
      const val = inp.value.trim() === "" ? 0 : parseFloat(inp.value);
      if (isNaN(val) || val < 0) return fail("Enter valid amounts (0 or more).");
      const p = Math.round(val * 100);
      sum += p;
      if (p > 0) {
        shares[inp.dataset.uid] = p;
        participants.push(inp.dataset.uid);
      }
    }
    if (!participants.length) return fail("Enter an amount for at least one person.");
    if (sum !== paise) {
      return fail(sum < paise
        ? `Total is short by ${money(paise - sum)}.`
        : `Total exceeds bill by ${money(sum - paise)}.`);
    }
  } else if (splitType === "percent") {
    const inputs = [...form.querySelectorAll("#split-percent input[data-uid]")];
    const entries = [];
    let totalPct = 0;
    for (const inp of inputs) {
      const pct = inp.value.trim() === "" ? 0 : parseFloat(inp.value);
      if (isNaN(pct) || pct < 0) return fail("Enter valid percentages (0 or more).");
      totalPct += pct;
      if (pct > 0) entries.push({ uid: inp.dataset.uid, pct });
    }
    if (!entries.length) return fail("Enter a percentage for at least one person.");
    if (Math.abs(totalPct - 100) > 0.01) {
      return fail(`Percentages must add up to 100% (currently ${Number(totalPct.toFixed(2))}%).`);
    }
    shares = pctToShares(paise, entries);
    participants = Object.keys(shares);
  }

  try {
    const payload = {
      desc,
      paise,
      payer,
      category,
      participants,
      splitType,
      shares: shares || null,
      receiptUrl: pendingReceiptData || ""
    };

    if (editId) {
      payload.editedAt = Date.now();
      await updateDoc(doc(db, "groups", currentGroupId, "expenses", editId), payload);
      closeModal();
      toast("Expense updated.");
    } else {
      payload.createdBy = me.uid;
      payload.createdAt = Date.now();
      await addDoc(collection(db, "groups", currentGroupId, "expenses"), payload);
      closeModal();
      toast("Expense added.");
    }
  } catch (err) {
    console.error(err);
    fail("Could not save. Publish the updated Firestore rules and try again.");
  }
}

async function doSendMessage(form) {
  const text = form.elements.text.value.trim();
  if (!text) return;
  if (text.length > 1000) return toast("Message is too long.", "bad");
  if (!currentGroupId) return;

  chatDraft = "";
  form.reset();
  try {
    await addDoc(collection(db, "groups", currentGroupId, "messages"), {
      senderId: me.uid,
      senderName: myName(),
      text,
      createdAt: Date.now()
    });
  } catch (err) {
    console.error(err);
    chatDraft = text;
    toast("Could not send the message.", "bad");
    render();
  }
}

async function doSettleUp(g, from, to, paise) {
  const fromName = from === me.uid ? "You" : nameOf(g, from);
  const toName = to === me.uid ? "you" : nameOf(g, to);
  if (!confirm(`Mark ${money(paise)} paid by ${fromName} to ${toName}?`)) return;
  try {
    await addDoc(collection(db, "groups", g.id, "expenses"), {
      desc: `Settlement: ${nameOf(g, from)} â†’ ${nameOf(g, to)}`,
      paise,
      payer: from,
      participants: [to],
      shares: { [to]: paise },
      splitType: "exact",
      category: "settlement",
      isSettlement: true,
      createdBy: me.uid,
      createdAt: Date.now()
    });
    toast("Marked as paid! âœ¨");
  } catch (err) {
    console.error(err);
    toast("Could not settle up. Check your Firestore rules.", "bad");
  }
}

async function doRemoveMember(g, uid) {
  const bal = calcBalances(g)[uid] || 0;
  const label = nameOf(g, uid);
  const msg = bal !== 0
    ? `${label} still has an unsettled balance (${money(bal)}). Remove them anyway?`
    : `Remove ${label} from "${g.name}"?`;
  if (!confirm(msg)) return;
  try {
    const patch = { members: arrayRemove(uid) };
    if (g.admins && g.admins.includes(uid)) patch.admins = arrayRemove(uid);
    await updateDoc(doc(db, "groups", g.id), patch);
    toast(`${label} removed.`);
  } catch (err) {
    console.error(err);
    toast("Could not remove member. Check your Firestore rules.", "bad");
  }
}

async function doLeaveGroup(g) {
  const mine = calcBalances(g)[me.uid] || 0;
  const msg = mine !== 0
    ? `You still have an unsettled balance (${money(mine)}). Leave "${g.name}" anyway?`
    : `Leave "${g.name}"? You will need the invite code to rejoin.`;
  if (!confirm(msg)) return;
  try {
    const patch = { members: arrayRemove(me.uid) };
    if (g.admins && g.admins.includes(me.uid)) patch.admins = arrayRemove(me.uid);
    await updateDoc(doc(db, "groups", g.id), patch);
    closeGroup();
    toast("You left the group.");
  } catch (err) {
    console.error(err);
    toast("Could not leave group. Check your Firestore rules.", "bad");
  }
}

async function doDeleteGroup(g) {
  if (!confirm(`Delete "${g.name}" permanently? All expenses and chat messages in this group will be removed.`)) return;
  try {
    await Promise.allSettled([
      ...expenses.map(e => deleteDoc(doc(db, "groups", g.id, "expenses", e.id))),
      ...messages.map(m => deleteDoc(doc(db, "groups", g.id, "messages", m.id)))
    ]);
    await deleteDoc(doc(db, "groups", g.id));
    closeGroup();
    toast("Group deleted.");
  } catch (err) {
    console.error(err);
    toast("Could not delete group. Check your Firestore rules.", "bad");
  }
}

/* ================= events ================= */
document.addEventListener("submit", async e => {
  e.preventDefault();
  const form = e.target;
  const btn = form.querySelector("button[type=submit]");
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
    else if (form.id === "profileForm") await doSaveProfile(form, fail);
    else if (form.id === "passwordForm") await doChangePassword(form, fail);
    else if (form.id === "uidSearchForm") await doSearchUid(form);
  } finally {
    if (btn) btn.disabled = false;
  }
});

document.addEventListener("change", async e => {
  if (e.target.id === "receiptFileInput") {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    try {
      pendingReceiptData = await compressImageFile(file, 900, 0.72);
      const wrap = $("receiptPreviewWrap");
      if (wrap) wrap.innerHTML = `<img src="${pendingReceiptData}" class="receipt-thumb" alt="Receipt">`;
      toast("Receipt attached.");
    } catch (err) {
      toast(err.message || "Could not load image.", "bad");
    }
    e.target.value = "";
  } else if (e.target.id === "qrFileInput") {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    try {
      pendingQrData = await compressImageFile(file, 650, 0.8);
      const wrap = $("qrPreviewWrap");
      if (wrap) wrap.innerHTML = `<img src="${pendingQrData}" class="qr-thumb" alt="Payment QR">`;
      toast("QR ready â€” click Save profile.");
    } catch (err) {
      toast(err.message || "Could not load QR.", "bad");
    }
    e.target.value = "";
  }
});

document.addEventListener("input", e => {
  if (e.target.closest && e.target.closest("#expForm")) updatePreview();
  if (e.target.matches && e.target.matches('#messageForm input[name="text"]')) chatDraft = e.target.value;
  if (e.target.id === "uidSearchInput") friendSearchQuery = e.target.value;
  if (e.target.id === "expSearchInput") {
    expSearch = e.target.value;
    const g = currentGroup();
    const wrap = $("expListWrap");
    if (g && wrap) wrap.innerHTML = expenseItemsHtml(g);
  }
  if (e.target.id === "dn") {
    const f = $("profileForm");
    if (f) {
      const nm = e.target.value.trim() || me.username;
      const em = f.elements.avatarEmoji.value || "";
      const avWrap = $("profPreviewAvatar");
      const nmEl = $("profPreviewName");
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
    case "authMode": authMode = el.dataset.mode; render(); break;
    case "logout": await signOut(auth); break;
    case "openCreate": openCreate(); break;
    case "openJoin": openJoin(); break;
    case "openRename": openRename(); break;
    case "openBudget": openBudget(); break;
    case "openProfile": openProfile("profile"); break;
    case "pickReceipt": {
      const inp = $("receiptFileInput");
      if (inp) inp.click();
      break;
    }
    case "removeReceipt": {
      pendingReceiptData = "";
      const wrap = $("receiptPreviewWrap");
      if (wrap) wrap.innerHTML = `<small class="note" style="margin:0;">Attach a bill or receipt photo.</small>`;
      break;
    }
    case "pickQr": {
      const inp = $("qrFileInput");
      if (inp) inp.click();
      break;
    }
    case "removeQr": {
      pendingQrData = "";
      const wrap = $("qrPreviewWrap");
      if (wrap) wrap.innerHTML = `<small class="note" style="margin:0;">No QR uploaded yet.</small>`;
      break;
    }
    case "viewReceipt":
      openReceiptModal(el.dataset.id);
      break;
    case "editExp": {
      const target = expenses.find(x => x.id === el.dataset.id);
      if (target) openAdd(target);
      break;
    }
    case "openPayHub":
      if (g) await openPaymentHub(g, el.dataset.to || null, Number(el.dataset.paise || 0));
      break;
    case "payUpi":
      if (el.dataset.upi) {
        payViaUpi(el.dataset.upi, el.dataset.name || "Friend", Number(el.dataset.paise || 0));
      }
      break;
    case "payOtherUpi":   // the link itself opens the phone's own app picker; we only watch whether anything opened
      copyUpiId(el.dataset.upi);
      watchUpiOpen(el.dataset.upi, Number(el.dataset.paise || 0), el.dataset.link || el.getAttribute("href"));
      break;
    case "showUpiQr":
      showUpiQr(el.dataset.upi, Number(el.dataset.paise || 0), el.dataset.link);
      break;
    case "copyUpi":
      if (el.dataset.upi) {
        try { await navigator.clipboard.writeText(el.dataset.upi); toast("UPI ID copied!"); }
        catch { toast(el.dataset.upi); }
      }
      break;
    case "addFriendToGroup":
      if (g) await doAddFriendToGroup(g, el.dataset.uid);
      break;
    case "profileTab": {
      const isProf = el.dataset.tab !== "password";
      document.querySelectorAll('[data-act="profileTab"]').forEach(b => b.classList.toggle("on", b.dataset.tab === el.dataset.tab));
      const p1 = $("prof-pane-profile"), p2 = $("prof-pane-password");
      if (p1) p1.classList.toggle("hidden", !isProf);
      if (p2) p2.classList.toggle("hidden", isProf);
      break;
    }
    case "pickEmoji": {
      const f = $("profileForm");
      if (!f) break;
      const em = el.dataset.emoji || "";
      f.elements.avatarEmoji.value = em;
      f.querySelectorAll(".emoji-opt").forEach(b => b.classList.toggle("on", (b.dataset.emoji || "") === em));
      const nm = f.elements.displayName.value.trim() || me.username;
      const avWrap = $("profPreviewAvatar");
      if (avWrap) avWrap.innerHTML = avatar(nm, "", em);
      break;
    }
    case "closeModal": closeModal(); break;
    case "openGroup": openGroup(el.dataset.id); break;
    case "back": closeGroup(); break;
    case "tab": tab = el.dataset.tab; if (tab === "chat") chatShown = -1; render(); break;
    case "openAdd": openAdd(null); break;
    case "homeTab": homeTab = el.dataset.tab; render(); break;
    case "monthPrev": month = shiftMonth(month, -1); render(); break;
    case "monthNext": if (month < thisMonth()) { month = shiftMonth(month, 1); render(); } break;
    case "openAddPersonal": openAddPersonal(); break;
    case "copyMyUid":
      if (profile.publicUid) {
        try { await navigator.clipboard.writeText(profile.publicUid); toast("UID copied!"); }
        catch { toast("Your UID is " + profile.publicUid); }
      }
      break;
    case "shareUidWA":
      if (profile.publicUid) {
        const text = `Add me as a friend on Erbium!\nMy UID: ${profile.publicUid}\n${location.origin}${location.pathname}`;
        window.open("https://wa.me/?text=" + encodeURIComponent(text), "_blank");
      }
      break;
    case "viewUserProfile":
      await openUserProfile(el.dataset.uid);
      break;
    case "sendFriendReq":
      await doSendFriendRequest(el.dataset.uid);
      break;
    case "sendFriendReqModal":
      await doSendFriendRequest(el.dataset.uid);
      closeModal();
      break;
    case "acceptFriend":
      await doAcceptFriend(el.dataset.uid);
      break;
    case "acceptFriendModal":
      await doAcceptFriend(el.dataset.uid);
      closeModal();
      break;
    case "declineFriend":
      await doDeclineFriend(el.dataset.uid);
      break;
    case "declineFriendModal":
      await doDeclineFriend(el.dataset.uid);
      closeModal();
      break;
    case "removeFriend":
      await doRemoveFriend(el.dataset.uid);
      break;
    case "removeFriendModal":
      await doRemoveFriend(el.dataset.uid);
      closeModal();
      break;
    case "expCat":
      expCat = el.dataset.cat;
      render();
      break;
    case "clearSearch":
      expSearch = "";
      render();
      break;
    case "settleUp":
      if (g) await doSettleUp(g, el.dataset.from, el.dataset.to, Number(el.dataset.paise));
      break;
    case "removeMember":
      if (g) await doRemoveMember(g, el.dataset.uid);
      break;
    case "leaveGroup":
      if (g) await doLeaveGroup(g);
      break;
    case "deleteGroup":
      if (g) await doDeleteGroup(g);
      break;
    case "delPersonal":
      if (confirm("Delete this expense?")) {
        try { await deleteDoc(doc(db, "users", me.uid, "personal", el.dataset.id)); toast("Expense deleted."); }
        catch (err) { console.error(err); toast("Could not delete the expense.", "bad"); }
      }
      break;
    case "splitMode": {
      const f = $("expForm");
      if (!f) break;
      const mode = el.dataset.mode;
      f.elements.splitType.value = mode;
      f.querySelectorAll('[data-act="splitMode"]').forEach(b => b.classList.toggle("on", b.dataset.mode === mode));
      ["equal", "exact", "percent"].forEach(m => {
        const pane = $("split-" + m);
        if (pane) pane.classList.toggle("hidden", m !== mode);
      });
      const errEl = f.querySelector(".err");
      if (errEl) errEl.textContent = "";
      updatePreview();
      break;
    }
    case "fillSplit": {
      const f = $("expForm");
      if (!f) break;
      const mode = f.elements.splitType.value;
      const inputs = [...f.querySelectorAll(`#split-${mode} input[data-uid]`)];
      if (!inputs.length) break;
      if (mode === "exact") {
        const paise = Math.round(parseFloat(f.elements.amount.value || 0) * 100);
        if (!(paise > 0)) { toast("Enter total amount first.", "bad"); break; }
        const share = Math.floor(paise / inputs.length);
        let rem = paise - share * inputs.length;
        inputs.forEach(inp => {
          const p = share + (rem-- > 0 ? 1 : 0);
          inp.value = (p / 100).toFixed(2);
        });
      } else if (mode === "percent") {
        const base = Math.floor(10000 / inputs.length);
        let rem = 10000 - base * inputs.length;
        inputs.forEach(inp => {
          const bp = base + (rem-- > 0 ? 1 : 0);
          inp.value = Number((bp / 100).toFixed(2));
        });
      }
      updatePreview();
      break;
    }
    case "toggleAll": {
      const boxes = [...document.querySelectorAll("#split-equal input[type=checkbox]")];
      const all = boxes.every(b => b.checked);
      boxes.forEach(b => { b.checked = !all; });
      el.textContent = all ? "Select all" : "Clear all";
      updatePreview();
      break;
    }
    case "delExp":
      if (confirm("Delete this entry?")) {
        try { await deleteDoc(doc(db, "groups", currentGroupId, "expenses", el.dataset.id)); toast("Entry deleted."); }
        catch (err) { console.error(err); toast("Could not delete the entry.", "bad"); }
      }
      break;
    case "delMsg":
      if (confirm("Delete this message?")) {
        try { await deleteDoc(doc(db, "groups", currentGroupId, "messages", el.dataset.id)); toast("Message deleted."); }
        catch (err) { console.error(err); toast("Could not delete the message.", "bad"); }
      }
      break;
    case "toggleAdmin": {
      const uid = el.dataset.uid;
      if (!g || !isAdmin(g) || uid === g.createdBy) break;
      const wasAdmin = isAdmin(g, uid);
      const next = wasAdmin ? adminsOf(g).filter(x => x !== uid) : [...new Set([...adminsOf(g), uid])];
      try {
        await updateDoc(doc(db, "groups", g.id), { admins: next });
        toast(wasAdmin ? "Admin removed." : "New admin added.");
      } catch (err) { console.error(err); toast("Could not change admin.", "bad"); }
      break;
    }
    case "copyCode":
      try { await navigator.clipboard.writeText(g.id); toast("Code copied."); }
      catch { toast("Your code is " + g.id); }
      break;
    case "shareWA": {
      const text = `Join my group "${g.name}" on Erbium.\nGroup code: ${g.id}\n${location.origin}${location.pathname}`;
      window.open("https://wa.me/?text=" + encodeURIComponent(text), "_blank");
      break;
    }
  }
});

/* ================= start ================= */
if (configMissing || !auth || !db) {
  $app.innerHTML = `
    <div class="brand"><div class="logo">Er</div><h1>One step left</h1></div>
    <div class="panel">
      <p>Open <b>firebase-config.js</b> and paste your Firebase settings into it, then reload this page.</p>
    </div>`;
} else {
  onAuthStateChanged(auth, user => {
    if (unsubProfile) unsubProfile();
    if (unsubGroups) unsubGroups();
    if (unsubExp) unsubExp();
    if (unsubMessages) unsubMessages();
    if (unsubPersonal) unsubPersonal();
    if (unsubFriends) unsubFriends();
    if (unsubFriendReqs) unsubFriendReqs();
    unsubProfile = unsubGroups = unsubExp = unsubMessages = unsubPersonal = unsubFriends = unsubFriendReqs = null;

    profile = { displayName: "", avatarEmoji: "", monthlyBudget: 0, publicUid: "", bio: "", upiId: "", paymentQr: "" };
    messages = [];
    chatDraft = "";
    personal = [];
    friends = [];
    friendRequests = [];
    friendSearchQuery = "";
    friendSearchResult = null;
    friendSearchError = "";
    ensuringUid = false;
    homeTab = "dashboard";
    month = thisMonth();
    groups = [];
    expenses = [];
    currentGroupId = null;
    expSearch = "";
    expCat = "all";
    closeModal();
    me = user ? { uid: user.uid, username: user.email.split("@")[0] } : null;
    ready = true;

    if (me) {
      unsubProfile = onSnapshot(
        doc(db, "users", me.uid),
        async snap => {
          const d = snap.exists() ? snap.data() : {};
          profile = {
            displayName: d.displayName || "",
            avatarEmoji: d.avatarEmoji || "",
            monthlyBudget: d.monthlyBudget || 0,
            publicUid: d.publicUid || "",
            bio: d.bio || "",
            upiId: d.upiId || "",
            paymentQr: d.paymentQr || ""
          };
          if ((!d.publicUid || !d.username) && !ensuringUid) {
            ensuringUid = true;
            try {
              const nextUid = d.publicUid || makePublicUid();
              await setDoc(doc(db, "users", me.uid), {
                publicUid: nextUid,
                username: me.username,
                displayName: d.displayName || me.username
              }, { merge: true });
            } catch (err) {
              console.error("Could not assign public UID:", err);
            }
          }
          render();
        },
        err => console.error("Profile listener error:", err)
      );

      unsubGroups = onSnapshot(
        query(collection(db, "groups"), where("members", "array-contains", me.uid)),
        snap => {
          groups = snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => b.createdAt - a.createdAt);
          if (currentGroupId && !groups.some(g => g.id === currentGroupId)) closeGroup();
          else render();
        },
        err => { console.error(err); toast("Could not load your groups. Check your Firestore rules.", "bad"); }
      );

      unsubPersonal = onSnapshot(
        collection(db, "users", me.uid, "personal"),
        snap => {
          personal = snap.docs.map(d => ({ id: d.id, ...d.data() }));
          render();
        },
        err => { console.error(err); toast("Could not load personal expenses. Check your Firestore rules.", "bad"); }
      );

      unsubFriendReqs = onSnapshot(
        collection(db, "users", me.uid, "friendRequests"),
        snap => {
          friendRequests = snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (b.sentAt || 0) - (a.sentAt || 0));
          render();
        },
        err => console.error("Friend requests listener error:", err)
      );

      unsubFriends = onSnapshot(
        collection(db, "users", me.uid, "friends"),
        async snap => {
          const list = await Promise.all(
            snap.docs.map(async fDoc => {
              try {
                const uSnap = await getDoc(doc(db, "users", fDoc.id));
                return uSnap.exists() ? { uid: fDoc.id, ...uSnap.data() } : { uid: fDoc.id, displayName: "User", username: "user" };
              } catch {
                return { uid: fDoc.id, displayName: "User", username: "user" };
              }
            })
          );
          friends = list.sort((a, b) => (a.displayName || a.username || "").localeCompare(b.displayName || b.username || ""));
          render();
        },
        err => console.error("Friends listener error:", err)
      );
    }
    render();
  });
                                                             }
