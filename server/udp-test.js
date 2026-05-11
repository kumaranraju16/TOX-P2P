const dgram = require('dgram');

const socket = dgram.createSocket('udp4');

socket.on('error', (err) => {
  console.log('❌ UDP_ERROR: ', err.message);
  process.exit(1);
});

try {
  socket.bind(0, () => {
    const address = socket.address();
    console.log(`✅ UDP_WORKING: Successfully bound to 0.0.0.0:${address.port}`);
    socket.close();
    process.exit(0);
  });
} catch (e) {
  console.log('❌ UDP_BIND_FAILURE: ', e.message);
  process.exit(1);
}
