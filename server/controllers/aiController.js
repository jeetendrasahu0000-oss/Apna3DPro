import crypto from 'crypto';
import mongoose from 'mongoose';

import ai from '../config/gemini.js';

import Product from '../models/Product.js';
import Category from '../models/Category.js';
import Subcategory from '../models/Subcategory.js';
import Order from '../models/Order.js';

/*
  NOTES

  1. The /ai/chat route must run the OPTIONAL auth middleware (optionalProtect),
     so req.user is filled when the customer is logged in and the route still
     works for guests.

  2. GUEST ORDERS
     Guests have no account. Their orders are protected by a secret access token.
     The frontend sends [{ orderId, token }] (read from localStorage, using the
     existing `guest-order-ids` / `guest-order-token-${orderId}` convention) and
     this controller only shows an order when SHA-256(token) matches the hash
     stored on that order. An order ID alone never reveals anything.

  3. Set GUEST_TOKEN_HASH_FIELDS below to the field name(s) your Order model
     uses for the stored SHA-256 hash of the guest access token.
*/

const MODEL = 'gemini-3.5-flash-lite';

const SUPPORT_PHONE = '6261478315';
const SUPPORT_EMAIL = 'jeetendrasahu12345@gmail.com';

const INTENT_TIMEOUT_MS = 5000;
const REPLY_TIMEOUT_MS = 9000;
const CACHE_TTL_MS = 5 * 60 * 1000;

const DEFAULT_PRODUCT_LIMIT = 12;
const MAX_PRODUCT_LIMIT = 24;

const MAX_MESSAGE_LENGTH = 2000;
const MAX_HISTORY_ITEMS = 10;
const MAX_HISTORY_TEXT = 2000;

const MAX_GUEST_ORDERS = 10;

// Field(s) on the Order model that store the SHA-256 hash of the guest token.
// The first one that has a value is used. Keep only the name(s) your schema uses.
const GUEST_TOKEN_HASH_FIELDS = [
  'guestTokenHash',
  'guestAccessTokenHash',
  'guestOrderTokenHash',
];

// =============================================
// SYSTEM INSTRUCTION
// =============================================

const SYSTEM_INSTRUCTION = `
You are APNA AI, the official shopping assistant of APNA MENS WEAR.

YOUR JOB
- Help every customer quickly with whatever they ask about shopping on APNA MENS WEAR:
  products, prices, offers, categories, sizes, colours, stock, orders, delivery,
  payment, returns, contact details, website help, fashion and styling advice.
- Understand English, Hindi and Hinglish. Always reply in the customer's language.

NEVER REFUSE, ALWAYS HELP
- Never answer with a flat "no" or "I can't help". If something is missing, say exactly
  what is missing, then show the closest useful alternative or give the support contact.
- When verified backend data is supplied, show it fully and directly. Do not hold it back.
- Harmless general or small-talk questions: answer in one or two lines, then guide back
  to shopping.
- Fashion, styling, size/fit and fabric-care advice is welcome (general knowledge is fine),
  but product names, prices, stock, sizes and colours must come ONLY from backend data.

GUEST SHOPPING
- Customers can browse, add to cart and buy WITHOUT creating an account or logging in.
  Never tell a customer they must login or register before buying.
- Login and signup are optional. Mention them only as a convenience (order history in one place).

ACCURACY
- Never invent product names, prices, stock, sizes, colours, offers or order details.
- Never promise delivery dates. Use only dates supplied by the backend.
- Orders and account details: use only what the backend supplied for THIS customer.

SAFETY (the only things you must not do)
- Never ask for or repeat OTP, password, CVV, card number or UPI PIN.
- Never ask for, show or repeat a guest order access token or key.
- Never reveal any other customer's information, and never show an order that the
  backend did not supply.

STYLE
- Friendly, short and clear. Plain text only (no markdown tables or headings).
- When products are supplied, say they are shown as cards below the message.

CONTACT
Phone: ${SUPPORT_PHONE}
Email: ${SUPPORT_EMAIL}
`;

// =============================================
// WEBSITE INFORMATION
// =============================================

const WEBSITE_KNOWLEDGE = `
WEBSITE: APNA MENS WEAR

PAGES: Home /, Shop /shop, Search /search, Product /product/:slug, Cart /cart,
Checkout /checkout, Account /account, Wishlist /wishlist, Contact /contact,
Login /login, Signup /signup

GUEST CHECKOUT (NO LOGIN NEEDED): customers can browse, search, add to cart, change
quantity, and place an order without an account. The cart is kept even after a page refresh.
Checkout asks for full name, mobile number, email (if required), complete delivery address,
city, state, PIN code and an optional landmark.
Guest orders can be tracked on the same phone or browser where they were placed, because
the order is protected by a private access key saved on that device. The customer should keep
the order confirmation and not clear browser data. If it is lost, contact support with the order details.

REGISTRATION (OPTIONAL): full name, Indian mobile number, OTP verification, or Google signup.
LOGIN (OPTIONAL): registered mobile number with OTP, or Google login. Logged-in customers
can see all their orders together in their account.

SHOPPING: browse or search products, open product details, choose available options,
add to cart, checkout (as guest or logged in).

PAYMENT: Cash on Delivery, Razorpay online payment. Both work for guests and logged-in customers.

SHIPPING: processing 1-3 business days. Estimated delivery 4-8 business days after dispatch.
Remote locations may take longer. Actual delivery depends on courier and PIN code.

RETURN POLICY: standard website policy is No Return / No Refund. Damaged, defective or
incorrect products should be reported to support with order details and photographs.
Such cases are reviewed subject to applicable consumer laws.

CONTACT: Phone ${SUPPORT_PHONE}, Email ${SUPPORT_EMAIL}. Working days Monday to Saturday.
`;

// =============================================
// SMALL HELPERS
// =============================================

const escapeRegex = (value = '') =>
  String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const safeNumber = (value) => {
  if (value === null || value === undefined || value === '') return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
};

const withTimeout = (promise, ms) => {
  let timer;

  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error('timeout')), ms);
  });

  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
};

const str = (value) => {
  if (value && typeof value === 'object') {
    return String(value.name || value.label || value.value || '');
  }
  return value === null || value === undefined ? '' : String(value);
};

const formatMoney = (value) => {
  const number = safeNumber(value);
  return number === null ? '' : `₹${number.toLocaleString('en-IN')}`;
};

const formatDate = (value) => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);

  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

const titleCase = (value = '') =>
  String(value)
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase());

const truncate = (text = '', max = MAX_MESSAGE_LENGTH) =>
  String(text).length > max ? `${String(text).slice(0, max)}…` : String(text);

// language: 'en' | 'hl' (Hinglish / Hindi)
const detectLanguage = (text) => {
  if (/[\u0900-\u097F]/.test(text)) return 'hl';

  if (
    /\b(kya|hai|hain|mera|meri|mere|mujhe|dikhao|dikhaiye|batao|bataiye|chahiye|chaiye|kitna|kitne|kahan|kaha|kab|nahi|karo|kijiye|wala|wali|aapka|abhi|saare|sabhi|dedo|dena|mein|kaise|kaun|kripya|bhai|yaar|plz|bhej|bhejo|dijiye)\b/i.test(
      text
    )
  ) {
    return 'hl';
  }

  return 'en';
};

const L = (lang, en, hl) => (lang === 'hl' ? hl : en);

// =============================================
// GUEST ORDER SECURITY
// =============================================

const sha256 = (value) =>
  crypto.createHash('sha256').update(String(value)).digest('hex');

// constant-time comparison of two hex strings
const safeEqualHex = (a, b) => {
  try {
    const left = Buffer.from(String(a).toLowerCase(), 'hex');
    const right = Buffer.from(String(b).toLowerCase(), 'hex');

    return (
      left.length > 0 &&
      left.length === right.length &&
      crypto.timingSafeEqual(left, right)
    );
  } catch {
    return false;
  }
};

/*
  Accepts [{ orderId, token }] from the request body. Anything that does not
  look like a valid order ID + token pair is dropped before touching the database.
*/
const sanitizeGuestOrders = (input) => {
  if (!Array.isArray(input)) return [];

  const seen = new Set();
  const result = [];

  for (const item of input) {
    if (result.length >= MAX_GUEST_ORDERS) break;

    const orderId = String(item?.orderId || '').trim();
    const token = String(item?.token || '').trim();

    if (!/^[a-f0-9]{24}$/i.test(orderId)) continue;
    if (!/^[A-Za-z0-9_\-.~+/=]{16,256}$/.test(token)) continue;
    if (seen.has(orderId)) continue;

    seen.add(orderId);
    result.push({ orderId, token });
  }

  return result;
};

