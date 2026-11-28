from rest_framework import status
from rest_framework.test import APITestCase

from .models import Cancion, Libro


class LibroAPITests(APITestCase):
    def test_listado_libros_permite_origen_frontend_local(self):
        respuesta = self.client.get(
            '/api/libros/',
            HTTP_ORIGIN='http://localhost:5173',
        )

        self.assertEqual(respuesta.status_code, status.HTTP_200_OK)
        self.assertEqual(
            respuesta['Access-Control-Allow-Origin'],
            'http://localhost:5173',
        )

    def test_crud_completo(self):
        ruta = '/api/libros/'
        datos = {'titulo': 'El túnel', 'autor': 'Ernesto Sábato', 'anio': 1948}

        listado = self.client.get(ruta)
        self.assertEqual(listado.status_code, status.HTTP_200_OK)
        self.assertEqual(len(listado.data), 3)

        creado = self.client.post(ruta, datos, format='json')
        self.assertEqual(creado.status_code, status.HTTP_201_CREATED)
        pk = creado.data['id']
        detalle = f'{ruta}{pk}/'
        self.assertEqual(self.client.get(detalle).data['titulo'], 'El túnel')

        actualizado = self.client.put(
            detalle, {**datos, 'anio': 1949}, format='json'
        )
        self.assertEqual(actualizado.status_code, status.HTTP_200_OK)
        self.assertEqual(Libro.objects.get(pk=pk).anio, 1949)

        eliminado = self.client.delete(detalle)
        self.assertEqual(eliminado.status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(Libro.objects.filter(pk=pk).exists())

    def test_post_incompleto_devuelve_400(self):
        respuesta = self.client.post(
            '/api/libros/',
            {'titulo': 'Sin autor ni año'},
            format='json',
        )

        self.assertEqual(respuesta.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('autor', respuesta.data)
        self.assertIn('anio', respuesta.data)

    def test_detalle_inexistente_devuelve_404(self):
        respuesta = self.client.get('/api/libros/99999/')

        self.assertEqual(respuesta.status_code, status.HTTP_404_NOT_FOUND)


class CancionAPITests(APITestCase):
    def test_crud_completo(self):
        ruta = '/api/canciones/'
        datos = {
            'titulo': 'Te recuerdo Amanda',
            'artista': 'Víctor Jara',
            'anio': 1969,
            'genero': 'Folclor',
        }

        listado = self.client.get(ruta)
        self.assertEqual(listado.status_code, status.HTTP_200_OK)
        self.assertEqual(len(listado.data), 3)

        creado = self.client.post(ruta, datos, format='json')
        self.assertEqual(creado.status_code, status.HTTP_201_CREATED)
        pk = creado.data['id']
        detalle = f'{ruta}{pk}/'
        self.assertEqual(self.client.get(detalle).data['titulo'], 'Te recuerdo Amanda')

        actualizado = self.client.put(
            detalle, {**datos, 'genero': 'Nueva canción'}, format='json'
        )
        self.assertEqual(actualizado.status_code, status.HTTP_200_OK)
        self.assertEqual(Cancion.objects.get(pk=pk).genero, 'Nueva canción')

        eliminado = self.client.delete(detalle)
        self.assertEqual(eliminado.status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(Cancion.objects.filter(pk=pk).exists())

    def test_post_incompleto_devuelve_400(self):
        respuesta = self.client.post('/api/canciones/', {'titulo': 'Sin datos'}, format='json')
        self.assertEqual(respuesta.status_code, status.HTTP_400_BAD_REQUEST)

    def test_anio_no_entero_devuelve_400(self):
        respuesta = self.client.post(
            '/api/canciones/',
            {
                'titulo': 'Canción de prueba',
                'artista': 'Artista de prueba',
                'anio': 'no es un año',
                'genero': 'Pop',
            },
            format='json',
        )

        self.assertEqual(respuesta.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('anio', respuesta.data)

    def test_detalle_inexistente_devuelve_404(self):
        respuesta = self.client.get('/api/canciones/99999/')

        self.assertEqual(respuesta.status_code, status.HTTP_404_NOT_FOUND)

# Create your tests here.
