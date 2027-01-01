import { BookSearch, Calculator, Camera, FlaskConical, Library, PencilRuler, ShieldAlert } from '@lucide/vue';
import type { Component } from 'vue';

export type ToolKey =
  | 'compound'
  | 'ocr'
  | 'stoich'
  | 'restricted'
  | 'draw'
  | 'structure'
  | 'reagents';

export interface ToolMeta {
  key: ToolKey;
  name: string;
  desc: string;
  icon: Component;
  /** 是否需要联网/登录（用于入口角标提示） */
  needsServer?: boolean;
}

const TOOLS: ToolMeta[] = [
  {
    key: 'compound',
    name: '化合物搜索',
    desc: '搜自己的物料库与内置试剂，一键添加并记录存放位置',
    icon: BookSearch
  },
  {
    key: 'stoich',
    name: '投料计算器',
    desc: 'MW、当量、纯度与体积换算，本地计算不上传',
    icon: Calculator
  },
  {
    key: 'ocr',
    name: '拍照 OCR',
    desc: '拍试剂瓶标签，识别文字并提取 CAS',
    icon: Camera,
    needsServer: true
  },
  {
    key: 'draw',
    name: '结构式画板',
    desc: '全屏绘制结构式，导出 SMILES / MOL',
    icon: PencilRuler
  },
  {
    key: 'structure',
    name: 'SMILES 解析',
    desc: '规范化 SMILES，查看分子式与分子量',
    icon: FlaskConical,
    needsServer: true
  },
  {
    key: 'reagents',
    name: '常用物料库',
    desc: '内置试剂溶剂，结构、CAS 与理化参数速查',
    icon: Library
  },
  {
    key: 'restricted',
    name: '管制物质检查',
    desc: '检查名称 / CAS / 结构式是否命中管制词表',
    icon: ShieldAlert,
    needsServer: true
  }
];

function findTool(key: string): ToolMeta | undefined {
  return TOOLS.find(item => item.key === key);
}

export { TOOLS, findTool };
