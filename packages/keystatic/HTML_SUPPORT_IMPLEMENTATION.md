# Keystatic HTML Attributes Support Implementation Guide

This guide explains how to add support for specific HTML elements with attributes (`<ol>`, `<li>`, `<sup>`, `<a>`) to the Keystatic MDX editor.

## Problem Statement

Your MDX article `/apps/charliesheard.kulchu.red/src/content/articles/zh-CN/phoenix/index.mdx` contains:

```html
<ol class="endnotes d">
  <li id="endnote-1">
    Content... <a href="#endnote-ref-1"></a>
  </li>
</ol>

<sup><a href="#endnote-1" id="endnote-ref-1">i</a></sup>
```

By default, Keystatic's ProseMirror-based editor drops the `id` and `class` attributes during parsing.

## Solution Overview

We've created custom node and mark definitions that preserve these attributes:

1. **`html-nodes.tsx`** - Custom schema definitions
2. **`serialize-html.ts`** - MDX serialization helpers
3. **Schema integration** - Merge with existing schema
4. **MDX serialization** - Update serializer to preserve attributes

## Files Created

### 1. Custom HTML Node Definitions

**Location:** `/packages/keystatic/src/form/fields/markdoc/editor/html-nodes.tsx`

**What it provides:**
- `enhancedOrderedListNode` - Supports `class`, `id`, `start` attributes
- `enhancedListItemNode` - Supports `id` attribute
- `enhancedLinkMark` - Supports `href`, `title`, `id`, `class` attributes
- `superscriptMark` - Renders `<sup>` tags
- `mergeHTMLNodesAndMarks()` - Helper to merge with base schema

### 2. MDX Serialization Helpers

**Location:** `/packages/keystatic/src/form/fields/markdoc/editor/mdx/serialize-html.ts`

**What it provides:**
- `convertListItemWithHTML()` - Serialize list items with `id`
- `convertOrderedListWithHTML()` - Serialize ordered lists with `class`/`id`
- `getLinkWithHTML()` - Serialize links with `id`/`class`
- `getSuperscriptWrapper()` - Serialize `<sup>` tags
- `hasHTMLAttrs()` - Check if node has HTML attributes

## Implementation Steps

### Step 1: Update Schema Definition

**File:** `/packages/keystatic/src/form/fields/markdoc/editor/schema.tsx`

**Line ~543** (in `createEditorSchema` function):

```typescript
import { mergeHTMLNodesAndMarks } from './html-nodes';

export function createEditorSchema(
  config: EditorConfig,
  components: Record<string, ContentComponent>,
  isMDX: boolean
) {
  // BEFORE (original code):
  // const nodeSpecsWithCustomNodes: Record<string, EditorNodeSpec> = {
  //   doc: nodeSpecs.doc,
  //   ...

  // AFTER (with HTML support):
  const { enhancedNodeSpecs, enhancedMarkSpecs } = mergeHTMLNodesAndMarks(
    nodeSpecs,
    markSpecs,
    {
      enableHTML: true,        // Enable HTML attributes
      enableSuperscript: true, // Enable <sup> tags
    }
  );

  const nodeSpecsWithCustomNodes: Record<string, EditorNodeSpec> = {
    doc: enhancedNodeSpecs.doc,
    paragraph: enhancedNodeSpecs.paragraph,
    text: enhancedNodeSpecs.text,
    hard_break: enhancedNodeSpecs.hard_break,
    // ... rest of nodes using enhancedNodeSpecs

    // Use enhanced versions with HTML support:
    ordered_list: config.orderedList ? enhancedNodeSpecs.ordered_list : undefined,
    list_item: (config.orderedList || config.unorderedList)
      ? enhancedNodeSpecs.list_item
      : undefined,

    // ... rest of schema
  };

  const markSpecsWithCustomMarks: Record<string, MarkSpec> = {
    // Use enhanced link mark:
    link: config.link ? enhancedMarkSpecs.link : undefined,

    // Add superscript mark:
    superscript: enhancedMarkSpecs.superscript,

    // ... rest of marks using enhancedMarkSpecs
    bold: config.bold ? enhancedMarkSpecs.bold : undefined,
    italic: config.italic ? enhancedMarkSpecs.italic : undefined,
    // ...
  };

  const schema = new Schema({
    nodes: nodeSpecsWithCustomNodes as any,
    marks: markSpecsWithCustomMarks as any,
  });

  // ... rest of function
}
```

### Step 2: Update MDX Serialization

**File:** `/packages/keystatic/src/form/fields/markdoc/editor/mdx/serialize.ts`

**Import helpers at top:**

```typescript
import {
  convertListItemWithHTML,
  convertOrderedListWithHTML,
  getLinkWithHTML,
  getSuperscriptWrapper,
  hasHTMLAttrs,
} from './serialize-html';
```

**Line ~168** (replace `convertListItem` function):

