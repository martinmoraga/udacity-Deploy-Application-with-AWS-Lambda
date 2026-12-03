import { GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'

const s3 = new S3Client({})
const urlExpirationSeconds = 300

export function createAttachmentKey(userId, todoId) {
  return `${userId}/${todoId}`
}

export async function createUploadUrl(attachmentKey) {
  return getSignedUrl(
    s3,
    new PutObjectCommand({
      Bucket: process.env.IMAGES_S3_BUCKET,
      Key: attachmentKey
    }),
    { expiresIn: urlExpirationSeconds }
  )
}

export async function createDownloadUrl(attachmentKey) {
  return getSignedUrl(
    s3,
    new GetObjectCommand({
      Bucket: process.env.IMAGES_S3_BUCKET,
      Key: attachmentKey
    }),
    { expiresIn: urlExpirationSeconds }
  )
}
