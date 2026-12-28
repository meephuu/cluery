import { MotionConfig } from 'motion/react'
import { Desk } from '../desk/Desk'
import { DevCasePicker } from '../dev/DevCasePicker'
import { BiggerScreen } from './BiggerScreen'

/** The dev server's case picker: left out of production builds, and out of unit tests. */
const SHOW_DEV_PICKER = import.meta.env.DEV && import.meta.env.MODE !== 'test'

export default function App() {
  return (
    // "user": animations follow the player's prefers-reduced-motion setting.
    <MotionConfig reducedMotion="user">
      <BiggerScreen>
        <Desk />
        {SHOW_DEV_PICKER && <DevCasePicker />}
      </BiggerScreen>
    </MotionConfig>
  )
}
