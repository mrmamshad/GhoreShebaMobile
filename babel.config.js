module.exports = {
  presets: ['module:@react-native/babel-preset'],
  plugins: [
    [
      'module-resolver',
      {
        root: ['./src'],
        alias: {
          '@': './src',
          '@app': './src/app',
          '@app-config': './src/config',
          '@api': './src/api',
          '@components': './src/components',
          '@context': './src/context',
          '@features': './src/features',
          '@navigation': './src/navigation',
          '@shared': './src/shared',
          '@screens': './src/screens',
          '@services': './src/services',
          '@theme': './src/theme',
          '@app-types': './src/types',
          '@i18n': './src/i18n',
        },
      },
    ],
  ],
};
