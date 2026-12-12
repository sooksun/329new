# Geography and hydrology: Sai River, Kok River, and Ban Phaya Phrai (research date 2026-12-12)

Method note (applies to every section). River geometry was downloaded from the OpenStreetMap Overpass API on 2026-12-12 (OSM base timestamp 2026-12-12T02:00Z) and chained into ordered polylines; waypoints below are sampled at equal along-river spacing, upstream to downstream. Elevations are SRTM 30 m values from the Open Topo Data API. "OSM" = taken directly from OSM geometry/nodes; "SRTM" = elevation lookup; "computed" = my own calculation from those two datasets (not a published figure); "estimate" = approximate, not from a gazetteer. OSM is crowd-sourced and SRTM has roughly ±10-16 m vertical error, so treat everything as map-drawing quality, not survey quality.

Sources used throughout:
- OSM Overpass API: https://overpass-api.de/api/interpreter (mirror used for some calls: https://maps.mail.ru/osm/tools/overpass/api/interpreter)
- SRTM via Open Topo Data: https://www.opentopodata.org/datasets/srtm/

## 1. Sai River (แม่น้ำสาย / น้ำแม่สาย / Nam Hsai) waypoints, headwaters to Ruak confluence, then Ruak to the Mekong

### Takeaway
OSM maps about 99.5 km of the Sai: a 74 km unnamed upper course entirely inside Shan State running west to east just north of the Thai border ridge, then the 25 km named border reach past Tachileik/Mae Sai to the Ruak confluence at 20.4647, 99.9556; the Ruak then runs 37.8 km to the Mekong at Sop Ruak (20.3523, 100.0847). The OSM line starts at 20.484, 99.483, which is the mapped upper limit, not necessarily the true source.

