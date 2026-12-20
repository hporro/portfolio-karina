// Converts Notion rich text and blocks to Markdown.
// Kept free of network code so it can be unit-tested with plain objects.

const MD_SPECIAL = /([\\`*_[\]])/g;

export function escapeMd(text) {
  return text.replace(MD_SPECIAL, '\\$1').replace(/</g, '&lt;');
}

/** Rich text array -> inline Markdown. */
export function richTextToMd(richText = []) {
  return richText
    .map((rt) => {
      if (rt.type === 'equation') return `$${rt.equation.expression}$`;
      let text = rt.plain_text ?? '';
      if (!text) return '';
      const a = rt.annotations ?? {};
      if (a.code) {
        text = '`' + text.replace(/`/g, '\\`') + '`';
      } else {
        text = escapeMd(text);
        // Keep surrounding whitespace outside the markers so Markdown parses them.
        const [, lead, core, trail] = text.match(/^(\s*)([\s\S]*?)(\s*)$/);
        let t = core;
        if (t) {
          if (a.bold) t = `**${t}**`;
          if (a.italic) t = `*${t}*`;
          if (a.strikethrough) t = `~~${t}~~`;
        }
        text = lead + t + trail;
      }
      const href = rt.href ?? rt.text?.link?.url;
      if (href) text = `[${text}](${href})`;
      return text;
    })
    .join('');
}

/** Rich text array -> plain string (for properties). */
export function plainText(richText = []) {
  return richText.map((rt) => rt.plain_text ?? '').join('');
}

/**
 * Notion blocks -> Markdown.
 * `getChildren(block)` returns the block's child blocks (already fetched).
 * `saveImage(url, key)` downloads an image and returns a path relative to the Markdown file.
 */
export async function blocksToMd(blocks, { getChildren, saveImage }, depth = 0) {
  const indent = '  '.repeat(depth);
  const out = [];
  let numbered = 0;

  for (const [i, block] of blocks.entries()) {
    const type = block.type;
    const data = block[type] ?? {};
    numbered = type === 'numbered_list_item' ? numbered + 1 : 0;
    const text = richTextToMd(data.rich_text);
    const children = block.has_children ? await getChildren(block) : [];
    const childMd = children.length
      ? await blocksToMd(children, { getChildren, saveImage }, depth + 1)
      : '';

    switch (type) {
      case 'paragraph':
        out[i] = (indent + text + (childMd ? '\n\n' + childMd : ''));
        break;
      case 'heading_1':
      case 'heading_2':
      case 'heading_3': {
        // Page title is the h1, so Notion H1 -> h2 and so on.
        const level = Number(type.at(-1)) + 1;
        out[i] = ('#'.repeat(level) + ' ' + text + (childMd ? '\n\n' + childMd : ''));
        break;
      }
      case 'bulleted_list_item':
        out[i] = (indent + '- ' + text + (childMd ? '\n' + childMd : ''));
        break;
      case 'numbered_list_item':
        out[i] = (indent + `${numbered}. ` + text + (childMd ? '\n' + childMd : ''));
        break;
      case 'to_do':
        out[i] = (indent + `- [${data.checked ? 'x' : ' '}] ` + text + (childMd ? '\n' + childMd : ''));
        break;
      case 'quote':
      case 'callout': {
        const body = [text, childMd].filter(Boolean).join('\n\n');
        out[i] = (body.split('\n').map((l) => indent + '> ' + l).join('\n'));
        break;
      }
      case 'toggle':
        out[i] = (indent + '**' + text + '**' + (childMd ? '\n\n' + childMd : ''));
        break;
      case 'divider':
        out[i] = (indent + '---');
        break;
      case 'code': {
        const lang = data.language && data.language !== 'plain text' ? data.language : '';
        const code = (data.rich_text ?? []).map((rt) => rt.plain_text).join('');
        out[i] = ('```' + lang + '\n' + code + '\n```');
        break;
      }
      case 'equation':
        out[i] = ('$$\n' + data.expression + '\n$$');
        break;
      case 'image': {
        const url = data.type === 'file' ? data.file.url : data.external?.url;
        if (!url) break;
        const src = await saveImage(url, block.id);
        const caption = plainText(data.caption);
        out[i] = (indent + `![${escapeMd(caption)}](${src})`);
        break;
      }
      case 'video':
      case 'embed':
      case 'bookmark':
      case 'link_preview':
      case 'pdf':
      case 'file': {
        const url = data.url ?? (data.type === 'file' ? null : data.external?.url);
        if (url) out[i] = (indent + `[${plainText(data.caption) || url}](${url})`);
        break;
      }
      case 'table': {
        const rows = children.filter((c) => c.type === 'table_row');
        if (!rows.length) break;
        const cells = rows.map((r) => r.table_row.cells.map((c) => richTextToMd(c).replace(/\|/g, '\\|')));
        const width = Math.max(...cells.map((r) => r.length));
        const line = (r) => '| ' + Array.from({ length: width }, (_, i) => r[i] ?? '').join(' | ') + ' |';
        out[i] = ([line(cells[0]), '|' + ' --- |'.repeat(width), ...cells.slice(1).map(line)].join('\n'));
        break;
      }
      case 'column_list':
      case 'column':
      case 'synced_block':
        if (childMd) out[i] = (childMd);
        break;
      default:
        // Unsupported blocks (e.g. child databases) are skipped on purpose.
        break;
    }
  }

  // List items join with single newlines; everything else with blank lines.
  let md = '';
  blocks.forEach((b, i) => {
    if (out[i] === undefined) return;
    const isList = /list_item|to_do/.test(b.type);
    const prevIsList = i > 0 && /list_item|to_do/.test(blocks[i - 1].type);
    md += md ? (isList && prevIsList ? '\n' : '\n\n') : '';
    md += out[i];
  });
  return md;
}
