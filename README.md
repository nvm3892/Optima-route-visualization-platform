# Optima Fleet — Delivery Route Dashboard

A Next.js (App Router) + TypeScript + Tailwind CSS route dashboard built for
**Optima Enterprise** — a clean, minimal, white-and-green UI to view and manage
glass delivery routes in an interactive 3D map (Mapbox GL JS), supporting
multiple simultaneous truckers, each with their own color.

Route data is no longer only mocked — a real CSV export from Optima's own
ERP system can be dropped in and rendered immediately, geocoded and grouped
into stops automatically.

## Features

- **Home page** (`/`) — overview of every loaded route (one per trucker),
  with live distance/duration once resolved, and a CSV import entry point
- **Route view** (`/route`) — fullscreen 3D map + collapsible sidebar
- **Multiple simultaneous routes, each in its own color** — import several
  CSVs at once (one per trucker) and see them all on the same map,
  switchable via the route chips at the top of the sidebar
- **CSV import**, auto-detecting two formats — see [CSV Format](#csv-format)
- **Manual stop reordering** — drag any delivery stop up or down in the
  sidebar list to change its sequence
- **Real road-following routes** via the Mapbox Directions API
- Toggleable 3D terrain and 3D building extrusions on a light Mapbox basemap
- **Actual truck icon** (not an arrow) for the live simulation marker, tinted
  to match its route's color, with heading rotation
- **Live truck simulation** — progress bar, km covered/remaining, 1x/4x/12x
  speed controls
- **PDF report export** — a PDF with the route summary, a static map snapshot
  of the *actual resolved driving path*, and a full stop-by-stop table
- Order-details drawer showing every glass line item at a stop (real CSVs
  commonly have several panels per delivery), with a big bold **Doc #-Item #** reference (joined by a dash, since one order
  spans several lines), the width × height and ratio, and the PO, and a **per-cargo note** (e.g. "broken", "wrong glass type") that is
  also printed in the PDF
- **Automatic sequence optimization** — before a route is shown, the app
  compares every possible stop order (Mapbox Matrix API road times) and keeps
  the fastest. Whichever stop is **first is the start and is never moved by the optimizer** (you can drag any stop, including the first, by hand). An "Optimize"
  button re-runs it after manual edits
- Remove a stop (trash icon) or a whole route (X)
- PDF stop table shows Order # (Doc#-Item#) with the PO beneath, Total qty, small-print cargo with sizes, and notes

## Tech Stack

- Next.js 14 (App Router) + TypeScript, Tailwind CSS
- Mapbox GL JS + Directions API + Geocoding API + Static Images API
- Turf.js (route interpolation), Papa Parse (CSV), jsPDF + jspdf-autotable
  (PDF report), @mapbox/polyline (map snapshot encoding), Lucide React (icons)

## Getting Started

```bash
npm install
cp .env.local.example .env.local
# edit .env.local: NEXT_PUBLIC_MAPBOX_TOKEN=pk.your_token
npm run dev
```

Get a free token at https://account.mapbox.com/access-tokens/.
Restrict the token to your app's URLs in Mapbox (Access tokens → URL restrictions).
The step-by-step version of these instructions is in `SETUP-GUIDE.pdf`.
**Stopping the server**: `Ctrl+C`. No Mapbox usage accrues while idle.

## CSV Format

The importer auto-detects which of two shapes a file matches — no manual
setup needed for either.

### Format A — Optima's real ERP export (no lat/lng, multiple rows per stop)

This is the actual export format from Optima's delivery system. **One row =
one glass line item**, not one stop — several rows sharing the same
`Customer Name` + `Delivery Addr/Address1` are automatically grouped into a
single stop with multiple cargo items. There are no coordinate columns, so
every stop's address is **geocoded automatically** via the Mapbox Geocoding
API (this is why import takes a few seconds instead of being instant).

Recognized columns (others are ignored, not rejected):

