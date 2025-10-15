/* @jsx React.createElement */
const { useState, useMemo, useEffect } = React;

// ---------- Utilities ----------
const uid = () => Math.random().toString(36).slice(2, 10);
const now = () => Date.now();
const RANKS = ["Pemula", "Menengah", "Lumayan Jago", "Master Badminton"];
const STORAGE_KEY = 'badmintonDataV1';
const pairKey = (a,b) => [a,b].sort().join('|');
const fmt = (ts) => new Date(ts).toLocaleString();

function rankForWins(wins, thresholds){
  const [t1, t2, t3] = thresholds;
  if (wins >= t3) return 3;
  if (wins >= t2) return 2;
  if (wins >= t1) return 1;
  return 0;
}

function DefaultState(){
  return {
    players: [],
    courts: [],
    blacklist: {},
    matches: [],
    settings: { promotionThresholds: [5, 15, 30], recentPairLimit: 5 },
    meta: { createdAt: now(), updatedAt: now(), version: 1 }
  };
}

function useLocalState(){
  const [state, setState] = useState(() => {
    try { const raw = localStorage.getItem(STORAGE_KEY); return raw ? JSON.parse(raw) : DefaultState(); }
    catch { return DefaultState(); }
  });
  useEffect(() => {
    const s = { ...state, meta: { ...state.meta, updatedAt: now() } };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
  }, [state]);
  return [state, setState];
}

// ---------- Core Logic ----------
function recomputeAllRanks(players, thresholds){
  return players.map(p => ({ ...p, rank: rankForWins(p.wins, thresholds) }));
}

function getCurrentlyPlayingIds(matches){
  const set = new Set();
  matches.forEach(m => { if (m.status === 'ongoing') [...m.teamA, ...m.teamB].forEach(id => set.add(id)); });
  return set;
}

function isPairBlacklisted(blacklist, a,b){ return !!blacklist[pairKey(a,b)]; }

// Build a set of recent pairs to avoid repeating the same partners too often
function getRecentPairs(matches, windowSize = 5){
  const recent = matches
    .filter(m => m.status === 'ongoing' || m.status === 'completed')
    .slice()
    .sort((a,b)=> b.ts - a.ts)
    .slice(0, Math.max(0, windowSize));
  const set = new Set();
  for(const m of recent){
    if(Array.isArray(m.teamA) && m.teamA.length===2) set.add(pairKey(m.teamA[0], m.teamA[1]));
    if(Array.isArray(m.teamB) && m.teamB.length===2) set.add(pairKey(m.teamB[0], m.teamB[1]));
  }
  return set;
}

function buildPartnerCounts(matches){
  const map = new Map();
  matches.filter(m=> m.status==='ongoing' || m.status==='completed').forEach(m=>{
    if(Array.isArray(m.teamA) && m.teamA.length===2){ const k = pairKey(m.teamA[0], m.teamA[1]); map.set(k, (map.get(k)||0)+1); }
    if(Array.isArray(m.teamB) && m.teamB.length===2){ const k = pairKey(m.teamB[0], m.teamB[1]); map.set(k, (map.get(k)||0)+1); }
  });
  return map;
}
// Players who appeared in the most recent N matches (exclude 'canceled')
function getRecentlyPlayedIds(matches, cooldownMatches = 1){
  const recent = matches
    .filter(m => m.status === 'ongoing' || m.status === 'completed')
    .slice()
    .sort((a,b)=> b.ts - a.ts)
    .slice(0, Math.max(0, cooldownMatches));
  const set = new Set();
  for(const m of recent){ [...m.teamA, ...m.teamB].forEach(id=>set.add(id)); }
  return set;
}

