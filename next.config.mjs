/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  serverExternalPackages: ["@libsql/client", "pdfkit"],
  poweredByHeader: false,
};

export default nextConfig;
