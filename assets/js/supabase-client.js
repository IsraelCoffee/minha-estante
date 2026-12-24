(() => {
  "use strict";

  // A Publishable key é própria para uso no navegador.
  // Nunca coloque SUPABASE_SECRET_KEY ou service_role neste arquivo.
  const SUPABASE_URL = "https://fnxsbwogmhfsyiqqzeqc.supabase.co";
  const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_AGeUY_J-_ACZTtkXQPApWg_acdD6QrB";

  if (!window.supabase || typeof window.supabase.createClient !== "function") {
    console.error("Supabase JS não foi carregado. Verifique a conexão com a CDN.");
    return;
  }

  window.appSupabase = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY,
    {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true
      }
    }
  );
})();
