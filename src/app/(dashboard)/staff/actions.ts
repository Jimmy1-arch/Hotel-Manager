'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'

async function getManagerContext() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Not authenticated')

  const { data } = await supabase
    .from('profiles')
    .select('hotel_id, role')
    .eq('id', user.id)
    .single()

  return { 
    supabase, 
    hotel_id: data?.hotel_id as string,
    role: data?.role as string,
    isRM: data?.role === 'rm'
  }
}

export async function addStaffMember(formData: FormData) {
  const name = formData.get('name') as string
  const email = formData.get('email') as string
  const role = formData.get('role') as string
  const phone_number = formData.get('phone_number') as string
  const avatar_url = formData.get('avatar_url') as string
  const hotel_id_to_assign = formData.get('hotel_id') as string

  if (!name || !role) {
    return { error: 'Name and role are required.' }
  }

  try {
    const { supabase, hotel_id, isRM } = await getManagerContext()
    
    // For RM, if hotel_id is provided in form, use it, else default to their own or null
    const targetHotelId = isRM ? (hotel_id_to_assign || null) : hotel_id

    const { error } = await supabase.from('staff').insert({ 
      hotel_id: targetHotelId, 
      full_name: name, 
      email: email || null, 
      role, 
      phone_number: phone_number || null,
      avatar_url: avatar_url || null
    })

    if (error) {
      console.error('Supabase Insert Error:', error)
      return { error: error.message }
    }

    revalidatePath('/staff')
    return { success: true }
  } catch (e: any) {
    console.error('Server Action Error:', e)
    return { error: e.message || 'An unexpected error occurred.' }
  }
}
