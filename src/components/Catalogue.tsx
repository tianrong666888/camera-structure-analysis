import { useEffect } from 'react';
import { create } from 'zustand';
import { GROUPS, machineById } from '../machines';
import type { MachineDef } from '../machines/types';
import { selectMachine } from '../state';
import { useGuide } from './Guide';

const SEEN = 'gewu-catalogue-seen';

/** 内联线稿缩略图：单文件里没有外部 thumbs 资源，直接画一张相机示意图。 */
const SLR_THUMB = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 100" fill="none" stroke="#3a332a" stroke-width="1.3" stroke-linejoin="round">' +
  '<rect x="22" y="30" width="70" height="54" rx="2" fill="#f7f4ec"/>' +
  '<path d="M38 30l6-8h22l6 8M92 44h12q6 0 6 6v14q0 6-6 6h-12"/>' +
  '<ellipse cx="110" cy="57" rx="9" ry="14"/><ellipse cx="110" cy="57" rx="4.5" ry="7"/>' +
  '<circle cx="34" cy="40" r="2.5"/><path d="M28 78h58" opacity=".45"/>' +
  '<path d="M52 30v-4h16v4"/>' +
  '</svg>',
)}`;

const firstVisit = () => {
  try {
    return !window.location.hash && !window.localStorage.getItem(SEEN);
  } catch {
    return false;
  }
};

export const useCatalogue = create<{ open: boolean; set: (open: boolean) => void }>((set) => ({
  open: typeof window !== 'undefined' && firstVisit(),
  set: (open) => set({ open }),
}));

/** Parts in an assembly and everything it opens into; and how many levels deep it goes. */
function reach(machine: MachineDef): { parts: number; depth: number } {
  const children = Object.values(machine.children ?? {});
  const seen = new Set<string>();
  let parts = machine.parts.length;
  let depth = 1;
  for (const id of children) {
    if (seen.has(id)) continue;
    seen.add(id);
    const sub = reach(machineById(id));
    parts += sub.parts;
    depth = Math.max(depth, sub.depth + 1);
  }
  return { parts, depth };
}

/** Every machine on one sheet, grouped as in the switcher. */
export function Catalogue() {
  const { open, set } = useCatalogue();
  useEffect(() => {
    if (!open) return;
    try { window.localStorage.setItem(SEEN, '1'); } catch { /* private mode */ }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') set(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, set]);
  if (!open) return null;
  return (
    <div className="catalogue" role="dialog" aria-label="目录" onClick={() => set(false)}>
      <div className="catalogue-sheet" onClick={(e) => e.stopPropagation()}>
        <header className="catalogue-head">
          <div>
            <p className="catalogue-kicker">CATALOGUE · 目录</p>
            <h2>相机结构解析 · 结构图谱</h2>
          </div>
          <button type="button" className="catalogue-close" onClick={() => set(false)} aria-label="关闭">×</button>
        </header>
        {GROUPS.map((group) => (
          <section key={group.name} className="catalogue-group">
            <h3>{group.name}</h3>
            <div className="catalogue-grid">
              {group.machines.map((m) => {
                const { parts, depth } = reach(m);
                return (
                  <button key={m.id} type="button" className="catalogue-card" onClick={() => { selectMachine(m.id); set(false); }}>
                    <img className="card-thumb" src={SLR_THUMB} alt="" />
                    <span className="card-no">{m.drawingNo}</span>
                    <span className="card-name">{m.name}</span>
                    <span className="card-en">{m.en}</span>
                    <span className="card-summary">{m.summary.replace(/^\d+\s*(?:个|种)[^·，,]*[·，,]\s*/, '')}</span>
                    <span className="card-meta">
                      {parts} 种零件{depth > 1 ? ` · ${depth} 级拆解` : ''}{m.Driver ? ' · 会动' : ''}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        ))}
        <p className="catalogue-foot">
          点卡片进入 · Esc 关闭 · 之后可以随时从右上角“目录”回到这里 ·{' '}
          <button type="button" className="catalogue-guide" onClick={() => { set(false); useGuide.getState().set(true); }}>第一次用？看使用说明</button>
        </p>
      </div>
    </div>
  );
}
