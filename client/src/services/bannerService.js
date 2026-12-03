const API_URL = String(import.meta.env.VITE_API_URL || '')
  .trim()
  .replace(/\/+$/, '');

const getApiUrl = () => {
  if (!API_URL) {
    throw new Error(
      'API URL configure nahi hai. Client .env file mein VITE_API_URL set karein.'
    );
  }

  return API_URL;
};

const getToken = () => {
  return (
    localStorage.getItem('token') ||
    localStorage.getItem('authToken') ||
    ''
  );
};

const request = async (endpoint, options = {}) => {
  const token = getToken();

  const isFormData = options.body instanceof FormData;

  const headers = {
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  };

  if (options.body && !isFormData) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(
    `${getApiUrl()}${endpoint}`,
    {
      ...options,
      credentials: 'include',
      headers,
    }
  );

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const error = new Error(
      data.message || 'Something went wrong'
    );

    error.status = response.status;
    throw error;
  }

  return data;
};

// ---------------------------------------------
// PUBLIC BANNERS
// ---------------------------------------------

export const getBanners = async (placement = 'home-promo') => {
  const query = placement
    ? `?placement=${encodeURIComponent(placement)}`
    : '';

  return request(`/banners${query}`);
};

// ---------------------------------------------
// ADMIN BANNERS
// ---------------------------------------------

export const getAdminBanners = async (params = {}) => {
  const query = new URLSearchParams(params).toString();

  return request(
    `/banners/admin${query ? `?${query}` : ''}`
  );
};

// ---------------------------------------------
// CREATE BANNER
// ---------------------------------------------

export const createBanner = async (bannerData) => {
  return request('/banners', {
    method: 'POST',
    body: JSON.stringify(bannerData),
  });
};

// ---------------------------------------------
// UPDATE BANNER
// ---------------------------------------------

export const updateBanner = async (id, bannerData) => {
  return request(`/banners/${id}`, {
    method: 'PUT',
    body: JSON.stringify(bannerData),
  });
};

// ---------------------------------------------
// UPLOAD BANNER IMAGE
// ---------------------------------------------

export const uploadBannerImage = async (file) => {
  const formData = new FormData();

  formData.append('image', file);

  return request('/banners/upload-image', {
    method: 'POST',
    body: formData,
  });
};

// ---------------------------------------------
// TOGGLE BANNER STATUS
// ---------------------------------------------

export const toggleBanner = async (id, isActive) => {
  return request(`/banners/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ isActive }),
  });
};

// ---------------------------------------------
// DELETE BANNER
// ---------------------------------------------

export const deleteBanner = async (id) => {
  return request(`/banners/${id}`, {
    method: 'DELETE',
  });
};

// ---------------------------------------------
// DEFAULT EXPORT
// ---------------------------------------------

export default {
  getBanners,
  getAdminBanners,
  createBanner,
  updateBanner,
  uploadBannerImage,
  toggleBanner,
  deleteBanner,
};