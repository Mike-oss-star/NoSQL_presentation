/**
 * Comme dans learning : un bloc `:::::deck` … `:::::` est une présentation.
 *  - `#` ouvre une partie (diapo de section), `##` une diapo titrée, `---` une diapo sans titre ;
 *  - un élément `<Deck.…>` (Title, Standout…) est une diapo à lui seul ;
 *  - un paragraphe `. . .` fait apparaître la suite au clic suivant ;
 *  - `:::incremental` fait apparaître les points d'une liste un à un ;
 *  - `:::notes` contient les notes du présentateur (touche S) ;
 *  - `:::columns` avec des `:::column` place des blocs côte à côte (`::::columns{ratio="3:2"}` pour des largeurs inégales).
 */
import type { Root } from 'mdast'

type Node = {
  type: string
  name?: string | null
  depth?: number
  value?: string
  ordered?: boolean
  attributes?: unknown[]
  children?: Node[]
  data?: Record<string, unknown>
}

function element(name: string, props: Record<string, string>, children: Node[] = []): Node {
  return {
    type: 'mdxJsxFlowElement',
    name,
    attributes: Object.entries(props).map(([name, value]) => ({ type: 'mdxJsxAttribute', name, value })),
    children,
  }
}

const text = (node: Node): string => node.value ?? node.children?.map(text).join('') ?? ''
const withoutLabel = (node: Node) => (node.children ?? []).filter((c) => !c.data?.directiveLabel)
const isDirective = (node: Node, name: string) => node.type === 'containerDirective' && node.name === name
const isPause = (node: Node) => node.type === 'paragraph' && text(node).trim() === '. . .'

function block(node: Node): Node[] {
  if (isDirective(node, 'notes')) return [element('Deck.Notes', {}, withoutLabel(node))]
  if (isDirective(node, 'incremental'))
    return withoutLabel(node).flatMap((child) =>
      child.type === 'list'
        ? [element(child.ordered ? 'ol' : 'ul', {}, (child.children ?? []).map((item) => element('Deck.Fragment', { as: 'li' }, item.children ?? [])))]
        : block(child),
    )
  if (isDirective(node, 'columns')) {
    // ::::columns{ratio="3:2"} : largeurs relatives des colonnes (égales par défaut)
    const { ratio } = (node.attributes ?? {}) as Record<string, string | undefined>
    return [element('Deck.Columns', ratio ? { ratio } : {}, withoutLabel(node).map((c) => (isDirective(c, 'column') ? element('div', { className: 'deck-column' }, withoutLabel(c).flatMap(block)) : c)))]
  }
  return [node]
}

function pauses(nodes: Node[]): Node[] {
  const i = nodes.findIndex(isPause)
  if (i === -1) return nodes
  // les notes restent hors des fragments
  const rest = pauses(nodes.slice(i + 1))
  const notes = rest.filter((n) => n.name === 'Deck.Notes')
  return [...nodes.slice(0, i), element('Deck.Fragment', { as: 'div' }, rest.filter((n) => n.name !== 'Deck.Notes')), ...notes]
}

function toSlides(children: Node[]): Node[] {
  const slides: Node[] = []
  let current: { name: string; title?: Node[]; children: Node[] } | undefined
  const close = () => {
    if (!current) return
    const title = current.title ? [element('Deck.Heading', {}, current.title)] : []
    slides.push(element(current.name, {}, [...title, ...pauses(current.children)]))
    current = undefined
  }
  for (const node of children) {
    if (node.type === 'heading' && (node.depth === 1 || node.depth === 2)) {
      close()
      current = { name: node.depth === 1 ? 'Deck.Section' : 'Deck.Slide', title: node.children ?? [], children: [] }
    } else if (node.type === 'thematicBreak') {
      close()
      current = { name: 'Deck.Slide', children: [] }
    } else if (node.type === 'mdxJsxFlowElement' && node.name?.startsWith('Deck.') && !['Deck.Fragment', 'Deck.Notes', 'Deck.Columns'].includes(node.name)) {
      close()
      slides.push(node)
    } else {
      current ??= { name: 'Deck.Slide', children: [] }
      current.children.push(...block(node))
    }
  }
  close()
  return slides
}

export function remarkDeck() {
  return (tree: Root) => {
    const walk = (parent: Node) => {
      parent.children?.forEach((node, i) => {
        if (isDirective(node, 'deck')) parent.children![i] = element('Deck', {}, toSlides(withoutLabel(node)))
        else walk(node)
      })
    }
    walk(tree as unknown as Node)
  }
}
