/**
 * 本地化合物命名与分子式估算（纯前端、离线可用）。
 * 1. 解析 SMILES 原子/键，按价态规则计算隐式氢，得到 Hill 分子式与分子量；
 * 2. 先按 SMILES 精确匹配常见化合物中文名，再按分子式匹配无歧义的常见名；
 * 3. 其余回退为「化合物 + 分子式」，保证每个化合物都有可读名称。
 */

export interface LocalMolecularInfo {
  formula: string;
  molecularWeight: number;
}

const VALENCES: Record<string, number[]> = {
  H: [1],
  B: [3],
  C: [4],
  N: [3],
  O: [2],
  F: [1],
  Si: [4],
  P: [3, 5],
  S: [2, 4, 6],
  Cl: [1],
  Br: [1],
  I: [1]
};

/** 芳香原子的标准价态（与 Kekulé 价态不同，避免噻吩硫等被多算氢） */
const AROMATIC_VALENCE: Record<string, number> = {
  B: 3,
  C: 4,
  N: 3,
  O: 2,
  P: 3,
  S: 2,
  Se: 2
};

const ATOMIC_WEIGHTS: Record<string, number> = {
  H: 1.008,
  Li: 6.94,
  B: 10.81,
  C: 12.011,
  N: 14.007,
  O: 15.999,
  F: 18.998,
  Na: 22.99,
  Mg: 24.305,
  Al: 26.982,
  Si: 28.085,
  P: 30.974,
  S: 32.06,
  Cl: 35.45,
  K: 39.098,
  Ca: 40.078,
  Fe: 55.845,
  Cu: 63.546,
  Zn: 65.38,
  Se: 78.971,
  Br: 79.904,
  I: 126.904
};

interface ParsedAtom {
  element: string;
  aromatic: boolean;
  bracket: boolean;
  hCount: number;
}

interface ParsedBond {
  a: number;
  b: number;
  order: number;
}

function defaultBondOrder(a: ParsedAtom, b: ParsedAtom): number {
  return a.aromatic && b.aromatic ? 1.5 : 1;
}

function parseBracketAtom(content: string): ParsedAtom | null {
  const match = /^(\d+)?([A-Z][a-z]?|[a-z]{1,2})(.*)$/.exec(content);
  if (!match) return null;
  const symbolRaw = match[2];
  const rest = match[3] || '';
  let aromatic = false;
  let element = symbolRaw;
  if (/^[a-z]/.test(symbolRaw)) {
    aromatic = true;
    element = symbolRaw.charAt(0).toUpperCase() + symbolRaw.slice(1);
  }
  if (!(element in ATOMIC_WEIGHTS)) return null;
  // 去掉手性标记后解析显式氢数量（如 [C@H]、[NH3+]）
  const cleaned = rest.replace(/@(?:@|TH[12]|AL[12]|SP[123]|TB\d+|OH\d+)?/g, '');
  let hCount = 0;
  const hMatch = /H(\d*)/.exec(cleaned);
  if (hMatch) {
    hCount = hMatch[1] ? Number.parseInt(hMatch[1], 10) : 1;
  }
  return { element, aromatic, bracket: true, hCount };
}

