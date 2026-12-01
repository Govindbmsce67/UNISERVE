// UniServe Central REST API Client
// Connects the React frontend to the Node.js/Express backend on port 5000.

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const getHeaders = () => {
  const token = localStorage.getItem('us_token');
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
};

export const api = {
  // Check if backend is alive
  async healthCheck() {
    try {
      const res = await fetch('http://localhost:5000/', { signal: AbortSignal.timeout(1500) });
      return res.ok;
    } catch {
      return false;
    }
  },

  // Authentication
  async login(identifier, password) {
    const res = await fetch(`${API_URL}/auth/login`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ email: identifier, password }),
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      const error = new Error(errData.message || 'Login failed');
      error.status = res.status;
      throw error;
    }
    return res.json();
  },

  async register(data) {
    const res = await fetch(`${API_URL}/auth/register`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      const error = new Error(errData.message || 'Registration failed');
      error.status = res.status;
      throw error;
    }
    return res.json();
  },

  async getMe() {
    const res = await fetch(`${API_URL}/auth/me`, { headers: getHeaders() });
    if (!res.ok) throw new Error('Failed to fetch user session');
    return res.json();
  },

  // Service Requests
  async getRequests() {
    const res = await fetch(`${API_URL}/requests`, { headers: getHeaders() });
    if (!res.ok) throw new Error('Failed to load requests');
    return res.json();
  },

  async createRequest(data) {
    const res = await fetch(`${API_URL}/requests`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to submit request');
    }
    return res.json();
  },

  async updateRequestStatus(id, { status, comment }) {
    const res = await fetch(`${API_URL}/requests/${id}/status`, {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify({ status, comment }),
    });
    if (!res.ok) throw new Error('Failed to update request status');
    return res.json();
  },

  // Office Availability
  async getAvailability() {
    const res = await fetch(`${API_URL}/availability`, { headers: getHeaders() });
    if (!res.ok) throw new Error('Failed to fetch availability');
    return res.json();
  },

  async updateAvailability(id, patch) {
    const res = await fetch(`${API_URL}/availability/${id}`, {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify(patch),
    });
    if (!res.ok) throw new Error('Failed to update office availability');
    return res.json();
  },
};

export default api;
