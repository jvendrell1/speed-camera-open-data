/** Metadata for every source this dataset publishes. Only openly licensed sources belong here. */
export interface SourceInfo {
  id: string;
  country: 'ES' | 'FR';
  publisher: string;
  dataset: string;
  url: string;
  licence: string;
  licenceUrl: string;
  attribution: string;
  /** File under data/ written for this source. */
  output: string;
}

export const ES_DGT: SourceInfo = {
  id: 'es_dgt_datex2',
  country: 'ES',
  publisher: 'Dirección General de Tráfico (DGT), Spain',
  dataset: 'Radares fijos DGT (DATEX II PredefinedLocationsPublication), National Access Point',
  url: 'https://nap.dgt.es/datex2/dgt/PredefinedLocationsPublication/radares/content.xml',
  licence: 'CC BY 4.0',
  licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
  attribution: 'Contains data from Dirección General de Tráfico (DGT), CC BY',
  output: 'es-dgt.geojson',
};

export const SOURCES: readonly SourceInfo[] = [ES_DGT];
