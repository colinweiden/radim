export function errorHandler(err, req, res, next) {
  console.error('Error:', err);

  // Validation errors
  if (err.validation) {
    return res.status(400).json({ 
      error: 'Validation error',
      details: err.validation 
    });
  }

  // Database errors
  if (err.message?.includes('UNIQUE constraint failed')) {
    return res.status(409).json({ 
      error: 'Resource already exists' 
    });
  }

  if (err.message?.includes('FOREIGN KEY constraint failed')) {
    return res.status(400).json({ 
      error: 'Invalid reference to related resource' 
    });
  }

  // Default error
  res.status(err.status || 500).json({ 
    error: err.message || 'Internal server error',
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
  });
}
