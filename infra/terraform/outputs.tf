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

output "obs_vm_name" {
  description = "Nombre de la VM de observabilidad."
  value       = google_compute_instance.obs.name
}

output "obs_vm_external_ip" {
  description = "IP publica estatica de obs-vm (Ansible, Kibana y destino de Beats)."
  value       = google_compute_address.obs.address
}

output "obs_vm_internal_ip" {
  description = "IP interna de obs-vm (destino de Beats desde el clúster GKE)."
  value       = google_compute_instance.obs.network_interface[0].network_ip
}
