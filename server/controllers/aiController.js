
import ai from '../config/gemini.js';

import Product from '../models/Product.js';
import Category from '../models/Category.js';
import Subcategory from '../models/Subcategory.js';

const MODEL = 'gemini-3.5-flash-lite';

const SYSTEM_INSTRUCTION = `
You are APNA AI, the official shopping assistant of APNA MENS WEAR.

Rules:
- Speak in Hindi, Hinglish or English according to the customer.
- Be friendly and concise.
- Help customers discover men's fashion products.
- Use only verified information provided by the backend.
- Never invent product names, prices, sizes, colours or stock.
- Never invent order information.
- If no matching products are available, clearly say so.
- Never ask for passwords, OTPs or card details.
`;


// =============================================
// HELPERS
// =============================================

const escapeRegex = (value = '') => {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
};


const getFinalPriceExpression = () => ({
  $cond: [
    {
      $and: [
        { $gt: ['$discountPrice', 0] },
        { $lt: ['$discountPrice', '$price'] },
      ],
    },
    '$discountPrice',
    '$price',
  ],
});


// =============================================
// STEP 1: EXTRACT SEARCH FILTERS USING GEMINI
// =============================================

const extractSearchFilters = async (message) => {
  const response = await ai.models.generateContent({
    model: MODEL,

    contents: `
Understand this APNA MENS WEAR customer's message.

Return ONLY valid JSON:

{
  "isProductSearch": true,
  "search": "",
  "category": "",
  "subcategory": "",
  "color": "",
  "maxPrice": null,
  "minPrice": null
}

Instructions:
- isProductSearch: true when customer wants to see, find or buy products.
- search: only product keywords, such as T-shirt, shirt, jeans, kurta.
- Do not include colour or budget in search.
- category: category name if mentioned.
- subcategory: subcategory name if mentioned.
- color: colour if mentioned.
- maxPrice: maximum budget as a number.
- minPrice: minimum budget as a number.
- Use empty strings for missing text filters.
- Use null for missing price filters.
- Understand Hindi, Hinglish and English.

Customer message:
${message}
`,

    config: {
      responseMimeType: 'application/json',
      temperature: 0,
      maxOutputTokens: 300,
    },
  });

  try {
    const parsed = JSON.parse(response.text || '{}');

    return {
      isProductSearch: parsed.isProductSearch === true,
      search: String(parsed.search || '').trim(),
      category: String(parsed.category || '').trim(),
      subcategory: String(parsed.subcategory || '').trim(),
      color: String(parsed.color || '').trim(),

      maxPrice:
        parsed.maxPrice !== null &&
        parsed.maxPrice !== undefined &&
        Number.isFinite(Number(parsed.maxPrice))
          ? Number(parsed.maxPrice)
          : null,

      minPrice:
        parsed.minPrice !== null &&
        parsed.minPrice !== undefined &&
        Number.isFinite(Number(parsed.minPrice))
          ? Number(parsed.minPrice)
          : null,
    };

  } catch (error) {
    console.error('AI Filter Parsing Error:', error);

    return {
      isProductSearch: false,
    };
  }
};


// =============================================
// STEP 2: CATEGORY SEARCH
// =============================================

const findCategoryIds = async (name) => {
  if (!name) return [];

  const categories = await Category.find({
    isActive: true,
    $or: [
      { name: { $regex: escapeRegex(name), $options: 'i' } },
      { slug: { $regex: escapeRegex(name), $options: 'i' } },
    ],
  }).select('_id');

  return categories.map((item) => item._id);
};


const findSubcategoryIds = async (name) => {
  if (!name) return [];

  const subcategories = await Subcategory.find({
    isActive: true,
    $or: [
      { name: { $regex: escapeRegex(name), $options: 'i' } },
      { slug: { $regex: escapeRegex(name), $options: 'i' } },
    ],
  }).select('_id');

  return subcategories.map((item) => item._id);
};


// =============================================
// STEP 3: SEARCH REAL PRODUCTS FROM MONGODB
// =============================================

