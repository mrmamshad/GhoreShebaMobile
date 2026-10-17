const { getDefaultConfig, mergeConfig } = require('@react-native/metro-config');

/**
 * Metro configuration
 * https://reactnative.dev/docs/metro
 *
 * @type {import('@react-native/metro-config').MetroConfig}
 */
const config = {
  resolver: {
    // Required by @react-native-firebase/app 25.x which ships subpath
    // "exports" in its package.json. Without this flag Metro cannot
    // resolve internal deep imports like
    // "@react-native-firebase/app/dist/module/internal" that the
    // messaging module reaches into, and startup fails with an
    // "unable to resolve module" error.
    unstable_enablePackageExports: true,
  },
};

module.exports = mergeConfig(getDefaultConfig(__dirname), config);
