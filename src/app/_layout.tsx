import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { SpaceGrotesk_600SemiBold } from '@expo-google-fonts/space-grotesk/600SemiBold';
import { SpaceGrotesk_700Bold } from '@expo-google-fonts/space-grotesk/700Bold';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React from 'react';
import { ActivityIndicator, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppSperre } from '../ui/AppSperre';
import { AppZustandProvider } from '../ui/AppZustand';
import { ErinnerungenPlaner } from '../ui/ErinnerungenPlaner';
import { Knopf, Meldung, T } from '../ui/komponenten';
import { useFarben } from '../ui/theme';

function Laden() {
  const f = useFarben();
  return (
    <View style={{ flex: 1, backgroundColor: f.paper, alignItems: 'center', justifyContent: 'center' }}>
      <ActivityIndicator color={f.ink} accessibilityLabel="Akte wird geöffnet" />
    </View>
  );
}

function Startfehler({ meldung, erneut }: { meldung: string; erneut: () => void }) {
  const f = useFarben();
  return (
    <View style={{ flex: 1, backgroundColor: f.paper, padding: 24, justifyContent: 'center', gap: 16 }}>
      <T art="titel" accessibilityRole="header">
        Die Akte konnte nicht geöffnet werden
      </T>
      <Meldung text={meldung} />
      <T>
        Deine Daten wurden nicht verändert. Bitte versuche es erneut. Wenn der Fehler bleibt, schicke den Text oben an
        den Entwickler.
      </T>
      <Knopf titel="Erneut versuchen" symbol="refresh-cw" onPress={erneut} />
    </View>
  );
}

export default function RootLayout() {
  const f = useFarben();
  const [schriftenGeladen, schriftFehler] = useFonts({
    Inter_400Regular,
    Inter_600SemiBold,
    SpaceGrotesk_600SemiBold,
    SpaceGrotesk_700Bold,
  });
  // Bei einem Schriftfehler weiter mit Systemschrift statt leerem Bildschirm.
  if (!schriftenGeladen && !schriftFehler) return <Laden />;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <StatusBar style={f.dunkel ? 'light' : 'dark'} />
        <AppZustandProvider
          ladeAnzeige={<Laden />}
          fehlerAnzeige={(meldung, erneut) => <Startfehler meldung={meldung} erneut={erneut} />}
        >
          <ErinnerungenPlaner />
          <AppSperre>
            <Stack
              screenOptions={{
                headerStyle: { backgroundColor: f.paper },
                headerTintColor: f.ink,
                headerTitleStyle: { fontFamily: 'SpaceGrotesk_700Bold' },
                contentStyle: { backgroundColor: f.paper },
                headerBackTitle: 'Zurück',
              }}
            >
              <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
              <Stack.Screen name="einrichtung" options={{ headerShown: false, gestureEnabled: false }} />
              <Stack.Screen name="buchung" options={{ presentation: 'modal', title: 'Eintrag' }} />
              <Stack.Screen name="schnell" options={{ title: 'Beleg erfassen' }} />
              <Stack.Screen name="was-fehlt" options={{ title: 'Was fehlt noch?' }} />
              <Stack.Screen name="einkuenfte" options={{ title: 'Einkünfte' }} />
              <Stack.Screen name="arbeitszimmer" options={{ title: 'Homeoffice oder Arbeitszimmer?' }} />
              <Stack.Screen name="bewirtung" options={{ title: 'Bewirtungsbeleg' }} />
              <Stack.Screen name="papierkorb" options={{ title: 'Papierkorb' }} />
              <Stack.Screen name="einstellungen" options={{ title: 'Einstellungen' }} />
              <Stack.Screen name="objekt" options={{ title: 'Objekt' }} />
              <Stack.Screen name="lohnsteuer" options={{ title: 'Lohnsteuerbescheinigung' }} />
              <Stack.Screen name="serien" options={{ title: 'Wiederkehrende Einträge' }} />
              <Stack.Screen name="belege" options={{ title: 'Belege' }} />
              <Stack.Screen name="beleg" options={{ title: 'Beleg' }} />
              <Stack.Screen name="beleg-ansicht" options={{ presentation: 'modal', title: 'Beleg ansehen' }} />
              <Stack.Screen name="beleg-zuordnen" options={{ title: 'Beleg zuordnen' }} />
              <Stack.Screen name="fristen" options={{ title: 'Fristen' }} />
              <Stack.Screen name="wochenmuster" options={{ title: 'Pendler und Homeoffice' }} />
              <Stack.Screen name="rechner" options={{ title: 'Rechner' }} />
              <Stack.Screen name="leitfaden" options={{ title: 'Leitfaden' }} />
              <Stack.Screen name="anlagen" options={{ title: 'Anlagenverzeichnis' }} />
              <Stack.Screen name="jahreswerte" options={{ title: 'Jahreswerte' }} />
              <Stack.Screen name="vorauszahlungen" options={{ title: 'Vorauszahlungen' }} />
              <Stack.Screen name="export" options={{ title: 'Export' }} />
              <Stack.Screen name="kinder" options={{ title: 'Kinder' }} />
              <Stack.Screen name="kapital" options={{ title: 'Kapitalerträge' }} />
              <Stack.Screen name="angaben" options={{ title: 'Persönliche Angaben' }} />
              <Stack.Screen name="lohnfaelle" options={{ title: 'Besondere Lohnfälle' }} />
              <Stack.Screen name="steuer" options={{ title: 'Steuerberechnung' }} />
              <Stack.Screen name="gesperrt" options={{ presentation: 'fullScreenModal', headerShown: false, gestureEnabled: false, animation: 'none' }} />
            </Stack>
          </AppSperre>
        </AppZustandProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
