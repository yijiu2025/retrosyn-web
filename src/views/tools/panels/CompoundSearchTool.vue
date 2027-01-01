<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue';
import {
  BookSearch,
  Camera,
  Check,
  LoaderCircle,
  MapPin,
  Pencil,
  Plus,
  Search,
  Share2,
  Trash2,
  X
} from '@lucide/vue';
import StructurePicker from '@/components/mol/StructurePicker.vue';
import StructurePreview from '@/components/mol/StructurePreview.vue';
import ShareImageSheet from '@/components/share/ShareImageSheet.vue';
import { useRetrosynStore } from '@/stores/retrosyn';
import { COMMON_REAGENTS, type CommonReagent } from '@/local/reagents';
import { ensureCompoundName, generateCompoundName } from '@/utils/chemName';
import { localMolecularInfo } from '@/utils/chemName';
import type { Reagent } from '@/local/types';
import type { ShareSpec } from '@/utils/shareImage';
import type { StructurePick } from '@/utils/structurePick';

const store = useRetrosynStore();

interface CompoundRow {
  key: string;
  name: string;
  smiles?: string;
  cas?: string;
  mw?: number;
  role?: string;
  note?: string;
  location?: string;
  locationPhoto?: string;
  mine: boolean;
  reagent?: Reagent;
  builtin?: CommonReagent;
}

const keyword = ref('');
const scope = ref<'all' | 'mine' | 'builtin'>('all');
const message = ref('');

function builtinRole(item: CommonReagent): string {
  if (item.kind === 'solvent') return '溶剂';
  if (item.kind === 'base') return '碱';
  if (item.kind === 'acid') return '酸';
  return '试剂';
}

const mineNames = computed(() => new Set(store.reagents.map(item => item.name.trim().toLowerCase())));

const mineRows = computed<CompoundRow[]>(() =>
  [...store.reagents]
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .map(item => ({
      key: `mine:${item.id}`,
      name: item.name,
      smiles: item.smiles,
      cas: item.cas,
      mw: item.mw,
      role: item.role,
      note: item.note,
      location: item.location,
      locationPhoto: item.locationPhoto,
      mine: true,
      reagent: item
    }))
);

const builtinRows = computed<CompoundRow[]>(() =>
  COMMON_REAGENTS.filter(item => !mineNames.value.has(item.name.trim().toLowerCase())).map(item => ({
    key: `builtin:${item.name}`,
    name: item.name,
    smiles: item.smiles,
    cas: item.cas,
    mw: item.mw,
    role: builtinRole(item),
    mine: false,
    builtin: item
  }))
);

function matches(row: CompoundRow, q: string): boolean {
  return [row.name, row.cas || '', row.role || '', row.note || '', row.location || ''].some(
    value => value.toLowerCase().includes(q)
  );
}

const rows = computed<CompoundRow[]>(() => {
  const q = keyword.value.trim().toLowerCase();
  const pool =
    scope.value === 'mine' ? mineRows.value : scope.value === 'builtin' ? builtinRows.value : [...mineRows.value, ...builtinRows.value];
  return q ? pool.filter(row => matches(row, q)) : pool;
});

/* ---------------- 自动命名与分子式估算 ---------------- */
const autoNameHint = ref('');
const nameTouched = ref(false);

function formulaFor(smiles: string): string {
  const info = localMolecularInfo(smiles);
  return info?.formula || '';
}

function clearAutoNameHint(): void {
  autoNameHint.value = '';
}

/** 从库 / 画板 / 拍照选择结构：带入结构、名称、CAS 与分子量 */
function onStructurePicked(pick: StructurePick): void {
  formError.value = '';
  form.value.smiles = pick.smiles;
  if (pick.source === 'draw') {
    if (!nameTouched.value) form.value.name = generateCompoundName(pick.smiles);
  } else if (pick.name) {
    form.value.name = pick.name;
    nameTouched.value = false;
  } else if (!form.value.name.trim()) {
    form.value.name = generateCompoundName(pick.smiles);
  }
  if (pick.cas) form.value.cas = pick.cas;
  const info = localMolecularInfo(pick.smiles);
  if (pick.molecularWeight !== undefined) form.value.mw = pick.molecularWeight;
  else if (info && form.value.mw === undefined) form.value.mw = info.molecularWeight;
  if (pick.source === 'library' && pick.builtin) form.value.source = 'builtin';
  else if (pick.source === 'photo') form.value.source = 'photo';
  else if (pick.source === 'draw') form.value.source = 'draw';
  autoNameHint.value = `已根据结构式设置名称「${form.value.name}」`;
}

