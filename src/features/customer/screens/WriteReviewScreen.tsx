import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useBottomTabBarHeight } from '@react-navigation/bottom-tabs';

import { Button, Card, Input, Screen } from '@shared/components';
import { useKeyboardAwareScroll } from '@shared/hooks';
import { useTheme } from '@shared/theme';
import {
  StarRating,
  useCreateReview,
} from '@features/reviews';
import {
  MAX_COMMENT_LENGTH,
  MIN_RATING,
  validateReview,
} from '@features/reviews/api';
import { getApiErrorMessage } from '@shared/api';
import type { CustomerOrdersStackParamList } from '@navigation/types';

/**
 * Dedicated review screen for Service Seekers.
 *
 * ## Why a full screen instead of the old ReviewForm modal
 *
 * Product feedback (Aug 2026): on the previous modal, the on-screen
 * keyboard would cover the Comment text field and the customer
 * couldn't see what they were typing. Modal presentation on Android in
 * particular doesn't play nicely with `KeyboardAvoidingView`, so we
 * moved the flow to a proper stack screen where a real ScrollView +
 * KeyboardAvoidingView can push the field above the keyboard.
 *
 * Contract: navigation params carry the request id + provider display
 * name; on submit we call `useCreateReview` and pop back to the order
 * detail screen. Cancel just pops back.
 */

type Route = RouteProp<CustomerOrdersStackParamList, 'WriteReview'>;
type Nav = NativeStackNavigationProp<CustomerOrdersStackParamList, 'WriteReview'>;

export const WriteReviewScreen: React.FC = () => {
  const { theme } = useTheme();
  const navigation = useNavigation<Nav>();
  const route = useRoute<Route>();
  const { requestId, providerName } = route.params;

  const [rating, setRating] = useState<number>(0);
  const [comment, setComment] = useState<string>('');
  const [error, setError] = useState<string | null>(null);

  const {
    scrollRef,
    keyboardBottomPadding,
    registerTarget,
    scrollTargetIntoView,
  } = useKeyboardAwareScroll();

  // Tab bar clearance so Submit button + Comment field stay visible
  // above the floating Browse / Orders / Profile tab bar on Android.
  const tabBarHeight = useBottomTabBarHeight();

  const createReview = useCreateReview();

  const validationError =
    rating >= MIN_RATING ? validateReview({ rating, comment }) : null;

  const canSubmit =
    rating >= MIN_RATING && !validationError && !createReview.isPending;

  const commentLen = comment.length;
  const overLimit = commentLen > MAX_COMMENT_LENGTH;

  const submit = () => {
    if (!canSubmit) return;
    setError(null);
    createReview.mutate(
      {
        service_request_id: requestId,
        rating,
        comment: comment.trim() || undefined,
      },
      {
        onSuccess: () => navigation.goBack(),
        onError: err =>
          setError(
            getApiErrorMessage(
              err,
              'Could not submit your review. Please try again.',
            ),
          ),
      },
    );
  };

  return (
    // Bottom safe-area edge dropped — the customer tab bar covers it
    // already; keeping it here would double-pad and hide the Submit
    // button under the tab bar.
    <Screen edges={['top', 'left', 'right']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 24}
      >
        <ScrollView
          ref={scrollRef}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
          contentContainerStyle={[
            styles.content,
            {
              padding: theme.spacing.lg,
              gap: theme.spacing.lg,
              // Whichever is larger — keyboard clearance while typing,
              // or tab bar clearance while resting — wins.
              paddingBottom: Math.max(
                keyboardBottomPadding + 32,
                tabBarHeight + theme.spacing.lg,
              ),
            },
          ]}
          showsVerticalScrollIndicator
        >
          <Card>
            <Text
              style={[styles.sectionLabel, { color: theme.colors.textMuted }]}
            >
              RATE YOUR SERVICE PROVIDER
            </Text>
            {providerName ? (
              <Text style={[styles.subject, { color: theme.colors.text }]}>
                {providerName}
              </Text>
            ) : null}
            <Text style={[styles.helper, { color: theme.colors.textMuted }]}>
              Your rating helps other customers find great providers.
            </Text>

            <View style={{ height: theme.spacing.md }} />
            <StarRating
              value={rating}
              onChange={setRating}
              size={40}
              label="Provider rating"
            />

            <View style={{ height: theme.spacing.lg }} />
            <View ref={registerTarget('comment')} collapsable={false}>
              <Input
                label="Comment (optional)"
                value={comment}
                onChangeText={setComment}
                placeholder="Tell others what went well…"
                autoCapitalize="sentences"
                multiline
                onFocus={() => scrollTargetIntoView('comment')}
              />
            </View>
            <Text
              style={[
                styles.counter,
                {
                  color: overLimit
                    ? theme.colors.danger
                    : theme.colors.textMuted,
                },
              ]}
            >
              {commentLen}/{MAX_COMMENT_LENGTH}
            </Text>

            {validationError ? (
              <Text
                style={[styles.errorText, { color: theme.colors.danger }]}
              >
                {validationError}
              </Text>
            ) : null}

            {error ? (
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
                  {error}
                </Text>
              </View>
            ) : null}
          </Card>

          <Button
            title="Submit review"
            size="lg"
            onPress={submit}
            loading={createReview.isPending}
            disabled={!canSubmit}
          />
          <Button
            title="Cancel"
            variant="secondary"
            size="lg"
            onPress={() => navigation.goBack()}
            disabled={createReview.isPending}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingBottom: 32 },
  sectionLabel: { fontSize: 12, fontWeight: '700', letterSpacing: 0.4 },
  subject: { marginTop: 6, fontSize: 16, fontWeight: '700' },
  helper: { marginTop: 4, fontSize: 13 },
  counter: { marginTop: 6, fontSize: 11, textAlign: 'right' },
  errorBanner: { marginTop: 10, padding: 12 },
  errorText: { fontSize: 13, fontWeight: '500' },
});
