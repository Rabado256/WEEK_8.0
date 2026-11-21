# Product Requirements Document (PRD): SkyRoute

**Document Status:** Approved for MVP Development  
**Version:** 1.0  
**Target Release:** Capstone MVP  
**Tech Stack:** React (Vite), Tailwind CSS, animated CSS/SVG weather scenes, Node.js/Express, PostgreSQL, Open-Meteo APIs  

---

## 1. Executive Summary & Product Vision

**Elevator Pitch**  
SkyRoute is a zero-noise, full-stack "Weather-to-Action Decision Platform" that replaces raw meteorological dashboards with a single, plain-English movement verdict. By combining GPS-aware route weather comparison, real-time air quality monitoring, and hyper-local crowdsourced sky reports on a calm weather-first interface, SkyRoute answers one question immediately: *"Should I leave now, wait, or prepare differently?"*

**Target Users**  
* **Daily Commuters & Transit Riders:** Individuals traveling between neighborhoods or districts who need to know if weather conditions at their destination differ from their origin before stepping out.
* **University Students & Pedestrians:** Walkers and cyclists exposed directly to sudden downpours, extreme UV, or heavy particulate dust who require precise "leave-by" windows.
* **Urban Residents & Homemakers:** Everyday users planning time-sensitive outdoor tasks (e.g., drying laundry, running errands) who need clear micro-window guidance without parsing hourly data tables.

**Core Value Proposition**  
* **Action Over Data:** Translates multi-variable atmospheric and air quality telemetry into a single, human-readable directive.
* **Spatial Awareness:** Compares *Origin vs. Destination* microclimates rather than reporting a single static city-wide average.
* **Zero-Cost Open Architecture:** Built 100% on free, keyless public APIs and lightweight CSS/SVG visuals—eliminating billing barriers, API key leaks, and vendor lock-in.

---

## 2. Problem Statement & Solution Architecture

**Why Existing Solutions Fail**  
1. **Cognitive Overload:** Legacy weather apps prioritize ad impressions by burying users under 10-day forecast tables, barometric pressure graphs, dew point metrics, and radar animations.
2. **Disconnect Between Weather and Movement:** Standard maps show traffic and distance; standard weather apps show static location data. Neither tells a commuter that while their origin is dry, their destination 12 km away is experiencing heavy rainfall or hazardous dust.
3. **Model Blind Spots:** Global numerical weather models frequently miss localized micro-events—such as sudden tropical squalls, street-level flooding, or rapidly advancing Harmattan dust plumes.
4. **Developer & Accessibility Friction:** Reliance on proprietary mapping SDKs (Google Maps, Mapbox) creates paywalls and credit card requirements that stall open civic tools.

**How SkyRoute Bridges the Gap**  
SkyRoute unifies three lightweight data layers into a single decision loop:
1. **Forecast & Atmospheric Layer (Open-Meteo):** Fetches hyper-local hourly precipitation, temperature, UV index, wind speed, and particulate matter ($PM_{10}$ / $PM_{2.5}$) for both the user's current coordinates and their selected destination.
2. **Instant Weather Scene Layer (CSS/SVG):** Renders an uncluttered, full-bleed visual that immediately reflects the dominant condition — sun, cloud, rain, storm, winter, cold, heat, dust, fog or wind — without loading map tiles.
3. **Community Ground-Truth Layer (Node/Express + SQLite/PostgreSQL):** Allows users on the ground to submit 1-tap, ephemeral status tags (e.g., *"Heavy Rain"*, *"Thick Dust"*, *"Road Flooded"*, *"Clear Sky"*) within a 5 km radius, overriding or contextualizing algorithmic predictions with real-time human verification.

---

## 3. Design Philosophy: The "Quiet UI" Principles

SkyRoute enforces strict anti-clutter constraints to function as a **Quiet Decision Compass**:

* **70/30 Spatial Ratio:** At least 70% of the viewport must remain open, unobstructed weather scene and negative space. UI controls float as minimal, translucent cards anchored to the top (search) and bottom (verdict) edges.
* **Progressive Disclosure:**
  * *Tier 1 (Default View):* Floating destination search bar, 1-sentence Action Verdict, primary weather icon, and active Ground-Truth badge.
  * *Tier 2 (1-Tap Expand):* Origin vs. Destination side-by-side comparison, "Leave-By" optimal window, and Air Quality/Dust advisory.
  * *Tier 3 (Hidden):* Raw humidity percentages, pressure, wind direction degrees, and multi-day tables are **strictly excluded** from the MVP.