// =============================================
// CACHED CATEGORY DATA (fast, error-safe)
// =============================================

const cache = {
  categories: { data: null, expires: 0 },
  subcategories: { data: null, expires: 0 },
};

const cached = async (key, loader) => {
  const entry = cache[key];

  if (entry.data && entry.expires > Date.now()) return entry.data;

  try {
    const data = await loader();
    cache[key] = { data, expires: Date.now() + CACHE_TTL_MS };
    return data;
  } catch (error) {
    console.error(`APNA AI cache[${key}] error:`, error.message || error);
    // Return stale data if available, else empty
    return entry.data || [];
  }
};

const getCategories = () =>
  cached('categories', async () => {
    const items = await Category.find({ isActive: true })
      .select('name slug')
      .sort({ name: 1 })
      .lean();

    return items.map((item) => ({
      _id: item._id,
      name: item.name,
      slug: item.slug,
    }));
  });

const getSubcategories = () =>
  cached('subcategories', async () => {
    const items = await Subcategory.find({ isActive: true })
      .select('name slug')
      .sort({ name: 1 })
      .lean();

    return items.map((item) => ({
      _id: item._id,
      name: item.name,
      slug: item.slug,
    }));
  });

// =============================================
// TEXT ANALYSIS
// =============================================

const STOP_WORDS = new Set([
  'show', 'me', 'find', 'search', 'suggest', 'recommend', 'buy', 'purchase', 'looking',
  'look', 'for', 'want', 'need', 'i', 'a', 'an', 'the', 'some', 'any', 'please', 'pls',
  'products', 'product', 'under', 'below', 'above', 'over', 'less', 'more', 'than', 'upto',
  'up', 'to', 'within', 'rs', 'rupees', 'rupee', 'inr', 'price', 'prices', 'cost', 'budget',
  'best', 'seller', 'sellers', 'selling', 'new', 'arrival', 'arrivals', 'latest', 'featured',
  'available', 'do', 'you', 'have', 'get', 'give', 'list', 'all', 'is', 'are', 'can', 'could',
  'what', 'which', 'how', 'display', 'with', 'of', 'in', 'on', 'my', 'and', 'or',
  'from', 'starting', 'between', 'beech', 'bich', 'range', 'your', 'status', 'tak', 'se', 'kam', 'andar', 'upar', 'zyada',
  'kya', 'hai', 'hain', 'mujhe', 'chahiye', 'chaiye', 'dikhao', 'dikhaiye', 'dikha', 'batao',
  'bataiye', 'dedo', 'de', 'ka', 'ki', 'ke', 'ko', 'mein', 'aur', 'kuch', 'koi', 'wala',
  'wali', 'wale', 'ek', 'mera', 'meri', 'mere', 'categories', 'categorie', 'category',
  'collection', 'collections', 'wear', 'men', 'mens', 'man', 'sab', 'saare', 'sabhi',
  'दिखाओ', 'दिखाइए', 'चाहिए', 'खरीदना', 'प्रोडक्ट', 'मुझे', 'कुछ', 'का', 'की', 'के', 'में', 'और',
]);

const PRODUCT_WORDS = new Set([
  'shirt', 'tshirt', 'tee', 'jean', 'jeans', 'pant', 'trouser', 'jacket', 'hoodie', 'kurta',
  'sweater', 'sweatshirt', 'short', 'jogger', 'cargo', 'polo', 'blazer', 'suit', 'coat',
  'vest', 'innerwear', 'underwear', 'boxer', 'brief', 'sock', 'cap', 'belt', 'wallet',
  'shoe', 'sandal', 'slipper', 'denim', 'ethnic', 'formal', 'casual', 'winter', 'summer',
  'track', 'trackpant', 'lower', 'kameez', 'kamiz', 'waistcoat', 'sherwani', 'pajama',
  'clothes', 'cloth', 'kapde', 'kapda', 'outfit', 'dress', 'wearing', 'shorts',
  'शर्ट', 'जींस', 'पैंट', 'कपड़े', 'कुर्ता', 'जैकेट',
]);

const SYNONYM_PATTERNS = {
  tshirt: 't[\\s-]?shirt|tee\\b',
  tee: 't[\\s-]?shirt|tee\\b',
  pant: 'pant|trouser',
  trouser: 'trouser|pant',
  jean: 'jean|denim',
  kameez: 'shirt',
  kamiz: 'shirt',
  kapde: 'shirt|pant|jean|jacket|t[\\s-]?shirt',
  kapda: 'shirt|pant|jean|jacket|t[\\s-]?shirt',
  clothes: 'shirt|pant|jean|jacket|t[\\s-]?shirt',
  cloth: 'shirt|pant|jean|jacket|t[\\s-]?shirt',
  lower: 'lower|track|jogger',
  short: 'short',
};

const COLOURS = [
  'black', 'white', 'blue', 'red', 'green', 'yellow', 'pink', 'grey', 'gray', 'brown',
  'navy', 'maroon', 'orange', 'purple', 'beige', 'cream', 'olive', 'khaki', 'mustard',
];

const COLOUR_ALIASES = {
  kala: 'black', kaala: 'black', kali: 'black', kaali: 'black',
  safed: 'white', safaid: 'white',
  neela: 'blue', neeli: 'blue',
  lal: 'red', laal: 'red',
  hara: 'green', haryali: 'green',
  peela: 'yellow', peeli: 'yellow',
  gulabi: 'pink', pinkish: 'pink',
  bhura: 'brown', brownish: 'brown',
};

const singular = (word) =>
  word.length > 3 && word.endsWith('s') && !word.endsWith('ss')
    ? word.slice(0, -1)
    : word;

const tokenize = (text) => {
  const normalized = String(text)
    .toLowerCase()
    .replace(/\bt[\s-]+shirts?\b/g, 'tshirt')
    .replace(/[₹]/g, ' ')
    .replace(/[^a-z0-9\u0900-\u097f\s]/g, ' ');

  const seen = new Set();
  const tokens = [];

  normalized
    .split(/\s+/)
    .filter(Boolean)
    .filter((word) => !/^\d+$/.test(word))
    .filter((word) => !STOP_WORDS.has(word))
    .map(singular)
    .filter((word) => word.length > 1 && !STOP_WORDS.has(word))
    .forEach((word) => {
      if (seen.has(word)) return;
      seen.add(word);
      tokens.push(word);
    });

  return tokens.slice(0, 6);
};

const tokenPattern = (word) => SYNONYM_PATTERNS[word] || escapeRegex(word);

const detectColour = (lower) => {
  const direct = COLOURS.find((colour) => new RegExp(`\\b${colour}\\b`).test(lower));
  if (direct) return direct;

  const alias = Object.keys(COLOUR_ALIASES).find((word) =>
    new RegExp(`\\b${word}\\b`).test(lower)
  );

  return alias ? COLOUR_ALIASES[alias] : '';
};

const colourPattern = (colour) =>
  colour === 'grey' || colour === 'gray' ? 'gr[ae]y' : escapeRegex(colour);

const parsePriceRange = (lower) => {
  const text = lower.replace(/,/g, '');

  const between =
    text.match(/(?:between|from)\s*(?:rs\.?|₹|inr)?\s*(\d{2,7})\s*(?:and|to|-|se)\s*(?:rs\.?|₹|inr)?\s*(\d{2,7})/) ||
    text.match(/(?:₹|rs\.?)\s*(\d{2,7})\s*(?:to|-)\s*(?:₹|rs\.?)?\s*(\d{2,7})/) ||
    text.match(/(\d{2,7})\s*(?:se|to)\s*(\d{2,7})\s*(?:ke|tak|beech|bich|between|range)/);

  if (between) {
    let min = Number(between[1]);
    let max = Number(between[2]);
    if (min > max) [min, max] = [max, min];
    return { min, max };
  }

  const maxMatch =
    text.match(/(?:under|below|less than|upto|up to|within|max|maximum|budget(?: of)?)\s*(?:rs\.?|₹|inr)?\s*(\d{2,7})/) ||
    text.match(/(\d{2,7})\s*(?:tak|se kam|ke andar|ke ander|ke neeche|or less|and below)/);

  const minMatch =
    text.match(/(?:above|over|more than|starting from|minimum|min|at ?least)\s*(?:rs\.?|₹|inr)?\s*(\d{2,7})/) ||
    text.match(/(\d{2,7})\s*(?:se upar|se zyada|ke upar|or more|and above)/);

  let max = maxMatch ? Number(maxMatch[1]) : null;
  const min = minMatch ? Number(minMatch[1]) : null;

  // a lone "₹999" is treated as a budget
  if (max === null && min === null) {
    const lone = text.match(/₹\s*(\d{2,7})/);
    if (lone) max = Number(lone[1]);
  }

  return { min, max };
};

