import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from './App';

const books = [
  { id: 1, titulo: 'Cien años de soledad', autor: 'Gabriel García Márquez', anio: 1967, portada: '' },
  { id: 2, titulo: 'Rayuela', autor: 'Julio Cortázar', anio: 1963, portada: '' },
];

const songs = [
  { id: 1, titulo: 'Gracias a la vida', artista: 'Violeta Parra', anio: 1966, genero: 'Folclor', portada: '' },
];

function jsonResponse(data, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => data,
  };
}

function renderApp(initialRecords = books) {
  window.APP_CONFIG = { apiBaseUrl: '/api/' };
  global.fetch = jest.fn().mockResolvedValue(jsonResponse(initialRecords));
  return render(<App />);
}

describe('Archivo', () => {
  beforeEach(() => {
    window.history.replaceState({}, '', '/');
  });

  test('carga y muestra los libros recibidos desde la API', async () => {
    renderApp();

    expect(await screen.findByRole('heading', { name: 'Cien años de soledad' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Rayuela' })).toBeInTheDocument();
    expect(screen.getByText('API conectada')).toBeInTheDocument();
    expect(global.fetch.mock.calls[0][0].href).toBe('http://localhost/api/libros/');
    expect(global.fetch.mock.calls[0][1].headers.Accept).toBe('application/json');
  });

  test('cambia a canciones y carga la lista correspondiente', async () => {
    global.fetch = jest.fn()
      .mockResolvedValueOnce(jsonResponse(books))
      .mockResolvedValueOnce(jsonResponse(songs));
    window.APP_CONFIG = { apiBaseUrl: '/api/' };
    render(<App />);

    await screen.findByRole('heading', { name: 'Cien años de soledad' });
    await userEvent.click(screen.getByRole('button', { name: /canciones/i }));

    expect(await screen.findByRole('heading', { name: 'Gracias a la vida' })).toBeInTheDocument();
    expect(global.fetch.mock.calls.at(-1)[0].href).toBe('http://localhost/api/canciones/');
  });

  test('busca sin distinguir tildes', async () => {
    renderApp();
    await screen.findByRole('heading', { name: 'Cien años de soledad' });

    await userEvent.type(screen.getByRole('searchbox', { name: 'Buscar en la colección' }), 'cien anos');

    expect(screen.getByRole('heading', { name: 'Cien años de soledad' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Rayuela' })).not.toBeInTheDocument();
  });

  test('valida campos requeridos antes de enviar el formulario', async () => {
    renderApp();
    await screen.findByRole('heading', { name: 'Cien años de soledad' });
    await userEvent.click(screen.getByRole('button', { name: 'Añadir libro' }));
    const dialog = screen.getByRole('dialog', { name: 'Añadir libro' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Guardar libro' }));

    expect(await within(dialog).findByText('Escribe un título.')).toBeInTheDocument();
    expect(global.fetch).toHaveBeenCalledTimes(1);
  });

  test('crea un libro y actualiza la colección', async () => {
    const createdBook = { id: 3, titulo: 'El túnel', autor: 'Ernesto Sábato', anio: 1948, portada: '' };
    global.fetch = jest.fn()
      .mockResolvedValueOnce(jsonResponse(books))
      .mockResolvedValueOnce(jsonResponse(createdBook, 201))
      .mockResolvedValueOnce(jsonResponse([...books, createdBook]));
    window.APP_CONFIG = { apiBaseUrl: '/api/' };
    render(<App />);
    await screen.findByRole('heading', { name: 'Cien años de soledad' });
    await userEvent.click(screen.getByRole('button', { name: 'Añadir libro' }));

    const dialog = screen.getByRole('dialog', { name: 'Añadir libro' });
    await userEvent.type(within(dialog).getByLabelText(/Título/), 'El túnel');
    await userEvent.type(within(dialog).getByLabelText('Autor *'), 'Ernesto Sábato');
    await userEvent.type(within(dialog).getByLabelText('Año *'), '1948');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Guardar libro' }));

    expect(await screen.findByRole('heading', { name: 'El túnel' })).toBeInTheDocument();
    const [createUrl, createOptions] = global.fetch.mock.calls[1];
    expect(createUrl.href).toBe('http://localhost/api/libros/');
    expect(createOptions.method).toBe('POST');
    expect(createOptions.body).toBe(JSON.stringify({ titulo: 'El túnel', autor: 'Ernesto Sábato', anio: 1948, portada: '' }));
    expect(screen.getByText('Libro añadido.')).toBeInTheDocument();
  });

  test('muestra la opción de reintentar si la API no está disponible', async () => {
    global.fetch = jest.fn()
      .mockRejectedValueOnce(new Error('sin conexión'))
      .mockResolvedValueOnce(jsonResponse(books));
    window.APP_CONFIG = { apiBaseUrl: '/api/' };
    render(<App />);

    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo conectar');
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }));

    expect(await screen.findByRole('heading', { name: 'Cien años de soledad' })).toBeInTheDocument();
  });

  test('edita un libro existente y muestra vista previa de portada', async () => {
    const updatedBook = {
      id: 2,
      titulo: 'Rayuela',
      autor: 'Julio Cortázar',
      anio: 1964,
      portada: 'https://ejemplo.com/rayuela.jpg',
    };
    global.fetch = jest.fn()
      .mockResolvedValueOnce(jsonResponse(books))
      .mockResolvedValueOnce(jsonResponse(updatedBook))
      .mockResolvedValueOnce(jsonResponse([books[0], updatedBook]));
    window.APP_CONFIG = { apiBaseUrl: '/api/' };
    render(<App />);
    await screen.findByRole('heading', { name: 'Rayuela' });

    await userEvent.click(screen.getByRole('button', { name: 'Editar libro: Rayuela' }));
    const dialog = screen.getByRole('dialog', { name: 'Editar libro' });
    const yearInput = within(dialog).getByLabelText('Año *');
    await userEvent.clear(yearInput);
    await userEvent.type(yearInput, '1964');
    await userEvent.type(within(dialog).getByLabelText('URL de portada'), updatedBook.portada);

    expect(within(dialog).getByAltText('Vista previa de portada')).toHaveAttribute('src', updatedBook.portada);

    await userEvent.click(within(dialog).getByRole('button', { name: 'Guardar cambios' }));

    expect(await screen.findByText('Libro actualizado.')).toBeInTheDocument();
    const [updateUrl, updateOptions] = global.fetch.mock.calls[1];
    expect(updateUrl.href).toBe('http://localhost/api/libros/2/');
    expect(updateOptions.method).toBe('PUT');
    expect(updateOptions.body).toBe(JSON.stringify({
      titulo: 'Rayuela',
      autor: 'Julio Cortázar',
      anio: 1964,
      portada: updatedBook.portada,
    }));
  });

  test('elimina un libro tras confirmar en el diálogo', async () => {
    global.fetch = jest.fn()
      .mockResolvedValueOnce(jsonResponse(books))
      .mockResolvedValueOnce({ ok: true, status: 204, json: async () => null })
      .mockResolvedValueOnce(jsonResponse([books[0]]));
    window.APP_CONFIG = { apiBaseUrl: '/api/' };
    render(<App />);
    await screen.findByRole('heading', { name: 'Rayuela' });

    await userEvent.click(screen.getByRole('button', { name: 'Eliminar libro: Rayuela' }));
    const deleteDialog = screen.getByRole('dialog', { name: '¿Eliminar este elemento?' });
    await userEvent.click(within(deleteDialog).getByRole('button', { name: 'Eliminar' }));

    expect(await screen.findByText('Libro eliminado.')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Rayuela' })).not.toBeInTheDocument();
    const [deleteUrl, deleteOptions] = global.fetch.mock.calls[1];
    expect(deleteUrl.href).toBe('http://localhost/api/libros/2/');
    expect(deleteOptions.method).toBe('DELETE');
  });

  test('crea una canción y aplica filtro rápido por etiqueta de género', async () => {
    const initialSongs = [
      ...songs,
      { id: 2, titulo: 'Bohemian Rhapsody', artista: 'Queen', anio: 1975, genero: 'Rock', portada: '' },
    ];
    const createdSong = {
      id: 3,
      titulo: 'De música ligera',
      artista: 'Soda Stereo',
      anio: 1990,
      genero: 'Rock',
      portada: '',
    };
    global.fetch = jest.fn()
      .mockResolvedValueOnce(jsonResponse(books))
      .mockResolvedValueOnce(jsonResponse(initialSongs))
      .mockResolvedValueOnce(jsonResponse(createdSong, 201))
      .mockResolvedValueOnce(jsonResponse([...initialSongs, createdSong]));
    window.APP_CONFIG = { apiBaseUrl: '/api/' };
    render(<App />);

    await screen.findByRole('heading', { name: 'Cien años de soledad' });
    await userEvent.click(screen.getByRole('button', { name: /canciones/i }));
    await screen.findByRole('heading', { name: 'Bohemian Rhapsody' });

    await userEvent.click(screen.getByRole('button', { name: 'Añadir canción' }));
    const dialog = screen.getByRole('dialog', { name: 'Añadir canción' });
    await userEvent.type(within(dialog).getByLabelText(/Título/), 'De música ligera');
    await userEvent.type(within(dialog).getByLabelText('Artista *'), 'Soda Stereo');
    await userEvent.type(within(dialog).getByLabelText('Año *'), '1990');
    await userEvent.type(within(dialog).getByLabelText('Género *'), 'Rock');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Guardar canción' }));

    expect(await screen.findByRole('heading', { name: 'De música ligera' })).toBeInTheDocument();
    expect(screen.getByText('Canción añadida.')).toBeInTheDocument();

    const rockTags = screen.getAllByRole('button', { name: 'Filtrar por género Rock' });
    await userEvent.click(rockTags[0]);

    expect(screen.queryByRole('heading', { name: 'Gracias a la vida' })).not.toBeInTheDocument();
    expect(screen.getByLabelText('Filtros activos')).toHaveTextContent('Género: Rock');

    await userEvent.click(screen.getByRole('button', { name: 'Limpiar todo' }));
    expect(screen.getByRole('heading', { name: 'Gracias a la vida' })).toBeInTheDocument();
  });

  test('valida año fuera de rango y URL de portada inválida antes de enviar', async () => {
    renderApp();
    await screen.findByRole('heading', { name: 'Cien años de soledad' });

    await userEvent.click(screen.getByRole('button', { name: 'Añadir libro' }));
    const dialog = screen.getByRole('dialog', { name: 'Añadir libro' });
    await userEvent.type(within(dialog).getByLabelText(/Título/), 'Prueba');
    await userEvent.type(within(dialog).getByLabelText('Autor *'), 'Autor');
    await userEvent.type(within(dialog).getByLabelText('Año *'), '0');
    await userEvent.type(within(dialog).getByLabelText('URL de portada'), 'ftp://invalida.test/portada.jpg');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Guardar libro' }));

    expect(await within(dialog).findByText('Escribe un año entre 1 y 2100.')).toBeInTheDocument();
    expect(within(dialog).getByText('Escribe una URL válida que empiece con http:// o https://.')).toBeInTheDocument();
    expect(global.fetch).toHaveBeenCalledTimes(1);
  });

  test('muestra resumen de colección y ordena por año antiguo y título Z–A', async () => {
    renderApp();
    await screen.findByRole('heading', { name: 'Cien años de soledad' });

    const summary = screen.getByLabelText('Resumen de la colección');
    expect(summary).toHaveTextContent('2 libros');
    expect(summary).toHaveTextContent('2 autores');
    expect(summary).toHaveTextContent('1963–1967');

    const sortSelect = screen.getByRole('combobox', { name: 'Ordenar colección' });
    await userEvent.selectOptions(sortSelect, 'year-asc');
    let cardTitles = screen.getAllByRole('heading', { level: 3 }).map((el) => el.textContent);
    expect(cardTitles).toEqual(['Rayuela', 'Cien años de soledad']);

    await userEvent.selectOptions(sortSelect, 'title');
    cardTitles = screen.getAllByRole('heading', { level: 3 }).map((el) => el.textContent);
    expect(cardTitles).toEqual(['Cien años de soledad', 'Rayuela']);

    await userEvent.selectOptions(sortSelect, 'title-desc');
    cardTitles = screen.getAllByRole('heading', { level: 3 }).map((el) => el.textContent);
    expect(cardTitles).toEqual(['Rayuela', 'Cien años de soledad']);
  });

  test('pagina la colección cuando supera 6 registros', async () => {
    const manyBooks = Array.from({ length: 8 }, (_, index) => ({
      id: index + 1,
      titulo: `Libro ${index + 1}`,
      autor: `Autor ${index + 1}`,
      anio: 2000 + index,
      portada: '',
    }));
    renderApp(manyBooks);

    expect(await screen.findByText('Página 1 de 2')).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 3 })).toHaveLength(6);
    expect(screen.getByRole('button', { name: 'Página anterior' })).toBeDisabled();

    await userEvent.click(screen.getByRole('button', { name: 'Página siguiente' }));
    expect(screen.getByText('Página 2 de 2')).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 3 })).toHaveLength(2);
    expect(screen.getByRole('button', { name: 'Página siguiente' })).toBeDisabled();

    await userEvent.click(screen.getByRole('button', { name: 'Página anterior' }));
    expect(screen.getByText('Página 1 de 2')).toBeInTheDocument();
  });

  test('muestra respaldo visual si la portada falla y enfoca búsqueda con /', async () => {
    const booksWithCover = [
      { ...books[0], portada: 'https://ejemplo.com/portada.jpg' },
    ];
    renderApp(booksWithCover);
    await screen.findByRole('heading', { name: 'Cien años de soledad' });

    const cover = screen.getByAltText('Portada de Cien años de soledad');
    expect(cover).toHaveAttribute('src', 'https://ejemplo.com/portada.jpg');

    fireEvent.error(cover);
    expect(screen.queryByAltText('Portada de Cien años de soledad')).not.toBeInTheDocument();

    fireEvent.keyDown(window, { key: '/' });
    expect(screen.getByRole('searchbox', { name: 'Buscar en la colección' })).toHaveFocus();
  });
});
