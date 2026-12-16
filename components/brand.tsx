import Image from "next/image";

/** The application and exported icon assets share the same original SVG source. */
export function BrandMark({ size = 40, className = "", label = "" }: {
  size?: number;
  className?: string;
  label?: string;
}) {
  return <Image className={`brand-symbol ${className}`} src="/brand/mark.svg" width={size} height={size} alt={label} unoptimized />;
}

export function Wordmark() {
  return <span className="ed-brand">endo<span>delivery<b>.</b></span></span>;
}

export function Brand({ compact = false }: { compact?: boolean }) {
  return <span className={`brand ${compact ? "brand-compact" : ""}`}>
    <span className="brand-mark"><BrandMark /></span>
    <Wordmark />
  </span>;
}
