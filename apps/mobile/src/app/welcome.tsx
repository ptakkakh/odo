import { router } from 'expo-router'

import { Intro } from '@/snitch/Intro'

export default function Welcome() {
  return <Intro onFinish={() => router.replace('/')} />
}
