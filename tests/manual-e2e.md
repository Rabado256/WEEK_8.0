# SkyRoute Manual E2E Checklist

Run with `npm run dev`, then open `http://localhost:5173`. Use Chrome DevTools device toolbar for the two viewports.

## AC-1 — Performance & Load

- [ ] Throttle to Fast 4G, hard reload, and confirm the instant weather scene plus a local verdict render in `< 2.5s`.
- [ ] Run Lighthouse (mobile + desktop) and confirm Performance ≥ 90 and Accessibility ≥ 90.

## AC-2 — Zero-Noise Compliance

- [ ] At `375x812`, confirm no charts, no multi-day grid, no map, and ≥ 70% of the viewport is unobstructed weather scene.
- [ ] At `1440x900`, confirm the same 70% weather scene area and only the search pill, scene icon/temperature, verdict card, and optional small badges.
- [ ] Confirm the details drawer is closed by default and only opens on **Details**.

## AC-3 — Zero-Cost Verification

- [ ] Remove/ignore `.env` and confirm geocoding, weather, and air quality all still load through the app/proxy.
- [ ] Search source for paid map/weather keys; confirm none are required and no Leaflet/map tiles load.
- [ ] `npm run build` succeeds with no key-related errors.

## AC-4 — End-to-End Route Verdict

- [ ] Search a destination (e.g. "Lagos") and select it from the dropdown.
- [ ] Confirm no pins or polyline appear; the weather scene stays full-bleed while the verdict changes.
- [ ] Confirm the verdict text updates from the local-only wording to the route wording.
- [ ] Open **Details** and confirm Origin vs Destination summaries, leave-by/wait window, and the `<500m` message for a very close point.

## Weather scene checks (revised UI)

- [ ] Confirm a clear/sunny hour shows a sun, a cold hour shows the cold scene, snow codes show winter, rain shows rain, and dust/storm/fog/wind have distinct visuals.
- [ ] Confirm the scene label and temperature appear immediately under the icon, and refresh keeps the previous scene visible while new data loads.

## Location-bound status checks

- [ ] Post a photo in Kano, then set the starting location to Kaduna (> 5 km away) via search or real travel.
- [ ] Confirm the Kano photo disappears from **Statuses** immediately and nearby Kaduna updates are fetched instead.
- [ ] Confirm `GET /api/v1/reports` near Kano no longer includes your report, while other people's Kano reports remain.

## AC-5 — Full-Stack Persistence Loop

- [ ] In the **Statuses** tab, click **Post update**, take or choose a nature photo, pick a condition, and post it.
- [ ] Confirm the success message says the status is live for 30 minutes.
- [ ] Confirm `POST /api/v1/reports` returned `201` in the Network tab and the nearby `GET` now includes the photo and consensus.
- [ ] Switch to the **Statuses** tab (or tap the community badge) and confirm the posted photo appears in the single-column feed with `Sky watcher`, `"Xm ago"`, distance, and an `"expires in Ym"` chip.
- [ ] Confirm feed cards stack vertically, the newest post is first, and tapping the photo or **View status** opens the story viewer at that same post.
- [ ] Confirm the story viewer still shows progress bars, condition, timestamp, distance, tap left/right and Escape.
- [ ] Wait one minute and confirm the feed's relative time and expiry labels update without a full refresh.
- [ ] Immediately submit again and confirm the exact rate-limit message: `Please wait 15 minutes before submitting another report.`
- [ ] Confirm the report disappears from `GET` after 30 minutes (or after simulating expiry in the DB) and that `sky_reports` no longer contains it.
