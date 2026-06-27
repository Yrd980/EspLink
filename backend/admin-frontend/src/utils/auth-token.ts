export function extractAuthingAccessToken(input: string) {
  const trimmed = input.trim();

  if (!trimmed) {
    return null;
  }

  if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed) as { access_token?: unknown };
      return typeof parsed.access_token === 'string'
        ? parsed.access_token.trim()
        : null;
    } catch {
      return null;
    }
  }

  return trimmed;
}

export function isHeaderSafeToken(token: string) {
  return token.length > 0 && !/[\r\n]/.test(token) && !token.trim().startsWith('{');
}
