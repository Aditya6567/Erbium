// diary.js — Erbium Interactive Diary (Tab + Group Memory Wall + Dock Shortcut)
import {
  collection, doc, addDoc, updateDoc, deleteDoc, onSnapshot,
  query, orderBy, limit, arrayUnion, arrayRemove, writeBatch
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const MOODS = ["😄", "🥰", "😌", "🤩", "😴", "😢", "😡"];
const COLORS = ["#fff3b0", "#ffd6e0", "#d6f0ff", "#d8f5d0", "#e8dcff", "#ffe3c7"];
const STICKY_COLORS = ["#fef08a", "#fecdd3", "#bae6fd", "#bbf7d0", "#e9d5ff"];
const REACT = { love: "❤️", haha: "😂", fire: "🔥", aww: "🥹" };
const PROMPTS = {
  me: [
    "What made you smile today?", "One thing you're proud of this week…",
    "Describe today in 3 emojis, then explain.", "A tiny win nobody noticed?",
    "What would you tell yourself 1 year ago?", "Best thing you ate today?",
    "Something you're grateful for right now…", "What's on your mind right now?",
    "A song that matches today's mood?"
  ],
  grp: [
    "Funniest moment with this group?", "Who saved the day recently?",
    "One-line memory of our last outing.", "Plan something wild for next time 👀",
    "Best meal we ever shared?", "Give someone here a shoutout!",
    "Inside joke that never gets old?", "Where should we go next weekend?"
  ]
};
const CHEERS = ["Dear diary approves 💌", "Memory saved ✨", "Another page locked in 📖", "Vibe captured 🎉"];

const S = {
  tab: "me",
  gid: null,
  entries: [],
  unsub: null,
  mood: 0,
  color: 0,
  prompt: PROMPTS.me[0],
  filterMood: -1,
  search: "",
  onlySealed: false,
  editEntry: null,
  imageData: "",
  unlockedIds: new Set(),
  openNotes: new Set(),
  notesByEntry: {},
  noteUnsubs: {},
  inlineMode: false,
  sharePickerEntry: null,
  mountEl: null,
  lastContextKey: ""
};

const store = () => window.ErbiumStore || {};
const uid = () => store().me?.uid || "";
const myName = () => (store().profile?.displayName || store().me?.username || "Friend").slice(0, 40);
const myAvatar = () => (store().profile?.avatarEmoji || "").slice(0, 20);
const groups = () => store().groups || [];
const grp = (id = S.gid) => groups().find(g => g.id === id);
const isAdmin = g => !!g && (g.createdBy === uid() || (g.admins || []).includes(uid()));
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const isSafeImg = s => typeof s === "string" && /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(s);
const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const fmtDay = s => {
  if (!s) return "";
  const dt = new Date(s + "T00:00");
  return isNaN(dt) ? s : dt.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
};
const pick = a => a[Math.floor(Math.random() * a.length)];
const dailyPrompt = scope => PROMPTS[scope][Math.floor(Date.now() / 864e5) % PROMPTS[scope].length];

function colRef(scope = S.tab, gid = S.gid) {
  const { db } = store();
  return scope === "me" ? collection(db, "users", uid(), "diary") : collection(db, "groups", gid, "diary");
}

function injectStyles() {
  if (document.getElementById("erb-diary-v2-css")) return;
  const st = document.createElement("style");
  st.id = "erb-diary-v2-css";
  st.textContent = `
    .dy2-wrap{display:flex;flex-direction:column;gap:12px;color:inherit;font-family:inherit}
    .dy2-head{display:flex;align-items:center;justify-content:space-between;gap:8px}
    .dy2-head b{font-family:var(--font-display,inherit);font-size:1.18rem}
    .dy2-tabs{display:grid;grid-template-columns:1fr 1fr;gap:6px;background:rgba(125,125,140,.12);padding:4px;border-radius:12px}
    .dy2-tabs button{border:0;background:transparent;padding:9px 10px;border-radius:9px;font-weight:700;cursor:pointer;color:inherit;opacity:.75;transition:.18s}
    .dy2-tabs button.on{background:var(--card,#fff);color:#111827;opacity:1;box-shadow:0 2px 8px rgba(0,0,0,.09)}
    .dy2-stats{display:flex;flex-wrap:wrap;gap:8px}
    .dy2-stats span{font-size:.78rem;font-weight:700;padding:5px 10px;border-radius:999px;background:rgba(125,125,140,.14)}
    .dy2-cal{background:var(--card,#fff);color:#111827;border:1px solid var(--line,rgba(0,0,0,.1));border-radius:14px;padding:12px}
    .dy2-cal b{display:block;font-size:.86rem;margin-bottom:8px}
    .dy2-cal-grid{display:grid;grid-template-columns:repeat(7,1fr);gap:4px;text-align:center}
    .dy2-cal-grid i{font-style:normal;aspect-ratio:1;display:grid;place-items:center;border-radius:8px;font-size:.82rem;background:rgba(125,125,140,.08)}
    .dy2-cal-grid i.today{outline:2px solid var(--gold,#10b981);font-weight:800}
    .dy2-cal-grid small{opacity:.55;font-size:.7rem}
    .dy2-box{background:var(--card,#fff);color:#111827;border:1px solid var(--line,rgba(0,0,0,.1));border-radius:16px;padding:14px;display:flex;flex-direction:column;gap:9px;box-shadow:0 8px 24px rgba(0,0,0,.06)}
    .dy2-prompt{display:flex;align-items:center;justify-content:space-between;gap:8px;background:rgba(99,102,241,.09);padding:8px 11px;border-radius:10px;font-size:.82rem;font-weight:600;cursor:pointer}
    .dy2-prompt button{border:0;background:transparent;font-size:1.1rem;cursor:pointer;padding:2px 4px}
    .dy2-row{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
    .dy2-mood{border:2px solid transparent;background:rgba(125,125,140,.12);border-radius:10px;font-size:1.25rem;padding:4px 8px;cursor:pointer;transition:.15s}
    .dy2-mood.on{border-color:#111827;transform:scale(1.1);background:#fff}
    .dy2-dot{width:24px;height:24px;border-radius:50%;border:2px solid rgba(0,0,0,.14);cursor:pointer;transition:.15s}
    .dy2-dot.on{border-color:#111827;transform:scale(1.18);box-shadow:0 0 0 2px #fff inset}
    .dy2-input,.dy2-box textarea,.dy2-gsel{width:100%;box-sizing:border-box;border:1.5px solid rgba(0,0,0,.12);border-radius:11px;padding:9px 11px;font:inherit;font-size:.92rem;background:#fff;color:#111827}
    .dy2-box textarea{resize:vertical;min-height:84px;line-height:1.45}
    .dy2-tools{display:flex;flex-wrap:wrap;gap:8px;align-items:center;font-size:.8rem;font-weight:600}
    .dy2-chip-btn{border:1px solid rgba(0,0,0,.14);background:#f9fafb;color:#111827;border-radius:999px;padding:5px 10px;font-size:.78rem;font-weight:700;cursor:pointer}
    .dy2-chip-btn.on{background:#111827;color:#fff;border-color:#111827}
    .dy2-img-prev{position:relative;display:inline-block;max-width:160px}
    .dy2-img-prev img{width:100%;max-height:130px;object-fit:cover;border-radius:10px;display:block}
    .dy2-img-prev button{position:absolute;top:4px;right:4px;border:0;border-radius:999px;background:rgba(0,0,0,.7);color:#fff;width:22px;height:22px;cursor:pointer}
    .dy2-share-list{display:flex;flex-wrap:wrap;gap:6px}
    .dy2-share-pill{display:inline-flex;align-items:center;gap:5px;padding:4px 9px;border-radius:999px;background:rgba(16,185,129,.12);font-size:.76rem;font-weight:700;cursor:pointer}
    .dy2-share-pill input{margin:0}
    .dy2-save{border:0;border-radius:12px;padding:11px 14px;font-weight:800;font-size:.95rem;background:linear-gradient(135deg,#111827,#374151);color:#fff;cursor:pointer;transition:.15s}
    .dy2-save:hover{transform:translateY(-1px)}
    .dy2-save:disabled{opacity:.55;cursor:not-allowed}
    .dy2-filters{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
    .dy2-filters input{flex:1;min-width:140px;padding:8px 10px;border-radius:10px;border:1px solid var(--line,rgba(0,0,0,.15));font:inherit;font-size:.86rem;background:var(--card,#fff);color:#111827}
    .dy2-feed{display:flex;flex-direction:column;gap:12px;padding-bottom:18px}
    .dy2-note{border-radius:16px;padding:13px 14px;color:#111827;box-shadow:0 6px 18px rgba(0,0,0,.08);position:relative;transition:transform .18s}
    .dy2-note:hover{transform:translateY(-2px)}
    .dy2-note.alt{transform:rotate(-.4deg)}
    .dy2-note header{display:flex;align-items:center;gap:9px;margin-bottom:7px}
    .dy2-m{font-size:1.55rem;line-height:1}
    .dy2-note header div{flex:1;min-width:0}
    .dy2-note header b{display:block;font-size:.9rem}
    .dy2-note header small{display:block;font-size:.73rem;opacity:.68}
    .dy2-note-acts{display:flex;gap:4px}
    .dy2-ico{border:0;background:rgba(255,255,255,.65);border-radius:8px;padding:4px 7px;cursor:pointer;font-size:.85rem}
    .dy2-title{font-weight:800;font-size:.98rem;margin:2px 0 4px}
    .dy2-body{margin:0;white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.48;font-size:.92rem}
    .dy2-photo{margin-top:8px;width:100%;max-height:240px;object-fit:cover;border-radius:11px;display:block}
    .dy2-blur{filter:blur(7px);user-select:none;pointer-events:none}
    .dy2-lock-box{padding:14px;border-radius:12px;background:rgba(0,0,0,.08);text-align:center;font-weight:700;font-size:.85rem;cursor:pointer}
    .dy2-badge{display:inline-block;font-size:.72rem;font-weight:800;padding:2px 8px;border-radius:999px;background:rgba(0,0,0,.1);margin-bottom:5px}
    .dy2-rx{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px;align-items:center}
    .dy2-rx button{border:1px solid rgba(0,0,0,.12);background:rgba(255,255,255,.72);color:#111827;border-radius:999px;padding:4px 9px;font-size:.8rem;font-weight:700;cursor:pointer;transition:.15s}
    .dy2-rx button.on{background:#111827;color:#fff;transform:scale(1.06)}
    .dy2-stickies{margin-top:10px;padding-top:9px;border-top:1px dashed rgba(0,0,0,.18);display:flex;flex-direction:column;gap:8px}
    .dy2-sticky-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:8px}
    .dy2-sticky{padding:8px 9px;border-radius:8px;font-size:.78rem;box-shadow:0 3px 10px rgba(0,0,0,.12);position:relative;color:#111827}
    .dy2-sticky b{display:block;font-size:.72rem;margin-bottom:2px;opacity:.75}
    .dy2-sticky button{position:absolute;top:2px;right:4px;border:0;background:transparent;cursor:pointer;font-size:.75rem;opacity:.6}
    .dy2-sticky-form{display:flex;gap:6px}
    .dy2-sticky-form input{flex:1;min-width:0;padding:6px 9px;border-radius:9px;border:1px solid rgba(0,0,0,.18);font:inherit;font-size:.82rem;background:#fff;color:#111827}
    .dy2-empty{text-align:center;padding:24px 12px;opacity:.72;font-weight:600;font-size:.9rem}
    .dy2-toast{position:fixed;bottom:22px;left:50%;transform:translateX(-50%);background:#111827;color:#fff;padding:10px 16px;border-radius:999px;font-weight:700;font-size:.85rem;z-index:99999;box-shadow:0 8px 24px rgba(0,0,0,.25);animation:dy2Pop .2s ease}
    .dy2-fx{position:fixed;inset:0;pointer-events:none;z-index:99998;overflow:hidden}
    .dy2-fx i{position:absolute;top:-20px;font-style:normal;font-size:1.35rem;left:var(--x);animation:dy2Fall 1.9s ease-in var(--d) forwards}
    @keyframes dy2Fall{to{transform:translateY(105vh) rotate(var(--r));opacity:0}}
    @keyframes dy2Pop{from{transform:translate(-50%,10px);opacity:0}to{transform:translate(-50%,0);opacity:1}}
    .dy2-ov{position:fixed;inset:0;background:rgba(15,23,42,.58);backdrop-filter:blur(4px);display:none;align-items:flex-end;justify-content:center;z-index:9000;padding:10px}
    .dy2-ov.show{display:flex}
    .dy2-modal{width:min(560px,100%);max-height:92vh;overflow-y:auto;background:var(--card,#f8fafc);color:#111827;border-radius:20px;padding:16px;box-shadow:0 20px 60px rgba(0,0,0,.35)}
    .dy2-pop-sheet{position:fixed;inset:0;background:rgba(0,0,0,.52);z-index:9500;display:flex;align-items:center;justify-content:center;padding:14px}
    .dy2-pop-card{background:#fff;color:#111827;border-radius:16px;padding:16px;width:min(380px,100%);display:flex;flex-direction:column;gap:10px}
    .dy2-pop-card button{border:1px solid rgba(0,0,0,.12);background:#f3f4f6;color:#111827;border-radius:10px;padding:10px;text-align:left;font-weight:700;cursor:pointer}
    body.dy-lock-scroll{overflow:hidden}
  `;
  document.head.appendChild(st);
}

function toast(msg) {
  const t = document.createElement("div");
  t.className = "dy2-toast";
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2900);
}

