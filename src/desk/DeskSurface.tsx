const WOOD_URL = `${import.meta.env.BASE_URL}art/desk/wood.webp`

/**
 * The desk top: the wood photo, darkened. It reaches far past the 1600×900 scene so it still fills the
 * window once the desk plane is tilted and when the window is wider or taller than 16:9.
 */
export function DeskSurface() {
  return (
    <div
      aria-hidden
      className="absolute"
      style={{
        left: -700,
        top: -900,
        width: 3000,
        height: 2400,
        backgroundColor: '#2a170b',
        backgroundImage: `linear-gradient(rgba(14,7,3,0.5), rgba(14,7,3,0.5)), url("${WOOD_URL}")`,
        backgroundSize: '100% 100%, 3000px 1500px',
        backgroundPosition: 'center, center',
        backgroundRepeat: 'no-repeat, repeat-y',
      }}
    />
  )
}
