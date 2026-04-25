'use client'

import { useState, useEffect, useCallback, useMemo } from 'react'
import { Badge } from '@/components/ui/badge'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { toast } from 'sonner'
import { Loader2 } from 'lucide-react'

export default function BuffetClient({ initialTrays, initialRawMaterials, hotelId }: { initialTrays: any[], initialRawMaterials: any[], hotelId: string }) {
  const [trays, setTrays] = useState(initialTrays)
  const [rawMaterials, setRawMaterials] = useState(initialRawMaterials)
  const [selectedTray, setSelectedTray] = useState<any>(null)
  const [selectedRawMaterial, setSelectedRawMaterial] = useState<any>(null)
  const [isDrawerOpen, setIsDrawerOpen] = useState(false)
  const [isRmDrawerOpen, setIsRmDrawerOpen] = useState(false)
  const [updateQty, setUpdateQty] = useState('')
  const [updateRmQty, setUpdateRmQty] = useState('')
  const [deductQty, setDeductQty] = useState('')
  const [deductReason, setDeductReason] = useState('WASTE')
  const [requestQty, setRequestQty] = useState('')
  const [orderQty, setOrderQty] = useState('')
  const [isOrdering, setIsOrdering] = useState(false)
  const [isDeducting, setIsDeducting] = useState(false)
  const [isSavingRm, setIsSavingRm] = useState(false)
  const [showAllTrays, setShowAllTrays] = useState(false)
  
  const [mounted, setMounted] = useState(false)
  
  const supabase = useMemo(() => createClient(), [])

  // Set mounted on client
  useEffect(() => {
    setMounted(true)
  }, [])

  // Re-fetch all trays from the DB and update state
  const refreshTrays = useCallback(async () => {
    const { data } = await supabase
      .from('buffet_trays')
      .select('*, menu_items(name, category)')
      .eq('hotel_id', hotelId)
      .order('updated_at', { ascending: false })
    if (data) setTrays(data)
  }, [supabase, hotelId])

  // Refresh all raw materials
  const refreshRawMaterials = useCallback(async () => {
    const filter = hotelId ? `hotel_id.is.null,hotel_id.eq.${hotelId}` : 'hotel_id.is.null'
    const { data: batches } = await supabase
      .from('inventory_batches')
      .select('raw_material_id, current_qty, arrival_at')
      .or(filter)
      .gt('current_qty', 0)

    const { data: rmList } = await supabase
      .from('raw_materials')
      .select('*')
      .order('name')

    if (rmList) {
      const materialsWithStock = rmList.map(rm => {
        const rmBatches = batches?.filter((b: any) => b.raw_material_id === rm.id) || []
        const totalQty = rmBatches.reduce((sum: number, b: any) => sum + (Number(b.current_qty) || 0), 0)
        const latestBatch = [...rmBatches].sort((a: any, b: any) => new Date(b.arrival_at).getTime() - new Date(a.arrival_at).getTime())[0]
        return { ...rm, total_qty: totalQty, last_updated: latestBatch?.arrival_at || null }
      })
      setRawMaterials(materialsWithStock)
    }
  }, [supabase, hotelId])

  // Subscribe to real-time changes
  useEffect(() => {
    const traysChannel = supabase
      .channel('buffet-trays-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'buffet_trays' }, () => {
        refreshTrays()
      })
      .subscribe((status) => {
        console.log('Trays channel status:', status)
      })

    const inventoryChannel = supabase
      .channel('buffet-inventory-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'inventory_batches' }, () => {
        refreshRawMaterials()
      })
      .subscribe((status) => {
        console.log('Inventory channel status:', status)
      })

    return () => { 
      supabase.removeChannel(traysChannel)
      supabase.removeChannel(inventoryChannel)
    }
  }, [refreshTrays, refreshRawMaterials, supabase])

  const openDrawer = (tray: any) => {
    setSelectedTray(tray)
    setUpdateQty(tray.current_quantity.toString())
    setRequestQty(Math.floor(tray.current_quantity * 0.25 || 10).toString())
    setIsDrawerOpen(true)
  }

  const getStatus = (qty: number, low: number, critical: number) => {
    if (qty <= critical) return <Badge variant="destructive">Critical</Badge>
    if (qty <= low) return <Badge variant="secondary" className="bg-orange-100 text-orange-800 hover:bg-orange-100">Low</Badge>
    return <Badge variant="outline" className="border-green-200 text-green-700 bg-green-50">Stable</Badge>
  }

  const handleUpdateQuantity = async () => {
    const val = parseInt(updateQty)
    if (isNaN(val)) return
    
    const { error } = await supabase
      .from('buffet_trays')
      .update({ current_quantity: val, updated_at: new Date().toISOString() })
      .eq('id', selectedTray.id)
      
    if (error) {
      toast.error(error.message)
    } else {
      toast.success('Quantity updated')
      setTrays(trays.map((t: any) => t.id === selectedTray.id ? { ...t, current_quantity: val } : t))
      setIsDrawerOpen(false)
    }
  }

  const handleRequestFood = async () => {
    const val = parseInt(requestQty)
    if (isNaN(val) || val <= 0) return
    
    const { error } = await supabase
      .from('transfer_requests')
      .insert({
        requesting_hotel_id: hotelId,
        item_id: selectedTray.menu_item_id,
        target_quota_kg: val,
        status: 'OPEN'
      })

    if (error) {
      toast.error(error.message)
    } else {
      toast.success('Food transfer request broadcasted')
      setIsDrawerOpen(false)
    }
  }

  const handleCookOrder = async () => {
    const val = parseInt(requestQty)
    if (isNaN(val) || val <= 0) return
    
    const { error } = await supabase
      .from('cook_orders')
      .insert({
        hotel_id: hotelId,
        menu_item_id: selectedTray.menu_item_id,
        quantity: val,
        status: 'pending'
      })

    if (error) {
      toast.error(error.message)
    } else {
      toast.success('Cook order created successfully')
      setIsDrawerOpen(false)
    }
  }

  const handleDeductStock = async () => {
    const val = parseFloat(deductQty)
    if (isNaN(val) || val <= 0) return
    if (val > (selectedRawMaterial.total_qty || 0)) {
      toast.error('Cannot deduct more than available stock.')
      return
    }
    
    setIsDeducting(true)
    try {
      const { data, error } = await supabase.rpc('deduct_raw_material_stock', {
        p_raw_material_id: selectedRawMaterial.id,
        p_hotel_id: hotelId || null,
        p_qty: val,
        p_reason: deductReason || 'MANUAL_DEDUCTION'
      })

      if (error) throw error

      toast.success(`Deducted ${val} ${selectedRawMaterial.unit} successfully!`)
      setDeductQty('')
      setIsRmDrawerOpen(false)
      refreshRawMaterials()
    } catch (err: any) {
      toast.error(err.message || 'Failed to deduct stock')
    } finally {
      setIsDeducting(false)
    }
  }

  const openRmDrawer = (rm: any) => {
    setSelectedRawMaterial(rm)
    setOrderQty('50')
    setUpdateRmQty(rm.total_qty?.toString() || '0')
    setDeductQty('')
    setDeductReason('WASTE')
    setIsRmDrawerOpen(true)
  }

  const handleUpdateRmStock = async () => {
    const newVal = parseFloat(updateRmQty)
    if (isNaN(newVal) || newVal < 0) return
    setIsSavingRm(true)

    const filter = hotelId ? `hotel_id.is.null,hotel_id.eq.${hotelId}` : 'hotel_id.is.null'
    // Fetch all applicable batches (hotel-specific + global)
    const { data: batches } = await supabase
      .from('inventory_batches')
      .select('id, current_qty, hotel_id')
      .or(filter)
      .eq('raw_material_id', selectedRawMaterial.id)
      .order('arrival_at', { ascending: true })
      
    if (batches && batches.length > 0) {
      const currentTotal = batches.reduce((sum, b) => sum + (Number(b.current_qty) || 0), 0)
      const diff = newVal - currentTotal
      
      // Prefer hotel-specific batch for update if it exists, otherwise use global
      const targetBatch = batches.find(b => b.hotel_id === hotelId) || batches[0]
      const updatedBatchQty = Math.max(0, Number(targetBatch.current_qty) + diff)
      
      const { error } = await supabase
        .from('inventory_batches')
        .update({ current_qty: updatedBatchQty })
        .eq('id', targetBatch.id)

      if (error) {
        toast.error(error.message)
      } else {
        await supabase.from('inventory_ledger').insert({
          hotel_id: hotelId,
          item_id: selectedRawMaterial.id,
          item_type: 'RAW',
          change_qty: diff,
          reason: 'MANUAL_OVERRIDE'
        })
        
        toast.success('Raw material stock updated')
        refreshRawMaterials()
        setIsRmDrawerOpen(false)
      }
    } else {
      // Create a brand new batch if none exist
      const now = new Date().toISOString()
      const { error } = await supabase
        .from('inventory_batches')
        .insert({
          hotel_id: hotelId,
          raw_material_id: selectedRawMaterial.id,
          initial_qty: newVal,
          current_qty: newVal,
          arrival_at: now
        })
      if (error) {
        toast.error(error.message)
      } else {
        // Log to ledger
        await supabase.from('inventory_ledger').insert({
          hotel_id: hotelId,
          item_id: selectedRawMaterial.id,
          item_type: 'RAW',
          change_qty: newVal,
          reason: 'INITIAL_STOCK'
        })

        toast.success('Raw material stock updated')
        setRawMaterials(prev => prev.map(m => m.id === selectedRawMaterial.id ? { ...m, total_qty: newVal, last_updated: now } : m))
        setIsRmDrawerOpen(false)
      }
    }
    setIsSavingRm(false)
  }

  const handleOrderStock = async () => {
    const val = parseFloat(orderQty)
    if (isNaN(val) || val <= 0) return

    const now = new Date().toISOString()

    // 1. Optimistic UI update — respond instantly, don't wait for DB
    setRawMaterials(prev => prev.map(m => m.id === selectedRawMaterial.id
      ? { ...m, total_qty: Number(m.total_qty) + val, last_updated: now }
      : m
    ))
    toast.success(`Ordered ${val} ${selectedRawMaterial.unit} successfully!`)
    setIsRmDrawerOpen(false)

    // 2. Fire DB writes in background
    setIsOrdering(true)
    const [{ error: poError }, { error: invError }] = await Promise.all([
      supabase.from('purchase_orders').insert({
        hotel_id: hotelId,
        raw_material_id: selectedRawMaterial.id,
        ordered_qty: val,
        unit_price_at_purchase: selectedRawMaterial.cost_per_unit || 0,
        status: 'COMPLETED'
      }),
      supabase.from('inventory_batches').insert({
        hotel_id: hotelId,
        raw_material_id: selectedRawMaterial.id,
        initial_qty: val,
        current_qty: val,
        arrival_at: now
      })
    ])
    setIsOrdering(false)
    
    // Log to ledger
    if (!poError && !invError) {
      await supabase.from('inventory_ledger').insert({
        hotel_id: hotelId,
        item_id: selectedRawMaterial.id,
        item_type: 'RAW',
        change_qty: val,
        reason: 'PURCHASE_ORDER'
      })
    }

    if (poError || invError) {
      toast.error('Background save failed: ' + (poError?.message || invError?.message || ''))
    }
  }

  const getRmStatus = (qty: number) => {
    if (qty <= 15) return <Badge variant="destructive">Critical</Badge>
    if (qty <= 100) return <Badge variant="outline" className="border-green-200 text-green-700 bg-green-50">Balanced</Badge>
    return <Badge variant="secondary" className="bg-blue-100 text-blue-800 hover:bg-blue-100">Overstock</Badge>
  }

  const getSectionStyle = (type: 'critical' | 'balanced' | 'overstock') => {
    if (type === 'critical') return {
      border: 'border-l-4 border-red-400',
      headerBg: 'bg-red-50',
      titleColor: 'text-red-700',
      badge: 'bg-red-100 text-red-700',
      rule: '≤ 15 units'
    }
    if (type === 'balanced') return {
      border: 'border-l-4 border-green-400',
      headerBg: 'bg-green-50',
      titleColor: 'text-green-700',
      badge: 'bg-green-100 text-green-700',
      rule: '16 – 100 units'
    }
    return {
      border: 'border-l-4 border-blue-400',
      headerBg: 'bg-blue-50',
      titleColor: 'text-blue-700',
      badge: 'bg-blue-100 text-blue-700',
      rule: '> 100 units'
    }
  }

  const criticalStock = rawMaterials.filter((rm: any) => Number(rm.total_qty) <= 15)
  const balancedStock = rawMaterials.filter((rm: any) => Number(rm.total_qty) > 15 && Number(rm.total_qty) <= 100)
  const overStock = rawMaterials.filter((rm: any) => Number(rm.total_qty) > 100)

  const renderRmTable = (items: any[], title: string, description: string, type: 'critical' | 'balanced' | 'overstock') => {
    const style = getSectionStyle(type)
    if (items.length === 0) return null;
    return (
      <div className="mb-6 transition-all duration-500">
        <div className={`mb-3 flex items-center justify-between px-4 py-3 rounded-xl ${style.headerBg} ${style.border}`}>
          <div>
            <h3 className={`text-base font-bold tracking-tight ${style.titleColor}`}>{title}</h3>
            <p className="text-xs text-zinc-500 mt-0.5">{description} <span className={`ml-2 font-semibold px-2 py-0.5 rounded-full text-[11px] ${style.badge}`}>{style.rule}</span></p>
          </div>
          <span className={`text-2xl font-bold ${style.titleColor}`}>{items.length}</span>
        </div>
        <div className="rounded-xl border bg-white overflow-hidden shadow-sm">
          <table className="w-full text-sm text-left">
            <thead className="bg-zinc-50 border-b text-zinc-500 font-medium tracking-wide text-xs uppercase">
              <tr>
                <th className="px-6 py-4">Material Name</th>
                <th className="px-6 py-4 text-right">Available Quantity</th>
                <th className="px-6 py-4">Unit</th>
                <th className="px-6 py-4">Status</th>
                <th className="px-6 py-4 text-right">Last Updated</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {items.map((rm: any) => (
                <tr 
                  key={rm.id} 
                  onClick={() => openRmDrawer(rm)}
                  className="hover:bg-zinc-50/80 cursor-pointer transition-all duration-150 active:scale-[0.995]"
                >
                  <td className="px-6 py-4 font-medium text-zinc-900">{rm.name}</td>
                  <td className="px-6 py-4 text-right font-semibold tabular-nums">{rm.total_qty}</td>
                  <td className="px-6 py-4 text-zinc-500">{rm.unit}</td>
                  <td className="px-6 py-4">{getRmStatus(rm.total_qty)}</td>
                  <td className="px-6 py-4 text-right text-zinc-400 text-xs">
                    {mounted && rm.last_updated ? new Date(rm.last_updated).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' }) : 'Never'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6 flex flex-col h-full relative p-8 pt-16 max-w-[1600px] mx-auto w-full">
      <div className="flex flex-col gap-2">
        <h2 className="text-2xl font-bold tracking-tight text-zinc-900">Buffet Monitor</h2>
        <p className="text-zinc-500">Click any row to manage stock or place orders.</p>
      </div>

      <div className="rounded-xl border bg-white overflow-hidden shadow-sm">
        <table className="w-full text-sm text-left">
          <thead className="bg-zinc-50 border-b text-zinc-500 font-medium tracking-wide text-xs uppercase">
            <tr>
              <th className="px-6 py-4">Item Name</th>
              <th className="px-6 py-4 text-right">Quantity</th>
              <th className="px-6 py-4">Status</th>
              <th className="px-6 py-4 text-right">Last Updated</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100">
            {(showAllTrays ? trays : trays.slice(0, 10)).map((tray: any) => (
              <tr 
                key={tray.id} 
                onClick={() => openDrawer(tray)}
                className="hover:bg-zinc-50 cursor-pointer transition-colors"
              >
                <td className="px-6 py-4 font-medium text-zinc-900">{tray.menu_items?.name}</td>
                <td className="px-6 py-4 text-right">{tray.current_quantity}</td>
                <td className="px-6 py-4">{getStatus(tray.current_quantity, tray.threshold_low, tray.threshold_critical)}</td>
                <td className="px-6 py-4 text-right text-zinc-500">
                  {mounted ? new Date(tray.updated_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '--:--'}
                </td>
              </tr>
            ))}
            {!showAllTrays && trays.length > 10 && (
              <tr>
                <td colSpan={4} className="px-6 py-4">
                  <button 
                    onClick={() => setShowAllTrays(true)}
                    className="text-zinc-400 hover:text-zinc-600 font-medium transition-colors flex items-center gap-1"
                  >
                    +{trays.length - 10} more...
                  </button>
                </td>
              </tr>
            )}
            {showAllTrays && trays.length > 10 && (
              <tr>
                <td colSpan={4} className="px-6 py-4">
                  <button 
                    onClick={() => setShowAllTrays(false)}
                    className="text-zinc-400 hover:text-zinc-600 font-medium transition-colors flex items-center gap-1"
                  >
                    Show less
                  </button>
                </td>
              </tr>
            )}
            {trays.length === 0 && (
              <tr>
                <td colSpan={4} className="px-6 py-8 text-center text-zinc-500">No trays to display.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="pt-8 border-t">
        <h2 className="text-xl font-bold tracking-tight text-zinc-900 mb-6">Raw Materials Inventory</h2>
        {criticalStock.length === 0 && balancedStock.length === 0 && overStock.length === 0 ? null : (
          <p className="text-sm text-zinc-500 mb-6">Stock Logic: <span className="font-semibold text-red-600">Critical</span> (≤ 15) → <span className="font-semibold text-green-600">Balanced</span> (16–100) → <span className="font-semibold text-blue-600">Overstock</span> (&gt; 100). Click any item to update stock or place an order.</p>
        )}
        {renderRmTable(criticalStock, "Critical Stock", "Items dangerously low — needs immediate replenishment.", 'critical')}
        {renderRmTable(balancedStock, "Balanced Stock", "Items with sufficient and stable stock levels.", 'balanced')}
        {renderRmTable(overStock, "Overstock", "Items exceeding typical storage thresholds.", 'overstock')}
        {rawMaterials.length === 0 && (
          <div className="rounded-xl border border-dashed text-center p-8 bg-white/50 text-zinc-500 font-medium shadow-sm">
            No raw materials.
          </div>
        )}
      </div>

      {isDrawerOpen && selectedTray && (
        <>
          <div 
            className="fixed inset-0 z-40 bg-zinc-950/20 backdrop-blur-sm transition-all"
            onClick={() => setIsDrawerOpen(false)}
          />
          
          <div className="fixed inset-y-0 right-0 z-50 w-full max-w-sm border-l bg-white shadow-2xl flex flex-col animate-in slide-in-from-right duration-200">
            <div className="border-b px-6 py-5 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-semibold tracking-tight">{selectedTray.menu_items?.name}</h3>
                <p className="text-sm text-zinc-500">Manage Tray Stock</p>
              </div>
              <button 
                onClick={() => setIsDrawerOpen(false)}
                className="p-2 -mr-2 text-zinc-400 hover:text-zinc-600 rounded-full hover:bg-zinc-100 transition-colors"
              >
                ✕
              </button>
            </div>
            
            <div className="flex-1 overflow-auto p-6 space-y-8">
              <div className="space-y-4">
                <h4 className="font-semibold text-zinc-900 border-b pb-2">Manual Update</h4>
                <div className="space-y-3">
                  <Label>Current Quantity left</Label>
                  <div className="flex gap-2">
                    <Input 
                      type="number" 
                      value={updateQty} 
                      onChange={(e) => setUpdateQty(e.target.value)}
                    />
                    <Button onClick={handleUpdateQuantity}>Save</Button>
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                <h4 className="font-semibold text-zinc-900 border-b pb-2">Replenishment</h4>
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label>Quantity to Request / Cook</Label>
                    <Input 
                      type="number" 
                      value={requestQty} 
                      onChange={(e) => setRequestQty(e.target.value)}
                    />
                    <p className="text-xs text-zinc-500 text-right mt-1">Auto-suggested based on stock.</p>
                  </div>
                  
                  <div className="grid grid-cols-2 gap-3 pt-2">
                    <Button variant="outline" className="w-full text-blue-600 border-blue-200 hover:bg-blue-50" onClick={handleRequestFood}>
                      Transfer Req
                    </Button>
                    <Button className="w-full" onClick={handleCookOrder}>
                      Cook Order
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {isRmDrawerOpen && selectedRawMaterial && (
        <>
          <div 
            className="fixed inset-0 z-40 bg-zinc-950/20 backdrop-blur-sm transition-all"
            onClick={() => setIsRmDrawerOpen(false)}
          />
          
          <div className="fixed inset-y-0 right-0 z-50 w-full max-w-sm border-l bg-white shadow-2xl flex flex-col animate-in slide-in-from-right duration-200">
            <div className="border-b px-6 py-5 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-semibold tracking-tight">{selectedRawMaterial.name}</h3>
                <p className="text-sm text-zinc-500">Manage Raw Material</p>
              </div>
              <button 
                onClick={() => setIsRmDrawerOpen(false)}
                className="p-2 -mr-2 text-zinc-400 hover:text-zinc-600 rounded-full hover:bg-zinc-100 transition-colors"
              >
                ✕
              </button>
            </div>
            
            <div className="flex-1 overflow-auto p-6 space-y-8">
              <div className="space-y-4">
                <h4 className="font-semibold text-zinc-900 border-b pb-2">Manual Update</h4>
                <div className="space-y-3">
                  <Label>Current Total Quantity ({selectedRawMaterial.unit})</Label>
                  <div className="flex gap-2">
                    <Input 
                      type="number" 
                      value={updateRmQty} 
                      onChange={(e) => setUpdateRmQty(e.target.value)}
                    />
                    <Button onClick={handleUpdateRmStock} disabled={isSavingRm} className="transition-all active:scale-95">
                      {isSavingRm ? 'Saving…' : 'Save'}
                    </Button>
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                <h4 className="font-semibold text-red-600 border-b pb-2 flex items-center justify-between">
                  Deduct Stock
                  <span className="text-[10px] font-bold text-red-400 bg-red-50 px-2 py-0.5 rounded-full uppercase">Remove</span>
                </h4>
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label className="text-zinc-500">Amount to Remove ({selectedRawMaterial.unit})</Label>
                    <Input 
                      type="number" 
                      placeholder="Enter quantity..."
                      value={deductQty} 
                      onChange={(e) => setDeductQty(e.target.value)}
                      className="border-red-100 focus:ring-red-500/20 focus:border-red-500"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-zinc-500">Reason for Removal</Label>
                    <select 
                      value={deductReason}
                      onChange={(e) => setDeductReason(e.target.value)}
                      className="w-full h-10 px-3 rounded-md border border-zinc-200 text-sm focus:outline-none focus:ring-2 focus:ring-red-500/20 bg-white"
                    >
                      <option value="WASTE">Waste / Disposal</option>
                      <option value="SPOILAGE">Spoilage / Expired</option>
                      <option value="USAGE">Manual Usage</option>
                      <option value="CORRECTION">Inventory Correction</option>
                      <option value="OTHER">Other</option>
                    </select>
                  </div>
                  <Button 
                    onClick={handleDeductStock} 
                    disabled={isDeducting || !deductQty}
                    variant="destructive"
                    className="w-full font-bold shadow-sm"
                  >
                    {isDeducting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                    Confirm Deduction
                  </Button>
                </div>
              </div>

              <div className="space-y-4">
                <h4 className="font-semibold text-zinc-900 border-b pb-2">Purchase Order</h4>
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label>Quantity to Order ({selectedRawMaterial.unit})</Label>
                    <Input 
                      type="number" 
                      value={orderQty} 
                      onChange={(e) => setOrderQty(e.target.value)}
                    />
                    <p className="text-xs text-green-600/70 mt-1">Order will be placed at <span className="font-bold text-green-600">₹{selectedRawMaterial.cost_per_unit}</span>/{selectedRawMaterial.unit}</p>
                  </div>
                  
                  <div className="pt-2">
                    <Button 
                      className="w-full font-semibold transition-all duration-150 active:scale-[0.98] hover:opacity-90"
                      onClick={handleOrderStock}
                      disabled={isOrdering}
                    >
                      {isOrdering ? 'Processing…' : 'Order Stock'}
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
