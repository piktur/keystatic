/** @jest-environment jsdom */
/** @jsxRuntime classic */
/** @jsx jsx */
import { EditorStateDescription, jsx, toEditorState } from './utils';
import { createEditorSchema, getEditorSchema } from '../schema';
import { editorOptionsToConfig } from '../../config';
import {
  gfmAutolinkLiteralFromMarkdown,
  gfmAutolinkLiteralToMarkdown,
} from 'mdast-util-gfm-autolink-literal';
import {
  gfmStrikethroughFromMarkdown,
  gfmStrikethroughToMarkdown,
} from 'mdast-util-gfm-strikethrough';
import { gfmTableFromMarkdown, gfmTableToMarkdown } from 'mdast-util-gfm-table';
import { mdxFromMarkdown, mdxToMarkdown } from 'mdast-util-mdx';
import { toMarkdown } from 'mdast-util-to-markdown';
import { proseMirrorToMDXRoot } from '../mdx/serialize';
import { fromMarkdown } from 'mdast-util-from-markdown';
import { mdxjs } from 'micromark-extension-mdxjs';
import { mdxToProseMirror } from '../mdx/parse';
import { expect, jest, test } from '@jest/globals';
import { block, inline, mark } from '../../../../../content-components';
import { fields } from '../../../../..';
import { gfmAutolinkLiteral } from 'micromark-extension-gfm-autolink-literal';
import { gfmStrikethrough } from 'micromark-extension-gfm-strikethrough';
import { gfmTable } from 'micromark-extension-gfm-table';

const schema = createEditorSchema(
  editorOptionsToConfig({}),
  {
    Something: block({
      label: 'Something',
      schema: {
        bool: fields.checkbox({ label: 'Bool' }),
      },
    }),
    Another: block({
      label: 'Another',
      schema: {
        array: fields.array(
          fields.object({
            blah: fields.text({ label: 'Blah' }),
          })
        ),
      },
    }),
    Highlight: mark({
      label: 'Highlight',
      icon: undefined!,
      className: 'highlight',
      schema: {
        variant: fields.select({
          label: 'Variant',
          options: [
            { value: 'default', label: 'Default' },
            { value: 'success', label: 'Success' },
            { value: 'warning', label: 'Warning' },
            { value: 'danger', label: 'Danger' },
          ],
          defaultValue: 'default',
        }),
      },
    }),
    InlineThing: inline({
      label: 'Inline Thing',
      schema: {
        something: fields.text({ label: 'Something' }),
      },
    }),
    Chart: block({
      label: 'Chart',
      schema: {
        id: fields.text({ label: 'Id' }),
      },
    }),
    ArtworkFigure: block({
      label: 'Artwork Figure',
      schema: {
        src: fields.text({ label: 'Src' }),
        caption: fields.text({ label: 'Caption' }),
      },
    }),
    // `image` is deliberately not a field: it arrives as a JS expression
    Figure: block({
      label: 'Figure',
      schema: {
        alt: fields.text({ label: 'Alt' }),
        caption: fields.text({ label: 'Caption' }),
        catalogId: fields.text({ label: 'Catalog id' }),
        float: fields.text({ label: 'Float' }),
      },
    }),
  },
  true
);

function toMDX(node: EditorStateDescription) {
  const other = new Map<string, Uint8Array>();
  const external = new Map<string, Map<string, Uint8Array>>();
  const mdxNode = proseMirrorToMDXRoot(node.get().doc, {
    extraFiles: other,
    otherFiles: external,
    schema: getEditorSchema(node.get().doc.type.schema),
    slug: undefined,
  });
  return toMarkdown(mdxNode, {
    extensions: [
      gfmAutolinkLiteralToMarkdown(),
      gfmStrikethroughToMarkdown(),
      gfmTableToMarkdown(),
      mdxToMarkdown(),
    ],
    rule: '-',
  });
}

