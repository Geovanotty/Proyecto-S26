// S26, parte A: rutas que completan la API de la biblioteca (solución de referencia)
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { requiere } from '../auth.js';

export const rutasLab = Router();

// A1. Devolución: una acción sobre un préstamo existente
/**
 * @openapi
 * /prestamos/{id}/devolucion:
 *   post:
 *     tags: [Préstamos]
 *     summary: Registrar la devolución de un préstamo
 *     description: Llama al procedimiento registrar_devolucion. Solo bibliotecario.
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: integer }, example: 7 }
 *     responses:
 *       200:
 *         description: Préstamo devuelto
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Prestamo' }
 *       400: { $ref: '#/components/responses/Invalido' }
 *       422: { $ref: '#/components/responses/ReglaNegocio' }
 */
rutasLab.post('/prestamos/:id/devolucion', requiere('bibliotecario'), async (req, res) => {
  await req.db.query('CALL registrar_devolucion($1)', [req.params.id]);
  const { rows } = await req.db.query(
    `SELECT id, id_ejemplar, documento, fecha_prestamo, fecha_esperada, fecha_devolucion
     FROM prestamo WHERE id = $1`, [req.params.id]);
  res.json(rows[0]);
});

// A2. El historial del lector que inició sesión (el documento sale de la sesión, no de la URL)
/**
 * @openapi
 * /mis-prestamos:
 *   get:
 *     tags: [Préstamos]
 *     summary: Historial del lector que inició sesión
 *     description: Solo lector. El documento sale de la sesión.
 *     responses:
 *       200: { description: 'Préstamos del lector, del más reciente al más antiguo' }
 *       403: { $ref: '#/components/responses/Prohibido' }
 */
rutasLab.get('/mis-prestamos', requiere('lector'), async (req, res) => {
  const { rows } = await req.db.query('SELECT * FROM prestamos_de($1)', [req.sesion.documento]);
  res.json(rows);
});

// A3. Reportes del auditor: una ruta por vista
const reportes = {
  'top-libros': 'top_libros',
  'lectores-que-mas-leen': 'lectores_que_mas_leen',
  'morosos': 'morosos',
  'avisos-mora': 'avisos_mora',
};
/**
 * @openapi
 * /reportes/{nombre}:
 *   get:
 *     tags: [Reportes]
 *     summary: Consultar un reporte
 *     description: Solo auditor.
 *     parameters:
 *       - in: path
 *         name: nombre
 *         required: true
 *         schema:
 *           type: string
 *           enum: [top-libros, lectores-que-mas-leen, morosos, avisos-mora]
 *     responses:
 *       200: { description: Filas del reporte }
 *       403: { $ref: '#/components/responses/Prohibido' }
 *       404: { $ref: '#/components/responses/NoEncontrado' }
 */
rutasLab.get('/reportes/:nombre', requiere('auditor'), async (req, res) => {
  const vista = reportes[req.params.nombre];
  if (!vista) {
    return res.status(404).json({ error: `No existe el reporte ${req.params.nombre}` });
  }
  // El nombre de la vista sale de la lista blanca, nunca del cliente
  const { rows } = await req.db.query(`SELECT * FROM ${vista}`);
  res.json(rows);
});

// A4. Lectores
/**
 * @openapi
 * /lectores:
 *   get:
 *     tags: [Lectores]
 *     summary: Listar lectores, con su estado de mora
 *     responses:
 *       200: { description: Lista de lectores }
 *   post:
 *     tags: [Lectores]
 *     summary: Registrar un lector
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/Lector' }
 *     responses:
 *       201: { description: Lector creado }
 *       400: { $ref: '#/components/responses/Invalido' }
 *       409: { $ref: '#/components/responses/Conflicto' }
 */
rutasLab.get('/lectores', requiere('bibliotecario'), async (req, res) => {
  const { rows } = await req.db.query(
    `SELECT documento, nombres, apellidos, correo, telefono, activo,
            en_mora(documento) AS en_mora
     FROM lector ORDER BY apellidos, nombres`);
  res.json(rows);
});

rutasLab.post('/lectores', requiere('bibliotecario'), async (req, res) => {
  const { documento, nombres, apellidos, correo, telefono } = req.body ?? {};
  const { rows } = await req.db.query(
    `INSERT INTO lector (documento, nombres, apellidos, correo, telefono)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING documento, nombres, apellidos, correo, telefono, activo`,
    [documento, nombres, apellidos, correo, telefono ?? null]);
  res.status(201).location(`/lectores/${rows[0].documento}`).json(rows[0]);
});

/**
 * @openapi
 * /lectores/{documento}:
 *   put:
 *     tags: [Lectores]
 *     summary: Modificar un lector
 *     parameters:
 *       - { in: path, name: documento, required: true, schema: { type: string } }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/Lector' }
 *     responses:
 *       200: { description: Lector modificado }
 *       404: { $ref: '#/components/responses/NoEncontrado' }
 *       409: { $ref: '#/components/responses/Conflicto' }
 *   delete:
 *     tags: [Lectores]
 *     summary: Dar de baja un lector (inactivar)
 *     parameters:
 *       - { in: path, name: documento, required: true, schema: { type: string } }
 *     responses:
 *       204: { description: Lector dado de baja }
 *       404: { $ref: '#/components/responses/NoEncontrado' }
 */
