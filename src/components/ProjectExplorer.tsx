import { FileCode2, Folder, FolderPlus, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import * as Y from 'yjs';
import {
  createProjectNode,
  deleteProjectNode,
  detectLanguage,
  moveProjectNode,
  getNodePath,
  type ProjectFile,
  type ProjectItem,
  renameProjectNode,
  textForFile,
} from '@/lib/project';

interface ProjectExplorerProps {
  doc: Y.Doc | null;
  items: ProjectItem[];
  selectedFileId: string | null;
  onSelectFile: (fileId: string) => void;
  targetFolderId: string | null;
  onTargetFolderChange: (folderId: string | null) => void;
}

export function ProjectExplorer({ doc, items, selectedFileId, onSelectFile, targetFolderId, onTargetFolderChange }: ProjectExplorerProps) {
  const [draftType, setDraftType] = useState<'file' | 'folder' | null>(null);
  const [draftName, setDraftName] = useState('');
  const selected = items.find((item) => item.id === selectedFileId);
  const targetParentId = targetFolderId ?? selected?.parentId ?? null;

  const createNode = (type: 'file' | 'folder', name: string) => {
    if (!doc) return;
    if (!name.trim()) return;
    const node = createProjectNode(doc, name, type, targetParentId);
    if (node.type === 'file') onSelectFile(node.id);
    setDraftType(null);
    setDraftName('');
  };

  const renameNode = (item: ProjectItem) => {
    if (!doc) return;
    const value = window.prompt('New name', item.name);
    if (!value || value === item.name) return;
    renameProjectNode(doc, item.id, value);
  };

  const removeNode = (item: ProjectItem) => {
    if (!doc || items.filter((node) => node.type === 'file').length <= 1 && item.type === 'file') return;
    const ok = window.confirm(`Delete ${getNodePath(item, items)}?`);
    if (!ok) return;
    deleteProjectNode(doc, item.id);
    if (item.id === selectedFileId) {
      const next = items.find((node) => node.type === 'file' && node.id !== item.id) as ProjectFile | undefined;
      if (next) onSelectFile(next.id);
    }
  };

  return (
    <aside className="project-explorer flex h-full w-72 shrink-0 flex-col border-r border-neutral-900 bg-black">
      <div onClick={() => onTargetFolderChange(null)} title="Click to return to project root" className="flex cursor-pointer items-center justify-between border-b border-neutral-900 px-4 py-3">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-wider text-neutral-300">project</p>
          <p className="mt-1 font-mono text-[9px] text-neutral-600">{items.filter((item) => item.type === 'file').length} files</p>
        </div>
        <div className="flex items-center gap-1">
          <button onClick={() => setDraftType('file')} title="Create file" className="border border-neutral-800 p-1.5 text-neutral-500 hover:border-white hover:text-white">
            <Plus className="h-3.5 w-3.5" />
          </button>
          <button onClick={() => setDraftType('folder')} title="Create folder" className="border border-neutral-800 p-1.5 text-neutral-500 hover:border-white hover:text-white">
            <FolderPlus className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-2" onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); const nodeId = event.dataTransfer.getData('text/synod-node'); if (nodeId && doc) moveProjectNode(doc, nodeId, null); onTargetFolderChange(null); }}>
        {draftType && (
          <div className="mb-2 border border-neutral-800 bg-neutral-950 p-2">
            <p className="mb-2 font-mono text-[9px] uppercase tracking-widest text-neutral-600">new {draftType}</p>
            <div className="flex border border-neutral-800 focus-within:border-white">
              <input
                autoFocus
                value={draftName}
                onChange={(event) => setDraftName(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') createNode(draftType, draftName);
                  if (event.key === 'Escape') {
                    setDraftType(null);
                    setDraftName('');
                  }
                }}
                placeholder={draftType === 'file' ? 'index.html' : 'src'}
                className="min-w-0 flex-1 bg-transparent px-2 py-1.5 font-mono text-[11px] text-white placeholder:text-neutral-700 focus:outline-none"
              />
              <button onClick={() => createNode(draftType, draftName || (draftType === 'file' ? 'index.html' : 'src'))} className="border-l border-neutral-800 px-2 font-mono text-[9px] text-neutral-400 hover:text-white">add</button>
            </div>
          </div>
        )}
        {renderTree(items, null, selectedFileId, onSelectFile, renameNode, removeNode, (nodeId, parentId) => doc && moveProjectNode(doc, nodeId, parentId), (folderId) => onTargetFolderChange(folderId), doc)}
      </div>
    </aside>
  );
}

function renderTree(
  items: ProjectItem[],
  parentId: string | null,
  selectedFileId: string | null,
  onSelectFile: (fileId: string) => void,
  onRename: (item: ProjectItem) => void,
  onDelete: (item: ProjectItem) => void,
  onMove: (nodeId: string, parentId: string | null) => void,
  onSelectFolder: (folderId: string) => void,
  doc: Y.Doc | null,
  depth = 0,
) {
  const children = items
    .filter((item) => item.parentId === parentId)
    .sort((a, b) => {
      if (a.type !== b.type) return a.type === 'folder' ? -1 : 1;
      return a.name.localeCompare(b.name);
    });

  return children.map((item) => {
    const isSelected = item.id === selectedFileId;
    const language = item.type === 'file' && doc ? detectLanguage(item.name, textForFile(doc, item).toString()) : '';
    return (
      <div key={item.id}>
        <div draggable onDragStart={(event) => event.dataTransfer.setData('text/synod-node', item.id)} onDragOver={(event) => item.type === 'folder' && event.preventDefault()} onDrop={(event) => { event.preventDefault(); event.stopPropagation(); const nodeId = event.dataTransfer.getData('text/synod-node'); if (nodeId && item.type === 'folder') onMove(nodeId, item.id); }} className={`group flex items-center gap-2 px-2 py-1.5 ${isSelected ? 'bg-white text-black' : 'text-neutral-400 hover:bg-neutral-950 hover:text-white'}`} style={{ paddingLeft: `${8 + depth * 14}px` }}>
          <button
            onClick={() => item.type === 'file' ? onSelectFile(item.id) : onSelectFolder(item.id)}
            className="flex min-w-0 flex-1 items-center gap-2 text-left"
            title={getNodePath(item, items)}
          >
            {item.type === 'folder' ? <Folder className="h-3.5 w-3.5 shrink-0" /> : <FileCode2 className="h-3.5 w-3.5 shrink-0" />}
            <span className="truncate font-mono text-[11px]">{item.name}</span>
            {language && <span className={`ml-auto shrink-0 font-mono text-[9px] ${isSelected ? 'text-black/50' : 'text-neutral-700'}`}>{language}</span>}
          </button>
          <button onClick={() => onRename(item)} title="Rename" className={`hidden group-hover:block ${isSelected ? 'text-black/60 hover:text-black' : 'text-neutral-600 hover:text-white'}`}>
            <Pencil className="h-3 w-3" />
          </button>
          <button onClick={() => onDelete(item)} title="Delete" className={`hidden group-hover:block ${isSelected ? 'text-black/60 hover:text-black' : 'text-neutral-600 hover:text-white'}`}>
            <Trash2 className="h-3 w-3" />
          </button>
        </div>
        {item.type === 'folder' && renderTree(items, item.id, selectedFileId, onSelectFile, onRename, onDelete, onMove, onSelectFolder, doc, depth + 1)}
      </div>
    );
  });
}
