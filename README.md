# Arduino Proyecto Sensor

App de backend + web para leer datos serial desde un Arduino y transmitirlos en tiempo real a clientes móviles o navegadores.

## Características

- Lee datos del puerto serial local (por ejemplo COM3)
- Emite datos en tiempo real con Socket.io
- Guarda datos en MongoDB Atlas si se configura `MONGO_URI`
- UI web disponible desde el servidor
- Permite que otros dispositivos se conecten en tiempo real

## Configuración

1. Clona el repositorio:
   ```bash
   git clone https://github.com/luisGustaJaitaGutierrez/arduino-proyecto-sensor.git
   cd arduino-proyecto-sensor
   ```

2. Instala dependencias:
   ```bash
   npm install
   ```

3. Crea un archivo `.env` basado en `.env.example`:
   ```bash
   cp .env.example .env
   ```
   Luego coloca tu URI de MongoDB Atlas en `MONGO_URI`.

4. Conecta el Arduino y ajusta `SERIAL_PORT` si quieres auto-conexión.

## Ejecución local

Ejecuta el servidor:
```bash
node server.js
```

El servidor se inicia en `0.0.0.0:10000`, lo que permite que cualquier dispositivo en la red o con acceso a tu IP pública vea los datos en tiempo real.

## Uso móvil en tiempo real

- La app web (cliente) debe abrir la URL del servidor.
- Si usas un teléfono en la misma red local, usa `http://<IP-del-PC>:10000`.
- Si quieres que sea accesible desde Internet, expón tu PC/servidor en una IP pública o usa un túnel, y entonces otros teléfonos podrán conectarse en tiempo real.

## Notas importantes

- `0.0.0.0` hace que el servidor escuche en todas las interfaces.
- El backend seguirá leyendo datos serial del Arduino y los transmitirá vía Socket.io.
- Todos los clientes conectados verán los datos en tiempo real.
