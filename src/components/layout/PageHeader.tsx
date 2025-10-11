import React from 'react'

export function PageHeader({ title, subtitle }: { title: string; subtitle?: string }){
  return (
    <div className="mb-2">
      <div className="text-xl font-bold text-slate-800">{title}</div>
      {subtitle && <div className="text-sm text-slate-500">{subtitle}</div>}
    </div>
  )
}