```typescript
function convertListItem(listItemContent: BlockContent[], node: ProseMirrorNode): ListItem {
  // Check if node has HTML attributes
  if (hasHTMLAttrs(node)) {
    return convertListItemWithHTML(node, () => listItemContent);
  }

  // Default behavior
  return {
    type: 'listItem',
    spread:
      listItemContent.length === 2 &&
      listItemContent[0].type === 'paragraph' &&
      listItemContent[1].type === 'list'
        ? false
        : undefined,
    children: listItemContent,
  };
}
```

**Line ~247** (update ordered_list serialization):

```typescript
if (node.type === schema.nodes.ordered_list) {
  // Check if node has HTML attributes
  if (hasHTMLAttrs(node)) {
    return convertOrderedListWithHTML(node, (n, fn) => mapContent(n, fn));
  }

  // Default behavior
  return {
    type: 'list',
    ordered: true,
    spread: false,
    start: node.attrs.start,
    children: mapContent(node, node => convertListItem(blocks(node.content), node)),
  };
}
```

**Line ~147** (update `getWrapperForMark` function):

```typescript
function getWrapperForMark(
  mark: Mark,
  state: DocumentSerializationState
): Extract<PhrasingContent, { children: PhrasingContent[] }> | undefined {
  const { schema } = state;

  if (mark.type === schema.marks.code) {
    return;
  }

  // Handle superscript
  if (mark.type.name === 'superscript') {
    return getSuperscriptWrapper();
  }

  const componentConfig = schema.components[mark.type.name];
  if (componentConfig) {
    return {
      type: 'mdxJsxTextElement',
      name: mark.type.name,
      attributes: propsToAttributes(
        internalToSerialized(componentConfig.schema, mark.attrs.props, state)
      ),
      children: [],
    };
  }

  let type: 'strong' | 'emphasis' | 'delete' | undefined;
  if (mark.type === schema.marks.bold) {
    type = 'strong';
  }
  if (mark.type === schema.marks.italic) {
    type = 'emphasis';
  }
  if (mark.type === schema.marks.strikethrough) {
    type = 'delete';
  }

  if (type) {
    return { type, children: [] };
  }

  if (mark.type === schema.marks.link) {
    // Check if link has HTML attributes
    if (hasHTMLAttrs(mark)) {
      return getLinkWithHTML(mark);
    }

    // Default behavior
    return {
      type: 'link',
      url: mark.attrs.href,
      title: mark.attrs.title,
      children: [],
    };
  }
}
```

### Step 3: Add Toolbar Button for Superscript (Optional)

**File:** `/packages/keystatic/src/form/fields/markdoc/editor/Toolbar.tsx`

Add a button to toggle superscript formatting:

```typescript
import { toggleMark } from 'prosemirror-commands';

// In the toolbar component:
<ToolbarButton
  label="Superscript"
  icon={/* Add appropriate icon */}
  isActive={editorState.schema.marks.superscript
    ? isMarkActive(editorState, editorState.schema.marks.superscript)
    : false}
  onPress={() => {
    runCommand(toggleMark(editorState.schema.marks.superscript));
  }}
/>
```

## Testing

### Test Case 1: Parse Existing HTML

**Input MDX:**
```mdx
<ol class="endnotes d" id="notes">
  <li id="endnote-1">
    First note <a href="#endnote-ref-1"></a>
  </li>
</ol>
```

**Expected:** Should parse correctly and preserve all attributes.

### Test Case 2: Create New HTML

1. Create ordered list in editor
2. Select list node
3. Open node properties (need UI for this)
4. Set `class="endnotes"` and `id="notes"`
5. Save and check MDX output

### Test Case 3: Superscript

**Input:**
```mdx
E = mc<sup>2</sup>
```

**Expected:** Should render superscript in editor and preserve on save.

### Test Case 4: Links with Anchors

**Input:**
```mdx
<sup><a href="#endnote-1" id="endnote-ref-1">i</a></sup>
```

**Expected:** Should preserve both `href` and `id` attributes.

## Known Limitations

### 1. **UI for Editing Attributes**

The current implementation doesn't provide a UI for editing `id` and `class` attributes. You have two options:

**Option A: Raw Source Editing**
- Add "Edit Source" mode
- Users edit raw MDX
- Attributes preserved automatically

**Option B: Node Properties Dialog**

Create a properties dialog for selected nodes:

```typescript
// In Toolbar.tsx or custom-components.tsx
function NodePropertiesDialog({ node, updateNodeAttrs }) {
  const [id, setId] = useState(node.attrs.id || '');
  const [className, setClassName] = useState(node.attrs.class || '');

  return (
    <Dialog>
      <TextField
        label="ID"
        value={id}
        onChange={setId}
      />
      <TextField
        label="Class"
        value={className}
        onChange={setClassName}
      />
      <Button onPress={() => {
        updateNodeAttrs({ id, class: className });
      }}>
        Apply
      </Button>
    </Dialog>
  );
}
```

### 2. **Rehype Integration for Output**

