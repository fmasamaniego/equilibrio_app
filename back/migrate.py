"""
Migraciones acumuladas — idempotentes, se pueden correr múltiples veces:
  1. email + recibir_notificaciones
  2. usuario (alias de login): agrega columna, copia nombre→usuario,
     agrega UNIQUE en usuario, quita UNIQUE de nombre.
Ejecutar: python migrate.py
"""
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))

from dotenv import load_dotenv

load_dotenv(os.path.join(os.path.dirname(__file__), ".env"))

from sqlalchemy import text
from app.db.engine import engine


def migrate():
    steps = [
        # ── Migración 1: email y notificaciones ──────────────────────────────
        ("email",
         "ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS email VARCHAR UNIQUE"),
        ("recibir_notificaciones",
         "ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS recibir_notificaciones BOOLEAN NOT NULL DEFAULT FALSE"),

        # ── Migración 2: campo usuario (alias de login) ───────────────────────
        # 1. Añadir columna nullable (para no fallar en filas existentes)
        ("usuario (add column)",
         "ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS usuario VARCHAR"),
        # 2. Copiar nombre → usuario en filas donde usuario aún está vacío
        ("usuario (backfill)",
         "UPDATE usuarios SET usuario = nombre WHERE usuario IS NULL"),
        # 3. Añadir índice único en usuario (IF NOT EXISTS para idempotencia)
        ("usuario (unique index)",
         "CREATE UNIQUE INDEX IF NOT EXISTS usuarios_usuario_key ON usuarios (usuario)"),
        # 4. Quitar constraint unique de nombre (nombre pasa a ser solo nombre real)
        ("nombre (drop unique)",
         "ALTER TABLE usuarios DROP CONSTRAINT IF EXISTS usuarios_nombre_key"),

        # ── Migración 3: dias_activos en horarios ─────────────────────────────
        ("horarios.dias_activos",
         "ALTER TABLE horarios ADD COLUMN IF NOT EXISTS dias_activos JSONB NOT NULL DEFAULT '[0,1,2,3,4,5]'"),

        # ── Migración 4: series en rutina_ejercicios ──────────────────────────
        ("rutina_ejercicios.series",
         "ALTER TABLE rutina_ejercicios ADD COLUMN IF NOT EXISTS series INTEGER NOT NULL DEFAULT 3"),

        # ── Migración 5: profesor_id en rutinas + alumno_id nullable (plantillas) ──
        ("rutinas.profesor_id",
         "ALTER TABLE rutinas ADD COLUMN IF NOT EXISTS profesor_id INTEGER REFERENCES usuarios(id)"),
        ("rutinas.profesor_id (index)",
         "CREATE INDEX IF NOT EXISTS ix_rutinas_profesor_id ON rutinas (profesor_id)"),
        ("rutinas.alumno_id (nullable)",
         "ALTER TABLE rutinas ALTER COLUMN alumno_id DROP NOT NULL"),

        # ── Migración 6: creado_en en rutinas ─────────────────────────────────
        # El modelo declara esta columna con server_default, pero server_default
        # solo se aplica al CREATE TABLE: sobre una tabla que ya existía nunca se
        # creó. Sin ella, CUALQUIER consulta de rutinas falla (la SELECT la pide).
        ("rutinas.creado_en",
         "ALTER TABLE rutinas ADD COLUMN IF NOT EXISTS creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()"),
    ]

    # Cada paso va en SU PROPIA transacción. Antes los 11 compartían una sola y
    # un único commit al final: en PostgreSQL, en cuanto un paso falla la
    # transacción queda abortada y todos los siguientes fallan con "current
    # transaction is aborted", aunque fueran correctos. Como los pasos nuevos se
    # añaden al final de la lista, eran justo los que nunca llegaban a aplicarse.
    fallidos = []
    with engine.connect() as conn:
        for name, sql in steps:
            try:
                conn.execute(text(sql))
                conn.commit()
                print(f"  ok  {name}")
            except Exception as e:
                conn.rollback()
                fallidos.append(name)
                print(f"  --  {name}: {e}")

    if fallidos:
        print(f"Migración completada con {len(fallidos)} paso(s) no aplicados: {', '.join(fallidos)}")
    else:
        print("Migración completada: todos los pasos aplicados.")


if __name__ == "__main__":
    migrate()
