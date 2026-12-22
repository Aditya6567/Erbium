// chat.js — Erbium Interactive Chat Engine (Group Chat + Private 1-on-1 DMs)
import {
  collection, doc, addDoc, getDoc, setDoc, updateDoc, deleteDoc,
  onSnapshot, query, where, orderBy, limit, arrayUnion, arrayRemove, runTransaction
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const REACTS = ["🔥", "😂", "❤️", "💀", "🥹", "👍"];
const FX_LIST = [
  { cmd: "/confetti", key: "confetti", emoji: "🎉", label: "Confetti" },
  { cmd: "/shake", key: "shake", emoji: "💥", label: "Shake" },
  { cmd: "/fireworks", key: "fireworks", emoji: "🎆", label: "Fireworks" },
  { cmd: "/hearts", key: "hearts", emoji: "💖", label: "Hearts" },
  { cmd: "/matrix", key: "matrix", emoji: "💚", label: "Matrix" }
];
const THEMES = {
  default: { label: "Clean", bg: "var(--card,#ffffff)", fg: "var(--ink,#111827)", accent: "#0f766e", meBg: "#0f766e", meFg: "#ffffff", othBg: "color-mix(in srgb, var(--ink,#111827) 12%, var(--card,#ffffff))", othFg: "var(--ink,#0f172a)" },
  neon: { label: "Neon", bg: "linear-gradient(160deg,#0f172a,#1e1b4b)", fg: "#f8fafc", accent: "#22d3ee", meBg: "linear-gradient(135deg,#06b6d4,#6366f1)", meFg: "#fff", othBg: "rgba(255,255,255,.11)", othFg: "#f1f5f9" },
  cyber: { label: "Cyber", bg: "linear-gradient(160deg,#111827,#1f072d)", fg: "#f8fafc", accent: "#f43f5e", meBg: "linear-gradient(135deg,#ec4899,#8b5cf6)", meFg: "#fff", othBg: "rgba(255,255,255,.1)", othFg: "#fde68a" },
  aurora: { label: "Aurora", bg: "linear-gradient(160deg,#052e2b,#0f2942)", fg: "#ecfdf5", accent: "#34d399", meBg: "linear-gradient(135deg,#10b981,#0ea5e9)", meFg: "#fff", othBg: "rgba(255,255,255,.1)", othFg: "#ecfdf5" },
  midnight: { label: "Midnight", bg: "linear-gradient(160deg,#09090b,#18181b)", fg: "#f4f4f5", accent: "#a78bfa", meBg: "#7c3aed", meFg: "#fff", othBg: "#27272a", othFg: "#e4e4e7" },
  candy: { label: "Candy", bg: "linear-gradient(160deg,#fff1f2,#fef3c7)", fg: "#3b0764", accent: "#db2777", meBg: "linear-gradient(135deg,#ec4899,#f97316)", meFg: "#fff", othBg: "#ffffff", othFg: "#3b0764" }
};
const SOUNDS = [
  { id: "airhorn", emoji: "📣", label: "Airhorn" },
  { id: "rimshot", emoji: "🥁", label: "Ba-Dum!" },
  { id: "levelup", emoji: "🎮", label: "Level Up" },
  { id: "laser", emoji: "⚡", label: "Zap!" },
  { id: "pop", emoji: "🫧", label: "Pop" },
  { id: "tada", emoji: "🎺", label: "Tada!" }
];
const DIARY_MOODS = ["😄", "🥰", "😌", "🤩", "😴", "😢", "😡"];
const DIARY_COLORS = ["#fff3b0", "#ffd6e0", "#d6f0ff", "#d8f5d0", "#e8dcff", "#ffe3c7"];
const TOD_PROMPTS = [
  "Truth: What's the funniest typo you've ever sent?",
  "Truth: What snack can you never say no to?",
  "Truth: Who here is most likely to forget a charger?",
  "Dare: Send your most dramatic emoji combo right now!",
  "Dare: Draw the last meal you ate using the Doodle pad 🎨",
  "Dare: Start your next 2 messages with 'Honestly bro…'",
  "Truth: Best memory from this year so far?"
];

const C = {
  scope: "inbox", // "inbox" | "group" | "dm"
  activeId: null,
  activeMeta: null,
  chatsList: [],
  messages: [],
  typers: [],
  unsubList: null,
  unsubMeta: null,
  unsubMsgs: null,
  unsubTyping: null,
  seenIds: new Set(),
  msgsBooted: false,
  revealedSpoilers: new Set(),
  replyTo: null,
  editingMsg: null,
  draft: "",
  tray: "", // "" | "fx" | "sounds" | "games" | "themes"
  spoilerArmed: false,
  muted: localStorage.getItem("erb_chat_mute") === "1",
  lastTypingSent: 0,
  typingTimer: null,
  vanishTimer: null,
  lastKey: "",
  audioCtx: null
};

const store = () => window.ErbiumStore || {};
const myUid = () => store().me?.uid || "";
const myName = () => (store().profile?.displayName || store().me?.username || "User").slice(0, 40);
const myEmoji = () => (store().profile?.avatarEmoji || "").slice(0, 20);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const isSafeAudio = s => typeof s === "string" && s.length < 520000 && /^data:audio\/(webm|ogg|mp4|mpeg|aac|wav|x-m4a)(;codecs=[A-Za-z0-9.,=-]+)?;base64,[A-Za-z0-9+/=]+$/.test(s);
const isSafeImg = s => typeof s === "string" && /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(s);
const colBase = () => C.scope === "group" ? "groups" : "chats";
const dmId = (a, b) => [a, b].sort().join("_");
const otherUidOf = chat => (chat?.members || []).find(u => u !== myUid()) || "";
const activeTheme = () => {
  const k = C.scope === "group" ? (C.activeMeta?.chatTheme || "default") : (C.activeMeta?.theme || "default");
  return THEMES[k] ? k : "default";
};

function injectStyles() {
  if (document.getElementById("erb-chat-v2-css")) return;
  const st = document.createElement("style");
  st.id = "erb-chat-v2-css";
  st.textContent = `
    .ec-shell{border-radius:18px;overflow:hidden;border:1px solid rgba(125,125,140,.22);display:flex;flex-direction:column;background:var(--ec-bg,#fff);color:var(--ec-fg,#111827);box-shadow:0 10px 30px rgba(0,0,0,.1);position:relative;margin-top:10px}
    .ec-shell.vanish{box-shadow:0 0 0 2px #a855f7,0 10px 34px rgba(168,85,247,.32)}
    .ec-head{display:flex;align-items:center;gap:8px;padding:10px 12px;border-bottom:1px solid rgba(125,125,140,.2);backdrop-filter:blur(8px)}
    .ec-head-info{flex:1;min-width:0}
    .ec-head-info b{display:block;font-size:.95rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .ec-head-info small{display:block;font-size:.73rem;opacity:.75}
    .ec-hbtn{border:1px solid rgba(125,125,140,.25);background:rgba(125,125,140,.14);color:inherit;border-radius:10px;padding:6px 9px;cursor:pointer;font-size:.82rem;font-weight:700;flex:none}
    .ec-hbtn.on{background:#a855f7;color:#fff;border-color:#a855f7}
    .ec-stream{height:min(54vh,460px);overflow-y:auto;padding:12px;display:flex;flex-direction:column;gap:9px;scroll-behavior:smooth}
    .ec-row{display:flex;flex-direction:column;max-width:86%;align-self:flex-start;position:relative}
    .ec-row.me{align-self:flex-end;align-items:flex-end}
    .ec-meta{font-size:.7rem;opacity:.72;margin:0 6px 3px;display:flex;align-items:center;gap:5px}
    .ec-bub{padding:9px 12px;border-radius:16px;background:var(--ec-oth-bg,#f1f5f9);color:var(--ec-oth-fg,#0f172a);font-size:.91rem;line-height:1.42;overflow-wrap:anywhere;word-break:break-word;box-shadow:0 2px 8px rgba(0,0,0,.07);position:relative}
    .ec-row.me .ec-bub{background:var(--ec-me-bg,#0f766e);color:var(--ec-me-fg,#fff);border-bottom-right-radius:5px}
    .ec-row:not(.me) .ec-bub{border-bottom-left-radius:5px}
    .ec-bub.flash{outline:3px solid #f59e0b;transition:outline .4s}
    .ec-reply-quote{font-size:.74rem;padding:5px 8px;border-radius:9px;background:rgba(0,0,0,.14);border-left:3px solid currentColor;margin-bottom:5px;cursor:pointer;opacity:.92}
    .ec-spoiler{filter:blur(7px);background:rgba(125,125,140,.3);border-radius:8px;padding:1px 4px;cursor:pointer;user-select:none;transition:.2s}
    .ec-spoiler.open{filter:none;background:transparent;padding:0;user-select:text}
    .ec-mention{font-weight:800;text-decoration:underline;text-underline-offset:2px}
    .ec-fx-pill{display:inline-flex;align-items:center;gap:4px;font-size:.7rem;font-weight:800;padding:2px 7px;border-radius:999px;background:rgba(255,255,255,.22);border:0;color:inherit;margin-top:5px;cursor:pointer}
    .ec-rx-row{display:flex;flex-wrap:wrap;gap:4px;margin-top:3px;align-items:center}
    .ec-rx{border:1px solid rgba(125,125,140,.25);background:rgba(125,125,140,.14);color:inherit;border-radius:999px;padding:2px 7px;font-size:.75rem;font-weight:700;cursor:pointer}
    .ec-rx.on{background:var(--ec-accent,#0f766e);color:#fff;border-color:transparent}
    .ec-actions{display:flex;gap:3px;margin-top:2px;opacity:.72;align-items:center}
    .ec-act{border:0;background:transparent;color:inherit;font-size:.75rem;padding:2px 5px;cursor:pointer;border-radius:6px}
    .ec-act:hover{background:rgba(125,125,140,.2)}
    .ec-card-diary{border-radius:12px;padding:10px 12px;color:#111827;min-width:190px;max-width:260px}
    .ec-card-diary b{display:block;font-size:.88rem;margin-bottom:3px}
    .ec-card-diary p{margin:0;font-size:.8rem;white-space:pre-wrap;opacity:.88}
    .ec-card-poll{min-width:210px;max-width:280px}
    .ec-poll-q{font-weight:800;margin-bottom:7px;font-size:.9rem}
    .ec-poll-opt{position:relative;border:1.5px solid rgba(255,255,255,.35);border-radius:10px;padding:7px 9px;margin-bottom:5px;cursor:pointer;overflow:hidden;display:flex;justify-content:space-between;gap:8px;font-size:.83rem;font-weight:700;background:rgba(0,0,0,.1)}
    .ec-poll-bar{position:absolute;left:0;top:0;bottom:0;background:rgba(255,255,255,.26);transition:width .25s ease}
    .ec-poll-opt span,.ec-poll-opt b{position:relative;z-index:1}
    .ec-doodle-img{max-width:220px;border-radius:11px;display:block;background:#fff}
    .ec-sound-btn{display:inline-flex;align-items:center;gap:8px;border:0;border-radius:12px;padding:8px 12px;background:rgba(255,255,255,.22);color:inherit;font-weight:800;cursor:pointer}
    .ec-game{min-width:180px;text-align:center}
    .ec-game big{display:block;font-size:1.55rem;margin:3px 0}
    .ec-typing{padding:0 14px 6px;font-size:.76rem;opacity:.82;min-height:18px;display:flex;align-items:center;gap:5px}
    .ec-dots i{display:inline-block;width:5px;height:5px;border-radius:50%;background:currentColor;margin-right:2px;animation:ecDot 1s infinite}
    .ec-dots i:nth-child(2){animation-delay:.18s}.ec-dots i:nth-child(3){animation-delay:.36s}
    @keyframes ecDot{0%,100%{transform:translateY(0);opacity:.4}50%{transform:translateY(-4px);opacity:1}}
    .ec-bar-top{padding:6px 12px;background:rgba(125,125,140,.14);font-size:.78rem;display:flex;justify-content:space-between;align-items:center;gap:8px}
    .ec-tray{display:flex;flex-wrap:wrap;gap:6px;padding:8px 12px;border-top:1px solid rgba(125,125,140,.18);background:rgba(125,125,140,.08)}
    .ec-tray button{border:1px solid rgba(125,125,140,.25);background:rgba(255,255,255,.16);color:inherit;border-radius:999px;padding:6px 11px;font-size:.79rem;font-weight:700;cursor:pointer}
    .ec-tools{display:flex;gap:4px;padding:6px 10px 0;align-items:center;flex-wrap:wrap}
    .ec-tool{border:0;background:rgba(125,125,140,.15);color:inherit;border-radius:9px;padding:5px 8px;font-size:.82rem;cursor:pointer;font-weight:700}
    .ec-tool.on{background:#f59e0b;color:#111827}
    .ec-form{display:flex;gap:8px;padding:8px 10px 10px}
    .ec-form input{flex:1;min-width:0;border-radius:999px;border:1.5px solid rgba(125,125,140,.3);padding:10px 14px;font:inherit;font-size:.92rem;background:rgba(255,255,255,.94);color:#111827}
    .ec-send{border:0;border-radius:999px;padding:0 18px;font-weight:800;font-size:.9rem;background:var(--ec-accent,#0f766e);color:#fff;cursor:pointer}
    .ec-inbox-wrap{display:flex;flex-direction:column;gap:12px}
    .ec-friend-strip{display:flex;gap:8px;overflow-x:auto;padding:4px 2px 6px}
    .ec-fpill{flex:none;border:1px solid var(--line,rgba(0,0,0,.12));background:var(--card,#fff);color:var(--ink,#111827);border-radius:999px;padding:7px 12px;font-size:.82rem;font-weight:700;cursor:pointer;display:flex;align-items:center;gap:6px}
    .ec-dm-item{width:100%;text-align:left;border:1px solid var(--line,rgba(0,0,0,.1));background:var(--card,#fff);color:var(--ink,#111827);border-radius:14px;padding:11px 13px;display:flex;align-items:center;justify-content:space-between;gap:10px;cursor:pointer}
    .ec-dm-item b{display:block;font-size:.92rem}.ec-dm-item small{display:block;font-size:.78rem;opacity:.68;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:220px}
    .ec-vanish-pill{font-size:.66rem;padding:1px 6px;border-radius:999px;background:rgba(168,85,247,.25);font-weight:800}
    .ec-shake{animation:ecShake .55s ease}
    @keyframes ecShake{0%,100%{transform:translate(0)}15%{transform:translate(-7px,3px)}30%{transform:translate(7px,-4px)}45%{transform:translate(-6px,-2px)}60%{transform:translate(6px,3px)}75%{transform:translate(-3px,-2px)}}
    .ec-fx-layer{position:fixed;inset:0;pointer-events:none;z-index:99997;overflow:hidden}
    .ec-fx-layer i{position:absolute;font-style:normal;left:var(--x);top:var(--y,-20px);font-size:1.5rem;animation:ecFx var(--t,1.9s) ease-out var(--d,0s) forwards}
    @keyframes ecFx{to{transform:translate(var(--dx,0px),var(--dy,105vh)) rotate(var(--r,360deg));opacity:0}}
    .ec-modal-ov{position:fixed;inset:0;background:rgba(15,23,42,.6);backdrop-filter:blur(4px);z-index:9600;display:flex;align-items:center;justify-content:center;padding:12px}
    .ec-modal-card{background:#fff;color:#111827;border-radius:18px;padding:16px;width:min(400px,100%);display:flex;flex-direction:column;gap:10px;max-height:90vh;overflow-y:auto}
    .ec-modal-card input{width:100%;box-sizing:border-box;padding:9px 11px;border-radius:10px;border:1.5px solid #cbd5e1;font:inherit}
    .ec-canvas{width:100%;height:240px;border:2px solid #e2e8f0;border-radius:12px;touch-action:none;background:#ffffff;cursor:crosshair}
    .ec-row-btns{display:flex;gap:8px}.ec-row-btns button{flex:1;padding:10px;border-radius:10px;border:0;font-weight:800;cursor:pointer}
  `;
  document.head.appendChild(st);
}

/* ---------- Web Audio Soundboard (zero external MP3s) ---------- */
function playSound(id) {
  if (C.muted) return;
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!C.audioCtx) C.audioCtx = new AudioCtx();
    const ctx = C.audioCtx;
    if (ctx.state === "suspended") ctx.resume();
    const now = ctx.currentTime;
    const tone = (freq, dur, type = "sine", start = 0, vol = 0.14, endFreq = null) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type; o.frequency.setValueAtTime(freq, now + start);
      if (endFreq) o.frequency.exponentialRampToValueAtTime(endFreq, now + start + dur);
      g.gain.setValueAtTime(vol, now + start);
      g.gain.exponentialRampToValueAtTime(0.001, now + start + dur);
      o.connect(g); g.connect(ctx.destination);
      o.start(now + start); o.stop(now + start + dur);
    };
    if (id === "airhorn") { tone(440, 0.35, "sawtooth", 0, 0.12); tone(554, 0.35, "sawtooth", 0, 0.08); tone(440, 0.42, "sawtooth", 0.38, 0.12); }
    else if (id === "rimshot") { tone(190, 0.1, "triangle", 0, 0.18, 90); tone(140, 0.12, "square", 0.14, 0.12, 70); tone(950, 0.35, "sawtooth", 0.3, 0.05, 520); }
    else if (id === "levelup") { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.14, "square", i * 0.09, 0.09)); }
    else if (id === "laser") { tone(980, 0.22, "sawtooth", 0, 0.14, 140); }
    else if (id === "pop") { tone(320, 0.11, "sine", 0, 0.18, 720); }
    else if (id === "tada") { [523, 659, 784].forEach((f, i) => tone(f, 0.18, "triangle", i * 0.08, 0.14)); tone(1046, 0.42, "triangle", 0.26, 0.16); }
  } catch {}
}

