import { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "ghost" | "outline" | "gold";
  size?: "sm" | "md" | "icon";
};

export function Button({ className, variant = "primary", size = "md", ...props }: ButtonProps) {
  return (
    <button
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-xl border text-sm font-medium transition duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C29B4F] disabled:pointer-events-none disabled:opacity-50",
        variant === "primary" && "border-[#28394D] bg-[#28394D] text-white hover:bg-[#25364A]",
        variant === "gold" && "border-[#C29B4F] bg-[#C29B4F] text-[#172233] hover:bg-[#b38d43]",
        variant === "outline" && "border-slate-200 bg-white text-slate-700 hover:border-[#C29B4F] dark:border-white/10 dark:bg-white/5 dark:text-slate-100",
        variant === "ghost" && "border-transparent bg-transparent text-slate-600 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-white/10",
        size === "sm" && "h-9 px-3",
        size === "md" && "h-11 px-4",
        size === "icon" && "h-10 w-10 p-0",
        className
      )}
      {...props}
    />
  );
}
