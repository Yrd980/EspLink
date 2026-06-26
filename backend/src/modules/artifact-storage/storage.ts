export type ArtifactMetadata = {
  storageKey: string;
  url: string;
  checksumSha256: string;
  sizeBytes: number;
  contentType: string;
};

export interface ArtifactStorage {
  createDownloadUrl(storageKey: string): Promise<string>;
}

export class LocalArtifactStorage implements ArtifactStorage {
  constructor(private readonly publicBaseUrl: string) {}

  async createDownloadUrl(storageKey: string) {
    return `${this.publicBaseUrl.replace(/\/$/, '')}/artifacts/${encodeURIComponent(storageKey)}`;
  }
}

