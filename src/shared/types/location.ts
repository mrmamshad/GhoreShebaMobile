export interface GeoPoint {
  latitude: number;
  longitude: number;
}

export interface UserLocation extends GeoPoint {
  accuracy?: number | null;
  heading?: number | null;
  speed?: number | null;
  altitude?: number | null;
  timestamp?: number;
}

export interface SelectedLocation extends GeoPoint {
  address: string;
  city?: string;
  district?: string;
  postal_code?: string;
  shortName?: string;
  fullAddress?: string;
}

export interface ProviderLiveTrackingState {
  isTracking: boolean;
  currentLocation: UserLocation | null;
  lastUpdated: string | null;
}
