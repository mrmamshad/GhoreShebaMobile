/* eslint-env jest */

const mockAsyncStorage = (() => {
  let store = {};

  return {
    getItem: jest.fn(key => Promise.resolve(store[key] ?? null)),
    setItem: jest.fn((key, value) => {
      store[key] = value;
      return Promise.resolve();
    }),
    removeItem: jest.fn(key => {
      delete store[key];
      return Promise.resolve();
    }),
    clear: jest.fn(() => {
      store = {};
      return Promise.resolve();
    }),
    getAllKeys: jest.fn(() => Promise.resolve(Object.keys(store))),
    multiGet: jest.fn(keys =>
      Promise.resolve(keys.map(key => [key, store[key] ?? null])),
    ),
    multiSet: jest.fn(entries => {
      entries.forEach(([key, value]) => {
        store[key] = value;
      });
      return Promise.resolve();
    }),
    multiRemove: jest.fn(keys => {
      keys.forEach(key => {
        delete store[key];
      });
      return Promise.resolve();
    }),
  };
})();

jest.mock('@react-native-async-storage/async-storage', () => mockAsyncStorage);

// Firebase Messaging is a native module that can't be loaded in the
// Jest environment. Stub the surface we use so the app boots inside
// tests without requiring a real native bridge.
jest.mock('@react-native-firebase/messaging', () => {
  const api = {
    requestPermission: jest.fn(() => Promise.resolve(1)),
    getToken: jest.fn(() => Promise.resolve('test-fcm-token')),
    onMessage: jest.fn(() => () => {}),
    onNotificationOpenedApp: jest.fn(() => () => {}),
    onTokenRefresh: jest.fn(() => () => {}),
    getInitialNotification: jest.fn(() => Promise.resolve(null)),
    setBackgroundMessageHandler: jest.fn(),
  };

  return {
    __esModule: true,
    // Default export kept for any legacy namespaced call sites.
    default: () => api,
    getMessaging: jest.fn(() => ({})),
    ...api,
    AuthorizationStatus: { AUTHORIZED: 1, PROVISIONAL: 2, DENIED: 0 },
  };
});

// Native picker cannot render in the Jest environment, so stub it with a
// simple placeholder component. Runtime behaviour is exercised on-device.
jest.mock('@react-native-community/datetimepicker', () => {
  const React = require('react');
  const { View } = require('react-native');
  const Mock = props =>
    React.createElement(View, { testID: 'DateTimePicker', ...props });
  return { __esModule: true, default: Mock };
});

// The @react-native-documents/picker package ships as ESM and touches
// native modules on import — stub it with a jest-friendly surface so
// the app boots inside tests without transformIgnorePatterns gymnastics.
jest.mock('@react-native-documents/picker', () => ({
  pick: jest.fn(() => Promise.resolve([])),
  types: {
    allFiles: '*/*',
    images: 'image/*',
    pdf: 'application/pdf',
  },
}));

// react-native-image-picker imports native modules on load. Stub the
// surface so registering any screen that pulls the auth barrel (via
// AppNavigator → @features/auth → SelfieField) boots cleanly in Jest.
jest.mock('react-native-image-picker', () => ({
  launchCamera: jest.fn(() => Promise.resolve({ didCancel: true })),
  launchImageLibrary: jest.fn(() => Promise.resolve({ didCancel: true })),
}));

// react-native-html-to-pdf + react-native-share touch native modules on
// import (customer invoice lib pulls them via the auth/screen barrels).
jest.mock('react-native-html-to-pdf', () => ({
  __esModule: true,
  default: jest.fn(() => Promise.resolve({ filePath: 'test.pdf' })),
}));
jest.mock('react-native-share', () => ({
  __esModule: true,
  default: jest.fn(() => Promise.resolve({ success: true })),
}));

// react-native-geolocation-service and react-native-maps touch native modules
// on load. Stub them cleanly for Jest environment.
jest.mock('react-native-geolocation-service', () => ({
  __esModule: true,
  default: {
    requestAuthorization: jest.fn(() => Promise.resolve('granted')),
    getCurrentPosition: jest.fn(cb =>
      cb({
        coords: {
          latitude: 23.8103,
          longitude: 90.4125,
          accuracy: 10,
          altitude: 0,
          heading: 0,
          speed: 0,
        },
        timestamp: Date.now(),
      }),
    ),
    watchPosition: jest.fn(() => 1),
    clearWatch: jest.fn(),
    stopObserving: jest.fn(),
  },
}));

jest.mock('react-native-maps', () => {
  const React = require('react');
  const { View } = require('react-native');
  const MockMapView = React.forwardRef((props, ref) =>
    React.createElement(View, { testID: 'MapView', ...props, ref }, props.children),
  );
  const MockMarker = (props) =>
    React.createElement(View, { testID: 'MapMarker', ...props }, props.children);
  const MockPolyline = (props) =>
    React.createElement(View, { testID: 'MapPolyline', ...props }, props.children);
  return {
    __esModule: true,
    default: MockMapView,
    Marker: MockMarker,
    Polyline: MockPolyline,
    PROVIDER_GOOGLE: 'google',
  };
});
