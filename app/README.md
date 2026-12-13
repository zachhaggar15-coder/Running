# Race Fieldnotes site

The static site contains 400 source-linked UK race and run-challenge profiles, a searchable directory, an interactive map with 400 clickable pins, six decision guides and a sitemap. Race records live in `data/races.json` and the `data/race-expansion*.json` files; individually reviewed updates to older records live in `data/verified-updates.json`. `node scripts/rebuild-profiles.js` regenerates the profile HTML, catalogue data, directory, map and sitemap. `python scripts/assemble-race-map.py` rebuilds the map locations from the reviewed organizer coordinate file, gazetteer draft and explicit area anchors.

Missing race facts remain labelled as unconfirmed. Organiser pages are linked for entry and final race-day instructions. The illustrations are original editorial artwork, not official course photographs.

Map pins are marked as organizer directions locations or approximate areas; neither is a substitute for the final start-line instructions. Map tiles are from OpenStreetMap and approximate gazetteer areas are credited to GeoNames GB.


## Race planning overlay

Run `node scripts/growth-pages.js YYYY-MM-DD` after rebuilding profiles, enhancing the map and restoring any editorial edition blocks. It builds the five planning guides, the browser-only comparison and its catalogue, the profile evidence links, and the season-aware sitemap and archive. Run `node --test tests/planning.test.cjs` afterwards. The overlay can be rerun for the same date without multiplying links. It does not contact organisers or fetch facts.

Review the evidence register before changing `app/data/planning-guides.json`. The railway guide deliberately does not claim first trains or unsourced walking times. The optional activity counts are stored only in the current visitor’s browser, disabled by default, and erased on opt-out; no central analytics are installed.