| Column | Maps to |
|---|---|
| `TruckName` | truck / driver identifier |
| `Delivery Route` | route name |
| `Delivery Route Seq.` | stop sequence (if `0` or blank for every row, stops keep file order — use drag-to-reorder in the sidebar to set it manually) |
| `Customer Name` | stop label / contact name |
| `Delivery Addr/Address1` | street address (**required** — rows without it are skipped) |
| `Delivery Addr/Address3` | city |
| `Delivery Addr/Address4` | state/region |
| `Delivery Addr/Postal-Code` | used to improve geocoding accuracy |
| `Delivery Addr/Phone #` | contact phone |
| `Delivery Date` | ETA |
| `Document #`, `PO #`, `Item #` | shown per line item in the cargo drawer |
| `Item Text` | glass panel description |
| `Item Qty` / `Open Qty for Delivery` | quantity (the latter wins if both present) |
| `Unit Width`, `Unit Length` | shown per line item if present |

There's no depot/origin row in this format, so imported routes start at the
first stop rather than a warehouse — nothing is fabricated for a location
this app doesn't actually have.

### Format B — a simple one-row-per-stop CSV with ready-made coordinates

For systems that already export `lat`/`lng` directly. One row = one stop.
Column names are matched case-insensitively and ignore spaces/underscores, so
`Stop Name`, `stop_name`, and `StopName` all work. First row is the depot
unless a row sets `isDepot=true`.

| Column | Required |
|---|---|
| `lat`, `lng` | **yes** |
| `sequence`, `label`, `isDepot`, `routeName`, `driverName`, `truckId` | no |
| `address`, `city`, `region`, `country`, `eta`, `status` | no |
| `glassType`, `dimensions`, `weightLbs`, `panelCount`, `packagingNotes`, `contactName`, `contactPhone` | no |

Every uploaded route gets its own color automatically — no color column
needed for either format.

## Project Structure

```
context/
  RoutesContext.tsx   # Shared state: loaded routes, active route, CSV import, resolved directions data
app/
  page.tsx            # Home — overview of all loaded routes + CSV import
  route/page.tsx      # Map dashboard, reads from RoutesContext
  layout.tsx          # Root layout, wraps the app in RoutesProvider
components/
  map/
    MapView.tsx         # Multi-route lines/markers, terrain, buildings, Mapbox lifecycle
    MapControls.tsx     # Terrain/buildings/reset overlay buttons
    SimulationPanel.tsx # Progress bar, speed controls
    TruckMarker.tsx      # Truck-shaped marker, tinted per route
  sidebar/
    Sidebar.tsx              # Route switcher chips, CSV import
    RouteSummary.tsx         # Distance / duration / stop count + PDF export
    StopList.tsx             # Drag-to-reorder stop sequence
    OrderDetailsDrawer.tsx   # Cargo (single order or multi line-item) + contact
  ui/
    Badge.tsx, velaris.tsx
types/route.ts        # Route, Stop, GlassOrderDetails, GlassLineItem, Coordinate
data/mockRoute.ts      # Sample Toronto -> US Midwest glass delivery run
hooks/useTruckSimulation.ts
lib/
  csv.ts                 # Auto-detecting CSV -> Route parser (both formats)
  geocoding.ts             # Mapbox Geocoding API client
  directions.ts            # Mapbox Directions API client
  pdfReport.ts              # PDF report generator
  routeColors.ts            # Per-route color palette
  mapConfig.ts, utils.ts
```

## Notes

- Drag-to-reorder uses plain HTML5 drag events — works with a mouse; touch
  support would need a library like `dnd-kit` as a follow-up.
- The live truck simulation runs for whichever route is active in the
  sidebar. Every loaded route's line and stops are always visible on the map.
- Geocoding runs client-side with the same public Mapbox token as the map —
  free tier includes 100,000 requests/month.
- If a real Optima export has columns beyond what's listed above (e.g. extra
  dimension fields), they're currently ignored rather than erroring — extend
  the alias table in `lib/csv.ts` to pick them up.

## Full setup guide

See `SETUP-GUIDE.pdf` (in this folder) for a step-by-step install and usage
tutorial aimed at non-developers.
