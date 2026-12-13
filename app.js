import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  getFirestore, doc, setDoc, updateDoc, deleteDoc, addDoc, collection, query, where, onSnapshot, arrayUnion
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
const money = p => "₹" + (Math.abs(p) / 100).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const toEmail = username => username + "@billsplitter.app";
const COLORS = ["#14213d", "#0b8a5f", "#cf3f2e", "#6a4c93", "#1982c4", "#b36b00", "#8a5a44", "#2a9d8f"];
const colorFor = s => COLORS[[...s].reduce((a, c) => a + c.charCodeAt(0), 0) % COLORS.length];
const avatar = (name, cls = "") => `<span class="avatar ${cls}" style="background:${colorFor(name)}">${esc(name.slice(0, 2).toUpperCase())}</span>`;
const nameOf = (g, uid) => (g.memberNames && g.memberNames[uid]) || "Someone";
const adminsOf = g => g.admins || [g.createdBy];
const isAdmin = (g, uid = me.uid) => adminsOf(g).includes(uid);
const empty = (icon, title, text) => `<div class="empty"><div class="big">${icon}</div><b>${title}</b>${text}</div>`;

// personal expense categories: [key, icon, label, colour]
const CATS = [
  ["food", "🍽️", "Food", "#f5a524"],
  ["travel", "🚌", "Travel", "#1982c4"],
  ["shopping", "🛍️", "Shopping", "#6a4c93"],
  ["bills", "💡", "Bills", "#14213d"],
  ["fun", "🎬", "Fun", "#cf3f2e"],
  ["health", "💊", "Health", "#0b8a5f"],
  ["other", "📦", "Other", "#667085"]
];
const catOf = k => CATS.find(c => c[0] === k) || CATS[CATS.length - 1];
const todayStr = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
const thisMonth = () => todayStr().slice(0, 7);
const monthLabel = m => new Date(m + "-01T00:00:00").toLocaleDateString("en-IN", { month: "long", year: "numeric" });
const shiftMonth = (m, n) => {
  const [y, mo] = m.split("-").map(Number);
  const d = new Date(y, mo - 1 + n, 1);
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0");
};

function makeCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return [...crypto.getRandomValues(new Uint8Array(6))].map(b => chars[b % chars.length]).join("");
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
    "auth/wrong-password": "Wrong username or password.",
    "auth/user-not-found": "Wrong username or password.",
    "auth/weak-password": "Password must be at least 6 characters.",
    "auth/too-many-requests": "Too many attempts. Wait a minute and try again.",
    "auth/network-request-failed": "No internet connection.",
    "auth/operation-not-allowed": "Turn on Email/Password sign-in in the Firebase console (Authentication)."
  })[code] || "Something went wrong. Try again.";
}

/* ================= state ================= */
let ready = false;
let me = null;               // { uid, username }
let groups = [];             // groups I belong to
let expenses = [];           // expenses of the open group
let currentGroupId = null;
let authMode = "login";
let tab = "balances";
let unsubGroups = null;
let unsubExp = null;
let unsubPersonal = null;
let unsubMessages = null;
let messages = [];
let personal = [];           // my private expenses
let chatDraft = "";          // message typed but not sent yet
let chatShown = -1;          // number of messages on screen at the last scroll
let homeTab = "dashboard";   // "dashboard", "groups", or "personal"
let month = thisMonth();     // month shown in Personal, "YYYY-MM"

/* ================= MONEY MATH (amounts are whole paise) ================= */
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
  return bal; // positive = gets back, negative = owes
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
/* END MONEY MATH */

/* ================= screens ================= */
const $app = $("app");
const currentGroup = () => groups.find(g => g.id === currentGroupId);

