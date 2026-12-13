# C:\Users\raste\brothers_hood\local-config.ps1
# EDITA ESTE FICHEIRO COM AS TUAS KEYS REAIS ANTES DE CORRER OS SCRIPTS
#
# PARA SUPABASE (PostgreSQL):
# 1. Vai a https://supabase.com → Create new project
# 2. Settings → Database → Connection string → URI
# 3. Copia a string e substitui abaixo (usa a "Session pooler" para asyncpg)

$env:DATABASE_URL = "postgresql://postgres:TUA_PASSWORD@db.xxxxxxxxxxxxxxxx.supabase.co:5432/postgres"
$env:CLERK_PUBLISHABLE_KEY = "pk_test_dG9wLWNvd2JpcmQtMzA5Ny5jbGVyay5hY2NvdW50cy5kZXYk"
$env:CLERK_SECRET_KEY = "sk_test_oxIWBULVWOZLjk7e61YddJZLkznDvB6u4rHf0DX3aG"
$env:CORS_ORIGINS = "http://localhost:5173,http://127.0.0.1:5173"
$env:VITE_API_URL = "http://localhost:8000"