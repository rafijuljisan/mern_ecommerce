import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { MoreHorizontal } from 'lucide-react';
import { cn } from '@/lib/utils';

const MENU_HEIGHT_GUESS = 280;

/**
 * "⋯" button with a dropdown of row actions. Rendered in a portal so a table's
 * overflow container never clips it.
 *   items: [{ label, icon, onClick, danger?, hidden?, disabled?, separatorBefore? }]
 */
export default function RowMenu({ label, items }) {
  const buttonRef = useRef(null);
  const menuRef = useRef(null);
  const [position, setPosition] = useState(null);

  const visible = items.filter((item) => !item.hidden);

  useEffect(() => {
    if (!position) return undefined;

    const close = () => setPosition(null);
    const onPointer = (event) => {
      if (menuRef.current?.contains(event.target) || buttonRef.current?.contains(event.target)) return;
      close();
    };
    const onKey = (event) => {
      if (event.key !== 'Escape') return;
      close();
      buttonRef.current?.focus();
    };

    document.addEventListener('mousedown', onPointer);
    document.addEventListener('keydown', onKey);
    window.addEventListener('resize', close);
    window.addEventListener('scroll', close, true);
    menuRef.current?.querySelector('button:not(:disabled)')?.focus();

    return () => {
      document.removeEventListener('mousedown', onPointer);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', close);
      window.removeEventListener('scroll', close, true);
    };
  }, [position]);

  if (visible.length === 0) return null;

  const toggle = () => {
    if (position) {
      setPosition(null);
      return;
    }
    const rect = buttonRef.current.getBoundingClientRect();
    const openUp = rect.bottom + MENU_HEIGHT_GUESS > window.innerHeight && rect.top > MENU_HEIGHT_GUESS;

    setPosition({
      right: Math.max(8, window.innerWidth - rect.right),
      ...(openUp ? { bottom: window.innerHeight - rect.top + 4 } : { top: rect.bottom + 4 }),
    });
  };

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        onClick={toggle}
        aria-haspopup="menu"
        aria-expanded={Boolean(position)}
        aria-label={label}
        className="rounded p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
      >
        <MoreHorizontal className="size-4" aria-hidden="true" />
      </button>

      {position &&
        createPortal(
          <div
            ref={menuRef}
            role="menu"
            style={{ position: 'fixed', ...position }}
            className="z-50 min-w-48 overflow-hidden rounded-md border border-slate-200 bg-white py-1 shadow-lg"
          >
            {visible.map((item, index) => {
              const Icon = item.icon;
              return (
                <div key={item.label}>
                  {item.separatorBefore && index > 0 && <div className="my-1 border-t border-slate-100" />}
                  <button
                    type="button"
                    role="menuitem"
                    disabled={item.disabled}
                    onClick={() => {
                      setPosition(null);
                      item.onClick();
                    }}
                    className={cn(
                      'flex w-full items-center gap-2 px-3 py-1.5 text-left text-sm transition',
                      'focus:outline-none disabled:cursor-not-allowed disabled:opacity-50',
                      item.danger ? 'text-red-600 hover:bg-red-50 focus:bg-red-50' : 'text-slate-700 hover:bg-slate-50 focus:bg-slate-50'
                    )}
                  >
                    {Icon && <Icon className="size-4 shrink-0" aria-hidden="true" />}
                    {item.label}
                  </button>
                </div>
              );
            })}
          </div>,
          document.body
        )}
    </>
  );
}