function burst(emojis = ["✨", "💖", "🎉", "⭐", "🌸"]) {
  const box = document.createElement("div");
  box.className = "dy2-fx";
  box.innerHTML = Array.from({ length: 20 }, (_, i) =>
    `<i style="--x:${Math.random() * 100}%;--d:${(Math.random() * 0.45).toFixed(2)}s;--r:${Math.floor(Math.random() * 360)}deg">${emojis[i % emojis.length]}</i>`
  ).join("");
  document.body.appendChild(box);
  setTimeout(() => box.remove(), 2200);
}

function streak() {
  const days = new Set(S.entries.map(e => e.day).filter(Boolean));
  const d = new Date();
  if (!days.has(dayKey(d))) d.setDate(d.getDate() - 1);
  let n = 0;
  while (days.has(dayKey(d))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

function compressImg(file) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith("image/")) return reject(new Error("Select an image file."));
    const r = new FileReader();
    r.onload = ev => {
      const img = new Image();
      img.onload = () => {
        let { width, height } = img;
        const max = 720;
        if (width > max || height > max) {
          const ratio = Math.min(max / width, max / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const c = document.createElement("canvas");
        c.width = width; c.height = height;
        c.getContext("2d").drawImage(img, 0, 0, width, height);
        let q = 0.68, out = c.toDataURL("image/jpeg", q);
        while (out.length > 260000 && q > 0.3) { q -= 0.1; out = c.toDataURL("image/jpeg", q); }
        if (out.length > 420000) return reject(new Error("Image too large. Try a smaller photo."));
        resolve(out);
      };
      img.onerror = () => reject(new Error("Could not read image."));
      img.src = ev.target.result;
    };
    r.readAsDataURL(file);
  });
}

