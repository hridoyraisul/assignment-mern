function parsePagination(query) {
  const page = query.page === undefined ? 1 : Number(query.page);
  const requestedLimit = query.limit === undefined ? 10 : Number(query.limit);

  if (
    !Number.isSafeInteger(page) ||
    page < 1 ||
    !Number.isSafeInteger(requestedLimit) ||
    requestedLimit < 1
  ) {
    const error = new Error("Page and limit must be positive integers");
    error.status = 400;
    throw error;
  }

  const limit = Math.min(requestedLimit, 100);
  const skip = (page - 1) * limit;
  if (!Number.isSafeInteger(skip)) {
    const error = new Error("Page is out of range");
    error.status = 400;
    throw error;
  }

  return { page, limit, skip };
}

async function findPage(model, filter, pagination, projection) {
  const sort = { createdAt: -1, _id: -1 };
  const [items, total] = await Promise.all([
    model.find(filter, projection)
      .sort(sort)
      .skip(pagination.skip)
      .limit(pagination.limit)
      .lean(),
    model.countDocuments(filter)
  ]);

  return {
    items,
    pagination: {
      page: pagination.page,
      limit: pagination.limit,
      total,
      pages: Math.ceil(total / pagination.limit)
    }
  };
}

module.exports = { findPage, parsePagination };
