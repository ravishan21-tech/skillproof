require('dotenv').config();

module.exports = {
  port: process.env.PORT || 3001,
  jwtSecret: process.env.JWT_SECRET || 'skillproof_jwt_secret_change_in_production',
  jwtExpiry: process.env.JWT_EXPIRY || '7d',
  flaskUrl: process.env.FLASK_URL || 'http://localhost:5001',
  githubToken: process.env.GITHUB_TOKEN || '',
  env: process.env.NODE_ENV || 'development',
  db: {
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'skillproof',
    port: parseInt(process.env.DB_PORT) || 3306,
    connectionLimit: 10,
    waitForConnections: true,
    queueLimit: 0
  }
};
