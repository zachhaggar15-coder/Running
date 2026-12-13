# Race weekend follow-on: scope and review ledger

**Evidence date:** 13 December 2026. Exact editions and source URLs are in `app/data/weekend-workbench.json`. Build with `node scripts/weekend-workbench.js && node scripts/growth-pages.js 2026-12-13`; then `node --test tests/planning.test.cjs tests/weekend.test.cjs`.

| Item | Implemented | Boundary |
|---|---|---|
| 1. Saved-race watchlist | Private edition snapshots compare date(s), notes and source with the current published dataset; users can accept a change or remove a race. | Reopening the page checks dataset differences; no monitoring of outside sites or messages. |
| 2. Entry/ballot/transfer timeline | Sourced Swansea dates plus private entry, ballot, transfer, deferral and other deadline entries, sortable and exportable. | No ballot date labelled verified where the organiser source supplied none. |
| 3. Total weekend cost | Editable GBP entry, fees, travel, accommodation, food, kit and other amounts. | User inputs, not quotes. |
| 4. One-click calendar | Download a standards-based all-day ICS event for an exact date or range. | No start time or alarm is inferred. |
| 5. Walker-friendly first halves | Evidence-first starters at Bacchus and Ealing, with different limits; Swansea listed separately because walker permission was not confirmed. | Cut-offs can limit entrants; confirm your wave and any checkpoints. |
| 6. Terrain and climbing segments | Source-linked two-stage Ridgeway comparison using organiser-published facts. | No licensed detailed traces were available, so no copied trace or segment gradients. |
| 7. Aid-station gaps and supplies | Hundred Hills and Maverick distance gaps; personal pace estimate, carry notes and local worksheet download. | No nutritional, medical or hydration prescriptions; check checkpoint supply independently. |
| 8. Exact official GPX links | Links offered directly from the Hundred Hills 2027 50km and Olympic Park January 2027 10km edition pages. | No mirrored files or inferred link for the 5K; organiser download contents not imported. |
| 9. Competing rules matrix | Edition rows with headphones, dogs, buggies and poles; unconfirmed cells stay unknown. | No universal permissions assumed. |
| 10. Dated refund/transfer/deferral | 2027 Swansea and Hundred Hills rule summaries and official links. | No refund promise, policy date arithmetic where wording is ambiguous, or claim submitted. |
| 11. Measurement/licence | Distinct labels for organiser statement, AIMS listing, and permit number pending. | No unverified certificate badges. |
| 12. Time to train | Calendar weeks and remaining days from self-selected date. | No training recommendation. |
| 13. Spectator and crew | Two actual organiser examples and downloadable private meeting plan. | Unknown access is not permitted access; no planning text is sent. |
| 14. Access cards | Contrasting edition-specific Olympic Park and Wimbledon access statements, with route/facility gaps. | No independent venue accessibility audit. |
| 15. Rail engineering | Dated National Rail Sutton and Brentford source links for 20 December 2026, and onward planner. | Only specific dated notices, no disruption feed or automated travel reminders. |
| 16. Club-curated lists | Two permission-free editorial starter lists for local groups and trail progression. | Explicitly not club-authored or affiliated. No reused club material. |
| 17. Sourced corrections | Private correction drafts require a public HTTPS source, can be checked locally and exported. | No publishing or messaging. |
| 18. Organiser submissions | Local draft and export with separate permission state; held entries cannot be marked checked. | No hosted intake, outreach, or reliance on self-declared consent for publication. |
| 19. Runner debriefs | Local, clearly labelled firsthand draft and moderation state; kept out of race facts. | No invented reviews, public posting or server storage. |
| 20. Monthly Search Console queue | Offline parser and prioritised manual review list from the property’s Pages CSV. | No automated search access, route changes or pruning. |

## Search Console monthly review

The latest baseline verified for this audit was **7 clicks / 1.39k impressions over 14 November–11 December 2026** for the exact `https://www.racedaycompare.company/` property. Treat this as a historical baseline, not a current forecast. For the next review, export the settled 28-day **Pages** report for that exact property and run:

```sh
node scripts/search-console-queue.js /path/to/local-pages-export.csv
```

The tool does not connect to Google. It validates canonical-host URLs and puts higher-impression candidates first. It flags exact URL variants for review, but does not treat the grouping as proof of cannibalisation. For a consolidation candidate, check Google-selected canonicals, queries and links manually and retain historical editions. Never delete, redirect or delist an indexed URL solely because a score is low. Customer data and exports stay out of version control.
