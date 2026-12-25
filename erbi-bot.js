(function () {
  // ==========================================
  // 1. ERBI SETTINGS & WEBSITE FAQs (Yahan apni Erbium details edit karo)
  // ==========================================
  const ERBI_CONFIG = {
    botName: "Erbi",
    websiteName: "Erbium",
    tagline: "Erbium AI Assistant",
    welcomeMessage:
      "Hi! Main Erbi hoon, Erbium website ka assistant. Neeche diye buttons try karo ya mic/chat se kuch bhi poochho!",
    quickChips: [
      "Erbium kya hai?",
      "Features batao",
      "Contact kaise karein?",
      "Tum kya kar sakte ho?"
    ],
    // Apni website ke sawaal aur jawaab yahan add/edit karo:
    faqs: [
      {
        keywords: ["erbium", "website", "about", "kya hai", "what is", "baare", "info"],
        reply:
          "Erbium ek modern web platform hai jahan aapko smart tools, helpful resources aur fast experience milta hai. Aap upar menu se saare sections explore kar sakte hain!"
      },
      {
        keywords: ["feature", "features", "kya milta", "services", "special", "kaam"],
        reply:
          "Erbium par aapko fast, clean interface, helpful guides, aur 24/7 voice aur chat support (yani main, Erbi!) milta hai."
      },
      {
        keywords: ["price", "pricing", "cost", "free", "paisa", "charge", "kitna", "plan"],
        reply:
          "Erbium ko use karna bilkul free hai! Agar kisi special service ya plan ke baare mein jaanna ho, toh Contact section par message kar sakte hain."
      },
      {
        keywords: ["contact", "email", "phone", "support", "baat", "reach", "owner", "admin", "creator"],
        reply:
          "Erbium team se judne ke liye aap website ke Contact section mein jaakar message bhej sakte hain, ya email ke zariye reach out kar sakte hain."
      },
      {
        keywords: ["login", "signup", "account", "register", "password", "sign in"],
        reply:
          "Account ya login se judi kisi bhi help ke liye homepage ke top menu mein Sign In / Account option check karein."
      },
      {
        keywords: ["tum kya", "what can you do", "help", "madad", "kaise use", "how to use"],
        reply:
          "Main aapko Erbium website samajhne, features dhoondhne aur common sawaalon ke turant jawaab dene mein madad kar sakta hoon. Aap type karke ya 🎤 mic dabakar bolkar bhi poochh sakte hain!"
      },
      {
        keywords: ["naam", "name", "kaun ho", "who are you", "erbi", "bot"],
        reply:
          "Mera naam Erbi hai! Main Erbium website ka smart voice aur chat assistant hoon."
      },
      {
        keywords: ["kaise ho", "how are you", "kya haal", "sab badhiya", "wassup"],
        reply:
          "Main bilkul badhiya hoon! Aap bataiye, Erbium par main aapki kya madad kar sakta hoon?"
      },
      {
        keywords: ["hello", "hi", "hey", "namaste", "hii", "hlo", "good morning", "good evening"],
        reply:
          "Hello! Erbium par aapka swagat hai. Main Erbi hoon—bataiye kya jaanna chahte hain?"
      },
      {
        keywords: ["thanks", "thank you", "shukriya", "dhanyawad", "thx", "ty", "nice", "good", "awesome"],
        reply:
          "You're welcome! Kuch aur poochhna ho toh main yahin hoon."
      },
      {
        keywords: ["bye", "goodbye", "alvida", "see you", "tata"],
        reply:
          "Bye! Erbium par aane ke liye shukriya. Phir milenge!"
      }
    ],
    fallbackReply:
      "Mujhe is sawaal ka exact jawaab abhi nahi pata, par aap neeche diye gaye quick buttons try kar sakte hain ya Erbium ke baare mein (Features, Free/Pricing, Contact) poochh sakte hain!"
  };

  // ==========================================
  // 2. SMART MATCHING ENGINE
  // ==========================================
  function getSmartReply(userText) {
    const clean = userText
      .toLowerCase()
      .replace(/[^\w\s]/g, " ")
      .replace(/\s+/g, " ")
      .trim();

    if (!clean) return ERBI_CONFIG.fallbackReply;

    // Live time / date support
    if (clean.includes("time") || clean.includes("samay") || clean.includes("baje")) {
      const now = new Date().toLocaleTimeString("en-IN", {
        hour: "2-digit",
        minute: "2-digit"
      });
      return `Abhi samay ho raha hai ${now}.`;
    }
    if (clean.includes("date") || clean.includes("tareekh") || clean.includes("tarikh") || clean.includes("din")) {
      const today = new Date().toLocaleDateString("en-IN", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric"
      });
      return `Aaj ki date hai ${today}.`;
    }

    const words = clean.split(" ");
    let bestMatch = null;
    let highestScore = 0;

    for (const item of ERBI_CONFIG.faqs) {
      let score = 0;
      for (const kw of item.keywords) {
        if (clean === kw) {
          score += 5; // Exact match
        } else if (clean.includes(kw)) {
          score += kw.includes(" ") ? 4 : 2; // Phrase or substring match
        } else {
          // Word-level match
          for (const w of words) {
            if (w.length > 2 && kw === w) score += 2;
          }
        }
      }
      if (score > highestScore) {
        highestScore = score;
        bestMatch = item;
      }
    }

    return highestScore > 0 ? bestMatch.reply : ERBI_CONFIG.fallbackReply;
  }

  // ==========================================
  // 3. WIDGET UI & VOICE LOGIC
  // ==========================================
  function initErbi() {
    if (document.getElementById("erbi-widget-root")) return;

    const style = document.createElement("style");
    style.textContent = `
      #erbi-widget-root {
        font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        position: fixed;
        bottom: 22px;
        right: 22px;
        z-index: 99999;
      }
      #erbi-launcher {
        background: linear-gradient(135deg, #4f46e5, #7c3aed);
        color: #ffffff;
        border: none;
        border-radius: 999px;
        padding: 13px 20px;
        font-size: 15px;
        font-weight: 600;
        cursor: pointer;
        display: flex;
        align-items: center;
        gap: 8px;
        box-shadow: 0 10px 25px rgba(79, 70, 229, 0.38);
        transition: transform 0.2s ease, box-shadow 0.2s ease;
        margin-left: auto;
      }
      #erbi-launcher:hover {
        transform: translateY(-2px);
        box-shadow: 0 14px 30px rgba(79, 70, 229, 0.5);
      }
      #erbi-window {
        display: none;
        flex-direction: column;
        width: 360px;
        max-width: calc(100vw - 28px);
        height: 520px;
        max-height: 78vh;
        background: #0f172a;
        color: #f8fafc;
        border: 1px solid rgba(255, 255, 255, 0.12);
        border-radius: 18px;
        overflow: hidden;
        box-shadow: 0 22px 50px rgba(0, 0, 0, 0.45);
        margin-bottom: 12px;
      }
      #erbi-window.open { display: flex; }
      #erbi-header {
        background: linear-gradient(135deg, #4f46e5, #7c3aed);
        padding: 14px 16px;
        display: flex;
        align-items: center;
        justify-content: space-between;
      }
      #erbi-title { font-weight: 700; font-size: 16px; }
      #erbi-status { font-size: 12px; opacity: 0.9; margin-top: 2px; }
      .erbi-icon-btn {
        background: rgba(255, 255, 255, 0.18);
        color: #ffffff;
        border: none;
        border-radius: 8px;
        padding: 7px 10px;
        cursor: pointer;
        font-size: 14px;
        transition: background 0.15s ease;
      }
      .erbi-icon-btn:hover { background: rgba(255, 255, 255, 0.3); }
      #erbi-messages {
        flex: 1;
        padding: 14px;
        overflow-y: auto;
        display: flex;
        flex-direction: column;
        gap: 10px;
      }
      .erbi-msg-wrap {
        display: flex;
        flex-direction: column;
        max-width: 85%;
      }
      .erbi-msg-wrap.bot { align-self: flex-start; }
      .erbi-msg-wrap.user { align-self: flex-end; }
      .erbi-msg {
        padding: 10px 13px;
        border-radius: 14px;
        font-size: 14px;
        line-height: 1.45;
        word-wrap: break-word;
      }
      .erbi-msg-wrap.bot .erbi-msg {
        background: #1e293b;
        color: #f1f5f9;
        border-bottom-left-radius: 4px;
      }
      .erbi-msg-wrap.user .erbi-msg {
        background: #4f46e5;
        color: #ffffff;
        border-bottom-right-radius: 4px;
      }
      .erbi-replay-btn {
        align-self: flex-start;
        background: transparent;
        border: none;
        color: #94a3b8;
        font-size: 11px;
        cursor: pointer;
        padding: 3px 2px 0;
      }
      .erbi-replay-btn:hover { color: #e2e8f0; }
      #erbi-chips {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        padding: 8px 12px;
        background: #131c31;
        border-top: 1px solid rgba(255, 255, 255, 0.06);
      }
      .erbi-chip {
        background: rgba(99, 102, 241, 0.16);
        color: #c7d2fe;
        border: 1px solid rgba(99, 102, 241, 0.35);
        border-radius: 999px;
        padding: 5px 11px;
        font-size: 12px;
        cursor: pointer;
        transition: background 0.15s ease;
      }
      .erbi-chip:hover {
        background: rgba(99, 102, 241, 0.32);
        color: #ffffff;
      }
      #erbi-input-area {
        padding: 10px;
        background: #1e293b;
        display: flex;
        gap: 8px;
        align-items: center;
        border-top: 1px solid rgba(255, 255, 255, 0.08);
      }
      #erbi-input {
        flex: 1;
        background: #0f172a;
        color: #ffffff;
        border: 1px solid #334155;
        border-radius: 10px;
        padding: 10px 12px;
        font-size: 14px;
        outline: none;
      }
      #erbi-input:focus { border-color: #6366f1; }
      #erbi-mic.listening {
        background: #ef4444;
        animation: erbi-pulse 1s infinite;
      }
      @keyframes erbi-pulse {
        0%, 100% { opacity: 1; }
        50% { opacity: 0.5; }
      }
    `;
    document.head.appendChild(style);

    const root = document.createElement("div");
    root.id = "erbi-widget-root";
    root.innerHTML = `
      <div id="erbi-window" aria-label="Erbi Chat Window">
        <div id="erbi-header">
          <div>
            <div id="erbi-title">🤖 ${ERBI_CONFIG.botName} • ${ERBI_CONFIG.tagline}</div>
            <div id="erbi-status">Online • Ready to help</div>
          </div>
          <div style="display:flex; gap:6px;">
            <button id="erbi-voice-toggle" class="erbi-icon-btn" title="Voice On/Off">🔊</button>
            <button id="erbi-close" class="erbi-icon-btn" title="Close">✕</button>
          </div>
        </div>
        <div id="erbi-messages"></div>
        <div id="erbi-chips"></div>
        <div id="erbi-input-area">
          <button id="erbi-mic" class="erbi-icon-btn" title="Bolkar poochho">🎤</button>
          <input id="erbi-input" type="text" placeholder="Erbi se kuch bhi poochho..." />
          <button id="erbi-send" class="erbi-icon-btn" style="background:#4f46e5;" title="Send">➤</button>
        </div>
      </div>
      <button id="erbi-launcher">🤖 Ask ${ERBI_CONFIG.botName}</button>
    `;
    document.body.appendChild(root);

    const win = document.getElementById("erbi-window");
    const launcher = document.getElementById("erbi-launcher");
    const closeBtn = document.getElementById("erbi-close");
    const voiceToggle = document.getElementById("erbi-voice-toggle");
    const messagesEl = document.getElementById("erbi-messages");
    const chipsEl = document.getElementById("erbi-chips");
    const inputEl = document.getElementById("erbi-input");
    const sendBtn = document.getElementById("erbi-send");
    const micBtn = document.getElementById("erbi-mic");
    const statusEl = document.getElementById("erbi-status");

    let voiceEnabled = true;
    let greeted = false;

    function speak(text) {
      if (!voiceEnabled || !("speechSynthesis" in window)) return;
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = "en-IN";
      utter.rate = 1.02;

      const voices = window.speechSynthesis.getVoices();
      const indianVoice = voices.find(
        (v) => v.lang === "en-IN" || v.lang === "hi-IN"
      );
      if (indianVoice) utter.voice = indianVoice;

      utter.onstart = () => (statusEl.textContent = "Speaking...");
      utter.onend = () => (statusEl.textContent = "Online • Ready to help");
      utter.onerror = () => (statusEl.textContent = "Online • Ready to help");
      window.speechSynthesis.speak(utter);
    }

    function addMessage(text, sender) {
      const wrap = document.createElement("div");
      wrap.className = `erbi-msg-wrap ${sender}`;

      const bubble = document.createElement("div");
      bubble.className = "erbi-msg";
      bubble.textContent = text;
      wrap.appendChild(bubble);

      if (sender === "bot" && "speechSynthesis" in window) {
        const replayBtn = document.createElement("button");
        replayBtn.className = "erbi-replay-btn";
        replayBtn.textContent = "🔊 Dobara suno";
        replayBtn.addEventListener("click", () => {
          const prev = voiceEnabled;
          voiceEnabled = true;
          speak(text);
          voiceEnabled = prev;
        });
        wrap.appendChild(replayBtn);
      }

      messagesEl.appendChild(wrap);
      messagesEl.scrollTop = messagesEl.scrollHeight;
    }

    function sendUserText(rawText) {
      const text = rawText.trim();
      if (!text) return;
      inputEl.value = "";
      addMessage(text, "user");
      statusEl.textContent = "Thinking...";

      setTimeout(() => {
        const reply = getSmartReply(text);
        statusEl.textContent = "Online • Ready to help";
        addMessage(reply, "bot");
        speak(reply);
      }, 350);
    }

    // Quick-help chips render karo
    ERBI_CONFIG.quickChips.forEach((chipText) => {
      const btn = document.createElement("button");
      btn.className = "erbi-chip";
      btn.textContent = chipText;
      btn.addEventListener("click", () => sendUserText(chipText));
      chipsEl.appendChild(btn);
    });

    launcher.addEventListener("click", () => {
      win.classList.toggle("open");
      if (win.classList.contains("open") && !greeted) {
        greeted = true;
        addMessage(ERBI_CONFIG.welcomeMessage, "bot");
        speak(ERBI_CONFIG.welcomeMessage);
      }
      if (win.classList.contains("open")) {
        inputEl.focus();
      }
    });

    closeBtn.addEventListener("click", () => {
      win.classList.remove("open");
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    });

    voiceToggle.addEventListener("click", () => {
      voiceEnabled = !voiceEnabled;
      voiceToggle.textContent = voiceEnabled ? "🔊" : "🔇";
      if (!voiceEnabled && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
        statusEl.textContent = "Online • Ready to help";
      }
    });

    sendBtn.addEventListener("click", () => sendUserText(inputEl.value));
    inputEl.addEventListener("keydown", (e) => {
      if (e.key === "Enter") sendUserText(inputEl.value);
    });

    // Voice Input (Mic)
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
      const recognition = new SpeechRecognition();
      recognition.lang = "en-IN";
      recognition.interimResults = false;

      micBtn.addEventListener("click", () => {
        if ("speechSynthesis" in window) window.speechSynthesis.cancel();
        try {
          recognition.start();
          micBtn.classList.add("listening");
          statusEl.textContent = "Listening...";
        } catch (e) {}
      });

      recognition.onresult = (event) => {
        const spokenText = event.results[0][0].transcript;
        sendUserText(spokenText);
      };

      recognition.onerror = () => {
        micBtn.classList.remove("listening");
        statusEl.textContent = "Online • Ready to help";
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
