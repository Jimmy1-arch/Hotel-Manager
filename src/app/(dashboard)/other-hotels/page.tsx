import { createClient } from '@/lib/supabase/server'
// Component import
import OtherHotelsClient from './OtherHotelsClient'
import { redirect } from 'next/navigation'

export default async function OtherHotelsPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  // Fetch all hotels with their geo-location data
  const { data: hotelsList } = await supabase
    .from('hotels')
    .select('id, name, latitude, longitude, address, contact_number')
    .order('name')

  return (
    <div className="flex-1 h-full animate-in fade-in duration-700">
      <OtherHotelsClient initialHotels={hotelsList || []} />
    </div>
  )
}
