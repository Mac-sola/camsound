import axios, { type AxiosRequestConfig } from 'axios';

const baseUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000';
const api = axios.create({
  baseURL: baseUrl,
  timeout: 30000, // 30 second timeout
  withCredentials: true,
});

// Add a request interceptor to inject the token and CSRF header
api.interceptors.request.use(
  (config) => {
    const token = sessionStorage.getItem('token') || localStorage.getItem('token');
    const csrfToken = sessionStorage.getItem('csrfToken') || localStorage.getItem('csrfToken');
    if (token) {
      config.headers = config.headers || {};
      config.headers['Authorization'] = `Bearer ${token}`;
    }
    if (csrfToken && config.method && ['post', 'put', 'patch', 'delete'].includes(config.method)) {
      config.headers = config.headers || {};
      config.headers['X-CSRF-Token'] = csrfToken;
    }

    return config;
  },
  (error) => Promise.reject(error)
);

// Add a response interceptor to handle auth errors and network issues
let isRedirecting = false;

// Public routes where a 401 should NOT redirect to login
const PUBLIC_PATHS = ['/', '/browse', '/login', '/signup', '/artists', '/songs', '/terms', '/privacy', '/cookies'];
const isPublicPage = () => PUBLIC_PATHS.some(p => window.location.pathname === p || window.location.pathname.startsWith(p + '/'));

api.interceptors.response.use(
  (response) => {
    // Reset the redirect flag on any successful response
    isRedirecting = false;
    return response;
  },
  (error) => {
    // Handle 401 - token invalid or expired
    if (error.response?.status === 401) {
      sessionStorage.removeItem('token');
      sessionStorage.removeItem('user');
      sessionStorage.removeItem('csrfToken');
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      localStorage.removeItem('csrfToken');
      window.dispatchEvent(new CustomEvent('camsound:unauthorized'));
      // Don't redirect if already on login page, already redirecting, or on a public page
      if (window.location.pathname !== '/login' && !isRedirecting && !isPublicPage()) {
        isRedirecting = true;
        window.location.href = '/login';
      }
    }
    
    // Handle network errors gracefully
    if (!error.response) {
      if (error.code === 'ECONNABORTED') {
        error.message = 'Request timeout - server not responding. Please try again.';
      } else if (!window.navigator.onLine) {
        error.message = 'No internet connection';
      } else {
        error.message = 'Network error - unable to reach server';
      }
    }
    
    return Promise.reject(error);
  }
);

export default api;

// --- Public site settings ---
export const siteService = {
  getPublicSettings: () => api.get('/api/settings/public'),
};

// --- Auth ---
export const authService = {
  login: (credentials: any) => api.post('/api/auth/login', credentials),
  signup: (userData: any) => api.post('/api/auth/signup', userData),
  logout: () => api.post('/api/auth/logout'),
  getSession: () => api.get('/api/auth/session'),
  getProfile: () => api.get('/api/auth/me'),
  updateProfile: (data: any) => api.put('/api/auth/me', data),
  changePassword: (data: any) => api.put('/api/auth/change-password', data),
  uploadAvatar: (formData: FormData) => api.post('/api/upload/avatar', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  }),
};

// --- Songs ---
export const songsService = {
  getSongs: (params?: any) => api.get('/api/songs', { params }),
  getSong: (id: string) => api.get(`/api/songs/${id}`),
  createSong: (data: FormData, config?: AxiosRequestConfig) => api.post('/api/upload/song', data, config),
  updateSong: (id: string, data: any) => api.put(`/api/songs/${id}`, data),
  deleteSong: (id: string) => api.delete(`/api/songs/${id}`),
  trackPlay: (id: string) => api.post(`/api/songs/${id}/play`),
};

// --- Favorites ---
export const favoritesService = {
  getFavorites: () => api.get('/api/favorites'),
  likeSong: (songId: string) => api.post(`/api/favorites/${songId}`),
  unlikeSong: (songId: string) => api.delete(`/api/favorites/${songId}`),
};

// --- Follows ---
export const followsService = {
  getFollowing: () => api.get('/api/follows'),
  followArtist: (artistId: string) => api.post(`/api/follows/${artistId}`),
  unfollowArtist: (artistId: string) => api.delete(`/api/follows/${artistId}`),
};

