import type { ReactNode } from 'react'

/** Retour d'exercice : bordure gauche verte si juste, rouge si faux (Feedback.tsx de learning). */
export function Feedback({ correct, children }: { correct?: boolean; children?: ReactNode }) {
  return (
    <details
      open
      className={[
        'm-4 rounded border border-l-4 border-gray-50 p-4 py-2 text-slate-600 shadow',
        correct === true ? 'border-l-green-900' : correct === false ? 'border-l-red-900' : 'border-l-sky-600',
      ].join(' ')}
    >
      <summary
        className={[
          'cursor-pointer font-bold',
          correct === true ? 'text-green-900' : correct === false ? 'text-red-900' : 'text-sky-800',
        ].join(' ')}
      >
        Feedback
      </summary>
      <div className="mt-2">{children}</div>
    </details>
  )
}
