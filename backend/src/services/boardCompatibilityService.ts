const CANONICAL_BOARD_ALIASES = new Map([
  ['esplink-v1', 'esplink-v1'],
  ['esplink_v1', 'esplink-v1'],
  ['esplink v1', 'esplink-v1'],
]);

function normalizeBoardType(boardType) {
  if (typeof boardType !== 'string') return '';
  const key = boardType.trim().toLowerCase();
  return CANONICAL_BOARD_ALIASES.get(key) || '';
}

function isKnownBoardType(boardType) {
  return normalizeBoardType(boardType) !== '';
}

function sameBoardType(left, right) {
  const normalizedLeft = normalizeBoardType(left);
  return normalizedLeft !== '' && normalizedLeft === normalizeBoardType(right);
}

function supportsBoardType(caseLike, boardType) {
  const target = normalizeBoardType(boardType);
  if (!target) return false;

  return getCaseBoardTypes(caseLike).some((item) => normalizeBoardType(item) === target);
}

function deviceSupportsCase(device, caseLike) {
  return supportsBoardType(caseLike, device?.board_type || device?.boardType);
}

function firmwareLinkMatches(link, boardType, channel = 'stable') {
  return sameBoardType(link?.board_type, boardType) && (link?.channel || 'stable') === channel;
}

function getCaseBoardTypes(caseLike: any = {}) {
  if (Array.isArray(caseLike.board_types)) {
    return caseLike.board_types.map((item) => (typeof item === 'string' ? item : item?.board_type));
  }

  if (Array.isArray(caseLike.supported_board_types)) return caseLike.supported_board_types;
  if (typeof caseLike.board_type === 'string') return [caseLike.board_type];
  return [];
}

const CANONICAL_BOARD_TYPES = ['esplink-v1'];

export {
  CANONICAL_BOARD_TYPES,
  normalizeBoardType,
  isKnownBoardType,
  sameBoardType,
  supportsBoardType,
  deviceSupportsCase,
  firmwareLinkMatches,
};

export default {
  CANONICAL_BOARD_TYPES,
  normalizeBoardType,
  isKnownBoardType,
  sameBoardType,
  supportsBoardType,
  deviceSupportsCase,
  firmwareLinkMatches,
};
