# Cortafuegos de la VPC. GKE crea ademas sus propias reglas para el Ingress.

# Trafico interno entre los recursos de las subredes de la VPC.
resource "google_compute_firewall" "internal" {
  name          = "${var.name_prefix}-allow-internal"
  network       = google_compute_network.vpc.name
  direction     = "INGRESS"
  source_ranges = [var.public_subnet_cidr, var.private_subnet_cidr]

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

# Sondas de salud del Load Balancer de Google hacia los pods/nodos.
resource "google_compute_firewall" "lb_health_checks" {
  name          = "${var.name_prefix}-allow-lb-health"
  network       = google_compute_network.vpc.name
  direction     = "INGRESS"
  source_ranges = ["130.211.0.0/22", "35.191.0.0/16"]

  allow {
    protocol = "tcp"
  }
}
