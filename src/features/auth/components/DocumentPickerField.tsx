import React, { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { pick, types } from '@react-native-documents/picker';

import { useTheme } from '@shared/theme';
import { logger } from '@shared/lib';

import type { PickedFile } from '../screens/register/types';

/**
 * A single-file picker tile used on the Documents step of provider
 * registration. Accepts images (JPG/PNG) and PDFs, up to 5 MB.
 *
 * Design goals:
 *   - Empty state: dashed outline + "Pick a file" CTA
 *   - Filled state: filename + size + Replace/Remove actions
 *   - Errors surface inline via i18n strings
 *
 * The picker itself is provided by `@react-native-documents/picker` — the
 * modern replacement for the deprecated `react-native-document-picker`.
 * On iOS this opens the Files app; on Android it opens the Storage Access
 * Framework picker, both of which expose PDF + image handlers.
 */

interface Props {
  label: string;
  required?: boolean;
  value: PickedFile | undefined;
  onChange: (file: PickedFile | undefined) => void;
}

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = [
  'image/jpeg',
  'image/jpg',
  'image/png',
  'application/pdf',
];

function humanFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const DocumentPickerField: React.FC<Props> = ({
  label,
  required,
  value,
  onChange,
}) => {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const [localError, setLocalError] = useState<string | null>(null);

  const handlePick = async () => {
    setLocalError(null);
    try {
      const [file] = await pick({
        // Restrict to images + PDFs. `types.pdf` / `types.images` are
        // constants exposed by the picker package that map to the
        // correct UTIs / MIME types per platform.
        type: [types.pdf, types.images],
        allowMultiSelection: false,
      });

      if (!file) return;

      const mime = file.type ?? 'application/octet-stream';
      if (!ALLOWED_TYPES.includes(mime.toLowerCase())) {
        setLocalError(t('register.documents.unsupportedType'));
        return;
      }
      if (typeof file.size === 'number' && file.size > MAX_BYTES) {
        setLocalError(t('register.documents.fileTooLarge'));
        return;
      }

      onChange({
        uri: file.uri,
        name: file.name ?? 'document',
        type: mime,
        size: file.size ?? 0,
      });
    } catch (err: unknown) {
      // The picker throws a specific `OPERATION_CANCELED` error when the
      // user backs out — that's not really an error, so we swallow it.
      const code = (err as { code?: string })?.code;
      if (code === 'OPERATION_CANCELED') return;

      logger.warn('document_picker_failed', { code, message: String(err) });
      Alert.alert(t('register.documents.pickError'));
    }
  };

  const handleRemove = () => {
    setLocalError(null);
    onChange(undefined);
  };

  const hasFile = Boolean(value);

  return (
    <View style={styles.wrapper}>
      <View style={styles.labelRow}>
        <Text style={[styles.label, { color: theme.colors.textMuted }]}>
          {label}
        </Text>
        {required ? (
          <Text
            style={[styles.requiredBadge, { color: theme.colors.danger }]}
            accessibilityLabel={t('register.documents.required')}
          >
            *
          </Text>
        ) : null}
      </View>

      {hasFile ? (
        <View
          style={[
            styles.fileTile,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.primary,
              borderRadius: theme.radius.md,
            },
          ]}
        >
          <View style={styles.fileInfo}>
            <Text
              style={[styles.fileName, { color: theme.colors.text }]}
              numberOfLines={1}
              ellipsizeMode="middle"
            >
              {value!.name}
            </Text>
            <Text style={[styles.fileMeta, { color: theme.colors.textMuted }]}>
              {value!.type.replace('application/', '').toUpperCase()} ·{' '}
              {humanFileSize(value!.size)}
            </Text>
          </View>
          <View style={styles.fileActions}>
            <Pressable
              accessibilityRole="button"
              onPress={handlePick}
              hitSlop={8}
              style={styles.action}
            >
              <Text style={[styles.actionText, { color: theme.colors.primary }]}>
                {t('register.documents.replaceFile')}
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={handleRemove}
              hitSlop={8}
              style={styles.action}
            >
              <Text style={[styles.actionText, { color: theme.colors.danger }]}>
                {t('register.documents.remove')}
              </Text>
            </Pressable>
          </View>
        </View>
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${label} — ${t('register.documents.pickFile')}`}
          onPress={handlePick}
          style={({ pressed }) => [
            styles.emptyTile,
            {
              borderColor: theme.colors.border,
              backgroundColor: pressed
                ? theme.colors.surfaceMuted
                : 'transparent',
              borderRadius: theme.radius.md,
            },
          ]}
        >
          <Text style={[styles.plus, { color: theme.colors.primary }]}>+</Text>
          <Text
            style={[styles.emptyLabel, { color: theme.colors.primary }]}
            numberOfLines={1}
          >
            {t('register.documents.pickFile')}
          </Text>
        </Pressable>
      )}

      {localError ? (
        <Text style={[styles.error, { color: theme.colors.danger }]}>
          {localError}
        </Text>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: { marginBottom: 14 },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  label: {
    fontSize: 13,
    fontWeight: '500',
    letterSpacing: 0.2,
  },
  requiredBadge: {
    marginLeft: 4,
    fontSize: 14,
    fontWeight: '700',
  },
  emptyTile: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    paddingVertical: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  plus: {
    fontSize: 22,
    fontWeight: '700',
    marginBottom: 2,
  },
  emptyLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  fileTile: {
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  fileInfo: {
    flex: 1,
    marginRight: 12,
  },
  fileName: {
    fontSize: 14,
    fontWeight: '600',
  },
  fileMeta: {
    fontSize: 11,
    marginTop: 2,
  },
  fileActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  action: {
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  actionText: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  error: {
    fontSize: 12,
    marginTop: 6,
  },
});
