from django.contrib import admin

from .models import Cancion, Libro


@admin.register(Libro)
class LibroAdmin(admin.ModelAdmin):
    list_display = ('titulo', 'autor', 'anio')
    search_fields = ('titulo', 'autor')
    list_filter = ('anio',)
    ordering = ('titulo',)


@admin.register(Cancion)
class CancionAdmin(admin.ModelAdmin):
    list_display = ('titulo', 'artista', 'genero', 'anio')
    search_fields = ('titulo', 'artista', 'genero')
    list_filter = ('genero', 'anio')
    ordering = ('titulo',)
