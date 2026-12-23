export interface MolAtom {
  id: number;
  element: string;
  x: number;
  y: number;
}

export interface MolBond {
  a: number;
  b: number;
  order: 1 | 2 | 3;
}

export interface MolGraph {
  atoms: MolAtom[];
  bonds: MolBond[];
}

const ELEMENTS = ['C', 'N', 'O', 'S', 'P', 'F', 'Cl', 'Br', 'I'] as const;

function bondSymbol(order: number): string {
  if (order === 2) return '=';
  if (order === 3) return '#';
  return '';
}

/**
 * 将简单分子图（元素+键级）转换为 SMILES 字符串（本地离线兜底）。
 * 支持链、支链与常见环；不处理电荷/立体化学/芳香标记，在线时服务端会规范化。
 */
function graphToSmiles(graph: MolGraph): string {
  const atomIds = graph.atoms.map(atom => atom.id);
  if (atomIds.length === 0) return '';
  const atomMap = new Map(graph.atoms.map(atom => [atom.id, atom]));
  const adj = new Map<number, Array<{ to: number; order: 1 | 2 | 3; bondKey: string }>>();
  for (const id of atomIds) adj.set(id, []);
  const edgeKey = (a: number, b: number): string => (a < b ? `${a}-${b}` : `${b}-${a}`);
  for (const bond of graph.bonds) {
    if (!atomMap.has(bond.a) || !atomMap.has(bond.b) || bond.a === bond.b) continue;
    adj.get(bond.a)?.push({ to: bond.b, order: bond.order, bondKey: edgeKey(bond.a, bond.b) });
    adj.get(bond.b)?.push({ to: bond.a, order: bond.order, bondKey: edgeKey(bond.a, bond.b) });
  }
  for (const id of atomIds) adj.get(id)?.sort((p, q) => p.to - q.to);

  const visited = new Set<number>();
  const parentEdge = new Map<number, string>();
  const treeEdges = new Set<string>();
  const ringEdges: Array<{ a: number; b: number; order: 1 | 2 | 3; key: string; label: string }> = [];
  const components: number[] = [];

  for (const start of atomIds) {
    if (visited.has(start)) continue;
    components.push(start);
    visited.add(start);
    const stack: number[] = [start];
    while (stack.length > 0) {
      const current = stack.pop() as number;
      for (const edge of adj.get(current) || []) {
        if (!visited.has(edge.to)) {
          visited.add(edge.to);
          treeEdges.add(edge.bondKey);
          parentEdge.set(edge.to, edge.bondKey);
          stack.push(edge.to);
        } else if (!treeEdges.has(edge.bondKey) && !ringEdges.some(item => item.key === edge.bondKey)) {
          ringEdges.push({ a: current, b: edge.to, order: edge.order, key: edge.bondKey, label: '' });
        }
      }
    }
  }

  let nextLabel = 1;
  const labelFor = (n: number): string => {
    if (n < 10) return String(n);
    return `%${n}`;
  };
  for (const edge of ringEdges) edge.label = labelFor(nextLabel++);

  const ringTokensAt = new Map<number, string[]>();
  for (const edge of ringEdges) {
    const first = Math.min(edge.a, edge.b);
    const second = Math.max(edge.a, edge.b);
    const listFirst = ringTokensAt.get(first) || [];
    listFirst.push(`${bondSymbol(edge.order)}${edge.label}`);
    ringTokensAt.set(first, listFirst);
    const listSecond = ringTokensAt.get(second) || [];
    listSecond.push(edge.label);
    ringTokensAt.set(second, listSecond);
  }

  const buildTree = (atomId: number, parentId: number | null, incomingOrder: 1 | 2 | 3): string => {
    const atom = atomMap.get(atomId);
    if (!atom) return '';
    const childEdges = (adj.get(atomId) || []).filter(
      edge => edge.to !== parentId && treeEdges.has(edge.bondKey) && parentEdge.get(edge.to) === edge.bondKey
    );
    const rings = ringTokensAt.get(atomId) || [];
    // 去掉重复环标签（同一条环边两端相同标签，但这里每端只有一个）
    const ringText = rings.join('');
    const prefix = parentId === null ? '' : bondSymbol(incomingOrder);
    const text = `${prefix}${atom.element}${ringText}`;
    if (childEdges.length === 0) return text;
    // SMILES 分支挂在当前原子上：除最后一个子节点外，其余都必须先放进括号，再继续主链
    const branches = childEdges
      .slice(0, -1)
      .map(child => `(${buildTree(child.to, atomId, child.order)})`)
      .join('');
    const last = childEdges[childEdges.length - 1];
    return text + branches + buildTree(last.to, atomId, last.order);
  };

  const rootEdgeCounts = components.map(start => {
    const edges = (adj.get(start) || []).filter(edge => edge.to !== 0 || true);
    return edges.length;
  });
  // 根节点应选度数最小的原子，避免把分支放在根上导致 SMILES 不合法
  const orderedComponents = [...components].sort((a, b) => {
    const da = (adj.get(a) || []).length;
    const db = (adj.get(b) || []).length;
    if (da !== db) return da - db;
    return a - b;
  });
  void rootEdgeCounts;
  return orderedComponents.map(start => buildTree(start, null, 1)).join('.');
}