function fromMDX(mdx: string) {
  const root = fromMarkdown(mdx, {
    extensions: [mdxjs(), gfmAutolinkLiteral(), gfmStrikethrough(), gfmTable()],
    mdastExtensions: [
      mdxFromMarkdown(),
      gfmAutolinkLiteralFromMarkdown(),
      gfmStrikethroughFromMarkdown(),
      gfmTableFromMarkdown(),
    ],
  });
  const files = new Map<string, Uint8Array>([
    ['something something.png', new Uint8Array([])],
  ]);
  const otherFiles = new Map<string, Map<string, Uint8Array>>();
  const doc = mdxToProseMirror(root, schema, files, otherFiles, undefined);
  return toEditorState(doc);
}

test('basic', () => {
  expect(
    toMDX(
      <doc>
        <paragraph>
          <text>Something</text>
        </paragraph>
        <heading level={1}>
          <text>Heading</text>
        </heading>
        <paragraph />
      </doc>
    )
  ).toMatchInlineSnapshot(`
    "Something

    # Heading

    "
  `);
});

test('nested list', () => {
  const mdx = toMDX(
    <doc>
      <unordered_list>
        <list_item>
          <paragraph>
            <text>Something</text>
          </paragraph>
          <unordered_list>
            <list_item>
              <paragraph>
                <text>Something</text>
              </paragraph>
            </list_item>
          </unordered_list>
        </list_item>
      </unordered_list>
      <paragraph />
    </doc>
  );
  expect(mdx).toMatchInlineSnapshot(`
    "* Something
      * Something

    "
  `);
  expect(fromMDX(mdx)).toMatchInlineSnapshot(`
    <doc>
      <unordered_list>
        <list_item>
          <paragraph>
            <text>
              <cursor />
              Something
            </text>
          </paragraph>
          <unordered_list>
            <list_item>
              <paragraph>
                <text>
                  Something
                </text>
              </paragraph>
            </list_item>
          </unordered_list>
        </list_item>
      </unordered_list>
    </doc>
  `);
});

test('inline code', () => {
  const mdx = toMDX(
    <doc>
      <paragraph>
        <text>Something</text>
      </paragraph>
      <heading level={1}>
        <text>Heading</text>
      </heading>
      <paragraph>
        <text code>a</text>
      </paragraph>
    </doc>
  );
  expect(mdx).toMatchInlineSnapshot(`
    "Something

    # Heading

    \`a\`
    "
  `);
  expect(fromMDX(mdx)).toMatchInlineSnapshot(`
    <doc>
      <paragraph>
        <text>
          <cursor />
          Something
        </text>
      </paragraph>
      <heading
        level={1}
        props={
          {
            "extraFiles": [],
            "value": {},
          }
        }
      >
        <text>
          Heading
        </text>
      </heading>
      <paragraph>
        <text
          code={true}
        >
          a
        </text>
      </paragraph>
    </doc>
  `);
});

test('empty list item', () => {
  const mdx = `- a
- `;
  expect(fromMDX(mdx)).toMatchInlineSnapshot(`
    <doc>
      <unordered_list>
        <list_item>
          <paragraph>
            <text>
              <cursor />
              a
            </text>
          </paragraph>
        </list_item>
        <list_item>
          <paragraph />
        </list_item>
      </unordered_list>
    </doc>
  `);
});

test('link in code', () => {
  const mdx = `asdasdasd [\`something\`](https://keystatic.com)`;
  const editor = fromMDX(mdx);
  expect(editor).toMatchInlineSnapshot(`
    <doc>
      <paragraph>
        <text>
          <cursor />
          asdasdasd 
        </text>
        <text
          code={true}
          link={
            {
              "href": "https://keystatic.com",
              "title": "",
            }
          }
        >
          something
        </text>
      </paragraph>
    </doc>
  `);
  expect(toMDX(editor)).toMatchInlineSnapshot(`
    "asdasdasd [\`something\`](https://keystatic.com)
    "
  `);
});

test('code and bold', () => {
  const mdx = `fgdsihjnegrkdfmsjknefrds **\`a\`** fgbdv`;
  const editor = fromMDX(mdx);
  expect(editor).toMatchInlineSnapshot(`
    <doc>
      <paragraph>
        <text>
          <cursor />
          fgdsihjnegrkdfmsjknefrds 
        </text>
        <text
          bold={true}
          code={true}
        >
          a
        </text>
        <text>
           fgbdv
        </text>
      </paragraph>
    </doc>
  `);
  expect(toMDX(editor)).toMatchInlineSnapshot(`
    "fgdsihjnegrkdfmsjknefrds **\`a\`** fgbdv
    "
  `);
});

