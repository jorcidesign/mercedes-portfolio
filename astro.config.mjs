import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  output: 'static',
  site: process.env.PUBLIC_SITE_URL || 'https://mercedesastorima.com',
  integrations: [sitemap()],
  image: {
    domains: ['res.cloudinary.com', 'images.unsplash.com'],
  },
});
