'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'

export async function acceptTransfer(requestId: string) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) throw new Error('Not authenticated')

    // 1. Fetch the request details on the server to ensure data integrity
    const { data: req, error: fetchError } = await supabase
      .from('transfer_requests')
      .select('*')
      .eq('id', requestId)
      .single()
    
    if (fetchError || !req) throw new Error('Request not found or inaccessible')

    // 2. Get current user's hotel_id
    const { data: userData } = await supabase
      .from('profiles')
      .select('hotel_id')
      .eq('id', user.id)
      .single()
    
    const hotelId = userData?.hotel_id
    if (!hotelId) throw new Error('Your Hotel ID was not found')

    const isOffer = req.request_type === 'OFFER'
    let requesterHotelId = req.requesting_hotel_id

    // Fallback for legacy records missing requesting_hotel_id
    if (!requesterHotelId && req.user_id) {
      const { data: prof } = await supabase
        .from('profiles')
        .select('hotel_id')
        .eq('id', req.user_id)
        .single()
      requesterHotelId = prof?.hotel_id
    }

    if (!requesterHotelId) throw new Error('Invalid requester hotel')

    // 3. Fetch Trays (Most recent ones)
    const { data: myTray } = await supabase
      .from('buffet_trays')
      .select('id, current_quantity')
      .eq('hotel_id', hotelId)
      .eq('menu_item_id', req.item_id)
      .limit(1)
      .maybeSingle()

    const { data: reqTray } = await supabase
      .from('buffet_trays')
      .select('id, current_quantity')
      .eq('hotel_id', requesterHotelId)
      .eq('menu_item_id', req.item_id)
      .limit(1)
      .maybeSingle()

    // 4. Validate Stock and Handle Partial Fulfillment
    let amountToSend = Number(req.target_quota_kg)

    if (!isOffer) {
      // I am SENDING (they requested food)
      if (!myTray || myTray.current_quantity <= 0) throw new Error("Item no longer in your buffet.")
      
      // If we have less than requested, send everything we have (Partial fulfillment)
      if (myTray.current_quantity < amountToSend) {
        amountToSend = myTray.current_quantity
      }
    } else {
      // I am RECEIVING (they offered food). 
      // Validate that the offering hotel still has the stock.
      if (!reqTray || reqTray.current_quantity <= 0) {
        throw new Error("Offering hotel no longer has this item in stock.")
      }

      if (reqTray.current_quantity < amountToSend) {
        amountToSend = reqTray.current_quantity
      }
    }

    const myQtyDiff = isOffer ? amountToSend : -amountToSend
    const reqQtyDiff = isOffer ? -amountToSend : amountToSend

    // 5. Update My Tray
    if (myTray) {
      const { error: err1 } = await supabase.from('buffet_trays').update({ 
        current_quantity: Math.max(0, myTray.current_quantity + myQtyDiff),
        updated_at: new Date().toISOString()
      }).eq('id', myTray.id)
      if (err1) throw err1
    } else {
      const { error: err2 } = await supabase.from('buffet_trays').insert({
        hotel_id: hotelId,
        menu_item_id: req.item_id,
        current_quantity: myQtyDiff > 0 ? myQtyDiff : 0,
        threshold_low: 20,
        threshold_critical: 10
      })
      if (err2) throw err2
    }

    // 6. Update Their Tray
    if (reqTray) {
      const { error: err3 } = await supabase.from('buffet_trays').update({ 
        current_quantity: Math.max(0, reqTray.current_quantity + reqQtyDiff),
        updated_at: new Date().toISOString()
      }).eq('id', reqTray.id)
      if (err3) throw err3
    }

    // 7. Update Request Status (Force close even if partial)
    const { error: updateError } = await supabase
      .from('transfer_requests')
      .update({ 
        status: 'CLOSED_QUOTA_MET',
        accepted_by_user_id: user.id,
        accepted_by_hotel_id: hotelId
      })
      .eq('id', requestId)

    if (updateError) throw updateError

    // 8. Log to Inventory Ledger
    const senderHotelId = isOffer ? req.requesting_hotel_id : hotelId
    const receiverHotelId = isOffer ? hotelId : req.requesting_hotel_id

    await Promise.all([
      // Sender side (Outgoing)
      supabase.from('inventory_ledger').insert({
        hotel_id: senderHotelId,
        item_id: req.item_id,
        item_type: 'MENU',
        change_qty: -amountToSend,
        reason: 'TRANSFER_OUT'
      }),
      // Receiver side (Incoming)
      supabase.from('inventory_ledger').insert({
        hotel_id: receiverHotelId,
        item_id: req.item_id,
        item_type: 'MENU',
        change_qty: amountToSend,
        reason: 'TRANSFER_IN'
      })
    ])

    // 9. Log to Debt Ledger
    await supabase.from('debt_ledger').insert({
      date: new Date().toISOString().split('T')[0],
      creditor_hotel_id: senderHotelId,
      debtor_hotel_id: receiverHotelId,
      item_id: req.item_id,
      qty_transferred: amountToSend,
      monetary_value: 0,
      status: 'pending'
    })

    revalidatePath('/', 'layout')
    return { success: true }
  } catch (err: any) {
    console.error('acceptTransfer error:', err)
    return { error: err.message || 'An unexpected error occurred' }
  }
}
