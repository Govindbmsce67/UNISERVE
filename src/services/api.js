// UniServe Central REST API Client
// Connects the React frontend to the Node.js/Express backend.

const API_URL = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? '/api' : 'http://localhost:5000/api');

const getHeaders = (json = true) => {
  const token = localStorage.getItem('us_token');
  return {
    ...(json ? { 'Content-Type': 'application/json' } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
};

const request = async (endpoint, { method = 'GET', body, isFormData = false, signal } = {}) => {
  const res = await fetch(`${API_URL}${endpoint}`, {
    method,
    headers: getHeaders(!isFormData),
    ...(body !== undefined ? { body: isFormData ? body : JSON.stringify(body) } : {}),
    ...(signal ? { signal } : {}),
  });

  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    const error = new Error(errData.message || `Request failed (${res.status})`);
    error.status = res.status;
    throw error;
  }

  return res.json();
};

export const api = {
  // Check if backend is alive
  async healthCheck() {
    try {
      const data = await request('/health', { signal: AbortSignal.timeout(2000) });
      return Boolean(data?.ok);
    } catch {
      return false;
    }
  },

  // Authentication & Profile
  login(identifier, password) {
    return request('/auth/login', {
      method: 'POST',
      body: { email: identifier, password },
    });
  },

  register(data) {
    return request('/auth/register', {
      method: 'POST',
      body: data,
    });
  },

  getMe() {
    return request('/auth/me');
  },

  updateStudentProfile(data) {
    return request('/auth/profile', {
      method: 'PATCH',
      body: data,
    });
  },

  changePassword(data) {
    return request('/auth/password', {
      method: 'PATCH',
      body: data,
    });
  },

  // Admin Users & Reports
  getAdminUsers(params = {}) {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== '' && v !== 'all')
    ).toString();
    return request(`/admin/users${qs ? `?${qs}` : ''}`);
  },

  createAdminAccount(data) {
    return request('/admin/users', {
      method: 'POST',
      body: data,
    });
  },

  updateAdminUser(id, data) {
    return request(`/admin/users/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: data,
    });
  },

  toggleAdminUserStatus(id, isActive) {
    return request(`/admin/users/${encodeURIComponent(id)}/status`, {
      method: 'PATCH',
      body: { isActive },
    });
  },

  resetAdminUserPassword(id, newPassword) {
    return request(`/admin/users/${encodeURIComponent(id)}/password`, {
      method: 'PATCH',
      body: { newPassword },
    });
  },

  getAdminReports() {
    return request('/admin/reports');
  },

  async getStaff() {
    const data = await request('/admin/users?role=staff');
    return (data.users || []).filter((account) => account.role === 'staff');
  },

  // Departments
  getDepartments() {
    return request('/departments');
  },

  createDepartment(data) {
    return request('/departments', {
      method: 'POST',
      body: data,
    });
  },

  updateDepartment(id, data) {
    return request(`/departments/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: data,
    });
  },

  // Service Requests
  getRequests(user) {
    const endpoint = user?.role === 'student'
      ? `/requests/student/${user.id || 'me'}`
      : '/requests';
    return request(endpoint);
  },

  getRequestById(id) {
    return request(`/requests/${encodeURIComponent(id)}`);
  },

  createRequest(data) {
    const body = new FormData();
    Object.entries(data).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        body.append(key === 'file' ? 'attachment' : key, value);
      }
    });
    return request('/requests', {
      method: 'POST',
      body,
      isFormData: true,
    });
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

  updateRequest(id, payload) {
    return request(`/requests/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: payload,
    });
  },

  // UniHelp
  getPosts() {
    return request('/posts');
  },

  createPost(data) {
    return request('/posts', {
      method: 'POST',
      body: data,
    });
  },

  votePost(id) {
    return request(`/posts/${encodeURIComponent(id)}/vote`, {
      method: 'PATCH',
    });
  },

  addAnswer(id, text) {
    return request(`/posts/${encodeURIComponent(id)}/answers`, {
      method: 'POST',
      body: { text },
    });
  },

  voteAnswer(postId, answerId) {
    return request(`/posts/${encodeURIComponent(postId)}/answers/${encodeURIComponent(answerId)}/vote`, {
      method: 'PATCH',
    });
  },

  acceptAnswer(postId, answerId) {
    return request(`/posts/${encodeURIComponent(postId)}/answers/${encodeURIComponent(answerId)}/accept`, {
      method: 'PATCH',
    });
  },

  reportPost(id, reason) {
    return request(`/posts/${encodeURIComponent(id)}/report`, {
      method: 'POST',
      body: { reason },
    });
  },

  deletePost(id) {
    return request(`/posts/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  // Notifications
  getNotifications() {
    return request('/notifications');
  },

  markAllNotificationsRead() {
    return request('/notifications/read-all', {
      method: 'PATCH',
    });
  },

  markNotificationRead(id) {
    return request(`/notifications/${encodeURIComponent(id)}/read`, {
      method: 'PATCH',
    });
  },

  deleteNotification(id) {
    return request(`/notifications/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  clearReadNotifications() {
    return request('/notifications', {
      method: 'DELETE',
    });
  },

  // Office Availability
  getAvailability() {
    return request('/availability');
  },

  createAvailabilityOffice(data) {
    return request('/availability', {
      method: 'POST',
      body: data,
    });
  },

  updateAvailability(id, patch) {
    return request(`/availability/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: patch,
    });
  },

  toggleOfficeWatch(id) {
    return request(`/availability/${encodeURIComponent(id)}/watch`, {
      method: 'PATCH',
    });
  },

  // Appointments
  getAppointments(params = {}) {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== '' && v !== 'All')
    ).toString();
    return request(`/appointments${qs ? `?${qs}` : ''}`);
  },

  createAppointment(data) {
    return request('/appointments', {
      method: 'POST',
      body: data,
    });
  },

  updateAppointment(id, data) {
    return request(`/appointments/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: data,
    });
  },
};

export default api;
