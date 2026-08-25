import { Toast } from "@base-ui/react/toast"

export type ToastVariant = "success" | "error" | "warning" | "info"

export const toastManager = Toast.createToastManager()

type ToastAddOptions = Omit<Parameters<typeof toastManager.add>[0], "type">

function add(titleOrOptions: string | ToastAddOptions, options?: ToastAddOptions) {
  if (typeof titleOrOptions === "string") {
    return toastManager.add({ ...options, title: titleOrOptions })
  }
  return toastManager.add(titleOrOptions)
}

function variantHelper(type: ToastVariant) {
  return (titleOrOptions: string | ToastAddOptions, options?: ToastAddOptions) => {
    if (typeof titleOrOptions === "string") {
      return toastManager.add({ ...options, title: titleOrOptions, type })
    }
    return toastManager.add({ ...titleOrOptions, type })
  }
}

export const toast = Object.assign(add, {
  success: variantHelper("success"),
  error: variantHelper("error"),
  warning: variantHelper("warning"),
  info: variantHelper("info"),
  dismiss: (id?: string) => toastManager.close(id),
  promise: toastManager.promise,
})
