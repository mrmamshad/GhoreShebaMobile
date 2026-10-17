import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Toast from 'react-native-toast-message';

import { Button, Input, Screen } from '@shared/components';
import { useTheme } from '@shared/theme';

export const RateUsScreen: React.FC = () => {
  const { theme } = useTheme();
  const [rating, setRating] = useState(0);
  const [note, setNote] = useState('');

  const submit = () => {
    if (!rating) {
      Toast.show({ type: 'info', text1: 'রেটিং দিন' });
      return;
    }
    Toast.show({ type: 'success', text1: 'ধন্যবাদ', text2: 'আপনার মতামত নেওয়া হয়েছে।' });
    setRating(0);
    setNote('');
  };

  return (
    <Screen>
      <View style={[styles.content, { padding: theme.spacing.lg }]}>
        <View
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
          <Text style={[styles.title, { color: theme.colors.text }]}>রেটিং দিন</Text>
          <Text style={[styles.subtitle, { color: theme.colors.textMuted }]}>আপনার অভিজ্ঞতা আমাদের জানান।</Text>

          <View style={styles.stars}>
            {[1, 2, 3, 4, 5].map(value => (
              <Pressable
                key={value}
                accessibilityRole="button"
                accessibilityLabel={`${value} star`}
                onPress={() => setRating(value)}
                hitSlop={8}
                android_ripple={{ color: `${theme.colors.primary}22`, borderless: true }}
                style={({ pressed }) => [pressed && styles.pressed]}
              >
                <Text
                  style={[
                    styles.star,
                    { color: value <= rating ? theme.colors.warning : theme.colors.borderStrong },
                  ]}
                >
                  ★
                </Text>
              </Pressable>
            ))}
          </View>

          <Input
            label="নোট"
            value={note}
            onChangeText={setNote}
            placeholder="আপনার মতামত লিখুন"
            multiline
            numberOfLines={5}
            textAlignVertical="top"
            style={styles.note}
          />

          <Button title="সাবমিট" onPress={submit} />
        </View>
      </View>
    </Screen>
  );
};

const styles = StyleSheet.create({
  content: { flex: 1 },
  card: { borderWidth: 1 },
  title: { fontSize: 22, fontWeight: '800', marginBottom: 6 },
  subtitle: { fontSize: 14, marginBottom: 18 },
  stars: { flexDirection: 'row', gap: 8, marginBottom: 20 },
  star: { fontSize: 34, lineHeight: 38 },
  pressed: { opacity: 0.75, transform: [{ scale: 0.94 }] },
  note: { minHeight: 110 },
});
