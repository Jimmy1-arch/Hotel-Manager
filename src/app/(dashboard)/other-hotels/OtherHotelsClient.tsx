'use client'
// Force re-index for module resolution

import React, { useState, useMemo, useEffect, useRef } from 'react'
import dynamic from 'next/dynamic'
import { Search, MapPin, Star, Phone, Navigation, Info, List, Map as MapIcon, ChevronRight } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
// Single dynamic import for the consolidated Map component
const HotelMap = dynamic(() => import('./HotelMap'), { 
  ssr: false,
  loading: () => (
    <div className="w-full h-full bg-zinc-50 flex items-center justify-center">
      <div className="flex flex-col items-center gap-4">
        <div className="w-12 h-12 border-4 border-zinc-200 border-t-zinc-900 rounded-full animate-spin" />
        <p className="text-sm font-bold text-zinc-500 tracking-widest uppercase">Initializing Map Hub...</p>
      </div>
    </div>
  )
})

interface Hotel {
  id: string
  name: string
  latitude: number
  longitude: number
  address: string
  contact_number: string
  rating?: number
  price?: number
}

export default function OtherHotelsClient({ initialHotels }: { initialHotels: Hotel[] }) {
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedHotel, setSelectedHotel] = useState<Hotel | null>(null)
  const [viewMode, setViewMode] = useState<'split' | 'map' | 'list'>('split')
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  // Add mock data for rating and price
  const hotelsWithDetails = useMemo(() => {
    return initialHotels.map(h => ({
      ...h,
      rating: h.rating || parseFloat((Math.random() * (5 - 3.8) + 3.8).toFixed(1)),
      price: h.price || Math.floor(Math.random() * (12000 - 3500) + 3500)
    }))
  }, [initialHotels])

  const filteredHotels = useMemo(() => {
    return hotelsWithDetails.filter(h => 
      h.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
      (h.address && h.address.toLowerCase().includes(searchQuery.toLowerCase()))
    )
  }, [hotelsWithDetails, searchQuery])

  const mapCenter: [number, number] = useMemo(() => {
    if (selectedHotel) return [selectedHotel.latitude, selectedHotel.longitude]
    if (filteredHotels.length > 0) {
      const avgLat = filteredHotels.reduce((sum, h) => sum + h.latitude, 0) / filteredHotels.length
      const avgLng = filteredHotels.reduce((sum, h) => sum + h.longitude, 0) / filteredHotels.length
      return [avgLat, avgLng]
    }
    return [20.5937, 78.9629] // Default center of India if no hotels
  }, [selectedHotel, filteredHotels])

  if (!mounted) return null

  return (
    <div className="flex flex-col h-full bg-[#f8f9fa] rounded-l-3xl overflow-hidden">
      {/* Header Section */}
      <header className="p-8 pb-4 bg-white/50 backdrop-blur-sm shrink-0">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-6">
          <div>
            <h1 className="text-3xl font-bold text-zinc-900 tracking-tight">Other Hotels</h1>
            <p className="text-zinc-500 font-medium">Explore and connect with nearby enterprise partner hotels.</p>
          </div>
          
          <div className="flex items-center gap-2 p-1 bg-zinc-100 rounded-2xl border border-zinc-200 shadow-sm">
            <button 
              onClick={() => setViewMode('split')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${viewMode === 'split' ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-500 hover:text-zinc-900'}`}
            >
              <Info className="h-3.5 w-3.5" /> Split View
            </button>
            <button 
              onClick={() => setViewMode('map')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${viewMode === 'map' ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-500 hover:text-zinc-900'}`}
            >
              <MapIcon className="h-3.5 w-3.5" /> Map View
            </button>
            <button 
              onClick={() => setViewMode('list')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${viewMode === 'list' ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-500 hover:text-zinc-900'}`}
            >
              <List className="h-3.5 w-3.5" /> List View
            </button>
          </div>
        </div>

        <div className="relative max-w-2xl">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-zinc-400" />
          <Input 
            placeholder="Search hotel names, addresses, or regions..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="h-14 pl-12 pr-4 bg-white border-zinc-200/50 rounded-2xl shadow-sm focus-visible:ring-zinc-400"
          />
        </div>
      </header>

      <div className="flex-1 flex overflow-hidden">
        {/* List View Side Panel */}
        {(viewMode === 'split' || viewMode === 'list') && (
          <div className={`${viewMode === 'list' ? 'w-full' : 'w-1/3'} overflow-y-auto p-6 pt-2 space-y-4 custom-scrollbar bg-white/30`}>
            {filteredHotels.length > 0 ? filteredHotels.map(hotel => (
              <div 
                key={hotel.id}
                onClick={() => {
                  setSelectedHotel(hotel)
                  if (viewMode === 'list') setViewMode('split')
                }}
                className={`p-5 rounded-3xl cursor-pointer transition-all border group relative ${
                  selectedHotel?.id === hotel.id 
                    ? 'bg-orange-50/80 border-[#EF5A35] text-zinc-900 shadow-[0_8px_30px_rgb(239,90,53,0.1)] -translate-y-1' 
                    : 'bg-white border-zinc-100 hover:border-zinc-200 shadow-sm text-zinc-900'
                }`}
              >
                <div className="flex justify-between items-start mb-2">
                  <h3 className="font-bold text-base leading-tight pr-4">{hotel.name}</h3>
                  <div className="flex items-center gap-1 shrink-0">
                    <Star className={`h-3 w-3 ${selectedHotel?.id === hotel.id ? 'text-yellow-400 fill-yellow-400' : 'text-zinc-400 fill-zinc-400'}`} />
                    <span className="text-xs font-bold">{hotel.rating}</span>
                  </div>
                </div>
                
                <div className="flex items-center gap-2 mb-3">
                  <MapPin className={`h-3.5 w-3.5 ${selectedHotel?.id === hotel.id ? 'text-zinc-400' : 'text-zinc-400'}`} />
                  <span className={`text-[11px] font-medium leading-tight truncate ${selectedHotel?.id === hotel.id ? 'text-zinc-400' : 'text-zinc-500'}`}>
                    {hotel.address || 'Location provided on map'}
                  </span>
                </div>

                <div className="flex items-center justify-between mt-4">
                  <div className="flex flex-col">
                    <span className={`text-[10px] font-bold uppercase tracking-widest ${selectedHotel?.id === hotel.id ? 'text-zinc-500' : 'text-zinc-400'}`}>Starting from</span>
                    <span className="text-sm font-bold text-green-600">₹{hotel.price?.toLocaleString()}<span className="text-[10px] font-normal ml-0.5 text-zinc-500">/night</span></span>
                  </div>
                  <ChevronRight className={`h-4 w-4 transition-transform ${selectedHotel?.id === hotel.id ? 'translate-x-1' : 'opacity-0 group-hover:opacity-100'}`} />
                </div>
              </div>
            )) : (
              <div className="py-20 text-center">
                <Search className="h-12 w-12 text-zinc-200 mx-auto mb-4" />
                <p className="text-zinc-500 font-medium">No hotels found for &quot;{searchQuery}&quot;</p>
              </div>
            )}
          </div>
        )}

        {/* Map View Panel - ALWAYS MOUNTED to prevent Leaflet container re-use errors */}
        <div className={`flex-1 relative z-0 ${(viewMode === 'split' || viewMode === 'map') ? 'block' : 'hidden'}`}>
          <HotelMap 
            hotels={filteredHotels}
            center={mapCenter}
            selectedHotel={selectedHotel}
            onSelectHotel={setSelectedHotel}
          />
          
          {/* Map Overlay Stats */}
          <div className="absolute top-6 right-6 z-[400] bg-white/80 backdrop-blur-md p-4 rounded-3xl shadow-xl border border-white/50 space-y-3 min-w-[160px]">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 bg-white rounded-xl flex items-center justify-center text-[#EF5A35] shadow-sm border border-orange-100">
                <Navigation className="h-4 w-4" />
              </div>
              <div>
                <div className="text-[10px] font-bold text-zinc-400 uppercase leading-none mb-1">Total Reach</div>
                <div className="text-lg font-black text-zinc-900 leading-none">{filteredHotels.length} <span className="text-[10px] font-medium text-zinc-500">Hotels</span></div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
