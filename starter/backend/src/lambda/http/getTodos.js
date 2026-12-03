import { DynamoDBClient } from '@aws-sdk/client-dynamodb'
import { DynamoDBDocumentClient, QueryCommand } from '@aws-sdk/lib-dynamodb'
import { S3Client, GetObjectCommand } from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'

const dynamoDb = DynamoDBDocumentClient.from(new DynamoDBClient({}))
const s3 = new S3Client({})

export async function handler(event) {
  const userId = event.requestContext?.authorizer?.principalId
  if (!userId) {
    return response(401, { message: 'Authenticated user was not provided' })
  }

  const result = await dynamoDb.send(
    new QueryCommand({
      TableName: process.env.TODOS_TABLE,
      KeyConditionExpression: 'partitionKey = :userId',
      ExpressionAttributeValues: {
        ':userId': userId
      }
    })
  )

  const items = await Promise.all(
    (result.Items ?? []).map(async (item) => {
      if (!item.attachmentKey) return item

      const attachmentUrl = await getSignedUrl(
        s3,
        new GetObjectCommand({
          Bucket: process.env.IMAGES_S3_BUCKET,
          Key: item.attachmentKey
        }),
        { expiresIn: 300 }
      )
      return { ...item, attachmentUrl }
    })
  )

  return response(200, { items })
}

function response(statusCode, body) {
  return {
    statusCode,
    headers: { 'Access-Control-Allow-Origin': '*' },
    body: JSON.stringify(body)
  }
}
