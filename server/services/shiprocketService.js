const BASE_URL = 'https://apiv2.shiprocket.in/v1/external';

let cachedToken = null;
let tokenExpiresAt = 0;

const round2 = (value) =>
  Math.round(Number(value) * 100) / 100;

async function getShiprocketToken() {
  if (cachedToken && Date.now() < tokenExpiresAt) {
    return cachedToken;
  }

  const email = process.env.SHIPROCKET_EMAIL;
  const password = process.env.SHIPROCKET_PASSWORD;

  if (!email || !password) {
    throw new Error('Shiprocket credentials missing in .env');
  }

  const response = await fetch(`${BASE_URL}/auth/login`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ email, password }),
  });

  const data = await response.json();

  if (!response.ok || !data.token) {
    throw new Error(data.message || 'Shiprocket login failed');
  }

  cachedToken = data.token;
  tokenExpiresAt = Date.now() + 9 * 24 * 60 * 60 * 1000;

  return cachedToken;
}

export async function getShippingQuote({
  pincode,
  paymentMethod,
  declaredValue,
}) {
  const pickupPincode = String(
    process.env.SHIPROCKET_PICKUP_PINCODE || ''
  );

  const weight = Number(
    process.env.SHIPROCKET_DEFAULT_WEIGHT || 0.5
  );

  const length = Number(
    process.env.SHIPROCKET_DEFAULT_LENGTH || 30
  );

  const breadth = Number(
    process.env.SHIPROCKET_DEFAULT_BREADTH || 25
  );

  const height = Number(
    process.env.SHIPROCKET_DEFAULT_HEIGHT || 5
  );

  if (!/^\d{6}$/.test(pickupPincode)) {
    throw new Error('Invalid pickup pincode in .env');
  }

  if (!/^\d{6}$/.test(String(pincode))) {
    throw new Error('Invalid delivery pincode');
  }

  if (
    !Number.isFinite(weight) || weight <= 0 ||
    !Number.isFinite(length) || length <= 0.5 ||
    !Number.isFinite(breadth) || breadth <= 0.5 ||
    !Number.isFinite(height) || height <= 0.5
  ) {
    throw new Error('Invalid package dimensions or weight');
  }

  const token = await getShiprocketToken();

  const params = new URLSearchParams({
    pickup_postcode: pickupPincode,
    delivery_postcode: String(pincode),
    cod: paymentMethod === 'cod' ? '1' : '0',
    weight: String(weight),
    length: String(length),
    breadth: String(breadth),
    height: String(height),
    declared_value: String(
      Math.max(1, Math.round(Number(declaredValue) || 1))
    ),
  });

  const response = await fetch(
    `${BASE_URL}/courier/serviceability/?${params}`,
    {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || 'Shipping rate unavailable');
  }

  const couriers =
    data.data?.available_courier_companies || [];

  const available = couriers
    .filter((courier) => {
      if (Number(courier.blocked) === 1) return false;

      if (
        paymentMethod === 'cod' &&
        Number(courier.cod) !== 1
      ) {
        return false;
      }

      return true;
    })
    .map((courier) => ({
      courierId: courier.courier_company_id,
      courierName: courier.courier_name,
      shippingCharge: round2(
        Number(courier.rate ?? courier.freight_charge)
      ),
      estimatedDeliveryDays:
        courier.estimated_delivery_days || null,
      etd: courier.etd || null,
    }))
    .filter(
      (courier) =>
        Number.isFinite(courier.shippingCharge) &&
        courier.shippingCharge >= 0
    )
    .sort(
      (a, b) => a.shippingCharge - b.shippingCharge
    );

  if (!available.length) {
    throw new Error(
      'Delivery is not available for this PIN code'
    );
  }

  return {
    ...available[0],
    weight,
    dimensions: {
      length,
      breadth,
      height,
    },
    quoteTime: new Date(),
  };
}