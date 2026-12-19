import { useCallback, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { serviceCategoriesApi } from '@api/serviceCategories';
import { useLanguage } from '@i18n/LanguageContext';

import { PROVIDER_REGISTRATION_TYPES } from '../lib/registrationTypes';

export const serviceCategoryQueryKeys = {
  all: ['service-categories'] as const,
};

export interface ServiceCategoryOption {
  value: string;
  label: string;
}

const humanize = (key: string): string =>
  key.replace(/[_-]/g, ' ').replace(/\b\w/g, c => c.toUpperCase());

/**
 * Admin-managed service categories. `options` is the selectable list (server
 * list, or the bundled list while loading / on error); `labelFor` resolves any
 * key — including ones the server no longer returns — in the current language.
 */
export const useServiceCategories = () => {
  const { t } = useTranslation();
  const { language } = useLanguage();
  const isBn = language === 'bn';

  const query = useQuery({
    queryKey: serviceCategoryQueryKeys.all,
    queryFn: () => serviceCategoriesApi.list(),
    staleTime: 10 * 60 * 1000,
  });

  const serverList = query.data;

  const labelFor = useCallback(
    (key: string): string => {
      const row = serverList?.find(c => c.key === key);
      if (row) {
        return (isBn && row.name_bn ? row.name_bn : row.name_en) || humanize(key);
      }
      const bundled = PROVIDER_REGISTRATION_TYPES.find(o => o.value === key);
      return bundled ? t(bundled.labelKey) : humanize(key);
    },
    [serverList, isBn, t],
  );

  const options = useMemo<ServiceCategoryOption[]>(() => {
    if (serverList && serverList.length > 0) {
      return serverList.map(c => ({
        value: c.key,
        label: (isBn && c.name_bn ? c.name_bn : c.name_en) || humanize(c.key),
      }));
    }
    return PROVIDER_REGISTRATION_TYPES.map(o => ({
      value: o.value,
      label: t(o.labelKey),
    }));
  }, [serverList, isBn, t]);

  return { options, labelFor, isLoading: query.isLoading };
};
