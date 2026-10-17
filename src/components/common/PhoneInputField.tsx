import React, { useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput as RNTextInput,
  View,
} from 'react-native';

import { useTheme } from '@shared/theme';

/**
 * Country dialing codes offered in the registration phone fields.
 * Bangladesh first (default) — the product's home market; the rest are
 * common expatriate destinations so a returning user can register from
 * abroad. The list stays small on purpose: anything not listed can be
 * typed manually by the user (the number input accepts any digits).
 */
export const COUNTRY_CODES: ReadonlyArray<{
  iso: string; // unique key — countries can share a dial code (+1)
  code: string; // dialing code incl. +
  country: string; // English name
  flag: string;
}> = [
  { iso: 'bd', code: '+880', country: 'Bangladesh', flag: '🇧🇩' },
  { iso: 'us', code: '+1', country: 'USA / Canada', flag: '🇺🇸' },
  { iso: 'gb', code: '+44', country: 'United Kingdom', flag: '🇬🇧' },
  { iso: 'in', code: '+91', country: 'India', flag: '🇮🇳' },
  { iso: 'ae', code: '+971', country: 'UAE', flag: '🇦🇪' },
  { iso: 'sa', code: '+966', country: 'Saudi Arabia', flag: '🇸🇦' },
  { iso: 'qa', code: '+974', country: 'Qatar', flag: '🇶🇦' },
  { iso: 'kw', code: '+965', country: 'Kuwait', flag: '🇰🇼' },
  { iso: 'my', code: '+60', country: 'Malaysia', flag: '🇲🇾' },
  { iso: 'sg', code: '+65', country: 'Singapore', flag: '🇸🇬' },
  { iso: 'jp', code: '+81', country: 'Japan', flag: '🇯🇵' },
  { iso: 'kr', code: '+82', country: 'South Korea', flag: '🇰🇷' },
  { iso: 'au', code: '+61', country: 'Australia', flag: '🇦🇺' },
  { iso: 'de', code: '+49', country: 'Germany', flag: '🇩🇪' },
  { iso: 'fr', code: '+33', country: 'France', flag: '🇫🇷' },
  { iso: 'it', code: '+39', country: 'Italy', flag: '🇮🇹' },
];

/**
 * Take a user-typed number and the selected country code and produce the
 * full E.164-ish value sent to the backend:
 *   - Bangladesh: `01XXXXXXXXX` (trunk 0) → `+8801XXXXXXXXX`
 *   - Other countries: `+<code><number>` verbatim.
 */
export const composePhoneNumber = (
  countryCode: string,
  localNumber: string,
): string => {
  const digits = localNumber.replace(/[\s\-]/g, '');
  if (!digits) return countryCode;
  if (countryCode === '+880') {
    // Strip a leading 0 trunk (01X → 1X) or the redundant +880/880 the
    // user may have typed into the number box.
    const withoutCountry = digits
      .replace(/^(\+?88)?0?(?=1[3-9])/, '')
      .replace(/^(\+?88)?(?=1[3-9])/, '');
    return `+880${withoutCountry}`;
  }
  return `${countryCode}${digits.replace(/^\+/, '')}`;
};

/**
 * Dropdown country-code picker + phone number input, rendered as one
 * field. `value` is the full composed number (e.g. `+8801812345678`);
 * the component splits it back into code + local part for display.
 */
interface Props {
  label: string;
  value: string;
  onChange: (fullNumber: string) => void;
  placeholder?: string;
  error?: string;
}

