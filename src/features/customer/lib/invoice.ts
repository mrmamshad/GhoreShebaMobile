import { Linking, NativeModules, Platform } from 'react-native';

import { BRAND_LOGO_DATA_URI } from './brandLogoBase64';
import RNHTMLtoPDF from 'react-native-html-to-pdf';
import Share from 'react-native-share';

/**
 * Our tiny native bridge (see `android/.../DownloadsSaverModule.kt`) that
 * copies a file into the phone's public Downloads folder via MediaStore
 * on Android 10+ / a direct write on older Androids. Undefined on iOS —
 * we take a different path there.
 */
type DownloadsSaverNative = {
  saveToDownloads(
    sourcePath: string,
    displayName: string,
    mimeType: string,
  ): Promise<string>;
};
const DownloadsSaver: DownloadsSaverNative | undefined = (
  NativeModules as { DownloadsSaver?: DownloadsSaverNative }
).DownloadsSaver;

import type { CustomerServiceRequest } from '@features/customer/api';
import type { User } from '@api';

/**
 * Digital-invoice generator for a customer's service request.
 *
 * Zero-native-dependency strategy: we render the invoice as a
 * self-contained HTML document, then hand it to the platform via
 * React Native's built-in `Share` API and `Linking` module.
 *
 * The user can:
 *   • Share the invoice HTML/URL to Gmail, Drive, Files, WhatsApp, …
 *   • Open the invoice in the system browser, where the OS print
 *     dialog offers "Save as PDF" — producing a real PDF file without
 *     the app having to ship a native PDF renderer.
 *
 * This deliberately avoids `react-native-html-to-pdf` /
 * `react-native-share` (both of which need native linking and are
 * poorly maintained against RN 0.86 / React 19).
 */

// ---------------------------------------------------------------------------
// Formatting helpers
// ---------------------------------------------------------------------------

const escapeHtml = (value: string): string =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const safe = (value: unknown, fallback = '—'): string => {
  if (value === null || value === undefined) return fallback;
  const s = String(value).trim();
  return s.length === 0 ? fallback : escapeHtml(s);
};

const formatDate = (ymd?: string | null): string => {
  if (!ymd) return '—';
  const [y, m, d] = ymd.slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return escapeHtml(ymd);
  const dt = new Date(y, m - 1, d);
  if (Number.isNaN(dt.getTime())) return escapeHtml(ymd);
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
  if (!Number.isFinite(h) || !Number.isFinite(m)) return escapeHtml(t);
  const period = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  const mm = String(m).padStart(2, '0');
  return `${hour12}:${mm} ${period}`;
};

