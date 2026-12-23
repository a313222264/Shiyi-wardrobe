<template>
  <view class="page-shell">
    <AppHeader title="我的" subtitle="个人档案与 AI 能力中心" />

    <view class="page-body">
      <!-- 个人身材名片卡 -->
      <view class="profile-card">
        <view class="profile-card__avatar pressable" @tap="uploadDefaultPhoto">
          <image
            v-if="profile.defaultModelPhotoUrl"
            class="avatar-img"
            :src="resolveImageUrl(profile.defaultModelPhotoUrl)"
            mode="aspectFill"
          />
          <AppIcon v-else name="person" size="56rpx" />
          <view class="avatar-badge">
            <AppIcon name="camera" size="22rpx" />
          </view>
        </view>

        <view class="profile-card__info">
          <text class="profile-card__name">{{ profile.nickname }}</text>
          <view class="profile-card__tags">
            <text class="tag tag--mist">{{ profile.city }}</text>
            <text class="tag tag--oat">{{ bodyBadges }}</text>
          </view>
        </view>

        <view class="profile-card__edit pressable" @tap="openProfileSheet">
          <AppIcon name="pencil" size="30rpx" />
        </view>
      </view>

      <text v-if="profileTip" class="hint-text profile-tip">{{ profileTip }}</text>

      <!-- 莫兰迪浅色系皮肤主题 -->
      <view class="group">
        <text class="group__title">莫兰迪浅色主题皮肤</text>
        <view class="theme-card surface-card">
          <view class="theme-grid">
            <view
              v-for="theme in MORANDI_THEMES"
              :key="theme.id"
              class="theme-item pressable"
              :class="{ 'is-active': activeThemeId === theme.id }"
              @tap="selectTheme(theme.id)"
            >
              <view
                class="theme-swatch"
                :style="{ background: theme.vars['--grad-cream'] }"
              >
                <view class="theme-swatch__dot" :style="{ backgroundColor: theme.accentSwatch }" />
              </view>
              <text class="theme-item__name">{{ theme.name }}</text>
            </view>
          </view>
          <text class="theme-card__desc">{{ activeTheme.name }} · {{ activeTheme.desc }}</text>
        </view>
      </view>

      <!-- 分组设置列表 -->
      <view class="group">
        <text class="group__title">AI 能力中心（自带 API Key · 仅存本机）</text>
        <view class="list surface-card">
          <view
            v-for="row in aiRows"
            :key="row.key"
            class="list__row pressable"
            @tap="openAiSheet(row.key)"
          >
            <view class="list__main">
              <text class="list__label">{{ row.label }}</text>
              <text class="list__desc">{{ row.desc }}</text>
            </view>
            <text class="list__status" :class="row.tone">{{ row.status }}</text>
            <view class="list__arrow">
              <AppIcon name="chevronRight" size="28rpx" />
            </view>
          </view>
        </view>
      </view>

      <!-- 数据备份与换机迁移 -->
      <view class="group">
        <text class="group__title">数据备份与换机迁移（不含 API Key，安全分享）</text>
        <view class="backup-card surface-card">
          <text class="backup-card__desc">
            支持一键导出并转发到「微信文件传输助手」保存，换新手机或升级正式版时从微信/最近文件导入即可无损还原。
          </text>
          <view class="backup-actions">
            <view class="btn-dark pressable backup-btn" :class="{ 'btn-disabled': backupBusy }" @tap="exportBackup">
              导出转发微信
            </view>
            <view class="btn-soft pressable backup-btn" :class="{ 'btn-disabled': backupBusy }" @tap="pickImportBackupFile">
              导入恢复
            </view>
          </view>
          <text v-if="backupTip" class="hint-text" style="display: block; margin-top: 12rpx">{{ backupTip }}</text>
        </view>
      </view>

      <!-- 关于区 -->
      <view class="about">
        <view class="about__guide pressable" @tap="replayGuide">重新查看新手使用引导 →</view>
        <text class="about__version">拾衣 Shiyi v1.5.0 · 纯离线个人版</text>
        <text class="about__privacy">
          你的照片与 API Key 仅存储在你的手机本地，绝不上传第三方中转服务器
        </text>
      </view>

      <view class="page-tail" />
    </view>

    <!-- 编辑个人档案 BottomSheet -->
    <BottomSheet :visible="profileSheet" title="编辑个人档案" @close="profileSheet = false">
      <view class="field">
        <text class="field__label">昵称</text>
        <input v-model="profileForm.nickname" class="field__input" placeholder="昵称" />
      </view>

      <view class="field">
        <text class="field__label">常驻城市</text>
        <input v-model="profileForm.city" class="field__input" placeholder="如：Shanghai / 杭州" />
      </view>

      <view class="field-row">
        <view class="field">
          <text class="field__label">身高 cm</text>
          <input v-model="profileForm.height" class="field__input" type="digit" placeholder="165" />
        </view>
        <view class="field">
          <text class="field__label">体重 kg</text>
          <input v-model="profileForm.weight" class="field__input" type="digit" placeholder="50" />
        </view>
      </view>

      <view class="field">
        <text class="field__label">身材类型</text>
        <view class="capsule-row">
          <view
            v-for="option in BODY_TYPE_OPTIONS"
            :key="option.value"
            class="capsule-soft"
            :class="{ 'is-active': profileForm.bodyType === option.value }"
            @tap="profileForm.bodyType = option.value"
          >
            {{ option.label }}
          </view>
        </view>
      </view>

      <view class="field">
        <text class="field__label">肤色</text>
        <view class="capsule-row">
          <view
            v-for="option in SKIN_TONE_OPTIONS"
            :key="option.value"
            class="capsule-soft"
            :class="{ 'is-active': profileForm.skinTone === option.value }"
            @tap="profileForm.skinTone = option.value"
          >
            {{ option.label }}
          </view>
        </view>
      </view>

      <text v-if="profileTip" class="hint-text">{{ profileTip }}</text>

      <template #footer>
        <view class="btn-dark pressable" @tap="saveProfile">保存档案</view>
      </template>
    </BottomSheet>

    <!-- AI 配置 BottomSheet -->
    <BottomSheet :visible="aiSheetVisible" :title="aiSheetTitle" @close="aiSheetVisible = false">
      <!-- LLM -->
      <view v-if="aiTarget === 'llm'">
        <view class="field">
          <text class="field__label">1. 选择 AI 服务商（已自动配好地址与视觉模型）</text>
          <view class="capsule-row">
            <view
              v-for="preset in LLM_PRESETS"
              :key="preset.id"
              class="capsule-soft"
              :class="{ 'is-active': selectedLlmPreset === preset.id }"
              @tap="selectLlmPreset(preset.id)"
            >
              {{ preset.label }}
            </view>
          </view>
        </view>
        <text class="muted" style="display: block; margin-bottom: 20rpx; line-height: 1.5">
          {{ currentLlmPreset.hint }}
        </text>
        <view class="field">
          <text class="field__label">2. 粘贴密钥（API Key）</text>
          <input
            v-model="aiForm.llmApiKey"
            class="field__input"
            password
            :placeholder="llmKeyPlaceholder"
          />
        </view>
        <view class="field">
          <text class="muted" style="text-decoration: underline" @tap="showLlmAdvanced = !showLlmAdvanced">
            {{ showLlmAdvanced ? '收起高级参数（接口地址与模型名）' : '展开高级参数（自定义地址/模型名）' }}
          </text>
        </view>
        <view v-if="showLlmAdvanced || selectedLlmPreset === 'custom'">
          <view class="field">
            <text class="field__label">接口地址（Base URL）</text>
            <input v-model="aiForm.llmBaseUrl" class="field__input" placeholder="https://open.bigmodel.cn/api/paas/v4" />
          </view>
          <view class="field">
            <text class="field__label">模型名</text>
            <input v-model="aiForm.llmModel" class="field__input" placeholder="glm-4v-flash / qwen-vl-plus" />
          </view>
        </view>
      </view>

      <!-- 抠图 -->
      <view v-else-if="aiTarget === 'cutout'">
        <view class="field">
          <text class="field__label">服务商</text>
          <view class="capsule-row">
            <view
              v-for="option in CUTOUT_PROVIDER_OPTIONS"
              :key="option.value"
              class="capsule-soft"
              :class="{ 'is-active': aiForm.cutoutProvider === option.value }"
              @tap="aiForm.cutoutProvider = option.value"
            >
              {{ option.label }}
            </view>
          </view>
        </view>
        <view v-if="aiForm.cutoutProvider === 'custom'" class="field">
          <text class="field__label">自定义 Endpoint</text>
          <input v-model="aiForm.cutoutBaseUrl" class="field__input" placeholder="https://your-cutout-service/v1" />
        </view>
        <view v-if="aiForm.cutoutProvider !== 'none'" class="field">
          <text class="field__label">API Key</text>
          <input
            v-model="aiForm.cutoutApiKey"
            class="field__input"
            password
            :placeholder="cutoutKeyPlaceholder"
          />
        </view>
      </view>

      <!-- 虚拟试穿 -->
      <view v-else>
        <view class="field">
          <text class="field__label">服务商</text>
          <view class="capsule-row">
            <view
              v-for="option in VTON_PROVIDER_OPTIONS"
              :key="option.value"
              class="capsule-soft"
              :class="{ 'is-active': aiForm.vtonProvider === option.value }"
              @tap="aiForm.vtonProvider = option.value"
            >
              {{ option.label }}
            </view>
          </view>
        </view>
        <view v-if="aiForm.vtonProvider !== 'none'" class="field">
          <text class="field__label">Base URL（可选）</text>
          <input v-model="aiForm.vtonBaseUrl" class="field__input" placeholder="https://api.fashn.ai/v1/run" />
        </view>
        <view v-if="aiForm.vtonProvider !== 'none'" class="field">
          <text class="field__label">模型名（可选）</text>
          <input v-model="aiForm.vtonModel" class="field__input" placeholder="如 tryon-v1.6" />
        </view>
        <view v-if="aiForm.vtonProvider !== 'none'" class="field">
          <text class="field__label">API Key</text>
          <input
            v-model="aiForm.vtonApiKey"
            class="field__input"
            password
            :placeholder="vtonKeyPlaceholder"
          />
        </view>
      </view>

      <view class="key-note">
        <AppIcon name="key" size="28rpx" />
        <text class="key-note__text">Key 仅保存在你的手机本地，界面只回显脱敏后的片段</text>
      </view>

      <text v-if="aiTip" class="hint-text">{{ aiTip }}</text>

      <template #footer>
        <view class="ai-foot">
          <view class="btn-soft pressable ai-foot__test" @tap="testAi">测试连通性</view>
          <view class="btn-dark pressable ai-foot__save" @tap="saveAiSettings">保存配置</view>
        </view>
      </template>
    </BottomSheet>

    <!-- 导入备份安全确认抽屉（合并 vs 覆盖防误操作） -->
    <BottomSheet :visible="importSheetVisible" title="选择恢复方式" @close="closeImportSheet">
      <view v-if="pendingImportSummary" class="import-summary">
        <text class="import-summary__title">已读取备份文件</text>
        <text class="import-summary__meta">
          衣橱 {{ pendingImportSummary.wardrobeCount }} 件 · 搭配 {{ pendingImportSummary.outfitCount }} 套 · 日历 {{ pendingImportSummary.ootdCount }} 条
        </text>
      </view>
      <view class="import-choices">
        <view class="import-choice pressable" :class="{ 'btn-disabled': backupBusy }" @tap="confirmImportBackup('merge')">
          <text class="import-choice__title">合并导入（推荐）</text>
          <text class="import-choice__desc">保留手机里现有衣橱，仅补充备份中的新单品与穿搭</text>
        </view>
        <view class="import-choice import-choice--warn pressable" :class="{ 'btn-disabled': backupBusy }" @tap="confirmImportBackup('replace')">
          <text class="import-choice__title">覆盖恢复（换新手机用）</text>
          <text class="import-choice__desc">清空当前本机衣橱，完整还原为该备份文件的内容</text>
        </view>
      </view>
    </BottomSheet>

    <OnboardingModal :visible="guideVisible" @close="guideVisible = false" />

    <FloatingTabBar :active="4" />
  </view>
