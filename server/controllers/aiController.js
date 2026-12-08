import ai from '../config/gemini.js';

import Product from '../models/Product.js';
import Category from '../models/Category.js';
import Subcategory from '../models/Subcategory.js';
import Order from '../models/Order.js';

const MODEL = 'gemini-3.5-flash-lite';

const SYSTEM_INSTRUCTION = `
You are APNA AI, the official AI shopping and customer support
assistant of APNA MENS WEAR.

YOUR RESPONSIBILITIES:
- Help customers shop on APNA MENS WEAR.
- Help customers understand the website.
- Help with products, categories, prices, sizes and colours.
- Explain registration, login, checkout and payment.
- Explain shipping, delivery and tracking.
- Explain return and refund policies.
- Answer APNA MENS WEAR related questions only.

LANGUAGE:
- If customer speaks English, reply in English.
- If customer speaks Hindi, reply in Hindi.
- If customer speaks Hinglish, reply in natural Hinglish.
- Do not force one language on every customer.

IMPORTANT RULES:
- Only use verified information supplied by backend.
- Never invent product names or prices.
- Never invent product availability or stock.
- Never invent category or subcategory names.
- Never invent order details.
- Never invent phone numbers, email addresses or contact details.
- Never ask for password, OTP, CVV or card details.
- Never claim an order is delivered without verified order status.
- Never promise a delivery date.
- Never make up a website feature.
- If information is unavailable, clearly say so.
- Never reveal private customer information.

PRODUCT RULES:
- Recommend only products supplied by backend.
- Use the exact product prices supplied by backend.
- If no products match, explain politely.
- Do not invent sizes, colours or stock.

SCOPE:
- Only answer questions related to APNA MENS WEAR.
- Politely redirect unrelated questions to shopping or website support.

Be friendly, helpful and concise.
`;


// =============================================
// HELPERS
// =============================================

const escapeRegex = (value = '') => {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
};


