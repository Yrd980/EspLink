# List APIs Use Cursor Pagination

Public mobile lists and Admin lists use cursor pagination instead of offset pagination. List responses use `items` and `pageInfo: { nextCursor, hasNextPage }`; cursors are opaque strings that clients pass back without parsing.

Default sorting is owned by the backend for public lists, such as `publishedAt desc` for cases and `sortOrder asc, publishedAt desc` for mall recommendations. Admin lists may expose explicit sort options, but only through OpenAPI/Zod-whitelisted fields.
