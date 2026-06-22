import type { RecycleBinItem } from '@/types/recycle'
import { readSecureStore, resetSecureStore, writeSecureStore } from './secure-store'

export function readRecycleBin() {
  return readSecureStore<RecycleBinItem>('recycleBin')
}

export function writeRecycleBin(records: RecycleBinItem[]) {
  return writeSecureStore('recycleBin', records)
}

export function clearRecycleBin() {
  return resetSecureStore('recycleBin')
}
