// Metro-Konfiguration. Nur für die Web-Vorschau nötig: expo-sqlite braucht im
// Browser WebAssembly und die Header für SharedArrayBuffer. Auf iPhone und
// Android (Expo Go) ändert das nichts.
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

config.resolver.assetExts.push('wasm');

config.server.enhanceMiddleware = (middleware) => (req, res, next) => {
  res.setHeader('Cross-Origin-Embedder-Policy', 'credentialless');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  middleware(req, res, next);
};

module.exports = config;
