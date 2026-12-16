import { MotionConfig } from 'motion/react'
import { Desk } from '../desk/Desk'

export default function App() {
  return (
    // "user": animations follow the player's prefers-reduced-motion setting.
    <MotionConfig reducedMotion="user">
      <Desk />
    </MotionConfig>
  )
}
