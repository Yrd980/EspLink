export type PageInfo = {
  nextCursor: string | null;
  hasNextPage: boolean;
};

export type Page<T> = {
  items: T[];
  pageInfo: PageInfo;
};

export function emptyPage<T>(): Page<T> {
  return {
    items: [],
    pageInfo: {
      nextCursor: null,
      hasNextPage: false,
    },
  };
}

