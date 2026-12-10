import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { locationsApi, type GeoOption } from '@api';
import { useTheme } from '@shared/theme';

export interface LocationHierarchyValue {
  divisionId: number | null;
  divisionName: string;
  districtId: number | null;
  districtName: string;
  upazilaId: number | null;
  upazilaName: string;
}

export interface LocationHierarchyPickerProps {
  value: LocationHierarchyValue;
  onChange: (next: LocationHierarchyValue) => void;
  divisionError?: string;
  districtError?: string;
  upazilaError?: string;
}

type ActiveLevel = 'division' | 'district' | 'upazila' | null;

/**
 * Cascading searchable selector for Bangladesh administrative hierarchy:
 *   Division -> District -> Thana / Upazila
 *
 * Uses React Query to cache each level so moving back and forth across
 * registration steps is instantaneous.
 */
export const LocationHierarchyPicker: React.FC<LocationHierarchyPickerProps> = ({
  value,
  onChange,
  divisionError,
  districtError,
  upazilaError,
}) => {
  const { theme } = useTheme();
  const { t, i18n } = useTranslation();
  const isBangla = i18n.language === 'bn';

  const [activeLevel, setActiveLevel] = useState<ActiveLevel>(null);
  const [search, setSearch] = useState('');

  const { data: divisions = [], isLoading: loadingDivisions } = useQuery({
    queryKey: ['geo', 'divisions'],
    queryFn: locationsApi.getDivisions,
    staleTime: 1000 * 60 * 60, // 1 hour
  });

  const { data: districts = [], isLoading: loadingDistricts } = useQuery({
    queryKey: ['geo', 'districts', value.divisionId],
    queryFn: () => locationsApi.getDistricts(value.divisionId!),
    enabled: value.divisionId !== null,
    staleTime: 1000 * 60 * 60,
  });

  const { data: upazilas = [], isLoading: loadingUpazilas } = useQuery({
    queryKey: ['geo', 'upazilas', value.districtId],
    queryFn: () => locationsApi.getUpazilas(value.districtId!),
    enabled: value.districtId !== null,
    staleTime: 1000 * 60 * 60,
  });

  const displayOptionName = (opt: GeoOption): string =>
    isBangla && opt.bn_name ? opt.bn_name : opt.name;

  const resolveSelectedLabel = (
    id: number | null,
    fallbackName: string,
    list: GeoOption[],
  ): string => {
    if (id === null) return '';
    const found = list.find(item => item.id === id);
    if (found) return displayOptionName(found);
    return fallbackName;
  };

  const divisionLabel = resolveSelectedLabel(
    value.divisionId,
    value.divisionName,
    divisions,
  );
  const districtLabel = resolveSelectedLabel(
    value.districtId,
    value.districtName,
    districts,
  );
  const upazilaLabel = resolveSelectedLabel(
    value.upazilaId,
    value.upazilaName,
    upazilas,
  );

  const modalOptions = useMemo(() => {
    const raw =
      activeLevel === 'division'
        ? divisions
        : activeLevel === 'district'
          ? districts
          : activeLevel === 'upazila'
            ? upazilas
            : [];
    const q = search.trim().toLowerCase();
    if (!q) return raw;
    return raw.filter(
      item =>
        item.name.toLowerCase().includes(q) ||
        (item.bn_name ?? '').toLowerCase().includes(q),
    );
  }, [activeLevel, divisions, districts, upazilas, search]);

  const modalLoading =
    (activeLevel === 'division' && loadingDivisions) ||
    (activeLevel === 'district' && loadingDistricts) ||
    (activeLevel === 'upazila' && loadingUpazilas);

  const modalTitle =
    activeLevel === 'division'
      ? t('register.contact.selectDivision')
      : activeLevel === 'district'
        ? t('register.contact.selectDistrict')
        : t('register.contact.selectUpazila');

  const openModal = (level: ActiveLevel) => {
    setSearch('');
    setActiveLevel(level);
  };

  const handleSelectOption = (option: GeoOption) => {
    if (activeLevel === 'division') {
      onChange({
        divisionId: option.id,
        divisionName: option.name,
        districtId: null,
        districtName: '',
        upazilaId: null,
        upazilaName: '',
      });
    } else if (activeLevel === 'district') {
      onChange({
        ...value,
        districtId: option.id,
        districtName: option.name,
        upazilaId: null,
        upazilaName: '',
      });
    } else if (activeLevel === 'upazila') {
      onChange({
        ...value,
        upazilaId: option.id,
        upazilaName: option.name,
      });
    }
    setActiveLevel(null);
    setSearch('');
  };

  const renderField = (
    label: string,
    selectedText: string,
    placeholder: string,
    onPress: () => void,
    disabled: boolean,
    loading: boolean,
    error?: string,
  ) => (
    <View style={styles.fieldWrap}>
      <Text style={[styles.label, { color: theme.colors.text }]}>{label}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        disabled={disabled}
        onPress={onPress}
        style={({ pressed }) => [
          styles.selectBox,
          {
            backgroundColor: disabled
              ? theme.colors.surfaceElevated
              : theme.colors.surface,
            borderColor: error
              ? theme.colors.danger
              : theme.colors.border,
            borderRadius: theme.radius.md,
            opacity: disabled ? 0.55 : pressed ? 0.8 : 1,
          },
        ]}
      >
        <Text
          numberOfLines={1}
          style={[
            styles.selectText,
            {
              color: selectedText ? theme.colors.text : theme.colors.textMuted,
            },
          ]}
        >
          {selectedText || placeholder}
        </Text>
        {loading ? (
          <ActivityIndicator size="small" color={theme.colors.primary} />
        ) : (
          <Text style={[styles.chevron, { color: theme.colors.textMuted }]}>
            ▾
          </Text>
        )}
      </Pressable>
      {error ? (
        <Text style={[styles.error, { color: theme.colors.danger }]}>
          {error}
        </Text>
      ) : null}
    </View>
  );

  return (
    <View>
      {renderField(
        t('register.contact.division'),
        divisionLabel,
        t('register.contact.selectDivision'),
        () => openModal('division'),
        false,
        loadingDivisions,
        divisionError,
      )}

      {renderField(
        t('register.contact.district'),
        districtLabel,
        value.divisionId
          ? t('register.contact.selectDistrict')
          : t('register.contact.selectDivisionFirst'),
        () => openModal('district'),
        value.divisionId === null,
        loadingDistricts,
        districtError,
      )}

      {renderField(
        t('register.contact.upazila'),
        upazilaLabel,
        value.districtId
          ? t('register.contact.selectUpazila')
          : t('register.contact.selectDistrictFirst'),
        () => openModal('upazila'),
        value.districtId === null,
        loadingUpazilas,
        upazilaError,
      )}

      <Modal
        visible={activeLevel !== null}
        animationType="slide"
        transparent
        onRequestClose={() => setActiveLevel(null)}
      >
        <View style={styles.modalBackdrop}>
          <SafeAreaView
            style={[
              styles.modalSheet,
              {
                backgroundColor: theme.colors.surface,
                borderTopLeftRadius: theme.radius.xl,
                borderTopRightRadius: theme.radius.xl,
              },
            ]}
          >
            <View
              style={[
                styles.modalHeader,
                { borderBottomColor: theme.colors.border },
              ]}
            >
              <Text style={[styles.modalTitle, { color: theme.colors.text }]}>
                {modalTitle}
              </Text>
              <Pressable
                onPress={() => setActiveLevel(null)}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel="Close"
              >
                <Text style={[styles.closeBtn, { color: theme.colors.primary }]}>
                  ✕
                </Text>
              </Pressable>
            </View>

            <View style={styles.searchWrap}>
              <TextInput
                value={search}
                onChangeText={setSearch}
                placeholder={t('register.contact.searchLocation')}
                placeholderTextColor={theme.colors.textMuted}
                autoCorrect={false}
                style={[
                  styles.searchInput,
                  {
                    backgroundColor: theme.colors.surfaceElevated,
                    borderColor: theme.colors.border,
                    color: theme.colors.text,
                    borderRadius: theme.radius.md,
                  },
                ]}
              />
            </View>

            {modalLoading ? (
              <View style={styles.centerBox}>
                <ActivityIndicator size="large" color={theme.colors.primary} />
              </View>
            ) : (
              <FlatList
                data={modalOptions}
                keyExtractor={item => String(item.id)}
                keyboardShouldPersistTaps="handled"
                ListEmptyComponent={
                  <View style={styles.centerBox}>
                    <Text style={{ color: theme.colors.textMuted }}>
                      {t('register.contact.noLocationsFound')}
                    </Text>
                  </View>
                }
                renderItem={({ item }) => {
                  const isSelected =
                    (activeLevel === 'division' && value.divisionId === item.id) ||
                    (activeLevel === 'district' && value.districtId === item.id) ||
                    (activeLevel === 'upazila' && value.upazilaId === item.id);
                  return (
                    <Pressable
                      onPress={() => handleSelectOption(item)}
                      style={({ pressed }) => [
                        styles.optionRow,
                        {
                          borderBottomColor: theme.colors.border,
                          backgroundColor: isSelected
                            ? theme.colors.primary + '12'
                            : pressed
                              ? theme.colors.surfaceElevated
                              : 'transparent',
                        },
                      ]}
                    >
                      <View style={styles.optionTextWrap}>
                        <Text
                          style={[
                            styles.optionPrimary,
                            {
                              color: isSelected
                                ? theme.colors.primary
                                : theme.colors.text,
                              fontWeight: isSelected ? '700' : '500',
                            },
                          ]}
                        >
                          {displayOptionName(item)}
                        </Text>
                        {isBangla && item.bn_name && item.bn_name !== item.name ? (
                          <Text
                            style={[
                              styles.optionSecondary,
                              { color: theme.colors.textMuted },
                            ]}
                          >
                            {item.name}
                          </Text>
                        ) : null}
                      </View>
                      {isSelected ? (
                        <Text style={{ color: theme.colors.primary, fontWeight: '700' }}>
                          ✓
                        </Text>
                      ) : null}
                    </Pressable>
                  );
                }}
              />
            )}
          </SafeAreaView>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  fieldWrap: {
    marginBottom: 14,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 6,
  },
  selectBox: {
    minHeight: 46,
    borderWidth: 1,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  selectText: {
    flex: 1,
    fontSize: 15,
  },
  chevron: {
    fontSize: 16,
  },
  error: {
    fontSize: 12,
    marginTop: 4,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    maxHeight: '78%',
    minHeight: '50%',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  closeBtn: {
    fontSize: 18,
    fontWeight: '700',
  },
  searchWrap: {
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  searchInput: {
    height: 42,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 14,
  },
  centerBox: {
    paddingVertical: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 13,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  optionTextWrap: {
    flex: 1,
  },
  optionPrimary: {
    fontSize: 15,
  },
  optionSecondary: {
    fontSize: 12,
    marginTop: 2,
  },
});
