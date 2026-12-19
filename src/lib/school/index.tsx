'use client'

import React, { createContext, useContext, useEffect, useState, ReactNode } from 'react'
import { createClientSupabase } from '@/lib/supabase'
import type { School } from '@/types/database'

interface SchoolContextType {
  currentSchool: School | null
  setCurrentSchool: (school: School | null) => void
  schools: School[]
  isLoading: boolean
}

const SchoolContext = createContext<SchoolContextType | undefined>(undefined)

interface SchoolProviderProps {
  children: ReactNode
}

// Bridge currently serves Lincoln only: anyone without a school (or signed out) sees Lincoln branding.
export const DEFAULT_SCHOOL_SLUG = 'lincoln-school'

// The last school shown, cached so branding appears instantly instead of after the network round-trip.
const SCHOOL_CACHE_KEY = 'bridge-school-cache'
const NO_SCHOOL = 'none'

const readCachedSchool = (): School | null | undefined => {
  if (typeof window === 'undefined') return undefined
  try {
    const raw = localStorage.getItem(SCHOOL_CACHE_KEY)
    if (!raw) return undefined
    return raw === NO_SCHOOL ? null : (JSON.parse(raw) as School)
  } catch {
    return undefined
  }
}

const writeCachedSchool = (school: School | null) => {
  if (typeof window === 'undefined') return
  try {
    localStorage.setItem(SCHOOL_CACHE_KEY, school ? JSON.stringify(school) : NO_SCHOOL)
  } catch {
    // Storage full or blocked: branding still loads from the network
  }
}

const getStoredSchoolId = (): string | null => {
  if (typeof window === 'undefined') return null
  return localStorage.getItem('preferred-school-id')
}

const setStoredSchoolId = (schoolId: string | null) => {
  if (typeof window !== 'undefined') {
    try {
      if (schoolId) {
        localStorage.setItem('preferred-school-id', schoolId)
      } else {
        localStorage.removeItem('preferred-school-id')
      }
    } catch (error) {
      console.warn('Failed to store school preference:', error)
    }
  }
}

export function SchoolProvider({ children }: SchoolProviderProps) {
  const [currentSchool, setCurrentSchoolState] = useState<School | null>(null)
  const [schools, setSchools] = useState<School[]>([])
  const [isLoading, setIsLoading] = useState(true)

  const setCurrentSchool = (school: School | null) => {
    setCurrentSchoolState(school)
    setStoredSchoolId(school?.id ?? null)
    writeCachedSchool(school)

    const supabase = createClientSupabase()
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user) {
        supabase
          .from('users')
          .update({ preferred_school_id: school?.id ?? null })
          .eq('id', user.id)
          .then(() => {})
      }
    })
  }

  useEffect(() => {
    const supabase = createClientSupabase()

    const fetchDefaultSchool = async (): Promise<School | null> => {
      const { data } = await supabase
        .from('schools')
        .select('*')
        .eq('slug', DEFAULT_SCHOOL_SLUG)
        .eq('active', true)
        .maybeSingle()
      return (data as School | null) ?? null
    }

    const showSchool = (school: School | null) => {
      setCurrentSchoolState(school)
      writeCachedSchool(school)
    }

    const loadSchools = async () => {
      setIsLoading(true)
      const { data: { user } } = await supabase.auth.getUser()

      if (!user) {
        const fallback = await fetchDefaultSchool()
        setSchools([])
        showSchool(fallback)
        setIsLoading(false)
        return
      }

      const { data: memberships } = await supabase
        .from('school_memberships')
        .select('*, school:schools(*)')
        .eq('user_id', user.id)

      const userSchools = (memberships
        ?.map((m: Record<string, unknown>) => m.school)
        .filter(Boolean) ?? []) as School[]
      setSchools(userSchools)

      const { data: userData } = await supabase
        .from('users')
        .select('preferred_school_id, role')
        .eq('id', user.id)
        .single()

      const dbPreferredId = userData?.preferred_school_id
      const storedId = getStoredSchoolId()
      const primaryMembership = memberships?.find((m: Record<string, unknown>) => m.is_primary)

      const targetId = dbPreferredId || storedId || (primaryMembership as Record<string, unknown>)?.school_id
      let targetSchool = userSchools.find(s => s.id === targetId) ?? null

      // No school of their own: fall back to Lincoln. Global admins who chose "All Schools" keep the neutral look.
      if (!targetSchool && userData?.role !== 'global_admin') {
        targetSchool = userSchools[0] ?? (await fetchDefaultSchool())
      }

      showSchool(targetSchool)
      setIsLoading(false)
    }

    // Paint the last-known branding immediately, then confirm it from the database
    const cached = readCachedSchool()
    // localStorage only exists in the browser, so this can't be the initial state without a hydration mismatch
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (cached !== undefined) setCurrentSchoolState(cached)

    loadSchools()

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_IN' || event === 'SIGNED_OUT' || event === 'TOKEN_REFRESHED') {
        loadSchools()
      }
    })

    return () => {
      subscription.unsubscribe()
    }
  }, [])

  return React.createElement(
    SchoolContext.Provider,
    { value: { currentSchool, setCurrentSchool, schools, isLoading } },
    children
  )
}

export function useSchool() {
  const context = useContext(SchoolContext)
  if (context === undefined) {
    throw new Error('useSchool must be used within a SchoolProvider')
  }
  return context
}
