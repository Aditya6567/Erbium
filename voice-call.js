// voice-call.js — Erbium voice notes + 1-to-1 voice/video calls (WebRTC, signalling through Firestore)
// Load AFTER chat.js:  <script type="module" src="/voice-call.js"></script>
import { collection, doc, setDoc, updateDoc, deleteDoc, getDoc, getDocs, addDoc, onSnapshot }
  from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const store = () => window.ErbiumStore || {};
const uid = () => store().me?.uid || "";
const myName = () => (store().profile?.displayName || store().me?.username || "Friend").slice(0, 40);
const myEmoji = () => (store().profile?.avatarEmoji || "").slice(0, 20);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const $ = s => document.querySelector(s);
const fmt = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const SAFE_AUDIO = /^data:audio\/(webm|ogg|mp4|mpeg|aac|wav|x-m4a)(;codecs=[A-Za-z0-9.,=-]+)?;base64,[A-Za-z0-9+/=]+$/;
const MAX_REC = 60;       // seconds per voice note
const MAX_B64 = 480000;   // keeps a message well under Firestore's 1 MB document limit
// Add your own TURN server for calls on strict mobile networks:  window.ERBIUM_ICE_SERVERS = [{urls:"stun:..."},{urls:"turn:...",username:"..",credential:".."}]
const iceServers = () => [
  { urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302"] },
  {
    urls: [
      "turn:global.relay.metered.ca:80",
      "turn:global.relay.metered.ca:443",
      "turns:global.relay.metered.ca:443?transport=tcp"
    ],
    username: "aa4b5491216f38515c77e7cc",
    credential: "/jJyetjnLjeMheNA"
  }
];

/* ---------------- styles ---------------- */
(function css() {
  const st = document.createElement("style");
  st.textContent = `
  .ec-mic{flex:none;border:0;border-radius:999px;width:42px;background:rgba(125,125,140,.2);color:inherit;font-size:1.1rem;cursor:pointer}
  .ec-rec{display:flex;align-items:center;gap:10px;padding:8px 12px;border-top:1px solid rgba(125,125,140,.22)}
  .ec-rec button{border:0;border-radius:999px;width:40px;height:40px;font-size:1.05rem;cursor:pointer;background:rgba(125,125,140,.22);color:inherit}
  .ec-rec .ec-rec-send{background:#16a34a;color:#fff}
  .ec-rec-dot{width:11px;height:11px;border-radius:50%;background:#ef4444;animation:vcBlink 1s infinite}
  .ec-rec b{min-width:42px;font-variant-numeric:tabular-nums}
  .ec-rec-lvl{flex:1;height:8px;border-radius:99px;background:rgba(125,125,140,.25);overflow:hidden}
  .ec-rec-lvl i{display:block;height:100%;width:6%;background:#ef4444;border-radius:99px;transition:width .1s}
  .ec-voice{display:flex;align-items:center;gap:8px;min-width:210px}
  .ec-vbtn{flex:none;width:34px;height:34px;border-radius:50%;border:0;cursor:pointer;background:rgba(255,255,255,.28);color:inherit;font-size:.95rem}
  .ec-vwave{flex:1;display:flex;align-items:center;gap:2px;height:30px}
  .ec-vwave i{display:block;width:3px;border-radius:2px;background:currentColor;opacity:.4}
  .ec-vwave i.on{opacity:1}
  .ec-voice small{font-size:.72rem;opacity:.85;min-width:30px;text-align:right}
  .ec-vspd{flex:none;border:0;border-radius:999px;padding:2px 7px;font-size:.7rem;font-weight:800;cursor:pointer;background:rgba(255,255,255,.28);color:inherit}
  @keyframes vcBlink{50%{opacity:.25}}
  .vc-ov,.vc-inc,.vc-pick{position:fixed;inset:0;z-index:100100;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;background:#0b1220;color:#fff;font-family:inherit}
  .vc-pick{background:rgba(5,8,15,.72);backdrop-filter:blur(4px)}
  .vc-pick>div{background:#fff;color:#111827;border-radius:18px;padding:16px;width:min(340px,92vw);display:grid;gap:8px}
  .vc-pick button{border:1px solid rgba(0,0,0,.12);background:#f3f4f6;color:#111827;border-radius:12px;padding:12px;font:inherit;font-weight:700;text-align:left;cursor:pointer}
  .vc-top{display:flex;flex-direction:column;align-items:center;gap:6px;z-index:2;text-shadow:0 2px 10px #0008}
  .vc-av{width:110px;height:110px;border-radius:50%;display:grid;place-items:center;font-size:3.2rem;background:#1f2a44;animation:vcPulse 1.8s infinite}
  .vc-top b{font-size:1.4rem}.vc-top small{opacity:.8}
  .vc-ov.video .vc-av{width:64px;height:64px;font-size:1.8rem;animation:none}
  .vc-ov.video .vc-top{position:absolute;top:22px;left:0;right:0}
  .vc-remote{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;background:#000}
  .vc-hidden{position:absolute;width:1px;height:1px;opacity:0;pointer-events:none}
  .vc-local{position:absolute;right:14px;bottom:120px;width:110px;height:150px;object-fit:cover;border-radius:14px;border:2px solid #fff6;background:#111;z-index:3;transform:scaleX(-1)}
  .vc-bar{position:absolute;bottom:32px;display:flex;gap:18px;z-index:4}
  .vc-bar button,.vc-inc button.vc-round{width:62px;height:62px;border-radius:50%;border:0;font-size:1.5rem;cursor:pointer;background:#ffffff26;color:#fff}
  .vc-bar button.off{background:#fff;color:#111}
  .vc-hang,.vc-decline{background:#ef4444!important}.vc-hang{transform:rotate(135deg)}
  .vc-accept{background:#16a34a!important;animation:vcPulse 1.2s infinite}
  .vc-inc .vc-row{display:flex;gap:56px;margin-top:20px}
  .vc-toast{position:fixed;left:50%;bottom:90px;transform:translateX(-50%);background:#111827;color:#fff;padding:10px 16px;border-radius:999px;font-weight:700;font-size:.85rem;z-index:100200;max-width:90vw;text-align:center}
  @keyframes vcPulse{0%{box-shadow:0 0 0 0 #6366f180}70%{box-shadow:0 0 0 24px #6366f100}100%{box-shadow:0 0 0 0 #6366f100}}`;
  document.head.appendChild(st);
})();

function toast(msg) {
  const t = document.createElement("div"); t.className = "vc-toast"; t.textContent = msg;
  document.body.appendChild(t); setTimeout(() => t.remove(), 3200);
}

/* ---------------- voice notes ---------------- */
const R = { rec: null, stream: null, chunks: [], t0: 0, timer: null, samples: [], ctx: null, an: null, cancelled: false };

async function startRec() {
  if (R.rec) return;
  const shell = $("#ec-shell"); if (!shell) return;
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) return toast("Voice notes aren't supported in this browser");
  try { R.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
  catch { return toast("Allow microphone access to send voice notes 🎤"); }
  const mime = ["audio/webm;codecs=opus", "audio/mp4", "audio/ogg;codecs=opus", "audio/webm"].find(m => MediaRecorder.isTypeSupported(m)) || "";
  R.rec = new MediaRecorder(R.stream, { ...(mime ? { mimeType: mime } : {}), audioBitsPerSecond: 24000 });
  R.chunks = []; R.samples = []; R.cancelled = false;
  R.rec.ondataavailable = e => { if (e.data.size) R.chunks.push(e.data); };
  R.rec.onstop = finishRec;
  try {
    R.ctx = new (window.AudioContext || window.webkitAudioContext)();
    const src = R.ctx.createMediaStreamSource(R.stream); R.an = R.ctx.createAnalyser(); R.an.fftSize = 256; src.connect(R.an);
  } catch { R.an = null; }
  R.rec.start(250); R.t0 = Date.now();
  const bar = document.createElement("div"); bar.className = "ec-rec"; bar.id = "ec-rec";
  bar.innerHTML = `<button type="button" data-vc="recCancel" title="Discard">🗑️</button><i class="ec-rec-dot"></i><b id="ec-rec-t">0:00</b>
    <span class="ec-rec-lvl"><i id="ec-rec-l"></i></span><button type="button" class="ec-rec-send" data-vc="recSend" title="Send">➤</button>`;
  const form = shell.querySelector(".ec-form"); form.style.display = "none"; form.before(bar);
  R.timer = setInterval(() => {
    const secs = (Date.now() - R.t0) / 1000, t = $("#ec-rec-t");
    if (!$("#ec-rec")) return stopRec(true);              // chat was repainted/closed
    if (t) t.textContent = fmt(secs);
    if (R.an) {
      const buf = new Uint8Array(R.an.fftSize); R.an.getByteTimeDomainData(buf);
      let peak = 0; for (const v of buf) peak = Math.max(peak, Math.abs(v - 128) / 128);
      R.samples.push(peak); const l = $("#ec-rec-l"); if (l) l.style.width = Math.max(6, Math.min(100, peak * 160)) + "%";
    }
    if (secs >= MAX_REC) stopRec(false);
  }, 100);
}

function stopRec(cancel) {
  if (!R.rec) return;
  R.cancelled = !!cancel; clearInterval(R.timer);
  try { R.rec.state !== "inactive" && R.rec.stop(); } catch { finishRec(); }
}

async function finishRec() {
  const dur = (Date.now() - R.t0) / 1000, cancelled = R.cancelled, chunks = R.chunks, mime = R.rec?.mimeType || "audio/webm";
  const samples = R.samples.slice();
  R.stream?.getTracks().forEach(t => t.stop()); R.ctx?.close?.().catch(() => {});
  R.rec = R.stream = R.an = R.ctx = null;
  $("#ec-rec")?.remove(); const f = $(".ec-form"); if (f) f.style.display = "";
  if (cancelled) return;
  if (dur < 0.8) return toast("Hold on a bit longer — that was too short");
  const blob = new Blob(chunks, { type: mime });
  const dataUrl = await new Promise(res => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.readAsDataURL(blob); });
  if (!SAFE_AUDIO.test(dataUrl) || dataUrl.length > MAX_B64) return toast("Voice note is too big — keep it under a minute");
  const n = 36, peaks = [];
  for (let i = 0; i < n; i++) {
    const a = samples.slice(Math.floor(i * samples.length / n), Math.floor((i + 1) * samples.length / n));
    peaks.push(Math.max(1, Math.min(9, Math.round((a.length ? Math.max(...a) : 0.1) * 14))));
  }
  const d = Math.max(1, Math.round(dur));
  try { await window.ErbiumChat.pushMessage({ msgType: "voice", text: "", payload: { audio: dataUrl, dur: d, peaks }, preview: `🎤 Voice message (${fmt(d)})` }); }
  catch (e) { console.error(e); toast("Couldn't send the voice note"); }
}

