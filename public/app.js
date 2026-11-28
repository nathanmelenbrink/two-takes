import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.1.0/firebase-app.js';
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut } from 'https://www.gstatic.com/firebasejs/13.1.0/firebase-auth.js';
import { getFirestore, collection, doc, getDoc, onSnapshot, serverTimestamp, setDoc, updateDoc, writeBatch, runTransaction } from 'https://www.gstatic.com/firebasejs/13.1.0/firebase-firestore.js';
import { uniqueCatalog } from './catalog.js';

const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];
const toast = message => {
  const node = $('#toast');
  node.textContent = message;
  node.classList.add('show');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => node.classList.remove('show'), 2800);
};
const stableId = (kind, title, year) => `${kind}-${String(title).toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}-${year || 'na'}`;
const API_SETTINGS_KEY = 'two-takes-api-settings-v1';
const getApiSettings = () => {
  try { return JSON.parse(localStorage.getItem(API_SETTINGS_KEY) || '{}'); }
  catch { return {}; }
};
const saveApiSettings = settings => localStorage.setItem(API_SETTINGS_KEY, JSON.stringify(settings));
const getCache = (key, titleId) => {
  try {
    const entry = JSON.parse(localStorage.getItem(`two-takes-cache-${key}`) || '{}')[titleId];
    if (entry && entry.expiresAt > Date.now()) return entry.value;
  } catch {}
  return null;
};
const setCache = (key, titleId, value, ttlMs) => {
  try {
    const cacheKey = `two-takes-cache-${key}`;
    const cache = JSON.parse(localStorage.getItem(cacheKey) || '{}');
    cache[titleId] = { value, expiresAt: Date.now() + ttlMs };
    localStorage.setItem(cacheKey, JSON.stringify(cache));
  } catch {}
};
const preferredServices = [
  { key: 'prime', label: 'Prime Video', test: /amazon prime|prime video/i },
  { key: 'apple', label: 'Apple TV+', test: /apple tv\+?|apple tv plus/i },
  { key: 'paramount', label: 'Paramount+', test: /paramount\+?|paramount plus/i },
  { key: 'max', label: 'Max', test: /^(hbo )?max$|hbo max/i }
];

let app, auth, firestore;
let currentUser = null;
let householdId = null;
let household = null;
let titleList = [...uniqueCatalog];
let extraTitles = [];
let answers = new Map();
let currentIndex = 0;
let metadataCache = new Map();
let metadataPending = new Set();
let availabilityCache = new Map();
let availabilityPending = new Set();
let currentMeta = null;
let activeTitleId = null;
let activePage = 'quiz';
let firstRatingsSnapshot = false;
let ratingUnsubscribe = null;
let extraUnsubscribe = null;
let stateUnsubscribe = null;
let discoveryItems = [];
let referenceData = { sources: [], genres: [] };
let selectedProviderIds = new Set();
let authMode = 'login';

const ratingCollection = () => collection(firestore, 'households', householdId, 'ratings');
const extraCollection = () => collection(firestore, 'households', householdId, 'extraTitles');
const stateDocument = () => doc(firestore, 'households', householdId, 'state', 'app');
const responseId = (titleId, person) => `${titleId}_${person}`;
const responseFor = (titleId, person) => answers.get(responseId(titleId, person));
const personName = key => household?.people?.find(person => person.key === key)?.name || (key === 'you' ? 'You' : 'Ji');
const isAnswered = response => response?.status === 'not_seen' || (response?.status === 'rated' && Number.isInteger(response?.score));
const isTitleComplete = title => isAnswered(responseFor(title.id, 'you')) && isAnswered(responseFor(title.id, 'ji'));

