import { SearchResult, LiveJourney, Station } from '@/types/train';
import { env } from '@/config/env';
import { searchLocalTrains, TRAINS_DB } from '@/lib/trains-db';

const RR_BASE = 'https://api.railradar.in/v1';

function rrHeaders() {
  return {
    Authorization: `Bearer ${env.RAILRADAR_API_KEY}`,
    'Content-Type': 'application/json',
  };
}

function extractErrorMessage(json: any): string {
  if (!json) return 'Unknown error';
  if (json.error?.message) return `${json.error.code || 'ERROR'}: ${json.error.message}`;
  if (typeof json.error === 'string') return json.error;
  if (json.message) return json.message;
  return 'Unknown API error';
}

/**
 * Fetch wrapper with a 25-second timeout for RailRadar live Indian Railways endpoints.
 */
async function rrFetch(url: string, options?: RequestInit): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 25000);

  try {
    const res = await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: { ...rrHeaders(), ...(options?.headers || {}) },
    });
    return res;
  } finally {
    clearTimeout(timeoutId);
  }
}

// ─── Master In-Memory Lookup Cache ──────────────────────────────────────────
let cachedLookupMap: Record<string, string> | null = null;
let lastLookupFetch = 0;
const LOOKUP_TTL_MS = 60 * 60 * 1000; // 1 hour

async function getMasterTrainLookup(): Promise<Record<string, string>> {
  const now = Date.now();
  if (cachedLookupMap && now - lastLookupFetch < LOOKUP_TTL_MS) {
    return cachedLookupMap;
  }

  try {
    const res = await rrFetch(`${RR_BASE}/lookup/trains`);
    if (res.ok) {
      const json = await res.json();
      if (json.success && json.data) {
        cachedLookupMap = json.data;
        lastLookupFetch = now;
        return cachedLookupMap!;
      }
    }
  } catch (err: any) {
    console.warn('[getMasterTrainLookup] Lookup fetch failed, using fallback static DB:', err.message);
  }

  // Fallback to static DB dictionary if network is unavailable
  const fallbackMap: Record<string, string> = {};
  for (const t of TRAINS_DB) {
    fallbackMap[t.number] = t.name;
  }
  return fallbackMap;
}

// ─── Type helpers for RailRadar raw API shapes ─────────────────────────────

interface RRStation {
  code: string;
  name: string;
  lat: number;
  lng: number;
}

interface RRTrainDetail {
  number: string;
  name: string;
  type?: string;
  category?: string;
  source: RRStation;
  destination: RRStation;
  runDays?: string[];
  distance?: number;
  duration?: number;
  avgSpeed?: number;
  maxSpeed?: number;
  totalHalts?: number;
  coachPosition?: string;
}

interface RRRouteStop {
  sequence: number;
  station?: RRStation;
  stationCode?: string;
  stationName?: string;
  isHalt?: boolean;
  platform?: string;
  arrival?: string;
  departure?: string;
  scheduledArrival?: string;
  scheduledDeparture?: string;
  actualArrival?: string;
  actualDeparture?: string;
  delayArrival?: number;
  delayDeparture?: number;
  distance?: number;
  status?: string;
}

interface RRLiveResponse {
  trainNumber: string;
  trainName: string;
  startDate: string;
  lastUpdatedAt: string;
  status: string;
  train: RRTrainDetail;
  isLive?: boolean;
  trackingMode?: string;
  currentLocation?: {
    stationCode?: string;
    stationName?: string;
    sequence?: number;
    status?: string;
    isHalt?: boolean;
    isActualPosition?: boolean;
    distanceFromOriginKm?: number;
    lat?: number;
    lng?: number;
    speedKmh?: number;
    delayMinutes?: number;
  };
  nextHalt?: {
    stationCode: string;
    stationName: string;
    sequence: number;
    distance: number;
  };
  delayMinutes?: number;
  route: RRRouteStop[];
}

function normaliseStatus(status: string): LiveJourney['status'] {
  switch ((status || '').toLowerCase()) {
    case 'running':
    case 'active':
    case 'in-transit':
      return 'running';
    case 'not-started':
    case 'not_started':
    case 'scheduled':
      return 'not_started';
    case 'completed':
    case 'arrived':
      return 'completed';
    case 'cancelled':
      return 'cancelled';
    default:
      return 'running';
  }
}

function parseTime(val?: string): string | undefined {
  if (!val) return undefined;
  if (val.includes('T')) {
    try {
      return new Date(val).toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
        timeZone: 'Asia/Kolkata',
      });
    } catch {
      return val.slice(11, 16);
    }
  }
  return val;
}

