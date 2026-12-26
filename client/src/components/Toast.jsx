import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";

function ToastContainer({ toasts, onDismiss }) {
  if (!toasts.length) return null;

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2.5 max-w-sm w-full px-4 sm:px-0 pointer-events-none">
      {toasts.map((toast) => {
        const isError = toast.type === "error";
        const isInfo = toast.type === "info";
        const Icon = isError ? AlertCircle : isInfo ? Info : CheckCircle2;

        return (
          <div
            key={toast.id}
            role="status"
            className={`pointer-events-auto flex items-start gap-3 rounded-2xl border px-4 py-3.5 text-sm shadow-2xl backdrop-blur-xl animate-[fadeIn_0.2s_ease-out] ${
              isError
                ? "border-red-500/30 bg-[#1a1016]/95 text-red-200"
                : isInfo
                  ? "border-blue-500/30 bg-[#101624]/95 text-blue-200"
                  : "border-emerald-500/30 bg-[#0e1a18]/95 text-emerald-200"
            }`}
          >
            <Icon
              size={18}
              className={`mt-0.5 shrink-0 ${
                isError
                  ? "text-red-400"
                  : isInfo
                    ? "text-blue-400"
                    : "text-emerald-400"
              }`}
            />
            <span className="flex-1 leading-5">{toast.message}</span>
            <button
              onClick={() => onDismiss(toast.id)}
              aria-label="Dismiss notification"
              className="text-zinc-500 hover:text-white transition"
            >
              <X size={16} />
            </button>
          </div>
        );
      })}
    </div>
  );
}

export default ToastContainer;