async function watchmodeGet(path, params = {}) {
  const key = getApiSettings().watchmodeKey;
  if (!key) throw new Error('Add your Watchmode key in API settings.');
  const url = new URL(`https://api.watchmode.com/v1/${path.replace(/^\//, '')}`);
  url.searchParams.set('apiKey', key);
  for (const [name, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') url.searchParams.set(name, String(value));
  }
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Watchmode returned ${response.status}. Check the API key and free-plan limits.`);
  return response.json();
}

async function tmdbGet(path, params = {}) {
  const token = getApiSettings().tmdbToken;
  if (!token) throw new Error('Add your TMDb read access token in API settings.');
  const url = new URL(`https://api.themoviedb.org/3/${path.replace(/^\//, '')}`);
  for (const [name, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') url.searchParams.set(name, String(value));
  }
  const response = await fetch(url, { headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' } });
  if (!response.ok) throw new Error(`TMDb returned ${response.status}. Check the read access token.`);
  return response.json();
}

async function fetchTmdbMetadata(title) {
  const media = title.kind === 'movie' ? 'movie' : 'tv';
  const params = { query: title.title, include_adult: false, language: 'en-US' };
  if (title.year) params[media === 'movie' ? 'year' : 'first_air_date_year'] = title.year;
  const response = await tmdbGet(`search/${media}`, params);
  const results = response.results || [];
  const normalize = value => String(value || '').normalize('NFKD').toLowerCase().replace(/[^a-z0-9]/g, '');
  const match = results.find(item => normalize(item.title || item.name) === normalize(title.title)) || results[0];
  if (!match) return null;
  return {
    tmdbId: match.id,
    poster: match.poster_path ? `https://image.tmdb.org/t/p/w500${match.poster_path}` : null,
    plot: match.overview && match.overview.trim() ? match.overview : null
  };
}

async function fetchOmdbMetadata(title) {
  const apiKey = getApiSettings().omdbKey;
  if (!apiKey) throw new Error('Add your OMDb key for IMDb and Rotten Tomatoes scores.');
  const url = new URL('https://www.omdbapi.com/');
  url.searchParams.set('apikey', apiKey);
  url.searchParams.set('t', title.title);
  url.searchParams.set('type', title.kind === 'movie' ? 'movie' : 'series');
  url.searchParams.set('plot', 'short');
  if (title.year) url.searchParams.set('y', String(title.year));
  const response = await fetch(url);
  if (!response.ok) throw new Error(`OMDb returned ${response.status}.`);
  const result = await response.json();
  if (result.Response !== 'True') return null;
  return {
    imdbID: result.imdbID || null,
    imdbRating: result.imdbRating && result.imdbRating !== 'N/A' ? result.imdbRating : null,
    rottenTomatoes: result.Ratings?.find(rating => rating.Source === 'Rotten Tomatoes')?.Value || null,
    plot: result.Plot && result.Plot !== 'N/A' ? result.Plot : null,
    poster: result.Poster && result.Poster !== 'N/A' ? result.Poster : null,
    genres: result.Genre && result.Genre !== 'N/A' ? result.Genre.split(',').map(value => value.trim()) : []
  };
}

function makeInviteCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return [...bytes].map(byte => alphabet[byte % alphabet.length]).join('');
}

async function hashInviteCode(code) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(code.toUpperCase()));
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('');
}

function setMessage(node, message, error = true) {
  node.textContent = message || '';
  node.style.color = error ? 'var(--red)' : 'var(--green)';
}

function setView(view) {
  $('#authView').classList.toggle('hidden', view !== 'auth');
  $('#householdView').classList.toggle('hidden', view !== 'household');
  $('#quizView').classList.toggle('hidden', view !== 'app');
  $('#accountBar').classList.toggle('hidden', !currentUser);
}

function setPage(page) {
  activePage = page;
  $('#quizPage').classList.toggle('hidden', page !== 'quiz');
  $('#discoverPage').classList.toggle('hidden', page !== 'discover');
  $('#listPage').classList.toggle('hidden', page !== 'list');
  $$('.nav-item').forEach(button => button.classList.toggle('active', button.dataset.page === page));
  $('#pageEyebrow').textContent = page === 'quiz' ? 'YOUR NEXT TITLE' : page === 'discover' ? 'SERVICE & GENRE DISCOVERY' : 'SHARED WATCH HISTORY';
  if (page === 'list') renderHouseholdList();
  if (page === 'discover' && !referenceData.genres.length) loadReferenceData();
}

function displayUser(user) {
  $('#userEmail').textContent = user?.email || '';
  $('#accountBar').classList.toggle('hidden', !user);
}

function allTitles() {
  const combined = [...uniqueCatalog, ...extraTitles];
  const seen = new Set();
  return combined.filter(item => {
    const id = item.id || stableId(item.kind || 'series', item.title, item.year);
    item.id = id;
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
}

function updateProgress() {
  const list = allTitles();
  const total = list.length * 2;
  let done = 0;
  for (const title of list) {
    if (isAnswered(responseFor(title.id, 'you'))) done++;
    if (isAnswered(responseFor(title.id, 'ji'))) done++;
  }
  const percent = total ? Math.round(done / total * 100) : 0;
  $('#progressText').textContent = `${percent}%`;
  $('#progressFill').style.width = `${percent}%`;
  $('#progressDetail').textContent = `${done} of ${total} title responses`;
}

function titleResponseStatus(title, key) {
  const response = responseFor(title.id, key);
  if (response?.status === 'not_seen') return { text: 'Not seen', html: 'Not seen' };
  if (response?.status === 'rated') return { text: `Score ${response.score}/10`, html: `${response.score}/10` };
  return { text: 'Not rated', html: '—' };
}

function getNextPending(fromIndex, direction = 1) {
  const list = allTitles();
  if (!list.length) return -1;
  for (let step = 1; step <= list.length; step++) {
    const index = (fromIndex + direction * step + list.length * 2) % list.length;
    if (!isTitleComplete(list[index])) return index;
  }
  return -1;
}

async function persistIndex(index) {
  currentIndex = index;
  renderQuiz();
  if (!householdId || !firestore) return;
  try {
    await updateDoc(stateDocument(), { index, updatedAt: serverTimestamp() });
  } catch (error) {
    // A missing state document is repaired once; rules still restrict it to this household.
    if (error.code === 'not-found') await setDoc(stateDocument(), { index, updatedAt: serverTimestamp() });
  }
}

async function navigateNext(direction = 1) {
  const list = allTitles();
  if (!list.length) return;
  let next = getNextPending(currentIndex, direction);
  if (next < 0) {
    $('#titleCard').classList.add('hidden');
    $('#completeState').classList.remove('hidden');
    return;
  }
  $('#titleCard').classList.remove('hidden');
  $('#completeState').classList.add('hidden');
  await persistIndex(next);
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character]));
}

function renderPeopleScores(title) {
  const container = $('#peopleScores');
  container.innerHTML = ['you', 'ji'].map(person => {
    const response = responseFor(title.id, person);
    const isNotSeen = response?.status === 'not_seen';
    const score = response?.status === 'rated' ? response.score : null;
    const status = isNotSeen ? 'Not seen' : Number.isInteger(score) ? `Scored ${score}/10` : 'No response yet';
    return `<div class="person-score" data-person-card="${person}">
      <div class="person-heading"><strong>${escapeHtml(personName(person))}</strong><span class="response-label ${isAnswered(response) ? 'answered' : ''}">${escapeHtml(status)}</span></div>
      <button class="not-seen-button ${isNotSeen ? 'selected' : ''}" data-person="${person}" data-action="not-seen">Not seen</button>
      <div class="score-buttons">${Array.from({ length: 11 }, (_, number) => `<button class="score-button ${score === number ? 'selected' : ''}" data-person="${person}" data-score="${number}" aria-label="${escapeHtml(personName(person))}: ${number} out of 10" aria-pressed="${score === number}">${number}</button>`).join('')}</div>
    </div>`;
  }).join('');
  container.querySelectorAll('[data-action="not-seen"]').forEach(button => button.addEventListener('click', () => saveRating(title, button.dataset.person, 'not_seen')));
  container.querySelectorAll('[data-score]').forEach(button => button.addEventListener('click', () => saveRating(title, button.dataset.person, 'rated', Number(button.dataset.score))));
}

async function saveRating(title, person, status, score) {
  const titleRef = doc(firestore, 'households', householdId, 'ratings', responseId(title.id, person));
  const data = { titleId: title.id, title: title.title, person, status, updatedAt: serverTimestamp() };
  if (status === 'rated') data.score = score;
  try {
    await setDoc(titleRef, data);
    toast(`${personName(person)}: ${status === 'not_seen' ? 'marked not seen' : `saved ${score}/10`}`);
  } catch (error) {
    toast(error.message || 'Could not save. Check the connection.');
  }
}

