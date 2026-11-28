const express = require("express");

const { getClient, getModel } = require("./groqClient");
const { cleanJsonOutput, normalizeNumber } = require("./helpers");
const buildSafeProductQuery = require("./queryBuilder");
const scoreProduct = require("./relevanceScorer");
const sanitizeMongoFilter = require("./sanitizers");
const detectSmallTalk = require("./smallTalk");

const generatePrompt = require("../../prompts/generatePromptV1");
const generateChatPrompt = require("../../prompts/generateChatPrompt");

const Products = require("../../models/productsModel");
const Category = require("../../models/categoryModel");

const router = express.Router();

// ======================================
// AI INTENT COMPLETION
// ======================================
//
// LLMs occasionally wrap JSON in markdown or return
// truncated / chatty output. A single parse failure
// used to surface as "Could not understand the request".
//
// Strategy (stops at the first valid JSON):
//   1. JSON mode + temperature 0.1   (normal case)
//   2. JSON mode + temperature 0     (retry, more deterministic)
//   3. plain mode + temperature 0    (for models without JSON mode)
// ======================================

const INTENT_SYSTEM_PROMPT =
  "Return ONLY valid JSON. Do not use markdown. Do not include explanations outside JSON.";

const INTENT_ATTEMPTS = [
  { jsonMode: true, temperature: 0.1 },
  { jsonMode: true, temperature: 0 },
  { jsonMode: false, temperature: 0 },
];

async function requestIntent(groq, prompt) {
  let lastRaw = "";

  for (const attempt of INTENT_ATTEMPTS) {
    const payload = {
      model: getModel(),
      messages: [
        { role: "system", content: INTENT_SYSTEM_PROMPT },
        { role: "user", content: prompt },
      ],
      temperature: attempt.temperature,
      max_tokens: 700,
    };

    if (attempt.jsonMode) {
      payload.response_format = { type: "json_object" };
    }

    let response;

    try {
      response = await groq.chat.completions.create(payload);
    } catch (error) {
      // Not every Groq model supports JSON mode. A 400 here
      // means "unsupported", so fall through to the next
      // attempt instead of failing the whole request.
      if (attempt.jsonMode && error?.status === 400) {
        console.warn(
          "AI JSON mode not supported, retrying without it:",
          error?.message
        );
        continue;
      }

      throw error;
    }

    const raw = response.choices?.[0]?.message?.content?.trim();

    if (!raw) {
      continue;
    }

    const intent = cleanJsonOutput(raw);

    if (intent) {
      return { intent, raw };
    }

    lastRaw = raw;
  }

  return { intent: null, raw: lastRaw };
}

// ======================================
// OLD ENDPOINT — SEARCH AI
// ======================================
//
// Lets the LLM generate raw MongoDB
// filters. Kept for backward compat.
// ======================================

router.post("/search-ai", async (req, res) => {
  try {
    const { userQuery } = req.body;

    if (!userQuery || !userQuery.trim()) {
      return res.status(400).json({
        success: false,
        message: "User query is required",
      });
    }

    const groq = getClient();

    if (!groq) {
      return res.status(503).json({
        success: false,
        message: "AI service not configured. Set GROQ_API_KEY in .env",
      });
    }

    const prompt = generatePrompt(userQuery);

    const response = await groq.chat.completions.create({
      model: getModel(),
      messages: [
        {
          role: "user",
          content: prompt,
        },
      ],
      temperature: 0.2,
      max_tokens: 512,
    });

    const rawOutput = response.choices?.[0]?.message?.content?.trim();

    if (!rawOutput) {
      return res.status(500).json({
        success: false,
        message: "AI could not generate a response",
      });
    }

    const filterLogic = cleanJsonOutput(rawOutput);

    if (!filterLogic) {
      console.error("Invalid AI JSON:", rawOutput);

      return res.status(500).json({
        success: false,
        message: "AI returned an invalid response",
      });
    }

    const safeFilter = sanitizeMongoFilter(filterLogic);

    const productsData = await Products.find(safeFilter)
      .populate("category")
      .limit(20);

    return res.json({
      success: true,
      message: "Success",
      data: productsData,
    });
  } catch (error) {
    console.error("search-ai Error:", error);

    return res.status(500).json({
      success: false,
      message: "AI search failed",
    });
  }
});

// ======================================
// NEW ENDPOINT — AI CHAT ASSISTANT
// ======================================
//
// Flow:
//   1. Validate user message
//   2. Fetch categories from DB
//   3. Generate structured intent via LLM
//   4. Build safe MongoDB query from intent
//   5. Query products
//   6. Score relevance (when no explicit sort)
//   7. Return ranked results
// ======================================

