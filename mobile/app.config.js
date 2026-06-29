const fs = require('node:fs');
const os = require('node:os');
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

function inferLanHost() {
  const interfaces = os.networkInterfaces();
  const candidates = Object.values(interfaces)
    .flat()
    .filter(Boolean)
    .filter((address) => address.family === 'IPv4' && !address.internal)
    .map((address) => address.address)
    .filter((address) => !address.startsWith('169.254.'));

  return (
    candidates.find((address) => address.startsWith('192.168.')) ||
    candidates.find((address) => address.startsWith('10.')) ||
    candidates.find((address) => address.startsWith('172.')) ||
    candidates[0] ||
    ''
  );
}

function inferApiBaseUrl(env, config) {
  const explicitApiBaseUrl = normalizeBaseUrl(env.EXPO_PUBLIC_API_BASE_URL);
  if (explicitApiBaseUrl) {
    return explicitApiBaseUrl;
  }

  const backendPort = env.EXPO_PUBLIC_API_PORT || env.PORT || '8088';
  const localPortUrl = `http://localhost:${backendPort}`;
  if (env.EXPO_OS === 'web' && localPortUrl) {
    return localPortUrl;
  }

  const lanHost = env.EXPO_PUBLIC_API_HOST || inferLanHost();
  return lanHost ? `http://${lanHost}:${backendPort}` : config.expo.extra.apiBaseUrl;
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
