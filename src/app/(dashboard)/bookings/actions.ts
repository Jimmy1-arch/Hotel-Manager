'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'

export async function addBooking(formData: FormData) {
  const supabase = await createClient()

  const guest_name = formData.get('guest_name') as string
  const table_id = formData.get('table_id') as string
  const total_guests = parseInt(formData.get('total_guests') as string)
  const check_in = formData.get('check_in') as string
  const check_out = formData.get('check_out') as string
  const contact_number = formData.get('contact_number') as string
  const country = formData.get('country') as string
  const id_number = formData.get('id_number') as string

  // Get current hotel_id from user profile
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Unauthorized' }

  const { data: profile } = await supabase
    .from('profiles')
    .select('hotel_id')
    .eq('id', user.id)
    .single()

  if (!profile?.hotel_id) return { error: 'Hotel not found' }

  // Insert the booking
  const { error: bookingError } = await supabase
    .from('bookings')
    .insert({
      hotel_id: profile.hotel_id,
      guest_name,
      table_id,
      total_guests,
      check_in,
      check_out,
      contact_number,
      country,
      id_number,
      status: 'confirmed'
    })

  if (bookingError) {
    console.error('Booking error:', bookingError)
    return { error: 'Failed to create booking' }
  }

  // Update table status to 'reserved'
  if (table_id) {
    const { error: updateError } = await supabase
      .from('tables')
      .update({ status: 'reserved' })
      .eq('id', table_id)
    
    if (updateError) {
      console.error('Table update error:', updateError)
    }
  }

  revalidatePath('/bookings')
  return { success: true }
}

export async function deleteBookings(ids: string[]) {
  const supabase = await createClient()

  // 1. Get the tables associated with these bookings first to reset them
  const { data: bookings } = await supabase
    .from('bookings')
    .select('table_id')
    .in('id', ids)

  const tableIds = bookings?.map(b => b.table_id).filter(Boolean) as string[]

  // 2. Delete the bookings
  const { error } = await supabase
    .from('bookings')
    .delete()
    .in('id', ids)

  if (error) {
    console.error('Delete error:', error)
    return { error: 'Failed to delete bookings' }
  }

  // 3. Reset table statuses to 'available'
  if (tableIds && tableIds.length > 0) {
    const { error: resetError } = await supabase
      .from('tables')
      .update({ status: 'available' })
      .in('id', tableIds)
    
    if (resetError) {
      console.error('Reset error:', resetError)
    }
  }

  revalidatePath('/bookings')
  return { success: true }
}

export async function generateDefaultTables() {
  const supabase = await createClient()

  // Get current hotel_id from user profile
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Unauthorized' }

  const { data: profile } = await supabase
    .from('profiles')
    .select('hotel_id')
    .eq('id', user.id)
    .single()

  if (!profile?.hotel_id) return { error: 'Hotel not found' }

  // Check if tables already exist to avoid double seeding
  const { count } = await supabase
    .from('tables')
    .select('*', { count: 'exact', head: true })
    .eq('hotel_id', profile.hotel_id)

  if (count && count > 0) return { error: 'Tables already exist' }

  // Generate 20 default tables
  const defaultTables = Array.from({ length: 20 }, (_, i) => ({
    hotel_id: profile.hotel_id,
    table_number: i + 1,
    status: 'available'
  }))

  const { error } = await supabase
    .from('tables')
    .insert(defaultTables)

  if (error) {
    console.error('Seeding error:', error)
    return { error: 'Failed to generate tables' }
  }

  revalidatePath('/bookings')
  return { success: true }
}