function clearNoteUnsubs() {
  Object.values(S.noteUnsubs).forEach(fn => fn?.());
  S.noteUnsubs = {};
}

function renderShell(target, showCloseBtn = false) {
  const lockedGroup = S.inlineMode && !!store().currentGroupId;
  target.innerHTML = `
    <div class="dy2-wrap" id="erb-diary-root">
      <div class="dy2-head">
        <b>${lockedGroup ? `📔 ${esc(grp(store().currentGroupId)?.name || "Group")} Memory Wall` : "📔 Erbium Diary"}</b>
        ${showCloseBtn ? `<button class="dy2-ico" data-a="close" aria-label="Close">✕</button>` : ""}
      </div>
      ${lockedGroup ? "" : `
        <div class="dy2-tabs">
          <button type="button" data-a="tab" data-v="me">🔒 My Diary</button>
          <button type="button" data-a="tab" data-v="grp">👥 Group Diary</button>
        </div>`}
      <div id="dy2-sub"></div>
      <div class="dy2-box">
        <div class="dy2-prompt" data-a="usep"><span id="dy2-pt"></span><button type="button" data-a="dice" title="New prompt">🎲</button></div>
        <div class="dy2-row" id="dy2-moods"></div>
        <input type="text" class="dy2-input" id="dy2-title" maxlength="100" placeholder="Optional title…">
        <textarea id="dy2-txt" maxlength="3000" rows="3"></textarea>
        <div id="dy2-img-wrap"></div>
        <div class="dy2-row" id="dy2-cols"></div>
        <div class="dy2-tools">
          <input type="file" id="dy2-file" accept="image/*" hidden>
          <button type="button" class="dy2-chip-btn" data-a="pickImg">📷 Photo</button>
          <label class="dy2-chip-btn"><input type="checkbox" id="dy2-lockck" style="margin:0 4px 0 0;">🔒 Blur lock</label>
          <label class="dy2-chip-btn"><input type="checkbox" id="dy2-sealck" style="margin:0 4px 0 0;">💊 Time capsule</label>
          <input type="date" id="dy2-sealdt" style="padding:4px 7px;border-radius:8px;border:1px solid rgba(0,0,0,.15);font:inherit;font-size:.78rem;">
        </div>
        <div id="dy2-share-wrap"></div>
        <div style="display:flex;gap:8px;">
          <button type="button" class="dy2-save" style="flex:1;" data-a="save" id="dy2-save">Save entry ✨</button>
          <button type="button" class="dy2-chip-btn" id="dy2-cancel-edit" data-a="cancelEdit" style="display:none;">Cancel</button>
        </div>
      </div>
      <div class="dy2-filters">
        <input type="search" id="dy2-search" placeholder="Search diary…" value="${esc(S.search)}">
        <button type="button" class="dy2-chip-btn ${S.onlySealed ? "on" : ""}" data-a="toggleSealed">💊 Capsules</button>
      </div>
      <div class="dy2-row" id="dy2-f-moods"></div>
      <div class="dy2-feed" id="dy2-feed"></div>
    </div>`;

  const min = new Date();
  min.setDate(min.getDate() + 1);
  const sealDt = target.querySelector("#dy2-sealdt");
  if (sealDt) sealDt.min = dayKey(min);

  const root = target.querySelector("#erb-diary-root");
  root.addEventListener("click", onClick);
  root.addEventListener("input", e => {
    if (e.target.id === "dy2-search") { S.search = e.target.value; renderFeed(); }
  });
  root.addEventListener("change", async e => {
    if (e.target.id === "dy2-gsel") {
      S.gid = e.target.value;
      listen();
    } else if (e.target.id === "dy2-file") {
      const f = e.target.files?.[0];
      if (!f) return;
      try {
        S.imageData = await compressImg(f);
        renderComposer();
        toast("Photo attached 📷");
      } catch (err) { toast(err.message || "Could not add photo"); }
      e.target.value = "";
    }
  });
  renderComposer();
  renderSub();
  renderFeed();
}

