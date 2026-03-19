import { Toaster as Sonner, toast } from "sonner";

type ToasterProps = React.ComponentProps<typeof Sonner>;

const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      theme="system"
      position="top-right"
      richColors
      expand
      visibleToasts={4}
      className="toaster group"
      toastOptions={{
        duration: 2000,
        style: {
          zIndex: 2147483647,
        },
        classNames: {
          toast:
            "group toast group-[.toaster]:bg-card group-[.toaster]:text-card-foreground group-[.toaster]:border-border group-[.toaster]:shadow-xl rounded-xl",
          description: "group-[.toast]:text-muted-foreground",
          success:
            "!bg-emerald-50 !text-emerald-900 !border-emerald-200 dark:!bg-emerald-950/70 dark:!text-emerald-100 dark:!border-emerald-900",
          error:
            "!bg-rose-50 !text-rose-900 !border-rose-200 dark:!bg-rose-950/70 dark:!text-rose-100 dark:!border-rose-900",
          warning:
            "!bg-amber-50 !text-amber-900 !border-amber-200 dark:!bg-amber-950/70 dark:!text-amber-100 dark:!border-amber-900",
          info:
            "!bg-sky-50 !text-sky-900 !border-sky-200 dark:!bg-sky-950/70 dark:!text-sky-100 dark:!border-sky-900",
          actionButton:
            "group-[.toast]:bg-primary group-[.toast]:text-primary-foreground",
          cancelButton:
            "group-[.toast]:bg-muted group-[.toast]:text-muted-foreground",
        },
      }}
      {...props}
    />
  );
};

export { Toaster, toast };
