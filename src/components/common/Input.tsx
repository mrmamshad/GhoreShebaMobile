import React, { useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput as RNTextInput,
  TextInputProps,
  View,
} from 'react-native';

import { useTheme } from '@shared/theme';

interface Props extends TextInputProps {
  label: string;
  error?: string;
  hint?: string;
}

export const Input: React.FC<Props> = ({
  label,
  error,
  hint,
  secureTextEntry,
  style: inputStyleOverride,
  ...rest
}) => {
  const { theme } = useTheme();
  const [isFocused, setIsFocused] = useState(false);
  const [isRevealed, setIsRevealed] = useState(false);

  const borderColor = error
    ? theme.colors.danger
    : isFocused
    ? theme.colors.primary
    : theme.colors.border;

  return (
    <View style={styles.wrapper}>
      <Text style={[styles.label, { color: theme.colors.textMuted }]}>
        {label}
      </Text>
      <View
        style={[
          styles.inputWrap,
          {
            borderColor,
            backgroundColor: theme.colors.surface,
            borderRadius: theme.radius.md,
          },
        ]}
      >
        <RNTextInput
          // Spread caller props FIRST so our controlled handlers below
          // (which wrap the caller's own onFocus/onBlur) always win. If
          // this were placed after `{...rest}`, a caller passing
          // `onFocus` would overwrite our focus tracking and the
          // border-highlight state would break.
          {...rest}
          placeholderTextColor={theme.colors.placeholder}
          secureTextEntry={secureTextEntry && !isRevealed}
          // Theme ink color for the caret: on Android 12+ Material You
          // ignores the theme's colorAccent for the caret, leaving it
          // invisible when we removed the selection handles. Passing an
          // explicit JS `cursorColor` overrides that. Callers can still
          // pass their own per-field override via rest.
          cursorColor={rest.cursorColor ?? theme.colors.text}
          selectionColor={rest.selectionColor ?? theme.colors.text}
          onFocus={event => {
            setIsFocused(true);
            rest.onFocus?.(event);
          }}
          onBlur={event => {
            setIsFocused(false);
            rest.onBlur?.(event);
          }}
          // Merge base input styles with any caller-provided overrides so
          // callers can, e.g., grow the field for multiline notes without
          // losing the flex/padding defaults.
          style={[
            styles.input,
            { color: theme.colors.text },
            inputStyleOverride,
          ]}
        />
        {secureTextEntry ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={isRevealed ? 'Hide password' : 'Show password'}
            onPress={() => setIsRevealed(current => !current)}
            hitSlop={10}
            style={styles.toggle}
          >
            <Text style={[styles.toggleText, { color: theme.colors.primary }]}>
              {isRevealed ? 'Hide' : 'Show'}
            </Text>
          </Pressable>
        ) : null}
      </View>
      {error ? (
        <Text style={[styles.helper, { color: theme.colors.danger }]}>
          {error}
        </Text>
      ) : hint ? (
        <Text style={[styles.helper, { color: theme.colors.textMuted }]}>
          {hint}
        </Text>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: { marginBottom: 12 },
  label: {
    fontSize: 13,
    fontWeight: '500',
    marginBottom: 6,
    letterSpacing: 0.2,
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    paddingHorizontal: 12,
  },
  input: {
    flex: 1,
    paddingVertical: 12,
    fontSize: 15,
  },
  toggle: {
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  toggleText: { fontWeight: '600' },
  helper: { fontSize: 12, marginTop: 6 },
});
