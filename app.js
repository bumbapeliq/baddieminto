// Badminton Doubles Randomizer - SPA
// Data disimpan di localStorage sebagai JSON

(function () {
  'use strict';

  // ---------- Utilities ----------
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  const uid = () => Math.random().toString(36).slice(2, 10);
  const now = () => Date.now();

  const RANKS = ["Pemula", "Menengah", "Lumayan Jago", "Master Badminton"];

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function downloadJSON(filename, dataObj) {
    const blob = new Blob([JSON.stringify(dataObj, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  function formatTime(ts) {
    const d = new Date(ts);
    return d.toLocaleString();
  }

  function pairKey(a, b) {
    const [x, y] = [a, b].sort();
    return `${x}|${y}`;
  }

  // ---------- Storage ----------
  const STORAGE_KEY = 'badmintonDataV1';

  const DefaultState = () => ({
    players: [], // {id, name, rank:0..3, wins:0, losses:0, games:0, lastPlayed:0}
    courts: [], // {id, name, currentMatchId:null}
    blacklist: {}, // pairKey -> true
    matches: [], // {id, courtId, ts, teamA:[id1,id2], teamB:[id3,id4], status:'ongoing'|'completed'|'canceled', winner:null|'A'|'B', snapshotNames:{id:name}}
    settings: {
      promotionThresholds: [5, 15, 30], // wins thresholds for ranks 1..3
      recentPairLimit: 5, // cooldown pasangan dalam N match terakhir
    },
    meta: { createdAt: now(), updatedAt: now(), version: 1 }
  });

  let state = null;

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return DefaultState();
      const data = JSON.parse(raw);
      // rudimentary migrations could go here
      if (!data.meta) data.meta = { createdAt: now(), updatedAt: now(), version: 1 };
      return data;
    } catch (e) {
      console.error('Load state error', e);
      return DefaultState();
    }
  }

  function saveState() {
    state.meta.updatedAt = now();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    renderRawJSON();
  }

  // ---------- Business Logic ----------
  function addPlayer(name) {
    const trimmed = name.trim();
    if (!trimmed) return;
    state.players.push({ id: uid(), name: trimmed, rank: 0, wins: 0, losses: 0, games: 0, lastPlayed: 0 });
    saveState();
    renderPlayers();
    populatePlayerSelects();
    renderMatchesByCourt();
  }

  function deletePlayer(id) {
    // prevent delete if player is in ongoing match
    const isInOngoing = state.matches.some(m => m.status === 'ongoing' && ([...m.teamA, ...m.teamB].includes(id)));
    if (isInOngoing) {
      alert('Tidak bisa hapus: pemain sedang bermain pada pertandingan yang belum selesai. Batalkan/selesaikan dulu.');
      return;
    }

    // remove from blacklist
    Object.keys(state.blacklist).forEach(k => {
      const [a, b] = k.split('|');
      if (a === id || b === id) {
        delete state.blacklist[k];
      }
    });

    // remove player from state
    state.players = state.players.filter(p => p.id !== id);

    saveState();
    renderPlayers();
    populatePlayerSelects();
    renderBlacklistList();
    renderMatchesByCourt();
  }

  function addCourt(name) {
    const trimmed = name.trim();
    if (!trimmed) return;
    state.courts.push({ id: uid(), name: trimmed, currentMatchId: null });
    saveState();
    renderCourts();
    renderMatchesByCourt();
  }

  function deleteCourt(id) {
    const court = state.courts.find(c => c.id === id);
    if (!court) return;
    if (court.currentMatchId) {
      const m = state.matches.find(m => m.id === court.currentMatchId);
      if (m && m.status === 'ongoing') {
        alert('Tidak bisa hapus: lapangan ada pertandingan berjalan. Batalkan/selesaikan dulu.');
        return;
      }
    }
    state.courts = state.courts.filter(c => c.id !== id);
    saveState();
    renderCourts();
    renderMatchesByCourt();
  }

  function addBlacklist(a, b) {
    if (a === b) {
      alert('Pilih dua pemain berbeda.');
      return;
    }
    const key = pairKey(a, b);
    state.blacklist[key] = true;
    saveState();
    renderBlacklistList();
  }

  function removeBlacklist(key) {
    delete state.blacklist[key];
    saveState();
    renderBlacklistList();
  }

  function playerById(id) {
    return state.players.find(p => p.id === id);
  }

  function isPairBlacklisted(a, b) {
    return !!state.blacklist[pairKey(a, b)];
  }

  function getRecentPairs(matches, windowSize = 6){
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

  function getCurrentlyPlayingIds() {
    const set = new Set();
    state.matches.forEach(m => {
      if (m.status === 'ongoing') {
        [...m.teamA, ...m.teamB].forEach(id => set.add(id));
      }
    });
    return set;
  }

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

  function buildPartnerCounts(matches){
    const map = new Map();
    matches.filter(m=> m.status==='ongoing' || m.status==='completed').forEach(m=>{
      if(Array.isArray(m.teamA) && m.teamA.length===2){ const k = pairKey(m.teamA[0], m.teamA[1]); map.set(k, (map.get(k)||0)+1); }
      if(Array.isArray(m.teamB) && m.teamB.length===2){ const k = pairKey(m.teamB[0], m.teamB[1]); map.set(k, (map.get(k)||0)+1); }
    });
    return map;
  }
  function rankForWins(wins) {
    const [t1, t2, t3] = state.settings.promotionThresholds;
    if (wins >= t3) return 3;
    if (wins >= t2) return 2;
    if (wins >= t1) return 1;
    return 0;
  }

  function recomputeRank(player) {
    player.rank = rankForWins(player.wins);
  }

  function updatePlayerStatsOnResult(team, isWin) {
    team.forEach(pid => {
      const p = playerById(pid);
      if (!p) return;
      p.games += 1;
      if (isWin) p.wins += 1; else p.losses += 1;
      p.lastPlayed = now();
      recomputeRank(p);
    });
  }

  function revertPlayerStatsFromResult(teamWin, teamLose) {
    teamWin.forEach(pid => {
      const p = playerById(pid);
      if (!p) return;
      if (p.games > 0) p.games -= 1;
      if (p.wins > 0) p.wins -= 1;
      recomputeRank(p);
    });
    teamLose.forEach(pid => {
      const p = playerById(pid);
      if (!p) return;
      if (p.games > 0) p.games -= 1;
      if (p.losses > 0) p.losses -= 1;
      recomputeRank(p);
    });
  }

  // Fairness selection: prioritize fewest games, then oldest lastPlayed
  function pickPlayersForMatch() {
    const playing = getCurrentlyPlayingIds();
    const recentPlayed = getRecentlyPlayedIds(state.matches, 1);
    let available = state.players.filter(p => !playing.has(p.id));
    const excl = available.filter(p=>!recentPlayed.has(p.id));
    if (excl.length >= 4) available = excl;
    if (available.length < 4) return null;

    // Identify lowest-games group and recent pairs to avoid repetitive partners
    const minGames = Math.min(...available.map(p=>p.games));
    const lowGroupIds = new Set(available.filter(p=>p.games===minGames).map(p=>p.id));
    const recentPairs = getRecentPairs(state.matches, Math.max(0, state.settings.recentPairLimit ?? 6));
    const partnerCounts = buildPartnerCounts(state.matches);

    // sort by games asc, lastPlayed asc (older first), then random as slight jitter
    const jitter = () => Math.random() * 0.01;
    const sorted = [...available].sort((a, b) => {
      if (a.games !== b.games) return a.games - b.games;
      if (a.lastPlayed !== b.lastPlayed) return a.lastPlayed - b.lastPlayed;
      return jitter() - jitter();
    });

    // try from top K candidates to satisfy blacklist constraints
    const K = Math.min(8, sorted.length);
    const candidates = sorted.slice(0, K);

    // Generate combinations of 4 (limited tries)
    const tries = 200;
    for (let t = 0; t < tries; t++) {
      // pick 4 distinct
      const pick = [];
      const idxUsed = new Set();
      while (pick.length < 4) {
        const idx = Math.floor(Math.random() * K);
        if (!idxUsed.has(idx)) { idxUsed.add(idx); pick.push(candidates[idx].id); }
      }
      // create 3 pairing options
      const [a, b, c, d] = pick;
      const pairings = [
        { A: [a, b], B: [c, d] },
        { A: [a, c], B: [b, d] },
        { A: [a, d], B: [b, c] },
      ];
      const okBlacklist = (op) => !isPairBlacklisted(op.A[0], op.A[1]) && !isPairBlacklisted(op.B[0], op.B[1]);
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
      let best = null; let bestScore = null; const cmp=(a,b)=>{for(let i=0;i<Math.max(a.length,b.length);i++){const av=a[i]??0,bv=b[i]??0; if(av<bv) return -1; if(av>bv) return 1;} return 0};
      for (const pr of pairings) {
        if(!okBlacklist(pr)) continue;
        const mixPenalty = preferMixing(pr) ? 0 : 1;
        const recentPenalty = avoidRecent(pr) ? 0 : 1;
        const {cA,cB} = partnerCount(pr);
        const nonFresh = (cA>0?1:0) + (cB>0?1:0);
        const sum = cA + cB;
        const score = [mixPenalty, recentPenalty, nonFresh, sum];
        if(!best || cmp(score, bestScore) < 0){ best = pr; bestScore = score; }
      }
      if(best) return best;
    }

    // Fallback: greedily choose from sorted top 4 and best pairing possible
    const [a, b, c, d] = sorted.slice(0, 4).map(p => p.id);
    const pOpts = [
      { A: [a, b], B: [c, d] },
      { A: [a, c], B: [b, d] },
      { A: [a, d], B: [b, c] },
    ];
    const okBlacklist = (op) => !isPairBlacklisted(op.A[0], op.A[1]) && !isPairBlacklisted(op.B[0], op.B[1]);
    const avoidRecent = (op) => !recentPairs.has(pairKey(op.A[0],op.A[1])) && !recentPairs.has(pairKey(op.B[0],op.B[1]));
    const preferMixing = (op) => {
      const lowA = (lowGroupIds.has(op.A[0])?1:0) + (lowGroupIds.has(op.A[1])?1:0);
      const lowB = (lowGroupIds.has(op.B[0])?1:0) + (lowGroupIds.has(op.B[1])?1:0);
      return lowA <= 1 && lowB <= 1;
    };
    let best = null; let bestScore = null; const cmp=(a,b)=>{for(let i=0;i<Math.max(a.length,b.length);i++){const av=a[i]??0,bv=b[i]??0; if(av<bv) return -1; if(av>bv) return 1;} return 0};
    for (const pr of pOpts){ if(!okBlacklist(pr)) continue; const mixPenalty=preferMixing(pr)?0:1; const recentPenalty=avoidRecent(pr)?0:1; const cA=partnerCounts.get(pairKey(pr.A[0],pr.A[1]))||0; const cB=partnerCounts.get(pairKey(pr.B[0],pr.B[1]))||0; const nonFresh=(cA>0?1:0)+(cB>0?1:0); const sum=cA+cB; const score=[mixPenalty,recentPenalty,nonFresh,sum]; if(!best||cmp(score,bestScore)<0){best=pr; bestScore=score;}}
    if(best) return best;
    return null; // no valid pairing
  }

  function startMatchOnCourt(courtId) {
    const court = state.courts.find(c => c.id === courtId);
    if (!court) return alert('Lapangan tidak ditemukan');
    if (court.currentMatchId) {
      const m = state.matches.find(m => m.id === court.currentMatchId);
      if (m && m.status === 'ongoing') {
        return alert('Lapangan ini masih ada pertandingan berjalan. Selesaikan/batalkan terlebih dahulu.');
      }
    }

    const selection = pickPlayersForMatch();
    if (!selection) {
      alert('Tidak cukup pemain tersedia atau semua kombinasi gagal (blacklist).');
      return;
    }

    const pickIds = [...selection.A, ...selection.B];
    const snapshotNames = {};
    pickIds.forEach(id => { const p = playerById(id); if (p) snapshotNames[id] = p.name; });

    const match = {
      id: uid(),
      courtId,
      ts: now(),
      teamA: selection.A,
      teamB: selection.B,
      status: 'ongoing',
      winner: null,
      snapshotNames,
    };
    state.matches.push(match);
    court.currentMatchId = match.id;
    saveState();
    renderMatchesByCourt();
  }

  function finishMatch(matchId, winner) {
    const match = state.matches.find(m => m.id === matchId);
    if (!match || match.status !== 'ongoing') return;
    match.status = 'completed';
    match.winner = winner;
    const winTeam = winner === 'A' ? match.teamA : match.teamB;
    const loseTeam = winner === 'A' ? match.teamB : match.teamA;
    updatePlayerStatsOnResult(winTeam, true);
    updatePlayerStatsOnResult(loseTeam, false);

    // free the court
    const court = state.courts.find(c => c.id === match.courtId);
    if (court && court.currentMatchId === match.id) court.currentMatchId = null;

    saveState();
    renderMatchesByCourt();
    renderPlayers();
    renderHistory();
  }

  function cancelMatch(matchId) {
    const match = state.matches.find(m => m.id === matchId);
    if (!match || match.status !== 'ongoing') return;
    match.status = 'canceled';
    const court = state.courts.find(c => c.id === match.courtId);
    if (court && court.currentMatchId === match.id) court.currentMatchId = null;
    saveState();
    renderMatchesByCourt();
  }

  function deleteHistoryMatch(matchId) {
    const idx = state.matches.findIndex(m => m.id === matchId);
    if (idx === -1) return;
    const m = state.matches[idx];
    if (m.status === 'completed' && m.winner) {
      const winTeam = m.winner === 'A' ? m.teamA : m.teamB;
      const loseTeam = m.winner === 'A' ? m.teamB : m.teamA;
      revertPlayerStatsFromResult(winTeam, loseTeam);
    }
    // unlink court if somehow still referenced
    const court = state.courts.find(c => c.currentMatchId === m.id);
    if (court) court.currentMatchId = null;
    state.matches.splice(idx, 1);
    saveState();
    renderPlayers();
    renderMatchesByCourt();
    renderHistory();
  }

  // ---------- Rendering ----------
  function setActiveTab(key) {
    $$('.tab-btn').forEach(btn => btn.classList.toggle('active', btn.dataset.tab === key));
    $$('.tab-panel').forEach(panel => panel.classList.toggle('active', panel.id === `tab-${key}`));
  }

  function renderPlayers() {
    const filter = ($('#player-filter').value || '').toLowerCase();
    const el = $('#players-list');
    el.innerHTML = '';
    if (state.players.length === 0) {
      el.innerHTML = '<div class="empty">Belum ada pemain.</div>';
      return;
    }
    const frag = document.createDocumentFragment();
    state.players
      .filter(p => p.name.toLowerCase().includes(filter))
      .sort((a, b) => a.name.localeCompare(b.name))
      .forEach(p => {
        const item = document.createElement('div');
        item.className = 'list-item';
        const rankBadge = `<span class="badge">${RANKS[p.rank] || 'N/A'}</span>`;
        item.innerHTML = `
          <div>
            <div><strong>${escapeHTML(p.name)}</strong> ${rankBadge}</div>
            <div class="meta">Menang: ${p.wins} | Kalah: ${p.losses} | Main: ${p.games} ${p.lastPlayed ? `| Terakhir main: ${formatTime(p.lastPlayed)}` : ''}</div>
          </div>
          <div class="actions">
            <button class="secondary" data-action="rename" data-id="${p.id}">Rename</button>
            <button class="danger" data-action="delete" data-id="${p.id}">Hapus</button>
          </div>
        `;
        frag.appendChild(item);
      });
    el.appendChild(frag);

    el.querySelectorAll('button[data-action="delete"]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.id;
        const p = playerById(id);
        if (!p) return;
        if (confirm(`Hapus pemain "${p.name}"?`)) deletePlayer(id);
      });
    });
    el.querySelectorAll('button[data-action="rename"]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.id;
        const p = playerById(id);
        if (!p) return;
        const nv = prompt('Nama baru:', p.name);
        if (nv && nv.trim()) {
          p.name = nv.trim();
          saveState();
          renderPlayers();
          renderMatchesByCourt();
          populatePlayerSelects();
        }
      });
    });
  }

  function populatePlayerSelects() {
    const selects = [$('#bl-player-a'), $('#bl-player-b')];
    selects.forEach(sel => {
      sel.innerHTML = '';
      state.players
        .slice()
        .sort((a, b) => a.name.localeCompare(b.name))
        .forEach(p => {
          const opt = document.createElement('option');
          opt.value = p.id;
          opt.textContent = p.name;
          sel.appendChild(opt);
        });
    });
  }

  function renderBlacklistList() {
    const el = $('#blacklist-list');
    el.innerHTML = '';
    const entries = Object.keys(state.blacklist);
    if (entries.length === 0) {
      el.innerHTML = '<div class="empty">Belum ada pasangan ter-blacklist.</div>';
      return;
    }
    const frag = document.createDocumentFragment();
    entries.forEach(k => {
      const [a, b] = k.split('|');
      const pa = playerById(a); const pb = playerById(b);
      const item = document.createElement('div');
      item.className = 'list-item';
      item.innerHTML = `
        <div><strong>${escapeHTML(pa?.name || 'Unknown')}</strong> × <strong>${escapeHTML(pb?.name || 'Unknown')}</strong></div>
        <div class="actions"><button class="danger" data-key="${k}">Hapus</button></div>
      `;
      frag.appendChild(item);
    });
    el.appendChild(frag);
    el.querySelectorAll('button[data-key]').forEach(btn => {
      btn.addEventListener('click', () => removeBlacklist(btn.dataset.key));
    });
  }

  function renderCourts() {
    const el = $('#courts-list');
    el.innerHTML = '';
    if (state.courts.length === 0) {
      el.innerHTML = '<div class="empty">Belum ada lapangan.</div>';
      return;
    }
    const frag = document.createDocumentFragment();
    state.courts.forEach(c => {
      const item = document.createElement('div');
      item.className = 'list-item';
      const match = c.currentMatchId ? state.matches.find(m => m.id === c.currentMatchId) : null;
      const status = match ? `<span class="badge yellow">Sedang main</span>` : `<span class="badge gray">Kosong</span>`;
      item.innerHTML = `
        <div>
          <div><strong>${escapeHTML(c.name)}</strong> ${status}</div>
          <div class="meta mono">ID: ${c.id}</div>
        </div>
        <div class="actions">
          <button class="danger" data-action="delete" data-id="${c.id}">Hapus</button>
        </div>
      `;
      frag.appendChild(item);
    });
    el.appendChild(frag);
    el.querySelectorAll('button[data-action="delete"]').forEach(btn => btn.addEventListener('click', () => {
      const c = state.courts.find(x => x.id === btn.dataset.id);
      if (!c) return;
      if (confirm(`Hapus lapangan "${c.name}"?`)) deleteCourt(c.id);
    }));
  }

  function renderMatchesByCourt() {
    const el = $('#matches-by-court');
    el.innerHTML = '';
    if (state.courts.length === 0) {
      el.innerHTML = '<div class="empty">Tambahkan lapangan terlebih dahulu.</div>';
      return;
    }
    const frag = document.createDocumentFragment();
    state.courts.forEach(court => {
      const card = document.createElement('div');
      card.className = 'card';
      const ongoing = court.currentMatchId ? state.matches.find(m => m.id === court.currentMatchId) : null;
      if (!ongoing) {
        card.innerHTML = `
          <h3>${escapeHTML(court.name)}</h3>
          <div class="row">
            <button data-action="gen" data-id="${court.id}">Generate Pertandingan</button>
          </div>
          <div class="small muted">Pemain dipilih adil berdasarkan jumlah main paling sedikit dan waktu terakhir main.</div>
        `;
      } else {
        const name = (id) => escapeHTML(ongoing.snapshotNames[id] || playerById(id)?.name || 'Unknown');
        card.innerHTML = `
          <h3>${escapeHTML(court.name)} <span class="badge yellow">Sedang main</span></h3>
          <div class="teams">
            <div class="team">
              <h4>Tim A</h4>
              <div class="player">${name(ongoing.teamA[0])}</div>
              <div class="player">${name(ongoing.teamA[1])}</div>
            </div>
            <div class="team">
              <h4>Tim B</h4>
              <div class="player">${name(ongoing.teamB[0])}</div>
              <div class="player">${name(ongoing.teamB[1])}</div>
            </div>
          </div>
          <div class="row" style="margin-top:8px;">
            <button class="green" data-action="winA" data-id="${ongoing.id}">Tim A Menang</button>
            <button class="green" data-action="winB" data-id="${ongoing.id}">Tim B Menang</button>
            <button class="warning" data-action="cancel" data-id="${ongoing.id}">Batalkan</button>
          </div>
          <div class="small muted">Mulai: ${formatTime(ongoing.ts)}</div>
        `;
      }
      frag.appendChild(card);
    });
    el.appendChild(frag);
    el.querySelectorAll('button[data-action="gen"]').forEach(btn => btn.addEventListener('click', () => startMatchOnCourt(btn.dataset.id)));
    el.querySelectorAll('button[data-action="winA"]').forEach(btn => btn.addEventListener('click', () => finishMatch(btn.dataset.id, 'A')));
    el.querySelectorAll('button[data-action="winB"]').forEach(btn => btn.addEventListener('click', () => finishMatch(btn.dataset.id, 'B')));
    el.querySelectorAll('button[data-action="cancel"]').forEach(btn => btn.addEventListener('click', () => {
      if (confirm('Batalkan pertandingan ini?')) cancelMatch(btn.dataset.id);
    }));
  }

  function renderHistory() {
    const filter = ($('#history-filter').value || '').toLowerCase();
    const el = $('#history-list');
    el.innerHTML = '';
    const completed = state.matches.filter(m => m.status === 'completed');
    if (completed.length === 0) {
      el.innerHTML = '<div class="empty">Belum ada history pertandingan.</div>';
      return;
    }
    const frag = document.createDocumentFragment();
    completed
      .slice()
      .sort((a, b) => b.ts - a.ts)
      .forEach(m => {
        const court = state.courts.find(c => c.id === m.courtId);
        const names = (ids) => ids.map(id => escapeHTML(m.snapshotNames[id] || playerById(id)?.name || 'Unknown')).join(' & ');
        const text = `${court ? court.name : 'Lapangan'}: [${names(m.teamA)}] vs [${names(m.teamB)}]`;
        if (filter && !text.toLowerCase().includes(filter)) return;
        const item = document.createElement('div');
        item.className = 'list-item';
        item.innerHTML = `
          <div>
            <div><strong>${escapeHTML(court ? court.name : 'Lapangan')}</strong> • ${formatTime(m.ts)}</div>
            <div class="meta">A: ${names(m.teamA)} <span class="badge gray">vs</span> B: ${names(m.teamB)} ${m.winner ? `• Pemenang: <span class="badge green">Tim ${m.winner}</span>` : ''}</div>
          </div>
          <div class="actions">
            <button class="danger" data-id="${m.id}">Hapus</button>
          </div>
        `;
        frag.appendChild(item);
      });
    el.appendChild(frag);
    el.querySelectorAll('button[data-id]').forEach(btn => btn.addEventListener('click', () => {
      if (confirm('Hapus record history ini? Statistik pemain terkait akan di-rollback.')) deleteHistoryMatch(btn.dataset.id);
    }));
  }

  function renderThresholds() {
    $('#thr-1').value = state.settings.promotionThresholds[0];
    $('#thr-2').value = state.settings.promotionThresholds[1];
    $('#thr-3').value = state.settings.promotionThresholds[2];
  }

  function renderRawJSON() {
    $('#raw-json').value = JSON.stringify(state, null, 2);
  }

  // ---------- Helpers ----------
  function escapeHTML(str) {
    return (str || '').toString().replace(/[&<>"]/g, s => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;' }[s]));
  }

  // ---------- Event Bindings ----------
  function bindEvents() {
    // Tabs
    $$('.tab-btn').forEach(btn => btn.addEventListener('click', () => setActiveTab(btn.dataset.tab)));

    // Add player
    $('#form-add-player').addEventListener('submit', (e) => {
      e.preventDefault();
      addPlayer($('#player-name').value);
      $('#player-name').value = '';
    });
    $('#player-filter').addEventListener('input', renderPlayers);

    // Blacklist add
    $('#form-add-blacklist').addEventListener('submit', (e) => {
      e.preventDefault();
      const a = $('#bl-player-a').value;
      const b = $('#bl-player-b').value;
      addBlacklist(a, b);
    });

    // Courts
    $('#form-add-court').addEventListener('submit', (e) => {
      e.preventDefault();
      addCourt($('#court-name').value);
      $('#court-name').value = '';
    });

    // History filter
    $('#history-filter').addEventListener('input', renderHistory);

    // Thresholds save
    $('#form-thresholds').addEventListener('submit', (e) => {
      e.preventDefault();
      const t1 = parseInt($('#thr-1').value, 10) || 1;
      const t2 = parseInt($('#thr-2').value, 10) || (t1 + 1);
      const t3 = parseInt($('#thr-3').value, 10) || (t2 + 1);
      const arr = [t1, t2, t3].sort((a, b) => a - b);
      state.settings.promotionThresholds = arr;
      // recompute all ranks
      state.players.forEach(recomputeRank);
      saveState();
      renderPlayers();
      alert('Threshold disimpan dan peringkat dihitung ulang.');
    });

    // Export / Import
    $('#btn-export').addEventListener('click', () => {
      downloadJSON('badminton-data.json', state);
    });
    $('#file-import').addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const text = await file.text();
        const data = JSON.parse(text);
        if (!data || typeof data !== 'object' || !Array.isArray(data.players)) throw new Error('format tidak dikenal');
        state = data;
        saveState();
        bootRender();
        alert('Import selesai.');
      } catch (err) {
        console.error(err);
        alert('Gagal import: ' + err.message);
      } finally {
        e.target.value = '';
      }
    });
  }

  function bootRender() {
    renderPlayers();
    populatePlayerSelects();
    renderBlacklistList();
    renderCourts();
    renderMatchesByCourt();
    renderHistory();
    renderThresholds();
    renderRawJSON();
  }

  // ---------- Init ----------
  function init() {
    state = loadState();
    bindEvents();
    setActiveTab('players');
    bootRender();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
