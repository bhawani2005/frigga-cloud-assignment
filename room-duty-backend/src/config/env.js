import 'dotenv/config';

export const env = {
  port: process.env.PORT || 5000,
  mongoUri: process.env.MONGODB_URI,
  jwtSecret: process.env.JWT_SECRET,
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  tz: process.env.TZ_NAME || 'Asia/Kolkata',
  firebaseServiceAccountBase64: process.env.FIREBASE_SERVICE_ACCOUNT_BASE64 || '',
};

if (!env.mongoUri || !env.jwtSecret) {
  throw new Error('Missing MONGODB_URI or JWT_SECRET. Copy .env.example to .env and fill it in.');
}
