export default {
  '/api/**': {
    target: process.env.OPENF_API_TARGET ?? 'http://localhost:4000',
    changeOrigin: false,
  },
};
