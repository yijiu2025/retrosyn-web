/** 结构式选择结果（从物料库 / 内置试剂选取、画板绘制或拍照匹配得到） */
export interface StructurePick {
  smiles: string;
  name?: string;
  cas?: string;
  mw?: number;
  density?: number;
  purity?: number;
  unit?: 'mg' | 'g' | 'mL';
  role?: string;
  note?: string;
  location?: string;
  formula?: string;
  molecularWeight?: number;
  /** library=从库里搜（含内置试剂）；draw=画板绘制；photo=拍照识别后匹配 */
  source: 'library' | 'draw' | 'photo';
  /** 是否来自内置试剂库 */
  builtin?: boolean;
  /** 未连接服务端、使用本地规则估算 */
  offline?: boolean;
}
