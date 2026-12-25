/** Network helpers shared by the dataset builder and library users. */

export const USER_AGENT = 'speed-camera-open-data (+https://github.com/jvendrell1/speed-camera-open-data)';

/** UTF-8 when the bytes are valid UTF-8, otherwise Windows-1252 (a Latin-1 superset). */
export function decodeBody(bytes: ArrayBuffer | Uint8Array): string {
  const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(view);
  } catch {
    return new TextDecoder('windows-1252').decode(view);
  }
}

export async function fetchBytes(url: string): Promise<{ body: string; status: number; lastModified?: string }> {
  const res = await fetch(url, { headers: { 'user-agent': USER_AGENT }, signal: AbortSignal.timeout(120_000) });
  if (!res.ok) throw new Error(`HTTP ${res.status} ${res.statusText} for ${url}`);
  const out: { body: string; status: number; lastModified?: string } = {
    body: decodeBody(await res.arrayBuffer()),
    status: res.status,
  };
  const lm = res.headers.get('last-modified');
  if (lm) out.lastModified = lm;
  return out;
}

interface DataGouvResource {
  url: string;
  format?: string;
  title?: string;
  last_modified?: string;
}

/**
 * Newest CSV resource of a data.gouv.fr dataset (by last_modified), from the dataset API.
 * Used where each release is published as a new file name.
 */
export async function latestDataGouvCsv(datasetApiUrl: string): Promise<{ url: string; lastModified: string | null }> {
  const { body } = await fetchBytes(datasetApiUrl);
  const resources = (JSON.parse(body) as { resources?: DataGouvResource[] }).resources ?? [];
  const csvs = resources
    .filter((r) => (r.format ?? '').toLowerCase() === 'csv' || r.url.toLowerCase().endsWith('.csv'))
    .sort((a, b) => (b.last_modified ?? '').localeCompare(a.last_modified ?? ''));
  const newest = csvs[0];
  if (!newest) throw new Error(`no CSV resource in ${datasetApiUrl}`);
  return { url: newest.url, lastModified: newest.last_modified ?? null };
}

/** Download a source's raw body; data.gouv.fr datasets resolve to their newest CSV first. */
export async function downloadSource(
  url: string,
): Promise<{ body: string; status: number; resolvedUrl: string; publicationTime?: string; lastModified?: string }> {
  if (url.startsWith('https://www.data.gouv.fr/api/1/datasets/')) {
    const latest = await latestDataGouvCsv(url);
    const res = await fetchBytes(latest.url);
    const out: { body: string; status: number; resolvedUrl: string; publicationTime?: string } = {
      body: res.body,
      status: res.status,
      resolvedUrl: latest.url,
    };
    if (latest.lastModified) out.publicationTime = latest.lastModified;
    return out;
  }
  const res = await fetchBytes(url);
  return { body: res.body, status: res.status, resolvedUrl: url, ...(res.lastModified ? { lastModified: res.lastModified } : {}) };
}
