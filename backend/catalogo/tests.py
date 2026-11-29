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

    def test_patch_actualiza_parcialmente_y_acepta_portada(self):
        libro = Libro.objects.first()
        url_portada = 'https://ejemplo.com/portadas/cien-anos.jpg'

        respuesta = self.client.patch(
            f'/api/libros/{libro.id}/',
            {'portada': url_portada},
            format='json',
        )

        self.assertEqual(respuesta.status_code, status.HTTP_200_OK)
        self.assertEqual(respuesta.data['portada'], url_portada)
        libro.refresh_from_db()
        self.assertEqual(libro.portada, url_portada)

    def test_anio_fuera_de_rango_devuelve_400(self):
        for anio_invalido in (0, -15, 2500):
            respuesta = self.client.post(
                '/api/libros/',
                {'titulo': 'Prueba', 'autor': 'Autor', 'anio': anio_invalido},
                format='json',
            )
            self.assertEqual(respuesta.status_code, status.HTTP_400_BAD_REQUEST)
            self.assertIn('anio', respuesta.data)

    def test_portada_invalida_devuelve_400(self):
        respuesta = self.client.post(
            '/api/libros/',
            {
                'titulo': 'Libro con portada inválida',
                'autor': 'Autor',
                'anio': 2001,
                'portada': 'no-es-una-url',
            },
            format='json',
        )

        self.assertEqual(respuesta.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('portada', respuesta.data)

    def test_filtros_busqueda_y_orden_de_libros(self):
        por_busqueda = self.client.get('/api/libros/?q=rayuela')
        self.assertEqual(por_busqueda.status_code, status.HTTP_200_OK)
        self.assertEqual([item['titulo'] for item in por_busqueda.data], ['Rayuela'])

        por_autor = self.client.get('/api/libros/?autor=Allende')
        self.assertEqual(
            [item['titulo'] for item in por_autor.data],
            ['La casa de los espíritus'],
        )

        por_anio = self.client.get('/api/libros/?anio=1967')
        self.assertEqual(
            [item['titulo'] for item in por_anio.data],
            ['Cien años de soledad'],
        )

        anio_invalido = self.client.get('/api/libros/?anio=invalido')
        self.assertEqual(anio_invalido.status_code, status.HTTP_200_OK)
        self.assertEqual(anio_invalido.data, [])

        ordenados = self.client.get('/api/libros/?orden=-anio')
        self.assertEqual(
            [item['anio'] for item in ordenados.data],
            [1982, 1967, 1963],
        )


class CancionAPITests(APITestCase):
    def test_listado_canciones_permite_origen_frontend_local(self):
        respuesta = self.client.get(
            '/api/canciones/',
            HTTP_ORIGIN='http://localhost:5173',
        )

        self.assertEqual(respuesta.status_code, status.HTTP_200_OK)
        self.assertEqual(
            respuesta['Access-Control-Allow-Origin'],
            'http://localhost:5173',
        )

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

    def test_patch_actualiza_parcialmente_y_acepta_portada(self):
        cancion = Cancion.objects.first()
        url_portada = 'https://ejemplo.com/portadas/bohemian.jpg'

        respuesta = self.client.patch(
            f'/api/canciones/{cancion.id}/',
            {'portada': url_portada},
            format='json',
        )

        self.assertEqual(respuesta.status_code, status.HTTP_200_OK)
        self.assertEqual(respuesta.data['portada'], url_portada)
        cancion.refresh_from_db()
        self.assertEqual(cancion.portada, url_portada)

    def test_anio_fuera_de_rango_devuelve_400(self):
        respuesta = self.client.post(
            '/api/canciones/',
            {
                'titulo': 'Canción imposible',
                'artista': 'Artista',
                'anio': 0,
                'genero': 'Rock',
            },
            format='json',
        )

        self.assertEqual(respuesta.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('anio', respuesta.data)

    def test_filtros_busqueda_genero_y_anio_de_canciones(self):
        por_genero = self.client.get('/api/canciones/?genero=Rock')
        self.assertEqual(por_genero.status_code, status.HTTP_200_OK)
        self.assertEqual(
            [item['titulo'] for item in por_genero.data],
            ['Bohemian Rhapsody'],
        )

        por_busqueda = self.client.get('/api/canciones/?q=Violeta')
        self.assertEqual(
            [item['titulo'] for item in por_busqueda.data],
            ['Gracias a la vida'],
        )

        por_anio = self.client.get('/api/canciones/?anio=1982')
        self.assertEqual(
            [item['titulo'] for item in por_anio.data],
            ['Billie Jean'],
        )

        ordenadas = self.client.get('/api/canciones/?orden=titulo')
        self.assertEqual(
            [item['titulo'] for item in ordenadas.data],
            ['Billie Jean', 'Bohemian Rhapsody', 'Gracias a la vida'],
        )
