import { cn } from "@/lib/utils";
import { getInitials } from "@/lib/nav/account";

interface AccountAvatarProps {
  name: string;
  email: string;
  /** Pixel size of the circle. */
  size?: 28 | 32 | 40;
  className?: string;
}

const SIZE_CLASS = {
  28: "size-7 text-[0.6875rem]",
  32: "size-8 text-xs",
  40: "size-10 text-sm",
} as const;

/** Initials in a gold circle. Decorative: the name is always next to it. */
export function AccountAvatar({
  name,
  email,
  size = 32,
  className,
}: AccountAvatarProps) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full bg-accent-gold font-semibold leading-none text-accent-gold-foreground",
        SIZE_CLASS[size],
        className,
      )}
    >
      {getInitials(name, email)}
    </span>
  );
}