* **Adaptive Mood Surfaces:** The weather scene, UI card accents and subtle tint shift based on the dominant environmental state without degrading text contrast (WCAG AA compliant):
  * *Clear / Optimal:* Warm slate & crisp white (`#F8FAFC` surface, `#0F172A` text, `#0284C7` accent).
  * *Rain / Storm Alert:* Cool rain-slate (`#EFF6FF` surface, `#1E3A8A` accent).
  * *Heat / High UV:* Soft amber (`#FFFBEB` surface, `#B45309` accent).
   * *Harmattan / Dust Haze:* Muted ochre/sand (`#FEF3C7` surface, `#92400E` accent).
   * *Cold / Winter / Storm / Fog / Wind:* Dedicated scenes and accents for snow, low temperature, lightning, low visibility and gusts.
* **Plain-Language Translation Rules:** Every metric must map to a human consequence. Never display `"PM10: 285 µg/m³"` alone; display `"Heavy Harmattan dust — wear a mask and close windows"` with the metric tucked in secondary subtext.

---

## 4. Core Functional Requirements (MVP)

### Feature 1: Auto-Location & Fallback Engine
* **Automatic Detection:** On initial mount, invoke `navigator.geolocation.getCurrentPosition()` with `enableHighAccuracy: false` and a `6000ms` timeout for rapid lock.
* **Reverse Geocoding:** Convert acquired `[lat, lon]` into a readable neighborhood/city label via Open-Meteo Geocoding or Nominatim (OSM) fallback.
* **Graceful Fallback:** If the user denies GPS permissions, times out, or uses a desktop browser without location services, seamlessly use a configurable default fallback hub (e.g., Kano, Nigeria `[12.0022, 8.5920]`) and focus the "Set Your Starting Location" input without blocking the UI.

### Feature 2: Instant Weather Scene & Destination Route Comparison
* **Weather Rendering:** A full-viewport animated CSS/SVG scene appears as soon as telemetry resolves — sun, cloud, rain, storm, winter/snow, cold, heat, dust, fog or wind — with no map tiles or secondary visual layers.
* **Instant Continuity:** The last known or cached payload remains visible while refreshing, so the scene changes immediately instead of flashing an empty loading state.
* **Destination Search:** Debounced (`350ms`) autocomplete input querying Open-Meteo Geocoding API (`count=5`).
* **Route Comparison Mode:** Selecting a destination fetches parallel weather/air-quality payloads for both coordinates and updates the Verdict Card with an Origin vs. Destination comparison; no pins, bounds or polylines are rendered.

### Feature 3: Smart Decision & "Leave-By" Verdict Engine
A deterministic rule-based evaluation function (`evaluateVerdict(originData, destData, aqData, communityReports)`) that outputs one primary verdict string and a temporal recommendation:
* **Rain & Commute Logic:**
  * If `precipitation_probability >= 60%` or `precipitation > 0.5mm` within the next 2 hours at Origin or Destination: Output *"Rain expected along your route by [HH:MM]. Leave before [HH:MM] or carry rain gear."*
  * If currently raining (`precipitation > 1.0mm`) but forecast drops `< 20%` within 90 minutes: Output *"Currently raining. Wait until [HH:MM] for a clear travel window."*
* **Heat & UV Exposure Logic:**
  * If `apparent_temperature >= 36°C` or `uv_index >= 8`: Output *"Extreme heat & UV peak until [HH:MM]. Stick to shaded routes and carry water."*
* **Outdoor Chore / Laundry Window Logic (When no destination is set):**
  * Evaluates the next 4 consecutive hours. If `precipitation_probability < 15%`, `wind_speed > 8 km/h`, and `PM10 < 100 µg/m³`: Output *"Clear, breezy window for the next [X] hours — ideal for outdoor chores or drying laundry."*

### Feature 4: Silent Harmattan Dust & Air Quality Guard
* **Dormant by Default:** Air quality UI remains completely hidden when air is clean (`PM10 < 75 µg/m³` and `PM2.5 < 35 µg/m³`) to preserve zero-noise minimalism.
* **Active Guard Trigger:** Automatically activates a high-visibility Dust/Haze Banner inside the Verdict Card when:
  * $PM_{10} \ge 75\ \mu\text{g/m}^3$ (Moderate Dust / Harmattan onset) $\rightarrow$ *"Dusty haze detected. Sensitive groups should limit prolonged outdoor exertion."*
  * $PM_{10} \ge 150\ \mu\text{g/m}^3$ or `dust >= 100 µg/m³` (Heavy Harmattan / Poor Visibility) $\rightarrow$ *"Heavy dust plume active. Wear a mask outdoors and expect reduced road visibility."*

