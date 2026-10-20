variable "project_id" {
  description = "ID del proyecto de GCP."
  type        = string
  default     = "proyecto-2-sa"
}

variable "region" {
  description = "Region de GCP."
  type        = string
  default     = "us-central1"
}

variable "zone" {
  description = "Zona de GCP para las VMs."
  type        = string
  default     = "us-central1-a"
}

variable "name_prefix" {
  description = "Prefijo de los recursos (evita chocar con la infraestructura de la practica 8)."
  type        = string
  default     = "academix9"
}

variable "subnet_cidr" {
  description = "Rango CIDR de la subred dedicada."
  type        = string
  default     = "10.10.0.0/24"
}

# Las VMs ahora alojan DOS proyectos (Academix Pass y YoUSAC), asi que se
# dimensionan por rol: dev corre ambos stacks de Docker Compose; prod corre
# ambos conjuntos de pods de K3s + monitoreo.
variable "dev_machine_type" {
  description = "Tipo de maquina de vm-development (2 vCPU / 8 GB)."
  type        = string
  default     = "e2-standard-2"
}

variable "prod_machine_type" {
  description = "Tipo de maquina de vm-production-k3s (4 vCPU / 16 GB)."
  type        = string
  default     = "e2-standard-4"
}

variable "dev_disk_size_gb" {
  description = "Disco de arranque de vm-development (GB). Solo se puede aumentar."
  type        = number
  default     = 40
}

variable "prod_disk_size_gb" {
  description = "Disco de arranque de vm-production-k3s (GB). Solo se puede aumentar."
  type        = number
  default     = 60
}

variable "image" {
  description = "Imagen base de las VMs."
  type        = string
  default     = "ubuntu-os-cloud/ubuntu-2204-lts"
}

variable "ssh_user" {
  description = "Usuario Linux que se crea en las VMs con la llave publica."
  type        = string
  default     = "deploy"
}

variable "ssh_public_key_path" {
  description = "Ruta a la llave publica SSH que se inyecta en las VMs."
  type        = string
  default     = "~/.ssh/yousac_deploy_key.pub"
}

variable "ansible_private_key_path" {
  description = "Ruta (vista desde WSL/Ansible) a la llave privada; solo se escribe en el inventario."
  type        = string
  default     = "~/.ssh/yousac_deploy_key"
}

variable "ssh_source_ranges" {
  description = "CIDRs con acceso SSH (22). Idealmente tu IP publica: [\"x.x.x.x/32\"]."
  type        = list(string)
  default     = ["0.0.0.0/0"]
}

variable "k3s_api_source_ranges" {
  description = "CIDRs con acceso a la API de K3s (6443)."
  type        = list(string)
  default     = ["0.0.0.0/0"]
}

variable "telemetry_ports" {
  description = "Puertos de telemetria: node-exporter, Prometheus, Grafana."
  type        = list(string)
  default     = ["9100", "9090", "3000"]
}

variable "telemetry_source_ranges" {
  description = "CIDRs con acceso a los puertos de telemetria."
  type        = list(string)
  default     = ["0.0.0.0/0"]
}

variable "extra_web_ports" {
  description = "Puertos HTTP adicionales publicos (YoUSAC dev sirve el frontend en 8081 porque 80/443 los ocupa Caddy de Academix)."
  type        = list(string)
  default     = ["8081"]
}
