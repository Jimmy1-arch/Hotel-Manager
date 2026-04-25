'use client'

import React, { useEffect, useMemo, useState } from 'react'
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet'
import { Badge } from '@/components/ui/badge'
import { Star } from 'lucide-react'
import L from 'leaflet'

// Readiness Guard component: children only render once map is confirmed
function MapContent({ 
  hotels, 
  onSelectHotel, 
  selectedHotel,
  createCustomIcon
}: { 
  hotels: any[], 
  onSelectHotel: (h: any) => void, 
  selectedHotel: any | null,
  createCustomIcon: (s: boolean) => L.DivIcon
}) {
  const map = useMap()
  const [ready, setReady] = useState(false)

  useEffect(() => {
    if (map) {
      // Force a redraw and check validity after a short delay
      // this prevents the appendChild error by ensuring map container exists
      const timer = setTimeout(() => {
        map.invalidateSize()
        setReady(true)
      }, 100)
      return () => clearTimeout(timer)
    }
  }, [map])

  if (!ready) return null

  return (
    <>
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      
      {hotels.map(hotel => (
        <Marker 
          key={hotel.id} 
          position={[hotel.latitude, hotel.longitude]}
          icon={createCustomIcon(selectedHotel?.id === hotel.id)}
          eventHandlers={{
            click: () => onSelectHotel(hotel)
          }}
        >
          <Popup className="premium-popup">
            <div className="p-1 min-w-[180px]">
              <h3 className="font-bold text-zinc-900 mb-1">{hotel.name}</h3>
              <p className="text-xs text-zinc-500 mb-3">{hotel.address}</p>
              <div className="flex items-center justify-between pt-2 border-t border-zinc-100">
                <Badge className="bg-emerald-50 text-emerald-700 hover:bg-emerald-50 border-none font-bold text-[10px]">Active</Badge>
                <div className="flex items-center gap-1">
                  <Star className="h-3 w-3 text-yellow-500 fill-yellow-500" />
                  <span className="text-xs font-bold">{hotel.rating}</span>
                </div>
              </div>
              <button className="w-full mt-4 h-9 bg-zinc-900 text-white rounded-xl text-xs font-bold hover:bg-zinc-800 transition-all">
                View Details
              </button>
            </div>
          </Popup>
        </Marker>
      ))}

      {selectedHotel && <ZoomToMarker position={[selectedHotel.latitude, selectedHotel.longitude]} />}
    </>
  )
}

function ZoomToMarker({ position }: { position: [number, number] }) {
  const map = useMap()
  useEffect(() => {
    if (position) {
      // Use flyTo for a smooth, extreme-precision transition to the exact location
      map.flyTo(position, 18, {
        duration: 1.5,
        easeLinearity: 0.25
      })
    }
  }, [position, map])
  return null
}

interface HotelMapProps {
  hotels: any[]
  center: [number, number]
  onSelectHotel: (hotel: any) => void
  selectedHotel: any | null
}

export default function HotelMap({ hotels, center, onSelectHotel, selectedHotel }: HotelMapProps) {
  // Memoize icon creation to prevent Leaflet from re-processing HTML on every render
  const selectedIcon = useMemo(() => L.divIcon({
    className: 'custom-div-icon',
    html: `
      <div class="flex flex-col items-center">
        <div class="w-8 h-8 rounded-full flex items-center justify-center shadow-lg border-2 border-zinc-900 bg-zinc-900 scale-125 z-50 transition-all">
          <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path><polyline points="9 22 9 12 15 12 15 22"></polyline></svg>
        </div>
        <div class="w-1.5 h-1.5 bg-zinc-900 rounded-full mt-0.5 shadow-sm"></div>
      </div>
    `,
    iconSize: [32, 42],
    iconAnchor: [16, 42],
    popupAnchor: [0, -42],
  }), [])

  const defaultIcon = useMemo(() => L.divIcon({
    className: 'custom-div-icon',
    html: `
      <div class="flex flex-col items-center">
        <div class="w-8 h-8 rounded-full flex items-center justify-center shadow-lg border-2 border-white bg-[#EF5A35] transition-all">
          <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path><polyline points="9 22 9 12 15 12 15 22"></polyline></svg>
        </div>
        <div class="w-1.5 h-1.5 bg-[#EF5A35] rounded-full mt-0.5 shadow-sm"></div>
      </div>
    `,
    iconSize: [32, 42],
    iconAnchor: [16, 42],
    popupAnchor: [0, -42],
  }), [])

  const createCustomIcon = (isSelected: boolean) => isSelected ? selectedIcon : defaultIcon

  return (
    <MapContainer 
      id="hotel-map-container"
      key="hotel-map-container" // Key helps React identify it uniquely during hot-reload
      center={center} 
      zoom={13} 
      style={{ height: '100%', width: '100%' }}
      className="z-0"
    >
      <MapContent 
        hotels={hotels}
        onSelectHotel={onSelectHotel}
        selectedHotel={selectedHotel}
        createCustomIcon={createCustomIcon}
      />
    </MapContainer>
  )
}
