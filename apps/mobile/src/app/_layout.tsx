import '../global.css'

import { AtkinsonHyperlegibleMono_400Regular } from '@expo-google-fonts/atkinson-hyperlegible-mono'
import { AtkinsonHyperlegibleNext_400Regular, AtkinsonHyperlegibleNext_700Bold } from '@expo-google-fonts/atkinson-hyperlegible-next'
import { BigShouldersDisplay_800ExtraBold } from '@expo-google-fonts/big-shoulders-display'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useFonts } from 'expo-font'
import * as Notifications from 'expo-notifications'
import { router, Stack } from 'expo-router'
import * as SplashScreen from 'expo-splash-screen'
import { StatusBar } from 'expo-status-bar'
import { useEffect } from 'react'
import { View } from 'react-native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'

import { routeFor, setUpNotifications } from '@/snitch/notify'
import { C } from '@/snitch/theme'
import { WalletProvider } from '@/snitch/wallet'

void SplashScreen.preventAutoHideAsync()
const queryClient = new QueryClient({ defaultOptions: { queries: { retry: 1, staleTime: 2000 } } })

export default function Layout() {
  const [loaded] = useFonts({
    AtkinsonHyperlegibleNext_400Regular,
    AtkinsonHyperlegibleNext_700Bold,
    BigShouldersDisplay_800ExtraBold,
    AtkinsonHyperlegibleMono_400Regular,
  })

  useEffect(() => {
    void setUpNotifications()
    const sub = Notifications.addNotificationResponseReceivedListener((r) => {
      const to = routeFor(r)
      if (to) router.push(to as never)
    })
    return () => sub.remove()
  }, [])

  useEffect(() => {
    if (loaded) void SplashScreen.hideAsync()
  }, [loaded])

  if (!loaded) return <View style={{ flex: 1, backgroundColor: C.coal }} />

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: C.coal }}>
      <QueryClientProvider client={queryClient}>
        <WalletProvider>
          <StatusBar style="light" />
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.coal }, animation: 'fade' }} />
        </WalletProvider>
      </QueryClientProvider>
    </GestureHandlerRootView>
  )
}
