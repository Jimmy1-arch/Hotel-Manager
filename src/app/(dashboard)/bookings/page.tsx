import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import BookingsClient from './BookingsClient'

export default async function BookingsPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: userData } = await supabase
    .from('profiles')
    .select('hotel_id, role')
    .eq('id', user.id)
    .single()
  
  const hotelId = userData?.hotel_id || null

  // Fetch real tables from the database
  const { data: tables } = await supabase
    .from('tables')
    .select('*')
    .eq('hotel_id', hotelId)
    .order('table_number')
    .order('id')

  const { data: bookings } = await supabase
    .from('bookings')
    .select('*, tables(table_number)')
    .eq('hotel_id', hotelId)
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })

  return (
    <div className="p-8 pt-16 max-w-[1600px] mx-auto">
      <BookingsClient 
        hotelId={hotelId} 
        userId={user.id} 
        initialTables={tables || []}
        initialBookings={bookings || []}
      />
    </div>
  )
}
