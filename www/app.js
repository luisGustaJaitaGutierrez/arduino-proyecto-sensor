const statusText = document.getElementById("statusText");
const serverUrlInput = document.getElementById("serverUrl");
const portSelect = document.getElementById("portSelect");
const serialPortInput = document.getElementById("serialPort");
const baudRateInput = document.getElementById("baudRate");
const connectButton = document.getElementById("connectButton");
const connectSerialButton = document.getElementById("connectSerialButton");
const loadDbButton = document.getElementById("loadDbButton");
const stopButton = document.getElementById("stopButton");
const clearButton = document.getElementById("clearButton");
const messageList = document.getElementById("messageList");
const logBox = document.getElementById("logBox");

let socket = null;

function appendMessage(message, data) {
  const item = document.createElement('div');
  item.className = 'message-item';
  item.innerHTML = `<strong>${message}</strong><span>${data}</span>`;
  messageList.prepend(item);
}

function appendLog(text) {
  logBox.innerText = `${new Date().toLocaleTimeString()} - ${text}\n${logBox.innerText}`;
}

function updateStatus(text) {
  statusText.innerText = text;
}

function ensureSocket() {
  const url = serverUrlInput.value.trim();
  if (!url) {
    updateStatus('Ingresa la URL del servidor');
    throw new Error('Servidor no configurado');
  }

  if (!socket) {
    socket = io(url, {
      transports: ['websocket'],
      autoConnect: false,
    });

    socket.on('connect', () => {
      updateStatus('Conectado');
      appendLog(`Conectado a ${url}`);
      socket.emit('showData');
    });

    socket.on('disconnect', (reason) => {
      updateStatus('Desconectado');
      appendLog(`Desconectado: ${reason}`);
    });

    socket.on('connect_error', (error) => {
      updateStatus('Error de conexión');
      appendLog(`Error de conexión: ${error.message || error}`);
    });

    socket.on('serialData', (payload) => {
      appendMessage('Serial data', JSON.stringify(payload, null, 2));
      appendLog('Datos serial recibidos');
    });

    socket.on('allData', (data) => {
      appendMessage('DB datos', JSON.stringify(data.slice(-10), null, 2));
      appendLog('Carga inicial de DB completa');
    });

    socket.on('portStatus', (connected) => {
      appendLog(`Puerto serial: ${connected ? 'Conectado' : 'No conectado'}`);
    });

    socket.on('serialError', (message) => {
      appendLog(`Error serial: ${message}`);
      updateStatus('Error serial');
    });

    socket.on('serverStopped', (message) => {
      appendLog(message);
      updateStatus('Servidor detenido');
    });
  }

  if (!socket.connected) {
    socket.connect();
  }

  return socket;
}

function connectToServer() {
  try {
    const url = serverUrlInput.value.trim();
    if (!url) {
      updateStatus('Ingresa la URL del servidor');
      return;
    }

    appendLog(`Intentando conectar a ${url}`);
    updateStatus('Conectando...');
    ensureSocket();
  } catch (error) {
    appendLog(error.message);
  }
}

function connectSerial() {
  try {
    const socketInstance = ensureSocket();
    let port = serialPortInput.value.trim();
    const baudRate = parseInt(baudRateInput.value.trim(), 10) || 9600;

    if (!port) {
      port = portSelect.value;
    }

    if (!port) {
      appendLog('Ingresa el puerto serial antes de conectar');
      updateStatus('Puerto serial requerido');
      return;
    }

    appendLog(`Solicitando conexión serial a ${port} @ ${baudRate}`);
    socketInstance.emit('connectSerial', { port, baudRate });
  } catch (error) {
    appendLog(error.message);
  }
}

function loadDbData() {
  if (!socket || !socket.connected) {
    appendLog('No conectado al servidor.');
    updateStatus('No conectado');
    return;
  }
  socket.emit('showData');
  appendLog('Solicitud: cargar DB');
}

async function loadPorts() {
  try {
    const response = await fetch('/ports');
    const ports = await response.json();
    portSelect.innerHTML = '';
    const fallbackOption = document.createElement('option');
    fallbackOption.value = '';
    fallbackOption.textContent = 'Selecciona un puerto o escribe uno';
    portSelect.appendChild(fallbackOption);

    ports.forEach((port) => {
      const option = document.createElement('option');
      option.value = port.path || port.comName || port.friendlyName || '';
      option.textContent = `${option.value} ${port.manufacturer ? `(${port.manufacturer})` : ''}`;
      portSelect.appendChild(option);
    });
  } catch (error) {
    appendLog('No se pudieron listar puertos: ' + error.message);
  }
}

function stopServer() {
  if (!socket || !socket.connected) {
    appendLog('No conectado al servidor.');
    updateStatus('No conectado');
    return;
  }
  socket.emit('stopServer');
}

function clearContent() {
  messageList.innerHTML = '';
  logBox.innerText = '';
  appendLog('Contenido limpio');
}

connectButton.addEventListener('click', connectToServer);
connectSerialButton.addEventListener('click', connectSerial);
loadDbButton.addEventListener('click', loadDbData);
stopButton.addEventListener('click', stopServer);
clearButton.addEventListener('click', clearContent);

window.addEventListener('load', async () => {
  serverUrlInput.value = 'http://localhost:10000';
  appendLog('App lista. Ingresa la URL del servidor para comenzar.');
  await loadPorts();
});
