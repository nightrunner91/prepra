import { getCollection } from "astro:content";
import { sections } from "../lib/sections";
import { withBase } from "../lib/urls";

/**
 * Каркас манифеста для офлайна. Разделы и страницы берутся из коллекций
 * на этапе сборки. Хэши, размеры и список ассетов дописывает
 * scripts/build-offline-manifest.mjs уже по готовому dist/client.
 */
export async function GET() {
  const core = [
    { url: withBase("/"), hash: "", size: 0 },
    { url: withBase("/theory/"), hash: "", size: 0 },
  ];

  const manifestSections = [];

  for (const section of sections) {
    const entries = (await getCollection(section.id as any)) as Array<{
      id: string;
      data: { order: number };
    }>;

    const ordered = [...entries].sort((a, b) => a.data.order - b.data.order);

    manifestSections.push({
      id: section.id,
      label: section.label,
      articleCount: ordered.length,
      pages: [
        { url: withBase(`/${section.id}/`), hash: "", size: 0 },
        ...ordered.map((entry) => ({
          url: withBase(`/${section.id}/${entry.id}/`),
          hash: "",
          size: 0,
        })),
      ],
      bytes: 0,
    });
  }

  const payload = {
    schema: 1,
    buildId: null,
    generatedAt: new Date().toISOString(),
    core,
    sections: manifestSections,
    assets: [],
    sharedBytes: 0,
  };

  return new Response(JSON.stringify(payload, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}
