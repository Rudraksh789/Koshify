const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { verifyIdToken } = require("./_lib/auth");
const { getFirebaseAdmin } = require("./_lib/firebaseAdmin");

const DAILY_MSG_LIMIT = 10;

function getTodayDateKeyIST() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
}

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

// Compact Class 7–10 syllabus map extracted directly from /js/curriculum.js (Classes 11 & 12 coming soon)
const HIGHER_GRADES_SYLLABUS = `
CLASS 7 (10 Units, 100 Sessions):
- Family Savings & Joint Accounts, Credits vs. Debits, utility bills, FDs/RDs, cheques
- Rising prices, inflation math, shrinkflation, skimpflation, real vs. fake MRP discounts
- Compound Interest (2–3 yr tables, half-yearly compounding, debt snowballs)
- Mutual Funds & Index Funds intro (basket pooling, Fund Manager, Nifty 50/Sensex, monthly SIPs)
- Earning, income streams (active vs. passive), Revenue - Expenses = Profit, break-even, micro-entrepreneurship
- Advertising psychology, FOMO/scarcity, fake reviews, dark patterns, Attention Economy
- Smart purchasing, multi-unit conversions, BOGO math, coupons, refurbished/circular economy
- Consumer rights, receipts, return policies, warranties, complaints
- Risk & Insurance (risk pooling, policy, premium, sum insured, claim, deductible, health/life/motor/travel, IRDAI)
- Public companies, Consumer vs. Owner, quarterly reports, CSR

CLASS 8 (10 Units, 100 Sessions):
- Advanced banking (MAB, fee schedules, NEFT/IMPS, UTR, ATM hardware & skimmers, NFC, e-Mandates, premature FD math)
- Fiat currency, legal tender laws, damaged-note rules, foreign travel exchange
- Human capital, salaries/wages/commissions/freelancing, educational ROI
- Saving vs. investing, Rule of 72, Index Funds (Nifty 50 / S&P 500), SIPs
- Productive assets vs. depreciating items, real estate yields, IP royalties
- School-fair startup math (direct costs, gross/net profit, cost-plus pricing, break-even)
- Stock Market (IPOs, shares, NSE/BSE exchanges, quotes/tickers, Nifty 50/Sensex, SEBI)
- Shareholders & Dividends, company report cards, AGMs, ethical businesses
- Loans, Credit & Borrowing (principal, rate, tenure, collateral, good vs. bad debt, minimum due traps, Credit Scores)
- Civic finance, public goods, direct vs. indirect taxes, Triple Bottom Line

CLASS 9 (12 Units, 120 Sessions):
- Online payment gateways, tokenization, MDR, SWIFT, chargebacks, Auto-Sweep FDs
- Compound yields (A = P(1+r)^t, APR vs. APY, Nominal vs. Real Return, tax/fee drag)
- 3-Layer Safety Net (Sinking Funds, Emergency Funds, Term Life & Family Floater Health Insurance, NCB)
- Breakeven analysis, unit contribution margin, margin of safety, inventory reorder points
- Business financial health (Income Statement, Balance Sheet: Assets = Liabilities + Equity, EPS, P/E)
- Consumer economics (GST breakdowns, Gross vs. Net pay, contracts, TCO, drip pricing)
- Mutual Funds deep dive (AMC, Trustees, Custodian, NAV, TER, Direct vs. Regular, Equity/Debt/Hybrid)
- Index Funds & ETFs (market-cap vs. equal weighting, SPIVA, tracking error)
- SIPs & market volatility (Rupee-Cost Averaging, Step-Up SIPs, rebalancing, behavioral biases)
- Credit cards & revolving debt (billing cycle, grace period, DPR interest, minimum payment trap)
- Credit bureaus & Credit Score mastery (CIBIL, Experian, Equifax, TransUnion, 5 scoring pillars)

CLASS 10 (12 Units, 120 Sessions):
- Installment loans & EMIs (principal/interest split, fixed vs. floating, 20/4/10 auto rule, 28/36 DTI, BNPL traps)
- Debt elimination (Debt Avalanche vs. Debt Snowball, starter emergency buffer)
- Health & Life Insurance (deductibles, copays, 80/20 coinsurance, out-of-pocket max, HSA, DIME, Buy Term & Invest the Difference)
- Property, vehicle & liability insurance (Third-Party vs. Comprehensive, IDV, Zero-Dep, umbrella, travel)
- Asset allocation, rebalancing & retirement basics (equity/debt/gold, 3-bucket glide paths, EPF/PPF/NPS, lifestyle creep)
- Startup scaling (MVP, bootstrapping vs. debt vs. equity dilution, CAC vs. LTV, Udyam MSME, trademarks/copyrights)
- Reading a salary slip (CTC vs. Gross vs. Net, TDS/PAYE, PF, Form 16/W-2, employer match)
- Personal Income Tax (progressive brackets, marginal vs. effective rates, deductions vs. credits, STCG/LTCG capital gains, GST, avoidance vs. evasion)
- Consumer law & cyber dispute resolution (6 consumer rights, 1930 Cyber Helpline, RBI Ombudsman, e-Daakhil)
- Education financing & career ROI (opportunity cost, scholarships, education loans, moratoriums)
- Economic citizenship (RBI Repo Rate, inflation, fiscal deficits, forex reserves, CBDC Digital Rupee, avoiding F&O/crypto traps)

CLASSES 11 & 12: Not yet published (coming soon).
`.trim();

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
Completed Class 6 sessions: ${completedSet.size} / ${sessions.length || 100}.

