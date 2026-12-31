import { NavigationContainer } from '@react-navigation/native'
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs'
import { createNativeStackNavigator } from '@react-navigation/native-stack'
import { Nunito_400Regular, Nunito_700Bold, useFonts as useNunito } from '@expo-google-fonts/nunito'
import { PlusJakartaSans_700Bold, useFonts as useJakarta } from '@expo-google-fonts/plus-jakarta-sans'
import { StatusBar } from 'expo-status-bar'
import { ActivityIndicator, View } from 'react-native'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import {
  HomeScreen,
  LaporanDetailScreen,
  LaporanListScreen,
  LoginScreen,
  MonitoringScreen,
  NotifScreen,
  RppDetailScreen,
  RppListScreen,
  TemaScreen,
  ValidasiScreen,
} from './src/screens'
import { SessionProvider, useSession } from './src/session'
import { colors } from './src/theme'

const Stack = createNativeStackNavigator()
const Tabs = createBottomTabNavigator()

function RoleTabs() {
  const { user } = useSession()
  return (
    <Tabs.Navigator screenOptions={{ headerShown: false, tabBarActiveTintColor: colors.g6, tabBarLabelStyle: { fontFamily: 'Nunito_700Bold', fontSize: 12 }, tabBarIcon: () => null }}>
      <Tabs.Screen name="Beranda" component={HomeScreen} />
      {user?.role === 'admin' || user?.role === 'guru' ? <Tabs.Screen name="Tema" component={TemaScreen} /> : null}
      {user?.role === 'admin' || user?.role === 'guru' ? <Tabs.Screen name="RPP" component={RppListScreen} /> : null}
      {user?.role === 'guru' ? <Tabs.Screen name="Laporan" component={LaporanListScreen} /> : null}
      {user?.role === 'kepala' ? <Tabs.Screen name="Validasi" component={ValidasiScreen} /> : null}
      {user?.role === 'kepala' ? <Tabs.Screen name="Monitoring" component={MonitoringScreen} /> : null}
      <Tabs.Screen name="Notifikasi" component={NotifScreen} />
    </Tabs.Navigator>
  )
}

function Root() {
  const { user, ready } = useSession()
  if (!ready) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.g0 }}>
        <ActivityIndicator color={colors.g6} />
      </View>
    )
  }
  return (
    <Stack.Navigator>
      {user ? (
        <>
          <Stack.Screen name="Main" component={RoleTabs} options={{ headerShown: false }} />
          <Stack.Screen name="RppDetail" component={RppDetailScreen as never} options={{ title: 'Detail RPP' }} />
          <Stack.Screen name="LaporanDetail" component={LaporanDetailScreen as never} options={{ title: 'Detail laporan' }} />
        </>
      ) : (
        <Stack.Screen name="Login" component={LoginScreen} options={{ headerShown: false }} />
      )}
    </Stack.Navigator>
  )
}

export default function App() {
  const [jakarta] = useJakarta({ PlusJakartaSans_700Bold })
  const [nunito] = useNunito({ Nunito_400Regular, Nunito_700Bold })
  if (!jakarta || !nunito) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.g0 }}>
        <ActivityIndicator color={colors.g6} />
      </View>
    )
  }
  return (
    <SafeAreaProvider>
      <SessionProvider>
        <NavigationContainer>
          <Root />
        </NavigationContainer>
        <StatusBar style="dark" />
      </SessionProvider>
    </SafeAreaProvider>
  )
}
