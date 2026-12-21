import { Route, Stop } from "@/types/route";
import { colorForRouteIndex } from "@/lib/routeColors";

/**
 * Sample route: a cross-border architectural glass delivery run originating
 * in Toronto, ON and delivering tempered/laminated glass panels to fabricators
 * and job sites across the Great Lakes corridor into the US Midwest.
 *
 * Replace this module with a fetch to your real routing/optimization service.
 * As long as the returned shape matches `Route`, nothing else in the app changes.
 */

// Pinned to a fixed timestamp rather than `new Date()` at module load. This
// module runs once during SSR and once again during client hydration — if a
// second ticks over between those two evaluations, computed ETAs could differ
// and cause a hydration mismatch. Swap this for real dispatch data later.
const ROUTE_START = new Date("2026-01-01T19:00:00Z");
function etaFromNow(minutesFromNow: number): string {
  return new Date(ROUTE_START.getTime() + minutesFromNow * 60_000).toISOString();
}

export const mockStops: Stop[] = [
  {
    id: "depot",
    sequence: 0,
    isDepot: true,
    label: "Depot",
    address: "45 Glassworks Ave",
    city: "Toronto",
    region: "ON",
    country: "CA",
    lat: 43.6532,
    lng: -79.3832,
    etaISO: etaFromNow(0),
    status: "completed",
  },
  {
    id: "stop-1",
    sequence: 1,
    isDepot: false,
    label: "Stop 1",
    address: "1220 Niagara St",
    city: "Buffalo",
    region: "NY",
    country: "US",
    lat: 42.8864,
    lng: -78.8784,
    etaISO: etaFromNow(95),
    status: "completed",
    order: {
      orderId: "GL-10432",
      glassType: "Tempered Low-E Insulated Unit",
      dimensions: '84in x 46in x 1in',
      weightLbs: 210,
      panelCount: 6,
      packagingNotes: "A-frame crate, foam edge protectors, glass-side markers up.",
      contactName: "Marcus Feld",
      contactPhone: "+1 (716) 555-0148",
    },
  },
  {
    id: "stop-2",
    sequence: 2,
    isDepot: false,
    label: "Stop 2",
    address: "3040 W 25th St",
    city: "Erie",
    region: "PA",
    country: "US",
    lat: 42.1292,
    lng: -80.0851,
    etaISO: etaFromNow(190),
    status: "en-route",
    order: {
      orderId: "GL-10433",
      glassType: "Laminated Safety Glass",
      dimensions: '60in x 36in x 0.5in',
      weightLbs: 95,
      panelCount: 4,
      packagingNotes: "Vertical shipping rack, do not stack, fragile both sides.",
      contactName: "Rina Solis",
      contactPhone: "+1 (814) 555-0117",
    },
  },
  {
    id: "stop-3",
    sequence: 3,
    isDepot: false,
    label: "Stop 3",
    address: "9800 Detroit Ave",
    city: "Cleveland",
    region: "OH",
    country: "US",
    lat: 41.4993,
    lng: -81.6944,
    etaISO: etaFromNow(300),
    status: "pending",
    order: {
      orderId: "GL-10434",
      glassType: "Curved Architectural Glass",
      dimensions: '96in x 52in x 1.25in',
      weightLbs: 340,
      panelCount: 3,
      packagingNotes: "Custom curved crate, requires two-person unload, crane assist recommended.",
      contactName: "David Ochoa",
      contactPhone: "+1 (216) 555-0199",
    },
  },
  {
    id: "stop-4",
    sequence: 4,
    isDepot: false,
    label: "Stop 4",
    address: "412 Smithfield St",
    city: "Pittsburgh",
    region: "PA",
    country: "US",
    lat: 40.4406,
    lng: -79.9959,
    etaISO: etaFromNow(430),
    status: "pending",
    order: {
      orderId: "GL-10435",
      glassType: "Frosted Privacy Panel",
      dimensions: '72in x 40in x 0.75in',
      weightLbs: 150,
      panelCount: 8,
      packagingNotes: "Stackable crate, max 4 panels per layer, foam interleaved.",
      contactName: "Alyssa Chen",
      contactPhone: "+1 (412) 555-0164",
    },
  },
  {
    id: "stop-5",
    sequence: 5,
    isDepot: false,
    label: "Stop 5",
    address: "2211 W Fort St",
    city: "Detroit",
    region: "MI",
    country: "US",
    lat: 42.3314,
    lng: -83.0458,
    etaISO: etaFromNow(560),
    status: "pending",
    order: {
      orderId: "GL-10436",
      glassType: "Tempered Storefront Glass",
      dimensions: '108in x 60in x 1in',
      weightLbs: 410,
      panelCount: 2,
      packagingNotes: "Oversized load, escort vehicle required, unload via A-frame dolly.",
      contactName: "Jorge Villanueva",
      contactPhone: "+1 (313) 555-0182",
    },
  },
];

export const mockRoute: Route = {
  id: "route-8821",
  name: "Great Lakes Corridor Run",
  driverName: "Sam Okafor",
  truckId: "TRK-204",
  stops: mockStops,
  totalDistanceKm: 682,
  totalDurationMin: 560,
  color: colorForRouteIndex(0),
};
