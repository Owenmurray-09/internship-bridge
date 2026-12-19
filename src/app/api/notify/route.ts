import { NextRequest, NextResponse } from 'next/server'
import { Resend } from 'resend'
import { createClient } from '@supabase/supabase-js'
import { createServerSupabase } from '@/lib/supabase-server'
import {
  getSubject,
  applicationSubmittedHtml,
  applicationAcceptedHtml,
  applicationRejectedHtml,
  welcomeHtml,
  performanceCommentHtml,
  internshipCompletedHtml,
} from '@/lib/email-templates'

let _resend: Resend | null = null
function getResend(): Resend {
  if (!_resend) {
    _resend = new Resend(process.env.RESEND_API_KEY)
  }
  return _resend
}
const FROM_ADDRESS = process.env.EMAIL_FROM_ADDRESS || 'Bridge <noreply@owenmurraymusic.com>'

// Google Forms for end-of-internship ratings (placeholders until the real forms exist)
const STUDENT_FEEDBACK_FORM_URL =
  process.env.STUDENT_FEEDBACK_FORM_URL || 'https://forms.gle/REPLACE-WITH-STUDENT-FORM'
const EMPLOYER_FEEDBACK_FORM_URL =
  process.env.EMPLOYER_FEEDBACK_FORM_URL || 'https://forms.gle/REPLACE-WITH-EMPLOYER-FORM'

// Service role client bypasses RLS for cross-user data lookups
function createServiceSupabase() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
  )
}

const PRODUCTION_URL = 'https://www.owenmurraymusic.com'

function getBaseUrl(): string {
  // VERCEL_URL is the per-deployment URL, which sits behind Vercel's
  // deployment protection — never put it in production emails.
  if (process.env.VERCEL_ENV === 'production') {
    return PRODUCTION_URL
  }
  if (process.env.NEXT_PUBLIC_VERCEL_URL) {
    return `https://${process.env.NEXT_PUBLIC_VERCEL_URL}`
  }
  return 'http://localhost:3000'
}

function resolveRecipient(email: string): string | null {
  const override = process.env.DEV_EMAIL_OVERRIDE
  if (process.env.NODE_ENV === 'production') {
    return email
  }
  // In dev/test: only send if override is set
  return override || null
}

type Locale = 'en' | 'es'