function renderComposer() {
  const root = document.getElementById("erb-diary-root");
  if (!root) return;
  const moodsEl = root.querySelector("#dy2-moods");
  const colsEl = root.querySelector("#dy2-cols");
  const fMoodsEl = root.querySelector("#dy2-f-moods");
  const imgWrap = root.querySelector("#dy2-img-wrap");
  const shareWrap = root.querySelector("#dy2-share-wrap");

  if (moodsEl) moodsEl.innerHTML = MOODS.map((m, i) => `<button type="button" class="dy2-mood ${i === S.mood ? "on" : ""}" data-a="mood" data-v="${i}">${m}</button>`).join("");
  if (colsEl) colsEl.innerHTML = COLORS.map((c, i) => `<button type="button" class="dy2-dot ${i === S.color ? "on" : ""}" data-a="color" data-v="${i}" style="background:${c}" aria-label="Paper color ${i + 1}"></button>`).join("");
  if (fMoodsEl) fMoodsEl.innerHTML =
    `<button type="button" class="dy2-chip-btn ${S.filterMood === -1 ? "on" : ""}" data-a="fmood" data-v="-1">All</button>` +
    MOODS.map((m, i) => `<button type="button" class="dy2-chip-btn ${S.filterMood === i ? "on" : ""}" data-a="fmood" data-v="${i}">${m}</button>`).join("");

  root.querySelector("#dy2-pt").textContent = "💡 " + S.prompt;
  root.querySelector("#dy2-txt").placeholder = S.tab === "me"
    ? "Dear diary… (only you can see this)"
    : "Drop a memory, inside joke, or shoutout for the group…";

  root.querySelectorAll(".dy2-tabs button").forEach(b => b.classList.toggle("on", b.dataset.v === S.tab));

  if (imgWrap) {
    imgWrap.innerHTML = S.imageData && isSafeImg(S.imageData)
      ? `<div class="dy2-img-prev"><img src="${S.imageData}" alt="Diary attachment"><button type="button" data-a="clearImg">✕</button></div>`
      : "";
  }

  const gs = groups();
  if (shareWrap) {
    if (S.tab === "me" && !S.editEntry && gs.length) {
      shareWrap.innerHTML = `<div style="font-size:.75rem;font-weight:700;opacity:.7;margin-bottom:4px;">Also post to Group Diary (optional):</div>
        <div class="dy2-share-list">${gs.map(g => `<label class="dy2-share-pill"><input type="checkbox" data-share-gid="${esc(g.id)}"> ${esc(g.name)}</label>`).join("")}</div>`;
    } else {
      shareWrap.innerHTML = "";
    }
  }

  const saveBtn = root.querySelector("#dy2-save");
  const cancelBtn = root.querySelector("#dy2-cancel-edit");
  if (saveBtn) saveBtn.textContent = S.editEntry ? "Update entry ✓" : "Save entry ✨";
  if (cancelBtn) cancelBtn.style.display = S.editEntry ? "inline-block" : "none";
}

