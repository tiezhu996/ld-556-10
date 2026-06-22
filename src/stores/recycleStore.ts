import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import type { RecycleBinItem, RecyclableType } from '@/types/recycle'
import { readRecycleBin, writeRecycleBin } from '@/db/recycle-bin'
import { useFamilyStore } from './familyStore'
import { useStoryStore } from './storyStore'
import { usePhotoStore } from './photoStore'
import { useLegacyStore } from './legacyStore'
import type { FamilyMember } from '@/types/family'
import type { Story } from '@/types/story'
import type { Photo } from '@/types/photo'
import type { LegacyPlan } from '@/types/legacy'

export const useRecycleStore = defineStore('recycle', () => {
  const items = ref<RecycleBinItem[]>([])
  const loading = ref(false)

  const groupedByType = computed(() => {
    const groups: Record<RecyclableType, RecycleBinItem[]> = { member: [], story: [], photo: [], plan: [] }
    for (const item of items.value) {
      groups[item.type].push(item)
    }
    return groups
  })

  const totalCount = computed(() => items.value.length)

  async function hydrate() {
    loading.value = true
    try {
      items.value = await readRecycleBin()
    } finally {
      loading.value = false
    }
  }

  async function persist() {
    await writeRecycleBin(items.value)
  }

  async function add(type: RecyclableType, data: Record<string, unknown>, batchId?: string) {
    const item: RecycleBinItem = {
      id: `rb-${data.id}`,
      type,
      data,
      deletedAt: new Date().toISOString(),
      batchId: batchId || crypto.randomUUID()
    }
    items.value.push(item)
    await persist()
  }

  async function restore(id: string) {
    const item = items.value.find((i) => i.id === id)
    if (!item) return

    const data = item.data
    switch (item.type) {
      case 'member': {
        const store = useFamilyStore()
        const member = data as unknown as FamilyMember
        const existing = store.members.find((m) => m.id === member.id)
        if (!existing) {
          store.members.push(member)
          if (member.parentId) {
            const parent = store.members.find((m) => m.id === member.parentId)
            if (parent && !parent.childrenIds.includes(member.id)) {
              parent.childrenIds.push(member.id)
            }
          }
          for (const spouseId of member.spouseIds) {
            const spouse = store.members.find((m) => m.id === spouseId)
            if (spouse && !spouse.spouseIds.includes(member.id)) {
              spouse.spouseIds.push(member.id)
            }
          }
          await store.persist()
        }
        break
      }
      case 'story': {
        const store = useStoryStore()
        const story = data as unknown as Story
        const existing = store.stories.find((s) => s.id === story.id)
        if (!existing) {
          store.stories.push(story)
          await store.persist()
        }
        break
      }
      case 'photo': {
        const store = usePhotoStore()
        const photo = data as unknown as Photo
        const existing = store.photos.find((p) => p.id === photo.id)
        if (!existing) {
          store.photos.push(photo)
          await store.persist()
        }
        break
      }
      case 'plan': {
        const store = useLegacyStore()
        const plan = data as unknown as LegacyPlan
        const existing = store.plans.find((p) => p.id === plan.id)
        if (!existing) {
          store.plans.push(plan)
          await store.persist()
        }
        break
      }
    }

    items.value = items.value.filter((i) => i.id !== id)
    await persist()
  }

  async function permanentDelete(id: string) {
    items.value = items.value.filter((i) => i.id !== id)
    await persist()
  }

  async function clearAll() {
    items.value = []
    await persist()
  }

  function isRecycled(entityType: RecyclableType, entityId: string): boolean {
    return items.value.some((i) => i.type === entityType && i.data.id === entityId)
  }

  function recycledIds(entityType: RecyclableType): Set<string> {
    const ids = new Set<string>()
    for (const item of items.value) {
      if (item.type === entityType) ids.add(item.data.id as string)
    }
    return ids
  }

  return { items, loading, groupedByType, totalCount, hydrate, persist, add, restore, permanentDelete, clearAll, isRecycled, recycledIds }
})
