import * as React from "react"

import { cn } from "@/lib/utils"

function Textarea({
  className,
  ...props
}) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "flex field-sizing-content min-h-16 w-full rounded-md border border-[#D4D4D8] dark:border-[#3F3F46] bg-white dark:bg-[#18181B] px-3 py-2 text-base md:text-sm text-[#111111] dark:text-[#EDEDED] placeholder:text-[#767676] dark:placeholder:text-[#A1A1AA] shadow-xs transition-[color,box-shadow] outline-none focus-visible:border-[#111111] dark:focus-visible:border-[#EDEDED] focus-visible:ring-1 focus-visible:ring-[#111111]/30 dark:focus-visible:ring-[#EDEDED]/30 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
      {...props} />
  );
}

export { Textarea }
