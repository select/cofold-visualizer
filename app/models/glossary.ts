import type { SubcomponentVisualKind } from '~/types/architecture'

export type GlossaryCategory = 'architecture' | 'math' | 'metrics' | 'biology' | 'systems'

export interface GlossaryEntry {
  id: string
  term: string
  aliases?: string[]
  fullName: string
  category: GlossaryCategory
  summary: string
  whyItMatters?: string
  formula?: string
  visual?: SubcomponentVisualKind
  visualActiveKey?: string
  relatedTerms?: string[]
  usedInBlockIds?: string[]
  references?: Array<{ label: string; url: string }>
}

const REF = {
  edm: {
    label:
      'Karras et al. (2022) — Elucidating the Design Space of Diffusion-Based Generative Models (EDM)',
    url: 'https://arxiv.org/abs/2206.00364',
  },
  dit: {
    label: 'Peebles & Xie (2023) — Scalable Diffusion Models with Transformers (DiT)',
    url: 'https://arxiv.org/abs/2212.09748',
  },
  swiglu: {
    label: 'Shazeer (2020) — GLU Variants Improve Transformer',
    url: 'https://arxiv.org/abs/2002.05202',
  },
  silu: {
    label:
      'Elfwing et al. (2018) — Sigmoid-Weighted Linear Units for Neural Network Function Approximation',
    url: 'https://arxiv.org/abs/1702.03118',
  },
  layernorm: {
    label: 'Ba, Kiros & Hinton (2016) — Layer Normalization',
    url: 'https://arxiv.org/abs/1607.06450',
  },
  attention: {
    label: 'Vaswani et al. (2017) — Attention Is All You Need',
    url: 'https://arxiv.org/abs/1706.03762',
  },
  af3: {
    label:
      'Abramson et al. (2024) — Accurate structure prediction of biomolecular interactions with AlphaFold 3',
    url: 'https://www.nature.com/articles/s41586-024-07487-w',
  },
  af2: {
    label: 'Jumper et al. (2021) — Highly accurate protein structure prediction with AlphaFold',
    url: 'https://www.nature.com/articles/s41586-021-03819-2',
  },
  af1: {
    label:
      'Senior et al. (2020) — Improved protein structure prediction using potentials from deep learning',
    url: 'https://www.nature.com/articles/s41586-019-1923-7',
  },
  ebiPlddt: {
    label: 'EMBL-EBI AlphaFold Training — pLDDT: Understanding local confidence',
    url: 'https://www.ebi.ac.uk/training/online/courses/alphafold/inputs-and-outputs/evaluating-alphafolds-predicted-structures-using-confidence-scores/plddt-understanding-local-confidence/',
  },
  ebiPae: {
    label: 'EMBL-EBI AlphaFold Training — PAE: A measure of global confidence',
    url: 'https://www.ebi.ac.uk/training/online/courses/alphafold/inputs-and-outputs/evaluating-alphafolds-predicted-structures-using-confidence-scores/pae-a-measure-of-global-confidence-in-alphafold-predictions/',
  },
  lddt: {
    label:
      'Mariani et al. (2013) — lDDT: a local superposition-free score for comparing protein structures',
    url: 'https://doi.org/10.1093/bioinformatics/btt473',
  },
  tmScore: {
    label:
      'Zhang & Skolnick (2004) — Scoring function for automated assessment of protein structure template quality',
    url: 'https://doi.org/10.1002/prot.20264',
  },
  afMultimer: {
    label: 'Evans et al. (2021) — Protein complex prediction with AlphaFold-Multimer',
    url: 'https://doi.org/10.1101/2021.10.04.463034',
  },
  of3: {
    label: 'OpenFold3 Technical Report',
    url: 'https://portal.openfold.omsf.io/reports/of3p2_technical_report.pdf',
  },
  triton: {
    label:
      'Tillet et al. (2019) — Triton: An Intermediate Language and Compiler for Tiled Neural Network Computations',
    url: 'https://doi.org/10.1145/3315508.3329973',
  },
  smiles: {
    label: 'Weininger (1988) — SMILES, a chemical language and information system',
    url: 'https://doi.org/10.1021/ci00057a005',
  },
  mmcif: {
    label: 'wwPDB — PDBx/mmCIF Dictionary & Resources',
    url: 'https://mmcif.wwpdb.org/',
  },
  rdkit: {
    label: 'RDKit Documentation',
    url: 'https://www.rdkit.org/docs/',
  },
} satisfies Record<string, { label: string; url: string }>

