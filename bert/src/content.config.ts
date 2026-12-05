import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

/**
 * Portfolio projects: one Markdown file each in src/content/portfolio/.
 *
 * The file name is the project's slug: its folder on the CDN
 * (portfolio/<slug>/) and its anchor on the page (/portfolio#<slug>).
 * The Markdown body is the description.
 *
 * Media files follow one naming scheme, so a project lists only short names:
 *   portfolio/<slug>/<slug>_<kind>_<nn>.<ext>
 * where kind is render, video, model or reference. See src/lib/portfolio.ts.
 */
const month = z.string().regex(/^\d{4}-\d{2}$/, 'use YYYY-MM');

const mediaItem = z.union([
  // Short form: "render_01", "video_02", "model_01", "reference_01".
  z.string(),
  z.object({
    name: z.string().optional(),
    // A file outside this project's folder, path under the CDN root without
    // extension, e.g. "homepage/underwater". Needs width/height.
    src: z.string().optional(),
    kind: z.enum(['render', 'video', 'model', 'reference']).optional(),
    // Video with alpha: a VP9 .webm plus an HEVC .mp4 (made on the Mac).
    transparent: z.boolean().default(false),
    alt: z.string().optional(),
    width: z.number().optional(),
    height: z.number().optional(),
    // Video: show only a centred part of the picture, this shape (width /
    // height), e.g. to cut off black side bars. In the collage and pop-up.
    crop: z.number().positive().optional(),
  }),
]);

const portfolio = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/portfolio' }),
  schema: z.object({
    title: z.string(),
    // Month finished. dateStart makes it a range ("Oct – Nov 2025").
    date: month,
    dateStart: month.optional(),
    media: z.array(mediaItem).default([]),
    // A transparent frame shown in front of every video in the project, e.g.
    // the TV for Death Outside the Head: portfolio/<slug>/<slug>_tv.webm
    // (+ .mp4, HEVC with alpha, for Safari). `screen` is the see-through
    // window, in % of the frame; the video is fitted into it. A switch on the
    // page turns the frame off.
    tv: z
      .object({
        screen: z.object({ left: z.number(), top: z.number(), width: z.number(), height: z.number() }),
      })
      .optional(),
    // No media yet: the collage shows a "coming soon" panel.
    placeholder: z.boolean().default(false),
    draft: z.boolean().default(false),
  }),
});

export const collections = { portfolio };
