import SignupClient from './SignupClient'
import { createClient } from '@/lib/supabase/server'

export default async function SignupPage() {
  const supabase = await createClient()
  const { data: hotels } = await supabase.from('hotels').select('id, name').order('name')
  
  return <SignupClient hotels={hotels || []} />
}
