// Live Current Mile locations from Overlook: a public JSON snapshot on load, then a GraphQL
// subscription that replaces the whole list on every result. See Overlook's integration notes.
import { createClient } from "graphql-ws";

export const FEED_URL = "https://api.overlookcms.com/v1/public/rangeway/locations";
export const SOCKET_URL = "wss://api.overlookcms.com/v1/graphql";
export const SAMPLE_URL = "/locations/sample.json";
export const MAPBOX_TOKEN =
  "pk.eyJ1IjoiemFrLXdpbm5pY2siLCJhIjoiY214ODV0Yng3MDZhcjJ5cTRnc3Y0amJ1dSJ9.gVQCn5GT-zHEyY2c_B3sqw";

export type Format = "trailhead" | "waystation" | "basecamp";
export type StallState = "available" | "occupied" | "unavailable" | "unknown";

export interface Tariff {
  currency: string | null;
  pricePerKwh: number | null;
  pricePerMin: number | null;
  pricePerSession: number | null;
  idlePricePerMin: number | null;
  idleGraceMinutes: number | null;
  taxRate: number | null;
}

export interface Connector {
  number: number;
  type: string | null;
  maximumPowerWatts: number | null;
  status: string | null;
  statusReportedAt: string | null;
  tariff: Tariff | null;
}

export interface Evse {
  number: number;
  state: StallState;
  connectors: Connector[];
}

export interface Station {
  number: number;
  evses: Evse[];
}

export interface Hours {
  twentyfourSeven?: boolean;
  regularHours?: { weekday: number; periodBegin: string; periodEnd: string }[] | null;
}

export interface Site {
  locationId: number;
  name: string;
  address: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  longitude: number | null;
  latitude: number | null;
  timeZone: string;
  openingHours: Hours | null;
  facilities: string[] | null;
  format: Format | null;
  slug: string | null;
  photos: string[] | null;
  comingSoon: boolean;
  chargers: Station[];
  availableCount: number;
  occupiedCount: number;
  unavailableCount: number;
  unknownCount: number;
  totalCount: number;
  lastChargerMessageAt: string | null;
}

export interface Snapshot {
  sites: Site[];
  /** When the data was made: the HTTP Date header, or the browser's receipt time for socket results. */
  at: Date;
  source: "live" | "sample";
  /** The live connection dropped after data arrived; availability may be out of date. */
  stale: boolean;
}

const SUBSCRIPTION = `subscription RangewayLocations {
  locations: RangewayLiveSites(order_by: [{ name: asc }, { locationId: asc }]) {
    locationId name address city state postalCode country longitude latitude timeZone
    openingHours facilities format slug photos comingSoon chargers
    availableCount occupiedCount unavailableCount unknownCount totalCount lastChargerMessageAt
  }
}`;

/**
 * Loads the snapshot, then keeps the list current over the socket. `?source=sample` reads the
 * synthetic sample instead, for offline checks of the layout.
 */
export function watchSites(onChange: (snapshot: Snapshot) => void, onError: () => void) {
  const forced = new URLSearchParams(location.search).get("source");
  let current: Snapshot | null = null;
  let socketWon = false;

  const emit = (next: Snapshot) => {
    current = next;
    onChange(next);
  };

  const loadSample = async () => {
    const res = await fetch(SAMPLE_URL, { credentials: "omit" });
    const body = (await res.json()) as { locations: Site[] };
    if (!socketWon) emit({ sites: body.locations, at: new Date(), source: "sample", stale: false });
  };

  if (forced === "sample") {
    loadSample();
    return;
  }

  fetch(FEED_URL, { credentials: "omit" })
    .then(async (res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const body = (await res.json()) as { locations: Site[] };
      const date = res.headers.get("Date");
      if (!socketWon) emit({ sites: body.locations, at: date ? new Date(date) : new Date(), source: "live", stale: false });
    })
    .catch(() => {
      if (!socketWon && !current) onError();
    });

  const client = createClient({
    url: SOCKET_URL,
    lazy: false,
    retryAttempts: Infinity,
    shouldRetry: () => true,
    on: {
      closed: () => {
        if (current && current.source === "live" && !current.stale) emit({ ...current, stale: true });
      },
    },
  });

  const subscribe = () => {
    client.subscribe<{ locations: Site[] }>(
      { query: SUBSCRIPTION },
      {
        next: (result) => {
          if (!result.data) return;
          socketWon = true;
          emit({ sites: result.data.locations, at: new Date(), source: "live", stale: false });
        },
        // A GraphQL error ends the subscription without a reconnect; try again shortly.
        error: () => setTimeout(subscribe, 30_000),
        complete: () => {},
      },
    );
  };
  subscribe();
}