</template>

<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import { onShow } from '@dcloudio/uni-app';
import AppHeader from '../../components/AppHeader.vue';
import AppIcon from '../../components/AppIcon.vue';
import BottomSheet from '../../components/BottomSheet.vue';
import FloatingTabBar from '../../components/FloatingTabBar.vue';
import OnboardingModal from '../../components/OnboardingModal.vue';
import { chooseAndSaveImage, requestData } from '../../api/storage-adapter';
import {
  BODY_TYPE_LABELS,
  BODY_TYPE_OPTIONS,
  CUTOUT_PROVIDER_LABELS,
  CUTOUT_PROVIDER_OPTIONS,
  SKIN_TONE_OPTIONS,
  VTON_PROVIDER_LABELS,
  VTON_PROVIDER_OPTIONS,
  type AiConnectivityResult,
  type AiSettingsPublic,
  type AiSettingsUpdate,
  type BodyType,
  type CutoutProvider,
  type ProfileUpdateInput,
  type SkinTone,
  type UserProfile,
  type VtonProvider
} from '../../types/models';
import { detectLlmPreset, getLlmPreset, LLM_PRESETS, type LlmPresetId } from '../../utils/ai-presets';
import { resolveImageUrl } from '../../utils/media';
import { hideNativeTabBar, showToast } from '../../utils/native';
import {
  MORANDI_THEMES,
  applyMorandiTheme,
  getThemeById,
  loadSavedThemeId,
  syncSavedTheme,
  type MorandiThemeId
} from '../../utils/theme';
import { exportAndShareBackup } from '../../utils/backup-share';
import { summarizeBackupSnapshot, type BackupSummary } from '../../utils/ux-helpers';

