import type { MDXComponents } from 'mdx/types'
import { Environment, isEnvironment } from './components/Environment'
import { Heading } from './components/Heading'

/** Comment les pages MDX sont rendues : titres, encadrés (:::definition…) et tableaux, comme dans learning. */
export const mdxComponents: MDXComponents = {
  h1: (props) => <Heading level={1}>{props.children}</Heading>,
  h2: (props) => <Heading level={2}>{props.children}</Heading>,
  h3: (props) => <Heading level={3}>{props.children}</Heading>,
  h4: (props) => <Heading level={4}>{props.children}</Heading>,
  div: ({ children, ...attrs }) => {
    const type = (attrs as Record<string, unknown>)['data-type']
    const label = (attrs as Record<string, unknown>)['data-label'] as string | undefined
    return isEnvironment(type) ? <Environment type={type} title={label}>{children}</Environment> : <div {...attrs}>{children}</div>
  },
  table: (props) => (
    <div className="overflow-x-auto">
      <table className="mx-auto" {...props} />
    </div>
  ),
  tr: (props) => <tr className="px-2 even:bg-slate-50" {...props} />,
  td: (props) => <td className="px-2" {...props} />,
  th: (props) => <th className="px-2 text-cyan-700 [.deck-content_&]:text-(--m-light)" {...props} />,
}
