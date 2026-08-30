import { useEffect, useRef } from 'react';
import * as Y from 'yjs';
import type * as MonacoType from 'monaco-editor';
import { MonacoBinding } from 'y-monaco';
import { loader } from '@/monaco-setup';
import type { AwarenessState } from '@/lib/firebase-provider';
import type { FirebaseRealtimeProvider } from '@/lib/firebase-provider';
import { textForFile, type ProjectFile } from '@/lib/project';

interface CodeEditorProps {
  doc: Y.Doc | null;
  provider: FirebaseRealtimeProvider | null;
  file: ProjectFile | null;
  language: string;
  showRemoteNames: boolean;
  onCursorChange: (cursor: { lineNumber: number; column: number } | null, selection: unknown) => void;
  awarenessStates: Map<number, AwarenessState>;
  localClientId: number;
}

export function CodeEditor({
  doc,
  provider,
  file,
  language,
  showRemoteNames,
  onCursorChange,
  awarenessStates,
  localClientId,
}: CodeEditorProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const editorRef = useRef<MonacoType.editor.IStandaloneCodeEditor | null>(null);
  const bindingRef = useRef<MonacoBinding | null>(null);
  const decorations = useRef<Record<number, string[]>>({});
  const cursorWidgets = useRef<Record<number, RemoteCursorWidget>>({});
  const monacoRef = useRef<typeof MonacoType | null>(null);
  const themeDefined = useRef(false);
  const latestLanguage = useRef(language);

  useEffect(() => {
    latestLanguage.current = language;
  }, [language]);

  useEffect(() => {
    if (!containerRef.current || !doc || !file) return;
    let disposed = false;

    const setup = async () => {
      const monaco = await loader.init();
      if (disposed || !containerRef.current) return;
      monacoRef.current = monaco;

      if (!themeDefined.current) {
        monaco.editor.defineTheme('synod-bw', {
          base: 'vs-dark',
          inherit: true,
          rules: [
            { token: 'comment', foreground: '555555', fontStyle: 'italic' },
            { token: 'keyword', foreground: 'ffffff' },
            { token: 'string', foreground: 'aaaaaa' },
            { token: 'number', foreground: 'dddddd' },
            { token: 'type', foreground: 'ffffff' },
            { token: 'function', foreground: 'cccccc' },
            { token: 'variable', foreground: 'dddddd' },
            { token: 'constant', foreground: '999999' },
            { token: 'delimiter', foreground: '666666' },
            { token: 'operator', foreground: '888888' },
            { token: 'identifier', foreground: 'dddddd' },
          ],
          colors: {
            'editor.background': '#000000',
            'editor.foreground': '#dddddd',
            'editorLineNumber.foreground': '#333333',
            'editorLineNumber.activeForeground': '#ffffff',
            'editor.selectionBackground': '#ffffff22',
            'editor.inactiveSelectionBackground': '#ffffff11',
            'editor.lineHighlightBackground': '#0a0a0a',
            'editor.lineHighlightBorder': '#000000',
            'editorCursor.foreground': '#ffffff',
            'editorWhitespace.foreground': '#1a1a1a',
            'editorIndentGuide.background': '#111111',
            'editorIndentGuide.activeBackground': '#222222',
            'editorBracketMatch.background': '#ffffff15',
            'editorBracketMatch.border': '#444444',
            'editorGutter.background': '#000000',
            'editorError.foreground': '#ffffff',
            'editorWarning.foreground': '#888888',
            'editorWidget.background': '#0a0a0a',
            'editorWidget.border': '#222222',
            'editorSuggestWidget.background': '#0a0a0a',
            'editorSuggestWidget.foreground': '#dddddd',
            'editorSuggestWidget.selectedBackground': '#ffffff15',
            'editorSuggestWidget.highlightForeground': '#ffffff',
            'scrollbarSlider.background': '#22222255',
            'scrollbarSlider.hoverBackground': '#333333aa',
            'scrollbarSlider.activeBackground': '#444444',
            'minimap.background': '#000000',
          },
        });
        themeDefined.current = true;
      }

      const editor = monaco.editor.create(containerRef.current, {
        value: '',
        language: latestLanguage.current,
        theme: 'synod-bw',
        fontSize: 13,
        fontFamily: "'JetBrains Mono', 'Fira Code', Menlo, monospace",
        fontLigatures: true,
        lineHeight: 20,
        letterSpacing: 0,
        minimap: { enabled: false },
        smoothCaretAnimation: 'on',
        cursorBlinking: 'phase',
        cursorSmoothCaretAnimation: true,
        scrollBeyondLastLine: false,
        padding: { top: 16, bottom: 16 },
        renderLineHighlight: 'all',
        roundedSelection: false,
        automaticLayout: true,
        tabSize: 2,
        wordWrap: 'on',
        bracketPairColorization: { enabled: false },
        guides: { bracketPairs: false, indentation: true },
        scrollbar: {
          verticalScrollbarSize: 6,
          horizontalScrollbarSize: 6,
          useShadows: false,
        },
        renderWhitespace: 'selection',
      });
      editorRef.current = editor;

      editor.onDidChangeCursorSelection((e: MonacoType.editor.ICursorSelectionChangedEvent) => {
        const pos = e.selection.getPosition();
        onCursorChange(
          pos ? { lineNumber: pos.lineNumber, column: pos.column } : null,
          {
            startLineNumber: e.selection.startLineNumber,
            startColumn: e.selection.startColumn,
            endLineNumber: e.selection.endLineNumber,
            endColumn: e.selection.endColumn,
          },
        );
      });

      const ytext = textForFile(doc, file);
      const binding = new MonacoBinding(ytext, editor.getModel()!, new Set([editor]));
      bindingRef.current = binding;
    };

    setup();

    return () => {
      disposed = true;
      bindingRef.current?.destroy();
      bindingRef.current = null;
      Object.values(cursorWidgets.current).forEach((item) => editorRef.current?.removeContentWidget(item.widget));
      cursorWidgets.current = {};
      decorations.current = {};
      editorRef.current?.dispose();
      editorRef.current = null;
    };
  }, [doc, provider, file, onCursorChange]);

  useEffect(() => {
    if (!editorRef.current || !monacoRef.current) return;
    const model = editorRef.current.getModel();
    if (model) monacoRef.current.editor.setModelLanguage(model, language);
  }, [language]);

  useEffect(() => {
    if (!editorRef.current || !doc || !monacoRef.current) return;
    const editor = editorRef.current;
    const monaco = monacoRef.current;
    const liveClientIds = new Set<number>();

    for (const [clientId, state] of awarenessStates) {
      if (clientId === localClientId) continue;
      liveClientIds.add(clientId);
      if (!state || state.activePanel !== 'editor' || state.fileId !== file?.id) {
        const existing = decorations.current[clientId];
        if (existing) {
          editor.deltaDecorations(existing, []);
          delete decorations.current[clientId];
        }
        const widget = cursorWidgets.current[clientId];
        if (widget) {
          editor.removeContentWidget(widget.widget);
          delete cursorWidgets.current[clientId];
        }
        continue;
      }

      const selection = normalizeSelection(editor, state.selection);
      const cursor = normalizeCursor(editor, state.cursor ?? (
        selection ? { lineNumber: selection.endLineNumber, column: selection.endColumn } : null
      ));

      if (cursor) {
        const existingWidget = cursorWidgets.current[clientId];
        const widget = existingWidget ?? getCursorWidget(clientId, state, monaco, cursor);
        widget.position = {
          position: cursor,
          preference: [monaco.editor.ContentWidgetPositionPreference.EXACT],
        };
        widget.node.querySelector<HTMLElement>('.remote-cursor-widget__label')!.textContent = state.name;
        widget.node.style.setProperty('--remote-user-color', state.color);
        if (!existingWidget) {
          cursorWidgets.current[clientId] = widget;
          editor.addContentWidget(widget.widget);
        } else {
          editor.layoutContentWidget(widget.widget);
        }
      }

      if (!selection) {
        const existing = decorations.current[clientId];
        if (existing) {
          editor.deltaDecorations(existing, []);
          delete decorations.current[clientId];
        }
        continue;
      }

      const isCursorOnly =
        selection.startLineNumber === selection.endLineNumber &&
        selection.startColumn === selection.endColumn;
      const range = new monaco.Range(
        selection.startLineNumber,
        selection.startColumn,
        selection.endLineNumber,
        selection.endColumn,
      );

      const decos = editor.deltaDecorations(decorations.current[clientId] ?? [], isCursorOnly ? [] : [
        {
          range,
          options: {
            className: 'remote-selection',
            hoverMessage: { value: state.name },
            stickiness: monaco.editor.TrackedRangeStickiness.NeverGrowsWhenTypingAtEdges,
          },
        },
      ]);
      decorations.current[clientId] = decos;
    }

    Object.keys(decorations.current).forEach((rawClientId) => {
      const clientId = Number(rawClientId);
      if (liveClientIds.has(clientId)) return;
      editor.deltaDecorations(decorations.current[clientId], []);
      delete decorations.current[clientId];
    });

    Object.keys(cursorWidgets.current).forEach((rawClientId) => {
      const clientId = Number(rawClientId);
      if (liveClientIds.has(clientId)) return;
      editor.removeContentWidget(cursorWidgets.current[clientId].widget);
      delete cursorWidgets.current[clientId];
    });
  }, [awarenessStates, localClientId, doc, file?.id]);

  return <div ref={containerRef} className={`h-full w-full ${showRemoteNames ? 'show-remote-cursor-names' : ''}`} />;
}

