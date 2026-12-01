/**
 * Complete API service layer for AR Interior Designer
 * Communicates with the Express + Prisma + SQLite backend
 */

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:5000/api';

class ApiService {
  constructor(baseUrl = API_BASE_URL) {
    this.baseUrl = baseUrl;
  }

  getToken() {
    try {
      return localStorage.getItem('ar_interior_token') || null;
    } catch {
      return null;
    }
  }

  setToken(token) {
    try {
      if (token) {
        localStorage.setItem('ar_interior_token', token);
      } else {
        localStorage.removeItem('ar_interior_token');
      }
    } catch (e) {
      console.error('Failed to set token in storage', e);
    }
  }

  async request(endpoint, options = {}) {
    const token = this.getToken();
    const headers = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    };

    const config = {
      ...options,
      headers,
    };

    try {
      const response = await fetch(`${this.baseUrl}${endpoint}`, config);
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        const error = new Error(data.message || `Request failed with status ${response.status}`);
        error.status = response.status;
        error.data = data;
        throw error;
      }

      return data;
    } catch (error) {
      // Re-throw with clear message
      throw error;
    }
  }

  // --- Authentication Endpoints ---
  async register({ fullName, email, password }) {
    const res = await this.request('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ fullName, email, password }),
    });
    if (res.token) {
      this.setToken(res.token);
    }
    return res;
  }

  async login({ email, password }) {
    const res = await this.request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    if (res.token) {
      this.setToken(res.token);
    }
    return res;
  }

  async getCurrentUser() {
    return this.request('/auth/me');
  }

  // --- Furniture Catalogue Endpoints ---
  async getFurniture(params = {}) {
    const query = new URLSearchParams();
    if (params.category && params.category !== 'all') {
      query.append('category', params.category);
    }
    if (params.search) {
      query.append('search', params.search);
    }
    if (params.sortBy) {
      query.append('sortBy', params.sortBy);
    }
    if (params.maxPrice) {
      query.append('maxPrice', params.maxPrice);
    }

    const qs = query.toString();
    return this.request(`/furniture${qs ? `?${qs}` : ''}`);
  }

  async getFurnitureById(id) {
    return this.request(`/furniture/${id}`);
  }

  // --- Room Designs Endpoints ---
  async getSavedDesigns() {
    return this.request('/designs');
  }

  async getDesignById(id) {
    return this.request(`/designs/${id}`);
  }

  async saveDesign(designData) {
    return this.request('/designs', {
      method: 'POST',
      body: JSON.stringify(designData),
    });
  }

  async updateDesign(id, designData) {
    return this.request(`/designs/${id}`, {
      method: 'PUT',
      body: JSON.stringify(designData),
    });
  }

  async deleteDesign(id) {
    return this.request(`/designs/${id}`, {
      method: 'DELETE',
    });
  }
}

export const api = new ApiService();
export default api;
