// src/api/base44Client.js
// Same name "base44" so old pages still work,
// but now it talks to Supabase instead of Base44.
import { supabase } from '@/lib/supabase';

// Base44 name -> Supabase table name (the 9 tables we made in Step 2)
const TABLE_MAP = {
  SwapOrder: 'SwapOrder',
  InternalOrder: 'InternalOrder',
  QuidaxOrder: 'QuidaxOrder',
  QuidaxRampOrder: 'QuidaxRampOrder',
  TransfiOrder: 'TransfiOrder',
  WaitlistEntry: 'WaitlistEntry',
  ErrorLog: 'ErrorLog',
  User: 'User',
  KycVerification: 'KycVerification',
};

function makeEntity(tableName) {
  return {
    // base44.entities.X.list('-created_date', 50)
    async list(sort = '-created_date', limit = 100) {
      let query = supabase.from(tableName).select('*');
      if (sort) {
        const desc = sort.startsWith('-');
        const col = desc ? sort.slice(1) : sort;
        query = query.order(col, { ascending: !desc });
      }
      if (limit) query = query.limit(limit);
      const { data, error } = await query;
      if (error) throw error;
      return data || [];
    },

    // base44.entities.X.filter({ status: 'pending' })
    async filter(filters = {}, sort = '-created_date', limit = 100) {
      let query = supabase.from(tableName).select('*');
      for (const [key, value] of Object.entries(filters)) {
        if (value && typeof value === 'object' && '$in' in value) {
          query = query.in(key, value.$in);
        } else {
          query = query.eq(key, value);
        }
      }
      if (sort) {
        const desc = sort.startsWith('-');
        const col = desc ? sort.slice(1) : sort;
        query = query.order(col, { ascending: !desc });
      }
      if (limit) query = query.limit(limit);
      const { data, error } = await query;
      if (error) throw error;
      return data || [];
    },

    // base44.entities.X.get('id123')
    async get(id) {
      const { data, error } = await supabase
        .from(tableName)
        .select('*')
        .eq('id', id)
        .single();
      if (error) throw error;
      return data;
    },

    // base44.entities.X.create({ ... })
    async create(payload) {
      const { data, error } = await supabase
        .from(tableName)
        .insert(payload)
        .select()
        .single();
      if (error) throw error;
      return data;
    },

    // base44.entities.X.update('id123', { ... })
    async update(id, payload) {
      const { data, error } = await supabase
        .from(tableName)
        .update(payload)
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return data;
    },

    // base44.entities.X.delete('id123')
    async delete(id) {
      const { error } = await supabase.from(tableName).delete().eq('id', id);
      if (error) throw error;
      return { success: true };
    },
  };
}

const entities = {};
for (const name of Object.keys(TABLE_MAP)) {
  entities[name] = makeEntity(TABLE_MAP[name]);
}

export const base44 = {
  entities,

  // Auth - now uses Supabase Auth
  auth: {
    async me() {
      const { data } = await supabase.auth.getUser();
      if (!data?.user) return null;
      return {
        id: data.user.id,
        email: data.user.email,
        ...data.user.user_metadata,
      };
    },
    async signOut() {
      await supabase.auth.signOut();
    },
  },

  // Backend functions - now calls Netlify Functions (we move these in Step 5)
  functions: {
    async invoke(name, payload = {}) {
      const res = await fetch(`/.netlify/functions/${name}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error(`Function ${name} failed: ${res.status}`);
      return await res.json();
    },
  },
};
