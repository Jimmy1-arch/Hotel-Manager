import Link from 'next/link'
import { LayoutDashboard, Calendar, Search, LogOut, Settings, AlertCircle, ShoppingBag, Users, Grid, Utensils, Table2 } from 'lucide-react'
import SidebarNav from './SidebarNav'
import SidebarBottom from './SidebarBottom'
import SidebarSearch from './SidebarSearch'
import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { getCachedProfile } from '@/services/profiles'

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient()
  
  // Fetch user and profile in parallel
  // Optimized: Single getUser call
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  // Use cached profile fetch
  const userData = await getCachedProfile(user.id)

  if (!userData) {
    // Return early if no profile exists for this authenticated user
    return (
      <div className="flex h-screen w-full items-center justify-center bg-zinc-50 p-6">
        <div className="max-w-md w-full bg-white rounded-3xl p-8 shadow-xl border border-zinc-100 text-center">
          <div className="h-16 w-16 bg-red-100 rounded-2xl flex items-center justify-center text-red-600 mx-auto mb-6">
            <AlertCircle className="h-8 w-8" />
          </div>
          <h1 className="text-2xl font-bold text-zinc-900 mb-2">Profile Not Found</h1>
          <p className="text-zinc-500 mb-8">
             You are logged in, but we couldn't find a profile record for your account in the database. 
             If you were added manually, please contact your administrator.
          </p>
          <form action={async () => {
            'use server'
            const sb = await createClient()
            await sb.auth.signOut()
            redirect('/login')
          }}>
            <button type="submit" className="w-full h-12 bg-zinc-900 text-white rounded-xl font-bold hover:bg-zinc-800 transition-all">
              Sign Out & Try Again
            </button>
          </form>
        </div>
      </div>
    )
  }

  const hotelId = userData?.hotel_id ?? null
  
  // Extract hotel name - PostgREST joins can sometimes be an array or object
  const hotelsData = (userData as any)?.hotels
  const hotelName = Array.isArray(hotelsData) 
    ? hotelsData[0]?.name 
    : (hotelsData as any)?.name || 'Independent Hotel'
    
  // Map 'hm' to 'Manager' for display
  const rawRole = userData?.role || 'Manager'
  const displayRole = rawRole === 'hm' ? 'Manager' : rawRole

  return (
    <div className="flex min-h-screen bg-[#f8f9fa]">
      {/* Expanded Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-10 w-64 flex-col bg-[#fbfcfe] border-r border-zinc-200/50 sm:flex hidden py-6 justify-between overflow-y-auto">
        <div className="flex flex-col w-full">
          {/* Logo Section */}
          <Link href="/dashboard" className="flex items-center gap-3 px-6 mb-8 hover:opacity-80 transition-opacity cursor-pointer">
            <div className="w-10 h-10 bg-[#EF5A35] rounded-xl shrink-0 flex items-center justify-center shadow-sm text-white">
              <Utensils className="h-5 w-5" />
            </div>
            <span className="font-bold text-2xl text-zinc-900 tracking-tight">Dashboard</span>
          </Link>

          {/* Search Section */}
          <SidebarSearch />

          {/* Navigation Links */}
          <SidebarNav hotelId={hotelId} userId={user.id} />
        </div>

        {/* Bottom Menu */}
        <div className="flex flex-col gap-1.5 px-4 w-full">
          <SidebarBottom />
          
          <div className="h-px w-full bg-zinc-200 my-2 rounded-full"></div>

          <form action={async () => {
            'use server'
            const sb = await createClient()
            await sb.auth.signOut()
            redirect('/login')
          }}>
            <button suppressHydrationWarning type="submit" className="h-[46px] w-full px-4 flex items-center rounded-xl text-zinc-900 hover:text-red-600 hover:bg-red-50 transition-all gap-4 text-left w-full">
              <LogOut className="h-5 w-5 shrink-0" />
              <span className="font-bold text-sm">Log Out</span>
            </button>
          </form>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 sm:pl-64 flex flex-col min-h-screen">
        <div className="flex-1 w-full">
          {children}
        </div>
      </main>
    </div>
  )
}
