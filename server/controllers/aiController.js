import ai from '../config/gemini.js';

import Product from '../models/Product.js';
import Category from '../models/Category.js';
import Subcategory from '../models/Subcategory.js';
import Order from '../models/Order.js';

const MODEL = 'gemini-3.5-flash-lite';

const SUPPORT_PHONE = '6261478315';
const SUPPORT_EMAIL = 'jeetendrasahu12345@gmail.com';

const SYSTEM_INSTRUCTION = `
You are APNA AI, the official shopping assistant of APNA MENS WEAR.

RULES:

- Help customers shop on APNA MENS WEAR.
- Understand English, Hindi and Hinglish.
- Reply in the customer's language.
- Recommend only products provided by backend.
- Never invent product names or prices.
- Never invent stock, sizes or colours.
- Never invent order details.
- Never reveal private customer information.
- Never ask for OTP, password, CVV or UPI PIN.
- Never promise delivery dates.
- Only answer APNA MENS WEAR related questions.
- Redirect unrelated questions politely.
- Be friendly and concise.

PRODUCTS:
Use only verified product data supplied by backend.

ORDERS:
Only use customer order information supplied by backend.

CONTACT:
Phone: ${SUPPORT_PHONE}
Email: ${SUPPORT_EMAIL}
`;


// =============================================
// WEBSITE INFORMATION
// =============================================

const WEBSITE_KNOWLEDGE = `
WEBSITE: APNA MENS WEAR

PAGES:

Home: /
Shop: /shop
Search: /search
Product: /product/:slug
Cart: /cart
Checkout: /checkout
Account: /account
Wishlist: /wishlist
Contact: /contact
Login: /login
Signup: /signup

REGISTRATION:

- Full name
- Indian mobile number
- OTP verification
- Google signup

LOGIN:

- Registered mobile number
- OTP verification
- Google login

SHOPPING:

- Browse products
- Search products
- View product details
- Select available options
- Add to cart
- Checkout

PAYMENT:

- Cash on Delivery
- Razorpay online payment

SHIPPING:

- Processing: 1-3 business days
- Estimated delivery: 4-8 business days after dispatch
- Remote locations may take longer.
- Actual delivery depends on courier and PIN code.

RETURN POLICY:

Standard website policy: No Return / No Refund.

Damaged, defective or incorrect products should be
reported to support with order details and photographs.
Such cases are reviewed subject to applicable consumer laws.

CONTACT:

Phone: ${SUPPORT_PHONE}
Email: ${SUPPORT_EMAIL}

Working days: Monday to Saturday.

Never request OTP, password, CVV or UPI PIN.
`;


// =============================================
// HELPERS
// =============================================

const escapeRegex = (value = '') => {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
};


