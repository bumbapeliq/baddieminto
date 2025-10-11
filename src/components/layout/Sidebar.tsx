import React from 'react'
import { Users, LayoutGrid, History, Settings, Database, Trophy } from 'lucide-react'
import { cn } from '@/lib/utils'

type Item = { key: string; label: string; icon: React.ReactNode }

const items: Item[] = [
  { key: 'players', label: 'Pemain', icon: <Users size={16}/> },
  { key: 'courts', label: 'Lapangan', icon: <LayoutGrid size={16}/> },
  { key: 'leaderboard', label: 'Leaderboard', icon: <Trophy size={16}/> },
  { key: 'history', label: 'History', icon: <History size={16}/> },
  { key: 'settings', label: 'Pengaturan', icon: <Settings size={16}/> },
  { key: 'data', label: 'Data', icon: <Database size={16}/> },
]

export function Sidebar({ active, onSelect }: { active: string; onSelect: (key: string) => void }){
  return (
    <aside className="border-r border-slate-200 bg-white/80 backdrop-blur dark:bg-slate-900/60">
      <div className="mx-auto hidden h-full w-full max-w-7xl px-3 py-4 sm:block">
        <div className="mb-4 px-2 text-sm font-semibold text-slate-700 dark:text-slate-300">Menu</div>
        <nav className="space-y-1">
          {items.map(it => (
            <button key={it.key} onClick={()=>onSelect(it.key)} className={cn(
              'flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm',
              active===it.key ? 'bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-200' : 'hover:bg-slate-100 text-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
            )}>
              {it.icon}<span>{it.label}</span>
            </button>
          ))}
        </nav>
      </div>
    </aside>
  )
}
