/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: {
    remotePatterns: [
      // 后端 dev server · port 必须显式写,否则只允许默认 80
      { protocol: "http", hostname: "localhost", port: "8000", pathname: "/output/**" },
      { protocol: "http", hostname: "127.0.0.1", port: "8000", pathname: "/output/**" },
      { protocol: "http", hostname: "localhost" },
      { protocol: "https", hostname: "**" },
    ],
  },
};

export default nextConfig;
