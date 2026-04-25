'use client'

import React, { useState, useEffect, useMemo, useCallback } from 'react'
import { 
  Search, 
  Filter, 
  Plus, 
  Download, 
  Calendar as CalendarIcon, 
  MoreHorizontal,
  ChevronDown,
  Info,
  Clock,
  CheckCircle2,
  XCircle,
  Banknote,
  Users,
  X
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { createClient } from '@/lib/supabase/client'
import { addBooking, deleteBookings, generateDefaultTables } from './actions'
import { toast } from 'sonner'
import { LayoutGrid } from 'lucide-react'

interface Table {
  id: string
  table_number: number
  status: 'available' | 'occupied' | 'reserved'
  created_at: string
}

interface Booking {
  id: string
  guest_name: string
  table_id: string
  total_guests: number
  check_in: string
  check_out: string
  contact_number: string
  country: string
  id_number: string
  status: string
  created_at: string
  tables?: { table_number: number }
}

export default function BookingsClient({ 
  hotelId, 
  userId, 
  initialTables,
  initialBookings
}: { 
  hotelId: string | null; 
  userId: string | null;
  initialTables: Table[];
  initialBookings: Booking[];
}) {
  const DEMO_TABLES: Table[] = useMemo(() => Array.from({ length: 20 }, (_, i) => ({
    id: `demo-${i}`,
    table_number: i + 1,
    status: initialBookings.length === 0 ? 'available' : (i % 5 === 0 ? 'occupied' : i % 7 === 0 ? 'reserved' : 'available'),
    created_at: new Date().toISOString()
  })), [initialBookings])

  const [tables, setTables] = useState<Table[]>(initialTables.length > 0 ? initialTables : DEMO_TABLES)
  const [bookings, setBookings] = useState<Booking[]>(initialBookings)
  const [isGenerating, setIsGenerating] = useState(false)
  const isUsingDemoData = tables.some(t => t.id.startsWith('demo-'))
  const [searchTerm, setSearchTerm] = useState('')
  const [isAddModalOpen, setIsAddModalOpen] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [isDeleting, setIsDeleting] = useState(false)
  const [isMounted, setIsMounted] = useState(false)
  
  const getFlag = (country: string) => {
    const flags: { [key: string]: string } = {
      'India': '🇮🇳',
      'USA': '🇺🇸',
      'United States': '🇺🇸',
      'UK': '🇬🇧',
      'United Kingdom': '🇬🇧',
      'Germany': '🇩🇪',
      'France': '🇫🇷',
      'Italy': '🇮🇹',
      'Spain': '🇪🇸',
      'Canada': '🇨🇦',
      'Australia': '🇦🇺',
      'Japan': '🇯🇵',
      'China': '🇨🇳',
      'Russia': '🇷🇺',
      'Brazil': '🇧🇷',
      'UAE': '🇦🇪',
      'Dubai': '🇦🇪',
      'Singapore': '🇸🇬'
    }
    return flags[country] || '🏳️'
  }
  
  useEffect(() => {
    setIsMounted(true)
  }, [])

  // Sync state with props when server-side data changes (e.g. from revalidatePath)
  useEffect(() => {
    if (initialTables.length > 0) {
      setTables(initialTables)
    }
  }, [initialTables])

  useEffect(() => {
    setBookings(initialBookings)
  }, [initialBookings])
  
  const supabase = useMemo(() => createClient(), [])

  // Real-time sync logic for Tables
  const refreshTables = useCallback(async () => {
    if (!hotelId) return
    const { data } = await supabase
      .from('tables')
      .select('*')
      .eq('hotel_id', hotelId)
      .order('table_number')
      .order('id')
    if (data) setTables(data)
  }, [supabase, hotelId])

  // Real-time sync logic for Bookings
  const refreshBookings = useCallback(async () => {
    if (!hotelId) return
    const { data } = await supabase
      .from('bookings')
      .select('*, tables(table_number)')
      .eq('hotel_id', hotelId)
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
    if (data) setBookings(data)
  }, [supabase, hotelId])

  useEffect(() => {
    if (!hotelId) return
    
    // Subscribe to Tables
    const tableChannel = supabase
      .channel('bookings-tables-sync')
      .on('postgres_changes', { 
        event: '*', 
        schema: 'public', 
        table: 'tables',
        filter: `hotel_id=eq.${hotelId}`
      }, () => {
        refreshTables()
      })
      .subscribe()

    // Subscribe to Bookings
    const bookingChannel = supabase
      .channel('bookings-list-sync')
      .on('postgres_changes', { 
        event: '*', 
        schema: 'public', 
        table: 'bookings',
        filter: `hotel_id=eq.${hotelId}`
      }, () => {
        refreshBookings()
        refreshTables() // Booking often changes table status
      })
      .subscribe()

    return () => {
      supabase.removeChannel(tableChannel)
      supabase.removeChannel(bookingChannel)
    }
  }, [supabase, hotelId, refreshTables, refreshBookings])

  const filteredBookings = useMemo(() => {
    return bookings.filter(b => 
      b.guest_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (b.tables?.table_number?.toString() === searchTerm)
    )
  }, [bookings, searchTerm])

  const handleAddBooking = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setIsSubmitting(true)
    const formData = new FormData(e.currentTarget)
    
    const res = await addBooking(formData)
    if (res.success) {
      setIsAddModalOpen(false)
      // Manually trigger refresh for instant feedback
      await Promise.all([refreshBookings(), refreshTables()])
      toast.success('Booking added successfully!')
    } else {
      toast.error(res.error || 'Something went wrong')
    }
    setIsSubmitting(false)
  }

  // KPI Calculations based on LIVE data
  const stats = {
    booked: tables.filter(t => t.status === 'occupied').length,
    pending: tables.filter(t => t.status === 'reserved').length,
    available: tables.filter(t => t.status === 'available').length,
    revenue: 80000 
  }

  const handleGenerateTables = async () => {
    setIsGenerating(true)
    const res = await generateDefaultTables()
    if (res.success) {
      toast.success('Default table layout generated successfully!')
      // refreshTables() will be called by real-time subscription
    } else {
      toast.error(res.error || 'Failed to generate tables')
    }
    setIsGenerating(false)
  }

  return (
    <div className="space-y-8 animate-in fade-in duration-500" suppressHydrationWarning>
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-zinc-900">Bookings</h1>
          <p className="text-zinc-500 font-medium mt-1">Manage table reservations, cancellations, and booking activity</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex -space-x-2 mr-4">
            {[1, 2, 3].map(i => (
              <div key={i} className="w-10 h-10 rounded-full border-2 border-white bg-zinc-50 flex items-center justify-center overflow-hidden shadow-sm">
                <img src={`https://api.dicebear.com/7.x/big-smile/svg?seed=guest${i + 20}&backgroundColor=ff6b6b,4ecdc4,ffe66d,ff9f43,a29bfe`} alt="avatar" />
              </div>
            ))}
            <div className="w-10 h-10 rounded-full border-2 border-white bg-zinc-900 flex items-center justify-center text-[10px] text-white font-bold shadow-sm">
              +15
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Column: Table Status (LIVE GRID) */}
        <div className="lg:col-span-2 bg-white rounded-[2.5rem] p-8 border border-zinc-100 shadow-sm">
          <div className="flex items-center justify-between mb-8">
            <h2 className="text-xl font-bold text-zinc-900">Table Status</h2>
            <div className="flex items-center gap-2">
              {isUsingDemoData && (
                <Button 
                  onClick={handleGenerateTables}
                  disabled={isGenerating}
                  className="bg-orange-50 text-[#EF5A35] hover:bg-orange-100 border-none rounded-xl h-9 px-4 font-bold text-[11px] animate-pulse"
                >
                  <LayoutGrid className="h-3.5 w-3.5 mr-2" /> 
                  {isGenerating ? 'Generating...' : 'Setup Real Layout'}
                </Button>
              )}
              <Button variant="outline" size="sm" className="rounded-xl font-semibold border-zinc-200 text-xs">
                <Filter className="h-3.5 w-3.5 mr-2" /> Filter
              </Button>
              <Button variant="outline" size="sm" className="rounded-xl font-semibold border-zinc-200 text-xs gap-2">
                Today <ChevronDown className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-5 sm:grid-cols-7 md:grid-cols-10 gap-3" data-testid="table-status-grid">
            {tables.map(table => (
              <div 
                key={table.id}
                className={`aspect-square flex flex-col items-center justify-center rounded-xl text-sm font-bold transition-all cursor-pointer hover:scale-105 shadow-sm border ${
                  table.status === 'available' ? 'bg-[#10B981] text-white border-emerald-500' :
                  table.status === 'reserved' ? 'bg-[#EF4444] text-white border-red-500' :
                  table.status === 'occupied' ? 'bg-[#F97316] text-white border-orange-500' :
                  'bg-zinc-50 text-zinc-400 border-zinc-100'
                }`}
              >
                {table.table_number.toString().padStart(2, '0')}
              </div>
            ))}
          </div>

          {/* Legend */}
          <div className="flex flex-wrap items-center gap-6 mt-10 pt-6 border-t border-zinc-50" data-testid="status-legend">
            {[
              { label: 'Available', color: 'bg-[#10B981]' },
              { label: 'Reserved', color: 'bg-[#EF4444]' },
              { label: 'Occupied', color: 'bg-[#F97316]' },
            ].map(item => (
              <div key={item.label} className="flex items-center gap-2">
                <div className={`h-2.5 w-2.5 rounded-full ${item.color}`} />
                <span className="text-xs font-bold text-zinc-500">{item.label}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Right Column: Live Stats */}
        <div className="space-y-6">
          <div className="bg-white rounded-[2.5rem] p-8 border border-zinc-100 shadow-sm h-full">
            <div className="flex items-center justify-between mb-8">
              <div className="flex items-center gap-2 bg-emerald-50 px-3 py-1.5 rounded-full border border-emerald-100 shadow-sm shadow-emerald-50/50">
                <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse shadow-[0_0_8px_rgba(16,185,129,0.5)]" />
                <span className="text-[10px] font-bold text-emerald-700 uppercase tracking-widest">Live Status</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              {[
                { label: 'Available', val: stats.available, color: 'bg-emerald-50 text-emerald-600', icon: CheckCircle2 },
                { label: 'Reserved', val: stats.pending, color: 'bg-rose-50 text-rose-600', icon: XCircle },
                { label: 'Occupied', val: stats.booked, color: 'bg-orange-50 text-orange-600', icon: Clock },
                { label: 'Total Revenue', val: isMounted ? `₹${stats.revenue.toLocaleString('en-IN')}` : '₹...', color: 'bg-green-50 text-green-600', icon: Banknote },
              ].map(stat => (
                <div key={stat.label} className={`${stat.color.split(' ')[0]} rounded-3xl p-6 flex flex-col gap-4 border border-white/50 shadow-sm`}>
                  <div className={`w-10 h-10 rounded-2xl bg-white flex items-center justify-center shadow-sm`}>
                    <stat.icon className={`h-5 w-5 ${stat.color.split(' ')[1]}`} />
                  </div>
                  <div>
                    <div className="text-2xl font-bold tracking-tight text-black">{stat.val}</div>
                    <div className="text-[10px] font-bold opacity-70 uppercase tracking-wider mt-1 text-black">{stat.label}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Table Section */}
      <div className="bg-white rounded-[2.5rem] border border-zinc-100 shadow-sm overflow-hidden mb-24">
        <div className="p-8 pb-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <h2 className="text-xl font-bold text-zinc-900 shrink-0">Booking List</h2>
            
            <div className="flex flex-1 flex-col md:flex-row items-center gap-4 max-w-3xl">
              {selectedIds.length > 0 ? (
                <div className="flex items-center gap-3 w-full animate-in slide-in-from-top-4 duration-300">
                  <div className="text-sm font-bold bg-rose-50 text-rose-600 px-4 py-2 rounded-xl border border-rose-100">
                    {selectedIds.length} Selected
                  </div>
                  <Button 
                    variant="destructive"
                    onClick={async () => {
                        setIsDeleting(true)
                        
                        // 1. Identify which tables need to be reset
                        const deletedBookings = bookings.filter(b => selectedIds.includes(b.id))
                        const tableIdsToReset = deletedBookings.map(b => b.table_id).filter(Boolean)

                        // 2. Optimistic Update: Update local state immediately
                        const previousBookings = [...bookings]
                        const previousTables = [...tables]
                        
                        setBookings(prev => prev.filter(b => !selectedIds.includes(b.id)))
                        setTables(prev => prev.map(t => 
                          tableIdsToReset.includes(t.id) ? { ...t, status: 'available' } : t
                        ))
                        setSelectedIds([])

                        // 3. Fire the server action
                        const res = await deleteBookings(selectedIds)
                        
                        if (res.success) {
                          toast.success(`${selectedIds.length} bookings deleted!`)
                          // Final sync with server just to be sure
                          refreshBookings()
                          refreshTables()
                        } else {
                          // 4. Rollback on failure
                          setBookings(previousBookings)
                          setTables(previousTables)
                          toast.error(res.error || 'Failed to delete bookings')
                        }
                        setIsDeleting(false)
                    }}
                    disabled={isDeleting}
                    className="bg-rose-500 hover:bg-rose-600 text-white rounded-2xl h-12 px-6 font-bold shadow-lg shadow-rose-100 transition-all active:scale-95"
                  >
                    Delete Selected
                  </Button>
                  <Button 
                    variant="ghost" 
                    onClick={() => setSelectedIds([])}
                    className="rounded-xl font-bold text-zinc-400 hover:text-zinc-600"
                  >
                    Cancel
                  </Button>
                </div>
              ) : (
                <>
                  <div className="relative w-full">
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
                    <Input 
                      placeholder="Search table, Guest" 
                      className="pl-11 h-12 bg-zinc-50 border-none rounded-2xl font-medium text-sm focus-visible:ring-1 focus-visible:ring-zinc-200"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      data-testid="booking-search-input"
                    />
                  </div>
                  
                  <Button 
                    onClick={() => setIsAddModalOpen(true)}
                    className="bg-[#EF5A35] hover:bg-[#d44d2d] text-white rounded-2xl h-12 px-8 font-bold shadow-lg shadow-orange-200 shrink-0 transition-all active:scale-95"
                    data-testid="add-booking-button"
                  >
                    <Plus className="h-4 w-4 mr-2" /> Add Booking
                  </Button>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto px-4 pb-4">
          <table className="w-full text-left border-separate border-spacing-y-2 px-4 shadow-none" data-testid="bookings-table">
            <thead>
              <tr className="text-[11px] font-bold text-black uppercase tracking-widest">
                <th className="px-6 py-4">
                  <Input 
                    type="checkbox" 
                    className="w-4 h-4 rounded border-zinc-200"
                    checked={selectedIds.length === filteredBookings.length && filteredBookings.length > 0}
                    onChange={(e) => {
                      if (e.target.checked) {
                        setSelectedIds(filteredBookings.map(b => b.id))
                      } else {
                        setSelectedIds([])
                      }
                    }}
                  />
                </th>
                <th className="px-6 py-4">Guest Name</th>
                <th className="px-6 py-4 text-center">Table Number</th>
                <th className="px-6 py-4 text-center">Total Guest</th>
                <th className="px-6 py-4">Check In</th>
                <th className="px-6 py-4">Check Out</th>
                <th className="px-6 py-4">Contact Number</th>
                <th className="px-6 py-4">Country</th>
                <th className="px-6 py-4">ID Number</th>
              </tr>
            </thead>
            <tbody className="space-y-4 text-black font-semibold">
              {filteredBookings.map((booking) => (
                <tr key={booking.id} className="group bg-white hover:bg-zinc-50 transition-colors">
                  <td className="px-6 py-5 rounded-l-3xl border-t border-b border-l border-zinc-50">
                    <Input 
                      type="checkbox" 
                      className="w-4 h-4 rounded border-zinc-200"
                      checked={selectedIds.includes(booking.id)}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setSelectedIds(prev => [...prev, booking.id])
                        } else {
                          setSelectedIds(prev => prev.filter(id => id !== booking.id))
                        }
                      }}
                    />
                  </td>
                  <td className="px-6 py-5 border-t border-b border-zinc-50">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-zinc-50 flex items-center justify-center overflow-hidden border-2 border-white shadow-sm">
                        <img src={`https://api.dicebear.com/7.x/big-smile/svg?seed=${booking.id}&backgroundColor=ff6b6b,4ecdc4,ffe66d,ff9f43,a29bfe`} alt="avatar" className="w-full h-full object-cover" />
                      </div>
                      <span className="font-bold">{booking.guest_name}</span>
                    </div>
                  </td>
                  <td className="px-6 py-5 border-t border-b border-zinc-50 text-center">
                    <Badge className="bg-orange-50 text-[#EF5A35] hover:bg-orange-50 border-none font-bold px-3 py-1 rounded-lg">
                       Table {booking.tables?.table_number.toString().padStart(2, '0')}
                    </Badge>
                  </td>
                  <td className="px-6 py-5 border-t border-b border-zinc-50 text-center font-bold">
                    {booking.total_guests}
                  </td>
                  <td className="px-6 py-5 border-t border-b border-zinc-50">
                    <div className="bg-zinc-50 px-3 py-1.5 rounded-xl inline-block text-[13px] font-bold border border-zinc-100 whitespace-nowrap">
                      {booking.check_in}
                    </div>
                  </td>
                  <td className="px-6 py-5 border-t border-b border-zinc-50">
                    <div className="bg-zinc-50 px-3 py-1.5 rounded-xl inline-block text-[13px] font-bold border border-zinc-100 whitespace-nowrap">
                      {booking.check_out}
                    </div>
                  </td>
                  <td className="px-6 py-5 border-t border-b border-zinc-50 font-bold text-[13px] text-emerald-600 whitespace-nowrap">
                    {booking.contact_number}
                  </td>
                  <td className="px-6 py-5 border-t border-b border-zinc-50">
                    <div className="flex items-center gap-2 bg-zinc-50 pr-4 pl-2 py-1.5 rounded-xl w-fit border border-zinc-100 shadow-sm text-black whitespace-nowrap">
                       <span className="text-base leading-none translate-y-[-1px]">{getFlag(booking.country)}</span>
                       <span className="text-[13px] font-bold whitespace-nowrap">{booking.country}</span>
                    </div>
                  </td>
                  <td className="px-6 py-5 rounded-r-3xl border-t border-b border-r border-zinc-50 font-bold text-xs tabular-nums tracking-wide text-rose-600 whitespace-nowrap">
                    {booking.id_number}
                  </td>
                </tr>
              ))}
              {filteredBookings.length === 0 && (
                <tr>
                  <td colSpan={9} className="px-6 py-20 text-center text-zinc-400 font-medium bg-zinc-50/50 rounded-3xl">
                    No bookings found. Click "Add Booking" to get started.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Booking Modal (Drawer Style) */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-end animate-in fade-in duration-300">
          <div className="absolute inset-0 bg-black/20 backdrop-blur-sm" onClick={() => setIsAddModalOpen(false)} />
          <div className="relative w-full max-w-xl h-full bg-white shadow-2xl p-10 flex flex-col animate-in slide-in-from-right duration-500">
            <div className="flex items-center justify-between mb-10">
              <h3 className="text-2xl font-bold text-zinc-900">New Booking</h3>
              <Button variant="ghost" size="icon" onClick={() => setIsAddModalOpen(false)} className="rounded-full">
                <X className="h-6 w-6" />
              </Button>
            </div>

            <form onSubmit={handleAddBooking} className="flex-1 space-y-6 overflow-y-auto pr-2 custom-scrollbar">
              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-widest text-zinc-500">Guest Name</label>
                <Input name="guest_name" required placeholder="Full Name" className="h-14 rounded-2xl bg-zinc-50 border-none font-bold" data-testid="input-guest-name" />
              </div>

              <div className="grid grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label className="text-xs font-bold uppercase tracking-widest text-zinc-500">Table</label>
                  <select name="table_id" required className="w-full h-14 rounded-2xl bg-zinc-50 border-none px-4 font-bold appearance-none outline-none">
                    <option value="">Select Table</option>
                    {tables.filter(t => t.status === 'available').map(t => (
                      <option key={t.id} value={t.id}>Table {t.table_number.toString().padStart(2, '0')}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold uppercase tracking-widest text-zinc-500">Guests</label>
                  <Input name="total_guests" type="number" min="1" defaultValue="2" required className="h-14 rounded-2xl bg-zinc-50 border-none font-bold" data-testid="input-total-guests" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label className="text-xs font-bold uppercase tracking-widest text-zinc-500">Check In</label>
                  <Input name="check_in" placeholder="08:00 PM" required className="h-14 rounded-2xl bg-zinc-50 border-none font-bold" />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold uppercase tracking-widest text-zinc-500">Check Out</label>
                  <Input name="check_out" placeholder="09:30 PM" required className="h-14 rounded-2xl bg-zinc-50 border-none font-bold" data-testid="input-check-out" />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-widest text-zinc-500">Contact Number</label>
                <Input name="contact_number" placeholder="+91 98765 43210" required className="h-14 rounded-2xl bg-zinc-50 border-none font-bold" />
              </div>

              <div className="grid grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label className="text-xs font-bold uppercase tracking-widest text-zinc-500">Country</label>
                  <Input name="country" defaultValue="India" required className="h-14 rounded-2xl bg-zinc-50 border-none font-bold" />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold uppercase tracking-widest text-zinc-500">ID Number</label>
                  <Input name="id_number" placeholder="ID-0000" className="h-14 rounded-2xl bg-zinc-50 border-none font-bold" />
                </div>
              </div>

              <div className="pt-6">
                <Button 
                  type="submit" 
                  disabled={isSubmitting}
                  className="w-full bg-[#EF5A35] hover:bg-[#d44d2d] text-white rounded-2xl h-16 font-bold text-lg shadow-xl shadow-orange-100 transition-all active:scale-95"
                  data-testid="confirm-booking-button"
                >
                  {isSubmitting ? 'Confirming...' : 'Confirm Booking'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
