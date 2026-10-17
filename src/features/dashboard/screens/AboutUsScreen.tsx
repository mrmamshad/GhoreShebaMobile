import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

import { aboutApi } from '@api';
import { Screen } from '@shared/components';
import { useTheme } from '@shared/theme';

/**
 * Built-in copy shown until (or in case) the server response arrives.
 *
 * The text below mirrors the CURRENT content served by
 * `GET /about/mission-vision` (backed by the web admin "About Us" panel).
 * Keeping them identical means the first paint already matches what the
 * server sends, so the user never sees the content visibly swap. The live
 * fetch below is intentionally kept, so admins can still update the copy
 * from the server without shipping a new build.
 */
const FALLBACK_SECTIONS = [
  {
    title: 'মিশন (Mission)',
    body: 'আপনার ব্যস্ততার মাঝেও পরিবারের প্রিয়জন অসুস্থ হলে বা কোনো জরুরি সেবার প্রয়োজন পড়লে, সঠিক সময়ে সঠিক সেবাটি পৌঁছে দিয়ে আপনার পাশে থাকা—এটাই আমাদের অঙ্গীকার।',
  },
  {
    title: 'ভিশন (Vision)',
    body: 'প্রযুক্তির ছোঁয়ায় মানুষের প্রতিটি দিনকে আরও সহজ ও স্বস্তিদায়ক করে তোলার মাধ্যমে দেশের সবচেয়ে বিশ্বস্ত সার্ভিস প্ল্যাটফর্ম হওয়া।',
  },
] as const;

export const AboutUsScreen: React.FC = () => {
  const { theme } = useTheme();

  const [mission, setMission] = useState<string | null>(null);
  const [vision, setVision] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const [missionFallback, visionFallback] = FALLBACK_SECTIONS;

  const loadContent = useCallback(async () => {
    try {
      const content = await aboutApi.getMissionVision();
      setMission(content.mission.trim() !== '' ? content.mission : missionFallback.body);
      setVision(content.vision.trim() !== '' ? content.vision : visionFallback.body);
    } catch {
      setMission(missionFallback.body);
      setVision(visionFallback.body);
    }
  }, [missionFallback.body, visionFallback.body]);

  useEffect(() => {
    loadContent();
  }, [loadContent]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await loadContent();
    } finally {
      setRefreshing(false);
    }
  }, [loadContent]);

  const sections = [
    { title: missionFallback.title, body: mission ?? missionFallback.body },
    { title: visionFallback.title, body: vision ?? visionFallback.body },
  ];

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={[styles.content, { padding: theme.spacing.lg }]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {sections.map(section => (
          <View
            key={section.title}
            style={[
              styles.card,
              {
                backgroundColor: theme.colors.surfaceElevated,
                borderColor: theme.colors.border,
                borderRadius: theme.radius.lg,
                padding: theme.spacing.lg,
              },
            ]}
          >
            <Text style={[styles.title, { color: theme.colors.text }]}>
              {section.title}
            </Text>
            <Text style={[styles.body, { color: theme.colors.text }]}>
              {section.body}
            </Text>
          </View>
        ))}
      </ScrollView>
    </Screen>
  );
};

const styles = StyleSheet.create({
  content: { gap: 14, paddingBottom: 32 },
  card: { borderWidth: 1 },
  title: { fontSize: 22, fontWeight: '800', marginBottom: 10 },
  body: { fontSize: 15, lineHeight: 25 },
});
