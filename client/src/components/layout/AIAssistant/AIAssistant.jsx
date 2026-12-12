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
    'Aap products, prices, categories, sizes, colours, orders aur delivery ke baare mein pooch sakte hain.',
  products: [],
  categories: [],
  subcategories: [],
};

// =============================================
// SUGGESTIONS
// =============================================

const SUGGESTIONS = [
  { icon: <FiShoppingBag />, title: 'Best sellers', text: 'Show me best sellers' },
  { icon: <FiSearch />, title: 'Under ₹999', text: 'Show me products under ₹999' },
  { icon: <FiPackage />, title: 'Track my order', text: 'How can I track my order?' },
  { icon: <FiHelpCircle />, title: 'How to order', text: 'How can I place an order?' },
];

// =============================================
// HELPERS
// =============================================

const formatPrice = (price) => {
  if (price === null || price === undefined || !Number.isFinite(Number(price))) {
    return 'Price unavailable';
  }
  return `₹${Number(price).toLocaleString('en-IN')}`;
};

const getProductUrl = (slug) => {
  if (!slug) return '/shop';
  return `/product/${encodeURIComponent(slug)}`;
};

const formatSize = (size) => {
  if (typeof size === 'object' && size !== null) {
    return size.name || size.size || '';
  }
  return String(size);
};

// =============================================
// ANIMATED CANVAS ORB
// Runs continuously. Speeds up while the AI is "thinking".
// =============================================

const ORB_BLOBS = [
  { rgb: '240,182,196', sx: 0.9, sy: 0.7, px: 0.0, py: 1.2 }, // brand pink
  { rgb: '160,176,255', sx: 0.7, sy: 1.0, px: 2.1, py: 0.3 },
  { rgb: '205,165,255', sx: 1.1, sy: 0.8, px: 4.0, py: 2.5 },
  { rgb: '140,214,255', sx: 0.6, sy: 0.9, px: 1.0, py: 4.2 },
  { rgb: '255,222,232', sx: 0.8, sy: 1.2, px: 3.3, py: 5.0 },
];

