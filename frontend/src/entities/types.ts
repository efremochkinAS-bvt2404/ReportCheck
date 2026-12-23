import { createContext } from 'react'
export type User = { email: string; id: number }
export const Auth = createContext<{
  user: User | null
  setUser: (value: User | null) => void
}>({ user: null, setUser: () => {} })
export type Section = { title: string; aliases: string[] }
export type Template = {
  id: number
  name: string
  sections: Section[]
  updated_at: string
}
export type Summary = {
  id: number
  template_name: string
  original_filename: string
  created_at: string
  found_count: number
  total_count: number
  coverage_percent: number
  order_ok: boolean
  passed: boolean
}
export type Result = Summary & {
  sections: {
    expected_title: string
    found: boolean
    matched_title: string | null
    paragraph_index: number | null
  }[]
  order_violations: {
    appeared_earlier_position: number
    appeared_later_position: number
  }[]
}