type AiTarget = 'llm' | 'cutout' | 'vton';

interface AiRow {
  key: AiTarget;
  label: string;
  desc: string;
  status: string;
  tone: string;
}

const profile = reactive<UserProfile>({
  nickname: '我的衣橱',
  heightCm: null,
  weightKg: null,
  bodyType: 'unspecified',
  skinTone: 'unspecified',
  preferredStyles: [],
  city: 'Shanghai',
  defaultModelPhotoUrl: null,
  updatedAt: ''
});

const aiPublic = reactive<AiSettingsPublic>({
  llmBaseUrl: '',
  llmModel: '',
  hasLlmApiKey: false,
  llmApiKeyMasked: '',
  cutoutProvider: 'none',
  cutoutBaseUrl: '',
  hasCutoutApiKey: false,
  cutoutApiKeyMasked: '',
  vtonProvider: 'none',
  vtonBaseUrl: '',
  vtonModel: '',
  hasVtonApiKey: false,
  vtonApiKeyMasked: '',
  updatedAt: ''
});

const activeThemeId = ref<MorandiThemeId>(loadSavedThemeId());
const activeTheme = computed(() => getThemeById(activeThemeId.value));
const backupBusy = ref(false);
const backupTip = ref('');
const guideVisible = ref(false);
const importSheetVisible = ref(false);
const pendingImportData = ref<Record<string, unknown> | null>(null);
const pendingImportSummary = ref<BackupSummary | null>(null);

