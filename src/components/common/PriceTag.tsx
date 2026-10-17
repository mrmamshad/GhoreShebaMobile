import React from 'react';
import { StyleSheet, Text } from 'react-native';

import { useTheme } from '@shared/theme';

interface Props {
  amount: string | number;
  currency?: string;
  size?: 'sm' | 'md' | 'lg';
}

export const PriceTag: React.FC<Props> = ({
  amount,
  currency = '৳',
  size = 'md',
}) => {
  const { theme } = useTheme();
  const num =
    typeof amount === 'number' ? amount : parseFloat(amount) || 0;
  const formatted = num.toLocaleString('en-BD', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });

  const fontSize = size === 'sm' ? 14 : size === 'lg' ? 22 : 17;

  return (
    <Text style={[styles.text, { color: theme.colors.text, fontSize }]}>
      <Text style={{ color: theme.colors.textMuted }}>{currency}</Text>{' '}
      {formatted}
    </Text>
  );
};

const styles = StyleSheet.create({
  text: { fontWeight: '700' },
});
