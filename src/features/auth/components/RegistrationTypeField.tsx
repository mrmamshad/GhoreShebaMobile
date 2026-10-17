import React, { useMemo, useState } from 'react';
import {
  FlatList,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@shared/theme';

import {
  PROVIDER_REGISTRATION_TYPES,
  type ProviderRegistrationType,
  type RegistrationTypeOption,
} from '../lib/registrationTypes';

/**
 * Multi-select bottom-sheet picker for the provider's service
 * capabilities ("registration types"). A provider often offers more
 * than one service (e.g. Caregiver + Nursing), so this is intentionally
 * NOT a single-choice dropdown — every row is a toggleable checkbox
 * and the parent receives the full array on change.
 *
 * ## Interaction model
 *
 *   - Trigger renders a summary of what's selected:
 *       * 0 items → placeholder text (muted)
 *       * 1 item  → the single label
 *       * 2+      → "Nursing +2 more"
 *   - Tapping the trigger opens a modal bottom sheet with a
 *     checklist. Rows toggle on tap.
 *   - A "Done" button at the bottom of the sheet closes the modal.
 *     Because updates are already reflected live, the button is
 *     essentially a "yes I'm finished picking" affordance — the
 *     user's selections are never lost if they instead dismiss
 *     via backdrop tap.
 *
 * ## Why we roll our own
 *
 *   - The list is short and fully static — a `FlatList` handles it
 *     in one page with no perf concerns.
 *   - Native pickers on Android look OS-branded (teal / green) which
 *     we've already spent effort *removing* from the app.
 *   - We get free i18n / theming / RTL for the labels.
 */

interface Props {
  label: string;
  value: string[];
  onChange: (next: ProviderRegistrationType[]) => void;
  error?: string;
  placeholder?: string;
}

export const RegistrationTypeField: React.FC<Props> = ({
  label,
  value,
  onChange,
  error,
  placeholder,
}) => {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);

  const options = PROVIDER_REGISTRATION_TYPES;
  const selectedSet = useMemo(() => new Set(value), [value]);

  // Build the trigger summary. We deliberately show at most one label
  // in the button plus a "+N more" tail — anything longer would wrap
  // the row awkwardly on small devices. The bottom sheet is the source
  // of truth if the user needs to see the full list.
  const summary = useMemo(() => {
    if (value.length === 0) return placeholder ?? '';
    const first = options.find(opt => opt.value === value[0]);
    const firstLabel = first ? t(first.labelKey) : '';
    if (value.length === 1) return firstLabel;
    return t('providerRegisterTypesSummary.moreCount', {
      first: firstLabel,
      count: value.length - 1,
      defaultValue: `${firstLabel} +${value.length - 1} more`,
    });
  }, [value, options, t, placeholder]);

  const showPlaceholder = value.length === 0;
  const borderColor = error
    ? theme.colors.danger
    : open
    ? theme.colors.primary
    : theme.colors.border;

  const toggle = (v: string) => {
    // Immutable copy — the parent will see a different array reference
    // on every change so downstream `useMemo`/`useEffect` deps fire.
    const next = new Set(selectedSet);
    if (next.has(v)) next.delete(v);
    else next.add(v);
    // Preserve whitelist order so the review step / summary always
    // read the same way regardless of tap order.
    const ordered = options
      .map(opt => opt.value)
      .filter(v2 => next.has(v2)) as ProviderRegistrationType[];
    onChange(ordered);
  };

  const renderRow = ({ item }: { item: RegistrationTypeOption }) => {
    const active = selectedSet.has(item.value);
    return (
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: active }}
        onPress={() => toggle(item.value)}
        style={({ pressed }) => [
          styles.row,
          {
            backgroundColor: active
              ? theme.colors.primarySoft
              : pressed
              ? theme.colors.surfaceMuted
              : theme.colors.surface,
            borderBottomColor: theme.colors.border,
          },
        ]}
      >
        {/* Checkbox drawn manually so it always picks up the theme
            accent, no matter the OEM (native <Switch/CheckBox> tint
            behaviour is inconsistent across Android skins). */}
        <View
          style={[
            styles.checkbox,
            {
              borderColor: active ? theme.colors.primary : theme.colors.border,
              backgroundColor: active
                ? theme.colors.primary
                : 'transparent',
            },
          ]}
        >
          {active ? (
            <Text style={styles.checkboxTick}>✓</Text>
          ) : null}
        </View>
        <Text
          style={[
            styles.rowText,
            {
              color: active ? theme.colors.primary : theme.colors.text,
              fontWeight: active ? '700' : '500',
            },
          ]}
        >
          {t(item.labelKey)}
        </Text>
      </Pressable>
    );
  };

  return (
    <View style={styles.wrapper}>
      <Text style={[styles.label, { color: theme.colors.textMuted }]}>
        {label}
      </Text>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={() => setOpen(true)}
        style={({ pressed }) => [
          styles.trigger,
          {
            borderColor,
            borderRadius: theme.radius.md,
            backgroundColor: pressed
              ? theme.colors.surfaceMuted
              : theme.colors.surface,
          },
        ]}
      >
        <Text
          style={[
            styles.value,
            {
              color: showPlaceholder
                ? theme.colors.textMuted
                : theme.colors.text,
            },
          ]}
          numberOfLines={1}
        >
          {summary}
        </Text>
        <Text style={[styles.chevron, { color: theme.colors.textMuted }]}>
          ▾
        </Text>
      </Pressable>

      {error ? (
        <Text style={[styles.error, { color: theme.colors.danger }]}>
          {error}
        </Text>
      ) : null}

      <Modal
        visible={open}
        transparent
        animationType={Platform.OS === 'ios' ? 'slide' : 'fade'}
        onRequestClose={() => setOpen(false)}
      >
        {/*
          Sibling-not-nested layout so the backdrop `Pressable` never
          intercepts responder rights from the sheet's FlatList —
          otherwise finger scroll would break on Samsung / Xiaomi.
        */}
        <View style={styles.modalRoot}>
          <Pressable
            style={[styles.backdrop, { backgroundColor: theme.colors.overlay }]}
            onPress={() => setOpen(false)}
          />
          <View
            style={[
              styles.sheet,
              {
                backgroundColor: theme.colors.surfaceElevated,
                borderTopLeftRadius: theme.radius.lg,
                borderTopRightRadius: theme.radius.lg,
                paddingBottom: Math.max(insets.bottom, 16),
              },
            ]}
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
              {label}
            </Text>

            <Text
              style={[
                styles.subtitle,
                { color: theme.colors.textMuted },
              ]}
            >
              {t('providerRegisterTypesSummary.pickAny', {
                defaultValue: 'Pick one or more services you provide.',
              })}
            </Text>

            <FlatList
              data={options}
              keyExtractor={item => item.value}
              renderItem={renderRow}
              style={styles.list}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              // Multi-select needs `extraData` so `renderItem` re-runs
              // whenever the selected set changes — otherwise the
              // checkbox tick wouldn't visually update on tap.
              extraData={selectedSet}
            />

            <View style={styles.footer}>
              <Pressable
                accessibilityRole="button"
                onPress={() => setOpen(false)}
                style={({ pressed }) => [
                  styles.doneBtn,
                  {
                    backgroundColor: pressed
                      ? theme.colors.primaryStrong
                      : theme.colors.primary,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.doneText,
                    { color: theme.colors.textOnBrand },
                  ]}
                >
                  {t('providerRegisterTypesSummary.done', {
                    defaultValue: 'Done',
                  })}
                  {value.length > 0 ? ` (${value.length})` : ''}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: { marginBottom: 14 },
  label: {
    fontSize: 13,
    fontWeight: '500',
    marginBottom: 6,
    letterSpacing: 0.2,
  },
  trigger: {
    borderWidth: 1.5,
    paddingHorizontal: 14,
    paddingVertical: 12,
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  value: { fontSize: 15, fontWeight: '500', flex: 1 },
  chevron: { fontSize: 14, marginLeft: 8 },
  error: { fontSize: 12, marginTop: 6 },

  modalRoot: { flex: 1, justifyContent: 'flex-end' },
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 0,
  },
  sheet: {
    paddingHorizontal: 0,
    paddingTop: 8,
    zIndex: 1,
    maxHeight: '80%',
  },
  handle: {
    width: 44,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#0002',
    alignSelf: 'center',
    marginBottom: 12,
  },
  title: {
    marginBottom: 4,
    textAlign: 'center',
    paddingHorizontal: 16,
  },
  subtitle: {
    fontSize: 12,
    textAlign: 'center',
    marginBottom: 12,
    paddingHorizontal: 16,
  },
  list: { flexGrow: 0 },
  row: {
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
  },
  checkbox: {
    width: 22,
    height: 22,
    borderWidth: 1.5,
    borderRadius: 6,
    marginRight: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxTick: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '700',
    marginTop: -1,
  },
  rowText: { fontSize: 15, flex: 1 },
  footer: {
    paddingHorizontal: 16,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#0001',
  },
  doneBtn: {
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  doneText: { fontSize: 15, fontWeight: '700' },
});
