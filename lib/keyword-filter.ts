import type { Keyword } from "./storage";

export type KeywordFilterResult = {
  matched: boolean;
  matchedKeywords: string[];
  normalizedContent: string;
};

export function normalizeText(text: string): string {
  return text
    .toLocaleLowerCase("vi-VN")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function filterByKeywords(
  content: string,
  keywords: Keyword[],
): KeywordFilterResult {
  const normalizedContent = normalizeText(content);

  const matchedKeywords = keywords.filter((keyword) => {
    const normalizedKeyword = normalizeText(keyword);

    return (
      normalizedKeyword.length > 0 &&
      ` ${normalizedContent} `.includes(` ${normalizedKeyword} `)
    );
  });

  return {
    matched: matchedKeywords.length > 0,
    matchedKeywords,
    normalizedContent,
  };
}