/* ---------- Screen-Wide Effects ---------- */
function triggerEffect(fx) {
  if (!fx) return;
  if (fx === "shake") {
    const sh = document.querySelector(".ec-shell");
    if (sh) { sh.classList.remove("ec-shake"); void sh.offsetWidth; sh.classList.add("ec-shake"); }
    playSound("rimshot");
    return;
  }
  const layer = document.createElement("div");
  layer.className = "ec-fx-layer";
  if (fx === "confetti") {
    layer.innerHTML = Array.from({ length: 28 }, (_, i) =>
      `<i style="--x:${Math.random() * 100}%;--y:-16px;--dx:${(Math.random() * 120 - 60).toFixed(0)}px;--dy:106vh;--d:${(Math.random() * 0.4).toFixed(2)}s;--t:${(1.5 + Math.random() * 0.8).toFixed(2)}s;--r:${Math.floor(Math.random() * 720)}deg">${["🎉", "✨", "🎊", "🟡", "🟣", "🔵"][i % 6]}</i>`
    ).join("");
  } else if (fx === "hearts") {
    layer.innerHTML = Array.from({ length: 22 }, (_, i) =>
      `<i style="--x:${Math.random() * 96}%;--y:100vh;--dx:${(Math.random() * 80 - 40).toFixed(0)}px;--dy:-115vh;--d:${(Math.random() * 0.5).toFixed(2)}s;--t:2.1s;--r:${Math.floor(Math.random() * 40 - 20)}deg">${["💖", "❤️", "💕", "💗"][i % 4]}</i>`
    ).join("");
  } else if (fx === "fireworks") {
    const cx = 20 + Math.random() * 60, cy = 20 + Math.random() * 35;
    layer.innerHTML = Array.from({ length: 24 }, (_, i) => {
      const ang = (i / 24) * Math.PI * 2, dist = 120 + Math.random() * 120;
      return `<i style="--x:${cx}%;--y:${cy}%;--dx:${Math.cos(ang) * dist}px;--dy:${Math.sin(ang) * dist}px;--t:1.1s;--r:360deg">${["✨", "🎆", "⭐", "💥"][i % 4]}</i>`;
    }).join("");
  } else if (fx === "matrix") {
    layer.style.background = "rgba(0,255,100,0.06)";
    layer.innerHTML = Array.from({ length: 26 }, () =>
      `<i style="--x:${Math.random() * 98}%;--y:-20px;--dy:106vh;--d:${(Math.random() * 0.6).toFixed(2)}s;--t:1.6s;--r:0deg;color:#22c55e;font-family:monospace;font-weight:900">${Math.random() > 0.5 ? "1" : "0"}</i>`
    ).join("");
  }
  document.body.appendChild(layer);
  setTimeout(() => layer.remove(), 2500);
}

