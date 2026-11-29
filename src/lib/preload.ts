// resolves to src once it has fully loaded (falling back to the full png for old captures without a thumbnail), or null if neither loads
export function preload(src: string): Promise<string | null> {
  const load = (s: string) =>
    new Promise<string | null>((res) => {
      const img = new Image();
      img.onload = () => res(s);
      img.onerror = () => res(null);
      img.src = s;
    });
  return load(src).then((ok) => ok ?? (src.endsWith(".thumb.jpg") ? load(src.replace(".thumb.jpg", ".png")) : null));
}
