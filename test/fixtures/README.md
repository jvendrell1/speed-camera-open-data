# Test fixtures

Every file here is **SYNTHETIC**: invented values shaped like the real source files, for tests only. None of it is official data.

- `dgt_datex2_v1_SYNTHETIC.xml`: DGT DATEX II v1.0 radar feed.
- `es_cat_sct_SYNTHETIC.txt`: Servei Català de Trànsit fixed-width `radars.txt`. Road names (`X-*`) and limits are invented; some coordinate pairs are borrowed from the published file so they fall inside Catalonia.
- `es_mad_city_SYNTHETIC.csv`: Ayuntamiento de Madrid radar CSV. Records 1 to 3 reuse coordinate pairs from the published file so that the coordinate fields agree; all names and ids are invented.
- `fr_interieur_SYNTHETIC.csv`: Ministère de l'Intérieur fixed radar CSV, in Windows-1252 like the published file. Ids, dates and positions are invented; 90008 sits in an overseas territory, 90009 has an unknown device code and 90010 lacks a latitude.
