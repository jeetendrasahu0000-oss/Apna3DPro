import { useEffect, useRef, useState } from 'react';

import {
  FiX,
  FiSend,
  FiTrash2,
  FiPlus,
  FiShoppingBag,
  FiPackage,
  FiSearch,
  FiHelpCircle,
  FiArrowUpRight,
  FiGrid,
} from 'react-icons/fi';

import api from '../../../api/client';
import styles from './AIAssistant.module.css';


// =============================================
// INITIAL MESSAGE
// =============================================

const INITIAL_MESSAGE = {
  id: 1,
  role: 'assistant',

  text:
    'Namaste! Welcome to APNA MENS WEAR. 👋\n\n' +
    'Main APNA AI hoon. Aapki shopping aur website support mein help kar sakta hoon.\n\n' +
    'Aap products, prices, categories, sizes, orders aur delivery ke baare mein pooch sakte hain.',

  products: [],
  categories: [],
  subcategories: [],
};


// =============================================
// SUGGESTIONS
// =============================================

const SUGGESTIONS = [
  {
    icon: <FiShoppingBag />,
    title: 'Best Sellers',
    text: 'Show me best sellers',
  },
  {
    icon: <FiSearch />,
    title: 'Budget Shopping',
    text: 'Show me products under ₹999',
  },
  {
    icon: <FiPackage />,
    title: 'Track Order',
    text: 'How can I track my order?',
  },
  {
    icon: <FiHelpCircle />,
    title: 'Website Help',
    text: 'How can I place an order?',
  },
];


// =============================================
// PRICE FORMATTER
// =============================================

const formatPrice = (price) => {
  if (
    price === null ||
    price === undefined ||
    !Number.isFinite(Number(price))
  ) {
    return 'Price unavailable';
  }

  return `₹${Number(price).toLocaleString('en-IN')}`;
};


// =============================================
// PRODUCT URL
// =============================================

const getProductUrl = (slug) => {
  if (!slug) return '/shop';

  return `/product/${encodeURIComponent(slug)}`;
};


// =============================================
// PRODUCT CARD
// =============================================

function ProductCard({ product }) {
  const hasDiscount =
    Number(product.originalPrice) > Number(product.price);

  return (
    <article className={styles.productCard}>

      <a
        href={getProductUrl(product.slug)}
        className={styles.productImageLink}
        aria-label={`View ${product.name}`}
      >
        {product.image ? (
          <img
            src={product.image}
            alt={product.name || 'APNA MENS WEAR product'}
            className={styles.productImage}
            loading="lazy"
          />
        ) : (
          <div className={styles.productImagePlaceholder}>
            <FiShoppingBag />
            <span>No Image</span>
          </div>
        )}
      </a>


      <div className={styles.productDetails}>

        {product.category && (
          <span className={styles.productCategory}>
            {product.category}
          </span>
        )}


        <h4 className={styles.productName}>
          {product.name}
        </h4>


        <div className={styles.productPrice}>
          <strong>
            {formatPrice(product.price)}
          </strong>

          {hasDiscount && (
            <del>
              {formatPrice(product.originalPrice)}
            </del>
          )}
        </div>


        {/* COLOURS */}

        {Array.isArray(product.colors) &&
          product.colors.length > 0 && (
            <div className={styles.productMeta}>

              <span>Colours:</span>

              <div className={styles.productColours}>

                {product.colors.slice(0, 4).map((color, index) => (
                  <span
                    key={`${color.name}-${index}`}
                    className={styles.productColour}
                    title={color.name}
                    style={{
                      backgroundColor: color.hex || '#e5e5e5',
                    }}
                  />
                ))}

                <small>
                  {product.colors.length > 4
                    ? `+${product.colors.length - 4}`
                    : product.colors
                        .map((color) => color.name)
                        .join(', ')}
                </small>

              </div>
            </div>
          )}


        {/* SIZES */}

        {Array.isArray(product.sizes) &&
          product.sizes.length > 0 && (
            <div className={styles.productSizes}>

              <span>Sizes:</span>

              {product.sizes.slice(0, 5).map((size, index) => (
                <small key={`${size}-${index}`}>
                  {typeof size === 'object'
                    ? size.name || size.size
                    : size}
                </small>
              ))}

            </div>
          )}


        <a
          href={getProductUrl(product.slug)}
          className={styles.viewProductButton}
        >
          View Product
          <FiArrowUpRight />
        </a>

      </div>
    </article>
  );
}


