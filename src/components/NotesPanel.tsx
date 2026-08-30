import { useEffect, useState } from 'react';
import * as Y from 'yjs';
import { Check, Plus, Trash2 } from 'lucide-react';

export interface SharedNote {
  id: string;
  title: string;
  content: string;
  author: string;
  updatedAt: string;
  resolved: boolean;
}

interface NotesPanelProps {
  doc: Y.Doc | null;
  userName: string;
}

export function NotesPanel({ doc, userName }: NotesPanelProps) {
  const [notes, setNotes] = useState<SharedNote[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    if (!doc) return;
    const notesArray = doc.getArray<SharedNote>('notes');
    const sync = () => {
      const next = notesArray.toArray();
      setNotes(next);
      setSelectedId((current) => current ?? next[0]?.id ?? null);
    };
    sync();
    notesArray.observe(sync);
    return () => notesArray.unobserve(sync);
  }, [doc]);

  const selected = notes.find((note) => note.id === selectedId) ?? null;

  const updateNotes = (update: (current: SharedNote[]) => SharedNote[]) => {
    if (!doc) return;
    const notesArray = doc.getArray<SharedNote>('notes');
    const next = update(notesArray.toArray());
    doc.transact(() => {
      notesArray.delete(0, notesArray.length);
      notesArray.push(next);
    });
  };

  const addNote = () => {
    const note: SharedNote = {
      id: crypto.randomUUID(),
      title: 'Untitled note',
      content: '',
      author: userName,
      updatedAt: new Date().toISOString(),
      resolved: false,
    };
    updateNotes((current) => [...current, note]);
    setSelectedId(note.id);
  };

  const editSelected = (changes: Partial<SharedNote>) => {
    if (!selected) return;
    updateNotes((current) => current.map((note) => (
      note.id === selected.id
        ? { ...note, ...changes, updatedAt: new Date().toISOString() }
        : note
    )));
  };

  const deleteSelected = () => {
    if (!selected) return;
    const remaining = notes.filter((note) => note.id !== selected.id);
    updateNotes(() => remaining);
    setSelectedId(remaining[0]?.id ?? null);
  };

  return (
    <div className="notes-panel-mobile flex h-full min-h-0 w-full">
      <aside className="w-64 shrink-0 border-r border-neutral-900 bg-black">
        <div className="flex items-center justify-between border-b border-neutral-900 px-4 py-3">
          <span className="font-mono text-[11px] uppercase tracking-wider text-neutral-400">shared notes</span>
          <button onClick={addNote} title="Add note" className="text-neutral-400 hover:text-white">
            <Plus className="h-4 w-4" />
          </button>
        </div>
        <div className="overflow-y-auto">
          {notes.length === 0 ? (
            <p className="px-4 py-6 font-mono text-xs leading-relaxed text-neutral-600">No notes yet. Add a note for the next session.</p>
          ) : notes.map((note) => (
            <button
              key={note.id}
              onClick={() => setSelectedId(note.id)}
              className={`block w-full border-b border-neutral-900 px-4 py-3 text-left ${selectedId === note.id ? 'bg-neutral-900' : 'hover:bg-neutral-950'}`}
            >
              <span className={`block truncate font-mono text-xs ${note.resolved ? 'text-neutral-600 line-through' : 'text-neutral-300'}`}>{note.title || 'Untitled note'}</span>
              <span className="mt-1 block truncate font-mono text-[10px] text-neutral-600">{note.author}</span>
            </button>
          ))}
        </div>
      </aside>

      <section className="flex min-w-0 flex-1 flex-col">
        {selected ? (
          <>
            <div className="flex items-center justify-between border-b border-neutral-900 px-5 py-3">
              <input
                value={selected.title}
                onChange={(event) => editSelected({ title: event.target.value })}
                className="min-w-0 flex-1 bg-transparent font-mono text-sm text-white placeholder:text-neutral-700 focus:outline-none"
                placeholder="Note title"
              />
              <div className="ml-4 flex items-center gap-3">
                <button onClick={() => editSelected({ resolved: !selected.resolved })} className="flex items-center gap-1.5 font-mono text-[10px] text-neutral-500 hover:text-white">
                  <Check className="h-3 w-3" /> {selected.resolved ? 'resolved' : 'resolve'}
                </button>
                <button onClick={deleteSelected} title="Delete note" className="text-neutral-600 hover:text-white">
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            </div>
            <textarea
              value={selected.content}
              onChange={(event) => editSelected({ content: event.target.value })}
              placeholder="Leave context for the next coding session..."
              className="min-h-0 flex-1 resize-none bg-black p-5 font-mono text-sm leading-7 text-neutral-300 placeholder:text-neutral-700 focus:outline-none"
            />
            <div className="border-t border-neutral-900 px-5 py-2 font-mono text-[10px] text-neutral-700">last edited by {selected.author}</div>
          </>
        ) : (
          <div className="flex flex-1 items-center justify-center font-mono text-xs text-neutral-600">Select a note or create one.</div>
        )}
      </section>
    </div>
  );
}