// playback — one global Audio so repainting the chat never interrupts a playing note
const P = { mid: null, audio: null, speed: 1 };
function syncPlayers() {
  document.querySelectorAll(".ec-voice").forEach(el => {
    const on = P.audio && el.dataset.mid === P.mid;
    const pct = on && P.audio.duration ? P.audio.currentTime / P.audio.duration : 0;
    el.querySelectorAll(".ec-vwave i").forEach((b, i, all) => b.classList.toggle("on", i < pct * all.length));
    const btn = el.querySelector(".ec-vbtn"); if (btn) btn.textContent = on && !P.audio.paused ? "⏸" : "▶";
    const sp = el.querySelector(".ec-vspd"); if (sp) sp.textContent = P.speed + "x";
  });
}
function playVoice(mid) {
  if (P.audio && P.mid === mid) { P.audio.paused ? P.audio.play().catch(() => {}) : P.audio.pause(); return syncPlayers(); }
  P.audio?.pause();
  const src = window.ErbiumChat?.getMessage?.(mid)?.payload?.audio;
  if (!SAFE_AUDIO.test(src || "")) return toast("Couldn't play this voice note");
  const a = new Audio(src); a.playbackRate = P.speed; P.mid = mid; P.audio = a;
  a.ontimeupdate = a.onplay = a.onpause = syncPlayers;
  a.onended = () => { P.audio = null; P.mid = null; syncPlayers(); };
  clearInterval(P.iv); P.iv = setInterval(() => { if (!P.audio) return clearInterval(P.iv); syncPlayers(); }, 250);
  a.play().catch(() => toast("Tap again to play 🔊"));
}

