const { SerialPort } = require('serialport');
const io = require('socket.io-client');

(async () => {
  try {
    const ports = await SerialPort.list();
    if (!ports || ports.length === 0) {
      console.log('NO_PORTS');
      process.exit(2);
    }
    const portPath = process.argv[2] || process.env.SERIAL_PORT || ports[0].path;
    const serverUrl = process.argv[3] || process.env.SERVER_URL || 'http://localhost:10000';

    console.log(`Using port: ${portPath}`);
    console.log(`Connecting to server: ${serverUrl}`);

    const socket = io(serverUrl, { transports: ['websocket'] });

    socket.on('connect', () => {
      console.log('Socket connected, requesting serial connect...');
      socket.emit('connectSerial', { port: portPath, baudRate: parseInt(process.env.BAUD_RATE, 10) || 9600 });
    });

    socket.on('serialData', (payload) => {
      console.log('serialData:', JSON.stringify(payload));
    });

    socket.on('serialError', (msg) => {
      console.error('serialError:', msg);
    });

    socket.on('portStatus', (status) => {
      console.log('portStatus:', status);
    });

    // Wait 30s to collect data
    setTimeout(() => {
      console.log('Test finished, disconnecting');
      socket.disconnect();
      process.exit(0);
    }, 30000);

  } catch (err) {
    console.error('ERROR', err.message || err);
    process.exit(1);
  }
})();