function renderSub() {
  const sub = document.getElementById("dy2-sub");
  if (!sub) return;
  if (S.tab === "grp") {
    const gs = groups();
    const showSel = !(S.inlineMode && store().currentGroupId);
    sub.innerHTML = gs.length
      ? `${showSel ? `<select id="dy2-gsel" class="dy2-gsel" style="margin-bottom:8px;">${gs.map(g => `<option value="${esc(g.id)}" ${g.id === S.gid ? "selected" : ""}>${esc(g.name || "Group")}</option>`).join("")}</select>` : ""}
         <div class="dy2-stats"><span>📌 ${S.entries.length} memories</span><span>✍️ ${new Set(S.entries.map(e => e.uid)).size} writers</span></div>`
      : `<p class="dy2-empty">Join or create a group to start a shared diary 👥</p>`;
    return;
  }
  const now = new Date();
  const first = new Date(now.getFullYear(), now.getMonth(), 1).getDay();
  const dim = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  let cells = "<i></i>".repeat(first);
  for (let d = 1; d <= dim; d++) {
    const key = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    const e = S.entries.find(x => x.day === key);
    cells += `<i class="${d === now.getDate() ? "today" : ""}">${e ? (MOODS[e.mood] ?? "📝") : `<small>${d}</small>`}</i>`;
  }
  sub.innerHTML = `
    <div class="dy2-stats" style="margin-bottom:8px;"><span>🔥 ${streak()} day streak</span><span>📖 ${S.entries.length} entries</span></div>
    <div class="dy2-cal"><b>${now.toLocaleDateString("en-IN", { month: "long" })} mood map</b><div class="dy2-cal-grid">${cells}</div></div>`;
}

function renderStickyHtml(entryId) {
  const notes = S.notesByEntry[entryId] || [];
  const admin = isAdmin(grp());
  const cards = notes.map(n => {
    const canDel = n.uid === uid() || admin;
    return `<div class="dy2-sticky" style="background:${esc(n.color || "#fef08a")};transform:rotate(${Number(n.rotation || 0)}deg);">
      <b>${esc(n.avatar || "")} ${esc(n.name || "Friend")}</b>
      <span>${esc(n.text)}</span>
      ${canDel ? `<button type="button" data-a="delNote" data-eid="${esc(entryId)}" data-nid="${esc(n.id)}" aria-label="Delete note">✕</button>` : ""}
    </div>`;
  }).join("");
  return `<div class="dy2-stickies">
    ${notes.length ? `<div class="dy2-sticky-grid">${cards}</div>` : `<small style="opacity:.65;">No sticky notes pinned yet — leave the first one!</small>`}
    <div class="dy2-sticky-form">
      <input type="text" id="dy2-ninp-${esc(entryId)}" maxlength="300" placeholder="Pin a short sticky note…">
      <button type="button" class="dy2-chip-btn on" data-a="addNote" data-eid="${esc(entryId)}">Pin</button>
    </div>
  </div>`;
}

