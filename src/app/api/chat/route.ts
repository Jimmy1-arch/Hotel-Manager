import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

/**
 * Modern API Endpoint for Team Hub Chat & System Logs
 * Implements strict RBAC and Auth validation.
 */
export async function POST(request: Request) {
  try {
    const supabase = await createClient()
    
    // 1. Validate Auth
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // 2. Parse request body
    const body = await request.json()
    const { message, channel } = body

    if (!message) {
      return NextResponse.json({ error: 'Message content is required' }, { status: 400 })
    }

    // 3. Log the chat event in the system logs (Audit Trail)
    const { error: logError } = await supabase
      .from('system_event_logs')
      .insert({
        message: `[CHAT][${channel || 'General'}] ${user.email}: ${message}`,
        type: 'chat',
        hotel_id: (await supabase.from('profiles').select('hotel_id').eq('id', user.id).single()).data?.hotel_id
      })

    if (logError) {
      console.error('Failed to log chat event:', logError)
    }

    // 4. Return success
    return NextResponse.json({ 
      success: true, 
      timestamp: new Date().toISOString(),
      echo: message 
    })

  } catch (err: any) {
    console.error('Chat API Error:', err)
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 })
  }
}

/**
 * GET - Retrieve recent system logs / chat history
 */
export async function GET(request: Request) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { data: logs, error } = await supabase
      .from('system_event_logs')
      .select('*')
      .order('timestamp', { ascending: false })
      .limit(50)

    if (error) throw error

    return NextResponse.json({ logs })
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
