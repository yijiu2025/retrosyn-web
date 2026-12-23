const APP_CONFIG = {
  name: 'RetroSyn',
  apiPrefix: import.meta.env.VITE_API_PREFIX || '/api/retrosyn/v1',
  defaultServerUrl: import.meta.env.VITE_DEFAULT_SERVER_URL || 'http://127.0.0.1:3000'
};

export { APP_CONFIG };
export default APP_CONFIG;