/** Reloads an open page after a new build is published, so code and layout changes reach it. */
export function reloadOnNewBuild(buildId: string) {
  const check = async () => {
    if (document.visibilityState !== "visible") return;
    try {
      const res = await fetch("/build.json", { cache: "no-store" });
      const { id } = (await res.json()) as { id: string };
      if (id && id !== buildId) location.reload();
    } catch {
      // Offline or between deploys: check again next time.
    }
  };
  setInterval(check, 5 * 60_000);
  document.addEventListener("visibilitychange", check);
}

// ---------- formatting ----------

// Overlook still keys formats by their original names; these are the page slugs on this site.
export const FORMAT_SLUG: Record<Format, string> = { trailhead: "grove", waystation: "pavilion", basecamp: "reserve" };

export const FORMAT_LABEL: Record<Format, string> = {
  trailhead: "Grove",
  waystation: "Pavilion",
  basecamp: "Reserve",
};

export const esc = (value: unknown) =>
  String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export const siteKey = (site: Site) => site.slug ?? String(site.locationId);
export const siteHref = (site: Site) => `/location/?site=${encodeURIComponent(siteKey(site))}`;
export const findSite = (sites: Site[], key: string) =>
  sites.find((s) => s.slug === key || String(s.locationId) === key) ?? null;

export const place = (site: Site) => [site.city, site.state].filter(Boolean).join(", ");
export const fullAddress = (site: Site) =>
  [site.address, [site.city, [site.state, site.postalCode].filter(Boolean).join(" ")].filter(Boolean).join(", ")]
    .filter(Boolean)
    .join(", ");

export const hasPin = (site: Site) => Number.isFinite(site.latitude) && Number.isFinite(site.longitude);

const PIN_HEX: Record<Format, string> = { trailhead: "F4A855", waystation: "3E8E8A", basecamp: "C8553D" };

/** A Mapbox static map of the site with a pin in its format color, light or dark. */
export function staticMapUrl(site: Site, opts: { width: number; height: number; zoom: number; dark: boolean }) {
  const ll = `${site.longitude},${site.latitude}`;
  const pin = site.format ? PIN_HEX[site.format] : opts.dark ? "F5EBDD" : "282A29";
  const style = opts.dark ? "dark-v11" : "light-v11";
  return `https://api.mapbox.com/styles/v1/mapbox/${style}/static/pin-l+${pin}(${ll})/${ll},${opts.zoom},0/${opts.width}x${opts.height}@2x?access_token=${MAPBOX_TOKEN}&attribution=false&logo=false`;
}

