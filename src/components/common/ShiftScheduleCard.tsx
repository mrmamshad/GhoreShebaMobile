import React, { useEffect, useState } from 'react';
import {
  Image,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  TextStyle,
  View,
} from 'react-native';
import { useTranslation } from 'react-i18next';

import type { Shift } from '@features/customer/api';
import { Card } from '@components/common/Card';
import {
  formatShiftHours,
  formatShiftRange,
  getShiftHours,
  getShiftStatus,
  getTotalShiftHours,
  getAvatarPath,
  resolveStorageUrl,
} from '@shared/lib';
import { useTheme } from '@shared/theme';

interface Props {
  shifts: Shift[];
  /** Marks rows belonging to this user with a "You" tag (provider view). */
  currentUserId?: number | null;
  /** Makes each row tappable (e.g. open the provider profile). */
  onPressShift?: (shift: Shift, avatarUrl: string | null) => void;
}

/** One-line "Your shift: 19 Dec, 8:00 AM – 4:00 PM" for provider list rows. */
export const MyShiftText: React.FC<{
  shifts?: Shift[] | null;
  style?: StyleProp<TextStyle>;
}> = ({ shifts, style }) => {
  const { t, i18n } = useTranslation();
  if (!shifts || shifts.length === 0) return null;
  const isBn = i18n.language?.startsWith('bn') ?? false;
  const range = shifts.map(s => formatShiftRange(s, isBn)).join(' | ');
  return (
    <Text style={style} numberOfLines={2}>
      {t('shifts.yourShift', { range })}
    </Text>
  );
};

const initials = (name?: string | null) =>
  (name ?? '')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map(p => p[0]?.toUpperCase() ?? '')
    .join('');

const ShiftAvatar: React.FC<{ name: string; url: string | null }> = ({
  name,
  url,
}) => {
  const { theme } = useTheme();
  const [failed, setFailed] = useState(false);
  return (
    <View
      style={[
        styles.avatar,
        {
          backgroundColor: theme.colors.primary + '15',
          borderColor: theme.colors.primary + '30',
        },
      ]}
    >
      {url && !failed ? (
        <Image
          source={{ uri: url }}
          style={styles.avatarImage}
          resizeMode="cover"
          onError={() => setFailed(true)}
          accessibilityLabel={name}
        />
      ) : (
        <Text style={[styles.avatarText, { color: theme.colors.primary }]}>
          {initials(name)}
        </Text>
      )}
    </View>
  );
};

export const ShiftScheduleCard: React.FC<Props> = ({
  shifts,
  currentUserId,
  onPressShift,
}) => {
  const { theme } = useTheme();
  const { t, i18n } = useTranslation();
  const isBn = i18n.language?.startsWith('bn') ?? false;

  // Re-evaluate on-duty status once a minute.
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(id);
  }, []);

  const providerCount = new Set(shifts.map(s => s.user_id)).size;
  const total = formatShiftHours(getTotalShiftHours(shifts), isBn);

  return (
    <Card>
      <View style={styles.headerRow}>
        <Text style={[styles.sectionLabel, { color: theme.colors.textMuted }]}>
          {t('shifts.title')}
        </Text>
        <Text style={[styles.summary, { color: theme.colors.textMuted }]}>
          {t('shifts.summary', { hours: total, count: providerCount })}
        </Text>
      </View>

      {shifts.map((shift, index) => {
        const status = getShiftStatus(shift, now);
        const name = shift.user?.name ?? t('shifts.provider');
        const avatarUrl = resolveStorageUrl(getAvatarPath(shift.user));
        const isMe = currentUserId != null && shift.user_id === currentUserId;
        const badgeColor =
          status === 'active'
            ? theme.colors.success
            : status === 'upcoming'
            ? theme.colors.primary
            : theme.colors.textMuted;

        const body = (
          <>
            <ShiftAvatar name={name} url={avatarUrl} />
            <View style={styles.info}>
              <Text
                style={[styles.name, { color: theme.colors.text }]}
                numberOfLines={1}
              >
                {name}
                {isMe ? ` (${t('shifts.you')})` : ''}
              </Text>
              <Text style={[styles.range, { color: theme.colors.text }]}>
                {formatShiftRange(shift, isBn)}
              </Text>
              <Text style={[styles.duration, { color: theme.colors.textMuted }]}>
                {formatShiftHours(getShiftHours(shift), isBn)}
              </Text>
            </View>
            <View
              style={[
                styles.badge,
                {
                  backgroundColor:
                    status === 'done' ? 'transparent' : badgeColor + '1F',
                  borderColor: badgeColor + '66',
                },
              ]}
            >
              <Text style={[styles.badgeText, { color: badgeColor }]}>
                {t(`shifts.status.${status}`)}
              </Text>
            </View>
          </>
        );

        const rowStyle = [
          styles.row,
          index > 0 && {
            borderTopWidth: StyleSheet.hairlineWidth,
            borderTopColor: theme.colors.border,
          },
          status === 'active' && {
            backgroundColor: theme.colors.success + '0F',
          },
        ];

        return onPressShift ? (
          <Pressable
            key={shift.id}
            accessibilityRole="button"
            accessibilityLabel={name}
            onPress={() => onPressShift(shift, avatarUrl)}
            style={({ pressed }) => [rowStyle, pressed && styles.pressed]}
          >
            {body}
          </Pressable>
        ) : (
          <View key={shift.id} style={rowStyle}>
            {body}
          </View>
        );
      })}
    </Card>
  );
};

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
    gap: 12,
  },
  sectionLabel: { fontSize: 11, fontWeight: '700', letterSpacing: 0.6 },
  summary: { fontSize: 12, fontWeight: '600', flexShrink: 1 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    paddingHorizontal: 4,
    borderRadius: 10,
  },
  pressed: { opacity: 0.6 },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImage: { width: '100%', height: '100%' },
  avatarText: { fontSize: 15, fontWeight: '700' },
  info: { flex: 1 },
  name: { fontSize: 15, fontWeight: '600' },
  range: { fontSize: 13, marginTop: 2 },
  duration: { fontSize: 12, marginTop: 1 },
  badge: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  badgeText: { fontSize: 11, fontWeight: '700' },
});
