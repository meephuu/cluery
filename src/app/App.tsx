import { MotionConfig } from 'motion/react'
import { Desk } from '../desk/Desk'
import { BiggerScreen } from './BiggerScreen'

export default function App() {
  return (
    // "user": animations follow the player's prefers-reduced-motion setting.
    <MotionConfig reducedMotion="user">
      <BiggerScreen>
        <Desk />
      </BiggerScreen>
    </MotionConfig>
  )
}
