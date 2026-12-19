# Archived: Global employers

**Archived:** 2026-12-19
**Why:** Bridge currently serves only Lincoln School. Offering an "All schools (global employer)" choice confused employers, so everyone now signs up under a school.
**Full code snapshot:** git tag `archive/global-employers` (commit `354f0cb`)

## What the feature did

- At signup, employers could leave the school blank ("All schools (global employer)"). They got no `school_memberships` row and `preferred_school_id = NULL`.
- In the top nav, employers (and global admins) had an **All Schools** option in the school picker, which cleared the school branding and context.

## What was changed

| File | Before (archived) | Now |
|---|---|---|
| `src/app/auth/signup/page.tsx` | Employers saw "All schools (global employer)" as the blank option; students saw "Select your school" | Everyone must pick a school; if only one school exists it is pre-selected |
| `src/lib/validation.ts` | `schoolId` optional (`''` allowed) | `schoolId` required UUID |
| `src/components/DashboardNav.tsx` | `showAllSchoolsOption` for `global_admin` **and** `employer` | `global_admin` only |
| `src/__tests__/validation.test.ts` | Test "accepts signup with empty schoolId (global employer)" | Now expects empty/missing schoolId to be rejected |

## What was left in place (still supports multi-school later)

- Database: `internships.school_id` (`NULL` = visible to all schools), `company_profiles.is_global` (unused by app code), `users.preferred_school_id`, `school_memberships`. No database changes were made.
- `SchoolPicker` still supports `showAllSchoolsOption`; only the employer flag was turned off.
- The `schoolOptionalGlobal` translation key remains in `en.json` / `es.json`.

## How to restore

```bash
# See the archived version of any file
git show archive/global-employers:src/app/auth/signup/page.tsx

# Or restore the changed files wholesale
git checkout archive/global-employers -- \
  src/app/auth/signup/page.tsx src/lib/validation.ts \
  src/components/DashboardNav.tsx src/__tests__/validation.test.ts
```