function setPoster(url, title) {
  const image = $('#posterImg');
  const placeholder = $('#posterPlaceholder');
  if (!url) {
    image.classList.add('hidden');
    placeholder.classList.remove('hidden');
    placeholder.innerHTML = `<span class="poster-glyph">▧</span><span>${title ? 'Poster unavailable<br />in TMDb/OMDb' : 'Loading real poster art…'}</span>`;
    return;
  }
  image.onload = () => { image.classList.remove('hidden'); placeholder.classList.add('hidden'); };
  image.onerror = () => {
    image.classList.add('hidden');
    placeholder.classList.remove('hidden');
    placeholder.innerHTML = '<span class="poster-glyph">▧</span><span>Poster unavailable<br />in TMDb/OMDb</span>';
  };
  image.src = url;
  image.alt = `${title || 'Title'} poster artwork`;
}

function renderMetadata(meta, title) {
  currentMeta = meta;
  const genres = meta?.genres?.length ? meta.genres : title.genres || [];
  $('#titlePlot').textContent = meta?.plot || meta?.message || 'A short description was not found for this title.';
  $('#genreChips').innerHTML = genres.map(genre => `<span class="genre-chip">${escapeHtml(genre)}</span>`).join('');
  $('#imdbScore').textContent = meta?.imdbRating ? `${meta.imdbRating}/10` : '—';
  $('#rtScore').textContent = meta?.rottenTomatoes || '—';
  setPoster(meta?.poster, title.title);
  const imdbID = meta?.imdbID || title.imdbID;
  if (imdbID) loadAvailability(title, imdbID);
  else renderAvailability(null);
}

async function loadMetadata(title) {
  if (activeTitleId === title.id && currentMeta) return;
  if (metadataPending.has(title.id)) return;
  activeTitleId = title.id;
  currentMeta = null;
  availabilityCache.delete(title.id);
  $('#titlePlot').textContent = 'Loading short plot description…';
  $('#genreChips').innerHTML = (title.genres || []).map(genre => `<span class="genre-chip">${escapeHtml(genre)}</span>`).join('');
  $('#imdbScore').textContent = '—';
  $('#rtScore').textContent = '—';
  setPoster(null, '');
  renderAvailability(null, 'Checking current US services…');
  const saved = getCache('metadata', title.id);
  if (saved) {
    metadataCache.set(title.id, saved);
    renderMetadata(saved, title);
    return;
  }
  if (metadataCache.has(title.id)) {
    renderMetadata(metadataCache.get(title.id), title);
    return;
  }
  metadataPending.add(title.id);
  try {
    const settings = getApiSettings();
    const [tmdbResult, omdbResult] = await Promise.allSettled([
      fetchTmdbMetadata(title),
      fetchOmdbMetadata(title)
    ]);
    const tmdb = tmdbResult.status === 'fulfilled' ? tmdbResult.value : null;
    const omdb = omdbResult.status === 'fulfilled' ? omdbResult.value : null;
    let imdbID = omdb?.imdbID || title.imdbID || null;
    if (!imdbID && tmdb?.tmdbId && settings.watchmodeKey) {
      try {
        const media = title.kind === 'movie' ? 'movie' : 'tv';
        const externalIds = await tmdbGet(`${media}/${tmdb.tmdbId}/external_ids`);
        imdbID = /^tt\d+$/.test(externalIds.imdb_id || '') ? externalIds.imdb_id : null;
      } catch {}
    }
    const missing = [];
    if (!settings.tmdbToken && !tmdb) missing.push('Add a TMDb read access token for real poster art and plot text.');
    if (!settings.omdbKey && !omdb) missing.push('Add a free OMDb key for IMDb and Rotten Tomatoes scores.');
    const meta = {
      found: Boolean(tmdb || omdb),
      poster: tmdb?.poster || omdb?.poster || null,
      plot: tmdb?.plot || omdb?.plot || null,
      imdbID,
      imdbRating: omdb?.imdbRating || null,
      rottenTomatoes: omdb?.rottenTomatoes || null,
      genres: omdb?.genres || [],
      message: missing.length ? missing.join(' ') : (!tmdb && !omdb ? 'No matching metadata was found.' : null)
    };
    metadataCache.set(title.id, meta);
    if (settings.tmdbToken || settings.omdbKey) {
      setCache('metadata', title.id, meta, meta.found ? 30 * 24 * 60 * 60 * 1000 : 6 * 60 * 60 * 1000);
    }
    metadataPending.delete(title.id);
    if (activeTitleId !== title.id) return;
    renderMetadata(meta, title);
  } catch (error) {
    metadataPending.delete(title.id);
    if (activeTitleId !== title.id) return;
    currentMeta = { found: false };
    $('#titlePlot').textContent = error.message.includes('Failed to fetch') ? 'The browser could not reach the metadata provider. Check your keys or use a home-server proxy.' : error.message;
    setPoster(null, title.title);
    renderAvailability(null, 'Set up Watchmode to check current availability.');
    $('#imdbScore').textContent = '—';
    $('#rtScore').textContent = '—';
  }
}

function renderAvailability(payload, fallback = '') {
  const node = $('#availabilityList');
  const rows = payload?.sources || [];
  if (!rows.length) {
    node.innerHTML = `<span class="muted small">${escapeHtml(fallback || (payload ? 'No current US sources found.' : 'Availability not checked yet.'))}</span>`;
    return;
  }
  const preferredOrder = { sub: 0, free: 1, rent: 2, buy: 3, tve: 4 };
  rows.sort((a, b) => (preferredOrder[a.type] ?? 5) - (preferredOrder[b.type] ?? 5));
  node.innerHTML = rows.map(source => {
    const label = source.name || 'Streaming service';
    const tag = source.type === 'sub' ? 'SUB' : source.type === 'free' ? 'FREE' : source.type.toUpperCase();
    return source.webUrl
      ? `<a class="availability-source" href="${escapeHtml(source.webUrl)}" target="_blank" rel="noreferrer">${escapeHtml(label)}<span class="source-type">${tag}</span></a>`
      : `<span class="availability-source">${escapeHtml(label)}<span class="source-type">${tag}</span></span>`;
  }).join('');
}

