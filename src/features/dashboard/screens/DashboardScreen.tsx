import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Dimensions,
  FlatList,
  Image,
  type ImageSourcePropType,
  type ListRenderItemInfo,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  type NavigationProp,
  type ParamListBase,
  useNavigation,
} from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';

import { bannersApi } from '@api';
import { Screen } from '@shared/components';
import { resolveStorageUrl } from '@shared/lib';
import { useTheme } from '@shared/theme';
import { useAuth } from '@features/auth/context';
import { useUnreadNotificationCount } from '@features/notifications';

const bellIconAsset = require('../../../../assets/brand/bell.png');

// Logo lives outside the JS bundle so React Native's metro can pick the
// right density at runtime. Same asset the login + invoice screens use
// so the brand mark stays consistent across the app.
const brandLogo = require('../../../../assets/brand/tm_logo-transparent.png');
const banner1 = require('../../../../assets/dashboard/banner-1.jpeg');
const banner2 = require('../../../../assets/dashboard/banner-2.jpeg');
const healthcareIcon = require('../../../../assets/dashboard/others.png');
const othersIcon = require('../../../../assets/dashboard/others_new.png');

export type DashboardMode = 'customer' | 'provider';

interface DashboardScreenProps {
  /**
   * Customer vs provider: changes tile destinations. Both modes share
   * the same visual layout (header / slider / 4 tiles) so the component
   * is reused — only the navigation handlers differ.
   */
  mode: DashboardMode;
}

type TileIconName = 'info' | 'service' | 'star' | 'clipboard';

type GreetingKey = 'morning' | 'afternoon' | 'evening' | 'night';

/** Pick the greeting bucket from the current local time of day. */
const greetingKeyForHour = (hour: number): GreetingKey => {
  if (hour >= 5 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 17) return 'afternoon';
  if (hour >= 17 && hour < 20) return 'evening';
  return 'night';
};

interface Tile {
  id: 'healthCare' | 'other' | 'aboutUs' | 'services' | 'rateUs' | 'myServices';
  icon: TileIconName;
  /** When set, an image is rendered instead of the vector `icon` glyph. */
  image?: ImageSourcePropType;
  /** Bounding box for the image; defaults to the 44×44 tile slot. */
  imageSize?: { width: number; height: number };
  /** Text color for the tile title + subtitle; defaults to primary. */
  textColor?: string;
  accent: string;
  onPress: () => void;
}

/**
 * Home dashboard shown after login. Built per the hand-drawn sketch:
 *   ┌─ header (logo • bell) ──────┐
 *   │  today's date strip          │
 *   │  ┌─[ slider ]───────┐        │
 *   │  └──────────────────┘        │
 *   │  [ About Us ] [ Services ]   │
 *   │  [ Rate Us  ] [ My Services] │
 *   └──────────────────────────────┘
 *
 * Slider is a horizontal FlatList with `pagingEnabled` — no third-party
 * carousel dep needed for what is essentially "swipe through N cards".
 * Pagination dots are derived from `viewPosition` so they stay in sync
 * with whatever the user is actually looking at.
 */
