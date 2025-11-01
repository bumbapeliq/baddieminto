import React, { useState } from 'react'
import { Header } from '@/components/layout/Header'
import { PageHeader } from '@/components/layout/PageHeader'
import DashboardPanel from '@/panels/DashboardPanel'
import LeaderboardPanel from '@/panels/LeaderboardPanel'
import PlayersPage from '@/pages/PlayersPage'
import CourtsPage from '@/pages/CourtsPage'
import HistoryPage from '@/pages/HistoryPage'
import SettingsPage from '@/pages/SettingsPage'
import DataPage from '@/pages/DataPage'
import MiscPage from '@/pages/MiscPage'
import type { State, Match } from '@/types'
import { uid, now, pickPlayersForMatch, rankForWins, getCurrentlyPlayingIds, isPairBlacklisted } from '@/lib/core'
import { useLocalState } from '@/hooks/useLocalState'

export default function App(){
  const [state, setState] = useLocalState()
  const [tab, setTab] = useState<'dashboard'|'players'|'courts'|'leaderboard'|'history'|'settings'|'data'|'misc'>('dashboard')

  function startMatchOnCourt(courtId:string){
    const court = state.courts.find(c=>c.id===courtId); if(!court) return alert('Lapangan tidak ditemukan');
    if(court.currentMatchId){ const m = state.matches.find(m=>m.id===court.currentMatchId); if(m&&m.status==='ongoing') return alert('Lapangan ini masih ada pertandingan berjalan.') }
    const sel = pickPlayersForMatch(state); if(!sel) return alert('Tidak cukup pemain atau kombinasi gagal (blacklist).');
    const ids=[...sel.A,...sel.B]; const snapshotNames:Record<string,string>={}; ids.forEach(id=>{ const p=state.players.find(x=>x.id===id); if(p) snapshotNames[id]=p.name })
    const match:Match={ id:uid(), courtId, ts:now(), teamA:sel.A, teamB:sel.B, status:'ongoing', winner:null, snapshotNames }
    setState(s=>({...s, matches:[...s.matches, match], courts:s.courts.map(c=>c.id===courtId?{...c, currentMatchId: match.id}:c)}))
  }

  function startMatchOnCourtManual(courtId:string, A:string[], B:string[]){
    const court = state.courts.find(c=>c.id===courtId); if(!court) return alert('Lapangan tidak ditemukan');
    if(court.currentMatchId){ const m = state.matches.find(m=>m.id===court.currentMatchId); if(m&&m.status==='ongoing') return alert('Lapangan ini masih ada pertandingan berjalan.') }
    const playing = getCurrentlyPlayingIds(state.matches)
    const all = [...A,...B]
    if(all.length!==4 || new Set(all).size!==4) return alert('Pilih 4 pemain berbeda.')
    if(all.some(id=>playing.has(id))) return alert('Ada pemain yang sedang bermain.')
    // Disallow selecting inactive players
    const inactive = all.filter(id=> state.players.find(p=>p.id===id)?.active===false)
    if(inactive.length>0) return alert('Ada pemain nonaktif dalam pilihan.')
    if(isPairBlacklisted(state.blacklist, A[0], A[1]) || isPairBlacklisted(state.blacklist, B[0], B[1])) return alert('Pasangan ter-blacklist, pilih kombinasi lain.')
    const snapshotNames:Record<string,string>={}
    all.forEach(id=>{ const p=state.players.find(x=>x.id===id); if(p) snapshotNames[id]=p.name })
    const match:Match={ id:uid(), courtId, ts:now(), teamA:A, teamB:B, status:'ongoing', winner:null, snapshotNames }
    setState(s=>({...s, matches:[...s.matches, match], courts:s.courts.map(c=>c.id===courtId?{...c, currentMatchId: match.id}:c)}))
  }

  function editOngoingMatch(matchId:string, A:string[], B:string[]){
    setState(s=>{
      const m = s.matches.find(x=>x.id===matchId); if(!m||m.status!=='ongoing') return s
      const playing = getCurrentlyPlayingIds(s.matches)
      // allow current 4 to be re-selected
      ;[...m.teamA, ...m.teamB].forEach(id=> playing.delete(id))
      const all=[...A,...B]
      if(all.length!==4 || new Set(all).size!==4){ alert('Pilih 4 pemain berbeda.'); return s }
      if(all.some(id=>playing.has(id))){ alert('Ada pemain yang sedang bermain.'); return s }
      const inactive = all.filter(id=> s.players.find(p=>p.id===id)?.active===false)
      if(inactive.length>0){ alert('Ada pemain nonaktif dalam pilihan.'); return s }
      if(isPairBlacklisted(s.blacklist, A[0], A[1]) || isPairBlacklisted(s.blacklist, B[0], B[1])){ alert('Pasangan ter-blacklist, pilih kombinasi lain.'); return s }
      const snapshotNames:Record<string,string>={}
      all.forEach(id=>{ const p=s.players.find(x=>x.id===id); if(p) snapshotNames[id]=p.name })
      const matches = s.matches.map(x=> x.id===matchId?{...x, teamA:A, teamB:B, snapshotNames: {...x.snapshotNames, ...snapshotNames}}:x)
      return {...s, matches}
    })
  }

  function finishMatch(matchId:string, winner:'A'|'B'){
    setState(s=>{
      const m = s.matches.find(x=>x.id===matchId); if(!m||m.status!=='ongoing') return s
      const win = winner==='A'? m.teamA : m.teamB; const lose = winner==='A'? m.teamB : m.teamA
      const players = s.players.map(p=>{
        if(win.includes(p.id)){
          const wins=p.wins+1; const games=p.games+1; return {...p, wins, games, lastPlayed: now(), rank: rankForWins(wins, s.settings.promotionThresholds)}
        } else if(lose.includes(p.id)){
          const losses=p.losses+1; const games=p.games+1; return {...p, losses, games, lastPlayed: now(), rank: rankForWins(p.wins, s.settings.promotionThresholds)}
        }
        return p
      })
      const matches = s.matches.map(x=> x.id===matchId?{...x, status:'completed', winner}:x)
      const courts = s.courts.map(c=> c.id===m.courtId && c.currentMatchId===m.id ? {...c, currentMatchId:null} : c)
      return {...s, players, matches, courts}
    })
  }

  function cancelMatch(matchId:string){
    if(!confirm('Batalkan pertandingan ini?')) return
    setState(s=>{
      const m = s.matches.find(x=>x.id===matchId); if(!m||m.status!=='ongoing') return s
      const matches = s.matches.map(x=> x.id===matchId?{...x, status:'canceled'}:x)
      const courts = s.courts.map(c=> c.id===m.courtId && c.currentMatchId===m.id ? {...c, currentMatchId:null} : c)
      return {...s, matches, courts}
    })
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Header
        title="Badminton Match"
        active={tab}
        onSelect={(k)=>{
          setTab(k)
          const id = `sec-${k}`
          requestAnimationFrame(()=>{
            const el = document.getElementById(id)
            if(el) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
          })
        }}
      />
      <main className="mx-auto max-w-7xl space-y-10 px-4 py-6">
        <section id="sec-dashboard">
          <DashboardPanel
            state={state}
            onStartMatch={startMatchOnCourt}
            onStartMatchManual={startMatchOnCourtManual}
            onEditMatch={editOngoingMatch}
            onFinishMatch={finishMatch}
            onCancelMatch={cancelMatch}
          />
        </section>

        <section id="sec-players">
          <PageHeader title="Pemain" subtitle="Kelola pemain, rank, dan blacklist pasangan" />
          <PlayersPage state={state} setState={setState} />
        </section>

        <section id="sec-courts">
          <PageHeader title="Lapangan & Pertandingan" subtitle="Atur lapangan dan jalankan pertandingan" />
          <CourtsPage state={state} setState={setState} onStart={startMatchOnCourt} onFinish={finishMatch} onCancel={cancelMatch} />
        </section>

        <section id="sec-leaderboard">
          <PageHeader title="Leaderboard" subtitle="Peringkat ELO dan performa pemain" />
          <LeaderboardPanel state={state} />
        </section>

        <section id="sec-history">
          <PageHeader title="History" subtitle="Daftar pertandingan yang telah selesai" />
          <HistoryPage state={state} setState={setState} />
        </section>

        <section id="sec-settings">
          <PageHeader title="Pengaturan" subtitle="Threshold peringkat dan preferensi" />
          <SettingsPage state={state} setState={setState} />
        </section>

        <section id="sec-data">
          <PageHeader title="Data" subtitle="Backup dan restore data localStorage" />
          <DataPage state={state} setState={setState} />
        </section>

        <section id="sec-misc">
          <PageHeader title="Misc" subtitle="Utilitas tambahan seperti clear data" />
          <MiscPage state={state} setState={setState} />
        </section>

        <footer className="py-6 text-center text-xs text-slate-500">Data disimpan lokal (localStorage). Gunakan Export/Import JSON untuk backup.</footer>
      </main>
    </div>
  )
}
