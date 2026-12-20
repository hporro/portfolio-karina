// Notion data source IDs for the "Karina's website" page.
// These are not secret on their own: reading them needs NOTION_TOKEN,
// which lives only in GitHub Actions secrets and a local, git-ignored .env.
export const dataSources = {
  pages: '43c08cab-2759-8152-b111-000b75940466',
  settings: '43c08cab-2759-81a9-95f8-000b87968c12',
  blog: '43c08cab-2759-8156-b10f-000b794b213e',
  photos: '43c08cab-2759-8155-a78c-000b2bb30716',
  items: '43c08cab-2759-8190-862c-000b9eca2f65',
};

// Where the sync script writes content. Git-ignored; rebuilt on every build.
export const outDir = 'src/content/notion';

// Downloadable files from Site settings (avatar, CV PDF). Served as-is from public/.
export const publicFilesDir = 'public/notion-files';
