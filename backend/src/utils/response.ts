const success = (data: unknown, message = 'success') => ({ code: 0, data, message });

const paginated = (list: unknown[], page: number, pageSize: number, total: number) => ({
  code: 0,
  data: { list, pagination: { page, pageSize, total } },
  message: 'success',
});

const error = (code: number, message: string, details?: unknown) => ({
  code,
  message,
  ...(details !== undefined && { details }),
});

export { success, paginated, error };