async function loadAvailability(title, imdbID) {
  if (availabilityPending.has(title.id)) return;
  if (availabilityCache.has(title.id)) {
    renderAvailability(availabilityCache.get(title.id));
    return;
  }
  const saved = getCache('availability', title.id);
  if (saved) {
    availabilityCache.set(title.id, saved);
    renderAvailability(saved);
    return;
  }
  availabilityPending.add(title.id);
  try {
    const rows = await watchmodeGet(`title/${encodeURIComponent(imdbID)}/sources/`, { regions: 'US' });
    const sources = (Array.isArray(rows) ? rows : rows.sources || []).map(source => ({
      name: String(source.name || ''),
      type: String(source.type || '').toLowerCase(),
      region: String(source.region || ''),
      webUrl: /^https:\/\//i.test(source.web_url || '') ? source.web_url : null,
      price: String(source.price || ''),
      format: String(source.format || '')
    }));
    const payload = { available: true, sources, checkedAt: new Date().toISOString() };
    setCache('availability', title.id, payload, 8 * 60 * 60 * 1000);
    availabilityPending.delete(title.id);
    if (activeTitleId !== title.id) return;
    availabilityCache.set(title.id, payload);
    renderAvailability(payload);
  } catch (error) {
    availabilityPending.delete(title.id);
    if (activeTitleId !== title.id) return;
    renderAvailability(null, error.message.includes('Failed to fetch') ? 'Browser could not reach Watchmode; check API key/CORS or use a home-server proxy.' : error.message);
  }
}

function renderQuiz() {
  titleList = allTitles();
  updateProgress();
  if (!titleList.length) return;
  currentIndex = Math.max(0, Math.min(currentIndex, titleList.length - 1));
  const title = titleList[currentIndex];
  const hasPending = titleList.some(item => !isTitleComplete(item));
  if (!hasPending) {
    $('#titleCard').classList.add('hidden');
    $('#completeState').classList.remove('hidden');
    return;
  }
  $('#titleCard').classList.remove('hidden');
  $('#completeState').classList.add('hidden');
  $('#titleName').textContent = title.title;
  $('#titleYear').textContent = title.year || 'YEAR N/A';
  $('#titleTypePill').textContent = title.kind === 'movie' ? 'FILM' : 'TV SERIES';
  $('#titlePosition').textContent = `${currentIndex + 1} / ${titleList.length}`;
  $('#currentStatus').textContent = isTitleComplete(title) ? 'Both responses saved' : 'Your progress syncs automatically';
  $('#posterRibbon').classList.toggle('hidden', !(title.discoveredAt));
  if (title.discoveredAt) $('#posterRibbon').textContent = 'NEW TO YOUR LIST';
  renderPeopleScores(title);
  loadMetadata(title);
}

function renderHouseholdList() {
  const list = allTitles();
  const query = $('#listSearch').value.trim().toLowerCase();
  const scope = $('#listScope').value;
  const items = list.filter(title => {
    if (query && !title.title.toLowerCase().includes(query)) return false;
    const you = responseFor(title.id, 'you');
    const ji = responseFor(title.id, 'ji');
    if (scope === 'rated') return you?.status === 'rated' || ji?.status === 'rated';
    if (scope === 'not_seen') return you?.status === 'not_seen' || ji?.status === 'not_seen';
    return Boolean(you || ji);
  });
  const container = $('#householdList');
  if (!items.length) {
    container.innerHTML = '<p class="muted">No matching responses yet.</p>';
    return;
  }
  container.innerHTML = items.map(title => {
    const you = titleResponseStatus(title, 'you');
    const ji = titleResponseStatus(title, 'ji');
    return `<div class="list-row"><div><strong>${escapeHtml(title.title)}</strong><small>${escapeHtml(title.kind === 'movie' ? 'FILM' : 'TV SERIES')} · ${escapeHtml(title.year || 'Year unknown')}</small></div><span class="row-status">${escapeHtml(you.text)} / ${escapeHtml(ji.text)}</span><span class="list-score ${you.html === '—' || you.html === 'Not seen' ? 'muted' : ''}">${escapeHtml(personName('you'))}: ${escapeHtml(you.html)}</span><span class="list-score ${ji.html === '—' || ji.html === 'Not seen' ? 'muted' : ''}">${escapeHtml(personName('ji'))}: ${escapeHtml(ji.html)}</span></div>`;
  }).join('');
}

function csvEscape(value) {
  const text = String(value ?? '');
  return `"${text.replaceAll('"', '""')}"`;
}

function exportCsv() {
  const header = ['title', 'year', 'media', 'genres', `${personName('you')}_status`, `${personName('you')}_score`, `${personName('ji')}_status`, `${personName('ji')}_score`];
  const rows = [header];
  for (const title of allTitles()) {
    const you = responseFor(title.id, 'you');
    const ji = responseFor(title.id, 'ji');
    rows.push([
      title.title,
      title.year || '',
      title.kind === 'movie' ? 'movie' : 'series',
      (title.genres || []).join('|'),
      you?.status || '',
      you?.status === 'rated' ? you.score : '',
      ji?.status || '',
      ji?.status === 'rated' ? ji.score : ''
    ]);
  }
  const csv = '\uFEFF' + rows.map(row => row.map(csvEscape).join(',')).join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'two-takes-scores.csv';
  anchor.click();
  URL.revokeObjectURL(url);
  toast('CSV downloaded.');
}

function findPreferredSources(sources) {
  const used = new Set();
  const results = [];
  for (const preferred of preferredServices) {
    const found = sources.find(source => source.id && preferred.test.test(source.name) && !used.has(source.id));
    if (found) {
      used.add(found.id);
      results.push({ ...found, preferred: preferred.key, checked: true });
    }
  }
  return results;
}

