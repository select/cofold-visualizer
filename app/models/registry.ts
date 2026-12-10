import type { FoldingModelSpec } from '~/types/architecture'
import { boltz2Model } from './boltz2'
import { esmfoldModel } from './esmfold'
import { openfold2Model } from './openfold2'
import { openfold3Model } from './openfold3'
import { protenixModel } from './protenix'
import { simplefold2Model } from './simplefold2'

export const MODELS: FoldingModelSpec[] = [
  openfold3Model,
  openfold2Model,
  protenixModel,
  boltz2Model,
  esmfoldModel,
  simplefold2Model,
]

export const DEFAULT_MODEL: FoldingModelSpec =
  MODELS.find(model => model.status === 'available') ?? MODELS[0]!

const MODEL_SLUGS: Record<string, string> = {
  openfold3: 'openfold-3',
  openfold2: 'openfold-2',
  protenix: 'protenix',
  boltz2: 'boltz-2',
  esmfold: 'esmfold',
  simplefold2: 'simplefold-2',
}

const SLUG_ALIASES: Record<string, string> = {
  of3: 'openfold3',
  of2: 'openfold2',
  af2: 'openfold2',
  openfold: 'openfold2',
  boltz: 'boltz2',
  simplefold: 'simplefold2',
}

export function toKebabSlug(id: string): string {
  return id
    .replace(/([a-z])([A-Z])/g, '$1-$2')
    .replace(/([a-zA-Z])(\d+)/g, '$1-$2')
    .replace(/[_\s]+/g, '-')
    .toLowerCase()
}

export function getModelSlug(id: string): string {
  return MODEL_SLUGS[id] ?? toKebabSlug(id)
}

export function getModelById(id: string): FoldingModelSpec | undefined {
  return MODELS.find(model => model.id === id)
}

export function getModelBySlug(slug: string): FoldingModelSpec | undefined {
  const normalized = slug.trim().toLowerCase()
  if (!normalized) return undefined

  const aliasedId = SLUG_ALIASES[normalized]
  if (aliasedId) {
    return getModelById(aliasedId)
  }

  return MODELS.find(
    model => getModelSlug(model.id) === normalized || model.id.toLowerCase() === normalized
  )
}
