const { SerialPort } = require('serialport');

(async () => {
  try {
    const ports = await SerialPort.list();
    if (!ports || ports.length === 0) {
      console.log('NO_PORTS');
      process.exit(0);
    }
    console.log(JSON.stringify(ports, null, 2));
  } catch (err) {
    console.error('ERROR', err.message || err);
    process.exit(1);
  }
})();