type CursorPosition = { lineNumber: number; column: number };
type SelectionRange = {
  startLineNumber: number;
  startColumn: number;
  endLineNumber: number;
  endColumn: number;
};

type RemoteCursorWidget = {
  node: HTMLDivElement;
  position: MonacoType.editor.IContentWidgetPosition | null;
  widget: MonacoType.editor.IContentWidget;
};

function normalizeCursor(editor: MonacoType.editor.IStandaloneCodeEditor, cursor: CursorPosition | null): CursorPosition | null {
  const model = editor.getModel();
  if (!model || !cursor) return null;
  const lineNumber = Math.min(Math.max(cursor.lineNumber, 1), model.getLineCount());
  const column = Math.min(Math.max(cursor.column, 1), model.getLineMaxColumn(lineNumber));
  return { lineNumber, column };
}

function normalizeSelection(editor: MonacoType.editor.IStandaloneCodeEditor, selection: SelectionRange | null): SelectionRange | null {
  const start = normalizeCursor(editor, selection ? { lineNumber: selection.startLineNumber, column: selection.startColumn } : null);
  const end = normalizeCursor(editor, selection ? { lineNumber: selection.endLineNumber, column: selection.endColumn } : null);
  if (!start || !end) return null;
  return {
    startLineNumber: start.lineNumber,
    startColumn: start.column,
    endLineNumber: end.lineNumber,
    endColumn: end.column,
  };
}

function getCursorWidget(
  clientId: number,
  state: AwarenessState,
  monaco: typeof MonacoType,
  cursor: CursorPosition,
): RemoteCursorWidget {
  const node = document.createElement('div');
  node.className = 'remote-cursor-widget';
  node.style.setProperty('--remote-user-color', state.color);

  const caret = document.createElement('span');
  caret.className = 'remote-cursor-widget__caret';
  const label = document.createElement('span');
  label.className = 'remote-cursor-widget__label';
  label.textContent = state.name;
  node.append(caret, label);

  const item: RemoteCursorWidget = {
    node,
    position: {
      position: cursor,
      preference: [monaco.editor.ContentWidgetPositionPreference.EXACT],
    },
    widget: {
      getId: () => `synod.remoteCursor.${clientId}`,
      getDomNode: () => node,
      getPosition: () => item.position,
    },
  };

  return item;
}
