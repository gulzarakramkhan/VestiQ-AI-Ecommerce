const { escapeRegex, normalizeNumber } = require("./helpers");

// ======================================
// BUILD SAFE PRODUCT QUERY
// ======================================
//
// Converts structured AI intent into a
// safe MongoDB query filter.
//
// KEYWORD LOGIC:
//   keywords are AND-ed together.
//   Each keyword is searched across:
//     title OR description OR subcategory OR features
//
//   Example: ["blue", "formal", "shirt"]
//     => { $and: [
//          { $or: [ title/blue, desc/blue, subcat/blue, features/blue ] },
//          { $or: [ title/formal, desc/formal, subcat/formal, features/formal ] },
//          { $or: [ title/shirt, desc/shirt, subcat/shirt, features/shirt ] }
//        ] }
//
// PRICE/DISCOUNT/STOCK are hard filters (always AND-ed).
// ======================================

// Words that describe the *request* rather than
// the product. If the LLM leaks any of these into
// keywords they would wrongly narrow results.
const GENERIC_WORDS = new Set([
  "show",
  "give",
  "find",
  "get",
  "me",
  "please",
  "want",
  "need",
  "looking",
  "for",
  "some",
  "product",
  "products",
  "item",
  "items",
  "thing",
  "things",
  "stuff",
  "colour",
  "color",
  "range",
  "price",
  "budget",
  "cheap",
  "cheapest",
  "affordable",
  "friendly",
  "wear",
  "clothes",
  "clothing",
  "under",
  "below",
  "above",
  "between",
  "and",
  "the",
  "a",
  "an",
  "of",
  "with",
  "in",
  "on",
  "to",
  "from",
  "rs",
  "rupees",
  "inr",
]);

function normalizeWord(value) {
  return String(value || "")
    .toLowerCase()
    .trim();
}

function wordsMatch(a, b) {
  const left = normalizeWord(a);
  const right = normalizeWord(b);

  if (!left || !right) return false;

  return (
    left === right ||
    `${left}s` === right ||
    left === `${right}s`
  );
}

// ======================================
// SUBCATEGORY RESOLUTION
// ======================================
//
// The LLM sometimes returns "Shirt" while the
// DB stores "Shirts". Instead of trusting it
// blindly (which silently returns 0 products),
// we resolve it against the real category list.
//
// If it cannot be resolved at all, we demote it
// to a keyword so the search still has a chance.

function resolveSubcategory(rawSubcategory, categories) {
  const target = normalizeWord(rawSubcategory);

  if (!target) return null;

  const exactMatches = [];
  const looseMatches = [];

  for (const category of categories) {
    const subcategories = Array.isArray(category?.subcategory)
      ? category.subcategory
      : [];

    for (const subcategory of subcategories) {
      if (typeof subcategory !== "string" || !subcategory.trim()) {
        continue;
      }

      const normalized = normalizeWord(subcategory);

      if (normalized === target) {
        exactMatches.push({ category, name: subcategory });
      } else if (wordsMatch(normalized, target)) {
        looseMatches.push({ category, name: subcategory });
      }
    }
  }

  const matches = exactMatches.length > 0 ? exactMatches : looseMatches;

  if (matches.length === 0) return null;

  // If the same subcategory exists in exactly one
  // category, we can safely infer that category too.
  const owningCategories = [
    ...new Map(
      matches.map((match) => [String(match.category._id), match.category]),
    ).values(),
  ];

  return {
    name: matches[0].name,
    category: owningCategories.length === 1 ? owningCategories[0] : null,
  };
}

