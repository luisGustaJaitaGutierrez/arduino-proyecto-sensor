const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const { SerialPort } = require('serialport');
const { ReadlineParser } = require('@serialport/parser-readline');
const mongoose = require('mongoose');
const path = require('path');
const cors = require('cors');
require('dotenv').config();

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
  },
});

app.use(cors({ origin: '*' }));
app.use(express.json());
app.use(express.static(path.join(__dirname, 'www')));

const mongoURI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/serialdata';

const dataSchema = new mongoose.Schema({
  timestamp: String,
  value: String,
});
const DataModel = mongoose.model('Data', dataSchema);

let useMongo = false;
let localCache = [];

async function connectMongo() {
  try {
    await mongoose.connect(mongoURI);
    useMongo = true;
    console.log('Conectado a MongoDB');
  } catch (err) {
    useMongo = false;
    console.warn('MongoDB no disponible, usando almacenamiento en memoria:', err.message);
  }
}

connectMongo();

let serialPort = null;
let parser = null;
let portConnected = false;

async function connectSerialPort(selectedPort, baudRate = 9600) {
  if (serialPort) {
    try {
      serialPort.close();
    } catch (err) {
      console.warn('Error cerrando puerto anterior:', err.message);
    }
  }

  try {
    serialPort = new SerialPort({ path: selectedPort, baudRate });
    parser = serialPort.pipe(new ReadlineParser({ delimiter: '\r\n' }));

    parser.on('data', async (line) => {
      const payload = {
        timestamp: new Date().toISOString(),
        value: line,
      };
      if (useMongo) {
        try {
          await DataModel.create(payload);
        } catch (err) {
          console.warn('Fallo guardando en MongoDB, guardando en memoria:', err.message);
          localCache.unshift(payload);
        }
      } else {
        localCache.unshift(payload);
      }
      if (localCache.length > 500) {
        localCache.length = 500;
      }
      io.emit('serialData', payload);
    });

    serialPort.on('open', () => {
      portConnected = true;
      console.log(`Serial abierto en ${selectedPort}`);
      io.emit('portStatus', true);
    });

    serialPort.on('close', () => {
      portConnected = false;
      console.log('Puerto serial cerrado');
      io.emit('portStatus', false);
    });

    serialPort.on('error', (err) => {
      console.error('Error serial:', err.message);
      io.emit('serialError', err.message);
    });
  } catch (error) {
    console.error('No se pudo conectar al puerto serial:', error.message);
    io.emit('serialError', error.message);
  }
}

async function getFirstAvailablePort() {
  try {
    const ports = await SerialPort.list();
    if (!ports || ports.length === 0) {
      return null;
    }
    return ports[0].path || ports[0].comName || null;
  } catch (error) {
    console.warn('Error listando puertos serial:', error.message);
    return null;
  }
}

async function maybeAutoConnectSerial() {
  const selectedPort = process.env.SERIAL_PORT;
  const baudRate = parseInt(process.env.BAUD_RATE, 10) || 9600;

  if (!selectedPort) {
    console.log('SERIAL_PORT no definido. No se conecta automáticamente al puerto serial.');
    return;
  }

  console.log(`Intentando conectar puerto serial automático: ${selectedPort} @ ${baudRate}`);
  await connectSerialPort(selectedPort, baudRate);
}

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'www', 'index.html'));
});

app.get('/getData', async (req, res) => {
  try {
    if (useMongo) {
      const allData = await DataModel.find().sort({ _id: -1 }).limit(100);
      return res.json(allData);
    }
    return res.json(localCache.slice(0, 100));
  } catch (error) {
    res.status(500).json({ error: 'Error al obtener datos' });
  }
});

app.get('/ports', async (req, res) => {
  try {
    const ports = await SerialPort.list();
    res.json(ports);
  } catch (error) {
    res.status(500).json({ error: 'Error al listar puertos serial' });
  }
});

app.post('/connectSerial', async (req, res) => {
  let { port, baudRate } = req.body;
  baudRate = baudRate || 9600;

  if (!port) {
    port = await getFirstAvailablePort();
    if (!port) {
      return res.status(400).json({ message: 'No hay puertos serial disponibles' });
    }
  }

  await connectSerialPort(port, baudRate);
  res.json({ message: `Intentando conectar ${port} @ ${baudRate}` });
});

app.post('/saveAllData', async (req, res) => {
  try {
    const { data } = req.body;
    if (!Array.isArray(data) || data.length === 0) {
      return res.status(400).json({ message: 'No hay datos para guardar.' });
    }
    await DataModel.insertMany(data);
    res.status(201).json({ message: 'Datos guardados correctamente.' });
  } catch (error) {
    res.status(500).json({ message: 'Error al guardar los datos.' });
  }
});

app.delete('/deleteAllData', async (req, res) => {
  try {
    await DataModel.deleteMany({});
    res.json({ message: 'Todos los datos han sido eliminados.' });
  } catch (error) {
    res.status(500).json({ message: 'Error al eliminar los datos.' });
  }
});

io.on('connection', (socket) => {
  console.log('Cliente conectado:', socket.id);
  socket.emit('portStatus', portConnected);

  socket.on('showData', async () => {
    try {
      if (useMongo) {
        const allData = await DataModel.find().sort({ _id: -1 }).limit(100);
        socket.emit('allData', allData);
      } else {
        socket.emit('allData', localCache.slice(0, 100));
      }
    } catch (error) {
      console.error('Error al obtener datos:', error);
    }
  });

  socket.on('connectSerial', async ({ port, baudRate }) => {
    let selectedPort = port;
    baudRate = baudRate || 9600;

    if (!selectedPort) {
      selectedPort = await getFirstAvailablePort();
      if (!selectedPort) {
        socket.emit('serialError', 'No hay puertos serial disponibles');
        return;
      }
    }

    await connectSerialPort(selectedPort, baudRate);
  });

  socket.on('stopServer', () => {
    console.log('Solicitud de detener servidor recibida desde', socket.id);
    socket.emit('serverStopped', 'Servidor detenido');
    server.close(() => {
      console.log('Servidor HTTP detenido');
      process.exit(0);
    });
  });

  socket.on('disconnect', () => {
    console.log('Cliente desconectado:', socket.id);
  });
});

const PORT = process.env.PORT || 10000;
const HOST = process.env.HOST || '0.0.0.0';
server.listen(PORT, HOST, async () => {
  console.log(`Servidor corriendo en http://${HOST === '0.0.0.0' ? 'localhost' : HOST}:${PORT}`);
  console.log(`Escuchando en todas las interfaces: ${HOST}:${PORT}`);
  await maybeAutoConnectSerial();
});