const formatDateTime = (iso?: string | null): string => {
  if (!iso) return '—';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return escapeHtml(iso);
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
  if (!Number.isFinite(n)) return `৳ ${escapeHtml(String(price))}`;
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

// ---------------------------------------------------------------------------
// HTML template
// ---------------------------------------------------------------------------

export interface InvoiceContext {
  request: CustomerServiceRequest;
  customer: User | null;
  /** ISO timestamp for the invoice generation moment. Defaults to `now`. */
  generatedAt?: string;
  /** Optional brand override. */
  brand?: {
    name?: string;
    tagline?: string;
    supportEmail?: string;
    supportPhone?: string;
    website?: string;
    address?: string;
  };
}

const DEFAULT_BRAND = {
  name: 'Ghore Seba',
  tagline: 'Care with Heart',
  supportEmail: 'info@ghoreseba.com',
  supportPhone: '+8801770-712992',
  website: 'www.ghoreseba.com',
  address: 'Dhaka, Bangladesh',
};

export const invoiceNumber = (req: CustomerServiceRequest): string => {
  const year = (req.created_at ?? new Date().toISOString()).slice(0, 4);
  const padded = String(req.id).padStart(6, '0');
  return `GS-INV-${year}-${padded}`;
};

export const buildInvoiceHtml = (ctx: InvoiceContext): string => {
  const brand = { ...DEFAULT_BRAND, ...(ctx.brand ?? {}) };
  const { request, customer } = ctx;
  const pkg = request.service_package;
  const provider = request.assigned_user;
  const hospital = request.assigned_hospital;
  const status = statusMeta(request.status);
  const invNo = invoiceNumber(request);
  const generatedAt = formatDateTime(
    ctx.generatedAt ?? new Date().toISOString(),
  );

  const price = pkg?.price ?? '0';
  const priceNum = Number(price) || 0;
  const tax = 0;
  const total = priceNum + tax;

  const rows = (pairs: Array<[string, string]>) =>
    pairs
      .map(
        ([k, v]) => `
          <tr>
            <td class="k">${escapeHtml(k)}</td>
            <td class="v">${v}</td>
          </tr>`,
      )
      .join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Invoice ${escapeHtml(invNo)}</title>
<style>
  * { box-sizing: border-box; }
  html, body {
    margin: 0;
    padding: 0;
    font-family: -apple-system, "Helvetica Neue", Arial, sans-serif;
    color: #1F1233;
    background: #FFFFFF;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  .page { width: 100%; max-width: 780px; margin: 0 auto; padding: 32px 28px; }

  .header {
    display: flex; justify-content: space-between; align-items: flex-start;
    padding-bottom: 22px; border-bottom: 3px solid #EB1C66;
    flex-wrap: wrap; gap: 16px;
  }
  /* The Ghore Seba brand mark replaces the old text wordmark + tagline
     so this invoice mirrors the mobile login screen exactly. */
  .brand-logo { width: 96px; height: 96px; display: block; object-fit: contain; }
  .brand-meta { margin-top: 10px; font-size: 11px; color: #6B5563; line-height: 1.6; }
  .invoice-block { text-align: right; }
  .doc-type { font-size: 11px; font-weight: 700; letter-spacing: 3px; color: #EB1C66; text-transform: uppercase; }
  .doc-number { margin-top: 6px; font-size: 18px; font-weight: 700; color: #1F1233; font-family: "Menlo", "Courier New", monospace; }
  .doc-date { margin-top: 6px; font-size: 11px; color: #6B5563; }
  .status-text {
    display: inline-block; margin-top: 10px;
    font-size: 11px; font-weight: 700;
    letter-spacing: 1px; text-transform: uppercase; color: #50001A;
  }

  .parties { display: flex; gap: 16px; margin-top: 24px; flex-wrap: wrap; }
  .party {
    flex: 1 1 260px; padding: 16px 18px; background: #FFF8F1;
    border: 1px solid #F0DFCE; border-radius: 10px;
  }
  .party .label { font-size: 10px; font-weight: 700; letter-spacing: 2px; text-transform: uppercase; color: #EB1C66; margin-bottom: 8px; }
  .party .name { font-size: 15px; font-weight: 700; color: #1F1233; margin-bottom: 4px; }
  .party .row { font-size: 12px; color: #4B3B55; line-height: 1.6; }

  .section-title {
    margin: 28px 0 10px; font-size: 11px; font-weight: 700;
    letter-spacing: 2px; text-transform: uppercase; color: #7A2A3E;
    border-bottom: 1px solid #F0DFCE; padding-bottom: 6px;
  }

  table.info { width: 100%; border-collapse: collapse; }
  table.info td { padding: 8px 0; vertical-align: top; font-size: 13px; }
  table.info td.k { width: 42%; color: #7A2A3E; font-weight: 600; }
  table.info td.v { color: #1F1233; }
  table.info tr + tr td { border-top: 1px solid #F5E6D3; }

  .schedule { display: flex; gap: 16px; margin-top: 12px; flex-wrap: wrap; }
  .schedule .box { flex: 1 1 260px; padding: 14px 16px; border: 1px solid #F0DFCE; border-radius: 10px; background: #FFFFFF; }
  .schedule .label { font-size: 10px; font-weight: 700; letter-spacing: 2px; color: #EB1C66; text-transform: uppercase; margin-bottom: 6px; }
  .schedule .date { font-size: 15px; font-weight: 700; color: #1F1233; }
  .schedule .time { margin-top: 4px; font-size: 14px; color: #4B3B55; }

  table.charges { width: 100%; border-collapse: collapse; margin-top: 12px; border: 1px solid #F0DFCE; border-radius: 10px; overflow: hidden; }
  table.charges thead th { background: #FBEFE4; color: #50001A; font-size: 11px; font-weight: 700; letter-spacing: 1.5px; text-transform: uppercase; padding: 10px 14px; text-align: left; }
  table.charges thead th.right { text-align: right; }
  table.charges tbody td { padding: 12px 14px; font-size: 13px; color: #1F1233; border-top: 1px solid #F0DFCE; vertical-align: top; }
  table.charges tbody td.right { text-align: right; font-weight: 600; }
  table.charges tfoot td { padding: 10px 14px; font-size: 13px; border-top: 1px solid #F0DFCE; }
  table.charges tfoot td.label { text-align: right; color: #7A2A3E; font-weight: 600; }
  table.charges tfoot td.value { text-align: right; color: #1F1233; font-weight: 700; width: 130px; }
  table.charges tfoot tr.total td { background: #50001A; color: #FFFFFF !important; font-size: 14px; font-weight: 800; letter-spacing: 0.4px; }

  .notes { margin-top: 16px; padding: 14px 16px; background: #FFF8F1; border: 1px dashed #F0DFCE; border-radius: 10px; font-size: 12px; color: #4B3B55; line-height: 1.6; }
  .footer { margin-top: 36px; padding-top: 18px; border-top: 1px solid #F0DFCE; display: flex; justify-content: space-between; align-items: flex-start; font-size: 11px; color: #7A2A3E; line-height: 1.6; flex-wrap: wrap; gap: 16px; }
  .footer .thanks strong { color: #EB1C66; display: block; font-size: 12px; letter-spacing: 1px; text-transform: uppercase; margin-bottom: 4px; }
  .footer .fineprint { text-align: right; max-width: 260px; }

  .print-cta { position: fixed; top: 12px; right: 12px; background: #EB1C66; color: #FFF; border: none; padding: 10px 16px; border-radius: 999px; font-weight: 700; letter-spacing: 0.4px; font-size: 12px; box-shadow: 0 6px 20px rgba(235,28,102,0.35); cursor: pointer; }
  @media print { .print-cta { display: none; } .page { padding: 20px 24px; } }
</style>
</head>
<body>
  <button class="print-cta" onclick="window.print()">Save as PDF / Print</button>

  <div class="page">
    <div class="header">
      <div>
        <img
          class="brand-logo"
          src="${BRAND_LOGO_DATA_URI}"
          alt="${escapeHtml(brand.name!)}"
        />
        <div class="brand-meta">
          ${escapeHtml(brand.address!)}<br />
          ${escapeHtml(brand.supportPhone!)} · ${escapeHtml(
    brand.supportEmail!,
  )}<br />
          ${escapeHtml(brand.website!)}
        </div>
      </div>
      <div class="invoice-block">
        <div class="doc-type">Service Invoice</div>
        <div class="doc-number">${escapeHtml(invNo)}</div>
        <div class="doc-date">Issued: ${generatedAt}</div>
        <span class="status-text">${escapeHtml(status.label)}</span>
      </div>
    </div>

    <div class="parties">
      <div class="party">
        <div class="label">Billed To</div>
        <div class="name">${safe(customer?.name)}</div>
        <div class="row">${safe(customer?.email, '')}</div>
        <div class="row">${safe(customer?.phone, '')}</div>
        <div class="row">${safe(customer?.address, '')}</div>
      </div>
      <div class="party">
        <div class="label">Service Provider</div>
        <div class="name">${safe(provider?.name, 'To be assigned')}</div>
        <div class="row">${safe(
          (
            provider?.employee?.primary_registration_type ??
            provider?.type ??
            ''
          ).replace(/[_-]/g, ' '),
          '',
        )}</div>
      </div>
    </div>

    ${
      hospital
        ? `
    <div class="section-title">Hospital / Clinic</div>
    <table class="info">
      ${rows([
        ['Name', safe(hospital.name)],
        ['Contact Person', safe(hospital.contact_person_name, '')],
        ['Clinic Mobile', safe(hospital.clinic_mobile, '')],
      ])}
    </table>`
        : ''
    }

    <div class="section-title">Order Details</div>
    <table class="info">
      ${rows([
        ['Order ID', `#${escapeHtml(String(request.id))}`],
        ['Booked On', formatDateTime(request.created_at)],
        ['Package', safe(pkg?.name)],
        ['Package Code', safe(pkg?.package_number, '—')],
        ['Current Status', escapeHtml(status.label)],
        ...(request.started_at
          ? ([
              ['Service Started At', formatDateTime(request.started_at)],
            ] as Array<[string, string]>)
          : []),
        ...(request.completed_at
          ? ([
              ['Service Completed At', formatDateTime(request.completed_at)],
            ] as Array<[string, string]>)
          : []),
      ])}
    </table>

    <div class="section-title">Schedule</div>
    <div class="schedule">
      <div class="box">
        <div class="label">Service Starts</div>
        <div class="date">${formatDate(request.start_date)}</div>
        <div class="time">${formatTime(request.start_time)}</div>
      </div>
      <div class="box">
        <div class="label">Service Ends</div>
        <div class="date">${formatDate(request.end_date)}</div>
        <div class="time">${formatTime(request.end_time)}</div>
      </div>
    </div>

    <div class="section-title">Charges</div>
    <table class="charges">
      <thead>
        <tr>
          <th>Description</th>
          <th class="right">Amount</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>
            <strong>${safe(pkg?.name)}</strong>
            ${
              pkg?.details
                ? `<div style="margin-top:4px;font-size:12px;color:#6B5563;line-height:1.5;">${escapeHtml(
                    pkg.details,
                  )}</div>`
                : ''
            }
          </td>
          <td class="right">${formatCurrency(price)}</td>
        </tr>
      </tbody>
      <tfoot>
        <tr>
          <td class="label">Subtotal</td>
          <td class="value">${formatCurrency(priceNum)}</td>
        </tr>
        <tr>
          <td class="label">Tax / VAT</td>
          <td class="value">${formatCurrency(tax)}</td>
        </tr>
        <tr class="total">
          <td class="label" style="color:#FFFFFF;">Total Due</td>
          <td class="value" style="color:#FFFFFF;">${formatCurrency(total)}</td>
        </tr>
      </tfoot>
    </table>

    <div class="footer">
      <div class="thanks">
        <strong>Thank you for choosing ${escapeHtml(brand.name!)}.</strong>
      </div>
    </div>
  </div>
</body>
</html>`;
};

// ---------------------------------------------------------------------------
// Public API — writes a real PDF file and hands it to the OS share sheet
// ---------------------------------------------------------------------------

export interface GeneratedInvoice {
  /** Absolute path to the generated PDF on disk. */
  filePath: string;
  /** Filename including the `.pdf` extension. */
  fileName: string;
}

/**
 * Render the invoice HTML to an actual PDF file on disk via the OS
 * print engine (WKWebView on iOS, WebView + PdfDocument on Android)
 * exposed by `react-native-html-to-pdf`.
 *
 * The file is written to the app's Documents directory (`Documents/`)
 * which is user-visible in the Files app on iOS and reachable via
 * `content://`/`file://` intents on Android.
 */
export const generateInvoicePdf = async (
  ctx: InvoiceContext,
): Promise<GeneratedInvoice & { base64?: string }> => {
  const html = buildInvoiceHtml(ctx);
  const fileName = `Invoice-${invoiceNumber(ctx.request)}`;

  // Write into the app's private storage — `default` on Android maps to
  // the app's internal `files/` dir (getFilesDir()) and on iOS to the
  // Documents directory. This avoids the scoped-storage permission
  // dance that `Documents` triggers on Android 10+.
  //
  // We also request `base64: true` so we can hand a self-contained
  // `data:application/pdf;base64,...` URL to the share sheet on Android.
  // This bypasses `FileProvider` entirely and works around the
  // long-standing "Uri.getScheme() on a null object reference" crash
  // seen when `react-native-share` receives a bare file path.
  let result;
  try {
    result = await RNHTMLtoPDF.convert({
      html,
      fileName,
      directory: 'default',
      width: 595,
      height: 842,
      padding: 24,
      base64: true,
    });
  } catch (err) {
    const detail =
      (err as { message?: string; code?: string })?.message ?? String(err);
    throw new Error(`PDF generation failed: ${detail}`);
  }

  if (!result?.filePath) {
    throw new Error('PDF generation failed: no file path returned.');
  }

  return {
    filePath: result.filePath,
    fileName: `${fileName}.pdf`,
    base64: result.base64,
  };
};

/**
 * UI entry point: render the PDF and hand the file (only the file — no
 * text payload) to the OS share sheet via `react-native-share`. This
 * gives the user Gmail attachment, Files "Save", Drive upload, etc.
 * with a real, downloadable PDF.
 */
/**
 * "Save to device" flow that side-steps `react-native-share`'s Android
 * `Uri.getScheme()` NPE by opening the freshly-generated PDF directly
 * in the platform's default PDF viewer via `Linking.openURL`.
 *
 * The file is already on disk (in the app's private files dir) by the
 * time we get here — most PDF viewers on Android (Drive, Google Files,
 * Adobe Acrobat, Xiaomi Files) offer a "Save to Downloads" action from
 * the viewer's overflow menu, so the user can persist the file with
 * one extra tap. iOS's Quick Look preview provides the same via its
 * share icon.
 */
/**
 * "Save" flow: hand the PDF to the OS via `react-native-share`'s share
 * sheet — from there the user can pick "Save to Files", "Drive",
 * "Gmail" etc.  We use the base64 route (data URL) as the primary
 * source because it side-steps the well-known
 * `Uri.getScheme() on a null object reference` NPE that
 * `react-native-share@12` hits on Android when handed a bare file path
 * from the app's private files dir.
 */
/**
 * Download the invoice PDF straight into the phone's public Downloads
 * folder.  On Android this uses our native `DownloadsSaver` bridge
 * (which talks to MediaStore.Downloads — no runtime permission needed
 * on Android 10+) so the file appears in the notification shade, in
 * "Files by Google", in Samsung Files, in Xiaomi Docs, etc. On iOS we
 * fall back to the system share sheet with `saveToFiles: true` which
 * opens the native "Save to Files" dialog rooted at iCloud Drive /
 * On My iPhone.
 */
export const saveInvoiceToDevice = async (
  ctx: InvoiceContext,
): Promise<GeneratedInvoice> => {
  const invoice = await generateInvoicePdf(ctx);
  const brandName = ctx.brand?.name ?? DEFAULT_BRAND.name;
  const invNo = invoiceNumber(ctx.request);

  if (Platform.OS === 'android') {
    if (!DownloadsSaver) {
      throw new Error(
        'Download helper is not available in this build. Please rebuild the app.',
      );
    }
    await DownloadsSaver.saveToDownloads(
      invoice.filePath,
      invoice.fileName,
      'application/pdf',
    );
    return invoice;
  }

  // iOS path — hand the file to the Files "Save to…" dialog.
  try {
    await Share.open({
      title: `${brandName} Invoice ${invNo}`,
      subject: `${brandName} Invoice ${invNo}`,
      url: invoice.filePath,
      type: 'application/pdf',
      filename: invoice.fileName.replace(/\.pdf$/i, ''),
      failOnCancel: false,
      saveToFiles: true,
    });
  } catch (err) {
    const message = (err as { message?: string })?.message ?? '';
    if (/cancel/i.test(message)) return invoice;
    throw err;
  }

  return invoice;
};

/**
 * Convenience: after saving, try to open the resulting file in the
 * platform's default PDF viewer via `Linking.openURL`. Best-effort —
 * failures are swallowed silently.
 */
export const openInvoiceAfterSave = async (
  invoice: GeneratedInvoice,
): Promise<void> => {
  const url =
    Platform.OS === 'android' && !invoice.filePath.startsWith('file://')
      ? `file://${invoice.filePath}`
      : invoice.filePath;
  try {
    await Linking.openURL(url);
  } catch {
    /* ignore */
  }
};

export const downloadInvoice = async (
  ctx: InvoiceContext,
): Promise<GeneratedInvoice> => {
  const invoice = await generateInvoicePdf(ctx);

  const brandName = ctx.brand?.name ?? DEFAULT_BRAND.name;
  const invNo = invoiceNumber(ctx.request);

  // Prefer sharing the base64 data URL when we have it. On Android this
  // avoids the `Uri.getScheme() on a null object reference` crash that
  // `react-native-share` throws when handed a bare file path from
  // `getFilesDir()` — the base64 route lets the library synthesise its
  // own `FileProvider` URI internally, so the OS share sheet works
  // reliably across manufacturers.
  const url = invoice.base64
    ? `data:application/pdf;base64,${invoice.base64}`
    : Platform.OS === 'android' && !invoice.filePath.startsWith('file://')
    ? `file://${invoice.filePath}`
    : invoice.filePath;

  try {
    await Share.open({
      title: `${brandName} Invoice ${invNo}`,
      subject: `${brandName} Invoice ${invNo}`,
      // Sharing the file itself — no `message` field so the target app
      // receives ONLY the PDF attachment, not a long text payload.
      url,
      type: 'application/pdf',
      filename: invoice.fileName.replace(/\.pdf$/i, ''),
      failOnCancel: false,
      showAppsToView: true,
      saveToFiles: false,
    });
  } catch (err) {
    // A user-cancelled share should not surface as an error.
    const message = (err as { message?: string })?.message ?? '';
    if (/cancel/i.test(message)) return invoice;

    // Fall back to the file-path route in case the data-URL path is
    // rejected by the target activity (some Android OEM launchers are
    // strict about payload size).
    try {
      const fallbackUrl =
        Platform.OS === 'android' && !invoice.filePath.startsWith('file://')
          ? `file://${invoice.filePath}`
          : invoice.filePath;
      await Share.open({
        title: `${brandName} Invoice ${invNo}`,
        subject: `${brandName} Invoice ${invNo}`,
        url: fallbackUrl,
        type: 'application/pdf',
        filename: invoice.fileName.replace(/\.pdf$/i, ''),
        failOnCancel: false,
      });
    } catch (fallbackErr) {
      const m = (fallbackErr as { message?: string })?.message ?? '';
      if (!/cancel/i.test(m)) throw fallbackErr;
    }
  }

  return invoice;
};
