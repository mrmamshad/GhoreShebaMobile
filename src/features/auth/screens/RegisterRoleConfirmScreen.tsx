import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { Card, Screen } from '@shared/components';
import { useTheme } from '@shared/theme';

import type { AuthStackParamList } from '../../../navigation/types';

const brandLogoWithTagline = require('../../../../assets/brand/tm_logo-transparent.png');

type Props = NativeStackScreenProps<AuthStackParamList, 'RegisterRoleConfirm'>;

export const RegisterRoleConfirmScreen: React.FC<Props> = ({
  navigation,
  route,
}) => {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const { width, height } = useWindowDimensions();
  const initialRole = route.params?.role ?? 'customer';

  const isShortScreen = height < 680;
  const isCompact = height < 720;
  const logoSize = isShortScreen ? 90 : isCompact ? 100 : 120;
  const horizontalPad = width < 380 ? 16 : 24;

  const fade = useRef(new Animated.Value(0)).current;
  const rise = useRef(new Animated.Value(14)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fade, {
        toValue: 1,
        duration: 400,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(rise, {
        toValue: 0,
        duration: 480,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  }, [fade, rise]);

  const isCustomerMode = initialRole === 'customer';

  // Questions according to product requirement:
  // "Get service select kora thakle: Question: Do you want to Get Service ? Yes, No"
  // "Yes Click dile auto Get Service er form e nia jabe. No dile auto Service Provider er form e nia Jabe."
  // "Provide Service select kora thakle: Question: Do you want to Provide Service? Yes, No"
  // "Yes Click korle auto Provide Service er form e nia jabe. No select korle auto Get Service er form e nia jabe"
  const questionEn = isCustomerMode
    ? 'Do you want to Get Service?'
    : 'Do you want to Provide Service?';

  const questionBn = isCustomerMode
    ? 'আপনি কি সেবা গ্রহণ করতে চান?'
    : 'আপনি কি সেবা প্রদান করতে চান?';

  const description = isCustomerMode
    ? "• 'Yes' নির্বাচন করলে আপনি সেবা গ্রহণকারী (Customer) ফর্ম পূরণ করবেন।\n• 'No' নির্বাচন করলে আপনি সেবা প্রদানকারী (Service Provider) ফর্ম পূরণ করবেন।"
    : "• 'Yes' নির্বাচন করলে আপনি সেবা প্রদানকারী (Service Provider) ফর্ম পূরণ করবেন।\n• 'No' নির্বাচন করলে আপনি সেবা গ্রহণকারী (Customer) ফর্ম পূরণ করবেন।";

  const handleYes = () => {
    if (isCustomerMode) {
      navigation.navigate('RegisterCustomer');
    } else {
      navigation.navigate('RegisterProvider');
    }
  };

  const handleNo = () => {
    if (isCustomerMode) {
      navigation.navigate('RegisterProvider');
    } else {
      navigation.navigate('RegisterCustomer');
    }
  };

  const handleBackToLogin = () => {
    if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.navigate('Login');
    }
  };

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          {
            paddingHorizontal: horizontalPad,
            paddingTop: isShortScreen ? 16 : 28,
            paddingBottom: 40,
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Back navigation header */}
        <View style={styles.topNavRow}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('common.back', 'Back')}
            hitSlop={10}
            onPress={handleBackToLogin}
            style={styles.backButton}
          >
            <Text style={[styles.backArrow, { color: theme.colors.text }]}>
              ←
            </Text>
            <Text style={[styles.backLabel, { color: theme.colors.textMuted }]}>
              লগইনে ফিরে যান
            </Text>
          </Pressable>
        </View>

        {/* Brand logo header */}
        <Animated.View
          style={[
            styles.header,
            {
              opacity: fade,
              transform: [{ translateY: rise }],
            },
          ]}
        >
          <Image
            source={brandLogoWithTagline}
            style={{ width: logoSize, height: logoSize }}
            resizeMode="contain"
            accessibilityIgnoresInvertColors
            accessibilityLabel="Ghore Seba"
          />
        </Animated.View>

        {/* Confirmation Card */}
        <Animated.View
          style={{
            opacity: fade,
            transform: [{ translateY: rise }],
          }}
        >
          <Card
            style={StyleSheet.flatten([
              styles.card,
              { padding: isShortScreen ? 18 : 22 },
            ])}
          >
            {/* Role Icon Badge */}
            <View
              style={[
                styles.badge,
                {
                  backgroundColor: `${theme.colors.primary}15`,
                },
              ]}
            >
              <Text style={styles.badgeIcon}>
                {isCustomerMode ? '🩺' : '💼'}
              </Text>
            </View>

            {/* Questions */}
            <Text
              style={[
                styles.questionEn,
                { color: theme.colors.text },
              ]}
              accessibilityRole="header"
            >
              {questionEn}
            </Text>
            <Text
              style={[
                styles.questionBn,
                { color: theme.colors.primary },
              ]}
            >
              {questionBn}
            </Text>

            <View
              style={[
                styles.divider,
                { backgroundColor: theme.colors.border },
              ]}
            />

            <Text
              style={[
                styles.description,
                { color: theme.colors.textMuted },
              ]}
            >
              {description}
            </Text>

            {/* Action Buttons */}
            <View style={styles.buttonGroup}>
              {/* YES Option */}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Yes, ${questionEn}`}
                onPress={handleYes}
                style={({ pressed }) => [
                  styles.choiceBtn,
                  styles.yesBtn,
                  {
                    backgroundColor: theme.colors.primary,
                    borderRadius: theme.radius.md,
                    opacity: pressed ? 0.9 : 1,
                  },
                ]}
              >
                <View style={styles.btnRow}>
                  <Text style={styles.yesCheckIcon}>✓</Text>
                  <View style={styles.btnTextCol}>
                    <Text
                      style={[
                        styles.choiceBtnTitle,
                        { color: theme.colors.textOnBrand },
                      ]}
                    >
                      Yes (হ্যাঁ)
                    </Text>
                    <Text
                      style={[
                        styles.choiceBtnSub,
                        { color: 'rgba(255, 255, 255, 0.9)' },
                      ]}
                    >
                      {isCustomerMode
                        ? 'আমি সেবা গ্রহণ করতে চাই (Customer)'
                        : 'আমি সেবা প্রদান করতে চাই (Provider)'}
                    </Text>
                  </View>
                </View>
              </Pressable>

              {/* NO Option */}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`No, ${questionEn}`}
                onPress={handleNo}
                style={({ pressed }) => [
                  styles.choiceBtn,
                  styles.noBtn,
                  {
                    backgroundColor: theme.colors.surfaceMuted,
                    borderColor: theme.colors.border,
                    borderRadius: theme.radius.md,
                    opacity: pressed ? 0.8 : 1,
                  },
                ]}
              >
                <View style={styles.btnRow}>
                  <Text style={[styles.noCrossIcon, { color: theme.colors.danger }]}>
                    ✕
                  </Text>
                  <View style={styles.btnTextCol}>
                    <Text
                      style={[
                        styles.choiceBtnTitle,
                        { color: theme.colors.text },
                      ]}
                    >
                      No (না)
                    </Text>
                    <Text
                      style={[
                        styles.choiceBtnSub,
                        { color: theme.colors.textMuted },
                      ]}
                    >
                      {isCustomerMode
                        ? 'না, আমি সেবা প্রদান করতে চাই (Provider)'
                        : 'না, আমি সেবা গ্রহণ করতে চাই (Customer)'}
                    </Text>
                  </View>
                </View>
              </Pressable>
            </View>
          </Card>
        </Animated.View>

        {/* Footer */}
        <View style={styles.footer}>
          <Pressable
            accessibilityRole="button"
            onPress={handleBackToLogin}
            hitSlop={10}
          >
            <Text
              style={[
                styles.footerLink,
                { color: theme.colors.textMuted },
              ]}
            >
              ইতোমধ্যে অ্যাকাউন্ট আছে?{' '}
              <Text style={{ color: theme.colors.primary, fontWeight: '700' }}>
                লগইন করুন
              </Text>
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </Screen>
  );
};

const styles = StyleSheet.create({
  scroll: {
    flexGrow: 1,
    justifyContent: 'flex-start',
  },
  topNavRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 4,
  },
  backArrow: {
    fontSize: 20,
    fontWeight: '700',
    marginRight: 6,
  },
  backLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  header: {
    alignItems: 'center',
    marginBottom: 12,
  },
  card: {
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  badge: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  badgeIcon: {
    fontSize: 28,
  },
  questionEn: {
    fontSize: 19,
    fontWeight: '800',
    textAlign: 'center',
    letterSpacing: -0.2,
    marginBottom: 4,
  },
  questionBn: {
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 14,
  },
  divider: {
    alignSelf: 'stretch',
    height: StyleSheet.hairlineWidth,
    marginVertical: 12,
  },
  description: {
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'left',
    alignSelf: 'stretch',
    marginBottom: 18,
  },
  buttonGroup: {
    alignSelf: 'stretch',
    gap: 12,
  },
  choiceBtn: {
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  yesBtn: {
    shadowColor: '#E11D48',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 5,
    elevation: 3,
  },
  noBtn: {
    borderWidth: 1.5,
  },
  btnRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  btnTextCol: {
    flex: 1,
    marginLeft: 10,
  },
  yesCheckIcon: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '900',
  },
  noCrossIcon: {
    fontSize: 18,
    fontWeight: '900',
  },
  choiceBtnTitle: {
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  choiceBtnSub: {
    fontSize: 11,
    fontWeight: '500',
    marginTop: 2,
  },
  footer: {
    alignItems: 'center',
    marginTop: 24,
  },
  footerLink: {
    fontSize: 13,
  },
});
