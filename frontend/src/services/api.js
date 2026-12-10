import axios from 'axios';

// Empty base URL in dev (Vite proxy); the Render URL in production.
export const API_URL = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

const api = axios.create({ baseURL: `${API_URL}/api`, timeout: 90000 });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('devtrack-token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// An expired/invalid token anywhere logs the user out cleanly.
api.interceptors.response.use(
  (res) => res,
  (error) => {
    const url = error.config?.url || '';
    if (error.response?.status === 401 && !url.includes('/auth/login') && !url.includes('/auth/register')) {
      localStorage.removeItem('devtrack-token');
      window.dispatchEvent(new Event('devtrack:logout'));
    }
    return Promise.reject(error);
  }
);

export const errMsg = (error) => {
  const d = error.response?.data;
  if (d?.details?.length) return `${d.message}: ${d.details.map((x) => x.message).join(', ')}`;
  return d?.message || (error.code === 'ECONNABORTED' ? 'Request timed out' : error.message) || 'Something went wrong';
};

const get = (url, params) => api.get(url, { params }).then((r) => r.data);

export const authApi = {
  register: (b) => api.post('/auth/register', b).then((r) => r.data),
  login: (b) => api.post('/auth/login', b).then((r) => r.data),
  me: () => get('/auth/me'),
  updateProfile: (b) => api.put('/auth/profile', b).then((r) => r.data),
};
export const usersApi = {
  list: () => get('/users'),
  setRole: (id, role) => api.patch(`/users/${id}/role`, { role }).then((r) => r.data),
};
export const projectsApi = {
  list: (p) => get('/projects', p),
  get: (id) => get(`/projects/${id}`),
  create: (b) => api.post('/projects', b).then((r) => r.data),
  update: (id, b) => api.put(`/projects/${id}`, b).then((r) => r.data),
  remove: (id) => api.delete(`/projects/${id}`).then((r) => r.data),
};
export const bugsApi = {
  list: (p) => get('/bugs', p),
  get: (id) => get(`/bugs/${id}`),
  create: (b) => api.post('/bugs', b).then((r) => r.data),
  update: (id, b) => api.put(`/bugs/${id}`, b).then((r) => r.data),
  remove: (id) => api.delete(`/bugs/${id}`).then((r) => r.data),
};
export const tasksApi = {
  list: (p) => get('/tasks', p),
  create: (b) => api.post('/tasks', b).then((r) => r.data),
  update: (id, b) => api.put(`/tasks/${id}`, b).then((r) => r.data),
  remove: (id) => api.delete(`/tasks/${id}`).then((r) => r.data),
};
export const commentsApi = {
  list: (targetType, target) => get('/comments', { targetType, target }),
  create: (b) => api.post('/comments', b).then((r) => r.data),
  remove: (id) => api.delete(`/comments/${id}`).then((r) => r.data),
};
export const notificationsApi = {
  list: (p) => get('/notifications', p),
  read: (id) => api.patch(`/notifications/${id}/read`).then((r) => r.data),
  readAll: () => api.patch('/notifications/read-all').then((r) => r.data),
};
export const dashboardApi = { get: () => get('/dashboard'), activities: (p) => get('/activities', p) };

export default api;
export const wakeBackend = () => fetch(`${API_URL}/api/health`).catch(() => {});
