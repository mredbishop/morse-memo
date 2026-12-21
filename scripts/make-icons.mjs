// Renders the install icons from MUI's CellTowerRounded icon.
import { mkdirSync, writeFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import CellTowerRounded from '@mui/icons-material/CellTowerRounded';
import { chromium } from '@playwright/test';

const markup = renderToStaticMarkup(createElement(CellTowerRounded));
const paths = markup.slice(markup.indexOf('>', markup.indexOf('<svg')) + 1, markup.lastIndexOf('</svg>'));

const tile = (radius, scale) => {
  const size = 24 * scale;
  const at = (100 - size) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="${radius}" fill="#FFC145"/><g transform="translate(${at} ${at}) scale(${scale})" fill="#0B1B2B">${paths}</g></svg>`;
};

mkdirSync('public/icons', { recursive: true });
writeFileSync('public/icons/favicon.svg', tile(22, 3.1));

const browser = await chromium.launch();
const page = await browser.newPage();
for (const [name, px, radius, scale] of [
  ['icon-192', 192, 22, 3],
  ['icon-512', 512, 22, 3],
  ['maskable-512', 512, 0, 2.3],
  ['apple-touch-icon', 180, 0, 2.8],
]) {
  await page.setViewportSize({ width: px, height: px });
  await page.setContent(
    `<style>*{margin:0}svg{display:block;width:100vw;height:100vh}</style>${tile(radius, scale)}`,
  );
  await page.screenshot({ path: `public/icons/${name}.png`, omitBackground: true });
}
await browser.close();
