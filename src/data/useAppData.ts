import { createContext, use } from 'react'
import type { AppData, SubjectData } from './loader.ts'

export interface AppDataContextValue {
  data: AppData
  reload: () => void
}

export const AppDataContext = createContext<AppDataContextValue | null>(null)

export function useAppData(): AppDataContextValue {
  const ctx = use(AppDataContext)
  if (!ctx) throw new Error('useAppData must be used inside <AppDataProvider>')
  return ctx
}

export function useSubject(subjectId: string | undefined): SubjectData | undefined {
  const { data } = useAppData()
  return data.subjects.find((s) => s.subject.id === subjectId)
}
