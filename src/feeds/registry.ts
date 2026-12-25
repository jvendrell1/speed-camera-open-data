/**
 * The registry of every official feed: who publishes it, where it is, what it covers, its
 * licence, how often it is refreshed, and how to read it. Adding a city that publishes a CSV
 * or GeoJSON layer is one entry here (a `SourceInfo` in sources.ts and a `FeedSpec`), with no
 * new adapter code. DGT DATEX II and the Catalan fixed-width file have adapters of their own.
 */
import { parseCatSct } from '../adapters/esCatSct.js';
import { parseDgtDatex2 } from '../adapters/esDgtDatex2.js';
import {
  ES_BCN_CITY,
  ES_CAT_SCT,
  ES_DGT,
  ES_DONOSTIA,
  ES_LLEIDA_CITY,
  ES_MAD_CITY,
  ES_MAD_RED_LIGHT,
  ES_MALAGA_RED_LIGHT,
  ES_PAMPLONA,
  ES_SALAMANCA_FIXED,
  ES_SALAMANCA_SECTIONS,
  FR_INTERIEUR,
  type SourceInfo,
} from '../sources.js';
import type { AdapterResult, RadarType } from '../types.js';
import { parseFeed, type FeedSpec } from './generic.js';

export interface Feed {
  source: SourceInfo;
  /** Area covered, for people and for the discovery job (which places already have a feed). */
  area: { country: 'ES' | 'FR'; region?: string; city?: string };
  /** Kinds of camera the feed lists. */
  covers: RadarType[];
  /** Format as published. */
  format: 'DATEX II XML' | 'fixed-width text' | 'CSV' | 'GeoJSON';
  /**
   * `scheduled`: read on every refresh. `paused`: kept for manual runs only, with the reason
   * (for example a server that does not answer cloud hosts).
   */
  refresh: { status: 'scheduled' } | { status: 'paused'; reason: string };
  /** A described layout read by the generic reader, or an adapter of its own. */
  read: { spec: FeedSpec } | { adapter: (body: string) => AdapterResult };
}

const MADRID_BOX: [number, number, number, number] = [40.3, 40.65, -3.9, -3.5];
const SALAMANCA_BOX: [number, number, number, number] = [40.9, 41.02, -5.75, -5.58];

