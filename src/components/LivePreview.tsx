import { useEffect, useMemo, useRef, useState } from 'react';
import * as Y from 'yjs';
import { Monitor, Play, RefreshCcw, Smartphone, Square, Tablet, Trash2 } from 'lucide-react';
import { getProjectFiles, type ProjectSnapshotFile } from '@/lib/project';

interface LivePreviewProps {
  doc: Y.Doc | null;
  language: string;
  selectedFileId: string | null;
}

type ConsoleEntry = {
  id: string;
  level: 'log' | 'warn' | 'error';
  message: string;
};

type Device = 'desktop' | 'tablet' | 'mobile';

const DEVICE_WIDTH: Record<Device, string> = {
  desktop: '100%',
  tablet: '768px',
  mobile: '390px',
};

function createPreviewDocument(files: ProjectSnapshotFile[], selectedFileId: string | null, language: string) {
  const selected = files.find((file) => file.id === selectedFileId) ?? files[0];
  const code = selected?.content ?? '';
  const lower = language.toLowerCase();
  const safeScript = code.replace(/<\/script/gi, '<\\/script');
  const safeStyle = code.replace(/<\/style/gi, '<\\/style');
  const consoleBridge = `
    <script>
      (() => {
        const send = (level, args) => parent.postMessage({
          source: 'synod-preview',
          level,
          message: args.map((item) => {
            try {
              if (typeof item === 'string') return item;
              return JSON.stringify(item);
            } catch {
              return String(item);
            }
          }).join(' ')
        }, '*');
        ['log', 'warn', 'error'].forEach((level) => {
          const original = console[level];
          console[level] = (...args) => {
            send(level, args);
            original.apply(console, args);
          };
        });
        window.addEventListener('error', (event) => send('error', [event.message]));
        window.addEventListener('unhandledrejection', (event) => send('error', [event.reason]));
      })();
    </script>`;

  const css = files
    .filter((file) => file.language === 'css')
    .map((file) => `/* ${file.path} */\n${file.content.replace(/<\/style/gi, '<\\/style')}`)
    .join('\n\n');
  const scripts = files
    .filter((file) => file.language === 'javascript')
    .map((file) => `// ${file.path}\n${file.content.replace(/<\/script/gi, '<\\/script')}`)
    .join('\n\n');
  const htmlFile = selected?.language === 'html'
    ? selected
    : files.find((file) => file.name.toLowerCase() === 'index.html') ?? files.find((file) => file.language === 'html');

  if (htmlFile) {
    const html = htmlFile.content;
    const withCss = css
      ? html.includes('</head>')
        ? html.replace('</head>', `<style>${css}</style></head>`)
        : `<style>${css}</style>${html}`
      : html;
    const withJs = scripts
      ? withCss.includes('</body>')
        ? withCss.replace('</body>', `${consoleBridge}<script type="module">${scripts}</script></body>`)
        : `${withCss}${consoleBridge}<script type="module">${scripts}</script>`
      : withCss.includes('</body>')
        ? withCss.replace('</body>', `${consoleBridge}</body>`)
        : `${withCss}${consoleBridge}`;
    return withJs;
  }

  if (lower === 'css') {
    return `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <style>${css || safeStyle}</style>
  </head>
  <body>
    <main class="preview-root">CSS preview</main>
    ${consoleBridge}
  </body>
</html>`;
  }

  return `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <style>
      body { margin: 0; font-family: Inter, system-ui, sans-serif; background: #101010; color: #f5f5f5; }
      #app { min-height: 100vh; padding: 24px; box-sizing: border-box; }
    </style>
  </head>
  <body>
    <div id="app"></div>
    ${consoleBridge}
    <script type="module">${scripts || safeScript}</script>
  </body>
</html>`;
}

