import 'dotenv/config';

const getEnvValue = (key: string, fallback = ''): string => {
    const value = process.env[key];
    return value && value.trim() !== '' ? value : fallback;
};

export const env = {
    port: Number(getEnvValue('PORT', '5000')),
    mongodb_url: getEnvValue('MONGODB_URL'),
    db_name: getEnvValue('DB_NAME', 'pixelmartDB'),
    client_origin: getEnvValue('CLIENT_ORIGIN', 'http://localhost:5173'),
};

if (!env.mongodb_url) {
    console.error('Missing MONGODB_URL in api/.env (see .env.example).');
    process.exit(1);
}