function renderFeed() {
  const feed = document.getElementById("dy2-feed");
  if (!feed) return;
  if (S.tab === "grp" && !S.gid) { feed.innerHTML = ""; return; }

  const today = dayKey();
  const meUid = uid();
  const admin = isAdmin(grp());
  const q = S.search.trim().toLowerCase();

  const list = S.entries.filter(e => {
    if (S.filterMood >= 0 && Number(e.mood) !== S.filterMood) return false;
    if (S.onlySealed && !(e.seal && e.seal > today)) return false;
    if (q) {
      const hay = `${e.title || ""} ${e.text || ""} ${e.name || ""}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  if (!list.length) {
    feed.innerHTML = `<p class="dy2-empty">${S.entries.length ? "No entries match your filter." : (S.tab === "me" ? "Your first page is waiting 📖" : "No memories yet — drop the first one! 🎈")}</p>`;
    return;
  }

  feed.innerHTML = list.map((e, i) => {
    const mine = e.uid === meUid;
    const sealed = !!(e.seal && e.seal > today);
    const capsuleLocked = sealed && !mine;
    const blurLocked = !capsuleLocked && e.isLocked && !S.unlockedIds.has(e.id);
    const bg = COLORS[Number(e.color)] || COLORS[0];
    const moodEmoji = MOODS[Number(e.mood)] ?? "📝";
    const timeStr = e.ts ? new Date(e.ts).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" }) : "";

    let bodyHtml = "";
    if (capsuleLocked) {
      bodyHtml = `<div class="dy2-lock-box">💊 Time capsule · opens ${esc(fmtDay(e.seal))}</div>`;
    } else if (blurLocked) {
      bodyHtml = `<div class="dy2-lock-box" data-a="unlock" data-id="${esc(e.id)}">🔒 Locked entry · tap to peek</div>`;
    } else {
      bodyHtml = `
        ${sealed ? `<div class="dy2-badge">💊 Sealed until ${esc(fmtDay(e.seal))}</div>` : ""}
        ${e.isLocked ? `<div class="dy2-badge">🔒 Private lock (unlocked)</div>` : ""}
        ${e.title ? `<div class="dy2-title">${esc(e.title)}</div>` : ""}
        <p class="dy2-body">${esc(e.text)}</p>
        ${e.imageData && isSafeImg(e.imageData) ? `<img class="dy2-photo" src="${e.imageData}" alt="Memory photo">` : ""}`;
    }

    const canEdit = mine && !capsuleLocked;
    const canDel = mine || (S.tab === "grp" && admin);
    const noteOpen = S.openNotes.has(e.id);

    const rxHtml = S.tab === "grp" && !capsuleLocked
      ? `<div class="dy2-rx">
          ${Object.entries(REACT).map(([k, em]) => {
            const arr = e.reactions?.[k] || [];
            return `<button type="button" class="${arr.includes(meUid) ? "on" : ""}" data-a="react" data-id="${esc(e.id)}" data-k="${k}">${em}${arr.length ? " " + arr.length : ""}</button>`;
          }).join("")}
          <button type="button" data-a="toggleNotes" data-id="${esc(e.id)}">📌 Notes${(S.notesByEntry[e.id] || []).length ? ` (${S.notesByEntry[e.id].length})` : ""}</button>
        </div>`
      : "";

    return `
      <article class="dy2-note ${i % 2 ? "alt" : ""}" style="background:${bg};">
        <header>
          <span class="dy2-m">${moodEmoji}</span>
          <div>
            <b>${S.tab === "grp" ? `${esc(e.avatar || "")} ${esc(e.name || "Friend")}` : esc(fmtDay(e.day))}</b>
            <small>${S.tab === "grp" ? `${esc(fmtDay(e.day))} · ` : ""}${esc(timeStr)}</small>
          </div>
          <div class="dy2-note-acts">
            ${!capsuleLocked ? `<button type="button" class="dy2-ico" data-a="shareChat" data-id="${esc(e.id)}" title="Share to Chat">💬</button>` : ""}
            ${canEdit ? `<button type="button" class="dy2-ico" data-a="edit" data-id="${esc(e.id)}" title="Edit">✏️</button>` : ""}
            ${canDel ? `<button type="button" class="dy2-ico" data-a="del" data-id="${esc(e.id)}" title="Delete">🗑️</button>` : ""}
          </div>
        </header>
        ${bodyHtml}
        ${rxHtml}
        ${S.tab === "grp" && noteOpen ? renderStickyHtml(e.id) : ""}
      </article>`;
  }).join("");
}

function listen() {
  S.unsub?.(); S.unsub = null;
  clearNoteUnsubs();
  S.entries = [];
  S.openNotes.clear();
  S.notesByEntry = {};
  renderSub();
  renderFeed();
  if (!store().db || !uid() || (S.tab === "grp" && !S.gid)) return;

  S.unsub = onSnapshot(
    query(colRef(), orderBy("ts", "desc"), limit(120)),
    snap => {
      S.entries = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      renderSub();
      renderFeed();
    },
    err => {
      console.error("Diary load error:", err);
      const feed = document.getElementById("dy2-feed");
      if (feed) feed.innerHTML = `<p class="dy2-empty">Publish the updated firestore.rules to unlock Diary 🔧</p>`;
    }
  );
}

function setTab(t, forcedGid = null) {
  S.tab = t;
  S.editEntry = null;
  S.imageData = "";
  S.filterMood = -1;
  S.prompt = dailyPrompt(t);
  if (t === "grp") {
    S.gid = forcedGid || store().currentGroupId || S.gid || groups()[0]?.id || null;
  }
  renderComposer();
  listen();
}

async function save() {
  const root = document.getElementById("erb-diary-root");
  if (!root || !store().db || !uid()) return;
  const txt = root.querySelector("#dy2-txt").value.trim().slice(0, 3000);
  const title = root.querySelector("#dy2-title").value.trim().slice(0, 100);
  const isLocked = !!root.querySelector("#dy2-lockck")?.checked;
  const sealChecked = !!root.querySelector("#dy2-sealck")?.checked;
  const seal = sealChecked ? (root.querySelector("#dy2-sealdt")?.value || "") : "";
  const btn = root.querySelector("#dy2-save");

  if (!txt) return toast("Write something first ✍️");
  if (sealChecked && (!seal || seal <= dayKey())) return toast("Pick a future date for the time capsule 💊");

  const payload = {
    text: txt,
    title,
    mood: S.mood,
    color: S.color,
    uid: uid(),
    name: myName(),
    avatar: myAvatar(),
    day: S.editEntry?.day || dayKey(),
    ts: S.editEntry?.ts || Date.now(),
    updatedAt: Date.now(),
    seal,
    isLocked,
    ...(S.imageData && isSafeImg(S.imageData) ? { imageData: S.imageData } : {})
  };

  btn.disabled = true;
  try {
    if (S.editEntry) {
      await updateDoc(doc(colRef(), S.editEntry.id), payload);
      S.editEntry = null;
      toast("Entry updated ✨");
    } else {
      const shareIds = S.tab === "me"
        ? [...root.querySelectorAll("input[data-share-gid]:checked")].map(c => c.dataset.shareGid)
        : [];
      const batch = writeBatch(store().db);
      const personalRef = doc(colRef());
      batch.set(personalRef, { ...payload, reactions: {}, sharedGroups: shareIds });
      for (const gid of shareIds) {
        batch.set(doc(store().db, "groups", gid, "diary", personalRef.id), { ...payload, reactions: {} });
      }
      await batch.commit();
      burst();
      const n = S.tab === "me" ? Math.max(streak(), 1) : 0;
      toast(shareIds.length ? `Saved + shared to ${shareIds.length} group(s)! 🎉` : (n >= 3 ? `🔥 ${n}-day streak! ${pick(CHEERS)}` : pick(CHEERS)));
    }
    root.querySelector("#dy2-txt").value = "";
    root.querySelector("#dy2-title").value = "";
    root.querySelector("#dy2-lockck").checked = false;
    root.querySelector("#dy2-sealck").checked = false;
    root.querySelector("#dy2-sealdt").value = "";
    S.imageData = "";
    renderComposer();
  } catch (err) {
    console.error("Diary save error:", err);
    toast("Couldn't save — publish updated firestore.rules 🔧");
  }
  btn.disabled = false;
}

function openShareToChatPicker(entry) {
  if (!window.ErbiumChat) return toast("Load chat.js to share diary cards in chat 💬");
  const gs = groups();
  const frs = store().friends || [];
  if (!gs.length && !frs.length) return toast("Join a group or add a friend first!");

  const ov = document.createElement("div");
  ov.className = "dy2-pop-sheet";
  ov.innerHTML = `<div class="dy2-pop-card">
    <b style="font-size:1rem;">Share diary card to…</b>
    ${gs.map(g => `<button type="button" data-sg="${esc(g.id)}">👥 ${esc(g.name)} (Group Chat)</button>`).join("")}
    ${frs.map(f => `<button type="button" data-sf="${esc(f.uid)}">💬 ${esc(f.displayName || f.username || "Friend")} (DM)</button>`).join("")}
    <button type="button" data-cancel style="text-align:center;background:#fff;">Cancel</button>
  </div>`;
  ov.addEventListener("click", async e => {
    if (e.target === ov || e.target.hasAttribute("data-cancel")) return ov.remove();
    const gBtn = e.target.closest("[data-sg]");
    const fBtn = e.target.closest("[data-sf]");
    const cardData = {
      entryId: entry.id,
      title: entry.title || "Diary Memory",
      text: String(entry.text || "").slice(0, 220),
      mood: Number(entry.mood || 0),
      color: Number(entry.color || 0),
      day: entry.day || dayKey()
    };
    if (gBtn) {
      ov.remove();
      await window.ErbiumChat.shareDiaryCard({ scope: "group", id: gBtn.dataset.sg }, cardData);
      toast("Shared to group chat! 💬");
    } else if (fBtn) {
      ov.remove();
      await window.ErbiumChat.shareDiaryCard({ scope: "dm", uid: fBtn.dataset.sf }, cardData);
      toast("Shared in DM! 💬");
    }
  });
  document.body.appendChild(ov);
}

function toggleNotes(entryId) {
  if (S.openNotes.has(entryId)) {
    S.openNotes.delete(entryId);
    S.noteUnsubs[entryId]?.();
    delete S.noteUnsubs[entryId];
    return renderFeed();
  }
  S.openNotes.add(entryId);
  const col = collection(store().db, "groups", S.gid, "diary", entryId, "stickyNotes");
  S.noteUnsubs[entryId] = onSnapshot(col, snap => {
    S.notesByEntry[entryId] = snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (a.ts || 0) - (b.ts || 0));
    renderFeed();
  });
}

async function onClick(ev) {
  const el = ev.target.closest("[data-a]");
  if (!el) return;
  const a = el.dataset.a;
  if (a === "close") return closeModal();
  if (a === "tab") return setTab(el.dataset.v);
  if (a === "mood") { S.mood = +el.dataset.v; return renderComposer(); }
  if (a === "color") { S.color = +el.dataset.v; return renderComposer(); }
  if (a === "fmood") { S.filterMood = +el.dataset.v; return renderFeed(); }
  if (a === "toggleSealed") { S.onlySealed = !S.onlySealed; el.classList.toggle("on", S.onlySealed); return renderFeed(); }
  if (a === "dice") { ev.stopPropagation(); S.prompt = pick(PROMPTS[S.tab]); return renderComposer(); }
  if (a === "usep") { const t = document.getElementById("dy2-txt"); if (t && !t.value) { t.value = S.prompt.replace(/…$/, "") + " "; t.focus(); } return; }
  if (a === "pickImg") return document.getElementById("dy2-file")?.click();
  if (a === "clearImg") { S.imageData = ""; return renderComposer(); }
  if (a === "save") return save();
  if (a === "unlock") { S.unlockedIds.add(el.dataset.id); return renderFeed(); }
  if (a === "shareChat") { const e = S.entries.find(x => x.id === el.dataset.id); if (e) openShareToChatPicker(e); return; }
  if (a === "toggleNotes") return toggleNotes(el.dataset.id);

  if (a === "edit") {
    const e = S.entries.find(x => x.id === el.dataset.id);
    if (!e) return;
    S.editEntry = e;
    S.mood = Number(e.mood || 0);
    S.color = Number(e.color || 0);
    S.imageData = e.imageData || "";
    const root = document.getElementById("erb-diary-root");
    root.querySelector("#dy2-title").value = e.title || "";
    root.querySelector("#dy2-txt").value = e.text || "";
    root.querySelector("#dy2-lockck").checked = !!e.isLocked;
    root.querySelector("#dy2-sealck").checked = !!e.seal;
    root.querySelector("#dy2-sealdt").value = e.seal || "";
    renderComposer();
    root.querySelector("#dy2-txt").focus();
    return;
  }
  if (a === "cancelEdit") {
    S.editEntry = null;
    S.imageData = "";
    const root = document.getElementById("erb-diary-root");
    root.querySelector("#dy2-title").value = "";
    root.querySelector("#dy2-txt").value = "";
    return renderComposer();
  }
  if (a === "del") {
    if (!confirm("Delete this diary entry?")) return;
    try { await deleteDoc(doc(colRef(), el.dataset.id)); toast("Entry deleted"); }
    catch { toast("Couldn't delete entry"); }
    return;
  }
  if (a === "react") {
    const e = S.entries.find(x => x.id === el.dataset.id);
    if (!e) return;
    const k = el.dataset.k;
    const has = (e.reactions?.[k] || []).includes(uid());
    try {
      await updateDoc(doc(colRef(), e.id), { [`reactions.${k}`]: has ? arrayRemove(uid()) : arrayUnion(uid()) });
      if (!has) burst([REACT[k]]);
    } catch { toast("Couldn't react"); }
    return;
  }
  if (a === "addNote") {
    const eid = el.dataset.eid;
    const inp = document.getElementById(`dy2-ninp-${eid}`);
    const txt = inp?.value.trim().slice(0, 300);
    if (!txt) return;
    try {
      await addDoc(collection(store().db, "groups", S.gid, "diary", eid, "stickyNotes"), {
        uid: uid(),
        name: myName(),
        avatar: myAvatar(),
        text: txt,
        color: pick(STICKY_COLORS),
        rotation: Math.floor(Math.random() * 7) - 3,
        ts: Date.now()
      });
      inp.value = "";
      burst(["📌", "✨"]);
    } catch { toast("Couldn't pin sticky note"); }
    return;
  }
  if (a === "delNote") {
    try {
      await deleteDoc(doc(store().db, "groups", S.gid, "diary", el.dataset.eid, "stickyNotes", el.dataset.nid));
    } catch { toast("Couldn't remove note"); }
  }
}

/* Inline mount for Home -> Diary and Group -> Diary tabs */
function mountInline(mountEl, { scope = "me", groupId = null } = {}) {
  if (!mountEl || !uid()) return;
  injectStyles();
  const nextKey = `${uid()}:${scope}:${groupId || ""}`;
  S.inlineMode = true;
  S.mountEl = mountEl;
  renderShell(mountEl, false);
  if (S.lastContextKey !== nextKey) {
    S.lastContextKey = nextKey;
    setTab(scope, groupId);
  }
}

/* Floating modal shortcut (keeps your dock button working) */
function openModal() {
  if (!uid()) return toast("Log in to open your diary 📔");
  injectStyles();
  S.inlineMode = false;
  let ov = document.getElementById("dy2-ov");
  if (!ov) {
    ov = document.createElement("div");
    ov.id = "dy2-ov";
    ov.className = "dy2-ov";
    ov.innerHTML = `<div class="dy2-modal" id="dy2-modal-inner"></div>`;
    ov.addEventListener("click", e => { if (e.target === ov) closeModal(); });
    document.body.appendChild(ov);
  }
  ov.classList.add("show");
  document.body.classList.add("dy-lock-scroll");
  renderShell(document.getElementById("dy2-modal-inner"), true);
  const scope = store().currentGroupId ? "grp" : "me";
  setTab(scope, store().currentGroupId || null);
}

function closeModal() {
  S.unsub?.(); S.unsub = null;
  clearNoteUnsubs();
  S.lastContextKey = "";
  document.getElementById("dy2-ov")?.classList.remove("show");
  document.body.classList.remove("dy-lock-scroll");
}

function mountDock() {
  const dock = document.getElementById("switcher-dock");
  if (!dock || document.getElementById("diary-open-btn")) return;
  const b = document.createElement("button");
  b.type = "button"; b.id = "diary-open-btn";
  b.className = "picker-btn icon-only";
  b.title = "Diary"; b.setAttribute("aria-label", "Open Diary");
  b.textContent = "📔";
  b.addEventListener("click", openModal);
  dock.appendChild(b);
}

window.ErbiumDiary = { mountInline, open: openModal, close: closeModal };

window.addEventListener("erbium:rendered", e => {
  const d = e.detail || {};
  const mount = document.getElementById("erb-diary-mount");
  if (!mount || !d.me) {
    if (S.inlineMode && S.lastContextKey) {
      S.unsub?.(); S.unsub = null;
      clearNoteUnsubs();
      S.lastContextKey = "";
      S.inlineMode = false;
    }
    return;
  }
  if (d.currentGroupId && d.tab === "diary") {
    mountInline(mount, { scope: "grp", groupId: d.currentGroupId });
  } else if (!d.currentGroupId && d.homeTab === "diary") {
    mountInline(mount, { scope: "me" });
  }
});

window.addEventListener("erbium:sync", mountDock);
document.addEventListener("DOMContentLoaded", mountDock);
setTimeout(mountDock, 800);
