const read = (value: string | undefined): string | null => (value && value.trim() ? value.trim().replace(/\/+$/, '') : null)

export const config = {
  supabaseUrl: read(import.meta.env.VITE_SUPABASE_URL),
  supabaseAnonKey: read(import.meta.env.VITE_SUPABASE_ANON_KEY),
  /** The product site, for links back (brand, privacy policy). */
  mainUrl: read(import.meta.env.VITE_MAIN_URL),
}
