import * as React from "react"

import { cn } from "@/lib/utils"

function Input({
  className,
  type,
  ...props
}) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "flex h-10 w-full min-w-0 rounded-none border border-[#D4D4D4] dark:border-[#3F3F46] bg-white dark:bg-[#18181B] px-3.5 py-2 text-sm font-sans text-[#111111] dark:text-[#EDEDED] placeholder:text-[#767676] dark:placeholder:text-[#A1A1AA] shadow-xs transition-colors outline-none",
        "focus-visible:border-[#111111] dark:focus-visible:border-white focus-visible:ring-1 focus-visible:ring-[#111111] dark:focus-visible:ring-white",
        "selection:bg-[#111111] selection:text-white dark:selection:bg-white dark:selection:text-black",
        "disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50",
        "aria-invalid:border-rose-600 aria-invalid:ring-1 aria-invalid:ring-rose-600",
        className
      )}
      {...props} />
  );
}

export { Input }