// sort intent
const parseSort = (lower) => {
  if (/\b(cheap(?:est)?|low(?:est)? price|sasta|saste|price low to high|low to high)\b/i.test(lower))
    return 'price_asc';
  if (/\b(expensive|high(?:est)? price|mehnga|mehnge|price high to low|high to low)\b/i.test(lower))
    return 'price_desc';
  if (/\b(new(?:est)?|latest|freshest|naya|naye)\b/i.test(lower)) return 'newest';
  if (/\b(best ?seller|popular|trending|top)\b/i.test(lower)) return 'bestseller';
  return '';
};

const matchByName = (items, lower) => {
  const flat = lower.replace(/[^a-z0-9\u0900-\u097f\s]/g, ' ');

  return items.find((item) => {
    const name = String(item.name || '')
      .toLowerCase()
      .replace(/[^a-z0-9\u0900-\u097f\s]/g, ' ')
      .trim();

    if (name.length < 3) return false;

    const forms = new Set([name, singular(name)]);

    return [...forms].some((form) =>
      new RegExp(`\\b${escapeRegex(form)}s?\\b`).test(flat)
    );
  });
};

// =============================================
// INTENT PATTERNS
// =============================================

const GREETING_RE =
  /^\s*(hi+|hello+|hey+|hlo|helo|namaste|namaskar|hii+|good\s*(morning|afternoon|evening)|yo|sup)\b[\s!.?,]*(there|apna ai|ai|bro|bhai)?[\s!.?]*$/i;

const THANKS_RE = /^\s*(thanks?|thank you|thx|shukriya|dhanyawad|dhanyavad)\b/i;
const BYE_RE = /^\s*(bye|goodbye|see you|alvida|phir milenge)\b/i;

const ORDER_RE =
  /\b(track|tracking|order status|my orders?|mera order|mere orders?|order history|past orders?|previous orders?|purane orders?|delivery status|order kaha|order kahan|order kab|where is my order|orders? ka status|recent orders?)\b|ऑर्डर/i;

const ORDER_REFUND_RE =
  /\b(refund|return status|return kab|cancel(?:led)?|cancel status|money back|paisa wapas)\b/i;

const ACCOUNT_RE =
  /\b(my account|my profile|my details|my address(?:es)?|saved address(?:es)?|my (?:phone|mobile) number|my email|mera account|meri profile|mera address|meri details|account details|profile details)\b/i;

const CATEGORY_RE =
  /\b(categories|category list|all categories|subcategories|what do you sell|what all do you have|what do you have|collections?|category dikhao)\b|कौन-कौन सी कैटेगरी|कैटेगरी/i;

const BEST_RE = /\b(best ?sellers?|bestselling|best selling|top selling|popular|trending)\b/i;
const NEW_RE = /\b(new arrivals?|latest|newest|new collection)\b/i;
const ALL_RE = /\b(all|more|everything|sab|saare|sabhi|show more)\b/i;

const PRODUCT_ASK_RE =
  /\b(show|find|search|suggest|recommend|buy|purchase|looking for|want|need|get me|give me|display|list|dikhao|dikhaiye|dikha do|chahiye|chaiye|khareedna|lena hai|dedo)\b|दिखाओ|दिखाइए|चाहिए|खरीदना/i;

const STOCK_RE = /\b(in ?stock|available hai|stock mein|stock me|available\?|mil jayega|milega)\b/i;

const POLICY_TOPICS = [
  {
    key: 'guest',
    re: /\b(guest|without (?:login|log in|an account|account|registration|registering|signing up|sign up)|no login|bina (?:login|account|register|registration)|login (?:ke )?bina|account (?:ke )?bina|register kiye bina)\b/i,
  },
  { key: 'shipping', re: /\b(ship(?:ping)?|deliver(?:y|ed)?|dispatch|courier|kitne din|kab tak|delivery time|delivery charge)\b/i },
  { key: 'returns', re: /\b(return|refund|exchange|replace(?:ment)?|wapas|cancel(?:lation)?)\b/i },
  { key: 'payment', re: /\b(pay(?:ment)?|cod|cash on delivery|razorpay|upi|card|online payment)\b/i },
  { key: 'contact', re: /\b(contact|support|customer care|call|phone|email|whatsapp|helpline|number)\b/i },
  { key: 'howToOrder', re: /\b(how (?:to|can i|do i) (?:order|buy|place|purchase)|order kaise|kaise order|place an order)\b/i },
  { key: 'account', re: /\b(login|log in|sign ?up|register|create account|account bana|otp)\b/i },
];