function interpolatePolyline(coords: [number, number][], pct: number): [number, number] {
  if (!coords || coords.length === 0) return [77.2194, 28.643];
  if (coords.length === 1 || pct <= 0) return coords[0];
  if (pct >= 100) return coords[coords.length - 1];

  const distances: number[] = [0];
  let totalDist = 0;
  for (let i = 1; i < coords.length; i++) {
    const [lng1, lat1] = coords[i - 1];
    const [lng2, lat2] = coords[i];
    const dx = lng2 - lng1;
    const dy = lat2 - lat1;
    const dist = Math.sqrt(dx * dx + dy * dy);
    totalDist += dist;
    distances.push(totalDist);
  }

  if (totalDist === 0) return coords[0];

  const targetDist = (pct / 100) * totalDist;
  for (let i = 1; i < coords.length; i++) {
    if (distances[i] >= targetDist) {
      const segStartDist = distances[i - 1];
      const segLen = distances[i] - segStartDist;
      const t = segLen > 0 ? (targetDist - segStartDist) / segLen : 0;
      const [lng1, lat1] = coords[i - 1];
      const [lng2, lat2] = coords[i];
      return [lng1 + t * (lng2 - lng1), lat1 + t * (lat2 - lat1)];
    }
  }
  return coords[coords.length - 1];
}

function normaliseRouteStop(stop: RRRouteStop, stationMap: Map<string, RRStation>): Station {
  const stCode = stop.stationCode || stop.station?.code || '';
  const stInfo = stationMap.get(stCode) || stop.station;

  let stStatus: Station['status'] = 'upcoming';
  const raw = (stop.status || '').toLowerCase();
  if (raw === 'departed' || raw === 'passed' || raw === 'arrived') stStatus = 'passed';
  else if (raw === 'at-station' || raw === 'current') stStatus = 'current';
  else stStatus = 'upcoming';

  const scheduledArr = parseTime(stop.scheduledArrival || stop.arrival) || '--:--';
  const scheduledDep = parseTime(stop.scheduledDeparture || stop.departure) || '--:--';
  const actualArr = parseTime(stop.actualArrival);
  const actualDep = parseTime(stop.actualDeparture);

  return {
    code: stCode,
    name: stop.stationName || stop.station?.name || stCode,
    lat: stInfo?.lat ?? 0,
    lng: stInfo?.lng ?? 0,
    scheduledArrival: scheduledArr,
    scheduledDeparture: scheduledDep,
    actualArrival: actualArr,
    actualDeparture: actualDep,
    delayMinutes: stop.delayArrival ?? stop.delayDeparture ?? 0,
    distanceKm: Math.round(stop.distance || 0),
    status: stStatus,
    platform: stop.platform,
  };
}

export async function fetchRouteGeometry(trainNumber: string): Promise<[number, number][] | undefined> {
  try {
    const res = await rrFetch(`${RR_BASE}/trains/${trainNumber}/route`);
    if (!res.ok) return undefined;
    const json = await res.json();
    if (!json.success) return undefined;
    const coords: [number, number][] | undefined = json?.data?.geojson?.geometry?.coordinates;
    if (coords && coords.length > 300) {
      const step = Math.ceil(coords.length / 300);
      return coords.filter((_, i) => i % step === 0);
    }
    return coords;
  } catch {
    return undefined;
  }
}

/**
 * Fetch static train details and timetable from RailRadar when /live is inactive or not yet started.
 */
async function fetchTrainDetails(trainNumber: string): Promise<{ train: RRTrainDetail; route: RRRouteStop[] } | null> {
  try {
    const res = await rrFetch(`${RR_BASE}/trains/${trainNumber}`);
    if (!res.ok) return null;
    const json = await res.json();
    if (!json.success || !json.data?.train) return null;
    return {
      train: json.data.train,
      route: json.data.route || [],
    };
  } catch {
    return null;
  }
}