test('link in list', () => {
  const mdx = `1. uses the Next.js [App router](https://nextjs.org/docs/app)
`;
  const editor = fromMDX(mdx);
  expect(editor).toMatchInlineSnapshot(`
    <doc>
      <ordered_list
        start={1}
      >
        <list_item>
          <paragraph>
            <text>
              <cursor />
              uses the Next.js 
            </text>
            <text
              link={
                {
                  "href": "https://nextjs.org/docs/app",
                  "title": "",
                }
              }
            >
              App router
            </text>
          </paragraph>
        </list_item>
      </ordered_list>
    </doc>
  `);
});

test('link in paragraph', () => {
  const mdx = `uses the Next.js [App router](https://nextjs.org/docs/app)`;
  const editor = fromMDX(mdx);
  expect(editor).toMatchInlineSnapshot(`
    <doc>
      <paragraph>
        <text>
          <cursor />
          uses the Next.js 
        </text>
        <text
          link={
            {
              "href": "https://nextjs.org/docs/app",
              "title": "",
            }
          }
        >
          App router
        </text>
      </paragraph>
    </doc>
  `);
});

test('code block with meta', () => {
  const mdx = `\`\`\`js blah
something
\`\`\`
`;
  const editor = fromMDX(mdx);
  expect(editor).toMatchInlineSnapshot(`
    <doc>
      <code_block
        language="js blah"
        props={
          {
            "extraFiles": [],
            "value": {},
          }
        }
      >
        <text>
          <cursor />
          something
        </text>
      </code_block>
    </doc>
  `);
  expect(toMDX(editor)).toMatchInlineSnapshot(`
    "\`\`\`js blah
    something
    \`\`\`
    "
  `);
});

test('boolean shorthand', () => {
  const mdx = `<Something bool />`;
  const editor = fromMDX(mdx);
  expect(editor).toMatchInlineSnapshot(`
    <doc>
      <node_selection>
        <Something
          expressions={[]}
          props={
            {
              "extraFiles": [],
              "value": {
                "bool": true,
              },
            }
          }
        />
      </node_selection>
    </doc>
  `);
  expect(toMDX(editor)).toMatchInlineSnapshot(`
    "<Something bool />
    "
  `);
});

test('image with space in src', () => {
  const mdx = `![something](something%20something.png)`;
  const editor = fromMDX(mdx);
  expect(editor).toMatchInlineSnapshot(`
    <doc>
      <paragraph>
        <image
          alt="something"
          filename="something something.png"
          src={Uint8Array []}
          title={null}
        />
      </paragraph>
    </doc>
  `);
  expect(toMDX(editor)).toMatchInlineSnapshot(`
    "![something](something%20something.png)
    "
  `);
});

test('array in component', () => {
  const mdx = `<Another array={[{blah:'A'},{blah:'B'}]} />`;
  const editor = fromMDX(mdx);
  expect(editor).toMatchInlineSnapshot(`
    <doc>
      <node_selection>
        <Another
          expressions={[]}
          props={
            {
              "extraFiles": [],
              "value": {
                "array": [
                  {
                    "blah": "A",
                  },
                  {
                    "blah": "B",
                  },
                ],
              },
            }
          }
        />
      </node_selection>
    </doc>
  `);
  expect(toMDX(editor)).toMatchInlineSnapshot(`
    "<Another array={[{"blah":"A"},{"blah":"B"}]} />
    "
  `);
});

test('mark', () => {
  const mdx = `<Highlight variant="success">something</Highlight>`;
  const editor = fromMDX(mdx);
  expect(editor).toMatchInlineSnapshot(`
    <doc>
      <paragraph>
        <text
          Highlight={
            {
              "expressions": [],
              "props": {
                "extraFiles": [],
                "value": {
                  "variant": "success",
                },
              },
            }
          }
        >
          <cursor />
          something
        </text>
      </paragraph>
    </doc>
  `);
  expect(toMDX(editor)).toMatchInlineSnapshot(`
    "<Highlight variant="success">something</Highlight>
    "
  `);
});

