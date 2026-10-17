import React from 'react';
import { StatusBar } from 'react-native';

import { useTheme } from '@shared/theme';

export const ThemedStatusBar: React.FC = () => {
  const { theme } = useTheme();

  // App is light-only, so the status bar always uses dark content on a
  // light background.
  return (
    <StatusBar
      barStyle="dark-content"
      backgroundColor={theme.colors.background}
    />
  );
};