function render() {
  if (!ready) return;
  const ae = document.activeElement;
  const typing = !!(ae && ae.closest && ae.closest("#messageForm"));
  const oldScroll = $("chatScroll");
  const oldTop = oldScroll ? oldScroll.scrollTop : null;
  if (!me) renderAuth();
  else {
    const g = currentGroup();
    if (currentGroupId && g) renderGroup(g);
    else renderHome();
  }
  const input = document.querySelector('#messageForm input[name="text"]');
  if (input) {
    input.value = chatDraft;
    if (typing) { input.focus(); input.setSelectionRange(input.value.length, input.value.length); }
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
        <span class="stack">${g.members.slice(0, 3).map(u => avatar(nameOf(g, u), "sm")).join("")}</span>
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
      <button class="link-btn" data-act="monthPrev" aria-label="Previous month">‹</button>
      <b>${monthLabel(month)}</b>
      <button class="link-btn" data-act="monthNext" aria-label="Next month" ${month >= thisMonth() ? "disabled" : ""}>›</button>
    </div>
    <section class="ticket">
      <small>You spent</small>
      <strong>${money(total)}</strong>
      <div class="dash">Private. Only you can see these. ${list.length} ${list.length === 1 ? "entry" : "entries"} this month.</div>
    </section>
    ${total ? `<h3 class="sub">By category</h3><div class="panel cats">${catRows}</div>` : ""}
    <h3 class="sub">Your expenses</h3>
    <div class="list">${rows || empty("👛", "Nothing logged this month", "Tap Add expense to record what you spend.")}</div>
    <button class="fab" data-act="openAddPersonal">＋ Add expense</button>`;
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

    <h2 class="section">Your overview</h2>

    <div class="actions">
      <div class="panel">
        <small>Total groups</small>
        <h2>${groups.length}</h2>
      </div>
      <div class="panel">
        <small>Personal expenses</small>
        <h2>${monthlyExpenses.length}</h2>
      </div>
    </div>

    <h2 class="section">Quick actions</h2>

    <div class="actions">
      <button class="btn primary" data-act="openCreate">＋ Create group</button>
      <button class="btn ghost" data-act="openJoin">Join group</button>
      <button class="btn ghost" style="grid-column: 1 / -1;" data-act="openAddPersonal">＋ Add personal expense</button>
    </div>

    <h2 class="section">Recent groups</h2>

    <div class="list">
      ${groups.length
        ? groups.slice(0, 3).map(groupRow).join("")
        : empty("👥", "No groups yet", "Create a group or join one with an invite code.")}
    </div>

    <button class="btn ghost" style="margin-top:12px;" data-act="homeTab" data-tab="groups">
      View all groups →
    </button>`;
}

function renderHome() {
  $app.innerHTML = `
    <header class="top">
      <div class="who">
        ${avatar(me.username)}
        <div>
          <small>Welcome back</small>
          <b>${esc(me.username)}</b>
        </div>
      </div>
      <button class="link-btn" data-act="logout">Log out</button>
    </header>

    <nav class="tabs">
      <button class="${homeTab === "dashboard" ? "on" : ""}" data-act="homeTab" data-tab="dashboard">Home</button>
      <button class="${homeTab === "groups" ? "on" : ""}" data-act="homeTab" data-tab="groups">Groups</button>
      <button class="${homeTab === "personal" ? "on" : ""}" data-act="homeTab" data-tab="personal">Personal</button>
    </nav>

    ${homeTab === "dashboard"
      ? dashboardView()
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
    return `
      <div class="item ${iPay ? "pay" : iGet ? "recv" : ""}">
        <span class="l">${avatar(nameOf(g, s.from), "sm")}<span class="txt"><b>${esc(from)} ${iPay ? "pay" : "pays"} ${esc(to)}</b></span></span>
        <span class="amt">${money(s.paise)}</span>
      </div>`;
  }).join("");
  const memberRows = Object.entries(bal).sort((a, b) => b[1] - a[1]).map(([u, v]) => `
      <div class="item">
        <span class="l">${avatar(nameOf(g, u), "sm")}<span class="txt"><b>${esc(nameOf(g, u))}${u === me.uid ? " (you)" : ""}</b></span></span>
        ${amtHtml(v)}
      </div>`).join("");
  return `
    <h3 class="sub">Who pays whom</h3>
    <div class="list">${setRows || empty("✅", "All settled up", expenses.length ? "Nobody owes anyone." : "Add the first expense to start splitting.")}</div>
    <h3 class="sub">Everyone's balance</h3>
    <div class="list">${memberRows}</div>`;
}

function expensesTab(g) {
  if (!expenses.length) {
    return `<div class="list">${empty("🧾", "No expenses yet", "Tap Add expense to record the first one.")}</div>`;
  }
  return `<div class="list">${expenses.map(e => {
    const date = new Date(e.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
    const n = e.participants.length;
    const splitLabel =
      e.splitType === "percent" ? `by % (${n} ${n === 1 ? "person" : "people"})` :
      e.splitType === "exact" ? `custom split (${n} ${n === 1 ? "person" : "people"})` :
      `split ${n} ${n === 1 ? "way" : "ways"}`;
    return `
      <div class="item">
        <span class="txt"><b>${esc(e.desc)}</b><small>${esc(nameOf(g, e.payer))} paid, ${splitLabel}</small><small>${date}</small></span>
        <span class="right"><span class="amt">${money(e.paise)}</span>
          ${(e.createdBy === me.uid || isAdmin(g)) ? `<br><button class="mini" data-act="delExp" data-id="${esc(e.id)}">Delete</button>` : ""}
        </span>
      </div>`;
  }).join("")}</div>`;
}

function membersTab(g) {
  const amAdmin = isAdmin(g);
  const rows = g.members.map(u => {
    const owner = u === g.createdBy, admin = isAdmin(g, u);
    const badge = owner ? `<span class="badge">Owner</span>` : admin ? `<span class="badge">Admin</span>` : "";
    const btn = amAdmin && !owner && u !== me.uid
      ? `<button class="mini neutral" data-act="toggleAdmin" data-uid="${esc(u)}">${admin ? "Remove admin" : "Make admin"}</button>` : "";
    return `
      <div class="item">
        <span class="l">${avatar(nameOf(g, u))}<span class="txt"><b>${esc(nameOf(g, u))}${u === me.uid ? " (you)" : ""}${badge}</b></span></span>
        ${btn}
      </div>`;
  }).join("");
  return `
    <div class="invite">
      <small>Group code. Only people who have it can join.</small>
      <div class="code">${esc(g.id)}</div>
      <div class="row-btns">
        <button class="btn ghost" data-act="copyCode">Copy code</button>
        <button class="btn wa" data-act="shareWA">Send on WhatsApp</button>
      </div>
    </div>
    <p class="note" style="margin:0 0 12px">${amAdmin
      ? "You are an admin of this group. You can delete anyone's expenses and messages, and make other members admins."
      : "Admins can delete any expense or message in this group. You can delete the ones you added."}</p>
    <div class="list">${rows}</div>`;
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
      <div id="chatScroll" style="max-height:360px;overflow-y:auto;display:flex;flex-direction:column;gap:8px;">
        ${rows || empty("💬", "No messages yet", "Start the conversation!")}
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
      <button class="link-btn" data-act="back">‹ Groups</button>
      <div class="title">
        <b>${esc(g.name)}</b>
        <small>${g.members.length} ${g.members.length === 1 ? "member" : "members"}</small>
      </div>
      <span class="spacer"></span>
    </header>

    <section class="ticket ${mine > 0 ? "pos" : mine < 0 ? "neg" : ""}">
      <small>${mine > 0 ? "You are owed" : mine < 0 ? "You owe" : "You are all settled up"}</small>
      <strong>${money(mine)}</strong>
      <div class="dash">${expenses.length} ${expenses.length === 1 ? "expense" : "expenses"} in this group</div>
    </section>

    <nav class="tabs">
      ${tabs.map(([k, label]) =>
        `<button class="${tab === k ? "on" : ""}" data-act="tab" data-tab="${k}">
          ${label}${k === "expenses" && expenses.length ? `<i>${expenses.length}</i>` : ""}
        </button>`
      ).join("")}
    </nav>

    ${body}
    ${tab === "chat" || tab === "members" ? "" : `<button class="fab" data-act="openAdd">＋ Add expense</button>`}`;
}

/* ================= modals ================= */
function openModal(html) {
  const m = $("modal");
  m.innerHTML = `<div class="sheet">${html}</div>`;
  m.classList.remove("hidden");
  setTimeout(() => { const f = m.querySelector("input:not([type=hidden])"); if (f) f.focus(); }, 60);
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

function openAdd() {
  const g = currentGroup();
  if (!g) return;
  const exactRows = g.members.map(u => `
    <div class="split-row">
      <span class="l">${avatar(nameOf(g, u), "sm")}<span>${esc(nameOf(g, u))}${u === me.uid ? " (you)" : ""}</span></span>
      <span class="split-inp">
        <span class="unit">₹</span>
        <input type="number" inputmode="decimal" min="0" step="0.01" placeholder="0.00" data-uid="${esc(u)}">
      </span>
    </div>`).join("");

  const pctRows = g.members.map(u => `
    <div class="split-row">
      <span class="l">${avatar(nameOf(g, u), "sm")}<span>${esc(nameOf(g, u))}${u === me.uid ? " (you)" : ""}</span></span>
      <span class="split-inp">
        <span class="split-sub" data-pct-amt="${esc(u)}">₹0.00</span>
        <input type="number" inputmode="decimal" min="0" max="100" step="0.01" placeholder="0" data-uid="${esc(u)}">
        <span class="unit">%</span>
      </span>
    </div>`).join("");

  openModal(`
    <h3>Add expense</h3>
    <form id="expForm">
      <input type="hidden" name="splitType" value="equal">
      <label for="ed">What was it for?</label>
      <input id="ed" name="desc" maxlength="60" placeholder="Dinner, cab, groceries" required>
      <label for="ea">Amount in ₹</label>
      <input id="ea" name="amount" type="number" inputmode="decimal" min="0.01" step="0.01" placeholder="0.00" required>
      <label for="ep">Paid by</label>
      <select id="ep" name="payer">${g.members.map(u =>
        `<option value="${esc(u)}" ${u === me.uid ? "selected" : ""}>${esc(nameOf(g, u))}${u === me.uid ? " (you)" : ""}</option>`).join("")}</select>

      <span class="lbl">Split type</span>
      <div class="seg three">
        <button type="button" class="on" data-act="splitMode" data-mode="equal">Equal</button>
        <button type="button" data-act="splitMode" data-mode="exact">Exact ₹</button>
        <button type="button" data-act="splitMode" data-mode="percent">Percent %</button>
      </div>

      <div id="split-equal" class="split-pane">
        <div class="splitlabel" style="margin-top:10px">
          <span class="lbl" style="margin:0">Split equally between</span>
          <button type="button" class="link-btn" data-act="toggleAll">Clear all</button>
        </div>
        <div class="chips" style="margin-top:8px">${g.members.map(u =>
          `<label class="chip"><input type="checkbox" value="${esc(u)}" checked><span>${avatar(nameOf(g, u), "sm")}${esc(nameOf(g, u))}</span></label>`).join("")}</div>
      </div>

      <div id="split-exact" class="split-pane hidden">
        <div class="splitlabel" style="margin-top:10px">
          <span class="lbl" style="margin:0">Enter each person's ₹ share</span>
          <button type="button" class="link-btn" data-act="fillSplit">Fill equally</button>
        </div>
        <div class="split-rows">${exactRows}</div>
      </div>

      <div id="split-percent" class="split-pane hidden">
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
        <button type="submit" class="btn primary">Save expense</button>
      </div>
    </form>`);
}

function openAddPersonal() {
  openModal(`
    <h3>Add personal expense</h3>
    <p class="help">Only you can see this.</p>
    <form id="personalForm">
      <label for="pd">What was it for?</label>
      <input id="pd" name="desc" maxlength="60" placeholder="Lunch, auto fare, recharge" required>
      <label for="pa">Amount in ₹</label>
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

async function doAddPersonal(form, fail) {
  const desc = form.elements.desc.value.trim();
  const paise = Math.round(parseFloat(form.elements.amount.value) * 100);
  const category = form.elements.category.value;
  const date = form.elements.date.value;
  if (!desc) return fail("Write what the expense was for.");
  if (!(paise > 0)) return fail("Enter an amount above ₹0.");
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

function updatePreview() {
  const f = $("expForm"), el = $("perPerson");
  if (!f || !el) return;
  const paise = Math.round(parseFloat(f.elements.amount.value || 0) * 100);
  const mode = f.elements.splitType.value;

  if (mode === "equal") {
    const n = f.querySelectorAll("#split-equal .chip input:checked").length;
    el.className = "hint";
    el.textContent = paise > 0 && n ? `About ${money(Math.round(paise / n))} each` : "";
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
      name, members: [me.uid], memberNames: { [me.uid]: me.username }, createdBy: me.uid, admins: [me.uid], createdAt: Date.now()
    });
    closeModal();
    openGroup(code);
    tab = "members";
    render();
    toast("Group created. Share the code with your friends.");
  } catch (err) {
    console.error(err);
    fail("Could not create the group. Check your Firestore rules.");
  }
}

async function doJoin(form, fail) {
  const code = form.elements.code.value.trim().toUpperCase();
  if (code.length !== 6) return fail("A group code has 6 characters.");
  if (groups.some(g => g.id === code)) { closeModal(); openGroup(code); return; }
  try {
    await updateDoc(doc(db, "groups", code), {
      members: arrayUnion(me.uid),
      ["memberNames." + me.uid]: me.username
    });
    closeModal();
    openGroup(code);
    toast("You joined the group.");
  } catch (err) {
    console.error(err);
    fail("That code did not work. Check it and try again.");
  }
}

async function doAddExpense(form, fail) {
  const desc = form.elements.desc.value.trim();
  const amount = parseFloat(form.elements.amount.value);
  const paise = Math.round(amount * 100);
  const payer = form.elements.payer.value;
  const splitType = form.elements.splitType.value || "equal";

  if (!desc) return fail("Write what the expense was for.");
  if (!(paise > 0)) return fail("Enter an amount above ₹0.");
  if (paise > 1e9) return fail("That amount is too large.");

  let participants = [];
  let shares = null;

  if (splitType === "equal") {
    participants = [...form.querySelectorAll("#split-equal .chip input:checked")].map(c => c.value);
    if (!participants.length) return fail("Pick at least one person to split with.");
  } else if (splitType === "exact") {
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
    const payload = { desc, paise, payer, participants, splitType, createdBy: me.uid, createdAt: Date.now() };
    if (shares) payload.shares = shares;
    await addDoc(collection(db, "groups", currentGroupId, "expenses"), payload);
    closeModal();
    toast("Expense added.");
  } catch (err) {
    console.error(err);
    fail("Could not save. Check your internet and Firestore rules.");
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
    await addDoc(
      collection(db, "groups", currentGroupId, "messages"),
      {
        senderId: me.uid,
        senderName: me.username,
        text,
        createdAt: Date.now()
      }
    );
  } catch (err) {
    console.error(err);
    chatDraft = text;
    toast("Could not send the message.", "bad");
    render();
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
    else if (form.id === "expForm") await doAddExpense(form, fail);
    else if (form.id === "messageForm") await doSendMessage(form);
    else if (form.id === "personalForm") await doAddPersonal(form, fail);
  } finally {
    if (btn) btn.disabled = false;
  }
});

document.addEventListener("input", e => {
  if (e.target.closest && e.target.closest("#expForm")) updatePreview();
  if (e.target.matches && e.target.matches('#messageForm input[name="text"]')) chatDraft = e.target.value;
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
    case "closeModal": closeModal(); break;
    case "openGroup": openGroup(el.dataset.id); break;
    case "back": closeGroup(); break;
    case "tab": tab = el.dataset.tab; if (tab === "chat") chatShown = -1; render(); break;
    case "openAdd": openAdd(); break;
    case "homeTab": homeTab = el.dataset.tab; render(); break;
    case "monthPrev": month = shiftMonth(month, -1); render(); break;
    case "monthNext": if (month < thisMonth()) { month = shiftMonth(month, 1); render(); } break;
    case "openAddPersonal": openAddPersonal(); break;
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
      const boxes = [...document.querySelectorAll("#split-equal .chip input")];
      const all = boxes.every(b => b.checked);
      boxes.forEach(b => { b.checked = !all; });
      el.textContent = all ? "Select all" : "Clear all";
      updatePreview();
      break;
    }
    case "delExp":
      if (confirm("Delete this expense?")) {
        try { await deleteDoc(doc(db, "groups", currentGroupId, "expenses", el.dataset.id)); toast("Expense deleted."); }
        catch (err) { console.error(err); toast("Could not delete the expense.", "bad"); }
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
    if (unsubGroups) unsubGroups();
    if (unsubExp) unsubExp();
    unsubGroups = unsubExp = null;
    if (unsubMessages) unsubMessages();
    unsubMessages = null;
    messages = [];
    chatDraft = "";
    if (unsubPersonal) unsubPersonal();
    unsubPersonal = null;
    personal = [];
    homeTab = "dashboard";
    month = thisMonth();
    groups = [];
    expenses = [];
    currentGroupId = null;
    closeModal();
    me = user ? { uid: user.uid, username: user.email.split("@")[0] } : null;
    ready = true;
    if (me) {
      unsubGroups = onSnapshot(
        query(collection(db, "groups"), where("members", "array-contains", me.uid)),
        snap => {
          groups = snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => b.createdAt - a.createdAt);
          render();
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
    }
    render();
  });
}
