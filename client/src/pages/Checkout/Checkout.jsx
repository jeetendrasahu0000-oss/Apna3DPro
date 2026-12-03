import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  MapPin,
  CreditCard,
  ShoppingBag,
  CheckCircle,
} from 'lucide-react';

import { api } from '../../api/client.js';
import styles from './Checkout.module.css';

const CART_KEY = 'apna-cart';

const UPPER_SIZES = ['S', 'M', 'L', 'XL', 'XXL'];
const BOTTOM_SIZES = ['28', '30', '32', '34', '36'];
const SIZE_KEYS = [...UPPER_SIZES, ...BOTTOM_SIZES];

function loadRazorpayScript() {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }

    const existingScript = document.querySelector(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]'
    );

    if (existingScript) {
      existingScript.addEventListener('load', () => resolve(true), {
        once: true,
      });
      existingScript.addEventListener('error', () => resolve(false), {
        once: true,
      });
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);

    document.body.appendChild(script);
  });
}

// Each Cord Set size pair is kept as a separate order item.
function prepareOrderItems(items) {
  const grouped = new Map();

  for (const item of items) {
    const productId = item.productId;
    const colorSlug = item.colorSlug;
    const isCordSet = item.category === 'cord-set';

    const upperSize = String(item.size || '');
    const bottomSize = String(item.pairSize || '');
    const quantity = Number(item.quantity || 0);

    if (!productId || !colorSlug) {
      throw new Error(
        'Cart product information is incomplete. Please remove and add the product again.'
      );
    }

    if (!Number.isInteger(quantity) || quantity < 1) {
      throw new Error(`Invalid quantity for ${item.name}.`);
    }

    if (isCordSet) {
      if (!UPPER_SIZES.includes(upperSize)) {
        throw new Error(`Invalid upper size for ${item.name}.`);
      }

      if (!BOTTOM_SIZES.includes(bottomSize)) {
        throw new Error(`Invalid bottom size for ${item.name}.`);
      }
    } else {
      const isBottomProduct = [
        'lower-trackpants',
        'shorts',
      ].includes(item.category);

      const allowedSizes = isBottomProduct
        ? BOTTOM_SIZES
        : UPPER_SIZES;

      if (!allowedSizes.includes(upperSize)) {
        throw new Error(`Please select a valid size for ${item.name}.`);
      }
    }

    // Important: include both sizes in the key for Cord Sets.
    const key = isCordSet
      ? `${productId}_${colorSlug}_${upperSize}_${bottomSize}`
      : `${productId}_${colorSlug}_${upperSize}`;

    if (!grouped.has(key)) {
      grouped.set(key, {
        productId,
        colorSlug,
        sizeBreakup: Object.fromEntries(
          SIZE_KEYS.map((size) => [size, 0])
        ),
      });
    }

    const sizeBreakup = grouped.get(key).sizeBreakup;

    sizeBreakup[upperSize] += quantity;

    if (isCordSet) {
      sizeBreakup[bottomSize] += quantity;
    }
  }

  return Array.from(grouped.values());
}

