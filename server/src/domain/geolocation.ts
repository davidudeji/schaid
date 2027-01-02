export type LocationVerificationStatus = 'VERIFIED' | 'UNVERIFIED' | 'UNAVAILABLE';

export interface GeoCoordinates {
  latitude: number;
  longitude: number;
  accuracyMeters?: number;
}

export interface AdminGeoLocation {
  id: string;
  institutionId: string;
  name: string;
  code: string;
  address?: string;
  latitude?: number;
  longitude?: number;
  radiusMeters: number;
  isDefault: boolean;
  active: boolean;
}

export interface AttendancePolicy {
  enforceGeofenceForStaff: boolean;
  enforceGeofenceForStudents: boolean;
  requireHighAccuracy: boolean;
  maxAccuracyMeters: number;
  defaultRadiusMeters: number;
  staffLateGraceMinutes: number;
  studentLateGraceMinutes: number;
  earlyDepartureGraceMinutes: number;
  defaultBreakMinutes: number;
  maxBreakMinutes: number;
  halfDayThresholdMinutes: number;
  overtimeThresholdMinutes: number;
  workingDays: number[]; // 0=Sun..6=Sat
  allowSelfCorrection: boolean;
}

export const DEFAULT_ATTENDANCE_POLICY: AttendancePolicy = {
  enforceGeofenceForStaff: false,
  enforceGeofenceForStudents: false,
  requireHighAccuracy: false,
  maxAccuracyMeters: 150,
  defaultRadiusMeters: 150,
  staffLateGraceMinutes: 15,
  studentLateGraceMinutes: 15,
  earlyDepartureGraceMinutes: 0,
  defaultBreakMinutes: 60,
  maxBreakMinutes: 90,
  halfDayThresholdMinutes: 240,
  overtimeThresholdMinutes: 480,
  workingDays: [1, 2, 3, 4, 5],
  allowSelfCorrection: true,
};

export interface GeoVerificationResult {
  status: LocationVerificationStatus;
  matchedLocationId?: string;
  matchedLocationName?: string;
  nearestLocationId?: string;
  nearestLocationName?: string;
  distanceMeters: number | null;
  radiusMeters: number | null;
  accuracyMeters: number | null;
  withinGeofence: boolean;
  reason: string;
}

const EARTH_RADIUS_METERS = 6_371_000;

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

export function isValidCoordinatePair(latitude?: number | null, longitude?: number | null): boolean {
  if (latitude === undefined || latitude === null || longitude === undefined || longitude === null) {
    return false;
  }
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    return false;
  }
  return latitude >= -90 && latitude <= 90 && longitude >= -180 && longitude <= 180;
}

/**
 * Great-circle distance between two WGS-84 coordinates using the Haversine formula.
 * Returns distance rounded to 1 decimal place in meters.
 */
