<template>
  <section class="page-grid">
    <div class="page-heading"><p>设置</p><h1>加密、导入导出与主题</h1></div>
    <section class="panel">
      <h2>加密设置</h2>
      <n-alert :type="encryptionReady ? 'success' : 'warning'">当前状态：{{ encryptionReady ? '密钥已在本次会话解锁' : '关闭页面后需重新输入密码' }} · {{ encryptionHint }}</n-alert>
      <n-input v-model:value="password" type="password" show-password-on="click" placeholder="设置或修改加密密码" />
      <n-button type="primary" @click="setPassword(password, '本地会话密钥')">保存密码</n-button>
      <n-button @click="lockEncryption">锁定会话密钥</n-button>
    </section>
    <section class="panel">
      <h2>数据管理</h2>
      <n-space>
        <n-button @click="exportData(false)">导出 JSON</n-button>
        <n-button @click="exportData(true)">加密导出 JSON</n-button>
        <n-upload :show-file-list="false" accept=".ged" @change="importGedcom"><n-button>导入 GEDCOM</n-button></n-upload>
      </n-space>
    </section>
    <section class="panel">
      <h2>主题设置</h2>
      <n-radio-group v-model:value="theme" @update:value="updateTheme">
        <n-radio-button value="light">浅色</n-radio-button>
        <n-radio-button value="dark">深色</n-radio-button>
      </n-radio-group>
    </section>
    <section class="panel">
      <h2>回收站</h2>
      <n-alert v-if="recycle.totalCount === 0" type="info">回收站为空</n-alert>
      <template v-else>
        <n-tabs v-model:value="activeBinTab" type="segment">
          <n-tab name="all">全部 ({{ recycle.totalCount }})</n-tab>
          <n-tab v-for="(label, key) in recyclableTypeLabels" :key="key" :name="key">{{ label }} ({{ recycle.groupedByType[key as RecyclableType].length }})</n-tab>
        </n-tabs>
        <n-list bordered>
          <n-list-item v-for="item in filteredBinItems" :key="item.id">
            <n-thing>
              <template #header>{{ getItemTitle(item) }}</template>
              <template #description>
                <n-tag size="small">{{ recyclableTypeLabels[item.type] }}</n-tag>
                <span style="margin-left: 8px; color: var(--n-text-color-3); font-size: 12px">{{ item.deletedAt.slice(0, 16).replace('T', ' ') }}</span>
              </template>
            </n-thing>
            <template #suffix>
              <n-space>
                <n-button size="small" type="primary" @click="restoreItem(item.id)">恢复</n-button>
                <n-button size="small" type="error" @click="deleteItem(item.id)">彻底删除</n-button>
              </n-space>
            </template>
          </n-list-item>
        </n-list>
        <n-space style="margin-top: 12px">
          <n-button type="error" @click="clearAll">清空回收站</n-button>
        </n-space>
      </template>
    </section>
  </section>
</template>

<script setup lang="ts">
import { storeToRefs } from 'pinia'
import { computed, onMounted, ref } from 'vue'
import type { UploadFileInfo } from 'naive-ui'
import { useFamilyStore } from '@/stores/familyStore'
import { useStoryStore } from '@/stores/storyStore'
import { usePhotoStore } from '@/stores/photoStore'
import { useLegacyStore } from '@/stores/legacyStore'
import { useSettingsStore } from '@/stores/settingsStore'
import { useRecycleStore } from '@/stores/recycleStore'
import { buildExportPayload, downloadJson } from '@/utils/export'
import { parseGedcom } from '@/utils/gedcom-parser'
import { recyclableTypeLabels } from '@/constants/enums'
import type { RecycleBinItem, RecyclableType } from '@/types/recycle'

const password = ref('')
const settings = useSettingsStore()
const family = useFamilyStore()
const story = useStoryStore()
const photo = usePhotoStore()
const legacy = useLegacyStore()
const recycle = useRecycleStore()
const { encryptionReady, encryptionHint, theme } = storeToRefs(settings)
const { setPassword, lockEncryption, setTheme } = settings
const activeBinTab = ref<RecyclableType | 'all'>('all')

const filteredBinItems = computed(() => {
  if (activeBinTab.value === 'all') return recycle.items
  return recycle.groupedByType[activeBinTab.value]
})

function getItemTitle(item: RecycleBinItem): string {
  const data = item.data
  switch (item.type) {
    case 'member': return (data.name as string) || '未命名成员'
    case 'story': return (data.title as string) || '未命名故事'
    case 'photo': return (data.caption as string) || '未命名照片'
    case 'plan': return (data.content as string)?.slice(0, 20) || '未命名规划'
    default: return '未知'
  }
}

async function restoreItem(id: string) {
  await recycle.restore(id)
}

async function deleteItem(id: string) {
  await recycle.permanentDelete(id)
}

async function clearAll() {
  await recycle.clearAll()
}

async function exportData(encrypted: boolean) {
  const payload = await buildExportPayload({ family: family.members, stories: story.stories, photos: photo.photos, legacyPlans: legacy.plans }, encrypted)
  downloadJson(payload)
}

async function importGedcom(options: { file: UploadFileInfo }) {
  const raw = options.file.file
  if (!raw) return
  const members = parseGedcom(await raw.text())
  for (const member of members) await family.addMember(member)
}

function updateTheme(value: string | number) {
  setTheme(value as 'light' | 'dark')
}

onMounted(async () => {
  await Promise.all([family.hydrate(), story.hydrate(), photo.hydrate(), legacy.hydrate(), recycle.hydrate()])
})
</script>
