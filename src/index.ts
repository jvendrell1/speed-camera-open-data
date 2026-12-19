/**
 * Library entry point: normalise official speed camera feeds into a common model.
 * The CLI that builds the published dataset lives in build-dataset.ts.
 */
export type { AdapterResult, CountryCode, Direction, LatLon, Radar, RadarType, RejectedRecord } from './types.js';
export { parseDgtDatex2 } from './adapters/esDgtDatex2.js';
export { toFeatureCollection, type RadarFeature, type RadarFeatureCollection } from './geojson.js';
export { checkRecordCount, MAX_DROP, type SafetyVerdict } from './safety.js';
export { ES_DGT, SOURCES, type SourceInfo } from './sources.js';
export { haversineM } from './geo.js';
