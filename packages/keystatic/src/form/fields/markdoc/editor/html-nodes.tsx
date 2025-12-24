/**
 * Custom HTML node and mark definitions for Keystatic MDX editor
 *
 * Adds support for specific HTML elements with attributes:
 * - <ol class="..." id="...">
 * - <li id="...">
 * - <sup> (inline)
 * - <a href="..." id="..." class="...">
 *
 * Usage: Import and merge with existing nodeSpecs/markSpecs in schema.tsx
 */

import { DOMOutputSpec, MarkSpec } from 'prosemirror-model';
import type { EditorNodeSpec } from './schema';

/**
 * Superscript mark (inline)
 * Renders: <sup>text</sup>
 *
 * Example: E = mc<sup>2</sup>
 */
export const superscriptMark: MarkSpec = {
  parseDOM: [
    { tag: 'sup' },
  ],
  toDOM(): DOMOutputSpec {
    return ['sup', 0];
  },
  excludes: 'subscript', // Prevent sup+sub at same time (if you add subscript later)
};

/**
 * Enhanced link mark with id and class attributes
 * Extends the default link mark to support:
 * - href (required)
 * - title (optional)
 * - id (optional) - for anchor links
 * - class (optional) - for styling
 *
 * Example: <a href="#note-1" id="ref-1" class="endnote-link">
 */
export const enhancedLinkMark: MarkSpec = {
  attrs: {
    href: {},
    title: { default: '' },
    id: { default: '' },
    class: { default: '' },
  },
  inclusive: false,
  parseDOM: [
    {
      tag: 'a[href]',
      getAttrs(node) {
        if (typeof node === 'string') return false;
        const href = node.getAttribute('href');
        if (!href) return false;
        return {
          href,
          title: node.getAttribute('title') ?? '',
          id: node.getAttribute('id') ?? '',
          class: node.getAttribute('class') ?? '',
        };
      },
    },
  ],
  toDOM(node): DOMOutputSpec {
    const attrs: Record<string, string> = {
      href: node.attrs.href,
    };

    if (node.attrs.title && node.attrs.title !== '') {
      attrs.title = node.attrs.title;
    }
    if (node.attrs.id && node.attrs.id !== '') {
      attrs.id = node.attrs.id;
    }
    if (node.attrs.class && node.attrs.class !== '') {
      attrs.class = node.attrs.class;
    }

    return ['a', attrs, 0];
  },
};

/**
 * Enhanced ordered list with class and id attributes
 * Extends the default ordered_list to support:
 * - start (number)
 * - class (optional) - e.g., "endnotes"
 * - id (optional)
 *
 * Example: <ol class="endnotes" id="references">
 */
export const enhancedOrderedListNode: EditorNodeSpec = {
  content: 'list_item+',
  group: 'block',
  attrs: {
    start: { default: 1 },
    class: { default: '' },
    id: { default: '' },
  },
  parseDOM: [
    {
      tag: 'ol',
      getAttrs: node => {
        if (typeof node === 'string') return false;

        let start = 1;
        if (node instanceof HTMLOListElement && node.start >= 0) {
          start = node.start;
        }

        return {
          start,
          class: node.getAttribute('class') ?? '',
          id: node.getAttribute('id') ?? '',
        };
      },
    },
  ],
  toDOM(node): DOMOutputSpec {
    const attrs: Record<string, string | number> = {};

    if (node.attrs.start !== 1) {
      attrs.start = node.attrs.start;
    }
    if (node.attrs.class && node.attrs.class !== '') {
      attrs.class = node.attrs.class;
    }
    if (node.attrs.id && node.attrs.id !== '') {
      attrs.id = node.attrs.id;
    }

    return ['ol', attrs, 0];
  },
};

/**
 * Enhanced list item with id attribute
 * Extends the default list_item to support:
 * - id (optional) - for anchor targets
 *
 * Example: <li id="endnote-1">
 */
export const enhancedListItemNode: EditorNodeSpec = {
  content: 'block+',
  attrs: {
    id: { default: '' },
  },
  parseDOM: [
    {
      tag: 'li',
      getAttrs: node => {
        if (typeof node === 'string') return false;
        return {
          id: node.getAttribute('id') ?? '',
        };
      },
    },
  ],
  toDOM(node): DOMOutputSpec {
    const attrs: Record<string, string> = {};

    if (node.attrs.id && node.attrs.id !== '') {
      attrs.id = node.attrs.id;
    }

    return ['li', attrs, 0];
  },
  defining: true,
};

/**
 * Helper: Merge custom HTML nodes/marks with default schema
 *
 * Usage in schema.tsx:
 *
 * import { mergeHTMLNodesAndMarks } from './html-nodes';
 *
 * const { enhancedNodeSpecs, enhancedMarkSpecs } = mergeHTMLNodesAndMarks(
 *   nodeSpecs,
 *   markSpecs,
 *   { enableHTML: true }
 * );
 */
export function mergeHTMLNodesAndMarks(
  baseNodeSpecs: Record<string, EditorNodeSpec>,
  baseMarkSpecs: Record<string, MarkSpec>,
  options: {
    enableHTML?: boolean;
    enableSuperscript?: boolean;
  } = {}
): {
  enhancedNodeSpecs: Record<string, EditorNodeSpec>;
  enhancedMarkSpecs: Record<string, MarkSpec>;
} {
  const { enableHTML = true, enableSuperscript = true } = options;

  let enhancedNodeSpecs = { ...baseNodeSpecs };
  let enhancedMarkSpecs = { ...baseMarkSpecs };

  if (enableHTML) {
    // Replace ordered_list and list_item with enhanced versions
    enhancedNodeSpecs = {
      ...enhancedNodeSpecs,
      ordered_list: enhancedOrderedListNode,
      list_item: enhancedListItemNode,
    };

    // Replace link mark with enhanced version
    enhancedMarkSpecs = {
      ...enhancedMarkSpecs,
      link: enhancedLinkMark,
    };
  }

  if (enableSuperscript) {
    enhancedMarkSpecs = {
      ...enhancedMarkSpecs,
      superscript: superscriptMark,
    };
  }

  return { enhancedNodeSpecs, enhancedMarkSpecs };
}

/**
 * Type guard to check if a node has HTML attributes
 */
export function hasHTMLAttributes(node: any): node is {
  attrs: { id?: string; class?: string };
} {
  return (
    node &&
    typeof node === 'object' &&
    'attrs' in node &&
    (node.attrs.id !== undefined || node.attrs.class !== undefined)
  );
}
