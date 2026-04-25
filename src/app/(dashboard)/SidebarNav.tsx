'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useState, useMemo, useCallback } from 'react'
import { LayoutDashboard, Calendar, Search, LogOut, Settings, AlertCircle, ShoppingBag, Grid, Utensils, Table2, BarChart3, Users, MessageSquare, ClipboardList, Hotel } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'

const navLinks = [
  { href: '/dashboard', label: 'Dashboard', icon: ShoppingBag },
  { href: '/buffet', label: 'Buffet Menu', icon: Grid },
  { href: '/requests', label: 'Requests', icon: Calendar },
  { href: '/bookings', label: 'Bookings', icon: ClipboardList },
  { href: '/team-hub', label: 'Team Hub', icon: MessageSquare },
  { href: '/staff', label: 'Staff & Users', icon: Users },
  { href: '/other-hotels', label: 'Other Hotels', icon: Hotel },
]

export default function SidebarNav({ hotelId, userId }: { hotelId: string | null; userId: string | null }) {
  const pathname = usePathname()
  const [incomingCount, setIncomingCount] = useState(0)
  const [lastSeenAt, setLastSeenAt] = useState<string | null>(null)
  const supabase = useMemo(() => createClient(), [])

  // Initialize lastSeenAt from localStorage on mount
  useEffect(() => {
    const saved = localStorage.getItem('requests_last_seen')
    if (saved) setLastSeenAt(saved)
  }, [])

  // Update lastSeenAt when visiting the requests page
  useEffect(() => {
    if (pathname.startsWith('/requests')) {
      const now = new Date().toISOString()
      setLastSeenAt(now)
      localStorage.setItem('requests_last_seen', now)
    }
  }, [pathname])

  const fetchCount = useCallback(async () => {
    if (!userId) return
    
    let query = supabase
      .from('transfer_requests')
      .select('id', { count: 'exact' })
      .neq('requesting_hotel_id', hotelId)
      .eq('status', 'OPEN')
    
    if (lastSeenAt) {
      query = query.gt('created_at', lastSeenAt)
    }

    const { count } = await query
    setIncomingCount(count ?? 0)
  }, [userId, supabase, lastSeenAt])

  useEffect(() => {
    if (!userId) return
    fetchCount()

    // Subscribe to real-time changes
    const channel = supabase
      .channel('sidebar-incoming-requests')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'transfer_requests' }, () => {
        fetchCount()
      })
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [hotelId, supabase, fetchCount])

  return (
    <nav className="flex flex-col gap-1.5 px-4 w-full">
      {navLinks.map((link) => {
        const isActive = pathname === link.href
        const Icon = link.icon
        const showBadge = link.href === '/requests' && incomingCount > 0 && !isActive

        return (
          <Link
            key={link.href}
            href={link.href}
            className={`h-[46px] w-full px-4 flex items-center rounded-xl transition-all gap-4 group relative overflow-hidden ${
              isActive
                ? 'bg-white text-zinc-900 shadow-sm ring-1 ring-zinc-200/50'
                : 'text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100'
            }`}
          >
            <Icon className={`h-5 w-5 shrink-0 transition-transform group-hover:scale-110 ${isActive ? 'text-[#EF5A35]' : 'text-zinc-400 group-hover:text-zinc-900'}`} />
            <span className={`font-medium text-sm transition-all ${isActive ? 'translate-x-0.5 font-bold' : 'group-hover:translate-x-0.5'}`}>
              {link.label}
            </span>
            {showBadge && (
              <span className="ml-auto mr-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 text-white text-[10px] font-bold px-1 animate-pulse shadow-sm">
                {incomingCount}
              </span>
            )}
            {isActive && (
              <div className="absolute right-0 top-0 bottom-0 w-1 bg-[#EF5A35] rounded-l-full shadow-[0_0_8px_rgba(239,90,53,0.4)]"></div>
            )}
            {!isActive && (
              <div className="absolute left-0 bottom-0 top-0 w-0 bg-zinc-200 group-hover:w-1 transition-all duration-300"></div>
            )}
          </Link>
        )
      })}
    </nav>
  )
}