test('mark 2', () => {
  const mdx = `<Highlight variant="warning">something</Highlight>`;
  const editor = fromMDX(mdx);
  expect(editor).toMatchInlineSnapshot(`
    <doc>
      <paragraph>
        <text
          Highlight={
            {
              "expressions": [],
              "props": {
                "extraFiles": [],
                "value": {
                  "variant": "warning",
                },
              },
            }
          }
        >
          <cursor />
          something
        </text>
      </paragraph>
    </doc>
  `);
  expect(toMDX(editor)).toMatchInlineSnapshot(`
    "<Highlight variant="warning">something</Highlight>
    "
  `);
});

test('inline', () => {
  const mdx = `wertgrfdsc<InlineThing something="adkjsakjndnajksdnjk" />asdfasdf`;
  const editor = fromMDX(mdx);
  expect(editor).toMatchInlineSnapshot(`
    <doc>
      <paragraph>
        <text>
          <cursor />
          wertgrfdsc
        </text>
        <InlineThing
          expressions={[]}
          props={
            {
              "extraFiles": [],
              "value": {
                "something": "adkjsakjndnajksdnjk",
              },
            }
          }
        />
        <text>
          asdfasdf
        </text>
      </paragraph>
    </doc>
  `);
  expect(toMDX(editor)).toMatchInlineSnapshot(`
    "wertgrfdsc<InlineThing something="adkjsakjndnajksdnjk" />asdfasdf
    "
  `);
});

test('hard break with two spaces', () => {
  const mdx = `something  
something else`;
  const editor = fromMDX(mdx);
  expect(editor).toMatchInlineSnapshot(`
    <doc>
      <paragraph>
        <text>
          <cursor />
          something
        </text>
        <hard_break />
        <text>
          something else
        </text>
      </paragraph>
    </doc>
  `);
  expect(toMDX(editor)).toMatchInlineSnapshot(`
    "something\\
    something else
    "
  `);
});

test('hard break with escape', () => {
  const mdx = `something\\
something else`;
  const editor = fromMDX(mdx);
  expect(editor).toMatchInlineSnapshot(`
    <doc>
      <paragraph>
        <text>
          <cursor />
          something
        </text>
        <hard_break />
        <text>
          something else
        </text>
      </paragraph>
    </doc>
  `);
  expect(toMDX(editor)).toMatchInlineSnapshot(`
    "something\\
    something else
    "
  `);
});

test('link reference', () => {
  const mdx = `[a][b]
  
[b]: https://keystatic.com
`;
  const editor = fromMDX(mdx);
  expect(editor).toMatchInlineSnapshot(`
    <doc>
      <paragraph>
        <text
          link={
            {
              "href": "https://keystatic.com",
              "title": "",
            }
          }
        >
          <cursor />
          a
        </text>
      </paragraph>
    </doc>
  `);
  expect(toMDX(editor)).toMatchInlineSnapshot(`
    "[a](https://keystatic.com)
    "
  `);
});

test('two hard breaks', () => {
  const editor = fromMDX('something\\\n\\\nThe');
  expect(editor).toMatchInlineSnapshot(`
    <doc>
      <paragraph>
        <text>
          <cursor />
          something
        </text>
        <hard_break />
        <hard_break />
        <text>
          The
        </text>
      </paragraph>
    </doc>
  `);
  expect(toMDX(editor)).toMatchInlineSnapshot(`
    "something\\
    \\
    The
    "
  `);
});

