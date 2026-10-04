/** Public, build-time configuration. Only VITE_ variables are ever read in the browser. */
function read(name: 'VITE_SUPABASE_URL' | 'VITE_SUPABASE_ANON_KEY'): string {
  const value = import.meta.env[name] as string | undefined
  if (!value) {
    throw new Error(`Missing ${name}. Copy .env.example to .env.local and fill it in.`)
  }
  return value
}

export const env = {
  get supabaseUrl() {
    return read('VITE_SUPABASE_URL')
  },
  get supabaseAnonKey() {
    return read('VITE_SUPABASE_ANON_KEY')
  },
}
