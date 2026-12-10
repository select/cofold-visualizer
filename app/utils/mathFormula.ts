export type MathToken =
  | { type: 'text'; value: string }
  | { type: 'fn'; value: string }
  | { type: 'var'; value: string }
  | { type: 'op'; value: string }
  | { type: 'sub'; children: MathToken[] }
  | { type: 'sup'; children: MathToken[] }

const KNOWN_FUNCTIONS = new Set([
  'softmax',
  'sigmoid',
  'LinearNoBias',
  'Linear',
  'LayerNorm',
  'AdaLNOut',
  'AdaLN',
  'RMSNorm',
  'LN',
  'ReLU',
  'SwiGLU',
  'GELU',
  'SiLU',
  'OPM',
  'MeanPool',
  'AtomPool',
  'AtomEnc',
  'AtomDec',
  'Mean',
  'Sum',
  'concat',
  'stop_grad',
  'RelPosEnc',
  'RelPos',
  'Fourier',
  'Embed',
  'MLP',
  'IPA',
  'BackboneUpdate',
  'AngleResnet',
  'PairStack',
  'ExtraMSA',
  'EvoformerBlock',
  'TemplatePairStack',
  'TemplatePointwiseAttn',
  'PointwiseAttn',
  'TemplateSingle',
  'RowAttn',
  'ColAttn',
  'MSATrans',
  'TriMul',
  'TriAttn',
  'PairTrans',
  'PairWeightedAvg',
  'Transition',
  'AttnPairBiasV2',
  'AttnPairBias',
  'GatedMHA',
  'MHA',
  'PairToSeq',
  'SeqToPair',
  'ResidueMLP',
  'InputEmbedder',
  'MSAModule',
  'DiffusionConditioning',
  'ConfidenceHeads',
  'SelfCond',
  'Ungroup',
  'TransformerLayer',
  'Transformer',
  'DiT',
  'clip',
  'disto',
  'bins',
  'exp',
  'max',
  'argmax',
  'pLDDT',
  'PAE',
  'pTM',
  'ipTM',
])

const OPERATORS = new Set(['=', '+', '−', '←', '→', '∈', '×', '·', '∘', '∝', '|', '‖', '∑', '∏'])

function readBracedOrAtom(src: string, start: number): { content: string; nextIndex: number } {
  if (start >= src.length) return { content: '', nextIndex: start }
  if (src[start] === '{') {
    let depth = 1
    let i = start + 1
    while (i < src.length && depth > 0) {
      if (src[i] === '{') depth++
      else if (src[i] === '}') depth--
      i++
    }
    const content = depth === 0 ? src.slice(start + 1, i - 1) : src.slice(start + 1)
    return { content, nextIndex: i }
  }
  // Read up to whitespace, operator, bracket, or next script marker
  let i = start
  if (src[i] === '(') {
    let depth = 1
    i++
    while (i < src.length && depth > 0) {
      if (src[i] === '(') depth++
      else if (src[i] === ')') depth--
      i++
    }
    return { content: src.slice(start, i), nextIndex: i }
  }
  while (i < src.length && !/[\s+\-*/=<>()[\]{}^_←→∈×·∘∝|‖∑∏;]/.test(src[i]!)) {
    // Stop before a trailing comma if followed by space (e.g. "p_i,b" stays together, "v_b, " stops)
    if (src[i] === ',' && (i + 1 >= src.length || /\s/.test(src[i + 1]!))) {
      break
    }
    i++
  }
  if (i === start && i < src.length) {
    i++
  }
  return { content: src.slice(start, i), nextIndex: i }
}

function tokenizeInline(segment: string): MathToken[] {
  const tokens: MathToken[] = []
  let i = 0

  while (i < segment.length) {
    const ch = segment[i]!

    if (OPERATORS.has(ch)) {
      tokens.push({ type: 'op', value: ch })
      i++
      continue
    }

    if (/[A-Za-z]/.test(ch)) {
      let j = i + 1
      while (j < segment.length && /[A-Za-z0-9_]/.test(segment[j]!)) {
        // Don't consume '_' if it's a subscript marker followed by content
        if (segment[j] === '_') {
          // Check if the prefix before '_' is a known snake_case function like stop_grad
          let k = j + 1
          while (k < segment.length && /[A-Za-z0-9]/.test(segment[k]!)) k++
          const candidate = segment.slice(i, k)
          if (KNOWN_FUNCTIONS.has(candidate)) {
            j = k
            continue
          }
          break
        }
        j++
      }
      const word = segment.slice(i, j)
      if (KNOWN_FUNCTIONS.has(word)) {
        tokens.push({ type: 'fn', value: word })
      } else if (word.length === 1) {
        tokens.push({ type: 'var', value: word })
      } else {
        tokens.push({ type: 'text', value: word })
      }
      i = j
      continue
    }

    // Read plain characters (numbers, spaces, punctuation, Greek letters)
    let j = i + 1
    while (j < segment.length && !OPERATORS.has(segment[j]!) && !/[A-Za-z]/.test(segment[j]!)) {
      j++
    }
    tokens.push({ type: 'text', value: segment.slice(i, j) })
    i = j
  }

  return tokens
}

export function parseMathFormula(formula: string): MathToken[] {
  const tokens: MathToken[] = []
  let buf = ''
  let i = 0

  const flushBuf = () => {
    if (buf.length > 0) {
      tokens.push(...tokenizeInline(buf))
      buf = ''
    }
  }

  while (i < formula.length) {
    const ch = formula[i]!
    if (ch === '_' || ch === '^') {
      // Only treat '_' as subscript if preceded by a non-space math token or '}' / ')' / ']'
      const prev = i > 0 ? formula[i - 1]! : ''
      const next = i + 1 < formula.length ? formula[i + 1]! : ''
      const isScript =
        ch === '^' ||
        (next !== '' && !/\s/.test(next) && prev !== '' && !/\s/.test(prev) && prev !== '_')
      if (isScript && next !== '') {
        // Keep snake_case identifiers like stop_grad or mol_flags together when not followed by '{'
        if (ch === '_') {
          let back = i - 1
          while (back >= 0 && /[A-Za-z0-9]/.test(formula[back]!)) back--
          let fwd = i + 1
          while (fwd < formula.length && /[A-Za-z0-9]/.test(formula[fwd]!)) fwd++
          const whole = formula.slice(back + 1, fwd)
          if (KNOWN_FUNCTIONS.has(whole) || whole === 'mol_flags') {
            buf += ch
            i++
            continue
          }
        }
        flushBuf()
        const { content, nextIndex } = readBracedOrAtom(formula, i + 1)
        const children = parseMathFormula(content)
        tokens.push({ type: ch === '_' ? 'sub' : 'sup', children })
        i = nextIndex
        continue
      }
    }
    buf += ch
    i++
  }

  flushBuf()
  return tokens
}
