provider "google" {
  project = var.project_id
  region  = var.region
  zone    = var.zone
}

locals {
  # Etiquetas de red: las reglas de firewall se aplican por tag.
  tag_node       = "${var.name_prefix}-node"
  tag_k3s_server = "${var.name_prefix}-k3s-server"

  ssh_key_metadata = "${var.ssh_user}:${trimspace(file(pathexpand(var.ssh_public_key_path)))}"
}

resource "google_project_service" "compute" {
  service            = "compute.googleapis.com"
  disable_on_destroy = false
}

# ---- Red virtual privada y subred dedicada ----
resource "google_compute_network" "vpc" {
  name                    = "${var.name_prefix}-vpc"
  auto_create_subnetworks = false

  depends_on = [google_project_service.compute]
}

resource "google_compute_subnetwork" "subnet" {
  name          = "${var.name_prefix}-subnet"
  region        = var.region
  network       = google_compute_network.vpc.id
  ip_cidr_range = var.subnet_cidr
}

# ---- IPs publicas estaticas (no cambian al reiniciar las VMs) ----
resource "google_compute_address" "development" {
  name   = "vm-development-ip"
  region = var.region

  depends_on = [google_project_service.compute]
}

resource "google_compute_address" "production_k3s" {
  name   = "vm-production-k3s-ip"
  region = var.region

  depends_on = [google_project_service.compute]
}

# ---- Maquinas virtuales ----
resource "google_compute_instance" "development" {
  name         = "vm-development"
  machine_type = var.dev_machine_type
  zone         = var.zone

  # Cambiar el tipo de maquina exige apagarla; Terraform lo hace solo.
  allow_stopping_for_update = true
  tags                      = [local.tag_node]
  labels                    = { role = "development" }

  boot_disk {
    initialize_params {
      image = var.image
      size  = var.dev_disk_size_gb
    }
  }

  network_interface {
    subnetwork = google_compute_subnetwork.subnet.id
    access_config {
      nat_ip = google_compute_address.development.address
    }
  }

  metadata = {
    ssh-keys       = local.ssh_key_metadata
    enable-oslogin = "FALSE" # con OS Login activo GCP ignora las llaves de metadata
  }
}

resource "google_compute_instance" "production_k3s" {
  name         = "vm-production-k3s"
  machine_type = var.prod_machine_type
  zone         = var.zone

  allow_stopping_for_update = true
  tags                      = [local.tag_node, local.tag_k3s_server]
  labels                    = { role = "production-k3s" }

  boot_disk {
    initialize_params {
      image = var.image
      size  = var.prod_disk_size_gb
    }
  }

  network_interface {
    subnetwork = google_compute_subnetwork.subnet.id
    access_config {
      nat_ip = google_compute_address.production_k3s.address
    }
  }

  metadata = {
    ssh-keys       = local.ssh_key_metadata
    enable-oslogin = "FALSE"
  }
}

# ---- Inventario de Ansible generado a partir de las IPs reales ----
resource "local_file" "ansible_inventory" {
  filename        = "${path.module}/../ansible/inventory/hosts.ini"
  file_permission = "0644"
  content = templatefile("${path.module}/templates/inventory.tftpl", {
    development_ip   = google_compute_address.development.address
    production_ip    = google_compute_address.production_k3s.address
    development_priv = google_compute_instance.development.network_interface[0].network_ip
    production_priv  = google_compute_instance.production_k3s.network_interface[0].network_ip
    ssh_user         = var.ssh_user
    private_key_path = var.ansible_private_key_path
  })
}
