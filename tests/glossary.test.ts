import { describe, expect, it } from 'vitest'
import { GLOSSARY_ENTRIES, getGlossaryEntryById, segmentGlossaryText } from '~/models/glossary'
import { openfold3Model } from '~/models/openfold3'

describe('glossary', () => {
  it('prefers longest match first (AdaLN-Zero over AdaLN, ipTM over pTM)', () => {
    const adalnSegments = segmentGlossaryText('Uses AdaLN-Zero and AdaLN conditioning.')
    const adalnEntries = adalnSegments.filter(s => s.entry).map(s => s.entry?.id)
    expect(adalnEntries).toEqual(['adaln-zero', 'adaln'])

    const tmSegments = segmentGlossaryText('Rank with 0.8·ipTM + 0.2·pTM.')
    const tmEntries = tmSegments.filter(s => s.entry).map(s => s.entry?.id)
    expect(tmEntries).toEqual(['iptm', 'ptm'])
  })

  it('respects word boundaries so compound identifiers do not false-match', () => {
    const msaSegs = segmentGlossaryText('MSAModule processes the MSA tensor.')
    const msaMatched = msaSegs.filter(s => s.entry).map(s => s.text)
    expect(msaMatched).toEqual(['MSA'])

    const spaceSegs = segmentGlossaryText('SPACE is not PAE.')
    const spaceMatched = spaceSegs.filter(s => s.entry).map(s => s.text)
    expect(spaceMatched).toEqual(['PAE'])

    const swigluSegs = segmentGlossaryText('SwiGLUTransition implements SwiGLU.')
    const swigluMatched = swigluSegs.filter(s => s.entry).map(s => s.text)
    expect(swigluMatched).toEqual(['SwiGLU'])
  })

  it('respects onlyFirst: true (default) vs onlyFirst: false', () => {
    const text = 'MSA feeds OPM, and MSA is subsampled before MSA rows.'

    const firstOnly = segmentGlossaryText(text)
    expect(firstOnly.filter(s => s.entry?.id === 'msa')).toHaveLength(1)
    expect(firstOnly.filter(s => s.entry?.id === 'opm')).toHaveLength(1)

    const allMatches = segmentGlossaryText(text, { onlyFirst: false })
    expect(allMatches.filter(s => s.entry?.id === 'msa')).toHaveLength(3)
    expect(allMatches.filter(s => s.entry?.id === 'opm')).toHaveLength(1)
  })

  it('matches SE(3), lDDT-Cα, and Distogram cleanly', () => {
    const se3Segs = segmentGlossaryText('Random rotations give SE(3) equivariance.')
    expect(se3Segs.filter(s => s.entry?.id === 'se3').map(s => s.text)).toEqual(['SE(3)'])

    const lddtSegs = segmentGlossaryText('Based on lDDT-Cα accuracy.')
    expect(lddtSegs.filter(s => s.entry?.id === 'lddt-ca').map(s => s.text)).toEqual(['lDDT-Cα'])

    const distoSegs = segmentGlossaryText(
      'Distogram heads supervise pair features with distograms.'
    )
    expect(distoSegs.filter(s => s.entry?.id === 'distogram').map(s => s.text)).toEqual([
      'Distogram',
    ])
  })

  it('resolves entries by id via getGlossaryEntryById', () => {
    expect(getGlossaryEntryById('swiglu')?.fullName).toBe('Swish-Gated Linear Unit')
    expect(getGlossaryEntryById('distogram')?.visual).toBe('distogram-diagram')
    expect(getGlossaryEntryById('does-not-exist')).toBeNull()
  })

  it('has valid relatedTerms and usedInBlockIds references across all entries', () => {
    const validBlockIds = new Set(openfold3Model.blocks.map(b => b.id))

    for (const entry of GLOSSARY_ENTRIES) {
      for (const relId of entry.relatedTerms ?? []) {
        expect(
          getGlossaryEntryById(relId),
          `Missing relatedTerm ${relId} on ${entry.id}`
        ).not.toBeNull()
      }
      for (const blockId of entry.usedInBlockIds ?? []) {
        expect(validBlockIds.has(blockId), `Unknown blockId ${blockId} on ${entry.id}`).toBe(true)
      }
    }
  })
})
