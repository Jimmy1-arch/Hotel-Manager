'use client'

import { useState, useEffect } from 'react'
import { useSearchParams } from 'next/navigation'
import { Users, MessageSquare, ClipboardList, AlertTriangle, ShieldCheck } from 'lucide-react'
import ChatPanel from './ChatPanel'
import TaskManager from './TaskManager'
import AlertsPanel from './AlertsPanel'
import { createClient } from '@/lib/supabase/client'

export type Role = 'Manager' | 'Head Cook' | 'Floor Staff'

export interface Message {
  id: string
  sender: string
  role: Role
  content: string
  channel: 'Kitchen' | 'Floor Staff' | 'Announcements'
  timestamp: string
}

export interface Task {
  id: string
  title: string
  assigned_to: 'Kitchen' | 'Floor Staff'
  priority: 'Low' | 'Medium' | 'High'
  status: 'pending' | 'in-progress' | 'completed'
  description: string
}

export interface Alert {
  id: string
  title: string
  type: 'stock' | 'service' | 'emergency'
  content: string
  timestamp: string
}

export default function TeamHubClient({ userName, initialRole, avatarUrl }: { userName: string, initialRole: string, avatarUrl?: string }) {
  const searchParams = useSearchParams()
  const [activeRole, setActiveRole] = useState<Role>(initialRole as Role || 'Manager')
  const [activeChannel, setActiveChannel] = useState<Message['channel']>('Announcements')
  const [showOpsPanel, setShowOpsPanel] = useState(true)
  
  // Use a fallback for the avatar if none exists
  const userAvatar = avatarUrl || `https://api.dicebear.com/7.x/avataaars/svg?seed=${userName}`

  // State for the entire system
  const [messages, setMessages] = useState<Message[]>([
    { id: '1', sender: 'System', role: 'Manager', content: 'Operational Grid Online for Today.', channel: 'Announcements', timestamp: '08:00 AM' },
    { id: '2', sender: 'Chef Rahul', role: 'Head Cook', content: 'Kitchen prep started. Masala Dosa batter is ready.', channel: 'Kitchen', timestamp: '08:15 AM' },
    { id: '3', sender: 'Meera (FS)', role: 'Floor Staff', content: 'Table 4 deep clean completed. Ready for seating.', channel: 'Floor Staff', timestamp: '08:30 AM' },
    { id: '4', sender: 'Manager', role: 'Manager', content: 'VIP guest arriving at 12 PM for a site tour. Please ensure lobby is spotless.', channel: 'Announcements', timestamp: '09:00 AM' },
    { id: '5', sender: 'System', role: 'Manager', content: 'Supply alert: Coconut milk stock below 10%.', channel: 'Kitchen', timestamp: '09:45 AM' },
    { id: '6', sender: 'Suresh (FS)', role: 'Floor Staff', content: 'New bulk order (30 coffees) for the conference room. Need urgent help.', channel: 'Floor Staff', timestamp: '10:15 AM' },
    { id: '7', sender: 'Chef Rahul', role: 'Head Cook', content: 'Copy on the conference order. Starting now.', channel: 'Kitchen', timestamp: '10:16 AM' },
    { id: '8', sender: 'Meera (FS)', role: 'Floor Staff', content: 'Assisting Suresh at the conference station.', channel: 'Floor Staff', timestamp: '10:18 AM' },
  ])
  
  const [tasks, setTasks] = useState<Task[]>([
    { id: 't1', title: 'Prepare Buffet Starters', assigned_to: 'Kitchen', priority: 'High', status: 'in-progress', description: 'Need 50 portions of Appam by 11 AM.' },
    { id: 't2', title: 'Table 4 Deep Clean', assigned_to: 'Floor Staff', priority: 'Medium', status: 'pending', description: 'Spill reported near Table 4.' },
  ])
  
  const [alerts, setAlerts] = useState<Alert[]>([
    { id: 'a1', title: 'Coconut Chutney Low', type: 'stock', content: 'Less than 2kg remaining in main kitchen.', timestamp: '10 mins ago' },
  ])

  const supabase = createClient()

  // Handle URL params and Setup Real-time Logs
  useEffect(() => {
    const action = searchParams.get('action')
    if (action === 'newTask') setShowOpsPanel(true)

    // Fetch initial system logs and convert to messages
    const fetchLogs = async () => {
      const { data: logs } = await supabase
        .from('system_event_logs')
        .select('*')
        .order('timestamp', { ascending: false })
        .limit(10)
      
      if (logs) {
        const logMessages: Message[] = logs.map(log => ({
          id: log.id,
          sender: 'System',
          role: 'Manager',
          content: log.message,
          channel: 'Announcements',
          timestamp: new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        }))
        setMessages(prev => {
          const ids = new Set(prev.map(m => m.id))
          const newLogs = logMessages.filter(m => !ids.has(m.id))
          return [...prev, ...newLogs].sort((a,b) => a.id.localeCompare(b.id))
        })
      }
    }

    fetchLogs()

    // Subscribe to new system events
    const channel = supabase
      .channel('system-events')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'system_event_logs' }, payload => {
        const log = payload.new
        const newMessage: Message = {
          id: log.id,
          sender: 'System',
          role: 'Manager',
          content: log.message,
          channel: 'Announcements',
          timestamp: new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        }
        setMessages(prev => [...prev, newMessage])
      })
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [searchParams])

  const addMessage = (content: string, channel: Message['channel']) => {
    const newMessage: Message = {
      id: Date.now().toString(),
      sender: userName,
      role: activeRole,
      content,
      channel,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    }
    setMessages(prev => [...prev, newMessage])
  }

  const addTask = (task: Omit<Task, 'id' | 'status'>) => {
    const newTask: Task = { ...task, id: `t-${Date.now()}`, status: 'pending' }
    setTasks(prev => [newTask, ...prev])
  }

  const updateTaskStatus = (id: string, status: Task['status']) => {
    setTasks(prev => prev.map(t => t.id === id ? { ...t, status } : t))
  }

  const convertAlertToTask = (alert: Alert) => {
    addTask({
      title: `FIX: ${alert.title}`,
      assigned_to: alert.type === 'stock' ? 'Kitchen' : 'Floor Staff',
      priority: 'High',
      description: alert.content
    })
    setAlerts(prev => prev.filter(a => a.id !== alert.id))
  }

  return (
    <div className="flex h-[calc(100vh-140px)] bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm animate-in fade-in duration-700">
      
      {/* 1. LEFT SIDEBAR: Navigation & Personnel */}
      <div className="w-72 bg-slate-50 border-r border-slate-200 flex flex-col shrink-0">
        <div className="p-6 border-b border-slate-200 flex items-center justify-between">
          <h1 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <Users className="h-5 w-5 text-emerald-600" />
            TEAM HUB
          </h1>
          <button 
             onClick={() => setShowOpsPanel(!showOpsPanel)} 
             title="View Operations"
             className="h-8 w-8 flex items-center justify-center rounded-lg hover:bg-slate-200/50 transition-colors active:scale-90"
          >
            <ClipboardList className={`h-5 w-5 transition-colors ${showOpsPanel ? 'text-emerald-600' : 'text-slate-400'}`} />
          </button>
        </div>

        {/* Channels Section */}
        <div className="p-4 flex-1 overflow-y-auto">
          <div className="mb-8">
            <h3 className="px-3 mb-2 text-[10px] font-black text-slate-400 uppercase tracking-widest">Channels</h3>
            <div className="space-y-0.5">
              {(['Announcements', 'Kitchen', 'Floor Staff'] as Message['channel'][]).map(ch => (
                <button
                  key={ch}
                  onClick={() => setActiveChannel(ch)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 group relative ${
                    activeChannel === ch 
                      ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-100' 
                      : 'text-slate-500 hover:bg-slate-200/50 hover:text-slate-900 active:scale-[0.98]'
                  }`}
                  data-testid={`channel-link-${ch.toLowerCase().replace(' ', '-')}`}
                >
                  <MessageSquare className={`h-4 w-4 transition-colors ${activeChannel === ch ? 'text-white' : 'text-slate-400 group-hover:text-emerald-500'}`} />
                  {ch}
                  {activeChannel === ch && (
                    <div className="absolute left-0 w-1 h-4 bg-white/40 rounded-full" />
                  )}
                </button>
              ))}
            </div>
          </div>

          <div>
            <h3 className="px-3 mb-2 text-[10px] font-black text-slate-400 uppercase tracking-widest">Simulate Role</h3>
            <div className="space-y-0.5">
              {(['Manager', 'Head Cook', 'Floor Staff'] as Role[]).map(r => (
                <button
                  key={r}
                  onClick={() => setActiveRole(r)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 active:scale-[0.98] ${
                    activeRole === r 
                      ? 'bg-slate-900 text-white shadow-xl shadow-slate-200' 
                      : 'text-slate-500 hover:bg-slate-200/50 hover:text-slate-900'
                  }`}
                  data-testid={`role-switch-${r.toLowerCase().replace(' ', '-')}`}
                >
                  <ShieldCheck className={`h-4 w-4 transition-colors ${activeRole === r ? 'text-emerald-400' : 'text-slate-400'}`} />
                  {r}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Current User Info */}
        <div className="p-6 border-t border-slate-200 bg-white">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-full bg-slate-100 flex items-center justify-center border border-slate-200 overflow-hidden shrink-0 shadow-sm">
              <img src={userAvatar} alt={userName} className="h-full w-full object-cover" />
            </div>
            <div className="flex flex-col min-w-0">
              <span className="text-xs font-black text-slate-900 truncate uppercase tracking-tight">{userName}</span>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{activeRole}</span>
            </div>
          </div>
        </div>
      </div>

      {/* 2. CENTER PANEL: Messaging View */}
      <div className="flex-1 flex flex-col bg-white">
        <ChatPanel 
          role={activeRole} 
          userName={userName} 
          avatarUrl={userAvatar}
          messages={messages.filter(m => m.channel === activeChannel)} 
          activeChannel={activeChannel}
          onSendMessage={addMessage} 
        />
      </div>

      {/* 3. RIGHT PANEL: Operational Status (Tasks/Alerts) */}
      {showOpsPanel && (
        <div className="w-80 border-l border-slate-200 flex flex-col bg-slate-50 animate-in slide-in-from-right-4 duration-300">
          <div className="p-6 border-b border-slate-200 bg-white">
            <h2 className="text-sm font-black text-slate-900 uppercase tracking-widest">Active Operations</h2>
          </div>
          <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-6 custom-scrollbar">
            <TaskManager 
              role={activeRole} 
              tasks={tasks} 
              onAddTask={addTask} 
              onUpdateStatus={updateTaskStatus} 
            />
            <AlertsPanel 
              role={activeRole} 
              alerts={alerts} 
              onConvertToTask={convertAlertToTask} 
            />
          </div>
        </div>
      )}

    </div>
  )
}