router.post("/chat", async (req, res) => {
  try {
    const { message } = req.body;

    // --------------------------------------
    // 1. Validate user message
    // --------------------------------------

    if (!message || typeof message !== "string" || !message.trim()) {
      return res.status(400).json({
        success: false,
        message: "Message is required",
      });
    }

    const userMessage = message.trim().slice(0, 1000);

    // --------------------------------------
    // 1B. SMALL TALK (deterministic)
    // --------------------------------------
    //
    // Pure greetings / thanks / goodbyes never
    // need an LLM call. This makes the bot feel
    // instant and guarantees no product dump.
    // --------------------------------------

    const smallTalk = detectSmallTalk(userMessage);

    if (smallTalk) {
      return res.json({
        success: true,
        reply: smallTalk.reply,
        products: [],
      });
    }

    // --------------------------------------
    // 2. Get Groq client
    // --------------------------------------

    const groq = getClient();

    if (!groq) {
      return res.status(503).json({
        success: false,
        message: "AI service not configured. Set GROQ_API_KEY in .env",
      });
    }

    // --------------------------------------
    // 3. Fetch categories
    // --------------------------------------

    const categories = await Category.find()
      .select("_id name subcategory")
      .lean();

    // --------------------------------------
    // 4. Generate AI intent
    // --------------------------------------

    const prompt = generateChatPrompt(userMessage, categories);

    const { intent, raw: rawOutput } = await requestIntent(groq, prompt);

    if (!intent) {
      console.error("Invalid AI output:", rawOutput);

      return res.status(500).json({
        success: false,
        message: "Could not understand the request. Please try again.",
      });
    }

    console.log("AI Intent:", JSON.stringify(intent, null, 2));

    // --------------------------------------
    // 5B. GREETING / SMALL TALK
    // --------------------------------------
    //
    // If the message is only a greeting or
    // conversation, reply WITHOUT products
    // instead of returning random items.
    // --------------------------------------

    if (
      intent &&
      (intent.type === "greeting" || intent.type === "conversation")
    ) {
      const reply =
        typeof intent.reply === "string" && intent.reply.trim()
          ? intent.reply.trim()
          : "Hi there! I'm VestiQ AI, your shopping assistant. What are you looking for today?";

      return res.json({
        success: true,
        reply,
        products: [],
      });
    }

    // --------------------------------------
    // 6. Build MongoDB query
    // --------------------------------------

    const { filter, sort, limit, keywords, subcategory } =
      await buildSafeProductQuery(intent, categories);

    console.log("Mongo Filter:", JSON.stringify(filter, null, 2));

    // --------------------------------------
    // 6B. NO SEARCH CRITERIA — CLARIFY
    // --------------------------------------
    //
    // If the user gave no category, keywords,
    // price, discount or stock condition,
    // do NOT dump random products — ask what
    // they are looking for.
    // --------------------------------------

    const hasCriteria =
      Object.keys(filter).length > 0 || keywords.length > 0;

    if (!hasCriteria) {
      return res.json({
        success: true,
        reply:
          "Sure — tell me a bit more so I can find the right picks: category (men, women, kids), product type (shirt, dress, jeans), color, or a budget like \"under 2000\".",
        products: [],
      });
    }

    // --------------------------------------
    // 7. Query products
    // --------------------------------------

    let query = Products.find(filter).populate("category");

    if (sort) {
      query = query.sort(sort);
    }

    let products = await query.lean();

    // --------------------------------------
    // 8. Relevance scoring (no explicit sort)
    // --------------------------------------

    const safeLimit =
      Number.isInteger(limit) && limit > 0 ? Math.min(limit, 20) : 20;

    if (keywords.length > 0 && !sort) {
      products = products
        .map((product) => ({
          ...product,
          _relevanceScore: scoreProduct(product, keywords),
        }))
        .sort((a, b) => b._relevanceScore - a._relevanceScore)
        .slice(0, safeLimit)
        .map(({ _relevanceScore, ...rest }) => rest);
    } else {
      products = products.slice(0, safeLimit);
    }

    // --------------------------------------
    // 9. Friendly reply
    // --------------------------------------

    // Build a short human summary of the
    // conditions we actually applied, so the
    // user can see the bot respected them.
    const applied = [];

    if (subcategory) {
      applied.push(subcategory.toLowerCase());
    }

    if (keywords.length > 0) {
      applied.push(...keywords);
    }

    const minPrice = normalizeNumber(intent.minPrice);
    const maxPrice = normalizeNumber(intent.maxPrice);

    if (minPrice !== null && maxPrice !== null) {
      applied.push(
        `between ₹${minPrice.toLocaleString("en-IN")} and ₹${maxPrice.toLocaleString("en-IN")}`
      );
    } else if (maxPrice !== null) {
      applied.push(`under ₹${maxPrice.toLocaleString("en-IN")}`);
    } else if (minPrice !== null) {
      applied.push(`above ₹${minPrice.toLocaleString("en-IN")}`);
    }

    const conditionText =
      applied.length > 0 ? ` for ${applied.join(" ")}` : "";

    let reply;

    if (products.length === 0) {
      reply =
        `I couldn't find any products${conditionText}. ` +
        `Try removing one condition (for example the colour), widening the budget, or picking a different category.`;
    } else if (products.length === 1) {
      reply = `I found 1 product${conditionText}:`;
    } else {
      reply = `I found ${products.length} products${conditionText}:`;
    }

    // --------------------------------------
    // 10. Response
    // --------------------------------------

    return res.json({
      success: true,
      reply,
      products,
    });
  } catch (error) {
    console.error("AI Chat Error:", error);

    if (error?.status === 401) {
      return res.status(500).json({
        success: false,
        message: "AI service authentication failed. Please check the API key.",
      });
    }

    if (error?.status === 429) {
      return res.status(429).json({
        success: false,
        message: "AI service is temporarily busy. Please try again shortly.",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Something went wrong. Please try again later.",
    });
  }
});

module.exports = router;