function closeImportSheet(): void {
  importSheetVisible.value = false;
  pendingImportData.value = null;
  pendingImportSummary.value = null;
}

function replayGuide(): void {
  guideVisible.value = true;
}

function selectTheme(id: MorandiThemeId): void {
  activeThemeId.value = id;
  const applied = applyMorandiTheme(id);
  showToast(`已切换「${applied.name}」皮肤`, 'success');
}

async function exportBackup(): Promise<void> {
  if (backupBusy.value) return;
  backupBusy.value = true;
  backupTip.value = '正在打包衣橱备份…';
  try {
    const snapshot = await requestData<Record<string, unknown>>('/api/backup/export');
    const filename = `shiyi-backup-${new Date().toISOString().slice(0, 10)}.shiyi.json`;
    const result = await exportAndShareBackup(snapshot, filename);
    backupTip.value =
      result === 'shared'
        ? `已唤起系统分享，可直接发给「微信文件传输助手」保存（${filename}，不含 API Key）`
        : `已导出备份文件 ${filename}（不含 API Key，可安心转发微信保存）`;
    showToast(result === 'shared' ? '请选择微信文件传输助手发送' : '备份已导出', 'success');
  } catch (err) {
    backupTip.value = `导出失败：${(err as Error).message}`;
  } finally {
    backupBusy.value = false;
  }
}

function pickImportBackupFile(): void {
  if (backupBusy.value || typeof document === 'undefined') return;
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = '.json,.shiyi.json,application/json';
  input.style.display = 'none';
  input.addEventListener('change', () => {
    const file = input.files?.[0];
    if (input.parentNode) input.parentNode.removeChild(input);
    if (!file) return;
    backupBusy.value = true;
    backupTip.value = '正在校验备份文件…';
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result ?? '')) as Record<string, unknown>;
        const summary = summarizeBackupSnapshot(parsed);
        if (!summary) {
          backupTip.value = '备份文件格式无效，请选择拾衣导出的 .shiyi.json 文件';
          return;
        }
        pendingImportData.value = parsed;
        pendingImportSummary.value = summary;
        backupTip.value = '';
        importSheetVisible.value = true;
      } catch (err) {
        backupTip.value = `文件解析失败：${(err as Error).message}`;
      } finally {
        backupBusy.value = false;
      }
    };
    reader.onerror = () => {
      backupTip.value = '读取备份文件失败';
      backupBusy.value = false;
    };
    reader.readAsText(file);
  });
  document.body.appendChild(input);
  input.click();
}

async function confirmImportBackup(mode: 'merge' | 'replace'): Promise<void> {
  if (backupBusy.value || !pendingImportData.value) return;
  backupBusy.value = true;
  try {
    const res = await requestData<{ wardrobeCount: number; outfitCount: number; ootdCount: number }>(
      '/api/backup/import',
      { method: 'POST', body: { mode, backup: pendingImportData.value } }
    );
    closeImportSheet();
    backupTip.value = `${mode === 'replace' ? '覆盖恢复' : '合并导入'}成功：衣橱 ${res.wardrobeCount} 件、搭配 ${res.outfitCount} 套、日历 ${res.ootdCount} 条`;
    showToast('衣橱数据恢复成功', 'success');
    await loadAll();
  } catch (err) {
    backupTip.value = `导入失败：${(err as Error).message}`;
  } finally {
    backupBusy.value = false;
  }
}

