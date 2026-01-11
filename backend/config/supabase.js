const { createClient } = require('@supabase/supabase-js');

// Create and export the Supabase client (use env vars)
const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_ANON_KEY
);

module.exports = { supabase };