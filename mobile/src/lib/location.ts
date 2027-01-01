import * as Location from 'expo-location';

export interface LocationPermissionLike {
  status: string;
  canAskAgain?: boolean;
}

export interface RawPositionLike {
  coords: {
    latitude: number;
    longitude: number;
    accuracy: number | null;
  };
  timestamp: number;
}

export interface LocationAdapter {
  requestForegroundPermissionsAsync(): Promise<LocationPermissionLike>;
  getCurrentPositionAsync(options?: { accuracy?: Location.LocationAccuracy }): Promise<RawPositionLike>;
  getLastKnownPositionAsync(): Promise<RawPositionLike | null>;
  hasServicesEnabledAsync(): Promise<boolean>;
}

export const expoLocationAdapter: LocationAdapter = {
  requestForegroundPermissionsAsync: () => Location.requestForegroundPermissionsAsync(),
  getCurrentPositionAsync: (options) =>
    Location.getCurrentPositionAsync(options ? { accuracy: options.accuracy } : {}),
  getLastKnownPositionAsync: () => Location.getLastKnownPositionAsync(),
  hasServicesEnabledAsync: () => Location.hasServicesEnabledAsync(),
};

export interface DeviceLocation {
  latitude: number;
  longitude: number;
  accuracy: number | null;
  timestamp: number;
  source: 'current' | 'last-known';
}

export type LocationLookupResult =
  | { status: 'available'; location: DeviceLocation }
  | { status: 'permission-denied'; canAskAgain: boolean }
  | { status: 'services-disabled'; message: string }
  | { status: 'unavailable'; message: string }
  | { status: 'error'; message: string };

export const STALE_LOCATION_THRESHOLD_MS = 5 * 60 * 1000;

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function toDeviceLocation(position: RawPositionLike, source: DeviceLocation['source']): DeviceLocation {
  return {
    latitude: position.coords.latitude,
    longitude: position.coords.longitude,
    accuracy: position.coords.accuracy ?? null,
    timestamp: position.timestamp,
    source,
  };
}

function isUnavailableError(message: string): boolean {
  return /unavailable|services? (are )?disabled|provider|not available/i.test(message);
}

/**
 * Requests foreground location only when called, never background location.
 * Falls back to a timestamped last-known position when a live fix is unavailable.
 */
export async function retrieveLocation(
  adapter: LocationAdapter = expoLocationAdapter,
  options: { accuracy?: Location.LocationAccuracy } = {}
): Promise<LocationLookupResult> {
  let servicesEnabled = true;
  try {
    servicesEnabled = await adapter.hasServicesEnabledAsync();
  } catch {
    // Continue to permission check; some platforms report service status differently.
  }

  if (!servicesEnabled) {
    return {
      status: 'services-disabled',
      message: 'Location services (GPS) are turned off. Enable location in your device settings, then retry.',
    };
  }

  let permission: LocationPermissionLike;
  try {
    permission = await adapter.requestForegroundPermissionsAsync();
  } catch (error) {
    return {
      status: 'error',
      message: `Unable to request location permission: ${errorMessage(error)}`,
    };
  }

  if (permission.status !== 'granted') {
    return {
      status: 'permission-denied',
      canAskAgain: permission.canAskAgain !== false,
    };
  }

  try {
    const current = await adapter.getCurrentPositionAsync(
      options.accuracy !== undefined ? { accuracy: options.accuracy } : { accuracy: Location.Accuracy.Balanced }
    );
    return { status: 'available', location: toDeviceLocation(current, 'current') };
  } catch (currentError) {
    const detail = errorMessage(currentError);

    try {
      const lastKnown = await adapter.getLastKnownPositionAsync();
      if (lastKnown) {
        return { status: 'available', location: toDeviceLocation(lastKnown, 'last-known') };
      }
    } catch {
      // Fall through to the error result below.
    }

    if (isUnavailableError(detail)) {
      return {
        status: 'unavailable',
        message: 'Current location is unavailable. Check that GPS/location services are enabled and try again.',
      };
    }

    return {
      status: 'error',
      message: `Unable to retrieve current location${detail ? `: ${detail}` : '.'}`,
    };
  }
}

export function formatCoordinates(location: Pick<DeviceLocation, 'latitude' | 'longitude'>): string {
  return `${location.latitude.toFixed(6)}, ${location.longitude.toFixed(6)}`;
}

export function formatAccuracy(accuracy: number | null): string {
  if (accuracy === null || !Number.isFinite(accuracy)) {
    return 'Not available';
  }
  return `±${Math.round(accuracy)} m`;
}

export function formatLocationTimestamp(timestamp: number): string {
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) {
    return 'Unknown time';
  }
  return date.toLocaleString();
}

export function isLocationStale(
  timestamp: number,
  now: number = Date.now(),
  thresholdMs: number = STALE_LOCATION_THRESHOLD_MS
): boolean {
  return !Number.isFinite(timestamp) || now - timestamp > thresholdMs;
}

export function getLocationWarning(
  location: DeviceLocation,
  now: number = Date.now()
): string | null {
  const recordedAt = formatLocationTimestamp(location.timestamp);

  if (location.source === 'last-known') {
    if (isLocationStale(location.timestamp, now)) {
      return `Last known location is old (recorded ${recordedAt}). It may not reflect your current position.`;
    }
    return `This is a last known location, not a live GPS fix (recorded ${recordedAt}).`;
  }

  if (isLocationStale(location.timestamp, now)) {
    return `Location fix is old (recorded ${recordedAt}). Retry for a fresh position.`;
  }

  return null;
}

export function buildMapLink(latitude: number, longitude: number): string {
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    throw new Error('Latitude and longitude must be finite numbers.');
  }
  if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
    throw new Error('Latitude or longitude is out of range.');
  }
  return `https://www.google.com/maps/search/?api=1&query=${latitude.toFixed(6)},${longitude.toFixed(6)}`;
}
