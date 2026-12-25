import type { ReactNode } from "react";
import { X, ArrowLeft } from "lucide-react";
import { useDialog } from "../../lib/useDialog";

/** Full-screen panel that slides over the page (sits above the bottom nav). */
export default function Sheet({
  title,
  onClose,
  onBack,
  children,
  z = "z-40",
}: {
  title: string;
  onClose: () => void;
  /** Shows a back arrow instead of only the close button. */
  onBack?: () => void;
  children: ReactNode;
  z?: string;
}) {
  const ref = useDialog<HTMLDivElement>(onBack ?? onClose);

  return (
    <div
      ref={ref}
      role="dialog"
      aria-modal="true"
      aria-label={title}
      tabIndex={-1}
      className={`fixed inset-0 ${z} flex flex-col bg-graphite-950 outline-none`}
    >
      <div className="flex items-center gap-2 border-b border-graphite-700 px-3 py-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
        {onBack && (
          <button onClick={onBack} className="rounded-full p-1.5 text-chalk-300" aria-label="Back">
            <ArrowLeft size={20} />
          </button>
        )}
        <h2 className="flex-1 truncate text-lg font-semibold text-chalk-100">{title}</h2>
        <button onClick={onClose} className="rounded-full p-1.5 text-chalk-300" aria-label="Close">
          <X size={22} />
        </button>
      </div>
      <div className="flex-1 overflow-y-auto p-4 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        {children}
      </div>
    </div>
  );
}
