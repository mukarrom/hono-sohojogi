import { env } from './env';

const config = {
  nodeEnv: env.NODE_ENV,
  port: env.PORT,
  isProduction: env.NODE_ENV === 'production',
  isDevelopment: env.NODE_ENV === 'development',

  databaseUrl: env.DATABASE_URL,
  redisUrl: env.REDIS_URL,

  jwt: {
    accessSecret: env.JWT_ACCESS_SECRET,
    refreshSecret: env.JWT_REFRESH_SECRET,
    accessExpiresIn: env.JWT_ACCESS_EXPIRES_IN,
    refreshExpiresIn: env.JWT_REFRESH_EXPIRES_IN,
  },

  corsOrigins: env.CORS_ORIGINS
    ? env.CORS_ORIGINS.split(',').map((o) => o.trim())
    : [],

  cloudinary: {
    cloudName: env.CLOUDINARY_CLOUD_NAME,
    apiKey: env.CLOUDINARY_API_KEY,
    apiSecret: env.CLOUDINARY_API_SECRET,
  },

  r2: {
    accountId: env.R2_ACCOUNT_ID,
    accessKeyId: env.R2_ACCESS_KEY_ID,
    secretAccessKey: env.R2_SECRET_ACCESS_KEY,
    bucketName: env.R2_BUCKET_NAME,
  },

  sms: {
    apiKey: env.SMS_API_KEY,
    senderId: env.SMS_SENDER_ID,
  },

  superAdminMobile: env.SUPER_ADMIN_MOBILE,

  sslcommerz: {
    storeId: env.SSLCOMMERZ_STORE_ID ?? '',
    storePass: env.SSLCOMMERZ_STORE_PASS ?? '',
    baseUrl: env.SSLCOMMERZ_BASE_URL ?? '',
  },

  bkash: {
    appKey: env.BKASH_APP_KEY ?? '',
    appSecret: env.BKASH_APP_SECRET ?? '',
    username: env.BKASH_USERNAME ?? '',
    password: env.BKASH_PASSWORD ?? '',
    baseUrl: env.BKASH_BASE_URL ?? '',
  },

  agora: {
    appId: env.AGORA_APP_ID ?? '',
    appCertificate: env.AGORA_APP_CERTIFICATE ?? '',
  },

  fcm: {
    projectId: env.FCM_PROJECT_ID ?? '',
    privateKey: env.FCM_PRIVATE_KEY ?? '',
    clientEmail: env.FCM_CLIENT_EMAIL ?? '',
  },
} as const;

export default config;
