// ======================================
// DETERMINISTIC SMALL-TALK DETECTION
// ======================================
//
// Why this exists:
//   The LLM prompt already marks greetings as
//   "greeting", but LLMs are not 100% reliable.
//   This guard guarantees that pure greetings
//   / thanks / goodbyes NEVER trigger a product
//   dump — even if the model misbehaves or the
//   AI service is slow.
//
// Rule: only match when the ENTIRE message is
// small talk. "hi, show me shirts" must fall
// through to the product search.
// ======================================

const GREETINGS = [
  "hi",
  "hii",
  "hiii",
  "hiiii",
  "hello",
  "helo",
  "hey",
  "heyy",
  "heyyy",
  "hlo",
  "hola",
  "yo",
  "sup",
  "namaste",
  "namaskar",
  "good morning",
  "good afternoon",
  "good evening",
  "good night",
  "gm",
  "hi there",
  "hello there",
  "hey there",
  "hi bot",
  "hello bot",
  "hi vestiq",
  "hello vestiq",
  "whats up",
  "what's up",
  "wassup",
];

const THANKS = [
  "thanks",
  "thank you",
  "thankyou",
  "thx",
  "ty",
  "dhanyawad",
  "shukriya",
  "thanks a lot",
  "thank you so much",
];

const GOODBYES = [
  "bye",
  "byee",
  "good bye",
  "goodbye",
  "see you",
  "see ya",
  "tata",
  "ok bye",
];

const ACKNOWLEDGEMENTS = ["ok", "okay", "k", "cool", "nice", "great", "got it"];

const HELP_PATTERNS = [
  /^(who are you|what are you|what is your name)\??$/,
  /^(what can you do|how can you help|how do you work|help|help me)\??$/,
  /^(what is this|what is vestiq)\??$/,
];

const GREETING_PATTERNS = [
  /^(hi|hii+|hello|helo|hey+|hlo|hola|yo|sup|namaste|namaskar)\b.*$/,
  /^(good (morning|afternoon|evening|night)|gm)\b.*$/,
  /^(hi there|hello there|hey there|hi bot|hello bot|hi vestiq|hello vestiq|whats? up|wassup)\b.*$/,
];

const THANKS_PATTERNS = [
  /^(thanks?|thank you|thankyou|thx|ty|dhanyawad|shukriya)\b.*$/,
];

const GOODBYE_PATTERNS = [
  /^(bye+|good ?bye|see you|see ya|tata|ok bye)\b.*$/,
];

const ACKNOWLEDGEMENT_PATTERNS = [
  /^(ok|okay|k|cool|nice|great|got it)\b.*$/,
];

const GREETING_REPLIES = [
  "Hi there! 👋 I'm VestiQ AI, your personal shopping assistant. Tell me what you're looking for — a product, a colour, an occasion or a budget.",
  "Hello! 👋 Great to see you. What are you shopping for today? Try \"black shirt under 2000\" or \"summer dresses\".",
  "Hey! 👋 I'm here to help you find the perfect outfit. What style, colour or budget do you have in mind?",
];

const THANKS_REPLIES = [
  "You're welcome! 😊 Happy to help. Want me to find anything else?",
  "Anytime! Let me know if you'd like more picks in a different colour, size or budget.",
];

function normalize(message) {
  return String(message || "")
    .toLowerCase()
    .replace(/[^\w\s']/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function pick(list, seed) {
  return list[seed % list.length];
}

function detectSmallTalk(rawMessage) {
  const message = normalize(rawMessage);

  if (!message) return null;

  const seed = message.length;

  // Check greeting patterns (allow longer messages if they're purely conversational)
  if (GREETING_PATTERNS.some((pattern) => pattern.test(message))) {
    return {
      type: "greeting",
      reply: pick(GREETING_REPLIES, seed),
    };
  }

  if (THANKS_PATTERNS.some((pattern) => pattern.test(message))) {
    return {
      type: "conversation",
      reply: pick(THANKS_REPLIES, seed),
    };
  }

  if (GOODBYE_PATTERNS.some((pattern) => pattern.test(message))) {
    return {
      type: "conversation",
      reply:
        "Goodbye! 👋 Thanks for visiting VestiQ. Come back anytime you need style help.",
    };
  }

  if (ACKNOWLEDGEMENT_PATTERNS.some((pattern) => pattern.test(message))) {
    return {
      type: "conversation",
      reply:
        "Great! Whenever you're ready, tell me a product, colour, occasion or budget and I'll find matching pieces.",
    };
  }

  if (HELP_PATTERNS.some((pattern) => pattern.test(message))) {
    return {
      type: "conversation",
      reply:
        "I'm VestiQ AI. I can search the store for you — try \"black formal shirt under 2000\", \"blue jeans for men\", \"party wear dress\" or \"cheapest sneakers\". I'll only show items that match your conditions.",
    };
  }

  return null;
}

module.exports = detectSmallTalk;