// =============================================
// CATEGORY SECTION
// =============================================

function CategorySection({
  categories = [],
  subcategories = [],
  onSelect,
}) {
  if (
    categories.length === 0 &&
    subcategories.length === 0
  ) {
    return null;
  }

  return (
    <div className={styles.productsSection}>

      <div className={styles.productsHeading}>
        <FiGrid />

        <span>
          Available Categories
        </span>
      </div>


      <div className={styles.suggestionGrid}>

        {categories.map((category) => (
          <button
            type="button"
            key={category._id || category.slug}
            className={styles.suggestionCard}
            onClick={() => onSelect(category.name)}
          >
            <span className={styles.suggestionIcon}>
              <FiGrid />
            </span>

            <span className={styles.suggestionText}>
              {category.name}
            </span>

            <span className={styles.suggestionArrow}>
              →
            </span>
          </button>
        ))}

      </div>


      {subcategories.length > 0 && (
        <>
          <div className={styles.productsHeading}>
            <FiGrid />

            <span>
              Available Subcategories
            </span>
          </div>

          <div className={styles.suggestionGrid}>

            {subcategories.map((subcategory) => (
              <button
                type="button"
                key={subcategory._id || subcategory.slug}
                className={styles.suggestionCard}
                onClick={() => onSelect(subcategory.name)}
              >
                <span className={styles.suggestionIcon}>
                  <FiSearch />
                </span>

                <span className={styles.suggestionText}>
                  {subcategory.name}
                </span>

                <span className={styles.suggestionArrow}>
                  →
                </span>
              </button>
            ))}

          </div>
        </>
      )}

    </div>
  );
}


// =============================================
// MAIN AI ASSISTANT
// =============================================

