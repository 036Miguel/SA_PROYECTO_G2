# Informe Técnico
Este informe corresponde a la entrega de la practica 3 en de donde se describe la implementación de la carga de archivos CSV en la base de datos, así como la interfaz administrativa para gestionar los registros insertados.

## Interfaz administrativa 
Esta interfaz permite al administrador cargar archivos CSV, visualizar los registros insertados en la base de datos y realizar operaciones de paginación para facilitar la navegación entre los registros.

El panel se divide en estas secciones:
- **Inicio**: muestra un resumen de las operaciones recientes y el estado del sistema.
![Limpieza](../img/Inicio.png)

- **Catálogo**: muestra un listado de los cursos y clases disponibles en el sistema, permitiendo al administrador gestionar la información académica.
![Catálogo](../img/Catalogo3.png)

- **Analítica**: muestra estadísticas y reportes sobre la información académica.
![Analítica](../img/Analitica2.png)

- **Usuarios**: permite al administrador gestionar los usuarios del sistema, incluyendo el cambio de roles y la activación/desactivación de cuentas.
![Usuarios](../img/Usuarios.png)

- **Catálogo Académico**: permite crear cursos, escuelas, Semetres, Secciones y asignar catedraticos e auxiliares a las clases. Esta sección es fundamental para mantener la estructura académica del sistema actualizada y organizada.
![Catálogo Academico](../img/Academico.png)

- **Catálogo de Clases**: permite al administrador gestionar las clases disponibles en el sistema, incluyendo la carga masiva de registros mediante archivos CSV.
    - **Vista de catálogo de clases**
    ![Catálogo de Clases](../img/Catalogo2.png)

    - **Carga de archivos CSV**
    ![Carga de archivos CSV](../img/CargaCSV.png)

- **Cuenta**: permite al administrador gestionar su perfil y configuración de la cuenta.
![Cuenta](../img/Cuenta3.png)

## Prueba funcional de la carga del archivo CSV 
Para la carga masiva se utiliza el siguiente formato de archivo CSV, donde cada línea representa un registro con los campos separados por comas:

```csv
seccion_id,titulo,unidad,tema, fecha_impartida,url_video, silabo_url,duracion_segundos
```
> Cada fila necesita el seccion_id de una sección ya existente — por lo tanto primero debe de crearse la sección correspondiente en el catálogo académico antes de cargar los registros de clases.

- **Carga de archivo CSV**: 
![Carga de archivos CSV](../img/CargaCSV2.png)

> Posterior a la carga del archivo CSV, se puede verificar que los registros se han insertado correctamente en la base de datos mediante la vista de catálogo de clases.
- **Vista de catálogo de clases**
![Catálogo de Clases](../img/VistaCatalogo.png)

- **Vista de Catalogo Principal**
![Vista de Catalogo Principal](../img/VistaCatalogoPrincipal.png)

## Comprobación de los registros insertados en la base de datos mediante Procedimientos Almacenados (Stored Procedures o SPs)
En esta parte se creo el procedimiento almacenado para registrar una clase grabada, para lo cual se utilizó el siguiente código SQL:

```sql
USE catalog_db;

DELIMITER $$

CREATE PROCEDURE sp_registrar_clase (
    IN  p_seccion_id          INT,
    IN  p_titulo               VARCHAR(200),
    IN  p_unidad                VARCHAR(100),
    IN  p_tema                  VARCHAR(150),
    IN  p_fecha_impartida       DATE,
    IN  p_url_video             VARCHAR(500),
    IN  p_silabo_url            VARCHAR(500),
    IN  p_duracion_segundos     INT,
    OUT p_clase_id              INT
)
```

Este procedimiento almacenado permite registrar una clase grabada en la base de datos, tomando como parámetros los detalles de la clase y devolviendo el ID de la clase recién insertada.

## Evidencia de la paginación (máximo 10 por página)  
En la pestaña de catálogo de clases, se implementa la paginación para mostrar un máximo de 10 registros por página. Esto permite al administrador navegar fácilmente entre los registros insertados en la base de datos.

- **Vista de paginación**

![Vista de paginación](../img/Paginacion.png)