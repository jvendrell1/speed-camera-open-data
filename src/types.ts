/** ISO 3166-1 alpha-2 codes of the countries covered by this dataset. */
export type CountryCode = 'ES' | 'FR';

/**
 * - `fixed`: a fixed point where a speed camera can operate (in Spain, a roadside
 *   cabin: not every cabin holds a camera at all times).
 * - `section`: average-speed enforcement between a start and an end point.
 * - `red_light`: red-light camera.
 * - `level_crossing`: camera at a railway level crossing.
 */
export type RadarType = 'fixed' | 'section' | 'red_light' | 'level_crossing';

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
  /**
   * Point where enforcement happens. For a section: the section end, or the start when the
   * publisher gives no end coordinate (then `sectionLengthM` gives the length).
   */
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
  /** The publisher's device type code, e.g. "ETF" (France). */
  deviceType?: string;
  /** Date the device entered service (ISO 8601 date), when published. */
  inServiceSince?: string;
  /**
   * The publisher's own field values for this record, unchanged, for sources whose
   * licence asks that the content not be altered. Normalised fields are derived from these.
   */
  original?: Record<string, string>;
  /** Set when a published value was corrected (what and why); `original` keeps the published values. */
  correction?: string;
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
  /** Valid records deliberately left out of scope (e.g. overseas territories), with a reason. */
  excluded?: RejectedRecord[];
  /**
   * Signs the publisher changed the file's layout (schema drift), such as a described field
   * that is no longer in the data. The records are still read; a person should look.
   */
  warnings?: string[];
}
