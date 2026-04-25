'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { Settings, Info, ChevronDown, User, Hotel, Shield, HelpCircle, Phone, Fingerprint } from 'lucide-react'
import { toast } from 'sonner'

export default function SidebarBottom() {
  const [expandedItem, setExpandedItem] = useState<'settings' | 'info' | null>(null)

  const toggleExpand = (item: 'settings' | 'info') => {
    setExpandedItem(expandedItem === item ? null : item)
  }

  const handleLinkClick = (e: React.MouseEvent, label: string) => {
    e.preventDefault()
    toast.info(`${label} feature is coming soon!`, {
      description: "We're working on making this available for your hotel.",
      icon: '🚀'
    })
  }

  const subItemStyle = "flex items-center gap-3 py-2 pl-12 pr-4 text-[13px] font-medium text-[#a04040] hover:text-[#800000] transition-colors group/sub"

  return (
    <div className="flex flex-col w-full">
      {/* Settings Item */}
      <div className="flex flex-col">
        <button
          onClick={() => toggleExpand('settings')}
          className={`h-[46px] w-full px-4 flex items-center rounded-xl transition-all gap-4 group ${
            expandedItem === 'settings' ? 'bg-white shadow-sm ring-1 ring-zinc-200/50' : 'text-[#800000]/80 hover:text-[#800000] hover:bg-rose-50/50'
          }`}
        >
          <Settings className={`h-5 w-5 shrink-0 transition-all ${expandedItem === 'settings' ? 'rotate-90 text-[#EF5A35]' : 'group-hover:rotate-45 text-[#a04040] group-hover:text-[#800000]'}`} />
          <span className={`font-medium text-sm transition-all ${expandedItem === 'settings' ? 'font-bold text-zinc-900' : ''}`}>Settings</span>
          <ChevronDown className={`h-3.5 w-3.5 ml-auto transition-transform duration-300 ${expandedItem === 'settings' ? 'rotate-180 text-zinc-900' : 'text-[#c08080]'}`} />
        </button>

        {expandedItem === 'settings' && (
          <div className="flex flex-col mt-1 mb-2 animate-in slide-in-from-top-2 duration-300">
            <Link href="#" className={subItemStyle} onClick={(e) => handleLinkClick(e, 'Personal Account')}>
              <User className="h-3.5 w-3.5" />
              <span>Personal Account</span>
            </Link>
            <Link href="#" className={subItemStyle} onClick={(e) => handleLinkClick(e, 'Property Config')}>
              <Hotel className="h-3.5 w-3.5" />
              <span>Property Config</span>
            </Link>
            <Link href="#" className={subItemStyle} onClick={(e) => handleLinkClick(e, 'Security & Access')}>
              <Shield className="h-3.5 w-3.5" />
              <span>Security & Access</span>
            </Link>
          </div>
        )}
      </div>

      {/* Information Item */}
      <div className="flex flex-col">
        <button
          onClick={() => toggleExpand('info')}
          className={`h-[46px] w-full px-4 flex items-center rounded-xl transition-all gap-4 group ${
            expandedItem === 'info' ? 'bg-white shadow-sm ring-1 ring-zinc-200/50' : 'text-[#800000]/80 hover:text-[#800000] hover:bg-rose-50/50'
          }`}
        >
          <Info className={`h-5 w-5 shrink-0 transition-all ${expandedItem === 'info' ? 'scale-110 text-[#EF5A35]' : 'group-hover:scale-110 text-[#a04040] group-hover:text-[#800000]'}`} />
          <span className={`font-medium text-sm transition-all ${expandedItem === 'info' ? 'font-bold text-zinc-900' : ''}`}>Information</span>
          <ChevronDown className={`h-3.5 w-3.5 ml-auto transition-transform duration-300 ${expandedItem === 'info' ? 'rotate-180 text-zinc-900' : 'text-[#c08080]'}`} />
        </button>

        {expandedItem === 'info' && (
          <div className="flex flex-col mt-1 mb-2 animate-in slide-in-from-top-2 duration-300">
            <div className={subItemStyle + " cursor-default"}>
              <Fingerprint className="h-3.5 w-3.5" />
              <span>App Version: v1.2.4</span>
            </div>
            <Link href="#" className={subItemStyle} onClick={(e) => handleLinkClick(e, 'Help & Support')}>
              <HelpCircle className="h-3.5 w-3.5" />
              <span>Help & Support</span>
            </Link>
            <Link href="#" className={subItemStyle} onClick={(e) => handleLinkClick(e, 'Emergency Contact')}>
              <Phone className="h-3.5 w-3.5" />
              <span>Emergency Contact</span>
            </Link>
          </div>
        )}
      </div>
    </div>
  )
}
