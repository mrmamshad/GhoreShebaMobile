import React, { useMemo, useState } from 'react';
import {
  Alert,
  Image,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRoute } from '@react-navigation/native';
import type { RouteProp } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';

import { formatProviderLocation } from '@api';
import { PROVIDER_REGISTRATION_TYPES } from '@features/auth/lib/registrationTypes';
import {
  Card,
  DigitalIdCard,
  EmptyState,
  ErrorState,
  LoadingSpinner,
  PaymentQrCard,
  Screen,
} from '@shared/components';
import { getApiErrorMessage } from '@shared/api';
import { useTheme } from '@shared/theme';
import { resolveStorageUrl, getAvatarPath } from '@shared/lib';
import { useProviderProfile } from '@features/customer/hooks';
import type { ProviderWorkHistoryItem } from '@features/customer/api';
import {
  ReviewSummaryBadge,
  StarRating,
  useProviderReviewSummary,
  useProviderReviews,
} from '@features/reviews';
import type { Review } from '@features/reviews';
import type { CustomerOrdersStackParamList } from '@navigation/types';

type Route = RouteProp<CustomerOrdersStackParamList, 'ProviderProfile'>;

/** Title-case a registration-type key (nursing, cleaning, rent_a_car…). */
const titleCase = (raw: string): string =>
  raw.replace(/[_-]/g, ' ').replace(/\b\w/g, c => c.toUpperCase());

const initialsOf = (name: string): string => {
  const parts = name.trim().split(/\s+/).slice(0, 2);
  return parts.map(p => p[0]?.toUpperCase() ?? '').join('') || '?';
};

const formatDate = (iso: string | null): string => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
};

const formatMemberSince = (iso: string | null): string => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short' });
};

interface AvatarProps {
  name: string;
  uri?: string | null;
  size?: number;
}

const Avatar: React.FC<AvatarProps> = ({ name, uri, size = 72 }) => {
  const { theme } = useTheme();
  const initials = useMemo(() => initialsOf(name), [name]);
  const [loadFailed, setLoadFailed] = useState(false);
  const resolvedUri = useMemo(() => resolveStorageUrl(uri), [uri]);

  if (resolvedUri && !loadFailed) {
    return (
      <Image
        source={{ uri: resolvedUri }}
        onError={() => setLoadFailed(true)}
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: theme.colors.surface,
        }}
      />
    );
  }

  return (
    <View
      style={[
        styles.avatarFallback,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: theme.colors.primary + '15',
          borderColor: theme.colors.primary + '30',
        },
      ]}
    >
      <Text
        style={{
          color: theme.colors.primary,
          fontSize: size * 0.36,
          fontWeight: '700',
          letterSpacing: 0.5,
        }}
      >
        {initials}
      </Text>
    </View>
  );
};

interface StatProps {
  label: string;
  value: string | number;
}

const Stat: React.FC<StatProps> = ({ label, value }) => {
  const { theme } = useTheme();
  return (
    <View style={styles.stat}>
      <Text style={[styles.statValue, { color: theme.colors.text }]}>
        {value}
      </Text>
      <Text style={[styles.statLabel, { color: theme.colors.textMuted }]}>
        {label}
      </Text>
    </View>
  );
};

const HistoryRow: React.FC<{ item: ProviderWorkHistoryItem }> = ({ item }) => {
  const { theme } = useTheme();
  return (
    <View
      style={[styles.historyRow, { borderBottomColor: theme.colors.border }]}
    >
      <View
        style={[
          styles.historyBullet,
          { backgroundColor: theme.colors.primary },
        ]}
      />
      <View style={styles.historyBody}>
        <Text
          style={[styles.historyTitle, { color: theme.colors.text }]}
          numberOfLines={2}
        >
          {item.package_name ?? 'Service'}
        </Text>
        <Text style={[styles.historyMeta, { color: theme.colors.textMuted }]}>
          Completed · {formatDate(item.completed_at)}
        </Text>
      </View>
    </View>
  );
};

const ReviewRow: React.FC<{ item: Review }> = ({ item }) => {
  const { theme } = useTheme();
  return (
    <View
      style={[styles.historyRow, { borderBottomColor: theme.colors.border }]}
    >
      <View style={styles.historyBody}>
        <View style={styles.reviewHeader}>
          <Text
            style={[styles.historyTitle, { color: theme.colors.text }]}
            numberOfLines={1}
          >
            {item.author.name}
          </Text>
          <StarRating value={item.rating} size={14} />
        </View>
        {item.comment ? (
          <Text style={[styles.reviewComment, { color: theme.colors.text }]}>
            {item.comment}
          </Text>
        ) : null}
        <Text style={[styles.historyMeta, { color: theme.colors.textMuted }]}>
          {formatDate(item.created_at)}
        </Text>
      </View>
    </View>
  );
};