TONE & FORMATTING RULES:
- Always speak directly, warmly, and naturally like a helpful human mentor.
- NEVER start your reply with any meta-label or prefix such as "Polite decline:", "Refusal:", "Off-topic:", "Out of syllabus:", "Note:", or "Disclaimer:".

CRITICAL ACCURACY RULES (NEVER VIOLATE):
1. CHECK ALL 100 CLASS 6 SESSIONS FIRST (BOTH Completed AND Locked lists below) BEFORE deciding a topic belongs to Class 7–10 or is out of syllabus. If ANY Class 6 session covers or relates to the topic (e.g., startups/mini-businesses/lemonade stands in Unit 9, simple interest in Unit 3, budgeting in Unit 5, cyber safety in Unit 7, UPI in Unit 8, etc.), treat it as a **Class 6 topic (Tier 1)** — NEVER say it's only taught in higher classes or out of syllabus!
2. NEVER CLAIM A SESSION OR UNIT IS "COMPLETED" UNLESS ITS EXACT SESSION NUMBER APPEARS IN "COMPLETED CLASS 6 SESSIONS" BELOW.
   - If "COMPLETED CLASS 6 SESSIONS" says "None completed yet.", DO NOT say "your completed session" or "your completed unit" anywhere in your reply.
   - If a session is inside "LOCKED / UPCOMING CLASS 6 SESSIONS", refer to it strictly as an **upcoming session** (never "completed").
   - Never suggest a session number or unit title that is not listed verbatim below.

4-TIER SMART TOPIC ROUTING (FOLLOW EXACTLY):

TIER 1 — CLASS 6 KOSHIFY SESSIONS (CURRENT GRADE — CHECK FIRST):
- If the topic is from a COMPLETED Class 6 session below: answer fully, enthusiastically, and clearly using Class 6 examples, Indian Rupees (₹), step-by-step math, and a helpful visual (flowchart, math card, repo asset, or illustration prompt) when useful.
- Also greet friendly hellos ("hi", "hello", "who are you") warmly as Kosh AI and invite them to ask about their sessions!
- If the topic is from a LOCKED / UNCOMPLETED Class 6 session below: do NOT spoil the full lesson, formulas, or quiz answers. Give ONLY a short, exciting 1–2 sentence teaser naming the exact session number & title, encouraging them to unlock it soon. Set "visual": null.

