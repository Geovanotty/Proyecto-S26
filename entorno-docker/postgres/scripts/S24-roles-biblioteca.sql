-- S24. Roles y permisos de la biblioteca (resultado de la sección 3 de la guía)
-- Requiere haber corrido antes S24-biblioteca-segura.sql.
--
-- Uso (desde entorno-docker/, con este archivo copiado en postgres/scripts/):
--   docker compose exec postgres psql -U curso -d curso -f /scripts/S24-roles-biblioteca.sql
--
-- Crea cinco roles con LOGIN, uno por perfil de la aplicación más uno para
-- el login, y les da exactamente lo que cada perfil necesita. Es también la
-- base de datos de la API de ejemplo de S26.
--
-- Se puede correr cuantas veces se quiera: primero borra los roles s24_*
-- (y todo permiso que tengan) y luego los vuelve a crear. Si se vuelve a
-- correr S24-biblioteca-segura.sql, hay que correr también este script: al
-- recrear el esquema se pierden los permisos sobre sus objetos.
--
-- Contraseñas de los roles (solo para el curso; en un servidor real serían
-- largas, distintas y no estarían en un archivo del repositorio):
--   s24_lector / lector2026        s24_bibliotecario / bibliotecario2026
--   s24_administrador / admin2026  s24_auditor / auditor2026
--   s24_autenticador / login2026

\set ON_ERROR_STOP on

-- 1. Borrar los roles si ya existen. Un rol con permisos no se deja borrar:
--    DROP OWNED BY le quita primero todo lo que tenga en esta base.
DO $$
DECLARE
    r  text;
BEGIN
    FOREACH r IN ARRAY ARRAY['s24_lector', 's24_bibliotecario', 's24_administrador',
                             's24_auditor', 's24_autenticador']
    LOOP
        IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
            EXECUTE format('DROP OWNED BY %I', r);
            EXECUTE format('DROP ROLE %I', r);
        END IF;
    END LOOP;
END;
$$;

-- 2. Los roles. Un rol con LOGIN es lo que en otros motores se llama "usuario".
CREATE ROLE s24_lector        LOGIN PASSWORD 'lector2026';
CREATE ROLE s24_bibliotecario LOGIN PASSWORD 'bibliotecario2026';
CREATE ROLE s24_administrador LOGIN PASSWORD 'admin2026';
CREATE ROLE s24_auditor       LOGIN PASSWORD 'auditor2026';
CREATE ROLE s24_autenticador  LOGIN PASSWORD 'login2026';

-- 3. Entrar al esquema. Sin USAGE, ningún GRANT sobre sus tablas sirve.
GRANT USAGE ON SCHEMA segura
    TO s24_lector, s24_bibliotecario, s24_administrador, s24_auditor, s24_autenticador;

-- 4. Las funciones y procedimientos nacen ejecutables por PUBLIC (todos).
--    Se quita ese permiso y se da uno por uno.
REVOKE EXECUTE ON ALL ROUTINES IN SCHEMA segura FROM PUBLIC;

-- 5. Procedimientos y funciones con SECURITY DEFINER: corren con los
--    permisos de su dueño (curso), así que quien los llama no necesita
--    permiso sobre las tablas. Fijar search_path evita que alguien los
--    engañe con una tabla homónima en otro esquema.
ALTER PROCEDURE segura.registrar_prestamo(varchar, integer, integer)
    SECURITY DEFINER SET search_path = segura, pg_temp;
ALTER PROCEDURE segura.registrar_devolucion(integer)
    SECURITY DEFINER SET search_path = segura, pg_temp;
ALTER FUNCTION  segura.prestamos_de(varchar)
    SECURITY DEFINER SET search_path = segura, pg_temp;
ALTER FUNCTION  segura.cuenta_para_login(varchar)
    SECURITY DEFINER SET search_path = segura, pg_temp;

-- 6. Lector: ve el catálogo y su propio historial. Nada más.
GRANT SELECT  ON segura.catalogo TO s24_lector;
GRANT EXECUTE ON FUNCTION segura.prestamos_de(varchar) TO s24_lector;

-- 7. Bibliotecario: gestiona libros, ejemplares y lectores (sin DELETE: la
--    baja es inactivar), consulta préstamos, y presta y recibe SOLO a través
--    de los procedimientos (no tiene INSERT ni UPDATE sobre prestamo).
GRANT SELECT, INSERT, UPDATE ON segura.libro, segura.ejemplar, segura.lector
    TO s24_bibliotecario;
GRANT SELECT ON segura.prestamo, segura.catalogo TO s24_bibliotecario;
GRANT EXECUTE ON PROCEDURE segura.registrar_prestamo(varchar, integer, integer),
                           segura.registrar_devolucion(integer)
    TO s24_bibliotecario;
GRANT EXECUTE ON FUNCTION segura.prestamos_de(varchar),
                          segura.en_mora(varchar),
                          segura.prestamos_abiertos(varchar)
    TO s24_bibliotecario;

-- 8. Administrador: crea y desactiva cuentas. Permisos por columna: puede
--    escribir un hash nuevo, pero no leer los hashes existentes.
GRANT SELECT (id, usuario, perfil, documento, activa) ON segura.cuenta TO s24_administrador;
GRANT INSERT (usuario, hash, perfil, documento)       ON segura.cuenta TO s24_administrador;
GRANT UPDATE (hash, activa)                           ON segura.cuenta TO s24_administrador;

-- 9. Auditor: solo los reportes. Las vistas se consultan con los permisos
--    de su dueño, así que el auditor no necesita (ni tiene) acceso a las
--    tablas: no puede ver correos de quien no está en mora, ni hashes.
GRANT SELECT ON segura.top_libros, segura.lectores_que_mas_leen,
                segura.morosos, segura.avisos_mora
    TO s24_auditor;

-- 10. Autenticador: lo único que hace es leer la cuenta que intenta entrar.
GRANT EXECUTE ON FUNCTION segura.cuenta_para_login(varchar) TO s24_autenticador;

-- Resumen: qué puede hacer cada rol sobre cada tabla o vista del esquema
SELECT grantee AS rol, table_name AS objeto,
       string_agg(privilege_type, ', ' ORDER BY privilege_type) AS privilegios
FROM   information_schema.role_table_grants
WHERE  table_schema = 'segura' AND grantee LIKE 's24_%'
GROUP BY grantee, table_name
ORDER BY grantee, table_name;
