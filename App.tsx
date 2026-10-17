import React from 'react';
import Toast from 'react-native-toast-message';

import { AppProviders } from '@app/providers';
import { SosButton } from '@components/common';
import { AppNavigator } from '@navigation/AppNavigator';
import { ThemedStatusBar } from '@shared/components';

function App() {
  return (
    <AppProviders>
      <ThemedStatusBar />
      <AppNavigator />
      <SosButton />
      <Toast />
    </AppProviders>
  );
}

export default App;
