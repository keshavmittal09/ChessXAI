import axios from 'axios';
import { useAuth } from '@/store/auth';

export const API_URL = (import.meta.env.VITE_API_URL ?? 'http://localhost:5000').replace(/\/$/, '');

export const http = axios.create({ baseURL: `${API_URL}/api/v1`, timeout: 20000 });

http.interceptors.request.use((config) => {
  const token = useAuth.getState().token;
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

http.interceptors.response.use(
  (res) => res,
  (err) => {
    const status = err.response?.status;
    const code = err.response?.data?.error?.code;
    if (status === 401 || code === 'BANNED') useAuth.getState().logout();
    return Promise.reject(err);
  },
);

/** Calls the API and unwraps { success, data }. Throws Error with .code/.status/.details. */
export async function api(method, url, body, config) {
  try {
    const res = await http.request({ method, url, data: body, ...config });
    return res.data.data;
  } catch (err) {
    const e = err.response?.data?.error;
    const out = new Error(e?.message ?? (err.code === 'ERR_NETWORK' ? 'Cannot reach the server' : err.message));
    out.code = e?.code;
    out.status = err.response?.status;
    out.details = e?.details;
    throw out;
  }
}

export const get = (url, config) => api('get', url, undefined, config);
export const post = (url, body) => api('post', url, body);
export const patch = (url, body) => api('patch', url, body);
