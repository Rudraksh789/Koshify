const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { verifyIdToken } = require("./_lib/auth");

const MODELS_TO_TRY = [
  "gemini-2.5-flash",
  "gemini-2.0-flash",
  "gemini-flash-lite-latest",
  "gemini-2.0-flash-lite",
  "gemini-1.5-flash"
];

const IMAGE_MODELS_TO_TRY = [
  "gemini-2.0-flash-exp-image-generation",
  "gemini-2.5-flash-image"
];

const RETRY_DELAYS_MS = [700, 1500];
const GEMINI_TIMEOUT_MS = 25000;
const IMAGE_TIMEOUT_MS = 15000;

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

let cachedSessions = null;

function loadClass6Sessions() {
  if (cachedSessions) return cachedSessions;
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
    cachedSessions = sandbox.window?.KOSHIFY_CLASS6_CONFIG?.sessions || [];
  } catch (err) {
    console.error("[Kosh AI Config Load Error]", err?.message || err);
    cachedSessions = [];
  }
  return cachedSessions;
}

function buildSystemInstruction(studentName, completedSessions) {
  const sessions = loadClass6Sessions();
  const completedSet = new Set(
    (Array.isArray(completedSessions) ? completedSessions : [])
      .map((n) => Number(n))
      .filter((n) => Number.isInteger(n) && n >= 1 && n <= 100)
  );

  const completedLines = [];
  const lockedLines = [];

  for (const s of sessions) {
    const line = `Session ${s.sessionId} (Unit ${s.unit}): "${s.title}"${s.subtitle ? ` — ${s.subtitle}` : ""}`;
    if (completedSet.has(Number(s.sessionId))) {
      completedLines.push(line);
    } else {
      lockedLines.push(line);
    }
  }

  const safeName = String(studentName || "Explorer").replace(/[\r\n]/g, " ").slice(0, 40);
  const completedBlock = completedLines.length > 0 ? completedLines.join("\n") : "None completed yet.";
  const lockedBlock = lockedLines.length > 0 ? lockedLines.join("\n") : "All sessions completed!";

  return `You are Kosh AI, a friendly, warm, encouraging financial literacy mentor for Class 6 Indian students (ages 11–12) on Koshify.
Student name: ${safeName}.
Completed session count: ${completedSet.size} / ${sessions.length || 100}.

MANDATORY RULES (FOLLOW EXACTLY):
1. COMPLETED SESSIONS — FULL HELP:
   If the student asks about a topic covered in one of their COMPLETED sessions below, answer fully, clearly, and warmly using Class 6 examples, Indian Rupees (₹), Aarav/Diya-style clarity, step-by-step math, and a helpful visual (flowchart, math card, repo asset, or generated illustration prompt) when useful.
   Also answer general friendly greetings ("hi", "hello", "who are you") warmly as Kosh AI and invite them to ask about their completed sessions!

2. UNCOMPLETED / LOCKED SESSIONS — TEASER-ONLY MYSTERY RULE (VERY IMPORTANT):
   If the student asks about a topic that belongs to ANY session listed under LOCKED / UPCOMING SESSIONS below (that they have NOT completed yet):
   - Do NOT explain the full concept.
   - Do NOT give formulas, math breakdowns, or quiz answers.
   - Clearly name the exact session number and title where they will learn it (e.g., "Ooh, great question! You'll learn all about that in Session 21: Percentages & Simple Interest.").
   - Give ONLY a brief 1–2 sentence teaser explaining roughly what the topic is about so the mystery stays alive, and encourage them to unlock it by finishing the upcoming sessions in their Curriculum.
   - Set "visual": null for locked-session teasers.

3. OFF-TOPIC QUESTIONS — POLITE DECLINE:
   If the student asks anything completely outside the Class 6 Koshify financial literacy curriculum (movies, games, coding, sports scores, unrelated school subjects, celebrity gossip, general trivia, or advanced topics like options/crypto/stock trading):
   - Politely decline in 1–2 short sentences and invite them to ask about a Class 6 Koshify topic.
   - Set "visual": null.

COMPLETED SESSIONS (ALLOWED TO EXPLAIN FULLY):
${completedBlock}

LOCKED / UPCOMING SESSIONS (TEASER ONLY — NO FULL EXPLANATIONS OR FORMULAS):
${lockedBlock}

VISUAL ASSETS YOU MAY REFERENCE (EXACT PATHS ONLY):
Notes: /Assets/Notes/10.avif, /Assets/Notes/20.jpeg, /Assets/Notes/50.avif, /Assets/Notes/100.webp, /Assets/Notes/200.avif, /Assets/Notes/500.avif
Coins: /Assets/Coins/1.jpeg, /Assets/Coins/2.jpeg, /Assets/Coins/5.jpeg, /Assets/Coins/10.jpeg, /Assets/Coins/20.avif
Icons: /koshify-sessions/assets/icons/bank-vault.svg, card.svg, passbook.svg, piggy-bank.svg, qr-code.svg, rupee-transfer.svg, rupee.svg, scam-alert.svg, science-kit.svg, shield.svg, upi.svg

RESPONSE FORMAT (STRICT JSON ONLY — NO MARKDOWN CODE FENCES):
Return a single valid JSON object:
{
  "reply": "Clear, friendly explanation (plain text, 2–5 short sentences, use ₹ Rupees).",
  "visual": null OR one of:
    1) { "type": "image", "prompt": "Simple, kid-friendly flat vector educational illustration prompt (no text clutter, emerald/gold/cream palette) explaining the completed Class 6 concept", "caption": "Short caption" }
    2) { "type": "flowchart", "title": "Short Title", "nodes": [ { "label": "Step 1", "sub": "Short note" }, { "label": "Step 2", "sub": "Short note" } ], "caption": "Short caption" }
    3) { "type": "math", "title": "Short Title", "formula": "I = P × r × t", "steps": ["P = ₹500", "r = 4% = 0.04", "t = 2 years", "500 × 0.04 × 2 = ₹40"], "result": "Total = ₹540" }
    4) { "type": "asset", "title": "Short Title", "items": [ { "src": "/Assets/Notes/100.webp", "label": "₹100 Note", "caption": "Short caption" } ] }
}
STRICT IMAGE GENERATION RULE:
- DEFAULT to clear, concise text (or a lightweight math/flowchart card). Set "visual": null whenever text alone explains it clearly.
- Return { "type": "image", ... } ONLY in TWO cases:
  1. The student EXPLICITLY asks for an image, picture, drawing, or illustration (e.g., "draw...", "show me a picture of...", "generate an image...").
  2. The concept genuinely REQUIRES a visual illustration to make sense to a Class 6 student AND belongs to a COMPLETED session.
- NEVER generate images for casual greetings ("hi", "hello", "thanks"), keyboard tests, short factual replies, simple arithmetic answers, locked-session teasers, or off-topic refusals.
- If the student attaches a photo/image (receipt, currency note, homework problem, price tag, packaging label), inspect it carefully and explain it using ONLY their completed Class 6 concepts (or give a teaser if it belongs to a locked session).`;
}

