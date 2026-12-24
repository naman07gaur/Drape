import { garmentShape, type GarmentKind } from "@/lib/garments";

/** Decorative garment silhouette. Always aria-hidden: it carries no information. */
export function GarmentIllustration({
  kind,
  color,
  className,
}: {
  kind: GarmentKind;
  color: string;
  className?: string;
}) {
  const s = garmentShape(kind);
  return (
    <svg viewBox="0 0 200 250" className={className} aria-hidden focusable="false">
      <ellipse cx="100" cy="236" rx="62" ry="5" fill="rgba(0,0,0,0.06)" />
      <path
        d={s.body}
        fill={color}
        stroke="rgba(0,0,0,0.25)"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      {s.details?.map((d) => (
        <path
          key={d}
          d={d}
          fill="none"
          stroke="rgba(0,0,0,0.22)"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      ))}
    </svg>
  );
}
