'use client'

import { Search } from 'lucide-react'
import { useEffect, useState } from 'react'
import CommandPalette from './CommandPalette'

export default function SidebarSearch() {
  const [mounted, setMounted] = useState(false)
  const [isPaletteOpen, setIsPaletteOpen] = useState(false)

  useEffect(() => {
    setMounted(true)
    
    const handleKeyDown = (e: KeyboardEvent) => {
      // Open with Meta+K or Ctrl+K
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault()
        setIsPaletteOpen(true)
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  if (!mounted) return null

  return (
    <>
      <div className="px-4 mb-6">
        <button
          onClick={() => setIsPaletteOpen(true)}
          className="w-full flex items-center gap-3 px-3 h-10 bg-zinc-100/50 hover:bg-zinc-100 border border-zinc-200/50 rounded-xl transition-all group text-zinc-400 hover:text-zinc-600 shadow-sm"
          data-testid="sidebar-search-button"
        >
          <Search className="h-4 w-4 shrink-0 transition-colors group-hover:text-zinc-900" />
          <span className="text-[13px] font-medium transition-colors group-hover:text-zinc-900">Search</span>
          <div className="ml-auto flex items-center gap-0.5 scale-90 opacity-70 group-hover:opacity-100 transition-opacity">
            <kbd className="font-sans text-[10px] font-bold px-1.5 py-0.5 bg-white border border-zinc-200 rounded-md shadow-sm">⌘</kbd>
            <kbd className="font-sans text-[10px] font-bold px-1.5 py-0.5 bg-white border border-zinc-200 rounded-md shadow-sm">K</kbd>
          </div>
        </button>
      </div>

      <CommandPalette 
        isOpen={isPaletteOpen} 
        onClose={() => setIsPaletteOpen(false)} 
      />
    </>
  )
}
