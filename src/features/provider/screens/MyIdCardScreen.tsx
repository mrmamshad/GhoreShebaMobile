import React from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { useAuth } from '@features/auth';
import { DigitalIdCard, Screen } from '@shared/components';
import { resolveStorageUrl } from '@shared/lib';
import { useTheme } from '@shared/theme';

/**
 * Official Ghore Seba Digital ID Card screen (Front & Back) opened from
 * Provider Profile -> "My ID" or by tapping the Employee ID number.
 */
export const MyIdCardScreen: React.FC = () => {
  const { user } = useAuth();
  const { theme } = useTheme();

  const fullName = user?.name?.trim() || 'Service Provider';
  const isPartner = user?.provider_type === 'partner';
  const roleTitle = isPartner ? 'Service Partner' : 'Service Provider';
  const employeeId =
    user?.employee?.employee_id ||
    user?.employee_id ||
    (user?.id ? `SP-${user.id}` : '—');
  const bloodGroup = user?.employee?.blood_group || user?.blood_group || null;
  const joiningDate = user?.employee?.date_of_joining || null;
  const photoUri = resolveStorageUrl(user?.avatar || user?.selfie);

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { padding: theme.spacing.lg },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <DigitalIdCard
          name={fullName}
          roleTitle={roleTitle}
          employeeId={employeeId}
          bloodGroup={bloodGroup}
          joiningDate={joiningDate}
          photoUri={photoUri}
          hideBloodGroup={isPartner}
        />
      </ScrollView>
    </Screen>
  );
};

const styles = StyleSheet.create({
  scroll: {
    paddingBottom: 36,
    alignItems: 'center',
  },
});
