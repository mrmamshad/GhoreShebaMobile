import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLanguage } from '@i18n/LanguageContext';
import { locationsApi, type ServiceAreaOption } from '@api/locations';
import { useTheme } from '@shared/theme';

export interface ServiceAreaPickerProps {
  selectedIds: number[];
  onChange: (ids: number[], names: string[]) => void;
  label?: string;
  error?: string;
}

export const ServiceAreaPicker: React.FC<ServiceAreaPickerProps> = ({
  selectedIds,
  onChange,
  label,
  error,
}) => {
  const { theme } = useTheme();
  const { language } = useLanguage();
  const isBn = language === 'bn';

  const [areas, setAreas] = useState<ServiceAreaOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [search, setSearch] = useState('');

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    locationsApi
      .getServiceAreas()
      .then(list => {
        if (mounted) setAreas(list);
      })
      .catch(() => {
        if (mounted) setAreas([]);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  const selectedAreas = useMemo(
    () => areas.filter(a => selectedSet.has(a.id)),
    [areas, selectedSet],
  );

  const filteredAreas = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return areas;
    return areas.filter(a => a.name.toLowerCase().includes(q));
  }, [areas, search]);

  const toggleArea = (area: ServiceAreaOption) => {
    const exists = selectedSet.has(area.id);
    const nextIds = exists
      ? selectedIds.filter(id => id !== area.id)
      : [...selectedIds, area.id];
    const nextSet = new Set(nextIds);
    const nextNames = areas.filter(a => nextSet.has(a.id)).map(a => a.name);
    onChange(nextIds, nextNames);
  };

  return (
    <View style={styles.container}>
      <Text style={[styles.label, { color: theme.colors.text }]}>
        {label ?? (isBn ? 'সার্ভিস এরিয়া (উপজেলা)' : 'Service Area (Upazila)')}
      </Text>

      <Pressable
        accessibilityRole="button"
        onPress={() => {
          setSearch('');
          setModalOpen(true);
        }}
        style={[
          styles.trigger,
          {
            backgroundColor: theme.colors.surface,
            borderColor: error ? theme.colors.danger : theme.colors.border,
          },
        ]}
      >
        <Text
          style={[
            styles.triggerText,
            {
              color:
                selectedAreas.length > 0
                  ? theme.colors.text
                  : theme.colors.textMuted,
            },
          ]}
          numberOfLines={1}
        >
          {selectedAreas.length > 0
            ? isBn
              ? `${selectedAreas.length}টি উপজেলা নির্বাচিত`
              : `${selectedAreas.length} area${selectedAreas.length === 1 ? '' : 's'} selected`
            : isBn
              ? 'উপজেলা / সার্ভিস এরিয়া নির্বাচন করুন'
              : 'Select Upazila / Service Area'}
        </Text>
        {loading ? (
          <ActivityIndicator size="small" color={theme.colors.primary} />
        ) : (
          <Text style={[styles.chevron, { color: theme.colors.textMuted }]}>▾</Text>
        )}
      </Pressable>

      {selectedAreas.length > 0 ? (
        <View style={styles.chipsWrap}>
          {selectedAreas.map(area => (
            <Pressable
              key={area.id}
              onPress={() => toggleArea(area)}
              style={[
                styles.chip,
                {
                  backgroundColor: `${theme.colors.primary}15`,
                  borderColor: `${theme.colors.primary}40`,
                },
              ]}
            >
              <Text style={[styles.chipText, { color: theme.colors.primary }]}>
                {area.name} ✕
              </Text>
            </Pressable>
          ))}
        </View>
      ) : null}

      {error ? (
        <Text style={[styles.errorText, { color: theme.colors.danger }]}>
          {error}
        </Text>
      ) : null}

      <Modal
        visible={modalOpen}
        animationType="slide"
        onRequestClose={() => setModalOpen(false)}
      >
        <SafeAreaView
          style={[styles.modalRoot, { backgroundColor: theme.colors.background }]}
        >
          <View
            style={[
              styles.modalHeader,
              {
                backgroundColor: theme.colors.surface,
                borderBottomColor: theme.colors.border,
              },
            ]}
          >
            <Text style={[styles.modalTitle, { color: theme.colors.text }]}>
              {isBn ? 'সার্ভিস এরিয়া নির্বাচন করুন' : 'Select Service Areas'}
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => setModalOpen(false)}
              style={[
                styles.doneBtn,
                { backgroundColor: theme.colors.primary },
              ]}
            >
              <Text style={styles.doneBtnText}>
                {isBn ? 'সম্পন্ন' : 'Done'} ({selectedIds.length})
              </Text>
            </Pressable>
          </View>

          <View style={styles.searchBox}>
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder={
                isBn ? 'উপজেলার নাম খুঁজুন...' : 'Search Upazila name...'
              }
              placeholderTextColor={theme.colors.textMuted}
              autoFocus
              style={[
                styles.searchInput,
                {
                  backgroundColor: theme.colors.surface,
                  borderColor: theme.colors.border,
                  color: theme.colors.text,
                },
              ]}
            />
          </View>

          <FlatList
            data={filteredAreas}
            keyExtractor={item => String(item.id)}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.listContent}
            renderItem={({ item }) => {
              const checked = selectedSet.has(item.id);
              return (
                <Pressable
                  onPress={() => toggleArea(item)}
                  style={[
                    styles.row,
                    {
                      borderBottomColor: theme.colors.border,
                      backgroundColor: checked
                        ? `${theme.colors.primary}10`
                        : 'transparent',
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.rowText,
                      {
                        color: checked
                          ? theme.colors.primary
                          : theme.colors.text,
                        fontWeight: checked ? '700' : '400',
                      },
                    ]}
                  >
                    {item.name}
                  </Text>
                  <View
                    style={[
                      styles.checkbox,
                      {
                        borderColor: checked
                          ? theme.colors.primary
                          : theme.colors.border,
                        backgroundColor: checked
                          ? theme.colors.primary
                          : 'transparent',
                      },
                    ]}
                  >
                    {checked ? <Text style={styles.checkMark}>✓</Text> : null}
                  </View>
                </Pressable>
              );
            }}
            ListEmptyComponent={
              <Text style={[styles.emptyText, { color: theme.colors.textMuted }]}>
                {loading
                  ? isBn
                    ? 'লোড হচ্ছে...'
                    : 'Loading service areas...'
                  : isBn
                    ? 'কোনো উপজেলা পাওয়া যায়নি'
                    : 'No matching areas found'}
              </Text>
            }
          />
        </SafeAreaView>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginBottom: 14,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 6,
  },
  trigger: {
    minHeight: 48,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  triggerText: {
    fontSize: 15,
    flex: 1,
    marginRight: 8,
  },
  chevron: {
    fontSize: 16,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 8,
  },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
    borderWidth: 1,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
  },
  errorText: {
    fontSize: 12,
    marginTop: 4,
  },
  modalRoot: {
    flex: 1,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  doneBtn: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 8,
  },
  doneBtnText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700',
  },
  searchBox: {
    padding: 12,
  },
  searchInput: {
    height: 44,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    fontSize: 15,
  },
  listContent: {
    paddingBottom: 24,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  rowText: {
    fontSize: 15,
    flex: 1,
    marginRight: 12,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkMark: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700',
  },
  emptyText: {
    textAlign: 'center',
    padding: 24,
    fontSize: 14,
  },
});
