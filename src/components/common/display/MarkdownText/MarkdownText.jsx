// tuf-search: #MarkdownText #markdownText #display
import ReactMarkdown from 'react-markdown';
import remarkBreaks from 'remark-breaks';
import remarkCjkFriendly from 'remark-cjk-friendly';
import remarkGfm from 'remark-gfm';
import { ExternalLink } from '@/components/common/LinkConfirm';

const REMARK_PLUGINS = [remarkGfm, remarkCjkFriendly, remarkBreaks];

function MarkdownLink({ href, children, node: _node, ...rest }) {
  if (!href) return children;
  if (/^https?:\/\//i.test(href)) {
    return (
      <ExternalLink href={href} {...rest}>
        {children}
      </ExternalLink>
    );
  }
  return (
    <a href={href} {...rest}>
      {children}
    </a>
  );
}

const MARKDOWN_COMPONENTS = {
  a: MarkdownLink,
};

const MarkdownText = ({ children, className }) => {
  if (!children) return null;
  return (
    <div className={className}>
      <ReactMarkdown remarkPlugins={REMARK_PLUGINS} components={MARKDOWN_COMPONENTS}>
        {children}
      </ReactMarkdown>
    </div>
  );
};

export default MarkdownText;