async function buildSafeProductQuery(intent, categories = []) {
  const filter = {};

  if (!intent || typeof intent !== "object" || Array.isArray(intent)) {
    return {
      filter: {},
      sort: null,
      limit: 20,
      keywords: [],
      subcategory: null,
    };
  }

  // =====================================================
  // CATEGORY
  // =====================================================

  if (typeof intent.category === "string" && intent.category.trim()) {
    const categoryName = intent.category.trim();

    const category = categories.find(
      (item) =>
        typeof item.name === "string" &&
        item.name.toLowerCase() === categoryName.toLowerCase(),
    );

    if (category) {
      filter.category = category._id;
    }
  }

  // =====================================================
  // SUBCATEGORY
  // =====================================================

  let appliedSubcategory = null;
  let demotedSubcategory = null;

  if (typeof intent.subcategory === "string" && intent.subcategory.trim()) {
    const resolved = resolveSubcategory(intent.subcategory, categories);

    if (resolved) {
      appliedSubcategory = resolved.name;

      filter.subcategory = {
        $regex: `^${escapeRegex(resolved.name)}$`,
        $options: "i",
      };

      // Only infer the category if the subcategory
      // belongs to exactly one category, and the
      // LLM did not already give us one.
      if (!filter.category && resolved.category) {
        filter.category = resolved.category._id;
      }
    } else {
      // Unknown subcategory — treat the word as a
      // keyword instead of an impossible hard filter.
      demotedSubcategory = intent.subcategory.trim().toLowerCase();
    }
  }

  // =====================================================
  // PRICE
  // =====================================================

  const minPrice = normalizeNumber(intent.minPrice);
  const maxPrice = normalizeNumber(intent.maxPrice);

  if (minPrice !== null || maxPrice !== null) {
    const priceFilter = {};

    if (minPrice !== null && minPrice >= 0) {
      priceFilter.$gte = minPrice;
    }

    if (maxPrice !== null && maxPrice >= 0) {
      priceFilter.$lte = maxPrice;
    }

    if (Object.keys(priceFilter).length > 0) {
      filter.price = priceFilter;
    }
  }

  // =====================================================
  // DISCOUNT
  // =====================================================

  const minDiscount = normalizeNumber(intent.minDiscount);
  const maxDiscount = normalizeNumber(intent.maxDiscount);

  if (minDiscount !== null || maxDiscount !== null) {
    const discountFilter = {};

    if (minDiscount !== null && minDiscount >= 0) {
      discountFilter.$gte = minDiscount;
    }

    if (maxDiscount !== null && maxDiscount >= 0) {
      discountFilter.$lte = maxDiscount;
    }

    if (Object.keys(discountFilter).length > 0) {
      filter.discount = discountFilter;
    }
  }

  // =====================================================
  // STOCK
  // =====================================================

  if (intent.inStock === true) {
    filter.stock = {
      $gt: 0,
    };
  }

  // =====================================================
  // KEYWORDS
  // =====================================================

  let keywords = [];

  if (Array.isArray(intent.keywords)) {
    keywords = intent.keywords
      .filter((keyword) => typeof keyword === "string" && keyword.trim())
      .map((keyword) => keyword.trim().toLowerCase())
      .slice(0, 12);
  }

  if (demotedSubcategory) {
    keywords.push(demotedSubcategory);
  }

  keywords = keywords
    .filter((keyword) => !GENERIC_WORDS.has(keyword))
    .filter((keyword) => !wordsMatch(keyword, appliedSubcategory))
    .filter(
      (keyword) =>
        keyword.length > 1 ||
        // Keep meaningful single letters (rare) only
        // when they are not a stray article.
        !GENERIC_WORDS.has(keyword),
    );

  // Remove duplicates
  keywords = [...new Set(keywords)].slice(0, 10);

  // =====================================================
  // KEYWORD SEARCH — AND across keywords,
  //                   OR across fields
  // =====================================================

  if (keywords.length > 0) {
    const keywordConditions = [];

    for (const keyword of keywords) {
      const escapedKeyword = escapeRegex(keyword);

      /*
       * IMPORTANT:
       *
       * Each keyword MUST match in at least one field.
       *
       * keyword "blue" matches if found in:
       *   title OR description OR subcategory OR features
       *
       * All keywords are combined with $and so
       * EVERY keyword must match.
       */

      keywordConditions.push({
        $or: [
          // TITLE
          {
            title: {
              $regex: escapedKeyword,
              $options: "i",
            },
          },

          // DESCRIPTION
          {
            description: {
              $regex: escapedKeyword,
              $options: "i",
            },
          },

          // SUBCATEGORY
          {
            subcategory: {
              $regex: escapedKeyword,
              $options: "i",
            },
          },

          // FEATURES (key or value)
          {
            features: {
              $elemMatch: {
                $or: [
                  {
                    key: {
                      $regex: escapedKeyword,
                      $options: "i",
                    },
                  },
                  {
                    value: {
                      $regex: escapedKeyword,
                      $options: "i",
                    },
                  },
                ],
              },
            },
          },
        ],
      });
    }

    filter.$and = keywordConditions;
  }

  // =====================================================
  // SORT
  // =====================================================

  let sort = null;

  const allowedSortFields = ["price", "discount", "createdAt", "title"];

  if (
    typeof intent.sortBy === "string" &&
    allowedSortFields.includes(intent.sortBy)
  ) {
    sort = {
      [intent.sortBy]: intent.sortOrder === "desc" ? -1 : 1,
    };
  }

  // =====================================================
  // LIMIT
  // =====================================================

  let limit = Number(intent.limit);

  if (!Number.isInteger(limit) || limit <= 0) {
    limit = 20;
  }

  limit = Math.min(limit, 20);

  return {
    filter,
    sort,
    limit,
    keywords,
    subcategory: appliedSubcategory,
  };
}

module.exports = buildSafeProductQuery;