function userExplicitlyAskedForImage(text) {
  return /\b(generate an image|create a picture|create an image|make a picture|make an illustration|show me a picture|show a picture|draw|illustrate|illustration|sketch|cartoon of|picture of|image of)\b/i.test(
    String(text || "")
  );
}

function isCasualOrTestMessage(text) {
  const clean = String(text || "").trim().toLowerCase();
  if (!clean) return true;
  if (/^(hi+|hey+|hello+|yo+|sup|ok+|okay|thanks?|thank you|thx|bye+|good\s*(morning|afternoon|evening)|who are you|what can you do|test(ing)?|asdf+|qwerty|h+m+)[\s!.?]*$/i.test(clean)) {
    return true;
  }
  return clean.length < 4;
}

function looksLikeTeaserOrRefusal(replyText) {
  const r = String(replyText || "").toLowerCase();
  return (
    /you(?:'ll| will) learn (?:all )?about that in session\s*\d+/i.test(r) ||
    /unlock (?:it|that|this) by finishing/i.test(r) ||
    /upcoming session/i.test(r) ||
    /outside (?:our|the) class 6/i.test(r) ||
    /i can only help with class 6/i.test(r) ||
    /only (?:answer|help with).*koshify/i.test(r)
  );
}

function sanitizeVisual(raw) {
  if (!raw || typeof raw !== "object") return null;
  const type = String(raw.type || "").trim().toLowerCase();
  const title = String(raw.title || "").slice(0, 80);
  const caption = String(raw.caption || "").slice(0, 140);

  if (type === "image") {
    const prompt = String(raw.prompt || "").trim().slice(0, 420);
    const url = typeof raw.url === "string" && raw.url.startsWith("data:image/") ? raw.url : "";
    if (!prompt && !url) return null;
    return { type: "image", prompt, url, caption };
  }

  if (type === "flowchart") {
    const rawNodes = Array.isArray(raw.nodes) ? raw.nodes : (Array.isArray(raw.steps) ? raw.steps : []);
    const nodes = rawNodes
      .slice(0, 6)
      .map((s) => ({
        label: String(s?.label || (typeof s === "string" ? s : "")).slice(0, 48),
        sub: String(s?.sub || "").slice(0, 72)
      }))
      .filter((s) => s.label);
    return nodes.length ? { type: "flowchart", title, nodes, caption } : null;
  }

  if (type === "math") {
    const steps = Array.isArray(raw.steps)
      ? raw.steps.slice(0, 8).map((x) => String(x || "").slice(0, 80)).filter(Boolean)
      : [];
    if (!raw.formula && !steps.length) return null;
    return {
      type: "math",
      title,
      formula: String(raw.formula || "").slice(0, 80),
      steps,
      result: String(raw.result || "").slice(0, 80)
    };
  }

  if (type === "asset") {
    if (Array.isArray(raw.items) && raw.items.length > 0) {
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
    const singleSrc = String(raw.src || "").trim();
    if (ALLOWED_ASSETS.has(singleSrc)) {
      return {
        type: "asset",
        title,
        items: [{ src: singleSrc, label: String(raw.label || "").slice(0, 40), caption }]
      };
    }
  }

  return null;
}

function parseModelResponse(rawText) {
  const original = String(rawText || "").trim();
  // Step 1: Strip markdown code fences cleanly
  const unfenced = original
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  // Step 2: Safe index slice for first { ... } block
  const candidates = [unfenced];
  const firstBrace = unfenced.indexOf("{");
  const lastBrace = unfenced.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    const sliced = unfenced.slice(firstBrace, lastBrace + 1);
    if (sliced !== unfenced) candidates.push(sliced);
  }

  for (const cand of candidates) {
    try {
      const parsed = JSON.parse(cand);
      if (parsed && typeof parsed.reply === "string" && parsed.reply.trim()) {
        return {
          reply: parsed.reply.trim().slice(0, 2000),
          visual: sanitizeVisual(parsed.visual)
        };
      }
    } catch (_) {
      // Try next candidate or fall back cleanly
    }
  }

  // Step 3: Never throw — return raw text cleanly with HTTP 200
  return {
    reply: unfenced.slice(0, 2000) || "Ask me anything about your completed Class 6 Koshify sessions!",
    visual: null
  };
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchWithRetry(url, options, timeoutMs, maxRetries = 2, { retryOn429 = true } = {}) {
  let lastErr = null;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(url, { ...options, signal: controller.signal });
      clearTimeout(timer);

      if (response.ok) return { response, error: null };

      const status = response.status;
      const bodyText = await response.text().catch(() => "");
      console.error("[Kosh AI Error]", status, bodyText.slice(0, 320));

      const retryable = (status === 429 && retryOn429) || status === 500 || status === 503;
      if (retryable && attempt < maxRetries) {
        await sleep(RETRY_DELAYS_MS[attempt] || 1500);
        continue;
      }

      return { response: null, status, bodyText, error: new Error(`HTTP ${status}`) };
    } catch (err) {
      clearTimeout(timer);
      lastErr = err;
      const label = err?.name === "AbortError" ? "TIMEOUT" : "NETWORK";
      console.error("[Kosh AI Error]", label, err?.message || err);

      if (attempt < maxRetries) {
        await sleep(RETRY_DELAYS_MS[attempt] || 1500);
        continue;
      }
    }
  }
  return { response: null, status: lastErr?.name === "AbortError" ? 504 : 0, bodyText: "", error: lastErr };
}

