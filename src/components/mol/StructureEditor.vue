<script setup lang="ts">
import { computed, ref } from 'vue';
import { Eraser, Hexagon, Redo2, Trash2, Undo2 } from '@lucide/vue';
import { ELEMENTS, graphToMolBlock, graphToSmiles, parseMolBlock } from '@/utils/mol';
import type { MolAtom, MolBond, MolGraph } from '@/utils/mol';

const props = defineProps<{
  width?: number;
  height?: number;
}>();

const canvasWidth = computed(() => props.width || 360);
const canvasHeight = computed(() => props.height || 260);

const atoms = ref<MolAtom[]>([]);
const bonds = ref<MolBond[]>([]);
const nextAtomId = ref(0);
const selectedAtomId = ref<number | null>(null);
const currentElement = ref<string>('C');
const currentOrder = ref<1 | 2 | 3>(1);
const history = ref<MolGraph[]>([]);
const future = ref<MolGraph[]>([]);
const svgRef = ref<SVGSVGElement | null>(null);

const bondOrders: Array<{ value: 1 | 2 | 3; label: string }> = [
  { value: 1, label: '单键' },
  { value: 2, label: '双键' },
  { value: 3, label: '三键' }
];

function snapshot(): MolGraph {
  return {
    atoms: atoms.value.map(atom => ({ ...atom })),
    bonds: bonds.value.map(bond => ({ ...bond }))
  };
}

function pushHistory(): void {
  history.value.push(snapshot());
  if (history.value.length > 50) history.value.shift();
  future.value = [];
}

function restore(graph: MolGraph): void {
  atoms.value = graph.atoms.map(atom => ({ ...atom }));
  bonds.value = graph.bonds.map(bond => ({ ...bond }));
  nextAtomId.value = atoms.value.reduce((max, atom) => Math.max(max, atom.id), -1) + 1;
  selectedAtomId.value = null;
}

function undo(): void {
  const previous = history.value.pop();
  if (!previous) return;
  future.value.push(snapshot());
  restore(previous);
}

function redo(): void {
  const next = future.value.pop();
  if (!next) return;
  history.value.push(snapshot());
  restore(next);
}

function pointFromEvent(event: MouseEvent): { x: number; y: number } {
  const svg = svgRef.value;
  if (!svg) return { x: 80, y: 80 };
  const rect = svg.getBoundingClientRect();
  const x = ((event.clientX - rect.left) / rect.width) * canvasWidth.value;
  const y = ((event.clientY - rect.top) / rect.height) * canvasHeight.value;
  return { x: Math.round(x), y: Math.round(y) };
}

function addBond(a: number, b: number): void {
  if (a === b) return;
  const existing = bonds.value.find(
    bond => (bond.a === a && bond.b === b) || (bond.a === b && bond.b === a)
  );
  if (existing) {
    existing.order = currentOrder.value;
    return;
  }
  bonds.value.push({ a, b, order: currentOrder.value });
}

function onCanvasClick(event: MouseEvent): void {
  if (event.target !== svgRef.value && !(event.target as Element).classList.contains('editor-bg')) return;
  const point = pointFromEvent(event);
  pushHistory();
  const newAtom: MolAtom = {
    id: nextAtomId.value,
    element: currentElement.value,
    x: point.x,
    y: point.y
  };
  nextAtomId.value += 1;
  atoms.value.push(newAtom);
  if (selectedAtomId.value !== null) addBond(selectedAtomId.value, newAtom.id);
  selectedAtomId.value = newAtom.id;
}

function onAtomClick(atom: MolAtom, event: MouseEvent): void {
  event.stopPropagation();
  if (selectedAtomId.value === null) {
    selectedAtomId.value = atom.id;
    return;
  }
  if (selectedAtomId.value === atom.id) {
    selectedAtomId.value = null;
    return;
  }
  pushHistory();
  addBond(selectedAtomId.value, atom.id);
  selectedAtomId.value = atom.id;
}

function chooseElement(element: string): void {
  currentElement.value = element;
  if (selectedAtomId.value !== null) {
    const atom = atoms.value.find(item => item.id === selectedAtomId.value);
    if (atom && atom.element !== element) {
      pushHistory();
      atom.element = element;
    }
  }
}

function deleteSelected(): void {
  if (selectedAtomId.value === null) return;
  pushHistory();
  const id = selectedAtomId.value;
  atoms.value = atoms.value.filter(atom => atom.id !== id);
  bonds.value = bonds.value.filter(bond => bond.a !== id && bond.b !== id);
  selectedAtomId.value = null;
}

function clearAll(): void {
  if (atoms.value.length === 0) return;
  pushHistory();
  atoms.value = [];
  bonds.value = [];
  selectedAtomId.value = null;
}

function addBenzene(): void {
  pushHistory();
  const baseX = selectedAtomId.value !== null
    ? (atoms.value.find(atom => atom.id === selectedAtomId.value)?.x || 180) + 90
    : 180;
  const baseY = selectedAtomId.value !== null
    ? (atoms.value.find(atom => atom.id === selectedAtomId.value)?.y || 130)
    : 130;
  const startId = nextAtomId.value;
  const ids: number[] = [];
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 3) * i - Math.PI / 2;
    const atom: MolAtom = {
      id: nextAtomId.value,
      element: 'C',
      x: Math.round(baseX + Math.cos(angle) * 46),
      y: Math.round(baseY + Math.sin(angle) * 46)
    };
    ids.push(atom.id);
    atoms.value.push(atom);
    nextAtomId.value += 1;
  }
  for (let i = 0; i < 6; i++) {
    bonds.value.push({ a: ids[i], b: ids[(i + 1) % 6], order: i % 2 === 0 ? 2 : 1 });
  }
  selectedAtomId.value = startId;
}

