/**
 * 透明背景抠图后处理精修（浅色衣物保洞增强版）：
 * 1. 前景置信度阈值放宽至 alpha > 90，保护白底浅色毛衣/衬衫高亮区域；
 * 2. 内部空洞自动填充：仅保留与图像四边相连的外部透明区，封闭在衣物内部的误抠空洞自动恢复不透明；
 * 3. 4-邻域连通域去噪：移除面积小于主连通域 1.5%（下限 12px）的孤立碎块/毛发杂点；
 * 4. 1px 外轮廓毛边轻度柔化，消除白边/背景泛色。
 */
export function refineAlphaMask(rgba: Uint8ClampedArray, width: number, height: number): void {
  const total = width * height;
  if (width < 4 || height < 4 || rgba.length < total * 4) return;

  const opaque = new Uint8Array(total);
  for (let i = 0; i < total; i += 1) {
    if ((rgba[i * 4 + 3] ?? 0) > 90) {
      opaque[i] = 1;
      rgba[i * 4 + 3] = 255;
    } else {
      rgba[i * 4 + 3] = 0;
    }
  }

  const queue = new Int32Array(total);

  // 1. 内部空洞自动填充（从四边 BFS 标记真正的外部背景，未触达的内部透明像素视为浅色误抠洞并恢复）
  const exterior = new Uint8Array(total);
  let eHead = 0;
  let eTail = 0;
  const pushExt = (pos: number): void => {
    if (opaque[pos] || exterior[pos]) return;
    exterior[pos] = 1;
    queue[eTail] = pos;
    eTail += 1;
  };
  for (let x = 0; x < width; x += 1) {
    pushExt(x);
    pushExt((height - 1) * width + x);
  }
  for (let y = 0; y < height; y += 1) {
    pushExt(y * width);
    pushExt(y * width + (width - 1));
  }
  while (eHead < eTail) {
    const pos = queue[eHead] ?? 0;
    eHead += 1;
    const x = pos % width;
    const y = (pos - x) / width;
    if (x > 0) pushExt(pos - 1);
    if (x + 1 < width) pushExt(pos + 1);
    if (y > 0) pushExt(pos - width);
    if (y + 1 < height) pushExt(pos + width);
  }
  for (let i = 0; i < total; i += 1) {
    if (!opaque[i] && !exterior[i]) {
      opaque[i] = 1;
      rgba[i * 4 + 3] = 255;
    }
  }

  // 2. 连通域去噪
  const labels = new Int32Array(total);
  const areas: number[] = [0];
  let compId = 0;
  let maxArea = 0;

  for (let i = 0; i < total; i += 1) {
    if (!opaque[i] || labels[i]) continue;
    compId += 1;
    let head = 0;
    let tail = 0;
    labels[i] = compId;
    queue[tail] = i;
    tail += 1;
    let area = 0;

    while (head < tail) {
      const pos = queue[head] ?? 0;
      head += 1;
      area += 1;
      const x = pos % width;
      const y = (pos - x) / width;

      if (x > 0 && opaque[pos - 1] && !labels[pos - 1]) {
        labels[pos - 1] = compId;
        queue[tail] = pos - 1;
        tail += 1;
      }
      if (x + 1 < width && opaque[pos + 1] && !labels[pos + 1]) {
        labels[pos + 1] = compId;
        queue[tail] = pos + 1;
        tail += 1;
      }
      if (y > 0 && opaque[pos - width] && !labels[pos - width]) {
        labels[pos - width] = compId;
        queue[tail] = pos - width;
        tail += 1;
      }
      if (y + 1 < height && opaque[pos + width] && !labels[pos + width]) {
        labels[pos + width] = compId;
        queue[tail] = pos + width;
        tail += 1;
      }
    }

    areas.push(area);
    if (area > maxArea) maxArea = area;
  }

  if (maxArea === 0) return;
  const minKeepArea = Math.max(12, Math.floor(maxArea * 0.015));

  for (let i = 0; i < total; i += 1) {
    const id = labels[i] ?? 0;
    if (id > 0 && (areas[id] ?? 0) < minKeepArea) {
      opaque[i] = 0;
      rgba[i * 4 + 3] = 0;
    }
  }

  // 3. 1px 外轮廓柔化去白边
  const edgeMask = new Uint8Array(total);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const pos = y * width + x;
      if (!opaque[pos]) continue;
      const touchesTrans =
        x === 0 ||
        x === width - 1 ||
        y === 0 ||
        y === height - 1 ||
        !opaque[pos - 1] ||
        !opaque[pos + 1] ||
        !opaque[pos - width] ||
        !opaque[pos + width];
      if (touchesTrans) edgeMask[pos] = 1;
    }
  }
  for (let i = 0; i < total; i += 1) {
    if (edgeMask[i]) {
      rgba[i * 4 + 3] = Math.round((rgba[i * 4 + 3] ?? 255) * 0.35);
    }
  }
}
