import axios from 'axios';

const APITXT_URL = 'https://apitxt.com/api/sendMsg';

function getConfig() {
  const authKey = process.env.APITXT_AUTH_KEY;
  const apiKey = process.env.APITXT_API_KEY;
  const sender = process.env.APITXT_SENDER;
  const route = process.env.APITXT_ROUTE || '4';

  if (!authKey || !apiKey) {
    throw new Error('APITxT API credentials are not configured');
  }

  if (!sender) {
    throw new Error('APITxT sender ID is not configured');
  }

  return {
    authKey,
    apiKey,
    sender,
    route,
  };
}

export function normalizePhone(phone) {
  const number = String(phone || '')
    .replace(/\D/g, '')
    .slice(-10);

  if (!/^[6-9]\d{9}$/.test(number)) {
    throw new Error('Invalid Indian mobile number');
  }

  return number;
}

// SEND SMS
export async function sendSms({ phone, message, templateId }) {
  const config = getConfig();
  const mobile = normalizePhone(phone);

  if (!message || !String(message).trim()) {
    throw new Error('SMS message is required');
  }

  const payload = {
    authkey: config.authKey,
    mobiles: `91${mobile}`,
    message: String(message).trim(),
    sender: config.sender,
    route: config.route,
  };

  if (templateId || process.env.APITXT_TEMPLATE_ID) {
    payload.template_id =
      templateId || process.env.APITXT_TEMPLATE_ID;
  }

  if (process.env.APITXT_PE_ID) {
    payload.pe_id = process.env.APITXT_PE_ID;
  }

  try {
    const response = await axios.post(
      APITXT_URL,
      payload,
      {
        headers: {
          Authorization: `Bearer ${config.apiKey}`,
          'Content-Type': 'application/json',
        },
        timeout: 15000,
      }
    );

    const result = response.data;

    if (
      response.status < 200 ||
      response.status >= 300 ||
      (result?.status && Number(result.status) !== 200)
    ) {
      throw new Error(
        result?.message || 'SMS provider rejected the request'
      );
    }

    return {
      success: true,
      requestId: result?.request_id || null,
      message: result?.message || 'SMS submitted successfully',
    };
  } catch (error) {
    console.error(
      'APITxT SMS Error:',
      error.response?.data || error.message
    );

    throw new Error(
      error.response?.data?.message ||
      'Unable to send SMS. Please try again.'
    );
  }
}

// SEND LOGIN / CHECKOUT OTP
export async function sendOtpSms({ phone, otp }) {
  if (!/^\d{6}$/.test(String(otp || ''))) {
    throw new Error('Invalid OTP format');
  }

  const message = `Your APNA MENS WEAR verification OTP is ${otp}. It is valid for 5 minutes. Do not share this OTP with anyone.`;

  return sendSms({
    phone,
    message,
  });
}