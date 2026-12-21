// diary.js — Erbium Diary: private diary + group "memory wall". Load with <script type="module" src="/diary.js"></script>
import { collection, doc, addDoc, deleteDoc, updateDoc, onSnapshot, query, orderBy, limit, arrayUnion, arrayRemove }
  from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const MOODS = ["😄", "🥰", "😌", "🤩", "😴", "😢", "😡"];
const COLORS = ["#fff3b0", "#ffd6e0", "#d6f0ff", "#d8f5d0", "#e8dcff", "#ffe3c7"];
const REACT = { love: "❤️", haha: "😂", fire: "🔥", aww: "🥹" };
const PROMPTS = {
  me: ["What made you smile today?", "One thing you're proud of this week…", "Describe today in 3 emojis, then explain.",
    "A tiny win nobody noticed?", "What would you tell yourself 1 year ago?", "Best thing you ate today?",
    "Something you're grateful for right now…", "What's on your mind at this exact moment?", "A song that matches today?"],
  grp: ["Funniest moment with this group?", "Who saved the day recently?", "Write a one-line memory of our last outing.",
    "Plan something crazy for next time 👀", "Best meal we ever shared?", "Give someone here a shoutout!",
    "Inside joke that never gets old?", "What should we do next weekend?"]
};
const CHEERS = ["Dear diary approves 💌", "Erbi is proud of you 🥹", "Memory saved ✨", "Another page, another smile 📖"];

const S = { tab: "me", gid: null, entries: [], unsub: null, mood: 0, color: 0, prompt: "" };
const $ = (s) => document.querySelector(s);
const store = () => window.ErbiumStore || {};
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const day = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const fmtDay = (s) => new Date(s + "T00:00").toLocaleDateString(undefined, { day: "numeric", month: "short" });
const uid = () => store().me?.uid;
const grp = () => (store().groups || []).find((g) => g.id === S.gid);
const isAdmin = (g) => !!g && (g.createdBy === uid() || (g.admins || []).includes(uid()));
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const dailyPrompt = () => PROMPTS[S.tab][Math.floor(Date.now() / 864e5) % PROMPTS[S.tab].length];

function colRef() {
  const { db } = store();
  return S.tab === "me" ? collection(db, "users", uid(), "diary") : collection(db, "groups", S.gid, "diary");
}
const docRef = (id) => doc(colRef(), id);

function toast(msg) {
  const t = document.createElement("div");
  t.className = "dy-toast"; t.textContent = msg;
  document.body.appendChild(t); setTimeout(() => t.remove(), 3200);
}
function confetti() {
  const box = document.createElement("div"); box.className = "dy-confetti";
  box.innerHTML = Array.from({ length: 22 }, (_, i) =>
    `<i style="--x:${Math.random() * 100}%;--d:${(Math.random() * .5).toFixed(2)}s;--r:${Math.floor(Math.random() * 360)}deg">${["✨", "💖", "🎉", "⭐", "🌸"][i % 5]}</i>`).join("");
  document.body.appendChild(box); setTimeout(() => box.remove(), 2200);
}

