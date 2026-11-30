// src/lib/supabase.js
// ONE central connection to Supabase.
// Every other file imports { supabase } from here.
// The URL + key come from Netlify environment variables, NOT from this file.

import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn(
    'Supabase is not configured yet. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in Netlify.'
  );
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