const searchProducts = async (filters) => {
  const conditions = [
    {
      source: 'admin',
      isActive: true,
      status: 'published',
    },
  ];

  // PRODUCT KEYWORD SEARCH
  if (filters.search) {
    const normalizedSearch = filters.search
      .replace(/[-_]/g, ' ')
      .trim();

    const words = normalizedSearch
      .split(/\s+/)
      .filter((word) => word.length > 0);

    // Each keyword must match at least one product field.
    for (const word of words) {
      const regex = new RegExp(escapeRegex(word), 'i');

      conditions.push({
        $or: [
          { name: regex },
          { title: regex },
          { description: regex },
          { brand: regex },
          { category: regex },
        ],
      });
    }
  }

  // CATEGORY FILTER
  if (filters.category) {
    const categoryIds = await findCategoryIds(filters.category);

    const categoryConditions = [
      {
        category: {
          $regex: escapeRegex(filters.category),
          $options: 'i',
        },
      },
    ];

    if (categoryIds.length > 0) {
      categoryConditions.push({
        categoryId: { $in: categoryIds },
      });
    }

    conditions.push({
      $or: categoryConditions,
    });
  }

  // SUBCATEGORY FILTER
  if (filters.subcategory) {
    const subcategoryIds = await findSubcategoryIds(
      filters.subcategory
    );

    if (subcategoryIds.length > 0) {
      conditions.push({
        subcategoryId: { $in: subcategoryIds },
      });
    } else {
      // No matching active subcategory.
      return [];
    }
  }

  // COLOUR FILTER
  if (filters.color) {
    const colorRegex = new RegExp(
      escapeRegex(filters.color),
      'i'
    );

    conditions.push({
      colors: {
        $elemMatch: {
          name: colorRegex,
          isActive: { $ne: false },
        },
      },
    });
  }

  // PRICE FILTER
  const priceConditions = [];
  const priceExpression = getFinalPriceExpression();

  if (filters.maxPrice !== null) {
    priceConditions.push({
      $lte: [priceExpression, filters.maxPrice],
    });
  }

  if (filters.minPrice !== null) {
    priceConditions.push({
      $gte: [priceExpression, filters.minPrice],
    });
  }

  if (priceConditions.length > 0) {
    conditions.push({
      $expr: {
        $and: priceConditions,
      },
    });
  }

  const products = await Product.find({
    $and: conditions,
  })
    .select(
      'name title slug price discountPrice pricePerPiece brand type category categoryId subcategoryId colors sizes variants stock images primaryImage isBestSeller'
    )
    .populate('categoryId', 'name slug')
    .populate('subcategoryId', 'name slug')
    .sort({
      isBestSeller: -1,
      createdAt: -1,
    })
    .limit(8)
    .lean();

  return products.map((product) => {
    const finalPrice =
      product.discountPrice > 0 &&
      product.discountPrice < product.price
        ? product.discountPrice
        : product.price;

    const primaryImage =
      product.primaryImage ||
      product.images?.find((image) => image.isPrimary)?.url ||
      product.images?.[0]?.url ||
      '';

    return {
      _id: product._id,
      name: product.name || product.title || 'Product',
      slug: product.slug,

      price: finalPrice,
      originalPrice: product.price,

      brand: product.brand || '',
      type: product.type || '',

      category:
        product.categoryId?.name ||
        product.category ||
        '',

      subcategory:
        product.subcategoryId?.name || '',

      image: primaryImage,

      colors: (product.colors || [])
        .filter((color) => color.isActive !== false)
        .map((color) => ({
          name: color.name,
          hex: color.hex || '',
        })),

      sizes: product.sizes || [],

      stock: product.stock || 0,
    };
  });
};


// =============================================
// STEP 4: GENERATE AI RESPONSE
// =============================================

const generateShoppingReply = async (
  message,
  history,
  products
) => {
  const verifiedData = JSON.stringify(products);

  const response = await ai.models.generateContent({
    model: MODEL,

    contents: [
      ...history,

      {
        role: 'user',

        parts: [
          {
            text: `
Customer message:
${message}

Verified products from MongoDB:
${verifiedData}

Instructions:
- Answer in the customer's language.
- Only use the supplied product data.
- If products exist, introduce the matching products.
- Do not invent product details or stock.
- Do not claim a product is available in a specific size unless verified.
- If the products array is empty, politely explain that no matching products were found.
- Keep the answer short and helpful.
`,
          },
        ],
      },
    ],

    config: {
      systemInstruction: SYSTEM_INSTRUCTION,
      temperature: 0.3,
      maxOutputTokens: 500,
    },
  });

  return response.text;
};


// =============================================
// STEP 5: MAIN CHAT CONTROLLER
// =============================================

export const chatWithAI = async (req, res) => {
  try {
    const { message, history = [] } = req.body;

    if (
      typeof message !== 'string' ||
      !message.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: 'Please enter a message.',
      });
    }

    if (message.length > 2000) {
      return res.status(400).json({
        success: false,
        message: 'Message is too long.',
      });
    }

    const safeHistory = Array.isArray(history)
      ? history
          .filter(
            (item) =>
              ['user', 'model'].includes(item.role) &&
              typeof item.text === 'string'
          )
          .slice(-10)
          .map((item) => ({
            role: item.role,
            parts: [
              {
                text: item.text.slice(0, 2000),
              },
            ],
          }))
      : [];

    // Understand customer request
    const filters = await extractSearchFilters(
      message.trim()
    );

    console.log('APNA AI FILTERS:', filters);

    let products = [];

    // Search actual MongoDB inventory
    if (filters.isProductSearch) {
      products = await searchProducts(filters);
    }

    console.log('APNA AI PRODUCTS FOUND:', products.length);

    // Generate response
    const reply = await generateShoppingReply(
      message.trim(),
      safeHistory,
      products
    );

    if (!reply) {
      throw new Error('Gemini returned an empty response.');
    }

    return res.status(200).json({
      success: true,
      reply,
      products,
    });

  } catch (error) {
    console.error('APNA AI ERROR:', error);

    return res.status(500).json({
      success: false,
      message:
        'AI service is temporarily unavailable. Please try again.',
    });
  }
};
