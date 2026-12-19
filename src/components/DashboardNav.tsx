'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { Button } from '@/components/ui/button'
import SchoolPicker from '@/components/SchoolPicker'
import LanguageToggle from '@/components/LanguageToggle'
import { useTranslations } from '@/lib/i18n'
import { useSchool } from '@/lib/school'
import { createClientSupabase } from '@/lib/supabase'
import type { UserRole } from '@/types/database'

interface NavLink {
  href: string
  labelKey: string
}

const NAV_LINKS: Record<string, NavLink[]> = {
  student: [
    { href: '/dashboard', labelKey: 'navigation.dashboard' },
    { href: '/internships', labelKey: 'navigation.browseInternships' },
    { href: '/applications', labelKey: 'navigation.myApplications' },
    { href: '/profile', labelKey: 'navigation.myProfile' },
  ],
  employer: [
    { href: '/dashboard', labelKey: 'navigation.dashboard' },
    { href: '/internships/create', labelKey: 'navigation.postInternship' },
    { href: '/internships/manage', labelKey: 'navigation.myInternships' },
    { href: '/applications/review', labelKey: 'navigation.reviewApplications' },
    { href: '/profile/company', labelKey: 'navigation.companyProfile' },
  ],
  school_admin: [
    { href: '/dashboard', labelKey: 'navigation.dashboard' },
    { href: '/admin/students', labelKey: 'navigation.manageStudents' },
    { href: '/admin/employers', labelKey: 'navigation.manageEmployers' },
    { href: '/admin/settings', labelKey: 'navigation.schoolSettings' },
  ],
  global_admin: [
    { href: '/dashboard', labelKey: 'navigation.dashboard' },
    { href: '/global-admin/schools', labelKey: 'navigation.manageSchools' },
    { href: '/global-admin/users', labelKey: 'navigation.manageUsers' },
    { href: '/global-admin/stats', labelKey: 'navigation.systemStatistics' },
  ],
}

interface DashboardNavProps {
  // Optional: when omitted, the nav loads the signed-in user itself
  userName?: string
  userRole?: UserRole
}

export default function DashboardNav({ userName: userNameProp, userRole: userRoleProp }: DashboardNavProps) {
  const [loadedUser, setLoadedUser] = useState<{ name: string; role: UserRole } | null>(null)
  const needsUser = userNameProp === undefined || userRoleProp === undefined

  useEffect(() => {
    if (!needsUser) return
    const loadUser = async () => {
      const supabase = createClientSupabase()
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return
      const { data: userData } = await supabase
        .from('users')
        .select('full_name, role')
        .eq('id', user.id)
        .single()
      setLoadedUser({
        name: userData?.full_name || user.email || '',
        role: userData?.role || 'student',
      })
    }
    loadUser()
  }, [needsUser])

  const userName = userNameProp ?? loadedUser?.name ?? ''
  const userRole = userRoleProp ?? loadedUser?.role ?? 'student'
  // Global employers are archived (see docs/archive/global-employers.md): only global admins can pick "All Schools"
  const showAllSchoolsOption = userRole === 'global_admin'
  const [menuOpen, setMenuOpen] = useState(false)
  const links = NAV_LINKS[userRole] || NAV_LINKS.student
  const { t } = useTranslations()
  const { currentSchool } = useSchool()

  const hasBranding = !!currentSchool

  return (
    <nav
      className="shadow-sm border-b relative"
      style={hasBranding ? {
        backgroundColor: 'var(--school-primary)',
        borderColor: 'var(--school-secondary)',
      } : {
        backgroundColor: 'white',
      }}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMenuOpen(!menuOpen)}
              className={`p-2 rounded-md ${hasBranding ? 'text-white/80 hover:text-white hover:bg-white/10' : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'}`}
              aria-label={t('navigation.menu')}
            >
              <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                {menuOpen ? (
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                ) : (
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
                )}
              </svg>
            </button>
            {currentSchool?.logo_url && (
              <Image
                src={currentSchool.logo_url}
                alt={currentSchool.name}
                width={36}
                height={36}
                className="rounded-full"
              />
            )}
            <Link
              href="/dashboard"
              className={`text-xl font-semibold ${hasBranding ? 'text-white' : 'text-gray-900'}`}
            >
              Bridge
            </Link>
          </div>
          <div className="flex items-center space-x-4">
            <SchoolPicker variant="compact" showAllSchoolsOption={showAllSchoolsOption} className={hasBranding ? 'text-white/80 hover:text-white hover:bg-white/10' : ''} />
            <LanguageToggle variant="compact" className={hasBranding ? 'text-white/80 hover:text-white hover:bg-white/10' : ''} />
            {currentSchool && (
              <span className={`text-sm hidden sm:inline ${hasBranding ? 'text-white/80' : 'text-gray-600'}`}>
                {currentSchool.name}
              </span>
            )}
            <span className={`text-sm hidden sm:inline ${hasBranding ? 'text-white/80' : 'text-gray-600'}`}>
              {t('common.welcome', { name: userName })}
            </span>
            <form action="/auth/signout" method="post">
              <Button
                type="submit"
                variant="outline"
                size="sm"
                className={hasBranding ? 'bg-white text-gray-900 border-white/30 hover:bg-white/90' : ''}
              >
                {t('common.signOut')}
              </Button>
            </form>
          </div>
        </div>
      </div>

      {menuOpen && (
        <div
          className="absolute top-16 left-0 w-64 shadow-lg rounded-b-md z-50"
          style={hasBranding ? {
            backgroundColor: 'var(--school-primary)',
            borderColor: 'var(--school-secondary)',
            borderWidth: '1px',
            borderTopWidth: '0',
          } : {
            backgroundColor: 'white',
            borderColor: '#e5e7eb',
            borderWidth: '1px',
          }}
        >
          <div className="py-2">
            {links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMenuOpen(false)}
                className={`block px-4 py-2.5 text-sm ${hasBranding ? 'text-white/80 hover:bg-white/10 hover:text-white' : 'text-gray-700 hover:bg-gray-100 hover:text-gray-900'}`}
              >
                {t(link.labelKey)}
              </Link>
            ))}
          </div>
        </div>
      )}
    </nav>
  )
}
