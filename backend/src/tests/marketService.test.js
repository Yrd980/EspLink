const { caseCard, parsePage, releaseSummary } = require('../services/marketService');

describe('marketService', () => {
  test('clamps cursor pagination to the first-slice default and max limits', () => {
    expect(parsePage({})).toEqual({ limit: 20, cursor: null });
    expect(parsePage({ limit: '200', cursor: '9' })).toEqual({ limit: 50, cursor: 9 });
    expect(parsePage({ limit: '-1', cursor: '-2' })).toEqual({ limit: 1, cursor: null });
  });

  test('projects case cards without firmware artifact fields', () => {
    const card = caseCard({
      id: 1,
      slug: 'hello',
      name: 'Hello',
      summary: 'Starter',
      description: 'long text',
      cover_url: 'https://example.test/cover.png',
      difficulty: 'starter',
      artifact_url: 'must-not-leak',
      sha256: 'must-not-leak',
    }, ['esplink-v1']);

    expect(card).toEqual({
      id: 1,
      slug: 'hello',
      name: 'Hello',
      summary: 'Starter',
      cover_url: 'https://example.test/cover.png',
      difficulty: 'starter',
      supported_board_types: ['esplink-v1'],
    });
  });

  test('summarizes only active firmware release identity', () => {
    expect(releaseSummary({ firmware_release: { id: 3, board_type: 'esplink-v1', version: '1.0.6', channel: 'stable', is_active: true, artifact_url: 'hidden' } })).toEqual({
      id: 3,
      board_type: 'esplink-v1',
      version: '1.0.6',
      channel: 'stable',
    });
    expect(releaseSummary({ firmware_release: { id: 4, is_active: false } })).toBeNull();
  });
});
