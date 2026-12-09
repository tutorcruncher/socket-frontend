import { useConfig } from '@/config/context'
import type { Contractor, CustomField, Skill } from '@/api/types'
import { Markdown } from '@/components/ui/Markdown'
import { Reviews } from './Reviews'

/** Truncate long qualification-level lists the way the legacy app did. */
function filterQualLevels(levels: string[]): string[] {
  if (levels.length <= 5) return levels
  return levels.slice(0, 2).concat(['…']).concat(levels.slice(-2))
}

/** A custom field's value as text: a tickbox reads Yes or No. */
export function FieldValue({ field }: { field: CustomField }) {
  if (field.type === 'text_short' || field.type === 'text_extended') {
    return <Markdown content={String(field.value)} />
  }
  const text = typeof field.value === 'boolean' ? (field.value ? 'Yes' : 'No') : String(field.value)
  return <p className="tw:text-sm">{text}</p>
}

/** What a tutor's profile shows, as the widget's "What each profile shows" ticks it. */
export function ContractorDetails({ contractor }: { contractor: Contractor }) {
  const config = useConfig()
  return (
    <div className="tw:flex tw:flex-col tw:gap-4">
      {contractor.description && <Markdown content={contractor.description} />}

      {!!contractor.labels?.length && (
        <div className="tw:flex tw:flex-wrap tw:gap-1.5">
          {contractor.labels.map((label) => (
            <span
              key={label}
              className="tw:inline-flex tw:items-center tw:rounded-full tw:bg-info tw:text-info tw:px-2 tw:py-0.5 tw:text-xs"
            >
              {label}
            </span>
          ))}
        </div>
      )}

      {contractor.custom_fields.length > 0 && (
        <div className="tw:flex tw:flex-col tw:gap-3">
          {contractor.custom_fields.map((field, i) => (
            <div key={i}>
              <h3 className="tw:text-base tw:font-medium tw:font-heading tw:mb-1">{field.name}</h3>
              <FieldValue field={field} />
            </div>
          ))}
        </div>
      )}

      {!!contractor.skills?.length && (
        <div>
          <h3 className="tw:text-base tw:font-medium tw:font-heading tw:mb-1.5">
            {config.get_text('skills_label')}
          </h3>
          <div className="tw:border tw:border-default tw:rounded-lg tw:overflow-hidden">
            <table className="tw:w-full tw:text-sm">
              <tbody className="tw:divide-y tw:divide-default">
                {contractor.skills.map((skill: Skill, i) => (
                  <tr key={i} className="tw:align-top">
                    <th
                      scope="row"
                      className="tw:text-left tw:font-medium tw:px-3 tw:py-2 tw:bg-content tw:w-1/3"
                    >
                      {skill.subject}
                    </th>
                    <td className="tw:px-3 tw:py-2">
                      <div className="tw:flex tw:flex-wrap tw:gap-1">
                        {filterQualLevels(skill.qual_levels).map((q, j) => (
                          <span
                            key={j}
                            className="tw:inline-flex tw:items-center tw:rounded-full tw:bg-hover tw:px-2 tw:py-0.5 tw:text-xs tw:text-muted-dark"
                          >
                            {q}
                          </span>
                        ))}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Reviews last: what a tutor teaches answers the qualifying question, and
          only then does a parent care what other parents thought. Not served by
          TutorCruncher yet (ROADMAP §3.1), so this renders nothing meanwhile. */}
      <Reviews reviews={contractor.reviews} />
    </div>
  )
}
