import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';

const brandLogo = require('../../../assets/brand/tm_logo-transparent.png');

const BRAND_MAGENTA = '#D81B60';

export interface DigitalIdCardProps {
  name: string;
  roleTitle: string;
  employeeId: string;
  bloodGroup?: string | null;
  /** Date the provider joined (ISO `YYYY-MM-DD` or display text). */
  joiningDate?: string | null;
  photoUri?: string | null;
  hideBloodGroup?: boolean;
}

const MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

/** `2026-01-15` → `15 Jan 2026`; any other text is shown as-is. */
const formatJoiningDate = (value?: string | null): string => {
  const raw = (value ?? '').trim();
  if (!raw) return '—';
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(raw);
  if (!match) return raw;
  const [, year, month, day] = match;
  const monthIndex = Number(month) - 1;
  if (monthIndex < 0 || monthIndex > 11) return raw;
  return `${Number(day)} ${MONTHS[monthIndex]} ${year}`;
};

const initialsOf = (name: string): string => {
  const parts = name.trim().split(/\s+/).slice(0, 2);
  return parts.map(p => p[0]?.toUpperCase() ?? '').join('') || '?';
};

/**
 * Official Ghore Seba Digital ID Card (Front & Back).
 * Faithfully matches the approved Ghore Seba printed/digital ID card layout
 * with `Service Provider` (or `Service Partner`) role, no QR code.
 */
export const DigitalIdCard: React.FC<DigitalIdCardProps> = ({
  name,
  roleTitle,
  employeeId,
  bloodGroup,
  joiningDate,
  photoUri,
  hideBloodGroup = false,
}) => {
  const displayName = name.trim() || 'Service Provider';
  const displayId = employeeId.trim() || '—';
  const displayBlood = bloodGroup?.trim() || '—';
  const displayJoining = formatJoiningDate(joiningDate);

  return (
    <View style={styles.wrapper}>
      {/* ===================== FRONT SIDE ===================== */}
      <View style={styles.card}>
        <View style={styles.frontBody}>
          <Image
            source={brandLogo}
            style={styles.frontLogo}
            resizeMode="contain"
            accessibilityLabel="Ghore Seba"
          />

          <View style={styles.photoFrame}>
            {photoUri ? (
              <Image
                source={{ uri: photoUri }}
                style={styles.photoImage}
                resizeMode="cover"
                accessibilityLabel={`${displayName} photo`}
              />
            ) : (
              <View style={styles.photoFallback}>
                <Text style={styles.photoInitials}>
                  {initialsOf(displayName)}
                </Text>
              </View>
            )}
          </View>

          <Text style={styles.cardName} numberOfLines={2}>
            {displayName}
          </Text>
          <View style={styles.nameUnderline} />

          <Text style={styles.cardRole}>{roleTitle}</Text>

          <View style={styles.metaBlock}>
            <Text style={styles.metaLine}>ID No. {displayId}</Text>
            {!hideBloodGroup ? (
              <Text style={styles.metaLine}>Blood group: {displayBlood}</Text>
            ) : null}
            <Text style={styles.metaLine}>Joining: {displayJoining}</Text>
          </View>
        </View>

        <View style={styles.frontFooterBar}>
          <Text style={styles.frontFooterText}>
            Ghore Seba Digital Service Limited
          </Text>
        </View>
      </View>

      {/* ===================== BACK SIDE ===================== */}
      <View style={styles.card}>
        <View style={styles.backHeader}>
          <Text style={styles.propertyText}>
            This card is the property of Ghore Seba
          </Text>
        </View>

        <View style={styles.pinkDivider} />

        <View style={styles.backLogoArea}>
          <Image
            source={brandLogo}
            style={styles.backLogo}
            resizeMode="contain"
            accessibilityLabel="Ghore Seba"
          />
        </View>

        <View style={styles.contactBlock}>
          <Text style={styles.contactTitle}>Contact:</Text>
          <Text style={styles.contactLine}>
            Engineer Prince Khan House, Raipur
          </Text>
          <Text style={styles.contactLine}>Chandrapur-8002</Text>
          <Text style={styles.contactLine}>
            Palong, Shariatpur, Dhaka, Bangladesh.
          </Text>
          <Text style={styles.contactLine}>Email: info@ghoreseba.com</Text>
          <Text style={styles.contactLine}>Phone: 01770712992</Text>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    alignItems: 'center',
    gap: 20,
    width: '100%',
  },
  card: {
    width: 306,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#111827',
    overflow: 'hidden',
    elevation: 3,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
  },
  frontBody: {
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 22,
    alignItems: 'center',
  },
  frontLogo: {
    width: 120,
    height: 82,
    marginBottom: 14,
  },
  photoFrame: {
    width: 96,
    height: 108,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    overflow: 'hidden',
    backgroundColor: '#F8FAFC',
    marginBottom: 12,
  },
  photoImage: {
    width: '100%',
    height: '100%',
  },
  photoFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FDF2F8',
  },
  photoInitials: {
    fontSize: 30,
    fontWeight: '700',
    color: BRAND_MAGENTA,
  },
  cardName: {
    fontSize: 21,
    fontWeight: '800',
    color: '#111827',
    textAlign: 'center',
  },
  nameUnderline: {
    width: '84%',
    height: 1.5,
    backgroundColor: '#111827',
    marginTop: 4,
    marginBottom: 16,
  },
  cardRole: {
    fontSize: 19,
    fontWeight: '500',
    color: '#111827',
    marginBottom: 6,
    textAlign: 'center',
  },
  metaBlock: {
    alignItems: 'center',
    gap: 3,
  },
  metaLine: {
    fontSize: 16,
    fontWeight: '400',
    color: '#111827',
    textAlign: 'center',
    lineHeight: 23,
  },
  frontFooterBar: {
    backgroundColor: BRAND_MAGENTA,
    paddingVertical: 13,
    paddingHorizontal: 14,
    alignItems: 'center',
  },
  frontFooterText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '500',
    letterSpacing: 0.1,
  },
  backHeader: {
    paddingHorizontal: 16,
    paddingTop: 26,
    paddingBottom: 20,
    alignItems: 'center',
  },
  propertyText: {
    fontSize: 13.5,
    lineHeight: 20,
    color: '#111827',
    textAlign: 'center',
  },
  pinkDivider: {
    height: 4,
    backgroundColor: BRAND_MAGENTA,
    width: '100%',
  },
  backLogoArea: {
    paddingVertical: 46,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backLogo: {
    width: 136,
    height: 96,
  },
  contactBlock: {
    paddingHorizontal: 26,
    paddingBottom: 28,
    paddingTop: 6,
  },
  contactTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#111827',
    textDecorationLine: 'underline',
    marginBottom: 4,
  },
  contactLine: {
    fontSize: 12.5,
    lineHeight: 18,
    color: '#111827',
  },
});
