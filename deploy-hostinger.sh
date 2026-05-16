#!/bin/bash
set -e

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

info()    { echo -e "${GREEN}[INFO]${NC} $1"; }
warn()    { echo -e "${YELLOW}[WARN]${NC} $1"; }
error()   { echo -e "${RED}[ERROR]${NC} $1"; exit 1; }

APP_DIR="/var/www/imobit"
APP_USER="imobit"
DOMAIN="imobitc.com"
PORT=5000

info "=== Imobit - Deploy para Hostinger VPS ==="
echo ""

# ─── 1. Verificar root ───────────────────────────────────────────────────────
if [ "$EUID" -ne 0 ]; then
  error "Corre este script como root: sudo bash deploy-hostinger.sh"
fi

# ─── 2. Atualizar sistema ────────────────────────────────────────────────────
info "Atualizando pacotes do sistema..."
apt-get update -y && apt-get upgrade -y

# ─── 3. Instalar dependências base ───────────────────────────────────────────
info "Instalando dependências base..."
apt-get install -y curl git nginx certbot python3-certbot-nginx ufw build-essential

# ─── 4. Instalar Node.js 20 LTS ──────────────────────────────────────────────
info "Instalando Node.js 20 LTS..."
if ! command -v node &>/dev/null || [[ "$(node -v)" != v20* ]]; then
  curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
  apt-get install -y nodejs
fi
info "Node: $(node -v) | npm: $(npm -v)"

# ─── 5. Instalar PM2 ─────────────────────────────────────────────────────────
info "Instalando PM2..."
npm install -g pm2

# ─── 6. Criar utilizador da aplicação ────────────────────────────────────────
info "Criando utilizador '$APP_USER'..."
if ! id "$APP_USER" &>/dev/null; then
  useradd -m -s /bin/bash "$APP_USER"
fi

# ─── 7. Criar directório da aplicação ────────────────────────────────────────
info "Criando directório $APP_DIR..."
mkdir -p "$APP_DIR"

# ─── 8. Copiar código ────────────────────────────────────────────────────────
info "Copiando ficheiros da aplicação..."
echo ""
warn "Tens duas opções para copiar o código:"
echo ""
echo "  OPÇÃO A - Via Git (recomendado):"
echo "    git clone https://github.com/SEU_USUARIO/imobit.git $APP_DIR"
echo ""
echo "  OPÇÃO B - Via SCP (desde o teu computador local):"
echo "    scp -r ./imobit/* root@IP_DO_VPS:$APP_DIR/"
echo ""
echo "  Após copiar o código, volta a correr este script ou continua manualmente."
echo ""

if [ ! -f "$APP_DIR/package.json" ]; then
  warn "Código não encontrado em $APP_DIR/package.json"
  warn "Copia o código primeiro (ver opções acima) e depois corre: bash deploy-hostinger.sh --skip-copy"
  echo ""
  read -p "O código já está em $APP_DIR? (s/n): " CODE_READY
  if [[ "$CODE_READY" != "s" && "$CODE_READY" != "S" ]]; then
    warn "Script pausado. Copia o código e volta a correr."
    exit 0
  fi
fi

# ─── 9. Criar ficheiro .env ───────────────────────────────────────────────────
info "Criando ficheiro .env em $APP_DIR/.env..."
if [ ! -f "$APP_DIR/.env" ]; then
  cp "$APP_DIR/.env.example" "$APP_DIR/.env" 2>/dev/null || cat > "$APP_DIR/.env" << 'ENVEOF'
# ============================================================
# IMOBIT - VARIÁVEIS DE AMBIENTE PARA PRODUÇÃO
# Edita este ficheiro com os teus valores reais
# ============================================================

NODE_ENV=production
PORT=5000

# URL pública da aplicação (sem barra no final)
IMOBIT_BASE_URL=https://imobitc.com

# Base de dados PostgreSQL (Neon)
DATABASE_URL=postgresql://USER:PASSWORD@HOST/DATABASE?sslmode=require

# Autenticação de sessão (gera um valor aleatório longo)
SESSION_SECRET=SUBSTITUI_POR_UMA_STRING_ALEATORIA_LONGA_32_CHARS

# OpenAI (para Caique IA, blog, social posts)
OPENAI_API_KEY=sk-...

# Perplexity (para blog automático)
PERPLEXITY_API_KEY=pplx-...

# Facebook / Meta
FACEBOOK_PAGE_ID=
FACEBOOK_PAGE_ACCESS_TOKEN=
META_ACCESS_TOKEN=
FB_PAGE_TOKEN=

# WhatsApp Business API
WHATSAPP_ACCESS_TOKEN=
WHATSAPP_PHONE_NUMBER_ID=
WHATSAPP_BUSINESS_NUMBER=351910603386
WHATSAPP_PHONE_ID=
WHATSAPP_BUSINESS_TOKEN=
WHATSAPP_BUSINESS_PHONE_ID=
WHATSAPP_PRODUCT_ID=

# Instagram Business
INSTAGRAM_BUSINESS_ACCOUNT_ID=
INSTAGRAM_BUSINESS_ID=
INSTAGRAM_BUSINESS_TOKEN=

# Stripe (pagamentos franquia)
STRIPE_SECRET_KEY=sk_live_...
STRIPE_PUBLISHABLE_KEY=pk_live_...
STRIPE_WEBHOOK_SECRET=whsec_...

# RapidAPI
RAPIDAPI_KEY=
RAPIDAPI_HOST=
RAPIDAPI_GEOCODE_HOST=address-validation.p.rapidapi.com
RAPIDAPI_PROPERTY_HOST=
RAPIDAPI_WHATSAPP_HOST=

