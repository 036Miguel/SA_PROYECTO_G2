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

# ---- VM de observabilidad (ELK) ----
variable "obs_zone" {
  description = "Zona de GCP de la VM de observabilidad."
  type        = string
  default     = "us-central1-a"
}

variable "obs_machine_type" {
  description = "Tipo de maquina de obs-vm (2 vCPU / 8 GB para Elasticsearch + Logstash + Kibana)."
  type        = string
  default     = "e2-standard-2"
}

variable "obs_disk_size_gb" {
  description = "Tamano del disco de arranque de obs-vm (GB)."
  type        = number
  default     = 50
}

variable "obs_image" {
  description = "Imagen base de obs-vm."
  type        = string
  default     = "ubuntu-os-cloud/ubuntu-2204-lts"
}

variable "obs_ssh_user" {
  description = "Usuario Linux que Ansible usa en obs-vm."
  type        = string
  default     = "deploy"
}

variable "obs_ssh_public_key" {
  description = "Contenido de la llave publica SSH para obs-vm. Vacio = sin llave en metadata (nunca se versiona)."
  type        = string
  default     = ""
}

variable "obs_ssh_source_ranges" {
  description = "CIDRs con acceso SSH (22) a obs-vm para Ansible. Por defecto abierto; restringir a la IP del operador."
  type        = list(string)
  default     = ["0.0.0.0/0"]
}

variable "kibana_allowed_ranges" {
  description = "CIDRs con acceso a Kibana por HTTPS (443, via Nginx). Por defecto publico; Kibana exige login."
  type        = list(string)
  default     = ["0.0.0.0/0"]
}

variable "academix_log_source_ranges" {
  description = "IPs publicas (/32) de las VMs de Academix (K3s/dev) que envian logs a Logstash (5044). El rango de pods de GKE siempre se permite."
  type        = list(string)
  default     = []
}
