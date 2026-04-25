'use client'

import { useState } from 'react'
import { Plus, CheckCircle2, Clock, Circle, ArrowUpCircle, Filter, ChevronDown, ListTodo } from 'lucide-react'
import { Role, Task } from './TeamHubClient'

interface TaskManagerProps {
  role: Role
  tasks: Task[]
  onAddTask: (task: Omit<Task, 'id' | 'status'>) => void
  onUpdateStatus: (id: string, status: Task['status']) => void
}

export default function TaskManager({ role, tasks, onAddTask, onUpdateStatus }: TaskManagerProps) {
  const [showAddForm, setShowAddForm] = useState(false)
  const [newTask, setNewTask] = useState<Omit<Task, 'id' | 'status'>>({
    title: '',
    assigned_to: 'Kitchen',
    priority: 'Medium',
    description: ''
  })

  const filteredTasks = role === 'Manager' 
    ? tasks 
    : tasks.filter(t => t.assigned_to === (role === 'Head Cook' ? 'Kitchen' : 'Floor Staff'))

  const handleAddTask = () => {
    if (!newTask.title.trim()) return
    onAddTask(newTask)
    setNewTask({ title: '', assigned_to: 'Kitchen', priority: 'Medium', description: '' })
    setShowAddForm(false)
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between px-1">
        <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Tasks</h3>
        {role === 'Manager' && (
          <button 
            onClick={() => setShowAddForm(!showAddForm)}
            className="h-6 w-6 rounded-md bg-emerald-600 text-white flex items-center justify-center hover:bg-emerald-700 transition-colors"
          >
            <Plus className={`h-4 w-4 transition-transform ${showAddForm ? 'rotate-45' : ''}`} />
          </button>
        )}
      </div>

      {showAddForm && (
        <div className="p-4 bg-white border border-slate-200 rounded-xl shadow-sm space-y-3 animate-in zoom-in-95 duration-200">
           <input
             type="text"
             value={newTask.title}
             onChange={(e) => setNewTask({ ...newTask, title: e.target.value })}
             placeholder="Task title..."
             className="w-full h-9 px-3 rounded-lg bg-slate-50 border border-slate-200 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
           />
           <div className="grid grid-cols-2 gap-2">
              <select
                value={newTask.assigned_to}
                onChange={(e) => setNewTask({ ...newTask, assigned_to: e.target.value as any })}
                className="h-8 px-2 rounded-lg bg-slate-50 border border-slate-200 text-[10px] font-bold outline-none"
              >
                <option value="Kitchen">Kitchen</option>
                <option value="Floor Staff">Floor Staff</option>
              </select>
              <select
                value={newTask.priority}
                onChange={(e) => setNewTask({ ...newTask, priority: e.target.value as any })}
                className="h-8 px-2 rounded-lg bg-slate-50 border border-slate-200 text-[10px] font-bold outline-none"
              >
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>
           </div>
           <button
             onClick={handleAddTask}
             className="w-full h-9 bg-emerald-600 text-white rounded-lg text-[10px] font-black uppercase tracking-widest hover:bg-emerald-700 transition-colors"
           >
             Assign Task
           </button>
        </div>
      )}

      <div className="space-y-2">
        {filteredTasks.length > 0 ? filteredTasks.map(task => (
          <div 
            key={task.id} 
            className="p-3 bg-white border border-slate-200 rounded-xl hover:border-slate-300 transition-colors group"
          >
            <div className="flex items-start justify-between gap-3 mb-2">
              <div className="flex items-start gap-2">
                <div onClick={() => onUpdateStatus(task.id, task.status === 'completed' ? 'pending' : 'completed')} className="mt-0.5 cursor-pointer">
                  {task.status === 'completed' ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                  ) : (
                    <Circle className="h-4 w-4 text-slate-200 group-hover:text-slate-400" />
                  )}
                </div>
                <h4 className={`text-xs font-bold tracking-tight ${task.status === 'completed' ? 'text-slate-300 line-through' : 'text-slate-700'}`}>
                  {task.title}
                </h4>
              </div>
              <span className={`text-[8px] font-black px-1.5 py-0.5 rounded uppercase ${
                task.priority === 'High' ? 'bg-red-50 text-red-600' : 'bg-amber-50 text-amber-600'
              }`}>
                {task.priority}
              </span>
            </div>
            
            <div className="flex items-center justify-between text-[9px] font-bold text-slate-400 uppercase tracking-tighter">
               <span>{task.assigned_to}</span>
               <div className="flex gap-1">
                 {(['pending', 'in-progress', 'completed'] as Task['status'][]).map(s => (
                   <button
                     key={s}
                     onClick={() => onUpdateStatus(task.id, s)}
                     className={`transition-colors ${task.status === s ? 'text-slate-900' : 'hover:text-slate-600'}`}
                   >
                     {s[0]}
                   </button>
                 ))}
               </div>
            </div>
          </div>
        )) : (
          <div className="h-20 flex flex-col items-center justify-center border-2 border-dashed border-slate-200 rounded-xl opacity-40">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">No Active Tasks</span>
          </div>
        )}
      </div>
    </div>
  )
}
