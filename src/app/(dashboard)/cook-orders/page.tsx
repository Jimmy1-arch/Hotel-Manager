import { createClient } from '@/lib/supabase/server'
import CookOrdersClient from './CookOrdersClient'
import { redirect } from 'next/navigation'

export default async function CookOrdersPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: userData } = await supabase
    .from('profiles')
    .select('hotel_id')
    .eq('id', user.id)
    .single()

  const { data: orders } = await supabase
    .from('cook_orders')
    .select('*, menu_items(name)')
    .eq('hotel_id', userData?.hotel_id)
    .order('created_at', { ascending: false })

  return <CookOrdersClient initialOrders={orders || []} hotelId={userData?.hotel_id} />
}
