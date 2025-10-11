import React from 'react'
import { Card, CardContent } from '@/components/ui/card'

export function StatCard({ label, value }: { label: string; value: React.ReactNode }){
  return (
    <Card>
      <CardContent className="p-4">
        <div className="text-xs uppercase tracking-wide text-slate-500">{label}</div>
        <div className="mt-1 text-2xl font-semibold text-slate-800 dark:text-slate-100">{value}</div>
      </CardContent>
    </Card>
  )
}

