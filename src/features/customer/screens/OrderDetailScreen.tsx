import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Image,
  Linking,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useBottomTabBarHeight } from '@react-navigation/bottom-tabs';
import Toast from 'react-native-toast-message';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  useFocusEffect,
  useNavigation,
  useRoute,
} from '@react-navigation/native';
import type { RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { formatProviderLocation } from '@api';
import { useServiceCategories } from '@features/auth/hooks';
import { customerApi } from '@features/customer/api';
import { useLanguage } from '@i18n/LanguageContext';
import {
  customerQueryKeys,
  useMyRequest,
  usePayInCash,
  useServicePayment,
} from '@features/customer/hooks';
import {
  downloadInvoice,
  saveInvoiceToDevice,
} from '@features/customer/lib/invoice';
import { InvoicePreviewModal } from '@features/customer/components/InvoicePreviewModal';
import { LiveTrackingCard } from '@features/customer/components/LiveTrackingCard';
import { useAuth } from '@features/auth/context';
import { getApiErrorMessage } from '@shared/api';
import {
  Button,
  Card,
  DigitalIdCard,
  ErrorState,
  LoadingSpinner,
  Screen,
  ShiftScheduleCard,
  StatusPill,
} from '@shared/components';
import { useTheme } from '@shared/theme';
import { resolveStorageUrl, getAvatarPath } from '@shared/lib';
import {
  StarRating,
  useMyReviewForRequest,
  useReviewsForRequest,
} from '@features/reviews';
import type { CustomerOrdersStackParamList } from '@navigation/types';

/**
 * Build a JS Date from the API's separate date + optional time strings.
 * Returns null when the date is missing/unparsable so callers can fall back.
 */
const combineDateTime = (
  dateStr?: string | null,
  timeStr?: string | null,
): Date | null => {
  if (!dateStr) return null;
  // Backend stores dates as `YYYY-MM-DD` and times as `HH:mm[:ss]`.
  // Constructing with the `T` separator avoids timezone parsing surprises
  // on Android where a bare space isn't ISO-8601.
  const iso = timeStr ? `${dateStr}T${timeStr}` : `${dateStr}T00:00:00`;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d;
};

const formatLongDate = (d: Date, locale: string) =>
  d.toLocaleDateString(locale, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

const formatTime = (d: Date, locale: string) =>
  d.toLocaleTimeString(locale, {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });

const humanizeDuration = (
  start: Date | null,
  end: Date | null,
  locale: string,
): string | null => {
  if (!start || !end) return null;
  const ms = end.getTime() - start.getTime();
  if (ms <= 0) return null;
  const minutes = Math.round(ms / 60_000);
  const hours = Math.round(ms / 3_600_000);
  const days = Math.round(ms / 86_400_000);
  const isBn = locale.startsWith('bn');
  if (minutes < 60) return isBn ? `${minutes} মিনিট` : `${minutes} min`;
  if (hours < 24) return isBn ? `${hours} ঘণ্টা` : `${hours} hr`;
  return isBn ? `${days} দিন` : `${days} day${days === 1 ? '' : 's'}`;
};

type Route = RouteProp<CustomerOrdersStackParamList, 'OrderDetail'>;
type Nav = NativeStackNavigationProp<
  CustomerOrdersStackParamList,
  'OrderDetail'
>;

export const OrderDetailScreen: React.FC = () => {
  const { theme } = useTheme();
  const { language } = useLanguage();
  const { labelFor } = useServiceCategories();
  // Map our two-letter language code to a locale that `toLocaleDateString`
  // understands and gives good Bengali numerals / month names for.
  const locale = language === 'bn' ? 'bn-BD' : 'en-US';
  const route = useRoute<Route>();
  const navigation = useNavigation<Nav>();
  const queryClient = useQueryClient();
  // Must be called unconditionally (Rules of Hooks) — the tab bar height is
  // still needed once the loading/error early-returns are past.
  const tabBarHeight = useBottomTabBarHeight();

  const { data, isLoading, isError, error, refetch } = useMyRequest(
    route.params.requestId,
  );
  const paymentInfo = useServicePayment(route.params.requestId);

  const schedule = useMemo(() => {
    const start = combineDateTime(data?.start_date, data?.start_time);
    const end = combineDateTime(data?.end_date, data?.end_time);
    return {
      start,
      end,
      hasStartTime: Boolean(data?.start_time),
      hasEndTime: Boolean(data?.end_time),
      duration: humanizeDuration(start, end, locale),
    };
  }, [
    data?.start_date,
    data?.start_time,
    data?.end_date,
    data?.end_time,
    locale,
  ]);

  const cancelMutation = useMutation({
    mutationFn: () => customerApi.cancelBooking(route.params.requestId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: customerQueryKeys.all });
      setCancelledNoticeOpen(true);
    },
    onError: err => {
      Alert.alert(
        'Cancellation failed',
        getApiErrorMessage(err, 'Could not cancel this booking.'),
      );
    },
  });

  // Review flow: only enabled once the request is completed so we don't
  // waste a network call while the request is still in flight.
  const isCompleted = data?.status === 'completed';

  const paymentStatus = paymentInfo.data?.payment_status ?? 'unpaid';
  const paymentStatusLabel =
    paymentStatus === 'paid'
      ? 'Paid'
      : paymentStatus === 'pending'
        ? 'Pending verification'
        : paymentStatus === 'rejected'
          ? 'Rejected'
          : 'Unpaid';
  const paymentStatusColor =
    paymentStatus === 'paid'
      ? theme.colors.success
      : paymentStatus === 'rejected'
        ? theme.colors.danger
        : paymentStatus === 'pending'
          ? theme.colors.warning
          : theme.colors.textMuted;

  const payInCashMutation = usePayInCash();
  const isBnLang = language === 'bn';

  const showPaymentCard =
    data?.status === 'pending' ||
    data?.status === 'assigned' ||
    data?.status === 'active' ||
    isCompleted ||
    paymentStatus !== 'unpaid';
  const { data: myReview, refetch: refetchMyReview } = useMyReviewForRequest(
    route.params.requestId,
    isCompleted,
  );
  // Also pull the full review list so we can surface what the provider
  // wrote about *this customer*. Degrades gracefully to an empty array
  // if the backend hasn't yet shipped `/reviews/service-requests/:id`.
  const { data: allReviews } = useReviewsForRequest(
    route.params.requestId,
    isCompleted,
  );
  const providerReview = useMemo(
    () => allReviews?.find(r => r.author?.role === 'provider') ?? null,
    [allReviews],
  );

  // Review submission itself now lives on the dedicated WriteReviewScreen
  // (it manages its own useCreateReview + error state); this screen just
  // navigates to it. When the user returns from that screen, refetch
  // the order's own review so the "Your review" section flips to the
  // submitted state without a manual pull-to-refresh.
  //
  // The order and its payment are refetched on re-focus too (the first
  // focus is skipped: the queries are already loading on mount), so a
  // payment the admin marks as received shows up when the customer
  // comes back to this screen instead of after the 30s cache expires.
  const hasFocusedOnce = useRef(false);
  const refetchPayment = paymentInfo.refetch;
  useFocusEffect(
    useCallback(() => {
      refetchMyReview();
      if (hasFocusedOnce.current) {
        refetch();
        refetchPayment();
      }
      hasFocusedOnce.current = true;
    }, [refetchMyReview, refetch, refetchPayment]),
  );

  // Pull-to-refresh: reload everything this screen shows.
  const [refreshing, setRefreshing] = useState(false);
  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await Promise.all([refetch(), refetchPayment(), refetchMyReview()]);
    } finally {
      setRefreshing(false);
    }
  }, [refetch, refetchPayment, refetchMyReview]);

  const { user } = useAuth();
  const [invoicePreviewOpen, setInvoicePreviewOpen] = useState(false);
  const [invoiceBusy, setInvoiceBusy] = useState<null | 'save' | 'share'>(null);
  // Native Alert.alert can't be re-coloured (dark-brown title/subtitle,
  // green destructive action), so the cancel confirmation is a themed RN
  // Modal rendered below.
  const [cancelConfirmOpen, setCancelConfirmOpen] = useState(false);
  const [cancelledNoticeOpen, setCancelledNoticeOpen] = useState(false);
  const [idCardModalOpen, setIdCardModalOpen] = useState(false);

  const runInvoiceAction = useCallback(
    async (kind: 'save' | 'share') => {
      if (!data || invoiceBusy) return;
      setInvoiceBusy(kind);
      try {
        if (kind === 'save') {
          await saveInvoiceToDevice({ request: data, customer: user ?? null });
          // Success toast — the native module has also posted a system
          // notification, but the in-app confirmation gives the user
          // immediate feedback without them having to pull the shade.
          Toast.show({
            type: 'success',
            text1: 'Invoice downloaded',
            text2: 'Saved to your Downloads folder',
            visibilityTime: 3000,
          });
        } else {
          await downloadInvoice({ request: data, customer: user ?? null });
        }
      } catch (err) {
        const native = (err as { message?: string })?.message;
        const fallback = getApiErrorMessage(
          err,
          'Could not generate the invoice PDF.',
        );
        Alert.alert('Invoice', native ? native : fallback);
      } finally {
        setInvoiceBusy(null);
      }
    },
    [data, invoiceBusy, user],
  );

  const [avatarLoadError, setAvatarLoadError] = useState(false);

  const providerAvatarPath = useMemo(
    () => getAvatarPath(data?.assigned_user),
    [data?.assigned_user],
  );
  const providerAvatarUrl = useMemo(
    () => resolveStorageUrl(providerAvatarPath),
    [providerAvatarPath],
  );

  if (isLoading) return <LoadingSpinner />;
  if (isError || !data) {
    return (
      <ErrorState
        message={getApiErrorMessage(error, 'Failed to load order')}
        onRetry={refetch}
      />
    );
  }

  const canCancel = data.status === 'pending' || data.status === 'active';
  const pkg = data.service_package;
  const provider = data.assigned_user;
  const shifts = data.shifts ?? [];
  const hospital = data.assigned_hospital;

  const call = () => {
    if (!provider?.phone) return;
    Linking.openURL(`tel:${provider.phone}`).catch(() =>
      Alert.alert('Unable to open dialer'),
    );
  };

  return (
    // The customer tab bar already occupies the bottom safe-area, so
    // asking `Screen` to also apply a bottom SafeAreaView inset stacks
    // extra padding under the tab bar and pushes the ScrollView content
    // (Cancel booking / Download invoice cards) partially behind it.
    // Drop the bottom edge here and let the ScrollView's dynamic
    // `paddingBottom = tabBarHeight + spacing.lg` handle the clearance.
    <Screen edges={['top', 'left', 'right']}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          {
            padding: theme.spacing.lg,
            gap: theme.spacing.lg,
            paddingBottom: tabBarHeight + theme.spacing.lg,
          },
        ]}
        showsVerticalScrollIndicator
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            colors={[theme.colors.primary]}
            tintColor={theme.colors.primary}
          />
        }
      >
        <Card>
          <View style={styles.headerRow}>
            <Text style={[styles.title, { color: theme.colors.text }]}>
              {pkg?.name ?? 'Service request'}
            </Text>
            <StatusPill status={data.status} colored />
          </View>
          <Text style={[styles.meta, { color: theme.colors.textMuted }]}>
            Booked on {data.created_at?.slice(0, 10) ?? '—'}
          </Text>
        </Card>

        {/* Live Tracking / Service Location Card */}
        <LiveTrackingCard request={data} onCallProvider={call} />

        <Card>
          <Text
            style={[styles.sectionLabel, { color: theme.colors.textMuted }]}
          >
            SCHEDULE
          </Text>

          <View style={styles.scheduleRow}>
            {/* STARTS */}
            <View style={styles.scheduleCol}>
              <Text
                style={[
                  styles.scheduleColLabel,
                  { color: theme.colors.textMuted },
                ]}
              >
                STARTS
              </Text>
              {schedule.start ? (
                <>
                  <Text
                    style={[styles.scheduleDate, { color: theme.colors.text }]}
                  >
                    {formatLongDate(schedule.start, locale)}
                  </Text>
                  <Text
                    style={[
                      styles.scheduleTime,
                      {
                        color: schedule.hasStartTime
                          ? theme.colors.primary
                          : theme.colors.textMuted,
                      },
                    ]}
                  >
                    {schedule.hasStartTime
                      ? formatTime(schedule.start, locale)
                      : '—'}
                  </Text>
                </>
              ) : (
                <Text style={[styles.body, { color: theme.colors.textMuted }]}>
                  —
                </Text>
              )}
            </View>

            {/* Divider */}
            <View
              style={[
                styles.scheduleDivider,
                { backgroundColor: theme.colors.border },
              ]}
            />

            {/* ENDS */}
            <View style={styles.scheduleCol}>
              <Text
                style={[
                  styles.scheduleColLabel,
                  { color: theme.colors.textMuted },
                ]}
              >
                ENDS
              </Text>
              {schedule.end ? (
                <>
                  <Text
                    style={[styles.scheduleDate, { color: theme.colors.text }]}
                  >
                    {formatLongDate(schedule.end, locale)}
                  </Text>
                  <Text
                    style={[
                      styles.scheduleTime,
                      {
                        color: schedule.hasEndTime
                          ? theme.colors.primary
                          : theme.colors.textMuted,
                      },
                    ]}
                  >
                    {schedule.hasEndTime
                      ? formatTime(schedule.end, locale)
                      : '—'}
                  </Text>
                </>
              ) : (
                <Text style={[styles.body, { color: theme.colors.textMuted }]}>
                  —
                </Text>
              )}
            </View>
          </View>

          {schedule.duration ? (
            <View
              style={[
                styles.durationPill,
                {
                  backgroundColor: theme.colors.primarySoft,
                  borderColor: theme.colors.border,
                },
              ]}
            >
              <Text
                style={[styles.durationText, { color: theme.colors.primary }]}
              >
                {schedule.duration}
              </Text>
            </View>
          ) : null}
        </Card>

        {shifts.length > 0 ? (
          <ShiftScheduleCard
            shifts={shifts}
            onPressShift={(shift, avatarUrl) => {
              // Same gate as the single-provider card: profile only while active.
              if (data.status !== 'active' || !shift.user) return;
              navigation.navigate('ProviderProfile', {
                providerId: shift.user.id,
                providerName: shift.user.name,
                serviceRequestId: data.id,
                avatarUrl: avatarUrl ?? undefined,
              });
            }}
          />
        ) : (
        <Card>
          <View style={styles.headerRow}>
            <Text
              style={[styles.sectionLabel, { color: theme.colors.textMuted }]}
            >
              SERVICE PROVIDER
            </Text>
            {/* Profile + contact unlock only while the job is `active`.
                 Pre-active (pending/assigned) and post-completion both
                 stay gated — matches the backend mask rule. */}
            {provider && data.status === 'active' ? (
              <Pressable
                hitSlop={10}
                onPress={() =>
                  navigation.navigate('ProviderProfile', {
                    providerId: provider.id,
                    providerName: provider.name,
                    serviceRequestId: data.id,
                    avatarUrl: providerAvatarUrl ?? undefined,
                  })
                }
              >
                <Text
                  style={[
                    styles.viewProfileHint,
                    { color: theme.colors.primary },
                  ]}
                >
                  View profile ›
                </Text>
              </Pressable>
            ) : null}
          </View>
          {provider ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Open ${provider.name}'s profile`}
              disabled={isCompleted}
              onPress={() =>
                navigation.navigate('ProviderProfile', {
                  providerId: provider.id,
                  providerName: provider.name,
                  serviceRequestId: data.id,
                  avatarUrl: providerAvatarUrl ?? undefined,
                })
              }
              style={({ pressed }) => ({
                opacity: pressed ? 0.6 : 1,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
              })}
            >
              <View
                style={[
                  styles.providerAvatar,
                  {
                    backgroundColor: theme.colors.primary + '15',
                    borderColor: theme.colors.primary + '30',
                  },
                ]}
              >
                {providerAvatarUrl && !avatarLoadError ? (
                  <Image
                    source={{
                      uri: providerAvatarUrl,
                    }}
                    style={styles.providerAvatarImage}
                    resizeMode="cover"
                    onError={() => setAvatarLoadError(true)}
                    accessibilityLabel={`${provider.name}'s profile photo`}
                  />
                ) : (
                  <Text
                    style={[
                      styles.providerAvatarText,
                      { color: theme.colors.primary },
                    ]}
                  >
                    {provider.name
                      .trim()
                      .split(/\s+/)
                      .slice(0, 2)
                      .map(p => p[0]?.toUpperCase() ?? '')
                      .join('')}
                  </Text>
                )}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.body, { color: theme.colors.text }]}>
                  {provider.name}
                </Text>
                {formatProviderLocation(provider.employee) ? (
                  <Text
                    style={{
                      fontSize: 12,
                      color: theme.colors.textMuted,
                      marginTop: 2,
                      marginBottom: 4,
                    }}
                    numberOfLines={2}
                  >
                    📍 {formatProviderLocation(provider.employee)}
                  </Text>
                ) : null}
                {provider.phone && !isCompleted ? (
                  <Pressable
                    onPress={call}
                    accessibilityRole="button"
                    accessibilityLabel={`Call ${provider.name}`}
                    android_ripple={{
                      color: `${theme.colors.primaryStrong}33`,
                    }}
                    style={({ pressed }) => [
                      styles.callButton,
                      {
                        backgroundColor: theme.colors.primary,
                        opacity: pressed ? 0.85 : 1,
                        transform: [{ scale: pressed ? 0.98 : 1 }],
                      },
                    ]}
                  >
                    <Text style={styles.callButtonText}>Tap to call</Text>
                  </Pressable>
                ) : null}
                {(() => {
                  const types =
                    provider.employee?.registration_types &&
                    provider.employee.registration_types.length > 0
                      ? provider.employee.registration_types
                      : [
                          provider.employee?.primary_registration_type ??
                            provider.type,
                        ].filter((x): x is string => Boolean(x));
                  if (types.length === 0) return null;
                  const labelText = types
                    .map(key => labelFor(key))
                    .join(' · ');
                  return (
                    <Text
                      style={[styles.chip, { color: theme.colors.primary }]}
                      numberOfLines={2}
                    >
                      {labelText}
                    </Text>
                  );
                })()}
              </View>
              <Pressable
                onPress={() => setIdCardModalOpen(true)}
                accessibilityRole="button"
                accessibilityLabel={`View ${provider.name} ID card`}
                hitSlop={6}
                style={({ pressed }) => ({
                  paddingHorizontal: 10,
                  paddingVertical: 7,
                  borderRadius: 8,
                  borderWidth: 1,
                  borderColor: theme.colors.primary + '55',
                  backgroundColor: theme.colors.primary + '12',
                  alignItems: 'center',
                  opacity: pressed ? 0.7 : 1,
                })}
              >
                <Text
                  style={{
                    fontSize: 11,
                    fontWeight: '700',
                    color: theme.colors.primary,
                  }}
                >
                  ID Card
                </Text>
                {provider.employee?.employee_id ? (
                  <Text
                    style={{
                      fontSize: 10,
                      color: theme.colors.textMuted,
                      marginTop: 2,
                    }}
                  >
                    {provider.employee.employee_id}
                  </Text>
                ) : null}
              </Pressable>
            </Pressable>
          ) : (
            <Text style={[styles.body, { color: theme.colors.textMuted }]}>
              A service provider will be assigned soon.
            </Text>
          )}
        </Card>
        )}

        {hospital ? (
          <Card>
            <Text
              style={[styles.sectionLabel, { color: theme.colors.textMuted }]}
            >
              HOSPITAL / CLINIC
            </Text>
            <Text style={[styles.body, { color: theme.colors.text }]}>
              {hospital.name}
            </Text>
            {hospital.clinic_mobile ? (
              <Text style={[styles.body, { color: theme.colors.textMuted }]}>
                {hospital.clinic_mobile}
              </Text>
            ) : null}
          </Card>
        ) : null}

        {data.notes ? (
          <Card>
            <Text
              style={[styles.sectionLabel, { color: theme.colors.textMuted }]}
            >
              NOTES
            </Text>
            <Text style={[styles.body, { color: theme.colors.text }]}>
              {data.notes}
            </Text>
          </Card>
        ) : null}

        {isCompleted ? (
          <Card>
            <Text
              style={[styles.sectionLabel, { color: theme.colors.textMuted }]}
            >
              YOUR REVIEW
            </Text>
            {myReview ? (
              <View>
                <StarRating value={myReview.rating} size={20} showValue />
                {myReview.comment ? (
                  <Text
                    style={[
                      styles.body,
                      {
                        color: theme.colors.text,
                        marginTop: theme.spacing.sm,
                      },
                    ]}
                  >
                    {myReview.comment}
                  </Text>
                ) : null}
                <Text
                  style={[
                    styles.chip,
                    {
                      color: theme.colors.textMuted,
                      marginTop: theme.spacing.xs,
                    },
                  ]}
                >
                  Submitted {myReview.created_at?.slice(0, 10)}
                </Text>
              </View>
            ) : (
              <View>
                <Text
                  style={[
                    styles.body,
                    {
                      color: theme.colors.textMuted,
                      marginBottom: theme.spacing.sm,
                    },
                  ]}
                >
                  How was your service? Rate your service provider to help
                  others.
                </Text>
                <Button
                  title="Rate this service"
                  onPress={() =>
                    navigation.navigate('WriteReview', {
                      requestId: route.params.requestId,
                      providerName: provider?.name ?? undefined,
                    })
                  }
                />
              </View>
            )}
          </Card>
        ) : null}

        {/* The provider's review of the customer for this order — mirror
            of the "CUSTOMER'S REVIEW" section shown on the provider
            side. Only rendered when the provider has actually written
            one, so the section stays absent (rather than appearing
            empty) on completed jobs the provider hasn't reviewed. */}
        {isCompleted && providerReview ? (
          <Card>
            <Text
              style={[styles.sectionLabel, { color: theme.colors.textMuted }]}
            >
              SERVICE PROVIDER'S REVIEW
            </Text>
            <StarRating
              value={providerReview.rating}
              size={20}
              showValue
              label="Provider rating"
            />
            {providerReview.comment ? (
              <Text
                style={[
                  styles.body,
                  {
                    color: theme.colors.text,
                    marginTop: theme.spacing.sm,
                  },
                ]}
              >
                {providerReview.comment}
              </Text>
            ) : null}
            <Text
              style={[
                styles.chip,
                { color: theme.colors.textMuted, marginTop: theme.spacing.xs },
              ]}
            >
              {providerReview.author?.name
                ? `— ${providerReview.author.name}`
                : ''}
            </Text>
          </Card>
        ) : null}

        {/* Payment — manual QR transfer verified by the admin. */}
        {showPaymentCard ? (
          <Card>
            <Text
              style={[styles.sectionLabel, { color: theme.colors.textMuted }]}
            >
              PAYMENT
            </Text>
            <View style={styles.paymentRow}>
              <Text
                style={[styles.paymentLabel, { color: theme.colors.textMuted }]}
              >
                Amount
              </Text>
              <Text style={[styles.paymentValue, { color: theme.colors.text }]}>
                ৳{' '}
                {Number(
                  paymentInfo.data?.amount ?? data?.service_package?.price ?? 0,
                ).toFixed(2)}
              </Text>
            </View>
            <View style={styles.paymentRow}>
              <Text
                style={[styles.paymentLabel, { color: theme.colors.textMuted }]}
              >
                Status
              </Text>
              <Text style={[styles.paymentValue, { color: paymentStatusColor }]}>
                {paymentStatusLabel}
              </Text>
            </View>

            {paymentStatus === 'pending' ? (
              <Text style={[styles.paymentHint, { color: theme.colors.textMuted }]}>
                Admin will verify your payment shortly.
              </Text>
            ) : null}
            {paymentStatus === 'paid' && paymentInfo.data?.latest_payment ? (
              <Text style={[styles.paymentHint, { color: theme.colors.textMuted }]}>
                {paymentInfo.data.latest_payment.method.toUpperCase()} ·{' '}
                {paymentInfo.data.latest_payment.transaction_id}
              </Text>
            ) : null}
            {paymentStatus === 'rejected' ? (
              <Text style={[styles.paymentHint, { color: theme.colors.danger }]}>
                {paymentInfo.data?.latest_payment?.rejection_reason ??
                  'Payment was rejected. Please submit it again.'}
              </Text>
            ) : null}

            {paymentInfo.data?.can_pay ? (
              <View style={{ gap: 10 }}>
                {paymentInfo.data?.payment_preference === 'cash' ? (
                  <Text
                    style={[
                      styles.paymentHint,
                      { color: theme.colors.textMuted },
                    ]}
                  >
                    {isBnLang
                      ? 'আপনি ক্যাশে পরিশোধ বেছে নিয়েছেন। আমাদের টিম ক্যাশ সংগ্রহ করবে। আপনি চাইলে এখনও Pay Now দিয়ে অনলাইনে পেমেন্ট করতে পারবেন।'
                      : 'You chose to pay in cash. Our team will collect it. You can still pay online with Pay Now.'}
                  </Text>
                ) : null}
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <View style={{ flex: 1 }}>
                    <Button
                      title="Pay Now"
                      onPress={() =>
                        navigation.navigate('Payment', {
                          requestId: route.params.requestId,
                        })
                      }
                    />
                  </View>
                  {paymentInfo.data?.payment_preference !== 'cash' ? (
                    <View style={{ flex: 1 }}>
                      <Button
                        title={isBnLang ? 'ক্যাশে পরিশোধ' : 'Pay in Cash'}
                        variant="outline"
                        disabled={payInCashMutation.isPending}
                        onPress={() => {
                          payInCashMutation.mutate(route.params.requestId, {
                            onSuccess: () =>
                              Toast.show({
                                type: 'success',
                                text1: isBnLang
                                  ? 'ক্যাশে পরিশোধ'
                                  : 'Pay in Cash',
                                text2: isBnLang
                                  ? 'আমাদের টিমকে জানানো হয়েছে।'
                                  : 'Our team has been notified.',
                              }),
                            onError: err =>
                              Toast.show({
                                type: 'error',
                                text1: isBnLang
                                  ? 'ক্যাশে পরিশোধ নির্বাচন করা যায়নি'
                                  : 'Could not select Pay in Cash',
                                text2: getApiErrorMessage(
                                  err,
                                  'Please try again.',
                                ),
                              }),
                          });
                        }}
                      />
                    </View>
                  ) : null}
                </View>
              </View>
            ) : paymentInfo.data?.latest_payment ? (
              <Button
                title="View payment"
                variant="outline"
                onPress={() =>
                  navigation.navigate('Payment', {
                    requestId: route.params.requestId,
                  })
                }
              />
            ) : null}
          </Card>
        ) : null}

        <Card>
          <Button
            title="View invoice"
            onPress={() => setInvoicePreviewOpen(true)}
            disabled={invoiceBusy !== null}
          />
          <View style={{ height: theme.spacing.sm }} />
          <Button
            title={
              invoiceBusy === 'save' ? 'Preparing PDF…' : 'Download invoice'
            }
            variant="outline"
            onPress={() => runInvoiceAction('save')}
            loading={invoiceBusy === 'save'}
            disabled={invoiceBusy !== null}
          />
        </Card>

        {canCancel ? (
          <Button
            title="Cancel this booking"
            variant="danger"
            onPress={() => setCancelConfirmOpen(true)}
            loading={cancelMutation.isPending}
          />
        ) : null}

        <View style={{ height: theme.spacing.sm }} />
        <Button
          title="Service Record"
          variant="outline"
          onPress={() =>
            navigation.navigate('ServiceRecord', {
              requestId: route.params.requestId,
            })
          }
        />
      </ScrollView>

      {data ? (
        <InvoicePreviewModal
          visible={invoicePreviewOpen}
          onClose={() => {
            if (invoiceBusy === null) setInvoicePreviewOpen(false);
          }}
          request={data}
          customer={user ?? null}
          busy={invoiceBusy}
          onSave={() => runInvoiceAction('save')}
        />
      ) : null}

      {/* Cancel-booking confirmation. Brand-styled: dark-brown bold
          title + dark-brown subtitle, actions as plain text with the
          destructive one in green. */}
      <Modal
        visible={cancelConfirmOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setCancelConfirmOpen(false)}
      >
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.modalCard,
              {
                backgroundColor: theme.colors.surface,
                borderRadius: theme.radius.lg,
              },
            ]}
          >
            <Text
              style={[
                styles.modalTitle,
                { color: theme.colors.text, fontWeight: '700' },
              ]}
            >
              Cancel booking?
            </Text>
            <Text style={[styles.modalSubtitle, { color: theme.colors.text }]}>
              This cannot be undone.
            </Text>
            <View style={styles.modalActions}>
              <Pressable
                accessibilityRole="button"
                onPress={() => setCancelConfirmOpen(false)}
                style={({ pressed }) => [
                  styles.modalActionBtn,
                  { opacity: pressed ? 0.7 : 1 },
                ]}
              >
                <Text
                  style={[
                    styles.modalActionText,
                    { color: theme.colors.success, fontWeight: '700' },
                  ]}
                >
                  Keep it
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  setCancelConfirmOpen(false);
                  cancelMutation.mutate();
                }}
                style={({ pressed }) => [
                  styles.modalActionBtn,
                  { opacity: pressed ? 0.7 : 1 },
                ]}
              >
                <Text
                  style={[
                    styles.modalActionText,
                    { color: theme.colors.success, fontWeight: '700' },
                  ]}
                >
                  Cancel booking
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Service Provider Digital ID Card Modal (Front & Back) */}
      {provider ? (
        <Modal
          visible={idCardModalOpen}
          transparent
          animationType="slide"
          onRequestClose={() => setIdCardModalOpen(false)}
        >
          <View
            style={{
              flex: 1,
              backgroundColor: 'rgba(0,0,0,0.6)',
              justifyContent: 'center',
              paddingVertical: 28,
            }}
          >
            <ScrollView
              contentContainerStyle={{
                alignItems: 'center',
                paddingHorizontal: 16,
                paddingBottom: 24,
              }}
              showsVerticalScrollIndicator={false}
            >
              <DigitalIdCard
                name={provider.name}
                roleTitle="Service Provider"
                employeeId={
                  provider.employee?.employee_id || `SP-${provider.id}`
                }
                bloodGroup={provider.employee?.blood_group}
                joiningDate={provider.employee?.date_of_joining}
                photoUri={resolveStorageUrl(
                  getAvatarPath(provider) ??
                    provider.avatar ??
                    provider.selfie_path,
                )}
              />
              <Pressable
                accessibilityRole="button"
                onPress={() => setIdCardModalOpen(false)}
                style={({ pressed }) => ({
                  marginTop: 18,
                  backgroundColor: '#FFFFFF',
                  paddingHorizontal: 28,
                  paddingVertical: 11,
                  borderRadius: 999,
                  opacity: pressed ? 0.8 : 1,
                })}
              >
                <Text
                  style={{
                    color: '#111827',
                    fontWeight: '700',
                    fontSize: 14,
                  }}
                >
                  Close
                </Text>
              </Pressable>
            </ScrollView>
          </View>
        </Modal>
      ) : null}

      {/* Success notice after cancellation — same brand theming. */}
      <Modal
        visible={cancelledNoticeOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setCancelledNoticeOpen(false)}
      >
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.modalCard,
              {
                backgroundColor: theme.colors.surface,
                borderRadius: theme.radius.lg,
              },
            ]}
          >
            <Text
              style={[
                styles.modalTitle,
                { color: theme.colors.text, fontWeight: '700' },
              ]}
            >
              Cancelled
            </Text>
            <Text style={[styles.modalSubtitle, { color: theme.colors.text }]}>
              Your booking has been cancelled.
            </Text>
            <View style={styles.modalActions}>
              <Pressable
                accessibilityRole="button"
                onPress={() => setCancelledNoticeOpen(false)}
                style={({ pressed }) => [
                  styles.modalActionBtn,
                  { opacity: pressed ? 0.7 : 1 },
                ]}
              >
                <Text
                  style={[
                    styles.modalActionText,
                    { color: theme.colors.success, fontWeight: '700' },
                  ]}
                >
                  OK
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </Screen>
  );
};

