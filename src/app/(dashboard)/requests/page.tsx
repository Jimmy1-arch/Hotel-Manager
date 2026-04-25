import { Suspense } from 'react'
import { createClient } from '@/lib/supabase/server'
import RequestsClient from './RequestsClient'
import { redirect } from 'next/navigation'

export default async function RequestsPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: userData } = await supabase
    .from('profiles')
    .select('hotel_id, role')
    .eq('id', user.id)
    .single()
  const hotelId = userData?.hotel_id

  // Parallelize all independent queries
  const [
    { data: incoming },
    { data: outgoing },
    { data: myExcessTrays },
    { data: otherExcessTrays },
    { data: menuItems }
  ] = await Promise.all([
    supabase.from('transfer_requests').select('*, hotels!requesting_hotel_id(name), menu_items:item_id(name, id, category)').neq('requesting_hotel_id', hotelId).eq('status', 'OPEN').order('timestamp', { ascending: false }),
    supabase.from('transfer_requests').select('*, menu_items:item_id(name, id, category), accepted_by_hotel:hotels!accepted_by_hotel_id(name)').eq('requesting_hotel_id', hotelId).order('timestamp', { ascending: false }),
    supabase.from('buffet_trays').select('id, current_quantity, threshold_low, threshold_critical, menu_items(id, name, category)').eq('hotel_id', hotelId).order('current_quantity', { ascending: false }),
    supabase.from('buffet_trays').select('id, current_quantity, threshold_low, hotel_id, hotels(name), menu_items(id, name, category)').neq('hotel_id', hotelId).order('current_quantity', { ascending: false }),
    supabase.from('menu_items').select('id, name, category').order('name')
  ])

  return (
    <div className="p-8 pt-16 max-w-[1600px] mx-auto flex flex-col gap-6">
      <div className="mb-2">
        <Suspense fallback={<div className="h-[600px] w-full animate-pulse bg-zinc-50 rounded-[2rem]" />}>
          <RequestsClient
            initialIncoming={incoming || []}
            initialOutgoing={outgoing || []}
            initialMyOverstock={myExcessTrays || []}
            initialOtherOverstock={otherExcessTrays || []}
            menuItems={menuItems || []}
            hotelId={hotelId}
            userId={user.id}
          />
        </Suspense>
      </div>
    </div>
  )
}
