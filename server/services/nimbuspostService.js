const BASE_URL = (
  process.env.NIMBUSPOST_BASE_URL ||
  'https://api-v2.nimbuspost.com'
).replace(/\/+$/, '');


// ---------------------------------------------
// NIMBUSPOST CONFIG
// ---------------------------------------------

function getNimbusPostConfig() {
  const apiKey = process.env.NIMBUSPOST_API_KEY;
  const apiSecret = process.env.NIMBUSPOST_API_SECRET;

  if (!apiKey || !apiSecret) {
    throw new Error(
      'NimbusPost API credentials are missing in backend .env'
    );
  }

  return { apiKey, apiSecret };
}


// ---------------------------------------------
// API REQUEST
// ---------------------------------------------

async function nimbusPostRequest(path, body) {
  const { apiKey, apiSecret } = getNimbusPostConfig();

  let response;

  try {
    response = await fetch(`${BASE_URL}${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'x-api-key': apiKey,
        'x-api-secret': apiSecret,
      },
      body: JSON.stringify(body),
    });
  } catch (error) {
    throw new Error(
      `NimbusPost connection failed: ${error.message}`
    );
  }

  const responseText = await response.text();

  let result;

  try {
    result = responseText
      ? JSON.parse(responseText)
      : {};
  } catch {
    console.error(
      'NimbusPost invalid JSON response:',
      responseText
    );

    throw new Error(
      'NimbusPost returned an invalid JSON response.'
    );
  }

  if (!response.ok || result.success === false) {
    console.error(
      'NimbusPost API Error:',
      JSON.stringify(result, null, 2)
    );

    throw new Error(
      result.error?.detail ||
      result.error?.title ||
      result.message ||
      `NimbusPost API failed (${response.status})`
    );
  }

  return result;
}


// ---------------------------------------------
// GET COURIER PRICE
// ---------------------------------------------

function getCourierPrice(courier) {
  // NimbusPost response mein actual price
  // courier.result.totalPaise ke andar hai.

  const result = courier?.result;

  if (!result || typeof result !== 'object') {
    return null;
  }

  // Preferred: final total including applicable
  // COD charges, surcharges and insurance.
  const totalPaise = Number(result.totalPaise);

  if (
    Number.isFinite(totalPaise) &&
    totalPaise >= 0
  ) {
    return {
      value: totalPaise,
      field: 'result.totalPaise',
    };
  }

  // Fallback: add individual charge components.
  const shippingPaise = Number(
    result.shippingChargesPaise
  );

  const codPaise = Number(
    result.codChargesPaise || 0
  );

  const surchargePaise = Number(
    result.surchargesPaise || 0
  );

  const insurancePaise = Number(
    result.insurancePaise || 0
  );

  if (
    Number.isFinite(shippingPaise) &&
    shippingPaise >= 0 &&
    Number.isFinite(codPaise) &&
    Number.isFinite(surchargePaise) &&
    Number.isFinite(insurancePaise)
  ) {
    return {
      value:
        shippingPaise +
        codPaise +
        surchargePaise +
        insurancePaise,
      field: 'result.shippingChargesPaise + other charges',
    };
  }

  return null;
}


// ---------------------------------------------
// GET SHIPPING QUOTE
// ---------------------------------------------

export async function getShippingQuote({
  pincode,
  paymentMethod = 'cod',
  declaredValue = 0,
}) {

  // -------------------------------------------
  // PINCODE VALIDATION
  // -------------------------------------------

  const pickupPincode = String(
    process.env.NIMBUSPOST_PICKUP_PINCODE || ''
  ).trim();

  const deliveryPincode = String(
    pincode || ''
  ).trim();

  if (!/^\d{6}$/.test(pickupPincode)) {
    throw new Error(
      'Invalid NimbusPost pickup PIN code in .env'
    );
  }

  if (!/^\d{6}$/.test(deliveryPincode)) {
    throw new Error(
      'Invalid delivery PIN code.'
    );
  }


  // -------------------------------------------
  // PACKAGE DIMENSIONS
  // -------------------------------------------

  const weightKg = Number(
    process.env.NIMBUSPOST_WEIGHT || 0.5
  );

  const length = Number(
    process.env.NIMBUSPOST_LENGTH || 30
  );

  const width = Number(
    process.env.NIMBUSPOST_BREADTH || 25
  );

  const height = Number(
    process.env.NIMBUSPOST_HEIGHT || 5
  );

  if (
    !Number.isFinite(weightKg) ||
    weightKg <= 0 ||
    !Number.isFinite(length) ||
    length <= 0 ||
    !Number.isFinite(width) ||
    width <= 0 ||
    !Number.isFinite(height) ||
    height <= 0
  ) {
    throw new Error(
      'Invalid NimbusPost parcel weight or dimensions.'
    );
  }


  // -------------------------------------------
  // ORDER VALUE
  // -------------------------------------------

  const value = Number(declaredValue);

  if (!Number.isFinite(value) || value < 0) {
    throw new Error(
      'Invalid declared order value.'
    );
  }


  // -------------------------------------------
  // PAYMENT MODE
  // -------------------------------------------

  const paymentMode =
    paymentMethod === 'razorpay'
      ? 'prepaid'
      : 'cod';


  // -------------------------------------------
  // API PAYLOAD
  // -------------------------------------------

  const payload = {
    pickupPincode,
    deliveryPincode,
    paymentMode,

    packages: [
      {
        weight: Math.ceil(weightKg * 1000),
        length,
        width,
        height,
      },
    ],

    orderValuePaise: Math.round(value * 100),
  };


  console.log(
    '\n========== NIMBUSPOST REQUEST ==========',
    JSON.stringify(payload, null, 2)
  );


  // -------------------------------------------
  // SERVICEABILITY REQUEST
  // -------------------------------------------

  const result = await nimbusPostRequest(
    '/v2/serviceability',
    payload
  );


  console.log(
    '\n========== NIMBUSPOST RESPONSE ==========',
    JSON.stringify(result, null, 2)
  );


  // -------------------------------------------
  // AVAILABLE COURIERS
  // -------------------------------------------

  const couriers = result?.data?.available;

  if (!Array.isArray(couriers)) {
    throw new Error(
      'NimbusPost response format unexpected. Check backend terminal.'
    );
  }

  if (couriers.length === 0) {
    console.error(
      'Excluded couriers:',
      JSON.stringify(
        result?.data?.excluded || [],
        null,
        2
      )
    );

    throw new Error(
      'NimbusPost par is PIN code combination ke liye courier available nahi hai.'
    );
  }


  // -------------------------------------------
  // EXTRACT COURIER PRICES
  // -------------------------------------------

  const parsedCouriers = couriers.map((courier) => {
    const priceInfo = getCourierPrice(courier);

    return {
      courier,
      priceInfo,
    };
  });


  console.log(
    '\n========== COURIER PRICE DEBUG ==========',
    JSON.stringify(
      parsedCouriers.map(({ courier, priceInfo }) => ({
        courierId: courier.courierId,
        courierName: courier.courierName,
        priceInfo,
      })),
      null,
      2
    )
  );


  // -------------------------------------------
  // VALID COURIERS
  // -------------------------------------------

  const validCouriers = parsedCouriers
    .filter(({ priceInfo }) => priceInfo !== null)
    .map(({ courier, priceInfo }) => ({
      ...courier,
      extractedPricePaise: priceInfo.value,
      extractedPriceField: priceInfo.field,
    }))
    .sort(
      (a, b) =>
        a.extractedPricePaise -
        b.extractedPricePaise
    );


  if (validCouriers.length === 0) {
    throw new Error(
      'NimbusPost courier available hai, lekin valid price nahi mila.'
    );
  }


  // -------------------------------------------
  // SELECT CHEAPEST COURIER
  // -------------------------------------------

  const cheapest = validCouriers[0];


  // -------------------------------------------
  // CONVERT PAISE TO RUPEES
  // -------------------------------------------

  const shippingCharge =
    Math.round(cheapest.extractedPricePaise) / 100;


  // -------------------------------------------
  // FINAL QUOTE
  // -------------------------------------------

  const quote = {
    provider: 'nimbuspost',

    shippingCharge,

    courierName:
      cheapest.courierName ||
      cheapest.courierDisplayName ||
      cheapest.name ||
      '',

    courierId:
      cheapest.courierId || null,

    estimatedDeliveryDays:
      cheapest.tatDays || null,

    raw: cheapest,
  };


  console.log(
    '\n========== FINAL SHIPPING QUOTE ==========',
    JSON.stringify(quote, null, 2)
  );


  return quote;
}