### Cited Findings
- Upper Sai in Myanmar is OSM way 93026754 (waterway=river, no name tag), 74.3 km, from 20.48424, 99.48266 to 20.41201, 99.79649, where it joins the named "น้ำแม่สาย / Mae Sai River" ways (1090278540, 40188729, 1119096971, 1114783444, 1112618020, 1112618019), 25.2 km, ending at 20.46469, 99.95559 — [OSM way 93026754](https://www.openstreetmap.org/way/93026754); [OSM way 1119096971](https://www.openstreetmap.org/way/1119096971)
- Sai waypoints (km from OSM upper limit; lat, lon; SRTM elevation m). All coordinates "from OSM", elevations "from SRTM" — [OSM way 93026754](https://www.openstreetmap.org/way/93026754); [Open Topo Data SRTM](https://www.opentopodata.org/datasets/srtm/)

| # | km | lat | lon | elev m | note |
|---|----|-----|-----|--------|------|
| 1 | 0.0 | 20.48424 | 99.48266 | 624 | OSM upper limit (Shan State) |
| 2 | 3.2 | 20.46678 | 99.49483 | 618 | |
| 3 | 6.4 | 20.44936 | 99.50389 | 615 | |
| 4 | 9.6 | 20.44518 | 99.52218 | 621 | |
| 5 | 12.8 | 20.44708 | 99.53898 | 611 | |
| 6 | 16.1 | 20.43243 | 99.54110 | 605 | |
| 7 | 19.3 | 20.41947 | 99.54541 | 602 | |
| 8 | 22.5 | 20.42027 | 99.55847 | 595 | |
| 9 | 25.7 | 20.43779 | 99.56878 | 582 | |
| 10 | 28.9 | 20.44736 | 99.57134 | 581 | |
| 11 | 32.1 | 20.45739 | 99.58155 | 581 | |
| 12 | 35.3 | 20.44629 | 99.59349 | 574 | |
| 13 | 38.5 | 20.43178 | 99.60517 | 568 | |
| 14 | 41.7 | 20.41498 | 99.60049 | 555 | |
| 15 | 44.9 | 20.40961 | 99.61859 | 557 | |
| 16 | 48.2 | 20.40288 | 99.63018 | 578 | |
| 17 | 51.4 | 20.39696 | 99.65211 | 555 | |
| 18 | 54.6 | 20.38835 | 99.67078 | 550 | closest reach to Phaya Phrai (nearest OSM vertex 20.38763, 99.66546) |
| 19 | 57.8 | 20.39195 | 99.69061 | 525 | |
| 20 | 61.0 | 20.38959 | 99.71102 | 518 | |
| 21 | 64.2 | 20.39518 | 99.73243 | 515 | |
| 22 | 67.4 | 20.39627 | 99.75424 | 504 | |
| 23 | 70.6 | 20.39506 | 99.77909 | 482 | |
| 24 | 73.8 | 20.40880 | 99.79692 | 456 | start of OSM-named "Mae Sai River" (20.41201, 99.79649) |
| 25 | 77.0 | 20.41584 | 99.81525 | 433 | |
| 26 | 80.3 | 20.42527 | 99.83287 | 427 | |
| 27 | 83.5 | 20.43290 | 99.84718 | 418 | |
| 28 | 86.7 | 20.44555 | 99.87044 | 412 | river becomes the international border near 20.4437, 99.8707 |
| 29 | 89.9 | 20.44567 | 99.89326 | 392 | between Bridge 1 and Bridge 2 (Mae Sai / Tachileik) |
| 30 | 93.1 | 20.44740 | 99.91659 | 387 | downstream of Bridge 2 (20.44865, 99.90472) |
| 31 | 96.3 | 20.45517 | 99.93332 | 383 | |
| 32 | 99.5 | 20.46469 | 99.95559 | 379 | Sai-Ruak confluence |

- Ruak River (แม่น้ำรวก) from the Sai confluence to the Mekong, 37.8 km, OSM ways 28175627, 1157709991, 40188647, 40188642, 40188623 — [OSM way 28175627](https://www.openstreetmap.org/way/28175627)

| # | km | lat | lon | elev m | note |
|---|----|-----|-----|--------|------|
| 1 | 0.0 | 20.46462 | 99.95517 | 380 | Sai joins Ruak |
| 2 | 3.4 | 20.45758 | 99.96956 | 379 | |
| 3 | 6.9 | 20.44115 | 99.98289 | 376 | |
| 4 | 10.3 | 20.42465 | 99.98873 | 374 | near อบต.เกาะช้าง (OSM 20.41542, 99.99043) |
| 5 | 13.8 | 20.41925 | 100.00876 | 372 | |
| 6 | 17.2 | 20.40812 | 100.01841 | 372 | |
| 7 | 20.6 | 20.40285 | 100.03451 | 371 | |
| 8 | 24.1 | 20.39184 | 100.04493 | 368 | |
| 9 | 27.5 | 20.39257 | 100.06132 | 366 | |
| 10 | 31.0 | 20.38092 | 100.06567 | 367 | |
| 11 | 34.4 | 20.37302 | 100.07910 | 365 | |
| 12 | 37.8 | 20.35227 | 100.08465 | 360 | Ruak mouth at the Mekong, Sop Ruak / Golden Triangle |

- The Ruak above the Sai confluence (inside Myanmar) is OSM way 489491886 "ရောက်မြစ် / Ruak River", 28.0 km from 20.57782, 99.84846 to the confluence; intermediate points 20.55380, 99.89740 / 20.52864, 99.93568 / 20.48883, 99.94853 — [OSM way 489491886](https://www.openstreetmap.org/way/489491886)
- The Pollution Control Department's 19th monitoring round (19-22 May 2569 BE) reported arsenic above standard at 3 points on the Mae Sai, 2 on the Ruak and 4 on the Kok; the surface-water standard cited is 0.010 mg/L — [Thai PBS](https://www.thaipbs.or.th/news/content/507107); [Thai PBS](https://www.thaipbs.or.th/news/content/506386)

### Inferences
- The upper Sai flows west to east inside Myanmar roughly parallel to, and 5-10 km north of, the Thai border ridge above Thoet Thai/Phaya Phrai. That is why it is geographically close to Phaya Phrai even though it only touches Thailand at Mae Sai.
- River fall is about 245 m over 99.5 km (624 m to 379 m), most of it in the last 30 km before Mae Sai.

### Gaps
- True source of the Sai: OSM geometry stops at 20.484, 99.483. Headwater tributaries further west/north are not mapped as a named line; I found no gazetteer source giving a source coordinate.
- No OSM name tag "Nam Hsai" exists on the upper course; identification as the Sai rests on it being the continuous upstream way of the named river.
- Mine locations on the Sai were not in scope here; OSM carries three unverified tags nearby (see section 4).

## 2. Kok River (แม่น้ำกก) waypoints, Shan State to the Mekong at Sop Kok

### Takeaway
OSM maps 346 km of the Kok, from 20.861, 99.526 in Shan State, looping west past Mong Hsat (town node 20.5061, 99.2507), entering Thailand near Tha Ton (20.058, 99.360), through Chiang Rai city (bridges near 19.921, 99.846) to the Mekong at Sop Kok (20.2476, 100.1441).

### Cited Findings
- Kok chain = OSM ways 381206652 and 489622166 ("ကော့မြစ် / Kok River", Myanmar), 1374505145 (Myanmar to border), 40191691 and 711290027 ("แม่น้ำกก", Thailand) — [OSM way 381206652](https://www.openstreetmap.org/way/381206652); [OSM way 1374505145](https://www.openstreetmap.org/way/1374505145); [OSM way 40191691](https://www.openstreetmap.org/way/40191691)
- Waypoints (all coordinates from OSM, elevations from SRTM) — same sources as above and [Open Topo Data SRTM](https://www.opentopodata.org/datasets/srtm/)

| # | km | lat | lon | elev m | note |
|---|----|-----|-----|--------|------|
| 1 | 0.0 | 20.86061 | 99.52566 | 955 | OSM upper limit (Shan State) |
| 2 | 8.9 | 20.84718 | 99.47672 | 926 | |
| 3 | 17.7 | 20.80821 | 99.44986 | 902 | |
| 4 | 26.6 | 20.76091 | 99.46520 | 810 | near Mongkhoke town (20.7400, 99.4638) |
| 5 | 35.5 | 20.72045 | 99.48821 | 790 | |
| 6 | 44.4 | 20.66675 | 99.50043 | 780 | |
| 7 | 53.2 | 20.65409 | 99.48543 | 752 | |
| 8 | 62.1 | 20.65243 | 99.43702 | 704 | |
| 9 | 71.0 | 20.66740 | 99.38557 | 675 | |
| 10 | 79.8 | 20.65133 | 99.32494 | 626 | |
| 11 | 88.7 | 20.61633 | 99.29199 | 613 | |
| 12 | 97.6 | 20.57091 | 99.26335 | 584 | |
| 13 | 106.4 | 20.52183 | 99.26781 | 574 | Mong Hsat (town node 20.50612, 99.25072) |
| 14 | 115.3 | 20.48784 | 99.28998 | 576 | |
| 15 | 124.2 | 20.43865 | 99.28424 | 564 | near Wan Huong (20.4387, 99.2962) |
| 16 | 133.1 | 20.43147 | 99.33961 | 558 | |
| 17 | 141.9 | 20.37573 | 99.34374 | 552 | |
| 18 | 150.8 | 20.30944 | 99.34958 | 527 | closest reach to Phaya Phrai (nearest vertex 20.30648, 99.35009) |
| 19 | 159.7 | 20.24829 | 99.32161 | 516 | |
| 20 | 168.5 | 20.19487 | 99.34996 | 477 | |
| 21 | 177.4 | 20.14625 | 99.36744 | 462 | |
| 22 | 186.3 | 20.10011 | 99.35570 | 465 | Myanmar/Thailand way break at 20.09645, 99.35138 |
| 23 | 195.2 | 20.04860 | 99.38409 | 444 | just below Tha Ton (bridge on Hwy 107 at 20.06104, 99.36197) |
| 24 | 204.0 | 20.05334 | 99.45421 | 437 | |
| 25 | 212.9 | 20.05079 | 99.51434 | 428 | |
| 26 | 221.8 | 20.01726 | 99.58240 | 429 | |
| 27 | 230.6 | 19.98910 | 99.62930 | 416 | |
| 28 | 239.5 | 19.95930 | 99.69567 | 410 | |
| 29 | 248.4 | 19.93392 | 99.76122 | 405 | |
| 30 | 257.2 | 19.92396 | 99.80836 | 395 | Chiang Rai bypass bridge (Hwy 131) 19.93685, 99.79968 just upstream |
| 31 | 266.1 | 19.92801 | 99.88007 | 395 | Chiang Rai city; Phahonyothin bridge 19.92114, 99.84589; Chaloem Phrakiat bridge 19.92452, 99.86243 |
| 32 | 275.0 | 19.95749 | 99.94048 | 384 | |
| 33 | 283.9 | 20.00227 | 99.97733 | 380 | |
| 34 | 292.7 | 20.05941 | 99.96897 | 377 | |
| 35 | 301.6 | 20.09153 | 100.00624 | 371 | |
| 36 | 310.5 | 20.12833 | 100.03945 | 372 | |
| 37 | 319.3 | 20.14687 | 100.06981 | 369 | |
| 38 | 328.2 | 20.18108 | 100.08716 | 367 | |
| 39 | 337.1 | 20.20892 | 100.10898 | 366 | |
| 40 | 346.0 | 20.24762 | 100.14409 | 356 | Sop Kok, Kok mouth at the Mekong (Chiang Saen) |

- Thai PBS describes the Kok as rising in the mountains of Shan State, entering Thailand at Mae Ai (Chiang Mai), passing Chiang Rai city and joining the Mekong at Chiang Saen — [Thai PBS Decode](https://www.thaipbs.or.th/decode/20250521-crisis-maekok)

### Inferences
- The Kok in Myanmar runs north to south about 29 km west of Phaya Phrai, on the far side of the border range.

### Gaps
- True Kok source is upstream of the OSM upper limit (20.861, 99.526); not determined.
- The exact border-crossing coordinate is taken as the OSM way break (20.0965, 99.3514), not from an official boundary document.

## 3. Key place coordinates

### Takeaway
All requested places except Ban Phaya Phrai village, its school and Ban Hua Fai (Mae Sai) have OSM coordinates. The village and school are NOT in OSM, Nominatim, Photon or Wikidata; the best available anchors are the OSM polygon of San Pha Phaya Phrai Forest Park and a tourism page's GPS link.

### Cited Findings
- San Pha Phaya Phrai Forest Park (วนอุทยานสันผาพญาไพร) OSM polygon centroid 20.30233, 99.62434; bounding box 20.2926-20.3157 N, 99.6060-99.6484 E — [OSM way 930711922](https://www.openstreetmap.org/way/930711922)
- A tourism listing places the forest park in the Ban Phaya Phrai area, Moo 5 and Moo 6 of ต.เทอดไทย; lists Ban Phaya Phrai Lao Ma 1 km and Ban Phaya Phrai Lae Jo 2 km from the park, Ban Thoet Thai 13 km by direct paved road; highest point Doi Pa Mai Kia about 1,291 m; its navigation link carries GPS 20.310329, 99.645267 — [lovethailand.org](https://www.lovethailand.org/travel/en/2-Chiang-Rai/515-San-Pha-Phaya-Phrai-Forest-Park.html)
- SRTM elevation: 1,068 m at the grid cell containing 20.3103, 99.6453; 1,250 m at the forest-park centroid point; forest-park bounding box ranges 880-1,229 m on a 0.003-degree grid (computed) — [Open Topo Data SRTM](https://www.opentopodata.org/datasets/srtm/)
- Longdo Map lists a POI "โรงเรียนบ้านพญาไพรไตรมิตร" (ID A00049771), but the page exposes no coordinates or address to a fetch — [Longdo Map](https://map.longdo.com/p/A00049771)
- Ban Thoet Thai (OSM village node "บ้านหินแตก / Ban Therd Thai") 20.24377, 99.66333, SRTM 522 m; Ban Thoet Thai School 20.24157, 99.66170 — [OSM node 484645202](https://www.openstreetmap.org/node/484645202); [OSM node 6351119887](https://www.openstreetmap.org/node/6351119887)
- Mae Sai town node 20.43977, 99.88297 (SRTM 402 m); Tachileik city node 20.44908, 99.88421 — [OSM node 144024975](https://www.openstreetmap.org/node/144024975); [OSM node 249249716](https://www.openstreetmap.org/node/249249716)
- Mae Sai-Tachileik 2nd Friendship Bridge 20.44856, 99.90465 — [OSM way 406008983](https://www.openstreetmap.org/way/406008983)
- Sop Ruak village node 20.35055, 100.08133; Ruak mouth 20.35227, 100.08465 — [OSM node 4261436896](https://www.openstreetmap.org/node/4261436896)
- Tha Ton town node 20.05803, 99.36041; Hwy 107 bridge over the Kok 20.06104, 99.36197 — [OSM node 2303426025](https://www.openstreetmap.org/node/2303426025); [OSM way 40211523](https://www.openstreetmap.org/way/40211523)
- Chiang Rai Kok bridges: Phahonyothin Road (Hwy 1) 19.92114, 99.84589; Chaloem Phrakiat Bridge 19.92452, 99.86243 — [OSM way 40191688](https://www.openstreetmap.org/way/40191688); [OSM way 67986572](https://www.openstreetmap.org/way/67986572)
- Sop Kok (Kok mouth) 20.24762, 100.14409 — [OSM way 711290027](https://www.openstreetmap.org/way/711290027)
- Mong Hsat town node 20.50612, 99.25072 — [OSM node 4799135499](https://www.openstreetmap.org/node/4799135499)

### Inferences
- Mae Sai-Tachileik Bridge 1 is an ESTIMATE of about 20.4445, 99.8805-99.8835: the OSM river vertex at 20.44448, 99.88030 and the border-way junction at 20.44546, 99.88347 bracket it, and the town nodes of Mae Sai and Tachileik sit either side. No named OSM bridge object was returned.
- Ban Phaya Phrai (village cluster) is an ESTIMATE of about 20.30-20.31 N, 99.62-99.65 E, elevation roughly 1,000-1,250 m. For map drawing, 20.3103, 99.6453 (tourism-page GPS) or the forest-park centroid 20.3023, 99.6243 are the two defensible anchor points; the school is presumably inside this 1-3 km cluster but its exact point is unknown.

### Gaps
- No source gave coordinates for Ban Phaya Phrai itself or โรงเรียนบ้านพญาไพร. GeoNames could not be queried (demo account quota exhausted). The owner of the project can read the exact point from Google Maps/Longdo or the school's OBEC record.
- Ban Hua Fai (บ้านหัวฝาย, Mae Sai): no OSM object found in the Mae Sai area. The OSM node named "บ้านหัวฝาย" at 19.92304, 100.07435 is a different village well south of Chiang Rai city and must not be used.
- The school name is uncertain: Longdo shows "โรงเรียนบ้านพญาไพรไตรมิตร"; whether that is the same institution as "โรงเรียนบ้านพญาไพร" was not confirmed.

## 4. Is Ban Phaya Phrai hydrologically connected to the Sai or the Kok? Distances, elevation differences, watershed

### Takeaway
On the DEM, the Phaya Phrai area drains south and south-east into the Mae Kham (แม่น้ำคำ), not into the Sai or the Kok. It sits 500-700 m above both rivers, and a ridge of about 1,220-1,240 m (which the international border follows) separates it from the Sai; water from the Sai or Kok cannot flow by gravity to the village. This is a computed result from SRTM and OSM, not a statement from a Thai agency.

### Cited Findings
- Straight-line distance from the forest-park centroid (20.3023, 99.6243) to the nearest Sai vertex (20.38763, 99.66546): 10.4 km; from the tourism-page point (20.3103, 99.6453) it is roughly 8.5-9 km. Nearest Kok vertex (20.30648, 99.35009): 28.6 km from the centroid, about 31 km from the tourism-page point (computed) — [OSM way 93026754](https://www.openstreetmap.org/way/93026754); [OSM way 1374505145](https://www.openstreetmap.org/way/1374505145)
- Elevations (SRTM): Phaya Phrai anchors 1,068-1,250 m; Sai at nearest point 581 m (550-555 m on adjacent reach); Kok at nearest point 523 m. So the village area is about 490-700 m above the Sai and about 550-730 m above the Kok — [Open Topo Data SRTM](https://www.opentopodata.org/datasets/srtm/)
- SRTM profile along the straight line from the forest-park centroid to the nearest Sai point, 21 equally spaced samples (m): 1250, 1084, 972, 1026, 948, 932, 915, 998, 1069, 1221, 1238, 1110, 1017, 970, 988, 889, 903, 840, 698, 636, 581. The 1,221-1,238 m crest lies at about 45-50 percent of the way, i.e. near latitude 20.34 — [Open Topo Data SRTM](https://www.opentopodata.org/datasets/srtm/)
- The Thai-Myanmar boundary in OSM passes 3.5-3.7 km north of the forest-park centroid (nearest boundary vertices 20.33177, 99.61269 and 20.33588, 99.62754), i.e. at the same position as that crest — [OSM way 140849094](https://www.openstreetmap.org/way/140849094); [OSM way 140849082](https://www.openstreetmap.org/way/140849082)
- Drainage test (computed): on a 0.003-degree SRTM grid covering 20.22-20.43 N, 99.55-99.72 E, a priority-flood ("fill and spill") trace from each cell was run until it hit the OSM Sai line, the OSM Mae Kham line, or a mapped Mae Kham tributary. Of 312 cells in the box 20.29-20.33 N, 99.60-99.67 E, 160 reached the Mae Kham main stem, 147 reached Mae Kham tributary way 376397392, and 5 (at the northern edge, on the Myanmar side of the crest) reached the Sai. Both anchor points drain to the Mae Kham (outlets about 20.262, 99.640 and 20.253, 99.652). Every tested cell north of about 20.345 N drains to the Sai — [OSM way 199257750](https://www.openstreetmap.org/way/199257750); [OSM way 376397392](https://www.openstreetmap.org/way/376397392)
- Mae Kham in OSM ("แม่น้ำคำ / Mae Nam Kham"): 97.2 km, mapped start 20.26307, 99.63815 (SRTM 552 m, 4.6 km south of the forest-park centroid, inside Thailand), through Ban Thoet Thai, to the Mekong at 20.25207, 100.10862 (357 m). Sampled points: 20.24233, 99.66027 (515 m, Thoet Thai) / 20.22843, 99.68546 / 20.23328, 99.70899 / 20.24959, 99.72951 / 20.24537, 99.76027 / 20.23681, 99.78409 / 20.23006, 99.80800 / 20.21450, 99.84187 / 20.21728, 99.87354 / 20.23593, 99.89642 / 20.24850, 99.91737 / 20.27565, 99.93171 / 20.28943, 99.95806 / 20.30376, 99.98294 / 20.30682, 100.01651 / 20.29267, 100.04408 / 20.27428, 100.06805 / 20.25454, 100.08612 / 20.25207, 100.10862 — [OSM way 199257750](https://www.openstreetmap.org/way/199257750); [OSM way 105575358](https://www.openstreetmap.org/way/105575358)
- The forest park lies within the Mae Kham, Mae Salong and left-bank Mae Chan national forest reserves; Huai Plaek and its tributaries flow off Doi Pa Mai Kia with year-round small streams and waterfalls; a road route "Thoet Thai to Phaya Phrai via Hua Mae Kham (หัวแม่คำ)" is listed at 28 km — [lovethailand.org](https://www.lovethailand.org/travel/en/2-Chiang-Rai/515-San-Pha-Phaya-Phrai-Forest-Park.html)
- OSM mining-type tags in the surrounding area (crowd-sourced, unverified): landuse=quarry with resource=rare-earth_element at 20.33405, 99.32246 and at 20.35839, 99.37926 (the latter named "เหมืองพิษพม่า"), both 26-31 km west of Phaya Phrai near the Kok; landuse=quarry resource=gold polygon centred 20.39716, 99.51486 (about 15 km north-west, SRTM 720 m); an untyped landuse=quarry polygon centred 20.36447, 99.62549 (about 7 km north of the forest-park centroid, SRTM 815 m, inside Myanmar) — [OSM node 13073859722](https://www.openstreetmap.org/node/13073859722); [OSM node 13073843053](https://www.openstreetmap.org/node/13073843053); [OSM way 1422841164](https://www.openstreetmap.org/way/1422841164); [OSM way 1570549809](https://www.openstreetmap.org/way/1570549809)
- A Matichon report states that whether the metals in these rivers come from upstream mining still requires further study and continuous evidence — [Matichon](https://matichon.co.th/local/news_5995528)

### Inferences
- No surface stream runs from the Sai or Kok valleys toward Phaya Phrai: both rivers are 500-700 m lower and the village is on the Thai (southern) side of the dividing crest. Surface-water transport of contamination from those rivers up to the village is not physically possible by gravity.
- The international boundary here appears to follow the Sai/Mae Kham watershed divide (the crest in the profile coincides with the OSM boundary and the drainage test flips from Mae Kham to Sai at about the same latitude). If that holds along the whole ridge, the Mae Kham headwaters above Thoet Thai lie inside Thailand. I tested this only in the box around Phaya Phrai, not along the entire Mae Kham headwater rim.
- The untyped quarry polygon 7 km north (20.364, 99.625) lies in cells that drain north to the Sai, not toward Phaya Phrai. This is inferred from the drainage test; what the quarry extracts is unknown.
- The remaining pathways the DEM cannot rule out are non-surface ones: groundwater, local geology (natural arsenic), airborne dust, or food/water brought up from the lowlands. None of these was assessed.

### Gaps
- No Thai-agency source (กรมทรัพยากรน้ำ, สทนช.) was retrieved that names the sub-basin of ต.เทอดไทย. The widely used classification puts this area in the Northern Mekong basin (ลุ่มน้ำโขงเหนือ) with Mae Kham as a sub-basin, but I could not open a document to cite, so treat that label as unconfirmed.
- Thai Wikipedia page for แม่น้ำคำ returned 404; no published statement of the Mae Kham's source location or length was obtained. The "starts inside Thailand" conclusion is my DEM inference only.
- I found no report of mining in the Mae Kham headwaters and no arsenic result for the Mae Kham; searches returned only PCD results for the Kok, Sai, Ruak and Mekong. Absence of search hits is not evidence that no test exists.
- The drainage test uses a coarse (about 320 m) grid and stops at OSM-mapped lines; it is adequate for basin assignment but not for tracing individual village streams.

## 5. Water supply of Ban Phaya Phrai / อบต.เทอดไทย

### Takeaway
I found no published description of where Ban Phaya Phrai or its school gets drinking or tap water. The only local evidence is indirect: mountain gravity-fed supply (ประปาภูเขา) is in use at another school in the same tambon, and the terrain has perennial small streams.

### Cited Findings
- A Department of Industrial Works laboratory report (ref. อก 0324/100586/2567) covers a sample taken on 23 September 2567 BE from "ประปาภูเขา โรงเรียนบ้านแม่หม้อ", ต.เทอดไทย อ.แม่ฟ้าหลวง; the report states it applies only to the sample collected. I did not open the PDF, so the parameters and results are not reported here — [DIW e-report](https://e-report.diw.go.th/uploads/copy_file/202409301601229018.pdf)
- The Phaya Phrai forest-park description mentions year-round small streams and waterfalls (Huai Plaek) and lists Ban Mae Mo about 7 km away — [lovethailand.org](https://www.lovethailand.org/travel/en/2-Chiang-Rai/515-San-Pha-Phaya-Phrai-Forest-Park.html)
- SCB and the Mae Fah Luang Foundation ran a "water system development" and reforestation project in ต.เทอดไทย (2548-2552 BE), reporting 9,730 rai of added forest; the search summary did not show village-level water-supply details — [SCB](https://www.scb.co.th/th/about-us/csr/quality-of-life-and-community-development/water-system.html)

### Inferences
- Given the ridge-top position (about 1,000-1,250 m) and the precedent at Ban Mae Mo school, a gravity-fed mountain supply from local headwater streams and/or rainwater storage is the likely arrangement at Phaya Phrai, but this is an assumption. If so, the catchment feeding it would be a small local one on the Thai side of the ridge, above the village, not the Sai or the Kok.

### Gaps
- Actual source of the village and school supply (mountain gravity pipe, spring, borehole, rain tanks, bottled water) is unknown; it needs to be asked of the school/อบต.เทอดไทย directly.
- No water-quality (arsenic or other) result for Phaya Phrai water was found, so nothing can be said about whether it is safe or unsafe.
- The DIW Ban Mae Mo report should be opened and read before being cited for any result; I confirmed only its existence and subject from a search summary.