const profileSheet = ref(false);
const profileTip = ref('');
const profileForm = reactive({
  nickname: '',
  city: '',
  height: '',
  weight: '',
  bodyType: 'unspecified' as BodyType,
  skinTone: 'unspecified' as SkinTone
});

const aiSheetVisible = ref(false);
const aiTarget = ref<AiTarget>('llm');
const aiTip = ref('');
const selectedLlmPreset = ref<LlmPresetId>('zhipu');
const showLlmAdvanced = ref(false);
const currentLlmPreset = computed(() => getLlmPreset(selectedLlmPreset.value));
const aiForm = reactive({
  llmBaseUrl: '',
  llmModel: '',
  llmApiKey: '',
  cutoutProvider: 'none' as CutoutProvider,
  cutoutBaseUrl: '',
  cutoutApiKey: '',
  vtonProvider: 'none' as VtonProvider,
  vtonBaseUrl: '',
  vtonModel: '',
  vtonApiKey: ''
});

function bodyTypeLabel(value: string): string {
  const option = BODY_TYPE_OPTIONS.find((o) => o.value === value);
  return option ? option.label : BODY_TYPE_LABELS.unspecified;
}

const bodyBadges = computed(() => {
  const parts: string[] = [];
  if (profile.heightCm) parts.push(`${profile.heightCm}cm`);
  if (profile.weightKg) parts.push(`${profile.weightKg}kg`);
  if (profile.bodyType !== 'unspecified') parts.push(bodyTypeLabel(profile.bodyType));
  return parts.length > 0 ? parts.join(' · ') : '身材数据未完善';
});

const aiRows = computed<AiRow[]>(() => {
  const llmReady = aiPublic.hasLlmApiKey;
  const cutoutReady = aiPublic.cutoutProvider !== 'none' && aiPublic.hasCutoutApiKey;
  const vtonReady = aiPublic.vtonProvider !== 'none' && aiPublic.hasVtonApiKey;
  return [
    {
      key: 'llm',
      label: '视觉识别 & 智能推荐（LLM）',
      desc: '单品自动打标 · AI 造型师推荐',
      status: llmReady ? `已连接 · ${aiPublic.llmApiKeyMasked}` : '未配置（使用本地规则）',
      tone: llmReady ? 'is-sage' : 'is-oat'
    },
    {
      key: 'cutout',
      label: '高精度单品抠图',
      desc: '一键生成透明底单品图',
      status: CUTOUT_PROVIDER_LABELS[aiPublic.cutoutProvider],
      tone: cutoutReady ? 'is-sage' : 'is-oat'
    },
    {
      key: 'vton',
      label: '虚拟试穿（VTON）',
      desc: 'AI 生成上身效果图',
      status: VTON_PROVIDER_LABELS[aiPublic.vtonProvider],
      tone: vtonReady ? 'is-sage' : 'is-oat'
    }
  ];
});

const aiSheetTitle = computed(() => {
  if (aiTarget.value === 'llm') return '视觉识别 & 智能推荐';
  if (aiTarget.value === 'cutout') return '高精度单品抠图';
  return '虚拟试穿（VTON）';
});

const llmKeyPlaceholder = computed(() =>
  aiPublic.hasLlmApiKey ? `已配置 ${aiPublic.llmApiKeyMasked}（留空保持不变）` : '输入 LLM API Key'
);
const cutoutKeyPlaceholder = computed(() =>
  aiPublic.hasCutoutApiKey ? `已配置 ${aiPublic.cutoutApiKeyMasked}（留空保持不变）` : '输入抠图 API Key'
);
const vtonKeyPlaceholder = computed(() =>
  aiPublic.hasVtonApiKey ? `已配置 ${aiPublic.vtonApiKeyMasked}（留空保持不变）` : '输入 VTON API Key'
);

async function loadAll(): Promise<void> {
  try {
    const [p, s] = await Promise.all([
      requestData<UserProfile>('/api/profile'),
      requestData<AiSettingsPublic>('/api/settings/ai')
    ]);
    Object.assign(profile, p);
    Object.assign(aiPublic, s);
  } catch (err) {
    showToast((err as Error).message);
  }
}

