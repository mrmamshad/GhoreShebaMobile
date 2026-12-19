import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { providerApi } from '@features/provider/api';
import {
  providerQueryKeys,
  useAcceptTask,
  useMyTask,
  useRejectTask,
} from '@features/provider/hooks';
import {
  StarRating,
  useMyReviewForRequest,
  useReviewsForRequest,
} from '@features/reviews';
import { getApiErrorMessage } from '@shared/api';
import {
  Button,
  Card,
  ErrorState,
  LoadingSpinner,
  MyShiftText,
  Screen,
  ShiftScheduleCard,
  StatusPill,
} from '@shared/components';
import { useTheme } from '@shared/theme';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@features/auth';
import { useLanguage } from '@i18n/LanguageContext';
import {
  calculateDistanceKm,
  estimateDurationMinutes,
  extractGpsFromNotes,
  formatDistance,
  formatDuration,
  requestLocationPermission,
  watchUserLocation,
} from '@shared/lib';
import type { GeoPoint, UserLocation } from '@shared/types/location';
import type { ProviderJobsStackParamList } from '@navigation/types';

type Route = RouteProp<ProviderJobsStackParamList, 'TaskDetail'>;
type Nav = NativeStackNavigationProp<ProviderJobsStackParamList>;

const formatDateTime = (iso?: string | null): string => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const formatDate = (s?: string | null): string => {
  if (!s) return '—';
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return s;
  return d.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
};

// Format a "HH:mm" / "HH:mm:ss" string as 12-hour time with AM/PM,
// e.g. "06:00" -> "6:00 AM", "18:00" -> "6:00 PM". Keeps the output
// consistent with formatDateTime (which uses locale 12-hour format).
const formatTime = (s?: string | null): string => {
  if (!s) return '';
  const [hStr, mStr = '00'] = s.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return s;
  const period = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  const mm = String(m).padStart(2, '0');
  return `${hour12}:${mm} ${period}`;
};

interface TimelineRowProps {
  label: string;
  value: string;
  active?: boolean;
  isLast?: boolean;
}

const TimelineRow: React.FC<TimelineRowProps> = ({
  label,
  value,
  active,
  isLast,
}) => {
  const { theme } = useTheme();
  return (
    <View style={styles.timelineRow}>
      <View style={styles.timelineGutter}>
        <View
          style={[
            styles.timelineDot,
            {
              backgroundColor: active
                ? theme.colors.primary
                : theme.colors.border,
              borderColor: active ? theme.colors.primary : theme.colors.border,
            },
          ]}
        />
        {!isLast ? (
          <View
            style={[
              styles.timelineLine,
              { backgroundColor: theme.colors.border },
            ]}
          />
        ) : null}
      </View>
      <View style={styles.timelineBody}>
        <Text style={[styles.timelineLabel, { color: theme.colors.textMuted }]}>
          {label}
        </Text>
        <Text style={[styles.timelineValue, { color: theme.colors.text }]}>
          {value}
        </Text>
      </View>
    </View>
  );
};