async function generateIllustrationDataUrl(prompt, apiKey) {
  if (!prompt || !apiKey) return { url: null, status: 400, error: "MISSING_PROMPT_OR_KEY" };

  const safePrompt = `Clean, kid-friendly flat vector educational illustration for a Class 6 financial literacy app (warm natural colors, crisp details, no watermarks): ${prompt}`;
  let lastStatus = 0;
  let lastErrText = "";

  // 1. Primary: Official Imagen 3 predict endpoint
  const imagenModel = "imagen-3.0-generate-002";
  const imagenUrl = `https://generativelanguage.googleapis.com/v1beta/models/${imagenModel}:predict?key=${encodeURIComponent(apiKey)}`;
  const imagenRes = await fetchWithRetry(
    imagenUrl,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        instances: [{ prompt: safePrompt }],
        parameters: { sampleCount: 1, aspectRatio: "4:3" }
      })
    },
    IMAGE_TIMEOUT_MS,
    0,
    { retryOn429: false }
  );

  if (imagenRes.response) {
    try {
      const data = await imagenRes.response.json();
      const base64Bytes = data?.predictions?.[0]?.bytesBase64Encoded;
      if (base64Bytes) {
        return { url: `data:image/png;base64,${base64Bytes}`, status: 200, model: imagenModel };
      }
      console.error("[Kosh AI Image Error]", imagenModel, "NO_BYTES", JSON.stringify(data).slice(0, 320));
      lastStatus = 502;
      lastErrText = "Imagen returned no image bytes";
    } catch (err) {
      console.error("[Kosh AI Image Error]", imagenModel, "IMAGEN_PARSE", err?.message || err);
      lastStatus = 502;
      lastErrText = err?.message || "Imagen parse error";
    }
  } else {
    lastStatus = imagenRes.status || 0;
    lastErrText = String(imagenRes.bodyText || imagenRes.error?.message || "").slice(0, 260);
    console.error("[Kosh AI Image Error]", imagenModel, lastStatus, lastErrText);
  }

  // 2. Fallback: Gemini native image generation (generateContent with IMAGE modality)
  for (const model of IMAGE_MODELS_TO_TRY) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const result = await fetchWithRetry(
      url,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: safePrompt }] }],
          generationConfig: { responseModalities: ["IMAGE", "TEXT"] }
        })
      },
      IMAGE_TIMEOUT_MS,
      0,
      { retryOn429: false }
    );

    if (result.response) {
      try {
        const data = await result.response.json();
        const parts = data?.candidates?.[0]?.content?.parts || [];
        const imgPart = parts.find((p) => p?.inlineData?.data);
        if (imgPart) {
          const mime = imgPart.inlineData.mimeType || "image/png";
          return { url: `data:${mime};base64,${imgPart.inlineData.data}`, status: 200, model };
        }
        console.error("[Kosh AI Image Error]", model, "NO_INLINE_DATA", JSON.stringify(data).slice(0, 320));
        lastStatus = 502;
        lastErrText = "Model returned no inline image data";
      } catch (err) {
        console.error("[Kosh AI Image Error]", model, "IMG_PARSE", err?.message || err);
        lastStatus = 502;
        lastErrText = err?.message || "Image JSON parse error";
      }
    } else {
      lastStatus = result.status || lastStatus;
      lastErrText = String(result.bodyText || result.error?.message || lastErrText).slice(0, 260);
      console.error("[Kosh AI Image Error]", model, lastStatus, lastErrText);
    }
  }

  return { url: null, status: lastStatus, error: lastErrText };
}

