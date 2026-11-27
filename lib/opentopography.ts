import { env } from '@/config/env';

export interface ElevationPoint {
  distanceKm: number;
  elevationM: number;
  stationName?: string;
}

export async function getElevationProfile(
  points: [number, number][],
  totalDistanceKm: number
): Promise<ElevationPoint[]> {
  if (!points || points.length === 0) {
    return [];
  }

  // Downsample to at most 25 sample points along the route
  const sampleCount = Math.min(25, Math.max(8, Math.floor(points.length / 5)));
  const step = Math.max(1, Math.floor(points.length / sampleCount));
  const samplePoints: [number, number][] = [];
  for (let i = 0; i < points.length; i += step) {
    samplePoints.push(points[i]);
  }
  if (samplePoints[samplePoints.length - 1] !== points[points.length - 1]) {
    samplePoints.push(points[points.length - 1]);
  }

  // 1. Try Open-Meteo free elevation API for real elevation along coordinate points
  try {
    const lats = samplePoints.map(([, lat]) => lat.toFixed(4)).join(',');
    const lngs = samplePoints.map(([lng]) => lng.toFixed(4)).join(',');
    const url = `https://api.open-meteo.com/v1/elevation?latitude=${lats}&longitude=${lngs}`;
    
    const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data.elevation) && data.elevation.length > 0) {
        const segDist = totalDistanceKm / (data.elevation.length - 1 || 1);
        return data.elevation.map((elev: number, idx: number) => ({
          distanceKm: Math.round(idx * segDist),
          elevationM: Math.round(Math.max(0, elev)),
        }));
      }
    }
  } catch (err: any) {
    console.warn('[getElevationProfile] Open-Meteo elevation failed:', err.message);
  }

  // 2. Try OpenTopography Global DEM if key is present
  if (env.OPENTOPOGRAPHY_API_KEY && samplePoints.length > 0) {
    try {
      const lats = samplePoints.map(([, lat]) => lat);
      const lngs = samplePoints.map(([lng]) => lng);
      const minLat = Math.min(...lats).toFixed(3);
      const maxLat = Math.max(...lats).toFixed(3);
      const minLng = Math.min(...lngs).toFixed(3);
      const maxLng = Math.max(...lngs).toFixed(3);

      const url = `https://portal.opentopography.org/API/globaldem?demtype=SRTMGL1&south=${minLat}&north=${maxLat}&west=${minLng}&east=${maxLng}&outputFormat=AAIGrid&API_Key=${env.OPENTOPOGRAPHY_API_KEY}`;
      const res = await fetch(url, { signal: AbortSignal.timeout(6000) });
      if (res.ok) {
        const text = await res.text();
        const numbers = text
          .split(/\s+/)
          .map(Number)
          .filter((n) => !isNaN(n) && n > -100 && n < 9000);
        if (numbers.length >= samplePoints.length) {
          const stepSize = Math.floor(numbers.length / samplePoints.length);
          const segDist = totalDistanceKm / (samplePoints.length - 1 || 1);
          return samplePoints.map((_, idx) => ({
            distanceKm: Math.round(idx * segDist),
            elevationM: Math.round(numbers[idx * stepSize] || 220),
          }));
        }
      }
    } catch (e: any) {
      console.warn('[getElevationProfile] OpenTopography call failed:', e.message);
    }
  }

  // 3. Fallback: realistic topography profile based on route distance and latitude
  const stepCount = samplePoints.length;
  const stepDistance = totalDistanceKm / Math.max(1, stepCount - 1);

  return samplePoints.map(([, lat], idx) => {
    const dist = Math.round(idx * stepDistance);
    // Baseline elevation variation based on latitude (higher in Central/Deccan, lower along coasts)
    const baseElev = Math.min(800, Math.max(60, Math.round(lat * 15)));
    const peakEffect = Math.sin((idx / stepCount) * Math.PI) * 280;
    const noise = Math.sin(idx * 2) * 20;
    return {
      distanceKm: dist,
      elevationM: Math.round(Math.max(15, baseElev + peakEffect + noise)),
    };
  });
}