async function loadReferenceData() {
  setMessage($('#discoverMessage'), 'Loading current service and genre filters…', false);
  try {
    const [sourcesResponse, genresResponse] = await Promise.all([
      watchmodeGet('sources/', { regions: 'US' }),
      watchmodeGet('genres/')
    ]);
    const sources = Array.isArray(sourcesResponse) ? sourcesResponse : sourcesResponse.sources || [];
    const genres = Array.isArray(genresResponse) ? genresResponse : genresResponse.genres || [];
    referenceData = {
      sources: sources.map(source => ({ id: Number(source.id ?? source.source_id), name: String(source.name || ''), type: String(source.type || '') })),
      genres: genres.map(genre => ({ id: Number(genre.id ?? genre.genre_id), name: String(genre.name || '') }))
    };
    const eligibleSources = findPreferredSources(referenceData.sources);
    selectedProviderIds = new Set(eligibleSources.filter(source => source.checked).map(source => source.id));
    $('#serviceChecks').innerHTML = eligibleSources.length ? eligibleSources.map(source => `<label class="service-check"><input type="checkbox" value="${source.id}" checked data-provider /> ${escapeHtml(source.name)}</label>`).join('') : '<span class="muted">No matching service sources returned by Watchmode.</span>';
    $('#serviceChecks').querySelectorAll('[data-provider]').forEach(input => input.addEventListener('change', () => {
      selectedProviderIds = new Set([...$('#serviceChecks').querySelectorAll('[data-provider]:checked')].map(item => Number(item.value)));
    }));
    const genres = [...referenceData.genres].filter(item => item.id && item.name).sort((a, b) => a.name.localeCompare(b.name));
    $('#genreSelect').innerHTML = '<option value="">Any genre</option>' + genres.map(genre => `<option value="${genre.id}">${escapeHtml(genre.name)}</option>`).join('');
    setMessage($('#discoverMessage'), '', false);
  } catch (error) {
    setMessage($('#discoverMessage'), error.message || 'Could not load service and genre filters.');
    $('#serviceChecks').innerHTML = '<span class="muted">Enter a Watchmode API key in Settings.</span>';
  }
}

function alreadyResponded(title) {
  return Boolean(responseFor(title.id, 'you') || responseFor(title.id, 'ji'));
}

async function discover() {
  if (!selectedProviderIds.size) {
    setMessage($('#discoverMessage'), 'Select at least one of your services first.');
    return;
  }
  $('#discoverBtn').disabled = true;
  $('#discoverBtn').textContent = 'Searching…';
  setMessage($('#discoverMessage'), 'Checking Watchmode’s current catalog…', false);
  $('#discoveryResults').innerHTML = '';
  try {
    const params = {
      regions: 'US',
      source_ids: [...selectedProviderIds].join(','),
      source_types: $('#includeFreeBox').checked ? 'sub,free' : 'sub',
      types: 'movie,tv_series',
      sort_by: $('#sortSelect').value,
      page: 1,
      limit: 50
    };
    if ($('#genreSelect').value) params.genres = $('#genreSelect').value;
    if ($('#recentOnlyBox').checked) {
      const start = new Date();
      start.setFullYear(start.getFullYear() - 1);
      params.release_date_start = start.toISOString().slice(0, 10).replaceAll('-', '');
      params.release_date_end = new Date().toISOString().slice(0, 10).replaceAll('-', '');
    }
    const result = await watchmodeGet('list-titles/', params);
    const rawItems = Array.isArray(result) ? result : result.titles || result.results || [];
    discoveryItems = rawItems.map(item => {
      const title = String(item.title || item.name || '');
      const year = Number(item.year) || null;
      const kind = /movie/i.test(item.type || item.title_type || '') ? 'movie' : 'series';
      return {
        id: stableId(kind, title, year), title, year, kind,
        genres: Array.isArray(item.genres) ? item.genres : [],
        imdbID: /^tt\d+$/.test(item.imdb_id || '') ? item.imdb_id : null,
        watchmodeID: Number(item.id ?? item.title_id) || null
      };
    }).filter(item => item.title && item.id.length < 180);
    const localIds = new Set(allTitles().map(item => item.id));
    const freshItems = discoveryItems.filter(item => !localIds.has(item.id) && !alreadyResponded(item));
    discoveryItems = freshItems;
    $('#discoveryHeading').textContent = `${freshItems.length} titles to consider`;
    setMessage($('#discoverMessage'), `${Number(result.total_results || freshItems.length)} catalog matches · showing ${freshItems.length} that are not already in your list. Availability checked ${new Date().toLocaleDateString()}.`, false);
    renderDiscoveryResults();
  } catch (error) {
    setMessage($('#discoverMessage'), error.message || 'Discovery failed. Check Watchmode setup and try again.');
  } finally {
    $('#discoverBtn').disabled = false;
    $('#discoverBtn').innerHTML = 'Search catalogs <span>⌕</span>';
  }
}

function renderDiscoveryResults(aiPicks = []) {
  const picks = new Map(aiPicks.map(item => [item.id, item]));
  const container = $('#discoveryResults');
  if (!discoveryItems.length) {
    container.innerHTML = '<p class="muted">No new matches in this result page. Try another genre or sort order.</p>';
    return;
  }
  const serviceNames = [...selectedProviderIds].map(id => referenceData.sources.find(source => source.id === id)?.name).filter(Boolean).join(' · ');
  container.innerHTML = discoveryItems.map(item => {
    const pick = picks.get(item.id);
    const genres = item.genres?.length ? item.genres.join(' · ') : ($('#genreSelect').selectedOptions[0]?.textContent || 'Catalog pick');
    const watchWith = pick?.watchWith === 'you' ? `${personName('you')} solo` : pick?.watchWith === 'ji' ? `${personName('ji')} solo` : 'Together';
    return `<article class="discovery-card"><div class="discovery-card-head"><div><h3>${escapeHtml(item.title)}</h3><span class="meta">${escapeHtml(item.kind === 'movie' ? 'FILM' : 'TV')} · ${escapeHtml(item.year || 'Year unknown')}</span></div>${pick ? `<span class="score-mini">✦ ${escapeHtml(watchWith.toUpperCase())}</span>` : ''}</div><p class="card-genres">${escapeHtml(genres)}</p><p class="card-sources">Filtered for ${escapeHtml(serviceNames || 'your services')}${pick ? `<br /><br /><em>${escapeHtml(pick.reason)}</em>` : ''}</p><div class="card-action"><button class="secondary-button" data-add-title="${escapeHtml(item.id)}">Add to quiz <span>→</span></button></div></article>`;
  }).join('');
  container.querySelectorAll('[data-add-title]').forEach(button => button.addEventListener('click', () => addTitleToQuiz(button.dataset.addTitle)));
}