test('table', () => {
  const editor = fromMDX(`
a

| a | b | c |
| - | - | - |
| d | e | f |
| g | h | i |

b
`);
  expect(editor).toMatchInlineSnapshot(`
    <doc>
      <paragraph>
        <text>
          <cursor />
          a
        </text>
      </paragraph>
      <table>
        <table_row>
          <table_cell
            colspan={1}
            rowspan={1}
          >
            <paragraph>
              <text>
                a
              </text>
            </paragraph>
          </table_cell>
          <table_cell
            colspan={1}
            rowspan={1}
          >
            <paragraph>
              <text>
                b
              </text>
            </paragraph>
          </table_cell>
          <table_cell
            colspan={1}
            rowspan={1}
          >
            <paragraph>
              <text>
                c
              </text>
            </paragraph>
          </table_cell>
        </table_row>
        <table_row>
          <table_cell
            colspan={1}
            rowspan={1}
          >
            <paragraph>
              <text>
                d
              </text>
            </paragraph>
          </table_cell>
          <table_cell
            colspan={1}
            rowspan={1}
          >
            <paragraph>
              <text>
                e
              </text>
            </paragraph>
          </table_cell>
          <table_cell
            colspan={1}
            rowspan={1}
          >
            <paragraph>
              <text>
                f
              </text>
            </paragraph>
          </table_cell>
        </table_row>
        <table_row>
          <table_cell
            colspan={1}
            rowspan={1}
          >
            <paragraph>
              <text>
                g
              </text>
            </paragraph>
          </table_cell>
          <table_cell
            colspan={1}
            rowspan={1}
          >
            <paragraph>
              <text>
                h
              </text>
            </paragraph>
          </table_cell>
          <table_cell
            colspan={1}
            rowspan={1}
          >
            <paragraph>
              <text>
                i
              </text>
            </paragraph>
          </table_cell>
        </table_row>
      </table>
      <paragraph>
        <text>
          b
        </text>
      </paragraph>
    </doc>
  `);
  expect(toMDX(editor)).toMatchInlineSnapshot(`
    "a

    | a | b | c |
    | - | - | - |
    | d | e | f |
    | g | h | i |

    b
    "
  `);
});

test('undefined component', () => {
  expect(() => {
    fromMDX('<ComponentThatDoesNotExist />');
  }).toThrowErrorMatchingInlineSnapshot(
    `"Missing component definition for ComponentThatDoesNotExist"`
  );
});

test('export statement is preserved verbatim', () => {
  const mdx = 'export const a = true;\n';
  expect(toMDX(fromMDX(mdx))).toBe(mdx);
});

test('optimal mark printing', () => {
  const mdx = `**a *b* c**`;
  const editor = fromMDX(mdx);
  expect(editor).toMatchInlineSnapshot(`
    <doc>
      <paragraph>
        <text
          bold={true}
        >
          <cursor />
          a 
        </text>
        <text
          bold={true}
          italic={true}
        >
          b
        </text>
        <text
          bold={true}
        >
           c
        </text>
      </paragraph>
    </doc>
  `);
  expect(toMDX(editor)).toMatchInlineSnapshot(`
    "**a *b* c**
    "
  `);
});

test('mark printing stress testing', () => {
  const mdx = `**a [ sd *a*sf a](https://b) c**`;
  const editor = fromMDX(mdx);
  expect(editor).toMatchInlineSnapshot(`
    <doc>
      <paragraph>
        <text
          bold={true}
        >
          <cursor />
          a 
        </text>
        <text
          bold={true}
          link={
            {
              "href": "https://b",
              "title": "",
            }
          }
        >
           sd 
        </text>
        <text
          bold={true}
          italic={true}
          link={
            {
              "href": "https://b",
              "title": "",
            }
          }
        >
          a
        </text>
        <text
          bold={true}
          link={
            {
              "href": "https://b",
              "title": "",
            }
          }
        >
          sf a
        </text>
        <text
          bold={true}
        >
           c
        </text>
      </paragraph>
    </doc>
  `);
  expect(toMDX(editor)).toMatchInlineSnapshot(`
    "**a [ sd *a*sf a](https://b) c**
    "
  `);
});

test('expel whitespace', () => {
  const a = (
    <doc>
      <paragraph>
        <text>start</text>
        <text bold>
          <cursor />
          {'  '}content{' '}
        </text>
        <text>something</text>
      </paragraph>
    </doc>
  );
  expect(toMDX(a)).toMatchInlineSnapshot(`
    "start  **content** something
    "
  `);
});

