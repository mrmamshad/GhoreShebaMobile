import React, { useState } from 'react';
import {
  Image,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';

import { Card } from '@components/common/Card';
import { useTheme } from '@shared/theme';

const paymentQr = require('../../../assets/brand/payment-qr.png');

const MERCHANT_NAME = 'Ghore Seba Digital Service Ltd';
const MERCHANT_ACCOUNT = '01712257887';
const MERCHANT_BANK = 'Islami Bank · Bangla QR';

/**
 * Merchant payment QR for Ghore Seba.
 *
 * Shows a compact, tappable tile on the profile screen; tapping opens a
 * large, high-contrast copy that another phone can scan from a distance.
 * The QR image is cropped from the official Bangla QR artwork and carries
 * its own white quiet zone, so it must stay on a white background.
 */
export const PaymentQrCard: React.FC = () => {
  const { theme } = useTheme();
  const { width } = useWindowDimensions();
  const [open, setOpen] = useState(false);

  // Keep the enlarged QR comfortably inside small phones.
  const largeSize = Math.min(300, width - 104);

  return (
    <>
      <View>
        <Text
          style={[styles.sectionLabel, { color: theme.colors.textMuted }]}
        >
          PAYMENT
        </Text>
        <Card>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open payment QR code"
            onPress={() => setOpen(true)}
            style={({ pressed }) => [
              styles.row,
              { opacity: pressed ? 0.7 : 1 },
            ]}
          >
            <View
              style={[
                styles.qrTile,
                {
                  borderColor: theme.colors.border,
                  borderRadius: theme.radius.sm,
                },
              ]}
            >
              <Image
                source={paymentQr}
                style={styles.qrThumb}
                resizeMode="contain"
                accessibilityIgnoresInvertColors
              />
            </View>

            <View style={styles.copy}>
              <Text style={[styles.title, { color: theme.colors.text }]}>
                Scan &amp; Pay
              </Text>
              <Text
                style={[styles.subtitle, { color: theme.colors.textMuted }]}
                numberOfLines={2}
              >
                Pay {MERCHANT_NAME} with any bank app.
              </Text>
              <Text
                style={[styles.hint, { color: theme.colors.primary }]}
              >
                Tap to see big QR ›
              </Text>
            </View>
          </Pressable>
        </Card>
      </View>

      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}
      >
        <View style={styles.overlay}>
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
              Scan to pay
            </Text>
            <Text
              style={[styles.sheetSubtitle, { color: theme.colors.textMuted }]}
            >
              {MERCHANT_NAME}
            </Text>

            <View
              style={[
                styles.largeTile,
                {
                  borderColor: theme.colors.border,
                  borderRadius: theme.radius.md,
                },
              ]}
            >
              <Image
                source={paymentQr}
                style={{ width: largeSize, height: largeSize }}
                resizeMode="contain"
                accessibilityIgnoresInvertColors
              />
            </View>

            <Text style={[styles.meta, { color: theme.colors.textMuted }]}>
              {MERCHANT_BANK}
            </Text>
            <Text style={[styles.meta, { color: theme.colors.textMuted }]}>
              A/C {MERCHANT_ACCOUNT}
            </Text>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close payment QR"
              onPress={() => setOpen(false)}
              style={({ pressed }) => [
                styles.closeBtn,
                {
                  borderColor: theme.colors.border,
                  opacity: pressed ? 0.7 : 1,
                },
              ]}
            >
              <Text style={[styles.closeText, { color: theme.colors.primary }]}>
                Close
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </>
  );
};

const styles = StyleSheet.create({
  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.8,
    marginBottom: 8,
    marginLeft: 4,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    gap: 14,
  },
  qrTile: {
    width: 96,
    height: 96,
    padding: 6,
    backgroundColor: '#FFFFFF',
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qrThumb: {
    width: '100%',
    height: '100%',
  },
  copy: {
    flex: 1,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 3,
  },
  subtitle: {
    fontSize: 12,
    lineHeight: 17,
    marginBottom: 8,
  },
  hint: {
    fontSize: 12,
    fontWeight: '700',
  },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  sheet: {
    width: '100%',
    maxWidth: 380,
    alignItems: 'center',
    paddingVertical: 24,
    paddingHorizontal: 20,
  },
  sheetTitle: {
    fontSize: 20,
    fontWeight: '800',
  },
  sheetSubtitle: {
    fontSize: 13,
    fontWeight: '500',
    marginTop: 2,
    marginBottom: 16,
    textAlign: 'center',
  },
  largeTile: {
    padding: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: StyleSheet.hairlineWidth,
    marginBottom: 14,
  },
  meta: {
    fontSize: 12,
    lineHeight: 18,
  },
  closeBtn: {
    marginTop: 18,
    paddingVertical: 10,
    paddingHorizontal: 28,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 999,
  },
  closeText: {
    fontSize: 14,
    fontWeight: '700',
  },
});
