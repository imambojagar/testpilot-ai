// Public browser configuration only. Never add the Supabase service-role key here.
export const environment = {
  production: false,
  apiBaseUrl: 'http://localhost:3000/api',
  supabaseUrl: 'https://YOUR_PROJECT_REF.supabase.co',
  supabaseAnonKey: 'YOUR_SUPABASE_ANON_OR_PUBLISHABLE_KEY'
};
