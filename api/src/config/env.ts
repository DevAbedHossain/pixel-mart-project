import 'dotenv/config';

const getEnvValue = (key: string, fallback = ''): string => {
    const value = process.env[key];
    return value && value.trim() !== '' ? value : fallback;
};

export const env = {
    port: Number(getEnvValue('PORT', '5000')),
    // Vercel deployments always count as production (HTTPS, cross-site cookies).
    is_production: getEnvValue('NODE_ENV') === 'production' || Boolean(process.env.VERCEL),

    // Database
    mongodb_url: getEnvValue('MONGODB_URL'),
    db_name: getEnvValue('DB_NAME', 'pixelmartDB'),

    // URLs: the Next.js client and this API (SSLCommerz posts its callbacks here)
    client_origin: getEnvValue('CLIENT_ORIGIN', 'http://localhost:3000'),
    server_url: getEnvValue('SERVER_URL', 'http://localhost:5000'),

    // Better Auth
    better_auth_secret: getEnvValue('BETTER_AUTH_SECRET'),
    better_auth_url: getEnvValue('BETTER_AUTH_URL', 'http://localhost:5000'),
    google_client_id: getEnvValue('GOOGLE_CLIENT_ID'),
    google_client_secret: getEnvValue('GOOGLE_CLIENT_SECRET'),

    // SSLCommerz (same variable names as the railway reference project)
    sslcommerz_store_id: getEnvValue('SSLCOMMERCE_STORE_ID'),
    sslcommerz_store_pass: getEnvValue('SSLCOMMERCE_STORE_PASS'),
    sslcommerz_is_live: getEnvValue('SSLCOMMERCE_STORE_IS_LIVE', 'false') === 'true',

    // Gemini (AI product assistant). Without a key the assistant answers 503 and the rest of the API works.
    gemini_api_key: getEnvValue('GEMINI_API_KEY'),
    gemini_model: getEnvValue('GEMINI_MODEL', 'gemini-3.8-flash'),
    // Used when the main model is overloaded, out of quota or too slow. Empty turns the backup off.
    gemini_fallback_model: getEnvValue('GEMINI_FALLBACK_MODEL', 'gemini-flash-lite-latest'),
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