/* ---------------- calls ---------------- */
const newCall = () => ({ id: null, ref: null, pc: null, local: null, remoteStream: null, role: "", peer: null, video: false, ctx: null,
  unsubs: [], t0: 0, timer: null, ringTimer: null, dropTimer: null, docReady: false, buf: [], pendRemote: [], connected: false, ending: false });
let CALL = newCall(), INC = null, INBOX = { uid: "", unsub: null }, RING = null;

async function getMedia(video) {
  try {
    CALL.local = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true }, video: video ? { facingMode: "user" } : false });
    return true;
  } catch { toast(video ? "Allow camera & microphone to start a video call 🎥" : "Allow microphone access to start a call 📞"); return false; }
}

function mkPc() {
  const pc = new RTCPeerConnection({ iceServers: iceServers() }); CALL.pc = pc;
  CALL.local.getTracks().forEach(t => pc.addTrack(t, CALL.local));
  pc.ontrack = e => { if (!e.streams[0]) return; CALL.remoteStream = e.streams[0]; const v = $("#vc-remote"); if (v) { v.srcObject = e.streams[0]; v.play?.().catch(() => {}); } };
  pc.onicecandidate = e => { if (e.candidate) sendCand(e.candidate.toJSON()); };
  pc.oniceconnectionstatechange = () => {
    console.log("ICE STATE:", pc.iceConnectionState);
    if (pc.iceConnectionState === "connected" || pc.iceConnectionState === "completed") onConnected();
  };
  pc.onicecandidateerror = e => console.warn("ICE ERROR:", e.errorCode, e.errorText, e.url);
  pc.onconnectionstatechange = () => {
    const s = pc.connectionState;
    if (s === "connected") onConnected();
    else if (s === "disconnected") { setStatus("Reconnecting…"); CALL.dropTimer = setTimeout(() => CALL.pc && CALL.pc.connectionState !== "connected" && endCall("Connection lost"), 9000); }
    else if (s === "failed") endCall("Couldn't connect — this network may need a TURN server");
  };
  pc.oniceconnectionstatechange = () => {
  if (pc.iceConnectionState === "connected" || pc.iceConnectionState === "completed") onConnected();
};
}
function sendCand(c) {
  if (!CALL.docReady) return void CALL.buf.push(c);
  addDoc(collection(CALL.ref, CALL.role === "caller" ? "callerCandidates" : "calleeCandidates"), c).catch(() => {});
}
function flushCands() { CALL.docReady = true; CALL.buf.splice(0).forEach(sendCand); }
function addRemoteCand(c) { CALL.pc?.remoteDescription ? CALL.pc.addIceCandidate(c).catch(() => {}) : CALL.pendRemote.push(c); }
function drainRemote() { CALL.pendRemote.splice(0).forEach(c => CALL.pc?.addIceCandidate(c).catch(() => {})); }
function listenCands() {
  CALL.unsubs.push(onSnapshot(collection(CALL.ref, CALL.role === "caller" ? "calleeCandidates" : "callerCandidates"),
    snap => snap.docChanges().forEach(ch => ch.type === "added" && addRemoteCand(ch.doc.data()))));
}