function parseSmilesGraph(smiles: string): { atoms: ParsedAtom[]; bonds: ParsedBond[] } | null {
  const atoms: ParsedAtom[] = [];
  const bonds: ParsedBond[] = [];
  const stack: number[] = [];
  const rings = new Map<string, { atom: number; order: number | null }>();
  let current = -1;
  let pendingBond: number | null = null;
  let i = 0;
  const s = smiles.trim();

  const addAtom = (atom: ParsedAtom): void => {
    const index = atoms.length;
    atoms.push(atom);
    if (current >= 0) {
      const order = pendingBond ?? defaultBondOrder(atoms[current], atom);
      bonds.push({ a: current, b: index, order });
    }
    current = index;
    pendingBond = null;
  };

  while (i < s.length) {
    const ch = s[i];
    if (ch === '(') {
      if (current < 0) return null;
      stack.push(current);
      i += 1;
      continue;
    }
    if (ch === ')') {
      const prev = stack.pop();
      if (prev === undefined) return null;
      current = prev;
      i += 1;
      continue;
    }
    if (ch === '.') {
      current = -1;
      pendingBond = null;
      i += 1;
      continue;
    }
    if (ch === '-' || ch === '/' || ch === '\\' || ch === '$') {
      pendingBond = 1;
      i += 1;
      continue;
    }
    if (ch === '=') {
      pendingBond = 2;
      i += 1;
      continue;
    }
    if (ch === '#') {
      pendingBond = 3;
      i += 1;
      continue;
    }
    if (ch === ':') {
      pendingBond = 1.5;
      i += 1;
      continue;
    }
    if (ch === '%' || (ch >= '0' && ch <= '9')) {
      let label = ch;
      if (ch === '%') {
        label = s.slice(i, i + 3);
        if (label.length < 3) return null;
        i += 3;
      } else {
        i += 1;
      }
      if (current < 0) return null;
      const existing = rings.get(label);
      if (existing) {
        rings.delete(label);
        const order = pendingBond ?? existing.order ?? defaultBondOrder(atoms[existing.atom], atoms[current]);
        bonds.push({ a: existing.atom, b: current, order });
      } else {
        rings.set(label, { atom: current, order: pendingBond });
      }
      pendingBond = null;
      continue;
    }
    if (ch === '[') {
      const end = s.indexOf(']', i);
      if (end < 0) return null;
      const atom = parseBracketAtom(s.slice(i + 1, end));
      if (!atom) return null;
      i = end + 1;
      addAtom(atom);
      continue;
    }
    const two = s.slice(i, i + 2);
    if (two === 'Cl' || two === 'Br') {
      i += 2;
      addAtom({ element: two, aromatic: false, bracket: false, hCount: 0 });
      continue;
    }
    if ('BCNOPSFI'.includes(ch)) {
      i += 1;
      addAtom({ element: ch, aromatic: false, bracket: false, hCount: 0 });
      continue;
    }
    if ('bcnops'.includes(ch)) {
      i += 1;
      addAtom({ element: ch.toUpperCase(), aromatic: true, bracket: false, hCount: 0 });
      continue;
    }
    // 不支持的字符（如反应符号）直接判失败，由调用方回退
    return null;
  }

  if (rings.size > 0 || stack.length > 0 || atoms.length === 0) return null;
  return { atoms, bonds };
}

function implicitHydrogens(atom: ParsedAtom, bondSum: number): number {
  if (atom.bracket) return atom.hCount;
  const sum = Math.round(bondSum * 2) / 2;
  if (atom.aromatic) {
    const valence = AROMATIC_VALENCE[atom.element];
    if (valence === undefined) return 0;
    const h = Math.round(valence - sum);
    return h > 0 ? h : 0;
  }
  const valences = VALENCES[atom.element];
  if (!valences) return 0;
  let valence = valences[valences.length - 1];
  for (const candidate of valences) {
    if (candidate + 0.01 >= sum) {
      valence = candidate;
      break;
    }
  }
  const h = Math.round(valence - sum);
  return h > 0 ? h : 0;
}

/** 本地计算分子式与分子量；无法解析时返回 null */
export function localMolecularInfo(smiles: string): LocalMolecularInfo | null {
  const raw = (smiles || '').trim();
  if (!raw) return null;
  const graph = parseSmilesGraph(raw);
  if (!graph) return null;
  const sums = new Array<number>(graph.atoms.length).fill(0);
  for (const bond of graph.bonds) {
    sums[bond.a] += bond.order;
    sums[bond.b] += bond.order;
  }
  const counts = new Map<string, number>();
  for (let index = 0; index < graph.atoms.length; index += 1) {
    const atom = graph.atoms[index];
    const h = implicitHydrogens(atom, sums[index]);
    counts.set(atom.element, (counts.get(atom.element) || 0) + 1);
    if (h > 0) counts.set('H', (counts.get('H') || 0) + h);
  }
  const elements = [...counts.keys()];
  let order: string[];
  if (counts.has('C')) {
    order = ['C'];
    if (counts.has('H')) order.push('H');
    order.push(...elements.filter(item => item !== 'C' && item !== 'H').sort());
  } else {
    order = elements.sort();
  }
  let formula = '';
  let weight = 0;
  for (const element of order) {
    const count = counts.get(element) || 0;
    if (!count) continue;
    formula += element + (count > 1 ? String(count) : '');
    weight += (ATOMIC_WEIGHTS[element] || 0) * count;
  }
  if (!formula) return null;
  return { formula, molecularWeight: Math.round(weight * 100) / 100 };
}

/** 归一化 SMILES 键：去空白、立体化学标记 */
export function normalizeSmilesKey(smiles: string): string {
  return (smiles || '').replace(/\s+/g, '').replace(/[@\\/]/g, '');
}