function loadMol(text: string): boolean {
  const graph = parseMolBlock(text);
  if (!graph) return false;
  pushHistory();
  restore(graph);
  return true;
}

function getGraph(): MolGraph {
  return snapshot();
}

function getSmiles(): string {
  return graphToSmiles(snapshot());
}

function getMolBlock(): string {
  return graphToMolBlock(snapshot());
}

const atomMap = computed(() => new Map(atoms.value.map(atom => [atom.id, atom])));

function bondLines(bond: MolBond): Array<{ x1: number; y1: number; x2: number; y2: number }> {
  const a = atomMap.value.get(bond.a);
  const b = atomMap.value.get(bond.b);
  if (!a || !b) return [];
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const offsets = bond.order === 1 ? [0] : bond.order === 2 ? [-3, 3] : [-5, 0, 5];
  return offsets.map(offset => ({
    x1: a.x + nx * offset,
    y1: a.y + ny * offset,
    x2: b.x + nx * offset,
    y2: b.y + ny * offset
  }));
}

defineExpose({ getGraph, getSmiles, getMolBlock, loadMol, clearAll });
</script>

<template>
  <div class="editor stack">
    <div class="row row--wrap editor__toolbar">
      <div class="row row--wrap">
        <button
          v-for="element in ELEMENTS"
          :key="element"
          class="btn btn--sm"
          :class="{ 'btn--primary': currentElement === element }"
          type="button"
          @click="chooseElement(element)"
        >
          {{ element }}
        </button>
      </div>
      <div class="row row--wrap">
        <button
          v-for="item in bondOrders"
          :key="item.value"
          class="btn btn--sm"
          :class="{ 'btn--primary': currentOrder === item.value }"
          type="button"
          @click="currentOrder = item.value"
        >
          {{ item.label }}
        </button>
      </div>
      <div class="row row--wrap">
        <button
          class="btn btn--sm"
          type="button"
          title="添加苯环"
          @click="addBenzene"
        >
          <Hexagon :size="14" />
          苯环
        </button>
        <button
          class="btn btn--sm"
          type="button"
          :disabled="history.length === 0"
          title="撤销"
          @click="undo"
        >
          <Undo2 :size="14" />
        </button>
        <button
          class="btn btn--sm"
          type="button"
          :disabled="future.length === 0"
          title="重做"
          @click="redo"
        >
          <Redo2 :size="14" />
        </button>
        <button
          class="btn btn--sm btn--danger"
          type="button"
          :disabled="selectedAtomId === null"
          title="删除选中原子"
          @click="deleteSelected"
        >
          <Trash2 :size="14" />
        </button>
        <button
          class="btn btn--sm btn--danger"
          type="button"
          title="清空"
          @click="clearAll"
        >
          <Eraser :size="14" />
        </button>
      </div>
    </div>
    <svg
      ref="svgRef"
      class="editor__canvas"
      :viewBox="`0 0 ${canvasWidth} ${canvasHeight}`"
      role="img"
      aria-label="结构式绘制画布"
      @click="onCanvasClick"
    >
      <rect
        class="editor-bg"
        x="0"
        y="0"
        :width="canvasWidth"
        :height="canvasHeight"
      />
      <g
        v-for="(bond, index) in bonds"
        :key="`b-${index}`"
      >
        <line
          v-for="(line, lineIndex) in bondLines(bond)"
          :key="lineIndex"
          :x1="line.x1"
          :y1="line.y1"
          :x2="line.x2"
          :y2="line.y2"
          class="editor__bond"
        />
      </g>
      <g
        v-for="atom in atoms"
        :key="atom.id"
        class="editor__atom"
        :transform="`translate(${atom.x}, ${atom.y})`"
        @click="onAtomClick(atom, $event)"
      >
        <circle
          :r="atom.id === selectedAtomId ? 17 : 14"
          :class="{ 'editor__atom-circle--selected': atom.id === selectedAtomId }"
        />
        <text
          text-anchor="middle"
          dominant-baseline="central"
        >{{ atom.element }}</text>
      </g>
    </svg>
    <div class="caption">
      点击空白处添加原子并自动与上一个原子成键；点击已有原子可续接或改键级；选中原子后点元素按钮可改元素。
    </div>
  </div>
</template>

<style scoped>
.editor__canvas {
  width: 100%;
  height: auto;
  min-height: 240px;
  border: 1px solid var(--rs-border);
  border-radius: var(--rs-radius-sm);
  background: #fff;
  touch-action: manipulation;
  user-select: none;
}

.editor-bg {
  fill: #fff;
}

.editor__bond {
  stroke: #1f2937;
  stroke-width: 2;
  stroke-linecap: round;
}

.editor__atom {
  cursor: pointer;
}

.editor__atom circle {
  fill: #ffffff;
  stroke: #9ca3af;
  stroke-width: 1;
}

.editor__atom-circle--selected {
  fill: rgba(37, 99, 235, 0.12) !important;
  stroke: var(--rs-primary) !important;
  stroke-width: 2 !important;
}

.editor__atom text {
  font-size: 13px;
  font-weight: 600;
  fill: #111827;
}
</style>