async function addTitleToQuiz(id) {
  const item = discoveryItems.find(title => title.id === id);
  if (!item) return;
  const title = { id: item.id, title: item.title, year: item.year || null, kind: item.kind, genres: item.genres || [], imdbID: item.imdbID || null, watchmodeID: item.watchmodeID || null };
  try {
    await setDoc(doc(extraCollection(), item.id), title);
    extraTitles = [...extraTitles.filter(existing => existing.id !== item.id), title];
    const index = allTitles().findIndex(existing => existing.id === item.id);
    await persistIndex(Math.max(0, index));
    setPage('quiz');
    toast(`${item.title} added to your shared quiz.`);
    discoveryItems = discoveryItems.filter(existing => existing.id !== item.id);
    renderDiscoveryResults();
  } catch (error) {
    toast(error.message || 'Could not add title.');
  }
}

async function getAiPicks() {
  if (!discoveryItems.length) {
    setMessage($('#discoverMessage'), 'Search the catalogs first, then ask for AI picks.');
    return;
  }
  $('#aiPicksBtn').disabled = true;
  $('#aiPicksBtn').textContent = 'Thinking…';
  setMessage($('#discoverMessage'), 'The model is comparing these available titles with both score histories…', false);
  try {
    const scores = { you: [], ji: [] };
    for (const row of answers.values()) {
      if (row.status === 'rated' && Number.isInteger(row.score) && scores[row.person]) {
        scores[row.person].push({ title: row.title, score: row.score });
      }
    }
    for (const person of Object.keys(scores)) {
      scores[person].sort((a, b) => b.score - a.score);
      scores[person] = scores[person].slice(0, 35);
    }
    const genre = $('#genreSelect').selectedOptions[0]?.textContent || 'any genre';
    const prompt = [
      `Recommend up to 8 options for ${personName('you')} and ${personName('ji')} from the candidates below.`,
      'Use both people’s ratings. Favor strong writing, layered dialogue, historical/war dramas, institutional stories, moral pressure and dry humor for the first person; the second also likes true crime and otherworldly stories.',
      'For each pick return JSON with id, watchWith (together, you, or ji), and one concise reason. Only choose candidate IDs; do not invent titles.',
      `Requested genre: ${genre}. Household ratings: ${JSON.stringify(scores)}. Candidates: ${JSON.stringify(discoveryItems)}`
    ].join('\n');
    const settings = getApiSettings();
    if (!settings.llmKey) {
      await navigator.clipboard.writeText(prompt);
      setMessage($('#discoverMessage'), 'I copied a prompt containing your score summary and current candidates. Paste it into any model; no LLM API key or server is needed.', false);
      return;
    }
    const baseUrl = (settings.llmUrl || 'https://api.openai.com/v1').replace(/\/$/, '');
    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${settings.llmKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: settings.llmModel || 'gpt-4o-mini', temperature: 0.4, messages: [{ role: 'user', content: prompt }] })
    });
    if (!response.ok) throw new Error(`LLM endpoint returned ${response.status}.`);
    const body = await response.json();
    const content = body.choices?.[0]?.message?.content || '';
    const match = content.match(/\[[\s\S]*\]/);
    if (!match) throw new Error('The model did not return the requested JSON list.');
    const parsed = JSON.parse(match[0]);
    const candidateMap = new Map(discoveryItems.map(item => [item.id, item]));
    const picks = parsed.filter(item => candidateMap.has(item.id)).slice(0, 8).map(item => ({
      ...candidateMap.get(item.id),
      watchWith: ['together', 'you', 'ji'].includes(item.watchWith) ? item.watchWith : 'together',
      reason: String(item.reason || '').slice(0, 260)
    }));
    if (!picks.length) {
      setMessage($('#discoverMessage'), 'No new AI picks from this page. Search another genre or a different set of services.', false);
      return;
    }
    setMessage($('#discoverMessage'), `The picks below use your ratings and the selected service filters.`, false);
    renderDiscoveryResults(picks);
  } catch (error) {
    setMessage($('#discoverMessage'), error.message || 'AI recommendations failed. Check the model key and endpoint.');
  } finally {
    $('#aiPicksBtn').disabled = false;
    $('#aiPicksBtn').textContent = '✦ Get AI picks';
  }
}

function exportScores() { exportCsv(); }

function stopHouseholdListeners() {
  ratingUnsubscribe?.();
  extraUnsubscribe?.();
  stateUnsubscribe?.();
  ratingUnsubscribe = extraUnsubscribe = stateUnsubscribe = null;
  firstRatingsSnapshot = false;
}

async function startHousehold(uid) {
  stopHouseholdListeners();
  const profileSnap = await getDoc(doc(firestore, 'users', uid));
  if (!profileSnap.exists() || !profileSnap.data().householdId) {
    householdId = null;
    household = null;
    setView('household');
    return;
  }
  householdId = profileSnap.data().householdId;
  const householdSnap = await getDoc(doc(firestore, 'households', householdId));
  if (!householdSnap.exists()) {
    householdId = null;
    setView('household');
    setMessage($('#setupMessage'), 'That household could not be found. Create a new room or join with a fresh invite.');
    return;
  }
  household = householdSnap.data();
  $('#householdLabel').textContent = `${personName('you')} + ${personName('ji')}`;
  $('#inviteBtn').classList.toggle('hidden', household.memberUids?.length >= 2);
  setView('app');
  setPage(activePage);
  ratingUnsubscribe = onSnapshot(ratingCollection(), snapshot => {
    answers = new Map(snapshot.docs.map(item => [item.id, item.data()]));
    if (!firstRatingsSnapshot) {
      firstRatingsSnapshot = true;
      const list = allTitles();
      if (list.length && isTitleComplete(list[currentIndex])) {
        const next = getNextPending(currentIndex, 1);
        if (next >= 0 && next !== currentIndex) {
          currentIndex = next;
          updateDoc(stateDocument(), { index: currentIndex, updatedAt: serverTimestamp() }).catch(() => {});
        }
      }
    }
    renderQuiz();
    if (activePage === 'list') renderHouseholdList();
  }, error => toast(error.message || 'Could not sync ratings.'));
  extraUnsubscribe = onSnapshot(extraCollection(), snapshot => {
    extraTitles = snapshot.docs.map(item => ({ ...item.data(), id: item.id }));
    renderQuiz();
    if (activePage === 'list') renderHouseholdList();
  });
  stateUnsubscribe = onSnapshot(stateDocument(), snapshot => {
    const index = Number(snapshot.data()?.index);
    if (Number.isInteger(index) && index >= 0 && index !== currentIndex) {
      currentIndex = Math.min(index, Math.max(0, allTitles().length - 1));
      renderQuiz();
    }
  });
  if (!metadataCache.size) loadReferenceData();
  renderQuiz();
}

