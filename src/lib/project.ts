import * as Y from 'yjs';

export type ProjectNodeType = 'file' | 'folder';

export interface ProjectNode {
  id: string;
  name: string;
  type: ProjectNodeType;
  parentId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectFile extends ProjectNode {
  type: 'file';
  textKey: string;
}

export interface ProjectFolder extends ProjectNode {
  type: 'folder';
}

export type ProjectItem = ProjectFile | ProjectFolder;

export interface ProjectSnapshotFile {
  id: string;
  name: string;
  path: string;
  language: string;
  content: string;
}

const ROOT_FILE_ID = 'file-main-js';

const EXTENSION_LANGUAGES: Record<string, string> = {
  html: 'html',
  htm: 'html',
  css: 'css',
  js: 'javascript',
  jsx: 'javascript',
  mjs: 'javascript',
  cjs: 'javascript',
  ts: 'typescript',
  tsx: 'typescript',
  json: 'json',
  md: 'markdown',
  markdown: 'markdown',
  py: 'python',
  rs: 'rust',
  go: 'go',
  java: 'java',
};

export function projectItems(doc: Y.Doc) {
  return doc.getMap<ProjectItem>('projectItems');
}

export function textForFile(doc: Y.Doc, file: ProjectFile) {
  return doc.getText(file.textKey);
}

export function ensureProject(doc: Y.Doc) {
  const items = projectItems(doc);
  if (items.size > 0) return;

  const legacy = doc.getText('code').toString();
  const now = new Date().toISOString();
  const initial: ProjectFile = {
    id: ROOT_FILE_ID,
    name: 'main.js',
    type: 'file',
    parentId: null,
    textKey: `file:${ROOT_FILE_ID}`,
    createdAt: now,
    updatedAt: now,
  };

  doc.transact(() => {
    items.set(initial.id, initial);
    const text = textForFile(doc, initial);
    if (text.length === 0) text.insert(0, legacy || '// Start coding together\n');
  });
}

export function getProjectItems(doc: Y.Doc) {
  ensureProject(doc);
  return Array.from(projectItems(doc).values()).sort((a, b) => {
    if (a.parentId !== b.parentId) return String(a.parentId ?? '').localeCompare(String(b.parentId ?? ''));
    if (a.type !== b.type) return a.type === 'folder' ? -1 : 1;
    return a.name.localeCompare(b.name);
  });
}

export function getProjectFiles(doc: Y.Doc): ProjectSnapshotFile[] {
  const items = getProjectItems(doc);
  const files = items.filter((item): item is ProjectFile => item.type === 'file');
  return files.map((file) => ({
    id: file.id,
    name: file.name,
    path: getNodePath(file, items),
    language: detectLanguage(file.name, textForFile(doc, file).toString()),
    content: textForFile(doc, file).toString(),
  }));
}

export function createProjectNode(doc: Y.Doc, name: string, type: ProjectNodeType, parentId: string | null) {
  ensureProject(doc);
  const cleanName = sanitizeName(name, type);
  const id = `${type}-${crypto.randomUUID()}`;
  const now = new Date().toISOString();
  const node: ProjectItem = type === 'file'
    ? { id, name: cleanName, type, parentId, textKey: `file:${id}`, createdAt: now, updatedAt: now }
    : { id, name: cleanName, type, parentId, createdAt: now, updatedAt: now };

  doc.transact(() => {
    projectItems(doc).set(id, node);
    if (node.type === 'file') {
      const text = textForFile(doc, node);
      const starter = starterForFile(cleanName);
      if (starter) text.insert(0, starter);
    }
  });

  return node;
}

export function moveProjectNode(doc: Y.Doc, nodeId: string, parentId: string | null) {
  const items = projectItems(doc);
  const item = items.get(nodeId);
  if (!item || item.id === parentId) return;
  let parent = parentId ? items.get(parentId) : undefined;
  while (parent) {
    if (parent.id === nodeId) return;
    parent = parent.parentId ? items.get(parent.parentId) : undefined;
  }
  items.set(nodeId, { ...item, parentId, updatedAt: new Date().toISOString() } as ProjectItem);
}

export function deleteProjectNode(doc: Y.Doc, nodeId: string) {
  const items = projectItems(doc);
  const item = items.get(nodeId);
  if (!item) return;

  const descendants = new Set([nodeId]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const node of items.values()) {
      if (node.parentId && descendants.has(node.parentId) && !descendants.has(node.id)) {
        descendants.add(node.id);
        changed = true;
      }
    }
  }

  doc.transact(() => {
    descendants.forEach((id) => items.delete(id));
  });
}

export function renameProjectNode(doc: Y.Doc, nodeId: string, nextName: string) {
  const items = projectItems(doc);
  const item = items.get(nodeId);
  if (!item) return;
  items.set(nodeId, { ...item, name: sanitizeName(nextName, item.type), updatedAt: new Date().toISOString() } as ProjectItem);
}

export function detectLanguage(name: string, content = '') {
  const extension = name.split('.').pop()?.toLowerCase() ?? '';
  if (EXTENSION_LANGUAGES[extension]) return EXTENSION_LANGUAGES[extension];
  const trimmed = content.trim();
  if (/^<!doctype html/i.test(trimmed) || /<html[\s>]/i.test(trimmed)) return 'html';
  if (/^\s*[{[]/.test(trimmed) && /[}\]]\s*$/.test(trimmed)) return 'json';
  if (/\b(function|const|let|document|console)\b/.test(trimmed)) return 'javascript';
  if (/\b(def|import|print)\b/.test(trimmed)) return 'python';
  if (/\bpackage\s+main\b/.test(trimmed)) return 'go';
  if (/\bfn\s+main\b/.test(trimmed)) return 'rust';
  if (/\bclass\s+\w+/.test(trimmed)) return 'java';
  if (/[.#][\w-]+\s*\{/.test(trimmed)) return 'css';
  return 'plaintext';
}

export function getNodePath(item: ProjectItem, items: ProjectItem[]) {
  const parts = [item.name];
  let parent = item.parentId ? items.find((candidate) => candidate.id === item.parentId) : undefined;
  while (parent) {
    parts.unshift(parent.name);
    parent = parent.parentId ? items.find((candidate) => candidate.id === parent!.parentId) : undefined;
  }
  return parts.join('/');
}

function sanitizeName(name: string, type: ProjectNodeType) {
  const fallback = type === 'file' ? 'untitled.js' : 'folder';
  return (name || fallback).trim().replace(/[\\:*?"<>|]/g, '-').replace(/^\/+|\/+$/g, '') || fallback;
}

function starterForFile(name: string) {
  const language = detectLanguage(name);
  if (language === 'html') return '<!doctype html>\n<html>\n  <head>\n    <title>SYNOD Preview</title>\n    <link rel="stylesheet" href="./style.css">\n  </head>\n  <body>\n    <div id="app">Hello SYNOD</div>\n    <script type="module" src="./main.js"></script>\n  </body>\n</html>\n';
  if (language === 'css') return 'body {\n  margin: 0;\n  font-family: system-ui, sans-serif;\n}\n';
  if (language === 'javascript') return "console.log('Hello from SYNOD');\n";
  if (language === 'typescript') return "const message: string = 'Hello from SYNOD';\nconsole.log(message);\n";
  return '';
}