export const DashboardScreen: React.FC<DashboardScreenProps> = ({ mode }) => {
  const { theme } = useTheme();
  const { t, i18n } = useTranslation();
  const nav = useNavigation<NavigationProp<ParamListBase>>();
  const tabsNav = nav.getParent<NavigationProp<ParamListBase>>();
  const { user } = useAuth();
  const { data: unreadCount = 0 } = useUnreadNotificationCount();

  const { data: remoteBanners, refetch: refetchBanners } = useQuery({
    queryKey: ['app-banners'],
    queryFn: bannersApi.list,
    staleTime: 60_000,
    retry: 1,
  });

  const slides = useMemo<Array<{ id: string; image: ImageSourcePropType }>>(() => {
    const fallback = [
      { id: 'banner1', image: banner1 as ImageSourcePropType },
      { id: 'banner2', image: banner2 as ImageSourcePropType },
    ];
    if (!remoteBanners || remoteBanners.length === 0) {
      return fallback;
    }
    const mapped = remoteBanners
      .map(b => {
        const uri = resolveStorageUrl(b.image_url);
        if (!uri) return null;
        return {
          id: `remote-${b.id}`,
          image: { uri } as ImageSourcePropType,
        };
      })
      .filter((item): item is { id: string; image: ImageSourcePropType } => item !== null);
    return mapped.length > 0 ? mapped : fallback;
  }, [remoteBanners]);

  const [activeSlide, setActiveSlide] = useState(0);
  const slideListRef = useRef<FlatList<(typeof slides)[number]>>(null);

  useEffect(() => {
    if (activeSlide >= slides.length) {
      setActiveSlide(0);
    }
  }, [activeSlide, slides.length]);

  // Pull-to-refresh: re-derives the date label + greeting and refetches
  // active slider banners from the backend so newly uploaded admin banners
  // show up immediately without restarting the app.
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await refetchBanners();
    } finally {
      setRefreshing(false);
    }
  }, [refetchBanners]);

  // Width-on-mount: FlatList needs an absolute pixel width for
  // `pagingEnabled` to snap cleanly. `Dimensions` is fine here — the
  // dashboard is full-bleed and we re-render on orientation change via
  // the `onMomentumScrollEnd` handler instead of subscribing to
  // `useWindowDimensions`.
  const [slideWidth, setSlideWidth] = useState(
    () => Dimensions.get('window').width - theme.spacing.lg * 2,
  );

  const onSlideScrollEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const idx = Math.round(
      e.nativeEvent.contentOffset.x / Math.max(1, slideWidth),
    );
    setActiveSlide(idx);
  };

  const renderSlide = ({
    item,
  }: ListRenderItemInfo<(typeof slides)[number]>) => (
    <Image
      source={item.image}
      style={[
        styles.slideImage,
        { width: slideWidth, borderRadius: theme.radius.lg },
      ]}
      resizeMode="cover"
    />
  );

  const goAfterPress = (go: () => void) => {
    setTimeout(go, 120);
  };

  // Per-mode tile navigation. Customer routes to the customer browse /
  // orders stacks; provider routes to their job-related equivalents.
  // Rate Us + About Us are static placeholder screens for now.
  const tiles: Tile[] = useMemo(() => {
    if (mode === 'customer') {
      return [
        {
          id: 'healthCare',
          icon: 'service',
          image: healthcareIcon,
          imageSize: { width: 58, height: 44 },
          textColor: theme.colors.danger,
          accent: theme.colors.primaryStrong,
          onPress: () =>
            goAfterPress(() =>
              tabsNav?.navigate('BrowseTab', {
                screen: 'BrowsePackages',
                params: { category: 'health_care_service' },
              }),
            ),
        },
        {
          id: 'other',
          icon: 'service',
          image: othersIcon,
          imageSize: { width: 38, height: 38 },
          textColor: theme.colors.danger,
          accent: theme.colors.primaryStrong,
          onPress: () =>
            goAfterPress(() =>
              tabsNav?.navigate('BrowseTab', {
                screen: 'BrowsePackages',
                params: { category: 'other_service' },
              }),
            ),
        },
        {
          id: 'aboutUs',
          icon: 'info',
          accent: theme.colors.danger,
          onPress: () => goAfterPress(() => nav.navigate('AboutUs')),
        },
        {
          id: 'myServices',
          icon: 'clipboard',
          accent: theme.colors.danger,
          onPress: () => goAfterPress(() => tabsNav?.navigate('OrdersTab')),
        },
      ];
    }
    // provider
    return [
      {
        id: 'aboutUs',
        icon: 'info',
        accent: theme.colors.primaryStrong,
        onPress: () => goAfterPress(() => nav.navigate('AboutUs')),
      },
      {
        id: 'services',
        icon: 'service',
        accent: theme.colors.primaryStrong,
        onPress: () => goAfterPress(() => tabsNav?.navigate('JobsTab')),
      },
      {
        id: 'rateUs',
        icon: 'star',
        accent: theme.colors.primaryStrong,
        onPress: () => goAfterPress(() => nav.navigate('RateUs')),
      },
      {
        id: 'myServices',
        icon: 'clipboard',
        accent: theme.colors.primaryStrong,
        onPress: () => goAfterPress(() => tabsNav?.navigate('ScheduleTab')),
      },
    ];
  }, [mode, nav, tabsNav, theme]);

    // Localised date label, e.g. "বুধবার, ১৩ আগস্ট ২০২৬". Recomputed on
  // every render (cheap) so pull-to-refresh picks up a new date/period.
  const todayLabel = new Date().toLocaleDateString(i18n.language || 'en', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  // Time-of-day greeting ("Good morning / afternoon / evening / night")
  // plus the signed-in user's given name — shown centred in the header.
  const greeting = {
    text: t(
      `dashboard.greeting.${greetingKeyForHour(new Date().getHours())}` as const,
    ),
    name: user?.name?.trim().split(/\s+/)[0] ?? '',
  };

  return (
    <Screen>
      {/* Header: logo (left) + bell (right). Bell is non-functional for
          v1; tap target kept so layout doesn't shift when we wire it up
          to the notifications screen later. */}
      <View
        style={[
          styles.header,
          {
            paddingHorizontal: theme.spacing.lg,
            paddingVertical: theme.spacing.sm,
          },
        ]}
      >
        <View style={styles.logoWrap}>
          <Image
            source={brandLogo}
            style={styles.logo}
            resizeMode="contain"
            accessibilityLabel="Ghore Seba"
          />
        </View>
        <View style={styles.greetingWrap}>
          <Text
            style={[styles.greeting, { color: theme.colors.text }]}
            numberOfLines={1}
          >
            {greeting.text}
          </Text>
          {greeting.name ? (
            <Text
              style={[styles.greetingName, { color: theme.colors.primary }]}
              numberOfLines={1}
            >
              {greeting.name}
            </Text>
          ) : null}
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Notifications"
          hitSlop={12}
          style={({ pressed }) => [
            styles.bell,
            {
              backgroundColor: theme.colors.surfaceElevated,
              borderColor: theme.colors.border,
              opacity: pressed ? 0.7 : 1,
            },
          ]}
          onPress={() => nav.navigate('Notifications' as never)}
        >
          <Image
            source={bellIconAsset}
            style={styles.bellIcon}
            resizeMode="contain"
            accessibilityIgnoresInvertColors
          />
          {unreadCount > 0 ? (
            <View style={[styles.badge, { backgroundColor: theme.colors.danger }]}>
              <Text style={styles.badgeText}>
                {unreadCount > 99 ? '99+' : unreadCount}
              </Text>
            </View>
          ) : null}
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          {
            paddingHorizontal: theme.spacing.lg,
            paddingBottom: theme.spacing['3xl'],
          },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        <Text style={[styles.dateLabel, { color: theme.colors.textMuted }]}>
          {todayLabel}
        </Text>

        {/* Slider */}
        <View
          onLayout={e => setSlideWidth(e.nativeEvent.layout.width)}
          style={styles.sliderWrap}
        >
          <FlatList
            ref={slideListRef}
            data={slides}
            keyExtractor={s => s.id}
            renderItem={renderSlide}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={onSlideScrollEnd}
            snapToInterval={slideWidth}
            decelerationRate="fast"
            ItemSeparatorComponent={() => (
              <View style={{ width: theme.spacing.md }} />
            )}
          />
        </View>

        {/* Pagination dots */}
        <View style={styles.dots}>
          {slides.map((s, i) => (
            <View
              key={s.id}
              style={[
                styles.dot,
                {
                  backgroundColor:
                    i === activeSlide
                      ? theme.colors.primary
                      : theme.colors.border,
                  width: i === activeSlide ? 18 : 6,
                },
              ]}
            />
          ))}
        </View>

        {/* 2x2 tiles */}
        <View style={styles.grid}>
          {[0, 1].map(row => (
            <View key={row} style={styles.tileRow}>
              {tiles.slice(row * 2, row * 2 + 2).map(tile => (
                <Pressable
                  key={tile.id}
                  accessibilityRole="button"
                  accessibilityLabel={t(`dashboard.tiles.${tile.id}` as const)}
                  onPress={tile.onPress}
                  android_ripple={{ color: `${tile.accent}18` }}
                  style={({ pressed }) => [
                    styles.tile,
                    {
                      backgroundColor: theme.colors.surfaceElevated,
                      borderColor: pressed ? tile.accent : theme.colors.border,
                      borderRadius: theme.radius.lg,
                      opacity: pressed ? 0.9 : 1,
                      transform: [{ scale: pressed ? 0.97 : 1 }],
                    },
                  ]}
                >
                  <View style={styles.tileIcon}>
                    {tile.image ? (
                      <Image
                        source={tile.image}
                        style={[styles.tileImage, tile.imageSize]}
                        resizeMode="contain"
                        accessibilityLabel=""
                      />
                    ) : (
                      <TileIcon name={tile.icon} color={tile.accent} />
                    )}
                  </View>
                  <Text
                    style={[
                      styles.tileTitle,
                      { color: tile.textColor ?? theme.colors.primary },
                    ]}
                    numberOfLines={2}
                  >
                    {t(`dashboard.tiles.${tile.id}` as const)}
                  </Text>
                  <Text
                    style={[
                      styles.tileDesc,
                      { color: tile.textColor ?? theme.colors.primary },
                    ]}
                    numberOfLines={2}
                  >
                    {t(`dashboard.tiles.${tile.id}Desc` as const)}
                  </Text>
                </Pressable>
              ))}
            </View>
          ))}
        </View>
      </ScrollView>
    </Screen>
  );
};