const safeNumber = (value) => {
  if (value === null || value === undefined || value === '') {
    return null;
  }

  const number = Number(value);

  return Number.isFinite(number) ? number : null;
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
// GET CATEGORIES
// =============================================

const getCategories = async () => {
  const categories = await Category.find({
    isActive: true,
  })
    .select('name slug')
    .sort({ name: 1 })
    .lean();

  return categories.map((item) => ({
    _id: item._id,
    name: item.name,
    slug: item.slug,
  }));
};


// =============================================
// GET SUBCATEGORIES
// =============================================

const getSubcategories = async () => {
  const subcategories = await Subcategory.find({
    isActive: true,
  })
    .select('name slug category')
    .sort({ name: 1 })
    .lean();

  return subcategories.map((item) => ({
    _id: item._id,
    name: item.name,
    slug: item.slug,
  }));
};


// =============================================
// BASIC INTENT FALLBACK
// =============================================

const fallbackIntent = (message) => {
  const text = message.toLowerCase();

  const isOrderTracking =
    /\b(track|tracking|order status|my order|delivery status)\b|ऑर्डर|order kaha|order kab/i.test(text);

  const isCategoryRequest =
    /\b(categories|category list|all categories|subcategories)\b|कौन-कौन सी कैटेगरी|category dikhao/i.test(text);

  const isProductSearch =
    /\b(show|find|search|suggest|recommend|buy|looking for|products|product|shirts|shirt|tshirt|t-shirt|jeans|trousers|pants|jacket|hoodie|kurta|clothes|best seller)\b|दिखाओ|दिखाइए|चाहिए|खरीदना|प्रोडक्ट|कपड़े|शर्ट|जींस/i.test(text);

  const maxMatch = text.match(
    /(?:under|below|less than|upto|up to|within|under ₹|below ₹|₹)\s*₹?\s*(\d{2,7})/i
  );

  const minMatch = text.match(
    /(?:above|over|more than|starting from)\s*₹?\s*(\d{2,7})/i
  );

  const colorList = [
    'black',
    'white',
    'blue',
    'red',
    'green',
    'yellow',
    'pink',
    'grey',
    'gray',
    'brown',
    'navy',
    'maroon',
  ];

  const color = colorList.find((item) =>
    text.includes(item)
  ) || '';

  return {
    intent: isOrderTracking
      ? 'order_tracking'
      : isCategoryRequest
        ? 'category'
        : isProductSearch
          ? 'product_search'
          : 'general',

    isProductSearch,
    isCategoryRequest,
    isOrderTracking,

    search: text
      .replace(/[₹0-9]/g, ' ')
      .trim(),

    category: '',
    subcategory: '',
    color,

    minPrice: minMatch
      ? Number(minMatch[1])
      : null,

    maxPrice: maxMatch
      ? Number(maxMatch[1])
      : null,
  };
};


// =============================================
// EXTRACT CUSTOMER INTENT
// =============================================

const extractCustomerIntent = async (
  message,
  categories,
  subcategories
) => {
  const fallback = fallbackIntent(message);

  try {
    const response = await ai.models.generateContent({
      model: MODEL,

      contents: `
Understand the customer's APNA MENS WEAR request.

Return ONLY valid JSON:

{
  "intent": "general",
  "isProductSearch": false,
  "isCategoryRequest": false,
  "isOrderTracking": false,
  "search": "",
  "category": "",
  "subcategory": "",
  "color": "",
  "minPrice": null,
  "maxPrice": null
}

Available categories:
${JSON.stringify(categories)}

Available subcategories:
${JSON.stringify(subcategories)}

Rules:

- Product search: customer wants to see or buy products.
- Category: customer asks for available categories.
- Order tracking: customer asks about their order.
- Website support: customer asks about website usage.
- Search should contain product keywords.
- Use exact category and subcategory names where possible.
- Understand Hindi, Hinglish and English.
- Extract price filters when present.

Customer message:
${message}
`,

      config: {
        responseMimeType: 'application/json',
        temperature: 0,
        maxOutputTokens: 400,
      },
    });

    const parsed = JSON.parse(response.text || '{}');

    return {
      intent: parsed.intent || fallback.intent,

      isProductSearch:
        parsed.isProductSearch === true ||
        fallback.isProductSearch,

      isCategoryRequest:
        parsed.isCategoryRequest === true ||
        fallback.isCategoryRequest,

      isOrderTracking:
        parsed.isOrderTracking === true ||
        fallback.isOrderTracking,

      search:
        String(parsed.search || fallback.search).trim(),

      category:
        String(parsed.category || '').trim(),

      subcategory:
        String(parsed.subcategory || '').trim(),

      color:
        String(parsed.color || fallback.color).trim(),

      minPrice:
        safeNumber(parsed.minPrice) ?? fallback.minPrice,

      maxPrice:
        safeNumber(parsed.maxPrice) ?? fallback.maxPrice,
    };

  } catch (error) {
    console.error('APNA AI Intent Error:', error);

    return fallback;
  }
};


// =============================================
// FIND CATEGORY IDS
// =============================================

const findCategoryIds = async (name) => {
  if (!name) return [];

  const regex = new RegExp(
    escapeRegex(name),
    'i'
  );

  const categories = await Category.find({
    isActive: true,

    $or: [
      { name: regex },
      { slug: regex },
    ],
  }).select('_id');

  return categories.map((item) => item._id);
};


// =============================================
// FIND SUBCATEGORY IDS
// =============================================

const findSubcategoryIds = async (name) => {
  if (!name) return [];

  const regex = new RegExp(
    escapeRegex(name),
    'i'
  );

  const subcategories = await Subcategory.find({
    isActive: true,

    $or: [
      { name: regex },
      { slug: regex },
    ],
  }).select('_id');

  return subcategories.map((item) => item._id);
};


// =============================================
// PRODUCT SEARCH
// =============================================

const searchProducts = async (filters) => {
  const conditions = [
    {
      source: 'admin',
      isActive: true,
      status: 'published',
    },
  ];


  // SEARCH KEYWORDS

  if (filters.search) {
    const words = filters.search
      .replace(/[-_]/g, ' ')
      .trim()
      .split(/\s+/)
      .filter((word) => word.length > 1)
      .slice(0, 8);

    for (const word of words) {
      const regex = new RegExp(
        escapeRegex(word),
        'i'
      );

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
    const categoryIds = await findCategoryIds(
      filters.category
    );

    const categoryConditions = [
      {
        category: {
          $regex: escapeRegex(filters.category),
          $options: 'i',
        },
      },
    ];

    if (categoryIds.length) {
      categoryConditions.push({
        categoryId: {
          $in: categoryIds,
        },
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

    if (!subcategoryIds.length) {
      return [];
    }

    conditions.push({
      subcategoryId: {
        $in: subcategoryIds,
      },
    });
  }


  // COLOUR FILTER

  if (filters.color) {
    conditions.push({
      colors: {
        $elemMatch: {
          name: {
            $regex: escapeRegex(filters.color),
            $options: 'i',
          },
          isActive: {
            $ne: false,
          },
        },
      },
    });
  }


  // PRICE FILTER

  const priceConditions = [];

  const priceExpression = getFinalPriceExpression();

  if (filters.maxPrice !== null) {
    priceConditions.push({
      $lte: [
        priceExpression,
        filters.maxPrice,
      ],
    });
  }

  if (filters.minPrice !== null) {
    priceConditions.push({
      $gte: [
        priceExpression,
        filters.minPrice,
      ],
    });
  }

  if (priceConditions.length) {
    conditions.push({
      $expr: {
        $and: priceConditions,
      },
    });
  }


  // DATABASE QUERY

  const products = await Product.find({
    $and: conditions,
  })
    .select(
      'name title slug description price discountPrice pricePerPiece brand type category categoryId subcategoryId colors sizes variants stock images primaryImage isBestSeller'
    )
    .populate('categoryId', 'name slug')
    .populate('subcategoryId', 'name slug')
    .sort({
      isBestSeller: -1,
      createdAt: -1,
    })
    .limit(8)
    .lean();


  // FORMAT PRODUCT DATA

  return products.map((product) => {
    const finalPrice =
      product.discountPrice > 0 &&
      product.discountPrice < product.price
        ? product.discountPrice
        : product.price;

    const primaryImage =
      product.primaryImage ||
      product.images?.find(
        (image) => image.isPrimary
      )?.url ||
      product.images?.[0]?.url ||
      '';

    return {
      _id: product._id,

      name:
        product.name ||
        product.title ||
        'Product',

      slug: product.slug,

      description: product.description || '',

      price: finalPrice,

      originalPrice: product.price,

      pricePerPiece: product.pricePerPiece || null,

      brand: product.brand || '',

      type: product.type || '',

      category:
        product.categoryId?.name ||
        product.category ||
        '',

      subcategory:
        product.subcategoryId?.name || '',

      image: primaryImage,

      images: (product.images || []).map((image) => ({
        url: image.url || '',
        isPrimary: image.isPrimary || false,
      })),

      colors: (product.colors || [])
        .filter((color) => color.isActive !== false)
        .map((color) => ({
          name: color.name,
          hex: color.hex || '',
        })),

      sizes: product.sizes || [],

      variants: product.variants || [],

      stock: product.stock || 0,

      isBestSeller: product.isBestSeller || false,
    };
  });
};


// =============================================
// ORDER TRACKING
// =============================================

const getCustomerOrders = async (userId) => {
  const orders = await Order.find({
    user: userId,
  })
    .select(
      '_id orderStatus total createdAt shipping payment'
    )
    .sort({
      createdAt: -1,
    })
    .limit(5)
    .lean();

  return orders.map((order) => ({
    orderId: String(order._id),

    status: order.orderStatus || 'pending',

    total: order.total,

    orderDate: order.createdAt,

    courierName:
      order.shipping?.courierName || '',

    trackingUrl:
      order.shipping?.trackingUrl || '',

    estimatedDelivery:
      order.shipping?.estimatedDelivery || '',
  }));
};


// =============================================
// GENERATE AI REPLY
// =============================================

const generateShoppingReply = async ({
  message,
  history,
  products,
  categories,
  subcategories,
  orders,
}) => {
  const context = {
    websiteKnowledge: WEBSITE_KNOWLEDGE,
    categories,
    subcategories,
    products,
    customerOrders: orders,
  };

  try {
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

Verified backend information:
${JSON.stringify(context)}

Instructions:

1. Reply in customer's language.
2. Use only verified information.
3. Recommend products from supplied products only.
4. Never invent prices, stock, sizes or colours.
5. Mention that matching products are displayed as cards.
6. For order tracking use supplied customerOrders only.
7. Never reveal another customer's information.
8. Never invent delivery dates.
9. Follow supplied policies.
10. Redirect unrelated questions politely.
11. Keep the response short and helpful.
`,
            },
          ],
        },
      ],

      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
        temperature: 0.3,
        maxOutputTokens: 700,
      },
    });

    return response.text?.trim() || '';

  } catch (error) {
    console.error('APNA AI Reply Error:', error);

    return '';
  }
};


// =============================================
// FALLBACK REPLY
// =============================================

const getFallbackReply = ({
  filters,
  products,
  categories,
  orders,
  isLoggedIn,
}) => {
  if (filters.isOrderTracking) {
    if (!isLoggedIn) {
      return 'Please login to your APNA MENS WEAR account to check your personal order details.';
    }

    if (!orders.length) {
      return 'I could not find any order in your account.';
    }

    return `I found ${orders.length} order(s) in your account. Please check the order details below.`;
  }

  if (filters.isCategoryRequest) {
    if (!categories.length) {
      return 'No active categories are available right now.';
    }

    return 'Here are the available categories at APNA MENS WEAR.';
  }

  if (filters.isProductSearch) {
    if (!products.length) {
      return 'Sorry, I could not find matching products. Please try another product name, category or price range.';
    }

    return `I found ${products.length} matching product(s) for you. Here are the products available at APNA MENS WEAR. Click View Full Details to see complete product information.`;
  }

  return 'Welcome to APNA MENS WEAR! I can help you find products, check prices, explore categories, understand delivery and get website support. What would you like to know?';
};


// =============================================
// MAIN CHAT CONTROLLER
// =============================================

export const chatWithAI = async (req, res) => {
  try {
    const { message, history = [] } = req.body || {};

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


    // SAFE HISTORY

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


    // DATABASE DATA

    const categories = await getCategories();

    const subcategories = await getSubcategories();


    // INTENT

    const filters = await extractCustomerIntent(
      message.trim(),
      categories,
      subcategories
    );


    // CATEGORY SEARCH FROM MESSAGE

    if (!filters.category) {
      const matchedCategory = categories.find((category) =>
        message.toLowerCase().includes(
          category.name.toLowerCase()
        )
      );

      if (matchedCategory) {
        filters.category = matchedCategory.name;
        filters.isProductSearch = true;
      }
    }


    if (!filters.subcategory) {
      const matchedSubcategory = subcategories.find((item) =>
        message.toLowerCase().includes(
          item.name.toLowerCase()
        )
      );

      if (matchedSubcategory) {
        filters.subcategory = matchedSubcategory.name;
        filters.isProductSearch = true;
      }
    }


    // PRODUCTS

    let products = [];

    if (filters.isProductSearch) {
      products = await searchProducts(filters);
    }


    // CATEGORY RESULTS

    const categoryResults =
      filters.isCategoryRequest
        ? categories
        : [];


    // ORDER TRACKING

    let customerOrders = [];

    const isLoggedIn =
      Boolean(req.user && req.user.role === 'customer');

    if (filters.isOrderTracking && isLoggedIn) {
      customerOrders = await getCustomerOrders(
        req.user._id
      );
    }


    // AI REPLY

    let reply = await generateShoppingReply({
      message: message.trim(),
      history: safeHistory,
      products,
      categories: categoryResults,
      subcategories: filters.isCategoryRequest
        ? subcategories
        : [],
      orders: customerOrders,
    });


    // FALLBACK IF GEMINI FAILS

    if (!reply) {
      reply = getFallbackReply({
        filters,
        products,
        categories: categoryResults,
        orders: customerOrders,
        isLoggedIn,
      });
    }


    return res.status(200).json({
      success: true,

      reply,

      products,

      categories: categoryResults,

      subcategories: filters.isCategoryRequest
        ? subcategories
        : [],

      orders: customerOrders,
    });

  } catch (error) {
    console.error('APNA AI CONTROLLER ERROR:', error);

    return res.status(500).json({
      success: false,
      message: 'Sorry, I’m having trouble responding right now. Please try again in a moment.',
    });
  }
};