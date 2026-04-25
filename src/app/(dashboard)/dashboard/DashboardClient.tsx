'use client'

import { useState, useRef, useEffect, useCallback, useMemo } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Badge } from '@/components/ui/badge'
import { Search, Bell, ChevronLeft, ChevronRight, Plus, LogOut, Utensils, Camera, Loader2, X, Calendar, ArrowUpRight, ArrowDownLeft, PackageOpen, MessageSquare } from 'lucide-react'
import { logout } from '@/app/(auth)/actions'
import { toast } from 'sonner'
import Link from 'next/link'
import dynamic from 'next/dynamic'


import { getFoodImage, categoryImages, avatarImage } from '@/lib/images'

interface MenuItem {
  id: string
  name: string
  description: string
  category: string
  cost_per_kg: string
}

export default function DashboardClient({ 
  initialMenuItems,
  initialRawMaterials,
  initialRecipes,
  initialBuffetTrays,
  managerName,
  managerEmail,
  avatarUrl,
  role,
  hotelId,
  hotelName,
  userId
}: { 
  initialMenuItems: MenuItem[]
  initialRawMaterials: { id: string; name: string; unit: string; total_qty: number; last_updated: string | null }[]
  initialRecipes: { menu_item_id: string; raw_material_id: string; qty_required_per_kg: number; raw_materials: { name: string; unit: string } }[]
  initialBuffetTrays: any[]
  managerName: string
  managerEmail: string
  avatarUrl: string
  role: string
  hotelId: string
  hotelName: string
  userId: string
}) {
  const supabase = useMemo(() => createClient(), [])
  const [rawMaterials, setRawMaterials] = useState(initialRawMaterials)
  const [menuItems, setMenuItems] = useState(initialMenuItems)
  const [buffetTrays, setBuffetTrays] = useState(initialBuffetTrays)
  const [currentAvatar, setCurrentAvatar] = useState(avatarUrl || avatarImage)
  const [isProfileOpen, setIsProfileOpen] = useState(false)
  const [isUploading, setIsUploading] = useState(false)
  const [selectedItemForRecipe, setSelectedItemForRecipe] = useState<MenuItem | null>(null)
  const [activeCategory, setActiveCategory] = useState('Breakfast Buffet')
  const [searchQuery, setSearchQuery] = useState('')
  const [activeOrderStatus, setActiveOrderStatus] = useState('All')
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({
    critical: false,
    balanced: false,
    overstock: false,
    surplus: false
  })
  const [isOffering, setIsOffering] = useState<string | null>(null)

  const getTimeGreeting = () => {
    const hour = new Date().getHours()
    if (hour < 12) return 'Good morning'
    if (hour < 17) return 'Good afternoon'
    return 'Good evening'
  }

  const displayName = useMemo(() => {
    if (managerName && managerName !== 'Manager' && managerName !== 'User') return managerName
    return managerEmail.split('@')[0].split('.')[0].charAt(0).toUpperCase() + managerEmail.split('@')[0].split('.')[0].slice(1)
  }, [managerName, managerEmail])

  const toggleSection = (section: string) => {
    setExpandedSections(prev => ({ ...prev, [section]: !prev[section] }))
  }

  const [mounted, setMounted] = useState(false)

  // Fetch fresh raw material stock aggregates from the DB
  const refreshRawMaterials = useCallback(async () => {
    const filter = hotelId ? `hotel_id.is.null,hotel_id.eq.${hotelId}` : 'hotel_id.is.null'
    const { data: batches } = await supabase
      .from('inventory_batches')
      .select('raw_material_id, current_qty, arrival_at')
      .or(filter)
      .gt('current_qty', 0)

    const { data: rmList } = await supabase
      .from('raw_materials')
      .select('id, name, unit')

    if (rmList) {
      // Optimize: Group batches by RM ID in a single pass O(M)
      const batchMap = new Map<string, any[]>()
      batches?.forEach(b => {
        if (!batchMap.has(b.raw_material_id)) batchMap.set(b.raw_material_id, [])
        batchMap.get(b.raw_material_id)!.push(b)
      })

      setRawMaterials(rmList.map(rm => {
        const rmBatches = batchMap.get(rm.id) || []
        const totalQty = rmBatches.reduce((sum: number, b: any) => sum + (Number(b.current_qty) || 0), 0)
        const latestBatch = [...rmBatches].sort((a: any, b: any) => new Date(b.arrival_at).getTime() - new Date(a.arrival_at).getTime())[0]
        return { 
          id: rm.id,
          name: rm.name,
          unit: rm.unit,
          total_qty: totalQty, 
          last_updated: latestBatch?.arrival_at || null 
        }
      }))
    }
  }, [supabase, hotelId])

  // Fetch latest menu items from DB
  const refreshMenuItems = useCallback(async () => {
    const { data } = await supabase
      .from('menu_items')
      .select('*')
    if (data) setMenuItems(data)
  }, [supabase])



  // Subscribe to real-time changes
  useEffect(() => {
    setMounted(true)

    const inventoryChannel = supabase
      .channel('dashboard-inventory-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'inventory_batches' }, () => {
        refreshRawMaterials()
      })
      .subscribe()

    const buffetChannel = supabase
      .channel('dashboard-buffet-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'buffet_trays' }, async (payload) => {
        console.log('Buffet tray assigned change:', payload)
        if (!hotelId) return
        const { data } = await supabase
          .from('buffet_trays')
          .select('id, current_quantity, menu_items(id, name, category)')
          .eq('hotel_id', hotelId)
          .order('current_quantity', { ascending: false })
        if (data) setBuffetTrays(data)
        refreshRawMaterials()
      })
      .subscribe((status) => {
        console.log('Buffet channel status:', status)
      })

    const menuChannel = supabase
      .channel('dashboard-menu-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'menu_items' }, () => {
        refreshMenuItems()
      })
      .subscribe()

    // Real-time subscriptions are initialized here.
    // We NO LONGER run refreshRawMaterials() and refreshMenuItems() on mount 
    // because the server-side DashboardPage already provides the most up-to-date
    // initial data as props. This removes redundant network requests.

    return () => { 
      supabase.removeChannel(inventoryChannel)
      supabase.removeChannel(buffetChannel)
      supabase.removeChannel(menuChannel)
    }
  }, [supabase, hotelId]) // Stable dependencies


  // Refs for scrolling overflow containers horizontally
  const ordersScrollRef = useRef<HTMLDivElement>(null)
  const categoriesScrollRef = useRef<HTMLDivElement>(null)

  const scrollContainer = (ref: React.RefObject<HTMLDivElement | null>, direction: 'left' | 'right') => {
    if (ref.current) {
      const scrollAmount = 300 // pixel amount to scroll per click
      ref.current.scrollBy({ left: direction === 'left' ? -scrollAmount : scrollAmount, behavior: 'smooth' })
    }
  }

  // Build dynamic category list from real data + fixed representative images
  const dbCategories = Array.from(new Set(menuItems.map(i => i.category))).sort()
  const categories = dbCategories.map(name => ({
    name,
    count: menuItems.filter(i => i.category === name).length,
    img: categoryImages[name] ?? categoryImages.Main,
  }))

  const rawOrders = [
    { table: '16', orderNo: '#F0945', time: 'Just now', img: categoryImages.Main,   status: 'Dine in' },
    { table: '09', orderNo: '#F0956', time: 'Just now', img: categoryImages.Dessert, status: 'Served' },
    { table: '24', orderNo: '#F0949', time: 'Just now', img: categoryImages.Pizza,   status: 'Wait list' },
    { table: '12', orderNo: '#F0959', time: '2 mins ago', img: categoryImages.Beverages,   status: 'Take away' },
    { table: '05', orderNo: '#F0961', time: '5 mins ago', img: categoryImages.Noodle,   status: 'Served' },
  ]

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'Dine in':   return 'bg-[#FFE27B] text-[#806B22]'
      case 'Served':    return 'bg-[#4AD586] text-white'
      case 'Wait list': return 'bg-[#F28B71] text-white'
      case 'Take away': return 'bg-[#6AD2FF] text-white'
      case 'All':       return 'bg-[#3B2A45] text-white'
      default:          return 'bg-zinc-200 text-zinc-600'
    }
  }

  // Filter Orders mapping
  const orderStats = {
    'All': rawOrders.length,
    'Dine in': rawOrders.filter(o => o.status === 'Dine in').length,
    'Wait list': rawOrders.filter(o => o.status === 'Wait list').length,
    'Take away': rawOrders.filter(o => o.status === 'Take away').length,
    'Served': rawOrders.filter(o => o.status === 'Served').length,
  }

  const displayOrders = rawOrders.filter(order => 
    activeOrderStatus === 'All' ? true : order.status === activeOrderStatus
  )

  const criticalItems = rawMaterials.filter(m => Number(m.total_qty) <= 15)
  const balancedItems = rawMaterials.filter(m => Number(m.total_qty) > 15 && Number(m.total_qty) <= 100)
  const overstockItems = rawMaterials.filter(m => Number(m.total_qty) > 100)
  const lastUpdatedAny = rawMaterials
    .filter(m => m.last_updated)
    .sort((a, b) => new Date(b.last_updated!).getTime() - new Date(a.last_updated!).getTime())[0]

  // Use real items matching the active category or search query
  const displayItems = menuItems.filter(i => {
    const matchesSearch = i.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          (i.description && i.description.toLowerCase().includes(searchQuery.toLowerCase()))
    const matchesCategory = i.category === activeCategory
    
    return searchQuery ? matchesSearch : matchesCategory
  })

  if (!mounted) {
    return (
      <div className="flex w-full gap-8 h-full bg-[#f8f9fa] p-6 rounded-l-3xl items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-zinc-400" />
      </div>
    )
  }

  return (
    <div className="flex w-full gap-8 h-full bg-[#f8f9fa] text-zinc-900 font-sans p-6 rounded-l-3xl">
      
      {/* Central Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        
        {/* Personalized Greeting */}
        <div className="py-6 transition-all animate-in fade-in slide-in-from-top-4 duration-1000">
          <h1 className="text-2xl text-rose-500 font-light tracking-tight">
            {getTimeGreeting()}! <span className="font-bold text-zinc-900">{displayName}</span> 👋
          </h1>
        </div>

        {/* Top Header */}
        <header className="flex justify-between items-center mb-8 h-12">
          <div className="relative w-full max-w-md">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-zinc-400" />
            <input 
              type="text" 
              placeholder="Search menus, categories, ingredients..." 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-12 pr-4 h-12 rounded-full border-none bg-white shadow-sm text-sm focus:outline-none focus:ring-2 focus:ring-[#3B2A45]/20 placeholder-zinc-400"
              data-testid="main-search-input"
            />
          </div>
          
          <div className="flex items-center gap-4">
            <button type="button" className="h-12 w-12 flex items-center justify-center rounded-full bg-white shadow-sm text-zinc-600 hover:bg-zinc-50 transition-colors">
              <Bell className="h-5 w-5" />
            </button>
          <div 
            className="flex items-center gap-3 pl-1.5 pr-4 py-1.5 rounded-full bg-white shadow-sm hover:bg-zinc-50 transition-all cursor-pointer group"
            onClick={() => setIsProfileOpen(true)}
          >
            <div className="w-10 h-10 rounded-full overflow-hidden shadow-sm border border-zinc-100 group-hover:ring-2 group-hover:ring-[#3B2A45]/10 transition-all">
              <img src={currentAvatar} className="w-full h-full object-cover" alt="Profile" />
            </div>
            <div className="flex flex-col">
              <span className="text-sm font-bold text-zinc-800 leading-tight">{managerName}</span>
              <span className="text-[11px] font-medium text-zinc-400">{role}</span>
            </div>
          </div>
          </div>
        </header>

        {/* Order Line Section */}
        <section className="mb-8">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3 flex-wrap">
              <h2 className="text-2xl font-bold tracking-tight mr-4 text-zinc-800">Order Line</h2>
              
              <div className="flex items-center gap-2 text-sm font-semibold">
                {['All', 'Dine in', 'Wait list', 'Take away', 'Served'].map((status) => {
                  const isActive = activeOrderStatus === status
                  return (
                    <button 
                      key={status}
                      onClick={() => setActiveOrderStatus(status)}
                      className={`px-4 py-1.5 rounded-full flex items-center gap-2 shadow-sm transition-colors ${
                        isActive ? getStatusColor(status) : 'bg-white text-zinc-600 hover:bg-zinc-50'
                      }`}
                    >
                      {status} 
                      <span className={`${isActive ? 'bg-white/20' : getStatusColor(status)} ${isActive && status === 'Dine in' ? 'text-[#806B22]' : isActive ? 'text-white' : ''} text-xs px-1.5 py-0.5 rounded-full`}>
                        {orderStats[status as keyof typeof orderStats]}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>
            <div className="flex gap-2 shrink-0 ml-4">
              <button type="button" onClick={() => scrollContainer(ordersScrollRef, 'left')} className="h-8 w-8 flex items-center justify-center rounded-full bg-white shadow-sm text-zinc-500 hover:bg-zinc-50 transition-colors"><ChevronLeft className="h-4 w-4" /></button>
              <button type="button" onClick={() => scrollContainer(ordersScrollRef, 'right')} className="h-8 w-8 flex items-center justify-center rounded-full bg-white shadow-sm text-zinc-500 hover:bg-zinc-50 transition-colors"><ChevronRight className="h-4 w-4" /></button>
            </div>
          </div>

          <div ref={ordersScrollRef} className="flex gap-4 overflow-x-auto pb-4 hide-scrollbar snap-x snap-mandatory">
            {displayOrders.length > 0 ? displayOrders.map((order, i) => (
              <div key={i} className="min-w-[260px] bg-white rounded-3xl p-5 shadow-[0_2px_10px_-2px_rgba(0,0,0,0.05)] flex flex-col relative w-1/3 snap-start">
                <div className="flex justify-between items-start mb-2">
                  <div>
                    <div className="font-bold text-zinc-800 text-sm">Table {order.table}</div>
                    <div className="text-xs font-medium text-zinc-400">Order {order.orderNo}</div>
                  </div>
                  <div className="text-xs font-medium text-zinc-400">{order.time}</div>
                </div>
                
                <div className="flex-1 flex justify-center items-center py-4">
                  <div className="w-32 h-32 rounded-full overflow-hidden shadow-xl ring-4 ring-white">
                    <img src={order.img} className="w-full h-full object-cover" alt="Food" />
                  </div>
                </div>

                <div className="flex justify-end mt-auto">
                  <span className={`px-4 py-1.5 rounded-full font-bold text-xs ${getStatusColor(order.status)}`}>
                    {order.status}
                  </span>
                </div>
              </div>
            )) : (
              <div className="w-full h-[220px] flex items-center justify-center bg-white/50 rounded-3xl border border-dashed border-zinc-200">
                <span className="text-zinc-500 font-medium">No orders found for this status.</span>
              </div>
            )}
          </div>
        </section>
        
        {/* Real-time Quick Actions */}
        <section className="mb-8">
          <div className="flex gap-4">
            <Link href="/team-hub" className="flex-1 bg-[#F0FDF4] hover:bg-[#DCFCE7] rounded-2xl p-5 shadow-sm border border-[#BBF7D0] transition-all group">
              <div className="h-10 w-10 bg-green-500 rounded-xl flex items-center justify-center text-white mb-3 shadow-md group-hover:scale-110 transition-transform">
                <MessageSquare className="h-5 w-5" />
              </div>
              <div className="text-sm font-bold text-green-900 uppercase tracking-wider">Notify Kitchen</div>
              <div className="text-[11px] font-medium text-green-700/70 mt-0.5">Send instant message to Head Cook</div>
            </Link>
            
            <Link href="/team-hub?action=newTask" className="flex-1 bg-[#FFF7ED] hover:bg-[#FFEDD5] rounded-2xl p-5 shadow-sm border border-[#FED7AA] transition-all group">
              <div className="h-10 w-10 bg-orange-500 rounded-xl flex items-center justify-center text-white mb-3 shadow-md group-hover:scale-110 transition-transform">
                <Calendar className="h-5 w-5" />
              </div>
              <div className="text-sm font-bold text-orange-900 uppercase tracking-wider">Assign Task</div>
              <div className="text-[11px] font-medium text-orange-700/70 mt-0.5">Delegate work to staff or kitchen</div>
            </Link>
            
            <Link href="/team-hub?action=announcement" className="flex-1 bg-[#F5F3FF] hover:bg-[#EDE9FE] rounded-2xl p-5 shadow-sm border border-[#DDD6FE] transition-all group">
              <div className="h-10 w-10 bg-violet-500 rounded-xl flex items-center justify-center text-white mb-3 shadow-md group-hover:scale-110 transition-transform">
                <Bell className="h-5 w-5" />
              </div>
              <div className="text-sm font-bold text-violet-900 uppercase tracking-wider">Announce</div>
              <div className="text-[11px] font-medium text-violet-700/70 mt-0.5">Broadcast to all team members</div>
            </Link>
          </div>
        </section>

        <section className="mb-8">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-2xl font-bold tracking-tight text-zinc-800">Raw Materials Stock</h2>
            {lastUpdatedAny && (
              <span className="text-xs text-zinc-400 font-medium" suppressHydrationWarning>
                Last updated: {new Date(lastUpdatedAny.last_updated!).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}
              </span>
            )}
          </div>
          <div className="flex gap-4">
            <div className="flex-1 bg-white rounded-2xl p-5 shadow-sm border-l-4 border-red-400">
              <div className="text-3xl font-bold text-red-500">{criticalItems.length}</div>
              <div className="text-sm font-semibold text-zinc-700 mt-1">Critical Stock</div>
              <div className="text-xs text-zinc-400 mt-0.5">≤ 15 units — needs immediate restock</div>
              {criticalItems.length > 0 && (
                <div className="mt-3 text-xs text-zinc-500 space-y-0.5">
                  {(expandedSections.critical ? criticalItems : criticalItems.slice(0, 3)).map(m => (
                    <div key={m.id} className="truncate">• {m.name} <span className="text-red-400 font-semibold">({m.total_qty} {m.unit})</span></div>
                  ))}
                  {criticalItems.length > 3 && (
                    <button 
                      type="button"
                      onClick={() => toggleSection('critical')} 
                      className="text-zinc-400 hover:text-red-500 font-medium text-left mt-1 underline-offset-2 hover:underline focus:outline-none"
                    >
                      {expandedSections.critical ? 'Show less' : `+${criticalItems.length - 3} more…`}
                    </button>
                  )}
                </div>
              )}
            </div>
            <div className="flex-1 bg-white rounded-2xl p-5 shadow-sm border-l-4 border-green-400">
              <div className="text-3xl font-bold text-green-600">{balancedItems.length}</div>
              <div className="text-sm font-semibold text-zinc-700 mt-1">Balanced Stock</div>
              <div className="text-xs text-zinc-400 mt-0.5">16 – 100 units — stable</div>
              {balancedItems.length > 0 && (
                <div className="mt-3 text-xs text-zinc-500 space-y-0.5">
                  {(expandedSections.balanced ? balancedItems : balancedItems.slice(0, 3)).map(m => (
                    <div key={m.id} className="truncate">• {m.name} <span className="text-green-500 font-semibold">({m.total_qty} {m.unit})</span></div>
                  ))}
                  {balancedItems.length > 3 && (
                    <button 
                      type="button"
                      onClick={() => toggleSection('balanced')} 
                      className="text-zinc-400 hover:text-green-600 font-medium text-left mt-1 underline-offset-2 hover:underline focus:outline-none"
                    >
                      {expandedSections.balanced ? 'Show less' : `+${balancedItems.length - 3} more…`}
                    </button>
                  )}
                </div>
              )}
            </div>
            <div className="flex-1 bg-white rounded-2xl p-5 shadow-sm border-l-4 border-blue-400">
              <div className="text-3xl font-bold text-blue-600">{overstockItems.length}</div>
              <div className="text-sm font-semibold text-zinc-700 mt-1">Overstock</div>
              <div className="text-xs text-zinc-400 mt-0.5">&gt; 100 units — monitor waste</div>
              {overstockItems.length > 0 && (
                <div className="mt-3 text-xs text-zinc-500 space-y-0.5">
                  {(expandedSections.overstock ? overstockItems : overstockItems.slice(0, 3)).map(m => (
                    <div key={m.id} className="flex items-center justify-between gap-2 group">
                      <div className="truncate text-zinc-500">• {m.name} <span className="text-blue-500 font-semibold">({m.total_qty} {m.unit})</span></div>
                      <button 
                        type="button"
                        onClick={async () => {
                          if (isOffering === m.id) return
                          setIsOffering(m.id)
                          try {
                            const { error } = await supabase.from('transfer_requests').insert({
                              requesting_hotel_id: hotelId,
                              item_id: m.id,
                              target_quota_kg: m.total_qty,
                              status: 'OPEN',
                              request_type: 'OFFER'
                            })
                            if (error) throw error
                            toast.success(`📢 Offered all ${m.total_qty} ${m.unit} of ${m.name} surplus!`)
                          } catch (err: any) {
                            console.error('Offer error:', err)
                            toast.error(err.message || 'Failed to connect to server. Please try again.')
                          } finally {
                            setIsOffering(null)
                          }
                        }}
                        className="opacity-0 group-hover:opacity-100 px-2 py-0.5 bg-blue-50 text-blue-600 rounded-md hover:bg-blue-100 transition-all text-[10px] font-bold"
                      >
                        {isOffering === m.id ? 'Starting...' : 'OFFER'}
                      </button>
                    </div>
                  ))}
                  {overstockItems.length > 3 && (
                    <button 
                      onClick={() => toggleSection('overstock')} 
                      className="text-zinc-400 hover:text-blue-600 font-medium text-left mt-1 underline-offset-2 hover:underline focus:outline-none"
                    >
                      {expandedSections.overstock ? 'Show less' : `+${overstockItems.length - 3} more…`}
                    </button>
                  )}
                </div>
              )}
            </div>
            <div className="flex-1 bg-white rounded-2xl p-5 shadow-sm border-l-4 border-violet-400">
              <div className="text-3xl font-bold text-violet-600">
                {buffetTrays.filter((t: any) => t.current_quantity > 50).length}
              </div>
              <div className="text-sm font-semibold text-zinc-700 mt-1">Surplus Buffet</div>
              <div className="text-xs text-zinc-400 mt-0.5">&gt; 50 portions — share surplus</div>
              {buffetTrays.filter((t: any) => t.current_quantity > 50).length > 0 && (
                <div className="mt-3 text-xs text-zinc-500 space-y-2">
                  {(expandedSections.surplus ? buffetTrays.filter((t: any) => t.current_quantity > 50) : buffetTrays.filter((t: any) => t.current_quantity > 50).slice(0, 2)).map((t: any) => (
                    <div key={t.id} className="flex items-center justify-between gap-2 group">
                      <div className="truncate text-zinc-500 font-medium">• {t.menu_items?.name} <span className="text-violet-500 font-bold">({t.current_quantity})</span></div>
                      <button 
                        type="button"
                        onClick={async () => {
                          if (isOffering === t.id) return
                          setIsOffering(t.id)
                          try {
                            const { error } = await supabase.from('transfer_requests').insert({
                              requesting_hotel_id: hotelId,
                              item_id: t.menu_items?.id,
                              target_quota_kg: t.current_quantity,
                              status: 'OPEN',
                              request_type: 'OFFER'
                            })
                            if (error) throw error
                            toast.success(`📢 Shared ${t.current_quantity} portions of ${t.menu_items?.name}!`)
                          } catch (err: any) {
                            console.error('Share error:', err)
                            toast.error(err.message || 'Failed to connect to server. Please try again.')
                          } finally {
                            setIsOffering(null)
                          }
                        }}
                        className="px-2 py-1 bg-violet-600 text-white rounded-lg hover:bg-violet-700 transition-all text-[9px] font-black uppercase shadow-sm"
                      >
                        {isOffering === t.id ? '...' : 'Share'}
                      </button>
                    </div>
                  ))}
                  {buffetTrays.filter((t: any) => t.current_quantity > 50).length > 2 && (
                    <button 
                      onClick={() => toggleSection('surplus')} 
                      className="text-zinc-400 hover:text-violet-600 font-medium text-left mt-1 underline-offset-2 hover:underline focus:outline-none"
                    >
                      {expandedSections.surplus ? 'Show less' : `+${buffetTrays.filter((t: any) => t.current_quantity > 50).length - 2} more…`}
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </section>



        {/* Foodies Menu Section */}
        <section className="flex-1 flex flex-col min-h-0">
          <div className="flex items-center justify-between mb-4 shrink-0">
            <h2 className="text-2xl font-bold tracking-tight text-zinc-800">Foodies Menu</h2>
            <div className="flex gap-2">
              <button type="button" onClick={() => scrollContainer(categoriesScrollRef, 'left')} className="h-8 w-8 flex items-center justify-center rounded-full bg-white shadow-sm text-zinc-500 hover:bg-zinc-50 transition-colors"><ChevronLeft className="h-4 w-4" /></button>
              <button type="button" onClick={() => scrollContainer(categoriesScrollRef, 'right')} className="h-8 w-8 flex items-center justify-center rounded-full bg-white shadow-sm text-zinc-500 hover:bg-zinc-50 transition-colors"><ChevronRight className="h-4 w-4" /></button>
            </div>
          </div>

          {/* Categories */}
          <div ref={categoriesScrollRef} className="flex gap-4 mb-6 overflow-x-auto pb-2 hide-scrollbar snap-x shrink-0">
            {categories.map((cat, i) => (
              <button 
                key={i} 
                onClick={() => {
                  setActiveCategory(cat.name)
                  setSearchQuery('') // Clear search when switching categories
                }}
                className={`flex items-center gap-3 pr-4 pl-1.5 py-1.5 rounded-full transition-all whitespace-nowrap shadow-sm snap-start ${
                  activeCategory === cat.name && !searchQuery ? 'bg-white ring-2 ring-zinc-300' : 'bg-white/60 hover:bg-white'
                }`}
              >
                <img src={cat.img} className="w-10 h-10 rounded-full object-cover shadow-sm" alt={cat.name} />
                <div className="flex flex-col items-start text-sm">
                  <span className="font-bold text-zinc-800 leading-tight">{cat.name}</span>
                  <span className="text-xs text-zinc-400 font-medium leading-none">{cat.count} items</span>
                </div>
              </button>
            ))}
          </div>

          {/* Menu Grid */}
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4 overflow-y-auto pb-8 hide-scrollbar">
            {displayItems.length > 0 ? displayItems.map((item, i) => (
              <div key={item.id || i} className="bg-white rounded-3xl p-5 shadow-[0_2px_10px_-2px_rgba(0,0,0,0.05)] flex flex-col relative min-h-[260px]">
                <div className="mb-1">
                  <div className="font-semibold text-zinc-800 text-sm truncate pr-8">{item.name}</div>
                  <div className="text-[11px] font-medium text-zinc-400 line-clamp-2">{item.description}</div>
                </div>
                
                <div className="flex-1 flex justify-center items-center py-4">
                  <div className="w-[120px] h-[120px] rounded-full overflow-hidden shadow-lg mt-2 group-hover:scale-105 transition-transform">
                    <img src={getFoodImage(item.name, item.category)} className="w-full h-full object-cover" alt={item.name} />
                  </div>
                </div>

                <div className="flex justify-between items-center mt-auto">
                  <span className="font-bold text-green-600">
                    <span className="text-xs text-green-600/70 font-normal mr-1">₹</span>
                    {item.cost_per_kg}
                  </span>
                  <button 
                    type="button"
                    onClick={() => setSelectedItemForRecipe(item)}
                    className="h-10 w-10 bg-[#3B2A45] text-white flex items-center justify-center rounded-full hover:bg-[#2A1E31] transition-all shadow-lg active:scale-95"
                  >
                    <Plus className="h-5 w-5" />
                  </button>
                </div>
              </div>
            )) : (
              <div className="col-span-full h-40 flex items-center justify-center bg-white/50 rounded-3xl border border-dashed border-zinc-200">
                <span className="text-zinc-500 font-medium">No menu items found for &quot;{searchQuery}&quot;.</span>
              </div>
            )}
          </div>
        </section>

      </div>

      {/* Recipe & Stock Modal */}
      {selectedItemForRecipe && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm transition-all animate-in fade-in duration-200">
          <div 
            className="bg-white w-full max-w-lg rounded-[32px] overflow-hidden shadow-2xl animate-in zoom-in-95 slide-in-from-bottom-8 duration-300"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="relative h-48 bg-zinc-100">
              <img 
                src={getFoodImage(selectedItemForRecipe.name, selectedItemForRecipe.category)} 
                className="w-full h-full object-cover" 
                alt={selectedItemForRecipe.name} 
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent flex flex-col justify-end p-8">
                <h3 className="text-2xl font-black text-white leading-tight">{selectedItemForRecipe.name}</h3>
                <p className="text-white/70 text-sm font-medium">{selectedItemForRecipe.category} • {selectedItemForRecipe.cost_per_kg} / KG</p>
              </div>
              <button 
                type="button"
                onClick={() => setSelectedItemForRecipe(null)}
                className="absolute top-6 right-6 h-10 w-10 bg-white/20 backdrop-blur-md hover:bg-white/40 text-white flex items-center justify-center rounded-full transition-all"
              >
                <Plus className="h-5 w-5 rotate-45" />
              </button>
            </div>

            {/* Modal Content */}
            <div className="p-8">
              <div className="flex items-center justify-between mb-6">
                <h4 className="font-bold text-zinc-900 flex items-center gap-2">
                  <Utensils className="h-4 w-4 text-[#EF5A35]" />
                  Required Raw Materials
                </h4>
                <span className="text-xs font-bold text-zinc-400">STOCK STATUS</span>
              </div>

              <div className="space-y-3 max-h-[300px] overflow-y-auto pr-2 custom-scrollbar">
                {selectedItemForRecipe && initialRecipes
                  .filter((r: any) => r.menu_item_id === selectedItemForRecipe.id)
                  .map((recipe: any, idx: number) => {
                    const stock = rawMaterials.find(rm => rm.id === recipe.raw_material_id)
                    const currentQty = stock?.total_qty || 0
                    const isLow = currentQty <= 15
                    const isOut = currentQty === 0

                    return (
                      <div key={idx} className="flex items-center justify-between p-4 rounded-2xl bg-zinc-50 border border-zinc-100/50 hover:bg-zinc-100/50 transition-colors">
                        <div className="flex items-center gap-3">
                          <div className={`h-2 w-2 rounded-full ${isOut ? 'bg-red-500' : isLow ? 'bg-amber-500' : 'bg-emerald-500'}`} />
                          <div className="flex flex-col">
                            <span className="text-sm font-bold text-zinc-800">{recipe.raw_materials.name}</span>
                            <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">
                              {recipe.qty_required_per_kg} {recipe.raw_materials.unit} req. / KG
                            </span>
                          </div>
                        </div>
                        <div className="text-right">
                          <div className={`text-sm font-black ${isOut ? 'text-red-600' : isLow ? 'text-amber-600' : 'text-zinc-800'}`}>
                            {currentQty} {recipe.raw_materials.unit}
                          </div>
                          <div className="text-[10px] font-bold text-zinc-400 uppercase">Available</div>
                        </div>
                      </div>
                    )
                  })}
                
                {selectedItemForRecipe && initialRecipes.filter((r: any) => r.menu_item_id === selectedItemForRecipe.id).length === 0 && (
                  <div className="text-center py-8 text-zinc-400 font-medium italic text-sm">
                    No ingredient details available for this item.
                  </div>
                )}
              </div>
              <button 
                type="button"
                onClick={() => setSelectedItemForRecipe(null)}
                className="w-full mt-8 h-14 bg-zinc-900 text-white rounded-2xl font-bold hover:bg-zinc-800 transition-all shadow-xl active:scale-[0.98]"
              >
                Close Details
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Profile & Settings Modal */}
      {isProfileOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white w-full max-w-md rounded-[32px] overflow-hidden shadow-2xl animate-in zoom-in-95 slide-in-from-bottom-8 duration-300">
            <div className="p-8">
              <div className="flex justify-between items-center mb-8">
                <h3 className="text-xl font-black text-zinc-900">Profile Settings</h3>
                <button 
                  type="button"
                  onClick={() => setIsProfileOpen(false)}
                  className="h-10 w-10 flex items-center justify-center rounded-full bg-zinc-100 text-zinc-500 hover:bg-zinc-200 transition-colors"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="flex flex-col items-center mb-8">
                <div className="relative group">
                  <div className="w-28 h-28 rounded-3xl overflow-hidden shadow-xl border-4 border-white">
                    <img src={currentAvatar} className="w-full h-full object-cover" alt="Avatar" />
                    {isUploading && (
                      <div className="absolute inset-0 bg-black/40 backdrop-blur-[2px] flex items-center justify-center">
                        <Loader2 className="h-8 w-8 text-white animate-spin" />
                      </div>
                    )}
                  </div>
                  <label className="absolute -bottom-2 -right-2 h-10 w-10 bg-[#EF5A35] text-white flex items-center justify-center rounded-2xl cursor-pointer shadow-lg hover:bg-orange-600 transition-all hover:scale-105 active:scale-95">
                    <Camera className="h-5 w-5" />
                    <input 
                      type="file" 
                      className="hidden" 
                      accept="image/*"
                      disabled={isUploading}
                      onChange={async (e) => {
                        const file = e.target.files?.[0]
                        if (!file) return
                        
                        setIsUploading(true)
                        try {
                          const fileExt = file.name.split('.').pop()
                          const fileName = `${Math.random()}.${fileExt}`
                          const filePath = `avatars/${fileName}`

                          const { error: uploadError } = await supabase.storage
                            .from('avatars')
                            .upload(filePath, file)

                          if (uploadError) throw uploadError

                          const { data: { publicUrl } } = supabase.storage
                            .from('avatars')
                            .getPublicUrl(filePath)

                          const { error: updateError } = await supabase
                            .from('profiles')
                            .update({ avatar_url: publicUrl })
                            .eq('id', (await supabase.auth.getUser()).data.user?.id)

                          if (updateError) throw updateError
                          
                          setCurrentAvatar(publicUrl)
                        } catch (error) {
                          console.error('Error uploading avatar:', error)
                          alert('Failed to upload photo. Please try again.')
                        } finally {
                          setIsUploading(false)
                        }
                      }}
                    />
                  </label>
                </div>
                <h4 className="mt-4 text-xl font-bold text-zinc-900">{managerName}</h4>
                <p className="text-sm font-bold text-zinc-400 uppercase tracking-widest">{role}</p>
              </div>

              <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-zinc-50 border border-zinc-100">
                  <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider block mb-1">Display Name</label>
                  <p className="text-sm font-bold text-zinc-800">{managerName || `${role} - ${hotelName}`}</p>
                </div>
                <div className="p-4 rounded-2xl bg-zinc-50 border border-zinc-100">
                  <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider block mb-1">Email Address</label>
                  <p className="text-sm font-bold text-zinc-800">{managerEmail}</p>
                </div>
                <div className="p-4 rounded-2xl bg-zinc-50 border border-zinc-100 opacity-60">
                  <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider block mb-1">UID (User ID)</label>
                  <p className="text-sm font-bold text-zinc-800">{userId}</p>
                </div>
              </div>

              <div className="mt-8 flex gap-3">
                <button 
                  type="button"
                  onClick={() => {
                    toast.success('Profile settings saved successfully')
                    setIsProfileOpen(false)
                  }}
                  className="flex-1 h-14 bg-zinc-900 text-white rounded-2xl font-bold hover:bg-zinc-800 transition-all shadow-xl active:scale-[0.98]"
                >
                  Save Changes
                </button>
                <form action={logout} className="flex-1">
                  <button 
                    type="submit"
                    className="w-full h-14 bg-white border-2 border-zinc-100 text-zinc-500 rounded-2xl font-bold hover:bg-red-50 hover:text-red-600 hover:border-red-100 transition-all active:scale-[0.98]"
                  >
                    Logout
                  </button>
                </form>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
