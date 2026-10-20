output "vm_development_public_ip" {
  description = "IP publica de vm-development (Docker Compose)."
  value       = google_compute_address.development.address
}

output "vm_production_k3s_public_ip" {
  description = "IP publica de vm-production-k3s (clúster K3s)."
  value       = google_compute_address.production_k3s.address
}

output "vm_development_private_ip" {
  value = google_compute_instance.development.network_interface[0].network_ip
}

output "vm_production_k3s_private_ip" {
  value = google_compute_instance.production_k3s.network_interface[0].network_ip
}

output "ssh_vm_development" {
  value = "ssh -i ${var.ansible_private_key_path} ${var.ssh_user}@${google_compute_address.development.address}"
}

output "ssh_vm_production_k3s" {
  value = "ssh -i ${var.ansible_private_key_path} ${var.ssh_user}@${google_compute_address.production_k3s.address}"
}

output "ansible_inventory_file" {
  description = "Inventario generado para Ansible."
  value       = local_file.ansible_inventory.filename
}