export function haversineDistanceMeters(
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

function hasGeoFence(location: AdminGeoLocation): location is AdminGeoLocation & { latitude: number; longitude: number } {
  return location.active && isValidCoordinatePair(location.latitude, location.longitude);
}

/**
 * Verifies submitted device coordinates against institution admin location(s).
 * Never trusts client-computed distance or verification status.
 */
export function verifyAgainstAdminLocations(params: {
  coords?: GeoCoordinates | null;
  locations: AdminGeoLocation[];
  preferredLocationId?: string;
  radiusOverrideMeters?: number;
  maxAccuracyMeters?: number;
  requireHighAccuracy?: boolean;
}): GeoVerificationResult {
  const {
    coords,
    locations,
    preferredLocationId,
    radiusOverrideMeters,
    maxAccuracyMeters = DEFAULT_ATTENDANCE_POLICY.maxAccuracyMeters,
    requireHighAccuracy = DEFAULT_ATTENDANCE_POLICY.requireHighAccuracy,
  } = params;

  const accuracyMeters =
    coords?.accuracyMeters !== undefined && Number.isFinite(coords.accuracyMeters) && coords.accuracyMeters >= 0
      ? Math.round(coords.accuracyMeters * 10) / 10
      : null;

  const configured = locations.filter(hasGeoFence);
  const preferred = preferredLocationId
    ? configured.find((location) => location.id === preferredLocationId)
    : undefined;
  const candidates = preferred ? [preferred] : configured;

  if (candidates.length === 0) {
    return {
      status: 'UNAVAILABLE',
      distanceMeters: null,
      radiusMeters: null,
      accuracyMeters,
      withinGeofence: false,
      reason: preferredLocationId
        ? 'The assigned admin location does not have active geofence coordinates configured.'
        : 'No active admin location with geofence coordinates is configured for this institution.',
    };
  }

  if (!coords || !isValidCoordinatePair(coords.latitude, coords.longitude)) {
    const fallback = preferred ?? candidates.find((loc) => loc.isDefault) ?? candidates[0];
    return {
      status: 'UNAVAILABLE',
      nearestLocationId: fallback.id,
      nearestLocationName: fallback.name,
      distanceMeters: null,
      radiusMeters: radiusOverrideMeters ?? fallback.radiusMeters,
      accuracyMeters,
      withinGeofence: false,
      reason: 'Device geolocation coordinates were not provided.',
    };
  }

  let bestLocation = candidates[0];
  let bestDistance = haversineDistanceMeters(
    coords.latitude,
    coords.longitude,
    bestLocation.latitude,
    bestLocation.longitude,
  );
  let matched: (AdminGeoLocation & { latitude: number; longitude: number }) | undefined;
  let matchedDistance = Infinity;

  for (const location of candidates) {
    const distance = haversineDistanceMeters(
      coords.latitude,
      coords.longitude,
      location.latitude,
      location.longitude,
    );
    const effectiveRadius =
      preferred && location.id === preferred.id && radiusOverrideMeters !== undefined
        ? radiusOverrideMeters
        : radiusOverrideMeters !== undefined && candidates.length === 1
          ? radiusOverrideMeters
          : location.radiusMeters;

    if (distance < bestDistance) {
      bestDistance = distance;
      bestLocation = location;
    }
    if (distance <= effectiveRadius && distance < matchedDistance) {
      matched = location;
      matchedDistance = distance;
    }
  }

  const effectiveBestRadius =
    preferred && bestLocation.id === preferred.id && radiusOverrideMeters !== undefined
      ? radiusOverrideMeters
      : radiusOverrideMeters !== undefined && candidates.length === 1
        ? radiusOverrideMeters
        : bestLocation.radiusMeters;

  const poorAccuracy =
    accuracyMeters !== null && accuracyMeters > maxAccuracyMeters;

  if (matched) {
    const matchedRadius =
      preferred && matched.id === preferred.id && radiusOverrideMeters !== undefined
        ? radiusOverrideMeters
        : radiusOverrideMeters !== undefined && candidates.length === 1
          ? radiusOverrideMeters
          : matched.radiusMeters;

    if (requireHighAccuracy && poorAccuracy) {
      return {
        status: 'UNVERIFIED',
        matchedLocationId: matched.id,
        matchedLocationName: matched.name,
        nearestLocationId: matched.id,
        nearestLocationName: matched.name,
        distanceMeters: matchedDistance,
        radiusMeters: matchedRadius,
        accuracyMeters,
        withinGeofence: false,
        reason: `GPS accuracy (${Math.round(accuracyMeters)}m) exceeds the maximum allowed threshold (${maxAccuracyMeters}m).`,
      };
    }

    return {
      status: 'VERIFIED',
      matchedLocationId: matched.id,
      matchedLocationName: matched.name,
      nearestLocationId: matched.id,
      nearestLocationName: matched.name,
      distanceMeters: matchedDistance,
      radiusMeters: matchedRadius,
      accuracyMeters,
      withinGeofence: true,
      reason: `Verified within ${Math.round(matchedDistance)}m of ${matched.name} (radius ${matchedRadius}m).`,
    };
  }

  return {
    status: 'UNVERIFIED',
    nearestLocationId: bestLocation.id,
    nearestLocationName: bestLocation.name,
    distanceMeters: bestDistance,
    radiusMeters: effectiveBestRadius,
    accuracyMeters,
    withinGeofence: false,
    reason: `Outside geofence: ${Math.round(bestDistance)}m from ${bestLocation.name} (allowed radius ${effectiveBestRadius}m).`,
  };
}

/**
 * Formats an ISO timestamp as YYYY-MM-DD in the given IANA timezone.
 * Falls back safely to UTC if the timezone is invalid.
 */
export function getLocalDateKey(isoValue: string, timeZone = 'UTC'): string {
  const date = new Date(isoValue);
  if (Number.isNaN(date.getTime())) return isoValue.slice(0, 10);
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(date);
    const year = parts.find((p) => p.type === 'year')?.value;
    const month = parts.find((p) => p.type === 'month')?.value;
    const day = parts.find((p) => p.type === 'day')?.value;
    if (year && month && day) return `${year}-${month}-${day}`;
  } catch {
    // fallback below
  }
  return date.toISOString().slice(0, 10);
}

/**
 * Formats an ISO timestamp as HH:mm (24h) in the given IANA timezone.
 */
export function getLocalTimeHHMM(isoValue: string | undefined, timeZone = 'UTC'): string | null {
  if (!isoValue) return null;
  const date = new Date(isoValue);
  if (Number.isNaN(date.getTime())) return null;
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone,
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(date);
    const hour = parts.find((p) => p.type === 'hour')?.value;
    const minute = parts.find((p) => p.type === 'minute')?.value;
    if (hour && minute) return `${hour === '24' ? '00' : hour}:${minute}`;
  } catch {
    // fallback below
  }
  return date.toISOString().slice(11, 16);
}

export function getLocalMinutesOfDay(isoValue: string, timeZone = 'UTC'): number {
  const hhmm = getLocalTimeHHMM(isoValue, timeZone);
  if (!hhmm) return 0;
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}
