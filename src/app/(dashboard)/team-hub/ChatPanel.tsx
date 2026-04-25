'use client'

import { useState, useEffect, useRef } from 'react'
import { Send, Hash, Bell, User, MessageCircle } from 'lucide-react'
import { Role, Message } from './TeamHubClient'

interface ChatPanelProps {
  role: Role
  userName: string
  avatarUrl?: string
  messages: Message[]
  activeChannel: Message['channel']
  onSendMessage: (content: string, channel: Message['channel']) => void
}

export default function ChatPanel({ role, userName, avatarUrl, messages, activeChannel, onSendMessage }: ChatPanelProps) {
  const [inputValue, setInputValue] = useState('')
  const chatEndRef = useRef<HTMLDivElement>(null)

  const scrollToBottom = () => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  useEffect(() => {
    scrollToBottom()
  }, [messages])

  const handleSend = () => {
    if (!inputValue.trim()) return
    onSendMessage(inputValue, activeChannel)
    setInputValue('')
  }

  return (
    <div className="flex-1 flex flex-col h-full bg-white relative">
      
      {/* Active Conversation Header */}
      <div className="h-20 px-8 flex items-center justify-between border-b border-slate-100 shrink-0">
        <div className="flex items-center gap-4">
          <div className="h-10 w-10 rounded-xl bg-emerald-600 flex items-center justify-center text-white shadow-lg shadow-emerald-100/50 transition-transform hover:scale-105">
            <MessageCircle className="h-5 w-5 fill-white/20" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900 tracking-tight">{activeChannel}</h2>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Active now</span>
            </div>
          </div>
        </div>
        
        {/* Active Participants */}
        <div className="flex items-center -space-x-2">
          {[1,2,3].map(i => (
            <div key={i} className="h-8 w-8 rounded-full border-2 border-white bg-slate-100 overflow-hidden ring-1 ring-slate-100">
              <img src={`https://api.dicebear.com/7.x/avataaars/svg?seed=user-${i}`} alt="User" />
            </div>
          ))}
          <div className="h-8 w-8 rounded-full border-2 border-white bg-slate-900 text-white flex items-center justify-center text-[10px] font-black ring-1 ring-slate-100">+5</div>
        </div>
      </div>

      {/* Messages Feed */}
      <div className="flex-1 overflow-y-auto p-8 space-y-6 custom-scrollbar bg-white">
        {messages.length > 0 ? messages.map((m, idx) => {
          const isMe = m.sender === userName
          const isSystem = m.sender === 'System'
          
          if (isSystem) {
            return (
              <div key={m.id} className="flex justify-center my-4">
                <div className="px-4 py-1.5 rounded-full bg-slate-50 border border-slate-100 text-[9px] font-black text-slate-400 uppercase tracking-widest">
                  {m.content}
                </div>
              </div>
            )
          }

          return (
            <div key={m.id} className={`flex items-start gap-3 ${isMe ? 'flex-row-reverse' : ''} animate-in fade-in slide-in-from-bottom-2`}>
              <div className="h-9 w-9 rounded-lg bg-slate-100 shrink-0 overflow-hidden border border-slate-200">
                <img 
                  src={isMe && avatarUrl ? avatarUrl : `https://api.dicebear.com/7.x/avataaars/svg?seed=${m.sender}`} 
                  alt={m.sender} 
                  className="h-full w-full object-cover"
                />
              </div>
              <div className={`flex flex-col ${isMe ? 'items-end' : 'items-start'} max-w-[70%]`}>
                <div className="flex items-center gap-2 mb-1 px-1">
                  <span className="text-[10px] font-bold text-slate-900">{m.sender}</span>
                  <span className="text-[9px] font-medium text-slate-400">{m.timestamp}</span>
                </div>
                <div className={`px-4 py-2.5 rounded-2xl text-sm leading-relaxed transition-all duration-300 group-hover:shadow-md ${
                  isMe 
                    ? 'bg-emerald-600 text-white rounded-tr-none shadow-sm hover:bg-emerald-700' 
                    : 'bg-slate-100 text-slate-700 rounded-tl-none border border-slate-200 hover:bg-slate-200/50'
                }`}>
                  {m.content}
                </div>
              </div>
            </div>
          )
        }) : (
          <div className="h-full flex flex-col items-center justify-center opacity-30">
            <MessageCircle className="h-12 w-12 text-slate-300 mb-2" />
            <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Begin messaging in #{activeChannel.toLowerCase()}</p>
          </div>
        )}
        <div ref={chatEndRef} />
      </div>

      {/* Modern Footer Input */}
      <div className="p-6 border-t border-slate-100 bg-white">
        <div className="relative">
          <input
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSend()}
            placeholder={`Message #${activeChannel.toLowerCase()}…`}
            className="w-full h-12 pl-4 pr-12 rounded-xl bg-slate-50 border border-slate-200 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
            data-testid="chat-input"
          />
          <button
            onClick={handleSend}
            className="absolute right-2 top-2 h-8 w-8 bg-emerald-600 text-white rounded-lg flex items-center justify-center hover:bg-emerald-700 transition-colors shadow-sm active:scale-95"
            data-testid="chat-send-button"
          >
            <Send className="h-4 w-4" />
          </button>
        </div>
        <div className="mt-3 flex items-center justify-between px-1">
           <div className="flex gap-2 text-[10px] font-bold text-slate-400 uppercase tracking-tighter">
              <span>Markdown ready</span>
              <span>•</span>
              <span className="text-emerald-600">Enterprise Encrypted</span>
           </div>
           <span className="text-[10px] font-bold text-slate-300">Shift + Enter for new line</span>
        </div>
      </div>
    </div>
  )
}
