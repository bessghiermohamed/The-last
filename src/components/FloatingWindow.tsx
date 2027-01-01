import React, { useRef } from 'react';
import { Minus, GripHorizontal, X } from 'lucide-react';
import type { FloatingWindowId } from '../game/types';

interface FloatingWindowProps {
  id: FloatingWindowId;
  title: string;
  subtitle?: string;
  icon: React.ReactNode;
  accent?: 'blue' | 'gold' | 'danger';
  x: number;
  y: number;
  z: number;
  widthClass: string;
  widthPx?: number;
  maxHeightClass?: string;
  focused: boolean;
  draggable?: boolean;
  onFocus: (id: FloatingWindowId) => void;
  onMove: (id: FloatingWindowId, x: number, y: number) => void;
  onClose?: (id: FloatingWindowId) => void;
  children: React.ReactNode;
}

export function FloatingWindow({
  id,
  title,
  subtitle,
  icon,
  accent = 'blue',
  x,
  y,
  z,
  widthClass,
  widthPx,
  maxHeightClass = 'max-h-[calc(100vh-92px)]',
  focused,
  draggable = true,
  onFocus,
  onMove,
  onClose,
  children,
}: FloatingWindowProps) {
  const dragRef = useRef<{
    pointerId: number;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const bracketClass =
    accent === 'gold'
      ? 'system-brackets system-brackets-gold'
      : accent === 'danger'
      ? 'system-brackets system-brackets-danger'
      : 'system-brackets';

  const headerBorderClass =
    accent === 'gold'
      ? 'border-[#E5B85C]/25'
      : accent === 'danger'
      ? 'border-[#EF5E61]/30'
      : 'border-[#5CA8F8]/20';

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggable) return;
    if ((e.target as HTMLElement).closest('button')) return;
    onFocus(id);
    dragRef.current = {
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: x,
      origY: y,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const dx = e.clientX - drag.startClientX;
    const dy = e.clientY - drag.startClientY;
    const nextX = Math.max(8, Math.min(window.innerWidth - 220, drag.origX + dx));
    const nextY = Math.max(66, Math.min(window.innerHeight - 100, drag.origY + dy));
    onMove(id, nextX, nextY);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (drag && drag.pointerId === e.pointerId) {
      dragRef.current = null;
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    }
  };

  return (
    <section
      aria-label={title}
      data-testid={`window-${id}`}
      onMouseDown={() => onFocus(id)}
      style={
        draggable
          ? {
              position: 'fixed',
              left: `${x}px`,
              top: `${y}px`,
              zIndex: z,
              width: widthPx ? `${widthPx}px` : undefined,
            }
          : { position: 'relative' }
      }
      className={`${
        draggable ? 'fixed' : 'relative w-full'
      } ${widthClass} ${maxHeightClass} flex flex-col system-window ${
        accent === 'danger' ? 'system-window-danger' : focused ? 'system-window-focused' : ''
      } ${bracketClass} rounded-sm animate-sys-in`}
    >
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className={`flex items-center justify-between gap-3 px-4 py-2.5 border-b ${headerBorderClass} bg-[#0A152B]/90 select-none ${
          draggable ? 'cursor-grab active:cursor-grabbing' : ''
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            className={`shrink-0 ${
              accent === 'gold'
                ? 'text-[#E5B85C]'
                : accent === 'danger'
                ? 'text-[#EF5E61]'
                : 'text-[#66B4FF]'
            }`}
          >
            {icon}
          </span>
          <div className="flex items-baseline gap-2 min-w-0">
            <h2 className="font-display text-sm font-semibold tracking-wide text-[#F1F6FC] whitespace-nowrap truncate">
              {title}
            </h2>
            {subtitle ? (
              <span className="text-[11px] text-[#8DA4C2] whitespace-nowrap hidden sm:inline truncate">
                {subtitle}
              </span>
            ) : null}
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {draggable ? (
            <span
              aria-hidden="true"
              className="text-[#5E7696] px-1 hidden lg:inline-flex"
              title="اسحب لتحريك النافذة"
            >
              <GripHorizontal className="w-3.5 h-3.5" />
            </span>
          ) : null}
          {onClose ? (
            <button
              type="button"
              onClick={() => onClose(id)}
              aria-label={`إخفاء نافذة ${title}`}
              className="w-7 h-7 inline-flex items-center justify-center rounded-sm text-[#8CA4C3] hover:text-white hover:bg-[#193055] transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#4EA8FF]"
            >
              {id === 'story' ? (
                <Minus className="w-3.5 h-3.5" />
              ) : (
                <X className="w-3.5 h-3.5" />
              )}
            </button>
          ) : null}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto sys-scroll">{children}</div>
    </section>
  );
}
