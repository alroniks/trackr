/** Parses abbreviated display counts ("12.3K", "1.2M followers") into a number. */
export function parseCompactCount(text: string): number | undefined {
  const match = text.replace(/,/g, "").match(/^([\d.]+)\s*([KMB]?)/i);
  if (!match) return undefined;
  const value = Number(match[1]);
  if (Number.isNaN(value)) return undefined;
  const multiplier = { K: 1e3, M: 1e6, B: 1e9 }[match[2]?.toUpperCase() as "K" | "M" | "B"] ?? 1;
  return Math.round(value * multiplier);
}
