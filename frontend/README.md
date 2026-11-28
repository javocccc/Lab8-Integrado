# Frontend React

Interfaz React para la API de libros y canciones. Usa Vite para desarrollo/build y Jest con React Testing Library para pruebas de componentes.

## Requisitos

- Node.js 18 o superior.
- Django disponible en `http://127.0.0.1:8000`.

## Instalar y ejecutar en Windows CMD

Instala dependencias una vez:

```cmd
cd /d "C:\ruta\al\proyecto\frontend"
npm install
if not exist .env copy .env.example .env
```

Inicia Django en otra ventana CMD desde la raíz del proyecto:

```cmd
python backend\manage.py runserver
```

Inicia la interfaz:

```cmd
npm start
```

Abre <http://localhost:5173>. `npm start` construye la aplicación y la sirve con el proxy de `/api/`. Para desarrollo con recarga automática, usa `npm run dev`; Vite reenvía `/api/` al backend local.

## Pruebas

```cmd
npm test
```

El comando construye el frontend, ejecuta las pruebas Jest/React Testing Library y después las pruebas de integración del servidor.

## Despliegue en Vercel

Desde la raíz del repositorio, Vercel ejecuta `npm --prefix frontend run build` y publica `frontend/dist`. Configura `VITE_API_URL` con la URL base de la API, incluyendo `/api/`, por ejemplo `https://<backend>.onrender.com/api/`. Añade el dominio de Vercel a `CORS_ALLOWED_ORIGINS` en Django.
