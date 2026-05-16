# Guia de Migração: Replit → Hostinger VPS

> **Aplicação:** Imobit - Plataforma imobiliária com IA  
> **Destino:** Hostinger VPS KVM2  
> **Domínio:** imobitc.com

---

## Pré-requisitos

- VPS KVM2 da Hostinger com Ubuntu 22.04 LTS
- Acesso SSH ao VPS
- Código da aplicação (repositório Git ou ficheiros locais)
- Todas as chaves API (OpenAI, WhatsApp, Stripe, etc.)
- Base de dados Neon PostgreSQL (já existente ou criar nova em [neon.tech](https://neon.tech))

---

## Passo 1 — Obter credenciais SSH no painel Hostinger

1. Entra em [hpanel.hostinger.com](https://hpanel.hostinger.com)
2. No menu lateral clica em **VPS** → seleciona o teu VPS KVM2
3. Vai ao separador **Visão Geral** e copia o **endereço IP** do VPS
4. Clica em **Gerir** → **Acesso SSH**
5. O utilizador padrão é `root` e a password foi enviada por email na compra
6. Podes também adicionar a tua chave SSH pública para acesso sem password

**Ligar via SSH:**
```bash
ssh root@IP_DO_VPS
```

---

## Passo 2 — Copiar o código para o VPS

Tens duas opções:

### Opção A — Via Git (recomendado)

1. Cria um repositório privado no GitHub com o código
2. No VPS, executa:
```bash
git clone https://github.com/SEU_USUARIO/imobit.git /var/www/imobit
```

### Opção B — Via SCP (desde o teu computador)

No teu computador local (não no VPS), executa:
```bash
# Criar a pasta no VPS primeiro
ssh root@IP_DO_VPS "mkdir -p /var/www/imobit"

# Copiar todos os ficheiros (excluindo node_modules e dist)
rsync -avz --exclude='node_modules' --exclude='dist' --exclude='.git' \
  ./ root@IP_DO_VPS:/var/www/imobit/
```

---

## Passo 3 — Executar o script de deploy

Com o código já no VPS, executa:

```bash
ssh root@IP_DO_VPS
cd /var/www/imobit
chmod +x deploy-hostinger.sh
bash deploy-hostinger.sh
```

O script vai instalar automaticamente:
- Node.js 20 LTS
- npm e PM2
- Nginx
- Certbot (SSL)
- Dependências npm
- Fazer o build da aplicação

---

## Passo 4 — Preencher as variáveis de ambiente

O script cria um ficheiro `.env` em `/var/www/imobit/.env`.  
**Este é o passo mais importante** — sem as chaves corretas a app não funciona.

```bash
nano /var/www/imobit/.env
```

### Variáveis obrigatórias para funcionar:

| Variável | Como obter |
|----------|-----------|
| `DATABASE_URL` | Neon.tech → Project → Connection String |
| `SESSION_SECRET` | Gera com: `openssl rand -base64 32` |
| `OPENAI_API_KEY` | [platform.openai.com/api-keys](https://platform.openai.com/api-keys) |
| `IMOBIT_BASE_URL` | `https://imobitc.com` |

### Variáveis para funcionalidades específicas:

| Variável | Funcionalidade |
|----------|---------------|
| `FACEBOOK_PAGE_ACCESS_TOKEN` | Posts automáticos Facebook |
| `WHATSAPP_ACCESS_TOKEN` + `WHATSAPP_PHONE_NUMBER_ID` | Caique IA WhatsApp |
| `STRIPE_SECRET_KEY` + `STRIPE_PUBLISHABLE_KEY` | Pagamentos franquia |
| `PERPLEXITY_API_KEY` | Blog automático |

### Base de dados (Neon PostgreSQL)

A base de dados Neon já existe e tem todos os dados.  
Copia a string de ligação em [neon.tech](https://neon.tech):
1. Entra no teu projeto Neon
2. Clica em **Connection Details**
3. Copia a **Connection string** completa
4. Cola em `DATABASE_URL` no `.env`

**Exemplo de formato:**
```
DATABASE_URL=postgresql://nome:password@ep-xxx.eu-west-2.aws.neon.tech/neondb?sslmode=require
```

Após editar o .env, reinicia a aplicação:
```bash
pm2 restart imobit
```

---

## Passo 5 — Configurar o DNS do imobitc.com

Para apontar o domínio para o VPS:

1. Entra no painel onde tens o domínio `imobitc.com` registado
2. Vai às **configurações DNS**
3. Cria/edita os seguintes registos:

| Tipo | Nome | Valor | TTL |
|------|------|-------|-----|
| A | @ | IP_DO_VPS | 3600 |
| A | www | IP_DO_VPS | 3600 |

> O IP do VPS encontras-se no painel Hostinger → VPS → Visão Geral

**Nota:** A propagação DNS pode demorar entre 15 minutos e 48 horas.

---

## Passo 6 — Configurar SSL (HTTPS)

Após o DNS propagar (verifica em [dnschecker.org](https://dnschecker.org)):

```bash
certbot --nginx -d imobitc.com -d www.imobitc.com
```

Segue as instruções, fornece o teu email e aceita os termos.  
O certificado renova automaticamente a cada 90 dias.

---

## Passo 7 — Configurar o webhook do Stripe

Após o site estar online com HTTPS:

1. Entra em [dashboard.stripe.com](https://dashboard.stripe.com)
2. Vai a **Developers** → **Webhooks** → **Add endpoint**
3. URL do endpoint: `https://imobitc.com/api/stripe/webhook`
4. Seleciona eventos: `checkout.session.completed`, `customer.subscription.*`
5. Copia o **Signing secret** (começa com `whsec_`)
6. Adiciona ao `.env`:
   ```
   STRIPE_WEBHOOK_SECRET=whsec_...
   ```
7. Reinicia: `pm2 restart imobit`

---

## Passo 8 — Verificar que a aplicação está online

```bash
# Ver estado da app
pm2 status

# Ver logs em tempo real
pm2 logs imobit

# Testar resposta do servidor
curl http://localhost:5000/api/health

# Ver logs de erros
pm2 logs imobit --err
```

**Verificação no browser:**
- Abre `https://imobitc.com` — deve mostrar a landing page
- Abre `https://imobitc.com/dashboard` — deve pedir login

---

## Comandos úteis no VPS

```bash
# Restart da aplicação
pm2 restart imobit

# Parar a aplicação
pm2 stop imobit

# Ver logs
pm2 logs imobit
pm2 logs imobit --lines 100

# Ver logs do Nginx
tail -f /var/log/nginx/error.log
tail -f /var/log/nginx/access.log

# Atualizar o código (se usares Git)
cd /var/www/imobit
git pull
npm install
npm run build
pm2 restart imobit

# Ver uso de recursos
pm2 monit
htop
```

---

## Notas importantes sobre a migração

### Autenticação (Login com Replit)

A aplicação usa o sistema de login do Replit (Replit OIDC). No VPS, este sistema **não funciona** porque o Replit é o fornecedor de identidade.

**Opções:**
1. **Recomendado:** Manter a app no Replit hospedada e usar apenas o VPS para o domínio personalizado via proxy reverso — isto mantém toda a autenticação a funcionar.
2. **Alternativa:** Implementar autenticação própria (Google OAuth, email/password) — requer desenvolvimento adicional.

> O portal do franqueado (`/franqueado`) tem autenticação própria (email + password) e funciona normalmente no VPS.

### Object Storage (imagens)

A Replit Object Storage não está disponível no VPS.  
As imagens do blog já estão em `attached_assets/stock_images/` e funcionam normalmente.  
Para upload de imagens de imóveis no VPS, os ficheiros ficam guardados localmente em disco.

### Variáveis Replit-específicas

As seguintes variáveis são específicas do Replit e não existem no VPS — **deixa-as vazias:**
- `REPL_ID`, `REPL_IDENTITY`, `REPLIT_DOMAINS`, `REPLIT_DEPLOYMENT`
- `DEFAULT_OBJECT_STORAGE_BUCKET_ID`, `PRIVATE_OBJECT_DIR`, `PUBLIC_OBJECT_SEARCH_PATHS`

---

## Resolução de problemas comuns

### App não arranca
```bash
pm2 logs imobit --err
cat /var/log/imobit/error.log
```
Verifica se o `.env` tem o `DATABASE_URL` correto.

### Nginx erro 502 Bad Gateway
```bash
pm2 status              # Verificar se a app está running
pm2 restart imobit      # Reiniciar se necessário
systemctl status nginx  # Verificar Nginx
```

### Erro de base de dados
Verifica a `DATABASE_URL` no `.env` e testa a ligação:
```bash
node -e "const {Pool} = require('@neondatabase/serverless'); const p = new Pool({connectionString: process.env.DATABASE_URL}); p.query('SELECT 1').then(r => console.log('OK')).catch(console.error)" 
```

### SSL não funciona
```bash
certbot renew --dry-run    # Testar renovação
nginx -t                   # Verificar configuração Nginx
systemctl reload nginx     # Recarregar Nginx
```

---

## Estrutura de ficheiros no VPS

```
/var/www/imobit/          ← Código da aplicação
├── dist/                 ← Build gerado pelo npm run build
├── attached_assets/      ← Imagens e assets estáticos
├── .env                  ← Variáveis de ambiente (NUNCA commitar no Git)
├── ecosystem.config.js   ← Configuração PM2
└── package.json

/var/log/imobit/          ← Logs da aplicação
├── out.log               ← Logs normais
└── error.log             ← Logs de erro

/etc/nginx/sites-available/imobit  ← Configuração Nginx
```