### Feature 5: Full-Stack Community Ground-Truth Pulse
* **Picture Status Reporting:** Users tap a discreet `"Add Sky Status"` pill, take or choose a nature photo, then tag it with one of five standardized conditions at their current GPS pin:
  1. `CLEAR` ("Clear & Calm")
  2. `RAIN` ("Raining Now")
  3. `DUST` ("Heavy Dust / Haze")
  4. `FLOOD` ("Waterlogged / Flooded Road")
  5. `WIND` ("Strong Gusts")
* **Statuses Tab & Viewer:** A bottom-nav **Statuses** tab shows a grid of nearby photo cards with posted time and expiry countdown; tapping a card (or the community badge) opens a full-screen, WhatsApp-style status viewer with progress bars, tap/arrow navigation, and photo metadata. The tab also has a **Post update** action.
* **Hyper-Local Aggregation:** Queries the backend for reports within a `5 km` Haversine bounding box created in the last `30 minutes`.
* **Location-Bound Lifecycle:** A photo status belongs to the area where it was posted. When the app detects the reporter has moved more than `5 km` away (e.g. Kano → Kaduna), it calls `POST /api/v1/reports/leave`, deletes that reporter's out-of-area status, clears cached nearby reports, and adopts the current location's updates. Other people's reports are never deleted.
* **Consensus Badge:** If $\ge 2$ reports match within 30 minutes (or 1 verified recent report within 20 minutes), display a live pulse badge on the Verdict Card (e.g., *"Verified by 3 locals nearby: Raining Now • 12m ago"*).
* **Anti-Spam Rate Limiting:** Enforce IP/session cooldown (1 report per 15 minutes per client) on the Express backend.

---

## 5. Technical Architecture & Data Specification

### System Data Flow Diagram

```text
+-------------------------------------------------------------------------+
|                    CLIENT (React + Vite + WeatherScene)                 |
|                                                                         |
|  [Browser Geolocation] ---> [State Store] <--- [Destination Search]     |
|                                  |                                      |
|          +-----------------------+-----------------------+              |
|          |                       |                       |              |
|          v                       v                       v              |
|  (HTTPS GET)             (HTTPS GET)             (HTTPS GET/POST)       |
+----------|-----------------------|-----------------------|--------------+
           |                       |                       |
           v                       v                       v
+---------------------+ +---------------------+ +-------------------------+
| Open-Meteo Forecast | | Open-Meteo Air Qual | | Node.js + Express API   |
| & Geocoding APIs    | | API (PM10/PM2.5/UV) | | (Render / Railway)      |
| (Keyless / Free)    | | (Keyless / Free)    | +-------------------------+
+---------------------+ +---------------------+             |
                                                            v
                                                +-------------------------+
                                                | SQLite / PostgreSQL DB  |
                                                | Table: sky_reports      |
                                                | (TTL / 60m Auto-Filter) |
                                                +-------------------------+
```

### External Open-Meteo API Endpoints & Required Query Parameters

All external calls require **zero API keys** and return CORS-enabled JSON.

1. **Geocoding Search API**
   * **Endpoint:** `GET https://geocoding-api.open-meteo.com/v1/search`
   * **Params:** `name={query}&count=5&language=en&format=json`
   * **Extracted Fields:** `results[].id`, `name`, `latitude`, `longitude`, `admin1`, `country`

2. **Weather Forecast API** (Called for Origin; called in parallel for Destination when active)
   * **Endpoint:** `GET https://api.open-meteo.com/v1/forecast`
   * **Params:** 
     `latitude={lat}&longitude={lon}&current=temperature_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m&hourly=temperature_2m,precipitation_probability,precipitation,weather_code,uv_index&forecast_days=1&timezone=auto`
   * **Extracted Fields:** `current.*`, next 6 hours slice of `hourly.*`

3. **Air Quality & Harmattan Dust API**
   * **Endpoint:** `GET https://air-quality-api.open-meteo.com/v1/air-quality`
   * **Params:** 
     `latitude={lat}&longitude={lon}&current=pm10,pm2_5,dust,uv_index&timezone=auto`
   * **Extracted Fields:** `current.pm10`, `current.pm2_5`, `current.dust`, `current.uv_index`