const ICON_STROKE = 2;

const TileIcon: React.FC<{ name: TileIconName; color: string }> = ({
  name,
  color,
}) => {
  switch (name) {
    case 'info':
      return (
        <View style={[iconStyles.circle, { borderColor: color }]}>
          <View style={[iconStyles.infoDot, { backgroundColor: color }]} />
          <View style={[iconStyles.infoStem, { backgroundColor: color }]} />
        </View>
      );
    case 'service':
      return (
        <View style={iconStyles.serviceWrap}>
          <View style={[iconStyles.serviceTray, { borderColor: color }]} />
          <View style={[iconStyles.serviceLid, { backgroundColor: color }]} />
          <View style={[iconStyles.serviceHandle, { borderColor: color }]} />
        </View>
      );
    case 'star':
      return <Text style={[iconStyles.star, { color }]}>★</Text>;
    case 'clipboard':
      return (
        <View style={[iconStyles.clipboard, { borderColor: color }]}>
          <View style={[iconStyles.clip, { borderColor: color }]} />
          <View style={[iconStyles.line, { backgroundColor: color }]} />
          <View style={[iconStyles.shortLine, { backgroundColor: color }]} />
        </View>
      );
    default:
      return null;
  }
};

const iconStyles = StyleSheet.create({
  circle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: ICON_STROKE,
    alignItems: 'center',
  },
  infoDot: { width: 4, height: 4, borderRadius: 2, marginTop: 6 },
  infoStem: { width: 3, height: 12, borderRadius: 2, marginTop: 4 },
  serviceWrap: { width: 34, height: 30, alignItems: 'center' },
  serviceTray: {
    position: 'absolute',
    bottom: 2,
    width: 30,
    height: 12,
    borderBottomWidth: ICON_STROKE,
    borderLeftWidth: ICON_STROKE,
    borderRightWidth: ICON_STROKE,
    borderBottomLeftRadius: 10,
    borderBottomRightRadius: 10,
  },
  serviceLid: {
    position: 'absolute',
    bottom: 14,
    width: 32,
    height: ICON_STROKE,
    borderRadius: ICON_STROKE,
  },
  serviceHandle: {
    position: 'absolute',
    top: 5,
    width: 10,
    height: 8,
    borderTopWidth: ICON_STROKE,
    borderLeftWidth: ICON_STROKE,
    borderRightWidth: ICON_STROKE,
    borderTopLeftRadius: 6,
    borderTopRightRadius: 6,
  },
  star: { fontSize: 31, lineHeight: 34, fontWeight: '700' },
  clipboard: {
    width: 28,
    height: 34,
    borderWidth: ICON_STROKE,
    borderRadius: 5,
    paddingHorizontal: 6,
    paddingTop: 12,
  },
  clip: {
    position: 'absolute',
    top: -5,
    left: 8,
    width: 10,
    height: 8,
    borderWidth: ICON_STROKE,
    borderRadius: 3,
    backgroundColor: 'transparent',
  },
  line: { height: ICON_STROKE, borderRadius: ICON_STROKE, marginBottom: 6 },
  shortLine: {
    height: ICON_STROKE,
    width: '70%',
    borderRadius: ICON_STROKE,
  },
  bellWrap: { width: 24, height: 24, alignItems: 'center' },
  bellBody: {
    position: 'absolute',
    top: 4,
    width: 16,
    height: 15,
    borderWidth: ICON_STROKE,
    borderBottomWidth: 0,
    borderTopLeftRadius: 9,
    borderTopRightRadius: 9,
  },
  bellBase: {
    position: 'absolute',
    bottom: 5,
    width: 20,
    height: ICON_STROKE,
    borderRadius: ICON_STROKE,
  },
  bellClapper: {
    position: 'absolute',
    bottom: 1,
    width: 5,
    height: 5,
    borderRadius: 3,
  },
});

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  logoWrap: { width: 76, height: 76, marginLeft: -12 },
  logo: { width: 76, height: 76 },
  greetingWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  greeting: {
    fontSize: 14,
    fontWeight: '700',
    textAlign: 'center',
  },
  greetingName: {
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
    marginTop: 2,
  },
  bell: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bellIcon: { width: 22, height: 22 },
  badge: {
    position: 'absolute',
    top: -2,
    right: -2,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
  },
  scroll: { paddingTop: 0 },
  dateLabel: { fontSize: 13, marginBottom: 12 },
  sliderWrap: { marginBottom: 8 },
  slideImage: { aspectRatio: 7 / 3, overflow: 'hidden' },
  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    marginVertical: 12,
  },
  dot: { height: 6, borderRadius: 3 },
  grid: { gap: 12, marginTop: 8 },
  tileRow: { flexDirection: 'row', gap: 12 },
  tile: {
    flex: 1,
    padding: 16,
    borderWidth: 1,
    minHeight: 140,
    justifyContent: 'space-between',
  },
  tileIcon: {
    width: 44,
    height: 44,
    alignItems: 'flex-start',
    justifyContent: 'center',
    marginBottom: 12,
  },
  tileImage: {
    width: 44,
    height: 44,
  },
  tileTitle: { fontSize: 15, fontWeight: '700', marginBottom: 4 },
  tileDesc: { fontSize: 12, lineHeight: 16 },
});
