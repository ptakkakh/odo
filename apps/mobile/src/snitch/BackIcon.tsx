import Svg, { Path } from 'react-native-svg'

import { C } from './theme'

export function BackIcon() {
  return (
    <Svg width={22} height={22} viewBox="0 0 22 22">
      <Path
        d="M14 5L8 11L14 17"
        fill="none"
        stroke={C.text}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  )
}
