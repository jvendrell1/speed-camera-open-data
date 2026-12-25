/**
 * Library entry point: normalise official speed camera feeds into a common model.
 * The CLI that builds the published dataset lives in build-dataset.ts.
 */
export type { AdapterResult, CountryCode, Direction, LatLon, Radar, RadarType, RejectedRecord } from './types.js';
export { parseDgtDatex2 } from './adapters/esDgtDatex2.js';
export { parseCatSct } from './adapters/esCatSct.js';
export {
  FEEDS,
  feedById,
  parseDonostia,
  parseFrInterieur,
  parseMadCity,
  parseMadRedLight,
  parseMalagaRedLight,
  parsePamplona,
  parseSalamancaFixed,
  parseSalamancaSections,
  parseWith,
  type Feed,
} from './feeds/registry.js';
export { parseFeed, type FeedSpec, type Field, type TypeRule } from './feeds/generic.js';
export { decodeBody, downloadSource, latestDataGouvCsv, USER_AGENT } from './fetch.js';
export { parseCsv, csvRecords } from './csv.js';
export { utmToLatLon } from './utm.js';
export { toFeatureCollection, type RadarFeature, type RadarFeatureCollection } from './geojson.js';
export { checkRecordCount, MAX_DROP, type SafetyVerdict } from './safety.js';
export { ES_BCN_CITY, ES_LLEIDA_CITY, ES_CAT_SCT, ES_DGT, ES_MAD_CITY, ES_DONOSTIA, ES_MAD_RED_LIGHT, ES_MALAGA_RED_LIGHT, ES_PAMPLONA, ES_SALAMANCA_FIXED, ES_SALAMANCA_SECTIONS, FR_INTERIEUR, SOURCES, type SourceInfo } from './sources.js';
export { haversineM } from './geo.js';
