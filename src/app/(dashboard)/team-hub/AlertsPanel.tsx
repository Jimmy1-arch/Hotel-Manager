'use client'

import { AlertTriangle, Zap, Package, BellRing, ArrowRight } from 'lucide-react'
import { Role, Alert } from './TeamHubClient'

interface AlertsPanelProps {
  role: Role
  alerts: Alert[]
  onConvertToTask: (alert: Alert) => void
}

export default function AlertsPanel({ role, alerts, onConvertToTask }: AlertsPanelProps) {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between px-1">
        <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Live Vitals</h3>
        <div className="flex items-center gap-1.5">
           <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
           <span className="text-[9px] font-bold text-slate-400 capitalize">System OK</span>
        </div>
      </div>

      <div className="space-y-2">
        {alerts.length > 0 ? alerts.map(alert => (
          <div 
            key={alert.id} 
            className="p-3 bg-white border border-slate-200 rounded-xl hover:border-orange-100 transition-colors group relative overflow-hidden"
          >
            <div className={`absolute left-0 top-0 bottom-0 w-1 ${
              alert.type === 'stock' ? 'bg-orange-500' : 'bg-rose-500'
            }`} />
            
            <div className="flex justify-between items-start gap-2 mb-2">
              <h4 className="text-xs font-bold text-slate-900 leading-tight">
                {alert.title}
              </h4>
              <span className="text-[8px] font-bold text-slate-300 shrink-0">{alert.timestamp}</span>
            </div>

            <p className="text-[10px] text-slate-500 font-medium mb-3 line-clamp-2">
              {alert.content}
            </p>

            {role === 'Manager' && (
              <button
                onClick={() => onConvertToTask(alert)}
                className="w-full py-1.5 bg-slate-900 text-white rounded-lg text-[9px] font-black uppercase tracking-widest hover:bg-[#EF5A35] transition-colors"
              >
                Deploy Fix
              </button>
            )}
          </div>
        )) : (
          <div className="h-20 flex flex-col items-center justify-center border-2 border-dashed border-slate-200 rounded-xl opacity-40">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">No Alerts</span>
          </div>
        )}
      </div>

      {/* System Stats (Light Theme) */}
      <div className="mt-2 p-5 bg-emerald-50/50 border border-emerald-100 rounded-2xl relative overflow-hidden group">
        <div className="grid grid-cols-2 gap-4 relative z-10">
          <div>
            <div className="text-xl font-black tracking-tight text-emerald-700 line-height-1">98%</div>
            <div className="text-[8px] font-black uppercase text-emerald-600/50 tracking-widest mt-0.5">Efficiency</div>
          </div>
          <div>
            <div className="text-xl font-black tracking-tight text-orange-600 line-height-1">2</div>
            <div className="text-[8px] font-black uppercase text-orange-600/50 tracking-widest mt-0.5">Botches</div>
          </div>
        </div>
        <div className="mt-4 pt-4 border-t border-emerald-100/50 flex flex-col gap-2 relative z-10">
           <div className="flex justify-between items-center text-[8px] font-bold uppercase tracking-widest text-slate-400">
              <span>Kitchen Load</span>
              <span className="text-emerald-700">65%</span>
           </div>
           <div className="h-1.5 bg-emerald-100 rounded-full overflow-hidden">
              <div className="h-full bg-emerald-500 w-[65%] shadow-[0_0_10px_rgba(16,185,129,0.3)] transition-all duration-1000" />
           </div>
        </div>
      </div>
    </div>
  )
}
