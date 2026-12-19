# Speed camera open data (Spain, France)

Official, openly licensed data on **speed camera locations**, normalised to GeoJSON and refreshed automatically every 6 hours from government sources.

| File | Contents |
| --- | --- |
| [`data/es-dgt.geojson`](data/es-dgt.geojson) | Spain, national road network (DGT): fixed cameras and average-speed sections |
| [`data/es-cat-sct.geojson`](data/es-cat-sct.geojson) | Spain, Catalonia (Servei Català de Trànsit): fixed cameras |
| [`data/es-mad-city.geojson`](data/es-mad-city.geojson) | Spain, city of Madrid (Ayuntamiento de Madrid): fixed cameras and average-speed sections |
| [`data/manifest.json`](data/manifest.json) | Per source: publisher, source URL, licence, attribution, fetch time, publication time, record counts and rejected records |

## Sources

| Country | Publisher | Dataset | Licence | Update frequency | Status |
| --- | --- | --- | --- | --- | --- |
| Spain | Dirección General de Tráfico (DGT) | [Radares fijos DGT, DATEX II](https://nap.dgt.es/datex2/dgt/PredefinedLocationsPublication/radares/content.xml) via the [National Access Point](https://nap.dgt.es/) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | Declared hourly; checked every 6 h | ✅ Published |
| Spain (Catalonia) | Servei Català de Trànsit, Generalitat de Catalunya | [Radars fixos de Catalunya](https://analisi.transparenciacatalunya.cat/d/re3y-fftf) ([file](https://transit.gencat.cat/web/.content/documents/seguretat_viaria/radars.txt)) | [Llicència oberta d'ús d'informació - Catalunya](https://web.gencat.cat/ca/generalitat/dades-indicadors/dades-obertes/llicencies) | Declared daily; no date in the file | ✅ Published |
| Spain (Madrid city) | Ayuntamiento de Madrid | [Radares fijos y móviles](https://datos.madrid.es/dataset/300049-0-radares-fijos-moviles) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | Not stated | ✅ Published |
| France | Ministère de l'Intérieur | [Liste des radars fixes en France](https://www.data.gouv.fr/) (CSV) | [Licence Ouverte 2.0](https://www.etalab.gouv.fr/licence-ouverte-open-licence/) | About once a year | 🔜 Next adapter |

Only openly licensed sources are included. **Portugal** and the **Basque Country** are intentionally excluded until their reuse terms are confirmed in writing. Other Spanish regional and municipal open datasets may be added later. Source-specific caveats are in the `notes` field of the manifest.

## Data model

GeoJSON follows [RFC 7946](https://www.rfc-editor.org/rfc/rfc7946) (`[longitude, latitude]`, WGS 84).

- **Fixed cameras** (`type: "fixed"`) are `Point`s. In Spain these are roadside cabins: a cabin does not hold a working camera at all times.
- **Average-speed sections** (`type: "section"`) are `LineString`s from section start to section end.

| Property | Meaning |
| --- | --- |
| `type` | `fixed` or `section` |
| `enforcement_point` | `[lon, lat]` where enforcement happens (for sections: the section end) |
| `section_length_m` | Section length in metres, from the official kilometre points (sections only) |
| `road`, `km` | Road reference and kilometre point (for sections: at the start) |
| `direction` | `positive` / `negative` (direction of increasing / decreasing kilometre points) or `unknown` |
| `direction_name` | Destination named by the publisher for that direction |
| `province`, `road_category` | As published |
| `speed_limit_kmh` | Posted limit at the camera, when the publisher gives it |
| `lane`, `location_name` | Lane(s) and location description, as published (Madrid) |
| `original` | The publisher's field values, unchanged (Catalonia, Madrid) |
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

The Catalan licence also asks reusers not to alter or distort the information and to state its last update date. This repository keeps the original values in `original`; the publisher's file states no update date, so the manifest gives the fetch time instead.

The `attribution` field of each source in `data/manifest.json` holds the exact text.

## Disclaimer

This is an **unofficial redistribution** of official open data. It may be outdated, incomplete or wrong; check the source's `publicationTime` in the manifest. It is **not legal advice**. Rules on using or displaying speed camera locations differ by country (in France, for example, drivers may not be told the exact position of speed cameras). **Drivers must always obey posted speed limits.**

## Licence

- **Code:** [MIT](LICENSE).
- **Data:** each source keeps its original licence (see the table above and the manifest).
