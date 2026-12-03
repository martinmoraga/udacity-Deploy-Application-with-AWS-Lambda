import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'
import { DynamoDBClient } from '@aws-sdk/client-dynamodb'
import { DynamoDBDocumentClient, UpdateCommand } from '@aws-sdk/lib-dynamodb'

const s3 = new S3Client({})
const dynamoDb = DynamoDBDocumentClient.from(new DynamoDBClient({}))

export async function handler(event) {
  const userId = event.requestContext?.authorizer?.principalId
  if (!userId) {
    return response(401, { message: 'Authenticated user was not provided' })
  }

  const todoId = event.pathParameters?.todoId
  if (!todoId) {
    return response(400, { message: 'TODO id is required' })
  }

  const key = `${userId}/${todoId}`
  try {
    await dynamoDb.send(
      new UpdateCommand({
        TableName: process.env.TODOS_TABLE,
        Key: { partitionKey: userId, sortKey: todoId },
        UpdateExpression: 'SET attachmentKey = :key',
        ExpressionAttributeValues: { ':key': key },
        ConditionExpression: 'attribute_exists(partitionKey)'
      })
    )
  } catch (error) {
    if (error.name === 'ConditionalCheckFailedException') {
      return response(404, { message: 'TODO was not found' })
    }
    throw error
  }

  const uploadUrl = await getSignedUrl(
    s3,
    new PutObjectCommand({
      Bucket: process.env.IMAGES_S3_BUCKET,
      Key: key
    }),
    { expiresIn: 300 }
  )

  return response(200, { uploadUrl })
}

function response(statusCode, body) {
  return {
    statusCode,
    headers: { 'Access-Control-Allow-Origin': '*' },
    body: JSON.stringify(body)
  }
}
