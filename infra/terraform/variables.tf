variable "project_id" {
  description = "ID del proyecto de GCP."
  type        = string
  default     = "proyecto-2-sa"
}

variable "region" {
  description = "Region de GCP (el clúster Autopilot es regional)."
  type        = string
  default     = "us-central1"
}

variable "name_prefix" {
  description = "Prefijo de los recursos de red de YoUSAC."
  type        = string
  default     = "yousac"
}

variable "cluster_name" {
  description = "Nombre del clúster GKE (distinto de 'yousac-cluster', creado a mano en la fase anterior)."
  type        = string
  default     = "yousac-gke"
}

variable "public_subnet_cidr" {
  description = "Subred publica: nodos/pods de GKE (el rango de pods y servicios lo asigna GKE)."
  type        = string
  default     = "10.20.0.0/20"
}

variable "private_subnet_cidr" {
  description = "Subred privada: recursos internos sin IP publica; salen a Internet por Cloud NAT."
  type        = string
  default     = "10.20.16.0/24"
}