function selectLlmPreset(id: LlmPresetId): void {
  selectedLlmPreset.value = id;
  if (id === 'custom') {
    showLlmAdvanced.value = true;
    return;
  }
  const preset = getLlmPreset(id);
  aiForm.llmBaseUrl = preset.baseUrl;
  aiForm.llmModel = preset.model;
  showLlmAdvanced.value = false;
}

function syncAiForm(): void {
  const detected = detectLlmPreset(aiPublic.llmBaseUrl);
  selectedLlmPreset.value = detected;
  if (!aiPublic.llmBaseUrl && detected === 'zhipu') {
    const def = getLlmPreset('zhipu');
    aiForm.llmBaseUrl = def.baseUrl;
    aiForm.llmModel = def.model;
  } else {
    aiForm.llmBaseUrl = aiPublic.llmBaseUrl;
    aiForm.llmModel = aiPublic.llmModel;
  }
  showLlmAdvanced.value = detected === 'custom';
  aiForm.llmApiKey = '';
  aiForm.cutoutProvider = aiPublic.cutoutProvider;
  aiForm.cutoutBaseUrl = aiPublic.cutoutBaseUrl;
  aiForm.cutoutApiKey = '';
  aiForm.vtonProvider = aiPublic.vtonProvider;
  aiForm.vtonBaseUrl = aiPublic.vtonBaseUrl;
  aiForm.vtonModel = aiPublic.vtonModel;
  aiForm.vtonApiKey = '';
}

function openAiSheet(target: AiTarget): void {
  aiTarget.value = target;
  aiTip.value = '';
  syncAiForm();
  aiSheetVisible.value = true;
}

async function uploadDefaultPhoto(): Promise<void> {
  profileTip.value = '';
  try {
    const url = await chooseAndSaveImage();
    profile.defaultModelPhotoUrl = url;
    const payload: ProfileUpdateInput = {
      nickname: profile.nickname,
      city: profile.city,
      heightCm: profile.heightCm,
      weightKg: profile.weightKg,
      bodyType: (BODY_TYPE_OPTIONS.find((o) => o.value === profile.bodyType)?.value ?? 'unspecified'),
      skinTone: (SKIN_TONE_OPTIONS.find((o) => o.value === profile.skinTone)?.value ?? 'unspecified'),
      defaultModelPhotoUrl: url
    };
    await requestData<UserProfile>('/api/profile', { method: 'PUT', body: payload });
    profileTip.value = '默认全身照已更新';
    showToast('默认全身照已更新', 'success');
    await loadAll();
  } catch (err) {
    profileTip.value = (err as Error).message;
  }
}

function openProfileSheet(): void {
  profileForm.nickname = profile.nickname;
  profileForm.city = profile.city;
  profileForm.height = profile.heightCm ? String(profile.heightCm) : '';
  profileForm.weight = profile.weightKg ? String(profile.weightKg) : '';
  profileForm.bodyType = BODY_TYPE_OPTIONS.find((o) => o.value === profile.bodyType)?.value ?? 'unspecified';
  profileForm.skinTone = SKIN_TONE_OPTIONS.find((o) => o.value === profile.skinTone)?.value ?? 'unspecified';
  profileTip.value = '';
  profileSheet.value = true;
}

async function saveProfile(): Promise<void> {
  const nickname = profileForm.nickname.trim();
  const city = profileForm.city.trim();
  if (!nickname) {
    profileTip.value = '昵称不能为空';
    return;
  }
  if (!city) {
    profileTip.value = '常驻城市不能为空';
    return;
  }

  const height = profileForm.height.trim();
  const weight = profileForm.weight.trim();
  const heightCm = height === '' ? null : Number(height);
  const weightKg = weight === '' ? null : Number(weight);
  if (heightCm !== null && (Number.isNaN(heightCm) || heightCm < 50 || heightCm > 250)) {
    profileTip.value = '身高需在 50 ~ 250 cm 之间';
    return;
  }
  if (weightKg !== null && (Number.isNaN(weightKg) || weightKg < 20 || weightKg > 300)) {
    profileTip.value = '体重需在 20 ~ 300 kg 之间';
    return;
  }

  const payload: ProfileUpdateInput = {
    nickname,
    city,
    heightCm,
    weightKg,
    bodyType: profileForm.bodyType,
    skinTone: profileForm.skinTone,
    defaultModelPhotoUrl: profile.defaultModelPhotoUrl
  };

  try {
    await requestData<UserProfile>('/api/profile', { method: 'PUT', body: payload });
    profileSheet.value = false;
    showToast('个人档案已保存', 'success');
    await loadAll();
  } catch (err) {
    profileTip.value = (err as Error).message;
  }
}

