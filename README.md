# Speed camera open data (Spain, France)

Official, openly licensed data on **speed camera locations**, normalised to GeoJSON and refreshed automatically every 6 hours from government sources.

| File | Contents |
| --- | --- |
| [`data/es-dgt.geojson`](data/es-dgt.geojson) | Spain, national road network (DGT): fixed cameras and average-speed sections |
| [`data/es-cat-sct.geojson`](data/es-cat-sct.geojson) | Spain, Catalonia (Servei Català de Trànsit): fixed cameras and average-speed sections |
| [`data/es-mad-city.geojson`](data/es-mad-city.geojson) | Spain, city of Madrid (Ayuntamiento de Madrid): fixed cameras and average-speed sections |
| [`data/es-mad-red-light.geojson`](data/es-mad-red-light.geojson) | Spain, city of Madrid (Ayuntamiento de Madrid): red-light cameras |
| [`data/es-malaga-red-light.geojson`](data/es-malaga-red-light.geojson) | Spain, city of Málaga: red-light cameras (**CC BY-SA 4.0**, see [licence note](data/LICENSE-es-malaga-red-light.md)) |
| [`data/es-donostia-city.geojson`](data/es-donostia-city.geojson) | Spain, city of Donostia / San Sebastián: fixed cameras with limits (**CC BY-SA 3.0**, see [licence note](data/LICENSE-es-donostia-city.md)) |
| [`data/es-salamanca-fixed.geojson`](data/es-salamanca-fixed.geojson), [`data/es-salamanca-sections.geojson`](data/es-salamanca-sections.geojson) | Spain, city of Salamanca: fixed cameras and average-speed sections, with limits (**GNU FDL**, see [licence note](data/LICENSE-es-salamanca.md)) |
| [`data/es-bcn-city.geojson`](data/es-bcn-city.geojson) | Spain, city of Barcelona: red-light cameras and speed radars from the traffic-light inventory (one site per group of hardware within 40 m) |
| [`data/es-lleida-city.geojson`](data/es-lleida-city.geojson) | Spain, city of Lleida: red-light cameras and speed radars |
| [`data/es-bcn-fine-locations.geojson`](data/es-bcn-fine-locations.geojson) | Spain, Barcelona: where camera-issued speed and red-light fines were recorded (last four quarters); evidence that a camera works nearby, not camera positions |
| [`data/fr-radars.geojson`](data/fr-radars.geojson) | Metropolitan France (Ministère de l'Intérieur): speed, average-speed, red-light and level-crossing cameras |
| [`data/es-directions.geojson`](data/es-directions.geojson) | Spain: direction of travel enforced by fixed cameras, where derivable from OpenStreetMap (**ODbL**, © OpenStreetMap contributors, see [licence note](data/LICENSE-es-directions.md)) |
| [`data/es-snap.geojson`](data/es-snap.geojson) | Spain: the nearest drivable road to each camera and section end, the distance from the published position to it, and whether it is one carriageway of a divided road, from OpenStreetMap (**ODbL**, © OpenStreetMap contributors, see [licence note](data/LICENSE-es-directions.md)) |
| [`data/registry.json`](data/registry.json) | Every feed this repository reads (publisher, area, coverage, format, licence, refresh status), from [`src/feeds/registry.ts`](src/feeds/registry.ts) |
| [`data/manifest.json`](data/manifest.json) | Per source: publisher, source URL, licence, attribution, fetch time, publication time, record counts and rejected records |

## Sources

| Country | Publisher | Dataset | Licence | Update frequency | Status |
| --- | --- | --- | --- | --- | --- |
| Spain | Dirección General de Tráfico (DGT) | [Radares fijos DGT, DATEX II](https://nap.dgt.es/datex2/dgt/PredefinedLocationsPublication/radares/content.xml) via the [National Access Point](https://nap.dgt.es/) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | Declared hourly; checked every 6 h | ✅ Published |
| Spain (Catalonia) | Servei Català de Trànsit, Generalitat de Catalunya | [Radars fixos de Catalunya](https://analisi.transparenciacatalunya.cat/d/re3y-fftf) ([file](https://transit.gencat.cat/web/.content/documents/seguretat_viaria/radars.txt)) | [Llicència oberta d'ús d'informació - Catalunya](https://web.gencat.cat/ca/generalitat/dades-indicadors/dades-obertes/llicencies) | Declared daily; no date in the file | ✅ Published |
| Spain (Madrid city) | Ayuntamiento de Madrid | [Radares fijos y móviles](https://datos.madrid.es/dataset/300049-0-radares-fijos-moviles) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | Not stated | ✅ Published |
| Spain (Madrid city) | Ayuntamiento de Madrid | [Semáforos con control foto-rojo](https://datos.madrid.es/dataset/205193-0-semaforos-foto-rojo) (red-light cameras) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | Yearly | ✅ Published |
| Spain (Pamplona city) | Ayuntamiento de Pamplona | [Control de tráfico: cinemómetros](https://datosabiertos.navarra.es/dataset/spapamplona_segu_pto_cinemometro) (read from the city's [WFS](https://sig.pamplona.es/ogc/wfs)) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | Not stated | ⏸ Paused: the city's server does not answer cloud hosts; the adapter is kept |
| Spain (Málaga city) | Ayuntamiento de Málaga | [Foto-rojo](https://datosabiertos.malaga.eu/dataset/foto-rojo) (red-light cameras) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) (the portal also lists CC BY 4.0; the stricter applies) | Not stated | ✅ Published |
| Spain (Donostia / San Sebastián) | Ayuntamiento de Donostia | Map service «Radarra» ([datos.gob.es](https://datos.gob.es/es/catalogo/l01200697-servicio-de-mapas-web-de-transporte-de-donostia1)) | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) | Not stated | ✅ Published |
| Spain (Salamanca city) | Ayuntamiento de Salamanca | [Radares fijos](https://opendata.aytosalamanca.es/datosabiertos/catalogo/dataset/radares-fijos) (fixed cameras and sections, from the city's WFS) | GNU Free Documentation License | Not stated | ✅ Published |
| Spain (Barcelona city) | Ajuntament de Barcelona | [Inventari de semàfors](https://opendata-ajuntament.barcelona.cat/data/ca/dataset/infraestructures-inventari-semafors) (camera elements) and [denúncies i sancions de trànsit](https://opendata-ajuntament.barcelona.cat/data/ca/dataset/denuncies_sancions_transit_bcn_detall) (evidence) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | Weekly (inventory), quarterly (fines) | ✅ Published |
| Spain (Lleida city) | Ajuntament de Lleida | [Mapa dels semàfors vermells i radars](https://dadesobertes.seu-e.cat/dataset/mapa-dels-semafors-vermells-i-radars-de-lleida) | [CC0](https://creativecommons.org/publicdomain/zero/1.0/) | Not stated | ✅ Published |
| France (metropolitan) | Ministère de l'Intérieur | [Liste des radars fixes en France](https://www.data.gouv.fr/datasets/liste-des-radars-fixes-en-france) (CSV; the newest file is found through the data.gouv.fr API) | [Licence Ouverte 2.0](https://www.etalab.gouv.fr/licence-ouverte-open-licence/) | About once a year; checked every 6 h | ✅ Published |

Only openly licensed sources are included. French overseas territories are left out for now; their records are counted in the manifest's `excluded`. **Portugal** and the **Basque Country** are intentionally excluded until their reuse terms are confirmed in writing. Other Spanish regional and municipal open datasets may be added later. Source-specific caveats are in the `notes` field of the manifest.

## Adding a source

Every feed is one entry in [`src/feeds/registry.ts`](src/feeds/registry.ts), with its publisher and licence in `src/sources.ts`. A CSV or GeoJSON feed needs no new code: its entry describes where the id, position, type, limit and other fields are, and the area it covers, and the generic reader (`src/feeds/generic.ts`) reads it. It also warns when a described field disappears from the data. Only DGT DATEX II and the Catalan fixed-width file have adapters of their own. A paused feed (for example a server that does not answer cloud hosts) stays registered for manual runs.

A weekly job ([`discovery.yml`](.github/workflows/discovery.yml)) searches datos.gob.es, the Generalitat de Catalunya and the Junta de Andalucía catalogues for camera datasets that are not yet registered or reviewed (`data/discovery-reviewed.json`), and lists them in a GitHub issue. Nothing is added automatically.

## Data model

GeoJSON follows [RFC 7946](https://www.rfc-editor.org/rfc/rfc7946) (`[longitude, latitude]`, WGS 84).

- **Fixed cameras** (`type: "fixed"`) are `Point`s. In Spain these are roadside cabins: a cabin does not hold a working camera at all times.
- **Red-light cameras** (`type: "red_light"`) are `Point`s at the controlled junction approach (Madrid; France).
- **Average-speed sections** (`type: "section"`) are `LineString`s from section start to section end. France publishes a single point per section, so French sections are `Point`s. Catalonia publishes each section ("radar de tram") as a kilometre-point range with one coordinate at its start, so Catalan sections are `Point`s at the start, with `section_length_m` from the range.
- **Red-light** (`type: "red_light"`) and **level-crossing** (`type: "level_crossing"`) cameras are `Point`s (France).

| Property | Meaning |
| --- | --- |
| `type` | `fixed` or `section` |
| `enforcement_point` | `[lon, lat]` where enforcement happens (for sections: the section end; Catalonia: the start) |
| `section_length_m` | Section length in metres, from the official kilometre points (sections only) |
| `road`, `km` | Road reference and kilometre point (for sections: at the start) |
| `direction` | `positive` / `negative` (direction of increasing / decreasing kilometre points) or `unknown` |
| `direction_name` | Destination named by the publisher for that direction |
| `province`, `road_category` | As published |
| `speed_limit_kmh` | Posted limit at the camera, when the publisher gives it |
| `lane`, `location_name` | Lane(s) and location description, as published (Madrid) |
| `device_type`, `in_service_since` | Publisher's device code and service date (France: ETF, ETD, ETT, ETU = speed; ETVM = average speed; ETFR = red light; ETPN = level crossing) |
| `original` | The publisher's field values, unchanged (Catalonia, Madrid, France) |
| `source`, `source_record_id` | Source id (see the manifest) and the publisher's record id |

Feature ids are `<source>:<source_record_id>` and stable across refreshes.

## How it works

`npm run build-dataset` fetches each source, normalises it and writes `data/`. A [GitHub Actions workflow](.github/workflows/refresh.yml) runs it every 6 hours and commits any change.

Safety rule: if a source cannot be fetched or parsed, or its record count drops by **more than 5%** against the committed file, that source's data is **not** overwritten. The last valid data stays, and the run fails visibly. Records that cannot be normalised are listed in the manifest with a reason, never silently dropped.

```sh
npm ci
npm test
npm run build-dataset
```

Requires Node.js 22 or later.

### Use as a library

The adapters are also importable, for example as a Git dependency pinned to a commit:

```sh
npm install github:jvendrell1/speed-camera-open-data#<commit>
```

```ts
import { parseDgtDatex2 } from 'speed-camera-open-data';

const { radars, rejected, publicationTime } = parseDgtDatex2(xml);
```

Installing from Git runs `prepare`, which compiles `dist/`. A synthetic test fixture is exported as `speed-camera-open-data/fixtures/dgt_datex2_v1_SYNTHETIC.xml`.

## Attribution

When you use the data, credit the original publishers. The required attributions are:

> Contains data from Dirección General de Tráfico (DGT), CC BY

> Generalitat de Catalunya. Departament d'Interior i Seguretat Pública. Servei Català de Trànsit

> Contains data from Ayuntamiento de Madrid (datos.madrid.es), CC BY 4.0

> Contains data from Ayuntamiento de Pamplona, CC BY 4.0

> Contains data from Ayuntamiento de Málaga (datosabiertos.malaga.eu), CC BY-SA 4.0

> Contains data from Ayuntamiento de Donostia / San Sebastián, CC BY-SA 3.0

> Contains data from Ayuntamiento de Salamanca (opendata.aytosalamanca.es), GNU Free Documentation License

> Contains data from Ajuntament de Barcelona (opendata-ajuntament.barcelona.cat), CC BY 4.0

> Ministère de l'Intérieur, Liste des radars fixes en France (data.gouv.fr), Licence Ouverte 2.0, with the date of the last update given in the manifest's `publicationTime`

The Catalan licence also asks reusers not to alter or distort the information and to state its last update date. This repository keeps the original values in `original`; the publisher's file states no update date, so the manifest gives the fetch time instead. Two records whose coordinates lost their decimal point are corrected (`correction` says what changed, and `original` keeps the published values); the fix applies only while the published values are unchanged. See `src/adapters/esCatSctCorrections.ts`.

The `attribution` field of each source in `data/manifest.json` holds the exact text.

## Disclaimer

This is an **unofficial redistribution** of official open data. It may be outdated, incomplete or wrong; check the source's `publicationTime` in the manifest. It is **not legal advice**. Rules on using or displaying speed camera locations differ by country (in France, for example, drivers may not be told the exact position of speed cameras). **Drivers must always obey posted speed limits.**

## Licence

- **Code:** [MIT](LICENSE).
- **Data:** each source keeps its original licence (see the table above and the manifest). Share-alike sources (Málaga, Donostia, Salamanca) are kept in their own files, each with a licence note in `data/`, and are never merged with other data; adaptations of those files must keep the same licence.

## Camera directions (Spain)

The official sources do not say which direction of travel a fixed camera enforces. `data/es-directions.geojson` adds it where OpenStreetMap shows it: a camera within 25 m of a one-way road (each half of a dual carriageway, motorways, roundabouts) enforces that road's direction. Cameras on two-way roads, or about as close to a two-way road, are left out. Each feature carries `source`, `source_record_id` (matching the camera files), `heading_deg` (0 = north, clockwise), `osm_way_id` and `distance_m`. It is rebuilt monthly from the Geofabrik Spain extract (`npm run build-directions`).

This file is derived from OpenStreetMap and licensed under the ODbL 1.0, © OpenStreetMap contributors. The rest of the repository is unchanged: code under MIT, camera datasets under their publishers' licences.