const extractOrderRef = (text) => {
  const full = text.match(/\b[a-f0-9]{24}\b/i);
  if (full) return full[0].toLowerCase();

  const frag = text.match(
    /(?:#|order\s*(?:id|no\.?|number)?\s*[:#-]?\s*)([a-f0-9]{6,23})\b/i
  );

  if (frag && /\d/.test(frag[1])) return frag[1].toLowerCase();

  return '';
};

// =============================================
// RULE-BASED ANALYSIS (instant, no AI call)
// =============================================

const analyseMessage = (message, categories, subcategories) => {
  const text = message.trim();
  const lower = text.toLowerCase();

  const orderRef = extractOrderRef(text);

  const isGreeting = GREETING_RE.test(text);
  const isThanks = THANKS_RE.test(text);
  const isBye = BYE_RE.test(text);

  const isOrderTracking = Boolean(orderRef) || ORDER_RE.test(lower);
  const isAccountRequest = !isOrderTracking && ACCOUNT_RE.test(lower);
  const isCategoryRequest =
    !isOrderTracking && !isAccountRequest && CATEGORY_RE.test(lower);

  const wantsBestSeller = BEST_RE.test(lower);
  const wantsNew = NEW_RE.test(lower);
  const wantsAll = ALL_RE.test(lower);
  const wantsStockInfo = STOCK_RE.test(lower);

  const { min, max } = parsePriceRange(lower);
  const colour = detectColour(lower);
  const sort = parseSort(lower);

  const matchedSubcategory = matchByName(subcategories, lower);
  const matchedCategory = matchByName(categories, lower);

  const matchedNameWords = new Set(
    tokenize(
      [matchedCategory?.name, matchedSubcategory?.name].filter(Boolean).join(' ')
    )
  );

  const tokens = tokenize(text)
    .filter((word) => !matchedNameWords.has(word))
    .filter((word) => word !== colour && !(colour && COLOUR_ALIASES[word] === colour))
    .map((word) => ({ word, pattern: tokenPattern(word) }));

  const hasProductWord = tokens.some((token) => PRODUCT_WORDS.has(token.word));

  let policyTopics =
    !isOrderTracking && !isAccountRequest
      ? POLICY_TOPICS.filter((topic) => topic.re.test(lower)).map((topic) => topic.key)
      : [];

  // "buy without login" is a guest question, not a login/signup question
  if (policyTopics.includes('guest')) {
    policyTopics = policyTopics.filter((key) => key !== 'account');
  }

  const looksLikeProductAsk =
    Boolean(matchedCategory) ||
    Boolean(matchedSubcategory) ||
    hasProductWord ||
    wantsBestSeller ||
    wantsNew ||
    min !== null ||
    max !== null;

  const isProductSearch =
    !isGreeting &&
    !isThanks &&
    !isBye &&
    !isOrderTracking &&
    !isAccountRequest &&
    looksLikeProductAsk &&
    !(isCategoryRequest && !hasProductWord && !matchedCategory && !matchedSubcategory) &&
    !(policyTopics.length && !hasProductWord && !matchedCategory && !matchedSubcategory);

  const confident =
    isGreeting ||
    isThanks ||
    isBye ||
    isOrderTracking ||
    isAccountRequest ||
    isCategoryRequest ||
    isProductSearch ||
    policyTopics.length > 0;

  return {
    lang: detectLanguage(text),
    isGreeting,
    isThanks,
    isBye,
    isOrderTracking,
    isOrderRefund: isOrderTracking && ORDER_REFUND_RE.test(lower),
    isAccountRequest,
    isCategoryRequest,
    isProductSearch,
    policyTopics,
    orderRef,
    wantsAll,
    wantsBestSeller,
    wantsNew,
    wantsStockInfo,
    sort,
    explicitAsk: PRODUCT_ASK_RE.test(lower),
    confident,

    tokens,
    category: matchedCategory?.name || '',
    subcategory: matchedSubcategory?.name || '',
    colour,
    minPrice: min,
    maxPrice: max,
  };
};

// =============================================
// AI INTENT (only when rules are not sure)
// =============================================

const extractIntentWithAI = async (message, categories, subcategories) => {
  try {
    const response = await withTimeout(
      ai.models.generateContent({
        model: MODEL,

        contents: `
Understand this APNA MENS WEAR customer message. Return ONLY valid JSON:

{
  "isProductSearch": false,
  "search": "",
  "category": "",
  "subcategory": "",
  "color": "",
  "minPrice": null,
  "maxPrice": null,
  "sort": ""
}

isProductSearch is true when the customer wants to see, find, compare or buy clothing or products
(including needs like "something for a wedding" or "office wear").
"search" must contain only product keywords (for example "formal shirt").
"sort" may be one of: "price_asc", "price_desc", "newest", "bestseller", or "".
Use exact names from these lists when possible.

Categories: ${JSON.stringify(categories.map((c) => c.name))}
Subcategories: ${JSON.stringify(subcategories.map((s) => s.name))}

Customer message:
${message}
`,

        config: {
          responseMimeType: 'application/json',
          temperature: 0,
          maxOutputTokens: 300,
        },
      }),
      INTENT_TIMEOUT_MS
    );

    const raw = String(response.text || '{}')
      .replace(/```json|```/g, '')
      .trim();

    return JSON.parse(raw);
  } catch (error) {
    console.error('APNA AI Intent Error:', error.message || error);
    return null;
  }
};

const findByLooseName = (items, value) => {
  const wanted = String(value || '').trim().toLowerCase();
  if (!wanted) return null;

  return (
    items.find((item) => String(item.name).toLowerCase() === wanted) ||
    items.find((item) => String(item.name).toLowerCase().includes(wanted)) ||
    null
  );
};

const mergeAiIntent = (filters, aiIntent, categories, subcategories) => {
  const merged = { ...filters };

  if (aiIntent) {
    if (aiIntent.isProductSearch === true) merged.isProductSearch = true;

    const aiTokens = tokenize(String(aiIntent.search || ''));

    if (!merged.tokens.length && aiTokens.length) {
      merged.tokens = aiTokens.map((word) => ({ word, pattern: tokenPattern(word) }));
    }

    if (!merged.category) {
      merged.category = findByLooseName(categories, aiIntent.category)?.name || '';
    }

    if (!merged.subcategory) {
      merged.subcategory = findByLooseName(subcategories, aiIntent.subcategory)?.name || '';
    }

    if (!merged.colour && aiIntent.color) {
      merged.colour = detectColour(String(aiIntent.color).toLowerCase());
    }

    if (!merged.sort && aiIntent.sort) {
      const allowed = ['price_asc', 'price_desc', 'newest', 'bestseller'];
      if (allowed.includes(aiIntent.sort)) merged.sort = aiIntent.sort;
    }

    merged.minPrice = merged.minPrice ?? safeNumber(aiIntent.minPrice);
    merged.maxPrice = merged.maxPrice ?? safeNumber(aiIntent.maxPrice);
  }

  // AI unavailable or unsure: if it clearly sounds like a product request, search anyway
  if (!merged.isProductSearch && merged.explicitAsk && merged.tokens.length) {
    merged.isProductSearch = true;
  }

  return merged;
};

// =============================================
// PRODUCT SEARCH (never ends with an empty hand)
// =============================================

const PRODUCT_FIELDS = ['name', 'title', 'description', 'brand', 'category', 'type', 'slug'];

const PRODUCT_SELECT =
  'name title slug description price discountPrice pricePerPiece brand type category categoryId subcategoryId colors sizes variants stock images primaryImage isBestSeller rating numReviews createdAt';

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

const idsMatching = (items, regex) =>
  items
    .filter((item) => regex.test(item.name || '') || regex.test(item.slug || ''))
    .map((item) => item._id);

const buildConditions = (filters, opts, ctx) => {
  const conditions = [
    {
      source: 'admin',
      isActive: true,
      status: 'published',
    },
  ];

  // IN STOCK (opt-in, only when explicitly asked)
  if (opts.inStock && filters.wantsStockInfo) {
    conditions.push({ stock: { $gt: 0 } });
  }

  // KEYWORDS
  if (opts.keywords !== 'none' && filters.tokens.length) {
    const perToken = filters.tokens.map((token) => {
      const regex = new RegExp(token.pattern, 'i');
      const or = PRODUCT_FIELDS.map((field) => ({ [field]: regex }));

      const categoryIds = idsMatching(ctx.categories, regex);
      const subcategoryIds = idsMatching(ctx.subcategories, regex);

      if (categoryIds.length) or.push({ categoryId: { $in: categoryIds } });
      if (subcategoryIds.length) or.push({ subcategoryId: { $in: subcategoryIds } });

      return { $or: or };
    });

    if (opts.keywords === 'and') {
      conditions.push(...perToken);
    } else {
      conditions.push({ $or: perToken.flatMap((item) => item.$or) });
    }
  }

  // CATEGORY
  if (opts.category && filters.category) {
    const regex = new RegExp(escapeRegex(filters.category), 'i');
    const ids = idsMatching(ctx.categories, regex);

    const or = [{ category: regex }];
    if (ids.length) or.push({ categoryId: { $in: ids } });

    conditions.push({ $or: or });
  }

  // SUBCATEGORY (ignored when it cannot be matched, never returns "nothing")
  if (opts.subcategory && filters.subcategory) {
    const regex = new RegExp(escapeRegex(filters.subcategory), 'i');
    const ids = idsMatching(ctx.subcategories, regex);

    if (ids.length) conditions.push({ subcategoryId: { $in: ids } });
  }

  // COLOUR
  if (opts.colour && filters.colour) {
    conditions.push({
      colors: {
        $elemMatch: {
          name: { $regex: colourPattern(filters.colour), $options: 'i' },
          isActive: { $ne: false },
        },
      },
    });
  }

  // BEST SELLER
  if (opts.bestSeller && filters.wantsBestSeller) {
    conditions.push({ isBestSeller: true });
  }

  // PRICE
  if (opts.price) {
    const priceExpression = getFinalPriceExpression();
    const priceConditions = [];

    if (filters.maxPrice !== null) {
      priceConditions.push({ $lte: [priceExpression, filters.maxPrice] });
    }

    if (filters.minPrice !== null) {
      priceConditions.push({ $gte: [priceExpression, filters.minPrice] });
    }

    if (priceConditions.length) {
      conditions.push({ $expr: { $and: priceConditions } });
    }
  }

  return conditions;
};

const formatProduct = (product) => {
  const finalPrice =
    product.discountPrice > 0 && product.discountPrice < product.price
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
    description: product.description || '',
    price: finalPrice,
    originalPrice: product.price,
    pricePerPiece: product.pricePerPiece || null,
    brand: product.brand || '',
    type: product.type || '',
    category: product.categoryId?.name || product.category || '',
    subcategory: product.subcategoryId?.name || '',
    image: primaryImage,
    images: (product.images || []).map((image) => ({
      url: image.url || '',
      isPrimary: image.isPrimary || false,
    })),
    colors: (product.colors || [])
      .filter((color) => color.isActive !== false)
      .map((color) => ({ name: color.name, hex: color.hex || '' })),
    sizes: product.sizes || [],
    variants: product.variants || [],
    stock: product.stock || 0,
    inStock: (product.stock || 0) > 0,
    isBestSeller: product.isBestSeller || false,
    rating: product.rating || null,
    numReviews: product.numReviews || 0,
  };
};

const buildSort = (filters) => {
  switch (filters.sort) {
    case 'newest':
      return { createdAt: -1 };
    case 'bestseller':
    default:
      return { isBestSeller: -1, createdAt: -1 };
  }
};

