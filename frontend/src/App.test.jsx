import { render, screen, within } from '@testing-library/react';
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
});
