import { decks } from '../data'
import type { DeckData } from '../model'

export const ingestionService = {
  async loadDeck(uuidOrFile: string | File): Promise<DeckData> {
    if (typeof uuidOrFile !== 'string') {
      if (!/\.pptx$/i.test(uuidOrFile.name))
        throw new Error('Choose a PowerPoint file with the .pptx extension.')
      return structuredClone(decks[0])
    }
    const match = decks.find((deck) => deck.id === uuidOrFile.trim().toLowerCase())
    if (!match)
      throw new Error('No deck matches this source ID. Check the ID or open a deck from Recent files.')
    return structuredClone(match)
  },
}
