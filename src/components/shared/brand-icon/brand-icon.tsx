import { brandIcons, type Brand } from "./brand-icons";

// Decorative: the link or label beside the mark carries its name.
export function BrandIcon({ brand, className }: { brand: Brand; className?: string }) {
  const { viewBox, path } = brandIcons[brand];

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={viewBox}
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <path fill="currentColor" d={path} />
    </svg>
  );
}