export function directionsUrl(site: Site) {
  const to = site.address ? fullAddress(site) : `${site.latitude},${site.longitude}`;
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(to)}`;
}

export type Availability =
  | { kind: "coming-soon"; label: string }
  | { kind: "unknown"; label: string }
  | { kind: "known"; label: string; available: number; total: number; unknown: number };

export function availability(site: Site): Availability {
  if (site.comingSoon) return { kind: "coming-soon", label: "Coming Soon" };
  if (site.totalCount === 0 || site.unknownCount >= site.totalCount) {
    return { kind: "unknown", label: "Availability unavailable" };
  }
  return {
    kind: "known",
    label: "Chargers Available",
    available: site.availableCount,
    total: site.totalCount,
    unknown: site.unknownCount,
  };
}

export const connectors = (site: Site) => site.chargers.flatMap((s) => s.evses.flatMap((e) => e.connectors));

export function maxPowerKw(site: Site) {
  const watts = connectors(site)
    .map((c) => c.maximumPowerWatts)
    .filter((w): w is number => typeof w === "number" && w > 0);
  return watts.length ? Math.round(Math.max(...watts) / 1000) : null;
}

export const money = (amount: number, currency: string | null) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: currency || "USD", minimumFractionDigits: 2 }).format(amount);

const tariffKey = (t: Tariff | null) => JSON.stringify(t);

/** The one tariff every connector shares, or null when they differ or none is set. */
export function sharedTariff(site: Site): Tariff | null {
  const all = connectors(site).map((c) => c.tariff);
  if (!all.length || !all[0]) return null;
  return all.every((t) => tariffKey(t) === tariffKey(all[0])) ? all[0] : null;
}

/** "$0.48/kWh", or "From $0.45/kWh" when connectors are priced differently. */
export function energyPrice(site: Site) {
  const rates = connectors(site)
    .map((c) => c.tariff)
    .filter((t): t is Tariff => !!t && typeof t.pricePerKwh === "number");
  if (!rates.length) return null;
  const low = rates.reduce((a, b) => (b.pricePerKwh! < a.pricePerKwh! ? b : a));
  const varies = rates.some((t) => t.pricePerKwh !== low.pricePerKwh);
  return `${varies ? "From " : ""}${money(low.pricePerKwh!, low.currency)}/kWh`;
}

/** Each configured rate as a label and value; null amounts are left out. */
export function tariffRows(t: Tariff): [string, string][] {
  const rows: [string, string][] = [];
  if (t.pricePerKwh != null) rows.push(["Energy", `${money(t.pricePerKwh, t.currency)} per kWh`]);
  if (t.pricePerMin != null) rows.push(["Time", `${money(t.pricePerMin, t.currency)} per minute`]);
  if (t.pricePerSession != null) rows.push(["Session fee", t.pricePerSession === 0 ? "None" : money(t.pricePerSession, t.currency)]);
  if (t.idlePricePerMin != null) {
    const grace = t.idleGraceMinutes ? ` after ${t.idleGraceMinutes} minutes` : "";
    rows.push(["Idle fee", `${money(t.idlePricePerMin, t.currency)} per minute${grace}`]);
  }
  if (t.taxRate != null && t.taxRate > 0) rows.push(["Tax", `${t.taxRate}%`]);
  return rows;
}

export const STALL_LABEL: Record<StallState, string> = {
  available: "Available",
  occupied: "Occupied",
  unavailable: "Unavailable",
  unknown: "Not reporting",
};

const FACILITY_LABEL: Record<string, string> = { Wifi: "Wi-Fi", WIFI: "Wi-Fi", ParkingLot: "Parking", PARKING_LOT: "Parking" };
export function facilityLabel(value: string) {
  if (FACILITY_LABEL[value]) return FACILITY_LABEL[value];
  const words = value.includes("_") ? value.toLowerCase().split("_") : value.split(/(?=[A-Z])/).map((w) => w.toLowerCase());
  const text = words.join(" ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const clock = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  const d = new Date(2000, 0, 1, h, m);
  return d.toLocaleTimeString("en-US", { hour: "numeric", minute: m ? "2-digit" : undefined });
};
/** Opening hours as display rows, or null when Overlook has none. Weekday 1 is Monday. */
export function hoursRows(hours: Hours | null): [string, string][] | null {
  if (!hours) return null;
  if (hours.twentyfourSeven) return [["Every day", "Open 24 hours"]];
  if (!hours.regularHours?.length) return null;
  return DAYS.map((day, i) => {
    const periods = hours.regularHours!.filter((p) => p.weekday === i + 1);
    return [day, periods.length ? periods.map((p) => `${clock(p.periodBegin)} to ${clock(p.periodEnd)}`).join(", ") : "Closed"];
  });
}

export const timeOfDay = (d: Date) => d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });

export function updatedText(s: Snapshot) {
  if (s.source === "sample") return "Sample data";
  if (s.stale) return `Live status paused at ${timeOfDay(s.at)}. Reconnecting.`;
  return `Updated ${timeOfDay(s.at)}`;
}
