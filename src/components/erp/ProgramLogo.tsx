export function ProgramLogo({ image, name }: { image?: string | null; name: string }) {
  return image ? <img src={image} alt={`شعار ${name}`} className="size-10 shrink-0 rounded-md object-contain" /> : <div className="gold-bar grid size-10 shrink-0 place-items-center rounded-md font-display text-lg font-extrabold text-gold-foreground">{name.trim().slice(0, 1)}</div>;
}