const runProductQuery = async (filters, opts, ctx, limit) => {
  const match = { $and: buildConditions(filters, opts, ctx) };

  // price sorting needs the computed final price, so it uses an aggregation
  if (filters.sort === 'price_asc' || filters.sort === 'price_desc') {
    const products = await Product.aggregate([
      { $match: match },
      { $addFields: { finalPrice: getFinalPriceExpression() } },
      {
        $sort:
          filters.sort === 'price_asc'
            ? { finalPrice: 1, createdAt: -1 }
            : { finalPrice: -1, createdAt: -1 },
      },
      { $limit: limit },
    ]);

    // populate categories/subcategories manually
    const categoryIds = products.map((p) => p.categoryId).filter(Boolean);
    const subcategoryIds = products.map((p) => p.subcategoryId).filter(Boolean);

    const [cats, subs] = await Promise.all([
      Category.find({ _id: { $in: categoryIds } }).select('name slug').lean(),
      Subcategory.find({ _id: { $in: subcategoryIds } }).select('name slug').lean(),
    ]);

    const catMap = new Map(cats.map((c) => [String(c._id), c]));
    const subMap = new Map(subs.map((s) => [String(s._id), s]));

    return products.map((p) =>
      formatProduct({
        ...p,
        categoryId: catMap.get(String(p.categoryId)) || null,
        subcategoryId: subMap.get(String(p.subcategoryId)) || null,
      })
    );
  }

  const products = await Product.find(match)
    .select(PRODUCT_SELECT)
    .populate('categoryId', 'name slug')
    .populate('subcategoryId', 'name slug')
    .sort(buildSort(filters))
    .limit(limit)
    .lean();

  return products.map(formatProduct);
};

/*
  Tries the exact request first. When nothing matches, it relaxes one thing at a time
  (keywords -> colour -> best seller -> price -> keywords entirely) so that the customer
  always gets something useful, together with a note saying what was relaxed.
*/
const searchProducts = async (filters, ctx) => {
  const limit = filters.wantsAll ? MAX_PRODUCT_LIMIT : DEFAULT_PRODUCT_LIMIT;

  const hasKeywords = filters.tokens.length > 0;
  const hasColour = Boolean(filters.colour);
  const hasPrice = filters.minPrice !== null || filters.maxPrice !== null;

  const base = {
    keywords: 'and',
    category: true,
    subcategory: true,
    colour: true,
    bestSeller: true,
    price: true,
    inStock: true,
  };

  const attempts = [
    { opts: { ...base }, note: '' },
    { opts: { ...base, keywords: 'or' }, note: 'close_matches' },
    { opts: { ...base, keywords: 'or', colour: false }, note: 'colour_relaxed' },
    { opts: { ...base, keywords: 'or', colour: false, bestSeller: false }, note: 'close_matches' },
    {
      opts: { ...base, keywords: 'or', colour: false, bestSeller: false, price: false },
      note: 'price_relaxed',
    },
    {
      opts: { ...base, keywords: 'or', colour: false, bestSeller: false, price: false, inStock: false },
      note: 'stock_relaxed',
    },
    {
      opts: {
        keywords: 'none',
        category: true,
        subcategory: false,
        colour: false,
        bestSeller: false,
        price: false,
        inStock: false,
      },
      note: 'category_only',
    },
    {
      opts: {
        keywords: 'none',
        category: false,
        subcategory: false,
        colour: false,
        bestSeller: false,
        price: false,
        inStock: false,
      },
      note: 'showcase',
    },
  ];

  const signatureOf = (opts) =>
    JSON.stringify([
      opts.keywords !== 'none' && hasKeywords ? opts.keywords : 'none',
      opts.category && Boolean(filters.category),
      opts.subcategory && Boolean(filters.subcategory),
      opts.colour && hasColour,
      opts.bestSeller && filters.wantsBestSeller,
      opts.price && hasPrice,
      opts.inStock && filters.wantsStockInfo,
    ]);

  const tried = new Set();

  for (const attempt of attempts) {
    const signature = signatureOf(attempt.opts);

    if (tried.has(signature)) continue;
    tried.add(signature);

    let products = await runProductQuery(filters, attempt.opts, ctx, limit);

    if (products.length) {
      // when the budget was relaxed, show the cheapest options first
      if (attempt.note === 'price_relaxed' && filters.maxPrice !== null) {
        products = products.sort((a, b) => a.price - b.price);
      }

      return { products, notes: attempt.note ? [attempt.note] : [] };
    }
  }

  return { products: [], notes: ['empty_catalogue'] };
};

// =============================================
// CUSTOMER ACCOUNT AND ORDERS (own data only)
// =============================================

const formatAddress = (address) => {
  if (!address) return '';
  if (typeof address === 'string') return address;

  return [
    address.name || address.fullName,
    address.addressLine1 || address.address || address.street || address.line1,
    address.addressLine2 || address.line2,
    address.landmark,
    address.city,
    address.state,
    address.pincode || address.pinCode || address.zip || address.postalCode,
  ]
    .map(str)
    .filter(Boolean)
    .join(', ');
};

const getCustomerAccount = (user) => ({
  name: str(user.name || user.fullName),
  phone: str(user.phone || user.mobile),
  email: str(user.email),
  addresses: Array.isArray(user.addresses)
    ? user.addresses.slice(0, 5).map((address) => ({
        label: str(address.label || address.type),
        text: formatAddress(address),
        phone: str(address.phone),
        isDefault: Boolean(address.isDefault),
      }))
    : [],
});

/*
  Only safe, display-ready fields are picked here. The guest token hash and any
  other internal field are never copied into the result.
*/
const mapOrder = (order) => {
  const payment = order.payment;

  const items = (order.items || order.orderItems || order.products || []).map((item) => ({
    name: str(item.name || item.title || item.productName || item.product?.name) || 'Item',
    quantity: safeNumber(item.quantity ?? item.qty) ?? 1,
    size: str(item.size),
    color: str(item.color || item.colorName),
    price: safeNumber(item.price ?? item.unitPrice),
  }));

  return {
    orderId: String(order._id),
    shortId: String(order._id).slice(-8).toUpperCase(),
    orderNumber: str(order.challanNo),
    isGuest: !order.user,
    status: order.orderStatus || order.status || 'pending',
    total: safeNumber(order.total ?? order.totalAmount ?? order.grandTotal),
    orderDate: order.createdAt,
    paymentMethod: str(
      typeof payment === 'string' ? payment : payment?.method || order.paymentMethod
    ),
    paymentStatus: str(payment?.status || order.paymentStatus),
    items,
    address: formatAddress(order.shippingAddress || order.address || order.shipping?.address),
    courierName: str(order.shipping?.courierName),
    trackingNumber: str(order.shipping?.trackingNumber || order.shipping?.awb),
    trackingUrl: str(order.shipping?.trackingUrl),
    estimatedDelivery: order.shipping?.estimatedDelivery || '',
    deliveredAt: order.deliveredAt || order.shipping?.deliveredAt || '',
    cancelledAt: order.cancelledAt || '',
    refundStatus: str(order.refundStatus || order.payment?.refundStatus),
    refundAmount: safeNumber(order.refundAmount ?? order.payment?.refundAmount),
  };
};

const byNewest = (a, b) =>
  new Date(b.orderDate || 0) - new Date(a.orderDate || 0);

const getCustomerOrders = async (userId) => {
  const orders = await Order.find({ user: userId })
    .sort({ createdAt: -1 })
    .limit(20)
    .lean();

  return orders.map(mapOrder);
};

/*
  Guest orders: an order is returned ONLY when
    1. it really is a guest order (no user attached), and
    2. SHA-256(token sent by the browser) equals the hash stored on the order.
  An order ID without the matching token never returns anything.
*/
const getVerifiedGuestOrders = async (guestOrders) => {
  if (!guestOrders.length) return [];

  const tokenByOrder = new Map(
    guestOrders.map((item) => [item.orderId, item.token])
  );

  const docs = await Order.find({
    _id: { $in: guestOrders.map((item) => item.orderId) },
    user: null,
  })
    .select(GUEST_TOKEN_HASH_FIELDS.map((field) => `+${field}`).join(' '))
    .lean();

  return docs
    .filter((doc) => {
      const storedHash = GUEST_TOKEN_HASH_FIELDS.map((field) => doc[field]).find(Boolean);
      const token = tokenByOrder.get(String(doc._id));

      if (!storedHash || !token) return false;

      return safeEqualHex(sha256(token), storedHash);
    })
    .map(mapOrder)
    .sort(byNewest);
};