export const GLOSSARY_ENTRIES: GlossaryEntry[] = [
  {
    id: 'swiglu',
    term: 'SwiGLU',
    fullName: 'Swish-Gated Linear Unit',
    category: 'architecture',
    summary:
      'Feed-forward transition block that splits an input into two parallel bias-free linear projections, passes one branch through the SiLU (Swish) activation, and multiplies them elementwise before projecting back to the model dimension.',
    whyItMatters:
      'OpenFold3 replaces standard ReLU/GELU MLPs with SwiGLU across Pairformer, MSA Module, Template Stack, and Diffusion because multiplicative gating provides smoother gradients and stronger feature interaction per parameter.',
    formula: 'SwiGLU(x) = (SiLU(x W_a) ⊙ (x W_b)) W_out',
    visual: 'swiglu-gate-diagram',
    relatedTerms: ['silu', 'ffn', 'mlp', 'linear-no-bias'],
    usedInBlockIds: [
      'pairformer-pair',
      'pairformer-single',
      'msa-stack',
      'template-embedder',
      'diffusion-transformer',
    ],
    references: [REF.swiglu, REF.af3],
  },
  {
    id: 'silu',
    term: 'SiLU',
    fullName: 'Sigmoid Linear Unit (Swish)',
    category: 'math',
    summary:
      'Smooth, non-monotonic activation function that multiplies the input by its own sigmoid σ(x). Unlike ReLU, it has non-zero gradients for slightly negative values and avoids hard kinks at zero.',
    whyItMatters:
      'SiLU acts as the smooth gating non-linearity inside every SwiGLU feed-forward block in OpenFold3.',
    formula: 'SiLU(x) = x · σ(x) = x / (1 + e⁻ˣ)',
    visual: 'swiglu-gate-diagram',
    relatedTerms: ['swiglu', 'ffn'],
    usedInBlockIds: ['pairformer-pair', 'pairformer-single', 'diffusion-transformer'],
    references: [REF.silu, REF.swiglu],
  },
  {
    id: 'adaln-zero',
    term: 'AdaLN-Zero',
    fullName: 'Adaptive LayerNorm with Zero/Negative-Bias Gate',
    category: 'architecture',
    summary:
      'Conditioned normalization paired with a residual output gate initialized near zero (via negative bias b_init = −2.0 in OpenFold3). At initialization, the block acts as a near-identity residual connection and gradually learns how strongly to inject updates.',
    whyItMatters:
      'Prevents early diffusion gradients from destabilizing the noisy 3D coordinate trajectory across the 24-block DiffusionTransformer.',
    formula: 'y = x + σ(W_g s + b_init) ⊙ f(AdaLN(x, s))',
    visual: 'layernorm-variants',
    visualActiveKey: 'conditioned-transition',
    relatedTerms: ['adaln', 'layernorm', 'dit', 'swiglu'],
    usedInBlockIds: ['diffusion-transformer', 'atom-attn-encoder-diff', 'atom-attn-decoder'],
    references: [REF.dit, REF.af3],
  },
  {
    id: 'adaln',
    term: 'AdaLN',
    fullName: 'Adaptive Layer Normalization',
    category: 'architecture',
    summary:
      'Normalization layer whose scale and shift parameters are predicted dynamically from a conditioning vector s (carrying trunk features and the diffusion noise embedding) rather than learned as fixed static parameters.',
    whyItMatters:
      'Lets the exact same DiffusionTransformer and local atom attention weights adapt their behavior across 5 orders of magnitude of noise level t.',
    formula: 'AdaLN(a, s) = σ(W_g LN_scale(s)) ⊙ LN_no_affine(a) + W_b LN_scale(s)',
    visual: 'layernorm-variants',
    visualActiveKey: 'adaptive-layer-norm',
    relatedTerms: ['adaln-zero', 'layernorm', 'dit', 'edm'],
    usedInBlockIds: ['diffusion-transformer', 'atom-attn-encoder-diff', 'atom-attn-decoder'],
    references: [REF.dit, REF.af3],
  },
  {
    id: 'layernorm',
    term: 'LayerNorm',
    aliases: ['LN'],
    fullName: 'Layer Normalization',
    category: 'architecture',
    summary:
      'Normalizes activations across the channel dimension of each token or atom to zero mean and unit variance, optionally applying learned per-channel scale γ and offset β.',
    whyItMatters:
      'OpenFold3 uses 6 distinct LayerNorm patterns and explicitly upcasts BF16/FP16 activations to FP32 inside LayerNorm to preserve numerical stability.',
    formula: 'y = γ ⊙ ((x − μ) / √(σ² + ε)) + β',
    visual: 'layernorm-variants',
    visualActiveKey: 'layer-norm',
    relatedTerms: ['adaln', 'adaln-zero', 'fp32', 'triton'],
    usedInBlockIds: [
      'trunk-recycle-gate',
      'pairformer-pair',
      'pairformer-single',
      'msa-stack',
      'template-embedder',
    ],
    references: [REF.layernorm, REF.of3],
  },
  {
    id: 'linear-no-bias',
    term: 'LinearNoBias',
    fullName: 'Bias-Free Linear Projection',
    category: 'architecture',
    summary:
      'Standard matrix multiplication y = x Wᵀ without an additive bias vector. Removing redundant biases avoids parameter bloat and prevents shift interference right before or after normalization layers.',
    whyItMatters:
      'Used throughout AttentionPairBias, SwiGLU, OuterProductMean, and InputEmbedderAllAtom as the default linear building block in AlphaFold 3 / OpenFold3.',
    formula: 'y = x Wᵀ',
    relatedTerms: ['qkv', 'swiglu', 'layernorm'],
    usedInBlockIds: ['s-init', 'pairformer-single', 'pairformer-pair', 'msa-stack'],
    references: [REF.af3, REF.af2],
  },
  {
    id: 'qkv',
    term: 'QKV',
    fullName: 'Query, Key, and Value Projections',
    category: 'architecture',
    summary:
      'Three parallel linear projections of normalized token or atom representations into multiple attention heads. Queries (Q) dot-product against Keys (K) to compute attention weights that aggregate Values (V).',
    whyItMatters:
      'Forms the core of Pairformer single attention, DiffusionTransformer global attention, and Sequence-Local Atom Attention.',
    formula: 'Attn(Q, K, V) = softmax(Q Kᵀ / √d_head + bias) V',
    visual: 'qkv-projection-diagram',
    relatedTerms: ['linear-no-bias', 'layernorm', 'dit'],
    usedInBlockIds: [
      'pairformer-single',
      'diffusion-transformer',
      'atom-attn-encoder-init',
      'atom-attn-encoder-diff',
      'atom-attn-decoder',
    ],
    references: [REF.attention],
  },
  {
    id: 'ffn',
    term: 'FFN',
    fullName: 'Feed-Forward Network',
    category: 'architecture',
    summary:
      'Per-token or per-pair non-linear MLP transition applied after attention or triangle updates inside each transformer block to mix channel features.',
    whyItMatters:
      'In OpenFold3, every FFN is implemented as a SwiGLU transition with 4× hidden channel expansion.',
    relatedTerms: ['swiglu', 'mlp', 'silu'],
    usedInBlockIds: ['pairformer-pair', 'pairformer-single', 'diffusion-transformer'],
    references: [REF.attention, REF.swiglu],
  },
  {
    id: 'mlp',
    term: 'MLP',
    fullName: 'Multi-Layer Perceptron',
    category: 'architecture',
    summary:
      'Stack of linear layers interleaved with non-linear activations applied independently to each feature vector.',
    whyItMatters:
      'Classic ReLU/GELU MLPs are upgraded to gated SwiGLU transitions across the OpenFold3 trunk and diffusion modules.',
    relatedTerms: ['ffn', 'swiglu', 'silu'],
    usedInBlockIds: ['pairformer-pair', 'pairformer-single'],
    references: [REF.attention, REF.swiglu],
  },
  {
    id: 'msa',
    term: 'MSA',
    fullName: 'Multiple Sequence Alignment',
    category: 'biology',
    summary:
      'Alignment of evolutionarily related protein or nucleic acid sequences (homologs) against the query sequence. Conserved columns reveal functional constraints, while correlated mutations reveal pairs of residues in 3D contact.',
    whyItMatters:
      'Co-evolutionary signals in the MSA are projected into the 2D pair matrix via Outer Product Mean (OPM) and refined over 4 MSA Module blocks.',
    relatedTerms: ['opm', 'a3m', 'af3'],
    usedInBlockIds: ['input-features', 'msa-embedder', 'msa-stack'],
    references: [REF.af2, REF.af3],
  },
  {
    id: 'opm',
    term: 'OPM',
    fullName: 'Outer Product Mean',
    category: 'architecture',
    summary:
      'Bridges the MSA stack and the 2D pair stack by projecting each MSA position into two low-rank vectors, taking their outer product across residue pairs (i, j), and averaging over all aligned sequences.',
    whyItMatters:
      'Translates co-evolutionary correlations from 1D sequence alignments directly into 2D pairwise contact hypotheses.',
    formula: 'z_ij += W_out( (1 / N_seq) Σ_s a_si ⊗ b_sj )',
    relatedTerms: ['msa', 'trimul', 'triattn'],
    usedInBlockIds: ['msa-stack'],
    references: [REF.af2, REF.af3],
  },
  {
    id: 'trimul',
    term: 'TriMul',
    fullName: 'Triangle Multiplicative Update',
    category: 'architecture',
    summary:
      'Updates each 2D pair edge (i, j) by contracting gated projections over all shared third tokens k—both along Outgoing edges (i, k), (j, k) and Incoming edges (k, i), (k, j).',
    whyItMatters:
      'Enforces 3D geometric triangle-inequality consistency on the 2D pair representation without full O(N³) attention.',
    formula: 'z_ij^{out} += g_ij ⊙ W_o( LN( Σ_k a_ik ⊙ b_jk ) )',
    visual: 'triangle-update-diagram',
    relatedTerms: ['triattn', 'opm', 'triton', 'swiglu'],
    usedInBlockIds: ['template-embedder', 'msa-stack', 'pairformer-pair', 'aux-pairformer'],
    references: [REF.af2, REF.af3],
  },
  {
    id: 'triattn',
    term: 'TriAttn',
    fullName: 'Triangle Attention',
    category: 'architecture',
    summary:
      'Treats the 2D pair matrix [N, N, C_z] as N sequences of length N, running row-wise self-attention (Starting Node) and column-wise self-attention (Ending Node) biased by the third edge z_jk.',
    whyItMatters:
      'Propagates long-range geometric constraints across every triangle of tokens in the Template, MSA, Pairformer, and Confidence stacks.',
    formula: 'Δz_ij = Attn_k( Q_ij, K_ik, V_ik ; bias = b_jk )',
    visual: 'triangle-update-diagram',
    relatedTerms: ['trimul', 'qkv', 'layernorm'],
    usedInBlockIds: ['template-embedder', 'msa-stack', 'pairformer-pair', 'aux-pairformer'],
    references: [REF.af2, REF.af3],
  },
  {
    id: 'relpos',
    term: 'RelPos',
    aliases: ['relpos'],
    fullName: 'Relative Position Encoding',
    category: 'architecture',
    summary:
      'Encodes clipped sequence distance (Δres_ij), token offset (Δtok_ij for multi-atom ligands), same-entity flags, and relative chain IDs (sym_id) between every pair of tokens.',
    whyItMatters:
      'Gives the pair matrix awareness of sequence proximity and chain boundaries without relying on absolute 1D coordinate indices.',
    formula:
      'relpos_ij = concat(one_hot(Δres_ij), one_hot(Δtok_ij), same_entity, one_hot(Δsym_ij))',
    relatedTerms: ['of3', 'af3'],
    usedInBlockIds: ['z-init', 'diffusion-conditioning'],
    references: [REF.af2, REF.af3],
  },
  {
    id: 'edm',
    term: 'EDM',
    fullName: 'Elucidated Diffusion Model (Karras et al.)',
    category: 'math',
    summary:
      'Continuous-noise diffusion framework that uses a log-spaced noise schedule σ(t) and input/output/skip preconditioning scalars (c_in, c_out, c_skip) to keep network activations near unit variance across all noise levels.',
    whyItMatters:
      'Enables OpenFold3 to denoise raw 3D atomic coordinates smoothly from huge global noise (t ≈ 160 Å) down to sub-Ångström bond refinement (t ≈ 0.0004 Å).',
    formula: 'x_denoised = c_skip(t)·x_noisy + c_out(t)·F(c_in(t)·x_noisy, t)',
    visual: 'edm-schedule-curve',
    relatedTerms: ['dit', 'adaln', 'se3'],
    usedInBlockIds: ['diffusion-conditioning', 'diffusion-transformer', 'denoised-coords'],
    references: [REF.edm, REF.af3],
  },
  {
    id: 'dit',
    term: 'DiT',
    fullName: 'Diffusion Transformer',
    category: 'architecture',
    summary:
      '24-block token-level transformer conditioned on trunk representations and the continuous EDM noise embedding via AdaLN and AdaLN-Zero.',
    whyItMatters:
      'Captures global long-range 3D interactions across the entire biomolecular complex at every denoising step.',
    visual: 'edm-schedule-curve',
    relatedTerms: ['edm', 'adaln', 'adaln-zero', 'qkv'],
    usedInBlockIds: ['diffusion-transformer'],
    references: [REF.dit, REF.af3],
  },
  {
    id: 'se3',
    term: 'SE(3)',
    fullName: 'Special Euclidean Group in 3D',
    category: 'math',
    summary:
      'Mathematical group of all 3D rigid-body transformations—rotations SO(3) and translations ℝ³—that preserve Euclidean distances and chirality.',
    whyItMatters:
      'Instead of building complex SE(3)-equivariant neural layers, OpenFold3 achieves orientation invariance by applying random SO(3) rotations and translations (centre_random_augmentation) at every denoising step.',
    formula: 'x_aug = R · (x − x̄) + t_rand,   R ∈ SO(3)',
    relatedTerms: ['ipa', 'edm', 'af2', 'af3'],
    usedInBlockIds: ['diffusion-transformer', 'denoised-coords'],
    references: [REF.af3, REF.af2],
  },
  {
    id: 'ipa',
    term: 'IPA',
    fullName: 'Invariant Point Attention',
    category: 'architecture',
    summary:
      'SE(3)-equivariant attention mechanism introduced in AlphaFold 2 that operates on per-residue rigid backbone frames.',
    whyItMatters:
      'AlphaFold 3 and OpenFold3 replace IPA with all-atom diffusion so arbitrary ligands, nucleic acids, and covalent modifications can be modeled uniformly without fixed residue frames.',
    relatedTerms: ['af2', 'af3', 'se3', 'dit'],
    usedInBlockIds: ['diffusion-transformer'],
    references: [REF.af2, REF.af3],
  },
  {
    id: 'plddt',
    term: 'pLDDT',
    fullName: 'predicted Local Distance Difference Test',
    category: 'metrics',
    summary:
      'Per-atom or per-residue local confidence score on a 0–100 scale. Scores > 90 indicate very high accuracy, 70–90 a confident backbone, and < 50 likely intrinsic disorder or missing structural context.',
    whyItMatters:
      'Unlike AlphaFold 2, OpenFold3 predicts pLDDT at atomic resolution so small-molecule ligands and modified residues receive atom-specific confidence.',
    formula: 'pLDDT_l = 100 · Σ_{b=0}^{49} p_b(l) · (b + 0.5) / 50',
    relatedTerms: ['lddt-ca', 'pae', 'pde', 'idr'],
    usedInBlockIds: ['confidence-outputs'],
    references: [REF.af2, REF.ebiPlddt, REF.lddt],
  },
  {
    id: 'lddt-ca',
    term: 'lDDT-Cα',
    aliases: ['LDDT'],
    fullName: 'Local Distance Difference Test (Cα)',
    category: 'metrics',
    summary:
      'Superposition-free structural accuracy metric measuring the fraction of preserved local inter-atomic distances (within a 15 Å inclusion radius) compared to an experimental reference structure.',
    whyItMatters:
      'pLDDT is trained to predict the lDDT score of each atom/residue, making it robust to domain-level hinge motions.',
    relatedTerms: ['plddt', 'pae', 'pdb'],
    usedInBlockIds: ['confidence-outputs'],
    references: [REF.lddt, REF.af2],
  },
  {
    id: 'pae',
    term: 'PAE',
    fullName: 'Predicted Aligned Error',
    category: 'metrics',
    summary:
      '64-bin pairwise matrix [0, 32 Å] where PAE(i, j) estimates the expected positional error of token j when the predicted structure is aligned on token i.',
    whyItMatters:
      'Low off-diagonal PAE blocks between two domains or chains indicate high confidence in their relative 3D packing and interface orientation.',
    formula: 'PAE_ij = Σ_{b=0}^{63} softmax(W_pae LN(z_ij))_b · c_b',
    relatedTerms: ['pde', 'ptm', 'iptm', 'plddt'],
    usedInBlockIds: ['aux-pairformer', 'confidence-outputs'],
    references: [REF.af2, REF.ebiPae],
  },
  {
    id: 'pde',
    term: 'PDE',
    fullName: 'Predicted Distance Error',
    category: 'metrics',
    summary:
      'Symmetric, alignment-free 64-bin estimate of the pairwise distance error (0–32 Å) between tokens i and j, computed by symmetrizing the confidence pair representation (z_ij + z_ji).',
    whyItMatters:
      'Complements PAE by assessing inter-residue distance accuracy without requiring a reference frame alignment.',
    formula: 'PDE_ij = E[ softmax(W_pde LN(z_ij + z_ji)) ]',
    relatedTerms: ['pae', 'plddt', 'ptm'],
    usedInBlockIds: ['aux-pairformer', 'confidence-outputs'],
    references: [REF.af3, REF.of3],
  },
  {
    id: 'iptm',
    term: 'ipTM',
    fullName: 'interface predicted Template Modeling score',
    category: 'metrics',
    summary:
      'Variant of pTM restricted exclusively to cross-chain token pairs (asym_id_i ≠ asym_id_j), producing a 0–1 score for protein-protein and protein-ligand interface confidence.',
    whyItMatters:
      'OpenFold3 ranks diffusion samples primarily by interface quality using 0.8·ipTM + 0.2·pTM (minus clash/disorder penalties).',
    relatedTerms: ['ptm', 'pae', 'plddt'],
    usedInBlockIds: ['confidence-outputs'],
    references: [REF.afMultimer, REF.af3, REF.tmScore],
  },
  {
    id: 'ptm',
    term: 'pTM',
    fullName: 'predicted Template Modeling score',
    category: 'metrics',
    summary:
      'Global fold confidence score in [0, 1] derived from the 64-bin PAE probability matrix, estimating how well the overall predicted topology matches the true structure.',
    whyItMatters:
      'Unlike strictly local pLDDT, pTM reflects global domain arrangement and overall fold accuracy.',
    formula: 'pTM = max_i (1 / N) Σ_j E[ 1 / (1 + (e_ij / d₀(N))²) ]',
    relatedTerms: ['iptm', 'pae', 'plddt'],
    usedInBlockIds: ['confidence-outputs'],
    references: [REF.tmScore, REF.af2],
  },
  {
    id: 'idr',
    term: 'IDR',
    aliases: ['IDRs'],
    fullName: 'Intrinsically Disordered Region',
    category: 'biology',
    summary:
      'Flexible protein segment that lacks a single stable 3D structure in isolation. IDRs typically appear as extended low-pLDDT (< 50) ribbons unless they fold upon binding a partner.',
    whyItMatters:
      'Helps distinguish genuine structural flexibility from model uncertainty when interpreting low-pLDDT loops.',
    relatedTerms: ['plddt', 'ptm-bio'],
    usedInBlockIds: ['confidence-outputs'],
    references: [REF.ebiPlddt, REF.af3],
  },
  {
    id: 'ptm-bio',
    term: 'PTM',
    fullName: 'Post-Translational Modification',
    category: 'biology',
    summary:
      'Covalent chemical modification of an amino acid after protein synthesis (such as phosphorylation, methylation, or glycosylation) that can alter conformation or binding.',
    whyItMatters:
      'OpenFold3 models covalent modifications explicitly via all-atom tokenization and token_bonds.',
    relatedTerms: ['idr', 'smiles', 'mmcif'],
    usedInBlockIds: ['input-features', 'ref-conformers', 'z-init'],
    references: [REF.af3, REF.of3],
  },
  {
    id: 'mmcif',
    term: 'mmCIF',
    fullName: 'Macromolecular Crystallographic Information File',
    category: 'systems',
    summary:
      'Extensible standard text format used by the Protein Data Bank for 3D biomolecular coordinates, chain metadata, and per-atom B-factor/pLDDT columns.',
    whyItMatters:
      'Replaces the legacy fixed-width PDB format to support large multi-chain complexes, ligands, and OpenFold3 output structures.',
    relatedTerms: ['pdb', 'plddt', 'smiles'],
    usedInBlockIds: ['denoised-coords', 'confidence-outputs'],
    references: [REF.mmcif],
  },
  {
    id: 'smiles',
    term: 'SMILES',
    fullName: 'Simplified Molecular-Input Line-Entry System',
    category: 'biology',
    summary:
      'Compact ASCII line notation that encodes the 2D chemical graph (atoms, bonds, stereochemistry, rings) of a small molecule or ligand.',
    whyItMatters:
      'OpenFold3 parses SMILES strings with RDKit to generate 3D reference conformers and per-atom chemical features.',
    relatedTerms: ['rdkit', 'mmcif'],
    usedInBlockIds: ['input-features', 'ref-conformers'],
    references: [REF.smiles, REF.rdkit],
  },
  {
    id: 'a3m',
    term: 'A3M',
    fullName: 'Aligned FASTA with Lowercase Insertions',
    category: 'biology',
    summary:
      'Compact multiple sequence alignment file format where uppercase characters represent aligned match columns and lowercase characters represent unaligned insertions relative to the query.',
    whyItMatters:
      'Primary input format for evolutionary sequence alignments fed into MSAModuleEmbedder.',
    relatedTerms: ['msa', 'opm'],
    usedInBlockIds: ['input-features', 'msa-embedder'],
    references: [REF.af2],
  },
  {
    id: 'rdkit',
    term: 'RDKit',
    fullName: 'RDKit Cheminformatics Toolkit',
    category: 'systems',
    summary:
      'Open-source cheminformatics library for parsing chemical structures (SMILES, SDF) and generating 3D conformers, formal charges, and bond graphs.',
    whyItMatters:
      'Provides the initial 3D reference conformer coordinates embedded by RefAtomFeatureEmbedder.',
    relatedTerms: ['smiles', 'ptm-bio'],
    usedInBlockIds: ['input-features', 'ref-conformers'],
    references: [REF.rdkit, REF.smiles],
  },
  {
    id: 'pdb',
    term: 'PDB',
    fullName: 'Protein Data Bank',
    category: 'biology',
    summary:
      'Global repository of experimentally determined 3D structures (X-ray crystallography, cryo-EM, NMR) of proteins, nucleic acids, and complexes—and its legacy fixed-column file format.',
    whyItMatters:
      'Provides the training structures, experimental templates, and missing-atom disorder masks used to train OpenFold3.',
    relatedTerms: ['mmcif', 'lddt-ca'],
    usedInBlockIds: ['template-embedder', 'confidence-outputs'],
    references: [REF.mmcif],
  },
  {
    id: 'fp32',
    term: 'FP32',
    aliases: ['fp32'],
    fullName: '32-bit Single-Precision Floating Point',
    category: 'systems',
    summary:
      'Standard IEEE 754 32-bit floating-point format offering ~7 decimal digits of precision.',
    whyItMatters:
      'OpenFold3 upcasts BF16/FP16 activations to FP32 inside LayerNorm, softmax, and coordinate updates to avoid precision loss.',
    relatedTerms: ['bf16', 'layernorm'],
    usedInBlockIds: ['pairformer-pair', 'pairformer-single', 'denoised-coords'],
    references: [REF.of3],
  },
  {
    id: 'bf16',
    term: 'BF16',
    aliases: ['bf16'],
    fullName: '16-bit Brain Floating Point',
    category: 'systems',
    summary:
      '16-bit floating-point format that keeps the full 8-bit exponent range of FP32 while trading mantissa precision for 2× memory savings and faster tensor-core throughput.',
    whyItMatters:
      'Default mixed-precision compute dtype for OpenFold3 trunk and diffusion matrix multiplications.',
    relatedTerms: ['fp32', 'triton'],
    usedInBlockIds: ['pairformer-pair', 'pairformer-single', 'diffusion-transformer'],
    references: [REF.of3],
  },
  {
    id: 'triton',
    term: 'Triton',
    fullName: 'OpenAI Triton GPU Kernel Compiler',
    category: 'systems',
    summary:
      'Python-based GPU kernel language that compiles custom fused operations (such as LayerNorm + gated linear projections) into fast CUDA kernels.',
    whyItMatters:
      'OpenFold3 can dispatch TriangleMultiplicativeUpdate and LayerNorm to fused Triton kernels to cut peak memory and boost inference speed.',
    relatedTerms: ['trimul', 'layernorm', 'bf16'],
    usedInBlockIds: ['pairformer-pair', 'msa-stack', 'template-embedder'],
    references: [REF.triton, REF.of3],
  },
  {
    id: 'af3',
    term: 'AF3',
    fullName: 'AlphaFold 3',
    category: 'architecture',
    summary:
      'DeepMind’s all-atom biomolecular structure prediction architecture combining a Pairformer trunk with a continuous-time diffusion module over raw atomic coordinates.',
    whyItMatters:
      'OpenFold3 is an open-source PyTorch implementation of the AlphaFold 3 architecture.',
    relatedTerms: ['of3', 'af2', 'ipa', 'edm'],
    usedInBlockIds: ['pairformer-pair', 'diffusion-transformer'],
    references: [REF.af3, REF.of3],
  },
  {
    id: 'af2',
    term: 'AF2',
    fullName: 'AlphaFold 2',
    category: 'architecture',
    summary:
      'Protein structure prediction model introducing the Evoformer trunk (with MSA column attention) and Invariant Point Attention (IPA) over residue backbone frames.',
    whyItMatters:
      'Comparing AF2 vs. AF3/OF3 highlights key simplifications: dropping MSA column attention and replacing IPA with all-atom diffusion.',
    relatedTerms: ['af3', 'of3', 'ipa', 'msa'],
    usedInBlockIds: ['msa-stack', 'diffusion-transformer'],
    references: [REF.af2, REF.afMultimer],
  },
  {
    id: 'distogram',
    term: 'Distogram',
    aliases: ['Distograms', 'distogram', 'distograms'],
    fullName: 'Pairwise Distance Distribution Histogram',
    category: 'metrics',
    summary:
      'A 2D residue-pair table where each pair (i, j) predicts a 64-bin probability distribution over inter-residue distances from 2 Å to 22 Å, rather than a single rigid distance.',
    whyItMatters:
      'Predicting a probability distribution instead of a scalar distance preserves structural uncertainty and gives dense geometric supervision directly to the Pairformer trunk pair representation z.',
    formula: 'P(d_ij ∈ bin_b) = softmax( W_dist(z_ij + z_ji) )_b   (64 bins, 2–22 Å)',
    visual: 'distogram-diagram',
    relatedTerms: ['pae', 'pde', 'trimul', 'triattn'],
    usedInBlockIds: ['pairformer-pair', 'confidence-outputs'],
    references: [REF.af1, REF.af2],
  },
  {
    id: 'of3',
    term: 'OF3',
    fullName: 'OpenFold3',
    category: 'architecture',
    summary:
      'Open-source PyTorch implementation of the AlphaFold 3 all-atom biomolecular structure prediction model for proteins, nucleic acids, ligands, and complexes.',
    whyItMatters:
      'Every 3D block, tensor shape, and code snippet in this visualizer maps directly to the OpenFold3 codebase.',
    relatedTerms: ['af3', 'af2', 'triton'],
    usedInBlockIds: [
      'input-features',
      'pairformer-pair',
      'diffusion-transformer',
      'confidence-outputs',
    ],
    references: [REF.of3, REF.af3],
  },
]

