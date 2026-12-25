/**
 * Weekly search of official open-data catalogues for datasets that may list traffic-enforcement
 * camera positions (speed cameras, red-light cameras, average-speed sections). Candidates that
 * are not in the registry and not reviewed before are printed (Markdown, or JSON with --json)
 * for a person to check. Nothing is ever ingested from here.
 *
 * Catalogues:
 * - datos.gob.es (SPARQL endpoint): the national catalogue, which also federates regional and
 *   municipal portals (Euskadi, Navarra, many cities).
 * - Generalitat de Catalunya (analisi.transparenciacatalunya.cat, Socrata catalogue API).
 * - Junta de Andalucía (CKAN package_search).
 *
 * Usage: npm run discover [-- --json]
 */
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

import { USER_AGENT } from '../fetch.js';

export interface Candidate {
  catalogue: string;
  id: string;
  title: string;
  url: string;
}

export const KEYWORDS = ['radar', 'radares', 'foto-rojo', 'fotorrojo', 'foto rojo', 'cinemómetro', 'cinemometro', 'control de velocidad', 'velocidad media', 'tramo de control'];
/** Title words that mark a hit as unrelated (weather radar, webcams, statistics of fines). */
const NOISE = /meteorol|precipitaci|webcam|c[aá]maras de tr[aá]fico|estad[ií]stic|multas|sanciones|denuncias|aemet|cine/i;

const get = async (url: string, accept = 'application/json') => {
  const res = await fetch(url, { headers: { 'user-agent': USER_AGENT, accept }, signal: AbortSignal.timeout(60_000) });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.json() as Promise<unknown>;
};

async function datosGobEs(): Promise<Candidate[]> {
  const re = KEYWORDS.map((k) => k.replace(/[-\s]/g, '.?')).join('|');
  const query = `PREFIX dct: <http://purl.org/dc/terms/> PREFIX dcat: <http://www.w3.org/ns/dcat#>
SELECT DISTINCT ?d ?title WHERE { ?d a dcat:Dataset ; dct:title ?title .
  OPTIONAL { ?d dcat:keyword ?kw }
  FILTER(lang(?title) = "es" || lang(?title) = "")
  FILTER(regex(str(?title), "${re}", "i") || regex(str(?kw), "${re}", "i")) } LIMIT 500`;
  const json = (await get(`https://datos.gob.es/virtuoso/sparql?query=${encodeURIComponent(query)}`, 'application/sparql-results+json')) as {
    results: { bindings: Array<{ d: { value: string }; title: { value: string } }> };
  };
  return json.results.bindings.map((b) => ({
    catalogue: 'datos.gob.es',
    id: b.d.value.replace(/^.*\/catalogo\//, ''),
    title: b.title.value.trim(),
    url: b.d.value,
  }));
}

async function catalonia(): Promise<Candidate[]> {
  const out: Candidate[] = [];
  for (const q of ['radar', 'radars', 'fotovermell', 'cinemòmetre']) {
    const json = (await get(`https://analisi.transparenciacatalunya.cat/api/catalog/v1?q=${encodeURIComponent(q)}&limit=50`)) as {
      results: Array<{ resource: { id: string; name: string }; permalink?: string; link?: string }>;
    };
    for (const r of json.results)
      out.push({ catalogue: 'Generalitat de Catalunya', id: r.resource.id, title: r.resource.name, url: r.permalink ?? r.link ?? `https://analisi.transparenciacatalunya.cat/d/${r.resource.id}` });
  }
  return out;
}

async function andalucia(): Promise<Candidate[]> {
  const out: Candidate[] = [];
  for (const q of ['radar', 'foto rojo', 'cinemómetro']) {
    const json = (await get(`https://www.juntadeandalucia.es/datosabiertos/portal/api/3/action/package_search?q=${encodeURIComponent(q)}&rows=50`)) as {
      result: { results: Array<{ name: string; title: string }> };
    };
    for (const r of json.result.results)
      out.push({ catalogue: 'Junta de Andalucía', id: r.name, title: r.title, url: `https://www.juntadeandalucia.es/datosabiertos/portal/dataset/${r.name}` });
  }
  return out;
}

/** All candidates, de-duplicated, without noise; with the catalogues that failed. */
export async function discover(): Promise<{ candidates: Candidate[]; failed: string[] }> {
  const failed: string[] = [];
  const all: Candidate[] = [];
  for (const [name, fn] of [['datos.gob.es', datosGobEs], ['Generalitat de Catalunya', catalonia], ['Junta de Andalucía', andalucia]] as const) {
    try {
      all.push(...(await fn()));
    } catch (err) {
      failed.push(`${name}: ${(err as Error).message.slice(0, 120)}`);
    }
  }
  const seen = new Set<string>();
  const candidates = all.filter((c) => {
    const key = `${c.catalogue}|${c.id}`;
    if (seen.has(key) || NOISE.test(c.title)) return false;
    seen.add(key);
    return true;
  });
  return { candidates, failed };
}

/** Candidates not yet reviewed (data/discovery-reviewed.json lists ids already looked at). */
export function unreviewed(candidates: readonly Candidate[], reviewed: ReadonlyArray<{ catalogue: string; id: string }>): Candidate[] {
  const known = new Set(reviewed.map((r) => `${r.catalogue}|${r.id}`));
  return candidates.filter((c) => !known.has(`${c.catalogue}|${c.id}`));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const reviewed = JSON.parse(await readFile(new URL('../../data/discovery-reviewed.json', import.meta.url), 'utf8')) as {
    reviewed: Array<{ catalogue: string; id: string }>;
  };
  const { candidates, failed } = await discover();
  const fresh = unreviewed(candidates, reviewed.reviewed);
  if (process.argv.includes('--json')) console.log(JSON.stringify({ fresh, failed, total: candidates.length }, null, 2));
  else {
    console.log(`Searched datos.gob.es, Generalitat de Catalunya and Junta de Andalucía for: ${KEYWORDS.join(', ')}.\n`);
    console.log(`${candidates.length} matching datasets, ${fresh.length} not reviewed before.\n`);
    for (const c of fresh) console.log(`- [ ] **${c.title}** (${c.catalogue}, \`${c.id}\`): ${c.url}`);
    if (failed.length) console.log(`\nCatalogues that could not be searched:\n${failed.map((f) => `- ${f}`).join('\n')}`);
    console.log(
      '\nFor each: check it lists camera positions with coordinates and an open licence. If so, add a registry entry (src/feeds/registry.ts); either way, add its id to data/discovery-reviewed.json. Nothing is ingested automatically.',
    );
  }
}