/** 常见化合物：SMILES → 中文名（可覆盖多个等价写法） */
const SMILES_NAMES_RAW: Array<[string, string]> = [
  ['CC(=O)Oc1ccccc1C(=O)O', '阿司匹林'],
  ['CC(C)Cc1ccc(cc1)C(C)C(=O)O', '布洛芬'],
  ['CC(C)CC1=CC=C(C=C1)C(C)C(=O)O', '布洛芬'],
  ['CC(=O)Nc1ccc(O)cc1', '对乙酰氨基酚'],
  ['CN1C=NC2=C1C(=O)N(C(=O)N2C)C', '咖啡因'],
  ['Cn1cnc2c1c(=O)n(C)c(=O)n2C', '咖啡因'],
  ['O=C(O)c1ccccc1O', '水杨酸'],
  ['Oc1ccccc1', '苯酚'],
  ['CC(=O)OC(C)=O', '乙酸酐'],
  ['CC(=O)O', '乙酸'],
  ['CCO', '乙醇'],
  ['CO', '甲醇'],
  ['CC(C)=O', '丙酮'],
  ['CC(=O)C', '丙酮'],
  ['c1ccccc1', '苯'],
  ['Cc1ccccc1', '甲苯'],
  ['c1ccncc1', '吡啶'],
  ['C1CCOC1', '四氢呋喃'],
  ['ClCCl', '二氯甲烷'],
  ['CC(=O)OCC', '乙酸乙酯'],
  ['CCN(CC)CC', '三乙胺'],
  ['CN(C)C=O', 'N,N-二甲基甲酰胺'],
  ['CS(C)=O', '二甲基亚砜'],
  ['CC#N', '乙腈'],
  ['O=S(Cl)Cl', '氯化亚砜'],
  ['CC(=O)Cl', '乙酰氯'],
  ['O=C(O)C(F)(F)F', '三氟乙酸'],
  ['O=P(O)(O)O', '磷酸'],
  ['CCC(=O)O', '丙酸'],
  ['COC(C)=O', '乙酸甲酯'],
  ['CC(C)O', '异丙醇'],
  ['CCCO', '正丙醇'],
  ['CC(C)(C)O', '叔丁醇'],
  ['CCCCC', '正戊烷'],
  ['CCCCCC', '正己烷'],
  ['CCCCCCC', '正庚烷'],
  ['C1CCCCC1', '环己烷'],
  ['C1CCCC1', '环戊烷'],
  ['c1ccc2ccccc2c1', '萘'],
  ['CC(N)=O', '乙酰胺'],
  ['NC(C)=O', '乙酰胺'],
  ['O=[N+]([O-])c1ccccc1', '硝基苯'],
  ['C[N+](=O)[O-]', '硝基甲烷'],
  ['Nc1ccc(O)cc1', '对氨基苯酚'],
  ['CC(C)Cc1ccccc1', '异丁基苯'],
  ['CCOC(=O)C(C)Cl', '2-氯丙酸乙酯'],
  ['O=C(O)c1ccccc1', '苯甲酸'],
  ['O=Cc1ccccc1', '苯甲醛'],
  ['CC(=O)c1ccccc1', '苯乙酮'],
  ['COc1ccccc1', '苯甲醚'],
  ['OCc1ccccc1', '苯甲醇'],
  ['CC(=O)Nc1ccccc1', '乙酰苯胺'],
  ['Nc1ccccc1', '苯胺'],
  ['CC(C)C(=O)O', '异丁酸'],
  ['O=C(O)C(=O)O', '草酸'],
  ['NCC(=O)O', '甘氨酸'],
  ['CC(N)C(=O)O', '丙氨酸'],
  ['CC(O)C(=O)O', '乳酸'],
  ['OCC(O)CO', '甘油'],
  ['OCCO', '乙二醇'],
  ['COCCOC', '乙二醇二甲醚'],
  ['COCCOCCOC', '二乙二醇二甲醚'],
  ['OCCOCCO', '二乙二醇'],
  ['C1COCCO1', '1,4-二氧六环'],
  ['O=C(O)CC(=O)O', '丙二酸'],
  ['O=C(O)CCC(=O)O', '丁二酸'],
  ['O=S(=O)(O)O', '硫酸'],
  ['O=[N+]([O-])O', '硝酸'],
  ['[Na+].[OH-]', '氢氧化钠'],
  ['[Na+].[Cl-]', '氯化钠'],
  ['[Na+].[H-]', '氢化钠'],
  ['[Na+].OC(=O)[O-]', '碳酸氢钠'],
  ['O=C([O-])[O-].[Na+].[Na+]', '碳酸钠'],
  ['Cl', '盐酸'],
  ['[K+].[OH-]', '氢氧化钾'],
  ['N', '氨'],
  ['OO', '过氧化氢']
];