function pickPlayersForMatch(state){
  const playing = getCurrentlyPlayingIds(state.matches);
  const recentPlayed = getRecentlyPlayedIds(state.matches, 1);
  let available = state.players.filter(p => !playing.has(p.id));
  const excl = available.filter(p=>!recentPlayed.has(p.id));
  if (excl.length >= 4) available = excl;
  if (available.length < 4) return null;

  // Identify the lowest-games group (players catching up) to avoid pairing them together repeatedly
  const minGames = Math.min(...available.map(p=>p.games));
  const lowGroupIds = new Set(available.filter(p=>p.games === minGames).map(p=>p.id));

  // Recent pairs cooldown to reduce same-partner repetition
  const recentPairs = getRecentPairs(state.matches, Math.max(0, state.settings.recentPairLimit ?? 6));

  // Partner frequencies across history to promote unique pairings
  const partnerCounts = buildPartnerCounts(state.matches);

  const sorted = [...available].sort((a,b) => {
    if (a.games !== b.games) return a.games - b.games;
    if (a.lastPlayed !== b.lastPlayed) return a.lastPlayed - b.lastPlayed;
    return Math.random() - 0.5;
  });
  const K = Math.min(8, sorted.length);
  const candidates = sorted.slice(0,K);
  const tries = 200;
  for(let t=0;t<tries;t++){
    const pick = [];
    const used = new Set();
    while(pick.length < 4){
      const idx = Math.floor(Math.random()*K);
      if(!used.has(idx)){ used.add(idx); pick.push(candidates[idx].id); }
    }
    const [a,b,c,d] = pick;
    const options = [ {A:[a,b],B:[c,d]}, {A:[a,c],B:[b,d]}, {A:[a,d],B:[b,c]} ];

    const okBlacklist = (op) => !isPairBlacklisted(state.blacklist, op.A[0],op.A[1]) && !isPairBlacklisted(state.blacklist, op.B[0],op.B[1]);
    const avoidRecent = (op) => !recentPairs.has(pairKey(op.A[0],op.A[1])) && !recentPairs.has(pairKey(op.B[0],op.B[1]));
    const preferMixing = (op) => {
      const lowA = (lowGroupIds.has(op.A[0])?1:0) + (lowGroupIds.has(op.A[1])?1:0);
      const lowB = (lowGroupIds.has(op.B[0])?1:0) + (lowGroupIds.has(op.B[1])?1:0);
      return lowA <= 1 && lowB <= 1;
    };
    const partnerCount = (op) => {
      const cA = partnerCounts.get(pairKey(op.A[0], op.A[1])) || 0;
      const cB = partnerCounts.get(pairKey(op.B[0], op.B[1])) || 0;
      return {cA, cB};
    };

    let best = null; let bestScore = null;
    const cmp = (a,b)=>{ for(let i=0;i<Math.max(a.length,b.length);i++){ const av=a[i]??0, bv=b[i]??0; if(av<bv) return -1; if(av>bv) return 1; } return 0 };
    for(const op of options){
      if(!okBlacklist(op)) continue;
      const mixPenalty = preferMixing(op) ? 0 : 1;
      const recentPenalty = avoidRecent(op) ? 0 : 1;
      const {cA,cB} = partnerCount(op);
      const nonFreshCount = (cA>0?1:0) + (cB>0?1:0);
      const sumCount = cA + cB;
      const score = [mixPenalty, recentPenalty, nonFreshCount, sumCount];
      if(!best || cmp(score, bestScore) < 0){ best = op; bestScore = score; }
    }
    if(best) return best;
  }
  const [a,b,c,d] = sorted.slice(0,4).map(p=>p.id);
  const options = [ {A:[a,b],B:[c,d]}, {A:[a,c],B:[b,d]}, {A:[a,d],B:[b,c]} ];
  const okBlacklist = (op) => !isPairBlacklisted(state.blacklist, op.A[0],op.A[1]) && !isPairBlacklisted(state.blacklist, op.B[0],op.B[1]);
  const avoidRecent = (op) => !recentPairs.has(pairKey(op.A[0],op.A[1])) && !recentPairs.has(pairKey(op.B[0],op.B[1]));
  const preferMixing = (op) => {
    const lowA = (lowGroupIds.has(op.A[0])?1:0) + (lowGroupIds.has(op.A[1])?1:0);
    const lowB = (lowGroupIds.has(op.B[0])?1:0) + (lowGroupIds.has(op.B[1])?1:0);
    return lowA <= 1 && lowB <= 1;
  };
  let best = null; let bestScore = null; const cmp=(a,b)=>{for(let i=0;i<Math.max(a.length,b.length);i++){const av=a[i]??0,bv=b[i]??0; if(av<bv) return -1; if(av>bv) return 1;} return 0};
  for(const op of options){ if(!okBlacklist(op)) continue; const mixPenalty=preferMixing(op)?0:1; const recentPenalty=avoidRecent(op)?0:1; const cA=partnerCounts.get(pairKey(op.A[0],op.A[1]))||0; const cB=partnerCounts.get(pairKey(op.B[0],op.B[1]))||0; const nonFresh=(cA>0?1:0)+(cB>0?1:0); const sum=cA+cB; const score=[mixPenalty,recentPenalty,nonFresh,sum]; if(!best||cmp(score,bestScore)<0){best=op; bestScore=score;}}
  if(best) return best;
  return null;
}

