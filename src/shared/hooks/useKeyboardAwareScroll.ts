import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Keyboard,
  Platform,
  ScrollView,
  UIManager,
  View,
  findNodeHandle,
} from 'react-native';

/**
 * A small hook that helps a screen keep a focused input above the
 * software keyboard when the manifest uses `windowSoftInputMode="adjustResize"`
 * (Android) or when iOS's `automaticallyAdjustKeyboardInsets` isn't enough.
 *
 * Usage:
 *
 * ```tsx
 * const { scrollRef, keyboardBottomPadding, scrollTargetIntoView, registerTarget } =
 *   useKeyboardAwareScroll();
 *
 * <ScrollView
 *   ref={scrollRef}
 *   contentContainerStyle={{ paddingBottom: keyboardBottomPadding + 48 }}
 * >
 *   <View ref={registerTarget('notes')} collapsable={false}>
 *     <Input onFocus={() => scrollTargetIntoView('notes')} />
 *   </View>
 * </ScrollView>
 * ```
 *
 * The hook:
 *   1. Listens for `keyboardDidShow` / `keyboardDidHide` and exposes
 *      `keyboardBottomPadding` so the caller can pad the ScrollView by the
 *      keyboard height on Android. Without that padding there's not enough
 *      scrollable space to lift a bottom-of-screen field above tall
 *      keyboards.
 *   2. Provides `scrollTargetIntoView(name)` which measures the registered
 *      view's Y position relative to the ScrollView's inner node using
 *      `UIManager.measureLayout` with proper native node handles (this is
 *      the pattern that works on both the old and new React Native
 *      architectures — passing a ref or a raw pointer to
 *      `View.measureLayout` throws a "must be called with a ref to a
 *      native component" warning on some devices).
 */
export interface UseKeyboardAwareScrollResult {
  /** Attach to your `ScrollView`. */
  scrollRef: React.RefObject<ScrollView | null>;
  /**
   * On Android, this equals the current keyboard height (0 when hidden).
   * On iOS it stays 0 because `automaticallyAdjustKeyboardInsets` handles
   * things natively — combining both causes a double shift.
   */
  keyboardBottomPadding: number;
  /**
   * Returns a ref callback you assign to a wrapper `<View>` around the
   * target input. The wrapper is required because `TextInput`s can't be
   * measured against a ScrollView's inner container reliably on Android.
   */
  registerTarget: (name: string) => (node: View | null) => void;
  /**
   * Call from `onFocus` (or after the keyboard opens). Measures the
   * registered target and scrolls it into view above the keyboard.
   */
  scrollTargetIntoView: (name: string, opts?: { offset?: number; delayMs?: number }) => void;
}

export function useKeyboardAwareScroll(): UseKeyboardAwareScrollResult {
  const scrollRef = useRef<ScrollView | null>(null);
  const targetsRef = useRef<Map<string, View>>(new Map());
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  useEffect(() => {
    // We use the `didShow` / `didHide` events on Android because the
    // `willShow` events aren't emitted there. On iOS the `will*` variants
    // fire earlier (before the animation), which gives smoother scrolling,
    // but we only need the height to pad the ScrollView on Android anyway.
    const showEvt = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvt = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const showSub = Keyboard.addListener(showEvt, e => {
      setKeyboardHeight(e.endCoordinates?.height ?? 0);
    });
    const hideSub = Keyboard.addListener(hideEvt, () => {
      setKeyboardHeight(0);
    });
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const registerTarget = useCallback(
    (name: string) => (node: View | null) => {
      if (node) {
        targetsRef.current.set(name, node);
      } else {
        targetsRef.current.delete(name);
      }
    },
    [],
  );

  const scrollTargetIntoView = useCallback(
    (name: string, opts?: { offset?: number; delayMs?: number }) => {
      const offset = opts?.offset ?? 24;
      const delayMs = opts?.delayMs ?? 250;
      // Wait for the keyboard to actually appear before measuring —
      // otherwise the layout hasn't been resized yet and we scroll to the
      // wrong Y coordinate.
      setTimeout(() => {
        const scroll = scrollRef.current;
        const target = targetsRef.current.get(name);
        if (!scroll || !target) return;
        const scrollNode = findNodeHandle(scroll);
        const targetNode = findNodeHandle(target);
        if (scrollNode == null || targetNode == null) return;
        // Use UIManager.measureLayout with node handles. Calling
        // `view.measureLayout(refOrNumber, ...)` is fragile: on the new
        // architecture it demands a live native ref and throws
        // "measureLayout must be called with a ref to a native component"
        // if it receives anything else. The UIManager API accepts numeric
        // node handles from `findNodeHandle`, which is stable on both
        // architectures.
        UIManager.measureLayout(
          targetNode,
          scrollNode,
          () => {
            // On measurement failure, fall back to scrollToEnd so the
            // field is at least closer to view.
            scrollRef.current?.scrollToEnd({ animated: true });
          },
          (_x: number, y: number) => {
            scrollRef.current?.scrollTo({
              y: Math.max(y - offset, 0),
              animated: true,
            });
          },
        );
      }, delayMs);
    },
    [],
  );

  const keyboardBottomPadding =
    Platform.OS === 'android' ? keyboardHeight : 0;

  return {
    scrollRef,
    keyboardBottomPadding,
    registerTarget,
    scrollTargetIntoView,
  };
}
