import { createClient } from '@supabase/supabase-js';

// Verified Project URL matching the anon JWT ref ("coqsdjdiiybmcjmopwtn").
// Uses VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY when set, falling back to the
// public anon credentials (never use or expose service_role in the frontend).
const DEFAULT_SUPABASE_URL = 'https://coqsdjdiiybmcjmopwtn.supabase.co';
const DEFAULT_SUPABASE_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImNvcXNkamRpaXlibWNqbW9wd3RuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTgzNjQwNzIsImV4cCI6MjExMzk0MDA3Mn0.5ZSuoomytPnaO1GR2RjoGtKg18GQe9Aj4LI8vHjAHA0';

export const supabaseUrl =
  (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() ||
  DEFAULT_SUPABASE_URL;

export const supabaseAnonKey =
  (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ||
  DEFAULT_SUPABASE_ANON_KEY;

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
  },
});
