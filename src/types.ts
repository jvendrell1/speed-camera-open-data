/** ISO 3166-1 alpha-2 codes of the countries covered by this dataset. */
export type CountryCode = 'ES' | 'FR';

/**
 * - `fixed`: a fixed point where a speed camera can operate (in Spain, a roadside
 *   cabin: not every cabin holds a camera at all times).
 * - `section`: average-speed enforcement between a start and an end point.
 */
export type RadarType = 'fixed' | 'section';

export type Direction = 'positive' | 'negative' | 'both' | 'unknown';

export interface LatLon {
  lat: number;
  lon: number;
}

/** A speed camera as normalised from one official source. */
export interface Radar {
  country: CountryCode;
  type: RadarType;
  sourceId: string;
  /** Identifier used by the publisher for this record. */
  sourceRecordId: string;
  /** Point where enforcement happens. For a section: the section end. */
  point: LatLon;
  sectionStart?: LatLon;
  sectionEnd?: LatLon;
  sectionLengthM?: number;
  direction?: Direction;
  /** Destination the direction of travel points to, as named by the publisher. */
  directionName?: string;
  road?: string;
  /** Kilometre point on the road (for a section: at its start). */
  km?: number;
  province?: string;
  /** Road category as given by the publisher, e.g. "AUTOPISTA / AUTOVÍA". */
  roadCategory?: string;
  /** Posted speed limit enforced at this point, in km/h, when the publisher gives it. */
  speedLimitKmh?: number;
  /** Lane(s) covered, as published (e.g. "Fijo carril 3"). */
  lane?: string;
  /** Human-readable location as published. */
  locationName?: string;
  /**
   * The publisher's own field values for this record, unchanged, for sources whose
   * licence asks that the content not be altered. Normalised fields are derived from these.
   */
  original?: Record<string, string>;
}

export interface RejectedRecord {
  sourceRecordId: string;
  reason: string;
}

export interface AdapterResult {
  sourceId: string;
  /** Publication time declared by the source, if any. */
  publicationTime?: string;
  radars: Radar[];
  /** Records that could not be normalised. Never dropped silently. */
  rejected: RejectedRecord[];
}
