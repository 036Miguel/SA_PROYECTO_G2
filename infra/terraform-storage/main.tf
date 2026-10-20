# ============================================================
# Bucket de Material Adjunto de YoUSAC (+ politica de acceso).
#
# Estado SEPARADO del de la infraestructura compartida (prefijo
# "yousac-storage"): este bucket es solo de YoUSAC y no debe aparecer en
# el estado que tambien usa el repo de Academix Pass.
#
# El bucket ya existia (se creo en la Fase 2 desde la consola). El bloque
# `import` lo adopta en el primer apply en vez de intentar recrearlo; es
# inofensivo en los siguientes.
# ============================================================
terraform {
  required_version = ">= 1.6.0"

  required_providers {
    google = {
      source  = "hashicorp/google"
      version = "~> 6.0"
    }
  }
}

variable "project_id" {
  description = "ID del proyecto de GCP."
  type        = string
  default     = "proyecto-2-sa"
}

variable "region" {
  type    = string
  default = "us-central1"
}

variable "bucket_name" {
  description = "Nombre del bucket de Material Adjunto (debe ser el existente)."
  type        = string
  default     = "yousac-material-adjunto"
}

provider "google" {
  project = var.project_id
  region  = var.region
}

import {
  to = google_storage_bucket.material_adjunto
  id = "${var.project_id}/${var.bucket_name}"
}

resource "google_storage_bucket" "material_adjunto" {
  name                        = var.bucket_name
  location                    = var.region
  uniform_bucket_level_access = true
  force_destroy               = false

  # Proteccion: borrar este bucket destruiria todo el material adjunto.
  lifecycle {
    prevent_destroy = true
    # La ubicacion/clase de un bucket existente no se puede cambiar in-place;
    # se ignoran para que un desajuste no intente recrearlo.
    ignore_changes = [location, storage_class]
  }
}

# Politica de acceso: lectura publica de objetos (el frontend descarga los
# adjuntos por URL directa). La ESCRITURA solo la hace el api-gateway con su
# cuenta de servicio.
resource "google_storage_bucket_iam_member" "public_read" {
  bucket = google_storage_bucket.material_adjunto.name
  role   = "roles/storage.objectViewer"
  member = "allUsers"
}

output "bucket_url" {
  value = google_storage_bucket.material_adjunto.url
}
