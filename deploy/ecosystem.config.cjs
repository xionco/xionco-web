/* PM2 — dikirim workflow ke <BASE>/xionco-web-app/. Folder situs & data adalah tetangganya. */
const path = require('node:path');

module.exports = {
  apps: [{
    name: 'xionco-web-testing',
    script: path.join(__dirname, 'server.mjs'),
    max_memory_restart: '300M',
    env: {
      PORT: 3076,
      ACTIVE_VERSION: 'v10',   // versi yang tampil di "/" — v5 → v10 sejak 29 Des 2026
      SITE_ROOT: path.join(__dirname, '..', 'testing.xionco.com'),
      DATA_DIR: path.join(__dirname, '..', '.data')
    }
  }]
};
