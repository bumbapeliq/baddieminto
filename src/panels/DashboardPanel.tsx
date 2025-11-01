import React, { useMemo, useState } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Users, MapPin, Trophy, TrendingUp, Timer, Pencil } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Select } from '@/components/ui/select'
import { getCurrentlyPlayingIds, pickPlayersForMatch } from '@/lib/core'

type Player = { id: string; name: string; rank: number; wins: number; losses: number; games: number; active?: boolean }
type Court = { id: string; name: string; currentMatchId: string | null }
type Match = { status: 'ongoing'|'completed'|'canceled'; ts: number; teamA: string[]; teamB: string[]; winner: null|'A'|'B'; snapshotNames: Record<string,string> }
export type DashboardState = { players: Player[]; courts: Court[]; matches: Match[] }

const RANKS = ["Pemula","Menengah","Lumayan Jago","Master Badminton"]

function computeSortedPlayers(state: DashboardState){
  // Simple: sort by wins desc, then winrate desc, then games desc
  return state.players
    .slice()
    .map(p=> ({...p, winrate: p.games? Math.round((p.wins/p.games)*100):0}))
    .sort((a,b)=> b.wins - a.wins || b.winrate - a.winrate || b.games - a.games)
}

export default function DashboardPanel({ state, onStartMatch, onStartMatchManual, onEditMatch, onFinishMatch, onCancelMatch }: { state: DashboardState, onStartMatch: (courtId: string)=>void, onStartMatchManual?: (courtId: string, A: string[], B: string[])=>void, onEditMatch?: (matchId: string, A: string[], B: string[])=>void, onFinishMatch: (matchId: string, winner: 'A'|'B')=>void, onCancelMatch: (matchId: string)=>void }){
  const totalPlayers = state.players.length
  const readyCourts = state.courts.filter(c=>!c.currentMatchId).length
  const totalMatches = state.matches.filter(m=>m.status==='completed').length
  const list = useMemo(()=> computeSortedPlayers(state), [state.players])
  const [sel, setSel] = useState<Record<string,{A1?:string,A2?:string,B1?:string,B2?:string}>>({})
  const [editing, setEditing] = useState<Record<string,boolean>>({})

  return (
    <div className="space-y-6">
      {/* Hero */}
      <div className="rounded-2xl bg-gradient-to-r from-emerald-500 to-amber-400 p-6 text-white shadow-sm">
        <div className="text-2xl font-bold">Badminton Match</div>
        <div className="text-white/90">Randomizer & Tracking System</div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <div className="text-sm text-slate-600">Total Pemain</div>
              <div className="text-3xl font-bold">{totalPlayers}</div>
              <div className="text-xs text-slate-500">Terdaftar dalam sistem</div>
            </div>
            <div className="rounded-xl bg-emerald-50 p-3 text-emerald-600"><Users /></div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <div className="text-sm text-slate-600">Lapangan Aktif</div>
              <div className="text-3xl font-bold">{readyCourts}</div>
              <div className="text-xs text-slate-500">Siap untuk pertandingan</div>
            </div>
            <div className="rounded-xl bg-emerald-50 p-3 text-emerald-600"><MapPin /></div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <div className="text-sm text-slate-600">Total Match</div>
              <div className="text-3xl font-bold">{totalMatches}</div>
              <div className="text-xs text-slate-500">Pertandingan yang dimainkan</div>
            </div>
            <div className="rounded-xl bg-emerald-50 p-3 text-emerald-600"><Trophy /></div>
          </CardContent>
        </Card>
      </div>
      {/* Matches per Court (Generate from here) */}
      <Card>
        <CardContent className="p-5">
          <div className="mb-3 flex items-center gap-2 text-slate-700"><MapPin size={16}/> <span className="font-semibold">Pertandingan per Lapangan</span></div>
          <div className="grid grid-cols-1 gap-4">
            {state.courts.length===0 && <div className="text-slate-600">Tambahkan lapangan di tab Lapangan terlebih dahulu.</div>}
            {state.courts.map((c, idx)=>{
              const m = c.currentMatchId ? state.matches.find(x=>x.id===c.currentMatchId) : null
              if(!m) return (
                <div key={c.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <div className="mb-3 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="grid h-7 w-7 place-items-center rounded-full bg-emerald-100 text-emerald-700 text-sm font-semibold">{idx+1}</div>
                      <div className="font-semibold text-slate-800">{c.name || 'Lapangan'}</div>
                    </div>
                    <Button onClick={()=>onStartMatch(c.id)}>Generate Pertandingan</Button>
                  </div>
                  {sel[c.id] ? (
                    <div className="space-y-2">
                      {editing[c.id] ? (
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                          {(() => {
                            const playing = getCurrentlyPlayingIds(state.matches)
                            const options = state.players.filter(p=> (p.active !== false) && !playing.has(p.id)).map(p=>({value:p.id, label:p.name}))
                            const cur = sel[c.id] || {}
                            return (
                              <>
                                <div>
                                  <div className="mb-1 text-sm text-slate-700">Tim A</div>
                                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                                    <Select value={cur.A1||''} onChange={e=> setSel(s=> ({...s, [c.id]: {...(s[c.id]||{}), A1: e.target.value}}))}>
                                      <option value="">Pilih Pemain</option>
                                      {options.map(o=> <option key={o.value} value={o.value}>{o.label}</option>)}
                                    </Select>
                                    <Select value={cur.A2||''} onChange={e=> setSel(s=> ({...s, [c.id]: {...(s[c.id]||{}), A2: e.target.value}}))}>
                                      <option value="">Pilih Pemain</option>
                                      {options.map(o=> <option key={o.value} value={o.value}>{o.label}</option>)}
                                    </Select>
                                  </div>
                                </div>
                                <div>
                                  <div className="mb-1 text-sm text-slate-700">Tim B</div>
                                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                                    <Select value={cur.B1||''} onChange={e=> setSel(s=> ({...s, [c.id]: {...(s[c.id]||{}), B1: e.target.value}}))}>
                                      <option value="">Pilih Pemain</option>
                                      {options.map(o=> <option key={o.value} value={o.value}>{o.label}</option>)}
                                    </Select>
                                    <Select value={cur.B2||''} onChange={e=> setSel(s=> ({...s, [c.id]: {...(s[c.id]||{}), B2: e.target.value}}))}>
                                      <option value="">Pilih Pemain</option>
                                      {options.map(o=> <option key={o.value} value={o.value}>{o.label}</option>)}
                                    </Select>
                                  </div>
                                </div>
                              </>
                            )
                          })()}
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 items-stretch gap-3 sm:grid-cols-[1fr_auto_1fr]">
                          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                            <div className="mb-1 font-medium text-slate-700">Tim A</div>
                            <div className="flex flex-wrap gap-2">
                              <span className="rounded-full bg-white px-3 py-1 text-sm text-slate-800 shadow-sm border border-slate-200">{state.players.find(p=>p.id===sel[c.id].A1)?.name||'?'}</span>
                              <span className="rounded-full bg-white px-3 py-1 text-sm text-slate-800 shadow-sm border border-slate-200">{state.players.find(p=>p.id===sel[c.id].A2)?.name||'?'}</span>
                            </div>
                          </div>
                          <div className="grid place-items-center text-slate-400">VS</div>
                          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                            <div className="mb-1 font-medium text-slate-700">Tim B</div>
                            <div className="flex flex-wrap gap-2">
                              <span className="rounded-full bg-white px-3 py-1 text-sm text-slate-800 shadow-sm border border-slate-200">{state.players.find(p=>p.id===sel[c.id].B1)?.name||'?'}</span>
                              <span className="rounded-full bg-white px-3 py-1 text-sm text-slate-800 shadow-sm border border-slate-200">{state.players.find(p=>p.id===sel[c.id].B2)?.name||'?'}</span>
                            </div>
                          </div>
                        </div>
                      )}
                      <div className="text-xs text-slate-500">Diacak otomatis. Klik Edit untuk mengubah sebelum mulai.</div>
                    </div>
                  ) : (
                    <div className="text-sm text-slate-600">Pemain dipilih adil (jarang main & lama tidak main) serta hormati blacklist.</div>
                  )}
                </div>
              )
              const name = (id:string)=> m.snapshotNames[id] || state.players.find(p=>p.id===id)?.name || 'Unknown'
              return (
                <div key={c.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <div className="mb-3 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="grid h-7 w-7 place-items-center rounded-full bg-emerald-100 text-emerald-700 text-sm font-semibold">{idx+1}</div>
                      <div className="font-semibold text-slate-800">{c.name || 'Lapangan'}</div>
                      <Badge variant="yellow">Sedang main</Badge>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="text-xs text-slate-500 hidden sm:flex items-center gap-2"><Timer size={14}/> <span>Mulai: {new Date(m.ts).toLocaleString()}</span></div>
                      {!editing[c.id] ? (
                        <Button variant="outline" size="sm" onClick={()=> { setEditing(e=>({...e, [c.id]: true})); setSel(s=>({...s, [c.id]: { A1:m.teamA[0], A2:m.teamA[1], B1:m.teamB[0], B2:m.teamB[1] }})) }}><Pencil size={16}/> Edit</Button>
                      ) : (
                        <Button variant="outline" size="sm" onClick={()=> setEditing(e=>{ const ne={...e}; delete ne[c.id]; return ne })}>Selesai</Button>
                      )}
                    </div>
                  </div>
                  {editing[c.id] ? (
                    <div className="space-y-2">
                      {(() => {
                        const playing = getCurrentlyPlayingIds(state.matches)
                        const current = [...m.teamA, ...m.teamB]
                        current.forEach(id=> playing.delete(id))
                        const options = state.players.filter(p=> (p.active !== false) && !playing.has(p.id)).map(p=>({value:p.id, label:p.name}))
                        const cur = sel[c.id] || { A1:m.teamA[0], A2:m.teamA[1], B1:m.teamB[0], B2:m.teamB[1] }
                        return (
                          <>
                            <div className="grid grid-cols-1 items-stretch gap-3 sm:grid-cols-[1fr_auto_1fr]">
                              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                                <div className="mb-1 font-medium text-slate-700">Tim A</div>
                                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                                  <Select value={cur.A1||''} onChange={e=> setSel(s=> ({...s, [c.id]: {...(s[c.id]||{}), A1: e.target.value}}))}>
                                    <option value="">Pilih Pemain</option>
                                    {options.map(o=> <option key={o.value} value={o.value}>{o.label}</option>)}
                                  </Select>
                                  <Select value={cur.A2||''} onChange={e=> setSel(s=> ({...s, [c.id]: {...(s[c.id]||{}), A2: e.target.value}}))}>
                                    <option value="">Pilih Pemain</option>
                                    {options.map(o=> <option key={o.value} value={o.value}>{o.label}</option>)}
                                  </Select>
                                </div>
                              </div>
                              <div className="grid place-items-center text-slate-400">VS</div>
                              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                                <div className="mb-1 font-medium text-slate-700">Tim B</div>
                                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                                  <Select value={cur.B1||''} onChange={e=> setSel(s=> ({...s, [c.id]: {...(s[c.id]||{}), B1: e.target.value}}))}>
                                    <option value="">Pilih Pemain</option>
                                    {options.map(o=> <option key={o.value} value={o.value}>{o.label}</option>)}
                                  </Select>
                                  <Select value={cur.B2||''} onChange={e=> setSel(s=> ({...s, [c.id]: {...(s[c.id]||{}), B2: e.target.value}}))}>
                                    <option value="">Pilih Pemain</option>
                                    {options.map(o=> <option key={o.value} value={o.value}>{o.label}</option>)}
                                  </Select>
                                </div>
                              </div>
                            </div>
                            <div className="mt-2 flex flex-wrap gap-2">
                              <Button onClick={()=>{
                                const s2 = sel[c.id] || {}
                                const A=[s2.A1, s2.A2].filter(Boolean) as string[]
                                const B=[s2.B1, s2.B2].filter(Boolean) as string[]
                                if(A.length!==2||B.length!==2){ alert('Pilih 2 pemain untuk masing-masing tim.'); return }
                                if(new Set([...A,...B]).size!==4){ alert('Pemain tidak boleh ganda.'); return }
                                onEditMatch && onEditMatch(m.id, A, B)
                                setEditing(e=>{ const ne={...e}; delete ne[c.id]; return ne })
                              }}>Simpan</Button>
                              <Button variant="warning" onClick={()=> setEditing(e=>{ const ne={...e}; delete ne[c.id]; return ne })}>Batal</Button>
                            </div>
                          </>
                        )
                      })()}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 items-stretch gap-3 sm:grid-cols-[1fr_auto_1fr]">
                      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                        <div className="mb-1 font-medium text-slate-700">Tim A</div>
                        <div className="flex flex-wrap gap-2">
                          <span className="rounded-full bg-white px-3 py-1 text-sm text-slate-800 shadow-sm border border-slate-200">{name(m.teamA[0])}</span>
                          <span className="rounded-full bg-white px-3 py-1 text-sm text-slate-800 shadow-sm border border-slate-200">{name(m.teamA[1])}</span>
                        </div>
                      </div>
                      <div className="grid place-items-center text-slate-400">VS</div>
                      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                        <div className="mb-1 font-medium text-slate-700">Tim B</div>
                        <div className="flex flex-wrap gap-2">
                          <span className="rounded-full bg-white px-3 py-1 text-sm text-slate-800 shadow-sm border border-slate-200">{name(m.teamB[0])}</span>
                          <span className="rounded-full bg-white px-3 py-1 text-sm text-slate-800 shadow-sm border border-slate-200">{name(m.teamB[1])}</span>
                        </div>
                      </div>
                    </div>
                  )}
                  <div className="mt-4 flex flex-wrap gap-2">
                    <Button variant="success" onClick={()=>onFinishMatch(m.id,'A')}>Tim A Menang</Button>
                    <Button variant="success" onClick={()=>onFinishMatch(m.id,'B')}>Tim B Menang</Button>
                    <Button variant="warning" onClick={()=>onCancelMatch(m.id)}>Batalkan</Button>
                  </div>
                </div>
              )
            })}
          </div>
        </CardContent>
      </Card>

      {/* Players list */}
      <Card>
        <CardContent className="p-5">
          <div className="mb-3 flex items-center gap-2 text-slate-700"><TrendingUp size={16}/> <span className="font-semibold">Semua Pemain</span></div>
          <div className="space-y-2">
            {list.length===0 ? (
              <div className="text-slate-600">Belum ada data pemain.</div>
            ) : list.map((p, idx) => (
              <div key={p.id} className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 p-3">
                <div className="flex items-center gap-3">
                  <div className="grid h-8 w-8 place-items-center rounded-full bg-emerald-100 text-emerald-700">{idx+1}</div>
                  <div>
                    <div className="font-semibold text-slate-800">{p.name}</div>
                    <div className="text-xs text-slate-500">{RANKS[p.rank]}</div>
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-semibold text-emerald-600">{p.wins}W</div>
                  <div className="text-xs text-slate-500">{p.losses}L</div>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