export const TaskDetailScreen: React.FC = () => {
  const { theme } = useTheme();
  const route = useRoute<Route>();
  const nav = useNavigation<Nav>();
  const queryClient = useQueryClient();

  const { data, isLoading, isError, error, refetch } = useMyTask(
    route.params.requestId,
  );
  // Load the provider's own review for this request (if any) — used to
  // show the star + comment they left when marking the job complete.
  const { data: myReview } = useMyReviewForRequest(route.params.requestId);
  // Load *all* reviews for this request so we can also surface what the
  // customer wrote about the provider. `useReviewsForRequest` degrades
  // gracefully to an empty array if the backend doesn't (yet) implement
  // the endpoint, so the UI never breaks.
  const { data: allReviews } = useReviewsForRequest(route.params.requestId);
  const customerReview = React.useMemo(
    () => allReviews?.find(r => r.author?.role === 'customer') ?? null,
    [allReviews],
  );

  const { language } = useLanguage();
  const isBn = language === 'bn';
  const { t } = useTranslation();
  const { user: authUser } = useAuth();

  const [isJourneyActive, setIsJourneyActive] = useState(false);
  const [providerLocation, setProviderLocation] = useState<UserLocation | null>(null);

  // Extract customer destination coordinates
  const customerGps = useMemo<GeoPoint | null>(() => {
    if (data?.customer?.latitude && data?.customer?.longitude) {
      return {
        latitude: data.customer.latitude,
        longitude: data.customer.longitude,
      };
    }
    if (data?.latitude && data?.longitude) {
      return {
        latitude: data.latitude,
        longitude: data.longitude,
      };
    }
    return extractGpsFromNotes(data?.notes);
  }, [data]);

  // Distance & ETA
  const journeyDistance = useMemo(() => {
    if (!customerGps || !providerLocation) return null;
    return calculateDistanceKm(providerLocation, customerGps);
  }, [customerGps, providerLocation]);

  const journeyEtaMinutes = useMemo(() => {
    if (journeyDistance == null) return null;
    return estimateDurationMinutes(journeyDistance);
  }, [journeyDistance]);

  // Manage live tracking watcher
  useEffect(() => {
    if (!isJourneyActive) return;

    const stopWatching = watchUserLocation(
      loc => {
        setProviderLocation(loc);
        if (data?.id) {
          providerApi.updateLocation(data.id, {
            latitude: loc.latitude,
            longitude: loc.longitude,
            heading: loc.heading,
            speed: loc.speed,
          });
        }
      },
      () => {},
      { interval: 10000, distanceFilter: 10 },
    );

    return () => {
      stopWatching();
    };
  }, [isJourneyActive, data?.id]);

  const startMutation = useMutation({
    mutationFn: () => providerApi.startTask(route.params.requestId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: providerQueryKeys.all });
    },
    onError: err =>
      Alert.alert('Could not start', getApiErrorMessage(err, 'Try again.')),
  });

  const acceptMutation = useAcceptTask();
  const rejectMutation = useRejectTask();

  const handleAccept = () => {
    acceptMutation.mutate(route.params.requestId, {
      onError: err =>
        Alert.alert('Could not accept', getApiErrorMessage(err, 'Try again.')),
    });
  };

  const handleReject = () => {
    // Two-step so a stray tap doesn't send the task back to the admin
    // queue. If the provider confirms, we let them optionally give a
    // reason via a follow-up prompt; empty reasons are allowed.
    Alert.alert(
      'Reject this assignment?',
      'The admin will need to reassign this job to someone else. You can add a short reason on the next screen if you like.',
      [
        { text: 'Keep it', style: 'cancel' },
        {
          text: 'Reject',
          style: 'destructive',
          onPress: () => {
            // Use Alert.prompt on iOS for the reason box; on Android we
            // just send an empty reason since Alert doesn't accept input.
            if (Platform.OS === 'ios' && Alert.prompt) {
              Alert.prompt(
                'Reason (optional)',
                'Let the admin know why you can\u2019t take this job.',
                [
                  {
                    text: 'Skip',
                    style: 'cancel',
                    onPress: () => submitReject(),
                  },
                  {
                    text: 'Submit',
                    onPress: (reason?: string) =>
                      submitReject((reason ?? '').trim() || undefined),
                  },
                ],
                'plain-text',
              );
            } else {
              submitReject();
            }
          },
        },
      ],
    );
  };

  const submitReject = (reason?: string) => {
    rejectMutation.mutate(
      { id: route.params.requestId, reason },
      {
        onSuccess: () => {
          Alert.alert('Assignment rejected', 'Admin will reassign shortly.');
          nav.goBack();
        },
        onError: err =>
          Alert.alert(
            'Could not reject',
            getApiErrorMessage(err, 'Try again.'),
          ),
      },
    );
  };

  if (isLoading) return <LoadingSpinner />;
  if (isError || !data) {
    return (
      <ErrorState
        message={getApiErrorMessage(error, 'Failed to load task')}
        onRetry={refetch}
      />
    );
  }

  // Awaiting the provider's response — no start/complete allowed yet.
  // Legacy rows with `null` are treated as accepted (backwards compat).
  // A provider who only holds a shift (not the lead assignee) can view the
  // job but every status / location action is lead-only on the server.
  const isShiftMember = data.is_primary_assignee === false;
  const shifts = data.shifts ?? [];
  const needsResponse =
    !isShiftMember && data.assignment_status === 'pending_response';

  // Providers can start any job that's queued to them ("pending" left over
  // from older data, or "assigned" which is the current normal state) —
  // but only after they've accepted the assignment.
  const canStart =
    !isShiftMember &&
    !needsResponse && (data.status === 'pending' || data.status === 'assigned');
  const canComplete =
    !isShiftMember &&
    !needsResponse &&
    (data.status === 'active' ||
      data.status === 'assigned' ||
      data.status === 'pending');

  const openMaps = () => {
    if (customerGps) {
      const nativeUrl = `google.navigation:q=${customerGps.latitude},${customerGps.longitude}&mode=d`;
      const webUrl = `https://www.google.com/maps/dir/?api=1&destination=${customerGps.latitude},${customerGps.longitude}`;
      if (Platform.OS === 'android') {
        Linking.canOpenURL(nativeUrl)
          .then(supported => (supported ? Linking.openURL(nativeUrl) : Linking.openURL(webUrl)))
          .catch(() => Linking.openURL(webUrl));
        return;
      }
      Linking.openURL(webUrl).catch(() => Alert.alert('Unable to open Maps'));
      return;
    }

    if (data.customer?.address) {
      const encoded = encodeURIComponent(data.customer.address);
      const url = `https://www.google.com/maps/dir/?api=1&destination=${encoded}`;
      Linking.canOpenURL(url)
        .then(ok => (ok ? Linking.openURL(url) : null))
        .catch(() => Alert.alert('Unable to open Maps'));
      return;
    }

    Alert.alert(
      isBn ? 'ঠিকানা নেই' : 'No address available',
      isBn ? 'গ্রাহকের ঠিকানা খুঁজে পাওয়া যায়নি।' : 'Customer address not found.',
    );
  };

  const handleStartJourney = async () => {
    const hasPermission = await requestLocationPermission({
      disclosureTitle: isBn ? 'লাইভ যাত্রা ট্র্যাকিং' : 'Live Journey Tracking',
      disclosureMessage: isBn
        ? 'আপনি গ্রাহকের ঠিকানায় পৌঁছানো পর্যন্ত আপনার লাইভ অবস্থান গ্রাহকের সাথে শেয়ার করা হবে যাতে তারা নিশ্চিন্তে অপেক্ষা করতে পারেন।'
        : 'Your live location will be shared with the client until you arrive at their location.',
    });
    if (!hasPermission) {
      Alert.alert(
        isBn ? 'পারমিশন প্রয়োজন' : 'Permission Required',
        isBn
          ? 'যাত্রা শুরু করার জন্য লোকেশন পারমিশন দিন।'
          : 'Please grant location permission to start journey tracking.',
      );
      return;
    }
    setIsJourneyActive(true);
    openMaps();
  };

  const handleStopJourney = () => {
    setIsJourneyActive(false);
    Alert.alert(
      isBn ? 'গন্তব্যে পৌঁছেছেন!' : 'Arrived at Destination!',
      isBn
        ? 'আপনার লাইভ ট্র্যাকিং বন্ধ করা হয়েছে। এবার সার্ভিস শুরু করতে পারেন।'
        : 'Live journey tracking stopped. You can now begin service.',
    );
  };

  const call = () => {
    if (!data.customer?.contact_number) return;
    Linking.openURL(`tel:${data.customer.contact_number}`).catch(() =>
      Alert.alert('Unable to open dialer'),
    );
  };

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { padding: theme.spacing.lg, gap: theme.spacing.lg },
        ]}
      >
        {/* Hero */}
        <Card>
          <View style={styles.headerRow}>
            <Text
              style={[styles.title, { color: theme.colors.text }]}
              numberOfLines={3}
            >
              {data.service_package?.name ?? 'Service task'}
            </Text>
            <StatusPill status={data.status} />
          </View>
          {data.service_package?.package_number ? (
            <Text style={[styles.meta, { color: theme.colors.textMuted }]}>
              {data.service_package.package_number}
            </Text>
          ) : null}
          <Text style={[styles.metaSmall, { color: theme.colors.textMuted }]}>
            Booking #{data.id}
          </Text>
        </Card>

        {isShiftMember ? (
          <Card>
            <Text style={[styles.body, { color: theme.colors.text }]}>
              {t('shifts.memberNote')}
            </Text>
          </Card>
        ) : null}

        {data.my_shifts && data.my_shifts.length > 0 ? (
          <Card>
            <MyShiftText
              shifts={data.my_shifts}
              style={[styles.body, { color: theme.colors.primary }]}
            />
          </Card>
        ) : null}

        {shifts.length > 0 ? (
          <ShiftScheduleCard shifts={shifts} currentUserId={authUser?.id} />
        ) : null}

        {/* Patient card with quick actions */}
        <Card>
          <Text
            style={[styles.sectionLabel, { color: theme.colors.textMuted }]}
          >
            CLIENT
          </Text>
          <Text style={[styles.patientName, { color: theme.colors.text }]}>
            {data.customer?.name ?? '—'}
          </Text>
          {/* Contact unlocks only while the job is `active` (provider
              tapped Start) — mirrors the customer side's rule for the
              provider's number. Pre-active and completed both stay
              gated; the backend also masks contact_number. */}
          {data.status === 'active' && data.customer?.contact_number ? (
            <Pressable
              onPress={call}
              accessibilityRole="button"
              accessibilityLabel={`Call ${data.customer.name ?? 'client'}`}
              android_ripple={{ color: `${theme.colors.primaryStrong}33` }}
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
          ) : data.customer?.name ? (
            <Text style={[styles.contactHint, { color: theme.colors.textMuted }]}>
              Contact unlocks once you start the job
            </Text>
          ) : null}
          {data.customer?.address || customerGps ? (
            <Pressable
              onPress={openMaps}
              accessibilityRole="button"
              accessibilityLabel="Open in Maps"
              style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1, marginTop: 4 })}
            >
              <Text
                style={[styles.contactLine, { color: theme.colors.primary }]}
              >
                📍 {data.customer?.address || `${customerGps?.latitude.toFixed(5)}, ${customerGps?.longitude.toFixed(5)}`}
              </Text>
              {customerGps ? (
                <Text
                  style={[styles.contactGpsBadge, { color: theme.colors.textMuted }]}
                >
                  GPS: {customerGps.latitude.toFixed(5)}, {customerGps.longitude.toFixed(5)}
                </Text>
              ) : null}
              <Text
                style={[styles.contactHint, { color: theme.colors.textMuted }]}
              >
                {isBn ? 'গুগল ম্যাপসে নেভিগেশন দেখতে ট্যাপ করুন ›' : 'Tap to open Google Maps navigation ›'}
              </Text>
            </Pressable>
          ) : null}
        </Card>

        {/* Live Journey Tracking Card */}
        {!isShiftMember &&
        data.status !== 'completed' &&
        data.status !== 'cancelled' &&
        !needsResponse ? (
          <Card
            style={[
              styles.journeyCard,
              isJourneyActive && {
                borderColor: theme.colors.success,
                backgroundColor: `${theme.colors.success}0c`,
              },
            ]}
          >
            <View style={styles.journeyHeader}>
              <Text
                style={[
                  styles.sectionLabel,
                  { color: isJourneyActive ? theme.colors.success : theme.colors.textMuted },
                ]}
              >
                {isJourneyActive
                  ? (isBn ? '🟢 যাত্রা চলছে (LIVE TRACKING)' : '🟢 JOURNEY IN PROGRESS')
                  : (isBn ? 'যাত্রার প্রস্তুতি (JOURNEY NAVIGATION)' : 'JOURNEY NAVIGATION')}
              </Text>
            </View>

            {isJourneyActive ? (
              <View style={styles.journeyActiveContent}>
                <Text style={[styles.journeyActiveTitle, { color: theme.colors.text }]}>
                  {isBn
                    ? 'আপনার লাইভ লোকেশন কাস্টমারের সাথে শেয়ার হচ্ছে'
                    : 'Your live location is being shared with the client'}
                </Text>

                {journeyDistance != null ? (
                  <View style={styles.journeyMetricsRow}>
                    <View style={styles.journeyMetricBox}>
                      <Text style={[styles.journeyMetricLabel, { color: theme.colors.textMuted }]}>
                        {isBn ? 'দূরত্ব' : 'Distance'}
                      </Text>
                      <Text style={[styles.journeyMetricValue, { color: theme.colors.primary }]}>
                        {formatDistance(journeyDistance, isBn)}
                      </Text>
                    </View>
                    <View style={styles.journeyMetricBox}>
                      <Text style={[styles.journeyMetricLabel, { color: theme.colors.textMuted }]}>
                        {isBn ? 'পৌঁছাতে সময়' : 'Est. Arrival'}
                      </Text>
                      <Text style={[styles.journeyMetricValue, { color: theme.colors.success }]}>
                        {journeyEtaMinutes ? formatDuration(journeyEtaMinutes, isBn) : '—'}
                      </Text>
                    </View>
                  </View>
                ) : (
                  <Text style={[styles.journeySearching, { color: theme.colors.textMuted }]}>
                    {isBn ? 'জিপিএস সিগন্যাল সংযোগ হচ্ছে...' : 'Connecting to GPS...'}
                  </Text>
                )}

                <View style={styles.journeyActionsRow}>
                  <Pressable
                    accessibilityRole="button"
                    onPress={openMaps}
                    style={({ pressed }) => [
                      styles.journeyNavBtn,
                      {
                        backgroundColor: theme.colors.primary,
                        opacity: pressed ? 0.85 : 1,
                      },
                    ]}
                  >
                    <Text style={styles.journeyBtnText}>
                      {isBn ? '🗺️ ম্যাপস খুলুন' : '🗺️ Open Maps'}
                    </Text>
                  </Pressable>

                  <Pressable
                    accessibilityRole="button"
                    onPress={handleStopJourney}
                    style={({ pressed }) => [
                      styles.journeyArriveBtn,
                      {
                        borderColor: theme.colors.success,
                        backgroundColor: `${theme.colors.success}18`,
                        opacity: pressed ? 0.85 : 1,
                      },
                    ]}
                  >
                    <Text style={[styles.journeyArriveText, { color: theme.colors.success }]}>
                      {isBn ? '✓ পৌঁছেছি' : '✓ Arrived'}
                    </Text>
                  </Pressable>
                </View>
              </View>
            ) : (
              <View style={styles.journeyInactiveContent}>
                <Text style={[styles.journeyDesc, { color: theme.colors.textMuted }]}>
                  {isBn
                    ? 'কাস্টমারের ঠিকানায় রওনা হওয়ার সময় "রওনা হোন" চাপুন। কাস্টমার আপনার লাইভ ট্র্যাকিং দেখতে পাবেন।'
                    : 'Tap "Start Journey" when heading to the client. They will see your live tracking and ETA.'}
                </Text>

                <Pressable
                  accessibilityRole="button"
                  onPress={handleStartJourney}
                  style={({ pressed }) => [
                    styles.startJourneyBtn,
                    {
                      backgroundColor: theme.colors.primary,
                      opacity: pressed ? 0.85 : 1,
                    },
                  ]}
                >
                  <Text style={styles.startJourneyBtnText}>
                    {isBn ? '🚗 রওনা হোন (Start Journey)' : '🚗 Start Journey'}
                  </Text>
                </Pressable>
              </View>
            )}
          </Card>
        ) : null}

        {/* Timeline */}
        <Card>
          <Text
            style={[styles.sectionLabel, { color: theme.colors.textMuted }]}
          >
            TIMELINE
          </Text>
          <TimelineRow
            label="Scheduled start"
            value={`${formatDate(data.start_date)}${
              data.start_time ? ` · ${formatTime(data.start_time)}` : ''
            }`}
            active
          />
          {data.end_date ? (
            <TimelineRow
              label="Scheduled end"
              value={`${formatDate(data.end_date)}${
                data.end_time ? ` · ${formatTime(data.end_time)}` : ''
              }`}
            />
          ) : null}
          {data.started_at ? (
            <TimelineRow
              label="Started"
              value={formatDateTime(data.started_at)}
              active
            />
          ) : null}
          <TimelineRow
            label={data.completed_at ? 'Completed' : 'To complete'}
            value={
              data.completed_at ? formatDateTime(data.completed_at) : 'Not yet'
            }
            active={!!data.completed_at}
            isLast
          />
        </Card>

        {data.notes ? (
          <Card>
            <Text
              style={[styles.sectionLabel, { color: theme.colors.textMuted }]}
            >
              PATIENT NOTES
            </Text>
            <Text style={[styles.body, { color: theme.colors.text }]}>
              {data.notes}
            </Text>
          </Card>
        ) : null}

        {data.completion_notes ? (
          <Card>
            <Text
              style={[styles.sectionLabel, { color: theme.colors.textMuted }]}
            >
              YOUR COMPLETION NOTES
            </Text>
            <Text style={[styles.body, { color: theme.colors.text }]}>
              {data.completion_notes}
            </Text>
          </Card>
        ) : null}

        {/* Rating & comment the provider left for the customer at
            completion — surfaced here so the provider can recall the
            feedback they gave. Only visible after a review exists. */}
        {myReview ? (
          <Card>
            <Text
              style={[styles.sectionLabel, { color: theme.colors.textMuted }]}
            >
              YOUR REVIEW
            </Text>
            <StarRating value={myReview.rating} showValue label="Your rating" />
            {myReview.comment ? (
              <Text
                style={[
                  styles.body,
                  { color: theme.colors.text, marginTop: 8 },
                ]}
              >
                {myReview.comment}
              </Text>
            ) : null}
          </Card>
        ) : null}

        {/* The customer's review of the provider for this order. Only
            renders when the customer has actually submitted one — no
            placeholder is shown before that, so the section doesn't
            look empty on active/assigned jobs. */}
        {customerReview ? (
          <Card>
            <Text
              style={[styles.sectionLabel, { color: theme.colors.textMuted }]}
            >
              CUSTOMER'S REVIEW
            </Text>
            <StarRating
              value={customerReview.rating}
              showValue
              label="Customer rating"
            />
            {customerReview.comment ? (
              <Text
                style={[
                  styles.body,
                  { color: theme.colors.text, marginTop: 8 },
                ]}
              >
                {customerReview.comment}
              </Text>
            ) : null}
            <Text
              style={[
                styles.caption,
                { color: theme.colors.textMuted, marginTop: 8 },
              ]}
            >
              {customerReview.author?.name
                ? `— ${customerReview.author.name}`
                : ''}
            </Text>
          </Card>
        ) : null}

        {/* Awaiting-response banner + Accept / Reject buttons. Shown only
            while the admin has assigned this job but the provider hasn't
            responded yet. Once accepted, the normal Start / Complete
            buttons below take over; if rejected, the whole task
            disappears from the provider's list. */}
        {needsResponse ? (
          <Card>
            <Text
              style={[styles.sectionLabel, { color: theme.colors.textMuted }]}
            >
              NEW ASSIGNMENT
            </Text>
            <Text
              style={[
                styles.body,
                { color: theme.colors.text, marginBottom: theme.spacing.md },
              ]}
            >
              Admin assigned this job to you. Do you want to accept it?
            </Text>
            <View style={{ flexDirection: 'row', gap: theme.spacing.sm }}>
              <View style={{ flex: 1 }}>
                <Button
                  title="Accept"
                  onPress={handleAccept}
                  loading={acceptMutation.isPending}
                  disabled={rejectMutation.isPending}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Button
                  title="Reject"
                  variant="outline"
                  onPress={handleReject}
                  loading={rejectMutation.isPending}
                  disabled={acceptMutation.isPending}
                />
              </View>
            </View>
          </Card>
        ) : null}

        <View style={{ gap: theme.spacing.sm }}>
          {canStart ? (
            <Button
              title="Start service"
              onPress={() => startMutation.mutate()}
              loading={startMutation.isPending}
            />
          ) : null}
          {canComplete ? (
            <Button
              title="Mark as completed"
              variant={canStart ? 'outline' : 'primary'}
              onPress={() =>
                nav.navigate('CompleteTask', { requestId: data.id })
              }
            />
          ) : null}
        </View>
      </ScrollView>
    </Screen>
  );
};

