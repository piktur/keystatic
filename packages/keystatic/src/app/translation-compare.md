# Translation Comparison Tool for Keystatic

A Keystatic-integrated tool for comparing and editing Chinese translations of MDX articles with real-time back-translation and diff visualization.

## Features

- **Three-Panel Layout (Desktop)**:
  - Left: Original English + Back-translated English with diff highlighting
  - Right: Editable Chinese MDX content using Keystatic's rich text editor

- **Mobile-Responsive**:
  - Tab-based interface for mobile devices
  - Switch between Original, Edit, and Diff views

- **Real-time Back-Translation**:
  - Automatic back-translation with 500ms debounce
  - Supports Google Translate, DeepL, and Claude
  - Visual diff highlighting (green=added, red=removed)

- **GitHub Integration**:
  - Direct save to repository via GitHub API
  - No git knowledge required for translators
  - Server-side token authentication

## Usage

### Basic Setup

```tsx
import { TranslationCompare } from '@keystatic/core/app/translation-compare';

const articles = [
  {
    slug: 'hello-world',
    title: 'Hello World',
    enContent: '# Hello World\n\nThis is the English version...',
    zhContent: '# 你好世界\n\n这是中文版本...',
  },
  // ... more articles
];

<TranslationCompare
  articles={articles}
  githubToken={process.env.GITHUB_TOKEN}
  repo="owner/repo"
  branch="main"
  locale="en-US"
/>
```

### Loading Articles from Astro Content Collections

```tsx
// In your Astro route
---
import { getCollection } from 'astro:content';

const enArticles = await getCollection('articles', ({ id }) => id.startsWith('en-US/'));
const zhArticles = await getCollection('articles', ({ id }) => id.startsWith('zh-CN/'));

const articlePairs = enArticles.map(en => {
  const slug = en.id.replace('en-US/', '');
  const zh = zhArticles.find(a => a.id === `zh-CN/${slug}`);

  return zh ? {
    slug,
    title: en.data.title,
    enContent: en.body,
    zhContent: zh.body,
  } : null;
}).filter(Boolean);
---

<TranslationCompare
  articles={articlePairs}
  githubToken={import.meta.env.GITHUB_TOKEN}
  repo="your-org/your-repo"
/>
```

### With ZeroTrust Protection

Since the component assumes a GitHub token is available server-side, you can protect the route with Cloudflare ZeroTrust:

1. Create route in `src/pages/internal/translation-compare.astro`
2. Add ZeroTrust rule for `/internal/*` in Cloudflare dashboard
3. Component handles GitHub authentication automatically

## API Requirements

The component expects these API endpoints:

### `/api/translate` (POST)

```typescript
// Request
{
  text: string;
  from: 'zh' | 'en';
  to: 'zh' | 'en';
  provider: 'google' | 'deepl' | 'claude';
}

// Response
{
  translatedText: string;
}
```

### Translation API Implementation

You'll need to implement the translation endpoint. Example:

```typescript
// src/pages/api/translate.ts
export const POST = async ({ request }) => {
  const { text, from, to, provider } = await request.json();

  let translatedText = '';

  switch (provider) {
    case 'google':
      // Free Google Translate API
      const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${from}&tl=${to}&dt=t&q=${encodeURIComponent(text)}`;
      const response = await fetch(url);
      const data = await response.json();
      translatedText = data[0].map(item => item[0]).join('');
      break;

    case 'deepl':
      // DeepL API (requires API key)
      // Implementation here
      break;

    case 'claude':
      // Claude API (requires API key)
      // Implementation here
      break;
  }

  return new Response(JSON.stringify({ translatedText }), {
    headers: { 'Content-Type': 'application/json' }
  });
};
```

## Architecture

### Component Structure

```
TranslationCompare
├── Desktop Layout (>= breakpoint.desktop)
│   ├── Header (Article selector + Provider selector)
│   └── SplitView
│       ├── SplitPaneSecondary (Left)
│       │   ├── Original English
│       │   └── Back-translated Diff
│       └── SplitPanePrimary (Right)
│           └── Keystatic MDX Editor
└── Mobile Layout (< breakpoint.desktop)
    ├── Header (Article + Provider selectors)
    └── Tabs
        ├── Original English
        ├── Edit Chinese
        └── Back-translation Diff
```

### Data Flow

1. User selects article from Combobox
2. Chinese content loads into Keystatic MDX editor
3. User edits Chinese content
4. After 500ms debounce, content is:
   - Serialized from editor state to MDX string
   - Sent to `/api/translate` for back-translation
   - Diffed against original English
   - Displayed with highlighting
5. User clicks "Save"
6. Content saved to GitHub via API

## MDX Editor Notes

### HTML Tag Support

The Keystatic MDX editor does **not** support arbitrary HTML tags. This is by design:

- Uses ProseMirror with a strict schema
- Only recognizes elements defined in `parseDOM` rules
- Unknown HTML elements are dropped during paste
- HTML is treated as plain text, not parsed

**Why:** MDX/Markdoc don't preserve arbitrary HTML semantics. The editor assumes "structured content" (headings, lists, links) not "arbitrary HTML."

**Workaround:** If HTML is essential, you can:
1. Convert HTML to Markdown/MDX before editing
2. Add custom component definitions for specific HTML patterns
3. Edit raw MDX source (bypassing the visual editor)

For this translation tool, the lack of HTML support is acceptable because:
- Translation content is primarily semantic (headings, paragraphs, lists)
- MDX components can handle special formatting
- Raw MDX can be edited if needed

## Diff Algorithm

The current implementation uses a simple word-based diff. For production, integrate a proper diff library:

```bash
npm install diff
```

```typescript
import { diffWords } from 'diff';

const changes = diffWords(original, backTranslated);
const diffHtml = changes.map(part => ({
  text: part.value,
  type: part.added ? 'added' : part.removed ? 'removed' : 'unchanged'
}));
```

## Environment Variables

```env
# GitHub Personal Access Token with repo scope
GITHUB_TOKEN=ghp_xxxxxxxxxxxx

# Optional: DeepL API key
DEEPL_API_KEY=xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx

# Optional: Anthropic API key for Claude
ANTHROPIC_API_KEY=sk-ant-xxxxxxxxxxxx
```

## Future Enhancements

- [ ] Add proper diff library integration
- [ ] Implement GitHub file SHA fetching for updates
- [ ] Add translation memory/glossary support
- [ ] Export/import translation pairs
- [ ] Review mode with approval workflow
- [ ] Translation metrics (completion %, quality scores)
- [ ] Support for i18n.json translations (not just MDX)
- [ ] Batch translation operations
- [ ] Translation history/version tracking

## Related Files

- Component: `/packages/keystatic/src/app/translation-compare.tsx`
- Documentation: `/packages/keystatic/src/app/translation-compare.md`
- Public Form (reference): `/packages/keystatic/src/app/public-form.tsx`
- MDX Field: `/packages/keystatic/src/form/fields/markdoc/index.tsx`

## License

Same as Keystatic project license.
