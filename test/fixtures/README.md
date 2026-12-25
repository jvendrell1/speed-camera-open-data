# Test fixtures

Every file here is **SYNTHETIC**: invented values shaped like the real source files, for tests only. None of it is official data.

- `dgt_datex2_v1_SYNTHETIC.xml`: DGT DATEX II v1.0 radar feed.
- `es_cat_sct_SYNTHETIC.txt`: Servei Català de Trànsit fixed-width `radars.txt`. Road names (`X-*`) and limits are invented; some coordinate pairs are borrowed from the published file so they fall inside Catalonia.
- `es_mad_city_SYNTHETIC.csv`: Ayuntamiento de Madrid radar CSV. Records 1 to 3 reuse coordinate pairs from the published file so that the coordinate fields agree; all names and ids are invented.
- `fr_interieur_SYNTHETIC.csv`: Ministère de l'Intérieur fixed radar CSV, in Windows-1252 like the published file. Ids, dates and positions are invented; 90008 sits in an overseas territory, 90009 has an unknown device code and 90010 lacks a latitude.
- `es_mad_red_light_SYNTHETIC.csv`: Ayuntamiento de Madrid red-light camera CSV, in Windows-1252 like the published file. Records 901 and 902 reuse coordinate pairs from the published file; names and ids are invented. 903 is inactive, 904 has no coordinates and 905 lies outside Madrid.
- `es_pamplona_SYNTHETIC.geojson`: Ayuntamiento de Pamplona WFS GeoJSON. TEST01 and TEST02 reuse coordinate pairs from the published layer; names and ids are invented. TEST03 has no geometry and TEST04 lies outside Pamplona.
- `es_malaga_red_light_SYNTHETIC.geojson`, `es_donostia_SYNTHETIC.geojson`, `es_salamanca_fixed_SYNTHETIC.geojson`, `es_salamanca_sections_SYNTHETIC.geojson`: city GeoJSON layers. The first two records of each reuse coordinate pairs from the published layers; names, ids and limits are invented. The rest cover a missing geometry, a point outside the city and a repeated section line.
- `es_bcn_city_SYNTHETIC.csv`: Ajuntament de Barcelona traffic-light inventory. Rows 900002, 900005 and 900006 reuse coordinate pairs from the published file; ids, names and the other rows are invented: a second red-light camera 13 m from the first (one site), a controller and a cabinet that are not cameras, a row with no coordinates and one outside the city.
- `es_lleida_SYNTHETIC.geojson`: Ajuntament de Lleida layer. The first two features reuse published coordinates; names are invented. It also has an inactive radar and a warning sign.