export default function AIAssistant({
  isOpen,
  onClose,
}) {
  const [messages, setMessages] = useState([
    INITIAL_MESSAGE,
  ]);

  const [input, setInput] = useState('');

  const [isTyping, setIsTyping] = useState(false);

  const messagesEndRef = useRef(null);

  const inputRef = useRef(null);


  // =============================================
  // OPEN / CLOSE
  // =============================================

  useEffect(() => {
    if (!isOpen) return;

    const timer = setTimeout(() => {
      inputRef.current?.focus();
    }, 200);

    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        onClose?.();
      }
    };

    window.addEventListener(
      'keydown',
      handleEscape
    );

    return () => {
      clearTimeout(timer);

      window.removeEventListener(
        'keydown',
        handleEscape
      );
    };
  }, [isOpen, onClose]);


  // =============================================
  // AUTO SCROLL
  // =============================================

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'end',
    });
  }, [messages, isTyping]);


  // =============================================
  // SEND MESSAGE
  // =============================================

  const sendMessage = async (event, customText = '') => {
    event?.preventDefault();

    const text = (
      customText || input
    ).trim();

    if (!text || isTyping) return;


    const userMessage = {
      id: Date.now(),
      role: 'user',
      text,
    };


    // Prepare history before adding new message

    const history = messages
      .filter(
        (message) =>
          message.id !== INITIAL_MESSAGE.id
      )
      .map((message) => ({
        role:
          message.role === 'assistant'
            ? 'model'
            : 'user',

        text: message.text,
      }));


    setMessages((previous) => [
      ...previous,
      userMessage,
    ]);

    setInput('');

    setIsTyping(true);


    try {

      // IMPORTANT:
      // API base URL already contains /api

      const response = await api('/ai/chat', {
        method: 'POST',

        body: {
          message: text,
          history,
        },
      });


      if (
        !response.success ||
        !response.reply
      ) {
        throw new Error(
          response.message ||
          'AI response was not received.'
        );
      }


      // Add AI response

      setMessages((previous) => [
        ...previous,

        {
          id: Date.now() + 1,

          role: 'assistant',

          text: response.reply,

          products: Array.isArray(response.products)
            ? response.products
            : [],

          categories: Array.isArray(response.categories)
            ? response.categories
            : [],

          subcategories: Array.isArray(response.subcategories)
            ? response.subcategories
            : [],
        },
      ]);

    } catch (error) {

      console.error(
        'APNA AI Chat Error:',
        error
      );


      setMessages((previous) => [
        ...previous,

        {
          id: Date.now() + 1,

          role: 'assistant',

          text:
            error.message ||
            'Sorry! Abhi AI se connection nahi ho pa raha hai. Please try again.',

          products: [],

          categories: [],

          subcategories: [],

          isError: true,
        },
      ]);

    } finally {

      setIsTyping(false);

    }
  };


  // =============================================
  // ENTER KEY
  // =============================================

  const handleKeyDown = (event) => {
    if (
      event.key === 'Enter' &&
      !event.shiftKey
    ) {
      event.preventDefault();

      sendMessage(event);
    }
  };


  // =============================================
  // NEW CHAT
  // =============================================

  const startNewChat = () => {
    setMessages([
      INITIAL_MESSAGE,
    ]);

    setInput('');

    setIsTyping(false);
  };


  // =============================================
  // CLEAR CHAT
  // =============================================

  const clearChat = () => {
    const confirmed = window.confirm(
      'Are you sure you want to clear this conversation?'
    );

    if (confirmed) {
      startNewChat();
    }
  };


  // =============================================
  // SUGGESTION
  // =============================================

  const handleSuggestion = (text) => {
    sendMessage(null, text);
  };


  // =============================================
  // RENDER
  // =============================================

  if (!isOpen) return null;


  return (
    <div
      className={styles.overlay}
      onMouseDown={onClose}
    >

      <section
        className={styles.chatWindow}
        role="dialog"
        aria-modal="true"
        aria-label="APNA AI Assistant"
        onMouseDown={(event) =>
          event.stopPropagation()
        }
      >

        {/* =================================
            HEADER
        ================================= */}

        <header className={styles.header}>

          <div className={styles.brand}>

            <div className={styles.avatar}>
              <span>✦</span>
            </div>

            <div className={styles.brandInfo}>

              <h3>
                APNA AI
              </h3>

              <span>
                <i className={styles.onlineDot} />

                Your Shopping Assistant
              </span>

            </div>

          </div>


          <div className={styles.headerActions}>

            <button
              type="button"
              className={styles.headerButton}
              onClick={startNewChat}
              aria-label="New chat"
              title="New chat"
            >
              <FiPlus />
            </button>


            <button
              type="button"
              className={styles.headerButton}
              onClick={clearChat}
              aria-label="Clear chat"
              title="Clear chat"
            >
              <FiTrash2 />
            </button>


            <button
              type="button"
              className={styles.headerButton}
              onClick={onClose}
              aria-label="Close assistant"
              title="Close assistant"
            >
              <FiX />
            </button>

          </div>

        </header>


        {/* =================================
            CHAT BODY
        ================================= */}

        <div className={styles.chatBody}>


          {/* WELCOME */}

          {messages.length === 1 && (

            <div className={styles.welcome}>

              <div className={styles.welcomeIcon}>
                ✦
              </div>

              <div className={styles.welcomeTag}>
                YOUR PERSONAL SHOPPING ASSISTANT
              </div>

              <h2>
                Hey there! <span>👋</span>
                <br />
                How can I help you?
              </h2>

              <p>
                Find your style. Discover your perfect fit.
              </p>

            </div>

          )}


          {/* SUGGESTIONS */}

          {messages.length === 1 && (

            <div className={styles.suggestions}>

              <div className={styles.sectionHeading}>
                <span>
                  EXPLORE WITH APNA AI
                </span>

                <span className={styles.headingLine} />
              </div>


              <div className={styles.suggestionGrid}>

                {SUGGESTIONS.map((suggestion) => (

                  <button
                    type="button"
                    key={suggestion.title}
                    className={styles.suggestionCard}
                    onClick={() =>
                      handleSuggestion(suggestion.text)
                    }
                  >

                    <span className={styles.suggestionIcon}>
                      {suggestion.icon}
                    </span>

                    <span className={styles.suggestionText}>
                      {suggestion.title}
                    </span>

                    <span className={styles.suggestionArrow}>
                      →
                    </span>

                  </button>

                ))}

              </div>

            </div>

          )}


          {/* =================================
              MESSAGES
          ================================= */}

          <div className={styles.messages}>

            {messages.map((message) => (

              <div
                key={message.id}
                className={
                  message.role === 'user'
                    ? styles.userMessage
                    : styles.assistantMessage
                }
              >

                {message.role === 'assistant' && (

                  <div className={styles.messageAvatar}>
                    ✦
                  </div>

                )}


                <div className={styles.messageContent}>

                  <span className={styles.senderName}>
                    {message.role === 'user'
                      ? 'You'
                      : 'APNA AI'}
                  </span>


                  {/* MESSAGE TEXT */}

                  <div
                    className={`
                      ${styles.messageBubble}
                      ${message.isError ? styles.errorBubble : ''}
                    `}
                  >
                    {message.text}
                  </div>


                  {/* =================================
                      PRODUCT CARDS
                  ================================= */}

                  {message.role === 'assistant' &&
                    Array.isArray(message.products) &&
                    message.products.length > 0 && (

                      <div className={styles.productsSection}>

                        <div className={styles.productsHeading}>

                          <FiShoppingBag />

                          <span>
                            Matching Products ({message.products.length})
                          </span>

                        </div>


                        <div className={styles.productList}>

                          {message.products.map((product) => (

                            <ProductCard
                              key={
                                product._id ||
                                product.slug
                              }
                              product={product}
                            />

                          ))}

                        </div>

                      </div>

                    )}


                  {/* =================================
                      DYNAMIC CATEGORIES
                  ================================= */}

                  {message.role === 'assistant' && (

                    <CategorySection
                      categories={message.categories || []}
                      subcategories={message.subcategories || []}
                      onSelect={(categoryName) =>
                        handleSuggestion(
                          `Show me products in ${categoryName}`
                        )
                      }
                    />

                  )}

                </div>

              </div>

            ))}


            {/* =================================
                TYPING INDICATOR
            ================================= */}

            {isTyping && (

              <div className={styles.assistantMessage}>

                <div className={styles.messageAvatar}>
                  ✦
                </div>


                <div className={styles.messageContent}>

                  <span className={styles.senderName}>
                    APNA AI
                  </span>


                  <div className={styles.typingBubble}>
                    <span />
                    <span />
                    <span />
                  </div>

                </div>

              </div>

            )}


            <div ref={messagesEndRef} />

          </div>

        </div>


        {/* =================================
            INPUT
        ================================= */}

        <form
          className={styles.inputArea}
          onSubmit={sendMessage}
        >

          <div className={styles.inputWrapper}>

            <textarea
              ref={inputRef}
              value={input}
              onChange={(event) =>
                setInput(event.target.value)
              }
              onKeyDown={handleKeyDown}
              placeholder="Ask APNA AI anything..."
              autoComplete="off"
              rows={1}
              aria-label="Type your message"
            />


            <button
              type="submit"
              className={styles.sendButton}
              disabled={!input.trim() || isTyping}
              aria-label="Send message"
            >
              <FiSend />
            </button>

          </div>


          <span className={styles.inputHint}>
            Press Enter to send · Shift + Enter for new line
          </span>

        </form>


        {/* =================================
            FOOTER
        ================================= */}

        <footer className={styles.footer}>

          <span className={styles.footerStar}>
            ✦
          </span>

          POWERED BY APNA AI

          <span className={styles.footerStar}>
            ✦
          </span>

        </footer>

      </section>

    </div>
  );
}