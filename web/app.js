'use strict';
const MEMBERS_KEY = 'leetcode-arena-members-v2';
const HISTORY_KEY = 'leetcode-arena-history-v2';
const ACTIVITY_KEY = 'leetcode-arena-activity-v1';
const MAX_MEMBERS = 100;
const $ = id => document.getElementById(id);
let profiles = [];
let busy = false;

function getNames() {
  try { const value = JSON.parse(localStorage.getItem(MEMBERS_KEY) || '[]'); return Array.isArray(value) ? [...new Set(value.filter(validUsername).map(v => v.trim()))] : []; }
  catch { return []; }
}
function saveNames(names) { localStorage.setItem(MEMBERS_KEY, JSON.stringify([...new Set(names)])); }
function getHistory() { try { const h = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]'); return Array.isArray(h) ? h : []; } catch { return []; } }
function saveHistory(history) { localStorage.setItem(HISTORY_KEY, JSON.stringify(history.slice(-180))); }
function getActivity() { try { const a=JSON.parse(localStorage.getItem(ACTIVITY_KEY)||'[]'); return Array.isArray(a)?a:[]; } catch { return []; } }
function saveActivity(a) { localStorage.setItem(ACTIVITY_KEY, JSON.stringify(a.slice(-5000))); }
function validUsername(value) { return typeof value === 'string' && /^[A-Za-z0-9_-]{1,50}$/.test(value.trim()); }
function esc(value) { return String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function number(value) { return Number(value || 0).toLocaleString('en-IN'); }
function percent(value) { return `${Number(value || 0).toFixed(1)}%`; }
function msg(text, ok = false) { $('message').textContent = text; $('message').hidden = !text; $('message').className = ok ? 'message ok' : 'message'; }
function currentProfiles() { const names = getNames().map(n => n.toLowerCase()); return profiles.filter(p => names.includes(p.username.toLowerCase())); }
function sortedProfiles(list = currentProfiles()) {
  const key = $('sortSelect').value;
  return [...list].sort((a,b) => {
    if (key === 'name') return a.username.localeCompare(b.username);
    if (key === 'rank') return (a.ranking || Infinity) - (b.ranking || Infinity);
    if (key === 'acceptance') return (b.acceptanceRate || 0) - (a.acceptanceRate || 0);
    if (key === 'rating') return (b.contestRating || 0) - (a.contestRating || 0);
    return (b.totalSolved || 0) - (a.totalSolved || 0);
  });
}
function memberCard(p, index) {
  const rank = p.ranking ? `#${number(p.ranking)}` : '—';
  const contest = p.contestRating ? `${Math.round(p.contestRating)} rating` : 'No contest rating';
  const avatar = p.avatar ? `<img src="${esc(p.avatar)}" alt="">` : esc((p.username || '?')[0].toUpperCase());
  return `<article class="player" style="--accent:${['var(--purple)','var(--mint)','var(--orange)'][index % 3]}">
    <div class="player-head"><div class="avatar">${avatar}</div><div class="who"><b>${esc(p.username)}</b><small>${esc(p.realName || 'LeetCode member')}</small></div><div class="player-rank">GLOBAL RANK<b>${rank}</b></div></div>
    <div class="player-scoreline"><span class="player-score">${number(p.totalSolved)}</span><small>PROBLEMS SOLVED</small></div>
    <div class="player-stats"><div class="pstat easy"><i></i>Easy<b>${number(p.easySolved)}</b></div><div class="pstat medium"><i></i>Medium<b>${number(p.mediumSolved)}</b></div><div class="pstat hard"><i></i>Hard<b>${number(p.hardSolved)}</b></div></div>
    <div class="player-foot"><span class="acceptance">${percent(p.acceptanceRate)} ACCEPTANCE</span><span class="contest-rating">${esc(contest)}</span></div>
    <div class="player-actions"><button class="mini-btn" data-action="refresh" data-user="${esc(p.username)}">↻ Refresh</button><button class="mini-btn" data-action="edit" data-user="${esc(p.username)}">Edit</button><button class="mini-btn remove" data-action="remove" data-user="${esc(p.username)}">Remove</button></div>
  </article>`;
}
function renderPlayers() {
  const names = getNames();
  const search = $('searchInput').value.trim().toLowerCase();
  const synced = sortedProfiles().filter(p => p.username.toLowerCase().includes(search) || (p.realName || '').toLowerCase().includes(search));
  const unsynced = names.filter(n => !profiles.some(p => p.username.toLowerCase() === n.toLowerCase()) && n.toLowerCase().includes(search));
  let html = synced.map(memberCard).join('');
  for (const username of unsynced) {
    html += `<article class="player" style="--accent:var(--line)"><div class="player-head"><div class="avatar">${esc(username[0].toUpperCase())}</div><div class="who"><b>${esc(username)}</b><small>Waiting for first sync</small></div></div><p class="chart-empty">Fetch public stats to add this profile to the analytics.</p><div class="player-actions"><button class="mini-btn" data-action="refresh" data-user="${esc(username)}">↻ Sync profile</button><button class="mini-btn remove" data-action="remove" data-user="${esc(username)}">Remove</button></div></article>`;
  }
  if (!names.length) html = '<div class="empty-state"><div class="empty-icon">⌘</div><b>Your arena is ready</b><p>Add your first LeetCode username to start tracking the team.</p></div>';
  else if (!html) html = '<div class="no-results">No members match your search.</div>';
  $('players').innerHTML = html;
  $('memberCount').textContent = number(names.length);
  $('rosterCount').textContent = names.length;
  $('heroMembers').textContent = names.length;
}
function renderKPIs() {
  const ps = currentProfiles();
  const total = ps.reduce((n,p) => n + (p.totalSolved || 0), 0);
  const submissions = ps.reduce((n,p) => n + (p.totalSubmissions || 0), 0);
  const rankProfiles = ps.filter(p => p.ranking > 0).sort((a,b) => a.ranking - b.ranking);
  $('totalSolved').textContent = ps.length ? number(total) : '—';
  $('teamAcceptance').textContent = submissions ? percent(total / submissions * 100) : '—';
  $('bestRank').textContent = rankProfiles.length ? `#${number(rankProfiles[0].ranking)}` : '—';
  $('bestRankName').textContent = rankProfiles.length ? rankProfiles[0].username : 'Best profile ranking';
}
function renderDifficulty() {
  const ps = currentProfiles();
  const easy = ps.reduce((n,p) => n + (p.easySolved || 0), 0);
  const medium = ps.reduce((n,p) => n + (p.mediumSolved || 0), 0);
  const hard = ps.reduce((n,p) => n + (p.hardSolved || 0), 0);
  const total = easy + medium + hard;
  $('donutTotal').textContent = number(total);
  if (total) {
    const e = easy / total * 360, m = (easy + medium) / total * 360;
    $('difficultyDonut').style.background = `conic-gradient(var(--easy) 0deg ${e}deg,var(--medium) ${e}deg ${m}deg,var(--hard) ${m}deg 360deg)`;
  } else $('difficultyDonut').style.background = 'conic-gradient(#283142 0deg 360deg)';
  $('difficultyLegend').innerHTML = `<div class="legend-row"><i class="easy-dot"></i><span>Easy</span><b>${number(easy)}</b></div><div class="legend-row"><i class="medium-dot"></i><span>Medium</span><b>${number(medium)}</b></div><div class="legend-row"><i class="hard-dot"></i><span>Hard</span><b>${number(hard)}</b></div>`;
}
function renderComparison() {
  const ps = sortedProfiles().slice(0, 12);
  const max = Math.max(1, ...ps.map(p => p.totalSolved || 0));
  $('comparisonChart').innerHTML = ps.length ? ps.map(p => {
    const e = (p.easySolved || 0) / max * 100, m = (p.mediumSolved || 0) / max * 100, h = (p.hardSolved || 0) / max * 100;
    return `<div class="compare-row"><span class="compare-name" title="${esc(p.username)}">${esc(p.username)}</span><div class="stacked-track" title="Easy ${p.easySolved}, Medium ${p.mediumSolved}, Hard ${p.hardSolved}"><span class="easy-seg" style="width:${e}%"></span><span class="medium-seg" style="width:${m}%"></span><span class="hard-seg" style="width:${h}%"></span></div><b class="compare-total">${number(p.totalSolved)}</b></div>`;
  }).join('') : '<div class="chart-empty">Sync profiles to compare the team.</div>';
}
function recordSnapshot() {
  const ps = currentProfiles(); if (!ps.length) return;
  const history = getHistory();
  const today = new Date().toISOString().slice(0,10);
  const members = Object.fromEntries(ps.map(p => [p.username, {
    total: Number(p.totalSolved || 0), easy: Number(p.easySolved || 0),
    medium: Number(p.mediumSolved || 0), hard: Number(p.hardSolved || 0)
  }]));
  const snapshot = { date: today, total: Object.values(members).reduce((n,p) => n + p.total, 0), members };
  const existing = history.findIndex(item => item.date === today);
  if (existing >= 0) history[existing] = snapshot; else history.push(snapshot);
  saveHistory(history.sort((a,b) => a.date.localeCompare(b.date)));
}
function snapshotMember(value) {
  if (typeof value === 'number') return {total:value, easy:null, medium:null, hard:null};
  if (!value || typeof value !== 'object') return {total:0, easy:null, medium:null, hard:null};
  return {total:Number(value.total || 0), easy:Number(value.easy || 0), medium:Number(value.medium || 0), hard:Number(value.hard || 0)};
}
function renderDateRange() {
  const history = getHistory().filter(x => /^\d{4}-\d{2}-\d{2}$/.test(x.date)).sort((a,b) => a.date.localeCompare(b.date));
  const from = $('dateFrom').value, to = $('dateTo').value;
  const set = (id, value) => { $(id).textContent = value === null ? '—' : number(value); };
  if (!from || !to || from > to) {
    ['rangeTotal','rangeEasy','rangeMedium','rangeHard'].forEach(id => set(id,null));
    $('dateRangeNote').textContent = 'Choose a valid start and end date.'; return;
  }
  const baseline = [...history].reverse().find(x => x.date < from);
  const finish = [...history].reverse().find(x => x.date <= to);
  if (!finish) {
    ['rangeTotal','rangeEasy','rangeMedium','rangeHard'].forEach(id => set(id,null));
    $('dateRangeNote').textContent = 'No saved profile snapshot exists on or before the selected end date. Refresh your profiles first.'; return;
  }
  if (!baseline) {
    ['rangeTotal','rangeEasy','rangeMedium','rangeHard'].forEach(id => set(id,null));
    $('dateRangeNote').textContent = `History starts on ${history[0]?.date || '—'}. A snapshot before ${from} is needed to calculate the selected period accurately.`; return;
  }
  const users = new Set([...Object.keys(baseline.members || {}), ...Object.keys(finish.members || {})]);
  let total = 0, easy = 0, medium = 0, hard = 0, difficultyAvailable = true;
  for (const user of users) {
    const before = snapshotMember(baseline.members?.[user]);
    const after = snapshotMember(finish.members?.[user]);
    total += Math.max(0, after.total - before.total);
    if (before.easy === null || after.easy === null || before.medium === null || after.medium === null || before.hard === null || after.hard === null) difficultyAvailable = false;
    else {
      easy += Math.max(0, after.easy - before.easy);
      medium += Math.max(0, after.medium - before.medium);
      hard += Math.max(0, after.hard - before.hard);
    }
  }
  set('rangeTotal', total);
  set('rangeEasy', difficultyAvailable ? easy : null);
  set('rangeMedium', difficultyAvailable ? medium : null);
  set('rangeHard', difficultyAvailable ? hard : null);
  $('dateRangeNote').textContent = difficultyAvailable
    ? `Based on saved snapshots: ${baseline.date} (before range) → ${finish.date}. Refresh profiles regularly; only changes observed between snapshots are counted.`
    : 'Total change is available, but older snapshots do not contain difficulty details. Difficulty breakdown will be available from new snapshots onward.';
}
function initDateRange() {
  const today = new Date().toISOString().slice(0,10);
  const history = getHistory().filter(x => /^\d{4}-\d{2}-\d{2}$/.test(x.date)).sort((a,b) => a.date.localeCompare(b.date));
  const firstDay = history[0]?.date;
  const suggestedStart = firstDay ? new Date(`${firstDay}T00:00:00`) : new Date();
  if (firstDay && history.length > 1) suggestedStart.setDate(suggestedStart.getDate() + 1);
  $('dateFrom').value = history.length > 1 ? suggestedStart.toISOString().slice(0,10) : today;
  $('dateTo').value = today;
  $('dateFrom').max = today; $('dateTo').max = today;
  renderDateRange();
}

function renderTrend() {
  const history = getHistory().filter(x => Number.isFinite(Number(x.total))).sort((a,b) => a.date.localeCompare(b.date));
  const el = $('trendChart');
  if (!history.length) { el.innerHTML = '<div class="chart-empty">Your progress line will appear after refreshing profiles.</div>'; $('trendDelta').textContent = '—'; return; }
  const delta = Number(history[history.length - 1].total) - Number(history[0].total);
  $('trendDelta').textContent = `${delta >= 0 ? '+' : ''}${number(delta)} solves`;
  if (history.length === 1) { el.innerHTML = '<div class="chart-empty">First snapshot saved. Refresh again on another day to build your progress line.</div>'; return; }
  const w = 720, h = 132, left = 28, right = 12, top = 12, bottom = 26;
  const vals = history.map(x => Number(x.total));
  const min = Math.min(...vals), max = Math.max(...vals), spread = Math.max(1, max - min);
  const points = vals.map((v,i) => ({x:left + i * (w-left-right) / (vals.length-1), y:top + (1 - (v-min)/spread) * (h-top-bottom), v, date:history[i].date}));
  const line = points.map((p,i) => `${i ? 'L' : 'M'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  const area = `${line} L ${points[points.length-1].x} ${h-bottom} L ${points[0].x} ${h-bottom} Z`;
  const labels = [points[0], points[points.length-1]].map(p => `<text class="trend-label" x="${p.x}" y="${h-5}" text-anchor="${p.x === left ? 'start' : 'end'}">${esc(p.date)}</text>`).join('');
  const dots = points.map(p => `<circle class="trend-point" cx="${p.x}" cy="${p.y}" r="3.5"><title>${esc(p.date)} · ${number(p.v)} solves</title></circle>`).join('');
  el.innerHTML = `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="Team solved-problem history"><defs><linearGradient id="trendFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stop-color="#b39bff" stop-opacity=".24"/><stop offset="100%" stop-color="#b39bff" stop-opacity="0"/></linearGradient></defs><line class="trend-gridline" x1="${left}" y1="${top}" x2="${w-right}" y2="${top}"/><line class="trend-gridline" x1="${left}" y1="${(top+h-bottom)/2}" x2="${w-right}" y2="${(top+h-bottom)/2}"/><path class="trend-area" d="${area}"/><path class="trend-line" d="${line}"/>${dots}${labels}</svg>`;
}
function renderContest() {
  const ps = currentProfiles().filter(p => p.contestRating > 0).sort((a,b) => b.contestRating - a.contestRating);
  $('contestChart').innerHTML = ps.length ? ps.map(p => `<div class="contest-row"><span class="contest-user">${esc(p.username)}</span><b class="contest-score">${Math.round(p.contestRating)}</b><span class="contest-meta">${number(p.contestsAttended || 0)} contests</span></div>`).join('') : '<div class="chart-empty">No contest ratings available yet.</div>';
}
function scoreProfile(p) { return (Number(p.easySolved)||0) + 2*(Number(p.mediumSolved)||0) + 4*(Number(p.hardSolved)||0); }
function renderLeaderboard() {
  const rows=currentProfiles().map(p=>({...p,points:scoreProfile(p)})).sort((a,b)=>b.points-a.points || b.totalSolved-a.totalSolved || a.username.localeCompare(b.username));
  $('pointsLeaderboard').innerHTML=rows.length?rows.map((p,i)=>`<div class="leaderboard-row"><span class="leader-member"><b class="leader-rank">${i+1===1?'🥇':i+1===2?'🥈':i+1===3?'🥉':`#${i+1}`}</b><span>${esc(p.username)}</span></span><span>${number(p.easySolved)}</span><span>${number(p.mediumSolved)}</span><span>${number(p.hardSolved)}</span><b class="leader-points">${number(p.points)}</b></div>`).join(''):'<div class="chart-empty">Add members and refresh profiles to see the leaderboard.</div>';
}
function collectActivity(profile) {
  const activity=getActivity(); const seen=new Set(activity.map(x=>`${x.username.toLowerCase()}|${x.date}|${x.slug}`));
  for(const sub of (profile.recentAccepted||[])) {
    if(String(sub.statusDisplay||'').toLowerCase()!=='accepted' || !sub.titleSlug || !/^\d+$/.test(String(sub.timestamp))) continue;
    const localDate=new Date(Number(sub.timestamp)*1000); const date=`${localDate.getFullYear()}-${String(localDate.getMonth()+1).padStart(2,'0')}-${String(localDate.getDate()).padStart(2,'0')}`; const key=`${profile.username.toLowerCase()}|${date}|${sub.titleSlug}`;
    if(!seen.has(key)){activity.push({username:profile.username,date,slug:sub.titleSlug,title:sub.title||sub.titleSlug});seen.add(key);}
  }
  saveActivity(activity);
}
function renderHeatmap() {
  const activity=getActivity(); const today=new Date(); const start=new Date(today); start.setDate(start.getDate()-363); start.setDate(start.getDate()-start.getDay());
  const days=[]; for(let d=new Date(start);d<=today;d.setDate(d.getDate()+1)){const date=d.toISOString().slice(0,10);const items=activity.filter(x=>x.date===date);days.push({date,items});}
  const counts=Object.fromEntries(days.map(d=>[d.date,d.items.length])); const max=Math.max(1,...Object.values(counts));
  $('groupHeatmap').innerHTML=days.map(d=>{const level=d.items.length===0?0:Math.min(4,Math.ceil(d.items.length/max*4));return `<button class="heat-cell heat-${level}" data-day="${d.date}" title="${d.date}: ${d.items.length} unique accepted problems" aria-label="${d.date}, ${d.items.length} unique accepted problems"></button>`;}).join('');
  $('heatmapCoverage').textContent=activity.length?`${activity.length} unique accepted problem records · recent-submission coverage only`:'No accepted-submission activity collected yet.';
  $('dayDetails').innerHTML='<span class="date-note">Select a day to see each member\'s unique accepted problems.</span>';
}
function showDayDetails(date) {
  const all=getActivity().filter(x=>x.date===date); const byUser=new Map();
  for(const x of all){const key=x.username.toLowerCase();if(!byUser.has(key))byUser.set(key,{username:x.username,problems:new Map()});byUser.get(key).problems.set(x.slug,x);}
  const rows=[...byUser.values()].sort((a,b)=>b.problems.size-a.problems.size);
  $('dayDetails').innerHTML=`<div class="day-detail-head"><b>${date}</b><span>${all.length} unique accepted problems · ${rows.length} active members</span></div>`+(rows.length?rows.map(r=>`<div class="day-member"><b>${esc(r.username)}</b><span>${r.problems.size} unique solves</span><small>${[...r.problems.values()].map(p=>esc(p.title)).join(', ')}</small></div>`).join(''):'<p class="date-note">No recorded accepted problems for this day. This can also mean the date is outside the recent-submission window.</p>');
}
function render() {
  renderPlayers(); renderKPIs(); renderDifficulty(); renderComparison(); renderTrend(); renderContest(); renderDateRange(); renderLeaderboard(); renderHeatmap();
  const dates = currentProfiles().map(p => p.fetchedAt).filter(Boolean).sort();
  $('lastUpdated').textContent = dates.length ? `LAST SYNC ${new Date(dates[dates.length-1]).toLocaleString()}` : 'WAITING FOR FIRST SYNC';
}
async function fetchOne(username) {
  const response = await fetch(`/api/profile?username=${encodeURIComponent(username)}`);
  let data = {}; try { data = await response.json(); } catch {}
  if (!response.ok) throw new Error(data.error || `Lookup failed (${response.status})`);
  return data;
}
async function refreshOne(username) {
  if (busy) return;
  busy = true; msg(`Fetching ${username} from LeetCode…`, true);
  try {
    const profile = await fetchOne(username);
    profiles = profiles.filter(p => p.username.toLowerCase() !== profile.username.toLowerCase()).concat(profile);
    collectActivity(profile); recordSnapshot(); render(); msg(`${username} refreshed successfully.`, true);
  } catch (error) { msg(`${username}: ${error.message}`); }
  finally { busy = false; }
}
async function refreshAll() {
  const names = getNames(); if (!names.length) { $('usernameInput').focus(); return msg('Add a LeetCode username first.'); }
  if (busy) return;
  busy = true; $('refreshAll').disabled = true; msg(`Refreshing ${names.length} public profiles…`, true);
  const results = new Array(names.length); let cursor = 0;
  async function worker() { while (cursor < names.length) { const i = cursor++; try { results[i] = {profile:await fetchOne(names[i])}; } catch (error) { results[i] = {error}; } } }
  await Promise.all(Array.from({length:Math.min(4,names.length)}, worker));
  const errors = [];
  for (let i=0;i<results.length;i++) {
    if (results[i].profile) { const p = results[i].profile; profiles = profiles.filter(x => x.username.toLowerCase() !== p.username.toLowerCase()).concat(p); collectActivity(p); }
    else errors.push(`${names[i]}: ${results[i].error.message}`);
  }
  recordSnapshot(); render(); busy = false; $('refreshAll').disabled = false;
  msg(errors.length ? `${names.length-errors.length}/${names.length} profiles refreshed. ${errors.slice(0,3).join(' · ')}${errors.length>3?' · More errors omitted.':''}` : `All ${names.length} profiles refreshed.`, errors.length === 0);
}
function addMember(event) {
  event.preventDefault(); const input = $('usernameInput'); const username = input.value.trim();
  if (!validUsername(username)) return msg('Use a valid LeetCode username (letters, numbers, underscores or hyphens).');
  const names = getNames(); if (names.some(n => n.toLowerCase() === username.toLowerCase())) return msg(`${username} is already in your roster.`);
  if (names.length >= MAX_MEMBERS) return msg(`Your arena supports up to ${MAX_MEMBERS} members.`);
  names.push(username); saveNames(names); input.value = ''; render(); refreshOne(username);
}
function editMember(oldName) {
  const next = prompt('Update LeetCode username:', oldName); if (next === null) return;
  const username = next.trim(); if (!validUsername(username)) return msg('That username format is not valid.');
  const names = getNames(); if (names.some(n => n.toLowerCase() === username.toLowerCase() && n.toLowerCase() !== oldName.toLowerCase())) return msg('That username is already in your roster.');
  saveNames(names.map(n => n.toLowerCase() === oldName.toLowerCase() ? username : n));
  profiles = profiles.filter(p => p.username.toLowerCase() !== oldName.toLowerCase()); render(); refreshOne(username);
}
function removeMember(username) {
  if (!confirm(`Remove ${username} from this arena?`)) return;
  saveNames(getNames().filter(n => n.toLowerCase() !== username.toLowerCase()));
  profiles = profiles.filter(p => p.username.toLowerCase() !== username.toLowerCase()); render(); msg(`${username} removed from your roster.`, true);
}
function exportData() {
  const payload = {app:'LeetCode Arena',version:2,exportedAt:new Date().toISOString(),members:getNames(),profiles:currentProfiles(),history:getHistory(),activity:getActivity()};
  const blob = new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}); const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = `leetcode-arena-${new Date().toISOString().slice(0,10)}.json`; a.click(); URL.revokeObjectURL(url); msg('Arena data exported.',true);
}
async function importData(file) {
  try {
    const payload = JSON.parse(await file.text());
    if (!payload || !Array.isArray(payload.members)) throw new Error('This file does not look like a LeetCode Arena export.');
    const members = [...new Set(payload.members.filter(validUsername).map(x=>x.trim()))].slice(0,MAX_MEMBERS);
    if (!members.length) throw new Error('No valid usernames were found in this file.');
    saveNames(members);
    if (Array.isArray(payload.profiles)) profiles = payload.profiles.filter(p=>p && validUsername(p.username) && members.some(n=>n.toLowerCase()===p.username.toLowerCase()));
    if (Array.isArray(payload.history)) saveHistory(payload.history.filter(x=>x && /^\d{4}-\d{2}-\d{2}$/.test(x.date) && Number.isFinite(Number(x.total))));
    if (Array.isArray(payload.activity)) saveActivity(payload.activity.filter(x=>x && validUsername(x.username) && /^\d{4}-\d{2}-\d{2}$/.test(x.date) && typeof x.slug==='string'));
    render(); msg(`Imported ${members.length} members. Refresh profiles to verify current stats.`,true);
  } catch (error) { msg(`Import failed: ${error.message}`); }
  finally { $('importFile').value = ''; }
}

$('addForm').addEventListener('submit',addMember);
$('refreshAll').addEventListener('click',refreshAll);
$('searchInput').addEventListener('input',renderPlayers);
$('sortSelect').addEventListener('change',()=>{renderPlayers();renderComparison();});
$('players').addEventListener('click',event=>{const button=event.target.closest('button[data-action]');if(!button)return;const username=button.dataset.user;const action=button.dataset.action;if(action==='refresh')refreshOne(username);if(action==='edit')editMember(username);if(action==='remove')removeMember(username);});
$('exportBtn').addEventListener('click',exportData);
$('groupHeatmap').addEventListener('click',event=>{const cell=event.target.closest('[data-day]');if(cell)showDayDetails(cell.dataset.day);});
$('applyDateFilter').addEventListener('click',renderDateRange);
$('dateFrom').addEventListener('change',renderDateRange);
$('dateTo').addEventListener('change',renderDateRange);
$('importBtn').addEventListener('click',()=>$('importFile').click());
$('importFile').addEventListener('change',event=>{const file=event.target.files?.[0];if(file)importData(file);});
try {
  if (!getNames().length) {
    const legacyNames = JSON.parse(localStorage.getItem('leetcode-arena-usernames-v1') || '[]');
    if (Array.isArray(legacyNames)) saveNames(legacyNames.filter(validUsername));
  }
  const saved = JSON.parse(localStorage.getItem('leetcode-arena-profiles-v1') || '[]');
  if (Array.isArray(saved) && saved.length && !getNames().length) { saveNames(saved.map(x=>x.username).filter(validUsername)); profiles=saved; }
} catch {}
initDateRange();
render();
