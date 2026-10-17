import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useTranslation } from 'react-i18next';

import { useAuth } from '@features/auth';
import { useTheme } from '@shared/theme';

/**
 * Blocking, non-dismissible T&C modal.
 *
 * Rendered near the root of the navigation tree so it overlays every screen.
 * Reads `pendingTerms` from `AuthContext`; if non-null, the modal is visible
 * and the app is effectively locked behind it until the user Accepts (which
 * clears `pendingTerms`) or Rejects (which triggers logout).
 *
 * UX rules:
 *   - No dismiss via back button, no dismiss via outside tap.
 *   - Text is inside a scroll container. The Accept button is disabled until
 *     the user has scrolled within 40px of the bottom.
 *   - Network failures on Accept show a retry inline error; second failure
 *     surfaces a "Continue" fallback that queues the acceptance locally.
 */

// How close to the bottom (in pixels) counts as "read the whole thing".
// Bumped from 40 → 60 so slower-scrolling devices don't miss the last
// scroll event and end up permanently one wheel-tick short of enabling
// Accept.
const SCROLL_THRESHOLD_PX = 60;

export const TermsConditionsModal: React.FC = () => {
  const { pendingTerms, acceptTerms, rejectTerms } = useAuth();
  const { theme } = useTheme();
  const { t } = useTranslation();

  const [scrolledToEnd, setScrolledToEnd] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [failureCount, setFailureCount] = useState(0);
  // Cache the last hash we surfaced state against so switching between users
  // (e.g. after a logout + relogin) resets the local UI state cleanly.
  const lastHashRef = useRef<string | null>(null);

  const visible = pendingTerms !== null;

  const currentHash = pendingTerms?.hash ?? null;
  if (currentHash !== lastHashRef.current) {
    lastHashRef.current = currentHash;
    // Reset local UI state when a new set of terms comes in.
    if (scrolledToEnd) setScrolledToEnd(false);
    if (errorMessage) setErrorMessage(null);
    if (failureCount !== 0) setFailureCount(0);
  }

  // Track the ScrollView's own viewport (updated via `onLayout`) so the
  // "fits without scrolling" check uses the actual scroll box height —
  // not a Dimensions-based guess that could be wrong on foldables /
  // split-screen / rotated devices.
  const scrollViewportHeightRef = useRef<number>(0);

  const evaluateAtBottom = useCallback(
    (
      contentHeight: number,
      layoutHeight: number,
      offsetY: number,
    ) => {
      // If the whole body already fits into the scroll box (no scrolling
      // possible), just enable Accept immediately — otherwise the user is
      // stuck forever with a disabled button on very short T&C texts.
      if (contentHeight <= layoutHeight + 1) {
        setScrolledToEnd(true);
        return;
      }
      const distanceFromBottom = contentHeight - (offsetY + layoutHeight);
      if (distanceFromBottom <= SCROLL_THRESHOLD_PX) {
        setScrolledToEnd(true);
      }
    },
    [],
  );

  const handleScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const { layoutMeasurement, contentOffset, contentSize } =
        event.nativeEvent;
      // Keep the tracked viewport in sync in case onLayout hasn't fired
      // yet (some Android builds fire native scroll events first).
      scrollViewportHeightRef.current = layoutMeasurement.height;
      evaluateAtBottom(
        contentSize.height,
        layoutMeasurement.height,
        contentOffset.y,
      );
    },
    [evaluateAtBottom],
  );

  // Belt-and-braces: some low-end Android devices drop the final scroll
  // event once the user releases the finger, so we re-check when the
  // momentum settles or the drag ends. This is what fixes the "I did
  // scroll to the bottom but Accept never enabled" bug.
  const handleScrollEnd = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const { layoutMeasurement, contentOffset, contentSize } =
        event.nativeEvent;
      evaluateAtBottom(
        contentSize.height,
        layoutMeasurement.height,
        contentOffset.y,
      );
    },
    [evaluateAtBottom],
  );

  const handleContentSizeChange = useCallback(
    (_w: number, contentHeight: number) => {
      // Use the actual viewport height captured by onLayout. If we
      // haven't seen an onLayout yet, fall back to a conservative
      // guess so short texts still auto-enable Accept.
      const viewport =
        scrollViewportHeightRef.current > 0
          ? scrollViewportHeightRef.current
          : 200;
      if (contentHeight <= viewport + 1) {
        setScrolledToEnd(true);
      }
    },
    [],
  );

  const submit = useCallback(async () => {
    setSubmitting(true);
    setErrorMessage(null);
    try {
      const synced = await acceptTerms();
      if (!synced) {
        // Queued locally — show a gentle notice via error slot so user sees it.
        setErrorMessage(t('terms.acceptQueued'));
      }
      // Modal auto-dismisses because AuthContext clears pendingTerms.
    } catch {
      const nextFailureCount = failureCount + 1;
      setFailureCount(nextFailureCount);
      setErrorMessage(t('terms.acceptFailed'));
    } finally {
      setSubmitting(false);
    }
  }, [acceptTerms, failureCount, t]);

  const reject = useCallback(async () => {
    setSubmitting(true);
    try {
      await rejectTerms();
    } finally {
      setSubmitting(false);
    }
  }, [rejectTerms]);

  const acceptButtonEnabled = scrolledToEnd && !submitting;

  const body = pendingTerms?.text ?? '';

  const acceptLabel = useMemo(() => {
    if (submitting) return null;
    return failureCount >= 2 ? t('terms.continueAnyway') : t('terms.accept');
  }, [failureCount, submitting, t]);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      // Swallow the hardware back button — modal is blocking.
      onRequestClose={() => {}}
      statusBarTranslucent
    >
      <View
        style={[
          styles.backdrop,
          { backgroundColor: theme.colors.overlay },
        ]}
      >
        <View
          style={[
            styles.sheet,
            {
              backgroundColor: theme.colors.surface,
              borderRadius: theme.radius.xl,
            },
          ]}
        >
          <Text style={[styles.title, { color: theme.colors.text }]}>
            {t('terms.title')}
          </Text>
          <Text style={[styles.intro, { color: theme.colors.textMuted }]}>
            {t('terms.intro')}
          </Text>

          <ScrollView
            style={[
              styles.scrollBox,
              {
                backgroundColor: theme.colors.surfaceMuted,
                borderRadius: theme.radius.md,
                borderColor: theme.colors.border,
              },
            ]}
            contentContainerStyle={styles.scrollContent}
            onScroll={handleScroll}
            // Fallback checks: on some devices the last onScroll event
            // is coalesced away, but these two always fire when the
            // user actually stops scrolling near the bottom.
            onScrollEndDrag={handleScrollEnd}
            onMomentumScrollEnd={handleScrollEnd}
            onContentSizeChange={handleContentSizeChange}
            onLayout={e => {
              scrollViewportHeightRef.current =
                e.nativeEvent.layout.height;
            }}
            // 16ms ≈ one frame at 60fps — real-time enough that the
            // Accept button unlocks the moment the user reaches the
            // bottom instead of a beat later.
            scrollEventThrottle={16}
            showsVerticalScrollIndicator
          >
            <Text style={[styles.bodyText, { color: theme.colors.text }]}>
              {body}
            </Text>
          </ScrollView>

          {!scrolledToEnd ? (
            <Text
              style={[styles.hint, { color: theme.colors.textMuted }]}
            >
              {t('terms.scrollHint')}
            </Text>
          ) : null}

          {errorMessage ? (
            <View
              style={[
                styles.errorBanner,
                {
                  backgroundColor: `${theme.colors.danger}14`,
                  borderRadius: theme.radius.md,
                  borderLeftWidth: 3,
                  borderLeftColor: theme.colors.danger,
                },
              ]}
            >
              <Text style={[styles.errorText, { color: theme.colors.danger }]}>
                {errorMessage}
              </Text>
            </View>
          ) : null}

          <View style={styles.buttonRow}>
            <Pressable
              onPress={reject}
              disabled={submitting}
              accessibilityRole="button"
              accessibilityLabel={t('terms.reject')}
              style={({ pressed }) => [
                styles.buttonBase,
                styles.rejectButton,
                {
                  borderColor: theme.colors.primary,
                  borderRadius: theme.radius.md,
                  opacity: submitting ? 0.6 : pressed ? 0.85 : 1,
                },
              ]}
            >
              <Text
                style={[styles.rejectText, { color: theme.colors.primary }]}
              >
                {t('terms.reject')}
              </Text>
            </Pressable>

            <Pressable
              onPress={submit}
              disabled={!acceptButtonEnabled}
              accessibilityRole="button"
              accessibilityLabel={t('terms.accept')}
              style={({ pressed }) => [
                styles.buttonBase,
                styles.acceptButton,
                {
                  backgroundColor: theme.colors.primary,
                  borderRadius: theme.radius.md,
                  opacity: !acceptButtonEnabled ? 0.5 : pressed ? 0.9 : 1,
                },
              ]}
            >
              {submitting ? (
                <ActivityIndicator color={theme.colors.textOnBrand} />
              ) : (
                <Text
                  style={[
                    styles.acceptText,
                    { color: theme.colors.textOnBrand },
                  ]}
                >
                  {acceptLabel}
                </Text>
              )}
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  sheet: {
    padding: 20,
    maxHeight: '92%',
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    marginBottom: 6,
  },
  intro: {
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 12,
  },
  scrollBox: {
    borderWidth: 1,
    flexGrow: 0,
    flexShrink: 1,
    maxHeight: '58%',
    marginBottom: 10,
  },
  scrollContent: {
    padding: 14,
  },
  bodyText: {
    fontSize: 14,
    lineHeight: 20,
  },
  hint: {
    fontSize: 12,
    marginBottom: 10,
    textAlign: 'center',
  },
  errorBanner: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 12,
  },
  errorText: {
    fontSize: 13,
    fontWeight: '500',
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  buttonBase: {
    flex: 1,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
  },
  rejectButton: {
    borderWidth: 1.5,
  },
  rejectText: {
    fontSize: 15,
    fontWeight: '700',
  },
  acceptButton: {},
  acceptText: {
    fontSize: 15,
    fontWeight: '700',
  },
});
