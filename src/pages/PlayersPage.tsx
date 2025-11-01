import React, { useMemo, useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Select } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import type { State } from '@/types'
import { uid, pairKey } from '@/lib/core'

const RANKS = ["Pemula","Menengah","Lumayan Jago","Master Badminton"]
const fmt = (ts:number)=> new Date(ts).toLocaleString()

export default function PlayersPage({ state, setState }: { state: State, setState: React.Dispatch<React.SetStateAction<State>> }){
  const [name,setName]=useState(''); const [q,setQ]=useState(''); const [blA,setBlA]=useState(''); const [blB,setBlB]=useState('')
  const players=useMemo(()=> state.players.filter(p=>p.name.toLowerCase().includes(q.toLowerCase())).sort((a,b)=>a.name.localeCompare(b.name)),[state.players,q])

  function addPlayer(){ const n=name.trim(); if(!n) return; setState(s=>({...s, players:[...s.players, {id:uid(), name:n, rank:0, wins:0, losses:0, games:0, lastPlayed:0, active:true}]})); setName('') }
  function renamePlayer(id:string){ const p=state.players.find(x=>x.id===id); if(!p) return; const nv=prompt('Nama baru:', p.name); if(!nv||!nv.trim()) return; setState(s=>({...s, players:s.players.map(x=>x.id===id?{...x, name:nv.trim()}:x)})) }
  function deletePlayer(id:string){ const inRun=state.matches.some(m=>m.status==='ongoing'&&[...m.teamA,...m.teamB].includes(id)); if(inRun){ alert('Tidak bisa hapus: pemain sedang bermain.'); return } if(!confirm('Hapus pemain ini?')) return; setState(s=>{ const ns={...s}; Object.keys(ns.blacklist).forEach(k=>{ const [a,b]=k.split('|'); if(a===id||b===id) delete ns.blacklist[k] }); ns.players=ns.players.filter(p=>p.id!==id); return ns }) }
  function toggleActive(id:string){ setState(s=> ({...s, players: s.players.map(p=> p.id===id ? {...p, active: p.active===false ? true : false } : p)})) }
  function addBlacklist(){ if(!blA||!blB||blA===blB){ alert('Pilih dua pemain berbeda'); return } const key=pairKey(blA,blB); setState(s=>({...s, blacklist:{...s.blacklist, [key]:true}})) }
  function removeBlacklist(key:string){ setState(s=>{ const nb={...s.blacklist}; delete nb[key]; return {...s, blacklist: nb} }) }

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
      <Card>
        <CardHeader>
          <CardTitle>Tambah Pemain</CardTitle>
          <Badge variant="blue">Rank awal: Pemula</Badge>
        </CardHeader>
        <CardContent>
          <div className="flex gap-2">
            <Input placeholder="Nama pemain" value={name} onChange={e=>setName(e.target.value)} onKeyDown={e=> e.key==='Enter' && addPlayer()} />
            <Button onClick={addPlayer}>Tambah</Button>
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Daftar Pemain</CardTitle>
          <div className="w-56"><Input placeholder="Cari nama..." value={q} onChange={e=>setQ(e.target.value)} /></div>
        </CardHeader>
        <CardContent>
          {players.length===0? <div className="text-slate-600">Belum ada pemain.</div> : (
            <div className="space-y-2">
              {players.map(p=>{ const wr = p.games? Math.round((p.wins/p.games)*100):0; const inactive=p.active===false; return (
                <div key={p.id} className={"rounded-lg border p-3 " + (inactive?"border-slate-200 bg-slate-100 opacity-70":"border-slate-200 bg-slate-50")}>
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold truncate max-w-[180px] sm:max-w-[260px]">{p.name}</span>
                        <Badge>{RANKS[p.rank]}</Badge>
                        <Badge variant="green">WR {wr}%</Badge>
                        {inactive && <Badge variant="gray">Nonaktif</Badge>}
                      </div>
                      <div className="text-sm text-slate-600">Menang: {p.wins} • Kalah: {p.losses} • Main: {p.games} {p.lastPlayed?`• Terakhir: ${fmt(p.lastPlayed)}`:''}</div>
                    </div>
                    <div className="flex flex-shrink-0 gap-2 self-start sm:self-center">
                      <Button onClick={()=>toggleActive(p.id)}>{inactive? 'Aktifkan' : 'Nonaktifkan'}</Button>
                      <Button variant="secondary" onClick={()=>renamePlayer(p.id)}>Rename</Button>
                      <Button variant="destructive" onClick={()=>deletePlayer(p.id)}>Hapus</Button>
                    </div>
                  </div>
                </div>
              )})}
            </div>
          )}
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Blacklist Pair</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex gap-2">
            <Select value={blA} onChange={e=>setBlA(e.target.value)}>
              <option value="">Pilih pemain A</option>
              {state.players.slice().sort((a,b)=>a.name.localeCompare(b.name)).map(p=>(<option key={p.id} value={p.id}>{p.name}</option>))}
            </Select>
            <Select value={blB} onChange={e=>setBlB(e.target.value)}>
              <option value="">Pilih pemain B</option>
              {state.players.slice().sort((a,b)=>a.name.localeCompare(b.name)).map(p=>(<option key={p.id} value={p.id}>{p.name}</option>))}
            </Select>
            <Button onClick={addBlacklist}>Tambah</Button>
          </div>
          <div className="mt-4 space-y-2">
            {Object.keys(state.blacklist).length===0? <div className="text-slate-600">Belum ada pasangan ter-blacklist.</div> : (
              Object.keys(state.blacklist).map(k=>{ const [a,b]=k.split('|'); const pa=state.players.find(p=>p.id===a); const pb=state.players.find(p=>p.id===b); return (
                <div key={k} className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <div className="font-medium">{pa?.name||'Unknown'} A- {pb?.name||'Unknown'}</div>
                  <Button variant="destructive" onClick={()=>removeBlacklist(k)}>Hapus</Button>
                </div>
              )})
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

