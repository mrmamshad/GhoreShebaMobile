import React, { useMemo, useRef, useEffect } from 'react';
import {
  Linking,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import MapView, { Marker, Polyline, PROVIDER_GOOGLE, Region } from 'react-native-maps';
import { useLanguage } from '@i18n/LanguageContext';
import { useTheme } from '@shared/theme';
import type { CustomerServiceRequest } from '@features/customer/api';
import type { GeoPoint } from '@shared/types/location';
import {
  calculateDistanceKm,
  estimateDurationMinutes,
  extractGpsFromNotes,
  formatDistance,
  formatDuration,
} from '@shared/lib';

export interface LiveTrackingCardProps {
  request: CustomerServiceRequest;
  onCallProvider?: () => void;
}

export const LiveTrackingCard: React.FC<LiveTrackingCardProps> = ({
  request,
}) => {
  const { theme } = useTheme();
  const { language } = useLanguage();
  const isBn = language === 'bn';
  const mapRef = useRef<MapView | null>(null);

  // 1. Resolve Customer coordinates
  const customerGps = useMemo<GeoPoint | null>(() => {
    if (request.latitude && request.longitude) {
      return {
        latitude: request.latitude,
        longitude: request.longitude,
      };
    }
    return extractGpsFromNotes(request.notes);
  }, [request.latitude, request.longitude, request.notes]);

  // 2. Resolve Provider coordinates
  const providerGps = useMemo<GeoPoint | null>(() => {
    // Preferred: the backend's normalised provider_location (employees
    // lat/lng) — populated by the provider app's live GPS ping.
    const normalized = request.provider_location;
    if (normalized?.latitude != null && normalized?.longitude != null) {
      return {
        latitude: normalized.latitude,
        longitude: normalized.longitude,
      };
    }

    const user = request.assigned_user;
    if (user?.latitude && user?.longitude) {
      return {
        latitude: user.latitude,
        longitude: user.longitude,
      };
    }
    if (user?.employee?.latitude && user?.employee?.longitude) {
      return {
        latitude: user.employee.latitude,
        longitude: user.employee.longitude,
      };
    }
    return null;
  }, [request.provider_location, request.assigned_user]);

  // 3. Compute Distance & ETA
  const distanceKm = useMemo(() => {
    if (!customerGps || !providerGps) return null;
    return calculateDistanceKm(providerGps, customerGps);
  }, [customerGps, providerGps]);

  const etaMinutes = useMemo(() => {
    if (distanceKm == null) return null;
    return estimateDurationMinutes(distanceKm);
  }, [distanceKm]);

  // Compute map region to focus
  const initialRegion = useMemo<Region>(() => {
    if (customerGps && providerGps) {
      const midLat = (customerGps.latitude + providerGps.latitude) / 2;
      const midLng = (customerGps.longitude + providerGps.longitude) / 2;
      const dLat = Math.abs(customerGps.latitude - providerGps.latitude) * 1.5;
      const dLng = Math.abs(customerGps.longitude - providerGps.longitude) * 1.5;
      return {
        latitude: midLat,
        longitude: midLng,
        latitudeDelta: Math.max(dLat, 0.015),
        longitudeDelta: Math.max(dLng, 0.015),
      };
    }
    if (customerGps) {
      return {
        latitude: customerGps.latitude,
        longitude: customerGps.longitude,
        latitudeDelta: 0.01,
        longitudeDelta: 0.01,
      };
    }
    return {
      latitude: 23.8103,
      longitude: 90.4125,
      latitudeDelta: 0.02,
      longitudeDelta: 0.02,
    };
  }, [customerGps, providerGps]);

  // Fit to coordinates if both markers are available
  useEffect(() => {
    if (mapRef.current && customerGps && providerGps) {
      mapRef.current.fitToCoordinates([customerGps, providerGps], {
        edgePadding: { top: 40, right: 40, bottom: 40, left: 40 },
        animated: true,
      });
    }
  }, [customerGps, providerGps]);

  // Don't render card if neither GPS nor address exists
  if (!customerGps && !request.address) {
    return null;
  }

  const openExternalMaps = () => {
    let url = '';
    if (customerGps) {
      url = `https://www.google.com/maps/search/?api=1&query=${customerGps.latitude},${customerGps.longitude}`;
    } else if (request.address) {
      url = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(request.address)}`;
    }
    if (url) {
      Linking.openURL(url).catch(() => {});
    }
  };

  const isProviderEnRoute = Boolean(providerGps && (request.status === 'active' || request.status === 'assigned'));

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: theme.colors.surfaceElevated,
          borderColor: theme.colors.border,
        },
      ]}
    >
      {/* Header bar */}
      <View style={styles.headerRow}>
        <View style={styles.statusCol}>
          <Text style={[styles.sectionLabel, { color: theme.colors.textMuted }]}>
            {isProviderEnRoute
              ? (isBn ? 'লাইভ ট্র্যাকিং' : 'LIVE TRACKING')
              : (isBn ? 'সার্ভিস লোকেশন' : 'SERVICE LOCATION')}
          </Text>
          <Text style={[styles.statusTitle, { color: theme.colors.text }]}>
            {isProviderEnRoute
              ? (isBn ? '🛵 সেবাদাতা আপনার ঠিকানায় আসছেন' : '🛵 Provider is on the way')
              : (isBn ? '📍 আপনার নির্ধারিত ঠিকানা' : '📍 Confirmed Destination')}
          </Text>
        </View>

        {isProviderEnRoute && distanceKm != null ? (
          <View
            style={[
              styles.etaBadge,
              { backgroundColor: `${theme.colors.success}18` },
            ]}
          >
            <Text style={[styles.etaValue, { color: theme.colors.success }]}>
              {etaMinutes ? formatDuration(etaMinutes, isBn) : ''}
            </Text>
            <Text style={[styles.distanceValue, { color: theme.colors.textMuted }]}>
              {formatDistance(distanceKm, isBn)}
            </Text>
          </View>
        ) : null}
      </View>

      {/* Map display */}
      {customerGps ? (
        <View style={styles.mapWrapper}>
          <MapView
            ref={mapRef}
            provider={Platform.OS === 'android' ? PROVIDER_GOOGLE : undefined}
            userInterfaceStyle="light"
            style={styles.map}
            initialRegion={initialRegion}
            scrollEnabled
            zoomEnabled
            showsCompass={false}
            toolbarEnabled={false}
          >
            {/* Customer Home Pin */}
            <Marker
              coordinate={customerGps}
              title={isBn ? 'আপনার বাসা' : 'Your Location'}
              description={request.address || undefined}
            >
              <View style={styles.customPin}>
                <Text style={styles.pinIcon}>🏠</Text>
              </View>
            </Marker>

            {/* Provider Pin (if live) */}
            {providerGps ? (
              <Marker
                coordinate={providerGps}
                title={request.assigned_user?.name || (isBn ? 'সেবাদাতা' : 'Provider')}
                description={isBn ? 'বর্তমান অবস্থান' : 'Current Location'}
              >
                <View style={styles.customPin}>
                  <Text style={styles.pinIcon}>🛵</Text>
                </View>
              </Marker>
            ) : null}

            {/* Polyline Route */}
            {customerGps && providerGps ? (
              <Polyline
                coordinates={[providerGps, customerGps]}
                strokeColor={theme.colors.primary}
                strokeWidth={3}
                lineDashPattern={[6, 4]}
              />
            ) : null}
          </MapView>
        </View>
      ) : null}

      {/* Address & Actions Footer */}
      <View style={styles.footerRow}>
        <View style={styles.footerTextCol}>
          <Text
            style={[styles.addressText, { color: theme.colors.text }]}
            numberOfLines={2}
          >
            {request.address ||
              (customerGps
                ? `GPS: ${customerGps.latitude.toFixed(5)}, ${customerGps.longitude.toFixed(5)}`
                : '—')}
          </Text>
        </View>

        <Pressable
          accessibilityRole="button"
          onPress={openExternalMaps}
          style={({ pressed }) => [
            styles.openMapsBtn,
            {
              borderColor: theme.colors.border,
              backgroundColor: theme.colors.surface,
              opacity: pressed ? 0.7 : 1,
            },
          ]}
        >
          <Text style={[styles.openMapsBtnText, { color: theme.colors.primary }]}>
            {isBn ? 'ম্যাপে দেখুন' : 'View Map'}
          </Text>
        </Pressable>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
  },
  headerRow: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  statusCol: {
    flex: 1,
  },
  sectionLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.4,
    marginBottom: 4,
  },
  statusTitle: {
    fontSize: 14,
    fontWeight: '700',
    lineHeight: 18,
  },
  etaBadge: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    alignItems: 'center',
  },
  etaValue: {
    fontSize: 13,
    fontWeight: '700',
  },
  distanceValue: {
    fontSize: 11,
    fontWeight: '500',
    marginTop: 1,
  },
  mapWrapper: {
    height: 180,
    width: '100%',
    overflow: 'hidden',
  },
  map: {
    ...StyleSheet.absoluteFill,
  },
  customPin: {
    padding: 4,
    backgroundColor: 'rgba(255,255,255,0.92)',
    borderRadius: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 3,
    elevation: 3,
  },
  pinIcon: {
    fontSize: 22,
  },
  footerRow: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  footerTextCol: {
    flex: 1,
  },
  addressText: {
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 18,
  },
  openMapsBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  openMapsBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
});
