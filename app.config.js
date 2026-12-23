/**
 * Zwei Versionen aus einem Code (Oli 23.12.2026): Mit EXPO_PUBLIC_VARIANTE=belege entsteht die schlanke,
 * kostenlose Beleg-App als eigene App (eigener Name und eigene Bundle-ID), sonst die Vollversion aus app.json.
 */
module.exports = ({ config }) => {
  if (process.env.EXPO_PUBLIC_VARIANTE !== 'belege') return config;
  return {
    ...config,
    name: 'Steuerakte Belege',
    ios: { ...config.ios, bundleIdentifier: 'de.steuerakte.belege' },
    android: { ...config.android, package: 'de.steuerakte.belege' },
  };
};
