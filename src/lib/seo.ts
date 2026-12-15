/** Builds per-route head() metadata with consistent title formatting. */
export function pageHead(
  title: string,
  description: string,
  options: { fullTitle?: string; robots?: string } = {},
) {
  const full = options.fullTitle ?? `${title} · Football ID`;
  return {
    meta: [
      { title: full },
      { name: "description", content: description },
      ...(options.robots ? [{ name: "robots" as const, content: options.robots }] : []),
      { property: "og:title", content: full },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  };
}
