# Lab 8 — Catálogo conectado

Aplicación integrada para administrar libros y canciones. El backend usa Django REST Framework y el frontend usa React, Vite, Jest y React Testing Library. En desarrollo, Vite reenvía `/api/` a Django.

## Estructura

- `backend/`: proyecto Django REST Framework y pruebas de API.
- `frontend/`: interfaz React, pruebas de componentes y servidor/proxy.

## Desarrollo local

En PowerShell, desde la raíz:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r backend\requirements.txt
Copy-Item backend\.env.example backend\.env
python backend\manage.py migrate
python backend\manage.py runserver
```

En otra terminal, inicia el frontend:

```powershell
cd frontend
Copy-Item .env.example .env
npm install
npm start
```

Abre <http://localhost:5173>. Los orígenes locales del frontend están permitidos en CORS. La API ofrece `/api/libros/` y `/api/canciones/`.

## Pruebas

Desde la raíz:

```powershell
python backend\manage.py test catalogo
cd frontend
npm test
```

Las pruebas del frontend incluyen Jest con React Testing Library y una prueba de integración del proxy con `node:test`.

## Despliegue

### Backend en Render

El blueprint `render.yaml` crea el servicio Django/Gunicorn. Configura `DATABASE_URL` con la URL de conexión de PostgreSQL, además de los orígenes exactos del frontend en `CORS_ALLOWED_ORIGINS` y `CSRF_TRUSTED_ORIGINS`. Mantén las credenciales de la base de datos solo como variables de entorno de Render; no las agregues al repositorio.

### Frontend estático en Vercel

Importa este repositorio en Vercel manteniendo `Root Directory` en `./` (raíz del repositorio): `vercel.json` ejecuta la construcción dentro de `frontend/` y publica `frontend/dist`. Configura `VITE_API_URL` como la URL pública base del backend, incluyendo `/api/` al final (por ejemplo, `https://<backend>.onrender.com/api/`). El dominio del frontend debe estar incluido en `CORS_ALLOWED_ORIGINS` del backend.

En este despliegue, el backend está en <https://labapirest.onrender.com> y el frontend en <https://lab8-integrado.vercel.app>. Se verificó que `GET /api/libros/` responde correctamente y que la interfaz muestra los registros recibidos desde la API.
