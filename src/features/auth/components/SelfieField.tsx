import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Linking,
  Modal,
  PermissionsAndroid,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  launchCamera,
  launchImageLibrary,
  type ImagePickerResponse,
} from 'react-native-image-picker';
import { useTranslation } from 'react-i18next';

import { useTheme } from '@shared/theme';

import type { PickedFile } from '../screens/register/types';

/**
 * Provider-registration selfie field.
 *
 * A selfie is uploaded as an ordinary multipart image (`selfie` field)
 * so the admin panel can visually match the applicant to their NID /
 * trade licence during verification. We prefer the front camera + a
 * live capture but also allow picking from the gallery in case the
 * device camera is unavailable (emulator, permission denied, …).
 *
 * Kept as its own component rather than folded into `DocumentPickerField`
 * because the UX differs materially: selfies want a large circular
 * preview (so the user can confirm face, lighting, framing), the picker
 * is image-only, and the primary action is "Take photo" not "Choose
 * file".
 */

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];

interface Props {
  value?: PickedFile;
  onChange: (file: PickedFile | undefined) => void;
  required?: boolean;
  error?: string;
  /**
   * Existing photo already on the profile (edit mode). Shown in the
   * preview so the provider sees what is currently uploaded and the
   * placeholder reads "Tap to update selfie" instead of "Tap to add".
   */
  currentImageUri?: string | null;
}

const humanFileSize = (bytes: number): string => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

const validateAndNormalize = (
  response: ImagePickerResponse,
): { file?: PickedFile; error?: string } => {
  if (response.didCancel) return {};
  if (response.errorCode) {
    return {
      error:
        response.errorMessage ??
        'Could not access the camera. Please try again.',
    };
  }
  const asset = response.assets?.[0];
  if (!asset?.uri) return { error: 'No image was captured.' };

  const type = asset.type ?? 'image/jpeg';
  if (!ALLOWED_TYPES.includes(type.toLowerCase())) {
    return { error: 'Please choose a JPG, PNG, or WebP image.' };
  }
  const size = asset.fileSize ?? 0;
  if (size && size > MAX_BYTES) {
    return { error: `Image is too large (max ${MAX_BYTES / 1024 / 1024}MB).` };
  }
  return {
    file: {
      uri: asset.uri,
      // `react-native-image-picker` returns platform-specific temp
      // filenames — normalise to a deterministic name so backend logs
      // are readable.
      name: asset.fileName ?? `selfie-${Date.now()}.jpg`,
      type,
      size,
    },
  };
};

