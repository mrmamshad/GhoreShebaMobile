import React, { useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  ScrollView,
} from 'react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { customerApi } from '@features/customer/api';
import type { CreateBookingPayload } from '@features/customer/api';
import {
  customerQueryKeys,
  usePackage,
  usePayInCash,
} from '@features/customer/hooks';
import { getApiErrorMessage } from '@shared/api';
import {
  Button,
  Card,
  DateTimeField,
  ErrorState,
  Input,
  LoadingSpinner,
  LocationPickerModal,
  PriceTag,
  Screen,
} from '@shared/components';
import { useKeyboardAwareScroll } from '@shared/hooks';
import { useTheme } from '@shared/theme';
import { useLanguage } from '@i18n/LanguageContext';
import { encodeGpsInNotes } from '@shared/lib';
import type { SelectedLocation } from '@shared/types/location';
import type {
  CustomerBrowseStackParamList,
  CustomerTabParamList,
} from '@navigation/types';

type Route = RouteProp<CustomerBrowseStackParamList, 'BookPackage'>;
type Nav = NativeStackNavigationProp<CustomerBrowseStackParamList>;

/**
 * Bookings can't start in the past, so lock the date picker to today onward.
 */
const startOfToday = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
};

const parseYmd = (value: string): Date | null => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return null;
  const [, y, mo, d] = m;
  const dt = new Date(Number(y), Number(mo) - 1, Number(d));
  return Number.isNaN(dt.getTime()) ? null : dt;
};

