import React from 'react'
import { Home, Users, LayoutGrid, Trophy, History, Wrench, Menu, X } from 'lucide-react'
import { cn } from '@/lib/utils'

type TabKey = 'dashboard'|'players'|'courts'|'leaderboard'|'history'|'settings'|'data'|'misc'

const NAV: Array<{ key: TabKey; label: string; icon: React.ReactNode }> = [
  { key: 'dashboard', label: 'Dashboard', icon: <Home size={16}/> },
  { key: 'players', label: 'Pemain', icon: <Users size={16}/> },
  { key: 'courts', label: 'Lapangan', icon: <LayoutGrid size={16}/> },
  { key: 'leaderboard', label: 'Leaderboard', icon: <Trophy size={16}/> },
  { key: 'history', label: 'History', icon: <History size={16}/> },
  { key: 'misc', label: 'Misc', icon: <Wrench size={16}/> },
]

export function Header({ title, active, onSelect }: { title: string; active: TabKey; onSelect: (k: TabKey) => void }){
  const [open, setOpen] = React.useState(false)
  return (
    <header className="border-b border-slate-200 bg-white/70 backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center justify-between gap-3">
          <img
            src="https://badminton.rotinoo.com/roti_racket.png"
            alt="Logo"
            className="h-8 w-8 rounded-lg object-cover"
          />
          <h1 className="text-lg font-bold text-slate-900">{title}</h1>
          <button
            aria-label={open ? 'Tutup menu' : 'Buka menu'}
            className="ml-auto inline-flex items-center rounded-lg border border-slate-200 p-2 sm:hidden"
            onClick={()=>setOpen(o=>!o)}
          >
            {open ? <X size={18}/> : <Menu size={18}/>}<span className="sr-only">Menu</span>
          </button>
        </div>
        <nav className="hidden items-center gap-2 sm:flex">
          {NAV.map(item => (
            <button
              key={item.key}
              onClick={() => onSelect(item.key)}
              className={cn(
                'inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm',
                active===item.key ? 'bg-emerald-100 text-emerald-700 border-emerald-200' : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              )}
            >
              {item.icon}<span>{item.label}</span>
            </button>
          ))}
        </nav>
        <div className="hidden sm:block" />
      </div>
      {open && (
        <div className="mx-auto block max-w-7xl px-4 pb-3 sm:hidden">
          <nav className="grid gap-2">
            {NAV.map(item => (
              <button
                key={item.key}
                onClick={() => { onSelect(item.key); setOpen(false) }}
                className={cn(
                  'inline-flex items-center justify-start gap-2 rounded-lg border px-3 py-2 text-sm',
                  active===item.key ? 'bg-emerald-100 text-emerald-700 border-emerald-200' : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                )}
              >
                {item.icon}<span>{item.label}</span>
              </button>
            ))}
          </nav>
        </div>
      )}
    </header>
  )
}
