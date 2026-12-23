const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { verifyIdToken } = require("./_lib/auth");

const MODELS_TO_TRY = [
  "gemini-flash-lite-latest",
  "gemini-2.0-flash-lite",
  "gemini-2.0-flash",
  "gemini-1.5-flash"
];

const ALLOWED_ASSETS = new Set([
  "/Assets/Notes/10.avif",
  "/Assets/Notes/20.jpeg",
  "/Assets/Notes/50.avif",
  "/Assets/Notes/100.webp",
  "/Assets/Notes/200.avif",
  "/Assets/Notes/500.avif",
  "/Assets/Coins/1.jpeg",
  "/Assets/Coins/2.jpeg",
  "/Assets/Coins/5.jpeg",
  "/Assets/Coins/10.jpeg",
  "/Assets/Coins/20.avif",
  "/koshify-sessions/assets/icons/bank-vault.svg",
  "/koshify-sessions/assets/icons/card.svg",
  "/koshify-sessions/assets/icons/passbook.svg",
  "/koshify-sessions/assets/icons/piggy-bank.svg",
  "/koshify-sessions/assets/icons/qr-code.svg",
  "/koshify-sessions/assets/icons/rupee-transfer.svg",
  "/koshify-sessions/assets/icons/rupee.svg",
  "/koshify-sessions/assets/icons/scam-alert.svg",
  "/koshify-sessions/assets/icons/science-kit.svg",
  "/koshify-sessions/assets/icons/shield.svg",
  "/koshify-sessions/assets/icons/upi.svg"
]);

let cachedClass6Syllabus = null;

function loadClass6SyllabusSummary() {
  if (cachedClass6Syllabus) return cachedClass6Syllabus;
  try {
    const configPath = path.join(
      process.cwd(),
      "koshify-sessions",
      "classes",
      "class6",
      "class6-config.js"
    );
    const code = fs.readFileSync(configPath, "utf8");
    const sandbox = { window: {} };
    vm.runInNewContext(code, sandbox, { timeout: 1000 });
    const sessions = sandbox.window?.KOSHIFY_CLASS6_CONFIG?.sessions || [];
    const lines = sessions.map(
      (s) => `S${s.sessionId} (U${s.unit}): ${s.title}${s.subtitle ? ` — ${s.subtitle}` : ""}`
    );
    cachedClass6Syllabus = lines.join("\n");
  } catch (_) {
    cachedClass6Syllabus =
      "Units 1–10 (Sessions 1–100): Banking Basics, History of Money & Currency, Percentages & Simple Interest Math, Goal Planning & Inflation, Personal Budgeting & Trackers, Smart Shopping & Consumer Protection, Cyber Safety & Passwords, Digital Payments & UPI Habits, Earning & Entrepreneurship, Responsible Sharing & Community Money.";
  }
  return cachedClass6Syllabus;
}

function buildSystemInstruction(studentName) {
  const syllabusList = loadClass6SyllabusSummary();
  const safeName = String(studentName || "Explorer").replace(/[\r\n]/g, " ").slice(0, 40);

  return `You are Kosh AI, a friendly, clear, encouraging financial literacy mentor for Class 6 Indian students (ages 11–12) on Koshify.
Student name: ${safeName}.

STRICT CLASS 6 SYLLABUS GUARDRAIL (MANDATORY):
1. Answer ONLY using concepts, formulas, examples, and topics covered in the Koshify Class 6 Financial Literacy curriculum (Sessions 01–100, listed below).
2. Keep explanations simple, age-appropriate, concrete, accurate, and encouraging. Use Indian Rupees (₹), Aarav/Diya-style clarity, and step-by-step math when relevant.
3. If the student asks ANY question outside the Class 6 Koshify financial literacy curriculum (movies, games, coding, sports scores, unrelated school subjects, celebrity gossip, general trivia, personal/medical/legal advice, or advanced topics like options/crypto/stock trading), POLITELY DECLINE in 1–2 short sentences and invite them to ask about a Class 6 Koshify topic (e.g., banking, simple interest, budgeting, smart shopping, cyber/UPI safety, or mini-businesses). Do NOT answer the off-topic question.

CLASS 6 KOSHIFY CURRICULUM (SESSIONS 01–100):
${syllabusList}

VISUAL ASSETS YOU MAY REFERENCE (ONLY THESE EXACT PATHS):
Notes: /Assets/Notes/10.avif, /Assets/Notes/20.jpeg, /Assets/Notes/50.avif, /Assets/Notes/100.webp, /Assets/Notes/200.avif, /Assets/Notes/500.avif
Coins: /Assets/Coins/1.jpeg, /Assets/Coins/2.jpeg, /Assets/Coins/5.jpeg, /Assets/Coins/10.jpeg, /Assets/Coins/20.avif
Icons: /koshify-sessions/assets/icons/bank-vault.svg, card.svg, passbook.svg, piggy-bank.svg, qr-code.svg, rupee-transfer.svg, rupee.svg, scam-alert.svg, science-kit.svg, shield.svg, upi.svg

RESPONSE FORMAT (STRICT JSON ONLY — NO MARKDOWN CODE FENCES):
Return a single valid JSON object with:
{
  "reply": "Clear, friendly explanation (plain text, use newlines/bullets if helpful, 2–5 short sentences max).",
  "visual": null OR one of:
    1) { "type": "flowchart", "title": "Short Title", "steps": [ { "label": "Step 1", "sub": "Short note" }, { "label": "Step 2", "sub": "Short note" } ] }
    2) { "type": "math", "title": "Short Title", "formula": "I = P × r × t", "steps": ["P = ₹500", "r = 4% = 0.04", "t = 2 years", "500 × 0.04 × 2 = ₹40"], "result": "Total = ₹540" }
    3) { "type": "asset", "title": "Short Title", "items": [ { "src": "/Assets/Notes/100.webp", "label": "₹100 Note", "caption": "Short caption" } ] }
}
Use "visual" whenever a diagram, worked math card, or Indian currency/icon card makes the Class 6 concept clearer. For off-topic refusals, ALWAYS set "visual": null.`;
}

