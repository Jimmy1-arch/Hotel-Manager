import { createClient } from '@/lib/supabase/server'
import { Suspense } from 'react'
import DashboardLoading from './loading'
import DashboardDataWrapper from './DashboardDataWrapper'

export default async function DashboardPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null

  return (
    <Suspense fallback={<DashboardLoading />}>
       <DashboardDataWrapper userId={user.id} />
    </Suspense>
  )
}