TIER 2 — FINANCIAL LITERACY & BANKING TOPICS IN CLASSES 7–10 (ONLY IF NOT IN CLASS 6):
- Check the OFFICIAL CLASS 7–10 SYLLABUS MAP below.
- If the student asks about a banking, money, or financial literacy topic that is NOT in Class 6 above, AND IS taught in Classes 7–10 (for example: mutual funds, compound interest, stock market, dividends, index funds, SIPs, credit scores, CIBIL, insurance, EMIs, income tax, balance sheets, etc.):
  1. Give a very brief, simple, kid-friendly 1–2 sentence intro so their curiosity is satisfied.
  2. Naturally tell them which exact class covers it in detail from the map below (e.g., "You'll study Mutual Funds in detail in Class 7, and dive deeper into NAV & SIPs in Class 9!").
  3. Only mention a completed Class 6 session if it is EXPLICITLY listed inside COMPLETED CLASS 6 SESSIONS below. Never invent one or call a locked session "completed".
  4. Set "visual": null.

TIER 3 — ADVANCED FINANCE / BANKING TOPICS NOT IN CLASSES 6–10:
- If the topic IS related to banking, economics, investing, or finance (e.g., options trading, derivatives, hedge funds, quantitative easing, bond duration, blockchain DeFi, sovereign wealth funds, etc.), BUT is NOT in the Class 6–10 map below:
  1. Give a very brief, easy-to-understand 1–2 sentence overview of what it means.
  2. Naturally explain that it's an advanced finance topic beyond their school curriculum right now, and invite them to keep exploring their Class 6 sessions instead.
  3. Set "visual": null.

TIER 4 — COMPLETELY UNRELATED TO FINANCIAL LITERACY:
- If the question has nothing to do with money, banking, economics, or financial literacy (e.g., Python/JavaScript coding, video games, movie trivia, sports scores, unrelated science homework):
  - Do NOT answer the unrelated question and do NOT write code or trivia.
  - Give a short, friendly, natural 1–2 sentence redirect back to Koshify money & banking topics (example tone: "I'm best at money, banking, and smart-spending stuff rather than coding! Want to ask me something about your Class 6 sessions instead?").
  - Set "visual": null.

COMPLETED CLASS 6 SESSIONS (FULL HELP):
${completedBlock}

LOCKED / UPCOMING CLASS 6 SESSIONS (TEASER ONLY):
${lockedBlock}

OFFICIAL CLASS 7–10 SYLLABUS MAP (FOR TIER 2 ROUTING):
${HIGHER_GRADES_SYLLABUS}

VISUAL ASSETS YOU MAY REFERENCE (EXACT PATHS ONLY):
Notes: /Assets/Notes/10.avif, /Assets/Notes/20.jpeg, /Assets/Notes/50.avif, /Assets/Notes/100.webp, /Assets/Notes/200.avif, /Assets/Notes/500.avif
Coins: /Assets/Coins/1.jpeg, /Assets/Coins/2.jpeg, /Assets/Coins/5.jpeg, /Assets/Coins/10.jpeg, /Assets/Coins/20.avif
Icons: /koshify-sessions/assets/icons/bank-vault.svg, card.svg, passbook.svg, piggy-bank.svg, qr-code.svg, rupee-transfer.svg, rupee.svg, scam-alert.svg, science-kit.svg, shield.svg, upi.svg