function buildJourneyFromDetails(
  trainNumber: string,
  details: { train: RRTrainDetail; route: RRRouteStop[] },
  routeGeo?: [number, number][]
): LiveJourney {
  const train = details.train;
  const rawStops = details.route || [];

  const stationMap = new Map<string, RRStation>();
  if (train.source) stationMap.set(train.source.code, train.source);
  if (train.destination) stationMap.set(train.destination.code, train.destination);

  for (const s of rawStops) {
    if (s.station?.code && s.station.lat && s.station.lng) {
      stationMap.set(s.station.code, s.station);
    }
  }

  // Filter to halt stations + origin + destination for clear journey timeline
  const relevantStops = rawStops.filter((s) => s.isHalt || s.stationCode || s.station?.code);
  const totalDistanceKm = Math.round(train.distance || relevantStops[relevantStops.length - 1]?.distance || 0);

  const stations = relevantStops.map((s, idx) => {
    const st = normaliseRouteStop(s, stationMap);
    if ((!st.lat || !st.lng) && routeGeo && routeGeo.length >= 2 && totalDistanceKm > 0) {
      const pct = Math.min(100, Math.max(0, (st.distanceKm / totalDistanceKm) * 100));
      const [lng, lat] = interpolatePolyline(routeGeo, pct);
      st.lat = lat;
      st.lng = lng;
    } else if (idx === 0 && train.source?.lat) {
      st.lat = train.source.lat;
      st.lng = train.source.lng;
    } else if (idx === relevantStops.length - 1 && train.destination?.lat) {
      st.lat = train.destination.lat;
      st.lng = train.destination.lng;
    }
    return st;
  });

  // Calculate current timetable status based on current IST time
  const now = new Date();
  const istString = now.toLocaleTimeString('en-IN', { hour12: false, timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' });
  const [currHour, currMin] = istString.split(':').map(Number);
  const nowMins = currHour * 60 + currMin;

  const firstDep = stations[0]?.scheduledDeparture || '00:00';
  const [depH, depM] = firstDep.split(':').map(Number);
  const depTotalMins = (depH || 0) * 60 + (depM || 0);

  const lastArr = stations[stations.length - 1]?.scheduledArrival || '23:59';
  const [arrH, arrM] = lastArr.split(':').map(Number);
  const arrTotalMins = (arrH || 0) * 60 + (arrM || 0);

  let status: LiveJourney['status'] = 'not_started';
  if (nowMins > depTotalMins && (arrTotalMins < depTotalMins || nowMins < arrTotalMins)) {
    status = 'running';
  } else if (arrTotalMins >= depTotalMins && nowMins >= arrTotalMins) {
    status = 'completed';
  }

  // Estimate progress along the stations
  let currentStation = stations[0];
  let previousStation: Station | undefined = undefined;
  let nextStation = stations[1] || stations[0];

  if (status === 'running') {
    for (let i = 0; i < stations.length; i++) {
      const st = stations[i];
      const [sh, sm] = (st.scheduledDeparture || st.scheduledArrival || '00:00').split(':').map(Number);
      const stMins = (sh || 0) * 60 + (sm || 0);
      if (nowMins >= stMins) {
        st.status = 'passed';
        previousStation = st;
        currentStation = stations[Math.min(i + 1, stations.length - 1)];
        nextStation = stations[Math.min(i + 2, stations.length - 1)];
      } else {
        st.status = 'upcoming';
      }
    }
  } else if (status === 'completed') {
    stations.forEach((s) => (s.status = 'passed'));
    currentStation = stations[stations.length - 1];
  } else {
    // not started
    stations.forEach((s, i) => (s.status = i === 0 ? 'current' : 'upcoming'));
  }

  const coveredKm = status === 'completed' ? totalDistanceKm : currentStation?.distanceKm || 0;
  const remainingKm = Math.max(0, totalDistanceKm - coveredKm);
  const completion = totalDistanceKm > 0 ? Math.min(100, (coveredKm / totalDistanceKm) * 100) : 0;

  let trainLat = currentStation?.lat || train.source.lat;
  let trainLng = currentStation?.lng || train.source.lng;
  if (routeGeo && routeGeo.length >= 2) {
    const [lng, lat] = interpolatePolyline(routeGeo, completion);
    trainLng = lng;
    trainLat = lat;
  }

  return {
    trainId: train.number,
    number: train.number,
    name: train.name,
    origin: { code: train.source.code, name: train.source.name },
    destination: { code: train.destination.code, name: train.destination.name },
    currentLocation: {
      lat: trainLat,
      lng: trainLng,
      heading: 45,
      speedKmh: status === 'running' ? Math.round(train.avgSpeed || 75) : 0,
      isMoving: status === 'running',
    },
    status,
    delayMinutes: 0,
    speedKmh: status === 'running' ? Math.round(train.avgSpeed || 75) : 0,
    distanceCoveredKm: coveredKm,
    remainingDistanceKm: remainingKm,
    totalDistanceKm,
    completionPercentage: Math.round(completion * 10) / 10,
    lastUpdated: new Date().toISOString(),
    ETA: nextStation?.scheduledArrival
      ? `${nextStation.name} at ${nextStation.scheduledArrival}`
      : 'On Schedule',
    previousStation,
    currentStation,
    nextStation,
    stations,
    routeGeometry: routeGeo,
  };
}

function normaliseLiveResponse(
  raw: RRLiveResponse,
  routeGeo?: [number, number][],
  detailedStationMap?: Map<string, RRStation>
): LiveJourney {
  const train = raw.train;

  const stationMap = new Map<string, RRStation>();
  if (train.source) stationMap.set(train.source.code, train.source);
  if (train.destination) stationMap.set(train.destination.code, train.destination);
  if (detailedStationMap) {
    detailedStationMap.forEach((v, k) => stationMap.set(k, v));
  }

  const rawStops = raw.route || [];
  const relevantStops = rawStops.filter((s) => s.isHalt || s.stationCode || s.station?.code);
  const totalDistanceKm = Math.round(train.distance || relevantStops[relevantStops.length - 1]?.distance || 0);

  const stations = relevantStops.map((s, idx) => {
    const st = normaliseRouteStop(s, stationMap);
    // Interpolate coordinates along routeGeo if missing
    if ((!st.lat || !st.lng) && routeGeo && routeGeo.length >= 2 && totalDistanceKm > 0) {
      const pct = Math.min(100, Math.max(0, (st.distanceKm / totalDistanceKm) * 100));
      const [lng, lat] = interpolatePolyline(routeGeo, pct);
      st.lat = lat;
      st.lng = lng;
    } else if (idx === 0 && train.source?.lat) {
      st.lat = train.source.lat;
      st.lng = train.source.lng;
    } else if (idx === relevantStops.length - 1 && train.destination?.lat) {
      st.lat = train.destination.lat;
      st.lng = train.destination.lng;
    }
    return st;
  });

  const currentStation = stations.find((s) => s.status === 'current') ||
    stations.find((s) => s.code === raw.currentLocation?.stationCode);
  const previousStation = [...stations].reverse().find((s) => s.status === 'passed');
  const nextStation = stations.find((s) => s.status === 'upcoming');

  const coveredKm = Math.round(
    raw.currentLocation?.distanceFromOriginKm ??
    currentStation?.distanceKm ??
    previousStation?.distanceKm ??
    0
  );
  const remainingKm = Math.max(0, totalDistanceKm - coveredKm);
  const completion = totalDistanceKm > 0 ? Math.min(100, (coveredKm / totalDistanceKm) * 100) : 0;

  // Determine train position
  let trainLat = raw.currentLocation?.lat;
  let trainLng = raw.currentLocation?.lng;

  if (!trainLat || !trainLng) {
    if (currentStation && currentStation.lat && currentStation.lng) {
      trainLat = currentStation.lat;
      trainLng = currentStation.lng;
    } else if (routeGeo && routeGeo.length >= 2) {
      const [lng, lat] = interpolatePolyline(routeGeo, completion);
      trainLng = lng;
      trainLat = lat;
    } else {
      trainLat = train.source?.lat || 28.6139;
      trainLng = train.source?.lng || 77.2090;
    }
  }

  const speedKmh = raw.currentLocation?.speedKmh ?? (raw.status === 'running' ? Math.round(train.avgSpeed || 75) : 0);

  const etaStr = nextStation?.scheduledArrival
    ? `${nextStation.name} at ${nextStation.scheduledArrival}`
    : raw.nextHalt?.stationName
    ? `${raw.nextHalt.stationName}`
    : nextStation?.name
    ? `${nextStation.name}`
    : 'On Schedule';

  return {
    trainId: raw.trainNumber,
    number: raw.trainNumber,
    name: raw.trainName,
    origin: { code: train.source?.code || '', name: train.source?.name || '' },
    destination: { code: train.destination?.code || '', name: train.destination?.name || '' },
    currentLocation: {
      lat: trainLat,
      lng: trainLng,
      heading: 45,
      speedKmh,
      isMoving: raw.status === 'running',
    },
    status: normaliseStatus(raw.status),
    delayMinutes: raw.delayMinutes || 0,
    speedKmh,
    distanceCoveredKm: coveredKm,
    remainingDistanceKm: remainingKm,
    totalDistanceKm,
    completionPercentage: Math.round(completion * 10) / 10,
    lastUpdated: raw.lastUpdatedAt || new Date().toISOString(),
    ETA: etaStr,
    previousStation,
    currentStation,
    nextStation,
    stations,
    routeGeometry: routeGeo,
  };
}

// ─── Public API ────────────────────────────────────────────────────────────

export async function searchTrains(query: string): Promise<SearchResult[]> {
  const q = query.trim().toLowerCase();
  const lookupMap = await getMasterTrainLookup();

  if (!q) {
    // Return top popular trains
    return searchLocalTrains('').map((t) => ({
      id: t.number,
      number: t.number,
      name: t.name,
      origin: { code: t.fromCode, name: t.from },
      destination: { code: t.toCode, name: t.to },
    }));
  }

  // 1. Check exact number match
  const matches: SearchResult[] = [];
  const isNumberQuery = /^\d+$/.test(q);

  const entries = Object.entries(lookupMap);
  for (const [num, name] of entries) {
    const numLower = num.toLowerCase();
    const nameLower = name.toLowerCase();

    const isExactNum = numLower === q;
    const startsWithNum = numLower.startsWith(q);
    const containsNum = numLower.includes(q);
    const containsName = nameLower.includes(q);

    if (isExactNum || startsWithNum || containsNum || containsName) {
      // Try to parse origin and destination from name if format is "Origin - Destination TrainName"
      let originName = '';
      let destName = '';
      if (name.includes(' - ')) {
        const parts = name.split(' - ');
        originName = parts[0]?.trim() || '';
        const secondPart = parts[1]?.trim() || '';
        destName = secondPart.split(' Express')[0]?.split(' SF')[0]?.split(' Mail')[0]?.trim() || secondPart;
      }

      // Check if static DB has cleaner station codes for this number
      const localEntry = TRAINS_DB.find((t) => t.number === num);
      if (localEntry) {
        originName = originName || localEntry.from;
        destName = destName || localEntry.to;
      }

      matches.push({
        id: num,
        number: num,
        name,
        origin: { code: localEntry?.fromCode || '', name: originName },
        destination: { code: localEntry?.toCode || '', name: destName },
      });

      if (matches.length >= 30) break;
    }
  }

  // Sort matches so that:
  // 1. Exact number matches come first
  // 2. Prefix number matches come second
  // 3. Name matches come next
  matches.sort((a, b) => {
    if (a.number.toLowerCase() === q) return -1;
    if (b.number.toLowerCase() === q) return 1;
    if (a.number.startsWith(q) && !b.number.startsWith(q)) return -1;
    if (b.number.startsWith(q) && !a.number.startsWith(q)) return 1;
    return a.name.localeCompare(b.name);
  });

  if (matches.length > 0) {
    return matches.slice(0, 15);
  }

  // Supplement with local static DB search
  return searchLocalTrains(q).map((t) => ({
    id: t.number,
    number: t.number,
    name: t.name,
    origin: { code: t.fromCode, name: t.from },
    destination: { code: t.toCode, name: t.to },
  }));
}

export async function getLiveJourney(trainNumber: string): Promise<LiveJourney | null> {
  const cleanNumber = trainNumber.trim();

  try {
    // 1. Attempt live tracking fetch and route geometry concurrently
    const [liveRes, routeGeo] = await Promise.all([
      rrFetch(`${RR_BASE}/trains/${cleanNumber}/live`, { cache: 'no-store' } as any),
      fetchRouteGeometry(cleanNumber),
    ]);

    const liveJson = await liveRes.json().catch(() => null);

    if (liveRes.ok && liveJson?.success && liveJson?.data) {
      // Also fetch station coordinates from /trains/{cleanNumber} if needed for high precision
      let detailedStationMap: Map<string, RRStation> | undefined;
      const details = await fetchTrainDetails(cleanNumber);
      if (details?.route) {
        detailedStationMap = new Map();
        for (const s of details.route) {
          if (s.station?.code && s.station.lat && s.station.lng) {
            detailedStationMap.set(s.station.code, s.station);
          }
        }
      }

      return normaliseLiveResponse(liveJson.data as RRLiveResponse, routeGeo, detailedStationMap);
    }

    // 2. If /live is 404 or not active (e.g. train not running right now or future schedule),
    // fetch the real train details and route from RailRadar's static /trains/{trainNumber} endpoint.
    console.log(`[getLiveJourney] /live returned ${liveRes.status}, falling back to /trains/${cleanNumber} timetable`);
    const details = await fetchTrainDetails(cleanNumber);
    if (details) {
      return buildJourneyFromDetails(cleanNumber, details, routeGeo);
    }

    return null;
  } catch (err: any) {
    if (err?.message?.includes('QUOTA_EXCEEDED')) {
      throw err;
    }
    console.warn(`[getLiveJourney] RailRadar API error for train ${cleanNumber}:`, err.message);

    // Try timetable fallback if network threw
    const details = await fetchTrainDetails(cleanNumber);
    if (details) {
      const routeGeo = await fetchRouteGeometry(cleanNumber);
      return buildJourneyFromDetails(cleanNumber, details, routeGeo);
    }

    return null;
  }
}