function buildAiPayload(): AiSettingsUpdate {
  const payload: AiSettingsUpdate = {
    llmBaseUrl: aiForm.llmBaseUrl.trim(),
    llmModel: aiForm.llmModel.trim(),
    cutoutProvider: aiForm.cutoutProvider,
    cutoutBaseUrl: aiForm.cutoutBaseUrl.trim(),
    vtonProvider: aiForm.vtonProvider,
    vtonBaseUrl: aiForm.vtonBaseUrl.trim(),
    vtonModel: aiForm.vtonModel.trim()
  };
  if (aiForm.llmApiKey.trim()) payload.llmApiKey = aiForm.llmApiKey.trim();
  if (aiForm.cutoutApiKey.trim()) payload.cutoutApiKey = aiForm.cutoutApiKey.trim();
  if (aiForm.vtonApiKey.trim()) payload.vtonApiKey = aiForm.vtonApiKey.trim();
  return payload;
}

async function saveAiSettings(): Promise<void> {
  const payload = buildAiPayload();

  try {
    await requestData<AiSettingsPublic>('/api/settings/ai', { method: 'PUT', body: payload });
    aiForm.llmApiKey = '';
    aiForm.cutoutApiKey = '';
    aiForm.vtonApiKey = '';
    aiSheetVisible.value = false;
    showToast('AI 配置已保存（Key 仅存本机）', 'success');
    await loadAll();
  } catch (err) {
    aiTip.value = (err as Error).message;
  }
}

async function testAi(): Promise<void> {
  aiTip.value = '正在保存并测试连通性…';
  try {
    await requestData<AiSettingsPublic>('/api/settings/ai', { method: 'PUT', body: buildAiPayload() });
    await loadAll();
    const res = await requestData<AiConnectivityResult>('/api/settings/ai/test', {
      method: 'POST',
      body: { target: aiTarget.value }
    });
    aiTip.value = `${res.reachable ? '已连通' : '未连通'} · ${res.message}`;
  } catch (err) {
    aiTip.value = (err as Error).message;
  }
}

onShow(() => {
  hideNativeTabBar();
  syncSavedTheme();
  activeThemeId.value = loadSavedThemeId();
  void loadAll();
});
</script>

<style scoped>
/* ---------- 身材名片卡 ---------- */
.profile-card {
  display: flex;
  align-items: center;
  gap: 24rpx;
  padding: 32rpx;
  border-radius: var(--radius-hero);
  background-image: var(--grad-cream);
  box-shadow: var(--shadow-card);
}

.profile-card__avatar {
  position: relative;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 148rpx;
  height: 148rpx;
  border-radius: 50%;
  background-color: var(--bg-surface);
  color: var(--accent-oat-ink);
  overflow: hidden;
  box-shadow: 0 8rpx 24rpx rgba(139, 117, 98, 0.12);
}

.avatar-img {
  width: 100%;
  height: 100%;
}

.avatar-badge {
  position: absolute;
  right: 6rpx;
  bottom: 6rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40rpx;
  height: 40rpx;
  border-radius: 50%;
  background-image: var(--grad-charcoal);
  color: #ffffff;
}

.profile-card__info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 14rpx;
}

