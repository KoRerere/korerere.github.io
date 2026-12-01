export const statuses = ["Thinking", "Translating", "Syncing", "Uploading"] as const;
export type Status = (typeof statuses)[number];
export type PillStyle = "A" | "B";

export const translations = ["Translating", "翻訳しています", "Перевожу", "Traduction"];

export function statusDots(status: Status, style: PillStyle) {
  return Array.from({ length: 36 }, (_, index) => {
    const column = index % 6;
    const row = Math.floor(index / 6);
    const angle = (index / 36) * Math.PI * 2;
    const radius = 8.5 - (index % 3) * 2.1;
    const phase = {
      Thinking: (column + row) / 10,
      Translating: (column + (row % 2 === 0 ? row : 5 - row)) / 10,
      Syncing: (Math.abs(column - 2.5) + row) / 8,
      Uploading: (5 - row + column / 6) / 6,
    }[status];
    return {
      x: style === "A" ? 4 + column * 3.1 : Number((12 + Math.cos(angle) * radius).toFixed(2)),
      y: style === "A" ? 4 + row * 3.1 : Number((12 + Math.sin(angle) * radius).toFixed(2)),
      delay: Number((style === "A" ? phase : index / 36).toFixed(3)),
    };
  });
}
