const dashboardUrl = import.meta.env.VITE_DASHBOARD_URL;

export const loginUrl = dashboardUrl
  ? new URL('/login', dashboardUrl).href
  : '/login';
