'use client'

import { useState, useTransition, useEffect, useCallback, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { Search, Plus, ChefHat, UserPlus, HardHat, Phone, Mail, CookingPot, UserCheck, Users, X, Loader2 } from 'lucide-react'
import { addStaffMember } from './actions'
import { createClient } from '@/lib/supabase/client'

interface StaffMember {
  id: string
  name?: string
  full_name?: string
  email?: string
  role: string
  phone_number?: string
  status?: string
  avatar_url?: string
}

interface StaffClientProps {
  hotelName: string
  initialManagers: StaffMember[]
  initialStaff: StaffMember[]
  initialRunners: StaffMember[]
  hotelId: string
  userId: string
  isRM?: boolean
  hotels?: { id: string; name: string }[]
}

const getRoleBadgeColor = (type: 'head_chef' | 'cook' | 'floor_staff') => {
  switch (type) {
    case 'head_chef': return 'bg-orange-50 text-orange-700 border-orange-100'
    case 'cook': return 'bg-amber-50 text-amber-700 border-amber-100'
    case 'floor_staff': return 'bg-blue-50 text-blue-700 border-blue-100'
    default: return 'bg-zinc-50 text-zinc-600 border-zinc-100'
  }
}

const StaffCard = ({ member, type, isRM }: { member: StaffMember, type: 'head_chef' | 'cook' | 'floor_staff', isRM?: boolean }) => {
  const hotelName = (member as any)?.hotels?.name || (member as any)?.current_hotels?.name
  
  return (
    <div className="bg-white rounded-2xl p-5 shadow-sm border border-zinc-100 hover:shadow-md transition-all group relative">
      <div className="flex items-start gap-4">
        {member.avatar_url ? (
          <div className="h-14 w-14 shrink-0 rounded-full overflow-hidden shadow-sm group-hover:shadow-md transition-all ring-2 ring-white">
            <img src={member.avatar_url} alt={member.name || member.full_name} className="w-full h-full object-cover" />
          </div>
        ) : (
          <div className={`h-14 w-14 shrink-0 rounded-full flex items-center justify-center text-lg font-bold shadow-inner ${
            type === 'head_chef' ? 'bg-orange-100 text-orange-600' : 
            type === 'cook' ? 'bg-amber-100 text-amber-600' : 
            'bg-blue-100 text-blue-600'
          }`}>
            {(member.name ?? member.full_name ?? '?')[0]}
          </div>
        )}
        
        <div className="flex-1 min-w-0 pt-0.5">
          <div className="flex flex-col">
            <h3 className="font-bold text-zinc-900 truncate pr-4">{member.name ?? member.full_name}</h3>
            {isRM && hotelName && (
              <span className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider -mt-0.5 mb-1">{hotelName}</span>
            )}
          </div>
          <div className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border mt-0.5 mb-2.5 ${getRoleBadgeColor(type)}`}>
            {(member.role || type.replace('_', ' ')).toUpperCase()}
          </div>
          
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-[11px] font-medium text-zinc-500 whitespace-nowrap">
              <Mail className="h-3 w-3 shrink-0" />
              <span className="truncate">{member.email || 'No email provided'}</span>
            </div>
            <div className="flex items-center gap-2 text-[11px] font-medium text-zinc-500 whitespace-nowrap">
              <Phone className="h-3 w-3 shrink-0" />
              <span>{member.phone_number || 'No phone number'}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

const EmptySectionPlaceholder = ({ message, icon: Icon }: { message: string, icon: React.ElementType }) => (
  <div className="flex flex-col items-center justify-center py-12 bg-white rounded-2xl border border-dashed border-zinc-200 shadow-sm">
    <Icon className="h-8 w-8 text-zinc-300 mb-3" />
    <p className="text-zinc-500 font-medium text-sm">{message}</p>
  </div>
)


export default function StaffClient({ 
  hotelName, 
  initialManagers, 
  initialStaff, 
  initialRunners,
  hotelId,
  userId,
  isRM = false,
  hotels = []
}: StaffClientProps) {
  const router = useRouter()
  const [searchQuery, setSearchQuery] = useState('')
  const [isAddStaffOpen, setIsAddStaffOpen] = useState(false)
  const [isPending, startTransition] = useTransition()
  const [errorMsg, setErrorMsg] = useState('')
  
  const [managers, setManagers] = useState(initialManagers)
  const [staff, setStaff] = useState(initialStaff)
  const [runners, setRunners] = useState(initialRunners)
  
  const supabase = useMemo(() => createClient(), [])

  const refreshData = useCallback(async () => {
    let mQuery = supabase.from('profiles').select('id, full_name, email, role, phone_number, hotel_id, avatar_url, hotels(name)')
    if (!isRM) mQuery = mQuery.eq('hotel_id', hotelId)
    
    let sQuery = supabase.from('staff').select('id, full_name, email, role, hotel_id, avatar_url, phone_number, hotels(name)')
    if (!isRM) sQuery = sQuery.eq('hotel_id', hotelId)

    let rQuery = supabase.from('runners').select('*, hotels:current_hotel_id(name)')
    if (!isRM) rQuery = rQuery.eq('current_hotel_id', hotelId)

    const [
      { data: m },
      { data: s },
      { data: r }
    ] = await Promise.all([mQuery, sQuery, rQuery])

    if (m) setManagers(m)
    if (s) setStaff(s)
    if (r) setRunners(r)
  }, [supabase, hotelId, isRM])

  useEffect(() => {
    const channel = supabase
      .channel('staff-realtime-v2')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'staff' }, refreshData)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, refreshData)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'runners' }, refreshData)
      .subscribe()

    return () => { supabase.removeChannel(channel) }
  }, [supabase, refreshData])

  const handleAddStaff = async (formData: FormData) => {
    setErrorMsg('')
    const res = await addStaffMember(formData)
    if (res?.error) {
      setErrorMsg(res.error)
    } else {
      setIsAddStaffOpen(false)
      // Transition not needed since real-time will handle it, but keeping for robustness
      startTransition(() => {
        router.refresh()
      })
    }
  }

  // Mock Data with Unsplash Portraits
  const mockHeadChefs: StaffMember[] = [
    { id: 'mock-1', name: 'Sanjeev Kapoor', email: 'sanjeev.k@hotel.com', role: 'Head Chef', phone_number: '+91 98765 43210', avatar_url: 'https://images.unsplash.com/photo-1583394838336-acd977736f90?w=400&h=400&fit=crop&auto=format' },
    { id: 'mock-2', name: 'Gordon Ramsay', email: 'gordon.r@hotel.com', role: 'Executive Chef', phone_number: '+44 7700 900077', avatar_url: '/gordon_ramsay.png' },
  ]

  const mockCooks: StaffMember[] = [
    { id: 'mock-3', name: 'Vikas Khanna', email: 'vikas.k@hotel.com', role: 'Senior Cook', phone_number: '+91 98765 43211', avatar_url: 'https://images.unsplash.com/photo-1577219491135-ce391730fb2c?w=400&h=400&fit=crop&auto=format' },
    { id: 'mock-4', name: 'Alina Smith', email: 'alina.s@hotel.com', role: 'Pasta Chef', phone_number: '+1 555-0103', avatar_url: '/alina_smith.png' },
    { id: 'mock-8', name: 'Mei Lin', email: 'mei.l@hotel.com', role: 'Sous Chef', phone_number: '+1 555-0104', avatar_url: '/mei_lin.png' },
  ]

  const mockFloorStaff: StaffMember[] = [
    { id: 'mock-5', name: 'Sarah Jenkins', email: 'sarah.j@hotel.com', role: 'Floor Manager', phone_number: '+1 555-0100', avatar_url: 'https://images.unsplash.com/photo-1573497019940-1c28c88b4f3e?w=400&h=400&fit=crop&auto=format' },
    { id: 'mock-6', name: 'Mike Ross', email: 'mike.r@hotel.com', role: 'Senior Waiter', phone_number: '+1 555-0101', avatar_url: '/mike_ross.png' },
    { id: 'mock-7', name: 'Rachel Zane', email: 'rachel.z@hotel.com', role: 'Hostess', phone_number: '+1 555-0102', avatar_url: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=400&h=400&fit=crop&auto=format' },
  ]

  // Consolidate DB staff
  const dbStaff = [...managers, ...staff, ...runners]
  
  const filterList = (list: StaffMember[], query: string) => {
    return list.filter(s => 
      (s.name ?? s.full_name ?? '').toLowerCase().includes(query) || 
      (s.email || '').toLowerCase().includes(query) ||
      (s.role || '').toLowerCase().includes(query)
    )
  }

  // Filter DB Staff
  const searchedDbStaff = filterList(dbStaff, searchQuery.toLowerCase())

  // Assign Categories securely
  let headChefs = searchedDbStaff.filter(s => {
    const r = (s.role || '').toLowerCase()
    return r.includes('head') || r === 'km' || r.includes('kitchen manager') || r.includes('executive chef')
  })
  // Fallback to beautiful mock UI if DB is empty for this category
  if (headChefs.length === 0) headChefs = filterList(mockHeadChefs, searchQuery.toLowerCase())

  let cooks = searchedDbStaff.filter(s => {
    const r = (s.role || '').toLowerCase()
    return (r.includes('cook') || r.includes('chef') || r.includes('kitchen staff')) && !headChefs.includes(s)
  })
  if (cooks.length === 0) cooks = filterList(mockCooks, searchQuery.toLowerCase())

  let floorStaff = searchedDbStaff.filter(s => {
    const r = (s.role || '').toLowerCase()
    return r.includes('floor') || r === 'fs' || r.includes('waiter') || r.includes('server') || r.includes('host')
  })
  if (floorStaff.length === 0) floorStaff = filterList(mockFloorStaff, searchQuery.toLowerCase())




  return (
    <div className="flex w-full gap-8 h-full bg-[#f8f9fa] text-zinc-900 font-sans p-8 rounded-l-3xl overflow-y-auto custom-scrollbar">
      <div className="w-full max-w-7xl mx-auto space-y-8 pb-12">
        
        {/* Header Section */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 px-1">
          <header className="flex flex-col gap-2">
            <h1 className="text-3xl font-bold tracking-tight text-zinc-900">Staff & Users</h1>
            <p className="text-zinc-500 font-medium">Manage your hotel&apos;s culinary and floor teams.</p>
          </header>

          <div className="flex items-center gap-3">
            <div className="relative">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
              <input 
                type="text" 
                placeholder="Search staff..." 
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10 pr-4 h-11 w-64 rounded-xl border border-zinc-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#EF5A35]/20 focus:border-[#EF5A35] transition-all shadow-sm"
                data-testid="staff-search-input"
              />
            </div>
            <button 
              onClick={() => setIsAddStaffOpen(true)}
              className="h-11 px-4 flex items-center gap-2 rounded-xl bg-[#3B2A45] text-white text-sm font-bold shadow-md hover:bg-[#2A1E31] transition-all active:scale-95"
              data-testid="add-staff-button"
            >
              <Plus className="h-4 w-4" />
              <span>Add Staff</span>
            </button>
          </div>
        </div>

        <div className="space-y-10 mt-8">
          
          {/* Head Chef Section */}
          <section>
            <div className="flex items-center gap-3 mb-5 px-1">
              <div className="p-2 bg-orange-100 rounded-lg text-orange-600 shadow-sm border border-orange-200/50">
                <ChefHat className="h-5 w-5" />
              </div>
              <h2 className="text-xl font-bold text-zinc-900 tracking-tight">Head Chef & Culinary Leadership</h2>
              <span className="ml-auto flex h-6 px-2.5 items-center justify-center rounded-full bg-zinc-100 text-zinc-600 text-[10px] font-black tracking-wider border border-zinc-200 shadow-sm">
                {headChefs.length}
              </span>
            </div>
            
            {headChefs.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {headChefs.map(s => <StaffCard key={s.id} member={s} type="head_chef" isRM={isRM} />)}
              </div>
            ) : (
              <EmptySectionPlaceholder 
                message={searchQuery ? "No head chefs match your search." : "No Head Chef assigned to this location yet."} 
                icon={ChefHat} 
              />
            )}
          </section>

          {/* Cooks Section */}
          <section>
            <div className="flex items-center gap-3 mb-5 px-1">
              <div className="p-2 bg-amber-100 rounded-lg text-amber-600 shadow-sm border border-amber-200/50">
                <CookingPot className="h-5 w-5" />
              </div>
              <h2 className="text-xl font-bold text-zinc-900 tracking-tight">Cooks & Kitchen Staff</h2>
              <span className="ml-auto flex h-6 px-2.5 items-center justify-center rounded-full bg-zinc-100 text-zinc-600 text-[10px] font-black tracking-wider border border-zinc-200 shadow-sm">
                {cooks.length}
              </span>
            </div>
            
            {cooks.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {cooks.map(s => <StaffCard key={s.id} member={s} type="cook" isRM={isRM} />)}
              </div>
            ) : (
              <EmptySectionPlaceholder 
                message={searchQuery ? "No cooks match your search." : "No cooks assigned to this kitchen currently."} 
                icon={CookingPot} 
              />
            )}
          </section>

          {/* Floor Staff Section */}
          <section>
            <div className="flex items-center gap-3 mb-5 px-1">
              <div className="p-2 bg-blue-100 rounded-lg text-blue-600 shadow-sm border border-blue-200/50">
                <UserCheck className="h-5 w-5" />
              </div>
              <h2 className="text-xl font-bold text-zinc-900 tracking-tight">Floor Staff & Servers</h2>
              <span className="ml-auto flex h-6 px-2.5 items-center justify-center rounded-full bg-zinc-100 text-zinc-600 text-[10px] font-black tracking-wider border border-zinc-200 shadow-sm">
                {floorStaff.length}
              </span>
            </div>
            
            {floorStaff.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {floorStaff.map(s => <StaffCard key={s.id} member={s} type="floor_staff" isRM={isRM} />)}
              </div>
            ) : (
              <EmptySectionPlaceholder 
                message={searchQuery ? "No floor staff match your search." : "No floor staff members assigned yet."} 
                icon={Users} 
              />
            )}
          </section>

        </div>
      </div>

      {isAddStaffOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-900/40 backdrop-blur-sm transition-opacity">
          <div className="bg-white rounded-3xl w-full max-w-md shadow-2xl overflow-hidden border border-zinc-100 flex flex-col max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-6 border-b border-zinc-100 bg-zinc-50/50 sticky top-0 bg-white z-10">
              <div>
                <h2 className="text-xl font-bold text-zinc-900">Add New Staff</h2>
                <p className="text-xs text-zinc-500 font-medium mt-1">Enter details to invite them to your team.</p>
              </div>
              <button 
                onClick={() => setIsAddStaffOpen(false)}
                className="p-2 rounded-full hover:bg-zinc-200 text-zinc-400 hover:text-zinc-700 transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            
            <form action={handleAddStaff} className="p-6 flex flex-col gap-4">
              {errorMsg && (
                <div className="p-3 bg-red-50 border border-red-100 text-red-600 text-sm font-semibold rounded-xl">
                  {errorMsg}
                </div>
              )}
              
              <div className="space-y-1.5">
                <label className="text-sm font-bold text-zinc-700">Full Name</label>
                <input 
                  type="text" 
                  name="name"
                  required
                  placeholder="e.g. Gordon Ramsay"
                  className="w-full h-11 px-3 border border-zinc-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#EF5A35]/20 focus:border-[#EF5A35] text-sm"
                  data-testid="staff-name-input"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-bold text-zinc-700">Email Address</label>
                <input 
                  type="email" 
                  name="email"
                  required
                  placeholder="name@hotel.com"
                  className="w-full h-11 px-3 border border-zinc-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#EF5A35]/20 focus:border-[#EF5A35] text-sm"
                  data-testid="staff-email-input"
                />
              </div>

              {isRM && (
                <div className="space-y-1.5">
                  <label className="text-sm font-bold text-zinc-700">Hotel Assignment</label>
                  <select 
                    name="hotel_id"
                    required
                    className="w-full h-11 px-3 border border-zinc-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#EF5A35]/20 focus:border-[#EF5A35] text-sm bg-white"
                  >
                    <option value="">Select a hotel...</option>
                    {hotels.map(h => (
                      <option key={h.id} value={h.id}>{h.name}</option>
                    ))}
                  </select>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-sm font-bold text-zinc-700">Avatar Image URL (Optional)</label>
                <input 
                  type="url" 
                  name="avatar_url"
                  placeholder="https://images.unsplash.com/..."
                  className="w-full h-11 px-3 border border-zinc-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#EF5A35]/20 focus:border-[#EF5A35] text-sm"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-bold text-zinc-700">Phone Number (Optional)</label>
                <input 
                  type="tel" 
                  name="phone_number"
                  placeholder="+1 (555) 000-0000"
                  className="w-full h-11 px-3 border border-zinc-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#EF5A35]/20 focus:border-[#EF5A35] text-sm"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-bold text-zinc-700">Role & Department</label>
                <select 
                  name="role"
                  required
                  className="w-full h-11 px-3 border border-zinc-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#EF5A35]/20 focus:border-[#EF5A35] text-sm bg-white"
                  data-testid="staff-role-select"
                >
                  <option value="">Select a role...</option>
                  <optgroup label="Culinary Leadership">
                    <option value="Executive Chef">Executive Chef</option>
                    <option value="Head Chef">Head Chef</option>
                    <option value="Kitchen Manager">Kitchen Manager</option>
                  </optgroup>
                  <optgroup label="Kitchen Staff">
                    <option value="Sous Chef">Sous Chef</option>
                    <option value="Senior Cook">Senior Cook</option>
                    <option value="Line Cook">Line Cook</option>
                    <option value="Pastry Chef">Pastry Chef</option>
                  </optgroup>
                  <optgroup label="Floor Staff">
                    <option value="Floor Manager">Floor Manager</option>
                    <option value="Senior Waiter">Senior Waiter</option>
                    <option value="Hostess">Hostess</option>
                    <option value="Server">Server</option>
                  </optgroup>
                </select>
              </div>

              <div className="mt-4 flex gap-3 pb-2">
                <button 
                  type="button"
                  onClick={() => setIsAddStaffOpen(false)}
                  className="flex-1 h-12 text-sm font-bold text-zinc-600 bg-zinc-100 hover:bg-zinc-200 rounded-xl transition-colors"
                >
                  Cancel
                </button>
                <button 
                  type="submit"
                  disabled={isPending}
                  className="flex-1 h-12 text-sm font-bold text-white bg-[#EF5A35] hover:bg-[#d94a28] rounded-xl transition-colors shadow-md disabled:opacity-70 flex justify-center items-center"
                  data-testid="staff-save-button"
                >
                  {isPending ? <Loader2 className="h-5 w-5 animate-spin" /> : "Save Staff"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
