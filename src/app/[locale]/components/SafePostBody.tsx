import { createElement } from 'react';
import parse, { domToReact, Element, type DOMNode, type HTMLReactParserOptions } from 'html-react-parser';

const formattedText = new Set([
  'p', 'br', 'hr', 'strong', 'b', 'em', 'i', 's', 'del', 'u', 'mark',
  'h2', 'h3', 'h4', 'h5', 'h6', 'blockquote', 'ul', 'ol', 'li', 'pre', 'code',
]);

const options: HTMLReactParserOptions = {
  replace(node) {
    if (!(node instanceof Element)) return;
    const name = node.name;
    if (name !== 'a' && !formattedText.has(name)) {
      if (name === 'div' || name === 'span') {
        return <>{domToReact(node.children as DOMNode[], options)}</>;
      }
      return <></>;
    }
    if (name === 'hr' || name === 'br') return createElement(name);
    const children = domToReact(node.children as DOMNode[], options);
    if (name === 'a') {
      const href = node.attribs.href?.trim() ?? '';
      return /^https?:\/\//i.test(href) || /^\/(?![/\\])[^\\]*$/.test(href) || /^#[\w-]+$/.test(href)
        ? <a href={href}>{children}</a>
        : <>{children}</>;
    }
    return createElement(name, null, children);
  },
};

export function SafePostBody({ html }: { html: string }) {
  return <>{parse(html, options)}</>;
}
