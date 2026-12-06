import Reveal from 'reveal.js'
import RevealNotes from 'reveal.js/plugin/notes'
import { Children, createContext, isValidElement, useContext, useEffect, useRef, useState, type ElementType, type ReactNode } from 'react'

type RevealApi = InstanceType<typeof Reveal>
const DeckContext = createContext<{ deck: RevealApi | null }>({ deck: null })

/** Touches tapées dans un champ, un éditeur de code ou sur un bouton : ce ne sont pas des commandes. */
function isTyping(event: KeyboardEvent) {
  return event
    .composedPath()
    .some(
      (t) =>
        t instanceof HTMLElement &&
        (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || (t.tagName === 'BUTTON' && (event.key === ' ' || event.key === 'Enter'))),
    )
}

/**
 * La présentation, dans la page (comme Deck.tsx de learning, avec reveal.js).
 * Cliquez dessus puis : Espace ou → (suivant), F (plein écran), S (notes du présentateur), Échap (vue d'ensemble).
 */
function DeckRoot({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null)
  const reveal = useRef<HTMLDivElement>(null)
  const [deck, setDeck] = useState<RevealApi | null>(null)
  const [notes, setNotes] = useState('')
  const [showNotes, setShowNotes] = useState(false)
  const [fullscreen, setFullscreen] = useState(false)

  useEffect(() => {
    const el = reveal.current!
    const instance = new Reveal(el, {
      embedded: true,
      width: 1920,
      height: 1080,
      margin: 0,
      center: false,
      hash: false,
      progress: true,
      slideNumber: 'c/t',
      controlsLayout: 'edges',
      transition: 'fade',
      transitionSpeed: 'fast',
      backgroundTransition: 'none',
      plugins: [RevealNotes],
      keyboardCondition: (e: KeyboardEvent) =>
        !isTyping(e) && (el.contains(document.activeElement) || document.activeElement === el || document.fullscreenElement === root.current),
    })
    let alive = true
    const readNotes = () => setNotes(instance.getCurrentSlide()?.querySelector('aside.notes')?.innerHTML ?? '')
    // Une sortie de code qui s'allonge peut faire déborder la diapo : on la réajuste alors.
    let frame = 0
    const grown = new ResizeObserver(() => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const body = instance.getCurrentSlide()?.querySelector<HTMLElement>('.deck-body')
        if (body && body.scrollHeight > body.clientHeight + 1) fitSlide(instance.getCurrentSlide())
      })
    })
    const onChange = () => {
      readNotes()
      fitSlide(instance.getCurrentSlide())
      grown.disconnect()
      const content = instance.getCurrentSlide()?.querySelector('.deck-content')
      if (content) grown.observe(content)
    }
    instance.initialize().then(() => {
      if (!alive) return
      setDeck(instance)
      onChange()
      instance.on('slidechanged', onChange)
    })
    const onFs = () => {
      setFullscreen(document.fullscreenElement === root.current)
      setTimeout(() => instance.layout(), 50)
    }
    document.addEventListener('fullscreenchange', onFs)
    return () => {
      alive = false
      grown.disconnect()
      cancelAnimationFrame(frame)
      document.removeEventListener('fullscreenchange', onFs)
      try {
        instance.destroy()
      } catch {
        /* déjà détruite */
      }
    }
  }, [])

  const toggleFullscreen = () => void (document.fullscreenElement ? document.exitFullscreen() : root.current?.requestFullscreen())?.catch(() => {})

  return (
    <DeckContext.Provider value={{ deck }}>
      <div ref={root} className="deck-root not-prose my-4" data-fullscreen={fullscreen || undefined}>
        <div className="aspect-video w-full shadow">
          <div ref={reveal} tabIndex={0} className="reveal deck focus:outline-none">
            <div className="slides">{children}</div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 py-2 text-sm text-slate-500 print:hidden">
          <button type="button" className="deck-btn" onClick={toggleFullscreen}>
            {fullscreen ? 'Quitter le plein écran' : 'Plein écran (F)'}
          </button>
          <button type="button" className="deck-btn" onClick={() => (deck?.getPlugin("notes") as { open?: () => void } | undefined)?.open?.()}>
            Vue présentateur (S)
          </button>
          <button type="button" className="deck-btn" aria-expanded={showNotes} onClick={() => setShowNotes((s) => !s)}>
            {showNotes ? 'Masquer les notes' : 'Notes sous la diapo'}
          </button>
          <span className="ml-auto">Cliquez sur la diapo puis : Espace / → suivant · ← précédent · Échap vue d'ensemble</span>
        </div>
        {showNotes && (
          <div className="deck-notes rounded-lg border border-amber-200 bg-amber-50 p-4 text-[15px] text-slate-700" dangerouslySetInnerHTML={{ __html: notes || '<p>Pas de notes pour cette diapo.</p>' }} />
        )}
      </div>
    </DeckContext.Provider>
  )
}

/**
 * Réduit le contenu d'une diapo trop haute pour qu'il tienne dans le cadre 1920×1080.
 * Les fragments encore cachés comptent : rien ne bouge quand ils apparaissent.
 * Pour éviter la réduction, raccourcir la diapo dans le MDX.
 */
const MAX_ZOOM = 2.2 // 16 px × 2.2 ≈ 35 px : le texte des zones interactives rejoint celui de la diapo (38 px)

