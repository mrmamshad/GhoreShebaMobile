import { Alert, PermissionsAndroid, Platform } from 'react-native';
import Geolocation from 'react-native-geolocation-service';
import type { GeoPoint, UserLocation, SelectedLocation } from '@shared/types/location';
import { logger } from './logger';

export interface LocationPermissionOptions {
  showDisclosurePrompt?: boolean;
  disclosureTitle?: string;
  disclosureMessage?: string;
}

/**
 * Checks and requests runtime location permissions with Google Play Store
 * Prominent In-App Disclosure compliance.
 */
export async function requestLocationPermission(
  options: LocationPermissionOptions = {},
): Promise<boolean> {
  if (Platform.OS === 'ios') {
    try {
      const auth = await Geolocation.requestAuthorization('whenInUse');
      return auth === 'granted';
    } catch (err) {
      logger.warn('Failed to request iOS location permission', err);
      return false;
    }
  }

  if (Platform.OS !== 'android') return true;

  try {
    const fineGranted = await PermissionsAndroid.check(
      PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
    );
    if (fineGranted) return true;

    // Google Play Store policy requires a prominent disclosure before showing
    // the system runtime permission dialog.
    if (options.showDisclosurePrompt !== false) {
      const proceed = await new Promise<boolean>(resolve => {
        Alert.alert(
          options.disclosureTitle ?? 'লোকেশন পারমিশন প্রয়োজন',
          options.disclosureMessage ??
            'ঘরে সেবা আপনার বর্তমান অবস্থান ব্যবহার করে সেবাদাতাকে দ্রুত ও নির্ভুলভাবে আপনার ঠিকানায় পৌঁছাতে সাহায্য করে। অনুগ্রহ করে পরবর্তী ডায়ালগে লোকেশন অনুমতি প্রদান করুন।',
          [
            { text: 'বাতিল', style: 'cancel', onPress: () => resolve(false) },
            { text: 'ঠিক আছে', onPress: () => resolve(true) },
          ],
          { cancelable: true, onDismiss: () => resolve(false) },
        );
      });
      if (!proceed) return false;
    }

    const granted = await PermissionsAndroid.requestMultiple([
      PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
      PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION,
    ]);

    const isFineAllowed =
      granted[PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION] ===
      PermissionsAndroid.RESULTS.GRANTED;
    const isCoarseAllowed =
      granted[PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION] ===
      PermissionsAndroid.RESULTS.GRANTED;

    return isFineAllowed || isCoarseAllowed;
  } catch (err) {
    logger.warn('Failed to request Android location permission', err);
    return false;
  }
}

/**
 * Fetches the current device location with high accuracy, falling back to
 * network provider if high accuracy times out.
 */
export async function getCurrentLocation(): Promise<UserLocation> {
  const hasPermission = await requestLocationPermission();
  if (!hasPermission) {
    throw new Error('LOCATION_PERMISSION_DENIED');
  }

  return new Promise((resolve, reject) => {
    Geolocation.getCurrentPosition(
      pos => {
        resolve({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
          heading: pos.coords.heading,
          speed: pos.coords.speed,
          altitude: pos.coords.altitude,
          timestamp: pos.timestamp,
        });
      },
      err => {
        // If permission was denied (1) or location settings are disabled (5),
        // fail immediately instead of wasting 10 seconds waiting on fallback.
        if (err.code === 1 || err.code === 5) {
          return reject(err);
        }

        // Fallback with low accuracy if high-accuracy GPS failed (e.g. indoors)
        Geolocation.getCurrentPosition(
          fallbackPos => {
            resolve({
              latitude: fallbackPos.coords.latitude,
              longitude: fallbackPos.coords.longitude,
              accuracy: fallbackPos.coords.accuracy,
              heading: fallbackPos.coords.heading,
              speed: fallbackPos.coords.speed,
              altitude: fallbackPos.coords.altitude,
              timestamp: fallbackPos.timestamp,
            });
          },
          fallbackErr => {
            logger.warn('Geolocation fallback failed', fallbackErr);
            reject(err);
          },
          {
            enableHighAccuracy: false,
            timeout: 6000,
            maximumAge: 30000,
          },
        );
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 10000,
        showLocationDialog: true,
        forceRequestLocation: true,
      },
    );
  });
}