const GLOSSARY_BY_ID = new Map<string, GlossaryEntry>(GLOSSARY_ENTRIES.map(e => [e.id, e]))

export function getGlossaryEntryById(id: string): GlossaryEntry | null {
  return GLOSSARY_BY_ID.get(id) ?? null
}

export interface GlossarySegment {
  text: string
  entry?: GlossaryEntry
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

interface CompiledGlossaryMatcher {
  regex: RegExp
  byLiteral: Map<string, GlossaryEntry>
}

let cachedMatcher: CompiledGlossaryMatcher | null = null

function getGlossaryMatcher(): CompiledGlossaryMatcher {
  if (cachedMatcher) return cachedMatcher

  const byLiteral = new Map<string, GlossaryEntry>()
  const literals: string[] = []

  for (const entry of GLOSSARY_ENTRIES) {
    const forms = [entry.term, ...(entry.aliases ?? [])]
    for (const form of forms) {
      if (!byLiteral.has(form)) {
        byLiteral.set(form, entry)
        literals.push(form)
      }
    }
  }

  // Longest-match-first so e.g. AdaLN-Zero beats AdaLN and ipTM beats pTM
  literals.sort((a, b) => b.length - a.length)

  const alternation = literals.map(escapeRegex).join('|')
  // Word-boundary lookaround that handles ASCII word chars, underscores, and Greek letters (e.g. α in lDDT-Cα)
  const regex = new RegExp(`(?<![A-Za-z0-9_α-ωΑ-Ω])(?:${alternation})(?![A-Za-z0-9_α-ωΑ-Ω])`, 'g')

  cachedMatcher = { regex, byLiteral }
  return cachedMatcher
}

export function segmentGlossaryText(
  text: string,
  options?: { onlyFirst?: boolean }
): GlossarySegment[] {
  if (!text) return []

  const onlyFirst = options?.onlyFirst ?? true
  const { regex, byLiteral } = getGlossaryMatcher()
  regex.lastIndex = 0

  const segments: GlossarySegment[] = []
  const seenTerms = new Set<string>()
  let lastIndex = 0

  const pushPlain = (chunk: string) => {
    if (!chunk) return
    const prev = segments[segments.length - 1]
    if (prev && !prev.entry) {
      prev.text += chunk
    } else {
      segments.push({ text: chunk })
    }
  }

  let match: RegExpExecArray | null
  while ((match = regex.exec(text)) !== null) {
    const matchedText = match[0]
    const entry = byLiteral.get(matchedText)
    if (!entry) continue

    if (match.index > lastIndex) {
      pushPlain(text.slice(lastIndex, match.index))
    }

    if (onlyFirst && seenTerms.has(entry.term)) {
      pushPlain(matchedText)
    } else {
      seenTerms.add(entry.term)
      segments.push({ text: matchedText, entry })
    }

    lastIndex = match.index + matchedText.length
  }

  if (lastIndex < text.length) {
    pushPlain(text.slice(lastIndex))
  }

  return segments
}
