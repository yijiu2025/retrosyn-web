/**
 * 分享图片合成（纯前端 Canvas，离线可用）：
 * - 结构式卡片：结构式 + 化合物名称 + CAS/分子式/分子量 + SMILES
 * - 合成路线卡片：路线名称 + 目标产物 + 各步骤（结构式缩略图、产物名、前体）
 * 输出 PNG Blob，可下载保存到相册、调用系统分享或复制到剪贴板。
 */
import SmilesDrawer from 'smiles-drawer';

export interface CompoundShareData {
  name: string;
  smiles: string;
  cas?: string;
  formula?: string;
  molecularWeight?: number | string;
  note?: string;
}

export interface RouteShareStep {
  index: number;
  name: string;
  smiles?: string;
  reactants?: string[];
}

export interface RouteShareData {
  projectName?: string;
  routeName: string;
  description?: string;
  targetName?: string;
  targetSmiles?: string;
  targetCas?: string;
  steps: RouteShareStep[];
}

export type ShareSpec =
  | { kind: 'compound'; compound: CompoundShareData }
  | { kind: 'route'; route: RouteShareData };

const W = 640;
const SCALE = 2;
const PAD_X = 28;
const CARD_X = 28;
const CARD_W = W - CARD_X * 2;
const CARD_PAD = 26;
const INNER_X = CARD_X + CARD_PAD;
const INNER_W = CARD_W - CARD_PAD * 2;
const CARD_TOP = 88;
const MAX_H = 1800;

const FONT = '"PingFang SC", "Microsoft YaHei", "Noto Sans SC", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
const MONO = 'ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, "Courier New", monospace';

const COLORS = {
  text: '#0f172a',
  muted: '#64748b',
  faint: '#94a3b8',
  border: '#e2e8f0',
  soft: '#f8fafc',
  accent: '#2563eb',
  accentSoft: '#eaf1ff',
  white: '#ffffff'
};

function toBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('图片加载失败'));
    img.src = src;
  });
}

async function structureImage(
  smiles: string | undefined,
  width: number,
  height: number,
  crisp: boolean
): Promise<HTMLImageElement | null> {
  const raw = (smiles || '').trim();
  if (!raw) return null;
  try {
    const tree = await new Promise<unknown>((resolve, reject) => {
      SmilesDrawer.parse(raw, resolve, reject);
    });
    const drawer = new SmilesDrawer.SvgDrawer({
      width,
      height,
      padding: 14,
      compactDrawing: true,
      terminalCarbons: false,
      bondThickness: 1.3,
      fontSizeLarge: crisp ? 18 : 12,
      fontSizeSmall: crisp ? 12 : 9
    });
    const svg = drawer.draw(tree, null, 'light', false);
    if (!svg) return null;
    const clone = svg.cloneNode(true) as SVGSVGElement;
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    clone.setAttribute('width', String(width));
    clone.setAttribute('height', String(height));
    const markup = new XMLSerializer().serializeToString(clone);
    const url = `data:image/svg+xml;base64,${toBase64(markup)}`;
    return await loadImage(url);
  } catch {
    return null;
  }
}

function roundRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function fillRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill: string,
  stroke?: string
): void {
  roundRectPath(ctx, x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

function setFont(ctx: CanvasRenderingContext2D, weight: number, size: number, mono = false): void {
  ctx.font = `${weight} ${size}px ${mono ? MONO : FONT}`;
}

interface WrapResult {
  lines: string[];
  truncated: boolean;
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): WrapResult {
  const source = (text || '').replace(/\r/g, '').trim();
  if (!source) return { lines: [], truncated: false };
  const paragraphs = source.split('\n');
  const lines: string[] = [];
  let truncated = false;

  const pushWithEllipsis = (value: string): string => {
    let out = value;
    while (out.length > 0 && ctx.measureText(`${out}…`).width > maxWidth) out = out.slice(0, -1);
    return `${out}…`;
  };

  for (const paragraph of paragraphs) {
    if (lines.length >= maxLines) {
      truncated = true;
      break;
    }
    if (ctx.measureText(paragraph).width <= maxWidth) {
      lines.push(paragraph);
      continue;
    }
    // 英文/数字长串按字符切分；中文同样按字符切分并优先在标点/空格处断行
    let current = '';
    for (const char of Array.from(paragraph)) {
      const next = current + char;
      if (ctx.measureText(next).width <= maxWidth) {
        current = next;
        continue;
      }
      if (lines.length === maxLines - 1) {
        lines.push(pushWithEllipsis(next));
        truncated = true;
        break;
      }
      lines.push(current);
      current = char.trim() ? char : '';
    }
    if (truncated) break;
    if (current) {
      if (lines.length >= maxLines) {
        truncated = true;
        break;
      }
      lines.push(current);
    }
  }

  if (!truncated && lines.length > maxLines) {
    truncated = true;
    lines.length = maxLines;
  }
  return { lines, truncated };
}

function drawLines(
  ctx: CanvasRenderingContext2D,
  lines: string[],
  x: number,
  y: number,
  lineHeight: number,
  color: string
): number {
  ctx.fillStyle = color;
  ctx.textBaseline = 'top';
  let cursor = y;
  for (const line of lines) {
    ctx.fillText(line, x, cursor);
    cursor += lineHeight;
  }
  return cursor;
}

function formatDate(date = new Date()): string {
  const pad = (n: number): string => String(n).padStart(2, '0');
  return `${date.getFullYear()}/${pad(date.getMonth() + 1)}/${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function drawBrand(ctx: CanvasRenderingContext2D, y: number, subtitle: string): void {
  const size = 34;
  const x = CARD_X;
  fillRoundRect(ctx, x, y, size, size, 10, COLORS.accent);
  ctx.fillStyle = '#ffffff';
  setFont(ctx, 800, 19);
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.fillText('R', x + size / 2, y + size / 2 + 1);
  ctx.textAlign = 'left';
  setFont(ctx, 700, 20);
  ctx.fillStyle = COLORS.text;
  ctx.fillText('RetroSyn', x + size + 12, y + size / 2 + 1);
  setFont(ctx, 500, 12);
  ctx.fillStyle = COLORS.faint;
  ctx.textAlign = 'right';
  ctx.fillText(subtitle, W - PAD_X, y + size / 2 + 1);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
}

function drawChip(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  label: string
): number {
  setFont(ctx, 600, 12);
  const w = Math.ceil(ctx.measureText(label).width) + 22;
  fillRoundRect(ctx, x, y, w, 26, 13, COLORS.accentSoft);
  ctx.fillStyle = COLORS.accent;
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 11, y + 14);
  ctx.textBaseline = 'top';
  return w;
}

function drawStructureBox(
  ctx: CanvasRenderingContext2D,
  y: number,
  height: number,
  image: HTMLImageElement | null,
  emptyText: string
): number {
  fillRoundRect(ctx, INNER_X, y, INNER_W, height, 18, COLORS.soft, COLORS.border);
  if (image) {
    const pad = 14;
    const availW = INNER_W - pad * 2;
    const availH = height - pad * 2;
    const ratio = Math.min(availW / image.width, availH / image.height);
    const drawW = image.width * ratio;
    const drawH = image.height * ratio;
    ctx.drawImage(image, INNER_X + (INNER_W - drawW) / 2, y + (height - drawH) / 2, drawW, drawH);
  } else {
    setFont(ctx, 500, 14);
    ctx.fillStyle = COLORS.faint;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(emptyText, INNER_X + INNER_W / 2, y + height / 2);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
  }
  return y + height;
}

function drawMetaPills(
  ctx: CanvasRenderingContext2D,
  items: Array<{ label: string; value: string }>,
  startY: number
): number {
  if (items.length === 0) return startY;
  let x = INNER_X;
  let y = startY;
  const gap = 8;
  const h = 34;
  for (const item of items) {
    setFont(ctx, 500, 11.5);
    const labelW = ctx.measureText(item.label).width;
    setFont(ctx, 600, 13);
    const valueW = ctx.measureText(item.value).width;
    const w = Math.ceil(labelW + valueW + 12 + 24);
    if (x + w > INNER_X + INNER_W) {
      x = INNER_X;
      y += h + gap;
    }
    fillRoundRect(ctx, x, y, w, h, 10, COLORS.soft, COLORS.border);
    ctx.textBaseline = 'middle';
    setFont(ctx, 500, 11.5);
    ctx.fillStyle = COLORS.faint;
    ctx.fillText(item.label, x + 12, y + h / 2 + 0.5);
    setFont(ctx, 600, 13);
    ctx.fillStyle = COLORS.text;
    ctx.fillText(item.value, x + 12 + labelW + 6, y + h / 2 + 0.5);
    ctx.textBaseline = 'top';
    x += w + gap;
  }
  return y + h;
}

function drawSmilesBlock(ctx: CanvasRenderingContext2D, smiles: string, startY: number): number {
  const raw = smiles.trim();
  if (!raw) return startY;
  const innerPad = 14;
  setFont(ctx, 500, 13, true);
  const wrapped = wrapLines(ctx, raw, INNER_W - innerPad * 2, 3);
  const lineH = 20;
  const boxH = innerPad + 16 + 6 + wrapped.lines.length * lineH + innerPad - 4;
  fillRoundRect(ctx, INNER_X, startY, INNER_W, boxH, 14, '#f1f5f9');
  setFont(ctx, 600, 11);
  ctx.fillStyle = COLORS.faint;
  ctx.fillText('SMILES', INNER_X + innerPad, startY + innerPad);
  setFont(ctx, 500, 13, true);
  drawLines(ctx, wrapped.lines, INNER_X + innerPad, startY + innerPad + 20, lineH, '#334155');
  return startY + boxH;
}

function drawFooter(ctx: CanvasRenderingContext2D, y: number, left: string, right: string): number {
  ctx.strokeStyle = COLORS.border;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(INNER_X, y);
  ctx.lineTo(INNER_X + INNER_W, y);
  ctx.stroke();
  const textY = y + 16;
  ctx.textBaseline = 'middle';
  setFont(ctx, 600, 12);
  ctx.fillStyle = COLORS.accent;
  ctx.fillText(left, INNER_X, textY + 6);
  setFont(ctx, 500, 11.5);
  ctx.fillStyle = COLORS.faint;
  ctx.textAlign = 'right';
  ctx.fillText(right, INNER_X + INNER_W, textY + 6);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  return textY + 18;
}

function createContentCanvas(): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas');
  canvas.width = W * SCALE;
  canvas.height = MAX_H * SCALE;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('当前浏览器不支持 Canvas');
  ctx.scale(SCALE, SCALE);
  ctx.textBaseline = 'top';
  return { canvas, ctx };
}

function composeFinal(content: HTMLCanvasElement, height: number): HTMLCanvasElement {
  const finalCanvas = document.createElement('canvas');
  finalCanvas.width = W * SCALE;
  finalCanvas.height = height * SCALE;
  const ctx = finalCanvas.getContext('2d');
  if (!ctx) throw new Error('当前浏览器不支持 Canvas');
  const gradient = ctx.createLinearGradient(0, 0, W, height);
  gradient.addColorStop(0, '#eef3ff');
  gradient.addColorStop(0.55, '#f5f8ff');
  gradient.addColorStop(1, '#f8fafc');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, finalCanvas.width, finalCanvas.height);
  // 柔和装饰色块
  ctx.fillStyle = 'rgba(37, 99, 235, 0.07)';
  ctx.beginPath();
  ctx.arc(W * 0.92 * SCALE, 30 * SCALE, 130 * SCALE, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(16, 185, 129, 0.06)';
  ctx.beginPath();
  ctx.arc(W * 0.05 * SCALE, height * 0.92 * SCALE, 150 * SCALE, 0, Math.PI * 2);
  ctx.fill();
  ctx.drawImage(content, 0, 0);
  return finalCanvas;
}

function drawCardSurface(ctx: CanvasRenderingContext2D, bottomY: number): void {
  // 卡片背景 + 阴影 + 描边
  ctx.save();
  ctx.shadowColor = 'rgba(15, 23, 42, 0.10)';
  ctx.shadowBlur = 44;
  ctx.shadowOffsetY = 16;
  fillRoundRect(ctx, CARD_X, CARD_TOP, CARD_W, bottomY - CARD_TOP, 24, COLORS.white);
  ctx.restore();
  roundRectPath(ctx, CARD_X, CARD_TOP, CARD_W, bottomY - CARD_TOP, 24);
  ctx.strokeStyle = COLORS.border;
  ctx.lineWidth = 1;
  ctx.stroke();
}

async function renderCompound(spec: Extract<ShareSpec, { kind: 'compound' }>): Promise<HTMLCanvasElement> {
  const data = spec.compound;
  const { canvas, ctx } = createContentCanvas();
  const structure = await structureImage(data.smiles, 520, 250, true);

  const measure = createContentCanvas();
  const mctx = measure.ctx;
  const meta = buildMeta(data);

  // 与下方绘制代码保持同一套间距常量
  setFont(mctx, 700, 30);
  const nameLines = Math.max(1, wrapLines(mctx, data.name || '未命名化合物', INNER_W, 2).lines.length);
  let smilesLines = 0;
  if (data.smiles.trim()) {
    setFont(mctx, 500, 13, true);
    smilesLines = wrapLines(mctx, data.smiles, INNER_W - 28, 3).lines.length;
  }
  let noteLines = 0;
  if (data.note && data.note.trim()) {
    setFont(mctx, 500, 12.5);
    noteLines = wrapLines(mctx, data.note.trim(), INNER_W, 2).lines.length;
  }

  let bottomY = CARD_TOP + CARD_PAD;
  bottomY += 26 + 16;
  bottomY += 250 + 20;
  bottomY += nameLines * 38 + 8;
  if (meta.length > 0) {
    const rows = measurePillRows(mctx, meta);
    bottomY += (rows - 1) * 42 + 34 + 14;
  }
  if (smilesLines > 0) bottomY += 46 + smilesLines * 20 + 14;
  if (noteLines > 0) bottomY += noteLines * 19 + 10;
  bottomY += 16 + 34 + CARD_PAD - 6;

  drawCardSurface(ctx, bottomY);

  let y = CARD_TOP + CARD_PAD;
  drawChip(ctx, INNER_X, y, '化合物结构卡片');
  y += 26 + 16;

  y = drawStructureBox(ctx, y, 250, structure, data.smiles.trim() ? '结构式渲染失败' : '未提供结构式');
  y += 20;

  setFont(ctx, 700, 30);
  const nameWrap = wrapLines(ctx, data.name || '未命名化合物', INNER_W, 2);
  y = drawLines(ctx, nameWrap.lines, INNER_X, y, 38, COLORS.text);
  y += 8;

  if (meta.length > 0) {
    y = drawMetaPills(ctx, meta, y);
    y += 14;
  }

  if (data.smiles.trim()) {
    y = drawSmilesBlock(ctx, data.smiles, y);
    y += 14;
  }

  if (data.note && data.note.trim()) {
    setFont(ctx, 500, 12.5);
    const noteWrap = wrapLines(ctx, data.note.trim(), INNER_W, 2);
    y = drawLines(ctx, noteWrap.lines, INNER_X, y, 19, COLORS.muted);
    y += 10;
  }

  y += 16;
  drawFooter(ctx, y, 'RetroSyn · 化学研发工作台', `生成于 ${formatDate()}`);

  drawBrand(ctx, 34, 'STRUCTURE CARD');
  return composeFinal(canvas, Math.ceil(bottomY + 34));
}

function buildMeta(data: CompoundShareData): Array<{ label: string; value: string }> {
  const meta: Array<{ label: string; value: string }> = [];
  if (data.cas && data.cas.trim()) meta.push({ label: 'CAS', value: data.cas.trim() });
  if (data.formula && data.formula.trim()) meta.push({ label: '分子式', value: data.formula.trim() });
  if (data.molecularWeight !== undefined && data.molecularWeight !== null && String(data.molecularWeight).trim()) {
    meta.push({ label: '分子量', value: String(data.molecularWeight) });
  }
  return meta;
}

function measurePillRows(
  ctx: CanvasRenderingContext2D,
  items: Array<{ label: string; value: string }>
): number {
  let x = 0;
  let rows = 1;
  for (const item of items) {
    setFont(ctx, 500, 11.5);
    const labelW = ctx.measureText(item.label).width;
    setFont(ctx, 600, 13);
    const valueW = ctx.measureText(item.value).width;
    const w = Math.ceil(labelW + valueW + 12 + 24);
    if (x > 0 && x + w > INNER_W) {
      rows += 1;
      x = 0;
    }
    x += w + 8;
  }
  return rows;
}

async function renderRoute(spec: Extract<ShareSpec, { kind: 'route' }>): Promise<HTMLCanvasElement> {
  const data = spec.route;
  const steps = data.steps.slice(0, 8);
  const extraSteps = Math.max(0, data.steps.length - steps.length);
  const { canvas, ctx } = createContentCanvas();

  // 预加载各步骤结构图
  const stepImages: Array<HTMLImageElement | null> = [];
  for (const step of steps) {
    stepImages.push(await structureImage(step.smiles, 132, 92, false));
  }

  const ROW_H = 108;
  const measure = createContentCanvas();
  const mctx = measure.ctx;
  const bottomY = (() => {
    let cy = CARD_TOP + CARD_PAD + 26 + 14; // chip
    setFont(mctx, 700, 28);
    const titleWrap = wrapLines(mctx, data.routeName || '合成路线', INNER_W, 2);
    cy += Math.max(1, titleWrap.lines.length) * 36 + 6;
    const subtitle = buildRouteSubtitle(data);
    if (subtitle) {
      setFont(mctx, 500, 13);
      const subWrap = wrapLines(mctx, subtitle, INNER_W, 2);
      cy += subWrap.lines.length * 20 + 4;
    }
    if (data.description && data.description.trim()) {
      setFont(mctx, 500, 12.5);
      const descWrap = wrapLines(mctx, data.description.trim(), INNER_W, 2);
      cy += descWrap.lines.length * 19 + 4;
    }
    cy += 10;
    // 步骤区
    cy += steps.length * ROW_H + Math.max(0, steps.length - 1) * 10;
    if (extraSteps > 0) cy += 28;
    cy += 14 + 16 + 18; // footer
    cy += CARD_PAD - 6;
    return cy;
  })();

  drawCardSurface(ctx, bottomY);

  // 绘制路线标题区
  let y = CARD_TOP + CARD_PAD;
  drawChip(ctx, INNER_X, y, '合成路线卡片');
  y += 26 + 14;

  setFont(ctx, 700, 28);
  const titleWrap = wrapLines(ctx, data.routeName || '合成路线', INNER_W, 2);
  y = drawLines(ctx, titleWrap.lines, INNER_X, y, 36, COLORS.text);
  y += 6;

  const subtitle = buildRouteSubtitle(data);
  if (subtitle) {
    setFont(ctx, 500, 13);
    const subWrap = wrapLines(ctx, subtitle, INNER_W, 2);
    y = drawLines(ctx, subWrap.lines, INNER_X, y, 20, COLORS.muted);
    y += 4;
  }
  if (data.description && data.description.trim()) {
    setFont(ctx, 500, 12.5);
    const descWrap = wrapLines(ctx, data.description.trim(), INNER_W, 2);
    y = drawLines(ctx, descWrap.lines, INNER_X, y, 19, COLORS.muted);
    y += 4;
  }
  y += 10;

  for (let i = 0; i < steps.length; i += 1) {
    const step = steps[i];
    const rowY = y + i * (ROW_H + 10);
    fillRoundRect(ctx, INNER_X, rowY, INNER_W, ROW_H, 16, COLORS.soft, COLORS.border);

    // 步骤序号圆点
    const cx = INNER_X + 26;
    const cyMid = rowY + ROW_H / 2;
    ctx.fillStyle = COLORS.accentSoft;
    ctx.beginPath();
    ctx.arc(cx, cyMid, 15, 0, Math.PI * 2);
    ctx.fill();
    setFont(ctx, 700, 13);
    ctx.fillStyle = COLORS.accent;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(step.index || i + 1), cx, cyMid + 0.5);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';

    // 结构式缩略图
    const thumbX = INNER_X + 50;
    const thumbW = 128;
    const thumbH = ROW_H - 20;
    const thumbY = rowY + 10;
    fillRoundRect(ctx, thumbX, thumbY, thumbW, thumbH, 12, COLORS.white, COLORS.border);
    const image = stepImages[i];
    if (image) {
      const pad = 8;
      const availW = thumbW - pad * 2;
      const availH = thumbH - pad * 2;
      const ratio = Math.min(availW / image.width, availH / image.height);
      const dw = image.width * ratio;
      const dh = image.height * ratio;
      ctx.drawImage(image, thumbX + (thumbW - dw) / 2, thumbY + (thumbH - dh) / 2, dw, dh);
    } else {
      setFont(ctx, 500, 11);
      ctx.fillStyle = COLORS.faint;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('无结构式', thumbX + thumbW / 2, thumbY + thumbH / 2);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
    }

    // 文本区
    const textX = thumbX + thumbW + 16;
    const textW = INNER_X + INNER_W - textX - 16;
    let ty = rowY + 18;
    setFont(ctx, 700, 16);
    const nameWrap = wrapLines(ctx, step.name || '未命名产物', textW, 1);
    ty = drawLines(ctx, nameWrap.lines, textX, ty, 22, COLORS.text);
    setFont(ctx, 500, 12);
    const reactantsText = step.reactants && step.reactants.length > 0
      ? `前体：${step.reactants.join(' + ')}`
      : step.smiles
        ? step.smiles
        : '未填写前体';
    const rWrap = wrapLines(ctx, reactantsText, textW, 2);
    drawLines(ctx, rWrap.lines, textX, ty + 4, 18, COLORS.muted);
  }

  let cursor = y + steps.length * ROW_H + Math.max(0, steps.length - 1) * 10;
  if (extraSteps > 0) {
    setFont(ctx, 500, 12.5);
    ctx.fillStyle = COLORS.muted;
    ctx.fillText(`… 另有 ${extraSteps} 个步骤`, INNER_X + 6, cursor + 6);
    cursor += 28;
  }

  drawFooter(ctx, cursor + 14, 'RetroSyn · 合成路线', `生成于 ${formatDate()} · 共 ${data.steps.length} 步`);
  drawBrand(ctx, 34, 'ROUTE CARD');

  return composeFinal(canvas, Math.ceil(bottomY + 34));
}

function buildRouteSubtitle(data: RouteShareData): string {
  const parts: string[] = [];
  const target = data.targetName || data.projectName;
  if (target) parts.push(`目标产物：${target}`);
  if (data.targetSmiles) {
    const info = data.targetSmiles.trim();
    if (info.length <= 42) parts.push(`SMILES ${info}`);
  }
  return parts.join(' · ');
}

export async function renderShareCanvas(spec: ShareSpec): Promise<HTMLCanvasElement> {
  if (spec.kind === 'compound') return renderCompound(spec);
  return renderRoute(spec);
}

export function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => {
      if (blob) resolve(blob);
      else reject(new Error('生成图片失败'));
    }, 'image/png');
  });
}

export async function renderShareImage(spec: ShareSpec): Promise<Blob> {
  const canvas = await renderShareCanvas(spec);
  return canvasToBlob(canvas);
}

function sanitizeFileName(value: string): string {
  return (value || '分享')
    .replace(/[\\/:*?"<>|\r\n]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 40) || '分享';
}

export function shareImageFilename(spec: ShareSpec): string {
  if (spec.kind === 'compound') {
    return `RetroSyn-${sanitizeFileName(spec.compound.name)}.png`;
  }
  return `RetroSyn-${sanitizeFileName(spec.route.routeName)}.png`;
}

export function downloadShareImage(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export async function systemShareImage(
  blob: Blob,
  filename: string,
  title: string,
  text: string
): Promise<'shared' | 'cancelled' | 'unsupported'> {
  try {
    if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') return 'unsupported';
    const file = new File([blob], filename, { type: 'image/png' });
    const payload: ShareData = { files: [file], title, text };
    if (typeof navigator.canShare === 'function' && !navigator.canShare({ files: [file] })) {
      return 'unsupported';
    }
    await navigator.share(payload);
    return 'shared';
  } catch (err) {
    const name = (err as { name?: string })?.name;
    if (name === 'AbortError') return 'cancelled';
    return 'unsupported';
  }
}

export async function copyImageToClipboard(blob: Blob): Promise<boolean> {
  try {
    if (typeof ClipboardItem === 'undefined' || !navigator.clipboard?.write) return false;
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
    return true;
  } catch {
    return false;
  }
}
