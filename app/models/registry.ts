import type { FoldingModelSpec } from '~/types/architecture'
import { boltz2Model } from './boltz2'
import { esmfoldModel } from './esmfold'
import { openfold3Model } from './openfold3'
import { protenixModel } from './protenix'
import { simplefold2Model } from './simplefold2'

export const MODELS: FoldingModelSpec[] = [
  openfold3Model,
  protenixModel,
  boltz2Model,
  esmfoldModel,
  simplefold2Model,
]

export const DEFAULT_MODEL: FoldingModelSpec =
  MODELS.find(model => model.status === 'available') ?? MODELS[0]!

export function getModelById(id: string): FoldingModelSpec | undefined {
  return MODELS.find(model => model.id === id)
}
