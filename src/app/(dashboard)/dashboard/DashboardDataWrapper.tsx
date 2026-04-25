import { createClient } from '@/lib/supabase/server'
import { getCachedProfile } from '@/services/profiles'
import DashboardClient from './DashboardClient'

interface DashboardDataWrapperProps {
  userId: string
}

export default async function DashboardDataWrapper({ userId }: DashboardDataWrapperProps) {
  const supabase = await createClient()
  
  // Start non-dependent fetches
  const menuItemsPromise = supabase.from('menu_items').select('*')
  const rawMaterialsPromise = supabase.from('raw_materials').select('id, name, unit')
  const recipesPromise = supabase.from('recipes').select('*, raw_materials(name, unit)')

  // Fetch profile (highly cached now)
  const userData = await getCachedProfile(userId)
  const hotelId = userData?.hotel_id || ''
  
  // Dependent fetches
  const inventoryFilter = hotelId 
    ? `hotel_id.is.null,hotel_id.eq.${hotelId}` 
    : 'hotel_id.is.null'

  const [
    { data: menuItems },
    { data: rawMaterials },
    { data: recipes },
    { data: buffetTrays },
    { data: inventoryBatches }
  ] = await Promise.all([
    menuItemsPromise,
    rawMaterialsPromise,
    recipesPromise,
    supabase.from('buffet_trays')
      .select('id, current_quantity, menu_items(id, name, category)')
      .eq('hotel_id', hotelId)
      .order('current_quantity', { ascending: false }),
    supabase.from('inventory_batches')
      .select('raw_material_id, current_qty, arrival_at')
      .or(inventoryFilter)
      .gt('current_qty', 0)
  ])

  // Post-processing
  const materialsWithStock = rawMaterials?.map(rm => {
    const batches = inventoryBatches?.filter(b => b.raw_material_id === rm.id) || []
    const totalQty = batches.reduce((sum, b) => sum + (Number(b.current_qty) || 0), 0)
    const latestBatch = [...batches].sort((a, b) => new Date(b.arrival_at).getTime() - new Date(a.arrival_at).getTime())[0]
    return { ...rm, total_qty: totalQty, last_updated: latestBatch?.arrival_at || null }
  }) || []

  const hotelsData = (userData as any)?.hotels
  const hotelName = Array.isArray(hotelsData) 
    ? (hotelsData[0] as any)?.name 
    : (hotelsData as any)?.name || 'Independent Hotel'

  const displayRole = userData?.role === 'hm' ? 'Manager' : (userData?.role || 'Manager')
  const capitalizedRole = displayRole.charAt(0).toUpperCase() + displayRole.slice(1).toLowerCase()

  return (
    <DashboardClient 
      initialMenuItems={menuItems || []} 
      initialRawMaterials={materialsWithStock}
      initialRecipes={(recipes as any) || []}
      initialBuffetTrays={buffetTrays || []}
      managerName={userData?.full_name || 'Local Manager'}
      managerEmail={userData?.email || ''}
      avatarUrl={userData?.avatar_url || ''}
      role={capitalizedRole}
      hotelId={hotelId}
      hotelName={hotelName}
      userId={userId}
    />
  )
}