async function createInvite() {
  try {
    if (!householdId) throw new Error('Create or join a room first.');
    if (household?.memberUids?.length >= 2) throw new Error('This room already has both people.');
    const code = makeInviteCode();
    const inviteHash = await hashInviteCode(code);
    const householdRef = doc(firestore, 'households', householdId);
    const inviteRef = doc(firestore, 'invite_codes', inviteHash);
    const batch = writeBatch(firestore);
    batch.update(householdRef, { inviteHash });
    batch.set(inviteRef, {
      householdId,
      createdBy: currentUser.uid,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
    });
    if (household?.inviteHash && household.inviteHash !== inviteHash) {
      batch.delete(doc(firestore, 'invite_codes', household.inviteHash));
    }
    await batch.commit();
    household = { ...household, inviteHash };
    $('#inviteCode').textContent = code;
    $('#inviteDialog').showModal();
  } catch (error) {
    toast(error.message || 'Could not create an invite.');
  }
}

async function createHousehold() {
  if (!currentUser) throw new Error('Sign in before creating a room.');
  const profileRef = doc(firestore, 'users', currentUser.uid);
  const existingProfile = await getDoc(profileRef);
  if (existingProfile.exists()) throw new Error('This account already belongs to a room. Sign in with another account to create a new one.');

  const code = makeInviteCode();
  const inviteHash = await hashInviteCode(code);
  const householdRef = doc(collection(firestore, 'households'));
  const inviteRef = doc(firestore, 'invite_codes', inviteHash);
  const batch = writeBatch(firestore);
  batch.set(householdRef, {
    ownerUid: currentUser.uid,
    memberUids: [currentUser.uid],
    people: [
      { key: 'you', name: $('#youNameInput').value.trim() || 'You' },
      { key: 'ji', name: $('#jiNameInput').value.trim() || 'Ji' }
    ],
    inviteHash,
    createdAt: serverTimestamp()
  });
  batch.set(profileRef, { householdId: householdRef.id, createdAt: serverTimestamp() });
  batch.set(inviteRef, {
    householdId: householdRef.id,
    createdBy: currentUser.uid,
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
  });
  await batch.commit();

  householdId = householdRef.id;
  await setDoc(doc(firestore, 'households', householdId, 'state', 'app'), { index: 0, updatedAt: serverTimestamp() });
  const starter = [
    ['Mare of Easttown', 2021, 8, 8], ['The Night Of', 2016, 8, 8],
    ['Peaky Blinders', 2013, 9, 9], ['Severance', 2022, 7, 9],
    ['The Vietnam War', 2017, 8, null], ['The Civil War', 1990, 9, null],
    ['Twin Peaks', 1990, 9, 9], ['Yellowjackets', 2021, 7, 8],
    ['M*A*S*H', 1972, 7, null], ['Game of Thrones', 2011, 9, 9],
    ['The White Lotus', 2021, 10, 10], ["The Queen's Gambit", 2020, 9, 9],
    ['Boardwalk Empire', 2010, 8, null], ['Broadchurch', 2013, 8, 8],
    ['Narcos', 2015, 9, 8]
  ];
  const seedRows = [];
  for (const [title, year, youScore, jiScore] of starter) {
    const titleId = stableId('series', title, year);
    for (const [person, score] of [['you', youScore], ['ji', jiScore]]) {
      if (!Number.isInteger(score)) continue;
      seedRows.push([doc(ratingCollection(), `${titleId}_${person}`), {
        titleId, title, person, status: 'rated', score, updatedAt: serverTimestamp()
      }]);
    }
  }
  for (let offset = 0; offset < seedRows.length; offset += 15) {
    const seedBatch = writeBatch(firestore);
    seedRows.slice(offset, offset + 15).forEach(([ref, data]) => seedBatch.set(ref, data));
    await seedBatch.commit();
  }
  household = {
    ownerUid: currentUser.uid,
    memberUids: [currentUser.uid],
    people: [
      { key: 'you', name: $('#youNameInput').value.trim() || 'You' },
      { key: 'ji', name: $('#jiNameInput').value.trim() || 'Ji' }
    ],
    inviteHash
  };
  return code;
}

async function joinHousehold(code) {
  const normalizedCode = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (normalizedCode.length !== 16) throw new Error('Enter the 16-character invite code.');
  const inviteHash = await hashInviteCode(normalizedCode);
  const inviteRef = doc(firestore, 'invite_codes', inviteHash);
  const profileRef = doc(firestore, 'users', currentUser.uid);
  await runTransaction(firestore, async transaction => {
    const profileSnapshot = await transaction.get(profileRef);
    if (profileSnapshot.exists()) throw new Error('This account already belongs to a room.');
    const inviteSnapshot = await transaction.get(inviteRef);
    if (!inviteSnapshot.exists()) throw new Error('That invite is invalid, expired, or already used.');
    const invitation = inviteSnapshot.data();
    if (!invitation.expiresAt || invitation.expiresAt.toDate() <= new Date()) throw new Error('That invite has expired. Ask for a new one.');
    const householdRef = doc(firestore, 'households', invitation.householdId);
    const householdSnapshot = await transaction.get(householdRef);
    if (!householdSnapshot.exists()) throw new Error('The shared room no longer exists.');
    const room = householdSnapshot.data();
    if (room.inviteHash !== inviteHash || room.memberUids?.length !== 1) throw new Error('That invite is invalid, expired, or already used.');
    transaction.update(householdRef, { memberUids: [...room.memberUids, currentUser.uid], inviteHash: null });
    transaction.set(profileRef, { householdId: invitation.householdId, createdAt: serverTimestamp() });
    transaction.delete(inviteRef);
  });
}

