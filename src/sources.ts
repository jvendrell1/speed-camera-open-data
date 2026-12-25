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
  /** Caveats users of the data should know. */
  notes?: string;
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

export const ES_CAT_SCT: SourceInfo = {
  id: 'es_cat_sct',
  country: 'ES',
  publisher: "Servei Català de Trànsit, Departament d'Interior i Seguretat Pública, Generalitat de Catalunya",
  dataset: 'Radars fixos de Catalunya (re3y-fftf, Dades obertes de Catalunya)',
  url: 'https://transit.gencat.cat/web/.content/documents/seguretat_viaria/radars.txt',
  licence: "Llicència oberta d'ús d'informació - Catalunya",
  licenceUrl: 'https://web.gencat.cat/ca/generalitat/dades-indicadors/dades-obertes/llicencies',
  attribution: "Generalitat de Catalunya. Departament d'Interior i Seguretat Pública. Servei Català de Trànsit",
  output: 'es-cat-sct.geojson',
  notes:
    'The file states no update date, record ids, directions or device types; publicationTime is therefore null and ids are derived from road, PK and coordinates. ' +
    'Original values are kept unchanged in `original`. Records whose published coordinates are not valid UTM 31N are listed as rejected, not corrected. ' +
    'A PK range (e.g. "539,2-545,1") may indicate an average-speed section; such records are published as fixed points with the range kept in `original`.',
};

export const ES_MAD_CITY: SourceInfo = {
  id: 'es_mad_city',
  country: 'ES',
  publisher: 'Ayuntamiento de Madrid',
  dataset: 'Radares fijos y móviles (300049-0-radares-fijos-moviles, datos.madrid.es)',
  url: 'https://datos.madrid.es/dataset/300049-0-radares-fijos-moviles/resource/300049-1-radares-fijos-moviles-csv/download/300049-1-radares-fijos-moviles-csv.csv',
  licence: 'CC BY 4.0',
  licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
  attribution: 'Contains data from Ayuntamiento de Madrid (datos.madrid.es), CC BY 4.0',
  output: 'es-mad-city.geojson',
  notes:
    'One record per camera (per lane where lanes are listed). Sections give the exit camera, with the start point when published. ' +
    'Directions are free text ("Sentido") and kept as direction_name. The publisher states no update frequency.',
};

export const ES_MAD_RED_LIGHT: SourceInfo = {
  id: 'es_mad_red_light',
  country: 'ES',
  publisher: 'Ayuntamiento de Madrid',
  dataset: 'Semáforos con control foto-rojo (205193-0-semaforos-foto-rojo, datos.madrid.es)',
  url: 'https://datos.madrid.es/dataset/205193-0-semaforos-foto-rojo/resource/205193-1-semaforos-foto-rojo-csv/download/205193-1-semaforos-foto-rojo-csv.csv',
  licence: 'CC BY 4.0',
  licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
  attribution: 'Contains data from Ayuntamiento de Madrid (datos.madrid.es), CC BY 4.0',
  output: 'es-mad-red-light.geojson',
  notes: 'Red-light cameras: one record per controlled junction approach, active ones only. No direction is published. Updated yearly.',
};

export const ES_PAMPLONA: SourceInfo = {
  id: 'es_pamplona_city',
  country: 'ES',
  publisher: 'Ayuntamiento de Pamplona',
  dataset: 'Control de tráfico: cinemómetros (SEGU_Pto_Cinemometro, via datosabiertos.navarra.es)',
  url: 'https://sig.pamplona.es/ogc/wfs?service=WFS&version=2.0.0&request=GetFeature&typeNames=SEGU_Pto_Cinemometro&outputFormat=application/json&srsName=EPSG:4326',
  licence: 'CC BY 4.0',
  licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
  attribution: 'Contains data from Ayuntamiento de Pamplona, CC BY 4.0',
  output: 'es-pamplona-city.geojson',
  notes: 'Fixed speed camera housings; the city may rotate cameras between them. No direction or limit is published.',
};

export const FR_INTERIEUR: SourceInfo = {
  id: 'fr_interieur_fixed',
  country: 'FR',
  publisher: "Ministère de l'Intérieur, France",
  dataset: 'Liste des radars fixes en France (data.gouv.fr)',
  // Dataset API: the CSV resource changes name with each release, so the newest one is looked up here.
  url: 'https://www.data.gouv.fr/api/1/datasets/6712583387af110196942793/',
  licence: 'Licence Ouverte / Open Licence 2.0',
  licenceUrl: 'https://www.etalab.gouv.fr/licence-ouverte-open-licence/',
  attribution: "Ministère de l'Intérieur, Liste des radars fixes en France (data.gouv.fr), Licence Ouverte 2.0",
  output: 'fr-radars.geojson',
  notes:
    'Metropolitan France and Corsica only: records in overseas territories are counted in `excluded` and left out. ' +
    'publicationTime is the last-modified date of the CSV resource on data.gouv.fr. ' +
    'Device codes (ETF, ETD, ETT, ETU, ETVM, ETFR, ETPN) are kept in device_type. ETVM (average speed) gives a single point, not start and end. ' +
    'French law restricts how a driving aid may signal camera positions to drivers.',
};

export const SOURCES: readonly SourceInfo[] = [ES_DGT, ES_CAT_SCT, ES_MAD_CITY, ES_MAD_RED_LIGHT, ES_PAMPLONA, FR_INTERIEUR];
