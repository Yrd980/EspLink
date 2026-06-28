import { stat, readFile } from 'node:fs/promises';
import { join, normalize, resolve, sep } from 'node:path';
import { Hono } from 'hono';
import { env } from '../../env';
import { ApiError } from '../../lib/api-error';

function resolveArtifactPath(storageKey: string) {
  const artifactRoot = resolve(env.ARTIFACT_LOCAL_DIR);
  const artifactPath = resolve(join(artifactRoot, normalize(storageKey)));

  if (artifactPath !== artifactRoot && !artifactPath.startsWith(`${artifactRoot}${sep}`)) {
    throw new ApiError(400, 'validation_failed', 'Invalid artifact storage key');
  }

  return artifactPath;
}

export const artifactRoutes = new Hono().get('/:storageKey{.+}', async (c) => {
  const storageKey = decodeURIComponent(c.req.param('storageKey'));
  const artifactPath = resolveArtifactPath(storageKey);

  let fileStat;
  try {
    fileStat = await stat(artifactPath);
  } catch {
    throw new ApiError(404, 'not_found', 'Artifact was not found');
  }

  if (!fileStat.isFile()) {
    throw new ApiError(404, 'not_found', 'Artifact was not found');
  }

  const data = await readFile(artifactPath);
  return new Response(data, {
    headers: {
      'Content-Type': 'application/octet-stream',
      'Content-Length': String(data.byteLength),
      'Cache-Control': 'private, max-age=300',
    },
  });
});
