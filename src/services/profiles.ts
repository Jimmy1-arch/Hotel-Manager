import { cache } from 'react'
import { createClient } from '@/lib/supabase/server'

/**
 * Cached profile fetcher to prevent redundant database calls 
 * within the same request lifecycle (e.g., between Layout and Page).
 */
export const getCachedProfile = cache(async (userId: string) => {
  const supabase = await createClient()
  
  const { data, error } = await supabase
    .from('profiles')
    .select('hotel_id, full_name, role, email, avatar_url, hotels(name)')
    .eq('id', userId)
    .single()
    
  if (error) {
    console.error('Error fetching cached profile:', error)
    return null
  }
  
  return data
})