export const BookPackageScreen: React.FC = () => {
  const { theme } = useTheme();
  const { language } = useLanguage();
  const isBn = language === 'bn';

  const route = useRoute<Route>();
  const nav = useNavigation<Nav>();
  const queryClient = useQueryClient();

  const {
    data: pkg,
    isLoading,
    isError,
    error,
    refetch,
  } = usePackage(route.params.packageId);

  const [startDate, setStartDate] = useState('');
  const [startTime, setStartTime] = useState('');
  const [endDate, setEndDate] = useState('');
  const [endTime, setEndTime] = useState('');
  const [notes, setNotes] = useState('');
  const [address, setAddress] = useState('');
  const [selectedLocation, setSelectedLocation] = useState<SelectedLocation | null>(null);
  const [mapModalVisible, setMapModalVisible] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [successVisible, setSuccessVisible] = useState(false);

  const {
    scrollRef,
    keyboardBottomPadding,
    registerTarget,
    scrollTargetIntoView,
  } = useKeyboardAwareScroll();

  const minStartDate = useMemo(() => startOfToday(), []);
  const minEndDate = useMemo(
    () => parseYmd(startDate) ?? minStartDate,
    [startDate, minStartDate],
  );

  const [createdRequestId, setCreatedRequestId] = useState<number | null>(null);

  const payInCashMutation = usePayInCash();
  const bookMutation = useMutation({
    mutationFn: (payload: CreateBookingPayload) =>
      customerApi.createBooking(payload),
    onSuccess: created => {
      queryClient.invalidateQueries({ queryKey: customerQueryKeys.all });
      setCreatedRequestId(created?.id ?? null);
      setSuccessVisible(true);
    },
  });

  if (isLoading) return <LoadingSpinner />;
  if (isError || !pkg) {
    return (
      <ErrorState
        message={getApiErrorMessage(error, 'Failed to load package')}
        onRetry={refetch}
      />
    );
  }

  const handleSubmit = () => {
    setFormError(null);
    if (!startDate) {
      setFormError(isBn ? 'শুরুর তারিখ নির্বাচন করুন' : 'Please choose a start date');
      return;
    }
    const finalNotes = encodeGpsInNotes(
      notes,
      selectedLocation?.latitude,
      selectedLocation?.longitude,
    );
    bookMutation.mutate({
      service_package_id: pkg.id,
      start_date: startDate,
      start_time: startTime || undefined,
      end_date: endDate || undefined,
      end_time: endTime || undefined,
      address: address || selectedLocation?.address || undefined,
      latitude: selectedLocation?.latitude,
      longitude: selectedLocation?.longitude,
      notes: finalNotes || undefined,
    });
  };

  const submitError = bookMutation.isError
    ? getApiErrorMessage(bookMutation.error, 'Failed to place booking')
    : null;

  return (
    <Screen>
      <KeyboardAvoidingView
        style={styles.flex}
        // On Android the manifest already sets windowSoftInputMode="adjustResize"
        // which resizes the window when the keyboard appears — using
        // KeyboardAvoidingView on top of that causes a double shift and hides
        // the focused field. So only apply padding-based avoidance on iOS.
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
      >
        <ScrollView
          ref={scrollRef}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          // Only iOS reliably supports this; on Android it can double-shift
          // when combined with adjustResize.
          automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
          contentContainerStyle={[
            styles.content,
            {
              padding: theme.spacing.lg,
              // Pad the bottom by the keyboard height so the ScrollView
              // has enough room to scroll the Notes field above the
              // keyboard. `keyboardBottomPadding` is 0 on iOS (where
              // `automaticallyAdjustKeyboardInsets` handles it) so we can
              // add it unconditionally.
              paddingBottom: keyboardBottomPadding + 48,
            },
          ]}
        >
          <Card>
            <Text style={[styles.name, { color: theme.colors.text }]}>
              {pkg.name}
            </Text>
            <View style={styles.priceRow}>
              <PriceTag amount={pkg.price} />
            </View>
          </Card>

          <View style={{ height: theme.spacing.lg }} />

          <Card>
            {formError || submitError ? (
              <View
                style={[
                  styles.errorBanner,
                  {
                    backgroundColor: `${theme.colors.danger}14`,
                    borderRadius: theme.radius.md,
                  },
                ]}
              >
                <Text
                  style={[styles.errorText, { color: theme.colors.danger }]}
                >
                  {formError ?? submitError}
                </Text>
              </View>
            ) : null}

            <DateTimeField
              label="Start date"
              mode="date"
              value={startDate}
              onChange={next => {
                setStartDate(next);
                // If the previously chosen end date is now before the new
                // start date, clear it so the picker can't stay in an
                // invalid state.
                const start = parseYmd(next);
                const end = parseYmd(endDate);
                if (start && end && end < start) setEndDate('');
              }}
              placeholder="Tap to choose start date"
              minimumDate={minStartDate}
            />
            <DateTimeField
              label="Start time (optional)"
              mode="time"
              value={startTime}
              onChange={setStartTime}
              placeholder="Tap to choose start time"
              clearable
            />
            <DateTimeField
              label="End date (optional)"
              mode="date"
              value={endDate}
              onChange={setEndDate}
              placeholder="Tap to choose end date"
              minimumDate={minEndDate}
              clearable
            />
            <DateTimeField
              label="End time (optional)"
              mode="time"
              value={endTime}
              onChange={setEndTime}
              placeholder="Tap to choose end time"
              clearable
            />
            {/* Address & Map Selection */}
            <View ref={registerTarget('address')} collapsable={false}>
              <Input
                label={isBn ? 'বাসার ঠিকানা (ঠিকানা বা এলাকা)' : 'Service Address'}
                value={address}
                onChangeText={setAddress}
                placeholder={
                  isBn
                    ? 'বাড়ি নং, রোড নং, এলাকা (উদাঃ বাড়ি ১২, রোড ৪, উত্তরা)'
                    : 'House no, Road no, Area (e.g. House 12, Road 4, Uttara)'
                }
                autoCapitalize="sentences"
                onFocus={() => scrollTargetIntoView('address')}
              />
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={isBn ? 'ম্যাপে লোকেশন চিহ্নিত করুন' : 'Select location on map'}
              onPress={() => setMapModalVisible(true)}
              style={({ pressed }) => [
                styles.mapSelectBtn,
                {
                  borderColor: selectedLocation ? theme.colors.primary : theme.colors.border,
                  backgroundColor: selectedLocation
                    ? `${theme.colors.primary}12`
                    : theme.colors.surfaceElevated,
                  opacity: pressed ? 0.75 : 1,
                },
              ]}
            >
              <Text style={styles.mapBtnIcon}>📍</Text>
              <View style={styles.mapBtnTextCol}>
                <Text
                  style={[
                    styles.mapBtnTitle,
                    {
                      color: selectedLocation
                        ? theme.colors.primary
                        : theme.colors.text,
                    },
                  ]}
                >
                  {selectedLocation
                    ? (isBn ? 'ম্যাপে লোকেশন চিহ্নিত হয়েছে' : 'Location Pinned on Map')
                    : (isBn ? 'ম্যাপ থেকে বাসার সঠিক লোকেশন বেছে নিন' : 'Pin Exact Location on Map')}
                </Text>
                {selectedLocation ? (
                  <Text
                    style={[styles.mapBtnSubtitle, { color: theme.colors.textMuted }]}
                    numberOfLines={1}
                  >
                    {selectedLocation.shortName || selectedLocation.address} · {isBn ? 'পরিবর্তন করতে ট্যাপ করুন' : 'Tap to change'}
                  </Text>
                ) : (
                  <Text
                    style={[styles.mapBtnSubtitle, { color: theme.colors.textMuted }]}
                  >
                    {isBn
                      ? 'সেবাদাতা যেন সহজে আপনার বাড়ি চিনতে পারেন'
                      : 'Helps provider navigate directly to your door'}
                  </Text>
                )}
              </View>
              <Text style={[styles.mapBtnArrow, { color: theme.colors.primary }]}>›</Text>
            </Pressable>

            <View style={{ height: theme.spacing.md }} />

            <View ref={registerTarget('notes')} collapsable={false}>
              <Input
                label="Notes (optional)"
                value={notes}
                onChangeText={setNotes}
                placeholder="Anything the provider should know"
                autoCapitalize="sentences"
                multiline
                numberOfLines={4}
                textAlignVertical="top"
                style={styles.notesInput}
                blurOnSubmit={false}
                returnKeyType="default"
                onFocus={() => scrollTargetIntoView('notes')}
              />
            </View>

            <View style={{ height: theme.spacing.sm }} />
            <Button
              title="Confirm booking"
              size="lg"
              onPress={handleSubmit}
              loading={bookMutation.isPending}
              disabled={bookMutation.isPending}
            />
          </Card>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* "Booking placed" success dialog. Title bold dark-brown, subtitle
          dark-brown, OK text green with no background fill. */}
      <Modal
        visible={successVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setSuccessVisible(false)}
      >
        <View style={styles.modalRoot}>
          <Pressable
            style={[styles.backdrop, { backgroundColor: theme.colors.overlay }]}
            onPress={() => setSuccessVisible(false)}
          />
          <View
            style={[
              styles.dialog,
              { backgroundColor: theme.colors.surfaceElevated },
            ]}
          >
            <Text style={[styles.successTitle, { color: theme.colors.text }]}>
              Booking placed
            </Text>
            <Text style={[styles.successMessage, { color: theme.colors.text }]}>
              {isBn
                ? 'আপনার সার্ভিস রিকোয়েস্ট জমা হয়েছে। আপনি এখনই পেমেন্ট করতে পারেন অথবা ক্যাশে পরিশোধ করতে পারেন।'
                : 'Your service request has been submitted. You can pay now or choose to pay in cash.'}
            </Text>
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 8 }}>
              <Pressable
                accessibilityRole="button"
                disabled={payInCashMutation.isPending}
                onPress={async () => {
                  // Record the cash choice first so the admin sees it; if it
                  // fails the customer can retry from the order page.
                  if (createdRequestId) {
                    try {
                      await payInCashMutation.mutateAsync(createdRequestId);
                    } catch {
                      // Handled on the order detail screen.
                    }
                  }
                  setSuccessVisible(false);
                  if (createdRequestId) {
                    nav
                      .getParent<NativeStackNavigationProp<CustomerTabParamList>>()
                      ?.navigate('OrdersTab', {
                        screen: 'OrderDetail',
                        params: { requestId: createdRequestId },
                      } as never);
                  } else {
                    nav
                      .getParent<NativeStackNavigationProp<CustomerTabParamList>>()
                      ?.navigate('OrdersTab', { screen: 'MyOrders' } as never);
                  }
                }}
                style={({ pressed }) => [
                  styles.okBtn,
                  {
                    flex: 1,
                    borderWidth: 1,
                    borderColor: theme.colors.border,
                    borderRadius: 10,
                    paddingVertical: 10,
                    alignItems: 'center',
                    opacity: pressed ? 0.6 : 1,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.okText,
                    { color: theme.colors.text, fontWeight: '700' },
                  ]}
                >
                  {isBn ? 'ক্যাশে পরিশোধ' : 'Pay in Cash'}
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  setSuccessVisible(false);
                  if (createdRequestId) {
                    nav
                      .getParent<NativeStackNavigationProp<CustomerTabParamList>>()
                      ?.navigate('OrdersTab', {
                        screen: 'Payment',
                        params: { requestId: createdRequestId },
                      } as never);
                  } else {
                    nav
                      .getParent<NativeStackNavigationProp<CustomerTabParamList>>()
                      ?.navigate('OrdersTab', { screen: 'MyOrders' } as never);
                  }
                }}
                style={({ pressed }) => [
                  styles.okBtn,
                  {
                    flex: 1,
                    backgroundColor: theme.colors.primary,
                    borderRadius: 10,
                    paddingVertical: 10,
                    alignItems: 'center',
                    opacity: pressed ? 0.8 : 1,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.okText,
                    { color: '#ffffff', fontWeight: '700' },
                  ]}
                >
                  {isBn ? 'পে নাও' : 'Pay Now'}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <LocationPickerModal
        visible={mapModalVisible}
        onClose={() => setMapModalVisible(false)}
        initialLocation={
          selectedLocation
            ? {
                latitude: selectedLocation.latitude,
                longitude: selectedLocation.longitude,
              }
            : null
        }
        onSelectLocation={loc => {
          setSelectedLocation(loc);
          if (!address.trim() && loc.address) {
            setAddress(loc.address);
          }
        }}
      />
    </Screen>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  // Modest bottom padding so the submit button is comfortably reachable
  // without accidentally pushing the Notes field off-screen when the
  // keyboard appears (Android windowSoftInputMode=adjustResize handles the
  // shift for us).
  content: { paddingBottom: 48 },
  name: { fontSize: 18, fontWeight: '700', marginBottom: 8 },
  priceRow: {},
  errorBanner: { padding: 12, marginBottom: 12 },
  errorText: { fontSize: 13, fontWeight: '500' },
  notesInput: { minHeight: 96, paddingTop: 8, paddingBottom: 8 },

  /* success dialog (centered, alert-like) */
  modalRoot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 0,
  },
  dialog: {
    width: '100%',
    maxWidth: 340,
    borderRadius: 16,
    paddingHorizontal: 20,
    paddingTop: 22,
    paddingBottom: 16,
    zIndex: 1,
    alignItems: 'center',
  },
  successTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 8,
    textAlign: 'center',
  },
  successMessage: {
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    marginBottom: 16,
  },
  okBtn: {
    paddingHorizontal: 24,
    paddingVertical: 10,
  },
  okText: { fontSize: 16 },

  mapSelectBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    marginTop: 8,
    gap: 12,
  },
  mapBtnIcon: {
    fontSize: 24,
  },
  mapBtnTextCol: {
    flex: 1,
  },
  mapBtnTitle: {
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 2,
  },
  mapBtnSubtitle: {
    fontSize: 12,
    lineHeight: 16,
  },
  mapBtnArrow: {
    fontSize: 20,
    fontWeight: '700',
  },
});