/* ---------- Cleanup & Subscriptions ---------- */
function stopActiveChat() {
  [C.unsubMeta, C.unsubMsgs, C.unsubTyping].forEach(fn => fn?.());
  C.unsubMeta = C.unsubMsgs = C.unsubTyping = null;
  clearInterval(C.vanishTimer); C.vanishTimer = null;
  C.messages = []; C.typers = []; C.seenIds.clear(); C.msgsBooted = false;
  C.replyTo = null; C.editingMsg = null; C.tray = "";
}

function subscribeInbox() {
  if (C.unsubList || !store().db || !myUid()) return;
  C.unsubList = onSnapshot(
    query(collection(store().db, "chats"), where("members", "array-contains", myUid())),
    snap => {
      C.chatsList = snap.docs
        .map(d => ({ id: d.id, ...d.data() }))
        .sort((a, b) => (b.lastMessageAt || 0) - (a.lastMessageAt || 0));
      if (C.scope === "inbox") renderInbox();
    },
    err => console.error("DM inbox error:", err)
  );
}

function subscribeActiveChat() {
  stopActiveChat();
  const { db } = store();
  if (!db || !C.activeId || !myUid()) return;

  const base = colBase();
  C.unsubMeta = onSnapshot(doc(db, base, C.activeId), snap => {
    C.activeMeta = snap.exists() ? { id: snap.id, ...snap.data() } : null;
    paintHeaderAndTheme();
  });

  C.unsubMsgs = onSnapshot(
    query(collection(db, base, C.activeId, "messages"), orderBy("createdAt", "desc"), limit(80)),
    snap => {
      const list = snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
      const fresh = [];
      for (const m of list) {
        if (!C.seenIds.has(m.id)) {
          C.seenIds.add(m.id);
          if (C.msgsBooted && m.createdAt > Date.now() - 25000) fresh.push(m);
        }
      }
      C.msgsBooted = true;
      C.messages = list;
      paintMessages();
      // Mark latest incoming DM read for checkmarks
      if (C.scope === "dm" && list.length) {
        const unread = list.filter(m => m.senderId !== myUid() && !(m.readBy || []).includes(myUid())).slice(-5);
        unread.forEach(m => {
          updateDoc(doc(db, base, C.activeId, "messages", m.id), { readBy: arrayUnion(myUid()) }).catch(() => {});
        });
      }
      fresh.forEach(m => {
        if (m.effect) triggerEffect(m.effect);
        if (m.msgType === "soundboard" && m.payload?.soundId) playSound(m.payload.soundId);
      });
    },
    err => {
      console.error("Chat messages error:", err);
      const st = document.getElementById("ec-stream");
      if (st) st.innerHTML = `<div style="text-align:center;padding:24px;opacity:.75;">Publish updated firestore.rules to activate Chat 🔧</div>`;
    }
  );

  C.unsubTyping = onSnapshot(collection(db, base, C.activeId, "typing"), snap => {
    const now = Date.now();
    C.typers = snap.docs
      .filter(d => d.id !== myUid())
      .map(d => d.data())
      .filter(t => (t.until || 0) > now)
      .map(t => t.name);
    paintTyping();
  }, () => {});

  C.vanishTimer = setInterval(() => {
    if (C.messages.some(m => m.expiresAt)) paintMessages();
  }, 15000);
}

