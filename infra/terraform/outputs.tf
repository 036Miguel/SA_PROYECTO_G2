output "cluster_name" {
  description = "Nombre del clúster GKE."
  value       = google_container_cluster.gke.name
}

output "cluster_location" {
  description = "Region del clúster GKE."
  value       = google_container_cluster.gke.location
}

output "ingress_ip_name" {
  description = "Nombre de la IP global estatica (annotation del Ingress)."
  value       = google_compute_global_address.ingress.name
}

output "ingress_ip" {
  description = "IP publica del Ingress."
  value       = google_compute_global_address.ingress.address
}

output "app_host" {
  description = "Dominio publico (nip.io resuelve a la IP embebida)."
  value       = "${google_compute_global_address.ingress.address}.nip.io"
}
