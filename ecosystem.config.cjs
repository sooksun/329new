module.exports = {
  apps: [
    {
      name: "sports-329new",
      cwd: "/DATA/AppData/www/329new",
      script: "npm",
      args: "start",
      instances: 1,
      exec_mode: "fork",
      autorestart: true,
      max_memory_restart: "512M",
      env: {
        NODE_ENV: "production",
        PORT: 3000,
        TZ: "Asia/Bangkok",
      },
    },
  ],
};
