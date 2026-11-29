from django.db.models import Q
from rest_framework import viewsets

from .models import Cancion, Libro
from .serializers import CancionSerializer, LibroSerializer

ORDENES_PERMITIDOS = {'id', '-id', 'titulo', '-titulo', 'anio', '-anio'}


def aplicar_filtro_anio_y_orden(queryset, params):
    anio = params.get('anio', '').strip()
    if anio:
        try:
            queryset = queryset.filter(anio=int(anio))
        except ValueError:
            return queryset.none()

    orden = params.get('orden', 'id').strip()
    if orden not in ORDENES_PERMITIDOS:
        orden = 'id'

    if orden in {'id', '-id'}:
        return queryset.order_by(orden)
    return queryset.order_by(orden, 'id')


class LibroViewSet(viewsets.ModelViewSet):
    queryset = Libro.objects.all().order_by('id')
    serializer_class = LibroSerializer

    def get_queryset(self):
        queryset = Libro.objects.all()
        params = self.request.query_params

        consulta = params.get('q', '').strip()
        if consulta:
            queryset = queryset.filter(
                Q(titulo__icontains=consulta) | Q(autor__icontains=consulta)
            )

        autor = params.get('autor', '').strip()
        if autor:
            queryset = queryset.filter(autor__icontains=autor)

        return aplicar_filtro_anio_y_orden(queryset, params)


class CancionViewSet(viewsets.ModelViewSet):
    queryset = Cancion.objects.all().order_by('id')
    serializer_class = CancionSerializer

    def get_queryset(self):
        queryset = Cancion.objects.all()
        params = self.request.query_params

        consulta = params.get('q', '').strip()
        if consulta:
            queryset = queryset.filter(
                Q(titulo__icontains=consulta)
                | Q(artista__icontains=consulta)
                | Q(genero__icontains=consulta)
            )

        artista = params.get('artista', '').strip()
        if artista:
            queryset = queryset.filter(artista__icontains=artista)

        genero = params.get('genero', '').strip()
        if genero:
            queryset = queryset.filter(genero__icontains=genero)

        return aplicar_filtro_anio_y_orden(queryset, params)