export const SelfieField: React.FC<Props> = ({
  value,
  onChange,
  required,
  error,
  currentImageUri,
}) => {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [chooserVisible, setChooserVisible] = useState(false);

  /**
   * Android 6+ requires a runtime CAMERA prompt on top of the
   * manifest declaration. Returns true if the user grants access.
   * iOS handles this transparently via NSCameraUsageDescription.
   */
  const ensureAndroidCameraPermission = async (): Promise<boolean> => {
    if (Platform.OS !== 'android') return true;
    const already = await PermissionsAndroid.check(
      PermissionsAndroid.PERMISSIONS.CAMERA,
    );
    if (already) return true;
    const result = await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.CAMERA,
      {
        title: t('register.selfie.permTitle', {
          defaultValue: 'Camera permission',
        }),
        message: t('register.selfie.permMessage', {
          defaultValue:
            'We need your camera to capture a live selfie for identity verification.',
        }),
        buttonPositive: t('common.allow', { defaultValue: 'Allow' }),
        buttonNegative: t('common.cancel', { defaultValue: 'Cancel' }),
      },
    );
    if (result === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN) {
      Alert.alert(
        t('register.selfie.permBlockedTitle', {
          defaultValue: 'Camera blocked',
        }),
        t('register.selfie.permBlockedMessage', {
          defaultValue:
            'Camera access is disabled. Open Settings to enable it, or pick an existing photo from your gallery.',
        }),
        [
          { text: t('common.cancel', { defaultValue: 'Cancel' }) },
          {
            text: t('common.openSettings', { defaultValue: 'Open Settings' }),
            onPress: () => Linking.openSettings(),
          },
        ],
      );
      return false;
    }
    return result === PermissionsAndroid.RESULTS.GRANTED;
  };

  const captureFromCamera = async () => {
    setBusy(true);
    setLocalError(null);
    try {
      const granted = await ensureAndroidCameraPermission();
      if (!granted) {
        setLocalError(
          t('register.selfie.permDenied', {
            defaultValue:
              'Camera permission denied. You can grant access or pick a photo from the gallery.',
          }),
        );
        return;
      }
      const res = await launchCamera({
        mediaType: 'photo',
        // Front camera gives the user immediate feedback that this is
        // a selfie capture, matching the admin verification flow.
        cameraType: 'front',
        // We only need the image in-app for upload; do not clutter the
        // user's photo roll with verification selfies.
        saveToPhotos: false,
        quality: 0.8,
        includeBase64: false,
        // Cap output dimensions — 1024×1024 is more than enough for
        // face-matching during verification and keeps uploads small.
        maxWidth: 1024,
        maxHeight: 1024,
      });

      // `camera_unavailable` fires on emulators / devices without a
      // camera. Silently fall back to the gallery so registration is
      // still possible instead of dead-ending the user.
      if (res.errorCode === 'camera_unavailable') {
        await pickFromGallery();
        return;
      }

      const { file, error: err } = validateAndNormalize(res);
      if (err) {
        setLocalError(err);
      } else if (file) {
        onChange(file);
      }
    } catch (e) {
      setLocalError((e as { message?: string })?.message ?? 'Camera error.');
    } finally {
      setBusy(false);
    }
  };

  const pickFromGallery = async () => {
    setBusy(true);
    setLocalError(null);
    try {
      const res = await launchImageLibrary({
        mediaType: 'photo',
        selectionLimit: 1,
        quality: 0.8,
        includeBase64: false,
        maxWidth: 1024,
        maxHeight: 1024,
      });
      const { file, error: err } = validateAndNormalize(res);
      if (err) {
        setLocalError(err);
      } else if (file) {
        onChange(file);
      }
    } catch (e) {
      setLocalError((e as { message?: string })?.message ?? 'Gallery error.');
    } finally {
      setBusy(false);
    }
  };

  /**
   * Primary entry point for the placeholder / retake buttons.
   *
   * Presents a small chooser so the user can (a) capture a fresh live
   * selfie — the preferred path for verification — or (b) fall back to
   * an existing gallery photo when the camera is unavailable
   * (emulator, hardware fault, permission permanently denied).
   */
  const pickSelfie = () => {
    if (busy) return;
    // Custom bottom-sheet chooser instead of the native Alert — the
    // native dialog can't theme its title/subtitle, and the brand wants
    // the deep wine-brown ink on both (see theme tokens `text`).
    setChooserVisible(true);
  };

  const runFromChooser = (action: () => Promise<void> | void) => {
    setChooserVisible(false);
    void action();
  };

  const clear = () => {
    if (busy) return;
    onChange(undefined);
  };

  const displayError = error ?? localError;

  return (
    <View style={styles.wrap}>
      <View style={styles.labelRow}>
        <Text style={[styles.label, { color: theme.colors.text }]}>
          {t('register.selfie.label', { defaultValue: 'Selfie photo' })}
          {required ? (
            <Text style={{ color: theme.colors.danger }}> *</Text>
          ) : null}
        </Text>
      </View>
      <Text style={[styles.helper, { color: theme.colors.textMuted }]}>
        {t('register.selfie.helper', {
          defaultValue:
            'A clear, well-lit photo of your face. Admins use this to verify your identity against your NID.',
        })}
      </Text>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('register.selfie.label', {
          defaultValue: 'Selfie photo',
        })}
        onPress={pickSelfie}
        disabled={busy}
        style={({ pressed }) => [
          styles.previewWrap,
          {
            borderColor: displayError
              ? theme.colors.danger
              : theme.colors.border,
            backgroundColor: theme.colors.surfaceMuted,
          },
          pressed && { opacity: 0.85 },
        ]}
      >
        {value?.uri ? (
          <Image source={{ uri: value.uri }} style={styles.preview} />
        ) : currentImageUri ? (
          <View style={styles.currentWrap}>
            <Image source={{ uri: currentImageUri }} style={styles.preview} />
            <View style={styles.updateOverlay}>
              <Text style={styles.updateOverlayText}>Tap to update selfie</Text>
            </View>
          </View>
        ) : (
          <View style={styles.placeholder}>
            {busy ? (
              <ActivityIndicator color={theme.colors.primary} />
            ) : (
              <>
                <Text
                  style={[styles.cameraIcon, { color: theme.colors.primary }]}
                >
                  📷
                </Text>
                <Text
                  style={[
                    styles.placeholderText,
                    { color: theme.colors.textMuted },
                  ]}
                >
                  {t('register.selfie.tapToAdd', {
                    defaultValue: 'Tap to add selfie',
                  })}
                </Text>
              </>
            )}
          </View>
        )}
      </Pressable>

      {value ? (
        <View style={styles.actionsRow}>
          <Text style={[styles.meta, { color: theme.colors.textMuted }]}>
            {value.size ? humanFileSize(value.size) : ''}
          </Text>
          <View style={styles.actionButtons}>
            <Pressable
              accessibilityRole="button"
              onPress={pickSelfie}
              disabled={busy}
              hitSlop={8}
            >
              <Text
                style={[styles.actionLink, { color: theme.colors.primary }]}
              >
                {t('register.selfie.retake', { defaultValue: 'Retake' })}
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={clear}
              disabled={busy}
              hitSlop={8}
              style={{ marginLeft: 16 }}
            >
              <Text style={[styles.actionLink, { color: theme.colors.danger }]}>
                {t('common.remove', { defaultValue: 'Remove' })}
              </Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      {displayError ? (
        <Text style={[styles.errorText, { color: theme.colors.danger }]}>
          {displayError}
        </Text>
      ) : null}

      {/* "Add selfie" chooser dialog. Centered, alert-like (native
          Alert.alert position), fade animation. Title + subtitle in the
          deep wine-brown ink (`theme.colors.text`); all three action
          buttons in the brand green (`theme.colors.success`). */}
      <Modal
        visible={chooserVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setChooserVisible(false)}
      >
        <View style={styles.modalRoot}>
          <Pressable
            style={[styles.backdrop, { backgroundColor: theme.colors.overlay }]}
            onPress={() => setChooserVisible(false)}
          />
          <View
            style={[
              styles.dialog,
              { backgroundColor: theme.colors.surfaceElevated },
            ]}
          >
            <Text
              style={[
                styles.chooserTitle,
                {
                  color: theme.colors.text,
                  fontSize: theme.typography.sizes?.lg ?? 18,
                  fontWeight: theme.typography.weights.bold,
                },
              ]}
            >
              {t('register.selfie.chooserTitle', {
                defaultValue: 'Add selfie',
              })}
            </Text>
            <Text style={[styles.chooserMessage, { color: theme.colors.text }]}>
              {t('register.selfie.chooserMessage', {
                defaultValue:
                  'Take a live selfie for the fastest verification, or pick an existing photo.',
              })}
            </Text>
            <View style={styles.chooserActions}>
              <Pressable
                accessibilityRole="button"
                onPress={() => runFromChooser(() => captureFromCamera())}
                style={({ pressed }) => [
                  styles.actionBtn,
                  { opacity: pressed ? 0.6 : 1 },
                ]}
              >
                <Text
                  style={[
                    styles.actionText,
                    { color: theme.colors.success, fontWeight: '700' },
                  ]}
                >
                  {t('register.selfie.takePhoto', {
                    defaultValue: 'Take photo',
                  })}
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => runFromChooser(() => pickFromGallery())}
                style={({ pressed }) => [
                  styles.actionBtn,
                  { opacity: pressed ? 0.6 : 1 },
                ]}
              >
                <Text
                  style={[
                    styles.actionText,
                    { color: theme.colors.success, fontWeight: '700' },
                  ]}
                >
                  {t('register.selfie.chooseFromGallery', {
                    defaultValue: 'Choose from gallery',
                  })}
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => setChooserVisible(false)}
                style={({ pressed }) => [
                  styles.actionBtn,
                  { opacity: pressed ? 0.6 : 1 },
                ]}
              >
                <Text
                  style={[
                    styles.actionText,
                    { color: theme.colors.danger, fontWeight: '600' },
                  ]}
                >
                  {t('common.cancel', { defaultValue: 'Cancel' })}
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
  wrap: { marginBottom: 16 },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  label: { fontSize: 14, fontWeight: '600' },
  helper: { fontSize: 12, lineHeight: 17, marginBottom: 10 },

  previewWrap: {
    width: 160,
    height: 160,
    borderRadius: 999,
    borderWidth: 2,
    borderStyle: 'dashed',
    alignSelf: 'center',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  preview: { width: '100%', height: '100%' },
  currentWrap: { width: '100%', height: '100%' },
  updateOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingVertical: 8,
    backgroundColor: 'rgba(31,18,51,0.62)',
    alignItems: 'center',
  },
  updateOverlayText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  placeholder: { alignItems: 'center', justifyContent: 'center', gap: 6 },
  cameraIcon: { fontSize: 32 },
  placeholderText: { fontSize: 12, fontWeight: '500' },

  actionsRow: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  actionButtons: { flexDirection: 'row', alignItems: 'center' },
  actionLink: { fontSize: 13, fontWeight: '600' },
  meta: { fontSize: 12 },

  errorText: { fontSize: 12, marginTop: 6, textAlign: 'center' },

  /* chooser dialog (centered, alert-like) */
  modalRoot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 0,
  },
  dialog: {
    width: '100%',
    maxWidth: 340,
    borderRadius: 16,
    paddingHorizontal: 20,
    paddingTop: 22,
    paddingBottom: 20,
    zIndex: 1,
  },
  chooserTitle: { marginBottom: 8, textAlign: 'center' },
  chooserMessage: {
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    marginBottom: 20,
  },
  chooserActions: { borderTopWidth: 1, borderTopColor: '#0001' },
  actionBtn: {
    paddingVertical: 14,
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#0001',
  },
  actionText: { fontSize: 15 },
});
