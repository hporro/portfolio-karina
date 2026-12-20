import assert from 'node:assert/strict';
import { test } from 'node:test';
import { blocksToMd, richTextToMd } from './notion-to-md.mjs';

const rt = (plain_text, annotations = {}, href = null) => ({ type: 'text', plain_text, annotations, href });
const block = (type, data = {}, extra = {}) => ({ id: Math.random().toString(36).slice(2), type, has_children: false, [type]: data, ...extra });
const noop = { getChildren: async () => [], saveImage: async (_url, key) => `../assets/${key}.jpg` };

test('rich text annotations and links', () => {
  assert.equal(
    richTextToMd([rt('Hello '), rt('bold', { bold: true }), rt(' and '), rt('link', {}, 'https://x.org')]),
    'Hello **bold** and [link](https://x.org)',
  );
  assert.equal(richTextToMd([rt(' spaced ', { italic: true })]), ' *spaced* ');
  assert.equal(richTextToMd([rt('a*b_c <d>')]), 'a\\*b\\_c &lt;d>');
});

test('headings shift down one level and lists group', async () => {
  const md = await blocksToMd(
    [
      block('heading_1', { rich_text: [rt('Title')] }),
      block('paragraph', { rich_text: [rt('Intro')] }),
      block('bulleted_list_item', { rich_text: [rt('one')] }),
      block('bulleted_list_item', { rich_text: [rt('two')] }),
      block('numbered_list_item', { rich_text: [rt('first')] }),
      block('numbered_list_item', { rich_text: [rt('second')] }),
      block('unsupported_thing'),
      block('quote', { rich_text: [rt('Said')] }),
    ],
    noop,
  );
  assert.equal(md, '## Title\n\nIntro\n\n- one\n- two\n1. first\n2. second\n\n> Said');
});

test('images are saved and captioned', async () => {
  const b = block('image', { type: 'file', file: { url: 'https://s3/x.png?sig' }, caption: [rt('A view')] });
  const md = await blocksToMd([b], noop);
  assert.equal(md, `![A view](../assets/${b.id}.jpg)`);
});

test('nested list children are indented', async () => {
  const parent = block('bulleted_list_item', { rich_text: [rt('parent')] }, { has_children: true });
  const child = block('bulleted_list_item', { rich_text: [rt('child')] });
  const md = await blocksToMd([parent], { ...noop, getChildren: async () => [child] });
  assert.equal(md, '- parent\n  - child');
});
