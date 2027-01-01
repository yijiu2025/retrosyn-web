export interface CommonReagent {
  name: string;
  smiles: string;
  cas?: string;
  mw?: number;
  density?: number;
  purity?: number;
  /** 常见用量：溶剂为体积、试剂为当量提示 */
  kind?: 'solvent' | 'reagent' | 'base' | 'acid';
}

/** 内置常用试剂/溶剂（结构式与 CAS 用于快速填充，数值仅作参考） */
const COMMON_REAGENTS: CommonReagent[] = [
  { name: '水杨酸', smiles: 'O=C(O)c1ccccc1O', cas: '69-72-7', mw: 138.12, kind: 'reagent' },
  { name: '乙酸酐', smiles: 'CC(=O)OC(C)=O', cas: '108-24-7', mw: 102.09, density: 1.08, kind: 'reagent' },
  { name: '磷酸', smiles: 'O=P(O)(O)O', cas: '7664-38-2', mw: 98.0, density: 1.68, purity: 85, kind: 'acid' },
  { name: '苯酚', smiles: 'Oc1ccccc1', cas: '108-95-2', mw: 94.11, kind: 'reagent' },
  { name: '氢氧化钠', smiles: 'O=[Na+].[OH-]', cas: '1310-73-2', mw: 40.0, kind: 'base' },
  { name: '氢化钠', smiles: '[Na+].[H-]', cas: '7646-69-7', mw: 24.0, purity: 60, density: 0.8, kind: 'base' },
  { name: '三乙胺', smiles: 'CCN(CC)CC', cas: '121-44-8', mw: 101.19, density: 0.73, kind: 'base' },
  { name: '二氯甲烷', smiles: 'ClCCl', cas: '75-09-2', mw: 84.93, density: 1.33, kind: 'solvent' },
  { name: '乙酸乙酯', smiles: 'CC(=O)OCC', cas: '141-78-6', mw: 88.11, density: 0.9, kind: 'solvent' },
  { name: '四氢呋喃', smiles: 'C1CCOC1', cas: '109-99-9', mw: 72.11, density: 0.89, kind: 'solvent' },
  { name: '乙醇', smiles: 'CCO', cas: '64-17-5', mw: 46.07, density: 0.79, kind: 'solvent' },
  { name: '甲醇', smiles: 'CO', cas: '67-56-1', mw: 32.04, density: 0.79, kind: 'solvent' },
  { name: 'N,N-二甲基甲酰胺', smiles: 'CN(C)C=O', cas: '68-12-2', mw: 73.09, density: 0.95, kind: 'solvent' },
  { name: '二甲基亚砜', smiles: 'CS(C)=O', cas: '67-68-5', mw: 78.13, density: 1.1, kind: 'solvent' },
  { name: '乙酰氯', smiles: 'CC(=O)Cl', cas: '75-36-5', mw: 78.5, density: 1.1, kind: 'reagent' },
  { name: '氯化亚砜', smiles: 'O=S(Cl)Cl', cas: '7719-09-7', mw: 118.97, density: 1.64, kind: 'reagent' },
  { name: '三氟乙酸', smiles: 'O=C(O)C(F)(F)F', cas: '76-05-1', mw: 114.02, density: 1.49, kind: 'acid' },
  { name: '乙腈', smiles: 'CC#N', cas: '75-05-8', mw: 41.05, density: 0.79, kind: 'solvent' },
  { name: '氯化钠', smiles: '[Na+].[Cl-]', cas: '7647-14-5', mw: 58.44, kind: 'reagent' },
  { name: '盐酸', smiles: 'Cl', cas: '7647-01-0', mw: 36.46, density: 1.18, purity: 37, kind: 'acid' }
];

export { COMMON_REAGENTS };
