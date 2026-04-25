import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'
import * as path from 'path'

dotenv.config({ path: path.resolve(__dirname, '../.env.local') })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
const supabase = createClient(supabaseUrl, supabaseKey)

async function test() {
  console.log('--- Starting Stock Deduction Test ---')

  // 1. Get a hotel, menu item, and its recipe
  const { data: recipe } = await supabase
    .from('recipes')
    .select('*, menu_items(name), raw_materials(name)')
    .limit(1)
    .single()

  if (!recipe) {
    console.error('No recipes found to test with.')
    return
  }

  const hotelId = '3b3bb1c2-dabf-450d-b922-21f6eff5d02f' // Using a known hotel ID from previous queries
  const menuItemId = recipe.menu_item_id
  const rmId = recipe.raw_material_id
  const qtyReq = recipe.qty_required_per_kg

  console.log(`Testing with Menu Item: ${recipe.menu_items.name}, Raw Material: ${recipe.raw_materials.name}`)

  // 2. Ensure we have some stock
  const { error: stockError } = await supabase.from('inventory_batches').insert({
    hotel_id: hotelId,
    raw_material_id: rmId,
    initial_qty: 100,
    current_qty: 100,
    arrival_at: new Date().toISOString()
  })

  if (stockError) console.error('Error adding initial stock:', stockError.message)

  // 3. Create a cook order
  const { data: order, error: orderError } = await supabase.from('cook_orders').insert({
    hotel_id: hotelId,
    menu_item_id: menuItemId,
    quantity: 5,
    status: 'pending'
  }).select().single()

  if (orderError) {
    console.error('Error creating cook order:', orderError.message)
    return
  }

  console.log(`Created Cook Order ID: ${order.id} for 5kg`)

  // 4. Complete the order via RPC
  console.log('Completing order via RPC...')
  const { data: result, error: rpcError } = await supabase.rpc('complete_cook_order', { p_order_id: order.id })

  if (rpcError) {
    console.error('RPC Error:', rpcError.message)
    return
  }

  if (result.error) {
    console.error('Logic Error:', result.error)
    return
  }

  console.log('Order completed successfully!')

  // 5. Verify Ledger
  const { data: ledger } = await supabase
    .from('inventory_ledger')
    .select('*')
    .eq('hotel_id', hotelId)
    .order('timestamp', { ascending: false })
    .limit(5)

  console.log('--- Latest Ledger Entries ---')
  ledger?.forEach(l => console.log(`${l.reason} | ${l.item_type} | ${l.change_qty}`))

  // 6. Verify Stock Deduction
  const { data: batches } = await supabase
    .from('inventory_batches')
    .select('current_qty')
    .eq('hotel_id', hotelId)
    .eq('raw_material_id', rmId)

  const totalQty = batches?.reduce((sum, b) => sum + Number(b.current_qty), 0)
  const expectedQty = 100 - (5 * qtyReq)
  console.log(`Total Stock remaining: ${totalQty} (Expected: ~${expectedQty})`)

  if (Math.abs(Number(totalQty) - expectedQty) < 0.01) {
    console.log('✅ TEST PASSED: Stock correctly deducted.')
  } else {
    console.log('❌ TEST FAILED: Stock mismatch.')
  }
}

test()
