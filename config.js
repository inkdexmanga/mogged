/* MOGGED settings. Fill these in from Supabase → Project Settings → API (see README, step 3).
   The anon key is meant to be public; your data is protected by the database rules in schema.sql. */
window.MOGGED_CONFIG = {
  supabaseUrl: 'https://hqbscjxtiahhwaiclppj.supabase.co',      // e.g. 'https://abcdefghijkl.supabase.co'
  supabaseAnonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhxYnNjanh0aWFoaHdhaWNscHBqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTcwMzE2MzgsImV4cCI6MjExMjYwNzYzOH0.GlzvN1XLmDDM7V7lz_-Vsgn9eN2ovSDy79R51PVYQUk',  // the long "anon public" key
  aiEnabled: false      // set to false to hide AI features until you add an AI key
};
