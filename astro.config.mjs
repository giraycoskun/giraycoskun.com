// @ts-check
import { defineConfig } from 'astro/config';

import tailwindcss from '@tailwindcss/vite';

import react from '@astrojs/react';
import sitemap from '@astrojs/sitemap';

// https://astro.build/config
export default defineConfig({
  site: 'https://giraycoskun.com',
  markdown: {
    shikiConfig: {
      transformers: [
        {
          name: 'code-block-titles',
          root(hast) {
            const title = this.options.meta?.__raw?.match(/title="([^"]+)"/)?.[1];
            if (!title) return;
            const pre = hast.children.find(
              (child) => child.type === 'element' && child.tagName === 'pre'
            );
            if (!pre) return;
            hast.children = hast.children.map((child) => {
              if (child !== pre) return child;
              return {
                type: 'element',
                tagName: 'div',
                properties: { className: ['code-block'] },
                children: [
                  {
                    type: 'element',
                    tagName: 'div',
                    properties: { className: ['code-title'] },
                    children: [{ type: 'text', value: title }],
                  },
                  pre,
                ],
              };
            });
          },
        },
      ],
    },
  },
  image: {
    domains: ['images.unsplash.com'],
    remotePatterns: [{
      protocol: 'https',
      hostname: 'images.unsplash.com',
    }],
  },
  vite: {
    plugins: [tailwindcss()]
  },

  integrations: [react(), sitemap()]
});