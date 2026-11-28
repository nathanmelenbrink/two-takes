const CSV_COLUMNS = [
  'id', 'title', 'year', 'kind', 'genres', 'imdbID', 'watchmodeID',
  'you_status', 'you_score', 'ji_status', 'ji_score'
];

export function parseCsv(text) {
  const source = String(text || '').replace(/^\uFEFF/, '');
  const records = [];
  let row = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < source.length; i++) {
    const char = source[i];
    if (quoted) {
      if (char === '"' && source[i + 1] === '"') { field += '"'; i++; }
      else if (char === '"') quoted = false;
      else field += char;
    } else if (char === '"' && field === '') quoted = true;
    else if (char === ',') { row.push(field); field = ''; }
    else if (char === '\n' || char === '\r') {
      if (char === '\r' && source[i + 1] === '\n') i++;
      row.push(field); field = '';
      if (row.some(value => value !== '')) records.push(row);
      row = [];
    } else field += char;
  }
  row.push(field);
  if (row.some(value => value !== '')) records.push(row);
  if (!records.length) return [];
  const headers = records.shift().map(value => value.trim());
  return records.map(values => Object.fromEntries(headers.map((header, index) => [header, values[index] ?? ''])));
}

const escapeCsv = value => `"${String(value ?? '').replaceAll('"', '""')}"`;

export function stringifyCsv(rows) {
  return [CSV_COLUMNS, ...rows.map(row => CSV_COLUMNS.map(key => row[key] ?? ''))]
    .map(values => values.map(escapeCsv).join(','))
    .join('\r\n') + '\r\n';
}

export function csvRowToTitle(row) {
  return {
    id: row.id,
    title: row.title,
    year: row.year ? Number(row.year) || null : null,
    kind: row.kind === 'movie' ? 'movie' : 'series',
    genres: String(row.genres || '').split('|').filter(Boolean),
    imdbID: row.imdbID || null,
    watchmodeID: row.watchmodeID ? Number(row.watchmodeID) || null : null
  };
}

export function titleToCsvRow(title) {
  return {
    id: title.id,
    title: title.title,
    year: title.year || '',
    kind: title.kind === 'movie' ? 'movie' : 'series',
    genres: (title.genres || []).join('|'),
    imdbID: title.imdbID || '',
    watchmodeID: title.watchmodeID || '',
    you_status: '', you_score: '', ji_status: '', ji_score: ''
  };
}

function encodeBase64Utf8(text) {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
  }
  return btoa(binary);
}

function decodeBase64Utf8(base64) {
  const binary = atob(String(base64 || '').replace(/\s/g, ''));
  const bytes = Uint8Array.from(binary, character => character.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

export class GitHubCsvStore {
  constructor({ owner, repo, branch = 'main', path = 'public/ratings.csv', token }) {
    Object.assign(this, { owner, repo, branch, path, token });
  }

  get apiUrl() {
    return `https://api.github.com/repos/${encodeURIComponent(this.owner)}/${encodeURIComponent(this.repo)}/contents/${this.path.split('/').map(encodeURIComponent).join('/')}`;
  }

  headers() {
    return {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${this.token}`,
      'X-GitHub-Api-Version': '2026-03-10',
      'Content-Type': 'application/json'
    };
  }

  async read() {
    const response = await fetch(`${this.apiUrl}?ref=${encodeURIComponent(this.branch)}`, { headers: this.headers() });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(this.errorMessage(response.status, body));
    if (body.type !== 'file' || !body.content) throw new Error('The ratings path is not a readable file. Check the repository path.');
    return { sha: body.sha, rows: parseCsv(decodeBase64Utf8(body.content)) };
  }

  errorMessage(status, body) {
    if (status === 401) return 'GitHub rejected this token. Check that it is active and copied correctly.';
    if (status === 403) return 'GitHub denied access. The token needs Contents: Read and write for this repository.';
    if (status === 404) return `GitHub could not find ${this.owner}/${this.repo}/${this.path} on branch ${this.branch}. Check the repo, branch, and file path.`;
    if (status === 409 || status === 422) return 'GitHub found a simultaneous file update. Retrying with the latest CSV…';
    return body.message ? `GitHub returned ${status}: ${body.message}` : `GitHub returned ${status}.`;
  }

  async update(transform, commitMessage) {
    for (let attempt = 0; attempt < 6; attempt++) {
      const latest = await this.read();
      const rows = transform(latest.rows.map(row => ({ ...row })));
      const response = await fetch(this.apiUrl, {
        method: 'PUT',
        headers: this.headers(),
        body: JSON.stringify({
          message: commitMessage,
          content: encodeBase64Utf8(stringifyCsv(rows)),
          sha: latest.sha,
          branch: this.branch
        })
      });
      if (response.ok) return rows;
      const body = await response.json().catch(() => ({}));
      if ((response.status === 409 || response.status === 422) && attempt < 5) {
        await new Promise(resolve => setTimeout(resolve, 180 * (attempt + 1)));
        continue;
      }
      throw new Error(this.errorMessage(response.status, body));
    }
    throw new Error('Could not save after several simultaneous edits. Try once more.');
  }

  saveRating(title, person, status, score) {
    return this.update(rows => {
      const row = rows.find(item => item.id === title.id) || titleToCsvRow(title);
      if (!rows.some(item => item.id === title.id)) rows.push(row);
      Object.assign(row, {
        title: title.title,
        year: title.year || '',
        kind: title.kind === 'movie' ? 'movie' : 'series',
        genres: (title.genres || []).join('|'),
        imdbID: title.imdbID || row.imdbID || '',
        watchmodeID: title.watchmodeID || row.watchmodeID || '',
        [`${person}_status`]: status,
        [`${person}_score`]: status === 'rated' ? score : ''
      });
      return rows;
    }, `Update ${person} rating for ${title.title}`);
  }

  addTitle(title) {
    return this.update(rows => {
      const existing = rows.find(item => item.id === title.id);
      if (existing) Object.assign(existing, {
        title: title.title,
        year: title.year || '',
        kind: title.kind === 'movie' ? 'movie' : 'series',
        genres: (title.genres || []).join('|'),
        imdbID: title.imdbID || existing.imdbID || '',
        watchmodeID: title.watchmodeID || existing.watchmodeID || ''
      });
      else rows.push(titleToCsvRow(title));
      return rows;
    }, `Add ${title.title} to Two Takes`);
  }
}

