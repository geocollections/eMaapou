export type HomePhotoCategory = "collections" | "places" | "research";

export interface HomePhoto {
  id: string;
  uuid_filename: string;
  title?: string;
  title_en?: string;
  locality?: string;
  locality_en?: string;
  agent?: string;
  specimen_id?: number;
  locality_id?: number;
  imageset_id?: number;
  stars: number;
  category: HomePhotoCategory;
}

export async function useHomePhotos(options: {
  key?: string;
  page?: number;
  excludeIds?: string[];
  limits?: Record<HomePhotoCategory, number>;
} = {}) {
  const { $solrFetch } = useNuxtApp();
  // Stable, rating-ranked pool of at most 50 photos. Only presentation is shuffled.
  const groups = [
    { category: "collections" as const, limit: 20, filter: "specimen_image_attachment:1 AND is_preferred:1 AND -device_txt:*SEM*" },
    { category: "places" as const, limit: 20, filter: "specimen_image_attachment:2 AND locality_id:[* TO *]" },
    { category: "research" as const, limit: 10, filter: "specimen_image_attachment:1 AND device_txt:*SEM*" },
  ].map(group => ({ ...group, limit: options.limits?.[group.category] ?? group.limit })).filter(group => group.limit > 0);
  return useAsyncData(options.key ?? "home-photo-selection", async () => {
    const results = await Promise.allSettled(groups.map(async (group) => {
      const { response } = await $solrFetch<{ response: { docs: HomePhoto[] } }>("/attachment", {
        timeout: 10000,
        retry: 0,
        query: {
          json: {
            query: group.filter,
            filter: [
              "stars:[4 TO 5]",
              "format_value:image*",
              "uuid_filename:[* TO *]",
              "-is_private:1",
              ...(options.excludeIds?.length
                ? [`-id:(${options.excludeIds.join(" OR ")})`]
                : []),
            ],
            fields: "id,uuid_filename,title,title_en,locality,locality_en,agent,specimen_id,locality_id,imageset_id,stars",
            sort: "stars desc,id asc",
            limit: 200,
          },
        },
      });
      const uniqueFiles = [
        ...new Map(response.docs.map(photo => [photo.uuid_filename, photo])).values(),
      ];
      // Spread equally rated images across the catalogue rather than one upload batch.
      uniqueFiles.sort((a, b) => b.stars - a.stars
        || (Math.imul(Number(a.id), 2654435761) >>> 0) - (Math.imul(Number(b.id), 2654435761) >>> 0));
      const subjects = new Set<string>();
      const pool: HomePhoto[] = [];
      // Prefer different subjects before taking additional views of the same subject.
      for (const photo of uniqueFiles) {
        const subject = String(photo.specimen_id ?? photo.locality_id ?? photo.imageset_id ?? photo.id);
        if (!subjects.has(subject)) {
          subjects.add(subject);
          pool.push({ ...photo, category: group.category });
        }
      }
      for (const photo of uniqueFiles) {
        if (!pool.some(item => item.id === photo.id))
          pool.push({ ...photo, category: group.category });
      }
      const offset = (options.page ?? 0) * group.limit;
      const selected = pool.slice(offset, offset + group.limit);
      // Runs once per SSR request; Nuxt hydrates the same order on the client.
      for (let i = selected.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [selected[i], selected[j]] = [selected[j]!, selected[i]!];
      }
      return selected;
    }));
    if (results.every(result => result.status === "rejected"))
      throw new Error("Homepage photographs could not be loaded");
    return results.flatMap(result => result.status === "fulfilled"
      ? result.value
      : []);
  }, {
    default: () => [] as HomePhoto[],
  });
}
