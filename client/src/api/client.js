// =============================================
// API CONFIGURATION
// =============================================

const BASE = String(
  import.meta.env.VITE_API_URL || ''
)
  .trim()
  .replace(/\/+$/, '');


// =============================================
// GET API BASE URL
// =============================================

function getApiBase() {
  if (!BASE) {
    throw new Error(
      'API URL is not configured. Please set VITE_API_URL in the client .env file.'
    );
  }

  return BASE;
}


// =============================================
// GET SAVED AUTH TOKEN
// =============================================

export function getAuthToken() {
  if (typeof localStorage === 'undefined') {
    return '';
  }

  return (
    localStorage.getItem('token') ||
    localStorage.getItem('authToken') ||
    ''
  );
}


// =============================================
// GET SAVED CUSTOMER
// =============================================

export function getSavedUser() {
  if (typeof localStorage === 'undefined') {
    return null;
  }

  try {
    const user = localStorage.getItem('user');

    return user ? JSON.parse(user) : null;

  } catch {
    return null;
  }
}


// =============================================
// CHECK LOGIN STATUS
// =============================================

export function isAuthenticated() {
  return Boolean(getAuthToken());
}


// =============================================
// SAVE LOGIN SESSION
// =============================================

export function saveAuthSession(data) {
  if (!data?.token) {
    throw new Error(
      'Login was successful, but no authentication token was received.'
    );
  }

  localStorage.setItem(
    'token',
    data.token
  );

  // Remove old token key
  localStorage.removeItem('authToken');


  if (data.user) {
    localStorage.setItem(
      'user',
      JSON.stringify(data.user)
    );
  }


  window.dispatchEvent(
    new CustomEvent('auth-changed', {
      detail: {
        authenticated: true,
        user: data.user || null,
      },
    })
  );
}


// =============================================
// CLEAR LOGIN SESSION
// =============================================

export function clearAuthSession() {
  localStorage.removeItem('token');

  localStorage.removeItem('authToken');

  localStorage.removeItem('user');


  window.dispatchEvent(
    new CustomEvent('auth-changed', {
      detail: {
        authenticated: false,
        user: null,
      },
    })
  );
}


// =============================================
// NORMALIZE API PATH
// =============================================

function normalizeApiPath(path, API_BASE) {
  const normalizedPath = String(path || '').startsWith('/')
    ? String(path)
    : `/${path}`;


  // Avoid duplicate /api prefix

  const baseEndsWithApi = /\/api$/i.test(API_BASE);

  const pathStartsWithApi =
    /^\/api(?:\/|$)/i.test(normalizedPath);


  if (baseEndsWithApi && pathStartsWithApi) {
    return normalizedPath.replace(/^\/api/i, '');
  }

  return normalizedPath;
}


// =============================================
// API REQUEST FUNCTION
// =============================================

export async function api(
  path,
  {
    method = 'GET',
    body,
    token,
    headers: customHeaders = {},
    credentials = 'include',
    signal,
  } = {}
) {

  const API_BASE = getApiBase();

  const finalPath = normalizeApiPath(
    path,
    API_BASE
  );


  // =============================================
  // REQUEST BODY
  // =============================================

  const isFormData =
    typeof FormData !== 'undefined' &&
    body instanceof FormData;


  const isBlob =
    typeof Blob !== 'undefined' &&
    body instanceof Blob;


  // =============================================
  // AUTHENTICATION
  // =============================================

  const authToken =
    token !== undefined
      ? token
      : getAuthToken();


  // =============================================
  // HEADERS
  // =============================================

  const headers = {

    ...(body !== undefined &&
    !isFormData &&
    !isBlob
      ? {
          'Content-Type': 'application/json',
        }
      : {}),

    ...(authToken
      ? {
          Authorization: `Bearer ${authToken}`,
        }
      : {}),

    ...customHeaders,

  };


  // =============================================
  // FETCH REQUEST
  // =============================================

  let response;

  try {

    response = await fetch(
      `${API_BASE}${finalPath}`,
      {
        method: method.toUpperCase(),

        credentials,

        headers,

        signal,

        body:
          body !== undefined
            ? isFormData || isBlob
              ? body
              : JSON.stringify(body)
            : undefined,
      }
    );

  } catch (error) {

    // Preserve intentional request cancellation

    if (error.name === 'AbortError') {
      throw error;
    }

    console.error(
      'API Network Error:',
      error
    );

    throw new Error(
      'Unable to connect to the server. Please try again.'
    );
  }


  // =============================================
  // RESPONSE PARSING
  // =============================================

  const contentType =
    response.headers.get('content-type') || '';

  let data = {};


  try {

    if (contentType.includes('application/json')) {
      data = await response.json();
    } else {
      const text = await response.text();

      data = {
        message: text,
      };
    }

  } catch {
    data = {};
  }


  // =============================================
  // ERROR HANDLING
  // =============================================

  if (!response.ok) {

    if (response.status === 401) {
      console.warn(
        `Authentication required for ${finalPath}`
      );
    }


    const error = new Error(
      data.message ||
      data.error ||
      `Request failed (${response.status})`
    );


    error.status = response.status;

    error.statusCode = response.status;

    error.data = data;

    throw error;
  }


  // =============================================
  // SUCCESS RESPONSE
  // =============================================

  return data;
}


// =============================================
// EXPORT DEFAULT
// =============================================

export default api;