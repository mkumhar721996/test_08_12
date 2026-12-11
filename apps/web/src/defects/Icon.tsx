import sprite from '../../design/icons.svg?raw'

/** Renders the design system's icon sprite once, so `<use href="#i-name"/>` resolves. */
export function IconSprite() {
  return <div hidden dangerouslySetInnerHTML={{ __html: sprite }} />
}

export function Icon({ name }: { name: string }) {
  return (
    <svg className="icon" aria-hidden="true">
      <use href={`#i-${name}`} />
    </svg>
  )
}
