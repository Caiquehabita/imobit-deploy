module.exports = {
  apps: [{
    name: 'imobit',
    script: 'dist/index.js',
    cwd: '/var/www/imobit',
    instances: 1,
    autorestart: true,
    watch: false,
    max_memory_restart: '1G',
    env_file: '/var/www/imobit/.env',
    env: {
      NODE_ENV: 'production',
      PORT: 5000
    },
    error_file: '/var/log/imobit/error.log',
    out_file: '/var/log/imobit/out.log',
    log_date_format: 'YYYY-MM-DD HH:mm:ss',
    merge_logs: true
  }]
};
