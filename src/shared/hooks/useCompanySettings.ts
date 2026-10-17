import { useCallback, useEffect, useState } from 'react';

import { companyApi } from '../../api/company';

interface UseCompanySettingsResult {
  /** WhatsApp support number from the web panel, or '' when unavailable. */
  whatsappNumber: string;
  /** True once the first fetch has settled (success or failure). */
  ready: boolean;
  /** Re-fetch the settings on demand (e.g. from a pull-to-refresh). */
  refetch: () => Promise<void>;
}

/**
 * Loads company-wide settings (currently just the WhatsApp support number)
 * from the backend so the value can be managed from the web panel's Company
 * Settings without shipping a new app build.
 *
 * There is intentionally no hardcoded fallback: if the request fails the
 * number stays empty and the WhatsApp button hides itself, mirroring the
 * "empty number ⇒ no button" contract.
 */
export const useCompanySettings = (): UseCompanySettingsResult => {
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [ready, setReady] = useState(false);

  const load = useCallback(async () => {
    try {
      const settings = await companyApi.getSettings();
      setWhatsappNumber(settings.whatsappNumber);
    } catch {
      // Non-fatal — leave the number empty so the button stays hidden.
    } finally {
      setReady(true);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const settings = await companyApi.getSettings();
        if (!cancelled) {
          setWhatsappNumber(settings.whatsappNumber);
        }
      } catch {
        // Non-fatal — leave the number empty so the button stays hidden.
      } finally {
        if (!cancelled) setReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return { whatsappNumber, ready, refetch: load };
};
