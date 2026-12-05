import { Children, isValidElement, type ReactNode } from 'react'

const colors = { 1: 'text-cyan-900', 2: 'text-cyan-800', 3: 'text-cyan-700', 4: '' } as const

function text(node: ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  return Children.toArray(node)
    .map((c) => (isValidElement<{ children?: ReactNode }>(c) ? text(c.props.children) : text(c as ReactNode)))
    .join('')
}

/** « Filtre de Bloom » → « filtre-de-bloom » */
export const slug = (node: ReactNode) =>
  text(node)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

/** Titres cyan-900 / 800 / 700, avec un id pour la table des matières (Heading.tsx). */
export function Heading({ level, children }: { level: 1 | 2 | 3 | 4; children?: ReactNode }) {
  const Tag = `h${level}` as const
  return (
    <Tag id={slug(children)} className={`scroll-mt-4 print:break-after-avoid ${colors[level]}`}>
      {children}
    </Tag>
  )
}