test('more', () => {
  const markdoc = `\`a\` b **c** d *e* f`;
  const editor = fromMDX(markdoc);
  expect(toMDX(editor)).toMatchInlineSnapshot(`
    "\`a\` b **c** d *e* f
    "
  `);
});

for (const [mark, symbol] of [
  ['bold', '**'],
  ['italic', '*'],
  ['strikethrough', '~~'],
] as const) {
  test(`whitespace is ejected from ${mark}`, () => {
    const editor = (
      <doc>
        <paragraph>
          <text>something</text>
          <text {...{ [mark]: true }}>
            <cursor /> a{' '}
          </text>
          <text>something</text>
        </paragraph>
      </doc>
    );
    expect(toMDX(editor)).toBe(`something ${symbol}a${symbol} something\n`);
  });
}

test('inline in list item', () => {
  const markdoc = `- wertgrfdsc<InlineThing something="adkjsakjndnajksdnjk" />sfasdf`;
  const editor = fromMDX(markdoc);
  expect(editor).toMatchInlineSnapshot(`
    <doc>
      <unordered_list>
        <list_item>
          <paragraph>
            <text>
              <cursor />
              wertgrfdsc
            </text>
            <InlineThing
              expressions={[]}
              props={
                {
                  "extraFiles": [],
                  "value": {
                    "something": "adkjsakjndnajksdnjk",
                  },
                }
              }
            />
            <text>
              sfasdf
            </text>
          </paragraph>
        </list_item>
      </unordered_list>
    </doc>
  `);
  expect(toMDX(editor)).toMatchInlineSnapshot(`
    "* wertgrfdsc<InlineThing something="adkjsakjndnajksdnjk" />sfasdf
    "
  `);
});

test('preserve unordered tight list', () => {
  const markdoc = `- a
- b
- c`;
  const editor = fromMDX(markdoc);
  expect(toMDX(editor)).toMatchInlineSnapshot(`
    "* a
    * b
    * c
    "
  `);
});

test('preserve ordered tight list', () => {
  const markdoc = `1. a
1. b
1. c`;
  const editor = fromMDX(markdoc);
  expect(toMDX(editor)).toMatchInlineSnapshot(`
    "1. a
    2. b
    3. c
    "
  `);
});

test('loose list', () => {
  const markdoc = `
- a

  b
- c
- d`;
  const editor = fromMDX(markdoc);
  expect(toMDX(editor)).toMatchInlineSnapshot(`
    "* a

      b
    * c
    * d
    "
  `);
});

test('inline html br', () => {
  const mdx = `a<br />b`;
  const editor = fromMDX(mdx);
  expect(editor).toMatchInlineSnapshot(`
    <doc>
      <paragraph>
        <text>
          <cursor />
          a
        </text>
        <html_br />
        <text>
          b
        </text>
      </paragraph>
    </doc>
  `);
  expect(toMDX(editor)).toMatchInlineSnapshot(`
    "a<br />b
    "
  `);
});

test('inline html br alone', () => {
  expect(toMDX(fromMDX(`<br />`))).toMatchInlineSnapshot(`
    "<br />
    "
  `);
});

test('inline html small', () => {
  const mdx = `<small>text</small>`;
  const editor = fromMDX(mdx);
  expect(editor).toMatchInlineSnapshot(`
    <doc>
      <paragraph>
        <text
          html_small={
            {
              "class": "",
              "id": "",
              "style": "",
            }
          }
        >
          <cursor />
          text
        </text>
      </paragraph>
    </doc>
  `);
  expect(toMDX(editor)).toMatchInlineSnapshot(`
    "<small>text</small>
    "
  `);
});

test('inline html small with attributes', () => {
  const mdx = `a <small id="x" class="y">text</small> b`;
  const editor = fromMDX(mdx);
  expect(editor).toMatchInlineSnapshot(`
    <doc>
      <paragraph>
        <text>
          <cursor />
          a 
        </text>
        <text
          html_small={
            {
              "class": "y",
              "id": "x",
              "style": "",
            }
          }
        >
          text
        </text>
        <text>
           b
        </text>
      </paragraph>
    </doc>
  `);
  expect(toMDX(editor)).toMatchInlineSnapshot(`
    "a <small id="x" class="y">text</small> b
    "
  `);
});

