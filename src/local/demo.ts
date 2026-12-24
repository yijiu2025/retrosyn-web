import type {
  AnalysisRecord,
  Experiment,
  Note,
  Project,
  RouteRecord,
  Step
} from './types';

interface DemoData {
  projects: Project[];
  routes: RouteRecord[];
  steps: Step[];
  experiments: Experiment[];
  notes: Note[];
  analyses: AnalysisRecord[];
}

function isoOffset(now: Date, hoursAgo: number): string {
  return new Date(now.getTime() - hoursAgo * 3600 * 1000).toISOString();
}

function buildDemoData(): DemoData {
  const now = new Date();

  const projects: Project[] = [
    {
      id: 'demo-prj-1',
      name: '阿司匹林工艺优化',
      targetName: '乙酰水杨酸',
      targetSmiles: 'CC(=O)Oc1ccccc1C(=O)O',
      targetCas: '50-78-2',
      formula: 'C9H8O4',
      molecularWeight: 180.16,
      source: 'demo',
      favorite: true,
      status: 'active',
      createdAt: isoOffset(now, 72),
      updatedAt: isoOffset(now, 2)
    },
    {
      id: 'demo-prj-2',
      name: '布洛芬前体筛选',
      targetName: '布洛芬',
      targetSmiles: 'CC(C)Cc1ccc(C(C)C(=O)O)cc1',
      targetCas: '15687-27-1',
      formula: 'C13H18O2',
      molecularWeight: 206.28,
      source: 'demo',
      favorite: false,
      status: 'active',
      createdAt: isoOffset(now, 96),
      updatedAt: isoOffset(now, 26)
    },
    {
      id: 'demo-prj-3',
      name: '对乙酰氨基酚路线',
      targetName: '对乙酰氨基酚',
      targetSmiles: 'CC(=O)Nc1ccc(O)cc1',
      targetCas: '103-90-2',
      formula: 'C8H9NO2',
      molecularWeight: 151.16,
      source: 'demo',
      favorite: true,
      status: 'completed',
      createdAt: isoOffset(now, 160),
      updatedAt: isoOffset(now, 50)
    }
  ];

  const routes: RouteRecord[] = [
    {
      id: 'demo-rt-1',
      projectId: 'demo-prj-1',
      name: '路线 A · 经典乙酰化',
      description: '水杨酸与乙酸酐在磷酸催化下乙酰化，冰水析晶',
      creationMode: 'auto_step',
      createdAt: isoOffset(now, 70),
      updatedAt: isoOffset(now, 2)
    },
    {
      id: 'demo-rt-2',
      projectId: 'demo-prj-1',
      name: '路线 B · 无溶剂绿色工艺',
      description: '减少乙酸酐当量，无溶剂体系控温反应',
      creationMode: 'manual_step',
      createdAt: isoOffset(now, 48),
      updatedAt: isoOffset(now, 24)
    },
    {
      id: 'demo-rt-3',
      projectId: 'demo-prj-2',
      name: '路线 A · 经典布洛芬合成',
      description: '经傅克酰基化与还原得到的经典路线',
      creationMode: 'auto_step',
      createdAt: isoOffset(now, 94),
      updatedAt: isoOffset(now, 26)
    },
    {
      id: 'demo-rt-4',
      projectId: 'demo-prj-3',
      name: '路线 A · 一步乙酰化',
      description: '对氨基苯酚乙酰化制备对乙酰氨基酚',
      creationMode: 'manual_step',
      createdAt: isoOffset(now, 158),
      updatedAt: isoOffset(now, 50)
    }
  ];

  const steps: Step[] = [
    {
      id: 'demo-stp-1',
      projectId: 'demo-prj-1',
      routeId: 'demo-rt-1',
      stepIndex: 1,
      productName: '乙酰水杨酸',
      productSmiles: 'CC(=O)Oc1ccccc1C(=O)O',
      reactantsJson: [
        { name: '水杨酸', smiles: 'O=C(O)c1ccccc1O' },
        { name: '乙酸酐', smiles: 'CC(=O)OC(C)=O' }
      ],
      conditionsJson: {
        solvent: '无溶剂 / 少量 EtOAc',
        temperature: '80 → 85 °C',
        time: '90 min',
        atmosphere: '空气',
        baseMmol: 10,
        stoich: [
          { id: 'demo-re-1', name: '水杨酸 (基准)', smiles: 'O=C(O)c1ccccc1O', mw: 138.12, equiv: 1, purity: 99, unit: 'mg' },
          { id: 'demo-re-2', name: '乙酸酐', smiles: 'CC(=O)OC(C)=O', mw: 102.09, equiv: 1.5, purity: 98, density: 1.08, unit: 'mg' },
          { id: 'demo-re-3', name: '磷酸 (催化)', mw: 98, equiv: 0.05, purity: 85, density: 1.68, unit: 'mg' }
        ],
        notes: '控温 83 °C，体系由浆液逐渐变澄清；避免超过 90 °C 以减少二聚体。'
      },
      notes: '本次小试使用无水乙酸酐，控温 83 °C 析晶效果良好。下次可尝试乙醇/水体系重结晶提升晶型。',
      status: 'verified',
      origin: 'model',
      createdAt: isoOffset(now, 70),
      updatedAt: isoOffset(now, 2)
    },
    {
      id: 'demo-stp-2',
      projectId: 'demo-prj-1',
      routeId: 'demo-rt-1',
      stepIndex: 2,
      productName: '水杨酸',
      productSmiles: 'O=C(O)c1ccccc1O',
      reactantsJson: [
        { name: '苯酚', smiles: 'Oc1ccccc1' }
      ],
      conditionsJson: {
        solvent: 'EtOH : H2O = 1 : 2',
        temperature: '65 °C → 0 °C',
        time: '3 h',
        atmosphere: '空气',
        baseMmol: 10,
        stoich: [
          { id: 'demo-re-4', name: '苯酚', smiles: 'Oc1ccccc1', mw: 94.11, equiv: 1, purity: 99, unit: 'mg' },
          { id: 'demo-re-5', name: '氢氧化钠', mw: 40, equiv: 2.2, purity: 96, unit: 'mg' }
        ],
        notes: '重结晶析出白色针状晶体，抽滤后用冷水洗涤。'
      },
      notes: '作为上游前体，后续可考虑 Kolbe-Schmitt 羧化条件优化。',
      status: 'confirmed',
      origin: 'model',
      createdAt: isoOffset(now, 60),
      updatedAt: isoOffset(now, 12)
    },
    {
      id: 'demo-stp-3',
      projectId: 'demo-prj-1',
      routeId: 'demo-rt-2',
      stepIndex: 1,
      productName: '乙酰水杨酸',
      productSmiles: 'CC(=O)Oc1ccccc1C(=O)O',
      reactantsJson: [
        { name: '水杨酸', smiles: 'O=C(O)c1ccccc1O' },
        { name: '乙酸酐', smiles: 'CC(=O)OC(C)=O' }
      ],
      conditionsJson: {
        solvent: 'EtOAc',
        temperature: '75 °C',
        time: '120 min',
        atmosphere: '氮气',
        baseMmol: 5,
        stoich: [
          { id: 'demo-re-6', name: '水杨酸 (基准)', mw: 138.12, equiv: 1, purity: 99, unit: 'mg' },
          { id: 'demo-re-7', name: '乙酸酐', mw: 102.09, equiv: 1.2, purity: 98, density: 1.08, unit: 'mg' }
        ],
        notes: '降低酸酐当量，反应时间延长至 2 小时。'
      },
      notes: '绿色工艺探索，重点关注二聚体杂质控制。',
      status: 'draft',
      origin: 'manual',
      createdAt: isoOffset(now, 46),
      updatedAt: isoOffset(now, 24)
    },
    {
      id: 'demo-stp-4',
      projectId: 'demo-prj-2',
      routeId: 'demo-rt-3',
      stepIndex: 1,
      productName: '布洛芬',
      productSmiles: 'CC(C)Cc1ccc(C(C)C(=O)O)cc1',
      reactantsJson: [
        { name: '异丁基苯', smiles: 'CC(C)Cc1ccccc1' },
        { name: '2-氯丙酸乙酯', smiles: 'CCOC(=O)C(C)Cl' }
      ],
      conditionsJson: {
        solvent: 'DCM',
        temperature: '0 °C → 25 °C',
        time: '4 h',
        atmosphere: '氮气',
        baseMmol: 5,
        stoich: [
          { id: 'demo-re-8', name: '异丁基苯 (基准)', mw: 134.22, equiv: 1, purity: 98, unit: 'mg' },
          { id: 'demo-re-9', name: '2-氯丙酸乙酯', mw: 136.58, equiv: 1.2, purity: 97, unit: 'mg' }
        ],
        notes: '傅克烷基化后水解，注意控制放热。'
      },
      notes: '前体筛选阶段，优先比较不同路易斯酸催化体系。',
      status: 'draft',
      origin: 'model',
      createdAt: isoOffset(now, 94),
      updatedAt: isoOffset(now, 26)
    },
    {
      id: 'demo-stp-5',
      projectId: 'demo-prj-3',
      routeId: 'demo-rt-4',
      stepIndex: 1,
      productName: '对乙酰氨基酚',
      productSmiles: 'CC(=O)Nc1ccc(O)cc1',
      reactantsJson: [
        { name: '对氨基苯酚', smiles: 'Nc1ccc(O)cc1' },
        { name: '乙酸酐', smiles: 'CC(=O)OC(C)=O' }
      ],
      conditionsJson: {
        solvent: 'H2O',
        temperature: '室温',
        time: '30 min',
        atmosphere: '空气',
        baseMmol: 10,
        stoich: [
          { id: 'demo-re-10', name: '对氨基苯酚 (基准)', mw: 109.13, equiv: 1, purity: 99, unit: 'mg' },
          { id: 'demo-re-11', name: '乙酸酐', mw: 102.09, equiv: 1.1, purity: 98, density: 1.08, unit: 'mg' }
        ],
        notes: '水中析出白色固体，抽滤洗涤即可。'
      },
      notes: '经典一步乙酰化，适合作为教学对比路线。',
      status: 'verified',
      origin: 'manual',
      createdAt: isoOffset(now, 158),
      updatedAt: isoOffset(now, 50)
    }
  ];

  const experiments: Experiment[] = [
    {
      id: 'demo-exp-1',
      projectId: 'demo-prj-1',
      routeId: 'demo-rt-1',
      stepId: 'demo-stp-1',
      title: 'EXP-2026-014 · 乙酰化小试',
      status: 'completed',
      objective: '验证 83 °C / 90 min 条件下的转化率与收率',
      procedureMd: '1. 加入水杨酸与乙酸酐，室温搅拌成浆液；\n2. 滴加 2 滴磷酸，程序升温至 83 °C；\n3. 保温 90 min，TLC 监控至原料点消失；\n4. 冷却后倾入冰水，搅拌析晶 30 min，抽滤干燥。',
      observations: '体系由白色浆液逐渐变清亮，加入冰水后迅速析出白色针状晶体。TLC（PE:EA=5:1）Rf≈0.42，原料点消失。',
      timeline: [
        { id: 'demo-ev-1', time: '09:15', type: '加料', desc: '冰水浴下加入水杨酸与乙酸酐，滴加 2 滴浓磷酸。', occurredAt: isoOffset(now, 10) },
        { id: 'demo-ev-2', time: '10:00', type: '点板 TLC', desc: 'PE:EA = 5:1 · UV254 · Rf = 0.42，原料点明显减弱。', occurredAt: isoOffset(now, 9) },
        { id: 'demo-ev-3', time: '10:45', type: '反应终点', desc: 'TLC 显示反应完成，准备倾入冰水析晶。', occurredAt: isoOffset(now, 8) }
      ],
      startedAt: isoOffset(now, 10),
      finishedAt: isoOffset(now, 8),
      createdAt: isoOffset(now, 10),
      updatedAt: isoOffset(now, 8)
    },
    {
      id: 'demo-exp-2',
      projectId: 'demo-prj-1',
      routeId: 'demo-rt-1',
      stepId: 'demo-stp-1',
      title: 'EXP-2026-015 · 降温析晶对比',
      status: 'running',
      objective: '对比 4 °C 静置析晶与冰水淬灭的晶型差异',
      procedureMd: '按小试条件反应完全后分两批后处理：一批冰水淬灭，一批 4 °C 缓慢降温析晶。',
      observations: '缓慢降温批次晶体更大，过滤速度更快。',
      startedAt: isoOffset(now, 5),
      createdAt: isoOffset(now, 5),
      updatedAt: isoOffset(now, 4)
    },
    {
      id: 'demo-exp-3',
      projectId: 'demo-prj-1',
      routeId: 'demo-rt-2',
      stepId: 'demo-stp-3',
      title: 'EXP-2026-016 · 无溶剂体系预实验',
      status: 'planned',
      objective: '验证低当量乙酸酐在无溶剂条件下的可行性',
      procedureMd: '按 1:1.2 当量投料，75 °C 反应 120 min。',
      observations: '',
      createdAt: isoOffset(now, 20),
      updatedAt: isoOffset(now, 20)
    },
    {
      id: 'demo-exp-4',
      projectId: 'demo-prj-2',
      routeId: 'demo-rt-3',
      stepId: 'demo-stp-4',
      title: 'EXP-2026-017 · 路易斯酸筛选',
      status: 'completed',
      objective: '筛选不同路易斯酸对傅克烷基化的影响',
      procedureMd: '分别使用 AlCl3、FeCl3、ZnCl2 催化，记录转化率与副产物。',
      observations: 'AlCl3 转化率最高但后处理乳化严重；FeCl3 副产物较少。',
      createdAt: isoOffset(now, 30),
      updatedAt: isoOffset(now, 26)
    },
    {
      id: 'demo-exp-5',
      projectId: 'demo-prj-3',
      routeId: 'demo-rt-4',
      stepId: 'demo-stp-5',
      title: 'EXP-2026-012 · 对乙酰氨基酚制备',
      status: 'completed',
      objective: '验证水相乙酰化收率',
      procedureMd: '对氨基苯酚加入水中，室温滴加乙酸酐，搅拌 30 min，抽滤。',
      observations: '析出白色固体，收率约 88%，纯度 99.1%。',
      createdAt: isoOffset(now, 80),
      updatedAt: isoOffset(now, 75)
    }
  ];

  const notes: Note[] = [
    {
      id: 'demo-note-1',
      title: '酚羟基乙酰化溶剂选择小结',
      contentMd: '无溶剂或乙酸乙酯体系下副产物二聚体更少，后处理析晶更快。\n\n控制温度不超过 90 °C，避免水杨酰水杨酸生成。',
      tags: ['经验总结', '乙酰化'],
      createdAt: isoOffset(now, 60),
      updatedAt: isoOffset(now, 12)
    },
    {
      id: 'demo-note-2',
      title: 'PE/EA 体系酸类化合物点板技巧',
      contentMd: '加入 0.5% 冰醋酸可显著改善羧酸类斑点拖尾现象。\n\n常用展开剂：PE:EA = 5:1；UV254 显色后可用碘缸辅助确认。',
      tags: ['TLC', '方法'],
      createdAt: isoOffset(now, 72),
      updatedAt: isoOffset(now, 20)
    },
    {
      id: 'demo-note-3',
      title: 'AI 路线筛选原则',
      contentMd: '1. 优先选择起始物料易得、步骤少的路线；\n2. 关注每步收率、纯化难度与安全风险；\n3. 对高风险步骤使用正向可行性分析复核。',
      tags: ['AI 分析', '路线设计'],
      createdAt: isoOffset(now, 90),
      updatedAt: isoOffset(now, 40)
    }
  ];

  const analyses: AnalysisRecord[] = [
    {
      id: 'demo-ana-1',
      scope: 'step',
      targetId: 'demo-stp-1',
      module: 'summary',
      title: '总述与反应类型',
      text: '典型芳酚 O-乙酰化反应（亲核酰基取代），以乙酸酐为酰化试剂，条件温和、选择性高。',
      model: 'uspto50k',
      source: 'official',
      updatedAt: isoOffset(now, 3)
    },
    {
      id: 'demo-ana-2',
      scope: 'step',
      targetId: 'demo-stp-1',
      module: 'mechanism',
      title: '反应机理',
      text: '质子酸活化乙酸酐羰基 → 水杨酸酚羟基亲核进攻 → 质子转移 → 脱去乙酸生成乙酰水杨酸。',
      model: 'uspto50k',
      source: 'official',
      updatedAt: isoOffset(now, 3)
    },
    {
      id: 'demo-ana-3',
      scope: 'step',
      targetId: 'demo-stp-1',
      module: 'tlc',
      title: '点板/过柱 TLC',
      text: '展开剂推荐 PE:EA = 5:1（加 0.5% 冰醋酸抑制拖尾），UV254 显色，目标 Rf 约 0.42。',
      model: 'uspto50k',
      source: 'official',
      updatedAt: isoOffset(now, 3)
    },
    {
      id: 'demo-ana-4',
      scope: 'step',
      targetId: 'demo-stp-1',
      module: 'safety',
      title: '过程安全',
      text: '乙酸酐淬灭放热明显，需要分批倾入冰水；全程在通风橱内操作，远离明火。',
      model: 'uspto50k',
      source: 'official',
      updatedAt: isoOffset(now, 3)
    },
    {
      id: 'demo-ana-5',
      scope: 'step',
      targetId: 'demo-stp-2',
      module: 'conditions',
      title: '反应条件',
      text: 'EtOH/H2O 混合溶剂重结晶，65 °C 全溶后缓慢降温至 0 °C，可获得较大晶粒。',
      model: 'uspto50k',
      source: 'official',
      updatedAt: isoOffset(now, 10)
    }
  ];

  return { projects, routes, steps, experiments, notes, analyses };
}

export { buildDemoData };
export type { DemoData };
