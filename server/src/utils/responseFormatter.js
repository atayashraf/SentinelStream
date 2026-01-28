const formatResponse = (data, meta = null) => {
  const response = {
    success: true,
    data
  };
  
  if (meta) {
    response.meta = meta;
  }
  
  return response;
};

const formatError = (error, details = null) => {
  const response = {
    success: false,
    error: {
      code: error.code || 'INTERNAL_ERROR',
      message: error.message || 'An unexpected error occurred'
    }
  };
  
  if (details) {
    response.error.details = details;
  }
  
  return response;
};

const formatPaginatedResponse = (data, page, limit, total) => {
  return formatResponse(data, {
    page,
    limit,
    total,
    totalPages: Math.ceil(total / limit)
  });
};

module.exports = {
  formatResponse,
  formatError,
  formatPaginatedResponse
};
