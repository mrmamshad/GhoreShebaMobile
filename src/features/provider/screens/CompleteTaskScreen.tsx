import React, { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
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
import { providerQueryKeys, useMyTask } from '@features/provider/hooks';
import { getApiErrorMessage } from '@shared/api';
import { Button, Card, Input, Screen } from '@shared/components';
import { useKeyboardAwareScroll } from '@shared/hooks';
import { useBottomTabBarHeight } from '@react-navigation/bottom-tabs';
import { useTheme } from '@shared/theme';
import { StarRating, useCreateReview } from '@features/reviews';
import { MIN_RATING, validateReview } from '@features/reviews/api';
import type { ProviderTasksStackParamList } from '@navigation/types';

type Route = RouteProp<ProviderTasksStackParamList, 'CompleteTask'>;
type Nav = NativeStackNavigationProp<ProviderTasksStackParamList>;

/**
 * Simplified single-comment flow. Providers now see one text box that
 * doubles as both the completion note *and* the review comment — whatever
 * they type is sent both to `completeTask` (as completion_notes) and, if
 * they also picked a star rating, to `createReview` (as comment). Two
 * separate boxes were confusing and led to duplicate typing.
 */
export const CompleteTaskScreen: React.FC = () => {
  const { theme } = useTheme();
  const route = useRoute<Route>();
  const nav = useNavigation<Nav>();
  const queryClient = useQueryClient();

  const [comment, setComment] = useState('');
  const [rating, setRating] = useState<number>(0);
  const [error, setError] = useState<string | null>(null);
  // Themed success popup (native Alert can't take brand colours).
  const [taskCompleteOpen, setTaskCompleteOpen] = useState(false);

  const {
    scrollRef,
    keyboardBottomPadding,
    registerTarget,
    scrollTargetIntoView,
  } = useKeyboardAwareScroll();

  const { data: task } = useMyTask(route.params.requestId);
  const createReview = useCreateReview();

  const completeMutation = useMutation({
    mutationFn: () =>
      providerApi.completeTask(
        route.params.requestId,
        comment.trim() || undefined,
      ),
    onSuccess: async () => {
      // If the provider also picked stars, submit the review after the
      // task-complete succeeds (backend rejects reviews on non-completed
      // requests). The review is a non-blocking side effect — its failure
      // should never make a completed task look "not done".
      if (rating >= MIN_RATING) {
        try {
          await createReview.mutateAsync({
            service_request_id: route.params.requestId,
            rating,
            comment: comment.trim() || undefined,
          });
        } catch (reviewErr) {
          Alert.alert(
            'Review not saved',
            getApiErrorMessage(
              reviewErr,
              'Your task was completed but the review could not be saved.',
            ),
          );
        }
      }
      queryClient.invalidateQueries({ queryKey: providerQueryKeys.all });
      setTaskCompleteOpen(true);
    },
    onError: err => {
      setError(getApiErrorMessage(err, 'Failed to complete task'));
    },
  });

  const reviewValidation =
    rating >= MIN_RATING ? validateReview({ rating, comment }) : null;

  const disabled =
    completeMutation.isPending ||
    createReview.isPending ||
    Boolean(reviewValidation);

  // Reserve room at the bottom of the scroll so the "Confirm completion"
  // Card and Comment field aren't hidden behind the provider tab bar
  // (Today / Jobs / Schedule / Profile) that floats over the system
  // nav bar on Android — same pattern as OrderDetailScreen.
  const tabBarHeight = useBottomTabBarHeight();

  return (
    // Drop the bottom safe-area edge — the tab bar already covers the
    // system nav inset. Without this, the bottom SafeAreaView + tab bar
    // both add padding and the ScrollView's usable height shrinks,
    // pushing the Confirm button under the tab bar and the Comment
    // field under the keyboard.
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
              // Keep the Comment field above BOTH the keyboard AND the
              // floating tab bar. When the keyboard is up its padding
              // dominates; otherwise the tab bar clearance wins.
              paddingBottom: Math.max(
                keyboardBottomPadding + 32,
                tabBarHeight + theme.spacing.lg,
              ),
            },
          ]}
        >
          <Card>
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

            <Text
              style={[styles.sectionLabel, { color: theme.colors.textMuted }]}
            >
              RATE THE CUSTOMER (OPTIONAL)
            </Text>
            {task?.customer?.name ? (
              <Text style={[styles.subject, { color: theme.colors.text }]}>
                {task.customer.name}
              </Text>
            ) : null}
            <Text style={[styles.helper, { color: theme.colors.textMuted }]}>
              Your rating helps the admin match you with great customers in the
              future.
            </Text>

            <View style={{ height: theme.spacing.sm }} />
            <StarRating
              value={rating}
              onChange={setRating}
              size={34}
              label="Customer rating"
            />

            <View style={{ height: theme.spacing.md }} />
            <View ref={registerTarget('comment')} collapsable={false}>
              <Input
                label="Comment (optional)"
                value={comment}
                onChangeText={setComment}
                placeholder="How did the visit go?"
                autoCapitalize="sentences"
                multiline
                onFocus={() => scrollTargetIntoView('comment')}
              />
            </View>
            {reviewValidation ? (
              <Text style={[styles.errorText, { color: theme.colors.danger }]}>
                {reviewValidation}
              </Text>
            ) : null}
          </Card>

          <Button
            title="Confirm completion"
            size="lg"
            onPress={() => completeMutation.mutate()}
            loading={completeMutation.isPending || createReview.isPending}
            disabled={disabled}
          />
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Task-complete success popup — dark-brown title/subtitle, green OK. */}
      <Modal
        visible={taskCompleteOpen}
        transparent
        animationType="fade"
        onRequestClose={() => {
          setTaskCompleteOpen(false);
          nav.popToTop();
        }}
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
              Task completed
            </Text>
            <Text style={[styles.modalSubtitle, { color: theme.colors.text }]}>
              Great work! The customer will be notified.
            </Text>
            <View style={styles.modalActions}>
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  setTaskCompleteOpen(false);
                  nav.popToTop();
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
  flex: { flex: 1 },
  content: { paddingBottom: 32 },
  errorBanner: { padding: 12, marginBottom: 12 },
  errorText: { fontSize: 13, fontWeight: '500' },
  sectionLabel: { fontSize: 12, fontWeight: '600', letterSpacing: 0.4 },
  subject: { marginTop: 6, fontSize: 15, fontWeight: '600' },
  helper: { marginTop: 4, fontSize: 13 },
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