function streak() {
  const days = new Set(S.entries.map((e) => e.day));
  const d = new Date(); if (!days.has(day(d))) d.setDate(d.getDate() - 1);
  let n = 0; while (days.has(day(d))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

/* ---------- build / render ---------- */
function build() {
  if ($("#dy-ov")) return;
  const ov = document.createElement("div"); ov.id = "dy-ov"; ov.className = "dy-ov";
  ov.innerHTML = `<div class="dy-panel" role="dialog" aria-label="Erbium Diary">
    <div class="dy-top"><b>📔 Erbium Diary</b><button class="dy-x" data-a="close" aria-label="Close">✕</button></div>
    <div class="dy-tabs"><button data-a="tab" data-v="me">🔒 My Diary</button><button data-a="tab" data-v="grp">👥 Group Diary</button></div>
    <div id="dy-sub"></div>
    <div class="dy-box">
      <div class="dy-prompt" data-a="usep"><span id="dy-pt"></span><button data-a="dice" title="New idea" aria-label="New prompt">🎲</button></div>
      <div class="dy-row" id="dy-moods"></div>
      <textarea id="dy-txt" maxlength="1500" rows="4"></textarea>
      <div class="dy-row" id="dy-cols"></div>
      <label class="dy-seal"><input type="checkbox" id="dy-sealck"> 💊 Time capsule — hide until <input type="date" id="dy-sealdt"></label>
      <button class="dy-save" data-a="save" id="dy-save">Save entry ✨</button>
    </div>
    <div id="dy-feed"></div></div>`;
  ov.addEventListener("click", onClick);
  document.body.appendChild(ov);
}

function renderChooser() {
  $("#dy-moods").innerHTML = MOODS.map((m, i) => `<button class="dy-mood ${i === S.mood ? "on" : ""}" data-a="mood" data-v="${i}">${m}</button>`).join("");
  $("#dy-cols").innerHTML = COLORS.map((c, i) => `<button class="dy-dot ${i === S.color ? "on" : ""}" data-a="color" data-v="${i}" style="background:${c}" aria-label="Paper colour ${i + 1}"></button>`).join("");
  $("#dy-pt").textContent = "💡 " + S.prompt;
  $("#dy-txt").placeholder = S.tab === "me" ? "Dear diary… (only you can see this)" : "Drop a memory for the whole group…";
  document.querySelectorAll(".dy-tabs button").forEach((b) => b.classList.toggle("on", b.dataset.v === S.tab));
}

function renderSub() {
  const sub = $("#dy-sub");
  if (S.tab === "grp") {
    const gs = store().groups || [];
    sub.innerHTML = gs.length
      ? `<select id="dy-gsel" data-a="gsel">${gs.map((g) => `<option value="${g.id}" ${g.id === S.gid ? "selected" : ""}>${esc(g.name || "Group")}</option>`).join("")}</select>
         <div class="dy-stats"><span>📌 ${S.entries.length} memories</span><span>✍️ ${new Set(S.entries.map((e) => e.uid)).size} writers</span></div>`
      : `<p class="dy-empty">Join or create a group to start a shared diary 👥</p>`;
    return;
  }
  const now = new Date(), first = new Date(now.getFullYear(), now.getMonth(), 1).getDay();
  const dim = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  let cells = "<i></i>".repeat(first);
  for (let d = 1; d <= dim; d++) {
    const key = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    const e = S.entries.find((x) => x.day === key);
    cells += `<i class="${d === now.getDate() ? "today" : ""}">${e ? MOODS[e.mood] ?? "📝" : `<small>${d}</small>`}</i>`;
  }
  sub.innerHTML = `<div class="dy-stats"><span>🔥 ${streak()} day streak</span><span>📖 ${S.entries.length} entries</span></div>
    <div class="dy-cal"><b>${now.toLocaleDateString(undefined, { month: "long" })} mood map</b><div>${cells}</div></div>`;
}

function renderFeed() {
  const feed = $("#dy-feed"); if (!feed) return;
  if (S.tab === "grp" && !S.gid) { feed.innerHTML = ""; return; }
  const today = day(), me = uid(), admin = isAdmin(grp());
  feed.innerHTML = S.entries.length ? S.entries.map((e, i) => {
    const mine = e.uid === me, sealed = e.seal && e.seal > today, locked = sealed && !mine;
    const body = locked ? `<div class="dy-lock">💊 Time capsule<br><small>opens ${fmtDay(e.seal)}</small></div>`
      : `${sealed ? `<div class="dy-badge">💊 sealed until ${fmtDay(e.seal)}</div>` : ""}<p>${esc(e.text)}</p>`;
    const rx = S.tab === "grp" && !locked ? `<div class="dy-rx">${Object.entries(REACT).map(([k, em]) => {
      const l = e.reactions?.[k] || []; return `<button class="${l.includes(me) ? "on" : ""}" data-a="react" data-id="${e.id}" data-k="${k}">${em}${l.length ? " " + l.length : ""}</button>`;
    }).join("")}</div>` : "";
    const del = mine || (S.tab === "grp" && admin) ? `<button class="dy-del" data-a="del" data-id="${e.id}" aria-label="Delete">🗑️</button>` : "";
    return `<article class="dy-note ${i % 2 ? "alt" : ""}" style="background:${COLORS[e.color] || COLORS[0]}">
      <header><span class="dy-m">${MOODS[e.mood] ?? "📝"}</span><div><b>${S.tab === "grp" ? `${esc(e.avatar || "")} ${esc(e.name || "Friend")}` : fmtDay(e.day)}</b>
      <small>${S.tab === "grp" ? fmtDay(e.day) + " · " : ""}${new Date(e.ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</small></div>${del}</header>${body}${rx}</article>`;
  }).join("") : `<p class="dy-empty">${S.tab === "me" ? "Your first page is waiting 📖" : "No memories yet — be the first to post! 🎈"}</p>`;
}

function listen() {
  S.unsub?.(); S.unsub = null; S.entries = [];
  renderSub(); renderFeed();
  if (!store().db || !uid() || (S.tab === "grp" && !S.gid)) return;
  S.unsub = onSnapshot(query(colRef(), orderBy("ts", "desc"), limit(120)),
    (snap) => { S.entries = snap.docs.map((d) => ({ id: d.id, ...d.data() })); renderSub(); renderFeed(); },
    () => { $("#dy-feed").innerHTML = `<p class="dy-empty">Diary is almost ready — add the new Firestore rules first 🔧</p>`; });
}

function setTab(t) {
  S.tab = t; S.prompt = dailyPrompt();
  if (t === "grp" && !S.gid) S.gid = store().currentGroupId || store().groups?.[0]?.id || null;
  renderChooser(); listen();
}

/* ---------- actions ---------- */
async function save() {
  const txt = $("#dy-txt").value.trim(), btn = $("#dy-save");
  if (!txt) return toast("Write something first ✍️");
  const seal = $("#dy-sealck").checked ? $("#dy-sealdt").value : "";
  if ($("#dy-sealck").checked && (!seal || seal <= day())) return toast("Pick a future date for the time capsule 💊");
  const { profile } = store();
  btn.disabled = true;
  try {
    await addDoc(colRef(), { text: txt, mood: S.mood, color: S.color, uid: uid(), name: profile?.displayName || "Friend",
      avatar: profile?.avatarEmoji || "", day: day(), ts: Date.now(), seal, reactions: {} });
    $("#dy-txt").value = ""; $("#dy-sealck").checked = false; $("#dy-sealdt").value = "";
    confetti();
    const n = S.tab === "me" ? Math.max(streak(), 1) : 0;
    toast(n >= 3 ? `🔥 ${n}-day streak! ${pick(CHEERS)}` : pick(CHEERS));
  } catch (e) { toast("Couldn't save — check your connection or the Firestore rules"); }
  btn.disabled = false;
}

function onClick(ev) {
  const el = ev.target.closest("[data-a]"); if (!el) return;
  const a = el.dataset.a;
  if (ev.target === $("#dy-ov") || a === "close") return close();
  if (a === "tab") return setTab(el.dataset.v);
  if (a === "mood") { S.mood = +el.dataset.v; return renderChooser(); }
  if (a === "color") { S.color = +el.dataset.v; return renderChooser(); }
  if (a === "dice") { ev.stopPropagation(); S.prompt = pick(PROMPTS[S.tab]); return renderChooser(); }
  if (a === "usep") { const t = $("#dy-txt"); if (!t.value) t.value = S.prompt.replace(/…$/, "") + " "; return t.focus(); }
  if (a === "save") return save();
  if (a === "del") { if (confirm("Delete this entry?")) deleteDoc(docRef(el.dataset.id)).catch(() => toast("Couldn't delete")); return; }
  if (a === "react") {
    const e = S.entries.find((x) => x.id === el.dataset.id), k = el.dataset.k, has = (e?.reactions?.[k] || []).includes(uid());
    updateDoc(docRef(el.dataset.id), { [`reactions.${k}`]: has ? arrayRemove(uid()) : arrayUnion(uid()) }).catch(() => toast("Couldn't react"));
  }
}
document.addEventListener("change", (e) => { if (e.target.id === "dy-gsel") { S.gid = e.target.value; listen(); } });

function open() {
  if (!uid()) return toast("Log in to open your diary 📔");
  build(); $("#dy-ov").classList.add("show"); document.body.classList.add("dy-lock-scroll");
  const min = new Date(); min.setDate(min.getDate() + 1); $("#dy-sealdt").min = day(min);
  setTab(S.tab);
}
function close() { S.unsub?.(); S.unsub = null; $("#dy-ov")?.classList.remove("show"); document.body.classList.remove("dy-lock-scroll"); }

/* ---------- dock button ---------- */
function mount() {
  const dock = $("#switcher-dock");
  if (!dock || $("#diary-open-btn")) return;
  const b = document.createElement("button");
  b.type = "button"; b.id = "diary-open-btn"; b.className = "picker-btn icon-only"; b.title = "Diary"; b.setAttribute("aria-label", "Open Diary");
  b.textContent = "📔"; b.addEventListener("click", open); dock.appendChild(b);
}
window.addEventListener("erbium:sync", mount);
document.addEventListener("DOMContentLoaded", mount);
setTimeout(mount, 800);