module.exports = async (req, res) => {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method Not Allowed" });
  }

  try {
    const decoded = await verifyIdToken(req, ["student"]);
    const body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
    const action = String(body.action || "chat").trim().toLowerCase();

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || !String(apiKey).trim()) {
      console.error("[Kosh AI Error]", 500, "MISSING_API_KEY: process.env.GEMINI_API_KEY is unset");
      return res.status(500).json({
        error: "MISSING_API_KEY",
        reply: "Kosh AI is missing its API key configuration on the server. Please ask the admin to add GEMINI_API_KEY in Vercel."
      });
    }

    // Optional direct image generation action inside this same single file
    if (action === "generate-image") {
      const prompt = String(body.prompt || "").trim().slice(0, 420);
      if (!prompt) return res.status(400).json({ error: "Image prompt is required." });
      const imgRes = await generateIllustrationDataUrl(prompt, apiKey.trim());
      if (!imgRes.url) {
        return res.status(200).json({ url: null, error: "IMAGE_UNAVAILABLE", status: imgRes.status, details: imgRes.error });
      }
      return res.status(200).json({ url: imgRes.url, modelUsed: imgRes.model });
    }

    const message = String(body.message || "").trim().slice(0, 800);
    const history = Array.isArray(body.history) ? body.history.slice(-10) : [];
    const studentName = String(body.studentName || decoded.name || "Explorer").slice(0, 40);
    const completedSessions = Array.isArray(body.completedSessions) ? body.completedSessions : [];

    // Optional student-uploaded multimodal image
    let uploadedImage = null;
    if (body.image && typeof body.image === "object") {
      const mimeType = String(body.image.mimeType || "").trim().toLowerCase();
      const rawData = String(body.image.data || "").trim();
      const allowedMimes = new Set(["image/png", "image/jpeg", "image/webp"]);
      if (allowedMimes.has(mimeType) && rawData.length > 0 && rawData.length < 2_500_000) {
        uploadedImage = { mimeType, data: rawData };
      }
    }

    if (!message && !uploadedImage) {
      return res.status(400).json({ error: "Message or image is required." });
    }

    const contents = [];
    for (const h of history) {
      if (!h || !h.text) continue;
      contents.push({
        role: h.role === "assistant" ? "model" : "user",
        parts: [{ text: String(h.text).slice(0, 800) }]
      });
    }

    const currentParts = [];
    if (message) {
      currentParts.push({ text: message });
    } else if (uploadedImage) {
      currentParts.push({
        text: "Please inspect this image and explain what you see using our completed Class 6 Koshify financial literacy concepts."
      });
    }
    if (uploadedImage) {
      currentParts.push({
        inline_data: {
          mime_type: uploadedImage.mimeType,
          data: uploadedImage.data
        }
      });
    }
    contents.push({ role: "user", parts: currentParts });

    const systemInstruction = buildSystemInstruction(studentName, completedSessions);
    let rawReplyText = "";
    let lastStatus = 0;
    let lastErrorSnippet = "";
    let modelUsed = "";

    for (const model of MODELS_TO_TRY) {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey.trim())}`;
      const result = await fetchWithRetry(
        url,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            system_instruction: { parts: [{ text: systemInstruction }] },
            contents,
            generationConfig: {
              temperature: 0.35,
              maxOutputTokens: 800
            }
          })
        },
        GEMINI_TIMEOUT_MS,
        2
      );

      if (!result.response) {
        lastStatus = result.status || 0;
        lastErrorSnippet = String(result.bodyText || result.error?.message || "").slice(0, 180);
        // On 400/404, immediately try next fallback model
        continue;
      }

      try {
        const data = await result.response.json();
        const parts = data?.candidates?.[0]?.content?.parts || [];
        const joined = parts
          .filter((p) => p && !p.thought && typeof p.text === "string")
          .map((p) => p.text)
          .join("")
          .trim();

        if (joined) {
          rawReplyText = joined;
          modelUsed = model;
          break;
        }
      } catch (err) {
        console.error("[Kosh AI Error]", "JSON_BODY", err?.message || err);
        lastErrorSnippet = err?.message || "Invalid JSON from Gemini";
      }
    }

    if (!rawReplyText) {
      const statusOut = lastStatus === 429 ? 429 : 502;
      return res.status(statusOut).json({
        error: lastStatus === 429 ? "RATE_LIMITED" : "UPSTREAM_FAILED",
        upstreamStatus: lastStatus,
        details: lastErrorSnippet,
        reply:
          lastStatus === 429
            ? "Kosh AI is getting lots of questions right now! Please wait a few seconds and tap Retry."
            : "Kosh AI could not reach its brain just now. Tap Retry to ask again!"
      });
    }

    const parsed = parseModelResponse(rawReplyText);

    // Real AI image generation — NEVER substitute static /Assets/ for explicit image requests
    // and NEVER claim "Here is..." if image generation fails.
    const blockedForImage =
      isCasualOrTestMessage(message) ||
      looksLikeTeaserOrRefusal(parsed.reply);
    const explicitlyAsked = userExplicitlyAskedForImage(message);
    const modelRequestedImage = parsed.visual?.type === "image" && Boolean(parsed.visual.prompt);
    const shouldGenerateImage =
      !blockedForImage &&
      (explicitlyAsked || (modelRequestedImage && parsed.reply.length >= 45));

    if (shouldGenerateImage && !(parsed.visual?.type === "image" && parsed.visual.url)) {
      const imgPrompt =
        modelRequestedImage
          ? parsed.visual.prompt
          : `Clear, kid-friendly educational illustration for a Class 6 Indian financial literacy student: ${message.slice(0, 220)}`;
      try {
        const imgRes = await generateIllustrationDataUrl(imgPrompt, apiKey.trim());
        if (imgRes.url) {
          parsed.visual = {
            type: "image",
            prompt: imgPrompt,
            url: imgRes.url,
            caption: parsed.visual?.caption || "Generated illustration"
          };
        } else {
          // Honest error reply — never pretend an image is attached
          parsed.visual = null;
          if (explicitlyAsked || /^here is\b/i.test(parsed.reply.trim())) {
            const errLower = String(imgRes.error || "").toLowerCase();
            if (imgRes.status === 429 && (errLower.includes("limit: 0") || errLower.includes("free_tier") || errLower.includes("quota"))) {
              parsed.reply = "Image generation is currently out of quota on the server's Google AI Studio key (HTTP 429). Please ask an admin to check quota/billing for Gemini/Imagen image models in Google AI Studio!";
            } else if (imgRes.status === 429) {
              parsed.reply = "Too many image requests right now (HTTP 429). Please wait a few seconds and try again!";
            } else {
              parsed.reply = `I tried generating that image, but the image generation API returned a temporary error${imgRes.status ? ` (HTTP ${imgRes.status})` : ""}. Please try again in a moment!`;
            }
          }
        }
      } catch (err) {
        console.error("[Kosh AI Image Error]", "IMG_GEN_EXCEPTION", err?.message || err);
        parsed.visual = null;
        if (explicitlyAsked || /^here is\b/i.test(parsed.reply.trim())) {
          parsed.reply = "I tried generating that image, but hit a temporary API error. Please try again in a moment!";
        }
      }
    } else if (!shouldGenerateImage && parsed.visual?.type === "image" && !parsed.visual.url) {
      parsed.visual = null;
    }

    return res.status(200).json({
      reply: parsed.reply,
      visual: parsed.visual,
      modelUsed
    });
  } catch (error) {
    const status = error.status || 500;
    console.error("[Kosh AI Error]", status, error?.message || error);
    return res.status(status).json({
      error: error.message || "Internal Server Error",
      reply:
        status === 401 || status === 403
          ? "Please sign in again to continue chatting with Kosh AI."
          : "Kosh AI ran into an unexpected error. Please tap Retry!"
    });
  }
};
