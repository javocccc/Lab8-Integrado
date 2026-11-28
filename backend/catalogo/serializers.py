from rest_framework import serializers

from .models import Cancion, Libro


class LibroSerializer(serializers.ModelSerializer):
    class Meta:
        model = Libro
        fields = ['id', 'titulo', 'autor', 'anio', 'portada']
        read_only_fields = ['id']


class CancionSerializer(serializers.ModelSerializer):
    class Meta:
        model = Cancion
        fields = ['id', 'titulo', 'artista', 'anio', 'genero', 'portada']
        read_only_fields = ['id']
