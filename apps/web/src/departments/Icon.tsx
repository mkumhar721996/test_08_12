import iconsUrl from '../../design/icons.svg'

/** A glyph from the design system's icon set; decorative, so it is hidden from assistive tech. */
export function Icon({ name }: { name: 'plus' | 'trash' }) {
  return (
    <svg className="icon" aria-hidden="true">
      <use href={`${iconsUrl}#i-${name}`} />
    </svg>
  )
}