export const ProviderProfileScreen: React.FC = () => {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const route = useRoute<Route>();
  const { providerId, serviceRequestId } = route.params;
  const [idCardOpen, setIdCardOpen] = useState(false);

  const { data, isLoading, isError, error, refetch } = useProviderProfile(
    providerId,
    serviceRequestId,
  );
  const { data: reviewSummary } = useProviderReviewSummary(providerId);
  const { data: reviewsPage } = useProviderReviews(providerId, {
    per_page: 10,
  });

  const avatarPath = useMemo(
    () => getAvatarPath(data) || route.params.avatarUrl || null,
    [data, route.params.avatarUrl],
  );

  if (isLoading) return <LoadingSpinner />;

  if (isError || !data) {
    return (
      <ErrorState
        message={getApiErrorMessage(error) ?? 'Could not load provider.'}
        onRetry={refetch}
      />
    );
  }

  const openDialer = () => {
    if (!data.phone) return;
    const url = `tel:${data.phone}`;
    Linking.canOpenURL(url)
      .then(supported => (supported ? Linking.openURL(url) : null))
      .catch(() => Alert.alert('Unable to open dialer'));
  };

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        {/* Hero card */}
        <Card style={styles.hero}>
          <Avatar name={data.name} uri={avatarPath} />
          <Text style={[styles.name, { color: theme.colors.text }]}>
            {data.name}
          </Text>
          {formatProviderLocation(data) ? (
            <Text
              style={{
                fontSize: 13,
                color: theme.colors.textMuted,
                marginTop: 4,
                textAlign: 'center',
              }}
              numberOfLines={2}
            >
              📍 {formatProviderLocation(data)}
            </Text>
          ) : null}
          <View
            style={[
              styles.rolePill,
              {
                backgroundColor: theme.colors.primary + '15',
              },
            ]}
          >
            <Text style={[styles.roleText, { color: theme.colors.primary }]}>
              {data.provider_type === 'partner'
                ? 'Service Partner'
                : 'Service Provider'}
            </Text>
          </View>
          <Text style={[styles.memberSince, { color: theme.colors.textMuted }]}>
            Member since {formatMemberSince(data.member_since)}
          </Text>
          <View style={styles.heroRating}>
            <ReviewSummaryBadge summary={reviewSummary} />
          </View>
        </Card>

        {/* Merchant payment QR — tap to enlarge for scanning. */}
        <PaymentQrCard />

        {/* Services list */}
        {(() => {
          const list = (
            data.registration_types && data.registration_types.length > 0
              ? data.registration_types
              : [data.primary_registration_type ?? data.role]
          ).filter((k): k is string => Boolean(k));
          if (list.length === 0) return null;
          return (
            <Card>
              <Text
                style={[styles.sectionLabel, { color: theme.colors.textMuted }]}
              >
                SERVICES ({list.length})
              </Text>
              {list.map((typeKey, idx) => {
                const match = PROVIDER_REGISTRATION_TYPES.find(
                  opt => opt.value === typeKey,
                );
                const label = match ? t(match.labelKey) : titleCase(typeKey);
                return (
                  <View
                    key={typeKey}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      paddingVertical: 10,
                      gap: 10,
                      borderBottomWidth:
                        idx < list.length - 1 ? StyleSheet.hairlineWidth : 0,
                      borderBottomColor: theme.colors.border,
                    }}
                  >
                    <View
                      style={{
                        width: 22,
                        height: 22,
                        borderRadius: 11,
                        backgroundColor: theme.colors.primary + '16',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 11,
                          fontWeight: '700',
                          color: theme.colors.primary,
                        }}
                      >
                        ✓
                      </Text>
                    </View>
                    <Text
                      style={{
                        flex: 1,
                        fontSize: 14,
                        fontWeight: '500',
                        color: theme.colors.text,
                      }}
                    >
                      {label}
                    </Text>
                  </View>
                );
              })}
            </Card>
          );
        })()}

        {/* Stats grid */}
        <Card style={styles.statsCard}>
          <Stat label="Completed" value={data.stats.total_completed} />
          <View
            style={[
              styles.statDivider,
              { backgroundColor: theme.colors.border },
            ]}
          />
          <Stat label="Active" value={data.stats.total_active} />
        </Card>

        {/* Official ID Card viewer */}
        <Card>
          <Pressable
            onPress={() => setIdCardOpen(true)}
            accessibilityRole="button"
            accessibilityLabel="View Service Provider ID Card"
            style={({ pressed }) => ({
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              paddingVertical: 4,
              opacity: pressed ? 0.7 : 1,
            })}
          >
            <View>
              <Text
                style={[styles.sectionLabel, { color: theme.colors.textMuted, marginBottom: 2 }]}
              >
                EMPLOYEE ID
              </Text>
              <Text
                style={{
                  fontSize: 15,
                  fontWeight: '700',
                  color: theme.colors.text,
                }}
              >
                {data.employee_id || `SP-${data.id}`}
              </Text>
            </View>
            <Text
              style={{
                fontSize: 13,
                fontWeight: '700',
                color: theme.colors.primary,
              }}
            >
              View ID ›
            </Text>
          </Pressable>
        </Card>

        {/* Contact */}
        {data.phone && (
          <Card>
            <Text
              style={[styles.sectionLabel, { color: theme.colors.textMuted }]}
            >
              CONTACT
            </Text>
            {data.phone ? (
              <Pressable
                onPress={openDialer}
                accessibilityRole="button"
                accessibilityLabel={`Call ${data.name}`}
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
            ) : null}
          </Card>
        )}

        {/* Work history */}
        <Card>
          <Text
            style={[styles.sectionLabel, { color: theme.colors.textMuted }]}
          >
            WORK HISTORY
          </Text>
          {data.work_history.length === 0 ? (
            <EmptyState
              title="No completed jobs yet"
              message={`${
                data.name.split(' ')[0]
              } hasn't finished a job on the platform yet.`}
            />
          ) : (
            data.work_history.map(item => (
              <HistoryRow key={item.id} item={item} />
            ))
          )}
        </Card>

        {/* Reviews from customers */}
        <Card>
          <Text
            style={[styles.sectionLabel, { color: theme.colors.textMuted }]}
          >
            REVIEWS
          </Text>
          {reviewsPage && reviewsPage.data.length > 0 ? (
            reviewsPage.data.map(review => (
              <ReviewRow key={review.id} item={review} />
            ))
          ) : (
            <EmptyState
              title="No reviews yet"
              message={`Be the first to review ${
                data.name.split(' ')[0]
              } after your next completed service.`}
            />
          )}
        </Card>
      </ScrollView>

      <Modal
        visible={idCardOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setIdCardOpen(false)}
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
              name={data.name}
              roleTitle={
                data.provider_type === 'partner'
                  ? 'Service Partner'
                  : 'Service Provider'
              }
              employeeId={data.employee_id || `SP-${data.id}`}
              bloodGroup={data.blood_group}
              joiningDate={data.date_of_joining}
              photoUri={resolveStorageUrl(avatarPath)}
              hideBloodGroup={data.provider_type === 'partner'}
            />
            <Pressable
              accessibilityRole="button"
              onPress={() => setIdCardOpen(false)}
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
    </Screen>
  );
};

const styles = StyleSheet.create({
  scroll: {
    padding: 16,
    gap: 12,
  },
  hero: {
    alignItems: 'center',
    paddingVertical: 24,
    gap: 12,
  },
  avatarFallback: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  name: {
    fontSize: 20,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  rolePill: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 999,
  },
  roleText: {
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.4,
  },
  memberSince: {
    fontSize: 12,
    letterSpacing: 0.4,
  },
  statsCard: {
    flexDirection: 'row',
    alignItems: 'stretch',
    paddingVertical: 16,
  },
  stat: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  statValue: {
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: -0.4,
  },
  statLabel: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 1.4,
  },
  statDivider: {
    width: 1,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.6,
    marginBottom: 12,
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
  historyRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 12,
  },
  historyBullet: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginTop: 8,
  },
  historyBody: {
    flex: 1,
  },
  historyTitle: {
    fontSize: 14,
    fontWeight: '600',
    lineHeight: 20,
  },
  historyMeta: {
    fontSize: 12,
    marginTop: 4,
    letterSpacing: 0.3,
  },
  heroRating: {
    marginTop: 4,
  },
  reviewHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  reviewComment: {
    marginTop: 6,
    fontSize: 14,
    lineHeight: 20,
  },
});