/* ---------- Rendering ---------- */
function formatTextHtml(raw) {
  const safe = esc(raw);
  return safe.replace(/(^|\s)(@[a-zA-Z0-9_]{2,24})/g, `$1<span class="ec-mention">$2</span>`);
}

function renderMsgContent(m) {
  const t = m.msgType || "text";
  if (t === "diary_card" && m.payload) {
    const p = m.payload;
    const bg = DIARY_COLORS[Number(p.color || 0)] || DIARY_COLORS[0];
    return `<div class="ec-card-diary" style="background:${bg};">
      <b>${DIARY_MOODS[Number(p.mood || 0)] || "📔"} ${esc(p.title || "Diary Entry")}</b>
      <p>${esc(p.text || "")}</p>
      <small style="display:block;margin-top:4px;opacity:.65;">Shared diary memory · ${esc(p.day || "")}</small>
    </div>`;
  }
  if (t === "poll" && m.payload?.options) {
    const total = m.payload.options.reduce((s, o) => s + (o.votes?.length || 0), 0);
    return `<div class="ec-card-poll">
      <div class="ec-poll-q">📊 ${esc(m.payload.question || "Poll")}</div>
      ${m.payload.options.map((o, idx) => {
        const count = o.votes?.length || 0;
        const pct = total > 0 ? Math.round((count / total) * 100) : 0;
        const voted = (o.votes || []).includes(myUid());
        return `<div class="ec-poll-opt" data-ca="vote" data-mid="${esc(m.id)}" data-idx="${idx}">
          <span class="ec-poll-bar" style="width:${pct}%"></span>
          <span>${voted ? "✓ " : ""}${esc(o.label)}</span>
          <b>${count} (${pct}%)</b>
        </div>`;
      }).join("")}
      <small style="opacity:.7;">${total} total ${total === 1 ? "vote" : "votes"}</small>
    </div>`;
  }
  if (t === "voice" && isSafeAudio(m.payload?.audio)) {
    const peaks = Array.isArray(m.payload.peaks) && m.payload.peaks.length ? m.payload.peaks.slice(0, 40) : Array(30).fill(3);
    const bars = peaks.map(p => `<i style="height:${Math.round(4 + Math.max(1, Math.min(9, Number(p) || 3)) * 2.6)}px"></i>`).join("");
    const d = Math.max(1, Number(m.payload.dur) || 1);
    return `<div class="ec-voice" data-mid="${esc(m.id)}"><button type="button" class="ec-vbtn" data-vc="play" aria-label="Play voice message">▶</button><div class="ec-vwave">${bars}</div><small>${Math.floor(d / 60)}:${String(d % 60).padStart(2, "0")}</small><button type="button" class="ec-vspd" data-vc="speed" aria-label="Playback speed">1x</button></div>`;
  }
  if (t === "doodle" && m.payload?.dataUrl && isSafeImg(m.payload.dataUrl)) {
    return `<img class="ec-doodle-img" src="${m.payload.dataUrl}" alt="Doodle">${m.text ? `<div style="margin-top:4px;font-size:.82rem;">${esc(m.text)}</div>` : ""}`;
  }
  if (t === "soundboard" && m.payload) {
    return `<button type="button" class="ec-sound-btn" data-ca="playSfx" data-sid="${esc(m.payload.soundId)}">${esc(m.payload.emoji || "🔊")} ${esc(m.payload.label || "Sound")} ▶</button>`;
  }
  if (t === "game" && m.payload) {
    return `<div class="ec-game">
      <small style="opacity:.75;font-weight:700;">${esc(m.payload.title || "Mini-Game")}</small>
      <big>${esc(m.payload.result || "")}</big>
      ${m.payload.detail ? `<div style="font-size:.8rem;opacity:.88;">${esc(m.payload.detail)}</div>` : ""}
    </div>`;
  }
  const open = !m.spoiler || C.revealedSpoilers.has(m.id);
  const body = m.spoiler
    ? `<span class="ec-spoiler ${open ? "open" : ""}" data-ca="spoiler" data-mid="${esc(m.id)}">${open ? formatTextHtml(m.text) : formatTextHtml(m.text)}</span>`
    : formatTextHtml(m.text || "");
  return `<div>${body}</div>${m.effect ? `<button type="button" class="ec-fx-pill" data-ca="replayFx" data-fx="${esc(m.effect)}">✨ Replay ${esc(m.effect)}</button>` : ""}`;
}

function paintMessages() {
  const st = document.getElementById("ec-stream");
  if (!st) return;
  const nearBottom = st.scrollHeight - st.scrollTop - st.clientHeight < 120;
  const now = Date.now();
  const visible = C.messages.filter(m => !m.expiresAt || (typeof m.expiresAt === "number" ? m.expiresAt : m.expiresAt?.toMillis?.() || now + 1) > now);
  const gAdmin = C.scope === "group" && C.activeMeta && (C.activeMeta.createdBy === myUid() || (C.activeMeta.admins || []).includes(myUid()));

  if (!visible.length) {
    st.innerHTML = `<div style="text-align:center;margin:auto;opacity:.68;padding:24px;">💬 No messages yet.<br><small>Try <b>/confetti hey!</b>, <b>||secret||</b>, a poll 📊 or a doodle 🎨</small></div>`;
    return;
  }

  st.innerHTML = visible.map(m => {
    const mine = m.senderId === myUid();
    const sender = mine ? "You" : (m.senderName || "Friend");
    const tm = m.createdAt ? new Date(m.createdAt).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" }) : "";
    const expMs = m.expiresAt ? (typeof m.expiresAt === "number" ? m.expiresAt : m.expiresAt?.toMillis?.()) : 0;
    const vanishChip = expMs > now ? `<span class="ec-vanish-pill">👻 ${Math.max(1, Math.ceil((expMs - now) / 60000))}m</span>` : "";
    const readTick = mine && C.scope === "dm" ? ((m.readBy || []).length > 1 ? "✓✓" : "✓") : "";

    const rxHtml = Object.entries(m.reactions || {})
      .filter(([, arr]) => Array.isArray(arr) && arr.length)
      .map(([em, arr]) => `<button type="button" class="ec-rx ${arr.includes(myUid()) ? "on" : ""}" data-ca="rx" data-mid="${esc(m.id)}" data-em="${esc(em)}">${esc(em)} ${arr.length}</button>`)
      .join("");

    const quote = m.replyTo
      ? `<div class="ec-reply-quote" data-ca="jump" data-mid="${esc(m.replyTo.id)}"><b>${esc(m.replyTo.senderName || "Reply")}</b>: ${esc(String(m.replyTo.text || "").slice(0, 70))}</div>`
      : "";

    return `
      <div class="ec-row ${mine ? "me" : ""}" id="ec-msg-${esc(m.id)}">
        <div class="ec-meta">${esc(m.senderEmoji || "")} <span>${esc(sender)}</span> · ${esc(tm)} ${m.editedAt ? "· edited" : ""} ${vanishChip} ${readTick}</div>
        <div class="ec-bub">${quote}${renderMsgContent(m)}</div>
        ${rxHtml ? `<div class="ec-rx-row">${rxHtml}</div>` : ""}
        <div class="ec-actions">
          <button type="button" class="ec-act" data-ca="pickRx" data-mid="${esc(m.id)}" title="React">😊</button>
          <button type="button" class="ec-act" data-ca="reply" data-mid="${esc(m.id)}" title="Reply">↩</button>
          ${mine && (!m.msgType || m.msgType === "text") ? `<button type="button" class="ec-act" data-ca="edit" data-mid="${esc(m.id)}" title="Edit">✏️</button>` : ""}
          ${(mine || gAdmin) ? `<button type="button" class="ec-act" data-ca="del" data-mid="${esc(m.id)}" title="Delete">🗑️</button>` : ""}
        </div>
      </div>`;
  }).join("");

  if (nearBottom || visible.length <= 2) st.scrollTop = st.scrollHeight;
}

