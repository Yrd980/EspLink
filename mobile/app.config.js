const fs = require('node:fs');
const path = require('node:path');

const baseConfig = require('./app.json');

function parseEnvFile(filePath) {
  if (!fs.existsSync(filePath)) {
    return {};
  }

  return fs
    .readFileSync(filePath, 'utf8')
    .split(/\r?\n/)
    .reduce((env, line) => {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) {
        return env;
      }

      const separatorIndex = trimmed.indexOf('=');
      if (separatorIndex === -1) {
        return env;
      }

      const key = trimmed.slice(0, separatorIndex).trim();
      const rawValue = trimmed.slice(separatorIndex + 1).trim();
      env[key] = rawValue.replace(/^["']|["']$/g, '');
      return env;
    }, {});
}

function localEnv() {
  const repoRoot = path.resolve(__dirname, '..');
  return {
    ...parseEnvFile(path.join(repoRoot, '.env.local')),
    ...parseEnvFile(path.join(repoRoot, 'backend', '.env')),
    ...parseEnvFile(path.join(repoRoot, 'backend', 'admin-frontend', '.env.local')),
    ...process.env,
  };
}

function normalizeBaseUrl(value) {
  return (value || '').replace(/\/+$/, '');
}

function inferApiBaseUrl(env, config) {
  const explicitApiBaseUrl = normalizeBaseUrl(env.EXPO_PUBLIC_API_BASE_URL);
  if (explicitApiBaseUrl) {
    return explicitApiBaseUrl;
  }

  const localPortUrl = env.PORT ? `http://localhost:${env.PORT}` : '';
  if (env.EXPO_OS === 'web' && localPortUrl) {
    return localPortUrl;
  }

  return normalizeBaseUrl(env.PUBLIC_BASE_URL) || localPortUrl || config.expo.extra.apiBaseUrl;
}

module.exports = () => {
  const env = localEnv();
  const apiBaseUrl = inferApiBaseUrl(env, baseConfig);

  return {
    ...baseConfig.expo,
    extra: {
      ...baseConfig.expo.extra,
      apiBaseUrl,
      authingIssuer:
        env.EXPO_PUBLIC_AUTHING_ISSUER ||
        env.VITE_AUTHING_ISSUER ||
        env.AUTHING_ISSUER ||
        baseConfig.expo.extra.authingIssuer,
      authingClientId:
        env.EXPO_PUBLIC_AUTHING_CLIENT_ID ||
        env.VITE_AUTHING_CLIENT_ID ||
        env.AUTHING_CLIENT_ID ||
        baseConfig.expo.extra.authingClientId,
    },
  };
};
