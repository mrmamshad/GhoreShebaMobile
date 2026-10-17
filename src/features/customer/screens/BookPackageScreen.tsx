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
import { customerQueryKeys, usePackage } from '@features/customer/hooks';
import { getApiErrorMessage } from '@shared/api';
import {
  Button,
  Card,
  DateTimeField,
  ErrorState,
  Input,
  LoadingSpinner,
  PriceTag,
  Screen,
} from '@shared/components';
import { useKeyboardAwareScroll } from '@shared/hooks';
import { useTheme } from '@shared/theme';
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

  const bookMutation = useMutation({
    mutationFn: (payload: CreateBookingPayload) =>
      customerApi.createBooking(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: customerQueryKeys.all });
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
      setFormError('Please choose a start date');
      return;
    }
    bookMutation.mutate({
      service_package_id: pkg.id,
      start_date: startDate,
      start_time: startTime || undefined,
      end_date: endDate || undefined,
      end_time: endTime || undefined,
      notes: notes || undefined,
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
              Your service request has been submitted. You can track it in My
              Orders.
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setSuccessVisible(false);
                nav
                  .getParent<NativeStackNavigationProp<CustomerTabParamList>>()
                  ?.navigate('OrdersTab', { screen: 'MyOrders' } as never);
              }}
              style={({ pressed }) => [
                styles.okBtn,
                { opacity: pressed ? 0.6 : 1 },
              ]}
            >
              <Text
                style={[
                  styles.okText,
                  { color: theme.colors.success, fontWeight: '700' },
                ]}
              >
                OK
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal>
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
});
