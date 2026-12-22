// Sentry's Metro config: Expo's defaults plus debug IDs, so crash reports can be matched to
// source maps once they are uploaded.
const { getSentryExpoConfig } = require('@sentry/react-native/metro');

module.exports = getSentryExpoConfig(__dirname);