function paintTyping() {
  const el = document.getElementById("ec-typing");
  if (!el) return;
  el.innerHTML = C.typers.length
    ? `<span class="ec-dots"><i></i><i></i><i></i></span><span>${esc(C.typers.slice(0, 2).join(", "))} typing…</span>`
    : "";
}

function paintHeaderAndTheme() {
  const shell = document.getElementById("ec-shell");
  if (!shell) return;
  const th = THEMES[activeTheme()] || THEMES.default;
  shell.style.setProperty("--ec-bg", th.bg);
  shell.style.setProperty("--ec-fg", th.fg);
  shell.style.setProperty("--ec-accent", th.accent);
  shell.style.setProperty("--ec-me-bg", th.meBg);
  shell.style.setProperty("--ec-me-fg", th.meFg);
  shell.style.setProperty("--ec-oth-bg", th.othBg);
  shell.style.setProperty("--ec-oth-fg", th.othFg);
  shell.classList.toggle("vanish", !!C.activeMeta?.vanishMode);

  const vanishBtn = shell.querySelector('[data-ca="toggleVanish"]');
  if (vanishBtn) vanishBtn.classList.toggle("on", !!C.activeMeta?.vanishMode);

  const titleEl = shell.querySelector("#ec-title");
  const subEl = shell.querySelector("#ec-sub");
  if (!titleEl || !subEl) return;
  if (C.scope === "group") {
    titleEl.textContent = `👥 ${C.activeMeta?.name || "Group Chat"}`;
    subEl.textContent = `${C.activeMeta?.members?.length || 1} members${C.activeMeta?.vanishMode ? " · 👻 Vanish ON (5m)" : ""}`;
  } else {
    const oUid = otherUidOf(C.activeMeta);
    const prof = C.activeMeta?.memberProfiles?.[oUid] || {};
    titleEl.textContent = `${prof.emoji || "💬"} ${prof.name || "Private Chat"}`;
    subEl.textContent = C.activeMeta?.vanishMode ? "👻 Vanish Mode ON (5 min)" : "Private 1-on-1 chat";
  }
}

function paintTrayAndBar() {
  const trayEl = document.getElementById("ec-tray");
  const barEl = document.getElementById("ec-bar-top");
  if (barEl) {
    if (C.editingMsg) {
      barEl.style.display = "flex";
      barEl.innerHTML = `<span>✏️ Editing message</span><button type="button" class="ec-act" data-ca="cancelBar">✕</button>`;
    } else if (C.replyTo) {
      barEl.style.display = "flex";
      barEl.innerHTML = `<span>↩ Replying to <b>${esc(C.replyTo.senderName)}</b>: ${esc(C.replyTo.text.slice(0, 40))}</span><button type="button" class="ec-act" data-ca="cancelBar">✕</button>`;
    } else {
      barEl.style.display = "none";
      barEl.innerHTML = "";
    }
  }
  if (!trayEl) return;
  if (!C.tray) { trayEl.style.display = "none"; trayEl.innerHTML = ""; return; }
  trayEl.style.display = "flex";
  if (C.tray === "fx") {
    trayEl.innerHTML = FX_LIST.map(f => `<button type="button" data-ca="fxSend" data-cmd="${esc(f.cmd)}">${f.emoji} ${f.label}</button>`).join("");
  } else if (C.tray === "sounds") {
    trayEl.innerHTML = SOUNDS.map(s => `<button type="button" data-ca="soundSend" data-sid="${s.id}">${s.emoji} ${s.label}</button>`).join("");
  } else if (C.tray === "games") {
    trayEl.innerHTML = `
      <button type="button" data-ca="game" data-kind="flip">🪙 Coin Flip</button>
      <button type="button" data-ca="game" data-kind="roll">🎲 Roll Dice</button>
      <button type="button" data-ca="game" data-kind="tod">🔥 Truth/Dare</button>
      ${C.scope === "group" ? `<button type="button" data-ca="game" data-kind="pick">🎯 Pick Member</button>` : ""}`;
  } else if (C.tray === "themes") {
    trayEl.innerHTML = Object.entries(THEMES).map(([k, th]) => `<button type="button" data-ca="setTheme" data-theme="${k}">${activeTheme() === k ? "✓ " : ""}${th.label}</button>`).join("");
  }
}

function renderChatShell(mountEl) {
  injectStyles();
  mountEl.innerHTML = `
    <div id="erb-chat-root">
      <div class="ec-shell" id="ec-shell">
        <div class="ec-head">
          ${C.scope === "dm" ? `<button type="button" class="ec-hbtn" data-ca="backInbox">‹</button>` : ""}
          <div class="ec-head-info"><b id="ec-title">Chat</b><small id="ec-sub">Live</small></div>
          <button type="button" class="ec-hbtn" data-vc="callVoice" title="Voice call">📞</button>
          <button type="button" class="ec-hbtn" data-vc="callVideo" title="Video call">🎥</button>
          <button type="button" class="ec-hbtn" data-ca="tray" data-v="themes" title="Theme">🎨</button>
          <button type="button" class="ec-hbtn" data-ca="toggleVanish" title="Vanish mode (5 min)">👻</button>
          <button type="button" class="ec-hbtn" data-ca="toggleMute" title="Mute/Unmute SFX">${C.muted ? "🔇" : "🔊"}</button>
        </div>
        <div class="ec-stream" id="ec-stream"></div>
        <div class="ec-typing" id="ec-typing"></div>
        <div class="ec-bar-top" id="ec-bar-top" style="display:none;"></div>
        <div class="ec-tray" id="ec-tray" style="display:none;"></div>
        <div class="ec-tools">
          <button type="button" class="ec-tool" data-ca="tray" data-v="fx">⚡ FX</button>
          <button type="button" class="ec-tool" data-ca="tray" data-v="sounds">🔊 SFX</button>
          <button type="button" class="ec-tool" data-ca="tray" data-v="games">🎲 Games</button>
          <button type="button" class="ec-tool" data-ca="openPoll">📊 Poll</button>
          <button type="button" class="ec-tool" data-ca="openDoodle">🎨 Doodle</button>
          <button type="button" class="ec-tool" data-ca="openDiaryShare">📔 Diary</button>
          <button type="button" class="ec-tool ${C.spoilerArmed ? "on" : ""}" data-ca="armSpoiler">🫣 Spoiler</button>
        </div>
        <form class="ec-form" id="ec-form">
          <input type="text" id="ec-inp" maxlength="1000" placeholder="Message, /confetti, /roll, ||secret||…" autocomplete="off" value="${esc(C.draft)}">
          <button type="button" class="ec-mic" data-vc="rec" title="Voice message" aria-label="Record voice message">🎤</button>
          <button type="submit" class="ec-send">Send</button>
        </form>
      </div>
    </div>`;

  const root = mountEl.querySelector("#erb-chat-root");
  root.addEventListener("click", onChatClick);
  root.querySelector("#ec-form").addEventListener("submit", e => { e.preventDefault(); sendText(); });
  root.querySelector("#ec-inp").addEventListener("input", e => {
    C.draft = e.target.value;
    notifyTyping();
  });

  paintHeaderAndTheme();
  paintMessages();
  paintTyping();
  paintTrayAndBar();
}