/* ---------------- 分享化合物图片 ---------------- */
const shareOpen = ref(false);
const shareSpec = ref<ShareSpec | null>(null);

function openShare(row: CompoundRow): void {
  if (!row.smiles && !row.cas) {
    message.value = `「${row.name}」未填写结构式与 CAS，暂无可分享内容`;
    setTimeout(() => {
      message.value = '';
    }, 2200);
    return;
  }
  const info = row.smiles ? localMolecularInfo(row.smiles) : null;
  shareSpec.value = {
    kind: 'compound',
    compound: {
      name: row.name || generateCompoundName(row.smiles),
      smiles: row.smiles || '',
      cas: row.cas,
      molecularWeight: row.mw ?? info?.molecularWeight,
      formula: info?.formula,
      note: [row.role, row.location ? `存放：${row.location}` : ''].filter(Boolean).join(' · ') || row.note
    }
  };
  shareOpen.value = true;
}

function closeShare(): void {
  shareOpen.value = false;
}

function onKeydown(event: KeyboardEvent): void {
  if (event.key !== 'Escape') return;
  if (shareOpen.value) {
    shareOpen.value = false;
    return;
  }
  if (viewer.value) closeViewer();
  else if (editorOpen.value) closeEditor();
}

onMounted(() => {
  window.addEventListener('keydown', onKeydown);
  void store.init();
});

onUnmounted(() => {
  window.removeEventListener('keydown', onKeydown);
});

/* ---------------- 查看存放位置 ---------------- */
const viewer = ref<{ name: string; location?: string; photo?: string } | null>(null);

function openViewer(row: CompoundRow): void {
  if (!row.location && !row.locationPhoto) return;
  viewer.value = { name: row.name, location: row.location, photo: row.locationPhoto };
}

function closeViewer(): void {
  viewer.value = null;
}

/* ---------------- 添加 / 编辑物料 ---------------- */
type FormState = {
  name: string;
  cas: string;
  smiles: string;
  role: string;
  note: string;
  location: string;
  locationPhoto: string;
  source?: 'manual' | 'builtin' | 'draw' | 'photo';
  mw?: number;
  density?: number;
  purity?: number;
};

const editorOpen = ref(false);
const editingId = ref('');
const editorTitle = ref('添加化合物');
const formError = ref('');
const saving = ref(false);
const photoBusy = ref(false);
const photoInput = ref<HTMLInputElement | null>(null);
const form = ref<FormState>(blankForm());

const roleOptions = ['底物', '试剂', '溶剂', '催化剂', '碱', '酸', '添加剂'];

function blankForm(): FormState {
  return {
    name: '',
    cas: '',
    smiles: '',
    role: '试剂',
    note: '',
    location: '',
    locationPhoto: '',
    source: 'manual',
    mw: undefined,
    density: undefined,
    purity: 100
  };
}

function openAddBuiltin(item: CommonReagent): void {
  editingId.value = '';
  editorTitle.value = '添加到物料库';
  formError.value = '';
  autoNameHint.value = '';
  nameTouched.value = false;
  form.value = {
    ...blankForm(),
    name: item.name,
    cas: item.cas || '',
    smiles: item.smiles || '',
    role: builtinRole(item),
    source: 'builtin',
    mw: item.mw,
    density: item.density,
    purity: item.purity ?? 100
  };
  editorOpen.value = true;
}

function openEdit(reagent: Reagent): void {
  editingId.value = reagent.id;
  editorTitle.value = '编辑物料与位置';
  formError.value = '';
  autoNameHint.value = '';
  nameTouched.value = false;
  form.value = {
    name: reagent.name,
    cas: reagent.cas || '',
    smiles: reagent.smiles || '',
    role: reagent.role || '试剂',
    note: reagent.note || '',
    location: reagent.location || '',
    locationPhoto: reagent.locationPhoto || '',
    source: reagent.source,
    mw: reagent.mw,
    density: reagent.density,
    purity: reagent.purity ?? 100
  };
  editorOpen.value = true;
}

function openManual(): void {
  editingId.value = '';
  editorTitle.value = '手动添加化合物';
  formError.value = '';
  autoNameHint.value = '';
  nameTouched.value = false;
  form.value = blankForm();
  editorOpen.value = true;
}

function closeEditor(): void {
  editorOpen.value = false;
}

function pickLocationPhoto(): void {
  photoInput.value?.click();
}

function compressImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('读取图片失败'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('图片解析失败'));
      img.onload = () => {
        const maxSide = 960;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('当前浏览器不支持图片处理'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.72));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

async function onPhotoChosen(event: Event): Promise<void> {
  formError.value = '';
  const file = (event.target as HTMLInputElement).files?.[0];
  if (!file) return;
  photoBusy.value = true;
  try {
    form.value.locationPhoto = await compressImage(file);
  } catch (err) {
    formError.value = err instanceof Error ? err.message : '处理图片失败';
  } finally {
    photoBusy.value = false;
    if (photoInput.value) photoInput.value.value = '';
  }
}

function removeLocationPhoto(): void {
  form.value.locationPhoto = '';
}

async function saveForm(): Promise<void> {
  formError.value = '';
  message.value = '';
  const smiles = form.value.smiles.trim();
  const typedName = form.value.name.trim();
  if (!typedName && !smiles) {
    formError.value = '请填写化合物名称，或先选择 / 绘制结构式以便自动命名';
    return;
  }
  // 名称留空时根据结构式自动生成
  const finalName = ensureCompoundName(typedName, smiles) || typedName;
  const localInfo = smiles ? localMolecularInfo(smiles) : null;
  saving.value = true;
  try {
    await store.saveReagent({
      id: editingId.value || undefined,
      name: finalName,
      cas: form.value.cas,
      smiles,
      mw: form.value.mw ?? localInfo?.molecularWeight,
      density: form.value.density,
      purity: form.value.purity,
      role: form.value.role || undefined,
      note: form.value.note,
      location: form.value.location,
      locationPhoto: form.value.locationPhoto,
      source: editingId.value ? undefined : form.value.source
    });
    message.value = editingId.value ? `已更新「${finalName}」` : `已添加到物料库「${finalName}」`;
    editorOpen.value = false;
    setTimeout(() => {
      message.value = '';
    }, 2400);
  } catch (err) {
    formError.value = err instanceof Error ? err.message : '保存失败';
  } finally {
    saving.value = false;
  }
}

async function removeFromLibrary(): Promise<void> {
  if (!editingId.value) return;
  const target = store.reagents.find(item => item.id === editingId.value);
  if (!target) return;
  if (!window.confirm(`确认从物料库移除「${target.name}」？`)) return;
  await store.deleteReagent(target.id);
  message.value = `已从物料库移除「${target.name}」`;
  editorOpen.value = false;
  setTimeout(() => {
    message.value = '';
  }, 2400);
}

const scopeChips = computed(() => [
  { key: 'all' as const, label: '全部', count: mineRows.value.length + builtinRows.value.length },
  { key: 'mine' as const, label: '我的物料库', count: mineRows.value.length },
  { key: 'builtin' as const, label: '内置试剂', count: builtinRows.value.length }
]);

function clearKeyword(): void {
  keyword.value = '';
}
</script>

