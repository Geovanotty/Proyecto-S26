-- S25-permisos.sql: Diseño de roles y permisos para las salas de estudio

-- 1. Borrar roles si existen (para poder correr el script varias veces)
DO $$
DECLARE
    r text;
BEGIN
    FOR r IN SELECT rolname FROM pg_roles WHERE rolname LIKE 's25_%' LOOP
        EXECUTE format('DROP OWNED BY %I CASCADE', r);
        EXECUTE format('DROP ROLE %I', r);
    END LOOP;
END $$;

-- 2. Crear los roles (A1)
CREATE ROLE s25_estudiante LOGIN PASSWORD 'estudiante2026';
CREATE ROLE s25_coordinacion LOGIN PASSWORD 'coordinacion2026';
CREATE ROLE s25_auditor LOGIN PASSWORD 'auditor2026';

-- Rol de grupo para monitores (A3)
CREATE ROLE s25_monitores NOLOGIN;
CREATE ROLE s25_juan LOGIN PASSWORD 'juan2026' IN ROLE s25_monitores;
CREATE ROLE s25_sofia LOGIN PASSWORD 'sofia2026' IN ROLE s25_monitores;

-- 3. La primera puerta: USAGE en el esquema
GRANT USAGE ON SCHEMA salas TO s25_estudiante, s25_coordinacion, s25_auditor, s25_monitores;

-- 4. Quitar EXECUTE a PUBLIC (regla de oro)
REVOKE EXECUTE ON ALL ROUTINES IN SCHEMA salas FROM PUBLIC;

-- 5. Permisos del ESTUDIANTE
GRANT SELECT ON salas.sala, salas.sala_recurso, salas.agenda TO s25_estudiante;
GRANT EXECUTE ON FUNCTION salas.dia(n integer) TO s25_estudiante;
GRANT EXECUTE ON PROCEDURE salas.reservar(varchar, integer, timestamp, timestamp, integer) TO s25_estudiante;
GRANT EXECUTE ON PROCEDURE salas.cancelar(integer) TO s25_estudiante;

-- 6. Permisos de la COORDINACIÓN
GRANT SELECT ON salas.estudiante, salas.reserva, salas.sala, salas.agenda, salas.uso_salas TO s25_coordinacion; 
GRANT INSERT, UPDATE ON salas.sala TO s25_coordinacion;
GRANT INSERT, DELETE ON salas.sala_recurso TO s25_coordinacion;
GRANT UPDATE (estado) ON salas.reserva TO s25_coordinacion; -- Solo estado
GRANT UPDATE (sancionado_hasta) ON salas.estudiante TO s25_coordinacion; -- Solo sanción
GRANT EXECUTE ON FUNCTION salas.dia(n integer), salas.horas_semana(varchar, date), salas.sala_libre(integer, timestamp, timestamp, integer) TO s25_coordinacion;
GRANT EXECUTE ON PROCEDURE salas.reservar(varchar, integer, timestamp, timestamp, integer), salas.cancelar(integer) TO s25_coordinacion;

-- 7. Permisos del AUDITOR
GRANT SELECT ON salas.uso_salas TO s25_auditor;

-- 8. Permisos del GRUPO MONITORES
GRANT SELECT ON salas.agenda TO s25_monitores;

-- 9. Procedimientos como SECURITY DEFINER (la única puerta)
ALTER PROCEDURE salas.reservar(varchar, integer, timestamp, timestamp, integer) SECURITY DEFINER SET search_path = salas, pg_temp;
ALTER PROCEDURE salas.cancelar(integer) SECURITY DEFINER SET search_path = salas, pg_temp;