test('inline html small nested in bold', () => {
  const mdx = `**bold <small>s</small>**`;
  const editor = fromMDX(mdx);
  expect(editor).toMatchInlineSnapshot(`
    <doc>
      <paragraph>
        <text
          bold={true}
        >
          <cursor />
          bold 
        </text>
        <text
          bold={true}
          html_small={
            {
              "class": "",
              "id": "",
              "style": "",
            }
          }
        >
          s
        </text>
      </paragraph>
    </doc>
  `);
  expect(toMDX(editor)).toMatchInlineSnapshot(`
    "**bold <small>s</small>**
    "
  `);
});

test('inline html tag that is not allowlisted', () => {
  expect(() => {
    fromMDX('<blink>a</blink>');
  }).toThrowErrorMatchingInlineSnapshot(
    `"Missing component definition for blink"`
  );
});

test('inline html small with style attribute', () => {
  const editor = fromMDX('a <small style="color: red" id="x">b</small>');
  expect(toMDX(editor)).toMatchInlineSnapshot(`
    "a <small id="x" style="color: red">b</small>
    "
  `);
});

test('inline html small with disallowed attribute warns and drops it', () => {
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  const editor = fromMDX('a <small data-x="1" id="x">b</small>');
  expect(toMDX(editor)).toMatchInlineSnapshot(`
    "a <small id="x">b</small>
    "
  `);
  // joined to a primitive: cross-realm arrays fail toEqual under jest's
  // experimental-vm-modules ESM runtime
  expect(warn.mock.calls.flat().join('\n')).toBe(
    'Dropping unsupported attribute data-x on inline HTML <small>'
  );
  warn.mockRestore();
});

test('inline html nested elements', () => {
  const editor = fromMDX('a <small id="x">b<br />c</small> d');
  expect(editor).toMatchInlineSnapshot(`
    <doc>
      <paragraph>
        <text>
          <cursor />
          a 
        </text>
        <text
          html_small={
            {
              "class": "",
              "id": "x",
              "style": "",
            }
          }
        >
          b
        </text>
        <html_br />
        <text
          html_small={
            {
              "class": "",
              "id": "x",
              "style": "",
            }
          }
        >
          c
        </text>
        <text>
           d
        </text>
      </paragraph>
    </doc>
  `);
  expect(toMDX(editor)).toMatchInlineSnapshot(`
    "a <small id="x">b</small><br /><small id="x">c</small> d
    "
  `);
});

test('custom jsx components resolve alongside inline html', () => {
  const mdx = `<Chart id="growth" />

<ArtworkFigure src="titian-venus.jpg" caption="Venus and the Lute Player" />

fine <small>print</small>`;
  const editor = fromMDX(mdx);
  expect(editor).toMatchInlineSnapshot(`
    <doc>
      <node_selection>
        <Chart
          expressions={[]}
          props={
            {
              "extraFiles": [],
              "value": {
                "id": "growth",
              },
            }
          }
        />
      </node_selection>
      <ArtworkFigure
        expressions={[]}
        props={
          {
            "extraFiles": [],
            "value": {
              "caption": "Venus and the Lute Player",
              "src": "titian-venus.jpg",
            },
          }
        }
      />
      <paragraph>
        <text>
          fine 
        </text>
        <text
          html_small={
            {
              "class": "",
              "id": "",
              "style": "",
            }
          }
        >
          print
        </text>
      </paragraph>
    </doc>
  `);
  expect(toMDX(editor)).toMatchInlineSnapshot(`
    "<Chart id="growth" />

    <ArtworkFigure src="titian-venus.jpg" caption="Venus and the Lute Player" />

    fine <small>print</small>
    "
  `);
});

