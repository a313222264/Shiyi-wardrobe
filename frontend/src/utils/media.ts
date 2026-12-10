import { buildApiUrl } from '../api/client';

/**
 * 统一解析图片地址：
 * - H5 开发模式下后端返回 `/uploads/xxx.png`，需要走同源 / 代理前缀；
 * - Android 离线模式下 `uni.saveFile` 返回本机绝对路径（`file://` / `_doc/` 等），直接使用。
 */
export function resolveImageUrl(path: string | null | undefined): string {
  if (!path) return '';
  if (path.startsWith('/')) return buildApiUrl(path);
  return path;
}

export function resolveItemImage(item: {
  cutoutImageUrl: string | null;
  originalImageUrl: string;
}): string {
  return resolveImageUrl(item.cutoutImageUrl || item.originalImageUrl);
}
