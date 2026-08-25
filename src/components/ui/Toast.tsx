/* eslint-disable react-refresh/only-export-components */
import * as React from "react"
import { Toast } from "@base-ui/react/toast"
import { cva, type VariantProps } from "class-variance-authority"
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from "lucide-react"

import { cn } from "@/lib/utils"
import { toastManager } from "@/lib/ToastManager"

const toastVariants = cva(
  "group pointer-events-auto relative flex w-full items-start gap-3 rounded-2xl border p-4 shadow-2xl backdrop-blur-xl transition-all duration-200 data-[starting-style]:-translate-y-2 data-[starting-style]:opacity-0 data-[ending-style]:translate-x-4 data-[ending-style]:opacity-0",
  {
    variants: {
      variant: {
        default:
          "border-border/80 bg-card/95 text-card-foreground shadow-lg dark:bg-slate-900/95",
        success:
          "border-emerald-500/40 bg-card/95 dark:bg-slate-900/95 text-foreground shadow-emerald-500/10 [&_[data-icon]]:text-emerald-500 dark:[&_[data-icon]]:text-emerald-400",
        error:
          "border-rose-500/40 bg-card/95 dark:bg-slate-900/95 text-foreground shadow-rose-500/10 [&_[data-icon]]:text-rose-500 dark:[&_[data-icon]]:text-rose-400",
        warning:
          "border-amber-500/40 bg-card/95 dark:bg-slate-900/95 text-foreground shadow-amber-500/10 [&_[data-icon]]:text-amber-500 dark:[&_[data-icon]]:text-amber-400",
        info:
          "border-sky-500/40 bg-card/95 dark:bg-slate-900/95 text-foreground shadow-sky-500/10 [&_[data-icon]]:text-sky-500 dark:[&_[data-icon]]:text-sky-400",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

const toastIcons: Record<string, React.ComponentType<{ className?: string }>> = {
  success: CheckCircle2,
  error: XCircle,
  warning: AlertTriangle,
  info: Info,
}

function ToastList() {
  const { toasts } = Toast.useToastManager()

  return toasts.map((item) => {
    const variant = (item.type as VariantProps<typeof toastVariants>["variant"]) ?? "default"
    const Icon = item.type ? toastIcons[item.type] : undefined

    return (
      <Toast.Root
        key={item.id}
        toast={item}
        className={cn(toastVariants({ variant }))}
      >
        {Icon ? <Icon data-icon className="mt-0.5 size-5 shrink-0" /> : null}
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          {item.title ? (
            <Toast.Title className="text-sm leading-snug font-bold text-foreground" />
          ) : null}
          {item.description ? (
            <Toast.Description className="text-xs leading-relaxed font-medium text-muted-foreground" />
          ) : null}
          {item.actionProps ? (
            <Toast.Action
              className="mt-1 text-left text-xs font-bold underline underline-offset-4 text-primary"
              {...item.actionProps}
            />
          ) : null}
        </div>
        <Toast.Close
          aria-label="Dismiss notification"
          className="shrink-0 rounded-xl p-1 text-muted-foreground hover:bg-muted/60 transition-all outline-none hover:text-foreground cursor-pointer"
        >
          <X className="size-3.5" />
        </Toast.Close>
      </Toast.Root>
    )
  })
}

function Toaster() {
  return (
    <Toast.Provider toastManager={toastManager} limit={5}>
      <Toast.Portal>
        <Toast.Viewport className="pointer-events-none fixed top-0 right-0 z-[100] flex w-full max-w-sm flex-col gap-2.5 p-4 outline-none sm:top-4 sm:right-4">
          <ToastList />
        </Toast.Viewport>
      </Toast.Portal>
    </Toast.Provider>
  )
}

export { Toaster, toastVariants }
