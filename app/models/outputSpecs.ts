import type { KnownOutputId, OutputId, OutputSpec } from '~/types/architecture'

export const OUTPUT_SPECS: Record<KnownOutputId, OutputSpec> = {
  'cif-structure': {
    id: 'cif-structure',
    label: 'Predicted 3D Structure (.cif)',
    subtitle: 'All-atom 3D biomolecular coordinates exported in mmCIF format',
    color: '#ea580c',
    formatBadge: 'mmCIF (.cif)',
    description:
      'Final all-atom 3D coordinates [N_atom, 3] sampled by the 200-step EDM Diffusion module and written as standard mmCIF atomic records (polymer chains, nucleic acids, ions, and small-molecule ligands) with per-atom B-factor columns populated from pLDDT.',
    sourceBlockIds: ['denoised-coords'],
  },
  'confidence-scores': {
    id: 'confidence-scores',
    label: 'Confidence Metrics (pLDDT / PAE)',
    subtitle: 'Per-residue pLDDT profile, pairwise PAE/PDE matrices & pTM/ipTM ranking',
    color: '#ea580c',
    formatBadge: 'JSON (.json)',
    description:
      'Calibrated structure confidence outputs predicted by the 4-block Auxiliary Pairformer and Confidence Heads: per-atom/per-residue pLDDT (0–100), pairwise Predicted Aligned Error (PAE), Predicted Distance Error (PDE), and sample ranking score (0.2·pTM + 0.8·ipTM).',
    sourceBlockIds: ['confidence-outputs'],
    references: [
      {
        label: 'EMBL-EBI AlphaFold Training — pLDDT: Understanding local confidence',
        url: 'https://www.ebi.ac.uk/training/online/courses/alphafold/inputs-and-outputs/evaluating-alphafolds-predicted-structures-using-confidence-scores/plddt-understanding-local-confidence/',
      },
    ],
  },
  'affinity-scores': {
    id: 'affinity-scores',
    label: 'Binding Affinity (IC50 / P_bind)',
    subtitle: 'Small-molecule binder probability & MW-calibrated log10(IC50) in µM',
    color: '#059669',
    formatBadge: 'JSON (.json)',
    description:
      'Predicted by Boltz-2’s 2-model ensemble AffinityModule over the protein–ligand interface of the top-ipTM complex: outputs both binary binder probability (affinity_probability_binary ∈ [0, 1]) and molecular-weight calibrated potency (affinity_pred_value = log10(IC50 / µM)) saved to affinity_<id>.json.',
    sourceBlockIds: ['affinity-module'],
    references: [
      {
        label: 'Boltz-2: Towards Accurate and Fast Binding Affinity Prediction',
        url: 'https://doi.org/10.1101/2025.06.14.659707',
      },
    ],
  },
}

export function getOutputSpecById(id: OutputId): OutputSpec | null {
  return (OUTPUT_SPECS as Record<string, OutputSpec>)[id] ?? null
}
