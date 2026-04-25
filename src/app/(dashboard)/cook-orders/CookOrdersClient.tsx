'use client'

import { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Badge } from '@/components/ui/badge'
import { Utensils, Loader2, ChevronRight, PackageOpen } from 'lucide-react'
import { toast } from 'sonner'

import { getFoodImage } from '@/lib/images'

export default function CookOrdersClient({ initialOrders, hotelId }: { initialOrders: any[], hotelId: string }) {
  const [orders, setOrders] = useState<any[]>(initialOrders)
  const [loadingId, setLoadingId] = useState<string | null>(null)
  const [showAllDebug, setShowAllDebug] = useState(false)
  const [menuItems, setMenuItems] = useState<Record<string, {name: string, category: string}>>({})
  const menuItemsRef = useRef(menuItems)
  useEffect(() => { menuItemsRef.current = menuItems }, [menuItems])
  
  const supabase = useMemo(() => createClient(), [])

  const refreshOrders = useCallback(async () => {
    setLoadingId('refresh')
    const { data: rawOrders } = await supabase
      .from('cook_orders')
      .select('*')
      .eq('hotel_id', hotelId)
      .order('created_at', { ascending: false })
    
    // Use Ref for mapping to avoid dependency on menuItems state
    const mapped = rawOrders?.map(order => ({
      ...order,
      category: menuItemsRef.current[order.menu_item_id]?.category,
      menu_items: menuItemsRef.current[order.menu_item_id]
    })) || []

    setOrders(mapped)
    setLoadingId(null)
  }, [supabase, hotelId]) // Removed menuItems dependency

  useEffect(() => {
    const fetchMetadata = async () => {
      const { data } = await supabase.from('menu_items').select('id, name, category')
      if (data) {
        const map: Record<string, {name: string, category: string}> = {}
        data.forEach(item => {
          map[item.id] = { name: item.name, category: item.category }
        })
        setMenuItems(map)
      }
    }
    
    fetchMetadata().then(() => refreshOrders())

    const channel = supabase
      .channel('cook-orders-live')
      .on('postgres_changes', 
        { event: '*', schema: 'public', table: 'cook_orders' }, 
        () => refreshOrders()
      )
      .subscribe()

    return () => { supabase.removeChannel(channel) }
  }, [refreshOrders, supabase])

  const handleMarkCompleted = async (order: any) => {
    setLoadingId(order.id)
    try {
      const { data, error } = await supabase.rpc('complete_cook_order', { p_order_id: order.id })

      if (error) throw error
      if (data?.error) throw new Error(data.error)

      toast.success('Food ready! Stock deducted and buffet updated.', {
        description: `${order.quantity} portions of ${order.menu_items?.name} added to buffet.`,
        icon: '🍳'
      })
      refreshOrders()
    } catch (err: any) {
      console.error('Error completing order:', err)
      toast.error('Error completing order: ' + err.message)
    } finally {
      setLoadingId(null)
    }
  }

  const displayedOrders = showAllDebug ? orders : orders.filter(o => o.status === 'pending')

  return (
    <div className="p-8 pt-16 max-w-[1600px] mx-auto min-h-screen">
      <div className="mb-10 flex flex-col md:flex-row justify-between items-start md:items-end gap-6 antialiased">
        <div className="space-y-2">
          <h2 className="text-4xl font-bold text-zinc-900 tracking-tight leading-none">Kitchen Orders</h2>
          <p className="text-zinc-500 font-medium text-lg tracking-tight">Track and manage preparation for incoming transfers.</p>
        </div>
        <div className="flex items-center gap-3">
          <button 
            onClick={() => setShowAllDebug(!showAllDebug)}
            className={`px-4 h-12 rounded-2xl font-semibold text-sm transition-all border ${
              showAllDebug ? 'bg-[#EF5A35] text-white border-transparent' : 'bg-white text-zinc-600 border-zinc-200'
            }`}
          >
            {showAllDebug ? 'Hide Completed' : 'Show All'}
          </button>
          <button 
            onClick={() => refreshOrders()}
            className="h-12 w-12 bg-white border border-zinc-200 shadow-sm rounded-2xl flex items-center justify-center hover:bg-zinc-50 transition-all active:scale-95"
            title="Refresh List"
          >
            <Loader2 className={`h-5 w-5 text-zinc-400 ${loadingId === 'refresh' ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {orders.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 px-8 bg-white rounded-[3rem] border border-dashed border-zinc-200 shadow-sm">
          <div className="h-20 w-20 bg-zinc-50 rounded-2xl flex items-center justify-center mb-6 shadow-inner ring-1 ring-zinc-100">
            <Utensils className="h-10 w-10 text-zinc-300" />
          </div>
          <h3 className="text-2xl font-bold text-zinc-900">Quiet in the kitchen</h3>
          <p className="text-zinc-500 text-center max-w-sm mt-3 font-medium text-lg leading-relaxed">
            Accepted transfer orders will appear here automatically for your team to prepare.
          </p>
          <button 
            onClick={() => setShowAllDebug(!showAllDebug)}
            className="mt-8 text-sm font-bold text-zinc-400 hover:text-zinc-600 underline decoration-2 transition-all"
          >
            {showAllDebug ? "Hide Troubleshooter" : "Troubleshoot Visibility"}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-8">
          {displayedOrders.map((order) => (
            <div 
              key={order.id}
              className="group bg-white rounded-3xl p-6 border border-zinc-100 shadow-sm hover:shadow-lg hover:border-zinc-200 transition-all duration-300 flex flex-col gap-6 relative overflow-hidden"
            >
              <div className="flex gap-5">
                <div className="h-28 w-28 rounded-[2rem] overflow-hidden shadow-xl ring-4 ring-white shrink-0 bg-zinc-50 relative">
                  <img 
                    src={getFoodImage(order.menu_items?.name, order.menu_items?.category)} 
                    alt={order.menu_items?.name}
                    className="h-full w-full object-cover transition-transform group-hover:scale-110 duration-500"
                  />
                  <div className="absolute inset-0 bg-black/5 group-hover:bg-transparent transition-colors" />
                </div>
                <div className="flex flex-col justify-center min-w-0 flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-[10px] font-black text-[#EF5A35] uppercase tracking-widest bg-orange-50 px-2 py-0.5 rounded-lg">
                      {order.menu_items?.category || 'General'}
                    </span>
                    <span className="text-[10px] font-bold text-zinc-400">#{order.id.slice(0, 8)}</span>
                  </div>
                  <h3 className="font-bold text-zinc-900 text-2xl leading-tight truncate pr-2">
                    {order.menu_items?.name || 'Mystery Item'}
                  </h3>
                  <div className="flex flex-wrap items-center gap-3 mt-3">
                    <Badge variant="secondary" className="bg-zinc-900 text-white border-zinc-900 rounded-xl px-4 py-1.5 font-bold text-sm shadow-md">
                      {order.quantity} PORTIONS
                    </Badge>
                    <div className="flex items-center gap-1.5 text-zinc-500 font-medium text-xs">
                       <Loader2 className="h-3 w-3 animate-pulse text-[#EF5A35]" />
                       <span>Accepted {new Date(order.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="bg-zinc-50/50 rounded-3xl p-4 border border-zinc-100/50 flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] uppercase font-black tracking-[0.1em] text-zinc-400">Order Origin</span>
                  <span className="text-[10px] font-bold text-zinc-600 bg-white px-2 py-0.5 rounded border border-zinc-100 shadow-sm">INTER-HOTEL TRANSFER</span>
                </div>
                <p className="text-xs font-medium text-zinc-600 leading-relaxed italic">
                  "Incoming stock from successful transfer. Prepare to integrate into buffet serving trays."
                </p>
              </div>

              <div className="pt-2 flex items-center justify-between mt-auto">
                <div className="flex flex-col">
                  <span className="text-[10px] uppercase font-black tracking-[0.1em] text-zinc-400">Status</span>
                  <div className="flex items-center gap-1.5 text-amber-600 font-black text-sm uppercase">
                    <div className="h-2 w-2 rounded-full bg-amber-500 animate-pulse shadow-[0_0_8px_rgba(245,158,11,0.5)]" />
                    {order.status || 'Pending'}
                  </div>
                </div>
                
                <button
                  onClick={() => handleMarkCompleted(order)}
                  disabled={loadingId === order.id}
                  className="bg-zinc-900 border-2 border-zinc-900 hover:bg-white hover:text-zinc-900 text-white px-6 py-3.5 rounded-2xl text-xs font-black uppercase tracking-widest transition-all shadow-xl active:scale-95 disabled:opacity-50 flex items-center gap-2 group/btn shadow-zinc-200"
                >
                  {loadingId === order.id ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <>
                      <span>Ready to Serve</span>
                      <ChevronRight className="h-4 w-4 transition-transform group-hover/btn:translate-x-0.5" />
                    </>
                  )}
                </button>
              </div>

              <div className="absolute top-0 right-0 w-32 h-32 bg-orange-50/20 rounded-bl-full -mr-16 -mt-16 pointer-events-none group-hover:bg-orange-50/40 transition-colors"></div>
            </div>
          ))}
        </div>
      )}
      
      {showAllDebug && (
        <div className="mt-16 p-8 bg-zinc-50 border-2 border-dashed border-zinc-200 rounded-[3rem] animate-in slide-in-from-bottom-4 duration-500">
          <h4 className="font-black text-zinc-900 text-xl mb-6 flex items-center gap-3">
            <PackageOpen className="h-6 w-6 text-[#EF5A35]" />
            Diagnostics & System Logs
          </h4>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="p-6 bg-white rounded-3xl border border-zinc-200/50 shadow-sm space-y-2">
              <span className="text-[10px] font-black text-zinc-400 uppercase tracking-widest block">Session Hotel ID</span>
              <code className="text-[#EF5A35] font-mono break-all font-bold text-sm bg-orange-50 px-2 py-1 rounded-md">{hotelId}</code>
            </div>
            <div className="p-6 bg-white rounded-3xl border border-zinc-200/50 shadow-sm space-y-2">
              <span className="text-[10px] font-black text-zinc-400 uppercase tracking-widest block">Visibility Status</span>
              <p className="text-sm font-bold text-zinc-700">Orders must match the ID above to appear in this list.</p>
            </div>
          </div>
          <p className="mt-6 text-xs text-zinc-400 leading-relaxed max-w-2xl px-2 font-medium">
            If an order is saved but missing, verify that the 'hotel_id' field in the 'cook_orders' table exactly matches the Session ID shown above.
          </p>
        </div>
      )}
    </div>
  )
}
