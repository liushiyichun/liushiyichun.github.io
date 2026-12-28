import type { CollectionEntry } from "astro:content";
import { postFilter } from "./postFilter";

/**
 * Returns posts that are eligible to be shown to users.
 *
 * Ordering rules:
 * 1. Posts with an explicit `order` number come first, ascending — a smaller
 *    number sorts higher. Use this to pin posts: `order: 1` is the top post,
 *    `order: 2` is the second, and so on.
 * 2. Posts without `order` follow, sorted by “last updated” descending (uses
 *    `modDatetime` when present, otherwise `pubDatetime`).
 *
 * Note: filtering respects drafts and scheduled posts via `postFilter()`.
 */
export function getSortedPosts(posts: CollectionEntry<"posts">[]) {
  return posts.filter(postFilter).sort((a, b) => {
    const aOrder = a.data.order ?? Number.POSITIVE_INFINITY;
    const bOrder = b.data.order ?? Number.POSITIVE_INFINITY;
    if (aOrder !== bOrder) return aOrder - bOrder;

    const bTime = new Date(b.data.modDatetime ?? b.data.pubDatetime).getTime();
    const aTime = new Date(a.data.modDatetime ?? a.data.pubDatetime).getTime();
    return bTime - aTime;
  });
}
