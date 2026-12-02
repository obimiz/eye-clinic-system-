const notFound = (req, res) => res.status(404).json({ message: `Route not found: ${req.method} ${req.originalUrl}` });

const errorHandler = (error, req, res, next) => {
  if (res.headersSent) return next(error);
  const status = error.status || error.statusCode || 500;
  const response = { message: status === 500 ? "Internal server error" : error.message };
  if (process.env.NODE_ENV !== "production" && status === 500) response.error = error.message;
  res.status(status).json(response);
};

export { errorHandler, notFound };
