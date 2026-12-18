// Documentación OpenAPI 3: swagger-jsdoc arma el documento a partir de esta
// definición general y de los comentarios @openapi de cada ruta. Scalar
// (en app.js) lo muestra como una página interactiva en /docs.
import swaggerJSDoc from 'swagger-jsdoc';
import { fileURLToPath } from 'node:url';

const archivos = [
  fileURLToPath(new URL('./auth.js', import.meta.url)),
  fileURLToPath(new URL('./rutas/*.js', import.meta.url)),
];

const error = {
  type: 'object',
  properties: {
    error: { type: 'string' },
    detalle: { type: 'string' },
  },
};

function respuesta(descripcion) {
  return {
    description: descripcion,
    content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } },
  };
}

export const especificacion = swaggerJSDoc({
  definition: {
    openapi: '3.0.3',
    info: {
      title: 'API de la biblioteca (ejemplo del curso)',
      version: '1.0.0',
      description:
        'Ejemplo de S26 sobre el esquema `segura` de S24. Para probar: `POST /login` ' +
        'con usuario `marta` (bibliotecario), `valentina` (lector), `jorge` ' +
        '(administrador) o `lucia` (auditor), contraseña `biblioteca2026`; copiar el ' +
        'token y usarlo como Bearer en las demás peticiones.',
    },
    servers: [{ url: '/' }],
    security: [{ token: [] }],
    components: {
      securitySchemes: {
        token: { type: 'http', scheme: 'bearer' },
      },
      parameters: {
        Isbn: {
          in: 'path', name: 'isbn', required: true,
          schema: { type: 'string', pattern: '^[0-9]{13}$' }, example: '9780000000007',
        },
      },
      schemas: {
        Error: error,
        Libro: {
          type: 'object',
          required: ['isbn', 'titulo', 'autor', 'categoria'],
          properties: {
            isbn: { type: 'string', example: '9780000000010' },
            titulo: { type: 'string', example: 'La vorágine' },
            autor: { type: 'string', example: 'José Eustasio Rivera' },
            categoria: { type: 'string', example: 'Novela' },
            activo: { type: 'boolean', readOnly: true },
          },
        },
        LibroCatalogo: {
          type: 'object',
          properties: {
            isbn: { type: 'string' },
            titulo: { type: 'string' },
            autor: { type: 'string' },
            categoria: { type: 'string' },
            ejemplares: { type: 'integer' },
            disponibles: { type: 'integer' },
          },
        },
        Lector: {
          type: 'object',
          required: ['documento', 'nombres', 'apellidos', 'correo'],
          properties: {
            documento: { type: 'string', example: '1000000007' },
            nombres: { type: 'string', example: 'Laura' },
            apellidos: { type: 'string', example: 'Ríos Castaño' },
            correo: { type: 'string', example: 'laura.rios@correo-ejemplo.edu.co' },
            telefono: { type: 'string', nullable: true, example: '3001000007' },
            activo: { type: 'boolean', readOnly: true },
          },
        },
        Prestamo: {
          type: 'object',
          properties: {
            id: { type: 'integer' },
            id_ejemplar: { type: 'integer' },
            documento: { type: 'string' },
            fecha_prestamo: { type: 'string', format: 'date' },
            fecha_esperada: { type: 'string', format: 'date' },
            fecha_devolucion: { type: 'string', format: 'date', nullable: true },
          },
        },
      },
      responses: {
        Invalido: respuesta('Datos inválidos (400)'),
        NoAutenticado: respuesta('Falta iniciar sesión o las credenciales no son válidas (401)'),
        Prohibido: respuesta('El perfil no puede hacer esta operación (403)'),
        NoEncontrado: respuesta('No existe (404)'),
        Conflicto: respuesta('Choca con datos existentes: clave repetida o en uso (409)'),
        ReglaNegocio: respuesta('Viola una regla de negocio de la base de datos (422)'),
      },
    },
  },
  apis: archivos,
});