function toLocale(value: string | null | undefined): Locale {
  return value === 'es' ? 'es' : 'en'
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createServerSupabase()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const { type } = body
    const baseUrl = getBaseUrl()
    const db = createServiceSupabase()

    switch (type) {
      case 'application_submitted': {
        const { applicationId, internshipId } = body

        // Look up internship → company → employer user
        const { data: internship } = await db
          .from('internships')
          .select('title, company_id')
          .eq('id', internshipId)
          .single()

        if (!internship) break

        const { data: company } = await db
          .from('company_profiles')
          .select('user_id, company_name')
          .eq('id', internship.company_id)
          .single()

        if (!company) break

        const { data: employer } = await db
          .from('users')
          .select('email, full_name, preferred_locale')
          .eq('id', company.user_id)
          .single()

        if (!employer) break

        // Get student name
        const { data: studentUser } = await db
          .from('users')
          .select('full_name')
          .eq('id', user.id)
          .single()

        const recipientEmail = resolveRecipient(employer.email)
        if (!recipientEmail) break

        const locale = toLocale(employer.preferred_locale)
        await getResend().emails.send({
          from: FROM_ADDRESS,
          to: [recipientEmail],
          subject: getSubject('application_submitted', locale),
          html: applicationSubmittedHtml({
            recipientName: employer.full_name || 'Employer',
            studentName: studentUser?.full_name || user.email || 'A student',
            internshipTitle: internship.title,
            reviewUrl: `${baseUrl}/applications/review`,
            locale,
          }),
        })
        break
      }

      case 'application_accepted':
      case 'application_rejected': {
        const { applicationId } = body

        const { data: application } = await db
          .from('applications')
          .select('student_id, internship_id')
          .eq('id', applicationId)
          .single()

        if (!application) break

        // Get student user via student_profiles
        const { data: studentProfile } = await db
          .from('student_profiles')
          .select('user_id')
          .eq('id', application.student_id)
          .single()

        if (!studentProfile) break

        const { data: student } = await db
          .from('users')
          .select('email, full_name, preferred_locale')
          .eq('id', studentProfile.user_id)
          .single()

        if (!student) break

        // Get internship + company info
        const { data: internship } = await db
          .from('internships')
          .select('title, company_id')
          .eq('id', application.internship_id)
          .single()

        if (!internship) break

        const { data: company } = await db
          .from('company_profiles')
          .select('company_name')
          .eq('id', internship.company_id)
          .single()

        const recipientEmail = resolveRecipient(student.email)
        if (!recipientEmail) break

        const locale = toLocale(student.preferred_locale)
        const htmlFn = type === 'application_accepted' ? applicationAcceptedHtml : applicationRejectedHtml
        await getResend().emails.send({
          from: FROM_ADDRESS,
          to: [recipientEmail],
          subject: getSubject(type, locale),
          html: htmlFn({
            recipientName: student.full_name || 'Student',
            internshipTitle: internship.title,
            companyName: company?.company_name || 'the company',
            applicationsUrl: `${baseUrl}/applications`,
            locale,
          }),
        })
        break
      }

      case 'welcome': {
        const { email, fullName } = body
        const recipientEmail = resolveRecipient(email)
        if (!recipientEmail) break

        // Try to get user's preferred locale
        const { data: userData } = await db
          .from('users')
          .select('preferred_locale')
          .eq('email', email)
          .single()

        const locale = toLocale(userData?.preferred_locale)
        await getResend().emails.send({
          from: FROM_ADDRESS,
          to: [recipientEmail],
          subject: getSubject('welcome', locale),
          html: welcomeHtml({
            recipientName: fullName || 'there',
            dashboardUrl: `${baseUrl}/dashboard`,
            locale,
          }),
        })
        break
      }

      case 'performance_comment_added': {
        const { applicationId, comment } = body

        const { data: application } = await db
          .from('applications')
          .select('student_id, internship_id')
          .eq('id', applicationId)
          .single()

        if (!application) break

        const { data: studentProfile } = await db
          .from('student_profiles')
          .select('user_id')
          .eq('id', application.student_id)
          .single()

        if (!studentProfile) break

        const { data: student } = await db
          .from('users')
          .select('email, full_name, preferred_locale')
          .eq('id', studentProfile.user_id)
          .single()

        if (!student) break

        const { data: internship } = await db
          .from('internships')
          .select('title, company_id')
          .eq('id', application.internship_id)
          .single()

        if (!internship) break

        const { data: company } = await db
          .from('company_profiles')
          .select('company_name')
          .eq('id', internship.company_id)
          .single()

        const recipientEmail = resolveRecipient(student.email)
        if (!recipientEmail) break

        const locale = toLocale(student.preferred_locale)
        const preview = comment.length > 200 ? comment.slice(0, 200) + '...' : comment
        await getResend().emails.send({
          from: FROM_ADDRESS,
          to: [recipientEmail],
          subject: getSubject('performance_comment_added', locale),
          html: performanceCommentHtml({
            recipientName: student.full_name || 'Student',
            internshipTitle: internship.title,
            companyName: company?.company_name || 'the company',
            commentPreview: preview,
            applicationsUrl: `${baseUrl}/applications`,
            locale,
          }),
        })
        break
      }

      case 'internship_completed': {
        const { applicationId } = body

        const { data: application } = await db
          .from('applications')
          .select('student_id, internship_id, completed_at')
          .eq('id', applicationId)
          .single()

        // Only send for internships that really were marked completed
        if (!application?.completed_at) break

        const { data: internship } = await db
          .from('internships')
          .select('title, company_id')
          .eq('id', application.internship_id)
          .single()

        if (!internship) break

        const { data: company } = await db
          .from('company_profiles')
          .select('user_id, company_name')
          .eq('id', internship.company_id)
          .single()

        // Only the employer who owns the internship can trigger these emails
        if (!company || company.user_id !== user.id) {
          return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
        }

        const { data: studentProfile } = await db
          .from('student_profiles')
          .select('user_id')
          .eq('id', application.student_id)
          .single()

        if (!studentProfile) break

        const [{ data: student }, { data: employer }] = await Promise.all([
          db.from('users').select('email, full_name, preferred_locale').eq('id', studentProfile.user_id).single(),
          db.from('users').select('email, full_name, preferred_locale').eq('id', company.user_id).single(),
        ])

        const studentName = student?.full_name || 'the student'
        const companyName = company.company_name || 'the company'

        const sends: Promise<unknown>[] = []
        const studentRecipient = student && resolveRecipient(student.email)
        if (student && studentRecipient) {
          const locale = toLocale(student.preferred_locale)
          sends.push(getResend().emails.send({
            from: FROM_ADDRESS,
            to: [studentRecipient],
            subject: getSubject('internship_completed_student', locale),
            html: internshipCompletedHtml({
              audience: 'student',
              recipientName: student.full_name || 'Student',
              internshipTitle: internship.title,
              companyName,
              studentName,
              formUrl: STUDENT_FEEDBACK_FORM_URL,
              locale,
            }),
          }))
        }
        const employerRecipient = employer && resolveRecipient(employer.email)
        if (employer && employerRecipient) {
          const locale = toLocale(employer.preferred_locale)
          sends.push(getResend().emails.send({
            from: FROM_ADDRESS,
            to: [employerRecipient],
            subject: getSubject('internship_completed_employer', locale),
            html: internshipCompletedHtml({
              audience: 'employer',
              recipientName: employer.full_name || 'Employer',
              internshipTitle: internship.title,
              companyName,
              studentName,
              formUrl: EMPLOYER_FEEDBACK_FORM_URL,
              locale,
            }),
          }))
        }
        await Promise.all(sends)
        break
      }

      default:
        return NextResponse.json({ error: 'Unknown notification type' }, { status: 400 })
    }

    return NextResponse.json({ success: true })
  } catch {
    return NextResponse.json({ error: 'Failed to send notification' }, { status: 500 })
  }
}
