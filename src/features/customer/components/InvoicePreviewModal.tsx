import React, { useMemo } from 'react';
import {
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// Same asset used on the mobile login screen — shows the full
// "Ghore Seba / Care with Heart" brand mark, so keeping visual parity
// between the login screen and the invoice preview header.
const brandLogo = require('../../../../assets/brand/tm_logo-transparent.png');

import type { CustomerServiceRequest } from '@features/customer/api';
import type { User } from '@api';

import { invoiceNumber } from '@features/customer/lib/invoice';

/**
 * In-app invoice preview.
 *
 * A native React Native render of the invoice — no WebView needed, so
 * it works with zero extra dependencies. The layout mirrors the
 * generated PDF (branded header, party cards, schedule, charges) so
 * the customer sees the same document they would download.
 */

// ---------------------------------------------------------------------------
// Formatting helpers (kept local to avoid coupling the modal to the
// HTML-oriented formatters used by the PDF builder)
// ---------------------------------------------------------------------------

const formatDate = (ymd?: string | null): string => {
  if (!ymd) return '—';
  const [y, m, d] = ymd.slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return ymd;
  const dt = new Date(y, m - 1, d);
  if (Number.isNaN(dt.getTime())) return ymd;
  return dt.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

const formatTime = (t?: string | null): string => {
  if (!t) return '—';
  const [hStr, mStr = '00'] = t.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return t;
  const period = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  const mm = String(m).padStart(2, '0');
  return `${hour12}:${mm} ${period}`;
};

const formatDateTime = (iso?: string | null): string => {
  if (!iso) return '—';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
};

const formatCurrency = (price?: string | number | null): string => {
  if (price === null || price === undefined || price === '') return '৳ 0.00';
  const n = typeof price === 'number' ? price : Number(price);
  if (!Number.isFinite(n)) return `৳ ${String(price)}`;
  return `৳ ${n.toLocaleString('en-BD', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
};

const statusMeta = (status: string): { label: string } => {
  switch (status) {
    case 'active':
      return { label: 'Active' };
    case 'assigned':
      return { label: 'Assigned' };
    case 'completed':
      return { label: 'Completed' };
    case 'cancelled':
      return { label: 'Cancelled' };
    case 'inactive':
      return { label: 'Inactive' };
    case 'pending':
    default:
      return { label: 'Pending' };
  }
};

/** Status pill colours on the invoice — mirrors the StatusPill mapping. */
const statusColors = (status: string): { bg: string; fg: string } => {
  switch (status) {
    case 'completed':
      return { bg: C.success, fg: '#FFFFFF' };
    case 'pending':
      return { bg: C.accentSoft, fg: C.ink };
    case 'assigned':
      return { bg: C.accent, fg: '#FFFFFF' };
    case 'active':
      return { bg: C.accentSoft, fg: '#E11D48' };
    default:
      return { bg: C.creamDeep, fg: C.inkMuted };
  }
};

// ---------------------------------------------------------------------------
// Building blocks
// ---------------------------------------------------------------------------

const SectionTitle: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => <Text style={styles.sectionTitle}>{children}</Text>;

const InfoRow: React.FC<{ label: string; value: string }> = ({
  label,
  value,
}) => (
  <View style={styles.infoRow}>
    <Text style={styles.infoLabel}>{label}</Text>
    <Text style={styles.infoValue}>{value}</Text>
  </View>
);

const PartyCard: React.FC<{
  label: string;
  name: string;
  lines: string[];
}> = ({ label, name, lines }) => (
  <View style={styles.party}>
    <Text style={styles.partyLabel}>{label}</Text>
    <Text style={styles.partyName}>{name || '—'}</Text>
    {lines
      .filter(l => l && l.trim().length > 0)
      .map((l, i) => (
        <Text key={i} style={styles.partyRow}>
          {l}
        </Text>
      ))}
  </View>
);

const ScheduleBox: React.FC<{
  label: string;
  date: string;
  time: string;
}> = ({ label, date, time }) => (
  <View style={styles.scheduleBox}>
    <Text style={styles.scheduleLabel}>{label}</Text>
    <Text style={styles.scheduleDate}>{date}</Text>
    <Text style={styles.scheduleTime}>{time}</Text>
  </View>
);

// ---------------------------------------------------------------------------
// Modal
// ---------------------------------------------------------------------------

const DEFAULT_BRAND = {
  name: 'Ghore Seba',
  tagline: 'Care with Heart',
  supportEmail: 'info@ghoreseba.com',
  supportPhone: '+8801770-712992',
  website: 'www.ghoreseba.com',
  address: 'Dhaka, Bangladesh',
};

export interface InvoicePreviewModalProps {
  visible: boolean;
  onClose: () => void;
  onSave?: () => void;
  request: CustomerServiceRequest;
  customer: User | null;
  busy?: null | 'save' | 'share';
}

export const InvoicePreviewModal: React.FC<InvoicePreviewModalProps> = ({
  visible,
  onClose,
  onSave,
  request,
  customer,
  busy = null,
}) => {
  const brand = DEFAULT_BRAND;
  // Safe-area insets so the bottom CTA stays clear of the Android
  // navigation bar / iOS home indicator on modern phones.
  const insets = useSafeAreaInsets();

  const status = statusMeta(request.status);
  const invNo = invoiceNumber(request);
  const generatedAt = useMemo(
    () => formatDateTime(new Date().toISOString()),
    [visible], // eslint-disable-line react-hooks/exhaustive-deps
  );

  const pkg = request.service_package;
  const provider = request.assigned_user;
  const hospital = request.assigned_hospital;

  const priceNum = Number(pkg?.price ?? 0) || 0;
  const tax = 0;
  const total = priceNum + tax;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <View style={[styles.container, { backgroundColor: C.cream }]}>
        {/* Top bar */}
        <View style={[styles.topbar, { borderBottomColor: C.border }]}>
          <Text style={[styles.topbarTitle, { color: C.ink }]}>Invoice</Text>
          <Pressable
            accessibilityRole="button"
            onPress={onClose}
            hitSlop={12}
            style={({ pressed }) => [pressed && { opacity: 0.6 }]}
          >
            <Text style={[styles.close, { color: C.ink }]}>✕</Text>
          </Pressable>
        </View>

        <ScrollView
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator
        >
          <View style={styles.paper}>
            {/* Header */}
            <View style={styles.header}>
              <View style={{ flex: 1 }}>
                {/* Brand mark replaces the old text wordmark + tagline so
                    the invoice header looks identical to the login screen. */}
                <Image
                  source={brandLogo}
                  style={styles.brandLogo}
                  accessibilityLabel={brand.name}
                  resizeMode="contain"
                />
                <Text style={styles.brandMeta}>{brand.address}</Text>
                <Text style={styles.brandMeta}>
                  {brand.supportPhone} · {brand.supportEmail}
                </Text>
                <Text style={styles.brandMeta}>{brand.website}</Text>
              </View>
              <View style={styles.invoiceBlock}>
                <Text style={styles.docType}>SERVICE INVOICE</Text>
                <Text style={styles.docNumber}>{invNo}</Text>
                <Text style={styles.docDate}>Issued: {generatedAt}</Text>
                <View
                  style={[
                    styles.statusPill,
                    {
                      backgroundColor: statusColors(request.status).bg,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.statusText,
                      { color: statusColors(request.status).fg },
                    ]}
                  >
                    {status.label.toUpperCase()}
                  </Text>
                </View>
              </View>
            </View>

            {/* Parties */}
            <View style={styles.parties}>
              <PartyCard
                label="BILLED TO"
                name={customer?.name ?? '—'}
                lines={[
                  customer?.email ?? '',
                  customer?.phone ?? '',
                  customer?.address ?? '',
                ]}
              />
              <PartyCard
                label="SERVICE PROVIDER"
                name={provider?.name ?? 'To be assigned'}
                lines={[
                  // Provider phone + email stay off the invoice — the
                  // bill is a payment document, not a contact card.
                  // Registration type only.
                  (
                    provider?.employee?.primary_registration_type ??
                    provider?.type ??
                    ''
                  )
                    .replace(/[_-]/g, ' ')
                    .replace(/\b\w/g, c => c.toUpperCase()),
                ]}
              />
            </View>

            {hospital ? (
              <>
                <SectionTitle>HOSPITAL / CLINIC</SectionTitle>
                <InfoRow label="Name" value={hospital.name ?? '—'} />
                {hospital.contact_person_name ? (
                  <InfoRow
                    label="Contact Person"
                    value={hospital.contact_person_name}
                  />
                ) : null}
                {hospital.clinic_mobile ? (
                  <InfoRow
                    label="Clinic Mobile"
                    value={hospital.clinic_mobile}
                  />
                ) : null}
              </>
            ) : null}

            {/* Order details */}
            <SectionTitle>ORDER DETAILS</SectionTitle>
            <InfoRow label="Order ID" value={`#${request.id}`} />
            <InfoRow
              label="Booked On"
              value={formatDateTime(request.created_at)}
            />
            <InfoRow label="Package" value={pkg?.name ?? '—'} />
            <InfoRow label="Package Code" value={pkg?.package_number ?? '—'} />
            <InfoRow label="Current Status" value={status.label} />
            {request.started_at ? (
              <InfoRow
                label="Service Started At"
                value={formatDateTime(request.started_at)}
              />
            ) : null}
            {request.completed_at ? (
              <InfoRow
                label="Service Completed At"
                value={formatDateTime(request.completed_at)}
              />
            ) : null}

            {/* Schedule */}
            <SectionTitle>SCHEDULE</SectionTitle>
            <View style={styles.schedule}>
              <ScheduleBox
                label="SERVICE STARTS"
                date={formatDate(request.start_date)}
                time={formatTime(request.start_time)}
              />
              <ScheduleBox
                label="SERVICE ENDS"
                date={formatDate(request.end_date)}
                time={formatTime(request.end_time)}
              />
            </View>

            {/* Charges */}
            <SectionTitle>CHARGES</SectionTitle>
            <View style={styles.charges}>
              <View style={styles.chargesHeader}>
                <Text style={[styles.chargesHeaderText, { flex: 1 }]}>
                  DESCRIPTION
                </Text>
                <Text
                  style={[
                    styles.chargesHeaderText,
                    { width: 110, textAlign: 'right' },
                  ]}
                >
                  AMOUNT
                </Text>
              </View>
              <View style={styles.chargesRow}>
                <View style={{ flex: 1, paddingRight: 12 }}>
                  <Text style={styles.chargesItemName}>{pkg?.name ?? '—'}</Text>
                  {pkg?.details ? (
                    <Text style={styles.chargesItemDetail}>{pkg.details}</Text>
                  ) : null}
                </View>
                <Text style={styles.chargesAmount}>
                  {formatCurrency(pkg?.price)}
                </Text>
              </View>
              <View style={styles.chargesFooterRow}>
                <Text style={styles.chargesFooterLabel}>Subtotal</Text>
                <Text style={styles.chargesFooterValue}>
                  {formatCurrency(priceNum)}
                </Text>
              </View>
              <View style={styles.chargesFooterRow}>
                <Text style={styles.chargesFooterLabel}>Tax / VAT</Text>
                <Text style={styles.chargesFooterValue}>
                  {formatCurrency(tax)}
                </Text>
              </View>
              <View style={styles.chargesTotalRow}>
                <Text style={styles.chargesTotalLabel}>TOTAL DUE</Text>
                <Text style={styles.chargesTotalValue}>
                  {formatCurrency(total)}
                </Text>
              </View>
            </View>

            <View style={styles.footer}>
              <Text style={styles.footerThanks}>
                Thank you for choosing {brand.name}.
              </Text>
            </View>
          </View>
        </ScrollView>

        {/* Actions */}
        {onSave ? (
          <View
            style={[
              styles.actionBar,
              {
                backgroundColor: C.paper,
                borderTopColor: C.border,
                // Push the primary CTA above the Android 3-button /
                // gesture nav bar (and iOS home indicator). Without
                // this, on phones with tall system nav overlays the
                // "Download invoice" button was getting clipped.
                paddingBottom: Math.max(insets.bottom, 20),
              },
            ]}
          >
            <Pressable
              accessibilityRole="button"
              onPress={onSave}
              disabled={busy !== null}
              style={({ pressed }) => [
                styles.actionPrimary,
                { backgroundColor: C.accent },
                pressed && { backgroundColor: C.accentStrong },
                busy !== null && { opacity: 0.6 },
              ]}
            >
              <Text style={styles.actionPrimaryText}>
                {busy === 'save' ? 'Downloading…' : 'Download invoice'}
              </Text>
            </Pressable>
          </View>
        ) : null}
      </View>
    </Modal>
  );
};

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------

/**
 * Invoice palette — aligned with the app's brand tokens from
 * `src/shared/theme/tokens.ts` (Ghore Seba warm cream + deep-wine
 * palette sampled from ghoreseba.com). Kept as constants here so the
 * generated PDF and the on-screen preview stay identical regardless
 * of the runtime theme (light/dark).
 */
const C = {
  ink: '#50001A', // brand text — deep wine (theme.text)
  inkMuted: '#7A2A3E', // secondary copy (theme.textMuted)
  inkFaint: '#B48A9A', // tertiary / labels (theme.placeholder)
  accent: '#EB1C66', // primary CTA pink (theme.primary)
  accentStrong: '#A5033C', // press / stronger accent
  accentSoft: '#FAD4E5', // pill / soft chip
  success: '#059669', // status green (theme.success)
  paper: '#FFFFFF', // card surface (theme.surface)
  cream: '#FFF8F1', // page bg (theme.background)
  creamDeep: '#FBEFE4', // muted section fill (theme.surfaceMuted)
  border: '#F0DFCE', // warm cream border (theme.border)
  borderStrong: '#E4CDB6',
};

const styles = StyleSheet.create({
  container: { flex: 1 },

  topbar: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  topbarTitle: { fontSize: 18, fontWeight: '700', letterSpacing: 0.2 },
  close: { fontSize: 22, fontWeight: '400' },

  scroll: { padding: 20, paddingBottom: 40 },
  paper: {
    backgroundColor: C.paper,
    borderRadius: 16,
    padding: 24,
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 1,
  },

  // ---------- header ----------
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingBottom: 20,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
    gap: 16,
  },
  // Full "Ghore Seba / Care with Heart" brand mark (matches login screen).
  brandLogo: { width: 88, height: 88, marginBottom: 4 },
  brandMeta: { marginTop: 8, fontSize: 11, color: C.inkMuted, lineHeight: 16 },

  invoiceBlock: { alignItems: 'flex-end', maxWidth: 160 },
  docType: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 2,
    color: C.inkMuted,
  },
  docNumber: {
    marginTop: 6,
    fontSize: 14,
    fontWeight: '700',
    color: C.ink,
  },
  docDate: { marginTop: 4, fontSize: 11, color: C.inkMuted },
  statusPill: {
    alignSelf: 'flex-start',
    marginTop: 10,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  statusText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1,
  },

  // ---------- parties ----------
  parties: { flexDirection: 'row', gap: 12, marginTop: 24 },
  party: {
    flex: 1,
    padding: 14,
    backgroundColor: C.creamDeep,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 10,
  },
  partyLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.4,
    color: C.accent, // small pink accent — matches primary CTA
    marginBottom: 8,
  },
  partyName: {
    fontSize: 14,
    fontWeight: '700',
    color: C.ink,
    marginBottom: 4,
  },
  partyRow: { fontSize: 12, color: C.inkMuted, lineHeight: 17 },

  // ---------- section titles ----------
  sectionTitle: {
    marginTop: 28,
    marginBottom: 10,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.4,
    color: C.inkMuted,
  },

  // ---------- info rows ----------
  infoRow: {
    flexDirection: 'row',
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: C.border,
  },
  infoLabel: { flex: 1, fontSize: 13, color: C.inkMuted },
  infoValue: { flex: 1.3, fontSize: 13, color: C.ink, fontWeight: '500' },

  // ---------- schedule ----------
  schedule: { flexDirection: 'row', gap: 12, marginTop: 4 },
  scheduleBox: {
    flex: 1,
    padding: 14,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 10,
  },
  scheduleLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.4,
    color: C.accent,
    marginBottom: 6,
  },
  scheduleDate: { fontSize: 15, fontWeight: '700', color: C.ink },
  scheduleTime: { marginTop: 4, fontSize: 13, color: C.inkMuted },

  // ---------- charges ----------
  charges: { marginTop: 4 },
  chargesHeader: {
    flexDirection: 'row',
    paddingHorizontal: 4,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },
  chargesHeaderText: {
    color: C.inkMuted,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.2,
  },
  chargesRow: {
    flexDirection: 'row',
    paddingHorizontal: 4,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
    alignItems: 'flex-start',
  },
  chargesItemName: { fontSize: 14, fontWeight: '600', color: C.ink },
  chargesItemDetail: {
    marginTop: 4,
    fontSize: 12,
    color: C.inkMuted,
    lineHeight: 17,
  },
  chargesAmount: {
    width: 100,
    textAlign: 'right',
    fontSize: 14,
    fontWeight: '600',
    color: C.ink,
  },
  chargesFooterRow: {
    flexDirection: 'row',
    paddingHorizontal: 4,
    paddingVertical: 8,
  },
  chargesFooterLabel: {
    flex: 1,
    textAlign: 'right',
    fontSize: 13,
    color: C.inkMuted,
  },
  chargesFooterValue: {
    width: 100,
    textAlign: 'right',
    fontSize: 13,
    fontWeight: '600',
    color: C.ink,
  },
  chargesTotalRow: {
    flexDirection: 'row',
    marginTop: 8,
    paddingHorizontal: 12,
    paddingVertical: 14,
    backgroundColor: C.creamDeep,
    borderRadius: 10,
  },
  chargesTotalLabel: {
    flex: 1,
    textAlign: 'right',
    fontSize: 13,
    fontWeight: '700',
    color: C.inkMuted,
    letterSpacing: 1,
  },
  chargesTotalValue: {
    width: 100,
    textAlign: 'right',
    fontSize: 17,
    fontWeight: '800',
    color: C.accent,
  },

  // ---------- footer ----------
  footer: {
    marginTop: 32,
    paddingTop: 20,
    borderTopWidth: 1,
    borderTopColor: C.border,
    alignItems: 'center',
  },
  footerThanks: {
    fontSize: 13,
    fontWeight: '700',
    color: C.ink,
    marginBottom: 6,
    textAlign: 'center',
  },
  footerBody: {
    fontSize: 11,
    color: C.inkMuted,
    lineHeight: 16,
    textAlign: 'center',
  },

  // ---------- bottom action bar ----------
  // `paddingBottom` is applied dynamically at the call site using
  // safe-area insets so the CTA sits above the system nav bar on both
  // Android 3-button / gesture nav phones and iOS notch devices.
  actionBar: {
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  actionPrimary: {
    flex: 1,
    height: 50,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionPrimaryText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 15,
    letterSpacing: 0.2,
  },
});