function onConnected() {
  if (CALL.connected) return;
  CALL.connected = true; clearTimeout(CALL.ringTimer); clearTimeout(CALL.dropTimer); CALL.t0 = Date.now();
  CALL.timer = setInterval(() => setStatus(fmt((Date.now() - CALL.t0) / 1000)), 500);
}
function setStatus(t) { const s = $("#vc-status"); if (s) s.textContent = t; }

function showCallUI(status) {
  $("#vc-ov")?.remove();
  const p = CALL.peer || {};
  const el = document.createElement("div"); el.id = "vc-ov"; el.className = "vc-ov" + (CALL.video ? " video" : "");
  el.innerHTML = `<video id="vc-remote" class="vc-remote ${CALL.video ? "" : "vc-hidden"}" autoplay playsinline></video>
    <div class="vc-top"><div class="vc-av">${esc(p.emoji || "👤")}</div><b>${esc(p.name || "Friend")}</b><small id="vc-status">${esc(status)}</small></div>
    ${CALL.video ? `<video id="vc-local" class="vc-local" autoplay playsinline muted></video>` : ""}
    <div class="vc-bar"><button type="button" data-vc="mute" id="vc-mute" title="Mute">🎙️</button>${CALL.video ? `<button type="button" data-vc="cam" id="vc-cam" title="Camera">📷</button>` : ""}<button type="button" class="vc-hang" data-vc="hang" title="End call">📞</button></div>`;
  document.body.appendChild(el);
  const l = $("#vc-local"); if (l) l.srcObject = CALL.local;
  const r = $("#vc-remote"); if (r && CALL.remoteStream) r.srcObject = CALL.remoteStream;
}