const mergeOrders = (...lists) => {
  const unique = new Map();

  lists.flat().forEach((order) => {
    if (order && !unique.has(order.orderId)) unique.set(order.orderId, order);
  });

  return [...unique.values()].sort(byNewest);
};

const findOrderByRef = (orders, ref) =>
  ref
    ? orders.find((order) => order.orderId === ref || order.orderId.endsWith(ref)) || null
    : null;

// =============================================
// READY-MADE REPLIES (instant, no AI call)
// =============================================

const supportLine = (lang) =>
  L(
    lang,
    `Need help? Call ${SUPPORT_PHONE} or email ${SUPPORT_EMAIL} (Mon to Sat).`,
    `Madad chahiye? ${SUPPORT_PHONE} par call karein ya ${SUPPORT_EMAIL} par email karein (Mon se Sat).`
  );

const loginPrompt = (lang, what) =>
  L(
    lang,
    `Please login first at /login. As soon as you are logged in, I will show ${what} instantly. (You can still shop and place orders without logging in.)`,
    `Pehle /login par login karein. Login hote hi main aapke ${what} turant dikha dunga. (Bina login ke bhi shopping aur order kar sakte hain.)`
  );

const describeItems = (items) =>
  items
    .map((item) => {
      const options = [item.size, item.color].filter(Boolean).join(', ');
      const price = item.price !== null ? ` - ${formatMoney(item.price)}` : '';
      return `${item.name}${options ? ` (${options})` : ''} x${item.quantity}${price}`;
    })
    .join('\n   ');

const orderBlock = (order, lang, full) => {
  const lines = [
    `${L(lang, 'Order', 'Order')} #${order.orderNumber || order.shortId}`,
    `${L(lang, 'Status', 'Status')}: ${titleCase(order.status)}`,
    order.orderDate ? `${L(lang, 'Placed on', 'Order date')}: ${formatDate(order.orderDate)}` : '',
    order.total !== null ? `${L(lang, 'Total', 'Total')}: ${formatMoney(order.total)}` : '',
  ];

  if (order.items.length) {
    lines.push(
      full
        ? `${L(lang, 'Items', 'Items')}:\n   ${describeItems(order.items)}`
        : `${L(lang, 'Items', 'Items')}: ${order.items
            .slice(0, 3)
            .map((item) => `${item.name} x${item.quantity}`)
            .join(', ')}${order.items.length > 3 ? ` +${order.items.length - 3}` : ''}`
    );
  }

  if (full) {
    const payment = [order.paymentMethod, order.paymentStatus ? `(${titleCase(order.paymentStatus)})` : '']
      .filter(Boolean)
      .join(' ');

    lines.push(
      payment ? `${L(lang, 'Payment', 'Payment')}: ${payment}` : '',
      order.address ? `${L(lang, 'Delivery address', 'Delivery address')}: ${order.address}` : '',
      order.courierName ? `${L(lang, 'Courier', 'Courier')}: ${order.courierName}` : '',
      order.trackingNumber ? `${L(lang, 'Tracking number', 'Tracking number')}: ${order.trackingNumber}` : '',
      order.trackingUrl ? `${L(lang, 'Track here', 'Yahan track karein')}: ${order.trackingUrl}` : '',
      order.deliveredAt
        ? `${L(lang, 'Delivered on', 'Delivered on')}: ${formatDate(order.deliveredAt)}`
        : '',
      order.cancelledAt
        ? `${L(lang, 'Cancelled on', 'Cancelled on')}: ${formatDate(order.cancelledAt)}`
        : '',
      order.refundStatus
        ? `${L(lang, 'Refund status', 'Refund status')}: ${titleCase(order.refundStatus)}${
            order.refundAmount !== null ? ` (${formatMoney(order.refundAmount)})` : ''
          }`
        : '',
      order.estimatedDelivery
        ? `${L(lang, 'Expected delivery', 'Expected delivery')}: ${formatDate(order.estimatedDelivery)}`
        : ''
    );
  }

  return lines.filter(Boolean).join('\n');
};

