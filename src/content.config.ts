import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const blogCollection = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/blog' }),
  schema: z.object({
    title: z.string().min(1, 'Title is required'),
    subtitle: z.string().trim().optional(),
    description: z.string().min(1, 'Description is required'),
    createdAt: z.date(),
    updatedAt: z.date().optional(),
    tags: z.array(z.string()).optional().default([]),
    series: z.string().trim().optional(),
    seriesNumber: z.number().int().positive().optional(),
    coverImage: z.string().refine(
      (value) => value.startsWith('/') || z.string().url().safeParse(value).success,
      'Cover image must be an absolute URL or a site-local path'
    ).optional(),
    imageCredit: z.object({
      name: z.string().optional(),
      url: z.string().url().optional(),
    }).optional(),
    author: z.object({
      name: z.string().optional(),
      avatar: z.string().url().optional(),
    }).optional(),
    draft: z.boolean().optional().default(false),
  }),
});

const notebooksCollection = defineCollection({
  // Each notebook is a directory with an `index.md` overview and optional
  // sibling Markdown files for its pages.
  loader: glob({ pattern: '**/*.md', base: './src/content/notebooks' }),
  schema: z.object({
    title: z.string().min(1),
    description: z.string().min(1),
    createdAt: z.date(),
    lastUpdated: z.date().optional(),
    order: z.number().int().nonnegative().optional(),
    cover: z.object({
      image: z.string().min(1),
      alt: z.string().min(1),
    }).optional(),
  }),
});

export const collections = {
  blog: blogCollection,
  notebooks: notebooksCollection,
};
