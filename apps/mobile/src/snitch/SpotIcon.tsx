import Svg, { Path } from 'react-native-svg'
import type { SpotId } from './spots'
import { C } from './theme'
const paths: Record<SpotId, string> = {
  gallery: 'M3 4h18v16H3zM3 17l6-6 5 5 3-3 4 4M15 8h1',
  notes: 'M5 3h14v14l-4 4H5zM9 8h6M9 12h6M9 16h3',
  email: 'M2 5h20v14H2zM2 6l10 7L22 6',
  messenger: 'M2 11L22 3l-5 18-6-6 5-6-8 5z',
  cloud: 'M6 19a5 5 0 0 1-1-10 7 7 0 0 1 14 1 4.5 4.5 0 0 1-1 9z',
  computer: 'M3 4h18v13H3zM12 17v4M8 21h8',
  paper: 'M5 3h9l5 5v13H5zM14 3v6h5M9 13h6M9 17h4',
}
export function SpotIcon({ id }: { id: SpotId }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24">
      <Path d={paths[id]} stroke={C.text} strokeWidth={1.7} strokeLinejoin="round" strokeLinecap="round" fill="none" />
    </Svg>
  )
}