.profile-card__name {
  font-size: 34rpx;
  font-weight: 700;
  color: var(--text-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.profile-card__tags {
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;
}

.tag {
  padding: 6rpx 18rpx;
  border-radius: var(--radius-pill);
  font-size: 20rpx;
  font-weight: 600;
}

.tag--mist {
  background-color: var(--accent-mist);
  color: var(--accent-mist-ink);
}

.tag--oat {
  background-color: var(--accent-oat);
  color: var(--accent-oat-ink);
}

.profile-card__edit {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 64rpx;
  height: 64rpx;
  border-radius: 50%;
  background-color: rgba(255, 255, 255, 0.8);
  color: var(--text-primary);
}

.profile-tip {
  display: block;
  margin-top: 16rpx;
  padding: 0 8rpx;
}

/* ---------- 分组设置列表 ---------- */
.group {
  margin-top: 36rpx;
}

.group__title {
  display: block;
  padding: 0 8rpx 16rpx;
  font-size: 22rpx;
  color: var(--text-secondary);
}

.list {
  padding: 8rpx 0;
}

.list__row {
  display: flex;
  align-items: center;
  gap: 16rpx;
  padding: 24rpx 28rpx;
  border-bottom: 1px solid var(--border-hairline);
}

.list__row:last-child {
  border-bottom: none;
}

.list__main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6rpx;
}

.list__label {
  font-size: 26rpx;
  font-weight: 600;
  color: var(--text-primary);
}

.list__desc {
  font-size: 20rpx;
  color: var(--text-muted);
}

.list__status {
  flex-shrink: 0;
  max-width: 260rpx;
  padding: 8rpx 18rpx;
  border-radius: var(--radius-pill);
  font-size: 20rpx;
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.list__status.is-sage {
  background-color: var(--accent-sage);
  color: var(--accent-sage-ink);
}

.list__status.is-oat {
  background-color: var(--bg-soft);
  color: var(--text-secondary);
}

.list__arrow {
  flex-shrink: 0;
  color: var(--text-muted);
}

/* ---------- 关于区 ---------- */
.about {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12rpx;
  margin-top: 48rpx;
  padding: 0 24rpx;
  text-align: center;
}

.about__version {
  font-size: 22rpx;
  color: var(--text-secondary);
  font-weight: 600;
}

.about__privacy {
  font-size: 20rpx;
  color: var(--text-muted);
  line-height: 1.6;
}

/* ---------- AI 配置抽屉 ---------- */
.key-note {
  display: flex;
  align-items: center;
  gap: 12rpx;
  padding: 18rpx 22rpx;
  margin-bottom: 20rpx;
  border-radius: var(--radius-input);
  background-color: var(--accent-sage);
  color: var(--accent-sage-ink);
}

.key-note__text {
  font-size: 20rpx;
  line-height: 1.5;
}

.ai-foot {
  display: flex;
  gap: 16rpx;
}

.ai-foot__test {
  flex: 0 0 220rpx;
}

.ai-foot__save {
  flex: 1;
}

/* ---------- 莫兰迪主题皮肤卡片 ---------- */
.theme-card {
  padding: 24rpx;
}

.theme-grid {
  display: flex;
  justify-content: space-between;
  gap: 12rpx;
}

.theme-item {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10rpx;
  padding: 14rpx 6rpx;
  border-radius: 22rpx;
  border: 2px solid transparent;
  transition: border-color 180ms ease, background-color 180ms ease;
}

.theme-item.is-active {
  border-color: var(--text-primary);
  background-color: var(--bg-soft);
}

.theme-swatch {
  width: 68rpx;
  height: 68rpx;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: inset 0 0 0 1px rgba(51, 44, 40, 0.08), 0 6rpx 16rpx rgba(51, 44, 40, 0.08);
}

.theme-swatch__dot {
  width: 28rpx;
  height: 28rpx;
  border-radius: 50%;
  box-shadow: 0 2rpx 6rpx rgba(51, 44, 40, 0.12);
}

.theme-item__name {
  font-size: 20rpx;
  color: var(--text-primary);
  font-weight: 600;
  white-space: nowrap;
}

.theme-card__desc {
  display: block;
  margin-top: 16rpx;
  font-size: 22rpx;
  color: var(--text-secondary);
  text-align: center;
}

/* ---------- 数据备份卡片 ---------- */
.backup-card {
  padding: 24rpx;
}

.backup-card__desc {
  display: block;
  font-size: 22rpx;
  color: var(--text-secondary);
  line-height: 1.6;
  margin-bottom: 18rpx;
}

.backup-actions {
  display: flex;
  gap: 12rpx;
}

.backup-btn {
  flex: 1;
  height: 78rpx;
  padding: 0 10rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 23rpx;
  white-space: nowrap;
}

.about__guide {
  display: inline-block;
  margin-bottom: 14rpx;
  padding: 10rpx 24rpx;
  border-radius: var(--radius-pill);
  background-color: var(--bg-surface);
  color: var(--text-primary);
  font-size: 22rpx;
  font-weight: 600;
  box-shadow: var(--shadow-card);
}

.import-summary {
  padding: 20rpx 24rpx;
  border-radius: 22rpx;
  background-color: var(--bg-soft);
  margin-bottom: 18rpx;
}

.import-summary__title {
  display: block;
  font-size: 26rpx;
  font-weight: 700;
  color: var(--text-primary);
}

.import-summary__meta {
  display: block;
  margin-top: 6rpx;
  font-size: 22rpx;
  color: var(--text-secondary);
}

.import-choices {
  display: flex;
  flex-direction: column;
  gap: 14rpx;
}

.import-choice {
  padding: 22rpx 24rpx;
  border-radius: 24rpx;
  background-color: var(--bg-soft);
}

.import-choice__title {
  display: block;
  font-size: 28rpx;
  font-weight: 600;
  color: var(--text-primary);
}

.import-choice__desc {
  display: block;
  margin-top: 6rpx;
  font-size: 22rpx;
  color: var(--text-secondary);
}

.import-choice--warn .import-choice__title {
  color: var(--accent-rose-ink);
}
</style>
