output "bucket_name" {
  value = aws_s3_bucket.videos.bucket
}

output "bucket_arn" {
  value = aws_s3_bucket.videos.arn
}

output "regional_domain_name" {
  value = aws_s3_bucket.videos.bucket_regional_domain_name
}
