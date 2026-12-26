import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const byFileName = ({ entry }: { entry: string }) => entry.replace(/\.json$/, '');

const works = defineCollection({
  loader: glob({ pattern: '*.json', base: './src/content/works', generateId: byFileName }),
  schema: z.object({
    id: z.string(),
    title: z.string(),
    description: z.string(),
    category: z.string(),
    date: z.string(),
    imageUrl: z.url(),
    imageAlt: z.string(),
    layout: z.enum(['image-left', 'image-right']),
    gallery: z.array(z.url()),
    credits: z.array(
      z.object({ id: z.number(), role: z.string(), name: z.string(), url: z.url() }),
    ),
    nextWork: z
      .object({ slug: z.string(), title: z.string(), imageUrl: z.url() })
      .nullable()
      .optional(),
    featured: z.boolean().default(false),
  }),
});

const services = defineCollection({
  loader: glob({ pattern: '*.json', base: './src/content/services', generateId: byFileName }),
  schema: z.object({
    id: z.string(),
    title: z.string(),
    description: z.string(),
    features: z.array(z.string()),
    price: z.string(),
    imageUrl: z.url(),
    imageAlt: z.string(),
    order: z.number(),
  }),
});

const about = defineCollection({
  loader: glob({ pattern: 'about.json', base: './src/content/about', generateId: byFileName }),
  schema: z.object({
    sections: z.array(
      z.object({
        description: z.string(),
        imageUrl: z.url(),
        imageAlt: z.string(),
        orientation: z.enum(['portrait', 'landscape']),
      }),
    ),
  }),
});

const site = defineCollection({
  loader: glob({ pattern: '*.json', base: './src/content/site', generateId: byFileName }),
  schema: z.union([
    z.object({ images: z.array(z.url()) }),
    z.object({ visionText: z.string(), address: z.string(), email: z.string(), phone: z.string() }),
    z.object({
      items: z.array(
        z.object({ id: z.number(), name: z.string(), url: z.url(), order: z.number() }),
      ),
    }),
    // Ventures. TODO(jorge): fotos y copy definitivo.
    z.object({
      ventures: z.array(
        z.object({
          id: z.string(),
          name: z.string(),
          tagline: z.string(),
          description: z.string(),
          url: z.url(),
          image: z.url().optional(),
          imageAlt: z.string().optional(),
          order: z.number(),
        }),
      ),
    }),
  ]),
});

export const collections = { works, services, about, site };
