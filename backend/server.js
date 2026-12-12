const http = require('http');
const app = require('./app');
const env = require('./config/env');
const connectDB = require('./config/db');
const { initSocket } = require('./socket/socketHandler');

async function startServer() {
  try {
    await connectDB();

    const server = http.createServer(app);
    initSocket(server);

    server.listen(env.port, () => {
      console.log(`[NetGuard AI] Express + Socket.IO server running on http://localhost:${env.port}`);
    });
  } catch (error) {
    console.error(`[NetGuard AI] Failed to start server: ${error.message}`);
    process.exit(1);
  }
}

if (require.main === module) {
  startServer();
}

module.exports = { startServer };
