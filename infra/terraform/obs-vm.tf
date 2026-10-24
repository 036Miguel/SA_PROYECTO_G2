# ============================================================
# VM de observabilidad (ELK: Elasticsearch, Logstash, Kibana + Nginx).
# Va en la subred PUBLICA: Academix (otro proyecto de GCP) debe alcanzar
# Logstash (5044) por IP publica. Ansible la configura despues (T16).
# ============================================================
locals {
  tag_obs = "obs-vm"
}

# IP publica estatica (no cambia al reiniciar la VM).
resource "google_compute_address" "obs" {
  name   = "${var.name_prefix}-obs-vm-ip"
  region = var.region

  depends_on = [google_project_service.apis]
}

resource "google_compute_instance" "obs" {
  name         = "obs-vm"
  machine_type = var.obs_machine_type
  zone         = var.obs_zone

  # Cambiar el tipo de maquina exige apagarla; Terraform lo hace solo.
  allow_stopping_for_update = true
  tags                      = [local.tag_obs]
  labels                    = { role = "observability" }

  boot_disk {
    initialize_params {
      image = var.obs_image
      size  = var.obs_disk_size_gb
    }
  }

  network_interface {
    subnetwork = google_compute_subnetwork.public.id
    access_config {
      nat_ip = google_compute_address.obs.address
    }
  }

  # Sin llave definida no se inyecta nada (la llave nunca se versiona).
  metadata = merge(
    { enable-oslogin = "FALSE" }, # con OS Login activo GCP ignora las llaves de metadata
    var.obs_ssh_public_key == "" ? {} : { ssh-keys = "${var.obs_ssh_user}:${trimspace(var.obs_ssh_public_key)}" },
  )

  depends_on = [google_project_service.apis]
}

# Beats -> Logstash (5044): pods de GKE + IPs publicas de Academix.
resource "google_compute_firewall" "obs_logstash" {
  name          = "${var.name_prefix}-obs-allow-logstash"
  network       = google_compute_network.vpc.name
  direction     = "INGRESS"
  source_ranges = concat([google_container_cluster.gke.cluster_ipv4_cidr], var.academix_log_source_ranges)
  target_tags   = [local.tag_obs]

  allow {
    protocol = "tcp"
    ports    = ["5044"]
  }
}

# Kibana solo por HTTPS a traves de Nginx; 9200 y 5601 no se exponen.
resource "google_compute_firewall" "obs_kibana" {
  name          = "${var.name_prefix}-obs-allow-kibana"
  network       = google_compute_network.vpc.name
  direction     = "INGRESS"
  source_ranges = var.kibana_allowed_ranges
  target_tags   = [local.tag_obs]

  allow {
    protocol = "tcp"
    ports    = ["443"]
  }
}

# SSH para Ansible.
resource "google_compute_firewall" "obs_ssh" {
  name          = "${var.name_prefix}-obs-allow-ssh"
  network       = google_compute_network.vpc.name
  direction     = "INGRESS"
  source_ranges = var.obs_ssh_source_ranges
  target_tags   = [local.tag_obs]

  allow {
    protocol = "tcp"
    ports    = ["22"]
  }
}
