/** Everything the site stores or reads, all in Supabase. Visitors can only add rows; reading
 * needs a signed-in account listed in the `admins` table (enforced by row-level security). */
import type { SupabaseClient } from '@supabase/supabase-js'
import { config } from '../config'
import { SURVEY_VERSION, type Answers } from './survey'

export type Result = { ok: true } | { ok: false; error: 'offline' | 'duplicate' | 'not_configured' }
export interface StoredResponse {
  created_at: string
  answers: Answers
}

let client: Promise<SupabaseClient> | null = null

/** The Supabase library is loaded on first use, so pages that never store anything don't download it. */
async function db(): Promise<SupabaseClient | null> {
  const { supabaseUrl, supabaseAnonKey } = config
  if (!supabaseUrl || !supabaseAnonKey) return null
  client ??= import('@supabase/supabase-js').then(m => m.createClient(supabaseUrl, supabaseAnonKey))
  try {
    return await client
  } catch (e) {
    client = null // a failed chunk load (offline) can be retried
    throw e
  }
}

async function insertRow(table: string, row: Record<string, unknown>): Promise<Result> {
  try {
    const c = await db()
    if (!c) return { ok: false, error: 'not_configured' }
    const { error } = await c.from(table).insert(row)
    if (!error) return { ok: true }
    return { ok: false, error: error.code === '23505' ? 'duplicate' : 'offline' }
  } catch {
    return { ok: false, error: 'offline' }
  }
}

export function submitResponse(answers: Answers): Promise<Result> {
  return insertRow('market_responses', { answers, version: SURVEY_VERSION })
}

export function joinWaitlist(email: string, consent: true): Promise<Result> {
  return insertRow('waitlist', { email: email.trim().toLowerCase(), consent })
}

/** Email the owner a one-time sign-in link back to the results page. */
export async function sendSignInLink(email: string): Promise<Result> {
  try {
    const c = await db()
    if (!c) return { ok: false, error: 'not_configured' }
    const { error } = await c.auth.signInWithOtp({
      email: email.trim(),
      // Only existing accounts (the admins') get a link: strangers can't create accounts or use
      // this form to make Supabase email any address they like.
      options: { emailRedirectTo: `${window.location.origin}/results`, shouldCreateUser: false },
    })
    return error ? { ok: false, error: 'offline' } : { ok: true }
  } catch {
    return { ok: false, error: 'offline' }
  }
}

export async function getSession(): Promise<{ email: string; userId: string } | null> {
  const c = await db()
  if (!c) return null
  const { data } = await c.auth.getSession()
  const user = data.session?.user
  return user ? { email: user.email ?? '', userId: user.id } : null
}

export async function signOut(): Promise<void> {
  await (await db())?.auth.signOut()
}

export async function isAdmin(): Promise<boolean> {
  const c = await db()
  const session = await getSession()
  if (!c || !session) return false
  const { data } = await c.from('admins').select('user_id').eq('user_id', session.userId).maybeSingle()
  return Boolean(data)
}

export async function fetchResponses(): Promise<StoredResponse[]> {
  const c = await db()
  if (!c) return []
  const { data, error } = await c.from('market_responses').select('created_at, answers').order('created_at')
  if (error) throw new Error(error.message)
  return (data ?? []) as StoredResponse[]
}

export async function waitlistCount(): Promise<number> {
  const c = await db()
  if (!c) return 0
  const { count, error } = await c.from('waitlist').select('id', { count: 'exact', head: true })
  if (error) throw new Error(error.message)
  return count ?? 0
}