/**
 * Subscribes to live GPS updates (e.g. for provider journey tracking).
 * Returns an unwatch cleanup callback.
 */
export function watchUserLocation(
  onLocation: (location: UserLocation) => void,
  onError?: (error: unknown) => void,
  options?: { distanceFilter?: number; interval?: number },
): () => void {
  const watchId = Geolocation.watchPosition(
    pos => {
      onLocation({
        latitude: pos.coords.latitude,
        longitude: pos.coords.longitude,
        accuracy: pos.coords.accuracy,
        heading: pos.coords.heading,
        speed: pos.coords.speed,
        altitude: pos.coords.altitude,
        timestamp: pos.timestamp,
      });
    },
    err => {
      logger.warn('watchPosition error', err);
      onError?.(err);
    },
    {
      enableHighAccuracy: true,
      distanceFilter: options?.distanceFilter ?? 10, // 10 meters
      interval: options?.interval ?? 10000, // 10 seconds
      fastestInterval: 5000,
      showLocationDialog: true,
    },
  );

  return () => {
    Geolocation.clearWatch(watchId);
  };
}

// In-memory cache to prevent redundant network hits for nearby points
const geocodeCache = new Map<string, SelectedLocation>();

export function clearGeocodeCache(): void {
  geocodeCache.clear();
}

/**
 * Reverse geocodes coordinates to a human-readable address with rich detail.
 */
