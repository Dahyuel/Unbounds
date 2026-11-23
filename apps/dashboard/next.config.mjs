import { config } from 'dotenv';
config({path:'../../.env',quiet:true});
const api = process.env.PLATFORM_API_URL;
export default {
  agentRules:false,
  poweredByHeader:false,
  async rewrites() {
    return api ? [{source:'/api/:path*',destination: new URL('/api/:path*',api).href}] : [];
  },
};