export const PhoneInputField: React.FC<Props> = ({
  label,
  value,
  onChange,
  placeholder,
  error,
}) => {
  const { theme } = useTheme();
  const [pickerOpen, setPickerOpen] = useState(false);

  // Split the stored full number back into dial code + local digits.
  // Longest dial code wins so `+1` (US) doesn't swallow `+144` etc. —
  // sort codes by length desc and take the first match.
  const selected =
    [...COUNTRY_CODES]
      .sort((a, b) => b.code.length - a.code.length)
      .find(c => value.startsWith(c.code)) ?? COUNTRY_CODES[0]!;
  const localPart = selected
    ? value.replace(selected.code, '').replace(/[^\d]/g, '')
    : value.replace(/[^\d]/g, '');

  const borderColor = error ? theme.colors.danger : theme.colors.border;

  return (
    <View style={styles.wrapper}>
      <Text style={[styles.label, { color: theme.colors.textMuted }]}>
        {label}
      </Text>
      <View
        style={[
          styles.row,
          {
            borderColor,
            backgroundColor: theme.colors.surface,
            borderRadius: theme.radius.md,
          },
        ]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Country code"
          onPress={() => setPickerOpen(true)}
          style={({ pressed }) => [
            styles.codeBtn,
            { opacity: pressed ? 0.7 : 1 },
          ]}
        >
          <Text style={styles.flag}>{selected.flag}</Text>
          <Text style={[styles.code, { color: theme.colors.text }]}>
            {selected.code}
          </Text>
          <Text style={[styles.chev, { color: theme.colors.textMuted }]}>
            ▾
          </Text>
        </Pressable>
        <View
          style={[styles.divider, { backgroundColor: theme.colors.border }]}
        />
        <RNTextInput
          style={[styles.input, { color: theme.colors.text }]}
          keyboardType="phone-pad"
          autoComplete="tel"
          textContentType="telephoneNumber"
          placeholder={placeholder ?? 'Phone number'}
          placeholderTextColor={theme.colors.placeholder}
          value={localPart}
          onChangeText={text => {
            // Re-compose the full number from the new local part.
            const digits = text.replace(/[^\d]/g, '');
            onChange(composePhoneNumber(selected.code, digits));
          }}
          maxLength={15}
        />
      </View>
      {error ? (
        <Text style={[styles.helper, { color: theme.colors.danger }]}>
          {error}
        </Text>
      ) : null}

      {/* Country picker */}
      <Modal
        visible={pickerOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setPickerOpen(false)}
      >
        <Pressable style={styles.overlay} onPress={() => setPickerOpen(false)}>
          <View
            style={[
              styles.sheet,
              {
                backgroundColor: theme.colors.surface,
                borderRadius: theme.radius.lg,
              },
            ]}
          >
            <Text style={[styles.sheetTitle, { color: theme.colors.text }]}>
              Select country code
            </Text>
            <ScrollView style={styles.sheetList} bounces={false}>
              {COUNTRY_CODES.map(entry => {
                const active = entry.code === selected.code;
                return (
                  <Pressable
                    key={`${entry.code}-${entry.country}`}
                    accessibilityRole="button"
                    onPress={() => {
                      // Switching country resets the number — a BD number
                      // is meaningless under +1, so clear rather than
                      // re-scoping stale digits onto the new code.
                      onChange(entry.code);
                      setPickerOpen(false);
                    }}
                    style={({ pressed }) => [
                      styles.countryRow,
                      {
                        backgroundColor: active
                          ? theme.colors.primarySoft
                          : 'transparent',
                        opacity: pressed ? 0.7 : 1,
                      },
                    ]}
                  >
                    <Text style={styles.flag}>{entry.flag}</Text>
                    <Text
                      style={[styles.countryName, { color: theme.colors.text }]}
                    >
                      {entry.country}
                    </Text>
                    <Text
                      style={[
                        styles.countryCode,
                        {
                          color: active
                            ? theme.colors.primary
                            : theme.colors.textMuted,
                          fontWeight: active ? '700' : '500',
                        },
                      ]}
                    >
                      {entry.code}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        </Pressable>
      </Modal>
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
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    paddingHorizontal: 12,
  },
  codeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingRight: 8,
  },
  flag: { fontSize: 16, marginRight: 6 },
  code: { fontSize: 15, fontWeight: '600' },
  chev: { fontSize: 12, marginLeft: 4 },
  divider: {
    width: 1,
    alignSelf: 'stretch',
    marginVertical: 10,
    marginHorizontal: 10,
  },
  input: {
    flex: 1,
    paddingVertical: 12,
    fontSize: 15,
  },
  helper: { fontSize: 12, marginTop: 6 },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    padding: 24,
  },
  sheet: {
    maxHeight: '70%',
    padding: 20,
  },
  sheetTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 12,
  },
  sheetList: { maxHeight: 380 },
  countryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderRadius: 8,
  },
  countryName: { flex: 1, fontSize: 14 },
  countryCode: { fontSize: 14 },
});
