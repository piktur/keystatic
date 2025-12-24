/**
 * MDX Serialization Support for HTML Attributes
 *
 * Extends the default MDX serialization to preserve HTML attributes
 * (id, class) on specific elements.
 *
 * This module provides helpers to serialize ProseMirror nodes to MDX
 * while preserving HTML attributes that would otherwise be lost.
 */

import { Node as ProseMirrorNode, Mark, Fragment } from 'prosemirror-model';
import { PhrasingContent, ListItem, List } from 'mdast';
import { MdxJsxAttribute } from 'mdast-util-mdx';

/**
 * Convert ProseMirror list item with id attribute to MDX-compatible ListItem
 */
export function convertListItemWithHTML(
  node: ProseMirrorNode,
  blocks: (fragment: Fragment) => any[]
): ListItem {
  const listItemContent = blocks(node.content);

  const listItem: ListItem = {
    type: 'listItem',
    spread:
      listItemContent.length === 2 &&
      listItemContent[0].type === 'paragraph' &&
      listItemContent[1].type === 'list'
        ? false
        : undefined,
    children: listItemContent,
  };

  // Preserve id attribute if present
  if (node.attrs.id && node.attrs.id !== '') {
    // Note: mdast ListItem doesn't support id, so we'd need to use raw HTML
    // or wrap in mdxJsxFlowElement
    (listItem as any).data = {
      hName: 'li',
      hProperties: {
        id: node.attrs.id,
      },
    };
  }

  return listItem;
}

/**
 * Convert ProseMirror ordered list with class/id to MDX-compatible List
 */
export function convertOrderedListWithHTML(
  node: ProseMirrorNode,
  mapContent: <T>(node: ProseMirrorNode, fn: (node: ProseMirrorNode) => T) => T[]
): List {
  const list: List = {
    type: 'list',
    ordered: true,
    spread: false,
    start: node.attrs.start,
    children: mapContent(node, childNode =>
      convertListItemWithHTML(childNode, () => [])
    ),
  };

  // Preserve class and id attributes
  if (
    (node.attrs.class && node.attrs.class !== '') ||
    (node.attrs.id && node.attrs.id !== '')
  ) {
    (list as any).data = {
      hName: 'ol',
      hProperties: {
        ...(node.attrs.class ? { className: [node.attrs.class] } : {}),
        ...(node.attrs.id ? { id: node.attrs.id } : {}),
      },
    };
  }

  return list;
}

/**
 * Convert link mark with id/class to MDX-compatible PhrasingContent
 */
export function getLinkWithHTML(mark: Mark): Extract<
  PhrasingContent,
  { children: PhrasingContent[] }
> {
  const link: Extract<PhrasingContent, { type: 'link' }> = {
    type: 'link',
    url: mark.attrs.href,
    title: mark.attrs.title,
    children: [],
  };

  // Preserve id and class attributes
  if (
    (mark.attrs.id && mark.attrs.id !== '') ||
    (mark.attrs.class && mark.attrs.class !== '')
  ) {
    (link as any).data = {
      hName: 'a',
      hProperties: {
        href: mark.attrs.href,
        ...(mark.attrs.title ? { title: mark.attrs.title } : {}),
        ...(mark.attrs.id ? { id: mark.attrs.id } : {}),
        ...(mark.attrs.class ? { className: [mark.attrs.class] } : {}),
      },
    };
  }

  return link;
}

/**
 * Get superscript wrapper for mark
 */
export function getSuperscriptWrapper(): Extract<
  PhrasingContent,
  { children: PhrasingContent[] }
> {
  return {
    type: 'emphasis', // Using emphasis as a placeholder
    children: [],
    data: {
      hName: 'sup',
    },
  } as any;
}

/**
 * Helper to check if a node has HTML attributes that need preservation
 */
export function hasHTMLAttrs(node: ProseMirrorNode | Mark): boolean {
  return Boolean(
    (node.attrs.id && node.attrs.id !== '') ||
      (node.attrs.class && node.attrs.class !== '')
  );
}

/**
 * Generate JSX attributes from ProseMirror attributes
 * Used for custom components that need to preserve HTML attributes
 */
export function attrsToJSXAttributes(attrs: Record<string, unknown>): MdxJsxAttribute[] {
  const jsxAttrs: MdxJsxAttribute[] = [];

  for (const [key, value] of Object.entries(attrs)) {
    // Skip empty values and internal ProseMirror attributes
    if (
      value === '' ||
      value === null ||
      value === undefined ||
      key === 'props'
    ) {
      continue;
    }

    jsxAttrs.push({
      type: 'mdxJsxAttribute',
      name: key,
      value:
        value === true
          ? null
          : typeof value === 'string'
          ? value
          : {
              type: 'mdxJsxAttributeValueExpression',
              value: JSON.stringify(value),
            },
    });
  }

  return jsxAttrs;
}
