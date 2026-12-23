export type EntryMode = 'single' | 'batch';

export interface BackupSummary {
  wardrobeCount: number;
  outfitCount: number;
  ootdCount: number;
}

/**
 * 统一入口智能判断：选 1 张走单件精修，选 2~9 张自动进入批量列表。
 */
export function resolveEntryModeFromCount(count: number): EntryMode {
  return count > 1 ? 'batch' : 'single';
}

/**
 * 解析备份文件摘要信息，供导入前防误覆盖确认弹窗展示。
 */
export function summarizeBackupSnapshot(raw: unknown): BackupSummary | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as {
    version?: unknown;
    app?: unknown;
    data?: {
      wardrobe?: unknown;
      outfits?: unknown;
      ootd?: unknown;
    };
  };
  if (obj.version !== 1 || obj.app !== 'shiyi' || !obj.data || !Array.isArray(obj.data.wardrobe)) {
    return null;
  }
  return {
    wardrobeCount: obj.data.wardrobe.length,
    outfitCount: Array.isArray(obj.data.outfits) ? obj.data.outfits.length : 0,
    ootdCount: Array.isArray(obj.data.ootd) ? obj.data.ootd.length : 0
  };
}
