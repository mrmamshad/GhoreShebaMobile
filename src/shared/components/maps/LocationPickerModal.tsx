import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Keyboard,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import MapView, { PROVIDER_GOOGLE, Region } from 'react-native-maps';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLanguage } from '@i18n/LanguageContext';
import { useTheme } from '@shared/theme';
import type { GeoPoint, SelectedLocation } from '@shared/types/location';
import {
  getCurrentLocation,
  reverseGeocode,
  searchPlaces,
  type PlaceSuggestion,
} from '@shared/lib/locationService';

export interface LocationPickerModalProps {
  visible: boolean;
  onClose: () => void;
  onSelectLocation: (location: SelectedLocation) => void;
  initialLocation?: GeoPoint | null;
}

const DEFAULT_DHAKA: Region = {
  latitude: 23.8103,
  longitude: 90.4125,
  latitudeDelta: 0.015,
  longitudeDelta: 0.015,
};

export const LocationPickerModal: React.FC<LocationPickerModalProps> = ({
  visible,
  onClose,
  onSelectLocation,
  initialLocation,
}) => {
  const { theme } = useTheme();
  const { language } = useLanguage();
  const insets = useSafeAreaInsets();
  const isBn = language === 'bn';

  const mapRef = useRef<MapView | null>(null);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const searchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  const [currentRegion, setCurrentRegion] = useState<Region>(() => {
    if (initialLocation) {
      return {
        latitude: initialLocation.latitude,
        longitude: initialLocation.longitude,
        latitudeDelta: 0.01,
        longitudeDelta: 0.01,
      };
    }
    return DEFAULT_DHAKA;
  });

  const [selectedAddress, setSelectedAddress] = useState<SelectedLocation | null>(null);
  const [isGeocoding, setIsGeocoding] = useState(false);
  const [isLocating, setIsLocating] = useState(false);

  // Perform reverse geocoding when region changes
  const handleRegionChangeComplete = useCallback(
    (region: Region) => {
      setCurrentRegion(region);

      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }

      debounceTimerRef.current = setTimeout(async () => {
        setIsGeocoding(true);
        try {
          const result = await reverseGeocode({
            latitude: region.latitude,
            longitude: region.longitude,
          });
          setSelectedAddress(result);
        } catch {
          setSelectedAddress({
            latitude: region.latitude,
            longitude: region.longitude,
            address: `Lat: ${region.latitude.toFixed(5)}, Lng: ${region.longitude.toFixed(5)}`,
          });
        } finally {
          setIsGeocoding(false);
        }
      }, 500);
    },
    [],
  );

  // Move map to device's current GPS location
  const handleLocateMe = useCallback(async () => {
    setIsLocating(true);
    try {
      const loc = await getCurrentLocation();
      const nextRegion: Region = {
        latitude: loc.latitude,
        longitude: loc.longitude,
        latitudeDelta: 0.008,
        longitudeDelta: 0.008,
      };
      mapRef.current?.animateToRegion(nextRegion, 800);
      handleRegionChangeComplete(nextRegion);
    } catch {
      // Permission denied or GPS timeout
    } finally {
      setIsLocating(false);
    }
  }, [handleRegionChangeComplete]);

  // Initial lookup if modal opens
  useEffect(() => {
    if (visible) {
      if (initialLocation) {
        const next: Region = {
          latitude: initialLocation.latitude,
          longitude: initialLocation.longitude,
          latitudeDelta: 0.01,
          longitudeDelta: 0.01,
        };
        setCurrentRegion(next);
        handleRegionChangeComplete(next);
      } else {
        // Automatically try to locate user on open
        handleLocateMe();
      }
    }
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
      if (searchTimerRef.current) {
        clearTimeout(searchTimerRef.current);
      }
    };
  }, [visible, initialLocation, handleLocateMe, handleRegionChangeComplete]);

  const handleSearchChange = useCallback(
    (text: string) => {
      setSearchQuery(text);
      if (searchTimerRef.current) {
        clearTimeout(searchTimerRef.current);
      }
      if (text.trim().length < 2) {
        setSuggestions([]);
        setIsSearching(false);
        return;
      }
      setIsSearching(true);
      searchTimerRef.current = setTimeout(async () => {
        try {
          const results = await searchPlaces(text, {
            latitude: currentRegion.latitude,
            longitude: currentRegion.longitude,
          });
          setSuggestions(results);
        } catch {
          setSuggestions([]);
        } finally {
          setIsSearching(false);
        }
      }, 350);
    },
    [currentRegion.latitude, currentRegion.longitude],
  );

  const handleSelectSuggestion = useCallback(
    (item: PlaceSuggestion) => {
      Keyboard.dismiss();
      setSearchQuery(item.title);
      setSuggestions([]);
      const nextRegion: Region = {
        latitude: item.latitude,
        longitude: item.longitude,
        latitudeDelta: 0.008,
        longitudeDelta: 0.008,
      };
      setCurrentRegion(nextRegion);
      mapRef.current?.animateToRegion(nextRegion, 600);
      setSelectedAddress({
        latitude: item.latitude,
        longitude: item.longitude,
        address: item.title,
        fullAddress: item.subtitle ? `${item.title}, ${item.subtitle}` : item.title,
      });
      handleRegionChangeComplete(nextRegion);
    },
    [handleRegionChangeComplete],
  );

  const handleConfirm = () => {
    if (!selectedAddress) {
      onSelectLocation({
        latitude: currentRegion.latitude,
        longitude: currentRegion.longitude,
        address: `Lat: ${currentRegion.latitude.toFixed(5)}, Lng: ${currentRegion.longitude.toFixed(5)}`,
      });
    } else {
      onSelectLocation(selectedAddress);
    }
    onClose();
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={onClose}
      presentationStyle="fullScreen"
    >
      <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
        {/* Top Header */}
        <View
          style={[
            styles.header,
            {
              paddingTop: Math.max(insets.top, Platform.OS === 'ios' ? 44 : 12),
              backgroundColor: theme.colors.surface,
              borderBottomColor: theme.colors.border,
            },
          ]}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={isBn ? 'বন্ধ করুন' : 'Close'}
            onPress={onClose}
            hitSlop={12}
            style={styles.closeBtn}
          >
            <Text style={[styles.closeIcon, { color: theme.colors.text }]}>✕</Text>
          </Pressable>
          <Text style={[styles.headerTitle, { color: theme.colors.text }]}>
            {isBn ? 'বাসার লোকেশন নির্বাচন করুন' : 'Select Service Location'}
          </Text>
          <View style={styles.closeBtn} />
        </View>

        {/* Map View */}
        <View style={styles.mapContainer}>
          <MapView
            ref={mapRef}
            provider={Platform.OS === 'android' ? PROVIDER_GOOGLE : undefined}
            userInterfaceStyle="light"
            style={styles.map}
            initialRegion={currentRegion}
            onRegionChangeComplete={handleRegionChangeComplete}
            showsUserLocation
            showsMyLocationButton={false}
            showsCompass
          />

          {/* Floating Place Search Bar + Live Suggestions */}
          <View style={styles.searchOverlay}>
            <View
              style={[
                styles.searchBar,
                {
                  backgroundColor: theme.colors.surface,
                  borderColor: theme.colors.border,
                },
              ]}
            >
              <Text style={styles.searchIcon}>🔍</Text>
              <TextInput
                value={searchQuery}
                onChangeText={handleSearchChange}
                placeholder={
                  isBn
                    ? 'এলাকা বা ঠিকানা খুঁজুন (যেমন: ধানমন্ডি)...'
                    : 'Search location (e.g. Dhanmondi, Savar)...'
                }
                placeholderTextColor={theme.colors.textMuted}
                returnKeyType="search"
                style={[styles.searchInput, { color: theme.colors.text }]}
              />
              {isSearching ? (
                <ActivityIndicator size="small" color={theme.colors.primary} />
              ) : searchQuery.length > 0 ? (
                <Pressable
                  onPress={() => {
                    setSearchQuery('');
                    setSuggestions([]);
                  }}
                  hitSlop={8}
                >
                  <Text style={[styles.clearText, { color: theme.colors.textMuted }]}>
                    ✕
                  </Text>
                </Pressable>
              ) : null}
            </View>

            {suggestions.length > 0 ? (
              <View
                style={[
                  styles.suggestionsBox,
                  {
                    backgroundColor: theme.colors.surface,
                    borderColor: theme.colors.border,
                  },
                ]}
              >
                <FlatList
                  data={suggestions}
                  keyExtractor={item => item.id}
                  keyboardShouldPersistTaps="handled"
                  style={styles.suggestionsList}
                  renderItem={({ item }) => (
                    <Pressable
                      onPress={() => handleSelectSuggestion(item)}
                      style={({ pressed }) => [
                        styles.suggestionRow,
                        {
                          borderBottomColor: theme.colors.border,
                          backgroundColor: pressed
                            ? `${theme.colors.primary}12`
                            : 'transparent',
                        },
                      ]}
                    >
                      <Text style={styles.suggestionPin}>📍</Text>
                      <View style={styles.suggestionTextCol}>
                        <Text
                          style={[
                            styles.suggestionTitle,
                            { color: theme.colors.text },
                          ]}
                          numberOfLines={1}
                        >
                          {item.title}
                        </Text>
                        <Text
                          style={[
                            styles.suggestionSubtitle,
                            { color: theme.colors.textMuted },
                          ]}
                          numberOfLines={1}
                        >
                          {item.subtitle}
                        </Text>
                      </View>
                    </Pressable>
                  )}
                />
              </View>
            ) : null}
          </View>

          {/* Centered Target Pin (Uber/Pathao style) */}
          <View pointerEvents="none" style={styles.pinWrapper}>
            <View style={[styles.pinCallout, { backgroundColor: theme.colors.primary }]}>
              <Text style={styles.pinCalloutText}>
                {isBn ? 'সার্ভিস লোকেশন' : 'Service Location'}
              </Text>
            </View>
            <View style={styles.pinIconContainer}>
              <Text style={styles.pinEmoji}>📍</Text>
            </View>
            <View style={styles.pinShadow} />
          </View>

          {/* GPS "My Location" Floating Button */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={isBn ? 'আমার বর্তমান লোকেশন' : 'My Current Location'}
            onPress={handleLocateMe}
            style={({ pressed }) => [
              styles.fab,
              {
                backgroundColor: theme.colors.surfaceElevated,
                borderColor: theme.colors.border,
                opacity: pressed ? 0.8 : 1,
              },
            ]}
          >
            {isLocating ? (
              <ActivityIndicator size="small" color={theme.colors.primary} />
            ) : (
              <Text style={styles.fabIcon}>🎯</Text>
            )}
          </Pressable>
        </View>

        {/* Bottom Details Card */}
        <View
          style={[
            styles.bottomCard,
            {
              paddingBottom: Math.max(insets.bottom, 16) + 16,
              backgroundColor: theme.colors.surface,
              borderTopColor: theme.colors.border,
            },
          ]}
        >
          <View style={styles.addressRow}>
            <Text style={styles.addressIcon}>🏠</Text>
            <View style={styles.addressTextCol}>
              <Text style={[styles.addressLabel, { color: theme.colors.textMuted }]}>
                {isBn ? 'চিহ্নিত এলাকা ও ঠিকানা:' : 'Selected Location:'}
              </Text>
              {isGeocoding ? (
                <View style={styles.loadingRow}>
                  <ActivityIndicator size="small" color={theme.colors.primary} />
                  <Text style={[styles.loadingText, { color: theme.colors.textMuted }]}>
                    {isBn ? 'ঠিকানা খোঁজা হচ্ছে...' : 'Detecting address...'}
                  </Text>
                </View>
              ) : (
                <>
                  <Text
                    style={[styles.addressText, { color: theme.colors.text }]}
                    numberOfLines={2}
                  >
                    {selectedAddress?.address ||
                      (isBn ? 'লোকেশন লোড হচ্ছে...' : 'Locating...')}
                  </Text>
                  {selectedAddress?.fullAddress &&
                  selectedAddress.fullAddress !== selectedAddress.address ? (
                    <Text
                      style={[styles.addressDetailText, { color: theme.colors.textMuted }]}
                      numberOfLines={2}
                    >
                      {selectedAddress.fullAddress}
                    </Text>
                  ) : null}
                </>
              )}
            </View>
          </View>

          {/* District & Area Breakdown Badge */}
          {selectedAddress?.district || selectedAddress?.city ? (
            <View
              style={[
                styles.locationMetaBadge,
                {
                  backgroundColor: `${theme.colors.primary}10`,
                  borderColor: `${theme.colors.primary}30`,
                },
              ]}
            >
              <Text style={[styles.locationMetaText, { color: theme.colors.primary }]}>
                📍 {[selectedAddress.city, selectedAddress.district, selectedAddress.postal_code ? `পোস্ট: ${selectedAddress.postal_code}` : ''].filter(Boolean).join(' · ')}
              </Text>
            </View>
          ) : (
            <View style={styles.spacerSmall} />
          )}

          <Pressable
            accessibilityRole="button"
            onPress={handleConfirm}
            style={({ pressed }) => [
              styles.confirmBtn,
              {
                backgroundColor: theme.colors.primary,
                opacity: pressed ? 0.9 : 1,
              },
            ]}
          >
            <Text style={styles.confirmBtnText}>
              {isBn ? 'এই লোকেশন নিশ্চিত করুন' : 'Confirm This Location'}
            </Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    minHeight: 56,
    paddingBottom: 10,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: StyleSheet.hairlineWidth,
    zIndex: 10,
  },
  searchOverlay: {
    position: 'absolute',
    top: 12,
    left: 12,
    right: 12,
    zIndex: 20,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 46,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    gap: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.14,
    shadowRadius: 4,
    elevation: 5,
  },
  searchIcon: {
    fontSize: 16,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    paddingVertical: 6,
  },
  clearText: {
    fontSize: 16,
    fontWeight: '600',
    paddingHorizontal: 4,
  },
  suggestionsBox: {
    marginTop: 6,
    borderRadius: 12,
    borderWidth: 1,
    maxHeight: 240,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.16,
    shadowRadius: 5,
    elevation: 6,
  },
  suggestionsList: {
    maxHeight: 240,
  },
  suggestionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 10,
  },
  suggestionPin: {
    fontSize: 16,
  },
  suggestionTextCol: {
    flex: 1,
  },
  suggestionTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  suggestionSubtitle: {
    fontSize: 12,
    marginTop: 2,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  closeBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeIcon: {
    fontSize: 20,
    fontWeight: '600',
  },
  mapContainer: {
    flex: 1,
    position: 'relative',
  },
  map: {
    ...StyleSheet.absoluteFill,
  },
  pinWrapper: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    transform: [{ translateX: -60 }, { translateY: -60 }],
    width: 120,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pinCallout: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    marginBottom: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 4,
  },
  pinCalloutText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '700',
  },
  pinIconContainer: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pinEmoji: {
    fontSize: 38,
  },
  pinShadow: {
    width: 14,
    height: 6,
    borderRadius: 7,
    backgroundColor: 'rgba(0,0,0,0.25)',
    marginTop: -4,
  },
  fab: {
    position: 'absolute',
    right: 16,
    bottom: 20,
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 3,
    elevation: 4,
  },
  fabIcon: {
    fontSize: 22,
  },
  bottomCard: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: Platform.OS === 'ios' ? 36 : 24,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 8,
  },
  addressRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    marginBottom: 8,
  },
  addressIcon: {
    fontSize: 24,
    marginTop: 2,
  },
  addressTextCol: {
    flex: 1,
  },
  addressLabel: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 2,
    textTransform: 'uppercase',
  },
  addressText: {
    fontSize: 15,
    fontWeight: '600',
    lineHeight: 20,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 2,
  },
  loadingText: {
    fontSize: 14,
  },
  addressDetailText: {
    fontSize: 12,
    lineHeight: 16,
    marginTop: 4,
  },
  locationMetaBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    marginBottom: 16,
    alignSelf: 'flex-start',
  },
  locationMetaText: {
    fontSize: 12,
    fontWeight: '600',
  },
  spacerSmall: {
    height: 12,
  },
  confirmBtn: {
    height: 50,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmBtnText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '700',
  },
});