/**
 * 生成 V2000 MOL 文本（用于服务端 RDKit 规范化解析）
 */
function graphToMolBlock(graph: MolGraph): string {
  const lines: string[] = [];
  lines.push('RetroSyn');
  lines.push('  RetroSyn local editor');
  lines.push('');
  lines.push(`${String(graph.atoms.length).padStart(3)}${String(graph.bonds.length).padStart(3)}  0  0  0  0  0  0  0  0999 V2000`);
  for (const atom of graph.atoms) {
    const x = (atom.x / 40).toFixed(4).padStart(10);
    const y = (-atom.y / 40).toFixed(4).padStart(10);
    lines.push(`${x}${y}    0.0000 ${atom.element.padEnd(3)} 0  0  0  0  0  0  0  0  0  0  0  0`);
  }
  for (const bond of graph.bonds) {
    lines.push(
      `${String(bond.a + 1).padStart(3)}${String(bond.b + 1).padStart(3)}${String(bond.order).padStart(3)}  0  0  0  0`
    );
  }
  lines.push('M  END');
  return lines.join('\n');
}

/**
 * 解析简单 V2000 MOL 文本为本地图（离线兜底；复杂文件交给服务端）
 */
function parseMolBlock(text: string): MolGraph | null {
  const lines = text.split(/\r?\n/);
  const countsIndex = lines.findIndex(line => line.includes('V2000'));
  if (countsIndex < 0) return null;
  const counts = lines[countsIndex];
  const atomCount = Number(counts.slice(0, 3).trim());
  const bondCount = Number(counts.slice(3, 6).trim());
  if (!Number.isFinite(atomCount) || atomCount <= 0) return null;
  const atoms: MolAtom[] = [];
  let offset = countsIndex + 1;
  for (let i = 0; i < atomCount; i++) {
    const line = lines[offset + i] || '';
    const x = Number(line.slice(0, 10).trim()) || 0;
    const y = Number(line.slice(10, 20).trim()) || 0;
    const element = (line.slice(31, 34).trim() || 'C').replace(/^[a-z]+/, '').replace(/^\d+/, '');
    atoms.push({ id: i, element: element || 'C', x: x * 40, y: -y * 40 });
  }
  offset += atomCount;
  const bonds: MolBond[] = [];
  for (let i = 0; i < bondCount; i++) {
    const line = lines[offset + i] || '';
    const a = Number(line.slice(0, 3).trim()) - 1;
    const b = Number(line.slice(3, 6).trim()) - 1;
    const order = Number(line.slice(6, 9).trim()) || 1;
    if (a >= 0 && b >= 0 && a < atomCount && b < atomCount) {
      bonds.push({ a, b, order: order === 2 || order === 3 ? (order as 2 | 3) : 1 });
    }
  }
  return { atoms, bonds };
}

export { ELEMENTS, graphToSmiles, graphToMolBlock, parseMolBlock };
