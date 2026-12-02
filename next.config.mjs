/** @type {import('next').NextConfig} */
const nextConfig = {
  async redirects() {
    return [
      {
        source: "/beauty-profile",
        destination: "/my-beauty-profile",
        permanent: false,
      },
    ];
  },
};

export default nextConfig;
