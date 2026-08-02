import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

// A gallery/section item is either a plain image path (string, the common
// case) or an object — needed for videos (which need `type: 'video'` so the
// Gallery component renders a <video> instead of an <img>) or an image whose
// aspect ratio can't be read from the file itself.
const mediaItem = z.union([
  z.string(),
  z.object({
    src: z.string(),
    type: z.enum(['image', 'video']).default('image'),
    // Only needed as a fallback (e.g. for formats imageSize.ts can't parse).
    ratio: z.string().optional(),
  }),
]);

const work = defineCollection({
  // Each project is one markdown file in src/content/work/
  loader: glob({ pattern: '**/*.md', base: './src/content/work' }),
  schema: z.object({
    // Client / project name as it should display, e.g. "Colorado Avalanche"
    title: z.string(),
    // Short line under the title on the card + project page, e.g. "Social Media Marketing"
    role: z.string(),
    // Display year or range, e.g. "2023" or "2018 — Present"
    year: z.string(),
    // One or two sentence dek shown on the homepage card
    summary: z.string(),
    // Path to the cover image, relative to /public, e.g. "/images/work/avalanche/cover.jpg"
    cover: z.string(),
    // Optional CSS object-position for the cover image (e.g. "center 35%") —
    // for source images whose subject isn't centered, most often a portrait
    // image being cropped into the wide hero banner.
    coverPosition: z.string().optional(),
    // Optional custom cursor shown while hovering the homepage card's
    // thumbnail image (not the card text below it) — a small team/project
    // logo, e.g. "/images/avs.png". Rendered inside a live backdrop-blur
    // circle (see .hero-cursor in global.css / hero-cursor.js) that
    // follows the pointer, not baked into the image itself.
    cursorLogo: z.string().optional(),
    // Optional additional images shown in a gallery on the project page
    gallery: z.array(mediaItem).default([]),
    // Optional dedicated sub-sections rendered below the main gallery, each
    // with its own header — used when a project's folder has meaningful
    // sub-collections (e.g. a specific season, campaign, or year).
    sections: z
      .array(
        z.object({
          heading: z.string(),
          note: z.string().optional(),
          media: z.array(mediaItem),
          // See Gallery.astro's `fill` prop — always fill full row width.
          fill: z.boolean().default(false),
        })
      )
      .default([]),
    // Controls sort order everywhere (lower = earlier). Doesn't need to be sequential.
    order: z.number(),
    // Set true to build the project page but hide it from the homepage grid
    hidden: z.boolean().default(false),
  }),
});

export const collections = { work };
