export interface Task {
  id: string
  title: string
  done: boolean
  createdAt: number
}

export const MAX_TASKS = 100
export const MAX_TITLE = 80

export type TaskError = 'empty' | 'tooLong' | 'limit'

export function validateTitle(raw: string, count: number): TaskError | null {
  const title = raw.trim()
  if (title === '') return 'empty'
  if (title.length > MAX_TITLE) return 'tooLong'
  if (count >= MAX_TASKS) return 'limit'
  return null
}