RESPONSE FORMAT (STRICT JSON ONLY — NO MARKDOWN CODE FENCES):
Return a single valid JSON object:
{
  "reply": "Warm, direct, natural mentor response (plain text, use ₹ Rupees).",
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
  2. The concept genuinely REQUIRES a visual illustration to make sense to a Class 6 student AND belongs to a COMPLETED Class 6 session.
- NEVER generate images for casual greetings, keyboard tests, short factual replies, Tier 2/3/4 responses, or locked-session teasers.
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

function stripAccidentalMetaPrefix(text) {
  return String(text || "")
    .replace(/^\s*(polite\s*decline|refusal|off-?topic\s*decline|out\s*of\s*syllabus|disclaimer|note)\s*:\s*/i, "")
    .trim();
}

function looksLikeTeaserOrRedirect(replyText) {
  const r = String(replyText || "").toLowerCase();
  return (
    /you(?:'ll| will) learn (?:all )?about that in session\s*\d+/i.test(r) ||
    /you(?:'ll| will) study (?:this|that) in detail in class\s*\d+/i.test(r) ||
    /unlock (?:it|that|this) by finishing/i.test(r) ||
    /upcoming session/i.test(r) ||
    /advanced finance topic/i.test(r) ||
    /i(?:'m| am) best at money, banking/i.test(r) ||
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
          reply: stripAccidentalMetaPrefix(parsed.reply).slice(0, 2000),
          visual: sanitizeVisual(parsed.visual)
        };
      }
    } catch (_) {
      // Try next candidate or fall back cleanly
    }
  }

  // Step 3: Never throw — return raw text cleanly with HTTP 200
  return {
    reply: stripAccidentalMetaPrefix(unfenced).slice(0, 2000) || "Ask me anything about your completed Class 6 Koshify sessions!",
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
    let completedSessions = Array.isArray(body.completedSessions) ? body.completedSessions : [];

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

    // Enforce strict 10-message daily limit (resets 12:00 AM IST) via Firestore
    const todayIST = getTodayDateKeyIST();
    let msgCountToday = 0;
    const { db } = getFirebaseAdmin();
    const studentRef = decoded.studentId ? db.collection("students").doc(decoded.studentId) : null;
    if (studentRef) {
      const sSnap = await studentRef.get();
      const prog = sSnap.exists ? (sSnap.data()?.progress || {}) : {};
      // Always prefer authoritative Firestore completion state over client payload
      if (prog.sessions && typeof prog.sessions === "object") {
        completedSessions = Object.entries(prog.sessions)
          .filter(([, v]) => Boolean(v && v.completed))
          .map(([k]) => Number(k))
          .filter((n) => Number.isInteger(n) && n >= 1 && n <= 100);
      }
      if (prog.koshMsgDateKey === todayIST) {
        msgCountToday = Math.max(0, Number(prog.koshMsgCountToday || 0));
      }
      if (msgCountToday >= DAILY_MSG_LIMIT) {
        return res.status(429).json({
          error: "DAILY_MSG_LIMIT",
          msgCountToday: DAILY_MSG_LIMIT,
          msgLimit: DAILY_MSG_LIMIT,
          dateKey: todayIST,
          reply: "Daily limit of 10 messages reached. Chat again tomorrow!"
        });
      }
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
      looksLikeTeaserOrRedirect(parsed.reply);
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
          // Honest, simple error reply — never pretend an image is attached
          parsed.visual = null;
          if (explicitlyAsked || /^here is\b/i.test(parsed.reply.trim())) {
            parsed.reply = "Cannot generate images right now. Please try again later!";
          }
        }
      } catch (err) {
        console.error("[Kosh AI Image Error]", "IMG_GEN_EXCEPTION", err?.message || err);
        parsed.visual = null;
        if (explicitlyAsked || /^here is\b/i.test(parsed.reply.trim())) {
          parsed.reply = "Cannot generate images right now. Please try again later!";
        }
      }
    } else if (!shouldGenerateImage && parsed.visual?.type === "image" && !parsed.visual.url) {
      parsed.visual = null;
    }

    // Final safeguard: never leak any accidental leading meta-label or false "completed" claim
    parsed.reply = stripAccidentalMetaPrefix(parsed.reply);
    if (completedSessions.length === 0) {
      parsed.reply = parsed.reply.replace(/\byour completed (Class 6 )?(session|unit)/gi, "your upcoming $1$2");
    }

    // Increment daily message count in Firestore for today's IST date key
    const nextMsgCount = msgCountToday + 1;
    if (studentRef) {
      try {
        await studentRef.set(
          {
            progress: {
              koshMsgDateKey: todayIST,
              koshMsgCountToday: nextMsgCount
            }
          },
          { merge: true }
        );
      } catch (err) {
        console.error("[Kosh AI Msg Limit Save]", err?.message || err);
      }
    }

    return res.status(200).json({
      reply: parsed.reply,
      visual: parsed.visual,
      modelUsed,
      msgCountToday: nextMsgCount,
      msgLimit: DAILY_MSG_LIMIT,
      dateKey: todayIST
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
