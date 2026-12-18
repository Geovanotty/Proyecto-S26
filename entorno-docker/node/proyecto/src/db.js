// Conexión a PostgreSQL: un pool por perfil, cada uno con su propio rol.
//
// El contenedor "node" del entorno del curso trae PGUSER=curso, que es
// SUPERUSUARIO: sirve para administrar, no para que la aplicación se conecte.
// Por eso aquí se pasan usuario y contraseña explícitos a cada pool, y de las
// variables de entorno solo se toman el servidor, el puerto y la base.
//
// Los valores por defecto son los roles que crea S24-roles-biblioteca.sql.
// En el proyecto, cada grupo cambia los nombres por los de sus roles. Las
// contraseñas por defecto están aquí solo porque es un ejemplo de curso:
// en un servidor real vienen de variables de entorno y no se versionan.
import pg from 'pg';

// Las columnas DATE llegan por defecto como objetos Date de JavaScript, a la
// medianoche de la zona horaria del servidor, y al pasarlas a JSON se corren
// de día ("2026-11-30T05:00:00.000Z"). Se dejan como el texto 'AAAA-MM-DD'
// que manda PostgreSQL (1082 es el código interno del tipo date).
pg.types.setTypeParser(1082, (valor) => valor);

const comun = {
  host: process.env.PGHOST ?? 'localhost',
  port: Number(process.env.PGPORT ?? 5432),
  database: process.env.PGDATABASE ?? 'curso',
  max: 5,
  // Todo lo de este ejemplo vive en el esquema "segura"
  options: '-c search_path=segura',
};

function pool(perfil, usuario, clave) {
  const p = new pg.Pool({
    ...comun,
    user: process.env[`DB_USUARIO_${perfil}`] ?? usuario,
    password: process.env[`DB_CLAVE_${perfil}`] ?? clave,
  });
  // Un error en una conexión ociosa no debe tumbar el servidor
  p.on('error', (err) => console.error(`[pool ${perfil}]`, err.message));
  return p;
}

export const pools = {
  autenticador:  pool('AUTENTICADOR',  's24_autenticador',  'login2026'),
  lector:        pool('LECTOR',        's24_lector',        'lector2026'),
  bibliotecario: pool('BIBLIOTECARIO', 's24_bibliotecario', 'bibliotecario2026'),
  administrador: pool('ADMINISTRADOR', 's24_administrador', 'admin2026'),
  auditor:       pool('AUDITOR',       's24_auditor',       'auditor2026'),
};

// Al arrancar: comprobar que cada rol entra y que ninguno es superusuario
export async function verificarConexiones() {
  for (const [perfil, p] of Object.entries(pools)) {
    const { rows } = await p.query(
      'SELECT current_user AS rol, rolsuper FROM pg_roles WHERE rolname = current_user');
    const { rol, rolsuper } = rows[0];
    if (rolsuper) {
      throw new Error(`El perfil ${perfil} se conecta como ${rol}, que es superusuario`);
    }
    console.log(`  ${perfil.padEnd(13)} → rol ${rol}`);
  }
}