function peerFrom(ctx, u) {
  const m = ctx.meta || {};
  if (ctx.scope === "group") return { uid: u, name: m.memberNames?.[u] || "Friend", emoji: m.memberAvatars?.[u] || "" };
  const p = m.memberProfiles?.[u] || {}; return { uid: u, name: p.name || "Friend", emoji: p.emoji || "" };
}

function startCall(video) {
  if (CALL.id || INC) return toast("You're already on a call");
  if (!navigator.mediaDevices?.getUserMedia || !window.RTCPeerConnection) return toast("Calls aren't supported in this browser");
  const ctx = window.ErbiumChat?.ctx?.(); if (!ctx?.id || ctx.scope === "inbox") return toast("Open a chat first");
  const others = (ctx.meta?.members || []).filter(u => u !== uid());
  if (!others.length) return toast("There's nobody else to call yet");
  if (ctx.scope === "dm" || others.length === 1) return beginOutgoing(peerFrom(ctx, others[0]), video, ctx);
  const el = document.createElement("div"); el.className = "vc-pick"; el.id = "vc-pick";
  el.innerHTML = `<div><b>${video ? "🎥 Video call" : "📞 Voice call"} — who?</b>${others.map(u => { const p = peerFrom(ctx, u);
    return `<button type="button" data-vc="callTo" data-u="${esc(u)}" data-v="${video ? 1 : 0}">${esc(p.emoji)} ${esc(p.name)}</button>`; }).join("")}
    <button type="button" data-vc="pickClose">Cancel</button></div>`;
  el.addEventListener("click", e => e.target === el && el.remove());
  document.body.appendChild(el);
}

async function beginOutgoing(peer, video, ctx) {
  const db = store().db; if (!db || !uid()) return;
  if (!(await getMedia(video))) return;
  CALL.role = "caller"; CALL.peer = peer; CALL.video = video; CALL.ctx = { scope: ctx.scope, id: ctx.id };
  CALL.ref = doc(collection(db, "calls")); CALL.id = CALL.ref.id;
  mkPc(); showCallUI("Calling…");
  try {
    const offer = await CALL.pc.createOffer(); await CALL.pc.setLocalDescription(offer);
    const scope = ctx.scope === "group" ? "group" : "dm";
    await setDoc(CALL.ref, { from: uid(), fromName: myName(), fromEmoji: myEmoji(), to: peer.uid, participants: [uid(), peer.uid], scope, scopeId: ctx.id,
      video, status: "ringing", offer: { type: offer.type, sdp: offer.sdp }, createdAt: Date.now() });
    flushCands();
    await setDoc(doc(db, "callInbox", peer.uid), { callId: CALL.id, from: uid(), fromName: myName(), fromEmoji: myEmoji(), video, scope, scopeId: ctx.id, ts: Date.now() });
  } catch (e) { console.error(e); return endCall("Couldn't start the call — check Firestore rules"); }
  CALL.unsubs.push(onSnapshot(CALL.ref, async snap => {
    const d = snap.data(); if (!d || !CALL.pc) return;
    if (d.answer && !CALL.pc.currentRemoteDescription) { await CALL.pc.setRemoteDescription(d.answer).catch(() => {}); drainRemote(); setStatus("Connecting…"); }
    if (d.status === "declined") endCall(`${peer.name} declined`, { remote: true, log: "declined" });
    if (d.status === "ended") endCall("Call ended", { remote: true });
  }));
  listenCands();
  CALL.ringTimer = setTimeout(() => !CALL.connected && endCall("No answer", { status: "missed", log: "missed" }), 45000);
}

