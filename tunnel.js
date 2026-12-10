const lt = require('localtunnel');
const fs = require('fs');
const outPath = process.env.TUNNEL_OUT || 'C:\\Users\\User\\AppData\\Local\\Temp\\lt_url.txt';

lt({ port: 3001 }, (err, tunnel) => {
  if (err) {
    console.error('ERROR:', err.message);
    fs.writeFileSync(outPath, 'ERROR: ' + err.message);
    process.exit(1);
  }
  console.log('TUNNEL_URL=' + tunnel.url);
  fs.writeFileSync(outPath, tunnel.url);
  // Keep alive
  setInterval(() => {}, 1 << 30);
});
