(function () {
  // ===== ERBI CONFIGURATION =====
  const ERBI_CONFIG = {
    botName: "Erbi",
    websiteName: "Erbium",
    // Full AI replies ke liye apni Gemini API key yahan daalo (Google AI Studio se free mil jayegi)
    // Bina key ke bhi Erbi basic help aur voice ke saath kaam karega
    geminiApiKey: "",
    welcomeMessage: "Hi! Main Erbi hoon, Erbium website ka AI assistant. Bataiye aaj main aapki kya madad kar sakta hoon?",
    systemPrompt:
      "You are Erbi, a friendly, helpful AI voice and chat assistant for the Erbium website. Reply concisely in the same language the user uses (English, Hindi, or Hinglish)."
  };

  function initErbi() {
    if (document.getElementById("erbi-widget-root")) return;

    // 1. Scoped CSS (tumhari website ke style ko kharab nahi karega)
    const style = document.createElement("style");
    style.textContent = `
      #erbi-widget-root { font-family: system-ui, -apple-system, sans-serif; position: fixed; bottom: 22px; right: 22px; z-index: 99999; }
      #erbi-launcher {
        background: linear-gradient(135deg, #4f46e5, #7c3aed);
        color: #fff; border: none; border-radius: 999px;
        padding: 13px 20px; font-size: 15px; font-weight: 600;
        cursor: pointer; display: flex; align-items: center; gap: 8px;
        box-shadow: 0 10px 25px rgba(79, 70, 229, 0.35);
        transition: transform 0.2s ease, box-shadow 0.2s ease;
      }
      #erbi-launcher:hover { transform: translateY(-2px); box-shadow: 0 14px 30px rgba(79, 70, 229, 0.45); }
      #erbi-window {
        display: none; flex-direction: column;
        width: 350px; max-width: calc(100vw - 32px); height: 490px; max-height: 75vh;
        background: #0f172a; color: #f8fafc;
        border: 1px solid rgba(255,255,255,0.12); border-radius: 18px;
        overflow: hidden; box-shadow: 0 20px 50px rgba(0,0,0,0.45);
        margin-bottom: 12px;
      }
      #erbi-window.open { display: flex; }
      #erbi-header {
        background: linear-gradient(135deg, #4f46e5, #7c3aed);
        padding: 14px 16px; display: flex; align-items: center; justify-content: space-between;
      }
      #erbi-title { font-weight: 700; font-size: 16px; }
      #erbi-status { font-size: 12px; opacity: 0.9; }
      .erbi-icon-btn {
        background: rgba(255,255,255,0.18); color: #fff; border: none;
        border-radius: 8px; padding: 6px 10px; cursor: pointer; font-size: 14px;
      }
      .erbi-icon-btn:hover { background: rgba(255,255,255,0.28); }
      #erbi-messages {
        flex: 1; padding: 14px; overflow-y: auto; display: flex; flex-direction: column; gap: 10px;
      }
      .erbi-msg {
        max-width: 82%; padding: 10px 13px; border-radius: 14px;
        font-size: 14px; line-height: 1.45; word-wrap: break-word;
      }
      .erbi-msg.bot { background: #1e293b; color: #f1f5f9; align-self: flex-start; border-bottom-left-radius: 4px; }
      .erbi-msg.user { background: #4f46e5; color: #fff; align-self: flex-end; border-bottom-right-radius: 4px; }
      #erbi-input-area {
        padding: 10px; background: #1e293b; display: flex; gap: 8px; align-items: center;
        border-top: 1px solid rgba(255,255,255,0.08);
      }
      #erbi-input {
        flex: 1; background: #0f172a; color: #fff; border: 1px solid #334155;
        border-radius: 10px; padding: 10px 12px; font-size: 14px; outline: none;
      }
      #erbi-input:focus { border-color: #6366f1; }
      #erbi-mic.listening { background: #ef4444; animation: erbi-pulse 1s infinite; }
      @keyframes erbi-pulse { 0%,100% { opacity: 1; } 50% { opacity: 0.55; } }
    `;
    document.head.appendChild(style);

    // 2. Widget HTML
    const root = document.createElement("div");
    root.id = "erbi-widget-root";
    root.innerHTML = `
      <div id="erbi-window">
        <div id="erbi-header">
          <div>
            <div id="erbi-title">${ERBI_CONFIG.botName} • AI Assistant</div>
            <div id="erbi-status">Online • Ready to help</div>
          </div>
          <div style="display:flex; gap:6px;">
            <button id="erbi-voice-toggle" class="erbi-icon-btn" title="Voice On/Off">🔊</button>
            <button id="erbi-close" class="erbi-icon-btn" title="Close">✕</button>
          </div>
        </div>
        <div id="erbi-messages"></div>
        <div id="erbi-input-area">
          <button id="erbi-mic" class="erbi-icon-btn" title="Bolkar poochho">🎤</button>
          <input id="erbi-input" type="text" placeholder="Erbi se kuch bhi poochho..." />
          <button id="erbi-send" class="erbi-icon-btn" style="background:#4f46e5;">➤</button>
        </div>
      </div>
      <button id="erbi-launcher">🤖 Ask ${ERBI_CONFIG.botName}</button>
    `;
    document.body.appendChild(root);

    // 3. Elements & State
    const win = document.getElementById("erbi-window");
    const launcher = document.getElementById("erbi-launcher");
    const closeBtn = document.getElementById("erbi-close");
    const voiceToggle = document.getElementById("erbi-voice-toggle");
    const messagesEl = document.getElementById("erbi-messages");
    const inputEl = document.getElementById("erbi-input");
    const sendBtn = document.getElementById("erbi-send");
    const micBtn = document.getElementById("erbi-mic");
    const statusEl = document.getElementById("erbi-status");

    let voiceEnabled = true;
    let greeted = false;
    const history = [];

    function addMessage(text, sender) {
      const div = document.createElement("div");
      div.className = `erbi-msg ${sender}`;
      div.textContent = text;
      messagesEl.appendChild(div);
      messagesEl.scrollTop = messagesEl.scrollHeight;
    }

    function speak(text) {
      if (!voiceEnabled || !("speechSynthesis" in window)) return;
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = "en-IN";
      utter.rate = 1;
      utter.onstart = () => (statusEl.textContent = "Speaking...");
      utter.onend = () => (statusEl.textContent = "Online • Ready to help");
      window.speechSynthesis.speak(utter);
    }

    // Fallback replies (agar API key abhi nahi daali hai)
    function getLocalReply(q) {
      const text = q.toLowerCase();
      if (text.includes("hello") || text.includes("hi") || text.includes("namaste") || text.includes("hey")) {
        return `Hello! Main ${ERBI_CONFIG.botName} hoon. ${ERBI_CONFIG.websiteName} par aapka swagat hai! Kya madad chahiye?`;
      }
      if (text.includes("name") || text.includes("naam") || text.includes("kaun")) {
        return `Mera naam ${ERBI_CONFIG.botName} hai, aur main ${ERBI_CONFIG.websiteName} website ka AI assistant hoon.`;
      }
      if (text.includes("help") || text.includes("madad")) {
        return `Main aapko ${ERBI_CONFIG.websiteName} website navigate karne aur aapke sawaalon ke jawaab dene mein help kar sakta hoon.`;
      }
      return `Main ${ERBI_CONFIG.botName} hoon! Abhi main demo mode mein hoon. Full smart AI replies ke liye erbi-bot.js mein apni Gemini API key add kar do.`;
    }

    async function getAiReply(userText) {
      if (!ERBI_CONFIG.geminiApiKey) {
        return getLocalReply(userText);
      }

      history.push({ role: "user", parts: [{ text: userText }] });
      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${ERBI_CONFIG.geminiApiKey}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              system_instruction: { parts: [{ text: ERBI_CONFIG.systemPrompt }] },
              contents: history
            })
          }
        );
        const data = await res.json();
        const reply =
          data?.candidates?.[0]?.content?.parts?.[0]?.text ||
          "Sorry, abhi reply generate karne mein dikkat aayi. Phir se try karo.";
        history.push({ role: "model", parts: [{ text: reply }] });
        return reply;
      } catch (err) {
        console.error("Erbi API Error:", err);
        return "Network error aa gaya. Please apna internet ya API key check karo.";
      }
    }

    async function handleSend() {
      const text = inputEl.value.trim();
      if (!text) return;
      inputEl.value = "";
      addMessage(text, "user");
      statusEl.textContent = "Thinking...";

      const reply = await getAiReply(text);
      statusEl.textContent = "Online • Ready to help";
      addMessage(reply, "bot");
      speak(reply);
    }

    // Open / Close
    launcher.addEventListener("click", () => {
      win.classList.toggle("open");
      if (win.classList.contains("open") && !greeted) {
        greeted = true;
        addMessage(ERBI_CONFIG.welcomeMessage, "bot");
        speak(ERBI_CONFIG.welcomeMessage);
      }
    });

    closeBtn.addEventListener("click", () => {
      win.classList.remove("open");
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    });

    voiceToggle.addEventListener("click", () => {
      voiceEnabled = !voiceEnabled;
      voiceToggle.textContent = voiceEnabled ? "🔊" : "🔇";
      if (!voiceEnabled && "speechSynthesis" in window) window.speechSynthesis.cancel();
    });

    sendBtn.addEventListener("click", handleSend);
    inputEl.addEventListener("keydown", (e) => {
      if (e.key === "Enter") handleSend();
    });

    // Voice Input (Mic)
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
      const recognition = new SpeechRecognition();
      recognition.lang = "en-IN";
      recognition.interimResults = false;

      micBtn.addEventListener("click", () => {
        try {
          recognition.start();
          micBtn.classList.add("listening");
          statusEl.textContent = "Listening...";
        } catch (e) {}
      });

      recognition.onresult = (event) => {
        const transcript = event.results[0][0].transcript;
        inputEl.value = transcript;
        handleSend();
      };

      recognition.onend = () => {
        micBtn.classList.remove("listening");
        if (statusEl.textContent === "Listening...") {
          statusEl.textContent = "Online • Ready to help";
        }
      };
    } else {
      micBtn.style.display = "none";
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initErbi);
  } else {
    initErbi();
  }
})();
