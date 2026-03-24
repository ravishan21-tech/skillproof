const app = require('./app');
const { port } = require('./config/config');

app.listen(port, () => {
  console.log(`
╔═══════════════════════════════════╗
║   🚀 Skillproof Backend Running   ║
║   Port: ${port}                       ║
║   Mode: ${process.env.NODE_ENV || 'development'}               ║
╚═══════════════════════════════════╝
  `);
});
