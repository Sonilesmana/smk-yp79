export function PlaceholderBadge({ show = true }: { show?: boolean }) {
  if (!show) return null;
  return (
    <span className="placeholder-note" title="Data contoh yang dapat diubah melalui dashboard admin">
      Contoh
    </span>
  );
}
