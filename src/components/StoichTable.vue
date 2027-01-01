<script setup lang="ts">
import { Plus, SlidersHorizontal, Trash2 } from '@lucide/vue';
import { useRouter } from 'vue-router';
import StructurePreview from '@/components/mol/StructurePreview.vue';
import { newId } from '@/local/db';
import type { StoichRow } from '@/local/types';

const props = defineProps<{
  modelValue: StoichRow[];
  baseMmol: number;
  /** 提供步骤 ID 时可进入独立物料设置页；否则作为工具页只做本地计算 */
  stepId?: string;
  /** 跳转物料设置页前先落盘当前条件，避免行内未保存改动丢失 */
  beforeOpen?: () => Promise<void> | void;
}>();

const emit = defineEmits<{
  'update:modelValue': [rows: StoichRow[]];
  'update:baseMmol': [value: number];
}>();

const router = useRouter();

async function openMaterial(materialId?: string): Promise<void> {
  if (!props.stepId) return;
  if (props.beforeOpen) {
    try {
      await props.beforeOpen();
    } catch {
      // 保存失败也继续进入设置页，避免阻断操作
    }
  }
  await router.push({
    name: 'stepMaterial',
    params: { stepId: props.stepId },
    query: materialId ? { materialId } : undefined
  });
}

function updateRow(index: number, patch: Partial<StoichRow>): void {
  const next = props.modelValue.map((row, i) => (i === index ? { ...row, ...patch } : row));
  emit('update:modelValue', next);
}

function addRow(): void {
  if (props.stepId) {
    openMaterial();
    return;
  }
  emit('update:modelValue', [
    ...props.modelValue,
    { id: newId('re'), name: '', mw: undefined, equiv: 1, purity: 100, unit: 'mg' }
  ]);
}

function removeRow(index: number): void {
  emit(
    'update:modelValue',
    props.modelValue.filter((_, i) => i !== index)
  );
}

function purityFactor(row: StoichRow): number {
  const p = Number(row.purity);
  return p > 0 && p <= 100 ? p / 100 : 1;
}

/** 理论质量（mg），已按纯度折算 */
function massMg(row: StoichRow): number | null {
  const mw = Number(row.mw);
  const equiv = Number(row.equiv);
  if (!mw || !equiv || !props.baseMmol) return row.massMg ?? null;
  return (props.baseMmol * equiv * mw) / purityFactor(row);
}

function volumeMl(row: StoichRow): number | null {
  const mg = massMg(row);
  const density = Number(row.density);
  if (mg === null || !density) return null;
  return mg / 1000 / density;
}

/** 按当前单位显示质量或体积 */
function displayAmount(row: StoichRow): string {
  const mg = massMg(row);
  if (mg === null) return '';
  if (row.unit === 'g') return (mg / 1000).toFixed(4);
  if (row.unit === 'mL') {
    const ml = volumeMl(row);
    return ml === null ? '' : ml.toFixed(3);
  }
  return mg.toFixed(1);
}

function amountPlaceholder(row: StoichRow): string {
  if (row.unit === 'g') return 'g';
  if (row.unit === 'mL') return 'mL（需密度）';
  return 'mg';
}

/** 用户输入的质量/体积统一折算回 mg 后反算当量 */
function setAmount(row: StoichRow, index: number, raw: string): void {
  const input = Number(raw);
  if (!Number.isFinite(input) || raw === '') return;
  let mg = input;
  if (row.unit === 'g') {
    mg = input * 1000;
  } else if (row.unit === 'mL') {
    const density = Number(row.density);
    if (!density) return;
    mg = input * density * 1000;
  }
  const mw = Number(row.mw);
  if (mw > 0 && props.baseMmol > 0) {
    const equiv = (mg * purityFactor(row)) / (props.baseMmol * mw);
    updateRow(index, { massMg: mg, equiv: Number(equiv.toFixed(3)) });
  } else {
    updateRow(index, { massMg: mg });
  }
}
</script>