<template>
  <article class="glass-card tool-panel stack">
    <div class="search-box">
      <Search
        :size="18"
        class="muted"
      />
      <input
        v-model="keyword"
        class="search-box__input"
        placeholder="搜索名称、CAS 或存放位置"
      >
      <button
        v-if="keyword"
        class="icon-clear"
        type="button"
        aria-label="清空搜索"
        @click="clearKeyword"
      >
        <X :size="16" />
      </button>
    </div>

    <div class="chips-row">
      <button
        v-for="chip in scopeChips"
        :key="chip.key"
        class="chip"
        :class="{ 'is-active': scope === chip.key }"
        type="button"
        @click="scope = chip.key"
      >
        {{ chip.label }}
        <span class="chip-count">{{ chip.count }}</span>
      </button>
    </div>

    <div
      v-if="message"
      class="success-text"
    >
      {{ message }}
    </div>

    <div
      v-if="rows.length === 0"
      class="empty compound-empty"
    >
      <div>{{ keyword ? '没有匹配的化合物' : '物料库还是空的' }}</div>
      <button
        class="btn btn--sm btn--primary"
        type="button"
        @click="openManual"
      >
        <Plus :size="14" />
        手动添加化合物
      </button>
    </div>

    <div
      v-else
      class="compound-list"
    >
      <div
        v-for="row in rows"
        :key="row.key"
        class="compound-row"
      >
        <div class="compound-row__thumb">
          <StructurePreview
            v-if="row.smiles"
            :smiles="row.smiles"
            crisp
          />
          <div
            v-else
            class="compound-row__no-structure"
          >
            <BookSearch :size="16" />
          </div>
        </div>

        <div class="compound-row__text">
          <div class="compound-row__title">
            <strong>{{ row.name }}</strong>
            <span
              v-if="row.mine"
              class="chip chip--primary compound-row__mine"
            >我的物料库</span>
          </div>
          <span class="caption">
            {{ [row.role, row.cas, row.mw ? `MW ${row.mw}` : '', row.note].filter(Boolean).join(' · ') || '暂无 CAS / 参数' }}
          </span>

          <button
            v-if="row.mine && (row.location || row.locationPhoto)"
            class="compound-loc"
            type="button"
            @click="openViewer(row)"
          >
            <MapPin :size="13" />
            <span>{{ row.location || '查看位置照片' }}</span>
            <span
              v-if="row.locationPhoto"
              class="compound-loc__photo"
            >
              <img
                :src="row.locationPhoto"
                alt="存放位置照片"
              >
            </span>
          </button>
        </div>

        <div class="compound-row__actions">
          <button
            v-if="row.smiles || row.cas"
            class="btn btn--ghost btn--sm compound-row__share"
            type="button"
            aria-label="分享结构式图片"
            :title="`分享结构式图片：${row.name}`"
            @click="openShare(row)"
          >
            <Share2 :size="15" />
          </button>
          <button
            v-if="!row.mine && row.builtin"
            class="btn btn--sm btn--primary"
            type="button"
            @click="openAddBuiltin(row.builtin)"
          >
            <Plus :size="14" />
            添加
          </button>
          <button
            v-if="row.mine && row.reagent"
            class="btn btn--ghost btn--sm"
            type="button"
            aria-label="编辑物料与位置"
            @click="openEdit(row.reagent)"
          >
            <Pencil :size="15" />
          </button>
        </div>
      </div>
    </div>

    <div
      v-if="rows.length > 0"
      class="compound-foot"
    >
      <button
        class="btn btn--sm"
        type="button"
        @click="openManual"
      >
        <Plus :size="14" />
        手动添加化合物
      </button>
      <span class="caption">
        物料与位置照片仅保存在本机
      </span>
    </div>

    <!-- 位置查看弹窗 -->
    <div
      v-if="viewer"
      class="compound-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="存放位置"
      @click.self="closeViewer"
    >
      <section class="compound-dialog stack">
        <header class="row row--between">
          <div class="compound-dialog__title">
            <strong>{{ viewer.name }}</strong>
            <span
              v-if="viewer.location"
              class="caption row"
            >
              <MapPin :size="13" />
              {{ viewer.location }}
            </span>
          </div>
          <button
            class="btn btn--ghost btn--sm"
            type="button"
            aria-label="关闭位置查看"
            @click="closeViewer"
          >
            <X :size="16" />
          </button>
        </header>
        <img
          v-if="viewer.photo"
          :src="viewer.photo"
          alt="存放位置照片"
          class="compound-viewer-photo"
        >
        <div
          v-else
          class="caption"
        >
          该物料未记录位置照片
        </div>
        <div class="row row--wrap">
          <button
            class="btn btn--sm"
            type="button"
            @click="closeViewer"
          >
            关闭
          </button>
        </div>
      </section>
    </div>

    <!-- 添加 / 编辑物料弹窗 -->
    <div
      v-if="editorOpen"
      class="compound-overlay"
      role="dialog"
      aria-modal="true"
      :aria-label="editorTitle"
      @click.self="closeEditor"
    >
      <section class="compound-dialog compound-dialog--form stack">
        <header class="row row--between">
          <strong class="compound-dialog__heading">{{ editorTitle }}</strong>
          <button
            class="btn btn--ghost btn--sm"
            type="button"
            aria-label="关闭"
            @click="closeEditor"
          >
            <X :size="16" />
          </button>
        </header>

        <div class="field">
          <label for="compound-name">化合物名称</label>
          <input
            id="compound-name"
            v-model="form.name"
            class="input"
            placeholder="留空时根据结构式自动命名，例如：水杨酸"
            @input="clearAutoNameHint(); nameTouched = true"
          >
        </div>

        <div class="row row--wrap compound-fields">
          <div class="field">
            <label for="compound-cas">CAS 号</label>
            <input
              id="compound-cas"
              v-model="form.cas"
              class="input mono"
              placeholder="69-72-7"
            >
          </div>
          <div class="field">
            <label for="compound-role">角色</label>
            <select
              id="compound-role"
              v-model="form.role"
              class="select"
            >
              <option
                v-for="role in roleOptions"
                :key="role"
                :value="role"
              >
                {{ role }}
              </option>
            </select>
          </div>
        </div>

        <div class="field">
          <label>结构式（从库里搜 / 画 / 拍照）</label>
          <StructurePicker
            :current-smiles="form.smiles"
            :current-name="form.name"
            @select="onStructurePicked"
          />
          <span
            v-if="autoNameHint"
            class="caption auto-name-hint"
          >{{ autoNameHint }}</span>
          <span
            v-else-if="form.smiles && !form.name.trim()"
            class="caption"
          >名称留空时将在保存时自动生成</span>
        </div>

        <div
          v-if="form.smiles"
          class="compound-form-preview"
        >
          <StructurePreview
            :smiles="form.smiles"
            crisp
          />
          <span
            v-if="formulaFor(form.smiles)"
            class="caption compound-form-preview__meta"
          >分子式 {{ formulaFor(form.smiles) }} · 名称留空将自动命名为「{{ generateCompoundName(form.smiles) }}」</span>
        </div>

        <div class="field">
          <label for="compound-note">备注</label>
          <textarea
            id="compound-note"
            v-model="form.note"
            class="textarea"
            rows="2"
            placeholder="批次、供应商、开瓶日期等"
          />
        </div>

        <div class="compound-location">
          <div class="row">
            <MapPin :size="15" />
            <strong class="t-14 fw-600">存放位置（选填）</strong>
          </div>
          <div class="field">
            <label for="compound-location">位置文字</label>
            <input
              id="compound-location"
              v-model="form.location"
              class="input"
              placeholder="如：A 柜 3 层 2 格"
            >
          </div>
          <div class="row row--wrap">
            <button
              class="btn btn--sm"
              type="button"
              :disabled="photoBusy"
              @click="pickLocationPhoto"
            >
              <LoaderCircle
                v-if="photoBusy"
                :size="14"
                class="spin"
              />
              <Camera
                v-else
                :size="14"
              />
              {{ form.locationPhoto ? '重新拍照 / 换图' : '拍照 / 选择位置照片' }}
            </button>
            <button
              v-if="form.locationPhoto"
              class="btn btn--ghost btn--sm btn--danger"
              type="button"
              @click="removeLocationPhoto"
            >
              <Trash2 :size="14" />
              移除照片
            </button>
            <input
              ref="photoInput"
              type="file"
              accept="image/*"
              capture="environment"
              hidden
              @change="onPhotoChosen"
            >
          </div>
          <div
            v-if="form.locationPhoto"
            class="compound-photo-preview"
          >
            <img
              :src="form.locationPhoto"
              alt="存放位置照片预览"
            >
          </div>
          <span class="caption">拍一张货架/柜子的照片，之后搜到该化合物时可直接查看摆放位置；不拍也能保存。</span>
        </div>

        <div
          v-if="formError"
          class="error-text"
        >
          {{ formError }}
        </div>

        <footer class="compound-dialog__footer row row--between row--wrap">
          <button
            v-if="editingId"
            class="btn btn--ghost btn--sm btn--danger"
            type="button"
            @click="removeFromLibrary"
          >
            <Trash2 :size="14" />
            移出物料库
          </button>
          <span v-else />
          <div class="row">
            <button
              class="btn btn--sm"
              type="button"
              @click="closeEditor"
            >
              取消
            </button>
            <button
              class="btn btn--primary btn--sm"
              type="button"
              :disabled="saving"
              @click="saveForm"
            >
              <Check :size="14" />
              {{ saving ? '保存中…' : '保存到物料库' }}
            </button>
          </div>
        </footer>
      </section>
    </div>

    <ShareImageSheet
      :open="shareOpen"
      :spec="shareSpec"
      @close="closeShare"
    />
  </article>