/* incoming */
function ring(on) {
  clearInterval(RING?.iv); RING?.ctx?.close?.().catch(() => {}); RING = null;
  if (!on) return;
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)(); RING = { ctx };
    const beep = () => [440, 554].forEach((f, i) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f; o.connect(g); g.connect(ctx.destination);
      const t = ctx.currentTime + i * 0.25; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.18, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22); o.start(t); o.stop(t + 0.25); });
    beep(); RING.iv = setInterval(() => { beep(); navigator.vibrate?.([300, 150, 300]); }, 2000);
  } catch {}
}
function closeIncoming() {
  INC?.unsub?.(); INC = null; ring(false); $("#vc-inc")?.remove();
}
function onInbox(d) {
  if (!d || Date.now() - d.ts > 50000 || (CALL.id && CALL.id === d.callId) || INC?.callId === d.callId) return;
  const db = store().db;
  if (CALL.id || INC) { updateDoc(doc(db, "calls", d.callId), { status: "declined" }).catch(() => {}); return; }
  INC = { ...d };
  INC.unsub = onSnapshot(doc(db, "calls", d.callId), s => { const st = s.data()?.status; if (!s.exists() || (st && st !== "ringing")) closeIncoming(); });
  const el = document.createElement("div"); el.id = "vc-inc"; el.className = "vc-inc";
  el.innerHTML = `<div class="vc-top"><div class="vc-av">${esc(d.fromEmoji || "👤")}</div><b>${esc(d.fromName || "Friend")}</b><small>Incoming ${d.video ? "video" : "voice"} call…</small></div>
    <div class="vc-row"><button type="button" class="vc-round vc-decline" data-vc="decline" title="Decline">✕</button><button type="button" class="vc-round vc-accept" data-vc="accept" title="Accept">${d.video ? "🎥" : "📞"}</button></div>`;
  document.body.appendChild(el); ring(true);
}
async function acceptIncoming() {
  const d = INC; if (!d) return; const db = store().db;
  const callRef = doc(db, "calls", d.callId); closeIncoming();
  deleteDoc(doc(db, "callInbox", uid())).catch(() => {});
  const snap = await getDoc(callRef).catch(() => null);
  if (!snap?.exists() || snap.data().status !== "ringing") return toast("The call already ended");
  const c = snap.data();
  if (!(await getMedia(c.video))) return updateDoc(callRef, { status: "declined" }).catch(() => {});
  CALL.role = "callee"; CALL.video = !!c.video; CALL.ref = callRef; CALL.id = d.callId; CALL.ctx = { scope: c.scope, id: c.scopeId };
  CALL.peer = { uid: c.from, name: c.fromName || "Friend", emoji: c.fromEmoji || "" };
  mkPc(); showCallUI("Connecting…");
  try {
    await CALL.pc.setRemoteDescription(c.offer); drainRemote();
    const ans = await CALL.pc.createAnswer(); await CALL.pc.setLocalDescription(ans);
    await updateDoc(callRef, { answer: { type: ans.type, sdp: ans.sdp }, status: "active" });
    flushCands();
  } catch (e) { console.error(e); return endCall("Couldn't join the call"); }
  listenCands();
  CALL.unsubs.push(onSnapshot(callRef, s => { const st = s.data()?.status; if (!s.exists() || st === "ended") endCall("Call ended", { remote: true }); }));
}
function declineIncoming() {
  const d = INC; if (!d) return; const db = store().db; closeIncoming();
  updateDoc(doc(db, "calls", d.callId), { status: "declined" }).catch(() => {});
  deleteDoc(doc(db, "callInbox", uid())).catch(() => {});
}

