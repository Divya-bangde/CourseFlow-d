import { createApi } from './api.js';
import { d1Storage } from './storage.js';

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === '/healthz' || pathname.startsWith('/api/')) {
      return createApi(d1Storage(env.DB), env)(request, request.headers.get('CF-Connecting-IP'));
    }
    return env.ASSETS.fetch(request);
  }
};
