import { toast } from '@/components/ui/sonner'

export function notifySuccess(title: string, description?: string) {
  return toast.success(title, {
    description,
  })
}

export function notifyWarning(title: string, description?: string) {
  return toast.warning(title, {
    description,
  })
}

export function notifyError(title: string, description?: string) {
  return toast.error(title, {
    description,
  })
}