const { getDefaultConfig } = require('expo/metro-config');
const fs = require('node:fs');
const path = require('node:path');
const catalog = require('./src/garage/catalog.json');

const config = getDefaultConfig(__dirname);
const enhance = config.server.enhanceMiddleware;
const images = new Map(
  catalog.map(({ id }) => [
    '/garage/v1/' + id + '.png',
    path.resolve(__dirname, '../garage-assets', id + '.png'),
  ]),
);
config.server.enhanceMiddleware = (middleware, server) => {
  const next = enhance ? enhance(middleware, server) : middleware;
  return (req, res, done) => {
    const file = images.get(req.url);
    if (!file || req.method !== 'GET') return next(req, res, done);
    fs.readFile(file, (err, bytes) => {
      if (err) {
        res.writeHead(404);
        res.end();
        return;
      }
      res.writeHead(200, { 'Content-Type': 'image/png', 'Content-Length': bytes.length });
      res.end(bytes);
    });
  };
};
module.exports = config;