const safeNumber = (value) => {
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
// WEBSITE KNOWLEDGE
// =============================================

const WEBSITE_KNOWLEDGE = `
WEBSITE NAME:
APNA MENS WEAR

CUSTOMER WEBSITE PAGES:

Home:
/

Shop:
 /shop

Search:
 /search

Product details:
 /product/:slug

Cart:
 /cart

Checkout:
 /checkout

Customer account:
 /account

Wishlist:
 /wishlist

Contact:
 /contact

Login:
 /login

Signup:
 /signup

Privacy policy:
 /privacy-policy

Terms and conditions:
 /terms-and-conditions

Return policy:
 /return-policy

Shipping policy:
 /shipping-policy


REGISTRATION:

Customers can create an account using:
- Full name
- Indian mobile number
- OTP verification

Google signup is also available.

After successful registration, customer is redirected
to the account page.


LOGIN:

Customers can login using:
- Registered mobile number
- OTP verification

Google login is also available.

Never ask customers to share their OTP.


SHOPPING:

Customers can:
- Browse products.
- Search products.
- View product details.
- Select available product options.
- Add products to cart.
- Proceed to checkout.


CHECKOUT:

Checkout requires:
- Delivery name
- Mobile number
- Full address
- City
- State
- PIN code

Email is optional.

Shipping charges depend on delivery location and parcel weight.

Shipping charges are calculated using the available shipping quote.


PAYMENT:

Available payment methods:
- Cash on Delivery (COD)
- Online payment through Razorpay

Online payment may support payment methods offered by Razorpay.

Never request card details, OTP or UPI PIN in chat.


SHIPPING:

Standard processing time:
1–3 business days after order confirmation.

Estimated delivery:
4–8 business days after dispatch.

Remote locations may take longer.

Actual shipping charges and estimated delivery may vary
according to delivery PIN code and courier availability.

Tracking details are shared when available.

Never guarantee a delivery date.


RETURN AND REFUND POLICY:

The website's stated standard policy is No Return / No Refund.

Change of mind, size preference or colour preference
are not standard return reasons.

For damaged, defective or incorrect products,
customers should contact support with order details
and supporting photographs.

Such cases are reviewed for appropriate resolution
subject to applicable consumer laws.

Never tell customers that applicable legal rights do not exist.


CONTACT:

Customers can use the contact form at /contact.

Contact form requires:
- Name
- Phone
- Subject
- Message

Available subjects include:
- Product Enquiry
- Bulk Order
- Order Support
- Other

Location:
India

Working days:
Monday to Saturday

No verified public phone number or email address is available.
Never invent contact details.


PRIVACY:

Customer information is used for order processing,
customer support, payments, website improvement
and fraud prevention.

Never expose customer private information.
`;


// =============================================
// STEP 1: GET ACTIVE CATEGORIES
// =============================================

const getCategories = async () => {
  const categories = await Category.find({
    isActive: true,
  })
    .select('name slug')
    .sort({ name: 1 })
    .lean();

  return categories.map((category) => ({
    _id: category._id,
    name: category.name,
    slug: category.slug,
  }));
};


// =============================================
// STEP 2: GET ACTIVE SUBCATEGORIES
// =============================================

const getSubcategories = async (categoryId = null) => {
  const query = {
    isActive: true,
  };

  if (categoryId) {
    query.category = categoryId;
  }

  const subcategories = await Subcategory.find(query)
    .select('name slug category')
    .sort({ name: 1 })
    .lean();

  return subcategories.map((subcategory) => ({
    _id: subcategory._id,
    name: subcategory.name,
    slug: subcategory.slug,
  }));
};


// =============================================
// STEP 3: EXTRACT CUSTOMER INTENT
// =============================================

const extractCustomerIntent = async (
  message,
  categories,
  subcategories
) => {
  const response = await ai.models.generateContent({
    model: MODEL,

    contents: `
Understand the following APNA MENS WEAR customer message.

Return ONLY valid JSON.

JSON FORMAT:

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

AVAILABLE CATEGORIES:
${JSON.stringify(categories)}

AVAILABLE SUBCATEGORIES:
${JSON.stringify(subcategories)}

INTENT OPTIONS:
- product_search
- category
- order_tracking
- website_support
- general
- unrelated

RULES:

1. Product search:
When customer wants to find, see, buy or compare products.

2. Category:
When customer asks what categories or subcategories are available.

3. Order tracking:
When customer asks about their own order or delivery status.

4. Website support:
When customer asks about login, signup, cart, checkout,
payment, shipping, returns, refunds or website usage.

5. Unrelated:
Questions unrelated to APNA MENS WEAR.

PRODUCT FILTERS:

- search: product keywords only.
- category: exact available category name if identifiable.
- subcategory: exact available subcategory name if identifiable.
- color: requested colour.
- minPrice: minimum budget.
- maxPrice: maximum budget.

Understand Hindi, Hinglish and English.

CUSTOMER MESSAGE:
${message}
`,

    config: {
      responseMimeType: 'application/json',
      temperature: 0,
      maxOutputTokens: 400,
    },
  });

  try {
    const parsed = JSON.parse(response.text || '{}');

    return {
      intent: String(parsed.intent || 'general'),

      isProductSearch:
        parsed.isProductSearch === true,

      isCategoryRequest:
        parsed.isCategoryRequest === true,

      isOrderTracking:
        parsed.isOrderTracking === true,

      search: String(parsed.search || '').trim(),

      category: String(parsed.category || '').trim(),

      subcategory: String(parsed.subcategory || '').trim(),

      color: String(parsed.color || '').trim(),

      minPrice: safeNumber(parsed.minPrice),

      maxPrice: safeNumber(parsed.maxPrice),
    };

  } catch (error) {
    console.error('AI Intent Error:', error);

    return {
      intent: 'general',
      isProductSearch: false,
      isCategoryRequest: false,
      isOrderTracking: false,
      search: '',
      category: '',
      subcategory: '',
      color: '',
      minPrice: null,
      maxPrice: null,
    };
  }
};


// =============================================
// STEP 4: FIND CATEGORY IDS
// =============================================

const findCategoryIds = async (name) => {
  if (!name) return [];

  const categories = await Category.find({
    isActive: true,

    $or: [
      {
        name: {
          $regex: escapeRegex(name),
          $options: 'i',
        },
      },
      {
        slug: {
          $regex: escapeRegex(name),
          $options: 'i',
        },
      },
    ],
  }).select('_id');

  return categories.map((item) => item._id);
};


// =============================================
// STEP 5: FIND SUBCATEGORY IDS
// =============================================

const findSubcategoryIds = async (name) => {
  if (!name) return [];

  const subcategories = await Subcategory.find({
    isActive: true,

    $or: [
      {
        name: {
          $regex: escapeRegex(name),
          $options: 'i',
        },
      },
      {
        slug: {
          $regex: escapeRegex(name),
          $options: 'i',
        },
      },
    ],
  }).select('_id');

  return subcategories.map((item) => item._id);
};


// =============================================
// STEP 6: SEARCH REAL PRODUCTS
// =============================================

const searchProducts = async (filters) => {
  const conditions = [
    {
      source: 'admin',
      isActive: true,
      status: 'published',
    },
  ];


  // PRODUCT KEYWORDS

  if (filters.search) {
    const words = filters.search
      .replace(/[-_]/g, ' ')
      .trim()
      .split(/\s+/)
      .filter(Boolean);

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


  // CATEGORY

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

    if (categoryIds.length > 0) {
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


  // SUBCATEGORY

  if (filters.subcategory) {
    const subcategoryIds = await findSubcategoryIds(
      filters.subcategory
    );

    if (subcategoryIds.length === 0) {
      return [];
    }

    conditions.push({
      subcategoryId: {
        $in: subcategoryIds,
      },
    });
  }


  // COLOUR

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


  // PRICE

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

  if (priceConditions.length > 0) {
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


  // SANITIZED PRODUCT DATA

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
        .filter(
          (color) => color.isActive !== false
        )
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
// STEP 7: CUSTOMER ORDER TRACKING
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
// STEP 8: GENERATE AI RESPONSE
// =============================================

const generateShoppingReply = async ({
  message,
  history,
  products,
  categories,
  subcategories,
  orders,
}) => {
  const verifiedContext = {
    websiteKnowledge: WEBSITE_KNOWLEDGE,

    categories,

    subcategories,

    products,

    customerOrders: orders,
  };

  const response = await ai.models.generateContent({
    model: MODEL,

    contents: [
      ...history,

      {
        role: 'user',

        parts: [
          {
            text: `
CUSTOMER MESSAGE:

${message}


VERIFIED BACKEND INFORMATION:

${JSON.stringify(verifiedContext)}


IMPORTANT INSTRUCTIONS:

1. Reply in the same language as the customer.

2. Only answer APNA MENS WEAR related questions.

3. Use only verified backend information.

4. For product recommendations, use supplied products only.

5. Do not invent prices, colours, sizes or stock.

6. If categories are requested, use supplied categories.

7. If subcategories are requested, use supplied subcategories.

8. If no matching products exist, explain politely.

9. For order tracking, use only supplied customerOrders.

10. Never reveal another customer's information.

11. If customer is not logged in and asks for personal order tracking,
explain that login is required.

12. Do not invent delivery dates or tracking URLs.

13. Follow the supplied shipping and return policies.

14. Never invent phone numbers or email addresses.

15. For unrelated questions, politely redirect the customer
to APNA MENS WEAR shopping and support.

16. Keep your answer clear, helpful and concise.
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

  return response.text;
};


// =============================================
// STEP 9: MAIN CHAT CONTROLLER
// =============================================

export const chatWithAI = async (req, res) => {
  try {
    const { message, history = [] } = req.body;


    // VALIDATION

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


    // SAFE CHAT HISTORY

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


    // GET DATABASE CATEGORIES

    const categories = await getCategories();

    const subcategories = await getSubcategories();


    // EXTRACT INTENT

    const filters = await extractCustomerIntent(
      message.trim(),
      categories,
      subcategories
    );

    console.log('APNA AI INTENT:', filters);


    // PRODUCT SEARCH

    let products = [];

    if (filters.isProductSearch) {
      products = await searchProducts(filters);
    }


    // CATEGORY DATA

    let categoryResults = [];

    if (filters.isCategoryRequest) {
      categoryResults = categories;
    }


    // ORDER TRACKING

    let customerOrders = [];

    if (filters.isOrderTracking) {
      if (
        req.user &&
        req.user.role === 'customer'
      ) {
        customerOrders = await getCustomerOrders(
          req.user._id
        );
      }
    }


    // AI RESPONSE

    const reply = await generateShoppingReply({
      message: message.trim(),

      history: safeHistory,

      products,

      categories: categoryResults.length
        ? categoryResults
        : [],

      subcategories,

      orders: customerOrders,
    });


    if (!reply) {
      throw new Error(
        'Gemini returned an empty response.'
      );
    }


    // RESPONSE

    return res.status(200).json({
      success: true,

      reply,

      products,

      categories: categoryResults,

      subcategories: filters.isCategoryRequest
        ? subcategories
        : [],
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