</template>

<style scoped>
.tool-panel {
  overflow: hidden;
}

.icon-clear {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  flex-shrink: 0;
  padding: 0;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--text-tertiary);
  cursor: pointer;
}

.icon-clear:hover {
  background: var(--surface-subtle);
  color: var(--text);
}

.chip-count {
  margin-left: 4px;
  opacity: 0.7;
  font-variant-numeric: tabular-nums;
}

.compound-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  padding: 32px 16px;
}

.compound-list {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border: 1px solid var(--border);
  border-radius: 14px;
  background: var(--surface);
}

.compound-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border-bottom: 1px solid var(--border);
}

.compound-row:last-child {
  border-bottom: 0;
}

.compound-row__thumb {
  width: 66px;
  height: 48px;
  flex-shrink: 0;
  overflow: hidden;
  border: 1px solid var(--border);
  border-radius: 10px;
  background: var(--chem-bg);
}

.compound-row__thumb :deep(.structure-preview) {
  width: 100%;
  height: 100%;
  min-height: 0;
  padding: 2px;
  border: 0;
  border-radius: 0;
  background: transparent;
}

.compound-row__thumb :deep(.structure-preview__img) {
  max-width: 100%;
  max-height: 100%;
}

.compound-row__no-structure {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
  color: var(--text-tertiary);
}

