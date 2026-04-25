import { createClient } from '@/lib/supabase/server'
import TeamHubClient from './TeamHubClient'
import { redirect } from 'next/navigation'

export default async function TeamHubPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('full_name, role, hotel_id, avatar_url')
    .eq('id', user.id)
    .single()

  return (
    <div className="p-8 pt-12">
      <TeamHubClient 
        userName={profile?.full_name || 'User'} 
        initialRole={profile?.role || 'Manager'} 
        avatarUrl={profile?.avatar_url || ''}
      />
    </div>
  )
}
