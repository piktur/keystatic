import { DOMOutputSpec, NodeSpec } from 'prosemirror-model';

/**
 * MDX constructs Keystatic cannot model as editable content — `import`/`export`
 * statements and `{…}` expressions — are kept as opaque atoms holding their raw
 * source so they can be re-emitted byte-identically. Evaluation is out of scope.
 * Residual risk: a ProseMirror op that copies a node (e.g. pasting a selection
 * containing one) duplicates the source; nothing here detects that.
 */
export const mdxEsmNodeName = 'mdx_esm';
export const mdxFlowExpressionNodeName = 'mdx_flow_expression';
export const mdxTextExpressionNodeName = 'mdx_text_expression';

const readValue = (attribute: string) => (node: HTMLElement | string) => {
  if (typeof node === 'string') return false;
  return { value: node.getAttribute(attribute) ?? '' };
};

const codeStyle = {
  contenteditable: 'false',
  spellcheck: 'false',
  style: 'white-space: pre-wrap; font-family: monospace;',
};

export function getMdxExpressionNodeSpecs(): Record<string, NodeSpec> {
  return {
    [mdxEsmNodeName]: {
      group: 'block',
      atom: true,
      selectable: true,
      draggable: false,
      defining: true,
      isolating: true,
      attrs: { value: { default: '' } },
      parseDOM: [
        {
          tag: 'pre[data-mdx-esm]',
          priority: 60,
          getAttrs: readValue('data-mdx-esm'),
        },
      ],
      toDOM(node): DOMOutputSpec {
        return [
          'pre',
          { ...codeStyle, 'data-mdx-esm': node.attrs.value },
          ['code', {}, node.attrs.value],
        ];
      },
    },
    [mdxFlowExpressionNodeName]: {
      group: 'block',
      atom: true,
      selectable: true,
      draggable: false,
      defining: true,
      isolating: true,
      attrs: { value: { default: '' } },
      parseDOM: [
        {
          tag: 'div[data-mdx-flow-expression]',
          getAttrs: readValue('data-mdx-flow-expression'),
        },
      ],
      toDOM(node): DOMOutputSpec {
        return [
          'div',
          { ...codeStyle, 'data-mdx-flow-expression': node.attrs.value },
          ['code', {}, `{${node.attrs.value}}`],
        ];
      },
    },
    [mdxTextExpressionNodeName]: {
      inline: true,
      group: 'inline',
      atom: true,
      selectable: true,
      draggable: false,
      attrs: { value: { default: '' } },
      parseDOM: [
        {
          tag: 'span[data-mdx-text-expression]',
          getAttrs: readValue('data-mdx-text-expression'),
        },
      ],
      toDOM(node): DOMOutputSpec {
        return [
          'span',
          { ...codeStyle, 'data-mdx-text-expression': node.attrs.value },
          `{${node.attrs.value}}`,
        ];
      },
    },
  };
}

/** Raw source of attribute values Keystatic can't decode, kept in source order. */
export type ExpressionAttribute = {
  name: string;
  /** Position in the original attribute list, so serialization can restore it. */
  index: number;
  value: string;
};

export function parseExpressionAttributes(
  serialized: string | undefined
): ExpressionAttribute[] {
  if (!serialized) return [];
  try {
    const parsed = JSON.parse(serialized);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}
