// frontend/src/services/api.js
import axios from 'axios';

const configuredApiUrl = process.env.REACT_APP_API_URL;
const API_BASE_URL =
  process.env.NODE_ENV === 'production' && (!configuredApiUrl || configuredApiUrl.includes('localhost'))
    ? '/api'
    : (configuredApiUrl || 'http://localhost:5000/api');

axios.interceptors.request.use((config) => {
  const token = sessionStorage.getItem('auth_token') || localStorage.getItem('auth_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

const api = {
  // Auth
  signup: (data) => axios.post(`${API_BASE_URL}/auth/signup`, data),
  login: (data) => axios.post(`${API_BASE_URL}/auth/login`, data),
  me: () => axios.get(`${API_BASE_URL}/auth/me`),
  getUsers: () => axios.get(`${API_BASE_URL}/auth/users`),
  approveUser: (id, data) => axios.post(`${API_BASE_URL}/auth/users/${id}/approve`, data),
  rejectUser: (id) => axios.post(`${API_BASE_URL}/auth/users/${id}/reject`),
  updateUserRole: (id, data) => axios.put(`${API_BASE_URL}/auth/users/${id}/role`, data),

  // Dashboard
  getDashboardStats: () => axios.get(`${API_BASE_URL}/dashboard/stats`),
  getBagShortages: () => axios.get(`${API_BASE_URL}/dashboard/bag-shortages`),
  recalculateShortages: () => axios.post(`${API_BASE_URL}/dashboard/recalculate-shortages`),

  // Orders
  getOrders: (params) => axios.get(`${API_BASE_URL}/orders`, { params }),
  createOrder: (data) => axios.post(`${API_BASE_URL}/orders`, data),
  updateOrder: (id, data) => axios.put(`${API_BASE_URL}/orders/${id}`, data),
  updateOrderStatus: (id, status) => axios.put(`${API_BASE_URL}/orders/${id}/status`, { status }),
  deleteOrder: (id) => axios.delete(`${API_BASE_URL}/orders/${id}`),
  getProductSummary: () => axios.get(`${API_BASE_URL}/orders/product-summary`),
  getLowStockWarnings: () => axios.get(`${API_BASE_URL}/orders/low-stock`),

  // Parties
  getParties: () => axios.get(`${API_BASE_URL}/parties`),
  createParty: (data) => axios.post(`${API_BASE_URL}/parties`, data),
  updateParty: (id, data) => axios.put(`${API_BASE_URL}/parties/${id}`, data),
  deleteParty: (id) => axios.delete(`${API_BASE_URL}/parties/${id}`),

  // Products
  getProducts: () => axios.get(`${API_BASE_URL}/products`),
  getActiveProducts: () => axios.get(`${API_BASE_URL}/products/active`),
  createProduct: (data) => axios.post(`${API_BASE_URL}/products`, data),
  updateProduct: (id, data) => axios.put(`${API_BASE_URL}/products/${id}`, data),
  deleteProduct: (id) => axios.delete(`${API_BASE_URL}/products/${id}`),
  updateProductSort: (data) => axios.put(`${API_BASE_URL}/products/sort/update`, data),

  // Factory Stock
  createStock: (data) => axios.post(`${API_BASE_URL}/stock`, data),
  getFactoryStock: (factory) => axios.get(`${API_BASE_URL}/stock/factory/${factory}`),
  getFactoryStockDetails: (factory) => axios.get(`${API_BASE_URL}/stock/factory/${factory}/details`),
  updateStock: (id, data) => axios.put(`${API_BASE_URL}/stock/${id}`, data),
  adjustStock: (id, data) => axios.post(`${API_BASE_URL}/stock/adjust/${id}`, data),
  getAvailableProducts: (factory) => axios.get(`${API_BASE_URL}/stock/available-products/${factory}`),
  getProductHistory: (productId, factory) => 
    axios.get(`${API_BASE_URL}/stock/product/${productId}/history/${factory}`),

  // Bag Stock
  getBagStock: () => axios.get(`${API_BASE_URL}/bag-stock/all`),
  getBagCategories: () => axios.get(`${API_BASE_URL}/bag-stock/categories/with-items`),
  createBagCategory: (data) => axios.post(`${API_BASE_URL}/bag-stock/categories`, data),
  updateBagCategory: (id, data) => axios.put(`${API_BASE_URL}/bag-stock/categories/${id}`, data),
  deleteBagCategory: (id) => axios.delete(`${API_BASE_URL}/bag-stock/categories/${id}`),
  adjustBagStock: (id, data) => axios.post(`${API_BASE_URL}/bag-stock/adjust/${id}`, data),
  createBagStock: (data) => axios.post(`${API_BASE_URL}/bag-stock`, data),

  // Production
  getTodayProduction: (factory) => axios.get(`${API_BASE_URL}/production/today/${factory}`),
  getProductionSummary: (factory, date) => axios.get(`${API_BASE_URL}/production/summary/${factory}`, { params: { date } }),
  addProductionEntry: (factory, data) => axios.post(`${API_BASE_URL}/production/${factory}`, data),
  updateProductionEntry: (id, data) => axios.put(`${API_BASE_URL}/production/entry/${id}`, data),
  deleteProductionEntry: (id) => axios.delete(`${API_BASE_URL}/production/entry/${id}`),

  // Raw Materials
  getRawMaterials: (factory = 'R') => axios.get(`${API_BASE_URL}/raw-materials`, { params: { factory } }),
  createRawMaterial: (data) => axios.post(`${API_BASE_URL}/raw-materials`, data),
  createRawMaterialInward: (data) => axios.post(`${API_BASE_URL}/raw-materials/inward`, data),
  getRawMaterialInward: (factory = 'R') => axios.get(`${API_BASE_URL}/raw-materials/inward`, { params: { factory } }),
  updateRawMaterial: (id, data) => axios.put(`${API_BASE_URL}/raw-materials/${id}`, data),
  deleteRawMaterial: (id) => axios.delete(`${API_BASE_URL}/raw-materials/${id}`),
  adjustRawMaterial: (id, data) => axios.post(`${API_BASE_URL}/raw-materials/adjust/${id}`, data),
  getRawMaterialHistory: (id) => axios.get(`${API_BASE_URL}/raw-materials/history/${id}`),

  // Rate
  getRateDefaults: () => axios.get(`${API_BASE_URL}/rates/defaults`),

  // Wage
  getWage: (date) => axios.get(`${API_BASE_URL}/wage/${date}`),
  saveWage: (date, data) => axios.put(`${API_BASE_URL}/wage/${date}`, data),


  // Telegram
  processMessage: (message) => axios.post(`${API_BASE_URL}/telegram/process-message`, { message })
};

export default api;
