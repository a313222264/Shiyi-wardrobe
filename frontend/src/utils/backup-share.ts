import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

/**
 * 导出衣橱备份：
 * - Android 原生 APK：写入 Cache 目录并直接唤起系统原生分享面板（可一键转发给「微信文件传输助手」）；
 * - 浏览器 H5：回退触发文件下载。
 */
export async function exportAndShareBackup(
  snapshot: Record<string, unknown>,
  filename: string
): Promise<'shared' | 'downloaded'> {
  const json = JSON.stringify(snapshot, null, 2);

  if (Capacitor.isNativePlatform()) {
    const written = await Filesystem.writeFile({
      path: filename,
      data: json,
      directory: Directory.Cache,
      encoding: Encoding.UTF8
    });
    await Share.share({
      title: '拾衣衣橱备份文件',
      text: '建议转发至「微信文件传输助手」保存，换新手机时导入即可无损恢复',
      url: written.uri,
      dialogTitle: '转发备份文件（推荐发给微信文件传输助手）'
    });
    return 'shared';
  }

  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  return 'downloaded';
}