<template>
  <div class="stoich stack">
    <div class="row row--between row--wrap">
      <div class="field stoich__base">
        <label>基准投料（mmol）</label>
        <input
          class="input"
          type="number"
          min="0"
          step="0.01"
          :value="baseMmol"
          @input="emit('update:baseMmol', Number(($event.target as HTMLInputElement).value) || 0)"
        >
      </div>
      <button
        class="btn btn--primary btn--sm"
        type="button"
        @click="addRow"
      >
        <Plus :size="14" />
        添加物料
      </button>
    </div>
    <div
      v-if="modelValue.length === 0"
      class="empty"
    >
      {{ stepId ? '暂无投料，点击「添加物料」进入物料设置页录入结构、CAS 与参数' : '暂无投料，点击「添加物料」开始计算' }}
    </div>
    <template v-else>
      <div class="caption stoich__scroll-hint">
        ← 左右滑动查看完整投料列 →
      </div>
      <div class="table-wrap">
        <table class="table">
          <thead>
            <tr>
              <th class="sticky-col">
                物料
              </th>
              <th>角色</th>
              <th>MW</th>
              <th>当量</th>
              <th>纯度 %</th>
              <th>质量 / 体积</th>
              <th>密度 g/mL</th>
              <th>单位</th>
              <th />
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="(row, index) in modelValue"
              :key="row.id"
            >
              <td class="sticky-col">
                <div class="stoich__mat">
                  <button
                    v-if="stepId"
                    class="stoich__thumb"
                    type="button"
                    aria-label="设置物料"
                    @click="openMaterial(row.id)"
                  >
                    <StructurePreview
                      v-if="row.smiles"
                      :smiles="row.smiles"
                    />
                    <Plus
                      v-else
                      :size="16"
                    />
                  </button>
                  <div class="stoich__mat-text">
                    <input
                      placeholder="名称"
                      :value="row.name"
                      @input="updateRow(index, { name: ($event.target as HTMLInputElement).value })"
                    >
                    <button
                      v-if="stepId"
                      class="stoich__detail-link"
                      type="button"
                      @click="openMaterial(row.id)"
                    >
                      <SlidersHorizontal :size="12" />
                      详细设置
                    </button>
                  </div>
                </div>
              </td>
              <td>
                <input
                  placeholder="角色"
                  :value="row.role || ''"
                  @input="updateRow(index, { role: ($event.target as HTMLInputElement).value })"
                >
              </td>
              <td>
                <input
                  type="number"
                  step="0.01"
                  placeholder="MW"
                  :value="row.mw"
                  @input="updateRow(index, { mw: Number(($event.target as HTMLInputElement).value) || undefined })"
                >
              </td>
              <td>
                <input
                  type="number"
                  step="0.01"
                  :value="row.equiv"
                  @input="updateRow(index, { equiv: Number(($event.target as HTMLInputElement).value) || 0 })"
                >
              </td>
              <td>
                <input
                  type="number"
                  step="1"
                  :value="row.purity ?? 100"
                  @input="updateRow(index, { purity: Number(($event.target as HTMLInputElement).value) || 100 })"
                >
              </td>
              <td>
                <input
                  type="number"
                  step="0.1"
                  :placeholder="amountPlaceholder(row)"
                  :value="displayAmount(row)"
                  @input="setAmount(row, index, ($event.target as HTMLInputElement).value)"
                >
              </td>
              <td>
                <input
                  type="number"
                  step="0.01"
                  placeholder="g/mL"
                  :value="row.density"
                  @input="updateRow(index, { density: Number(($event.target as HTMLInputElement).value) || undefined })"
                >
              </td>
              <td>
                <select
                  class="select stoich__unit"
                  :value="row.unit || 'mg'"
                  @change="updateRow(index, { unit: ($event.target as HTMLSelectElement).value as StoichRow['unit'] })"
                >
                  <option value="mg">
                    mg
                  </option>
                  <option value="g">
                    g
                  </option>
                  <option value="mL">
                    mL
                  </option>
                </select>
              </td>
              <td>
                <button
                  class="btn btn--ghost btn--sm btn--danger"
                  type="button"
                  aria-label="删除物料"
                  @click="removeRow(index)"
                >
                  <Trash2 :size="14" />
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div class="caption">
        质量按 当量 × 基准 mmol × MW ÷ 纯度 自动换算；修改质量或体积会反算当量。
      </div>
    </template>
  </div>
</template>

<style scoped>
.stoich__base {
  width: 160px;
}

.stoich__scroll-hint {
  text-align: center;
}

.stoich :deep(.table) {
  min-width: 900px;
}

.stoich .sticky-col {
  position: sticky;
  left: 0;
  z-index: 1;
  background: var(--surface);
  box-shadow: 1px 0 0 var(--border);
}

.stoich thead .sticky-col {
  z-index: 2;
  background: var(--surface-subtle);
}

.stoich__thumbs {
  display: flex;
  align-items: center;
}

.stoich__mat {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.stoich__thumb {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 42px;
  height: 42px;
  padding: 0;
  flex-shrink: 0;
  overflow: hidden;
  border: 1px solid var(--border);
  border-radius: 10px;
  background: var(--chem-bg);
  color: var(--text-muted);
  cursor: pointer;
}

.stoich__thumb :deep(.structure-preview) {
  width: 100%;
  height: 100%;
  min-height: 0;
  padding: 2px;
  border: 0;
  border-radius: 0;
  background: transparent;
}

.stoich__thumb :deep(.structure-preview__img) {
  max-width: 100%;
  max-height: 100%;
}

.stoich__mat-text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.stoich__detail-link {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--accent);
  font-size: 11px;
  cursor: pointer;
}

.stoich__unit {
  min-width: 68px;
  min-height: 30px;
  padding: 2px 4px;
  font-family: var(--font-mono);
  font-size: 12px;
}

@media (max-width: 767px) {
  .stoich :deep(.table) {
    min-width: 860px;
  }

  .stoich :deep(.table th),
  .stoich :deep(.table td) {
    padding: 8px 6px;
  }

  .stoich :deep(.table input) {
    min-width: 48px;
  }

  .stoich .sticky-col {
    min-width: 132px;
  }
}

@media (min-width: 768px) {
  .stoich__scroll-hint {
    display: none;
  }
}

@media (min-width: 1024px) {
  .stoich :deep(.table) {
    min-width: 0;
  }
}
</style>