function fitSlide(slide: HTMLElement | undefined) {
  const body = slide?.querySelector<HTMLElement>('.deck-body')
  const content = body?.querySelector<HTMLElement>('.deck-content')
  if (!body || !content) return
  content.style.zoom = ''
  content.style.removeProperty('--deck-zoom')
  // D'abord on réduit l'agrandissement des zones interactives (2.2 → 1.2 au plus bas),
  // tant que la diapo déborde en hauteur ou qu'une ligne de code est coupée en largeur…
  const editors = [...content.querySelectorAll<HTMLTextAreaElement>('[data-zoom] textarea')]
  const overflow = () =>
    Math.max(body.scrollHeight / body.clientHeight, ...editors.map((t) => (t.clientWidth ? t.scrollWidth / t.clientWidth : 1)))
  if (content.querySelector('[data-zoom]')) {
    for (let i = 0, dz = MAX_ZOOM; i < 12; i++) {
      const over = overflow()
      if (over <= 1.005 || dz <= 1.2) break
      dz = Math.max(1.2, (dz / Math.min(over, 1.6)) * 0.98)
      content.style.setProperty('--deck-zoom', String(dz))
    }
  }
  // …puis, si cela ne suffit pas, toute la diapo.
  for (let i = 0; i < 6; i++) {
    const over = body.scrollHeight / body.clientHeight
    if (over <= 1.001) break
    const z = Number(content.style.zoom || 1) / over
    content.style.zoom = String(Math.max(0.55, z * 0.98))
  }
}

/** Le titre d'une diapo (le `##` du MDX). */
function Heading({ children }: { children?: ReactNode }) {
  return <>{children}</>
}

function split(children: ReactNode) {
  let title: ReactNode = null
  const rest: ReactNode[] = []
  Children.forEach(children, (c) => {
    if (isValidElement<{ children?: ReactNode }>(c) && c.type === Heading) title = c.props.children
    else rest.push(c)
  })
  return { title, rest }
}

/** Une diapo titrée ; son contenu défile s'il dépasse. */
function Slide({ children, className = '' }: { children?: ReactNode; className?: string }) {
  const { title, rest } = split(children)
  return (
    <section data-state={title ? 'titled' : undefined}>
      <div className="deck-slide">
        {title && <h2 className="deck-title">{title}</h2>}
        <div className="deck-body">
          <div className={`deck-content ${className}`}>{rest}</div>
        </div>
      </div>
    </section>
  )
}

/** Diapo de titre. */
function Title(props: { title: string; subtitle?: string; author?: string; institute?: string; date?: string; children?: ReactNode }) {
  return (
    <section>
      <div className="deck-slide justify-center gap-5 px-36">
        <h1 className="text-[80px] leading-tight font-normal">{props.title}</h1>
        {props.subtitle && <p className="text-[46px] opacity-80">{props.subtitle}</p>}
        <hr className="my-6 border-t-[3px] border-(--m-accent)" />
        {props.author && <p>{props.author}</p>}
        {props.institute && <p className="text-[36px] opacity-80">{props.institute}</p>}
        {props.date && <p className="text-[36px] opacity-80">{props.date}</p>}
        {props.children}
      </div>
    </section>
  )
}

/** Ouvre une partie, avec une barre qui montre l'avancement dans la présentation. */
function Section({ children }: { children?: ReactNode }) {
  const { title, rest } = split(children)
  const ref = useRef<HTMLDivElement>(null)
  const { deck } = useContext(DeckContext)
  const [progress, setProgress] = useState(0)
  useEffect(() => {
    if (!deck || !ref.current) return
    const slides = deck.getHorizontalSlides()
    const own = ref.current.closest('section')
    setProgress((slides.indexOf(own as HTMLElement) + 1) / slides.length)
  }, [deck])
  return (
    <section>
      <div ref={ref} className="deck-slide mx-auto w-3/5 justify-center gap-6">
        <h2 className="text-[72px] leading-tight font-normal">{title}</h2>
        <div className="h-1.5 bg-(--m-dark)/15">
          <div className="h-full bg-(--m-accent)" style={{ width: `${progress * 100}%` }} />
        </div>
        {rest}
      </div>
    </section>
  )
}

/** Diapo sombre avec une seule grande phrase, comme une question au public. */
function Standout({ children }: { children?: ReactNode }) {
  return (
    <section data-background-color="#23373b" data-state="standout">
      <div className="deck-slide items-center justify-center px-36 text-center text-[76px] leading-tight text-(--m-light)">{children}</div>
    </section>
  )
}

/** Ce qui apparaît au clic suivant. */
function Fragment({ as = 'div', children, className = '' }: { as?: string; children?: ReactNode; className?: string }) {
  const Tag = as as ElementType
  return <Tag className={`fragment ${className}`}>{children}</Tag>
}

/** Notes du présentateur : visibles dans la vue présentateur (S) et sous la diapo. */
function Notes({ children }: { children?: ReactNode }) {
  return <aside className="notes">{children}</aside>
}

/** Blocs côte à côte. */
function Columns({ children, className = '', ratio }: { children?: ReactNode; className?: string; ratio?: string }) {
  const template = ratio
    ?.split(':')
    .map((x) => `minmax(0, ${Number(x) || 1}fr)`)
    .join(' ')
  return (
    <div className={`grid auto-cols-fr grid-flow-col gap-12 ${className}`} style={template ? { gridTemplateColumns: template } : undefined}>
      {children}
    </div>
  )
}

/** Une formule mise en valeur. */
function Formula({ children }: { children?: ReactNode }) {
  return <div className="deck-formula">{children}</div>
}

/** Mot mis en valeur, comme \alert de Beamer. */
function Alert({ children }: { children?: ReactNode }) {
  return <span className="text-(--m-accent)">{children}</span>
}

export const Deck = Object.assign(DeckRoot, { Title, Section, Slide, Heading, Standout, Fragment, Notes, Columns, Formula, Alert })