export default function Checkout() {
  const [items, setItems] = useState([]);
  const [paymentMethod, setPaymentMethod] = useState('cod');

  const [form, setForm] = useState({
    fullName: '',
    phone: '',
    email: '',
    address: '',
    city: '',
    state: '',
    pincode: '',
  });

  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [successOrder, setSuccessOrder] = useState(null);

  useEffect(() => {
    try {
      const saved = JSON.parse(
        localStorage.getItem(CART_KEY) || '[]'
      );

      setItems(Array.isArray(saved) ? saved : []);
    } catch {
      setItems([]);
    }
  }, []);

  const subtotal = items.reduce(
    (total, item) =>
      total +
      Number(item.price || 0) * Number(item.quantity || 0),
    0
  );

  const totalItems = items.reduce(
    (total, item) => total + Number(item.quantity || 0),
    0
  );

  function handleChange(event) {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));

    setErrors((previous) => ({
      ...previous,
      [name]: '',
    }));
  }

  function validateForm() {
    const newErrors = {};

    if (!form.fullName.trim()) {
      newErrors.fullName = 'Please enter your full name.';
    }

    if (!/^[6-9]\d{9}$/.test(form.phone)) {
      newErrors.phone = 'Enter a valid 10-digit mobile number.';
    }

    if (
      form.email.trim() &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)
    ) {
      newErrors.email = 'Enter a valid email address.';
    }

    if (!form.address.trim()) {
      newErrors.address = 'Please enter your delivery address.';
    }

    if (!form.city.trim()) {
      newErrors.city = 'Please enter your city.';
    }

    if (!form.state.trim()) {
      newErrors.state = 'Please enter your state.';
    }

    if (!/^\d{6}$/.test(form.pincode)) {
      newErrors.pincode = 'Enter a valid 6-digit PIN code.';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }

  function completeOrder(order) {
    localStorage.removeItem(CART_KEY);
    setItems([]);

    window.dispatchEvent(new Event('cart-updated'));

    setSuccessOrder(order);
    setLoading(false);
  }

  function getOrderPayload(orderItems, shippingAddress) {
    return {
      items: orderItems,
      shippingAddress,
      paymentMethod: paymentMethod === 'online' ? 'razorpay' : 'cod',
    };
  }

  async function placeCODOrder(orderItems, shippingAddress) {
    const data = await api('/orders', {
      method: 'POST',
      body: getOrderPayload(orderItems, shippingAddress),
    });

    if (!data.order?._id) {
      throw new Error('Order was not created successfully.');
    }

    completeOrder(data.order);
  }

  async function placeOnlineOrder(orderItems, shippingAddress) {
    const scriptLoaded = await loadRazorpayScript();

    if (!scriptLoaded) {
      throw new Error(
        'Unable to load Razorpay. Please check your internet connection.'
      );
    }

    const orderData = await api('/orders', {
      method: 'POST',
      body: getOrderPayload(orderItems, shippingAddress),
    });

    const order = orderData.order;

    if (!order?._id) {
      throw new Error('Unable to create your order.');
    }

    const paymentData = await api('/payment/create', {
      method: 'POST',
      body: {
        orderId: order._id,
      },
    });

    if (!paymentData.keyId || !paymentData.razorpayOrderId) {
      throw new Error('Unable to initialize online payment.');
    }

    const options = {
      key: paymentData.keyId,
      amount: paymentData.amount,
      currency: paymentData.currency,
      name: 'APNA MENS WEAR',
      description: `Order ${order.challanNo || order._id}`,
      order_id: paymentData.razorpayOrderId,

      prefill: {
        name: form.fullName,
        email: form.email,
        contact: form.phone,
      },

      theme: {
        color: '#b08b45',
      },

      handler: async (response) => {
        try {
          setMessage('Verifying your payment...');

          const verifyData = await api('/payment/verify', {
            method: 'POST',
            body: {
              orderId: order._id,
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            },
          });

          completeOrder(verifyData.order || order);
        } catch (error) {
          setLoading(false);
          setMessage(
            `Payment verification could not be completed. Your order reference is ${order._id}. Please contact support before paying again. ${error.message}`
          );
        }
      },

      modal: {
        ondismiss: () => {
          setLoading(false);
          setMessage(
            `Payment window closed. Your order (${order._id}) is still pending payment.`
          );
        },
      },
    };

    const razorpay = new window.Razorpay(options);

    razorpay.on('payment.failed', (response) => {
      setLoading(false);

      setMessage(
        response.error?.description ||
        'Payment failed. Your order is still pending payment.'
      );
    });

    razorpay.open();
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setMessage('');

    if (loading) return;

    if (items.length === 0) {
      setMessage('Your cart is empty.');
      return;
    }

    if (!validateForm()) return;

    let orderItems;

    try {
      orderItems = prepareOrderItems(items);
    } catch (error) {
      setMessage(error.message);
      return;
    }

    const shippingAddress = {
      fullName: form.fullName.trim(),
      phone: form.phone.trim(),
      line1: form.address.trim(),
      city: form.city.trim(),
      state: form.state.trim(),
      pincode: form.pincode.trim(),
    };

    setLoading(true);

    try {
      if (paymentMethod === 'cod') {
        await placeCODOrder(orderItems, shippingAddress);
      } else {
        await placeOnlineOrder(orderItems, shippingAddress);
      }
    } catch (error) {
      setLoading(false);
      setMessage(error.message || 'Unable to place your order.');
    }
  }

  if (successOrder) {
    return (
      <main className={styles.empty}>
        <CheckCircle size={52} color="#25834c" />

        <h2>Order Placed Successfully!</h2>

        <p>Your order has been recorded with APNA MENS WEAR.</p>

        <p>
          Order ID: <strong>{successOrder._id}</strong>
        </p>

        <Link to="/account">View My Orders</Link>
        <Link to="/shop">Continue Shopping</Link>
      </main>
    );
  }

  if (items.length === 0) {
    return (
      <main className={styles.empty}>
        <ShoppingBag size={45} />

        <h2>Your cart is empty</h2>

        <p>Add products before proceeding to checkout.</p>

        <Link to="/shop">Continue Shopping</Link>
      </main>
    );
  }

  return (
    <main className={styles.page}>
      <div className={styles.container}>
        <Link to="/cart" className={styles.backLink}>
          <ArrowLeft size={17} />
          Back to Cart
        </Link>

        <header className={styles.header}>
          <span className={styles.eyebrow}>ALMOST THERE</span>
          <h1>Checkout</h1>
          <p>Complete your details to continue.</p>
        </header>

        <form onSubmit={handleSubmit} className={styles.layout}>
          <div className={styles.formSection}>
            <section className={styles.formCard}>
              <div className={styles.sectionTitle}>
                <MapPin size={20} />
                <h2>Delivery Address</h2>
              </div>

              <div className={styles.fieldGrid}>
                <div className={styles.field}>
                  <label htmlFor="fullName">Full Name *</label>
                  <input
                    id="fullName"
                    name="fullName"
                    value={form.fullName}
                    onChange={handleChange}
                    placeholder="Enter your full name"
                    disabled={loading}
                  />
                  {errors.fullName && <small>{errors.fullName}</small>}
                </div>

                <div className={styles.field}>
                  <label htmlFor="phone">Mobile Number *</label>
                  <input
                    id="phone"
                    name="phone"
                    type="tel"
                    maxLength={10}
                    value={form.phone}
                    onChange={handleChange}
                    placeholder="10-digit mobile number"
                    disabled={loading}
                  />
                  {errors.phone && <small>{errors.phone}</small>}
                </div>

                <div className={styles.fieldFull}>
                  <label htmlFor="email">Email Address</label>
                  <input
                    id="email"
                    name="email"
                    type="email"
                    value={form.email}
                    onChange={handleChange}
                    placeholder="Enter your email (optional)"
                    disabled={loading}
                  />
                  {errors.email && <small>{errors.email}</small>}
                </div>

                <div className={styles.fieldFull}>
                  <label htmlFor="address">Full Address *</label>
                  <textarea
                    id="address"
                    name="address"
                    rows={3}
                    value={form.address}
                    onChange={handleChange}
                    placeholder="House number, street, area, landmark"
                    disabled={loading}
                  />
                  {errors.address && <small>{errors.address}</small>}
                </div>

                <div className={styles.field}>
                  <label htmlFor="city">City *</label>
                  <input
                    id="city"
                    name="city"
                    value={form.city}
                    onChange={handleChange}
                    placeholder="Your city"
                    disabled={loading}
                  />
                  {errors.city && <small>{errors.city}</small>}
                </div>

                <div className={styles.field}>
                  <label htmlFor="state">State *</label>
                  <input
                    id="state"
                    name="state"
                    value={form.state}
                    onChange={handleChange}
                    placeholder="Your state"
                    disabled={loading}
                  />
                  {errors.state && <small>{errors.state}</small>}
                </div>

                <div className={styles.field}>
                  <label htmlFor="pincode">PIN Code *</label>
                  <input
                    id="pincode"
                    name="pincode"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={form.pincode}
                    onChange={handleChange}
                    placeholder="6-digit PIN code"
                    disabled={loading}
                  />
                  {errors.pincode && <small>{errors.pincode}</small>}
                </div>
              </div>
            </section>

            <section className={styles.formCard}>
              <div className={styles.sectionTitle}>
                <CreditCard size={20} />
                <h2>Payment Method</h2>
              </div>

              <div className={styles.paymentOptions}>
                <label
                  className={
                    paymentMethod === 'cod'
                      ? styles.paymentSelected
                      : styles.paymentOption
                  }
                >
                  <input
                    type="radio"
                    name="payment"
                    value="cod"
                    checked={paymentMethod === 'cod'}
                    onChange={(event) =>
                      setPaymentMethod(event.target.value)
                    }
                    disabled={loading}
                  />

                  <span>
                    <strong>Cash on Delivery</strong>
                    <small>Pay when your order arrives</small>
                  </span>
                </label>

                <label
                  className={
                    paymentMethod === 'online'
                      ? styles.paymentSelected
                      : styles.paymentOption
                  }
                >
                  <input
                    type="radio"
                    name="payment"
                    value="online"
                    checked={paymentMethod === 'online'}
                    onChange={(event) =>
                      setPaymentMethod(event.target.value)
                    }
                    disabled={loading}
                  />

                  <span>
                    <strong>Online Payment</strong>
                    <small>UPI, Cards, Net Banking and more</small>
                  </span>
                </label>
              </div>
            </section>

            {message && (
              <p className={styles.message} role="status">
                {message}
              </p>
            )}
          </div>

          <aside className={styles.summary}>
            <h2>Order Summary</h2>

            <div className={styles.summaryProducts}>
              {items.map((item, index) => (
                <div
                  className={styles.summaryProduct}
                  key={`${item.productId}-${item.colorSlug}-${item.size}-${item.pairSize || ''}-${index}`}
                >
                  <div className={styles.productImage}>
                    {item.image ? (
                      <img src={item.image} alt={item.name} />
                    ) : (
                      <span>APNA</span>
                    )}

                    <span className={styles.quantityBadge}>
                      {item.quantity}
                    </span>
                  </div>

                  <div className={styles.productInfo}>
                    <h3>{item.name}</h3>

                    {item.category === 'cord-set' ? (
                      <p>
                        Upper: {item.size} | Bottom: {item.pairSize}
                      </p>
                    ) : (
                      item.size && <p>Size: {item.size}</p>
                    )}

                    {item.color && <p>Colour: {item.color}</p>}
                  </div>

                  <strong>
                    ₹{(
                      Number(item.price || 0) *
                      Number(item.quantity || 0)
                    ).toLocaleString('en-IN')}
                  </strong>
                </div>
              ))}
            </div>

            <div className={styles.summaryRow}>
              <span>Total Items</span>
              <span>{totalItems}</span>
            </div>

            <div className={styles.summaryRow}>
              <span>Subtotal (estimated)</span>
              <span>₹{subtotal.toLocaleString('en-IN')}</span>
            </div>

            <div className={styles.summaryRow}>
              <span>GST and final total</span>
              <span>Calculated by server</span>
            </div>

            <div className={styles.divider} />

            <button
              type="submit"
              className={styles.placeOrderButton}
              disabled={loading}
            >
              {loading
                ? 'Please wait...'
                : paymentMethod === 'online'
                  ? 'Continue to Payment'
                  : 'Place COD Order'}
            </button>

            <p className={styles.note}>
              Final product prices and GST are calculated by the server.
              Online payments are verified before confirmation.
            </p>
          </aside>
        </form>
      </div>
    </main>
  );
}