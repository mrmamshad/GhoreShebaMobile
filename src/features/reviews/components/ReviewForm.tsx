import React, { useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Input } from '@shared/components';
import { useTheme } from '@shared/theme';
import {
  MAX_COMMENT_LENGTH,
  MIN_RATING,
  validateReview,
} from '@features/reviews/api';

import { StarRating } from './StarRating';

interface Props {
  visible: boolean;
  onClose: () => void;
  onSubmit: (payload: { rating: number; comment?: string }) => void;
  submitting?: boolean;
  submitError?: string | null;
  /** e.g. "Rate your caregiver" or "Rate this customer". */
  title: string;
  /** e.g. "Nurse Ayesha" — shown under the title so raters know who they rate. */
  subjectName?: string | null;
  /** Prefill values when the user is editing an existing review. */
  initialRating?: number;
  initialComment?: string;
}

/**
 * A bottom-sheet-style modal that captures a star rating + optional
 * comment. Kept in a Modal (not a full screen) so callers don't need to
 * register a route — dropping it inline after order completion is much
 * lower friction for the user.
 */
export const ReviewForm: React.FC<Props> = ({
  visible,
  onClose,
  onSubmit,
  submitting = false,
  submitError,
  title,
  subjectName,
  initialRating = 0,
  initialComment = '',
}) => {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const [rating, setRating] = useState<number>(initialRating);
  const [comment, setComment] = useState<string>(initialComment);

  // Keep local state in sync when the modal is reopened to edit a different
  // review — otherwise the previous session's values would leak in.
  React.useEffect(() => {
    if (visible) {
      setRating(initialRating);
      setComment(initialComment);
    }
  }, [visible, initialRating, initialComment]);

  const validationError = useMemo(
    () => (rating >= MIN_RATING ? validateReview({ rating, comment }) : null),
    [rating, comment],
  );

  const canSubmit = rating >= MIN_RATING && !validationError && !submitting;

  const commentLength = comment.length;
  const commentTooLong = commentLength > MAX_COMMENT_LENGTH;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={submitting ? undefined : onClose}
          accessibilityLabel="Close review form"
        />
        <KeyboardAvoidingView
          // On Android, `Modal` sits above the root view so the system's
          // `adjustResize` softInputMode doesn't reach it — meaning the
          // input can be covered by the keyboard on some devices. Using
          // `height` behavior forces the KAV itself to shrink so the
          // bottom-sheet slides up above the keyboard. iOS keeps the
          // classic `padding` behavior which plays nicer with the
          // home-indicator inset.
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.sheetWrap}
        >
          <View
            style={[
              styles.sheet,
              {
                backgroundColor: theme.colors.surfaceElevated,
                borderTopLeftRadius: theme.radius.lg,
                borderTopRightRadius: theme.radius.lg,
                // Respect the OS gesture-nav / home-indicator area so the
                // action buttons never appear to slide behind the system
                // bar on Android One UI or iOS home-indicator devices.
                // Fall back to 16px on devices without an inset so the
                // buttons still have breathing room from the sheet edge.
                paddingBottom: Math.max(insets.bottom, 16),
              },
            ]}
          >
            {/*
              When the keyboard opens on a short device the whole sheet
              may still be taller than the remaining space — making the
              body scrollable ensures the comment field and the submit
              buttons can always be reached above the keyboard.
            */}
            <ScrollView
              style={styles.scroll}
              contentContainerStyle={{ padding: theme.spacing.lg }}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              bounces={false}
            >
              <View style={styles.handle} />

              <Text
                style={[
                  styles.title,
                  {
                    color: theme.colors.text,
                    fontSize: theme.typography.sizes?.lg ?? 18,
                    fontWeight: theme.typography.weights.semibold,
                  },
                ]}
              >
                {title}
              </Text>

              {subjectName ? (
                <Text
                  style={[
                    styles.subject,
                    { color: theme.colors.textMuted },
                  ]}
                >
                  {subjectName}
                </Text>
              ) : null}

              <View
                style={[styles.starsRow, { marginTop: theme.spacing.md }]}
              >
                <StarRating
                  value={rating}
                  onChange={setRating}
                  size={40}
                  label={title}
                />
              </View>

              <View style={{ height: theme.spacing.md }} />

              <Input
                label="Comment (optional)"
                value={comment}
                onChangeText={setComment}
                placeholder="Tell others how it went…"
                multiline
                autoCapitalize="sentences"
                maxLength={MAX_COMMENT_LENGTH + 50}
              />

              <Text
                style={[
                  styles.counter,
                  {
                    color: commentTooLong
                      ? theme.colors.danger
                      : theme.colors.textMuted,
                  },
                ]}
              >
                {commentLength} / {MAX_COMMENT_LENGTH}
              </Text>

              {validationError ? (
                <Text style={[styles.error, { color: theme.colors.danger }]}>
                  {validationError}
                </Text>
              ) : null}

              {submitError ? (
                <Text style={[styles.error, { color: theme.colors.danger }]}>
                  {submitError}
                </Text>
              ) : null}

              <View style={styles.actions}>
                <View style={styles.actionCol}>
                  <Button
                    title="Cancel"
                    variant="secondary"
                    onPress={onClose}
                    disabled={submitting}
                  />
                </View>
                <View style={{ width: theme.spacing.md }} />
                <View style={styles.actionCol}>
                  <Button
                    title="Submit review"
                    onPress={() =>
                      onSubmit({
                        rating,
                        comment: comment.trim() ? comment.trim() : undefined,
                      })
                    }
                    loading={submitting}
                    disabled={!canSubmit}
                  />
                </View>
              </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'flex-end',
  },
  // `flex: 1` lets the KeyboardAvoidingView shrink correctly on Android
  // when the keyboard is shown, and `justifyContent: 'flex-end'` keeps
  // the sheet pinned to the bottom of the remaining space.
  sheetWrap: { flex: 1, justifyContent: 'flex-end' },
  // `paddingBottom` is applied inline using safe-area insets so the sheet
  // hugs the gesture-nav area instead of sitting behind it. `maxHeight`
  // guarantees the sheet body remains scrollable even on short devices
  // once the keyboard is open, so the input can never be fully covered.
  sheet: { maxHeight: '100%' },
  scroll: { flexGrow: 0 },
  handle: {
    alignSelf: 'center',
    width: 42,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(0,0,0,0.15)',
    marginBottom: 12,
  },
  title: { textAlign: 'left' },
  subject: { marginTop: 4, fontSize: 14 },
  starsRow: { alignItems: 'flex-start' },
  counter: { marginTop: 4, fontSize: 12, textAlign: 'right' },
  error: { marginTop: 8, fontSize: 13, fontWeight: '500' },
  actions: {
    flexDirection: 'row',
    // Kept modest so the button row sits close to the comment field
    // rather than drifting down the sheet on tall gesture-nav devices.
    marginTop: 12,
  },
  actionCol: { flex: 1 },
});
