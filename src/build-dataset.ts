/**
 * Fetch every source, normalise it and write data/<source>.geojson plus data/manifest.json.
 *
 * Safety rule: if a source fails, or its record count drops more than 5% against the
 * committed file, that source's files are left untouched and the process exits non-zero.
 * Files are only rewritten when the data actually changed.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

import { parseCatSct } from './adapters/esCatSct.js';
import { parseDgtDatex2 } from './adapters/esDgtDatex2.js';
import { parseMadCity } from './adapters/esMadCity.js';
import { parseMadRedLight } from './adapters/esMadRedLight.js';
import { parseDonostia, parseMalagaRedLight, parseSalamancaFixed, parseSalamancaSections } from './adapters/esCityGeoJson.js';
import { parseFrInterieur } from './adapters/frInterieur.js';
import { downloadSource } from './fetch.js';
import { toFeatureCollection, type RadarFeatureCollection } from './geojson.js';
import { checkRecordCount } from './safety.js';
import { ES_CAT_SCT, ES_DGT, ES_MAD_CITY, ES_DONOSTIA, ES_MAD_RED_LIGHT, ES_MALAGA_RED_LIGHT, ES_SALAMANCA_FIXED, ES_SALAMANCA_SECTIONS, FR_INTERIEUR, type SourceInfo } from './sources.js';
import type { AdapterResult, RejectedRecord } from './types.js';

const DATA_DIR = new URL('../data/', import.meta.url);
const MANIFEST = new URL('manifest.json', DATA_DIR);

interface ManifestEntry {
  id: string;
  country: string;
  publisher: string;
  dataset: string;
  sourceUrl: string;
  licence: string;
  licenceUrl: string;
  attribution: string;
  file: string;
  /** Share-alike licence (CC BY-SA, GFDL): the file keeps its own licence note. */
  shareAlike?: boolean;
  licenceFile?: string;
  notes: string | null;
  /** When the data in `file` was fetched (only updated when the data changed). */
  fetchedAt: string;
  publicationTime: string | null;
  recordCount: number;
  countsByType: Record<string, number>;
  rejected: RejectedRecord[];
  /** Valid records deliberately left out (e.g. overseas territories). */
  excluded: RejectedRecord[];
  /** The file actually downloaded, when sourceUrl is a catalogue API. */
  resolvedUrl?: string;
}

interface Manifest {
  generatedBy: string;
  disclaimer: string;
  sources: ManifestEntry[];
}

const ADAPTERS: Array<{ source: SourceInfo; parse: (body: string) => AdapterResult }> = [
  { source: ES_DGT, parse: parseDgtDatex2 },
  { source: ES_CAT_SCT, parse: parseCatSct },
  { source: ES_MAD_CITY, parse: parseMadCity },
  { source: ES_MAD_RED_LIGHT, parse: parseMadRedLight },
  // Share-alike sources: each writes its own file, with its licence note (see sources.ts).
  { source: ES_MALAGA_RED_LIGHT, parse: parseMalagaRedLight },
  { source: ES_DONOSTIA, parse: parseDonostia },
  { source: ES_SALAMANCA_FIXED, parse: parseSalamancaFixed },
  { source: ES_SALAMANCA_SECTIONS, parse: parseSalamancaSections },
  // ES_PAMPLONA (parsePamplona) is paused: sig.pamplona.es does not answer requests from
  // cloud hosts (GitHub Actions, Railway), so every scheduled run would fail.
  { source: FR_INTERIEUR, parse: parseFrInterieur },
];

async function readJson<T>(url: URL): Promise<T | undefined> {
  try {
    return JSON.parse(await readFile(url, 'utf8')) as T;
  } catch {
    return undefined;
  }
}


const json = (v: unknown) => `${JSON.stringify(v, null, 2)}\n`;

async function main(): Promise<number> {
  const previousManifest = await readJson<Manifest>(MANIFEST);
  const entries = new Map(previousManifest?.sources.map((s) => [s.id, s]) ?? []);
  let failures = 0;
  let changed = false;

  for (const { source, parse } of ADAPTERS) {
    const fileUrl = new URL(source.output, DATA_DIR);
    try {
      const download = await downloadSource(source.url);
      const result = parse(download.body);
      if (!result.publicationTime && download.publicationTime) result.publicationTime = download.publicationTime;
      const excluded = result.excluded ?? [];
      const collection = toFeatureCollection(result.radars);
      const previous = await readJson<RadarFeatureCollection>(fileUrl);

      const verdict = checkRecordCount(previous?.features.length, collection.features.length);
      if (!verdict.ok) throw new Error(verdict.reason);

      const countsByType: Record<string, number> = {};
      for (const r of result.radars) countsByType[r.type] = (countsByType[r.type] ?? 0) + 1;
      const old = entries.get(source.id);
      const dataChanged =
        json(previous) !== json(collection) ||
        old?.publicationTime !== (result.publicationTime ?? null) ||
        json(old?.rejected) !== json(result.rejected) ||
        json(old?.excluded ?? []) !== json(excluded);

      console.log(
        `${source.id}: ${collection.features.length} records ${JSON.stringify(countsByType)}, ` +
          `${result.rejected.length} rejected, published ${result.publicationTime ?? 'n/a'}` +
          (dataChanged ? '' : ' (unchanged)'),
      );
      for (const r of result.rejected) console.log(`  rejected ${r.sourceRecordId}: ${r.reason}`);
      if (excluded.length > 0) console.log(`  excluded ${excluded.length}: ${[...new Set(excluded.map((e) => e.reason))].join('; ')}`);
      if (dataChanged || !old) await writeFile(fileUrl, json(collection));
      const entry: ManifestEntry = {
        id: source.id,
        country: source.country,
        publisher: source.publisher,
        dataset: source.dataset,
        sourceUrl: source.url,
        licence: source.licence,
        licenceUrl: source.licenceUrl,
        attribution: source.attribution,
        file: `data/${source.output}`,
        ...(source.shareAlike ? { shareAlike: true, licenceFile: `data/${source.licenceFile}` } : {}),
        notes: source.notes ?? null,
        // fetchedAt only moves when the data changed, so unchanged runs commit nothing.
        fetchedAt: dataChanged || !old ? new Date().toISOString() : old.fetchedAt,
        publicationTime: result.publicationTime ?? null,
        recordCount: collection.features.length,
        countsByType,
        rejected: result.rejected,
        excluded,
        ...(download.resolvedUrl !== source.url ? { resolvedUrl: download.resolvedUrl } : {}),
      };
      if (json(entry) !== json(old)) {
        entries.set(source.id, entry);
        changed = true;
      }
    } catch (err) {
      failures++;
      console.error(`${source.id}: FAILED, keeping the last valid data. ${(err as Error).message}`);
    }
  }

  if (changed) {
    const manifest: Manifest = {
      generatedBy: 'https://github.com/jvendrell1/speed-camera-open-data',
      disclaimer:
        'Unofficial redistribution of official open data. May be outdated or incomplete. Not legal advice. Always obey posted speed limits.',
      sources: [...entries.values()].sort((a, b) => a.id.localeCompare(b.id)),
    };
    await writeFile(MANIFEST, json(manifest));
  }
  return failures === 0 ? 0 : 1;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  process.exitCode = await main();
}
