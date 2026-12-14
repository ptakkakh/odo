import { Text as NativeText, TextInput as NativeTextInput } from 'react-native'
import type { TextProps, TextInputProps } from 'react-native'

import { F } from './theme'

const font = { fontFamily: F.ui }

export function Text({ style, ...props }: TextProps) {
  return <NativeText {...props} style={[font, style]} />
}

export function TextInput({ style, ...props }: TextInputProps) {
  return <NativeTextInput {...props} style={[font, style]} />
}