test('esm import block alone', () => {
  const mdx = `import ArtworkFigure from '@piktur/static-site/components/ArtworkFigure/ArtworkFigure.astro'\n`;
  const editor = fromMDX(mdx);
  expect(editor).toMatchInlineSnapshot(`
    <doc>
      <node_selection>
        <mdx_esm
          value="import ArtworkFigure from '@piktur/static-site/components/ArtworkFigure/ArtworkFigure.astro'"
        />
      </node_selection>
    </doc>
  `);
  expect(toMDX(editor)).toBe(mdx);
});

test('esm imports mixed with prose', () => {
  const mdx = `import a from './a.js'\nimport b from './b.js'\n\nhello\n`;
  expect(toMDX(fromMDX(mdx))).toBe(mdx);
});

test('flow expression', () => {
  const mdx = `{/* a comment */}\n\ntext\n`;
  const editor = fromMDX(mdx);
  expect(editor).toMatchInlineSnapshot(`
    <doc>
      <node_selection>
        <mdx_flow_expression
          value="/* a comment */"
        />
      </node_selection>
      <paragraph>
        <text>
          text
        </text>
      </paragraph>
    </doc>
  `);
  expect(toMDX(editor)).toBe(mdx);
});

test('text expression', () => {
  const mdx = `a {someValue} b\n`;
  const editor = fromMDX(mdx);
  expect(editor).toMatchInlineSnapshot(`
    <doc>
      <paragraph>
        <text>
          <cursor />
          a 
        </text>
        <mdx_text_expression
          value="someValue"
        />
        <text>
           b
        </text>
      </paragraph>
    </doc>
  `);
  expect(toMDX(editor)).toBe(mdx);
});

test('expression-valued attribute on a registered component', () => {
  const mdx = `<Figure image={titan} alt="Titian" />\n`;
  const editor = fromMDX(mdx);
  expect(editor).toMatchInlineSnapshot(`
    <doc>
      <node_selection>
        <Figure
          expressions={
            [
              {
                "index": 0,
                "name": "image",
                "value": "titan",
              },
            ]
          }
          props={
            {
              "extraFiles": [],
              "value": {
                "alt": "Titian",
              },
            }
          }
        />
      </node_selection>
    </doc>
  `);
  expect(toMDX(editor)).toBe(mdx);
});

test('object expression attributes still decode into fields', () => {
  // decoded into the array field and re-printed as JSON, exactly as before
  expect(toMDX(fromMDX(`<Another array={[{ blah: "a" }]} />\n`)))
    .toMatchInlineSnapshot(`
    "<Another array={[{"blah":"a"}]} />
    "
  `);
});

// documented current behaviour, not necessarily desired: an undeclared string
// attribute is a fatal parse error, unlike an undecodable expression attribute
test('undeclared string attribute on a registered component', () => {
  expect(() => {
    fromMDX(`<Something bool data-x="1" />\n`);
  }).toThrowErrorMatchingInlineSnapshot(
    `": Key on object value "data-x" is not allowed"`
  );
});

test('week-29 shaped document round-trips byte-identically', () => {
  const mdx = `import ArtworkFigure from '@piktur/static-site/components/ArtworkFigure/ArtworkFigure.astro'
import titan from '../../images/some dir/Some File (2).jpg'

*Diana and Acteon*

<Figure image={titan} alt="Titian" caption="Titian, <em>Diana</em>, ca. 1556" catalogId="titian-diana" float="left" />

fine <small>print</small>
`;
  const editor = fromMDX(mdx);
  expect(toMDX(editor)).toBe(mdx);
});

test('editing adjacent prose leaves imports and expressions verbatim', () => {
  const mdx = `import titan from './titan.jpg'

*Diana and Acteon*

<Figure image={titan} alt="Titian" />

tail {someValue}
`;
  const editor = fromMDX(mdx);
  const state = editor.get();
  // insert into the last paragraph, well away from the atoms
  const tr = state.tr.insertText(' more', state.doc.content.size - 1);
  expect(toMDX(toEditorState(tr.doc))).toBe(
    mdx.replace('{someValue}', '{someValue} more')
  );
});

test('ordered list with start', () => {
  const mdx = `5. a
1. b
1. c`;
  const editor = fromMDX(mdx);
  expect(toMDX(editor)).toMatchInlineSnapshot(`
    "5. a
    6. b
    7. c
    "
  `);
});
