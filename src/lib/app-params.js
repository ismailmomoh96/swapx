// src/lib/app-params.js
// OLD FILE: used to read Base44 app_id / token from URL, localStorage, env.
// NEW: No longer used. Supabase uses VITE_SUPABASE_URL + VITE_SUPABASE_ANON_KEY.
// Kept as an empty shell so any old "import { appParams }" doesn't crash.

export const appParams = {
  appId: null,
  token: null,
  fromUrl: typeof window !== 'undefined' ? window.location.href : '',
  functionsVersion: null,
  appBaseUrl: typeof window !== 'undefined' ? window.location.origin : '',
};