### Backend REST API Endpoints

**Base URL:** `/api/v1`

#### 1. `GET /api/v1/reports`
Retrieves active, non-expired community reports near a coordinate pair.
* **Query Parameters:** `lat` (float, required), `lon` (float, required), `radius_km` (float, default `5.0`)
* **Response (`200 OK`):**
```json
{
  "meta": {
    "center": { "lat": 12.0022, "lon": 8.5920 },
    "radius_km": 5,
    "active_count": 2
  },
  "consensus": {
    "condition": "DUST",
    "label": "Heavy Dust / Haze",
    "report_count": 2,
    "latest_timestamp": "2026-11-21T04:45:00.000Z"
  },
  "reports": [
    {
      "id": "rep_89a2c1",
      "condition": "DUST",
      "lat": 12.0051,
      "lon": 8.5902,
      "distance_km": 0.38,
      "created_at": "2026-11-21T04:45:00.000Z"
    }
  ]
}
```

#### 2. `POST /api/v1/reports`
Submits a new picture status with a ground-truth tag.
* **Request Body:**
```json
{
  "condition": "RAIN",
  "lat": 12.0022,
  "lon": 8.5920,
  "photo_data": "data:image/jpeg;base64,..."
}
```
* **Validation Rules:** `condition` must be enum `['CLEAR', 'RAIN', 'DUST', 'FLOOD', 'WIND']`; `lat` in `[-90, 90]`; `lon` in `[-180, 180]`; `photo_data` must be a `data:image/(jpeg|png|webp);base64,...` string under 300 KB.
* **Response (`201 Created`):**
```json
{
  "status": "created",
  "report": {
    "id": "rep_90b4d2",
    "condition": "RAIN",
    "lat": 12.0022,
    "lon": 8.5920,
    "photo_data": "data:image/jpeg;base64,...",
    "created_at": "2026-11-21T04:55:00.000Z",
    "expires_at": "2026-11-21T05:25:00.000Z"
  }
}
```
* **Rate Limit Response (`429 Too Many Requests`):** `{ "error": "Please wait 15 minutes before submitting another report." }`

#### 3. `POST /api/v1/reports/leave`
Deletes the caller's active photo statuses that are outside the new area after travel.
* **Request Body:** `{ "lat": 10.5229, "lon": 7.4403, "radius_km": 5 }`
* **Response (`200 OK`):** `{ "status": "cleared", "deleted_count": 1 }`
* Only rows with the caller's `reporter_hash` are eligible; reports from other people are untouched.

### Database Schema (`sky_reports`)

Designed for compatibility with both SQLite (zero-config local/MVP) and PostgreSQL (production).

```sql
CREATE TABLE sky_reports (
    id TEXT PRIMARY KEY,                  -- UUIDv4 or nanoid
    condition VARCHAR(16) NOT NULL        -- 'CLEAR' | 'RAIN' | 'DUST' | 'FLOOD' | 'WIND'
        CHECK (condition IN ('CLEAR', 'RAIN', 'DUST', 'FLOOD', 'WIND')),
    lat DOUBLE PRECISION NOT NULL,        -- WGS84 Latitude
    lon DOUBLE PRECISION NOT NULL,        -- WGS84 Longitude
    reporter_hash VARCHAR(64) NOT NULL,   -- SHA-256(IP + User-Agent + DailySalt) for privacy-safe rate limiting
    photo_data TEXT,                      -- Compressed JPEG data URL for the 30-minute status
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expires_at TIMESTAMP NOT NULL         -- Set to created_at + 30 minutes
);

CREATE INDEX idx_sky_reports_active ON sky_reports (expires_at, lat, lon);
```

**Staleness & Expiration Rules:**
* **Read Filter:** Every `GET /reports` query appends `WHERE expires_at > CURRENT_TIMESTAMP` so stale weather conditions never pollute active verdicts.
* **Lazy Purge:** Expired rows are deleted on every read/write (`DELETE FROM sky_reports WHERE expires_at <= CURRENT_TIMESTAMP`), so serverless deployments need no cron or long-lived process.

---

## 6. Frontend Component Architecture

