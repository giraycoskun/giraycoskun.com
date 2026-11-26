import type { CollectionEntry } from 'astro:content';

export type NotebookEntry = CollectionEntry<'notebooks'>;

/**
 * Notebook overview entries live at the top level of the collection
 * (`devops-notebook`), while pages include their notebook in the id
 * (`devops-notebook/map-the-service`).
 */
export function isNotebookIndex(entry: NotebookEntry): boolean {
  return !entry.id.includes('/');
}

export function getNotebookId(entry: NotebookEntry): string {
  return entry.id.split('/')[0] ?? entry.id;
}

export function getPageSlug(entry: NotebookEntry): string {
  return entry.id.slice(entry.id.indexOf('/') + 1);
}

export function getNotebookPages(
  entries: NotebookEntry[],
  notebookId: string
): NotebookEntry[] {
  return entries
    .filter((entry) => entry.id.startsWith(`${notebookId}/`))
    .sort((a, b) => {
      const orderDifference =
        (a.data.order ?? Number.MAX_SAFE_INTEGER) -
        (b.data.order ?? Number.MAX_SAFE_INTEGER);

      return orderDifference || a.data.title.localeCompare(b.data.title);
    });
}

export function getNotebookDate(notebook: NotebookEntry): Date {
  return notebook.data.updatedAt ?? notebook.data.createdAt;
}

export function getNotebookPageHref(
  notebook: NotebookEntry,
  page: NotebookEntry
): string {
  return `/notebooks/${getNotebookId(notebook)}/${getPageSlug(page)}`;
}
