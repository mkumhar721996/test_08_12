import type { FundraisingConsultant } from './organizationsApi'

interface Props {
  consultant: FundraisingConsultant | null | undefined
}

function Field({ label, value }: { label: string; value: string | null }) {
  return (
    <div>
      <dt className="field-label">{label}</dt>
      <dd style={{ margin: 0 }}>{value ?? <span className="text-muted">Not on record</span>}</dd>
    </div>
  )
}

export default function FundraisingConsultantSection({ consultant }: Props) {
  if (consultant === undefined) {
    return null
  }
  return (
    <section
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 'var(--density-gap)',
        paddingTop: 'var(--space-4)',
        borderTop: 'var(--border-width) solid var(--color-border)',
      }}
    >
      <h3 style={{ fontSize: 'var(--font-size-md)', fontWeight: 'var(--font-weight-semibold)' }}>
        Fundraising Consultant
      </h3>
      {consultant === null ? (
        <p className="text-muted">Unassigned</p>
      ) : (
        <dl style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)', margin: 0 }}>
          <Field label="Full name" value={consultant.fullName} />
          <Field label="Email" value={consultant.email} />
          <Field label="Phone" value={consultant.phone} />
        </dl>
      )}
    </section>
  )
}