/** 分子式 → 中文名（仅收录无歧义的常见化合物） */
const FORMULA_NAMES: Record<string, string> = {
  CH4O: '甲醇',
  C2H6O: '乙醇',
  C2H6O2: '乙二醇',
  C3H8O3: '甘油',
  C3H6O: '丙酮',
  C2H4O2: '乙酸',
  C6H6: '苯',
  C7H8: '甲苯',
  C6H12: '环己烷',
  C6H14: '正己烷',
  C7H16: '正庚烷',
  C5H12: '正戊烷',
  CH2Cl2: '二氯甲烷',
  CHCl3: '三氯甲烷',
  CCl4: '四氯化碳',
  C2H3N: '乙腈',
  C3H7NO: 'N,N-二甲基甲酰胺',
  C2H6OS: '二甲基亚砜',
  C5H5N: '吡啶',
  C6H15N: '三乙胺',
  C4H10O2: '乙二醇二甲醚',
  C6H14O3: '二乙二醇二甲醚',
  C4H10O3: '二乙二醇',
  H2O: '水',
  H2O2: '过氧化氢',
  H3N: '氨',
  CH3NO2: '硝基甲烷',
  C6H5Cl: '氯苯',
  C6H6O: '苯酚',
  C7H6O3: '水杨酸',
  C9H8O4: '阿司匹林',
  C13H18O2: '布洛芬',
  C8H9NO2: '对乙酰氨基酚',
  C8H10N4O2: '咖啡因',
  C6H8O6: '抗坏血酸',
  C8H8O3: '香草醛',
  C6H12O6: '葡萄糖',
  C12H22O11: '蔗糖',
  C2H5NO: '乙酰胺',
  C6H5NO2: '硝基苯',
  C7H6O2: '苯甲酸',
  C10H8: '萘',
  C2H4O3: '乙醇酸',
  C3H4O3: '丙酮酸',
  C4H6O3: '乙酸酐',
  C9H8O2: '肉桂酸',
  C10H12O: '茴香脑',
  CH4N2O: '尿素',
  CH5N: '甲胺',
  C2H7N: '乙胺',
  H2O4S: '硫酸',
  HNO3: '硝酸',
  HNaO: '氢氧化钠',
  ClNa: '氯化钠',
  HNa: '氢化钠',
  CHNaO3: '碳酸氢钠',
  C2H4O: '环氧乙烷',
  C4H8O2: '乙酸乙酯',
  C3H6O2: '丙酸'
};

const SMILES_NAMES: Record<string, string> = (() => {
  const map: Record<string, string> = {};
  for (const [smiles, name] of SMILES_NAMES_RAW) map[normalizeSmilesKey(smiles)] = name;
  return map;
})();

const PLACEHOLDER_NAMES = new Set(['未命名', '未命名物料', '未命名产物', '未命名步骤', '化合物', '目标产物']);

/** 根据 SMILES 生成化合物名称：常见名 → 分子式常见名 → 「化合物 + 分子式」 */
export function generateCompoundName(smiles?: string, fallback?: string): string {
  const raw = (smiles || '').trim();
  const fb = (fallback || '').trim();
  if (!raw) return fb;
  const direct = SMILES_NAMES[normalizeSmilesKey(raw)];
  if (direct) return direct;
  const info = localMolecularInfo(raw);
  if (info) {
    const byFormula = FORMULA_NAMES[info.formula];
    if (byFormula) return byFormula;
    return `化合物 ${info.formula}`;
  }
  return fb || `化合物 ${raw.slice(0, 18)}${raw.length > 18 ? '…' : ''}`;
}

/** 名称是否缺失/占位（空、等于 SMILES、旧的「未命名…」或自动生成的「化合物 …」） */
export function isPlaceholderCompoundName(name: string | undefined | null, smiles?: string): boolean {
  const value = (name || '').trim();
  if (!value) return true;
  const raw = (smiles || '').trim();
  if (raw && value.toLowerCase() === raw.toLowerCase()) return true;
  if (PLACEHOLDER_NAMES.has(value)) return true;
  return /^化合物\s+\S+$/.test(value);
}

/** 已有名称则保留；缺失或占位时自动生成 */
export function ensureCompoundName(name: string | undefined | null, smiles?: string): string {
  const value = (name || '').trim();
  if (!isPlaceholderCompoundName(value, smiles)) return value;
  return generateCompoundName(smiles, value);
}