/*
  `orders` holds only orders that were already authorised:
  the logged-in customer's own orders and guest orders whose token was verified.
*/
const buildOrderReply = ({ lang, isLoggedIn, orders, orderRef, failed }) => {
  if (!orders.length) {
    if (failed) {
      return L(
        lang,
        `I could not load your orders just now. Please try again in a moment. ${supportLine(lang)}`,
        `Abhi aapke orders load nahi ho paaye. Thodi der baad dobara try karein. ${supportLine(lang)}`
      );
    }

    if (!isLoggedIn) {
      return L(
        lang,
        `I could not find any order for you on this device. Guest orders can be tracked only on the phone or browser where they were placed, because each one is protected by a private access key. If you have an account, login at /login to see your orders. Otherwise contact support with your order details. ${supportLine(lang)}`,
        `Is device par aapka koi order nahi mila. Guest orders sirf usi phone ya browser par track ho sakte hain jahan order kiya gaya tha, kyunki har order ek private access key se surakshit hota hai. Agar aapka account hai to /login karke apne orders dekhein. Warna order details ke saath support se sampark karein. ${supportLine(lang)}`
      );
    }

    return L(
      lang,
      `I could not find any order in your account yet. Browse /shop to place your first order. ${supportLine(lang)}`,
      `Aapke account mein abhi tak koi order nahi mila. Pehla order karne ke liye /shop dekhein. ${supportLine(lang)}`
    );
  }

  const matched = findOrderByRef(orders, orderRef);

  if (matched) {
    return `${L(lang, 'Here are the full details of your order:', 'Ye rahi aapke order ki poori details:')}\n\n${orderBlock(matched, lang, true)}\n\n${supportLine(lang)}`;
  }

  const shown = orders.slice(0, 10);

  const intro = orderRef
    ? L(
        lang,
        'I could not verify that exact order ID for you, so here are the orders I can show:',
        'Ye order ID aapke liye verify nahi ho paayi, isliye jo orders main dikha sakta hoon wo ye hain:'
      )
    : L(
        lang,
        `Here ${shown.length === 1 ? 'is your order' : `are your latest ${shown.length} orders`}:`,
        `Ye rahe aapke latest ${shown.length} order(s):`
      );

  const full = shown.length === 1;
  const blocks = shown.map((order) => orderBlock(order, lang, full)).join('\n\n');

  const hint =
    shown.length > 1
      ? `\n\n${L(
          lang,
          `Send me an order number (for example #${shown[0].shortId}) and I will show its full details, address and tracking.`,
          `Kisi bhi order ki poori details, address aur tracking ke liye order number bhejein (jaise #${shown[0].shortId}).`
        )}`
      : '';

  return `${intro}\n\n${blocks}${hint}\n\n${supportLine(lang)}`;
};

const buildAccountReply = ({ lang, isLoggedIn, account }) => {
  if (!isLoggedIn || !account) return loginPrompt(lang, L(lang, 'your account details', 'account details'));

  const lines = [
    L(lang, 'Here are your account details:', 'Ye rahi aapke account ki details:'),
    '',
    account.name ? `${L(lang, 'Name', 'Naam')}: ${account.name}` : '',
    account.phone ? `${L(lang, 'Mobile', 'Mobile')}: ${account.phone}` : '',
    account.email ? `${L(lang, 'Email', 'Email')}: ${account.email}` : '',
  ];

  if (account.addresses.length) {
    lines.push('', `${L(lang, 'Saved addresses', 'Saved addresses')}:`);

    account.addresses.forEach((address, index) => {
      const tag = address.isDefault ? ' (default)' : '';
      lines.push(
        `${index + 1}. ${[address.label, address.text, address.phone].filter(Boolean).join(' | ')}${tag}`
      );
    });
  } else {
    lines.push(
      '',
      L(
        lang,
        'No saved address yet. You can add one from /account.',
        'Abhi koi saved address nahi hai. /account se add kar sakte hain.'
      )
    );
  }

  return lines.filter((line, index, all) => line !== '' || all[index - 1] !== '').join('\n');
};

const buildCategoryReply = ({ lang, categories, subcategories }) => {
  if (!categories.length) {
    return L(
      lang,
      'Categories are being updated right now. Please browse /shop to see everything.',
      'Categories abhi update ho rahi hain. Sab kuch dekhne ke liye /shop kholein.'
    );
  }

  const names = categories.map((item) => item.name).join(', ');

  return L(
    lang,
    `We have these categories: ${names}.${subcategories.length ? ' Subcategories are listed below too.' : ''} Tap any one to see its products.`,
    `Hamare paas ye categories hain: ${names}.${subcategories.length ? ' Subcategories bhi neeche di gayi hain.' : ''} Products dekhne ke liye kisi par tap karein.`
  );
};

const POLICY_ANSWERS = {
  guest: {
    en: `Yes, you can buy without creating an account or logging in. Browse /shop, add items to your cart (it stays saved even if you refresh), then go to /checkout and enter your name, mobile number, delivery address, city, state and PIN code. You can pay by Cash on Delivery or Razorpay. After ordering, keep your order confirmation: guest orders can be tracked on the same phone or browser, and you can ask me here to track it. Login and signup are completely optional.`,
    hl: `Haan, bina account banaye ya login kiye bhi aap kharid sakte hain. /shop dekhein, items cart mein daalein (refresh karne par bhi cart bana rahta hai), phir /checkout par naam, mobile number, delivery address, city, state aur PIN code bharein. Payment Cash on Delivery ya Razorpay se kar sakte hain. Order ke baad order confirmation sambhal kar rakhein: guest order usi phone ya browser par track hota hai, aur aap mujhse yahin track karne ko keh sakte hain. Login aur signup bilkul optional hain.`,
  },
  shipping: {
    en: `Shipping: orders are processed in 1-3 business days. Estimated delivery is 4-8 business days after dispatch. Remote locations may take longer, and the exact time depends on the courier and your PIN code. You can ask me to track your order right here.`,
    hl: `Shipping: order 1-3 business days mein process hota hai. Dispatch ke baad delivery lagbhag 4-8 business days mein hoti hai. Door-door ke areas mein zyada time lag sakta hai, aur exact time courier aur PIN code par depend karta hai. Aap mujhse yahin apna order track karne ko keh sakte hain.`,
  },
  returns: {
    en: `Our standard policy is No Return / No Refund. If a product is damaged, defective or incorrect, send your order details and photographs to ${SUPPORT_EMAIL} or call ${SUPPORT_PHONE}. Such cases are reviewed as per applicable consumer laws.`,
    hl: `Hamari standard policy No Return / No Refund hai. Agar product damaged, defective ya galat aaya ho to order details aur photos ${SUPPORT_EMAIL} par bhejein ya ${SUPPORT_PHONE} par call karein. Aise cases applicable consumer laws ke hisaab se review kiye jaate hain.`,
  },
  payment: {
    en: `You can pay with Cash on Delivery or online through Razorpay, with or without an account. Choose your option on the /checkout page. I will never ask for your OTP, CVV, card number or UPI PIN.`,
    hl: `Aap account ke saath ya bina account ke Cash on Delivery ya Razorpay se online payment kar sakte hain. Option /checkout page par chunein. Main kabhi OTP, CVV, card number ya UPI PIN nahi maangta.`,
  },
  contact: {
    en: `You can reach us at ${SUPPORT_PHONE} or ${SUPPORT_EMAIL}, Monday to Saturday. The contact page is /contact.`,
    hl: `Aap humse ${SUPPORT_PHONE} ya ${SUPPORT_EMAIL} par Monday se Saturday sampark kar sakte hain. Contact page: /contact.`,
  },
  howToOrder: {
    en: `To order: browse /shop or use search, open a product, choose the available options, add it to your cart, then go to /checkout and pay by COD or Razorpay. No login is needed. Tell me what you are looking for and I will show products right here.`,
    hl: `Order karne ke liye: /shop dekhein ya search karein, product kholein, available options chunein, cart mein add karein, phir /checkout par COD ya Razorpay se payment karein. Login ki zaroorat nahi hai. Aap bataiye kya chahiye, main yahin products dikha deta hoon.`,
  },
  account: {
    en: `Account is optional. Signup: enter your full name and Indian mobile number, verify the OTP, or continue with Google (/signup). Login: use your registered mobile number with OTP, or Google (/login). An account keeps all your orders together in one place.`,
    hl: `Account optional hai. Signup: apna full name aur Indian mobile number daalein, OTP verify karein, ya Google se continue karein (/signup). Login: registered mobile number se OTP ya Google se login karein (/login). Account se aapke saare orders ek jagah mil jaate hain.`,
  },
};

const buildPolicyReply = (topics, lang) => {
  const key = lang === 'hl' ? 'hl' : 'en';
  return topics.slice(0, 3).map((topic) => POLICY_ANSWERS[topic][key]).join('\n\n');
};

const buildWelcomeReply = (lang) =>
  L(
    lang,
    'Welcome to APNA MENS WEAR! I can show you products and prices, explore categories, track your orders (even if you bought without logging in), and answer questions about delivery, payment and returns. What would you like to see?',
    'APNA MENS WEAR mein aapka swagat hai! Main products aur prices dikha sakta hoon, categories dikha sakta hoon, aapke orders track kar sakta hoon (bina login kiye gaye orders bhi), aur delivery, payment aur return ke sawaalon ka jawab de sakta hoon. Aap kya dekhna chahenge?'
  );

const buildThanksReply = (lang) =>
  L(
    lang,
    'You are welcome! If you need anything else — products, sizes or order help — just tell me.',
    'Aapka swagat hai! Agar kuch aur chahiye — products, sizes ya order help — bas bata dijiye.'
  );

const buildByeReply = (lang) =>
  L(
    lang,
    'Thanks for visiting APNA MENS WEAR. See you again soon!',
    'APNA MENS WEAR visit karne ke liye shukriya. Phir milenge!'
  );

const buildProductFallbackReply = ({ lang, products, notes }) => {
  if (!products.length) {
    return L(
      lang,
      `I could not load products right now. Please open /shop to browse everything. ${supportLine(lang)}`,
      `Abhi products load nahi ho paaye. Sab kuch dekhne ke liye /shop kholein. ${supportLine(lang)}`
    );
  }

  const noteText = {
    close_matches: L(lang, 'I could not find an exact match, so these are the closest options.', 'Exact match nahi mila, isliye ye sabse milte-julte options hain.'),
    colour_relaxed: L(lang, 'That exact colour is not available, so here are similar products in other colours.', 'Ye exact colour available nahi hai, isliye dusre colours ke milte-julte products dikha raha hoon.'),
    price_relaxed: L(lang, 'Nothing matched your price range exactly, so I am showing the closest options, cheapest first.', 'Aapke price range mein exact match nahi mila, isliye sabse paas ke options sabse sasta pehle dikha raha hoon.'),
    stock_relaxed: L(lang, 'Some options are currently out of stock, so I am showing nearby matches too.', 'Kuch options abhi out of stock hain, isliye aas-paas ke matches bhi dikha raha hoon.'),
    category_only: L(lang, 'Here are products from that category.', 'Ye us category ke products hain.'),
    showcase: L(lang, 'Here are some popular products you may like.', 'Ye kuch popular products hain jo aapko pasand aa sakte hain.'),
    empty_catalogue: L(lang, 'The catalogue is being updated right now.', 'Catalogue abhi update ho raha hai.'),
  }[notes[0]];

  return `${noteText ? `${noteText} ` : ''}${L(
    lang,
    `I found ${products.length} product(s). They are shown as cards below. Tap View details to see everything.`,
    `Mujhe ${products.length} product(s) mile. Neeche cards mein dikhaye gaye hain. Poori details ke liye View details dabayein.`
  )}`;
};

// =============================================
// AI REPLY (products and general questions)
// =============================================

const compactProduct = (product) => ({
  name: product.name,
  price: product.price,
  originalPrice: product.originalPrice,
  brand: product.brand,
  category: product.category,
  subcategory: product.subcategory,
  colors: product.colors.map((color) => color.name),
  sizes: (product.sizes || []).map((size) => str(size)),
  stock: product.stock,
  rating: product.rating,
});

const generateShoppingReply = async ({ message, history, products, notes, lang }) => {
  const context = {
    websiteKnowledge: WEBSITE_KNOWLEDGE,
    products: products.map(compactProduct),
    searchNotes: notes,
  };

  try {
    const response = await withTimeout(
      ai.models.generateContent({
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

Reply language: ${lang === 'hl' ? 'the same language as the customer (Hindi / Hinglish)' : 'English'}

Verified backend information:
${JSON.stringify(context)}

Instructions:
1. Answer exactly what the customer asked, directly and quickly.
2. Use only the verified information for products, prices, stock, sizes and colours.
3. If products are supplied, say they are shown as cards below and highlight 1 or 2 useful points.
4. searchNotes tells you what was relaxed (close_matches, colour_relaxed, price_relaxed,
   stock_relaxed, category_only, showcase, empty_catalogue). Explain this in one friendly
   sentence, never as a refusal.
5. Never invent anything. If a detail is missing, say what is missing and offer the support contact.
6. Customers can buy without logging in. Never say login is required to buy.
7. Never refuse. Keep it short.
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
      }),
      REPLY_TIMEOUT_MS
    );

    return response.text?.trim() || '';
  } catch (error) {
    console.error('APNA AI Reply Error:', error.message || error);
    return '';
  }
};

// =============================================
// SUGGESTIONS (quick replies for UI)
// =============================================

const buildSuggestions = (filters, products, categories, lang) => {
  if (filters.isProductSearch && products.length) {
    return L(
      lang,
      ['Show more', 'Sort by price low to high', 'Only in-stock items', 'Best sellers'],
      ['Aur dikhao', 'Price low to high', 'Sirf in-stock', 'Best sellers']
    );
  }

  if (filters.isOrderTracking) {
    return L(
      lang,
      ['Show my last order', 'Return policy', 'Contact support'],
      ['Mera last order dikhao', 'Return policy', 'Support se baat karein']
    );
  }

  if (filters.isCategoryRequest && categories.length) {
    return categories.slice(0, 4).map((c) => c.name);
  }

  return L(
    lang,
    ['Show best sellers', 'New arrivals', 'Track my order', 'Buy without login'],
    ['Best sellers dikhao', 'New arrivals', 'Order track karein', 'Bina login order kaise karein']
  );
};

// =============================================
// HISTORY SANITIZER
// =============================================

const sanitizeHistory = (history) => {
  if (!Array.isArray(history)) return [];

  const cleaned = history
    .filter(
      (item) =>
        item &&
        ['user', 'model'].includes(item.role) &&
        typeof item.text === 'string' &&
        item.text.trim().length > 0
    )
    .slice(-MAX_HISTORY_ITEMS)
    .map((item) => ({
      role: item.role,
      parts: [{ text: truncate(item.text, MAX_HISTORY_TEXT) }],
    }));

  // Merge consecutive same-role messages (Gemini prefers alternation)
  const merged = [];
  for (const item of cleaned) {
    const last = merged[merged.length - 1];
    if (last && last.role === item.role) {
      last.parts.push(...item.parts);
    } else {
      merged.push({ ...item, parts: [...item.parts] });
    }
  }

  // Must start with user
  while (merged.length && merged[0].role === 'model') merged.shift();

  return merged;
};

// =============================================
// MAIN CHAT CONTROLLER
// =============================================

export const chatWithAI = async (req, res) => {
  const requestId = new mongoose.Types.ObjectId().toString().slice(-8);

  try {
    const { message, history = [], guestOrders: rawGuestOrders } = req.body || {};

    if (typeof message !== 'string' || !message.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Please enter a message.',
      });
    }

    if (message.length > MAX_MESSAGE_LENGTH) {
      return res.status(400).json({
        success: false,
        message: `Message is too long. Please keep it under ${MAX_MESSAGE_LENGTH} characters.`,
      });
    }

    const trimmed = message.trim();
    const safeHistory = sanitizeHistory(history);
    const guestOrders = sanitizeGuestOrders(rawGuestOrders);

    // CATEGORY DATA (cached) AND INSTANT ANALYSIS
    const [categories, subcategories] = await Promise.all([
      getCategories(),
      getSubcategories(),
    ]);

    let filters = analyseMessage(trimmed, categories, subcategories);

    // only ask the AI when the rules are not sure what the customer wants
    if (!filters.confident) {
      const aiIntent = await extractIntentWithAI(trimmed, categories, subcategories);
      filters = mergeAiIntent(filters, aiIntent, categories, subcategories);
    }

    const lang = filters.lang;

    const isLoggedIn = Boolean(
      req.user && (!req.user.role || req.user.role === 'customer')
    );

    // FETCH EVERYTHING THE CUSTOMER NEEDS IN PARALLEL
    const ctx = { categories, subcategories };

    const [searchResult, accountOrdersResult, verifiedGuestOrders] = await Promise.all([
      filters.isProductSearch
        ? searchProducts(filters, ctx).catch((error) => {
            console.error(`[${requestId}] APNA AI Product Search Error:`, error);
            return { products: [], notes: [] };
          })
        : { products: [], notes: [] },

      filters.isOrderTracking && isLoggedIn
        ? getCustomerOrders(req.user._id)
            .then((orders) => ({ orders, failed: false }))
            .catch((error) => {
              console.error(`[${requestId}] APNA AI Order Error:`, error);
              return { orders: [], failed: true };
            })
        : { orders: [], failed: false },

      filters.isOrderTracking && guestOrders.length
        ? getVerifiedGuestOrders(guestOrders).catch((error) => {
            console.error(`[${requestId}] APNA AI Guest Order Error:`, error);
            return [];
          })
        : [],
    ]);

    const { products, notes } = searchResult;

    // ORDERS TO SHOW: own account orders + guest orders whose token was verified
    let shownOrders = [];
    let ordersFailed = false;

    if (filters.isOrderTracking) {
      const allOrders = mergeOrders(accountOrdersResult.orders, verifiedGuestOrders);
      const matched = findOrderByRef(allOrders, filters.orderRef);

      shownOrders = matched
        ? [matched]
        : allOrders.slice(0, filters.wantsAll ? 10 : 5);

      ordersFailed = accountOrdersResult.failed && allOrders.length === 0;
    }

    // ACCOUNT
    const account =
      filters.isAccountRequest && isLoggedIn ? getCustomerAccount(req.user) : null;

    // BUILD THE REPLY
    let reply = '';

    if (filters.isOrderTracking) {
      reply = buildOrderReply({
        lang,
        isLoggedIn,
        orders: shownOrders,
        orderRef: filters.orderRef,
        failed: ordersFailed,
      });
    } else if (filters.isAccountRequest) {
      reply = buildAccountReply({ lang, isLoggedIn, account });
    } else if (filters.isCategoryRequest && !filters.isProductSearch) {
      reply = buildCategoryReply({ lang, categories, subcategories });
    } else if (filters.isGreeting) {
      reply = buildWelcomeReply(lang);
    } else if (filters.isThanks) {
      reply = buildThanksReply(lang);
    } else if (filters.isBye) {
      reply = buildByeReply(lang);
    } else if (!filters.isProductSearch && filters.policyTopics.length) {
      reply = buildPolicyReply(filters.policyTopics, lang);
    } else {
      reply = await generateShoppingReply({
        message: trimmed,
        history: safeHistory,
        products,
        notes,
        lang,
      });

      if (!reply) {
        reply = filters.isProductSearch
          ? buildProductFallbackReply({ lang, products, notes })
          : buildWelcomeReply(lang);
      }
    }

    const showCategories =
      filters.isCategoryRequest || (filters.isProductSearch && products.length === 0);

    const intent = filters.isOrderTracking
      ? 'order_tracking'
      : filters.isAccountRequest
        ? 'account'
        : filters.isCategoryRequest
          ? 'category'
          : filters.isProductSearch
            ? 'product_search'
            : filters.isGreeting
              ? 'greeting'
              : filters.isThanks
                ? 'thanks'
                : filters.isBye
                  ? 'bye'
                  : filters.policyTopics.length
                    ? 'policy'
                    : 'general';

    return res.status(200).json({
      success: true,
      requestId,
      reply,
      intent,
      lang,
      products,
      categories: showCategories ? categories : [],
      subcategories: filters.isCategoryRequest ? subcategories : [],
      orders: shownOrders,
      account,
      suggestions: buildSuggestions(filters, products, categories, lang),
    });
  } catch (error) {
    console.error(`[${requestId}] APNA AI CONTROLLER ERROR:`, error);

    return res.status(500).json({
      success: false,
      requestId,
      message:
        'Sorry, I’m having trouble responding right now. Please try again in a moment.',
    });
  }
};