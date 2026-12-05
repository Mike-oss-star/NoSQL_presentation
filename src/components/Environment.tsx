import type { ReactNode } from 'react'

const config = {
  definition: { label: 'Définition', className: 'bg-sky-100 text-sky-900' },
  example: { label: 'Exemple', className: 'bg-sky-100 text-sky-900' },
  remark: { label: 'Remarque', className: 'bg-amber-100 text-amber-900' },
  exercise: { label: 'Exercice', className: 'bg-green-100 text-green-900' },
  question: { label: 'Question', className: 'bg-blue-100 text-blue-900' },
  info: { label: 'Info', className: 'bg-gray-100 text-gray-900' },
  measure: { label: 'Mesure', className: 'bg-cyan-100 text-cyan-900' },
} as const

export type EnvironmentType = keyof typeof config
export const isEnvironment = (t: unknown): t is EnvironmentType => typeof t === 'string' && t in config

/**
 * Un encadré titré par son type (« Définition », « Remarque »…), comme Environment.tsx de learning.
 * En MDX : `:::remark[Un titre]`, le texte, puis `:::`.
 */
export function Environment({ type, title, children }: { type: EnvironmentType; title?: ReactNode; children?: ReactNode }) {
  return (
    <div className="my-4 rounded-lg border border-gray-200 shadow-sm sm:mx-8 print:break-inside-avoid">
      <h3 className={`not-prose rounded-t-lg px-4 py-1 font-semibold ${config[type].className}`}>
        {config[type].label}
        {title && <span className="font-light"> ({title})</span>}
      </h3>
      <div className="my-4 px-4 py-2 [&>:first-child]:mt-0 [&>:last-child]:mb-0">{children}</div>
    </div>
  )
}