// ---------- UI Helpers ----------
function Badge({children, color="slate"}){
  const map = {
    slate: 'bg-slate-100 text-slate-700',
    green: 'bg-green-100 text-green-700',
    yellow: 'bg-yellow-100 text-yellow-800',
    blue: 'bg-blue-100 text-blue-700',
    red: 'bg-red-100 text-red-700',
    violet: 'bg-violet-100 text-violet-700'
  };
  return <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border ${map[color]} border-slate-200`}>{children}</span>;
}

function Card({title, children, right}){
  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-sm">
      <div className="px-4 py-3 flex items-center justify-between border-b border-slate-100">
        <h3 className="font-semibold">{title}</h3>
        {right}
      </div>
      <div className="p-4">{children}</div>
    </div>
  );
}

function Button({children, variant="primary", ...props}){
  const cls = {
    primary: 'bg-sky-500 hover:bg-sky-600 border-sky-600 text-white',
    secondary: 'bg-slate-600 hover:bg-slate-700 border-slate-700 text-white',
    success: 'bg-green-600 hover:bg-green-700 border-green-700 text-white',
    danger: 'bg-red-600 hover:bg-red-700 border-red-700 text-white',
    warning: 'bg-amber-500 hover:bg-amber-600 border-amber-600 text-white',
    ghost: 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
  }[variant];
  return <button className={`inline-flex items-center gap-2 px-3 py-2 rounded-lg border font-medium ${cls}`} {...props}>{children}</button>;
}

function Input(props){
  return <input className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-sky-300" {...props} />
}

function Select(props){
  return <select className="w-full px-3 py-2 rounded-lg border border-slate-300" {...props} />
}

function Textarea(props){
  return <textarea className="w-full px-3 py-2 rounded-lg border border-slate-300" {...props} />
}

// ---------- Panels ----------
function PlayersPanel({state, setState}){
  const [name, setName] = useState('');
  const [q, setQ] = useState('');
  const [blA, setBlA] = useState('');
  const [blB, setBlB] = useState('');

  const players = useMemo(() => state.players
    .filter(p => p.name.toLowerCase().includes(q.toLowerCase()))
    .sort((a,b) => a.name.localeCompare(b.name)), [state.players, q]);

  function addPlayer(){
    const trimmed = name.trim(); if(!trimmed) return;
    const p = { id: uid(), name: trimmed, rank: 0, wins: 0, losses: 0, games: 0, lastPlayed: 0 };
    setState(s => ({...s, players: [...s.players, p]}));
    setName('');
  }
  function renamePlayer(id){
    const p = state.players.find(x=>x.id===id); if(!p) return;
    const nv = prompt('Nama baru:', p.name); if(!nv || !nv.trim()) return;
    setState(s => ({...s, players: s.players.map(x => x.id===id?{...x, name:nv.trim()}:x)}));
  }
  function deletePlayer(id){
    const isInOngoing = state.matches.some(m => m.status==='ongoing' && [...m.teamA,...m.teamB].includes(id));
    if(isInOngoing){ alert('Tidak bisa hapus: pemain masih berada di pertandingan berjalan.'); return; }
    if(!confirm('Hapus pemain ini?')) return;
    setState(s => {
      const ns = {...s};
      // clean blacklist
      Object.keys(ns.blacklist).forEach(k => { const [a,b] = k.split('|'); if(a===id || b===id) delete ns.blacklist[k]; });
      ns.players = ns.players.filter(p => p.id !== id);
      return ns;
    });
  }
  function addBlacklist(){
    if(!blA || !blB || blA===blB) { alert('Pilih dua pemain berbeda'); return; }
    const key = pairKey(blA, blB);
    setState(s => ({...s, blacklist: {...s.blacklist, [key]: true}}));
  }
  function removeBlacklist(key){
    setState(s => { const nb = {...s.blacklist}; delete nb[key]; return {...s, blacklist: nb}; });
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      <Card title="Tambah Pemain" right={<Badge color="blue">Rank awal: Pemula</Badge>}>
        <div className="flex gap-2">
          <Input placeholder="Nama pemain" value={name} onChange={e=>setName(e.target.value)} onKeyDown={e=>e.key==='Enter'&&addPlayer()} />
          <Button onClick={addPlayer}>Tambah</Button>
        </div>
      </Card>
      <Card title="Daftar Pemain" right={<div className="w-56"><Input placeholder="Cari nama..." value={q} onChange={e=>setQ(e.target.value)} /></div>}>
        {players.length===0 ? (
          <div className="text-slate-600">Belum ada pemain.</div>
        ) : (
          <div className="space-y-2">
            {players.map(p => {
              const winrate = p.games ? Math.round((p.wins/p.games)*100) : 0;
              return (
                <div key={p.id} className="flex items-center justify-between p-3 bg-slate-50 border border-slate-200 rounded-lg">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold">{p.name}</span>
                      <Badge>{RANKS[p.rank]}</Badge>
                      <Badge color="green">WR {winrate}%</Badge>
                    </div>
                    <div className="text-sm text-slate-600">Menang: {p.wins} • Kalah: {p.losses} • Main: {p.games} {p.lastPlayed?`• Terakhir: ${fmt(p.lastPlayed)}`:''}</div>
                  </div>
                  <div className="flex gap-2">
                    <Button variant="secondary" onClick={()=>renamePlayer(p.id)}>Rename</Button>
                    <Button variant="danger" onClick={()=>deletePlayer(p.id)}>Hapus</Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>
      <Card title="Blacklist Pair">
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
          {Object.keys(state.blacklist).length===0 ? (
            <div className="text-slate-600">Belum ada pasangan ter-blacklist.</div>
          ) : (
            Object.keys(state.blacklist).map(k=>{
              const [a,b] = k.split('|');
              const pa = state.players.find(p=>p.id===a); const pb = state.players.find(p=>p.id===b);
              return (
                <div key={k} className="flex items-center justify-between p-3 bg-slate-50 border border-slate-200 rounded-lg">
                  <div className="font-medium">{pa?.name||'Unknown'} × {pb?.name||'Unknown'}</div>
                  <Button variant="danger" onClick={()=>removeBlacklist(k)}>Hapus</Button>
                </div>
              );
            })
          )}
        </div>
      </Card>
    </div>
  );
}

function CourtsPanel({state, setState, onStartMatch, onFinishMatch, onCancel}){
  const [name, setName] = useState('');

  function addCourt(){ const n = name.trim(); if(!n) return; setState(s=>({...s, courts:[...s.courts, {id:uid(), name:n, currentMatchId:null}]})); setName(''); }
  function deleteCourt(id){
    const c = state.courts.find(x=>x.id===id); if(!c) return;
    const m = state.matches.find(m=>m.id===c.currentMatchId);
    if(m && m.status==='ongoing'){ alert('Tidak bisa hapus: ada pertandingan berjalan.'); return; }
    if(!confirm('Hapus lapangan ini?')) return;
    setState(s=>({...s, courts: s.courts.filter(x=>x.id!==id)}));
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      <Card title="Tambah Lapangan">
        <div className="flex gap-2">
          <Input placeholder="Nama lapangan (mis. Court 1)" value={name} onChange={e=>setName(e.target.value)} onKeyDown={e=>e.key==='Enter'&&addCourt()} />
          <Button onClick={addCourt}>Tambah</Button>
        </div>
      </Card>
      <Card title="Daftar Lapangan">
        {state.courts.length===0 ? (
          <div className="text-slate-600">Belum ada lapangan.</div>
        ) : (
          <div className="space-y-2">
            {state.courts.map(c=>{
              const ongoing = c.currentMatchId ? state.matches.find(m=>m.id===c.currentMatchId) : null;
              return (
                <div key={c.id} className="flex items-center justify-between p-3 bg-slate-50 border border-slate-200 rounded-lg">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold">{c.name}</span>
                      {ongoing? <Badge color="yellow">Sedang main</Badge> : <Badge>Kosong</Badge>}
                    </div>
                    <div className="text-xs text-slate-600">ID: {c.id}</div>
                  </div>
                  <div className="flex gap-2">
                    <Button variant="danger" onClick={()=>deleteCourt(c.id)}>Hapus</Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>
      <Card title="Pertandingan per Lapangan">
        <div className="grid grid-cols-1 gap-3">
          {state.courts.length===0 && <div className="text-slate-600">Tambahkan lapangan terlebih dahulu.</div>}
          {state.courts.map(c=>{
            const m = c.currentMatchId ? state.matches.find(x=>x.id===c.currentMatchId) : null;
            if(!m) return (
              <div key={c.id} className="p-3 border border-slate-200 rounded-lg bg-white">
                <div className="flex items-center justify-between">
                  <div className="font-semibold">{c.name}</div>
                  <Button onClick={()=>onStartMatch(c.id)}>Generate Pertandingan</Button>
                </div>
                <div className="text-sm text-slate-600 mt-1">Pemain dipilih adil (jarang main & lama tidak main) dan hormati blacklist.</div>
              </div>
            );
            const name = (id)=> m.snapshotNames[id] || state.players.find(p=>p.id===id)?.name || 'Unknown';
            return (
              <div key={c.id} className="p-3 border border-slate-200 rounded-lg bg-white">
                <div className="flex items-center gap-2"><div className="font-semibold">{c.name}</div><Badge color="yellow">Sedang main</Badge></div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-2">
                  <div className="p-2 border border-slate-200 rounded-lg"><div className="font-medium">Tim A</div><div className="mt-1">{name(m.teamA[0])}</div><div>{name(m.teamA[1])}</div></div>
                  <div className="p-2 border border-slate-200 rounded-lg"><div className="font-medium">Tim B</div><div className="mt-1">{name(m.teamB[0])}</div><div>{name(m.teamB[1])}</div></div>
                </div>
                <div className="flex gap-2 mt-3">
                  <Button variant="success" onClick={()=>onFinishMatch(m.id,'A')}>Tim A Menang</Button>
                  <Button variant="success" onClick={()=>onFinishMatch(m.id,'B')}>Tim B Menang</Button>
                  <Button variant="warning" onClick={()=>onCancel(m.id)}>Batalkan</Button>
                </div>
                <div className="text-xs text-slate-600 mt-1">Mulai: {fmt(m.ts)}</div>
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}

function HistoryPanel({state, setState}){
  const [q, setQ] = useState('');
  const items = useMemo(()=> state.matches.filter(m=>m.status==='completed').sort((a,b)=>b.ts-a.ts), [state.matches]);

  function deleteHistory(id){
    if(!confirm('Hapus record history ini? Statistik akan di-rollback.')) return;
    setState(s=>{
      const idx = s.matches.findIndex(m=>m.id===id); if(idx===-1) return s;
      const m = s.matches[idx];
      const ns = {...s};
      if(m.status==='completed' && m.winner){
        const win = m.winner==='A'? m.teamA : m.teamB;
        const lose = m.winner==='A'? m.teamB : m.teamA;
        ns.players = ns.players.map(p=>{
          if(win.includes(p.id)){
            return { ...p, games: Math.max(0,p.games-1), wins: Math.max(0,p.wins-1), rank: rankForWins(Math.max(0,p.wins-1), ns.settings.promotionThresholds) };
          } else if(lose.includes(p.id)){
            return { ...p, games: Math.max(0,p.games-1), losses: Math.max(0,p.losses-1), rank: rankForWins(p.wins, ns.settings.promotionThresholds) };
          }
          return p;
        });
      }
      ns.matches = ns.matches.filter(m=>m.id!==id);
      return ns;
    });
  }

  return (
    <Card title="History Pertandingan" right={<div className="w-72"><Input placeholder="Cari pemain/lapangan..." value={q} onChange={e=>setQ(e.target.value)} /></div>}>
      {items.length===0 ? (<div className="text-slate-600">Belum ada history.</div>) : (
        <div className="space-y-2">
          {items.map(m=>{
            const court = state.courts.find(c=>c.id===m.courtId);
            const names = (ids)=> ids.map(id=> m.snapshotNames[id] || state.players.find(p=>p.id===id)?.name || 'Unknown').join(' & ');
            const text = `${court?court.name:'Lapangan'}: [${names(m.teamA)}] vs [${names(m.teamB)}]`;
            if(q && !text.toLowerCase().includes(q.toLowerCase())) return null;
            return (
              <div key={m.id} className="flex items-center justify-between p-3 bg-slate-50 border border-slate-200 rounded-lg">
                <div>
                  <div className="font-medium">{court?court.name:'Lapangan'} • {fmt(m.ts)}</div>
                  <div className="text-sm text-slate-700">A: {names(m.teamA)} <span className="mx-1 text-slate-500">vs</span> B: {names(m.teamB)} {m.winner && <Badge color="green" >Pemenang: Tim {m.winner}</Badge>}</div>
                </div>
                <Button variant="danger" onClick={()=>deleteHistory(m.id)}>Hapus</Button>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}

function SettingsPanel({state, setState}){
  const [t1, setT1] = useState(state.settings.promotionThresholds[0]);
  const [t2, setT2] = useState(state.settings.promotionThresholds[1]);
  const [t3, setT3] = useState(state.settings.promotionThresholds[2]);
  const [r, setR] = useState(state.settings.recentPairLimit ?? 5);

  function save(){
    const arr = [parseInt(t1)||1, parseInt(t2)||((parseInt(t1)||1)+1), parseInt(t3)||((parseInt(t2)||2)+1)].sort((a,b)=>a-b);
    const rp = Math.max(0, parseInt(r)||0);
    setState(s=> ({...s, settings: {...s.settings, promotionThresholds: arr, recentPairLimit: rp}, players: recomputeAllRanks(s.players, arr)}));
    alert('Pengaturan disimpan dan peringkat dihitung ulang.');
  }

  return (
    <Card title="Pengaturan Sistem">
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
        <div>
          <label className="block text-sm text-slate-700 mb-1">Pemula → Menengah (menang ≥)</label>
          <Input type="number" min="1" step="1" value={t1} onChange={e=>setT1(e.target.value)} />
        </div>
        <div>
          <label className="block text-sm text-slate-700 mb-1">Menengah → Lumayan Jago (menang ≥)</label>
          <Input type="number" min="1" step="1" value={t2} onChange={e=>setT2(e.target.value)} />
        </div>
        <div>
          <label className="block text-sm text-slate-700 mb-1">Lumayan Jago → Master (menang ≥)</label>
          <Input type="number" min="1" step="1" value={t3} onChange={e=>setT3(e.target.value)} />
        </div>
        <div>
          <label className="block text-sm text-slate-700 mb-1">Cooldown Pasangan (match)</label>
          <Input type="number" min="0" step="1" value={r} onChange={e=>setR(e.target.value)} />
        </div>
      </div>
      <div className="mt-3"><Button onClick={save}>Simpan</Button></div>
      <div className="text-sm text-slate-600 mt-2">Kenaikan otomatis berdasarkan total menang. Tidak ada penurunan otomatis, kecuali data/history dihapus.</div>
    </Card>
  );
}

function DataPanel({state, setState}){
  function onExport(){
    const blob = new Blob([JSON.stringify(state,null,2)], {type:'application/json'});
    const url = URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download='badminton-data.json'; a.click(); URL.revokeObjectURL(url);
  }
  function onImport(e){
    const f = e.target.files?.[0]; if(!f) return; const reader = new FileReader();
    reader.onload = () => { try { const data = JSON.parse(reader.result); if(!Array.isArray(data.players)) throw new Error('format tidak dikenal'); setState(data); alert('Import selesai.'); } catch(err){ alert('Gagal import: '+err.message); } finally { e.target.value=''; } };
    reader.readAsText(f);
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <Card title="Backup / Restore" right={<Badge>LocalStorage</Badge>}>
        <div className="flex gap-2 items-center flex-wrap">
          <Button onClick={onExport}>Export JSON</Button>
          <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border bg-white cursor-pointer">
            <span>Import JSON</span>
            <input type="file" accept="application/json" className="hidden" onChange={onImport} />
          </label>
        </div>
      </Card>
      <Card title="Raw JSON (readonly)">
        <Textarea rows={16} readOnly value={JSON.stringify(state,null,2)} />
      </Card>
    </div>
  );
}

// ---------- App ----------
function App(){
  const [state, setState] = useLocalState();
  const [tab, setTab] = useState('players');

  function startMatchOnCourt(courtId){
    const court = state.courts.find(c=>c.id===courtId); if(!court) return alert('Lapangan tidak ditemukan');
    if(court.currentMatchId){
      const m = state.matches.find(m=>m.id===court.currentMatchId); if(m && m.status==='ongoing') return alert('Lapangan ini masih ada pertandingan berjalan.');
    }
    const sel = pickPlayersForMatch(state); if(!sel) return alert('Tidak cukup pemain atau kombinasi gagal (blacklist).');
    const ids = [...sel.A, ...sel.B];
    const snapshotNames = {}; ids.forEach(id=>{ const p = state.players.find(x=>x.id===id); if(p) snapshotNames[id]=p.name; });
    const match = { id: uid(), courtId, ts: now(), teamA: sel.A, teamB: sel.B, status: 'ongoing', winner: null, snapshotNames };
    setState(s=> ({...s, matches: [...s.matches, match], courts: s.courts.map(c=>c.id===courtId?{...c, currentMatchId: match.id}:c)}));
  }

  function finishMatch(matchId, winner){
    setState(s=>{
      const m = s.matches.find(x=>x.id===matchId); if(!m || m.status!=='ongoing') return s;
      const win = winner==='A'? m.teamA : m.teamB; const lose = winner==='A'? m.teamB : m.teamA;
      const players = s.players.map(p=>{
        if(win.includes(p.id)){
          const wins = p.wins+1; const games=p.games+1; return { ...p, wins, games, lastPlayed: now(), rank: rankForWins(wins, s.settings.promotionThresholds) };
        } else if(lose.includes(p.id)){
          const losses = p.losses+1; const games=p.games+1; return { ...p, losses, games, lastPlayed: now(), rank: rankForWins(p.wins, s.settings.promotionThresholds) };
        }
        return p;
      });
      const matches = s.matches.map(x=> x.id===matchId?{...x, status:'completed', winner}:x);
      const courts = s.courts.map(c=> c.id===m.courtId && c.currentMatchId===m.id ? {...c, currentMatchId:null} : c);
      return {...s, players, matches, courts};
    });
  }

  function cancelMatch(matchId){
    if(!confirm('Batalkan pertandingan ini?')) return;
    setState(s=>{
      const m = s.matches.find(x=>x.id===matchId); if(!m || m.status!=='ongoing') return s;
      const matches = s.matches.map(x=> x.id===matchId?{...x, status:'canceled'}:x);
      const courts = s.courts.map(c=> c.id===m.courtId && c.currentMatchId===m.id ? {...c, currentMatchId:null} : c);
      return {...s, matches, courts};
    });
  }

  return (
    <div className="min-h-screen">
      <header className="bg-sky-500 text-white">
        <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between">
          <h1 className="font-bold text-lg">Badminton Doubles Randomizer</h1>
          <nav className="flex gap-2 flex-wrap">
            {[
              ['players','Pemain'],['courts','Lapangan'],['history','History'],['settings','Pengaturan'],['data','Data']
            ].map(([k, label]) => (
              <button key={k} onClick={()=>setTab(k)} className={`px-3 py-1.5 rounded-lg border ${tab===k?'bg-white text-sky-600 border-white':'bg-white/15 border-white/50 text-white'}`}>{label}</button>
            ))}
          </nav>
        </div>
      </header>
      <main className="max-w-7xl mx-auto px-4 py-6 space-y-4">
        {tab==='players' && <PlayersPanel state={state} setState={setState} />}
        {tab==='courts' && <CourtsPanel state={state} setState={setState} onStartMatch={startMatchOnCourt} onFinishMatch={finishMatch} onCancel={cancelMatch} />}
        {tab==='history' && <HistoryPanel state={state} setState={setState} />}
        {tab==='settings' && <SettingsPanel state={state} setState={setState} />}
        {tab==='data' && <DataPanel state={state} setState={setState} />}
      </main>
      <footer className="text-center text-slate-600 text-sm py-4">Data disimpan lokal (localStorage). Gunakan Export/Import JSON untuk backup.</footer>
    </div>
  );
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<App/>);

