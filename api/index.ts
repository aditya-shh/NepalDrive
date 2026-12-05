import app from '../server.js';

export const config = {
  maxDuration: 30,
};

// Export Express app directly for Vercel serverless execution
export default app;
