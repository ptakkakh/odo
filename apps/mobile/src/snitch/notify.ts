// The alarm on this phone. While the app is open it polls every 3 s and
// raises a local notification on the lock-screen channel; the Worker's FCM
// push covers a closed app on phones with Google Play. A notification only
// opens the app: it never carries a link or a transfer.
import * as Haptics from 'expo-haptics'
import * as Notifications from 'expo-notifications'
import { AndroidImportance, AndroidNotificationVisibility } from 'expo-notifications'

export const ALARMS = 'alarms'

export async function setUpNotifications(): Promise<void> {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
  })
  await Notifications.setNotificationChannelAsync(ALARMS, {
    name: 'Theft alarms',
    importance: AndroidImportance.MAX,
    lockscreenVisibility: AndroidNotificationVisibility.PUBLIC,
    vibrationPattern: [0, 400, 150, 400, 150, 400],
    lightColor: '#B8321A',
    bypassDnd: true,
  })
}

export async function askPermission(): Promise<boolean> {
  const now = await Notifications.getPermissionsAsync()
  if (now.granted) return true
  return (await Notifications.requestPermissionsAsync()).granted
}

export async function notifyUsed(no: string, spot: string, hhmm: string, address: string, drill: boolean) {
  await Notifications.scheduleNotificationAsync({
    identifier: `used-${address}`,
    content: {
      title: `${drill ? 'DRILL · ' : ''}Canary No. ${no} was used at ${hhmm}`,
      body: `Someone has the fake backup from: ${spot}. Open Snitchword.`,
      data: { url: `/alarm/${address}` },
      color: '#B8321A',
      priority: Notifications.AndroidNotificationPriority.MAX,
    },
    trigger: { channelId: ALARMS },
  })
  await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)
}

export function routeFor(response: Notifications.NotificationResponse): string | null {
  const url = response.notification.request.content.data?.url
  return typeof url === 'string' && url.startsWith('/') ? url : null
}