The `data.hProperties` approach uses [hast](https://github.com/syntax-tree/hast) conventions. To properly render these in your output, ensure you're using `rehype-react` or similar:

```typescript
// In your Astro rendering pipeline:
import rehypeReact from 'rehype-react';
import remarkRehype from 'remark-rehype';

const result = await unified()
  .use(remarkParse)
  .use(remarkMdx)
  .use(remarkRehype)  // Converts to hast (respects data.hProperties)
  .use(rehypeReact)   // Or rehypeStringify for HTML
  .process(mdxContent);
```

### 3. **MDX Compiler Compatibility**

If using `@mdx-js/mdx` or `next-mdx-remote`, the `data.hProperties` might not work. In that case, use raw HTML:

**Alternative: Raw HTML Serialization**

Instead of `data.hProperties`, serialize directly to HTML:

```typescript
// In serialize-html.ts
export function convertOrderedListToRawHTML(node: ProseMirrorNode): any {
  const attrs = [];
  if (node.attrs.class) attrs.push(`class="${node.attrs.class}"`);
  if (node.attrs.id) attrs.push(`id="${node.attrs.id}"`);
  if (node.attrs.start !== 1) attrs.push(`start="${node.attrs.start}"`);

  return {
    type: 'html',
    value: `<ol ${attrs.join(' ')}>`,
  };
}
```

### 4. **ProseMirror Schema Strictness**

Even with these changes, ProseMirror will still drop unknown HTML elements. This solution ONLY works for:
- `<ol>` with `class`, `id`, `start`
- `<li>` with `id`
- `<a>` with `href`, `title`, `id`, `class`
- `<sup>` (inline)

Other HTML elements will still be dropped.

## Alternative: Hybrid Approach

If the schema modifications are too complex, consider a **hybrid approach**:

### Option 1: Preserve Raw HTML Blocks

**Create a custom "HTML" block component:**

```typescript
// In content-components or similar:
export const HTMLBlock = {
  label: 'Raw HTML',
  schema: {
    html: fields.text({
      label: 'HTML Content',
      multiline: true,
    }),
  },
  ContentView: ({ value }) => (
    <div dangerouslySetInnerHTML={{ __html: value.html }} />
  ),
};
```

**Usage in MDX:**

```mdx
<HTMLBlock html={`
  <ol class="endnotes d" id="notes">
    <li id="endnote-1">Content...</li>
  </ol>
`} />
```

### Option 2: Edit Source Directly

Add a "Raw MDX" editor alongside visual editor:

```typescript
// In translation-compare.tsx
const [editMode, setEditMode] = useState<'visual' | 'source'>('visual');

{editMode === 'visual' ? (
  <FormValueContentFromPreviewProps {...previewProps} />
) : (
  <MonacoEditor
    value={rawMDX}
    onChange={setRawMDX}
    language="mdx"
  />
)}
```

## Recommended Approach

For your specific use case (endnotes with `id` and `class`), I recommend:

1. **Implement schema changes** (Steps 1-2 above) - ~2-3 hours work
2. **Add "Edit Source" mode** for raw MDX editing - ~1 hour work
3. **Use visual editor for content**, source mode for HTML tweaks

This gives you:
- ✅ WYSIWYG editing for main content
- ✅ Raw source editing for HTML attributes
- ✅ No data loss on round-trip
- ✅ Minimal complexity

## Implementation Checklist

- [ ] Copy `html-nodes.tsx` to editor directory
- [ ] Copy `serialize-html.ts` to mdx directory
- [ ] Update `schema.tsx` to use enhanced nodes/marks
- [ ] Update `serialize.ts` to preserve HTML attributes
- [ ] Test parsing existing MDX with HTML attributes
- [ ] Test serialization preserves attributes
- [ ] Add "Edit Source" mode (optional)
- [ ] Add toolbar button for superscript (optional)
- [ ] Add node properties dialog (optional)
- [ ] Test end-to-end with real content

## Estimated Effort

| Task | Time | Difficulty |
|------|------|------------|
| Schema modifications | 1-2 hours | Medium |
| Serialization updates | 1-2 hours | Medium |
| Testing | 1 hour | Low |
| "Edit Source" mode | 1 hour | Low |
| Node properties UI | 3-4 hours | High |
| **Total (basic)** | **3-5 hours** | **Medium** |
| **Total (with UI)** | **6-9 hours** | **High** |

## Conclusion

Yes, it's absolutely possible to define custom nodes for specific HTML elements with attributes in Keystatic. The implementation is straightforward but requires:

1. Extending ProseMirror schema with custom parseDOM/toDOM rules
2. Updating MDX serialization to preserve attributes
3. (Optional) Adding UI for editing attributes

The minimal viable implementation (schema + serialization) takes ~3-5 hours and solves your immediate problem while keeping the door open for UI improvements later.

## Questions?

If you encounter issues:

1. **Attributes not parsing:** Check `parseDOM` rules in `html-nodes.tsx`
2. **Attributes not serializing:** Check `serialize.ts` modifications
3. **Attributes lost in output:** Check your MDX compiler pipeline (rehype)
4. **UI for editing:** Implement node properties dialog or use source mode

---

**Files Created:**
- `/packages/keystatic/src/form/fields/markdoc/editor/html-nodes.tsx`
- `/packages/keystatic/src/form/fields/markdoc/editor/mdx/serialize-html.ts`
- `/packages/keystatic/HTML_SUPPORT_IMPLEMENTATION.md` (this file)
