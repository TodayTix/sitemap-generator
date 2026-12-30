const { describe, test, before, after } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');

const SitemapGenerator = require('./index');

let server;
let siteUrl;

const pageWithHead = (headMarkup, body = 'Page') =>
  `<html><head><title>Page</title>${headMarkup}</head><body>${body}</body></html>`;

const linkTo = pagePath => `<a href="${pagePath}">${pagePath}</a>`;

before(async () => {
  server = http.createServer((request, response) => {
    const page =
      request.url === '/'
        ? pageWithHead('', ['/Mixed-Case', '/mixed-case', '/crawled'].map(linkTo).join(''))
        : pageWithHead('');
    response.writeHead(200, { 'Content-Type': 'text/html' });
    response.end(page);
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  siteUrl = `http://127.0.0.1:${server.address().port}`;
});

after(() => {
  server.closeAllConnections();
  server.close();
});

const generateListedPaths = forcedPaths =>
  new Promise(resolve => {
    const outputDirectory = fs.mkdtempSync(path.join(os.tmpdir(), 'duplicate-urls-'));
    const filepath = path.join(outputDirectory, 'sitemap.xml');
    const forcedURLs = forcedPaths.map(forcedPath => ({ value: `${siteUrl}${forcedPath}`, alternatives: [] }));
    const generator = SitemapGenerator(siteUrl, { forcedURLs, filepath });
    generator.on('done', () => {
      const sitemap = fs.readFileSync(filepath, 'utf8');
      resolve(
        [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1].replace(siteUrl, '')).sort()
      );
    });
    generator.start();
  });

describe('duplicate URLs', () => {
  test('lists each page once, keeping the capitalised spelling of two that differ only in case', async () => {
    const listedPaths = await generateListedPaths([
      '/crawled',
      '/CRAWLED',
      '/forced-only',
      '/forced-only',
    ]);

    assert.deepStrictEqual(listedPaths, ['/', '/CRAWLED', '/Mixed-Case', '/forced-only']);
  });
});
