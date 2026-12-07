resource "aws_route53_record" "app" {
  zone_id = var.zone_id
  name    = var.record_name
  type    = "A"
  ttl     = var.ttl
  records = [var.target_ip]
}
