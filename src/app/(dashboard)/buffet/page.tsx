import { createClient } from '@/lib/supabase/server'
import BuffetClient from './BuffetClient'
import { redirect } from 'next/navigation'

export default async function BuffetPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  const { data: userData } = await supabase.from('profiles').select('hotel_id').eq('id', user.id).single()
  const hotelId = userData?.hotel_id

  // Parallelize independent queries
  const [
    { data: trays },
    { data: rawMaterials },
    { data: inventoryBatches }
  ] = await Promise.all([
    supabase.from('buffet_trays').select('*, menu_items(name, category)').eq('hotel_id', hotelId).order('updated_at', { ascending: false }),
    supabase.from('raw_materials').select('*').order('name'),
    supabase.from('inventory_batches').select('raw_material_id, current_qty, arrival_at').or(hotelId ? `hotel_id.is.null,hotel_id.eq.${hotelId}` : 'hotel_id.is.null').gt('current_qty', 0)
  ])

  const materialsWithStock = rawMaterials?.map(rm => {
    const batches = inventoryBatches?.filter(b => b.raw_material_id === rm.id) || []
    const totalQty = batches.reduce((sum, b) => sum + (Number(b.current_qty) || 0), 0)
    // Find latest arrival
    const latestBatch = [...batches].sort((a, b) => new Date(b.arrival_at).getTime() - new Date(a.arrival_at).getTime())[0]
    return { ...rm, total_qty: totalQty, last_updated: latestBatch?.arrival_at || null }
  }) || []

  return <BuffetClient initialTrays={trays || []} initialRawMaterials={materialsWithStock} hotelId={userData?.hotel_id} />
}
