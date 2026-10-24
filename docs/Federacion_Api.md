# API de Federación de Catálogos (v1)

Contrato que **ambos grupos** implementan para exponer su catálogo de clases grabadas en **solo lectura**. Está pensado para que cada lado pueda cambiar su modelo interno sin romper al otro.

- **Base URL YoUSAC (GKE):** `https://<IP_INGRESS>.nip.io/api/federation/v1` (la IP del Ingress sale del resumen del pipeline o de `terraform output ingress_ip`)
- **Autenticación:** cabecera `X-Federation-Key: <llave>`. Cada grupo genera su propia llave y se la entrega al otro por un canal privado. Sin llave: `401`; API deshabilitada: `503`.
- **Formato:** JSON UTF-8. Solo `GET`.
- **Por qué pasa por el Ingress que ya existe:** el Ingress envía todo `/api/*` al `api-gateway`; no hace falta exponer ningún servicio nuevo.

## `GET /info`
Handshake y etiqueta de origen que el consumidor muestra en pantalla.
```json
{ "version": "v1",
  "origen": { "id": "yousac", "nombre": "YoUSAC - Facultad de Ingeniería USAC", "etiqueta": "Grabación Local - Facultad" } }
```

## `GET /clases?busqueda=&pagina=1`
Catálogo paginado (10 por página). `busqueda` filtra por título de la clase o nombre del curso.
```json
{ "origen": { "id": "yousac", "nombre": "...", "etiqueta": "..." },
  "total": 42, "pagina": 1, "totalPaginas": 5,
  "items": [{
    "id": "8", "titulo": "Introducción a SQL",
    "curso": { "codigo": "770", "nombre": "Bases de Datos 1" },
    "unidad": "Unidad 1", "tema": "SQL básico",
    "video": { "proveedor": "youtube", "id": "dQw4w9WgXcQ" },
    "duracionSegundos": 2400, "tags": ["sql", "bd"] }] }
```

## `GET /clases/{id}`
Detalle con **marcadores de tiempo** y material adjunto. `404` si no existe.
```json
{ "origen": { "...": "..." }, "id": "8", "titulo": "...", "curso": { "codigo": "770", "nombre": "..." },
  "unidad": "...", "tema": "...", "semestre": "...", "escuela": "...", "fechaImpartida": "2026-03-10",
  "video": { "proveedor": "youtube", "id": "dQw4w9WgXcQ" }, "duracionSegundos": 2400, "tags": [],
  "marcadores": [{ "titulo": "Intro", "segundo": 0, "orden": 1 }, { "titulo": "JOINs", "segundo": 900, "orden": 2 }],
  "materiales": [{ "nombre": "slides.pdf", "mimeType": "application/pdf", "tamanoBytes": 120394, "url": "https://storage.googleapis.com/..." }] }
```

## Configuración en YoUSAC
Para generar la llave de federación, `FEDERATION_API_KEY` con el valor de la llave que se desea compartir con el otro grupo. Esta llave será utilizada en las solicitudes a la API de federación.

```bash
openssl rand -hex 32
```

## Guardarla como secreto en GitHub
- Abre tu repo en GitHub.
- Ve a Settings → Secrets and variables → Actions.
- Pulsa New repository secret.
- En Name escribe exactamente ``FEDERATION_API_KEY``.
- En Secret pega la llave que generaste, sin espacios ni saltos de línea al final.
- Pulsa Add secret.

## Entregarla al otro grupo

- Esa llave es la que ellos usarán en la cabecera X-Federation-Key para consultar tu API. Envíasela por un canal privado, no por un grupo público.

- La llave que ellos te den a ti (para consultar su API) es otra distinta. Esa la guardaremos como otro secreto cuando construyamos la parte que consume su catálogo.





Prueba:
```bash
curl -H "X-Federation-Key: <llave>" "https://<IP_INGRESS>.nip.io/api/federation/v1/clases?pagina=1"
```

## Consumo del catálogo del Grupo 10 (lado YoUSAC)

- **`federation-service`** (interno, ClusterIP) es el único componente que habla con el aliado. Usa timeout de 5 s y caché de 60 s; si el aliado cae, el buscador sigue mostrando las clases locales.
- **Buscador unificado:** `GET /api/catalog/buscar?busqueda=&pagina=` devuelve clases locales y externas, cada una con su `origen` (`Grabación Local - Facultad` / `Grabación Externa - Grupo 10`). La etiqueta se define en YoUSAC, no se toma de la respuesta del aliado.
- **Reproducción híbrida:** una clase externa recibe el id numérico `1.000.000.000 + id del aliado`. Con ese id, apuntes en Markdown, marcadores, avance y foro se guardan en YoUSAC como en cualquier clase local. El video se reproduce con el mismo reproductor de YouTube; los marcadores y el material salen del detalle del aliado.
- **Limitaciones:** solo se muestran clases con video de YouTube; el material del aliado se descarga directo de su almacenamiento.
- **Secretos en GitHub:** `FEDERATION_PEER_URL` y `FEDERATION_PEER_KEY`.
