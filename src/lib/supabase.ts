import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '../types/supabase'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseKey = import.meta.env.VITE_SUPABASE_KEY

export const hasSupabaseEnv = Boolean(supabaseUrl && supabaseKey)

const missingSupabaseEnvMessage =
  'Missing VITE_SUPABASE_URL or VITE_SUPABASE_KEY. Configure both environment variables before using Supabase features.'

function createMissingSupabaseClient(): SupabaseClient<Database> {
  return new Proxy(
    {},
    {
      get() {
        throw new Error(missingSupabaseEnvMessage)
      },
    },
  ) as SupabaseClient<Database>
}

export const supabase = hasSupabaseEnv
  ? createClient<Database>(supabaseUrl, supabaseKey)
  : createMissingSupabaseClient()

export { missingSupabaseEnvMessage }
