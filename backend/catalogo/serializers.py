from rest_framework import serializers

from .models import Cancion, Libro

ANIO_MINIMO = 1
ANIO_MAXIMO = 2100


def validar_anio(value):
    if value < ANIO_MINIMO or value > ANIO_MAXIMO:
        raise serializers.ValidationError(
            f'El año debe estar entre {ANIO_MINIMO} y {ANIO_MAXIMO}.'
        )
    return value


class LibroSerializer(serializers.ModelSerializer):
    class Meta:
        model = Libro
        fields = ['id', 'titulo', 'autor', 'anio', 'portada']
        read_only_fields = ['id']

    def validate_anio(self, value):
        return validar_anio(value)


class CancionSerializer(serializers.ModelSerializer):
    class Meta:
        model = Cancion
        fields = ['id', 'titulo', 'artista', 'anio', 'genero', 'portada']
        read_only_fields = ['id']

    def validate_anio(self, value):
        return validar_anio(value)
