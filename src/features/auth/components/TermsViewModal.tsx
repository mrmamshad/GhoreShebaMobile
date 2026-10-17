import React from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useTranslation } from 'react-i18next';

import { useTheme } from '@shared/theme';

interface TermsViewModalProps {
  visible: boolean;
  text: string;
  onClose: () => void;
}

export const TermsViewModal: React.FC<TermsViewModalProps> = ({
  visible,
  text,
  onClose,
}) => {
  const { theme } = useTheme();
  const { t } = useTranslation();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={[styles.backdrop, { backgroundColor: theme.colors.overlay }]}>
        <View
          style={[
            styles.sheet,
            {
              backgroundColor: theme.colors.surface,
              borderRadius: theme.radius.xl,
            },
          ]}
        >
          <Text style={[styles.title, { color: theme.colors.text }]}> 
            {t('terms.title')}
          </Text>

          <ScrollView
            style={[
              styles.scrollBox,
              {
                backgroundColor: theme.colors.surfaceMuted,
                borderRadius: theme.radius.md,
                borderColor: theme.colors.border,
              },
            ]}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator
          >
            <Text style={[styles.bodyText, { color: theme.colors.text }]}> 
              {text || t('terms.unavailable')}
            </Text>
          </ScrollView>

          <Pressable
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel={t('common.close')}
            style={({ pressed }) => [
              styles.closeButton,
              {
                backgroundColor: theme.colors.primary,
                borderRadius: theme.radius.md,
                opacity: pressed ? 0.9 : 1,
              },
            ]}
          >
            <Text style={[styles.closeText, { color: theme.colors.textOnBrand }]}> 
              {t('common.close')}
            </Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  sheet: {
    padding: 20,
    maxHeight: '88%',
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    marginBottom: 12,
  },
  scrollBox: {
    borderWidth: 1,
    flexGrow: 0,
    flexShrink: 1,
    maxHeight: '70%',
    marginBottom: 14,
  },
  scrollContent: {
    padding: 14,
  },
  bodyText: {
    fontSize: 14,
    lineHeight: 20,
  },
  closeButton: {
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
  },
  closeText: {
    fontSize: 15,
    fontWeight: '700',
  },
});