export function LivePreview({ doc, language, selectedFileId }: LivePreviewProps) {
  const [files, setFiles] = useState<ProjectSnapshotFile[]>([]);
  const [srcDoc, setSrcDoc] = useState('');
  const [running, setRunning] = useState(false);
  const [device, setDevice] = useState<Device>('desktop');
  const [consoleEntries, setConsoleEntries] = useState<ConsoleEntry[]>([]);
  const iframeKey = useRef(0);

  useEffect(() => {
    if (!doc) return;
    const sync = () => setFiles(getProjectFiles(doc));
    sync();
    doc.on('update', sync);
    return () => doc.off('update', sync);
  }, [doc]);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.data?.source !== 'synod-preview') return;
      setConsoleEntries((current) => [...current.slice(-80), {
        id: crypto.randomUUID(),
        level: event.data.level === 'error' ? 'error' : event.data.level === 'warn' ? 'warn' : 'log',
        message: String(event.data.message ?? ''),
      }]);
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  const supported = useMemo(() => {
    const selected = files.find((file) => file.id === selectedFileId);
    return Boolean(files.some((file) => ['html', 'css', 'javascript'].includes(file.language)) || selected && ['html', 'css', 'javascript'].includes(selected.language));
  }, [files, selectedFileId]);

  const run = () => {
    iframeKey.current += 1;
    setConsoleEntries([]);
    setSrcDoc(createPreviewDocument(files, selectedFileId, language));
    setRunning(true);
  };

  const stop = () => {
    iframeKey.current += 1;
    setSrcDoc('');
    setRunning(false);
  };

  useEffect(() => {
    if (running && supported) setSrcDoc(createPreviewDocument(files, selectedFileId, language));
  }, [files, language, running, selectedFileId, supported]);

  return (
    <div className="grid h-full min-h-0 bg-black lg:grid-cols-[1fr_360px]">
      <section className="flex min-h-0 flex-col border-r border-neutral-900">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-900 px-4 py-3">
          <div>
            <p className="font-mono text-xs text-neutral-300">live preview</p>
            <p className="mt-1 font-mono text-[10px] text-neutral-600">{supported ? `${language} sandbox` : `${language} cannot run in the browser preview yet`}</p>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex border border-neutral-800">
              {([
                ['desktop', Monitor],
                ['tablet', Tablet],
                ['mobile', Smartphone],
              ] as const).map(([id, Icon]) => (
                <button
                  key={id}
                  onClick={() => setDevice(id)}
                  title={`${id} preview`}
                  className={`px-2.5 py-2 ${device === id ? 'bg-white text-black' : 'text-neutral-500 hover:text-white'}`}
                >
                  <Icon className="h-3.5 w-3.5" />
                </button>
              ))}
            </div>
            <button onClick={run} disabled={!supported} className="btn-bw flex items-center gap-1.5 border border-white bg-white px-3 py-2 text-[10px] font-semibold text-black disabled:cursor-not-allowed disabled:opacity-40">
              <Play className="h-3 w-3" /> run
            </button>
            <button onClick={run} disabled={!running || !supported} title="Refresh preview" className="border border-neutral-800 px-2.5 py-2 text-neutral-400 hover:border-white hover:text-white disabled:opacity-40">
              <RefreshCcw className="h-3.5 w-3.5" />
            </button>
            <button onClick={stop} disabled={!running} title="Stop preview" className="border border-neutral-800 px-2.5 py-2 text-neutral-400 hover:border-white hover:text-white disabled:opacity-40">
              <Square className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-auto bg-neutral-950 p-4">
          <div className="mx-auto h-full min-h-[360px] overflow-hidden border border-neutral-800 bg-white shadow-2xl transition-[width] duration-200" style={{ width: DEVICE_WIDTH[device], maxWidth: '100%' }}>
            {running && supported ? (
              <iframe
                key={iframeKey.current}
                title="SYNOD live preview"
                srcDoc={srcDoc}
                sandbox="allow-scripts allow-modals"
                className="h-full min-h-[360px] w-full bg-white"
              />
            ) : (
              <div className="flex h-full min-h-[360px] items-center justify-center bg-white px-6 text-center font-mono text-xs text-neutral-500">
                {supported ? 'Press run to render the shared code.' : 'Switch to HTML, CSS, or JavaScript for browser preview.'}
              </div>
            )}
          </div>
        </div>
      </section>
      <aside className="flex min-h-0 flex-col bg-black">
        <div className="flex items-center justify-between border-b border-neutral-900 px-4 py-3">
          <div>
            <p className="font-mono text-xs text-neutral-300">console</p>
            <p className="mt-1 font-mono text-[10px] text-neutral-600">{consoleEntries.length} message{consoleEntries.length === 1 ? '' : 's'}</p>
          </div>
          <button onClick={() => setConsoleEntries([])} title="Clear console" className="text-neutral-500 hover:text-white">
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          {consoleEntries.length ? consoleEntries.map((entry) => (
            <div key={entry.id} className={`mb-2 border px-3 py-2 font-mono text-[11px] leading-relaxed ${entry.level === 'error' ? 'border-red-500/40 text-red-200' : entry.level === 'warn' ? 'border-yellow-500/40 text-yellow-100' : 'border-neutral-800 text-neutral-300'}`}>
              <span className="mr-2 text-neutral-600">{entry.level}</span>{entry.message}
            </div>
          )) : (
            <p className="font-mono text-xs leading-relaxed text-neutral-600">Console output and runtime errors appear here after the preview runs.</p>
          )}
        </div>
      </aside>
    </div>
  );
}
