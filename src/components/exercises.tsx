import { Children, createContext, isValidElement, useContext, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Feedback } from './Feedback'

/* ------------------------------------------------------------------ */
/* Séquence : les étapes s'ouvrent l'une après l'autre                 */
/* ------------------------------------------------------------------ */

type SequenceState = { index: number; done: () => void; votes: Record<string, string> }
const SequenceContext = createContext<SequenceState | null>(null)

/**
 * Une suite d'étapes. Chaque réponse soumise ouvre l'étape suivante.
 *
 * @example
 * <Sequence>
 *   <MultipleChoice choices={{ A: '16 o', B: '64 o' }} answer="B">Combien ?</MultipleChoice>
 *   <Poll id="vote">Votre choix ?</Poll>
 * </Sequence>
 */
export function Sequence({ children }: { children: ReactNode }) {
  const steps = Children.toArray(children).filter(isValidElement)
  const [current, setCurrent] = useState(0)
  const [run, setRun] = useState(0)
  const votes = useRef<Record<string, string>>({})
  const finished = current >= steps.length
  return (
    <div data-zoom className="not-prose my-4">
      <p className="text-sm text-slate-500">
        {finished ? `Terminé : ${steps.length} / ${steps.length}` : `Étape ${current + 1} / ${steps.length}`}
      </p>
      <div className="my-2 h-2 overflow-hidden rounded-full bg-slate-200">
        <div className="h-full rounded-full bg-green-800 transition-all" style={{ width: `${(current / steps.length) * 100}%` }} />
      </div>
      {steps.slice(0, current + 1).map((step, i) => (
        <SequenceContext.Provider
          key={`${run}-${i}`}
          value={{ index: i, votes: votes.current, done: () => setCurrent((c) => Math.max(c, i + 1)) }}
        >
          {step}
        </SequenceContext.Provider>
      ))}
      <button
        type="button"
        className="cursor-pointer rounded-xl px-4 py-2 text-sm text-gray-500 hover:bg-gray-50"
        onClick={() => {
          votes.current = {}
          setCurrent(0)
          setRun((r) => r + 1)
        }}
      >
        Recommencer l'exercice
      </button>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Cadre commun d'une étape (base.tsx de learning)                     */
/* ------------------------------------------------------------------ */

function Step(props: { prompt: ReactNode; children: ReactNode; submitted: boolean; onSubmit: () => void; feedback?: ReactNode }) {
  const seq = useContext(SequenceContext)
  return (
    <div data-zoom className="not-prose my-4 scroll-mt-4">
      <form
        className="my-4 rounded-xl bg-gray-50 p-4 shadow hover:bg-sky-50"
        onSubmit={(e: FormEvent) => {
          e.preventDefault()
          props.onSubmit()
        }}
      >
        <div className="mb-2 text-slate-800">
          {seq && <span className="text-sm text-slate-500">Étape {seq.index + 1}. </span>}
          {props.prompt}
        </div>
        <fieldset disabled={props.submitted}>{props.children}</fieldset>
        {!props.submitted && (
          <button className="my-4 block cursor-pointer rounded-lg bg-green-800 px-3 py-2 font-bold text-green-100 hover:bg-green-700">
            Soumettre
          </button>
        )}
      </form>
      {props.feedback}
    </div>
  )
}

function Choices(props: { name: string; choices: Record<string, ReactNode>; value: string; onChange: (v: string) => void }) {
  return (
    <div className="grid gap-2">
      {Object.entries(props.choices).map(([key, label]) => (
        <label
          key={key}
          className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-gray-200 bg-white px-3 py-2 has-checked:border-sky-600 has-checked:bg-blue-50"
        >
          <input
            type="radio"
            name={props.name}
            value={key}
            checked={props.value === key}
            onChange={() => props.onChange(key)}
            className="size-4 accent-green-800"
          />
          <span className="font-medium text-slate-500">{key}.</span> {label}
        </label>
      ))}
    </div>
  )
}

let uid = 0
const useName = () => useRef(`q${++uid}`).current

/* ------------------------------------------------------------------ */
/* Question à choix multiple                                           */
/* ------------------------------------------------------------------ */

/**
 * @example
 * <MultipleChoice choices={{ A: 'Certaine', B: 'Probable' }} answer="A" explanation="Un bit vaut 0.">
 *   Le filtre répond « absent ». Que vaut cette réponse ?
 * </MultipleChoice>
 */
export function MultipleChoice(props: { children: ReactNode; choices: Record<string, ReactNode>; answer: string; explanation?: ReactNode }) {
  const seq = useContext(SequenceContext)
  const name = useName()
  const [value, setValue] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [hint, setHint] = useState(false)
  const correct = value === props.answer
  return (
    <Step
      prompt={props.children}
      submitted={submitted}
      onSubmit={() => {
        if (!value) return setHint(true)
        setSubmitted(true)
        seq?.done()
      }}
      feedback={
        submitted ? (
          <Feedback correct={correct}>
            <p className="mb-1">{correct ? '✓ Bonne réponse.' : `❌ La bonne réponse était ${props.answer}.`}</p>
            {props.explanation}
          </Feedback>
        ) : hint ? (
          <p className="mx-4 text-sm text-slate-500">Choisissez une réponse.</p>
        ) : null
      }
    >
      <Choices name={name} choices={props.choices} value={value} onChange={setValue} />
    </Step>
  )
}

/* ------------------------------------------------------------------ */
/* Sondage : pas de bonne réponse                                      */
/* ------------------------------------------------------------------ */

/**
 * Un vote sans bonne réponse. `recall` reprend le vote d'un sondage précédent de la même séquence.
 *
 * @example
 * <Poll id="debut" choices={{ A: 'Tout stocker', C: 'Probabiliste' }}>Que choisissez-vous ?</Poll>
 * <Poll id="fin" recall="debut" choices={…}>Et maintenant ?</Poll>
 */
export function Poll(props: { id: string; recall?: string; children: ReactNode; choices: Record<string, ReactNode>; explanation?: ReactNode }) {
  const seq = useContext(SequenceContext)
  const name = useName()
  const [value, setValue] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const before = props.recall ? seq?.votes[props.recall] : undefined
  return (
    <Step
      prompt={props.children}
      submitted={submitted}
      onSubmit={() => {
        if (!value) return
        if (seq) seq.votes[props.id] = value
        setSubmitted(true)
        seq?.done()
      }}
      feedback={
        submitted && (
          <Feedback>
            <p className="mb-1">
              Vote enregistré : <b>{value}</b>.
              {before && (before === value ? ` Vous avez gardé ${value}.` : ` Au début, vous aviez choisi ${before}.`)}
            </p>
            {props.explanation}
          </Feedback>
        )
      }
    >
      <Choices name={name} choices={props.choices} value={value} onChange={setValue} />
    </Step>
  )
}

/* ------------------------------------------------------------------ */
/* Associer chaque énoncé à une réponse                                */
/* ------------------------------------------------------------------ */

/**
 * @example
 * <Matching options={['Bloom', 'HyperLogLog']} items={[{ text: 'Pseudo déjà pris ?', answer: 'Bloom' }]}>
 *   Associez chaque scénario à une structure.
 * </Matching>
 */
export function Matching(props: { children: ReactNode; options: string[]; items: { text: ReactNode; answer: string }[]; explanation?: ReactNode }) {
  const seq = useContext(SequenceContext)
  const [values, setValues] = useState<string[]>(props.items.map(() => ''))
  const [checked, setChecked] = useState<boolean[] | null>(null)
  const allRight = checked?.every(Boolean) ?? false
  return (
    <Step
      prompt={props.children}
      submitted={allRight}
      onSubmit={() => {
        if (values.includes('')) return
        const result = props.items.map((item, i) => values[i] === item.answer)
        setChecked(result)
        if (result.every(Boolean)) seq?.done()
      }}
      feedback={
        checked && (
          <Feedback correct={allRight}>
            {allRight ? (
              <>
                <p className="mb-1">✓ Tout est juste.</p>
                {props.explanation}
              </>
            ) : (
              <p>
                ❌ À revoir : {checked.map((ok, i) => (ok ? null : i + 1)).filter(Boolean).join(', ')}. Quelle question chaque
                structure sait-elle poser ? Corrigez puis soumettez à nouveau.
              </p>
            )}
          </Feedback>
        )
      }
    >
      <div className="grid gap-2">
        {props.items.map((item, i) => (
          <label key={i} className="grid items-center gap-2 sm:grid-cols-[1fr_14rem]">
            <span>
              {i + 1}. {item.text}
            </span>
            <select
              value={values[i]}
              onChange={(e) => setValues((v) => v.map((x, j) => (j === i ? e.target.value : x)))}
              className={`min-h-11 rounded-lg border bg-white px-3 py-2 ${checked && !checked[i] ? 'border-red-900' : 'border-gray-300'}`}
            >
              <option value="">Choisir…</option>
              {props.options.map((o) => (
                <option key={o}>{o}</option>
              ))}
            </select>
          </label>
        ))}
      </div>
    </Step>
  )
}