.compound-row__text {
  display: flex;
  flex-direction: column;
  gap: 3px;
  flex: 1;
  min-width: 0;
}

.compound-row__title {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.compound-row__title strong {
  min-width: 0;
  overflow: hidden;
  font-size: 14px;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.compound-row__mine {
  flex-shrink: 0;
  height: 20px;
  padding: 0 6px;
  font-size: 10px;
}

.compound-row__text > .caption {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.compound-row__actions {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
}

.compound-row__share {
  padding: 0 9px;
  color: var(--text-muted);
}

.compound-row__share:hover {
  color: var(--accent);
}

.auto-name-hint {
  color: var(--success);
}

.compound-loc {
  display: inline-flex;
  align-items: center;
  align-self: flex-start;
  gap: 4px;
  width: fit-content;
  max-width: 100%;
  margin-top: 2px;
  padding: 2px 8px 2px 6px;
  border: 1px dashed var(--border-strong);
  border-radius: 8px;
  background: var(--surface-subtle);
  color: var(--text-muted);
  font-size: 11px;
  text-align: left;
  cursor: pointer;
}

.compound-loc > span:first-of-type {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.compound-loc__photo {
  display: inline-flex;
  width: 22px;
  height: 22px;
  flex-shrink: 0;
  overflow: hidden;
  border-radius: 5px;
  border: 1px solid var(--border);
}

.compound-loc__photo img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.compound-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}

.compound-overlay {
  position: fixed;
  inset: 0;
  z-index: 120;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  background: rgba(15, 23, 42, 0.42);
  backdrop-filter: blur(3px);
  -webkit-backdrop-filter: blur(3px);
}

.compound-dialog {
  width: min(540px, 100%);
  max-height: calc(100dvh - 32px);
  overflow-y: auto;
  gap: 12px;
  padding: 16px;
  border: 1px solid var(--border-strong);
  border-radius: 18px;
  background: var(--surface);
  box-shadow: var(--shadow-md);
}

.compound-dialog--form {
  gap: 12px;
}

.compound-dialog__title {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.compound-dialog__heading {
  font-size: 16px;
}

.compound-dialog__title strong {
  font-size: 16px;
  word-break: break-word;
}

.compound-viewer-photo {
  width: 100%;
  max-height: 60dvh;
  border: 1px solid var(--border);
  border-radius: 12px;
  object-fit: contain;
  background: var(--surface-subtle);
}

.compound-fields {
  align-items: flex-end;
}

.compound-fields > .field {
  flex: 1;
  min-width: 140px;
}

.compound-form-preview {
  display: flex;
  flex-direction: column;
  gap: 6px;
  overflow: hidden;
  padding-bottom: 8px;
  border: 1px solid var(--border);
  border-radius: 12px;
  background: var(--chem-bg);
}

.compound-form-preview__meta {
  padding: 0 12px;
  text-align: center;
  line-height: 1.5;
}

.compound-form-preview :deep(.structure-preview) {
  min-height: 120px;
  border: 0;
  border-radius: 0;
}

.compound-location {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px;
  border: 1px dashed var(--border-strong);
  border-radius: 14px;
  background: var(--surface-subtle);
}

.compound-photo-preview {
  overflow: hidden;
  border: 1px solid var(--border);
  border-radius: 12px;
  background: var(--surface);
}

.compound-photo-preview img {
  display: block;
  width: 100%;
  max-height: 180px;
  object-fit: contain;
}

.compound-dialog__footer {
  padding-top: 10px;
  border-top: 1px solid var(--border);
}

@media (max-width: 520px) {
  .compound-overlay {
    align-items: flex-end;
    padding: 0;
  }

  .compound-dialog {
    width: 100%;
    max-height: 92dvh;
    border-radius: 20px 20px 0 0;
    padding: 16px 16px calc(env(safe-area-inset-bottom, 0px) + 16px);
  }
}
</style>