export function AuraOrb({ size = 120, thinking = false, className = '' }) {
  const canvasRef = useRef(null);
  const speedRef = useRef(1);

  useEffect(() => {
    speedRef.current = thinking ? 3.2 : 1;
  }, [thinking]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = size * dpr;
    canvas.height = size * dpr;

    const reduceMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;

    let frame = 0;
    let t = 1;

    const draw = () => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);

      const cx = size / 2;
      const cy = size / 2;
      const R = size * 0.42;

      // wobbling circle outline used as clip
      ctx.beginPath();
      for (let i = 0; i <= 72; i += 1) {
        const a = (i / 72) * Math.PI * 2;
        const rr =
          R *
          (1 +
            0.035 * Math.sin(3 * a + t * 1.3) +
            0.025 * Math.sin(5 * a - t * 0.9));
        const x = cx + Math.cos(a) * rr;
        const y = cy + Math.sin(a) * rr;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();

      ctx.save();
      ctx.clip();

      // base
      const base = ctx.createRadialGradient(
        cx - R * 0.3,
        cy - R * 0.4,
        R * 0.1,
        cx,
        cy,
        R * 1.15
      );
      base.addColorStop(0, '#ffffff');
      base.addColorStop(1, '#e9e4ff');
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, size, size);

      // drifting colour blobs
      ORB_BLOBS.forEach((b) => {
        const x = cx + Math.cos(t * b.sx + b.px) * R * 0.5;
        const y = cy + Math.sin(t * b.sy + b.py) * R * 0.5;
        const g = ctx.createRadialGradient(x, y, 0, x, y, R * 0.85);
        g.addColorStop(0, `rgba(${b.rgb},0.95)`);
        g.addColorStop(1, `rgba(${b.rgb},0)`);
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, size, size);
      });

      // glossy highlight
      const hl = ctx.createRadialGradient(
        cx - R * 0.35,
        cy - R * 0.45,
        0,
        cx - R * 0.35,
        cy - R * 0.45,
        R * 0.55
      );
      hl.addColorStop(0, 'rgba(255,255,255,0.85)');
      hl.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = hl;
      ctx.fillRect(0, 0, size, size);

      ctx.restore();

      // soft rim
      ctx.lineWidth = 1;
      ctx.strokeStyle = 'rgba(255,255,255,0.75)';
      ctx.stroke();
    };

    const loop = () => {
      if (!document.hidden) {
        t += 0.012 * speedRef.current;
        draw();
      }
      frame = requestAnimationFrame(loop);
    };

    if (reduceMotion) {
      draw();
    } else {
      frame = requestAnimationFrame(loop);
    }

    return () => cancelAnimationFrame(frame);
  }, [size]);

  return (
    <canvas
      ref={canvasRef}
      className={`${styles.orb} ${className}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    />
  );
}

// =============================================
// PRODUCT CARD
// =============================================

function ProductCard({ product }) {
  const productUrl = getProductUrl(product.slug);

  const hasDiscount = Number(product.originalPrice) > Number(product.price);
  const colors = Array.isArray(product.colors) ? product.colors : [];
  const sizes = Array.isArray(product.sizes) ? product.sizes : [];

  return (
    <article className={styles.productCard}>
      <a
        href={productUrl}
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
            <span>No image</span>
          </div>
        )}

        {hasDiscount && <span className={styles.saleTag}>Sale</span>}
      </a>

      <div className={styles.productDetails}>
        {(product.category || product.brand) && (
          <span className={styles.productCategory}>
            {[product.brand, product.category].filter(Boolean).join(' / ')}
          </span>
        )}

        <h4 className={styles.productName}>{product.name}</h4>

        <div className={styles.productPrice}>
          <strong>{formatPrice(product.price)}</strong>
          {hasDiscount && <del>{formatPrice(product.originalPrice)}</del>}
        </div>

        {colors.length > 0 && (
          <div className={styles.productColours} title={colors.map((c) => c.name).join(', ')}>
            {colors.slice(0, 5).map((color, index) => (
              <span
                key={`${color.name}-${index}`}
                className={styles.productColour}
                style={{ backgroundColor: color.hex || '#e5e5e5' }}
              />
            ))}
            {colors.length > 5 && <small>+{colors.length - 5}</small>}
          </div>
        )}

        {sizes.length > 0 && (
          <div className={styles.productSizes}>
            {sizes.slice(0, 5).map((size, index) => (
              <small key={`${formatSize(size)}-${index}`}>{formatSize(size)}</small>
            ))}
          </div>
        )}

        <a href={productUrl} className={styles.viewProductButton}>
          View details
          <FiArrowUpRight />
        </a>
      </div>
    </article>
  );
}

// =============================================
// CATEGORY SECTION
// =============================================

function CategorySection({ categories = [], subcategories = [], onSelect }) {
  if (categories.length === 0 && subcategories.length === 0) return null;

  const renderChips = (items, icon) =>
    items.map((item) => (
      <button
        type="button"
        key={item._id || item.slug}
        className={styles.chip}
        onClick={() => onSelect(item.name)}
      >
        {icon}
        {item.name}
      </button>
    ));

  return (
    <div className={styles.extras}>
      {categories.length > 0 && (
        <>
          <div className={styles.extrasHeading}>
            <FiGrid />
            <span>Categories</span>
          </div>
          <div className={styles.chipRow}>{renderChips(categories, <FiGrid />)}</div>
        </>
      )}

      {subcategories.length > 0 && (
        <>
          <div className={styles.extrasHeading}>
            <FiSearch />
            <span>Types</span>
          </div>
          <div className={styles.chipRow}>
            {renderChips(subcategories, <FiSearch />)}
          </div>
        </>
      )}
    </div>
  );
}

// =============================================
// MAIN AI ASSISTANT
// =============================================

export default function AIAssistant({ isOpen, onClose }) {
  const [messages, setMessages] = useState([INITIAL_MESSAGE]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);

  const overlayRef = useRef(null);
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  // OPEN / CLOSE
  useEffect(() => {
    if (!isOpen) return undefined;

    // Touch device par apne aap focus nahi karte, warna keyboard
    // turant khul jata hai aur chat window hil jati hai.
    const isTouch = window.matchMedia('(pointer: coarse)').matches;
    const timer = isTouch
      ? null
      : setTimeout(() => inputRef.current?.focus(), 200);

    const handleEscape = (event) => {
      if (event.key === 'Escape') onClose?.();
    };

    window.addEventListener('keydown', handleEscape);

    return () => {
      clearTimeout(timer);
      window.removeEventListener('keydown', handleEscape);
    };
  }, [isOpen, onClose]);

  // MOBILE KEYBOARD FIT
  // Keyboard khulne par overlay ko visible area jitna rakho,
  // taaki chat window keyboard ke upar rahe aur page bahar na khiske.
  useEffect(() => {
    if (!isOpen) return undefined;

    const el = overlayRef.current;
    const vv = window.visualViewport;
    const isMobile = window.matchMedia('(max-width: 600px)').matches;

    if (!el || !vv || !isMobile) return undefined;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden'; // peeche ka page scroll na ho

    const update = () => {
      el.style.height = `${vv.height}px`;
      el.style.top = `${vv.offsetTop}px`;
      el.style.bottom = 'auto';
    };

    update();
    vv.addEventListener('resize', update);
    vv.addEventListener('scroll', update);

    return () => {
      vv.removeEventListener('resize', update);
      vv.removeEventListener('scroll', update);
      document.body.style.overflow = previousOverflow;
    };
  }, [isOpen]);

  // AUTO SCROLL
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, isTyping]);

  // AUTO-GROW TEXTAREA
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 100)}px`;
  }, [input, isOpen]);

  // SEND MESSAGE
  const sendMessage = async (event, customText = '') => {
    event?.preventDefault();

    const text = (customText || input).trim();
    if (!text || isTyping) return;

    const userMessage = { id: Date.now(), role: 'user', text };

    const history = messages
      .filter((message) => message.id !== INITIAL_MESSAGE.id)
      .map((message) => ({
        role: message.role === 'assistant' ? 'model' : 'user',
        text: message.text,
      }));

    setMessages((previous) => [...previous, userMessage]);
    setInput('');
    setIsTyping(true);

    try {
      const response = await api('/ai/chat', {
        method: 'POST',
        body: { message: text, history },
      });

      if (!response || !response.success || !response.reply) {
        throw new Error(response?.message || 'AI response was not received.');
      }

      setMessages((previous) => [
        ...previous,
        {
          id: Date.now() + 1,
          role: 'assistant',
          text: response.reply,
          products: Array.isArray(response.products) ? response.products : [],
          categories: Array.isArray(response.categories) ? response.categories : [],
          subcategories: Array.isArray(response.subcategories)
            ? response.subcategories
            : [],
          orders: Array.isArray(response.orders) ? response.orders : [],
        },
      ]);
    } catch (error) {
      console.error('APNA AI Chat Error:', error);

      setMessages((previous) => [
        ...previous,
        {
          id: Date.now() + 1,
          role: 'assistant',
          text:
            'Sorry, I’m having trouble responding right now. Please try again in a moment.',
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

  const handleKeyDown = (event) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      sendMessage(event);
    }
  };

  const startNewChat = () => {
    setMessages([INITIAL_MESSAGE]);
    setInput('');
    setIsTyping(false);
  };

  const clearChat = () => {
    const confirmed = window.confirm(
      'Are you sure you want to clear this conversation?'
    );
    if (confirmed) startNewChat();
  };

  const handleSuggestion = (text) => {
    sendMessage(null, text);
  };

  if (!isOpen) return null;

  const isFresh = messages.length === 1;

  return (
    <div ref={overlayRef} className={styles.overlay} onMouseDown={onClose}>
      <section
        className={styles.chatWindow}
        role="dialog"
        aria-modal="true"
        aria-label="APNA AI Assistant"
        onMouseDown={(event) => event.stopPropagation()}
      >
        {/* HEADER */}
        <header className={styles.header}>
          <div className={styles.brand}>
            <AuraOrb size={38} thinking={isTyping} className={styles.headerOrb} />

            <div className={styles.brandInfo}>
              <h3>APNA AI</h3>
              <span>
                <i className={styles.onlineDot} />
                {isTyping ? 'Thinking...' : 'Shopping assistant'}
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

        {/* CHAT BODY */}
        <div className={styles.chatBody}>
          {isFresh && (
            <div className={styles.welcome}>
              <AuraOrb size={150} thinking={isTyping} className={styles.welcomeOrb} />

              <h2>Hi, how can I help you?</h2>
              <p>Ask about products, sizes, prices or your order.</p>

              <div className={styles.suggestionGrid}>
                {SUGGESTIONS.map((suggestion) => (
                  <button
                    type="button"
                    key={suggestion.title}
                    className={styles.suggestionCard}
                    onClick={() => handleSuggestion(suggestion.text)}
                  >
                    <span className={styles.suggestionIcon}>{suggestion.icon}</span>
                    <span className={styles.suggestionText}>{suggestion.title}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className={styles.messages}>
            {/* the welcome screen already shows the first greeting as a heading */}
            {messages
              .filter((message) => !(isFresh && message.id === INITIAL_MESSAGE.id))
              .map((message) => {
                const isUser = message.role === 'user';
                const hasProducts =
                  !isUser &&
                  Array.isArray(message.products) &&
                  message.products.length > 0;
                const hasExtras =
                  hasProducts ||
                  (!isUser &&
                    ((message.categories || []).length > 0 ||
                      (message.subcategories || []).length > 0));

                return (
                  <div
                    key={message.id}
                    className={isUser ? styles.userMessage : styles.assistantMessage}
                  >
                    {!isUser && <div className={styles.messageAvatar} />}

                    <div
                      className={`${styles.messageContent} ${
                        hasExtras ? styles.messageContentWide : ''
                      }`}
                    >
                      <div
                        className={`${styles.messageBubble} ${
                          message.isError ? styles.errorBubble : ''
                        }`}
                      >
                        {message.text}
                      </div>

                      {hasProducts && (
                        <div className={styles.extras}>
                          <div className={styles.extrasHeading}>
                            <FiShoppingBag />
                            <span>Matching products ({message.products.length})</span>
                          </div>

                          <div className={styles.productRail}>
                            {message.products.map((product) => (
                              <ProductCard
                                key={product._id || product.slug}
                                product={product}
                              />
                            ))}
                          </div>
                        </div>
                      )}

                      {!isUser && (
                        <CategorySection
                          categories={message.categories || []}
                          subcategories={message.subcategories || []}
                          onSelect={(name) =>
                            handleSuggestion(`Show me products in ${name}`)
                          }
                        />
                      )}
                    </div>
                  </div>
                );
              })}

            {isTyping && (
              <div className={styles.assistantMessage}>
                <AuraOrb size={30} thinking className={styles.typingOrb} />

                <div className={styles.typingBubble} aria-label="APNA AI is typing">
                  <span />
                  <span />
                  <span />
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>
        </div>

        {/* INPUT */}
        <form className={styles.inputArea} onSubmit={sendMessage}>
          <div className={styles.inputWrapper}>
            <textarea
              ref={inputRef}
              value={input}
              onChange={(event) => setInput(event.target.value)}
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
            Enter to send, Shift + Enter for a new line
          </span>
        </form>
      </section>
    </div>
  );
}