const styles = StyleSheet.create({
  content: { paddingBottom: 32 },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 4,
  },
  title: { flex: 1, fontSize: 18, fontWeight: '700', lineHeight: 24 },
  // Package number (e.g. "29") — bumped up so it's clearly readable
  // alongside the service title.
  meta: { fontSize: 15, fontWeight: '600', marginTop: 4 },
  // Booking reference (e.g. "Booking #7") — enlarged for readability while
  // keeping the uppercase, spaced-out "reference" feel.
  metaSmall: {
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 1.2,
    marginTop: 10,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.6,
    marginBottom: 8,
  },
  body: { fontSize: 14, lineHeight: 20 },
  // Small attribution line used under review cards ("— John Doe").
  caption: { fontSize: 12, fontStyle: 'italic' },
  patientName: { fontSize: 16, fontWeight: '600', marginBottom: 6 },
  contactLine: {
    fontSize: 14,
    fontWeight: '500',
    marginTop: 6,
    lineHeight: 20,
  },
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
  contactHint: {
    fontSize: 11,
    marginTop: 2,
    letterSpacing: 0.3,
  },
  timelineRow: { flexDirection: 'row', minHeight: 46 },
  timelineGutter: {
    width: 20,
    alignItems: 'center',
    paddingTop: 4,
  },
  timelineDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 1,
  },
  timelineLine: {
    flex: 1,
    width: 1,
    marginTop: 4,
  },
  timelineBody: { flex: 1, paddingLeft: 12, paddingBottom: 12 },
  timelineLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.2,
  },
  timelineValue: { fontSize: 14, fontWeight: '500', marginTop: 2 },

  contactGpsBadge: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 2,
  },
  journeyCard: {
    borderWidth: 1,
  },
  journeyHeader: {
    marginBottom: 4,
  },
  journeyActiveContent: {
    marginTop: 4,
  },
  journeyActiveTitle: {
    fontSize: 14,
    fontWeight: '600',
    lineHeight: 20,
    marginBottom: 8,
  },
  journeyMetricsRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 14,
  },
  journeyMetricBox: {
    flex: 1,
    padding: 10,
    borderRadius: 8,
    backgroundColor: 'rgba(0,0,0,0.03)',
  },
  journeyMetricLabel: {
    fontSize: 11,
    fontWeight: '600',
    marginBottom: 2,
    textTransform: 'uppercase',
  },
  journeyMetricValue: {
    fontSize: 16,
    fontWeight: '700',
  },
  journeySearching: {
    fontSize: 13,
    fontStyle: 'italic',
    marginBottom: 12,
  },
  journeyActionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  journeyNavBtn: {
    flex: 1,
    height: 44,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  journeyArriveBtn: {
    flex: 1,
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  journeyBtnText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
  },
  journeyArriveText: {
    fontSize: 14,
    fontWeight: '700',
  },
  journeyInactiveContent: {
    marginTop: 4,
  },
  journeyDesc: {
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 12,
  },
  startJourneyBtn: {
    height: 46,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  startJourneyBtnText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '700',
  },
});
