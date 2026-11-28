// Relative URLs: in development `ng serve` proxies /api to http://localhost:5000 (proxy.conf.json);
// in production the Angular build is served by the API itself from wwwroot.
export const environment = {
  production: true,
  apiBaseUrl: '/api/v1',
  apiUrl: '/api',
};