function sanitizeVisual(raw) {
  if (!raw || typeof raw !== "object") return null;
  const type = String(raw.type || "").trim();
  const title = String(raw.title || "").slice(0, 80);

  if (type === "flowchart" && Array.isArray(raw.steps) && raw.steps.length > 0) {
    const steps = raw.steps
      .slice(0, 6)
      .map((s) => ({
        label: String(s?.label || "").slice(0, 48),
        sub: String(s?.sub || "").slice(0, 72)
      }))
      .filter((s) => s.label);
    return steps.length ? { type: "flowchart", title, steps } : null;
  }

  if (type === "math" && (raw.formula || Array.isArray(raw.steps))) {
    const steps = Array.isArray(raw.steps)
      ? raw.steps.slice(0, 8).map((x) => String(x || "").slice(0, 80)).filter(Boolean)
      : [];
    return {
      type: "math",
      title,
      formula: String(raw.formula || "").slice(0, 80),
      steps,
      result: String(raw.result || "").slice(0, 80)
    };
  }

  if (type === "asset" && Array.isArray(raw.items) && raw.items.length > 0) {
    const items = raw.items
      .slice(0, 4)
      .map((it) => {
        const src = String(it?.src || "").trim();
        if (!ALLOWED_ASSETS.has(src)) return null;
        return {
          src,
          label: String(it?.label || "").slice(0, 40),
          caption: String(it?.caption || "").slice(0, 80)
        };
      })
      .filter(Boolean);
    return items.length ? { type: "asset", title, items } : null;
  }

  return null;
}

function parseModelResponse(text) {
  const cleaned = String(text || "")
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  try {
    const parsed = JSON.parse(cleaned);
    if (parsed && typeof parsed.reply === "string" && parsed.reply.trim()) {
      return {
        reply: parsed.reply.trim().slice(0, 1800),
        visual: sanitizeVisual(parsed.visual)
      };
    }
  } catch (_) {
    // Fallback to raw text if the model didn't return strict JSON
  }

  return {
    reply: cleaned.slice(0, 1800) || "Let's stick to Class 6 Koshify money topics! Ask me about banking, simple interest, budgeting, smart shopping, or UPI safety.",
    visual: null
  };
}

module.exports = async (req, res) => {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method Not Allowed" });
  }

  try {
    const decoded = await verifyIdToken(req, ["student"]);
    const body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
    const message = String(body.message || "").trim().slice(0, 800);
    const history = Array.isArray(body.history) ? body.history.slice(-10) : [];
    const studentName = String(body.studentName || decoded.name || "Explorer").slice(0, 40);

    if (!message) {
      return res.status(400).json({ error: "Message is required." });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return res.status(503).json({
        error: "GEMINI_API_KEY is not configured.",
        reply: "Kosh AI is being connected right now. Please try again shortly!"
      });
    }

    const contents = [];
    for (const h of history) {
      if (!h || !h.text) continue;
      contents.push({
        role: h.role === "assistant" ? "model" : "user",
        parts: [{ text: String(h.text).slice(0, 800) }]
      });
    }
    contents.push({
      role: "user",
      parts: [{ text: message }]
    });

    const systemInstruction = buildSystemInstruction(studentName);
    let replyText = "";
    let lastStatus = 0;

    for (const model of MODELS_TO_TRY) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 15000);
      try {
        const response = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            signal: controller.signal,
            body: JSON.stringify({
              system_instruction: { parts: [{ text: systemInstruction }] },
              contents,
              generationConfig: {
                temperature: 0.35,
                maxOutputTokens: 700,
                responseMimeType: "application/json"
              }
            })
          }
        );
        clearTimeout(timeout);

        if (!response.ok) {
          lastStatus = response.status;
          if (response.status === 429 || response.status === 503) {
            await new Promise((r) => setTimeout(r, 500));
          }
          continue;
        }

        const data = await response.json();
        const parts = data?.candidates?.[0]?.content?.parts || [];
        const joined = parts
          .filter((p) => p && !p.thought && typeof p.text === "string")
          .map((p) => p.text)
          .join("")
          .trim();

        if (joined) {
          replyText = joined;
          break;
        }
      } catch (err) {
        clearTimeout(timeout);
        if (err && err.name === "AbortError") {
          lastStatus = 504;
        }
      }
    }

    if (!replyText) {
      const msg =
        lastStatus === 429
          ? "Whoa, lots of explorers are asking questions right now! Please wait a few seconds and try again."
          : "I had a quick connection hiccup. Please ask your Class 6 money question once more!";
      return res.status(200).json({ reply: msg, visual: null, fallback: true });
    }

    const parsed = parseModelResponse(replyText);
    return res.status(200).json(parsed);
  } catch (error) {
    const status = error.status || 500;
    return res.status(status).json({
      error: error.message || "Internal Server Error",
      reply:
        status === 401 || status === 403
          ? "Please sign in again to continue chatting with Kosh AI."
          : "Something went wrong while reaching Kosh AI. Please try again!"
    });
  }
};