function renderInbox() {
  const mountEl = document.getElementById("erb-chat-mount");
  if (!mountEl || C.scope !== "inbox") return;
  injectStyles();
  const friends = store().friends || [];

  mountEl.innerHTML = `
    <div id="erb-chat-root" class="ec-inbox-wrap">
      <div class="panel" style="padding:12px;">
        <b style="display:block;margin-bottom:6px;font-size:.9rem;">Start a Private Chat</b>
        ${friends.length
          ? `<div class="ec-friend-strip">${friends.map(f => `<button type="button" class="ec-fpill" data-ca="openDM" data-uid="${esc(f.uid)}">${esc(f.avatarEmoji || "💬")} ${esc(f.displayName || f.username || "Friend")}</button>`).join("")}</div>`
          : `<small style="opacity:.7;">Add friends in the Friends tab to start 1-on-1 chats with effects, polls &amp; doodles!</small>`}
      </div>
      <h3 class="sub" style="margin:4px 0;">Private Messages (${C.chatsList.length})</h3>
      ${C.chatsList.length
        ? C.chatsList.map(ch => {
            const oUid = otherUidOf(ch);
            const prof = ch.memberProfiles?.[oUid] || {};
            const tm = ch.lastMessageAt ? new Date(ch.lastMessageAt).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" }) : "";
            return `<button type="button" class="ec-dm-item" data-ca="openChatDoc" data-id="${esc(ch.id)}">
              <div style="display:flex;align-items:center;gap:10px;min-width:0;">
                <span style="font-size:1.4rem;">${esc(prof.emoji || "💬")}</span>
                <div style="min-width:0;"><b>${esc(prof.name || "Friend")}${ch.vanishMode ? " 👻" : ""}</b><small>${esc(ch.lastMessage || "Say hi!")}</small></div>
              </div>
              <small style="opacity:.65;flex:none;">${esc(tm)}</small>
            </button>`;
          }).join("")
        : `<div class="empty"><div class="big">💬</div><b>No private chats yet</b>Tap any friend above to start a crazy chat!</div>`}
    </div>`;

  mountEl.querySelector("#erb-chat-root").addEventListener("click", e => {
    const dmBtn = e.target.closest("[data-ca='openDM']");
    const docBtn = e.target.closest("[data-ca='openChatDoc']");
    if (dmBtn) openPrivateWith(dmBtn.dataset.uid);
    else if (docBtn) {
      const ch = C.chatsList.find(x => x.id === docBtn.dataset.id);
      if (!ch) return;
      C.scope = "dm";
      C.activeId = ch.id;
      C.activeMeta = ch;
      C.lastKey = `dm:${ch.id}`;
      renderChatShell(mountEl);
      subscribeActiveChat();
    }
  });
}

/* ---------- Actions ---------- */
function notifyTyping() {
  const { db } = store();
  if (!db || !C.activeId || !myUid()) return;
  const now = Date.now();
  const ref = doc(db, colBase(), C.activeId, "typing", myUid());
  if (now - C.lastTypingSent > 2800) {
    C.lastTypingSent = now;
    setDoc(ref, { name: myName(), until: now + 4500 }).catch(() => {});
  }
  clearTimeout(C.typingTimer);
  C.typingTimer = setTimeout(() => { deleteDoc(ref).catch(() => {}); }, 3500);
}

async function pushMessage({ msgType = "text", text = "", payload = null, effect = null, spoiler = false, preview = "" }) {
  const { db } = store();
  if (!db || !C.activeId || !myUid()) return;
  const base = colBase();
  const expiresAt = C.activeMeta?.vanishMode ? Date.now() + 5 * 60 * 1000 : null;
  const docData = {
    senderId: myUid(),
    senderName: myName(),
    senderEmoji: myEmoji(),
    msgType,
    text: String(text || "").slice(0, 1000),
    effect: effect || null,
    spoiler: !!spoiler,
    replyTo: C.replyTo ? { id: C.replyTo.id, senderName: C.replyTo.senderName, text: C.replyTo.text.slice(0, 80) } : null,
    payload: payload || null,
    reactions: {},
    readBy: [myUid()],
    expiresAt,
    createdAt: Date.now()
  };
  await addDoc(collection(db, base, C.activeId, "messages"), docData);
  await updateDoc(doc(db, base, C.activeId), {
    lastMessage: (preview || (spoiler ? "🫣 Spoiler message" : text)).slice(0, 180),
    lastMessageAt: Date.now()
  }).catch(() => {});
  clearTimeout(C.typingTimer);
  deleteDoc(doc(db, base, C.activeId, "typing", myUid())).catch(() => {});
  C.replyTo = null;
  paintTrayAndBar();
}

async function runGame(kind, extra = "") {
  if (kind === "flip") {
    const res = Math.random() > 0.5 ? "🪙 HEADS" : "🪙 TAILS";
    await pushMessage({ msgType: "game", text: res, payload: { kind, title: "Coin Flip", result: res, detail: `${myName()} flipped a coin` }, preview: `🎲 Coin Flip: ${res}` });
  } else if (kind === "roll") {
    const sides = Math.min(100, Math.max(2, parseInt(extra, 10) || 6));
    const num = 1 + Math.floor(Math.random() * sides);
    await pushMessage({ msgType: "game", text: `Rolled ${num}`, payload: { kind, title: `Dice Roll (d${sides})`, result: `🎲 ${num}`, detail: `${myName()} rolled out of ${sides}` }, preview: `🎲 Rolled ${num}` });
  } else if (kind === "tod") {
    const q = TOD_PROMPTS[Math.floor(Math.random() * TOD_PROMPTS.length)];
    await pushMessage({ msgType: "game", text: q, payload: { kind, title: "Truth or Dare", result: "🔥", detail: q }, preview: `🔥 ${q}` });
  } else if (kind === "pick" && C.scope === "group") {
    const members = C.activeMeta?.members || [myUid()];
    const chosen = members[Math.floor(Math.random() * members.length)];
    const nm = C.activeMeta?.memberNames?.[chosen] || (chosen === myUid() ? myName() : "Member");
    await pushMessage({ msgType: "game", text: nm, payload: { kind, title: "Random Picker", result: `🎯 ${nm}`, detail: "The wheel has spoken!" }, preview: `🎯 Picked: ${nm}` });
  }
}

async function sendText() {
  const inp = document.getElementById("ec-inp");
  let raw = (inp?.value ?? C.draft).trim();
  if (!raw) return;

  if (C.editingMsg) {
    const msgId = C.editingMsg.id;
    C.editingMsg = null; C.draft = ""; if (inp) inp.value = "";
    paintTrayAndBar();
    await updateDoc(doc(store().db, colBase(), C.activeId, "messages", msgId), { text: raw.slice(0, 1000), editedAt: Date.now() }).catch(() => {});
    return;
  }

  C.draft = ""; if (inp) inp.value = "";
  const low = raw.toLowerCase();
  if (low === "/flip") return runGame("flip");
  if (low.startsWith("/roll")) return runGame("roll", raw.slice(5).trim());
  if (low === "/tod") return runGame("tod");
  if (low === "/pick" && C.scope === "group") return runGame("pick");

  let effect = null, spoiler = C.spoilerArmed;
  C.spoilerArmed = false;
  document.querySelector('[data-ca="armSpoiler"]')?.classList.remove("on");

  for (const fx of FX_LIST) {
    if (low.startsWith(fx.cmd)) {
      effect = fx.key;
      raw = raw.slice(fx.cmd.length).trim() || `${fx.emoji} ${fx.label}!`;
      break;
    }
  }
  if (raw.startsWith("||") && raw.endsWith("||") && raw.length > 4) {
    spoiler = true;
    raw = raw.slice(2, -2);
  }
  await pushMessage({ msgType: "text", text: raw, effect, spoiler });
}