# Chatfuel (bot Messenger)
CHATFUEL_BOT_ID=
CHATFUEL_TOKEN=
CHATFUEL_DAILY_TOKEN=

# ScraperAPI (importação de imóveis)
SCRAPER_API_KEY=

# Idealista
IDEALISTA_API_KEY=

# Email (opcional)
EMAIL_USER=
EMAIL_PASS=
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=
SMTP_PASS=

# Seed token (para scripts de seed)
SEED_TOKEN=
ENVEOF
  info "Ficheiro .env criado. EDITA-O com os teus valores reais antes de continuar!"
  echo ""
  read -p "Pressiona ENTER após editar o .env para continuar..."
fi

# ─── 10. Instalar dependências npm ───────────────────────────────────────────
info "Instalando dependências npm..."
cd "$APP_DIR"
npm install --production=false

# ─── 11. Build da aplicação ──────────────────────────────────────────────────
info "Fazendo build da aplicação..."
cd "$APP_DIR"
npm run build

# ─── 12. Permissões ──────────────────────────────────────────────────────────
info "Configurando permissões..."
chown -R "$APP_USER":"$APP_USER" "$APP_DIR"

# ─── 13. Criar ecosystem.config.js para PM2 ──────────────────────────────────
info "Criando ecosystem.config.js para PM2..."
cat > "$APP_DIR/ecosystem.config.js" << ECOSYSEOF
module.exports = {
  apps: [{
    name: 'imobit',
    script: 'dist/index.js',
    cwd: '$APP_DIR',
    instances: 1,
    autorestart: true,
    watch: false,
    max_memory_restart: '1G',
    env_file: '$APP_DIR/.env',
    env: {
      NODE_ENV: 'production',
      PORT: $PORT
    },
    error_file: '/var/log/imobit/error.log',
    out_file: '/var/log/imobit/out.log',
    log_date_format: 'YYYY-MM-DD HH:mm:ss',
    merge_logs: true
  }]
};
ECOSYSEOF

# ─── 14. Criar directório de logs ────────────────────────────────────────────
mkdir -p /var/log/imobit
chown -R "$APP_USER":"$APP_USER" /var/log/imobit

# ─── 15. Iniciar aplicação com PM2 ───────────────────────────────────────────
info "Iniciando aplicação com PM2..."
su - "$APP_USER" -c "cd $APP_DIR && pm2 start ecosystem.config.js"
su - "$APP_USER" -c "pm2 save"

# Configurar PM2 para arrancar no boot
pm2 startup systemd -u "$APP_USER" --hp "/home/$APP_USER" | tail -1 | bash

# ─── 16. Configurar Firewall (UFW) ───────────────────────────────────────────
info "Configurando firewall..."
ufw allow 22/tcp    # SSH
ufw allow 80/tcp    # HTTP
ufw allow 443/tcp   # HTTPS
ufw --force enable

# ─── 17. Configurar Nginx ────────────────────────────────────────────────────
info "Configurando Nginx como reverse proxy..."
cat > /etc/nginx/sites-available/imobit << NGINXEOF
server {
    listen 80;
    listen [::]:80;
    server_name $DOMAIN www.$DOMAIN;

    client_max_body_size 50M;

    # Gzip
    gzip on;
    gzip_types text/plain text/css application/json application/javascript text/xml application/xml application/xml+rss text/javascript;

    # Security headers
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header Referrer-Policy "no-referrer-when-downgrade" always;

    location / {
        proxy_pass http://127.0.0.1:$PORT;
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_cache_bypass \$http_upgrade;
        proxy_read_timeout 300s;
        proxy_connect_timeout 75s;
    }

    # WebSockets
    location /ws {
        proxy_pass http://127.0.0.1:$PORT;
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection "Upgrade";
        proxy_set_header Host \$host;
    }
}
NGINXEOF

# Ativar site e remover default
ln -sf /etc/nginx/sites-available/imobit /etc/nginx/sites-enabled/imobit
rm -f /etc/nginx/sites-enabled/default

nginx -t && systemctl reload nginx
info "Nginx configurado!"

# ─── 18. SSL com Certbot ─────────────────────────────────────────────────────
info "Configurando SSL com Certbot..."
echo ""
warn "Para configurar SSL, o DNS do domínio $DOMAIN deve já apontar para este VPS."
read -p "O DNS já está configurado? (s/n): " DNS_READY

if [[ "$DNS_READY" == "s" || "$DNS_READY" == "S" ]]; then
  certbot --nginx -d "$DOMAIN" -d "www.$DOMAIN" \
    --non-interactive --agree-tos --redirect \
    --email "admin@$DOMAIN" || warn "Certbot falhou. Verifica o DNS e tenta manualmente: certbot --nginx -d $DOMAIN"
  info "SSL configurado! Renovação automática ativa."
else
  warn "SSL não configurado. Após configurar o DNS, corre:"
  echo "  certbot --nginx -d $DOMAIN -d www.$DOMAIN"
fi

# ─── 19. Verificação final ───────────────────────────────────────────────────
echo ""
info "=== Deploy concluído! ==="
echo ""
info "Estado da aplicação PM2:"
su - "$APP_USER" -c "pm2 status"
echo ""
info "Teste rápido:"
sleep 3
curl -s -o /dev/null -w "HTTP Status: %{http_code}\n" http://127.0.0.1:$PORT/api/health || warn "App ainda a arrancar..."
echo ""
info "Logs em tempo real: pm2 logs imobit"
info "Restart app:        pm2 restart imobit"
info "Parar app:          pm2 stop imobit"
echo ""
info "Site: https://$DOMAIN"
