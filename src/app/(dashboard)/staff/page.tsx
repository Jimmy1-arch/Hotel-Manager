import { createClient } from '@/lib/supabase/server'
import StaffClient from './StaffClient'
import { redirect } from 'next/navigation'

export default async function StaffPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  // Fetch current user's role and hotel information from 'profiles'
  const { data: userData } = await supabase
    .from('profiles')
    .select('hotel_id, role, hotels(name)')
    .eq('id', user.id)
    .single()

  const hotelId = userData?.hotel_id
  const role = userData?.role || 'hm'
  const isRM = role === 'rm'
  const hotelName = (userData?.hotels as any)?.name || (isRM ? 'All Hotels' : 'Your Hotel')

  // Unblock RM users even if they don't have a hotel_id
  if (!hotelId && !isRM) {
    return (
      <div className="flex flex-col items-center justify-center h-[60vh] text-zinc-500">
        <h2 className="text-2xl font-bold mb-2 text-zinc-800">No Hotel Assigned</h2>
        <p>Please contact your administrator to assign a hotel to your account.</p>
      </div>
    )
  }

  // Fetch Team (Managers/Users) from 'profiles' table
  let managersQuery = supabase.from('profiles').select('id, full_name, email, role, phone_number, hotel_id, avatar_url, hotels(name)')
  if (!isRM) managersQuery = managersQuery.eq('hotel_id', hotelId)
  const { data: managers } = await managersQuery

  // Fetch Operational Staff from 'staff' table
  let staffQuery = supabase.from('staff').select('id, full_name, email, role, hotel_id, avatar_url, phone_number, hotels(name)')
  if (!isRM) staffQuery = staffQuery.eq('hotel_id', hotelId)
  const { data: staff } = await staffQuery

  // Fetch Runners from 'runners' table
  let runnersQuery = supabase.from('runners').select('*, hotels:current_hotel_id(name)')
  if (!isRM) runnersQuery = runnersQuery.eq('current_hotel_id', hotelId)
  const { data: runners } = await runnersQuery

  // Fetch all hotels for RM's "Add Staff" modal
  const { data: hotelsList } = await supabase.from('hotels').select('id, name').order('name')

  return (
    <StaffClient 
      hotelName={hotelName}
      initialManagers={managers || []}
      initialStaff={staff || []}
      initialRunners={runners || []}
      hotelId={hotelId || ''}
      userId={user.id}
      isRM={isRM}
      hotels={hotelsList || []}
    />
  )
}
