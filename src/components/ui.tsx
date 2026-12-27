import type { ComponentProps, ReactNode } from "react";

export const textLink =
  "font-medium underline decoration-1 underline-offset-4 hover:text-accent";

type ScreenProps = { title: string; children: ReactNode; className?: string };

export function Screen({ title, children, className = "min-h-dvh" }: ScreenProps) {
  return (
    <main
      className={`mx-auto flex w-full max-w-[25rem] flex-col justify-center px-6 py-10 lg:py-16 ${className}`}
    >
      <h1 className="mb-8 text-5xl lg:mb-10 font-bold tracking-[-0.045em] text-balance">{title}</h1>
      {children}
    </main>
  );
}

type FieldProps = ComponentProps<"input"> & { label: string; name: string; hint?: string; action?: ReactNode };

export function Field({ label, name, hint, action, ...input }: FieldProps) {
  return (
    <div>
      <label htmlFor={name} className="mb-2 block text-sm font-medium">
        {label}
      </label>
      <div className="relative">
        <input
          id={name}
          name={name}
          required
          aria-describedby={hint ? `${name}-hint` : undefined}
          className={`h-12 w-full rounded-[3px] border border-line bg-white pl-3.5 text-base hover:border-ink ${action ? "pr-16" : "pr-3.5"}`}
          {...input}
        />
        {action}
      </div>
      {hint && (
        <p id={`${name}-hint`} className="mt-2 text-sm text-muted">
          {hint}
        </p>
      )}
    </div>
  );
}

export function Button({ className = "", ...props }: ComponentProps<"button">) {
  return (
    <button
      className={`h-12 w-full rounded-[3px] bg-accent px-4 text-base font-semibold text-white transition-colors hover:bg-accent-dark disabled:cursor-wait disabled:opacity-60 ${className}`}
      {...props}
    />
  );
}

export function FormError({ message }: { message: ReactNode }) {
  return (
    <div role="alert">
      {message && <p className="text-sm font-medium text-danger">{message}</p>}
    </div>
  );
}

const smallButtonStyles = {
  primary: "bg-accent text-white hover:bg-accent-dark",
  danger: "bg-danger text-white hover:bg-ink",
  quiet: "text-ink hover:bg-ink/8",
  quietDanger: "text-danger hover:bg-danger/8",
};

type SmallButtonProps = ComponentProps<"button"> & { look?: keyof typeof smallButtonStyles };

export function SmallButton({ look = "primary", className = "", ...props }: SmallButtonProps) {
  return (
    <button
      type="button"
      className={`h-10 shrink-0 rounded-[3px] px-4 text-sm font-semibold transition-colors disabled:cursor-wait disabled:opacity-60 ${smallButtonStyles[look]} ${className}`}
      {...props}
    />
  );
}
