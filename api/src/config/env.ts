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
    better_auth_secret: getEnvValue('BETTER_AUTH_SECRET'),
    better_auth_url: getEnvValue('BETTER_AUTH_URL', 'http://localhost:5000'),
    // Public URL of this API; SSLCommerz posts its callbacks here.
    server_url: getEnvValue('SERVER_URL', 'http://localhost:5000'),
    sslcommerz_store_id: getEnvValue('SSLCOMMERZ_STORE_ID'),
    sslcommerz_store_pass: getEnvValue('SSLCOMMERZ_STORE_PASS'),
    sslcommerz_is_live: getEnvValue('SSLCOMMERZ_IS_LIVE', 'false') === 'true',
};

for (const [name, value] of [
    ['MONGODB_URL', env.mongodb_url],
    ['BETTER_AUTH_SECRET', env.better_auth_secret],
] as const) {
    if (!value) {
        console.error(`Missing ${name} in api/.env (see .env.example).`);
        process.exit(1);
    }
}
