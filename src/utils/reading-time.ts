const wordsPerMinute = 220;
const segmenter = new Intl.Segmenter("en", { granularity: "word" });

export function readingMinutes(markdown = "") {
  const prose = markdown
    .replace(/^\s*(?:import|export)\b[^\n]*$/gm, "")
    .replace(/^\s*(`{3,}|~{3,})[^\n]*\n[\s\S]*?^\s*\1\s*$/gm, "")
    .replace(/<\/?[A-Za-z][^>]*>/g, "")
    .replace(/\]\([^)]+\)/g, "]");
  const words = [...segmenter.segment(prose)].filter(({ isWordLike }) => isWordLike).length;
  return Math.max(1, Math.ceil(words / wordsPerMinute));
}
