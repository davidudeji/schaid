export interface BrowserGeoPosition {
  latitude: number;
  longitude: number;
  accuracyMeters: number;
  capturedAt: string;
}

export interface GeoLocationTarget {
  id: string;
  name: string;
  code: string;
  address?: string;
  latitude?: number;
  longitude?: number;
  radiusMeters: number;
  isDefault: boolean;
  active: boolean;
}

const EARTH_RADIUS_METERS = 6_371_000;

function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function calculateDistanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const dLat = toRadians(lat2 - lat1);
  const dLon = toRadians(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) * Math.sin(dLon / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(EARTH_RADIUS_METERS * c * 10) / 10;
}

export function formatDistance(meters: number | null | undefined): string {
  if (meters === null || meters === undefined || !Number.isFinite(meters)) return '—';
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(2)} km`;
}

export function getNearestLocationPreview(
  position: BrowserGeoPosition | null,
  locations: GeoLocationTarget[],
  preferredLocationId?: string,
): { location: GeoLocationTarget; distanceMeters: number; withinRadius: boolean } | null {
  if (!position) return null;
  const activeWithCoords = locations.filter(
    (loc) =>
      loc.active &&
      typeof loc.latitude === 'number' &&
      typeof loc.longitude === 'number' &&
      Number.isFinite(loc.latitude) &&
      Number.isFinite(loc.longitude),
  );
  const candidates = preferredLocationId
    ? activeWithCoords.filter((loc) => loc.id === preferredLocationId)
    : activeWithCoords;

  if (candidates.length === 0) return null;

  let best = candidates[0];
  let bestDist = calculateDistanceMeters(
    position.latitude,
    position.longitude,
    best.latitude!,
    best.longitude!,
  );

  for (const loc of candidates.slice(1)) {
    const dist = calculateDistanceMeters(
      position.latitude,
      position.longitude,
      loc.latitude!,
      loc.longitude!,
    );
    if (dist < bestDist) {
      best = loc;
      bestDist = dist;
    }
  }

  return {
    location: best,
    distanceMeters: bestDist,
    withinRadius: bestDist <= best.radiusMeters,
  };
}

export function captureCurrentPosition(timeoutMs = 12_000): Promise<BrowserGeoPosition> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      reject(new Error('Geolocation is not supported by this browser.'));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve({
          latitude: Number(pos.coords.latitude.toFixed(6)),
          longitude: Number(pos.coords.longitude.toFixed(6)),
          accuracyMeters: Math.round(pos.coords.accuracy * 10) / 10,
          capturedAt: new Date(pos.timestamp).toISOString(),
        });
      },
      (err) => {
        switch (err.code) {
          case err.PERMISSION_DENIED:
            reject(new Error('Location permission was denied. Please enable location access in your browser settings to mark attendance.'));
            break;
          case err.POSITION_UNAVAILABLE:
            reject(new Error('Unable to determine your current location. Move to an area with better GPS or Wi-Fi signal and try again.'));
            break;
          case err.TIMEOUT:
            reject(new Error('Location request timed out. Please try again.'));
            break;
          default:
            reject(new Error('Failed to capture device location.'));
        }
      },
      {
        enableHighAccuracy: true,
        timeout: timeoutMs,
        maximumAge: 0,
      },
    );
  });
}