export const FEEDS: readonly Feed[] = [
  {
    source: ES_DGT,
    area: { country: 'ES', region: 'national roads' },
    covers: ['fixed', 'section'],
    format: 'DATEX II XML',
    refresh: { status: 'scheduled' },
    read: { adapter: parseDgtDatex2 },
  },
  {
    source: ES_CAT_SCT,
    area: { country: 'ES', region: 'Catalunya' },
    covers: ['fixed', 'section'],
    format: 'fixed-width text',
    refresh: { status: 'scheduled' },
    read: { adapter: parseCatSct },
  },
  {
    source: ES_MAD_CITY,
    area: { country: 'ES', region: 'Comunidad de Madrid', city: 'Madrid' },
    covers: ['fixed', 'section'],
    format: 'CSV',
    refresh: { status: 'scheduled' },
    read: {
      spec: {
        format: 'csv',
        delimiter: ';',
        country: 'ES',
        province: 'MADRID',
        id: ['Nº RADAR'],
        position: { lat: 'Latitud', lon: 'Longitud' },
        missingPosition: 'missing coordinates',
        area: { box: MADRID_BOX, reason: 'coordinates outside Madrid', outside: 'reject' },
        type: {
          field: 'Tipo',
          rules: [
            { equals: 'fijo', type: 'fixed' },
            { includes: 'tramo', type: 'section' },
          ],
          unknown: 'unknown type: {value}',
        },
        road: 'Carretara o vial',
        location: ['Ubicacion'],
        directionName: { field: 'Sentido' },
        lane: 'Carril',
        limit: 'Velocidad límite',
        kmPlus: 'PK',
        sectionStart: { lat: 'Latitud inicio tramo', lon: 'Longitud inicio tramo', whenTypeIs: 'section' },
        original: 'raw',
      },
    },
  },
  {
    source: ES_MAD_RED_LIGHT,
    area: { country: 'ES', region: 'Comunidad de Madrid', city: 'Madrid' },
    covers: ['red_light'],
    format: 'CSV',
    refresh: { status: 'scheduled' },
    read: {
      spec: {
        format: 'csv',
        delimiter: ';',
        country: 'ES',
        province: 'MADRID',
        id: ['id'],
        keepIf: { field: 'activo', equals: '1', reason: 'not active' },
        position: { lat: 'latitud', lon: 'longitud' },
        missingPosition: 'missing coordinates',
        area: { box: MADRID_BOX, reason: 'coordinates outside Madrid', outside: 'reject' },
        type: { fixed: 'red_light' },
        location: ['nombre'],
        inServiceSince: { field: 'fecha_denuncia', format: 'YYYY/MM/DD' },
        original: 'raw',
        listExcluded: true,
      },
    },
  },
  {
    source: ES_PAMPLONA,
    area: { country: 'ES', region: 'Navarra', city: 'Pamplona' },
    covers: ['fixed'],
    format: 'GeoJSON',
    refresh: { status: 'paused', reason: 'sig.pamplona.es does not answer cloud hosts (GitHub Actions, Railway)' },
    read: {
      spec: {
        format: 'geojson',
        country: 'ES',
        province: 'NAVARRA',
        id: ['ID_N', 'ID', '$id'],
        position: { geometry: 'point' },
        missingPosition: 'missing coordinates',
        area: { box: [42.7, 42.9, -1.8, -1.5], reason: 'coordinates outside Pamplona', outside: 'reject' },
        type: { fixed: 'fixed' },
        location: ['UBICACION'],
        original: 'text',
      },
    },
  },
  {
    source: ES_MALAGA_RED_LIGHT,
    area: { country: 'ES', region: 'Andalucía', city: 'Málaga' },
    covers: ['red_light'],
    format: 'GeoJSON',
    refresh: { status: 'scheduled' },
    read: {
      spec: {
        format: 'geojson',
        country: 'ES',
        province: 'MÁLAGA',
        id: ['ID', '$id'],
        position: { geometry: 'multipoint' },
        missingPosition: 'missing coordinates',
        area: { box: [36.6, 36.85, -4.65, -4.25], reason: 'coordinates outside the city', outside: 'reject' },
        type: { fixed: 'red_light' },
        location: ['NOMBRE', 'DIRECCION'],
        directionName: { field: 'DESCRIPCION', pattern: '(sentido|direcci[oó]n)\\s+(.+)$' },
        original: 'text',
      },
    },
  },
  {
    source: ES_DONOSTIA,
    area: { country: 'ES', region: 'Euskadi', city: 'Donostia / San Sebastián' },
    covers: ['fixed'],
    format: 'GeoJSON',
    refresh: { status: 'scheduled' },
    read: {
      spec: {
        format: 'geojson',
        country: 'ES',
        province: 'GIPUZKOA',
        id: ['FID', '$id'],
        position: { geometry: 'multipoint' },
        missingPosition: 'missing coordinates',
        area: { box: [43.25, 43.35, -2.1, -1.88], reason: 'coordinates outside the city', outside: 'reject' },
        type: { fixed: 'fixed' },
        location: ['IzenKalea'],
        limit: 'Abiadura',
        original: 'text',
      },
    },
  },
  {
    source: ES_SALAMANCA_FIXED,
    area: { country: 'ES', region: 'Castilla y León', city: 'Salamanca' },
    covers: ['fixed'],
    format: 'GeoJSON',
    refresh: { status: 'scheduled' },
    read: {
      spec: {
        format: 'geojson',
        country: 'ES',
        province: 'SALAMANCA',
        id: ['fid', '$id'],
        // "Latitud"/"Longitud" hold UTM metres: the geometry is used.
        position: { geometry: 'multipoint' },
        missingPosition: 'missing coordinates',
        area: { box: SALAMANCA_BOX, reason: 'coordinates outside the city', outside: 'reject' },
        type: { fixed: 'fixed' },
        location: ['Ubicación'],
        limit: 'vmax',
        original: 'text',
      },
    },
  },
  {
    source: ES_SALAMANCA_SECTIONS,
    area: { country: 'ES', region: 'Castilla y León', city: 'Salamanca' },
    covers: ['section'],
    format: 'GeoJSON',
    refresh: { status: 'scheduled' },
    read: {
      spec: {
        format: 'geojson',
        country: 'ES',
        province: 'SALAMANCA',
        id: ['fid', '$id'],
        position: { geometry: 'line' },
        missingPosition: 'missing line geometry',
        duplicateLine: 'same line as another record',
        area: { box: SALAMANCA_BOX, reason: 'coordinates outside the city', outside: 'reject' },
        type: { fixed: 'section' },
        limit: 'VMAX',
        original: 'text',
        listExcluded: true,
      },
    },
  },
  {
    source: ES_BCN_CITY,
    area: { country: 'ES', region: 'Catalunya', city: 'Barcelona' },
    covers: ['red_light', 'fixed'],
    format: 'CSV',
    refresh: { status: 'scheduled' },
    read: {
      spec: {
        format: 'csv',
        country: 'ES',
        province: 'BARCELONA',
        id: ['ID_Semafor'],
        type: {
          field: 'Codi_Semafor',
          rules: [
            { equals: 'camfotocontrol', type: 'red_light' },
            { equals: 'radarcabina', type: 'fixed' },
            { equals: 'radarciutat30', type: 'fixed' },
          ],
          unknown: 'unknown element: {value}',
        },
        onlyTypes: true,
        position: { lat: 'Latitud', lon: 'Longitud' },
        missingPosition: 'missing coordinates',
        area: { box: [41.31, 41.47, 2.05, 2.24], reason: 'coordinates outside Barcelona', outside: 'reject' },
        location: ['Nom_Barri'],
        inServiceSince: { field: 'Data_Alta', format: 'YYYY/MM/DD' },
        mergeWithin: 40,
        original: 'raw',
      },
    },
  },
  {
    source: ES_LLEIDA_CITY,
    area: { country: 'ES', region: 'Catalunya', city: 'Lleida' },
    covers: ['red_light', 'fixed'],
    format: 'GeoJSON',
    refresh: { status: 'scheduled' },
    read: {
      spec: {
        format: 'geojson',
        country: 'ES',
        province: 'LLEIDA',
        id: ['OBJECTID', '$id'],
        type: {
          field: 'NOM',
          rules: [
            { equals: 'semàfor foto-vermell', type: 'red_light' },
            { equals: 'radar control velocitat', type: 'fixed' },
          ],
          unknown: 'unknown element: {value}',
        },
        onlyTypes: true,
        keepIf: { field: 'ESTAT', equals: 'ACTIU', reason: 'not active' },
        position: { geometry: 'point' },
        missingPosition: 'missing coordinates',
        area: { box: [41.55, 41.7, 0.5, 0.75], reason: 'coordinates outside Lleida', outside: 'reject' },
        limit: 'VELOCITAT',
        location: ['UBICACIO'],
        original: 'text',
        listExcluded: true,
      },
    },
  },
  {
    source: FR_INTERIEUR,
    area: { country: 'FR', region: 'metropolitan France' },
    covers: ['fixed', 'section', 'red_light', 'level_crossing'],
    format: 'CSV',
    refresh: { status: 'scheduled' },
    read: {
      spec: {
        format: 'csv',
        delimiter: ';',
        country: 'FR',
        id: [{ match: '^numero' }],
        // Device codes: ETF/ETD/ETT/ETU fixed, ETVM average speed (one point), ETFR red light,
        // ETPN level crossing. Unknown codes are rejected, not guessed.
        type: {
          field: { match: '^type' },
          upperCase: true,
          rules: [
            { equals: 'ETF', type: 'fixed' },
            { equals: 'ETD', type: 'fixed' },
            { equals: 'ETT', type: 'fixed' },
            { equals: 'ETU', type: 'fixed' },
            { equals: 'ETVM', type: 'section' },
            { equals: 'ETFR', type: 'red_light' },
            { equals: 'ETPN', type: 'level_crossing' },
          ],
          unknown: 'unknown device type: {value}',
          missing: 'missing',
        },
        typeFirst: true,
        position: { lat: { match: '^latitude' }, lon: { match: '^longitude' } },
        missingPosition: 'missing or invalid coordinates',
        checkRange: true,
        // Mainland France and Corsica; overseas territories are counted as excluded.
        area: { box: [41.2, 51.3, -5.3, 9.7], reason: 'outside metropolitan France (overseas territory)', outside: 'exclude' },
        deviceType: { match: '^type' },
        limit: { match: '^vma' },
        inServiceSince: { field: { match: '^date' }, format: 'DD/MM/YYYY' },
        original: 'raw',
        listExcluded: true,
      },
    },
  },
];

/** Parse a feed's body, whichever way it is read. */
export function parseWith(feed: Feed, body: string): AdapterResult {
  return 'spec' in feed.read ? parseFeed(feed.source.id, feed.read.spec, body) : feed.read.adapter(body);
}

export function feedById(id: string): Feed {
  const f = FEEDS.find((x) => x.source.id === id);
  if (!f) throw new Error(`unknown feed ${id}`);
  return f;
}

const by = (id: string) => (body: string) => parseWith(feedById(id), body);

// The parse functions the package has always exported, now read through the registry.
export const parseMadCity = by(ES_MAD_CITY.id);
export const parseMadRedLight = by(ES_MAD_RED_LIGHT.id);
export const parsePamplona = by(ES_PAMPLONA.id);
export const parseMalagaRedLight = by(ES_MALAGA_RED_LIGHT.id);
export const parseDonostia = by(ES_DONOSTIA.id);
export const parseSalamancaFixed = by(ES_SALAMANCA_FIXED.id);
export const parseSalamancaSections = by(ES_SALAMANCA_SECTIONS.id);
export const parseFrInterieur = by(FR_INTERIEUR.id);