// --- History ---
export const historyService = {
  getHistory: (params?: any) => api.get('/api/history', { params }),
  addHistory: (data: any) => api.post('/api/history', data),
  clearHistory: () => api.delete('/api/history'),
};

// --- Playlists ---
export const playlistsService = {
  getPlaylists: () => api.get('/api/playlists'),
  getPlaylist: (id: string) => api.get(`/api/playlists/${id}`),
  createPlaylist: (data: any) => api.post('/api/playlists', data),
  updatePlaylist: (id: string, data: any) => api.put(`/api/playlists/${id}`, data),
  deletePlaylist: (id: string) => api.delete(`/api/playlists/${id}`),
  addSong: (id: string, songId: string) => api.post(`/api/playlists/${id}/songs`, { songId }),
  removeSong: (id: string, songId: string) => api.delete(`/api/playlists/${id}/songs/${songId}`),
};

// --- Artists ---
export const artistsService = {
  getArtists: (params?: any) => api.get('/api/artists', { params }),
  getArtistMe: () => api.get('/api/artists/me'),
  getArtist: (id: string) => api.get(`/api/artists/${id}`),
  getArtistStats: (id: string) => api.get(`/api/artists/${id}/stats`),
  updateArtist: (id: string, data: any) => api.put(`/api/artists/${id}`, data),
};

// --- Notifications ---
export const notificationsService = {
  getNotifications: () => api.get('/api/notifications'),
  markAllRead: () => api.put('/api/notifications/read-all'),
  markRead: (id: string) => api.put(`/api/notifications/${id}/read`),
  deleteNotification: (id: string) => api.delete(`/api/notifications/${id}`),
};

// --- Stats ---
export const statsService = {
  getGlobalStats: () => api.get('/api/stats/global'),
  getArtistStats: (days = 30) => api.get('/api/stats/artist', { params: { days } }),
  getFanStats: () => api.get('/api/stats/fan-totals'),
};

// --- Admin ---
export const adminService = {
  getUsers: (params?: any) => api.get('/api/admin/users', { params }),
  createUser: (data: any) => api.post('/api/admin/users', data),
  updateUserStatus: (id: string, status: string) => api.put(`/api/admin/users/${id}/status`, { status }),
  updateUserRole: (id: string, type: string) => api.put(`/api/admin/users/${id}/role`, { type }),
  resetPassword: (id: string, newPassword: string) => api.put(`/api/admin/users/${id}/reset-password`, { newPassword }),
  deleteUser: (id: string) => api.delete(`/api/admin/users/${id}`),
  getSongs: (params?: any) => api.get('/api/admin/songs', { params }),
  updateSong: (id: string, data: any) => api.put(`/api/admin/songs/${id}`, data),
  deleteSongAdmin: (id: string) => api.delete(`/api/admin/songs/${id}`),
  moderateSong: (id: string, data: any) => api.put(`/api/admin/songs/${id}/moderate`, data),
  getReports: () => api.get('/api/admin/reports'),
  updateReport: (id: string, status: string) => api.put(`/api/admin/reports/${id}`, { status }),
  getSettings: () => api.get('/api/admin/settings'),
  updateSettings: (data: any) => api.put('/api/admin/settings', data),
};

// --- Platform Public Settings ---
export const platformService = {
  getSettings: () => api.get('/api/settings'),
};

// --- Categories ---
export const categoriesService = {
  getCategories: () => api.get('/api/categories'),
  getCategory: (id: string) => api.get(`/api/categories/${id}`),
  createCategory: (data: any) => api.post('/api/categories', data),
  updateCategory: (id: string, data: any) => api.put(`/api/categories/${id}`, data),
  deleteCategory: (id: string) => api.delete(`/api/categories/${id}`),
};

// --- Featured Content ---
export const featuredService = {
  getFeatured: () => api.get('/api/featured'),
  createFeatured: (data: any) => api.post('/api/featured', data),
  updateFeatured: (id: string, data: any) => api.put(`/api/featured/${id}`, data),
  deleteFeatured: (id: string) => api.delete(`/api/featured/${id}`),
};

