// How a case's solution file is written: base64 of its JSON. Nobody reads it by accident, in the network tab
// or a search of the files, but it isn't secret: a player may give up on any case, so the game has to be able
// to open it without the answer.
import type { CaseSolution } from '../case/types.ts'

export function encodeSolution(solution: CaseSolution): string {
  let binary = ''
  for (const byte of new TextEncoder().encode(JSON.stringify(solution)))
    binary += String.fromCharCode(byte)
  return btoa(binary)
}

export function decodeSolution(text: string): CaseSolution {
  const bytes = Uint8Array.from(atob(text.trim()), (c) => c.charCodeAt(0))
  return JSON.parse(new TextDecoder().decode(bytes)) as CaseSolution
}
