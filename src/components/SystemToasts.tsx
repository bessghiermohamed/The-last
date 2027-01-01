import { X } from 'lucide-react';
import type { SystemToast } from '../game/types';

interface SystemToastsProps {
  toasts: SystemToast[];
  onDismiss: (id: number) => void;
}

export function SystemToasts({ toasts, onDismiss }: SystemToastsProps) {
  if (toasts.length === 0) return null;
  const visibleToasts = toasts.slice(-2);

  return (
    <div
      aria-live="polite"
      className="fixed bottom-[62px] lg:bottom-5 left-3 right-3 sm:right-auto sm:left-4 z-[90] flex flex-col-reverse gap-1.5 sm:gap-2 sm:max-w-[310px] pointer-events-none"
    >
      {visibleToasts.map((toast) => {
        const borderTone =
          toast.tone === 'danger'
            ? 'border-[#EF5E61]/65 system-brackets system-brackets-danger'
            : toast.tone === 'gold'
            ? 'border-[#E5B85C]/65 system-brackets system-brackets-gold'
            : toast.tone === 'success'
            ? 'border-[#3CD19F]/55 system-brackets'
            : 'border-[#5CA8F8]/55 system-brackets';

        const titleColor =
          toast.tone === 'danger'
            ? 'text-[#FF9A9C]'
            : toast.tone === 'gold'
            ? 'text-[#F4D078]'
            : toast.tone === 'success'
            ? 'text-[#6BE3BA]'
            : 'text-[#89C7FF]';

        return (
          <div
            key={toast.id}
            className={`pointer-events-auto system-window ${borderTone} px-3.5 py-2.5 rounded-sm animate-sys-in flex items-start justify-between gap-3`}
          >
            <div className="min-w-0">
              <div className={`font-display text-xs font-semibold ${titleColor}`}>
                {toast.title}
              </div>
              <p className="text-xs text-[#DCE7F6] leading-snug mt-0.5">
                {toast.message}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="إغلاق الإشعار"
              className="text-[#8DA4C2] hover:text-white shrink-0 p-0.5"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
