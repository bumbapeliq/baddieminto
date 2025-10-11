import React from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Textarea } from '@/components/ui/textarea'
import { Button } from '@/components/ui/button'
import type { State } from '@/types'

export default function DataPage({ state, setState }: { state: State, setState: React.Dispatch<React.SetStateAction<State>> }){
  function onExport(){ const blob=new Blob([JSON.stringify(state,null,2)],{type:'application/json'}); const url=URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download='badminton-data.json'; a.click(); URL.revokeObjectURL(url) }
  function onImport(e:React.ChangeEvent<HTMLInputElement>){ const f=e.target.files?.[0]; if(!f) return; const reader=new FileReader(); reader.onload=()=>{ try{ const data=JSON.parse(String(reader.result)); if(!Array.isArray(data.players)) throw new Error('format tidak dikenal'); setState(data) ; alert('Import selesai.') }catch(err:any){ alert('Gagal import: '+err.message) } finally { e.target.value='' } }; reader.readAsText(f) }
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader><CardTitle>Backup / Restore</CardTitle></CardHeader>
        <CardContent>
          <div className="flex flex-wrap items-center gap-2">
            <Button onClick={onExport}>Export JSON</Button>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border bg-white px-3 py-2"><span>Import JSON</span><input type="file" accept="application/json" className="hidden" onChange={onImport} /></label>
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Raw JSON (readonly)</CardTitle></CardHeader>
        <CardContent><Textarea rows={16} readOnly value={JSON.stringify(state,null,2)} /></CardContent>
      </Card>
    </div>
  )
}

