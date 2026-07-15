import Link from "next/link";
import Image from "next/image";

interface BrandMarkProps {
  className?: string;
  withText?: boolean;
}

// Uses a logo file at /sl.jpg. Place your supplied logo there.
export function BrandMark({ className = "", withText = true }: BrandMarkProps) {
  return (
    <Link href="/" className={`inline-flex items-center gap-4 ${className}`}>
      <div className="relative h-14 w-14 rounded-[1.5rem] overflow-hidden border border-border bg-card flex items-center justify-center shadow-sm shadow-slate-900/5">
        <Image src="/sl.jpg" alt="Skylark logo" fill style={{ objectFit: "contain" }} />
      </div>
      {withText ? (
        <div className="leading-tight">
          <p className="text-base font-semibold uppercase tracking-[0.35em] text-card-foreground">Skylark</p>
          <p className="text-xs text-muted-foreground">Leave Management</p>
        </div>
      ) : null}
    </Link>
  );
}
