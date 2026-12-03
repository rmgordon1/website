// @ts-check
import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://thebertgordon.com',
  // Owns the top level of thebertgordon.com: / (loading screen), /home,
  // /portfolio, /showdown. The game is beside it at /elephant-simulator/.
  base: '/',
  // Clean URLs: /home, not /home/. Pages build to home.html and nginx finds them.
  trailingSlash: 'never',
  build: { format: 'file' },
  output: 'static',
  compressHTML: false,
  
  // Astro's native server config applies to both dev and preview
  server: {
    port: 3000,
    host: true,
    allowedHosts: ['thebertgordon.com', 'www.thebertgordon.com'],
  }
});