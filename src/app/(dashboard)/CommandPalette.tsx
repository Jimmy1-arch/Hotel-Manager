'use client'

import React, { useState, useEffect, useCallback, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Search, ShoppingBag, Grid, Calendar, ClipboardList, MessageSquare, Users, Settings, Info, ChevronRight, X } from 'lucide-react'
import { useRouter } from 'next/navigation'

interface CommandPaletteProps {
  isOpen: boolean
  onClose: () => void
}

const navItems = [
  { href: '/dashboard', label: 'Dashboard', icon: ShoppingBag, category: 'Navigation' },
  { href: '/buffet', label: 'Buffet Menu', icon: Grid, category: 'Navigation' },
  { href: '/requests', label: 'Requests Hub', icon: Calendar, category: 'Navigation' },
  { href: '/bookings', label: 'Bookings List', icon: ClipboardList, category: 'Navigation' },
  { href: '/team-hub', label: 'Team Hub', icon: MessageSquare, category: 'Navigation' },
  { href: '/staff', label: 'Staff & Users', icon: Users, category: 'Navigation' },
  { id: 'settings', label: 'Settings', icon: Settings, category: 'Actions' },
  { id: 'info', label: 'Information', icon: Info, category: 'Actions' },
]

export default function CommandPalette({ isOpen, onClose }: CommandPaletteProps) {
  const router = useRouter()
  const [query, setQuery] = useState('')
  const [selectedIndex, setSelectedIndex] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)

  const filteredItems = navItems.filter(item => 
    item.label.toLowerCase().includes(query.toLowerCase())
  )

  const handleSelect = useCallback((item: typeof navItems[0]) => {
    if (item.href) {
      router.push(item.href)
      onClose()
    } else {
      // Handle actions like settings/info
      onClose()
      // You could trigger a toast or modal here
    }
  }, [router, onClose])

  useEffect(() => {
    if (isOpen) {
      setQuery('')
      setSelectedIndex(0)
      setTimeout(() => inputRef.current?.focus(), 100)
    }
  }, [isOpen])

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isOpen) return

      if (e.key === 'ArrowDown') {
        e.preventDefault()
        setSelectedIndex(prev => (prev + 1) % filteredItems.length)
      } else if (e.key === 'ArrowUp') {
        e.preventDefault()
        setSelectedIndex(prev => (prev - 1 + filteredItems.length) % filteredItems.length)
      } else if (e.key === 'Enter') {
        e.preventDefault()
        if (filteredItems[selectedIndex]) {
          handleSelect(filteredItems[selectedIndex])
        }
      } else if (e.key === 'Escape') {
        onClose()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, filteredItems, selectedIndex, handleSelect, onClose])

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-[100] bg-zinc-900/40 backdrop-blur-sm"
          />

          {/* Dialog */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: -20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: -20 }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
            className="fixed left-1/2 top-[15%] z-[101] w-full max-w-xl -translate-x-1/2 overflow-hidden rounded-2xl bg-white/90 backdrop-blur-xl shadow-2xl ring-1 ring-zinc-200"
          >
            <div className="relative flex items-center border-b border-zinc-100 px-4">
              <Search className="h-5 w-5 text-zinc-400" />
              <input
                ref={inputRef}
                type="text"
                placeholder="Search anything..."
                className="h-14 w-full border-none bg-transparent px-4 text-sm font-medium text-zinc-900 focus:outline-none focus:ring-0 placeholder:text-zinc-400"
                value={query}
                onChange={e => setQuery(e.target.value)}
              />
              <button 
                onClick={onClose}
                className="rounded-md p-1 hover:bg-zinc-100 text-zinc-400 transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="max-h-[400px] overflow-y-auto p-2 custom-scrollbar">
              {filteredItems.length > 0 ? (
                <div className="space-y-4 py-2">
                  {['Navigation', 'Actions'].map(category => {
                    const items = filteredItems.filter(i => i.category === category)
                    if (items.length === 0) return null

                    return (
                      <div key={category}>
                        <div className="px-3 pb-2 text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                          {category}
                        </div>
                        <div className="space-y-1">
                          {items.map(item => {
                            const globalIndex = filteredItems.indexOf(item)
                            const isSelected = globalIndex === selectedIndex

                            return (
                              <button
                                key={item.label}
                                onClick={() => handleSelect(item)}
                                onMouseEnter={() => setSelectedIndex(globalIndex)}
                                className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 transition-all ${
                                  isSelected ? 'bg-zinc-900 text-white shadow-md' : 'text-zinc-600 hover:bg-zinc-50 hover:text-zinc-900'
                                }`}
                              >
                                <item.icon className={`h-4 w-4 shrink-0 ${isSelected ? 'text-white' : 'text-zinc-400'}`} />
                                <span className="flex-1 text-sm font-semibold text-left">{item.label}</span>
                                {isSelected && (
                                  <div className="flex items-center gap-1.5 opacity-60">
                                    <span className="text-[10px] font-bold uppercase">Navigate</span>
                                    <ChevronRight className="h-3 w-3" />
                                  </div>
                                )}
                              </button>
                            )
                          })}
                        </div>
                      </div>
                    )
                  })}
                </div>
              ) : (
                <div className="py-12 text-center">
                  <p className="text-sm font-medium text-zinc-500">No results found for &quot;{query}&quot;</p>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between border-t border-zinc-100 bg-zinc-50/50 px-4 py-3 text-[10px] font-bold text-zinc-400 uppercase tracking-widest">
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-1.5">
                  <kbd className="rounded border border-zinc-200 bg-white px-1.5 py-0.5 shadow-sm">Enter</kbd>
                  <span>Select</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <kbd className="rounded border border-zinc-200 bg-white px-1.5 py-0.5 shadow-sm">↑↓</kbd>
                  <span>Navigate</span>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <kbd className="rounded border border-zinc-200 bg-white px-1.5 py-0.5 shadow-sm">Esc</kbd>
                <span>Close</span>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  )
}
