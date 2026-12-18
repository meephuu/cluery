import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import type { EvidenceItem } from '../case/types'
import { EvidenceContent } from './Evidence'

const BAG: EvidenceItem = {
  id: 'bag-sticker-scrap',
  title: 'Scrap of yellow vinyl sticker',
  kind: 'bag',
  body: 'Torn off a vehicle.',
  src: 'cases/x/evidence/04-bag-sticker-scrap.svg',
  tag: { found: 'Lantern Alley', foundAt: '01:10, 4 January 2027', baggedBy: 'PC Owen Brack' },
}

/** Whether `text` is on the side facing up (the other side is aria-hidden while it is down). */
const faceUp = (text: string) => !screen.getByText(text).closest('[aria-hidden="true"]')

const PHOTO: EvidenceItem = {
  id: 'cctv-still',
  title: 'Canal St bridge camera, 23:53',
  kind: 'image',
  src: 'cases/x/evidence/05-cctv-still.svg',
  body: 'Plate too blurred to read.',
}

describe('EvidenceContent', () => {
  it('shows a bagged item, and its tag and note once turned over', async () => {
    const user = userEvent.setup()
    render(<EvidenceContent item={BAG} number={4} caseNumber={1} />)
    expect(screen.getByRole('img', { name: 'Scrap of yellow vinyl sticker' })).toBeVisible()
    // The tag is on the back: hidden until the bag is turned over.
    expect(faceUp('PC Owen Brack')).toBe(false)

    await user.click(screen.getByRole('button', { name: 'Turn it over: read the tag' }))
    for (const text of [
      'Case #001',
      '04',
      'Lantern Alley',
      '01:10, 4 January 2027',
      'PC Owen Brack',
      'Torn off a vehicle.',
    ]) {
      expect(faceUp(text), text).toBe(true)
    }
    expect(screen.queryByRole('img', { name: 'Scrap of yellow vinyl sticker' })).toBeNull()

    await user.click(screen.getByRole('button', { name: 'Turn it back over' }))
    expect(screen.getByRole('img', { name: 'Scrap of yellow vinyl sticker' })).toBeVisible()
  })

  it('draws a placeholder for an item with no picture yet', () => {
    render(<EvidenceContent item={{ ...BAG, src: undefined }} number={4} caseNumber={1} />)
    expect(
      screen.getByRole('img', { name: 'Scrap of yellow vinyl sticker (no picture yet)' }),
    ).toBeVisible()
  })

  it('captions a photo in ink, with notes on the back', async () => {
    const user = userEvent.setup()
    render(<EvidenceContent item={PHOTO} number={5} caseNumber={1} />)
    expect(screen.getByRole('img', { name: 'Canal St bridge camera, 23:53' })).toBeVisible()
    expect(screen.getByRole('figure')).toHaveTextContent('Canal St bridge camera, 23:53')
    expect(faceUp('Plate too blurred to read.')).toBe(false)
    await user.click(screen.getByRole('button', { name: 'Turn it over: read the back' }))
    expect(faceUp('Plate too blurred to read.')).toBe(true)
  })

  it("doesn't offer to turn over a photo with nothing on the back", () => {
    render(<EvidenceContent item={{ ...PHOTO, body: undefined }} number={5} caseNumber={1} />)
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('types out a paper with its enclosure number', () => {
    render(
      <EvidenceContent
        item={{ id: 'statement', title: 'Statement', kind: 'text', body: 'Green. **A van.**' }}
        number={2}
        caseNumber={1}
      />,
    )
    expect(screen.getByRole('heading', { name: 'Statement' })).toBeVisible()
    expect(screen.getByText('Enclosure 02')).toBeVisible()
    expect(screen.getByText('A van.')).toBeVisible()
  })
})
