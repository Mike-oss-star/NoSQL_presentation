import type { Root } from 'mdast'
import { visit } from 'unist-util-visit'

type Node = { type: string; name?: string; value?: string; children?: Node[]; data?: Record<string, unknown> }
const text = (n: Node): string => n.value ?? n.children?.map(text).join('') ?? ''

/**
 * Comme dans learning : `:::definition[Un titre]`, le texte, puis `:::`
 * devient <div data-type="definition" data-label="Un titre">, que mdxComponents.div
 * transforme en encadré <Environment>.
 * Les directives de texte ne servent pas ici : « 1:00 » ou « 10:30 » restent du texte.
 */
export function remarkEnvironments() {
  return (tree: Root) => {
    visit(tree as never, (node: Node, index?: number, parent?: Node) => {
      if ((node.type === 'textDirective' || node.type === 'leafDirective') && parent && index !== undefined) {
        const colons = node.type === 'textDirective' ? ':' : '::'
        const label = node.children?.length ? `[${node.children.map(text).join('')}]` : ''
        parent.children![index] = { type: 'text', value: `${colons}${node.name}${label}` }
        return
      }
      if (node.type !== 'containerDirective') return
      const children = node.children ?? []
      let label: string | undefined
      const first = children[0]
      if (first?.type === 'paragraph' && first.data?.directiveLabel) {
        label = text(first)
        children.shift()
      }
      node.data = { hName: 'div', hProperties: { 'data-type': node.name, ...(label ? { 'data-label': label } : {}) } }
    })
  }
}
