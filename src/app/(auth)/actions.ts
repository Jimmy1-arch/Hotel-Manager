'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'

/**
 * Helper to identify Next.js redirect errors so we can re-throw them 
 * and allow the internal redirect mechanism to work.
 */
function isRedirectError(err: any): boolean {
  return err && (err.digest?.startsWith('NEXT_REDIRECT') || err.message === 'NEXT_REDIRECT');
}

export async function login(prevState: any, formData: FormData) {
  try {
    const email = formData.get('email') as string
    const password = formData.get('password') as string
    
    console.log(`[Performance] Login Attempt started for ${email} at ${new Date().toISOString()}`)
    const startTime = performance.now()
    
    const supabase = await createClient()

    if (!email || !password) {
      return { error: 'Email and password are required' }
    }

    const { data: authData, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    })

    const endTime = performance.now()
    console.log(`[Performance] Supabase Auth took ${(endTime - startTime).toFixed(2)}ms`)

    if (error) {
      console.error('Supabase Auth error:', error)
      return { error: error.message || 'Authentication failed' }
    }
  } catch (err: any) {
    if (isRedirectError(err)) throw err
    console.error('Login action caught error:', err)
    return { error: 'An unexpected error occurred: ' + (err?.message || 'Unknown error') }
  }

  // revalidatePath('/', 'layout')
  redirect('/dashboard')
}

export async function signup(prevState: any, formData: FormData) {
  try {
    const supabase = await createClient()

    const email = formData.get('email') as string
    const password = formData.get('password') as string
    const name = formData.get('name') as string
    const hotel_id = formData.get('hotel_id') as string

    if (!email || !password || !name || !hotel_id) {
      return { error: 'All fields are required' }
    }

    const { data: authData, error: authError } = await supabase.auth.signUp({
      email,
      password,
    })

    if (authError) {
      return { error: authError.message }
    }

    if (authData.user) {
      const { error: insertError } = await supabase.from('profiles').insert({
        id: authData.user.id,
        full_name: name,
        email,
        role: 'hm',
        hotel_id,
      })

      if (insertError) {
        return { error: insertError.message }
      }
    }
  } catch (err: any) {
    if (isRedirectError(err)) throw err
    console.error('Signup action caught error:', err)
    return { error: 'An unexpected error occurred during signup: ' + (err?.message || 'Unknown error') }
  }

  // revalidatePath('/', 'layout')
  redirect('/dashboard')
}

export async function logout() {
  try {
    const supabase = await createClient()
    const { error } = await supabase.auth.signOut()
    if (error) {
      console.error('Logout error from Supabase:', error)
      // We continue to redirect anyway to clear local state if possible
    }
  } catch (err: any) {
    if (isRedirectError(err)) throw err
    console.error('Logout action caught unexpected error:', err)
  }
  
  revalidatePath('/', 'layout')
  redirect('/login')
}

