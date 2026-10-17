import React, { useMemo } from 'react';
import {
  Alert,
  Image,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRoute } from '@react-navigation/native';
import type { RouteProp } from '@react-navigation/native';

import {
  Card,
  EmptyState,
  ErrorState,
  LoadingSpinner,
  Screen,
} from '@shared/components';
import { getApiErrorMessage } from '@shared/api';
import { useTheme } from '@shared/theme';
import { resolveStorageUrl } from '@shared/lib';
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

  if (uri) {
    return (
      <Image
        source={{ uri: resolveStorageUrl(uri) ?? undefined }}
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
  const route = useRoute<Route>();
  const { providerId, serviceRequestId } = route.params;

  const { data, isLoading, isError, error, refetch } = useProviderProfile(
    providerId,
    serviceRequestId,
  );
  const { data: reviewSummary } = useProviderReviewSummary(providerId);
  const { data: reviewsPage } = useProviderReviews(providerId, {
    per_page: 10,
  });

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
          <Avatar name={data.name} uri={data.avatar} />
          <Text style={[styles.name, { color: theme.colors.text }]}>
            {data.name}
          </Text>
          <View
            style={[
              styles.rolePill,
              {
                backgroundColor: theme.colors.primary + '15',
              },
            ]}
          >
            <Text style={[styles.roleText, { color: theme.colors.primary }]}>
              {titleCase(data.primary_registration_type ?? data.role)}
            </Text>
          </View>
          <Text style={[styles.memberSince, { color: theme.colors.textMuted }]}>
            Member since {formatMemberSince(data.member_since)}
          </Text>
          <View style={styles.heroRating}>
            <ReviewSummaryBadge summary={reviewSummary} />
          </View>
        </Card>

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
