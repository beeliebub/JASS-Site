import type { ButtonHTMLAttributes } from "react";

export type ButtonVariant = "primary" | "secondary" | "danger";
export type ButtonSize = "md" | "sm";

const VARIANTS: Record<ButtonVariant, string> = { primary: "", secondary: "btn--quiet", danger: "btn--danger" };

/** The look of a button, for the few links and labels that have to look like one. A link to another page is a sign instead (`.go`). */
export function buttonClass(variant: ButtonVariant = "secondary", size: ButtonSize = "md"): string {
  return ["btn", VARIANTS[variant], size === "sm" ? "btn--small" : ""].filter(Boolean).join(" ");
}

/** One main button per group, in black. `danger` is only for the button that finally deletes something. */
export function Button({
  variant,
  size,
  className = "",
  type = "button",
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; size?: ButtonSize }) {
  return <button type={type} className={`${buttonClass(variant, size)} ${className}`} {...rest} />;
}
