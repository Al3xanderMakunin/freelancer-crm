import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"
import type { ComponentProps } from "react"
import { cn } from "@/lib/utils"

const buttonVariants = cva(
    "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-colors disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4",
    {
        variants: {
            variant: {
                default: "bg-primary text-primary-foreground hover:bg-primary/90",
                outline: "border bg-card hover:bg-accent",
                ghost: "hover:bg-accent",
                destructive: "bg-destructive text-white hover:bg-destructive/90",
            },
            size: { default: "min-h-9 px-4 py-2", sm: "min-h-8 px-3 py-1", icon: "size-9" },
        },
        defaultVariants: { variant: "default", size: "default" },
    },
)

export function Button({
    className, variant, size, asChild, ...props
}: ComponentProps<"button"> & VariantProps<typeof buttonVariants> & { asChild?: boolean }) {
    const Component = asChild ? Slot : "button"

    return <Component data-slot="button" className={cn(buttonVariants({ variant, size }), className)} {...props} />
}
