# Solo se abren los puertos estrictamente necesarios.

resource "google_compute_firewall" "ssh" {
  name          = "${var.name_prefix}-allow-ssh"
  network       = google_compute_network.vpc.name
  direction     = "INGRESS"
  source_ranges = var.ssh_source_ranges
  target_tags   = [local.tag_node]

  allow {
    protocol = "tcp"
    ports    = ["22"]
  }
}

resource "google_compute_firewall" "web" {
  name          = "${var.name_prefix}-allow-web"
  network       = google_compute_network.vpc.name
  direction     = "INGRESS"
  source_ranges = ["0.0.0.0/0"]
  target_tags   = [local.tag_node]

  allow {
    protocol = "tcp"
    ports    = ["80", "443"]
  }
}

# Puertos HTTP extra (frontend de YoUSAC en dev, sin TLS).
resource "google_compute_firewall" "web_extra" {
  name          = "${var.name_prefix}-allow-web-extra"
  network       = google_compute_network.vpc.name
  direction     = "INGRESS"
  source_ranges = ["0.0.0.0/0"]
  target_tags   = [local.tag_node]

  allow {
    protocol = "tcp"
    ports    = var.extra_web_ports
  }
}

# API de Kubernetes: solo la VM del clúster.
resource "google_compute_firewall" "k3s_api" {
  name          = "${var.name_prefix}-allow-k3s-api"
  network       = google_compute_network.vpc.name
  direction     = "INGRESS"
  source_ranges = var.k3s_api_source_ranges
  target_tags   = [local.tag_k3s_server]

  allow {
    protocol = "tcp"
    ports    = ["6443"]
  }
}

resource "google_compute_firewall" "telemetry" {
  name          = "${var.name_prefix}-allow-telemetry"
  network       = google_compute_network.vpc.name
  direction     = "INGRESS"
  source_ranges = var.telemetry_source_ranges
  target_tags   = [local.tag_node]

  allow {
    protocol = "tcp"
    ports    = var.telemetry_ports
  }
}

# Trafico interno entre nodos de la subred (flannel, kubelet, etc.).
resource "google_compute_firewall" "internal" {
  name          = "${var.name_prefix}-allow-internal"
  network       = google_compute_network.vpc.name
  direction     = "INGRESS"
  source_ranges = [var.subnet_cidr]

  allow {
    protocol = "tcp"
  }
  allow {
    protocol = "udp"
  }
  allow {
    protocol = "icmp"
  }
}
