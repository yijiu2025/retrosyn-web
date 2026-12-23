<script setup lang="ts">
import { Plus, Trash2 } from '@lucide/vue';
import { newId } from '@/local/db';
import type { StoichRow } from '@/local/types';

const props = defineProps<{
  modelValue: StoichRow[];
  baseMmol: number;
}>();

const emit = defineEmits<{
  'update:modelValue': [rows: StoichRow[]];
  'update:baseMmol': [value: number];
}>();

function updateRow(index: number, patch: Partial<StoichRow>): void {
  const next = props.modelValue.map((row, i) => (i === index ? { ...row, ...patch } : row));
  emit('update:modelValue', next);
}

function addRow(): void {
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

function setMass(row: StoichRow, index: number, raw: string): void {
  const mass = Number(raw);
  if (!Number.isFinite(mass)) return;
  const mw = Number(row.mw);
  if (mw > 0 && props.baseMmol > 0) {
    const equiv = (mass * purityFactor(row)) / (props.baseMmol * mw);
    updateRow(index, { massMg: mass, equiv: Number(equiv.toFixed(3)) });
  } else {
    updateRow(index, { massMg: mass });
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
        class="btn btn--sm"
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
      暂无投料，点击「添加物料」开始计算
    </div>
    <div
      v-else
      class="table-wrap"
    >
      <table class="table">
        <thead>
          <tr>
            <th>物料</th>
            <th>MW</th>
            <th>当量</th>
            <th>纯度%</th>
            <th>质量</th>
            <th>密度</th>
            <th>体积</th>
            <th />
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="(row, index) in modelValue"
            :key="row.id"
          >
            <td style="min-width: 116px">
              <input
                placeholder="名称"
                :value="row.name"
                @input="updateRow(index, { name: ($event.target as HTMLInputElement).value })"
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
            <td style="min-width: 82px">
              <input
                type="number"
                step="0.1"
                :value="massMg(row)?.toFixed(1) ?? ''"
                placeholder="mg"
                @input="setMass(row, index, ($event.target as HTMLInputElement).value)"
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
                class="select"
                style="min-height: 30px; padding: 2px 4px; font-size: 12px"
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
              <div
                v-if="row.unit === 'mL' && volumeMl(row) !== null"
                class="caption"
              >
                {{ volumeMl(row)?.toFixed(3) }} mL
              </div>
            </td>
            <td>
              <button
                class="btn btn--ghost btn--sm btn--danger"
                type="button"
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
      质量按 当量 × 基准 mmol × MW ÷ 纯度 自动换算；修改质量会反算当量。
    </div>
  </div>
</template>

<style scoped>
.stoich__base {
  width: 160px;
}
</style>
