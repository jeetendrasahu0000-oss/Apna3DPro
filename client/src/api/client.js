const BASE = String(import.meta.env.VITE_API_URL || '')
  .trim()
  .replace(/\/+$/, '');

function getApiBase() {
  if (!BASE) {
    throw new Error(
      'API URL configure nahi hai. Client .env file mein VITE_API_URL set karein.'
    );
  }

  return BASE;
}

// GET SAVED AUTH TOKEN
export function getAuthToken() {
  return (
    localStorage.getItem('token') ||
    localStorage.getItem('authToken') ||
    ''
  );
}

// GET SAVED CUSTOMER
export function getSavedUser() {
  try {
    const user = localStorage.getItem('user');
    return user ? JSON.parse(user) : null;
  } catch {
    return null;
  }
}

// CHECK LOGIN STATUS
export function isAuthenticated() {
  return Boolean(getAuthToken());
}

// SAVE LOGIN SESSION
export function saveAuthSession(data) {
  if (!data?.token) {
    throw new Error(
      'Login successful hua, lekin authentication token nahi mila.'
    );
  }

  localStorage.setItem('token', data.token);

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

// CLEAR LOGIN SESSION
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

// API REQUEST FUNCTION
export async function api(
  path,
  {
    method = 'GET',
    body,
    token,
    headers: customHeaders = {},
  } = {}
) {
  const API_BASE = getApiBase();

  const normalizedPath = path.startsWith('/')
    ? path
    : `/${path}`;

  const isFormData =
    typeof FormData !== 'undefined' &&
    body instanceof FormData;

  const authToken = token || getAuthToken();

  const headers = {
    ...(body !== undefined && !isFormData
      ? { 'Content-Type': 'application/json' }
      : {}),

    ...(authToken
      ? { Authorization: `Bearer ${authToken}` }
      : {}),

    ...customHeaders,
  };

  let response;

  try {
    response = await fetch(
      `${API_BASE}${normalizedPath}`,
      {
        method,
        credentials: 'include',
        headers,

        body:
          body !== undefined
            ? isFormData
              ? body
              : JSON.stringify(body)
            : undefined,
      }
    );
  } catch {
    throw new Error(
      'Server se connection nahi ho pa raha. Please try again.'
    );
  }

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    if (response.status === 401) {
      console.warn(
        `Authentication required for ${normalizedPath}`
      );
    }

    const error = new Error(
      data.message ||
      data.error ||
      `Request failed (${response.status})`
    );

    error.status = response.status;
    error.statusCode = response.status;

    throw error;
  }

  return data;
}

export default api;