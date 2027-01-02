/* ============================================================
   ÍNDICE — Configuração Pública do Supabase (compatível com GitHub Pages & Android APK)
   Espelha VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY do .env (chave pública + RLS).
   ============================================================ */
window.LibApp = window.LibApp || {};

window.LibApp.SupabaseConfig = {
  url: 'https://yjofvtnesngcjnexyjzp.supabase.co',
  anonKey: 'sb_publishable_ZE8xdLRbebgZsDjS54MyyQ_x2g_KzFF',
  tables: {
    books: 'books',
    authors: 'authors',
    loans: 'loans',
    goals: 'annual_goals',
    challenges: 'literary_challenges',
    bingo: 'bingo_boards',
    extras: 'library_extras',
    syncTokens: 'sync_tokens',
    readingSessions: 'reading_sessions',
    customShelves: 'custom_shelves'
  },
  estanteWebhookUrl: 'https://yjofvtnesngcjnexyjzp.supabase.co/functions/v1/sync-estante'
};
