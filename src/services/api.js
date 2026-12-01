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

  async updateStudentProfile(data) {
    const res = await fetch(`${API_URL}/auth/profile`, {
      method: 'PATCH',
      headers: getHeaders(),
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      const error = new Error(errData.message || 'Unable to update profile.');
      error.status = res.status;
      throw error;
    }
    return res.json();
  },

  async createAdminAccount(data) {
    const res = await fetch(`${API_URL}/admin/users`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      const error = new Error(errData.message || 'Unable to create staff account.');
      error.status = res.status;
      throw error;
    }
    return res.json();
  },

  async getAdminUsers() {
    const res = await fetch(`${API_URL}/admin/users`, { headers: getHeaders() });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      const error = new Error(errData.message || 'Unable to load user accounts.');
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

  // Staff assignments for admin request management
  async getStaff() {
    const res = await fetch(`${API_URL}/admin/users`, { headers: getHeaders() });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.message || 'Failed to load staff accounts');
    }
    const data = await res.json();
    return (data.users || []).filter((account) => account.role === 'staff');
  },

  // Service Requests
  async getRequests(user) {
    const endpoint = user?.role === 'student'
      ? `/requests/student/${user.id || 'me'}`
      : '/requests';
    const res = await fetch(`${API_URL}${endpoint}`, { headers: getHeaders() });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      const error = new Error(errData.message || 'Failed to load requests');
      error.status = res.status;
      throw error;
    }
    return res.json();
  },

  async createRequest(data) {
    const body = new FormData();
    Object.entries(data).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') body.append(key, value);
    });
    const token = localStorage.getItem('us_token');
    const res = await fetch(`${API_URL}/requests`, {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body,
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      const error = new Error(errData.message || 'Failed to submit request');
      error.status = res.status;
      throw error;
    }
    return res.json();
  },

  async downloadRequestAttachment(id) {
    const token = localStorage.getItem('us_token');
    const res = await fetch(`${API_URL}/requests/${encodeURIComponent(id)}/attachment`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.message || 'Failed to download attachment');
    }
    return res.blob();
  },
  async updateRequest(id, payload) {
    const res = await fetch(`${API_URL}/requests/${id}`, {
      method: 'PATCH',
      headers: getHeaders(),
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      const error = new Error(errData.message || 'Failed to update request');
      error.status = res.status;
      throw error;
    }
    return res.json();
  },

  // UniHelp
  async getPosts() {
    const res = await fetch(`${API_URL}/posts`, { headers: getHeaders() });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      const error = new Error(errData.message || 'Failed to load UniHelp posts');
      error.status = res.status;
      throw error;
    }
    return res.json();
  },

  async createPost(data) {
    const res = await fetch(`${API_URL}/posts`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      const error = new Error(errData.message || 'Failed to post question');
      error.status = res.status;
      throw error;
    }
    return res.json();
  },

  async votePost(id) {
    const res = await fetch(`${API_URL}/posts/${id}/vote`, {
      method: 'PATCH',
      headers: getHeaders(),
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      const error = new Error(errData.message || 'Failed to vote on question');
      error.status = res.status;
      throw error;
    }
    return res.json();
  },

  async addAnswer(id, text) {
    const res = await fetch(`${API_URL}/posts/${id}/answers`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ text }),
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      const error = new Error(errData.message || 'Failed to add answer');
      error.status = res.status;
      throw error;
    }
    return res.json();
  },

  async voteAnswer(postId, answerId) {
    const res = await fetch(`${API_URL}/posts/${postId}/answers/${answerId}/vote`, {
      method: 'PATCH',
      headers: getHeaders(),
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      const error = new Error(errData.message || 'Failed to vote on answer');
      error.status = res.status;
      throw error;
    }
    return res.json();
  },

  async acceptAnswer(postId, answerId) {
    const res = await fetch(`${API_URL}/posts/${postId}/answers/${answerId}/accept`, {
      method: 'PATCH',
      headers: getHeaders(),
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      const error = new Error(errData.message || 'Failed to update accepted answer');
      error.status = res.status;
      throw error;
    }
    return res.json();
  },

  // Notifications
  async getNotifications() {
    const res = await fetch(`${API_URL}/notifications`, { headers: getHeaders() });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      const error = new Error(errData.message || 'Failed to load notifications');
      error.status = res.status;
      throw error;
    }
    return res.json();
  },

  async markAllNotificationsRead() {
    const res = await fetch(`${API_URL}/notifications/read-all`, {
      method: 'PATCH',
      headers: getHeaders(),
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      const error = new Error(errData.message || 'Failed to update notifications');
      error.status = res.status;
      throw error;
    }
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