```text
src/
├── App.jsx                         # Root layout, global error boundary, adaptive mood theme provider
├── hooks/
│   ├── useGeolocation.js           # Handles browser GPS lock, permissions, and fallback coordinates
│   ├── useWeatherDecision.js       # Parallel fetches Open-Meteo + Backend reports & runs Verdict Engine
│   └── useDebounce.js              # 350ms input debounce for Geocoding search
├── utils/
│   ├── verdictEngine.js            # Pure deterministic rules translating telemetry -> plain-English action
│   └── geoMath.js                  # Haversine distance calculation & map bounds helpers
└── components/
    ├── WeatherScene.jsx            # Full-bleed animated weather visual driven by payload.scene
    ├── SearchOverlay.jsx           # Floating top search pill, Origin override trigger, autocomplete dropdown
    ├── VerdictCard.jsx             # Bottom floating card: Tier 1 headline verdict + Tier 2 expandable drawer
    │   ├── RouteComparison.jsx     # Side-by-side Origin vs. Destination condition & leave-by summary
    │   ├── AirQualityBanner.jsx    # Conditional Harmattan/PM10/UV warning (renders only when thresholds exceeded)
    │   └── CommunityPulseBadge.jsx # Displays active local consensus & opens ReportModal
    └── ReportModal.jsx             # Minimal 1-tap 5-button bottom sheet for submitting sky/road ground-truth
```

**State Management Responsibilities:**
* Keep state centralized in top-level custom hooks (`useGeolocation`, `useWeatherDecision`) inside `App.jsx`—avoid Redux or heavy external state libraries.
* `origin`: `{ lat, lon, label, isFallback }`
* `destination`: `{ lat, lon, label } | null`
* `decisionPayload`: `{ verdictText, actionWindow, moodTheme, scene, originSummary, destSummary, dustAlert, communityConsensus, nearbyReports }`
* `scene`: `{ kind, label, mood }` where `kind` is `sun | cloudy | rain | storm | winter | cold | heat | dust | fog | wind`
* `uiState`: `{ isExpanded, isReportModalOpen, isLoading, errorType }`

---

## 7. Edge Cases, Error Handling & Privacy

* **GPS Permission Denied or Unavailable:**
  * Do not display a blocking error modal. Fall back immediately to default coordinates, render a subtle inline pill inside `SearchOverlay` (*"Using default location • Tap to set yours"*), and disable the 1-tap `"Report Local Sky"` button until the user either grants GPS or manually pins their origin (preventing false geo-reports).
* **Open-Meteo or Backend API Timeout / Offline State:**
  * Set a `5000ms` `AbortController` timeout on all `fetch` calls.
  * If Open-Meteo fails, display cached `localStorage` verdict data if `< 30 minutes` old with a muted timestamp (*"Updated 14m ago • Offline mode"*).
  * If the Express backend (`sky_reports`) is unreachable or cold-starting on Render free tier, fail silently—render the Open-Meteo weather verdict immediately without blocking on community reports.
* **Empty or Ambiguous Geocoding Search:**
   * If `results` is empty or undefined, display *"No matching locations found. Try a nearby city or landmark."* inside the dropdown without clearing the active weather state.
* **Identical or Ultra-Close Origin & Destination (`< 500m`):**
  * Skip the secondary Open-Meteo destination API call (saving bandwidth) and display *"You're already in this zone"* alongside the local verdict.
* **User Privacy & Data Minimization:**
  * Zero user accounts, cookies, or tracking pixels.
  * IP addresses are never stored in plaintext; `reporter_hash` uses a daily rotating salt (`SHA256(ip + userAgent + YYYY-MM-DD)`) strictly for 15-minute spam throttling, making cross-day user tracking mathematically impossible.

---

## 8. Acceptance Criteria & Definition of Done (MVP)

1. **Performance & Load:** Initial page load renders the instant weather scene and local weather verdict in `< 2.5 seconds` on a simulated 4G connection; Lighthouse Performance & Accessibility scores $\ge 90$.
2. **Zero-Noise Compliance:** Default viewport contains zero charts, zero multi-day forecast grids, no map, and $\ge 70\%$ unobstructed weather scene across mobile (`375x812`) and desktop (`1440x900`) viewports.
3. **Zero-Cost Verification:** Application builds and runs end-to-end with zero `.env` API keys required for geocoding, weather, or air quality.
4. **End-to-End Route Verdict:** Selecting a destination fetches destination telemetry and updates the Verdict Card with an accurate Origin vs. Destination comparison; the weather scene continues to represent the dominant local condition.
5. **Full-Stack Persistence Loop:** Submitting a picture status via `POST /api/v1/reports` persists the compressed photo and condition to the database, enforces the 15-minute rate limit on duplicate attempts, immediately surfaces in `GET /api/v1/reports` and the status viewer, and automatically disappears after 30 minutes.