rutasLab.put('/lectores/:documento', requiere('bibliotecario'), async (req, res) => {
  const { nombres, apellidos, correo, telefono } = req.body ?? {};
  const { rows } = await req.db.query(
    `UPDATE lector SET nombres = $2, apellidos = $3, correo = $4, telefono = $5
     WHERE  documento = $1
     RETURNING documento, nombres, apellidos, correo, telefono, activo`,
    [req.params.documento, nombres, apellidos, correo, telefono ?? null]);
  if (rows.length === 0) {
    return res.status(404).json({ error: 'No existe un lector con ese documento' });
  }
  res.json(rows[0]);
});

rutasLab.delete('/lectores/:documento', requiere('bibliotecario'), async (req, res) => {
  const { rowCount } = await req.db.query(
    'UPDATE lector SET activo = false WHERE documento = $1 AND activo', [req.params.documento]);
  if (rowCount === 0) {
    return res.status(404).json({ error: 'No existe un lector activo con ese documento' });
  }
  res.status(204).end();
});

/**
 * @openapi
 * /lectores/{documento}/prestamos:
 *   get:
 *     tags: [Lectores]
 *     summary: Historial de préstamos de un lector (bibliotecario)
 *     parameters:
 *       - { in: path, name: documento, required: true, schema: { type: string } }
 *     responses:
 *       200: { description: Préstamos del lector }
 */
rutasLab.get('/lectores/:documento/prestamos', requiere('bibliotecario'), async (req, res) => {
  const { rows } = await req.db.query('SELECT * FROM prestamos_de($1)', [req.params.documento]);
  res.json(rows);
});

// A5. Cuentas de bibliotecario (administrador). La contraseña llega en claro
// por HTTP (en producción, sobre HTTPS), se convierte en hash aquí y solo el
// hash llega a la base.
/**
 * @openapi
 * /cuentas:
 *   get:
 *     tags: [Cuentas]
 *     summary: Listar cuentas (sin hashes)
 *     description: Solo administrador.
 *     responses:
 *       200: { description: Lista de cuentas }
 *   post:
 *     tags: [Cuentas]
 *     summary: Crear una cuenta de bibliotecario
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [usuario, contrasena]
 *             properties:
 *               usuario: { type: string, example: pedro }
 *               contrasena: { type: string, minLength: 8, example: pedro-segura-1 }
 *     responses:
 *       201: { description: Cuenta creada }
 *       400: { $ref: '#/components/responses/Invalido' }
 *       409: { $ref: '#/components/responses/Conflicto' }
 */
rutasLab.get('/cuentas', requiere('administrador'), async (req, res) => {
  const { rows } = await req.db.query(
    'SELECT id, usuario, perfil, documento, activa FROM cuenta ORDER BY id');
  res.json(rows);
});

rutasLab.post('/cuentas', requiere('administrador'), async (req, res) => {
  const { usuario, contrasena } = req.body ?? {};
  if (typeof contrasena !== 'string' || contrasena.length < 8) {
    return res.status(400).json({ error: 'La contraseña debe tener al menos 8 caracteres' });
  }
  const hash = await bcrypt.hash(contrasena, 10);   // 10 = costo; el salt va dentro del hash
  const { rows } = await req.db.query(
    `INSERT INTO cuenta (usuario, hash, perfil) VALUES ($1, $2, 'bibliotecario')
     RETURNING id, usuario, perfil, activa`,
    [usuario, hash]);
  res.status(201).location(`/cuentas/${rows[0].id}`).json(rows[0]);
});

/**
 * @openapi
 * /cuentas/{id}:
 *   patch:
 *     tags: [Cuentas]
 *     summary: Activar o desactivar una cuenta de bibliotecario
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: integer } }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [activa]
 *             properties:
 *               activa: { type: boolean, example: false }
 *     responses:
 *       200: { description: Cuenta actualizada }
 *       400: { $ref: '#/components/responses/Invalido' }
 *       404: { $ref: '#/components/responses/NoEncontrado' }
 */
rutasLab.patch('/cuentas/:id', requiere('administrador'), async (req, res) => {
  const { activa } = req.body ?? {};
  if (typeof activa !== 'boolean') {
    return res.status(400).json({ error: 'Se espera {"activa": true|false}' });
  }
  const { rows } = await req.db.query(
    `UPDATE cuenta SET activa = $2 WHERE id = $1 AND perfil = 'bibliotecario'
     RETURNING id, usuario, perfil, activa`,
    [req.params.id, activa]);
  if (rows.length === 0) {
    return res.status(404).json({ error: 'No existe una cuenta de bibliotecario con ese id' });
  }
  res.json(rows[0]);
});

