from pydantic import BaseModel
from typing import Optional


class EjercicioBase(BaseModel):
    nombre: str
    descripcion: Optional[str] = None
    grupo_muscular_id: int


class EjercicioCreate(EjercicioBase):
    pass


class EjercicioUpdate(BaseModel):
    nombre: Optional[str] = None
    descripcion: Optional[str] = None
    grupo_muscular_id: Optional[int] = None


class EjercicioOut(EjercicioBase):
    id: int

    # La columna en base es nullable y al borrar un grupo muscular SQLAlchemy
    # deja a sus ejercicios con grupo_muscular_id = NULL. Si aquí se exigiera un
    # int, UNA sola fila huérfana haría fallar la serialización de la lista
    # entera con un 500. Crear sí sigue exigiendo grupo (EjercicioCreate).
    grupo_muscular_id: Optional[int] = None

    class Config:
        from_attributes = True