/* ---------- Modals: Poll, Doodle, Diary Share ---------- */
function openPollModal() {
  const ov = document.createElement("div");
  ov.className = "ec-modal-ov";
  ov.innerHTML = `<div class="ec-modal-card">
    <b style="font-size:1rem;">📊 Create Live Poll</b>
    <input id="ec-pq" maxlength="140" placeholder="Ask a question…">
    <input class="ec-po" maxlength="60" placeholder="Option 1">
    <input class="ec-po" maxlength="60" placeholder="Option 2">
    <input class="ec-po" maxlength="60" placeholder="Option 3 (optional)">
    <input class="ec-po" maxlength="60" placeholder="Option 4 (optional)">
    <div class="ec-row-btns">
      <button type="button" data-x style="background:#e2e8f0;color:#111827;">Cancel</button>
      <button type="button" data-ok style="background:#0f766e;color:#fff;">Post Poll</button>
    </div>
  </div>`;
  ov.addEventListener("click", async e => {
    if (e.target === ov || e.target.hasAttribute("data-x")) return ov.remove();
    if (e.target.hasAttribute("data-ok")) {
      const q = ov.querySelector("#ec-pq").value.trim();
      const opts = [...ov.querySelectorAll(".ec-po")].map(i => i.value.trim()).filter(Boolean);
      if (!q || opts.length < 2) return;
      ov.remove();
      await pushMessage({
        msgType: "poll",
        text: q,
        payload: { question: q, options: opts.map(label => ({ label, votes: [] })) },
        preview: `📊 Poll: ${q}`
      });
    }
  });
  document.body.appendChild(ov);
}

function openDoodleModal() {
  const colors = ["#0f172a", "#ef4444", "#3b82f6", "#10b981", "#f59e0b", "#a855f7", "#ec4899"];
  let color = colors[0], drawing = false, size = 4;
  const ov = document.createElement("div");
  ov.className = "ec-modal-ov";
  ov.innerHTML = `<div class="ec-modal-card">
    <b style="font-size:1rem;">🎨 Quick Doodle</b>
    <canvas class="ec-canvas" id="ec-cv" width="600" height="360"></canvas>
    <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
      ${colors.map(c => `<button type="button" data-col="${c}" style="width:26px;height:26px;border-radius:50%;border:2px solid #cbd5e1;background:${c};cursor:pointer;"></button>`).join("")}
      <button type="button" data-clr style="margin-left:auto;border:1px solid #cbd5e1;background:#f8fafc;border-radius:8px;padding:4px 9px;cursor:pointer;font-weight:700;">Clear</button>
    </div>
    <input id="ec-dcap" maxlength="80" placeholder="Caption (optional)">
    <div class="ec-row-btns">
      <button type="button" data-x style="background:#e2e8f0;color:#111827;">Cancel</button>
      <button type="button" data-ok style="background:#7c3aed;color:#fff;">Send Doodle</button>
    </div>
  </div>`;
  document.body.appendChild(ov);

  const cv = ov.querySelector("#ec-cv"), ctx = cv.getContext("2d");
  ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, cv.width, cv.height);
  const pt = e => {
    const r = cv.getBoundingClientRect();
    const src = e.touches ? e.touches[0] : e;
    return { x: ((src.clientX - r.left) / r.width) * cv.width, y: ((src.clientY - r.top) / r.height) * cv.height };
  };
  const start = e => { drawing = true; const p = pt(e); ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.strokeStyle = color; ctx.lineWidth = size; ctx.lineCap = "round"; ctx.lineJoin = "round"; e.preventDefault(); };
  const move = e => { if (!drawing) return; const p = pt(e); ctx.lineTo(p.x, p.y); ctx.stroke(); e.preventDefault(); };
  const stop = () => { drawing = false; };
  cv.addEventListener("pointerdown", start); cv.addEventListener("pointermove", move); window.addEventListener("pointerup", stop);

  ov.addEventListener("click", async e => {
    const cBtn = e.target.closest("[data-col]");
    if (cBtn) { color = cBtn.dataset.col; return; }
    if (e.target.hasAttribute("data-clr")) { ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, cv.width, cv.height); return; }
    if (e.target === ov || e.target.hasAttribute("data-x")) { window.removeEventListener("pointerup", stop); return ov.remove(); }
    if (e.target.hasAttribute("data-ok")) {
      let q = 0.72, url = cv.toDataURL("image/jpeg", q);
      while (url.length > 380000 && q > 0.3) { q -= 0.1; url = cv.toDataURL("image/jpeg", q); }
      const cap = ov.querySelector("#ec-dcap").value.trim();
      window.removeEventListener("pointerup", stop);
      ov.remove();
      await pushMessage({ msgType: "doodle", text: cap, payload: { dataUrl: url }, preview: "🎨 Sent a doodle" });
    }
  });
}

async function openDiaryShareModal() {
  const { db } = store();
  if (!db || !myUid()) return;
  const ov = document.createElement("div");
  ov.className = "ec-modal-ov";
  ov.innerHTML = `<div class="ec-modal-card"><b>📔 Share a Diary Entry</b><div id="ec-dlist">Loading…</div><button type="button" data-x style="padding:9px;border-radius:10px;border:0;background:#e2e8f0;font-weight:700;cursor:pointer;">Cancel</button></div>`;
  ov.addEventListener("click", e => { if (e.target === ov || e.target.hasAttribute("data-x")) ov.remove(); });
  document.body.appendChild(ov);
  try {
    const snap = await new Promise((res, rej) => {
      const u = onSnapshot(query(collection(db, "users", myUid(), "diary"), orderBy("ts", "desc"), limit(15)), s => { u(); res(s); }, err => { u(); rej(err); });
    });
    const list = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    const box = ov.querySelector("#ec-dlist");
    if (!list.length) { box.textContent = "No diary entries yet!"; return; }
    box.innerHTML = list.map((e, i) => `<button type="button" data-di="${i}" style="width:100%;text-align:left;padding:9px;border-radius:10px;border:1px solid #e2e8f0;background:${DIARY_COLORS[Number(e.color || 0)] || "#fff3b0"};color:#111827;margin-bottom:6px;cursor:pointer;font-weight:700;">${DIARY_MOODS[Number(e.mood || 0)] || "📔"} ${esc(e.title || e.text.slice(0, 42))}</button>`).join("");
    box.addEventListener("click", async ev => {
      const b = ev.target.closest("[data-di]");
      if (!b) return;
      const e = list[+b.dataset.di];
      ov.remove();
      await pushMessage({
        msgType: "diary_card",
        text: e.title || "Shared diary entry",
        payload: { entryId: e.id, title: e.title || "Diary Entry", text: String(e.text || "").slice(0, 220), mood: Number(e.mood || 0), color: Number(e.color || 0), day: e.day || "" },
        preview: `📔 Diary: ${e.title || e.text.slice(0, 30)}`
      });
    });
  } catch { ov.querySelector("#ec-dlist").textContent = "Could not load diary entries."; }
}