function wireEvents() {
  $('#loginTab').addEventListener('click', () => setAuthMode('login'));
  $('#signupTab').addEventListener('click', () => setAuthMode('signup'));
  $('#authForm').addEventListener('submit', async event => {
    event.preventDefault();
    setMessage($('#authMessage'), '');
    const email = $('#emailInput').value.trim();
    const password = $('#passwordInput').value;
    try {
      if (authMode === 'signup') await createUserWithEmailAndPassword(auth, email, password);
      else await signInWithEmailAndPassword(auth, email, password);
    } catch (error) {
      setMessage($('#authMessage'), error.message.replace('Firebase: ', ''));
    }
  });
  $('#createHouseholdForm').addEventListener('submit', async event => {
    event.preventDefault();
    setMessage($('#setupMessage'), 'Creating your shared room…', false);
    try {
      const code = await createHousehold();
      await startHousehold(currentUser.uid);
      $('#inviteCode').textContent = code;
      $('#inviteDialog').showModal();
      setMessage($('#setupMessage'), '', false);
    } catch (error) {
      setMessage($('#setupMessage'), error.message || 'Could not create the household.');
    }
  });
  $('#joinHouseholdForm').addEventListener('submit', async event => {
    event.preventDefault();
    setMessage($('#setupMessage'), 'Joining the shared room…', false);
    try {
      await joinHousehold($('#inviteInput').value);
      await startHousehold(currentUser.uid);
      setMessage($('#setupMessage'), '', false);
    } catch (error) {
      setMessage($('#setupMessage'), error.message || 'Could not join. Check the invite code.');
    }
  });
  $('#signOutBtn').addEventListener('click', () => signOut(auth));
  $('#nextBtn').addEventListener('click', () => navigateNext(1));
  $('#prevBtn').addEventListener('click', () => navigateNext(-1));
  $('#completeDiscoverBtn').addEventListener('click', () => setPage('discover'));
  $('#exportBtn').addEventListener('click', exportScores);
  $('#inviteBtn').addEventListener('click', createInvite);
  $('#settingsBtn').addEventListener('click', openApiSettings);
  $('#refreshAvailabilityBtn').addEventListener('click', () => {
    const title = allTitles()[currentIndex];
    const imdbID = currentMeta?.imdbID || allTitles()[currentIndex]?.imdbID;
    if (imdbID) {
      availabilityCache.delete(title.id);
      loadAvailability(title, imdbID);
    } else if (title) loadMetadata(title);
  });
  $$('.nav-item').forEach(button => button.addEventListener('click', () => setPage(button.dataset.page)));
  $('#discoverBtn').addEventListener('click', discover);
  $('#aiPicksBtn').addEventListener('click', getAiPicks);
  $('#listSearch').addEventListener('input', renderHouseholdList);
  $('#listScope').addEventListener('change', renderHouseholdList);
  $('#aboutLink').addEventListener('click', event => { event.preventDefault(); $('#aboutDialog').showModal(); });
  $('#apiSettingsForm').addEventListener('submit', event => {
    event.preventDefault();
    const previous = getApiSettings();
    saveApiSettings({
      tmdbToken: $('#tmdbTokenInput').value.trim() || previous.tmdbToken || '',
      omdbKey: $('#omdbKeyInput').value.trim() || previous.omdbKey || '',
      watchmodeKey: $('#watchmodeKeyInput').value.trim() || previous.watchmodeKey || '',
      llmUrl: $('#llmUrlInput').value.trim(),
      llmModel: $('#llmModelInput').value.trim(),
      llmKey: $('#llmKeyInput').value.trim()
    });
    $('#apiSettingsMessage').textContent = 'Saved in this browser. Refresh the title or reopen Discover to use the new keys.';
    if (activeTitleId) {
      const currentTitle = allTitles().find(title => title.id === activeTitleId);
      metadataCache.delete(activeTitleId);
      currentMeta = null;
      localStorage.removeItem('two-takes-cache-metadata');
      if (currentTitle) loadMetadata(currentTitle);
    }
    if (activePage === 'discover') loadReferenceData();
  });
  $('#clearApiSettingsBtn').addEventListener('click', () => {
    localStorage.removeItem(API_SETTINGS_KEY);
    localStorage.removeItem('two-takes-cache-metadata');
    localStorage.removeItem('two-takes-cache-availability');
    ['tmdbTokenInput', 'omdbKeyInput', 'watchmodeKeyInput', 'llmUrlInput', 'llmModelInput', 'llmKeyInput'].forEach(id => { $(`#${id}`).value = ''; });
    $('#apiSettingsMessage').textContent = 'Keys and cached metadata removed from this browser.';
    metadataCache.clear();
    availabilityCache.clear();
  });
  $('#copyInviteBtn').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText($('#inviteCode').textContent); toast('Invite code copied.'); }
    catch { toast('Select and copy the invite code.'); }
  });
  $$('.close-modal').forEach(button => button.addEventListener('click', () => button.closest('dialog').close()));
}

function openApiSettings() {
  const settings = getApiSettings();
  $('#tmdbTokenInput').value = settings.tmdbToken || '';
  $('#omdbKeyInput').value = settings.omdbKey || '';
  $('#watchmodeKeyInput').value = settings.watchmodeKey || '';
  $('#llmUrlInput').value = settings.llmUrl || '';
  $('#llmModelInput').value = settings.llmModel || '';
  $('#llmKeyInput').value = settings.llmKey || '';
  $('#apiSettingsMessage').textContent = '';
  $('#apiSettingsDialog').showModal();
}

function setAuthMode(mode) {
  authMode = mode;
  $('#loginTab').classList.toggle('active', mode === 'login');
  $('#signupTab').classList.toggle('active', mode === 'signup');
  $('#authSubmit').innerHTML = mode === 'login' ? 'Sign in <span>↗</span>' : 'Create account <span>↗</span>';
  $('#passwordInput').autocomplete = mode === 'login' ? 'current-password' : 'new-password';
  setMessage($('#authMessage'), '');
}

async function boot() {
  wireEvents();
  try {
    const { firebaseConfig } = await import(new URL('./firebase-config.js', import.meta.url).href);
    app = initializeApp(firebaseConfig);
    auth = getAuth(app);
    firestore = getFirestore(app);
    onAuthStateChanged(auth, async user => {
      currentUser = user;
      displayUser(user);
      if (!user) {
        stopHouseholdListeners();
        householdId = null;
        household = null;
        setView('auth');
      } else {
        try { await startHousehold(user.uid); }
        catch (error) {
          setView('household');
          setMessage($('#setupMessage'), error.message || 'Could not load your shared room.');
        }
      }
    });
  } catch (error) {
    setView('auth');
    setMessage($('#authMessage'), 'Firebase is not configured yet. Copy firebase-config.example.js to firebase-config.js and add your project settings.');
    $('#authSubmit').disabled = true;
    console.error(error);
  }
}

boot();
