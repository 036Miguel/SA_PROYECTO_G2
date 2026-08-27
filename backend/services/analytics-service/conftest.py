"""conftest.py de pytest, cargado ANTES de recolectar cualquier test.

Los stubs generados por protoc (app/pb/*_pb2*.py) se importan entre si
con imports ABSOLUTOS ("import playback_pb2"), no relativos — el mismo
motivo por el que app/main.py inserta app/pb en sys.path antes de
importar nada que dependa de ellos (ver comentario ahi). Sin este mismo
insert aqui, cualquier test que importe (transitivamente) PlaybackClient
falla con "ModuleNotFoundError: No module named 'playback_pb2'".
"""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent / "app" / "pb"))
