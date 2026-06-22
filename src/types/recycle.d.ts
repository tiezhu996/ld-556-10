export type RecyclableType = 'member' | 'story' | 'photo' | 'plan'

export interface RecycleBinItem {
  id: string
  type: RecyclableType
  data: Record<string, unknown>
  deletedAt: string
  batchId: string
}