// --- Ad Revenue ---
export const adRevenueService = {
  getAdRevenue: () => api.get('/api/ad-revenue'),
  createAdRevenue: (data: any) => api.post('/api/ad-revenue', data),
  updateAdRevenue: (id: string, data: any) => api.put(`/api/ad-revenue/${id}`, data),
  deleteAdRevenue: (id: string) => api.delete(`/api/ad-revenue/${id}`),
};

// --- Notification Settings ---
export const notificationSettingsService = {
  getSettings: () => api.get('/api/notification-settings'),
  updateSettings: (data: any) => api.put('/api/notification-settings', data),
};

// --- Admin Logs ---
export const adminLogsService = {
  getLogs: () => api.get('/api/admin-logs'),
  createLog: (data: any) => api.post('/api/admin-logs', data),
};

// --- Reports ---
export const reportsService = {
  getMyReports: () => api.get('/api/reports'),
  submitReport: (data: any) => api.post('/api/reports', data),
};

// --- Subscriptions ---
export const subscriptionsService = {
  getPlans: () => api.get('/api/subscriptions/plans'),
  getSubscriptions: () => api.get('/api/subscriptions'),
  getSubscription: (id: string) => api.get(`/api/subscriptions/${id}`),
  createSubscription: (data: any) => api.post('/api/subscriptions', data),
  // Active subscription & premium status
  getMyActive: () => api.get('/api/subscriptions/my-active'),
  cancelSubscription: (reason?: string) => api.post('/api/subscriptions/cancel', { reason }),
  getMyPayments: () => api.get('/api/subscriptions/my-payments'),
  // Admin
  getRevenueStats: () => api.get('/api/subscriptions/revenue-stats'),
  // Admin Plans CRUD
  createPlan: (data: any) => api.post('/api/subscriptions/plans', data),
  updatePlan: (id: string, data: any) => api.put(`/api/subscriptions/plans/${id}`, data),
  deletePlan: (id: string) => api.delete(`/api/subscriptions/plans/${id}`),
};

// --- Payments ---
export const paymentsService = {
  getPayments: () => api.get('/api/payments'),
  createPayment: (data: any) => api.post('/api/payments', data),
  updatePaymentStatus: (id: string, data: any) => api.put(`/api/payments/${id}/status`, data),
};

// --- Withdrawals ---
export const withdrawalsService = {
  getWithdrawals: () => api.get('/api/withdrawals'),
  requestWithdrawal: (data: any) => api.post('/api/withdrawals', data),
  updateWithdrawal: (id: string, data: any) => api.put(`/api/withdrawals/${id}`, data),
};

// --- Comments & Community ---
export const commentsService = {
  getSongComments: (songId: string) => api.get(`/api/songs/${songId}/comments`),
  postComment: (songId: string, content: string, parentId?: string) => api.post(`/api/songs/${songId}/comments`, { content, parentId }),
  deleteComment: (songId: string, commentId: string) => api.delete(`/api/songs/${songId}/comments/${commentId}`),
  pinComment: (songId: string, commentId: string, pin: boolean) => api.put(`/api/songs/${songId}/comments/${commentId}/pin`, { pin }),
  likeComment: (songId: string, commentId: string) => api.post(`/api/songs/${songId}/comments/${commentId}/like`),
  getRecentActivity: (artistId?: string) => api.get('/api/community/comments', { params: artistId ? { artistId } : undefined }),
  getTrendingTopics: () => api.get('/api/comments/trending'),
};

// --- MoMo Mobile Money ---
export const momoService = {
  initiate: (data: { amount: number; phone?: string; planName?: string; reason?: string; currency?: string }) =>
    api.post('/api/momo/initiate', data),
  verify: (data: { transactionId: string; planName?: string; amount?: number }) =>
    api.post('/api/momo/verify', data),
  disburse: (data: { amount: number; phone: string; withdrawalId?: string }) =>
    api.post('/api/momo/disburse', data),
  simulateWebhook: (data: { transactionId: string }) =>
    api.post('/api/momo/webhook', data),
};

// --- Artist extended ---
export const artistsExtendedService = {
  requestVerification: () => api.post('/api/artists/me/verify'),
  getMySongs: () => api.get('/api/songs', { params: { artistId: 'me', limit: 100 } }),
};


