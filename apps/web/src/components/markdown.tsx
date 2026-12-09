import type { Components } from 'react-markdown'

// Маппинг элементов markdown на типографские .prose-* классы (см. styles.css).
// Передаётся в <ReactMarkdown components={markdownComponents} />.
export const markdownComponents: Components = {
  h1: ({ children }) => <h1 className="prose-h1">{children}</h1>,
  h2: ({ children }) => <h2 className="prose-h2">{children}</h2>,
  h3: ({ children }) => <h3 className="prose-h3">{children}</h3>,
  h4: ({ children }) => <h4 className="prose-h4">{children}</h4>,

  p: ({ children }) => <p className="prose-p">{children}</p>,

  a: ({ children, href }) => (
    <a href={href} target="_blank" rel="noreferrer" className="prose-a">
      {children}
    </a>
  ),

  strong: ({ children }) => <strong className="prose-strong">{children}</strong>,
  em: ({ children }) => <em className="prose-em">{children}</em>,

  ul: ({ children }) => <ul className="prose-ul">{children}</ul>,
  ol: ({ children }) => <ol className="prose-ol">{children}</ol>,
  li: ({ children }) => <li className="prose-li">{children}</li>,

  blockquote: ({ children }) => <blockquote className="prose-blockquote">{children}</blockquote>,

  hr: () => <hr className="prose-hr" />,

  // inline-код vs блок: блок приходит с className "language-..." и оборачивается в <pre>
  code: ({ className, children, ...props }) => {
    const isBlock = /language-/.test(className ?? '')
    if (isBlock) {
      return (
        <code className={className} {...props}>
          {children}
        </code>
      )
    }
    return (
      <code className="prose-code" {...props}>
        {children}
      </code>
    )
  },

  pre: ({ children }) => <pre className="prose-pre">{children}</pre>,

  // таблицы (remark-gfm)
  table: ({ children }) => (
    <div className="prose-table-wrapper">
      <table className="prose-table">{children}</table>
    </div>
  ),
  thead: ({ children }) => <thead className="prose-thead">{children}</thead>,
  tr: ({ children }) => <tr className="prose-tr">{children}</tr>,
  th: ({ children }) => <th className="prose-th">{children}</th>,
  td: ({ children }) => <td className="prose-td">{children}</td>,
}
