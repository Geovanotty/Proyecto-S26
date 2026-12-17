-- S25-pruebas.sql: Batería de pruebas de permisos

\echo '=== 1. PRUEBAS DEL ESTUDIANTE ==='
SET ROLE s25_estudiante;
\echo '-> Debe pasar (contar agenda):'
SELECT count(*) FROM salas.agenda; 
\echo '-> Debe fallar (leer estudiantes):'
SELECT * FROM salas.estudiante; 
\echo '-> Debe pasar (reservar por procedimiento):'
CALL salas.reservar('2610006', 3, salas.dia(2) + time '13:00', salas.dia(2) + time '14:00', 2); 
\echo '-> Debe fallar (modificar sala directamente):'
UPDATE salas.sala SET activa = true WHERE id_sala = 4; 
RESET ROLE;

\echo '=== 2. PRUEBAS DE LA COORDINACIÓN ==='
SET ROLE s25_coordinacion;
\echo '-> Debe pasar (modificar sala):'
UPDATE salas.sala SET activa = true WHERE id_sala = 4; 
\echo '-> Debe fallar (modificar inicio de reserva, solo puede estado):'
UPDATE salas.reserva SET inicio = inicio + interval '1 hour' WHERE id = 6; 
\echo '-> Debe pasar (cambiar estado de reserva):'
UPDATE salas.reserva SET estado = 'cumplida' WHERE id = 9; 
RESET ROLE;

\echo '=== 3. PRUEBAS DEL AUDITOR ==='
SET ROLE s25_auditor;
\echo '-> Debe pasar (leer uso_salas):'
SELECT * FROM salas.uso_salas; 
\echo '-> Debe fallar (leer agenda):'
SELECT * FROM salas.agenda; 
RESET ROLE;

\echo '=== 4. PRUEBAS DE LOS MONITORES (JUAN) ==='
SET ROLE s25_juan;
\echo '-> Debe pasar (leer agenda por ser del grupo):'
SELECT count(*) FROM salas.agenda; 
\echo '-> Debe fallar (leer salas directamente):'
SELECT * FROM salas.sala; 
RESET ROLE;