async function endCall(reason, o = {}) {
  if (!CALL.id || CALL.ending) return; CALL.ending = true;
  const c = CALL, secs = c.connected ? (Date.now() - c.t0) / 1000 : 0, db = store().db;
  if (!o.remote) await updateDoc(c.ref, { status: o.status || "ended" }).catch(() => {});
  clearTimeout(c.ringTimer); clearTimeout(c.dropTimer); clearInterval(c.timer);
  c.unsubs.forEach(f => f()); c.local?.getTracks().forEach(t => t.stop()); c.pc?.close();
  $("#vc-ov")?.remove(); CALL = newCall();
  if (reason) toast(reason);
  if (c.role === "caller") {                                   // caller leaves a call record in the chat + cleans up
    const here = window.ErbiumChat?.ctx?.();
    if (here && here.id === c.ctx?.id) {
      const kind = c.video ? "Video" : "Voice";
      const text = secs ? `📞 ${kind} call · ${fmt(secs)}` : o.log === "declined" ? `📞 ${kind} call declined` : `📞 Missed ${kind.toLowerCase()} call`;
      window.ErbiumChat.pushMessage({ text, preview: text }).catch(() => {});
    }
    setTimeout(async () => {
      for (const sub of ["callerCandidates", "calleeCandidates"]) {
        const s = await getDocs(collection(c.ref, sub)).catch(() => null); s?.forEach(d => deleteDoc(d.ref).catch(() => {}));
      }
      deleteDoc(c.ref).catch(() => {}); deleteDoc(doc(db, "callInbox", c.peer.uid)).catch(() => {});
    }, 3500);
  }
}

/* ---------------- wiring ---------------- */
document.addEventListener("click", e => {
  const el = e.target.closest("[data-vc]"); if (!el) return;
  const a = el.dataset.vc;
  if (a === "rec") return void startRec();
  if (a === "recCancel") return stopRec(true);
  if (a === "recSend") return stopRec(false);
  if (a === "play") return playVoice(el.closest(".ec-voice")?.dataset.mid);
  if (a === "speed") { P.speed = P.speed === 1 ? 1.5 : P.speed === 1.5 ? 2 : 1; if (P.audio) P.audio.playbackRate = P.speed; return syncPlayers(); }
  if (a === "callVoice") return startCall(false);
  if (a === "callVideo") return startCall(true);
  if (a === "pickClose") return void $("#vc-pick")?.remove();
  if (a === "callTo") { const ctx = window.ErbiumChat?.ctx?.(); $("#vc-pick")?.remove(); return ctx && beginOutgoing(peerFrom(ctx, el.dataset.u), el.dataset.v === "1", ctx); }
  if (a === "accept") return void acceptIncoming();
  if (a === "decline") return declineIncoming();
  if (a === "hang") return void endCall("");
  if (a === "mute") { const on = CALL.local?.getAudioTracks().some(t => t.enabled); CALL.local?.getAudioTracks().forEach(t => (t.enabled = !on)); el.textContent = on ? "🔇" : "🎙️"; el.classList.toggle("off", !!on); }
  if (a === "cam") { const on = CALL.local?.getVideoTracks().some(t => t.enabled); CALL.local?.getVideoTracks().forEach(t => (t.enabled = !on)); el.classList.toggle("off", !!on); }
});

function initInbox() {
  const db = store().db, me = uid();
  if (!db || !me || INBOX.uid === me) return;
  INBOX.unsub?.(); INBOX.uid = me;
  INBOX.unsub = onSnapshot(doc(db, "callInbox", me), s => s.exists() && onInbox(s.data()), () => {});
}
window.addEventListener("erbium:sync", initInbox);
document.addEventListener("DOMContentLoaded", initInbox);
setInterval(initInbox, 3000);
window.addEventListener("beforeunload", () => { if (CALL.id) updateDoc(CALL.ref, { status: "ended" }).catch(() => {}); });
window.ErbiumCall = { start: startCall };
