# ============================================================
# Infraestructura de YoUSAC en GCP (todo por Terraform, nada por consola):
#   VPC + subred publica y privada + Cloud NAT + firewall,
#   IP publica global estatica del Ingress y clúster GKE Autopilot.
#
# La base de datos (Cloud SQL) y el bucket de Material Adjunto ya existen y
# se tratan como recursos externos (el bucket se adopta en ../terraform-storage).
# ============================================================
provider "google" {
  project = var.project_id
  region  = var.region
}

# APIs necesarias. disable_on_destroy=false: no se apagan al destruir.
resource "google_project_service" "apis" {
  for_each = toset([
    "compute.googleapis.com",
    "container.googleapis.com",
    "sqladmin.googleapis.com",
    "iam.googleapis.com",
  ])
  service            = each.key
  disable_on_destroy = false
}

# ---- Red virtual privada ----
resource "google_compute_network" "vpc" {
  name                    = "${var.name_prefix}-vpc"
  auto_create_subnetworks = false

  depends_on = [google_project_service.apis]
}

resource "google_compute_subnetwork" "public" {
  name          = "${var.name_prefix}-public"
  region        = var.region
  network       = google_compute_network.vpc.id
  ip_cidr_range = var.public_subnet_cidr
}

resource "google_compute_subnetwork" "private" {
  name                     = "${var.name_prefix}-private"
  region                   = var.region
  network                  = google_compute_network.vpc.id
  ip_cidr_range            = var.private_subnet_cidr
  private_ip_google_access = true
}

# Salida a Internet para recursos de la subred privada (sin IP publica).
resource "google_compute_router" "router" {
  name    = "${var.name_prefix}-router"
  region  = var.region
  network = google_compute_network.vpc.id
}

resource "google_compute_router_nat" "nat" {
  name                               = "${var.name_prefix}-nat"
  router                             = google_compute_router.router.name
  region                             = var.region
  nat_ip_allocate_option             = "AUTO_ONLY"
  source_subnetwork_ip_ranges_to_nat = "LIST_OF_SUBNETWORKS"

  subnetwork {
    name                    = google_compute_subnetwork.private.id
    source_ip_ranges_to_nat = ["ALL_IP_RANGES"]
  }
}

# ---- IP publica estatica del Ingress (el dominio nip.io se deriva de ella) ----
resource "google_compute_global_address" "ingress" {
  name = "${var.name_prefix}-ingress-ip"

  depends_on = [google_project_service.apis]
}

# ---- Clúster GKE Autopilot ----
resource "google_container_cluster" "gke" {
  name     = var.cluster_name
  location = var.region

  enable_autopilot    = true
  network             = google_compute_network.vpc.id
  subnetwork          = google_compute_subnetwork.public.id
  deletion_protection = false # el pipeline puede destruir/recrear el entorno

  # GKE asigna solo los rangos secundarios de pods y servicios.
  ip_allocation_policy {}

  release_channel {
    channel = "REGULAR"
  }

  depends_on = [google_project_service.apis]
}