const styles = StyleSheet.create({
  content: { paddingBottom: 32 },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 6,
    gap: 12,
  },
  title: { fontSize: 18, fontWeight: '700', flex: 1 },
  meta: { fontSize: 12 },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 1,
    marginBottom: 6,
  },
  paymentRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
    gap: 12,
  },
  paymentLabel: { fontSize: 12 },
  paymentValue: { fontSize: 14, fontWeight: '700' },
  paymentHint: { fontSize: 12, lineHeight: 17, marginTop: 6 },
  body: { fontSize: 14, lineHeight: 20 },
  providerAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  providerAvatarImage: {
    width: 48,
    height: 48,
  },
  providerAvatarText: {
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  chip: { fontSize: 12, fontWeight: '700', marginTop: 4 },
  callButton: {
    alignSelf: 'flex-start',
    marginTop: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
  },
  callButtonText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  viewProfileHint: {
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.3,
  },
  // Schedule layout
  scheduleRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    marginTop: 4,
  },
  scheduleCol: {
    flex: 1,
    paddingVertical: 4,
  },
  scheduleColLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1,
    marginBottom: 6,
  },
  scheduleDate: {
    fontSize: 15,
    fontWeight: '600',
    lineHeight: 20,
  },
  scheduleTime: {
    fontSize: 16,
    fontWeight: '700',
    marginTop: 4,
    fontVariant: ['tabular-nums'],
  },
  scheduleDivider: {
    width: StyleSheet.hairlineWidth,
    marginHorizontal: 12,
  },
  durationPill: {
    alignSelf: 'flex-start',
    marginTop: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
  },
  durationText: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    padding: 28,
  },
  modalCard: {
    padding: 24,
  },
  modalTitle: {
    fontSize: 18,
    marginBottom: 6,
  },
  modalSubtitle: {
    fontSize: 14,
    lineHeight: 20,
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    marginTop: 22,
  },
  modalActionBtn: {
    paddingVertical: 10,
    paddingHorizontal: 14,
  },
  modalActionText: {
    fontSize: 15,
  },
});