/* ---------- Click Handler ---------- */
async function onChatClick(ev) {
  const el = ev.target.closest("[data-ca]");
  if (!el) return;
  const a = el.dataset.ca;
  const { db } = store();

  if (a === "backInbox") {
    stopActiveChat();
    C.scope = "inbox"; C.activeId = null; C.lastKey = "inbox";
    return renderInbox();
  }
  if (a === "tray") {
    C.tray = C.tray === el.dataset.v ? "" : el.dataset.v;
    return paintTrayAndBar();
  }
  if (a === "toggleMute") {
    C.muted = !C.muted;
    localStorage.setItem("erb_chat_mute", C.muted ? "1" : "0");
    el.textContent = C.muted ? "🔇" : "🔊";
    return;
  }
  if (a === "toggleVanish") {
    const next = !C.activeMeta?.vanishMode;
    await updateDoc(doc(db, colBase(), C.activeId), { vanishMode: next }).catch(() => {});
    return;
  }
  if (a === "setTheme") {
    const th = el.dataset.theme;
    const field = C.scope === "group" ? "chatTheme" : "theme";
    C.tray = ""; paintTrayAndBar();
    await updateDoc(doc(db, colBase(), C.activeId), { [field]: th }).catch(() => {});
    return;
  }
  if (a === "armSpoiler") { C.spoilerArmed = !C.spoilerArmed; el.classList.toggle("on", C.spoilerArmed); return; }
  if (a === "spoiler") { const id = el.dataset.mid; C.revealedSpoilers.has(id) ? C.revealedSpoilers.delete(id) : C.revealedSpoilers.add(id); return paintMessages(); }
  if (a === "replayFx") return triggerEffect(el.dataset.fx);
  if (a === "playSfx") return playSound(el.dataset.sid);
  if (a === "fxSend") {
    C.tray = ""; paintTrayAndBar();
    const inp = document.getElementById("ec-inp");
    if (inp) { inp.value = `${el.dataset.cmd} ${inp.value}`.trim() + " "; inp.focus(); }
    return;
  }
  if (a === "soundSend") {
    const s = SOUNDS.find(x => x.id === el.dataset.sid);
    C.tray = ""; paintTrayAndBar();
    if (s) await pushMessage({ msgType: "soundboard", text: s.label, payload: { soundId: s.id, emoji: s.emoji, label: s.label }, preview: `${s.emoji} ${s.label}` });
    return;
  }
  if (a === "game") { C.tray = ""; paintTrayAndBar(); return runGame(el.dataset.kind); }
  if (a === "openPoll") return openPollModal();
  if (a === "openDoodle") return openDoodleModal();
  if (a === "openDiaryShare") return openDiaryShareModal();
  if (a === "cancelBar") { C.replyTo = null; C.editingMsg = null; return paintTrayAndBar(); }
  if (a === "jump") {
    const target = document.getElementById(`ec-msg-${el.dataset.mid}`);
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "center" });
      const b = target.querySelector(".ec-bub");
      if (b) { b.classList.add("flash"); setTimeout(() => b.classList.remove("flash"), 1200); }
    }
    return;
  }
  if (a === "reply") {
    const m = C.messages.find(x => x.id === el.dataset.mid);
    if (m) { C.replyTo = { id: m.id, senderName: m.senderName || "Friend", text: m.text || `[${m.msgType}]` }; C.editingMsg = null; paintTrayAndBar(); document.getElementById("ec-inp")?.focus(); }
    return;
  }
  if (a === "edit") {
    const m = C.messages.find(x => x.id === el.dataset.mid);
    if (m) { C.editingMsg = m; C.replyTo = null; const inp = document.getElementById("ec-inp"); if (inp) { inp.value = m.text || ""; inp.focus(); } paintTrayAndBar(); }
    return;
  }
  if (a === "del") {
    if (confirm("Delete this message?")) await deleteDoc(doc(db, colBase(), C.activeId, "messages", el.dataset.mid)).catch(() => {});
    return;
  }
  if (a === "pickRx") {
    const ov = document.createElement("div");
    ov.className = "ec-modal-ov";
    ov.innerHTML = `<div class="ec-modal-card" style="width:auto;flex-direction:row;gap:8px;">${REACTS.map(r => `<button type="button" data-r="${r}" style="font-size:1.5rem;border:0;background:#f1f5f9;border-radius:12px;padding:8px 10px;cursor:pointer;">${r}</button>`).join("")}</div>`;
    ov.addEventListener("click", async e => {
      const rb = e.target.closest("[data-r]");
      ov.remove();
      if (rb) await toggleRx(el.dataset.mid, rb.dataset.r);
    });
    document.body.appendChild(ov);
    return;
  }
  if (a === "rx") return toggleRx(el.dataset.mid, el.dataset.em);
  if (a === "vote") {
    const msgId = el.dataset.mid, idx = +el.dataset.idx;
    const ref = doc(db, colBase(), C.activeId, "messages", msgId);
    await runTransaction(db, async tx => {
      const snap = await tx.get(ref);
      if (!snap.exists()) return;
      const opts = snap.data().payload?.options;
      if (!Array.isArray(opts)) return;
      const next = opts.map((o, i) => {
        const set = new Set(o.votes || []);
        if (i === idx) set.has(myUid()) ? set.delete(myUid()) : set.add(myUid());
        else set.delete(myUid());
        return { label: o.label, votes: Array.from(set) };
      });
      tx.update(ref, { "payload.options": next });
    }).catch(() => {});
  }
}

async function toggleRx(mid, em) {
  const m = C.messages.find(x => x.id === mid);
  if (!m) return;
  const has = (m.reactions?.[em] || []).includes(myUid());
  await updateDoc(doc(store().db, colBase(), C.activeId, "messages", mid), {
    [`reactions.${em}`]: has ? arrayRemove(myUid()) : arrayUnion(myUid())
  }).catch(() => {});
}

/* ---------- Public API ---------- */
async function ensurePrivateDoc(targetUid) {
  const { db, fetchUserCached } = store();
  const chatId = dmId(myUid(), targetUid);
  const ref = doc(db, "chats", chatId);
  let exists = false;
  try { exists = (await getDoc(ref)).exists(); } catch {}
  if (!exists) {
    const other = await fetchUserCached(targetUid);
    await setDoc(ref, {
      type: "private",
      members: [myUid(), targetUid],
      memberProfiles: {
        [myUid()]: { name: myName(), emoji: myEmoji() },
        [targetUid]: { name: (other.displayName || other.username || "Friend").slice(0, 40), emoji: (other.avatarEmoji || "").slice(0, 20) }
      },
      theme: "neon",
      vanishMode: false,
      lastMessage: "",
      lastMessageAt: Date.now(),
      createdAt: Date.now()
    });
  }
  return chatId;
}

async function openPrivateWith(targetUid) {
  if (!targetUid || !myUid() || targetUid === myUid()) return;
  const chatId = await ensurePrivateDoc(targetUid);
  C.scope = "dm";
  C.activeId = chatId;
  C.lastKey = `dm:${chatId}`;
  const mount = document.getElementById("erb-chat-mount");
  if (mount) { renderChatShell(mount); subscribeActiveChat(); }
}

async function shareDiaryCard(target, cardData) {
  const { db } = store();
  if (!db || !myUid()) return;
  const isGrp = target.scope === "group";
  const base = isGrp ? "groups" : "chats";
  const targetId = isGrp ? target.id : await ensurePrivateDoc(target.uid);
  await addDoc(collection(db, base, targetId, "messages"), {
    senderId: myUid(),
    senderName: myName(),
    senderEmoji: myEmoji(),
    msgType: "diary_card",
    text: cardData.title || "Diary Entry",
    effect: "confetti",
    spoiler: false,
    replyTo: null,
    payload: cardData,
    reactions: {},
    readBy: [myUid()],
    expiresAt: null,
    createdAt: Date.now()
  });
  await updateDoc(doc(db, base, targetId), {
    lastMessage: `📔 ${cardData.title || "Diary Memory"}`.slice(0, 180),
    lastMessageAt: Date.now()
  }).catch(() => {});
}

window.ErbiumChat = {
  openPrivateWith, shareDiaryCard, pushMessage,
  ctx: () => ({ scope: C.scope, id: C.activeId, meta: C.activeMeta }),
  getMessage: id => C.messages.find(m => m.id === id)
};

window.addEventListener("erbium:rendered", e => {
  const d = e.detail || {};
  const mount = document.getElementById("erb-chat-mount");
  if (!mount || !d.me) {
    if (C.lastKey) { stopActiveChat(); C.lastKey = ""; }
    return;
  }
  subscribeInbox();

  if (d.currentGroupId && d.tab === "chat") {
    const key = `group:${d.currentGroupId}`;
    C.scope = "group"; C.activeId = d.currentGroupId;
    renderChatShell(mount);
    if (C.lastKey !== key) { C.lastKey = key; subscribeActiveChat(); }
  } else if (!d.currentGroupId && d.homeTab === "chats") {
    if (C.scope === "dm" && C.activeId) {
      renderChatShell(mount);
    } else {
      C.scope = "inbox"; C.activeId = null; C.lastKey = "inbox";
      renderInbox();
    }
  }
});