export async function reverseGeocode(
  point: GeoPoint,
): Promise<SelectedLocation> {
  const cacheKey = `${point.latitude.toFixed(3)},${point.longitude.toFixed(3)}`;
  const cached = geocodeCache.get(cacheKey);
  if (cached) {
    return {
      ...cached,
      latitude: point.latitude,
      longitude: point.longitude,
    };
  }

  const fallbackAddress = `Lat: ${point.latitude.toFixed(5)}, Lng: ${point.longitude.toFixed(5)}`;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 4000);

  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${point.latitude}&lon=${point.longitude}&zoom=18&addressdetails=1&accept-language=bn`;
    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'GhoreShebaMobile/1.18.7 (support@ghoresheba.com)',
        'Accept-Language': 'bn,en',
      },
    });
    clearTimeout(timeoutId);

    if (!response.ok) {
      return {
        latitude: point.latitude,
        longitude: point.longitude,
        address: fallbackAddress,
        shortName: 'নির্বাচিত অবস্থান',
        fullAddress: fallbackAddress,
      };
    }

    const data = await response.json();
    const addr = data.address || {};

    // Specific local area: road, residential, village, neighbourhood, suburb
    const local =
      addr.road ||
      addr.residential ||
      addr.suburb ||
      addr.neighbourhood ||
      addr.village ||
      addr.hamlet ||
      addr.town ||
      '';

    // Sub-district / Thana / Upazila
    const upazila = addr.county || addr.municipality || '';

    // City / Town if different from local
    const city = addr.city || (addr.town !== local ? addr.town : '') || '';

    // District / Zila
    const district = addr.state_district || '';

    // Division
    const division = addr.state || '';

    // Postal code
    const postalCode = addr.postcode || '';

    // Short name for badges / compact view (e.g. "মদন, নেত্রকোনা জেলা")
    const shortParts = [local || upazila, district || division].filter(Boolean);
    const shortName =
      shortParts.length > 0 ? shortParts.join(', ') : 'চিহ্নিত অবস্থান';

    // Formatted address for primary display (e.g. "মদন, মদন উপজেলা, নেত্রকোনা জেলা")
    const mainParts = [
      local,
      upazila !== local ? upazila : '',
      city && city !== local && city !== upazila ? city : '',
      district,
    ].filter(Boolean);

    const address =
      mainParts.length > 0
        ? mainParts.join(', ')
        : data.display_name || fallbackAddress;

    // Full detailed address including division and postcode
    const fullParts = [
      ...mainParts,
      division && division !== district ? division : '',
      postalCode ? `পোস্ট কোড: ${postalCode}` : '',
    ].filter(Boolean);

    const fullAddress = fullParts.length > 0 ? fullParts.join(', ') : address;

    const result: SelectedLocation = {
      latitude: point.latitude,
      longitude: point.longitude,
      address,
      shortName,
      fullAddress,
      city: city || upazila || undefined,
      district: district || undefined,
      postal_code: postalCode || undefined,
    };

    geocodeCache.set(cacheKey, result);
    return result;
  } catch (err) {
    clearTimeout(timeoutId);
    logger.warn('reverseGeocode failed', err);
    return {
      latitude: point.latitude,
      longitude: point.longitude,
      address: fallbackAddress,
      shortName: 'নির্বাচিত অবস্থান',
      fullAddress: fallbackAddress,
    };
  }
}

/**
 * Calculates distance between two coordinates in kilometers using Haversine formula.
 */
export function calculateDistanceKm(
  p1: GeoPoint,
  p2: GeoPoint,
): number {
  const R = 6371; // Earth's radius in km
  const dLat = ((p2.latitude - p1.latitude) * Math.PI) / 180;
  const dLon = ((p2.longitude - p1.longitude) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((p1.latitude * Math.PI) / 180) *
      Math.cos((p2.latitude * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((R * c).toFixed(2));
}

/**
 * Formats distance for display (e.g. "450 m" or "3.2 km").
 */
export function formatDistance(distanceKm: number, isBn = true): string {
  if (distanceKm < 1) {
    const meters = Math.round(distanceKm * 1000);
    return isBn ? `${meters} মিটার` : `${meters} m`;
  }
  return isBn ? `${distanceKm.toFixed(1)} কিমি` : `${distanceKm.toFixed(1)} km`;
}

/**
 * Estimates arrival time in minutes based on distance and average urban travel speed (default 20 km/h).
 */
export function estimateDurationMinutes(
  distanceKm: number,
  averageSpeedKmh = 20,
): number {
  if (distanceKm <= 0) return 1;
  const hours = distanceKm / Math.max(averageSpeedKmh, 5);
  return Math.max(1, Math.round(hours * 60));
}

/**
 * Formats duration for display (e.g. "১৫ মিনিট" or "15 mins").
 */
export function formatDuration(minutes: number, isBn = true): string {
  if (minutes < 60) {
    return isBn ? `${minutes} মিনিট` : `${minutes} min${minutes > 1 ? 's' : ''}`;
  }
  const hours = Math.floor(minutes / 60);
  const remaining = minutes % 60;
  if (remaining === 0) {
    return isBn ? `${hours} ঘণ্টা` : `${hours} hr${hours > 1 ? 's' : ''}`;
  }
  return isBn
    ? `${hours} ঘণ্টা ${remaining} মিনিট`
    : `${hours} hr ${remaining} min`;
}

/**
 * Encodes GPS coordinates into user notes string as a safe fallback for backends
 * lacking dedicated lat/lng columns.
 */
export function encodeGpsInNotes(
  notes?: string | null,
  lat?: number | null,
  lng?: number | null,
): string | undefined {
  if (lat == null || lng == null) {
    return notes || undefined;
  }
  const tag = `[GPS: ${lat.toFixed(6)}, ${lng.toFixed(6)}]`;
  const cleanNotes = notes ? notes.replace(/\[GPS:[^\]]+\]/g, '').trim() : '';
  return cleanNotes ? `${cleanNotes}\n${tag}` : tag;
}

/**
 * Extracts GPS coordinates from notes string if present.
 */
export function extractGpsFromNotes(
  notes?: string | null,
): GeoPoint | null {
  if (!notes) return null;
  const match = /\[GPS:\s*(-?\d+\.\d+),\s*(-?\d+\.\d+)\]/.exec(notes);
  if (!match || !match[1] || !match[2]) return null;
  const latitude = parseFloat(match[1]);
  const longitude = parseFloat(match[2]);
  if (Number.isNaN(latitude) || Number.isNaN(longitude)) return null;
  return { latitude, longitude };
}

export interface PlaceSuggestion {
  id: string;
  title: string;
  subtitle: string;
  latitude: number;
  longitude: number;
}

/**
 * Live place autocomplete biased to Bangladesh (and optional current map center).
 * Uses Photon (fast, no billing dependency) with automatic Nominatim fallback.
 */
export async function searchPlaces(
  query: string,
  bias?: GeoPoint,
): Promise<PlaceSuggestion[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 5000);

  try {
    const latParam = bias ? `&lat=${bias.latitude}&lon=${bias.longitude}` : '';
    const photonUrl = `https://photon.komoot.io/api/?q=${encodeURIComponent(
      trimmed,
    )}&limit=6&bbox=88.0,20.5,92.7,26.7${latParam}`;

    const res = await fetch(photonUrl, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'GhoreShebaMobile/1.18.8 (support@ghoreseba.com)',
      },
    });

    if (res.ok) {
      const data = await res.json();
      const features = Array.isArray(data?.features) ? data.features : [];
      if (features.length > 0) {
        clearTimeout(timeoutId);
        return features
          .map((f: any, idx: number): PlaceSuggestion | null => {
            const coords = f?.geometry?.coordinates;
            const props = f?.properties || {};
            if (!Array.isArray(coords) || coords.length < 2) return null;
            const title =
              props.name || props.street || props.district || props.city || trimmed;
            const subtitle = [
              props.street && props.street !== title ? props.street : null,
              props.district && props.district !== title ? props.district : null,
              props.city && props.city !== title ? props.city : null,
              props.county && props.county !== title ? props.county : null,
              props.state && props.state !== title ? props.state : null,
            ]
              .filter(Boolean)
              .join(', ');
            return {
              id: `photon-${props.osm_id ?? idx}-${coords[1]}-${coords[0]}`,
              title: String(title),
              subtitle: subtitle || 'Bangladesh',
              latitude: Number(coords[1]),
              longitude: Number(coords[0]),
            };
          })
          .filter((item: PlaceSuggestion | null): item is PlaceSuggestion => Boolean(item));
      }
    }
  } catch {
    // Fall through to Nominatim fallback
  }

  try {
    const nomUrl = `https://nominatim.openstreetmap.org/search?format=json&countrycodes=bd&addressdetails=1&limit=6&q=${encodeURIComponent(
      trimmed,
    )}`;
    const res = await fetch(nomUrl, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'GhoreShebaMobile/1.18.8 (support@ghoreseba.com)',
        'Accept-Language': 'en,bn',
      },
    });
    clearTimeout(timeoutId);
    if (!res.ok) return [];
    const items = await res.json();
    if (!Array.isArray(items)) return [];
    return items.map((item: any, idx: number): PlaceSuggestion => {
      const display = String(item.display_name || trimmed);
      const parts = display.split(',').map((s: string) => s.trim());
      return {
        id: `nom-${item.place_id ?? idx}`,
        title: parts[0] || trimmed,
        subtitle: parts.slice(1, 4).join(', ') || 'Bangladesh',
        latitude: parseFloat(item.lat),
        longitude: parseFloat(item.lon),
      };
    });
  } catch {
    clearTimeout(timeoutId);
    return [];
  }
}
