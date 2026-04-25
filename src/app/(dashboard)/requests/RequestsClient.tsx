'use client'

import { useState, useEffect, Suspense, useRef, useCallback, useMemo } from 'react'
import { Badge } from '@/components/ui/badge'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { toast } from 'sonner'
import { useRouter, useSearchParams, usePathname } from 'next/navigation'
import { Check, X, ArrowUpRight, ArrowDownLeft, PackageOpen, Plus, Utensils, Info, Loader2, Trash2 } from 'lucide-react'
import { acceptTransfer } from './actions'

import { getFoodImage } from '@/lib/images'

export default function RequestsClient({
  initialIncoming,
  initialOutgoing,
  initialMyOverstock,
  initialOtherOverstock,
  menuItems,
  hotelId,
  userId
}: {
  initialIncoming: any[]
  initialOutgoing: any[]
  initialMyOverstock: any[]
  initialOtherOverstock: any[]
  menuItems: { id: string; name: string; category: string }[]
  hotelId: string
  userId: string
}) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const pathname = usePathname()
  const [mounted, setMounted] = useState(false)
  const [incoming, setIncoming] = useState(initialIncoming)
  const [outgoing, setOutgoing] = useState(initialOutgoing)
  const [myOverstock, setMyOverstock] = useState(initialMyOverstock)
  const [otherOverstock, setOtherOverstock] = useState(initialOtherOverstock)
  const [offeringIds, setOfferingIds] = useState<Set<string>>(new Set())
  const [manualOfferItemId, setManualOfferItemId] = useState('')
  const [manualOfferQty, setManualOfferQty] = useState('')
  const [manualReqItemId, setManualReqItemId] = useState('')
  const [manualReqQty, setManualReqQty] = useState('')
  const [hiddenTrays, setHiddenTrays] = useState<Set<string>>(new Set())
  const [isRefreshingMarketplace, setIsRefreshingMarketplace] = useState(false)
  
  const supabase = useMemo(() => createClient(), [])

  useEffect(() => {
    setMounted(true)
  }, [])

  const refreshMyOverstock = useCallback(async () => {
    if (!hotelId) return 
    const { data: myTrays } = await supabase
      .from('buffet_trays')
      .select('id, current_quantity, threshold_low, threshold_critical, menu_items(id, name, category)')
      .eq('hotel_id', hotelId)
      .order('current_quantity', { ascending: false })
    if (myTrays) setMyOverstock(myTrays)
  }, [supabase, hotelId])

  const refreshHiddenTrays = useCallback(async () => {
    if (!userId) return
    const { data, error } = await supabase
      .from('hidden_marketplace_items')
      .select('tray_id')
      .eq('user_id', userId)
    
    if (error) {
      console.error('Error fetching hidden items:', error.message || error)
      return
    }
    
    if (data) {
      setHiddenTrays(new Set(data.map(h => h.tray_id)))
    }
  }, [supabase, userId])

  const refreshOtherOverstock = useCallback(async (currentHidden?: Set<string>) => {
    if (!hotelId) return
    setIsRefreshingMarketplace(true)
    
    // Use provided hidden set or fallback to state
    const hiddenSet = currentHidden || hiddenTrays

    const { data: otherTrays } = await supabase
      .from('buffet_trays')
      .select('id, current_quantity, threshold_low, hotel_id, hotels(name), menu_items(id, name, category)')
      .neq('hotel_id', hotelId)
      .order('current_quantity', { ascending: false })
    
    if (otherTrays) {
      // Filter out hidden trays
      const filtered = otherTrays.filter(t => !hiddenSet.has(t.id))
      setOtherOverstock(filtered)
    }
    setIsRefreshingMarketplace(false)
  }, [supabase, hotelId, hiddenTrays])

  const refreshOutgoing = useCallback(async () => {
    if (!hotelId) return
    const { data: out } = await supabase
      .from('transfer_requests')
      .select('*, menu_items:item_id(name, id, category), accepted_by_hotel:hotels!accepted_by_hotel_id(name)')
      .eq('requesting_hotel_id', hotelId)
      .order('timestamp', { ascending: false })
    if (out) setOutgoing(out)
  }, [supabase, hotelId])

  const refreshIncoming = useCallback(async () => {
    if (!hotelId) return
    const { data: inc } = await supabase
      .from('transfer_requests')
      .select('*, hotels!requesting_hotel_id(name), menu_items:item_id(name, id, category)')
      .neq('requesting_hotel_id', hotelId)
      .eq('status', 'OPEN')
      .order('timestamp', { ascending: false })
    if (inc) setIncoming(inc)
  }, [supabase, hotelId])

  // Initial fetch for hidden trays
  useEffect(() => {
    if (mounted && userId) {
      refreshHiddenTrays()
    }
  }, [mounted, userId, refreshHiddenTrays])

  const menuItemsRef = useRef(menuItems)
  useEffect(() => { menuItemsRef.current = menuItems }, [menuItems])

  useEffect(() => {
    if (!userId) return

    const channel = supabase
      .channel('requests-live-refresh')
      .on('postgres_changes', { 
        event: '*', 
        schema: 'public', 
        table: 'transfer_requests'
      }, async (payload: any) => {
        // Notification for NEW Incoming Request
        if (payload.event === 'INSERT') {
          const isFromOther = payload.new.requesting_hotel_id !== hotelId
          if (isFromOther && payload.new.status === 'OPEN') {
            toast.info("A new request or offer has been posted in the hub!", { 
              description: 'Check the Incoming tab for details.'
            })
          }
        }

        // Special case: Notification when someone accepts my request
        if (payload.event === 'UPDATE') {
          const isMyRequest = payload.new.requesting_hotel_id === hotelId
          if (isMyRequest && payload.new.status === 'CLOSED_QUOTA_MET' && payload.old.status === 'OPEN') {
            const { data: hotelData } = await supabase
              .from('hotels')
              .select('name')
              .eq('id', payload.new.accepted_by_hotel_id)
              .maybeSingle()
            
            const item = menuItemsRef.current.find((m: any) => m.id === payload.new.item_id)
            const itemName = item?.name || 'An item'
            const hotelName = hotelData?.name || 'Another hotel'
            
            toast.success(`${hotelName} has accepted your request for ${itemName}!`, {
              duration: 5000,
              icon: '🤝'
            })
          }
        }
        
        refreshIncoming()
        refreshOutgoing()
      })
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'buffet_trays'
      }, () => {
        refreshMyOverstock()
        refreshOtherOverstock()
      })
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'hidden_marketplace_items',
        filter: `user_id=eq.${userId}`
      }, () => {
        refreshHiddenTrays()
      })
      .subscribe()

    return () => { supabase.removeChannel(channel) }
  }, [supabase, hotelId, userId, refreshIncoming, refreshOutgoing, refreshMyOverstock, refreshOtherOverstock, refreshHiddenTrays])

  const handleAccept = async (req: any) => {
    const isOffer = req.request_type === 'OFFER'

    try {
      const res = await acceptTransfer(req.id)
      
      if (res?.error) {
        console.error('Transfer acceptance error:', res.error)
        toast.error(res.error)
        return
      }

      toast.success('Thank you for accepting the offer!', {
        description: isOffer ? 'Transfer complete: Stock received.' : 'Transfer complete: Stock sent.',
        icon: '🤝'
      })
      
      // Optimistic update
      setIncoming(prev => prev.filter(i => i.id !== req.id))
      refreshMyOverstock()
      refreshOtherOverstock()
      router.refresh() // Force Next.js revalidation
    } catch (err: any) {
      console.error('Error accepting transfer:', err)
      toast.error('Failed to complete transfer. Please try again.')
    }
  }


  const handleReject = async (req: any) => {
    await supabase.from('transfer_requests').update({ status: 'EXPIRED' }).eq('id', req.id)
    toast.success('Request rejected.')
    setIncoming(incoming.filter(i => i.id !== req.id))
  }

  const handleRejectAll = async () => {
    if (incoming.length === 0) return
    if (!confirm(`This will reject ALL incoming requests. Are you sure?`)) return

    const previousIncoming = [...incoming]
    setIncoming([]) // Optimistic update

    const { error } = await supabase
      .from('transfer_requests')
      .update({ status: 'EXPIRED' })
      .neq('requesting_hotel_id', hotelId)
      .eq('status', 'OPEN')

    if (error) {
      console.error('Error rejecting all:', error.message)
      toast.error('Failed to reject all: ' + error.message)
      await refreshIncoming()
    } else {
      toast.success(`🚫 Rejected all incoming items globally`)
    }
  }

  const handleRequestFromOther = async (tray: any) => {
    const qty = tray.current_quantity
    if (!qty || qty <= 0) { toast.error('No stock available to request'); return }

    const { error } = await supabase.from('transfer_requests').insert({
      requesting_hotel_id: hotelId,
      user_id: userId,
      item_id: tray.menu_items?.id,
      target_quota_kg: qty,
      status: 'OPEN',
      request_type: 'REQUEST'
    })
    if (error) { toast.error(error.message); return }
    toast.success(`📨 Requested all ${qty} portions of ${tray.menu_items?.name} from ${tray.hotels?.name}`)
    await refreshOutgoing()
  }

  const handleOfferSurplus = async (tray: any) => {
    const qty = tray.current_quantity
    if (!qty || qty <= 0) { toast.error('No surplus to offer'); return }

    setOfferingIds(prev => new Set(prev).add(tray.id))
    const { error } = await supabase.from('transfer_requests').insert({
      requesting_hotel_id: hotelId,
      user_id: userId,
      item_id: tray.menu_items?.id,
      target_quota_kg: qty,
      status: 'OPEN',
      request_type: 'OFFER'
    })
    setOfferingIds(prev => { const s = new Set(prev); s.delete(tray.id); return s })
    if (error) { toast.error(error.message); return }
    toast.success(`📢 Offered all ${qty} portions of ${tray.menu_items?.name} to other hotels!`)
    await refreshOutgoing()
  }

  const handleManualOffer = async () => {
    if (!manualOfferItemId) { toast.error('Select an item'); return }
    const qty = parseInt(manualOfferQty)
    if (isNaN(qty) || qty <= 0) { toast.error('Enter a valid quantity'); return }
    const { error } = await supabase.from('transfer_requests').insert({
      requesting_hotel_id: hotelId,
      user_id: userId,
      item_id: manualOfferItemId,
      target_quota_kg: qty,
      status: 'OPEN',
      request_type: 'OFFER'
    })
    if (error) { toast.error(error.message); return }
    const name = menuItems.find(m => m.id === manualOfferItemId)?.name
    toast.success(`📢 Offered ${qty} portions of ${name} to all hotels!`)
    setManualOfferItemId('')
    setManualOfferQty('')
    await refreshOutgoing()
  }

  const handleManualRequest = async () => {
    if (!manualReqItemId) { toast.error('Select an item'); return }
    const qty = parseInt(manualReqQty)
    if (isNaN(qty) || qty <= 0) { toast.error('Enter a valid quantity'); return }
    const { error } = await supabase.from('transfer_requests').insert({
      requesting_hotel_id: hotelId,
      user_id: userId,
      item_id: manualReqItemId,
      target_quota_kg: qty,
      status: 'OPEN',
      request_type: 'REQUEST'
    })
    if (error) { toast.error(error.message); return }
    const name = menuItems.find(m => m.id === manualReqItemId)?.name
    toast.success(`📨 Requested ${qty} portions of ${name} from other hotels!`)
    setManualReqItemId('')
    setManualReqQty('')
    await refreshOutgoing()
  }

  const handleRemoveStock = async (tray: any, amount: number) => {
    if (!amount || amount <= 0) { toast.error('Enter a valid quantity'); return }
    if (amount > tray.current_quantity) { toast.error('Cannot remove more than available'); return }

    const { error } = await supabase
      .from('buffet_trays')
      .update({ current_quantity: tray.current_quantity - amount })
      .eq('id', tray.id)

    if (error) { toast.error(error.message) }
    else {
      toast.success(`🗑️ Removed ${amount} portions of ${tray.menu_items?.name}`)
      // Real-time listener will update local state
    }
  }

  const handleDeleteRequest = async (reqId: string) => {
    // Optimistic Update
    setOutgoing(prev => prev.filter(r => r.id !== reqId))

    const { error } = await supabase
      .from('transfer_requests')
      .delete()
      .eq('id', reqId)

    if (error) { 
      toast.error(error.message)
      await refreshOutgoing() // Rollback
    } else {
      toast.success('🗑️ Request removed from activity')
    }
  }

  const handleRemoveAll = async () => {
    if (outgoing.length === 0) return
    if (!confirm(`This will permanently remove ALL outgoing items from your history. Continue?`)) return

    setOutgoing([]) // Optimistic update

    const { error } = await supabase
      .from('transfer_requests')
      .delete()
      .eq('requesting_hotel_id', hotelId)

    if (error) {
      console.error('Error removing all:', error.message)
      toast.error('Failed to remove all items: ' + error.message)
      await refreshOutgoing()
    } else {
      toast.success(`🧹 Cleared all outgoing history globally`)
    }
  }

  const handleClearRejected = async () => {
    const hasRejected = outgoing.some(r => r.status === 'EXPIRED')
    if (!hasRejected) return

    // Optimistic Update
    setOutgoing(prev => prev.filter(r => r.status !== 'EXPIRED'))

    const { error } = await supabase
      .from('transfer_requests')
      .delete()
      .eq('requesting_hotel_id', hotelId)
      .eq('status', 'EXPIRED')

    if (error) {
      console.error('Error clearing rejected:', error.message)
      toast.error('Failed to clear all: ' + error.message)
      await refreshOutgoing()
    } else {
      toast.success(`🧹 Cleared all rejected history globally`)
    }
  }

  const handleDismissItem = async (trayId: string) => {
    if (!userId) return

    // Optimistic Update
    setHiddenTrays(prev => {
      const next = new Set(prev)
      next.add(trayId)
      return next
    })
    setOtherOverstock(prev => prev.filter(t => t.id !== trayId))

    const { error } = await supabase
      .from('hidden_marketplace_items')
      .insert({ user_id: userId, tray_id: trayId })

    if (error && error.code !== '23505') { // Ignore unique constraint errors
      toast.error('Failed to dismiss item: ' + error.message)
      refreshHiddenTrays()
      refreshOtherOverstock()
    } else {
      toast.success('Item hidden from marketplace')
    }
  }

  const handleDismissAll = async () => {
    if (otherOverstock.length === 0 || !userId) return
    if (!confirm(`Are you sure you want to dismiss all ${otherOverstock.length} visible marketplace items?`)) return

    const trayIds = otherOverstock.map(t => t.id)
    
    // Optimistic update
    const previousOther = [...otherOverstock]
    const previousHidden = new Set(hiddenTrays)
    
    setOtherOverstock([])
    setHiddenTrays(prev => {
      const next = new Set(prev)
      trayIds.forEach(id => next.add(id))
      return next
    })

    // Batch insert into hidden_marketplace_items
    const BATCH_SIZE = 50
    let lastError = null

    for (let i = 0; i < trayIds.length; i += BATCH_SIZE) {
      const batch = trayIds.slice(i, i + BATCH_SIZE).map(tid => ({
        user_id: userId,
        tray_id: tid
      }))

      const { error } = await supabase
        .from('hidden_marketplace_items')
        .upsert(batch, { onConflict: 'user_id, tray_id' })

      if (error) {
        lastError = error
        break 
      }
    }

    if (lastError) {
      toast.error('Failed to dismiss all items: ' + lastError.message)
      setOtherOverstock(previousOther)
      setHiddenTrays(previousHidden)
    } else {
      toast.success(`🧹 Dismissed ${trayIds.length} items from your view`)
    }
  }

  const handleRestoreHidden = async () => {
    if (hiddenTrays.size === 0 || !userId) return
    if (!confirm('This will restore all previously dismissed marketplace items. Continue?')) return

    const { error } = await supabase
      .from('hidden_marketplace_items')
      .delete()
      .eq('user_id', userId)

    if (error) {
      toast.error('Failed to restore items: ' + error.message)
    } else {
      toast.success('Marketplace items restored')
      setHiddenTrays(new Set())
      refreshOtherOverstock(new Set())
    }
  }


  const activeTab = (searchParams.get('tab') as any) || 'incoming'

  const setActiveTab = (tab: string) => {
    const params = new URLSearchParams(searchParams.toString())
    params.set('tab', tab)
    router.push(`${pathname}?${params.toString()}`, { scroll: false })
  }

  const statusBadge = (status: string, hotelName?: string) => {
    if (status === 'CLOSED_QUOTA_MET') {
      return (
        <div className="flex flex-col items-start gap-1">
          <Badge className="bg-emerald-50 text-emerald-700 border-none px-2 rounded-lg text-[10px] h-5 font-bold uppercase tracking-wide">Accepted</Badge>
          {hotelName && <span className="text-[10px] text-zinc-900 font-bold uppercase tracking-wide">by {hotelName}</span>}
        </div>
      )
    }
    if (status === 'EXPIRED') return <Badge className="bg-rose-50 text-rose-700 border-none px-2 rounded-lg text-[10px] h-5 font-semibold">Rejected</Badge>
    return <Badge className="bg-amber-50 text-amber-700 border-none px-2 rounded-lg text-[10px] h-5 font-semibold">Pending</Badge>
  }

  if (!mounted) {
    return (
      <div className="h-[600px] w-full animate-pulse bg-zinc-50 rounded-[2rem] flex items-center justify-center">
        <Loader2 className="h-8 w-8 text-zinc-300 animate-spin" />
      </div>
    )
  }

  return (
    <div className="space-y-8 max-w-6xl mx-auto pb-24">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h2 className="text-3xl font-bold tracking-tight text-zinc-900">Transfer Hub</h2>
          <p className="text-zinc-500 font-medium mt-1">Manage and exchange surplus stock with other hotels efficiently.</p>
        </div>
        {/* Modern Tab Switcher */}
        <div className="flex p-1 bg-zinc-100/80 rounded-full border border-zinc-200 self-start">
          {[
            { id: 'incoming', label: 'Incoming', count: incoming.length },
            { id: 'outgoing', label: 'Outgoing', count: outgoing.filter(o => o.status === 'OPEN').length },
            { id: 'marketplace', label: 'Marketplace', count: otherOverstock.length },
            { id: 'surplus', label: 'My Surplus' }
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              data-testid={`tab-${tab.id}`}
              className={`px-6 py-2 rounded-full text-sm font-semibold transition-all flex items-center gap-2 ${
                activeTab === tab.id 
                  ? 'bg-zinc-900 text-white shadow-md' 
                  : 'text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100/80'
              }`}
            >
              {tab.label}
              {tab.count !== undefined && tab.count > 0 && (
                <span className={`text-[10px] w-5 h-5 flex items-center justify-center rounded-full transition-colors ${
                  activeTab === tab.id ? 'bg-zinc-900 text-white' : 'bg-zinc-300 text-zinc-600'
                }`}>
                  {tab.count}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      <div className="min-h-[400px]">
        {/* ── Tab Content: Incoming ── */}
        {activeTab === 'incoming' && (
          <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2 duration-500">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 text-zinc-900 mb-6">
              <div className="flex items-center gap-2">
                <ArrowDownLeft className="h-5 w-5 text-blue-500" />
                <h3 className="font-semibold text-lg">Incoming Offers & Requests</h3>
                {incoming.length > 0 && (
                  <span className="bg-blue-50 text-blue-600 px-2 rounded-full text-[10px] font-bold ring-1 ring-blue-100/50 h-5 w-5 flex items-center justify-center">
                    {incoming.length}
                  </span>
                )}
              </div>
              
              {incoming.length > 0 && (
                <Button 
                  variant="ghost" 
                  size="sm" 
                  onClick={handleRejectAll}
                  className="text-zinc-500 hover:text-rose-600 hover:bg-rose-50 rounded-xl h-9 px-4 font-bold transition-all text-xs border border-zinc-200"
                >
                  <X className="h-3 w-3 mr-2" /> Reject All Incoming
                </Button>
              )}
            </div>
            {incoming.length === 0 ? (
              <div className="rounded-2xl border-2 border-dashed border-zinc-100 p-16 text-center bg-zinc-50/50">
                <p className="text-zinc-500 text-sm italic font-medium">No pending incoming activity.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {incoming.map((req: any) => (
                  <div key={req.id} className="bg-white rounded-3xl p-6 shadow-sm border border-zinc-100 hover:border-zinc-200 transition-all group relative overflow-hidden">
                    <div className="flex flex-col gap-5 relative">
                      <div className="flex justify-between items-start">
                        <div className="flex gap-4 min-w-0">
                          <div className="w-14 h-14 rounded-2xl overflow-hidden shadow-sm border border-zinc-100 group-hover:scale-105 transition-transform duration-500 shrink-0">
                            <img 
                              src={getFoodImage(req.menu_items?.name, req.menu_items?.category)} 
                              className="w-full h-full object-cover" 
                              alt={req.menu_items?.name} 
                            />
                          </div>
                          <div className="min-w-0 pr-2">
                            <div className="flex flex-wrap items-center gap-2 mb-1">
                              <h3 className="font-semibold text-zinc-900 text-base leading-tight truncate">{req.menu_items?.name}</h3>
                              <Badge className={`${req.request_type === 'OFFER' ? 'bg-zinc-100 text-zinc-500' : 'bg-blue-50 text-blue-600'} border-none px-2 rounded-lg text-[9px] h-5 font-semibold uppercase tracking-wider`}>
                                {req.request_type}
                              </Badge>
                            </div>
                            <div className="flex items-center gap-1.5 text-zinc-400 text-[10px] font-medium uppercase tracking-wide">
                              <Utensils className="w-3 h-3" />
                              <span className="truncate">From {req.hotels?.name || 'Grand ICTAK Hotel'}</span>
                            </div>
                          </div>
                        </div>

                        <div className="text-right flex flex-col items-end shrink-0">
                          <div className="text-2xl font-bold text-zinc-900 leading-none tracking-tight">{req.target_quota_kg}</div>
                          <div className="text-[9px] font-semibold text-zinc-400 uppercase tracking-widest mt-1">PKTS</div>
                        </div>
                      </div>
                      
                      <div className="flex items-center gap-2 mt-1">
                        <Button 
                          size="sm"
                          className="flex-1 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 rounded-xl h-10 font-semibold active:scale-[0.98] transition-all" 
                          data-testid="accept-button"
                          onClick={() => handleAccept(req)}
                        >
                          <Check className="mr-2 h-4 w-4" /> 
                          {req.request_type === 'OFFER' ? 'Accept Offer' : 'Accept & Send'}
                        </Button>
                        <Button 
                          size="sm"
                          variant="ghost"
                          className="text-zinc-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl h-10 px-4 font-semibold active:scale-[0.98] transition-all" 
                          data-testid="reject-button"
                          onClick={() => handleReject(req)}
                        >
                          <X className="mr-2 h-4 w-4" /> Reject
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ── Tab Content: Outgoing ── */}
        {activeTab === 'outgoing' && (
          <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2 duration-500">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-center gap-2 text-zinc-900">
                <ArrowUpRight className="h-5 w-5 text-violet-500" />
                <h3 className="font-semibold text-lg">Your Outgoing Activity</h3>
              </div>
              
              <div className="flex items-center gap-2">
                {outgoing.some(r => r.status === 'EXPIRED') && (
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    onClick={handleClearRejected}
                    className="text-zinc-500 hover:text-rose-600 hover:bg-rose-50 rounded-xl h-9 px-4 font-bold transition-all text-xs border border-zinc-200"
                  >
                    <X className="h-3 w-3 mr-2" /> Clear Rejected
                  </Button>
                )}
                
                {outgoing.length > 0 && (
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    onClick={handleRemoveAll}
                    className="text-zinc-500 hover:text-rose-600 hover:bg-rose-50 rounded-xl h-9 px-4 font-bold transition-all text-xs border border-zinc-200"
                  >
                    <Trash2 className="h-3 w-3 mr-2" /> Remove All Outgoing
                  </Button>
                )}
              </div>
            </div>
            {outgoing.length === 0 ? (
              <div className="rounded-2xl border-2 border-dashed border-zinc-100 p-16 text-center bg-zinc-50/50">
                <p className="text-zinc-500 text-sm">No recent activity. Start by requesting from the Marketplace.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {outgoing.map((req: any) => (
                  <div key={req.id} className="bg-white rounded-3xl p-6 shadow-sm border border-zinc-100 hover:border-zinc-200 transition-all group relative overflow-hidden">
                    <div className="flex flex-col gap-5 relative">
                      <div className="flex justify-between items-start">
                        <div className="flex gap-4 min-w-0">
                          <div className="w-14 h-14 rounded-2xl overflow-hidden shadow-sm border border-zinc-100 group-hover:scale-105 transition-transform duration-500 shrink-0">
                            <img 
                              src={getFoodImage(req.menu_items?.name, req.menu_items?.category)} 
                              className="w-full h-full object-cover" 
                              alt={req.menu_items?.name} 
                            />
                          </div>
                          <div className="min-w-0 pr-2">
                            <div className="flex flex-wrap items-center gap-2 mb-1">
                              <h3 className="font-semibold text-zinc-900 text-base leading-tight truncate">{req.menu_items?.name}</h3>
                              <Badge className={`${req.request_type === 'OFFER' ? 'bg-zinc-100 text-zinc-500' : 'bg-blue-50 text-blue-600'} border-none px-2 rounded-lg text-[9px] h-5 font-semibold uppercase tracking-wider`}>
                                {req.request_type}
                              </Badge>
                            </div>
                            <div className="flex items-center gap-1.5 text-zinc-400 text-[10px] font-medium uppercase tracking-wide">
                              <span className="truncate">Batch #{req.id.slice(0, 8)}</span>
                            </div>
                          </div>
                        </div>

                        <div className="text-right flex flex-col items-end shrink-0">
                          <div className="text-2xl font-bold text-zinc-900 leading-none tracking-tight">{req.target_quota_kg}</div>
                          <div className="text-[9px] font-semibold text-zinc-400 uppercase tracking-widest mt-1">PKTS</div>
                        </div>
                      </div>
                      
                      <div className="flex items-center justify-between mt-1 pt-4 border-t border-zinc-50">
                        {statusBadge(req.status, req.accepted_by_hotel?.name)}
                        <Button 
                          size="sm"
                          variant="ghost"
                          className="text-zinc-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl h-10 px-4 font-semibold active:scale-[0.98] transition-all" 
                          onClick={() => handleDeleteRequest(req.id)}
                        >
                          <X className="mr-2 h-4 w-4" /> Remove
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ── Tab Content: Marketplace ── */}
        {activeTab === 'marketplace' && (
          <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-500">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-center gap-2 text-zinc-900">
                <PackageOpen className="h-5 w-5 text-emerald-500" />
                <h3 className="font-semibold text-lg">Marketplace</h3>
                {otherOverstock.length > 0 && (
                  <span className="bg-emerald-50 text-emerald-600 px-2 rounded-full text-[10px] font-bold ring-1 ring-emerald-100/50 h-5 w-5 flex items-center justify-center">
                    {otherOverstock.length}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-3">
                {hiddenTrays.size > 0 && (
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    onClick={handleRestoreHidden}
                    className="text-zinc-500 hover:text-emerald-600 hover:bg-emerald-50 rounded-xl h-9 px-4 font-bold transition-all text-xs border border-zinc-200"
                  >
                    Restore Hidden ({hiddenTrays.size})
                  </Button>
                )}

                {otherOverstock.length > 0 && (
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    onClick={handleDismissAll}
                    className="text-zinc-500 hover:text-rose-600 hover:bg-rose-50 rounded-xl h-9 px-4 font-bold transition-all text-xs border border-zinc-200"
                  >
                    <X className="h-3 w-3 mr-2" /> Dismiss All
                  </Button>
                )}
                
                <div className="flex bg-white p-1 rounded-2xl border border-zinc-100 shadow-sm focus-within:border-zinc-300 transition-all">
                  <select
                    value={manualReqItemId}
                    onChange={e => setManualReqItemId(e.target.value)}
                    className="bg-transparent text-[13px] font-semibold px-4 py-2 focus:outline-none min-w-[180px] text-zinc-600 appearance-none cursor-pointer"
                  >
                    <option value="">Find an item...</option>
                    {menuItems.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
                  </select>
                  <div className="w-[1px] bg-zinc-100 my-2" />
                  <input 
                    type="number" 
                    placeholder="Qty" 
                    value={manualReqQty} 
                    onChange={e => setManualReqQty(e.target.value)} 
                    className="bg-transparent w-14 text-[13px] font-bold text-center focus:outline-none text-zinc-900" 
                  />
                  <Button 
                    onClick={handleManualRequest} 
                    size="sm" 
                    data-testid="manual-request-button"
                    className="ml-1 bg-zinc-900 hover:bg-zinc-800 rounded-xl text-[11px] h-9 px-4 font-bold"
                  >
                    Request
                  </Button>
                </div>
              </div>
            </div>

            {otherOverstock.length === 0 ? (
              <div className="rounded-[2.5rem] border-2 border-dashed border-zinc-100 p-20 text-center bg-white/50">
                <PackageOpen className="h-12 w-12 text-zinc-200 mx-auto mb-4" />
                <p className="text-zinc-500 font-medium max-w-sm mx-auto">The marketplace is empty right now. Check back later for surplus items from other hotels.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {otherOverstock.map((tray: any) => (
                  <div key={tray.id} className="bg-white rounded-[2rem] p-6 shadow-[0_4px_20px_-4px_rgba(0,0,0,0.05)] border border-zinc-100 hover:border-zinc-200 flex flex-col group transition-all duration-300 relative overflow-hidden">
                    <div className="flex justify-between items-start mb-5">
                      <div className="min-w-0 pr-2">
                        <h3 className="font-semibold text-zinc-900 text-[15px] truncate">{tray.menu_items?.name}</h3>
                        <p className="text-[10px] font-medium text-zinc-400 uppercase tracking-widest truncate">{tray.hotels?.name}</p>
                      </div>
                      <Badge className="bg-emerald-50 text-emerald-600 border-none px-2 rounded-lg text-[9px] h-5 font-bold uppercase tracking-wider shrink-0">
                        Stock
                      </Badge>
                    </div>

                    <div className="flex-1 flex justify-center items-center py-4 relative group/image">
                      <div className="w-32 h-32 rounded-3xl overflow-hidden shadow-md group-hover:scale-110 transition-transform duration-500 border-2 border-white relative">
                        <img 
                          src={getFoodImage(tray.menu_items?.name, tray.menu_items?.category)} 
                          className="w-full h-full object-cover" 
                          alt={tray.menu_items?.name} 
                        />
                      </div>
                      <button 
                        onClick={() => handleDismissItem(tray.id)}
                        className="absolute top-2 right-2 h-8 w-8 bg-white/90 backdrop-blur-sm rounded-full flex items-center justify-center text-zinc-400 hover:text-rose-600 shadow-sm opacity-0 group-hover/image:opacity-100 transition-all hover:scale-110 z-10"
                        title="Dismiss listing"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="flex items-center justify-between mt-5 pt-5 border-t border-zinc-50">
                      <div className="flex flex-col">
                        <span className="text-xl font-bold text-zinc-900 leading-none">{tray.current_quantity}</span>
                        <span className="text-[9px] font-bold text-zinc-400 uppercase tracking-widest mt-1">PKTS</span>
                      </div>
                      <Button 
                        size="sm"
                        className="rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white px-5 h-10 font-bold active:scale-[0.98] transition-all border-none shadow-none"
                        onClick={() => handleRequestFromOther(tray)}
                      >
                        Request
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ── Tab Content: My Surplus ── */}
        {activeTab === 'surplus' && (
          <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-500">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-center gap-2 text-zinc-900">
                <ArrowUpRight className="h-5 w-5 text-amber-500" />
                <h3 className="font-semibold text-lg">Broadcast Manual Offer</h3>
              </div>
              
              <div className="flex bg-white p-1 rounded-2xl border border-zinc-100 shadow-sm focus-within:border-zinc-300 transition-all">
                <select
                  value={manualOfferItemId}
                  onChange={e => setManualOfferItemId(e.target.value)}
                  className="bg-transparent text-[13px] font-semibold px-4 py-2 focus:outline-none min-w-[180px] text-zinc-600 appearance-none cursor-pointer"
                >
                  <option value="">Choose item...</option>
                  {menuItems.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
                </select>
                <div className="w-[1px] bg-zinc-100 my-2" />
                <input 
                  type="number" 
                  placeholder="Qty" 
                  value={manualOfferQty} 
                  onChange={e => setManualOfferQty(e.target.value)} 
                  className="bg-transparent w-14 text-[13px] font-bold text-center focus:outline-none text-zinc-900" 
                />
                <Button onClick={handleManualOffer} size="sm" className="ml-1 bg-amber-50 hover:bg-amber-100/50 text-amber-700 rounded-xl text-[11px] h-9 px-4 font-bold border-none">
                  Broadcast Offer
                </Button>
              </div>
            </div>

            <div className="rounded-[2.5rem] border border-zinc-100 p-12 text-center bg-white shadow-sm">
              <div className="max-w-md mx-auto">
                <div className="w-16 h-16 bg-amber-50 rounded-2xl flex items-center justify-center mx-auto mb-6">
                  <PackageOpen className="h-8 w-8 text-amber-500" />
                </div>
                <h4 className="text-xl font-bold text-zinc-900 mb-2">Manual Surplus Management</h4>
                <p className="text-zinc-500 text-sm leading-relaxed">
                  The automated surplus cards have been removed for a cleaner experience. 
                  Use the broadcast tool above to manually offer excess stock to other hotels.
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
