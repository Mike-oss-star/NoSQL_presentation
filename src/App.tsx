import Demo from './content/demo.mdx'
import { Layout } from './components/Layout'
import { Page } from './components/Page'
import { mdxComponents } from './mdxComponents'

export function App() {
  return (
    <Layout>
      <Page>
        <Demo components={mdxComponents} />
      </Page>
    </Layout>
  )
}
