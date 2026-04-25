import { createClient } from '@/lib/supabase/server'
import { ArrowDownLeft, ArrowUpRight } from 'lucide-react'
import { redirect } from 'next/navigation'

export default async function LedgerPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: userData } = await supabase
    .from('profiles')
    .select('hotel_id')
    .eq('id', user.id)
    .single()
  const hotelId = userData?.hotel_id

  // You Owe (food we received)
  const { data: youOwe } = await supabase
    .from('ledger')
    .select('*, hotels!from_hotel_id(name), menu_items(name)')
    .eq('to_hotel_id', hotelId)
    .order('created_at', { ascending: false })

  // You Are Owed (food we gave)
  const { data: youAreOwed } = await supabase
    .from('ledger')
    .select('*, hotels!to_hotel_id(name), menu_items(name)')
    .eq('from_hotel_id', hotelId)
    .order('created_at', { ascending: false })

  return (
    <div className="space-y-8 flex flex-col h-full">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-zinc-900">Transfer Ledger</h2>
        <p className="text-zinc-500">Track inter-hotel food dependencies and balances.</p>
      </div>

      <div className="grid gap-8 md:grid-cols-2">
        {/* You Owe */}
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <ArrowDownLeft className="h-5 w-5 text-red-500" />
            <h3 className="text-lg font-semibold text-zinc-900 tracking-tight">You Owe</h3>
          </div>
          {(!youOwe || youOwe.length === 0) ? (
            <div className="rounded-xl border border-dashed p-8 text-center text-sm text-zinc-500 bg-zinc-50/50">
              You don't owe any hotels right now.
            </div>
          ) : (
            <div className="rounded-xl border bg-white overflow-hidden shadow-sm">
              <table className="w-full text-sm text-left">
                <thead className="bg-zinc-50 border-b text-zinc-500 font-medium tracking-wide text-xs uppercase">
                  <tr>
                    <th className="px-6 py-3">Owed To</th>
                    <th className="px-6 py-3">Item</th>
                    <th className="px-6 py-3 text-right">Qty</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {youOwe.map(entry => (
                    <tr key={entry.id}>
                      <td className="px-6 py-4 font-medium">{entry.hotels?.name}</td>
                      <td className="px-6 py-4">{entry.menu_items?.name}</td>
                      <td className="px-6 py-4 text-right text-red-600 font-bold">{entry.quantity}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* You Are Owed */}
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <ArrowUpRight className="h-5 w-5 text-green-600" />
            <h3 className="text-lg font-semibold text-zinc-900 tracking-tight">You Are Owed</h3>
          </div>
          {(!youAreOwed || youAreOwed.length === 0) ? (
            <div className="rounded-xl border border-dashed p-8 text-center text-sm text-zinc-500 bg-zinc-50/50">
              No hotels owe you anything.
            </div>
          ) : (
            <div className="rounded-xl border bg-white overflow-hidden shadow-sm">
              <table className="w-full text-sm text-left">
                <thead className="bg-zinc-50 border-b text-zinc-500 font-medium tracking-wide text-xs uppercase">
                  <tr>
                    <th className="px-6 py-3">Owed By</th>
                    <th className="px-6 py-3">Item</th>
                    <th className="px-6 py-3 text-right">Qty</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {youAreOwed.map(entry => (
                    <tr key={entry.id}>
                      <td className="px-6 py-4 font-medium">{entry.hotels?.name}</td>
                      <td className="px-6 py-4">{entry.menu_items?.name}</td>
                      <td className="px-6 py-4 text-right text-green-600 font-bold">{entry.quantity}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
